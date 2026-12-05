import '../styles/main.css';
import { Store } from '../commands/dispatcher';
import {
  kinds,
  isArray,
  isTree,
  isList,
  type Command,
  type StructureKind,
  type Position,
} from '../core/types';
import { el, button, field, input, select, panel, type ActionButton } from '../ui/dom';
import { renderInspector } from '../ui/inspector';
import { LabRenderer, type Hit } from '../rendering/scene';
import { CameraPipeline, type VisionFrame } from '../vision/camera';
import { HandIdentity, Pinch, distance, pinchRatio } from '../vision/features';
import { SignalFilter, type FilterMode } from '../vision/filters';
import { landmarkToScreen } from '../interaction/mapping';
import { SnapManager, type Candidate } from '../interaction/snap';
import { GestureFSM } from '../interaction/fsm';
import { Authority } from '../synchronization/channel';
import { exportScene, importScene } from '../persistence/json';
const app = document.querySelector<HTMLDivElement>('#app')!;
const store = new Store();
let mode = 'Select';
let metrics: Record<string, unknown> = {
  status: '相機尚未啟動',
  delegate: 'CPU/WASM',
  camera: 'NOT RUN',
};
let preview: Record<string, unknown> | null = null;
const top = el('header', '', 'topbar');
top.append(el('span', 'AR', 'badge'), el('h1', 'DATA STRUCTURE LAB'));
const status = el('span', '相機尚未啟動 · 空白場景', 'status');
top.append(status);
app.append(top);
const stage = el('main', '', 'stage');
const frameCanvas = el('canvas', '', 'frame'),
  skeleton = el('canvas', '', 'skeleton');
stage.append(frameCanvas);
app.append(stage);
let renderer: LabRenderer;
let renderingActive = true;
try {
  renderer = new LabRenderer(stage);
} catch (e) {
  app.append(el('p', `WebGL 無法初始化：${e}。請啟用瀏覽器硬體加速並重新整理。`));
  throw e;
}
stage.append(skeleton);
renderer.onContextLoss = () => {
  cancel();
  message('WebGL context lost，操作已取消；請等待復原或重新整理。', true);
};
function pauseRenderer() {
  if (!renderingActive) return;
  renderer.dispose();
  renderingActive = false;
  frameCanvas.getContext('2d')?.clearRect(0, 0, frameCanvas.width, frameCanvas.height);
  skeleton.getContext('2d')?.clearRect(0, 0, skeleton.width, skeleton.height);
}
function resumeRenderer() {
  if (renderingActive) return;
  renderer = new LabRenderer(stage);
  renderer.onContextLoss = () => {
    cancel();
    message('WebGL context lost，請重新啟動', true);
  };
  stage.append(skeleton);
  renderingActive = true;
  renderer.update(store.state);
}
const left = el('aside', '', 'sidebar'),
  right = el('aside', '', 'sidebar right');
app.append(left, right);
for (const sidebar of [left, right]) {
  const navigation = el('nav', '', 'grid scroll-nav');
  navigation.append(
    button('↑ 捲動', () => sidebar.scrollBy({ top: -240, behavior: 'smooth' })),
    button('↓ 捲動', () => sidebar.scrollBy({ top: 240, behavior: 'smooth' })),
  );
  sidebar.append(navigation);
}
const notice = el('div', '先 Start Camera，張開手掌後捏合操作。實體滑鼠可用於排錯。', 'notice');
right.append(notice);
function message(text: string, error = false) {
  notice.textContent = text;
  notice.classList.toggle('error', error);
}
const modelPanel = panel('01 / 容器');
const kind = select([...kinds]);
const name = input('');
const capacity = input('8', 'number');
capacity.min = '1';
capacity.max = '32';
modelPanel.append(
  field('類型', kind),
  field('名稱（可留空）', name),
  field('容量 / 格數 1–32', capacity),
);
left.append(modelPanel);
const value = input(''),
  label = input(''),
  note = input(''),
  index = input('0', 'number'),
  other = input('1', 'number'),
  port = select(['L', 'R']),
  confirmed = input('', 'checkbox');
