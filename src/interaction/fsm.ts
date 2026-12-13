export type Phase =
  | 'Idle'
  | 'Hover'
  | 'Captured'
  | 'Dragging'
  | 'Connecting'
  | 'Resizing'
  | 'Preview'
  | 'Commit'
  | 'Suspended';
export class GestureFSM {
  constructor(public staleAfter = 150) {}
  phase: Phase = 'Idle';
  target: string | null = null;
  mode = 'Select/Edit';
  lastFrame = 0;
  private suspendedAt = 0;
  private epoch = 0;
  capture(target: string, mode: string, t: number, epoch: number) {
    if (this.phase === 'Suspended') return false;
    this.target = target;
    this.mode = mode;
    this.lastFrame = t;
    this.epoch = epoch;
    this.phase = 'Captured';
    return true;
  }
  update(t: number) {
    this.lastFrame = t;
    if (this.phase === 'Captured')
      this.phase =
        this.mode === 'Connect' ? 'Connecting' : this.mode === 'Resize' ? 'Resizing' : 'Dragging';
  }
  release(t: number, epoch: number) {
    if (
      !this.target ||
      this.phase === 'Suspended' ||
      t - this.lastFrame > this.staleAfter ||
      epoch <= this.epoch
    )
      return false;
    this.phase = 'Commit';
    this.cancel();
    return true;
  }
  stale(t: number) {
    if (this.target && t - this.lastFrame > this.staleAfter && this.phase !== 'Suspended') {
      this.phase = 'Suspended';
      this.suspendedAt = t;
      return 'suspend';
    }
    if (this.phase === 'Suspended' && t - this.suspendedAt > 300) {
      this.cancel();
      return 'cancel';
    }
    return null;
  }
  cancel() {
    this.phase = 'Idle';
    this.target = null;
  }
}
