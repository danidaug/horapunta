// Hormigón: la nave de los pórticos (pared recta a un lado, inclinada al otro y tiras de luz entre vigas), el atrio de dos galerías con su claraboya y la plaza hundida con la torre de bloques.
// x: oeste → este · z: norte → sur · y: alto. Aquí todo son masas de hormigón: cada caja es a la vez pared, choque y decorado.
export const INFO = {
  id: 'hormigon', name: 'Hormigón', text: 'Una nave colosal, un atrio y una torre de bloques', event: 'fog', start: 'none', end: 'none', minute: 'none', special: 'none', warn: 'none', say: 'Se levanta una nube de cemento', rush: { name: 'Polvo de cemento', text: 'La nube de cemento vuelve una y otra vez', pa: 'none' }, links: 4.4, lim: [-23.1, 25.5, -26.1, 26.1],
  stage: { p: [15.4, 0, 9.3], yaw: Math.PI + .2, cam: [14.75, 1.7, 13.7], face: 0, tilt: -.02, menu: .06, vote: .24, end: -.3 }, shot: [[13.4, 1.4, 12], -.05, .3],
};
export const BOXES = [], KIND = []; // [x0,y0,z0,x1,y1,z1,(1: límite invisible)] y qué es cada caja
const add = (k, ...b) => { BOXES.push(b); KIND.push(k); return b; }, BASE = -4, SKY = 44;
add('', -140, -6, -140, 140, BASE, 140);
// Muro con huecos. ax: eje del grosor · c0..c1: grosor · a..b: largo · huecos: [desde, hasta, abajo, arriba]
const wall = (k, ax, c0, c1, a, b, y0, y1, holes = []) => {
  const cut = [...new Set([a, b, ...holes.flatMap(h => [h[0], h[1]])])].sort((p, q) => p - q), put = (u, v, p, q) => q - p > .001 && (ax === 'x' ? add(k, c0, p, u, c1, q, v) : add(k, u, p, c0, v, q, c1)); let last = null; const cols = [];
  for (let i = 0; i + 1 < cut.length; i++) { const u = cut[i], v = cut[i + 1], l = holes.filter(h => h[0] < v - .001 && h[1] > u + .001).sort((p, q) => p[2] - q[2]), id = l.map(h => h.join()).join('|'); if (last && last.id === id) last.v = v; else cols.push(last = { u, v, l, id }); }
  for (const { u, v, l } of cols) { let p = y0; for (const h of l) { put(u, v, p, h[2]); p = h[3]; } put(u, v, p, y1); }
};
// Escalera maciza: eje, x0, x1, z0, z1, altura de partida, de llegada, peldaños y hacia dónde sube (1: hacia más x o z)
export const STAIRS = []; const stair = (k, ax, x0, x1, z0, z1, a, b, n, dir, under = a) => { STAIRS.push([ax, x0, x1, z0, z1, a, b, dir]); for (let i = 0; i < n; i++) { const y = a + (b - a) * (i + 1) / n, p = dir > 0 ? i / n : 1 - (i + 1) / n, q = p + 1 / n; ax === 'x' ? add(k, x0 + (x1 - x0) * p, under, z0, x0 + (x1 - x0) * q, y, z1) : add(k, x0, under, z0 + (z1 - z0) * p, x1, y, z0 + (z1 - z0) * q); } };

// ---------- suelos ----------
export const POOL = [-17, -1, 6, 22, 4, .24, .45]; // la hondonada de la torre: x0, x1, z0, z1, escalones, alto y fondo
add('fn', 7, BASE, -27, 27, 0, 27); add('fc', -24, BASE, -26, 7, 0, 2.4); { const [x0, x1, z0, z1, n, h, d] = POOL; add('fp', -24, BASE, 2.4, 7, 0, z0); add('fp', -24, BASE, z1, 7, 0, 26); add('fp', -24, BASE, z0, x0, 0, z1); add('fp', x1, BASE, z0, 7, 0, z1);
  for (let i = 0; i < n; i++) { const a = i * d, b = a + d, y = -(i + 1) * h; add('sp', x0 + a, BASE, z0 + a, x1 - a, y, z0 + b); add('sp', x0 + a, BASE, z1 - b, x1 - a, y, z1 - a); add('sp', x0 + a, BASE, z0 + b, x0 + b, y, z1 - b); add('sp', x1 - b, BASE, z0 + b, x1 - a, y, z1 - b); } add('fp', x0 + n * d, BASE, z0 + n * d, x1 - n * d, -n * h, z1 - n * d); }

