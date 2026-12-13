import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { listPackage, extractFile, statFile } from '@electron/asar';
import { getCurrentFuseWire, FuseV1Options } from '@electron/fuses';
const base = path.resolve('release/win-unpacked');
const archive = path.join(base, 'resources/app.asar');
const exe = path.join(base, 'AR Data Structure Lab.exe');
const setup = path.resolve('release/AR-Data-Structure-Lab-1.0.0-test.1-Setup.exe');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const files = listPackage(archive, {}).map((f) => f.replaceAll('\\', '/').replace(/^\//, ''));
assert(
  !files.some((f) =>
    /(^|\/)(node_modules|test-support|\.tools|\.git|tests)(\/|$)|\.map$|(^|\/)\.env/.test(f),
  ),
  'Development files leaked into ASAR',
);
const manifest = JSON.parse(extractFile(archive, 'web-manifest.json').toString());
for (const [file, expected] of Object.entries(manifest))
  assert.equal(
    hash(extractFile(archive, path.join('web', file))),
    expected,
    `Resource hash mismatch: ${file}`,
  );
for (const file of files.filter((f) => f.startsWith('web/'))) {
  if (!statFile(archive, path.normalize(file)).files)
    assert(Object.hasOwn(manifest, file.slice(4)), `Unlisted web resource: ${file}`);
}
for (const file of ['main.cjs', 'security.js', 'preload.cjs', 'monitor-preload.cjs'])
  assert.equal(
    hash(extractFile(archive, file)),
    hash(await fs.readFile(path.join('desktop-dist', file))),
  );
assert.equal(JSON.parse(extractFile(archive, 'package.json').toString()).dependencies, undefined);
assert.equal(
  await fs.access(path.join(base, 'resources/default_app.asar')).then(
    () => true,
    () => false,
  ),
  false,
);
const fuses = await getCurrentFuseWire(exe);
const expectedFuses = {
  RunAsNode: 48,
  EnableNodeOptionsEnvironmentVariable: 48,
  EnableNodeCliInspectArguments: 48,
  EnableEmbeddedAsarIntegrityValidation: 49,
  OnlyLoadAppFromAsar: 49,
  GrantFileProtocolExtraPrivileges: 48,
};
for (const [name, value] of Object.entries(expectedFuses))
  assert.equal(fuses[FuseV1Options[name]], value, name);
const main = await fs.readFile('src/ar/main.ts', 'utf8');
const start = main.indexOf('        const current = renderer.world(p.palm.x, p.palm.y);');
const end = main.indexOf('    } else if (!captured && !resize)', start);
assert(start >= 0 && end > start);
const fistSha256 = hash(Buffer.from(main.slice(start, end)));
assert.equal(fistSha256, '9b54b13dc9c6dfe3d829fecf391b8402736a33a0c3d245129e6f74216ef8f3d5');
const artifacts = [];
for (const file of [setup, exe, archive]) {
  const bytes = await fs.readFile(file);
  assert(bytes.length > 1_000_000, 'Incomplete output artifact');
  if (file.endsWith('.exe')) assert.equal(bytes.subarray(0, 2).toString(), 'MZ');
  artifacts.push({
    file: path.relative(path.resolve('release'), file).replaceAll('\\', '/'),
    bytes: bytes.length,
    sha256: hash(bytes),
  });
}
await fs.writeFile(
  'release/SHA256SUMS.txt',
  artifacts.map((a) => `${a.sha256}  ${a.file}`).join('\n') + '\n',
);
await fs.writeFile(
  'Documentation/desktop-package-audit.json',
  JSON.stringify(
    {
      timestampUtc: new Date().toISOString(),
      status: 'PASS',
      artifacts,
      webResourceCount: Object.keys(manifest).length,
      expectedFuses,
      developmentFilesAbsent: true,
      packagedCodeMatchesCompiled: true,
      allWebHashesMatch: true,
      fistSha256,
      files,
    },
    null,
    2,
  ),
);
console.log(
  `PASS: ASAR contents, ${Object.keys(manifest).length} resource hashes, hardened fuses, unchanged fist kernel; SHA256SUMS.txt written`,
);
