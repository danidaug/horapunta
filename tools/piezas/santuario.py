# Las piezas del santuario: hueso, tendones y mangueras. Medidas en metros; y: arriba, z: hacia delante.
import numpy as np
from esculpir import Escultura, Aparte, mirar, fbm, noise, rot, TAU, A
from registro import pieza, TINTAS
sin, cos, pi = np.sin, np.cos, np.pi
def poros(S, amp=.006, f=7): # el hueso y los tendones no son lisos
    T = S.mats; h = [i for i, n in enumerate(T) if n in ('hueso', 'viejo')]; t = [i for i, n in enumerate(T) if n in ('tendon', 'piel', 'carne')]
    def skin(P, m): v = np.zeros(len(P)); a = np.isin(m, h); b = np.isin(m, t); v[a] = (fbm(P[a], f, 3, 3) - .5) * amp * 2 - np.clip(noise(P[a], 46, 9) - .74, 0, 1) * amp * 3; v[b] = (fbm(P[b] * [1, .35, 1], f * 2.4, 5, 2) - .5) * amp * 1.8; return v
    S.skin = skin; return S

def cara(S): # la de siempre: larga, de nariz colgante, párpados pesados y sonrisa torcida. Centrada en (0, 2.5, 0)
    par = S.par
    S.bola([0, 2.575, .02], [.15, .19, .175], 'cara', .03); S.bola([0, 2.47, .055], [.122, .17, .125], 'cara', .05); S.bola([0, 2.355, .1], [.07, .055, .065], 'cara', .05); par('bola', [.082, 2.47, .125], [.045, .045, .04], 'cara', .04)
    par('bola', [.06, 2.545, .196], [.043, .034, .034], 'cara', .03, cut=True); S.tubo([[-.125, 2.572, .12], [-.065, 2.592, .178], [0, 2.578, .19], [.065, 2.6, .178], [.125, 2.58, .12]], [.016, .021, .018, .021, .016], 'cara', .025)
    for g in (1, -1): S.bola([.06 * g, 2.543, .154], .032, 'ojo', .002); S.bola([.06 * g + .004, 2.539, .1745], [.0125, .0125, .012], 'pupila', .001); S.tubo([[.028 * g, 2.546, .18], [.06 * g, 2.566, .19], [.094 * g, 2.548, .172]], [.009, .015, .008], 'cara', .006); S.tubo([[.03 * g, 2.53, .176], [.06 * g, 2.514, .184], [.092 * g, 2.53, .168]], [.007, .01, .007], 'cara', .008)
    S.tubo([[0, 2.575, .185], [0, 2.52, .222], [.002, 2.465, .262], [.003, 2.425, .275], [.003, 2.402, .262]], [.019, .024, .033, .034, .024], 'cara', .018); par('bola', [.03, 2.432, .236], [.019, .018, .026], 'cara', .012); par('bola', [.014, 2.4, .258], [.008, .008, .012], 'boca', .004, cut=True)
    S.tubo([[-.066, 2.386, .152], [-.03, 2.376, .186], [.012, 2.376, .19], [.05, 2.396, .172], [.078, 2.424, .138]], [.012, .017, .018, .016, .008], 'cara', .014); S.tubo([[-.07, 2.384, .16], [-.03, 2.374, .203], [.012, 2.376, .208], [.052, 2.398, .188], [.086, 2.43, .14]], [.003, .0065, .008, .008, .004], 'boca', .003, cut=True)
    par('tubo', [[.034, 2.445, .215], [.07, 2.42, .175], [.084, 2.385, .13]], [.004, .006, .003], 'cara', .008, cut=True)

