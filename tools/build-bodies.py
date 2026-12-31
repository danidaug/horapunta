# Modela en 3D los personajes a partir de sus láminas (de frente, de lado y de espaldas).
#   python tools/build-bodies.py [número…]            (necesita numpy, opencv-python y pillow)
# Cada parte es un tubo de anillos medidos en píxeles sobre la lámina, y la propia lámina hace de textura. Una ropa nueva es otra lámina del mismo
# muñeco en la misma postura: se apunta en BODIES y los anillos se ajustan solos a su contorno; lo que sobresale (cuello, gorro) se pide aparte.
import json, math, os, struct, sys
from multiprocessing import Pool
import cv2, numpy as np
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = os.path.join(ROOT, 'source-models', 'cuerpos'); OUT = os.path.join(ROOT, 'public', 'assets', 'models')
# id: su número, en orden; file: la lámina. Para las ropas: near, de qué columnas de la vista de lado sale el costado; sleeve, hem y cuff: a qué altura acaban la manga,
# la prenda de arriba y el pantalón; collar y hat: con volumen; watch: reloj solo en la izquierda; wrap: cuánto da la vuelta por el costado el dibujo del delantero; sock: hasta dónde vale la lámina en el tobillo; nape: la nuca, de la vista de la cabeza; bare: manos sin guantes; odd: cada lado de un dibujo; front y back: por dónde van el pecho y la espalda de lado, sin lo que cuelga; patch: trozos (u, v, ancho, alto) que se toman del muñeco desnudo; copy: trozos (u, v, ancho, alto, desde qué u) que se repiten; wrapin: entre qué alturas da la vuelta el dibujo; wrapside: solo por ese lado; asym: cada brazo, de su contorno; tucked: hasta dónde van por dentro las piernas; under: de lado, qué trozo se tapa con el de más abajo; box: recortes de más; metal: manos que no son de piel; robe: anillos del faldón largo; mask: la mascarilla de los filtros; spine: las vértebras de fuera; panel: filas de la pieza que cuelga por delante; glitch: otra lámina calcada con la mitad izquierda sin terminar; arm, torso, leg: anillos a mano donde la lámina no deja medir.
BODIES = [
    dict(id=0, file='narciso.jpg', name='Narciso'),
    dict(id=1, file='oficina.jpg', name='Lunes', wear=True, near=(500, 18), cuff=922, collar='shirt', bare=True),
    dict(id=2, file='cadena.jpg', name='Cadenas', wear=True, near=(476, 13), cuff=944, bare=True),
    dict(id=3, file='hawaiana.jpg', name='Veraneo', wear=True, watch=True, wrap=80, near=(466, 44), sleeve=404, hem=531, cuff=944, collar='shirt', bare=True, arm={396: (82, 143)}),
    dict(id=4, file='ladron.jpg', name='Ganzúa', wear=True, near=(478, 26), hat=True, tools=True, torso={494: 77, 520: 82, 530: 84}),
    dict(id=5, file='cuero.jpg', name='Trasnoche', wear=True, near=(476, 38), hem=505, cuff=940, collar='shirt', bare=True),
    dict(id=6, file='harapos.jpg', name='Chatarra', wear=True, near=(468, 40), hem=552, collar='high', rag=True, boots=5,
         arm={268: (58, 109), 300: (66, 126), 345: (74, 143), 385: (82, 150), 408: (86, 156), 440: (91, 162), 470: (94, 166), 494: (97, 169), 530: (104, 175), 560: (109, 168), 584: (118, 163)},
         torso={266: 80, 300: 84, 345: 86, 385: 90, 408: 92, 440: 96, 470: 98, 494: 99, 520: 100, 530: 100, 549: 99}),
    dict(id=7, file='traje.jpg', name='Finiquito', wear=True, near=(502, 14), hem=578, cuff=938, collar='shirt'),
    dict(id=8, file='colegio.jpg', name='Recreo', wear=True, near=(498, 16), sleeve=386, shorts=True, sock=910, collar='shirt', bare=True, boots=4),
    dict(id=9, file='karate.jpg', name='Tatami', wear=True, near=(480, 34), hem=605, cuff=914, collar='shirt', bare=True, boots=0, belt=True, front={465: 454, 494: 457, 530: 458, 605: 462}),
    dict(id=10, file='veterano.jpg', name='Insomnio', wear=True, near=(509, 9), hem=592, nape=True, collar='stand', bare=True, odd=True, boots=3, torso={266: 76, 300: 79, 345: 82, 385: 84, 425: 85, 465: 86, 494: 90, 525: 94, 555: 97, 592: 98}),
    dict(id=11, file='luto.jpg', name='Pésame', wear=True, near=(500, 16), hem=580, cuff=940, collar='shirt', bare=True),
    dict(id=12, file='blanco.jpg', name='Marfil', wear=True, near=(505, 12), hem=584, nape=True, sock=916, collar='wide', bare=True),
    dict(id=13, file='payaso.jpg', name='Confeti', wear=True, near=(478, 30), wrap=48, odd=True, clown=True, top=324, cuff=930, bare=True, rings=[506, 543, 560, 574], ankles=[884, 904, 917],
         front={246: 495, 266: 491, 300: 474, 345: 468, 385: 465, 465: 465, 530: 464, 581: 467}, shoe=[(577, 22, 70, 940, 996), (560, 20, 76, 926, 999), (520, 20, 84, 930, 1000), (490, 21, 104, 950, 1000), (462, 23, 121, 958, 1000), (440, 32, 114, 972, 999)]),
    dict(id=14, file='preso.png', name='Fianza', wear=True, near=(506, 12), sleeve=398, cuff=944, collar='shirt', bare=True, ankles=[]),
    dict(id=15, file='polo.png', name='Molo', wear=True, near=(511, 8), sleeve=376, watch=True, cuff=948, collar='shirt', bare=True, ankles=[]),
    dict(id=16, file='chandal.jpg', name='Pipas', wear=True, near=(478, 34), hem=518, stripe=True, cuff=940, collar='tall', nape=True, bare=True, ankles=[]),
    dict(id=17, file='duende.jpg', name='Trasgo', wear=True, near=(480, 34), hem=624, cap='gorro', nape=36, bare=True, ankles=[832, 852, 868], more=[592],
         shoe=[(577, 28, 63, 950, 994), (560, 26, 70, 938, 998), (520, 26, 76, 938, 1000), (490, 28, 84, 960, 1000), (462, 33, 94, 976, 1000), (443, 42, 88, 968, 992), (430, 54, 78, 956, 972)]),
    dict(id=18, file='navidad.jpg', name='Aguinaldo', wear=True, near=(496, 18), hem=630, cap='navidad', copy=[(816, 206, 24, 52, 862), (840, 206, 24, 52, 862)], beard=True, nape=36, collar='fur', bare=True, boots=3, rings=[532, 543, 575], ankles=[806, 832, 843, 872], more=[592],
         front={246: 495, 266: 491, 300: 474, 345: 463, 398: 458, 440: 456, 494: 458, 545: 452, 582: 448, 630: 446}),
    dict(id=19, file='carnicero.jpg', name='Casquería', wear=True, near=(505, 16), sleeve=386, wrap=44, bare=True, boots=3, apron=805, ankles=[852, 870],
         torso={262: 76, 300: 77, 345: 80, 385: 79, 425: 76, 465: 78, 494: 80, 540: 88, 581: 83}, front={246: 495, 266: 491, 300: 472, 345: 457, 440: 457, 494: 458, 530: 462, 581: 468}, back={262: 593, 470: 587, 494: 583, 530: 590, 581: 582}),
    dict(id=20, file='buzo.jpg', name='Apnea', wear=True, near=(500, 18), collar='tall', nape=True, bare=True, boots=0, dive=True, ankles=[], front={246: 495, 266: 490, 300: 467, 345: 456, 440: 455, 494: 455, 530: 462, 581: 467},
         copy=[(498, 40, 32, 72, 532)], patch=[(416, 112, 180, 90), (416, 200, 80, 16), (214, 112, 62, 104), (755, 148, 48, 58)]),
    dict(id=21, file='vaquero.jpg', name='Costillas', wear=True, near=(478, 30), cuff=952, bare=True, ankles=[]),
    dict(id=22, file='corazones.jpg', name='Siesta', wear=True, near=(478, 30), wrap=105, wrapin=(490, 629), shorts=True, bare=True, boots=0, ankles=[]),
    dict(id=23, file='gladiador.jpg', name='Arena', wear=True, near=(478, 30), hem=614, odd=True, asym=True, bare=True, boots=0, tucked=690, rings=[455, 515, 566], ankles=[776, 900, 920], more=[592], pauldron=True, panel=[(505, 50, 456), (560, 50, 457), (615, 48, 457), (650, 34, 458), (677, 8, 458)]),
    dict(id=24, file='emperador.jpg', name='Laurel', wear=True, near=(500, 16), hem=648, asym=True, bare=True, boots=0, tucked=665, rings=[363, 400, 508, 575], ankles=[806, 818, 918], more=[592, 620], wrap=44, wrapside=1, laurel=True),
    dict(id=25, file='ninja.jpg', name='Sigilo', wear=True, near=(480, 34), collar='shirt', bare=True, boots=0, hood=True, rings=[440, 464, 476], ankles=[772, 798, 814],
         torso={266: 78, 300: 79, 345: 79, 385: 76, 425: 72, 465: 73, 494: 78, 525: 85, 555: 91, 581: 93}),
    dict(id=26, file='mendigo.jpg', name='Cartón', wear=True, near=(494, 20), hem=618, nape=True, collar='stand', odd=True, bare=True, boots=2, ankles=[884, 900, 918], more=[592],
         torso={266: 78, 300: 80, 345: 82, 385: 84, 425: 86, 465: 90, 494: 93, 525: 96, 555: 99, 618: 103}),
    dict(id=27, file='mago.jpg', name='Conjuro', wear=True, near=(484, 26), bare=True, boots=0, tucked=930, rings=[545, 578], ankles=[], wizard=True, under=(640, 690),
         box={'xF': (50, 8, 284, 190, .55, 354, 186), 'xS': (356, 8, 296, 192, .52, 354, 292), 'xB': (698, 8, 272, 190, .55, 354, 396)},
         torso={266: 77, 300: 78, 400: 78, 440: 77, 494: 75, 581: 74}, front={246: 495, 266: 491, 300: 474, 345: 465, 398: 462, 440: 458, 494: 463, 581: 474}, back={262: 594, 440: 590, 494: 583, 581: 580},
         robe=[(494, 494, 79, 460, 587), (530, 530, 86, 461, 589), (565, 565, 91, 461, 591), (600, 600, 95, 460, 594), (640, 640, 98, 459, 597), (700, 700, 102, 459, 603), (762, 762, 107, 459, 612), (820, 820, 113, 458, 623), (862, 862, 118, 457, 631), (893, 893, 120, 456, 637, 13)]),
    dict(id=28, file='cibernetico.jpg', name='Voltio', wear=True, near=(478, 26), hem=497, collar='high', nape=True, odd=True, asym=True, bare=True, metal='L', boots=4, cyber=True, rings=[440, 468], ankles=[852, 868],
         torso={266: 80, 300: 84, 345: 85, 385: 85, 425: 85, 465: 86, 497: 85, 505: 80, 540: 86, 581: 88}, front={246: 490, 266: 484, 300: 468, 360: 459, 440: 457, 494: 463, 540: 464, 581: 468}, back={262: 594, 300: 597, 345: 594, 385: 590, 425: 586, 465: 588, 494: 584, 525: 588, 581: 584},
         leg={578: (1, 88, 468, 584), 633: (4, 93, 470, 578), 665: (9, 94, 472, 568)}),
    dict(id=29, file='templario.jpg', name='Cruzada', wear=True, near=(496, 18), collar='gorget', nape=True, metal='LR', boots=2, tucked=640, rings=[345, 418, 470, 576], ankles=[], knight=True, robenear=(502, 574), under=(640, 672),
         torso={266: 78, 300: 79, 345: 78, 385: 76, 425: 75, 494: 75, 581: 74}, front={246: 490, 266: 480, 300: 467, 360: 459, 440: 458, 494: 461, 581: 474}, back={262: 594, 300: 597, 345: 594, 385: 588, 425: 583, 465: 581, 494: 582, 581: 580},
         leg={600: (2, 82, 476, 578), 700: (12, 84, 486, 572), 740: (16, 87, 488, 570), 792: (15, 80, 498, 580), 828: (18, 76, 504, 580), 868: (21, 72, 510, 576), 905: (26, 67, 512, 571)},
         robe=[(494, 494, 80, 464, 586), (530, 530, 86, 465, 589), (565, 565, 90, 467, 592), (600, 600, 94, 469, 594), (640, 645, 97, 472, 597), (675, 695, 100, 474, 600), (695, 742, 102, 476, 603)],
         panel=[(500, 48, 457), (560, 48, 456), (640, 48, 456), (720, 49, 457), (775, 49, 458), (806, 48, 459)]),
    dict(id=30, file='toxico.jpg', name='Cuarentena', wear=True, near=(502, 20), collar='down', nape=True, mask=True, boots=3, rings=[498, 512, 548], ankles=[812, 834, 850, 860, 884]),
    dict(id=31, file='vertebra.jpg', name='Vértebra', wear=True, near=(478, 30), spine=True, boots=1, rings=[432, 452, 470], ankles=[], front={246: 495, 266: 490, 300: 471, 345: 458, 385: 460, 425: 465, 494: 465, 555: 465, 581: 471}, back={262: 592, 300: 596, 345: 593, 385: 588, 425: 584, 494: 584, 530: 591, 555: 590, 581: 582}),
    dict(id=32, file='reina.jpg', name='Lentejuela', wear=True, extra='queen', near=(500, 22), wrap=95, sleeve=395, arm={300: (62, 125), 345: (70, 126), 395: (85, 134)}, tucked=934, under=(640, 672), robenear=(0, 575), boots=0,
         box={'xS': (424, 14, 238, 258, .55, 354, 186), 'xB': (694, 14, 282, 290, .54, 354, 334), 'xF': (84, 14, 222, 110, .38, 426, 96)}, keep=[(424, 14, 90, 82), (520, 14, 142, 280), (90, 14, 55, 250), (240, 14, 100, 250), (694, 14, 282, 292)],
         torso={266: 76, 300: 79, 345: 84, 385: 78, 425: 67, 465: 70, 494: 75, 581: 80}, front={246: 495, 266: 488, 300: 464, 340: 440, 370: 452, 392: 462, 440: 466, 494: 466, 581: 468}, back={262: 594, 300: 597, 345: 594, 385: 588, 440: 582, 494: 582, 581: 588},
         robe=[(494, 494, 77, 463, 584), (530, 530, 86, 464, 591), (565, 565, 90, 465, 591), (600, 600, 89, 466, 584), (640, 640, 85, 470, 577), (680, 680, 79, 475, 572), (712, 722, 77, 479, 574), (724, 756, 76, 481, 577)],
         shoe=[(574, 32, 60, 926, 956), (555, 30, 62, 928, 966), (530, 28, 68, 946, 978), (505, 28, 80, 960, 1002), (480, 32, 92, 965, 1003), (464, 42, 86, 972, 1000)]),
    dict(id=33, file='hippie.jpg', name='Incienso', wear=True, nape=31, extra='hippie', near=(478, 34), hem=530, bare=True, boots=0, ankles=[868, 890, 904, 916], keep=[(150, 134, 86, 36)]),
    dict(id=34, file='rasta.jpg', name='Sosiego', wear=True, extra='rasta', near=(486, 26), hem=566, collar='shirt', cuff=948, bare=True, back={262: 590, 300: 594, 385: 586, 440: 586, 494: 590, 566: 597}, box={'xS': (430, 28, 246, 200, .62, 354, 186)}, keep=[(430, 28, 246, 200)]),
    dict(id=35, file='pollo.jpg', name='Corral', wear=True, extra='chicken', near=(470, 40), hood=True, ankles=[800, 814, 826], dab=[(126, 68, 40, 38, 163, 72), (220, 68, 40, 38, 218, 72)], box={'hF': (118, 10, 150, 230, .77, 2, 2), 'hS': (410, 10, 196, 230, .77, 134, 2), 'hB': (760, 10, 150, 230, .77, 290, 2)},
         back={262: 592, 300: 598, 345: 597, 385: 588, 425: 585, 465: 588, 494: 592, 540: 592, 581: 584}, shoe=[(577, 30, 62, 950, 992), (560, 28, 68, 934, 996), (530, 28, 70, 936, 997), (505, 32, 70, 950, 997), (490, 38, 68, 962, 994)]),
    dict(id=36, file='futbol.jpg', name='Penalti', wear=True, nape=True, near=(504, 10), sleeve=386, hem=494, shorts=True, bare=True, boots=1),
    dict(id=37, file='kawaii.jpg', name='Peluche', wear=True, extra='kawaii', near=(481, 17), nape=True, plain=True, hem=486, shorts=True, bare=True, boots=4, rings=[556, 580], back={262: 592, 300: 598, 345: 598, 385: 597, 440: 592, 486: 584, 581: 582}, box={'xS': (594, 262, 82, 204, .7, 354, 186), 'xB': (755, 272, 160, 214, .8, 354, 332)}),
    dict(id=38, file='baloncesto.jpg', name='Rebote', wear=True, nape=True, near=(478, 34), hem=505, odd=True, asym=True, bare=True, boots=4, ankles=[868, 888, 900]),
    dict(id=39, file='quimico.jpg', name='Alambique', wear=True, nape=True, extra='specs', near=(478, 34), collar='shirt', cuff=942, bare=True),
    dict(id=40, file='capucha.jpg', name='Bostezo', wear=True, nape=True, near=(510, 7), hem=588, collar='down', low=238, bare=True, boots=4),
    dict(id=41, file='crupier.jpg', name='Farol', wear=True, nape=True, extra='dealer', near=(508, 8), collar='shirt', cuff=942, bare=True),
    dict(id=42, file='rapero.jpg', name='Quilates', wear=True, extra='rapper', near=(506, 12), hem=600, collar='puffer', bare=True, boots=5, box={'xS': (580, 122, 56, 34, .9, 354, 186)}),
    dict(id=43, file='culturista.jpg', name='Tableta', wear=True, nape=True, near=(476, 26), bare=True, boots=0),
    dict(id=44, file='luchador.jpg', name='Asalto', wear=True, nape=True, near=(476, 26), wrap=45, shorts=True, odd=True, asym=True, boots=0),
    dict(id=45, file='bailarina.jpg', name='Puntillas', wear=True, nape=True, extra='tutu', near=(478, 26), bare=True, boots=0, sleeve=2000, arm={300: (62, 125), 345: (70, 126), 400: (87, 134), 428: (95, 138), 452: (99, 146), 484: (102, 150), 530: (117, 152), 566: (127, 154)}, box={'tF': (8, 470, 370, 156, .42, 354, 186), 'tB': (658, 470, 356, 156, .43, 354, 254)}, patch=[(8, 472, 104, 154), (274, 472, 104, 154), (658, 472, 98, 154), (914, 472, 98, 154), (100, 582, 184, 46), (744, 586, 180, 42)], dab=[(108, 562, 168, 58, 192, 440), (752, 566, 168, 56, 836, 460), (456, 570, 42, 50, 480, 440)],
         torso={470: 74, 494: 78, 540: 86, 581: 80}, front={246: 495, 300: 474, 345: 462, 385: 465, 465: 466, 494: 465, 581: 470}, back={262: 592, 300: 596, 385: 587, 465: 581, 494: 582, 540: 590, 581: 582}),
    dict(id=46, file='camionero.jpg', name='Gasoil', wear=True, nape=True, extra='trucker', near=(478, 34), collar='shirt', odd=True, asym=True, bare=True, boots=4, ankles=[868, 886, 900], dab=[(210, 197, 20, 14, 222, 214)], box={'xS': (382, 94, 100, 40, .9, 354, 186)}, keep=[(382, 94, 100, 40)]),
    dict(id=47, file='granjero.jpg', name='Barbecho', wear=True, nape=True, extra='straw', near=(508, 14), bare=True, boots=0, ankles=[868, 890, 904, 914], dab=[(548, 118, 60, 50, 556, 172)], patch=[(252, 360, 86, 28), (270, 386, 68, 28)], box={'xF': (52, 28, 266, 142, .56, 354, 186), 'xS': (440, 18, 160, 130, .56, 354, 268), 'xB': (698, 28, 272, 146, .56, 354, 344)}),
    dict(id=48, file='narciso.jpg', name='Beta', glitch='beta.png'),
]
TOP, SOLE, HEIGHT = 38, 1000, 1.82; K = HEIGHT / (SOLE - TOP); CF, CS, CB = 192.5, 532, 835.5  # escala y eje del cuerpo en cada vista
BONES = ['hips', 'spine', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'fingL', 'fingR']; B = {n: i for i, n in enumerate(BONES)}
# Coordenadas de la lámina: d, distancia al eje en la vista de frente (hacia la derecha del personaje, que mira a -Z); v, altura; s, columna en la vista de lado
def pos(d, v, s): return np.array([d * K, (SOLE - v) * K, (s - CS) * K])

