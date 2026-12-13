import { Store } from '../commands/dispatcher';
import { isTree, type StructureKind, type Scene } from '../core/types';
import { el, button, input, select, field } from './dom';

export interface FormStep {
  key: string;
  title: string;
  hint: string;
  options?: string[];
  initial?: string;
  validate?: (value: string) => string | null;
}
const integer = (min: number, max: number) => (v: string) =>
  v.trim() !== '' && Number.isSafeInteger(Number(v)) && Number(v) >= min && Number(v) <= max
    ? null
    : `請輸入 ${min}–${max} 的整數`;
export function creationSteps(kind: StructureKind, data: Record<string, string>): FormStep[] {
  const steps: FormStep[] = [
    {
      key: 'name',
      title: '容器名稱（可留空）',
      hint: '最多 2048 字；Enter 下一步',
      validate: (v) => (v.length <= 2048 ? null : '名稱過長'),
    },
  ];
  const bounded = ['FixedArray', 'DynamicArray', 'Stack', 'Queue'].includes(kind);
  if (bounded)
    steps.push({
      key: 'capacity',
      title: '容量／長度',
      hint: '1–32 格',
      initial: '8',
      validate: integer(1, 32),
    });
  const cap = Number(data.capacity ?? 8);
  if (kind !== 'FixedArray')
    steps.push({
      key: 'count',
      title: '初始資料筆數',
      hint: `0–${bounded ? cap : 100}；0 建立空容器`,
      initial: '0',
      validate: integer(0, bounded ? cap : 100),
    });
  const count = kind === 'FixedArray' ? cap : Number(data.count ?? 0);
  for (let i = 0; i < count; i++) {
    if (kind === 'FixedArray')
      steps.push({
        key: `occupied${i}`,
        title: `索引 ${i} 是否有資料`,
        hint: '空格與空字串不同；有資料時可輸入空字串',
        options: ['空格', '有資料'],
      });
    if (kind === 'FixedArray' && data[`occupied${i}`] !== '有資料') continue;
    steps.push({
      key: `value${i}`,
      title:
        kind === 'BST'
          ? `節點 ${i + 1} 的整數 key`
          : `資料 ${i + 1}${kind === 'Stack' ? '（由底至頂）' : kind === 'Queue' ? '（由 Front 至 Rear）' : ''}`,
      hint: kind === 'BST' ? '唯一安全整數，依此順序插入' : '可留空字串；最多 2048 字',
      validate: (v) =>
        kind === 'BST'
          ? v.trim() !== '' &&
            Number.isSafeInteger(Number(v)) &&
            !Array.from({ length: i }, (_, j) => Number(data[`value${j}`])).includes(Number(v))
            ? null
            : '請輸入不重複的安全整數'
          : v.length <= 2048
            ? null
            : '資料過長',
    });
  }
  const nodes = Array.from({ length: count }, (_, i) => String(i + 1));
  if ((kind === 'GeneralTree' || kind === 'BinaryTree') && count) {
    steps.push({
      key: 'root',
      title: 'Root 節點編號',
      hint: nodes.map((n) => `${n}: ${data[`value${Number(n) - 1}`] ?? ''}`).join('；'),
      options: nodes,
    });
    for (let i = 1; i <= count; i++)
      if (String(i) !== (data.root ?? '1')) {
        steps.push({
          key: `parent${i}`,
          title: `節點 ${i} 的 Parent 編號`,
          hint: '不可選自己；系統驗證循環與 L/R 占用',
          options: nodes.filter((n) => n !== String(i)),
          validate: (value) => {
            const seen = new Set([String(i)]);
            let parent: string | undefined = value;
            while (parent && parent !== data.root) {
              if (seen.has(parent)) return '父子關係形成循環，請改選 Parent';
              seen.add(parent);
              parent = data[`parent${parent}`];
            }
            return null;
          },
        });
        if (kind === 'BinaryTree')
          steps.push({
            key: `port${i}`,
            title: `節點 ${i} 的父子連接埠`,
            hint: '不依畫面位置推斷',
            options: ['L', 'R'],
            validate: (value) => {
              for (let j = 1; j < i; j++)
                if (
                  String(j) !== data.root &&
                  data[`parent${j}`] === data[`parent${i}`] &&
                  data[`port${j}`] === value
                )
                  return '父節點的此 L/R port 已占用';
              return null;
            },
          });
      }
  }
  if (kind.endsWith('Graph')) {
    steps.push({
      key: 'edges',
      title: '初始邊數',
      hint: '禁止自環與重邊；0 允許孤立節點',
      initial: '0',
      validate: integer(
        0,
        Math.min(200, kind === 'DirectedGraph' ? count * (count - 1) : (count * (count - 1)) / 2),
      ),
    });
    for (let i = 0; i < Number(data.edges ?? 0); i++) {
      steps.push({
        key: `from${i}`,
        title: `邊 ${i + 1} 的來源編號`,
        hint: nodes.map((n) => `${n}: ${data[`value${Number(n) - 1}`] ?? ''}`).join('；'),
        options: nodes,
      });
      steps.push({
        key: `to${i}`,
        title: `邊 ${i + 1} 的目標編號`,
        hint: kind === 'DirectedGraph' ? '有向：來源 → 目標' : '無向：兩端視為同一條邊',
        options: nodes,
        validate: (v) => {
          const a = data[`from${i}`];
          if (a === v) return '不允許自環';
          for (let j = 0; j < i; j++)
            if (
              (data[`from${j}`] === a && data[`to${j}`] === v) ||
              (kind === 'UndirectedGraph' && data[`from${j}`] === v && data[`to${j}`] === a)
            )
              return '重複邊';
          return null;
        },
      });
    }
  }
  return steps;
}

