# Modela en 3D las armas a partir de las láminas de source-models/armas y las guarda como .glb (con su textura) en public/assets/models.
#   python tools/build-weapons.py            (necesita numpy y opencv-python)
# Cada lámina se endereza hasta tener una vista lateral. Las piezas se trazan sobre ella, en píxeles, y la propia lámina hace de textura.
import json, math, os, struct, sys
import cv2, numpy as np
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = os.path.join(ROOT, 'source-models', 'armas'); OUT = os.path.join(ROOT, 'public', 'assets', 'models')

def straighten(name, slope, lean, stretch, W=1200, cut=None, wipe=(), flat=None):
    """Endereza la lámina: slope es la pendiente del arma, lean la inclinación de su vertical y stretch lo que la acorta la perspectiva.
    wipe: zonas de la lámina que se borran (la sombra); flat: (cuatro puntos, dónde deben quedar, tamaño) para quitar la fuga."""
    g = cv2.imread(os.path.join(SRC, name + '.jpg'))
    for p in wipe: cv2.fillPoly(g, [np.int32(p)], (255, 255, 255))
    n = math.hypot(1, slope); base = np.array([[1 / n / stretch, lean], [slope / n / stretch, 1]]); M = np.linalg.inv(base)
    ys, xs = np.where(g.min(2) < 225); q = np.stack([xs, ys], 1) @ M.T; lo = q.min(0) - 20; hi = q.max(0) + 20; k = min(W / (hi - lo)[0], 900 / (hi - lo)[1])
    T = np.zeros((2, 3)); T[:, :2] = M * k; T[:, 2] = -lo * k; size = (int((hi - lo)[0] * k), int((hi - lo)[1] * k)); r = cv2.warpAffine(g, T, size, borderValue=(255,) * 3, flags=cv2.INTER_AREA)
    if flat: r = cv2.warpPerspective(r, cv2.getPerspectiveTransform(np.float32(flat[0]), np.float32(flat[1])), flat[2], borderValue=(255,) * 3)
    return r[:cut] if cut else r

def level(name, tip, pommel, mirror=False, wipe=()):
    """Gira la lámina de un cuchillo hasta que la punta mira a la izquierda y el filo queda abajo."""
    g = cv2.imread(os.path.join(SRC, name + '.jpg')); size = g.shape[1]
    for p in wipe: cv2.fillPoly(g, [np.int32(p)], (255, 255, 255))
    if mirror: g = g[:, ::-1].copy(); g[g.min(2) > 225] = 255; tip = (size - tip[0], tip[1]); pommel = (size - pommel[0], pommel[1])
    M = cv2.getRotationMatrix2D((512, 512), math.degrees(math.atan2(tip[1] - pommel[1], tip[0] - pommel[0])) - 180, 1); M[:, 2] += 288; r = cv2.warpAffine(g, M, (1600, 1600), borderValue=(255,) * 3, flags=cv2.INTER_CUBIC)
    ys, xs = np.where(r.min(2) < 215); return r[max(0, ys.min() - 15):ys.max() + 15, max(0, xs.min() - 15):xs.max() + 15].copy()

def fill(g, limit=205):
    """Tapa el fondo blanco con el color del borde más cercano, para que no asome en los cantos."""
    bg = (g.min(2) > limit).astype(np.uint8); bg = cv2.dilate(bg, np.ones((5, 5), np.uint8)); _, lab = cv2.distanceTransformWithLabels(bg, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ids = np.zeros(lab.max() + 1, np.int64); ys, xs = np.where(bg == 0); ids[lab[ys, xs]] = ys * g.shape[1] + xs; return g.reshape(-1, 3)[ids[lab]].reshape(g.shape)

def area(p): return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2
def ears(p):
    """Triángulos de un polígono sin agujeros."""
    idx = list(range(len(p))); out = []; sgn = 1 if area(p) > 0 else -1; cr = lambda a, b, c: ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sgn
    while len(idx) > 3:
        for k in range(len(idx)):
            a, b, c = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            if cr(p[a], p[b], p[c]) <= 1e-9: continue
            if any(cr(p[a], p[b], p[q]) >= 0 and cr(p[b], p[c], p[q]) >= 0 and cr(p[c], p[a], p[q]) >= 0 for q in idx if q not in (a, b, c)): continue
            out.append((a, b, c)); idx.pop(k); break
        else: idx.pop(0)
    out.append(tuple(idx)); return out
def inset(p, d):
    """Mete el contorno d hacia dentro."""
    s = 1 if area(p) > 0 else -1; out = []
    for i in range(len(p)):
        a, b, c = (np.array(p[j % len(p)], float) for j in (i - 1, i, i + 1)); e = (b - a) / (np.linalg.norm(b - a) + 1e-9); f = (c - b) / (np.linalg.norm(c - b) + 1e-9); n = np.array([-e[1], e[0]]) * s; m = np.array([-f[1], f[0]]) * s
        h = n + m; h /= max(.35, h @ h / 2); out.append(tuple(b + h * d))
    return out

class Model:
    """Coordenadas de la lámina: u hacia la derecha, v hacia abajo; x es el ancho del arma, también en píxeles."""
    def __init__(s, name, img, scale, hand=(0, 0), muzzle='left', at=(0, -.045, .055), size=512, kv=1, bend=None):
        s.name, s.k, s.hand, s.dir, s.at, s.size = name, scale, hand, 1 if muzzle == 'left' else -1, at, size; s.img = fill(img); s.H, s.W = s.img.shape[:2]; s.parts = {}; s.info = {}; s.piv = {}; s.kv = kv; s.bend = bend  # kv: alto respecto a la lámina; bend: ([u en la lámina], [u en el modelo]) para acortar un tramo
    def P(s, u, v, x):
        if s.bend: u = float(np.interp(u, *s.bend))
        return (s.at[0] + x * s.k, s.at[1] + (s.hand[1] - v) * s.k * s.kv, s.at[2] + s.dir * (u - s.hand[0]) * s.k)
    def uv(s, u, v): return (min(max(u, 2), s.W - 2) / s.W, min(max(v, 2), s.H - 2) / s.H)
    def tri(s, part, pts, uvs, out=None, nrm=None):
        """out: hacia dónde debe mirar la cara."""
        a, b, c = (np.array(q, float) for q in pts); n = np.cross(b - a, c - a); l = np.linalg.norm(n)
        if l < 1e-12: return
        n /= l
        if out is not None and n @ np.array(out, float) < 0: pts, uvs, n = pts[::-1], uvs[::-1], -n; nrm = nrm[::-1] if nrm else None
        s.parts.setdefault(part, []).append((pts, uvs, nrm or [n] * 3))
    def quad(s, part, p, t, out=None, nrm=None): s.tri(part, [p[0], p[1], p[2]], [t[0], t[1], t[2]], out, nrm and [nrm[0], nrm[1], nrm[2]]); s.tri(part, [p[0], p[2], p[3]], [t[0], t[2], t[3]], out, nrm and [nrm[0], nrm[2], nrm[3]])
    def patch(s, r, a, b, w, h):
        """Trozo de w×h píxeles dentro del recorte r=(u,v,ancho,alto) de la lámina."""
        w = min(w, r[2]); h = min(h, r[3]); return [s.uv(r[0] + a * w, r[1] + b * h)]
    def prism(s, poly, w, c=0, rim=None, x=0, part='body', shift=(0, 0), move=(0, 0), turn=None, front=None):
        """Extruye un contorno trazado sobre la lámina. w: media anchura; c: chaflán; rim: recorte para los cantos; shift: de dónde coge la textura; move: desplaza la pieza; turn: la gira (grados, eje v)."""
        inn = inset(poly, c) if c else poly
        def pos(q, xx):
            u, v = q[0] + move[0], q[1] + move[1]; xx += x
            if turn: a = math.radians(turn[0]); d = v - turn[1]; v, xx = turn[1] + d * math.cos(a) - xx * math.sin(a), d * math.sin(a) + xx * math.cos(a)
            return s.P(u, v, xx)
        T = lambda q: s.uv(q[0] + shift[0], q[1] + shift[1]); ctr = np.mean([pos(q, 0) for q in poly], 0)
        for sd in (-1, 1):
            side = np.array(pos((0, 0), sd)) - np.array(pos((0, 0), 0))
            for t in ears(inn): s.tri(part, [pos(inn[i], sd * w) for i in t], [T(inn[i]) for i in t], side)
            if c:
                for i in range(len(poly)):
                    a, b, d, e = poly[i - 1], poly[i], inn[i], inn[i - 1]; s.quad(part, [pos(a, sd * (w - c)), pos(b, sd * (w - c)), pos(d, sd * w), pos(e, sd * w)], [T(a), T(b), T(d), T(e)], side)
        sg = 1 if area(poly) > 0 else -1; ww = w - c
        if ww <= 0: return
        for i in range(len(poly)):
            a, b = poly[i - 1], poly[i]; du, dv = b[0] - a[0], b[1] - a[1]; L = math.hypot(du, dv); o = (dv * sg, -du * sg); out = np.array(pos((a[0] + o[0], a[1] + o[1]), 0)) - np.array(pos(a, 0)); p = [pos(a, -ww), pos(b, -ww), pos(b, ww), pos(a, ww)]
            if front and i in front: f = front[i]; t = [s.uv(*q) for q in f]
            elif rim: t = [s.patch(rim, h, k, L, 2 * ww)[0] for h, k in ((0, 0), (1, 0), (1, 1), (0, 1))]
            else: t = [T(a), T(b), T(b), T(a)]
            s.quad(part, p, t, out)
    def box(s, u1, v1, u2, v2, w, **o): s.prism([(u1, v1), (u2, v1), (u2, v2), (u1, v2)], w, **o)
    def lathe(s, v, rings, n=10, part='body', x=0, caps=(None, None), flat=False, phase=.5, inside=False, sq=1):
        """Pieza torneada a lo largo del arma. rings: (u, radio, v1, v2, [u de la textura]); entre v1 y v2 está su franja en la lámina. caps: (cu, cv, ru, rv) o None."""
        A = [(k + phase) / n * 2 * math.pi for k in range(n + 1)]
        def at(r, a): return s.P(r[0], v - math.sin(a) * r[1], x + math.cos(a) * r[1] * sq)
        def tx(r, a): uu = r[4] if len(r) > 4 else r[0]; return s.uv(uu, (r[2] + r[3]) / 2 - math.sin(a) * (r[3] - r[2]) / 2)
        for r, q in zip(rings, rings[1:]):
            sl = (r[1] - q[1]) / (abs(q[0] - r[0]) * (1 if q[0] >= r[0] else -1) or 1e-6)
            for a, b in zip(A, A[1:]):
                m = (a + b) / 2; out = np.array([math.cos(m), math.sin(m), s.dir * max(-3, min(3, sl))]); out = -out if inside else out; N = lambda t: tuple((lambda z: z / np.linalg.norm(z))(np.array([math.cos(t), math.sin(t), s.dir * max(-3, min(3, sl))]) * (-1 if inside else 1)))
                s.quad(part, [at(r, a), at(q, a), at(q, b), at(r, b)], [tx(r, a), tx(q, a), tx(q, b), tx(r, b)], out, None if flat else [N(a), N(a), N(b), N(b)])
        for r, cap, d in ((rings[0], caps[0], -1), (rings[-1], caps[1], 1)):
            if not cap: continue
            for a, b in zip(A, A[1:]): f = lambda t: s.uv(cap[0] + math.cos(t) * cap[2], cap[1] - math.sin(t) * cap[3]); s.tri(part, [s.P(r[0], v, x), at(r, a), at(r, b)], [s.uv(cap[0], cap[1]), f(a), f(b)], (0, 0, d * s.dir))
    def wheel(s, u, v, rings, n=12, part='body', face=None, skin=None, x=0):
        """Rueda o carrete con el eje a lo ancho. rings: (x, radio); face: elipse de la lámina para las tapas; skin: recorte por tramo para el canto."""
        A = [(k + .5) / n * 2 * math.pi for k in range(n + 1)]; at = lambda r, a: s.P(u + math.cos(a) * r[1], v - math.sin(a) * r[1], x + r[0]); f = lambda t, k=1: s.uv(face[0] + math.cos(t) * face[2] * k, face[1] - math.sin(t) * face[3] * k); R = max(r[1] for r in rings)
        for i, (r, q) in enumerate(zip(rings, rings[1:])):
            for j, (a, b) in enumerate(zip(A, A[1:])):
                m = (a + b) / 2; z = np.array(s.P(u + math.cos(m), v - math.sin(m), 0)) - np.array(s.P(u, v, 0)); z /= np.linalg.norm(z)
                if abs(q[0] - r[0]) < 1e-6: s.quad(part, [at(r, a), at(q, a), at(q, b), at(r, b)], [f(a, r[1] / R), f(a, q[1] / R), f(b, q[1] / R), f(b, r[1] / R)], (1 if r[1] > q[1] and i < len(rings) / 2 else -1 if r[1] < q[1] and i >= len(rings) / 2 else 0 or (1 if i < len(rings) / 2 else -1), 0, 0)); continue
                k = skin[i] if isinstance(skin, list) else skin; e = j / 3 % 1; t = [s.uv(k[0] + g * k[2], k[1] + h * k[3]) for g, h in ((0, e), (1, e), (1, e + 1 / 3), (0, e + 1 / 3))]; s.quad(part, [at(r, a), at(q, a), at(q, b), at(r, b)], t, z)
        for r, d in ((rings[0], -1), (rings[-1], 1)):
            for a, b in zip(A, A[1:]): s.tri(part, [s.P(u, v, x + r[0]), at(r, a), at(r, b)], [f(0, 0), f(a), f(b)], (d, 0, 0))
    def tube(s, path, r, patch, n=4, part='body', world=False, closed=False):
        """Cable o cuerda por una lista de puntos (u, v, x)."""
        Q = [np.array(p if world else s.P(*p), float) for p in path]; R = [(q if world else q * s.k) for q in (r if isinstance(r, (list, tuple)) else [r] * len(Q))]; rows = []; m = len(Q)
        for i, q in enumerate(Q):
            d = Q[(i + 1) % m] - Q[i - 1] if closed else Q[min(m - 1, i + 1)] - Q[max(0, i - 1)]; d /= np.linalg.norm(d); a = np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(d, a); rows.append([(q + (a * math.cos(t) + b * math.sin(t)) * R[i], a * math.cos(t) + b * math.sin(t)) for t in ((k + .5) / n * 2 * math.pi for k in range(n + 1))])
        if closed: rows.append(rows[0])
        for i in range(len(rows) - 1):
            for k in range(n):
                g = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]]; t = [s.uv(patch[0] + x * patch[2], patch[1] + y * patch[3]) for x, y in ((0, k / n), (1, k / n), (1, (k + 1) / n), (0, (k + 1) / n))]; s.quad(part, [tuple(z[0]) for z in g], t, g[0][1] + g[2][1])
        if not closed:
            for row, d in ((rows[0], Q[0] - Q[1]), (rows[-1], Q[-1] - Q[-2])):
                for k in range(1, n - 1): s.tri(part, [tuple(row[0][0]), tuple(row[k][0]), tuple(row[k + 1][0])], [s.uv(patch[0], patch[1])] * 3, d)
    def upright(s, u, x, rings, n=10, part='body', caps=(None, None)):
        """Depósito de pie. rings: (v, radio, u1, u2, [v de la textura])."""
        A = [(k + .5) / n * 2 * math.pi for k in range(n + 1)]; at = lambda r, a: s.P(u + math.sin(a) * r[1], r[0], x + math.cos(a) * r[1]); tx = lambda r, a: s.uv((r[2] + r[3]) / 2 + math.sin(a) * (r[3] - r[2]) / 2, r[4] if len(r) > 4 else r[0]); N = lambda a: (math.cos(a), 0, s.dir * math.sin(a))
        for r, q in zip(rings, rings[1:]):
            for a, b in zip(A, A[1:]): s.quad(part, [at(r, a), at(q, a), at(q, b), at(r, b)], [tx(r, a), tx(q, a), tx(q, b), tx(r, b)], N((a + b) / 2), [N(a), N(a), N(b), N(b)])
        for r, cap, d in ((rings[0], caps[0], 1), (rings[-1], caps[1], -1)):
            for a, b in zip(A, A[1:]) if cap else (): f = lambda t: s.uv(cap[0] + math.sin(t) * cap[2], cap[1] + math.cos(t) * cap[3]); s.tri(part, [s.P(u, r[0], x), at(r, a), at(r, b)], [s.uv(cap[0], cap[1]), f(a), f(b)], (0, d, 0))
    def ribbon(s, path, u1, u2, tex, part, step=60, th=5):
        """Cinta de munición: path es una lista de (v, x); tex: trozo de cinta en la lámina, que se repite cada step píxeles."""
        L = 0
        for (v, x), (w, y) in zip(path, path[1:]):
            d = math.hypot(w - v, y - x); n = (-(w - v) / d, (y - x) / d); a, b = L % tex[3], 0; b = min(tex[3], a + d); L += d; t = [s.uv(tex[0], tex[1] + a), s.uv(tex[0] + tex[2], tex[1] + a), s.uv(tex[0] + tex[2], tex[1] + b), s.uv(tex[0], tex[1] + b)]
            for g in (-1, 1): s.quad(part, [s.P(u1, v - n[1] * th * g, x + n[0] * th * g), s.P(u2, v - n[1] * th * g, x + n[0] * th * g), s.P(u2, w - n[1] * th * g, y + n[0] * th * g), s.P(u1, w - n[1] * th * g, y + n[0] * th * g)], t, (n[0] * g, n[1] * g, 0))
            for u, z in ((u1, -1), (u2, 1)): s.quad(part, [s.P(u, v - n[1] * th, x + n[0] * th), s.P(u, v + n[1] * th, x - n[0] * th), s.P(u, w + n[1] * th, y - n[0] * th), s.P(u, w - n[1] * th, y + n[0] * th)], [t[0], t[0], t[3], t[3]], (0, 0, z * s.dir))
    def sheet(s, rows, widths, part='body'):
        """Hoja: cada fila va del lomo al filo por los mismos puntos (u, v); widths es la media anchura en cada uno (0 en el filo). La primera fila es la punta."""
        for a, b in zip(rows, rows[1:]):
            for sd in (-1, 1):
                for j in range(len(widths) - 1):
                    q = [(a[j], widths[j]), (b[j], widths[j]), (b[j + 1], widths[j + 1]), (a[j + 1], widths[j + 1])]; thin = [w if a[0] != a[-1] else 0 for w in widths]; x = [thin[j], widths[j], widths[j + 1], thin[j + 1]]
                    s.quad(part, [s.P(*p, sd * w) for (p, _), w in zip(q, x)], [s.uv(*p) for p, _ in q], (sd, 0, 0))
            w = 0 if a[0] == a[-1] else widths[0]; s.quad(part, [s.P(*a[0], -w), s.P(*b[0], -widths[0]), s.P(*b[0], widths[0]), s.P(*a[0], w)], [s.uv(*a[0]), s.uv(*b[0]), s.uv(*b[0]), s.uv(*a[0])], (0, 1, 0))
    def blade(s, lines, widths, part='body'):
        """Hoja recta: líneas [(u, v), …] del lomo al filo, todas desde la punta."""
        us = sorted({p[0] for l in lines for p in l}); s.sheet([[(u, float(np.interp(u, [p[0] for p in l], [p[1] for p in l]))) for l in lines] for u in us], widths, part)
    def grip(s, rings, sq=.7, n=10, part='body', ends=(True, True)):
        """Mango torneado que sigue la silueta de la lámina. rings: (u, arriba, abajo[, sq])."""
        A = [k / n * 2 * math.pi for k in range(n + 1)]; q = lambda r: r[3] if len(r) > 3 else sq
        at = lambda r, a: s.P(r[0], (r[1] + r[2]) / 2 - math.sin(a) * (r[2] - r[1]) / 2, math.cos(a) * (r[2] - r[1]) / 2 * q(r)); tx = lambda r, a: s.uv(r[0], (r[1] + r[2]) / 2 - math.sin(a) * (r[2] - r[1]) / 2 * .94); N = lambda a: (math.cos(a), math.sin(a), 0)
        for r, t in zip(rings, rings[1:]):
            for a, b in zip(A, A[1:]): s.quad(part, [at(r, a), at(t, a), at(t, b), at(r, b)], [tx(r, a), tx(t, a), tx(t, b), tx(r, b)], N((a + b) / 2), [N(a), N(a), N(b), N(b)])
        for r, d, on in ((rings[0], -1, ends[0]), (rings[-1], 1, ends[1])):
            if not on: continue
            c = s.P(r[0], (r[1] + r[2]) / 2, 0); t = s.uv(r[0] - d * 6, (r[1] + r[2]) / 2)
            for a, b in zip(A, A[1:]): s.tri(part, [c, at(r, a), at(r, b)], [t, tx(r, a), tx(r, b)], (0, 0, d * s.dir))
    def paint(s, part, since, u, v): s.parts[part][since:] = [(p, [s.uv(u, v)] * 3, n) for p, t, n in s.parts[part][since:]]  # de un solo color, el de ese punto de la lámina
    def count(s, part): return len(s.parts.get(part, []))
    def plain(s, part): w = s.white(); s.parts[part] = [(p, [s.uv(w[0], w[1])] * 3, n) for p, t, n in s.parts[part]]  # sin dibujo: brilla con un solo color
    def white(s): return (s.W - 6, s.H - 6, 3, 3)  # esquina blanca de la textura, para lo que brilla
    def pivot(s, part, u, v, x=0): s.piv[part] = s.P(u, v, x)
    def save(s, muzzle, fore):
        s.info.update(muzzle=[round(v, 4) for v in muzzle], fore=[round(v, 4) for v in fore]); tw = s.size; th = max(16, round(s.H * tw / s.W / 4) * 4); img = cv2.resize(s.img, (tw, th), interpolation=cv2.INTER_AREA); img[-8:, -8:] = 255
        raw = b''; views = []; acc = []; nodes = []; meshes = []; tris = 0
        def push(arr, kind, target=None, lim=False):
            nonlocal raw
            raw += b'\0' * (-len(raw) % 4); b = arr.tobytes(); views.append({'buffer': 0, 'byteOffset': len(raw), 'byteLength': len(b), **({'target': target} if target else {})}); raw += b; a = {'bufferView': len(views) - 1, 'componentType': 5123 if arr.dtype == np.uint16 else 5126, 'count': len(arr), 'type': kind}
            if lim: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
            acc.append(a); return len(acc) - 1
        for part, l in s.parts.items():
            o = np.array(s.piv.get(part, (0, 0, 0))); seen = {}; V = []; I = []
            for pts, uvs, ns in l:
                tris += 1
                for p, t, n in zip(pts, uvs, ns):
                    key = tuple(np.round([*(np.array(p) - o), *n, *t], 5)); I.append(seen.setdefault(key, len(seen))); len(V) < len(seen) and V.append(key)
            V = np.array(V, np.float32); prim = {'attributes': {'POSITION': push(V[:, :3], 'VEC3', 34962, True), 'NORMAL': push(V[:, 3:6], 'VEC3', 34962), 'TEXCOORD_0': push(V[:, 6:], 'VEC2', 34962)}, 'indices': push(np.array(I, np.uint16), 'SCALAR', 34963), 'material': 0}
            meshes.append({'name': part, 'primitives': [prim]}); nodes.append({'name': part, 'mesh': len(meshes) - 1, **({'translation': [float(v) for v in o]} if part in s.piv else {})})
        raw += b'\0' * (-len(raw) % 4); png = cv2.imencode('.png', img, [cv2.IMWRITE_PNG_COMPRESSION, 9])[1].tobytes(); views.append({'buffer': 0, 'byteOffset': len(raw), 'byteLength': len(png)}); raw += png; raw += b'\0' * (-len(raw) % 4); root = len(nodes); nodes.append({'name': s.name, 'children': list(range(root)), 'extras': s.info})
        j = {'asset': {'version': '2.0', 'generator': 'gibbed'}, 'scene': 0, 'scenes': [{'nodes': [root]}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(raw)}], 'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/png'}], 'samplers': [{'magFilter': 9728, 'minFilter': 9986}], 'textures': [{'source': 0, 'sampler': 0}], 'materials': [{'name': s.name, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .9}}]}
        t = json.dumps(j, ensure_ascii=False).encode(); t += b' ' * (-len(t) % 4); f = os.path.join(OUT, s.name + '.glb')
        with open(f, 'wb') as h: h.write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(raw)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(raw), 0x004E4942) + raw)
        print(f'{s.name:10} {tris:5} triángulos  {tw}x{th}  {os.path.getsize(f) // 1024:4} KB  ', ' '.join(s.parts))

