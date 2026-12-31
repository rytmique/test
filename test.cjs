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
  for (const a of ['list', 'save', 'create', 'remove', 'file', 'main', 'history', 'version', 'toggle', 'get']) assert.equal((await api('admin/' + a, {})).code, 401, a); assert.equal((await api('admin/list', {}, { Cookie: 'admin=' + 'x'.repeat(43) })).code, 401);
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
  const s = await api('scenario', { slug: 'povnyi' }); assert.equal(s.code, 200); assert.equal(JSON.stringify(s).includes('"right":'), false); assert.equal(s.def.name, undefined);
  assert.equal((await api('check', { ver: s.ver, f: 't1', val: 'ні' })).ok, false); assert.equal((await api('check', { ver: s.ver, f: 't1', val: ' ТЕСТ ' })).ok, true); assert.equal((await api('check', { ver: s.ver, f: 'name', val: 'x' })).code, 400);
  const vals = { ...GOOD, sure: 0, t1: 'тест', t2: 'тест' }, bad = await api('create', { ver: s.ver, vals: { ...vals, t2: 'ні' } }); assert.equal(bad.why, 'eWrong'); const ok = await api('create', { ver: s.ver, vals }); assert.equal(ok.code, 200);
  const r = disk('req', ok.id); assert.equal('t1' in r.vals, false); assert.equal('sure' in r.vals, false);
  await adm('toggle', { sid, on: false }); assert.equal((await api('create', { ver: s.ver, vals })).code, 410); assert.equal((await api('view', ok)).code, 200); await adm('remove', { sid }); assert.equal((await api('view', ok)).code, 200);
});
test('сценарій перевіряється', async () => {
  const { sid } = await adm('create', { from: 'blank' }), { def } = await adm('get', { sid }), bad = async (f, re) => { const d = structuredClone(def); f(d); const r = await adm('save', { sid, def: d }); assert.equal(r.code, 400); assert.match(r.text, re); };
  await bad(d => { d.screens = []; }, /хоча б один екран/); await bad(d => { d.screens.reverse(); }, /Перед запитом/); await bad(d => { d.screens.push({ ask: true }); }, /лише один/); await bad(d => { d.screens[0].fields[0].label = 'Серія паспорта'; }, /паспорт/); await bad(d => { d.screens[0].lead = 'Введіть CVV'; }, /паспорт, картки/); await bad(d => { d.screens[0].fields.push({ id: 'name', type: 'text', label: 'Ще' }); }, /уже зайнятий/);
  await bad(d => { d.screens[0].fields.push({ id: 'q', type: 'choice', label: 'Ще', opts: ['Один'] }); }, /два варіанти/); await bad(d => { d.screens[0].if = { f: 'name', is: 0 }; }, /умова/); await bad(d => { d.slug = 'Моя сторінка'; }, /Адреса/); await bad(d => { d.slug = 'znayomstvo'; }, /зайнята/); await bad(d => { d.look.pic = { scene: 'image', src: 'https://evil.example/x.png' }; }, /файл/);
  const d = structuredClone(def); d.look.light.ink = 'red;}'; d.extra = 1; d.screens[0].fields[0].min = 5; d.screens[0].pic = { scene: 'зле' }; const r = await adm('save', { sid, def: d }); assert.equal(r.def.look.light.ink, '#211a2c'); assert.equal(r.def.extra, undefined); assert.equal((await adm('remove', { sid })).code, 200); assert.equal((await adm('remove', { sid: (await adm('list')).main })).code, 400);
});
test('100% лише після справжньої відповіді', () => { const d = C.TEMPLATES.dating[1](); d.status.sent.pct = d.status.seen.pct = d.screens[0].pct = 100; const x = C.clean(d); assert.deepEqual([x.status.sent.pct, x.status.seen.pct, x.screens[0].pct, x.status.yes.pct], [99, 99, 99, 100]); });
test('сценарій першої версії переходить у нову без втрат', () => {
  const d = C.TEMPLATES.full[1](); d.look = { scene: 'image', image: '/img/' + 'a'.repeat(32) + '.jpg', imageY: 70, round: 8, font: 'serif' }; d.ui = { next: 'Уперед' }; const x = C.upgrade(d);
  assert.equal(x.v, 3); assert.equal(x.screens.at(-1).ask, true); assert.deepEqual(x.look.pic, { scene: 'image', src: d.look.image, phone: { x: 0, y: 70, z: 100 }, wide: { x: 0, y: 0, z: 100 } }); assert.equal(x.look.btnRound, 8); assert.equal(x.look.head, 'serif'); assert.equal(x.ui.next, 'Уперед');
  assert.deepEqual(x.screens.find(s => s.id === 'q0').if, { all: true, rules: [{ f: 'sure', op: 'is', v: 1 }] }); assert.equal(x.lang, 'uk'); assert.deepEqual(C.clean(x), x);
});
test('умови: екрани, поля, кілька правил, фінал', () => {
  const f = (id, type, x) => ({ id, type, label: id, ...x }), rule = (f, op, v) => ({ f, op, v }), when = (all, ...rules) => ({ all, rules }), d = C.TEMPLATES.blank[1]();
  d.screens = [{ id: 'a', title: 'A', fields: [f('c', 'choice', { opts: ['x', 'y'] }), f('m', 'multi', { opts: ['1', '2'] }), f('n', 'number'), f('k', 'check'), f('t', 'text', { if: when(true, rule('c', 'is', 1)) })] }, { id: 'b', title: 'B', if: when(false, rule('m', 'is', 1), rule('n', 'gt', 10)), fields: [f('z', 'text', { req: true })] }, { id: 'e', title: 'E', stop: true, if: when(true, rule('c', 'not', 1), rule('k', 'is', true)), fields: [] }, { id: 'l', title: 'L', if: when(true, rule('z', 'is', 0)), fields: [] }];
  assert.throws(() => C.clean(d), /scenario/); d.screens[3].if = null; const s = C.clean(d).screens, go = v => C.flow(s, v).filter(x => !x.ask).map(x => x.id + x.fields.length).join(' ');
  assert.equal(go({}), 'a4 l0'); assert.equal(go({ c: 1 }), 'a5 l0'); assert.equal(go({ m: [1] }), 'a4 b1 l0'); assert.equal(go({ n: 10 }), 'a4 b1 l0'); assert.equal(go({ n: 9, m: [0] }), 'a4 l0'); assert.equal(go({ c: 0, k: true }), 'a4 e0'); assert.equal(go({ k: true }), 'a4 l0');
});
test('зайві відповіді схованих полів не зберігаються, фінал не створює запит', async () => {
  const { sid } = await adm('create', { from: 'quest' }); await adm('toggle', { sid, on: true }); const v = await ver('kvest'), base = { name: 'А', age: 30, herName: 'Б', msg: 'в', contact: GOOD.contact };
  const r = await api('create', { ver: v, vals: { ...base, mood: 1, calm: [0], wild: [2], food: 'x', sure: 0 } }); assert.equal(r.code, 200); assert.deepEqual(Object.keys(disk('req', r.id).vals).sort(), ['age', 'contact', 'herName', 'mood', 'msg', 'name', 'wild']);
  assert.equal((await api('create', { ver: v, vals: { ...base, mood: 1, sure: 1 } })).error, 'stop'); await adm('remove', { sid });
});
test('екрани після запиту: відповіді додаються, статус у умовах, після відмови нічого', async () => {
  const { sid } = await adm('create', { from: 'dating' }), { def } = await adm('get', { sid }), one = (id, x) => ({ id, title: id, fields: [], ...x }), st = v => ({ all: true, rules: [{ f: '_state', op: 'is', v }] });
  def.screens.push(one('a1', { fields: [{ id: 'gift', type: 'text', label: 'Подарунок', req: true }, { id: 'code', type: 'text', label: 'Код', right: 'так|yes' }, { id: 'priv', type: 'text', label: 'Нотатка', show: 'none' }] }), one('a2', { if: { all: true, rules: [{ f: 'gift', op: 'is', v: 0 }] } }));
  assert.match((await adm('save', { sid, def })).text, /немає раніше/); def.screens.pop(); def.screens.push(one('a2', { if: { all: true, rules: [{ f: 'goal', op: 'is', v: 1 }] }, fields: [{ id: 'song', type: 'text', label: 'Пісня' }] }), one('a3', { if: st(2) })); const sv = await adm('save', { sid, def }); assert.equal(sv.code, 200, sv.text); await adm('toggle', { sid, on: true });
  const m = await api('create', { ver: await ver(sv.def.slug), vals: { ...GOOD, gift: 'рано' } }); assert.equal(m.code, 200); let r = await api('view', m); const v = { id: m.id, key: r.her }; assert.equal('gift' in r.vals, false); assert.deepEqual(C.rest(r.def, r).map(s => s.id), ['a1', 'a2']);
  assert.equal((await api('more', { ...v, pass: 'a1' })).code, 403); assert.equal((await api('more', { ...m, vals: { code: 'ні' } })).why, 'eWrong'); assert.equal((await api('more', { ...m, vals: { gift: 'x'.repeat(200) } })).code, 400);
  r = await api('more', { ...m, pass: 'a1', vals: { gift: 'квіти', code: 'YES', priv: 'секрет', name: 'Інший', _state: 2, a: 1 } }); assert.equal(r.vals.gift, 'квіти'); assert.equal(r.vals.name, 'Андрій'); assert.deepEqual(r.passed, ['a1']); assert.equal(JSON.stringify(disk('req', m.id)).includes('секрет'), false); assert.equal(r.state, 'sent');
  assert.equal((await api('view', v)).vals.gift, 'квіти'); await api('answer', { ...v, ...YES }); r = await api('more', { ...m, pass: 'a3', vals: { gift: 'інше', song: 'нова' } }); assert.equal(r.vals.gift, 'квіти'); assert.equal(r.vals.song, 'нова'); assert.deepEqual(r.passed, ['a1', 'a3']); assert.deepEqual(C.rest(def, r).map(s => s.id), ['a1', 'a2', 'a3']);
  await api('answer', { ...v, yes: false }); assert.equal((await api('more', { ...m, vals: { song: 'x' } })).code, 409); assert.deepEqual(disk('req', m.id).vals, { name: 'Андрій', herName: 'Марія' }); await adm('remove', { sid });
});
test('умова після запиту не спирається на те, що не зберігається; сценарій без запиту', async () => {
  const d = C.clean(C.TEMPLATES.full[1]()); d.screens.push({ id: 'z', title: 'z', if: { all: true, rules: [{ f: 'sure', op: 'is', v: 0 }] }, fields: [] }); assert.throws(() => C.clean(d), e => /не зберігає/.test(e.text));
  const { sid } = await adm('create', { from: 'blank' }), { def } = await adm('get', { sid }); def.screens = def.screens.filter(s => !s.ask); assert.equal((await adm('save', { sid, def })).def.screens.length, 1); await adm('toggle', { sid, on: true }); assert.equal((await api('create', { ver: await ver(def.slug), vals: { name: 'x' } })).error, 'stop'); await adm('remove', { sid });
});
test('барабан: шанс дорівнює сектору, приз лише з сервера і один раз', async () => {
  const f = { odds: [1, 3, 6] }, n = [0, 0, 0]; for (let i = 0; i < 20000; i++) n[C.draw(f)]++; n.forEach((x, i) => assert.ok(Math.abs(x / 20000 - f.odds[i] / 10) < .02, String(n)));
  const { sid } = await adm('create', { from: 'dating' }), { def } = await adm('get', { sid }), w = (id, x) => ({ id, type: 'wheel', label: 'Крутіть', req: true, opts: ['А', '', 'Б'], odds: [1, 5, 0], tints: ['зле', '', '#112233'], show: 'none', ...x });
  def.screens[3].fields.push(w('w1')); def.screens.push({ id: 'z', title: 'z', fields: [w('w2')] }); const sv = await adm('save', { sid, def }); assert.equal(sv.code, 200, sv.text); assert.deepEqual([sv.def.screens[3].fields[4].opts, sv.def.screens[3].fields[4].odds, sv.def.screens[3].fields[4].tints, sv.def.screens[3].fields[4].show], [['А', 'Б'], [1, 1], ['', '#112233'], 'her']);
  await adm('toggle', { sid, on: true }); const v = await ver(sv.def.slug), bad = async spins => { const r = await api('create', { ver: v, vals: { ...GOOD, w1: 1 }, spins }); assert.equal(r.why, 'eSpin'); assert.equal(r.where, 'w1'); };
  await bad(); await bad({ w1: 'a'.repeat(24) }); const other = await api('spin', { ver: v, f: 'w2' }); await bad({ w1: other.t }); assert.equal((await api('spin', { ver: v, f: 'name' })).code, 400);
  const s = await api('spin', { ver: v, f: 'w1' }), m = await api('create', { ver: v, vals: { ...GOOD, w1: 1 - s.i }, spins: { w1: s.t } }); assert.equal(m.code, 200); assert.equal((await api('view', m)).vals.w1, s.i); await bad({ w1: s.t }); // той самий квиток вдруге не діє
  const first = (await api('spin', { ...m, f: 'w2' })).i; for (let i = 0; i < 8; i++) assert.equal((await api('spin', { ...m, f: 'w2' })).i, first); assert.equal((await api('spin', { ...m, f: 'w1' })).code, 400); assert.equal((await api('more', { ...m, pass: 'z', vals: { w2: 1 - first } })).vals.w2, first);
  assert.throws(() => { const d = C.TEMPLATES.blank[1](); d.screens[0].fields.push(w('q', { opts: ['Один'] })); C.clean(d); }, e => /два призи/.test(e.text)); await adm('remove', { sid });
});
test('деталі: лише дозволене, відмову не сховати', async () => {
  const go = details => { const d = C.TEMPLATES.dating[1](); d.details = details; return C.clean(d); }, one = x => go([x]).details[0];
  assert.deepEqual(one({ part: 'h1', at: 's2', dev: 'phone', mode: 'night', css: { color: '#FF0000', fs: 999, ff: 'lora', al: 'зле', zzz: 1, it: 'так', bg: 'url(x)' } }), { part: 'h1', at: 's2', f: '', dev: 'phone', mode: 'night', css: { color: '#ff0000', ff: 'lora', fs: 140 } });
  for (const x of [{ part: 'constructor', css: { fs: 20 } }, { part: 'h1', at: 'нема', css: { fs: 20 } }, { part: 'label', f: 'нема', css: { fs: 20 } }, { part: 'h1', css: {} }, { part: 'del', css: { hide: true } }, null]) assert.equal(one(x), undefined, JSON.stringify(x));
  const css = C.detailCss([{ part: 'no', css: { hide: true, o: 0, fs: 8, sc: 20 } }, { part: 'pct', css: { hide: true } }]); assert.match(css, /opacity:0\.6!important/); assert.match(css, /font-size:11px/); assert.equal((css.match(/display:none/g) || []).length, 1);
  const every = Object.keys(C.PARTS).map(part => ({ part, css: { color: '#112233', bg: '#ffffff', ba: 50, hide: true } })); assert.equal(go(every).details.length, every.length); assert.doesNotMatch(C.detailCss(go(every).details), /[<>\\]|url\(|undefined|NaN/);
  assert.deepEqual(go([]).order.m[0], 'link'); const d = C.TEMPLATES.dating[1](); d.order = { m: ['del', 'зле', 'track', 'del'] }; const o = C.clean(d).order.m; assert.deepEqual(o.slice(0, 2), ['del', 'track']); assert.equal(o.length, Object.keys(C.ORDER.m).length);
  d.sys = { net: 'Свій текст', aRefuse: 'обман' }; const x = C.clean(d); assert.deepEqual(x.sys, { net: 'Свій текст' }); assert.equal(C.translate(x, 'uk').fix.net, 'Свій текст'); assert.equal(C.translate(x, 'uk').fix.aRefuse, C.FIX.aRefuse);
});
test('смуга з відсотками: межі й число з відповіді', () => {
  const go = (x, extra = []) => { const d = C.TEMPLATES.blank[1](); d.screens[0].fields.push(...extra, { id: 'b', type: 'bar', label: 'Готово', ...x }); return C.clean(d).screens[0].fields.at(-1); };
  assert.deepEqual([go({}).pct, go({ pct: 140 }).pct, go({ pct: 0 }).pct, go({ secs: 99 }).secs], [50, 100, 0, 20]); assert.equal(go({ from: 'n' }, [{ id: 'n', type: 'number', label: 'n' }]).from, 'n'); assert.throws(() => go({ from: 'name' })); assert.throws(() => go({ label: '' }));
});
test('блоки перевіряються: файли й посилання', () => {
  const ok = x => { const d = C.TEMPLATES.blank[1](); d.her.blocks = [{ id: 'b1', ...x }]; return C.clean(d).her.blocks[0]; }, bad = x => assert.throws(() => ok(x), JSON.stringify(x)), img = '/img/' + 'a'.repeat(32);
  assert.equal(ok({ type: 'photo', src: img + '.jpg' }).shape, 'auto'); assert.equal(ok({ type: 'button', label: 'Так', href: 'https://example.com/a?b=1' }).main, true); assert.equal(ok({ type: 'text', label: 'x' }).type, 'info'); assert.equal(ok({ type: 'video', src: img + '.mp4' }).src, img + '.mp4');
  bad({ type: 'photo' }); bad({ type: 'photo', src: img + '.mp4' }); bad({ type: 'photo', src: 'https://x.y/z.jpg' }); bad({ type: 'gallery', srcs: [] }); for (const href of ['javascript:alert(1)', 'http://x.y', 'data:text/html,x', 'https://', '']) bad({ type: 'button', label: 'x', href }); bad({ type: 'info', label: 'Надішліть номер картки' });
});
test('переклади: зайві зникають, відсутні лишаються основною мовою', () => {
  const d = C.TEMPLATES.dating[1](); Object.assign(d, { langs: ['en', 'uk', 'xx'], tr: { en: { 'Розкажіть про себе': 'About you', 'Так, переписуємось': 'Yes, we text', 'нема такого': 'x' }, de: { a: 'b' } } }); const x = C.clean(d), e = C.translate(x, 'en');
  assert.deepEqual(x.langs, ['en']); assert.deepEqual(Object.keys(x.tr), ['en']); assert.equal(Object.keys(x.tr.en).length, 2); assert.equal(e.screens[0].title, 'About you'); assert.equal(e.screens[3].fields[0].opts[0], 'Yes, we text'); assert.equal(e.screens[1].title, x.screens[1].title); assert.equal(x.screens[0].title, 'Розкажіть про себе');
});
test('історія: стару версію можна повернути', async () => {
  const { sid } = await adm('create', { from: 'blank' }), { def } = await adm('get', { sid }); for (const t of ['Два', 'Три']) await adm('save', { sid, def: { ...def, title: t } });
  const { list } = await adm('history', { sid }); assert.equal(list.length, 2); assert.equal((await adm('version', { sid, ver: list[0].ver })).def.title, 'Два'); assert.equal((await adm('version', { sid, ver: list[1].ver })).def.title, def.title); assert.equal((await adm('version', { sid, ver: await ver() })).code, 404);
  const copy = await adm('create', { def: { ...def, title: 'З файлу' } }); assert.equal(copy.code, 200); assert.equal((await adm('create', { def: { x: 1 } })).code, 400); for (const s of [sid, copy.sid]) await adm('remove', { sid: s });
});
test('вік менше 18 не задати', async () => { const d = C.TEMPLATES.dating[1](); d.screens[0].fields[2].min = 12; const x = C.clean(d); assert.equal(x.screens[0].fields[2].min, 18); });
test('файли: лише справжні, відео віддається частинами', async () => {
  const h = t => ({ 'Content-Type': t, Cookie: cookie }), png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]), mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(3e5, 7)]);
  const r = await api('admin/file', png, h('image/png')); assert.match(r.url, /^\/img\/[0-9a-f]{32}\.png$/); const g = await fetch(base + r.url); assert.equal(g.status, 200); assert.equal(g.headers.get('content-type'), 'image/png'); assert.equal((await g.arrayBuffer()).byteLength, 48);
  const v = (await api('admin/file', mp4, h('video/mp4'))).url; assert.match(v, /\.mp4$/); const part = async range => { const x = await fetch(base + v, { headers: { Range: range } }); return [x.status, x.headers.get('content-range'), (await x.arrayBuffer()).byteLength]; }, n = mp4.length;
  assert.deepEqual(await part('bytes=0-1'), [206, `bytes 0-1/${n}`, 2]); assert.deepEqual(await part('bytes=100-'), [206, `bytes 100-${n - 1}/${n}`, n - 100]); assert.deepEqual(await part('bytes=-5'), [206, `bytes ${n - 5}-${n - 1}/${n}`, 5]); assert.deepEqual((await part(`bytes=${n}-`)).slice(0, 2), [416, `bytes */${n}`]);
  assert.equal((await api('admin/file', Buffer.from('<svg onload=alert(1)>........'), h('image/png'))).code, 400); assert.equal((await api('admin/file', png, h('image/svg+xml'))).code, 415); assert.equal((await api('admin/file', png, h('audio/mpeg'))).code, 400); assert.equal((await api('admin/file', Buffer.alloc(6e6), h('image/png')).catch(() => ({ code: 413 }))).code, 413);
  assert.equal(fs.readdirSync(path.join(dir, 'img')).filter(f => f.endsWith('.part')).length, 0); assert.equal((await fetch(base + '/img/../server.cjs', { redirect: 'manual' })).status, 302); assert.equal((await fetch(base + '/img/' + 'a'.repeat(32) + '.mp4', { redirect: 'manual' })).status, 302);
});
test('перезапуск: дані на місці, прострочене зникає', async () => {
  const a = await make(), b = await make(); await stop(); fs.writeFileSync(path.join(dir, 'req', b.m.id + '.json'), JSON.stringify({ ...disk('req', b.m.id), changed: Date.now() - 31 * C.DAY })); fs.writeFileSync(path.join(dir, 'ver', 'a'.repeat(16) + '.json'), JSON.stringify({ sid: 'x', saved: 1, def: C.clean(C.TEMPLATES.blank[1]()) })); await start();
  assert.equal((await api('view', a.m)).state, 'sent'); assert.equal((await api('view', b.m)).code, 404); assert.equal(on(b.m.id), false); assert.equal(fs.existsSync(path.join(dir, 'ver', 'a'.repeat(16) + '.json')), false); assert.equal((await adm('list')).code, 401); await login();
});
test('запит, надісланий до оновлення, працює далі', async () => {
  const x = await make(), r = disk('req', x.m.id), v = disk('ver', r.ver), old = C.TEMPLATES.dating[1](); Object.assign(old, { keep: 30, ui: Object.fromEntries(Object.entries(C.UI).map(([k, y]) => [k, y[0]])), look: { scene: 'couple', image: '', light: {}, dark: {} } }); fs.writeFileSync(path.join(dir, 'ver', r.ver + '.json'), JSON.stringify({ ...v, def: old }));
  const a = await api('view', x.v); assert.equal(a.code, 200); assert.equal(a.def.v, 3); assert.equal((await api('answer', { ...x.v, ...YES })).state, 'yes'); assert.equal((await api('view', x.m)).re.place, 'Кав’ярня');
});
test('сторінки, заголовки, назва для месенджера', async () => {
  for (const u of ['/', '/style.css', '/app.js', '/core.js', '/langs.js', '/fx.js', '/fonts.css', '/fonts/rubik-cyrillic.woff2', '/icon.svg', '/admin', '/admin.js', '/s/znayomstvo']) { const r = await fetch(base + u); assert.equal(r.status, 200, u); assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'self'/); } for (const u of ['/server.cjs', '/data/', '/index.html', '/nema']) assert.equal((await fetch(base + u, { redirect: 'manual' })).status, 302, u); assert.equal((await fetch(base + '/s/nema')).status, 404);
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