const editPanel = panel('02 / 輸入與確認');
editPanel.append(
  field('值 / BST 整數 key', value),
  field('Label', label),
  field('備註', note),
  field('Index / List 插入位置', index),
  field('Swap 另一索引', other),
  field('Binary child port', port),
  field('確認刪除 / 清空 / 子樹 / 分離', confirmed),
);
left.append(editPanel);
const selected = () =>
  store.state.structures.find((s) => s.id === store.state.selection?.structureId);
const base = (): Command => ({
  type: '',
  structureId: store.state.selection?.structureId,
  nodeId: store.state.selection?.nodeId,
  edgeId: store.state.selection?.edgeId,
  index: Number(index.value),
  otherIndex: Number(other.value),
  capacity: Number(capacity.value),
  value: value.value,
  label: label.value,
  note: note.value,
  port: port.value as 'L' | 'R',
  confirmed: confirmed.checked,
});
function run(c: Command) {
  const result = store.dispatch(c);
  if (
    c.confirmed &&
    result.ok &&
    ['clear', 'deleteStructure', 'remove', 'disconnect'].includes(c.type)
  )
    confirmed.checked = false;
  message(`${result.ok ? '✓' : result.code} ${result.message}`, !result.ok);
  return result;
}
const creation = button('建立空容器', () =>
  run({
    type: 'create',
    kind: kind.value as StructureKind,
    name: name.value || undefined,
    capacity: Number(capacity.value),
  }),
);
modelPanel.append(creation);
const tools = panel('03 / 手勢工具');
const modeGrid = el('div', '', 'modes');
const modeButtons = new Map<string, HTMLButtonElement>();
for (const text of [
  'Select',
  'Move',
  'Create',
  'Connect',
  'Edit',
  'Delete',
  'Resize',
  'Mark',
  'Unmark',
  'DFS',
  'BFS',
  'Reset Marks',
]) {
  const b = button(text, () => {
    cancel();
    if (text === 'Reset Marks') {
      run({ ...base(), type: 'resetMarks' });
      return;
    }
    if (text === 'DFS' || text === 'BFS') {
      run({ ...base(), type: 'teach', action: 'start', mode: text });
      return;
    }
    mode = text;
    modeButtons.forEach((b, k) => b.classList.toggle('active', k === mode));
    status.textContent = `${mode} · ${selected()?.name ?? '未選取容器'}`;
  });
  modeButtons.set(text, b);
  modeGrid.append(b);
}
modeButtons.get('Select')!.classList.add('active');
tools.append(modeGrid);
left.append(tools);
const actions = panel('物件操作');
const actionGrid = el('div', '', 'grid');
function action(text: string, type: string, extra: Partial<Command> = {}) {
  actionGrid.append(button(text, () => run({ ...base(), ...extra, type })));
}
action('新增 / Push / Enqueue', 'add', { index: undefined });
action('建立 Root', 'add', { action: 'root' });
action('新增 staging', 'add', { action: 'staging' });
action('插入 / Insert', 'insert');
action('Set 空格', 'set');
action('Replace', 'replace');
action('Swap', 'swap');
action('刪除 / Pop / Dequeue', 'remove');
action('Delete shift', 'remove', { action: 'shift' });
action('取出為 token', 'extract');
action('編輯值 / 標註', 'edit');
action('Rename 容器', 'rename');
action('套用容量 / reallocate', 'capacity');
action('斷邊 / 分離', 'disconnect');
action('Reverse 邊', 'reverse');
action('AutoLayout', 'layout');
action('Clear 容器', 'clear');
action('Delete 容器', 'deleteStructure');
actionGrid.append(
  button('建立自由 token', () =>
    run({ type: 'token', value: value.value, position: { x: 0, y: -2, z: 0 } }),
  ),
);
actions.append(actionGrid);
right.append(actions);
const targetNode = select([]);
actions.append(
  field('Connect / Reparent 目標（捏合選單逐一切換）', targetNode),
  button('Connect 選取 → 目標', () =>
    run({ ...base(), type: 'connect', targetId: targetNode.value }),
  ),
);
const extra = el('div', '', 'grid');
extra.append(
  button('Access / Peek', () => {
    const s = selected();
    if (!s) return;
    const nid = isArray(s)
      ? s.slots[Number(index.value)]
      : s.kind === 'Stack'
        ? s.order.at(-1)
        : s.kind === 'Queue'
          ? s.slots[s.head]
          : s.order[0];
    const n = s.nodes.find((n) => n.id === nid);
    if (n) {
      store.select({ structureId: s.id, nodeId: n.id });
      message(`Access / Peek：${n.value}`);
    } else message('Empty / 索引無資料', true);
  }),
  button('List 新增頭', () => run({ ...base(), type: 'add', index: 0 })),
  button('List 新增尾', () => run({ ...base(), type: 'add', index: undefined })),
  button('Insert Before', () => {
    const s = selected();
    if (s && isList(s))
      run({
        ...base(),
        type: 'insert',
        index: s.order.indexOf(store.state.selection?.nodeId ?? ''),
      });
  }),
  button('Insert After', () => {
    const s = selected();
    if (s && isList(s))
      run({
        ...base(),
        type: 'insert',
        index: s.order.indexOf(store.state.selection?.nodeId ?? '') + 1,
      });
  }),
);
actions.append(extra);
const view = panel('操作平面 / 視野');
const viewButtons = el('div', '', 'grid');
viewButtons.append(
  button('縮小視野', () => renderer.zoom(1.2)),
  button('放大視野', () => renderer.zoom(1 / 1.2)),
  button('←', () => renderer.pan(-1, 0)),
  button('→', () => renderer.pan(1, 0)),
  button('↑', () => renderer.pan(0, 1)),
  button('↓', () => renderer.pan(0, -1)),
  button('取消選取', () => {
    cancel();
    store.select(null);
  }),
);
view.append(viewButtons);
right.append(view);
// Rename shares the same dispatcher with gesture UI and uses the name field.
const renameButton = Array.from(actionGrid.querySelectorAll('button')).find(
  (b) => b.textContent === 'Rename 容器',
)! as ActionButton;
const rename = () => run({ ...base(), type: 'rename', name: name.value });
renameButton.replaceWith(button('Rename 容器', rename));
const listPanel = panel('容器清單 / 選取'),
  list = el('div', '', 'grid');
