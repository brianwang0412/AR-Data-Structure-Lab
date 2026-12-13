import { DwellSelector, type DwellPointer, type DwellProgress } from '../interaction/dwell';
import { activateMenuControl, controlDisabled, controlName, el, type MenuControl } from './dom';
import { SelectPicker } from './selectPicker';

export interface MenuPointer {
  id: string;
  x: number;
  y: number;
  valid: boolean;
  pinching: boolean;
  fist: boolean;
}
/** Owns menu controls; scene hit testing and existing gesture FSM are untouched. */
export class DwellMenu {
  private selector = new DwellSelector();
  private ids = new WeakMap<HTMLElement, string>();
  private serial = 0;
  private targets = new Map<string, MenuControl>();
  private picker: SelectPicker;
  private latest: MenuPointer[] = [];
  private ring = el('div', '', 'dwell-ring');
  private caption = el('span');
  private readyAt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  progress: DwellProgress | null = null;
  constructor(
    private menu: HTMLElement,
    private stage: HTMLElement,
    private activate: (control: MenuControl, perform: () => string | void) => void,
  ) {
    this.picker = new SelectPicker(menu);
    this.ring.hidden = true;
    this.ring.setAttribute('role', 'progressbar');
    this.ring.setAttribute('aria-label', '食指停留選取');
    this.ring.setAttribute('aria-valuemin', '0');
    this.ring.setAttribute('aria-valuemax', '100');
    this.ring.append(this.caption);
    document.body.append(this.ring);
    menu.addEventListener(
      'scroll',
      (e) => {
        if (e.target === menu) this.picker.close();
        this.layoutChanged();
      },
      true,
    );
    window.addEventListener('resize', () => {
      this.picker.close();
      this.layoutChanged();
    });
    new MutationObserver(() => this.layoutChanged()).observe(menu, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'hidden', 'open', 'value', 'label'],
    });
  }
  private layoutChanged() {
    this.picker.validate();
    this.cancel();
    this.selector.block(this.resolve(this.latest));
    this.readyAt = performance.now() + 250;
  }
  menuChanged() {
    this.picker.close();
    this.latest = [];
    this.selector.clear();
    this.cancel(false);
    this.readyAt = performance.now() + 250;
  }
  cancel(block = true) {
    this.selector.cancel(block);
    this.progress = null;
    this.ring.hidden = true;
    clearTimeout(this.timer);
    for (const button of this.menu.querySelectorAll('.dwell-hover'))
      button.classList.remove('dwell-hover');
  }
  private resolve(points: MenuPointer[]): DwellPointer[] {
    this.targets.clear();
    const stage = this.stage.getBoundingClientRect();
    return points.map((p) => {
      const x = stage.left + p.x,
        y = stage.top + p.y;
      const hit = document.elementFromPoint(x, y);
      const label = hit?.closest('label');
      const button = (hit?.closest('button,input,select,textarea,a[href],summary') ??
        (label instanceof HTMLLabelElement ? label.control : null)) as MenuControl | null;
      let target: DwellPointer['target'] = null;
      if (
        button instanceof HTMLElement &&
        this.menu.contains(button) &&
        !controlDisabled(button) &&
        button.getClientRects().length
      ) {
        let id = this.ids.get(button);
        if (!id) {
          id = `dwell-${++this.serial}`;
          this.ids.set(button, id);
        }
        this.targets.set(id, button);
        const r = (button.closest('label') ?? button).getBoundingClientRect();
        target = { id, rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom } };
      }
      return { id: p.id, x, y, target, valid: p.valid && !p.fist && !p.pinching };
    });
  }
  update(points: MenuPointer[], now: number, maxGap: number, inhibited: boolean) {
    if (
      this.menu.hidden ||
      performance.now() < this.readyAt ||
      document.hidden ||
      !document.hasFocus()
    ) {
      this.cancel(false);
      return false;
    }
    this.latest = points;
    const pointers = this.resolve(points);
    const result = this.selector.update(
      pointers,
      now,
      maxGap,
      inhibited || points.some((p) => p.pinching),
    );
    this.progress = result;
    for (const button of this.menu.querySelectorAll('.dwell-hover'))
      button.classList.remove('dwell-hover');
    if (!result) {
      this.ring.hidden = true;
      return false;
    }
    const button = this.targets.get(result.target);
    if (!button?.isConnected || controlDisabled(button)) {
      this.cancel();
      return false;
    }
    button.classList.add('dwell-hover');
    this.ring.hidden = false;
    this.ring.dataset.owner = result.owner;
    this.ring.dataset.target = controlName(button);
    this.ring.style.left = `${Math.max(0, Math.min(innerWidth - 48, result.x + 18))}px`;
    this.ring.style.top = `${Math.max(0, Math.min(innerHeight - 48, result.y - 48))}px`;
    this.ring.style.setProperty('--dwell-progress', `${result.progress * 360}deg`);
    this.ring.setAttribute('aria-valuenow', String(Math.floor(result.progress * 100)));
    this.caption.textContent = result.triggered ? '✓' : `${Math.floor(result.progress * 100)}%`;
    if (!result.triggered) return false;
    this.activate(button, () => {
      if (button instanceof HTMLSelectElement) this.picker.open(button);
      else {
        if (!this.picker.contains(button)) this.picker.close();
        return activateMenuControl(button);
      }
    });
    // Feedback for controls that remain on the page. New pages always re-arm.
    if (!this.menu.hidden && button.isConnected) {
      this.ring.hidden = false;
      this.caption.textContent = '✓';
      this.timer = setTimeout(() => {
        this.ring.hidden = true;
      }, 300);
    }
    return true;
  }
}
