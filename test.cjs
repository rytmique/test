// node --test test.cjs
const { test, before, after } = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zapyt-')); let srv, base, n = 0;
const GOOD = { name: 'Андрій', nick: 'wolf', age: 34, herName: 'Марія', msg: 'Привіт!', way: 'Telegram', to: '@andriy_test', ans: [0, 1, 2, 2] };
const start = () => new Promise(ok => { srv = spawn(process.execPath, [path.join(__dirname, 'server.cjs')], { env: { ...process.env, PORT: '0', DATA_DIR: dir } }); srv.stderr.pipe(process.stderr); srv.stdout.once('data', d => { base = 'http://127.0.0.1:' + String(d).match(/\d+/)[0]; ok(); }); });
const stop = () => new Promise(ok => { srv.once('exit', ok); srv.kill(); });
const api = async (name, body, h = {}) => { const r = await fetch(base + '/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.' + (++n), ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return { code: r.status, ...(await r.json()) }; };
const make = async () => { const m = await api('create', GOOD), r = await api('view', m); return { m: { id: m.id, key: m.key }, v: { id: m.id, key: r.her } }; };
const YES = { yes: true, adult: true, when: Date.now() + 864e5, place: 'Кав’ярня', reply: '' };
const disk = id => JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
before(start); after(async () => { await stop(); fs.rmSync(dir, { recursive: true }); });

test('контакт відкривається їй лише після згоди', async () => {
  const { m, v } = await make();
  assert.equal((await api('view', m)).state, 'sent');
  const a = await api('view', v); assert.equal(a.state, 'seen'); assert.equal(a.to, undefined); assert.equal(a.way, undefined); assert.equal(a.her, undefined); assert.equal(a.own, undefined);
  const b = await api('answer', { ...v, ...YES }); assert.equal(b.state, 'yes'); assert.equal(b.to, '@andriy_test');
  const c = await api('view', m); assert.equal(c.state, 'yes'); assert.equal(c.place, 'Кав’ярня');
});
test('відповісти за неї він не може', async () => { const { m } = await make(); assert.equal((await api('answer', { ...m, ...YES })).code, 403); assert.equal((await api('view', m)).state, 'sent'); });
test('відмова стирає вміст запиту, навіть після згоди', async () => {
  const { m, v } = await make(); await api('answer', { ...v, ...YES }); assert.equal((await api('answer', { ...v, yes: false })).state, 'no');
  assert.deepEqual(Object.keys(disk(m.id)).sort(), ['at', 'changed', 'her', 'herName', 'name', 'nick', 'own', 'state']);
  assert.equal((await api('answer', { ...v, ...YES })).code, 409);
});
test('видалити може кожен із двох', async () => { for (const who of ['m', 'v']) { const x = await make(); assert.equal((await api('delete', x[who])).code, 200); assert.equal((await api('view', x.m)).code, 404); assert.equal(fs.existsSync(path.join(dir, x.m.id + '.json')), false); } });
test('чужий ключ і вихід за межі папки', async () => {
  const { m } = await make(); assert.equal((await api('view', { id: m.id, key: 'A'.repeat(24) })).code, 404);
  for (const id of ['../server', '', null, {}, 'f'.repeat(24)]) assert.equal((await api('view', { id, key: 'A'.repeat(24) })).code, 404);
});
test('погані дані не приймаються', async () => {
  for (const x of [{ name: '' }, { name: 'я'.repeat(41) }, { age: 17 }, { age: '34' }, { herName: ' ' }, { msg: '' }, { way: 'Пошта' }, { to: 'javascript:alert(1)' }, { way: 'Viber', to: '@nick' }, { way: 'Email', to: 'a@b' }, { ans: [0, 1, 2, 3] }, { ans: [0] }, { ans: null }]) assert.equal((await api('create', { ...GOOD, ...x })).code, 400, JSON.stringify(x));
  const { v } = await make();
  for (const x of [{ adult: false }, { when: 1 }, { when: null }, { when: Date.now() + 400 * 864e5 }, { place: '' }, { yes: 'так' }]) assert.equal((await api('answer', { ...v, ...YES, ...x })).code, 400, JSON.stringify(x));
  assert.equal((await api('create', '{')).code, 400); assert.equal((await api('create', 'null')).code, 400); assert.equal((await api('create', GOOD, { 'Content-Type': 'text/plain' })).code, 415);
  assert.equal((await api('constructor', {})).code, 404); assert.equal((await fetch(base + '/api/view')).status, 405);
  assert.notEqual((await api('create', { ...GOOD, msg: 'x'.repeat(9000) }).catch(() => ({ code: 0 }))).code, 200);
});
test('ліміт на нові запити з однієї адреси', async () => { const h = { 'X-Forwarded-For': '1.2.3.4, 9.9.9.9' }; for (let i = 0; i < 10; i++) assert.equal((await api('create', GOOD, h)).code, 200); assert.equal((await api('create', GOOD, { 'X-Forwarded-For': '5.6.7.8, 9.9.9.9' })).code, 429); });
test('запити переживають перезапуск, прострочені зникають', async () => {
  const a = await make(), b = await make(); await stop();
  fs.writeFileSync(path.join(dir, b.m.id + '.json'), JSON.stringify({ ...disk(b.m.id), changed: Date.now() - 31 * 864e5 })); await start();
  assert.equal((await api('view', a.m)).state, 'sent'); assert.equal((await api('view', b.m)).code, 404); assert.equal(fs.existsSync(path.join(dir, b.m.id + '.json')), false);
});
test('сторінки й заголовки', async () => {
  for (const u of ['/', '/style.css', '/app.js', '/icon.svg']) { const r = await fetch(base + u); assert.equal(r.status, 200); assert.match(r.headers.get('content-security-policy'), /default-src 'none'/); }
  for (const u of ['/server.cjs', '/data/', '/nema']) assert.equal((await fetch(base + u, { redirect: 'manual' })).status, 302);
});
