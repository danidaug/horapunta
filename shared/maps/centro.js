// Centro comercial abandonado: un atrio de dos plantas con la fuente seca, escaleras mecánicas paradas, una galería que da toda la vuelta, tiendas en los cuatro lados y el patio de comidas arriba, al norte.
// x: oeste → este · z: norte → sur · y: alto. Los lucernarios hexagonales del techo son solo decorado (public/js/centro.js).
export const INFO = {
  id: 'centro', name: 'Centro comercial', text: 'Dos plantas de tiendas cerradas y una fuente seca', event: 'dark', start: 'none', end: 'none', minute: 'none', special: 'none', warn: 'none', rush: { name: 'Hora de cierre', text: 'Las luces del centro no dejan de apagarse', pa: 'none' }, links: 5.2, lim: [-25.1, 25.1, -26.1, 26.1],
  stage: { p: [3.3, 0, 12.9], yaw: Math.PI + .2, cam: [2.65, 1.62, 17.3], face: 0, tilt: .03, menu: .06, vote: .24, end: -.3 }, shot: [[7.6, 1.75, 17.6], .42, .13],
};
export const BOXES = [], KIND = []; // [x0,y0,z0,x1,y1,z1,(1: frena a la gente y lo que se lanza, pero no las balas)] y qué es cada caja
const add = (k, ...b) => { BOXES.push(b); KIND.push(k); return b; }, BASE = -3;
export const H1 = 4, LOW = 3.6, SHOP = 7.6, TOP = 9.2; // suelo de arriba, techo de abajo, techo de las tiendas de arriba y techo del atrio
// Muro con huecos. ax: eje del grosor · c0..c1: grosor · a..b: largo · huecos: [desde, hasta, abajo, arriba]
const wall = (k, ax, c0, c1, a, b, y0, y1, holes = []) => {
  const cut = [...new Set([a, b, ...holes.flatMap(h => [h[0], h[1]])])].sort((p, q) => p - q), put = (u, v, p, q) => q - p > .001 && (ax === 'x' ? add(k, c0, p, u, c1, q, v) : add(k, u, p, c0, v, q, c1)); let last = null; const cols = [];
  for (let i = 0; i + 1 < cut.length; i++) { const u = cut[i], v = cut[i + 1], l = holes.filter(h => h[0] < v - .001 && h[1] > u + .001).sort((p, q) => p[2] - q[2]), id = l.map(h => h.join()).join('|'); if (last && last.id === id) last.v = v; else cols.push(last = { u, v, l, id }); }
  for (const { u, v, l } of cols) { let p = y0; for (const h of l) { put(u, v, p, h[2]); p = h[3]; } put(u, v, p, y1); }
};
// Escalera maciza: eje, x0, x1, z0, z1, altura de partida, de llegada, peldaños y hacia dónde sube (1: hacia más x o z)
export const STAIRS = []; const stair = (k, ax, x0, x1, z0, z1, a, b, n, dir) => { STAIRS.push([ax, x0, x1, z0, z1, a, b, dir, n]); for (let i = 0; i < n; i++) { const y = a + (b - a) * (i + 1) / n, p = dir > 0 ? i / n : 1 - (i + 1) / n, q = p + 1 / n; ax === 'x' ? add(k, x0 + (x1 - x0) * p, a, z0, x0 + (x1 - x0) * q, y, z1) : add(k, x0, a, z0 + (z1 - z0) * p, x1, y, z0 + (z1 - z0) * q); } };