def deagle():
    m = Model('deagle', straighten('deagle', -.155, 0, 1.38, cut=660), .00029, (895, 430)); steel, dark = (200, 180, 350, 50), (900, 420, 110, 130)
    m.prism([(125, 60), (480, 50), (615, 45), (615, 230), (180, 245), (140, 205)], 56, 16, steel, front={0: [(170, 245), (112, 85), (30, 50), (35, 190)], 5: [(175, 245), (145, 205), (35, 190), (60, 232)]}); m.box(600, 70, 800, 215, 40, rim=steel, shift=(-250, 40))
    m.prism([(605, 45), (640, 38), (700, 32), (985, 58), (1040, 72), (1072, 200), (1060, 212), (605, 230)], 60, 14, steel, part='bolt')
    m.prism([(505, 232), (1060, 208), (1135, 218), (1060, 234), (780, 268), (560, 262)], 48, 6, (300, 200, 250, 35)); m.prism([(520, 235), (590, 230), (615, 290), (615, 335), (640, 345), (720, 340), (800, 330), (800, 362), (700, 368), (610, 375), (545, 350), (548, 270)], 20, 3, (560, 300, 45, 45)); m.prism([(702, 250), (748, 250), (742, 320), (722, 335), (686, 325), (700, 300)], 11, 0, (720, 270, 25, 50))
    m.prism([(770, 235), (1045, 215), (1040, 240), (1010, 320), (1065, 490), (1060, 590), (880, 625), (835, 600), (790, 370), (770, 340)], 48, 14, (770, 400, 60, 170)); m.prism([(825, 598), (1062, 586), (1060, 602), (1035, 615), (860, 638), (815, 625)], 42, 4, dark, part='mag'); m.prism([(845, 340), (975, 320), (1030, 585), (875, 608)], 26, 4, steel, part='mag')
    m.prism([(868, 58), (880, 18), (935, 20), (995, 30), (990, 66)], 34, 6, dark, part='bolt'); m.prism([(140, 60), (140, 28), (155, 24), (200, 56)], 8, 0, dark, shift=(-50, 0)); m.prism([(1030, 88), (1075, 85), (1080, 100), (1050, 138), (1030, 128)], 13, 0, dark)
    m.save(m.P(120, 130, 0), m.P(700, 330, 0))

def bengala():
    m = Model('bengala', straighten('bengala', -.06, -.02, 1.15), .00023, (1010, 545)); gray, orange, black = (440, 360, 160, 70), (170, 190, 500, 60), (1010, 400, 90, 200); hole = (60, 215, 30, 60)
    m.pivot('barrel', 760, 300); m.pivot('glow', 300, 190); m.lathe(190, [(95, 128, 75, 300), (100, 132, 75, 300, 130), (800, 122, 72, 285)], 10, part='barrel'); m.lathe(190, [(95, 128, 60, 330, 35), (95.1, 96, 100, 300, 45), (330, 92, 170, 240, 72)], 10, inside=True, part='barrel'); m.lathe(190, [(330, 92, 170, 240, 72), (331, 2, 170, 240, 72)], 10, part='barrel')
    m.lathe(190, [(300, 70, 0, 0), (302, 1, 0, 0)], 8, part='glow'); w = m.white(); m.parts['glow'] = [(p, [m.uv(w[0], w[1])] * 3, n) for p, t, n in m.parts['glow']]
    m.prism([(98, 66), (98, 28), (125, 30), (190, 55), (775, 58), (775, 90), (98, 90)], 18, 4, (200, 70, 400, 12), part='barrel'); m.lathe(190, [(785, 126, 80, 290, 812), (848, 118, 80, 290, 850), (860, 60, 120, 260, 860)], 10)
    m.prism([(410, 312), (700, 296), (800, 260), (825, 85), (890, 92), (905, 200), (985, 245), (1066, 265), (1066, 292), (990, 350), (930, 480), (870, 505), (880, 430), (600, 440), (410, 460)], 52, 12, gray)
    m.prism([(590, 440), (640, 440), (650, 500), (665, 545), (710, 550), (800, 530), (830, 500), (845, 430), (905, 430), (900, 505), (835, 560), (700, 588), (610, 550), (585, 490)], 22, 3, (600, 470, 45, 60)); m.prism([(760, 425), (812, 425), (802, 480), (797, 520), (742, 518), (772, 480)], 11, 0, (770, 430, 30, 60))
    m.prism([(890, 150), (905, 110), (940, 95), (985, 90), (985, 108), (940, 140), (925, 188), (985, 240), (930, 225), (895, 200)], 15, 3, (930, 110, 40, 20)); m.prism([(930, 380), (1000, 300), (1068, 272), (1160, 475), (1180, 580), (1172, 665), (1125, 735), (1030, 778), (960, 755), (975, 610), (915, 500)], 50, 18, (935, 560, 50, 170))
    m2 = m.at, m.hand; m.at, m.hand = (0, 0, 0), (250, 190); m.lathe(190, [(110, 62, 100, 240, 300), (420, 62, 100, 240, 600), (424, 2, 100, 240, 600)], 8, part='vuelo'); m.lathe(190, [(60, 30, 0, 0), (62, 75, 0, 0), (110, 75, 0, 0), (112, 20, 0, 0)], 8, part='vuelo_glow'); m.parts['vuelo_glow'] = [(p, [m.uv(w[0], w[1])] * 3, n) for p, t, n in m.parts['vuelo_glow']]; m.at, m.hand = m2
    m.save(m.P(90, 190, 0), m.P(700, 560, 0))

def arpon():
    m = Model('arpon', straighten('arpon', -.36, 0, 1.05, cut=570), .00046, (135, 385), 'right'); rust, rope, wood, dark = (480, 100, 380, 50), (610, 310, 150, 200), (500, 190, 240, 30), (415, 300, 50, 80)
    m.lathe(107, [(440, 62, 45, 168), (870, 62, 45, 168)], 10); m.lathe(107, [(862, 62, 38, 176), (866, 76, 38, 176), (915, 76, 38, 176), (950, 66, 45, 172, 930)], 10, caps=(None, (430, 330, 12, 25)))
    m.prism([(75, 165), (90, 140), (200, 30), (370, 27), (455, 85), (455, 235), (370, 248), (135, 250)], 58, 20, (260, 40, 120, 40)); m.prism([(85, 58), (100, 65), (150, 85), (172, 76), (165, 100), (150, 150), (125, 110), (85, 72)], 13, 2, dark)
    m.prism([(95, 175), (140, 215), (225, 240), (215, 330), (195, 400), (210, 460), (200, 480), (75, 460), (25, 420), (50, 300)], 42, 15, (60, 260, 50, 140)); m.prism([(215, 305), (225, 336), (325, 341), (352, 305), (350, 240), (312, 240), (312, 300), (295, 318), (235, 318), (225, 305)], 15, 2, (300, 325, 25, 12)); m.prism([(235, 245), (265, 245), (262, 280), (276, 306), (245, 290)], 8, 0, dark)
    m.prism([(440, 160), (770, 160), (780, 195), (765, 226), (440, 230)], 38, 10, wood); m.wheel(560, 385, [(-76, 152), (-62, 152), (-62, 124), (62, 124), (62, 152), (76, 152)], 12, face=(492, 388, 88, 150), skin=[(585, 320, 14, 150), None, rope, None, (585, 320, 14, 150)])
    for x in (-86, 86): m.prism([(538, 130), (578, 130), (584, 400), (572, 420), (548, 420), (536, 400)], 8, 0, (440, 200, 12, 100), x=x, shift=(-88, 10))
    m.lathe(107, [(880, 13, 92, 122, 965), (1100, 13, 92, 122, 1060)], 6, part='warhead'); m.lathe(107, [(1008, 13, 80, 130, 1015), (1010, 24, 80, 130, 1015), (1042, 24, 80, 130, 1040), (1044, 13, 80, 130, 1040)], 6, part='warhead', flat=True)
    head = [(1176, 107), (1050, 42), (1096, 92), (1096, 122), (1090, 172)]; m.prism(head, 8, 3, None, part='warhead'); m.prism(head, 8, 3, None, part='warhead', turn=(90, 107)); m.tube([(1028, 128, 0), (955, 350, 0), (780, 415, 0), (668, 430, 0)], 9, (700, 340, 14, 60), part='warhead')
    keep = m.at, m.hand; m.at, m.hand = (0, 0, .2), (400, 107); m.lathe(107, [(400, 15, 92, 122, 965), (1100, 15, 92, 122, 1070)], 6, caps=((430, 330, 12, 25), None), part='vuelo'); m.prism(head, 9, 3, None, part='vuelo'); m.prism(head, 9, 3, None, part='vuelo', turn=(90, 107)); m.lathe(107, [(395, 26, 80, 130, 1015), (440, 26, 80, 130, 1040)], 6, part='vuelo'); m.at, m.hand = keep
    m.save(m.P(1150, 107, 0), m.P(790, 226, 0))