# --- anillos: v, borde interior y exterior de frente (d), delante y detrás de lado (s) y a qué huesos sigue
TORSO = [(178, 33, 505, 556, {'head': 1}), (204, 36, 497, 565, {'head': .9, 'chest': .1}), (229, 40, 491, 574, {'head': .4, 'chest': .6}), (246, 62, 495, 583, {'chest': 1}), (266, 76, 490, 591, {'chest': 1}), (300, 77, 475, 596, {'chest': 1}), (345, 80, 463, 594, {'chest': 1}), (385, 76, 466, 588, {'chest': .5, 'spine': .5}), (425, 69, 468, 583, {'spine': 1}), (465, 73, 467, 581, {'spine': .5, 'hips': .5}), (494, 77, 465, 582, {'hips': 1}), (540, 87, 464, 590, {'hips': 1}), (582, 80, 470, 582, {'hips': 1})]
ARM = [(254, 62, 82, 524, 580, {'chest': .6, 'uarm': .4}), (268, 58, 107, 512, 589, {'chest': .25, 'uarm': .75}), (298, 62, 125, 508, 590, {'uarm': 1}), (345, 70, 126, 523, 588, {'uarm': 1}), (400, 87, 134, 532, 585, {'uarm': 1}), (428, 95, 138, 540, 587, {'uarm': .7, 'farm': .3}), (452, 99, 146, 540, 588, {'uarm': .25, 'farm': .75}), (484, 102, 150, 535, 582, {'farm': 1}), (530, 117, 152, 529, 571, {'farm': 1}), (566, 127, 154, 525, 558, {'farm': .75, 'hand': .25}), (588, 122, 157, 511, 559, {'hand': 1}), (628, 134, 160, 504, 562, {'hand': 1})]
LEG = [(530, 8, 72, 474, 576, {'hips': .6, 'thigh': .4}), (578, 1, 91, 466, 584, {'hips': .15, 'thigh': .85}), (633, 4, 92, 468, 578, {'thigh': 1}), (634, 12, 82, 486, 571, {'thigh': 1}), (695, 18, 76, 494, 563, {'thigh': 1}), (738, 22, 73, 498, 559, {'thigh': .85, 'shin': .15}), (762, 21, 75, 499, 564, {'thigh': .45, 'shin': .55}), (792, 17, 79, 500, 578, {'thigh': .05, 'shin': .95}), (828, 20, 76, 508, 577, {'shin': 1}), (868, 27, 68, 514, 573, {'shin': 1}), (904, 31, 62, 517, 569, {'shin': .85, 'foot': .15}), (936, 29, 68, 510, 571, {'shin': .4, 'foot': .6}), (962, 27, 72, 505, 575, {'foot': 1})]
FOOT = [(577, 28, 63, 962, 994), (560, 26, 70, 938, 998), (520, 26, 76, 938, 1000), (490, 28, 84, 955, 1000), (462, 33, 98, 967, 1000), (443, 38, 97, 978, 999)]  # s, bordes de frente, arriba y abajo
HEAD = [(40, 16, 495, 539), (50, 36, 470, 561), (64, 51, 456, 576), (84, 58, 446, 584), (108, 59, 441, 586), (130, 59, 440, 584), (141, 58, 444, 581), (160, 55, 447, 573), (177, 49, 448, 561), (194, 45, 449, 551), (208, 39, 452, 537), (221, 29, 452, 514), (233, 16, 459, 490)]
JOINTS = {'hips': (0, 500, 524), 'spine': (0, 435, 525), 'chest': (0, 340, 530), 'head': (0, 196, 527), 'uarm': (96, 286, 551), 'farm': (118, 440, 563), 'hand': (140, 572, 541), 'fing': (147, 630, 534), 'thigh': (45, 545, 526), 'shin': (48, 762, 531), 'foot': (47, 938, 542)}; TIP = (130, 672, 532)

