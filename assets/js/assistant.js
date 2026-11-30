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

  /* ------------------------------------------------------------ kitten icon
     Mishti: a front-facing kitten drawn in the PURRSALA pack style, on an orange circle. */
  const KITTEN_SVG = '<svg class="mishti-svg" viewBox="0 0 120 124" aria-hidden="true" stroke="#4a1530" stroke-linecap="round" stroke-linejoin="round"><g class="mk-tail"><path d="M84 108 C100 108 110 96 108 82 C107 74 101 70 96 73 C100 77 101 84 98 91 C95 98 88 100 82 100 Z" fill="#fbe3c8" stroke-width="3"/><path d="M100 79 L104 77 M101 88 L106 88 M97 96 L101 99" stroke-width="2"/></g><path d="M38 92 C34 104 36 116 46 119 L74 119 C84 116 86 104 82 92 Z" fill="#fbe3c8" stroke-width="3"/><path d="M60 100 L60 110 M54 103 L55 110 M66 103 L65 110" stroke-width="1.8" opacity=".7"/><g class="mk-head"><g class="mk-ear mk-ear--l"><path d="M31 50 L23 13 C34 16 44 24 51 33" fill="#fbe3c8" stroke-width="3.2"/><path d="M31 41 L27 22 C34 25 40 29 44 34 Z" fill="#f4a18c" stroke="none"/></g><g class="mk-ear mk-ear--r"><path d="M89 50 L97 13 C86 16 76 24 69 33" fill="#fbe3c8" stroke-width="3.2"/><path d="M89 41 L93 22 C86 25 80 29 76 34 Z" fill="#f4a18c" stroke="none"/></g><path d="M28 54 C26 38 40 28 60 28 C80 28 94 38 92 54 L98 58 L93 62 L99 67 L92 70 L95 76 L87 77 C80 88 70 93 60 93 C50 93 40 88 33 77 L25 76 L28 70 L21 67 L27 62 L22 58 Z" fill="#fbe3c8" stroke-width="3.2"/><path d="M53 33 Q55 38 53 42 M60 31 L60 40 M67 33 Q65 38 67 42" stroke-width="2.4"/><path d="M29 58 L35 59 M30 64 L35 64 M91 58 L85 59 M90 64 L85 64" stroke-width="2"/><ellipse cx="38" cy="72" rx="7" ry="4.2" fill="#f7a0a0" stroke="none" opacity=".6"/><ellipse cx="82" cy="72" rx="7" ry="4.2" fill="#f7a0a0" stroke="none" opacity=".6"/><g class="mk-eyes" fill="none" stroke-width="3.4"><path d="M37 60 Q44 51 51 60"/><path d="M69 60 Q76 51 83 60"/></g><path d="M56 64 L64 64 L60 68.5 Z" fill="#e47a6e" stroke-width="1.6"/><path d="M60 68.5 L60 71" stroke-width="2"/><path class="mk-mouth" d="M50 71 Q55 73 60 71 Q65 73 70 71 Q68 84 60 84 Q52 84 50 71 Z" fill="#a8324a" stroke-width="2.4"/><path d="M54 79 Q60 74 66 79 Q64 83 60 83 Q56 83 54 79 Z" fill="#f2808a" stroke="none"/><g class="mk-whiskers" stroke-width="1.6" fill="none"><path d="M30 70 L11 66"/><path d="M31 74 L12 76"/><path d="M33 78 L16 83"/><path d="M90 70 L109 66"/><path d="M89 74 L108 76"/><path d="M87 78 L104 83"/></g></g><g class="mk-paw mk-paw--l"><ellipse cx="48" cy="116" rx="10" ry="6.5" fill="#fbe3c8" stroke-width="3"/><path d="M45 113 L45 117 M51 113 L51 117" stroke-width="1.8"/></g><g class="mk-paw mk-paw--r"><ellipse cx="72" cy="116" rx="10" ry="6.5" fill="#fbe3c8" stroke-width="3"/><path d="M69 113 L69 117 M75 113 L75 117" stroke-width="1.8"/></g></svg>';
  const mishti = (cls = '') => `<span class="mishti ${cls}" aria-hidden="true"><span class="mishti-circle"></span>${KITTEN_SVG}</span>`;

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
      ${mishti()}
      <span class="kitty-dot" aria-hidden="true"></span>
    </button>
    <section class="kitty-panel" id="kitty-panel" role="dialog" aria-label="PURRSALA shopping helper" aria-hidden="true">
      <header class="kp-head">
        <div class="kp-avatar">${mishti('mishti--sm')}</div>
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
  // hide while the mobile menu or cart drawer is open
  const sync = () => root.classList.toggle('is-hidden', document.documentElement.classList.contains('menu-open') || document.documentElement.classList.contains('no-scroll'));
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
