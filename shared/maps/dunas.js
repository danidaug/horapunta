// Las dunas: callejones de arenisca, dos zonas (A y B), el medio, los túneles y el pasillo largo con su foso.
// x: oeste → este · z: norte → sur · y: alto. Se describe por dónde se anda; todo lo demás se rellena solo con edificios, así que no quedan huecos.
export const INFO = {
  id: 'dunas', name: 'Las dunas', text: 'Callejones de piedra bajo el sol del desierto', event: 'fog', start: 'none', end: 'none', minute: 'none', special: 'none', warn: 'none', say: 'Llega una tormenta de arena', rush: { name: 'Tormenta de arena', text: 'La arena vuelve una y otra vez', pa: 'none' }, links: 4.2, lim: [-28.6, 29.5, -31.1, 30.6],
  stage: { p: [24.3, 0, -7.4], yaw: Math.PI + .28, cam: [23.55, 1.75, -3], face: 0, tilt: -.05, menu: .06, vote: .24, end: -.3 }, shot: [[18.3, 4.5, -13.4], .86, -.2],
};
export const BOXES = [], KIND = []; // [x0,y0,z0,x1,y1,z1,(1: límite invisible)] y cómo se dibuja cada caja
const add = (k, ...b) => { BOXES.push(b); KIND.push(k); return b; }, BASE = -4, SKY = 44;
add('', -140, -6, -140, 140, BASE, 140);