def gancho():
    m = Model('gancho', straighten('gancho', .27, 0, 1.1, cut=700), .00038, (140, 470), 'right'); dark, rope, light = (470, 170, 270, 40), (450, 440, 140, 150), (120, 370, 60, 60); calm = (500, 216, 220, 34)
    m.prism([(50, 280), (62, 232), (165, 132), (215, 112), (300, 114), (350, 130), (350, 362), (60, 352)], 60, 22, calm); m.prism([(335, 165), (420, 98), (480, 98), (480, 388), (340, 385)], 78, 20, calm); m.lathe(212, [(470, 88, 128, 285), (800, 88, 128, 285)], 10)
    m.lathe(212, [(796, 88, 140, 290, 800), (798, 97, 140, 290, 800), (842, 97, 140, 290, 830), (846, 60, 180, 260, 840), (800, 56, 300, 310, 795)], 10); m.lathe(212, [(800, 56, 300, 310, 795), (801, 2, 300, 310, 795)], 10); m.prism([(440, 280), (790, 280), (790, 388), (440, 388)], 72, 10, calm)
    m.prism([(700, 135), (740, 108), (785, 106), (785, 150), (700, 150)], 16, 3, dark); m.prism([(75, 172), (120, 142), (165, 150), (140, 185), (85, 212)], 15, 3, light); m.prism([(80, 350), (240, 355), (222, 590), (236, 650), (180, 690), (22, 650), (27, 600), (95, 450)], 46, 15, (170, 420, 50, 150))
    m.prism([(240, 360), (262, 360), (250, 430), (262, 440), (330, 445), (337, 380), (376, 380), (370, 473), (345, 475), (228, 455), (228, 420)], 14, 2, light); m.prism([(275, 370), (300, 370), (300, 410), (308, 432), (280, 420)], 8, 0, light)
    m.wheel(580, 510, [(-78, 126), (-64, 126), (-64, 104), (64, 104), (64, 126), (78, 126)], 12, face=(690, 525, 82, 118), skin=[(610, 470, 18, 120), None, rope, None, (610, 470, 18, 120)])
    for x in (-86, 86): m.prism([(556, 380), (604, 380), (600, 520), (580, 535), (560, 520)], 7, 0, light, x=x, shift=(115, 30))
    m.lathe(212, [(700, 26, 198, 268, 820), (1100, 26, 198, 268, 1090)], 8, part='warhead'); m.lathe(212, [(1094, 26, 180, 270, 1110), (1096, 40, 180, 270, 1110), (1140, 40, 180, 270, 1140), (1165, 18, 180, 270, 1155)], 8, part='warhead', caps=(None, (1140, 215, 14, 20)), flat=True)
    claw = [(915, 27), (1030, 43), (1072, 65), (1116, 115), (1134, 215), (1094, 215), (1078, 140), (1030, 85)]
    for a in (0, 90, 180, 270): m.prism([(u, 212 - (230 - v)) for u, v in claw], 12, 4, None, part='warhead', turn=(a + 45, 212), shift=(0, 18))
    m.save(m.P(1100, 212, 0), m.P(800, 388, 0))

def sierra():
    m = Model('sierra', straighten('sierra', -.21, 0, 1.35, cut=430), .00072, (955, 322)); rust, plate, dark = (260, 98, 400, 40), (780, 105, 130, 35), (395, 300, 18, 60)
    m.prism([(190, 84), (785, 84), (800, 140), (800, 228), (240, 228), (190, 190)], 64, 30, (260, 84, 400, 12)); m.prism([(752, 72), (900, 72), (965, 98), (972, 140), (1012, 165), (1020, 212), (965, 264), (800, 264), (752, 228)], 56, 14, plate)
    for x in (-60, 60): m.box(823, 146, 948, 256, 10, x=x, c=3, rim=plate); m.prism([(795 + math.cos(a) * r, 265 + math.sin(a) * r) for k in range(12) for a, r in ((k * math.pi / 6, 44), (k * math.pi / 6 + .22, 44), (k * math.pi / 6 + .28, 35), (k * math.pi / 6 + .48, 35))], 6, 0, dark, x=x * 1.12); m.prism([(150, 215), (245, 215), (300, 230), (300, 278), (250, 286), (155, 290)], 7, 2, plate, x=x * .5); m.prism([(735, 40), (762, 40), (762, 226), (735, 226)], 7, 0, dark, x=x * 1.25)
    m.box(735, 26, 762, 42, 82, rim=(640, 30, 90, 22), shift=(0, 60)); m.prism([(245, 226), (770, 222), (770, 262), (250, 272)], 28, 4, plate); m.prism([(378, 262), (412, 262), (412, 362), (460, 340), (460, 372), (385, 386)], 10, 0, dark); m.prism([(765, 255), (800, 255), (800, 345), (745, 366), (745, 340), (768, 330)], 10, 0, dark)
    m.lathe(352, [(425, 12, 330, 380), (432, 34, 320, 400), (490, 62, 295, 422), (555, 62, 295, 422), (558, 67, 290, 425), (580, 67, 290, 425), (583, 62, 290, 420), (685, 62, 288, 412), (688, 67, 286, 412), (712, 67, 286, 410), (716, 60, 290, 405), (758, 46, 300, 390)], 10, caps=(None, (740, 345, 15, 30))); m.box(510, 226, 586, 304, 46, c=6, rim=plate)
    m.prism([(885, 255), (985, 255), (1022, 368), (970, 392), (930, 375)], 32, 9, (935, 280, 40, 90)); m.prism([(848, 260), (865, 260), (865, 294), (915, 292), (920, 306), (850, 309)], 10, 0, dark); m.prism([(880, 256), (902, 256), (895, 285), (880, 290)], 6, 0, dark)
    m.prism([(960, 125), (1010, 98), (1050, 95), (1185, 110), (1165, 270), (1145, 280), (1095, 270), (1070, 212), (1052, 200), (1010, 205), (970, 200)], 32, 8, (1050, 105, 110, 40))
    def disc(part, u0, v0):
        n = 22; pt = lambda r, a: (u0 + math.cos(a) * r, v0 + math.sin(a) * r); tx = lambda r, a: m.uv(175 - abs(math.cos(a)) * r, 245 + abs(math.sin(a)) * r * .94); ring = [(r, a) for k in range(n) for r, a in ((112, k / n * 2 * math.pi), (142, (k + .25) / n * 2 * math.pi))]
        for sd in (-1, 1):
            for p, q in zip(ring, ring[1:] + ring[:1]): m.tri(part, [m.P(u0, v0, sd * 7), m.P(*pt(*p), sd * 2.5), m.P(*pt(*q), sd * 2.5)], [m.uv(120, 300), tx(*p), tx(*q)], (sd, 0, 0))
        for p, q in zip(ring, ring[1:] + ring[:1]): m.quad(part, [m.P(*pt(*p), -2.5), m.P(*pt(*q), -2.5), m.P(*pt(*q), 2.5), m.P(*pt(*p), 2.5)], [tx(*p), tx(*q), tx(*q), tx(*p)], np.array(m.P(*pt(1, p[1]), 0)) - np.array(m.P(u0, v0, 0)))
        m.wheel(u0, v0, [(-12, 26), (12, 26)], 6, part, face=(205, 262, 18, 18), skin=dark)
    disc('disc', 175, 245); m.pivot('disc', 175, 245); keep = m.at, m.hand, m.k; m.at, m.hand, m.k = (0, 0, 0), (175, 245), .0011; disc('vuelo', 175, 245); m.at, m.hand, m.k = keep
    m.save(m.P(60, 245, 0), m.P(590, 416, 0))

def caza():
    m = Model('caza', straighten('caza', -.68, .5, 1.45), .00092, (425, 108), 'right', size=768); wood, metal = (60, 75, 230, 45), (600, 22, 90, 18)
    m.prism([(20, 51), (325, 46), (365, 61), (400, 56), (455, 43), (480, 50), (955, 52), (957, 67), (920, 77), (690, 91), (560, 94), (480, 97), (430, 109), (375, 141), (355, 139), (315, 127), (32, 176)], 22, 9, wood); m.prism([(11, 58), (24, 50), (34, 50), (36, 176), (24, 178), (14, 150)], 22, 5, (14, 70, 12, 90)); m.prism([(912, 50), (960, 51), (960, 69), (918, 79)], 23, 9, (925, 55, 30, 18))
    m.lathe(37, [(452, 9, 25, 45), (456, 14, 22, 48), (478, 14, 20, 48), (482, 18, 18, 50), (585, 18, 16, 50), (588, 21, 16, 52), (690, 21, 18, 52), (698, 15, 24, 52), (790, 13, 30, 53), (960, 11, 36, 56), (1168, 9.5, 42, 59)], 8, caps=((465, 35, 6, 8), (20, 100, 4, 8)))
    m.prism([(1118, 30), (1134, 14), (1160, 13), (1160, 30)], 4, 0, metal, shift=(0, 14)); m.prism([(768, 27), (784, 11), (796, 11), (802, 20), (832, 27)], 9, 2, metal, shift=(0, 4)); m.prism([(461, 92), (480, 112), (540, 115), (558, 100), (562, 90), (574, 90), (566, 118), (545, 126), (478, 124), (458, 105)], 7, 1, (490, 116, 50, 8)); m.prism([(494, 92), (510, 92), (513, 112), (501, 108)], 4, 0, metal)
    m.lathe(37, [(440, 7, 25, 45), (470, 11, 22, 48), (500, 11, 22, 48)], 6, part='bolt', caps=((465, 35, 6, 8), None)); m.tube([(535, 36, 14), (540, 40, 30), (533, 55, 38), (528, 66, 42)], 5, (610, 30, 30, 8), 5, part='bolt'); m.tube([(528, 62, 42), (527, 76, 45)], 10, (610, 30, 30, 8), 6, part='bolt')
    m.save(m.P(1170, 37, 0), m.P(760, 78, 0))

def molotov():
    g = cv2.imread(os.path.join(SRC, 'molotov.jpg')); a = math.degrees(math.atan2(128, 645)); T = cv2.getRotationMatrix2D((512, 512), a, 1); hsv = cv2.cvtColor(g, cv2.COLOR_BGR2HSV); g[(hsv[..., 1] < 12) & (g.min(2) > 140)] = 255; g = cv2.warpAffine(g, T, (1024, 1024), borderValue=(255,) * 3)
    q = lambda x, y: tuple((T @ np.array([x, y, 1.])).tolist()); b, t = q(452, 838), q(578, 195); cx = (b[0] + t[0]) / 2; m = Model('molotov', g, .00037, (cx, b[1] - 230), at=(0, 0, 0), size=384); y0 = b[1]
    A = [(k + .5) / 10 * 2 * math.pi for k in range(11)]; R = [(0, 100), (14, 116), (385, 116), (440, 100), (478, 56), (600, 46), (604, 55), (640, 56), (650, 48), (651, 30)]; at = lambda r, h, c: ((cx + math.cos(c) * r - cx) * m.k, (h - 230) * m.k, math.sin(c) * r * m.k); tx = lambda r, h, c: m.uv(cx + math.cos(c) * r * .93, y0 - h - (1 - abs(math.sin(c))) * -12)
    for (h, r), (H, Q) in zip(R, R[1:]):
        for c, d in zip(A, A[1:]): f = lambda z: tuple((lambda n: n / np.linalg.norm(n))(np.array([math.cos(z), min(2, (r - Q) / max(1, H - h)), math.sin(z)]))); e = (c + d) / 2; m.quad('body', [at(r, h, c), at(r, h, d), at(Q, H, d), at(Q, H, c)], [tx(r, h, c), tx(r, h, d), tx(Q, H, d), tx(Q, H, c)], (math.cos(e), min(2, (r - Q) / max(1, H - h)), math.sin(e)), [f(c), f(d), f(d), f(c)])
    for c, d in zip(A, A[1:]): m.tri('body', [at(0, 0, 0), at(100, 0, c), at(100, 0, d)], [m.uv(cx, y0 - 30)] * 3, (0, -1, 0))
    rag = [q(*p) for p in [(566, 215), (575, 137), (640, 110), (710, 146), (738, 270), (766, 415), (752, 436), (720, 488), (686, 505), (668, 395), (640, 392), (652, 240), (628, 205), (612, 215)]]; off = cx - (rag[0][0] + rag[-1][0]) / 2; P = m.P
    m.P = lambda u, v, x: (m.k * (u - cx), (230 - (y0 - v)) * -m.k, x * m.k); m.prism(rag, 20, 9, None, move=(off, 6))
    w = m.white(); t0 = min(rag, key=lambda p: p[1]); tip = np.array(m.P(t0[0] + off, t0[1] + 26, 0)); top = tip + (0, .062, 0); L = [tip + (math.cos(c) * .017, .016, math.sin(c) * .017) for c in (0, 1.57, 3.14, 4.71)]
    for i in range(4): z = L[i - 1] + L[i] - 2 * tip; m.tri('glow', [tuple(top), tuple(L[i - 1]), tuple(L[i])], [m.uv(w[0], w[1])] * 3, z); m.tri('glow', [tuple(tip), tuple(L[i - 1]), tuple(L[i])], [m.uv(w[0], w[1])] * 3, z - (0, .1, 0))
    m.save((0, .16, -.1), (-.1, -.02, 0))

def shuriken():
    g = cv2.imread(os.path.join(SRC, 'shuriken.jpg')); N = 512; H = cv2.getPerspectiveTransform(np.float32([(205, 157), (868, 122), (870, 925), (205, 812)]), np.float32([(16, 16), (N - 16, 16), (N - 16, N - 16), (16, N - 16)])); g = cv2.warpPerspective(g, H, (N, N), borderValue=(255,) * 3, flags=cv2.INTER_AREA)
    m = Model('shuriken', g, 1, (0, 0), at=(0, 0, 0), size=192); q = 240; k = .06; T = lambda p: m.uv(N / 2 + p[0] * q, N / 2 + p[1] * q); star = []; core = []
    for i in range(4):
        r = lambda p: (p[0] * [1, 0, -1, 0][i] - p[1] * [0, 1, 0, -1][i], p[0] * [0, 1, 0, -1][i] + p[1] * [1, 0, -1, 0][i]); star += [r(p) for p in ((-1, -1), (-.27, -.72), (-.22, -.58), (0, -.5), (.22, -.58), (.27, -.72))]; core += [r(p) for p in ((-.74, -.74), (-.3, -.56), (-.2, -.5), (0, -.44), (.2, -.5), (.3, -.56))]
    hole = [(math.cos(a) * .2, math.sin(a) * .2) for a in (math.atan2(p[1], p[0]) for p in core)]; lip = [(p[0] * 1.35, p[1] * 1.35) for p in hole]; h = .0045; at = lambda p, z: (p[0] * k, -p[1] * k, z); n = len(star)
    for i in range(n):
        for sd in (-1, 1):
            Z = (0, 0, sd); m.quad('body', [at(star[i - 1], 0), at(star[i], 0), at(core[i], sd * h), at(core[i - 1], sd * h)], [T(star[i - 1]), T(star[i]), T(core[i]), T(core[i - 1])], Z); m.quad('body', [at(core[i - 1], sd * h), at(core[i], sd * h), at(lip[i], sd * h), at(lip[i - 1], sd * h)], [T(core[i - 1]), T(core[i]), T(lip[i]), T(lip[i - 1])], Z); m.quad('body', [at(lip[i - 1], sd * h), at(lip[i], sd * h), at(hole[i], sd * h * .7), at(hole[i - 1], sd * h * .7)], [T(lip[i - 1]), T(lip[i]), T((hole[i][0] * 1.18, hole[i][1] * 1.18)), T((hole[i - 1][0] * 1.18, hole[i - 1][1] * 1.18))], Z)
        a, b = hole[i - 1], hole[i]; m.quad('body', [at(a, -h * .7), at(b, -h * .7), at(b, h * .7), at(a, h * .7)], [T((a[0] * 1.2, a[1] * 1.2)), T((b[0] * 1.2, b[1] * 1.2)), T((b[0] * 1.3, b[1] * 1.3)), T((a[0] * 1.3, a[1] * 1.3))], (-a[0], a[1], 0))
    m.save((0, 0, -.06), (0, -.02, .03))

