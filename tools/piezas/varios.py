# Figuras y muebles de los demás mapas. Medidas en metros; y: arriba, z: hacia delante.
import numpy as np
from esculpir import Escultura, Aparte, fbm, noise, rot, TAU, A
from registro import pieza
from santuario import cara
sin, cos, pi = np.sin, np.cos, np.pi
def piel(S, reglas): # {material: (hondura, frecuencias por eje)}: grano propio de cada material
    ix = {S.mats.index(k): v for k, v in reglas.items() if k in S.mats}
    def skin(P, m):
        v = np.zeros(len(P))
        for i, (h, f) in ix.items(): q = m == i; v[q] = (fbm(P[q] * A(f, float), 1, 3 + i, 3) - .5) * h
        return v
    S.skin = skin; return S

@pieza(paso=.011, tris=1700, tex=(512, 256), floor=0, angulo=1.5, foco=(.86, 1.3, .3))
def leon(): # guardián de templo, sentado, con una bola bajo la zarpa
    S = Escultura(); K = 'piedra'; par = S.par
    S.bola([0, .4, -.26], [.27, .36, .33], K, .05); S.bola([0, .7, .08], [.26, .38, .25], K, .12); par('bola', [.25, .27, -.12], [.13, .27, .27], K, .04); par('bola', [.3, .06, .16], [.09, .065, .17], K, .03)
    for i in range(3): S.par('bola', [.24 + i * .055, .05, .32], [.032, .045, .05], K, .012)
    S.tubo([[.2, .84, .16], [.23, .5, .33], [.23, .16, .38], [.23, .07, .42]], [.12, .095, .085, .1], K, .04); S.tubo([[-.2, .84, .16], [-.24, .58, .36], [-.24, .36, .44]], [.12, .095, .085], K, .04)
    for g, y in ((1, .06), (-1, .33)):
        S.bola([.235 * g, y + .02, .48], [.105, .065, .12], K, .03)
        for i in range(4): S.bola([(.165 + i * .046) * g, y - .005 - (.03 if g < 0 else 0), .57 - abs(i - 1.5) * .012], [.028, .042, .045], K, .01)
    S.bola([-.24, .15, .47], .155, K, .006)
    for a in (0, pi / 3, 2 * pi / 3): S.op((lambda a: lambda P: np.hypot(np.linalg.norm(P - A([-.24, .15, .47]), axis=1) - .155, (P[:, 0] + .24) * cos(a) + (P[:, 1] - .15) * sin(a)) - .011)(a), [-.41, -.02, .3], [-.07, .32, .64], K, .006, True)
    S.bola([0, 1.13, .2], [.235, .225, .22], K, .06); S.bola([0, 1.06, .4], [.165, .1, .13], K, .04); S.bola([0, .925, .36], [.135, .055, .14], K, .03); S.bola([0, .985, .47], [.12, .042, .13], 'boca', .012, cut=True) # hocico con la boca abierta
    S.bola([0, 1.14, .505], [.078, .05, .045], K, .015); par('bola', [.034, 1.125, .54], [.016, .013, .02], K, .006, cut=True); par('tubo', [[.02, 1.1, .5], [.1, 1.085, .47], [.155, 1.03, .4], [.13, .97, .4]], [.026, .032, .03, .02], K, .015)
    for i in range(6): x = -.075 + i * .03; S.bola([x, 1.0, .505 - x * x * 5], [.013, .024 + (.018 if i in (0, 5) else 0), .013], 'dientes', .004)
    par('bola', [.1, 1.19, .37], [.05, .045, .045], K, .012, cut=True); par('bola', [.1, 1.185, .365], .043, K, .003); par('bola', [.103, 1.183, .403], .014, K, .004, cut=True); par('tubo', [[.02, 1.21, .43], [.09, 1.265, .42], [.17, 1.24, .35], [.19, 1.18, .3]], [.026, .034, .03, .014], K, .012); par('tubo', [[.2, 1.24, .16], [.27, 1.3, .12], [.27, 1.2, .1]], [.05, .045, .02], K, .02)
    for f, n, r in ((.5, 6, .062), (.95, 9, .068), (1.45, 11, .07), (1.95, 11, .066), (2.4, 9, .055)): # melena de rizos
        for i in range(n):
            a = (i + .5 * (n % 2)) / n * TAU; d = A([sin(f) * cos(a), sin(f) * sin(a), -cos(f)]); c = A([0, 1.13, .16]) + d * A([.25, .24, .23])
            if c[2] > .24 and c[1] < 1.33: continue
            S.bola(c, r, K, .008); u = np.cross(d, [0, 1, .01]); u /= np.linalg.norm(u); w = np.cross(d, u); S.tubo([c + d * r * 1.0 + (u * cos(t) + w * sin(t)) * r * (.2 + t * .085) for t in np.linspace(0, 6.5, 8)], .008, K, .006, cut=True, n=12)
    S.tubo([[.22, .86, .1], [.15, .8, .32], [0, .765, .385], [-.15, .8, .32], [-.22, .86, .1]], .026, K, .01, ring=(.045, .15)); S.bola([0, .7, .4], [.055, .062, .05], K, .01); S.caja([0, .665, .43], [.03, .006, .05], .003, K, .003, cut=True)
    S.tubo([[0, .32, -.56], [0, .62, -.62], [0, .92, -.52], [0, 1.06, -.36]], [.06, .085, .08, .04], K, .03); [S.bola([.085 * g, .5 + i * .14, -.58 + i * .035], .062, K, .01) for i in range(4) for g in (1, -1)]
    return piel(S, {K: (.014, (9, 9, 9))})

