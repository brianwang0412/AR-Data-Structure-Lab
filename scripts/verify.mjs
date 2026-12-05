import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
const cli = process.env.npm_execpath || '.tools/npm-new/package/bin/npm-cli.js';
const results = [];
for (const name of ['typecheck', 'test', 'build', 'test:e2e']) {
  const start = Date.now();
  const result = spawnSync(process.execPath, [cli, 'run', name], {
    encoding: 'utf8',
    env: process.env,
    maxBuffer: 20_000_000,
  });
  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');
  results.push({
    command: `npm run ${name}`,
    exitCode: result.status,
    elapsedMs: Date.now() - start,
    stdout: result.stdout,
    stderr: result.stderr,
  });
  await writeFile(
    'Documentation/checks.json',
    JSON.stringify(
      { timestampUtc: new Date().toISOString(), node: process.version, results },
      null,
      2,
    ),
  );
  if (result.status !== 0) {
    process.exitCode = 1;
    break;
  }
}