listPanel.append(list);
right.append(listPanel);
const inspector = el('div');
right.append(inspector);
const teachPanel = el('footer', '', 'teaching');
const teachIntro = el('div');
teachIntro.append(
  el('h2', 'MANUAL TEACHING'),
  el('p', '選 Tree / Graph 節點 → DFS / BFS。每一步均由你決定；系統不自動搜尋。', 'hint'),
);
const teachButtons = el('div', '', 'grid');
for (const [text, actionName] of [
  ['Current', 'current'],
  ['Discover', 'discover'],
  ['Visit', 'visit'],
  ['Push', 'push'],
  ['Pop', 'pop'],
  ['Enqueue', 'enqueue'],
  ['Dequeue', 'dequeue'],
  ['Backtrack', 'backtrack'],
  ['Traverse', 'traverse'],
  ['新起點', 'startpoint'],
  ['Reset Teaching', 'reset'],
])
  teachButtons.append(button(text, () => run({ ...base(), type: 'teach', action: actionName })));
const teachingState = el('pre', '尚未開始教學');
teachPanel.append(teachIntro, teachButtons, teachingState);
app.append(teachPanel);
const metricsPanel = panel('追蹤 / 濾波');
const filter = select(['OneEuro', 'EMA', 'Raw']),
  preprocessing = select(['None', 'Gamma', 'CLAHE']);
metricsPanel.append(field('Filter', filter), field('Preprocess', preprocessing));
const enter = input('.25', 'number'),
  exit = input('.40', 'number');
