// Static file server for local play: node tools/serve.js [port]
// Browsers refuse to load ES modules from file:// URLs.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
};
const port = Number(process.argv[2] ?? 8080);

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    // Normalising an absolute path drops any leading "..", keeping requests inside ROOT.
    const path = normalize(decodeURIComponent(pathname));
    const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/`));
