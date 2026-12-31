// Спільна логіка сайту: опис сценарію, перевірка введеного, запити. Працює і на сервері, і в браузері (перегляд в адмінці).
(function (root, make) { if (typeof module === 'object') module.exports = make(); else root.Core = make(); })(typeof self === 'undefined' ? this : self, () => {
  class Fail extends Error { constructor(code, error, more) { super(error); this.code = code; Object.assign(this, more); this.more = more; } }
  const DAY = 864e5, WAYS = ['Telegram', 'WhatsApp', 'Viber', 'Email', 'SMS', 'Дзвінок'];
  // питання, на які відповідають
  const ASK = { text: 'Короткий текст', long: 'Довгий текст', choice: 'Один варіант', multi: 'Кілька варіантів', contact: 'Спосіб зв’язку', birth: 'Дата народження', datetime: 'Дата й час', date: 'Дата', number: 'Число', email: 'Email', phone: 'Телефон', check: 'Галочка', wheel: 'Барабан з призами' };
  // блоки, які просто показуємо
  const SHOWN = { info: 'Просто текст', title: 'Заголовок', quote: 'Цитата', list: 'Список', photo: 'Фото', gallery: 'Галерея', video: 'Відео', audio: 'Голос або звук', button: 'Кнопка з посиланням', bar: 'Смуга з відсотками', line: 'Лінія' };
  const TYPES = { ...ASK, ...SHOWN }, BLOCKS = new Set(Object.keys(SHOWN));
  const SYS = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  const FONTS = { sans: ['Звичайний', SYS], round: ['Округлий', 'ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","Trebuchet MS",sans-serif'], serif: ['Книжковий', 'Georgia,"Times New Roman",serif'], mono: ['Друкарська машинка', 'ui-monospace,"SF Mono",Menlo,Consolas,monospace'],
    ...Object.fromEntries(['Montserrat', 'Rubik', 'Comfortaa', 'Unbounded', 'Oswald', 'Lora', 'Playfair Display', 'Caveat', 'Marck Script'].map(n => [n.toLowerCase().replace(' ', '-'), [n, `"${n}",${/Lora|Playfair/.test(n) ? 'Georgia,serif' : /Caveat|Marck/.test(n) ? 'cursive' : SYS}`]])) };
  const LANGS = { uk: 'Українська', en: 'English', pl: 'Polski', de: 'Deutsch', cs: 'Čeština', es: 'Español', fr: 'Français', it: 'Italiano', pt: 'Português', ro: 'Română', tr: 'Türkçe' };
  const MOTION = { none: 'Без переходу', fade: 'Проявляється', slide: 'Заїжджає збоку', rise: 'Піднімається знизу', zoom: 'Наближається' }, AIR = { none: 'Нічого', hearts: 'Сердечка', petals: 'Пелюстки', snow: 'Сніг', stars: 'Зірочки', bubbles: 'Бульбашки' }, PARTY = { none: 'Нічого', confetti: 'Конфеті', hearts: 'Сердечка', petals: 'Пелюстки', stars: 'Зірочки' };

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
    nameTo: ['Телефон або @нікнейм у Telegram', 'Поле контакту: Telegram'], nameWa: ['Номер WhatsApp', 'Поле контакту: WhatsApp'], nameVi: ['Номер Viber', 'Поле контакту: Viber'], nameEm: ['Email', 'Поле контакту: Email'], nameTel: ['Номер телефону', 'Поле контакту: SMS і дзвінок'],
    day: ['День', 'Дата народження: день'], month: ['Місяць', 'Дата народження: місяць'], year: ['Рік', 'Дата народження: рік'], call: ['Дзвінок', 'Назва способу «Дзвінок»'], yesWord: ['Так', 'Як показувати поставлену галочку'],
    musicOn: ['Увімкнути музику', 'Кнопка музики'], musicOff: ['Вимкнути музику', 'Кнопка музики, коли грає'], open: ['відкрити', 'Посилання на свій запит без імені'], more: ['Далі', 'Кнопка на сторінці запиту, якщо після неї є екрани'], done: ['Готово', 'Кнопка на останньому екрані після запиту'], spin: ['Крутити барабан', 'Кнопка барабана'], prize: ['Ваш приз: {prize}', 'Напис після барабана'], eSpin: ['Спершу прокрутіть барабан', 'Помилка: барабан не крутили'],
  };
  // Те, що сайт каже сам: адмін цього не міняє, щоб текст про дані завжди був правдивим.
  const FIX = {
    aSees: '{who} побачить: {list}.', aYes: 'Лише після згоди: {list}.', aNone: 'Ніхто не побачить і ми не збережемо: {list}.', aBirth: 'Дату народження не зберігаємо, тільки вік.', aLocal: 'Відповіді нікуди не надсилаються й не зберігаються.', aRefuse: 'Після відмови все, крім імен, одразу стирається.', aKeep: 'Запит зникає сам через {days} після останньої зміни або після зустрічі. Видалити його раніше можуть обоє.',
    often: 'Забагато спроб. Зачекайте трохи й повторіть.', full: 'Зараз не можемо прийняти новий запит. Спробуйте пізніше.', net: 'Немає зв’язку з сайтом. Перевірте інтернет і спробуйте ще раз.', old: 'Сторінку щойно оновили. Перезавантажте її, введене збережеться.', off: 'Зараз нові запити не приймаються.', oops: 'На сайті сталася помилка. Спробуйте ще раз.',
    retry: 'Спробувати ще раз', cant: 'Не вдалося відкрити сторінку', none: 'Такої сторінки немає', noneText: 'Перевірте посилання.', closed: 'Сторінка зараз закрита', closedText: 'Нові запити поки не приймаються.', manual: 'Скопіюйте вручну', link: 'Посилання для отримувача', lang: 'Мова',
  };

  // Повідомлення сайту, які адмін може переписати. Текст про дані (ключі a…) сюди не входить.
  const SYS_TEXT = { often: 'Забагато спроб', full: 'Немає місця для запиту', net: 'Немає зв’язку', old: 'Сторінку оновили', off: 'Запити вимкнено', oops: 'Помилка сайту', retry: 'Кнопка повтору', cant: 'Не відкрилось', none: 'Немає такої сторінки', noneText: 'Немає такої сторінки, пояснення', closed: 'Сценарій вимкнено', closedText: 'Сценарій вимкнено, пояснення', manual: 'Копіювання не вийшло' };

  /* ---------- деталі: вигляд кожної частини сторінки окремо ---------- */
  // ключ: [що це у сторінці, назва, keep: цю частину не можна сховати]
  const PARTS = {
    page: ['body::before', 'Фон сторінки'], scene: ['#scene', 'Місце під картинку'], load: ['.load', 'Прогрес: підкладка'], bar: ['.load .bar', 'Прогрес: лінія'], fill: ['.load .bar i', 'Прогрес: заповнення'], pct: ['#pct', 'Прогрес: відсотки'], line: ['#line', 'Прогрес: підпис'],
    pair: ['.pair', 'Обидва кружки'], him: ['.dot.him', 'Перший кружок'], her: ['.dot.her', 'Другий кружок'], himT: ['.dot.him b', 'Літери в першому кружку'], herT: ['.dot.her b', 'Літери в другому кружку'],
    card: ['.sheet', 'Картка', 'keep'], where: ['.where', 'Номер кроку'], h1: ['.sheet h1', 'Заголовок'], lead: ['.lead', 'Текст під заголовком'], who: ['.who', 'Текст під заголовком статусу'], note: ['.note', 'Дрібний текст'], sec: ['.sec', 'Цифра відліку'],
    fields: ['.fields', 'Усі поля разом'], label: ['.fields label:not(.ways label),.fields legend', 'Назва поля'], hint: ['.fields label i,.fields legend i', 'Підказка поля'], input: ['.fields input:not([type=radio],[type=checkbox]),.fields select,.fields textarea', 'Поле вводу'], opt: ['.ways label', 'Варіант відповіді'], optOn: ['.ways label:has(:checked)', 'Вибраний варіант'], tick: ['.fields input[type=radio],.fields input[type=checkbox]', 'Кружечок або галочка'], err: ['.err', 'Помилка'],
    next: ['.go button:not(.back,.yes,.no),#more', 'Головна кнопка'], back: ['.go .back:not(.no,.wide)', 'Кнопка назад'], yes: ['.go .yes', 'Кнопка згоди'], no: ['.no', 'Кнопка відмови', 'keep'], mind: ['.mind', 'Кнопка «передумати»', 'keep'], del: ['.del', 'Кнопка видалення', 'keep'], save: ['.go .wide', 'Кнопка посилання на сторінку'],
    about: ['.about', 'Текст про дані', 'keep'], sum: ['.sum', 'Підсумок запиту'], summary: ['summary', 'Заголовок, що розгортається'], url: ['.link input', 'Посилання'], copy: ['.link button', 'Кнопка копіювання'], share: ['.share a', 'Кнопки месенджерів'], track: ['.track', 'Історія запиту'], trackOn: ['.track .on', 'Історія: виконано'], trackDot: ['.track li::before', 'Історія: кружечки'],
    time: ['.left', 'Відлік разом'], timeBox: ['.left div', 'Відлік: плашка'], timeN: ['.left b', 'Відлік: число'], timeT: ['.left span', 'Відлік: підпис'], box: ['.box', 'Таблиця відповідей'], row: ['.box div', 'Рядок таблиці'], dt: ['.box dt', 'Таблиця: назва'], dd: ['.box dd', 'Таблиця: відповідь'],
    quote: ['.quote', 'Лист або цитата'], quoteBy: ['.quote footer', 'Автор цитати'], info: ['.info', 'Текстовий блок'], title: ['.bt', 'Заголовок у тексті'], list: ['.bl', 'Список'], photo: ['figure img:not(.gal img)', 'Фото'], cap: ['figcaption', 'Підпис'], gal: ['.gal img', 'Галерея'], gnav: ['.gnav', 'Галерея: стрілки'], video: ['video', 'Відео'], audio: ['audio', 'Звук'], blink: ['.blink', 'Кнопка з посиланням'], hr: ['hr', 'Лінія'],
    meter: ['.meter', 'Смуга з відсотками'], meterT: ['.meter span', 'Смуга: підпис'], meterN: ['.meter b', 'Смуга: число'], meterBar: ['.meter .bar', 'Смуга: лінія'], meterFill: ['.meter .bar i', 'Смуга: заповнення'], wheel: ['.wheel svg', 'Барабан'], wheelL: ['.wheel ul', 'Барабан: список призів'], spin: ['.wheel button', 'Кнопка барабана'], won: ['.won', 'Напис із призом'],
    lang: ['.lang button', 'Перемикач мови'], tune: ['.tune', 'Кнопка музики'], last: ['.last', 'Підказка про свій запит'],
  };
  // ключ: [назва, вид, найменше, найбільше, одиниця, група]
  const PROPS = {
    color: ['Колір тексту', 'color', 0, 0, '', 'Текст'], ff: ['Шрифт', 'font', 0, 0, '', 'Текст'], fs: ['Розмір', 'num', 8, 140, 'px', 'Текст'], fw: ['Жирність', 'num', 100, 900, '', 'Текст'], lh: ['Висота рядка', 'num', 70, 250, '%', 'Текст'], ls: ['Між літерами', 'num', -5, 20, 'px', 'Текст'], al: ['Вирівнювання', 'pick', { left: 'Ліворуч', center: 'По центру', right: 'Праворуч' }, 0, '', 'Текст'], it: ['Курсив', 'tick', 0, 0, '', 'Текст'], ul: ['Підкреслення', 'tick', 0, 0, '', 'Текст'], up: ['Усі великі літери', 'tick', 0, 0, '', 'Текст'],
    bg: ['Фон', 'color', 0, 0, '', 'Фон і рамка'], bg2: ['Фон: другий колір переходу', 'color', 0, 0, '', 'Фон і рамка'], ang: ['Напрям переходу', 'num', 0, 360, '°', 'Фон і рамка'], ba: ['Непрозорість фону', 'num', 0, 100, '%', 'Фон і рамка'], bw: ['Товщина рамки', 'num', 0, 20, 'px', 'Фон і рамка'], bc: ['Колір рамки', 'color', 0, 0, '', 'Фон і рамка'], bs: ['Вид рамки', 'pick', { solid: 'Суцільна', dashed: 'Штрихи', dotted: 'Крапки', double: 'Подвійна' }, 0, '', 'Фон і рамка'], r: ['Заокруглення', 'num', 0, 200, 'px', 'Фон і рамка'], sh: ['Тінь', 'num', 0, 80, 'px', 'Фон і рамка'], shc: ['Колір тіні', 'color', 0, 0, '', 'Фон і рамка'],
    w: ['Ширина', 'num', 5, 100, '%', 'Розмір і відступи'], h: ['Висота, не менше', 'num', 0, 1200, 'px', 'Розмір і відступи'], px: ['Відступ усередині: боки', 'num', 0, 120, 'px', 'Розмір і відступи'], py: ['Відступ усередині: верх і низ', 'num', 0, 120, 'px', 'Розмір і відступи'], mt: ['Відступ зверху', 'num', -300, 500, 'px', 'Розмір і відступи'], mb: ['Відступ знизу', 'num', -300, 500, 'px', 'Розмір і відступи'],
    mx: ['Зсув убік', 'num', -600, 600, 'px', 'Положення й рух'], my: ['Зсув угору чи вниз', 'num', -600, 600, 'px', 'Положення й рух'], rot: ['Нахил', 'num', -180, 180, '°', 'Положення й рух'], sc: ['Масштаб', 'num', 20, 300, '%', 'Положення й рух'], o: ['Видимість', 'num', 0, 100, '%', 'Положення й рух'], an: ['Анімація', 'pick', { pulse: 'Пульсує', float: 'Гойдається', shake: 'Трясеться', glow: 'Світиться' }, 0, '', 'Положення й рух'], hide: ['Сховати', 'tick', 0, 0, '', 'Положення й рух'],
  };
  const KEEP_MIN = { o: 60, fs: 11, sc: 70, w: 30 }; // відмову, видалення й текст про дані людина має бачити
  function ruleOf(c, keep) {
    const o = [], put = (k, v) => o.push(`${k}:${v}!important`), low = (k, v) => keep && KEEP_MIN[k] ? Math.max(KEEP_MIN[k], v) : v;
    if (c.color) put('color', c.color); if (c.ff) put('font-family', FONTS[c.ff][1]); if (c.fs != null) put('font-size', low('fs', c.fs) + 'px'); if (c.fw != null) put('font-weight', c.fw); if (c.lh != null) put('line-height', c.lh / 100); if (c.ls != null) put('letter-spacing', c.ls + 'px'); if (c.al) { put('text-align', c.al); put('justify-items', { left: 'start', center: 'center', right: 'end' }[c.al]); } if (c.it) put('font-style', 'italic'); if (c.ul) put('text-decoration', 'underline'); if (c.up) put('text-transform', 'uppercase');
    const a = x => c.ba == null ? x : `color-mix(in srgb,${x} ${c.ba}%,transparent)`; if (c.bg) put('background', c.bg2 ? `linear-gradient(${c.ang ?? 180}deg,${a(c.bg)},${a(c.bg2)})` : a(c.bg)); else if (c.ba === 0) put('background', 'none');
    if (c.bw != null) { put('border-width', c.bw + 'px'); put('border-style', c.bs || 'solid'); } else if (c.bs) put('border-style', c.bs); if (c.bc) put('border-color', c.bc); if (c.r != null) put('border-radius', c.r + 'px'); if (c.sh != null) put('box-shadow', c.sh ? `0 ${Math.round(c.sh / 4)}px ${c.sh}px ${c.shc ? c.shc + '99' : '#00000040'}` : 'none');
    if (c.w != null) { put('width', low('w', c.w) + '%'); put('max-width', '100%'); put('flex', 'none'); put('margin-inline', c.al === 'left' ? '0 auto' : c.al === 'right' ? 'auto 0' : 'auto'); } if (c.h != null) put('min-height', c.h + 'px'); if (c.px != null) put('padding-inline', c.px + 'px'); if (c.py != null) put('padding-block', c.py + 'px'); if (c.mt != null) put('margin-top', c.mt + 'px'); if (c.mb != null) put('margin-bottom', c.mb + 'px');
    if (c.mx != null || c.my != null) put('translate', `${c.mx || 0}px ${c.my || 0}px`); if (c.rot != null) put('rotate', c.rot + 'deg'); if (c.sc != null) put('scale', low('sc', c.sc) / 100); if (c.o != null) put('opacity', low('o', c.o) / 100); if (c.an) put('animation', `d-${c.an} ${{ pulse: 1.6, float: 3, shake: 2.4, glow: 2 }[c.an]}s ease-in-out infinite`); if (c.hide && !keep) put('display', 'none');
    return o.join(';');
  }
  // Селектор частини з урахуванням того, де діє правило: екран (at), поле (f), пристрій (dev), час доби (mode).
  function partSel(x) {
    const [all, pseudo = ''] = PARTS[x.part][0].split(/(?=::)/), pre = `${x.mode ? `:root[data-mode=${x.mode}] ` : ''}${x.at || all.startsWith('body') ? `body${x.at ? `[data-at="${x.at}"]` : ''}` : ''}`; if (all === 'body') return pre + pseudo;
    return x.f ? `${pre} [data-f="${x.f}"] :is(${all})${pseudo},${pre} :is(${all})[data-f="${x.f}"]${pseudo}` : `${pre} :is(${all})${pseudo}`;
  }
  function detailCss(list) {
    const rank = x => (x.f ? 8 : 0) + (x.at ? 4 : 0) + (x.dev ? 2 : 0) + (x.mode ? 1 : 0); // точніше правило сильніше за загальне
    return [...(list || [])].sort((a, b) => rank(a) - rank(b)).map(x => { const css = ruleOf(x.css, PARTS[x.part][2]); if (!css) return ''; const extra = x.part === 'scene' && x.css.h != null ? `;height:${x.css.h}px!important` : '', r = `${partSel(x)}{${css}${extra}}`; return x.dev ? `@media(${x.dev === 'phone' ? 'max-width:999px' : 'min-width:1000px'}){${r}}` : r; }).filter(Boolean).join('\n');
  }
  const ORDER = { m: { link: 'Посилання й месенджери', meet: 'Відлік і домовленість', blocks: 'Блоки', more: 'Кнопка «Далі»', track: 'Історія запиту', sum: 'Підсумок запиту', save: 'Посилання на цю сторінку', del: 'Видалення' }, v: { meet: 'Відлік і домовленість', letter: 'Лист', facts: 'Відповіді', blocks: 'Блоки', act: 'Кнопки й форма', note: 'Дрібний текст', mind: '«Передумати»', del: 'Видалення' } };
  const shades = (p, i, n) => { const mix = (a, b, k) => '#' + [1, 3, 5].map(j => Math.round(parseInt(a.slice(j, j + 2), 16) * k + parseInt(b.slice(j, j + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join(''); return [p.him, p.her, mix(p.him, p.sheet, .35), mix(p.her, p.sheet, .4)][i === n - 1 && n % 4 === 1 ? 2 : i % 4]; }; // колір сектора барабана

  /* ---------- перевірка тексту ---------- */
  // керівні символи й перевертання напрямку тексту: ними підробляють вигляд імен і посилань
  const tidy = v => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim() : '';
  const isPhone = t => { const n = t.replace(/\D/g, '').length; return /^[+\d][\d\s()-]*$/.test(t) && n >= 7 && n <= 15; };
  const isEmail = t => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) && t.length <= 100;
  const SECRET = /паспорт|passport|reisepass|\bcvv|\bcvc|номер\p{L}*\s+(банківськ\p{L}*\s+)?карт|банківськ\p{L}*\s+карт|card\s*number|numer\p{L}*\s+kart|kartennummer|пін-?\s?код|пароль|password|passwort|hasło|рнокпп|податков\p{L}*\s+номер|\bpesel\b|id-?карт/iu;
  const EXT = { image: 'png|jpg|webp', audio: 'mp3|m4a|ogg', video: 'mp4|webm' };
  const stored = (u, kind) => new RegExp(`^/img/[0-9a-f]{32}\\.(${EXT[kind]})$`).test(u);

  // Одне поле: повертає чисте значення, null для порожнього або кидає Fail з причиною.
  function value(f, v) {
    const bad = why => { throw new Fail(400, 'field', { where: f.id, why }); };
    if (BLOCKS.has(f.type)) return null;
    if (typeof v === 'string') v = tidy(v);
    if (v == null || v === '' || v === false || (Array.isArray(v) && !v.length) || (f.type === 'contact' && !tidy(v.to))) { if (f.req) bad(f.type === 'wheel' ? 'eSpin' : f.type === 'check' ? 'eCheck' : f.type === 'choice' || f.type === 'multi' ? 'ePick' : 'eRequired'); return null; }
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
      case 'choice': case 'wheel': if (!Number.isInteger(v) || v < 0 || v >= f.opts.length) bad('ePick'); return v;
      case 'multi': if (!Array.isArray(v) || new Set(v).size !== v.length || v.some(i => !Number.isInteger(i) || i < 0 || i >= f.opts.length)) bad('ePick'); return [...v].sort((a, b) => a - b);
      case 'check': if (v !== true) bad('eCheck'); return true;
    }
  }
  /* ---------- умови ---------- */
  // Умова: { all, rules: [{ f, op, v }] }. Питання, якого людина не бачила, умову не виконує.
  const STATES = ['sent', 'seen', 'yes', 'no'], STATE = { id: '_state', type: 'choice', label: 'Статус запиту', opts: ['Створено', 'Отримувач відкрив', 'Погодились', 'Відмовились'] }; // для екранів після запиту
  const OPS = { choice: ['is', 'not'], wheel: ['is', 'not'], multi: ['is', 'not'], check: ['is', 'not'], number: ['gt', 'lt'], birth: ['gt', 'lt'] };
  function holds(c, vals) {
    if (!c) return true;
    const one = ({ f, op, v }) => { const x = vals[f]; if (x == null) return false; return op === 'is' ? Array.isArray(x) ? x.includes(v) : x === v : op === 'not' ? Array.isArray(x) ? !x.includes(v) : x !== v : op === 'gt' ? x >= v : x <= v; };
    return c.all ? c.rules.every(one) : c.rules.some(one);
  }
  // Які екрани й поля побачить людина з такими відповідями. Екран-фінал обриває шлях.
  function flow(screens, vals, seed = {}) {
    const known = { ...seed }, out = [];
    for (const s of screens) {
      if (!holds(s.if, known)) continue;
      const fields = []; for (const f of s.fields) { if (!holds(f.if, known)) continue; fields.push(f); if (!BLOCKS.has(f.type)) known[f.id] = vals[f.id] ?? (f.type === 'check' ? false : undefined); }
      out.push({ ...s, fields }); if (s.stop) break;
    }
    return out;
  }
  // Екрани після запиту. Те, що відповіли до нього, беремо зі збережених відповідей.
  function rest(def, r, typed = {}) {
    const i = def.screens.findIndex(s => s.ask); if (i < 0) return [];
    const seed = { _state: STATES.indexOf(r.state) }; for (const f of def.screens.slice(0, i).flatMap(s => s.fields)) if (f.id in r.vals) seed[f.id] = r.vals[f.id];
    return flow(def.screens.slice(i + 1), { ...r.vals, ...typed }, seed);
  }
  // Барабан: шанс призу дорівнює розміру його сектора, інакше малюнок обманював би людину.
  function draw(f) {
    const sum = f.odds.reduce((a, b) => a + b, 0); let x = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * sum;
    for (let i = 0; i < f.odds.length; i++) if ((x -= f.odds[i]) < 0) return i; return f.odds.length - 1;
  }
  // Кілька правильних відповідей розділяються рискою: Київ|Kyiv
  const isRight = (f, v) => f.type === 'choice' ? f.opts[v] === f.right : f.right.toLowerCase().split('|').some(r => r.trim() === String(v).trim().toLowerCase());

  /* ---------- усі тексти сценарію: для перекладу ---------- */
  function eachText(d, fn) {
    const P = (o, keys) => { for (const k of keys) if (o?.[k]) fn(o, k); };
    const F = f => { P(f, ['label', 'hint', 'ph', 'short', 'wrong']); if (f.opts && f.type !== 'contact') f.opts.forEach((_, i) => fn(f.opts, i)); }, A = a => a?.forEach(x => P(x, ['title', 'text']));
    P(d, ['title']); for (const s of d.screens) { P(s, ['title', 'lead', 'note', 'next']); s.fields.forEach(F); }
    P(d.her, ['title', 'lead', 'note', 'yes', 'no', 'submit', 'yesTitle', 'yesText', 'yesNote', 'mind', 'noTitle', 'noText']); for (const k of ['blocks', 'fields', 'yesBlocks', 'noBlocks']) d.her[k]?.forEach(F); A(d.her.alts); A(d.her.yesAlts);
    for (const k of ['sent', 'seen', 'yes', 'no']) { P(d.status[k], ['title', 'text', 'line']); d.status[k].blocks?.forEach(F); A(d.status[k].alts); }
    P(d.status.track, Object.keys(d.status.track)); P(d.share, ['text']); P(d.sys, Object.keys(d.sys || {}));
  }
  const packs = () => (typeof self !== 'undefined' && self.LANG_PACKS) || {};
  function translate(def, lang) {
    const d = structuredClone(def), tr = def.tr?.[lang] || {}, pack = packs()[lang];
    if (lang !== def.lang) eachText(d, (o, k) => { o[k] = tr[o[k]] || o[k]; });
    for (const k of Object.keys(UI)) { const own = def.ui[k], std = own === UI[k][0]; d.ui[k] = (lang !== def.lang && tr[own]) || (std && pack?.ui[k]) || own; }
    d.fix = { ...FIX, ...(lang === 'uk' ? {} : packs().en?.fix), ...pack?.fix, ...d.sys }; d.now = lang; return d;
  }

  /* ---------- перевірка сценарію з адмінки: лишає тільки відомі поля ---------- */
  function clean(d, fileOk = stored) {
    const no = text => { throw new Fail(400, 'scenario', { text }); };
    if (!d || typeof d !== 'object') no('Порожній сценарій');
    const str = (v, max, where, min = 0) => { v = tidy(v); if (v.length < min) no(`${where}: напишіть текст`); if (v.length > max) no(`${where}: задовго, можна до ${max} знаків`); if (SECRET.test(v)) no(`${where}: паспорт, картки й паролі тут збирати не можна`); return v; };
    const num = (v, a, b, def) => v === '' || v == null || !Number.isFinite(+v) ? def : Math.min(b, Math.max(a, +v)), int = (...x) => { const n = num(...x); return n == null ? n : Math.round(n); };
    const hex = (v, def) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : def, of = (list, v, def) => Object.hasOwn(list, v) ? v : def;
    const arr = (v, max, where) => { v = Array.isArray(v) ? v : []; if (v.length > max) no(`${where}: забагато, можна до ${max}`); return v; };
    const file = (v, kind, where, must) => { v = tidy2(v); if (!v && must) no(`${where}: завантажте файл`); if (v && !fileOk(v, kind)) no(`${where}: файл треба завантажити ще раз`); return v; };
    const pos = p => ({ x: int(p?.x, -600, 600, 0), y: int(p?.y, -600, 600, 0), z: int(p?.z, 100, 300, 100) });
    const pic = (p, where) => { if (!p || !['couple', 'image', 'none'].includes(p.scene)) return null; const src = file(p.src, 'image', where, p.scene === 'image'); return { scene: p.scene, src, phone: pos(p.phone), wide: pos(p.wide) }; };
    const cond = (c, before, where) => {
      if (!c) return null; if (c.f) c = { all: true, rules: [{ f: c.f, op: 'is', v: c.is }] }; // так умови виглядали в першій версії
      const rules = arr(c.rules, 10, where).map(r => {
        const f = before[r?.f]; if (!f) no(lost.has(r?.f) ? `${where}: умова після запиту спирається на відповідь, яку сайт не зберігає. Змініть у тому полі «Хто побачить відповідь»` : `${where}: умова посилається на питання, якого немає раніше`); const op = OPS[f.type].includes(r.op) ? r.op : OPS[f.type][0];
        if (f.type === 'check') return { f: f.id, op, v: true }; if (f.opts ? !Number.isInteger(r.v) || !f.opts[r.v] : typeof r.v !== 'number' || !Number.isFinite(r.v)) no(`${where}: виберіть відповідь в умові`); return { f: f.id, op, v: r.v };
      });
      return rules.length ? { all: c.all !== false, rules } : null;
    };
    const lost = new Set(), ids = new Set(), learn = (map, f) => { if (OPS[f.type]) map[f.id] = f; };
    const field = (f, where, mine, before, only) => {
      const type = of(only ? SHOWN : TYPES, !mine && f?.type === 'wheel' ? '' : f?.type, only ? 'info' : 'text'), name = `${where}, ${BLOCKS.has(type) ? 'блок' : 'поле'} «${String(f?.label || TYPES[type]).slice(0, 40)}»`;
      const id = String(f?.id || ''); if (!/^[a-zA-Z]\w{0,23}$/.test(id)) no(`${name}: код має бути латиницею без пробілів`); if (ids.has(id)) no(`${name}: код «${id}» уже зайнятий іншим полем`); ids.add(id);
      const o = { id, type, label: str(f.label, type === 'info' ? 2000 : type === 'quote' ? 600 : 200, name, ['info', 'title', 'quote', 'button', 'bar'].includes(type) || !BLOCKS.has(type) ? 1 : 0), half: !!f.half, if: cond(f.if, before, name) };
      if (BLOCKS.has(type)) {
        if (type === 'quote') o.hint = str(f.hint, 100, name);
        if (type === 'list') { o.opts = arr(f.opts, 30, name).map(x => str(x, 200, name)).filter(Boolean); if (!o.opts.length) no(`${name}: додайте хоча б один пункт`); }
        if (type === 'photo') { o.src = file(f.src, 'image', name, true); o.shape = of({ auto: 1, wide: 1, square: 1, circle: 1 }, f.shape, 'auto'); }
        if (type === 'gallery') { o.srcs = arr(f.srcs, 20, name).map(x => file(x, 'image', name, true)); if (!o.srcs.length) no(`${name}: додайте хоча б одне фото`); }
        if (type === 'video' || type === 'audio') o.src = file(f.src, type, name, true);
        if (type === 'bar') { o.pct = int(f.pct, 0, 100, 50); o.secs = num(f.secs, 0, 20, 1); o.big = !!f.big; o.from = ''; if (f.from) { if (before[f.from]?.type !== 'number') no(`${name}: число для смуги треба брати з питання, яке стоїть раніше`); o.from = f.from; } }
        if (type === 'button') { o.href = tidy(f.href); o.main = f.main !== false; if (o.href.length > 500 || !/^(https:\/\/[^\s]+\.[^\s]+|tel:\+?\d+|mailto:[^\s@]+@[^\s@]+)$/i.test(o.href)) no(`${name}: посилання має починатися з https://, tel: або mailto:`); }
        return o;
      }
      o.hint = str(f.hint, 100, name); o.req = !!f.req;
      if (type === 'text' || type === 'long') { o.ph = str(f.ph, 200, name); o.max = int(f.max, 1, type === 'long' ? 2000 : 300, type === 'long' ? 600 : 100); }
      if (['number', 'email', 'phone', 'contact'].includes(type)) o.ph = str(f.ph, 100, name);
      if (type === 'number') { o.min = num(f.min, -1e9, 1e9, null); o.max = num(f.max, -1e9, 1e9, null); }
      if (type === 'birth') o.min = int(f.min, 18, 99, 18);
      if (type === 'choice' || type === 'multi') { o.opts = arr(f.opts, 30, name).map(x => str(x, 120, name)).filter(Boolean); if (o.opts.length < 2) no(`${name}: додайте хоча б два варіанти`); if (new Set(o.opts).size < o.opts.length) no(`${name}: варіанти повторюються`); }
      if (type === 'contact') { o.opts = WAYS.filter(w => f.opts?.includes(w)); if (!o.opts.length) no(`${name}: виберіть хоча б один спосіб`); }
      if (type === 'wheel') {
        const all = arr(f.opts, 12, name).map((t, i) => [str(t, 60, name), int(f.odds?.[i], 1, 100, 1), hex(f.tints?.[i], '')]).filter(x => x[0]); if (all.length < 2) no(`${name}: додайте хоча б два призи`);
        o.opts = all.map(x => x[0]); o.odds = all.map(x => x[1]); o.tints = all.map(x => x[2]); o.ph = str(f.ph, 40, name);
      }
      if (mine) {
        o.show = ['her', 'yes', 'none'].includes(f.show) ? f.show : type === 'contact' ? 'yes' : type === 'check' ? 'none' : 'her'; if (type === 'wheel' && o.show === 'none') o.show = 'her';
        o.short = str(f.short, 60, name); o.row = f.row !== false;
        if (type === 'text' || type === 'choice') { o.right = str(f.right, 200, name); o.wrong = str(f.wrong, 200, name); if (o.right) { o.show = 'none'; o.req = true; if (type === 'choice' && !o.opts.includes(o.right)) no(`${name}: правильної відповіді немає серед варіантів`); } }
      }
      return o;
    };
    const texts = (o, rules, where) => Object.fromEntries(Object.entries(rules).map(([k, [max, min]]) => [k, str(o?.[k], max, where, min)]));

    // Запит теж стоїть у списку екранів: усе, що нижче, показується після нього. Раніше він завжди був у кінці.
    const list = [...arr(d.screens, 60, 'Екрани')]; if (!(d.v >= 3) && !list.some(s => s?.ask)) list.push({ ask: true });
    let n = 0, asked = false; const before = {}, screens = list.map((s, i) => {
      if (s?.ask) {
        if (asked) no('Запит у сценарії може бути лише один'); if (!n) no('Перед запитом має бути хоча б один екран'); const c = cond(s.if, before, 'Запит'); asked = true;
        for (const k in before) if (before[k].show === 'none') { lost.add(k); delete before[k]; } before._state = STATE;
        return { id: 'ask', ask: true, title: '', lead: '', note: '', next: '', seconds: 0, pct: null, stop: false, if: c, pic: null, fields: [] };
      }
      const where = `Екран ${++n}`, c = cond(s?.if, before, where), fields = arr(s?.fields, 40, where).map(f => { const x = field(f, where, true, before); learn(before, x); return x; });
      return { id: /^\w{1,12}$/.test(s?.id) && s.id !== 'ask' ? s.id : 's' + (i + 1), ...texts(s, { title: [160, 1], lead: [1000, 0], note: [600, 0], next: [40, 0] }, where), seconds: int(s.seconds, 0, 120, 0), pct: num(s.pct, 0, 99, null), stop: !!s.stop, if: c, pic: pic(s.pic, where), fields };
    });
    if (!n) no('Додайте хоча б один екран');
    if (new Set(screens.map(s => s.id)).size < screens.length) screens.forEach((s, i) => { if (!s.ask) s.id = 's' + (i + 1); });

    const known = Object.fromEntries(Object.entries(before).filter(([k, f]) => k !== '_state' && f.show !== 'none')), H = 'Сторінка отримувача', own2 = {};
    const herFields = arr(d.her?.fields, 30, H).map(f => { const x = field(f, H, false, own2); learn(own2, x); return x; }), after = { ...known, ...own2 };
    const blocks = (a, map, where) => arr(a, 20, where).map(f => field(f, where, false, map, true));
    const alts = (a, map, where) => arr(a, 10, where).map((x, i) => { const w = `${where}, варіант ${i + 1}`, c = cond(x?.if, map, w); if (!c) no(`${w}: додайте умову`); return { if: c, title: str(x.title, 160, w), text: str(x.text, 1000, w), pic: pic(x.pic, w) }; });
    const her = { ...texts(d.her, { title: [160, 1], lead: [1000, 0], note: [600, 0], yes: [40, 1], no: [40, 1], submit: [40, 1], yesTitle: [160, 1], yesText: [1000, 0], yesNote: [600, 0], mind: [60, 1], noTitle: [160, 1], noText: [1000, 0] }, H), fields: herFields,
      pic: pic(d.her?.pic, H), yesPic: pic(d.her?.yesPic, H), noPic: pic(d.her?.noPic, H), blocks: blocks(d.her?.blocks, known, H), yesBlocks: blocks(d.her?.yesBlocks, after, H), noBlocks: blocks(d.her?.noBlocks, {}, H), alts: alts(d.her?.alts, known, H), yesAlts: alts(d.her?.yesAlts, after, H) };
    const status = { track: texts(d.status?.track, { created: [60, 1], opened: [60, 1], answered: [60, 1], agreed: [60, 1], refused: [60, 1] }, 'Історія запиту'), count: her.fields.some(f => f.id === d.status?.count && f.type === 'datetime') ? d.status.count : '' };
    for (const [k, def, map] of [['sent', 75, known], ['seen', 85, known], ['yes', 100, after], ['no', 100, {}]]) { const x = d.status?.[k]; status[k] = { pct: num(x?.pct, 0, k === 'sent' || k === 'seen' ? 99 : 100, def), ...texts(x, { title: [160, 1], text: [1000, 0], line: [80, 0] }, 'Статуси'), pic: pic(x?.pic, 'Статуси'), blocks: blocks(x?.blocks, map, 'Статуси'), alts: k === 'no' ? [] : alts(x?.alts, map, 'Статуси') }; } // 100% лише коли отримувач відповів

    const L = d.look || {}, base = THEMES['Захід сонця'], tone = (p, def) => Object.fromEntries(Object.keys(COLORS).map(k => [k, hex(p?.[k], def[k])]));
    const first = L.pic || { scene: L.scene === 'image' && !L.image ? 'none' : L.scene || 'couple', src: L.image, phone: { y: L.imageY } }; // у першій версії картинка лежала окремими полями
    const look = {
      light: tone(L.light, base[0]), dark: tone(L.dark, base[1]), night: L.night !== false, pic: pic(first, 'Вигляд') || pic({ scene: 'couple' }, 'Вигляд'),
      people: Object.fromEntries(Object.entries(PEOPLE).map(([k, def]) => [k, hex(L.people?.[k], def)])), beard: L.beard !== false, sun: L.sun !== false,
      font: of(FONTS, L.font, 'sans'), head: of(FONTS, L.head, of(FONTS, L.font, 'sans')), text: int(L.text, 85, 125, 100), size: int(L.size, 80, 160, 100), align: L.align === 'center' ? 'center' : 'left', round: int(L.round, 0, 40, 20), btnRound: int(L.btnRound, 0, 30, Math.min(14, int(L.round, 0, 40, 20))), btnSize: of({ s: 1, m: 1, l: 1 }, L.btnSize, 'm'), btnKind: L.btnKind === 'line' ? 'line' : 'fill', glass: int(L.glass, 55, 100, 100), side: of({ right: 1, left: 1, center: 1 }, L.side, 'right'),
      bar: L.bar !== false, circles: L.circles !== false, motion: of(MOTION, L.motion, 'none'), air: of(AIR, L.air, 'none'), party: of(PARTY, L.party, 'none'), music: file(L.music, 'audio', 'Музика'),
    };
    const own = screens.flatMap(s => s.fields), pick = v => (Array.isArray(v) ? v : []).filter(id => own.some(f => f.id === id && f.type === 'text' && f.show === 'her')).slice(0, 2);
    const slug = tidy(d.slug).toLowerCase(); if (!/^[a-z0-9-]{1,40}$/.test(slug)) no('Адреса: лише латинські літери, цифри й дефіс');
    const spots = new Set(screens.filter(s => !s.ask).map(s => s.id).concat(['m-sent', 'm-seen', 'm-yes', 'm-no', 'v-seen', 'v-ask', 'v-yes', 'v-no'])), details = arr(d.details, 500, 'Деталі').map(x => {
      if (!Object.hasOwn(PARTS, x?.part) || (x.at && !spots.has(x.at)) || (x.f && !ids.has(x.f))) return null; const css = {}; // деталь прибраного екрана чи поля більше не потрібна
      for (const [k, [, t, a, b]] of Object.entries(PROPS)) { const v = x.css?.[k]; if (v == null || v === '') continue; const y = t === 'color' ? hex(v, null) : t === 'num' ? num(v, a, b, null) : t === 'font' ? of(FONTS, v, null) : t === 'pick' ? of(a, v, null) : v === true ? true : null; if (y != null) css[k] = y; }
      if (PARTS[x.part][2]) delete css.hide; return Object.keys(css).length ? { part: x.part, at: x.at || '', f: x.f || '', dev: ['phone', 'wide'].includes(x.dev) ? x.dev : '', mode: ['day', 'night'].includes(x.mode) ? x.mode : '', css } : null;
    }).filter(Boolean), sorted = k => [...new Set([...(Array.isArray(d.order?.[k]) ? d.order[k] : []), ...Object.keys(ORDER[k])])].filter(x => Object.hasOwn(ORDER[k], x));
    const lang = of(LANGS, d.lang, 'uk'), langs = [...new Set(arr(d.langs, 10, 'Мови'))].filter(x => Object.hasOwn(LANGS, x) && x !== lang);
    const out = {
      v: 3, name: str(d.name, 80, 'Назва сценарію', 1), slug, title: str(d.title, 80, 'Назва вкладки', 1), desc: str(d.desc, 200, 'Опис для месенджерів'), keep: int(d.keep, 1, 90, 30), lang, langs,
      cover: file(d.cover, 'image', 'Картинка для месенджера'), icon: file(d.icon, 'image', 'Значок вкладки'), details, order: { m: sorted('m'), v: sorted('v') }, sys: Object.fromEntries(Object.keys(SYS_TEXT).map(k => [k, str(d.sys?.[k], 300, 'Повідомлення сайту')]).filter(x => x[1])),
      screens, her, status, look, circle: { his: pick(d.circle?.his), her: pick(d.circle?.her) },
      share: { text: str(d.share?.text, 300, 'Текст для месенджера'), telegram: d.share?.telegram !== false, viber: d.share?.viber !== false, whatsapp: d.share?.whatsapp !== false },
      ui: Object.fromEntries(Object.entries(UI).map(([k, [def]]) => [k, str(d.ui?.[k], 300, 'Дрібні тексти') || def])), tr: {},
    };
    const now = new Set(Object.values(out.ui)); eachText(out, (o, k) => now.add(o[k])); // переклади текстів, яких уже немає, прибираємо
    for (const l of langs) out.tr[l] = Object.fromEntries(Object.entries(d.tr?.[l] || {}).filter(([k, v]) => now.has(k) && tidy(v)).map(([k, v]) => [k, str(v, 2000, 'Переклад')]));
    return out;
  }
  const tidy2 = v => typeof v === 'string' ? v.trim() : '';
  const upgrade = d => d.v === 3 ? d : clean(d, () => true); // сценарії й запити, збережені до появи нових налаштувань
  const files = d => { const out = new Set(), walk = o => { if (typeof o === 'string') { if (o.startsWith('/img/')) out.add(o); } else if (o && typeof o === 'object') for (const k in o) walk(o[k]); }; walk({ ...d, tr: null }); return out; };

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
  function quest() { // показує, що вміє конструктор: блоки, умови, фінал, ефекти
    const d = dating(), [s1, s2, s3] = d.screens; s2.title = 'Кого запрошуєте на побачення?';
    Object.assign(d, { name: 'Побачення-квест', slug: 'kvest', title: 'Запрошення на побачення', desc: 'Відкрийте, тут побачення, яке ви складете самі.' });
    d.look = { light: THEMES['Полуниця'][0], dark: THEMES['Полуниця'][1], people: { ...PEOPLE, hisShirt: '#7a1230', herShirt: '#e0224e' }, head: 'playfair-display', font: 'montserrat', size: 115, align: 'center', btnRound: 26, round: 28, motion: 'rise', air: 'petals', party: 'hearts' };
    d.screens = [s1, s2,
      { id: 'k1', title: 'Яким буде побачення?', fields: [F('mood', 'choice', 'Настрій', { ...R, opts: ['Спокійний вечір', 'Пригода', 'Щось смачне'] }), F('calm', 'multi', 'Що саме?', { short: 'Плани', opts: ['Кіно', 'Прогулянка', 'Настільні ігри'], if: { all: true, rules: [{ f: 'mood', op: 'is', v: 0 }] } }), F('wild', 'multi', 'Що саме?', { short: 'Плани', opts: ['Каток', 'Скеледром', 'Поїздка за місто'], if: { all: true, rules: [{ f: 'mood', op: 'is', v: 1 }] } }), F('food', 'text', 'Яка кухня?', { short: 'Кухня', ph: 'Італійська, грузинська', if: { all: true, rules: [{ f: 'mood', op: 'is', v: 2 }] } }), F('ln1', 'line', ''), F('sure', 'choice', 'Готові запросити просто зараз?', { ...R, show: 'none', opts: ['Так', 'Ще подумаю'] })] },
      { id: 'k2', title: 'Гарного роздуму', lead: 'Поверніться, коли будете готові. Введене збережеться в цій вкладці.', stop: true, if: { all: true, rules: [{ f: 'sure', op: 'is', v: 1 }] }, fields: [] }, s3];
    d.her = { ...d.her, title: '{name} кличе вас на побачення', lead: 'Настрій: {mood}', yesTitle: 'Чудово, побачення буде!', blocks: [F('hq', 'quote', 'Найкращі вечори починаються з короткого «так».', { hint: 'але «ні» теж відповідь' })], alts: [{ if: { all: true, rules: [{ f: 'mood', op: 'is', v: 1 }] }, title: '{name} кличе вас у пригоду', text: '' }] };
    return d;
  }
  const TEMPLATES = { dating: ['Запит на знайомство', dating], full: ['Повний, як у макеті', full], quest: ['Побачення-квест', quest], blank: ['Порожній', blank] };

  /* ---------- робота із запитами. store: get(kind,id) put(kind,id,obj) del(kind,id) list(kind) ---------- */
  const rnd = n => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
  const same = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return !x; };
  const pub = d => ({ ...d, name: undefined, screens: d.screens.map(s => ({ ...s, fields: s.fields.map(({ right, ...f }) => right ? { ...f, quiz: true } : f) })) }); // правильні відповіді в браузер не віддаємо
  const mine = d => d.screens.flatMap(s => s.fields);
  const expires = r => Math.max(r.changed, r.when || 0) + r.keep * DAY;

  function Core(store, { fileOk, maxRequests = 20000 } = {}) {
    const idx = new Map(); // id запиту → сценарій і стан, щоб рахувати без читання всіх файлів
    const save = (id, r) => { r.changed = Date.now(); store.put('req', id, r); idx.set(id, { sid: r.sid, state: r.state }); };
    const drop = id => { store.del('req', id); idx.delete(id); };
    const load = x => { if (x) x.def = upgrade(x.def); return x; };
    const all = () => store.list('sc').map(id => store.get('sc', id)).filter(Boolean), main = () => store.get('cfg', 'main')?.sid;
    const find = ({ id, key }) => {
      const r = /^[0-9a-f]{24}$/.test(id) ? store.get('req', id) : null, role = r && (same(r.own, key) ? 'm' : same(r.her, key) ? 'v' : null);
      const ver = role && expires(r) > Date.now() && load(store.get('ver', r.ver)); if (!ver) throw new Fail(404, 'gone');
      return { r, role, def: ver.def };
    };
    const show = (r, role, def, have) => {
      const ok = role === 'm' ? null : r.state === 'yes' ? ['her', 'yes'] : ['her'], vals = ok ? Object.fromEntries(mine(def).filter(f => ok.includes(f.show) && f.id in r.vals).map(f => [f.id, r.vals[f.id]])) : r.vals;
      return { role, state: r.state, at: r.at, vals, re: r.re, when: r.when, expires: expires(r), ver: r.ver, ...(role === 'm' && { her: r.her, passed: r.passed || [] }), ...(have !== r.ver && { def: pub(def) }) };
    };
    const version = ver => { const v = /^[0-9a-f]{16}$/.test(ver) && load(store.get('ver', ver)), s = v && store.get('sc', v.sid); if (!s) throw new Fail(410, 'old'); if (!s.on) throw new Fail(410, 'off'); return v; };
    const put = (sid, def, on, hist = []) => { const ver = rnd(8), now = Date.now(); store.put('ver', ver, { sid, def, saved: now }); const s = { sid, on, ver, updated: now, def, hist: [{ ver, at: now }, ...hist].slice(0, 30) }; store.put('sc', sid, s); return s; };
    const freeSlug = slug => { const used = new Set(all().map(s => s.def.slug)); let x = slug, n = 2; while (used.has(x)) x = `${slug.slice(0, 36)}-${n++}`; return x; };
    const scene = sid => { const s = /^[0-9a-f]{12}$/.test(sid) && store.get('sc', sid); if (!s) throw new Fail(404, 'none'); return load(s); };
    const bySlug = slug => { const s = slug ? all().find(x => x.def.slug === slug) : main() && store.get('sc', main()); if (!s) throw new Fail(404, 'none'); return load(s); };

    const core = {
      page(slug) { try { const s = bySlug(slug); return s.on ? s.def : null; } catch { return null; } },
      pub: {
        scenario({ slug }) { const s = bySlug(tidy(slug)); if (!s.on) throw new Fail(410, 'off'); return { ver: s.ver, def: pub(s.def) }; },
        check({ ver, f, val }) { const x = mine(version(ver).def).find(q => q.id === f && q.right); if (!x) throw new Fail(400, 'field', { where: f }); let v = null; try { v = value(x, val); } catch { /* порожнє теж неправильне */ } return { ok: v !== null && isRight(x, v) }; },
        // До запиту людина отримує квиток із випавшим призом, після запиту приз одразу записується в нього, і то один раз.
        spin(b) {
          const pickOf = (def, list) => { const f = list.flatMap(s => s.fields).find(x => x.id === b.f && x.type === 'wheel'); if (!f) throw new Fail(400, 'field', { where: b.f }); return f; };
          if (!b.id) { const { def } = version(b.ver), f = pickOf(def, def.screens), i = draw(f), t = rnd(12); store.put('spin', t, { ver: b.ver, f: f.id, i, at: Date.now() }); return { i, t }; }
          const { r, role, def } = find(b); if (role !== 'm') throw new Fail(403, 'role'); if (r.state === 'no') throw new Fail(409, 'done');
          const f = pickOf(def, def.screens.slice(def.screens.findIndex(s => s.ask) + 1)); if (!(f.id in r.vals)) { r.vals[f.id] = draw(f); save(b.id, r); } return { i: r.vals[f.id] };
        },
        create({ ver, vals, spins }) {
          const { sid, def } = version(ver), got = {}, keep = {}, used = []; vals = vals && typeof vals === 'object' ? { ...vals } : {};
          for (const f of mine(def)) if (f.type === 'wheel') { const t = String(spins?.[f.id] || ''), x = /^[0-9a-f]{24}$/.test(t) && store.get('spin', t); vals[f.id] = x && x.ver === ver && x.f === f.id ? (used.push(t), x.i) : null; } // приз беремо лише той, що випав на сервері
          const way = flow(def.screens, vals), end = way.findIndex(s => s.ask); if (end < 0) throw new Fail(400, 'stop');
          for (const s of way.slice(0, end)) for (const f of s.fields) { const v = value(f, Object.hasOwn(vals, f.id) ? vals[f.id] : null); if (f.right && !isRight(f, v)) throw new Fail(400, 'field', { where: f.id, why: 'eWrong' }); if (v !== null) { got[f.id] = v; if (f.show !== 'none') keep[f.id] = v; } }
          if (idx.size >= maxRequests) throw new Fail(503, 'full');
          const id = rnd(12), r = { sid, ver, keep: def.keep, vals: keep, state: 'sent', at: { sent: Date.now() }, own: rnd(16), her: rnd(16) }; save(id, r); used.forEach(t => store.del('spin', t)); return { id, key: r.own };
        },
        view(b) { const { r, role, def } = find(b); if (role === 'v' && r.state === 'sent') { r.state = 'seen'; r.at.seen = Date.now(); save(b.id, r); } return show(r, role, def, b.have); },
        more(b) { // відповіді з екранів після запиту; b.pass: пройдений екран
          const { r, role, def } = find(b); if (role !== 'm') throw new Fail(403, 'role'); if (r.state === 'no') throw new Fail(409, 'done');
          const vals = b.vals && typeof b.vals === 'object' ? { ...b.vals } : {}; delete vals._state; for (const f of mine(def)) if (f.type === 'wheel') delete vals[f.id]; const way = rest(def, r, vals), add = {};
          for (const f of way.flatMap(s => s.fields)) if (Object.hasOwn(vals, f.id)) { const v = value({ ...f, req: false }, vals[f.id]); if (v === null) continue; if (f.right && !isRight(f, v)) throw new Fail(400, 'field', { where: f.id, why: 'eWrong' }); if (f.show !== 'none' && !(r.state === 'yes' && f.id in r.vals)) add[f.id] = v; } // після згоди вже сказане не міняємо
          Object.assign(r.vals, add); if (way.some(s => s.id === b.pass)) r.passed = [...new Set([...(r.passed || []), b.pass])]; save(b.id, r); return show(r, role, def, b.have);
        },
        answer(b) { // відповідає лише отримувач, за своїм ключем
          const { r, role, def } = find(b); if (role !== 'v') throw new Fail(403, 'role');
          if (r.state === 'no' || (b.yes === true && r.state === 'yes')) throw new Fail(409, 'done');
          if (b.yes === true) {
            const re = {}, vals = b.vals && typeof b.vals === 'object' ? b.vals : {}; for (const f of flow([{ fields: def.her.fields }], vals)[0].fields) { const v = value(f, Object.hasOwn(vals, f.id) ? vals[f.id] : null); if (v !== null && f.type !== 'check') re[f.id] = v; }
            Object.assign(r, { re, when: re[def.status.count], state: 'yes' }); r.at.yes = Date.now();
          } else if (b.yes === false) { // відмова: лишаємо тільки імена з кружків і сам факт
            r.vals = Object.fromEntries([def.circle.his[0], def.circle.her[0]].filter(k => k in r.vals).map(k => [k, r.vals[k]])); delete r.re; delete r.when; delete r.passed; r.state = 'no'; r.at.no = Date.now();
          } else throw new Fail(400, 'yes');
          save(b.id, r); return show(r, role, def, b.have);
        },
        delete(b) { find(b); drop(b.id); return {}; },
      },
      admin: {
        list() { const n = {}; for (const { sid, state } of idx.values()) (n[sid] ??= { sent: 0, seen: 0, yes: 0, no: 0 })[state]++; return { main: main(), list: all().sort((a, b) => b.updated - a.updated).map(s => ({ sid: s.sid, on: s.on, updated: s.updated, name: s.def.name, slug: s.def.slug, screens: s.def.screens.filter(x => !x.ask).length, stats: n[s.sid] || { sent: 0, seen: 0, yes: 0, no: 0 } })) }; },
        get({ sid }) { const s = scene(sid); return { sid, on: s.on, def: s.def }; },
        create({ from, def }) { let d; if (def) d = clean(def, fileOk); else if (Object.hasOwn(TEMPLATES, from)) d = TEMPLATES[from][1](); else { d = structuredClone(scene(from).def); d.name = `${d.name.slice(0, 70)}, копія`; } d.slug = freeSlug(d.slug); return { sid: put(rnd(6), clean(d, fileOk), false).sid }; },
        save({ sid, def }) { const s = scene(sid), d = clean(def, fileOk); if (all().some(x => x.sid !== sid && x.def.slug === d.slug)) throw new Fail(400, 'scenario', { text: `Адреса: «${d.slug}» уже зайнята іншим сценарієм` }); put(sid, d, s.on, s.hist || [{ ver: s.ver, at: s.updated }]); return { def: d }; },
        history({ sid }) { const s = scene(sid); return { list: (s.hist || []).filter(x => x.ver !== s.ver).map(({ ver, at }) => ({ ver, at })) }; },
        version({ sid, ver }) { const s = scene(sid), v = s.hist?.some(x => x.ver === ver) && load(store.get('ver', ver)); if (!v) throw new Fail(404, 'none'); return { def: v.def }; },
        toggle({ sid, on }) { const s = scene(sid); s.on = on === true; store.put('sc', sid, s); return {}; },
        main({ sid }) { const s = scene(sid); if (!s.on) { s.on = true; store.put('sc', sid, s); } store.put('cfg', 'main', { sid }); return {}; },
        remove({ sid }) { scene(sid); if (main() === sid) throw new Fail(400, 'scenario', { text: 'Це головний сценарій. Спершу зробіть головним інший.' }); store.del('sc', sid); return {}; },
      },
      // Прибирання: прострочені запити й старі версії сценаріїв, на які ніхто не посилається. Повертає файли, що ще потрібні.
      sweep(warn = () => {}) {
        const used = new Set(all().flatMap(s => [s.ver, ...(s.hist || []).map(x => x.ver)])), keep = new Set(all().flatMap(s => [...files(s.def)])); idx.clear();
        for (const id of store.list('req')) try { const r = store.get('req', id); if (expires(r) < Date.now()) store.del('req', id); else { idx.set(id, { sid: r.sid, state: r.state }); used.add(r.ver); } } catch (e) { warn(id, e); }
        for (const t of store.list('spin')) if (!(store.get('spin', t)?.at > Date.now() - DAY)) store.del('spin', t);
        for (const ver of store.list('ver')) try { const v = store.get('ver', ver); if (!used.has(ver) && v.saved < Date.now() - DAY) store.del('ver', ver); else for (const f of files(v.def)) keep.add(f); } catch (e) { warn(ver, e); }
        return keep;
      },
    };
    if (!store.list('sc').length) core.admin.main(core.admin.create({ from: 'dating' }));
    return core;
  }

  /* ---------- приклад відповідей для перегляду в адмінці ---------- */
  function fake(def, role, state) {
    const KNOWN = { name: 'Андрій', nick: 'wolf', herName: 'Марія', place: 'Кав’ярня на площі', reply: 'Буду рада!' }, eve = new Date(Date.now() + 3 * DAY); eve.setHours(18, 30, 0, 0);
    const ex = f => KNOWN[f.id] ?? ({ text: 'Приклад', long: 'Привіт! Ми познайомились на книжковому ярмарку.\nХочу запросити вас на каву.', number: f.min ?? 30, birth: 34, date: '2027-06-19', datetime: +eve, email: 'user@example.com', phone: '+380 00 000 00 00', contact: { way: f.opts?.[0], to: f.opts?.[0] === 'Email' ? 'user@example.com' : '+380 00 000 00 00' }, choice: 0, wheel: 0, multi: [0, 1], check: true })[f.type];
    const fill = (list, ok) => Object.fromEntries(list.filter(f => !BLOCKS.has(f.type) && ok(f)).map(f => [f.id, ex(f)])), t = Date.now(), names = [def.circle.his[0], def.circle.her[0]];
    const vals = fill(mine(def), f => state === 'no' ? names.includes(f.id) : f.show !== 'none' && (role === 'm' || f.show === 'her' || state === 'yes'));
    const re = state === 'yes' ? fill(def.her.fields, f => f.type !== 'check') : undefined;
    return { role, state, passed: [], vals, re, when: re?.[def.status.count], at: { sent: t - 72e5, ...(state !== 'sent' && { seen: t - 36e5 }), ...((state === 'yes' || state === 'no') && { [state]: t - 6e5 }) }, expires: t + def.keep * DAY, ver: 'x', def, her: '0'.repeat(32) };
  }
  const memory = () => { const m = {}; const k = x => m[x] ??= new Map(); return { get: (a, id) => { const v = k(a).get(id); return v ? JSON.parse(v) : null; }, put: (a, id, o) => k(a).set(id, JSON.stringify(o)), del: (a, id) => k(a).delete(id), list: a => [...k(a).keys()] }; };

  return { Core, Fail, clean, value, flow, rest, holds, draw, fake, memory, tidy, translate, eachText, upgrade, files, ASK, SHOWN, TYPES, BLOCKS, OPS, STATE, PARTS, PROPS, ORDER, SYS_TEXT, detailCss, partSel, shades, WAYS, COLORS, THEMES, PEOPLE, FONTS, LANGS, MOTION, AIR, PARTY, UI, FIX, TEMPLATES, DAY };
});