metricsPanel.append(
  field('Pinch enter', enter),
  field('Pinch exit', exit),
  button('套用門檻', () => {
    if (Number(enter.value) > 0 && Number(exit.value) > Number(enter.value)) {
      for (const state of hands.values()) {
        state.pinch.enter = Number(enter.value);
        state.pinch.exit = Number(exit.value);
      }
      cancel();
      message('門檻已更新，請先張開手掌重新武裝');
    } else message('須 0 < enter < exit', true);
  }),
);
left.append(metricsPanel);
const camera = new CameraPipeline(onFrame, (text) => {
  if (/相機中斷|Worker 中斷|推論錯誤|Fallback 推論失敗|相機未啟動/.test(text)) {
    cancel();
    pauseRenderer();
  }
  status.textContent = text;
  metrics.status = text;
});
preprocessing.onchange = () => (camera.mode = preprocessing.value as 'None' | 'Gamma' | 'CLAHE');
filter.onchange = () => {
  cancel();
  hands.clear();
};
top.append(
  button('Start Camera', () => {
    cancel();
    identity.reset();
    hands.clear();
    resumeRenderer();
    void camera.start();
  }),
  button('Stop', () => {
    camera.stop();
    cancel();
    pauseRenderer();
    status.textContent = '相機已停止';
  }),
);
const sync = new Authority(
  () => store.state,
  () => ({ ...metrics, renderFps: renderer.fps }),
  () => preview,
);
const monitorLink = el('a', '監控視窗連結', 'link');
monitorLink.href = sync.url();
monitorLink.target = '_blank';
const openMonitor = button('Open Monitor', () => {
  const windowRef = window.open(sync.url(), '_blank', 'popup,width=1100,height=760');
  message(
    windowRef
      ? '請確認監控已成為獨立 OS 視窗；可各自移動與縮放。'
      : 'Popup 被阻擋：請使用下方連結，將分頁移至新視窗。',
    !windowRef,
  );
});
top.append(
  openMonitor,
  button('收合', () => app.classList.toggle('collapsed')),
);
right.append(
  monitorLink,
  el('p', '若瀏覽器開成分頁，請將該分頁拖成獨立視窗。Monitor 只有讀取權限。', 'hint'),
);
const persistence = panel('場景');
const file = el('input');
file.type = 'file';
file.accept = '.json,application/json';
file.onchange = async () => {
  try {
    if (file.files?.[0]) {
      cancel();
      store.replace(await importScene(file.files[0]));
      message('匯入成功');
    }
  } catch (e) {
    message(`匯入拒絕：${e}`, true);
  }
  file.value = '';
};
persistence.append(
  button('Export JSON', () => exportScene(store.state)),
  file,
  button('Undo', () => {
    cancel();
    store.undo();
  }),
  button('Redo', () => {
    cancel();
    store.redo();
  }),
);
left.append(persistence);
function refresh() {
  if (renderingActive) renderer.update(store.state);
  list.replaceChildren();
  for (const s of store.state.structures)
    list.append(
      button(`${s.name} (${s.size})`, () => {
        cancel();
        store.select({ structureId: s.id });
      }),
    );
  renderInspector(inspector, store.state);
  const previousTarget = targetNode.value;
  targetNode.replaceChildren();
  for (const n of selected()?.nodes ?? []) {
    const o = el('option', `${n.label} ${n.staging ? '[staging]' : ''}`);
    o.value = n.id;
    targetNode.append(o);
  }
  if ([...targetNode.options].some((o) => o.value === previousTarget))
    targetNode.value = previousTarget;
  const t = store.state.teaching;
  teachingState.textContent = t
    ? `${t.mode} · Current: ${t.current ?? '—'}\n${t.mode === 'DFS' ? 'Stack bottom → top' : 'Queue front → rear'}: ${t.work.map((id) => selected()?.nodes.find((n) => n.id === id)?.label ?? id).join(' / ')}\nVisit: ${t.visitOrder.map((id) => selected()?.nodes.find((n) => n.id === id)?.label ?? id).join(' → ')}\n${t.warning}\n標準 adjacency-list DFS/BFS: O(V+E)`
    : '尚未開始教學 · Visit 只記錄明確操作';
  sync.send();
}
store.listeners.add(refresh);
refresh();
const fsm = new GestureFSM(),
  snap = new SnapManager(),
  identity = new HandIdentity();
const hands = new Map<
  string,
  { pinch: Pinch; fx: SignalFilter; fy: SignalFilter; last: number; x: number; y: number }