def lapa():
    g = cv2.imread(os.path.join(SRC, 'lapa.jpg')); m = Model('lapa', g, 1, at=(0, 0, 0), size=512); k = .1; Q = {  # caras de la lámina: arriba izquierda, arriba derecha, abajo derecha, abajo izquierda
        'tan': [(352, 505), (452, 462), (452, 580), (362, 622)], 'tantop': [(528, 402), (622, 368), (625, 440), (542, 468)], 'end': [(278, 462), (338, 490), (344, 620), (282, 598)], 'olive': [(372, 690), (448, 648), (448, 775), (378, 815)], 'olivetop': [(350, 640), (440, 602), (448, 640), (372, 680)], 'olend': [(925, 300), (952, 312), (944, 380), (922, 398)],
        'text': [(600, 640), (812, 548), (812, 655), (600, 762)], 'edge': [(592, 622), (800, 535), (812, 548), (600, 640)], 'strap': [(412, 465), (458, 442), (484, 585), (440, 600)], 'timer': [(424, 264), (640, 196), (760, 264), (540, 350)], 'tfront': [(542, 356), (760, 270), (760, 288), (542, 372)], 'tside': [(424, 272), (536, 352), (536, 370), (424, 290)], 'wood': [(290, 640), (330, 665), (338, 800), (296, 760)]}
    def face(c, name, out, part='body', flip=False): t = [m.uv(*z) for z in Q[name]]; t = [t[1], t[0], t[3], t[2]] if flip else t; m.quad(part, [tuple(v * k for v in p) for p in c], t, out)
    def log(x1, x2, y, z, r, s, side, top, end, c=.45):
        """Cartucho achaflanado tumbado a lo largo de x, en s tramos."""
        pr = [(-r, -r * c), (-r, r * c), (-r * c, r), (r * c, r), (r, r * c), (r, -r * c), (r * c, -r), (-r * c, -r)]
        for i in range(s):
            a, b = x1 + (x2 - x1) * i / s, x1 + (x2 - x1) * (i + 1) / s
            for j in range(8): p, q = pr[j], pr[(j + 1) % 8]; face([(a, y + q[1], z + q[0]), (b, y + q[1], z + q[0]), (b, y + p[1], z + p[0]), (a, y + p[1], z + p[0])] if j < 4 else [(a, y + p[1], z + p[0]), (b, y + p[1], z + p[0]), (b, y + q[1], z + q[0]), (a, y + q[1], z + q[0])], top if j in (1, 2, 3) else side, (0, p[1] + q[1], p[0] + q[0]), flip=i % 2 == 1)
        t = [m.uv(*w) for w in Q[end]]; f = lambda p: tuple((np.array(t[3]) + (np.array(t[2]) - t[3]) * (p[0] / r + 1) / 2) + (np.array(t[0]) - t[3]) * (p[1] / r + 1) / 2)
        for x, d in ((x1, -1), (x2, 1)):
            for j in range(1, 7): m.tri('body', [tuple(v * k for v in (x, y + w[1], z + w[0])) for w in (pr[0], pr[j], pr[j + 1])], [f(w) for w in (pr[0], pr[j], pr[j + 1])], (d, 0, 0))
    for z in (-.25, .25): log(-1, .8, .12, z, .25, 4, 'tan', 'tantop', 'end'); log(.78, 1, .12, z, .275, 1, 'olive', 'olivetop', 'olend')
    for z in (-.47, .0, .47): log(-.92, .9, -.3, z, .235, 4, 'tan', 'tantop', 'wood')
    for z in (-.5, .5): log(-.8, -.46, -.3, z, .26, 1, 'olive', 'olivetop', 'olend'); log(.68, .98, -.3, z, .26, 1, 'olive', 'olivetop', 'olend')
    def block(x1, x2, y1, y2, z1, z2, top, front, side):
        face([(x1, y2, z1), (x2, y2, z1), (x2, y2, z2), (x1, y2, z2)], top, (0, 1, 0)); face([(x1, y2, z2), (x2, y2, z2), (x2, y1, z2), (x1, y1, z2)], front, (0, 0, 1)); face([(x2, y2, z1), (x1, y2, z1), (x1, y1, z1), (x2, y1, z1)], front, (0, 0, -1)); face([(x1, y2, z1), (x1, y2, z2), (x1, y1, z2), (x1, y1, z1)], side, (-1, 0, 0)); face([(x2, y2, z2), (x2, y2, z1), (x2, y1, z1), (x2, y1, z2)], side, (1, 0, 0))
    block(-.22, .5, -.52, -.12, .6, .8, 'edge', 'text', 'olive'); block(-.42, .42, .32, .5, -.36, .3, 'timer', 'tfront', 'tside')
    ring = [(-.6, .12), (-.52, .3), (-.38, .4), (.38, .4), (.52, .3), (.76, -.1), (.79, -.42), (.68, -.57), (-.68, -.57), (-.79, -.42), (-.76, -.1)]; ring = ring[1:]
    for x in (-.44, .52):
        for j in range(len(ring)): p, q = ring[j - 1], ring[j]; o = (0, p[1] + q[1], p[0] + q[0]); face([(x, p[1], p[0]), (x + .17, p[1], p[0]), (x + .17, q[1], q[0]), (x, q[1], q[0])], 'strap', o)
        for j in range(1, len(ring) - 1): m.tri('body', [tuple(v * k for v in (x, w[1], w[0])) for w in (ring[0], ring[j], ring[j + 1])], [m.uv(430, 520)] * 3, (-1, 0, 0)); m.tri('body', [tuple(v * k for v in (x + .17, w[1], w[0])) for w in (ring[0], ring[j], ring[j + 1])], [m.uv(430, 520)] * 3, (1, 0, 0))
    W = lambda *l: [tuple(v * k for v in p) for p in l]; red, blue, yel, iron = (425, 309, 12, 4), (640, 466, 12, 4), (467, 349, 12, 4), (100, 590, 20, 8)
    for i, c in enumerate((red, blue, yel)): z = -.12 + i * .14; m.tube(W((-.4, .43, z), (-.62, .52, z + .02), (-.88, .46, z + .06), (-1.06, .24, z + .06), (-1.08, -.02, .12 + i * .05), (-1.02, -.16, .2 + i * .02)), .0042, c, 4, world=True)
    for i, c in enumerate((blue, red, yel)): x = -.02 + i * .16; m.tube(W((x, .41, .28), (x + .06, .43, .42), (x + .1, .28, .56), (x + .02, .02, .62), (-.12 + i * .05, -.12, .76)), .0042, c, 4, world=True)
    m.tube(W(*[(-1.24 + math.cos(a) * .19, -.17, .22 + math.sin(a) * .19) for a in (i / 9 * 2 * math.pi for i in range(9))]), .0045, iron, 4, world=True, closed=True)
    w = m.white(); face0 = [tuple(v * k for v in p) for p in ((.31, .506, .055), (.39, .506, .055), (.39, .506, .135), (.31, .506, .135))]; m.quad('glow', face0, [m.uv(w[0], w[1])] * 4, (0, 1, 0)); m.save((0, .05, -.1), (-.12, -.02, 0))

def beretta(): # corredera abierta por arriba: el cañón asoma entero
    m = Model('beretta', straighten('beretta', -.165, 0, 1.25), .00025, (965, 440)); P = m.prism; m.prism = lambda l, w, bev=0, *a, x=0, **k: P(l, w * 1.45, bev * 1.3, *a, x=x * 1.45, **k) # la de verdad es más ancha de lo que cabe suponer por la lámina, y así no se la come la mano
    steel, dark, gray = (290, 160, 340, 50), (985, 500, 90, 90), (290, 240, 180, 30)
    m.lathe(110, [(38, 46, 82, 158, 98), (128, 46, 82, 158), (130, 33, 72, 118, 260), (700, 33, 68, 114, 690)], 8); m.lathe(110, [(38, 46, 82, 160, 60), (38.1, 25, 90, 150, 55), (76, 25, 100, 140, 48), (77, 1, 110, 125, 48)], 8, inside=True)
    m.prism([(80, 64), (188, 70), (262, 132), (630, 126), (690, 52), (935, 49), (1030, 62), (1076, 96), (1100, 130), (1120, 198), (262, 227), (190, 212), (80, 206)], 42, 9, steel, part='bolt', front={0: [(82, 195), (82, 75), (112, 75), (112, 195)]})
    m.prism([(100, 68), (112, 45), (155, 40), (166, 66)], 7, 0, dark, part='bolt'); m.prism([(930, 52), (944, 24), (970, 28), (975, 42), (988, 36), (1006, 42), (1014, 64)], 27, 3, dark, part='bolt')
    for x in (-43, 43): m.prism([(972, 117), (1005, 112), (1022, 98), (1062, 102), (1064, 138), (1030, 146), (975, 136)], 5, 2, (985, 118, 40, 14), part='bolt', x=x)
    m.prism([(80, 206), (190, 212), (238, 226), (238, 290), (205, 274), (116, 277), (90, 262)], 32, 6, dark, front={0: [(90, 250), (82, 212), (108, 212), (112, 250)]})
    m.prism([(236, 228), (740, 212), (1060, 204), (1118, 204), (1128, 256), (900, 262), (780, 268), (720, 291), (560, 294), (520, 290), (465, 280), (236, 290)], 36, 5, gray)
    m.prism([(524, 288), (640, 294), (612, 322), (601, 355), (621, 393), (680, 407), (742, 397), (788, 374), (862, 384), (850, 408), (812, 419), (720, 438), (655, 432), (590, 413), (543, 396), (543, 336)], 16, 3, (550, 345, 30, 45)); m.prism([(700, 286), (752, 280), (752, 334), (728, 368), (681, 398), (653, 386), (690, 354), (700, 326)], 8, 0, (700, 300, 40, 40))
    m.prism([(776, 266), (900, 260), (1090, 300), (1086, 350), (1108, 425), (1146, 560), (1149, 605), (1140, 644), (960, 668), (850, 628), (853, 560), (836, 470), (815, 418), (852, 392), (792, 378), (794, 312)], 28, 7, (860, 440, 40, 170))
    m.prism([(886, 246), (960, 236), (1010, 206), (1116, 206), (1127, 254), (1086, 300), (1082, 350), (1106, 425), (1141, 550), (1146, 602), (1138, 640), (988, 663), (962, 600), (936, 490), (916, 380), (905, 300)], 40, 9, dark)
    for x in (-37, 37): m.prism([(756, 226), (850, 208), (958, 210), (958, 234), (900, 238), (886, 254), (766, 257)], 5, 2, (780, 225, 90, 20), x=x); m.prism([(612, 220), (690, 214), (722, 218), (722, 234), (690, 236), (676, 264), (650, 270), (640, 284), (616, 280)], 4, 1, (630, 230, 40, 20), x=x)
    for x in (-30, 30): m.prism([(860, 390), (898, 380), (930, 388), (934, 415), (905, 428), (866, 424)], 9, 2, dark, x=x)
    m.prism([(1112, 206), (1180, 239), (1124, 256)], 14, 3, (1130, 225, 30, 16)); m.prism([(1050, 78), (1072, 68), (1106, 82), (1110, 104), (1092, 104), (1086, 126), (1060, 120)], 10, 2, dark)
    m.prism([(850, 628), (960, 668), (1104, 651), (1104, 666), (950, 697), (880, 684), (850, 660)], 34, 5, dark, part='mag'); m.prism([(890, 330), (1035, 312), (1090, 645), (905, 640)], 19, 3, gray, part='mag')
    m.save(m.P(36, 110, 0), m.P(720, 330, 0))

def smg():
    m = Model('smg', straighten('smg', -.2, 0, 1.3, wipe=[[(0, 860), (420, 800), (582, 740), (582, 1024), (0, 1024)], [(698, 700), (1024, 640), (1024, 1024), (698, 1024)]], flat=([(350, 102), (1080, 112), (1080, 292), (355, 340)], [(350, 100), (1080, 100), (1080, 310), (350, 310)], (1160, 960))), .00042, (760, 480)); top, dark = (510, 78, 230, 16), (630, 640, 55, 190)
    m.lathe(185, [(150, 38, 148, 223, 190), (262, 38, 148, 223), (264, 54, 132, 240, 322), (322, 54, 132, 240, 325), (324, 36, 148, 223)], 8); m.lathe(185, [(150, 38, 150, 220, 165), (150.1, 25, 165, 205, 150), (230, 25, 165, 205, 145), (231, 2, 165, 205, 145)], 8, inside=True)
    m.prism([(320, 100), (1000, 100), (1088, 108), (1092, 300), (1080, 312), (350, 312), (320, 290)], 55, 8, top, front={0: [(290, 262), (275, 80), (345, 102), (345, 305)]})
    for x in (-32, 32): m.prism([(332, 102), (330, 60), (365, 52), (408, 80), (408, 102)], 7, 2, x=x)
    m.prism([(412, 104), (412, 45), (458, 48), (460, 58), (498, 64), (498, 104)], 18, 4, part='bolt'); m.prism([(900, 104), (905, 82), (925, 82), (930, 104)], 14, 2, top, shift=(-300, 0))
    m.prism([(690, 312), (885, 316), (842, 372), (840, 430), (866, 545), (862, 620), (690, 612)], 38, 8, dark); m.prism([(702, 600), (790, 600), (784, 900), (695, 895)], 26, 4, dark, part='mag'); m.prism([(704, 340), (788, 340), (790, 600), (702, 600)], 25, 3, dark, part='mag', shift=(0, 285))
    m.prism([(475, 306), (520, 306), (520, 360), (535, 378), (640, 378), (668, 350), (668, 380), (645, 412), (552, 412), (488, 375)], 14, 2, dark); m.prism([(590, 306), (625, 306), (610, 370), (578, 360), (592, 335)], 8, 0, dark)
    m.tube([(1112, 340, -46), (1118, 105, -46), (1088, 66, -46), (880, 80, -40), (770, 82, -28), (770, 82, 28), (880, 80, 40), (1088, 66, 46), (1118, 105, 46), (1112, 340, 46)], 12, (1108, 130, 26, 110), 5); m.prism([(1062, 285), (1125, 280), (1158, 350), (1135, 398), (1075, 398), (1056, 330)], 57, 6, dark)
    m.save(m.P(145, 185, 0), m.P(560, 400, 0))

def fusil():
    m = Model('fusil', straighten('fusil', -.25, 0, 1.25), .00078, (905, 225), size=768); steel, wood, dark = (680, 45, 200, 30), (430, 60, 130, 32), (665, 195, 30, 60)
    m.lathe(138, [(20, 15, 132, 165, 60), (22, 18, 132, 165, 62), (66, 18, 132, 165, 66), (68, 13, 122, 150, 110), (400, 13, 118, 145)], 8, caps=((38, 152, 8, 8), None)); m.lathe(160, [(90, 4, 152, 168, 130), (400, 4, 145, 158)], 5); m.lathe(77, [(255, 14, 62, 92, 300), (400, 14, 62, 92)], 8)
    m.prism([(50, 122), (120, 122), (120, 160), (85, 176), (60, 172)], 17, 4); m.prism([(48, 47), (68, 47), (92, 60), (112, 128), (60, 128), (56, 100)], 7, 2); m.prism([(232, 120), (262, 70), (300, 62), (300, 95), (262, 128), (262, 168), (235, 168)], 16, 4)
    m.prism([(385, 58), (420, 48), (548, 40), (578, 50), (578, 100), (420, 100), (385, 92)], 26, 9, wood); m.prism([(382, 100), (640, 100), (640, 165), (610, 175), (570, 162), (430, 165), (385, 152)], 31, 9, (470, 115, 120, 40))
    m.prism([(575, 45), (640, 42), (880, 30), (905, 35), (950, 85), (950, 148), (860, 155), (640, 164), (640, 112), (575, 108)], 28, 8, steel); m.prism([(552, 48), (560, 28), (640, 30), (640, 20), (662, 30), (662, 48)], 13, 2, steel)
    m.prism([(945, 82), (985, 88), (1018, 70), (1145, 74), (1168, 95), (1168, 205), (1150, 213), (945, 148)], 22, 8, (1020, 80, 110, 40)); m.prism([(1160, 80), (1178, 95), (1175, 205), (1155, 215)], 23, 3, dark)
    m.prism([(858, 150), (930, 150), (942, 262), (935, 280), (910, 290), (872, 278), (866, 262)], 20, 6, (890, 180, 30, 80)); m.prism([(690, 155), (774, 155), (770, 215), (752, 280), (717, 350), (652, 432), (600, 365), (645, 310), (680, 240)], 17, 4, dark, part='mag'); m.pivot('mag', 690, 165)
    m.prism([(785, 158), (795, 190), (850, 192), (855, 155), (864, 155), (860, 203), (792, 204), (775, 160)], 8, 0, dark); m.prism([(828, 152), (842, 152), (838, 182), (828, 188), (818, 180)], 5, 0, dark); m.prism([(790, 92), (822, 92), (822, 106), (790, 106)], 13, 3, (640, 60, 30, 20), part='bolt', x=-36)
    m.save(m.P(20, 138, 0), m.P(510, 165, 0))

def franco():
    m = Model('franco', straighten('franco', -.14, 0, 1.2, wipe=[[(0, 612), (1024, 612), (1024, 1024), (0, 1024)], [(0, 570), (620, 600), (620, 620), (0, 620)]]), .00108, (975, 245), size=768); steel, green, dark = (120, 130, 400, 14), (520, 185, 180, 20), (765, 235, 30, 80)
    m.lathe(152, [(22, 26, 128, 183, 55), (56, 26, 128, 183), (58, 21, 128, 178), (700, 19, 122, 168, 440), (702, 23, 118, 150), (760, 23, 112, 150)], 8, caps=((34, 155, 9, 18), None)); m.prism([(730, 110), (950, 112), (960, 120), (960, 150), (755, 150), (730, 135)], 23, 7, (780, 120, 120, 14))
    m.prism([(442, 160), (498, 152), (940, 146), (975, 152), (1045, 157), (1045, 188), (1000, 190), (985, 205), (945, 205), (900, 200), (880, 225), (830, 215), (750, 222), (735, 210), (500, 216), (442, 200)], 25, 8, green)
    m.prism([(945, 190), (985, 190), (988, 222), (1005, 240), (1020, 240), (1035, 222), (1035, 185), (1062, 185), (1062, 246), (1045, 270), (1000, 285), (985, 297), (952, 290)], 21, 7, green); m.prism([(1040, 156), (1155, 150), (1155, 240), (1040, 242), (1040, 200)], 21, 7, green)
    m.prism([(1035, 150), (1050, 136), (1120, 136), (1152, 147), (1148, 160), (1045, 160)], 23, 5, dark); m.prism([(1150, 142), (1178, 145), (1172, 275), (1152, 268)], 24, 4, dark); m.prism([(1082, 235), (1145, 235), (1145, 270), (1085, 266)], 13, 3, dark)
    m.prism([(795, 205), (878, 205), (878, 327), (795, 327)], 17, 3, dark, part='mag', shift=(0, 0)); m.prism([(888, 222), (905, 232), (930, 230), (938, 200), (946, 200), (942, 240), (905, 243), (886, 233)], 7, 0, dark); m.prism([(915, 200), (930, 200), (922, 226), (912, 224)], 4, 0, dark)
    m.lathe(64, [(610, 36, 24, 100, 665), (650, 37, 24, 100, 670), (700, 35, 26, 97), (770, 21, 42, 85), (800, 20, 42, 85), (905, 20, 45, 85, 920), (930, 24, 42, 90), (1004, 24, 44, 92), (1012, 19, 46, 90, 1004)], 8, caps=((632, 62, 14, 26), (632, 62, 14, 26)))
    m.prism([(828, 24), (866, 24), (866, 48), (828, 48)], 17, 4, dark, shift=(0, 0)); m.prism([(860, 55), (892, 55), (892, 85), (860, 85)], 31, 4, dark)
    for u in (775, 868): m.prism([(u, 40), (u + 38, 40), (u + 38, 114), (u, 114)], 13, 3, dark)
    m.pivot('bolt', 940, 130); m.lathe(130, [(905, 11, 120, 145, 930), (968, 11, 120, 145, 950)], 6, part='bolt', caps=((632, 62, 14, 26), (950, 130, 5, 8))); m.tube([(925, 130, -12), (928, 140, -34), (936, 165, -46)], 6, (912, 140, 14, 20), 5, part='bolt'); m.tube([(934, 160, -44), (942, 188, -52)], 11, (935, 172, 18, 18), 6, part='bolt')
    m.save(m.P(20, 152, 0), m.P(640, 205, 0))

