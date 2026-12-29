// Роздає одну сторінку макета. Нічого не приймає і не зберігає.
const http = require('node:http');
const page = require('node:fs').readFileSync(require('node:path').join(__dirname, 'index.html'));
http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  if (req.url.split('?')[0] !== '/') return res.writeHead(302, { Location: '/' }).end();
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex',
    'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  });
  res.end(req.method === 'HEAD' ? undefined : page);
}).listen(process.env.PORT || 3000, () => console.log('ok'));
