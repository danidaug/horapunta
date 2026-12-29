# Rocas, troncos y trastos del bosque. Medidas en metros; y: arriba, z: hacia delante.
import numpy as np
from esculpir import Escultura, fbm, noise, rot, TAU, A
from registro import pieza
from varios import piel
sin, cos, pi = np.sin, np.cos, np.pi

def roca(S, c, r, semilla, caras=16, k=.12, giro=0., musgo=.5): # un pedrusco: muchos planos que cortan un elipsoide, con aristas romas, vetas y musgo por arriba
    R = np.random.default_rng(semilla); N = R.normal(size=(caras, 3)); N /= np.linalg.norm(N, axis=1)[:, None]; D = R.uniform(.56, .9, caras); c, r = A(c, float), A(r, float); G = rot('y', giro)
    def f(P):
        p = ((P - c) @ G) / r; q = p @ N.T - D; m = .022; e = np.log(np.exp(np.clip(q / m, -60, 60)).sum(1)) * m; e = np.maximum(e, np.linalg.norm(p, axis=1) - 1.04)
        y = P[:, 1] * 5 + 1.3 * fbm(P, 1.1, semilla, 3) * 3; g = np.abs(fbm(P, 1.7, semilla + 5, 4) - .5); return e * r.min() + .03 * np.abs(sin(y)) ** 6 - .09 * (fbm(P, 2.6, semilla + 3, 4) - .5) - .035 * (fbm(P, 13, semilla + 6, 2) - .5) + .05 * np.clip(1 - g * 22, 0, 1) # grietas y grano
    lo, hi = c - r.max() * 1.08, c + r.max() * 1.08; S.op(f, lo.tolist(), hi.tolist(), 'piedra', k)
    if musgo: S.op(lambda P: np.maximum(f(P) - .022, (c[1] + r[1] * (.92 - musgo) - P[:, 1]) * .8 + .5 * (fbm(P, 1.9, semilla + 8, 3) - .5)), lo.tolist(), hi.tolist(), 'musgo', .01)

@pieza(paso=.036, tris=760, tex=(512, 256), floor=0, angulo=1.4)
def roca_a(): # la grande: 2,8 × 2 × 2,4
    S = Escultura(); roca(S, [-.1, .8, 0], [1.4, 1.22, 1.2], 11); roca(S, [.85, .35, .55], [.62, .55, .6], 5, 10, musgo=.3); return S
@pieza(paso=.032, tris=520, tex=(256, 256), floor=0, angulo=1.4)
def roca_b(): # la alta y ladeada: 1,6 × 2,6 × 1,2
    S = Escultura(); roca(S, [0, 1.05, 0], [.86, 1.55, .66], 23, 14, musgo=.35); roca(S, [-.6, .3, .35], [.55, .45, .5], 8, 10, musgo=.3); return S
@pieza(paso=.024, tris=300, tex=(256, 128), floor=0, angulo=1.4)
def roca_c(): # la baja: 1,5 × ,9 × 1,2
    S = Escultura(); roca(S, [0, .32, 0], [.78, .62, .64], 31, 12, musgo=.6); return S

def saco(S, c, l, g, semilla): # saco de tierra: apretado por las puntas, hundido por el medio
    G = rot('y', g); q = lambda *p: (G @ A(p, float) + A(c, float)).tolist(); s = sin(semilla * 5.) * .02
    S.caja(c, [l, .088, .165], .085, 'saco', .012, giro=G); S.tubo([q(-l + .03, 0, -.1), q(-l - .035, s, 0), q(-l + .03, 0, .1)], [.03, .035, .03], 'saco', .03); S.tubo([q(l - .03, .0, -.1), q(l + .05, -.02, s), q(l - .03, 0, .1)], [.03, .04, .03], 'saco', .03); S.tubo([q(-l + .08, .085, .1), q(0, .096, .105), q(l - .08, .085, .1)], .006, 'cuerda', .003, ring=(.03, .3), n=16)
