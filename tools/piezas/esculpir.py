# Esculpe piezas en alta resolución (volúmenes que se funden), las reduce a pocos polígonos y les cuece el relieve en la textura. Solo funciona dentro de Blender.
import os, struct, zlib
import bpy, numpy as np, openvdb
A = np.array; TAU = np.pi * 2
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def _h(i, j, k, s): n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
def noise(P, f, s=1):
    Q = P * f; I = np.floor(Q).astype(np.int64); F = Q - I; F = F * F * (3 - 2 * F); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + _h(I[:, 0] + a, I[:, 1] + b, I[:, 2] + c, s) * (F[:, 0] if a else 1 - F[:, 0]) * (F[:, 1] if b else 1 - F[:, 1]) * (F[:, 2] if c else 1 - F[:, 2])
    return r
def fbm(P, f, s=1, o=3): return sum(noise(P, f * 2 ** i, s + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
def spline(pts, r, n):
    P = np.array(pts, float); R = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(np.atleast_1d(r))), np.atleast_1d(r)); Q = np.c_[P, R]
    if len(Q) == 2: t = np.linspace(0, 1, 2 if n is None else n + 1)[:, None]; return Q[0] * (1 - t) + Q[1] * t
    Q = np.r_[[2 * Q[0] - Q[1]], Q, [2 * Q[-1] - Q[-2]]]; out = []; m = n or (len(P) - 1) * 5
    for u in np.linspace(0, len(P) - 1 - 1e-6, m + 1): i = int(u); t = u - i; a, b, c, d = Q[i:i + 4]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
