# Vecinos, coches y trastos de Villa Cobaya. Todo inventado, con aire de los años 50. Medidas en metros; y: arriba, z: hacia delante.
import numpy as np
from esculpir import Escultura, fbm, rot, TAU, A
from registro import pieza
from varios import piel
sin, cos, pi = np.sin, np.cos, np.pi

# ---------- maniquíes: cabeza lisa de escaparate, sin ojos ----------
def cabeza(S, c, dama):
    x, y, z = c; K = 'cera'; S.bola([x, y, z], [.082, .115, .096], K, .02); S.bola([x, y - .07, z + .025], [.056, .06, .066], K, .03); S.tubo([[x, y + .02, z + .09], [x, y - .022, z + .112]], [.011, .016], K, .012); S.tubo([[x - .022, y - .06, z + .089], [x + .022, y - .06, z + .089]], .007, 'piloto' if dama else K, .006)
    S.par('bola', [.034 + x, y + .012, z + .088], [.02, .012, .014], K, .012, cut=True); S.torno([x, 0, z - .01], [[.05, y - .24], [.045, y - .16], [.05, y - .08]], K, .02)
    if dama:
        S.bola([x, y + .045, z - .022], [.102, .1, .1], 'pelo', .01); S.bola([x, y - .04, z + .115], [.074, .085, .06], 'pelo', .02, cut=True); S.par('bola', [x + .086, y - .045, z - .02], [.036, .05, .05], 'pelo', .02); S.tubo([[x - .07, y + .1, z + .055], [x, y + .125, z + .06], [x + .07, y + .1, z + .055]], .028, 'pelo', .015)
    else:
        S.bola([x, y + .05, z - .016], [.09, .084, .096], 'pelo', .008); S.bola([x, y - .02, z + .1], [.09, .09, .055], 'pelo', .01, cut=True)
def mano(S, p, d): S.bola(p, [.032, .05, .026], 'cera', .015); S.tubo([p, (A(p, float) + A(d, float) * .09).tolist()], [.024, .014], 'cera', .012)
@pieza(paso=.0115, tris=1150, tex=(256, 256), floor=0, angulo=1.4, foco=(1.62, 1.95, .4))
def maniqui_a(): # señor de traje, saludando. 1,78 de alto
    S = Escultura(); K = 'traje'; S.torno([0, 0, 0], [[.23, 0], [.235, .015], [.05, .03]], 'metal', .004)
    for g in (1, -1): S.tubo([[.085 * g, .95, 0], [.1 * g, .52, .012], [.105 * g, .11, -.01]], [.098, .078, .07], K, .02); S.bola([.108 * g, .062, .055], [.05, .045, .125], 'cuero', .012)
    S.torno([0, 0, 0], [[.165, .84], [.175, .95], [.165, 1.1], [.19, 1.3], [.18, 1.42], [.07, 1.5]], K, .02, sz=.66); S.op(lambda P: np.maximum(np.abs(P[:, 0]) - .062 * np.clip((P[:, 1] - 1.12) / .3, 0, 1), np.maximum(1.12 - P[:, 1], P[:, 1] - 1.49)), [-.07, 1.1, .06], [.07, 1.5, .16], 'lino', .004); S.tubo([[0, 1.45, .085], [0, 1.36, .132], [0, 1.16, .125]], [.014, .02, .024], 'piloto', .004)
    S.tubo([[.18, 1.4, 0], [.33, 1.34, .03], [.38, 1.55, .1]], [.062, .056, .042], K, .02); mano(S, [.39, 1.64, .12], [.05, 1, .1]); S.tubo([[-.18, 1.4, 0], [-.26, 1.14, -.01], [-.25, .9, .07]], [.062, .055, .042], K, .02); mano(S, [-.25, .82, .09], [0, -1, .2]); cabeza(S, [0, 1.655, .01], 0); return piel(S, {K: (.006, (9, 14, 9))})