@pieza(paso=.0135, tris=1000, tex=(256, 256), floor=0, angulo=1.4)
def sacos(): # parapeto de 2,1 de largo, ,75 de alto y ,45 de fondo
    S = Escultura(); n = 0
    for f in range(4):
        m = 4 if f % 2 == 0 else 3
        for i in range(m): n += 1; x = (i - (m - 1) / 2) * .54; saco(S, [x, .092 + f * .172, .03 * sin(n * 2.3)], .255, .1 * sin(n * 1.7), n)
    return piel(S, {'saco': (.016, (9, 14, 9))})

corteza = lambda a, y: 1 + .05 * np.abs(sin(a * 9 + 1.4 * sin(y * 3))) + .03 * sin(a * 21 + y * 5)
@pieza(paso=.02, tris=380, tex=(256, 256), floor=0, angulo=1.3)
def raigon(): # pie de un pino: el tronco ensancha y suelta raíces. Radio ,3 arriba, a 1,5
    S = Escultura(); S.torno([0, 0, 0], [[.4, -.1], [.38, .1], [.33, .5], [.3, 1.0], [.29, 1.52]], 'corteza', .04, onda=corteza)
    for i in range(6): a = i / 6 * TAU + .35 * sin(i * 4.); l = .95 + .3 * sin(i * 2.7); S.tubo([[cos(a) * .24, .5, sin(a) * .24], [cos(a) * .45, .16, sin(a) * .45], [cos(a + .16) * l * .82, .03, sin(a + .16) * l * .82], [cos(a + .28) * l, -.1, sin(a + .28) * l]], [.1, .11, .075, .03], 'corteza', .09)
    S.op(lambda P: np.maximum(np.hypot(P[:, 0], P[:, 2]) - .43 - .04 * (fbm(P, 6, 3, 2) - .5), np.abs(P[:, 1] - .25) - .42 + .9 * np.abs(fbm(P, 2.4, 5, 3) - .42) + (P[:, 2] < 0) * .0) , [-.5, -.1, -.5], [.5, .7, .5], 'musgo', .02); return piel(S, {'corteza': (.05, (7, 1.6, 7)), 'musgo': (.03, (14, 14, 14))})
@pieza(paso=.013, tris=800, tex=(256, 256), floor=0, angulo=1.4, foco=(.45, 1.1, .2))
def tocon(): # tocón con el hacha clavada
    S = Escultura(); S.torno([0, 0, 0], [[.42, -.05], [.38, .1], [.34, .3], [.34, .52]], 'corteza', .02, onda=corteza); S.torno([0, 0, 0], [[.3, .5], [.3, .535]], 'madera', .008)
    for r in (.06, .12, .18, .24): S.tubo([[cos(t) * r * 1.05, .54, sin(t) * r] for t in np.linspace(0, TAU, 14)], .006, 'madera', .003, cut=True, n=26)
    for i in range(5): a = i / 5 * TAU + .3; S.tubo([[cos(a) * .28, .3, sin(a) * .28], [cos(a) * .44, .08, sin(a) * .44], [cos(a + .2) * .66, -.06, sin(a + .2) * .66]], [.08, .085, .03], 'corteza', .06)
    G = rot('z', .5); q = lambda *p: (G @ A(p, float) + A([-.02, .5, .02])).tolist(); S.caja(q(0, .08, 0), [.022, .11, .06], .01, 'metal', .008, giro=G); S.caja(q(0, -.02, .0), [.009, .06, .085], .004, 'metal', .02, giro=G); S.tubo([q(-.06, .12, 0), q(.25, .125, 0), q(.5, .11, 0), q(.72, .14, 0)], [.018, .015, .016, .022], 'madera', .005)
    return piel(S, {'corteza': (.04, (8, 2, 8)), 'madera': (.004, (30, 30, 30))})
