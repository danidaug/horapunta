// Movimiento de las personas: correr, agacharse, deslizarse, correr por las paredes y saltar desde ellas.
// No sabe nada de teclas ni de cámara, así que se puede probar sin navegador. Los bots siguen usando steer y moveBody.
import { MOVE, SLIDE, WALL, HOOK } from './config.js'; import { near, blocked, moveBody, steer } from './physics.js';

export const fresh = () => ({ low: false, slide: 0, slideCd: 0, armed: true, wall: null, wallT: 0, rode: '', kicked: '', kicks: 0, touch: null, touchT: 9, soft: 0, air: 0, hop: false, buf: 0, leaps: 0, hang: 0 });
const key = w => w.a + ':' + w.n, flat = v => Math.hypot(v[0], v[2]);
function cap(v, top) { const s = flat(v); if (s > top) { v[0] *= top / s; v[2] *= top / s; } }

// Pared pegada al cuerpo en el eje a, con la normal n (1 o -1). Tiene que llegar del muslo al hombro; los límites invisibles no cuentan.
function wallOn([x, y, z], a, n) {
  const c = a ? z : x, o = a ? x : z, p = a ? 0 : 2, f0 = n > 0 ? c - MOVE.hw - WALL.reach : c + MOVE.hw - .01, f1 = f0 + WALL.reach + .01; let feet = false, chest = false;
  for (const b of near(x, z)) { if (b[6] || b[a + 3] < f0 || b[a] > f1 || o < b[p] || o > b[p + 3]) continue; if (b[1] <= y + .5 && b[4] >= y + .5) feet = true; if (b[1] <= y + 1.2 && b[4] >= y + 1.2) chest = true; }
  return feet && chest;
}
function touching(b, wall) { // la pared por la que ya se corre o, si no, la que va más a favor de la marcha
  if (wall && wallOn(b.p, wall.a, wall.n)) return wall; let best = null, v = -1;
  for (const a of [0, 2]) for (const n of [1, -1]) { const s = Math.abs(b.v[2 - a]); if (s > v && wallOn(b.p, a, n)) { best = { a, n }; v = s; } } return best;
}

