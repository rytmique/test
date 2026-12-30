(() => {
  const S = window.SITE, A = window.ART, app = document.getElementById('app'), view = document.getElementById('view');
  const $ = s => document.querySelector(s);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const uah = n => n.toLocaleString('uk-UA') + ' грн';
  const map = (a, f) => a.map(f).join('');
  const store = { get() { try { return JSON.parse(localStorage.getItem('cart')) || {}; } catch { return {}; } }, set(c) { try { localStorage.setItem('cart', JSON.stringify(c)); } catch { /* приватний режим */ } } };
  let key, V, cart = store.get(), cat = 0;

  const band = (id, title, body, cls = '') => `<section class="band ${cls}" id="${key}-${id}"><div class="in">${title ? `<h2>${esc(title)}</h2>` : ''}${body}</div></section>`;
  const cta = () => `<a class="btn" href="#${key}-${V.go[1]}">${esc(V.go[0])}</a>`;
  const hero = pic => `<section class="hero main"><div class="in"><div class="say"><h1>${esc(V.title)}</h1><p>${esc(V.lead)}</p>${cta()}</div><div class="pic">${pic}</div></div></section>`;
  const cols = a => `<div class="cols">${map(a, ([t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`)}</div>`;

  function contacts() {
    const c = S.contacts, row = (name, val, href) => val ? `<div><dt>${name}</dt><dd>${href ? `<a href="${esc(href)}">${esc(val)}</a>` : esc(val)}</dd></div>` : S.draft ? `<div><dt>${name}</dt><dd class="no">ще не вказано</dd></div>` : '';
    return band('kontakty', '', `<div class="con"><div><h2>${esc(V.contact[0])}</h2><p>${esc(V.contact[1])}</p></div><dl>${row('Телефон', c.phone, 'tel:' + c.phone.replace(/[^+\d]/g, ''))}${row('Telegram', c.telegram, 'https://t.me/' + c.telegram.replace('@', ''))}${row('Пошта', c.email, 'mailto:' + c.email)}${row('Адреса', c.address)}</dl></div>`, 'main con-band');
  }

  const PAGES = {
    poslugy: () => hero(A.room())
      + band('kalkulyator', 'Скільки коштуватиме ремонт', `<div class="calc"><div><fieldset><legend>Який ремонт</legend>${map(V.calc, ([n, p, d], i) => `<label class="opt"><input type="radio" name="kind" id="kind${i}" value="${i}" ${i === 1 ? 'checked' : ''}><b>${esc(n)}</b><i>${uah(p)}/м²</i><small>${esc(d)}</small></label>`)}</fieldset><div class="area"><label for="area">Площа <output id="areaOut" for="area"></output></label><input type="range" id="area" min="20" max="150" value="56"></div></div><div class="sum"><div aria-live="polite"><p>Орієнтовна вартість</p><p class="big" id="price"></p><p>Роботи й чорнові матеріали. Точну суму називаємо після заміру.</p></div><div><button id="copyCalc">Скопіювати розрахунок</button><div class="copy" role="status"></div></div></div></div>`, 'acc')
      + band('ciny', 'Ціни на окремі роботи', `<ul class="list">${map(V.prices, ([n, p, u]) => `<li>${esc(n)} <b>${uah(p)} <small>за ${esc(u)}</small></b></li>`)}</ul>`)
      + band('kroky', 'Як ми працюємо', `<ol class="steps">${map(V.steps, ([t, d]) => `<li><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`)}</ol>`, 'main')
      + band('pytannya', '', `<div class="split"><h2>Що питають найчастіше</h2><div>${map(V.faq, ([q, a], i) => `<details ${i ? '' : 'open'}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`)}</div></div>`)
      + contacts(),
    mahazyn: () => hero(A.shelf())
      + band('kataloh', 'Каталог', `<div class="cats" role="group" aria-label="Розділ каталогу">${map(V.cats, (c, i) => `<button data-cat="${i}">${esc(c)}</button>`)}</div><ul class="goods" id="goods"></ul>`)
      + band('koshyk', 'Кошик', '<div id="cart"></div>', 'main')
      + band('dostavka', 'Доставка й оплата', cols(V.info))
      + contacts(),
    portfolio: () => hero(`<div class="trio">${map(V.works.slice(0, 3), w => A.poster(w[0]))}</div>`)
      + band('roboty', 'Роботи', `<ul class="works">${map(V.works, ([k, n, d], i) => `<li><button data-work="${i}" aria-label="Відкрити: ${esc(n)}">${A.poster(k)}<b>${esc(n)}</b><span>${esc(d)}</span></button></li>`)}</ul>`)
      + band('zamovlennya', 'Що можна замовити', `<ul class="offers">${map(V.offers, ([n, p, d]) => `<li><h3>${esc(n)}</h3><strong>${esc(p)}</strong><p>${esc(d)}</p></li>`)}</ul>`)
      + contacts(),
    podiya: () => {
      const d = new Date(V.date), days = Math.ceil((new Date(V.date.slice(0, 10) + 'T00:00') - new Date()) / 864e5);
      const left = days > 0 ? `, лишилось днів: ${days}` : days === 0 ? ', сьогодні' : '';
      const when = d.toLocaleString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      return `<section class="night">${A.meadow()}<div class="say"><div><h1>${esc(V.title)}</h1><p>${esc(V.lead)}</p><p class="when">${esc(when[0].toUpperCase() + when.slice(1))}, початок о ${esc(V.date.slice(11))}${left}<br>${esc(V.place)}</p>${cta()}</div></div></section>`
        + band('prohrama', 'Програма', `<ol class="prog">${map(V.program, ([t, n, x]) => `<li><time>${esc(t)}</time><h3>${esc(n)}</h3><p>${esc(x)}</p></li>`)}</ol>`)
        + band('info', 'Що взяти з собою', cols(V.info), 'field')
        + contacts();
    },
  };

  async function copy(text, box) {
    try { await navigator.clipboard.writeText(text); box.textContent = 'Скопійовано. Вставте в повідомлення.'; }
    catch { box.innerHTML = '<label for="copyText">Виділіть і скопіюйте текст:</label><textarea id="copyText" readonly></textarea>'; const t = box.lastChild; t.value = text; t.focus(); t.select(); }
  }

  function calc() {
    const [n, p] = V.calc[+$('[name=kind]:checked').value], m = +$('#area').value;
    $('#areaOut').textContent = m + ' м²'; $('#price').textContent = uah(p * m);
    return `Ремонт: ${n.toLowerCase()}. Площа: ${m} м². Орієнтовно: ${uah(p * m)}.`;
  }

  function goods() {
    document.querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.cat === cat));
    const tint = ['#f9cbbd', '#cfe0e2', '#f4d3dc', '#fbdccb', '#e7c3c9', '#d9e4e0'];
    $('#goods').innerHTML = map(V.goods, ([k, n, d, p, c, a, b], i) => cat && c !== V.cats[cat] ? '' : `<li><figure style="--g:${tint[i % 6]}">${A.good(k, a, b)}</figure><div class="t"><h3>${esc(n)}</h3><p>${esc(d)}</p><div class="buy"><b>${uah(p)}</b><button data-add="${k}">${cart[k] ? `У кошику: ${cart[k]}` : 'У кошик'}</button></div></div></li>`);
  }
  const lines = () => V.goods.filter(g => cart[g[0]] > 0), total = () => lines().reduce((s, g) => s + g[3] * cart[g[0]], 0);
  function basket() {
    const l = lines(), link = $(`.top a[href="#${key}-koshyk"]`);
    if (link) link.textContent = l.length ? `Кошик, ${uah(total())}` : 'Кошик';
    $('#cart').innerHTML = l.length ? `<ul class="cart">${map(l, ([k, n, , p]) => `<li><span>${esc(n)}</span><div class="qty"><button data-step="-1" data-k="${k}" aria-label="Менше: ${esc(n)}">−</button><span>${cart[k]}</span><button data-step="1" data-k="${k}" aria-label="Більше: ${esc(n)}">+</button></div><b>${uah(p * cart[k])}</b></li>`)}</ul><div class="total"><p class="big">${uah(total())}</p><div><button id="copyCart">Скопіювати замовлення</button><div class="copy" role="status"></div></div></div>` : `<p>Поки порожньо. Додайте щось із <a href="#${key}-kataloh">каталогу</a>, і тут з’явиться сума.</p>`;
  }
  function change(k, by) { cart[k] = Math.max(0, (cart[k] || 0) + by); if (!cart[k]) delete cart[k]; store.set(cart); goods(); basket(); }

  let shown = 0;
  function work(i) {
    const w = V.works; shown = (i + w.length) % w.length; const [k, n, d] = w[shown];
    view.innerHTML = `<figure>${A.poster(k)}</figure><div><p><b>${esc(n)}</b><br>${esc(d)}</p><button data-go="-1">Назад</button><button data-go="1">Далі</button><button data-go="0">Закрити</button></div>`;
    if (!view.open) view.showModal();
  }

  function draw() {
    V = S.variants[key]; document.body.dataset.v = key; document.title = V.name;
    if (view.open) view.close();
    app.innerHTML = (S.draft ? `<div class="draft"><nav aria-label="Варіант сайту">${map(Object.entries(S.variants), ([k, v]) => `<a href="#${k}" ${k === key ? 'aria-current="page"' : ''}>${esc(v.tab)}</a>`)}</nav><p>Чернетка: назви, тексти й ціни для прикладу</p></div>` : '')
      + `<header class="top"><div class="in"><a class="logo" href="#${key}">${esc(V.name)}</a><nav aria-label="Розділи">${map(V.nav, ([t, id]) => `<a href="#${key}-${id}">${esc(t)}</a>`)}</nav></div></header><main>${PAGES[key]()}</main><footer><div class="in">${esc(V.name)}, ${new Date().getFullYear()}</div></footer>`;
    if (V.calc) calc();
    if (V.goods) { cat = 0; goods(); basket(); }
  }

  // Адреса: #variant або #variant-rozdil. На готовому сайті варіант один.
  function route() {
    const h = location.hash.slice(1), want = h.split('-')[0], k = S.draft && S.variants[want] ? want : h && key || S.variant;
    if (k !== key) { key = k; draw(); }
    const el = h.includes('-') && document.getElementById(h);
    if (el) el.scrollIntoView(); else if (h === key) scrollTo(0, 0);
  }

  app.addEventListener('input', e => { if (e.target.matches('#area,[name=kind]')) calc(); });
  app.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
    if (b.hash && b.hash === location.hash) { e.preventDefault(); return route(); }
    if (b.id === 'copyCalc') copy(calc(), b.nextElementSibling);
    else if (b.id === 'copyCart') copy('Замовлення:\n' + lines().map(([k, n, , p]) => `${n}, ${cart[k]} шт., ${uah(p * cart[k])}`).join('\n') + `\nРазом: ${uah(total())}`, b.nextElementSibling);
    else if (d.cat) { cat = +d.cat; goods(); }
    else if (d.add) { change(d.add, 1); $(`[data-add="${d.add}"]`)?.focus({ preventScroll: true }); }
    else if (d.step) { change(d.k, +d.step); $(`[data-k="${d.k}"][data-step="${d.step}"]`)?.focus({ preventScroll: true }); }
    else if (d.work) work(+d.work);
  });
  view.addEventListener('click', e => { const g = e.target.closest('button')?.dataset.go; if (g === '0') view.close(); else if (g) { work(shown + +g); view.querySelector(`[data-go="${g}"]`).focus(); } });
  view.addEventListener('keydown', e => { if (e.key === 'ArrowRight') work(shown + 1); if (e.key === 'ArrowLeft') work(shown - 1); });
  addEventListener('hashchange', route);
  route();
})();