@pieza(paso=.0125, tris=1900, tex=(512, 512), floor=0, angulo=1.5, foco=(2.28, 1.75, .19))
def guardian():
    S = Escultura(); par = S.par
    # peana: disco con nudillos alrededor
    S.torno([0, 0, 0], [[.52, 0], [.55, .05], [.5, .1], [.44, .13], [.44, .17]], 'viejo', .01, onda=lambda a, y: 1 + .035 * np.abs(cos(a * 12)))
    # manto: haces de tendones que caen y se abren
    S.torno([0, 0, 0], [[.43, .14], [.4, .3], [.33, .6], [.27, .95], [.24, 1.25], [.22, 1.36]], 'tendon', .02, sz=.86, onda=lambda a, y: 1 + .085 * np.abs(sin(a * 7 + 1.2 * sin(y * 3.1))) - .03 + .02 * sin(a * 23 + y * 9))
    for i in range(9):
        a = i / 9 * TAU + .2; c, s = cos(a), sin(a); w = .35 * sin(i * 2.4); q = lambda r, y, g=0: [cos(a + g) * r, y, sin(a + g) * r * .88]
        S.tubo([q(.22, 1.34), q(.29, 1.05, w * .3), q(.36, .62, w * .7), q(.42, .3, w), q(.52, .13, w * 1.1)], [.026, .034, .036, .034, .03], 'manguera' if i % 3 else 'hueso', .012, ring=(.032, .16) if i % 3 else (.17, .16))
    # cadera
    par('tubo', [[.02, 1.33, .2], [.13, 1.27, .23], [.25, 1.36, .13], [.27, 1.47, -.03], [.14, 1.44, -.19]], [.03, .05, .055, .05, .03], 'hueso', .03); S.bola([0, 1.27, .21], [.06, .09, .05], 'hueso', .03)
    # vientre y costillar
    S.bola([0, 1.58, .01], [.17, .3, .14], 'piel', .03)
    for i in range(5): S.caja([0, 1.41 + i * .062, .125 + .012 * i], [.062 - .004 * i, .026, .035], .018, 'viejo', .012); par('tubo', [[.05, 1.41 + i * .062, .14], [.13, 1.42 + i * .062, .11], [.17, 1.45 + i * .06, .02]], [.017, .014, .01], 'tendon', .012)
    S.bola([0, 1.9, -.01], [.255, .34, .18], 'piel', .04)
    for i in range(7):
        y = 1.68 + i * .068; w = [.205, .24, .262, .27, .262, .24, .2][i]; z = [.14, .165, .182, .19, .186, .172, .15][i]; par('tubo', [[.03, y + .035, -.19], [w * .72, y + .05, -.15], [w * 1.02, y + .012, -.01], [w * .8, y - .03, z * .78], [.035, y + (.005 if i > 1 else .03), z + .02]], [.02, .021, .021, .019, .017], 'hueso', .008)
    S.tubo([[0, 1.72, .185], [0, 1.9, .212], [0, 2.13, .165]], [.026, .036, .046], 'hueso', .012, ring=(.066, .14))
    par('tubo', [[.02, 2.15, .16], [.13, 2.2, .13], [.27, 2.19, .02], [.33, 2.16, -.05]], [.024, .026, .024, .03], 'hueso', .012)
    # hombros de placa, brazos y las manos sobre el pomo
    for g in (1, -1):
        S.bola([.35 * g, 2.1, -.01], [.125, .15, .14], 'hueso', .02, giro=rot('z', .35 * g))
        for i in range(4): S.tubo([[.2 * g, 2.2 - i * .045, .1 - i * .006], [(.36 + i * .022) * g, 2.23 - i * .062, .09], [(.45 + i * .014) * g, 2.14 - i * .062, -.01], [(.37 + i * .02) * g, 2.16 - i * .06, -.13]], .017, 'viejo', .012)
        S.tubo([[.37 * g, 2.04, 0], [.42 * g, 1.86, .02], [.42 * g, 1.68, .07]], [.066, .07, .055], 'tendon', .02); S.tubo([[.44 * g, 2.0, .05], [.485 * g, 1.84, .06], [.46 * g, 1.69, .1]], .022, 'manguera', .01, ring=(.03, .18)); S.bola([.42 * g, 1.645, .07], [.062, .066, .066], 'hueso', .02)
        S.tubo([[.42 * g, 1.64, .1], [.33 * g, 1.6, .24], [.17 * g, 1.56, .36], [.07 * g, 1.545, .41]], [.05, .056, .042, .032], 'tendon', .015); S.tubo([[.43 * g, 1.63, .12], [.35 * g, 1.635, .26], [.18 * g, 1.59, .385]], [.022, .026, .018], 'hueso', .01)
        S.bola([.062 * g, 1.545 + .02 * g, .43], [.05, .045, .05], 'cara', .02)
        for i in range(4): S.tubo([[(.075 - .008 * i) * g, 1.572 - i * .026 + .018 * g, .455], [(.03 - .006 * i) * g, 1.572 - i * .028 + .018 * g, .492], [-.018 * g, 1.565 - i * .028 + .018 * g, .47]], [.0145, .0145, .012], 'cara', .006)
    # la espada: una hilera de vértebras con filo
    S.caja([0, .72, .44], [.05, .56, .02], .015, 'viejo', .006); S.caja([0, .25, .44], [.036, .06, .02], .012, 'viejo', .03)
    for i in range(11): y = .36 + i * .088; S.bola([0, y, .455], [.028, .04, .03], 'hueso', .01); par('tubo', [[.02, y, .45], [.055, y - .012, .445], [.088, y - .05, .44]], [.018, .014, .004], 'hueso', .008)
    par('tubo', [[0, 1.34, .45], [.09, 1.35, .455], [.17, 1.41, .45], [.19, 1.49, .44]], [.036, .032, .022, .006], 'hueso', .015); S.tubo([[0, 1.33, .44], [0, 1.66, .44]], .023, 'manguera', .006, ring=(.03, .16)); S.bola([0, 1.68, .44], [.042, .048, .042], 'hueso', .01)
    # cuello
    S.tubo([[0, 2.1, -.02], [0, 2.3, .02]], [.1, .085], 'tendon', .03)
    for i in range(7): a = -.35 + i * .64; S.tubo([[cos(a) * .15, 2.14, sin(a) * .11 - .01], [cos(a) * .1, 2.23, sin(a) * .09 + .01], [cos(a) * .09, 2.34, sin(a) * .08 + .03]], .02, 'manguera', .008, ring=(.026, .18))
    cara(Aparte(S, [0, 2.5, 0], [0, 2.5, 0], 1))
    # capucha: aros que van de la frente a los hombros, y la cresta
    for i in range(7):
        t = i / 6; w = .165 + .02 * sin(t * pi) + .035 * t; z = .1 - t * .33; y = 2.7 + .1 * sin(t * pi * .8) - .1 * t * t; par('tubo', [[0, y + .02, z], [w * .72, y - .035, z + .005], [w * 1.03, y - .19, z + .015 - .02 * t], [w * .98, 2.42, z * .7 + .01 - .03 * t], [w * 1.15, 2.24, z * .5 - .03]], [.031, .031, .03, .027, .022], 'manguera' if i % 2 else 'hueso', .012, ring=(.028, .15) if i % 2 else (.12, .08))
    for i in range(5):
        a = (i - 2) * .42; l = .5 - .07 * abs(i - 2); d = lambda r, z: [sin(a) * r, 2.66 + cos(a) * r, z]; S.tubo([d(.02, -.1), d(l * .45, -.2), d(l * .8, -.2), d(l, -.08)], [.04, .036, .024, .006], 'hueso', .02, ring=(.075, .12))
    # espalda: espinazo y mangueras hasta la peana
    S.tubo([[0, 2.42, -.13], [0, 2.1, -.21], [0, 1.7, -.19], [0, 1.35, -.21]], [.034, .042, .042, .036], 'hueso', .012, ring=(.08, .18))
    for i in range(12): y = 2.32 - i * .083; S.tubo([[0, y, -.2], [0, y - .03, -.275 + .02 * abs(i - 5) / 5]], [.022, .008], 'hueso', .01)
    par('tubo', [[.2, 2.12, -.13], [.3, 1.8, -.24], [.26, 1.35, -.26], [.3, .8, -.34], [.4, .14, -.34]], [.03, .034, .036, .038, .034], 'manguera', .012, ring=(.036, .16)); return poros(S)

