// El río: un puente colgante atascado de coches y camiones sobre un canal hormigonado. Por debajo, una pasarela que rodea los pilares y une los dos muelles; arriba, un trozo de calle a cada orilla.
// x: oeste → este · z: norte → sur · y: alto. El puente cruza de oeste a este y el mapa es el mismo del derecho que dándole media vuelta: lo que se pone en una orilla sale en la otra. Quien cae al agua, se ahoga.
import { obra } from './obra.js';
export const WATER = -7.4, LOW = -4.2; // el agua y el suelo de los muelles y de la pasarela
export const INFO = {
  id: 'rio', name: 'El río', text: 'Un puente atascado y una pasarela por debajo: no te caigas al agua', event: 'fog', start: 'none', end: 'none', minute: 'none', special: 'none', warn: 'none', say: 'Sube la niebla del río', rush: { name: 'Bruma de río', text: 'La niebla sube del agua una y otra vez', pa: 'none' }, links: 4.4, fall: -8.4, lim: [-27.1, 27.1, -25.1, 25.1],
  words: { fall: ['Te has caído al río', 'Has empujado al río a', 'al río', 'se ha caído al río', 'El agua está helada'] },
  stage: { p: [.4, 0, -1.7], yaw: Math.PI + .2, cam: [.7, 1.45, 2.5], face: 0, tilt: -.04, menu: .06, vote: .24, end: -.3 }, shot: [[-15.4, 2.6, 20], -.72, -.02],
};
const M = obra(), { add, stop, wall, slab, stair, rail, node, grid, steps } = M; export const { BOXES, KIND, STAIRS, RAILS, NODES } = M; const SKY = 44, DEEP = -9, L = LOW;
const turn = (s, a, b) => s > 0 ? [a, b] : [-b, -a]; // el mismo tramo, o el de la otra orilla
const put = (k, x0, y0, z0, x1, y1, z1) => { for (const s of [1, -1]) { const [a, b] = turn(s, x0, x1), [c, d] = turn(s, z0, z1); add(k, a, y0, c, b, y1, d); } }, fence = (ax, c, a, b, y, h, t) => { for (const s of [1, -1]) rail(ax, c * s, ...turn(s, a, b), y, h, t); };
const climb = (k, ax, x0, x1, z0, z1, a, b, n, dir, thin, low) => { for (const s of [1, -1]) stair(k, ax, ...turn(s, x0, x1), ...turn(s, z0, z1), a, b, n, dir * s, thin, low); }, pierce = l => l.map(([a, b, ...r]) => [a, b, ...r]);

// ---------- las orillas: calle, muelle y sala de bombas bajo la calle ----------
for (const [z0, z1] of [[-28, -5.4], [5.4, 28]]) put('calle', 18, DEEP, z0, 28, 0, z1); put('calle', 18, -.8, -5.4, 28, 0, 5.4); put('muelle', 18, DEEP, -5.4, 28, L, 5.4); put('sala', 25.2, L, -5.4, 28, -.8, 5.4);
for (const s of [1, -1]) wall('muro', 'x', ...turn(s, 18, 18.5), -5.4, 5.4, L, -.8, pierce(s > 0 ? [[-3.9, -1.9, L, -1.7], [1.9, 3.9, L, -1.7]] : [[-3.9, -1.9, L, -1.7], [1.9, 3.9, L, -1.7]]));
put('muelle', 14, DEEP, -28, 18, L, 28);
export const PUMPS = [[22.4, -3.2], [22.4, 0], [22.4, 3.2]]; for (const [x, z] of PUMPS) put('bomba', x - .7, L, z - .6, x + .7, L + 1.5, z + .6);
climb('esc', 'z', 16.3, 18, 14, 20, L, 0, 18, 1, 0, DEEP); put('calle', 16.3, DEEP, 20, 18, 0, 21.8); climb('esc', 'z', 16.3, 18, -20, -14, L, 0, 18, -1, 0, DEEP); put('calle', 16.3, DEEP, -21.8, 18, 0, -20);
for (const [a, b] of [[7.02, 20], [21.8, 25], [-20, -7.02], [-25, -21.8]]) { put('pretil', 18, 0, a, 18.3, .32, b); fence('x', 18.15, a, b, .32, .9); } fence('x', 16.36, 20, 21.8, 0, 1.05, 'tubo'); fence('x', 16.36, -21.8, -20, 0, 1.05, 'tubo'); fence('z', 21.74, 16.3, 18, 0, 1.05, 'tubo'); fence('z', -21.74, 16.3, 18, 0, 1.05, 'tubo');

