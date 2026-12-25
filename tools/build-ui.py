"""Crea las fuentes y los gráficos del menú (public/assets/fonts y public/assets/ui).

    pip install fonttools brotli pillow numpy
    python tools/build-ui.py

Fuentes: «MGS1 Codec», «MGS1 HUD» y «MGS1 Ammo», de Andrew Gleeson, con licencia CC BY-SA 4.0. Solo traen ASCII, así
que aquí se les añaden las letras y signos del español, y el em pasa de 1024 a 512: a 8 px, un píxel de la fuente es
un píxel. El resultado conserva la licencia. Los dibujos son propios: se calculan a baja resolución y se pasan a 15 bits
con tramado, como hacía la consola.
"""
import os, shutil
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables.ttProgram import Program
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'fonts')
FONTS = os.path.join(HERE, '../public/assets/fonts'); UI = os.path.join(HERE, '../public/assets/ui')
for d in (FONTS, UI): os.makedirs(d, exist_ok=True)
P = 64  # unidades por píxel

# ---------- fuentes ----------
def runs(rows, y0):  # filas de arriba abajo; y0: altura de la última
    out = []
    for i, r in enumerate(rows):
        y, x = y0 + len(rows) - 1 - i, 0
        while x < len(r):
            if r[x] == ' ': x += 1; continue
            x1 = x
            while x1 < len(r) and r[x1] != ' ': x1 += 1
            out.append((x, y, x1, y + 1)); x = x1
    return out

def build(src, out, name, marks, extra, alias):
    f = TTFont(os.path.join(SRC, src)); cmap, glyf, hmtx = f.getBestCmap(), f['glyf'], f['hmtx']; new = {}
    def base(ch):
        n = cmap[ord(ch)]; g = glyf[n]; adv, lsb = hmtx[n]; c, ends, flags = g.getCoordinates(glyf); dx = lsb - g.xMin
        return [(x + dx, y) for x, y in c], list(ends), adv
    def add(cp, pts, ends, adv):
        g = Glyph(); g.numberOfContours = len(ends); g.coordinates = GlyphCoordinates(pts); g.endPtsOfContours = ends; g.flags = bytearray([1] * len(pts)); g.program = Program(); g.program.fromBytecode(b'')
        n = 'uni%04X' % cp; f.setGlyphOrder(f.getGlyphOrder() + [n]) if n not in f.getGlyphOrder() else None; glyf[n] = g; g.recalcBounds(glyf); hmtx[n] = (adv, g.xMin); new[cp] = n
    def boxes(pts, ends, l, dx=0):
        for x0, y0, x1, y1 in l:
            x0, x1 = x0 + dx, x1 + dx; pts += [(x0 * P, y1 * P), (x1 * P, y1 * P), (x1 * P, y0 * P), (x0 * P, y0 * P)]; ends.append(len(pts) - 1)
    for mark, (rows, y0, pairs) in marks.items():
        for pair in pairs.split():
            pts, ends, adv = base(pair[0]); w = max(x for x, _ in pts) // P; x0 = min(x for x, _ in pts) // P; mw = max(map(len, rows)); boxes(pts, ends, runs(rows, y0), max(0, round((x0 + w - mw) / 2 + .01)))
            for ch in {pair[1], pair[1].lower()}: add(ord(ch), list(pts), list(ends), adv)
    for ch, rows, y0, adv in extra:
        pts, ends = [], []; boxes(pts, ends, runs(rows, y0)); add(ord(ch), pts, ends, adv * P)
    for a, b in (('¿', '?'), ('¡', '!')):
        if ord(b) in cmap and 'ñ' in ''.join(map(chr, new)):
            pts, ends, adv = base(b); w, h = max(x for x, _ in pts), max(y for _, y in pts); add(ord(a), [(w - x, h - y) for x, y in pts], ends, min(adv, w + P))
    for a, b in alias.items():
        if ord(b) in cmap and ord(a) not in cmap: new[ord(a)] = cmap[ord(b)]
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap.update({k: v for k, v in new.items() if k < 65536 or t.format == 12})
    f['cmap'].tables = [t for t in f['cmap'].tables if t.isUnicode()]
    f['head'].unitsPerEm = 512; top, low = (9 if marks else 7) * P, -2 * P
    f['hhea'].ascent = f['OS/2'].sTypoAscender = f['OS/2'].usWinAscent = top; f['hhea'].descent = f['OS/2'].sTypoDescender = low; f['OS/2'].usWinDescent = -low; f['hhea'].lineGap = f['OS/2'].sTypoLineGap = 0
    for n in f['name'].names:
        if n.nameID in (1, 3, 4): n.string = name
        if n.nameID == 10: n.string = 'MGS1 fonts by Andrew Gleeson (gleeson.itch.io/mgs1-fonts), CC BY-SA 4.0. Modified: Spanish and Latin-1 glyphs added, em size halved.'
    for t in ('DSIG',):
        if t in f: del f[t]
    f.save(os.path.join(FONTS, out + '.ttf')); f.flavor = 'woff2'; f.save(os.path.join(FONTS, out + '.woff2'))
    return os.path.join(FONTS, out + '.ttf')

