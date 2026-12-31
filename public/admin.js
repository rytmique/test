// Адмінка: список сценаріїв і редактор із живим переглядом. Усе введене перевіряє core.js, тут і ще раз на сервері.
(() => {
  const C = self.Core, root = document.getElementById('root');
  const h = (tag, p, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(p || {})) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on') || k === 'value' || k === 'checked' || k === 'disabled') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat(9).filter(x => x != null && x !== false && x !== '')); return e; };
  const ERR = { login: 'Увійдіть ще раз.', password: 'Пароль неправильний.', often: 'Забагато спроб. Зачекайте 15 хвилин.', noadmin: 'Адмінка вимкнена. Задайте на хостингу змінну ADMIN_PASSWORD, від 10 знаків.', size: 'Файл завеликий.', type: 'Такий файл не підходить.', net: 'Немає зв’язку із сайтом.' };
  const say = e => e.text || ERR[e.message] || 'Щось пішло не так. Спробуйте ще раз.';
  async function api(name, data = {}, type = 'application/json') {
    let res, out; try { res = await fetch('/api/admin/' + name, { method: 'POST', headers: { 'Content-Type': type }, body: type === 'application/json' ? JSON.stringify(data) : data }); out = await res.json(); } catch { throw new Error('net'); }
    if (res.ok) return out; if (res.status === 401 && !D) login(); throw Object.assign(new Error(out.error), out);
  }
  function twice(p, label, sure, job) { let t; const b = h('button', { type: 'button', ...p }, label), off = () => { b.replaceChildren(label); b.classList.remove('sure'); clearTimeout(t); }; b.onclick = () => { if (b.classList.contains('sure')) { off(); return job(); } b.classList.add('sure'); b.textContent = sure; t = setTimeout(off, 5000); }; return b; }

  /* ---------- вхід ---------- */
  function login(text) {
    const err = h('p', { class: 'err', role: 'alert' }, text), pass = h('input', { id: 'pass', type: 'password', autocomplete: 'current-password' });
    root.replaceChildren(h('form', { class: 'login', onsubmit: async e => { e.preventDefault(); try { await api('login', { password: pass.value }); if (D) editor(); else home(); } catch (x) { err.textContent = say(x); pass.select(); } } }, h('h1', null, 'Адмінка'), h('label', { class: 'c' }, h('span', null, 'Пароль'), pass), err, h('button', { class: 'go' }, 'Увійти'))); pass.focus();
  }

  /* ---------- список ---------- */
  async function home(note) {
    D = null; let r; try { r = await api('list'); } catch (e) { if (e.message !== 'login') login(say(e)); return; }
    const err = h('p', { class: 'err', role: 'alert' }, note), run = job => async () => { try { await job(); home(); } catch (e) { err.textContent = say(e); } };
    const n = (v, t) => h('div', null, h('b', null, String(v)), h('span', null, t)), make = from => async () => { try { open((await api('create', { from })).sid); } catch (e) { err.textContent = say(e); } };
    root.replaceChildren(h('div', { class: 'home' }, h('header', null, h('h1', null, 'Сценарії'), h('button', { type: 'button', class: 'quiet', onclick: async () => { await api('logout').catch(() => {}); login(); } }, 'Вийти')),
      h('div', { class: 'new' }, h('b', null, 'Новий сценарій:'), Object.entries(C.TEMPLATES).map(([k, [t]]) => h('button', { type: 'button', 'data-new': k, onclick: make(k) }, t))), r.temporary && h('p', { class: 'err' }, 'Диск не під’єднано: після наступного оновлення сценарії й запити зникнуть. У Railway додайте до сервісу Volume.'), err,
      r.list.map(s => { const x = s.stats, url = s.sid === r.main ? '/' : '/s/' + s.slug; return h('section', { class: 'sc', 'data-sid': s.sid }, h('div', null, h('h2', null, s.name, s.sid === r.main && h('span', { class: 'tag on' }, 'Головний'), !s.on && h('span', { class: 'tag' }, 'Вимкнено')), h('p', { class: 'help' }, `Екранів: ${s.screens}. Адреса: ${url}`)),
        h('div', { class: 'st' }, n(x.sent + x.seen + x.yes + x.no, 'створено'), n(x.seen + x.yes + x.no, 'відкрили'), n(x.yes, 'погодились'), n(x.no, 'відмовились')),
        h('div', { class: 'do' }, h('button', { type: 'button', class: 'go', onclick: () => open(s.sid) }, 'Редагувати'), s.on && h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener' }, 'Відкрити сайт'), h('button', { type: 'button', onclick: run(() => api('toggle', { sid: s.sid, on: !s.on })) }, s.on ? 'Вимкнути' : 'Увімкнути'),
          s.sid !== r.main && h('button', { type: 'button', onclick: run(() => api('main', { sid: s.sid })) }, 'Зробити головним'), h('button', { type: 'button', onclick: make(s.sid) }, 'Копія'), s.sid !== r.main && twice({ class: 'quiet' }, 'Видалити', 'Точно видалити?', run(() => api('remove', { sid: s.sid }))))); })));
  }

  /* ---------- редактор: стан ---------- */
  let D = null, sid, tab = 'screens', openS = new Set(), openF = new Set(), at, undo = [], redo = [], lastEdit = ['', 0], saved = '', lastText = null, wide = false, night = false, running = false, ready = false, el = {};
  const dig = (o, p) => p ? p.split('.').reduce((x, k) => x?.[k], o) : o, put = (p, v) => { const a = p.split('.'), k = a.pop(); dig(D, a.join('.'))[k] = v; };
  const dirty = () => D && JSON.stringify(D) !== saved;
  async function open(id) { try { const r = await api('get', { sid: id }); D = r.def; sid = id; saved = JSON.stringify(D); undo = []; redo = []; tab = 'screens'; openS = new Set([D.screens[0].id]); openF = new Set(); at = { k: 'screen', id: D.screens[0].id }; running = false; editor(); } catch (e) { home(say(e)); } }
  function remember(path) { const now = Date.now(); if (path !== lastEdit[0] || now - lastEdit[1] > 1200) { undo.push(JSON.stringify(D)); if (undo.length > 100) undo.shift(); } redo = []; lastEdit = [path, now]; }
  function edit(path, v) { remember(path); put(path, v); changed(); }                       // правка одного значення: панель не перемальовуємо
  const later = () => setTimeout(() => D && pane(), 250);
  function act(job) { remember('' + Math.random()); job(); changed(); pane(); }            // додати, прибрати, переставити
  function back(from, to) { if (!from.length) return; to.push(JSON.stringify(D)); D = JSON.parse(from.pop()); lastEdit = ['', 0]; if (at.k === 'screen' && !D.screens.some(s => s.id === at.id)) at.id = D.screens[0].id; changed(); pane(); }
  function changed() { const d = dirty(); el.save.disabled = !d; el.save.textContent = d ? 'Зберегти' : 'Збережено'; el.undo.disabled = !undo.length; el.redo.disabled = !redo.length; el.name.textContent = D.name || 'Без назви'; if (el.err.textContent) el.err.textContent = ''; running = false; places(); show(); }
  async function save() {
    try { C.clean(D, () => true); const { def } = await api('save', { sid, def: D }); D = def; saved = JSON.stringify(D); changed(); pane(); }
    catch (e) {
      if (e.message === 'login') { const keep = D; login('Сеанс закінчився. Увійдіть, правки не зникнуть.'); D = keep; return; }
      el.err.textContent = say(e); const n = /^Екран (\d+)/.exec(e.text)?.[1]; if (n && D.screens[n - 1]) { tab = 'screens'; openS.add(D.screens[n - 1].id); pane(); } el.box.classList.remove('see');
    }
  }
  addEventListener('beforeunload', e => { if (dirty()) e.preventDefault(); });
  addEventListener('keydown', e => { if (!D || !(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(); if (k === 's') { e.preventDefault(); if (dirty()) save(); } else if (k === 'z' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? back(redo, undo) : back(undo, redo); } });

  /* ---------- редактор: каркас ---------- */
  const TABS = { screens: 'Екрани', her: 'Отримувач', status: 'Статуси', look: 'Вигляд', ui: 'Дрібні тексти', set: 'Налаштування' };
  function editor() {
    ready = false; el = {}; const b = (k, p, t) => el[k] = h('button', { type: 'button', ...p }, t);
    el.box = h('div', { class: 'ed' }, h('header', { class: 'top' }, h('span', { class: 'back' }, h('button', { type: 'button', class: 'ic quiet', 'aria-label': 'До списку', title: 'До списку', onclick: e => { const x = e.currentTarget; if (dirty() && !x.classList.contains('sure')) { x.classList.add('sure', 'btn'); x.classList.remove('ic'); x.textContent = 'Вийти без збереження?'; setTimeout(() => { x.classList.remove('sure'); x.classList.add('ic'); x.textContent = '←'; }, 5000); return; } home(); } }, '←')), el.name = h('b'),
      b('undo', { class: 'ic', 'aria-label': 'Скасувати', title: 'Скасувати', onclick: () => back(undo, redo) }, '↶'), b('redo', { class: 'ic', 'aria-label': 'Повернути', title: 'Повернути', onclick: () => back(redo, undo) }, '↷'), b('see', { class: 'sw2', onclick: () => { const on = el.box.classList.toggle('see'); el.see.textContent = on ? 'Правити' : 'Перегляд'; fit(); } }, 'Перегляд'), b('save', { class: 'go', onclick: save })),
      h('div', { class: 'msg' }, el.err = h('p', { class: 'err', role: 'alert' })),
      h('div', { class: 'left' }, el.tabs = h('div', { class: 'tabs', role: 'tablist' }), el.pane = h('div', { class: 'pane', role: 'tabpanel', tabindex: -1 })),
      h('div', { class: 'right' }, h('div', { class: 'pbar' }, el.at = h('select', { 'aria-label': 'Що показати', id: 'at', onchange: e => { const [k, v] = e.target.value.split(':'); at = k === 'screen' ? { k, id: v } : { k, s: v }; running = false; show(); } }), b('run', { onclick: run }, 'Пройти від початку'), b('roleM', { onclick: () => role('m') }, 'Відправник'), b('roleV', { onclick: () => role('v') }, 'Отримувач'),
        b('wide', { onclick: () => { wide = !wide; fit(); } }, 'Комп’ютер'), b('night', { onclick: () => { night = !night; show(); } }, 'Ніч')), el.stage = h('div', { class: 'stage' }, el.frame = h('iframe', { src: '/#preview', title: 'Перегляд сценарію' }))));
    root.replaceChildren(el.box); el.err.parentNode.style.gridRow = '3'; new ResizeObserver(fit).observe(el.stage); changed(); pane();
  }
  function fit() { const W = wide ? 1280 : 390, s = el.stage, k = Math.min(1, s.clientWidth / W), f = el.frame.style; if (!s.clientWidth) return; f.width = W + 'px'; f.height = s.clientHeight / k + 'px'; f.transform = `scale(${k}) translateX(-50%)`; el.wide.setAttribute('aria-pressed', wide); }
  function places() {
    const v = at.k === 'screen' ? 'screen:' + at.id : `${at.k}:${at.s}`, o = (val, t) => { const x = h('option', { value: val }, t); x.selected = val === v; return x; }, S = { sent: 'щойно створено', seen: 'відкрито', yes: 'згода', no: 'відмова' };
    el.at.replaceChildren(h('optgroup', { label: 'Екрани' }, D.screens.map((s, i) => o('screen:' + s.id, `${i + 1}. ${s.title}`))), h('optgroup', { label: 'Сторінка відправника' }, Object.entries(S).map(([k, t]) => o('m:' + k, 'Відправник: ' + t))), h('optgroup', { label: 'Сторінка отримувача' }, o('v:seen', 'Отримувач: запит'), o('v:ask', 'Отримувач: погоджується'), o('v:yes', 'Отримувач: згода'), o('v:no', 'Отримувач: відмова')));
  }
  const post = m => el.frame?.contentWindow?.postMessage({ ...m, dark: night }, self.origin === 'null' ? '*' : self.origin);
  function show() { el.roleM.hidden = el.roleV.hidden = !running; el.at.hidden = running; el.run.textContent = running ? 'Зупинити' : 'Пройти від початку'; el.night.setAttribute('aria-pressed', night); if (ready && !running) post({ def: D, at }); }
  function run() { if (running) { running = false; return show(); } try { const def = C.clean(D, () => true); running = true; show(); el.roleM.disabled = el.roleV.disabled = true; post({ run: true, def }); } catch (e) { el.err.textContent = say(e); } }
  function role(k) { post({ go: k }); }
  addEventListener('message', e => { if (e.source !== el.frame?.contentWindow || e.origin !== self.origin) return; if (e.data.ready) { ready = true; show(); fit(); } if (e.data.made) el.roleM.disabled = el.roleV.disabled = false; });
  const look = (k, x) => { at = k === 'screen' ? { k, id: x } : { k, s: x }; running = false; places(); show(); };

  /* ---------- елементи керування ---------- */
  const cid = p => 'e-' + p.replace(/\./g, '-'), box = (p, label, ctl, help) => h('label', { class: 'c', for: cid(p) }, h('span', null, label), ctl, help && h('small', null, help));
  const text = (p, label, o = {}) => box(p, label, h(o.rows ? 'textarea' : 'input', { id: cid(p), rows: o.rows || null, placeholder: o.ph || null, maxlength: o.max || null, value: dig(D, p) ?? '', 'data-var': o.plain ? null : '1', onfocus: e => { lastText = e.target; o.focus?.(); }, oninput: e => edit(p, e.target.value) }), o.help);
  const num = (p, label, o = {}) => box(p, label, h('input', { id: cid(p), type: 'number', inputmode: 'numeric', min: o.min, max: o.max, placeholder: o.ph || null, value: dig(D, p) ?? '', oninput: e => edit(p, e.target.value === '' ? null : +e.target.value) }), o.help);
  const tick = (p, label, o = {}) => h('label', { class: 't', for: cid(p) }, h('input', { type: 'checkbox', id: cid(p), checked: !!dig(D, p), onchange: e => o.redraw ? act(() => put(p, e.target.checked)) : edit(p, e.target.checked) }), h('span', null, label));
  const pick = (p, label, opts, o = {}) => box(p, label, h('select', { id: cid(p), onchange: e => { const v = e.target.value; o.on ? act(() => o.on(v)) : o.redraw ? act(() => put(p, v)) : edit(p, v); } }, opts.map(([v, t]) => { const x = h('option', { value: v }, t); x.selected = String(o.val ?? dig(D, p) ?? '') === String(v); return x; })), o.help);
  const range = (p, label, min, max, unit, then) => { const out = h('small', null, (dig(D, p) ?? 0) + unit); return h('label', { class: 'c', for: cid(p) }, h('span', null, label, ' ', out), h('input', { type: 'range', id: cid(p), min, max, value: dig(D, p) ?? 0, oninput: e => { edit(p, +e.target.value); out.textContent = e.target.value + unit; then?.(); } })); };
  const color = (p, label) => h('label', null, h('input', { type: 'color', id: cid(p), value: dig(D, p), oninput: e => { edit(p, e.target.value); warn(); } }), label);
  const own = () => D.screens.flatMap(s => s.fields).filter(f => f.type !== 'info');
  const vars = (extra = []) => { const list = [...own().filter(f => !f.right && f.show !== 'none'), ...extra]; return h('div', { class: 'vars' }, h('span', null, 'Вставити відповідь у текст:'), list.map(f => h('button', { type: 'button', title: `{${f.id}}`, onpointerdown: e => e.preventDefault(), onclick: () => { const t = lastText; if (!t?.isConnected || !t.dataset.var) return; t.setRangeText(`{${f.id}}`, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); } }, f.short || f.label || f.id))); };
  const freeId = (pre, used) => { let n = 1; while (used.includes(pre + n)) n++; return pre + n; }, ids = () => [...D.screens.flatMap(s => s.fields), ...D.her.fields].map(f => f.id);
  const swap = (a, i, d) => { [a[i], a[i + d]] = [a[i + d], a[i]]; };
  function item(open, toggle, name, sub, a, i, kill, copy, body) {
    const ic = (t, l, job, off) => h('button', { type: 'button', class: 'ic', 'aria-label': `${l}: ${name}`, title: l, disabled: off, onclick: () => act(job) }, t);
    return h('div', { class: 'item' + (open ? ' open' : '') }, h('div', { class: 'head' }, h('button', { type: 'button', 'aria-expanded': String(open), onclick: toggle }, h('span', null, name || 'Без назви', sub && h('small', null, sub))), ic('↑', 'Вище', () => swap(a, i, -1), !i), ic('↓', 'Нижче', () => swap(a, i, 1), i === a.length - 1), ic('⧉', 'Копія', copy), twice({ class: 'ic', 'aria-label': 'Прибрати: ' + name, title: 'Прибрати' }, '✕', 'Прибрати?', () => act(kill))), open && h('div', { class: 'body' }, body()));
  }

  /* ---------- поля ---------- */
  const SHOW = [['her', 'Отримувач одразу'], ['yes', 'Отримувач, лише після згоди'], ['none', 'Ніхто, не зберігати']];
  function rename(f, to) { // код поля стоїть у текстах, умовах і кружках: міняємо всюди
    const old = f.id; to = to.trim(); if (!/^[a-zA-Z]\w{0,23}$/.test(to) || ids().includes(to)) { el.err.textContent = `Код «${to}» не підходить: лише латиниця й цифри, без повторів.`; return later(); }
    remember('id' + to); f.id = to; const walk = o => { for (const k in o) if (typeof o[k] === 'string') o[k] = o[k].replaceAll(`{${old}}`, `{${to}}`); else if (o[k]) walk(o[k]); }; walk(D); D.screens.forEach(s => { if (s.if?.f === old) s.if.f = to; }); for (const k of ['his', 'her']) D.circle[k] = D.circle[k].map(x => x === old ? to : x); if (D.status.count === old) D.status.count = to; openF.delete(old); openF.add(to); changed(); later();
  }
  function fieldBody(f, p, mine) {
    const T = f.type, many = T === 'choice' || T === 'multi', quiz = mine && (T === 'text' || T === 'choice');
    return [text(p + '.label', T === 'info' ? 'Текст' : 'Питання або назва поля', { rows: 1, plain: true }),
      h('div', { class: 'g2' }, pick(p + '.type', 'Тип', Object.entries(C.TYPES), { on: v => { f.type = v; if (v === 'contact') f.opts = [...C.WAYS]; else if (v === 'choice' || v === 'multi') f.opts = T === 'contact' || !f.opts?.length ? ['Так', 'Ні'] : f.opts; delete f.right; delete f.max; delete f.min; f.show = v === 'contact' ? 'yes' : v === 'check' ? 'none' : 'her'; } }), T !== 'info' && text(p + '.hint', 'Підказка біля назви', { plain: true, ph: 'за бажанням' })),
      many && box(p + '.opts', 'Варіанти, кожен з нового рядка', h('textarea', { id: cid(p + '.opts'), rows: 4, value: f.opts.join('\n'), oninput: e => edit(p + '.opts', e.target.value.split('\n')), onchange: () => { put(p + '.opts', f.opts.map(x => x.trim()).filter(Boolean)); changed(); later(); } })),
      T === 'contact' && h('fieldset', { class: 'c' }, h('legend', null, 'Які способи дозволити'), C.WAYS.map((w, i) => h('label', { class: 't' }, h('input', { type: 'checkbox', id: cid(p + '.w' + i), checked: f.opts.includes(w), onchange: e => edit(p + '.opts', C.WAYS.filter(x => x === w ? e.target.checked : f.opts.includes(x))) }), w))),
      ['text', 'long', 'number', 'email', 'phone', 'contact'].includes(T) && text(p + '.ph', 'Приклад усередині поля', { plain: true }),
      h('div', { class: 'g2' }, (T === 'text' || T === 'long') && num(p + '.max', 'Найбільше знаків', { min: 1, max: T === 'long' ? 2000 : 300, ph: T === 'long' ? '600' : '100' }), T === 'number' && [num(p + '.min', 'Від'), num(p + '.max', 'До')], T === 'birth' && num(p + '.min', 'Найменший вік', { min: 18, max: 99, ph: '18', help: 'Не менше 18' })),
      quiz && h('div', { class: 'g2' }, T === 'text' ? text(p + '.right', 'Правильна відповідь', { plain: true, help: 'Якщо вказати, далі не пустить без неї' }) : pick(p + '.right', 'Правильна відповідь', [['', 'Немає, підійде будь-яка'], ...f.opts.filter(Boolean).map(o => [o, o])]), text(p + '.wrong', 'Якщо помилились', { plain: true, ph: C.UI.eWrong[0] })),
      T !== 'info' && [mine && T !== 'check' && h('div', { class: 'g2' }, pick(p + '.show', 'Хто побачить відповідь', SHOW, { redraw: true, val: f.show || (T === 'contact' ? 'yes' : 'her') }), text(p + '.short', 'Коротка назва для отримувача', { plain: true, ph: f.label })),
        tick(p + '.req', 'Обов’язкове')], tick(p + '.half', 'Пів ширини, щоб два поля стали поруч'), mine && !['info', 'check', 'long'].includes(T) && f.show !== 'none' && tick(p + '.row', 'Показати рядком у списку на сторінці отримувача'),
      T !== 'info' && box(p + '.id', 'Код для текстів', h('input', { id: cid(p + '.id'), value: f.id, spellcheck: 'false', onchange: e => rename(f, e.target.value) }), `У текстах пишеться як {${f.id}}`)];
  }
  function fields(list, p, mine) {
    const add = h('select', { 'aria-label': 'Тип нового поля', id: cid(p + '.add') }, Object.entries(C.TYPES).map(([k, t]) => h('option', { value: k }, t)));
    return [list.map((f, i) => { const isOpen = openF.has(f.id), marks = [C.TYPES[f.type], f.req && 'обов’язкове', f.right && 'з правильною відповіддю'].filter(Boolean).join(', '); return item(isOpen, () => { isOpen ? openF.delete(f.id) : openF.add(f.id); pane(); }, f.label, marks, list, i, () => { list.splice(i, 1); D.screens.forEach(s => { if (s.if?.f === f.id) s.if = null; }); for (const k of ['his', 'her']) D.circle[k] = D.circle[k].filter(x => x !== f.id); if (D.status.count === f.id) D.status.count = ''; }, () => { const id = freeId('p', ids()); list.splice(i + 1, 0, { ...structuredClone(f), id }); openF.add(id); }, () => fieldBody(f, `${p}.${i}`, mine)); }),
      h('div', { class: 'add' }, add, h('button', { type: 'button', onclick: () => act(() => { const t = add.value, id = freeId('p', ids()); list.push({ id, type: t, label: t === 'info' ? 'Новий текст' : 'Нове питання', row: true, show: t === 'contact' ? 'yes' : t === 'check' ? 'none' : 'her', ...(t === 'choice' || t === 'multi' ? { opts: ['Так', 'Ні'] } : t === 'contact' ? { opts: [...C.WAYS] } : {}) }); openF.add(id); }) }, 'Додати поле'))];
  }

  /* ---------- вкладки ---------- */
  const PANES = {
    screens() {
      const newS = (x = {}) => { const id = freeId('s', D.screens.map(s => s.id)); D.screens.push({ id, title: 'Новий екран', lead: '', note: '', next: '', seconds: 0, pct: null, if: null, fields: [], ...x }); openS.add(id); at = { k: 'screen', id }; };
      return [vars(), D.screens.map((s, i) => {
        const isOpen = openS.has(s.id), p = `screens.${i}`, before = D.screens.slice(0, i).flatMap(x => x.fields).filter(f => f.type === 'choice'), cf = before.find(f => f.id === s.if?.f);
        const sub = [s.fields.length ? `полів: ${s.fields.length}` : 'без полів', s.seconds > 0 && `відлік ${s.seconds} с`, s.if && 'за умовою'].filter(Boolean).join(', ');
        return item(isOpen, () => { if (isOpen) openS.delete(s.id); else { openS.add(s.id); look('screen', s.id); } pane(); }, `${i + 1}. ${s.title}`, sub, D.screens, i, () => { if (D.screens.length < 2) { queueMicrotask(() => { el.err.textContent = 'Потрібен хоча б один екран.'; }); return; } const gone = s.fields.map(f => f.id); D.screens.splice(i, 1); D.screens.forEach(x => { if (gone.includes(x.if?.f)) x.if = null; }); for (const k of ['his', 'her']) D.circle[k] = D.circle[k].filter(x => !gone.includes(x)); if (at.id === s.id) at = { k: 'screen', id: D.screens[0].id }; },
          () => { const id = freeId('s', D.screens.map(x => x.id)), used = ids(), c = structuredClone(s); c.id = id; c.fields.forEach(f => { f.id = freeId('p', used); used.push(f.id); }); D.screens.splice(i + 1, 0, c); openS.add(id); at = { k: 'screen', id }; },
          () => [text(p + '.title', 'Заголовок', { rows: 1, focus: () => at.id !== s.id && look('screen', s.id) }), text(p + '.lead', 'Текст під заголовком', { rows: 2 }), h('h3', null, 'Поля'), fields(s.fields, p + '.fields', true), h('h3', null, 'Низ екрана й поведінка'), text(p + '.note', 'Дрібний текст унизу', { rows: 1 }),
            h('div', { class: 'g2' }, text(p + '.next', 'Кнопка', { plain: true, ph: 'сама: «Далі» або «Створити запит»' }), num(p + '.pct', 'Прогрес, %', { min: 0, max: 99, ph: 'сам порахує' }), num(p + '.seconds', 'Відлік, секунд', { min: 0, max: 120, help: '0: без відліку' })),
            before.length > 0 && h('div', { class: 'c' }, h('span', null, 'Коли показувати цей екран'), h('div', { class: 'cond' }, h('select', { id: cid(p + '.if.f'), 'aria-label': 'Умова: питання', onchange: e => act(() => { s.if = e.target.value ? { f: e.target.value, is: 0 } : null; }) }, [['', 'Завжди'], ...before.map(f => [f.id, f.label])].map(([v, t]) => { const x = h('option', { value: v }, t); x.selected = (s.if?.f || '') === v; return x; })), cf && h('select', { id: cid(p + '.if.is'), 'aria-label': 'Умова: відповідь', onchange: e => act(() => { s.if.is = +e.target.value; }) }, cf.opts.map((t, n) => { const x = h('option', { value: n }, 'якщо: ' + t); x.selected = s.if.is === n; return x; }))))]);
      }), h('div', { class: 'add' }, h('button', { type: 'button', class: 'go', onclick: () => act(() => newS()) }, 'Додати екран'), h('button', { type: 'button', onclick: () => act(() => newS({ title: 'Хвилинку', seconds: 10 })) }, 'Паузу з відліком'), h('button', { type: 'button', onclick: () => act(() => { const id = freeId('p', ids()); newS({ title: 'Невеликий тест', fields: [{ id, type: 'text', label: 'Питання', right: 'відповідь', req: true, row: true }] }); openF.add(id); }) }, 'Тест із відповіддю'))];
    },
    her: () => [vars(D.her.fields.filter(f => f.type !== 'check' && f.type !== 'info')), h('h2', null, 'Коли відкриває посилання'), text('her.title', 'Заголовок', { rows: 1, focus: () => look('v', 'seen') }), text('her.lead', 'Текст', { rows: 1 }), h('div', { class: 'g2' }, text('her.no', 'Кнопка відмови', { plain: true }), text('her.yes', 'Кнопка згоди', { plain: true })), text('her.note', 'Дрібний текст', { rows: 1 }),
      h('h2', null, 'Що питаємо, коли погоджується'), fields(D.her.fields, 'her.fields', false), text('her.submit', 'Кнопка підтвердження', { plain: true, focus: () => look('v', 'ask') }), h('h2', null, 'Після згоди'), text('her.yesTitle', 'Заголовок', { rows: 1, focus: () => look('v', 'yes') }), text('her.yesText', 'Текст', { rows: 1 }), text('her.yesNote', 'Дрібний текст', { rows: 1 }), text('her.mind', 'Кнопка «передумати»', { plain: true }), h('h2', null, 'Після відмови'), text('her.noTitle', 'Заголовок', { rows: 1, focus: () => look('v', 'no') }), text('her.noText', 'Текст', { rows: 1 })],
    status: () => [vars(D.her.fields.filter(f => f.type !== 'check' && f.type !== 'info')), h('p', { class: 'help' }, 'Тут міняються тексти й відсотки. Сам статус ставить лише справжня дія отримувача.'), [['sent', 'Запит створено'], ['seen', 'Отримувач відкрив'], ['yes', 'Отримувач погодився'], ['no', 'Отримувач відмовився']].map(([k, t]) => [h('h2', { class: 'gap' }, t), text(`status.${k}.title`, 'Заголовок', { rows: 1, focus: () => look('m', k) }), text(`status.${k}.text`, 'Текст', { rows: 2, focus: () => look('m', k) }), h('div', { class: 'g2' }, text(`status.${k}.line`, 'Підпис під смугою', { plain: true }), num(`status.${k}.pct`, 'Прогрес, %', k === 'sent' || k === 'seen' ? { min: 0, max: 99, help: '100% лише після відповіді' } : { min: 0, max: 100 }))]),
      h('h2', null, 'Історія запиту'), h('div', { class: 'g2' }, [['created', 'Створено'], ['opened', 'Відкрито'], ['answered', 'Ще чекаємо'], ['agreed', 'Згода'], ['refused', 'Відмова']].map(([k, t]) => text('status.track.' + k, t, { plain: true }))), h('h2', null, 'Відлік до зустрічі'), pick('status.count', 'Рахувати до дати з поля отримувача', [['', 'Без відліку'], ...D.her.fields.filter(f => f.type === 'datetime').map(f => [f.id, f.label])])],
    look() {
      const L = D.look, pal = (p, t) => [h('h3', null, t), h('div', { class: 'cols' }, Object.entries(C.COLORS).map(([k, n]) => color(`look.${p}.${k}`, n)))];
      const file = h('input', { type: 'file', id: 'file', accept: 'image/png,image/jpeg,image/webp', onchange: async e => { try { const url = await upload(e.target.files[0]); act(() => { L.image = url; L.scene = 'image'; }); } catch (x) { el.err.textContent = say(x); } } });
      queueMicrotask(warn);
      return [h('h2', null, 'Готові палітри'), h('div', { class: 'themes' }, Object.entries(C.THEMES).map(([n, [a, b]]) => h('button', { type: 'button', onclick: () => act(() => { L.light = { ...a }; L.dark = { ...b }; L.people.hisShirt = a.him; L.people.herShirt = a.her; }) }, h('span', { class: 'sw' }, ['sky1', 'sky2', 'sky3', 'him', 'her'].map(k => { const i = h('i'); i.style.background = a[k]; return i; })), n))), el.warn = h('p', { class: 'err' }),
        h('h2', null, 'Картинка'), pick('look.scene', 'Що показувати', [['couple', 'Намальована пара'], ['image', 'Своя картинка'], ['none', 'Нічого, лише фон']], { redraw: true }), L.scene === 'image' && box('look.image', L.image ? 'Замінити картинку' : 'Завантажити картинку', file, 'PNG, JPEG або WebP. Не ставте фото людей без їхньої згоди.'), L.scene === 'image' && L.image && range('look.imageY', 'Картинка на телефоні: вище або нижче', -250, 250, ' px', () => { if (wide) { wide = false; fit(); } }),
        L.scene === 'couple' && [h('div', { class: 'cols' }, [['hisHair', 'Його волосся'], ['hisSkin', 'Його шкіра'], ['hisShirt', 'Його одяг'], ['herHair', 'Її волосся'], ['herSkin', 'Її шкіра'], ['herShirt', 'Її одяг']].map(([k, n]) => color('look.people.' + k, n))), tick('look.beard', 'Борода'), tick('look.sun', 'Сонце позаду')],
        h('h2', { class: 'gap' }, 'Форма'), pick('look.font', 'Шрифт', [['sans', 'Звичайний'], ['round', 'Округлий'], ['serif', 'Книжковий'], ['mono', 'Як на друкарській машинці']]), range('look.round', 'Заокруглення', 0, 30, ' px'), range('look.size', 'Розмір заголовків', 80, 130, '%'), tick('look.bar', 'Смуга прогресу'), tick('look.circles', 'Кружки з літерами імен'),
        h('h2', { class: 'gap' }, 'Кольори'), pal('light', 'День'), tick('look.night', 'Вмикати нічні кольори, якщо в людини темна тема', { redraw: true }), L.night && pal('dark', 'Ніч')];
    },
    ui: () => [h('p', { class: 'help' }, 'Порожнє поле повертає стандартний текст. {n}, {all}, {min}, {expires} сайт підставляє сам.'), h('br'), Object.entries(C.UI).map(([k, [def, what]]) => text('ui.' + k, what, { plain: true, ph: def, rows: def.length > 60 ? 2 : 0 }))],
    set() {
      const names = own().filter(f => f.type === 'text' && !f.right && (f.show || 'her') === 'her').map(f => [f.id, f.label]), circ = (k, i, t) => pick(`circle.${k}.${i}`, t, [['', 'Нічого'], ...names], { val: D.circle[k][i] || '', on: v => { const a = [...D.circle[k]]; a[i] = v; D.circle[k] = a.filter(Boolean); } });
      return [vars(), h('h2', null, 'Сценарій'), text('name', 'Назва в адмінці', { plain: true }), text('slug', 'Адреса', { plain: true, help: `Сторінка відкривається за /s/${D.slug}. Головний сценарій ще й на головній.` }), num('keep', 'Скільки днів зберігати запит', { min: 1, max: 90, help: 'Після останньої зміни або після зустрічі' }), h('h2', null, 'Як виглядає посилання в месенджері'), text('title', 'Назва', { plain: true }), text('desc', 'Опис', { plain: true, rows: 1 }), text('share.text', 'Повідомлення, з яким надсилають посилання', { rows: 1 }), tick('share.telegram', 'Кнопка Telegram'), tick('share.viber', 'Кнопка Viber'), tick('share.whatsapp', 'Кнопка WhatsApp'),
        h('h2', { class: 'gap' }, 'Кружки з літерами'), h('div', { class: 'g2' }, circ('his', 0, 'Перший кружок'), circ('his', 1, 'Друга літера'), circ('her', 0, 'Другий кружок'), circ('her', 1, 'Друга літера')), h('p', { class: 'help' }, 'Після відмови зберігаються лише перші імена з кружків, решта стирається.')];
    },
  };
  function pane() {
    const y = el.shown === tab ? el.pane.scrollTop : 0, focus = document.activeElement?.id; el.shown = tab; el.tabs.replaceChildren(...Object.entries(TABS).map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; if (k === 'her') look('v', 'seen'); if (k === 'status') look('m', 'sent'); if (k === 'screens' && at.k !== 'screen') look('screen', D.screens[0].id); pane(); } }, t)));
    el.pane.replaceChildren(...[PANES[tab]()].flat(9).filter(x => x && x !== true)); el.pane.scrollTop = y; if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  }
  const lum = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0);
  function warn() { if (!el.warn?.isConnected) return; const bad = []; for (const [k, t] of [['light', 'вдень'], ['dark', 'вночі']]) { if (k === 'dark' && !D.look.night) continue; const p = D.look[k]; for (const [a, b, n] of [['ink', 'sheet', 'текст на картці'], ['ink', 'bg', 'текст у полях'], ['mute', 'sheet', 'другорядний текст'], ['btnInk', 'btn', 'текст кнопки']]) { const [x, y] = [lum(p[a]), lum(p[b])].sort((m, n) => n - m); if ((x + .05) / (y + .05) < 4.5) bad.push(`${n} ${t}`); } } el.warn.textContent = bad.length ? `Погано читається: ${bad.join(', ')}.` : ''; }
  async function upload(f) { // зменшуємо в браузері: сторінка легша, а з фото зникають координати зйомки
    if (!f) throw new Error('type'); let img; try { img = await createImageBitmap(f); } catch { throw new Error('type'); }
    const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = h('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); return (await api('image', b, 'image/jpeg')).url;
  }
  home();
})();
