// Movimiento con colisiones y trazado de rayos. Lo usan el jugador, los bots y la validación del servidor.
import { BOXES } from './map.js'; import { MOVE, DYNAMITE, aimDir } from './config.js'; import { hop, slip } from './portals.js';
const { hw, h, step } = MOVE;

// Las cajas de cada mapa, repartidas en cuadros de 4 m con medio metro de margen: para chocar solo hay que mirar las del cuadro de uno, en el mismo orden.
const CELL = 4, grids = new WeakMap();
export function near(x, z) {
  let g = grids.get(BOXES); if (!g) grids.set(BOXES, g = new Map()); const i = Math.floor(x / CELL), j = Math.floor(z / CELL), id = (i + 500) * 1000 + j; let l = g.get(id);
  if (!l) g.set(id, l = BOXES.filter(b => (i + 1) * CELL + .5 > b[0] && i * CELL - .5 < b[3] && (j + 1) * CELL + .5 > b[2] && j * CELL - .5 < b[5])); return l;
}
export function blocked(x, y, z, r = hw, height = h) {
  for (const b of r <= .5 ? near(x, z) : BOXES) if (x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && y + height > b[1] && y < b[4]) return b;
  return null;
}
// Mueve un cuerpo {p, v, ground, h} sorteando escalones; h: su altura, si no está de pie. Con gates (shared/portals.js), al chocar con una boca abierta sale por la otra y lo dice en tp. Devuelve la velocidad de impacto al aterrizar.
export function moveBody(b, dt, g = MOVE.gravity) {
  let landed = 0; const H = b.h || h, n = Math.max(1, Math.ceil(dt / .0167)), t = dt / n; if (b.gateT > 0) b.gateT -= dt;
  for (let i = 0; i < n; i++) {
    b.v[1] -= g * t;
    for (const a of [0, 2]) {
      const d = b.v[a] * t; if (!d) continue; const p = [b.p[0], b.p[1], b.p[2]]; p[a] += d; const hit = blocked(...p, hw, H);
      if (!hit) { b.p[a] = p[a]; continue; }
      const top = hit[4] - b.p[1]; // si es un escalón bajo, sube
      if (top > 0 && top <= step && b.v[1] < 3.2 && !blocked(p[0], hit[4] + .001, p[2], hw, H)) { b.p[a] = p[a]; b.p[1] = hit[4] + .001; if (b.v[1] < 0) b.v[1] = 0; b.ground = true; continue; }
      b.p[a] = d > 0 ? hit[a] - hw - .0005 : hit[a + 3] + hw + .0005; if (blocked(...b.p, hw, H)) b.p[a] = p[a] - d; if (b.gates && b.gates.length && hop(b, a, Math.sign(d), H, b.v)) continue; b.v[a] = 0;
    }
    const y = b.p[1] + b.v[1] * t, hit = blocked(b.p[0], y, b.p[2], hw, H);
    if (!hit) { b.p[1] = y; b.ground = false; }
    else if (b.gates && b.gates.length && door(b, hit, H)) continue;
    else if (b.v[1] <= 0) { if (!b.ground) landed = Math.max(landed, -b.v[1]); let top = hit[4]; for (const q of BOXES) if (q[4] > top && q[4] <= b.p[1] + .01 && b.p[0] + hw > q[0] && b.p[0] - hw < q[3] && b.p[2] + hw > q[2] && b.p[2] - hw < q[5]) top = q[4]; b.p[1] = top + .0005; b.v[1] = 0; b.ground = true; }
    else { b.v[1] = 0; b.ground = false; }
  }
  return landed;
}
// En el suelo o en el techo: el cuerpo se arrima a la superficie y, si ahí hay una boca, la cruza.
function door(b, hit, H) { const y = b.p[1], down = b.v[1] <= 0; b.p[1] = down ? hit[4] + .0005 : hit[1] - H - .0005; if (Math.abs(b.p[1] - y) < .6 && hop(b, 1, down ? -1 : 1, H, b.v)) return true; b.p[1] = y; return false; }
// Aceleración a partir de la intención de movimiento (fx, fz en el mundo, módulo 0..1).
export function steer(b, wx, wz, speed, dt, accel = MOVE.accel) {
  if (b.ground) { const s = Math.hypot(b.v[0], b.v[2]), k = s > 0 ? Math.max(0, s - Math.max(s, 1.5) * MOVE.friction * dt) / s : 0; b.v[0] *= k; b.v[2] *= k; }
  const m = Math.hypot(wx, wz); if (m < .01) return; const dx = wx / m, dz = wz / m, want = speed * Math.min(1, m), cur = b.v[0] * dx + b.v[2] * dz, add = Math.min(want - cur, (b.ground ? accel : MOVE.airAccel) * dt);
  if (add > 0) { b.v[0] += dx * add; b.v[2] += dz * add; }
}
export function rayBox(o, d, b, max) {
  let t0 = 0, t1 = max, ax = -1;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < b[a] || o[a] > b[a + 3]) return null; continue; }
    let n = (b[a] - o[a]) / d[a], f = (b[a + 3] - o[a]) / d[a]; if (n > f) [n, f] = [f, n];
    if (n > t0) { t0 = n; ax = a; } if (f < t1) t1 = f; if (t0 > t1) return null;
  }
  return ax < 0 ? null : { t: t0, a: ax, s: d[ax] > 0 ? -1 : 1 };
}
// extra: una caja o una lista de cajas que se mueven o desaparecen (metro, bidones). El resultado lleva dyn y el índice i.
// Las cajas con un séptimo valor son límites invisibles: frenan a la gente y lo que se lanza (all), pero no las balas.
export function rayWorld(o, d, max, extra, all) {
  let best = null; for (const b of BOXES) { if (b[6] && !all) continue; const r = rayBox(o, d, b, best ? best.t : max); if (r) best = r; }
  if (extra) (typeof extra[0] === 'number' ? [extra] : extra).forEach((b, i) => { const r = b && rayBox(o, d, b, best ? best.t : max); if (r) { best = r; best.dyn = true; best.i = i; } });
  return best;
}
export const clear = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1e-6; return !rayWorld(a, d.map(v => v / l), l); };