@pieza(paso=.0125, tris=640, tex=(256, 256), floor=0, angulo=1.5)
def vertebra(): # una vértebra grande, como de ballena, posada sobre el cuerpo: cabe en un cubo de un metro
    S = Escultura(); K = 'hueso'; Y = .36; riñon = lambda a, y: 1 - .1 * np.exp(-((a - pi / 2) / .5) ** 2) + .012 * sin(a * 5 + 1)
    S.torno([0, Y, 0], [[.3, -.4], [.355, -.375], [.365, -.33], [.33, -.26], [.25, -.14], [.225, 0], [.25, .14], [.33, .26], [.365, .33], [.355, .375], [.3, .4]], K, .02, eje='z', sx=1.12, sz=.94, onda=riñon)
    for g in (1, -1):
        S.op((lambda g: lambda P: np.hypot(np.hypot(P[:, 0] / 1.1, P[:, 1] - Y) - .305, P[:, 2] - .4 * g) - .013)(g), [-.4, 0, .4 * g - .03], [.4, .75, .4 * g + .03], 'viejo', .012, True); S.bola([0, Y - .01, .47 * g], [.27, .24, .11], 'viejo', .05, cut=True) # el plato, hundido y con su reborde
        S.tubo([[.18 * g, .5, .02], [.225 * g, .68, 0], [.17 * g, .84, -.03], [.02 * g, .9, -.06]], [.085, .066, .07, .08], K, .05, flat=([0, 0, 1], 2.2)) # el arco, con su agujero
        S.tubo([[.2 * g, .52, .0], [.36 * g, .56, -.02], [.5 * g, .52, -.09], [.56 * g, .46, -.15]], [.08, .062, .056, .036], K, .07, flat=([0, .3, 1], 2.7)) # alas anchas
        S.tubo([[.19 * g, .8, .06], [.21 * g, .87, .2], [.17 * g, .9, .3]], [.062, .06, .03], K, .04, flat=([1, 0, 0], .7)); S.tubo([[.15 * g, .76, -.12], [.16 * g, .74, -.27]], [.055, .045], K, .04)
        S.bola([.26 * g, .33, .02], [.05, .035, .06], 'viejo', .03, cut=True)
    S.tubo([[0, .9, .0], [0, 1.02, -.1], [0, 1.14, -.26], [0, 1.17, -.4]], [.062, .05, .046, .03], K, .06, flat=([0, 0, 1], 2.6)) # la espina, una pala echada hacia atrás
    for i in range(5): a = -.4 - i * .6; S.bola([cos(a) * .25, Y + sin(a) * .23, .09 * sin(i * 3)], .02, 'viejo', .012, cut=True) # por donde entraban los vasos
    return poros(S, .012, 5)

