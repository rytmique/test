// Запит на знайомство: сторінка, адмінка й сховище. Без залежностей, Node 22+.
// PORT            порт, типово 3000
// DATA_DIR        папка для даних, типово ./data. На хостингу це має бути постійний диск, інакше все зникне після оновлення.
// ADMIN_PASSWORD  пароль адмінки (/admin), від 10 знаків. Без нього адмінка вимкнена.
// RUN_AS          користувач, від якого працювати, якщо запущено від root (у контейнері node)
// На Railway диск знаходиться сам: досить додати Volume до сервісу.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { Core, Fail, DAY } = require('./public/core.js');

const RAILWAY = !!process.env.RAILWAY_ENVIRONMENT_ID || !!process.env.RAILWAY_PROJECT_ID, VOLUME = process.env.RAILWAY_VOLUME_MOUNT_PATH;
const DIR = VOLUME || process.env.DATA_DIR || path.join(__dirname, 'data'), PASS = process.env.ADMIN_PASSWORD || '';
const HOUR = 36e5;
// Що можна завантажити: розширення, найбільший розмір, перевірка перших байтів. SVG немає навмисно: у ньому може ховатися код.
const at4 = (b, i, t) => b.toString('latin1', i, i + t.length) === t;
const UPLOAD = {
  'image/png': ['png', 5e6, b => b.readUInt32BE(0) === 0x89504e47], 'image/jpeg': ['jpg', 5e6, b => b[0] === 0xff && b[1] === 0xd8], 'image/webp': ['webp', 5e6, b => at4(b, 0, 'RIFF') && at4(b, 8, 'WEBP')],
  'audio/mpeg': ['mp3', 15e6, b => at4(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)], 'audio/mp4': ['m4a', 15e6, b => at4(b, 4, 'ftyp')], 'audio/x-m4a': ['m4a', 15e6, b => at4(b, 4, 'ftyp')], 'audio/ogg': ['ogg', 15e6, b => at4(b, 0, 'OggS')],
  'video/mp4': ['mp4', 80e6, b => at4(b, 4, 'ftyp')], 'video/webm': ['webm', 80e6, b => b.readUInt32BE(0) === 0x1a45dfa3],
};

/* ---------- сховище: один запис = один файл ---------- */
const at = (kind, id = '') => path.join(DIR, kind, id && id + '.json');
const store = {
  get(kind, id) { if (!/^[\w-]{1,64}$/.test(id)) return null; try { return JSON.parse(fs.readFileSync(at(kind, id), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } },
  put(kind, id, o) { fs.writeFileSync(at(kind, id) + '.tmp', JSON.stringify(o), { mode: 0o600 }); fs.renameSync(at(kind, id) + '.tmp', at(kind, id)); }, // або старий файл, або новий, половини не буває
  del(kind, id) { fs.rmSync(at(kind, id), { force: true }); },
  list(kind) { return fs.readdirSync(at(kind)).filter(n => n.endsWith('.json')).map(n => n.slice(0, -5)); },
};
const KINDS = ['req', 'ver', 'sc', 'cfg', 'img', 'spin'];
// Диск хостингу належить root. Тож стартуємо від root, віддаємо папку звичайному користувачу й далі працюємо вже від нього.
if (process.env.RUN_AS && process.getuid?.() === 0) {
  const id = f => +require('node:child_process').execFileSync('id', [f, process.env.RUN_AS]).toString(), uid = id('-u'), gid = id('-g'), own = f => { if (fs.lstatSync(f).uid !== uid) fs.lchownSync(f, uid, gid); };
  fs.mkdirSync(DIR, { recursive: true }); own(DIR); if (fs.existsSync(path.join(DIR, '.ok'))) own(path.join(DIR, '.ok'));
  for (const k of KINDS) if (fs.existsSync(path.join(DIR, k))) { own(path.join(DIR, k)); for (const f of fs.readdirSync(path.join(DIR, k))) own(path.join(DIR, k, f)); }
  process.initgroups(process.env.RUN_AS, gid); process.setgid(gid); process.setuid(uid);
}
try { for (const k of KINDS) fs.mkdirSync(path.join(DIR, k), { recursive: true }); fs.writeFileSync(path.join(DIR, '.ok'), ''); } catch (e) {
  console.error(`Не можу писати в ${DIR}: ${e.message}. Перевірте DATA_DIR і права на диск.`); process.exit(1);
}
const core = Core(store);

/* ---------- обмеження частоти ---------- */
const hits = new Map();
function limit(what, ip, max, span) { const k = what + ip; let h = hits.get(k); if (!h || h.till < Date.now()) hits.set(k, h = { n: 0, till: Date.now() + span }); if (++h.n > max) throw new Fail(429, 'often'); }
// Railway дає адресу відвідувача в X-Real-IP. Інші хостинги дописують її останньою в X-Forwarded-For, а попередні можна підробити.
const address = req => (RAILWAY && req.headers['x-real-ip']) || (req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress;

/* ---------- вхід в адмінку ---------- */
const sessions = new Map(), sha = s => crypto.createHash('sha256').update(String(s)).digest();
const token = req => /(?:^|;\s*)admin=([\w-]{43})/.exec(req.headers.cookie || '')?.[1];
const cookie = (req, v, age) => `admin=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${(req.headers['x-forwarded-proto'] || '').startsWith('https') ? '; Secure' : ''}`;
function guard(req) { if (!(sessions.get(token(req)) > Date.now())) throw new Fail(401, 'login'); }

async function read(req, max) {
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > max) throw new Fail(413, 'size'); parts.push(c); }
  return Buffer.concat(parts);
}
async function json(req, max) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new Fail(415, 'type'); // заразом захищає від запитів із чужих сайтів
  let b; try { b = JSON.parse((await read(req, max)).toString('utf8')); } catch (e) { if (e instanceof Fail) throw e; throw new Fail(400, 'json'); }
  if (!b || typeof b !== 'object') throw new Fail(400, 'json');
  return b;
}