@pieza(paso=.0125, tris=900, tex=(256, 256), floor=0, angulo=1.5)
def muneco(): # para entrenar: un poste con cuerpo de paja atada, saco por cabeza y brazos de escoba
    S = Escultura(); paja = lambda a, y: 1 + .035 * np.abs(sin(a * 13 + y * 3)) + .015 * sin(a * 31 + y * 20)
    S.caja([0, .04, 0], [.3, .04, .055], .012, 'madera', .004); S.caja([0, .05, 0], [.055, .04, .3], .012, 'madera', .004); S.torno([0, 0, 0], [[.055, 0], [.055, 1.45]], 'madera', .01); S.par('tubo', [[.05, .34, 0], [.24, .07, 0]], .024, 'madera', .006)
    S.torno([0, 0, 0], [[.2, .46], [.235, .5], [.2, .62], [.17, .74], [.2, .9], [.235, 1.06], [.23, 1.2], [.14, 1.31], [.08, 1.35]], 'paja', .01, onda=paja, sz=.82)
    for i in range(22): a = i / 22 * TAU; r = .2 + .03 * sin(i * 5); S.tubo([[cos(a) * .19, .55, sin(a) * .15], [cos(a) * r * 1.06, .42 - .04 * sin(i * 3.1), sin(a) * r * .86]], [.026, .008], 'paja', .012)
    S.tubo([[-.6, 1.12, .02], [-.3, 1.13, 0], [0, 1.12, 0], [.3, 1.14, 0], [.62, 1.17, .02]], [.062, .056, .07, .056, .062], 'paja', .015)
    for g in (1, -1):
        for i in range(7): a = i / 7 * TAU; S.tubo([[.58 * g, 1.145 + cos(a) * .035, sin(a) * .035], [.72 * g, 1.14 + cos(a) * .085, .02 + sin(a) * .085]], [.02, .006], 'paja', .01)
        for x in (.3, .52): S.tubo([[x * g, 1.14 + cos(t) * .064, sin(t) * .064] for t in np.linspace(0, TAU, 9)], .013, 'cuerda', .004, ring=(.03, .2), n=14)
    for y, r in ((.6, .195), (.75, .165), (.77, .17), (1.0, .222), (1.215, .215)): S.tubo([[cos(t) * r * 1.06, y + .015 * sin(t * 2), sin(t) * r * .9] for t in np.linspace(0, TAU, 13)], .015, 'cuerda', .004, ring=(.034, .2), n=22)
    S.par('tubo', [[.2, 1.24, .08], [.06, 1.06, .2], [-.12, .8, .15]], .014, 'cuerda', .004, ring=(.034, .2)); S.bola([0, 1.525, .0], [.128, .155, .13], 'saco', .02, tras=lambda d, P: d - .006 * np.abs(sin(np.arctan2(P[:, 2], P[:, 0]) * 6 + P[:, 1] * 8)) * np.clip((1.52 - P[:, 1]) * 9, 0, 1)); S.torno([0, 0, 0], [[.09, 1.33], [.115, 1.36], [.085, 1.39]], 'saco', .01, onda=lambda a, y: 1 + .1 * sin(a * 9)); S.tubo([[cos(t) * .088, 1.385, sin(t) * .088] for t in np.linspace(0, TAU, 9)], .014, 'cuerda', .004, ring=(.03, .2), n=14)
    S.tubo([[0, 1.67, 0], [.02, 1.74, .01]], [.05, .03], 'saco', .02)
    for g in (1, -1): [S.tubo([[.05 * g - .024, 1.555 - .024 * k, .128], [.05 * g, 1.555, .137], [.05 * g + .024, 1.555 + .024 * k, .128]], .007, 'boca', .002) for k in (1, -1)]
    S.tubo([[-.055, 1.465, .118], [0, 1.45, .127], [.06, 1.475, .117]], .006, 'boca', .002); [S.tubo([[x, 1.445, .122], [x + .004, 1.478, .124]], .005, 'boca', .002) for x in (-.03, .0, .032)]
    return piel(S, {'paja': (.03, (34, 5, 34)), 'saco': (.008, (40, 40, 40)), 'madera': (.01, (30, 4, 30))})