// b: {p, v, ground}. i: {x, z: hacia dónde se quiere ir; speed; jump: tecla pulsada; tap: recién pulsada; low: agacharse; k, jumpK: multiplicadores; air: saltos de más en el aire; hook: [x, y, z, impulso] del gancho; jet: { push, up, speed, accel, top } si el jetpack está empujando}.
// Devuelve lo que ha pasado, para el sonido y la cámara: {land, jump, leap, kick, slide, ride, unhook}.
export function drive(b, i, dt, g = MOVE.gravity) {
  const s = b.m ||= fresh(), k = i.k || 1, jumpK = i.jumpK || 1, v = b.v, out = { land: 0 }, wish = Math.hypot(i.x, i.z);
  s.buf = i.tap ? WALL.buffer : Math.max(0, s.buf - dt); s.slideCd = Math.max(0, s.slideCd - dt); s.soft = Math.max(0, s.soft - dt); s.touchT += dt;
  if (b.ground) { s.air = 0; s.hop = false; s.wall = s.touch = null; s.rode = s.kicked = ''; s.kicks = s.leaps = 0; } else s.air += dt;

  // agacharse y deslizarse: solo se levanta si cabe de pie
  if (i.low) s.low = true; else { s.armed = true; s.slide = 0; if (s.low && !blocked(...b.p)) s.low = false; }
  if (!b.ground) { s.armed = true; s.slide = 0; }
  else if (i.low && s.armed) {
    s.armed = false; const h = flat(v); if (h > SLIDE.min * k) { s.slide = SLIDE.time; if (!s.slideCd) { const to = Math.max(h, Math.min(h + SLIDE.boost, SLIDE.top * k)); v[0] *= to / h; v[2] *= to / h; } s.slideCd = SLIDE.cd; out.slide = true; }
  }
  b.h = s.low ? MOVE.low : undefined;

  // gancho: tira del cuerpo; se suelta al llegar, al saltar o si algo lo frena
  if (i.hook) {
    const d = [i.hook[0] - b.p[0], i.hook[1] - b.p[1] - 1, i.hook[2] - b.p[2]], l = Math.hypot(...d) || 1e-6; s.hang = Math.hypot(...v) < 2.2 ? s.hang + dt : 0; s.wall = null; s.slide = 0; s.rode = s.kicked = ''; s.kicks = 0; b.ground = false; s.hop = true;
    if (!i.tap && l > HOOK.reach && s.hang < HOOK.stop) { const to = Math.min(HOOK.speed, 3 + l * 7), q = Math.min(1, dt * 9); for (let a = 0; a < 3; a++) v[a] += (d[a] / l * to - v[a]) * q; s.air = 0; out.land = moveBody(b, dt, 0); return out; }
    v[1] = i.tap ? Math.max(v[1], MOVE.jump * jumpK) : i.hook[3] ? Math.max(v[1], HOOK.hop) : Math.min(v[1], MOVE.jump); cap(v, HOOK.keep); s.hang = 0; s.buf = 0; s.air = 0; out.unhook = true; out.land = moveBody(b, dt, g); return out;
  }

  // jetpack: sube y va hacia donde se inclinan los mandos. top: altura del mapa a partir de la que ya no empuja
  if (i.jet) {
    const J = i.jet, h = Math.max(J.speed * k, 0), room = J.top === undefined ? 1 : Math.max(0, Math.min(1, (J.top - b.p[1]) / 2)), up = J.up * room; s.wall = s.touch = null; s.slide = 0; s.buf = 0; s.hop = true; s.air = 1; if (b.ground) { v[1] = Math.max(v[1], 2.6); b.ground = false; out.lift = true; }
    if (v[1] < up) v[1] = Math.min(up, v[1] + (J.push * (v[1] < 0 ? 1.7 : 1) + g) * dt); const top = Math.max(h, flat(v)); for (const [a, w] of [[0, i.x], [2, i.z]]) { const d = w * h - v[a], q = J.accel * (wish > .1 ? 1 : .45) * dt; v[a] += Math.max(-q, Math.min(q, d)); } cap(v, top); out.land = moveBody(b, dt, g); if (b.tp) { s.rode = s.kicked = ''; } return out;
  }

  // saltar: desde el suelo, o un instante después de dejar un borde
  if (i.jump && (b.ground || (i.tap && !s.hop && !s.wall && s.air < MOVE.coyote))) { v[1] = MOVE.jump * jumpK; b.ground = false; s.hop = true; s.slide = 0; s.buf = 0; s.air = 0; out.jump = true; }

  // paredes
  if (!b.ground) {
    const w = touching(b, s.wall); if (w) { s.touch = w; s.touchT = 0; }
    if (s.wall) {
      const { a, n } = s.wall, t = 2 - a, d = a ? [i.z, i.x] : [i.x, i.z]; s.wallT -= dt;
      if (s.wallT <= 0 || s.touchT > WALL.gap || i.low || wish < .1 || d[0] * n > .55 || d[1] * Math.sign(v[t]) < .1 || Math.abs(v[t]) < WALL.stop) s.wall = null;
    } else if (w && !i.low && wish > .1 && s.air > .1 && key(w) !== s.rode && v[1] > -8 && Math.abs(v[2 - w.a]) > WALL.min * k && (w.a ? i.z : i.x) * w.n < .3 && (w.a ? i.x : i.z) * v[2 - w.a] > 0 && !blocked(b.p[0], b.p[1] - WALL.clear, b.p[2])) {
      s.wall = w; s.wallT = WALL.time; s.rode = key(w); v[1] = Math.max(WALL.lift, Math.min(v[1], WALL.rise)); out.ride = true;
    }
    const c = s.touch; if (s.buf && c && s.touchT < WALL.grace && s.air > .06 && s.kicks < WALL.kicks && key(c) !== s.kicked) {
      const top = Math.max(flat(v), SLIDE.top * k); v[1] = WALL.up * jumpK; v[c.a] = c.n * Math.max(WALL.out, v[c.a] * c.n); cap(v, top);
      s.wall = s.touch = null; s.rode = s.kicked = key(c); s.kicks++; s.buf = 0; s.hop = true; s.soft = .25; out.kick = true;
    }
  }

  // otro salto en el aire, que además deja cambiar de dirección
  if (i.tap && i.air && !b.ground && !s.wall && !out.jump && !out.kick && s.leaps < i.air) { s.leaps++; v[1] = MOVE.jump * 1.06 * jumpK; if (wish > .1) { const h = Math.max(flat(v), i.speed * .9); v[0] = i.x / wish * h; v[2] = i.z / wish * h; } s.hop = true; s.buf = 0; out.leap = true; }

  // velocidad
  if (s.wall) {
    const { a, n } = s.wall, t = 2 - a, d = Math.sign(v[t]), h = Math.abs(v[t]), to = WALL.speed * k; if (h < to) v[t] = d * Math.min(to, h + WALL.accel * dt); v[a] = s.touchT ? 0 : -n * .6; g *= WALL.gravity;
  } else if (s.slide) {
    s.slide = Math.max(0, s.slide - dt); const h = flat(v), to = Math.max(0, h - SLIDE.drag * dt); if (h) { v[0] += i.x * SLIDE.turn * dt; v[2] += i.z * SLIDE.turn * dt; const q = flat(v) || 1; v[0] *= to / q; v[2] *= to / q; } if (to < SLIDE.stop) s.slide = 0;
  } else { // en el aire se puede girar, pero no ganar velocidad a base de girar
    const h = flat(v), sp = s.low && b.ground ? Math.min(i.speed, MOVE.crouch * k) : i.speed; steer(b, i.x, i.z, sp, s.soft ? dt * .3 : dt, MOVE.dash); if (!b.ground) cap(v, Math.max(h, sp));
  }
  out.land = moveBody(b, dt, g); if (b.tp) { s.wall = s.touch = null; s.rode = s.kicked = ''; s.hop = true; s.slide = 0; } return out; // tp: ha cruzado un portal
}