// ---------- por dónde se anda: [zona, x0, x1, z0, z1, suelo, material, techo] ----------
export const FLOORS = [
  ['zona B', -28, -16.7, -19.5, -8, .6, 'sand'], ['zona B', -22.4, -16.7, -27, -19.5, .6, 'sand'], ['plataforma de B', -28, -22.4, -31, -19.5, 1.7, 'slab'],
  ['puertas de B', -16.7, -15.1, -17, -13.4, .6, 'cobble', 3.5], ['ventana de B', -16.7, -15.1, -23, -21, 1.7, 'slab', 3.3],
  ['rocas', -15.1, -13, -26, -13, .6, 'sand'], ['rocas', -8, -6, -26, -13, -.6, 'sand'], ['salida CT', -6, 6, -24.5, -9, -.6, 'cobble'],
  ['paso de CT', 6, 10.5, -17.5, -14, -.6, 'cobble', 1.75], ['patio de A', 10.5, 18.5, -17.5, -13, -.6, 'cobble'],
  ['zona A', 6.5, 21, -24.5, -17.5, 2, 'slab'], ['zona A', 14, 21, -28.5, -24.5, 2, 'slab'], ['rampa de A', 21, 28, -28.5, -25.5, 2, 'sand'],
  ['corto', 6.5, 10.5, -14, -10.6, 2, 'slab'], ['corto', 6.5, 10.5, -9, -7.4, 1.2, 'slab'], ['corto', -1, 10.5, -7.4, -3.5, 1.2, 'slab'], ['pasarela', -1, 1.4, -3.5, 4.5, 1.2, 'slab'],
  ['puertas del medio', -5, -1.4, -9, -7.4, -.6, 'cobble', 2.4], ['medio', -6, -1, -7.4, -3, -.6, 'sand'], ['alto del medio', -6, 1.4, 4.5, 8, 1.2, 'sand'], ['alto del medio', -6, 9, 8, 11.5, 1.2, 'sand'], ['arco del medio', -6, -2, 11.5, 20, 1.2, 'cobble'],
  ['exterior largo', 4.5, 14, 11.5, 18.5, 1.2, 'sand'], ['puertas de largo', 10, 14, 10.5, 11.5, 1.2, 'cobble', 4], ['puertas de largo', 10, 14, 4.5, 5.5, 0, 'cobble', 4],
  ['esquina de largo', 10, 21, -2.5, 4.5, 0, 'sand'], ['largo', 21, 28, -17.5, -.75, 0, 'sand'], ['largo', 28, 29.4, -11, -7, 0, 'cobble'], ['largo', 21, 25, -.75, 1.3, 0, 'sand'], ['foso', 21, 25, 4.5, 11.5, -1.6, 'sand'], ['bordillo de largo', 25, 28, 1, 11.5, 1, 'slab'], ['sobre el foso', 16.5, 21, 4.5, 12.5, .8, 'slab'],
  ['salida T', -11, 9, 23.5, 30.5, 2.4, 'sand'], ['salida T', -2, 4.5, 20, 23.5, 2.4, 'sand'], ['salida T', -11.6, -11, 24, 28.5, 2.4, 'cobble', 5.6],
  ['exterior de túneles', -27.5, -14.5, 5, 18, 1.2, 'sand'], ['exterior de túneles', -27.5, -14.6, 18, 29, 1.2, 'sand'], ['exterior de túneles', -14.6, -11.6, 18, 24, 1.2, 'sand'], ['exterior de túneles', -14.6, -11.6, 28.5, 29, 1.2, 'sand'],
  ['túnel superior', -22.5, -19, 1.5, 5, 1.2, 'tile', 4.1], ['túnel superior', -28.5, -13.6, -3, 1.5, 1.2, 'tile', 4.1], ['túnel superior', -13.6, -10.4, -.4, 1.5, 1.2, 'tile', 4.1], ['túnel superior', -27, -23.9, -5, -3, 1.2, 'tile', 4.1],
  ['túnel inferior', -13.6, -10.4, -7.2, -4, -1.2, 'tile', 1.7], ['túnel inferior', -10.4, -7.2, -7.2, -4, -1.2, 'tile', 1.7],
];
// Cuestas: [zona, x0, x1, z0, z1, eje, altura al empezar (oeste o norte), al acabar, peldaños, clase (r: rampa lisa; s: escalera), material, techo]
export const SLOPES = [
  ['rocas', -13, -8, -26, -13, 'x', .6, -.6, 10, 'r', 'sand'], ['patio de A', 18.5, 21, -17.5, -13, 'x', -.6, 0, 5, 'r', 'cobble'], ['rampa de A', 21, 28, -25.5, -17.5, 'z', 2, 0, 17, 'r', 'cobble'],
  ['corto', 6.5, 10.5, -10.6, -9, 'z', 2, 1.2, 4, 's', 'slab'], ['medio', -6, -1, -3, 4.5, 'z', -.6, 1.2, 15, 'r', 'sand'], ['puertas de largo', 10, 14, 5.5, 10.5, 'z', 0, 1.2, 10, 'r', 'cobble', 4],
  ['foso', 21, 25, 1.3, 4.5, 'z', 0, -1.6, 8, 's', 'slab'], ['bordillo de largo', 25, 28, -.75, 1, 'z', 0, 1, 5, 's', 'slab'],
  ['exterior largo', 4.5, 9, 18.5, 23.5, 'z', 1.2, 2.4, 10, 'r', 'sand'], ['arco del medio', -6, -2, 20, 23.5, 'z', 1.2, 2.4, 6, 's', 'cobble'], ['exterior de túneles', -14.6, -11.6, 24, 28.5, 'x', 1.2, 2.4, 10, 'r', 'sand'],
  ['túnel superior', -27, -23.9, -8, -5, 'z', .6, 1.2, 5, 'r', 'tile', 4.1], ['túnel inferior', -13.6, -10.4, -4, -.4, 'z', -1.2, 1.2, 12, 's', 'tile', 4.1], ['túnel inferior', -7.2, -6, -7.2, -4, 'x', -1.2, -.6, 3, 's', 'tile', 1.7],
];
const DIPS = { 12: 1.7 }; // el tramo bajo de la escalera de los túneles
for (const [, x0, x1, z0, z1, y] of FLOORS) add('f', x0, BASE, z0, x1, y, z1);
export const RISE = []; // por cada caja de rampa lisa, lo que baja su peldaño respecto a lo que se pinta
for (const [, x0, x1, z0, z1, ax, a, b, n, k] of SLOPES) for (let i = 0; i < n; i++) { const y = a < b ? a + (i + 1) * (b - a) / n : b + (n - i) * (a - b) / n, p = i / n, q = (i + 1) / n; ax === 'x' ? add(k, x0 + (x1 - x0) * p, BASE, z0, x0 + (x1 - x0) * q, y, z1) : add(k, x0, BASE, z0 + (z1 - z0) * p, x1, y, z0 + (z1 - z0) * q); if (k === 'r') RISE[BOXES.length - 1] = Math.abs(b - a) / n; }
export const zoneAt = (x, z) => [...FLOORS, ...SLOPES].find(f => x >= f[1] && x <= f[2] && z >= f[3] && z <= f[4]);
export const groundAt = (x, z) => Math.max(-9, ...BOXES.filter((b, i) => 'frs'.includes(KIND[i]) && KIND[i] && x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5]).map(b => b[4])); // suelo de un sitio, sin contar trastos

