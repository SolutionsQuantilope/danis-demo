# TODO

## 1. Game: Corniche artwork (Gemini)
Goal: replace everything still drawn in code in the game (sky, sun, clouds, sea, beach, road, cars, wall, lamps, ground) and fix the
pirogue (the current one looks like it is sinking: it was drawn lying on sand and cut by code).
Attach the style sheet and the images already made, so the style stays the same, then paste the prompt below.
Save every image under the exact name given, in `C:\Users\Gaba-\Downloads\DanisGame`, then ask Claude to integrate them
(run `python -I tools/process-game-art.py <folder> assets/game`, then wire them in `game.js`).

```
New batch of 17 assets for the same Dakar game, same art style as the images you already made: bright, warm golden-hour light on the Dakar corniche at sunset, bold clean outlines, cel-shading, joyful tropical colours, NOT pixel art. One image per reply, wait for me to say "next". No text, no letters, no logos, no watermark. Everything is a flat SIDE view, no perspective, no cast shadows. Unless a note says otherwise: solid pure magenta #FF00FF background, each object isolated with a margin, no magenta inside the artwork. Highest resolution you can (at least 2048 px on the longest side). Respect the aspect ratio given for each image.

OBJECTS (on magenta)
1. pirogue-mer.png (3:1): a traditional Senegalese painted wooden fishing pirogue, upright and stable, side view, bright patterns (yellow, red, green, blue), with or without a small white sail. IMPORTANT: draw ONLY the boat above the waterline. The bottom edge of the image is a flat, clean horizontal cut exactly at the waterline. No sea, no waves, no sand, no beach. It must look calm and floating, not tilted, not sinking.
2. voiture-taxi.png (2.4:1): a Dakar taxi, yellow body with black roof and doors, facing right, wheels touching the bottom edge of the image.
3. voiture-rouge.png (2.4:1): a small red hatchback, facing right, wheels touching the bottom edge.
4. voiture-blanche.png (2.4:1): a white compact SUV, facing right, wheels touching the bottom edge.
5. palmier-seul.png (1:1.4): ONE tall coconut palm, slightly curved trunk, full green crown, a few coconuts. The trunk ends in a flat horizontal cut at the bottom edge: no sand, no grass, no roots, no ground.
6. lampadaire.png (1:5): a tall modern street lamp with a curved arm, dark purple-grey pole, warm glowing lamp, base cut flat at the bottom edge, no ground.
7. nuage-1.png (3:2) and 8. nuage-2.png (2:1): two different fluffy cartoon clouds, warm cream-white with soft peach underside, lit by the sunset.
9. soleil.png (1:1): a low golden sun with a soft warm halo that fades smoothly to magenta at the edges (a round glow, no rays, no face).

BACKGROUND STRIPS (these are NOT on magenta: they fill the whole image edge to edge, and the left and right edges must match so they repeat seamlessly)
10. ciel.png (4:1): the sky only, no clouds, no sun: deep soft blue at the top turning to peach, pink and pale gold at the bottom where it meets the horizon.
11. mer.png (16:1): the sea seen from the shore, nothing on it, no boats, no horizon line at the very top edge: pale turquoise-gold at the top (just under the horizon) turning deeper turquoise at the bottom, small light wave marks, a few golden sparkles.
12. plage.png (16:1): a strip of sand seen from the side: a thin white foam line at the top, wet darker sand, then pale dry sand at the bottom, a few small pebbles.
13. route.png (16:1): a coast road seen from the side: pale kerb line at the top, dark purple-grey asphalt, one dashed white lane line in the middle, nothing else, no cars.
14. mur-rouge.png (16:1): a low red-coral wall with regular small posts, lighter coral top edge, like the red border along the Dakar corniche promenade.
15. promenade-rose.png (4:1): the promenade surface seen from the side: a light pink top edge, then pink and coral paving slabs with thin darker joints, like the pink cycle path of the Dakar corniche. It fills the whole image.

INTERFACE (on magenta)
16. etiquette-prix.png (5:1): a rounded white price label, empty, soft purple (#592B89) outline, no text.
17. badge-compteur.png (1:1): a small round purple (#592B89) badge with a thin white ring, empty, no text.

Start with image 1 (pirogue-mer.png) now.
```

## 2. Shop content (placeholders to replace, all editable from /admin)
Real pastry list with photos and prices, cook credentials and photo, address, opening hours, phone and WhatsApp numbers,
delivery zones and fee, final shop name.

## 3. Payments (not started)
Wave / Orange Money / card link once the shop confirms an order. Needs a PayDunya account (test mode first). Decide the refund rule
when an order is refused after payment.

## 4. Automatic message to the customer (optional)
Today the shop sends the confirmation or refusal itself with a one-tap, pre-written WhatsApp message. Automating it needs
WhatsApp Business API (approved templates) or SMS, plus storing the customer's language on the order.

## Done
- Telegram alerts (secrets set, tested live), refusal with reason (preset or free text), one-tap WhatsApp to the customer.
