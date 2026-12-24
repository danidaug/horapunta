// El castillo: una torre del homenaje en la cumbre de una montaña. Alrededor no hay nada: quien pasa del borde se cae y se muere.
// x: oeste → este · z: norte → sur · y: alto. Abajo, la sala de la lava, la cripta y el zaguán; encima, el salón; arriba, la azotea y la torre en ruinas. Por fuera, el patio (sur), el andamio (oeste) y la pasarela de ronda.
export const INFO = {
  id: 'castillo', name: 'El castillo', text: 'En lo alto de la montaña: si te caes, te mueres', event: 'dark', start: 'none', end: 'none', minute: 'none', special: 'none', warn: 'none', say: 'Se apagan las antorchas', rush: { name: 'Noche cerrada', text: 'Las antorchas se apagan una y otra vez', pa: 'none' }, links: 3.05, fall: -14, lava: [], lim: [-29, 28, -34, 33],
  stage: { p: [-.5, 0, 11.9], yaw: Math.PI + .28, cam: [-1.25, 1.75, 16.3], face: 0, tilt: -.05, menu: .06, vote: .24, end: -.3 }, shot: [[-29, 1.5, 29], -.78, .1],
};
export const H = 4.8, UP = 5.76, TOP = 10.56, HIGH = 13.2; // suelo del salón, de su estrado, de la azotea y de lo alto de la ruina
export const KEEP = [-13, 13, -14, 8], IN = [-12.2, 12.2, -13.2, 7.2]; // la torre por fuera y por dentro: x0, x1, z0, z1
export const BOXES = [], KIND = []; // [x0,y0,z0,x1,y1,z1,(1 si es un límite invisible)] y cómo se dibuja cada una: '' no se dibuja ni da sombra, '.' solo da sombra
const add = (k, ...b) => { BOXES.push(b); KIND.push(k); return b; };

// ---------- formas que no son cajas: se pisan como tiras de 40 cm y se dibujan enteras ----------
const D = .4, crossings = (poly, z) => { const l = []; for (let i = 0; i < poly.length; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length]; if (z0 <= z !== z1 <= z) l.push(x0 + (z - z0) / (z1 - z0) * (x1 - x0)); } return l.sort((a, b) => a - b); };
function rows(k, poly, y0, y1, d = D, cut) { // cut: [x0, x1, z0, z1] que se deja libre
  const zs = poly.map(p => p[1]), a = Math.min(...zs), b = Math.max(...zs); for (let i = Math.floor(a / d + 1e-6); i * d < b - 1e-6; i++) { const z0 = Math.max(a, i * d), z1 = Math.min(b, (i + 1) * d), l = crossings(poly, (z0 + z1) / 2); if (z1 - z0 < .02) continue;
    for (let j = 0; j + 1 < l.length; j += 2) for (const [u, v] of cut && z0 > cut[2] - .01 && z1 < cut[3] + .01 ? [[l[j], cut[0]], [cut[1], l[j + 1]]] : [[l[j], l[j + 1]]]) if (v - u > .04) add(k, u, y0, z0, v, y1, z1); }
}
const smooth = (P, closed, n = 6) => { const out = [], N = P.length, at = i => closed ? P[(i + N) % N] : P[Math.max(0, Math.min(N - 1, i))]; for (let i = 0; i < (closed ? N : N - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let j = 0; j < n; j++) { const t = j / n; out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } } if (!closed) out.push(P.at(-1)); return out; };
const ngon = (x, z, r, n = 12, a = 0) => Array.from({ length: n }, (_, i) => { const q = a + (i + .5) / n * Math.PI * 2; return [x + Math.cos(q) * r, z + Math.sin(q) * r]; });

// La cumbre. LEDGE guarda el borde izquierdo y derecho cada 80 cm: con eso se pinta el suelo y arranca el precipicio.
const ROUGH = smooth([[-14.8, 16.2], [-16.4, 12.5], [-16.7, 8], [-16.3, 3], [-16.2, -2], [-15.2, -5], [-14, -7], [-13.7, -10.5], [-13.8, -14], [-9, -14.9], [-4, -15.2], [-1.4, -16.2], [3, -17], [8, -17], [12.5, -16.4], [15, -14.4], [15.3, -9], [14.7, -4], [14.6, 2], [15.2, 7], [16.2, 11], [14.9, 15.2], [11, 17.6], [5, 18.4], [0, 18.8], [-6, 18.6], [-11.5, 18]], true);
export const LEDGE = []; for (let i = -21; i <= 23; i++) { const l = crossings(ROUGH, i * .8); if (l.length) LEDGE.push([i * .8, l[0] + Math.sin(i * 2.3) * .12, l.at(-1) + Math.sin(i * 1.7 + 1) * .12]); }
export const RIM = [...LEDGE.map(([z, l]) => [l, z]), ...LEDGE.map(([z, , r]) => [r, z]).reverse()]; // el borde de la cumbre, cerrado
rows('', RIM, -16, 0, D, KEEP);