// ---------- edificios: [x0, x1, z0, z1, alto, piel, se puede subir] · gana el primero que coincide ----------
const BLOCKS = [
  [6, 6.5, -24.5, -17.5, 2.95, 'k', 1], [6, 6.5, -17.5, -9, 4.7, 'b'], [-14.5, -11.6, 15.2, 18, 3.7, 'c', 1], [-16.7, -15.1, -27, -13, 5.3, 'b'], [-6, -1, -9, -7.4, 5.1, 'b'], [-1, 6.5, -9, -7.4, 5.9, 'b'], [-15.1, -1, -33.5, -26, 5.6, 'q'],
  [-2, 4.5, 11.5, 20, 6.9, 'c'], [9, 10, 4.5, 11.5, 7.3, 'b'], [1.4, 10, -3.5, 8, 8.2, 'c'], [10.5, 21, -13, -2.5, 7.2, 'b'], [14, 16.5, 4.5, 33, 6.3, 'b'], [-16, -6, -13, -7.2, 6.4, 'b'], [-14, -6, -4, 5, 7.6, 'c'], [-14.5, -6, 5, 24, 6.8, 'b'],
  [-31, -13, -8, 5, 6.2, 'b'], [-31, -27, -33.5, 33, 7.4, 'b'], [-31, -11, 28.5, 33, 7, 'c'], [-11.6, 9, 30.5, 33, 7.9, 'c'], [9, 16.5, 11, 33, 7.4, 'c'], [16.5, 31, 11, 33, 6.7, 'b'], [28, 31, -7, 12, 7.8, 'c'], [28, 31, -33.5, -7, 6.6, 'b'], [6, 14, -33.5, -24.5, 7, 'c'], [14, 31, -33.5, -28.5, 8, 'b'], [-1, 6, -33.5, -24.5, 6.4, 'b'], [-31, -15, -33.5, -8, 6.8, 'c'],
];
export const EDGE = [-31, 31, -33.5, 33], OPEN = [...FLOORS, ...SLOPES], ROOFS = [];
{ // lo que no se pisa es edificio: se corta el plano por todas las líneas y se juntan los trozos iguales
  const uniq = l => [...new Set(l)].sort((a, b) => a - b), X = uniq([...EDGE.slice(0, 2), ...OPEN.flatMap(f => [f[1], f[2]]), ...BLOCKS.flatMap(b => [b[0], b[1]])]), Z = uniq([...EDGE.slice(2), ...OPEN.flatMap(f => [f[3], f[4]]), ...BLOCKS.flatMap(b => [b[2], b[3]])]), at = (x, z) => BLOCKS.find(b => x > b[0] && x < b[1] && z > b[2] && z < b[3]) || BLOCKS.at(-1);
  const N = X.length - 1, M = Z.length - 1, id = [], used = new Set(); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const x = (X[i] + X[i + 1]) / 2, z = (Z[j] + Z[j + 1]) / 2, o = OPEN.find(f => x > f[1] && x < f[2] && z > f[3] && z < f[4]); id.push(o ? null : at(x, z)); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = id[j * N + i]; if (!q || used.has(j * N + i)) continue; let i1 = i, j1 = j; const ok = (a, b) => id[b * N + a] === q && !used.has(b * N + a); while (i1 + 1 < N && ok(i1 + 1, j)) i1++; for (; j1 + 1 < M; j1++) { let all = true; for (let a = i; a <= i1; a++) all &&= ok(a, j1 + 1); if (!all) break; } for (let b = j; b <= j1; b++) for (let a = i; a <= i1; a++) used.add(b * N + a); ROOFS.push([X[i], X[i1 + 1], Z[j], Z[j1 + 1], q[4], q[5], q[6]]); }
  for (const [x0, x1, z0, z1, h, k] of ROOFS) add(k, x0, BASE, z0, x1, h, z1);
  const over = (x0, x1, z0, z1, y) => { const q = at((x0 + x1) / 2, (z0 + z1) / 2); add(q[5] === 'k' ? 'b' : q[5], x0, y, z0, x1, q[4], z1); ROOFS.push([x0, x1, z0, z1, q[4], q[5]]); }; // techos de túneles y dinteles
  for (const [n, x0, x1, z0, z1, , , top] of FLOORS) if (top && n !== 'paso de CT') over(x0, x1, z0, z1, top); SLOPES.forEach(([, x0, x1, z0, z1, , , , , , , top], i) => { if (!top) return; if (DIPS[i]) { over(x0, x1, z0, -3.1, DIPS[i]); over(x0, x1, -3.1, z1, top); } else over(x0, x1, z0, z1, top); });
}
add('f', 6.5, 1.75, -17.5, 10.5, 2, -14); add('b', 6, 1.75, -17.5, 6.5, 4.7, -14); ROOFS.push([6, 6.5, -17.5, -14, 4.7, 'b']); // el corto pasa por encima del paso de CT
export const ARCHES = [ // arcos decorativos bajo un dintel recto: [eje del muro, plano 0, plano 1, desde, hasta, arranque, clave]
  ['z', 12.6, 13.4, -6, -2, 3.4, 4.3], ['z', 4.5, 5, -22.5, -19, 3.2, 4.1], ['z', -8, -7.6, -27, -23.9, 3.2, 4.1], ['x', -6.4, -6, -7.2, -4, .9, 1.7], ['x', 6, 6.5, -17.5, -14, .85, 1.75], ['x', 10.1, 10.5, -17.5, -14, .85, 1.75], ['x', -11.6, -11, 24, 28.5, 4.4, 5.6],
  ['x', -16.7, -16.3, -17, -13.4, 2.7, 3.5], ['x', -15.5, -15.1, -17, -13.4, 2.7, 3.5], ['z', -9, -8.6, -5, -1.4, 1.6, 2.4], ['z', -7.8, -7.4, -5, -1.4, 1.6, 2.4], ['z', 11.1, 11.5, 10, 14, 3.1, 4], ['z', 4.5, 4.9, 10, 14, 3, 4],
];
add('b', -6, 4.3, 12.6, -2, 5.6, 13.4); ROOFS.push([-6, -2, 12.6, 13.4, 5.6, 'b']); // el arco del medio
for (const [x0, x1, z0, z1, h, , up] of ROOFS) if (!up) add('', x0, h, z0, x1, SKY, z1, 1); // por encima de los tejados no se pasa
for (const b of [[-33, -31, -35, 35], [31, 33, -35, 35], [-31, 31, -35, -33.5], [-31, 31, 33, 35]]) add('', b[0], BASE, b[2], b[1], SKY, b[3], 1);