// ---------- suelo y fuente ----------
export const BASIN = [[-2.2, 2.2, .6, 10.4], [-3.8, 3.8, 2.4, 8.6]], DEEP = -.36, RIM = .5; // el vaso de la fuente: dos rectángulos cruzados
for (const [x0, x1, z0, z1] of [[-26, 26, -27, .6], [-26, -2.2, .6, 2.4], [2.2, 26, .6, 2.4], [-26, -3.8, 2.4, 8.6], [3.8, 26, 2.4, 8.6], [-26, -2.2, 8.6, 10.4], [2.2, 26, 8.6, 10.4], [-26, 26, 10.4, 27]]) add('f', x0, BASE, z0, x1, 0, z1); add('f', -3.8, BASE, .6, 3.8, DEEP, 10.4);
for (const s of [-1, 1]) for (const [a, b, z0, z1] of [[.85, 2.8, 0, .6], [2.2, 2.8, .6, 1.8], [2.2, 4.4, 1.8, 2.4], [3.8, 4.4, 2.4, 8.6], [2.2, 4.4, 8.6, 9.2], [2.2, 2.8, 9.2, 10.4], [.85, 2.8, 10.4, 11]]) add('r', Math.min(s * a, s * b), 0, z0, Math.max(s * a, s * b), RIM, z1); // el borde, roto al norte y al sur
add('i', -.7, DEEP, 4.8, .7, .5, 6.2); add('i', -.25, .5, 5.25, .25, 1.35, 5.75); add('i', -1, 1.3, 4.5, 1, 1.55, 6.5); // el surtidor

// ---------- muros de fuera ----------
add('w', -26, 0, -27, -25, TOP, 27); add('w', 25, 0, -27, 26, TOP, 27); add('w', -25, 0, -27, 25, TOP, -26); add('w', -25, 0, 26, 25, TOP, 27);

// ---------- forjados ----------
const slab = (x0, x1, z0, z1) => add('s', x0, LOW, z0, x1, H1, z1);
slab(-25, -16, -18, 26); slab(16, 25, -26, 26); slab(-16, 16, -26, -13); slab(-16, -11, -13, 15); slab(11, 16, -13, 15); slab(-16, 16, 15, 26); slab(-17.6, -16, -26, -24); slab(-11, -6.7, .4, 3); slab(8.6, 11, 5, 7.4);
add('c', -25, SHOP, -26, -16, TOP, 26); add('c', 16, SHOP, -26, 25, TOP, 26); add('c', -16, SHOP, 20, 16, TOP, 26); add('', -26, TOP, -27, 26, TOP + 6, 27);

// ---------- fachadas: huecos de paso y escaparates ----------
export const GLASS = [], DOORS = []; const D = 2.7, front = (ax, c, a, b, y, y1, doors, wins = []) => { // c: el lado de menos · y: suelo
  wall('w', ax, c, c + .4, a, b, y, y1, [...doors.map(d => [d[0], d[1], y, y + D]), ...wins.map(w => [w[0], w[1], y + .35, y + D])]); for (const d of doors) DOORS.push([ax, c, d[0], d[1], y]);
  for (const [p, q] of wins) { GLASS.push([ax, c + .2, p, q, y + .35, y + D]); ax === 'x' ? add('', c + .16, y + .35, p, c + .24, y + D, q, 1) : add('', p, y + .35, c + .16, q, y + D, c + .24, 1); }
};
// abajo
front('x', -16, -26, 20, 0, LOW, [[-21.6, -19.4], [-9, -6], [.2, 3.6], [11.2, 14.2]], [[-16.6, -9.5], [-3.5, -.3], [4.1, 7.1], [8.5, 10.7], [14.7, 19.1]]);
front('x', 15.6, -26, 20, 0, LOW, [[-21.6, -19.4], [-13.6, -10.6], [-3.4, -.4], [15.4, 18.2]], [[-17.1, -14.1], [-10.1, -4.9], [.1, 7.1], [8.5, 14.9]]);
front('z', -18, -15.6, 15.6, 0, LOW, [[-12.4, -9.6], [9.6, 12.4]], [[-9, -.4], [.4, 9]]); front('z', -18, -25, -16, 0, LOW, [[-19.6, -17.2]]); front('z', -18, 16, 25, 0, LOW, [[22, 24.2]]);
for (const [z, a, b] of [[-4.4, -19.6, -17.4], [7.6, -24.2, -22], [19.6, -24.2, -22]]) front('z', z, -25, -16, 0, LOW, [[a, b]]); for (const [z, a, b] of [[-4.4, 22, 24.2], [7.6, 17.4, 19.6], [19.6, 22, 24.2]]) front('z', z, 16, 25, 0, LOW, [[a, b]]);
front('z', 19.6, -15.6, 15.6, 0, LOW, [[-6.4, -2.2], [2.2, 6.4]]); front('x', -8.4, 20, 26, 0, LOW, [[21.8, 24.2]]); front('x', 8, 20, 26, 0, LOW, [[21.8, 24.2]]);
// arriba
front('x', -16, -26, 20, H1, TOP, [[-25.8, -24.2], [-6.8, -4.2], [13.6, 16.6]], [[-3.6, 3], [4.6, 13.1], [17.1, 19]]); front('x', 15.6, -26, 20, H1, TOP, [[-11.2, -8.6], [-3.6, -1], [14.8, 17.4]], [[-8.1, -4.1]]);
front('z', -18, -25, -16, H1, SHOP, []); front('z', -8, -25, -16, H1, SHOP, []); front('z', 3.6, -25, -16, H1, SHOP, [[-24.2, -22]]); front('z', 19.6, -25, -16, H1, SHOP, [[-19.6, -17.4]]); front('z', -12.4, 16, 25, H1, SHOP, []); front('z', 1.6, 16, 25, H1, SHOP, []); front('z', 19.6, 16, 25, H1, SHOP, [[22.8, 24.8]]);
front('z', 19.6, -15.6, 15.6, H1, TOP, [[-11, -8.4], [8.4, 11]], [[-7.8, -.4], [.4, 7.8]]); front('x', -12.4, 20, 26, H1, SHOP, [[23.4, 25.6]]); front('x', 12, 20, 26, H1, SHOP, [[23.4, 25.6]]);