// ---------- la pasarela de ronda: tiras curvas con el centro, la normal hacia fuera y la distancia recorrida ----------
export const HW = 1.15, WAY = .1; // medio ancho y altura del paso
const line = smooth([[-16.3, 10.6], [-16.9, 7], [-17, 2], [-17.1, -3], [-17.4, -8], [-16.9, -12.5], [-14.6, -16], [-10.5, -17.4], [-5, -17], [0, -16.6], [5, -16.9], [10, -16.9], [14, -15.9], [15.9, -12.5], [15.9, -7], [15.2, -1], [15.2, 4], [16, 8.4], [15.7, 11.6]], false, 10), dist = [0]; for (let i = 1; i < line.length; i++) dist.push(dist[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
export const LONG = dist.at(-1);
export function along(s) { let i = 1; while (i < line.length - 1 && dist[i] < s) i++; const t = (s - dist[i - 1]) / (dist[i] - dist[i - 1]), a = line[i - 1], b = line[i], p = line[Math.max(0, i - 2)], q = line[Math.min(line.length - 1, i + 1)], dx = (b[0] - a[0]) * 2 + (t < .5 ? a[0] - p[0] : q[0] - b[0]), dz = (b[1] - a[1]) * 2 + (t < .5 ? a[1] - p[1] : q[1] - b[1]), l = Math.hypot(dx, dz); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: dz / l, nz: -dx / l, s }; } // la normal mira hacia fuera... si el castillo queda a la derecha
export const band = (s0, s1, d = .8) => { const n = Math.max(1, Math.round((s1 - s0) / d)); return Array.from({ length: n + 1 }, (_, i) => along(s0 + (s1 - s0) * i / n)); };
const near = (x, z) => { let b = 0, m = 1e9; for (let s = 0; s < LONG; s += .1) { const p = along(s), d = Math.hypot(p.x - x, p.z - z); if (d < m) { m = d; b = s; } } return b; };
const CORNER = near(-15.7, -14.6); export const CUT = [CORNER - 1.55, CORNER + 1.55]; // el puente roto de la esquina
export const PATHS = [[0, CUT[0]], [CUT[1], LONG]], FREE = [near(-17.2, -4.6), near(-3, -17)]; // tramo que vuela sobre el vacío
for (const [a, b] of PATHS) { const l = band(a, b); rows('', [...l.map(p => [p.x + p.nx * HW, p.z + p.nz * HW]), ...l.map(p => [p.x - p.nx * HW, p.z - p.nz * HW]).reverse()], -.55, WAY); }
// bordillo: [desde, hasta, lado (1 fuera, -1 dentro), alto]. Los huecos son para que alguien empuje.
export const KERBS = []; { const put = (a, b, s, h) => { for (const [p, q] of PATHS) { const u = Math.max(a, p + .1), v = Math.min(b, q - .1); if (v - u > .5) KERBS.push([u, v, s, h]); } }; for (let s = 3.4, i = 0; s < LONG - 3; i++) { const l = [3.2, 1.3, 2.6, 3.4, 1.3][i % 5], tall = i % 5 === 1 || i % 5 === 4; put(s, s + l, 1, tall ? 1.05 : .3); s += l + [.02, 1.7, 1.5, .02, 1.9][i % 5]; } for (let s = FREE[0], i = 0; s < FREE[1] - 1; i++) { put(s, s + 2.6, -1, .3); s += 4.2; } }
for (const [a, b, s, h] of KERBS) { const n = Math.ceil((b - a) / .6), w = (b - a) / n; for (let i = 0; i < n; i++) { const p = along(a + (i + .5) * w), x = p.x + p.nx * s * (HW - .15), z = p.z + p.nz * s * (HW - .15), ex = Math.abs(p.nz) * w / 2 + Math.abs(p.nx) * .14, ez = Math.abs(p.nx) * w / 2 + Math.abs(p.nz) * .14; add('', x - ex, 0, z - ez, x + ex, WAY + h, z + ez); } }
// la aguja de roca de detrás y las torretas redondas: [x, z, radio, pie, alto del muro, punta del tejado, arranque de la ménsula]
export const SPIRE = [2.5, -21.2, [[-16, 2.7], [3, 2.35], [9, 1.7], [16, 1.1], [22, .6], [27, .08]]]; SPIRE[2].slice(0, -1).forEach(([y, r], i, l) => rows(y < 0 ? '' : '.', ngon(SPIRE[0], SPIRE[1], (r + (l[i + 1]?.[1] ?? .2)) / 2, 8), y, SPIRE[2][i + 1][0], .7));
export const TURRETS = [[13.9, 8.9, 2.1, 4.2, 11.9, 16.4, 2.5], [13.9, -14.9, 2.1, 4.2, 11.9, 16.2, 2.5], [-13.6, 9.6, 2, 0, 9.4, 14, 0]];
for (const [x, z, r, y0, y1, y2, c] of TURRETS) { rows('.', ngon(x, z, r), y0, y1); if (c) rows('', ngon(x, z, r * .72), c + .5, y0, .7); const R = r + .3; for (let i = 0; i < 3; i++) rows(i ? '' : '.', ngon(x, z, R * (1 - (i + .4) / 3)), y1 + (y2 - y1) * i / 3, y1 + (y2 - y1) * (i + 1) / 3, .7); }

// ---------- la torre: habitaciones [nombre, x0, x1, y0, y1, z0, z1, pared, suelo, techo] ----------
export const ROOMS = [
  ['sala de la lava', -12.2, 2.2, -1, 4.4, -13.2, 7.2, 'red', 'slab', 'redC'], ['cripta', 3, 12.2, 0, 4.4, -13.2, -3, 'red', 'slab', 'redC'], ['zaguán', 3, 12.2, 0, 4.4, -2.4, 7.2, 'red', 'slab', 'redC'],
  ['salón', -12.2, 12.2, H, 10.16, -13.2, 7.2, 'hall', 'tile', 'beam'], ['ruina', -12.2, -5.8, TOP, 24, -13.2, -3.3, 'ruin', 'flag', 'ruin'],
];
export const roomAt = (x, y, z) => ROOMS.find(r => x > r[1] && x < r[2] && y > r[3] && y < r[4] && z > r[5] && z < r[6]);
const solid = (...b) => add('g', ...b);
export function carve(x0, x1, z0, z1, holes) { // un rectángulo menos sus huecos: [[x0, x1, z0, z1]]
  const zs = [...new Set([z0, z1, ...holes.flatMap(h => [h[2], h[3]])])].filter(z => z >= z0 && z <= z1).sort((a, b) => a - b), out = []; for (let i = 0; i + 1 < zs.length; i++) { const m = (zs[i] + zs[i + 1]) / 2; let x = x0; for (const h of holes.filter(h => m > h[2] && m < h[3]).sort((a, b) => a[0] - b[0])) { if (h[0] > x) out.push([x, h[0], zs[i], zs[i + 1]]); x = Math.max(x, h[1]); } if (x < x1) out.push([x, x1, zs[i], zs[i + 1]]); } return out;
}
// la lava: canales de .9 de hondo con dos peldaños en cada punta: [x0, x1, z0, z1, eje de los peldaños]
export const LAVA = -.28; export const POOLS = [[-5.4, 2.2, -11.25, -9.85, 0], [.8, 2.2, -2.4, 2, 2], [-12.2, -9.2, -9.2, -1.9, 2]];
add('', KEEP[0], -16, KEEP[2], KEEP[1], -.9, KEEP[3]); for (const [a, b, c, d] of carve(...KEEP, POOLS)) add('f', a, -.9, c, b, 0, d);
for (const [x0, x1, z0, z1, a] of POOLS) { INFO.lava.push([x0, -.9, z0, x1, LAVA, z1]); for (const [i, y] of [[0, -.24], [1, -.57]]) { const d = .4, u = i * d; if (a) { add('l', x0, -.9, z0 + u, x1, y, z0 + u + d); add('l', x0, -.9, z1 - u - d, x1, y, z1 - u); } else { add('l', x0 + u, -.9, z0, x0 + u + d, y, z1); add('l', x1 - u - d, -.9, z0, x1 - u, y, z1); } } }

// ---------- muros con huecos: [eje, plano 0, plano 1, desde, hasta, y0, y1, ...huecos [a, b, alto 0, alto 1]] ----------
export const WALLS = [
  // fuera, abajo
  ['x', -13, -12.2, -14, 8, 0, H, [-.7, .9, 0, 2.5]], ['x', 12.2, 13, -14, 8, 0, H, [-8.6, -7.9, 1.05, 2.6], [1, 2.4, 0, 2.4]],
  ['z', 7.2, 8, -12.2, 12.2, 0, H, [-9.7, -9, 1.05, 2.6], [-3.4, -1.2, 0, 2.9], [6.2, 7.6, 0, 2.4]], ['z', -14, -13.2, -12.2, 12.2, 0, H, [6, 7.4, 0, 2.4]],
  // fuera, el salón
  ['x', -13, -12.2, -14, 8, H, TOP, [-8.8, -8, 6.8, 9], [-4.4, -2.8, UP, 8.2]], ['x', 12.2, 13, -14, 8, H, TOP, [-7.6, -6.4, 5.7, 8.3], [2, 3.4, H, 7.2]],
  ['z', 7.2, 8, -12.2, 12.2, H, TOP, [-2.6, -1.1, 5.1, 7.7], [2.3, 3.5, 5.7, 8.3], [9.6, 11.3, 5.1, 7.7]], ['z', -14, -13.2, -12.2, 12.2, H, TOP, [-10.2, -9.4, 6.8, 9], [.6, 1.9, 5.7, 8.3]],
  // dentro, abajo
  ['x', 2.2, 3, -13.2, 7.2, 0, 4.4, [-8.3, -5.2, 0, 3.5], [2.9, 6, 0, 3.5]], ['x', -6.6, -5.6, -9.4, 7.2, 0, 4.4, [-7.9, -4.4, 0, 3.7], [-3.2, -1.7, 0, 1.25], [.8, 4.3, 0, 3.7]], ['z', -3, -2.4, 3, 12.2, 0, 4.4, [10.7, 12, 0, 2.5]],
  // dentro, el salón: el muro de la escalera
  ['z', -9.3, -8.7, 3, 12.2, H, 10.16, [5.4, 8.6, H, 8.4]],
  // la ruina de la azotea
  ['x', -13, -12.2, -14, -11.2, TOP, 21.6], ['x', -13, -12.2, -11.2, -8.8, TOP, 23.2], ['x', -13, -12.2, -8.8, -5.8, TOP, 19.6, [-8.3, -7.3, 14, 16]], ['x', -13, -12.2, -5.8, -4.2, TOP, 16.4], ['x', -13, -12.2, -4.2, -2.5, TOP, 13.4],
  ['z', -14, -13.2, -12.2, -10.6, TOP, 23.2], ['z', -14, -13.2, -10.6, -8, TOP, 20.6, [-10, -9, 14, 16]], ['z', -14, -13.2, -8, -6.4, TOP, 17.4], ['z', -14, -13.2, -6.4, -5, TOP, 14.2],
  ['x', -5.8, -5, -13.2, -11.2, TOP, 12.7], ['x', -5.8, -5, -9.4, -7.4, TOP, 13.4], ['x', -5.8, -5, -7.4, -5.7, TOP, 11.9], ['x', -5.8, -5, -4, -2.5, TOP, 11.7], ['z', -3.3, -2.5, -10.3, -9, TOP, 13], ['z', -3.3, -2.5, -7.2, -5.8, TOP, 12.2],
];
for (const [ax, c0, c1, a, b, y0, y1, ...holes] of WALLS) { const put = (u, v, p, q) => { if (v - u > .01 && q - p > .01) ax === 'x' ? solid(c0, p, u, c1, q, v) : solid(u, p, c0, v, q, c1); }; let p = a; for (const [u, v, h0, h1] of holes) { put(p, u, y0, y1); put(u, v, y0, h0); put(u, v, h1, y1); p = v; } put(p, b, y0, y1); }
// forjados con sus huecos: escaleras A, B, C y D y el boquete
export const HOLES = { A: [-5.2, -.2, -13.2, -11.6], B: [5.8, 10.4, -2.4, -.9], C: [-8.2, -4.2, 5.7, 7.2], D: [6.6, 10.68, -13.2, -11.7], sky: [.4, 3.4, -5.2, -2.3] };
for (const [a, b, c, d] of carve(...IN, [HOLES.A, HOLES.B])) solid(a, 4.4, c, b, H, d); for (const [a, b, c, d] of carve(...IN, [HOLES.C, HOLES.D, HOLES.sky])) solid(a, 10.16, c, b, TOP, d);
solid(-12.2, H, -13.2, -5.4, UP, 7.2); for (let i = 0; i < 3; i++) for (const [a, b] of [[-6.2, -1], [3, 5]]) add('s', -5.4 + i * .4, H, a, -5 + i * .4, UP - .24 * (i + 1), b); // estrado y sus peldaños

// ---------- escaleras ----------
const RISE = .24, RUN = .32, stairs = (n, x, z, y, dx, dz, w, lo, k = 's') => { for (let i = 1; i <= n; i++) { const t = (i - 1) * RUN, a = dx ? x + (dx > 0 ? t : -t - RUN) : x, c = dz ? z + (dz > 0 ? t : -t - RUN) : z; add(k, a, lo ?? y + i * RISE - .1, c, a + (dx ? RUN : w), y + i * RISE, c + (dz ? RUN : w)); } };
stairs(20, -6.6, -13.2, 0, 1, 0, 1.6, 0); stairs(20, 4, -2.4, 0, 1, 0, 1.5, 0); stairs(20, -10.6, 5.7, UP, 1, 0, 1.5, UP); stairs(24, 3, -13.2, H, 1, 0, 1.5, H); stairs(11, -12.2, -4.3, TOP, 0, -1, 1.3, TOP);
solid(-12.2, TOP, -13.2, -10.8, HIGH, -7.82); solid(-10.8, TOP, -13.2, -7.2, HIGH, -11.7); // repisa de la ruina
for (let i = 0; i < 5; i++) solid(-6.6 + i * 1.28, 0, -11.6, -5.32 + i * 1.28, .96 * (i + 1) + .75, -11.25); // parapeto de la escalera de la lava
solid(5.6, H, -2.6, 10.4, 5.7, -2.4); solid(5.6, H, -2.4, 5.8, 5.7, -.9); solid(5.6, H, -.9, 10.4, 5.7, -.7); solid(-5.4, H, 5.45, -4.2, UP + .5, 5.7); // antepechos del salón
for (const [a, b] of [[-11.5, -6.2], [-1, 3]]) solid(-5.7, UP, a, -5.4, UP + .75, b); solid(6.4, TOP, -11.7, 10.68, TOP + .8, -11.5); solid(6.4, TOP, -13.2, 6.6, TOP + .8, -11.7); solid(-8.4, TOP, 5.5, -4.2, TOP + .8, 5.7); solid(-8.4, TOP, 5.7, -8.2, TOP + .8, 7.2);

// ---------- pilares, vigas y sillares que sobresalen ----------
export const PILLARS = [[-6.3, -9.4, -5.4, -8.6, UP, 10.16], [-6.3, 1.4, -5.4, 2.3, UP, 10.16], [-1, -9.4, -.1, -8.6, H, 10.16], [-1, 1.4, -.1, 2.3, H, 10.16], [3.6, 1.4, 4.5, 2.3, H, 10.16], [8.4, 1.4, 9.3, 2.3, H, 10.16], [7.2, -8.6, 8, -7.8, 0, 4.4], [-1.9, -5.6, -1, -4.7, 0, 4.4]]; for (const [x0, z0, x1, z1, y0, y1] of PILLARS) solid(x0, y0, z0, x1, y1, z1);
export const SPANS = [['z', -9.3, -8.7, -5.4, -1], ['z', -9.3, -8.7, -.1, 3], ['z', 1.55, 2.15, -5.4, -1], ['z', 1.55, 2.15, -.1, 3.6], ['z', 1.55, 2.15, 4.5, 8.4], ['z', 1.55, 2.15, 9.3, 12.2]]; for (const [, c0, c1, a, b] of SPANS) solid(a, 8.5, c0, b, 10.16, c1); // arcos del salón: el dintel es recto
for (const z of [-7.4, -3.6, 0, 3.8]) solid(-5.6, 4, z - .3, 2.2, 4.4, z + .3); for (const x of [5.5, 9.4]) solid(x - .3, 4, -13.2, x + .3, 4.4, -3); for (const z of [2, 5.2]) solid(3, 4, z - .3, 12.2, 4.4, z + .3); for (const x of [-9.2, -3.2, 6.6]) solid(x - .25, 9.7, -8.7, x + .25, 10.16, 1.55);
export const BLOCKS = [[-5.6, 2.5, -9.1, -5.15, 3.2, -8.2], [-5.6, 3.3, -3.9, -5.05, 4, -3.1], [-5.6, 2.35, -1.4, -5.1, 3, -.6], [-5.6, 3.05, -.9, -5.25, 3.7, .2], [-5.6, 2.6, 5, -5.1, 3.3, 5.9], [1.75, 2.4, -4.6, 2.2, 3.2, -3.7], [1.65, 3.2, -4, 2.2, 3.9, -2.9], [1.8, 2.3, -.6, 2.2, 2.9, .5], [1.7, 3, 0, 2.2, 3.8, 1], [1.75, 2.6, 6.2, 2.2, 3.4, 7], [-12.2, 2.5, -8, -11.75, 3.3, -7], [-12.2, 3.1, -.9, -11.7, 3.9, .3], [-8.6, 2.6, 6.7, -7.6, 3.4, 7.2], [3, 2.4, -11.6, 3.45, 3.1, -10.5], [11.75, 2.7, -11.8, 12.2, 3.5, -10.7], [11.8, 2.6, 4.2, 12.2, 3.3, 5.2]]; for (const b of BLOCKS) add('q', ...b);

// ---------- almenas de la azotea, balcón, contrafuertes y andamio ----------
export const MERLONS = []; for (const [ax, c0, c1, a, b] of [['z', 7.5, 8, -13, 12.1], ['x', 12.5, 13, -13.1, 7], ['z', -14, -13.5, -5, 12.2], ['x', -13, -12.5, -2.5, 4.4], ['x', -13, -12.5, 6.3, 7.5]]) { const n = Math.max(1, Math.round((b - a) / 2.15)), w = (b - a) / n; for (let i = 0; i < n; i++) { const u = a + i * w, m = u + Math.min(w, 1.25), put = (p, q, h) => { if (q - p > .05) solid(...(ax === 'x' ? [c0, TOP, p, c1, TOP + h, q] : [p, TOP, c0, q, TOP + h, c1])); }; put(u, m, 1.3); put(m, u + w, .32); } }
solid(13, 4.4, .9, 14.95, H, 4.5); for (const [a, b, c, d, h] of [[14.67, .9, 14.95, 2, 1], [14.67, 3.4, 14.95, 4.5, 1], [14.67, 2, 14.95, 3.4, .3], [13, .9, 14.67, 1.18, .3], [13, 4.22, 14.67, 4.5, .3]]) solid(a, H, b, c, H + h, d);
solid(8.5, 0, 8, 9.3, 5.1, 9.5); solid(11.6, 0, 8, 12.3, 5.1, 9.5); solid(-5.4, 0, 8, -4.7, 3.6, 8.9); solid(.4, 0, 8, 1.1, 3.6, 8.9); // contrafuertes: entre los dos primeros se trepa a saltos hasta la ventana
add('w', -15.4, 5.62, -4.9, -13, UP, -2.08); add('w', -15.4, TOP - .14, 4.32, -13, TOP, 6.3); stairs(24, -15.4, 5.6, 0, 0, -1, 1.15, undefined, 'w'); stairs(20, -14.15, -2.08, UP, 0, 1, 1.05, undefined, 'w');
export const POLES = [[-15.47, -4.85, 8.1], [-15.47, -2.1, 8.1], [-15.47, 1.2, 7.6], [-15.47, 4.35, 12.2], [-15.47, 6.2, 12.2], [-13.1, 6.2, 12.2], [-14.2, 1.2, 10], [-13.1, -4.8, 8.1]]; for (const [x, z, h] of POLES) add('', x - .07, 0, z - .07, x + .07, h, z + .07);

// ---------- patio ----------
for (const b of [[-3.2, 0, 17, -2.2, 3.5, 18], [1.2, 0, 17, 2.2, 4.6, 18], [-3.2, 3.5, 17, -.6, 4.2, 18], [-10.6, 0, 16, -6.2, 1.15, 16.6], [-10.6, 1.15, 16, -9, 2, 16.6], [5.4, 0, 16.2, 9.8, 1.15, 16.8], [8.2, 1.15, 16.2, 9.8, 1.9, 16.8], [11.6, 0, 13.3, 12.2, 2.3, 15.6], [11.6, 0, 12.2, 12.2, 1.1, 13.3]]) solid(...b);
for (const b of [[-2.3, -.7, 18, 1.3, .08, 21.2], [-2.3, -.7, 21.2, -.7, .08, 22.3], [-.7, -.7, 21.2, .4, .08, 21.7]]) add('b', ...b); add('b', -2.3, .08, 18, -2, .95, 20.2); add('b', 1, .08, 18, 1.3, .95, 19.4); // lo que queda del puente de entrada
export const WELL = [-8, 12.4, 1.05]; rows('.', ngon(...WELL, 10), 0, .85, .35);
export const TREE = [13.8, 14.3, 6.4]; add('', 13.6, 0, 14.1, 14, 3.4, 14.5);
export const CRATES = [[4.6, 0, 12.6, .9], [5.3, 0, 13.4, .7], [-11.4, 0, 13.4, .8], [3.9, 0, -12.5, .9], [4.8, 0, -12.6, .7], [3.85, .9, -12.5, .6], [11.5, 0, 6.5, .9], [11.6, 0, 5.6, .7], [-11.5, 0, 6.5, .9], [-10.6, 0, 6.6, .7], [-11.5, .9, 6.5, .6], [11.4, TOP, -7.4, .8], [-6.4, TOP, -12.5, .8], [-7.2, 0, 14.4, .7]]; for (const [x, y, z, s] of CRATES) add('.', x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2);
export const CART = [6.9, 13.9]; add('.', 6.1, .45, 13.3, 7.7, 1.05, 14.6); add('', 6.2, 0, 13.7, 7.6, .45, 14.2);
export const TOMBS = [[9.5, -10.6, 1.1, 2.3], [9.5, -6.4, 1.1, 2.3], [5, -6.2, 1.1, 2.1]]; for (const [x, z, w, d] of TOMBS) add('t', x - w / 2, 0, z - d / 2, x + w / 2, .85, z + d / 2);
// estanterías: [x0, x1, z0, z1, suelo, alto, hacia dónde miran]
export const SHELVES = [[4.7, 6.4, 6.7, 7.2, H, 3.3, 'n'], [6.8, 8.6, 6.7, 7.2, H, 3.3, 'n'], [-.7, 1.9, 6.7, 7.2, H, 3.3, 'n'], [11.7, 12.2, -5.6, -3.9, H, 3.3, 'w'], [11.7, 12.2, 4.2, 6.6, H, 3.3, 'w'], [-12.2, -11.7, -12.6, -10.7, UP, 3.1, 'e'], [-12.2, -11.7, -7.4, -5.2, UP, 3.1, 'e'], [-12.2, -11.7, -1.9, .5, UP, 3.1, 'e'], [-8.8, -6, -13.2, -12.7, UP, 3.1, 's'], [9, 11.2, -9.8, -9.3, H, 3.3, 'n'], [9, 11.4, -8.7, -8.2, H, 3.3, 's']]; for (const [x0, x1, z0, z1, y, h] of SHELVES) add('.', x0, y, z0, x1, y + h, z1);
// antorchas de pared [x, y, z, normal x, normal z] y pedestales con fuego [x, y, z]
export const TORCHES = [
  [-4.05, 2.5, 8, 0, 1], [-.55, 2.5, 8, 0, 1], [5.5, 2.3, 8, 0, 1], [-13, 2.3, 1.5, -1, 0], [5.4, 2.3, -14, 0, -1], [13, 2.2, .4, 1, 0], [13, 7, 1.5, 1, 0],
  [-7.6, 2.4, -13.2, 0, 1], [-5.6, 2.2, 0.4, 1, 0], [-6.6, 2.2, 5.2, -1, 0], [1.2, 2.3, 7.2, 0, -1], [12.2, 2.3, -9.8, -1, 0], [3, 2.3, -9.3, 1, 0], [3, 2.3, 1.9, 1, 0], [9.4, 2.3, 7.2, 0, -1], [12.2, 2.4, 3.3, -1, 0],
  [-.55, 7.2, -8.6, 0, 1], [4.05, 7.2, 1.4, 0, -1], [12.2, 7.4, -2.6, -1, 0], [2.4, 7.2, -13.2, 0, 1], [8.4, 7.2, -13.2, 0, 1], [12.2, 7.2, -11.3, -1, 0], [-10.9, 8.2, -13.2, 0, 1], [8.85, 7.2, 2.3, 0, 1], [-.55, 7.2, 2.3, 0, 1],
  [-5, 12.4, -8.4, 1, 0], [-10.6, 12.6, -11.7, 0, 1], [6, 3.1, -3, 0, -1],
];
export const FIRES = [[-3.7, H, -6.7], [-3.7, H, -.5], [-6.3, UP, -6.8], [-6.3, UP, -.4], [10.6, H, -7], [5, 0, 8.5], [-6, 0, 8.5], [3.8, TOP, 3.6], [.3, 0, 16.4]]; for (const [x, y, z] of FIRES) add('d', x - .22, y, z - .22, x + .22, y + 1.05, z + .22);

// ---------- límites, muy lejos del borde: solo para que nadie vuele hasta el infinito ----------
{ const [x0, x1, z0, z1] = INFO.lim; add('', x0 - 2, -45, z0 - 2, x0, 45, z1 + 2, 1); add('', x1, -45, z0 - 2, x1 + 2, 45, z1 + 2, 1); add('', x0 - 2, -45, z0 - 2, x1 + 2, 45, z0, 1); add('', x0 - 2, -45, z1, x1 + 2, 45, z1 + 2, 1); }

// ---------- partida ----------
export const SPAWNS = [[-3.4, 0, 14.6, .2], [8.6, 0, 15, .5], [-11.8, 0, 11.6, -.9], [12.6, 0, 11.6, .9], [2.6, 0, 10.6, .3], [-10.7, 0, 3.4, -1.2], [-2.4, 0, 5.6, 0], [-7.8, 0, -12, -2.4], [11.2, 0, -12, 2.4], [4.2, 0, -4.2, -.6], [8, 0, 4, 1.2], [-14.3, 0, .1, 1.2], [9.4, 0, -15.2, 1.2], [10.8, H, 5.4, 1], [1.4, H, 4.4, 0], [4.2, H, -7.4, 2.2], [11.2, H, -10.7, 1.6], [-10.6, UP, 3.4, -.8], [-8.4, UP, -10.8, -2.6], [9.6, TOP, 5.2, .9], [1.2, TOP, -10.6, 3.6], [-2.6, TOP, 3.4, 0], [-8, TOP, -7.4, -1.2]];
export const ITEMS = [['med', -10.8, 0, 4.9], ['med', 11.2, 0, -8.6], ['med', 13.6, 0, 12.6], ['med', 10.6, H, 3.6], ['med', -10.9, UP, -9], ['med', 10.6, TOP, -4.4], ['med', -11.6, HIGH, -12.4], ['ammo', -13.2, 0, 14.6], ['ammo', 3.4, 0, 15.6], ['ammo', -3.6, 0, -3.4], ['ammo', 6.6, 0, -4.4], ['ammo', 10.6, 0, 3.4], ['ammo', 2, H, -7.2], ['ammo', 6.4, H, 4.6], ['ammo', -7.4, UP, 3.6], ['ammo', -10.6, TOP, 1.4], ['ammo', 6.4, TOP, -8.4]];
export const RACKS = [[-11.55, HIGH, -10.4], [11.2, TOP, 1.4], [-9.6, UP, -3.6], [4.6, 0, 4.4], [7.6, H, -5.2], [-4, 0, 10.6], [7, 0, -9.8], [1.4, H, -10.6], [-7.7, 0, -6.2], [5.6, TOP, -1.6], [6.4, H, -10.4], [0, 0, -7.6], [-9.4, TOP, -9.4]];
export const BARRELS = [[-9.2, 0, 15.2], [9.9, 0, 13.4], [-3.4, 0, .6], [11.4, 0, -4.2], [4, 0, 6.4], [2.9, H, 3.4], [-6.6, UP, -11.6], [3.4, TOP, 6.6], [-3.2, TOP, -12.4], [14, 0, -11]];
export const POWER_SPOTS = [[-1.4, 0, 1.8], [-4.4, 0, 13], [7.6, 0, -4], [2, H, -.6], [-8.2, UP, .6], [1.6, TOP, 1], [-8.8, TOP, -5.6]];

// ---------- caminos de los bots: rejilla por zonas [y, x0, x1, z0, z1, paso] lejos de los bordes y puntos a mano en puertas y escaleras ----------
const free = (x, y, z, r) => !BOXES.some(b => x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && y + 1.74 > b[1] && y + .02 < b[4]), level = (x, y, z) => [[-.35, -.35], [.35, -.35], [-.35, .35], [.35, .35]].every(([a, b]) => BOXES.some(q => Math.abs(q[4] - y) < .02 && x + a > q[0] && x + a < q[3] && z + b > q[2] && z + b < q[5]));
export const firm = (x, y, z, r = .9) => { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, u = x + Math.sin(a) * r, v = z + Math.cos(a) * r; if (!BOXES.some(b => !b[6] && b[4] > y - 1.35 && b[1] < y + 1 && u > b[0] && u < b[3] && v > b[2] && v < b[5]) || INFO.lava.some(b => u > b[0] && u < b[3] && v > b[2] && v < b[5] && y < 1)) return false; } return true; }; // ¿hay suelo, y no lava, todo alrededor?
export const NODES = [];
for (const [y, x0, x1, z0, z1, d, e = d] of [[0, -14.6, 14.4, 9.4, 17, 2.1, 2.3], [0, -4.8, 1.5, -8.8, 6.4, 2.1, 2.1], [0, -11.4, -7.7, 1.9, 6.4, 1.9, 2.2], [0, 3.8, 11.4, -12.4, -3.8, 2], [0, 3.8, 11.4, 0, 6.4, 2.1], [H, -3.4, 11.4, -8, .8, 2.2], [H, -3.6, 11.3, 2.9, 6.2, 2.4], [H, .4, 2.4, -12.4, -10, 2], [H, 4, 11.4, -10.9, -10.1, 2.2], [UP, -11.2, -6.3, -11.8, 4.8, 2.1], [TOP, -3.9, 11.6, -12.4, 4.6, 2.4], [TOP, -3.6, 11.6, 6.6, 6.8, 2.4], [TOP, -11.6, -4.2, -1.6, 4.7, 2.3], [TOP, -10, -6.6, -10.6, -4.2, 2.1]]) {
  const nx = Math.max(1, Math.round((x1 - x0) / d)), nz = Math.max(1, Math.round((z1 - z0) / e)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; if (free(x, y, z, .42) && level(x, y, z) && firm(x, y, z)) NODES.push([x, y, z]); } }
