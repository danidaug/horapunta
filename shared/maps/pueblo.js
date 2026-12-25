// El pueblo: un borgo italiano en cuesta. Abajo, la puerta y la cantina; en medio, la plaza con su fuente; arriba, la iglesia. Cinco edificios abiertos y un paso cubierto sobre la calle grande.
// x: oeste → este · z: norte → sur · y: alto. Se describe por dónde se anda y qué casas están huecas; todo lo demás es edificio macizo, así que no quedan huecos.
export const INFO = {
  id: 'pueblo', name: 'El pueblo', text: 'Callejones, cuestas y casas abiertas en un pueblecito italiano', event: 'fog', start: 'none', end: 'none', minute: 'none', special: 'none', warn: 'none', say: 'Baja la niebla del valle', rush: { name: 'Niebla del valle', text: 'La niebla baja una y otra vez', pa: 'none' }, links: 4.4, lim: [-25.6, 25.6, -25.6, 25.1],
  stage: { p: [-2.75, 1.2, 1.7], yaw: Math.PI + .28, cam: [-3.5, 2.85, 6], face: 0, tilt: .04, menu: .06, vote: .24, end: -.3 }, shot: [[-6.6, 3, 5.6], -.72, .06],
};
export const BOXES = [], KIND = []; // [x0,y0,z0,x1,y1,z1,(1: frena a la gente y lo que se lanza, pero no las balas)] y cómo se dibuja cada caja
const add = (k, ...b) => { BOXES.push(b); KIND.push(k); return b; }, BASE = -3, SKY = 44;
add('', -140, -5, -140, 140, BASE, 140);
export const LOW = 0, MID = 1.2, HIGH = 4, SLAB = 3.75, EAVE = 6.6; // la calle de abajo, la plaza, la iglesia (y los pisos de arriba), y los techos de cada planta

// ---------- calles: [zona, x0, x1, z0, z1, suelo, material] ----------
export const FLOORS = [
  ['puerta', -3, 2.5, 16.4, 25, LOW, 'losas'], ['calle de abajo', 2.5, 14.4, 20, 25, LOW, 'losas'], ['calle del horno', -20, -3, 18, 22.6, LOW, 'losas'], ['huerto', -25.5, -20, 14, 25, LOW, 'tierra'],
  ['patio de las barricas', 16, 25.5, 10.2, 25, LOW, 'tierra'], ['patio de las barricas', 14.4, 16, 16.6, 25, LOW, 'tierra'],
  ['plaza', -8, 8, -5, 6.4, MID, 'losas'], ['calle del arco', 8, 16, -2, 2, MID, 'losas'], ['plazuela', 16, 25.5, -8, 2, MID, 'losas'], ['callejón', -20, -8, 4, 6.4, MID, 'losas'], ['pasaje', -20, -8, -5, -2.6, MID, 'losas'], ['calle del oeste', -25.5, -20, -5, 8, MID, 'losas'],
  ['sagrato', -7, 8, -25, -13, HIGH, 'losas'], ['calle alta', 8, 25.5, -18, -13, HIGH, 'losas'], ['mirador', -25.5, -20, -25, -14, HIGH, 'tierra'],
];
// Cuestas: [zona, x0, x1, z0, z1, eje, altura al empezar (oeste o norte), al acabar, peldaños, clase (r: rampa lisa; s: escalera), material]
export const SLOPES = [
  ['calle grande', -3, 2.5, 6.4, 16.4, 'z', MID, LOW, 10, 'r', 'losas'], ['cuesta del este', 19, 24, 2, 10.2, 'z', MID, LOW, 9, 'r', 'losas'], ['cuesta del oeste', -25.5, -20, 8, 14, 'z', MID, LOW, 8, 'r', 'losas'],
  ['escalinata', 1, 6.5, -13, -5, 'z', HIGH, MID, 12, 's', 'losas'], ['escalera de la casa', 20, 25.5, -13, -8, 'z', HIGH, MID, 12, 's', 'losas'], ['escalera del oeste', -24.4, -20, -14, -5, 'z', HIGH, MID, 12, 's', 'losas'], ['callejón de la iglesia', -12.4, -10, -13, -5, 'z', HIGH, MID, 12, 's', 'losas'],
  ['escalera de la terraza', 14.4, 16, 10.2, 16.6, 'z', HIGH, LOW, 14, 's', 'losas'],
];
// Casas huecas: [nombre, x0, x1, z0, z1, suelo, color, material del suelo]
export const HOUSES = [['trattoria', -16, -3, 6.4, 18, MID, 'N', 'baldosa'], ['cantina', 2.5, 14.4, 6.4, 20, LOW, 'P', 'losas'], ['casa', 8, 16, -13, -2, MID, 'R', 'baldosa'], ['panadería', -14, -8, -2.6, 4, MID, 'A', 'baldosa'], ['iglesia', -20, -7, -25.5, -13, HIGH, 'P', 'mosaico']];
for (const [, x0, x1, z0, z1, y] of FLOORS) add('f', x0, BASE, z0, x1, y, z1);
for (const [, x0, x1, z0, z1, y] of HOUSES) add('f', x0, BASE, z0, x1, y, z1);
export const GROUND = [...FLOORS, ...HOUSES.map(h => [h[0], h[1], h[2], h[3], h[4], h[5], h[7]])]; // en el mismo orden que las cajas «f»
export const RISE = []; // por cada caja de rampa lisa, lo que baja su peldaño respecto a lo que se pinta
for (const [, x0, x1, z0, z1, , a, b, n, k] of SLOPES) for (let i = 0; i < n; i++) { const y = a < b ? a + (i + 1) * (b - a) / n : b + (n - i) * (a - b) / n, p = i / n, q = (i + 1) / n; add(k, x0, BASE, z0 + (z1 - z0) * p, x1, y, z0 + (z1 - z0) * q); if (k === 'r') RISE[BOXES.length - 1] = Math.abs(b - a) / n; }
export const zoneAt = (x, z) => [...GROUND, ...SLOPES].find(f => x >= f[1] && x <= f[2] && z >= f[3] && z <= f[4]);
export const groundAt = (x, z) => Math.max(-9, ...BOXES.filter((b, i) => KIND[i] && 'frs'.includes(KIND[i]) && x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5]).map(b => b[4])); // suelo de un sitio a pie de calle, sin contar trastos ni pisos