def _capullo(S):
    H = 1.1; R = lambda y: .43 * np.clip(sin(np.clip((y + .1) / 1.16, 0, 1) * pi) ** .72, 0, 1)
    P = [[R(y), y] for y in np.linspace(.02, 1.0, 13)]; return P
@pieza(paso=.0125, tris=440, tex=(256, 256), floor=0, angulo=1.5)
def capullo():
    S = Escultura(); S.torno([0, 0, 0], _capullo(S), 'piel', .02, onda=lambda a, y: 1 - .045 * np.abs(sin(a * 5 + y * 2.2)))
    r = lambda y: float(np.interp(y, *zip(*[(q[1], q[0]) for q in _capullo(S)])))
    for i in range(10): # tendones que lo envuelven, en las dos direcciones
        a0 = i / 10 * TAU; d = 1 if i % 2 else -1; tw = 1.7 + .5 * sin(i * 1.7); L = []
        for t in np.linspace(0, 1, 8): y = .02 + t * .98; a = a0 + d * tw * t; q = r(y) * 1.01 + .012; L.append([cos(a) * q, y, sin(a) * q])
        S.tubo(L, [.052, .04, .034, .03, .022], 'viejo' if i % 4 == 1 else 'tendon', .02, ring=(.05, .1) if i % 4 != 1 else None, n=26)
    for i in range(5): # costillas que lo abrazan y se abren por delante, donde está la rendija
        y = .2 + i * .15; q = r(y) + .035; S.par('tubo', [[.0, y + .06, -q], [q * .75, y + .05, -q * .66], [q * 1.0, y + .01, .05], [q * .66, y - .03, q * .76], [.095, y - .055, q * .99]], [.036, .034, .031, .027, .012], 'hueso', .012)
    S.tubo([[0, 1.02, -r(1.0)], [0, .6, -r(.6) - .05], [0, .1, -r(.1) - .03]], .045, 'hueso', .015, ring=(.075, .18))
    S.tubo([[0, .16, .42], [.02, .5, .49], [0, .84, .4]], [.004, .05, .004], 'boca', .03, cut=True, flat=([0, 0, 1], 1.9)); S.par('tubo', [[.0, .13, .4], [.065, .33, .465], [.075, .55, .465], [.045, .75, .41], [.0, .88, .34]], [.015, .026, .028, .024, .013], 'piel', .02)
    for i in range(7): a = i / 7 * TAU + .5; w = .3 * sin(i * 2.1); S.tubo([[cos(a) * .34, .3, sin(a) * .34], [cos(a) * .44, .1, sin(a) * .44], [cos(a + w) * .6, .012, sin(a + w) * .6]], [.03, .04, .014], 'tendon', .03)
    S.tubo([[0, .98, 0], [.03, 1.07, .02], [.1, 1.12, -.01], [.13, 1.06, -.06]], [.1, .055, .036, .02], 'tendon', .04, ring=(.04, .1)); return poros(S)

@pieza(paso=.014, tris=1500, tex=(256, 256))
def corazon(): # el centro queda en el origen
    S = Escultura(); K = 'carne'
    S.bola([.16, -.2, .1], [.72, 1.0, .7], K, .1, giro=rot('z', .32)); S.bola([-.4, .02, .3], [.56, .82, .52], K, .16, giro=rot('z', .1)); S.bola([.32, -.86, .14], [.34, .42, .34], K, .2, giro=rot('z', .5))
    S.bola([-.58, .68, .1], [.4, .42, .42], K, .12); S.bola([.62, .66, -.02], [.38, .38, .42], K, .12); S.tubo([[-.12, .72, .55], [-.3, .3, .72], [-.16, -.3, .82], [.16, -.86, .62], [.4, -1.2, .3]], [.05, .055, .05, .045, .03], 'vena', .06, cut=True)
    S.tubo([[.02, .7, .14], [-.04, 1.1, .2], [.06, 1.46, .14], [.1, 1.8, 0]], [.27, .25, .23, .22], 'vena', .1, ring=(.13, .05)); S.tubo([[.22, .55, .42], [.2, .95, .42], [-.1, 1.24, .4], [-.6, 1.36, .1], [-.95, 1.5, -.1]], [.24, .22, .19, .16, .15], K, .09, ring=(.12, .05)); S.tubo([[-.62, .9, -.08], [-.62, 1.5, -.12]], [.19, .17], 'vena', .1); S.tubo([[.7, .7, -.2], [1.0, .98, -.36], [1.3, 1.12, -.5]], [.17, .15, .14], 'vena', .1); S.tubo([[.66, .5, -.34], [1.0, .56, -.6]], [.15, .13], 'vena', .1)
    V = [[[-.12, .7, .6], [-.3, .3, .78], [-.16, -.3, .86], [.16, -.86, .66], [.42, -1.24, .3]], [[-.24, .1, .82], [.1, -.05, .84], [.45, -.35, .7], [.7, -.62, .42]], [[-.2, -.3, .86], [-.5, -.4, .72], [-.76, -.3, .42]], [[-.08, -.48, .84], [.22, -.6, .74], [.5, -.86, .42]], [[.3, .4, .74], [.62, .2, .56], [.86, -.1, .2], [.8, -.6, .0]], [[-.3, .34, .8], [-.62, .3, .66], [-.88, .1, .3], [-.8, -.3, -.1]], [[.4, .3, -.55], [.3, -.2, -.66], [.42, -.8, -.44], [.4, -1.2, -.06]], [[.3, -.2, -.66], [-.1, -.35, -.52], [-.5, -.5, -.2]]]
    for i, L in enumerate(V): S.tubo(L, [.05, .045, .034, .016] if i else [.055, .05, .045, .03], 'vena', .03)
    def skin(P, m): return (fbm(P * [1, .45, 1] @ rot('z', .5), 7, 5, 3) - .5) * .05 + (np.abs(fbm(P, 3, 8, 3) - .5) - .1) * -.06
    S.skin = skin; return S

