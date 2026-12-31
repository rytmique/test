// node --test test.cjs
const { test, before, after } = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const C = require('./public/core.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zapyt-')), PASS = 'довгий-пароль-1'; let srv, base, n = 0, cookie = '';
const GOOD = { name: 'Андрій', nick: 'wolf', age: 34, herName: 'Марія', msg: 'Привіт!', contact: { way: 'Telegram', to: '@andriy_test' }, talked: 0, goal: 1, ready: 2, how: 2 };
const start = (env = {}) => new Promise(ok => { srv = spawn(process.execPath, [path.join(__dirname, 'server.cjs')], { env: { ...process.env, PORT: '0', DATA_DIR: dir, ADMIN_PASSWORD: PASS, ...env } }); srv.stderr.pipe(process.stderr); srv.stdout.on('data', d => { const m = /ok (\d+)/.exec(d); if (m) { base = 'http://127.0.0.1:' + m[1]; ok(); } }); });
const stop = () => new Promise(ok => { srv.once('exit', ok); srv.kill(); });
const api = async (name, body, h = {}) => { const r = await fetch(base + '/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.' + (++n), ...h }, body: typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body) }), c = r.headers.get('set-cookie'); return { code: r.status, cookie: c, ...(await r.json()) }; };
const adm = (name, body = {}) => api('admin/' + name, body, { Cookie: cookie });
const login = async () => { cookie = (await api('admin/login', { password: PASS })).cookie.split(';')[0]; };
const ver = async (slug = '') => (await api('scenario', { slug })).ver, send = async (vals, slug) => api('create', { ver: await ver(slug), vals });
const make = async () => { const m = await send(GOOD), r = await api('view', m); return { m: { id: m.id, key: m.key }, v: { id: m.id, key: r.her } }; };
const YES = { yes: true, vals: { when: Date.now() + C.DAY, place: 'Кав’ярня', adult: true } };
const disk = (kind, id) => JSON.parse(fs.readFileSync(path.join(dir, kind, id + '.json'), 'utf8')), on = id => fs.existsSync(path.join(dir, 'req', id + '.json'));
before(async () => { await start(); await login(); }); after(async () => { await stop(); fs.rmSync(dir, { recursive: true }); });