>();
let captured: {
  hit: Hit | null;
  ui: ActionButton | null;
  x: number;
  y: number;
  world: Position;
  owner: string;
  mode: string;
  revision: number;
} | null = null;
let resize: {
  ids: string[];
  d0: number;
  n0: number;
  capacity: number;
  structureId: string;
} | null = null;
let completedFrames = 0;
let lastFrame = 0,
  lastCapture = 0;
const latencies: number[] = [];
let pointerDebug = false;
function cancel() {
  fsm.cancel();
  snap.reset();
  captured = null;
  resize = null;
  preview = null;
  for (const h of hands.values()) h.pinch.suspend();
}
function hasInputFocus() {
  return (
    document.activeElement instanceof HTMLInputElement ||
    document.activeElement instanceof HTMLSelectElement ||
    document.activeElement instanceof HTMLTextAreaElement
  );
}
function uiAt(x: number, y: number) {
  const rect = stage.getBoundingClientRect();
  const element = document.elementFromPoint(rect.left + x, rect.top + y);
  return (element?.closest('button,[data-gesture]') ??
    element?.closest('aside,header,footer')) as ActionButton | null;
}
function start(x: number, y: number, owner: string, epoch: number) {
  if (hasInputFocus()) {
    message('輸入中：Enter 離開欄位後再使用手勢');
    return;
  }
  const ui = uiAt(x, y);
  const hit = ui ? null : renderer.hit(x, y);
  if (fsm.phase === 'Suspended') return;
  captured = {
    hit,
    ui,
    x,
    y,
    world: renderer.world(x, y),
    owner,
    mode,
    revision: store.state.revision,
  };
  fsm.capture(ui ? 'ui' : JSON.stringify(hit ?? { empty: true }), mode, performance.now(), epoch);
  if (hit?.structureId && !ui)
    store.select({ structureId: hit.structureId, nodeId: hit.nodeId, edgeId: hit.edgeId });
}
function update(x: number, y: number) {
  if (!captured) return;
  fsm.update(performance.now());
  const world = renderer.world(x, y);
  const scale = stage.clientWidth / 1280;
  const candidates = renderer
    .candidates()
    .filter((c) => {
      const s = store.state.structures.find((s) => s.id === c.structureId);
      return !!s;
    })
    .filter((c) => Math.hypot(c.x - x, c.y - y) <= 36 * scale)
    .map((c) => {
      let command: Command | null = null;
      if (captured?.hit?.tokenId)
        command = {
          type: 'moveToken',
          tokenId: captured.hit.tokenId,
          targetId: c.structureId,
          nodeId: c.nodeId,
          index: c.index,
          port: port.value as 'L' | 'R',
          position: world,
        };
      else if (
        captured?.mode === 'Connect' &&
        c.structureId === captured.hit?.structureId &&
        c.nodeId
      )
        command = {
          type: 'connect',
          structureId: c.structureId,
          nodeId: captured.hit.nodeId,
          targetId: c.nodeId,
          port: port.value as 'L' | 'R',
        };
      const result = command ? store.check(command) : { ok: false, message: '沒有合法目標' };
      return { ...c, valid: result.ok, reason: result.message };
    });
  const target = snap.update(x, y, candidates as Candidate[], scale);
  if (captured.mode === 'Connect' && !target)
    message(
      `無效預覽：${candidates.find((c) => !c.valid)?.reason ?? '請移向同容器的合法節點'}`,
      true,
    );
  preview = {
    x,
    y,
    world,
    target,
    mode: captured.mode,
    source: captured.hit,
    invalid: captured.mode === 'Connect' && !target,
    reason: candidates.find((c) => !c.valid)?.reason,
  };
}
function release(x: number, y: number, owner: string, epoch: number) {
  const c = captured;
  if (!c || c.owner !== owner || !fsm.release(performance.now(), epoch)) return;
  if (store.state.revision !== c.revision) {
    cancel();
    message('場景已改變，預覽取消', true);
    return;
  }
  const target = snap.current;
  captured = null;
  preview = null;
  snap.reset();
  if (c.ui) {
    if (uiAt(x, y) === c.ui) c.ui.gestureAction?.();
    return;
  }
  const hit = c.hit;
  const command = {
    ...base(),
    structureId: hit?.structureId ?? store.state.selection?.structureId,
    nodeId: hit?.nodeId,
    edgeId: hit?.edgeId,
    index: hit?.index ?? Number(index.value),
  };
  if (c.mode === 'Move' && hit) {
    if (hit.tokenId) {
      run({
        type: 'moveToken',
        tokenId: hit.tokenId,
        position: renderer.world(x, y),
        targetId: target?.structureId,
        index: target?.index,
        nodeId: target?.nodeId,
        port: port.value as 'L' | 'R',
      });
    } else if (hit.nodeId) {
      const s = selected();
      if (s && (isArray(s) || s.kind === 'Stack' || s.kind === 'Queue')) {
        message('元素位置由容器語義決定。請取出為 token，或拖曳容器標題移動整體。', true);
        return;
      }
      const p = renderer.world(x, y);
      if (s)
        run({
          ...command,
          type: 'move',
          position: { x: p.x - s.position.x, y: p.y - s.position.y, z: 0 },
        });
    } else run({ ...command, type: 'move', position: renderer.world(x, y) });
  } else if (c.mode === 'Connect' && hit?.nodeId && target?.nodeId)
    run({ ...command, type: 'connect', targetId: target.nodeId });
  else if (c.mode === 'Mark' || c.mode === 'Unmark')
    run({ ...command, type: c.mode === 'Mark' ? 'mark' : 'unmark' });
  else if (c.mode === 'Delete')
    run({
      ...command,
      type: hit?.nodeId ? 'remove' : hit?.edgeId ? 'disconnect' : 'deleteStructure',
    });
  else if (c.mode === 'Edit') run({ ...command, type: 'edit' });
  else if (c.mode === 'Create') {
    if (selected())
      run({
        ...base(),
        type: 'add',
        index: hit?.index,
        position: {
          x: renderer.world(x, y).x - selected()!.position.x,
          y: renderer.world(x, y).y - selected()!.position.y,
          z: 0,
        },
      });
    else
      run({
        type: 'create',
        kind: kind.value as StructureKind,
        name: name.value || undefined,
        capacity: Number(capacity.value),
        position: renderer.world(x, y),
      });
  }
}
function onFrame(frame: VisionFrame) {
  if (
    frame.frameId <= lastFrame ||
    frame.captureTimestampMs <= lastCapture ||
    performance.now() - frame.captureTimestampMs > 500
  ) {
    frame.frame.close();
    cancel();
    return;
  }
  lastFrame = frame.frameId;
  lastCapture = frame.captureTimestampMs;
  const ctx = frameCanvas.getContext('2d')!;
  frameCanvas.width = frame.width;
  frameCanvas.height = frame.height;
  ctx.setTransform(-1, 0, 0, 1, frame.width, 0);
  ctx.drawImage(frame.frame, 0, 0);
  frame.frame.close();
  skeleton.width = stage.clientWidth * devicePixelRatio;
  skeleton.height = stage.clientHeight * devicePixelRatio;
  const sc = skeleton.getContext('2d')!;
  sc.scale(devicePixelRatio, devicePixelRatio);
  const assigned = identity.assign(
    frame.hands.filter(
      (h) =>
        h.landmarks.length === 21 &&
        h.landmarks.every((p) => [p.x, p.y, p.z].every(Number.isFinite)),
    ),
    frame.width,
    frame.height,
  );
  const present = new Set<string>();
  let points: {
    id: string;
    x: number;
    y: number;
    active: boolean;
    event: string | null;
    epoch: number;
  }[] = [];
  if (assigned.ambiguous) {
    cancel();
    message('雙手交叉 / 身分歧義：已取消，請分開並張手重新捏合');
  }
  for (const hand of assigned.hands) {
    present.add(hand.id);
    let state = hands.get(hand.id);
    if (!state) {
      state = {
        pinch: new Pinch(Number(enter.value), Number(exit.value)),
        fx: new SignalFilter(filter.value as FilterMode),
        fy: new SignalFilter(filter.value as FilterMode),
        last: 0,
        x: 0,
        y: 0,
      };
      hands.set(hand.id, state);
    }
    if (frame.captureTimestampMs - state.last > 150) {
      state.pinch.suspend();
      state.fx.reset();
      state.fy.reset();
    }
    state.last = frame.captureTimestampMs;
    const p = hand.landmarks;
    const raw = landmarkToScreen(
      (p[4].x + p[8].x) / 2,
      (p[4].y + p[8].y) / 2,
      stage.clientWidth,
      stage.clientHeight,
      frame.width,
      frame.height,
    );
    state.x = state.fx.update(raw.x, frame.captureTimestampMs);
    state.y = state.fy.update(raw.y, frame.captureTimestampMs);
    const valid =
      !assigned.ambiguous &&
      hand.score > 0.5 &&
      distance(p[5], p[17], frame.width, frame.height) > 25 &&
      performance.now() - frame.captureTimestampMs < 150;
    const event = state.pinch.update(pinchRatio(p, frame.width, frame.height), valid);
    points.push({
      id: hand.id,
      x: state.x,
      y: state.y,
      active: state.pinch.active,
      event,
      epoch: state.pinch.epoch,
    });
    sc.strokeStyle = state.pinch.active ? '#73ffac' : '#4ed9ed';
    sc.lineWidth = 1.5;
    for (const chain of [
      [0, 1, 2, 3, 4],
      [0, 5, 6, 7, 8],
      [5, 9, 10, 11, 12],
      [9, 13, 14, 15, 16],
      [13, 17, 18, 19, 20],
      [17, 0],
    ]) {
      sc.beginPath();
      chain.forEach((i, k) => {
        const a = landmarkToScreen(
          p[i].x,
          p[i].y,
          stage.clientWidth,
          stage.clientHeight,
          frame.width,
          frame.height,
        );
        k ? sc.lineTo(a.x, a.y) : sc.moveTo(a.x, a.y);
      });
      sc.stroke();
    }
    sc.beginPath();
    sc.arc(state.x, state.y, 9, 0, Math.PI * 2);
    sc.stroke();
    sc.fillStyle = '#d6fff7';
    sc.fillText(
      `${hand.id} ${hand.handedness} ${state.pinch.active ? 'PINCH' : 'OPEN'}`,
      state.x + 12,
      state.y,
    );
    metrics[hand.id] = {
      raw,
      filtered: { x: state.x, y: state.y },
      ratio: pinchRatio(p, frame.width, frame.height),
      epoch: state.pinch.epoch,
    };
  }
  for (const [id, h] of hands) {
    if (!present.has(id)) {
      if (captured?.owner === id || resize?.ids.includes(id)) {
        cancel();
        message('追蹤遺失：已取消預覽，不會提交', true);
      }
      h.pinch.suspend();
      if (performance.now() - h.last > 1000) hands.delete(id);
    }
  }
  stage.dataset.frame = String(frame.frameId);
  stage.dataset.completed = String(++completedFrames);
  stage.dataset.gestures = JSON.stringify(points);
  if (!assigned.ambiguous && !hasInputFocus()) {
    const active = points.filter((p) => p.active);
    if (mode === 'Resize' && active.length === 2 && selected() && isArray(selected()!)) {
      if (!resize) {
        const s = selected()!;
        resize = {
          ids: active.map((p) => p.id),
          d0: Math.hypot(active[0].x - active[1].x, active[0].y - active[1].y),
          n0: s.capacity,
          capacity: s.capacity,
          structureId: s.id,
        };
        captured = null;
        fsm.cancel();
      }
      const d = Math.hypot(active[0].x - active[1].x, active[0].y - active[1].y);
      const value = Math.max(1, Math.min(32, resize.n0 + Math.round((d - resize.d0) / 35)));
      if (Math.abs((d - resize.d0) / 35 - (resize.capacity - resize.n0)) > 0.65)
        resize.capacity = value;
      preview = { mode: 'Resize', capacity: resize.capacity };
      message(`Resize preview ${resize.capacity} 格；兩手有效釋放才提交`);
    }
    if (resize) {
      if (points.length !== 2) {
        cancel();
      } else if (points.every((p) => !p.active) && points.some((p) => p.event === 'release')) {
        const r = resize;
        resize = null;
        preview = null;
        run({ type: 'capacity', structureId: r.structureId, capacity: r.capacity });
      }
    } else
      for (const p of points) {
        if (p.event === 'start' && !captured) start(p.x, p.y, p.id, p.epoch);
        if (captured?.owner === p.id && p.active) update(p.x, p.y);
        if (p.event === 'release') release(p.x, p.y, p.id, p.epoch);
      }
  }
  const latency = performance.now() - frame.captureTimestampMs;
  stage.dataset.phase = fsm.phase;
  stage.dataset.resize = resize ? String(resize.capacity) : '';
  if (frame.mode !== camera.mode)
    message(
      `增強未執行：要求 ${camera.mode}，實際 ${frame.mode}。請檢查 OpenCV runtime 後重試；目前維持 Raw。`,
      true,
    );
  latencies.push(latency);
  if (latencies.length > 300) latencies.shift();
  const sorted = [...latencies].sort((a, b) => a - b);
  metrics = {
    ...metrics,
    frameId: frame.frameId,
    captureTimestampMs: frame.captureTimestampMs,
    resolution: `${frame.width}×${frame.height}`,
    hands: frame.hands.length,
    processingMs: frame.processingMs,
    softwareLatencyMs: latency,
    p95: sorted[Math.floor(sorted.length * 0.95)],
    mode: frame.mode,
    filter: filter.value,
    ambiguous: assigned.ambiguous,
    fsm: fsm.phase,
  };
  status.textContent = `${mode} / ${frame.mode} · ${frame.hands.length} hands · ${renderer.fps.toFixed(0)} render FPS · ${latency.toFixed(0)} ms proxy · frame ${frame.frameId}`;
  if (preview && typeof preview.x === 'number') {
    sc.strokeStyle = preview.invalid ? '#ff6877' : '#65ffbc';
    sc.setLineDash([5, 4]);
    sc.strokeRect(Number(preview.x) - 22, Number(preview.y) - 22, 44, 44);
    sc.setLineDash([]);
    const target = preview.target as Candidate | null;
    if (target) {
      sc.beginPath();
      sc.arc(target.x, target.y, 18, 0, Math.PI * 2);
      sc.stroke();
    }
  }
  if (resize) {
    const s = store.state.structures.find((s) => s.id === resize!.structureId);
    if (s) {
      sc.strokeStyle = '#7effc8';
      sc.setLineDash([4, 4]);
      for (let i = 0; i < resize.capacity; i++) {
        const p = renderer.project({
          x: s.position.x + i * 1.05,
          y: s.position.y,
          z: s.position.z,
        });
        sc.strokeRect(p.x - 24, p.y - 24, 48, 48);
      }
      sc.setLineDash([]);
    }
  }
}
// Physical mouse is explicitly a diagnostic path; it shares the command path but is not hand acceptance evidence.
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  pointerDebug = true;
  const r = stage.getBoundingClientRect();
  start(e.clientX - r.left, e.clientY - r.top, 'mouse', 1);
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (!pointerDebug) return;
  const r = stage.getBoundingClientRect();
  update(e.clientX - r.left, e.clientY - r.top);
});
stage.addEventListener('pointerup', (e) => {
  if (!pointerDebug) return;
  pointerDebug = false;
  const r = stage.getBoundingClientRect();
  release(e.clientX - r.left, e.clientY - r.top, 'mouse', 2);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cancel();
  if (e.key === 'Enter' && hasInputFocus()) (document.activeElement as HTMLElement).blur();
});
document.addEventListener('focusin', () => {
  if (hasInputFocus()) cancel();
});
window.addEventListener('blur', cancel);
document.addEventListener('visibilitychange', () => {
  cancel();
});
setInterval(() => {
  if (performance.now() - lastCapture > 150 && captured?.owner !== 'mouse') {
    if (resize) {
      cancel();
      message('雙手影格逾期：Resize 已取消', true);
    }
    if (fsm.stale(performance.now())) {
      preview = null;
      for (const h of hands.values()) h.pinch.suspend();
    }
    if (fsm.phase === 'Idle') captured = null;
  }
}, 50);
window.addEventListener('beforeunload', () => {
  camera.stop();
  sync.close();
  if (renderingActive) renderer.dispose();
});