ALIAS = {'\u00a0': ' ', '–': '-', '—': '-', '−': '-', '·': '•', '’': "'", '‘': "'", '“': '"', '”': '"', '✕': '❌', '«': '"', '»': '"'}
PAIRS = {'acute': 'AÁ EÉ IÍ OÓ UÚ YÝ', 'grave': 'AÀ EÈ IÌ OÒ UÙ', 'circ': 'AÂ EÊ IÎ OÔ UÛ', 'uml': 'AÄ EË IÏ OÖ UÜ', 'tilde': 'NÑ AÃ OÕ', 'ced': 'CÇ'}
CODEC = build('MGS1 Codec.ttf', 'codec', 'MGS1 Codec ES', {
    'acute': (['   ###', ' ###  '], 7, PAIRS['acute']), 'grave': (['###   ', '  ### '], 7, PAIRS['grave']), 'circ': (['  ##  ', '##  ##'], 7, PAIRS['circ']),
    'uml': (['##  ##'], 7, PAIRS['uml']), 'tilde': ([' ###  ##', '##  ### '], 7, PAIRS['tilde']), 'ced': (['  ##', '### '], -2, PAIRS['ced'])},
    [('…', ['## ## ##', '## ## ##'], 0, 9), ('◄', ['    ##', '  ####', '######', '######', '  ####', '    ##'], 0, 7), ('►', ['##    ', '####  ', '######', '######', '####  ', '##    '], 0, 7), ('°', ['####', '#  #', '####'], 3, 5), ('º', ['####', '#  #', '####'], 3, 5)], ALIAS)
HUD = build('MGS1 HUD.ttf', 'hud', 'MGS1 HUD ES', {
    'acute': (['  #', ' # '], 6, PAIRS['acute']), 'grave': (['#  ', ' # '], 6, PAIRS['grave']), 'circ': ([' # ', '# #'], 6, PAIRS['circ']),
    'uml': (['# #'], 6, PAIRS['uml']), 'tilde': ([' ## #', '#  # '], 6, PAIRS['tilde']), 'ced': (['  #', ' ##'], -2, PAIRS['ced'])},
    [('…', ['# # #'], 0, 6), ('◄', ['   #', ' ###', '####', ' ###', '   #'], 0, 5), ('►', ['#   ', '### ', '####', '### ', '#   '], 0, 5), ('▲', ['  #  ', '  #  ', ' ### ', ' ### ', '#####'], 0, 6), ('▼', ['#####', ' ### ', ' ### ', '  #  ', '  #  '], 0, 6),
     ('←', ['  #  ', ' #   ', '#####', ' #   ', '  #  '], 0, 6), ('→', ['  #  ', '   # ', '#####', '   # ', '  #  '], 0, 6), ('↑', ['  #  ', ' ### ', '# # #', '  #  ', '  #  '], 0, 6), ('↓', ['  #  ', '  #  ', '# # #', ' ### ', '  #  '], 0, 6), ('°', ['###', '# #', '###'], 2, 4), ('º', ['###', '# #', '###'], 2, 4)], ALIAS)