// ---------- la nave ----------
const BEAM = 14 / 3, GAP = 4.8; export const NAVE = { x0: 8, leg: 9.4, top: 14, soffit: 11, r: 3.4, z0: -26, z1: 26, foot: 21.3, lean: y => 25.4 - .35 * y };
export const BEAMS = [...Array(6)].map((_, i) => [NAVE.z0 + i * (BEAM + GAP), NAVE.z0 + i * (BEAM + GAP) + BEAM]), GAPS = BEAMS.slice(1).map((b, i) => [BEAMS[i][1], b[0]]); // vigas y huecos por donde entra el sol
wall('n', 'x', 7, 8, -27, 27, 0, 14, [[-20.2, -17.6, 0, 2.8], [-20, -18, 7.2, 9.8], [-10.6, -8.4, 0, 2.8], [-11.7, -9.6, 3.6, 6.4], [-1.6, 1.4, 0, 2.9], [8.2, 10.8, 0, 3.2], [17.4, 20.4, 0, 4.2]]);
add('n', 8, 0, -27, 27, 14, -26); add('n', 8, 0, 26, 27, 14, 27);
for (const [a, b] of BEAMS) { add('b', 8, NAVE.soffit, a, 27, 14, b); add('b', 8, 0, a, NAVE.leg, NAVE.soffit, b); for (const [w, h] of [[.45, 2.1], [1.1, 1.15], [2.1, .42]]) add('i', NAVE.leg, NAVE.soffit - h, a, NAVE.leg + w, NAVE.soffit, b); } // la esquina curva, a escalones para chocar
for (let i = 0; i < 7; i++) add('sn', NAVE.foot + i * .5, 0, -26, i < 6 ? NAVE.foot + (i + 1) * .5 : 27, (i + 1) * .24, 26); for (let y = 1.68; y < 13.99; y += .44) add('i', NAVE.lean(y + .22), y, -26, 27, Math.min(14, y + .44), 26); // gradas y pared inclinada
add('s', 8, 3.2, GAPS[1][0], 10.5, 3.6, GAPS[1][1]); add('p', 10.2, 2.8, GAPS[1][0], 10.6, 4.6, GAPS[1][1]); add('s', 8, 6.8, GAPS[0][0], 9.7, 7.2, GAPS[0][1]); // balcón y repisa sobre la nave
export const BLOCKS = [[12, 14.6, -17.4, -16.4, 1.15], [17, 18, -21, -18.2, 2.3], [11.6, 12.6, -6, -3.4, 1.15], [16.4, 19, -9.6, -8.6, 1.15], [10.8, 11.8, 3.6, 6.2, 2.3], [18, 19, 2.6, 5.2, 1.15], [11.2, 13.6, 13.2, 14.2, 1.15], [17.4, 19.8, 16, 17, 1.15], [12.2, 13.2, 20.6, 23, 2.3], [18, 19, 21.4, 23.6, 1.15], [13.6, 14.6, -24.4, -22, 1.15],
  [-6, -3.4, 3.7, 4.6, 1.15], [-14.6, -13.6, 3.2, 5, 1.15], [2.4, 3.4, 7.6, 10.4, 1.15], [4.4, 5.8, 13.2, 14.6, 2.3], [.4, 1.4, 14.4, 17, 1.15], [-21.6, -19.2, 15.6, 16.6, 1.15], [-20.2, -19.2, 9.6, 12, 1.15], [-11, -8.6, -15, -14, 1.15], [-4.4, -3.4, -13, -10.8, 1.15]]; // monolitos para cubrirse
for (const [x0, x1, z0, z1, h] of BLOCKS) add('m', x0, 0, z0, x1, h, z1);