// ---------- edificios macizos: [x0, x1, z0, z1, alto, color] ----------
// N: naranja · R: rojo · A: amarillo · G: enlucido gris · P: piedra
export const BLOCKS = [
  [-20, -12.4, -13, -5, 9.6, 'A'], [-10, 1, -13, -5, 8.8, 'N'], [6.5, 8, -13, -5, 7.6, 'G'], [-20, -14, -2.6, 4, 6.9, 'G'], [-20, -16, 6.4, 18, 7.8, 'R'], [8, 19, 2, 6.4, 7.7, 'A'], [14.4, 19, 6.4, 8.4, 7.1, 'G'], [16, 19, 8.4, 10.2, 6.6, 'G'], [16, 20, -13, -8, 9, 'G'],
  [-29, -25.5, -29, -14, 9.2, 'G'], [-29, -24.4, -14, -5, 8.4, 'R'], [-29, -25.5, -5, 8, 7.4, 'A'], [-29, -25.5, 8, 14, 6.6, 'P'], [-29, -25.5, 14, 29, 5.4, 'P'],
  [-25.5, -20, -29, -25, 8.6, 'P'], [-20, -7, -29, -25.5, 9.4, 'P'], [-7, 8, -29, -25, 9.8, 'A'], [8, 16, -29, -18, 10.6, 'N'], [16, 29, -29, -18, 9.6, 'G'],
  [25.5, 29, -18, -8, 9.4, 'A'], [25.5, 29, -8, 2, 7.8, 'R'], [24, 29, 2, 10.2, 7, 'P'], [25.5, 29, 10.2, 29, 6.4, 'N'],
  [-25.5, -20, 25, 29, 5.6, 'G'], [-20, -3, 22.6, 29, 6.8, 'A'], [-3, 2.5, 25, 29, 6.2, 'P'], [2.5, 14.4, 25, 29, 7.3, 'R'], [14.4, 25.5, 25, 29, 5.9, 'P'],
];
export const EDGE = [-29, 29, -29, 29], OPEN = [...FLOORS, ...SLOPES, ...HOUSES], ROOFS = []; // ROOFS: [x0, x1, z0, z1, alto, color] de cada tejado
const top = (x0, x1, z0, z1, h) => add('', x0, h, z0, x1, SKY, z1, 1); // por encima de los tejados no se pasa
for (const [x0, x1, z0, z1, h, k] of BLOCKS) { add(k, x0, BASE, z0, x1, h, z1); ROOFS.push([x0, x1, z0, z1, h, k]); top(x0, x1, z0, z1, h); }
for (const b of [[-31, -29, -31, 31], [29, 31, -31, 31], [-29, 29, -31, -29], [-29, 29, 29, 31]]) add('', b[0], BASE, b[2], b[1], SKY, b[3], 1);