// Trayectoria de la dinamita: pasos fijos de 1/60 s para que servidor y navegadores calculen lo mismo.
export const STEP = 1 / 60;
export function throwBody(p, yaw, pitch, v = [0, 0, 0], eye = MOVE.eye) { const d = aimDir(yaw, pitch), e = [p[0], p[1] + eye - .1, p[2]], q = e.map((x, i) => x + d[i] * .45); return { p: clear(e, q) && !blocked(q[0], q[1] - .1, q[2], .1, .2) ? q : e, v: d.map((x, i) => x * DYNAMITE.speed + v[i] * .6 + (i === 1 ? DYNAMITE.up : 0)), n: 0 }; }
export function stepToss(b, g = MOVE.gravity) { // b: {p, v, n}. Rebota y rueda hasta pararse.
  const r = .07; if (b.rest) { b.n++; return b; } b.n++; b.v[1] -= g * STEP;
  for (const a of [0, 1, 2]) { const q = [b.p[0], b.p[1], b.p[2]]; q[a] += b.v[a] * STEP; if (!blocked(q[0], q[1] - r, q[2], r, r * 2)) { b.p[a] = q[a]; continue; } if (b.gates && b.gates.length && slip(b, a, Math.sign(b.v[a]), r)) return b; const hard = Math.abs(b.v[a]); if (hard > 1.5) b.hit = Math.max(b.hit || 0, hard); b.v[a] *= -.42; if (a === 1) { b.v[0] *= .78; b.v[2] *= .78; if (hard < 1.2) { b.v[1] = 0; if (Math.hypot(b.v[0], b.v[2]) < .25) b.rest = true; } } }
  return b;
}
// Fuerza (0..1) con la que una explosión en c alcanza a alguien de pies en p y ojos a la altura eye, o 0 si hay una pared en medio.
export function blastAt(c, p, B, eye = 1.6) {
  const y = Math.max(p[1] + .15, Math.min(p[1] + eye, c[1])), d = Math.hypot(p[0] - c[0], y - c[1], p[2] - c[2]) - .25; if (d >= B.r) return 0; const o = [c[0], c[1] + .12, c[2]];
  if (![.9, eye, .3].some(h => clear(o, [p[0], p[1] + h, p[2]]))) return 0; return d <= B.full ? 1 : 1 - (d - B.full) / (B.r - B.full);
}
export function shove(c, p, k) { const dx = p[0] - c[0], dz = p[2] - c[2], l = Math.hypot(dx, dz) || 1; return [dx / l * k * .8, Math.max(2.4, k * .55), dz / l * k * .8]; }