// ---------- pretiles y muretes ----------
for (const b of [[10.5, 2, -17.85, 21, 2.55, -17.5], [20.65, 2, -23.2, 21, 2.55, -17.85], [10.15, 2, -17.5, 10.5, 2.55, -13], [-2, 2.4, 20, -1.65, 3.2, 23.5], [4.15, 2.4, 20, 4.5, 3.2, 23.5], [-22.75, 1.7, -27, -22.4, 2.25, -21.4], [20.65, .8, 4.5, 21, 1.35, 12.5], [25, 1, 1, 25.35, 1.55, 11.5], [-22.7, 1.2, 18.6, -22.3, 2.5, 24.6]]) add('k', ...b);
for (let i = 0; i < 5; i++) add('s', -25.6, BASE, -19.5 + i * .34, -23.4, 1.7 - (i + 1) * .19, -19.5 + (i + 1) * .34); // a la plataforma de B
for (let i = 0; i < 4; i++) add('s', 17.4, BASE, 4.5 - (4 - i) * .34, 20.2, (i + 1) * .2, 4.5 - (3 - i) * .34); // a lo alto del foso

// ---------- puertas dobles, entornadas en zigzag: [eje, plano, desde, hasta, suelo, alto, hoja] ----------
export const DOORS = [['x', -16.55, -17, -15.05, .6, 3.2, 1], ['x', -15.25, -15.35, -13.4, .6, 3.2, 0], ['z', -7.55, -5, -3.35, -.6, 2, 0], ['z', -8.85, -3.05, -1.4, -.6, 2, 1], ['z', 11.3, 10, 12, 1.2, 3.8, 0], ['z', 4.7, 12, 14, 0, 2.9, 1]];
for (const [ax, c, a, b, y0, y1] of DOORS) ax === 'x' ? add('d', c - .07, y0, a, c + .07, y1, b) : add('d', a, y0, c - .07, b, y1, c + .07);

