import { validPosition, validId, validText } from '../core/validation';
import {
  id,
  isArray,
  isGraph,
  isList,
  isTree,
  kinds,
  limits,
  type Structure,
  type StructureKind,
  type NodeDto,
  type EdgeDto,
} from '../core/types';
export function requireRule(ok: unknown, code: string, message: string): asserts ok {
  if (!ok) throw Object.assign(new Error(message), { code });
}
export function createStructure(
  kind: StructureKind,
  name: string,
  capacity = 8,
  row = 1,
): Structure {
  requireRule(kinds.includes(kind), 'KIND', '未知容器');
  requireRule(
    Number.isInteger(capacity) && capacity >= 1 && capacity <= limits.capacity,
    'CAPACITY',
    '容量須為 1–32',
  );
  return {
    id: id(),
    name,
    kind,
    position: { x: 0, y: 0, z: 0 },
    capacity,
    size: 0,
    slots: Array(capacity).fill(null),
    order: [],
    nodes: [],
    edges: [],
    root: null,
    head: 0,
    row,
    revision: 0,
    event: '已建立空容器',
  };
}
export function node(value: string, position = { x: 0, y: 0, z: 0 }, staging = false): NodeDto {
  return { id: id(), label: value, value, manualLit: false, note: '', position, staging };
}
export function edge(fromId: string, toId: string, directed = true, port?: 'L' | 'R'): EdgeDto {
  return { id: id(), fromId, toId, directed, manualLit: false, note: '', label: '', port };
}
export function sequence(s: Structure): string[] {
  if (isArray(s)) return s.slots.filter((x): x is string => x !== null);
  if (s.kind === 'Queue')
    return Array.from({ length: s.size }, (_, i) => s.slots[(s.head + i) % s.capacity]!).filter(
      Boolean,
    );
  return s.order;
}
export function rebuildList(s: Structure) {
  const old = new Map(s.edges.map((e) => [`${e.fromId}:${e.toId}`, e]));
  const pairs: [string, string][] = [];
  for (let i = 1; i < s.order.length; i++) pairs.push([s.order[i - 1], s.order[i]]);
  if (s.kind === 'CircularList' && s.order.length) pairs.push([s.order.at(-1)!, s.order[0]]);
  if (s.kind === 'DoublyList')
    for (let i = 1; i < s.order.length; i++) pairs.push([s.order[i], s.order[i - 1]]);
  s.edges = pairs.map(([a, b]) => old.get(`${a}:${b}`) ?? edge(a, b));
  s.size = s.order.length;
  s.nodes.forEach((n) => (n.staging = !s.order.includes(n.id)));
}
export function descendants(s: Structure, n: string): string[] {
  const found = new Set<string>();
  function visit(x: string) {
    if (found.has(x)) return;
    found.add(x);
    s.edges.filter((e) => e.fromId === x).forEach((e) => visit(e.toId));
  }
  visit(n);
  return [...found];
}
export function bstInsert(s: Structure, n: NodeDto) {
  const key = Number(n.value);
  requireRule(n.value.trim() !== '' && Number.isSafeInteger(key), 'KEY', 'BST key 必須為安全整數');
  requireRule(
    !s.nodes.some((x) => x.id !== n.id && x.key === key),
    'DUPLICATE_KEY',
    'BST key 不可重複',
  );
  n.key = key;
  n.staging = false;
  if (!s.root) {
    s.root = n.id;
    return;
  }
  let current = s.root;
  const path: string[] = [];
  for (;;) {
    const p = s.nodes.find((x) => x.id === current)!;
    const port = key < p.key! ? 'L' : 'R';
    path.push(`${p.key} ${port}`);
    const e = s.edges.find((e) => e.fromId === current && e.port === port);
    if (e) {
      current = e.toId;
    } else {
      s.edges.push(edge(current, n.id, true, port));
      break;
    }
  }
  s.event = `比較路徑：${path.join(' → ')}`;
}
export function bstDelete(s: Structure, nid: string) {
  const incoming = s.edges.find((e) => e.toId === nid);
  const left = s.edges.find((e) => e.fromId === nid && e.port === 'L');
  const right = s.edges.find((e) => e.fromId === nid && e.port === 'R');
  function transplant(a: string, b: string | null) {
    const p = s.edges.find((e) => e.toId === a);
    s.edges = s.edges.filter((e) => e.toId !== a);
    if (!p) s.root = b;
    else if (b) s.edges.push({ ...p, toId: b });
  }
  if (!left || !right) transplant(nid, left?.toId ?? right?.toId ?? null);
  else {
    let successor = right.toId;
    let e: EdgeDto | undefined;
    while ((e = s.edges.find((e) => e.fromId === successor && e.port === 'L'))) successor = e.toId;
    if (successor !== right.toId) {
      const sr = s.edges.find((e) => e.fromId === successor && e.port === 'R');
      transplant(successor, sr?.toId ?? null);
      s.edges = s.edges.filter((e) => e.fromId !== successor);
      s.edges.push(edge(successor, right.toId, true, 'R'));
    }
    transplant(nid, successor);
    s.edges.push(edge(successor, left.toId, true, 'L'));
    s.event = `中序後繼 ${s.nodes.find((n) => n.id === successor)?.key} 替代 ${s.nodes.find((n) => n.id === nid)?.key}`;
  }
  s.edges = s.edges.filter((e) => e.fromId !== nid && e.toId !== nid);
  s.nodes = s.nodes.filter((n) => n.id !== nid);
  if (incoming && s.root === nid) s.root = null;
  s.size = s.nodes.length;
}
export function adjacency(s: Structure) {
  const ids = s.nodes.filter((n) => !n.staging).map((n) => n.id);
  const matrix = ids.map((a) =>
    ids.map((b) =>
      s.edges.some(
        (e) => (e.fromId === a && e.toId === b) || (!e.directed && e.fromId === b && e.toId === a),
      )
        ? 1
        : 0,
    ),
  );
  return {
    ids,
    matrix,
    list: ids.map((a, i) => ({
      id: a,
      neighbors: ids.filter((_, j) => matrix[i][j]),
      out: matrix[i].reduce<number>((a, b) => a + b, 0),
      in: matrix.reduce((a, row) => a + row[i], 0),
    })),
  };
}
export function validateStructure(s: Structure) {
  requireRule(
    s &&
      validId(s.id) &&
      validText(s.name) &&
      validPosition(s.position) &&
      Number.isInteger(s.row) &&
      s.row > 0 &&
      Number.isInteger(s.revision) &&
      s.revision >= 0 &&
      validText(s.event),
    'SCHEMA',
    '容器必要欄位不合法',
  );
  requireRule(
    s && kinds.includes(s.kind) && typeof s.id === 'string' && typeof s.name === 'string',
    'SCHEMA',
    '容器格式錯誤',
  );
  requireRule(
    Number.isInteger(s.capacity) && s.capacity >= 1 && s.capacity <= limits.capacity,
    'CAPACITY',
    '非法容量',
  );
  requireRule(
    Number.isInteger(s.size) &&
      s.size >= 0 &&
      Array.isArray(s.nodes) &&
      Array.isArray(s.edges) &&
      Array.isArray(s.order) &&
      Array.isArray(s.slots),
    'SCHEMA',
    '非法集合',
  );
  const ids = new Set(s.nodes.map((n) => n.id));
  requireRule(ids.size === s.nodes.length, 'ID', '重複 Node ID');
  requireRule(
    s.nodes.every(
      (n) =>
        validId(n.id) &&
        validText(n.label) &&
        validText(n.value) &&
        validText(n.note) &&
        validPosition(n.position),
    ),
    'NODE',
    '非法 Node ID / 文字 / 座標',
  );
  requireRule(
    s.edges.every(
      (e) =>
        validId(e.id) && typeof e.directed === 'boolean' && validText(e.label) && validText(e.note),
    ),
    'EDGE',
    '非法 Edge 欄位',
  );
  if (s.kind === 'BST') {
    requireRule(
      s.nodes.every(
        (n) => Number.isSafeInteger(n.key) && n.value.trim() !== '' && Number(n.value) === n.key,
      ),
      'KEY',
      'BST key 必須為安全整數且與 value 一致',
    );
    requireRule(
      new Set(s.nodes.map((n) => n.key)).size === s.nodes.length,
      'DUPLICATE_KEY',
      'BST key 不可重複',
    );
  }
  for (const n of s.nodes)
    requireRule(
      typeof n.id === 'string' &&
        typeof n.value === 'string' &&
        typeof n.label === 'string' &&
        typeof n.note === 'string' &&
        typeof n.manualLit === 'boolean' &&
        typeof n.staging === 'boolean' &&
        n.position &&
        Object.values(n.position).every(Number.isFinite),
      'NODE',
      '非法 Node',
    );
  requireRule(
    s.position && Object.values(s.position).every(Number.isFinite),
    'POSITION',
    '非法座標',
  );
  const pairs = new Set<string>();
  for (const e of s.edges) {
    requireRule(
      ids.has(e.fromId) &&
        ids.has(e.toId) &&
        typeof e.id === 'string' &&
        typeof e.note === 'string' &&
        typeof e.label === 'string' &&
        typeof e.manualLit === 'boolean',
      'REFERENCE',
      '非法邊引用',
    );
    const key = !e.directed ? [e.fromId, e.toId].sort().join(':') : `${e.fromId}:${e.toId}`;
    requireRule(!pairs.has(key), 'DUPLICATE_EDGE', '重複邊');
    pairs.add(key);
    if (isGraph(s))
      requireRule(
        e.fromId !== e.toId && e.directed === (s.kind === 'DirectedGraph'),
        'EDGE',
        '非法圖邊',
      );
  }
  requireRule(new Set(s.edges.map((e) => e.id)).size === s.edges.length, 'ID', '重複 Edge ID');
  requireRule(
    s.order.every((x) => ids.has(x)) && new Set(s.order).size === s.order.length,
    'ORDER',
    '非法序列',
  );
  if (isArray(s) || s.kind === 'Queue') {
    requireRule(
      s.slots.length === s.capacity && s.slots.every((x) => x === null || ids.has(x)),
      'SLOTS',
      '非法 backing array',
    );
    const filled = s.slots.filter((x) => x !== null);
    requireRule(
      new Set(filled).size === filled.length &&
        filled.length === s.size &&
        filled.length === s.nodes.length,
      'SIZE',
      '格位數不一致',
    );
    if (s.kind === 'DynamicArray')
      requireRule(
        s.slots.slice(0, s.size).every((x) => x !== null) &&
          s.slots.slice(s.size).every((x) => x === null),
        'CONTIGUOUS',
        'Dynamic Array 不可有空洞',
      );
    if (s.kind === 'Queue') {
      requireRule(
        Number.isInteger(s.head) && s.head >= 0 && s.head < s.capacity,
        'HEAD',
        '非法 ring index',
      );
      requireRule(sequence(s).length === s.size, 'RING', 'Queue ring 不連續');
    }
  } else if (isList(s)) {
    requireRule(s.size === s.order.length, 'SIZE', 'List size 不一致');
    const expected = structuredClone(s);
    rebuildList(expected);
    requireRule(
      JSON.stringify(expected.edges.map((e) => [e.fromId, e.toId])) ===
        JSON.stringify(s.edges.map((e) => [e.fromId, e.toId])),
      'POINTER',
      'List 指標不合法',
    );
    requireRule(
      s.nodes.every((n) => n.staging === !s.order.includes(n.id)),
      'STAGING',
      'List staging 不一致',
    );
  } else if (s.kind === 'Stack')
    requireRule(
      s.order.length === s.size && s.size <= s.capacity && s.nodes.length === s.size,
      'STACK',
      '非法 Stack',
    );
  else if (isTree(s)) {
    const active = s.nodes.filter((n) => !n.staging);
    requireRule(s.size === active.length, 'SIZE', 'Tree size 不一致');
    requireRule((active.length === 0) === (s.root === null), 'ROOT', '根不一致');
    if (s.root)
      requireRule(
        active.some((n) => n.id === s.root),
        'ROOT',
        '根不存在',
      );
    const incoming = new Map<string, number>();
    for (const e of s.edges) {
      requireRule(
        !s.nodes.find((n) => n.id === e.fromId)!.staging &&
          !s.nodes.find((n) => n.id === e.toId)!.staging,
        'STAGING',
        '不可連接 staging',
      );
      incoming.set(e.toId, (incoming.get(e.toId) ?? 0) + 1);
      if (s.kind !== 'GeneralTree')
        requireRule(
          (e.port === 'L' || e.port === 'R') &&
            s.edges.filter((x) => x.fromId === e.fromId && x.port === e.port).length === 1,
          'PORT',
          'Binary port 占用',
        );
    }
    for (const n of active)
      requireRule(
        (incoming.get(n.id) ?? 0) === (n.id === s.root ? 0 : 1),
        'PARENT',
        '每節點須有唯一 parent',
      );
    if (s.root) {
      const seen = new Set<string>();
      function walk(x: string, min = -Infinity, max = Infinity) {
        requireRule(!seen.has(x), 'CYCLE', 'Tree cycle');
        seen.add(x);
        const n = s.nodes.find((n) => n.id === x)!;
        if (s.kind === 'BST')
          requireRule(
            Number.isSafeInteger(n.key) && n.key! > min && n.key! < max,
            'BST_ORDER',
            'BST 祖先界違反',
          );
        for (const e of s.edges.filter((e) => e.fromId === x))
          walk(
            e.toId,
            s.kind === 'BST' && e.port === 'R' ? n.key! : min,
            s.kind === 'BST' && e.port === 'L' ? n.key! : max,
          );
      }
      walk(s.root);
      requireRule(seen.size === active.length, 'FOREST', 'Tree 不可有失聯節點');
    }
  } else requireRule(s.size === s.nodes.length, 'SIZE', 'Graph size 不一致');
}
export function autoLayout(s: Structure) {
  if (isTree(s) && s.root) {
    let leaf = 0;
    function place(nid: string, depth: number): number {
      const children = s.edges
        .filter((e) => e.fromId === nid)
        .sort((a, b) => (a.port ?? '').localeCompare(b.port ?? ''));
      const xs = children.map((e) => place(e.toId, depth + 1));
      const x = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : leaf++ * 1.1;
      const n = s.nodes.find((n) => n.id === nid)!;
      n.position = { x, y: -depth * 1.2, z: 0 };
      return x;
    }
    place(s.root, 0);
    const rootX = s.nodes.find((n) => n.id === s.root)!.position.x;
    s.nodes.filter((n) => !n.staging).forEach((n) => (n.position.x -= rootX));
  } else
    s.nodes.forEach(
      (n, i) => (n.position = { x: (i % 8) * 1.05, y: -Math.floor(i / 8) * 1.2, z: 0 }),
    );
}
