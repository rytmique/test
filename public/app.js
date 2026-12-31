// Показує будь-який сценарій із core.js: форму, сторінку відправника, сторінку отримувача.
(() => {
  const C = self.Core, $ = id => document.getElementById(id), DAY = C.DAY;
  const BASE = new URL('.', document.currentScript.src), PREVIEW = location.hash === '#preview' && parent !== window;
  const M = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const night = matchMedia('(prefers-color-scheme:dark)');
  let D, ver, raw = {}, cur, timer, poll, link = null, req = null, here = PREVIEW ? '' : location.hash, lab = null, dark = null;

  /* ---------- дрібне ---------- */
  function h(tag, p, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(p || {})) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on') || k === 'value' || k === 'checked') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.flat(9).filter(x => x != null && x !== false && x !== '')); return e;
  }
  const two = n => String(n).padStart(2, '0'), word = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
  const when = (t, long) => new Date(t).toLocaleString('uk-UA', { day: 'numeric', month: 'long', ...(long && { weekday: 'long' }), hour: '2-digit', minute: '2-digit' });
  const day = t => new Date(t).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
  const localTime = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`; };
  // У приватному режимі доступ до сховища може кидати помилку, а в перегляді воно не потрібне.
  const mem = (box, k, v) => { if (PREVIEW) return null; try { const s = box(); if (v === undefined) return JSON.parse(s.getItem(k)); if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch { return null; } };
  const session = () => sessionStorage, local = () => localStorage;
  const go = hash => { if (PREVIEW) { here = hash; route(); } else if (location.hash === hash || (!hash && !location.hash)) route(); else location.hash = hash; };

  const NET = { often: 'Забагато спроб. Зачекайте трохи й повторіть.', full: 'Зараз не можемо прийняти новий запит. Спробуйте пізніше.', net: 'Немає зв’язку з сайтом. Перевірте інтернет і спробуйте ще раз.', old: 'Сторінку щойно оновили. Перезавантажте її, введене збережеться.', off: 'Зараз нові запити не приймаються.' };
  const problem = e => NET[e.message] || 'На сайті сталася помилка. Спробуйте ще раз.';
  async function api(name, data) {
    if (lab) try { return structuredClone(lab.pub[name](structuredClone(data))); } catch (e) { throw Object.assign(new Error(e.message), e.more); }
    let res, out;
    try { res = await fetch(new URL('api/' + name, BASE), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); out = await res.json(); } catch { throw new Error('net'); }
    if (!res.ok) throw Object.assign(new Error(out.error), out);
    return out;
  }

  /* ---------- вигляд ---------- */
  const lum = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0);
  const ink = c => 1.05 / (lum(c) + .05) >= 4.4 ? '#ffffff' : '#17131e'; // білий текст лише там, де його видно
  function look() {
    const L = D.look, isDark = dark ?? (L.night && night.matches), p = isDark ? L.dark : L.light, s = document.documentElement.style;
    for (const [k, v] of Object.entries({ ...p, ...L.people })) s.setProperty('--' + k, v);
    s.setProperty('--himInk', ink(p.him)); s.setProperty('--herInk', ink(p.her)); s.setProperty('--font', C.FONTS[L.font]); s.setProperty('--r', L.round + 'px'); s.setProperty('--size', L.size / 100);
    s.setProperty('--blend', lum(p.sheet) < .2 ? 'screen' : 'multiply'); s.colorScheme = lum(p.sheet) < .2 ? 'dark' : 'light';
    document.body.dataset.scene = L.scene; document.body.dataset.pair = L.circles ? 'on' : 'off'; $('load').hidden = !L.bar;
    const box = $('scene'), svg = box.querySelector('svg'); let img = box.querySelector('img');
    box.hidden = L.scene === 'none'; svg.toggleAttribute('hidden', L.scene !== 'couple'); svg.querySelector('.beard').toggleAttribute('hidden', !L.beard); svg.querySelector('.sun').toggleAttribute('hidden', !L.sun);
    if (L.scene === 'image') { if (!img) box.append(img = h('img', { alt: '' })); if (img.getAttribute('src') !== L.image) { img.onload = place; img.src = L.image; } place(); } else img?.remove();
  }
  // На телефоні картинку можна посунути. Якщо вона нижча за своє місце, зверху чи знизу відкривається фон, тож край робимо м'яким.
  function place() {
    const img = $('scene').querySelector('img'), s = img?.style; if (!s || !img.naturalWidth) return;
    const W = $('scene').clientWidth, H = $('scene').clientHeight, y = D.look.imageY || 0; if (innerWidth >= 1000) { s.objectPosition = s.maskImage = s.webkitMaskImage = ''; return; }
    const tall = Math.max(H, W * img.naturalHeight / img.naturalWidth), top = y - (tall - H) / 2, end = Math.min(H, top + tall);
    s.objectPosition = `50% calc(50% + ${y}px)`; s.maskImage = s.webkitMaskImage = `linear-gradient(${top > 0 ? `transparent ${top}px,#000 ${top + 36}px` : '#000 0'},#000 ${Math.min(H * .6, end - 90)}px,transparent ${end}px)`;
  }
  addEventListener('resize', () => D && place());
  night.addEventListener('change', () => D && look());

  /* ---------- підстановка відповідей у тексти: {name} ---------- */
  const allFields = () => [...D.screens.flatMap(s => s.fields), ...D.her.fields];
  function say(f, v) {
    if (v == null) return '';
    switch (f.type) {
      case 'choice': return f.opts[v] ?? ''; case 'multi': return v.map(i => f.opts[i]).join(', '); case 'contact': return `${v.way}, ${v.to}`; case 'check': return 'Так';
      case 'birth': return `${v} ${word(v, 'рік', 'роки', 'років')}`; case 'datetime': return when(v, true); case 'date': return new Date(v + 'T12:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }); default: return String(v);
    }
  }
  function tx(text, vals = {}) {
    const f = Object.fromEntries(allFields().map(x => [x.id, x]));
    return (text || '').replace(/\{(\w+)\}/g, (all, k) => f[k] ? say(f[k], vals[k]) : all).replace(/ *\( *\)/g, '').replace(/ +([,.!?:;])/g, '$1').replace(/,(?=[,.])/g, '').replace(/ {2,}/g, ' ').trim(); // прибираємо сліди порожніх відповідей
  }
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (a, k) => k in o ? o[k] : a);

  /* ---------- каркас ---------- */
  function prog(x, line = '') { x = Math.round(x); $('bar').style.width = x + '%'; $('pct').textContent = x + '%'; $('load').setAttribute('aria-valuenow', x); $('line').textContent = line; }
  function pair(vals, state) {
    const a = ids => ids.map(k => (vals[k] || '')[0] || '').join('').toUpperCase();
    $('i1').textContent = a(D.circle.his) || D.ui.you; $('i2').textContent = a(D.circle.her) || D.ui.who; $('app').toggleAttribute('data-ok', state === 'yes'); $('app').toggleAttribute('data-near', state !== 'first');
  }
  function put(node, same) {
    $('view').replaceChildren(node); if (same || (PREVIEW && !lab)) return;
    scrollTo(0, 0); node.querySelector('h1')?.focus({ preventScroll: true });
  }
  const title = t => h('h1', { tabindex: -1 }, t), para = (cls, t) => t && h('p', { class: cls }, t);
  const rows = (list, cls) => { list = list.filter(r => r[1]); return list.length ? h('dl', { class: cls }, list.map(([k, t, href]) => h('div', null, h('dt', null, k), h('dd', null, href ? h('a', { href }, t) : t)))) : null; };
  const failOf = b => b.closest('.sheet').querySelector('.fail');
  async function busy(btn, job) { // кнопка чекає на відповідь: подвійний клік не створить двох запитів
    const out = failOf(btn); btn.disabled = true; out.textContent = '';
    try { await job(); } catch (e) { if (e.message === 'gone') gone(); else if (!e.shown) out.textContent = problem(e); }
    btn.disabled = false;
  }
  async function copy(btn, text) {
    const old = btn.dataset.t ??= btn.textContent; let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { const t = h('textarea', { value: text }); document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); btn.focus(); }
    btn.textContent = ok ? D.ui.copied : 'Скопіюйте вручну'; setTimeout(() => { btn.textContent = old; }, 2000);
  }
  function twice(label, cls, job) { // незворотні дії просять натиснути вдруге
    let t; const b = h('button', { type: 'button', class: cls }, label), off = () => { b.textContent = label; b.classList.remove('sure'); clearTimeout(t); };
    b.onclick = () => { if (b.classList.contains('sure')) { off(); return busy(b, () => job(b)); } b.classList.add('sure'); b.textContent = D.ui.sure; t = setTimeout(off, 5000); };
    return b;
  }

  /* ---------- поля ---------- */
  const TO = { Telegram: 'Телефон або @нікнейм у Telegram', WhatsApp: 'Номер WhatsApp', Viber: 'Номер Viber', Email: 'Email', SMS: 'Номер телефону', 'Дзвінок': 'Номер телефону' };
  const eid = f => 'f-' + f.id;
  function clean(f, r) { // те, що введено на екрані → значення для core.value
    if (f.type === 'birth') {
      if (!r || !(r.d || r.m || r.y)) return null; const d = +r.d, m = +r.m, y = +r.y, t = new Date(y, m - 1, d), now = new Date();
      if (!d || !m || !(y >= 1900) || t.getDate() !== d || t.getMonth() !== m - 1 || t > now) return 'ні';
      return now.getFullYear() - y - (now < new Date(now.getFullYear(), m - 1, d) ? 1 : 0);
    }
    if (f.type === 'number') return r ? Number(String(r).replace(',', '.')) : null;
    if (f.type === 'datetime') return r ? new Date(r).getTime() : null;
    if (f.type === 'contact') return { way: r?.way ?? f.opts[0], to: r?.to ?? '' };
    return r ?? null;
  }
  const valsOf = (list, src) => { const o = {}; for (const f of list) { const v = clean(f, src[f.id]); if (v !== null && v !== '' && !(f.type === 'contact' && !v.to)) o[f.id] = v; } return o; };
  function mark(f, msg) { const p = $(eid(f) + 'E'); if (!p) return; p.textContent = msg || ''; p.parentNode.querySelectorAll('input,select,textarea').forEach(x => x.setAttribute('aria-invalid', !!msg)); }
  const explain = (f, why) => why === 'eWrong' && f.wrong ? f.wrong : fmt(D.ui[why] || D.ui.eRequired, { min: f.min ?? '' });
  function check(list, src) { let ok = true; for (const f of list) try { C.value(f, clean(f, src[f.id])); mark(f, ''); } catch (e) { mark(f, explain(f, e.why)); ok = false; } if (!ok) $('view').querySelector('[aria-invalid=true]')?.focus(); return ok; }

  function field(f, src, changed) {
    const id = eid(f), val = src[f.id], set = v => { src[f.id] = v; mark(f, ''); changed?.(); }, half = f.half ? ' half' : '';
    if (f.type === 'info') return h('p', { class: 'info' + half }, f.label);
    const lab = [f.label, f.hint && h('i', null, ` — ${f.hint}`)], err = h('p', { class: 'err', id: id + 'E' }), desc = { id, 'aria-describedby': id + 'E' };
    const wrap = (...x) => h('div', { class: 'f' + half }, h('label', { for: id }, lab), x, err), group = (cls, ...x) => h('fieldset', { class: cls + half, 'aria-describedby': id + 'E' }, h('legend', null, lab), x, err);
    const input = p => h('input', { ...desc, value: val ?? '', oninput: e => set(e.target.value), ...p });
    const option = (type, i, on, text, pick) => h('label', null, h('input', { type, name: id, id: id + i, checked: on, onchange: pick }), text);
    switch (f.type) {
      case 'text': return wrap(input({ maxlength: f.max, placeholder: f.ph || null }));
      case 'long': return wrap(h('textarea', { ...desc, maxlength: f.max, placeholder: f.ph || null, value: val ?? '', oninput: e => set(e.target.value) }));
      case 'number': return wrap(input({ inputmode: 'decimal', maxlength: 12, placeholder: f.ph || null }));
      case 'email': return wrap(input({ type: 'email', maxlength: 100, placeholder: f.ph || null }));
      case 'phone': return wrap(input({ type: 'tel', maxlength: 30, placeholder: f.ph || null }));
      case 'date': return wrap(input({ type: 'date' }));
      case 'datetime': return wrap(input({ type: 'datetime-local', min: localTime(Date.now()), max: localTime(Date.now() + 364 * DAY) }));
      case 'birth': { const r = val || {}, upd = (k, v) => set({ ...(src[f.id] || {}), [k]: v }); return group('', h('div', { class: 'dob' },
        h('input', { id, inputmode: 'numeric', maxlength: 2, placeholder: 'День', 'aria-label': 'День', value: r.d ?? '', oninput: e => upd('d', e.target.value) }),
        h('select', { 'aria-label': 'Місяць', id: id + 'm', onchange: e => upd('m', e.target.value) }, h('option', { value: '' }, 'Місяць'), M.map((n, i) => { const o = h('option', { value: String(i + 1) }, n); o.selected = +r.m === i + 1; return o; })),
        h('input', { id: id + 'y', inputmode: 'numeric', maxlength: 4, placeholder: 'Рік', 'aria-label': 'Рік', value: r.y ?? '', oninput: e => upd('y', e.target.value) }))); }
      case 'choice': return group('list', h('div', { class: 'ways' }, f.opts.map((o, i) => option('radio', i, val === i, o, () => set(i)))));
      case 'multi': return group('list', h('div', { class: 'ways' }, f.opts.map((o, i) => option('checkbox', i, val?.includes(i), o, e => { const s = new Set(src[f.id] || []); e.target.checked ? s.add(i) : s.delete(i); set([...s]); }))));
      case 'check': return h('div', { class: 'f' + half }, h('label', { class: 'check', for: id }, h('input', { ...desc, type: 'checkbox', checked: !!val, onchange: e => set(e.target.checked) }), h('span', null, lab)), err);
      case 'contact': {
        const now = () => ({ way: f.opts[0], to: '', ...src[f.id] }), name = h('label', { for: id }, TO[now().way]), to = h('input', { ...desc, type: now().way === 'Email' ? 'email' : now().way === 'Telegram' ? 'text' : 'tel', maxlength: 100, placeholder: f.ph || null, value: now().to, oninput: e => set({ ...now(), to: e.target.value }) });
        return group('list', f.opts.length > 1 && h('div', { class: 'ways' }, f.opts.map((w, i) => option('radio', i, now().way === w, w, () => { set({ ...now(), way: w }); name.textContent = TO[w]; to.type = w === 'Email' ? 'email' : w === 'Telegram' ? 'text' : 'tel'; }))), h('div', { class: 'to' }, name, to));
      }
    }
  }

  /* ---------- форма: екран за екраном ---------- */
  const flat = () => D.screens.flatMap(s => s.fields), vals = () => valsOf(flat(), raw), path = () => C.visible(D.screens, vals());
  const isPause = s => s.seconds > 0 && !s.fields.some(f => f.type !== 'info');
  const draft = () => mem(session, 'draft', { slug: D.slug, raw, cur });
  function about() { // цей текст складається сам із налаштувань полів, тому завжди правдивий
    const by = k => flat().filter(f => f.type !== 'info' && f.type !== 'check' && !f.quiz && f.show === k).map(f => f.short || f.label).join(', '), who = D.ui.recipient, birth = flat().some(f => f.type === 'birth' && f.show !== 'none');
    return h('details', null, h('summary', null, D.ui.privacy), h('div', { class: 'in' },
      [by('her') && `${who} побачить: ${by('her')}.`, by('yes') && `Лише після згоди: ${by('yes')}.`, by('none') && `Ніхто не побачить і ми не збережемо: ${by('none')}.`, birth && 'Дату народження не зберігаємо, тільки вік.', 'Після відмови все, крім імен, одразу стирається.',
        `Запит зникає сам через ${D.keep} ${word(D.keep, 'день', 'дні', 'днів')} після останньої зміни або після зустрічі. Видалити його раніше можуть обоє.`].filter(Boolean).map(t => h('p', null, t))));
  }
  function screen(id, same) {
    clearInterval(timer); const list = path(), i = Math.max(0, list.findIndex(s => s.id === id)), s = list[i], steps = list.filter(x => !isPause(x)), pause = isPause(s), prev = list.slice(0, i).reverse().find(x => !isPause(x)), v = vals();
    cur = s.id; if (!PREVIEW) draft(); pair(v, i ? 'form' : 'first');
    const base = s.pct ?? 10 + (D.status.sent.pct - 10) * i / list.length; prog(base);
    const label = () => s.next || (path().at(-1)?.id === s.id ? D.ui.finish : D.ui.next), next = h('button', null, label()), fail = h('p', { class: 'fail', role: 'alert' }), sec = s.seconds > 0 && h('div', { class: 'sec', 'aria-hidden': 'true' }, String(s.seconds)); let left = s.seconds > 0, ready = pause;
    const last = mem(local, 'last'), form = h('form', { class: 'sheet', novalidate: true, autocomplete: 'off', onsubmit: e => { e.preventDefault(); submit(); } },
      !pause && steps.length > 1 && para('where', fmt(D.ui.step, { n: steps.indexOf(s) + 1, all: steps.length })), title(tx(s.title, v)), para('lead', tx(s.lead, v)), sec,
      h('div', { class: 'fields' }, s.fields.map(f => field(f, raw, () => { pair(vals(), i ? 'form' : 'first'); draft(); next.textContent = label(); }))), !i && about(),
      h('div', { class: 'go', hidden: pause }, prev && h('button', { type: 'button', class: 'back', onclick: () => screen(prev.id) }, D.ui.back), next), fail, para('note', tx(s.note, v)));
    const box = h('div', null, !i && last && /^#m\./.test(last.hash) && h('p', { class: 'last' }, D.ui.have, ' ', h('a', { href: last.hash }, last.name || 'відкрити')), form); put(box, same);
    const wrong = (f, why) => { mark(f, explain(f, why)); box.querySelector('[aria-invalid=true]')?.focus(); throw Object.assign(new Error('field'), { shown: true }); };
    function submit() {
      if (PREVIEW && !lab) return; if (!check(s.fields, raw)) return;
      busy(next, async () => {
        for (const f of s.fields) if (f.quiz && !(await api('check', { ver, f: f.id, val: clean(f, raw[f.id]) })).ok) wrong(f, 'eWrong');
        ready = true; if (left) return; await forward();
      }).then(() => { if (ready && left && !pause) { next.disabled = true; next.textContent = D.ui.accepted; } });
    }
    async function forward() {
      const now = path(), to = now[now.findIndex(x => x.id === s.id) + 1]; if (to) return screen(to.id);
      let r; try { r = await api('create', { ver, vals: vals() }); } catch (e) {
        if (e.message !== 'field') throw e; const bad = path().find(x => x.fields.some(f => f.id === e.where)); if (!bad) throw e;
        screen(bad.id); mark(bad.fields.find(f => f.id === e.where), explain(bad.fields.find(f => f.id === e.where), e.why)); throw Object.assign(e, { shown: true });
      }
      const hash = `#m.${r.id}.${r.key}`; mem(local, 'last', { hash, name: C.tidy(raw[D.circle.her[0]] || '') || D.title }); mem(session, 'draft', null); raw = {}; cur = null; go(hash);
    }
    if (left && !(PREVIEW && !lab)) {
      const t0 = Date.now(); timer = setInterval(() => {
        const p = (Date.now() - t0) / 1000; sec.textContent = Math.max(0, Math.ceil(s.seconds - p)); if (p < s.seconds) return;
        clearInterval(timer); left = false; if (!ready) return; ready = false;
        const btn = next; btn.disabled = false; btn.textContent = label(); busy(btn, forward).then(() => { if (fail.textContent) btn.parentNode.hidden = false; }); // не вийшло: показуємо кнопку, щоб повторити
      }, 100);
    }
  }

  /* ---------- сторінка запиту ---------- */
  function count(t) {
    const w = [['день', 'дні', 'днів'], ['година', 'години', 'годин'], ['хвилина', 'хвилини', 'хвилин']], box = h('div', { class: 'left', role: 'timer' }, w.map(() => h('div', null, h('b'), h('span'))));
    const tick = () => { const x = Math.max(0, Math.ceil((t - Date.now()) / 6e4)); box.hidden = !x; if (!x) clearInterval(timer); [Math.floor(x / 1440), Math.floor(x / 60) % 24, x % 60].forEach((n, i) => { box.children[i].firstChild.textContent = i ? two(n) : n; box.children[i].lastChild.textContent = word(n, ...w[i]); }); };
    clearInterval(timer); tick(); timer = setInterval(tick, 1000); return box;
  }
  function href(f, v) {
    if (f.type === 'email') return 'mailto:' + v; if (f.type === 'phone') return 'tel:' + v.replace(/[^\d+]/g, ''); if (f.type !== 'contact') return null;
    const { way, to } = v, d = to.replace(/\D/g, ''), full = to[0] === '+' || /^380\d{9}$/.test(d) ? d : /^0\d{9}$/.test(d) ? '38' + d : '';
    if (way === 'Email') return 'mailto:' + to; if (way === 'Telegram' && /[a-z]/i.test(to)) return 'https://t.me/' + to.replace('@', ''); if (way === 'SMS') return 'sms:' + (full ? '+' + full : d);
    if (way === 'Дзвінок' || !full) return 'tel:' + (full ? '+' + full : d); return { Telegram: 'https://t.me/+', WhatsApp: 'https://wa.me/', Viber: 'viber://chat?number=%2B' }[way] + full;
  }
  const facts = (list, v, ok = () => true) => list.filter(f => f.id in v && ok(f)).map(f => f.type === 'contact' ? [v[f.id].way, v[f.id].to, href(f, v[f.id])] : [f.short || f.label, say(f, v[f.id]), href(f, v[f.id])]);
  const del = () => twice(D.ui.del, 'text', async () => { await api('delete', link); forget(); stop(D.ui.deleted, D.ui.deletedText, D.ui.again); });
  const fail = () => h('p', { class: 'fail', role: 'alert' });

  function sender(r, same) {
    const S = D.status, st = S[r.state], v = { ...r.vals, ...r.re }, T = S.track, open = r.state === 'sent' || r.state === 'seen', done = r.at[r.state === 'yes' || r.state === 'no' ? r.state : ''];
    prog(st.pct, st.line); pair(r.vals, r.state);
    const url = `${location.origin}${location.pathname}#v.${link?.id || 'приклад'}.${r.her}`, text = tx(D.share.text, v), enc = encodeURIComponent, out = { target: '_blank', rel: 'noopener noreferrer' };
    const apps = [D.share.telegram && h('a', { ...out, href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}` }, 'Telegram'), D.share.viber && h('a', { href: 'viber://forward?text=' + enc(text + ' ' + url) }, 'Viber'), D.share.whatsapp && h('a', { ...out, href: 'https://wa.me/?text=' + enc(text + ' ' + url) }, 'WhatsApp')].filter(Boolean);
    put(h('section', { class: 'sheet' }, title(tx(st.title, v)), para('who', tx(st.text, v)),
      open && [h('div', { class: 'link' }, h('input', { id: 'url', readonly: true, value: url, 'aria-label': 'Посилання для отримувача', onfocus: e => e.target.select() }), h('button', { type: 'button', id: 'copy', onclick: e => copy(e.currentTarget, url) }, D.ui.copy)), apps.length > 0 && h('div', { class: 'share' }, apps)],
      r.state === 'yes' && [r.when > Date.now() && count(r.when), rows(facts(D.her.fields, r.re), 'box')],
      h('ol', { class: 'track' }, [[T.created, r.at.sent], [T.opened, r.at.seen], [r.state === 'yes' ? T.agreed : r.state === 'no' ? T.refused : T.answered, done]].map(([x, d]) => h('li', { class: d && 'on' }, x + (d ? ', ' + when(d) : '')))),
      r.state !== 'no' && h('details', null, h('summary', null, D.ui.mine), h('div', { class: 'in' }, rows(facts(flat(), r.vals)))),
      h('div', { class: 'go' }, h('button', { type: 'button', class: 'back wide', onclick: e => copy(e.currentTarget, location.href) }, D.ui.save)), para('note', fmt(D.ui.keep, { expires: day(r.expires) })), del(), fail()), same);
  }
  const mind = {}; // що вона вже ввела, поки вирішує
  function receiver(r, asking, same) {
    const H = D.her, v = { ...r.vals, ...r.re }, yes = r.state === 'yes', no = r.state === 'no', open = !yes && !no, S = D.status;
    prog(open ? S.seen.pct : S.yes.pct); pair(r.vals, r.state); clearInterval(timer);
    const send = (btn, data) => busy(btn, async () => { try { paint(await api('answer', { ...link, ...data })); } catch (e) { if (e.message === 'done') return paint(await api('view', link)); if (e.message === 'field') { const f = H.fields.find(x => x.id === e.where); if (f) { mark(f, explain(f, e.why)); throw Object.assign(e, { shown: true }); } } throw e; } });
    const refuse = (label, cls) => twice(label, cls, async () => paint(await api('answer', { ...link, yes: false })));
    const letters = flat().filter(f => f.type === 'long' && f.show === 'her' && r.vals[f.id]), agree = h('button', { class: 'yes' }, H.submit);
    put(h('section', { class: 'sheet' }, title(tx(yes ? H.yesTitle : no ? H.noTitle : H.title, v)), para('who', tx(yes ? H.yesText : no ? H.noText : H.lead, v)),
      yes && [r.when > Date.now() && count(r.when), rows([...facts(H.fields, r.re), ...facts(flat(), r.vals, f => f.show === 'yes')], 'box')],
      open && [letters.map(f => h('p', { class: 'quote' }, r.vals[f.id])), rows(facts(flat(), r.vals, f => f.show === 'her' && f.row && f.type !== 'long'), 'box')],
      open && !asking && h('div', { class: 'go' }, refuse(H.no, 'back'), h('button', { type: 'button', class: 'yes', onclick: e => H.fields.length ? receiver(r, true, true) : send(e.currentTarget, { yes: true, vals: {} }) }, H.yes)),
      open && asking && h('form', { novalidate: true, autocomplete: 'off', onsubmit: e => { e.preventDefault(); if (check(H.fields, mind)) send(agree, { yes: true, vals: valsOf(H.fields, mind) }); } }, h('div', { class: 'fields' }, H.fields.map(f => field(f, mind))), h('div', { class: 'go' }, h('button', { type: 'button', class: 'back', onclick: () => receiver(r, false, true) }, D.ui.back), agree)),
      para('note', tx(open ? H.note : yes ? H.yesNote : '', v)), yes && refuse(H.mind, 'text'), del(), fail()), same);
    if (asking && !(PREVIEW && !lab)) $('view').querySelector('form input,form textarea')?.focus();
  }
  function stop(t, text, btn, act = () => { raw = {}; go(''); }) {
    clearInterval(timer); clearTimeout(poll); $('app').removeAttribute('data-ok'); prog(0);
    put(h('section', { class: 'sheet' }, title(t), para('who', text), btn && h('div', { class: 'go' }, h('button', { type: 'button', onclick: act }, btn))));
  }
  const forget = () => { if (link && mem(local, 'last')?.hash === `#m.${link.id}.${link.key}`) mem(local, 'last', null); };
  const gone = () => { forget(); const u = D?.ui || Object.fromEntries(Object.entries(C.UI).map(([k, x]) => [k, x[0]])); stop(u.gone, u.goneText, u.again); };
  function paint(r, same) { if (r.def) { D = r.def; ver = r.ver; look(); if (!PREVIEW) document.title = D.title; } req = r; clearInterval(timer); r.role === 'm' ? sender(r, same) : receiver(r, false, same); }

  // Сторінка відправника сама перевіряє, чи є відповідь, поки вкладка відкрита.
  async function refresh() { const at = link; try { const r = await api('view', { ...at, have: ver }); if (at === link && (r.state !== req.state || r.when !== req.when)) paint(r, true); } catch (e) { if (e.message === 'gone' && at === link) { gone(); return false; } } return at === link; }
  function watch() { clearTimeout(poll); if (link?.role === 'm') poll = setTimeout(async () => { if (document.hidden || await refresh()) watch(); }, 15000); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && link?.role === 'm' && req) refresh(); });

  /* ---------- адреса: #m.… сторінка відправника, #v.… отримувача, без нічого форма ---------- */
  async function route() {
    clearInterval(timer); clearTimeout(poll); req = null; link = null; const mineUrl = /^#([mv])\.([0-9a-f]+)\.(\w+)$/.exec(here), mark = here;
    try {
      if (/^#[mv]\./.test(here)) { if (!mineUrl) return gone(); const at = link = { role: mineUrl[1], id: mineUrl[2], key: mineUrl[3] }; const r = await api('view', at); if (at !== link) return; paint(r); return watch(); }
      const s = await api('scenario', { slug: lab ? '' : /^\/s\/([\w-]+)/.exec(location.pathname)?.[1] || '' }); if (mark !== here) return; D = s.def; ver = s.ver; look();
      const d = mem(session, 'draft'); if (d?.slug === D.slug && d.raw) { raw = d.raw; cur = d.cur; } screen(cur);
    } catch (e) {
      if (mark !== here) return; if (e.message === 'gone') return gone(); if (e.message === 'none') return stop('Такої сторінки немає', 'Перевірте посилання.');
      if (e.message === 'off') return stop('Сторінка зараз закрита', 'Нові запити поки не приймаються.'); if (!['net', 'server', 'often'].includes(e.message)) console.error(e);
      stop('Не вдалося відкрити сторінку', problem(e), 'Спробувати ще раз', () => PREVIEW ? route() : location.reload());
    }
  }
  if (!PREVIEW) { addEventListener('hashchange', () => { here = location.hash; route(); }); return void route(); }

  /* ---------- перегляд в адмінці ---------- */
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== self.origin) return; const m = e.data; dark = m.dark ?? null;
    if (m.go) { if (lab && last) go(`#${m.go}.${last.id}.${m.go === 'm' ? last.own : last.her}`); return; }
    raw = {}; cur = null; link = null; for (const k of Object.keys(mind)) delete mind[k]; clearInterval(timer); clearTimeout(poll);
    if (m.run) { // справжній прохід сценарію, але все живе в пам'яті цього вікна
      const store = C.memory(); lab = C.Core(store, { imageOk: () => true }); const { main } = lab.admin.list(); last = null; lab.admin.save({ sid: main, def: m.def });
      const create = lab.pub.create; lab.pub.create = b => { const r = create(b); last = { id: r.id, own: r.key, her: store.get('req', r.id).her }; parent.postMessage({ made: true }, e.origin === 'null' ? '*' : e.origin); return r; };
      return go('');
    }
    lab = null; const at = m.at; D = m.def; ver = 'x'; look();
    if (at.k === 'screen') { // показуємо й екран, схований умовою
      const i = D.screens.findIndex(s => s.id === at.id); D = { ...D, screens: D.screens.map((s, n) => ({ ...s, if: n === i ? null : s.if, fields: s.fields.map(f => f.right ? { ...f, quiz: true } : f) })) }; screen(at.id, true);
    } else { const r = C.fake(D, at.k, at.s === 'ask' ? 'seen' : at.s); req = r; at.k === 'm' ? sender(r, true) : receiver(r, at.s === 'ask', true); }
  });
  let last = null; parent.postMessage({ ready: true }, self.origin === 'null' ? '*' : self.origin);
})();