// ---------- casas por dentro ----------
export const HOLES = [], INNER = []; // HOLES: [eje, plano 0, plano 1, desde, hasta, abajo, arriba, d: puerta / w: ventana] · INNER: volúmenes interiores, para saber qué cara es de dentro
const wall = (k, ax, c0, c1, a, b, y0, y1, holes = []) => { // muro con huecos; ax: eje del grosor
  const cut = [...new Set([a, b, ...holes.flatMap(h => [h[0], h[1]])])].sort((p, q) => p - q), put = (u, v, p, q) => q - p > .001 && (ax === 'x' ? add(k, c0, p, u, c1, q, v) : add(k, u, p, c0, v, q, c1)); for (const h of holes) HOLES.push([ax, c0, c1, ...h]);
  let last = null; const cols = []; for (let i = 0; i + 1 < cut.length; i++) { const u = cut[i], v = cut[i + 1], l = holes.filter(h => h[0] < v - .001 && h[1] > u + .001).sort((p, q) => p[2] - q[2]), id = l.map(h => h.join()).join('|'); if (last && last.id === id) last.v = v; else cols.push(last = { u, v, l, id }); }
  for (const { u, v, l } of cols) { let p = y0; for (const h of l) { put(u, v, p, h[2]); p = h[3]; } put(u, v, p, y1); }
};
const door = (a, y, w = 1.6, h = 2.2) => [a, a + w, y, y + h, 'd'], win = (a, y, w = 1.2) => [a, a + w, y + .85, y + 2.15, 'w'], T = .4;
const shell = (k, [x0, x1, z0, z1], y0, y1, { n = [], s = [], w = [], e = [] }) => { wall(k, 'z', z0, z0 + T, x0, x1, y0, y1, n); wall(k, 'z', z1 - T, z1, x0, x1, y0, y1, s); wall(k, 'x', x0, x0 + T, z0 + T, z1 - T, y0, y1, w); wall(k, 'x', x1 - T, x1, z0 + T, z1 - T, y0, y1, e); INNER.push([x0 + T - .02, y0 - .05, z0 + T - .02, x1 - T + .02, y1 + .05, z1 - T + .02]); };
const slab = (k, x0, x1, z0, z1, y0 = SLAB, y1 = HIGH) => add(k, x0, y0, z0, x1, y1, z1), roof = (x0, x1, z0, z1, h, k) => { add('L', x0, h, z0, x1, h + .3, z1); ROOFS.push([x0, x1, z0, z1, h + .3, k]); top(x0, x1, z0, z1, h + .3); };
export const STAIRS = []; const stair = (x0, x1, z0, z1, ax, a, b, n) => { STAIRS.push([x0, x1, z0, z1, ax, a, b, n]); for (let i = 0; i < n; i++) { const y = a < b ? a + (i + 1) * (b - a) / n : b + (n - i) * (a - b) / n, p = i / n, q = (i + 1) / n, y0 = Math.min(a, b); ax === 'x' ? add('e', x0 + (x1 - x0) * p, y0, z0, x0 + (x1 - x0) * q, y, z1) : add('e', x0, y0, z0 + (z1 - z0) * p, x1, y, z0 + (z1 - z0) * q); } }; // de madera, dentro de casa: alturas de oeste a este o de norte a sur
export const RAILS = []; const rail = (x0, z0, x1, z1, y, h = 1) => { RAILS.push([x0, z0, x1, z1, y, h]); const t = .05; add('', Math.min(x0, x1) - (x0 === x1 ? t : 0), y, Math.min(z0, z1) - (z0 === z1 ? t : 0), Math.max(x0, x1) + (x0 === x1 ? t : 0), y + h, Math.max(z0, z1) + (z0 === z1 ? t : 0), 1); };

