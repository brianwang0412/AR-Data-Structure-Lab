import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const assets = JSON.parse(await readFile('public/licenses/assets.json', 'utf8'));
for (const a of assets) {
  for (const root of ['public/', 'dist/']) {
    const file = a.path.replace('public/', root);
    const data = await readFile(file);
    if (createHash('sha256').update(data).digest('hex') !== a.sha256)
      throw Error(`hash mismatch ${file}`);
  }
}
console.log(`PASS: ${assets.length} assets, source and dist SHA256 identical`);
