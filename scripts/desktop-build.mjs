import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const project = process.cwd();
const stage = path.resolve(project, '.tools/desktop-app');
const marker = path.join(stage, '.arlab-staging');
const npmCli =
  process.env.npm_execpath ??
  (await fs.access('.tools/npm-new/package/bin/npm-cli.js').then(
    () => path.resolve('.tools/npm-new/package/bin/npm-cli.js'),
    () => path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
  ));
await fs.access(npmCli).catch(() => {
  throw Error('Run this script through npm run desktop:setup so npm_execpath is available');
});
const npm = (args) => {
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    stdio: 'inherit',
  });
  if (result.status !== 0) throw Error(`Build step failed: ${args.join(' ')}`);
};
if (!process.argv.includes('--reuse-web-build')) npm(['run', 'build']);
npm(['run', 'desktop:compile']);
if (stage !== path.join(project, '.tools', 'desktop-app')) throw Error('Unsafe staging path');
await fs.mkdir(stage, { recursive: true });
if ((await fs.readdir(stage)).length) {
  if ((await fs.readFile(marker, 'utf8').catch(() => '')) !== 'ARLAB desktop staging')
    throw Error('Refusing to replace an unknown staging folder');
  // Exact generated target checked above; never clean any parent/workspace directory.
  await fs.rm(stage, { recursive: true });
  await fs.mkdir(stage, { recursive: true });
}
await fs.writeFile(marker, 'ARLAB desktop staging');
for (const file of ['main.cjs', 'security.js', 'preload.cjs', 'monitor-preload.cjs'])
  await fs.copyFile(path.join('desktop-dist', file), path.join(stage, file));
const manifest = {};
async function copy(dir, relative = '') {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink())
      throw Error('Symbolic links are not permitted in packaged resources');
    const rel = relative ? `${relative}/${entry.name}` : entry.name;
    if (rel.split('/').includes('test-support') || rel.endsWith('.map')) continue;
    if (entry.isDirectory()) await copy(path.join(dir, entry.name), rel);
    else {
      const bytes = await fs.readFile(path.join(dir, entry.name));
      const target = path.join(stage, 'web', rel);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, bytes);
      manifest[rel] = createHash('sha256').update(bytes).digest('hex');
    }
  }
}
await copy(path.resolve('dist'));
await fs.writeFile(path.join(stage, 'web-manifest.json'), JSON.stringify(manifest, null, 2));
await fs.writeFile(
  path.join(stage, 'package.json'),
  JSON.stringify(
    {
      name: 'ar-data-structure-lab-desktop-test',
      productName: 'AR Data Structure Lab',
      version: '1.0.0-test.1',
      private: true,
      main: 'main.cjs',
      description: 'Local AR data structure teaching lab — unsigned test build',
    },
    null,
    2,
  ),
);
const env = {
  ...process.env,
  CSC_IDENTITY_AUTO_DISCOVERY: 'false',
  ELECTRON_CACHE: path.resolve('.tools/electron-cache'),
  ELECTRON_BUILDER_CACHE: path.resolve('.tools/builder-cache'),
};
delete env.ELECTRON_RUN_AS_NODE;
const args = [
  'node_modules/electron-builder/out/cli/cli.js',
  '--config',
  'electron-builder.cjs',
  '--win',
  '--x64',
  '--publish',
  'never',
];
if (process.argv.includes('--dir')) args.push('--dir');
const result = spawnSync(process.execPath, args, { stdio: 'inherit', env });
if (result.status !== 0) process.exitCode = result.status ?? 1;
