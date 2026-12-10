import type { Hand } from './features';
import { createTracker } from './handTracker';
import { preprocess, loadOpenCv, type PreprocessMode } from './preprocessing';
export interface VisionFrame {
  frameId: number;
  captureTimestampMs: number;
  width: number;
  height: number;
  hands: Hand[];
  processingMs: number;
  frame: ImageBitmap;
  mode: PreprocessMode;
}
export class CameraPipeline {
  video = document.createElement('video');
  mode: PreprocessMode = 'None';
  enhancementReady = false;
  private stream: MediaStream | null = null;
  private worker: Worker | null = null;
  private running = false;
  private busy = false;
  private pending: { bitmap: ImageBitmap; timestamp: number; frameId: number } | null = null;
  private fid = 0;
  private callback = 0;
  private lastTime = -1;
  private fallback: Awaited<ReturnType<typeof createTracker>> | null = null;
  private fallbackCv: any;
  private generation = 0;
  private capturing = false;
  get active() {
    return this.running;
  }
  private abortInit: (() => void) | null = null;
  constructor(
    private receive: (frame: VisionFrame) => void,
    private status: (text: string) => void,
  ) {}
  async start() {
    this.stop();
    const generation = this.generation;
    try {
      if (!isSecureContext || !navigator.mediaDevices) throw Error('請使用 localhost 或 HTTPS');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      this.stream.getVideoTracks()[0].onended = () => {
        this.status('相機中斷，請重新啟動');
        this.stop();
      };
      this.video.srcObject = this.stream;
      this.video.muted = true;
      this.video.playsInline = true;
      await this.video.play();
      if (generation !== this.generation) return;
      this.running = true;
      const base = new URL(import.meta.env.BASE_URL, location.href).href;
      this.status('載入本地模型 / CPU WASM…');
      await this.initWorker(base, generation);
      if (generation !== this.generation) return;
      this.schedule();
    } catch (e) {
      if (generation !== this.generation) return;
      this.stop();
      this.status(`相機未啟動：${String(e)}。請檢查權限、裝置占用後重試。`);
    }
  }
  private async initWorker(base: string, generation: number) {
    try {
      await new Promise<void>((resolve, reject) => {
        let initialized = false;
        this.worker = new Worker(new URL('../workers/vision.worker.ts', import.meta.url), {
          type: 'module',
        });
        const timer = setTimeout(() => reject(Error('Worker 載入逾時')), 45000);
        this.abortInit = () => {
          clearTimeout(timer);
          reject(Error('初始化已取消'));
        };
        this.worker.onerror = (e) => {
          if (generation !== this.generation) return;
          clearTimeout(timer);
          if (!initialized) reject(Error(e.message));
          else {
            this.status(`Worker 中斷：${e.message}，請重新啟動`);
            this.stop();
          }
        };
        this.worker.onmessage = (e) => {
          const m = e.data;
          if (generation !== this.generation || !this.running) {
            m.frame?.close();
            return;
          }
          if (m.type === 'ready') {
            initialized = true;
            clearTimeout(timer);
            this.abortInit = null;
            this.status('CPU/WASM ready · 同影格模式');
            resolve();
          } else if (m.type === 'cv') {
            this.enhancementReady = !m.error;
            this.status(m.error ? `OpenCV 失敗：${m.error}；僅 Raw 可用` : m.status);
          } else if (m.type === 'result') {
            this.receive(m);
            this.busy = false;
            this.drain();
          } else if (m.type === 'error') {
            if (!initialized) {
              clearTimeout(timer);
              this.abortInit = null;
              reject(Error(m.message));
              return;
            }
            this.busy = false;
            this.status(`推論錯誤：${m.message}；請停止後重試`);
            this.pending?.bitmap.close();
            this.pending = null;
            this.stop();
          }
        };
        this.worker.postMessage({ type: 'init', base });
      });
    } catch (e) {
      if (generation !== this.generation || !this.running) return;
      this.worker?.terminate();
      this.worker = null;
      this.status(`Worker 不相容，使用節流主執行緒 fallback：${e}`);
      const fallback = await createTracker(base);
      if (generation !== this.generation || !this.running) {
        fallback.close();
        return;
      }
      this.fallback = fallback;
      try {
        const { cv } = await loadOpenCv(base);
        if (generation === this.generation && this.running) {
          this.fallbackCv = cv;
          this.enhancementReady = true;
        }
      } catch {
        if (generation === this.generation) this.status('OpenCV 失敗，fallback 僅 Raw');
      }
    }
  }
  private schedule() {
    if (!this.running) return;
    const tick = () => {
      if (!this.running) return;
      if (this.video.currentTime !== this.lastTime && !this.capturing) {
        this.capturing = true;
        this.lastTime = this.video.currentTime;
        const timestamp = performance.now(),
          frameId = ++this.fid,
          generation = this.generation;
        void createImageBitmap(this.video)
          .then((bitmap) => {
            if (generation !== this.generation) {
              bitmap.close();
              return;
            }
            this.pending?.bitmap.close();
            this.pending = { bitmap, timestamp, frameId };
            this.drain();
          })
          .catch((e) => this.status(String(e)))
          .finally(() => {
            if (generation === this.generation) this.capturing = false;
          });
      }
      this.schedule();
    };
    this.callback =
      'requestVideoFrameCallback' in this.video
        ? this.video.requestVideoFrameCallback(tick)
        : requestAnimationFrame(tick);
  }
  private drain() {
    if (this.busy || !this.pending || !this.running) return;
    const frame = this.pending;
    this.pending = null;
    this.busy = true;
    if (this.worker)
      this.worker.postMessage({ type: 'frame', ...frame, mode: this.mode }, [frame.bitmap]);
    else if (this.fallback) {
      const generation = this.generation;
      const start = performance.now(),
        c = document.createElement('canvas');
      c.width = frame.bitmap.width;
      c.height = frame.bitmap.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(frame.bitmap, 0, 0);
      frame.bitmap.close();
      const mode = this.fallbackCv ? this.mode : 'None';
      if (mode !== 'None') {
        const p = ctx.getImageData(0, 0, c.width, c.height);
        preprocess(p.data, c.width, c.height, mode);
        ctx.putImageData(p, 0, 0);
      }
      const r = this.fallback.detectForVideo(c, frame.timestamp);
      void createImageBitmap(c)
        .then((bitmap) => {
          if (generation !== this.generation) {
            bitmap.close();
            return;
          }
          this.receive({
            frameId: frame.frameId,
            captureTimestampMs: frame.timestamp,
            width: c.width,
            height: c.height,
            hands: r.landmarks.map((landmarks, i) => ({
              landmarks,
              handedness: r.handedness[i][0].categoryName,
              score: r.handedness[i][0].score,
            })),
            processingMs: performance.now() - start,
            frame: bitmap,
            mode,
          });
        })
        .catch((e) => {
          this.status(`Fallback 推論失敗：${e}，請重新啟動`);
          this.stop();
        })
        .finally(() =>
          setTimeout(() => {
            if (generation !== this.generation) return;
            this.busy = false;
            this.drain();
          }, 67),
        );
    }
  }
  stop() {
    this.generation++;
    this.running = false;
    this.enhancementReady = false;
    this.fallbackCv = null;
    this.abortInit?.();
    this.abortInit = null;
    this.capturing = false;
    this.lastTime = -1;
    if ('cancelVideoFrameCallback' in this.video)
      this.video.cancelVideoFrameCallback(this.callback);
    cancelAnimationFrame(this.callback);
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.stream = null;
    this.video.srcObject = null;
    this.worker?.terminate();
    this.worker = null;
    this.fallback?.close();
    this.fallback = null;
    this.pending?.bitmap.close();
    this.pending = null;
    this.busy = false;
  }
}