// Rayo contra un jugador de pies en p y altura H. hs: tamaño de la cabeza. Devuelve {t, head}.
export function rayPlayer(o, d, p, H, max, hs = 1) {
  const hy = p[1] + H - .14 + (hs - 1) * .13, r = .15 * hs, ox = o[0] - p[0], oy = o[1] - hy, oz = o[2] - p[2], b = ox * d[0] + oy * d[1] + oz * d[2], c = ox * ox + oy * oy + oz * oz - r * r, q = b * b - c;
  let head = null; if (q > 0) { const t = -b - Math.sqrt(q); if (t > 0 && t < max) head = t; }
  const w = .27, body = rayBox(o, d, [p[0] - w, p[1], p[2] - w, p[0] + w, p[1] + H - .27, p[2] + w], max);
  if (head !== null && (!body || head < body.t)) return { t: head, head: true }; return body ? { t: body.t, head: false } : null;
}

// Cohetes y armas lanzadas: la posición sale de una fórmula, así que todos ven el mismo vuelo. g: gravedad (0 para el cohete).
export const flyAt = (s, t) => { const e = Math.max(0, t - s.t0); return [s.p[0] + s.v[0] * e, s.p[1] + s.v[1] * e - .5 * s.g * e * e, s.p[2] + s.v[2] * e]; };
export function launch(p, yaw, pitch, speed, up = 0, eye = MOVE.eye) { const d = aimDir(yaw, pitch), e = [p[0], p[1] + eye - .06, p[2]], q = e.map((x, i) => x + d[i] * .5); return { p: clear(e, q) ? q : e, v: d.map((x, i) => x * speed + (i === 1 ? up : 0)) }; }
// Suelo que hay debajo de un punto.
export function floorAt(p, max = 24) { const h = rayWorld([p[0], p[1] + .3, p[2]], [0, -1, 0], max); return [p[0], h ? p[1] + .3 - h.t : p[1], p[2]]; }
// Dónde queda una mina puesta desde el ojo o mirando hacia d: en la pared o el suelo que se señala, o en el suelo de delante.
export function mineSpot(o, d, range) {
  let h = rayWorld(o, d, range), from = o, dir = d; if (!h) { from = o.map((v, i) => v + d[i] * range * .8); dir = [0, -1, 0]; h = rayWorld(from, dir, 3); } if (!h) return null;
  const n = [0, 0, 0]; n[h.a] = h.s; return { p: from.map((v, i) => v + dir[i] * h.t + n[i] * .015), a: h.a, s: h.s };
}
// Dónde se agarra el gancho: at es el punto; to, hasta dónde lleva el pecho y con qué impulso acaba.
export function hookSpot(o, d, range) {
  const h = rayWorld(o, d, range); if (!h || h.t < 1.5) return null; const at = o.map((v, i) => v + d[i] * h.t), to = [...at, 0]; if (h.a === 1) to[1] += h.s > 0 ? 1.05 : -.8; else { to[h.a] += h.s * .36; to[3] = 1; } return { at, to };
}
// Velocidad que lleva a alguien de a hasta los pies de b en un solo vuelo.
export function reelIn(a, b, g = MOVE.gravity) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, T = Math.min(.8, .35 + l * .02), v = Math.min(26, Math.max(0, l - 1.3) / T); return [dx / l * v, Math.max(2.5, Math.min(9, g * T / 2 + (b[1] - a[1]) / T)), dz / l * v];
}
// Dónde queda un cepo: en el suelo que se señala o, si se apunta a otra cosa, en el de delante. Tiene que caber entero y no pisar otro (l). Devuelve null si no se puede.
export function trapSpot(o, d, range, l = []) {
  const h = rayWorld(o, d, range), k = h ? Math.max(0, h.t - (h.a === 1 ? 0 : .3)) : range * .8, a = o.map((v, i) => v + d[i] * k), y = h && h.a === 1 && h.s > 0 ? a[1] : ((a[1] += .02), rayWorld(a, [0, -1, 0], 3))?.t; if (y === undefined) return null; const p = [a[0], h && h.a === 1 && h.s > 0 ? y : a[1] - y, a[2]];
  if (l.some(x => Math.hypot(...x.p.map((v, i) => v - p[i])) < .5) || [[.2, 0], [-.2, 0], [0, .2], [0, -.2]].some(([x, z]) => { const q = rayWorld([p[0] + x, p[1] + .15, p[2] + z], [0, -1, 0], .3); return !q || Math.abs(q.t - .15) > .06; })) return null; p[1] += .004; return p;
}
export const trapBox = x => { const w = x.shut ? .13 : .2, h = x.shut ? .24 : .09; return [x.p[0] - w, x.p[1], x.p[2] - w, x.p[0] + w, x.p[1] + h, x.p[2] + w]; };
export const mineBox = m => { const r = [.13, .13, .13]; r[m.a] = .05; return [...m.p.map((v, i) => v - r[i]), ...m.p.map((v, i) => v + r[i])]; };