@pieza(paso=.0085, tris=1300, tex=(256, 256), floor=0, angulo=1.5, foco=(.62, 1.5, .2))
def monje(): # el del altar: en flor de loto, con la nariz y la media sonrisa de la casa
    S = Escultura(); K = 'bronce'; par = S.par
    S.torno([0, 0, 0], [[.36, 0], [.38, .03], [.34, .07], [.31, .1], [.34, .17], [.36, .19]], K, .008, sz=.84)
    for k, (y, r) in enumerate(((.11, .345), (.075, .37))):
        for i in range(16): a = (i + k * .5) / 16 * TAU; S.bola([cos(a) * r, y, sin(a) * r * .84], [.055, .06, .03], K, .006, giro=rot('y', pi / 2 - a))
    S.bola([0, .27, 0], [.27, .11, .2], K, .03); par('tubo', [[.1, .29, .02], [.29, .27, .08], [.2, .235, .22], [.0, .225, .25]], [.085, .08, .06, .045], K, .03); par('bola', [.1, .285, .235], [.075, .028, .04], K, .01)
    S.bola([0, .46, -.02], [.155, .21, .12], K, .05); S.bola([0, .56, -.02], [.185, .11, .115], K, .04); par('tubo', [[.17, .59, -.01], [.225, .46, .03], [.17, .34, .12], [.04, .305, .2]], [.062, .052, .042, .03], K, .02); par('bola', [.03, .31, .215], [.055, .022, .035], K, .008)
    for i in range(7): S.tubo([[.16 - i * .012, .6 - i * .012, .06], [.05 - i * .03, .5 - i * .035, .115 + .003 * i], [-.1 - i * .012, .42 - i * .022, .09]], .0085, K, .006)
    for i in range(6): par('tubo', [[.24 - i * .02, .56 - i * .05, .04 + i * .012], [.255 - i * .02, .44 - i * .02, .04 + i * .03], [.24 - i * .02, .36 - i * .01, .06 + i * .03]], .007, K, .006)
    S.tubo([[0, .6, -.01], [0, .7, 0]], .055, K, .03); cara(Aparte(S, [0, 2.335, .02], [0, .69, .0], .56)); S.bola([0, .885, -.005], [.05, .045, .05], K, .012)
    for f in (.35, .8, 1.25): [S.bola([sin(f) * cos(a) * .088, .823 + cos(f) * .072, sin(f) * sin(a) * .1 - .002], .0145, K, .004) for a in np.arange(0, TAU, .32 / sin(f)) if sin(a) < .55 or f < .8]
    S.op(lambda P: np.maximum(np.abs(np.hypot(P[:, 0], P[:, 1] - .78) - .2) - .012, np.abs(P[:, 2] + .1) - .008), [-.22, .56, -.11], [.22, 1., -.09], K, .004)
    for i in range(18): a = i / 18 * TAU; S.tubo([[cos(a) * .2, .78 + sin(a) * .2, -.1], [cos(a) * .25, .78 + sin(a) * .25, -.1]], [.014, .003], K, .006)
    i = [S.mats.index(k) for k in ('cara', 'ojo', 'pupila', 'boca')]; j = S.mats.index(K); S.ops = [(*o[:3], j if o[3] in i[:3] else o[3], *o[4:]) for o in S.ops]; return piel(S, {K: (.005, (18, 18, 18))})

