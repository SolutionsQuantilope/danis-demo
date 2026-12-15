# Danis

Pastry shop site for Senegal with two faces: a classic shop (catalog, cook credentials, contact, ordering) and a
side-scrolling mini-game where you jump under pastry boxes to order. Both feed the same cart and checkout. French by default,
English through the EN/FR button, mobile first. All art is original.

## How it is built
- **Hosting and storage:** Cloudflare Pages (static site) + Pages Functions + D1 (SQLite) for orders, products and texts. Free tier, no server to maintain.
- **Notifications:** every order goes to Telegram (details, one-tap WhatsApp to the customer, Confirm and Refuse with a reason); optional email through Resend. No WhatsApp Business API for now.
- **Payment (planned):** PayDunya in sandbox first (Wave, Orange Money, cards), cash on pickup or delivery stays. Flow: order saved as `pending`, owner confirms, payment link sent, a webhook marks it `paid`.
- **Game:** plain 2D canvas, the lightest option on phones.

## Run it
Needs Node 18+. One-time setup, then start the local site and API:
```
npm install
npm run db:local      # creates the local orders table
npm run dev           # http://localhost:8788
```
Opening `index.html` directly (no server) still works: the checkout then falls back to saving orders in `localStorage`.

## Owner dashboard
Open `/admin/` (French, phone friendly). Log in with the password set in `ADMIN_PASSWORD` (`.dev.vars` locally, Pages settings in production; without it the dashboard is disabled). It lets the owner add and edit pastries (names FR/EN, descriptions, price, photo, emoji, colour, visible or hidden, position), set the delivery fee, edit every website text in French and English (tab Textes: hero, catalogue, cook section, contact, game, checkout labels), the phone, WhatsApp number and cook photo, and see and confirm/refuse orders. Changes appear at once in the shop and the game, and order totals always use these prices. Photos are resized in the browser to 800 px and stored in the database (no extra service). Each pastry uses a built-in image (16 to choose from, the same ones as in the game) or the owner's own photo, which wins when set; the shop catalogue, the cart, the dashboard and the game boxes all show the same picture. Only visible pastries appear in the shop and the game, so adding, hiding or deleting one in the dashboard changes both. Delete removes a pastry for good, unless a past order mentions it: then it is only hidden so old orders keep their name. `npm run db:*` reruns every migration: the `ALTER TABLE` ones (0004, 0005) fail harmlessly if already applied.

Optional local notification settings go in `.dev.vars` (never committed): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `RESEND_API_KEY`, `OWNER_EMAIL`. With none set, the order text and the Confirm/Refuse/WhatsApp links are printed in the server log.

### Telegram alerts

Each new order is sent to Telegram with its details and buttons to write to the customer on WhatsApp, confirm or refuse.

1. In Telegram, message `@BotFather`, send `/newbot`, keep the token private.
2. Open your new bot and send it any message (for a team: add it to a group and write `/start` there).
3. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` and note `chat.id` (negative for groups).
4. `npx wrangler pages secret put TELEGRAM_BOT_TOKEN --project-name danis`, then the same for `TELEGRAM_CHAT_ID`.
5. `npm run deploy` (secrets apply to the next deployment).

## Deploy (Cloudflare Pages)
Live at https://danis-6re.pages.dev (dashboard: /admin/). Redeploy with `npm run deploy` (needs `npx wrangler login`).
One-time setup already done: `npx wrangler d1 create danis` (id in `wrangler.toml`), `npm run db:remote`, `npx wrangler pages project create danis`, and the secret `npx wrangler pages secret put ADMIN_PASSWORD --project-name danis`. For Telegram alerts see above; for email alerts set `RESEND_API_KEY` and `OWNER_EMAIL` the same way.

## Files
- `functions/api/orders.js` (stores the order, recomputes prices server-side), `functions/api/products.js` + `photo.js` (public catalog), `functions/api/admin/*` (login, products, orders), `admin/index.html` (dashboard), `functions/api/decide.js` (owner Confirm/Refuse link), `functions/_notify.js` (Telegram + email), `migrations/` (D1 schema), `assets/logo.png`.
- `texts.js` (default FR/EN texts, overridable from /admin), `functions/_site.js` + `functions/api/admin/site.js` (text overrides, phone, WhatsApp, cook photo).
- `index.html`, `styles.css`: page, both faces, and the cart drawer shared by both.
- `app.js`: catalog data (`PRODUCTS`), French/English texts (`TEXT`), cart, checkout, face switching.
- `game.js`: the game. Art is small WebP sprites in `assets/game/` (chef, boxes, pastries, Dakar landmarks, shop, ground), made from AI-generated images with `python -I tools/process-game-art.py <folder of PNGs on magenta> assets/game`. Every element keeps its original shape drawing as a fallback until its image loads. It only talks to the shop through `window.Danis`.

## What is a stand-in (to replace when migrating)
- **Orders** are now stored by the server in D1 (localStorage is only the offline fallback). Still to do: create the Wave / Orange Money / card payment link once the shop confirms.
- **Catalog, prices, cook credentials, address and hours** are placeholders.
- **Photos**: the built-in pastry images stand in until the owner uploads real photos.
- **Payments** are choices only; no provider is wired yet.

Open items and content to supply are in `TODO.md`.
