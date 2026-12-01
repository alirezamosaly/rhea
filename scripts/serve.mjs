import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('dist');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' };
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/' && (url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname === '/index')) {
      let destination = url.pathname.replace(/\/$/, '').replace(/\.html$/, '');
      if (destination === '/index') destination = '/';
      res.writeHead(301, { Location: destination + url.search }).end(); return;
    }
    const path = resolve(root, '.'+decodeURIComponent(url.pathname));
    if (path !== root && !path.startsWith(root+sep)) { res.writeHead(403).end(); return; }
    let file = path;
    if (!extname(file)) file = url.pathname === '/' ? resolve(file, 'index.html') : file+'.html';
    if (!(await stat(file)).isFile()) throw new Error('not a file');
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end('Not found'); }
}).listen(4173, '127.0.0.1', () => console.log('RHEA: http://127.0.0.1:4173'));