@pieza(paso=.0115, tris=1150, tex=(256, 256), floor=0, angulo=1.4, foco=(1.55, 1.9, .4))
def maniqui_b(): # señora con vestido de vuelo y una bandeja
    S = Escultura(); K = 'vestido'; S.torno([0, 0, 0], [[.22, 0], [.225, .015], [.05, .03]], 'metal', .004)
    for g in (1, -1): S.tubo([[.07 * g, .7, 0], [.075 * g, .34, .0], [.07 * g, .09, -.02]], [.06, .052, .032], 'cera', .02); S.bola([.072 * g, .05, .045], [.036, .034, .095], 'piloto', .012)
    S.torno([0, 0, 0], [[.36, .52], [.34, .6], [.24, .84], [.118, 1.02], [.12, 1.08], [.158, 1.24], [.15, 1.36], [.07, 1.42]], K, .012, sz=.8, onda=lambda a, y: 1 + .07 * sin(a * 9) * np.clip((1.0 - y) * 2, 0, 1)); S.par('bola', [.07, 1.25, .085], [.07, .065, .06], K, .03); S.torno([0, 0, 0], [[.125, 1.03], [.128, 1.07]], 'lino', .006, sz=.82)
    for g in (1, -1): S.tubo([[.15 * g, 1.34, 0], [.235 * g, 1.12, .03], [.15 * g, 1.06, .27]], [.05, .04, .03], 'cera', .015); S.bola([.155 * g, 1.34, 0], [.066, .06, .066], K, .02); mano(S, [.145 * g, 1.05, .31], [-.2 * g, 0, 1])
    S.caja([0, 1.085, .38], [.19, .01, .12], .008, 'metal', .004); S.torno([.06, 0, .38], [[.05, 1.095], [.058, 1.16], [.05, 1.165]], 'nata', .004); S.bola([-.07, 1.12, .38], [.06, .04, .05], 'madera', .008); cabeza(S, [0, 1.585, .01], 1); return piel(S, {K: (.008, (12, 6, 12))})
@pieza(paso=.0115, tris=1050, tex=(256, 256), floor=0, angulo=1.4, foco=(1.05, 1.45, .4))
def maniqui_c(): # sentado: el asiento a ,45
    S = Escultura(); K = 'oliva'
    for g in (1, -1): S.tubo([[.09 * g, .54, -.02], [.1 * g, .56, .38], [.1 * g, .5, .43]], [.09, .078, .07], 'traje', .02); S.tubo([[.1 * g, .52, .42], [.105 * g, .11, .4]], [.07, .055], 'traje', .02); S.bola([.105 * g, .055, .46], [.046, .042, .12], 'cuero', .012); S.tubo([[.18 * g, .98, -.03], [.27 * g, .74, .04], [.16 * g, .67, .26]], [.06, .053, .04], K, .02); mano(S, [.14 * g, .67, .33], [-.1 * g, 0, 1])
    S.torno([0, 0, -.03], [[.15, .45], [.17, .56], [.16, .72], [.185, .9], [.175, 1.0], [.07, 1.08]], K, .02, sz=.68); S.torno([0, 0, -.02], [[.07, 1.05], [.066, 1.1]], 'lino', .006); cabeza(S, [0, 1.235, -.01], 0); return piel(S, {K: (.007, (12, 12, 12))})