@pieza(tubo=(0, 1.24, 15, 14, .62), tex=(256, 256))
def pilar(): # dos vértebras de un pilar, 1,24 de alto: se apilan sin junta
    S = Escultura(); K = 'hueso'
    for j in range(-1, 3):
        y = .31 + j * .62; S.torno([0, y, 0], [[.27, -.27], [.335, -.24], [.34, -.17], [.27, -.06], [.255, .04], [.29, .14], [.345, .2], [.335, .25], [.27, .27]], K, .015, onda=lambda a, h: 1 + .02 * sin(a * 6 + 2) + .012 * sin(a * 13 + h * 11))
        S.torno([0, y + .31, 0], [[.27, -.05], [.285, 0], [.27, .05]], 'tendon', .01, onda=lambda a, h: 1 + .02 * cos(a * 26))
        for i in range(4):
            a = i * pi / 2 + pi / 4; c, s = cos(a), sin(a); S.tubo([[c * .24, y + .1, s * .24], [c * .39, y + .07, s * .39], [c * .47, y - .1, s * .47], [c * .46, y - .2, s * .46]], [.07, .055, .042, .016], K, .045); b = a + pi / 4; c, s = cos(b), sin(b); S.bola([c * .3, y + .03, s * .3], [.06, .1, .06], 'viejo', .03)
    for i in range(4): a = i * pi / 2; c, s = cos(a), sin(a); S.tubo([[c * .37 - s * .07, y, s * .37 + c * .07] for y in (-.8, 0, .6, 1.24, 2.0)], .032, 'manguera', .006, ring=(.041333, .16), n=16)
    return poros(S)
@pieza(paso=.0125, tris=560, tex=(256, 256), floor=0, top=.88)
def basa(): # el pie del pilar, con raíces
    S = Escultura(); S.torno([0, 0, 0], [[.52, 0], [.47, .06], [.4, .16], [.33, .34], [.29, .6], [.29, .86]], 'viejo', .03, onda=lambda a, y: 1 + .06 * np.abs(sin(a * 4 + y * 2)) - .02)
    for i in range(12):
        a = i / 12 * TAU; w = .4 * sin(i * 2.7); r = .74 + .14 * sin(i * 4.1); k = i % 3; q = lambda d, y, g=0.: [cos(a + g) * d, y, sin(a + g) * d]; S.tubo([q(.3, .9), q(.34, .56), q(.42, .24, w * .3), q(.56, .07, w * .7), q(r, .005, w)], [.05, .056, .056, .05, .016], ['hueso', 'tendon', 'manguera'][k], .025, ring=None if k == 1 else (.16, .1) if k == 0 else (.045, .14))
    S.torno([0, .82, 0], [[.3, -.06], [.36, 0], [.3, .06]], 'hueso', .02, onda=lambda a, y: 1 + .03 * np.abs(cos(a * 8))); return poros(S)