class Sheet:
    """La lámina y la textura que sale de ella: arriba, las tres cabezas; abajo, los tres cuerpos."""
    SIZE = 512; E = 4  # E: lo que se mete hacia dentro para no coger el contorno negro
    BOX = {'hF': (118, 34, 150, 206, .86), 'hS': (416, 34, 176, 206, .86), 'hB': (760, 34, 150, 206, .86), 'F': (26, 196, 334, 810, .4), 'S': (430, 196, 176, 810, .4), 'B': (668, 196, 334, 810, .4), 'mS': (486, 570, 86, 112, .8)}  # recorte: u, v, ancho, alto y escala
    AT = {'hF': (2, 2), 'hS': (134, 2), 'hB': (290, 2), 'F': (2, 184), 'S': (140, 184), 'B': (216, 184), 'mS': (424, 2)}
    @staticmethod
    def outline(g):
        """La silueta de los tres cuerpos: todo lo que no se alcanza desde fuera."""
        bg = np.median(np.concatenate([g[:, :12].reshape(-1, 3), g[:, -12:].reshape(-1, 3)]), 0); bar = cv2.dilate((np.abs(g - bg).max(2) > 26).astype(np.uint8), np.ones((3, 3), np.uint8)); m = np.zeros((g.shape[0] + 2, g.shape[1] + 2), np.uint8); m[1:-1, 1:-1] = bar; q = bar.copy(); cv2.floodFill(q, m, (3, 3), 2)
        n, lab, st, _ = cv2.connectedComponentsWithStats((cv2.dilate((q == 2).astype(np.uint8), np.ones((3, 3), np.uint8)) == 0).astype(np.uint8)); return np.isin(lab, [i for i in range(1, n) if st[i, 4] > 5000]).astype(np.uint8)
    def front(s, v, left=False): d = np.flatnonzero(np.diff(np.r_[0, s.sil[int(v), 192:385][::-1] if left else s.sil[int(v), :193], 0])); return list(zip(d[::2], d[1::2]))
    def side(s, v): z = np.flatnonzero(s.sil[int(v), 410:640]) + 410; return int(z[0]), int(z[-1])
    def __init__(s, o, half=False):
        g = cv2.imread(os.path.join(SRC, o['file'])); box = np.ones((3, 3), np.uint8); s.sil = sil = s.outline(g); dark = g.max(2); first = g.copy() if any(k[0] == 't' for k in o.get('box', {})) else None; more = o.get('box', {}); s.BOX, s.AT = {**s.BOX, **{k: b[:5] for k, b in more.items()}}, {**s.AT, **{k: b[5:] for k, b in more.items()}}
        if o.get('patch'):
            clean = cv2.imread(os.path.join(SRC, BODIES[0]['file']))
            for u, v, w, h in o['patch']: g[v:v + h, u:u + w] = clean[v:v + h, u:u + w]
            dark = g.max(2)
        for u, v, w, h, u0 in o.get('copy', []): g[v:v + h, u:u + w] = g[v:v + h, u0:u0 + w].copy(); dark = g.max(2)
        for u, v, w, h, u1, v1 in o.get('dab', []): cv2.ellipse(g, (u + w // 2, v + h // 2), (w // 2, h // 2), 0, 0, 360, [int(x) for x in g[v1, u1]], -1); dark = g.max(2)
        def thin(n): return cv2.erode(sil, box, iterations=n)
        rim = thin(9) == 0; bad = (rim & (dark < 118)) | (dark < 45); ok = thin(3)  # fuera el contorno negro
        if o.get('wear'):  # con ropa oscura no se puede saber por el color: se mete un poco más hacia dentro
            skin = np.zeros_like(sil, bool); skin[112:236] = True; skin[570:682, :90] = skin[570:682, 300:360] = skin[570:682, 670:725] = skin[570:682, 945:1000] = skin[570:682, 486:566] = bool(o.get('bare')); bad &= skin; ok = np.where(skin, ok, thin(5)).astype(np.uint8)
            if o.get('mask'): bad[:240] = False
            if o.get('spine'): bad[186:240] = False
            if o.get('hat'): bad[:152] = False; bad[118:152, 145:240] = (dark < 45)[118:152, 145:240]
            if o.get('collar') in ('high', 'stand', 'gorget'): bad[182:236, 100:150] = bad[182:236, 236:290] = bad[182:236, 500:600] = bad[182:236, 750:930] = False
        for u, v, w, h in o.get('keep', []): bad[v:v + h, u:u + w] = False
        ok[bad] = 0
        for u, v, w, h in ((142, 118, 100, 42), (162, 180, 68, 26), (450, 122, 45, 34), (451, 186, 34, 20)): ok[v:v + h, u:u + w] |= thin(2)[v:v + h, u:u + w]  # los ojos y la boca sí llevan negro
        def fill(g, ok):  # cada hueco, del color bueno más cercano; y más oscura y con más color: a pleno sol, la piel tan clara se quema
            _, l2 = cv2.distanceTransformWithLabels(1 - ok, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ids = np.zeros(l2.max() + 1, np.int64); ys, xs = np.where(ok > 0); ids[l2[ys, xs]] = ys * g.shape[1] + xs; far = cv2.distanceTransform(1 - ok, cv2.DIST_L2, 5) > 16; g = g.reshape(-1, 3)[ids[l2]].reshape(g.shape); g[far] = 150
            grey = g.mean(2, keepdims=True); return np.clip((grey + (g - grey) * 1.45) * .76, 0, 255).astype(np.uint8)
        if first is not None: first = fill(first, thin(3))
        palm, ok2 = g.copy(), ok.copy(); z = palm[570:682, 480:572].astype(int)
        if o.get('bare'): ok2[570:682, 480:572] &= ((z.max(2) > 125) & (z[..., 2] > z[..., 0] - 8)).astype(np.uint8)  # la mano, sin el pantalón que tiene detrás
        if o.get('metal'): ok2[570:682, 480:572] = ok[570:682, 480:572] & ((z.max(2) > 88) & (z.max(2) - z.min(2) < 42)).astype(np.uint8)
        if o.get('mask'): ok2[570:682, 480:572] = ok[570:682, 480:572] & (z.max(2) < 105).astype(np.uint8)  # guantes negros sobre el traje
        palm = fill(palm, ok2)
        g[628:682, 480:572] = g[682:736, 480:572][::-1]; ok[628:682, 480:572] = ok[682:736, 480:572][::-1]  # de lado, los dedos tapan el muslo
        if o.get('stripe'): g[570:682, 480:590] = g[682:794, 480:590][::-1]; ok[570:682, 480:590] = ok[682:794, 480:590][::-1]  # y la franja del costado
        if o.get('under'): a, b = o['under']; g[a:b, 480:606] = g[b:2 * b - a, 480:606][::-1]; ok[a:b, 480:606] = ok[b:2 * b - a, 480:606][::-1]
        g = fill(g, ok)
        if o.get('spine'): g[246:] = np.clip(g[246:] * 1.35, 0, 255); palm = np.clip(palm * 1.35, 0, 255).astype(np.uint8)  # traje casi negro: que se distinga en lo oscuro
        if o.get('glitch') and half: g, palm = s.glitch(cv2.imread(os.path.join(SRC, o['glitch'])), cv2.imread(os.path.join(SRC, o['file'])), g, palm, thin(4))
        s.tex = np.full((s.SIZE, s.SIZE, 3), 150, np.uint8)
        for k, (u, v, w, h, z) in s.BOX.items(): r = cv2.resize((palm if k == 'mS' else first if k[0] == 't' else g)[v:v + h, u:u + w], (round(w * z), round(h * z)), interpolation=cv2.INTER_AREA); x, y = s.AT[k]; h2 = min(r.shape[0], s.SIZE - y); s.tex[y:y + h2, x:x + r.shape[1]] = r[:h2]
    @staticmethod
    def glitch(b, a, g, palm, ok):
        """Lo que cambia de una lámina a otra se pone tal cual sobre la buena, con sus negros. De lado, la mano también en malla, como de frente."""
        hand = np.zeros(ok.shape, np.uint8); z = b[566:682, 480:572].astype(int); m = cv2.morphologyEx(((z.max(2) > 90) & (z.max(2) - z.min(2) < 48)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(m); hand[566:682, 480:572] = lab == 1 + int(np.argmax(st[1:, 4]))
        line = cv2.dilate((a.max(2) < 70).astype(np.uint8), np.ones((2, 2), np.uint8)); line[[*range(584, 682, 17), *range(585, 682, 17)]] = 1; b = b.copy(); b[hand > 0] = (0, 0, 0); b[(hand & line) > 0] = (52, 236, 60)
        d = (np.abs(b.astype(int) - a).max(2) > 48).astype(np.uint8); d = cv2.morphologyEx(cv2.morphologyEx(d, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8)) > 0
        _, l = cv2.distanceTransformWithLabels(1 - ok, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ids = np.zeros(l.max() + 1, np.int64); ys, xs = np.where(ok > 0); ids[l[ys, xs]] = ys * b.shape[1] + xs; full = (b.reshape(-1, 3)[ids[l]].reshape(b.shape) * .88).astype(np.uint8); d |= d.reshape(-1)[ids[l]].reshape(d.shape)
        g, palm = g.copy(), palm.copy(); g[d] = full[d]; h = np.zeros(d.shape, bool); h[566:690, 478:576] = True; q = np.full(b.shape, 0, np.uint8); q[line > 0] = (46, 208, 53); palm[h] = q[h]; return g, palm
    def uv(s, view, u, v): x, y, w, h, z = s.BOX[view]; a, b = s.AT[view]; return ((a + min(max(u - x, 1), w - 1) * z) / s.SIZE, (b + min(max(v - y, 1), h - 1) * z) / s.SIZE)

class Body:
    def __init__(s, sheet, ears=False): s.t = sheet; s.ears = ears; s.V, s.N, s.UV, s.WT, s.I = [], [], [], [], []
    def face(s, pts, nrm, uvs, wts, out):
        a, b, c = pts; n = np.cross(b - a, c - a)
        if np.linalg.norm(n) < 1e-10: return
        o = [0, 1, 2] if n @ out > 0 else [0, 2, 1]
        for i in o: s.V.append(pts[i]); s.N.append(nrm[i]); s.UV.append(uvs[i]); s.WT.append(wts[i])
        k = len(s.V); s.I.append((k - 3, k - 2, k - 1))
    @staticmethod
    def wt(ring, j): return ring[2][j] if isinstance(ring[2], list) else ring[2]
    def tube(s, rings, side, seg, uvmap, cap=(True, True)):
        """rings: puntos del contorno de cada anillo, sus datos para la textura y sus pesos. uvmap(datos, cara) da la textura."""
        P = [r[0] for r in rings]; n = len(P); cen = [p.mean(0) for p in P]; N = []
        for i in range(n):  # normales suaves
            a, b = P[max(0, i - 1)], P[min(n - 1, i + 1)]; q = []
            for j in range(seg): t = P[i][(j + 1) % seg] - P[i][j - 1]; w = b[j] - a[j]; m = np.cross(t, w); m = m if m @ (P[i][j] - cen[i]) > 0 else -m; q.append(m / (np.linalg.norm(m) + 1e-9))
            N.append(q)
        for i in range(n - 1):
            for j in range(seg):
                k = (j + 1) % seg; quad = [(i, j), (i, k), (i + 1, k), (i + 1, j)]; pts = [P[a][b] for a, b in quad]; out = sum(pts) / 4 - (cen[i] + cen[i + 1]) / 2; nn = sum(N[a][b] for a, b in quad); view = uvmap(None, nn / np.linalg.norm(nn), rings[i][1][0][1]); uvs = [uvmap(rings[a][1][b], view, 0) for a, b in quad]
                for tri in ((0, 1, 2), (0, 2, 3)): s.face([pts[x] for x in tri], [N[quad[x][0]][quad[x][1]] for x in tri], [uvs[x] for x in tri], [s.wt(rings[quad[x][0]], quad[x][1]) for x in tri], out)
        for i, on, sg in ((0, cap[0], 1), (n - 1, cap[1], -1)):
            if not on: continue
            o = cen[i] - cen[i + (1 if i == 0 else -1)]; o /= np.linalg.norm(o) + 1e-9; view = uvmap(None, o, rings[i][1][0][1]); U = [uvmap(d, view, 0) for d in rings[i][1]]; c = tuple(np.mean(U, 0))
            for j in range(seg): k = (j + 1) % seg; s.face([cen[i], P[i][j], P[i][k]], [o] * 3, [c, U[j], U[k]], [s.wt(rings[i], j)] * 3, o)

def circle(seg, power, turn=.5):
    """Contorno redondeado y algo cuadrado, de -1 a 1: (ancho, fondo). El primer lado mira hacia delante."""
    r = []
    for j in range(seg): a = 2 * math.pi * (j + turn) / seg; c, q = math.sin(a), -math.cos(a); r.append((math.copysign(abs(c) ** (2 / power), c), math.copysign(abs(q) ** (2 / power), q)))
    m = max(abs(x) for x, _ in r); z = max(abs(y) for _, y in r); return [(x / m, y / z) for x, y in r]
def named(w, side): return {(k if k in BONES else k + side): v for k, v in w.items()}

def at(rows, v):
    """Un anillo a cualquier altura, entre los dos más cercanos."""
    if v <= rows[0][0]: return (v, *rows[0][1:])
    for a, b in zip(rows, rows[1:]):
        if v <= b[0]: k = (v - a[0]) / (b[0] - a[0]); return (v, *[x + (y - x) * k for x, y in zip(a[1:-1], b[1:-1])], {n: a[-1].get(n, 0) * (1 - k) + b[-1].get(n, 0) * k for n in {*a[-1], *b[-1]}})
    return (v, *rows[-1][1:])
def table(t, v): k = sorted(t); return [float(np.interp(v, k, [np.atleast_1d(t[q])[i] for q in k])) for i in range(len(np.atleast_1d(t[k[0]])))]

def fit(o, sheet, base):
    """Los anillos de una ropa: los del muñeco, llevados al contorno de su lámina."""
    def torso(v):
        q = at(TORSO, v); h, f, k = q[1:4]
        if v >= 262:
            (a, b), (c, d) = sheet.side(v), base.side(v)
            if 'front' in o and v >= min(o['front']): a = table(o['front'], v)[0]
            if 'back' in o: b = table(o['back'], v)[0]
            f += a - c; k += b - d
        if 'torso' in o and v >= 262: h = table(o['torso'], v)[0]
        elif v >= 392: l = sheet.front(v); h = CF - l[-1][0] if len(l) > 1 or v > 580 else h
        return (v, h, f, k, q[4])
    def arm(v, left=False):
        q = at(ARM, v); a, b, f, k = q[1:5]; l, m = sheet.front(v, left), base.front(v, left); a0, b0 = a, b
        if 'arm' in o and (o.get('collar') == 'high' or v < o['sleeve']): a, b = table(o['arm'], max(v, 300) if v < 300 and o.get('collar') != 'high' else v) if v > 290 or o.get('collar') == 'high' else (a, b)
        elif v > 262: b += m[0][0] - l[0][0]; a += m[0][1] - l[0][1] if v >= 392 and len(l) > 1 and len(m) > 1 else 0
        g = ((b - b0) + (a0 - a)) / 2; return (v, a, b, f - g, k + g, q[5])
    def leg(v):
        q = at(LEG, v); a, b, f, k = q[1:5]
        if v < o.get('tucked', 0): return (v, a, b, f, k, q[5]) if v > max(o.get('hem', 0), *(x[1] for x in o.get('robe', [(0, 0)]))) + 14 else (v, max(1, a), min(b, 80), max(f, 480), min(k, 576), q[5])
        if v <= max(o.get('leg', [0])): return (v, *table(o['leg'], v), q[5])
        if v < o.get('apron', 0): return (v, max(1, a - 1), b, f + 4, k + 3, q[5])
        if v > 570:
            l = [x for x in sheet.front(v) if x[1] > 145][-1]; (c, d), (e, g) = sheet.side(v), base.side(v); a, b = max(1, CF - l[1]), min(CF - l[0], 108); f += c - e; k = min(k + d - g, 594) if v < 633 or v > 640 else min(d, 594)
            if v < o.get('hem', 0) + 14 and o['hem'] > 610 or v < o.get('hem', 0) - 10 and o['hem'] > 590: b, f, k = min(b, 84), max(f, 474), min(k, 580)  # tapada por el faldón
            if ('ankles' in o or o.get('sock')) and v > 880: f = max(f, q[3] - 6)  # de lado, por delante asoma el otro pie
        return (v, a, b, f, k, q[5])
    hem, cuff, sl = o.get('hem'), o.get('cuff'), o.get('sleeve'); T = [178, 204, 229, 246, 266, 300, 345, 385, 425, 465, 494, 525, 555, 581]
    if hem: T = [v for v in T if abs(v - hem) > 9 and not (hem > 570 and v > hem)] + [hem] + ([hem + 3] if hem < 570 else [])
    T += o.get('more', []); rows = [torso(v) for v in sorted(T)]
    if hem and hem < 570: rows = [(v, h + 3, f - 2, k + 2, w) if v == hem else (v, h, f, k, w) for v, h, f, k, w in rows]  # el bajo, un poco por fuera
    A = [254, 268, 298, 345, 400, 428, 452, 484, 530, 566, 588, 628]
    if o.get('rings'): A = sorted([v for v in A if all(abs(v - q) > 9 for q in o['rings'])] + o['rings'])
    if sl and sl < 600: A = sorted([v for v in A if abs(v - sl) > 9] + [sl - 8, sl + 5])
    if o.get('arm') and o.get('collar') == 'high': A = [254, 268, 300, 345, 400, 428, 452, 484, 530, 560, 584, 588, 628]
    L = [530, 578, 600, 634, 660, 695, 738, 762, 792, 828, 868, 904, 934, 962]
    if cuff: L = [v for v in L if v < cuff - 8] + [cuff - 2]
    if o.get('ankles'): L = sorted([v for v in L if all(abs(v - q) > 7 for q in o['ankles'])] + o['ankles'])
    if o.get('shorts'): L = sorted([*L, 629])
    legs = [at(LEG, v) if v == 634 and o.get('shorts') else leg(v) if v > 570 else at(LEG, v) for v in L]
    if cuff: legs += [at(LEG, cuff + 1), at(LEG, 962)]
    else: legs[-1] = at(LEG, 962)
    arms = [arm(v) if v < 590 else at(ARM, v) for v in A]
    if o.get('asym'): o['_left'] = [arm(v, True) if v < 590 else at(ARM, v) for v in A]
    if o.get('arm') and o.get('collar') == 'high': arms[-2:] = [at(ARM, 588), at(ARM, 628)]
    return rows, arms, legs

def sway(x, f):
    """Pesos de un faldón: cada lado sigue a su muslo."""
    t = min(1, max(0, .5 + x * .8)); return {'hips': 1 - f, 'thighR': f * t, 'thighL': f * (1 - t)}
def limb(body, rows, side, seg, power, sidemap=None, turn=.5, tidy=lambda x, v, view: (x, v), flat=lambda v: False, wrap=False, drape=0, behind=0, wrapin=(0, 2000), wrapside=0):
    """Brazo, pierna o torso (side=''). Cada fila: v, bordes de frente, bordes de lado y pesos."""
    t, sg, e, c = body.t, {'R': 1, 'L': -1, '': 1}[side], Sheet.E, circle(seg, power, turn); rings = []
    for v, a, b, f, k, w in rows:
        m, h, z, q = (a + b) / 2, (b - a) / 2, (f + k) / 2, (k - f) / 2; pts, data = [], []
        for x, y in c: pts.append(pos(sg * (m + h * x), v, z + q * y)); data.append((sg * (m + max(1, h - e) * x), v, z + max(1, q - e) * y, (y + 1) / 2, sg * m, wrap if side == '' else 95 if wrapin[1] < 2000 else h * 1.3))
        rings.append((np.array(pts), data, [sway(x, min(.6, (v - 575) / 60)) for x, _ in c] if drape and v > 580 else named(w, side)))
    def uvmap(d, view, h):
        if d is None: return ('W' if wrap and wrapin[0] <= h < wrapin[1] and view[0] * wrapside >= 0 else 'S') if abs(view[0]) > (.72 if wrapin[1] == 2000 else .5) and not flat(h) else 'F' if view[2] < 0 and h >= behind else 'B'  # flat: a esa altura, nada de lado; behind: hasta ahí, por delante lo tapa el delantal
        x, v, z, y, m0, turned = d; x, v = tidy(x, v, view)
        if view == 'W': return t.uv('F', CF - x + math.copysign(max(0, y - .15) * turned, x - m0), v)  # la tela del delantero da la vuelta por el costado
        if view == 'S': return t.uv('S', sidemap(v, z, y) if sidemap else z, v)
        return t.uv('F', CF - x, v) if view == 'F' else t.uv('B' if v > 200 else 'hB', CB + x, v)
    body.tube(rings, side, seg, uvmap)

def ball(body, d, v, s, r, bone, view='F', seg=8, src=None):
    """Bola pintada con lo que tiene delante: la nariz y los botones del payaso."""
    R = [(np.array([pos(d + r * math.sin(a) * math.sin(2 * math.pi * j / seg), v - r * math.cos(a), s - r * math.sin(a) * math.cos(2 * math.pi * j / seg)) for j in range(seg)]), [(d + .8 * r * math.sin(a) * math.sin(2 * math.pi * j / seg), v - .8 * r * math.cos(a)) for j in range(seg)], bone) for a in (.35, .95, 1.57, 2.19, 2.79)]
    body.tube(R, '', seg, lambda p, w, h: 'F' if p is None else body.t.uv(view, (src[0] if src else CF - d) - (p[0] - d), (src[1] if src else v) + p[1] - v))
def head(body, hat=False, clown=False, tail=False, brow=0, hood=False, bald=False):  # tail: por detrás cuelga la cola del gorro y ahí la nuca lleva la piel de al lado; brow: lo de más arriba, tapado por las gafas, sale de la frente
    t, e, seg = body.t, 3, 12; c = circle(seg, 2.5, 0); rings = []
    for v, h, f, k in HEAD:
        if hat and v < 100: h, f, k, v = h - 5, f + 6, k - 6, v + 5
        if hood: h, k = h + (5 if v < 185 else 9), k + (12 if 60 < v < 90 else 5)
        z, q = (f + k) / 2, (k - f) / 2; pts = [pos(h * x, v + (3 if v < 60 else 0) * (abs(y) ** 2), z + q * y) for x, y in c]; rings.append((np.array(pts), [(max(1, h - e) * x, v + (4 if v < 45 else 0), z + max(1, q - e) * y) for x, y in c], {'head': 1}))
    def uvmap(d, view, at):
        if d is None: return 'hS' if abs(view[0]) > .78 else 'hF' if view[1] > .8 else 'hF' if view[2] < 0 else 'hB'
        x, v, z = d
        if tail and view == 'hB' and v > 150: x = max(34, abs(x))
        if view == 'hF' and v < brow: v = brow
        if view == 'hF' and v < 62 and bald: return t.uv('hB', CB + x * .5, 76)  # la coronilla, sin las hojas
        return t.uv('hS', max(z, (503 if hood else 485) if v > 112 else 0), min(max(v, 56), 212)) if view == 'hS' else t.uv('hF', CF - x, max(v, 56)) if view == 'hF' else t.uv('hB', CB + x, min(max(v, 56), 182))
    body.tube(rings, '', seg, uvmap)
    H = {'head': 1}; F = lambda x, v: t.uv('hF', CF - x, v); D = lambda s, v: t.uv('hS', s, v)
    for g in () if clown else (1, -1):
        # nariz: caballete, punta, aleta y base; de lado sale de la vista de lado y el caballete, de la de frente
        r0, r1, r2, tip, low = (0, 131, 441), (0, 148, 434), (0, 168, 425), (0, 179, 422), (0, 187, 428); a0, a1, a2, a3 = (7, 134, 446), (10, 152, 447), (17, 168, 450), (15, 180, 452); far = (6, 186, 450)
        side = lambda p: D(min(p[2], 445) + (6 if p[1] > 160 and p[0] else 0) + 2, p[1]); front = lambda p: F(g * p[0], p[1])
        for tri, m in (((r0, r1, a0), front), ((r1, a1, a0), side), ((r1, r2, a1), side), ((r2, a2, a1), side), ((r2, tip, a2), side), ((tip, a3, a2), side), ((tip, low, a3), front), ((low, far, a3), front)):
            q = [pos(g * p[0], p[1], p[2]) for p in tri]; n = np.cross(q[1] - q[0], q[2] - q[0]); o = np.array([g * .6, -.8 if tri[0] is low or tri[1] is low else 0, -1.]); n = n if n @ o > 0 else -n; body.face(q, [n / np.linalg.norm(n)] * 3, [m(p) for p in tri], [H] * 3, o)
    if clown is True: ball(body, 0, 166, 434, 18, H, 'hF')
    for g in () if hood else (1, -1):
        # orejas: una placa abierta hacia fuera
        rim = [(57, 133, 526), (66, 131, 541), (70, 136, 547), (69, 158, 546), (62, 176, 536), (52, 175, 524)]; mid = (60, 153, 531)
        for i in range(6):
            tri = (mid, rim[i], rim[(i + 1) % 6]); q = [pos(g * p[0], p[1], p[2]) for p in tri]
            for o, m in ((np.array([g, 0, -.8]), lambda p: D(min(max(p[2], 526), 544), min(max(p[1], 134), 173))), (np.array([-g, 0, .8]), (lambda p: D(530, 170)) if body.ears else lambda p: t.uv('hB', CB + g * min(p[0], 65), min(max(p[1], 136), 172)))): body.face(q, [o / np.linalg.norm(o)] * 3, [m(p) for p in tri], [H] * 3, o)

def hand(body, side, own=False):  # own: es distinta de la que se ve de lado
    """Cuatro dedos y el pulgar; la palma mira al cuerpo."""
    t, sg = body.t, 1 if side == 'R' else -1; hd, fg = {'hand' + side: 1}, {'fing' + side: 1}
    def stick(rows, wts):  # rows: d, v, s, medio grueso (d) y medio ancho (s)
        c = circle(4, 4, .5); rings = [(np.array([pos(sg * (d + a * x), v, s + b * y) for x, y in c]), [(d + (a - 2) * x, v, s + (b - 2) * y) for x, y in c], w) for (d, v, s, a, b), w in zip(rows, wts)]
        body.tube(rings, side, 4, lambda d, view, at: ('S' if abs(view[0]) > .6 else 'F' if view[2] < 0 else 'B') if d is None else t.uv('F', CF - sg * 140, min(d[1], 640)) if view == 'S' and own else t.uv('mS', d[2], min(d[1], 662)) if view == 'S' else t.uv('F', CF - sg * d[0], d[1]) if view == 'F' else t.uv('B', CB + sg * d[0], d[1]))
    for s, end in ((511, 667), (526, 674), (542, 670), (556, 659)): m = 628 + (end - 628) * .5; stick([(147, 622, s, 9, 7), (143, m, s, 8, 6.5), (130, end, s, 6, 5.5)], [{'hand' + side: .6, 'fing' + side: .4}, fg, fg])
    stick([(135, 588, 517, 9, 9), (127, 608, 503, 8, 8), (120, 630, 495, 6, 6)], [hd] * 3)

def foot(body, side, big=0, shoe=None):
    t, sg = body.t, 1 if side == 'R' else -1; c = circle(6, 3, .5); rings = []
    for s, a, b, y0, y1 in shoe or FOOT:
        m, h = (a + b) / 2, (b - a) / 2 + big; s += (-big if s < 500 else big if s > 565 else 0); y0 -= big; pts, data = [], []
        for x, y in c: v = (y0 + y1) / 2 + (y1 - y0) / 2 * -y; pts.append(pos(sg * (m + h * x), v, s)); data.append((sg * (m + (h - 5) * x), v, s))
        rings.append((np.array(pts), data, {'foot' + side: 1}))
    def uvmap(d, view, at):
        if d is None: return 'S' if abs(view[0]) > .7 else 'F' if view[1] > 0 else 'X'
        x, v, s = d
        if view == 'S': return t.uv('S', min(max(s, 448), 570), min(max(v, 975 if s < 500 else 955), 992))
        if view == 'X': return t.uv('F', CF - x, 988)
        return t.uv('F', CF - x, min(992, 945 + (577 - s) / 134 * 48))  # el empeine, visto de frente
    body.tube(rings, side, 6, uvmap)

def shell(body, rings, bone, head=False, gap=0, seg=12, plain=None, box=None, brim=None, low=0):
    """Cuello o gorro: anillos inclinados (altura delante y detrás, medio ancho, delante y detrás de lado). gap: lados que quedan abiertos por delante."""
    t, c, R, p = body.t, circle(seg, 2.4, 0), [], box or ('h' if head else '')
    for v0, v1, h, f, k in rings:
        z, q = (f + k) / 2, (k - f) / 2; pts = [pos(h * x, v0 + (v1 - v0) * (y + 1) / 2, z + q * y) for x, y in c]; R.append((np.array(pts), [((h - 5) * x, v0 + (v1 - v0) * (y + 1) / 2, z + (q - 5) * y) for x, y in c], bone))
    def uvmap(d, view, h):
        if d is None: return 'X' if brim and h == rings[-2][0] else 'W' if brim and h in brim[1] else 'S' if abs(view[0]) > .62 else 'F' if view[2] < 0 or view[1] > .85 else 'B'
        x, v, z = d
        if view in 'XW': return t.uv(p + 'S', *brim[0]) if view == 'X' else t.uv(p + 'B', CB + x * .85, 152 + (z - 505) * .09)  # el ala, por debajo y por encima
        return t.uv(p + 'S', *(plain or (z, v))) if view == 'S' else t.uv(p + 'F', CF - x, v) if view == 'F' else t.uv(p + 'B', CB + x, max(v, low))
    n = len(body.I); body.tube(R, '', seg, uvmap, cap=(head, False))
    if gap: body.I[n:] = [q for i, q in enumerate(body.I[n:]) if gap <= i // 2 % seg < seg - gap]
def rod(body, path, size, uvs, w, view='F', n=0):
    """Barra de cuatro caras (o de n) por una serie de puntos (d, v, s)."""
    P = [pos(*p) for p in path]; R = []
    for i, p in enumerate(P):
        a = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; a /= np.linalg.norm(a); b = np.array([1., 0, 0] if abs(a[0]) < .98 else [0, 1., 0]); e = np.cross(a, b); e /= np.linalg.norm(e); b = np.cross(e, a); r = size[i] * K
        if n: R.append((np.array([p + (b * math.cos(2 * math.pi * j / n) + e * math.sin(2 * math.pi * j / n)) * r for j in range(n)]), [uvs[i]] * n, w[i] if isinstance(w, list) else w)); continue
        R.append((np.array([p + b * r + e * r, p + b * r - e * r, p - b * r - e * r, p - b * r + e * r]), [uvs[i]] * 4, w))
    body.tube(R, '', n or 4, lambda d, w, h: 'F' if d is None else body.t.uv(view, *d))
COLLARS = {'puffer': [(236, 186, 60, 478, 590), (232, 180, 72, 462, 602), (246, 206, 98, 446, 612), (272, 248, 94, 452, 606)], 'down': [(262, 212, 46, 486, 580), (252, 200, 58, 482, 598), (268, 218, 74, 476, 603), (288, 252, 78, 474, 599)], 'gorget': [(230, 187, 46, 489, 579), (252, 214, 55, 481, 588), (278, 244, 64, 474, 592)], 'tall': [(233, 205, 42, 497, 571), (241, 214, 46, 493, 576), (256, 238, 57, 489, 586)], 'fur': [(240, 208, 46, 490, 580), (254, 220, 61, 480, 593), (274, 244, 66, 476, 594)], 'wide': [(236, 204, 44, 494, 575), (254, 216, 56, 487, 580), (282, 230, 72, 482, 585)], 'stand': [(235, 194, 46, 480, 574), (256, 214, 60, 470, 583), (285, 250, 69, 466, 591)], 'shirt': [(238, 211, 43, 495, 577), (252, 226, 52, 488, 584), (268, 243, 60, 485, 588)], 'high': [(226, 181, 62, 478, 590), (246, 205, 74, 458, 594), (282, 250, 74, 462, 594)]}
HAT = [(40, 40, 14, 502, 538), (49, 51, 38, 474, 564), (64, 70, 53, 451, 581), (77, 108, 59, 440, 587), (75, 111, 65, 434, 591), (110, 150, 66, 434, 591), (111, 151, 56, 444, 582)]

CAPS = {'gorro': [(30, 32, 16, 506, 566), (42, 42, 37, 480, 590), (62, 70, 52, 454, 593), (84, 112, 61, 438, 593), (104, 158, 64, 437, 591), (106, 160, 54, 450, 580)],
        'navidad': [(31, 31, 16, 510, 560), (40, 40, 38, 484, 588), (58, 84, 51, 458, 593), (72, 116, 57, 448, 590), (71, 118, 66, 433, 594), (106, 162, 67, 431, 592), (110, 164, 55, 446, 580)]}
def cap(body, kind):
    """Gorro con cola."""
    H = {'head': 1}; shell(body, CAPS[kind], H, head=True)
    if kind == 'gorro': rod(body, [(0, 74, 566), (0, 64, 596), (0, 86, 620), (0, 118, 629), (0, 150, 626), (0, 184, 618)], [30, 23, 17, 12, 8, 2], [(560, 70), (566, 74), (560, 80), (556, 90), (552, 96), (550, 100)], H, 'hS', 6)
    else: rod(body, [(0, 76, 566), (-4, 68, 594), (-14, 96, 611), (-24, 132, 614), (-32, 168, 611), (-36, 204, 608)], [31, 23, 18, 14, 11, 8], [(560, 66), (566, 70), (560, 76), (556, 82), (552, 86), (550, 88)], H, 'hS', 6); ball(body, -37, 219, 608, 19, H, 'hF', src=(192.5, 92))
BEARD = ((178, 50, 445, 518), (200, 55, 443, 518), (222, 55, 439, 516), (246, 50, 436, 508), (272, 40, 438, 494), (298, 22, 443, 477), (318, 5, 449, 458))
def beard(body, n=14, rows=BEARD):
    """La barba, pintada por delante y por los lados con la lámina."""
    t, c, R = body.t, circle(n, 2.2, 0), []
    for v, h, f, k in rows:
        z, q = (f + k) / 2, (k - f) / 2; R.append((np.array([pos(h * x, v, z + q * y) for x, y in c]), [(max(1, h - 4) * x, v, z + max(1, q - 4) * y) for x, y in c], {'head': 1} if v < 260 else {'head': .7, 'chest': .3} if v < 325 else {'head': .5, 'chest': .5}))
    def uvmap(d, view, h):
        if d is None: return ('S' if abs(view[0]) > .7 or view[2] > .2 else 'F') if h >= 200 else 'hS' if abs(view[0]) > .7 or view[2] > .2 else 'hF'
        x, v, z = d; return t.uv(view, min(z, 505), v) if view[-1] == 'S' else t.uv(view, CF - x, v)
    body.tube(R, '', n, uvmap, cap=(False, True))
def apron(body, n=11):
    """El delantal de la cintura para abajo: una hoja abierta por detrás que sigue a los muslos."""
    t, R = body.t, []
    for v, h in ((506, 86), (530, 95), (560, 101), (600, 103), (650, 103), (720, 103), (770, 103), (800, 104)):
        P = []
        for j in range(n): a = math.pi * (j / (n - 1) - .5); x = math.copysign(abs(math.sin(a)) ** .75, math.sin(a)); P.append((h * x, v + (7 * (-1) ** j if v == 800 else 0), 530 - 74 * abs(math.cos(a)) ** .6, x))
        R.append((np.array([pos(*p[:3]) for p in P]), P, [sway(p[3], min(.9, max(0, (v - 520) / 120))) for p in P]))
    for i in range(len(R) - 1):
        for j in range(n - 1):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; p = [R[a][0][b] for a, b in q]; o = np.cross(p[1] - p[0], p[3] - p[0]); mid = sum(p) / 4; o = o if o @ np.array([mid[0], 0, mid[2] - .1]) > 0 else -o; o /= np.linalg.norm(o); side = o[0] < -.75
            uv = [t.uv('S', 460 + (R[a][1][b][2] - 456) * .35, min(R[a][1][b][1], 792)) if side else t.uv('F', CF - R[a][1][b][0] * .94, min(R[a][1][b][1], 794)) for a, b in q]
            for k in ((0, 1, 2), (0, 2, 3)): body.face([p[x] for x in k], [o] * 3, [uv[x] for x in k], [R[q[x][0]][2][q[x][1]] for x in k], o)
def dive(body):
    """Las gafas en la frente y el tubo."""
    t, H, R = body.t, {'head': 1}, []
    for s, h, y0, y1 in ((434, 50, 52, 98), (438, 56, 46, 106), (462, 58, 42, 108), (482, 52, 46, 104)): R.append((np.array([pos(h * x, (y0 + y1) / 2 - (y1 - y0) / 2 * y + (s - 458) * -.25, s) for x, y in circle(10, 4)]), [((h - 3) * x, (y0 + y1) / 2 - ((y1 - y0) / 2 - 3) * y) for x, y in circle(10, 4)], H))
    body.tube(R, '', 10, lambda d, view, h: ('F' if view[2] < -.6 else 'X') if d is None else t.uv('hF', CF - d[0], d[1]) if view == 'F' else t.uv('hF', 192, 101), cap=(True, False))
    rod(body, [(-68, 18, 533), (-69, 70, 532), (-72, 120, 530), (-74, 160, 527), (-70, 188, 519), (-58, 206, 503), (-40, 211, 482), (-24, 205, 464), (-16, 200, 452)], [7, 7, 7, 7, 7.5, 7.5, 7, 6, 5], [(532, 60)] * 9, H, 'hS', 6)

def cling(x, v):
    """Pesos de una tela larga: abajo del todo sigue también a las espinillas."""
    if v <= 762: return sway(x, min(.95, max(0, (v - 515) / 110)))
    t, q = min(1, max(0, .5 + x * .8)), min(.55, (v - 762) / 160); return {'thighR': t * (1 - q), 'thighL': (1 - t) * (1 - q), 'shinR': t * q, 'shinL': (1 - t) * q}
def robe(body, rows, near=(482, 2000), n=18):  # near: (0, …), la tela de delante sigue por el costado; si no, de qué columna sale el costado, y hasta qué altura, donde lo tapan el brazo y la mano
    """Faldón cerrado. rows: altura delante y detrás, medio ancho, delante y detrás de lado, y cuánto tienen los picos."""
    t, c, R = body.t, circle(n, 2.3, 0), []
    for v0, v1, h, f, k, *jag in rows:
        P = [(h * x, v0 + (v1 - v0) * (y + 1) / 2 + (jag[0] * (-1) ** j if jag else 0), (f + k) / 2 + (k - f) / 2 * y, x) for j, (x, y) in enumerate(c)]; R.append((np.array([pos(*p[:3]) for p in P]), P, [cling(p[3], p[1]) for p in P]))
    def uvmap(d, view, h):
        if d is None: return ('S' if h >= 638 else 'N') if abs(view[0]) > .72 else 'F' if view[2] < 0 else 'B'
        x, v, z, _ = d; return t.uv('S', min(max(z, 466), 600), v) if view == 'S' else t.uv('F', CF - math.copysign(18 + (z - 460) * .45, x), v) if view == 'N' and not near[0] else t.uv('S', near[0] + (z - 460) * .05, min(v, near[1])) if view == 'N' else t.uv('F', CF - x * .95, v) if view == 'F' else t.uv('B', CB + x * .95, v)
    body.tube(R, '', n, uvmap, cap=(False, False))
def sheet3(body, rows, uv, front=True):
    """Tela suelta. rows: filas de puntos (d, v, s, pesos)."""
    P = [[pos(*p[:3]) for p in r] for r in rows]
    for i in range(len(rows) - 1):
        for j in range(len(rows[i]) - 1):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; p = [P[a][b] for a, b in q]; o = np.cross(p[1] - p[0], p[3] - p[0]); o = o if (o[2] < 0) == front else -o; o /= np.linalg.norm(o)
            for k in ((0, 1, 2), (0, 2, 3)): body.face([p[x] for x in k], [o] * 3, [uv(*rows[q[x][0]][q[x][1]][:3]) for x in k], [rows[q[x][0]][q[x][1]][3] for x in k], o)
def panel(body, rows):
    """Lo que cuelga del cinturón por delante. rows: altura, medio ancho y columna de lado."""
    sheet3(body, [[(h * x, v, s + 5 * abs(x), cling(x, v)) for x in (-1, -.5, 0, .5, 1)] for v, h, s in rows], lambda d, v, s: body.t.uv('F', CF - d * .93, v))
def pauldron(body):
    """La hombrera, en el hombro derecho."""
    limb(body, [(v, a, b, f, k, {'uarm': .75, 'chest': .25}) for v, a, b, f, k in ((236, 58, 74, 528, 574), (246, 50, 100, 512, 590), (274, 46, 124, 502, 598), (305, 52, 136, 499, 601), (333, 66, 139, 504, 598))], 'R', 9, 2.3, wrap=True)
def laurel(body, n=24):
    """La corona de laurel: una banda de hojas inclinada."""
    t, c, R = body.t, circle(n, 2.4, 0), []
    for v0, v1, h, f, k, jag in ((60, 120, 63, 438, 590, 6), (76, 137, 70, 431, 598, 0), (94, 154, 64, 437, 591, -5)): R.append((np.array([pos(h * x, v0 + (v1 - v0) * (y + 1) / 2 + jag * (j % 2), (f + k) / 2 + (k - f) / 2 * y) for j, (x, y) in enumerate(c)]), [((h - 6) * x, v0 + (v1 - v0) * (y + 1) / 2, (f + k) / 2 + ((k - f) / 2 - 6) * y) for x, y in c], {'head': 1}))
    def uvmap(d, view, h):
        if d is None: return 'hS' if abs(view[0]) > .62 else 'hF' if view[2] < 0 else 'hB'
        x, v, z = d; return t.uv('hS', z, v) if view == 'hS' else t.uv(view, CF - x if view == 'hF' else CB + x, v)
    body.tube(R, '', n, uvmap, cap=(False, False))
def wizard(body):
    """El sombrero de ala, la melena y la barba larga."""
    t, H = body.t, {'head': 1}; shell(body, [(20, 22, 15, 548, 600), (42, 46, 34, 498, 603), (72, 86, 50, 466, 600), (98, 130, 63, 446, 597), (108, 150, 70, 434, 602), (106, 170, 104, 398, 625), (103, 192, 140, 362, 648), (116, 158, 60, 446, 590)], H, head=True, seg=18, box='x', brim=((620, 176), (108, 106)))
    rod(body, [(-4, 30, 572), (-18, 24, 598), (-38, 34, 622), (-58, 60, 640), (-72, 92, 647), (-77, 114, 647)], [21, 17, 13, 9, 5, 1], [(585, 40), (596, 34), (606, 40), (612, 46), (620, 54), (626, 60)], H, 'xS', 7)
    beard(body, rows=((174, 51, 445, 520), (200, 60, 444, 522), (228, 62, 438, 520), (255, 58, 430, 512), (290, 46, 426, 492), (330, 34, 424, 480), (370, 19, 436, 468), (414, 3, 445, 452)))
    c = circle(12, 2.3, 0); R = [(np.array([pos(h * x, v + (j % 2) * jag, (f + k) / 2 + (k - f) / 2 * y) for j, (x, y) in enumerate(c)]), [(max(1, h - 6) * x, v, (f + k) / 2 + (k - f) / 2 * y) for x, y in c], w) for v, h, f, k, jag, w in ((140, 60, 512, 590, 0, H), (180, 65, 512, 598, 0, H), (212, 66, 516, 602, 0, H), (244, 60, 524, 602, 14, {'head': .6, 'chest': .4}))]
    body.tube(R, '', 12, lambda d, view, h: ('hS' if abs(view[0]) > .6 else 'hB') if d is None else t.uv('hS', min(max(d[2], 540), 588), min(max(d[1], 196), 226)) if view == 'hS' else t.uv('hB', CB + d[0] * .85, min(max(d[1], 198), 226)), cap=(False, True))
def block(body, d0, d1, v0, v1, s0, s1, view, w, shrink=3):
    """Una caja, pintada con lo que tiene detrás en esa vista."""
    t = body.t; Q = [(d0, s0), (d1, s0), (d1, s1), (d0, s1)]; u = lambda d: CB + d if view[-1] == 'B' else CF - d
    body.tube([(np.array([pos(d, v, s) for d, s in Q]), [(d, v) for d, s in Q], w) for v in (v0, v1)], '', 4, lambda d, w_, h: 'F' if d is None else t.uv(view, u((d0 + d1) / 2 + (d[0] - (d0 + d1) / 2) * .86), min(max(d[1], v0 + shrink), v1 - shrink)))
def mask(body, n=12):
    """La mascarilla: el morro, la válvula y un filtro a cada lado."""
    t, H, c = body.t, {'head': 1}, circle(n, 1.9, 0); front = lambda d, v: t.uv('hF', CF - d, v)
    R = [(np.array([pos(h * x, v, (f + k) / 2 + (k - f) / 2 * y) for x, y in c]), [((h - 2) * x, v, (f + k) / 2 + (k - f) / 2 * y) for x, y in c], H) for v, h, f, k in ((140, 7, 432, 470), (154, 18, 424, 484), (172, 28, 419, 494), (194, 36, 417, 498), (214, 36, 418, 500), (230, 28, 424, 500), (238, 16, 432, 496))]
    body.tube(R, '', n, lambda d, view, h: ('hS' if abs(view[0]) > .8 else 'hF') if d is None else t.uv('hS', max(d[2], 423), d[1]) if view == 'hS' else front(d[0], d[1]))
    w = [(math.cos(2 * math.pi * j / n), math.sin(2 * math.pi * j / n)) for j in range(n)]
    R = [(np.array([pos(r * x, 212 + r * y, s) for x, y in w]), [(min(r, 17) * x, 212 + min(r, 17) * y) for x, y in w], H) for s, r in ((408, 13), (411, 19), (424, 20))]; body.tube(R, '', n, lambda d, view, h: 'hF' if d is None else front(*d), cap=(True, False))
    for g in (1, -1):
        R = [(np.array([pos(g * d, 206 + r * y, 463 + r * x - (d - 50) * .25) for x, y in w]), [(d, r, x, y) for x, y in w], H) for d, r in ((78, 22), (74, 28), (56, 30), (50, 27), (28, 20))]
        body.tube(R, '', n, lambda d, view, h: ('hS' if abs(view[0]) > .8 else 'hF') if d is None else t.uv('hS', 466 + min(d[1], 25) * d[2], 206 + min(d[1], 25) * d[3]) if view == 'hS' else front(g * min(max(d[0], 44), 72), 206 + min(d[1], 26) * d[3]), cap=(True, False))
def cyber(body):
    """El visor, la caja de la espalda, los cables y las bolsas del cinturón."""
    H, C, hip = {'head': 1}, {'chest': 1}, {'hips': 1}; block(body, -50, -15, 125, 153, 442, 480, 'hF', H); block(body, -40, 40, 264, 332, 588, 618, 'B', C)
    for i, v in enumerate((352, 372, 392, 412, 430)): block(body, -17 + i, 17 - i, v - 6, v + 6, 580, 604 - i * 2, 'B', C if v < 380 else {'spine': 1})
    mix = [H, H, {'head': .5, 'chest': .5}, C, C]
    for d, e, z, uv in ((0, 0, 614, (835, 150)), (22, 14, 606, (808, 168)), (-22, -14, 606, (860, 168))): rod(body, [(d, 140 if d == 0 else 158, 578), (d * 1.1 - 3, 172, z - 6), (d * 1.1 - 4, 212, z), (e, 246, z), (e, 268, 604)], [5, 4.5, 4.5, 4.5, 4.5], [uv] * 5, mix, 'hB', 5)
    for g in (1, -1): block(body, g * 80 if g > 0 else -108, 108 if g > 0 else -80, 508, 574, 562, 606, 'B', hip, 6)
def knight(body):
    """La capa con su capucha caída y la espada."""
    t, C, hip = body.t, {'chest': 1}, {'hips': 1}; rows = []
    for v, h, e, k in ((262, 86, 592, 612), (310, 94, 596, 612), (370, 100, 594, 613), (440, 104, 594, 616), (520, 108, 596, 622), (600, 114, 598, 627), (690, 121, 600, 632), (770, 128, 602, 637), (830, 132, 603, 640), (868, 133, 604, 641)):
        w = C if v < 330 else {'chest': .6, 'spine': .4} if v < 400 else {'spine': .6, 'hips': .4} if v < 480 else None
        rows.append([(h * x, v + (9 * (-1) ** j if v == 868 else 0), k - (k - e) * abs(x) ** 2.5, w or sway(x, min(.45, (v - 500) / 300))) for j, x in enumerate((-1, -.75, -.5, -.25, 0, .25, .5, .75, 1))])
    sheet3(body, rows, lambda d, v, s: t.uv('B', CB + d * .93, min(v, 852)), False); sheet3(body, [[(d, v, s - 5, w) for d, v, s, w in r] for r in rows], lambda d, v, s: t.uv('F', 84, 800), True)
    shell(body, [(236, 214, 56, 482, 596), (240, 218, 78, 474, 616), (262, 244, 100, 470, 630), (288, 292, 108, 470, 630), (302, 322, 92, 478, 612)], C, gap=2, seg=16)
    rod(body, [(-62, 436, 462), (-66, 446, 462), (-72, 486, 466), (-86, 540, 474), (-96, 590, 484), (-120, 700, 500), (-142, 818, 516), (-149, 850, 520)], [7, 5, 5, 8, 8, 7, 6, 1], [(256, 442), (260, 456), (268, 490), (287, 566), (294, 600), (313, 700), (335, 818), (340, 838)], hip, 'F', 6)
    rod(body, [(-52, 550, 466), (-80, 534, 470), (-108, 519, 474)], [4, 5, 4], [(250, 547), (272, 534), (294, 522)], hip, 'F', 4)

def spine(body):
    """Las vértebras, que asoman por la espalda desde la nuca hasta los riñones."""
    back = {190: 563, 215: 567, 232: 575, 246: 583, 262: 592, 300: 596, 345: 593, 385: 588, 425: 584, 494: 584}; HC = lambda k: {'head': 1 - k, 'chest': k}
    for v, wide, out in ((199, 11, 11), (215, 12, 14), (230, 13, 17), (246, 20, 20), (264, 23, 23), (287, 23, 24), (311, 23, 24), (335, 23, 24), (360, 22, 23), (386, 21, 21), (409, 21, 17), (432, 20, 13), (456, 19, 10), (475, 19, 8), (493, 18, 6)):
        w = HC(min(1, max(0, (v - 195) / 45))) if v < 246 else {'chest': 1} if v < 370 else {'chest': .5, 'spine': .5} if v < 400 else {'spine': 1} if v < 450 else {'spine': .5, 'hips': .5} if v < 480 else {'hips': 1}; b = table(back, v)[0]; h = 7 if v < 240 else 9
        block(body, -wide, wide, v - h * .55, v + h * .55, b - 14, b + min(6, out * .4), 'B', w, 1)  # los lados
        q = [(np.array([pos(d * k, y, s) for d, s, y in ((-7, b - 10, v0), (7, b - 10, v0), (7, b + out, v1), (-7, b + out, v1))]), [(d * .7 * k, min(max(y, v - h + 2), v + h - 2)) for d, y in ((-7, v0), (7, v0), (7, v1), (-7, v1))], w) for v0, v1, k in ((v - h, v - h * .2, .8), (v + h, v + h * 1.15, 1))]
        body.tube(q, '', 4, lambda d, view, at: 'B' if d is None else body.t.uv('B', CB + d[0], d[1]))
def ruff(body, n=36):
    """La gola del payaso: un disco inclinado de pliegues."""
    t, c, R = body.t, circle(n, 2, 0), []
    for v0, v1, h, f, k, fold in ((243, 206, 40, 488, 570, 0), (270, 222, 78, 464, 602, 5), (299, 240, 104, 443, 628, 9), (306, 248, 103, 445, 627, 9), (290, 246, 74, 470, 600, 3)):
        g = lambda j: fold * (1 if j % 2 else -1); P = [(h * x * (1 - .04 * (j % 2)), v0 + (v1 - v0) * (y + 1) / 2 + g(j), (f + k) / 2 + (k - f) / 2 * y * (1 - .04 * (j % 2)), y) for j, (x, y) in enumerate(c)]; R.append((np.array([pos(*p[:3]) for p in P]), P, {'chest': 1}))
    def uvmap(d, view, h):
        if d is None: return 'F' if view[2] < 0 else 'B'
        x, v, z, y = d; return t.uv('F', CF - x * .93, min(max(v, 240), 304)) if view == 'F' else t.uv('B', CB + x * .93, min(max(v + 6, 226), 268))
    body.tube(R, '', n, uvmap, cap=(False, False))

# --- piezas con volumen propio: cada una es una lista de anillos de puntos de la lámina, pintados con lo que tienen delante en la vista a la que miran
def oval(v0, v1, h, f, k, n, power=2.4): return [(h * x, v0 + (v1 - v0) * (y + 1) / 2, (f + k) / 2 + (k - f) / 2 * y) for x, y in circle(n, power, 0)]  # anillo tumbado, más alto o más bajo por delante
def disc(s, h, v0, v1, n, droop=0, d=0, power=2.4): return [(d + h * x, (v0 + v1) / 2 - (v1 - v0) / 2 * y + droop * x * x, s) for x, y in circle(n, power, 0)]  # anillo de pie
def globe(d, v, s, rd, rv, rs, n=7, m=4): return [[(d + rd * math.sin(a) * math.sin(2 * math.pi * j / n), v - rv * math.cos(a), s - rs * math.sin(a) * math.cos(2 * math.pi * j / n)) for j in range(n)] for a in [math.pi * (i + .5) / m for i in range(m)]]
def hull(body, rings, w, fam='', cap=(True, True), shrink=.92, side=.62, top='F', views=None, at=None, lim=None, rear=0):
    """fam: de qué recortes sale cada vista; views: las que se usan; at: de qué punto de la lámina sale el centro, si no es del suyo; lim: hasta dónde vale cada vista (u0, u1, v0, v1)."""
    t, R = body.t, []; fam = fam if isinstance(fam, dict) else {q: fam + q for q in 'FSB'}; allp = np.array([p for r in rings for p in r], float); mid = (allp.max(0) + allp.min(0)) / 2
    for i, r in enumerate(rings): c = np.mean(r, 0); R.append((np.array([pos(*p) for p in r]), [tuple(q) for q in c + (np.array(r, float) - c) * shrink], w[i] if isinstance(w, list) else w))
    def uvmap(d, view, h):
        if d is None: q = 'S' if abs(view[0]) > side else top if abs(view[1]) > .8 else 'F' if view[2] < 0 else 'B' if view[2] > rear else 'S'; return q if not views or q in views else views[0]
        x, v, s = d; u = s if view == 'S' else CF - x if view == 'F' else CB + x
        if at and view in at: a = at[view]; u, v = a[0] + (u - (mid[2] if view == 'S' else CF - mid[0] if view == 'F' else CB + mid[0])) * a[2], a[1] + (v - mid[1]) * a[2]
        if lim and view in lim: a = lim[view]; u, v = a(u, v) if callable(a) else (min(max(u, a[0]), a[1]), min(max(v, a[2]), a[3]))
        return t.uv(fam[view], u, v)
    body.tube(R, '', len(rings[0]), uvmap, cap=cap)
def leaf(body, a, b, half, out, uva, uvb, w, view, bow=0):
    """Pluma o tira en punta, de a hasta b. out: hacia dónde mira; bow: lo que se comba."""
    a, b, out = np.array(a, float), np.array(b, float), np.array(out, float); q = np.cross(b - a, out); q *= half / (np.linalg.norm(q) + 1e-9); m = a + (b - a) * .45 + out * bow; P = [pos(*p) for p in (a, m + q, m - q, b)]; ua, ub = np.array(uva, float), np.array(uvb, float); um = ua + (ub - ua) * .45; uq = np.array([-(ub - ua)[1], (ub - ua)[0]]); uq *= 5 / (np.linalg.norm(uq) + 1e-9); T = [body.t.uv(view, *p) for p in (ua, um + uq, um - uq, ub)]; o = pos(*out) - pos(0, 0, 0)
    n = o / (np.linalg.norm(o) + 1e-9); ws = w if isinstance(w, list) else [w, w, w, w]
    for tri in ((0, 1, 2), (1, 3, 2)): body.face([P[i] for i in tri], [n] * 3, [T[i] for i in tri], [ws[i] for i in tri], n)
def fin(body, pairs, half, w, view, d=0):
    """Pieza plana recortada de la vista de lado: parejas de puntos (u, v) del borde de dentro y del de fuera."""
    t = body.t; ins = lambda p, q, k: (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)
    for g in (1, -1):
        for (a, b), (e, f) in zip(pairs, pairs[1:]):
            for tri in ((a, b, f), (a, f, e)): body.face([pos(d + g * half * (1 if p in (a, e) else .6), p[1], p[0]) for p in tri], [np.array([g * 1., 0, 0])] * 3, [t.uv(view, *(ins(a, b, .85) if p is b else ins(e, f, .85) if p is f else p)) for p in tri], [w] * 3, np.array([g * 1., 0, 0]))
    for (a, b), (e, f) in zip(pairs, pairs[1:]):
        p = [pos(d + half * .6, b[1], b[0]), pos(d - half * .6, b[1], b[0]), pos(d - half * .6, f[1], f[0]), pos(d + half * .6, f[1], f[0])]; o = p[0] - pos(d, a[1], a[0]); n = np.cross(p[1] - p[0], p[3] - p[0]); n = n if n @ o > 0 else -n; n /= np.linalg.norm(n) + 1e-9; u = [t.uv(view, *ins(a, b, .75))] * 2 + [t.uv(view, *ins(e, f, .75))] * 2
        for tri in ((0, 1, 2), (0, 2, 3)): body.face([p[i] for i in tri], [n] * 3, [u[i] for i in tri], [w] * 3, n)
def flounce(body, rows, fam, n=28, pleat=.035, wt=None, open_=0, back=None):
    """Volante. rows: altura delante, de lado y detrás, medio ancho, delante y detrás de lado; el dibujo se desenrolla a lo ancho. back: alturas de la vista de atrás, si no son las suyas; open_: caras que faltan por delante a cada lado."""
    t, R = body.t, []; ang = [2 * math.pi * j / n for j in range(n)]
    curve = lambda a, b, c, q: b + (a - c) / 2 * q + ((a + c) / 2 - b) * q * q
    for i, (v0, v1, v2, h, f, k) in enumerate(rows):
        p, data, w = [], [], []; bv = back[i] if back else (v2, v1)
        for j, a in enumerate(ang):
            g = 1 + (pleat if j % 2 else -pleat) * (i / max(1, len(rows) - 1)); x, c = math.sin(a), math.cos(a); v = curve(v0, v1, v2, c); y = (f + k) / 2 - (k - f) / 2 * c * g; p.append(pos(h * x * g, v, y)); z = math.atan2(abs(x), abs(c)) / (math.pi / 2); data.append((h * .95 * math.copysign(z, x), v, bv[1] + (bv[0] - bv[1]) * max(0, 1 - z) ** .7)); w.append(wt(x, v) if wt else {'hips': 1})
        R.append((np.array(p), data, w))
    m = len(body.I); body.tube(R, '', n, lambda d, view, h: ('F' if view[2] < 0 else 'B') if d is None else t.uv(fam + 'F', CF - d[0], d[1]) if view == 'F' else t.uv(fam + 'B', CB + d[0], d[2]), cap=(False, False))
    if open_: body.I[m:] = [q for i, q in enumerate(body.I[m:]) if open_ <= i // 2 % n < n - open_]
HD, CH, HC = {'head': 1}, {'chest': 1}, lambda k: {'head': 1 - k, 'chest': k}
def lens(body, d, v, s, r, n=10, h=None):
    """Un cristal de las gafas, con su montura."""
    t = body.t; ring = lambda s, k: [(d + r * k * math.sin(2 * math.pi * j / n), v - (h or r) * k * math.cos(2 * math.pi * j / n), s) for j in range(n)]; hull(body, [ring(s, .8), ring(s - 2, 1), ring(s + 4, 1)], HD, 'h', shrink=1, views='F', cap=(True, False))

def queen(body):
    """La peluca, la diadema, los pendientes, las plumas de los hombros, los volantes y los tacones."""
    X = {'F': 'xF', 'S': 'xS', 'B': 'xB'}; t = body.t
    hull(body, [oval(18, 13, 24, 515, 575, 14), oval(22, 18, 56, 474, 606, 14), oval(34, 34, 84, 446, 626, 14), oval(60, 66, 102, 433, 640, 14), oval(84, 112, 109, 434, 648, 14), oval(96, 160, 106, 446, 648, 14), oval(97, 205, 88, 462, 630, 14), oval(94, 200, 62, 470, 590, 14)], HD, X, cap=(True, False), top='B', lim={'F': (104, 288, 30, 86), 'S': lambda u, v: (min(max(u, 446), 640), max(26, min(v, 78 + max(0, u - 455) * .9, 150))), 'B': (740, 930, 40, 140)})
    hull(body, [oval(120, 150, 70, 512, 606, 10), oval(170, 180, 92, 516, 622, 10), oval(215, 225, 96, 520, 624, 10), oval(248, 268, 84, 530, 618, 10), oval(262, 290, 50, 550, 606, 10)], [HD, HD, {'head': .8, 'chest': .2}, HC(.5), HC(.6)], X, views='SB', lim={'S': (540, 640, 130, 262), 'B': (712, 958, 140, 290)})
    S1, S2, S3, S4 = (577, 163), (636, 170), (576, 214), (628, 232)
    for g in (1, -1):
        for d, v, s, r, sv, bv, w in ((96, 112, 520, 27, S1, (788, 178), HD), (106, 160, 545, 33, S1, (726, 156), HD), (88, 176, 606, 31, S2, (786, 180), HD), (98, 214, 552, 30, S3, (738, 212), HC(.2)), (60, 232, 616, 33, S4, (770, 250), HC(.4)), (78, 248, 580, 26, S4, (770, 252), HC(.4))):
            hull(body, globe(g * d, v, s, r, r, r), w, X, views='SB', side=.45, shrink=.9, at={'S': (*sv, .8), 'B': (bv[0] if g < 0 else 2 * CB - bv[0], bv[1], .8)})
    hull(body, globe(0, 205, 632, 34, 36, 26), HC(.2), X, views='B', at={'B': (836, 206, .85)}); hull(body, globe(0, 262, 610, 36, 36, 26), HC(.5), X, views='B', at={'B': (836, 268, .85)})
    for i, a in enumerate((-60, -40, -20, 0, 20, 40, 60)): x = math.sin(math.radians(a)); h = 32 - abs(a) * .28; v = 20 + 30 * x * x; leaf(body, (66 * x, v + 8, 482 + 16 * x * x), (72 * x, v - h, 478 + 18 * x * x), 10, (x * .3, 0, -1), (497, 46), (495, 36), HD, 'xS')
    for g in (1, -1):
        rod(body, [(g * 58, 174, 522), (g * 58, 186, 521), (g * 58, 206, 520), (g * 58, 228, 520)], [3, 3, 8, 1.5], [(244, 178), (244, 186), (246, 206), (245, 220)] if g < 0 else [(140, 178), (140, 186), (139, 206), (139, 220)], HD, 'hF', 4)
        W = {'chest': .5, 'uarm' + ('R' if g > 0 else 'L'): .5}
        for d, v, s, D, V, Z in ((70, 246, 540, 122, 236, 520), (74, 248, 556, 142, 246, 548), (76, 254, 566, 146, 260, 580), (80, 262, 536, 152, 284, 520), (82, 264, 552, 160, 286, 548), (82, 266, 568, 156, 292, 584), (80, 272, 530, 146, 312, 508), (84, 276, 550, 158, 318, 548), (82, 276, 572, 148, 324, 598), (70, 270, 578, 118, 330, 622), (76, 284, 526, 132, 334, 506), (78, 292, 560, 142, 340, 566)): leaf(body, (g * d, v, s), (g * D, V, Z), 19, (g * .75, -.6, (s - 552) / 60), (CF + 100, 270), (CF + 146, 285), W, 'F', 12)
    leg = lambda x, v: cling(x, v); flounce(body, [(700, 722, 748, 73, 480, 574), (735, 775, 800, 104, 456, 606), (768, 820, 866, 137, 440, 642)], '', 24, .05, leg); flounce(body, [(748, 770, 800, 98, 466, 600), (782, 830, 880, 128, 448, 632), (806, 882, 950, 149, 442, 654)], '', 24, .05, leg, open_=1); flounce(body, [(830, 850, 880, 112, 470, 610), (880, 926, 952, 136, 462, 642)], '', 20, .05, leg, open_=3)
    for g, n in ((1, 'R'), (-1, 'L')): rod(body, [(g * 46, 940, 560), (g * 46, 968, 558), (g * 46, 1000, 556)], [11, 7, 6], [(555, 962), (555, 975), (555, 990)], {'foot' + n: 1}, 'S', 5)
def hippie(body):
    """La cinta del pelo con su nudo, las gafas redondas, los pitillos, los flecos y la cuerda."""
    hull(body, [oval(64, 96, 57, 442, 584, 14), oval(66, 99, 62, 437, 589, 14), oval(101, 135, 64, 436, 590, 14), oval(102, 137, 58, 442, 584, 14)], HD, 'h', cap=(False, False), side=.7); hull(body, globe(1, 128, 591, 10, 10, 7, 6, 3), HD, 'h', views='B')
    for a, m, b, uv in (((2, 130, 592), (-14, 165, 600), (-14, 210, 596), ((834, 134), (822, 165), (820, 200))), ((2, 130, 592), (18, 160, 602), (22, 198, 600), ((836, 134), (850, 165), (853, 190)))): rod(body, [a, m, b], [5, 9, 5], list(uv), HD, 'hB', 4)
    for g, u in ((1, 165), (-1, 219)): lens(body, CF - u, 152, 444, 15.5); rod(body, [(g * 40, 148, 446), (g * 56, 143, 470), (g * 66, 138, 522)], [1.8] * 3, [(480, 143)] * 3, HD, 'hS', 3); rod(body, [(g * 63, 119, 500), (g * 69, 130, 530), (g * 67, 143, 566)], [4, 4.5, 4.5], [(515, 125), (525, 130), (557, 141)], HD, 'hS', 5)
    rod(body, [(9, 147, 441), (0, 144, 437), (-9, 147, 441)], [2] * 3, [(480, 143)] * 3, HD, 'hS', 3)
    t = body.t; c = circle(28, 2.7, 0); ring = lambda v, h, f, k, j: [(h * x, v + j * (i % 2), (f + k) / 2 + (k - f) / 2 * y) for i, (x, y) in enumerate(c)]; m = len(body.I); hull(body, [ring(440, 86, 452, 588, 0), ring(470, 92, 446, 594, 0), ring(478, 93, 445, 595, 28)], {'spine': .5, 'hips': .5}, cap=(False, False), side=.7, lim={'S': (470, 512, 400, 505)}); body.I[m:] = [q for i, q in enumerate(body.I[m:]) if 3 <= i // 2 % 28 < 25]
    hull(body, [disc(452, 15, 367, 397, 10), disc(449, 17, 364, 400, 10), disc(458, 17, 364, 400, 10)], CH, views='F', shrink=1, cap=(True, False), at={'F': (192.5, 381, 1)})
    rod(body, [(-28, 514, 460), (-34, 560, 457), (-36, 650, 466)], [3, 3.5, 3], [(229, 530), (231, 570), (230, 630)], [{'hips': 1}, {'hips': .8, 'thighL': .2}, {'hips': .4, 'thighL': .6}], 'F', 4)
def rasta(body):
    """El gorro caído hacia atrás, las rastas y la perilla."""
    hull(body, [oval(108, 200, 60, 446, 576, 14), oval(106, 206, 68, 439, 584, 14), oval(68, 213, 82, 446, 596, 14), oval(45, 217, 90, 478, 606, 14), oval(37, 218, 92, 520, 618, 14), oval(48, 218, 91, 565, 628, 14), oval(70, 216, 85, 598, 641, 14), oval(82, 204, 72, 624, 655, 14), oval(104, 182, 46, 643, 663, 14)], HD, {'F': 'xS', 'S': 'xS', 'B': 'hB'}, cap=(False, True), views='SB', shrink=.94, rear=.8, at={'B': (836, 125, .8)})
    D = []; w = [HD, HD, HC(.45), HC(.8), HC(.8)]
    for g in (1, -1):
        k = g * 3
        for q in ([(56, 128, 500), (66, 190, 500), (74, 246, 486), (68, 296, 462), (66 + k, 338, 455)], [(60, 140, 516), (78, 205, 512), (92, 252, 496), (92, 285, 474), (90 - k, 312, 468)], [(62, 150, 530), (86, 215, 528), (106, 246, 530), (118, 262, 506), (122, 296, 496)], [(64, 160, 548), (90, 215, 562), (112, 244, 578), (122, 270, 598), (122 + k, 310, 606)], [(62, 170, 560), (78, 225, 592), (92, 268, 612), (94, 320, 615), (92, 352 + k, 611)], [(46, 180, 572), (60, 230, 606), (68, 280, 618), (72, 330, 616), (72, 368 - k, 610)], [(30, 185, 580), (38, 232, 610), (44, 290, 622), (46, 345, 618), (48 + k, 380, 611)], [(12, 188, 582), (14, 235, 614), (17, 290, 624), (18, 350, 619), (19, 372 + 4 * k, 612)]): D.append([(g * a, b, c) for a, b, c in q])
    for i, q in enumerate(D): rod(body, q, [8, 8, 8, 7, 4], [(504 + i % 3 * 4, 226), (504 + i % 3 * 4, 240), (502 + i % 4 * 2, 262), (500 + i % 3 * 3, 290), (494, 325)], w, 'S', 4)
    hull(body, [oval(130, 140, 62, 512, 588, 10), oval(200, 205, 61, 514, 590, 10), oval(244, 238, 48, 530, 584, 10)], HD, views='S', at={'S': (507, 258, .06)})
    beard(body, 10, ((203, 27, 446, 494), (222, 29, 438, 492), (242, 22, 437, 482), (262, 5, 450, 462)))
def chicken(body):
    """La cresta, los ojos, el pico, el cuello de la capucha, las plumas y los dedos."""
    fin(body, [((470, 78), (456, 70)), ((474, 70), (451, 42)), ((478, 66), (462, 25)), ((486, 62), (480, 24)), ((492, 60), (494, 44)), ((500, 58), (503, 20)), ((516, 56), (522, 15)), ((530, 57), (540, 22)), ((536, 58), (543, 46)), ((544, 60), (560, 34)), ((556, 64), (584, 38)), ((566, 72), (584, 58)), ((572, 80), (578, 74)), ((576, 88), (600, 78)), ((580, 100), (602, 98)), ((580, 112), (586, 110))], 9, HD, 'hS')
    for g in (1, -1): hull(body, globe(g * 57, 86, 500, 14, 18, 18, 8, 4), HD, 'h', views='S', shrink=.95, at={'S': (503, 87, 1)})
    hull(body, [disc(480, 40, 78, 121, 10, 6), disc(458, 33, 79, 119, 10, 4), disc(438, 22, 90, 118, 10, 2), disc(420, 10, 106, 119, 10), disc(411, 3, 114, 119, 10)], HD, 'h', cap=(False, True), shrink=.86, side=.5, lim={'F': (166, 219, 84, 114), 'S': (418, 470, 80, 116)})
    hull(body, [oval(140, 140, 65, 506, 592, 14), oval(178, 178, 73, 499, 597, 14), oval(206, 202, 81, 495, 601, 14), oval(230, 222, 84, 493, 599, 14), oval(250, 238, 78, 490, 590, 14), oval(268, 250, 66, 486, 584, 14)], [HD, HD, HD, HC(.4), HC(.8), CH], cap=(False, False), side=.7, shrink=.95)
    for d, v, s in ((26, 452, 636), (48, 482, 642), (48, 515, 634), (-8, 470, 644), (-34, 490, 636), (-30, 530, 628), (14, 545, 622)): leaf(body, (d * .2, 530, 584), (d, v, s), 13, (.15 * np.sign(d), 0, 1), (838, 540), (850, 466), {'hips': 1}, 'B', 5); leaf(body, (d * .2, 530, 584), (d, v, s), 9, (np.sign(d) or 1, 0, .2), (838, 540), (850, 466), {'hips': 1}, 'B', 2)
    for g, n in ((1, 'R'), (-1, 'L')):
        for i, v in enumerate((408, 438, 468, 498, 528)): d = 116 + i * 5; w = {'farm' + n: 1}; leaf(body, (g * d, v - 6, 580 - i * 2), (g * (d + 4), v + 34, 610 - i * 4), 11, (g, 0, .5), (572, 440 + i * 18), (584, 470 + i * 18), w, 'S', 4); leaf(body, (g * (d - 9), v, 580 - i * 2), (g * (d - 4), v + 38, 604 - i * 4), 11, (-g, 0, .5), (572, 440 + i * 18), (584, 470 + i * 18), w, 'S', 3)
        for q in ([(56, 958, 512), (82, 972, 476), (100, 984, 452), (110, 995, 438)], [(48, 958, 508), (64, 974, 468), (76, 985, 444), (82, 997, 430)], [(38, 960, 508), (44, 976, 470), (50, 986, 446), (54, 998, 432)], [(46, 972, 562), (46, 980, 582), (46, 986, 594), (46, 994, 602)]): rod(body, [(g * a, b, c) for a, b, c in q], [14, 11, 9, 1.5], [(545, 940), (545, 960), (535, 972), (530, 984)], {'foot' + n: 1}, 'S', 6)
def kawaii(body):
    """El gorro con orejas, el cascabel, la mochila de conejo y las alas de las zapatillas."""
    hull(body, [oval(38, 38, 16, 505, 545, 14), oval(47, 50, 40, 472, 566, 14), oval(66, 76, 57, 450, 583, 14), oval(76, 120, 63, 440, 589, 14), oval(74, 120, 67, 435, 592, 14), oval(104, 166, 68, 434, 592, 14), oval(105, 167, 57, 446, 580, 14)], HD, 'h', cap=(True, False))
    for g in (1, -1): hull(body, [[(g * (52 + 15 * math.sin(a) * k + sh), v + 5 * math.sin(a) * g, 553 - 11 * math.cos(a) * k) for a in [2 * math.pi * j / 6 for j in range(6)]] for v, k, sh in ((82, 1.35, -4), (60, 1.1, 2), (44, .7, 7), (36, .2, 9))], HD, 'h', views='F', shrink=.8)
    hull(body, globe(0, 262, 486, 12, 12, 12, 8, 4), CH, views='F', shrink=.85); X = {'F': 'xB', 'S': 'xS', 'B': 'xB'}
    bag = lambda s, k: [((68 - 16 * max(0, y)) * k * x, 390 - 91 * k * y, s) for x, y in circle(14, 2.2, 0)]
    hull(body, [bag(596, .9), bag(604, 1), bag(630, 1), bag(646, .88), bag(656, .6)], CH, X, cap=(False, True), side=.72, top='S', shrink=.88, lim={'S': (608, 662, 296, 462)})
    for g in (1, -1):
        hull(body, [[(g * d + (w * x), v + 5 * y * e, s + 8 * y) for x, y in circle(6, 2.4, 0)] for d, v, s, w, e in ((24, 308, 644, 13, 1), (46, 332, 662, 17, 1), (58, 370, 668, 18, 0), (58, 402, 664, 15, 0), (54, 424, 660, 6, 0))], CH, X, views='B', shrink=.8, lim={'B': (764, 907, 310, 420)})
        hull(body, globe(g * 30, 464, 654, 16, 18, 14, 7, 4), {'chest': .5, 'spine': .5}, X, views='B', shrink=.8)
        for n, w0 in (('R', 1), ('L', -1)):
            if n == ('R' if g > 0 else 'L'):
                for b, e in (((78, 946, 548), (90, 916, 590)), ((78, 948, 550), (88, 932, 588)), ((78, 950, 552), (86, 946, 582))): leaf(body, (g * b[0], *b[1:]), (g * e[0], *e[1:]), 7, (g, 0, 0), (560, 942), (578, 926), {'foot' + n: 1}, 'S')
    hull(body, [[(16 * k * math.sin(a), 294 - 15 * k * math.cos(a) * c, 610) for a in [math.pi * (j / 7 * 2 - 1) for j in range(7)]] for k, c in ((1, 1), (.6, .8))], CH, X, cap=(False, False), views='B', shrink=1)
def specs(body):
    """Las gafas de montura fina."""
    for g, u in ((1, 165), (-1, 219)): hull(body, [[(CF - u + 23 * x * k, 145 + 15 * y * k, s) for x, y in circle(8, 3.2)] for s, k in ((447, .8), (444, 1), (448, 1))], HD, 'h', shrink=1, views='F', cap=(True, False)); rod(body, [(g * 48, 138, 447), (g * 60, 137, 480), (g * 66, 138, 524)], [1.8] * 3, [(490, 138)] * 3, HD, 'hS', 3)
def peak(body, rows, fam, droop, w=HD, **k):
    """La visera de una gorra. rows: columna de lado, medio ancho y alturas de encima y de debajo."""
    hull(body, [disc(s, h, a, b, 10, droop * q, power=3) for s, h, a, b, q in rows], w, fam, cap=(False, True), side=.9, shrink=.9, **k)
def dealer(body):
    """La visera verde de crupier."""
    hull(body, [oval(47, 98, 55, 449, 590, 14), oval(46, 98, 58, 446, 594, 14), oval(82, 112, 64, 437, 592, 14)], HD, 'h', cap=(False, False), side=.7); m = len(body.I); body.I = body.I[:m]
    hull(body, [oval(82, 104, 64, 436, 591, 14), oval(96, 122, 65, 435, 592, 14), oval(97, 123, 58, 442, 584, 14)], HD, 'h', cap=(False, False), side=.7); peak(body, [(462, 62, 94, 102, 1), (440, 63, 95, 103, 1), (414, 54, 103, 110, .8), (394, 34, 111, 116, .4)], {'F': 'hF', 'S': 'hF', 'B': 'hF'}, 14, lim={'F': (140, 245, 102, 116)})
def rapper(body):
    """La gorra del revés, los pendientes, las letras, el reloj y las tiras del pantalón."""
    hull(body, [oval(38, 38, 14, 506, 546, 14), oval(46, 48, 40, 474, 570, 14), oval(62, 70, 57, 450, 586, 14), oval(84, 104, 64, 438, 592, 14), oval(106, 136, 65, 435, 593, 14), oval(107, 137, 56, 446, 582, 14)], HD, 'h', cap=(True, False)); peak(body, [(560, 60, 122, 130, 1), (590, 60, 126, 134, 1), (614, 50, 134, 142, .7), (631, 32, 142, 148, .4)], {'F': 'xS', 'S': 'xS', 'B': 'xS'}, 6, views='S', lim={'S': (586, 624, 131, 146)})
    for g in (1, -1): hull(body, globe(g * 60, 176, 526, 5, 6, 6, 6, 3), HD, 'h', views='F', at={'F': (137, 176, .7)})
    block(body, -38, 38, 357, 411, 449, 466, 'F', CH, 1)
    for g, n in ((1, 'R'), (-1, 'L')): rod(body, [(g * 98, 686, 541), (g * 106, 735, 543), (g * 113, 790, 546)], [5, 5, 5], [(538, 700), (541, 735), (546, 775)], [{'thigh' + n: 1}, {'thigh' + n: 1}, {'thigh' + n: .8, 'shin' + n: .2}], 'S', 4)
    rod(body, [(-50, 600, 456), (-50, 655, 458), (-51, 712, 466)], [8, 8, 8], [(242, 615), (242, 655), (243, 700)], [{'hips': 1}, {'hips': .5, 'thighL': .5}, {'thighL': 1}], 'F', 4)
def tutu(body):
    leg = lambda x, v: {'hips': 1} if v < 520 else {k: q for k, q in sway(x, min(.55, (v - 520) / 60)).items()}
    flounce(body, [(496, 478, 484, 74, 464, 584), (540, 508, 496, 124, 420, 622), (584, 546, 526, 172, 375, 664)], 't', 36, .04, leg, back=[(490, 482), (536, 512), (592, 556)]); flounce(body, [(520, 495, 492, 84, 455, 592), (606, 580, 566, 166, 382, 656)], 't', 36, .05, leg, back=[(575, 540), (614, 588)])
def trucker(body):
    """La gorra de rejilla, el pitillo y la cadena de la cartera."""
    hull(body, [oval(38, 38, 14, 506, 546, 14), oval(46, 48, 40, 472, 568, 14), oval(60, 70, 56, 450, 585, 14), oval(84, 104, 63, 440, 591, 14), oval(112, 137, 65, 436, 592, 14), oval(113, 138, 56, 446, 582, 14)], HD, 'h', cap=(True, False)); peak(body, [(466, 62, 99, 110, 1), (440, 62, 99, 110, 1), (412, 54, 101, 112, .8), (390, 36, 105, 115, .4)], {'F': 'hF', 'S': 'xS', 'B': 'hF'}, 18, lim={'F': (140, 245, 112, 118)})
    rod(body, [(-15, 194, 446), (-26, 201, 434), (-37, 209, 424)], [3, 3, 3], [(472, 192), (442, 203), (436, 206)], HD, 'hS', 5); hip = {'hips': 1}
    rod(body, [(-66, 512, 476), (-92, 560, 484), (-104, 590, 520), (-100, 572, 556), (-84, 520, 586)], [3.5] * 5, [(285, 560), (290, 575), (296, 590), (300, 590), (300, 585)], hip, 'F', 4)
def straw(body):
    """El sombrero de paja, los tirantes sueltos y los bajos hechos jirones."""
    t, n = body.t, 24; X = {'F': 'xF', 'S': 'xS', 'B': 'xB'}; hull(body, [oval(35, 44, 30, 486, 556, 14), oval(38, 58, 48, 472, 580, 14), oval(70, 106, 59, 446, 588, 14), oval(86, 130, 64, 437, 592, 14)], HD, X, cap=(True, False))
    ang = [2 * math.pi * j / n for j in range(n)]
    def edge(k, dv, jag=0): return [((60 + 66 * k) * math.sin(a) * (1 + jag * (j % 2)), 84 + dv + (22 - 22 * math.cos(a)) + (34 - 38 * math.cos(a)) * k * .55 + 6 * k * abs(math.sin(a)), 517 - math.cos(a) * (71 + 58 * k) * (1 + jag * (j % 2))) for j, a in enumerate(ang)]
    for lo in (0, 1):  # el ala: por encima, de la vista de atrás; por debajo, la sombra de la de delante
        R = [(np.array([pos(*p) for p in e]), [(k, 0, a) for a in ang], HD) for k, e in ((0, edge(0, 6 * lo)), (.55, edge(.55, 5 * lo)), (1, edge(1, 2 * lo, .05)))]
        def uvmap(d, view, h, lo=lo):
            if d is None: return 'X'
            k, _, a = d; c, x = abs(math.cos(a)), math.sin(a); return t.uv('xF', CF - math.copysign(76 + 38 * k, x) * (.75 + .25 * abs(x)), 104 + 26 * k * (1 - .5 * c) + 6 * c) if lo else t.uv('xB', CB + x * (62 + 50 * k), 100 + 28 * c + 26 * k * (.5 + .5 * c))
        body.tube(R, '', n, uvmap, cap=(False, False))
    for a, l in ((.3, 20), (1.1, 26), (1.7, 18), (2.4, 24), (3.0, 20), (3.7, 24), (4.4, 26), (5.0, 18), (5.7, 24)): p, q = (np.array([(60 + 66 * k) * math.sin(a), 84 + (22 - 22 * math.cos(a)) + (34 - 38 * math.cos(a)) * k * .55 + 6, 517 - math.cos(a) * (71 + 58 * k)]) for k in (.9, 1)); u = (q - p) / np.linalg.norm(q - p); leaf(body, q - u * 6, q + u * l + np.array([0, 8 * math.sin(a * 7), 0]), 3.5, (0, -1, .2), (760, 130), (740, 128), HD, 'xB')
    for d, s in ((40, 470), (-52, 520)): leaf(body, (d, 60, s), (d * 1.6, 36, s - 6), 3.5, (0, 0, -1), (800, 70), (800, 60), HD, 'xB')
    rod(body, [(-46, 372, 458), (-58, 410, 450), (-62, 460, 448), (-56, 505, 456)], [6, 7, 7, 7], [(255, 480), (258, 470), (262, 465), (262, 460)], [CH, CH, {'spine': 1}, {'hips': 1}], 'F', 4); hull(body, globe(-46, 372, 457, 9, 9, 5, 6, 3), CH, views='F', at={'F': (228, 376, .8)}); hull(body, globe(49, 334, 462, 12, 14, 5, 6, 3), CH, views='F')
    for g, m in ((1, 'R'), (-1, 'L')):
        ring = lambda v, k, j: [(g * (49 + 35 * k * x), v + j * (i % 2) + j * .5 * (i % 3 == 0), 542 + 42 * k * y) for i, (x, y) in enumerate(circle(14, 2.4, 0))]; hull(body, [ring(840, .94, 0), ring(874, 1.02, 0), ring(884, 1.05, 24)], {'shin' + m: 1}, cap=(False, False), lim={'S': (528, 578, 830, 892), 'F': (112, 274, 830, 884), 'B': (756, 914, 830, 888)})

def dressed(o):
    sheet = Sheet(o); b = Body(sheet, o.get('extra') == 'straw'); rows, arms, legs = fit(o, sheet, Sheet(BODIES[0])); u, w = o['near']; col = o.get('collar'); chest = {'chest': 1}
    near = lambda v, z, y: u + (1 - abs(2 * y - 1)) * w if v > 240 else z
    hug = lambda x, m: max(-m, min(m, x)); top = o.get('top', 0); nape = o.get('nape'); skin = lambda x, v, view: (x, max(v, 212 if view == 'B' else 240)) if v < 246 and o.get('spine') else (nape, 186) if v < 235 and view == 'B' and nape and nape is not True else (x * .25, 222) if v < 235 and view == 'F' and col == 'tall' else (x * .55, (186 if nape else 206) if view == 'B' else 240) if v < 235 else (x, top) if v < top else (hug(x, 62), max(v, 300)) if o.get('stripe') and (v < 292 or v > 480) else (hug(x, 76) if v > 535 and v > o.get('hem', 0) + 1 else x, v)
    limb(b, [(v, -h, h, f, k, q) for v, h, f, k, q in rows], '', 10, 2.7, near, turn=0, tidy=skin, flat=lambda v: bool(o.get('plain')) and v < 480 or v < (380 if o.get('mask') else 280) or v > (o.get('hem', 600) if o.get('wrap') and not o.get('wrapside') else 480), wrap=o.get('wrap'), wrapin=o.get('wrapin', (0, 2000)), wrapside=o.get('wrapside', 0), drape=o.get('hem', 0) > 590); head(b, o.get('hat') or o.get('cap'), o.get('clown') or o.get('mask') and 'mask', o.get('cap'), 113 if o.get('dive') else 0, o.get('hood'), o.get('laurel'))
    for side in 'LR':
        limb(b, o['_left'] if side == 'L' and o.get('asym') else arms, side, 7, 2.3, wrap=bool(o.get('odd')) and side == 'R', tidy=lambda x, v, view: (math.copysign(max(abs(x), 84), x), max(v, 288, top)) if v < max(300, top) else (x, min(v, 622) if o.get('mask') else v), flat=lambda v, side=side: bool(o.get('watch')) and side == 'R' and v > 528); hand(b, side, o.get('metal') == 'L' and side == 'R')
        limb(b, legs, side, 8, 2.4, lambda v, z, y: max(z + 9 * (1 - y), 536 if v < o.get('apron', 0) else 0), behind=o.get('apron', 0), wrap=bool(o.get('odd')) and side == 'R' or bool(o.get('wrapin')), wrapin=(0, o['wrapin'][1]) if o.get('wrapin') else (0, 2000), tidy=lambda x, v, view: (hug(x, 78), v) if v < 640 else (x, min(v, o.get('sock', 2000))), flat=lambda v: v < (570 if o.get('stripe') or o.get('wrapin') else 633.5)); foot(b, side, o.get('boots', 0 if o.get('shoe') else 2), o.get('shoe'))
    if col: shell(b, COLLARS[col], chest, gap={'shirt': 1, 'wide': 1, 'fur': 1, 'tall': 0}.get(col, 2), plain={'wide': (546, 232), 'down': (556, 234)}.get(col), low=o.get('low', 222) if col == 'down' else 0)
    if o.get('cap'): cap(b, o['cap'])
    if o.get('robe'): robe(b, o['robe'], o.get('robenear', (482, 2000)))
    if o.get('panel'): panel(b, o['panel'])
    for k, piece in (('pauldron', pauldron), ('laurel', laurel), ('wizard', wizard), ('cyber', cyber), ('knight', knight), ('mask', mask), ('spine', spine), ('extra', None)):
        if o.get(k): (piece or globals()[o[k]])(b)
    for k, piece in (('beard', beard), ('apron', apron), ('dive', dive)):
        if o.get(k): piece(b)
    if o.get('clown'):
        ruff(b)
        for v, bone in ((360, 'chest'), (427, 'spine'), (496, 'hips')): ball(b, 0, v, 463, 17, {bone: 1})
    if o.get('belt'):  # el nudo y las puntas del cinturón
        hip, dark = {'hips': 1}, (192, 496); ball(b, 0, 495, 459, 13, hip)
        for d0, d1, v1 in ((5, 27, 630), (-5, -31, 618)): rod(b, [(d0, 500, 453), ((d0 + d1) / 2, 545, 451), (d1, v1, 456)], [6, 7, 7], [dark] * 3, hip)
    if o.get('hat'): shell(b, HAT, {'head': 1}, head=True)
    if o.get('rag'):  # los jirones de la camisa, por debajo de la cazadora
        c = circle(14, 2.7, 0); f, k = 458, 598; ring = lambda v, h, dv: ([pos(h * x, v + dv * (j % 2) + dv * .5 * (j % 3 == 0), (f + k) / 2 + (k - f) / 2 * y * h / 100) for j, (x, y) in enumerate(c)], [((h - 8) * x, min(v, 592), 0) for x, y in c])
        R = [(np.array(p), d, {'hips': 1}) for p, d in (ring(548, 97, 0), ring(592, 102, 40))]; b.tube(R, '', 14, lambda d, view, h: ('F' if view[2] < 0 else 'B') if d is None else sheet.uv('F', CF - d[0], d[1]) if view == 'F' else sheet.uv('B', CB + d[0], d[1]), cap=(False, False))
    if o.get('tools'):  # la linterna y la palanca, colgadas del cinturón
        hip = {'hips': 1}; rod(b, [(90, 500, 512), (87, 514, 512), (82, 522, 514), (77, 553, 516)], [11, 11, 7, 7], [(104, 508), (106, 516), (116, 532), (120, 542)], hip)
        rod(b, [(-91, 632, 516), (-90, 530, 514), (-89, 486, 512), (-89, 470, 500), (-89, 474, 487), (-89, 494, 480)], [4, 4.5, 4, 4, 4, 3], [(286, 612), (281, 540), (279, 505), (279, 500), (279, 500), (279, 500)], hip)
    return sheet, b

def build(o):
    if o.get('wear'): return save(o, *dressed(o))
    sheet = Sheet(o); b = Body(sheet); near = lambda v, z, y: 476 + (1 - abs(2 * y - 1)) * 13 if v > 240 else z  # el costado, que de lado lo tapa el brazo
    limb(b, [(v, -h, h, f, k, w) for v, h, f, k, w in TORSO], '', 10, 2.7, near, turn=0, tidy=lambda x, v, view: (x, max(v, 240)), flat=lambda v: v < 280 or v > 480); head(b)
    for side in 'LR':
        limb(b, ARM, side, 7, 2.3, tidy=lambda x, v, view: (math.copysign(max(abs(x), 80), x), max(v, 288)) if v < 300 else (x, v)); hand(b, side); limb(b, LEG, side, 8, 2.4, lambda v, z, y: z + 9 * (1 - y), flat=lambda v: v < 633.5); foot(b, side)
    if o.get('glitch'):  # dos texturas juntas: la buena y la rota. La vista de lado solo enseña el lado roto: el derecho la toma de la buena
        bad = Sheet(o, True); side = [(*s, s[0] + bw * z, s[1] + bh * z) for k in ('S', 'hS', 'mS') for s, (_, _, bw, bh, z) in ((Sheet.AT[k], Sheet.BOX[k]),)]
        for t in b.I: x, y = np.mean([b.UV[i] for i in t], 0) * Sheet.SIZE; ok = np.mean([b.V[i][0] for i in t]) > 0 and any(p <= x <= r and q <= y <= w for p, q, r, w in side); [b.UV.__setitem__(i, (b.UV[i][0] / 2 + (0 if ok else .5), b.UV[i][1])) for i in t]
        # el costado del tronco lo tapa el brazo en la lámina: cuadros nuevos, a juego con los de delante, en el hueco libre de la textura
        ink = bad.tex[190:470].reshape(-1, 3); ink = np.median(ink[(ink[:, 0] > 150) & (ink[:, 1] < 40)], 0).astype(np.uint8); y, x = np.mgrid[0:150, 0:60]; bad.tex[190:340, 360:420] = np.where((((x + 1) // 15.6 + (y - 9) // 15.6) % 2 > 0)[..., None], ink, 0)
        for t in b.I:
            z, h = [b.V[i][2] / K + CS for i in t], [SOLE - b.V[i][1] / K for i in t]
            if np.mean([b.V[i][0] for i in t]) < 0 and all(set(b.WT[i]) <= {'chest', 'spine', 'hips'} for i in t) and min(h) > 240 and np.mean([b.UV[i][0] for i in t]) * Sheet.SIZE * 2 - Sheet.SIZE < 216 and np.mean([b.UV[i][0] for i in t]) * Sheet.SIZE * 2 - Sheet.SIZE > 140: [b.UV.__setitem__(i, (.5 + (362 + (q - 460) * .4) / Sheet.SIZE / 2, (192 + (r - 240) * .4) / Sheet.SIZE)) for i, q, r in zip(t, z, h)]
        sheet.tex = np.hstack([sheet.tex, bad.tex])
    return save(o, sheet, b)

def save(o, sheet, b):
    # une los vértices iguales
    key, V, N, UV, W, idx = {}, [], [], [], [], []
    for tri in b.I:
        for i in tri:
            w = [0.] * 18; [w.__setitem__(B[k], v) for k, v in b.WT[i].items()]; q = (*np.round(b.V[i], 5), *np.round(b.UV[i], 4), *np.round(b.N[i], 2), *np.round(w, 2))
            if q not in key: key[q] = len(V); V.append(b.V[i]); N.append(b.N[i]); UV.append(b.UV[i]); W.append(w)
            idx.append(key[q])
    n = len(V); buf = struct.pack('<II', n, len(idx)) + np.array(V, '<f4').tobytes() + np.array(UV, '<f4').tobytes() + np.array([[*np.round(np.clip(q, -1, 1) * 127), 0] for q in N], np.int8).tobytes(); si, sw = [], []
    for w in W: l = sorted(enumerate(w), key=lambda x: -x[1])[:4]; q = [round(x / sum(y for _, y in l) * 255) for _, x in l]; q[0] += 255 - sum(q); si.append([k if x else 0 for (k, _), x in zip(l, q)]); sw.append(q)
    buf += np.array(si, np.uint8).tobytes() + np.array(sw, np.uint8).tobytes() + np.array(idx, '<u2').tobytes(); name = 'c%02d' % o['id']; open(os.path.join(OUT, name + '.bin'), 'wb').write(buf)
    try: from PIL import Image; Image.fromarray(cv2.cvtColor(sheet.tex, cv2.COLOR_BGR2RGB)).quantize(256, method=Image.Quantize.MAXCOVERAGE, kmeans=8, dither=0).save(os.path.join(OUT, name + '.png'), optimize=True)
    except ImportError: cv2.imwrite(os.path.join(OUT, name + '.png'), sheet.tex)
    J = [];
    for bone in BONES: side = bone[-1] if bone[-1] in 'LR' else ''; d, v, s = JOINTS[bone[:-1] if side else bone]; J.append([round(float(x), 4) for x in pos(-d if side == 'L' else d, v, s)])
    print(o['name'], n, 'vértices', len(idx) // 3, 'triángulos'); return dict(id=o['id'], name=o['name'], voice='m', height=HEIGHT, joints=J, tips=[[round(float(x), 4) for x in pos(g * TIP[0], *TIP[1:])] for g in (-1, 1)])

if __name__ == '__main__':
    f = os.path.join(OUT, 'models.json'); m = json.load(open(f, encoding='utf-8')); m['bones'] = BONES; assert [o['id'] for o in BODIES] == list(range(len(BODIES))), 'los números van seguidos'
    some = [int(x) for x in sys.argv[1:]]; old = {c['id']: c for c in m['characters']} if some else {}  # con números detrás, solo rehace esos
    with Pool(6) as p: new = {c['id']: c for c in p.map(build, [o for o in BODIES if not some or o['id'] in some or o['id'] not in old])}
    m['characters'] = [new.get(o['id']) or old[o['id']] for o in BODIES]
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':')); open(f, 'w', encoding='utf-8', newline='\n').write(dump(m))
    open(os.path.join(ROOT, 'shared', 'characters.js'), 'w', encoding='utf-8', newline='\n').write('// Generado por tools/build-bodies.py\nexport const CHARACTERS = ' + dump([{'id': o['id'], 'name': o['name'], 'voice': 'm', 'height': HEIGHT} for o in BODIES]) + ';\n')
