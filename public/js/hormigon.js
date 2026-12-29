// Hormigón: la piel de las masas sale de sus cajas de choque; aquí se añaden la pared inclinada y las esquinas curvas de la nave, las tiras de sol, los chorretones, los letreros, las figuras con sábana y el cielo cubierto.
import * as THREE from 'three'; import { BOXES, KIND, NAVE, BEAMS, GAPS, BLOCKS, GHOSTS, LIGHT, PILLARS } from '/shared/maps/hormigon.js'; import { pieza } from './piezas.js'; import { Builder, lighting, bake, probe } from './bake.js'; import { openSky, skin, seeded } from './kit.js'; import { surfaces, decals, heavens } from './hormigon-tex.js'; import { dynamic } from './psx.js';
const HAZE = [.6, .605, .605]; // el gris de las nubes y del polvo de cemento
export const LOOK = { fog: HAZE, far: [34, 190], thick: [1, 15], tint: [.985, 1, 1], lift: [.006, .007, .009], back: [.5, .51, .515], amb: 'wind', ambVol: .42, echo: .8, buzz: .04 };
const R = seeded(7103), ALL = [0, 0, 1, 1], SUN = [-.42, .9075, 0]; // sin norte ni sur: así las tiras de luz de la nave caen justo entre viga y viga
const inGap = z => GAPS.some(([a, b]) => z > a && z < b);

// ---------- luces empotradas bajo las galerías y en el soportal ----------
const lights = [], lamp = (x, y, z, k = 1, rad = 7.5, o = {}) => lights.push({ x, y: y - .16, z, axis: 'x', len: .1, col: [1.02 * k, .98 * k, .86 * k], rad, fl: 0, halo: 1.1, ...o });
for (const x of [-20, -13.6, -2.4, 4]) lamp(x, 3.2, -22.6); lamp(-19, 3.2, -17.6, .9); lamp(-19, 3.2, -11, .9, 7.5, { fl: 1 }); lamp(4, 3.2, -17, .9); lamp(4, 3.2, -11.4, .9); for (const x of [-19.4, -10, 1]) lamp(x, 3.2, -6, .9); for (const x of [-15.5, -3.9, 1.9]) lamp(x, 3.2, -.4, .8, 6.5); lamp(-9.7, 3.2, -.4, .8, 6.5, { fl: 1 }); lamp(4, 6.8, -15, .9); lamp(-10, 3.4, 23.9, .8, 6); lamp(9.4, 3.2, -9.5, .7, 5);
const WALLS = [[-22.7, 6.5, -17.6, 1, 0], [-22.7, 6.5, -11.4, 1, 0], [-18.6, 6.5, -24.7, 0, 1], [-9.6, 6.5, -24.7, 0, 1], [3.6, 6.2, -24.7, 0, 1], [-14.9, 6.9, -3.8, 0, -1], [-5, 6.9, -3.8, 0, -1], [6.7, 10, -14.8, -1, 0]]; for (const [x, y, z] of WALLS) lamp(x, y, z, 1.25, 10.5, { halo: 1.5 }); // apliques de las galerías altas

// ---------- cajas que se pintan ----------
const HARD = [], SOLID = []; BOXES.forEach((b, i) => { if (!i || b[6]) return; const k = KIND[i]; if (k !== 'i') SOLID.push(b); if (k && k !== 'i') HARD.push([b, k]); });
const SIZE = { conc: [5, 5], board: [4.7, 4.7], tower: [5, 5], mono: [2.6, 2.6], under: [4, 4], peto: [5, 5], polish: [5, 5], dust: [5, 5], pave: [6, 6], step: [1.4, .48] }, NAVY = ['board', 'polish', 'dust', 'step', 'mono', 'under', 'peto', 'conc'];
const LOOKS = { fn: 'polish', fc: 'dust', fp: 'pave', n: 'board', b: 'board', w: 'conc', c: 'under', g: 'conc', l: 'conc', s: 'under', p: 'peto', o: 'conc', t: 'tower', m: 'mono', sn: 'step', st: 'step', sp: 'step' };
function skinOf(k, x, y, z, a, s) { // material de una cara; a: eje · s: sentido. En la nave, cada uno en dos juegos: L, donde da el sol, y D, donde no
  const up = a === 1 && s > 0; if (y < -1.1 || x < -24 || x > 26.95 || z < -26 || z > 26 || (up && y > 10) || (k[0] === 'f' && !up && y < -.01 && (Math.abs(x) > 23.5 || Math.abs(z) > 25))) return null;
  let m = LOOKS[k]; if (k === 's' && up) m = 'dust'; if (k === 'fp' && !up) m = 'mono'; if (k === 'sn' && x > 24.6 && up) m = 'step'; if (k === 'n' && x < 7.5) m = 'conc'; if (k === 'l' && a === 1) return null; return [x > 7.98 ? m + (inGap(z) ? 'L' : 'D') : m];
}

