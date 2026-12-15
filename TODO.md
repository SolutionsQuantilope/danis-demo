# TODO

## 1. Game artwork: two images left (optional)
The Corniche images are integrated. Still drawn in code: `etiquette-prix.png` (5:1, empty rounded white price label, purple outline)
and `badge-compteur.png` (1:1, small round purple badge, empty). Generate them on magenta #FF00FF like the others, put them in
`C:\Users\Gaba-\Downloads\DanisGame\new`, then ask Claude to integrate them. `HerbePromenade.png` (grass texture) is not used yet.

## 2. Shop content (placeholders to replace, all editable from /admin)
Real pastry list with photos and prices, cook credentials and photo, address, opening hours, phone and WhatsApp numbers,
delivery zones and fee (1 000 FCFA flat for now), whether an order needs a date, final shop name.

## 3. Payments (not started)
Wave / Orange Money / card link once the shop confirms an order. Needs a PayDunya account (test mode first). Decide the refund rule
when an order is refused after payment.

## 4. Automatic message to the customer (optional)
Today the shop sends the confirmation or refusal itself with a one-tap, pre-written WhatsApp message. Automating it needs
WhatsApp Business API (approved templates) or SMS, plus storing the customer's language on the order.

## Done
- Telegram alerts (secrets set, tested live), refusal with reason (preset or free text), one-tap WhatsApp to the customer.
