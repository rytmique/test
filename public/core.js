// Спільна логіка сайту: опис сценарію, перевірка введеного, запити. Працює і на сервері, і в браузері (перегляд в адмінці).
(function (root, make) { if (typeof module === 'object') module.exports = make(); else root.Core = make(); })(typeof self === 'undefined' ? this : self, () => {
  class Fail extends Error { constructor(code, error, more) { super(error); this.code = code; Object.assign(this, more); this.more = more; } }
  const DAY = 864e5, WAYS = ['Telegram', 'WhatsApp', 'Viber', 'Email', 'SMS', 'Дзвінок'];
  const TYPES = { text: 'Короткий текст', long: 'Довгий текст', choice: 'Один варіант', multi: 'Кілька варіантів', contact: 'Спосіб зв’язку', birth: 'Дата народження', datetime: 'Дата й час', date: 'Дата', number: 'Число', email: 'Email', phone: 'Телефон', check: 'Галочка', info: 'Просто текст' };
  const FONTS = { sans: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', serif: 'Georgia,"Times New Roman",serif', round: 'ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","Trebuchet MS",sans-serif', mono: 'ui-monospace,"SF Mono",Menlo,Consolas,monospace' };

  /* ---------- кольори ---------- */
  const COLORS = { sky1: 'Небо вгорі', sky2: 'Небо посередині', sky3: 'Небо внизу', sun: 'Сонце', sheet: 'Картка', bg: 'Поля й плашки', ink: 'Текст', mute: 'Другорядний текст', line: 'Лінії', him: 'Перший колір', her: 'Другий колір', btn: 'Кнопка', btnInk: 'Текст кнопки', bad: 'Помилка' };
  const pal = s => Object.fromEntries(s.split(' ').map((c, i) => [Object.keys(COLORS)[i], '#' + c]));
  const THEMES = {
    'Захід сонця': [pal('ffd9c2 f9a99b d9738f ffe9b8 ffffff f3f2f7 211a2c 6a6377 d6d2df 2b5f8f d43a63 211a2c ffffff b3261e'), pal('1b1430 4a2350 8a3558 f0a860 211c2b 17131e f2eff7 a79fb6 3d364a 5b9bd3 f0668a f2eff7 17131e ff9a92')],
    'Ранок на морі': [pal('d3f1f5 8fd3dc 2f93a8 fff3c4 ffffff eaf6f7 0d2f38 4d6b73 c5dde1 0f6f86 e8622c 0f4a5a ffffff b3261e'), pal('06222b 0d4452 1d7285 ffd98a 0d2a33 071c23 e9f6f8 9fbcc3 24505c 5fc3d6 ff9263 e9f6f8 071c23 ff9a92')],
    'Соняхи': [pal('6db3f2 a9d6fb ffd34d fff1a8 ffffff fff6d6 2a1c08 6e5a3a e8d9ae 1f5fae c85a00 1f5fae ffffff b3261e'), pal('0f2443 1d3f73 a86a00 ffd34d 1b2233 121826 fff4d6 b9b198 3a4358 7db2f2 ffb14d ffd34d 1a1405 ff9a92')],
    'Полуниця': [pal('fff0f2 ffc4cf f0587a ffffff ffffff fdeef1 3b0a18 7d4a58 f0cdd5 7a1230 e0224e e0224e ffffff a01212'), pal('2a0712 5c1029 a51d45 ffb3c4 2b0f18 1c0810 ffeef2 cf9fad 57293a ff9db4 ff5c84 ff5c84 22060e ffb1a8')],
    'Чорно-біла': [pal('ffffff f1f1f1 d9d9d9 ffffff ffffff f3f3f3 111111 595959 cfcfcf 111111 6b6b6b 111111 ffffff b3261e'), pal('0a0a0a 161616 262626 3a3a3a 1a1a1a 0e0e0e f5f5f5 a8a8a8 3a3a3a f5f5f5 9a9a9a f5f5f5 111111 ff9a92')],
  };
  const PEOPLE = { hisSkin: '#e8b48f', hisHair: '#3a2620', hisShirt: '#2b5f8f', herSkin: '#f3c6a5', herHair: '#5b3524', herShirt: '#d43a63' };

  /* ---------- дрібні тексти: [типово, пояснення для адмінки] ---------- */
  const UI = {
    step: ['Крок {n} з {all}', 'Номер кроку'], next: ['Далі', 'Кнопка далі'], finish: ['Створити запит', 'Кнопка на останньому екрані'], back: ['Назад', 'Кнопка назад'], accepted: ['Відповіді прийнято', 'Кнопка, поки йде відлік'],
    you: ['Ви', 'Перший кружок, поки немає імені'], who: ['?', 'Другий кружок, поки немає імені'],
    have: ['У вас уже є запит:', 'Підказка, якщо запит уже створено'], recipient: ['Вона', 'Хто отримує запит (у тексті про дані)'], privacy: ['Що буде з вашими даними', 'Заголовок тексту про дані'],
    copy: ['Скопіювати', 'Кнопка копіювання'], copied: ['Скопійовано', 'Після копіювання'], mine: ['Ваш запит', 'Заголовок підсумку'],
    save: ['Скопіювати посилання на цю сторінку', 'Кнопка на сторінці статусу'], keep: ['Збережіть посилання на цю сторінку, щоб побачити відповідь з іншого пристрою. Нікому його не показуйте. Запит зникне {expires}.', 'Пояснення під нею'],
    del: ['Видалити запит', 'Кнопка видалення'], sure: ['Точно? Натисніть ще раз', 'Підтвердження видалення чи відмови'], deleted: ['Запит видалено', 'Після видалення'], deletedText: ['Усі дані стерто, посилання більше не працюють.', 'Пояснення після видалення'],
    gone: ['Цього запиту вже немає', 'Якщо посилання не працює'], goneText: ['Його видалили або минув термін. Можливо, посилання скопійоване не повністю.', 'Пояснення'], again: ['Створити новий запит', 'Кнопка почати заново'],
    eRequired: ['Заповніть це поле', 'Помилка: порожньо'], ePick: ['Виберіть відповідь', 'Помилка: не вибрано'], eCheck: ['Поставте галочку, щоб продовжити', 'Помилка: немає галочки'], eDate: ['Перевірте дату', 'Помилка: дата'], eYoung: ['Сервіс лише для людей від {min} років', 'Помилка: вік'],
    ePast: ['Цей час уже минув', 'Помилка: минулий час'], eFar: ['Виберіть дату в межах року', 'Помилка: далека дата'], eEmail: ['Перевірте email', 'Помилка: email'], ePhone: ['Перевірте номер телефону', 'Помилка: телефон'], eContact: ['Вкажіть телефон або @нікнейм', 'Помилка: Telegram'], eNumber: ['Перевірте число', 'Помилка: число'], eWrong: ['Відповідь неправильна, спробуйте ще раз', 'Помилка: тест'],
  };

  /* ---------- перевірка тексту ---------- */
  // керівні символи й перевертання напрямку тексту: ними підробляють вигляд імен і посилань
  const tidy = v => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim() : '';
  const isPhone = t => { const n = t.replace(/\D/g, '').length; return /^[+\d][\d\s()-]*$/.test(t) && n >= 7 && n <= 15; };
  const isEmail = t => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) && t.length <= 100;
  const SECRET = /паспорт|passport|\bcvv|\bcvc|номер\p{L}*\s+(банківськ\p{L}*\s+)?карт|банківськ\p{L}*\s+карт|card\s*number|пін-?\s?код|пароль|password|рнокпп|податков\p{L}*\s+номер|id-?карт/iu;

  // Одне поле: повертає чисте значення, null для порожнього або кидає Fail з причиною.
  function value(f, v) {
    const bad = why => { throw new Fail(400, 'field', { where: f.id, why }); };
    if (f.type === 'info') return null;
    if (typeof v === 'string') v = tidy(v);
    if (v == null || v === '' || v === false || (Array.isArray(v) && !v.length) || (f.type === 'contact' && !tidy(v.to))) { if (f.req) bad(f.type === 'check' ? 'eCheck' : f.type === 'choice' || f.type === 'multi' ? 'ePick' : 'eRequired'); return null; }
    const now = Date.now(), text = () => { if (typeof v !== 'string' || v.length > (f.max || 100)) bad('eRequired'); return v; };
    switch (f.type) {
      case 'text': case 'long': return text();
      case 'number': if (typeof v !== 'number' || !Number.isFinite(v) || (f.min != null && v < f.min) || (f.max != null && v > f.max)) bad('eNumber'); return v;
      case 'birth': if (!Number.isInteger(v) || v > 120 || v < 0) bad('eDate'); if (v < Math.max(18, f.min || 18)) bad('eYoung'); return v; // зберігаємо лише вік
      case 'date': if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v))) bad('eDate'); return v;
      case 'datetime': if (!Number.isInteger(v)) bad('eDate'); if (v <= now) bad('ePast'); if (v > now + 365 * DAY) bad('eFar'); return v;
      case 'email': if (typeof v !== 'string' || !isEmail(v)) bad('eEmail'); return v;
      case 'phone': if (typeof v !== 'string' || !isPhone(v)) bad('ePhone'); return v;
      case 'contact': { const to = tidy(v.to); if (!f.opts.includes(v.way)) bad('ePick'); if (v.way === 'Email' ? !isEmail(to) : v.way === 'Telegram' ? !isPhone(to) && !/^@?[a-z]\w{3,31}$/i.test(to) : !isPhone(to)) bad(v.way === 'Email' ? 'eEmail' : v.way === 'Telegram' ? 'eContact' : 'ePhone'); return { way: v.way, to }; }
      case 'choice': if (!Number.isInteger(v) || v < 0 || v >= f.opts.length) bad('ePick'); return v;
      case 'multi': if (!Array.isArray(v) || new Set(v).size !== v.length || v.some(i => !Number.isInteger(i) || i < 0 || i >= f.opts.length)) bad('ePick'); return [...v].sort((a, b) => a - b);
      case 'check': if (v !== true) bad('eCheck'); return true;
    }
  }
  const visible = (screens, vals) => { const seen = {}; return screens.filter(s => { const ok = !s.if || (s.if.f in seen && vals[s.if.f] === s.if.is); if (ok) for (const f of s.fields) seen[f.id] = 1; return ok; }); };
  const isRight = (f, v) => f.type === 'choice' ? f.opts[v] === f.right : String(v).trim().toLowerCase() === f.right.toLowerCase();

  /* ---------- перевірка сценарію з адмінки: лишає тільки відомі поля ---------- */
  function clean(d, imageOk = u => /^\/img\/[0-9a-f]{32}\.(png|jpg|webp)$/.test(u)) {
    const no = text => { throw new Fail(400, 'scenario', { text }); };
    if (!d || typeof d !== 'object') no('Порожній сценарій');
    const str = (v, max, where, min = 0) => { v = tidy(v); if (v.length < min) no(`${where}: напишіть текст`); if (v.length > max) no(`${where}: задовго, можна до ${max} знаків`); if (SECRET.test(v)) no(`${where}: паспорт, картки й паролі тут збирати не можна`); return v; };
    const num = (v, a, b, def) => v === '' || v == null || !Number.isFinite(+v) ? def : Math.min(b, Math.max(a, +v));
    const hex = (v, def) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : def;
    const arr = (v, max, where) => { v = Array.isArray(v) ? v : []; if (v.length > max) no(`${where}: забагато, можна до ${max}`); return v; };
    const ids = new Set();
    const field = (f, where, mine) => {
      const type = Object.hasOwn(TYPES, f?.type) ? f.type : 'text', name = `${where}, поле «${String(f?.label || TYPES[type]).slice(0, 40)}»`;
      const id = String(f?.id || ''); if (!/^[a-zA-Z]\w{0,23}$/.test(id)) no(`${name}: код має бути латиницею без пробілів`); if (ids.has(id)) no(`${name}: код «${id}» уже зайнятий іншим полем`); ids.add(id);
      const o = { id, type, label: str(f.label, type === 'info' ? 1000 : 200, name, 1), hint: str(f.hint, 100, name), req: !!f.req && type !== 'info', half: !!f.half };
      if (type === 'text' || type === 'long') { o.ph = str(f.ph, 200, name); o.max = num(f.max, 1, type === 'long' ? 2000 : 300, type === 'long' ? 600 : 100); }
      if (['number', 'email', 'phone', 'contact'].includes(type)) o.ph = str(f.ph, 100, name);
      if (type === 'number') { o.min = num(f.min, -1e9, 1e9, null); o.max = num(f.max, -1e9, 1e9, null); }
      if (type === 'birth') o.min = num(f.min, 18, 99, 18);
      if (type === 'choice' || type === 'multi') { o.opts = arr(f.opts, 30, name).map(x => str(x, 120, name)).filter(Boolean); if (o.opts.length < 2) no(`${name}: додайте хоча б два варіанти`); if (new Set(o.opts).size < o.opts.length) no(`${name}: варіанти повторюються`); }
      if (type === 'contact') { o.opts = WAYS.filter(w => f.opts?.includes(w)); if (!o.opts.length) no(`${name}: виберіть хоча б один спосіб`); }
      if (mine) {
        o.show = ['her', 'yes', 'none'].includes(f.show) ? f.show : type === 'contact' ? 'yes' : type === 'check' ? 'none' : 'her';
        o.short = str(f.short, 60, name); o.row = f.row !== false;
        if (type === 'text' || type === 'choice') { o.right = str(f.right, 120, name); o.wrong = str(f.wrong, 200, name); if (o.right) { o.show = 'none'; o.req = true; if (type === 'choice' && !o.opts.includes(o.right)) no(`${name}: правильної відповіді немає серед варіантів`); } }
      }
      return o;
    };
    const texts = (o, rules, where) => Object.fromEntries(Object.entries(rules).map(([k, [max, min]]) => [k, str(o?.[k], max, where, min)]));

    const screens = arr(d.screens, 30, 'Екрани').map((s, i) => {
      const where = `Екран ${i + 1}`, fields = arr(s?.fields, 30, where).map(f => field(f, where, true));
      return { id: /^\w{1,12}$/.test(s?.id) ? s.id : 's' + (i + 1), ...texts(s, { title: [160, 1], lead: [600, 0], note: [600, 0], next: [40, 0] }, where), seconds: Math.round(num(s.seconds, 0, 120, 0)), pct: num(s.pct, 0, 99, null), if: s.if?.f ? { f: String(s.if.f), is: +s.if.is } : null, fields };
    });
    if (!screens.length) no('Додайте хоча б один екран');
    if (new Set(screens.map(s => s.id)).size < screens.length) screens.forEach((s, i) => { s.id = 's' + (i + 1); });
    const before = {};
    screens.forEach((s, i) => { if (s.if) { const f = before[s.if.f]; if (!f) no(`Екран ${i + 1}: умова посилається на питання, якого немає на попередніх екранах`); if (!f.opts[s.if.is]) no(`Екран ${i + 1}: виберіть відповідь в умові`); } for (const f of s.fields) if (f.type === 'choice') before[f.id] = f; });

    const her = { ...texts(d.her, { title: [160, 1], lead: [600, 0], note: [600, 0], yes: [40, 1], no: [40, 1], submit: [40, 1], yesTitle: [160, 1], yesText: [600, 0], yesNote: [600, 0], mind: [60, 1], noTitle: [160, 1], noText: [600, 0] }, 'Сторінка отримувача'), fields: arr(d.her?.fields, 20, 'Сторінка отримувача').map(f => field(f, 'Сторінка отримувача', false)) };
    const status = { track: texts(d.status?.track, { created: [60, 1], opened: [60, 1], answered: [60, 1], agreed: [60, 1], refused: [60, 1] }, 'Історія запиту'), count: her.fields.some(f => f.id === d.status?.count && f.type === 'datetime') ? d.status.count : '' };
    for (const [k, def] of [['sent', 75], ['seen', 85], ['yes', 100], ['no', 100]]) status[k] = { pct: num(d.status?.[k]?.pct, 0, k === 'sent' || k === 'seen' ? 99 : 100, def), // 100% лише коли отримувач відповів
      ...texts(d.status?.[k], { title: [160, 1], text: [600, 0], line: [80, 0] }, 'Статуси') };

    const L = d.look || {}, base = THEMES['Захід сонця'], tone = (p, def) => Object.fromEntries(Object.keys(COLORS).map(k => [k, hex(p?.[k], def[k])]));
    const image = tidy(L.image); if (image && !imageOk(image)) no('Вигляд: картинку треба завантажити ще раз');
    const look = {
      light: tone(L.light, base[0]), dark: tone(L.dark, base[1]), night: L.night !== false, scene: ['couple', 'image', 'none'].includes(L.scene) ? L.scene : 'couple', image, imageY: Math.round(num(L.imageY, -250, 250, 0)), // зсув картинки на телефоні, px: більше нуля вниз
     
      people: Object.fromEntries(Object.entries(PEOPLE).map(([k, def]) => [k, hex(L.people?.[k], def)])), beard: L.beard !== false, sun: L.sun !== false,
      font: Object.hasOwn(FONTS, L.font) ? L.font : 'sans', round: num(L.round, 0, 30, 20), size: num(L.size, 80, 130, 100), bar: L.bar !== false, circles: L.circles !== false,
    };
    if (look.scene === 'image' && !image) look.scene = 'none';
    const own = screens.flatMap(s => s.fields), pick = v => (Array.isArray(v) ? v : []).filter(id => own.some(f => f.id === id && f.type === 'text' && f.show === 'her')).slice(0, 2);
    const slug = tidy(d.slug).toLowerCase(); if (!/^[a-z0-9-]{1,40}$/.test(slug)) no('Адреса: лише латинські літери, цифри й дефіс');
    return {
      name: str(d.name, 80, 'Назва сценарію', 1), slug, title: str(d.title, 80, 'Назва вкладки', 1), desc: str(d.desc, 200, 'Опис для месенджерів'), keep: Math.round(num(d.keep, 1, 90, 30)),
      screens, her, status, look, circle: { his: pick(d.circle?.his), her: pick(d.circle?.her) },
      share: { text: str(d.share?.text, 300, 'Текст для месенджера'), telegram: d.share?.telegram !== false, viber: d.share?.viber !== false, whatsapp: d.share?.whatsapp !== false },
      ui: Object.fromEntries(Object.entries(UI).map(([k, [def]]) => [k, str(d.ui?.[k], 300, 'Дрібні тексти') || def])),
    };
  }

  /* ---------- готові сценарії ---------- */
  const F = (id, type, label, x) => ({ id, type, label, ...x }), R = { req: true };
  function dating() {
    return {
      name: 'Запит на знайомство', slug: 'znayomstvo', title: 'Запит на знайомство', desc: 'Подивіться, хто хоче зустрітися. Відповідати чи ні, вирішуєте ви.', keep: 30,
      circle: { his: ['name', 'nick'], her: ['herName'] },
      share: { text: 'Привіт! Це {name}. Запрошую вас на зустріч, тут подробиці:' },
      screens: [
        { id: 's1', pct: 10, title: 'Розкажіть про себе', lead: 'Заповніть запит і надішліть їй посилання. Чи зустрічатися, вирішить вона.', fields: [F('name', 'text', 'Ім’я', { ...R, half: true, max: 40, row: false }), F('nick', 'text', 'Нікнейм', { hint: 'якщо є', half: true, max: 40, row: false }), F('age', 'birth', 'Дата народження', { ...R, short: 'Вік', row: false })] },
        { id: 's2', pct: 30, title: 'Кого хочете запросити?', fields: [F('herName', 'text', 'Її ім’я', { ...R, max: 40, row: false }), F('msg', 'long', 'Повідомлення для неї', { ...R, ph: 'Звідки ви знайомі й чому хочете зустрітися' })] },
        { id: 's3', pct: 55, title: 'Куди їй вам написати?', note: 'Вона побачить цей контакт, лише якщо погодиться на зустріч.', fields: [F('contact', 'contact', 'Виберіть спосіб', { ...R, short: 'Контакт', opts: WAYS, show: 'yes' })] },
        { id: 's4', pct: 70, title: 'Кілька питань про зустріч', lead: 'Відповіді допоможуть їй вирішити.', fields: [
          F('talked', 'choice', 'Ви вже спілкувалися з нею?', { ...R, short: 'Спілкування', opts: ['Так, переписуємось', 'Так, говорили по відео', 'Уже бачились', 'Ще ні'] }),
          F('goal', 'choice', 'Чого чекаєте від зустрічі?', { ...R, short: 'Мета', opts: ['Серйозні стосунки', 'Познайомитися ближче', 'Дружба', 'Ще не знаю'] }),
          F('ready', 'choice', 'Коли готові зустрітися?', { ...R, short: 'Коли готовий', opts: ['Цього місяця', 'За 1–3 місяці', 'Пізніше', 'Ще не знаю'] }),
          F('how', 'choice', 'Як вам зручніше?', { ...R, short: 'Як зручніше', opts: ['Приїду до неї', 'Зустрітись на півдорозі', 'Спершу відеодзвінок'] })] },
      ],
      her: {
        title: 'Вам надіслали запит на зустріч', lead: 'Вам пише {name} ({nick}), {age}.', note: 'Відповідати не обов’язково. {name} бачить лише, що ви відкрили запит.', yes: 'Погодитись', no: 'Відмовитись', submit: 'Підтвердити зустріч',
        yesTitle: 'Ви погодились на зустріч', yesText: '{name} уже бачить дату й місце.', yesNote: 'На першу зустріч вибирайте людне місце і скажіть комусь із близьких, куди йдете.', mind: 'Я передумала', noTitle: 'Ви відмовились', noText: '{name} побачить лише відмову. Повідомлення й контакти стерто.',
        fields: [F('when', 'datetime', 'Коли зустрінетесь', R), F('place', 'text', 'Де', { ...R, max: 120, ph: 'Кав’ярня, парк, відеодзвінок' }), F('reply', 'text', 'Ваш контакт або відповідь', { hint: 'за бажанням' }), F('adult', 'check', 'Мені вже є 18 років', R)],
      },
      status: {
        count: 'when', track: { created: 'Запит створено', opened: 'Вона відкрила', answered: 'Вона відповіла', agreed: 'Вона погодилась', refused: 'Вона відмовилась' },
        sent: { pct: 75, title: 'Запит готовий, надішліть його', text: 'Це посилання лише для неї. {herName} відкриє його, прочитає запит і відповість. Реєструватися не треба.', line: 'Чекаємо, поки вона відкриє' },
        seen: { pct: 85, title: 'Вона відкрила запит', text: 'Чи відповідати, вирішує вона. Відповідь з’явиться на цій сторінці.', line: 'Чекаємо на її відповідь' },
        yes: { pct: 100, title: '{herName} погодилась на зустріч', text: 'Дату й місце вказала вона сама.', line: 'Вона відповіла' },
        no: { pct: 100, title: '{herName} відмовилась', text: 'Це її рішення. Запит закрито, його вміст стерто.', line: 'Вона відповіла' },
      },
    };
  }
  function full() { // усе, що було в першому макеті: більше полів, паузи з відліком, тестові питання
    const d = dating(), [s1, s2, s3, s4] = d.screens; Object.assign(d, { name: 'Повний, як у макеті', slug: 'povnyi' });
    s2.fields.splice(1, 0, F('herNick', 'text', 'Її нікнейм', { hint: 'якщо знаєте', half: true, max: 40 }), F('herAge', 'number', 'Вік', { hint: 'приблизно', half: true, min: 18, max: 120, short: 'Ваш вік' }), F('city', 'text', 'Країна, місто', { short: 'Звідки ви', max: 80 }), F('profile', 'text', 'ID або посилання на її профіль', { short: 'Ваш профіль', max: 200 }));
    s4.fields.push(F('sure', 'choice', 'Ви точно хочете зустрітися саме з цією жінкою?', { ...R, show: 'none', opts: ['Так, точно', 'Ще думаю'] }));
    d.screens = [s1, s2, { id: 'p1', pct: 45, seconds: 10, title: 'Хвилинку', lead: 'Перевірте подумки, чи все вказали правильно.' }, s3, s4,
      { id: 'q0', pct: 72, title: 'Не поспішайте', lead: 'Подумайте ще раз. Можна повернутися назад або все одно продовжити.', next: 'Продовжити', if: { f: 'sure', is: 1 }, fields: [] },
      { id: 'p2', pct: 74, seconds: 10, title: 'Останній крок', lead: 'Поки йде відлік, дайте відповідь на два питання.', note: 'Правильна відповідь на обидва питання: «тест». Замініть їх на свої.', fields: [F('t1', 'text', 'Тестове питання 1', { right: 'тест' }), F('t2', 'text', 'Тестове питання 2', { right: 'тест' })] }];
    return d;
  }
  function blank() {
    const d = dating();
    return { ...d, name: 'Новий сценарій', slug: 'novyi', title: 'Новий сценарій', desc: '', circle: { his: ['name'], her: [] }, screens: [{ id: 's1', title: 'Перший екран', lead: '', fields: [F('name', 'text', 'Ім’я', { ...R, row: false })] }], her: { ...d.her, title: 'Вам надіслали запит', lead: 'Від: {name}' }, status: { ...d.status, sent: { ...d.status.sent, text: 'Це посилання лише для отримувача. Реєструватися не треба.' }, yes: { ...d.status.yes, title: 'Запит прийнято' }, no: { ...d.status.no, title: 'Запит відхилено' } } };
  }
  const TEMPLATES = { dating: ['Запит на знайомство', dating], full: ['Повний, як у макеті', full], blank: ['Порожній', blank] };

  /* ---------- робота із запитами. store: get(kind,id) put(kind,id,obj) del(kind,id) list(kind) ---------- */
  const rnd = n => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
  const same = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return !x; };
  const pub = d => ({ ...d, name: undefined, screens: d.screens.map(s => ({ ...s, fields: s.fields.map(({ right, ...f }) => right ? { ...f, quiz: true } : f) })) }); // правильні відповіді в браузер не віддаємо
  const mine = d => d.screens.flatMap(s => s.fields);
  const expires = r => Math.max(r.changed, r.when || 0) + r.keep * DAY;

  function Core(store, { imageOk, maxRequests = 20000 } = {}) {
    const idx = new Map(); // id запиту → сценарій і стан, щоб рахувати без читання всіх файлів
    const save = (id, r) => { r.changed = Date.now(); store.put('req', id, r); idx.set(id, { sid: r.sid, state: r.state }); };
    const drop = id => { store.del('req', id); idx.delete(id); };
    const all = () => store.list('sc').map(id => store.get('sc', id)).filter(Boolean), main = () => store.get('cfg', 'main')?.sid;
    const find = ({ id, key }) => {
      const r = /^[0-9a-f]{24}$/.test(id) ? store.get('req', id) : null, role = r && (same(r.own, key) ? 'm' : same(r.her, key) ? 'v' : null);
      const ver = role && expires(r) > Date.now() && store.get('ver', r.ver); if (!ver) throw new Fail(404, 'gone');
      return { r, role, def: ver.def };
    };
    const show = (r, role, def, have) => {
      const ok = role === 'm' ? null : r.state === 'yes' ? ['her', 'yes'] : ['her'], vals = ok ? Object.fromEntries(mine(def).filter(f => ok.includes(f.show) && f.id in r.vals).map(f => [f.id, r.vals[f.id]])) : r.vals;
      return { role, state: r.state, at: r.at, vals, re: r.re, when: r.when, expires: expires(r), ver: r.ver, ...(role === 'm' && { her: r.her }), ...(have !== r.ver && { def: pub(def) }) };
    };
    const version = ver => { const v = /^[0-9a-f]{16}$/.test(ver) && store.get('ver', ver), s = v && store.get('sc', v.sid); if (!s) throw new Fail(410, 'old'); if (!s.on) throw new Fail(410, 'off'); return v; };
    const put = (sid, def, on) => { const ver = rnd(8), now = Date.now(); store.put('ver', ver, { sid, def, saved: now }); const s = { sid, on, ver, updated: now, def }; store.put('sc', sid, s); return s; };
    const freeSlug = slug => { const used = new Set(all().map(s => s.def.slug)); let x = slug, n = 2; while (used.has(x)) x = `${slug.slice(0, 36)}-${n++}`; return x; };
    const scene = sid => { const s = /^[0-9a-f]{12}$/.test(sid) && store.get('sc', sid); if (!s) throw new Fail(404, 'none'); return s; };
    const bySlug = slug => { const s = slug ? all().find(x => x.def.slug === slug) : main() && store.get('sc', main()); if (!s) throw new Fail(404, 'none'); return s; };

    const core = {
      page(slug) { try { const s = bySlug(slug); return s.on ? s.def : null; } catch { return null; } },
      pub: {
        scenario({ slug }) { const s = bySlug(tidy(slug)); if (!s.on) throw new Fail(410, 'off'); return { ver: s.ver, def: pub(s.def) }; },
        check({ ver, f, val }) { const x = mine(version(ver).def).find(q => q.id === f && q.right); if (!x) throw new Fail(400, 'field', { where: f }); let v = null; try { v = value(x, val); } catch { /* порожнє теж неправильне */ } return { ok: v !== null && isRight(x, v) }; },
        create({ ver, vals }) {
          const { sid, def } = version(ver), got = {}, keep = {}; vals = vals && typeof vals === 'object' ? vals : {};
          for (const s of visible(def.screens, vals)) for (const f of s.fields) { const v = value(f, Object.hasOwn(vals, f.id) ? vals[f.id] : null); if (f.right && !isRight(f, v)) throw new Fail(400, 'field', { where: f.id, why: 'eWrong' }); if (v !== null) { got[f.id] = v; if (f.show !== 'none') keep[f.id] = v; } }
          if (idx.size >= maxRequests) throw new Fail(503, 'full');
          const id = rnd(12), r = { sid, ver, keep: def.keep, vals: keep, state: 'sent', at: { sent: Date.now() }, own: rnd(16), her: rnd(16) }; save(id, r); return { id, key: r.own };
        },
        view(b) { const { r, role, def } = find(b); if (role === 'v' && r.state === 'sent') { r.state = 'seen'; r.at.seen = Date.now(); save(b.id, r); } return show(r, role, def, b.have); },
        answer(b) { // відповідає лише отримувач, за своїм ключем
          const { r, role, def } = find(b); if (role !== 'v') throw new Fail(403, 'role');
          if (r.state === 'no' || (b.yes === true && r.state === 'yes')) throw new Fail(409, 'done');
          if (b.yes === true) {
            const re = {}; for (const f of def.her.fields) { const v = value(f, b.vals && Object.hasOwn(b.vals, f.id) ? b.vals[f.id] : null); if (v !== null && f.type !== 'check') re[f.id] = v; }
            Object.assign(r, { re, when: re[def.status.count], state: 'yes' }); r.at.yes = Date.now();
          } else if (b.yes === false) { // відмова: лишаємо тільки імена з кружків і сам факт
            r.vals = Object.fromEntries([def.circle.his[0], def.circle.her[0]].filter(k => k in r.vals).map(k => [k, r.vals[k]])); delete r.re; delete r.when; r.state = 'no'; r.at.no = Date.now();
          } else throw new Fail(400, 'yes');
          save(b.id, r); return show(r, role, def, b.have);
        },
        delete(b) { find(b); drop(b.id); return {}; },
      },
      admin: {
        list() { const n = {}; for (const { sid, state } of idx.values()) (n[sid] ??= { sent: 0, seen: 0, yes: 0, no: 0 })[state]++; return { main: main(), list: all().sort((a, b) => b.updated - a.updated).map(s => ({ sid: s.sid, on: s.on, updated: s.updated, name: s.def.name, slug: s.def.slug, screens: s.def.screens.length, stats: n[s.sid] || { sent: 0, seen: 0, yes: 0, no: 0 } })) }; },
        get({ sid }) { const s = scene(sid); return { sid, on: s.on, def: s.def }; },
        create({ from }) { const d = Object.hasOwn(TEMPLATES, from) ? TEMPLATES[from][1]() : structuredClone(scene(from).def); if (!Object.hasOwn(TEMPLATES, from)) d.name = `${d.name.slice(0, 70)}, копія`; d.slug = freeSlug(d.slug); return { sid: put(rnd(6), clean(d, imageOk), false).sid }; },
        save({ sid, def }) { const s = scene(sid), d = clean(def, imageOk); if (all().some(x => x.sid !== sid && x.def.slug === d.slug)) throw new Fail(400, 'scenario', { text: `Адреса: «${d.slug}» уже зайнята іншим сценарієм` }); put(sid, d, s.on); return { def: d }; },
        toggle({ sid, on }) { const s = scene(sid); s.on = on === true; store.put('sc', sid, s); return {}; },
        main({ sid }) { const s = scene(sid); if (!s.on) { s.on = true; store.put('sc', sid, s); } store.put('cfg', 'main', { sid }); return {}; },
        remove({ sid }) { scene(sid); if (main() === sid) throw new Fail(400, 'scenario', { text: 'Це головний сценарій. Спершу зробіть головним інший.' }); store.del('sc', sid); return {}; },
      },
      // Прибирання: прострочені запити й старі версії сценаріїв, на які ніхто не посилається. Повертає картинки, що ще потрібні.
      sweep(warn = () => {}) {
        const used = new Set(all().map(s => s.ver)), images = new Set(all().map(s => s.def.look.image)); idx.clear();
        for (const id of store.list('req')) try { const r = store.get('req', id); if (expires(r) < Date.now()) store.del('req', id); else { idx.set(id, { sid: r.sid, state: r.state }); used.add(r.ver); } } catch (e) { warn(id, e); }
        for (const ver of store.list('ver')) try { const v = store.get('ver', ver); if (!used.has(ver) && v.saved < Date.now() - DAY) store.del('ver', ver); else images.add(v.def.look.image); } catch (e) { warn(ver, e); }
        return images;
      },
    };
    if (!store.list('sc').length) core.admin.main(core.admin.create({ from: 'dating' }));
    return core;
  }

  /* ---------- приклад відповідей для перегляду в адмінці ---------- */
  function fake(def, role, state) {
    const KNOWN = { name: 'Андрій', nick: 'wolf', herName: 'Марія', place: 'Кав’ярня на площі', reply: 'Буду рада!' }, eve = new Date(Date.now() + 3 * DAY); eve.setHours(18, 30, 0, 0);
    const ex = f => KNOWN[f.id] ?? ({ text: 'Приклад', long: 'Привіт! Ми познайомились на книжковому ярмарку.\nХочу запросити вас на каву.', number: f.min ?? 30, birth: 34, date: '2027-06-19', datetime: +eve, email: 'user@example.com', phone: '+380 00 000 00 00', contact: { way: f.opts?.[0], to: f.opts?.[0] === 'Email' ? 'user@example.com' : '+380 00 000 00 00' }, choice: 0, multi: [0, 1], check: true })[f.type];
    const fill = (list, ok) => Object.fromEntries(list.filter(f => f.type !== 'info' && ok(f)).map(f => [f.id, ex(f)])), t = Date.now(), names = [def.circle.his[0], def.circle.her[0]];
    const vals = fill(mine(def), f => state === 'no' ? names.includes(f.id) : f.show !== 'none' && (role === 'm' || f.show === 'her' || state === 'yes'));
    const re = state === 'yes' ? fill(def.her.fields, f => f.type !== 'check') : undefined;
    return { role, state, vals, re, when: re?.[def.status.count], at: { sent: t - 72e5, ...(state !== 'sent' && { seen: t - 36e5 }), ...((state === 'yes' || state === 'no') && { [state]: t - 6e5 }) }, expires: t + def.keep * DAY, ver: 'x', def, her: '0'.repeat(32) };
  }
  const memory = () => { const m = {}; const k = x => m[x] ??= new Map(); return { get: (a, id) => { const v = k(a).get(id); return v ? JSON.parse(v) : null; }, put: (a, id, o) => k(a).set(id, JSON.stringify(o)), del: (a, id) => k(a).delete(id), list: a => [...k(a).keys()] }; };

  return { Core, Fail, clean, value, visible, fake, memory, tidy, TYPES, WAYS, COLORS, THEMES, PEOPLE, FONTS, UI, TEMPLATES, DAY };
});
