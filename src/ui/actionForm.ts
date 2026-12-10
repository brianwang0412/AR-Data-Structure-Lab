import { el, button, field, input, select } from './dom';
import type { Command, CommandResult } from '../core/types';
export interface ActionField {
  key: keyof Command;
  title: string;
  value: string;
  options?: { value: string; text: string }[];
  number?: boolean;
}
export class ActionForm {
  host = el('section', '', 'guided-form');
  active = false;
  private step = 0;
  private fields: ActionField[] = [];
  private command: Command = { type: '' };
  private title = '';
  private control: HTMLInputElement | HTMLSelectElement | null = null;
  private revision = 0;
  constructor(
    private check: (c: Command) => CommandResult,
    private commit: (c: Command) => CommandResult,
    private getRevision: () => number,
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
  start(title: string, command: Command, fields: ActionField[]) {
    this.active = true;
    this.title = title;
    this.command = structuredClone(command);
    this.fields = fields.map((f) => ({ ...f }));
    this.step = 0;
    this.revision = this.getRevision();
    this.render();
  }
  pause() {
    this.save();
    this.control?.blur();
  }
  resume() {
    if (this.active) this.render();
  }
  private save() {
    if (this.control && this.fields[this.step]) this.fields[this.step].value = this.control.value;
  }
  private result() {
    const c = { ...this.command };
    for (const f of this.fields)
      Object.assign(c, { [f.key]: f.number ? Number(f.value) : f.value });
    return c;
  }
  private back() {
    this.save();
    if (this.step) this.step--;
    else {
      this.active = false;
      this.host.hidden = true;
      return;
    }
    this.render();
  }
  private next() {
    this.save();
    const f = this.fields[this.step];
    if (f) {
      if (f.number && (f.value.trim() === '' || !Number.isSafeInteger(Number(f.value)))) {
        this.host.querySelector('[role=alert]')!.textContent = '請輸入安全整數';
        return;
      }
      if (!f.number && f.value.length > 2048) {
        this.host.querySelector('[role=alert]')!.textContent = '最多 2048 字';
        return;
      }
      this.step++;
      this.render();
    } else {
      if (this.revision !== this.getRevision()) {
        this.revision = this.getRevision();
        this.render('場景已改變，請重新確認摘要');
        return;
      }
      const result = this.commit(this.result());
      if (result.ok) {
        this.active = false;
        this.host.hidden = true;
      } else this.render(result.message);
    }
  }
  private render(error = '') {
    this.host.hidden = false;
    this.control = null;
    this.host.replaceChildren(
      el('h2', `${this.title} · 第 ${this.step + 1}／${this.fields.length + 1} 步`),
    );
    const alert = el('p', error, 'form-error');
    alert.setAttribute('role', 'alert');
    const f = this.fields[this.step];
    if (f) {
      const c = f.options ? select([]) : input();
      if (f.options)
        for (const o of f.options) {
          const option = el('option', o.text);
          option.value = o.value;
          c.append(option);
        }
      c.value = f.value || f.options?.[0]?.value || '';
      this.control = c;
      this.host.append(
        field(f.title, c),
        el('p', 'Enter 下一步；Esc / Shift+Tab 返回；輸入法選字不跳欄', 'hint'),
        alert,
        button('下一步（Enter）', () => this.next()),
      );
      queueMicrotask(() => {
        c.focus();
        c.scrollIntoView({ block: 'nearest' });
      });
    } else {
      const result = this.check(this.result());
      this.host.append(
        el(
          'pre',
          `${this.title}\n${this.fields.map((f) => `${f.title}: ${f.options?.find((o) => o.value === f.value)?.text ?? f.value}`).join('\n')}\n${this.command.structureId ?? ''}\n${this.command.confirmed ? '確認影響選取的容器／節點／邊及其相依資料。' : ''}\n${result.ok ? '驗證通過，尚未提交。Enter 套用。' : result.message}`,
        ),
        alert,
      );
      if (result.ok) {
        const b = button('確認套用（Enter）', () => this.next());
        this.host.append(b);
        queueMicrotask(() => b.focus());
      } else {
        alert.textContent = result.message;
      }
    }
    this.host.append(button('返回上一步（Esc）', () => this.back()));
  }
}
