// Portales: dos bocas ovaladas, una azul y una roja, que se abren cuando están puestas las dos. Todo lo que entra por una sale por la otra:
// personas, balas, cohetes, dinamita… Las cuentas son las mismas en el servidor y en el navegador.
import { BOXES } from './map.js'; import { MOVE } from './config.js'; import { near, blocked, rayWorld } from './physics.js';

export const PORTAL = { rx: .66, ry: 1.06, range: 90, pairs: 4, legs: 6, wait: .15, out: [2.4, 5.8, 1], top: 26 }; // rx, ry: medio ancho y medio alto de la boca · pairs: parejas que puede haber a la vez · legs: saltos que da una bala · out: velocidad mínima al salir de una pared, del suelo y del techo
const { rx: RX, ry: RY } = PORTAL, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Una boca: {id: de quién es, k: 0 azul o 1 roja, p: centro, a: eje de la pared, s: hacia dónde mira, u: su arriba}. frame le añade la normal n y la derecha r.
export function frame(g) { if (!g.n) { g.n = [0, 0, 0]; g.n[g.a] = g.s; g.r = cross(g.u, g.n); } return g; }
// Las que tienen pareja, ya enlazadas (to). Las demás están puestas pero cerradas.
export function link(list) { const out = []; for (const g of list) { frame(g); g.to = list.find(q => q.id === g.id && q.k !== g.k) || null; if (g.to) out.push(g); } return out; }
// Lo que entra por A sale por B: media vuelta alrededor de su arriba.
export function turn(A, v) { const B = A.to, x = -dot(v, A.r), y = dot(v, A.u), z = -dot(v, A.n); return [0, 1, 2].map(i => B.r[i] * x + B.u[i] * y + B.n[i] * z); }
export const carry = (A, p) => { const q = turn(A, sub(p, A.p)); return q.map((v, i) => v + A.to.p[i]); };
export const inside = (g, p, m = 1) => { const q = sub(p, g.p), x = dot(q, g.r) / RX, y = dot(q, g.u) / RY; return x * x + y * y <= m; };

// Hacia dónde queda mirando quien cruza con esa vista.
export function look(A, yaw, pitch) {
  const c = Math.cos(pitch), f = turn(A, [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]), p = Math.asin(Math.max(-1, Math.min(1, f[1]))); let h = f;
  if (Math.abs(f[1]) > .92) { const s = Math.sin(pitch), up = turn(A, [Math.sin(yaw) * s, c, Math.cos(yaw) * s]); h = f[1] > 0 ? up.map(v => -v) : up; }
  return { yaw: Math.hypot(h[0], h[2]) > 1e-3 ? Math.atan2(-h[0], -h[2]) : yaw, pitch: Math.max(-1.5, Math.min(1.5, p)) };
}

// Primera boca abierta que cruza un rayo antes de max: {t, A, o, d} con el rayo que sale por la otra.
export function nextGate(o, d, max, gates) {
  let best = null; if (gates) for (const A of gates) {
    const k = d[A.a] * A.s; if (k >= -1e-6) continue; const t = (A.p[A.a] - o[A.a]) / d[A.a]; if (t < 0 || t > (best ? best.t : max + .01)) continue;
    const q = o.map((v, i) => v + d[i] * t); if (inside(A, q)) best = { t, A, q };
  }
  if (!best) return null; const { A, t, q } = best, e = carry(A, q); return { t, A, o: e.map((v, i) => v + A.to.n[i] * .004), d: turn(A, d) };
}
// Tramos de una bala: de boca en boca hasta donde choca. Cada uno: {o, d, t0: lo recorrido antes, len, hit: pared, gate: por dónde sigue}.
export function legs(o, d, max, gates, extra) {
  const out = []; let t0 = 0; for (let i = 0; i < PORTAL.legs; i++) {
    const hit = rayWorld(o, d, max - t0, extra), len = hit ? hit.t : max - t0, g = gates && gates.length && i < PORTAL.legs - 1 ? nextGate(o, d, len, gates) : null;
    if (!g) { out.push({ o, d, t0, len, hit }); break; } out.push({ o, d, t0, len: g.t, hit: null, gate: g.A }); t0 += g.t; ({ o, d } = g); if (max - t0 < .01) break;
  } return out;
}