@pieza(paso=.0125, tris=900, tex=(256, 256), angulo=1.5)
def traje(): # traje de protección colgado de su percha: vacío, con las mangas caídas. De 0 (botas) a 1,86 (gancho)
    S = Escultura(); K = 'plastico'; par = S.par
    S.torno([0, 0, 0], [[.14, .8], [.17, .95], [.165, 1.1], [.18, 1.3], [.19, 1.42], [.1, 1.5]], K, .03, sx=1.28, sz=.62, onda=lambda a, y: 1 + .05 * sin(a * 6 + y * 6)); par('bola', [.15, 1.41, 0], [.1, .08, .09], K, .05)
    par('tubo', [[.09, .88, 0], [.115, .55, .01], [.105, .26, .0], [.11, .16, .01]], [.12, .1, .082, .086], K, .03, flat=([0, 0, 1], .82)); par('tubo', [[.21, 1.4, 0], [.28, 1.16, .03], [.295, .92, .05], [.29, .8, .05]], [.085, .078, .066, .07], K, .035, flat=([0, 0, 1], .85))
    par('tubo', [[.29, .82, .05], [.29, .72, .055]], [.05, .046], 'goma', .01); par('bola', [.292, .675, .06], [.05, .06, .032], 'goma', .015); [par('tubo', [[.262 + i * .02, .65, .065], [.258 + i * .022, .575 + abs(i - 1.3) * .012, .07]], [.013, .01], 'goma', .006) for i in range(4)]; par('tubo', [[.25, .7, .07], [.225, .64, .085]], [.014, .01], 'goma', .008)
    par('tubo', [[.11, .22, .01], [.11, .07, .0]], [.078, .07], 'goma', .012); par('bola', [.115, .055, .07], [.062, .055, .13], 'goma', .02)
    S.bola([0, 1.6, .0], [.145, .165, .13], K, .04); S.caja([0, 1.615, .12], [.098, .07, .03], .03, 'goma', .012); S.caja([0, 1.615, .145], [.082, .054, .02], .016, 'visor', .003); S.torno([0, 1.5, .155], [[.034, -.02], [.034, .035], [.026, .05]], 'goma', .006, eje='z'); [S.tubo([[-.02, 1.49 + i * .011, .207], [.02, 1.49 + i * .011, .207]], .003, 'metal', .001) for i in range(3)]
    S.tubo([[0, 1.45, .12], [.004, 1.2, .118], [0, .92, .11]], .0085, 'goma', .003, ring=(.018, .3)); S.tubo([[cos(a) * .222, .99, sin(a) * .115] for a in np.linspace(0, TAU, 13)], .017, 'goma', .006, n=22); S.caja([0, .99, .122], [.03, .022, .008], .004, 'metal', .003); S.caja([.1, 1.29, .108], [.045, .035, .01], .006, 'goma', .004)
    for y, f, h in ((.42, .1, .09), (.66, .11, .1), (.33, .1, .08)): par('tubo', [[f - .07, y, h * .8], [f, y - .03, h + .005], [f + .08, y + .01, h * .6]], .01, K, .012)
    for y in (1.0, 1.12, 1.24): par('tubo', [[.22, y, .06], [.285, y - .025, .105], [.345, y + .01, .05]], .009, K, .012)
    S.tubo([[0, 1.72, -.03], [0, 1.8, -.03], [.03, 1.85, -.03], [.0, 1.885, -.03], [-.03, 1.86, -.03]], .008, 'metal', .003); return piel(S, {K: (.03, (7, 3, 7))})

