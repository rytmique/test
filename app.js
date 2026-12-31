(() => {
  const $ = id => document.getElementById(id), v = id => $(id).value.trim(), app = $('app');
  const M = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  M.forEach((n, i) => $('m').add(new Option(n, i + 1)));

  // [питання для нього, підпис для неї, варіанти]. Кількість варіантів має збігатися з OPTIONS у server.cjs.
  const QS = [
    ['Ви вже спілкувалися з нею?', 'Спілкування', ['Так, переписуємось', 'Так, говорили по відео', 'Уже бачились', 'Ще ні']],
    ['Чого чекаєте від зустрічі?', 'Мета', ['Серйозні стосунки', 'Познайомитися ближче', 'Дружба', 'Ще не знаю']],
    ['Коли готові зустрітися?', 'Коли готовий', ['Цього місяця', 'За 1–3 місяці', 'Пізніше', 'Ще не знаю']],
    ['Як вам зручніше?', 'Як зручніше', ['Приїду до неї', 'Зустрітись на півдорозі', 'Спершу відеодзвінок']],
  ];
  const WAYS = { // підпис поля, тип поля, помилка
    Telegram: ['Телефон або @нікнейм у Telegram', 'text', 'Вкажіть телефон або @нікнейм'], WhatsApp: ['Номер WhatsApp', 'tel'], Viber: ['Номер Viber', 'tel'],
    Email: ['Ваш email', 'email', 'Перевірте email'], SMS: ['Номер телефону', 'tel'], 'Дзвінок': ['Номер телефону', 'tel'],
  };
  const BASE = { 1: 10, 2: 30, 4: 55, 5: 70 };
  let way = 'Telegram', timer, poll, link = null, req = null;

  /* ---------- дрібне ---------- */
  const two = n => String(n).padStart(2, '0');
  const word = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
  const when = (t, year) => new Date(t).toLocaleString('uk-UA', { day: 'numeric', month: 'long', ...(year && { weekday: 'long' }), hour: '2-digit', minute: '2-digit' });
  const day = t => new Date(t).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
  const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
  const store = (box, k, val) => { try { if (val === undefined) return JSON.parse(box().getItem(k)); if (val === null) box().removeItem(k); else box().setItem(k, JSON.stringify(val)); } catch { return null; } };
  const session = () => sessionStorage, local = () => localStorage; // у приватному режимі доступ до них може кидати помилку
  function rows(box, list) {
    box.replaceChildren(...list.filter(r => r[1]).map(([k, t, href]) => {
      const x = el('div'), dd = el('dd'); if (href) { const a = el('a', t); a.href = href; dd.append(a); } else dd.textContent = t;
      x.append(el('dt', k), dd); return x;
    }));
  }
  function mark(e, err, msg) { [].concat(e).forEach(x => x.setAttribute('aria-invalid', !!msg)); err.textContent = msg || ''; return !msg; }
  const need = (id, msg) => mark($(id), $(id + 'E'), v(id) ? '' : msg);
  const firstBad = f => f.querySelector('[aria-invalid=true]')?.focus();

  const ERR = { often: 'Забагато запитів за годину. Спробуйте пізніше.', full: 'Зараз не можемо прийняти новий запит. Спробуйте пізніше.', net: 'Немає зв’язку з сайтом. Перевірте інтернет і спробуйте ще раз.', server: 'На сайті сталася помилка. Спробуйте ще раз.' };
  async function api(name, data) {
    let res, out;
    try { res = await fetch('api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); out = await res.json(); } catch { throw new Error('net'); }
    if (!res.ok) throw new Error(out.error);
    return out;
  }
  // Кнопка чекає на відповідь: подвійний клік не створить двох запитів.
  async function busy(btn, out, job) {
    btn.disabled = true; out.textContent = '';
    try { await job(); } catch (e) { if (e.message === 'gone') gone(); else out.textContent = ERR[e.message] || 'Не вийшло. Перевірте введене і спробуйте ще раз.'; }
    btn.disabled = false;
  }
  async function copy(btn, text) {
    const old = btn.dataset.t ??= btn.textContent; let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', text); document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); btn.focus(); }
    btn.textContent = ok ? 'Скопійовано' : 'Скопіюйте вручну'; setTimeout(() => { btn.textContent = old; }, 2000);
  }

  /* ---------- екрани ---------- */
  function prog(x, line = '') { $('bar').style.width = x + '%'; $('pct').textContent = x + '%'; $('load').setAttribute('aria-valuenow', x); $('line').textContent = line; }
  function screen(n) {
    const changed = $('s' + n).hidden;
    app.dataset.step = n; if (BASE[n]) { prog(BASE[n]); app.removeAttribute('data-ok'); }
    [1, 2, 4, 5, 7, 8, 9].forEach(k => { $('s' + k).hidden = k !== n; });
    $('last').hidden = n !== 1 || !lastLink();
    if (changed) { scrollTo(0, 0); $('s' + n).querySelector('h1').focus({ preventScroll: true }); }
  }
  const letters = (a, b) => ((a || '')[0] || '') + ((b || '')[0] || '');
  function pair(a, b) { $('i1').textContent = a.toUpperCase() || 'Ви'; $('i2').textContent = b.toUpperCase() || '?'; }
  const typed = () => pair(letters(v('fn'), v('ln')), letters(v('wn')));

  function lastLink() {
    const l = store(local, 'last'); if (!l || !/^#m\./.test(l.hash)) return false;
    $('lastA').textContent = l.name; $('lastA').href = l.hash; return true;
  }

  /* ---------- його форма ---------- */
  function radios(box, name, list, on) { list.forEach((w, i) => { const l = el('label'), o = el('input'); o.type = 'radio'; o.name = name; o.value = i; o.id = name + i; o.onchange = () => on(w, i); l.append(o, w); box.append(l); }); }
  function pick(w) { way = w; const [t, type] = WAYS[w]; $('way' + Object.keys(WAYS).indexOf(w)).checked = true; $('toL').textContent = t; $('to').type = type; mark($('to'), $('toErr'), ''); }
  radios($('ways'), 'way', Object.keys(WAYS), pick);
  const ans = QS.map(() => null);
  const qmark = (i, msg) => mark([...document.getElementsByName('q' + i)], $('qe' + i), msg);
  QS.forEach(([q, , list], i) => {
    const f = el('fieldset'), b = el('div', null, 'ways'), e = el('p', '', 'err'); e.id = 'qe' + i;
    f.append(el('legend', q), b, e); $('qs').append(f); radios(b, 'q' + i, list, (_, n) => { ans[i] = n; qmark(i, ''); });
  });

  function age() {
    const d = +v('d'), m = +v('m'), y = +v('y'), t = new Date(y, m - 1, d), now = new Date(); let a = 0, msg = '';
    if (!d || !m || !(y >= 1900) || t.getDate() !== d || t.getMonth() !== m - 1 || t > now) msg = 'Перевірте дату: день, місяць і рік';
    else { a = now.getFullYear() - y - (now < new Date(now.getFullYear(), m - 1, d) ? 1 : 0); if (a < 18) msg = 'Сервіс лише для людей від 18 років'; }
    return mark([$('d'), $('m'), $('y')], $('dobErr'), msg) && a;
  }
  function toOk() {
    const t = v('to'), n = t.replace(/\D/g, '').length, tel = /^[+\d][\d\s()-]*$/.test(t) && n >= 7 && n <= 15;
    const ok = way === 'Email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) : way === 'Telegram' ? tel || /^@?[a-z]\w{3,31}$/i.test(t) : tel;
    return mark($('to'), $('toErr'), ok ? '' : WAYS[way][2] || 'Перевірте номер телефону');
  }

  // Чернетка живе лише у цій вкладці й зникає після створення запиту.
  const KEEP = ['fn', 'ln', 'd', 'm', 'y', 'wn', 'wm', 'to'];
  const draft = () => store(session, 'draft', { f: KEEP.map(id => $(id).value), way, ans });
  function restore() {
    const s = store(session, 'draft'); pick(s && WAYS[s.way] ? s.way : 'Telegram'); if (!s?.f) return;
    KEEP.forEach((id, i) => { $(id).value = s.f[i] ?? ''; });
    s.ans?.forEach((a, i) => { const o = $('q' + i + a); if (o) { o.checked = true; ans[i] = a; } });
  }
  function clear() { ['s1', 's2', 's4', 's5'].forEach(f => $(f).reset()); ans.fill(null); store(session, 'draft', null); pick('Telegram'); }

  ['s1', 's2', 's4', 's5'].forEach(f => $(f).addEventListener('input', e => {
    typed(); const t = e.target;
    if (t.closest('.dob')) mark([$('d'), $('m'), $('y')], $('dobErr'), ''); else if (t.id === 'to') mark(t, $('toErr'), ''); else if ($(t.id + 'E')) mark(t, $(t.id + 'E'), '');
    setTimeout(draft);
  }));
  $('s1').onsubmit = e => { e.preventDefault(); const a = need('fn', 'Напишіть ім’я'), b = age(); a && b ? screen(2) : firstBad(e.target); };
  $('s2').onsubmit = e => { e.preventDefault(); const a = need('wn', 'Напишіть її ім’я'), b = need('wm', 'Напишіть кілька слів'); a && b ? screen(4) : firstBad(e.target); };
  $('s4').onsubmit = e => { e.preventDefault(); toOk() ? screen(5) : firstBad(e.target); };
  $('s5').onsubmit = e => {
    e.preventDefault();
    if (!ans.map((a, i) => qmark(i, a === null ? 'Виберіть відповідь' : '')).every(Boolean)) return firstBad(e.target);
    const a = age(); if (!a) { screen(1); return firstBad($('s1')); }
    busy($('make'), $('makeErr'), async () => {
      const r = await api('create', { name: v('fn'), nick: v('ln'), age: a, herName: v('wn'), msg: v('wm'), way, to: v('to'), ans });
      const hash = `#m.${r.id}.${r.key}`; store(local, 'last', { hash, name: v('wn') }); clear(); location.hash = hash;
    });
  };
  document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => screen(+b.dataset.back); });

  /* ---------- спільне для обох сторінок запиту ---------- */
  function count(box, t) {
    const parts = [['днів', 'день', 'дні'], ['годин', 'година', 'години'], ['хвилин', 'хвилина', 'хвилини']];
    box.replaceChildren(...parts.map(() => { const d = el('div'); d.append(el('b'), el('span')); return d; }));
    const tick = () => {
      const x = Math.max(0, Math.ceil((t - Date.now()) / 6e4)); box.hidden = !x; if (!x) clearInterval(timer);
      [Math.floor(x / 1440), Math.floor(x / 60) % 24, x % 60].forEach((n, i) => { box.children[i].firstChild.textContent = i ? two(n) : n; box.children[i].lastChild.textContent = word(n, parts[i][1], parts[i][2], parts[i][0]); });
    };
    tick(); timer = setInterval(tick, 1000);
  }
  function contactHref(w, to) {
    const d = to.replace(/\D/g, ''), full = to[0] === '+' || /^380\d{9}$/.test(d) ? d : /^0\d{9}$/.test(d) ? '38' + d : '';
    if (w === 'Email') return 'mailto:' + to;
    if (w === 'Telegram' && /[a-z]/i.test(to)) return 'https://t.me/' + to.replace('@', '');
    if (w === 'SMS') return 'sms:' + (full ? '+' + full : d);
    if (w === 'Дзвінок' || !full) return 'tel:' + (full ? '+' + full : d);
    return { Telegram: 'https://t.me/+', WhatsApp: 'https://wa.me/', Viber: 'viber://chat?number=%2B' }[w] + full;
  }
  const facts = r => (r.ans || []).map((a, i) => [QS[i][1], QS[i][2][a]]);
  const person = r => r.name + (r.nick ? ` (${r.nick})` : '');

  // 100% лише коли вона відповіла, відлік лише коли вона погодилась і сама вказала дату.
  const ST = {
    sent: [75, () => 'Запит готовий, надішліть його', r => `Це посилання лише для неї. ${r.herName} відкриє його, прочитає запит і відповість. Реєструватися не треба.`, 'Чекаємо, поки вона відкриє'],
    seen: [85, () => 'Вона відкрила запит', () => 'Чи відповідати, вирішує вона. Відповідь з’явиться на цій сторінці.', 'Чекаємо на її відповідь'],
    yes: [100, r => `${r.herName} погодилась на зустріч`, () => 'Дату й місце вказала вона сама.', 'Вона відповіла'],
    no: [100, r => `${r.herName} відмовилась`, () => 'Це її рішення. Запит закрито, його вміст стерто.', 'Вона відповіла'],
  };
  function mine(r) {
    const [pc, t, sub, line] = ST[r.state], open = r.state === 'sent' || r.state === 'seen', yes = r.state === 'yes';
    prog(pc, line); app.toggleAttribute('data-ok', yes); pair(letters(r.name, r.nick), letters(r.herName));
    $('mt').textContent = t(r); $('mp').textContent = sub(r);
    $('give').hidden = !open;
    if (open) {
      const url = `${location.origin}${location.pathname}#v.${link.id}.${r.her}`, say = `Привіт! Це ${r.name}. Запрошую вас на зустріч, тут подробиці:`;
      $('url').value = url;
      $('shT').href = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(say)}`;
      $('shV').href = 'viber://forward?text=' + encodeURIComponent(say + ' ' + url); $('shW').href = 'https://wa.me/?text=' + encodeURIComponent(say + ' ' + url);
    }
    $('meet').hidden = !yes; $('left').hidden = true;
    if (yes) { rows($('meet'), [['Коли', when(r.when, 1)], ['Де', r.place], ['Її відповідь', r.reply]]); count($('left'), r.when); }
    $('track').replaceChildren(...[['Запит створено', r.at.sent], ['Вона відкрила', r.at.seen], [yes ? 'Вона погодилась' : r.state === 'no' ? 'Вона відмовилась' : 'Вона відповіла', r.at[r.state === 'yes' || r.state === 'no' ? r.state : '']]]
      .map(([x, d]) => el('li', x + (d ? ', ' + when(d) : ''), d ? 'on' : '')));
    $('sumBox').hidden = r.state === 'no';
    rows($('sum'), [['Ви', person(r) + (r.age ? ', ' + r.age : '')], ['Вона', r.herName], ['Повідомлення', r.msg], ...facts(r), ['Ваш контакт', r.to && `${r.way}, ${r.to}`]]);
    $('keep').textContent = `Збережіть посилання на цю сторінку, щоб побачити відповідь з іншого пристрою. Нікому його не показуйте. Запит зникне ${day(r.expires)}.`;
    screen(7);
  }
  function hers(r) {
    const yes = r.state === 'yes', no = r.state === 'no', open = !yes && !no;
    prog(open ? 85 : 100, open ? 'Чекаємо на вашу відповідь' : 'Ви відповіли'); app.toggleAttribute('data-ok', yes); pair(letters(r.name, r.nick), letters(r.herName));
    $('ht').textContent = yes ? 'Ви погодились на зустріч' : no ? 'Ви відмовились' : 'Вам надіслали запит на зустріч';
    $('hp').textContent = yes ? `${r.name} уже бачить дату й місце.` : no ? `${r.name} побачить лише відмову. Повідомлення й контакти стерто.` : `Вам пише ${person(r)}, ${r.age} ${word(r.age, 'рік', 'роки', 'років')}.`;
    $('letter').hidden = !open; $('choice').hidden = !open; $('agree').hidden = true; $('mind').hidden = !yes;
    $('meet2').hidden = !yes; $('left2').hidden = true;
    if (open) { $('msg').textContent = r.msg; rows($('about'), facts(r)); }
    if (yes) { rows($('meet2'), [['Коли', when(r.when, 1)], ['Де', r.place], [r.way, r.to, contactHref(r.way, r.to)], ['Ваша відповідь', r.reply]]); count($('left2'), r.when); }
    $('hn').textContent = open ? `Відповідати не обов’язково. ${r.name} бачить лише, що ви відкрили запит.` : yes ? 'На першу зустріч вибирайте людне місце і скажіть комусь із близьких, куди йдете.' : '';
    screen(8);
  }
  function stop(title, text, btn) {
    clearInterval(timer); clearTimeout(poll); app.removeAttribute('data-ok'); prog(0); pair('', '');
    $('gt').textContent = title; $('gp').textContent = text; $('again').textContent = btn; screen(9);
  }
  function gone(title = 'Цього запиту вже немає', text = 'Його видалили або минув термін. Можливо, посилання скопійоване не повністю.') {
    if (store(local, 'last')?.hash === location.hash) store(local, 'last', null);
    stop(title, text, 'Створити новий запит');
  }
  const paint = r => { req = r; clearInterval(timer); (r.role === 'm' ? mine : hers)(r); };

  // Його сторінка сама перевіряє, чи є відповідь, поки вкладка відкрита.
  function watch() {
    clearTimeout(poll); if (link?.role !== 'm') return;
    poll = setTimeout(async () => {
      const at = link;
      if (!document.hidden) try { const r = await api('view', at); if (at === link && (r.state !== req.state || r.when !== req.when)) paint(r); } catch (e) { if (e.message === 'gone' && at === link) return gone(); }
      if (at === link) watch();
    }, 15000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && link?.role === 'm' && req && !$('s7').hidden) { const at = link; api('view', at).then(r => { if (at === link && r.state !== req.state) paint(r); }, () => {}); } });

  $('copy').onclick = () => copy($('copy'), $('url').value);
  $('save').onclick = () => copy($('save'), location.href);
  $('url').onfocus = () => $('url').select();
  $('again').onclick = () => { if (location.hash) location.hash = ''; else route(); };

  /* ---------- її відповідь ---------- */
  const failOf = b => b.closest('.sheet').querySelector('.fail');
  const send = (btn, data) => busy(btn, failOf(btn), async () => {
    try { paint(await api('answer', { ...link, ...data })); } catch (e) { if (e.message === 'done') return paint(await api('view', link)); throw e; }
  });
  const localTime = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`; };
  $('yes').onclick = () => { $('choice').hidden = true; $('agree').hidden = false; $('when').min = localTime(Date.now()); $('when').max = localTime(Date.now() + 364 * 864e5); $('when').focus(); };
  $('agreeBack').onclick = () => { $('choice').hidden = false; $('agree').hidden = true; $('yes').focus(); };
  $('agree').oninput = e => { const x = $(e.target.id + 'E'); if (x) mark(e.target, x, ''); };
  $('agree').onsubmit = e => {
    e.preventDefault(); const t = new Date($('when').value).getTime(), now = Date.now();
    const a = mark($('when'), $('whenE'), !t ? 'Вкажіть дату й час' : t <= now ? 'Цей час уже минув' : t > now + 365 * 864e5 ? 'Виберіть дату в межах року' : '');
    const b = need('place', 'Напишіть, де зустрінетесь'), c = mark($('adult'), $('adultE'), $('adult').checked ? '' : 'Сервіс лише для людей від 18 років');
    if (!(a && b && c)) return firstBad(e.target);
    send(e.submitter || e.target.querySelector('.yes'), { yes: true, when: t, place: v('place'), reply: v('reply'), adult: true });
  };
  // Незворотні дії просять натиснути вдруге.
  function twice(btn, job) {
    const old = btn.textContent; let t; const off = () => { btn.textContent = old; btn.classList.remove('sure'); clearTimeout(t); };
    btn.onclick = () => { if (btn.classList.contains('sure')) { off(); return job(btn); } btn.classList.add('sure'); btn.textContent = 'Точно? Натисніть ще раз'; t = setTimeout(off, 5000); };
  }
  twice($('no'), b => send(b, { yes: false }));
  twice($('mind'), b => send(b, { yes: false }));
  document.querySelectorAll('[data-del]').forEach(b => twice(b, () => busy(b, failOf(b), async () => { await api('delete', link); gone('Запит видалено', 'Усі дані стерто, посилання більше не працюють.'); })));

  /* ---------- адреса: #m.… його сторінка, #v.… її сторінка, без нічого форма ---------- */
  async function route() {
    clearInterval(timer); clearTimeout(poll); req = null; link = null;
    const h = location.hash; if (!/^#[mv]\./.test(h)) { typed(); return screen(1); }
    const [, id, key] = h.split('.'), at = link = { role: h[1], id, key };
    try { const r = await api('view', at); if (at !== link) return; paint(r); watch(); } catch (e) {
      if (at !== link) return; if (e.message === 'gone') return gone();
      stop('Не вдалося відкрити запит', ERR[e.message] || ERR.server, 'Спробувати ще раз'); $('again').dataset.retry = '1';
    }
  }
  $('again').addEventListener('click', e => { if ($('again').dataset.retry) { delete $('again').dataset.retry; e.stopImmediatePropagation(); location.reload(); } }, true);
  addEventListener('hashchange', route);
  restore(); route();
})();
