# Danis

Pastry-shop website for Senegal (client "Danis"): a classic shop plus a side-scrolling
mini-game, sharing one cart and checkout. French by default, English via the FR/EN
switch, mobile first. Live: https://danis-6re.pages.dev · owner dashboard at /admin/.
Company rules come from C:\SolutionsQuantilope\CLAUDE.md; this file only adds Danis.

## Stack
- Plain HTML/CSS/JS, no framework. Cloudflare Pages + Pages Functions + D1 (database `danis`, binding `DB`). Wrangler 4, Node 18+ (24 locally).
- Telegram Bot API for order alerts, `wa.me` links to customers. Resend email: code present, not enabled. PayDunya: planned, not started.
- Game: plain 2D canvas, 800x360. Python + Pillow + numpy only for art conversion.

## Commands
- `npm install` · `npm run db:local` (local DB, once) · `npm run dev` → http://127.0.0.1:8788 (needs `.dev.vars`)
- `npm run build` copies the static files to `dist/` (functions stay at the root)
- `npm run deploy` (needs `npx wrangler login`) · `npm run db:remote` (remote migrations)
- Telegram setup (once): `powershell -ExecutionPolicy Bypass -File tools/setup-telegram.ps1`
- Art: `python -I tools/process-game-art.py art-source assets/game` (all source art lives in `art-source/`, never outside the project)
- No automated tests: check locally with headless Chrome screenshots at desktop and phone widths.

## Structure
- `index.html`, `styles.css`, `app.js` (shop, cart, checkout, i18n), `texts.js` (default FR/EN texts), `game.js`
- `functions/api/` orders, products, photo, decide, `admin/*` (login, products, orders, site); helpers `functions/_notify.js`, `_catalog.js`, `_site.js`, `_art.js`
- `admin/index.html` owner dashboard · `migrations/` 0001–0006 · `assets/game/` WebP sprites · `TODO.md` open items and art prompts

## Permissions for this project
- Push to `main` and deploy are pre-authorised by the owner. Changes to design or scope still need his OK.
- Commits go to `main`, remote `SolutionsQuantilope/danis-demo`, and end with the `Co-Authored-By` line the session provides (overrides the company default).

## Decisions
- The server recomputes every price from D1; prices from the browser are never trusted.
- Order alert by Telegram with a one-tap WhatsApp to the customer (no WhatsApp Business API). The owner contacts customers himself.
- Refusing an order needs a reason (preset or free text) shown with a pre-written WhatsApp message. Confirm acts on the first tap.
- Pastry image: owner photo, else one of 16 built-in game images, else emoji; the same image everywhere. Only visible pastries appear in the game.
- A pastry is deleted for good unless a past order mentions it; then it is only hidden.
- Art is original (nothing from Mario), made with Gemini on magenta #FF00FF and cut out by the tool. Icons and ground tiles stay at 2x logical size. Each game element keeps a shape-drawing fallback until its image loads.
- No "prototype" wording anywhere on the site.
- Payment plan: PayDunya sandbox first (Wave, Orange Money, cards), cash stays. Flow: pending → owner confirms → payment link → webhook marks paid.

## Pitfalls
- Never run `taskkill /IM node.exe`. Stop only what you started, by command line (`wrangler.*pages dev`), then its `workerd`.
- Local D1 state is keyed by `database_id`: rerun `npm run db:local` if it changes. `db:*` reruns every migration; 0004, 0005 and 0006 (`ALTER TABLE`) fail if already applied and stop the chain, so run a new migration on its own.
- Pages secrets (`ADMIN_PASSWORD`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`) apply only after the next deploy. The admin password can't be read back: reset with `wrangler pages secret put ADMIN_PASSWORD`, then redeploy.
- Don't leave a static server running inside `dist/` (deploy then fails with EPERM).
- Live test orders: fake names (never "Claude"), then refuse and clean them in the dashboard.
- Browser caches JS: hard reload when testing.
- Player hitbox and sprite sizes are tied (player 30x60, box 50x50): change both together.
