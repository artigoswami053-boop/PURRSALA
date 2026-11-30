/* PURRSALA store: shared code for every page
   (config, cart, header/footer, cart drawer, toasts, animations) */
(function () {
  'use strict';

  /* ------------------------------------------------------------ config
     Change these to your real details before going live. */
  const CONFIG = {
    storeName: 'PURRSALA',
    company: 'Purrsala Pet Foods Pvt. Ltd.',
    email: 'hello@yourdomain.com',
    phone: '+91 XXXXX XXXXX',
    city: 'Pune, Maharashtra',
    freeShippingAbove: 999,
    shippingFee: 79,
    codFee: 49,
    coupons: {
      MEOW10: { type: 'percent', value: 10, label: '10% off' },
      PURR100: { type: 'flat', value: 100, min: 799, label: '₹100 off above ₹799' },
    },
  };

  const CART_KEY = 'purrsala_cart';
  const COUPON_KEY = 'purrsala_coupon';
  const ORDERS_KEY = 'purrsala_orders';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const product = (id) => (window.PRODUCTS || []).find((p) => p.id === id);
  const img = (p) => `assets/img/products/${p.id}.png`;

  /* ------------------------------------------------------------ cart */
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
  }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

  /* ------------------------------------------------------------ sounds
     hello (open chat) comes from Mishti's video; happy (towards buying) and sad
     (backing out) come from the kitten voice video. One switch: the speaker
     button in the chat header. */
  const SOUND_KEY = 'purrsala_chat_sound';
  const SOUND_FILES = { hello: 'mishti-hello.mp3', happy: 'meow-happy.mp3', sad: 'meow-sad.mp3' };
  const audioCache = {};
  const Sound = {
    on() { return localStorage.getItem(SOUND_KEY) !== 'off'; },
    set(on) { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); },
    play(name) {
      if (!Sound.on() || !SOUND_FILES[name]) return;
      try {
        Object.values(audioCache).forEach((a) => { if (!a.paused) a.pause(); }); // never overlap meows
        const a = audioCache[name] || (audioCache[name] = new Audio('assets/audio/' + SOUND_FILES[name]));
        a.currentTime = 0;
        a.volume = 0.8;
        const p = a.play();
        if (p) p.catch(() => {});
      } catch (e) { /* audio not available */ }
    },
  };

  // Buttons/links marked data-sound="happy" (towards buying) or "sad" (backing out).
  // Links to another page wait ~0.9 s so the meow isn't cut off by the page change.
  const SOUND_NAV_DELAY = 900;
  function goAfterSound(url) { setTimeout(() => { location.href = url; }, SOUND_NAV_DELAY); }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-sound]');
    if (!el) return;
    Sound.play(el.dataset.sound);
    const a = el.closest('a[href]');
    if (a && Sound.on() && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !a.target && a.origin === location.origin) {
      e.preventDefault();
      goAfterSound(a.href);
    }
  });

  const Cart = {
    items() {
      return read(CART_KEY, []).filter((i) => product(i.id) && product(i.id).variants[i.v]);
    },
    save(items) { write(CART_KEY, items); document.dispatchEvent(new CustomEvent('cart:change')); },
    add(id, v = 0, qty = 1) {
      const items = Cart.items();
      const found = items.find((i) => i.id === id && i.v === v);
      if (found) found.qty = Math.min(found.qty + qty, 20);
      else items.push({ id, v, qty });
      Cart.save(items);
      Sound.play('happy');
    },
    setQty(id, v, qty) {
      let items = Cart.items();
      const before = (items.find((i) => i.id === id && i.v === v) || {}).qty || 0;
      if (qty <= 0) items = items.filter((i) => !(i.id === id && i.v === v));
      else items.forEach((i) => { if (i.id === id && i.v === v) i.qty = Math.min(qty, 20); });
      Cart.save(items);
      if (qty < before) Sound.play('sad');                        // fewer (or removed): sad meow
      else if (qty > before && before < 20) Sound.play('happy'); // one more added: happy meow
    },
    remove(id, v) { Cart.setQty(id, v, 0); },
    clear() { Cart.save([]); localStorage.removeItem(COUPON_KEY); },
    count() { return Cart.items().reduce((n, i) => n + i.qty, 0); },
    lines() {
      return Cart.items().map((i) => {
        const p = product(i.id), variant = p.variants[i.v];
        return { ...i, product: p, variant, total: variant.price * i.qty, mrpTotal: (variant.mrp || variant.price) * i.qty };
      });
    },
    coupon() { const c = localStorage.getItem(COUPON_KEY); return c && CONFIG.coupons[c] ? c : null; },
    applyCoupon(code) {
      code = String(code || '').trim().toUpperCase();
      const c = CONFIG.coupons[code];
      if (!c) return { ok: false, msg: 'This coupon code is not valid.' };
      const sub = Cart.lines().reduce((s, l) => s + l.total, 0);
      if (c.min && sub < c.min) return { ok: false, msg: `Add items worth ${inr(c.min)} to use this code.` };
      localStorage.setItem(COUPON_KEY, code);
      document.dispatchEvent(new CustomEvent('cart:change'));
      Sound.play('happy');
      return { ok: true, msg: `${code} applied: ${c.label}` };
    },
    removeCoupon() { localStorage.removeItem(COUPON_KEY); document.dispatchEvent(new CustomEvent('cart:change')); Sound.play('sad'); },
    totals(payment) {
      const lines = Cart.lines();
      const subtotal = lines.reduce((s, l) => s + l.total, 0);
      const mrp = lines.reduce((s, l) => s + l.mrpTotal, 0);
      let discount = 0;
      const code = Cart.coupon();
      if (code) {
        const c = CONFIG.coupons[code];
        if (!c.min || subtotal >= c.min) discount = c.type === 'percent' ? subtotal * c.value / 100 : c.value;
      }
      discount = Math.min(Math.round(discount), subtotal);
      const afterDiscount = subtotal - discount;
      const shipping = subtotal === 0 ? 0 : afterDiscount >= CONFIG.freeShippingAbove ? 0 : CONFIG.shippingFee;
      const cod = payment === 'cod' && subtotal > 0 ? CONFIG.codFee : 0;
      return { subtotal, mrp, savings: mrp - subtotal, discount, code, shipping, cod, total: afterDiscount + shipping + cod };
    },
  };

  const Orders = {
    all() { return read(ORDERS_KEY, []); },
    add(order) { const all = Orders.all(); all.unshift(order); write(ORDERS_KEY, all); },
    get(id) { return Orders.all().find((o) => o.id === id); },
  };

  /* ------------------------------------------------------------ icons */
  const ICON = {
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l1 13H5L6 7Z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    paw: '<svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><ellipse cx="7" cy="9" rx="2" ry="2.6"/><ellipse cx="12" cy="6.5" rx="2" ry="2.6"/><ellipse cx="17" cy="9" rx="2" ry="2.6"/><path d="M12 11.5c3 0 5.5 3.2 5.5 5.6 0 2-1.6 2.4-3 2-1-.3-1.7-.6-2.5-.6s-1.5.3-2.5.6c-1.4.4-3 0-3-2 0-2.4 2.5-5.6 5.5-5.6Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-3.5 3.8-5.5 7-5.5s6 2 7 5.5"/></svg>',
  };

  /* ------------------------------------------------------------ layout */
  const NAV = [
    ['shop.html', 'Shop all'],
    ['shop.html?stage=adult', 'Cats'],
    ['shop.html?stage=kitten', 'Kittens'],
    ['finder.html', 'Food finder'],
    ['about.html', 'Our story'],
    ['blog.html', 'Journal'],
  ];

  function renderHeader() {
    const el = $('#site-header');
    if (!el) return;
    const here = location.pathname.split('/').pop() + location.search;
    const links = NAV.map(([href, label]) =>
      `<a href="${href}" class="nav-link${here === href ? ' is-active' : ''}">${label}</a>`).join('');
    el.className = 'site-header' + (el.dataset.transparent !== undefined ? ' is-transparent' : '');
    el.innerHTML = `
      <div class="announce"><div class="announce-track">
        <span>Free delivery on orders above ${inr(CONFIG.freeShippingAbove)}</span><span>Use code <b>MEOW10</b> for 10% off your first order</span><span>Made in India · 70% real meat · No grains</span>
        <span>Free delivery on orders above ${inr(CONFIG.freeShippingAbove)}</span><span>Use code <b>MEOW10</b> for 10% off your first order</span><span>Made in India · 70% real meat · No grains</span>
      </div></div>
      <div class="header-bar container">
        <button class="icon-btn menu-toggle" aria-label="Open menu" aria-expanded="false">${ICON.menu}</button>
        <nav class="main-nav" aria-label="Main">${links}</nav>
        <a href="index.html" class="logo" aria-label="PURRSALA home"><span class="logo-mark"></span></a>
        <div class="header-actions">
          <form class="header-search search-box" action="shop.html" role="search">
            ${ICON.search}<input name="q" type="search" placeholder="Search food, treats…" aria-label="Search products" autocomplete="off" spellcheck="false">
            <div class="search-pop" hidden></div>
          </form>
          <a href="orders.html" class="icon-btn" aria-label="My orders">${ICON.user}</a>
          <button class="icon-btn cart-toggle" aria-label="Open cart" data-sound="happy">${ICON.bag}<span class="cart-count" hidden>0</span></button>
        </div>
      </div>
`;

    // Mobile menu lives on <body>, not inside the header: the scrolled header uses
    // backdrop-filter, which would otherwise trap a fixed-position menu inside it.
    const menu = document.createElement('div');
    menu.className = 'mobile-menu';
    menu.id = 'mobile-menu';
    menu.setAttribute('aria-hidden', 'true');
    const MENU_LINKS = [
      ['shop.html', 'Shop all', 'Every recipe in one place'],
      ['finder.html', 'Food finder', 'Find the right food in 1 minute'],
      ['about.html', 'Our story', 'Why we started PURRSALA'],
      ['blog.html', 'Journal', 'Cat-care tips & guides'],
      ['faq.html', 'FAQ', 'Delivery, returns & more'],
      ['contact.html', 'Contact', 'We reply within a day'],
    ];
    menu.innerHTML = `
      <div class="mm-inner">
        <form class="mm-search search-box" action="shop.html" role="search">
          ${ICON.search}<input name="q" type="search" placeholder="Search food, treats…" aria-label="Search products" autocomplete="off" spellcheck="false">
          <div class="search-pop" hidden></div>
        </form>
        <div class="mm-tiles">
          <a href="shop.html?stage=adult" class="mm-tile"><img src="assets/img/products/adult-starter-combo.png" alt=""><span>Cat food</span></a>
          <a href="shop.html?stage=kitten" class="mm-tile mm-tile--kitten"><img src="assets/img/products/kitten-starter-kit.png" alt=""><span>Kitten food</span></a>
        </div>
        <nav class="mm-links" aria-label="Mobile">
          ${MENU_LINKS.map(([href, label, sub], i) => `<a href="${href}" style="--i:${i}"><span class="mm-label">${label}<small>${sub}</small></span>${ICON.arrow}</a>`).join('')}
        </nav>
        <div class="mm-foot">
          <a href="orders.html" class="mm-mini">${ICON.user}My orders</a>
          <button class="btn btn--red mm-cart" type="button" data-sound="happy">${ICON.bag}View cart</button>
        </div>
        <p class="mm-note">Free delivery above ${inr(CONFIG.freeShippingAbove)} · Cash on delivery available</p>
      </div>`;
    document.body.appendChild(menu);

    const toggle = $('.menu-toggle', el);
    const setMenu = (open) => {
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      el.classList.toggle('menu-is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      toggle.innerHTML = open ? ICON.close : ICON.menu;
      document.documentElement.classList.toggle('menu-open', open);
    };
    toggle.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    $('.mm-cart', menu).addEventListener('click', () => { setMenu(false); openDrawer(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false); });
    window.addEventListener('resize', () => { if (innerWidth > 1280 && menu.classList.contains('is-open')) setMenu(false); });
    $('.cart-toggle', el).addEventListener('click', openDrawer);
    $$('.search-box').forEach(liveSearch);

    const onScroll = () => el.classList.toggle('is-scrolled', window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ------------------------------------------------------------ live search
     Suggestions under the search box (replaces the browser's own history popup). */
  const POPULAR = [['Chicken', 'chicken'], ['Rohu', 'rohu'], ['Kitten', 'kitten'], ['Treats', 'treats'], ['Combos', 'combo']];

  function searchProducts(q) {
    q = q.toLowerCase().trim();
    if (!q) return [];
    const words = q.split(/\s+/);
    return (window.PRODUCTS || []).map((p) => {
      const name = p.name.toLowerCase();
      const hay = [p.name, p.tagline, window.TYPE_LABELS[p.type], window.STAGE_LABELS[p.stage], p.type, p.stage, p.protein.join(' '), p.description].join(' ').toLowerCase();
      if (!words.every((w) => hay.includes(w))) return null;
      const score = words.reduce((s, w) => s + (name.includes(w) ? 3 : 1), 0) + (name.startsWith(q) ? 5 : 0);
      return { p, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).map((x) => x.p);
  }

  function mark(text, q) {
    const words = q.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const safe = esc(text);
    return words.length ? safe.replace(new RegExp(`(${words.join('|')})`, 'gi'), '<mark>$1</mark>') : safe;
  }

  const BESTSELLERS = ['crunchy-chicken-rohu', 'kitten-chicken-rohu', 'crunchy-prawn-bites', 'adult-starter-combo'];
  const SHOP_BY = [
    ['shop.html?stage=adult', 'Cat food', 'For adult cats, 1 year +', 'adult-starter-combo'],
    ['shop.html?stage=kitten', 'Kitten food', 'For kittens, 2–12 months', 'kitten-starter-kit'],
    ['shop.html?type=treats', 'Treats', 'Crunchy rewards', 'crunchy-prawn-bites'],
    ['shop.html?type=combo', 'Combos', 'Save about 15%', 'adult-starter-combo'],
  ];
  const chipsHTML = () => `<div class="sp-chips">${POPULAR.map(([l, v]) => `<a class="sp-chip" data-sitem href="shop.html?q=${encodeURIComponent(v)}">${ICON.search}${l}</a>`).join('')}</div>`;
  const rowHTML = (p, q) => `<a class="sp-row" data-sitem href="product.html?id=${p.id}">
      <span class="sp-thumb"><img src="${img(p)}" alt=""></span>
      <span class="sp-text"><b>${mark(p.name, q)}</b><small>${window.STAGE_LABELS[p.stage]} · ${window.TYPE_LABELS[p.type]}</small></span>
      <span class="sp-price">${inr(p.variants[0].price)}</span></a>`;
  const cardHTML = (p, q) => {
    const v = p.variants[0];
    return `<a class="sp-card" data-sitem href="product.html?id=${p.id}">
      <span class="sp-card-img">${p.badge ? `<i>${esc(p.badge)}</i>` : ''}<img src="${img(p)}" alt="" loading="lazy"></span>
      <small>${window.STAGE_LABELS[p.stage]} · ${window.TYPE_LABELS[p.type]}</small>
      <b>${mark(p.name, q)}</b>
      <span class="sp-card-price">${inr(v.price)}${v.mrp > v.price ? ` <s>${inr(v.mrp)}</s>` : ''}</span></a>`;
  };

  // backdrop that dims the page behind the desktop search panel
  let backdrop;
  function setBackdrop(on) {
    if (!backdrop) { backdrop = document.createElement('div'); backdrop.className = 'search-backdrop'; document.body.appendChild(backdrop); }
    backdrop.classList.toggle('is-on', on);
  }

  // full: desktop header panel (full width, opens on focus)
  // compact: mobile menu list (opens only once the shopper starts typing)
  function liveSearch(form) {
    const full = form.classList.contains('header-search');
    const input = $('input', form), pop = $('.search-pop', form);
    let active = -1;
    // keyboard order: results first, then the side column
    const items = () => (full ? [...$$('.sp-main [data-sitem]', pop), ...$$('.sp-side [data-sitem]', pop)] : $$('[data-sitem]', pop));

    function drawFull(q) {
      const found = q ? searchProducts(q) : [];
      const right = !q
        ? `<div class="sp-head"><p class="sp-label">Bestsellers</p><a class="sp-link" href="shop.html">Shop all ${ICON.arrow}</a></div>
           <div class="sp-grid">${BESTSELLERS.map((id) => cardHTML(product(id), '')).join('')}</div>`
        : found.length
          ? `<div class="sp-head"><p class="sp-label">${found.length} product${found.length === 1 ? '' : 's'} for “${esc(q)}”</p></div>
             <div class="sp-grid">${found.slice(0, 8).map((p) => cardHTML(p, q)).join('')}</div>
             <a class="btn btn--plum sp-all-btn" data-sitem href="shop.html?q=${encodeURIComponent(q)}">See all results ${ICON.arrow}</a>`
          : `<div class="sp-empty sp-empty--big"><b>No matches for “${esc(q)}”</b><span>Try chicken, fish, kitten or treats. Or have a look at our bestsellers:</span></div>
             <div class="sp-grid">${BESTSELLERS.map((id) => cardHTML(product(id), '')).join('')}</div>`;
      pop.innerHTML = `<div class="container sp-layout">
          <aside class="sp-side">
            <p class="sp-label">Popular searches</p>${chipsHTML()}
            <p class="sp-label">Shop by</p>
            ${SHOP_BY.map(([href, t, sub, pid]) => `<a class="sp-row sp-row--cat" data-sitem href="${href}"><span class="sp-thumb"><img src="${img(product(pid))}" alt=""></span><span class="sp-text"><b>${t}</b><small>${sub}</small></span>${ICON.arrow}</a>`).join('')}
          </aside>
          <div class="sp-main">${right}</div>
        </div>`;
    }

    function drawCompact(q) {
      const found = searchProducts(q);
      pop.innerHTML = found.length
        ? `<p class="sp-label">${found.length} product${found.length === 1 ? '' : 's'}</p>
           ${found.slice(0, 5).map((p) => rowHTML(p, q)).join('')}
           <a class="sp-all" data-sitem href="shop.html?q=${encodeURIComponent(q)}">See all results for “${esc(q)}” ${ICON.arrow}</a>`
        : `<div class="sp-empty"><b>No matches for “${esc(q)}”</b><span>Try chicken, fish, kitten or treats.</span></div>${chipsHTML()}`;
    }

    function draw() {
      const q = input.value.trim();
      active = -1;
      if (!full && !q) return close(); // phone: nothing until they type
      full ? drawFull(q) : drawCompact(q);
      pop.hidden = false;
      form.classList.add('is-open');
      if (full) setBackdrop(true);
    }
    function close() {
      pop.hidden = true; form.classList.remove('is-open'); active = -1;
      if (full) setBackdrop(false);
    }
    function move(d) {
      const list = items();
      if (!list.length) return;
      active = (active + d + list.length) % list.length;
      list.forEach((a, i) => a.classList.toggle('is-active', i === active));
      list[active].scrollIntoView({ block: 'nearest' });
    }

    if (full) {
      input.addEventListener('focus', draw);
      input.addEventListener('click', () => { if (pop.hidden) draw(); });
    }
    input.addEventListener('input', draw);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (pop.hidden) draw(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); e.stopPropagation(); close(); if (full) input.blur(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0) items()[active].click();
        else if (input.value.trim()) location.href = 'shop.html?q=' + encodeURIComponent(input.value.trim());
      }
    });
    form.addEventListener('submit', (e) => { if (!input.value.trim()) e.preventDefault(); });
    document.addEventListener('pointerdown', (e) => { if (!form.contains(e.target)) close(); });
    window.addEventListener('resize', () => { if (full && !pop.hidden && innerWidth <= 1280) close(); });
  }

  function renderFooter() {
    const el = $('#site-footer');
    if (!el) return;
    el.className = 'site-footer';
    el.innerHTML = `
      <div class="container footer-top">
        <div class="footer-brand">
          <span class="logo-mark logo-mark--light"></span>
          <p>Crunchy, protein-packed cat food made in India for the little tigers who rule our homes.</p>
          <form class="newsletter" novalidate>
            <label for="nl-email">Get cat-care tips & early offers</label>
            <div class="newsletter-row">
              <input id="nl-email" type="email" placeholder="your@email.com" required>
              <button class="btn btn--red btn--sm">Join</button>
            </div>
            <p class="form-msg" aria-live="polite"></p>
          </form>
        </div>
        <div class="footer-cols">
          <div><h4>Shop</h4><a href="shop.html?stage=adult">Cat food</a><a href="shop.html?stage=kitten">Kitten food</a><a href="shop.html?type=treats">Treats</a><a href="shop.html?type=combo">Combos</a><a href="finder.html">Food finder</a></div>
          <div><h4>Purrsala</h4><a href="about.html">Our story</a><a href="blog.html">Journal</a><a href="faq.html">FAQ</a><a href="contact.html">Contact us</a></div>
          <div><h4>Help</h4><a href="orders.html">My orders</a><a href="policies.html#shipping">Shipping</a><a href="policies.html#returns">Returns & refunds</a><a href="policies.html#privacy">Privacy</a><a href="policies.html#terms">Terms</a></div>
        </div>
      </div>
      <div class="footer-giant" aria-hidden="true">CRAVE THE CRUNCH</div>
      <div class="container footer-bottom">
        <span>© ${new Date().getFullYear()} ${CONFIG.company}. All rights reserved.</span>
        <span>UPI · Cards · Net banking · Cash on delivery</span>
      </div>`;
    const form = $('.newsletter', el);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('input', form), msg = $('.form-msg', form);
      if (!/^\S+@\S+\.\S+$/.test(input.value)) { msg.textContent = 'Please enter a valid email.'; return; }
      msg.textContent = 'You’re in! Watch your inbox for a welcome treat.';
      input.value = '';
    });
  }

  /* ------------------------------------------------------------ cart drawer */
  function renderDrawer() {
    const d = document.createElement('div');
    d.className = 'drawer';
    d.hidden = true;
    d.innerHTML = `
      <div class="drawer-overlay" data-close></div>
      <aside class="drawer-panel" role="dialog" aria-modal="true" aria-label="Your cart">
        <div class="drawer-head"><h3>Your cart</h3><button class="icon-btn" data-close aria-label="Close cart">${ICON.close}</button></div>
        <div class="drawer-ship"></div>
        <div class="drawer-body"></div>
        <div class="drawer-foot"></div>
      </aside>`;
    document.body.appendChild(d);
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { if (!d.hidden) Sound.play('sad'); closeDrawer(); }
      const q = e.target.closest('[data-qty]');
      if (q) { const [id, v, n] = q.dataset.qty.split('|'); Cart.setQty(id, +v, +n); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !d.hidden) { Sound.play('sad'); closeDrawer(); } });
  }

  function lineHTML(l) {
    return `
      <div class="line">
        <a href="product.html?id=${l.id}" class="line-img"><img src="${img(l.product)}" alt=""></a>
        <div class="line-info">
          <a href="product.html?id=${l.id}" class="line-name">${esc(l.product.name)}</a>
          <span class="line-variant">${esc(l.variant.label)}</span>
          <div class="qty qty--sm">
            <button data-qty="${l.id}|${l.v}|${l.qty - 1}" aria-label="Decrease">−</button>
            <span>${l.qty}</span>
            <button data-qty="${l.id}|${l.v}|${l.qty + 1}" aria-label="Increase">+</button>
          </div>
        </div>
        <div class="line-price">${inr(l.total)}<button class="link-btn" data-qty="${l.id}|${l.v}|0">Remove</button></div>
      </div>`;
  }

  function shipBar(t) {
    if (t.subtotal === 0) return '';
    const left = CONFIG.freeShippingAbove - (t.subtotal - t.discount);
    const pct = Math.min(100, ((t.subtotal - t.discount) / CONFIG.freeShippingAbove) * 100);
    return `<p>${left > 0 ? `You’re <b>${inr(left)}</b> away from free delivery` : '🎉 You’ve unlocked <b>free delivery</b>'}</p>
      <div class="ship-bar"><span style="width:${pct}%"></span></div>`;
  }

  function updateDrawer() {
    const d = $('.drawer');
    if (!d) return;
    const lines = Cart.lines(), t = Cart.totals();
    $('.drawer-ship', d).innerHTML = shipBar(t);
    $('.drawer-body', d).innerHTML = lines.length ? lines.map(lineHTML).join('') :
      `<div class="empty"><div class="empty-icon">${ICON.paw}</div><p>Your cart is empty.</p><a href="shop.html" class="btn btn--plum" data-sound="happy">Start shopping</a></div>`;
    $('.drawer-foot', d).innerHTML = lines.length ? `
      <div class="sum-row"><span>Subtotal</span><b>${inr(t.subtotal)}</b></div>
      ${t.discount ? `<div class="sum-row sum-row--save"><span>Coupon ${t.code}</span><b>−${inr(t.discount)}</b></div>` : ''}
      <div class="sum-row"><span>Delivery</span><b>${t.shipping ? inr(t.shipping) : 'Free'}</b></div>
      <div class="drawer-btns"><a href="cart.html" class="btn btn--outline" data-sound="happy">View cart</a><a href="checkout.html" class="btn btn--red" data-sound="happy">Checkout · ${inr(t.total)}</a></div>` : '';
  }

  function openDrawer() {
    const d = $('.drawer');
    updateDrawer();
    d.hidden = false;
    requestAnimationFrame(() => d.classList.add('is-open'));
    document.documentElement.classList.add('no-scroll');
  }
  function closeDrawer() {
    const d = $('.drawer');
    if (!d || d.hidden) return;
    d.classList.remove('is-open');
    document.documentElement.classList.remove('no-scroll');
    setTimeout(() => { d.hidden = true; }, 350);
  }

  function updateCount() {
    const n = Cart.count();
    $$('.cart-count').forEach((c) => {
      c.textContent = n;
      c.hidden = n === 0;
      c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    });
  }

  /* ------------------------------------------------------------ toast */
  function toast(html) {
    let wrap = $('.toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; wrap.setAttribute('aria-live', 'polite'); document.body.appendChild(wrap); }
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = html;
    wrap.appendChild(t);
    requestAnimationFrame(() => t.classList.add('is-in'));
    setTimeout(() => { t.classList.remove('is-in'); setTimeout(() => t.remove(), 400); }, 2800);
  }

  function addToCart(id, v = 0, qty = 1, open = true) {
    const p = product(id);
    if (!p) return;
    Cart.add(id, v, qty);
    toast(`<img src="${img(p)}" alt=""><div><b>Added to cart</b><span>${esc(p.name)} · ${esc(p.variants[v].label)}</span></div>`);
    if (open) setTimeout(openDrawer, 250);
  }

  /* ------------------------------------------------------------ product card */
  function card(p) {
    const v = p.variants[0];
    const off = v.mrp && v.mrp > v.price ? Math.round((1 - v.price / v.mrp) * 100) : 0;
    return `
      <article class="card" data-reveal>
        <a href="product.html?id=${p.id}" class="card-media">
          ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
          <img src="${img(p)}" alt="${esc(p.name)}" loading="lazy">
        </a>
        <div class="card-body">
          <span class="card-meta">${STAGE_LABELS[p.stage]} · ${TYPE_LABELS[p.type]}</span>
          <h3 class="card-title"><a href="product.html?id=${p.id}">${esc(p.name)}</a></h3>
          <div class="price">
            <b>${inr(v.price)}</b>${off ? `<s>${inr(v.mrp)}</s><span class="off">${off}% off</span>` : ''}
            <span class="price-unit">${esc(v.label)}</span>
          </div>
          <button class="btn btn--red btn--block" data-add="${p.id}">Add to cart</button>
        </div>
      </article>`;
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (b) { e.preventDefault(); addToCart(b.dataset.add, +(b.dataset.variant || 0), 1); }
  });

  /* ------------------------------------------------------------ animations */
  function splitHeadings(root = document) {
    $$('[data-split]', root).forEach((h) => {
      if (h.dataset.splitDone) return;
      h.dataset.splitDone = '1';
      const lines = h.innerHTML.split(/<br\s*\/?>/i);
      h.innerHTML = lines.map((line, i) =>
        `<span class="split-line"><span style="transition-delay:${i * 90}ms">${line.trim()}</span></span>`).join('');
      h.setAttribute('data-reveal', '');
    });
  }

  let observer;
  function reveal(root = document) {
    splitHeadings(root);
    const els = $$('[data-reveal]:not(.is-in)', root);
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
    observer = observer || new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); observer.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => observer.observe(e));
  }

  /* parallax: [data-parallax="0.2"] moves at 20% of scroll speed */
  function parallax() {
    const els = $$('[data-parallax]');
    if (!els.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let ticking = false;
    const run = () => {
      els.forEach((el) => {
        const r = el.parentElement.getBoundingClientRect();
        const speed = parseFloat(el.dataset.parallax);
        const offset = (r.top + r.height / 2 - innerHeight / 2) * speed;
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    run();
  }

  /* ------------------------------------------------------------ boot */
  function boot() {
    renderHeader();
    renderFooter();
    renderDrawer();
    updateCount();
    document.addEventListener('cart:change', () => { updateCount(); updateDrawer(); });
    window.addEventListener('storage', (e) => { if (e.key === CART_KEY) document.dispatchEvent(new CustomEvent('cart:change')); });
    reveal();
    parallax();
    document.body.classList.add('is-ready');
  }

  window.Store = { CONFIG, Cart, Orders, Sound, goAfterSound, inr, esc, product, img, card, addToCart, openDrawer, toast, reveal, searchProducts, ICON, $, $$ };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
