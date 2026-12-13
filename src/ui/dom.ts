export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}
export function button(text: string, action: () => void) {
  const b = el('button', text);
  b.type = 'button';
  b.addEventListener('click', action);
  (b as ActionButton).gestureAction = action;
  return b;
}
export interface ActionButton extends HTMLButtonElement {
  gestureAction?: () => void;
}
export type MenuControl = HTMLElement & { gestureAction?: () => void };
export function controlName(control: HTMLElement) {
  const label =
    control instanceof HTMLInputElement ||
    control instanceof HTMLSelectElement ||
    control instanceof HTMLTextAreaElement
      ? control.labels?.[0]?.firstChild?.textContent
      : control.textContent;
  return (control.getAttribute('aria-label') || label || '選單項目').trim().slice(0, 60);
}
export function controlDisabled(control: HTMLElement) {
  return (
    control.dataset.mouseOnly === 'true' ||
    control.getAttribute('aria-disabled') === 'true' ||
    ((control instanceof HTMLButtonElement ||
      control instanceof HTMLInputElement ||
      control instanceof HTMLSelectElement ||
      control instanceof HTMLTextAreaElement) &&
      control.disabled)
  );
}
/** Closing the main menu requires an explicit physical mouse click or F2/back pose. */
export function mouseButton(text: string, action: () => void) {
  const b = el('button', text);
  b.type = 'button';
  b.dataset.mouseOnly = 'true';
  b.title = '滑鼠點擊或 F2 切換主選單；也可手背朝前維持 1 秒關閉。';
  b.addEventListener('click', (e) => {
    if (e.isTrusted && e.detail > 0) action();
  });
  return b;
}
/** Selects use a DOM picker; file dialogs/new windows retain browser activation rules. */
export function activateMenuControl(control: MenuControl): string | void {
  if (controlDisabled(control)) return;
  if (control.gestureAction) {
    if (control instanceof HTMLInputElement && control.type === 'checkbox') control.focus();
    control.gestureAction();
    return;
  }
  if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
    control.focus();
    if (control instanceof HTMLInputElement && control.type === 'file')
      return '已選取匯入檔案欄位，請按 Enter 開啟系統檔案選擇視窗。';
    return;
  }
  if (control instanceof HTMLAnchorElement) {
    if (control.target === '_blank') {
      const opened = window.open(control.href, '_blank');
      if (!opened) {
        control.focus();
        return '瀏覽器阻擋新視窗；連結已取得焦點，請按 Enter 開啟。';
      }
    } else control.click();
    return;
  }
  control.click();
}
export function field(label: string, input: HTMLElement) {
  const wrapper = el('label', label);
  wrapper.append(input);
  return wrapper;
}
export function input(value = '', type = 'text') {
  const i = el('input');
  i.value = value;
  i.type = type;
  i.dataset.gesture = 'true';
  (i as unknown as ActionButton).gestureAction = () => {
    if (type === 'checkbox') {
      i.checked = !i.checked;
      i.dispatchEvent(new Event('change'));
    } else i.focus();
  };
  return i;
}
export function select(options: string[]) {
  const s = el('select');
  for (const value of options) {
    const o = el('option', value);
    o.value = value;
    s.append(o);
  }
  s.dataset.gesture = 'true';
  (s as unknown as ActionButton).gestureAction = () => {
    s.selectedIndex = (s.selectedIndex + 1) % s.options.length;
    s.dispatchEvent(new Event('change'));
  };
  return s;
}
export function panel(title: string) {
  const p = el('section', '', 'panel');
  p.append(el('h2', title));
  return p;
}
