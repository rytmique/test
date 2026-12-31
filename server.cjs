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
const HOUR = 36e5, IMAGE = { 'image/png': ['png', b => b.readUInt32BE(0) === 0x89504e47], 'image/jpeg': ['jpg', b => b[0] === 0xff && b[1] === 0xd8], 'image/webp': ['webp', b => b.toString('latin1', 8, 12) === 'WEBP'] };

/* ---------- сховище: один запис = один файл ---------- */
const at = (kind, id = '') => path.join(DIR, kind, id && id + '.json');
const store = {
  get(kind, id) { if (!/^[\w-]{1,64}$/.test(id)) return null; try { return JSON.parse(fs.readFileSync(at(kind, id), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } },
  put(kind, id, o) { fs.writeFileSync(at(kind, id) + '.tmp', JSON.stringify(o), { mode: 0o600 }); fs.renameSync(at(kind, id) + '.tmp', at(kind, id)); }, // або старий файл, або новий, половини не буває
  del(kind, id) { fs.rmSync(at(kind, id), { force: true }); },
  list(kind) { return fs.readdirSync(at(kind)).filter(n => n.endsWith('.json')).map(n => n.slice(0, -5)); },
};
const KINDS = ['req', 'ver', 'sc', 'cfg', 'img'];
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
    if (act === 'image') {
      const kind = IMAGE[req.headers['content-type']]; if (!kind) throw new Fail(415, 'type');
      const b = await read(req, 4e6); if (b.length < 16 || !kind[1](b)) throw new Fail(400, 'type');
      const file = crypto.createHash('sha256').update(b).digest('hex').slice(0, 32) + '.' + kind[0]; fs.writeFileSync(path.join(DIR, 'img', file), b); return { url: '/img/' + file };
    }
    if (!Object.hasOwn(core.admin, act)) throw new Fail(404, 'url');
    const out = core.admin[act](await json(req, 4e5)); return act === 'list' ? { ...out, temporary: RAILWAY && !VOLUME } : out;
  }
  if (!Object.hasOwn(core.pub, name)) throw new Fail(404, 'url');
  const b = await json(req, 32768);
  if (name === 'check') limit('check', ip, 120, HOUR);
  const out = core.pub[name](b); if (name === 'create') try { limit('create', ip, 10, HOUR); } catch (e) { core.pub.delete(out); throw e; } // рахуємо лише справжні запити, не помилки у формі
  return out;
}

/* ---------- сторінки ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const pages = new Map(fs.readdirSync(path.join(__dirname, 'public')).filter(f => TYPES[path.extname(f)]).map(f => ['/' + f, { type: TYPES[path.extname(f)], body: fs.readFileSync(path.join(__dirname, 'public', f)) }]));
const HTML = pages.get('/index.html').body.toString('utf8'); pages.set('/admin', pages.get('/admin.html')); pages.delete('/index.html'); pages.delete('/admin.html');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const SAFE = {
  'X-Robots-Tag': 'noindex', 'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
};
function page(url) {
  if (pages.has(url)) return pages.get(url);
  const s = /^\/(?:s\/([a-z0-9-]{1,40}))?$/.exec(url);
  if (s) { const d = core.page(s[1]); return { code: d ? 200 : 404, type: TYPES['.html'], body: HTML.replace(/%(title|desc)%/g, (_, k) => esc(d ? d[k] : k === 'title' ? 'Сторінку не знайдено' : '')) }; } // назва й опис потрібні месенджерам
  const i = /^\/img\/([0-9a-f]{32}(\.png|\.jpg|\.webp))$/.exec(url);
  if (i) try { return { type: TYPES[i[2]], body: fs.readFileSync(path.join(DIR, 'img', i[1])), cache: 'public, max-age=31536000, immutable' }; } catch { /* немає такої */ }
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
  const p = page(url);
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