@pieza(paso=.03, tris=3600, tex=(512, 512), floor=0, foco=(5.1, 1.6, .55))
def trono(): # 4,6 de ancho y 6,2 de alto; el respaldo es un costillar abierto
    S = Escultura(); par = S.par; K = 'hueso'
    S.torno([0, 0, .1], [[2.3, 0], [2.3, .1], [2.12, .2], [2.1, .34], [1.92, .42], [1.86, .6]], 'viejo', .03, sz=.62, onda=lambda a, y: 1 + .02 * np.abs(cos(a * 22)))
    S.bola([0, 3.1, -1.08], [1.38, 2.9, .3], 'piel', .08); S.bola([0, 1.0, .15], [1.0, .55, .8], 'tendon', .15); S.bola([0, 1.62, .35], [.86, .4, .75], 'tendon', .1, cut=True)
    S.tubo([[-.95, 1.3, -.4], [-.92, 1.3, .55], [-.45, 1.16, .92], [0, 1.1, .98], [.45, 1.16, .92], [.92, 1.3, .55], [.95, 1.3, -.4]], [.1, .13, .12, .1, .12, .13, .1], K, .06)
    for i in range(9): x = -.8 + i * .2; S.tubo([[x * .8, 1.12, -.5], [x * .95, 1.13, .2], [x, 1.18, .86], [x * 1.02, .75, 1.0], [x * 1.12, .3, .98]], [.05, .055, .06, .07, .06], 'manguera' if i % 2 else 'viejo', .03, ring=(.075, .14) if i % 2 else (.3, .1))
    for g in (1, -1): # brazos con garra, patas y tubos
        S.tubo([[1.12 * g, 1.75, -.85], [1.28 * g, 2.05, -.2], [1.25 * g, 1.98, .55], [1.2 * g, 1.86, 1.0]], [.17, .15, .14, .12], K, .06); S.tubo([[1.22 * g, 1.86, .85], [1.36 * g, 1.2, .8], [1.28 * g, .6, 1.05]], [.13, .1, .16], K, .08); S.bola([1.22 * g, 1.9, .98], [.19, .16, .19], K, .05); S.bola([1.35 * g, 1.24, .81], [.14, .13, .14], 'viejo', .04)
        for i in range(4): x = 1.07 + i * .1; S.tubo([[x * g, 1.96, 1.06], [x * g, 1.93, 1.24], [x * g, 1.72, 1.3], [(x + .01) * g, 1.6, 1.22]], [.05, .048, .04, .012], K, .02)
        for i in range(3): S.tubo([[(1.0 + i * .13) * g, 1.8, -.7 + i * .1], [(1.3 + i * .1) * g, 1.3, -.3 + i * .16], [(1.36 + i * .12) * g, .9, .1 + i * .1], [(1.6 + i * .16) * g, .4, .2 + i * .16]], .075, 'manguera', .03, ring=(.09, .15))
    S.tubo([[0, 1.1, -.62], [0, 2.2, -.52], [0, 3.6, -.55], [0, 5.0, -.72], [0, 5.7, -.8]], [.13, .16, .16, .14, .1], K, .04, ring=(.27, .16))
    for i in range(16): y = 1.35 + i * .27; S.tubo([[0, y, -.44], [0, y - .06, -.3 - .1 * abs(i - 8) / 8]], [.07, .03], K, .03)
    for i in range(10): # costillas
        y = 1.72 + i * .37; w = [1.0, 1.14, 1.26, 1.34, 1.38, 1.36, 1.28, 1.14, .96, .74][i]; z = .22 + .12 * sin(i / 9 * pi); par('tubo', [[.08, y + .12, -.6], [w * .55, y + .26, -.66], [w * 1.03, y + .08, -.5], [w * 1.08, y - .22, -.1], [w * .86, y - .42, z]], [.085, .095, .095, .08, .025], K, .03)
        par('tubo', [[.12, y - .02, -.68], [w * .6, y + .06, -.72], [w, y - .1, -.7]], .06, 'manguera', .02, ring=(.075, .14))
    for g in (1, -1): # mangueras del respaldo y los cuernos de la corona
        for i in range(3): S.tubo([[(1.36 + i * .13) * g, .5, -.95 + i * .06], [(1.6 + i * .15) * g, 2.2, -1.0], [(1.5 + i * .12) * g, 4.2, -1.02], [(.9 + i * .1) * g, 5.4 + i * .14, -1.0], [(.25 + i * .05) * g, 5.75 + i * .2, -.95]], .09, 'manguera' if i % 2 == 0 else 'tendon', .03, ring=(.11, .15) if i % 2 == 0 else None)
        S.tubo([[.3 * g, 5.2, -.95], [.85 * g, 5.5, -.9], [1.25 * g, 6.05, -.7], [1.2 * g, 6.7, -.3]], [.17, .15, .11, .02], K, .06, ring=(.2, .08))
    cara(Aparte(S, [0, 2.5, 0], [0, 5.75, -.72], 2.7)); return poros(S, .016, 3)