// ---------- escaleras ----------
// Mecánicas: [x0, x1, z de arriba, z de abajo] de cada tramo y [x0, x1] de cada pasamanos; el del medio de la pareja del oeste es de ladrillo
export const ESCALATORS = [[-2.1, -.3, -13, -5], [.3, 2.1, -13, -5], [-10.7, -9.2, 3, 11], [-8.5, -7, 3, 11]], CHEEKS = [[-2.4, -2.1, -13, -5], [-.3, .3, -13, -5], [2.1, 2.4, -13, -5], [-11, -10.7, 3, 11], [-9.2, -8.5, 3, 11, 1], [-7, -6.7, 3, 11]], SIDE = .9;
for (const [x0, x1, a, b] of ESCALATORS) stair('e', 'z', x0, x1, a, b, 0, H1, 16, -1);
for (const [x0, x1, a, b] of CHEEKS) { for (let i = 0; i < 16; i++) { const z = b - (i + 1) * (b - a) / 16; add('i', x0, 0, z, x1, (i + 1) * .25 + SIDE, z + (b - a) / 16); } add('i', x0, 0, b, x1, SIDE + .1, b + .9); add('i', x0, H1, a - .9, x1, H1 + SIDE + .1, a); }
stair('st', 'z', 8.9, 11, -3, 5, 0, H1, 16, 1); for (let i = 0; i < 16; i++) add('i', 8.6, 0, -3 + i * .5, 8.9, (i + 1) * .25 + SIDE, -2.5 + i * .5); // la de obra, al este
stair('st', 'x', -23.4, -17.6, -26, -24, 0, H1, 16, 1); add('i', -17.6, H1, -24.12, -16, H1 + 1.05, -24); // la de servicio

// ---------- barandillas ----------
export const RAILS = []; const rail = (ax, c, a, b) => { RAILS.push([ax, c, a, b]); ax === 'x' ? add('', c - .06, H1, a, c + .06, H1 + 1.05, b, 1) : add('', a, H1, c - .06, b, H1 + 1.05, c + .06, 1); };
rail('x', -11, -13, .4); rail('x', -11, 3, 15); rail('x', 11, -13, 5); rail('x', 11, 7.4, 15); rail('z', -13, -11, -2.4); rail('z', -13, 2.4, 11); rail('z', 15, -11, 11); rail('x', -6.7, .4, 3); rail('z', .4, -11, -6.7); rail('x', 8.6, 5, 7.4); rail('z', 7.4, 8.6, 11);

