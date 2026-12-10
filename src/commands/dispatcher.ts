import { validId, validText, validPosition } from '../core/validation';
import {
  type Scene,
  type Command,
  type CommandResult,
  type Structure,
  emptyScene,
  id,
  isArray,
  isList,
  isTree,
  isGraph,
  limits,
} from '../core/types';
import {
  createStructure,
  node,
  edge,
  sequence,
  rebuildList,
  descendants,
  bstInsert,
  bstDelete,
  validateStructure,
  autoLayout,
  requireRule,
} from '../domain/model';
import { teach } from '../teaching/session';
export class Store {
  state: Scene = emptyScene();
  private undoStack: Scene[] = [];
  private redoStack: Scene[] = [];
  listeners = new Set<() => void>();
  /** Commit an already validated guided form as one undoable operation, never partially. */
  commitDraft(draft: Scene, expectedRevision: number): CommandResult {
    try {
      requireRule(this.state.revision === expectedRevision, 'STALE', '場景已改變，請重新檢視摘要');
      validateScene(draft);
      this.undoStack.push(this.state);
      this.undoStack = this.undoStack.slice(-30);
      this.redoStack = [];
      this.state = structuredClone(draft);
      this.state.revision = expectedRevision + 1;
      this.state.log = [...this.state.log, `${this.state.revision} guided form`].slice(-limits.log);
      this.notify();
      return { ok: true, code: 'OK', message: '已建立自訂結構' };
    } catch (e) {
      return { ok: false, code: 'INVALID', message: (e as Error).message };
    }
  }
  check(c: Command): CommandResult {
    try {
      const draft = structuredClone(this.state);
      apply(draft, c);
      validateScene(draft);
      return { ok: true, code: 'OK', message: '合法預覽' };
    } catch (e) {
      const error = e as Error & { code?: string };
      return { ok: false, code: error.code ?? 'INVALID', message: error.message };
    }
  }
  dispatch(c: Command): CommandResult {
    try {
      const draft = structuredClone(this.state);
      apply(draft, c);
      validateScene(draft);
      this.undoStack.push(this.state);
      this.undoStack = this.undoStack.slice(-30);
      this.redoStack = [];
      draft.revision = this.state.revision + 1;
      draft.log.push(`${draft.revision} ${c.type} ${c.action ?? ''}`);
      draft.log = draft.log.slice(-limits.log);
      this.state = draft;
      this.notify();
      return {
        ok: true,
        code: 'OK',
        message: draft.structures.find((s) => s.id === c.structureId)?.event ?? '完成',
      };
    } catch (e) {
      const error = e as Error & { code?: string };
      return { ok: false, code: error.code ?? 'INVALID', message: error.message };
    }
  }
  select(selection: Scene['selection']) {
    this.state.selection = selection;
    this.notify();
  }
  replace(data: unknown) {
    validateScene(data);
    const revision = this.state.revision + 1;
    this.undoStack.push(this.state);
    this.undoStack = this.undoStack.slice(-30);
    this.redoStack = [];
    this.state = structuredClone(data);
    this.state.revision = revision;
    this.state.teaching = null;
    this.state.selection = null;
    this.notify();
  }
  undo() {
    const s = this.undoStack.pop();
    if (s) {
      this.redoStack.push(this.state);
      s.revision = this.state.revision + 1;
      this.state = s;
      this.notify();
    }
  }
  redo() {
    const s = this.redoStack.pop();
    if (s) {
      this.undoStack.push(this.state);
      s.revision = this.state.revision + 1;
      this.state = s;
      this.notify();
    }
  }
  notify() {
    this.listeners.forEach((f) => f());
  }
}
export function validateScene(value: unknown): asserts value is Scene {
  requireRule(value && typeof value === 'object', 'SCHEMA', '無效場景');
  const s = value as Scene;
  requireRule(
    s.schemaVersion === 1 &&
      Array.isArray(s.structures) &&
      Array.isArray(s.tokens) &&
      Array.isArray(s.log) &&
      Number.isInteger(s.revision) &&
      Number.isInteger(s.nextRow),
    'SCHEMA',
    'schemaVersion / 場景格式錯誤',
  );
  requireRule(
    s.structures.length <= limits.containers &&
      s.structures.reduce((a, b) => a + b.nodes.length, 0) + s.tokens.length <= limits.nodes &&
      s.structures.reduce((a, b) => a + b.edges.length, 0) <= limits.edges &&
      s.log.length <= limits.log,
    'LIMIT',
    '場景超過容量上限',
  );
  s.structures.forEach(validateStructure);
  requireRule(
    s.revision >= 0 &&
      s.nextRow > Math.max(0, ...s.structures.map((s) => s.row)) &&
      new Set(s.structures.map((s) => s.row)).size === s.structures.length &&
      s.log.every(validText),
    'SCHEMA',
    '非法 revision / Row / log',
  );
  const ids = [
    ...s.structures.map((x) => x.id),
    ...s.structures.flatMap((x) => [...x.nodes.map((n) => n.id), ...x.edges.map((e) => e.id)]),
    ...s.tokens.map((n) => n.id),
  ];
  requireRule(new Set(ids).size === ids.length, 'ID', '跨場景 ID 重複');
  for (const t of s.tokens)
    requireRule(
      t &&
        validId(t.id) &&
        validText(t.value) &&
        validText(t.label) &&
        validText(t.note) &&
        validPosition(t.position) &&
        typeof t.manualLit === 'boolean' &&
        typeof t.staging === 'boolean' &&
        typeof t.id === 'string' &&
        typeof t.value === 'string' &&
        typeof t.label === 'string' &&
        typeof t.note === 'string' &&
        t.position &&
        Object.values(t.position).every(Number.isFinite),
      'TOKEN',
      '非法 token',
    );
  if (s.selection) {
    const a = s.structures.find((x) => x.id === s.selection!.structureId);
    requireRule(
      a &&
        (!s.selection.nodeId || a.nodes.some((n) => n.id === s.selection!.nodeId)) &&
        (!s.selection.edgeId || a.edges.some((e) => e.id === s.selection!.edgeId)),
      'SELECTION',
      '選取引用不存在',
    );
  }
  if (s.teaching) {
    const t = s.teaching;
    const a = s.structures.find((x) => x.id === t.structureId);
    requireRule(
      a &&
        (t.mode === 'DFS' || t.mode === 'BFS') &&
        a.nodes.some((n) => n.id === t.start) &&
        Array.isArray(t.work) &&
        Array.isArray(t.visitOrder) &&
        Array.isArray(t.events) &&
        t.events.length <= 200,
      'TEACH',
      '非法教學狀態',
    );
    const refs = [
      ...t.work,
      ...t.visitOrder,
      ...Object.keys(t.states),
      ...(t.current ? [t.current] : []),
    ];
    const allowed = ['Default', 'Frontier', 'Current', 'Visited', 'Backtracked'];
    requireRule(
      t.work.length <= 100 &&
        t.visitOrder.length <= 100 &&
        new Set(t.visitOrder).size === t.visitOrder.length &&
        t.events.every(validText) &&
        validText(t.warning) &&
        Object.values(t.states).every((x) => allowed.includes(x)) &&
        Object.values(t.edgeStates).every((x) => allowed.includes(x)),
      'TEACH',
      '非法教學狀態 / 容量',
    );
    requireRule(
      refs.every((id) => a.nodes.some((n) => n.id === id)) &&
        Object.keys(t.edgeStates).every((id) => a.edges.some((e) => e.id === id)),
      'TEACH',
      '教學引用不存在',
    );
  }
}
function apply(scene: Scene, c: Command) {
  if (c.type === 'create') {
    const row = scene.nextRow++;
    const s = createStructure(c.kind!, c.name ?? `${c.kind} ${row}`, c.capacity ?? 8, row);
    s.position = c.position ?? {
      x: -3 + (scene.structures.length % 3) * 3,
      y: 2 - Math.floor(scene.structures.length / 3) * 2,
      z: 0,
    };
    scene.structures.push(s);
    scene.selection = { structureId: s.id };
    return;
  }
  if (c.type === 'token') {
    scene.tokens.push(node(c.value ?? '', c.position));
    return;
  }
  if (c.type === 'moveToken') {
    const t = scene.tokens.find((t) => t.id === c.tokenId);
    requireRule(t, 'TOKEN', 'token 不存在');
    if (c.targetId) {
      const s = scene.structures.find((s) => s.id === c.targetId);
      requireRule(s, 'STRUCTURE', '吸附容器不存在');
      apply(scene, {
        type: isArray(s) ? 'set' : 'add',
        structureId: s.id,
        index: c.index,
        tokenId: t.id,
        position: c.position
          ? { x: c.position.x - s.position.x, y: c.position.y - s.position.y, z: 0 }
          : undefined,
        action: isTree(s) && s.kind !== 'BST' ? (s.root ? 'staging' : 'root') : undefined,
      });
      if (isTree(s) && s.kind !== 'BST' && s.root !== t.id)
        apply(scene, {
          type: 'connect',
          structureId: s.id,
          nodeId: c.nodeId,
          targetId: t.id,
          port: c.port,
        });
    } else t.position = c.position!;
    return;
  }
  if (c.type === 'teach') {
    teach(scene, c);
    return;
  }
  const s = scene.structures.find((s) => s.id === c.structureId);
  requireRule(s, 'STRUCTURE', '請先選取容器');
  s.event = '完成';
  const topology = [
    'deleteStructure',
    'clear',
    'add',
    'remove',
    'connect',
    'disconnect',
    'set',
    'insert',
    'extract',
    'swap',
    'replace',
  ];
  if (scene.teaching && topology.includes(c.type))
    throw Object.assign(Error('請先 Reset Teaching 再改變拓撲'), { code: 'TEACH_LOCK' });
  const n = s.nodes.find((n) => n.id === c.nodeId);
  const e = s.edges.find((e) => e.id === c.edgeId);
  switch (c.type) {
    case 'rename':
      s.name = c.name ?? s.name;
      break;
    case 'move':
      if (n) n.position = c.position!;
      else s.position = c.position!;
      break;
    case 'deleteStructure':
      requireRule(c.confirmed, 'CONFIRM', '刪除容器須確認');
      scene.structures = scene.structures.filter((x) => x.id !== s.id);
      scene.selection = null;
      return;
    case 'clear':
      requireRule(c.confirmed, 'CONFIRM', '清空容器須確認');
      s.nodes = [];
      s.edges = [];
      s.order = [];
      s.slots = Array(s.capacity).fill(null);
      s.root = null;
      s.size = 0;
      s.head = 0;
      break;
    case 'mark':
    case 'unmark':
      requireRule(n || e, 'TARGET', '請選節點或邊');
      (n ?? e)!.manualLit = c.type === 'mark';
      break;
    case 'resetMarks':
      s.nodes.forEach((n) => (n.manualLit = false));
      s.edges.forEach((e) => (e.manualLit = false));
      break;
    case 'edit': {
      requireRule(n || e, 'TARGET', '請選節點或邊');
      const target = (n ?? e)!;
      if (c.note !== undefined) target.note = c.note;
      if (c.label !== undefined) target.label = c.label;
      if (n && c.value !== undefined) {
        if (s.kind === 'BST' && n.value !== c.value) {
          requireRule(!scene.teaching, 'TEACH_LOCK', '請先結束教學');
          const copy = structuredClone(n);
          if (n.staging) s.nodes = s.nodes.filter((x) => x.id !== n.id);
          else bstDelete(s, n.id);
          copy.value = c.value;
          s.nodes.push(copy);
          if (copy.staging) {
            copy.key = Number(copy.value);
            requireRule(
              copy.value.trim() !== '' && Number.isSafeInteger(copy.key),
              'KEY',
              'BST key 必須為安全整數',
            );
          } else bstInsert(s, copy);
        } else n.value = c.value;
      }
      break;
    }
    case 'capacity': {
      const cap = c.capacity!;
      requireRule(
        Number.isInteger(cap) && cap >= 1 && cap <= limits.capacity,
        'CAPACITY',
        '容量須為 1–32',
      );
      requireRule(
        isArray(s) || s.kind === 'Stack' || s.kind === 'Queue',
        'CAPACITY',
        '此容器不使用容量',
      );
      if (s.kind === 'FixedArray')
        requireRule(
          s.slots.slice(cap).every((x) => x === null),
          'DATA_LOSS',
          '縮容會丟資料，請先取出',
        );
      else requireRule(cap >= s.size, 'DATA_LOSS', '容量不可低於 Size');
      const old = s.slots;
      const next: (string | null)[] = Array(cap).fill(null);
      if (s.kind === 'Queue') {
        sequence(s).forEach((v, i) => (next[i] = v));
        s.head = 0;
      } else for (let i = 0; i < Math.min(cap, old.length); i++) next[i] = old[i];
      s.slots = next;
      s.event = `reallocation：配置 ${cap} 格，手動 copy；舊容量 ${s.capacity}`;
      s.capacity = cap;
      break;
    }
    case 'add':
    case 'set':
    case 'insert':
    case 'replace': {
      const t = c.tokenId ? scene.tokens.find((x) => x.id === c.tokenId) : undefined;
      requireRule(!c.tokenId || t, 'TOKEN', 'token 不存在');
      const nn = t
        ? structuredClone(t)
        : node(
            c.value ?? '',
            c.position ?? { x: s.nodes.length % 6, y: -1 - Math.floor(s.nodes.length / 6), z: 0 },
          );
      if (c.position) nn.position = c.position;
      if (isArray(s)) {
        const index = c.index ?? (s.kind === 'DynamicArray' ? s.size : s.slots.indexOf(null));
        requireRule(
          Number.isInteger(index) &&
            index >= 0 &&
            index < s.capacity + (s.kind === 'DynamicArray' ? 1 : 0),
          'BOUNDS',
          '索引越界',
        );
        if (s.kind === 'DynamicArray') {
          requireRule(index <= s.size, 'GAP', '只能在 size 位置 append，不可跳格');
          if (s.size === s.capacity && c.type !== 'replace') {
            requireRule(s.capacity < limits.capacity, 'OVERFLOW', '已達最大容量');
            const old = s.slots;
            s.capacity = Math.min(limits.capacity, s.capacity * 2);
            s.slots = Array(s.capacity).fill(null);
            for (let i = 0; i < old.length; i++) s.slots[i] = old[i];
            s.event = `倍增 reallocation：copy ${old.length} 格至 ${s.capacity}`;
          }
          if (c.type === 'replace') {
            requireRule(index < s.size, 'BOUNDS', 'Replace 須為已占用格');
            const old = s.slots[index];
            s.nodes = s.nodes.filter((n) => n.id !== old);
            s.slots[index] = nn.id;
          } else {
            requireRule(
              c.type === 'insert' || index === s.size,
              'OCCUPIED',
              '格位占用，請明確使用 Insert / Replace / Swap',
            );
            for (let i = s.size; i > index; i--) s.slots[i] = s.slots[i - 1];
            s.slots[index] = nn.id;
            s.size++;
          }
        } else {
          if (c.type === 'insert') {
            requireRule(s.slots.at(-1) === null, 'OVERFLOW', 'Insert shift 需要空尾格');
            for (let i = s.capacity - 1; i > index; i--) s.slots[i] = s.slots[i - 1];
          } else if (c.type === 'replace') {
            const old = s.slots[index];
            s.nodes = s.nodes.filter((n) => n.id !== old);
          } else
            requireRule(s.slots[index] === null, 'OCCUPIED', '格位占用，請明確 Replace / Swap');
          s.slots[index] = nn.id;
          s.size = s.slots.filter(Boolean).length;
        }
        s.nodes.push(nn);
      } else if (s.kind === 'Stack') {
        requireRule(s.size < s.capacity, 'OVERFLOW', 'Stack Overflow');
        s.nodes.push(nn);
        s.order.push(nn.id);
        s.size++;
      } else if (s.kind === 'Queue') {
        requireRule(s.size < s.capacity, 'OVERFLOW', 'Queue Overflow');
        s.slots[(s.head + s.size) % s.capacity] = nn.id;
        s.nodes.push(nn);
        s.size++;
      } else if (isList(s)) {
        s.nodes.push(nn);
        if (c.action === 'staging') nn.staging = true;
        else {
          s.order.splice(c.index ?? s.order.length, 0, nn.id);
        }
        rebuildList(s);
      } else if (s.kind === 'BST') {
        s.nodes.push(nn);
        if (c.action === 'staging') {
          nn.key = Number(nn.value);
          nn.staging = true;
          requireRule(
            nn.value.trim() !== '' && Number.isSafeInteger(nn.key),
            'KEY',
            'BST key 必須為安全整數',
          );
        } else bstInsert(s, nn);
        s.size = s.nodes.filter((n) => !n.staging).length;
        autoLayout(s);
      } else if (isTree(s)) {
        s.nodes.push(nn);
        if (c.action === 'root') {
          requireRule(!s.root, 'ROOT', '已經有 Root');
          s.root = nn.id;
        } else nn.staging = true;
        s.size = s.nodes.filter((n) => !n.staging).length;
      } else {
        s.nodes.push(nn);
        s.size = s.nodes.length;
      }
      if (t) scene.tokens = scene.tokens.filter((x) => x.id !== t.id);
      break;
    }
    case 'swap':
      requireRule(isArray(s), 'KIND', 'Swap 僅供 Array');
      {
        const a = c.index!,
          b = c.otherIndex!;
        requireRule(
          Number.isInteger(a) &&
            Number.isInteger(b) &&
            a >= 0 &&
            b >= 0 &&
            a < s.capacity &&
            b < s.capacity,
          'BOUNDS',
          '索引越界',
        );
        if (s.kind === 'DynamicArray')
          requireRule(a < s.size && b < s.size, 'GAP', '只能交換已使用格');
        [s.slots[a], s.slots[b]] = [s.slots[b], s.slots[a]];
      }
      break;
    case 'remove':
    case 'extract': {
      let nid = n?.id;
      if (isArray(s)) {
        const i = c.index ?? s.slots.indexOf(nid ?? '');
        requireRule(Number.isInteger(i) && i >= 0 && i < s.capacity, 'BOUNDS', '索引越界');
        nid = s.slots[i] ?? undefined;
        requireRule(nid, 'EMPTY', '格位為空');
        if (s.kind === 'DynamicArray' || c.action === 'shift') {
          for (let j = i; j < s.capacity - 1; j++) s.slots[j] = s.slots[j + 1];
          s.slots[s.capacity - 1] = null;
        } else s.slots[i] = null;
        s.size--;
      } else if (s.kind === 'Stack') {
        requireRule(s.size, 'UNDERFLOW', 'Stack Underflow');
        nid = s.order.at(-1);
        requireRule(!n || n.id === nid, 'LIFO', '僅 Top 可 Pop');
        s.order.pop();
        s.size--;
      } else if (s.kind === 'Queue') {
        requireRule(s.size, 'UNDERFLOW', 'Queue Underflow');
        nid = s.slots[s.head]!;
        requireRule(!n || n.id === nid, 'FIFO', '僅 Front 可 Dequeue');
        s.slots[s.head] = null;
        s.head = (s.head + 1) % s.capacity;
        s.size--;
      }
      requireRule(nid, 'NODE', '請選節點');
      const removed = s.nodes.find((n) => n.id === nid)!;
      if (c.type === 'extract') {
        requireRule(!isTree(s) && !isGraph(s), 'SEMANTIC', 'Tree / Graph 請用結構刪除');
        const token = structuredClone(removed);
        token.position = { x: s.position.x + 2, y: s.position.y - 2, z: 0 };
        token.staging = false;
        scene.tokens.push(token);
      }
      if (s.kind === 'BST') {
        if (removed.staging) s.nodes = s.nodes.filter((n) => n.id !== nid);
        else bstDelete(s, nid);
      } else if (isTree(s)) {
        const sub = descendants(s, nid);
        requireRule(removed.staging || c.confirmed, 'CONFIRM', '刪除子樹（含 root / leaf）須確認');
        s.nodes = s.nodes.filter((n) => !sub.includes(n.id));
        s.edges = s.edges.filter((e) => !sub.includes(e.fromId) && !sub.includes(e.toId));
        if (s.root === nid) s.root = null;
        s.size = s.nodes.filter((n) => !n.staging).length;
      } else {
        s.nodes = s.nodes.filter((n) => n.id !== nid);
        s.edges = s.edges.filter((e) => e.fromId !== nid && e.toId !== nid);
        s.order = s.order.filter((x) => x !== nid);
        if (isList(s)) rebuildList(s);
        if (isGraph(s)) s.size = s.nodes.length;
      }
      break;
    }
    case 'connect': {
      requireRule(n, 'NODE', '請選來源節點');
      const target = s.nodes.find((n) => n.id === c.targetId);
      requireRule(target, 'REFERENCE', '目標必須在相同容器');
      requireRule(n.id !== target.id, 'SELF', '不允許自連');
      if (isList(s)) {
        requireRule(s.order.includes(n.id), 'LIST', '來源須在正式串列');
        s.order = s.order.filter((x) => x !== target.id);
        s.order.splice(s.order.indexOf(n.id) + 1, 0, target.id);
        rebuildList(s);
        s.event = 'pointer 更新：合法插入 / 重排';
      } else if (isTree(s)) {
        requireRule(
          !n.staging && target.id !== s.root,
          'ROOT',
          '不可移動 Root 或使用 staging parent',
        );
        requireRule(!descendants(s, target.id).includes(n.id), 'CYCLE', 'Reparent 會產生 cycle');
        if (s.kind !== 'GeneralTree')
          requireRule(
            c.port &&
              (c.port === 'L' || c.port === 'R') &&
              !s.edges.some((e) => e.fromId === n.id && e.port === c.port && e.toId !== target.id),
            'PORT',
            '請選未占用的 L/R port',
          );
        s.edges = s.edges.filter((e) => e.toId !== target.id);
        target.staging = false;
        s.edges.push(edge(n.id, target.id, true, c.port));
        s.size = s.nodes.filter((n) => !n.staging).length;
      } else {
        requireRule(isGraph(s), 'KIND', '此容器不支援手動連邊');
        const directed = s.kind === 'DirectedGraph';
        requireRule(
          !s.edges.some(
            (e) =>
              (e.fromId === n.id && e.toId === target.id) ||
              (!directed && e.fromId === target.id && e.toId === n.id),
          ),
          'DUPLICATE_EDGE',
          '重邊被拒絕',
        );
        s.edges.push(edge(n.id, target.id, directed));
      }
      break;
    }
    case 'disconnect': {
      requireRule(e, 'EDGE', '請選邊');
      if (isList(s)) {
        requireRule(c.confirmed, 'CONFIRM', '斷開串列須確認移至 staging');
        s.order = s.order.filter((x) => x !== e.toId);
        rebuildList(s);
      } else if (isTree(s)) {
        requireRule(c.confirmed, 'CONFIRM', '須確認子樹分離至新容器，保留內部拓撲');
        const sub = descendants(s, e.toId);
        const detached = createStructure(s.kind, `${s.name} 分離子樹`, s.capacity, scene.nextRow++);
        detached.nodes = s.nodes.filter((n) => sub.includes(n.id));
        detached.edges = s.edges.filter((e) => sub.includes(e.fromId) && sub.includes(e.toId));
        detached.root = e.toId;
        detached.size = detached.nodes.length;
        detached.position = { x: s.position.x + 3, y: s.position.y - 1, z: s.position.z };
        scene.structures.push(detached);
        s.nodes = s.nodes.filter((n) => !sub.includes(n.id));
        s.edges = s.edges.filter((x) => !sub.includes(x.fromId) && !sub.includes(x.toId));
        s.size = s.nodes.filter((n) => !n.staging).length;
        s.event = '子樹已原子分離至新容器，保留內部邊與 identity';
      } else s.edges = s.edges.filter((x) => x.id !== e.id);
      break;
    }
    case 'reverse':
      requireRule(e && s.kind === 'DirectedGraph', 'EDGE', '請選 Directed Graph 邊');
      requireRule(
        !s.edges.some((x) => x.fromId === e.toId && x.toId === e.fromId),
        'DUPLICATE_EDGE',
        '反向邊已存在',
      );
      [e.fromId, e.toId] = [e.toId, e.fromId];
      break;
    case 'layout':
      autoLayout(s);
      break;
    default:
      throw Error(`未知命令 ${c.type}`);
  }
  if (s.kind === 'BST') s.size = s.nodes.filter((n) => !n.staging).length;
  s.revision++;
  if (scene.selection) {
    const sel = scene.selection;
    if (
      sel.structureId === s.id &&
      ((sel.nodeId && !s.nodes.some((n) => n.id === sel.nodeId)) ||
        (sel.edgeId && !s.edges.some((e) => e.id === sel.edgeId)))
    )
      scene.selection = { structureId: s.id };
  }
}
