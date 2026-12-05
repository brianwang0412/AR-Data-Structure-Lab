import '../styles/main.css';
import { el, button } from '../ui/dom';
import { renderInspector } from '../ui/inspector';
import { LabRenderer } from '../rendering/scene';
import { Observer } from '../synchronization/channel';
const app = document.querySelector<HTMLDivElement>('#app')!;
app.className = 'monitor';
const top = el('header', '', 'topbar');
top.append(el('span', 'READ ONLY', 'badge'), el('h1', 'LAB / MONITOR'));
const status = el('span', '等待主頁 snapshot', 'status');
const age = el('span', 'age —', 'badge');
top.append(status);
top.append(age);
app.append(top);
const stage = el('main', '', 'stage');
app.append(stage);
const renderer = new LabRenderer(stage, true);
for (const [label, view] of [
  ['正視', 'front'],
  ['側視', 'side'],
  ['俯視', 'top'],
  ['透視', 'perspective'],
])
  top.append(button(label, () => renderer.setView(view)));
const sidebar = el('aside', '', 'sidebar right');
app.append(sidebar);
sidebar.append(
  el('h2', '資料狀態 / 唯讀'),
  el('p', '拖曳旋轉、滾輪縮放只改本地視角。此視窗不開啟相機。', 'hint'),
);
const inspector = el('div'),
  metrics = el('pre'),
  teaching = el('pre'),
  log = el('pre');
sidebar.append(
  inspector,
  el('h2', 'TRACKING / XYZ / FILTER'),
  metrics,
  el('h2', 'MANUAL TEACHING'),
  teaching,
  el('h2', 'OPERATION LOG'),
  log,
);
const session = new URL(location.href).searchParams.get('session');
let observer: Observer | null = null;
if (!session) status.textContent = '缺少 session。請回 AR 主頁實體點擊 Open Monitor。';
else
  observer = new Observer(
    session,
    (snapshot) => {
      renderer.update(snapshot.scene);
      renderInspector(inspector, snapshot.scene);
      metrics.textContent = JSON.stringify(snapshot.trackingMetrics, null, 2);
      teaching.textContent = JSON.stringify(snapshot.manualTeachingSession, null, 2);
      log.textContent = snapshot.operationLog.slice(-30).join('\n');
    },
    (text) => (status.textContent = text),
  );
top.append(button('重新連線', () => observer?.request()));
setInterval(() => {
  age.textContent = `age ${observer?.last ? (performance.now() - observer.last).toFixed(0) : '—'} ms`;
  status.title = `snapshot age: ${observer?.last ? (performance.now() - observer.last).toFixed(0) : '—'} ms`;
}, 250);
window.addEventListener('beforeunload', () => {
  observer?.close();
  renderer.dispose();
});
