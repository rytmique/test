// Запит на знайомство: роздає сторінку й зберігає запити. Без залежностей, Node 22+.
// PORT      порт, типово 3000
// DATA_DIR  папка для запитів, типово ./data. На хостингу це має бути постійний диск, інакше запити зникнуть після оновлення.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DAY = 864e5, KEEP = 30 * DAY;            // скільки живе запит після останньої зміни або після зустрічі
const MAX_BODY = 8192, MAX_FILES = 20000;      // захист диска
const PER_HOUR = 10;                           // нових запитів з однієї адреси за годину
const WAYS = ['Email', 'Telegram', 'WhatsApp', 'Viber', 'SMS', 'Дзвінок'];
const OPTIONS = [4, 4, 4, 3];                  // скільки варіантів у кожному питанні, порядок як у QS в app.js

class Fail extends Error { constructor(code, error) { super(error); this.code = code; } }

/* ---------- сховище: один запит = один файл ---------- */
const file = id => path.join(DIR, id + '.json');
const expires = r => Math.max(r.changed, r.when || 0) + KEEP;
let count = 0;

function save(id, r) {
  r.changed = Date.now();
  fs.writeFileSync(file(id) + '.tmp', JSON.stringify(r), { mode: 0o600 });
  fs.renameSync(file(id) + '.tmp', file(id));  // або старий файл, або новий, половини не буває
}
function drop(id) { fs.rmSync(file(id), { force: true }); count--; }
function find({ id, key }) {
  if (!/^[0-9a-f]{24}$/.test(id) || !/^[\w-]{24}$/.test(key)) throw new Fail(404, 'gone');
  let r;
  try { r = JSON.parse(fs.readFileSync(file(id), 'utf8')); } catch (e) { if (e.code === 'ENOENT') throw new Fail(404, 'gone'); throw e; }
  const same = k => crypto.timingSafeEqual(Buffer.from(k), Buffer.from(key));
  const role = same(r.own) ? 'm' : same(r.her) ? 'v' : null;
  if (!role || expires(r) < Date.now()) throw new Fail(404, 'gone');
  return { r, role };
}
function sweep() {
  const names = fs.readdirSync(DIR).filter(n => n.endsWith('.json')); count = names.length;
  for (const n of names) try { if (expires(JSON.parse(fs.readFileSync(path.join(DIR, n), 'utf8'))) < Date.now()) drop(n.slice(0, -5)); } catch (e) { console.error('не читається', n, e.message); }
  for (const [ip, h] of hits) if (h.till < Date.now()) hits.delete(ip);
}

/* ---------- перевірка введеного ---------- */
function text(v, name, max, min = 1) {
  if (typeof v !== 'string') v = '';
  // керівні символи й перевертання напрямку тексту: ними підробляють вигляд імен і посилань
  v = v.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  if (v.length < min || v.length > max) throw new Fail(400, name);
  return v;
}
function int(v, name, min, max) { if (!Number.isInteger(v) || v < min || v > max) throw new Fail(400, name); return v; }
function contact(way, to) {
  const phone = /^[+\d][\d\s()-]*$/.test(to) && to.replace(/\D/g, '').length >= 7 && to.replace(/\D/g, '').length <= 15;
  const ok = way === 'Email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) : way === 'Telegram' ? phone || /^@?[a-z]\w{3,31}$/i.test(to) : phone;
  if (!ok) throw new Fail(400, 'to');
  return to;
}

/* ---------- що кому видно ---------- */
function show(r, role) {
  const all = { role, name: r.name, nick: r.nick, age: r.age, herName: r.herName, msg: r.msg, ans: r.ans, state: r.state, at: r.at, when: r.when, place: r.place, reply: r.reply, expires: expires(r) };
  if (role === 'm') return { ...all, way: r.way, to: r.to, her: r.her };
  return r.state === 'yes' ? { ...all, way: r.way, to: r.to } : all; // його контакт вона бачить лише після згоди
}