{ // trattoria abajo y albergo arriba
  const b = [-16, -3, 6.4, 18]; shell('N', b, MID, SLAB, { n: [win(-12.4, MID), door(-7.4, MID)], s: [door(-12.6, MID), win(-7.6, MID)], e: [door(7.2, MID), win(14.2, MID)] }); shell('N', b, HIGH, EAVE, { n: [win(-12.4, HIGH), door(-7, HIGH, 1.4)], s: [win(-12.6, HIGH), win(-7.6, HIGH)], e: [door(10.7, HIGH), win(14.8, HIGH)] });
  slab('L', -16, -15.6, 6.4, 18); slab('L', -15.6, -14, 6.4, 7.8); slab('L', -15.6, -14, 12.4, 18); slab('L', -14, -3, 6.4, 18); stair(-15.6, -14, 7.8, 12.4, 'z', HIGH, MID, 11); rail(-14, 7.8, -14, 12.4, HIGH); rail(-15.6, 12.4, -14, 12.4, HIGH); roof(...b, EAVE, 'N');
  wall('I', 'x', -9.2, -9, 6.8, 17.6, MID, SLAB, [door(9.4, MID, 1.7), door(14.4, MID, 1.7)]); wall('I', 'x', -9.2, -9, 6.8, 17.6, HIGH, EAVE, [door(9.2, HIGH, 1.6), door(14.6, HIGH, 1.6)]); wall('I', 'z', 13.5, 13.7, -9, -3.4, HIGH, EAVE, [door(-7, HIGH, 1.5)]);
  slab('b', -8, -4, 5.3, 6.4, 3.8); rail(-8, 5.33, -4, 5.33, HIGH); rail(-7.97, 5.3, -7.97, 6.4, HIGH); rail(-4.03, 5.3, -4.03, 6.4, HIGH); // el balcón a la plaza
  add('s', -12.9, BASE, 18, -10.7, MID, 19.3); for (let i = 0; i < 4; i++) add('s', -10.7 + i * .42, BASE, 18, -10.28 + i * .42, MID - (i + 1) * .24, 19.3); rail(-12.9, 19.27, -10.7, 19.27, MID); rail(-12.87, 18, -12.87, 19.3, MID); // rellano con barandilla a la calle del horno
}
{ // cantina; encima, terraza al norte y casa cerrada al sur
  shell('P', [2.5, 14.4, 6.4, 20], LOW, SLAB, { n: [[4.6, 6.2, MID, MID + 2.15, 'd']], s: [door(8, LOW, 1.8, 2.4)], w: [door(14.6, .1, 1.7, 2.3)], e: [door(17.3, LOW, 1.7, 2.3)] }); slab('t', 2.5, 14.4, 6.4, 14.5); add('G', 2.5, SLAB, 14.5, 14.4, 7.4, 20); ROOFS.push([2.5, 14.4, 14.5, 20, 7.4, 'G']); top(2.5, 14.4, 14.5, 20, 7.4);
  add('s', 4.4, LOW, 6.8, 6.4, MID, 7.7); for (let i = 0; i < 4; i++) add('s', 4.4, LOW, 7.7 + i * .36, 6.4, MID - (i + 1) * .24, 8.06 + i * .36); // se baja desde la plaza
  for (const x of [6.5, 10.5]) for (const z of [11, 15.4]) add('p', x - .32, LOW, z - .32, x + .32, SLAB, z + .32);
  add('s', 14.4, BASE, 8.4, 16, HIGH, 10.2); rail(14.4, 8.45, 16, 8.45, HIGH); rail(15.95, 8.4, 15.95, 10.2, HIGH); // rellano de la terraza
  add('k', 2.5, HIGH, 6.4, 8, HIGH + .55, 6.75); add('k', 2.5, HIGH, 6.75, 2.85, HIGH + .55, 9.6); add('k', 2.5, HIGH, 13.4, 2.85, HIGH + .55, 14.5); add('k', 14.05, HIGH, 10.2, 14.4, HIGH + .55, 14.5);
}
{ // el paso cubierto sobre la calle grande
  slab('L', -3, 2.5, 9.6, 13.4); add('G', -3, HIGH, 9.6, 2.5, HIGH + .85, 9.9); add('G', -3, HIGH, 13.1, 2.5, HIGH + .85, 13.4); for (const z of [9.6, 13.1]) { for (const x of [-3, -.5, 2.2]) add('G', x, HIGH + .85, z, x + .3, 6.3, z + .3); HOLES.push(['z', z, z + .3, -2.7, -.5, HIGH + .85, 6.3, 'o'], ['z', z, z + .3, -.2, 2.2, HIGH + .85, 6.3, 'o']); } add('L', -3, 6.3, 9.6, 2.5, 6.6, 13.4); ROOFS.push([-3, 2.5, 9.6, 13.4, 6.6, 'G']); top(-3, 2.5, 9.6, 13.4, 6.6); INNER.push([-3, HIGH - .05, 9.88, 2.5, 6.35, 13.12]);
}
{ // casa de dos plantas: por arriba sale a la calle alta
  const b = [8, 16, -13, -2]; shell('R', b, MID, SLAB, { s: [door(12.6, MID)], w: [door(-4.7, MID)], e: [door(-7.2, MID)] }); shell('R', b, HIGH, EAVE, { n: [door(11.6, HIGH)], s: [door(11.2, HIGH, 1.4)], w: [win(-4.9, HIGH)], e: [win(-6.6, HIGH)] });
  slab('L', 8, 8.4, -13, -2); slab('L', 8.4, 10, -13, -11.2); slab('L', 8.4, 10, -6.6, -2); slab('L', 10, 16, -13, -2); stair(8.4, 10, -11.2, -6.6, 'z', HIGH, MID, 11); rail(10, -11.2, 10, -6.6, HIGH); rail(8.4, -6.6, 10, -6.6, HIGH); roof(...b, EAVE, 'R');
  wall('I', 'z', -8.6, -8.4, 10.2, 15.6, MID, SLAB, [door(11.4, MID, 1.6)]); wall('I', 'z', -7.8, -7.6, 11.4, 15.6, HIGH, EAVE, [door(12.8, HIGH, 1.6)]);
  slab('b', 10.4, 13.6, -2, -.95, 3.8); rail(10.4, -.98, 13.6, -.98, HIGH); rail(10.43, -2, 10.43, -.95, HIGH); rail(13.57, -2, 13.57, -.95, HIGH); // balcón a la calle del arco
}
{ // panadería, con una casa cerrada encima
  shell('A', [-14, -8, -2.6, 4], MID, SLAB, { e: [door(.2, MID, 1.7), win(-1.8, MID, 1.4)], n: [door(-12.6, MID)], s: [door(-10.8, MID)] }); add('A', -14, SLAB, -2.6, -8, 7.5, 4); ROOFS.push([-14, -8, -2.6, 4, 7.5, 'A']); top(-14, -8, -2.6, 4, 7.5);
}
export const VAULT = 11, LOFT = 6.9, COLS = []; // la iglesia
{
  const b = [-20, -7, -25.5, -13]; shell('P', b, HIGH, VAULT, { e: [door(-20.4, HIGH, 2.4, 2.5)], s: [door(-12.2, HIGH, 2, 2.3)], w: [door(-23.6, HIGH, 1.7, 2.3)] }); add('L', b[0], VAULT, b[2], b[1], VAULT + .3, b[3]); ROOFS.push([...b, VAULT + .3, 'P']); top(...b, VAULT + .3);
  for (const x of [-17, -13.5, -10]) for (const z of [-22.4, -16.2]) { COLS.push([x, z]); add('p', x - .3, HIGH, z - .3, x + .3, VAULT, z + .3); }
  slab('L', -9.9, -7.4, -25.1, -13.4, LOFT - .25, LOFT); stair(-15.2, -9.9, -25.1, -23.8, 'x', HIGH, LOFT, 12); rail(-9.87, -23.8, -9.87, -13.4, LOFT); add('s', -19.6, HIGH, -21.4, -17.6, HIGH + .22, -17.2); // coro y grada del altar
}

// ---------- pasos por debajo de las casas: [x0, x1, z0, z1, techo, alto, color] ----------
export const PASSES = [[13.6, 16, -2, 2, 4.7, 7.4, 'G'], [-18.6, -15.4, -5, -2.6, 3.9, 6.9, 'G'], [-20, -17, 4, 6.4, 3.9, 6.9, 'G'], [-13.2, -12, 4, 6.4, 4.4, 5.2, 'P'], [-12.4, -10, -8, -6.6, 5.6, 7.2, 'N'], [19, 24, 5.4, 6.4, 4.6, 5.6, 'P']];
for (const [x0, x1, z0, z1, y, h, k] of PASSES) { add(k, x0, y, z0, x1, h, z1); ROOFS.push([x0, x1, z0, z1, h, k]); top(x0, x1, z0, z1, h); }
export const ARCHES = [ // arcos bajo un dintel recto: [eje del muro, plano 0, plano 1, desde, hasta, arranque, clave]
  ['x', 13.6, 14, -2, 2, 3.4, 4.7], ['x', 15.6, 16, -2, 2, 3.4, 4.7], ['x', -18.6, -18.2, -5, -2.6, 3, 3.9], ['x', -15.8, -15.4, -5, -2.6, 3, 3.9], ['x', -20, -19.6, 4, 6.4, 3, 3.9], ['x', -17.4, -17, 4, 6.4, 3, 3.9], ['x', -13.2, -12, 4, 6.4, 3.3, 4.4], ['z', -8, -6.6, -12.4, -10, 4.6, 5.6], ['z', 5.4, 6.4, 19, 24, 3, 4.6], ['z', 9.6, 9.9, -3, 2.5, 2.7, SLAB], ['z', 13.1, 13.4, -3, 2.5, 2.5, SLAB],
];