def _cojin(S, c, h, mat, k=.01, giro=None): S.caja(c, h, min(h) * .75, mat, k, giro=giro); S.bola(c, [h[0] * .96, h[1] * 1.16, h[2] * .96], mat, .03, giro=giro)
@pieza(paso=.0165, tris=900, tex=(256, 256), floor=0, angulo=1.5)
def sofa(): # de tres plazas, 2,4 × 0,9, vencido y con manchas
    S = Escultura(); K = 'tela'; S.caja([0, .23, .0], [1.16, .13, .4], .05, K, .01); S.caja([0, .52, -.33], [1.12, .3, .1], .07, K, .02, giro=rot('x', -.12))
    for i in (-1, 0, 1): _cojin(S, [i * .645, .43 - (.03 if i == 0 else 0), .06], [.31, .075, .34], K); _cojin(S, [i * .645, .65, -.2], [.305, .2, .075], K, giro=rot('x', -.2 - .06 * i)); S.bola([i * .645, .66, -.115], .02, 'cuero', .02)
    S.bola([.1, .53, .1], [.3, .05, .2], K, .05, cut=True)
    for g in (1, -1): S.caja([1.1 * g, .4, .0], [.1, .2, .42], .06, K, .02); S.tubo([[1.1 * g, .62, -.38], [1.1 * g, .625, 0], [1.1 * g, .6, .4]], [.11, .115, .12], K, .02); S.op((lambda g: lambda P: np.hypot(np.hypot(P[:, 0] - 1.1 * g, P[:, 1] - .6) - .07, P[:, 2] - .51) - .008)(g), [1.1 * g - .09, .5, .48], [1.1 * g + .09, .7, .54], K, .006, True)
    for x in (-1.02, 1.02):
        for z in (-.32, .33): S.torno([x, 0, z], [[.025, 0], [.04, .06], [.045, .12]], 'madera', .004)
    return piel(S, {K: (.03, (6, 6, 6))})
@pieza(paso=.0125, tris=760, tex=(256, 256), floor=0, angulo=1.5)
def sillon(): # de cuero negro, con capitoné
    S = Escultura(); K = 'cuero'; S.caja([0, .24, .02], [.4, .12, .4], .05, K, .01); _cojin(S, [0, .41, .07], [.29, .08, .35], K); S.caja([0, .64, -.34], [.37, .32, .1], .08, K, .02, giro=rot('x', -.14)); S.bola([0, .7, -.27], [.3, .27, .09], K, .04)
    for g in (1, -1): S.caja([.38 * g, .4, .03], [.085, .19, .4], .06, K, .02); S.tubo([[.385 * g, .6, -.34], [.39 * g, .6, .05], [.385 * g, .57, .4]], [.095, .1, .1], K, .02)
    S.tubo([[-.34, .93, -.4], [0, .97, -.42], [.34, .93, -.4]], [.075, .085, .075], K, .03)
    for j in range(3):
        for i in range(4 - j % 2): x = (i - (3 - j % 2) / 2) * .15; S.bola([x, .56 + j * .14, -.17 - j * .022], .034, K, .035, cut=True); S.bola([x, .56 + j * .14, -.195 - j * .022], .013, K, .003)
    for x in (-.32, .32):
        for z in (-.3, .34): S.torno([x, 0, z], [[.02, 0], [.035, .06], [.04, .13]], 'madera', .004)
    return piel(S, {K: (.012, (12, 12, 12))})
@pieza(paso=.0085, tris=420, tex=(256, 128), angulo=1.5)
def silla(): # de sala de espera: tubo y plástico azul
    S = Escultura(); K = 'azul'; S.op(lambda P: np.maximum(np.maximum(np.abs(P[:, 1] - .45 - .5 * P[:, 0] ** 2 - .1 * np.clip(-P[:, 2] - .1, 0, 1)) - .014, np.abs(P[:, 0]) - .22), np.abs(P[:, 2] - .01) - .21), [-.23, .4, -.21], [.23, .5, .23], K, .012)
    S.op(lambda P: np.maximum(np.maximum(np.abs(P[:, 2] + .235 + (P[:, 1] - .6) * .22 - .6 * P[:, 0] ** 2) - .013, np.hypot(np.maximum(np.abs(P[:, 0]) - .15, 0), np.maximum(np.abs(P[:, 1] - .73) - .09, 0)) - .06), -np.hypot(np.maximum(np.abs(P[:, 0]) - .05, 0), P[:, 1] - .8) + .017), [-.22, .57, -.32], [.22, .89, -.18], K, .008)
    for g in (1, -1): S.tubo([[.2 * g, .005, .24], [.19 * g, .4, .17], [.18 * g, .44, .1], [.18 * g, .44, -.14], [.18 * g, .5, -.225], [.18 * g, .8, -.265]], .0135, 'metal', .003, n=16); S.tubo([[.18 * g, .43, -.1], [.21 * g, .005, -.28]], .0135, 'metal', .003); [S.torno([.2 * g, 0, z], [[.02, 0], [.02, .03]], 'goma', .002) for z in (.24, -.27)]
    S.tubo([[-.18, .43, .1], [.18, .43, .1]], .012, 'metal', .003); return piel(S, {K: (.004, (16, 16, 16))})