// ---------- el atrio ----------
const H1 = 3.6, H2 = 7.2, TOP = 11, CEIL = 11.6; export const VOID = [-15, 1, -20.5, -8.5], LIGHT = [-7, 1, -20.5, -8.5]; // el hueco entre galerías y la claraboya
wall('w', 'z', -26, -25, -24, 7, 0, CEIL, [[-20.4, -19.8, 4.7, 5.3], [-13.4, -12.8, 4.7, 5.3], [2.6, 3.2, 4.7, 5.3]]); wall('w', 'x', -24, -23, -25, -2.5, 0, CEIL, [[-18.2, -17.6, 4.7, 5.3], [-11, -10.4, 4.7, 5.3], [-22.6, -22.1, 7.4, 10.2]]);
wall('w', 'z', -3.5, -2.5, -23, 7, 0, CEIL, [[-20, -17.6, 0, 2.7], [-10.8, -8.2, 0, 2.7], [2.2, 4.8, 0, 2.7], [-19, -16.4, H1, 6.3], [-11.4, -9, H1, 6.3], [1.6, 4, H1, 6.3], [-14.2, -13.7, 4.6, 9.8], [-6.6, -6.1, 4.6, 9.8], [-3.6, -3.1, 4.6, 9.8]]);
const slab = (x0, x1, z0, z1, y, k = 's') => add(k, x0, y - .4, z0, x1, y, z1);
slab(-23, -10.6, -25, -20.5, H1); slab(-5.6, 7, -25, -20.5, H1); slab(-10.6, -5.6, -23.4, -20.5, H1); slab(-23, -15, -20.5, -8.5, H1); slab(1, 7, -20.5, -8.5, H1); slab(-23, -6.4, -8.5, -3.5, H1); slab(-1.4, 7, -8.5, -3.5, H1); slab(-6.4, -1.4, -8.5, -5.1, H1); slab(1, 7, -20.5, -9.3, H2);
stair('st', 'x', -11, -5.6, -25, -23.4, 0, H1, 15, 1); stair('st', 'x', -6.4, -1, -5.1, -3.5, 0, H1, 15, -1); stair('st', 'z', 5.4, 7, -9.3, -4.8, H1, H2, 15, -1);
for (const b of [[-15, 2.8, -20.5, -14.6, 4.6, -8.5], [.6, 2.8, -20.5, 1, 4.6, -8.5], [-15, 2.8, -20.5, 1, 4.6, -20.1], [-15, 2.8, -8.9, 1, 4.6, -8.5], [.6, 6.4, -20.9, 1, 8.2, -8.9], [1, 6.4, -20.9, 7, 8.2, -20.5], [1, 6.4, -9.3, 5.4, 8.2, -8.9], // petos macizos
  [-10.9, H1, -23.4, -5.6, 4.6, -23.1], [-10.9, H1, -25, -10.6, 4.6, -23.4], [-6.4, H1, -5.4, -1.1, 4.6, -5.1], [-1.4, H1, -5.1, -1.1, 4.6, -3.5]]) add('p', ...b);
export const PILLARS = [[-14.8, -20.3], [-7, -20.3], [.8, -20.3], [-14.8, -8.7], [-7, -8.7], [.8, -8.7]]; for (const [x, z] of PILLARS) add('l', x - .7, 0, z - .7, x + .7, TOP, z + .7);
{ const [x0, x1, z0, z1] = LIGHT; add('c', -24, TOP, -26, x0, CEIL, -2.5); add('c', x0, TOP, -26, x1, CEIL, z0); add('c', x0, TOP, z1, x1, CEIL, -2.5); add('c', x1, TOP, -26, 7, CEIL, -2.5); for (const b of [[x0 - .45, z0, x0 + .45, z1], [x1 - .45, z0, x1 + .45, z1], [-15, z0 - .3, x1, z0 + .6], [-15, z1 - .6, x1, z1 + .3]]) add('g', b[0], 9.5, b[1], b[2], TOP, b[3]); } // techo, claraboya y sus vigas
const peep = (l, y = 1.25, s = .42) => l.map(u => [u - s / 2, u + s / 2, y, y + s]); // mirillas cuadradas: por ellas se ve y se dispara
wall('w', 'z', -14.9, -14.4, -23, -17, 0, 3.2, peep([-22, -20.7, -19.4, -18.1])); wall('w', 'z', -14.6, -14.1, 3.2, 7, 0, 3.2, peep([4.1, 5.3])); wall('w', 'x', -17.1, -16.6, -25, -22.6, 0, 3.2, peep([-23.6])); wall('w', 'x', -12.9, -12.4, -6.6, -3.5, 0, 3.2, peep([-5.6, -4.6])); wall('w', 'z', -14.9, -14.4, -23, -18.6, H1, TOP, [...peep([-21.8, -20], 5, .5), ...peep([-20], 8, .8)]); wall('w', 'x', -1.4, -.9, -25, -22.8, H1, 6.6, peep([-23.8], 4.9));

