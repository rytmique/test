// Показує будь-який сценарій із core.js: форму, сторінку відправника, сторінку отримувача.
(() => {
  const C = self.Core, $ = id => document.getElementById(id), DAY = C.DAY;
  const BASE = new URL('.', document.currentScript.src), PREVIEW = location.hash === '#preview' && parent !== window;
  const night = matchMedia('(prefers-color-scheme:dark)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  let D, D0, lang = 'uk', pic = null, ver, raw = {}, cur, timer, poll, link = null, req = null, here = PREVIEW ? '' : location.hash, lab = null, dark = null, inside = false, entry = null;

  /* ---------- дрібне ---------- */
  function h(tag, p, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(p || {})) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on') || k === 'value' || k === 'checked') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.flat(9).filter(x => x != null && x !== false && x !== '')); return e;
  }
  const two = n => String(n).padStart(2, '0');
  const unit = (n, u) => new Intl.NumberFormat(lang, { style: 'unit', unit: u, unitDisplay: 'long' }).formatToParts(n), units = (n, u) => unit(n, u).map(x => x.value).join('');
  const when = (t, long) => new Date(t).toLocaleString(lang, { day: 'numeric', month: 'long', ...(long && { weekday: 'long' }), hour: '2-digit', minute: '2-digit' });
  const day = t => new Date(t).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
  const localTime = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`; };
  // У приватному режимі доступ до сховища може кидати помилку, а в перегляді воно не потрібне.
  const mem = (box, k, v) => { if (PREVIEW) return null; try { const s = box(); if (v === undefined) return JSON.parse(s.getItem(k)); if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch { return null; } };
  const session = () => sessionStorage, local = () => localStorage;
  const go = hash => { if (PREVIEW) { here = hash; route(); } else if (location.hash === hash || (!hash && !location.hash)) route(); else location.hash = hash; };

  const F = k => (D?.fix || { ...C.FIX, ...self.LANG_PACKS?.[(navigator.language || '').slice(0, 2)]?.fix })[k];
  const problem = e => ['often', 'full', 'net', 'old', 'off'].includes(e.message) ? F(e.message) : F('oops');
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
    const L = D.look, isDark = dark ?? (L.night && night.matches), p = isDark ? L.dark : L.light, s = document.documentElement.style, b = document.body.dataset;
    for (const [k, v] of Object.entries({ ...p, ...L.people, himInk: ink(p.him), herInk: ink(p.her), font: C.FONTS[L.font][1], head: C.FONTS[L.head][1], text: L.text / 100, r: L.round + 'px', size: L.size / 100, br: L.btnRound + 'px', bh: { s: '44px', m: '52px', l: '62px' }[L.btnSize], glass: L.glass + '%', blend: lum(p.sheet) < .2 ? 'screen' : 'multiply' })) s.setProperty('--' + k, v);
    s.colorScheme = lum(p.sheet) < .2 ? 'dark' : 'light';
    Object.assign(b, { side: L.side, pair: L.circles ? 'on' : 'off', btn: L.btnKind, glass: L.glass < 100 ? 'on' : 'off', align: L.align }); $('load').hidden = !L.bar;
    const svg = $('scene').querySelector('svg'); svg.querySelector('.beard').toggleAttribute('hidden', !L.beard); svg.querySelector('.sun').toggleAttribute('hidden', !L.sun);
    document.documentElement.dataset.mode = isDark ? 'night' : 'day'; details();
    self.Fx?.air(L.air, [p.him, p.her, p.sun]); tune(); scene(pic);
  }
  // Вигляд окремих деталей: правила збирає core.js лише з дозволених властивостей.
  let sheet;
  function details() {
    const css = C.detailCss(D.details); if ('adoptedStyleSheets' in document) { if (!sheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet = new CSSStyleSheet()]; sheet.replaceSync(css); return; }
    const old = [...document.styleSheets].find(s => /style\.css/.test(s.href)); if (!old) return; for (; sheet > 0; sheet--) old.deleteRule(old.cssRules.length - 1); sheet = 0; for (const r of css.split('\n')) if (r) { old.insertRule(r, old.cssRules.length); sheet++; } // старі браузери
  }
  const spot = at => { document.body.dataset.at = at; };
  const shades = () => { const p = (dark ?? (D.look.night && night.matches)) ? D.look.dark : D.look.light; return [p.him, p.her, p.sun, p.sky2, p.sky3]; };
  // Картинка екрана: своя або спільна для сценарію.
  function scene(own) {
    pic = own || null; const p = pic || D.look.pic, box = $('scene'), photo = box.querySelector('.photo'); let img = photo.firstChild;
    document.body.dataset.scene = p.scene; box.hidden = p.scene === 'none'; box.querySelector('svg').toggleAttribute('hidden', p.scene !== 'couple'); photo.hidden = p.scene !== 'image'; document.body.classList.toggle('grab', PREVIEW && !lab && p.scene === 'image');
    if (p.scene !== 'image') return; if (!img) photo.append(img = h('img', { alt: '', onload: () => place() })); if (img.getAttribute('src') !== p.src) img.src = p.src; place();
  }
  // Масштаб і зсув картинки. Там, де вона не дістає до краю, відкривається фон, тож край робимо м'яким.
  function place() {
    const photo = $('scene').querySelector('.photo'), img = photo.firstChild; if (!D || !img?.naturalWidth || photo.hidden) return;
    const big = innerWidth >= 1000, p = pic || D.look.pic, { x, y, z } = big ? p.wide : p.phone, W = photo.clientWidth, H = photo.clientHeight, k = Math.max(W / img.naturalWidth, H / img.naturalHeight) * z / 100, w = img.naturalWidth * k, t = img.naturalHeight * k;
    const left = (W - w) / 2 + x, top = (H - t) / 2 + y, right = Math.min(W, left + w), end = Math.min(H, top + t), low = !big || D.look.side === 'center';
    Object.assign(img.style, { width: w + 'px', height: t + 'px', transform: `translate(${left}px,${top}px)` });
    const edge = (dir, a, b, full, from) => `linear-gradient(${dir},${a > .5 ? `transparent ${a}px,#000 ${a + 36}px` : '#000 0'},#000 ${from}px,${b < full - .5 || from < b - 61 ? `transparent ${b}px` : `#000 ${b}px`})`;
    const m = [edge('to bottom', top, end, H, low ? Math.min(H * .6, end - 90) : end - 60), edge('to right', left, right, W, right - 60)].join(','); Object.assign(photo.style, { maskImage: m, webkitMaskImage: m, maskComposite: 'intersect', webkitMaskComposite: 'source-in' });
  }
  addEventListener('resize', () => D && place());
  // Музику вмикає лише сама людина: браузери не дають сайтам грати без дозволу.
  let song;
  function tune() {
    const src = D.look.music; let b = document.querySelector('.tune'); if (!src) { song?.pause(); song = null; b?.remove(); return; }
    if (!b) document.body.append(b = h('button', { type: 'button', class: 'tune' })); if (song?.getAttribute('src') !== src) { song?.pause(); song = h('audio', { src, loop: true, preload: 'none' }); song.volume = .6; }
    const say = () => { const t = song.paused ? D.ui.musicOn : D.ui.musicOff; b.replaceChildren('♪', h('span', null, ' ' + t)); b.setAttribute('aria-label', t); b.title = t; b.setAttribute('aria-pressed', String(!song.paused)); }; song.onplay = song.onpause = say; b.onclick = () => song.paused ? song.play().catch(() => {}) : song.pause(); say();
  }
  night.addEventListener('change', () => D && look());

  /* ---------- мова ---------- */
  function use(def, v) {
    if (def) { D0 = def; if (v) ver = v; const all = [def.lang, ...def.langs], mine = mem(local, 'lang'); if (!PREVIEW) lang = [mine, ...(navigator.languages || [])].map(x => (x || '').slice(0, 2)).find(x => all.includes(x)) || def.lang; else if (!all.includes(lang)) lang = def.lang; }
    D = C.translate(D0, lang); document.documentElement.lang = lang; if (!PREVIEW) document.title = D.title; look();
    if (def && !PREVIEW) for (const f of C.files({ screens: def.screens.map(s => s.pic), her: [def.her.pic, def.her.yesPic], st: [def.status.sent.pic] })) new Image().src = f; // щоб картинки наступних екранів не блимали
  }
  const chooser = () => D.langs.length > 0 && h('nav', { class: 'lang', 'aria-label': F('lang') }, [D.lang, ...D.langs].map(l => h('button', { type: 'button', lang: l, 'aria-pressed': String(l === lang), onclick: () => { lang = l; mem(local, 'lang', l); use(); inside ? screen(cur, true, req) : req ? paint({ ...req, def: null }, true) : screen(cur, true); } }, C.LANGS[l])));

  /* ---------- підстановка відповідей у тексти: {name} ---------- */
  const allFields = () => [...D.screens.flatMap(s => s.fields), ...D.her.fields];
  function say(f, v) {
    if (v == null) return '';
    switch (f.type) {
      case 'choice': case 'wheel': return f.opts[v] ?? ''; case 'multi': return v.map(i => f.opts[i]).join(', '); case 'contact': return `${v.way === 'Дзвінок' ? D.ui.call : v.way}, ${v.to}`; case 'check': return D.ui.yesWord;
      case 'birth': return units(v, 'year'); case 'datetime': return when(v, true); case 'date': return new Date(v + 'T12:00').toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }); default: return String(v);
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
    const box = $('view'), nav = chooser(); if (!same && D?.look.motion !== 'none') node.classList.add('in-' + D?.look.motion); box.replaceChildren(node); if (nav) box.append(nav); if (same || (PREVIEW && !lab)) return;
    scrollTo(0, 0); node.querySelector('h1')?.focus({ preventScroll: true });
  }
  const other = (alts, v) => alts?.find(a => C.holds(a.if, v)) || {}; // інший текст для певних відповідей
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
    btn.textContent = ok ? D.ui.copied : F('manual'); setTimeout(() => { btn.textContent = old; }, 2000);
  }
  function twice(label, cls, job) { // незворотні дії просять натиснути вдруге
    let t; const b = h('button', { type: 'button', class: cls }, label), off = () => { b.textContent = label; b.classList.remove('sure'); clearTimeout(t); };
    b.onclick = () => { if (b.classList.contains('sure')) { off(); return busy(b, () => job(b)); } b.classList.add('sure'); b.textContent = D.ui.sure; t = setTimeout(off, 5000); };
    return b;
  }

  /* ---------- поля ---------- */
  const TO = w => D.ui[{ Telegram: 'nameTo', WhatsApp: 'nameWa', Viber: 'nameVi', Email: 'nameEm' }[w] || 'nameTel'];
  const eid = f => 'f-' + f.id;
  function clean(f, r) { // те, що введено на екрані → значення для core.value
    if (f.type === 'birth') {
      if (!r || !(r.d || r.m || r.y)) return null; const d = +r.d, m = +r.m, y = +r.y, t = new Date(y, m - 1, d), now = new Date();
      if (!d || !m || !(y >= 1900) || t.getDate() !== d || t.getMonth() !== m - 1 || t > now) return 'ні';
      return now.getFullYear() - y - (now < new Date(now.getFullYear(), m - 1, d) ? 1 : 0);
    }
    if (f.type === 'number') return r ? Number(String(r).replace(',', '.')) : null;
    if (f.type === 'wheel') return r?.i ?? null;
    if (f.type === 'datetime') return r ? new Date(r).getTime() : null;
    if (f.type === 'contact') return { way: r?.way ?? f.opts[0], to: r?.to ?? '' };
    return r ?? null;
  }
  const valsOf = (list, src) => { const o = {}; for (const f of list) { const v = clean(f, src[f.id]); if (v !== null && v !== '' && !(f.type === 'contact' && !v.to)) o[f.id] = v; } return o; };
  function mark(f, msg) { const p = $(eid(f) + 'E'); if (!p) return; p.textContent = msg || ''; p.parentNode.querySelectorAll('input,select,textarea').forEach(x => x.setAttribute('aria-invalid', !!msg)); }
  const explain = (f, why) => why === 'eWrong' && f.wrong ? f.wrong : fmt(D.ui[why] || D.ui.eRequired, { min: f.min ?? '' });
  function check(list, src) { let ok = true; for (const f of list) try { C.value(f, clean(f, src[f.id])); mark(f, ''); } catch (e) { mark(f, explain(f, e.why)); ok = false; } if (!ok) $('view').querySelector('[aria-invalid=true]')?.focus(); return ok; }

  function gallery(f) {
    const n = f.srcs.length, box = h('div', { class: 'gal', tabindex: n > 1 ? 0 : null }, f.srcs.map(src => h('img', { src, alt: '', loading: 'lazy' }))), num = h('span', { 'aria-live': 'polite' }, `1 / ${n}`), at = () => Math.round(box.scrollLeft / Math.max(1, box.clientWidth)), step = d => box.scrollTo({ left: (at() + d + n) % n * (box.clientWidth + 10), behavior: 'smooth' });
    box.onscroll = () => { num.textContent = `${Math.min(n, at() + 1)} / ${n}`; }; box.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } };
    return h('figure', null, box, n > 1 && h('div', { class: 'gnav' }, h('button', { type: 'button', 'aria-label': '←', onclick: () => step(-1) }, '←'), num, h('button', { type: 'button', 'aria-label': '→', onclick: () => step(1) }, '→')), f.label && h('figcaption', null, f.label));
  }
  function meter(f, t, v) { // смуга з відсотками: своє число або відповідь людини
    const n = Math.max(0, Math.min(100, Math.round(f.from ? +v[f.from] || 0 : f.pct))), fill = h('i'), out = h('b', null, n + '%'), secs = calm.matches ? 0 : f.secs || 0, box = h('div', { class: 'meter' + (f.big ? ' big' : ''), role: 'img', 'aria-label': `${t}: ${n}%` }, h('div', null, h('span', null, t), out), h('div', { class: 'bar' }, fill));
    if (!secs) { fill.style.width = n + '%'; return box; }
    out.textContent = '0%'; const t0 = performance.now(), step = now => { if (!box.isConnected && now - t0 > 500) return; const k = Math.min(1, Math.max(0, now - t0) / 1000 / secs), x = n * (1 - (1 - k) ** 3); fill.style.width = x + '%'; out.textContent = Math.round(x) + '%'; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); return box;
  }
  function wheel(f, src, set) { // барабан: приз вибирає сервер, тут лише докручуємо до нього
    const pal = dark ?? (D.look.night && night.matches) ? D.look.dark : D.look.light;
    const n = f.opts.length, sum = f.odds.reduce((a, b) => a + b, 0), color = i => f.tints?.[i] || C.shades(pal, i, n), NS = 'http://www.w3.org/2000/svg';
    const el = (tag, p, text) => { const e = document.createElementNS(NS, tag); for (const k in p) e.setAttribute(k, p[k]); if (text) e.textContent = text; return e; }, disc = el('g', {}), svg = el('svg', { viewBox: '-110 -116 220 226', 'aria-hidden': 'true' }), mid = []; let from = 0, tight = false;
    f.opts.forEach((o, i) => {
      const a = f.odds[i] / sum * 360, at = d => [Math.sin(d * Math.PI / 180) * 100, -Math.cos(d * Math.PI / 180) * 100].map(x => x.toFixed(2)), [x1, y1] = at(from), [x2, y2] = at(from + a), size = Math.min(12, Math.max(6, a * .42)), room = Math.floor(66 / (size * .56));
      disc.append(el('path', { d: `M0 0L${x1} ${y1}A100 100 0 ${a > 180 ? 1 : 0} 1 ${x2} ${y2}Z`, fill: color(i), stroke: pal.sheet, 'stroke-width': 1.5 })); mid[i] = from + a / 2; if (a < 13 || o.length > room) tight = true;
      if (a >= 13) disc.append(el('text', { transform: `rotate(${mid[i] - 90}) translate(92 0)`, 'text-anchor': 'end', 'dominant-baseline': 'central', 'font-size': size, 'font-weight': 700, fill: ink(color(i)) }, o.length > room ? o.slice(0, room - 1) + '…' : o)); from += a;
    });
    disc.setAttribute('class', 'disc'); svg.append(disc, el('circle', { r: 100, fill: 'none', stroke: pal.btn, 'stroke-width': 5 }), el('circle', { r: 13, fill: pal.sheet, stroke: pal.btn, 'stroke-width': 4 }), el('path', { d: 'M-10-114h20L0-88z', fill: pal.btn, stroke: pal.sheet, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    const out = h('p', { class: 'won', role: 'status' }), btn = h('button', { type: 'button', id: eid(f), class: 'yes' }, tx(f.ph) || D.ui.spin), turn = deg => { disc.style.transform = `rotate(${deg}deg)`; }, done = i => { btn.hidden = true; out.textContent = fmt(D.ui.prize, { prize: f.opts[i] }); };
    btn.onclick = async () => {
      btn.disabled = true; mark(f, ''); let r; try { r = PREVIEW && !lab ? { i: C.draw(f) } : await api('spin', inside ? { ...link, f: f.id } : { ver, f: f.id }); } catch (e) { btn.disabled = false; mark(f, problem(e)); return; }
      const part = f.odds[r.i] / sum * 360, to = 360 * 6 - mid[r.i] + (Math.random() - .5) * part * .7, end = () => { set(r); done(r.i); self.Fx?.party(D.look.party === 'none' ? 'confetti' : D.look.party, shades()); };
      if (calm.matches) { turn(to); return end(); } disc.style.transition = 'transform 4.6s cubic-bezier(.12,.72,.08,1)'; disc.getBoundingClientRect(); turn(to); setTimeout(end, 4700);
    };
    if (src[f.id]) { turn(-mid[src[f.id].i]); done(src[f.id].i); }
    return h('div', { class: 'wheel' }, svg, tight && h('ul', null, f.opts.map((o, i) => { const dot = h('i'); dot.style.background = color(i); return h('li', null, dot, o); })), btn, out);
  }
  function block(f, v = {}) {
    const t = tx(f.label, v), cap = t && h('figcaption', null, t);
    switch (f.type) {
      case 'title': return h('h2', { class: 'bt' }, t); case 'quote': return h('blockquote', { class: 'quote' }, t, f.hint && h('footer', null, tx(f.hint, v))); case 'list': return h('div', null, t && h('p', { class: 'info' }, t), h('ul', { class: 'bl' }, f.opts.map(o => h('li', null, tx(o, v)))));
      case 'photo': return h('figure', { class: f.shape }, f.src && h('img', { src: f.src, alt: t }), cap); case 'gallery': return gallery({ ...f, label: t, srcs: f.srcs || [] }); case 'video': return h('figure', null, h('video', { src: f.src || null, controls: true, playsinline: true, preload: 'metadata' }), cap);
      case 'audio': return h('figure', null, h('audio', { src: f.src || null, controls: true, preload: 'metadata' }), cap); case 'button': return h('a', { class: 'blink' + (f.main === false ? '' : ' main'), href: /^(https:|tel:|mailto:)/i.test(f.href) ? f.href : null, target: /^https:/i.test(f.href) ? '_blank' : null, rel: 'noopener noreferrer' }, t); case 'bar': return meter(f, t, v); case 'line': return h('hr'); default: return h('p', { class: 'info' }, t);
    }
  }
  const blocks = (list, v) => list?.filter(f => C.holds(f.if, v)).map(f => { const n = block(f, v); n.dataset.f = f.id; return n; });
  // Поля одного екрана: ті, що за умовою, з'являються і зникають одразу під час відповідей.
  function fieldset(list, src, shown, v, changed) {
    const nodes = list.map(f => { const n = field(f, src, () => { sync(); changed?.(); }, v); n.dataset.f = f.id; return n; }), sync = () => { const ids = new Set(shown().map(f => f.id)); list.forEach((f, i) => { if (f.type === 'bar' && f.from && f.from in src) { const b = block({ ...f, secs: 0 }, { ...v, ...valsOf(list, src) }); b.dataset.f = f.id; nodes[i].replaceWith(b); nodes[i] = b; } nodes[i].hidden = !ids.has(f.id); }); }; sync(); return h('div', { class: 'fields' }, nodes);
  }
  function field(f, src, changed, v) {
    if (C.BLOCKS.has(f.type)) { const n = block(f, v); if (f.half) n.classList.add('half'); return n; }
    const id = eid(f), val = src[f.id], set = v => { src[f.id] = v; mark(f, ''); changed?.(); }, half = f.half ? ' half' : '';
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
        h('input', { id, inputmode: 'numeric', maxlength: 2, placeholder: D.ui.day, 'aria-label': D.ui.day, value: r.d ?? '', oninput: e => upd('d', e.target.value) }),
        h('select', { 'aria-label': D.ui.month, id: id + 'm', onchange: e => upd('m', e.target.value) }, h('option', { value: '' }, D.ui.month), Array.from({ length: 12 }, (_, i) => { const o = h('option', { value: String(i + 1) }, new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' }).formatToParts(new Date(2024, i, 5)).find(x => x.type === 'month').value); o.selected = +r.m === i + 1; return o; })),
        h('input', { id: id + 'y', inputmode: 'numeric', maxlength: 4, placeholder: D.ui.year, 'aria-label': D.ui.year, value: r.y ?? '', oninput: e => upd('y', e.target.value) }))); }
      case 'choice': return group('list', h('div', { class: 'ways' }, f.opts.map((o, i) => option('radio', i, val === i, o, () => set(i)))));
      case 'multi': return group('list', h('div', { class: 'ways' }, f.opts.map((o, i) => option('checkbox', i, val?.includes(i), o, e => { const s = new Set(src[f.id] || []); e.target.checked ? s.add(i) : s.delete(i); set([...s]); }))));
      case 'check': return h('div', { class: 'f' + half }, h('label', { class: 'check', for: id }, h('input', { ...desc, type: 'checkbox', checked: !!val, onchange: e => set(e.target.checked) }), h('span', null, lab)), err);
      case 'wheel': return group('', wheel(f, src, set));
      case 'contact': {
        const now = () => ({ way: f.opts[0], to: '', ...src[f.id] }), name = h('label', { for: id }, TO(now().way)), to = h('input', { ...desc, type: now().way === 'Email' ? 'email' : now().way === 'Telegram' ? 'text' : 'tel', maxlength: 100, placeholder: f.ph || null, value: now().to, oninput: e => set({ ...now(), to: e.target.value }) });
        return group('list', f.opts.length > 1 && h('div', { class: 'ways' }, f.opts.map((w, i) => option('radio', i, now().way === w, w === 'Дзвінок' ? D.ui.call : w, () => { set({ ...now(), way: w }); name.textContent = TO(w); to.type = w === 'Email' ? 'email' : w === 'Telegram' ? 'text' : 'tel'; }))), h('div', { class: 'to' }, name, to));
      }
    }
  }

  /* ---------- форма: екран за екраном ---------- */
  const flat = () => D.screens.flatMap(s => s.fields), vals = () => valsOf(flat(), raw), path = () => C.flow(D.screens, vals());
  const isPause = s => s.seconds > 0 && !s.stop && !s.fields.some(f => !C.BLOCKS.has(f.type));
  const draft = () => mem(session, 'draft', { slug: D.slug, raw, cur });
  function about() { // цей текст складається сам із налаштувань полів, тому завжди правдивий
    const by = k => [...new Set(flat().filter(f => !C.BLOCKS.has(f.type) && f.type !== 'check' && !f.quiz && f.show === k).map(f => f.short || f.label))].join(', '), birth = flat().some(f => f.type === 'birth' && f.show !== 'none'), line = (k, o) => fmt(F(k), o);
    if (!D.screens.some(s => s.ask)) return h('details', { class: 'about' }, h('summary', null, D.ui.privacy), h('div', { class: 'in' }, h('p', null, F('aLocal'))));
    return h('details', { class: 'about' }, h('summary', null, D.ui.privacy), h('div', { class: 'in' }, [by('her') && line('aSees', { who: D.ui.recipient, list: by('her') }), by('yes') && line('aYes', { list: by('yes') }), by('none') && line('aNone', { list: by('none') }), birth && F('aBirth'), F('aRefuse'), line('aKeep', { days: units(D.keep, 'day') })].filter(Boolean).map(t => h('p', null, t))));
  }
  // R: запит уже створено, і це екрани після нього. Інакше це форма, яка веде до запиту або до останнього екрана.
  function screen(id, same, R = null) {
    clearInterval(timer); inside = !!R; const now = () => R ? { ...R.vals, ...vals() } : vals(), way = () => { if (R) return C.rest(D, R, vals()); const p = path(), i = p.findIndex(s => s.ask); return i < 0 ? p : p.slice(0, i); }, asks = () => !R && path().some(s => s.ask);
    const list = way(), i = Math.max(0, list.findIndex(s => s.id === id)), s = list[i], steps = list.filter(x => !isPause(x) && !x.stop), pause = isPause(s), prev = list.slice(R ? Math.max(0, list.findIndex(x => x.id === entry)) : 0, i).reverse().find(x => !isPause(x)), v = now(), full = D.screens.find(x => x.id === s.id), shown = () => way().find(x => x.id === s.id)?.fields || s.fields;
    const last = () => way().at(-1)?.id === s.id, over = () => s.stop || (!R && last() && !asks()), keep = () => R ? mem(session, 'more', { id: link?.id, raw }) : draft(), mood = () => pair(now(), R ? R.state === 'yes' ? 'yes' : 'form' : i ? 'form' : 'first'); // over: далі йти нікуди
    if (R) for (const f of full.fields) if (f.type === 'wheel' && f.id in R.vals) raw[f.id] ??= { i: R.vals[f.id] }; // приз уже випав, вдруге не крутимо
    cur = s.id; spot(s.id); scene(s.pic); if (!PREVIEW) keep(); mood();
    const base = s.pct ?? (R ? D.status.sent.pct + (99 - D.status.sent.pct) * (i + 1) / (list.length + 1) : 10 + ((asks() ? D.status.sent.pct : 100) - 10) * i / list.length); prog(base);
    const label = () => s.next || (last() ? R ? D.ui.done : D.ui.finish : D.ui.next), next = h('button', { hidden: over() }, label()), fail = h('p', { class: 'fail', role: 'alert' }), sec = s.seconds > 0 && h('div', { class: 'sec', 'aria-hidden': 'true' }, String(s.seconds)); let left = s.seconds > 0, ready = pause;
    const mineLast = mem(local, 'last'), back = prev ? () => screen(prev.id, false, R) : R ? () => paint(R) : null, form = h('form', { class: 'sheet', novalidate: true, autocomplete: 'off', onsubmit: e => { e.preventDefault(); submit(); } },
      !pause && !R && !s.stop && steps.length > 1 && para('where', fmt(D.ui.step, { n: steps.indexOf(s) + 1, all: steps.length })), title(tx(s.title, v)), para('lead', tx(s.lead, v)), sec,
      fieldset(full.fields, raw, shown, v, () => { mood(); keep(); next.textContent = label(); next.hidden = over(); }), !i && !R && about(),
      h('div', { class: 'go', hidden: pause || (over() && !back) }, back && h('button', { type: 'button', class: 'back', onclick: back }, D.ui.back), next), fail, para('note', tx(s.note, v)));
    const box = h('div', null, !i && !R && mineLast && /^#m\./.test(mineLast.hash) && h('p', { class: 'last' }, D.ui.have, ' ', h('a', { href: mineLast.hash }, mineLast.name || D.ui.open)), form); put(box, same);
    const wrong = (f, why) => { mark(f, explain(f, why)); box.querySelector('[aria-invalid=true]')?.focus(); throw Object.assign(new Error('field'), { shown: true }); };
    function submit() {
      if ((PREVIEW && !lab) || over()) return; const ask = shown(); if (!check(ask, raw)) return;
      busy(next, async () => {
        if (!R) for (const f of ask) if (f.quiz && !(await api('check', { ver, f: f.id, val: clean(f, raw[f.id]) })).ok) wrong(f, 'eWrong');
        ready = true; if (left) return; await forward();
      }).then(() => { if (ready && left && !pause) { next.disabled = true; next.textContent = D.ui.accepted; } });
    }
    async function forward() {
      if (R) {
        let r; try { r = await api('more', { ...link, have: ver, pass: s.id, vals: valsOf(shown(), raw) }); } catch (e) {
          if (e.message === 'done') return paint(await api('view', link)); const f = e.message === 'field' && full.fields.find(x => x.id === e.where); if (f) wrong(f, e.why); throw e;
        }
        req = R = r; const l = way(), to = l[l.findIndex(x => x.id === s.id) + 1]; return to ? screen(to.id, false, r) : paint(r);
      }
      const l = way(), to = l[l.findIndex(x => x.id === s.id) + 1]; if (to) return screen(to.id); if (!asks()) return;
      let r; try { r = await api('create', { ver, vals: vals(), spins: Object.fromEntries(flat().filter(f => f.type === 'wheel' && raw[f.id]?.t).map(f => [f.id, raw[f.id].t])) }); } catch (e) {
        if (e.why === 'eSpin') delete raw[e.where]; // квиток прострочився: крутимо ще раз
        if (e.message !== 'field') throw e; const bad = way().find(x => x.fields.some(f => f.id === e.where)); if (!bad) throw e;
        screen(bad.id); mark(bad.fields.find(f => f.id === e.where), explain(bad.fields.find(f => f.id === e.where), e.why)); throw Object.assign(e, { shown: true });
      }
      const hash = `#m.${r.id}.${r.key}`; mem(local, 'last', { hash, name: C.tidy(raw[D.circle.her[0]] || '') || D.title }); mem(session, 'draft', null); raw = {}; cur = null; go(hash);
    }
    if (left && !over() && !(PREVIEW && !lab)) {
      const t0 = Date.now(); timer = setInterval(() => {
        const p = (Date.now() - t0) / 1000; sec.textContent = Math.max(0, Math.ceil(s.seconds - p)); if (p < s.seconds) return;
        clearInterval(timer); left = false; if (!ready) return; ready = false;
        const btn = next; btn.disabled = false; btn.textContent = label(); busy(btn, forward).then(() => { if (fail.textContent) btn.parentNode.hidden = false; }); // не вийшло: показуємо кнопку, щоб повторити
      }, 100);
    }
  }

  /* ---------- сторінка запиту ---------- */
  function count(t) {
    const w = ['day', 'hour', 'minute'], box = h('div', { class: 'left', role: 'timer' }, w.map(() => h('div', null, h('b'), h('span'))));
    const tick = () => { const x = Math.max(0, Math.ceil((t - Date.now()) / 6e4)); box.hidden = !x; if (!x) clearInterval(timer); [Math.floor(x / 1440), Math.floor(x / 60) % 24, x % 60].forEach((n, i) => { box.children[i].firstChild.textContent = i ? two(n) : n; box.children[i].lastChild.textContent = unit(n, w[i]).filter(p => p.type === 'unit').map(p => p.value).join('').trim(); }); };
    clearInterval(timer); tick(); timer = setInterval(tick, 1000); return box;
  }
  function href(f, v) {
    if (f.type === 'email') return 'mailto:' + v; if (f.type === 'phone') return 'tel:' + v.replace(/[^\d+]/g, ''); if (f.type !== 'contact') return null;
    const { way, to } = v, d = to.replace(/\D/g, ''), full = to[0] === '+' || /^380\d{9}$/.test(d) ? d : /^0\d{9}$/.test(d) ? '38' + d : '';
    if (way === 'Email') return 'mailto:' + to; if (way === 'Telegram' && /[a-z]/i.test(to)) return 'https://t.me/' + to.replace('@', ''); if (way === 'SMS') return 'sms:' + (full ? '+' + full : d);
    if (way === 'Дзвінок' || !full) return 'tel:' + (full ? '+' + full : d); return { Telegram: 'https://t.me/+', WhatsApp: 'https://wa.me/', Viber: 'viber://chat?number=%2B' }[way] + full;
  }
  const facts = (list, v, ok = () => true) => list.filter(f => f.id in v && ok(f)).map(f => f.type === 'contact' ? [v[f.id].way === 'Дзвінок' ? D.ui.call : v[f.id].way, v[f.id].to, href(f, v[f.id])] : [f.short || f.label, say(f, v[f.id]), href(f, v[f.id])]);
  const del = () => twice(D.ui.del, 'text del', async () => { await api('delete', link); forget(); stop(D.ui.deleted, D.ui.deletedText, D.ui.again); });
  const fail = () => h('p', { class: 'fail', role: 'alert' });

  function sender(r, same) {
    const S = D.status, st = S[r.state], v = { ...r.vals, ...r.re }, alt = other(st.alts, v), todo = C.rest(D, r).find(s => !r.passed?.includes(s.id)), T = S.track, open = r.state === 'sent' || r.state === 'seen', done = r.at[r.state === 'yes' || r.state === 'no' ? r.state : ''];
    prog(st.pct, st.line); pair(r.vals, r.state); spot('m-' + r.state); scene(alt.pic || st.pic);
    const url = `${location.origin}${location.pathname}#v.${link?.id || 'приклад'}.${r.her}`, text = tx(D.share.text, v), enc = encodeURIComponent, out = { target: '_blank', rel: 'noopener noreferrer' };
    const apps = [D.share.telegram && h('a', { ...out, href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}` }, 'Telegram'), D.share.viber && h('a', { href: 'viber://forward?text=' + enc(text + ' ' + url) }, 'Viber'), D.share.whatsapp && h('a', { ...out, href: 'https://wa.me/?text=' + enc(text + ' ' + url) }, 'WhatsApp')].filter(Boolean);
    const part = {
      link: open && [h('div', { class: 'link' }, h('input', { id: 'url', readonly: true, value: url, 'aria-label': F('link'), onfocus: e => e.target.select() }), h('button', { type: 'button', id: 'copy', onclick: e => copy(e.currentTarget, url) }, D.ui.copy)), apps.length > 0 && h('div', { class: 'share' }, apps)],
      meet: r.state === 'yes' && [r.when > Date.now() && count(r.when), rows(facts(D.her.fields, r.re), 'box')], blocks: blocks(st.blocks, v),
      more: todo && h('div', { class: 'go gonext' }, h('button', { type: 'button', id: 'more', onclick: () => { if (PREVIEW && !lab) return; entry = todo.id; screen(todo.id, false, req); } }, D.ui.more)), // «Назад» поверне сюди ж
      track: h('ol', { class: 'track' }, [[T.created, r.at.sent], [T.opened, r.at.seen], [r.state === 'yes' ? T.agreed : r.state === 'no' ? T.refused : T.answered, done]].map(([x, d]) => h('li', { class: d && 'on' }, x + (d ? ', ' + when(d) : '')))),
      sum: r.state !== 'no' && h('details', { class: 'sum' }, h('summary', null, D.ui.mine), h('div', { class: 'in' }, rows(facts(flat(), r.vals)))),
      save: [h('div', { class: 'go' }, h('button', { type: 'button', class: 'back wide', onclick: e => copy(e.currentTarget, location.href) }, D.ui.save)), para('note', fmt(D.ui.keep, { expires: day(r.expires) }))], del: del(),
    };
    put(h('section', { class: 'sheet' }, title(tx(alt.title || st.title, v)), para('who', tx(alt.text || st.text, v)), D.order.m.map(k => part[k]), fail()), same);
  }
  const mind = {}; // що вона вже ввела, поки вирішує
  function receiver(r, asking, same) {
    const H = D.her, v = { ...r.vals, ...r.re }, yes = r.state === 'yes', no = r.state === 'no', open = !yes && !no, S = D.status, alt = yes ? other(H.yesAlts, v) : open ? other(H.alts, v) : {};
    spot('v-' + (yes ? 'yes' : no ? 'no' : asking ? 'ask' : 'seen')); scene(alt.pic || (yes ? H.yesPic : no ? H.noPic : H.pic));
    prog(open ? S.seen.pct : S.yes.pct); pair(r.vals, r.state); clearInterval(timer);
    const send = (btn, data) => busy(btn, async () => { try { paint(await api('answer', { ...link, ...data })); } catch (e) { if (e.message === 'done') return paint(await api('view', link)); if (e.message === 'field') { const f = H.fields.find(x => x.id === e.where && !C.BLOCKS.has(x.type)); if (f) { mark(f, explain(f, e.why)); throw Object.assign(e, { shown: true }); } } throw e; } });
    const refuse = (label, cls) => twice(label, cls, async () => paint(await api('answer', { ...link, yes: false })));
    const ask = () => C.flow([{ fields: H.fields }], valsOf(H.fields, mind))[0].fields, letters = flat().filter(f => f.type === 'long' && f.show === 'her' && r.vals[f.id]), agree = h('button', { class: 'yes' }, H.submit);
    const part = {
      meet: yes && [r.when > Date.now() && count(r.when), rows([...facts(H.fields, r.re), ...facts(flat(), r.vals, f => f.show === 'yes')], 'box')],
      letter: open && letters.map(f => h('p', { class: 'quote' }, r.vals[f.id])), facts: open && rows(facts(flat(), r.vals, f => f.show === 'her' && f.row && f.type !== 'long'), 'box'),
      blocks: no ? blocks(H.noBlocks, v) : yes ? blocks(H.yesBlocks, v) : !asking && blocks(H.blocks, v),
      act: open && (asking ? h('form', { novalidate: true, autocomplete: 'off', onsubmit: e => { e.preventDefault(); if (check(ask(), mind)) send(agree, { yes: true, vals: valsOf(ask(), mind) }); } }, fieldset(H.fields, mind, ask, v), h('div', { class: 'go' }, h('button', { type: 'button', class: 'back', onclick: () => receiver(r, false, true) }, D.ui.back), agree))
        : h('div', { class: 'go' }, refuse(H.no, 'back no'), h('button', { type: 'button', class: 'yes', onclick: e => H.fields.length ? receiver(r, true, true) : send(e.currentTarget, { yes: true, vals: {} }) }, H.yes))),
      note: para('note', tx(open ? H.note : yes ? H.yesNote : '', v)), mind: yes && refuse(H.mind, 'text mind'), del: del(),
    };
    put(h('section', { class: 'sheet' }, title(tx(alt.title || (yes ? H.yesTitle : no ? H.noTitle : H.title), v)), para('who', tx(alt.text || (yes ? H.yesText : no ? H.noText : H.lead), v)), D.order.v.map(k => part[k]), fail()), same);
    if (asking && !(PREVIEW && !lab)) $('view').querySelector('form input,form textarea')?.focus();
  }
  const bare = () => { const l = (navigator.language || '').slice(0, 2); use(C.clean({ ...C.TEMPLATES.dating[1](), lang: self.LANG_PACKS?.[l] ? l : 'uk' })); }; // сценарій не завантажився: лише оформлення й мова
  function stop(t, text, btn, act = () => { raw = {}; go(''); }) {
    clearInterval(timer); clearTimeout(poll); $('app').removeAttribute('data-ok'); prog(0); if (!D) bare(); spot('stop');
    put(h('section', { class: 'sheet' }, title(t), para('who', text), btn && h('div', { class: 'go' }, h('button', { type: 'button', onclick: act }, btn))));
  }
  const forget = () => { if (link && mem(local, 'last')?.hash === `#m.${link.id}.${link.key}`) mem(local, 'last', null); };
  const gone = () => { forget(); if (!D) bare(); stop(D.ui.gone, D.ui.goneText, D.ui.again); };
  function paint(r, same) { if (r.def) use(r.def, r.ver); if (r.state === 'yes' && req?.state !== 'yes') self.Fx?.party(D.look.party, shades()); req = r; inside = false; clearInterval(timer); r.role === 'm' ? sender(r, same) : receiver(r, false, same); }

  // Сторінка відправника сама перевіряє, чи є відповідь, поки вкладка відкрита.
  // Людину посеред екранів після запиту не перебиваємо, лише запам'ятовуємо новий статус.
  async function refresh() { const at = link; try { const r = await api('view', { ...at, have: ver }); if (at !== link) return false; if (inside) req = { ...req, ...r }; else if (r.state !== req.state || r.when !== req.when) paint(r, true); } catch (e) { if (e.message === 'gone' && at === link) { gone(); return false; } } return at === link; }
  function watch() { clearTimeout(poll); if (link?.role === 'm') poll = setTimeout(async () => { if (document.hidden || await refresh()) watch(); }, 15000); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && link?.role === 'm' && req) refresh(); });

  /* ---------- адреса: #m.… сторінка відправника, #v.… отримувача, без нічого форма ---------- */
  async function route() {
    clearInterval(timer); clearTimeout(poll); req = null; link = null; const mineUrl = /^#([mv])\.([0-9a-f]+)\.(\w+)$/.exec(here), mark = here;
    try {
      if (/^#[mv]\./.test(here)) { if (!mineUrl) return gone(); const at = link = { role: mineUrl[1], id: mineUrl[2], key: mineUrl[3] }; const r = await api('view', at); if (at !== link) return; if (at.role === 'm') { const m = mem(session, 'more'); raw = m?.id === at.id && m.raw ? m.raw : {}; } paint(r); return watch(); }
      const s = await api('scenario', { slug: lab ? '' : /^\/s\/([\w-]+)/.exec(location.pathname)?.[1] || '' }); if (mark !== here) return; use(s.def, s.ver);
      const d = mem(session, 'draft'); if (d?.slug === D.slug && d.raw) { raw = d.raw; cur = d.cur; } screen(cur);
    } catch (e) {
      if (mark !== here) return; if (e.message === 'gone') return gone(); if (e.message === 'none') return stop(F('none'), F('noneText'));
      if (e.message === 'off') return stop(F('closed'), F('closedText')); if (!['net', 'server', 'often'].includes(e.message)) console.error(e);
      stop(F('cant'), problem(e), F('retry'), () => PREVIEW ? route() : location.reload());
    }
  }
  if (!PREVIEW) { addEventListener('hashchange', () => { here = location.hash; route(); }); return void route(); }

  /* ---------- перегляд в адмінці ---------- */
  const tell = m => parent.postMessage(m, self.origin === 'null' ? '*' : self.origin); let last = null, seen = '';
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== self.origin) return; const m = e.data; dark = m.dark ?? null; if (m.lang) lang = m.lang;
    if (m.go) { if (lab && last) go(`#${m.go}.${last.id}.${m.go === 'm' ? last.own : last.her}`); return; }
    raw = {}; cur = null; link = null; req = null; for (const k of Object.keys(mind)) delete mind[k]; clearInterval(timer); clearTimeout(poll);
    if (m.run) { // справжній прохід сценарію, але все живе в пам'яті цього вікна
      const store = C.memory(); lab = C.Core(store, { fileOk: () => true }); const { main } = lab.admin.list(); last = null; lab.admin.save({ sid: main, def: m.def });
      const create = lab.pub.create; lab.pub.create = b => { const r = create(b); last = { id: r.id, own: r.key, her: store.get('req', r.id).her }; tell({ made: true }); return r; };
      return go('');
    }
    lab = null; const at = m.at, def = { ...m.def, screens: m.def.screens.map(s => ({ ...s, if: at.id === s.id ? null : s.if, fields: s.fields.map(f => ({ ...f, if: at.id === s.id ? null : f.if, quiz: !!f.right })) })) }; use(def, 'x'); // обраний екран показуємо повністю, навіть схований умовою
    const now = JSON.stringify([at, D.look.party]), fresh = seen && now !== seen; seen = now;
    if (at.k === 'screen') { const i = def.screens.findIndex(s => s.id === at.id); D.screens.forEach((s, n) => { if (n < i) { s.if = null; s.stop = false; } }); const cutAt = def.screens.findIndex(s => s.ask); if (cutAt >= 0 && i > cutAt) { req = C.fake(D, 'm', 'sent'); screen(at.id, true, req); } else screen(at.id, true); }
    else { const r = C.fake(D, at.k, at.s === 'ask' ? 'seen' : at.s); req = r; at.k === 'm' ? sender(r, true) : receiver(r, at.s === 'ask', true); if (fresh && at.s === 'yes') self.Fx?.party(D.look.party, shades()); }
    picking = !!m.pick; chosen = m.pick || null; if (chosen === true) chosen = null; document.body.classList.toggle('pick', picking); markSel(); if (m.ask) tell({ now: seenCss(m.ask) });
    if (fresh && D.look.motion !== 'none') $('view').firstChild.classList.add('in-' + D.look.motion);
  });
  // Вкладка «Деталі»: натискання вибирає частину сторінки, а не діє.
  let picking = false, chosen = null;
  const names = Object.entries(C.PARTS).map(([k, [sel]]) => [k, sel.split('::')[0]]).filter(([, s]) => s !== 'body').reverse(), partOf = e => names.find(([k, sel]) => k !== 'optOn' && k !== 'trackOn' && k !== 'trackDot' && e.matches(sel))?.[0];
  function chain(e) { const out = []; for (; e && e !== document.body && e.nodeType === 1; e = e.parentElement) { const part = partOf(e); if (part && !out.some(x => x.part === part)) out.push({ part, f: e.closest('[data-f]')?.dataset.f || '', el: e }); } return [...out, { part: 'page', f: '', el: document.body }]; }
  function markSel() { document.querySelectorAll('.d-sel').forEach(e => e.classList.remove('d-sel')); if (!picking || !chosen || chosen.part === 'page') return; const sel = C.PARTS[chosen.part][0].split('::')[0]; document.querySelectorAll(sel).forEach(e => { if (!chosen.f || e.closest('[data-f]')?.dataset.f === chosen.f) e.classList.add('d-sel'); }); }
  const px = v => Math.round(parseFloat(v) || 0), hexOf = v => { const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(v); return m && m[4] !== '0' ? '#' + m.slice(1, 4).map(x => (+x).toString(16).padStart(2, '0')).join('') : ''; };
  function seenCss(part) { const [sel, pseudo] = C.PARTS[part][0].split(/(?=::)/), e = part === 'page' ? document.body : document.querySelector(sel); if (!e) return {}; const s = getComputedStyle(e, pseudo); return { color: hexOf(s.color), bg: hexOf(s.backgroundColor), fs: px(s.fontSize), fw: px(s.fontWeight), lh: Math.round(parseFloat(s.lineHeight) / parseFloat(s.fontSize) * 100) || 120, ls: px(s.letterSpacing), al: { start: 'left', center: 'center', end: 'right', right: 'right' }[s.textAlign] || 'left', bw: px(s.borderTopWidth), bc: hexOf(s.borderTopColor), r: px(s.borderTopLeftRadius), px: px(s.paddingLeft), py: px(s.paddingTop), mt: px(s.marginTop), mb: px(s.marginBottom), h: px(s.height), w: Math.min(100, Math.round(e.offsetWidth / (e.parentElement?.clientWidth || 1) * 100)) || 100, o: Math.round(s.opacity * 100), sh: 0, mx: 0, my: 0, rot: 0, sc: 100, ang: 180, ba: 100 }; }
  document.addEventListener('mouseover', e => { if (!picking) return; document.querySelectorAll('.d-over').forEach(x => x.classList.remove('d-over')); const c = chain(e.target)[0]; if (c.part !== 'page') c.el.classList.add('d-over'); });
  for (const t of ['click', 'submit', 'pointerdown', 'mousedown', 'change']) document.addEventListener(t, e => {
    if (!picking || lab) return; e.preventDefault(); e.stopImmediatePropagation(); if (t !== 'click') return;
    const list = chain(e.target).map(({ part, f }) => ({ part, f })); tell({ picked: { list, now: seenCss(list[0].part) } });
  }, true);
  // Картинку можна тягнути мишкою просто в перегляді.
  addEventListener('pointerdown', e => {
    if (lab || picking || e.pointerType === 'touch' || e.button || !document.body.classList.contains('grab') || e.target.closest('.sheet,.load,button,a')) return; e.preventDefault();
    const wide = innerWidth >= 1000, p = (pic || D.look.pic)[wide ? 'wide' : 'phone'], x0 = p.x - e.clientX, y0 = p.y - e.clientY, lim = v => Math.round(Math.max(-600, Math.min(600, v)));
    const move = q => { p.x = lim(x0 + q.clientX); p.y = lim(y0 + q.clientY); place(); }, up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); tell({ moved: { x: p.x, y: p.y, wide } }); }; addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  tell({ ready: true });
})();
