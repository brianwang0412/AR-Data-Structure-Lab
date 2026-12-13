import { button, controlName, el } from './dom';

/** DOM options are hit-testable by hands; the native select remains the source of truth. */
export class SelectPicker {
  readonly host = el('section', '', 'dwell-select');
  private source: HTMLSelectElement | null = null;
  private signature = '';
  private options: HTMLButtonElement[] = [];
  constructor(private menu: HTMLElement) {
    this.host.hidden = true;
    menu.append(this.host);
    this.host.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close(true);
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        const enabled = this.options.filter((o) => !o.disabled && !o.hidden);
        const current = enabled.indexOf(document.activeElement as HTMLButtonElement);
        const index =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? enabled.length - 1
              : (current + (e.key === 'ArrowDown' ? 1 : -1) + enabled.length) % enabled.length;
        enabled[index]?.focus();
      }
    });
    menu.addEventListener('pointerdown', (e) => {
      if (!this.host.contains(e.target as Node)) this.close();
    });
    menu.addEventListener(
      'change',
      (e) => {
        if (e.target === this.source) this.close();
      },
      true,
    );
  }
  contains(node: Node) {
    return this.host.contains(node);
  }
  private snapshot(source: HTMLSelectElement) {
    return JSON.stringify([
      source.selectedIndex,
      [...source.options].map((o) => [
        o.value,
        o.text,
        o.disabled,
        (o.parentElement as HTMLOptGroupElement)?.disabled,
      ]),
    ]);
  }
  validate() {
    if (
      this.source &&
      (!this.source.isConnected ||
        this.source.disabled ||
        !this.source.getClientRects().length ||
        this.signature !== this.snapshot(this.source))
    )
      this.close();
  }
  close(focus = false) {
    const source = this.source;
    if (!source) return;
    this.source = null;
    source.removeAttribute('aria-expanded');
    source.removeAttribute('aria-controls');
    this.host.hidden = true;
    this.host.replaceChildren();
    this.options = [];
    if (focus && source.isConnected && !source.disabled && source.getClientRects().length)
      source.focus();
  }
  open(source: HTMLSelectElement) {
    this.close();
    if (source.disabled || !source.isConnected || !source.getClientRects().length) return;
    this.source = source;
    this.signature = this.snapshot(source);
    const name = controlName(source);
    const list = el('div', '', 'dwell-select-options');
    list.id = 'dwell-select-options';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', `${name}選項`);
    source.setAttribute('aria-expanded', 'true');
    source.setAttribute('aria-controls', list.id);
    const navigation = el('div', '', 'grid dwell-select-nav');
    navigation.append(
      button('↑ 選項', () => list.scrollBy({ top: -160, behavior: 'smooth' })),
      button('↓ 選項', () => list.scrollBy({ top: 160, behavior: 'smooth' })),
      button('取消選擇', () => this.close(true)),
    );
    this.options = [...source.options].map((option, index) => {
      const selected = source.selectedIndex === index;
      const b = button(`${selected ? '✓ ' : ''}${option.text}`, () => {
        if (
          this.source !== source ||
          !source.isConnected ||
          source.disabled ||
          option.disabled ||
          (option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled)
        )
          return;
        const changed = source.selectedIndex !== index;
        this.close();
        source.selectedIndex = index;
        if (changed) {
          source.dispatchEvent(new Event('input', { bubbles: true }));
          source.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (source.isConnected && !source.disabled) source.focus();
      });
      b.setAttribute('role', 'option');
      b.setAttribute('aria-label', option.text);
      b.setAttribute('aria-selected', String(selected));
      b.disabled =
        option.disabled ||
        (option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled);
      b.hidden = option.hidden;
      return b;
    });
    list.append(...this.options);
    if (!this.options.length) list.append(el('p', '沒有可選項'));
    this.host.replaceChildren(el('p', `選擇：${name}`), navigation, list);
    const anchor = (source.closest('label') ?? source).getBoundingClientRect();
    const menu = this.menu.getBoundingClientRect();
    const below = innerHeight - anchor.bottom - 12,
      above = anchor.top - 12;
    const height = Math.max(100, Math.min(340, Math.max(below, above)));
    this.host.style.left = `${Math.max(0, menu.left + 8)}px`;
    this.host.style.width = `${Math.max(120, Math.min(400, menu.width - 16))}px`;
    this.host.style.maxHeight = `${height}px`;
    this.host.hidden = false;
    const actualHeight = this.host.getBoundingClientRect().height;
    this.host.style.top = `${Math.max(4, Math.min(innerHeight - actualHeight - 4, below >= actualHeight || below >= above ? anchor.bottom + 4 : anchor.top - actualHeight - 4))}px`;
    const initial =
      this.options[source.selectedIndex]?.disabled || this.options[source.selectedIndex]?.hidden
        ? this.options.find((o) => !o.disabled && !o.hidden)
        : this.options[source.selectedIndex];
    initial?.focus({ preventScroll: true });
    if (initial)
      list.scrollTop = Math.max(
        0,
        initial.offsetTop - list.offsetTop - list.clientHeight / 2 + initial.offsetHeight / 2,
      );
  }
}