// ---------- columnas ----------
export const PILLARS = [[-11.6, -13.6], [11.6, -13.6], [-11.6, -5], [11.6, -5], [-11.6, 9.6], [11.6, 9.6], [-11.6, 15.6], [11.6, 15.6], [-5.8, -13.6], [5.8, -13.6], [-4.4, 15.6], [4.4, 15.6]]; for (const [x, z] of PILLARS) { add('l', x - .42, 0, z - .42, x + .42, LOW, z + .42); add('l', x - .42, H1, z - .42, x + .42, TOP, z + .42); }

// ---------- muebles: [qué, x0, z0, x1, z1, alto, suelo] ----------
export const FURN = [
  // ropa
  ['ropa', -21, 9.2, -18.4, 9.8, 1.55], ['ropa', -21, 15.6, -18.4, 16.2, 1.55], ['ropa', -21, 17.7, -18.4, 18.3, 1.55], ['mostr', -24.4, 11.8, -23.6, 15.2, 1.05], ['mesa', -21.2, 11.9, -19.6, 13.5, .8],
  // recreativos
  ...[0, 1, 2, 3, 4, 5, 6].map(i => ['arcW', -25, -3.2 + i * 1.15, -24.15, -2.3 + i * 1.15, 1.85]), ...[0, 1, 2, 3].flatMap(i => [['arcE', -21.6, -1.2 + i * 1.15, -20.8, -.3 + i * 1.15, 1.85], ['arcW', -20.8, -1.2 + i * 1.15, -20, -.3 + i * 1.15, 1.85]]),
  // juguetes
  ['jug', -25, -17, -24.5, -6, 2.2], ['jug', -23.5, -15.8, -22.7, -7.2, 1.9], ['jug', -21.4, -15.8, -20.6, -7.8, 1.9], ['mostr', -18.2, -12.6, -17.3, -10.4, 1.05],
  // discos
  ['disco', 18, 9.8, 20.4, 11, 1], ['disco', 18, 12.8, 20.4, 14, 1], ['disco', 22, 9.8, 24, 11, 1], ['disco', 22, 12.8, 24, 14, 1], ['mostr', 21.6, 15.6, 22.4, 18, 1.05],
  // zapatos
  ['zap', 24.5, -2.6, 25, 6.4, 2.2], ['banco', 19, .8, 19.7, 4, .46], ['zap', 21.6, .8, 22.3, 4.4, 1.5], ['mostr', 21.4, 5.9, 23.6, 6.7, 1.05],
  // farmacia
  ['bote', 17.6, -8.6, 20.4, -7.8, 1.7], ['bote', 17.6, -16.2, 20.4, -15.4, 1.7], ['mostr', 20.7, -13.8, 21.5, -9.8, 1.05], ['bote', 24.5, -16.6, 25, -6, 2.2],
  // hipermercado
  ['super', -11, -23.6, -2, -22.7, 1.9], ['super', 2, -23.6, 11, -22.7, 1.9], ['super', -8.4, -21.4, -1.4, -20.5, 1.9], ['super', 1.4, -21.4, 8.4, -20.5, 1.9], ['nevera', -12.5, -26, 12.5, -25.2, 2.1],
  // muelle, escalera de servicio y almacenes de abajo
  ['caja', 19.6, -25.8, 21.2, -24.2, 1.6], ['caja', 21.2, -25.8, 22.4, -24.6, 1.15], ['caja', 17, -24.8, 18.2, -23.6, 1.15], ['caja', 19.2, -21, 20.4, -19.8, 1.15], ['caja', -24.8, -19.4, -23.6, -18.2, 1.1],
  ['jug', -20.8, 22.5, -11.6, 23.3, 2], ['caja', -24.9, 24.6, -23.5, 25.9, 1.3], ['caja', -16, 24.9, -14.6, 25.9, 1.1], ['caja', -12, 20.1, -10.8, 21.2, 1.15], ['taq', 12, 25.4, 20, 26, 2], ['banco', 13, 22.8, 19, 23.4, .46], ['caja', 10, 20.1, 11.2, 21.2, 1.15], ['carro', 5.4, 24.6, 7.8, 25.6, 1],
  // muebles
  ['cama', -24.8, 6, -22.6, 7.9, .6, H1], ['cama', -24.8, 9.4, -22.6, 11.3, .6, H1], ['sofa', -20.6, 6.2, -18.2, 7.1, .8, H1], ['mesa', -20.2, 8.4, -18.6, 9.4, .45, H1], ['arm', -25, 13, -24.3, 17, 2.2, H1], ['sofa', -21.6, 12, -20.7, 14.6, .8, H1],
  // fotos
  ['mostr', -20.2, -2.6, -19.4, 1.6, 1.05, H1], ['zap', -25, -6.6, -24.5, 1.4, 2.1, H1], ['foto', -21, -7.6, -19, -6.7, 2, H1],
  // peluquería
  ['tocad', 24.4, -10.4, 25, -.4, .9, H1], ['silla', 22.7, -9, 23.3, -8.4, 1, H1], ['silla', 22.7, -5.7, 23.3, -5.1, 1, H1], ['silla', 22.7, -2.4, 23.3, -1.8, 1, H1], ['mostr', 18.4, -7.8, 19.2, -4.4, 1.05, H1],
  // electro y trastiendas de arriba
  ['tele', -7, 25.4, 7, 26, 2.2, H1], ['expo', -6.4, 22.3, -1.6, 23.2, 1, H1], ['expo', 1.6, 22.3, 6.4, 23.2, 1, H1], ['caja', -21, 24.6, -19.6, 25.9, 1.4, H1], ['caja', -16, 20.2, -14.8, 21.4, 1.15, H1], ['jug', -25, 21, -24.3, 25, 2, H1], ['caja', 19, 24.6, 20.4, 25.9, 1.4, H1], ['caja', 14.8, 20.2, 16, 21.4, 1.15, H1],
  // patio de comidas
  ...[[-10.6, -19.6], [-6.4, -16.6], [-6.2, -20], [6.2, -20], [6.4, -16.6], [10.6, -19.6], [-1.6, -18.4], [2, -20.4]].map(([x, z]) => ['tabla', x - .55, z - .55, x + .55, z + .55, .76, H1]),
  // pasillos
  ['mupi', 3.5, -4.2, 4.9, -3.95, 2.1], ['mupi', -13.9, 16.6, -13.65, 18, 2.1], ['mupi', 12.6, 3, 12.85, 4.4, 2.1, H1], ['banco', -13.5, -12.4, -12.9, -10.2, .46], ['banco', 13, 9.6, 13.6, 11.8, .46], ['banco', -2, 17.4, 2, 18, .46, H1], ['banco', -13.4, -11.4, -12.8, -9.2, .46, H1], ['bin', -5.3, 14, -4.8, 14.5, .85], ['bin', 14.6, -9.6, 15.1, -9.1, .85], ['bin', -13, 5.2, -12.5, 5.7, .85, H1], ['puesto', -1.3, 15.7, 1.3, 17.1, 1.1],
];
for (const [k, x0, z0, x1, z1, h, y = 0] of FURN) add(k, x0, y, z0, x1, y + h, z1);
export const PLANTERS = [[5.2, 7.6, 12.6, 13.8, 0], [-7.4, -4.8, -3, -1.8, 0], [5.7, 6.9, .6, 3.4, 0], [5, 7.4, -9.4, -8.2, 0], [-13.9, -12.7, 8.6, 10.8, H1], [12.8, 14, -2.2, 0, H1], [-8.4, -6, 16.8, 18, H1]]; for (const [x0, x1, z0, z1, y] of PLANTERS) add('pl', x0, y, z0, x1, y + .55, z1);
export const CLOCK = [-7.4, -9.6, .7, 7.6]; add('i', CLOCK[0] - .7, 0, CLOCK[1] - .7, CLOCK[0] + .7, CLOCK[3], CLOCK[1] + .7); // la torre del reloj
// puestos del patio de comidas: tabiques, mostradores (con un hueco para pasar) y el frente donde va el rótulo
export const KIOSKS = [[-12.6, -6.6], [-6.2, -.2], [.2, 6.2], [6.6, 12.6]]; for (const x of [-12.8, -6.4, 0, 6.4, 12.8]) add('w', x - .2, H1, -26, x + .2, H1 + 3.3, -22.2); KIOSKS.forEach(([a, b], i) => { add('mostr', i % 2 ? a : a + 1.4, H1, -22.9, i % 2 ? b - 1.4 : b, H1 + 1.1, -22.3); add('w', a, H1 + 2.5, -22.6, b, H1 + 3.3, -22.3); add('coc', a + .3, H1, -26, b - .3, H1 + .95, -25.3); });
// el cine: gradas y butacas
export const TIERS = [...Array(6)].map((_, i) => [12.6 - i * 1.7, H1 + (i + 1) * .25]); TIERS.forEach(([z, y], i) => { add('gr', 16, H1, i < 5 ? z - 1.7 : 2, 25, y, z); for (const [a, b] of [[17.5, 20.1], [21.3, 23.9]]) add('but', a, y, z - 1.6, b, y + .85, z - 1.05); });