@pieza(paso=.036, tris=900, tex=(512, 256), floor=0, angulo=1.4)
def tronco(): # tronco caído y hueco: 5,2 de largo por x, para pasar por dentro agachado. Boca de ,72 de radio
    S = Escultura(); o = lambda a, y: 1 + .035 * np.abs(sin(a * 9 + sin(y * 2) * 1.3)) + .02 * sin(a * 23 + y * 4)
    S.torno([0, .78, 0], [[.93, -2.6], [.98, -1.8], [.94, 0], [.9, 1.8], [.95, 2.6]], 'corteza', .03, eje='x', onda=o)
    for e in (1, -1): S.op((lambda e: lambda P: e * P[:, 0] * -1 + 2.34 + .3 * sin(np.arctan2(P[:, 1] - .78, P[:, 2]) * 3 + e) + .16 * sin(np.arctan2(P[:, 1] - .78, P[:, 2]) * 8))(e), [min(e * 2.0, e * 2.8), -.4, -1.3], [max(e * 2.0, e * 2.8), 2., 1.3], 'madera', .02, cut=True)
    S.torno([0, .72, 0], [[.77, -3], [.75, 0], [.77, 3]], 'boca', .02, cut=True, eje='x', onda=lambda a, y: 1 + .03 * sin(a * 7 + y * 3))
    for x, a, l in ((-1.2, 1.0, .5), (.7, 2.2, .7), (1.5, .7, .35)): S.tubo([[x, .78 + sin(a) * .85, cos(a) * .85], [x + .12, .78 + sin(a) * (.9 + l), cos(a) * (.9 + l)]], [.12, .06], 'corteza', .06)
    S.op(lambda P: np.maximum(np.hypot(P[:, 1] - .78, P[:, 2]) - 1.0 - .05 * (fbm(P, 5, 3, 2) - .5), 1.5 - P[:, 1] + 1.1 * (fbm(P, 1.6, 5, 3) - .5)), [-2.3, 1., -1.1], [2.3, 1.9, 1.1], 'musgo', .01); return piel(S, {'corteza': (.07, (1.4, 6, 6)), 'musgo': (.04, (10, 10, 10))})

@pieza(paso=.0045, tris=520, tex=(128, 256), angulo=1.4)
def farol(): # farol de aceite, colgado de y = 0. ,42 de alto
    S = Escultura(); y = -.42; S.torno([0, y, 0], [[.085, 0], [.09, .02], [.075, .05], [.06, .065]], 'metal', .004); S.torno([0, y, 0], [[.045, .07], [.062, .13], [.055, .19], [.036, .23]], 'luz', .003); S.torno([0, y, 0], [[.055, .225], [.07, .245], [.03, .285], [.035, .3], [.012, .315]], 'metal', .004)
    for i in range(4): a = i * pi / 2 + pi / 4; S.tubo([[cos(a) * .07, y + .05, sin(a) * .07], [cos(a) * .076, y + .14, sin(a) * .076], [cos(a) * .062, y + .24, sin(a) * .062]], .0055, 'metal', .003)
    for h in (.11, .17): S.tubo([[cos(t) * .074, y + h, sin(t) * .074] for t in np.linspace(0, TAU, 13)], .004, 'metal', .002, n=24)
    S.tubo([[-.078, y + .2, 0], [-.085, y + .32, 0], [0, y + .42, 0], [.085, y + .32, 0], [.078, y + .2, 0]], .005, 'metal', .002, n=20); return S
@pieza(paso=.0075, tris=900, tex=(256, 256), angulo=1.4)
def craneo(): # calavera de ciervo para colgar: la espalda en z = 0
    S = Escultura(); K = 'hueso'; par = S.par; S.bola([0, .02, .1], [.095, .1, .1], K, .03); S.tubo([[0, -.02, .15], [0, -.16, .17], [0, -.29, .15]], [.075, .055, .04], K, .04, flat=([1, 0, 0], 1.15)); par('bola', [.066, -.02, .14], [.03, .036, .034], 'boca', .012, cut=True); par('tubo', [[.075, .03, .15], [.1, -.01, .13], [.075, -.07, .14]], [.018, .02, .014], K, .02); S.tubo([[0, -.19, .215], [0, -.27, .19]], [.02, .026], 'boca', .01, cut=True); par('tubo', [[.03, -.17, .13], [.03, -.3, .13]], .016, K, .015); [par('bola', [.035, -.2 - i * .022, .1], [.01, .012, .014], 'dientes', .004) for i in range(4)]
    par('tubo', [[.05, .09, .09], [.13, .2, .06], [.26, .33, .08], [.36, .5, .14], [.37, .68, .22]], [.026, .023, .021, .017, .006], 'viejo', .012)
    for p, q, r in (([.1, .16, .07], [.12, .24, .2], [.13, .36, .24]), ([.24, .31, .075], [.22, .46, .14], [.2, .56, .17]), ([.33, .44, .12], [.44, .54, .1], [.5, .66, .13])): par('tubo', [p, q, r], [.019, .014, .005], 'viejo', .014)
    return piel(S, {K: (.008, (30, 30, 30)), 'viejo': (.01, (14, 40, 14))})