# ---------- coches: morro redondo, techo de otro color y colas de pez ----------
def rueda(S, x, y, z, r, flaca=0): S.torno([x, y, z], [[r * .9, -.1], [r, -.07], [r, .07], [r * .9, .1]], 'goma', .01, eje='x'); g = np.sign(x); S.torno([x, y, z], [[r * .6, min(.07 * g, .115 * g)], [r * .5, max(.07 * g, .115 * g)]], 'metal' if not flaca else 'chamusca', .006, eje='x'); S.bola([x + .11 * g, y, z], [.035, r * .26, r * .26], 'metal' if not flaca else 'chamusca', .01)
def berlina(K, L, quemado=0):
    S = Escultura(); M, F, V = ('chamusca', 'chamusca', 'sombra') if quemado else ('metal', 'faro', 'visor'); W = .9
    def casco(P): # panza abombada, capó y maletero más bajos que la cintura
        z = P[:, 2]; t = .93 - .09 * np.clip((z - 1.1) / 1.3, 0, 1) ** 1.6 - .06 * np.clip((-z - 1.35) / 1.1, 0, 1); w = W - .07 * np.clip(np.abs(z) - 1.7, 0, 1) ** 1.2 - .05 * np.clip((P[:, 1] - .7) * 3, 0, 1); q = np.stack([np.abs(P[:, 0]) - w + .13, np.abs(P[:, 1] - (t + .3) / 2) - (t - .3) / 2 + .13, np.abs(z) - 2.36 + .13], 1); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .13
    S.op(casco, [-1, .2, -2.5], [1, 1.1, 2.5], K, .01)
    def cabina(P, e=0.): # techo curvo y lunas inclinadas
        y = P[:, 1]; h = np.clip((y - .85) / .6, 0, 1); q = np.stack([np.abs(P[:, 0]) - (.79 - .14 * h) + .12 + e, np.abs(y - 1.13) - .36 + .12 + e, np.maximum(P[:, 2] - (.98 - .52 * h), -P[:, 2] - (1.32 - .42 * h)) + .12 + e], 1); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .12
    S.op(lambda P: np.maximum(cabina(P), 1.36 - P[:, 1]), [-.9, 1.3, -1.5], [.9, 1.55, 1.1], L, .01); S.op(lambda P: np.maximum(cabina(P, .025), P[:, 1] - 1.4), [-.9, .8, -1.5], [.9, 1.45, 1.1], V, .004)
    for a, b in (([.76, .92, .93], [.6, 1.4, .46]), ([.76, .92, -1.2], [.6, 1.4, -.86]), ([.79, .92, -.2], [.665, 1.4, -.2])): S.par('tubo', [a, b], [.036, .03], L, .012)
    S.par('caja', [.8, .92, -1.72], [.045, .1, .62], .04, K, .05); S.par('tubo', [[.81, .92, -1.2], [.815, 1.05, -1.85], [.81, 1.13, -2.36]], [.03, .05, .05], K, .05); S.par('bola', [.81, 1.02, -2.4], [.05, .075, .05], 'piloto' if not quemado else V, .01)
    S.par('tubo', [[.905, .66, -2.1], [.925, .7, 0], [.9, .66, 2.05]], .013, M, .006); S.par('bola', [.6, .72, 2.32], [.115, .115, .08], M, .012); S.par('bola', [.6, .72, 2.36], [.09, .09, .07], F, .004)
    for i in range(3): S.tubo([[-.42, .55 + i * .075, 2.365], [0, .55 + i * .075, 2.385], [.42, .55 + i * .075, 2.365]], .017, M, .006)
    for z, g in ((2.4, 1), (-2.4, -1)): S.tubo([[-.86, .42, z - .24 * g], [-.7, .41, z], [0, .41, z + .06 * g], [.7, .41, z], [.86, .42, z - .24 * g]], .062, M, .012); S.par('bola', [.36, .46, z + .06 * g], [.045, .1, .045], M, .015)
    S.bola([0, .94, 1.92], [.03, .04, .13], M, .02); S.par('tubo', [[.9, .82, -.45], [.925, .82, -.3]], .014, M, .004)
    for z in (1.42, -1.42): S.torno([0, .34, z], [[.43, -1.1], [.43, 1.1]], 'sombra', .02, cut=True, eje='x'); [rueda(S, .8 * g, .33 if not quemado else .27, z, .335 if not quemado else .27, quemado) for g in (1, -1)]
    S.caja([0, .4, 0], [.7, .14, 2.0], .05, 'sombra', .01)
    if quemado: S.bola([.4, 1.62, .1], [.5, .22, .5], V, .1, cut=True); S.bola([-.5, .98, 1.8], [.4, .12, .4], V, .1, cut=True); return piel(S, {'chamusca': (.022, (7, 7, 7))})
    return S
