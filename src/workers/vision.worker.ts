/// <reference lib="webworker" />
import { createTracker } from '../vision/handTracker';
declare const self: DedicatedWorkerGlobalScope;
import { loadOpenCv, preprocess, type PreprocessMode } from '../vision/preprocessing';
let tracker: Awaited<ReturnType<typeof createTracker>>;
let cv: any;
let canvas: OffscreenCanvas;
let context: OffscreenCanvasRenderingContext2D;
self.onmessage = async (event: MessageEvent) => {
  const m = event.data;
  try {
    if (m.type === 'init') {
      tracker = await createTracker(m.base);
      try {
        const loaded = await loadOpenCv(m.base);
        cv = loaded.cv;
        self.postMessage({ type: 'cv', status: loaded.api });
      } catch (e) {
        self.postMessage({ type: 'cv', error: String(e) });
      }
      self.postMessage({ type: 'ready' });
      return;
    }
    if (m.type === 'frame') {
      const start = performance.now();
      const bitmap = m.bitmap as ImageBitmap;
      if (!canvas || canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
        canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        context = canvas.getContext('2d', { willReadFrequently: true })!;
      }
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      let mode = m.mode as PreprocessMode;
      if (mode !== 'None' && !cv) {
        mode = 'None';
      }
      if (mode !== 'None') {
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const mat = cv.matFromImageData(pixels);
        try {
          const rgba = new Uint8ClampedArray(mat.data);
          preprocess(rgba, canvas.width, canvas.height, mode);
          pixels.data.set(rgba);
          context.putImageData(pixels, 0, 0);
        } finally {
          mat.delete();
        }
      }
      const result = tracker.detectForVideo(canvas, m.timestamp);
      const frame = canvas.transferToImageBitmap();
      self.postMessage(
        {
          type: 'result',
          frameId: m.frameId,
          captureTimestampMs: m.timestamp,
          width: canvas.width,
          height: canvas.height,
          hands: result.landmarks.map((landmarks, i) => ({
            landmarks,
            handedness: result.handedness[i]?.[0]?.categoryName ?? 'Unknown',
            score: result.handedness[i]?.[0]?.score ?? 0,
          })),
          processingMs: performance.now() - start,
          cvHeapBytes: cv?.HEAPU8?.byteLength ?? null,
          frame,
          mode,
        },
        [frame],
      );
    }
  } catch (e) {
    m.bitmap?.close();
    self.postMessage({ type: 'error', message: String(e) });
  }
};
