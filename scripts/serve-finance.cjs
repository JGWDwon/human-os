const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const packaged = path.join(root, 'preview-web');
const dist = fs.existsSync(packaged) ? packaged : path.join(root, '.preview-finance');
const port = Number(process.env.HUMANOS_PREVIEW_PORT || 42924);
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'application/javascript; charset=utf-8', '.svg':'image/svg+xml',
  '.png':'image/png', '.mp3':'audio/mpeg', '.webmanifest':'application/manifest+json',
};
if (!fs.existsSync(path.join(dist,'index.html'))) {
  console.error('Missing local preview build. See docs/finance-review-preview.md.');
  process.exitCode = 1;
} else {
  const server = http.createServer((request,response) => {
    if (!['GET','HEAD'].includes(request.method)) return response.writeHead(405).end();
    let name;
    try { name = new URL(request.url,'http://127.0.0.1').pathname.slice(1) || 'index.html'; }
    catch { return response.writeHead(400).end(); }
    if (!/^(?:assets\/)?[a-z0-9_-]+\.[a-z0-9]+$/i.test(name)) return response.writeHead(404).end();
    const file = path.join(dist,name);
    fs.readFile(file,(error, bytes) => {
      if (error) return response.writeHead(404).end();
      response.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream',
        'Content-Length':bytes.length,'Cache-Control':'no-cache'});
      response.end(request.method === 'HEAD' ? undefined : bytes);
    });
  });
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(port,'127.0.0.1',() => console.log('http://127.0.0.1:' + port + '/'));
}