def granada():
    m = Model('granada', straighten('granada', -.21, 0, 1.5, wipe=[[(0, 745), (1024, 745), (1024, 1024), (0, 1024)]]), .00073, (868, 255), size=768); steel, dark, green = (190, 95, 230, 14), (385, 165, 60, 90), (230, 215, 60, 110)
    m.lathe(118, [(60, 55, 66, 178, 112), (300, 53, 65, 170), (436, 53, 62, 160)], 10); m.lathe(118, [(60, 55, 66, 178, 100), (60.1, 43, 90, 150, 55), (200, 43, 90, 150, 60), (201, 2, 90, 150, 60)], 10, inside=True); m.prism([(72, 70), (72, 45), (110, 45), (125, 70)], 7, 2)
    m.prism([(432, 62), (478, 66), (482, 180), (478, 300), (432, 300)], 66, 18, dark); m.prism([(738, 72), (770, 72), (788, 170), (780, 255), (738, 300)], 66, 18, dark); m.prism([(440, 296), (770, 296), (740, 316), (500, 332)], 40, 6, (505, 322, 180, 10))
    m.pivot('drum', 610, 195); m.lathe(195, [(484, 100, 90, 320, 585), (494, 112, 85, 320, 592), (724, 112, 82, 318, 712), (734, 100, 82, 318, 716)], 12, part='drum', caps=((535, 200, 38, 90), (535, 200, 38, 90)))
    for i in range(6): a = i / 6 * 2 * math.pi; m.lathe(195 - math.sin(a) * 104, [(500, 13, 232, 262, 640), (720, 13, 232, 262, 700)], 5, part='drum', x=math.cos(a) * 104)
    m.prism([(392, 30), (640, 32), (740, 45), (740, 72), (640, 68), (478, 68), (432, 66), (392, 62)], 18, 5, (440, 48, 180, 12)); m.prism([(638, 48), (642, 25), (700, 27), (712, 18), (750, 28), (762, 70), (640, 68)], 17, 3, dark, shift=(0, 0))
    m.prism([(755, 65), (800, 100), (905, 105), (905, 185), (800, 195), (770, 200)], 27, 7, (800, 128, 40, 8)); m.pivot('hammer', 812, 100); m.prism([(800, 105), (815, 72), (808, 62), (845, 64), (845, 75), (828, 80), (824, 105)], 7, 2, dark, part='hammer')
    m.lathe(133, [(895, 23, 108, 160, 920), (985, 23, 108, 160, 950)], 8); m.prism([(922, 102), (980, 72), (1150, 72), (1150, 160), (950, 168)], 23, 9, (1000, 82, 130, 14)); m.prism([(1145, 74), (1182, 85), (1160, 240), (1130, 240), (1132, 160)], 24, 4, dark); m.prism([(1008, 158), (1045, 158), (1135, 218), (1135, 238)], 9, 2, dark)
    m.prism([(820, 185), (890, 185), (890, 215), (942, 300), (940, 318), (875, 345), (822, 325), (800, 255)], 22, 8, green); m.prism([(190, 165), (325, 165), (325, 190), (310, 205), (322, 345), (315, 360), (265, 366), (230, 360), (202, 345), (190, 205)], 27, 10, green, move=(110, 0))
    m.prism([(790, 192), (800, 192), (800, 232), (815, 240), (812, 250), (784, 250)], 7, 0, dark)
    m.save(m.P(60, 118, 0), m.P(370, 235, 0))

def taser():
    m = Model('taser', straighten('taser', -.17, 0, 1.15, wipe=[[(0, 740), (700, 700), (720, 728), (1024, 720), (1024, 1024), (0, 1024)]], cut=640), .00026, (1030, 470)); gray, dark, yel = (500, 50, 130, 30), (200, 200, 120, 40), (60, 170, 25, 180)
    m.prism([(200, 170), (290, 130), (390, 100), (408, 506), (205, 458)], 74, 14, (200, 100, 120, 50)); m.prism([(150, 160), (212, 168), (222, 452), (165, 448)], 64, 6, (90, 125, 60, 12), part='mag', front={0: [(178, 445), (158, 175), (30, 120), (55, 365)]})
    m.prism([(380, 100), (455, 78), (720, 76), (750, 110), (750, 460), (408, 508)], 80, 14, gray); m.prism([(352, 495), (405, 495), (715, 455), (690, 520), (500, 550), (388, 540)], 52, 10, (480, 510, 180, 25)); m.prism([(318, 116), (342, 60), (405, 60), (455, 90), (455, 116)], 22, 4, dark, shift=(0, -20))
    m.prism([(745, 112), (945, 112), (985, 75), (1140, 78), (1175, 190), (1115, 245), (975, 205), (745, 210)], 62, 12, (760, 60, 140, 20)); m.prism([(1000, 80), (1010, 58), (1060, 60), (1075, 80)], 30, 5, dark, shift=(0, -18))
    m.prism([(740, 325), (880, 308), (880, 372), (740, 442)], 32, 6, (770, 350, 70, 20)); m.prism([(815, 205), (880, 205), (852, 330), (800, 320), (818, 270)], 14, 3, (830, 225, 40, 80))
    m.prism([(880, 200), (975, 200), (1115, 240), (1110, 305), (1155, 385), (1175, 510), (1162, 575), (1030, 637), (950, 632), (895, 598), (890, 500), (860, 385), (880, 330)], 56, 18, (900, 400, 60, 160))
    for x in (-26, 26): m.prism([(140, 262), (156, 262), (156, 345), (140, 345)], 5, 0, x=x, part='glow')
    m.plain('glow'); m.save(m.P(145, 300, 0), m.P(620, 540, 0))

def trabuco():
    m = Model('trabuco', straighten('trabuco', -.03, 0, 1.15, wipe=[[(0, 712), (1024, 700), (1024, 1024), (0, 1024)]]), .0009, (225, 300), 'right', size=768); wood, brass, iron = (520, 215, 220, 60), (560, 150, 200, 25), (352, 95, 28, 70)
    m.prism([(25, 265), (40, 240), (170, 222), (215, 245), (290, 180), (305, 165), (400, 160), (400, 205), (480, 290), (470, 310), (330, 305), (300, 335), (270, 378), (240, 387), (215, 385), (205, 375), (100, 445), (72, 447), (50, 425), (35, 380)], 33, 13, wood)
    m.prism([(395, 195), (820, 205), (820, 300), (640, 318), (470, 312), (395, 300)], 33, 12, wood); m.lathe(192, [(385, 42, 142, 205), (515, 42, 142, 205), (518, 47, 140, 208, 530), (545, 47, 140, 208, 540), (548, 41, 145, 208), (780, 45, 140, 210), (850, 62, 125, 300, 840), (920, 92, 100, 315, 900), (985, 124, 60, 360, 935), (1000, 132, 60, 360, 940)], 12)
    m.lathe(192, [(1000, 132, 60, 360, 1000), (1002, 120, 50, 370, 1120), (930, 84, 80, 340, 1080), (860, 48, 120, 300, 1010), (800, 34, 150, 280, 975), (799, 2, 150, 280, 975)], 12, inside=True); m.prism([(258, 215), (290, 195), (420, 190), (465, 240), (462, 268), (425, 276), (300, 268), (262, 245)], 37, 3)
    m.pivot('hammer', 312, 200, 34); m.prism([(298, 200), (290, 120), (302, 100), (302, 72), (340, 72), (342, 95), (325, 105), (330, 200)], 9, 2, iron, part='hammer', x=42); m.pivot('frizzen', 384, 185, 34); m.prism([(347, 82), (385, 84), (387, 190), (347, 186)], 11, 2, iron, part='frizzen', x=34)
    m.prism([(305, 300), (318, 300), (325, 345), (350, 365), (378, 358), (388, 325), (380, 300), (412, 300), (410, 355), (398, 375), (350, 378), (318, 362)], 13, 2, brass); m.prism([(335, 298), (355, 298), (360, 350), (348, 350)], 5, 0, iron)
    m.lathe(316, [(480, 7, 315, 340, 660), (868, 7, 318, 342, 840), (870, 15, 316, 352, 875), (898, 15, 316, 352, 890)], 6, part='rod', caps=(None, (885, 335, 8, 12)))
    m.save(m.P(1000, 192, 0), m.P(620, 318, 0))

def minigun():
    m = Model('minigun', straighten('minigun', -.4, 0, 1.45), .00088, (1122, 125), size=768); steel, dark, rust = (870, 128, 130, 16), (640, 100, 80, 22), (1065, 290, 40, 55)
    m.pivot('barrels', 400, 205)
    for i in range(6): a = (i + .5) / 6 * 2 * math.pi; r = ((152, 190), (196, 236), (240, 278))[i % 3]; m.lathe(205 - math.sin(a) * 54, [(40, 17, *r, 560), (240, 17, *r, 640), (480, 17, *r, 560), (740, 17, *r, 730)], 6, part='barrels', x=math.cos(a) * 54, caps=((38, 213, 9, 13), None))
    for u, t in ((110, 185), (225, 290), (450, 505)): m.lathe(205, [(u, 80, 135, 290, t - 5), (u + 1, 88, 135, 290, t - 2), (u + 30, 88, 135, 290, t + 8), (u + 31, 80, 135, 290, t + 8)], 10, part='barrels', caps=((480, 235, 14, 24), (480, 235, 14, 24)))
    m.lathe(205, [(70, 14, 152, 190, 260), (740, 14, 152, 190, 400)], 5, part='barrels'); m.lathe(205, [(705, 88, 190, 310, 815), (712, 98, 190, 310, 820), (800, 98, 190, 310, 838), (806, 86, 190, 310, 842)], 10, caps=((765, 270, 10, 14), None))
    m.lathe(205, [(804, 84, 122, 262, 950), (960, 84, 122, 262, 980), (1060, 82, 125, 265, 1050), (1095, 58, 150, 260, 1085)], 10, caps=(None, (1080, 245, 12, 14))); m.box(765, 92, 850, 128, 104, c=5, rim=(640, 95, 120, 22), shift=(40, 62))
    m.tube([(808, 100, -74), (808, 38, -74), (808, 24, -58), (808, 24, 58), (808, 38, 74), (808, 100, 74)], 11, (740, 52, 66, 18), 6); m.prism([(860, 122), (1010, 124), (1050, 150), (1060, 170), (860, 170)], 34, 8, steel, move=(0, -8))
    m.lathe(180, [(940, 30, 168, 218), (1036, 30, 168, 218), (1038, 21, 180, 212), (1088, 21, 182, 210)], 8, x=-80, caps=((930, 200, 8, 14), (1080, 196, 6, 10))); m.lathe(300, [(818, 26, 298, 346, 850), (884, 32, 295, 350, 880), (888, 40, 280, 368, 930), (1000, 40, 280, 368, 950), (1006, 46, 290, 352, 1080), (1108, 46, 290, 352, 1095), (1112, 26, 285, 335, 1125), (1146, 24, 285, 335, 1138)], 8, x=-46, caps=((860, 322, 14, 18), (1138, 310, 5, 14)))
    m.box(850, 225, 968, 268, 60, c=5, rim=(870, 245, 90, 18), x=-30, shift=(0, 0)); m.box(850, 260, 1010, 292, 40, rim=dark, shift=(80, -20)); m.prism([(1060, 186), (1180, 190), (1180, 208), (1060, 206)], 30, 3, rust); m.prism([(1092, 192), (1095, 95), (1055, 65), (1090, 42), (1130, 60), (1168, 150), (1168, 192)], 19, 6, (1105, 80, 40, 90))
    m.prism([(1105, 206), (1118, 206), (1112, 238), (1128, 245), (1138, 206), (1148, 206), (1138, 253), (1118, 253), (1102, 240)], 7, 0, rust)
    m.pivot('belt', 905, 245); m.ribbon([(240, -86), (258, -112), (310, -128), (370, -126), (425, -104), (462, -62), (474, -10), (462, 42), (425, 82), (370, 100), (310, 98), (262, 78)], 872, 944, (1006, 408, 74, 150), 'belt')
    m.save(m.P(30, 205, 0), m.P(808, 24, 0))

def canon():
    m = Model('canon', straighten('canon', -.42, 0, 1.35, wipe=[[(0, 725), (1024, 725), (1024, 1024), (0, 1024)]]), .001, (890, 325), size=768); steel, dark, rust = (200, 118, 180, 18), (400, 272, 170, 22), (1030, 120, 90, 60)
    m.prism([(60, 142), (90, 134), (545, 116), (545, 173), (90, 187), (60, 180)], 27, 7, steel, shift=(0, 8)); m.prism([(60, 236), (90, 232), (545, 212), (545, 262), (80, 271), (60, 262)], 27, 7, (120, 238, 250, 20)); m.prism([(90, 192), (490, 177), (490, 203), (90, 219)], 12, 0, (150, 185, 300, 24), part='glow')
    m.prism([(486, 168), (560, 165), (560, 218), (486, 214)], 22, 3); m.prism([(330, 256), (600, 256), (600, 300), (385, 304)], 23, 6, dark)
    m.prism([(535, 122), (590, 90), (625, 78), (645, 82), (738, 148), (738, 268), (610, 270), (555, 245), (540, 200)], 48, 14, (650, 170, 70, 80)); m.prism([(455, 122), (560, 82), (640, 78), (720, 118), (720, 140), (540, 140)], 31, 7, (480, 100, 100, 20))
    m.prism([(700, 118), (730, 108), (905, 104), (965, 160), (965, 250), (735, 262), (700, 262)], 40, 10, (760, 172, 40, 16)); m.prism([(640, 262), (755, 258), (755, 332), (640, 337)], 27, 4, (600, 280, 32, 40), part='mag'); m.prism([(805, 178), (945, 178), (962, 195), (962, 253), (835, 255), (805, 245)], 14, 4, (820, 190, 20, 40), x=-46)
    m.lathe(68, [(655, 34, 28, 100, 705), (662, 42, 24, 106, 715), (700, 46, 22, 110, 740), (800, 44, 22, 104, 790), (850, 28, 40, 95, 835), (852, 22, 45, 90, 840)], 6, flat=True, caps=((690, 70, 14, 24), (845, 80, 5, 10))); m.prism([(705, 100), (860, 96), (870, 122), (700, 124)], 16, 3, dark)
    m.prism([(900, 122), (950, 112), (1090, 108), (1150, 120), (1182, 165), (1182, 298), (1125, 302), (1052, 238), (1005, 248), (900, 250)], 23, 8, rust); m.prism([(838, 255), (915, 255), (910, 290), (955, 370), (905, 398), (855, 385), (862, 360)], 21, 7, (870, 310, 40, 60))
    m.prism([(755, 258), (775, 258), (772, 290), (790, 300), (830, 300), (835, 312), (775, 314), (757, 295)], 9, 0, dark); m.prism([(808, 256), (822, 256), (815, 295), (808, 290)], 5, 0, dark)
    m.save(m.P(60, 205, 0), m.P(500, 300, 0))

def rocket():
    m = Model('rocket', straighten('rocket', .44, 0, 1.25), .00105, (545, 262), 'right', size=768); steel, wood, dark = (500, 120, 100, 20), (400, 200, 45, 70), (430, 80, 40, 20)
    m.lathe(143, [(35, 52, 88, 190, 70), (62, 50, 85, 188, 80), (125, 27, 108, 168, 118), (145, 30, 108, 166), (180, 30, 108, 168), (190, 33, 106, 170), (235, 35, 104, 172), (290, 46, 95, 182), (330, 48, 93, 185), (336, 50, 92, 186, 335), (345, 48, 95, 186), (465, 48, 95, 185), (520, 34, 106, 180), (608, 35, 104, 180), (614, 39, 103, 180), (700, 39, 103, 180, 690)], 10); m.lathe(143, [(35, 52, 88, 190, 60), (35.1, 45, 100, 175, 45), (110, 22, 110, 170, 40), (111, 2, 110, 170, 40)], 10, inside=True); m.lathe(143, [(700, 39, 103, 180, 690), (700.1, 31, 110, 175, 612), (640, 31, 110, 175, 612), (639, 2, 110, 175, 612)], 10, inside=True)
    m.prism([(388, 105), (390, 78), (470, 66), (482, 80), (478, 108)], 15, 3, dark); m.prism([(398, 22), (424, 22), (428, 45), (415, 80), (400, 80)], 5, 1); m.prism([(625, 112), (640, 86), (655, 78), (720, 78), (722, 112)], 15, 3, dark); m.prism([(682, 38), (710, 32), (708, 82), (685, 82)], 5, 1)
    m.prism([(390, 175), (455, 175), (452, 240), (455, 270), (425, 285), (395, 278)], 17, 6, wood); m.prism([(508, 170), (585, 170), (580, 240), (570, 250), (512, 250)], 17, 4, (520, 190, 50, 50)); m.prism([(560, 240), (600, 232), (605, 172), (618, 172), (618, 232), (595, 247), (562, 250)], 7, 0, dark); m.prism([(512, 246), (578, 246), (576, 308), (545, 328), (508, 320)], 18, 6, (525, 260, 40, 50))
    body = [(650, 18, 125, 175, 740), (712, 20, 125, 175, 740), (762, 24, 112, 180), (850, 58, 92, 214), (910, 69, 84, 216), (990, 67, 82, 206), (1105, 27, 130, 175), (1112, 24, 134, 172), (1160, 22, 136, 172), (1180, 15, 138, 168, 1172)]; fin = [(700, 108), (755, 97), (797, 112), (762, 185), (712, 193), (700, 150)]
    def head(part): m.lathe(146, body, 10, part=part, caps=((730, 150, 10, 15), (1168, 152, 8, 12))); m.prism(fin, 4, 1, None, part=part); m.prism(fin, 4, 1, None, part=part, turn=(90, 146))
    head('warhead'); keep = m.at, m.hand; m.at, m.hand = (0, 0, 0), (900, 146); head('vuelo'); m.at, m.hand = keep
    m.save(m.P(700, 143, 0), m.P(655, 175, 0))

