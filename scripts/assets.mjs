import { mkdir, copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const manifest = [];
async function fetchFile(url, path, license) {
  const r = await fetch(url);
  if (!r.ok) throw Error(`${r.status}: ${url}`);
  const data = Buffer.from(await r.arrayBuffer());
  await writeFile(path, data);
  manifest.push({
    path,
    url,
    license,
    sha256: createHash('sha256').update(data).digest('hex'),
    bytes: data.length,
  });
}
for (const d of ['public/models', 'public/wasm', 'public/licenses', 'public/opencv'])
  await mkdir(d, { recursive: true });
await fetchFile(
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'public/models/hand_landmarker.task',
  'Apache-2.0 (MediaPipe model; see upstream model documentation)',
);
await fetchFile(
  'https://docs.opencv.org/4.10.0/opencv.js',
  'public/opencv/opencv.js',
  'Apache-2.0',
);
for (const name of await readdir('node_modules/@mediapipe/tasks-vision/wasm')) {
  const path = `public/wasm/${name}`;
  await copyFile(`node_modules/@mediapipe/tasks-vision/wasm/${name}`, path);
  const data = await readFile(path);
  manifest.push({
    path,
    url: `npm:@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm/${name}`,
    license: 'Apache-2.0',
    sha256: createHash('sha256').update(data).digest('hex'),
    bytes: data.length,
  });
}
await fetchFile(
  'https://raw.githubusercontent.com/opencv/opencv/4.10.0/LICENSE',
  'public/licenses/OpenCV-LICENSE.txt',
  'Apache-2.0',
);
await fetchFile(
  'https://raw.githubusercontent.com/google-ai-edge/mediapipe/v0.10.22/LICENSE',
  'public/licenses/MediaPipe-LICENSE.txt',
  'Apache-2.0',
);
await copyFile('node_modules/three/LICENSE', 'public/licenses/Three-LICENSE.txt');
await writeFile('public/licenses/assets.json', JSON.stringify(manifest, null, 2));
console.log(manifest.map((x) => `${x.path} ${x.bytes} bytes SHA256 ${x.sha256}`).join('\n'));
