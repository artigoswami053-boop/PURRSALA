/* Page-specific code. Each page sets <body data-page="...">. */
(function () {
  'use strict';
  const { $, $$, inr, esc, product, img, card, Cart, Orders, CONFIG, ICON, reveal, addToCart, Sound, goAfterSound } = window.Store;
  const params = new URLSearchParams(location.search);
  const page = document.body.dataset.page;

  const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17 19 7"/></svg>';

  /* ============================================================ HOME */
  function home() {
    // featured products
    const featured = ['crunchy-chicken-rohu', 'kitten-chicken-rohu', 'crunchy-prawn-bites', 'chicken-gravy'];
    $('#featured').innerHTML = featured.map((id) => card(product(id))).join('');

    // journal teaser
    const posts = $('#home-posts');
    if (posts) posts.innerHTML = window.POSTS.map(postCard).join('');
    reveal();
    $$('[data-carousel]').forEach(carousel);
    stackCards();

    // hero scroll animation (title fades up, packs rise, hills drift)
    const hero = $('.hero'), title = $('.hero-title'), packs = $('.hero-packs'), hills = $('.hero-hills'), cue = $('.scroll-cue'), birds = $('.hero-birds');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ticking = false;
    const run = () => {
      const r = hero.getBoundingClientRect();
      const total = hero.offsetHeight - innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / total));
      const enter = Math.min(1, p / 0.55);
      if (!reduce) {
        title.style.transform = `translate3d(0, ${-enter * 120}px, 0) scale(${1 - enter * 0.12})`;
        title.style.opacity = String(1 - enter * 0.85);
        packs.style.transform = `translate3d(-50%, ${(1 - enter) * 26}%, 0) scale(${0.86 + enter * 0.14})`;
        hills.style.transform = `translate3d(0, ${enter * 40}px, 0)`;
        if (birds) birds.style.transform = `translate3d(0, ${-enter * 90}px, 0)`;
      }
      hero.classList.toggle('show-hotspots', enter > 0.85 || reduce);
      cue.style.opacity = p > 0.05 ? '0' : '1';
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    addEventListener('resize', run);
    run();
  }

  /* ============================================================ SHOP */
  function shop() {
    const state = {
      stage: params.get('stage') || 'all',
      type: params.get('type') || 'all',
      q: params.get('q') || '',
      sort: params.get('sort') || 'featured',
    };
    const stageChips = [['all', 'All'], ['adult', 'Adult cats'], ['kitten', 'Kittens']];
    const typeChips = [['all', 'All food'], ['dry', 'Dry food'], ['wet', 'Wet food'], ['treats', 'Treats'], ['combo', 'Combos']];

    const title = state.stage === 'kitten' ? 'Kitten food' : state.stage === 'adult' ? 'Cat food' : state.type !== 'all' ? TYPE_LABELS[state.type] : 'Shop all';
    $('#shop-title').innerHTML = title;
    document.title = `${title} | PURRSALA`;

    function chips(list, key) {
      return list.map(([v, l]) => `<button class="chip${state[key] === v ? ' is-on' : ''}" data-${key}="${v}">${l}</button>`).join('');
    }
    function draw() {
      $('#chips').innerHTML = chips(stageChips, 'stage') + '<span class="chip-sep"></span>' + chips(typeChips, 'type');
      const q = state.q.toLowerCase().trim();
      // same word-by-word matching (and ranking) as the header search suggestions
      const pool = q ? window.Store.searchProducts(q) : window.PRODUCTS;
      let list = pool.filter((p) =>
        (state.stage === 'all' || p.stage === state.stage) &&
        (state.type === 'all' || p.type === state.type));
      const price = (p) => p.variants[0].price;
      if (state.sort === 'low') list.sort((a, b) => price(a) - price(b));
      if (state.sort === 'high') list.sort((a, b) => price(b) - price(a));
      if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
      $('#result-count').textContent = `${list.length} product${list.length === 1 ? '' : 's'}${q ? ` for “${state.q}”` : ''}`;
      $('#products').innerHTML = list.length ? list.map(card).join('') :
        `<div class="no-results" style="grid-column:1/-1"><h3>No products found</h3><p class="lead" style="margin:12px auto 24px">Try a different search or filter.</p><a class="btn btn--plum" href="shop.html">See all products</a></div>`;
      reveal();
      const u = new URLSearchParams();
      Object.entries(state).forEach(([k, v]) => { if (v && v !== 'all' && !(k === 'sort' && v === 'featured')) u.set(k, v); });
      history.replaceState(null, '', 'shop.html' + (u.toString() ? '?' + u : ''));
    }
    $('#chips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      if (b.dataset.stage) state.stage = b.dataset.stage;
      if (b.dataset.type) state.type = b.dataset.type;
      draw();
    });
    const search = $('#shop-search'), sort = $('#shop-sort');
    search.value = state.q;
    sort.value = state.sort;
    search.addEventListener('input', () => { state.q = search.value; draw(); });
    sort.addEventListener('change', () => { state.sort = sort.value; draw(); });
    draw();
  }

  /* ============================================================ PRODUCT */
  function productPage() {
    const p = product(params.get('id'));
    const root = $('#pdp');
    if (!p) {
      root.innerHTML = `<div class="no-results" style="grid-column:1/-1"><h1>Product not found</h1><p class="lead" style="margin:16px auto 28px">It may have moved or sold out.</p><a class="btn btn--red" href="shop.html">Back to shop</a></div>`;
      return;
    }
    document.title = `${p.name} | PURRSALA`;
    let v = 0, qty = 1;
    const stageLink = `shop.html?stage=${p.stage}`;
    $('#crumb').innerHTML = `<a href="index.html">Home</a> / <a href="${stageLink}">${p.stage === 'kitten' ? 'Kitten food' : 'Cat food'}</a> / ${esc(p.name)}`;

    root.innerHTML = `
      <div class="pdp-gallery" data-reveal><img src="${img(p)}" alt="${esc(p.name)}"></div>
      <div class="pdp-info" data-reveal>
        <span class="eyebrow">${STAGE_LABELS[p.stage]} · ${TYPE_LABELS[p.type]}</span>
        <h1>${esc(p.name)}</h1>
        <p class="pdp-tag">${esc(p.tagline)}</p>
        <div class="price" id="pdp-price"></div>
        <p class="tax-note">Inclusive of all taxes</p>
        <span class="opt-label">Choose size</span>
        <div class="variants">${p.variants.map((x, i) => `<button class="variant${i === 0 ? ' is-on' : ''}" data-v="${i}">${esc(x.label)}<small>${inr(x.price)}</small></button>`).join('')}</div>
        <span class="opt-label">Quantity</span>
        <div class="buy-row">
          <div class="qty"><button data-step="-1" aria-label="Decrease">−</button><span id="qty">1</span><button data-step="1" aria-label="Increase">+</button></div>
          <button class="btn btn--red" id="add">Add to cart</button>
        </div>
        <button class="btn btn--outline btn--block" id="buy">Buy it now</button>
        <ul class="highlights">${p.highlights.map((h) => `<li>${check}${esc(h)}</li>`).join('')}</ul>
        <form class="pin-check" id="pin"><input class="input" inputmode="numeric" maxlength="6" placeholder="Enter PIN code" aria-label="PIN code"><button class="btn btn--plum btn--sm">Check</button></form>
        <p class="pin-msg" id="pin-msg"></p>
        <div class="tabs">
          <div class="tab-btns" role="tablist">
            <button class="tab-btn is-on" data-tab="desc">About</button>
            <button class="tab-btn" data-tab="ing">Ingredients</button>
            <button class="tab-btn" data-tab="nut">Nutrition</button>
            <button class="tab-btn" data-tab="feed">Feeding guide</button>
          </div>
          <div class="tab-panel" id="tab-panel"></div>
        </div>
      </div>`;

    const tabs = {
      desc: `<p>${esc(p.description)}</p>`,
      ing: `<p>${esc(p.ingredients)}</p>`,
      nut: `<table class="table"><tbody>${Object.entries(p.analysis).map(([k, val]) => `<tr><th>${esc(k)}</th><td>${esc(val)}</td></tr>`).join('')}</tbody></table>`,
      feed: `<table class="table"><thead><tr><th>${p.stage === 'kitten' && p.type !== 'combo' ? 'Age' : p.type === 'combo' ? 'Switching' : 'Cat weight'}</th><th>Per day</th></tr></thead><tbody>${p.feeding.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
        <p class="note-box" style="margin-top:16px">Always keep fresh water available. When switching foods, mix the new food in slowly over 7–10 days.</p>`,
    };
    const setTab = (k) => { $('#tab-panel').innerHTML = tabs[k]; $$('.tab-btn').forEach((b) => b.classList.toggle('is-on', b.dataset.tab === k)); };
    setTab('desc');

    const drawPrice = () => {
      const x = p.variants[v];
      const off = x.mrp && x.mrp > x.price ? Math.round((1 - x.price / x.mrp) * 100) : 0;
      $('#pdp-price').innerHTML = `<b>${inr(x.price * qty)}</b>${off ? `<s>${inr(x.mrp * qty)}</s><span class="off">${off}% off</span>` : ''}`;
      $('#qty').textContent = qty;
    };
    drawPrice();

    root.addEventListener('click', (e) => {
      const vb = e.target.closest('.variant');
      if (vb) { v = +vb.dataset.v; $$('.variant').forEach((b) => b.classList.toggle('is-on', b === vb)); drawPrice(); }
      const st = e.target.closest('[data-step]');
      if (st) {
        const next = Math.min(20, Math.max(1, qty + +st.dataset.step));
        if (next !== qty) Sound.play(next > qty ? 'happy' : 'sad');
        qty = next; drawPrice();
      }
      const tb = e.target.closest('.tab-btn');
      if (tb) setTab(tb.dataset.tab);
    });
    $('#add').addEventListener('click', () => addToCart(p.id, v, qty));
    $('#buy').addEventListener('click', () => { Cart.add(p.id, v, qty); Sound.on() ? goAfterSound('checkout.html') : (location.href = 'checkout.html'); });
    $('#pin').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = $('#pin input').value.trim(), msg = $('#pin-msg');
      if (!/^[1-9]\d{5}$/.test(val)) { msg.innerHTML = '<span class="text-red">Please enter a valid 6-digit PIN code.</span>'; return; }
      const d = new Date(); d.setDate(d.getDate() + (/^(11|40|56|60|70)/.test(val) ? 2 : 4));
      msg.innerHTML = `✓ Delivery to <b>${val}</b> by <b>${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</b>. Cash on delivery available.`;
    });

    // hover zoom on gallery
    const g = $('.pdp-gallery'), gi = $('img', g);
    g.addEventListener('mousemove', (e) => {
      const r = g.getBoundingClientRect();
      gi.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    });
    g.addEventListener('mouseenter', () => g.classList.add('is-zoom'));
    g.addEventListener('mouseleave', () => g.classList.remove('is-zoom'));

    // related
    const related = window.PRODUCTS.filter((x) => x.id !== p.id && (x.stage === p.stage || x.type === p.type)).slice(0, 4);
    $('#related').innerHTML = related.map(card).join('');
    reveal();
  }

  /* ============================================================ CART */
  function summaryHTML(t, withCoupon) {
    return `
      <div class="sum-row"><span>Items (MRP)</span><span>${inr(t.mrp)}</span></div>
      ${t.savings ? `<div class="sum-row sum-row--save"><span>Product discount</span><span>−${inr(t.savings)}</span></div>` : ''}
      ${t.discount ? `<div class="sum-row sum-row--save"><span>Coupon ${t.code} ${withCoupon ? '<button class="link-btn" id="rm-coupon">remove</button>' : ''}</span><span>−${inr(t.discount)}</span></div>` : ''}
      <div class="sum-row"><span>Delivery</span><span>${t.shipping ? inr(t.shipping) : 'Free'}</span></div>
      ${t.cod ? `<div class="sum-row"><span>Cash on delivery fee</span><span>${inr(t.cod)}</span></div>` : ''}
      <div class="sum-row sum-row--total"><b>Total</b><b>${inr(t.total)}</b></div>`;
  }

  function cartPage() {
    const draw = () => {
      const lines = Cart.lines(), t = Cart.totals();
      if (!lines.length) {
        $('#cart').innerHTML = `<div class="panel empty" style="grid-column:1/-1"><div class="empty-icon">${ICON.paw}</div><h2>Your cart is empty</h2><p class="lead">Let’s find something crunchy.</p><a class="btn btn--red" href="shop.html" data-sound="happy">Shop now ${ICON.arrow}</a></div>`;
        return;
      }
      $('#cart').innerHTML = `
        <div class="panel">
          <h3 style="margin-bottom:8px">${Cart.count()} item${Cart.count() === 1 ? '' : 's'}</h3>
          ${lines.map((l) => `
            <div class="line">
              <a href="product.html?id=${l.id}" class="line-img"><img src="${img(l.product)}" alt=""></a>
              <div class="line-info">
                <a href="product.html?id=${l.id}" class="line-name">${esc(l.product.name)}</a>
                <span class="line-variant">${esc(l.variant.label)} · ${inr(l.variant.price)} each</span>
                <div class="qty qty--sm"><button data-qty="${l.id}|${l.v}|${l.qty - 1}" aria-label="Decrease">−</button><span>${l.qty}</span><button data-qty="${l.id}|${l.v}|${l.qty + 1}" aria-label="Increase">+</button></div>
              </div>
              <div class="line-price">${inr(l.total)}<button class="link-btn" data-qty="${l.id}|${l.v}|0">Remove</button></div>
            </div>`).join('')}
          <a href="shop.html" class="link-btn" style="display:inline-block;margin-top:18px" data-sound="sad">← Continue shopping</a>
        </div>
        <aside class="panel summary">
          <h3>Order summary</h3>
          ${summaryHTML(t, true)}
          ${t.code ? '' : `<form class="coupon" id="coupon"><input class="input" placeholder="Coupon code" aria-label="Coupon code"><button class="btn btn--plum btn--sm">Apply</button></form><p class="coupon-msg" id="coupon-msg">Try <b>MEOW10</b> or <b>PURR100</b></p>`}
          <a href="checkout.html" class="btn btn--red btn--block" style="margin-top:12px" data-sound="happy">Proceed to checkout ${ICON.arrow}</a>
          <div class="trust"><span>${check}Free delivery above ${inr(CONFIG.freeShippingAbove)}</span><span>${check}Easy 7-day returns on unopened packs</span><span>${check}Secure payments · COD available</span></div>
        </aside>`;
      const f = $('#coupon');
      if (f) f.addEventListener('submit', (e) => {
        e.preventDefault();
        const r = Cart.applyCoupon($('input', f).value);
        if (!r.ok) { const m = $('#coupon-msg'); m.className = 'coupon-msg err'; m.textContent = r.msg; }
      });
      const rm = $('#rm-coupon');
      if (rm) rm.addEventListener('click', () => Cart.removeCoupon());
    };
    $('#cart').addEventListener('click', (e) => {
      const q = e.target.closest('[data-qty]');
      if (q) { const [id, v, n] = q.dataset.qty.split('|'); Cart.setQty(id, +v, +n); }
    });
    document.addEventListener('cart:change', draw);
    draw();
  }

  /* ============================================================ CHECKOUT */
  const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

  function checkout() {
    if (!Cart.count()) {
      $('#checkout').innerHTML = `<div class="panel empty" style="grid-column:1/-1"><div class="empty-icon">${ICON.paw}</div><h2>Nothing to check out</h2><a class="btn btn--red" href="shop.html">Shop now</a></div>`;
      return;
    }
    $('#state').innerHTML = '<option value="">Select state</option>' + STATES.map((s) => `<option>${s}</option>`).join('');
    const pay = () => ($('input[name=pay]:checked') || {}).value;
    const drawSummary = () => {
      const t = Cart.totals(pay());
      $('#co-summary').innerHTML = `<h3>Your order</h3>
        ${Cart.lines().map((l) => `<div class="mini-line"><div class="line-img"><img src="${img(l.product)}" alt=""><b>${l.qty}</b></div><div><b>${esc(l.product.name)}</b><br><small>${esc(l.variant.label)}</small></div><span>${inr(l.total)}</span></div>`).join('')}
        <div style="border-top:1px solid var(--line);margin-top:10px;padding-top:10px">${summaryHTML(t, false)}</div>
        <a href="cart.html" class="link-btn" data-sound="sad">Edit cart or coupon</a>`;
      $('#place').textContent = `Place order · ${inr(t.total)}`;
    };
    $$('input[name=pay]').forEach((r) => r.addEventListener('change', () => {
      $('#card-fields').hidden = pay() !== 'card';
      $('#upi-fields').hidden = pay() !== 'upi';
      drawSummary();
    }));
    drawSummary();

    const rules = {
      name: (v) => v.trim().length >= 2 || 'Please enter your full name.',
      phone: (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10)) || 'Enter a valid 10-digit mobile number.',
      email: (v) => /^\S+@\S+\.\S+$/.test(v) || 'Enter a valid email address.',
      address: (v) => v.trim().length >= 8 || 'Please enter your full address.',
      city: (v) => v.trim().length >= 2 || 'Please enter your city.',
      state: (v) => !!v || 'Please select your state.',
      pin: (v) => /^[1-9]\d{5}$/.test(v.trim()) || 'Enter a valid 6-digit PIN code.',
      upi: (v) => pay() !== 'upi' || /^[\w.-]+@[\w]+$/.test(v.trim()) || 'Enter a valid UPI ID (e.g. name@okbank).',
      card: (v) => pay() !== 'card' || v.replace(/\s/g, '').length >= 12 || 'Enter a card number (demo: any 16 digits).',
    };
    const form = $('#co-form');
    form.addEventListener('input', (e) => {
      const field = e.target.closest('.field');
      if (field && field.classList.contains('has-error')) { field.classList.remove('has-error'); $('.err-text', field).textContent = ''; }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let first = null;
      Object.entries(rules).forEach(([name, rule]) => {
        const input = form.elements[name];
        if (!input) return;
        const res = rule(input.value);
        const field = input.closest('.field');
        field.classList.toggle('has-error', res !== true);
        $('.err-text', field).textContent = res === true ? '' : res;
        if (res !== true && !first) first = input;
      });
      if (first) { first.focus(); return; }
      const btn = $('#place');
      Sound.play('happy');
      btn.disabled = true;
      btn.textContent = 'Placing your order…';
      const t = Cart.totals(pay());
      const f = form.elements;
      const order = {
        id: 'PS' + Date.now().toString().slice(-8),
        date: new Date().toISOString(),
        items: Cart.lines().map((l) => ({ id: l.id, name: l.product.name, variant: l.variant.label, qty: l.qty, total: l.total })),
        totals: t,
        payment: pay(),
        customer: { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim() },
        address: { line: f.address.value.trim(), city: f.city.value.trim(), state: f.state.value, pin: f.pin.value.trim() },
      };
      setTimeout(() => {
        Orders.add(order);
        Cart.clear();
        location.href = 'order-success.html?id=' + order.id;
      }, 900);
    });
  }

  /* ============================================================ ORDERS */
  const PAY_LABEL = { upi: 'UPI', card: 'Card', cod: 'Cash on delivery' };
  function orderCard(o) {
    const eta = new Date(o.date); eta.setDate(eta.getDate() + 4);
    return `<div class="panel order-card" data-reveal>
      <div class="order-head"><div><b>Order #${o.id}</b><br><small>${new Date(o.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small></div><span class="status">Confirmed</span></div>
      ${o.items.map((i) => { const p = product(i.id); return `<div class="mini-line"><div class="line-img">${p ? `<img src="${img(p)}" alt="">` : ''}<b>${i.qty}</b></div><div><b>${esc(i.name)}</b><br><small>${esc(i.variant)}</small></div><span>${inr(i.total)}</span></div>`; }).join('')}
      <div class="sum-row sum-row--total"><span>Paid via ${PAY_LABEL[o.payment] || o.payment}</span><b>${inr(o.totals.total)}</b></div>
      <p style="font-size:14px;color:var(--muted);margin:10px 0 0">Delivering to ${esc(o.customer.name)}, ${esc(o.address.line)}, ${esc(o.address.city)}, ${esc(o.address.state)} ${esc(o.address.pin)} · Expected by <b>${eta.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</b></p>
    </div>`;
  }
  function success() {
    const o = Orders.get(params.get('id'));
    if (!o) { $('#success-order').innerHTML = '<p class="lead">We couldn’t find this order. <a class="text-red" href="orders.html">See all orders</a></p>'; return; }
    $('#success-id').textContent = '#' + o.id;
    $('#success-name').textContent = o.customer.name.split(' ')[0];
    $('#success-order').innerHTML = orderCard(o);
    reveal();
  }
  function orders() {
    const all = Orders.all();
    $('#orders').innerHTML = all.length ? all.map(orderCard).join('') :
      `<div class="panel empty"><div class="empty-icon">${ICON.paw}</div><h2>No orders yet</h2><p class="lead">Orders you place on this device will show up here.</p><a class="btn btn--red" href="shop.html">Start shopping</a></div>`;
    reveal();
  }

  /* ============================================================ FINDER */
  function finder() {
    const answers = { name: '', stage: '', weight: 4, life: '', taste: '', format: '' };
    const steps = [
      { key: 'name', title: 'What’s your cat’s name?', input: true },
      { key: 'stage', title: 'How old is {name}?', opts: [['kitten', '🐱', 'Kitten', '2–12 months'], ['adult', '🐈', 'Adult', '1–7 years'], ['senior', '🐾', 'Senior', '7+ years']] },
      { key: 'weight', title: 'How much does {name} weigh?', range: true },
      { key: 'life', title: 'What’s {name}’s lifestyle?', opts: [['indoor', '🛋️', 'Sofa royalty', 'Mostly indoors'], ['mixed', '🪟', 'Balcony explorer', 'A bit of both'], ['active', '🏃', 'Rooftop athlete', 'Very active / outdoors']] },
      { key: 'taste', title: 'What does {name} love most?', opts: [['chicken', '🍗', 'Chicken', ''], ['fish', '🐟', 'Fish', ''], ['both', '😋', 'Eats everything', '']] },
      { key: 'format', title: 'What would you like to feed?', opts: [['dry', '🥣', 'Dry food', 'Crunchy kibble'], ['wet', '🥫', 'Wet food', 'Extra hydration'], ['mix', '✨', 'A mix of both', 'Best of both'], ['treats', '🎁', 'Just treats', 'Rewards & play']] },
    ];
    let i = 0;
    const box = $('#finder');
    const name = () => esc(answers.name || 'your cat');

    function draw() {
      $('#progress').style.width = `${(i / steps.length) * 100}%`;
      const s = steps[i];
      let body = '';
      if (s.input) body = `<input class="input" id="f-name" style="max-width:420px;width:100%;font-size:20px;text-align:center" placeholder="e.g. Biscuit" value="${esc(answers.name)}" maxlength="24">`;
      else if (s.range) body = `<div class="range-wrap"><div class="range-val"><span id="w">${answers.weight}</span> kg</div><input type="range" id="f-weight" min="0.5" max="9" step="0.5" value="${answers.weight}"><p style="color:var(--muted);margin:8px 0 0">Not sure? Most adult cats weigh 3–5 kg.</p></div>`;
      else body = `<div class="q-opts">${s.opts.map(([v, e, l, d]) => `<button class="q-opt${answers[s.key] === v ? ' is-on' : ''}" data-v="${v}"><span>${e}</span>${l}${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div>`;
      box.innerHTML = `<div class="q-step"><span class="eyebrow">Step ${i + 1} of ${steps.length}</span><h2>${s.title.replace('{name}', name())}</h2>${body}
        <div class="q-nav">${i ? '<button class="btn btn--outline btn--sm" id="back">Back</button>' : '<span></span>'}${s.opts ? '<span></span>' : `<button class="btn btn--red" id="next">Continue ${ICON.arrow}</button>`}</div></div>`;
      const n = $('#f-name');
      if (n) { n.focus(); n.addEventListener('keydown', (e) => { if (e.key === 'Enter') next(); }); }
      const w = $('#f-weight');
      if (w) w.addEventListener('input', () => { answers.weight = +w.value; $('#w').textContent = w.value; });
    }
    function next() {
      const s = steps[i];
      if (s.input) { answers.name = $('#f-name').value.trim(); if (!answers.name) { $('#f-name').focus(); return; } }
      i++;
      i < steps.length ? draw() : result();
    }
    box.addEventListener('click', (e) => {
      const o = e.target.closest('.q-opt');
      if (o) { answers[steps[i].key] = o.dataset.v; o.classList.add('is-on'); setTimeout(next, 220); }
      if (e.target.closest('#next')) next();
      if (e.target.closest('#back')) { i--; draw(); }
      if (e.target.closest('#restart')) { i = 0; draw(); }
    });

    function result() {
      $('#progress').style.width = '100%';
      const kitten = answers.stage === 'kitten';
      const pick = (id) => product(id);
      let list = [];
      if (kitten) {
        if (answers.format !== 'wet' && answers.format !== 'treats') list.push(pick('kitten-chicken-rohu'));
        if (answers.format === 'wet' || answers.format === 'mix') list.push(pick('kitten-chicken-mousse'));
        list.push(pick('kitten-mini-fish-crunchies'));
        list.push(pick('kitten-starter-kit'));
      } else {
        const dry = answers.life === 'active' ? 'active-chicken-kingfish' : answers.taste === 'fish' ? 'kingfish-chicken' : 'crunchy-chicken-rohu';
        if (answers.format !== 'wet' && answers.format !== 'treats') list.push(pick(dry));
        if (answers.format === 'wet' || answers.format === 'mix' || answers.stage === 'senior') list.push(pick('chicken-gravy'));
        list.push(pick(answers.taste === 'fish' ? 'crunchy-prawn-bites' : 'crunchy-duck-pillows'));
        list.push(pick('adult-starter-combo'));
      }
      list = [...new Set(list)].slice(0, 4);
      // rough daily dry amount: ~13 g per kg (kittens ~20 g/kg), adjusted for lifestyle
      const perKg = kitten ? 20 : answers.life === 'active' ? 15 : answers.life === 'indoor' ? 11.5 : 13;
      const grams = Math.round(answers.weight * perKg / 5) * 5;
      box.innerHTML = `<div class="q-step">
        <span class="eyebrow">Your match is ready</span>
        <h2>${name()}’s perfect crunch</h2>
        <p class="lead" style="margin:-10px auto 28px">Based on ${answers.weight} kg and ${({ indoor: 'a mostly indoor', mixed: 'a balanced', active: 'a very active' })[answers.life] || 'a normal'} lifestyle, ${name()} needs about <b>${grams} g of dry food a day</b>${answers.format === 'mix' ? ' (use half that amount when you add one wet meal)' : ''}. Split it into ${kitten ? '3–4' : '2'} meals.</p>
        <div class="grid" style="text-align:left">${list.map(card).join('')}</div>
        <div class="q-nav" style="justify-content:center;gap:12px"><button class="btn btn--outline" id="restart">Start again</button><a class="btn btn--plum" href="shop.html">Browse all</a></div>
        <p style="font-size:13px;color:var(--muted);margin-top:24px">This is a general guide. Ask your vet for advice about your cat’s health or special diets.</p></div>`;
      reveal();
    }
    draw();
  }

  /* ============================================================ JOURNAL */
  function postCard(p) {
    return `<a class="post-card" href="post.html?slug=${p.slug}" data-reveal>
      <div class="media-frame"><span class="post-tag">${p.tag}</span><img src="assets/img/blog/${p.image}" alt="" loading="lazy" draggable="false"></div>
      <div class="post-body">
        <span class="post-meta">${p.read} min read</span>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.excerpt)}</p>
        <span class="post-more">Read article ${ICON.arrow}</span>
      </div></a>`;
  }

  /* carousel: arrows, dots, drag with mouse, swipe on touch (native scroll) */
  function carousel(root) {
    const track = $('.carousel-track', root), prev = $('.carousel-btn--prev', root), next = $('.carousel-btn--next', root), dots = $('.carousel-dots', root);
    const items = () => Array.from(track.children);
    const step = () => (items()[1] ? items()[1].offsetLeft - items()[0].offsetLeft : track.clientWidth);
    const pages = () => Math.max(1, Math.round((track.scrollWidth - track.clientWidth) / step()) + 1);
    const current = () => Math.round(track.scrollLeft / step());
    function update() {
      const max = track.scrollWidth - track.clientWidth - 4;
      if (prev) prev.disabled = track.scrollLeft <= 4;
      if (next) next.disabled = track.scrollLeft >= max;
      const n = pages();
      if (dots.children.length !== n) dots.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => `<button aria-label="Go to slide ${i + 1}"></button>`).join('') : '';
      Array.from(dots.children).forEach((d, i) => d.classList.toggle('is-on', i === Math.min(current(), n - 1)));
    }
    if (prev) prev.addEventListener('click', () => track.scrollBy({ left: -step() }));
    if (next) next.addEventListener('click', () => track.scrollBy({ left: step() }));
    dots.addEventListener('click', (e) => {
      const i = Array.from(dots.children).indexOf(e.target);
      if (i >= 0) track.scrollTo({ left: i * step() });
    });
    let down = false, startX = 0, startLeft = 0, moved = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 5) { moved = true; track.classList.add('is-drag'); }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      track.classList.remove('is-drag');
      if (moved) track.scrollTo({ left: Math.round(track.scrollLeft / step()) * step() });
    });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    addEventListener('resize', update);
    update();
  }

  /* stacked belief cards: the card underneath shrinks and dims as the next one slides over it */
  function stackCards() {
    const cards = $$('.belief');
    if (!cards.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let ticking = false;
    const run = () => {
      cards.forEach((c, i) => {
        const nxt = cards[i + 1];
        if (!nxt) return;
        const a = c.getBoundingClientRect(), b = nxt.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, 1 - (b.top - a.top) / a.height));
        c.style.transform = `scale(${(1 - p * 0.07).toFixed(4)})`;
        c.style.filter = `brightness(${(1 - p * 0.35).toFixed(3)})`;
      });
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    addEventListener('resize', run);
    run();
  }

  function blog() { $('#posts').innerHTML = window.POSTS.map(postCard).join(''); reveal(); }
  function post() {
    const p = window.POSTS.find((x) => x.slug === params.get('slug')) || window.POSTS[0];
    document.title = `${p.title} | PURRSALA Journal`;
    $('#post-meta').textContent = `${p.tag} · ${p.read} min read`;
    $('#post-title').textContent = p.title;
    $('#post-body').innerHTML = `<div class="media-frame"><img src="assets/img/blog/${p.image}" alt=""></div>${p.body}`;
    $('#more-posts').innerHTML = window.POSTS.filter((x) => x.slug !== p.slug).map(postCard).join('');
    reveal();
    $$('[data-carousel]').forEach(carousel);
  }

  /* ============================================================ CONTACT */
  function contact() {
    $$('[data-config]').forEach((el) => { el.textContent = CONFIG[el.dataset.config]; });
    const form = $('#contact-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      $$('[required]', form).forEach((input) => {
        const bad = input.type === 'email' ? !/^\S+@\S+\.\S+$/.test(input.value) : !input.value.trim();
        input.closest('.field').classList.toggle('has-error', bad);
        $('.err-text', input.closest('.field')).textContent = bad ? 'This field is required.' : '';
        ok = ok && !bad;
      });
      if (!ok) return;
      form.innerHTML = `<div class="empty"><div class="empty-icon">${check}</div><h3>Message sent!</h3><p class="lead">Thanks for writing to us. We usually reply within 1 working day.</p></div>`;
    });
  }

  const PAGES = { home, shop, product: productPage, cart: cartPage, checkout, success, orders, finder, blog, post, contact };
  if (PAGES[page]) PAGES[page]();
})();