def rot(ax, a): c, s = np.cos(a), np.sin(a); return {'x': A([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': A([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': A([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]

class Escultura:
    """Lista de volúmenes. mat: de qué está hecho (nombre de tinta) · k: cuánto se funde con lo anterior · cut: quita en vez de poner."""
    def __init__(s): s.ops = []; s.mats = []; s.skin = None
    def op(s, f, lo, hi, mat, k=.02, cut=False):
        if mat not in s.mats: s.mats.append(mat)
        s.ops.append((f, A(lo, float), A(hi, float), s.mats.index(mat), k, cut)); return s
    def tubo(s, pts, r, mat, k=.015, ring=None, n=None, cut=False, flat=None):
        """Tubo por una curva. ring: (paso, fondo) de los anillos · flat: (dirección, cuánto se aplasta)"""
        Q = spline(pts, r, n); C, R = Q[:, :3], Q[:, 3]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; M = R.max() * (1.3 if ring else 1.02) * (1 if flat is None else max(1, flat[1])); fa = None
        if flat is not None: fa = A(flat[0], float); fa /= np.linalg.norm(fa); fk = 1 / flat[1] - 1
        def f(P):
            best = np.full(len(P), 9e9); rr = np.zeros(len(P)); ss = np.zeros(len(P))
            for i in range(len(C) - 1):
                d = C[i + 1] - C[i]; l2 = d @ d + 1e-12; w = P - C[i]; t = np.clip(w @ d / l2, 0, 1); q = w - t[:, None] * d
                if fa is not None: q = q + (q @ fa)[:, None] * fa * fk
                e = np.einsum('ij,ij->i', q, q); m = e < best; best = np.where(m, e, best); rr = np.where(m, R[i] + (R[i + 1] - R[i]) * t, rr); ss = np.where(m, L[i] + (L[i + 1] - L[i]) * t, ss)
            if ring: rr = rr * (1 + ring[1] * (np.abs(np.cos(ss / ring[0] * np.pi)) * 2 - 1))
            return np.sqrt(best) - rr
        return s.op(f, C.min(0) - M, C.max(0) + M, mat, k, cut)
    def bola(s, c, r, mat, k=.02, cut=False, giro=None, tras=None):
        c = A(c, float); r = np.broadcast_to(A(r, float), 3); M = np.linalg.norm(r) if giro is not None else r
        def f(P): p = P - c; p = p @ giro if giro is not None else p; a = np.linalg.norm(p / r, axis=1); b = np.linalg.norm(p / (r * r), axis=1) + 1e-9; d = a * (a - 1) / b; return tras(d, P) if tras else d
        return s.op(f, c - M, c + M, mat, k, cut)
    def caja(s, c, h, r, mat, k=.02, cut=False, giro=None):
        c = A(c, float); h = A(h, float); M = np.linalg.norm(h) if giro is not None else h
        def f(P): p = P - c; q = np.abs(p @ giro if giro is not None else p) - h + r; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
        return s.op(f, c - M, c + M, mat, k, cut)
    def torno(s, c, prof, mat, k=.02, cut=False, eje='y', onda=None, sx=1, sz=1):
        """Perfil [[radio, alto]…] cerrado por su eje. onda(ángulo, alto): multiplica el radio."""
        c = A(c, float); V = A(prof, float); V = np.r_[[[0, V[0, 1]]], V, [[0, V[-1, 1]]]]; R = V[:, 0].max() * 1.15; H = (V[:, 1].min(), V[:, 1].max()); ix = {'y': (0, 1, 2), 'z': (0, 2, 1), 'x': (1, 0, 2)}[eje]
        def f(P):
            p = P - c; x, y, z = p[:, ix[0]] / sx, p[:, ix[1]], p[:, ix[2]] / sz; q = np.hypot(x, z); q = q / onda(np.arctan2(z, x), y) if onda else q; d = np.full(len(P), 9e9); g = np.ones(len(P)); n = len(V); j = n - 1
            for i in range(n):
                e = V[j] - V[i]; wx, wy = q - V[i, 0], y - V[i, 1]; t = np.clip((wx * e[0] + wy * e[1]) / (e @ e + 1e-12), 0, 1); d = np.minimum(d, (wx - e[0] * t) ** 2 + (wy - e[1] * t) ** 2) if i else d
                a, b, o = y >= V[i, 1], y < V[j, 1], e[0] * wy > e[1] * wx; g = np.where((a & b & o) | (~a & ~b & ~o), -g, g); j = i
            return g * np.sqrt(d)
        lo = np.zeros(3); hi = np.zeros(3); lo[ix[0]], hi[ix[0]] = -R * sx, R * sx; lo[ix[2]], hi[ix[2]] = -R * sz, R * sz; lo[ix[1]], hi[ix[1]] = H; return s.op(f, c + lo, c + hi, mat, k, cut)
    def par(s, metodo, pts, *a, **o): # la misma pieza a los dos lados
        for g in (1, -1): getattr(s, metodo)([[p[0] * g, *p[1:]] for p in pts] if np.ndim(pts) > 1 else [pts[0] * g, *pts[1:]], *a, **o)
        return s
    def box(s, m=.03): L = [o for o in s.ops if not o[5]]; return np.min([o[1] for o in L], 0) - m, np.max([o[2] for o in L], 0) + m
    def __call__(s, P, mat=False, far=.16):
        d = np.full(len(P), .5); m = np.zeros(len(P), int)
        for f, lo, hi, t, k, cut in s.ops:
            i = np.where(((P > lo - k - far) & (P < hi + k + far)).all(1))[0]
            if not len(i): continue
            q = f(P[i]); o = d[i]
            if cut: d[i] = -smin(-o, q, max(k, 1e-4)); m[i] = np.where(q < .004, t, m[i])
            else: d[i] = smin(o, q, max(k, 1e-4)); m[i] = np.where(q < o, t, m[i])
        if s.skin: d = d - s.skin(P, m)
        return (d, m) if mat else d

class Aparte:
    """La misma escultura, con lo que se le ponga movido y a otra escala: p → (p − de) · s + a"""
    def __init__(L, S, de, a, s): L.S, L.de, L.a, L.s = S, A(de, float), A(a, float), s
    def p(L, q): return ((A(q, float) - L.de) * L.s + L.a).tolist()
    def _o(L, o): return {**o, **({'ring': (o['ring'][0] * L.s, o['ring'][1])} if o.get('ring') else {})}
    def tubo(L, pts, r, mat, k=.015, **o): L.S.tubo([L.p(q) for q in pts], (A(r) * L.s).tolist(), mat, k * L.s, **L._o(o))
    def bola(L, c, r, mat, k=.02, **o): L.S.bola(L.p(c), (A(r) * L.s).tolist(), mat, k * L.s, **o)
    def par(L, metodo, pts, *a, **o):
        for g in (1, -1): getattr(L, metodo)([[p[0] * g, *p[1:]] for p in pts] if np.ndim(pts) > 1 else [pts[0] * g, *pts[1:]], *a, **o)

def malla(S, paso, tris, floor=None, top=None, foco=None, angulo=1.35, tubo=None):
    if tubo: return cilindro(S, *tubo)
    lo, hi = S.box(); lo = lo - paso * 2
    if floor is not None: lo[1] = floor - paso * 3
    n = np.ceil((hi - lo) / paso).astype(int) + 3; D = np.empty(n, np.float32); y, z = np.meshgrid(np.arange(n[1]), np.arange(n[2]), indexing='ij')
    for i in range(0, n[0], 4):
        x = np.arange(i, min(n[0], i + 4)); P = np.stack([np.repeat(x, y.size), np.tile(y.ravel(), len(x)), np.tile(z.ravel(), len(x))], 1) * paso + lo; v = S(P)
        if floor is not None: v = np.maximum(v, floor - P[:, 1])
        if top is not None: v = np.maximum(v, P[:, 1] - top)
        D[i:i + 4] = v.reshape(len(x), n[1], n[2])
    g = openvdb.FloatGrid(1.); g.copyFromArray(np.clip(D, -1, 1)); V, T, Q = g.convertToPolygons(0., 0.); V = V * paso + lo; F = [*map(tuple, T.tolist()), *map(tuple, Q.tolist())]
    me = bpy.data.meshes.new('p'); me.from_pydata(V.tolist(), [], F); me.update(); ob = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    alto = sum(len(p.vertices) - 2 for p in me.polygons); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT'); L = list(bpy.context.selected_objects); big = max(len(o.data.polygons) for o in L)
    for o in L:
        if len(o.data.polygons) < big * .004: bpy.data.objects.remove(o) # migajas
    bpy.ops.object.select_all(action='SELECT'); ob = bpy.context.selected_objects[0]; bpy.context.view_layer.objects.active = ob
    if len(bpy.context.selected_objects) > 1: bpy.ops.object.join()
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / alto; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    if floor is not None or top is not None: # las caras de apoyo no se ven
        import bmesh; b = bmesh.new(); b.from_mesh(ob.data); bmesh.ops.delete(b, geom=[f for f in b.faces if floor is not None and f.normal.y < -.9 and f.calc_center_median().y < floor + paso * 1.5 or top is not None and f.normal.y > .9 and f.calc_center_median().y > top - paso * 1.5], context='FACES'); b.to_mesh(ob.data); b.free()
    E = lambda: (bpy.ops.object.mode_set(mode='EDIT'), bpy.ops.mesh.select_all(action='SELECT'))
    E(); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=angulo, island_margin=.005, area_weight=.3, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    if foco: # (altura, cuánto): lo que queda por encima, y mira hacia delante, se lleva más textura
        me = ob.data; L = me.uv_layers.active.data
        for f in me.polygons:
            if f.center.y > foco[0] and f.normal.z > -.35 and abs(f.center.x) < foco[2]:
                for l in f.loop_indices: L[l].uv = L[l].uv * foco[1]
    E(); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.005, rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); return ob

def cilindro(S, y0, y1, n, m, R):
    """Para lo que se apila (pilares): una piel de n lados y m filas, con la textura enrollada y sin junta."""
    a = np.arange(n) / n * TAU; Y = np.linspace(y0, y1, m + 1); g = np.stack([np.tile(np.cos(a), m + 1), np.zeros(n * (m + 1)), np.tile(np.sin(a), m + 1)], 1); y = np.repeat(Y, n); q = np.full(len(y), R); on = np.ones(len(y), bool)
    for _ in range(90): P = g * q[:, None]; P[:, 1] = y; d = S(P); q = np.where(on, q - np.maximum(d * .6, .001), q); on &= d > .002
    q[-n:] = q[:n]; P = g * q[:, None]; P[:, 1] = y; F = []; U = []
    for j in range(m):
        for i in range(n): k = (i + 1) % n; b = j * n; F.append((b + i, b + n + i, b + n + k, b + k)); U += [(1 - i / n, j / m), (1 - i / n, (j + 1) / m), (1 - (i + 1) / n, (j + 1) / m), (1 - (i + 1) / n, j / m)]
    me = bpy.data.meshes.new('p'); me.from_pydata(P.tolist(), [], F); me.update(); u = me.uv_layers.new(); u.data.foreach_set('uv', np.array(U, np.float32).ravel()); ob = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(ob); return ob

def png(path, im):
    h, w, c = im.shape; raw = b''.join(b'\0' + im[y].tobytes() for y in range(h)); k = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + k(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {3: 2, 4: 6}[c], 0, 0, 0)) + k(b'IDAT', zlib.compress(raw, 9)) + k(b'IEND', b''))

def tinta(S, p, n, m, TINTAS, sol=(.25, .8, .55), relieve=1.):
    """Color de cada punto: su material, más oscuro en los huecos y gastado en los cantos."""
    e = .005; G = np.stack([S(p + A(q) * e) for q in ((1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1))]); N = G[0][:, None] * A([1, -1, -1]) + G[1][:, None] * A([-1, -1, 1]) + G[2][:, None] * A([-1, 1, -1]) + G[3][:, None] * A([1, 1, 1]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    ao = np.ones(len(p)); 
    for h, w in ((.012, 9), (.035, 5), (.08, 2.4), (.15, 1.3)): ao -= np.clip(h - S(p + N * h), 0, h) * w
    ao = np.clip(ao, .12, 1); canto = np.clip((S(p - N * .014) + .014) * 60, 0, 1); L = n * .75 + A(sol); L /= np.linalg.norm(L, axis=1)[:, None]; d = np.clip((N * L).sum(1), 0, 1); R = np.clip((N * (L + A([0, 0, .15]))).sum(1), 0, 1)
    C = np.zeros((len(p), 3))
    for i, name in enumerate(S.mats):
        q = np.where(m == i)[0]
        if not len(q): continue
        T = TINTAS[name]; v = fbm(p[q], 9, 11 + i, 4); f = noise(p[q], 90, 31 + i); a, b = A(T['hondo'], float), A(T['claro'], float); t = np.clip(ao[q] * .75 + (v - .5) * T.get('mancha', .5) + (f - .5) * .1, 0, 1)[:, None]; c = a * (1 - t) + b * t
        lz = .34 + .66 * d[q] ** 1.15; lz = lz * (.35 + .65 * ao[q]); s = T.get('brillo', .3) * R[q] ** 24 * ao[q]; c = c * lz[:, None] * 1.12 + s[:, None] * A([190, 200, 215]) + canto[q][:, None] * T.get('canto', 22.) * d[q][:, None]; C[q] = c
    return C

def cocer(S, ob, W, H, TINTAS, ss=2, **o):
    me = ob.data; me.calc_loop_triangles(); V = A([v.co[:] for v in me.vertices]); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); T = A([t.vertices[:] for t in me.loop_triangles]); TL = A([t.loops[:] for t in me.loop_triangles])
    E = .018; VN = np.zeros_like(V); 
    for a in range(3): q = np.zeros(3); q[a] = E; VN[:, a] = S(V + q) - S(V - q)
    FN = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); G = np.zeros_like(V)
    for i in range(3): np.add.at(G, T[:, i], FN)
    G /= np.linalg.norm(G, axis=1)[:, None] + 1e-12; VN /= np.linalg.norm(VN, axis=1)[:, None] + 1e-9; VN = VN * .5 + G; VN /= np.linalg.norm(VN, axis=1)[:, None] + 1e-9
    w, h = W * ss, H * ss; P = np.zeros((h, w, 3)); N = np.zeros((h, w, 3)); on = np.zeros((h, w), bool)
    for t, l in zip(T, TL):
        q = uv[l] * [w, h] - .5; x0, y0 = np.floor(q.min(0) - 1).astype(int); x1, y1 = np.ceil(q.max(0) + 1).astype(int); x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(w - 1, x1), min(h - 1, y1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); a, b, c = q; D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(D) < 1e-9 or not X.size: continue
        u = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / D; v = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; k = .02; i = (u > -k) & (v > -k) & (u + v < 1 + k); B = np.stack([1 - u - v, u, v], -1)[i]; P[Y[i], X[i]] = B @ V[t]; N[Y[i], X[i]] = B @ VN[t]; on[Y[i], X[i]] = True
    p, n = P[on], N[on]; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; C = np.zeros((len(p), 3))
    for i in range(0, len(p), 60000):
        a, b = p[i:i + 60000].copy(), n[i:i + 60000]; o0 = a.copy()
        for _ in range(5): a = a - b * np.clip(S(a), -.03, .03)[:, None] * .85
        far = np.linalg.norm(a - o0, axis=1) > .09; a[far] = o0[far]; _, m = S(a, True); C[i:i + 60000] = tinta(S, a, b, m, TINTAS, **o)
    I = np.zeros((h, w, 3)); I[on] = C; k = on.astype(float)[:, :, None]
    sh = lambda z: z.reshape(H, ss, W, ss, -1).sum((1, 3)); I, k = sh(I * k), sh(k); on = k[:, :, 0] > 0; I[on] /= k[on]
    for _ in range(6): # se extiende el borde de cada trozo, para que no asome el fondo
        if on.all(): break
        s, c = np.zeros_like(I), np.zeros(on.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): r = np.roll(on, (dy, dx), (0, 1)); s += np.roll(I, (dy, dx), (0, 1)) * r[:, :, None]; c += r
        q = ~on & (c > 0); I[q] = s[q] / c[q][:, None]; on |= q
    I[~on] = I[on].mean(0); I = np.round(np.clip(I, 0, 255) / 6) * 6; return np.clip(I, 0, 255).astype(np.uint8)[::-1].copy(), V, VN, T, TL, uv # 43 tonos por canal: pocos colores y archivo pequeño

