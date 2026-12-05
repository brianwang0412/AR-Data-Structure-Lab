import { readFile } from 'node:fs/promises';
const source = await readFile('public/opencv/opencv.js', 'utf8');
for (const term of ['Module["then"]', 'Module.then', 'return cv', 'onRuntimeInitialized']) {
  const i = source.indexOf(term);
  console.log(term, i, source.slice(Math.max(0, i - 80), i + 650));
}