export function prepareCreation(
  scene: Scene,
  kind: StructureKind,
  data: Record<string, string>,
): Scene {
  const temp = new Store();
  temp.state = structuredClone(scene);
  const dispatch = (command: Parameters<Store['dispatch']>[0]) => {
    const result = temp.dispatch(command);
    if (!result.ok) throw Error(result.message);
  };
  dispatch({
    type: 'create',
    kind,
    name: data.name || undefined,
    capacity: Number(data.capacity ?? 8),
  });
  const s = temp.state.structures.at(-1)!;
  const structureId = s.id;
  const count = kind === 'FixedArray' ? Number(data.capacity) : Number(data.count ?? 0);
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    if (kind === 'FixedArray' && data[`occupied${i}`] !== '有資料') continue;
    dispatch({
      type: 'add',
      structureId,
      value: data[`value${i}`] ?? '',
      index: kind === 'FixedArray' ? i : undefined,
      action:
        isTree(s) && kind !== 'BST'
          ? String(i + 1) === data.root
            ? 'root'
            : 'staging'
          : undefined,
    });
    ids[i] = temp.state.structures.at(-1)!.nodes.at(-1)!.id;
  }
  if ((kind === 'GeneralTree' || kind === 'BinaryTree') && count) {
    const attached = new Set([Number(data.root)]);
    while (attached.size < count) {
      let progress = false;
      for (let i = 1; i <= count; i++)
        if (!attached.has(i) && attached.has(Number(data[`parent${i}`]))) {
          dispatch({
            type: 'connect',
            structureId,
            nodeId: ids[Number(data[`parent${i}`]) - 1],
            targetId: ids[i - 1],
            port: data[`port${i}`] as 'L' | 'R',
          });
          attached.add(i);
          progress = true;
        }
      if (!progress) throw Error('父子關係形成循環或沒有連至 Root，請返回修改 Parent');
    }
    dispatch({ type: 'layout', structureId });
  }
  if (kind.endsWith('Graph'))
    for (let i = 0; i < Number(data.edges ?? 0); i++)
      dispatch({
        type: 'connect',
        structureId,
        nodeId: ids[Number(data[`from${i}`]) - 1],
        targetId: ids[Number(data[`to${i}`]) - 1],
      });
  return temp.state;
}