// ---------- balcones, toldos, pilares y rocas ----------
export const AWNINGS = [['x', 14, -1, 12.6, 15.6, 3.7], ['x', 28, -1, -3.8, -1, 2.8], ['z', -9, -1, 1.2, 4.6, 1.9], ['z', 30.5, -1, .6, 5, 4.9], ['x', -27.5, 1, 14.2, 17.8, 3.7], ['z', -2.5, 1, 14.4, 18, 2.6]]; // eje de la fachada, plano, hacia fuera, desde, hasta, alto
for (const [ax, c, s, a, b, y] of AWNINGS) { const o = c + s * 1.3, p = Math.min(c, o), q = Math.max(c, o); ax === 'x' ? add('t', p, y - .06, a, q, y, b) : add('t', a, y - .06, p, b, y, q); }
export const BALCONIES = [['x', 28, -1, -15.4, -12.4, 3.9], ['x', -6, 1, 6, 9, 4.4], ['z', 23.5, 1, -9.6, -6.6, 5.5], ['x', 6, -1, -13.6, -10.6, 2.5]];
for (const [ax, c, s, a, b, y] of BALCONIES) { const o = c + s * 1.05, p = Math.min(c, o), q = Math.max(c, o); ax === 'x' ? add('w', p, y - .16, a, q, y, b) : add('w', a, y - .16, p, b, y, q); }
export const PILLARS = [[-18.4, -2.2, 1.2, 4.1], [-18.4, .7, 1.2, 4.1]]; for (const [x, z, y0, y1] of PILLARS) add('b', x - .3, y0, z - .3, x + .3, y1, z + .3);
export const ROCKS = [[-15.1, .6, -26, -12.2, 3.6, -24.6], [-12.2, -.6, -26, -9, 4.4, -23.9], [-9, -.6, -26, -5, 3.3, -24.9], [-10.6, -.6, -23.9, -9.4, 1, -22.7]]; for (const [x0, , z0, x1, y1, z1] of ROCKS) add('q', x0, BASE, z0, x1, y1, z1);