// Файл пишемо на диск частинами, щоб відео не займало пам'ять, а назву беремо з його вмісту.
async function upload(req) {
  const kind = UPLOAD[req.headers['content-type']]; if (!kind) throw new Fail(415, 'type'); if (+req.headers['content-length'] > kind[1]) throw new Fail(413, 'size');
  const tmp = path.join(DIR, 'img', crypto.randomBytes(8).toString('hex') + '.part'), out = fs.createWriteStream(tmp), hash = crypto.createHash('sha256'); let size = 0, head = Buffer.alloc(0);
  try {
    const failed = new Promise((_, no) => out.once('error', no)); failed.catch(() => {});
    for await (const c of req) { if ((size += c.length) > kind[1]) throw new Fail(413, 'size'); if (head.length < 16) { head = Buffer.concat([head, c.subarray(0, 16)]); if (head.length >= 16 && !kind[2](head)) throw new Fail(400, 'type'); } hash.update(c); if (!out.write(c)) await Promise.race([new Promise(ok => out.once('drain', ok)), failed]); }
    if (head.length < 16) throw new Fail(400, 'type'); await Promise.race([new Promise(ok => out.end(ok)), failed]);
    const name = hash.digest('hex').slice(0, 32) + '.' + kind[0]; fs.renameSync(tmp, path.join(DIR, 'img', name)); return { url: '/img/' + name };
  } catch (e) { if (!out.closed) await new Promise(ok => { out.once('close', ok); out.destroy(); }); fs.rmSync(tmp, { force: true }); // спершу дочекатися закриття, інакше файл з'явиться вже після видалення
    throw e.code === 'ENOSPC' ? new Fail(507, 'space') : e; }
}

async function api(name, req, res) {
  const ip = address(req);
  if (name.startsWith('admin/')) {
    const act = name.slice(6);
    if (PASS.length < 10) throw new Fail(503, 'noadmin');
    if (act === 'login') {
      limit('login', ip, 10, HOUR / 4); limit('login', '*', 200, HOUR);
      const { password } = await json(req, 2048); if (!crypto.timingSafeEqual(sha(password), sha(PASS))) throw new Fail(403, 'password');
      const t = crypto.randomBytes(32).toString('base64url'); sessions.set(t, Date.now() + 12 * HOUR); res.setHeader('Set-Cookie', cookie(req, t, 43200)); return {};
    }
    guard(req);
    if (act === 'logout') { sessions.delete(token(req)); res.setHeader('Set-Cookie', cookie(req, '', 0)); return {}; }
    if (act === 'file') return upload(req);
    if (!Object.hasOwn(core.admin, act)) throw new Fail(404, 'url');
    const out = core.admin[act](await json(req, 15e5)); return act === 'list' ? { ...out, temporary: RAILWAY && !VOLUME } : out;
  }
  if (!Object.hasOwn(core.pub, name)) throw new Fail(404, 'url');
  const b = await json(req, 32768);
  if (name === 'check') limit('check', ip, 120, HOUR); if (name === 'spin') limit('spin', ip, 40, HOUR);
  const out = core.pub[name](b); if (name === 'create') try { limit('create', ip, 10, HOUR); } catch (e) { core.pub.delete(out); throw e; } // рахуємо лише справжні запити, не помилки у формі
  return out;
}