// ---------- fuente, pretiles y muretes ----------
export const FOUNTAIN = [0, .6]; { const [x, z] = FOUNTAIN, r = 1.7, t = .3; for (const b of [[-r, -r, r, -r + t], [-r, r - t, r, r], [-r, -r + t, -r + t, r - t], [r - t, -r + t, r, r - t]]) add('m', x + b[0], MID, z + b[1], x + b[2], MID + .62, z + b[3]); add('', x - r + t, MID, z - r + t, x + r - t, MID + .4, z + r - t); add('m', x - .35, MID + .4, z - .35, x + .35, MID + 1.5, z + .35); add('m', x - .7, MID + 1.5, z - .7, x + .7, MID + 1.7, z + .7); add('m', x - .16, MID + 1.7, z - .16, x + .16, MID + 2.5, z + .16); }
for (const b of [[-7, HIGH, -13.35, 1, HIGH + .55, -13], [6.5, HIGH, -13.35, 8, HIGH + .55, -13], [-24.75, HIGH, -14.35, -24.4, HIGH + .55, -14], [-21.5, LOW, 17.8, -21.1, 1.1, 20.4]]) add('k', ...b);

// ---------- balcones y toldos de adorno: [eje de la fachada, plano, hacia fuera, desde, hasta, alto] ----------
export const BALCONIES = [['z', -5, 1, -6.6, -3.8, 5.2], ['x', 25.5, -1, -4.4, -1.6, 4.9], ['z', 22.6, -1, -11, -8, 3.7], ['x', -25.5, 1, .6, 3.2, 4.5], ['z', -25, 1, 1.6, 4.4, 7.4]]; for (const [ax, c, s, a, b, y] of BALCONIES) { const o = c + s * .95, p = Math.min(c, o), q = Math.max(c, o); ax === 'x' ? add('b', p, y - .16, a, q, y, b) : add('b', a, y - .16, p, b, y, q); }