test('контакт відкривається отримувачу лише після згоди', async () => {
  const { m, v } = await make(); assert.equal((await api('view', m)).state, 'sent');
  const a = await api('view', v); assert.equal(a.state, 'seen'); assert.equal(a.vals.contact, undefined); assert.equal(a.her, undefined); assert.equal(JSON.stringify(a).includes('andriy_test'), false);
  const b = await api('answer', { ...v, ...YES }); assert.equal(b.state, 'yes'); assert.equal(b.vals.contact.to, '@andriy_test'); assert.equal((await api('view', m)).re.place, 'Кав’ярня'); assert.equal('adult' in b.re, false);
});
test('статус міняє лише отримувач: ні відправник, ні адмін', async () => {
  const { m } = await make(); assert.equal((await api('answer', { ...m, ...YES })).code, 403);
  for (const a of ['answer', 'status', 'view']) assert.equal((await adm(a, { ...m, ...YES })).code, 404); assert.equal((await api('view', m)).state, 'sent');
});
test('відмова стирає вміст, навіть після згоди', async () => {
  const { m, v } = await make(); await api('answer', { ...v, ...YES }); assert.equal((await api('answer', { ...v, yes: false })).state, 'no');
  const r = disk('req', m.id); assert.deepEqual(r.vals, { name: 'Андрій', herName: 'Марія' }); assert.equal(r.re, undefined); assert.equal((await api('answer', { ...v, ...YES })).code, 409);
});
test('видалити може кожен із двох', async () => { for (const who of ['m', 'v']) { const x = await make(); assert.equal((await api('delete', x[who])).code, 200); assert.equal((await api('view', x.m)).code, 404); assert.equal(on(x.m.id), false); } });
test('чужий ключ і вихід за межі папки', async () => { const { m } = await make(); for (const id of [m.id, '../server', '', null, {}, 'f'.repeat(24)]) assert.equal((await api('view', { id, key: 'a'.repeat(32) })).code, 404); assert.equal((await api('view', { id: m.id, key: ['a'] })).code, 404); });
test('погані відповіді не приймаються', async () => {
  for (const [x, f] of [[{ name: '' }, 'name'], [{ name: 'я'.repeat(41) }, 'name'], [{ age: 17 }, 'age'], [{ age: '34' }, 'age'], [{ msg: null }, 'msg'], [{ contact: { way: 'Пошта', to: '1234567' } }, 'contact'], [{ contact: { way: 'Telegram', to: 'javascript:alert(1)' } }, 'contact'], [{ contact: { way: 'Email', to: 'a@b' } }, 'contact'], [{ talked: 4 }, 'talked'], [{ how: undefined }, 'how']]) { const r = await send({ ...GOOD, ...x }); assert.equal(r.code, 400, JSON.stringify(x)); assert.equal(r.where, f); }
  const { v } = await make(); for (const x of [{ adult: false }, { when: 1 }, { when: Date.now() + 400 * C.DAY }, { place: '' }]) assert.equal((await api('answer', { ...v, yes: true, vals: { ...YES.vals, ...x } })).code, 400);
  for (const [b, h, c] of [['{', {}, 400], ['null', {}, 400], [GOOD, { 'Content-Type': 'text/plain' }, 415]]) assert.equal((await api('create', b, h)).code, c); assert.equal((await api('constructor', {})).code, 404);
});
test('ліміт на нові запити з однієї адреси', async () => { const h = { 'X-Forwarded-For': '1.2.3.4, 9.9.9.9' }, b = { ver: await ver(), vals: GOOD }; for (let i = 0; i < 10; i++) assert.equal((await api('create', b, h)).code, 200); assert.equal((await api('create', b, { 'X-Forwarded-For': '5.6.7.8, 9.9.9.9' })).code, 429); });
test('без входу адмінка закрита, пароль не підібрати', async () => {
  for (const a of ['list', 'save', 'create', 'remove', 'image', 'main', 'toggle', 'get']) assert.equal((await api('admin/' + a, {})).code, 401, a); assert.equal((await api('admin/list', {}, { Cookie: 'admin=' + 'x'.repeat(43) })).code, 401);
  const h = { 'X-Forwarded-For': '7.7.7.7' }; for (let i = 0; i < 10; i++) assert.equal((await api('admin/login', { password: 'x' + i }, h)).code, 403); assert.equal((await api('admin/login', { password: PASS }, h)).code, 429);
  const c = (await api('admin/login', { password: PASS }, { 'X-Forwarded-Proto': 'https' })).cookie; assert.match(c, /HttpOnly; SameSite=Strict/); assert.match(c, /Secure/);
});
test('правка сценарію не ламає вже надіслані запити', async () => {
  const { m, v } = await make(), { main } = await adm('list'), { def } = await adm('get', { sid: main }), old = structuredClone(def);
  def.screens[3].fields[0].opts = ['Зовсім', 'Інше']; def.her.title = 'Новий заголовок'; assert.equal((await adm('save', { sid: main, def })).code, 200);
  const r = await api('view', v); assert.equal(r.def.her.title, old.her.title); assert.equal(r.def.screens[3].fields[0].opts.length, 4); assert.equal((await api('scenario', { slug: '' })).def.her.title, 'Новий заголовок'); assert.equal((await api('view', { ...m, have: r.ver })).def, undefined);
  await adm('save', { sid: main, def: old });
});
test('паузи, умови й тести з правильною відповіддю', async () => {
  const { sid } = await adm('create', { from: 'full' }); assert.equal((await api('scenario', { slug: 'povnyi' })).code, 410); await adm('toggle', { sid, on: true });
  const s = await api('scenario', { slug: 'povnyi' }); assert.equal(s.code, 200); assert.equal(JSON.stringify(s).includes('"right"'), false); assert.equal(s.def.name, undefined);
  assert.equal((await api('check', { ver: s.ver, f: 't1', val: 'ні' })).ok, false); assert.equal((await api('check', { ver: s.ver, f: 't1', val: ' ТЕСТ ' })).ok, true); assert.equal((await api('check', { ver: s.ver, f: 'name', val: 'x' })).code, 400);
  const vals = { ...GOOD, sure: 0, t1: 'тест', t2: 'тест' }, bad = await api('create', { ver: s.ver, vals: { ...vals, t2: 'ні' } }); assert.equal(bad.why, 'eWrong'); const ok = await api('create', { ver: s.ver, vals }); assert.equal(ok.code, 200);
  const r = disk('req', ok.id); assert.equal('t1' in r.vals, false); assert.equal('sure' in r.vals, false);
  await adm('toggle', { sid, on: false }); assert.equal((await api('create', { ver: s.ver, vals })).code, 410); assert.equal((await api('view', ok)).code, 200); await adm('remove', { sid }); assert.equal((await api('view', ok)).code, 200);
});
test('сценарій перевіряється', async () => {
  const { sid } = await adm('create', { from: 'blank' }), { def } = await adm('get', { sid }), bad = async (f, re) => { const d = structuredClone(def); f(d); const r = await adm('save', { sid, def: d }); assert.equal(r.code, 400); assert.match(r.text, re); };
  await bad(d => { d.screens = []; }, /хоча б один екран/); await bad(d => { d.screens[0].fields[0].label = 'Серія паспорта'; }, /паспорт/); await bad(d => { d.screens[0].lead = 'Введіть CVV'; }, /паспорт, картки/); await bad(d => { d.screens[0].fields.push({ id: 'name', type: 'text', label: 'Ще' }); }, /уже зайнятий/);
  await bad(d => { d.screens[0].fields.push({ id: 'q', type: 'choice', label: 'Ще', opts: ['Один'] }); }, /два варіанти/); await bad(d => { d.screens[0].if = { f: 'name', is: 0 }; }, /умова/); await bad(d => { d.slug = 'Моя сторінка'; }, /Адреса/); await bad(d => { d.slug = 'znayomstvo'; }, /зайнята/); await bad(d => { d.look.scene = 'image'; d.look.image = 'https://evil.example/x.png'; }, /картинку/);
  const d = structuredClone(def); d.look.light.ink = 'red;}'; d.extra = 1; d.screens[0].fields[0].min = 5; const r = await adm('save', { sid, def: d }); assert.equal(r.def.look.light.ink, '#211a2c'); assert.equal(r.def.extra, undefined); assert.equal((await adm('remove', { sid })).code, 200); assert.equal((await adm('remove', { sid: (await adm('list')).main })).code, 400);
});
test('100% лише після справжньої відповіді', () => { const d = C.TEMPLATES.dating[1](); d.status.sent.pct = d.status.seen.pct = d.screens[0].pct = 100; const x = C.clean(d); assert.deepEqual([x.status.sent.pct, x.status.seen.pct, x.screens[0].pct, x.status.yes.pct], [99, 99, 99, 100]); });
test('зсув картинки в межах, старі сценарії без нього працюють', () => { const f = v => { const d = C.TEMPLATES.dating[1](); d.look = { imageY: v }; return C.clean(d).look.imageY; }; assert.deepEqual([undefined, 'x', 60.4, -900, 900].map(f), [0, 0, 60, -250, 250]); });
test('вік менше 18 не задати', async () => { const d = C.TEMPLATES.dating[1](); d.screens[0].fields[2].min = 12; const x = C.clean(d); assert.equal(x.screens[0].fields[2].min, 18); });
test('картинки: лише справжні зображення', async () => {
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]), h = t => ({ 'Content-Type': t, Cookie: cookie }), r = await api('admin/image', png, h('image/png')); assert.match(r.url, /^\/img\/[0-9a-f]{32}\.png$/);
  const g = await fetch(base + r.url); assert.equal(g.status, 200); assert.equal(g.headers.get('content-type'), 'image/png'); assert.equal((await api('admin/image', Buffer.from('<svg onload=alert(1)>........'), h('image/png'))).code, 400); assert.equal((await api('admin/image', png, h('image/svg+xml'))).code, 415); assert.equal((await fetch(base + '/img/../server.cjs', { redirect: 'manual' })).status, 302);
});
test('перезапуск: дані на місці, прострочене зникає', async () => {
  const a = await make(), b = await make(); await stop(); fs.writeFileSync(path.join(dir, 'req', b.m.id + '.json'), JSON.stringify({ ...disk('req', b.m.id), changed: Date.now() - 31 * C.DAY })); fs.writeFileSync(path.join(dir, 'ver', 'a'.repeat(16) + '.json'), JSON.stringify({ sid: 'x', saved: 1, def: C.clean(C.TEMPLATES.blank[1]()) })); await start();
  assert.equal((await api('view', a.m)).state, 'sent'); assert.equal((await api('view', b.m)).code, 404); assert.equal(on(b.m.id), false); assert.equal(fs.existsSync(path.join(dir, 'ver', 'a'.repeat(16) + '.json')), false); assert.equal((await adm('list')).code, 401); await login();
});
test('сторінки, заголовки, назва для месенджера', async () => {
  for (const u of ['/', '/style.css', '/app.js', '/core.js', '/icon.svg', '/admin', '/admin.js', '/s/znayomstvo']) { const r = await fetch(base + u); assert.equal(r.status, 200, u); assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'self'/); } for (const u of ['/server.cjs', '/data/', '/index.html', '/nema']) assert.equal((await fetch(base + u, { redirect: 'manual' })).status, 302, u); assert.equal((await fetch(base + '/s/nema')).status, 404);
  const { main } = await adm('list'), { def } = await adm('get', { sid: main }); await adm('save', { sid: main, def: { ...def, title: '<script>$&' } }); assert.match(await (await fetch(base + '/')).text(), /<title>&#60;script&#62;\$&#38;<\/title>/); await adm('save', { sid: main, def });
});
test('Railway: адреса з X-Real-IP, попередження без диска', async () => {
  await stop(); await start({ RAILWAY_PROJECT_ID: 'x' }); await login(); assert.equal((await adm('list')).temporary, true); const b = { ver: await ver(), vals: GOOD };
  for (let i = 0; i < 12; i++) assert.equal((await api('create', b, { 'X-Real-IP': '20.0.0.' + i, 'X-Forwarded-For': '100.64.0.1' })).code, 200); // різні люди за одним проксі не заважають одне одному
  await stop(); await start({ RAILWAY_PROJECT_ID: 'x', RAILWAY_VOLUME_MOUNT_PATH: dir, DATA_DIR: '/нема' }); await login(); assert.equal((await adm('list')).temporary, false);
});
test('диск належить root: сервер віддає його собі й скидає права', { skip: process.getuid?.() !== 0 && 'потрібен root' }, async () => {
  await stop(); for (const f of [dir, path.join(dir, 'sc')]) fs.chownSync(f, 0, 0); await start({ RUN_AS: 'nobody' }); await login(); assert.equal((await adm('create', { from: 'blank' })).code, 200);
  assert.match(fs.readFileSync(`/proc/${srv.pid}/status`, 'utf8'), /^Uid:\s+65534\s+65534/m); assert.equal(fs.statSync(path.join(dir, 'sc')).uid, 65534);
});
test('без пароля адмінки немає', async () => { await stop(); await start({ ADMIN_PASSWORD: 'короткий' }); assert.equal((await api('admin/login', { password: 'короткий' })).code, 503); assert.equal((await fetch(base + '/')).status, 200); });