// ---------- la terraza sobre el soportal y la plaza ----------
slab(-23, 7, -2.5, 2.3, H1); add('p', -21, 2.8, 2, 7, 4.6, 2.4); export const COLUMNS = [-18.4, -12.6, -6.8, -1, 4.8]; for (const x of COLUMNS) add('l', x - .5, 0, 1.3, x + .5, 3.2, 2.3); stair('sp', 'z', -23, -21, 2.4, 7.8, 0, H1, 15, -1);
export const MASS = [[-24, -23, -2.5, 26, 9.4], [-23, -18.6, 21, 26, 5.2], [-23, -21.4, 18.4, 21, 3.4], [-18.6, 7, 25, 26, 8.2], [-23, -20, 24, 26, 12], [-3.6, 7, 25, 26, 11]]; for (const [x0, x1, z0, z1, h] of MASS) add('o', x0, 0, z0, x1, h, z1);
add('o', -16.4, 3.4, 22.4, -4, 7.6, 25); add('o', -13, 7.6, 21.6, -7, 10.2, 25); export const FEET = [[-15.4, 23.2], [-10.2, 23.2], [-5, 23.2]]; for (const [x, z] of FEET) add('l', x - .4, 0, z - .4, x + .4, 3.4, z + .4); // el bloque volado del sur
add('fp', 1, 0, 21.2, 7, 1.2, 25); stair('sp', 'z', 1, 3.6, 19.5, 21.2, 0, 1.2, 5, 1); add('p', 3.6, 0, 20.9, 7, 1.9, 21.2);
// La torre: un núcleo del que salen bloques desplazados
export const TOWER = [[-11.2, -.96, 12, -7.4, 4.1, 15.8], [-7.4, -.96, 12.6, -4, .2, 15.4], [-12.8, -.96, 13.2, -11.6, 2.4, 15], [-10.2, 4.1, 13, -8.4, 17.4, 14.8], [-12.9, 4.6, 11.6, -9.5, 7.6, 15.2], [-8.2, 3, 11.2, -5.2, 7.6, 14.6], [-12, 8, 11.4, -5.9, 11, 15.6], [-13, 8.2, 13, -12.2, 10.6, 15.6], [-12.4, 11.4, 11.8, -8.7, 13.4, 16.2], [-7.9, 11.3, 12.4, -5.3, 14.9, 15.2], [-11.8, 13.8, 12.6, -7.2, 15.6, 14.2], [-10.8, 15.9, 12.2, -8.8, 18.2, 15.6]]; for (const b of TOWER) add('t', ...b);
for (const b of [[-15, -.96, 17.6, -13.6, .2, 19], [-4.8, -.96, 8.6, -3.4, .2, 10]]) add('t', ...b);
export const GHOSTS = [[15.4, 0, -.2, .3], [-19.4, 0, -19, 2.2], [-20.6, 3.6, -22.8, 4], [6.4, 7.2, -16.6, 1.4], [-17, 0, 24, 5.2]]; for (const [x, y, z] of GHOSTS) add('', x - .3, y, z - .3, x + .3, y + 1.8, z + .3); // figuras tapadas con una sábana

// ---------- límites ----------
add('', 7, 14, -27, 27, SKY, 27, 1); add('', -24, CEIL, -26, 7, SKY, -2.5, 1); for (const [x0, x1, z0, z1, h] of MASS) add('', x0, h, z0, x1, SKY, z1, 1); add('', -16.4, 7.6, 22.4, -4, SKY, 25, 1); add('', -13, 10.2, 21.6, -7, SKY, 25, 1);
for (const b of [[-26, -24, -29, 29], [27, 29, -29, 29], [-24, 27, -29, -27], [-24, 27, 27, 29], [-24, 7, -27, -26], [-24, 7, 26, 27]]) add('', b[0], BASE, b[2], b[1], SKY, b[3], 1);

// ---------- zonas con nombre: [nombre, x0, x1, z0, z1, suelo] ----------
export const ZONES = [
  ['nave norte', 8, 24.5, -26, -9.5, 0], ['nave centro', 8, 24.5, -9.5, 7, 0], ['nave sur', 8, 24.5, 7, 26, 0], ['balcón', 8, 10.2, -11.87, -7.07, H1], ['atrio', -14.3, .3, -19.6, -9.4, 0], ['bajo la galería norte', -23, 7, -25, -20.5, 0], ['bajo la galería oeste', -23, -15.6, -20.5, -8.5, 0], ['bajo la galería este', 1.6, 7, -20.5, -8.5, 0], ['bajo la galería sur', -23, 7, -8.5, -3.5, 0],
  ['galería norte', -23, 7, -25, -20.5, H1], ['galería oeste', -23, -15, -20.5, -8.5, H1], ['galería este', 1, 7, -20.5, -8.5, H1], ['galería sur', -23, 7, -8.5, -3.5, H1], ['mirador', 1, 7, -20.5, -9.3, H2], ['soportal', -23, 7, -2.5, 2.4, 0], ['terraza', -23, 7, -2.5, 2, H1], ['plaza norte', -21, 7, 2.4, 6, 0], ['plaza oeste', -23, -17, 6, 21, 0], ['plaza este', -1, 7, 6, 19.5, 0], ['plaza sur', -18.6, .8, 22, 25, 0], ['hondonada', -15.2, -2.8, 7.8, 20.2, -.96], ['tarima', 1, 7, 21.2, 25, 1.2],
];