// ---------- trastos: [tipo, x, y, z, giro] ----------
export const PROPS = [
  // la puerta y las calles de abajo
  ['ape', 1.1, LOW, 22.9, 2], ['tonel', -2.4, LOW, 17, 0], ['macetas', 2, LOW, 24.5, 0], ['banco', -1.6, LOW, 24.55, 0], ['contenedor', 6.6, LOW, 24.4, 0], ['cajas', 12.8, LOW, 20.7, 0], ['tonel', 10.6, LOW, 20.5, 0], ['tonel', 11.4, LOW, 20.5, 0], ['macetas', 6.8, LOW, 20.4, 0], ['cajas', -5, LOW, 18.6, 0], ['banco', -15.4, LOW, 22.1, 0], ['vespa', -17.6, LOW, 18.7, 1], ['macetas', -13.6, LOW, 18.4, 0], ['tonel', -3.7, LOW, 22, 0],
  // huerto y calle del oeste
  ['carro', -24.6, LOW, 22, 0], ['pozo', -22.9, LOW, 17.6, 0], ['cajas', -20.8, LOW, 15, 0], ['tonel', -24.9, LOW, 14.7, 0], ['macetas', -24.9, MID, 6.6, 1], ['banco', -25, MID, -2.6, 1], ['cajas', -20.7, MID, 1.6, 0], ['tonel', -20.6, MID, -1.4, 0], ['macetas', -17.4, MID, -2.95, 0], ['macetas', -14.6, MID, 4.35, 0], ['tonel', -8.7, MID, 6, 0],
  // la plaza y la calle del arco
  ['mesa', -5.8, MID, 2.3, 0], ['mesa', -5.6, MID, -2.4, 0], ['mesa', 5.8, MID, 4.4, 0], ['puesto', 5.3, MID, -3.6, 0], ['macetas', -3.2, MID, -4.6, 0], ['banco', 7.5, MID, 3.4, 1], ['tonel', 7.5, MID, 5.8, 0], ['macetas', 10, MID, 1.65, 0], ['tonel', 9, MID, -1.55, 0], ['banco', 11.6, MID, 1.6, 0],
  // plazuela y patio de las barricas
  ['ape', 23.8, MID, -4.2, 0], ['tonel', 16.6, MID, -7.4, 0], ['tonel', 17.4, MID, -7.4, 0], ['macetas', 18, MID, 1.6, 0], ['cajas', 24.8, MID, 1.2, 0], ['toneles', 22.9, LOW, 15, 0], ['toneles', 24.4, LOW, 20.6, 1], ['carro', 19.2, LOW, 21.4, 1], ['cajas', 16.8, LOW, 11.2, 0], ['tonel', 17.8, LOW, 11, 0], ['contenedor', 20.6, LOW, 24.4, 0], ['tonel', 15, LOW, 24.4, 0],
  // la iglesia, el sagrato y la calle alta
  ['banco', -3.4, HIGH, -13.9, 0], ['macetas', -6.5, HIGH, -14.4, 1], ['macetas', 7.5, HIGH, -24.4, 0], ['banco', 7.4, HIGH, -20.4, 1], ['puesto', 1.4, HIGH, -23.8, 2], ['carro', 19, HIGH, -16.6, 1], ['tonel', 10.2, HIGH, -13.6, 0], ['cajas', 14.4, HIGH, -17.3, 0], ['macetas', 24.9, HIGH, -14.6, 1], ['tonel', 24.8, HIGH, -17.3, 0], ['banco', -25, HIGH, -19.6, 1], ['cajas', -20.8, HIGH, -15.2, 0], ['tonel', -24.8, HIGH, -24.3, 0],
  ['altar', -18.7, HIGH + .22, -19.3, 0], ...[-16, -14.7, -12.2, -10.9].flatMap(x => [['pew', x, HIGH, -20.9, 0], ['pew', x, HIGH, -17.7, 0]]), ['confes', -14.6, HIGH, -14, 0],
  // trattoria y albergo
  ['comedor', -6.2, MID, 11, 0], ['comedor', -6.2, MID, 15.6, 0], ['barra', -11.6, MID, 9, 1], ['cocina', -14.9, MID, 16.9, 0], ['cama', -5, HIGH, 15.6, 0], ['armario', -8.6, HIGH, 16.8, 1], ['cama', -11, HIGH, 7.95, 0], ['armario', -9.6, HIGH, 12.7, 1], ['comoda', -13, HIGH, 17.25, 0], ['mesita', -4.5, HIGH, 8, 0],
  // cantina y terraza
  ['cuba', 12.7, LOW, 8.4, 0], ['cuba', 9.8, LOW, 8.4, 0], ['cuba', 12.8, LOW, 14, 0], ['toneles', 4.2, LOW, 12.1, 1], ['tonel', 3.5, LOW, 18.9, 0], ['tonel', 4.4, LOW, 19, 0], ['comedor', 8.5, LOW, 13.3, 1], ['cajas', 13.4, LOW, 16.1, 0], ['mesa', 5.2, HIGH, 8.6, 0], ['mesa', 9.4, HIGH, 12.6, 0], ['macetas', 11.6, HIGH, 7, 0], ['tonel', 13.4, HIGH, 13.8, 0],
  // casa y panadería
  ['comedor', 13, MID, -5.4, 1], ['cocina', 14.2, MID, -12.2, 0], ['comoda', 11, MID, -8, 0], ['sofa', 10.4, MID, -2.9, 0], ['cama', 14.4, HIGH, -4, 0], ['armario', 10.6, HIGH, -3.9, 1], ['armario', 15.2, HIGH, -10.2, 1], ['comoda', 14.2, HIGH, -12.3, 0], ['mostrador', -10, MID, -.4, 1], ['horno', -13, MID, 2.7, 0], ['estante', -13.35, MID, .2, 1],
];
const c = (w, h, d) => [[-w / 2, 0, -d / 2, w / 2, h, d / 2]];
export const PARTS = {
  tonel: () => c(.72, 1, .72), toneles: () => [[-1.15, 0, -.55, 1.15, .78, .55], [-.6, .78, -.55, .6, 1.42, .55]], cajas: () => [...c(1.1, .8, .8), [-.5, .8, -.36, .1, 1.2, .36]], macetas: () => c(.95, .7, .45), banco: () => c(1.7, .46, .5), contenedor: () => c(1.7, 1.2, 1), ape: () => [[-.7, .2, -1.45, .7, 1, .35], [-.62, .2, .35, .62, 1.65, 1.4]], vespa: () => c(.55, 1, 1.6), carro: () => [[-.75, .4, -1.1, .75, 1, 1.1]], pozo: () => c(1.5, .85, 1.5), puesto: () => c(2.7, .9, .9), mesa: () => c(.95, .74, .95),
  comedor: () => c(1, .76, 2), barra: () => c(3, 1.1, .6), cocina: () => c(2, .92, .7), cama: () => c(1.5, .55, 2), armario: () => c(1.3, 2.1, .6), comoda: () => c(1.3, .9, .5), mesita: () => c(.8, .72, .8), sofa: () => c(1.8, .5, .8), cuba: () => c(2.2, 2.2, 2.4), mostrador: () => c(3, 1.05, .6), horno: () => c(1.6, 2, 1.6), estante: () => c(2.2, 1.9, .4), altar: () => c(.9, 1, 2.4), pew: () => c(.5, .85, 2.3), confes: () => c(1.8, 2.2, .9),
};
export const turn = (x, z, r) => r === 1 ? [z, -x] : r === 2 ? [-x, -z] : r === 3 ? [-z, x] : [x, z];
export const TREES = [[-24.4, 24.3, 'olivo'], [-24.7, 19.6, 'olivo'], [-4.6, -23.6, 'cipres'], [-4.4, -16.4, 'olivo'], [24.5, 12, 'olivo'], [-22.8, -23.4, 'cipres'], [22.6, -17, 'olivo']]; // con tronco que choca
for (const [t, x, y, z, r] of PROPS) for (const b of PARTS[t]()) { const p = turn(b[0], b[2], r), q = turn(b[3], b[5], r); add('', x + Math.min(p[0], q[0]), y + b[1], z + Math.min(p[1], q[1]), x + Math.max(p[0], q[0]), y + b[4], z + Math.max(p[1], q[1])); }
for (const [x, z] of TREES) { const y = groundAt(x, z); add('', x - .2, y, z - .2, x + .2, y + 2.4, z + .2); }