for (const [a, b] of PATHS) { const u = a + (a ? 1.3 : 1.2), v = b - (b === LONG ? 1.2 : 1.3), n = Math.round((v - u) / 2.2); for (let i = 0; i <= n; i++) { const p = along(u + (v - u) * i / n); NODES.push([p.x, WAY, p.z]); } }
const flight = (n, x, z, y, dx, dz) => { for (const i of n > 20 ? [6, 12, 19] : [Math.round(n / 3), Math.round(n * 2 / 3)]) NODES.push([x + dx * (i - .5) * RUN, y + (i + 1) * RISE, z + dz * (i - .5) * RUN]); };
flight(20, -6.6, -12.4, 0, 1, 0); NODES.push([-7.3, 0, -12.4], [.4, H, -12.4]); flight(20, 4, -1.65, 0, 1, 0); NODES.push([3.5, 0, -1.5], [11.2, H, -1.65]); flight(20, -10.6, 6.45, UP, 1, 0); NODES.push([-11.3, UP, 6.3], [-3.5, TOP, 6.5]); flight(24, 3, -12.45, H, 1, 0); NODES.push([2.4, H, -12.4], [11.3, TOP, -12.4]);
flight(24, -14.83, 5.6, 0, 0, -1); NODES.push([-14.9, 0, 6.5], [-14.8, UP, -2.7], [-13.65, UP, -2.7], [-13.7, UP, -3.7], [-11.4, UP, -3.6]); flight(20, -13.62, -2.08, UP, 0, 1); NODES.push([-13.62, TOP, 4.75], [-11.6, TOP, 5.2]);
NODES.push([-7.8, 0, -10.2], [-7.8, 0, -8], [-7.8, 0, -5.9], [-7.8, 0, -3.8], [-7.8, 0, -1.6], [-7.8, 0, .4], [-9.9, 0, .1], [-6.1, 0, -6.15], [-6.1, 0, 2.5], [-11.6, 0, .1], [-13.8, 0, .1], [-15, 0, -1.6]);
NODES.push([-2.3, 0, 6.2], [-2.3, 0, 7.6], [-2.3, 0, 9.4], [6.9, 0, 6.4], [6.9, 0, 9.2], [2.6, 0, -6.7], [2.6, 0, 4.45], [11.35, 0, -2.7], [11.35, 0, -4], [11.3, 0, -.6], [11.4, 0, 1.7], [13.9, WAY, 1.7], [6.7, 0, -12.3], [6.7, 0, -15]);
NODES.push([11.4, H, 2.7], [13.8, H, 2.7], [7, H, -7.7], [7, H, -9], [7, H, -10.3], [-3.7, H, -3.6], [-4.4, UP - .48, -3.6], [-6.4, UP, -3.6], [-3.7, H, 4], [-6.4, UP, 4], [-5.4, TOP, -10.3], [-3.9, TOP, -10.3], [-7.1, TOP, -10.3], [-5.4, TOP, -4.85], [-3.9, TOP, -4.85], [-7.1, TOP, -4.85], [-8.1, TOP, -4.3], [-8.1, TOP, -1.7], [-11.5, TOP, -3.75], [-11.5, TOP + 1.44, -5.74], [-11.5, HIGH, -8.4], [-11.5, HIGH, -10.4], [-11.5, HIGH, -12.4], [-9.4, HIGH, -12.45], [-9.9, TOP, -4.1]);
