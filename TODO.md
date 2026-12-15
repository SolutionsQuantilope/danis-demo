# TODO

## 1. Telegram alerts: switch them on (code is done and deployed)
Run once in PowerShell from the project folder, it asks for the bot token, finds the chat id, sends a test message,
stores both as Cloudflare secrets and redeploys:

    powershell -ExecutionPolicy Bypass -File tools/setup-telegram.ps1

Before that: create the bot with `@BotFather` (`/newbot`) and keep the token private.
Then place a test order on the site: the Telegram message must show the order, a WhatsApp button to the customer, Confirm and Refuse.

## 2. Game: Corniche artwork (Gemini)
Goal: replace the code-drawn cars, wall, lamps and ground, and fix the pirogue (the current one looks like it is sinking: it was
drawn lying on sand and cut by code). Attach the style sheet and `design-kit.zip`/the files already made, keep the same style, then paste:

```
New batch of 7 assets for the same Dakar game, same art style as the images you already made (bright, warm golden-hour light, bold clean outlines, cel-shading, not pixel art). One image per reply, wait for me to say "next". Solid pure magenta #FF00FF background, no text, no shadow on the background, flat SIDE view, no perspective, each object isolated with a margin.

1. pirogue-mer.png (3:1): a traditional Senegalese painted wooden fishing pirogue, upright, floating, seen from the side, with its small white sail or no sail, bright colours (yellow, red, green, blue patterns). IMPORTANT: draw ONLY the boat above the waterline. The bottom edge of the image is a flat, clean horizontal cut exactly at the waterline. No sea, no waves, no sand, no beach, no shadow: I add the water myself. It must look calm and stable, not tilted, not sinking.
2. voiture-taxi.png (2.4:1): a Dakar taxi, yellow body with a black roof and doors, side view facing right, wheels touching the bottom edge of the image.
3. voiture-rouge.png (2.4:1): a small red hatchback, side view facing right, wheels touching the bottom edge.
4. voiture-blanche.png (2.4:1): a white compact SUV, side view facing right, wheels touching the bottom edge.
5. palmier-seul.png (1:1.4): ONE tall coconut palm with a slightly curved trunk and a full green crown, a few coconuts. The trunk ends in a flat horizontal cut at the bottom of the image: no sand, no grass, no roots, no ground.
6. lampadaire.png (1:5): a tall modern street lamp with a curved arm, dark purple-grey pole, warm glowing lamp, base cut flat at the bottom edge, no ground.
7. promenade-rose.png (4:1, seamless left to right): a flat strip of pink and coral paving slabs seen from the side as a promenade edge: a light pink top edge, then pink bricks with thin darker joints, like the pink cycle path of the Dakar corniche. Fills the whole width and height of the image, no magenta inside it, no objects.
```

Save under these exact names in `C:\Users\Gaba-\Downloads\DanisGame`, then ask Claude to integrate them (cars, lamps, palms, promenade, new pirogue).