@pieza(paso=.0125, tris=620, tex=(256, 256), floor=0, angulo=1.5)
def silla_pelu(): # sillón de peluquería
    S = Escultura(); K = 'granate'; S.torno([0, 0, 0], [[.27, 0], [.28, .02], [.24, .05], [.07, .075], [.045, .1], [.045, .3], [.07, .34], [.07, .42]], 'metal', .01); _cojin(S, [0, .5, .02], [.25, .07, .25], K); S.caja([0, .78, -.25], [.23, .26, .045], .04, K, .015, giro=rot('x', -.13)); _cojin(S, [0, 1.08, -.31], [.13, .06, .045], K)
    for i in range(3): S.tubo([[-.2, .64 + i * .11, -.195 - i * .015], [.2, .64 + i * .11, -.195 - i * .015]], .012, K, .014, cut=True)
    for g in (1, -1): S.tubo([[.26 * g, .47, -.16], [.3 * g, .62, -.18], [.3 * g, .7, -.1], [.3 * g, .7, .2], [.28 * g, .62, .25]], .018, 'metal', .005); S.caja([.3 * g, .72, .04], [.04, .025, .16], .02, K, .006)
    S.tubo([[0, .33, .1], [0, .24, .3], [0, .17, .42]], .024, 'metal', .008); S.caja([0, .165, .43], [.17, .013, .07], .01, 'metal', .008); S.tubo([[.05, .28, 0], [.2, .27, .05]], .012, 'metal', .003); return piel(S, {K: (.006, (14, 14, 14))})

@pieza(paso=.009, tris=300, tex=(128, 128), floor=0, angulo=1.5)
def pie_lampara(): # lámpara de pie: la pantalla va aparte, porque brilla
    S = Escultura(); K = 'madera'; S.torno([0, 0, 0], [[.17, 0], [.175, .02], [.13, .05], [.05, .075], [.03, .12], [.024, .4], [.036, .43], [.036, .46], [.022, .5], [.02, 1.0], [.034, 1.03], [.02, 1.07], [.018, 1.4]], K, .004); S.tubo([[.02, 1.36, 0], [.05, 1.3, .02], [.05, 1.22, .02]], .003, 'metal', .001); return S
@pieza(paso=.0125, tris=170, tex=(128, 128), angulo=1.5)
def pantalla(): # de tela, plisada, con flecos. De 0 a 0,34
    S = Escultura(); S.torno([0, 0, 0], [[.235, 0], [.24, .02], [.2, .16], [.13, .34]], 'crema', .004, onda=lambda a, y: 1 + .012 * cos(a * 26)); S.torno([0, -.12, 0], [[.21, -.1], [.21, .17]], 'crema', .02, cut=True); S.tubo([[cos(a) * .238, .012, sin(a) * .238] for a in np.linspace(0, TAU, 17)], .013, 'cuerda', .003, ring=(.022, .25), n=30); return S

@pieza(paso=.02, tris=760, tex=(256, 256), angulo=1.5, foco=(2.15, 1.8, .3))
def bulto(): # lo que se asoma al fondo de los pasillos: muy alto, encorvado, y sonríe
    S = Escultura(); K = 'sombra'; par = S.par
    par('tubo', [[.1, 1.25, -.02], [.13, .72, .04], [.12, .1, -.02], [.13, .03, .1]], [.085, .055, .042, .04], K, .04); S.tubo([[0, 1.2, -.02], [0, 1.6, -.05], [0, 2.02, .02], [0, 2.2, .1]], [.12, .12, .15, .07], K, .06); par('tubo', [[.12, 2.04, .02], [.26, 1.98, .02], [.32, 1.45, -.02], [.3, .92, .1], [.29, .72, .13]], [.07, .055, .042, .034, .026], K, .04)
    for i in range(4): par('tubo', [[.275 + i * .013, .72, .12 + i * .012], [.26 + i * .022, .55, .15 + i * .014], [.265 + i * .02, .42, .13 + i * .016]], [.013, .011, .004], K, .008)
    for i in range(6): par('tubo', [[.02, 1.62 + i * .07, -.16], [.14, 1.63 + i * .07, -.06], [.1, 1.56 + i * .07, .1]], .012, K, .014)
    S.bola([0, 2.33, .13], [.125, .17, .14], K, .04); S.tubo([[0, 2.36, .25], [0, 2.3, .31], [.0, 2.25, .29]], [.018, .026, .022], K, .02); par('bola', [.05, 2.39, .245], [.02, .014, .014], 'ojo', .003); par('bola', [.05, 2.39, .256], .006, 'pupila', .001)
    S.tubo([[-.085, 2.235, .2], [-.03, 2.205, .243], [.035, 2.21, .243], [.095, 2.255, .19]], [.012, .022, .022, .012], 'boca', .006, cut=True); [S.bola([x, 2.212 + (x - .01) ** 2 * 4 + x * .1, .246 - x * x * 4.6], [.0085, .017, .008], 'dientes', .002) for x in np.linspace(-.07, .08, 9)]
    return piel(S, {K: (.02, (8, 3, 8))})