// ---------- partida ----------
export const SPAWNS = [[10.8, 0, -23.8, -2.6], [19.6, 0, -14, 1.2], [15, 0, -5.6, 2.4], [10.6, 0, 2, -1.2], [19.8, 0, 10.6, .8], [16, 0, 24.4, .2], [10.6, 0, 16.4, -1], [-3, 0, -17, 1.6], [-12, 0, -11, -2], [-21, 0, -23, -2.4], [-21.4, 0, -10, -1.2], [5.4, 0, -23, 1.2], [-20.6, 3.6, -17, -1.6], [-2, 3.6, -22, 2.8], [3, 3.6, -18, 1.4], [-14, 3.6, -5, .3], [3, 7.2, -17.6, 1.3], [-4, 3.6, 0, 3.1], [-21, 0, 13, -1.4], [-20, 0, 0, -1.6], [4.6, 0, 11.6, 1.2], [-2, 0, 23.6, .8], [5.2, 1.2, 23.6, 1], [-12.6, -.96, 9.6, 3.1]];
export const ITEMS = [['med', 19.6, 0, -23.6], ['med', 10.7, 0, 9.4], ['med', -21.8, 0, -16.6], ['med', 2.4, 3.6, -23.4], ['med', -16, 3.6, 0], ['med', 2, 0, 5], ['med', -3.8, -.96, 18.6], ['med', 4, 7.2, -11.4], ['ammo', 15.6, 0, -11.4], ['ammo', 15.6, 0, 19.2], ['ammo', 20, 0, .4], ['ammo', -9.6, 0, -18.4], ['ammo', -21.6, 3.6, -5.6], ['ammo', 4.6, 0, -5.4], ['ammo', 2, 3.6, 0], ['ammo', -21.6, 0, 9.4], ['ammo', -13, 0, 23.6], ['ammo', 6, 1.2, 22.2]];
export const RACKS = [[20.4, 0, -19.4], [10.6, 0, -3.8], [16, 0, 13.4], [9.4, 3.6, -8.2], [-11.6, 0, -17.2], [-1.4, 0, -10.4], [-21.6, 0, -6], [3, 0, -16.8], [-20.8, 3.6, -11.4], [6, 3.6, -22.6], [2.6, 7.2, -19.4], [-9, 3.6, .2], [5.6, 0, 7.6], [-6.4, -.96, 10.6], [-18.6, 0, 19.4], [2, 1.2, 24.2]];
export const BARRELS = [[11, 0, -14], [20.2, 0, -5.6], [16.8, 0, 6.2], [10.4, 0, 22.6], [20.6, 0, 19.6], [-.8, 0, -18.4], [-13.4, 0, -9.8], [-16, 0, -18.4], [6.3, 0, -7], [-17, 3.6, -7.4], [4.2, 3.6, -11.2], [-14.8, 0, -.8], [6.2, 0, 16.4], [-17.6, 0, 9], [-13.8, -.96, 11.4], [-7.6, 0, 24.2], [-6, 3.6, -1.4]];
export const POWER_SPOTS = [[15.4, 0, -2.6], [-6.4, 0, -13.2], [5, 7.2, -15], [-9, -.96, 9.6], [-18.6, 3.6, -9.8], [15.4, 0, 21.6]];