AMMO = build('MGS1 Ammo.ttf', 'ammo', 'MGS1 Ammo ES', {}, [(':', ['##', '##', '  ', '##', '##'], 1, 3), ('∞', ['### ###', '# ### #', '### ###'], 2, 8)], {})
shutil.copy(os.path.join(SRC, 'LICENSE.txt'), os.path.join(FONTS, 'LICENSE.txt'))

# ---------- dibujo ----------
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
def dith(h, w): return np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
def psx(a):  # de 0..1 a 15 bits con tramado ordenado
    h, w = a.shape[:2]; return (np.clip(np.floor(np.clip(a, 0, 1) * 31 + dith(h, w)[..., None]), 0, 31) * 255 / 31).astype(np.uint8)
def save(a, name, alpha=None):
    im = Image.fromarray(psx(a), 'RGB')
    if alpha is not None: im.putalpha(Image.fromarray((alpha * 255).astype(np.uint8), 'L'))
    else: im = im.quantize(256, dither=Image.Dither.NONE) if len(im.getcolors(1 << 20)) <= 256 else im
    im.save(os.path.join(UI, name), optimize=True)
def rgb(s): return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)]) / 255
rng = np.random.default_rng(3); NOISE = rng.random((256, 256))
def noise(u, v): return NOISE[np.floor(v).astype(int) % 256, np.floor(u).astype(int) % 256]
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def terrain(n=256):  # mapa topográfico en mosaico: fondo de los menús
    y, x = np.mgrid[0:n, 0:n] / n * 2 * np.pi; r = np.random.default_rng(11); z = np.zeros((n, n))
    for i in range(1, 5):
        for j in range(-4, 5): z += r.normal() / (i * i + j * j) ** .9 * np.sin(i * x + j * y + r.random() * 7)
    for j in range(1, 5): z += r.normal() / j ** 1.8 * np.sin(j * y + r.random() * 7)
    z = (z - z.min()) / (z.max() - z.min()); lv = np.floor(z * 13); edge = (lv != np.roll(lv, 1, 0)) | (lv != np.roll(lv, 1, 1)); top = np.maximum(lv, np.maximum(np.roll(lv, 1, 0), np.roll(lv, 1, 1))); main = edge & (top % 4 == 0)
    c = np.zeros((n, n, 3)) + rgb('050d0b') + (z ** 1.6)[..., None] * np.array([.02, .085, .068]); i = np.arange(n); g = np.zeros((n, n)); g[::32] = 1; g[:, ::32] = 1; c += g[..., None] * np.array([.008, .03, .025]); c = np.where(edge[..., None], c + np.array([.02, .085, .07]), c); c = np.where(main[..., None], c + np.array([.05, .1, .08]), c)
    for yy in range(32, n, 64):
        for xx in range(32, n, 64):
            for d in range(-2, 3): c[yy + d, xx] = c[yy, xx + d] = np.array([.14, .3, .25])
    save(c, 'plano.png')

def shutter(n=128):  # persiana metálica: fondo de la colección
    y, x = np.mgrid[0:n, 0:n]; s = (y % 16) / 16; v = .16 + .13 * np.sin(s * np.pi) ** 1.5 - .1 * (s > .9) + .05 * (s < .08); v += .03 * (noise(x / 3, y / 9) - .5) + .035 * (noise(x / 16, y / 32) - .5); v = np.where((x % 64 < 1), v * .5, v); rust = (noise(x / 5, y / 16) > .955) * (.25 + .5 * s); save((v[..., None] * np.array([.62, .84, .78]) * (1 - rust[..., None] * .5) + rust[..., None] * np.array([.12, .05, .02])) * .72, 'persiana.png')

