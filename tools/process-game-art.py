"""Turns the AI-generated PNGs (solid magenta #FF00FF background) into small transparent WebP sprites for the game.
Usage: python -I tools/process-game-art.py <folder with the generated PNGs> <output folder, e.g. assets/game>
Sizes are 2x the logical size used in game.js (the canvas is 800x360)."""
import os, sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

def cutout(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lo = np.minimum(r, b)
    # "magenta-ness": both red and blue high, green low. Purple (#592B89) and pink icing stay opaque.
    t = np.clip((lo - g - 90) / 110, 0, 1) * np.clip((lo - 110) / 60, 0, 1)
    alpha = 1 - t
    m = np.array([255, 0, 255], np.float32)
    al = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.where((alpha < 1)[..., None], (a - (1 - alpha)[..., None] * m) / al, a)  # remove the magenta spill on edges
    rgb = np.clip(rgb, 0, 255)
    return np.dstack([rgb, alpha * 255]).astype(np.uint8)

def load(name):
    return Image.fromarray(cutout(Image.open(os.path.join(src, name + '.png'))), 'RGBA')

def bbox(im):
    return im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()

def fit(im, w, h):
    s = min(w / im.width, h / im.height)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)

def save(im, name):
    p = os.path.join(out, name + '.webp')
    im.save(p, 'WEBP', quality=88, method=6, alpha_quality=95)
    print(f'{name:24s} {im.width}x{im.height} {os.path.getsize(p)//1024} KB')

# Chef: the four poses share one crop box so the feet and the scale never jump between frames.
chef = ['chef-idle', 'chef-marche1', 'chef-marche2', 'chef-saut']
imgs = [load(n) for n in chef]
bx = [bbox(i) for i in imgs]
box = (min(b[0] for b in bx), min(b[1] for b in bx), max(b[2] for b in bx), max(b[3] for b in bx))
for n, i in zip(chef, imgs):
    save(fit(i.crop(box), 400, 132), n)

def single(name, w, h, out_name=None, cut_bottom=0.0):
    # cut_bottom: fraction of the trimmed height removed at the bottom (drops the sand / rock islet the AI drew under a subject)
    i = load(name)
    b = bbox(i)
    b = (b[0], b[1], b[2], b[3] - round((b[3] - b[1]) * cut_bottom))
    i = i.crop(b)
    i = i.crop(bbox(i))
    save(fit(i, w, h), out_name or name)

single('boite-patisserie', 108, 108, 'boite')
for n in ['croissant', 'beignet', 'cupcake', 'part', 'cookie', 'tarte', 'flan', 'gateau', 'canele', 'chouquette', 'eclair',
          'macaron', 'madeleine', 'mille-feuille', 'pain-au-chocolat', 'piece-montee']:
    single(n, 84, 84, 'p-' + n)
single('goree-island', 520, 200, 'goree', 0.22)
single('monument-renaissance', 300, 380, 'monument')
single('phare-des-mamelles', 300, 240, 'phare')
single('pirogue', 220, 130, None, 0.30)
single('mosquee-divinite', 300, 290, 'mosquee', 0.14)
single('baobab', 300, 290, None, 0.16)
single('cocotier', 300, 290, None, 0.2)
single('car-rapide', 170, 160)
single('boutique-danis', 470, 400, 'boutique')

# Ground: full-width tile, cropped to the visible strip (grass top to bottom edge), still seamless left to right.
i = load('sol')
bb = bbox(i)
strip = i.crop((0, bb[1], i.width, bb[3]))
save(strip.resize((816, round(strip.height * 816 / strip.width)), Image.LANCZOS), 'sol')

# ---- Corniche batch (folder "new" next to the other PNGs): objects on magenta, plus seamless-ish background strips ----
new = os.path.join(src, 'new')
if os.path.isdir(new):
    src_main, src = src, new   # load() reads from `src`

    single('pirogue-mer', 330, 110, 'pirogue')            # replaces the old beached pirogue: hull cut flat at the waterline
    for n, k in [('voiture-taxi', 'car-taxi'), ('voiture-rouge', 'car-red'), ('voiture-blanche', 'car-white')]:
        single(n, 160, 68, k)
    single('palmier-seul', 190, 266, 'palmier')
    single('lampadaire', 40, 190, 'lampadaire')
    single('nuage-1', 260, 130)
    single('nuage-2', 280, 110)

    # The sun halo fades into the magenta, so a plain key would leave a pink ring: recover the opacity from the green channel instead.
    a = np.asarray(Image.open(os.path.join(src, 'soleil.png')).convert('RGB')).astype(np.float32)
    al = np.clip(a[..., 1] / 215.0, 0, 1)
    rgb = np.clip((a - (1 - al)[..., None] * np.array([255, 0, 255], np.float32)) / np.maximum(al, 1e-3)[..., None], 0, 255)
    sun = Image.fromarray(np.dstack([rgb, (al ** 1.1) * 255]).astype(np.uint8), 'RGBA')
    save(fit(sun, 240, 240), 'soleil')

    def strip(name, w, h, out_name=None):
        # Background strips fill the whole picture; they are squashed to the thin band they cover in the game and tiled mirrored (no seam).
        im = Image.open(os.path.join(src, name + '.png')).convert('RGB').resize((w, h), Image.LANCZOS)
        p = os.path.join(out, (out_name or name) + '.webp')
        im.save(p, 'WEBP', quality=86, method=6)
        print(f'{(out_name or name):24s} {w}x{h} {os.path.getsize(p)//1024} KB')
    strip('ciel', 1200, 300)
    strip('mer', 1200, 92)
    strip('plage', 800, 24)
    strip('route', 800, 68)
    strip('mur-rouge', 280, 44, 'mur')
    strip('promenade-rose', 720, 124, 'promenade')

# ---- Extra walking frames (folder "walking", JPEG or PNG): they share the exact crop box of the first four chef frames ----
walk = os.path.join(src_main if 'src_main' in dir() else src, 'walking')
if os.path.isdir(walk):
    def load_path(path):
        return Image.fromarray(cutout(Image.open(path)), 'RGBA')
    names = sorted(f for f in os.listdir(walk) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')))
    base = load('chef-marche2') if 'src_main' not in dir() else Image.fromarray(cutout(Image.open(os.path.join(src_main, 'chef-marche2.png'))), 'RGBA')
    seen = [np.asarray(base.getchannel('A')) > 127]
    n = 3
    for f in names:
        im = load_path(os.path.join(walk, f))
        m = np.asarray(im.getchannel('A')) > 127
        if any((m & s).sum() / max(1, (m | s).sum()) > 0.985 for s in seen):
            print(f'skipped {f}: same pose as an existing frame')
            continue
        seen.append(m)
        save(fit(im.crop(box), 400, 132), f'chef-marche{n}')
        n += 1
    print('walking frames:', n - 1)