def katana():
    g = straighten('katana', -1, 1, .707, wipe=[[(0, 880), (170, 900), (260, 790), (290, 740), (350, 660), (425, 690), (700, 300), (850, 170), (1024, 0), (1024, 1024), (0, 1024)]])[::-1].copy(); H = g.shape[0]; F = lambda l: [(u, H - v) for u, v in l]  # el filo, hacia abajo
    m = Model('katana', g, .00108, (418, H - 133), 'right', at=(0, 0, 0), size=768, kv=.5, bend=([0, 75, 465, 1200], [0, 120, 465, 1200])); R = lambda u, r, a, b, *t: (u, r, H - b, H - a, *t)
    m.lathe(H - 133, [R(72, 38, 92, 180, 85), R(82, 47, 90, 182, 112), R(122, 47, 90, 182, 120), R(126, 43, 92, 180, 130), R(280, 42, 92, 178), R(440, 44, 88, 170, 425)], 8, sq=.36, caps=((92, H - 135, 12, 28), None)); m.lathe(H - 128, [R(448, 92, 40, 215, 488), R(450, 98, 40, 215, 492), R(468, 98, 40, 215, 495), R(470, 92, 40, 215, 488)], 10, sq=.44, caps=((432, H - 125, 20, 82), (432, H - 125, 20, 82)))
    m.prism(F([(466, 84), (518, 84), (528, 162), (466, 166)]), 11, 3, (500, H - 160, 14, 70)); m.prism(F([(515, 84), (720, 85), (850, 95), (950, 102), (1168, 110), (1155, 145), (1130, 163), (960, 164), (930, 160), (720, 160), (600, 163), (515, 167)]), 6, 6)
    m.save(m.P(1160, H - 130, 0), m.P(200, H - 133, 0))

def bate():
    m = Model('bate', straighten('bate', -1.01, 1, .707, wipe=[[(175, 955), (330, 860), (1024, 840), (1024, 1024), (0, 1024), (100, 978)]]), .00085, (330, 190), 'right', at=(0, 0, 0), size=768, kv=.58); iron = (814, 60, 12, 60)
    m.lathe(190, [(52, 28, 165, 215, 62), (62, 50, 142, 240, 78), (100, 52, 142, 240, 98), (122, 38, 148, 232, 118), (128, 31, 162, 222), (380, 38, 154, 226), (480, 47, 148, 236), (560, 58, 135, 248), (660, 72, 120, 260), (760, 76, 118, 264), (1120, 80, 112, 268, 1100), (1155, 62, 125, 250, 1130), (1172, 30, 165, 215, 1150)], 10, sq=.58, caps=((80, 190, 10, 25), (1150, 190, 10, 30)))
    for u, a, lean, h in ((818, 95, -.05, 1), (930, 70, -.45, 0), (1025, 100, .4, 1), (880, 130, .1, 1), (955, 20, -.3, 1), (800, 265, -.45, 1), (850, 280, .1, 0), (945, 250, -.4, 0), (1045, 285, .3, 1), (870, 200, .2, 1), (990, 170, -.2, 0), (1080, 10, .15, 1), (770, 330, .1, 0)):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); q = lambda r: (u + lean * (r - 70), 190 - s * r, c * r * .58); m.tube([q(60), q(142)], 6, iron, 4); m.tube([q(140), q(152)], 14, (795, 38, 30, 8), 5) if h else m.tube([q(142), q(162)], 2.5, iron, 4)
    m.save(m.P(1000, 190, 0), m.P(200, 190, 0))

def llamas():
    m = Model('llamas', straighten('llamas', -.19, 0, 1.3), .00078, (1085, 150), size=768, bend=([0, 560, 1200], [190, 600, 1200])); steel, dark, rust = (420, 85, 230, 14), (115, 80, 24, 40), (960, 45, 60, 100)
    m.lathe(112, [(45, 50, 66, 164, 150), (262, 49, 66, 162), (300, 36, 78, 146), (312, 31, 80, 142), (700, 29, 80, 138), (890, 29, 80, 138, 840)], 8); m.lathe(112, [(45, 50, 66, 164, 160), (45.1, 42, 85, 120, 122), (150, 42, 85, 120, 125), (151, 2, 85, 120, 125)], 8, inside=True)
    for u, r, t in ((695, 37, 725), (820, 40, 835)): m.lathe(110, [(u, r - 4, 72, 138, t), (u + 1, r, 72, 138, t), (u + 48, r, 72, 138, t + 15), (u + 49, r - 4, 72, 138, t + 15)], 8, caps=((840, 105, 8, 20), (840, 105, 8, 20)))
    m.prism([(885, 30), (985, 22), (1035, 32), (1042, 72), (1005, 165), (935, 176), (885, 170)], 40, 10, rust, shift=(8, 0)); m.tube([(705, 86, 0), (725, 45, 0), (805, 44, 0)], 9, (730, 38, 70, 14), 5); m.lathe(44, [(800, 13, 32, 56), (890, 13, 32, 56)], 6, caps=((840, 45, 8, 8), None))
    m.prism([(1035, 72), (1050, 70), (1130, 135), (1136, 152), (1105, 164), (1070, 218), (1050, 215), (985, 172), (1000, 158), (1056, 194), (1084, 156), (1030, 118)], 17, 5, (1060, 90, 40, 40)); m.prism([(1015, 128), (1030, 136), (1060, 170), (1058, 188), (1048, 185)], 5, 0, dark); m.prism([(645, 138), (850, 134), (858, 180), (690, 194), (645, 182)], 24, 4, (720, 146, 60, 10))
    for x in (-70, 70): m.upright(738, x, [(186, 26, 670, 745, 188), (205, 34, 660, 750, 196), (222, 60, 610, 790, 225), (246, 68, 588, 802, 246), (430, 68, 588, 802), (470, 50, 610, 790, 470), (488, 22, 670, 770, 495)], 10, 'mag', caps=((700, 192, 20, 5), (720, 488, 30, 8)))
    m.tube([(700, 168, -70), (740, 176, -74), (740, 200, -72)], 12, (835, 240, 28, 60), 5, part='mag'); m.tube([(700, 168, 70), (740, 176, 74), (740, 200, 72)], 12, (835, 240, 28, 60), 5, part='mag'); m.tube([(715, 165, -80), (715, 165, 80)], 14, (700, 160, 120, 20), 6)
    m.tube([(800, 172, -24), (850, 200, -60), (866, 280, -84), (880, 370, -80), (930, 398, -60), (1010, 372, -40), (1100, 322, -24), (1160, 250, -14), (1168, 180, -4), (1128, 142, 0)], 13, (1040, 350, 60, 24), 6)
    m.tube([(660, 160, 0), (480, 166, 0), (325, 170, 0), (290, 206, 0), (80, 214, 0), (42, 198, 0), (36, 160, 0)], 6, (110, 206, 150, 8), 4); m.lathe(158, [(26, 10, 152, 178, 34), (46, 10, 152, 178, 36)], 5); m.prism([(20, 150), (36, 108), (52, 150), (36, 162)], 8, 6, None, part='glow'); m.plain('glow')
    m.prism([(392, 136), (475, 136), (475, 190), (508, 290), (500, 300), (465, 312), (432, 300), (400, 195)], 19, 6, (425, 220, 50, 70)); m.save(m.P(45, 112, 0), m.P(450, 215, 0))

def ballesta():
    m = Model('ballesta', straighten('ballesta', -.39, 0, 1.35), .00074, (925, 262), size=768); wood, steel, bow, rope = (520, 260, 170, 60), (745, 240, 100, 24), (620, 445, 190, 45), (300, 68, 120, 30)
    m.prism([(285, 245), (890, 222), (915, 250), (890, 285), (720, 305), (690, 346), (470, 352), (300, 340)], 27, 8, wood, front={0: [(300, 340), (290, 255), (215, 250), (225, 290)]}); m.prism([(885, 222), (925, 235), (958, 212), (1110, 208), (1150, 230), (1140, 338), (1118, 336), (975, 310), (935, 335), (885, 285)], 25, 9, (980, 230, 110, 60)); m.prism([(1108, 206), (1160, 238), (1142, 340), (1118, 338), (1130, 240)], 26, 4, steel)
    m.prism([(778, 226), (778, 188), (808, 168), (850, 172), (895, 215), (885, 230)], 15, 4, steel); m.prism([(735, 240), (890, 228), (890, 262), (735, 280)], 30, 2, steel); m.prism([(350, 270), (475, 266), (475, 330), (350, 345)], 31, 3, steel)
    m.prism([(748, 280), (765, 280), (768, 312), (828, 318), (838, 276), (850, 276), (845, 320), (828, 330), (770, 326), (750, 305)], 8, 0, steel); m.prism([(808, 276), (826, 276), (818, 305), (798, 312)], 5, 0, steel); m.box(318, 262, 356, 352, 38, c=4, rim=steel, shift=(6, 0))
    m.tube([(330, 318, -30), (262, 318, -78), (190, 318, -74), (150, 318, -34), (150, 318, 34), (190, 318, 74), (262, 318, 78), (330, 318, 30)], 11, (150, 355, 90, 26), 5)
    for part, d in (('arcoL', -1), ('arcoR', 1)): m.pivot(part, 335, 290, 30 * d); m.tube([(335, 290, 26 * d), (332, 288, 110 * d), (350, 286, 200 * d), (390, 285, 285 * d), (452, 284, 362 * d)], 19, bow, 4, part=part); m.tube([(440, 284, 345 * d), (468, 284, 380 * d)], 25, (1095, 535, 40, 55), 4, part=part)
    for part, d in (('cuerdaL', -1), ('cuerdaR', 1)): t = m.P(452, 262, 366 * d); m.piv[part] = t; m.tube([t, (t[0], t[1], t[2] - 1)], .0042, rope, 4, part=part, world=True)  # mide uno; el juego la estira hasta el virote
    m.info['nock'] = [round(v, 4) for v in m.P(792, 214, 0)]; m.info['rest'] = [round(v, 4) for v in m.P(480, 214, 0)]
    def bolt(part): m.lathe(212, [(270, 6, 205, 222, 400), (800, 6, 195, 212, 640)], 5, part=part); m.lathe(212, [(196, 1, 228, 246, 210), (268, 15, 222, 250, 262), (284, 7, 224, 246, 278)], 5, part=part, flat=True); [m.prism([(690, 206), (705, 182), (785, 182), (778, 206)], 2, 0, None, part=part, turn=(a, 212), shift=(-5, -4)) for a in (0, 120, 240)]
    bolt('warhead'); keep = m.at, m.hand; m.at, m.hand = (0, 0, -.02), (500, 212); bolt('vuelo'); m.at, m.hand = keep
    m.save(m.P(200, 212, 0), m.P(560, 350, 0))

def mina():
    g = cv2.imread(os.path.join(SRC, 'mina.jpg')); hole = np.zeros(g.shape[:2], np.uint8); cv2.fillPoly(hole, [np.int32([(478, 304), (552, 304), (570, 372), (548, 408), (482, 408), (460, 372)])], 255); g = cv2.inpaint(g, hole, 9, cv2.INPAINT_TELEA); m = Model('mina', g, 1, at=(0, 0, 0), size=512); n = 16; A = [(k + .5) / n * 2 * math.pi for k in range(n + 1)]; E = lambda cx, cy, rx, ry: (lambda a, k=1: m.uv(cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k)); at = lambda r, y, a: (math.cos(a) * r, y, math.sin(a) * r)
    out, rim, plate, inn = E(518, 432, 362, 205), E(516, 418, 262, 152), E(514, 385, 258, 128), E(514, 385, 200, 105); up = (0, 1, 0)
    def side(a, k): c, s = math.cos(a), abs(math.sin(a)); v = 440 + s * 205; return m.uv(518 + c * 366, v + 6 + k * 105)
    for a, b in zip(A, A[1:]):
        o = at(1, 0, (a + b) / 2)
        m.quad('body', [at(.13, .012, a), at(.13, .012, b), at(.118, .022, b), at(.118, .022, a)], [out(a), out(b), out(b, .93), out(a, .93)], (o[0], .6, o[2])); m.quad('body', [at(.118, .022, a), at(.118, .022, b), at(.095, .022, b), at(.095, .022, a)], [out(a, .93), out(b, .93), rim(b, 1.05), rim(a, 1.05)], up)
        m.quad('body', [at(.095, .022, a), at(.095, .022, b), at(.088, .034, b), at(.088, .034, a)], [m.uv(516 + math.cos(t) * 258, 430 + abs(math.sin(t)) * d) for t, d in ((a, 135), (b, 135), (b, 112), (a, 112))], (o[0], .6, o[2])); m.quad('body', [at(.088, .034, a), at(.088, .034, b), at(.02, .034, b), at(.02, .034, a)], [plate(a, .96), plate(b, .96), plate(b, .2), plate(a, .2)], up)
        m.quad('body', [at(.13, .012, a), at(.13, .012, b), at(.126, -.024, b), at(.126, -.024, a)], [side(a, 0), side(b, 0), side(b, 1), side(a, 1)], o); m.tri('body', [(0, -.024, 0), at(.126, -.024, a), at(.126, -.024, b)], [m.uv(300, 720), m.uv(260, 690), m.uv(330, 700)], (0, -1, 0))
    for i in range(4):
        a = i * math.pi / 2; X = np.array((math.cos(a), 0, math.sin(a))); Z = np.array((-math.sin(a), 0, math.cos(a))); q = lambda r, y, z: tuple(X * r + Z * z * .02 + np.array((0, y, 0))); pr = [(.1, .02), (.1, .034), (.134, .034), (.146, .018), (.146, -.026), (.122, -.026)]; T = [None, [(512, 640), (612, 640), (608, 590), (514, 590)], [(514, 592), (604, 586), (616, 700), (520, 712)], [(520, 715), (616, 700), (622, 738), (522, 742)], [(524, 745), (622, 742), (622, 838), (526, 848)], [(524, 800), (622, 800), (622, 838), (526, 848)]]
        for j in range(1, 6): (r, y), (s, z) = pr[j - 1], pr[j]; m.quad('body', [q(r, y, -1), q(r, y, 1), q(s, z, 1), q(s, z, -1)], [m.uv(*t) for t in T[j]], tuple(X * (y - z) + np.array((0, s - r, 0))) if j != 1 else tuple(-X))
        for d in (-1, 1):
            for j in range(1, 5): m.tri('body', [q(*pr[0], d), q(*pr[j], d), q(*pr[j + 1], d)], [m.uv(120 + p[0] * 900 - 90, 560 - p[1] * 1100) for p in (pr[0], pr[j], pr[j + 1])], tuple(Z * d))
    for a, b in zip(A[::2], A[2::2]): o = at(1, .3, (a + b) / 2); m.quad('body', [at(.021, .034, a), at(.021, .034, b), at(.019, .042, b), at(.019, .042, a)], [m.uv(480, 770), m.uv(500, 770), m.uv(500, 780), m.uv(480, 780)], o); m.quad('glow', [at(.014, .04, a), at(.014, .04, b), at(.011, .062, b), at(.011, .062, a)], [m.uv(0, 0)] * 4, o); m.tri('glow', [(0, .064, 0), at(.011, .062, a), at(.011, .062, b)], [m.uv(0, 0)] * 3, up); m.tri('body', [(0, .042, 0), at(.019, .042, a), at(.019, .042, b)], [m.uv(490, 775)] * 3, up)
    m.plain('glow'); m.save((0, .05, -.1), (-.12, -.01, 0))