def mirar(S, W, H, caja, giro, TINTAS, ss=2, fondo=1.2, **o):
    """Dibuja la escultura de frente, sin perspectiva. Devuelve color, hondura (0 cerca, 1 lejos) y qué píxeles toca. caja: x0, x1, y0, y1"""
    w, h = W * ss, H * ss; X, Y = np.meshgrid((np.arange(w) + .5) / w * (caja[1] - caja[0]) + caja[0], (np.arange(h) + .5) / h * (caja[2] - caja[3]) + caja[3]); c, s = np.cos(giro), np.sin(giro); D = A([-s, 0, -c]); P = np.stack([X.ravel() * c + s * fondo, Y.ravel(), -X.ravel() * s + c * fondo], 1); t = np.zeros(len(P)); live = np.ones(len(P), bool); hit = np.zeros(len(P), bool)
    for _ in range(70):
        i = np.where(live)[0]
        if not len(i): break
        d = S(P[i] + D * t[i][:, None]); t[i] += np.maximum(np.minimum(d, .15) * .8, .002); hit[i[d < .003]] = True; live[i[(d < .003) | (t[i] > fondo * 2)]] = False
    C = np.zeros((len(P), 3)); p = P[hit] + D * t[hit][:, None]
    for i in range(0, len(p), 60000):
        q = p[i:i + 60000]; e = .012; n = np.stack([S(q + A(v) * e) - S(q - A(v) * e) for v in np.eye(3)], 1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; _, m = S(q, True); C[np.where(hit)[0][i:i + 60000]] = tinta(S, q, n, m, TINTAS, **o)
    sh = lambda z: z.reshape(H, ss, W, ss, -1).sum((1, 3)); k = sh(hit.astype(float)); return sh(C) / np.maximum(k, 1), sh(np.where(hit, t / fondo / 2, 0)) / np.maximum(k, 1), k / ss ** 2

def guardar(path, V, VN, T, TL, uv):
    ids, P, N, U, I = {}, [], [], [], []
    for t, l in zip(T, TL):
        for v, k in zip(t, l):
            key = (int(v), *np.round(uv[k] * 4096).astype(int).tolist())
            if key not in ids: ids[key] = len(P); P.append(V[v]); N.append(VN[v]); U.append(uv[k])
            I.append(ids[key])
    P, N, U = A(P), A(N), A(U); open(path, 'wb').write(struct.pack('<II', len(P), len(I)) + np.round(P * 4000).astype('<i2').tobytes() + np.round(U * 32767).astype('<i2').tobytes() + np.array(I, '<u2').tobytes() + np.round(N * 127).astype('<i1').tobytes()); return len(P), len(I) // 3
def limpiar(): bpy.ops.wm.read_factory_settings(use_empty=True)