// ---------- trastos: [tipo, x, y, z, giro, opciones] ----------
export const PROPS = [
  // salida T y exterior de túneles
  ['truck', -4.6, 2.4, 29.2, 1], ['mil', 8.25, 2.4, 29.75, 0], ['wood', 7, 2.4, 29.9, 0], ['sacks', 1.3, 2.4, 20.6, 0], ['drums', -10.3, 2.4, 29.7, 0], ['pots', 8.4, 2.4, 24.3, 0],
  ['wood', -13.9, 1.2, 18.55, 0], ['wood2', -12.6, 1.2, 18.55, 0], ['car', -25.7, 1.2, 10.4, 0], ['mil', -26.7, 1.2, 6, 0], ['wood', -25.4, 1.2, 5.75, 0], ['sacks', -16.6, 1.2, 8.4, 0], ['well', -18.4, 1.2, 14, 0], ['cart', -25.8, 1.2, 26.8, 0], ['wood2', -23.3, 1.2, 19.4, 0], ['wood', -23.3, 1.2, 20.6, 0], ['drums', -15.2, 1.2, 5.7, 0], ['stall', -18.6, 1.2, 27.9, 2],
  // túneles
  ['wood2', -27.8, 1.2, .8, 0], ['mil', -14.3, 1.2, -2.25, 0], ['drums', -13, -1.2, -6.6, 0], ['wood', -20, 1.2, -2.4, 0],
  // medio y alto del medio
  ['mil', -1.72, -.6, -5.1, 0], ['drums', -5.4, 1.2, 9.4, 0], ['wood', -2.6, 1.2, 10.9, 0], ['pots', .8, 1.2, 7.3, 0], ['cart', 6.2, 1.2, 8.9, 1], ['wood', 9.9, 1.2, -4.1, 0], ['drums', 3, 1.2, -6.9, 0],
  // exterior largo, esquina y pasillo largo
  ['mil', 13.2, 1.2, 17.7, 0], ['wood2', 13.4, 1.2, 16.3, 0], ['sacks', 7.2, 1.2, 14.4, 1], ['box', 15.4, 0, 3.8, 0], ['car', 12.4, 0, -1.4, 1], ['drums', 20.4, 0, -2, 0], ['wood2', 21.6, 0, -1.8, 0], ['car', 26.9, 0, -4.6, 0], ['sacks', 22.4, 0, -8.6, 0], ['mil', 27.2, 0, -12.4, 0], ['drums', 28.7, 0, -7.55, 0], ['wood', 24.4, -1.6, 10.9, 0], ['sacks', 27.55, 1, 5.4, 1], ['pots', 17.1, .8, 11.9, 0], ['mil', 17.3, .8, 7.6, 0],
  // zona A
  ['wood', 13.2, -.6, -16.95, 0], ['wood2', 12, -.6, -16.95, 0], ['mil', 17.2, -.6, -13.75, 0], ['mil2', 11.4, 2, -22.4, 0], ['box', 13.7, 2, -22.4, 0], ['mil', 17.8, 2, -19.6, 0], ['wood', 7.2, 2, -23.9, 0], ['wood2', 14.6, 2, -27.9, 0], ['mil', 19.6, 2, -27.6, 0], ['wood', 27.4, 2, -27.9, 0], ['drums', 26.1, 2, -28, 0],
  // salida CT y rocas
  ['truck', -4.2, -.6, -20.6, 0], ['mil', 5.1, -.6, -23.6, 0], ['mil', 5.2, -.6, -10.1, 0], ['wood', 4, -.6, -9.6, 0], ['sacks', -.6, -.6, -17.2, 0], ['wood', -5.4, -.6, -9.7, 0], ['wood', -14.5, .6, -22, 0], ['drums', -14.4, .6, -13.6, 0], ['mil', -7.3, -.6, -13.8, 0],
  // zona B
  ['wood', -17.3, .6, -22, 0], ['mil2', -18.7, .6, -25.7, 0], ['box', -20.6, .6, -17.6, 1], ['mil', -20.4, .6, -26.2, 0], ['mil', -27.2, 1.7, -30.2, 0], ['wood2', -25.9, 1.7, -30.4, 0], ['wood', -27.4, 1.7, -20.1, 0], ['car', -19.4, .6, -9.2, 1], ['sacks', -18.4, .6, -13.9, 1], ['wood2', -27.4, .6, -14.4, 0], ['wood', -27.4, .6, -13.2, 0], ['drums', -22.9, .6, -8.6, 0],
];
const c = (w, h, d) => [[-w / 2, 0, -d / 2, w / 2, h, d / 2]];
export const PARTS = {
  wood: () => c(1.1, 1, 1.1), wood2: () => [...c(1.1, 1, 1.1), [-.5, 1, -.5, .5, 1.95, .5]], mil: () => c(1.3, 1.1, 1.3), mil2: () => [...c(1.3, 1.1, 1.3), [-.6, 1.1, -.6, .6, 2.15, .6]], box: () => c(2.5, 1.1, 1.3),
  sacks: () => c(2.1, .85, .6), drums: () => [[-.6, 0, -.32, .02, .9, .3], [.04, 0, -.3, .64, .9, .32]], pots: () => c(.9, .75, .5), car: () => [[-.82, .18, -2.05, .82, .86, 2.05], [-.7, .86, -.95, .7, 1.4, 1.15]], truck: () => [[-.95, .25, -2.4, .95, 1.1, 2.4], [-.9, 1.1, .35, .9, 1.95, 1.75]],
  well: () => [[-.8, 0, -.8, .8, .85, .8]], cart: () => [[-.75, .5, -1.1, .75, 1.05, 1.1]], stall: () => [[-1.4, 0, -.45, 1.4, .9, .45]],
};
export const turn = (x, z, r) => r === 1 ? [z, -x] : r === 2 ? [-x, -z] : r === 3 ? [-z, x] : [x, z];
export const PALMS = [[-26.4, 28.2, 6.4], [-5.4, -23.8, 6.2], [27.3, -16.6, 6.6]]; // dentro del mapa, con tronco que choca
for (const [t, x, y, z, r, o = {}] of PROPS) for (const b of PARTS[t](o)) { const p = turn(b[0], b[2], r), q = turn(b[3], b[5], r); add('', x + Math.min(p[0], q[0]), y + b[1], z + Math.min(p[1], q[1]), x + Math.max(p[0], q[0]), y + b[4], z + Math.max(p[1], q[1])); }
for (const [x, z, h] of PALMS) { const y = groundAt(x, z); add('', x - .17, y, z - .17, x + .17, y + h * .7, z + .17); }

