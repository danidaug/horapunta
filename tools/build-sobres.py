"""Prepara los sobres de la colección: de source-models/sobres/*.png a public/assets/ui/sobre-*.webp.

    pip install pillow numpy
    python tools/build-sobres.py

Los dibujos (540 × 860, con el fondo transparente) no se tocan. Para la página en inglés se hace una copia (…-en.webp)
con la banda de las rarezas escrita en inglés, con la misma letra y los mismos colores.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '../source-models/sobres'); UI = os.path.join(HERE, '../public/assets/ui'); FONT = os.path.join(HERE, 'fonts/MGS1 Codec.ttf')
Y0, Y1, INK = 688, 766, (12, 6, 16)  # la banda, entre sus dos rayas; el borde de las letras
COL = {'comun': (0x96, 0xc8, 0xb8), 'raro': (0x5f, 0xb0, 0xf2), 'epico': (0xd6, 0x7b, 0xf2), 'legendario': (0xff, 0xae, 0x3a)}
PACKS = {  # rareza, palabra y tamaño de cada lado; dónde están las flechas en el dibujo
    'azul': (('comun', 'COMMON', 3), ('raro', 'RARE', 6), (221, 270)), 'morado': (('raro', 'RARE', 4), ('epico', 'EPIC', 6), (194, 242)), 'legendario': (('epico', 'EPIC', 3), ('legendario', 'LEGENDARY', 4), (134, 184))}

def word(t, k):
    f = ImageFont.truetype(FONT, 16); m = Image.new('L', (400, 40)); d = ImageDraw.Draw(m); d.fontmode = '1'; d.text((8, 28), t, font=f, fill=255, anchor='ls'); return np.kron(np.asarray(m.crop(m.getbbox())) > 0, np.ones((k, k), bool))

def english(im, a, b, arrows):
    c = np.asarray(im).copy(); up, down = c[688:690].mean(0), c[764:766].mean(0); k = np.linspace(0, 1, Y1 - Y0)[:, None, None]; band = up * (1 - k) + down * k; band[..., 3] = 255
    x0, x1 = arrows; cut = c[Y0:Y1, x0:x1].copy(); near = lambda q: np.abs(cut[..., :3].astype(int) - q).max(-1) < 34; mask = near(COL[a[0]]) | near(COL[b[0]]) | (np.abs(cut[..., :3].astype(int) - INK).max(-1) < 14)
    c[Y0:Y1] = band.round(); A, B = word(a[1], a[2]), word(b[1], b[2]); aw = x1 - x0; w = A.shape[1] + aw + B.shape[1] + 12; x = (540 - w) // 2
    def put(m, x, foot, col):
        h, l = m.shape; big = np.zeros((h + 10, l + 8), bool); big[4:4 + h, 4:4 + l] = m; edge = np.zeros_like(big)
        for dy in range(-2, 5):
            for dx in (-2, -1, 0, 1, 2):
                if abs(dx) + max(0, -dy) < 4: edge |= np.roll(big, (dy, dx), (0, 1))
        s = c[foot - h - 4:foot + 6, x - 4:x + l + 4]; s[edge, :3] = INK; s[big, :3] = col
    put(A, x, 749, COL[a[0]]); x += A.shape[1] + 4; s = c[Y0:Y1, x:x + aw]; s[mask] = cut[mask]; put(B, x + aw + 8, 752 if b[2] > 4 else 751, COL[b[0]]); return Image.fromarray(c)

def main():
    for n, p in PACKS.items():
        im = Image.open(os.path.join(SRC, n + '.png')).convert('RGBA')
        for tail, i in (('', im), ('-en', english(im, *p))): f = os.path.join(UI, f'sobre-{n}{tail}.webp'); i.save(f, lossless=True, method=6); print(os.path.basename(f), os.path.getsize(f) // 1024, 'KB')

if __name__ == '__main__': main()
