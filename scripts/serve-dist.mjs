import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve('dist'),
  prefix = '/ar-lab/';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.json': 'application/json',
};
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let name = decodeURIComponent(url.pathname);
      if (name.startsWith(prefix)) name = name.slice(prefix.length);
      else name = name.slice(1);
      const target = path.resolve(root, name || 'index.html');
      if (!target.startsWith(root + path.sep) && target !== root) throw Error('path');
      const file = (await stat(target)).isDirectory() ? path.join(target, 'index.html') : target;
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch {
      res.statusCode = 404;
      res.end('Not found');
    }
  })
  .listen(4173, '127.0.0.1', () => console.log('Static preview: http://127.0.0.1:4173/ar-lab/'));
