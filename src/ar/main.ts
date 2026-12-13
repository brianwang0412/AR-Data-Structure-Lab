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
import { el, button, mouseButton, field, input, select, panel, type ActionButton } from '../ui/dom';
import { renderInspector } from '../ui/inspector';
import { LabRenderer, type Hit } from '../rendering/scene';
import { CameraPipeline, type VisionFrame } from '../vision/camera';
import { HandIdentity, Pinch, distance, pinchRatio } from '../vision/features';
import { clearHandMetrics } from '../vision/trackingMetrics';
import { SignalFilter, type FilterMode } from '../vision/filters';
import { landmarkToScreen } from '../interaction/mapping';
import { SnapManager, type Candidate } from '../interaction/snap';
import { GestureFSM } from '../interaction/fsm';
import { Authority } from '../synchronization/channel';
import { exportScene, importScene } from '../persistence/json';
import { handPose, PoseHold, FrameFreshness, MENU_HOLD_MS, type Pose } from '../vision/gestures';
import { CreationForm } from '../ui/creationForm';
import { ActionForm, type ActionField } from '../ui/actionForm';
import { canDirectObjectEdit, sameObjectEditTarget } from '../interaction/directObjectEdit';
import { planArrayCellEdit } from '../interaction/arrayCell';
import { DwellMenu } from '../ui/dwellMenu';
import { nodeSelectionEntries } from '../ui/nodeSelection';
const app = document.querySelector<HTMLDivElement>('#app')!;
const store = new Store();
let mode = 'Select/Edit';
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
const menu = el('aside', '', 'gesture-menu');
menu.setAttribute('aria-label', '操作選單');
menu.hidden = true;
let menuOpen = false;
const menuHeading = el('div', '', 'menu-heading');
menuHeading.append(
  el('h2', '操作選單'),
  mouseButton('關閉選單（F2）', () => setMenu(false)),
  button('↑ 選單捲動', () => menu.scrollBy({ top: -240, behavior: 'smooth' })),
  button('↓ 選單捲動', () => menu.scrollBy({ top: 240, behavior: 'smooth' })),
);
menu.append(menuHeading, left, right);
app.append(menu);
const dwellMenu = new DwellMenu(menu, stage, (target, perform) => {
  uiPinchFeedback(`停留選取已觸發：${uiName(target)}。`, 'triggered');
  const hint = perform();
  if (hint) message(hint);
});
for (const sidebar of [left, right]) {
  const navigation = el('nav', '', 'grid scroll-nav');
  navigation.append(
    button('↑ 捲動', () => menu.scrollBy({ top: -240, behavior: 'smooth' })),
    button('↓ 捲動', () => menu.scrollBy({ top: 240, behavior: 'smooth' })),
  );
  sidebar.append(navigation);
}
const notice = el(
  'div',
  `Ctrl＋Alt＋C 啟動相機，Ctrl＋Alt＋X 停止。掌心朝前 ${MENU_HOLD_MS / 1000} 秒開選單；F2 也可開關。`,
  'notice live-notice',
);
notice.setAttribute('role', 'status');
app.append(notice);
const gestureFeedback = el('div', '', 'gesture-feedback');
app.append(gestureFeedback);
const pinchNotice = el('div', '捏合選單：先張開兩指，對準按鈕捏合，再放開確認。', 'pinch-notice');
pinchNotice.setAttribute('role', 'status');
app.append(pinchNotice);
const uiPinchHistory: { outcome: string; text: string; timeMs: number }[] = [];
function uiPinchFeedback(text: string, outcome: string) {
  pinchNotice.textContent = text;
  pinchNotice.dataset.outcome = outcome;
  uiPinchHistory.push({ outcome, text, timeMs: performance.now() });
  if (uiPinchHistory.length > 20) uiPinchHistory.shift();
  metrics.uiPinch = { outcome, text, history: [...uiPinchHistory] };
}
function uiName(target: HTMLElement) {
  const label =
    target instanceof HTMLInputElement || target instanceof HTMLSelectElement
      ? target.labels?.[0]?.firstChild?.textContent
      : target.textContent;
  return (target.getAttribute('aria-label') || label || '選單項目').trim().slice(0, 60);
}
function message(text: string, error = false) {
  notice.textContent = text;
  notice.classList.toggle('error', error);
}
const modelPanel = panel('01 / 容器');
const kind = select([...kinds]);
const category = select(['Array', 'Linked List', 'Tree', 'Graph']);
const categories: Record<string, readonly StructureKind[]> = {
  Array: ['FixedArray', 'DynamicArray', 'Stack', 'Queue'],
  'Linked List': ['SinglyList', 'DoublyList', 'CircularList'],
  Tree: ['GeneralTree', 'BinaryTree', 'BST'],
  Graph: ['UndirectedGraph', 'DirectedGraph'],
};
category.onchange = () => {
  kind.replaceChildren();
  for (const value of categories[category.value]) {
    const option = el('option', value);
    option.value = value;
    kind.append(option);
  }
  kind.value = categories[category.value][0];
};
category.onchange(new Event('change'));
const name = input('');
const capacity = input('8', 'number');
capacity.min = '1';
capacity.max = '32';
modelPanel.append(
  field('大類', category),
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
const editPanel = panel('03 / 輸入與確認');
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
const creationForm = new CreationForm(
  store,
  (scene) => {
    if (renderingActive) renderer.update(scene ?? store.state);
    preview = scene ? { mode: 'guided-form', structure: scene.structures.at(-1) } : null;
  },
  message,
  () => creation.focus(),
);
const actionForm = new ActionForm(
  (c) => store.check(c),
  run,
  () => store.state.revision,
);
menuHeading.after(creationForm.host, actionForm.host);
modelPanel.append(
  button('自訂資料（逐欄輸入）', () => {
    if (actionForm.active || creationForm.active) {
      message('請先完成目前草稿，或以 Esc 返回離開流程', true);
      return;
    }
    cancel();
    creationForm.start(kind.value as StructureKind);
  }),
  button('預設範例（先預覽）', () => {
    if (actionForm.active || creationForm.active) {
      message('請先完成目前草稿', true);
      return;
    }
    const k = kind.value as StructureKind;
    const data: Record<string, string> = {
      name: `${k} 範例`,
      capacity: '4',
      count: '3',
      value0: k === 'BST' ? '20' : 'A',
      value1: k === 'BST' ? '10' : 'B',
      value2: k === 'BST' ? '30' : 'C',
      root: '1',
      parent2: '1',
      parent3: '1',
      port2: 'L',
      port3: 'R',
      edges: '2',
      from0: '1',
      to0: '2',
      from1: '2',
      to1: '3',
    };
    for (let i = 0; i < 4; i++) data[`occupied${i}`] = i < 3 ? '有資料' : '空格';
    cancel();
    creationForm.start(k, data, true);
  }),
);
function setMenu(open: boolean) {
  if (open === menuOpen) return;
  cancel();
  menuOpen = open;
  menu.hidden = !open;
  dwellMenu.menuChanged();
  app.classList.toggle('menu-open', open);
  if (open) {
    creationForm.resume();
    actionForm.resume();
    if (!creationForm.active && !actionForm.active)
      menu.querySelector<HTMLButtonElement>('button')?.focus();
  } else {
    creationForm.pause();
    actionForm.pause();
    if (menu.contains(document.activeElement)) (document.activeElement as HTMLElement)?.blur();
    if (renderingActive) renderer.update(store.state);
  }
}
const tools = panel('02 / 手勢工具');
const modeGrid = el('div', '', 'modes');
const modeButtons = new Map<string, HTMLButtonElement>();
for (const text of [
  'Select/Edit',
  'Move',
  'Create',
  'Connect',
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
modeButtons.get('Select/Edit')!.classList.add('active');
tools.append(modeGrid);
left.append(tools);
const actions = panel('物件操作');
const actionGrid = el('div', '', 'grid');
function action(text: string, type: string, extra: Partial<Command> = {}) {
  const b = button(text, () => guidedAction(text, { ...base(), ...extra, type }));
  b.dataset.command = type;
  actionGrid.append(b);
}
function guidedAction(title: string, c: Command) {
  if (creationForm.active || actionForm.active) {
    message('請先完成目前草稿', true);
    return;
  }
  cancel();
  const fields: ActionField[] = [];
  const add = (key: keyof Command, title: string, value: string, number = false) =>
    fields.push({ key, title, value, number });
  const s = selected();
  const object = s?.nodes.find((n) => n.id === c.nodeId) ?? s?.edges.find((e) => e.id === c.edgeId);
  if (['add', 'insert', 'set', 'replace', 'edit', 'token'].includes(c.type) && !c.edgeId)
    add(
      'value',
      '值 / BST 整數 key',
      c.type === 'edit' && object && 'value' in object ? object.value : value.value,
    );
  if (c.type === 'edit') {
    add('label', 'Label', object?.label ?? label.value);
    add('note', '備註', object?.note ?? note.value);
  }
  if (c.type === 'rename') add('name', '容器名稱', name.value || s?.name || '');
  if (c.type === 'capacity') add('capacity', '容量 1–32', capacity.value, true);
  if (
    s &&
    (isArray(s) || (isList(s) && c.type === 'insert')) &&
    ['insert', 'set', 'replace', 'swap', 'remove', 'extract'].includes(c.type)
  )
    add('index', 'Index', String(c.index ?? index.value), true);
  if (c.type === 'swap') add('otherIndex', '另一索引', other.value, true);
  if (c.type === 'connect') {
    fields.push({
      key: 'targetId',
      title: '目標節點',
      value: targetNode.value,
      options: (s?.nodes ?? [])
        .filter((n) => n.id !== c.nodeId)
        .map((n) => ({ value: n.id, text: `${n.label} (${n.id})` })),
    });
    if (s?.kind === 'BinaryTree' || s?.kind === 'BST')
      fields.push({
        key: 'port',
        title: '父子連接埠',
        value: port.value,
        options: ['L', 'R'].map((value) => ({ value, text: value })),
      });
  }
  if (['clear', 'deleteStructure', 'remove', 'disconnect'].includes(c.type)) c.confirmed = true;
  actionForm.start(
    `${title} — ${s?.name ?? '自由資料'}${c.nodeId ? ` / 節點 ${s?.nodes.find((n) => n.id === c.nodeId)?.label}` : c.edgeId ? ' / 選取邊' : ''}${c.confirmed && s ? `（容器目前 ${s.nodes.length} 節點、${s.edges.length} 邊；刪除含受影響的相依資料）` : ''}`,
    c,
    fields,
  );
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
    guidedAction('建立自由 token', {
      type: 'token',
      value: value.value,
      position: { x: 0, y: -2, z: 0 },
    }),
  ),
);
actions.append(actionGrid);
right.append(actions);
const targetNode = select([]);
actions.append(
  field('Connect / Reparent 目標（捏合選單逐一切換）', targetNode),
  button('Connect 選取 → 目標', () =>
    guidedAction('連接／重接', { ...base(), type: 'connect', targetId: targetNode.value }),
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
  button('List 新增頭', () => guidedAction('List 新增頭', { ...base(), type: 'add', index: 0 })),
  button('List 新增尾', () =>
    guidedAction('List 新增尾', { ...base(), type: 'add', index: undefined }),
  ),
  button('Insert Before', () => {
    const s = selected();
    if (s && isList(s))
      guidedAction('Insert Before', {
        ...base(),
        type: 'insert',
        index: s.order.indexOf(store.state.selection?.nodeId ?? ''),
      });
  }),
  button('Insert After', () => {
    const s = selected();
    if (s && isList(s))
      guidedAction('Insert After', {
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
const rename = () => guidedAction('Rename 容器', { ...base(), type: 'rename', name: name.value });
const renamedButton = button('Rename 容器', rename);
renamedButton.dataset.command = 'rename';
renameButton.replaceWith(renamedButton);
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
right.append(teachPanel);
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
const orientation = select(['標準朝向', '反轉掌心／手背']);
metricsPanel.append(field('朝向校正（真人核對後調整）', orientation));
const camera = new CameraPipeline(onFrame, (text) => {
  if (/相機中斷|Worker 中斷|推論錯誤|Fallback 推論失敗|相機未啟動/.test(text)) {
    window.arDesktop?.cameraStopped();
    clearHandMetrics(metrics);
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
  clearHandMetrics(metrics);
};
let cameraStarting = false;
let cameraStartEpoch = 0;
function startCamera() {
  if (cameraStarting || camera.active) return;
  cameraStarting = true;
  const epoch = ++cameraStartEpoch;
  cancel();
  identity.reset();
  hands.clear();
  clearHandMetrics(metrics);
  resumeRenderer();
  void (async () => {
    if (window.arDesktop && !(await window.arDesktop.requestCamera())) {
      if (epoch === cameraStartEpoch) message('未取得相機授權，尚未啟動相機。', true);
      return;
    }
    if (epoch !== cameraStartEpoch) return;
    await camera.start();
  })().catch(() => {
    if (epoch === cameraStartEpoch) {
      window.arDesktop?.cameraStopped();
      message('桌面相機授權未完成，請重新啟動相機。', true);
    }
  }).finally(() => {
    if (epoch === cameraStartEpoch) cameraStarting = false;
  });
}
function stopCamera() {
  cameraStartEpoch++;
  cameraStarting = false;
  camera.stop();
  window.arDesktop?.cameraStopped();
  clearHandMetrics(metrics);
  cancel();
  pauseRenderer();
  status.textContent = '相機已停止';
}
const startCameraButton = button('Start Camera', startCamera);
const stopCameraButton = button('Stop', stopCamera);
startCameraButton.title = 'Ctrl＋Alt＋C';
stopCameraButton.title = 'Ctrl＋Alt＋X';
startCameraButton.setAttribute('aria-keyshortcuts', 'Control+Alt+C');
stopCameraButton.setAttribute('aria-keyshortcuts', 'Control+Alt+X');
top.append(startCameraButton, stopCameraButton);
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
  mouseButton('選單（F2）', () => setMenu(!menuOpen)),
);
right.append(
  monitorLink,
  el('p', '若瀏覽器開成分頁，請將該分頁拖成獨立視窗。Monitor 只有讀取權限。', 'hint'),
);
const persistence = panel('場景');
const file = el('input');
file.type = 'file';
file.accept = '.json,application/json';
file.setAttribute('aria-label', '匯入 JSON 檔案');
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
// Reuse the existing controls so visual order and keyboard order agree.
left.append(modelPanel, tools, actions, listPanel, editPanel);
right.append(metricsPanel, persistence);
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
  const current = selected();
  const treeOrGraph = current && (isTree(current) || current.kind.endsWith('Graph'));
  for (const tool of ['DFS', 'BFS'])
    modeButtons.get(tool)!.disabled = !treeOrGraph || !store.state.selection?.nodeId;
  modeButtons.get('Resize')!.disabled = !current || !isArray(current);
  modeButtons.get('Connect')!.disabled =
    !current || !(treeOrGraph || isList(current)) || !store.state.selection?.nodeId;
  for (const b of extra.querySelectorAll<HTMLButtonElement>('button'))
    b.hidden = b.textContent !== 'Access / Peek' && (!current || !isList(current));
  teachPanel.hidden = !treeOrGraph;
  targetNode.parentElement!.hidden = !current || !(treeOrGraph || isList(current));
  if (current) {
    for (const n of nodeSelectionEntries(current))
      list.append(
        button(n.text, () =>
          store.select({ structureId: current.id, nodeId: n.id }),
        ),
      );
    for (const e of current.edges)
      list.append(
        button(
          `選邊 ${current.nodes.find((n) => n.id === e.fromId)?.label} ${e.directed ? '→' : '—'} ${current.nodes.find((n) => n.id === e.toId)?.label} ${e.port ?? ''}`,
          () => store.select({ structureId: current.id, edgeId: e.id }),
        ),
      );
  }
  for (const b of actionGrid.querySelectorAll<HTMLButtonElement>('button[data-command]')) {
    const type = b.dataset.command;
    b.hidden =
      !current ||
      (['swap', 'set', 'replace', 'insert'].includes(type!) &&
        !(isArray(current) || (type === 'insert' && isList(current)))) ||
      (type === 'capacity' && !(isArray(current) || ['Stack', 'Queue'].includes(current.kind))) ||
      (type === 'reverse' && current.kind !== 'DirectedGraph') ||
      (['disconnect', 'connect'].includes(type!) &&
        !(isTree(current) || isList(current) || current.kind.endsWith('Graph')));
    if (b.textContent === '建立 Root' || b.textContent === '新增 staging')
      b.hidden = !current || !(isTree(current) || isList(current));
  }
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
  {
    pinch: Pinch;
    hold: PoseHold;
    fistFrames: number;
    openArmed: boolean;
    fx: SignalFilter;
    fy: SignalFilter;
    last: number;
    x: number;
    y: number;
  }
>();
const freshness = new FrameFreshness();
let grab: {
  owner: string;
  structureId: string;
  origin: Position;
  hand: Position;
  revision: number;
} | null = null;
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
function isArrayCellCapture(c: typeof captured) {
  return !!(
    c?.hit &&
    c.hit.index !== undefined &&
    c.mode === 'Select/Edit' &&
    store.state.structures.some((s) => s.id === c.hit!.structureId && isArray(s))
  );
}
function isObjectEditCapture(c: typeof captured) {
  if (!c?.hit || c.mode !== 'Select/Edit') return false;
  const structure = store.state.structures.find((s) => s.id === c.hit!.structureId);
  return !!structure && canDirectObjectEdit(structure, c.hit);
}
function isDirectEditCapture(c: typeof captured) {
  return isArrayCellCapture(c) || isObjectEditCapture(c);
}
function cancel() {
  dwellMenu.cancel(false);
  if (captured?.ui) {
    captured.ui.classList.remove('gesture-pressed');
    uiPinchFeedback(
      `按鈕選取已取消：${uiName(captured.ui)}。請先張開兩指，再重新捏合。`,
      'cancelled',
    );
  }
  fsm.cancel();
  snap.reset();
  captured = null;
  resize = null;
  preview = null;
  grab = null;
  if (renderingActive) renderer.previewMove(null);
  for (const h of hands.values()) h.pinch.suspend();
}
function hasInputFocus() {
  return (
    document.activeElement instanceof HTMLInputElement ||
    document.activeElement instanceof HTMLSelectElement ||
    document.activeElement instanceof HTMLTextAreaElement
  );
}
function sceneGesturesAllowed() {
  return (
    !(menuOpen && (creationForm.active || actionForm.active)) && (!hasInputFocus() || menuOpen)
  );
}
function uiAt(x: number, y: number) {
  const rect = stage.getBoundingClientRect();
  const element = document.elementFromPoint(rect.left + x, rect.top + y);
  return (element?.closest('button,[data-gesture]') ??
    element?.closest('aside,header,footer')) as ActionButton | null;
}
function start(x: number, y: number, owner: string, epoch: number) {
  if (hasInputFocus() && !menuOpen) {
    message('輸入中：Enter 離開欄位後再使用手勢');
    return;
  }
  const ui = uiAt(x, y);
  if (insideMenu(x, y) && !ui) return;
  if (!ui && !sceneGesturesAllowed()) {
    message('請先完成或返回目前輸入表單，再操作物件。', true);
    return;
  }
  if (ui?.dataset.mouseOnly === 'true') {
    uiPinchFeedback('請用滑鼠或 F2 切換主選單；也可手背朝前維持 1 秒關閉。', 'mouse-only');
    return;
  }
  if (ui && (!ui.gestureAction || ui.disabled)) {
    uiPinchFeedback(
      ui.disabled
        ? `此按鈕目前無法操作：${uiName(ui)}。請先選取適用的容器或節點。`
        : '目前指向選單空白區，請對準可操作的按鈕。',
      ui.disabled ? 'disabled' : 'no-target',
    );
    return;
  }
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
  if (ui) {
    ui.classList.add('gesture-pressed');
    uiPinchFeedback(`已鎖定：${uiName(ui)}。在同一個按鈕內放開兩指確認。`, 'locked');
  }
  if (hit?.structureId && !ui) {
    if (hit.index !== undefined) index.value = String(hit.index);
    store.select({ structureId: hit.structureId, nodeId: hit.nodeId, edgeId: hit.edgeId });
    if (isArrayCellCapture(captured))
      uiPinchFeedback(`已鎖定索引 ${hit.index}。在同一格內放開兩指以編輯內容。`, 'locked');
    else if (isObjectEditCapture(captured))
      uiPinchFeedback(
        `已鎖定${hit.nodeId ? '節點' : '邊'}。在同一個物件上放開兩指以編輯。`,
        'locked',
      );
  }
}
function update(x: number, y: number) {
  if (!captured) return;
  fsm.update(performance.now());
  if (!captured.ui && insideMenu(x, y)) {
    preview = null;
    snap.reset();
    return;
  }
  const world = renderer.world(x, y);
  const scale = stage.clientWidth / 1280;
  const candidates = renderer
    .candidates()
    .filter((c) => !insideMenu(c.x, c.y))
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
  if (!c) {
    if (menuOpen && insideMenu(x, y) && !grab)
      uiPinchFeedback('放開時沒有有效的按鈕鎖定。請先張開兩指，再對準按鈕捏合。', 'no-capture');
    return;
  }
  if (c.owner !== owner) return;
  // A valid release result is itself a fresh observation. Suspended still cannot commit.
  if (c.ui || isDirectEditCapture(c)) fsm.update(performance.now());
  if (!fsm.release(performance.now(), epoch)) {
    if (c.ui || isDirectEditCapture(c)) {
      cancel();
      uiPinchFeedback('放開未被確認，這次選取已取消。請張開兩指後重試。', 'cancelled');
    }
    return;
  }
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
    c.ui.classList.remove('gesture-pressed');
    if (!c.ui.isConnected || c.ui.disabled || !c.ui.gestureAction) {
      uiPinchFeedback('原按鈕已變更或目前不可操作，這次不會執行。', 'cancelled');
    } else if (uiAt(x, y) !== c.ui) {
      uiPinchFeedback(`已取消：放開時已離開「${uiName(c.ui)}」。`, 'cancelled');
    } else {
      uiPinchFeedback(`已觸發：${uiName(c.ui)}。執行結果請看畫面提示。`, 'triggered');
      c.ui.gestureAction();
    }
    return;
  }
  const hit = c.hit;
  if (insideMenu(x, y)) {
    message('已取消：請在主選單外放開，不會操作選單後方的物件。', true);
    return;
  }
  const command = {
    ...base(),
    structureId: hit?.structureId ?? store.state.selection?.structureId,
    nodeId: hit?.nodeId,
    edgeId: hit?.edgeId,
    index: hit?.index ?? Number(index.value),
  };
  if (c.mode === 'Select/Edit' && hit?.index !== undefined) {
    const array = store.state.structures.find((s) => s.id === hit.structureId);
    if (array && isArray(array)) {
      const end = uiAt(x, y) ? null : renderer.hit(x, y);
      if (end?.structureId !== hit.structureId || end.index !== hit.index) {
        message('格位編輯已取消：請在同一索引格內放開兩指。', true);
        return;
      }
      editArrayCell(hit);
      return;
    }
  }
  if (c.mode === 'Select/Edit' && hit && isObjectEditCapture(c)) {
    const end = uiAt(x, y) ? null : renderer.hit(x, y);
    if (!sameObjectEditTarget(hit, end)) {
      message('物件編輯已取消：請在同一個節點或同一條邊上放開兩指。', true);
      uiPinchFeedback('放開時已離開原節點／邊，這次不會開啟編輯。', 'cancelled');
      return;
    }
    editSelectedObject(hit);
    return;
  }
  if (c.mode === 'Select/Edit' && hit && !hit.nodeId && !hit.edgeId &&
    hit.index === undefined && !hit.tokenId) {
    message(`已選取整個容器：${selected()?.name ?? ''}`);
    return;
  }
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
  else if (c.mode === 'Delete') {
    setMenu(true);
    guidedAction('刪除選取物件', {
      ...command,
      type: hit?.nodeId ? 'remove' : hit?.edgeId ? 'disconnect' : 'deleteStructure',
    });
  } else if (c.mode === 'Create') {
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
function editSelectedObject(hit: Hit) {
  if (creationForm.active || actionForm.active) {
    message('目前有未完成的表單，請先完成或返回後再編輯其他物件。', true);
    return;
  }
  const structure = store.state.structures.find((s) => s.id === hit.structureId);
  if (!structure || !canDirectObjectEdit(structure, hit)) return;
  store.select({ structureId: hit.structureId, nodeId: hit.nodeId, edgeId: hit.edgeId });
  setMenu(true);
  guidedAction(hit.nodeId ? '編輯節點' : '編輯邊', {
    type: 'edit',
    structureId: hit.structureId,
    nodeId: hit.nodeId,
    edgeId: hit.edgeId,
  });
  uiPinchFeedback(
    `已開啟${hit.nodeId ? '節點' : '邊'}編輯。逐欄 Enter，最後摘要再 Enter 套用。`,
    'triggered',
  );
}
function editArrayCell(hit: Hit) {
  if (creationForm.active || actionForm.active) {
    message('目前有未完成的表單，請先完成或返回後再編輯格位。', true);
    return;
  }
  const array = store.state.structures.find((s) => s.id === hit.structureId);
  const slot = hit.index;
  if (!array || !isArray(array) || slot === undefined || slot < 0 || slot >= array.capacity) return;
  let plan: ReturnType<typeof planArrayCellEdit>;
  try {
    plan = planArrayCellEdit(array, slot);
  } catch (error) {
    message((error as Error).message, true);
    return;
  }
  setMenu(true);
  actionForm.start(
    `編輯 ${array.name} / A${array.row}[${slot}]${plan.occupied ? '' : '（空格新增）'}`,
    plan.command,
    [{ key: 'value', title: `索引 ${slot} 的內容`, value: plan.value }],
  );
  uiPinchFeedback(
    `已開啟 ${array.name}[${slot}] 的內容編輯。Enter 檢視摘要，再 Enter 套用。`,
    'triggered',
  );
  message(`已鎖定 ${array.name}[${slot}]，輸入內容後按 Enter 檢視摘要，再按 Enter 套用。`);
}
function onFrame(frame: VisionFrame) {
  const arrival = performance.now();
  if (!freshness.accept(frame.frameId, frame.captureTimestampMs, arrival, frame.processingMs)) {
    frame.frame.close();
    cancel();
    return;
  }
  lastFrame = frame.frameId;
  clearHandMetrics(metrics);
  lastCapture = frame.captureTimestampMs;
  fsm.staleAfter = freshness.timeoutMs;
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
    armed: boolean;
    fistArmed: boolean;
    pose: Pose;
    palm: { x: number; y: number };
    index: { x: number; y: number };
    pinching: boolean;
    held: Pose | null;
    valid: boolean;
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
        hold: new PoseHold(),
        fistFrames: 0,
        openArmed: false,
        fx: new SignalFilter(filter.value as FilterMode),
        fy: new SignalFilter(filter.value as FilterMode),
        last: 0,
        x: 0,
        y: 0,
      };
      hands.set(hand.id, state);
    }
    if (frame.captureTimestampMs - state.last > freshness.timeoutMs) {
      if (state.last) message('影格間隔過長，請張手重新武裝', true);
      if (captured?.owner === hand.id || resize?.ids.includes(hand.id) || grab?.owner === hand.id) {
        cancel();
        message('有效影格不連續：取消預覽，請張手後重試', true);
      }
      state.pinch.suspend();
      state.fx.reset();
      state.fy.reset();
      state.hold.reset();
      state.fistFrames = 0;
      state.openArmed = false;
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
      arrival - frame.captureTimestampMs <= 500;
    const pose = valid
      ? handPose(hand, frame.width, frame.height, orientation.selectedIndex === 1)
      : 'unknown';
    if (pose === 'fist' && (captured?.owner === hand.id || resize?.ids.includes(hand.id))) {
      cancel();
      state.openArmed = false;
      message('握拳與捏合操作互斥：已取消預覽，請張手後重試', true);
    }
    const event = state.pinch.update(
      pinchRatio(p, frame.width, frame.height),
      valid && pose !== 'fist',
    );
    if (!valid) {
      state.hold.reset();
      state.openArmed = false;
      state.fistFrames = 0;
      if (captured?.owner === hand.id || resize?.ids.includes(hand.id) || grab?.owner === hand.id) {
        cancel();
        message('追蹤不可靠：已取消預覽，不會提交', true);
      }
    }
    const palm = landmarkToScreen(
      (p[0].x + p[5].x + p[9].x + p[13].x + p[17].x) / 5,
      (p[0].y + p[5].y + p[9].y + p[13].y + p[17].y) / 5,
      stage.clientWidth,
      stage.clientHeight,
      frame.width,
      frame.height,
    );
    const held = state.hold.update(pose, frame.captureTimestampMs, freshness.timeoutMs);
    if (pose === 'palm' || pose === 'back' || pose === 'open') state.openArmed = true;
    state.fistFrames = pose === 'fist' ? state.fistFrames + 1 : 0;
    points.push({
      id: hand.id,
      x: state.x,
      y: state.y,
      active: state.pinch.active,
      event,
      epoch: state.pinch.epoch,
      armed: state.pinch.armed,
      fistArmed: state.openArmed,
      pose,
      palm,
      index: landmarkToScreen(
        p[8].x,
        p[8].y,
        stage.clientWidth,
        stage.clientHeight,
        frame.width,
        frame.height,
      ),
      pinching:
        valid &&
        pose !== 'fist' &&
        (state.pinch.active ||
          pinchRatio(p, frame.width, frame.height) <= Number(enter.value) ||
          event === 'release'),
      held,
      valid,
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
    sc.fillStyle = '#d6fff7';
    sc.fillText(
      `${hand.id} ${hand.handedness} ${state.pinch.active ? 'PINCH' : pose}`,
      state.x + 12,
      state.y,
    );
    metrics[hand.id] = {
      raw,
      filtered: { x: state.x, y: state.y },
      ratio: pinchRatio(p, frame.width, frame.height),
      epoch: state.pinch.epoch,
      pose,
      holdProgress: state.hold.progress,
    };
  }
  for (const [id, h] of hands) {
    if (!present.has(id)) {
      if (captured?.owner === id || resize?.ids.includes(id) || grab?.owner === id) {
        cancel();
        message('追蹤遺失：已取消預覽，不會提交', true);
      }
      h.pinch.suspend();
      h.hold.reset();
      h.openArmed = false;
      h.fistFrames = 0;
      if (performance.now() - h.last > 1000) hands.delete(id);
    }
  }
  stage.dataset.frame = String(frame.frameId);
  stage.dataset.completed = String(++completedFrames);
  stage.dataset.gestures = JSON.stringify(points);
  for (const old of menu.querySelectorAll('.gesture-hover')) old.classList.remove('gesture-hover');
  renderer.highlight(null);
  if (captured?.hit?.index !== undefined) renderer.highlightHit(captured.hit);
  for (const p of points) {
    if (menuOpen && insideMenu(p.x, p.y)) {
      const target = uiAt(p.x, p.y);
      if (target?.gestureAction && !target.disabled) target.classList.add('gesture-hover');
    } else if (!grab && !captured && sceneGesturesAllowed()) {
      const target = uiAt(p.x, p.y) ? null : renderer.hit(p.x, p.y);
      const palmTarget = uiAt(p.palm.x, p.palm.y) ? null : renderer.hit(p.palm.x, p.palm.y);
      if ((target ?? palmTarget)?.structureId) renderer.highlightHit((target ?? palmTarget)!);
    }
  }
  let menuChanged = false;
  if (menuOpen && points.some((p) => p.held === 'back')) {
    setMenu(false);
    menuChanged = true;
  } else if (!menuOpen && points.some((p) => p.held === 'palm')) {
    setMenu(true);
    menuChanged = true;
  }
  if (
    dwellMenu.update(
      points.map((p) => ({
        id: p.id,
        x: p.index.x,
        y: p.index.y,
        valid: p.valid,
        pinching: p.pinching,
        fist: p.pose === 'fist',
      })),
      frame.captureTimestampMs,
      freshness.timeoutMs,
      assigned.ambiguous || menuChanged || !!grab || !!resize || !!captured,
    )
  )
    menuChanged = true;
  metrics.dwell = dwellMenu.progress;
  const holding = [...hands.values()]
    .filter((h) => h.hold.currentPose === (menuOpen ? 'back' : 'palm'))
    .sort((a, b) => b.hold.progress - a.hold.progress)[0];
  gestureFeedback.textContent =
    holding && holding.hold.progress > 0
      ? `${menuOpen ? '手背可關閉' : '掌心可開啟'}選單：${((holding.hold.progress * MENU_HOLD_MS) / 1000).toFixed(1)}／${MENU_HOLD_MS / 1000} 秒`
      : grab
        ? '握拳移動中；張手放置，Esc 取消'
        : `掌心朝前 ${MENU_HOLD_MS / 1000} 秒開選單；對準結構握拳移動`;
  if (!assigned.ambiguous && !menuChanged && sceneGesturesAllowed()) {
    if (grab) {
      const p = points.find((p) => p.id === grab!.owner);
      if (!p?.valid || store.state.revision !== grab.revision || uiAt(p.palm.x, p.palm.y)) {
        cancel();
        message(
          p?.valid && uiAt(p.palm.x, p.palm.y)
            ? '移動取消：請在主選單外拖曳，不會操作選單後方物件。'
            : '移動取消：追蹤或場景已改變',
          true,
        );
      } else {
        const current = renderer.world(p.palm.x, p.palm.y);
        const x = current.x - grab.hand.x,
          y = current.y - grab.hand.y;
        renderer.previewMove(grab.structureId, x, y);
        preview = { mode: 'FistMove', structureId: grab.structureId, x, y };
        if (['palm', 'back', 'open'].includes(p.pose)) {
          const g = grab;
          cancel();
          run({
            type: 'move',
            structureId: g.structureId,
            position: { x: g.origin.x + x, y: g.origin.y + y, z: g.origin.z },
          });
        }
      }
    } else if (!captured && !resize) {
      for (const p of points) {
        const state = hands.get(p.id)!;
        const hit = uiAt(p.palm.x, p.palm.y) ? null : renderer.hit(p.palm.x, p.palm.y);
        if (hit?.structureId) renderer.highlight(hit.structureId);
        if (state.openArmed && state.fistFrames >= 3 && hit?.structureId) {
          if (hasInputFocus()) (document.activeElement as HTMLElement)?.blur();
          const s = store.state.structures.find((s) => s.id === hit.structureId)!;
          store.select({ structureId: s.id });
          grab = {
            owner: p.id,
            structureId: s.id,
            origin: { ...s.position },
            hand: renderer.world(p.palm.x, p.palm.y),
            revision: store.state.revision,
          };
          state.openArmed = false;
          break;
        }
      }
    }
  }
  if (!assigned.ambiguous && !menuChanged && !grab && (!hasInputFocus() || menuOpen)) {
    const active = points.filter((p) => p.active);
    if (
      sceneGesturesAllowed() &&
      mode === 'Resize' &&
      active.length === 2 &&
      active.every((p) => !insideMenu(p.x, p.y) && !uiAt(p.x, p.y)) &&
      selected() &&
      isArray(selected()!)
    ) {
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
      if (
        points.length !== 2 ||
        points.some((p) => !p.valid || insideMenu(p.x, p.y) || uiAt(p.x, p.y))
      ) {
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
    resultTimeoutMs: freshness.timeoutMs,
    p95: sorted[Math.floor(sorted.length * 0.95)],
    mode: frame.mode,
    filter: filter.value,
    ambiguous: assigned.ambiguous,
    fsm: fsm.phase,
  };
  status.textContent = `${mode} / ${frame.mode} · ${frame.hands.length} hands · ${renderer.fps.toFixed(0)} render FPS · ${latency.toFixed(0)} ms proxy · frame ${frame.frameId}`;
  if (preview && preview.mode !== 'FistMove' && typeof preview.x === 'number') {
    sc.strokeStyle = preview.invalid ? '#ff6877' : '#65ffbc';
    sc.setLineDash([5, 4]);
    // Highlight the actual target; the normal interaction shows no free-floating cursor.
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
  if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
  if (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey) {
    const key = e.code || `Key${e.key.toUpperCase()}`;
    if (key === 'KeyC' || key === 'KeyX') {
      e.preventDefault();
      if (!e.repeat) {
        if (key === 'KeyC') startCamera();
        else stopCamera();
      }
      return;
    }
  }
  if (e.key === 'F2') {
    e.preventDefault();
    if (!e.repeat) setMenu(!menuOpen);
    return;
  }
  if (e.key === 'Tab' && menuOpen) {
    const available = [
      ...menu.querySelectorAll<HTMLElement>('button,input,select,a,summary'),
    ].filter((n) => n.getClientRects().length && !n.hasAttribute('disabled'));
    const current = available.indexOf(document.activeElement as HTMLElement);
    if (
      current < 0 ||
      (!e.shiftKey && current === available.length - 1) ||
      (e.shiftKey && current === 0)
    ) {
      e.preventDefault();
      available[e.shiftKey ? available.length - 1 : 0]?.focus();
    }
  }
  if (creationForm.host.contains(e.target as Node) || actionForm.host.contains(e.target as Node))
    return;
  if (e.key === 'Escape') {
    cancel();
  }
  if (
    e.key === 'Enter' &&
    hasInputFocus() &&
    !(document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'file')
  ) {
    e.preventDefault();
    const fields = [...menu.querySelectorAll<HTMLElement>('input,select,button,a')].filter(
      (n) => n.getClientRects().length && !n.hasAttribute('disabled'),
    );
    const next = fields[fields.indexOf(document.activeElement as HTMLElement) + 1];
    next?.focus();
    next?.scrollIntoView({ block: 'nearest' });
  }
});
document.addEventListener('focusin', () => {
  if (hasInputFocus()) cancel();
});
window.addEventListener('blur', cancel);
document.addEventListener('visibilitychange', () => {
  cancel();
});
setInterval(() => {
  if (freshness.stale(performance.now()) && captured?.owner !== 'mouse') {
    dwellMenu.cancel(false);
    for (const h of hands.values()) h.hold.reset();
    if (grab) {
      cancel();
      message('追蹤中斷：握拳移動已取消，未提交', true);
    }
    if (resize) {
      cancel();
      message('雙手影格逾期：Resize 已取消', true);
    }
    const stale = fsm.stale(performance.now());
    if (stale && (captured?.ui || isDirectEditCapture(captured))) {
      // Cancel UI/direct-editor captures so restored frames cannot leave them in Suspended.
      cancel();
      uiPinchFeedback('選取因等待影格逾時而取消；追蹤恢復後，張開兩指即可重新選取。', 'cancelled');
    } else if (stale) {
      preview = null;
      for (const h of hands.values()) h.pinch.suspend();
    }
    if (fsm.phase === 'Idle') captured = null;
  }
}, 50);
function insideMenu(x: number, y: number) {
  const s = stage.getBoundingClientRect(),
    r = menu.getBoundingClientRect();
  return (
    menuOpen &&
    x + s.left >= r.left &&
    x + s.left <= r.right &&
    y + s.top >= r.top &&
    y + s.top <= r.bottom
  );
}
window.addEventListener('beforeunload', () => {
  camera.stop();
  sync.close();
  if (renderingActive) renderer.dispose();
});
window.arDesktop?.onMinimizeStop(stopCamera);
