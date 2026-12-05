import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('dist/test-support', { recursive: true });
await copyFile(
  'node_modules/@mediapipe/tasks-vision/vision_bundle.mjs',
  'dist/test-support/vision_bundle.mjs',
);