def frame(name, hi, mid, lo, fill, alpha):  # marco de 24 × 24 en nueve partes, con las esquinas cortadas
    n = 24; a = np.zeros((n, n, 4))
    y, x = np.mgrid[0:n, 0:n]; cut = 4; dtl = x + y; dbr = (n - 1 - x) + (n - 1 - y); e = np.minimum(np.minimum(x, y), np.minimum(n - 1 - x, n - 1 - y)); inside = (dtl >= cut) & (dbr >= cut); e = np.minimum(e, np.minimum(dtl - cut, dbr - cut)); lit = (x + y) < n - 1
    a[..., :3] = rgb(fill); a[..., 3] = alpha
    for i, (c1, c2) in enumerate(((lo, lo), (hi, mid), (mid, lo))): m = e == i; a[m, :3] = np.where(lit[m][:, None], rgb(c1), rgb(c2)); a[m, 3] = 1
    m = e == 3; a[m, :3] = rgb('020504'); a[m, 3] = 1; a[~inside] = 0
    Image.fromarray((a * 255).astype(np.uint8), 'RGBA').save(os.path.join(UI, name), optimize=True)

def bar(name, c1, c2, w=224, h=16):  # cursor: degradado Gouraud que se deshace en puntos
    y, x = np.mgrid[0:h, 0:w]; k = x / w; a = rgb(c1) * (1 - k)[..., None] + rgb(c2) * k[..., None]; a = a * (1.12 - .34 * (y / h))[..., None]; a[0] = a[0] * 1.25; a[-1] = a[-1] * .6; save(a, name, ((1 - smooth(.6, 1, k)) > dith(h, w) * .98 + .01).astype(float))