# Cuchillos: el origen es el centro del puño, para que giren en la mano. Las piezas que se abren llevan su eje (pivot).
def cuchillo():
    m = Model('cuchillo', level('cuchillo', (88, 920), (885, 175), wipe=[[(250, 900), (780, 900), (780, 1000), (250, 1000)]]), .0003, (905, 146), at=(0, 0, 0), size=640)
    saw = [(462, 88), (478, 98), (495, 86), (512, 99), (528, 86), (545, 99), (562, 86), (580, 98), (597, 86), (612, 98), (622, 87)]
    m.blade([[(16, 157), (130, 112), (250, 90), *saw, (720, 84)], [(16, 157), (130, 132), (250, 126), (720, 122)], [(16, 157), (130, 172), (250, 188), (720, 186)], [(16, 157), (90, 188), (150, 204), (270, 219), (720, 211)]], [4, 13, 13, 0])
    m.prism([(676, 40), (692, 17), (712, 17), (738, 52), (748, 90), (758, 205), (763, 225), (757, 263), (740, 280), (718, 280), (703, 245), (698, 205), (678, 88)], 26, 8)
    m.grip([(735, 70, 216), (752, 72, 214), (778, 84, 210), (850, 80, 212), (925, 78, 211), (1000, 84, 205), (1042, 89, 201), (1062, 82, 207), (1102, 68, 225), (1132, 80, 212), (1150, 118, 198), (1156, 140, 180)], .72)
    m.save(m.P(16, 157, 0), m.P(1040, 146, 0))

def navaja():
    m = Model('navaja', level('navaja', (90, 98), (650, 500)), .00027, (790, 125), at=(0, 0, 0), size=640); piv = (530, 107); m.pivot('blade', *piv)
    m.blade([[(16, 104), (110, 72), (220, 36), (250, 42), (330, 55), (420, 58), (456, 52)], [(16, 104), (100, 84), (150, 99), (220, 104), (330, 96), (456, 87)], [(16, 104), (55, 128), (125, 160), (205, 171), (300, 156), (456, 139)], [(16, 104), (50, 135), (120, 169), (205, 180), (300, 166), (456, 148)]], [6, 9, 5, 0], 'blade')
    m.prism([(452, 53), (478, 46), (474, 18), (492, 16), (512, 30), (550, 45), (565, 70), (560, 135), (480, 150), (460, 152), (446, 147)], 8, 0, part='blade')
    top = [(512, 45), (560, 48), (708, 61), (800, 75), (900, 90), (990, 113), (1080, 152), (1142, 202), (1168, 245), (1170, 285), (1162, 303)]
    for sd in (-1, 1):
        m.prism([(484, 72), *top[:3], (703, 164), (590, 166), (482, 168), (471, 130)], 9, 3, x=sd * 19); m.prism([*top[2:], (1100, 262), (990, 204), (905, 182), (800, 170), (703, 164)], 9, 4, x=sd * 19)
        k = m.count('body'); m.prism([(488, 74), (514, 49), *[(u - 3, v + 4) for u, v in top[1:-1]], (1156, 296), (1100, 257), (990, 199), (905, 177), (800, 165), (703, 159), (590, 161), (486, 163), (476, 130)], 1, 0, x=sd * 9.6); m.paint('body', k, 800, 178)
    k = m.count('body'); m.prism([(600, 53), *[(u, v + 3) for u, v in top[2:-1]], (1160, 300), (1146, 288), (1144, 250), (1120, 212), (1068, 168), (985, 130), (900, 107), (800, 91), (708, 77), (600, 69)], 10, 0); m.paint('body', k, 640, 80)
    m.wheel(*piv, [(-30, 10), (-29, 20), (29, 20), (30, 10)], 8, face=(532, 108, 20, 20), skin=(515, 100, 20, 20)); m.save(m.P(16, 104, 0), m.P(990, 170, 0))

def bowie():
    m = Model('bowie', level('bowie', (905, 85), (150, 880), True, [[(60, 925), (260, 925), (330, 860), (600, 700), (1024, 600), (1024, 1024), (0, 1024), (0, 880), (100, 900), (150, 925)]]), .00033, (925, 145), at=(0, 0, 0), size=640)
    m.blade([[(16, 141), (100, 137), (170, 132), (265, 111), (315, 82), (400, 83), (752, 83)], [(16, 141), (100, 146), (200, 142), (290, 122), (330, 95), (752, 95)], [(16, 141), (60, 148), (120, 155), (200, 185), (290, 197), (678, 182), (690, 198), (752, 198)], [(16, 141), (95, 207), (185, 248), (290, 264), (678, 242), (690, 222), (702, 207), (752, 206)]], [5, 11, 11, 0])
    m.prism([(737, 16), (774, 16), (793, 85), (799, 205), (791, 283), (750, 286), (734, 215), (731, 60)], 42, 12)
    m.grip([(794, 92, 204), (830, 88, 206), (925, 78, 211), (1000, 84, 202), (1048, 89, 194), (1056, 86, 197), (1070, 79, 202), (1110, 84, 195), (1134, 106, 182), (1142, 128, 162)], .8)
    m.save(m.P(16, 141, 0), m.P(1040, 145, 0))

def stiletto():
    m = Model('stiletto', level('stiletto', (128, 876), (860, 195)), .0003, (815, 100), at=(0, 0, 0), size=640, bend=([0, 520, 1100], [60, 520, 1100])); m.pivot('blade', 616, 100)
    m.blade([[(16, 103), (150, 74), (270, 61), (522, 58)], [(16, 103), (100, 101), (290, 99), (522, 96)], [(16, 103), (80, 113), (250, 135), (522, 130)], [(16, 103), (80, 120), (125, 132), (250, 144), (522, 138)]], [4, 9, 5, 0], 'blade'); m.prism([(518, 58), (622, 57), (640, 80), (640, 118), (590, 144), (527, 147), (520, 98)], 7, 0, part='blade')
    m.grip([(574, 88, 112), (586, 62, 136), (602, 53, 146), (658, 52, 149)], .72); m.prism([(583, 36), (597, 16), (627, 16), (640, 52), (640, 60), (588, 60)], 15, 5); m.prism([(596, 142), (650, 142), (650, 168), (632, 185), (604, 185), (596, 175)], 15, 5)
    m.grip([(656, 52, 149), (700, 49, 150), (800, 45, 155), (900, 50, 147), (965, 56, 137)], .56); m.grip([(955, 54, 142), (965, 53, 142), (1015, 38, 155), (1036, 60, 143), (1046, 84, 106)], .72)
    m.wheel(815, 90, [(-36, 9), (-35, 13), (-26, 13), (-25, 9)], 8, face=(815, 91, 11, 11), skin=(808, 84, 12, 12)); m.save(m.P(16, 103, 0), m.P(950, 100, 0))

def kukri():
    m = Model('kukri', level('kukri', (250, 560), (910, 110)), .00034, (985, 82), at=(0, 0, 0), size=640)
    m.blade([[(14, 332), (250, 180), (500, 60), (600, 50), (832, 30)], [(14, 332), (250, 197), (500, 76), (832, 46)], [(14, 332), (100, 305), (300, 305), (400, 280), (500, 235), (620, 165), (700, 132), (767, 118), (832, 118)], [(14, 332), (125, 352), (285, 350), (390, 318), (450, 288), (620, 186), (700, 156), (767, 154), (769, 131), (776, 143), (782, 125), (790, 125), (793, 143), (800, 150), (832, 148)]], [10, 11, 9, 0])
    m.grip([(826, 30, 148), (832, 26, 151), (868, 24, 149), (874, 28, 145), (950, 21, 139), (1016, 16, 131), (1060, 23, 131), (1125, 39, 139), (1172, 34, 168), (1203, 32, 156), (1220, 58, 118), (1223, 80, 98)], .72)
    m.save(m.P(14, 332, 0), m.P(1130, 90, 0))

def karambit():
    m = Model('karambit', level('karambit', (420, 340), (850, 230), wipe=[[(100, 1024), (100, 925), (350, 840), (900, 800), (900, 1024)]]), .00031, (640, 105), at=(0, 0, 0), size=640)
    m.sheet([list(r) for r in zip([(17, 595), (20, 490), (38, 385), (75, 325), (130, 235), (265, 130), (345, 102), (375, 100)], [(17, 595), (33, 490), (55, 390), (100, 330), (160, 250), (280, 165), (345, 150), (375, 150)], [(17, 595), (45, 500), (75, 405), (125, 330), (200, 260), (300, 232), (350, 225), (395, 245)], [(17, 595), (85, 505), (130, 428), (200, 375), (270, 318), (385, 275), (400, 275), (435, 275)])], [6, 12, 11, 0])
    m.prism([(338, 80), (370, 73), (430, 82), (480, 68), (545, 27), (735, 16), (885, 50), (896, 70), (842, 112), (816, 150), (800, 190), (775, 182), (752, 169), (703, 189), (645, 169), (600, 193), (553, 177), (520, 190), (495, 218), (478, 283), (445, 291), (425, 270), (395, 215), (370, 198), (345, 200), (329, 180), (345, 155), (352, 130), (340, 105)], 28, 9)
    R = [((960, 166), (906, 165)), ((932, 108), (900, 122)), ((880, 76), (872, 102)), ((800, 95), (832, 122)), ((775, 165), (813, 165)), ((787, 230), (820, 211)), ((855, 256), (853, 224)), ((908, 232), (892, 206))]
    for (a, b), (c, d) in zip(R, R[1:] + R[:1]):
        t = [m.uv(*q) for q in (a, c, d, b)]
        for sd in (-1, 1): m.quad('body', [m.P(*q, sd * 11) for q in (a, c, d, b)], t, (sd, 0, 0))
        for p, q, k in ((a, c, 1), (b, d, -1)): e = np.array(m.P((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0)) - np.array(m.P(860, 165, 0)); m.quad('body', [m.P(*p, -11), m.P(*q, -11), m.P(*q, 11), m.P(*p, 11)], [m.uv(*p), m.uv(*q), m.uv(*q), m.uv(*p)], e * k)
    m.info['ring'] = [round(v, 4) for v in m.P(860, 165, 0)]; m.save(m.P(17, 595, 0), m.P(860, 165, 0))

def mariposa(): # el mango de acero es el que se agarra; la hoja y el otro mango giran sobre sus ejes
    g = level('mariposa', (92, 902), (520, 520), wipe=[[(60, 1024), (60, 930), (200, 900), (330, 810), (560, 650), (700, 640), (1024, 640), (1024, 1024)]]); g = np.vstack([g, np.full((200, g.shape[1], 3), 255, np.uint8)]); pa, pb, stretch = (598, 100), (598, 158), 1.08
    for (u, v), end, row, h in (((598, 100), (1065, 65), 330, 34), ((583, 163), (1000, 240), 430, 34)): # los dos mangos, puestos rectos debajo de la hoja
        a = math.degrees(math.atan2(end[1] - v, end[0] - u)); M = cv2.getRotationMatrix2D((u, v), a, 1); M[0, 2] += 598 - u; M[1, 2] += row - v; r = cv2.warpAffine(g[:284], M, (g.shape[1], 484), borderValue=(255,) * 3, flags=cv2.INTER_CUBIC); g[row - 44:row + h, 555:1105] = r[row - 44:row + h, 555:1105]
    m = Model('mariposa', g, .00029, (830, 100), at=(0, 0, 0), size=640, bend=([0, 500, 598, 1200], [66, 500, 598, 598 + 602 * stretch])); m.pivot('blade', *pa); m.pivot('mango', *pb)
    m.blade([[(16, 126), (180, 104), (320, 82), (505, 74)], [(16, 126), (210, 133), (310, 114), (505, 106)], [(16, 126), (105, 176), (203, 186), (490, 166), (505, 162)], [(16, 126), (105, 182), (203, 196), (490, 174), (505, 165)]], [4, 8, 6, 0], 'blade')
    m.prism([(500, 74), (540, 74), (562, 44), (574, 38), (586, 42), (604, 62), (632, 84), (640, 125), (612, 172), (566, 203), (550, 203), (532, 172), (508, 170), (504, 160)], 8, 0, part='blade')
    for part, row, at in (('body', 330, pa), ('mango', 430, pb)):
        o = [(570, row - 8), (584, row - 23), (612, row - 24), (1052, row - 24), (1072, row - 4), (1070, row + 12), (1054, row + 23), (600, row + 23), (578, row + 14)]; mv = (0, at[1] - row)
        for sd in (-1, 1):
            m.prism(o, 5, 2, x=sd * 15, part=part, move=mv); k = m.count(part); m.prism(inset(o, 3), .8, 0, x=sd * 9.6, part=part, move=mv); m.paint(part, k, 600, row - 34)
            for u in (598, 1050): m.wheel(u, at[1], [(sd * 19, 11), (sd * 22, 9), (sd * 22.5, 4)] if sd > 0 else [(-22.5, 4), (-22, 9), (-19, 11)], 6, part=part, face=(600, row, 11, 11), skin=(594, row - 4, 10, 8))
        back = -1 if part == 'body' else 1; k = m.count(part); m.prism([(660, row + back * 20), (1050, row + back * 20), (1050, row + back * 12), (660, row + back * 12)], 11, 0, part=part, move=mv); m.paint(part, k, 700, row - 34)
    m.prism([(1000, 195), (1040, 165), (1040, 152), (1052, 147), (1075, 172), (1068, 183), (1056, 180), (1018, 208), (1003, 208)], 6, 1, part='mango', move=(62, -52)); m.save(m.P(16, 126, 0), m.P(1040, 100, 0))

def portales(): # la garra de cuatro dedos se abre con cada tiro y el cristal se pone del color del último portal
    m = Model('portales', straighten('portales', -.30, 0, 1.3, wipe=[[(180, 1000), (180, 880), (330, 800), (480, 790), (600, 720), (790, 690), (830, 740), (830, 1000)]]), .00041, (1000, 395), at=(0, -.05, .05), size=768); dark, grey, V0 = (470, 175, 60, 70), (215, 388, 110, 20), 222
    g = cv2.cvtColor(m.img[166:276, 600:740], cv2.COLOR_BGR2GRAY); m.img[470:580, 20:160] = cv2.cvtColor(cv2.normalize(g, None, 60, 255, cv2.NORM_MINMAX), cv2.COLOR_GRAY2BGR)  # el cristal, sin color
    m.lathe(V0, [(262, 58, 175, 285, 345), (262, 74, 165, 295, 350), (300, 84, 158, 300, 372), (418, 88, 155, 290, 415), (426, 80, 160, 280, 440), (505, 80, 160, 280, 475), (512, 86, 158, 285, 500), (566, 84, 160, 285, 540)], 10, flat=True); m.lathe(V0, [(262, 58, 200, 260, 300), (330, 50, 200, 260, 300)], 10, inside=True, caps=(None, (310, 230, 12, 25)))
    m.lathe(V0, [(560, 62, 478, 572, 30), (770, 62, 478, 572, 150)], 10, part='glow'); m.lathe(V0, [(748, 80, 170, 285, 790), (800, 92, 165, 290, 815)], 10, flat=True)
    m.lathe(V0, [(800, 70, 200, 260, 850), (778, 106, 180, 285, 850), (770, 118, 128, 300, 885), (962, 122, 128, 310, 958), (1044, 106, 150, 312, 1040), (1140, 66, 180, 300, 1110), (1180, 30, 215, 280, 1150)], 10, flat=True, caps=(None, (1130, 240, 20, 25)))
    m.prism([(560, 285), (850, 280), (850, 340), (780, 385), (640, 388), (560, 340)], 48, 12, dark); m.prism([(780, 322), (1085, 322), (1078, 362), (780, 365)], 40, 6, dark, shift=(-60, -20))
    m.prism([(405, 335), (440, 285), (555, 278), (625, 335), (655, 400), (520, 432), (445, 428), (402, 385)], 92, 34, (600, 330, 45, 60)); m.prism([(925, 345), (1078, 345), (1072, 380), (1120, 482), (1120, 535), (1040, 552), (965, 525), (945, 500), (930, 430)], 34, 9, (940, 440, 40, 60)); m.prism([(938, 512), (965, 528), (1040, 552), (1121, 534), (1121, 545), (1010, 588), (930, 552)], 40, 6, (1040, 555, 40, 20))
    m.prism([(765, 375), (800, 370), (828, 402), (918, 402), (935, 350), (955, 352), (942, 432), (825, 438)], 15, 0, dark); m.prism([(885, 355), (930, 355), (926, 400), (885, 398), (872, 382)], 9, 0, (890, 370, 25, 20))
    for sd in (-1, 1):
        m.prism([(900, 290), (978, 280), (978, 318), (918, 340)], 16, 5, (930, 290, 35, 30), x=sd * 116); m.tube([(912, 312, sd * 118), (860, 342, sd * 86), (820, 358, sd * 66), (770, 354, sd * 56), (715, 328, sd * 46)], 7, (790, 352, 50, 9))
        m.tube([(552, 362, sd * 88), (600, 388, sd * 88), (652, 408, sd * 78), (674, 396, sd * 62), (666, 328, sd * 46)], 8, (580, 372, 70, 24))
    for x, p in ((9, (400, 95, 45, 9)), (-9, (400, 108, 45, 7))): m.tube([(392, 128, x), (398, 104, x), (425, 90, x), (455, 106, x), (470, 142, x)], 6, p)
    for i, a in enumerate((90, 182, 270, 358)): # los dedos
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); q = lambda u, r: (u, V0 - s * r, c * r); n = 'garra' + str(i); r0 = 92 if i == 2 else 74; m.piv[n] = m.P(*q(410, r0)); m.tube([q(430, r0 - 4), q(395, r0 + 24), q(300, 156), q(140, 138), (64, V0 - s * 78, c * 78)], [22, 25, 24, 21, 9], grey, 4, part=n)
    m.save(m.P(250, V0, 0), m.P(545, 415, 0))

