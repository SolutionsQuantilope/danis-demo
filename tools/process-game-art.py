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