/* ---------- сторінки ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const pages = new Map(fs.readdirSync(path.join(__dirname, 'public')).filter(f => TYPES[path.extname(f)]).map(f => ['/' + f, { type: TYPES[path.extname(f)], body: fs.readFileSync(path.join(__dirname, 'public', f)) }]));
for (const f of fs.readdirSync(path.join(__dirname, 'public/fonts'))) if (f.endsWith('.woff2')) pages.set('/fonts/' + f, { type: TYPES['.woff2'], body: fs.readFileSync(path.join(__dirname, 'public/fonts', f)), cache: 'public, max-age=2592000' });
const HTML = pages.get('/index.html').body.toString('utf8'); pages.set('/admin', pages.get('/admin.html')); pages.delete('/index.html'); pages.delete('/admin.html');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const SAFE = {
  'X-Robots-Tag': 'noindex', 'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; font-src 'self'; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
};
function page(url, host = '') {
  if (pages.has(url)) return pages.get(url);
  const s = /^\/(?:s\/([a-z0-9-]{1,40}))?$/.exec(url);
  if (s) { // назва, опис і картинка потрібні месенджерам, значок вкладці
    const d = core.page(s[1]), v = { title: d ? d.title : 'Сторінку не знайдено', desc: d?.desc || '', lang: d?.lang || 'uk', icon: d?.icon || '/icon.svg' };
    const cover = d?.cover && /^[\w.:-]+$/.test(host) ? `<meta property="og:image" content="https://${host}${esc(d.cover)}">\n<meta name="twitter:card" content="summary_large_image">` : '';
    return { code: d ? 200 : 404, type: TYPES['.html'], body: HTML.replace(/%(title|desc|lang|icon)%/g, (_, k) => esc(v[k])).replace('%cover%', () => cover) };
  }
}

// Фото, музика й відео з диска. Частинами (Range), інакше Safari відео не грає.
function media(req, res, name) {
  const full = path.join(DIR, 'img', name); let size; try { size = fs.statSync(full).size; } catch { return false; }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let from = 0, to = size - 1, code = 200;
  if (m && (m[1] || m[2])) { code = 206; if (m[1]) { from = +m[1]; if (m[2]) to = Math.min(to, +m[2]); } else from = Math.max(0, size - +m[2]); if (from > to) return res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(), true; }
  res.writeHead(code, { ...SAFE, 'Content-Type': TYPES[path.extname(name)], 'Content-Length': to - from + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable', ...(code === 206 && { 'Content-Range': `bytes ${from}-${to}/${size}` }) });
  if (req.method === 'HEAD') return res.end(), true;
  const f = fs.createReadStream(full, { start: from, end: to }); f.on('error', () => res.destroy()); res.on('close', () => f.destroy()); f.pipe(res); return true;
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url.startsWith('/api/')) {
    let code = 200, out;
    try { if (req.method !== 'POST') throw new Fail(405, 'method'); out = await api(url.slice(5), req, res); } catch (e) {
      code = e instanceof Fail ? e.code : 500; out = e instanceof Fail ? { error: e.message, ...e.more } : { error: 'server' }; if (code === 500) console.error(e);
    }
    if (res.destroyed) return;
    return res.writeHead(code, { ...SAFE, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(code === 413 && { Connection: 'close' }) }).end(JSON.stringify(out));
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  const file = /^\/img\/([0-9a-f]{32}\.(?:png|jpg|webp|mp3|m4a|ogg|mp4|webm))$/.exec(url); if (file && media(req, res, file[1])) return;
  const p = page(url, req.headers.host);
  if (!p) return res.writeHead(302, { Location: '/' }).end();
  res.writeHead(p.code || 200, { ...SAFE, 'Content-Type': p.type, 'Cache-Control': p.cache || 'no-cache' }).end(req.method === 'HEAD' ? undefined : p.body);
});

function sweep() {
  const need = core.sweep((id, e) => console.error('не читається', id, e.message));
  for (const f of fs.readdirSync(path.join(DIR, 'img'))) { const x = path.join(DIR, 'img', f); if (!need.has('/img/' + f) && fs.statSync(x).mtimeMs < Date.now() - DAY) fs.rmSync(x, { force: true }); }
  for (const m of [hits, sessions]) for (const [k, v] of m) if ((v.till ?? v) < Date.now()) m.delete(k);
}
sweep(); setInterval(sweep, DAY / 4).unref();
process.on('SIGTERM', () => process.exit(0)); // без цього контейнер зупиняється лише примусово
if (PASS.length < 10) console.log('Адмінка вимкнена: задайте ADMIN_PASSWORD, від 10 знаків.');
server.listen(process.env.PORT || 3000, () => console.log('ok', server.address().port));