// ---------- zonas con nombre: [nombre, x0, x1, z0, z1, suelo] ----------
export const ZONES = [
  ['atrio norte', -10.6, 10.6, -12.6, -.2, 0], ['fuente', -3.8, 3.8, .6, 10.4, DEEP], ['atrio sur', -10.6, 10.6, 11, 19.6, 0], ['galería oeste baja', -15.6, -11, -17.6, 19.6, 0], ['galería este baja', 11, 15.6, -17.6, 19.6, 0], ['soportal del híper', -11, 11, -17.6, -13, 0], ['híper', -15.6, 15.6, -26, -18, 0],
  ['ropa', -25, -16, 8, 19.6, 0], ['recreativos', -25, -16, -4, 7.6, 0], ['juguetes', -25, -16, -17.6, -4.4, 0], ['discos', 16, 25, 8, 19.6, 0], ['zapatos', 16, 25, -4, 7.6, 0], ['farmacia', 16, 25, -17.6, -4.4, 0], ['escalera de servicio', -25, -16, -24, -18, 0], ['muelle', 16, 25, -26, -18, 0], ['entrada', -8, 8, 20, 26, 0], ['almacén', -25, -8.4, 20, 26, 0], ['taquillas', 8.4, 25, 20, 26, 0],
  ['patio de comidas', -15.6, 15.6, -22.2, -13, H1], ['galería oeste', -15.6, -11, -13, 15, H1], ['galería este', 11, 15.6, -13, 15, H1], ['galería sur', -15.6, 15.6, 15, 19.6, H1], ['muebles', -25, -16, 4, 19.6, H1], ['fotos', -25, -16, -7.6, 3.6, H1], ['peluquería', 16, 25, -12, 1.6, H1], ['cine', 16, 25, 12.6, 19.6, H1], ['electro', -12, 12, 20, 26, H1], ['trastienda oeste', -25, -12.4, 20, 26, H1], ['trastienda este', 12.4, 25, 20, 26, H1],
];