@pieza(paso=.026, tris=1700, tex=(512, 256), floor=0, angulo=1.35)
def berlina_a(): return berlina('menta', 'nata')
@pieza(paso=.026, tris=1700, tex=(512, 256), floor=0, angulo=1.35)
def berlina_b(): return berlina('coral', 'nata')
@pieza(paso=.026, tris=1300, tex=(512, 256), floor=0, angulo=1.35)
def berlina_q(): return berlina('chamusca', 'chamusca', 1)
@pieza(paso=.028, tris=1500, tex=(512, 256), floor=0, angulo=1.35)
def unidad(): # unidad móvil de la tele: furgón redondo con barandilla en el techo. 5,4 de largo
    S = Escultura(); K, L, M = 'nata', 'azul', 'metal'; S.caja([0, 1.38, -.6], [1.0, 1.07, 2.08], .24, K, .01); S.caja([0, .84, 1.85], [.96, .5, .82], .24, L, .06); S.caja([0, .68, -.6], [1.02, .3, 2.1], .14, L, .008); S.caja([0, 1.86, 1.42], [.84, .3, .12], .06, 'visor', .01, giro=rot('x', -.12)); S.par('caja', [.98, 1.82, .95], [.05, .27, .34], .05, 'visor', .008)
    S.par('caja', [1.0, 1.85, -1.1], [.035, .34, .95], .05, 'sombra', .01); S.par('bola', [.62, .98, 2.6], [.12, .12, .09], M, .012); S.par('bola', [.62, .98, 2.65], [.095, .095, .06], 'faro', .004); S.tubo([[-.92, .42, 2.45], [-.7, .4, 2.7], [.7, .4, 2.7], [.92, .42, 2.45]], .07, M, .012); S.tubo([[-.95, .42, -2.7], [.95, .42, -2.7]], .07, M, .012)
    for i in range(4): S.tubo([[-.36, .66 + i * .09, 2.67], [.36, .66 + i * .09, 2.67]], .02, M, .006)
    for z in (-2.55, -1.2, .1): S.par('tubo', [[.86, 2.42, z], [.86, 2.6, z]], .02, M, .006)
    S.par('tubo', [[.86, 2.6, -2.55], [.86, 2.6, .1]], .02, M, .006); S.tubo([[-.86, 2.6, -2.55], [.86, 2.6, -2.55]], .02, M, .006); S.par('bola', [.85, 1.0, -2.68], [.07, .12, .04], 'piloto', .006); S.tubo([[0, .6, -2.69], [0, 2.3, -2.69]], .012, 'sombra', .01, cut=True)
    for z in (1.7, -1.75): S.torno([0, .4, z], [[.49, -1.2], [.49, 1.2]], 'sombra', .02, cut=True, eje='x'); [rueda(S, .88 * g, .39, z, .39) for g in (1, -1)]
    S.caja([0, .5, 0], [.76, .16, 2.3], .05, 'sombra', .01); return S

# ---------- trastos ----------
@pieza(paso=.0125, tris=760, tex=(256, 256), floor=0, angulo=1.4)
def surtidor(): # de gasolina: cuerpo redondo, esfera y globo de luz apagado. 2 de alto
    S = Escultura(); S.caja([0, .07, 0], [.3, .07, .24], .02, 'metal', .006); S.caja([0, .72, 0], [.27, .62, .2], .09, 'coral', .008); S.caja([0, 1.44, 0], [.23, .16, .17], .1, 'nata', .03)
    for g in (1, -1): S.op((lambda g: lambda P: np.maximum(np.hypot(P[:, 0], P[:, 1] - 1.2) - .155, np.abs(P[:, 2] - .2 * g) - .025))(g), [-.2, 1., .17 * g - .06], [.2, 1.4, .17 * g + .06], 'faro', .006); S.tubo([[cos(t) * .16, 1.2 + sin(t) * .16, .21 * g] for t in np.linspace(0, TAU, 15)], .016, 'metal', .005, n=26); S.tubo([[0, 1.2, .23 * g], [.08, 1.28, .23 * g]], .009, 'cuero', .003); S.caja([0, .62, .2 * g], [.18, .22, .012], .02, 'nata', .006)
    S.torno([0, 0, 0], [[.05, 1.58], [.06, 1.64]], 'metal', .01); S.bola([0, 1.8, 0], [.18, .18, .09], 'faro', .01); S.tubo([[.27, 1.1, .05], [.4, .95, .08], [.42, .45, .1], [.36, .34, .1], [.33, .5, .06], [.31, .85, .02]], .022, 'goma', .006, n=26); S.tubo([[.31, .84, .02], [.32, 1.0, .02], [.36, 1.06, .08]], [.025, .03, .016], 'metal', .008); return S