@pieza(paso=.018, tris=800, tex=(256, 256), floor=0, angulo=1.5)
def basa_capsula():
    S = Escultura(); S.torno([0, 0, 0], [[1.02, 0], [1.05, .1], [.98, .2], [.94, .3], [.98, .42], [.95, .58], [.86, .66]], 'viejo', .02, onda=lambda a, y: 1 + .018 * np.abs(cos(a * 14)))
    for r, y, w, m in ((1.03, .18, .06, 'manguera'), (.98, .5, .055, 'hueso'), (.89, .67, .05, 'manguera')): S.op((lambda r, y, w, m: lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - r, P[:, 1] - y) - w * (1 + .16 * cos(np.arctan2(P[:, 2], P[:, 0]) * (52 if m == 'manguera' else 18))))(r, y, w, m), [-r - w, y - w, -r - w], [r + w, y + w, r + w], m, .015)
    for i in range(6):
        a = i / 6 * TAU; c, s = cos(a), sin(a); S.tubo([[c * 1.34, .01, s * 1.34], [c * 1.2, .22, s * 1.2], [c * 1.07, .5, s * 1.07], [c * .95, .74, s * .95], [c * .92, 1.0, s * .92]], [.05, .085, .08, .06, .02], 'hueso', .03, ring=(.2, .1)); b = a + .4; c, s = cos(b), sin(b); S.tubo([[c * .95, .5, s * .95], [c * 1.16, .4, s * 1.16], [c * 1.2, .14, s * 1.2], [c * 1.5, .01, s * 1.5]], .055, 'manguera', .02, ring=(.06, .15)); b = a + .75; S.bola([cos(b) * .99, .33, sin(b) * .99], [.09, .09, .09], 'viejo', .02)
    return poros(S)
@pieza(paso=.018, tris=700, tex=(256, 256), angulo=1.5)
def tapa_capsula(): # va sobre el cristal: de 0 a 1,5
    S = Escultura(); S.torno([0, 0, 0], [[.86, -.06], [.95, .04], [.93, .2], [.86, .3], [.84, .46], [.7, .66], [.46, .84], [.34, 1.1], [.3, 1.5]], 'viejo', .02, onda=lambda a, y: 1 + .03 * np.abs(cos(a * 9 + y)))
    for r, y, w in ((.92, .02, .055), (.88, .3, .05), (.5, .84, .05), (.36, 1.12, .045), (.34, 1.3, .045)): S.op((lambda r, y, w: lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - r, P[:, 1] - y) - w * (1 + .16 * cos(np.arctan2(P[:, 2], P[:, 0]) * int(r * 58))))(r, y, w), [-r - w, y - w, -r - w], [r + w, y + w, r + w], 'manguera', .015)
    for i in range(8): a = i / 8 * TAU; c, s = cos(a), sin(a); S.tubo([[c * .9, -.3, s * .9], [c * .97, .06, s * .97], [c * .9, .42, s * .9], [c * .62, .8, s * .62], [c * .38, 1.0, s * .38]], [.02, .055, .06, .055, .03], 'hueso', .025, ring=(.17, .1))
    return poros(S)

@pieza(paso=.006, tris=180, tex=(128, 128), angulo=1.5)
def lampara(): # la garra que sujeta la luz: el bulbo va en el origen
    S = Escultura(); S.torno([0, .3, 0], [[.03, .1], [.07, .06], [.1, 0], [.11, -.05], [.07, -.08]], 'viejo', .01, onda=lambda a, y: 1 + .06 * np.abs(cos(a * 5))); S.tubo([[0, .34, 0], [0, .62, 0]], [.055, .034], 'manguera', .01, ring=(.036, .18))
    for i in range(5): a = i / 5 * TAU; c, s = cos(a), sin(a); S.tubo([[c * .08, .27, s * .08], [c * .22, .2, s * .22], [c * .265, .02, s * .265], [c * .19, -.2, s * .19], [c * .07, -.33, s * .07]], [.03, .03, .027, .022, .006], 'hueso', .012, ring=(.09, .12))
    return poros(S, .003, 16)
@pieza(paso=.01, tris=120, tex=(64, 64))
def bulbo():
    S = Escultura(); S.bola([0, 0, 0], [.17, .25, .17], 'luz', .01, tras=lambda d, P: d - .012 * np.abs(sin(np.arctan2(P[:, 2], P[:, 0]) * 2.5))); return S