// ---------- partida ----------
export const SPAWNS = [[-9, 0, -11.6, -2.4], [8.4, 0, -11.4, 2.4], [-14, 0, -15.6, -2.4], [14, 0, 18.4, .8], [-14, 0, 13, -1], [7.8, 0, 9.4, .8], [-6, 0, 24.6, -.4], [-22.4, 0, 17.4, -1], [-22.6, 0, 6.4, -.8], [-18.8, 0, -14.8, -2], [23.4, 0, 9, 2], [17.4, 0, 6.4, .6], [23, 0, -7.6, 1], [23.2, 0, -21, 1.2], [-13.4, 0, -24, -2.2], [0, 0, -24.4, 3.1],
  [-14, 4, -20.8, -2.4], [14, 4, -20.6, 2.4], [-14.4, 4, 1.4, -1.6], [14.4, 4, 11.8, 1.6], [-22, 4, 18, -.6], [-18, 4, 2.4, -.6], [20.6, 4, -1, .9], [0, 4, 21, 0]];
export const ITEMS = [['med', 14.4, 0, -5.4], ['med', -14.6, 0, 7.4], ['med', 0, 0, 24.4], ['med', 23, 0, -14.6], ['med', -14, 0, -20.4], ['med', -23, 4, 2.4], ['med', 14.2, 4, -15.6], ['med', 10.6, 4, 25], ['med', 24, 0, 7.1], ['ammo', 0, 0, -16], ['ammo', -23, 0, 10], ['ammo', 8.6, 0, 14.6], ['ammo', 17.2, 0, -5.4], ['ammo', -10, 0, 24.8], ['ammo', -13.4, 4, 13.4], ['ammo', 13.6, 4, 2], ['ammo', -4.4, 4, -24.2], ['ammo', 21, 4, 18.4], ['ammo', 2.8, -.36, 7.6]];
export const RACKS = [[-9.4, 0, -6.4], [1.6, -.36, 3.2], [13.6, 0, -15.8], [-17.4, 0, 6.6], [-19, 0, -16.8], [17.2, 0, 11.8], [23.4, 0, 2.6], [18.4, 0, -22], [-22.4, 0, 21.2], [0, 0, 21.4], [9.8, 0, -24.2], [-9.4, 4, -24.2], [9.6, 4, -24.2], [0, 4, -15.4], [-17.6, 4, 11.2], [20.7, 5.5, 2.7], [18, 4, -11], [-9.8, 4, 24.6], [13.6, 4, 17.4], [-23.8, 4, -6.2], [24, 0, 24.6], [-7.75, 4, 1.7], [-3.65, 0, -24.4], [3.6, 4, 24.6], [12.4, 0, -3.6], [-24, 0, -5.2], [24, 4, 25]];
export const BARRELS = [[-8.6, 0, -13.8], [8.6, 0, -6.4], [-5.8, 0, 12.6], [14.8, 0, 1], [-14.9, 0, -4.4], [-16.9, 0, 18.6], [24.2, 0, 14.8], [22.4, 0, -17], [-9.6, 0, -19.4], [16.8, 0, -18.8], [-14, 0, 20.8], [21.6, 0, 21], [-14.8, 4, -8.4], [14.8, 4, 8.6], [3.8, 4, -14.4], [-4, 4, 18.8], [-23.4, 4, -4], [18, 4, 21]];
export const POWER_SPOTS = [[0, 0, 13.2], [-6, 0, -6.2], [0, 4, -21.4], [0, 4, 24.4], [-13.4, 4, -3], [18.6, 0, 1.8]];