// ---------- el puente ----------
export const HATCH = [-3, 1.8, 5.2, 6.8], TOWERS = [5.2, 6.8, 7.05, 8.5, 18]; const holes = [HATCH, [-HATCH[1], -HATCH[0], -HATCH[3], -HATCH[2]]]; // trampillas de la acera por las que se baja a la pasarela, y las torres
slab('tablero', -18, 18, -7, 7, -1, 0, holes); for (const s of [1, -1]) slab('acera', -18, 18, ...turn(s, 4.6, 7), 0, .15, holes.filter(h => Math.sign(h[2]) === s));
fence('z', 6.93, -18, 18, .15, 1.05); fence('z', 5.24, HATCH[0] + .1, HATCH[1], .15, 1, 'tubo'); fence('x', 1.84, 5.2, 6.9, .15, 1, 'tubo');
for (const z of [1.5, 4.3]) for (const s of [1, -1]) add('viga', -18, -1.6, ...[turn(s, z, z + .45)[0]], 18, -1, turn(s, z, z + .45)[1]);
for (const s of [1, -1]) wall('pilar', 'x', ...turn(s, 5, 7), -4.8, 4.8, DEEP, -1, [[-1.1, 1.1, L, -1.7]]);
{ const [x0, x1, z0, z1, h] = TOWERS; put('torre', x0, DEEP, z0, x1, h, z1); put('torre', x0, DEEP, -z1, x1, h, -z0); for (const [a, b] of [[8.4, 9.8], [15.8, 17.4]]) put('torre', x0 + .1, a, -z0, x1 - .1, b, z0); }

// ---------- la pasarela: del muelle al anillo de cada pilar y de un anillo a otro ----------
put('rejilla', 3, L - .15, -6.9, 8.6, L, 6.9); put('rejilla', 8.6, L - .15, -1.4, 14, L, 1.4); add('rejilla', -3, L - .15, -1.4, 3, L, 1.4);
climb('peldano', 'x', -3, 3, 5.2, 6.8, L, .15, 18, -1, .14);
for (const z of [-1.36, 1.36]) { fence('z', z, 8.6, 14, L, 1, 'tubo'); rail('z', z, -3, 3, L, 1, 'tubo'); } for (const [a, b] of [[-6.9, -1.4], [1.4, 5.2]]) fence('x', 3.04, a, b, L, 1, 'tubo'); for (const [a, b] of [[-6.9, -1.4], [1.4, 6.9]]) fence('x', 8.56, a, b, L, 1, 'tubo'); fence('z', 6.86, 3, 8.6, L, 1, 'tubo'); fence('z', -6.86, 3, 8.6, L, 1, 'tubo');

// ---------- las calles: una terraza sobre el soportal y una obra ----------
export const DECK = 3.7; put('losa', 23.9, 3.3, 9, 27, DECK, 25); climb('esc', 'z', 25.3, 27, 3.4, 9, 0, DECK, 16, 1); put('peto', 23.9, DECK, 9, 24.15, DECK + .95, 25); put('peto', 24.15, DECK, 9, 25.3, DECK + .95, 9.25); for (const z of [9.3, 14.4, 19.5, 24.6]) put('columna', 23.95, 0, z - .3, 24.55, 3.3, z + .3);
put('cont', 22.6, 0, -20.4, 25, 2.6, -14.4); put('cont2', 24.6, 0, -12.6, 27, 2.6, -8); put('obra', 25.2, 0, -23.8, 26.8, 1.1, -22.2);
export const JERSEY = [[20.2, -9.6, 0], [19.6, -21.8, 1], [21.4, 7.6, 0], [20, 17.4, 1], [-9.6, -.35, 1], [1.5, 3.3, 1]]; for (const [x, z, a] of JERSEY) a ? put('jersey', x - .28, 0, z - 1.1, x + .28, .95, z + 1.1) : put('jersey', x - 1.1, 0, z - .28, x + 1.1, .95, z + .28);
export const TREES = [[21.2, 12.6], [21.2, 21.8], [20.4, -5.6]]; for (const [x, z] of TREES) put('jardin', x - .8, 0, z - .8, x + .8, .5, z + .8);
export const CRATES = [[15.2, -9.4, 1.1], [15.4, 8.6, 1.1], [17.3, 11.2, 1.1], [17.3, 23.8, 1.1], [16.9, -11.6, .9]]; for (const [x, z, h] of CRATES) put('cajon', x - .55, L, z - .55, x + .55, L + h, z + .55);

