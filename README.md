# PURRSALA Store

Original e-commerce website for PURRSALA cat food. Saara code naya hai. Isme Carnilove ka koi code, font, animation ya image nahi hai.

## Kaise chalayein

```bash
cd purrsala-store
npm start          # ya:  node server.js
```

Browser apne aap khul jaayega (`http://localhost:3000`, agar wo port busy ho to 3001, 3002…).
Sirf Node.js chahiye, `npm install` ki zaroorat nahi.

## Pages

| Page | File |
|---|---|
| Home | `index.html` |
| Shop (filters, search, sort) | `shop.html` |
| Product detail | `product.html?id=...` |
| Cart | `cart.html` |
| Checkout (demo payment) | `checkout.html` |
| Order confirmed | `order-success.html` |
| My orders | `orders.html` |
| Food finder quiz | `finder.html` |
| Our story | `about.html` |
| Journal (blog) | `blog.html`, `post.html?slug=...` |
| Contact, FAQ, Policies, 404 | `contact.html`, `faq.html`, `policies.html`, `404.html` |

## Kya kya chalta hai

- Har page pe cart drawer, cart count, aur "Added to cart" popup
- Size choose karna (400 g / 1.5 kg / 3 kg), quantity, Add to cart, Buy it now
- Coupons: `MEOW10` (10% off), `PURR100` (₹100 off above ₹799)
- ₹999 se upar free delivery, warna ₹79. COD pe ₹49 extra
- Checkout form ki checking (mobile number, PIN code, email…)
- Order history, browser mein save hoti hai
- Food finder quiz: cat ki age, weight aur pasand ke hisaab se product aur daily portion batata hai

**Demo store:** asli payment nahi hota aur data sirf usi browser mein save hota hai (localStorage). Live karne se pehle payment gateway (jaise Razorpay) aur backend lagana padega.

## AI shopping assistant (Mishti, kitten wala chat)

Har page pe right side neeche ek kitten hai. Click karne par chat khulti hai jo products suggest karti hai, sawaalon ke jawab deti hai, aur chat ke andar se hi "Add" karke cart mein daal deti hai.

- **AI mode:** `api/chat.mjs` (Vercel function) Claude (`claude-opus-5-5`) se jawab laata hai. Product list seedha `assets/js/products.js` se padhi jaati hai, isliye naya product jodoge to assistant ko apne aap pata chal jaayega.
- **Backup mode:** API key na ho ya API band ho, tab chat `assets/js/assistant.js` ke built-in jawabon se chalti hai (English + Hinglish). Site kabhi nahi tootegi.

**AI mode chalu karna:**
1. https://console.anthropic.com se API key banao.
2. Vercel → apna project → **Settings → Environment Variables** → naam `ANTHROPIC_API_KEY`, value apni key → Save.
3. **Deployments** → latest deploy → **Redeploy**.

Console mein ek **monthly spend limit** zaroor set kar lena, kyunki har chat message ka thoda kharcha hota hai. Server har IP ko 10 minute mein 20 messages tak hi deta hai.

Store ke rules (delivery ₹999, COD ₹49, coupons) `api/chat.mjs` ke `SYSTEM` prompt mein bhi likhe hain. `store.js` ka `CONFIG` badlo to wahan bhi badal dena.

Local pe AI mode test karna ho: `npm install`, phir `ANTHROPIC_API_KEY=... npm start`.

## Cat sounds

Kharidari ki taraf jaate hi khush meow, aur peeche hatne par udaas meow bajta hai:

| Khush (happy) | Udaas (sad) |
|---|---|
| Add to cart, quantity +, cart icon, View cart, Checkout, Proceed to checkout, Buy it now, coupon lagana, Place order, Start/Shop now | Quantity −, Remove, cart band karna (X / bahar click / Esc), Continue shopping, checkout se Cart/Edit cart pe wapas, coupon hatana |

Mishti ki chat ke speaker button se saari awaazein band ho jaati hain. Page badalne wale links 0.65 second ruk ke khulte hain taaki meow kat na jaaye (awaaz band ho to turant).

**Awaazon ka source:** `meow-happy.mp3` aur `meow-sad.mp3` asli billi ki recordings se kaati gayi hain:
"Cat Purr & Meow" by Kerzoven, OpenGameArt, **CC0** (public domain): https://opengameart.org/content/cat-purr-meow.
`mishti-hello.mp3` Mishti ke video se liya gaya hai.

## Kya kahan badlein

| Kya badalna hai | Kahan |
|---|---|
| Products, price, sizes, ingredients | `assets/js/products.js` |
| Email, phone, delivery charge, coupons | `assets/js/store.js` ke upar `CONFIG` |
| Blog articles | `assets/js/posts.js` |
| Colours aur design | `assets/css/style.css` ke upar `:root` |
| Images | `assets/img/` (same naam se file replace karo) |

**Naya product jodna:** `products.js` mein ek block copy karo, nayi `id` do, aur `assets/img/products/<id>.png` naam se uski image daal do.

## Live karne se pehle

1. `store.js` mein `CONFIG.email` aur `CONFIG.phone` mein apni asli details daalo.
2. `policies.html` kisi legal expert se check karwao aur apni registered company details daalo.
3. Products ki nutrition values apne manufacturer ki lab report se milao.
4. Payment gateway aur order backend lagao.

Fonts Google Fonts se aate hain (Bricolage Grotesque aur DM Sans, dono free/open licence).