@pieza(paso=.0085, tris=560, tex=(128, 256), angulo=1.4)
def efigie(): # muñeco de ramas atadas, colgado de y = 0. 1,25 de alto
    S = Escultura(); K = 'corteza'; T = lambda *p, r=.017: S.tubo([list(x) for x in p], [r * .8, r, r * .7] if len(p) == 3 else r, K, .006)
    T([-.02, -.12, 0], [.015, -.55, .02], [0, -.86, 0], r=.024); T([-.42, -.5, .02], [0, -.42, 0], [.43, -.47, -.02], r=.02); T([0, -.82, 0], [-.14, -1.05, .02], [-.27, -1.27, 0]); T([.0, -.82, 0], [.15, -1.02, .0], [.26, -1.26, .03]); T([-.02, -.14, 0], [.2, -.3, .015], [.02, -.44, 0], r=.012); T([-.02, -.14, 0], [-.2, -.27, -.015], [0, -.44, 0], r=.012); T([-.3, -.62, .02], [.02, -.6, .02], [.28, -.66, 0], r=.012)
    for g in (1, -1): [T([.42 * g, -.485, 0], [(.5 + i * .012) * g, -.44 - i * .055, .02], [(.57 + i * .01) * g, -.4 - i * .09, .03], r=.007) for i in range(3)]
    for c, n, r in (([.0, -.44, 0], 4, .032), ([0, -.83, 0], 4, .033), ([.01, -.61, .015], 2, .03), ([-.01, -.14, 0], 3, .028)): [S.tubo([[c[0] + cos(t) * r, c[1] + (i - n / 2) * .014 + .02 * sin(t * 2), c[2] + sin(t) * r] for t in np.linspace(0, TAU, 9)], .007, 'cuerda', .003, n=16) for i in range(n)]
    S.tubo([[-.01, -.12, 0], [.0, 0, 0]], .007, 'cuerda', .003); return piel(S, {K: (.008, (30, 8, 30))})

@pieza(paso=.0125, tris=360, tex=(128, 256), floor=0, angulo=1.4)
def lapida(): # losa redondeada, rajada y con un nombre que ya no se lee
    S = Escultura(); S.op(lambda P: np.maximum(np.minimum(np.maximum(np.abs(P[:, 0]) - .31, P[:, 1] - .72), np.hypot(P[:, 0], P[:, 1] - .72) - .31) - .0, np.abs(P[:, 2]) - .075), [-.36, -.1, -.12], [.36, 1.08, .12], 'piedra', .01); S.caja([0, .03, 0], [.42, .07, .17], .02, 'piedra', .01)
    S.op(lambda P: np.maximum(np.abs(np.hypot(P[:, 0], np.maximum(P[:, 1] - .7, 0)) - .245) - .009, np.abs(P[:, 2] - .08) - .02), [-.3, .3, .05], [.3, 1., .11], 'piedra', .004, cut=True); S.tubo([[0, .92, .085], [0, .7, .085]], .016, 'piedra', .004, cut=True); S.tubo([[-.07, .85, .085], [.07, .85, .085]], .016, 'piedra', .004, cut=True)
    for i, w in enumerate((.17, .12, .15)): S.tubo([[-w, .58 - i * .085, .082], [0, .575 - i * .085, .082], [w * .8, .58 - i * .085, .082]], .011, 'piedra', .003, cut=True)
    S.tubo([[-.33, .5, .08], [-.12, .42, .08], [.02, .3, .08], [.2, .26, .08], [.34, .12, .08]], [.02, .012, .014, .01, .016], 'boca', .006, cut=True); S.bola([.2, .02, .1], [.2, .08, .1], 'musgo', .03); S.op(lambda P: np.maximum(np.maximum(np.minimum(np.abs(P[:, 0]) - .32, np.hypot(P[:, 0], P[:, 1] - .72) - .32), np.abs(P[:, 2]) - .083), .93 - P[:, 1] + 1.2 * (fbm(P, 5, 4, 3) - .5)), [-.36, .6, -.12], [.36, 1.08, .12], 'musgo', .004); return piel(S, {'piedra': (.012, (12, 12, 12))})