// Un cuerpo {p: pies, v} de alto H que choca contra una pared del eje a yendo hacia dir con la velocidad v: si hay una boca, la cruza.
export function hop(b, a, dir, H, v) {
  if (b.gateT > 0) return false; const hw = MOVE.hw, c = [b.p[0], b.p[1] + H / 2, b.p[2]], face = c[a] + dir * (a === 1 ? H / 2 : hw);
  for (const A of b.gates) {
    if (A.a !== a || A.s !== -dir || Math.abs(face - A.p[a]) > .05) continue; const q = sub(c, A.p); if (Math.abs(dot(q, A.r)) > .5 || Math.abs(dot(q, A.u)) > (a === 1 ? .85 : .72)) continue;
    const B = A.to, e = carry(A, c), l = sub(e, B.p), flat = B.a !== 1, mx = RX - hw, my = RY - (flat ? H / 2 : hw), x = Math.max(-mx, Math.min(mx, dot(l, B.r))), y = Math.max(-my, Math.min(my, dot(l, B.u))), z = (flat ? hw : H / 2) + .01;
    const to = [0, 1, 2].map(i => B.p[i] + B.r[i] * x + B.u[i] * y + B.n[i] * z); to[1] -= H / 2; if (blocked(...to, hw, H)) continue;
    const w = turn(A, v), out = PORTAL.out[flat ? 0 : B.s > 0 ? 1 : 2], n = dot(w, B.n); if (n < out) for (let i = 0; i < 3; i++) w[i] += B.n[i] * (out - n); const m = Math.hypot(...w), k = m > PORTAL.top ? PORTAL.top / m : 1;
    for (let i = 0; i < 3; i++) { b.p[i] = to[i]; b.v[i] = w[i] * k; } b.ground = false; b.gateT = PORTAL.wait; b.tp = A; return true;
  } return false;
}
// Lo mismo para algo pequeño que rebota (dinamita, granadas): basta con que toque la boca.
export function slip(b, a, dir, r) {
  for (const A of b.gates) {
    if (A.a !== a || A.s !== -dir || Math.abs(b.p[a] + dir * r - A.p[a]) > .3 || !inside(A, b.p)) continue; const e = carry(A, b.p), B = A.to, z = dot(sub(e, B.p), B.n), v = turn(A, b.v);
    for (let i = 0; i < 3; i++) { b.p[i] = e[i] + B.n[i] * (r + .03 - z); b.v[i] = v[i]; } const n = dot(b.v, B.n); if (n < 1.5) for (let i = 0; i < 3; i++) b.v[i] += B.n[i] * (1.5 - n); b.tp = A; return true;
  } return false;
}

// Dónde se abriría una boca disparando desde o hacia d. Tiene que caber entera en una pared lisa, con sitio delante para salir; si no, se corre un poco hasta que quepa. null: ahí no cabe.
const wall = (x, y, z) => { for (const b of near(x, z)) if (!b[6] && x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) return true; return false; };
const clash = (lo, hi) => { for (const b of BOXES) if (hi[0] > b[0] && lo[0] < b[3] && hi[1] > b[1] && lo[1] < b[4] && hi[2] > b[2] && lo[2] < b[5]) return b; return null; };
const SIDE = [0, .2, -.2, .4, -.4, .6, -.6, .8, -.8], LIFT = [0, .2, -.2, .4, -.4, .6, -.6, .8, -.8, 1, -1, 1.2], TRY = SIDE.flatMap(x => LIFT.map(y => [x, y])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
function fits(g, list) {
  const lo = [0, 0, 0], hi = [0, 0, 0], deep = g.a === 1 ? 1.85 : .72;
  for (let i = 0; i < 3; i++) { const w = Math.abs(g.r[i]) * RX + Math.abs(g.u[i]) * RY, n = g.n[i]; lo[i] = g.p[i] - w + (n > 0 ? .01 : n < 0 ? -deep : .02); hi[i] = g.p[i] + w + (n > 0 ? deep : n < 0 ? -.01 : -.02); }
  if (clash(lo, hi)) return false;
  for (let x = -1; x <= 1; x += .5) for (let y = -1; y <= 1; y += .25) { const q = [0, 1, 2].map(i => g.p[i] + g.r[i] * x * RX * .97 + g.u[i] * y * RY * .97 - g.n[i] * .03); if (!wall(...q)) return false; }
  for (const q of list) if (!(q.id === g.id && q.k === g.k) && q.a === g.a && q.s === g.s && Math.abs(q.p[q.a] - g.p[g.a]) < .1) { let apart = false; for (let i = 0; i < 3; i++) if (i !== g.a && Math.abs(q.p[i] - g.p[i]) >= Math.abs(g.r[i]) * RX + Math.abs(g.u[i]) * RY + Math.abs(q.r[i]) * RX + Math.abs(q.u[i]) * RY) apart = true; if (!apart) return false; }
  return true;
}
export function place(o, d, list = [], extra = null, who = {}) {
  const h = rayWorld(o, d, PORTAL.range, extra); if (!h || h.dyn) return null; const at = o.map((v, i) => v + d[i] * h.t), f = Math.abs(d[0]) > Math.abs(d[2]) ? [Math.sign(d[0]), 0, 0] : [0, 0, Math.sign(d[2]) || 1]; for (const q of list) frame(q);
  const g = frame({ ...who, p: at, a: h.a, s: h.s, u: h.a === 1 ? f.map(v => v * h.s || 0) : [0, 1, 0] }), base = [at];
  if (h.a !== 1) { const e = at.map((v, i) => v + g.n[i] * .1), q = rayWorld(e, [0, -1, 0], RY + .6); if (q) { const y = e[1] - q.t + RY + .005; if (y > at[1] - .6) base.unshift([at[0], y, at[2]]); } } // cerca del suelo, apoyada en él para entrar andando
  for (const c of base) for (const [x, y] of TRY) { g.p = c.map((v, i) => v + g.r[i] * x + g.u[i] * y); if (fits(g, list)) { g.p = g.p.map(v => Math.round(v * 1e4) / 1e4); g.p[g.a] = at[g.a]; return g; } }
  return null;
}
export const wire = g => ({ id: g.id, k: g.k, p: g.p, a: g.a, s: g.s, u: g.u }); // lo que viaja por la red
