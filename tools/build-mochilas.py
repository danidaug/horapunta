# Modela el jetpack, el tanque de gasolina y el cepo a partir de sus láminas de source-models/armas, y los guarda como .glb en public/assets/models.
#   python tools/build-mochilas.py            (necesita numpy y opencv-python)
# Las láminas están en perspectiva: cada cara se endereza por separado y se coloca en una textura común. Aquí las medidas son metros, con el
# origen entre los hombros de quien lo lleva: x a su derecha, y hacia arriba, z hacia atrás.
import importlib.util, math, os, sys
import cv2, numpy as np
spec = importlib.util.spec_from_file_location('armas', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build-weapons.py')); A = importlib.util.module_from_spec(spec); spec.loader.exec_module(A)
cos, sin, pi = math.cos, math.sin, math.pi

class Atlas:
    """Caras enderezadas, una al lado de otra. at[nombre] = (u, v, ancho, alto)."""
    def __init__(s, name, W=1024, H=1024): s.src = cv2.imread(os.path.join(A.SRC, name + '.jpg')); s.img = np.full((H, W, 3), 90, np.uint8); s.at = {}; s.x = s.y = s.h = 0
    def put(s, name, g):
        h, w = g.shape[:2]; p = 4
        if s.x + w + 2 * p > s.img.shape[1]: s.x = 0; s.y += s.h; s.h = 0
        assert s.y + h + 2 * p <= s.img.shape[0], 'no cabe ' + name
        s.img[s.y:s.y + h + 2 * p, s.x:s.x + w + 2 * p] = cv2.copyMakeBorder(g, p, p, p, p, cv2.BORDER_REPLICATE); s.at[name] = (s.x + p, s.y + p, w, h); s.x += w + 2 * p; s.h = max(s.h, h + 2 * p)
    def loft(s, name, rows, w, hs, flip=False):
        """rows: líneas de la lámina, de arriba abajo, cada una de izquierda a derecha; hs: alto de cada tramo en la textura; flip: solo se ve la mitad y la otra es su reflejo."""
        n = w // 2 if flip else w; t = np.linspace(0, 1, n); L = []
        for r in rows: r = np.array(r, float); u = r[:, 0]; k = (u - u[0]) / (u[-1] - u[0]) if abs(u[-1] - u[0]) > 1 else np.linspace(0, 1, len(r)); L.append(np.stack([np.interp(t, k, r[:, 0]), np.interp(t, k, r[:, 1])], 1))
        m = np.concatenate([a[None] + (b - a)[None] * (np.arange(h) / h)[:, None, None] for a, b, h in zip(L, L[1:], hs)]).astype(np.float32); g = cv2.remap(s.src, m[..., 0], m[..., 1], cv2.INTER_LINEAR); s.put(name, np.concatenate([g, g[:, ::-1]], 1) if flip else g)
    def quad(s, name, q, w, h): M = cv2.getPerspectiveTransform(np.float32(q), np.float32([(0, 0), (w, 0), (w, h), (0, h)])); s.put(name, cv2.warpPerspective(s.src, M, (w, h), flags=cv2.INTER_LINEAR))
    def plain(s, name, c, w=24, h=24):
        """Color liso con algo de grano; c en RGB."""
        r = np.random.default_rng(len(s.at)); s.put(name, np.clip(np.array(c[::-1])[None, None] + r.integers(-1, 2, (h // 4, w // 4, 1)).repeat(4, 0).repeat(4, 1) * 6, 0, 255).astype(np.uint8))

class Pack(A.Model):
    def __init__(s, name, atlas, size=512): super().__init__(name, atlas.img, 1, at=(0, 0, 0), size=size); s.img = atlas.img; s.a = atlas.at
    def P(s, x, y, z): return (x, y, z)
    def T(s, name, a, b): u, v, w, h = s.a[name]; return s.uv(u + .5 + a * (w - 1), v + .5 + b * (h - 1))
    def face(s, part, p, name, out=None, r=(0, 0, 1, 1)): a, b, c, d = r; s.quad(part, p, [s.T(name, a, b), s.T(name, c, b), s.T(name, c, d), s.T(name, a, d)], out)
    def turned(s, part, x, z, rings, name, n=10, face=0, smooth=False):
        """Pieza de revolución de pie. rings: (y, radio, t), t es la altura en la textura; la cara vista de la lámina queda hacia atrás y hacia delante."""
        W = [(k + .5) / n * 2 * pi for k in range(n + 1)]; at = lambda r, a: (x + sin(a) * r[1], r[0], z + cos(a) * r[1]); tx = lambda r, a: s.T(name, .5 + .5 * sin(a + face) * .97, r[2])
        for r, q in zip(rings, rings[1:]):
            for a, b in zip(W, W[1:]):
                m = (a + b) / 2; dy = r[0] - q[0]; o = (sin(m), (q[1] - r[1]) / (abs(dy) or 1e-6) * (1 if dy > 0 else -1), cos(m)); s.quad(part, [at(r, a), at(q, a), at(q, b), at(r, b)], [tx(r, a), tx(q, a), tx(q, b), tx(r, b)], o)
    def disc(s, part, x, y, z, r, name, up, n=10, k=1):
        W = [(k2 + .5) / n * 2 * pi for k2 in range(n + 1)]; f = lambda a: s.T(name, .5 + .48 * k * sin(a), .5 + .48 * k * cos(a))
        for a, b in zip(W, W[1:]): s.tri(part, [(x, y, z), (x + sin(a) * r, y, z + cos(a) * r), (x + sin(b) * r, y, z + cos(b) * r)], [s.T(name, .5, .5), f(a), f(b)], (0, up, 0))
    def brick(s, part, c, h, name, faces=None, turn=0, tilt=0):
        """Caja de centro c y medias medidas h. faces: textura por cara (+x -x +y -y +z -z); turn: giro sobre el eje de pie; tilt: sobre el eje x."""
        def g(p): x, y, z = (a * b for a, b in zip(p, h)); y, z = y * cos(tilt) - z * sin(tilt), y * sin(tilt) + z * cos(tilt); return (c[0] + x * cos(turn) + z * sin(turn), c[1] + y, c[2] - x * sin(turn) + z * cos(turn))
        for k, (o, l) in enumerate((((1, 0, 0), [(1, 1, 1), (1, 1, -1), (1, -1, -1), (1, -1, 1)]), ((-1, 0, 0), [(-1, 1, -1), (-1, 1, 1), (-1, -1, 1), (-1, -1, -1)]), ((0, 1, 0), [(-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1)]), ((0, -1, 0), [(-1, -1, 1), (1, -1, 1), (1, -1, -1), (-1, -1, -1)]), ((0, 0, 1), [(-1, 1, 1), (1, 1, 1), (1, -1, 1), (-1, -1, 1)]), ((0, 0, -1), [(1, 1, -1), (-1, 1, -1), (-1, -1, -1), (1, -1, -1)]))):
            q = np.array(g(o)) - np.array(g((0, 0, 0))); f = (faces or {}).get(k, name); s.face(part, [g(p) for p in l], *(f if isinstance(f, tuple) else (f,))[:1], tuple(q), *(f[1:] if isinstance(f, tuple) else ()))
    def pipe(s, part, path, r, name, n=6, rep=1, ends=None):
        """Tubo por una lista de puntos, con la textura a lo largo; las caras de arriba cogen la parte clara de la lámina."""
        Q = [np.array(p, float) for p in path]; R = list(r) if isinstance(r, (list, tuple)) else [r] * len(Q); rows = []; ref = None
        for i, q in enumerate(Q):
            d = Q[min(len(Q) - 1, i + 1)] - Q[max(0, i - 1)]; d /= np.linalg.norm(d); a = np.cross(d, (0, 1, 0)) if ref is None else ref - d * (ref @ d)
            if np.linalg.norm(a) < 1e-3: a = np.cross(d, (1, 0, 0))
            a /= np.linalg.norm(a); ref = a; b = np.cross(a, d); rows.append([(q + (a * cos(t) + b * sin(t)) * R[i], t) for t in ((k + .5) / n * 2 * pi for k in range(n + 1))])
        L = [0]; [L.append(L[-1] + float(np.linalg.norm(b - a))) for a, b in zip(Q, Q[1:])]; T = lambda i, t: s.T(name, (lambda v: v - math.floor(v) if v != rep else 1)(L[i] / L[-1] * rep), .5 - .46 * sin(t))
        for i in range(len(Q) - 1):
            for k in range(n):
                g = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]]; e = [L[i] / L[-1] * rep, L[i + 1] / L[-1] * rep]; f = math.floor(e[0] + 1e-6); t = [s.T(name, min(1, e[j] - f), .5 - .46 * sin(z[1])) for j, z in zip((0, 1, 1, 0), g)]; s.quad(part, [tuple(z[0]) for z in g], t, tuple(g[0][0] + g[2][0] - Q[i] - Q[i + 1]))
        for i, e, d in ((0, 0, Q[0] - Q[1]), (-1, 1, Q[-1] - Q[-2])):
            for k in range(1, n - 1): s.tri(part, [tuple(rows[i][j][0]) for j in (0, k, k + 1)], [s.T(ends or name, .5 + .4 * sin(j), .5 + .4 * cos(j)) for j in (0, k, k + 1)], tuple(d))
    def strap(s, part, path, w, name, th=.006, rep=1, side=(1, 0, 0)):
        """Correa plana: path son puntos (x, y, z); side: hacia dónde va su ancho (o uno por punto)."""
        Q = [np.array(p, float) for p in path]; D = [np.array(d, float) for d in side] if isinstance(side[0], (tuple, list)) else [np.array(side, float)] * len(Q); L = [0]; [L.append(L[-1] + float(np.linalg.norm(b - a))) for a, b in zip(Q, Q[1:])]; rows = []
        for i, q in enumerate(Q):
            d = Q[min(len(Q) - 1, i + 1)] - Q[max(0, i - 1)]; d /= np.linalg.norm(d); a = D[i] - d * (D[i] @ d); a /= np.linalg.norm(a); o = np.cross(a, d); rows.append([q - a * w + o * th, q + a * w + o * th, q + a * w - o * th, q - a * w - o * th])
        for i in range(len(Q) - 1):
            e0 = L[i] / L[-1] * rep; f = math.floor(e0 + 1e-6); e1 = min(1, L[i + 1] / L[-1] * rep - f); e0 -= f; c = (Q[i] + Q[i + 1]) / 2
            for j in range(4): k = (j + 1) % 4; p = [rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]]; u = [(0, 1), (1, .94), (1, 0), (0, .06)][j]; s.quad(part, [tuple(z) for z in p], [s.T(name, u[0], e0), s.T(name, u[1], e0), s.T(name, u[1], e1), s.T(name, u[0], e1)], tuple(sum(p) / 4 - c))
        for r, d in ((rows[0], Q[0] - Q[1]), (rows[-1], Q[-1] - Q[-2])): s.quad(part, [tuple(z) for z in r], [s.T(name, 0, 0)] * 4, tuple(d))
    def moved(s, src, dst, f):
        """Copia las piezas src en dst, llevadas por f."""
        for part in src: s.parts.setdefault(dst, []).extend([([tuple(f(np.array(q, float) )) for q in p], t, [tuple(f(np.array(k, float)) - f(np.zeros(3))) for k in n]) for p, t, n in s.parts[part]])
    def node(s, part, p): s.piv[part] = p

def jetpack():
    a = Atlas('jetpack'); D = lambda l: [(x / 2 + 50, y / 2 + 80) for x, y in l]  # medidas tomadas sobre las ampliaciones al doble
    a.loft('motor', [D([(110, 120), (150, 130), (250, 134), (330, 126), (368, 112)]), D([(52, 332), (135, 354), (245, 355), (385, 340), (448, 316)]), D([(57, 426), (110, 442), (245, 446), (400, 432), (458, 408)]), D([(92, 736), (165, 750), (260, 752), (380, 736), (462, 706)])], 220, (110, 48, 150))
    a.loft('motor2', [D([(168, 772), (290, 774)]), D([(174, 1036), (288, 1048)])], 220, (140,), True)
    a.loft('franja', [D([(138, 1178), (200, 1188), (300, 1192), (400, 1180), (455, 1166)]), D([(138, 1210), (175, 1238), (300, 1252), (400, 1242), (464, 1216)])], 220, (44,)); a.loft('tobera', [D([(178, 1262), (300, 1276), (410, 1262), (456, 1240)]), D([(222, 1366), (255, 1396), (390, 1396), (436, 1362)])], 220, (90,))
    a.loft('cupula', [D([(560, 146), (612, 160), (715, 164), (785, 148)]), D([(478, 246), (545, 262), (725, 268), (862, 244)]), D([(478, 362), (560, 378), (700, 384), (860, 354)])], 200, (60, 66)); a.loft('aro', [D([(484, 390), (625, 402)]), D([(490, 426), (625, 440)])], 200, (34,), True); a.quad('cuello', D([(616, 122), (724, 122), (724, 146), (616, 146)]), 60, 16)
    a.loft('panel', [D([(712, 540), (766, 540)]), D([(712, 1012), (806, 988)])], 200, (260,), True); a.quad('caja', D([(530, 556), (682, 552), (682, 800), (530, 808)]), 110, 170); a.quad('aleta', D([(68, 860), (106, 760), (118, 1136), (68, 1150)]), 40, 160)
    a.loft('correa', [D([(756, 466), (820, 476)]), D([(790, 580), (854, 590)]), D([(820, 662), (876, 664)]), D([(840, 772), (882, 770)])], 48, (56, 50, 70)); a.quad('hebilla', D([(832, 790), (908, 774), (912, 872), (832, 888)]), 44, 48); a.quad('punta', D([(846, 906), (894, 888), (926, 1040), (882, 1064)]), 48, 80)
    a.quad('cinto', D([(735, 1150), (992, 1160), (992, 1240), (735, 1236)]), 130, 42); a.quad('brazo', D([(496, 1080), (670, 1328), (606, 1380), (436, 1094)]), 200, 60); E = lambda l: [(x / 2 + 340, y / 2 + 480) for x, y in l]
    a.quad('anillo', E([(300, 700), (345, 680), (365, 810), (292, 790)]), 36, 60); a.quad('base', E([(520, 836), (612, 800), (600, 890), (524, 900)]), 60, 60); a.quad('empu', E([(582, 506), (632, 500), (594, 782), (532, 806)]), 44, 170); a.quad('costado', E([(500, 580), (572, 512), (528, 804), (464, 770)]), 50, 170)
    a.quad('botones', E([(530, 362), (634, 350), (650, 470), (560, 490)]), 80, 80); a.quad('botones2', E([(1106, 148), (1178, 112), (1210, 205), (1136, 238)]), 80, 80); a.quad('cabeza', E([(462, 352), (520, 362), (540, 480), (456, 434)]), 60, 60); a.quad('cobre', D([(612, 1050), (640, 1040), (632, 1200), (606, 1200)]), 24, 100); a.quad('negro', D([(445, 270), (470, 262), (546, 470), (524, 480)]), 24, 100)
    a.plain('rojo', (128, 30, 26)); a.plain('hueco', (18, 18, 18)); a.plain('hierro', (66, 66, 64))
    m = Pack('jetpack', a); Z = .235  # Z: el centro de la mochila, por detrás de los hombros
    for x in (-1, 1): # los dos motores
        X = x * .2; m.turned('body', X, Z + .02, [(.17, .058, 0), (.075, .098, .36), (.03, .1, .52), (-.12, .1, 1)], 'motor', 10); m.turned('body', X, Z + .02, [(-.12, .1, 0), (-.3, .092, 1)], 'motor2', 10); m.turned('body', X, Z + .02, [(-.3, .094, 0), (-.345, .09, 1)], 'franja', 10); m.turned('body', X, Z + .02, [(-.345, .08, 0), (-.42, .05, 1)], 'tobera', 10)
        m.disc('body', X, .168, Z + .02, .058, 'hueco', 1); m.turned('body', X, Z + .02, [(.17, .058, .02), (.174, .05, .06), (.12, .046, .02)], 'motor', 10); m.disc('body', X, .125, Z + .02, .048, 'hueco', 1); m.disc('body', X, -.419, Z + .02, .05, 'hueco', -1)
        F = [(x * .295, -.1), (x * .325, -.14), (x * .325, -.31), (x * .29, -.33)] # aleta de fuera
        for d in (-1, 1): m.quad('body', [(u, v, Z + .02 + d * .008) for u, v in F], [m.T('aleta', *t) for t in ((.9, 0), (0, .3), (0, 1), (.9, 1))], (0, 0, d))
        for p, q in zip(F, F[1:] + F[:1]): m.quad('body', [(*p, Z + .012), (*q, Z + .012), (*q, Z + .028), (*p, Z + .028)], [m.T('aleta', 0, 0)] * 4, tuple(np.array([(p[0] + q[0]) / 2 - x * .305, (p[1] + q[1]) / 2 + .22, 0])))
        m.pipe('body', [(x * .33, -.285, Z + .02), (x * .27, -.292, Z + .12), (x * .16, -.292, Z + .13), (x * .07, -.27, Z + .07)], .012, 'negro', 5, 2)
    m.turned('body', 0, Z, [(.15, .035, 0), (.12, .04, 1)], 'cuello', 8); m.disc('body', 0, .15, Z, .035, 'cuello', 1, 8); m.turned('body', 0, Z, [(.12, .042, 0), (.05, .1, .47), (-.01, .1, 1)], 'cupula', 10); m.turned('body', 0, Z, [(-.005, .104, 0), (-.045, .104, 1)], 'aro', 10); m.turned('body', 0, Z, [(-.045, .094, .53), (-.34, .09, .98), (-.375, .06, .98)], 'motor', 10); m.disc('body', 0, -.37, Z, .062, 'hierro', -1)
    m.brick('body', (0, .175, Z), (.013, .028, .013), 'panel'); m.brick('body', (0, .19, Z), (.03, .011, .011), 'panel')
    for x, t in ((-1, 'negro'), (1, 'cobre')): m.pipe('body', [(x * .02, .19, Z), (x * .07, .185, Z + .01), (x * .115, .13, Z + .03), (x * .118, .03, Z + .05), (x * .1, -.08, Z + .085), (x * .085, -.13, Z + .1)], .0095, t, 5, 2)
    m.brick('body', (-.05, -.2, Z + .105), (.045, .075, .028), 'caja'); m.brick('body', (.055, -.2, Z + .1), (.035, .06, .024), 'caja')
    m.pipe('body', [(-.05, -.27, Z + .11), (-.045, -.33, Z + .125), (.02, -.36, Z + .11), (.07, -.32, Z + .115), (.06, -.255, Z + .1)], .009, 'cobre', 5, 2); m.pipe('body', [(-.075, -.27, Z + .1), (-.1, -.34, Z + .09), (-.02, -.39, Z + .08), (.09, -.36, Z + .08), (.1, -.27, Z + .07)], .008, 'negro', 5, 2)
    m.brick('body', (0, -.17, Z - .098), (.11, .19, .012), 'panel', {k: ('panel', (.1, .1, .3, .3)) for k in (0, 1, 2, 3)})
    for x in (-1, 1): # correas de los hombros, con su hebilla y la punta colgando, y las que vuelven por debajo del brazo
        m.strap('body', [(x * .085, .0, Z - .09), (x * .095, .082, .1), (x * .1, .1, .02), (x * .1, .07, -.07), (x * .1, -.02, -.128), (x * .1, -.14, -.142)], .026, 'correa', rep=2, side=(x, 0, 0)); m.brick('body', (x * .1, -.15, -.146), (.031, .03, .008), 'hierro', {5: 'hebilla'}); m.strap('body', [(x * .1, -.17, -.145), (x * .102, -.25, -.142)], .024, 'punta', side=(x, 0, 0))
        m.strap('body', [(x * .1, -.16, -.138), (x * .14, -.24, -.1), (x * .175, -.3, 0), (x * .14, -.32, .1), (x * .09, -.33, Z - .09)], .018, 'correa', rep=2, side=[(x, .4, 0), (.3 * x, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)])
    B = [(.0, .135), (.1, .12), (.172, .04), (.165, -.06), (.09, -.132), (0, -.145)]; m.strap('body', [(-u, -.43, w) for u, w in B] + [(u, -.43, w) for u, w in B[-2::-1]], .024, 'cinto', rep=4, side=(0, 1, 0)); m.brick('body', (0, -.43, -.152), (.034, .03, .008), 'hierro', {5: 'hebilla'})
    for x in (-1, 1): # los brazos articulados, que no se mueven, y los mandos, que giran sobre su base
        s = 'R' if x > 0 else 'L'; m.brick('brazo' + s, (x * .27, -.235, Z + .01), (.03, .032, .032), 'base'); m.pipe('brazo' + s, [(x * .28, -.235, Z), (x * .318, -.25, .14), (x * .33, -.3, .02), (x * .318, -.345, -.1), (x * .3, -.365, -.21), (x * .292, -.37, -.265)], [.024, .025, .024, .022, .02, .02], 'brazo', 7)
        m.pipe('brazo' + s, [(x * .294, -.369, -.25), (x * .29, -.371, -.285)], .028, 'anillo', 7); m.pipe('brazo' + s, [(x * .29, -.371, -.28), (x * .285, -.372, -.32)], .019, 'base', 6); m.brick('brazo' + s, (x * .28, -.372, -.352), (.027, .02, .036), 'base')
        k = 'mando' + s; X, Y, W = x * .28, -.356, -.356; m.node(k, (X, Y, W)); lean = .16; at = lambda h, d=0: (X, Y + h * cos(lean) + d * sin(lean), W - h * sin(lean) + d * cos(lean)); F = {4: 'empu', 5: 'costado', 0: 'costado', 1: 'costado'}
        m.brick(k, at(.052), (.0165, .058, .02), 'costado', F, tilt=-lean); m.brick(k, at(.006), (.021, .01, .025), 'base', tilt=-lean) # empuñadura
        m.brick(k, at(.128, -.004), (.024, .026, .032), 'cabeza', {4: 'botones' if x < 0 else 'botones2', 2: 'cabeza'}, tilt=-lean - .3)
        for u, h, t in ((-.009, .137, 'panel'), (.009, .137, 'rojo'), (.0, .12, 'panel')): m.brick(k, (X + u, at(h)[1] + .002, at(h, .03)[2] + .004), (.0062, .0062, .006), t, tilt=-lean - .3)
        g = 'gatillo' + s; m.node(g, at(.1, -.022)); m.brick(g, at(.087, -.03), (.0065, .017, .009), 'rojo', tilt=-lean + .25)
    m.info['stick'] = [.28, -.356, -.356]; m.info['jet'] = [.2, -.42, Z + .02]; m.save((0, -.2, -.4), (-.28, -.3, -.36))

def gasolina():
    a = Atlas('gasolina'); D = lambda l: [(x / 2 + 190, y / 2 + 90) for x, y in l]; src = a.src.copy()
    a.loft('chapa', [D([(330, 184), (420, 222), (520, 262), (640, 280), (780, 245), (900, 222), (1000, 206), (1070, 180)]), D([(316, 246), (420, 288), (450, 312), (520, 327), (640, 336), (780, 301), (900, 276), (1000, 262), (1082, 236)]), D([(316, 454), (370, 500), (530, 545), (700, 556), (850, 540), (1000, 492), (1086, 462)]), D([(318, 858), (420, 932), (520, 980), (620, 990), (700, 985), (850, 960), (950, 924), (1090, 876)]), D([(336, 1060), (420, 1132), (550, 1192), (660, 1198), (740, 1190), (880, 1150), (980, 1092), (1080, 1000)])], 420, (30, 110, 205, 105))
    a.quad('tapon', D([(610, 84), (782, 84), (782, 144), (610, 144)]), 90, 34); a.quad('tapa', D([(630, 58), (760, 58), (760, 80), (630, 80)]), 40, 30); a.quad('arriba', D([(820, 170), (980, 95), (1040, 150), (930, 205)]), 80, 60); a.quad('rojo', D([(520, 640), (680, 650), (680, 920), (640, 940)]), 60, 80)
    a.loft('correa', [D([(624, 262), (686, 262)]), D([(684, 400), (738, 400)]), D([(710, 560), (764, 560)]), D([(712, 765), (766, 765)])], 48, (70, 80, 90)); a.quad('hebilla', D([(700, 806), (794, 790), (790, 902), (696, 918)]), 48, 56); a.quad('punta', D([(706, 926), (776, 912), (792, 1140), (730, 1152)]), 44, 90); a.quad('tuerca', D([(352, 1030), (392, 1010), (400, 1070), (360, 1100)]), 30, 40); a.quad('goma', [(286, 700), (300, 700), (306, 790), (290, 790)], 30, 90)
    k = 2; u0, v0, w, h = 536, 756, 344, 196; g = cv2.resize(A.fill(src[v0:v0 + h, u0:u0 + w], 150), None, fx=k, fy=k, interpolation=cv2.INTER_LINEAR); a.x = 1024; a.put('pistola', g); ox, oy = a.at['pistola'][:2]; q = lambda *l: [((x - u0) * k + ox, (y - v0) * k + oy) for x, y in l] # la pistola se traza sobre la lámina
    m = Pack('gasolina', a); K = .00052; c = q((612, 850))[0]; N = A.Model('n', a.img, K, c, 'right', at=(0, -.02, .06)); N.img = a.img; N.parts = m.parts; at = lambda *l: [N.P(*z, 0) for z in q(*l)]
    N.prism(q((636, 795), (665, 781), (712, 770), (727, 788), (741, 806), (741, 825), (737, 858), (714, 874), (690, 850), (660, 826), (636, 812)), 21 * k, 6 * k); N.lathe(q((0, 806))[0][1], [(q((x, 0))[0][0], r * k, q((0, 789))[0][1], q((0, 824))[0][1]) for x, r in ((722, 15), (728, 18), (752, 18), (754, 14))], 8)
    m.a['cano'] = q((756, 793))[0] + (40 * k, 22 * k); m.a['tubo'] = q((606, 824))[0] + (36 * k, 24 * k); m.a['aro'] = q((560, 866))[0] + (14 * k, 20 * k); m.a['oscuro'] = q((662, 838))[0] + (20 * k, 8 * k);
    m.pipe('body', at((750, 805), (797, 804), (835, 816), (872, 830)), [.0128, .0126, .0118, .0112], 'cano', 8, ends='oscuro')
    m.pipe('body', at((566, 886), (612, 851), (656, 820)), .0168, 'tubo', 8); m.pipe('body', at((553, 896), (577, 878)), .0182, 'aro', 8)
    for l in (((588, 886), (606, 872), (637, 914), (645, 920), (632, 945), (626, 940)), ((632, 945), (645, 920), (688, 886), (692, 856), (714, 874), (705, 890), (645, 940))): N.prism(q(*l), 8 * k, 2 * k)
    N.prism(q((625, 903), (650, 860), (662, 852), (680, 853), (689, 868), (689, 886), (672, 893), (669, 889), (676, 872), (671, 864), (660, 866), (654, 874), (637, 912)), 5.5 * k, k, part='gatillo'); m.node('gatillo', N.P(*q((690, 862))[0], 0)); tail = at((553, 896))[0]
    # el bidón: vuelta completa de ocho lados largos, con lo que se ve en la lámina atrás y a la izquierda, y su reflejo a la derecha
    X, Y0, Z = 0, .06, .262; ring = [(-.18, -.07), (-.18, .07), (-.14, .125), (-.078, .125), (.078, .125), (.14, .125), (.18, .07), (.18, -.07), (.14, -.125), (-.14, -.125)]; seg = [(.07, .24), (.24, .40), (.40, .47), (.618, .93), (.47, .40), (.40, .24), (.24, .07), (.38, .27), (.27, .4), (.27, .38)]
    H = .45 / 450; rows = [(0, .82, 0), (.03, 1, 30), (.118, 1.0, 118), (.128, 1.035, 130), (.143, 1.035, 145), (.153, 1.0, 156), (.325, 1.0, 330), (.335, 1.035, 340), (.35, 1.035, 352), (.36, 1.0, 362), (.425, 1.0, 430), (.45, .84, 449)]
    def side(i, r): x, z = ring[i % 10]; f = r[1]; return (X + math.copysign(abs(x) - (1 - f) * .18, x), Y0 - r[0], Z + math.copysign(abs(z) - (1 - f) * .18, z))
    for r, t in zip(rows, rows[1:]):
        for i in range(10): p, e = ring[i], ring[(i + 1) % 10]; s0, s1 = seg[i]; mid = np.array([(p[0] + e[0]) / 2 / .18, (r[1] - t[1]) * -4 if r[0] else .6, (p[1] + e[1]) / 2 / .125]); m.quad('vuelo', [side(i, r), side(i, t), side(i + 1, t), side(i + 1, r)], [m.T('chapa', s0, r[2] / 450), m.T('chapa', s0, t[2] / 450), m.T('chapa', s1, t[2] / 450), m.T('chapa', s1, r[2] / 450)], tuple(mid))
    for r, d in ((rows[0], 1), (rows[-1], -1)):
        for i in range(10): m.tri('vuelo', [(X, Y0 - r[0], Z), side(i, r), side(i + 1, r)], [m.T('arriba', .5, .5)] + [m.T('arriba', .5 + side(j, r)[0] * 2.4, .5 + (side(j, r)[2] - Z) * 3) for j in (i, i + 1)], (0, d, 0))
    C = .012; m.turned('vuelo', 0, Z, [(Y0 + .006, .05, .9), (Y0, .052, .99)], 'tapon', 10); m.disc('vuelo', 0, Y0 + .006, Z, .05, 'arriba', 1); m.turned('vuelo', 0, Z, [(Y0 + .046, .036, 0), (Y0 + .042, .041, .1), (Y0 + .004, .041, .95)], 'tapon', 10); m.disc('vuelo', 0, Y0 + .046, Z, .036, 'tapa', 1)
    for x in (-1, 1): # las correas que lo abrazan, con hebilla y punta suelta, y las que van a los hombros
        v = x * .113; m.strap('vuelo', [(v, Y0 + .006, Z - .09), (v, Y0 + .006, Z + .09), (v, Y0 - .03, Z + .131), (v, Y0 - .13, Z + .136), (v, Y0 - .34, Z + .136), (v, Y0 - .43, Z + .13), (v, Y0 - .457, Z + .09), (v, Y0 - .457, Z - .09)], .026, 'correa', rep=3, side=(1, 0, 0), th=.005)
        m.brick('vuelo', (v, Y0 - .27 + x * .012, Z + .146), (.032, .032, .006), 'punta', {4: 'hebilla'}); m.strap('vuelo', [(v, Y0 - .28, Z + .144), (v + .003, Y0 - .36, Z + .148), (v + .008, Y0 - .405, Z + .156)], .023, 'punta', side=(1, 0, 0), th=.003)
        m.strap('vuelo', [(x * .1, Y0 - .02, Z - .12), (x * .1, .085, .1), (x * .1, .1, .02), (x * .1, .07, -.07), (x * .1, -.02, -.128), (x * .105, -.16, -.142), (x * .14, -.27, -.1), (x * .172, -.34, 0), (x * .14, -.36, .1), (x * .1, -.36, Z - .12)], .024, 'correa', rep=4, side=[(1, 0, 0)] * 5 + [(1, .2 * x, 0), (.4, x, 0), (0, x, 0), (0, x, 0), (0, x, 0)], th=.005)
        m.brick('vuelo', (x * .1, -.09, -.14), (.03, .022, .008), 'tuerca', {5: 'hebilla'})
    out = (.18, Y0 - .37, Z + .02); m.pipe('vuelo', [(.165, out[1], out[2]), (.2, out[1], out[2])], .026, 'tuerca', 6); m.pipe('vuelo', [(.198, out[1], out[2]), (.212, out[1], out[2])], .019, 'tuerca', 6)
    # tal como se ve en el suelo: con la manguera y la pistola colgando a un lado
    e = np.array(tail); f = lambda p: np.array([.33 + (p - e)[0], -.34 + (p - e)[1], Z - .1 + (p - e)[2]]); m.moved(['body', 'gatillo'], 'puesto', f); m.pipe('puesto', [(.21, out[1], out[2]), (.26, out[1] - .02, out[2]), (.3, -.42, Z + .03), (.325, -.45, Z), (.335, -.43, Z - .05), tuple(f(e))], .0165, 'goma', 6, 3)
    m.info['rest'] = [round(float(v), 4) for v in tail]; m.info['nock'] = [.212, round(out[1], 4), out[2]]; g = m.a['goma']; W, H2 = 1024, 1024; m.info['ring'] = [round(g[0] / W, 4), round(g[1] / H2, 4), round(g[3] / H2, 4)]; m.save(at((874, 831))[0], N.P(*q((655, 822))[0], 0))
    return m

def cepo():
    """El origen está en el suelo, en el centro del aro; los muelles van a los lados (x). quijadaA y quijadaB giran sobre x para cerrarse. Dos cadenas: la que cuelga de la mano y la que queda por el suelo."""
    a = Atlas('cepo', 512, 512); a.src = A.fill(a.src, 190); a.loft('aro', [[(250, 535), (330, 570), (420, 588), (500, 593), (580, 586), (660, 563), (705, 540)], [(250, 560), (330, 604), (420, 625), (500, 630), (580, 624), (660, 600), (705, 566)]], 400, (40,)); a.quad('canto', [(560, 306), (640, 316), (640, 324), (560, 313)], 100, 12)
    a.quad('diente', [(421, 536), (467, 536), (467, 584), (421, 584)], 48, 48); a.quad('diente2', [(500, 543), (544, 543), (544, 586), (500, 586)], 48, 48); a.quad('plato', [(448, 401), (568, 401), (568, 458), (448, 458)], 96, 96); a.quad('filo', [(460, 455), (556, 455), (556, 464), (460, 464)], 80, 10)
    a.quad('pala', [(740, 516), (770, 500), (976, 576), (956, 600)], 34, 170); a.quad('lado', [(735, 556), (945, 634), (945, 647), (735, 570)], 170, 14); a.quad('muelle', [(520, 598), (600, 592), (600, 612), (520, 620)], 60, 20); a.quad('cruz', [(400, 592), (560, 596), (560, 618), (400, 618)], 110, 20); a.quad('eslabon', [(232, 812), (290, 802), (292, 812), (234, 824)], 60, 14)
    m = Pack('cepo', a); R, n = .17, 18; at = lambda t, r, y: (cos(t) * r, y, sin(t) * r)
    for J, d in (('quijadaA', -1), ('quijadaB', 1)): # cada media luna, con el diente apuntando a quien pise
        m.node(J, (0, .012, 0)); W = [d * pi * k / 10 for k in range(11)]
        for k, (p, q) in enumerate(zip(W, W[1:])):
            o = np.array(at((p + q) / 2, 1, 0)); u = lambda e: (k + e) / 10; B = [(R + .005, .006), (R + .005, .036), (R - .005, .036), (R - .005, .006)]
            for (r, y), (s, z), nm, nr in zip(B, B[1:] + B[:1], ('aro', 'canto', 'aro', 'canto'), (o, (0, 1, 0), -o, (0, -1, 0))): f = (0, 1, 1, 0) if nm == 'aro' and r > R else (1, 0, 0, 1) if nm == 'aro' else (0, 1, 1, 0); m.quad(J, [at(p, r, y), at(p, s, z), at(q, s, z), at(q, r, y)], [m.T(nm, u(e), v) for e, v in zip((0, 0, 1, 1), (1, 0, 0, 1) if r > R or nm == 'canto' else (0, 1, 1, 0))], tuple(nr))
        for k in range(9): # dientes: pirámides de cuatro caras, algo desiguales
            t = d * pi * (k + 1) / 10; h = (.05, .043, .047, .052, .045)[k % 5]; c = np.array(at(t, R, .034)); e = np.array((-sin(t), 0, cos(t))) * .0135; g = np.array((cos(t), 0, sin(t))) * .0058; top = tuple(c + (0, h, 0)); Q = [c - e + g, c + e + g, c + e - g, c - e - g]
            for i in range(4): p, q = Q[i], Q[(i + 1) % 4]; m.tri(J, [tuple(p), tuple(q), top], [m.T('diente' + '2' * (k % 2), .06, .97), m.T('diente' + '2' * (k % 2), .94, .97), m.T('diente' + '2' * (k % 2), .5, .08)], tuple((p + q) / 2 - c + (0, .002, 0)))
        for x in (-1, 1): m.pipe(J, [(x * (R - .012), .021, d * .004), (x * (R + .02), .021, d * .004)], .011, 'canto', 6) # el ojo que abraza el muelle
    m.brick('body', (0, .004, 0), (R, .004, .011), 'cruz'); m.brick('body', (0, .0045, 0), (.011, .0035, R + .004), 'canto', {2: ('cruz', (0, 0, 1, 1))}); m.pipe('body', [(-R + .02, .028, .006), (-.04, .03, .006)], .0028, 'canto', 4); m.pipe('body', [(.04, .03, .006), (R - .02, .028, .006)], .0028, 'canto', 4); m.brick('body', (0, .016, 0), (.006, .014, .006), 'canto')
    m.node('plato', (0, .032, 0)); m.disc('plato', 0, .038, 0, .046, 'plato', 1, 12); m.turned('plato', 0, 0, [(.038, .046, 0), (.031, .046, 1)], 'filo', 12); m.disc('plato', 0, .031, 0, .046, 'plato', -1, 12)
    for x in (-1, 1):
        m.pipe('body', [(x * (R + .004 + .0 * k) + x * .0055 * k * .5, .02 + .021 * sin(k * pi / 3), .021 * cos(k * pi / 3)) for k in range(16)], .0055, 'muelle', 5, 3) # tres vueltas de muelle
        for y, z in ((.05, .017), (.006, .013)): m.strap('body', [(x * (R - .014), y, 0), (x * (R + .05), y - (y - .015) * .45, 0), (x * (R + .112), .02 if y > .02 else .009, 0)], z, 'pala', side=(0, 0, 1), th=.0032)
        m.pipe('body', [(x * (R + .11), .0145, -.0165), (x * (R + .11), .0145, .0165)], .0098, 'lado', 6)
    def chain(part, P): # eslabones alternos, uno tumbado y otro de canto
        for k, (p, q) in enumerate(zip(P, P[1:])):
            p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d); d /= L; w = np.cross(d, (0, 1, 0) if abs(d[1]) < .7 else (0, 0, 1)); w /= np.linalg.norm(w); w = np.cross(d, w) if k % 2 else w; c = (p + q) / 2; h = L * .5 + .0045; r = .0085; O = [c + d * (h - .006) * g + w * r * s for g, s in ((1, -.5), (1, .5), (.55, 1), (-.55, 1), (-1, .5), (-1, -.5), (-.55, -1), (.55, -1))]; rows = O + O[:1]
            m.pipe(part, [tuple(z) for z in rows], .0031, 'eslabon', 4, 2)
    chain('cadena', [(-.05, .014, .161), (-.062, .008, .19), (-.082, .006, .217), (-.09, .005, .245), (-.082, .005, .272), (-.06, .005, .289), (-.032, .005, .295), (-.004, .005, .293)]); chain('colgante', [(-.05, .014, .161)] + [(-.05 + .003 * sin(k), .012 - .027 * k, .166 + .002 * k) for k in range(1, 8)])
    m.save((0, .05, -.17), (-.25, .0, 0))

if __name__ == '__main__':
    for f in (jetpack, gasolina, cepo):
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: f()