export class CreationForm {
  readonly host = el('section', '', 'guided-form');
  private data: Record<string, string> = {};
  private step = 0;
  private kind: StructureKind = 'FixedArray';
  private draft: Scene | null = null;
  private revision = 0;
  private error = el('p', '', 'form-error');
  private control: HTMLInputElement | HTMLSelectElement | null = null;
  private confirmation = false;
  private presetReview = false;
  active = false;
  constructor(
    private store: Store,
    private showPreview: (scene: Scene | null) => void,
    private report: (message: string, error?: boolean) => void,
    private onCancel: () => void = () => {},
  ) {
    this.host.hidden = true;
    this.host.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        this.next();
      }
      if (e.key === 'Escape' || (e.key === 'Tab' && e.shiftKey)) {
        e.preventDefault();
        e.stopPropagation();
        this.back();
      }
    });
  }
  start(kind: StructureKind, initial: Record<string, string> = {}, review = false) {
    this.kind = kind;
    this.data = { ...initial };
    this.presetReview = review;
    this.step = review ? creationSteps(kind, this.data).length : 0;
    this.active = true;
    this.host.hidden = false;
    this.render();
  }
  resume() {
    if (this.active) {
      this.host.hidden = false;
      this.render();
    }
  }
  pause() {
    this.save();
    this.showPreview(null);
    this.control?.blur();
  }
  private save() {
    const s = creationSteps(this.kind, this.data)[this.step];
    if (s && this.control) this.data[s.key] = this.control.value;
  }
  private back() {
    this.save();
    this.showPreview(null);
    if (!this.presetReview && this.step > 0) this.step--;
    else {
      this.active = false;
      this.host.hidden = true;
      this.draft = null;
      this.control = null;
      this.confirmation = false;
      this.report(this.presetReview ? '已取消預設範例預覽，尚未建立容器。' : '已取消建立。');
      this.onCancel();
      return;
    }
    this.render();
  }
  private next() {
    if (this.confirmation) {
      if (!this.draft) return;
      const result = this.store.commitDraft(this.draft, this.revision);
      this.report(result.message, !result.ok);
      if (result.ok) {
        this.active = false;
        this.host.hidden = true;
        this.showPreview(null);
      } else this.render();
      return;
    }
    this.save();
    const s = creationSteps(this.kind, this.data)[this.step];
    const error = s?.validate?.(this.data[s.key]);
    if (error) {
      this.error.textContent = error;
      return;
    }
    this.step++;
    this.render();
  }
  private render() {
    this.showPreview(null);
    this.control = null;
    this.draft = null;
    this.confirmation = false;
    const steps = creationSteps(this.kind, this.data);
    this.step = Math.min(this.step, steps.length);
    this.error = el('p', '', 'form-error');
    this.error.setAttribute('role', 'alert');
    this.host.replaceChildren(
      el(
        'h2',
        this.presetReview
          ? `預設範例 ${this.kind} · 預覽`
          : `自訂 ${this.kind} · 第 ${this.step + 1}／${steps.length + 1} 步`,
      ),
    );
    const s = steps[this.step];
    if (s) {
      const c = s.options ? select(s.options) : input();
      c.value = this.data[s.key] ?? s.initial ?? s.options?.[0] ?? '';
      if (s.options && !s.options.includes(c.value)) c.value = s.options[0] ?? '';
      this.control = c;
      this.host.append(
        field(s.title, c),
        el('p', s.hint, 'hint'),
        this.error,
        button('下一步（Enter）', () => this.next()),
      );
      queueMicrotask(() => {
        c.focus();
        c.scrollIntoView({ block: 'nearest' });
      });
    } else {
      this.confirmation = true;
      this.revision = this.store.state.revision;
      try {
        this.draft = prepareCreation(this.store.state, this.kind, this.data);
        const s = this.draft.structures.at(-1)!;
        this.host.append(
          el(
            'pre',
            `${s.name}\n${s.kind}\n容量 ${s.capacity}，節點 ${s.nodes.length}，邊 ${s.edges.length}\n${s.nodes.map((n, i) => `${i + 1}: ${n.value}`).join('\n')}\n${s.edges.map((e) => `${s.nodes.findIndex((n) => n.id === e.fromId) + 1} ${e.directed ? '→' : '—'} ${s.nodes.findIndex((n) => n.id === e.toId) + 1} ${e.port ?? ''}`).join('\n')}\n預覽尚未提交。Enter 建立；Esc 返回。`,
          ),
        );
        this.showPreview(this.draft);
        const confirm = button('確認建立（Enter）', () => this.next());
        this.host.append(confirm);
        queueMicrotask(() => confirm.focus());
      } catch (e) {
        this.error.textContent = String(e);
        this.host.append(this.error);
      }
      if (this.presetReview)
        this.host.append(
          button('編輯範例資料', () => {
            this.presetReview = false;
            this.step = 0;
            this.render();
          }),
        );
    }
    this.host.append(
      button(this.presetReview ? '返回選單（Esc）' : '返回上一步（Esc）', () => this.back()),
    );
  }
}