@pieza(paso=.0125, tris=520, tex=(256, 256), floor=0, angulo=1.4)
def nevera(): # de esquinas redondas y tirador cromado
    S = Escultura(); S.caja([0, .9, 0], [.36, .84, .31], .13, 'menta', .01); S.caja([0, .05, 0], [.31, .05, .27], .02, 'sombra', .005); S.tubo([[-.4, 1.32, .27], [.4, 1.32, .27]], .012, 'sombra', .02, cut=True); S.tubo([[-.27, .72, .32], [-.27, .74, .37], [-.27, 1.14, .37], [-.27, 1.16, .32]], .02, 'metal', .006); S.tubo([[-.27, 1.42, .32], [-.27, 1.43, .36], [-.27, 1.56, .36], [-.27, 1.57, .32]], .016, 'metal', .006); S.caja([.12, 1.55, .315], [.09, .022, .012], .008, 'metal', .004); return S
@pieza(paso=.0095, tris=620, tex=(256, 256), floor=0, angulo=1.4)
def televisor(): # con patas y antena de cuernos
    S = Escultura(); S.caja([0, .66, -.03], [.4, .28, .23], .04, 'madera', .008); S.caja([-.07, .68, .2], [.27, .2, .035], .09, 'nata', .01); S.bola([-.07, .68, .175], [.235, .17, .075], 'visor', .006)
    for y in (.8, .7): S.torno([.29, y, .2], [[.034, 0], [.03, .035]], 'metal', .004, eje='z')
    for i in range(5): S.tubo([[.24, .6 - i * .028, .205], [.35, .6 - i * .028, .205]], .006, 'sombra', .004, cut=True)
    S.par('tubo', [[.32, .4, .12], [.37, .0, .17]], [.024, .014], 'madera', .008); S.par('tubo', [[.32, .4, -.17], [.37, .0, -.22]], [.024, .014], 'madera', .008); S.bola([0, .95, -.05], [.07, .03, .05], 'cuero', .008); S.par('tubo', [[.02, .96, -.05], [.27, 1.34, -.09]], .0065, 'metal', .003); return piel(S, {'madera': (.006, (4, 30, 30))})
@pieza(paso=.0125, tris=700, tex=(256, 256), floor=0, angulo=1.4)
def camara(): # cámara de cine en trípode, con sus dos carretes
    S = Escultura(); S.caja([0, 1.42, 0], [.1, .13, .24], .03, 'oliva', .006); S.torno([0, 1.43, 0], [[.055, .22], [.07, .34], [.085, .42]], 'metal', .006, eje='z'); S.torno([0, 1.43, 0], [[.07, .4], [.07, .5]], 'sombra', .004, cut=True, eje='z')
    for z in (-.13, .13): S.torno([0, 1.68, z], [[.15, -.03], [.155, 0], [.15, .03]], 'metal', .008, eje='x'); [S.torno([0, 1.68 + cos(a) * .085, z + sin(a) * .085], [[.028, -.06], [.028, .06]], 'sombra', .004, cut=True, eje='x') for a in (0, 2.09, 4.19)]
    S.torno([0, 0, 0], [[.06, 1.2], [.09, 1.25], [.05, 1.32]], 'metal', .01)
    for i in range(3): a = i * TAU / 3 + pi / 2; S.tubo([[cos(a) * .04, 1.24, sin(a) * .04], [cos(a) * .48, .01, sin(a) * .48]], [.03, .02], 'madera', .008)
    return S