// ---------- zonas con nombre: [nombre, x0, x1, z0, z1, (altura mínima, máxima)] ----------
export const ZONES = [
  ['puerta', -3, 2.5, 16.4, 25], ['calle de abajo', 2.5, 14.4, 20, 25], ['calle del horno', -20, -3, 18, 22.6], ['huerto', -25.5, -20, 14, 25], ['patio de las barricas', 14.4, 25.5, 10.2, 25], ['cuesta del este', 19, 24, 2, 10.2], ['plaza', -8, 8, -5, 6.4], ['calle grande', -3, 2.5, 6.4, 16.4, -1, 3], ['calle del arco', 8, 16, -2, 2], ['plazuela', 16, 25.5, -8, 2], ['callejón', -20, -8, 4, 6.4], ['pasaje', -20, -8, -5, -2.6], ['calle del oeste', -25.5, -20, -5, 14], ['escalera del oeste', -24.4, -20, -14, -5], ['mirador', -25.5, -20, -25, -14],
  ['sagrato', -7, 8, -25, -13], ['escalinata', 1, 6.5, -13, -5], ['calle alta', 8, 25.5, -18, -13], ['escalera de la casa', 20, 25.5, -13, -8], ['callejón de la iglesia', -12.4, -10, -13, -5], ['iglesia', -20, -7, -25.5, -13, 3, 6], ['coro', -9.9, -7, -25.5, -13, 6.5, 9],
  ['trattoria', -16, -3, 6.4, 18, 0, 3], ['albergo', -16, -3, 6.4, 18, 3.5, 6], ['paso cubierto', -3, 2.5, 9.6, 13.4, 3.5, 6], ['cantina', 2.5, 14.4, 6.4, 20, -1, 3], ['terraza', 2.5, 14.4, 6.4, 14.5, 3.5, 6], ['casa', 8, 16, -13, -2, 0, 3], ['casa, arriba', 8, 16, -13, -2, 3.5, 6], ['panadería', -14, -8, -2.6, 4],
];

// ---------- partida ----------
export const SPAWNS = [[-.6, 0, 20.6, 0], [8.6, 0, 23, -1.4], [-9, 0, 21.2, 1.5], [-23, 0, 20, .2], [21, 0, 18, 0], [17.4, 0, 14, .4], [-22.6, 1.2, 3, 3.1], [-3.6, 1.2, 4.6, 0], [3, 1.2, -2.6, 2.4], [21, 1.2, -1.8, 1.5], [-22.6, 4, -18, 3.1], [-1.4, 4, -20, 2], [4.6, 4, -17.4, 3.1], [15.6, 4, -15.4, 1.5], [22.6, 4, -15.2, 0], [-12, 4, -19.3, -1.5], [-5, 1.2, 13.4, 0], [-11, 4, 15, 0], [11, 0, 17.6, .8], [11.6, 4, 9.6, 1.5], [14.4, 1.2, -10.4, 0], [11.4, 1.2, .2, 1.5], [-11, 1.2, -3.8, 1.5]];
export const ITEMS = [['med', -21, 0, 24], ['med', 24.6, 0, 23.8], ['med', 6.4, 1.2, .8], ['med', -8.4, 4, -24.2], ['med', -10.6, 1.2, 16.4], ['med', 11.8, 4, -10], ['med', 3.6, 0, 9.8], ['med', 22.8, 1.2, 1.2], ['ammo', 1.6, 0, 17.4], ['ammo', -16.2, 0, 21.4], ['ammo', -20.8, 1.2, 7.2], ['ammo', -11.4, 1.2, 2.6], ['ammo', 7.2, 4, -14.2], ['ammo', -19, 4, -14.4], ['ammo', 21, 4, -13.8], ['ammo', 18.6, 1.2, -4], ['ammo', 7.6, 4, 9.6], ['ammo', -13, 4, 14], ['ammo', 17, 0, 19]];
export const RACKS = [[0, 4, 11.5], [-24.6, 4, -16.6], [-8.4, 6.9, -18], [2.6, 4, -20.6], [18, 4, -14.2], [12.4, 1.2, -9.6], [14.6, 4, -6.4], [-5.6, 4, 9.6], [-10.6, 4, 11], [-13, 1.2, 13.6], [4, 0, 14.6], [12, 0, 10.4], [19.4, 0, 13], [22.4, 0, 22.6], [5.4, 0, 21.4], [-6.4, 0, 20.4], [-24.4, 0, 16.2], [-22.8, 1.2, -3.8], [-19, 1.2, 5.2], [-9.4, 1.2, 1.8], [2.8, 1.2, 4.8], [20, 1.2, -6.8], [-18.8, 4, -15.6], [14.8, 1.2, 1.2], [5, 0, 17], [10, 1.2, -5.6]];
export const BARRELS = [[-2.4, 0, 19.6], [12.4, 0, 24.3], [-19.2, 0, 21.8], [25, 0, 16.6], [17, 0, 17.6], [-7.4, 1.2, -4.4], [7.4, 1.2, -1.9], [24.8, 1.2, -7.4], [-25, 1.2, 4.6], [-19.4, 1.2, -4.4], [-6.2, 4, -18], [7.4, 4, -16.4], [12.6, 4, -17.4], [-20.6, 4, -20.6], [13.4, 0, 19.2], [-15, 1.2, 14.2], [3.4, 4, 13.9], [-6.4, 0, 22]];
export const POWER_SPOTS = [[2.8, 1.2, 1.6], [.4, 4, -16.6], [19.6, 0, 15.8], [-15.4, 4, -19.3], [-14, 0, 20.6], [7.4, 0, 17.4]];

