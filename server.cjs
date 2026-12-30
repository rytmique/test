// Роздає новий сайт із папки site/ на «/» і старий макет на «/maket». Нічого не приймає і не зберігає.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const load = f => ({ type: TYPES[path.extname(f)] + '; charset=utf-8', body: fs.readFileSync(path.join(__dirname, f)) });
// Файли читаються один раз під час запуску, тому дістати щось поза цим списком не можна.
const pages = new Map([['/', load('site/index.html')], ['/maket', load('index.html')]]);
for (const f of ['style.css', 'content.js', 'art.js', 'app.js']) pages.set('/' + f, load('site/' + f));

http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  const page = pages.get(req.url.split('?')[0]);
  if (!page) return res.writeHead(302, { Location: '/' }).end();
  res.writeHead(200, {
    'Content-Type': page.type, 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex',
    'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  });
  res.end(req.method === 'HEAD' ? undefined : page.body);
}).listen(process.env.PORT || 3000, () => console.log('ok'));
