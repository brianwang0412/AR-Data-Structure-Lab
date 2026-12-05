import type { Scene } from '../core/types';
import { validateScene } from '../commands/dispatcher';
export interface Snapshot {
  protocolVersion: 1;
  sessionId: string;
  type: 'SNAPSHOT';
  revision: number;
  snapshotSeq: number;
  scene: Scene;
  selection: Scene['selection'];
  manualTeachingSession: Scene['teaching'];
  trackingMetrics: Record<string, unknown>;
  operationLog: string[];
  preview: unknown;
}
const channelName = (session: string) => `ar-data-structure-lab.v1.${session}`;
export class Authority {
  sessionId = crypto.randomUUID();
  private channel: BroadcastChannel;
  private seq = 0;
  private timer: ReturnType<typeof setInterval>;
  constructor(
    private scene: () => Scene,
    private metrics: () => Record<string, unknown>,
    private preview: () => unknown,
  ) {
    this.channel = new BroadcastChannel(channelName(this.sessionId));
    this.channel.onmessage = (e) => {
      const m = e.data;
      if (
        m?.protocolVersion === 1 &&
        m.sessionId === this.sessionId &&
        m.type === 'REQUEST_SNAPSHOT'
      )
        this.send();
    };
    this.timer = setInterval(() => this.send(), 80);
  }
  send() {
    const s = this.scene();
    this.channel.postMessage({
      protocolVersion: 1,
      sessionId: this.sessionId,
      type: 'SNAPSHOT',
      revision: s.revision,
      snapshotSeq: ++this.seq,
      scene: s,
      selection: s.selection,
      manualTeachingSession: s.teaching,
      trackingMetrics: this.metrics(),
      operationLog: s.log,
      preview: this.preview(),
    } satisfies Snapshot);
  }
  url() {
    const u = new URL(`${import.meta.env.BASE_URL}monitor.html`, location.href);
    u.searchParams.set('session', this.sessionId);
    return u.href;
  }
  close() {
    clearInterval(this.timer);
    this.channel.postMessage({ protocolVersion: 1, sessionId: this.sessionId, type: 'BYE' });
    this.channel.close();
  }
}
export class Observer {
  private channel: BroadcastChannel;
  private seq = 0;
  last = 0;
  private timer: ReturnType<typeof setInterval>;
  private disconnected = false;
  private revision = -1;
  constructor(
    private session: string,
    private receive: (s: Snapshot) => void,
    private status: (text: string) => void,
  ) {
    this.channel = new BroadcastChannel(channelName(session));
    this.channel.onmessage = (e) => {
      const m = e.data;
      if (!m || m.protocolVersion !== 1 || m.sessionId !== session) return;
      if (m.type === 'BYE') {
        this.disconnected = true;
        this.status('主頁已關閉 · 請從新主頁重新配對');
        return;
      }
      if (
        m.type !== 'SNAPSHOT' ||
        !Number.isSafeInteger(m.snapshotSeq) ||
        m.snapshotSeq <= this.seq ||
        m.revision < this.revision ||
        m.revision !== m.scene?.revision
      )
        return;
      try {
        if (JSON.stringify(m).length > 2_000_000) return;
        validateScene(m.scene);
        this.seq = m.snapshotSeq;
        this.revision = m.revision;
        this.last = performance.now();
        this.disconnected = false;
        this.receive(m);
        this.status(`已連線 · revision ${m.revision}`);
      } catch {
        this.status('已拒絕非法 snapshot');
      }
    };
    this.request();
    this.timer = setInterval(() => {
      if (performance.now() - this.last > 2000) {
        this.status(
          this.disconnected
            ? '已斷線 · 請從 AR 新 session 重新配對'
            : 'STALE · 等待主頁，請勿使用過期狀態',
        );
        this.request();
      }
    }, 500);
  }
  request() {
    this.channel.postMessage({
      protocolVersion: 1,
      sessionId: this.session,
      type: 'REQUEST_SNAPSHOT',
    });
  }
  close() {
    clearInterval(this.timer);
    this.channel.close();
  }
}