// ---------- caminos de los bots: una rejilla por zona, el centro de cada paso y puntos a mano en puertas y escaleras ----------
const free = (x, y, z, r = .4) => !BOXES.some(b => x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && y + 1.74 > b[1] && y + .4 < b[4]);
export const NODES = []; const node = (x, z, y = groundAt(x, z), gap = 1.35) => { if (free(x, y, z, .36) && !NODES.some(n => Math.abs(n[1] - y) < 1 && Math.hypot(n[0] - x, n[2] - z) < gap)) NODES.push([x, y, z]); };
for (const [ax, c0, c1, a, b, y, , k] of HOLES) if (k === 'd') { const m = (a + b) / 2, q = (c0 + c1) / 2; for (const d of [0, -.95, .95]) { const x = ax === 'x' ? q + d : m, z = ax === 'x' ? m : q + d; node(x, z, y >= HIGH - .1 && groundAt(x, z) < 3 ? (Math.abs(y - HIGH) < .1 ? HIGH : y) : undefined, .5); } } // delante, dentro y detrás de cada puerta
for (const [x, z, y] of [[-14.8, 13.2], [-14.8, 12], [-14.8, 10.5, 2.473], [-14.8, 8.85, 3.491], [-14.8, 7.3, 4], [-13.2, 7.4, 4], [-13, 9.6, 4], [-13, 11.6, 4], [-13.2, 13.4, 4], [-11.6, 14, 4], [-10.2, 10, 4], [-8, 10, 4], [-6, 11.6, 4], [-4.4, 11.6, 4], [-2, 11.5, 4], [0, 11.5, 4], [2, 11.5, 4], [3.6, 11.5, 4], [9.2, -5.8], [9.2, -7.2], [9.2, -8.5, 2.473], [9.2, -10.15, 3.491], [9.2, -11.9, 4], [10.8, -11.9, 4], [10.8, -9.4, 4], [10.8, -7, 4], [10.8, -5.8, 4], [13.6, -8.8, 4], [13.6, -6.8, 4], [12.4, -4, 4], [-11.9, -1.45, 4], [15.2, 9.4], [15.2, 11.2], [15.2, 13.2], [15.2, 15.2], [15.2, 17.4], [13.2, 9.4, 4], [11.4, 10.3, 0], [11.4, 11.9, 0], [-15.9, -24.45], [-14.4, -24.45], [-12.6, -24.45, 5.45], [-10.6, -24.45, 6.658], [-8.8, -24.45, 6.9], [-8.6, -22.4, 6.9], [-8.6, -19.6, 6.9], [-8.6, -16.8, 6.9], [-8.6, -14.6, 6.9], [-12.2, 18.7], [-9.6, 18.7], [-8.2, 18.7], [5.4, 7.2], [5.4, 8.6], [5.4, 9.8], [-11.2, -4.2], [-11.2, -6.4], [-11.2, -9], [-11.2, -11.4], [-11.2, -14.6], [-13.45, -19.3], [-11.5, -19.3], [-16.6, -19.3], [-9.4, -19.3]]) node(x, z, y ?? groundAt(x, z), .6);
const PLACES = [...FLOORS, ...SLOPES], step = (l, w = .7) => { const n = Math.max(0, Math.round((l - 2 * w) / 2.5)); return Array.from({ length: n + 1 }, (_, i) => n ? w + (l - 2 * w) * i / n : l / 2); };
PLACES.forEach((p, i) => PLACES.slice(i + 1).forEach(q => { const x0 = Math.max(p[1], q[1]), x1 = Math.min(p[2], q[2]), z0 = Math.max(p[3], q[3]), z1 = Math.min(p[4], q[4]), l = Math.max(x1 - x0, z1 - z0); if (Math.min(x1 - x0, z1 - z0) !== 0 || l < 1.2) return; const n = Math.max(1, Math.round(l / 3.4)); for (let k = 0; k < n; k++) { const t = (k + .5) / n; node(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, undefined, 1.3); } }));
for (const [, x0, x1, z0, z1] of PLACES) for (const u of step(x1 - x0)) for (const v of step(z1 - z0)) node(x0 + u, z0 + v);
for (const [x0, x1, z0, z1, y] of [[-15.6, -9.2, 6.8, 17.6, MID], [-9, -3.4, 6.8, 17.6, MID], [-14, -9.2, 6.8, 17.6, HIGH], [-9, -3.4, 6.8, 13.5, HIGH], [-9, -3.4, 13.7, 17.6, HIGH], [2.9, 14, 6.8, 19.6, LOW], [2.9, 14, 6.8, 14.5, HIGH], [8.4, 15.6, -8.4, -2.4, MID], [10.2, 15.6, -12.6, -8.6, MID], [10.2, 15.6, -7.6, -2.4, HIGH], [10.2, 15.6, -12.6, -7.8, HIGH], [-13.6, -8.4, -2.2, 3.6, MID], [-19.6, -7.4, -25.1, -13.4, HIGH]]) for (const u of step(x1 - x0, .8)) for (const v of step(z1 - z0, .8)) node(x0 + u, z0 + v, y);
