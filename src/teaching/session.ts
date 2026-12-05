import type { Scene, Command, Teaching } from '../core/types';
import { isTree, isGraph } from '../core/types';
import { requireRule } from '../domain/model';
export function teach(scene: Scene, c: Command) {
  if (c.action === 'reset') {
    scene.teaching = null;
    return;
  }
  const s = scene.structures.find((s) => s.id === c.structureId);
  requireRule(s && (isTree(s) || isGraph(s)), 'TEACH', '請選擇 Tree / Graph');
  if (c.action === 'start') {
    requireRule(
      s.nodes.some((n) => n.id === c.nodeId && !n.staging),
      'NODE',
      '請選起點',
    );
    scene.teaching = {
      structureId: s.id,
      mode: c.mode ?? 'DFS',
      start: c.nodeId!,
      current: null,
      states: {},
      edgeStates: {},
      work: [],
      visitOrder: [],
      events: [],
      warning: '',
    };
    return;
  }
  const t = scene.teaching;
  requireRule(t && t.structureId === s.id, 'SESSION', '尚未開始教學');
  const n = c.nodeId;
  if (n)
    requireRule(
      s.nodes.some((x) => x.id === n && !x.staging),
      'NODE',
      '節點不存在',
    );
  t.warning = '';
  if (
    n &&
    t.current &&
    n !== t.current &&
    !s.edges.some(
      (e) =>
        (e.fromId === t.current && e.toId === n) ||
        (!e.directed && e.toId === t.current && e.fromId === n),
    )
  )
    t.warning = '規則提示：與 Current 非相鄰（或方向不符）；保留你的手動決定';
  switch (c.action) {
    case 'current':
      requireRule(n, 'NODE', '請選節點');
      t.current = n;
      break;
    case 'discover':
      requireRule(n, 'NODE', '請選節點');
      t.states[n] = 'Frontier';
      break;
    case 'visit':
      requireRule(n, 'NODE', '請選節點');
      if (t.visitOrder.includes(n)) t.warning = '重複 Visit：不重複首次順序';
      else t.visitOrder.push(n);
      t.states[n] = 'Visited';
      break;
    case 'push':
    case 'enqueue':
      requireRule(n, 'NODE', '請選節點');
      requireRule(c.action === (t.mode === 'DFS' ? 'push' : 'enqueue'), 'MODE', '教學容器模式不符');
      if (t.work.includes(n)) t.warning = '重複 frontier 節點';
      if (!t.states[n]) t.warning = '此節點尚未 Discover';
      t.work.push(n);
      break;
    case 'pop':
    case 'dequeue':
      requireRule(c.action === (t.mode === 'DFS' ? 'pop' : 'dequeue'), 'MODE', '教學容器模式不符');
      requireRule(t.work.length, 'UNDERFLOW', '教學容器為空');
      t.warning = `取出 ${c.action === 'pop' ? t.work.pop() : t.work.shift()}`;
      break;
    case 'backtrack':
      requireRule(n || c.edgeId, 'TARGET', '請選節點或邊');
      if (n) t.states[n] = 'Backtracked';
      if (c.edgeId) {
        requireRule(
          s.edges.some((e) => e.id === c.edgeId),
          'EDGE',
          '邊不存在',
        );
        t.edgeStates[c.edgeId] = 'Backtracked';
      }
      break;
    case 'traverse': {
      const e = s.edges.find((e) => e.id === c.edgeId);
      requireRule(e && n, 'EDGE', '請選邊及起始節點');
      if (e.directed && e.fromId !== n) t.warning = '方向不符：沿反向邊';
      else if (e.fromId !== n && e.toId !== n) t.warning = '非相鄰節點';
      break;
    }
    case 'startpoint':
      requireRule(n, 'NODE', '請選起點');
      t.start = n;
      break;
    default:
      throw Error('未知教學操作');
  }
  t.events.push(`${c.action} ${n ?? c.edgeId ?? ''}`);
  t.events = t.events.slice(-200);
}
export function teachingState(t: Teaching | null, n: string) {
  return t?.current === n ? 'Current' : (t?.states[n] ?? 'Default');
}
