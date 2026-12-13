// Official pinned Electron artifact only. No binary is executed before SHA256 verification.
import fs from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { createHash } from 'node:crypto';
import extract from '@electron-internal/extract-zip';
const pkg = JSON.parse(await fs.readFile('node_modules/electron/package.json', 'utf8'));
const filename = `electron-v${pkg.version}-win32-x64.zip`;
const url = `https://github.com/electron/electron/releases/download/v${pkg.version}/${filename}`;
const expected = JSON.parse(await fs.readFile('node_modules/electron/checksums.json', 'utf8'))[
  filename
];
if (!expected) throw Error('No pinned official checksum');
const zip = path.resolve('.tools', filename);
async function digest(file) {
  const hash = createHash('sha256');
  for await (const data of createReadStream(file)) hash.update(data);
  return hash.digest('hex');
}
async function install(file) {
  const actual = await digest(file);
  if (actual !== expected) throw Error('Electron SHA256 mismatch; extraction refused');
  if (file !== zip) await fs.copyFile(file, zip);
  await fs.writeFile(
    'Documentation/desktop-electron-download.json',
    JSON.stringify(
      {
        source: url,
        sha256: actual,
        bytes: (await fs.stat(file)).size,
        verifiedAgainst: 'Pinned electron npm checksums.json',
      },
      null,
      2,
    ),
  );
  await extract(zip, { dir: path.resolve('node_modules/electron/dist') });
  await fs.writeFile('node_modules/electron/path.txt', 'electron.exe');
  console.log('PASS: official Electron runtime SHA256 verified and extracted locally');
}
if (
  await fs.access(zip).then(
    () => true,
    () => false,
  )
) {
  if ((await digest(zip)) === expected) {
    await install(zip);
    process.exit(0);
  }
}
const parts = path.resolve('.tools', `electron-${pkg.version}-parts`);
await fs.mkdir(parts, { recursive: true });
const run = (exe, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let error = '';
    child.stderr.on('data', (d) => (error += d));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(Error(`${exe} exited ${code}: ${error.slice(-500)}`)),
    );
  });
const headers = path.join(parts, 'headers'),
  probe = path.join(parts, 'probe');
await run('curl.exe', [
  '--location',
  '--fail',
  '--silent',
  '--show-error',
  '--max-time',
  '30',
  '--range',
  '0-0',
  '--max-filesize',
  '1000',
  '--dump-header',
  headers,
  '--output',
  probe,
  url,
]);
const range = [
  ...(await fs.readFile(headers, 'utf8')).matchAll(/content-range: bytes 0-0\/(\d+)/gi),
].at(-1);
if (!range || (await fs.stat(probe)).size !== 1) throw Error('Server did not honor byte ranges');
const total = Number(range[1]);
const seed = path.join(parts, 'seed');
let seedSize = 0;
const old = await fs.stat(zip).catch(() => null);
if (old?.size && old.size < total) {
  await fs.copyFile(zip, seed);
  seedSize = old.size;
}
const chunks = [...(seedSize ? [{ file: seed, size: seedSize }] : [])];
const block = Math.ceil((total - seedSize) / 8),
  jobs = [];
for (let start = seedSize, index = 0; start < total; start += block, index++) {
  const end = Math.min(total - 1, start + block - 1),
    file = path.join(parts, `part-${seedSize}-${index}`);
  chunks.push({ file, size: end - start + 1 });
  jobs.push(async () => {
    const existing = (await fs.stat(file).catch(() => null))?.size ?? 0;
    if (existing > end - start + 1) throw Error('Invalid cached range size');
    if (existing !== end - start + 1) {
      const next = `${file}.next`;
      try {
        await run('curl.exe', [
          '--location',
          '--fail',
          '--silent',
          '--show-error',
          '--connect-timeout',
          '15',
          '--max-time',
          '600',
          '--range',
          `${start + existing}-${end}`,
          '--output',
          next,
          url,
        ]);
      } finally {
        const added = (await fs.stat(next).catch(() => null))?.size ?? 0;
        if (added > end - start + 1 - existing)
          throw Error('Server ignored range; refusing cache append');
        if (added) await pipeline(createReadStream(next), createWriteStream(file, { flags: 'a' }));
        await fs.unlink(next).catch(() => {});
      }
    }
    if ((await fs.stat(file)).size !== end - start + 1) throw Error('Incomplete range download');
    console.log(`Electron verified-size download part ${index + 1}/8 complete`);
  });
}
await Promise.all(jobs.map((job) => job()));
const assembled = path.join(parts, 'assembled.zip');
await fs.writeFile(assembled, new Uint8Array());
for (const chunk of chunks)
  await pipeline(createReadStream(chunk.file), createWriteStream(assembled, { flags: 'a' }));
await install(assembled);