export function buildHormigon(scene) {
  const T = surfaces(), DC = decals(), B = new Builder(), cut = {}, D = k => { cut[k] ??= DC[k]; return k; }; for (const k of NAVY) T[k + 'L'] = T[k + 'D'] = T[k]; const sizes = { ...SIZE }; for (const k of NAVY) sizes[k + 'L'] = sizes[k + 'D'] = SIZE[k];
  const plate = (k, ax, c, a, b, y0, y1, s, o = {}) => ax === 'x' ? B.wx(k, c, a, b, y0, y1, s, o) : B.wz(k, c, a, b, y0, y1, s, o), hang = (k, ax, c, m, w, y0, y1, s, o = {}) => plate(D(k), ax, c + s * .016, m - w / 2, m + w / 2, y0, y1, s, { uv: ALL, step: .9, ...o });
  skin(B, { hard: HARD, rooms: GAPS.map(([a, b]) => [7.9, -1, a, 27, 14, b]), skinOf, size: sizes, opts: (m, k) => ({ step: k[0] === 'f' ? .8 : k === 't' ? .9 : 1.15 }) });
  for (const [b, k] of HARD) { const e = .13; if (b[3] - b[0] > .5 && b[5] - b[2] > .5 && b[4] - b[1] > .39) B.box('core', b[0] + e, Math.max(-2, b[1] + e), b[2] + e, b[3] - e, b[4] - e, b[5] - e, { step: 99, core: true, emit: k === 'fn' || k === 'b' ? [.1, .1, .1] : [.26, .26, .26] }, b[1] > 1 ? '' : 'd'); } // relleno, para que por las rendijas se vea hormigón y no el cielo
  // superficie suelta con normales y textura propias: filas de puntos [x, y, z, nx, ny, nz, u, v]
  const mesh = (k, rows) => { let g = B.g.get(k); if (!g) B.g.set(k, g = { p: [], t: [], n: [], e: [], i: [] }); const o = g.p.length / 3, w = rows[0].length; for (const r of rows) for (const q of r) { g.p.push(q[0], q[1], q[2]); g.n.push(q[3], q[4], q[5]); g.t.push(q[6], q[7]); g.e.push(0); } for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < w; i++) { const a = o + j * w + i, b = a + 1, c = a + w, d = c + 1; g.i.push(a, b, d, a, d, c); } };

  // ---------- la nave: esquinas curvas y pared inclinada ----------
  const { leg, soffit, r, lean, top } = NAVE, cx = leg + r, cy = soffit - r, N = 9;
  for (const [z0, z1] of BEAMS) {
    const arc = [...Array(N + 1)].map((_, i) => { const a = Math.PI - i / N * Math.PI / 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, -Math.cos(a), -Math.sin(a), i / N * r * 1.571]; }), cols = 4;
    mesh('boardD', arc.map(([x, y, nx, ny, l]) => [...Array(cols + 1)].map((_, i) => { const z = z1 + (z0 - z1) * i / cols; return [x, y, z, nx, ny, 0, -z / 4.7, (cy + l) / 4.7]; })));
    for (const [z, s] of [[z0, -1], [z1, 1]]) { const line = arc.map(([x, y]) => [x, y]), edge = line.map(([x, y], i) => i <= N / 2 ? [leg, Math.min(soffit, cy + (y - cy) * (r / (line[Math.round(N / 2)][1] - cy)))] : [leg + (x - line[Math.round(N / 2)][0]) * (r / (cx - line[Math.round(N / 2)][0])), soffit]), P = ([x, y]) => [x, y, z + s * .004, 0, 0, s, s * x / 4.7, y / 4.7]; mesh('boardD', s > 0 ? [line.map(P), edge.map(P)].reverse().map(q => q.slice().reverse()) : [line.map(P), edge.map(P)].reverse()); }
  }
  for (const [z0, z1, k, y1] of [...GAPS.map(g => [...g, 'incL', top]), ...BEAMS.map(g => [...g, 'incD', soffit])]) { const y0 = 1.68; T[k] = T.board; B.quad(k, [lean(y0), y0, z0], [0, 0, z1 - z0], [lean(y1) - lean(y0), y1 - y0, 0], { step: 1.15, size: [4.7, 4.7], uo: z0, vo: y0 }); }
  for (const [z0, z1] of GAPS) for (const [z, s] of [[z0, 1], [z1, -1]]) { const P = (x, y) => [x, y, z + s * .003, 0, 0, s, x / 4.7, y / 4.7], a = [P(lean(soffit), soffit), P(27, soffit)], b = [P(lean(top), top), P(27, top)]; mesh('boardD', s > 0 ? [a, b] : [b, a]); }

  // ---------- chorretones, huecos cuadrados y letreros ----------
  const drip = (ax, c, a, b, y, s, h = 1.2) => plate(D('drip'), ax, c + s * .012, a, b, y - h, y, s, { uv: [0, 0, (b - a) / 3, 1], step: 1.4 });
  drip('x', -14.6, -19.6, -9.4, 4.55, 1, 1.3); drip('x', .6, -19.6, -9.4, 4.55, -1, 1.3); drip('z', -20.1, -14.1, .1, 4.55, 1, 1.3); drip('z', -8.9, -14.1, .1, 4.55, -1, 1.3); drip('x', .6, -20, -9, 8.15, -1, 1.4); drip('z', 2.4, -21, 7, 4.55, 1, 1.4); drip('x', 10.6, GAPS[1][0], GAPS[1][1], 4.55, 1, 1.3); drip('z', -2.5, -23, 7, 11.4, 1, 2.6); drip('x', 7, 2.6, 25, 13.8, -1, 3); drip('z', 22.4, -16.4, -4, 7.5, -1, 2); drip('z', 25, -18, 6.8, 8.1, -1, 2.2); drip('x', -23, -2.4, 24, 9.2, 1, 2.6); drip('z', 21.6, -13, -7, 10.1, -1, 1.8);
  for (const [z0, z1] of GAPS) drip('x', 8, z0, z1, 13.9, 1, 3.2); for (const [z0, z1] of BEAMS) { drip('z', z0, leg + r, lean(12.4), 13.9, -1, 1.8); drip('z', z1, leg + r, lean(12.4), 13.9, 1, 1.8); }
  for (const [ax, c, s, l, y, w] of [['x', -23, 1, [-21, -14.4, -7], 8.4, .6], ['z', -25, 1, [-21, -17, -9, -3.4, 5], 8.2, .6], ['x', 7, -1, [3.4, 13.8, 23], 5.2, .7], ['x', 7, -1, [5.6, 13, 15.4], 9.4, .5], ['z', -2.5, 1, [-21.6, -8, .4, 5.6], 8.6, .6], ['x', -23, 1, [8, 12, 16], 5.4, .7], ['z', 25, -1, [-1.6, 2, 5.6], 5.8, .7], ['z', 22.4, -1, [-15, -13.6, -12.2, -8, -6.6, -5.2], 5, .8], ['z', 21, -1, [-22, -20.4], 4.2, .5]]) for (const m of l) hang('sq', ax, c, m, w, y, y + w, s);
  for (const [, , z] of [[0, 0, -21.3], [0, 0, -11.9], [0, 0, 7.1], [0, 0, 16.5]]) hang('sq', 'x', leg, z - 2.33, .5, 4.2, 4.7, 1);
  for (const q of [['naveR', 'z', -14.1, 4.8, 1.7, 2.2, 2.75, 1], ['naveL', 'x', 7, -7.2, 1.7, 2, 2.55, -1], ['naveR', 'x', 7, -21.6, 1.7, 2, 2.55, -1], ['atrioR', 'z', -2.5, -7, 1.9, 1.9, 2.5, 1], ['atrioL', 'z', -2.5, 6, 1.7, 1.9, 2.45, 1], ['naveR', 'x', 7, 12.3, 1.9, 1.9, 2.5, -1], ['torreR', 'z', -3.5, -12.2, 1.7, 1.9, 2.45, -1], ['torreL', 'x', 8, 6.2, 1.7, 2, 2.55, 1], ['atrioR', 'x', 8, -16.3, 1.7, 2, 2.55, 1], ['n0', 'x', -23, -17, 1.7, .6, 2.9, 1], ['n0', 'z', -25, -3.6, 1.7, .6, 2.9, 1], ['n1', 'z', -25, -12.4, 2.4, 5.8, 9, 1], ['n1', 'x', -23, -11.6, 2.2, 6, 9, 1], ['n2', 'x', 7, -14.8, 1.9, 7.7, 10.3, -1]]) hang(...q);
  for (const [z, x0, x1] of [[-9.3, 1, 5.4]]) B.floor(D('band'), x0, x1, z - .3, z, 7.214, { uv: [0, 0, 6, 1], step: 1 }); B.floor(D('band'), 9.3, 9.68, GAPS[0][0], GAPS[0][1], 7.214, { uv: [0, 0, 1, 6], step: 1 });

  // ---------- lámparas empotradas ----------
  for (const [x, y, z, dx, dz] of WALLS) { const w = dx ? .1 : .42, d = dz ? .1 : .42; B.box('dark', x - dx * .2 - w, y - .3, z - dz * .2 - d, x - dx * .2 + w, y - .02, z - dz * .2 + d, { step: 9 }); B.box('bulb', x - dx * .1 - w * .8, y - .25, z - dz * .1 - d * .8, x - dx * .1 + w * .8, y - .07, z - dz * .1 + d * .8, { emit: [1.25, 1.2, 1.05], step: 9 }); }
  for (const l of lights) { if (l.rad > 10) continue; B.box('dark', l.x - .24, l.y + .1, l.z - .24, l.x + .24, l.y + .165, l.z + .24, { step: 9 }, 'u'); B.box('bulb', l.x - .17, l.y + .05, l.z - .17, l.x + .17, l.y + .1, l.z + .17, { emit: [1.25, 1.2, 1.05], fl: l.fl, step: 9 }, 'u'); }

  // ---------- figuras tapadas con una sábana ----------
  for (const [x, y, z, turn] of GHOSTS) pieza(B, T, 'sabana', x, y + .01, z, turn);

  // ---------- árboles secos ----------
  const tree = (x, y, z, h, s) => { const Q = seeded(s), grow = (p, d, l, r, n) => { const q = p.map((v, i) => v + d[i] * l); B.pipe('bark', p, q, r, { size: [.6, .8], step: 2 }, n > 1 ? 5 : 3); if (n) for (let i = 0; i < (n > 2 ? 3 : 2); i++) { const e = [d[0] + Q(-.75, .75), d[1] + Q(-.1, .35), d[2] + Q(-.75, .75)], m = Math.hypot(...e); grow(q, e.map(v => v / m), l * Q(.62, .82), r * .6, n - 1); } }; grow([x, y, z], [Q(-.08, .08), 1, Q(-.08, .08)], h * .34, .11, 4); };
  tree(-22.2, 3.4, 19.8, 6, 11); tree(-20.6, 5.2, 22.6, 5.6, 14); for (const [x0, z0, x1, z1, y] of [[-22.85, 18.55, -21.55, 20.9, 3.4], [-22.8, 21.2, -18.8, 23.8, 5.2]]) { B.floor('earth', x0, x1, z0, z1, y + .02, { size: [1.6, 1.6] }); B.floor(D('leaf'), x0, x1, z0, z1, y + .035, { size: [1.4, 1.4] }); } for (const [x, z, w] of [[-20.5, 7, 2], [-5, 5.7, 2.4], [-14, 21.4, 2.6], [5.6, 17.6, 1.6], [-2, 21.6, 2]]) B.floor(D('leaf'), x - w / 2, x + w / 2, z - .5, z + .35, .014, { size: [1.3, 1.3] });

  // ---------- la ciudad de alrededor ----------
  for (const q of [[-150, 150, -150, -27], [-150, 150, 27, 150], [-150, -24, -27, 27], [27, 150, -27, 27]]) B.floor('pave', ...q, -.4, { size: [12, 12], step: 16 });
  const far = (x, z, w, d, h, y = -.4) => B.box('farw', x - w / 2, y, z - d / 2, x + w / 2, h, z + d / 2, { size: [15, 18], step: 9 }, 'd'); for (const [x, z, w, d, h] of [[-46, -14, 14, 22, 26], [-52, 20, 16, 14, 38], [-40, 44, 20, 12, 22], [-16, 58, 26, 14, 31], [14, 54, 12, 16, 44], [44, 46, 18, 18, 27], [58, 8, 16, 26, 34], [52, -34, 20, 14, 46], [18, -60, 24, 14, 36], [-14, -56, 18, 16, 28], [-48, -48, 18, 18, 40]]) far(x, z, w, d, h); far(-52, 20, 24, 8, 30, 24); far(14, 54, 20, 8, 36, 30); far(52, -34, 10, 24, 38, 31); far(-46, -14, 20, 9, 18, 12); far(18, -60, 34, 8, 27, 21);

  // ---------- luz ----------
  const box = { min: [-28, -4.4, -30], max: [30, 14.6, 30], v: .4 }, soft = openSky({ ...box, boxes: SOLID, sky: [.55, .565, .58], sun: [0, 0, 0], dir: SUN, reach: 15 }), hot = openSky({ ...box, boxes: SOLID, sky: [0, 0, 0], sun: [.7, .69, .65], dir: SUN, sharp: 1, reach: 17, only: true });
  const things = [...BLOCKS.filter(b => b[0] > 8).map(([x0, x1, z0, z1, h]) => [x0, 0, z0, x1, h, z1]), ...GHOSTS.filter(g => g[0] > 8).map(([x, y, z]) => [x - .26, y, z - .26, x + .26, y + 1.75, z + .26]), [8, 3.2, GAPS[1][0], 10.6, 4.6, GAPS[1][1]], [8, 6.8, GAPS[0][0], 9.7, 7.2, GAPS[0][1]]], shaded = (x, y, z) => things.some(b => { if (z < b[2] || z > b[5]) return false; let a = 0, e = 40; for (const [o, d, lo, hi] of [[x, SUN[0], b[0], b[3]], [y, SUN[1], b[1], b[4]]]) { const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q)); } return a < e - .02; });
  const sky = (x, y, z, n, out) => { const a = [out[0], out[1], out[2]], g = x < 8 ? 1.7 : 1.3; soft(x, y, z, n, out); for (let i = 0; i < 3; i++) out[i] = a[i] + (out[i] - a[i]) * g; if (x < 8) return hot(x, y, z, n, out); const key = n && L.key, on = key && /[LD]$/.test(key) ? key.endsWith('L') : inGap(z); if (!on || y > 14 || shaded(x, y, z)) return; const k = Math.max(key === 'incL' ? .72 : 0, n ? n[0] * SUN[0] + n[1] * SUN[1] : .22); if (k <= 0) return; out[0] += 1.12 * k; out[1] += 1.1 * k; out[2] += 1.04 * k; for (let i = 0; i < 3; i++) out[6 + i] += SUN[i] * k; };
  const L = lighting(SOLID, lights, [.165, .167, .173], sky), { group, verts } = bake(B, T, cut, L); scene.add(group);
  const vault = new THREE.Mesh(new THREE.SphereGeometry(158, 28, 14, 0, Math.PI * 2, 0, Math.PI * .56), dynamic(heavens(), { flat: true, sky: true, side: THREE.BackSide })); vault.material.depthWrite = false; vault.frustumCulled = false; vault.renderOrder = -10; group.add(vault);
  const cell = v => Math.round(v / 1.1), inside = (x, y, z) => SOLID.some(b => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]);
  return { group, verts, tubes: lights.filter(l => l.fl), update: cam => { group.userData.update(cam); vault.position.copy(cam.position); vault.rotation.y = performance.now() / 1e6; },
    light: probe(L, (x, y, z) => { const i = cell(x), j = Math.floor((y + 2.3) / 1.2), k = cell(z), q = [i * 1.1, j * 1.2 - 1.3, k * 1.1]; return inside(...q) ? ['p' + Math.round(x * 3) + ',' + j + ',' + Math.round(z * 3), x, y + .6, z] : [(i + 64) * 65536 + (j + 8) * 256 + k + 64, ...q]; }) };
}