// ---------- zonas con nombre: [nombre, x0, x1, z0, z1] ----------
export const ZONES = [
  ['salida T', -11, 9, 20, 30.5], ['exterior largo', 4.5, 14, 11.5, 18.5], ['puertas de largo', 10, 14, 4.5, 11.5], ['esquina de largo', 10, 21, -2.5, 4.5], ['sobre el foso', 16.5, 21, 4.5, 12.5], ['foso', 21, 25, 1.3, 11.5], ['bordillo de largo', 25, 28, -.75, 11.5], ['largo', 21, 28, -17.5, 1.3], ['rampa de A', 21, 28, -28.5, -17.5], ['zona A', 6.5, 21, -28.5, -17.5], ['patio de A', 10.5, 21, -17.5, -13],
  ['corto', -1, 10.5, -14, -3.5], ['pasarela', -1, 1.4, -3.5, 4.5], ['arco del medio', -6, -2, 11.5, 20], ['alto del medio', -6, 9, 4.5, 11.5], ['medio', -6, -1, -7.4, 4.5], ['puertas del medio', -5, -1.4, -9, -7.4], ['salida CT', -6, 6, -24.5, -9], ['rocas', -15.1, -6, -24, -13], ['puertas de B', -16.7, -15.1, -17, -13.4], ['zona B', -28, -16.7, -27, -8], ['plataforma de B', -28, -22.4, -31, -19.5],
  ['túnel superior', -28.5, -10.4, -3, 5], ['túnel inferior', -13.6, -6, -7.2, -4], ['exterior de túneles', -27.5, -11.6, 5, 29],
];

// ---------- partida ----------
export const SPAWNS = [[-8, 2.4, 26, 1.2], [5.6, 2.4, 27.4, .3], [1.2, 2.4, 27, 0], [-20, 1.2, 21, 0], [-25, 1.2, 14.4, -1.2], [-17, 1.2, 11, .6], [8, 1.2, 10.2, 1.3], [11.6, 1.2, 14, 1.5], [18.8, .8, 10.6, 0], [18.4, 0, 1.6, 1.4], [23, -1.6, 9, 0], [24, 0, -13.4, 0], [23, 2, -27, 1.6], [9, 2, -20.4, -1.5], [2.6, -.6, -21.4, 3.1], [2.4, -.6, -12, 1], [-14.2, .6, -18, -1.6], [-24.6, 1.7, -27, 2.8], [-23.8, .6, -11.4, .3], [-26, 1.2, -1.2, -1.6], [4.6, 1.2, -5.2, 1.4], [-3.6, 1.2, 17, 0]];
export const ITEMS = [['med', -26.6, 1.7, -23], ['med', 19.2, 2, -23], ['med', -3.8, 1.2, 6.4], ['med', 23, -1.6, 6.6], ['med', -21, 1.2, 9], ['med', -11.8, -1.2, -5.4], ['med', .6, -.6, -10], ['ammo', -2.4, 2.4, 25.6], ['ammo', -16, 1.2, 22], ['ammo', 8.6, 1.2, 16.6], ['ammo', 14.6, 0, .4], ['ammo', 26.6, 1, 9.6], ['ammo', 26.6, 2, -26.6], ['ammo', 8.4, 2, -12.4], ['ammo', -7, -.6, -17], ['ammo', -20, .6, -20.4], ['ammo', -16.2, 1.2, .2]];
export const RACKS = [[-13, 3.7, 16.6], [23.4, -1.6, 10.8], [-24.2, 1.7, -29.4], [16.4, 2, -25.2], [-9.2, -1.2, -5.6], [1.4, 2.4, 22.2], [14.8, -.6, -15.4], [-25.4, .6, -10], [.2, 1.2, .6], [-24.4, 1.2, 21.6], [28.7, 0, -9.4], [-7.1, -.6, -21.6], [6.4, 1.2, -5.4], [13, 1.2, 12.6]];
export const BARRELS = [[-10.4, 2.4, 24.1], [4.9, 1.2, 12], [16, 0, -2], [27.5, 0, -8], [21.5, 2, -28], [20.2, 2, -18.3], [5.5, -.6, -13.2], [-6.6, -.6, -23.4], [-17.2, .6, -18], [-21.8, .6, -23.8], [-27.9, 1.2, -2.4], [-5.5, 1.2, 14.4], [-16.9, 1.2, 17.4], [10.8, -.6, -13.5]];
export const POWER_SPOTS = [[-3.4, -.6, -4.2], [2.4, -.6, -14.6], [24.5, 0, -2], [15.6, 2, -20.6], [-24, .6, -16], [-19, 1.2, 24]];

