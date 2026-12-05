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