// ---------- caminos de los bots: una rejilla por suelo y puntos a mano en puertas y escaleras ----------
const free = (x, y, z, r = .4) => !BOXES.some(b => x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && y + 1.74 > b[1] && y + .16 < b[4]), floor = (x, y, z) => BOXES.some(b => Math.abs(b[4] - y) < .01 && x > b[0] && x < b[3] && z > b[2] && z < b[5]);
export const NODES = []; const node = (x, y, z, gap = 1.6) => { if (free(x, y, z) && floor(x, y, z) && !NODES.some(n => Math.abs(n[1] - y) < 1 && Math.hypot(n[0] - x, n[2] - z) < gap)) NODES.push([x, y, z]); };
for (const [a, b] of [[-20.2, -17.6], [-10.6, -8.4], [-1.6, 1.4], [8.2, 10.8], [17.4, 20.4]]) for (const x of [5.9, 7.5, 9.1]) node(x, 0, (a + b) / 2, .6); // de la nave al resto
for (const [a, b, y] of [[-20, -17.6, 0], [-10.8, -8.2, 0], [2.2, 4.8, 0], [-19, -16.4, H1], [-11.4, -9, H1], [1.6, 4, H1]]) for (const z of [-4.2, -3, -1.8]) node((a + b) / 2, y, z, .6);
for (const [x, y, z] of [[-9.4, H1, -22], [-7, H1, -22.05], [-4.6, H1, -21.8], [-1.2, H1, -21.6], [-8.8, H1, -6.6], [-6.4, H1, -6.6], [-3.8, H1, -6.6], [-1.4, H1, -6.6], [.8, H1, -6.4], [3.2, H1, -5.6], [3.2, H1, -8.6], [3.2, H1, -10.65], [6.2, H1, -4.2], [11.6, 0, -18.9], [-1.4, 0, -6.8], [-4, 0, -6.8], [9.1, H1, -8.4]]) node(x, y, z, .8);
for (const x of [6.2, 7.5, 9]) node(x, H1, -10.65, .6); for (const x of [6.2, 7.5, 8.8]) node(x, H2, -19, .6);
for (const [ax, x0, x1, z0, z1, a, b, dir] of STAIRS) { const n = ax === 'x' ? x1 - x0 : z1 - z0; for (const t of n > 3 ? [-.7 / n, .2, .5, .8, 1 + .6 / n] : [-.6 / n, .5, 1 + .5 / n]) { const k = Math.max(0, Math.min(15, Math.ceil((t + .3 / n) * (n > 3 ? 15 : 5)))) / (n > 3 ? 15 : 5), y = a + (b - a) * (t < 0 ? 0 : t > 1 ? 1 : k), q = dir > 0 ? t : 1 - t, x = ax === 'x' ? x0 + (x1 - x0) * q : (x0 + x1) / 2, z = ax === 'z' ? z0 + (z1 - z0) * q : (z0 + z1) / 2; if (!NODES.some(m => Math.hypot(m[0] - x, m[1] - y, m[2] - z) < .5)) NODES.push([x, y, z]); } }
const grid = (x0, x1, z0, z1, y, s = 3) => { const nx = Math.max(0, Math.round((x1 - x0) / s)), nz = Math.max(0, Math.round((z1 - z0) / s)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) node(nx ? x0 + (x1 - x0) * i / nx : (x0 + x1) / 2, y, nz ? z0 + (z1 - z0) * j / nz : (z0 + z1) / 2); };
grid(10.2, 20.5, -25.2, 25.2, 0, 3.15); grid(-22.2, 6.2, -24.2, -4.3, 0, 3.1); grid(-22.2, 6.2, -1.4, .5, 0, 3.2); for (const q of [[-22.2, 6.2, -24.2, -21.3], [-22.2, -15.8, -19.6, -9.4], [1.8, 6.2, -19.6, -9.4], [-22.2, 4.6, -7.7, -4.3], [-20.2, 6.2, -1.6, 1.2]]) grid(...q, H1, 3.1); grid(2, 6.2, -19.6, -10.2, H2, 3.1);
grid(-20, 6.2, 3.3, 5.3, 0, 3.1); grid(-22, -17.8, 8.6, 20, 0, 3); grid(-.2, 6.2, 6.8, 18.8, 0, 3.1); grid(-17.6, .2, 22.8, 24.3, 0, 3.1); grid(1.8, 6.2, 22, 24.2, 1.2, 2.6); grid(-14.4, -3.6, 8.6, 19.4, -.96, 2.8);
for (const [x, z] of [[-9, 5.4], [-9, 22.6], [-17.6, 14], [-.4, 14], [-13, 5.4], [-5, 5.4], [-13, 22.6], [-5, 22.6]]) node(x, 0, z, .8); for (const [x, z] of [[-9, 8.4], [-9, 19.6], [-14.6, 14], [-3.4, 14], [-13, 8.4], [-5, 8.4], [-13, 19.6], [-5, 19.6]]) node(x, -.96, z, .8);