def logo(text='GIBBED', k=4, tall=9):  # rótulo cromado, con grosor y goterones, como los títulos prerrenderizados
    f = ImageFont.truetype(CODEC, 8); w = int(f.getlength(text)); m = Image.new('L', (w, 6)); dr = ImageDraw.Draw(m); dr.fontmode = '1'; dr.text((0, 6), text, font=f, fill=255, anchor='ls'); small = np.asarray(m) > 0
    top, cap, pad = 2, 6 * tall, 20; H, W = top + cap + 20, w * k + pad * 2; m = np.zeros((H, W), bool); m[top:top + cap, pad:pad + w * k] = np.repeat(np.repeat(small, tall, 0), k, 1)
    y, x = np.mgrid[0:H, 0:W]; sh = np.zeros_like(m)
    for i in range(H): sh[i] = np.roll(m[i], (cap - i) // 6)
    r = np.random.default_rng(5); face = sh.copy(); drip = np.zeros_like(sh); foot = np.where(sh[top + cap - 1])[0]
    for c in foot[(foot > pad) & (r.random(len(foot)) < .13)]:  # goterones desde el pie de las letras
        n = int(r.integers(3, 15)); drip[top + cap:top + cap + n, c:c + 2] = 1; drip[top + cap + n - 2:top + cap + n + 1, c - 1:c + 3] = 1
    sh = sh | drip
    a = np.zeros((H + 8, W + 8, 3)); al = np.zeros((H + 8, W + 8))
    def lay(mask, dx, dy, col): h, w = mask.shape; v = a[dy:dy + h, dx:dx + w]; v[mask] = col[mask] if isinstance(col, np.ndarray) and col.ndim == 3 else col; al[dy:dy + h, dx:dx + w][mask] = 1
    for i in range(6, 0, -1):
        for ex, ey in ((-1, 0), (1, 0), (0, 1), (0, -1)) if i == 6 else ((0, 0),): lay(face, 1 + i + ex, 1 + i + ey, rgb('050202') if i == 6 else rgb('5e0d0a') * (1.25 - i * .14))
    for ex, ey in ((-1, 0), (0, -1), (1, 0), (0, 1)): lay(sh, 1 + ex, 1 + ey, rgb('050202'))
    stops = [(0, 'ffffff'), (.26, 'e6dcc4'), (.44, '9a7f6a'), (.5, '2a0806'), (.56, '8f140e'), (.74, 'e8281a'), (.9, 'ff6a4a'), (1, 'c41a10')]; t = np.clip((y - top) / cap, 0, 1); g = np.stack([np.interp(t, [q[0] for q in stops], [rgb(q[1])[i] for q in stops]) for i in range(3)], -1)
    lip = face & ~np.roll(face, 1, 0); g[lip] = np.where((t[lip] < .5)[:, None], 1, rgb('ffb09a')); g[drip & ~face] = rgb('c41a10'); lay(sh, 1, 1, g)
    ys, xs = np.where(al > 0); a, al = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], al[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; save(a, 'logo.png', al); print('logo', a.shape[1], a.shape[0])

def crate(w=72, h=64):  # caja de madera con precinto amarillo
    S = 3; y, x = np.mgrid[0:h * S, 0:w * S]; X, Y = (x / S - w / 2) / 25, -(y / S - h / 2 - 1) / 25; a, b = .72, .5; fwd = np.array([np.sin(a) * np.cos(b), -np.sin(b), np.cos(a) * np.cos(b)]); right = np.array([np.cos(a), 0, -np.sin(a)]); up = np.cross(fwd, right); o = X[..., None] * right + Y[..., None] * up - fwd * 6; t0 = (-np.sign(fwd) * 0.82 * np.array([1, .86, 1]) - o) / fwd; ax = t0.argmax(-1); t = t0.max(-1); p = o + fwd * t[..., None]; hit = np.all(np.abs(p) <= .82 * np.array([1, .86, 1]) + 1e-4, -1)
    uv = np.where((ax == 1)[..., None], p[..., [0, 2]], np.where((ax == 0)[..., None], p[..., [2, 1]], p[..., [0, 1]])); u, v = uv[..., 0] / .82, uv[..., 1] / np.where(ax == 1, .82, .82 * .86); pl = ((v + 1) * 2.5) % 1; wood = .62 + .2 * noise(u * 5, v * 34) - .34 * (pl < .1); edge = (np.abs(u) > .8) | (np.abs(v) > .8); wood = np.where(edge, .8 + .1 * noise(u * 20, v * 20), wood); wood = np.where((np.abs(np.abs(u) - .8) < .035) | (np.abs(np.abs(v) - .8) < .035), .28, wood)
    c = wood[..., None] * np.array([.78, .52, .26]); tape = (np.abs(u) < .2) & ((ax == 1) | (v > -.8)); c = np.where(tape[..., None], np.where((((u + v) * 5) % 1 < .5)[..., None], rgb('e0b92e'), rgb('17150c')), c); c = c * np.array([.62, 1.25, .95])[ax][..., None]; m = hit.reshape(h, S, w, S).mean((1, 3)) > .5; c = np.where(hit[..., None], c, 0).reshape(h, S, w, S, 3).mean((1, 3)); save(c, 'caja.png', m.astype(float))

terrain(); shutter(); logo(); crate()
frame('marco.png', '9fd8c2', '4a7f6f', '1b332c', '050d0b', .93); frame('marco-on.png', 'ffe98a', 'c79a1c', '4a3a08', '1a1708', .92); frame('casilla.png', '35584d', '1f3831', '0c1916', '0a1613', .92)
bar('cursor.png', 'f4cf45', 'a8801a'); bar('cinta.png', '2f6a59', '0d211c')
for f in ('codec', 'hud', 'ammo'): os.remove(os.path.join(FONTS, f + '.ttf')) if f != 'x' and not os.environ.get('TTF') else None