def cegadora(): # de pie: el asa queda del lado de la palma y la anilla salta al lanzarla
    g = cv2.imread(os.path.join(SRC, 'cegadora.jpg')); X = np.arange(1024, dtype=np.float32); Y = np.arange(1024, dtype=np.float32)[:, None]; g[(np.abs(X - 512) > 170)[None, :].repeat(1024, 0) & (Y > 600)] = 255
    dip = np.interp(X, [350, 380, 412, 512, 605, 626, 655], [-10, 2, 32, 42, 28, 2, -10]); my = (Y + (dip - 42)[None, :] * np.clip((Y - 290) / 40, 0, 1)).astype(np.float32); g = cv2.remap(g, np.broadcast_to(X, my.shape).copy(), my, cv2.INTER_NEAREST, borderValue=(255,) * 3)[60:960, 300:760]  # sin la fuga: las juntas quedan rectas
    m = Model('cegadora', g, .00021, (212, 480), at=(0, 0, 0), size=256); m.img[185:395, 212:374] = m.img[185:395, 50:212][:, ::-1].copy(); metal, C = (145, 85, 30, 60), 212
    m.upright(C, 0, [(200, 72, 140, 284, 215), (246, 72, 140, 284, 225), (247, 80, 130, 294, 235), (262, 150, 50, 374, 262), (278, 158, 50, 374, 290), (372, 158, 50, 374, 368), (392, 126, 80, 330, 382), (740, 126, 80, 330, 735), (762, 146, 64, 344, 765), (842, 146, 64, 344, 836)], 8, caps=(None, (212, 800, 60, 20)))
    m.prism([(142, 86), (192, 80), (300, 74), (335, 210), (142, 214)], 52, 7, metal, move=(6, 4)); m.prism([(120, 62), (318, 62), (345, 92), (120, 92)], 60, 8, (200, 38, 90, 14), front=None, shift=(20, -8)); m.tube([(80, 76, -36), (160, 76, -36)], 17, (100, 60, 40, 20), 6)
    m.prism([(318, 64), (345, 74), (395, 240), (395, 590), (376, 590), (374, 246), (330, 110)], 30, 3, (350, 380, 18, 120), shift=(-22, 0))
    m.tube([(300 + math.cos(k / 12 * 2 * math.pi) * 84, 236 + math.sin(k / 12 * 2 * math.pi) * 104, -74 - 10 * math.sin(k / 12 * 2 * math.pi)) for k in range(12)], 8, (400, 180, 14, 60), 4, part='anilla', closed=True); m.tube([(296, 128, -80), (296, 128, 74)], 8, metal, 5, part='anilla')
    m.save(m.P(C, 100, 0), m.P(C, 480, 0))

def rayos(): # el muelle de cobre se enciende mientras dispara y los discos giran
    r = straighten('rayos', -.545, .05, 1.12, wipe=[[(150, 1024), (180, 905), (205, 902), (268, 934), (395, 905), (420, 880), (420, 1024)]])
    for v in range(330, r.shape[0]): k = int((v - 330) * .35); r[v] = np.roll(r[v], k, 0); r[v, :k] = 255
    m = Model('rayos', r, .00034, (425, 385), at=(0, -.045, .05), size=768); V0 = 205; wood, steel, dark = (440, 350, 45, 90), (560, 300, 120, 30), (715, 290, 20, 10)
    m.lathe(V0, [(62, 30, 165, 225, 75), (40, 40, 152, 238, 95), (58, 52, 150, 245, 112), (312, 112, 98, 300, 290)], 10, caps=((68, 197, 14, 22), None)); m.lathe(V0, [(300, 104, 130, 290, 318), (306, 119, 120, 300, 320), (326, 119, 120, 310, 335), (512, 121, 95, 322, 505), (522, 106, 130, 310, 515), (558, 104, 140, 285, 540), (560, 84, 150, 280, 550)], 12)
    m.lathe(V0, [(555, 84, 186, 286, 565), (690, 84, 186, 286, 660)], 12, part='glow'); m.lathe(V0, [(686, 84, 200, 280, 682), (688, 106, 150, 290, 705), (738, 104, 160, 290, 728), (739, 107, 170, 300, 755), (772, 74, 190, 290, 765), (774, 54, 170, 275, 785)], 12)
    m.lathe(V0, [(770, 52, 170, 272, 790), (1010, 42, 182, 256, 1010)], 10)
    for u, R in ((835, 90), (900, 82), (962, 68)): m.lathe(V0, [(u - 13, 48, 215, 285, 828), (u - 13, R, 215, 285, 832), (u + 13, R, 200, 296, 856), (u + 13, 48, 200, 296, 850)], 12)
    m.lathe(V0, [(1000, 40, 150, 260, 1040), (1030, 95, 110, 320, 1060), (1080, 146, 90, 340, 1090), (1090, 146, 90, 340, 1130), (1062, 92, 130, 310, 1110), (1042, 20, 180, 250, 1080)], 12, flat=True); m.tube([(1040, V0, 0), (1140, V0, 0)], 6, (1145, 215, 10, 8), 5); m.lathe(V0, [(1132, 5, 208, 236, 1150), (1140, 17, 206, 238, 1155), (1156, 20, 206, 238, 1160), (1172, 14, 208, 236, 1168), (1178, 3, 210, 234, 1172)], 8)
    m.prism([(200, 30), (216, 22), (366, 134), (300, 142), (262, 134), (232, 95)], 11, 4, (270, 110, 40, 15), move=(6, -8))
    for a in (45, 135, 225, 315): # las cuatro aletas de alrededor del muelle
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); q = lambda u, d, w: m.P(u, V0 - s * d - c * w, c * d - s * w); P = [(535, 92), (560, 158), (735, 158), (712, 92)]; T = [m.uv(575, 300), m.uv(605, 338), m.uv(722, 340), m.uv(722, 300)]
        for w in (-5, 5): m.quad('body', [q(*p, w) for p in P], T, (-s * w, c * w, 0))
        for i in range(4): p, z = P[i - 1], P[i]; e = m.uv(620, 344); f = np.array(q(*p, 0)) + np.array(q(*z, 0)) - 2 * np.array(q(635, 125, 0)); m.quad('body', [q(*p, -5), q(*z, -5), q(*z, 5), q(*p, 5)], [e] * 4, f)
    m.prism([(275, 318), (690, 322), (686, 352), (655, 366), (505, 366), (330, 352)], 42, 8, wood); m.prism([(330, 340), (495, 340), (497, 450), (500, 612), (528, 640), (525, 660), (356, 626), (345, 560), (365, 420)], 42, 9, wood, front={8: [(265, 350), (365, 412), (345, 552), (242, 485)]}); m.prism([(395, 380), (455, 378), (482, 400), (482, 636), (372, 615), (380, 560)], 50, 6, wood)
    m.prism([(618, 362), (652, 362), (652, 460), (498, 460), (498, 442), (632, 442)], 26, 4, wood); m.prism([(500, 364), (516, 364), (520, 395), (542, 426), (522, 426), (500, 405)], 10, 0, (505, 380, 15, 30))
    m.save(m.P(38, V0, 0), m.P(420, 345, 0))

def baston():
    W = [[(x - 15, y - 15), (x + 15, y - 15), (x + 15, y + 15), (x - 15, y + 15)] for x, y in ((830, 42), (929, 49), (773, 83), (834, 91), (740, 95), (891, 125), (944, 125), (902, 144), (906, 178), (948, 227), (910, 296), (880, 349))]
    m = Model('baston', level('baston', (790, 205), (125, 940), wipe=W + [[(834, 118), (860, 118), (860, 146), (848, 146), (834, 140)], [(152, 950), (170, 935), (400, 925), (560, 900), (800, 900), (800, 1000), (80, 1000), (80, 968), (145, 966)]]), .00088, (620, 143), at=(0, 0, 0), size=640); wood, V0 = (300, 120, 70, 50), 143
    m.grip([(196, 118, 170), (215, 95, 200), (245, 88, 205), (300, 106, 194), (340, 110, 192), (375, 92, 182), (405, 82, 150), (450, 74, 150), (490, 80, 155), (525, 108, 174), (552, 111, 172), (640, 119, 167), (725, 116, 174), (760, 114, 178), (790, 106, 164), (820, 94, 152), (860, 98, 150), (900, 112, 156), (950, 126, 172), (1060, 124, 171), (1100, 128, 168)], .95, 8)
    m.tube([(392, 100, 0), (375, 72, 6), (362, 54, 10)], [15, 12, 8], (365, 62, 20, 20), 5); m.tube([(520, 160, 0), (485, 176, -12), (458, 184, -18)], [17, 14, 9], (470, 178, 20, 12), 5); m.tube([(890, 145, 0), (905, 165, -12), (925, 176, -20)], [15, 14, 12], (905, 165, 25, 12), 5)
    for path in ([(250, 108, -40), (300, 150, -48), (340, 186, -20), (375, 168, 34), (405, 110, 42), (440, 78, 10), (470, 84, -34)], [(745, 178, 0), (770, 160, -34), (800, 118, -38), (830, 92, 0), (850, 105, 32)]): m.tube(path, 7, (390, 120, 22, 40), 4)
    O = 106; R = 74; m.lathe(V0, [(O + math.cos(math.pi - k / 8 * math.pi) * R, max(.5, math.sin(k / 8 * math.pi) * R), 182 + max(1, math.sin(k / 8 * math.pi) * 36), 182 - max(1, math.sin(k / 8 * math.pi) * 36), 100 + math.cos(math.pi - k / 8 * math.pi) * 48) for k in range(9)], 12, part='glow')
    for i in range(4):
        a = math.radians(45 + 90 * i); c, s = math.cos(a), math.sin(a); q = lambda u, r: (u, V0 - s * r, c * r); m.tube([q(232, 26), q(200, 88), q(172, 104), q(112, 108), q(50, 84)], [24, 22, 18, 14, 3], (110, 30, 90, 22) if i % 2 else (110, 245, 85, 22), 5)
    m.save(m.P(30, V0, 0), m.P(470, 150, 0))

def revolver():
    m = Model('revolver', straighten('revolver', 0, 0, 1, wipe=[[(0, 543), (66, 541), (208, 553), (214, 530), (300, 530), (300, 600), (0, 600)]]), .00034, (165, 330), 'right', at=(0, -.012, .03)); wood, brass, steel, dark = (70, 290, 110, 110), (300, 195, 180, 30), (720, 60, 380, 26), (400, 155, 90, 20)
    m.prism([(30, 420), (68, 335), (102, 270), (138, 216), (188, 184), (282, 181), (282, 257), (240, 263), (204, 300), (197, 350), (200, 434)], 27, 11, wood); m.prism([(262, 257), (243, 268), (222, 303), (213, 350), (216, 437), (198, 435), (195, 350), (202, 300), (238, 262)], 23, 4, brass)
    m.prism([(186, 184), (225, 172), (255, 167), (262, 148), (305, 127), (330, 155), (360, 178), (384, 181), (543, 184), (543, 207), (512, 211), (505, 224), (335, 242), (318, 258), (278, 258), (278, 184)], 30, 6, brass)
    m.lathe(117, [(300, 24, 190, 216, 330), (326, 52, 188, 220, 345), (346, 65, 188, 224, 362), (362, 65, 188, 224, 375)], 10, caps=((300, 190, 8, 8), (340, 215, 12, 12)), flat=True)
    m.pivot('cylinder', 440, 117); m.lathe(117, [(364, 60, 56, 168, 392), (372, 65, 54, 170, 398), (506, 65, 54, 170, 505), (514, 60, 58, 168, 512)], 12, part='cylinder', caps=((440, 100, 30, 24), (440, 100, 30, 24)))
    for i in range(6):
        a = (i + .5) / 6 * 2 * math.pi
        for u, r in ((515, 13), (362.5, 10)): m.lathe(117 - math.sin(a) * 40, [(u - 1, r, 90, 96, 372), (u + 1, r, 90, 96, 372)], 6, part='cylinder', x=math.cos(a) * 40, caps=((372, 84, 2, 2), (372, 84, 2, 2)))
    m.lathe(117, [(512, 13, 105, 130, 530), (546, 13, 105, 130, 538)], 6); m.lathe(79, [(518, 22, 58, 100, 530), (546, 27, 52, 104, 540)], 8)
    m.prism([(543, 49), (708, 49), (708, 145), (612, 146), (585, 165), (578, 195), (560, 205), (543, 207)], 32, 10, (560, 55, 140, 50)); m.prism([(690, 112), (800, 112), (798, 138), (762, 151), (742, 186), (712, 192), (694, 176)], 17, 5, (720, 115, 60, 20))
    m.lathe(79, [(704, 31, 51, 107), (1172, 31, 51, 107, 1165), (1173, 16, 60, 98, 1150)], 8, flat=True); m.lathe(79, [(1173, 16, 62, 70, 372), (1100, 15, 90, 96, 372), (1099, 1, 90, 96, 372)], 8, inside=True)
    m.lathe(124, [(785, 12, 111, 138, 810), (1128, 12, 111, 138, 1100)], 6); m.prism([(1116, 100), (1152, 100), (1148, 131), (1118, 135)], 9, 2, (1125, 108, 20, 20)); m.lathe(165, [(572, 14, 152, 180, 600), (702, 14, 152, 180, 685)], 6)
    m.prism([(300, 254), (322, 252), (328, 293), (342, 311), (370, 319), (399, 315), (424, 294), (427, 262), (416, 232), (452, 230), (439, 250), (436, 302), (408, 325), (368, 330), (333, 322), (314, 298)], 11, 3, (330, 316, 60, 8))
    m.pivot('trigger', 347, 246); m.prism([(338, 240), (358, 240), (353, 270), (358, 294), (366, 310), (352, 306), (340, 284)], 6, 1, (342, 260, 8, 30), part='trigger')
    m.pivot('hammer', 306, 130); m.prism([(260, 28), (272, 26), (288, 44), (301, 61), (350, 50), (350, 62), (325, 82), (312, 128), (297, 132), (291, 96), (278, 76), (268, 48)], 10, 2, (300, 62, 20, 16), part='hammer')
    m.save(m.P(1175, 79, 0), m.P(165, 354, 0))

def shotgun():
    """La lámina la enseña desde arriba y de lado: cada pieza se calca en su costado y se lleva a su sitio según lo que sobresale."""
    m = Model('shotgun', straighten('escopeta', -.465, 0, 1.14), .00072, (835, 170), at=(0, -.012, .0), size=768); wood, steel, light, black = (985, 185, 150, 70), (200, 80, 300, 40), (580, 145, 120, 28), (88, 92, 4, 6); near = lambda w: (-w, -.74 * w); V = 74
    m.pivot('barrel', 575, 150)
    for x in (-31, 31):
        m.lathe(V, [(61, 33, 64, 130, 112), (524, 33, 64, 130, 548), (528, 38, 60, 134, 566), (650, 38, 60, 134, 680)], 8, part='barrel', x=x, caps=(None, (640, 160, 12, 8)), flat=True)
        m.lathe(V, [(61, 33, 64, 130, 112), (60, 22, 70, 124, 116)], 8, part='barrel', x=x, flat=True); m.lathe(V, [(60, 22, *black[1:2], 98, 90), (190, 20, 92, 98, 90), (191, 1, 92, 98, 90)], 8, part='barrel', x=x, inside=True); m.lathe(V, [(650, 20, 92, 98, 90), (651, 20, 92, 98, 90)], 8, part='barrel', x=x, caps=(None, (92, 95, 2, 3)))
    m.prism([(258, 126), (290, 156), (420, 169), (566, 180), (566, 126)], 36, 12, (320, 138, 220, 28), part='barrel', move=near(36))
    m.prism([(566, 134), (690, 134), (690, 92), (716, 86), (720, 182), (566, 182)], 38, 5, light, move=near(38))
    m.prism([(652, 44), (668, 38), (690, 52), (700, 100), (700, 150), (652, 150)], 58, 16, (700, 100, 14, 70), shift=(18, 20)); m.prism([(652, 40), (700, 50), (742, 70), (748, 61), (770, 61), (782, 74), (772, 91), (745, 86), (700, 92), (652, 84)], 9, 3, (700, 62, 40, 12))
    m.prism([(718, 97), (792, 124), (835, 146), (885, 160), (945, 150), (1166, 178), (1172, 196), (1164, 318), (1150, 326), (952, 236), (940, 252), (903, 268), (868, 256), (825, 195), (795, 182), (718, 182)], 29, 11, wood, move=near(29))
    m.prism([(660, 162), (682, 162), (684, 186), (702, 208), (735, 216), (758, 209), (770, 186), (770, 162), (794, 162), (790, 200), (775, 227), (745, 235), (700, 228), (668, 196)], 13, 3, (700, 218, 60, 10), move=near(13))
    for u in (0, -24): m.prism([(722, 160), (742, 160), (744, 192), (732, 212), (722, 206), (730, 190)], 6, 1, (726, 184, 12, 18), move=(u - 6, -4))
    m.info['rest'] = [round(v, 4) for v in m.P(650, V, 0)]; m.save(m.P(58, V, 0), m.P(390, 140, 0))

if __name__ == '__main__':
    for f in (lapa, sierra, arpon, gancho, molotov, bengala, deagle, caza, shuriken, smg, fusil, franco, granada, taser, trabuco, minigun, canon, rocket, katana, bate, llamas, ballesta, mina, cuchillo, navaja, bowie, stiletto, kukri, karambit, mariposa, portales, cegadora, rayos, baston, revolver, shotgun, beretta):
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: f()