@pieza(paso=.0135, tris=360, tex=(128, 256), floor=0, angulo=1.4)
def cruz(): # cruz de piedra ladeada. 1,4 de alto
    S = Escultura(); G = rot('z', .07); q = lambda *p: (G @ A(p, float)).tolist(); S.caja(q(0, .7, 0), [.085, .72, .065], .02, 'piedra', .01, giro=G); S.caja(q(0, 1.02, 0), [.33, .08, .06], .02, 'piedra', .01, giro=G); S.caja([0, .09, 0], [.3, .13, .22], .03, 'piedra', .02); S.caja([0, .24, 0], [.2, .07, .15], .02, 'piedra', .02)
    S.op(lambda P: np.abs(np.linalg.norm((P - A(q(0, 1.02, 0))) * [1, 1, 0], axis=1) - .2) - .03 + np.maximum(np.abs(P[:, 2]) - .035, 0) * 3, [-.35, .75, -.1], [.3, 1.3, .1], 'piedra', .01); S.bola([-.12, .22, .1], [.2, .08, .14], 'musgo', .03); S.bola(q(.2, 1.09, 0), [.12, .035, .07], 'musgo', .02); return piel(S, {'piedra': (.016, (10, 10, 10))})
@pieza(paso=.0095, tris=620, tex=(256, 256), floor=0, angulo=1.4)
def estufa(): # de hierro, con la puerta entreabierta y el fuego dentro. ,62 × ,95 × ,5
    S = Escultura(); K = 'hierro'; S.caja([0, .52, 0], [.28, .34, .22], .05, K, .01); S.caja([0, .88, 0], [.32, .025, .26], .012, K, .008); S.caja([0, .17, 0], [.31, .03, .25], .012, K, .008); S.par('tubo', [[.24, .18, .18], [.27, .09, .2], [.3, 0, .22]], [.035, .026, .034], K, .015); S.par('tubo', [[.24, .18, -.18], [.27, .09, -.2], [.3, 0, -.22]], [.035, .026, .034], K, .015)
    S.caja([0, .5, .22], [.17, .15, .03], .03, 'boca', .006, cut=True); S.caja([0, .47, .185], [.15, .11, .02], .02, 'brasa', .006); [S.tubo([[x, .36, .225], [x, .64, .225]], .012, K, .004) for x in (-.1, -.033, .033, .1)]
    S.tubo([[-.19, .33, .225], [-.19, .67, .225], [.19, .67, .225], [.19, .33, .225], [-.19, .33, .225]], .02, K, .006, n=40); S.tubo([[.2, .52, .23], [.25, .52, .27], [.25, .46, .27]], .012, K, .005); [S.tubo([[-.27, y, .2], [-.285, y, 0], [-.27, y, -.2]], .012, K, .005) for y in (.35, .5, .65)]; [S.tubo([[.27, y, .2], [.285, y, 0], [.27, y, -.2]], .012, K, .005) for y in (.35, .5, .65)]
    S.torno([0, 0, -.06], [[.085, .89], [.09, .93], [.07, .95]], K, .006); return piel(S, {K: (.006, (30, 30, 30))})