@pieza(paso=.013, tris=1000, tex=(256, 256), floor=0, angulo=1.5, foco=(1.35, 1.5, .2))
def sabana(): # alguien quieto debajo de una sábana: se le marcan la nariz, las cuencas y las manos
    S = Escultura(); K = 'lino'; par = S.par; pl = lambda a, y: 1 + np.clip(1.25 - y, 0, 1.2) * (.085 * sin(a * 7 + 1.6 * sin(y * 2.4)) + .05 * sin(a * 11 - y * 3 + 2) + .03 * sin(a * 17 + y * 4))
    S.torno([0, 0, 0], [[.44, 0], [.4, .05], [.33, .3], [.29, .65], [.255, 1.0], [.24, 1.22], [.17, 1.38], [.1, 1.46]], K, .03, onda=pl, sx=1.08, sz=.84); par('bola', [.17, 1.34, -.01], [.1, .085, .1], K, .07); S.bola([0, 1.62, .01], [.118, .165, .135], K, .07); S.tubo([[0, 1.66, .13], [0, 1.6, .165], [0, 1.565, .17]], [.012, .026, .02], K, .03); par('bola', [.048, 1.66, .148], [.034, .026, .03], K, .035, cut=True); S.tubo([[-.05, 1.505, .125], [0, 1.495, .145], [.055, 1.52, .12]], [.006, .012, .006], K, .02, cut=True)
    par('tubo', [[.24, 1.28, .02], [.29, 1.04, .05], [.23, .86, .19], [.1, .84, .27]], [.06, .058, .05, .035], K, .07); [par('tubo', [[.12 - i * .024, .86 + i * .012, .265], [.09 - i * .024, .8 + i * .008, .29]], .012, K, .012) for i in range(4)]
    for i in range(9): a = i * .72 + .3; r = .3 + .03 * sin(i * 3); S.tubo([[cos(a) * .16, 1.36, sin(a) * .12], [cos(a + .1) * .26, 1.0, sin(a + .1) * .21], [cos(a + .14) * r, .5, sin(a + .14) * r * .84], [cos(a + .2) * .47, .03, sin(a + .2) * .4]], [.008, .017, .028, .04], K, .035)
    for i in range(6): y = 1.3 - i * .06; S.tubo([[-.12, y + .06, .13], [-.02 + .02 * sin(i * 2), y - .02, .2], [.13, y + .05, .13]], .009, K, .016)
    for i in range(5): a = i * 1.3 + .9; S.bola([cos(a) * .49, .012, sin(a) * .42], [.1, .022, .075], K, .03, giro=rot('y', -a))
    return piel(S, {K: (.006, (14, 14, 14))})