// ---------- vehículos: [tipo, centro x, centro z, hacia dónde mira (0 este, 1 sur, 2 oeste, 3 norte), color] ----------
export const CARS = [['camion', -4.2, 2.6, 0, 0], ['bus', 6.6, -2.7, 2, 0], ['coche', -12.6, -2.9, 2, 1], ['coche', -13, 1.5, 0, 2], ['furgon', -4.6, -2.9, 2, 3], ['coche', 4.2, 2.3, 1, 0], ['coche', 9.4, 3, 0, 4], ['coche', 15.2, -2.2, 3, 2], ['camion', 13.9, 1.5, 0, 1], ['coche', 22.2, -4.6, 1, 3], ['furgon', -22.4, 5, 3, 1], ['coche', -21.6, -14.6, 1, 4], ['coche', 21.8, 13.6, 3, 1], ['coche', -23.2, -1.6, 2, 0]];
export const SHAPES = { coche: [4.3, 1.8, [[-2.15, 2.15, .28, .92], [-1.75, .95, .9, 1.44]]], furgon: [5, 2, [[-2.5, 1.7, .3, 2.2], [1.7, 2.5, .3, 1.15]]], camion: [8.4, 2.5, [[-4.2, 1.9, .5, 3.5], [2.1, 4.2, .4, 2.7]]], bus: [9.6, 2.5, [[-4.8, 4.8, .3, 3.05]]] }; // largo, ancho y trozos [desde, hasta, abajo, arriba]
export const lay = (d, x, z, a, b, w) => { const s = d === 0 || d === 1 ? 1 : -1, [p, q] = s > 0 ? [a, b] : [-b, -a]; return d % 2 ? [x - w, z + p, x + w, z + q] : [x + p, z - w, x + q, z + w]; };
for (const [t, x, z, d] of CARS) { const [, w, l] = SHAPES[t]; for (const [a, b, y0, y1] of l) { const q = lay(d, x, z, a, b, w / 2 - (t === 'coche' && y0 > .5 ? .12 : 0)); add('auto', q[0], y0 < .6 ? 0 : y0, q[1], q[2], y1, q[3]); } }

// ---------- casas y límites ----------
put('casa', 27, 0, -28, 29, 14, 28); put('valla', 18, 0, 25, 27, 2.3, 25.2); put('valla', 18, 0, -25.2, 27, 2.3, -25); put('reja', 14, L, 25, 18, L + 2.2, 25.12); put('reja', 14, L, -25.12, 18, L + 2.2, -25);
stop(-34, -14, 25, 34, SKY, 28); stop(-34, -14, -28, 34, SKY, -25); stop(27, 0, -28, 34, SKY, 28); stop(-34, 0, -28, -27, SKY, 28);

export const ZONES = [
  ['puente oeste', -18, -6, -4.6, 4.6, 0], ['puente centro', -6, 6, -4.6, 4.6, 0], ['puente este', 6, 18, -4.6, 4.6, 0], ['acera norte', -18, 18, -7, -4.6, .15], ['acera sur', -18, 18, 4.6, 7, .15], ['pasarela', -3, 3, -1.4, 1.4, L], ['anillo este', 3, 8.6, -6.9, 6.9, L], ['anillo oeste', -8.6, -3, -6.9, 6.9, L],
  ['muelle este', 14, 18, -25, 25, L], ['muelle oeste', -18, -14, -25, 25, L], ['bombas este', 18.5, 25.2, -5.4, 5.4, L], ['bombas oeste', -25.2, -18.5, -5.4, 5.4, L], ['calle este', 18, 27, -25, 25, 0], ['calle oeste', -27, -18, -25, 25, 0], ['terraza este', 23.9, 27, 9, 25, DECK], ['terraza oeste', -27, -23.9, -25, -9, DECK],
];

