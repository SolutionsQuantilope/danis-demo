// Exports every visual element of the game as transparent PNGs (2x) so a designer can redraw them.
// It loads the real game.js in headless Chrome, so the images are exactly what the game draws today.
// Usage: node tools/export-design-kit.mjs   (needs Google Chrome; set CHROME_PATH if it is elsewhere)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const out = join(root, 'design-kit');
const chrome = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(existsSync);
if (!chrome) { console.error('Chrome not found. Set CHROME_PATH.'); process.exit(1); }

// 1) game.js + a small hook placed inside its closure so the drawing functions can be called one by one.
let game = readFileSync(join(root, 'game.js'), 'utf8');
const end = game.lastIndexOf('})();');
const hook = `
  window.__art = {
    setCtx: function (c) { ctx = c; }, setCam: function (v) { camX = v; }, setPlayer: function (p) { player = p; },
    setWorld: function (v) { WORLD = v; }, getWorld: function () { return WORLD; },
    draw: draw, pill: pill, rr: rr, HZ: HZ, GROUND: GROUND, W: W, H: H,
    sky: drawSky, sun: drawSun, cloud: drawCloud, sea: drawSea, sparkles: drawSparkles,
    far: drawFarCycle, boats: drawBoatsCycle, near: drawNearCycle,
    goree: goree, mamelles: mamelles, pirogue: pirogue, mosque: mosque, baobab: baobab, palm: palm,
    ground: drawGround, boxBody: drawBoxBody, shop: drawShop, chef: drawChef
  };
`;
game = game.slice(0, end) + hook + game.slice(end);

const renderer = readFileSync(join(root, 'tools', 'export-design-kit.page.js'), 'utf8');
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body>
<canvas id="canvas" width="800" height="360"></canvas><div id="game" hidden></div><span id="hud-items"></span><span id="hud-total"></span><div id="pad"></div>
<script>
window.Danis = { products: [
  { id: 'croissant', emoji: '\\u{1F950}', fr: 'Croissant', price: 700 }, { id: 'beignet', emoji: '\\u{1F369}', fr: 'Beignet glac\\u00e9', price: 600 },
  { id: 'cupcake', emoji: '\\u{1F9C1}', fr: 'Cupcake', price: 1500 }, { id: 'part', emoji: '\\u{1F370}', fr: 'Part de g\\u00e2teau', price: 2500 },
  { id: 'cookie', emoji: '\\u{1F36A}', fr: 'Cookie', price: 500 }, { id: 'tarte', emoji: '\\u{1F967}', fr: 'Tarte aux fruits', price: 3000 },
  { id: 'flan', emoji: '\\u{1F36E}', fr: 'Flan p\\u00e2tissier', price: 1200 }, { id: 'gateau', emoji: '\\u{1F382}', fr: "G\\u00e2teau d'anniversaire", price: 15000 } ],
  add: function () {}, count: function () { return 0; }, subtotal: function () { return 0; }, money: function (n) { return n + ' FCFA'; },
  openCart: function () {}, pname: function (p) { return p.fr; }, onProducts: function () {}, onChange: function () {} };
</script>
<script>${game}</script>
<script>${renderer}</script></body></html>`;

const tmp = join(tmpdir(), 'danis-export-' + process.pid);
mkdirSync(tmp, { recursive: true });
const page = join(tmp, 'export.html');
writeFileSync(page, html);

// 2) Run Chrome, read back the rendered images from the DOM.
const r = spawnSync(chrome, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=20000',
  '--user-data-dir=' + join(tmp, 'profile'), '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024 });
if (r.status !== 0) { console.error(r.stderr || r.error); process.exit(1); }
const dom = r.stdout;
const err = /<pre id="error">([\s\S]*?)<\/pre>/.exec(dom);
if (err) { console.error('Page error:', err[1]); process.exit(1); }

rmSync(out, { recursive: true, force: true });
let n = 0;
for (const m of dom.matchAll(/<img data-path="([^"]+)" src="data:image\/png;base64,([^"]+)"/g)) {
  const file = join(out, m[1]);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(m[2], 'base64'));
  n++;
}
const json = /<pre id="atlas">([\s\S]*?)<\/pre>/.exec(dom);
if (json) {
  mkdirSync(join(out, '03-personnage'), { recursive: true });
  writeFileSync(join(out, '03-personnage', 'chef_planche.json'), json[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
}
rmSync(tmp, { recursive: true, force: true });
console.log('Exported ' + n + ' images to ' + out);
