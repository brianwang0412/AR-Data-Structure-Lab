import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
export async function createTracker(base: string) {
  const files = await FilesetResolver.forVisionTasks(`${base}wasm`);
  // MediaPipe's classic importScripts loader is unavailable in module workers.
  // Evaluate only the pinned same-origin loader, then let Tasks instantiate its factory.
  if (typeof document === 'undefined') {
    const response = await fetch(files.wasmLoaderPath);
    if (!response.ok) throw Error('WASM loader download failed');
    (0, eval)(await response.text());
    files.wasmLoaderPath = '';
  }
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}models/hand_landmarker.task`, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
  });
}