@pieza(tubo=(0, 1.24, 24, 10, .6), tex=(256, 256))
def cana(): # la piel de los huesos largos: estrías, grietas, poros y tendones que se le agarran. Solo se usa su textura, que se repite
    S = Escultura(); S.op(lambda P: np.hypot(P[:, 0], P[:, 2]) - .4, [-.42, -2, -.42], [.42, 3, .42], 'hueso', .001); w = lambda y, i, n=1: sin(y / 1.24 * TAU * n + i)
    for i in range(9): a = i / 9 * TAU; S.tubo([[cos(a + .16 * w(y, i * 2)) * .397, y, sin(a + .16 * w(y, i * 2)) * .397] for y in np.linspace(-.31, 1.55, 25)], .02 + .008 * sin(i * 4), 'hueso', .03, n=48)
    for i in range(6): a = i / 6 * TAU + .3; S.tubo([[cos(a + .2 * w(y, i * 3)) * .412, y, sin(a + .2 * w(y, i * 3)) * .412] for y in np.linspace(-.31, 1.55, 25)], .008, 'viejo', .012, n=48, cut=True)
    for i in range(3): a = i / 3 * TAU + .9; S.tubo([[cos(a + .5 * w(y, i * 2.5)) * .405, y, sin(a + .5 * w(y, i * 2.5)) * .405] for y in np.linspace(-.31, 1.55, 25)], .017, 'tendon', .012, n=48)
    for i in range(16):
        a = i * 2.4; y = (i * .377) % 1.24; r = .012 + .012 * abs(sin(i * 5.))
        for d in (-1.24, 0, 1.24): S.bola([cos(a) * .405, y + d, sin(a) * .405], [r, r * 1.7, r], 'viejo', .012, cut=True)
    S.skin = lambda P, m: (fbm(np.c_[P[:, 0] * 3, sin(P[:, 1] / 1.24 * TAU) * .5, P[:, 2] * 3], 6, 3, 3) - .5) * .014; return S

@pieza(vista=1)
def embrion(): # lo que flota en las cápsulas, por los dos lados, visto a través del líquido
    S = Escultura(); L = Aparte(S, [0, 2.5, 0], [.03, 2.5, .22], 2.1); cara(L); S.bola([.03, 2.72, .02], [.36, .4, .42], 'cara', .1)
    E = [[.03, 2.2, -.05], [.08, 1.95, -.22], [.05, 1.6, -.34], [-.02, 1.25, -.3], [-.03, .98, -.08], [.02, .86, .16], [.04, .98, .34]]; S.tubo(E, [.11, .15, .17, .15, .12, .07, .02], 'piel', .06); S.tubo([[p[0], p[1], p[2] - .12] for p in E[:5]] + [[.02, .74, .14], [.04, .86, .4]], [.06, .07, .075, .07, .06, .045, .015], 'hueso', .02, ring=(.1, .25))
    for i in range(7): y = 2.0 - i * .115; q = .3 - abs(i - 2.5) * .02; S.par('tubo', [[.05, y + .05, -.4], [q, y + .02, -.24], [q * .95, y - .06, .02], [.07, y - .08, .1]], [.03, .032, .028, .012], 'hueso', .015)
    S.par('tubo', [[.2, 2.08, -.1], [.42, 1.82, .0], [.36, 1.56, .24], [.12, 1.72, .42]], [.06, .055, .045, .04], 'cara', .03); S.par('tubo', [[.12, 1.12, -.18], [.36, 1.3, .16], [.28, .98, .34], [.14, .74, .36]], [.09, .085, .055, .035], 'cara', .04)
    for g in (1, -1): [S.tubo([[.12 * g, 1.72, .42], [(.08 - i * .03) * g, 1.82 + i * .015, .47], [(.06 - i * .035) * g, 1.92, .44]], [.02, .018, .012], 'cara', .01) for i in range(4)]
    S.tubo([[.0, 1.2, .0], [.3, .9, .3], [-.2, .5, .1], [.1, .1, -.1], [0, -.2, 0]], .045, 'manguera', .02, ring=(.055, .16)); S.tubo([[-.1, 2.9, -.2], [-.35, 3.2, -.1], [-.2, 3.6, 0]], .04, 'manguera', .02, ring=(.05, .16)); S.tubo([[.15, 2.9, -.2], [.3, 3.3, -.2], [.2, 3.7, 0]], .05, 'manguera', .02, ring=(.06, .16))
    out = []
    for g in (.75, .75 + pi):
        C, Z, K = mirar(S, 256, 256, (-1.1, 1.1, -.05, 3.35), g, TINTAS); Y, X = np.mgrid[0:256, 0:256] / 256.; P = np.stack([X.ravel() * 2.2, Y.ravel() * 3.4, np.full(X.size, g)], 1); n = fbm(P, 2.2, 5, 4).reshape(256, 256); luz = 1.05 - .45 * Y + .35 * (n - .5) - .3 * np.abs(X * 2 - 1) ** 3; agua = np.clip(luz, .2, 1.4)[:, :, None] * A([92, 206, 186]); niebla = np.clip(Z * .8 - .04, 0, .7); c = C * A([.42, .74, .68]) * .8; I = agua * (1 - K) + (c * (1 - niebla) + agua * niebla * .8) * K
        rng = np.random.default_rng(int(g * 10))
        for _ in range(46): x, y, r = rng.uniform(0, 256), rng.uniform(0, 256), rng.uniform(.8, 3.2); d = np.hypot(X * 256 - x, Y * 256 - y); I = np.where((np.abs(d - r) < .7)[:, :, None], I * .4 + A([225, 255, 245]) * .6, I)
        out.append(I)
    return np.clip(np.concatenate(out, 1), 0, 255).astype(np.uint8)