// ---------- caminos de los bots: puntos a mano en puertas y escaleras y una rejilla por zona ----------
const free = (x, y, z, r = .4) => !BOXES.some(b => x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && y + 1.74 > b[1] && y + .16 < b[4]), floor = (x, y, z) => BOXES.some(b => Math.abs(b[4] - y) < .01 && x > b[0] && x < b[3] && z > b[2] && z < b[5]);
export const NODES = []; const node = (x, y, z, gap = 2.2) => { if (free(x, y, z) && floor(x, y, z) && !NODES.some(n => Math.abs(n[1] - y) < 1 && Math.hypot(n[0] - x, n[2] - z) < gap)) NODES.push([x, y, z]); };
for (const [ax, c, a, b, y] of DOORS) for (const d of [-1.1, .2, 1.5]) ax === 'x' ? node(c + d, y, (a + b) / 2, .6) : node((a + b) / 2, y, c + d, .6);
for (const [ax, x0, x1, z0, z1, a, b, dir, m] of STAIRS) { const n = ax === 'x' ? x1 - x0 : z1 - z0; for (const t of [(m < 16 || ax === 'x' ? -.9 : -1.3) / n, .2, .5, .8, 1 + 1.3 / n]) { const k = Math.max(0, Math.min(m, Math.ceil((t + .3 / n) * m))) / m, y = a + (b - a) * (t < 0 ? 0 : t > 1 ? 1 : k), q = dir > 0 ? t : 1 - t, x = ax === 'x' ? x0 + (x1 - x0) * q : (x0 + x1) / 2, z = ax === 'z' ? z0 + (z1 - z0) * q : (z0 + z1) / 2; if (!NODES.some(o => Math.hypot(o[0] - x, o[1] - y, o[2] - z) < .5)) NODES.push([x, y, z]); } }
const grid = (x0, x1, z0, z1, y, s = 3.7) => { const nx = Math.max(0, Math.round((x1 - x0) / s)), nz = Math.max(0, Math.round((z1 - z0) / s)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) node(nx ? x0 + (x1 - x0) * i / nx : (x0 + x1) / 2, y, nz ? z0 + (z1 - z0) * j / nz : (z0 + z1) / 2); };
for (const [x, z] of [[0, 1.4], [0, 9.6], [0, 0], [0, 11.6], [-1.6, 3.2], [1.6, 3.2], [-2.8, 5.5], [2.8, 5.5], [-1.6, 8], [1.6, 8]]) node(x, z > .6 && z < 10.4 ? DEEP : 0, z, .8);
grid(-14.6, 14.6, -16.6, -14.4, 0); grid(-14.6, -12.4, -11, 18.6, 0); grid(12.4, 14.6, -11, 18.6, 0); grid(-9.6, 9.6, -11.6, -1, 0, 3.4); grid(-5.6, -5.6, 1.4, 11.8, 0, 3.4); grid(7.7, 7.7, -1, 10.4, 0, 3.4); grid(5.05, 5.05, 1, 11.6, 0, 3.4); grid(-9.6, 9.6, 12.4, 18.4, 0, 3);
grid(-14.6, 14.6, -24.4, -24.4, 0); grid(-13.4, 13.4, -22, -22, 0); grid(-14.6, 14.6, -19.2, -19.2, 0);
node(-24, 0, -17.4, 1); node(-24, 0, -5.2, 1); node(-21.2, 0, -5.9, 1); for (const x of [-20, -16.6, -13.4]) node(x, 0, 21.3, 1); for (const s of [-1, 1]) for (const [a, b] of [[8.6, 18.8], [-3.2, 6.8], [-16.8, -5.2]]) grid(s < 0 ? -24.2 : 16.8, s < 0 ? -16.8 : 24.2, a, b, 0, 3); grid(-24, -24, -16, -7, 0, 3); grid(-24, -17, -23, -19, 0, 3); grid(17, 24, -25, -19, 0, 3); grid(-24, -9.4, 21, 25.2, 0, 3.4); grid(9.4, 24, 21, 24.6, 0, 3.4); grid(-7, 7, 21, 25, 0, 3.4);
grid(-14.4, 14.4, -21.4, -14.2, H1, 3.3); KIOSKS.forEach(([a, b], i) => { const x = i % 2 ? b - .7 : a + .7; for (const z of [-21.4, -22.6, -24]) node(x, H1, z, .8); node(i % 2 ? x - 2.8 : x + 2.8, H1, -24.1, 1); }); node(-12, H1, -21.2, 1); grid(-14.6, -12.4, -11, 18.6, H1); grid(12.4, 14.6, -11, 18.6, H1); grid(-9.6, 9.6, 16.4, 18.7, H1); node(-8.8, H1, 1.7, 1); node(9.8, H1, 6.2, 1);
grid(-23.8, -17, 5, 18.6, H1, 3); grid(-23.8, -17, -6.2, 2.4, H1, 3); grid(17, 23.6, -11, .4, H1, 3); grid(16.8, 24.4, 13.6, 18.6, H1, 3); for (const [z, y] of TIERS) for (const x of [16.75, 20.7, 24.45]) node(x, y, z - .7, 1.5); grid(-10.8, 10.8, 21, 24.6, H1, 3.4); grid(-24, -13.4, 21, 25, H1, 3.4); grid(13.4, 24, 21, 25, H1, 3.4);
