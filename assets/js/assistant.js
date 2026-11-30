/* PURRSALA shopping assistant: kitten-shaped chat button + chat panel.
   Talks to /api/chat (Claude). If that is unavailable (no API key, offline,
   local server) it answers from the built-in helper below, so it always works. */
(function () {
  'use strict';
  const S = window.Store;
  if (!S) return;
  const { inr, esc, product, img, CONFIG } = S;
  const KEY = 'purrsala_chat';
  const TIP_KEY = 'purrsala_chat_tip';

  /* ------------------------------------------------------------ kitten SVG */
  const kitten = (cls = '') => `
    <svg class="kitty ${cls}" viewBox="0 0 100 104" aria-hidden="true">
      <g class="kitty-head">
        <g class="kitty-ear kitty-ear--l"><path d="M17 50 C11 32 12 15 19 8 C30 11 40 19 46 29 Z" fill="#f00037"/><path d="M21 40 C18 29 19 20 23 15 C30 18 35 23 38 29 Z" fill="#ffb3c6"/></g>
        <g class="kitty-ear kitty-ear--r"><path d="M83 50 C89 32 88 15 81 8 C70 11 60 19 54 29 Z" fill="#f00037"/><path d="M79 40 C82 29 81 20 77 15 C70 18 65 23 62 29 Z" fill="#ffb3c6"/></g>
        <path d="M45 27 Q47 19 51 25 Q54 18 57 27" fill="#f00037"/>
        <ellipse cx="50" cy="60" rx="41" ry="34" fill="#f00037"/>
        <ellipse cx="50" cy="77" rx="16" ry="11" fill="#fff3e4"/>
        <ellipse cx="22" cy="72" rx="8" ry="5" fill="#ff8fab" opacity=".85"/>
        <ellipse cx="78" cy="72" rx="8" ry="5" fill="#ff8fab" opacity=".85"/>
        <g class="kitty-eyes">
          <g class="kitty-eye"><g class="kitty-pupil"><ellipse cx="33" cy="61" rx="8.5" ry="10" fill="#4a002a"/><circle cx="30" cy="57" r="3.4" fill="#fff"/><circle cx="36" cy="65.5" r="1.6" fill="#fff"/></g></g>
          <g class="kitty-eye"><g class="kitty-pupil"><ellipse cx="67" cy="61" rx="8.5" ry="10" fill="#4a002a"/><circle cx="64" cy="57" r="3.4" fill="#fff"/><circle cx="70" cy="65.5" r="1.6" fill="#fff"/></g></g>
        </g>
        <g class="kitty-happy" fill="none" stroke="#4a002a" stroke-width="3.6" stroke-linecap="round">
          <path d="M25 63 Q33 53 41 63"/><path d="M59 63 Q67 53 75 63"/>
        </g>
        <path d="M46.5 71.5 Q50 69 53.5 71.5 Q51.5 75 50 75.5 Q48.5 75 46.5 71.5 Z" fill="#ff6f91"/>
        <path d="M50 75.5 Q47.5 80.5 43.5 78 M50 75.5 Q52.5 80.5 56.5 78" stroke="#4a002a" stroke-width="2" fill="none" stroke-linecap="round"/>
        <g class="kitty-whiskers" stroke="#fff3e4" stroke-width="1.5" stroke-linecap="round" opacity=".85">
          <path d="M14 66 L3 63"/><path d="M14 71 L3 72"/><path d="M86 66 L97 63"/><path d="M86 71 L97 72"/>
        </g>
      </g>
      <g class="kitty-paws">
        <g class="kitty-paw kitty-paw--l"><ellipse cx="34" cy="94" rx="10" ry="7" fill="#fff3e4" stroke="#f3c9b0" stroke-width="1"/><path d="M31 92 V96 M37 92 V96" stroke="#e5a891" stroke-width="1.3" stroke-linecap="round"/></g>
        <g class="kitty-paw kitty-paw--r"><ellipse cx="66" cy="94" rx="10" ry="7" fill="#fff3e4" stroke="#f3c9b0" stroke-width="1"/><path d="M63 92 V96 M69 92 V96" stroke="#e5a891" stroke-width="1.3" stroke-linecap="round"/></g>
      </g>
    </svg>`;

  /* ------------------------------------------------------------ build UI */
  const root = document.createElement('div');
  root.className = 'kitty-chat';
  root.innerHTML = `
    <div class="kitty-tip" hidden>
      <button class="kitty-tip-close" aria-label="Hide tip">×</button>
      <b>Hi! I’m Mishti 🐾</b>
      <span>Need help choosing food?</span>
    </div>
    <button class="kitty-btn" aria-label="Chat with Mishti, our shopping helper" aria-expanded="false" aria-controls="kitty-panel">
      ${kitten()}
      <span class="kitty-dot" aria-hidden="true"></span>
    </button>
    <section class="kitty-panel" id="kitty-panel" role="dialog" aria-label="PURRSALA shopping helper" aria-hidden="true">
      <header class="kp-head">
        <div class="kp-avatar">${kitten('kitty--sm')}</div>
        <div class="kp-title"><b>Mishti</b><span><i></i>PURRSALA shopping helper</span></div>
        <button class="kp-reset icon-btn" aria-label="Start a new chat" title="New chat"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/></svg></button>
        <button class="kp-close icon-btn" aria-label="Close chat">${S.ICON.close}</button>
      </header>
      <div class="kp-body" aria-live="polite"></div>
      <div class="kp-chips"></div>
      <form class="kp-form">
        <input type="text" maxlength="500" placeholder="Ask about food, treats, delivery…" aria-label="Type your message" autocomplete="off">
        <button class="kp-send" aria-label="Send"><svg viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button>
      </form>
    </section>`;
  document.body.appendChild(root);

  const $ = (s) => root.querySelector(s);
  const btn = $('.kitty-btn'), panel = $('.kitty-panel'), body = $('.kp-body'), chips = $('.kp-chips');
  const form = $('.kp-form'), input = $('.kp-form input'), tip = $('.kitty-tip');

  /* ------------------------------------------------------------ state */
  let history = [];
  try { history = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { history = []; }
  const save = () => sessionStorage.setItem(KEY, JSON.stringify(history.slice(-30)));
  let busy = false;

  const START_CHIPS = ['Food for my kitten', 'My cat is a picky eater', 'Which treats are best?', 'Delivery & COD', 'Any offers?'];
  const GREETING = {
    role: 'assistant',
    content: `Hi, I’m Mishti! 🐾 Tell me a little about your cat (kitten or adult, what they love to eat) and I’ll find the perfect crunch. You can also ask me about delivery, COD or offers.`,
    products: [], suggestions: START_CHIPS,
  };

  /* ------------------------------------------------------------ render */
  function productCard(id) {
    const p = product(id);
    if (!p) return '';
    const v = p.variants[0];
    return `<div class="kp-card">
      <a href="product.html?id=${p.id}" class="kp-card-img"><img src="${img(p)}" alt=""></a>
      <div class="kp-card-info">
        <a href="product.html?id=${p.id}" class="kp-card-name">${esc(p.name)}</a>
        <span class="kp-card-price">${inr(v.price)} <small>· ${esc(v.label)}</small></span>
      </div>
      <button class="kp-add" data-chat-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">Add</button>
    </div>`;
  }
  function bubble(m) {
    if (m.role === 'user') return `<div class="kp-msg kp-msg--user">${esc(m.content)}</div>`;
    return `<div class="kp-msg kp-msg--bot">${esc(m.content).replace(/\n/g, '<br>')}</div>
      ${m.products && m.products.length ? `<div class="kp-cards">${m.products.map(productCard).join('')}</div>` : ''}`;
  }
  function render() {
    const all = history.length ? history : [GREETING];
    body.innerHTML = all.map(bubble).join('') + (busy ? '<div class="kp-typing" aria-label="Mishti is typing"><span></span><span></span><span></span></div>' : '');
    const last = [...all].reverse().find((m) => m.role === 'assistant');
    const list = busy ? [] : (last && last.suggestions && last.suggestions.length ? last.suggestions : START_CHIPS);
    chips.innerHTML = list.map((c) => `<button type="button" class="kp-chip">${esc(c)}</button>`).join('');
    body.scrollTop = body.scrollHeight;
  }

  /* ------------------------------------------------------------ open / close */
  function setOpen(open) {
    root.classList.toggle('is-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    btn.setAttribute('aria-expanded', String(open));
    hideTip();
    if (open) { render(); setTimeout(() => input.focus({ preventScroll: true }), 250); }
  }
  btn.addEventListener('click', () => setOpen(!root.classList.contains('is-open')));
  $('.kp-close').addEventListener('click', () => setOpen(false));
  $('.kp-reset').addEventListener('click', () => { history = []; save(); render(); input.focus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('is-open')) setOpen(false); });

  function hideTip() { tip.hidden = true; sessionStorage.setItem(TIP_KEY, '1'); }
  $('.kitty-tip-close').addEventListener('click', hideTip);
  tip.addEventListener('click', (e) => { if (!e.target.closest('.kitty-tip-close')) setOpen(true); });
  if (!sessionStorage.getItem(TIP_KEY)) setTimeout(() => { if (!root.classList.contains('is-open')) tip.hidden = false; }, 4000);

  /* ------------------------------------------------------------ send */
  chips.addEventListener('click', (e) => { const c = e.target.closest('.kp-chip'); if (c) ask(c.textContent); });
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  body.addEventListener('click', (e) => {
    const a = e.target.closest('[data-chat-add]');
    if (!a) return;
    S.addToCart(a.dataset.chatAdd, 0, 1, false);
    a.textContent = 'Added ✓';
    a.classList.add('is-added');
  });

  async function ask(text) {
    text = String(text || '').trim().slice(0, 500);
    if (!text || busy) return;
    input.value = '';
    history.push({ role: 'user', content: text });
    busy = true; save(); render();
    let answer;
    try {
      const r = await fetch('api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-12).map(({ role, content }) => ({ role, content })) }),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      answer = await r.json();
      if (!answer || typeof answer.reply !== 'string') throw new Error('bad answer');
    } catch (err) {
      answer = offline(text);
    }
    busy = false;
    history.push({ role: 'assistant', content: answer.reply, products: (answer.product_ids || []).filter(product), suggestions: answer.suggestions || [] });
    save(); render();
  }

  /* ------------------------------------------------------------ offline helper
     Simple keyword matching used when the AI endpoint isn't available. */
  function offline(raw) {
    const t = ' ' + raw.toLowerCase() + ' ';
    const has = (...w) => w.some((x) => t.includes(x));
    const hi = has(' hai', ' kya', ' mera', ' meri', ' mere', ' ke liye', ' kaun', ' chahiye', ' billi', ' kitna', ' kab ', ' nahi', ' karo', ' hoga', ' batao');
    const say = (en, hn) => (hi ? hn : en);
    const pick = (...ids) => ids.filter(product);

    if (has('vomit', 'ulti', 'diarr', 'loose motion', 'sick', 'bimar', 'beemar', 'not eating', 'khana nahi', 'khaana nahi', 'blood', 'urine', 'peshab', 'allerg', 'kidney')) {
      return { reply: say('I’m sorry your cat isn’t feeling well. Please see a vet soon, especially if it has lasted more than a day. I can help you choose food once they’re better. 💛', 'Sorry, aapki billi ki tabiyat theek nahi lag rahi. Please jaldi vet ko dikhayein, khaas kar agar ek din se zyada ho gaya ho. Theek hone ke baad main sahi khana chunne mein madad karungi. 💛'), product_ids: [], suggestions: ['How to switch food?', 'Food for my kitten'] };
    }
    if (has('offer', 'coupon', 'discount', 'code', 'sale', 'sasta')) {
      return { reply: say('Use MEOW10 for 10% off, or PURR100 for ₹100 off orders above ₹799. Our combos also save you about 15%.', 'MEOW10 se 10% off milega, ya PURR100 se ₹799 se upar ke order pe ₹100 off. Combos pe bhi lagbhag 15% bachat hai.'), product_ids: pick('adult-starter-combo', 'kitten-starter-kit'), suggestions: ['Food for my kitten', 'Best treats?'] };
    }
    if (has(' cod', 'cod ', 'cash on', 'cash', 'pay', 'upi', 'card')) {
      return { reply: say(`You can pay by UPI or card, or choose cash on delivery for an extra ${inr(CONFIG.codFee)}.`, `UPI ya card se pay kar sakte hain, ya cash on delivery chunein (${inr(CONFIG.codFee)} extra).`), product_ids: [], suggestions: ['Any offers?', 'Delivery time?'] };
    }
    if (has('deliver', 'shipping', 'ship ', 'kab ', 'pahunch', 'days')) {
      return { reply: say(`Delivery is free on orders of ${inr(CONFIG.freeShippingAbove)} or more, otherwise ${inr(CONFIG.shippingFee)}. Metro cities usually get it in 2–3 working days, the rest of India in 4–6.`, `${inr(CONFIG.freeShippingAbove)} ya usse zyada ke order pe delivery free hai, warna ${inr(CONFIG.shippingFee)}. Metro cities mein 2–3 din, baaki India mein 4–6 working din lagte hain.`), product_ids: [], suggestions: ['Is COD available?', 'Any offers?'] };
    }
    if (has('return', 'refund', 'damage', 'wapas', 'exchange')) {
      return { reply: say('Unopened packs can be returned within 7 days of delivery. If something arrives damaged, message us within 48 hours with a photo and we’ll replace it free.', 'Bina khule pack delivery ke 7 din ke andar return ho sakte hain. Agar kuch toota hua aaye to 48 ghante mein photo ke saath message karein, hum free mein badal denge.'), product_ids: [], suggestions: ['Contact details', 'Delivery time?'] };
    }
    if (has('order', 'track', 'status')) {
      return { reply: say('You’ll find orders placed on this device on the “My orders” page (top right, person icon). For anything else, our Contact page is the quickest way to reach us.', 'Is device se kiye gaye orders “My orders” page pe milenge (upar right, person icon). Aur kuch ho to Contact page se humse baat karein.'), product_ids: [], suggestions: ['Delivery time?', 'Returns policy'] };
    }
    if (has('contact', 'phone', 'email', 'call', 'whatsapp')) {
      return { reply: say('You can reach the team from our Contact page. We usually reply within a working day.', 'Contact page se team se baat kar sakte hain. Hum aksar ek working din mein reply karte hain.'), product_ids: [], suggestions: ['Delivery time?', 'Any offers?'] };
    }
    if (has('how much', 'how often', 'kitna khana', 'kitna khila', 'kitni baar', 'portion', 'khilau', 'khilaun')) {
      return { reply: say('It depends on age and weight. Adult cats usually need about 12–15 g of dry food per kg a day, split into 2 meals; kittens need more, in 3–4 small meals. Our Food finder works out the exact amount for your cat.', 'Ye umar aur wazan pe depend karta hai. Adult billi ko roz lagbhag 12–15 g dry food per kg, 2 meals mein; kittens ko zyada, 3–4 chhote meals mein. Food finder aapki billi ke liye sahi amount bata dega.'), product_ids: [], suggestions: ['Food for my kitten', 'Food for adult cat'] };
    }
    if (has('switch', 'change food', 'badal', 'transition', 'new food')) {
      return { reply: say('Switch slowly over 7–10 days: start with 25% new food mixed into the old, then half and half, then 75%, then all new. A starter combo is a great way to try us.', '7–10 din mein dheere-dheere badlein: pehle 25% naya khana purane mein milayein, phir aadha-aadha, phir 75%, phir poora naya. Try karne ke liye starter combo best hai.'), product_ids: pick('adult-starter-combo', 'kitten-starter-kit'), suggestions: ['Food for my kitten', 'Picky eater tips'] };
    }

    const kitten = has('kitten', 'baby', 'bachcha', 'bacha', 'chota', 'chhota', 'month', 'mahine', 'mahina', 'weeks');
    let ids = [];
    let en = '', hn = '';
    if (has('picky', 'fussy', 'nakhre', 'nakhra', 'nahi khata', 'nahi khati', 'bored')) {
      ids = kitten ? ['kitten-chicken-mousse', 'kitten-mini-fish-crunchies'] : ['chicken-gravy', 'crunchy-duck-pillows', 'adult-starter-combo'];
      en = 'Picky eaters often love the smell of wet food. Try a little gravy on top of their kibble, and a duck treat as a reward.';
      hn = 'Nakhre wali billiyon ko wet food ki khushboo bahut pasand aati hai. Kibble ke upar thodi gravy daal ke try karein, aur reward mein duck treat.';
    } else if (has('treat', 'snack', 'reward', 'training')) {
      ids = kitten ? ['kitten-mini-fish-crunchies'] : ['crunchy-prawn-bites', 'crunchy-duck-pillows'];
      en = 'Our crunchy treats are a hit! Keep treats under 10% of the day’s food.';
      hn = 'Hamare crunchy treats sabko pasand aate hain! Bas treats din ke khane ka 10% se kam rakhein.';
    } else if (has('wet', 'gravy', 'pouch', 'can ', 'mousse', 'soft')) {
      ids = kitten ? ['kitten-chicken-mousse'] : ['chicken-gravy'];
      en = 'Wet food adds water to their diet, which is great in hot weather.';
      hn = 'Wet food se unke khane mein paani bhi milta hai, garmi mein ye bahut accha hai.';
    } else if (has('active', 'outdoor', 'energy', 'bahar', 'khelta', 'khelti')) {
      ids = ['active-chicken-kingfish', 'kingfish-chicken'];
      en = 'For an energetic explorer, our ACTIVE recipe has extra protein to keep up.';
      hn = 'Energetic billi ke liye ACTIVE recipe mein extra protein hai.';
    } else if (has('fish', 'machli', 'machhli', 'rohu', 'surmai', 'kingfish', 'prawn')) {
      ids = kitten ? ['kitten-chicken-rohu', 'kitten-mini-fish-crunchies'] : ['kingfish-chicken', 'crunchy-chicken-rohu', 'crunchy-prawn-bites'];
      en = 'A fish lover! These fish-first recipes should hit the spot.';
      hn = 'Machli pasand hai? Ye fish wali recipes zaroor pasand aayengi.';
    } else if (has('chicken', 'murga', 'murgi')) {
      ids = kitten ? ['kitten-chicken-rohu', 'kitten-chicken-mousse'] : ['crunchy-chicken-rohu', 'chicken-gravy'];
      en = 'Chicken it is! Here are our chicken favourites.';
      hn = 'Chicken pasand hai! Ye rahe hamare chicken favourites.';
    } else if (kitten) {
      ids = ['kitten-chicken-rohu', 'kitten-chicken-mousse', 'kitten-starter-kit'];
      en = 'Kittens need extra protein and small kibble. Our KITTEN range is made for 2–12 months, and the starter kit has a bit of everything.';
      hn = 'Kittens ko extra protein aur chhoti kibble chahiye. Hamari KITTEN range 2–12 mahine ke liye hai, aur starter kit mein sab kuch thoda-thoda hai.';
    } else if (has('cat', 'billi', 'adult', 'food', 'khana', 'khaana', 'dry', 'kibble', 'best', 'recommend', 'suggest')) {
      ids = ['crunchy-chicken-rohu', 'kingfish-chicken', 'adult-starter-combo'];
      en = 'Our bestseller for adult cats is the Crunchy Chicken & Rohu Carp. New here? The starter combo lets your cat try dry, wet and treats.';
      hn = 'Adult billiyon ke liye hamara bestseller Crunchy Chicken & Rohu Carp hai. Pehli baar? Starter combo mein dry, wet aur treats sab try ho jaayega.';
    } else if (has('hi ', 'hello', 'hey', 'namaste', 'hii')) {
      return { reply: say('Hello! 🐾 Is your cat a kitten or an adult? And do they prefer chicken or fish?', 'Namaste! 🐾 Aapki billi kitten hai ya adult? Aur unhe chicken pasand hai ya machli?'), product_ids: [], suggestions: ['Food for my kitten', 'Food for adult cat', 'Any offers?'] };
    } else {
      return { reply: say('I can help you pick food and treats, or answer questions about delivery, payment and returns. Is your cat a kitten or an adult?', 'Main khana aur treats chunne mein, ya delivery, payment aur returns ke sawaalon mein madad kar sakti hoon. Aapki billi kitten hai ya adult?'), product_ids: [], suggestions: ['Food for my kitten', 'Food for adult cat', 'Delivery & COD'] };
    }
    return { reply: say(en, hn), product_ids: pick(...ids).slice(0, 3), suggestions: kitten ? ['How much to feed?', 'Best treats?', 'Any offers?'] : ['My cat is a picky eater', 'Best treats?', 'Any offers?'] };
  }

  /* ------------------------------------------------------------ kitten life */
  // pupils follow the pointer (desktop)
  const pupils = root.querySelectorAll('.kitty-btn .kitty-pupil');
  if (matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 300) * 1.8;
      pupils.forEach((p) => { p.style.transform = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`; });
    }, { passive: true });
  }
  // hide while the mobile menu or cart drawer is open
  const sync = () => root.classList.toggle('is-hidden', document.documentElement.classList.contains('menu-open') || document.documentElement.classList.contains('no-scroll'));
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