// ---------- caminos de los bots: una rejilla por zona y puntos a mano en puertas y escaleras ----------
const free = (x, y, z, r = .42) => !BOXES.some(b => x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && y + 1.74 > b[1] && y + .16 < b[4]);
export const NODES = [];
const node = (x, z, y = groundAt(x, z), gap = 1.5) => { if (free(x, y, z, .38) && !NODES.some(n => Math.abs(n[1] - y) < 1 && Math.hypot(n[0] - x, n[2] - z) < gap)) NODES.push([x, y, z]); };
for (const [x, z, y] of [[-15.9, -14.2], [-15.9, -16.2], [-15.9, -15.2], [-17.6, -14.2], [-14.2, -16.2], [-2.3, -8.2], [-4.2, -8.2], [-3.2, -8.2], [-2.3, -6.6], [-4.2, -9.8], [13, 12.2], [13, 10.4], [11, 5.6], [11, 3.8], [12, 8], [6.8, -15.75, -.6], [9.2, -15.75, -.6], [5.2, -15.75], [8.5, -15.75, 2], [8.5, -18.6], [8.5, -8.3], [8.5, -11.3], [11.9, -15.5], [.2, -2], [.2, .8], [.2, 3.6], [-12, .4], [-12, -2.2], [-12, -5.4], [-9.2, -5.6], [-6.6, -5.6], [-24.5, -17.3], [-24.5, -20.4], [-20.8, 3.2], [-20.8, 5.8], [-25.4, -3.8], [-25.4, -6.4], [-25.4, -8.8], [18.8, 2.6], [18.8, 5.6], [23, 2.9], [26.6, .1], [26.4, 2], [26.4, 5], [26.4, 7.4], [-20, -.7], [-18.4, -.75], [-16.6, -.7], [-22.6, -.8], [-19.2, -20.6], [-18.6, -17.4], [-22, -18.2], [-20, -22.8], [-19.3, -23.8], [-19.6, -15.4], [-17.5, -15.9], [19.4, 7.6], [18.9, 10.4], [-25.4, -22], [-25, -24.6], [-25.2, -27.6], [-24.3, -29], [-3.8, 12.9], [-3.8, 15.4], [-3.8, 17.6], [-9.6, -15.8]]) node(x, z, y ?? groundAt(x, z), .6);
OPEN.forEach((p, i) => OPEN.slice(i + 1).forEach(q => { // y en medio de cada paso entre dos trozos de suelo
  if ([p, q].some(f => f[0] === 'ventana de B')) return; const x0 = Math.max(p[1], q[1]), x1 = Math.min(p[2], q[2]), z0 = Math.max(p[3], q[3]), z1 = Math.min(p[4], q[4]), l = Math.max(x1 - x0, z1 - z0); if (Math.min(x1 - x0, z1 - z0) !== 0 || l < 1.2) return;
  const n = Math.max(1, Math.round(l / 3.4)); for (let k = 0; k < n; k++) { const t = (k + .5) / n; node(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, undefined, 1.3); } }));
for (const [n, x0, x1, z0, z1] of OPEN) { if (n === 'ventana de B' || n.startsWith('puertas')) continue; const w = x1 - x0, d = z1 - z0, nx = Math.max(0, Math.round((w - 1.4) / 2.9)), nz = Math.max(0, Math.round((d - 1.4) / 2.9)); if (Math.min(w, d) < 1.2) continue; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) node(nx ? x0 + .7 + (w - 1.4) * i / nx : (x0 + x1) / 2, nz ? z0 + .7 + (d - 1.4) * j / nz : (z0 + z1) / 2, n === 'paso de CT' ? -.6 : undefined); }
