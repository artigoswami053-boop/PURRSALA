// Tiny static server for the PURRSALA store.  Run:  node server.js   (or npm start)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const ROOT = __dirname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

// Same handler Vercel runs. Needs `npm install` and ANTHROPIC_API_KEY; without them
// it answers 503 and the chat widget uses its built-in offline answers.
let chatHandler;
async function chat(req, res) {
  try {
    chatHandler = chatHandler || (await import('./api/chat.mjs')).default;
    await chatHandler(req, res);
  } catch (e) {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Assistant is not configured' }));
  }
}

const server = http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname === '/api/chat') return chat(req, res);
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT) || path.basename(file) === 'server.js') { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) {
      if (!path.extname(rel)) return fs.readFile(file + '.html', (e2, d2) => send(e2, d2, '.html'));
      return send(err);
    }
    send(null, data, path.extname(file).toLowerCase());
  });
  function send(err, data, ext) {
    if (err) {
      res.writeHead(404, { 'Content-Type': TYPES['.html'] });
      return res.end(fs.existsSync(path.join(ROOT, '404.html')) ? fs.readFileSync(path.join(ROOT, '404.html')) : 'Not found');
    }
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  }
});

function listen(port, tries = 10) {
  server.once('error', (e) => {
    if (e.code === 'EADDRINUSE' && tries > 0) return listen(port + 1, tries - 1);
    throw e;
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log(`\n  PURRSALA store running at ${url}\n  Press Ctrl+C to stop.\n`);
    if (!process.argv.includes('--no-open')) {
      const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
      exec(cmd, () => {});
    }
  });
}
listen(Number(process.env.PORT) || 3000);