const hits = new Map();
const API = {
  create(b, ip) {
    const r = {
      name: text(b.name, 'name', 40), nick: text(b.nick, 'nick', 40, 0), age: int(b.age, 'age', 18, 120),
      herName: text(b.herName, 'herName', 40), msg: text(b.msg, 'msg', 600),
      way: WAYS.includes(b.way) ? b.way : (() => { throw new Fail(400, 'way'); })(), to: contact(b.way, text(b.to, 'to', 100)),
      ans: OPTIONS.map((n, i) => int(b.ans?.[i], 'ans', 0, n - 1)),
      state: 'sent', at: { sent: Date.now() },
      own: crypto.randomBytes(18).toString('base64url'), her: crypto.randomBytes(18).toString('base64url'),
    };
    let h = hits.get(ip); if (!h || h.till < Date.now()) hits.set(ip, h = { n: 0, till: Date.now() + 36e5 });
    if (++h.n > PER_HOUR) throw new Fail(429, 'often');
    if (count >= MAX_FILES) throw new Fail(503, 'full');
    const id = crypto.randomBytes(12).toString('hex');
    save(id, r); count++;
    return { id, key: r.own };
  },
  view(b) {
    const { r, role } = find(b);
    if (role === 'v' && r.state === 'sent') { r.state = 'seen'; r.at.seen = Date.now(); save(b.id, r); }
    return show(r, role);
  },
  answer(b) {
    const { r, role } = find(b);
    if (role !== 'v') throw new Fail(403, 'role');
    if (r.state === 'no' || (b.yes === true && r.state === 'yes')) throw new Fail(409, 'done');
    if (b.yes === true) {
      if (b.adult !== true) throw new Fail(400, 'adult');
      const now = Date.now();
      Object.assign(r, { when: int(b.when, 'when', now, now + 365 * DAY), place: text(b.place, 'place', 120), reply: text(b.reply, 'reply', 100, 0), state: 'yes' });
      r.at.yes = now;
    } else if (b.yes === false) { // відмова: лишаємо тільки імена й сам факт, решту стираємо
      const { name, herName, own, her, at } = r;
      for (const k of Object.keys(r)) delete r[k];
      Object.assign(r, { name, herName, own, her, nick: '', state: 'no', at: { ...at, no: Date.now() } });
    } else throw new Fail(400, 'yes');
    save(b.id, r);
    return show(r, role);
  },
  delete(b) { find(b); drop(b.id); return {}; },
};

/* ---------- сервер ---------- */
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const pages = new Map([['/', 'index.html'], ['/style.css', 'style.css'], ['/app.js', 'app.js'], ['/icon.svg', 'icon.svg']]
  .map(([url, f]) => [url, { type: TYPES[path.extname(f)] + '; charset=utf-8', body: fs.readFileSync(path.join(__dirname, f)) }]));
const SAFE = {
  'X-Robots-Tag': 'noindex', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
// Хостинг дописує справжню адресу відвідувача останньою, тож беремо саме її: попередні можна підробити.
const address = req => (req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress;

async function body(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new Fail(415, 'type');
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > MAX_BODY) throw new Fail(413, 'size'); parts.push(c); }
  let b; try { b = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new Fail(400, 'json'); }
  if (!b || typeof b !== 'object') throw new Fail(400, 'json');
  return b;
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url.startsWith('/api/')) {
    let code = 200, out;
    try {
      const act = Object.hasOwn(API, url.slice(5)) && API[url.slice(5)];
      if (!act) throw new Fail(404, 'url');
      if (req.method !== 'POST') throw new Fail(405, 'method');
      out = act(await body(req), address(req));
    } catch (e) {
      code = e instanceof Fail ? e.code : 500; out = { error: e instanceof Fail ? e.message : 'server' };
      if (code === 500) console.error(e);
    }
    if (res.destroyed) return;
    return res.writeHead(code, { ...SAFE, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(code === 413 && { Connection: 'close' }) }).end(JSON.stringify(out));
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  const page = pages.get(url);
  if (!page) return res.writeHead(302, { Location: '/' }).end();
  res.writeHead(200, { ...SAFE, 'Content-Type': page.type, 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : page.body);
});

try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, '.ok'), ''); } catch (e) {
  console.error(`Не можу писати в ${DIR}: ${e.message}. Перевірте DATA_DIR і права на диск.`); process.exit(1);
}
sweep(); setInterval(sweep, DAY / 4).unref();
process.on('SIGTERM', () => process.exit(0)); // без цього контейнер зупиняється лише примусово
server.listen(process.env.PORT || 3000, () => console.log('ok', server.address().port));