@pieza(paso=.018, tris=1900, tex=(512, 256), angulo=1.5)
def fuente(): # el surtidor de la plaza: cuatro caras, una taza de gajos y la piña de arriba. De 0 a 2,3
    S = Escultura(); K = 'marmol'; S.torno([0, 0, 0], [[.42, -.05], [.44, .05], [.36, .12], [.27, .2], [.24, .45], [.27, .7], [.34, .82], [.3, .9], [.2, .96], [.22, 1.06]], K, .02, onda=lambda a, y: 1 + .02 * cos(a * 8))
    for g in range(4):
        G = rot('y', g * pi / 2); q = lambda *p: (G @ A(p, float)).tolist(); S.tubo([q(.0, .02, .4), q(0, .1, .47), q(0, .22, .4), q(0, .3, .3)], [.1, .11, .07, .04], K, .04, flat=(q(1, 0, 0), 1.4))
        class Cara: # la cara, girada
            S = None
            def p(s, v): return q(v[0] * .82, (v[1] - 2.47) * .82 + .55, (v[2] - .02) * .82 + .2)
            def tubo(s, P, r, m, k=.015, **o): S.tubo([s.p(v) for v in P], (A(r) * .82).tolist(), m, k * .82, **o)
            def bola(s, c, r, m, k=.02, **o): S.bola(s.p(c), (A(r) * .82).tolist(), m, k * .82, giro=G, **o)
            def par(s, f, P, *a, **o):
                for e in (1, -1): getattr(s, f)([[v[0] * e, *v[1:]] for v in P] if np.ndim(P) > 1 else [P[0] * e, *P[1:]], *a, **o)
        cara(Cara()); G2 = rot('y', g * pi / 2 + pi / 4); w = lambda *p: (G2 @ A(p, float)).tolist(); S.tubo([w(0, .16, .36), w(0, .34, .33), w(0, .6, .3), w(0, .82, .4), w(0, .96, .56)], [.05, .06, .055, .05, .03], K, .03)
        for e in (1, -1): S.tubo([q(.1 * e, .72, .27), q(.17 * e, .62, .24), q(.16 * e, .46, .25), q(.2 * e, .34, .28), q(.14 * e, .3, .33)], [.03, .04, .036, .028, .012], K, .015)
    gajo = lambda a, y: 1 + .035 * np.abs(cos(a * 8)); S.torno([0, 0, 0], [[.2, 1.02], [.5, 1.06], [.82, 1.17], [.97, 1.32], [1.03, 1.36], [1.03, 1.41], [.95, 1.42], [.86, 1.35], [.6, 1.27], [.15, 1.25]], K, .015, onda=gajo)
    S.torno([0, 0, 0], [[.2, 1.2], [.14, 1.36], [.1, 1.5], [.13, 1.62], [.3, 1.68], [.4, 1.78], [.42, 1.82], [.36, 1.83], [.26, 1.77], [.08, 1.76]], K, .015, onda=gajo); S.torno([0, 0, 0], [[.08, 1.72], [.09, 1.82], [.15, 1.88], [.17, 2.0], [.13, 2.14], [.05, 2.26], [.01, 2.3]], K, .01)
    for j in range(7):
        for i in range(9): a = (i + j % 2 * .5) / 9 * TAU; y = 1.89 + j * .053; r = float(np.interp(y, [1.88, 2.0, 2.14, 2.26], [.15, .17, .13, .05])); S.bola([cos(a) * r, y, sin(a) * r], [.042, .036, .042], K, .006)
    j = S.mats.index(K); S.ops = [(*o[:3], j if S.mats[o[3]] in ('cara', 'ojo', 'pupila') else o[3], *o[4:]) for o in S.ops]; return piel(S, {K: (.008, (12, 12, 12))})
@pieza(paso=.0125, tris=420, tex=(256, 128), angulo=1.5)
def ventilador(): # de techo, con cinco aspas. El 0 es el centro de las aspas; el techo queda a 0,42
    S = Escultura(); S.torno([0, 0, 0], [[.03, -.12], [.08, -.09], [.1, -.05], [.13, -.02], [.14, .04], [.11, .1], [.05, .13], [.022, .16], [.022, .34], [.06, .36], [.075, .42]], 'metal', .008)
    for i in range(5):
        a = i / 5 * TAU; G = rot('y', a); q = lambda *p: (G @ A(p, float)).tolist(); S.tubo([q(.1, .01, 0), q(.2, .0, .015), q(.27, .0, .0)], [.022, .018, .03], 'metal', .006, flat=(q(0, 1, 0), .5)); S.caja(q(.56, .0, 0), [.31, .008, .072], .007, 'madera', .003, giro=G @ rot('x', .2))
    return piel(S, {'madera': (.003, (6, 30, 30))})
@pieza(paso=.009, tris=110, tex=(64, 128), floor=0, angulo=1.0)
def pilarote(): # el poste de una barandilla de madera: zócalo, fuste rebajado y remate. De 0 a 1,16
    S = Escultura(); K = 'madera'; S.caja([0, .1, 0], [.07, .1, .07], .008, K, .004); S.caja([0, .55, 0], [.055, .5, .055], .01, K, .004); S.caja([0, 1.04, 0], [.068, .025, .068], .008, K, .004); S.caja([0, 1.09, 0], [.058, .05, .058], .012, K, .006); S.bola([0, 1.12, 0], [.05, .04, .05], K, .01); return piel(S, {K: (.004, (30, 5, 30))})