// ---------- partida: cada punto vale también para la otra orilla ----------
const twin = l => l.flatMap(p => { const q = [...p], i = typeof p[0] === 'string' ? 1 : 0; q[i] = -p[i] || 0; q[i + 2] = -p[i + 2] || 0; if (!i && p.length > 3) q[3] = p[3] + Math.PI; return [p, q]; });
export const SPAWNS = twin([[20.6, 0, -23.6, 2.6], [20.4, 0, -12.4, 1.8], [25.8, 0, -1.4, 1.5], [22.4, 0, 9, 1], [19.6, 0, 23.8, .6], [25.6, DECK, 22, .4], [25.8, DECK, 12, .9], [15.2, L, -17.6, 2.8], [15.4, L, 12, .3], [20.4, L, 1.6, 1.2], [7.8, L, -5.9, 1.8], [13.6, .15, 5.9, .9], [.2, 0, -.9, 1.7]]);
export const ITEMS = twin([['med', 24, L, 1.6], ['med', 26.2, DECK, 17.2], ['med', 23.8, 0, -13.4], ['med', 11.2, .15, 6], ['ammo', 24, L, -1.6], ['ammo', 15.2, L, 16.6], ['ammo', 25.6, 0, 20.6], ['ammo', 4, L, -5.6], ['ammo', 16.8, 0, -.4], ['med', 15, L, -20.6]]);
export const RACKS = twin([[20, L, -4], [26, DECK, 24.2], [23.4, 0, -22], [7.8, L, 4], [15.2, L, -4.6], [19.4, 0, 3], [25.6, 0, 11.6], [10.8, .15, -5.8], [1.5, L, 0]]);
export const BARRELS = twin([[24.4, L, 4.4], [17.4, L, 6.6], [14.7, L, -13], [21, 0, -17.2], [26.4, 0, -6.8], [23, 0, 18.4], [4, L, 4], [25, DECK, 14.6], [2.3, 0, -.7]]);
export const POWER_SPOTS = [[0, 0, -4], ...twin([[24.2, L, 0], [25.6, DECK, 20], [6.2, 0, .2]])];

for (const [x, z] of [[18.25, -2.9], [19.7, -2.9], [18.25, 2.9], [19.7, 2.9], [16.6, 2.9], [16.6, -2.9]]) for (const s of [1, -1]) node(x * s, L, z * s, .6); for (const s of [1, -1]) { for (const x of [4.2, 6, 7.8]) node(x * s, L, 0, .6); for (const z of [-5.9, -3.4, 3.4, 5.9]) for (const x of [4, 7.8]) node(x * s, L, z * s, .8); for (const z of [-5.9, 5.9]) node(6 * s, L, z * s, .6); for (const x of [10, 12.6, 15]) node(x * s, L, 0, .8); }
for (const s of [1, -1]) { for (const z of [20.9, -20.9]) { node(17.2 * s, 0, z * s, .5); node(18.9 * s, 0, z * s, .5); } node(26.1 * s, DECK, 10 * s, .5); node(26.1 * s, 0, 2.6 * s, .5); node(-3.9 * s, .15, 6 * s, .5); node(21.2 * s, 0, -21.4 * s, .5); node(21.2 * s, 0, -18.6 * s, .5); for (const x of [-3, -.9, 1.2, 2.6]) node(x * s, .15, 4.9 * s, .6); }
steps(); node(0, L, 0, .8); grid(-17, 17, -5.6, 5.6, .15, 2.8); for (const z of [-4, -.4, .4, 4]) grid(-17.4, 17.4, z, z, 0, 2.5, 1.9); for (const s of [1, -1]) { grid(...turn(s, 19.2, 26.4), -24, 24, 0, 2.9); grid(...turn(s, 25.2, 26.3), ...turn(s, 10, 24.4), DECK, 2.8); grid(...turn(s, 14.9, 17.3), -24, 24, L, 3); grid(...turn(s, 19.6, 24.4), -4.6, 4.6, L, 2.8); }
