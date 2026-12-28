// Los goblins del cubo, ya fuera de él: corretean hasta el enemigo más cercano, se le agarran y le van dando mordisquitos. Corriendo se les puede disparar; agarrados, se quitan de una patada.
import { GOBLIN, W as ARM, WEAPONS, MAX_HP, TRAIN, tall } from '../shared/config.js'; import { MAP, inLava } from '../shared/map.js'; import { moveBody, blocked, clear, floorAt, rayBox, steer } from '../shared/physics.js'; import { route } from './bots.js';
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), H = GOBLIN.h, flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export class Pack {
  constructor(g) { this.g = g; this.l = []; }
  clear() { this.l = []; }
  msg(x) { return { t: 'gob', n: x.n, id: x.by, p: x.b.p.map(r2), y: r2(x.yaw), on: x.on, ...(x.on && { off: x.off, t0: x.t0 }) }; }
  drop(x, k = 0) { const i = this.l.indexOf(x); if (i < 0) return; this.l.splice(i, 1); this.g.cast({ t: 'ungob', n: x.n, p: x.b.p.map(r2), k }); } // k: 1, lo han matado
  born(s, at, who, wall, d, t) { // aterriza uno de los que van por el aire: sobre alguien se agarra ya; si no, cae al suelo y echa a correr
    const { g } = this, p = at.slice(), mine = this.l.filter(x => x.by === s.by); if (mine.length >= GOBLIN.max) this.drop(mine[0], 1); if (wall && !who) { p[wall.a] += wall.s * (wall.a === 1 ? wall.s > 0 ? 0 : H : .34); } else p[1] -= H / 2;
    const by = g.players.get(s.by), tries = [0, .35, .7, 1.1, 1.6].flatMap(k => [0, .4, -.4].map(o => [k, o])).flatMap(([k, o]) => [0, -.4, .5].map(h => [p[0] - d[0] * k - d[2] * o, p[1] + .02 + h, p[2] - d[2] * k + d[0] * o])); if (by && flat(by.body.p, p) < 2.5) tries.push([by.body.p[0], by.body.p[1] + .3, by.body.p[2]]); /* pegado a una pared: a los pies de quien lo lanza */ const free = tries.find(q => !blocked(...q, .33, H) && clear([p[0] - d[0] * .3, p[1] + .1, p[2] - d[2] * .3], [q[0], q[1] + .2, q[2]])) || tries.find(q => !blocked(...q, .33, H)); const x = { n: s.n, by: s.by, b: { p: (free || s.last.slice()).map(r3), v: [d[0] * 2.5, who ? 2 : 1.5, d[2] * 2.5], ground: false, h: H }, hp: GOBLIN.hp, yaw: Math.atan2(-d[0], -d[2]), on: 0, off: null, t0: 0, until: t + GOBLIN.life, think: 0, path: [], stuck: 0, foe: 0, hop: t + .25, arm: t + .2, hist: [] };
    if (!free && !who) return g.cast({ t: 'ungob', n: s.n, p: p.map(r2), k: 1 }); this.l.push(x); if (!(who && this.latch(x, who, t))) g.cast(this.msg(x));
  }
  riders(q) { return this.l.filter(x => x.on === q.id); }
  latch(x, q, t) { // se agarra al cuerpo por el lado por el que llega, sin pisar a los que ya hay
    const l = this.riders(q); if (l.length >= GOBLIN.riders) return false; const dx = x.b.p[0] - q.body.p[0], dz = x.b.p[2] - q.body.p[2], c = Math.cos(q.yaw), s = Math.sin(q.yaw); let a = Math.atan2(dx * s + dz * c, dx * c - dz * s); const y = [.78, .5, 1.02, .3][l.length]; for (let i = 0; i < 6 && l.some(o => Math.abs(wrap(a - Math.atan2(o.off[2], o.off[0]))) < .9 && Math.abs(o.off[1] - y) < .4); i++) a += 1;
    x.on = q.id; x.off = [r3(Math.cos(a) * GOBLIN.hug), y, r3(Math.sin(a) * GOBLIN.hug)]; x.t0 = t; x.bit = x.leaps = 0; x.until = t + GOBLIN.grip; this.ride(x, q); this.g.cast(this.msg(x)); return true;
  }
  ride(x, q) { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), [a, h, b] = x.off, p = q.body.p; x.b.p = [p[0] + a * c + b * s, p[1] + h * tall(1, q.flags), p[2] - a * s + b * c]; x.b.v = [0, 0, 0]; }
  hurt(x, dmg) { x.hp -= dmg; if (x.hp <= 0) this.drop(x, 1); }
  shake(q) { const x = this.riders(q)[0]; if (x) this.drop(x, 1); return !!x; } // una patada se quita de encima al que más tiempo lleva
  near(o, r, f = () => true) { return this.l.filter(x => !x.on && Math.hypot(...x.b.p.map((v, i) => v + (i === 1 ? H / 2 : 0) - o[i])) < r && f(x)); }
  foe(x, p) { return x.by !== p.id && !this.g.mates(p, this.g.players.get(x.by)); } // ¿es de un rival?
  box(x, view) { let p = x.b.p; const h = x.hist; if (view && h.length) for (let i = h.length - 1; i >= 0; i--) { p = h[i][1]; if (h[i][0] <= view) break; } const w = GOBLIN.w; return [p[0] - w, p[1], p[2] - w, p[0] + w, p[1] + H + .04, p[2] + w]; } // dónde lo veía quien dispara
  boxes(p, view) { return this.l.map(x => x.on || !this.foe(x, p) ? null : this.box(x, view)); }
  graze(a, d, len, p) { let b = null, m = len; for (const x of this.l) { if (x.on || (p && !this.foe(x, p))) continue; const h = rayBox(a, d, this.box(x), m); if (h) { m = h.t; b = x; } } return b; } // el primero que pilla algo que vuela
  prey(x, t) { // el rival más cercano al que todavía le quepa un goblin
    const { g } = this, by = g.players.get(x.by), o = x.b.p; let best = null, bd = GOBLIN.see; for (const q of g.players.values()) { if (q === by || q.dead || q.shield > t || g.mates(q, by)) continue; const d = flat(q.body.p, o) + Math.abs(q.body.p[1] - o[1]) * 2 + (q.id === x.foe ? -3 : 0) + (clear([o[0], o[1] + .35, o[2]], [q.body.p[0], q.body.p[1] + .9, q.body.p[2]]) ? 0 : 6); if (d < bd && this.riders(q).length < GOBLIN.riders) { bd = d; best = q; } } return best;
  }
  firm(o, dx, dz, far) { const y = o[1] + .9, f = floorAt([o[0] + dx * far, y, o[2] + dz * far], 3.6); return f[1] !== y && o[1] - f[1] < 2.4 && !inLava(f[0], f[1] + .02, f[2]); }
  update(dt, t, span) {
    const { g } = this, edgy = MAP.fall !== undefined || !!MAP.lava; this.busy = false; for (const x of [...this.l]) {
      if (!this.l.includes(x)) continue; const by = g.players.get(x.by), b = x.b; if (!by || t > x.until) { this.drop(x); continue; }
      if (x.on) { const q = g.players.get(x.on); if (!q || q.dead) { const p = b.p.map(r3); if (q) p[1] = q.body.p[1] + .1; x.on = 0; x.off = null; x.foe = 0; x.think = 0; x.until = t + GOBLIN.life / 2; x.arm = t + .3; b.p = blocked(...p, .32, H) && q ? [q.body.p[0], q.body.p[1] + .02, q.body.p[2]] : p; b.v = [0, 3, 0]; b.ground = false; g.cast(this.msg(x)); continue; } // se ha quedado sin merienda: a por otro
        this.ride(x, q); if (t >= x.t0 + (x.bit + GOBLIN.snap) * GOBLIN.every) { x.bit++; g.damage(q, by, GOBLIN.dmg, { w: ARM.cubo, at: [r2(b.p[0]), r2(b.p[1] + .3), r2(b.p[2])] }); } continue; }
      const o = b.p; if ((x.think -= dt) <= 0) { x.think = .3; const q = this.prey(x, t); x.foe = q ? q.id : 0; if (x.leaps > 1) { x.leaps = 0; x.lost = t + 3; } /* salta y no llega: hay algo en medio, mejor dar un rodeo */ x.sees = !!q && !(t < x.lost) && Math.abs(q.body.p[1] - o[1]) < 1.3 && clear([o[0], o[1] + .35, o[2]], [q.body.p[0], q.body.p[1] + .5, q.body.p[2]]); if (q && !x.sees && !this.busy && t > (x.redo || 0) && (!x.path.length || flat(x.goal, q.body.p) > 2.5)) { this.busy = true; /* un camino por vuelta, que cuesta */ x.redo = t + 1; x.goal = q.body.p.slice(); x.path = route(o, q.body.p); while (x.path.length > 1 && flat(x.path[0], o) < .8) x.path.shift(); } if (x.sees) x.path = []; }
      const q = x.foe ? g.players.get(x.foe) : null; let wx = 0, wz = 0; if (q && !q.dead) { let to = q.body.p; if (!x.sees && x.path.length) { if (flat(x.path[0], o) < .5) x.path.shift(); to = x.path[0] || to; } const d = flat(to, o) || .01; wx = (to[0] - o[0]) / d; wz = (to[2] - o[2]) / d; const near = flat(q.body.p, o), dy = o[1] - q.body.p[1];
        if (t > x.arm && near < GOBLIN.reach && dy > -.7 && dy < 1.5 && this.latch(x, q, t)) continue; if (b.ground && x.sees && near < 2.6 && near > .8 && t > x.hop) { x.hop = t + .8; x.leaps = (x.leaps || 0) + 1; const a = (q.body.p[0] - o[0]) / near, c = (q.body.p[2] - o[2]) / near; if (!edgy || this.firm(o, a, c, near)) { b.v = [a * 7.4, 4.3, c * 7.4]; b.ground = false; } } } // de cerca, salta encima
      if (b.ground && edgy && (wx || wz) && !this.firm(o, wx, wz, .55 + Math.hypot(b.v[0], b.v[2]) * .1)) { const s = [[-wz, wx], [wz, -wx]].find(([a, c]) => this.firm(o, a, c, .8)); [wx, wz] = s || [0, 0]; b.v[0] *= .5; b.v[2] *= .5; }
      steer(b, wx, wz, GOBLIN.speed, dt); if (wx || wz) x.yaw = Math.atan2(-wx, -wz); if (q && t > (x.check || 0)) { const k = x.was ? flat(o, x.was) : 9; x.was = o.slice(); x.check = t + .3; x.stuck = k < .45 ? x.stuck + 1 : 0; if (x.stuck && b.ground) { b.v[1] = 6.4; b.ground = false; if (x.stuck > 2) { const a = g.random() * 6.3; b.v[0] = Math.cos(a) * 4; b.v[2] = Math.sin(a) * 4; x.stuck = 0; x.path = []; } } } /* atascado: salta y, si sigue igual, prueba por otro lado */
      b.gates = g.gates; moveBody(b, dt, g.rules.gravity); if (b.tp) { b.tp = null; x.path = []; x.think = 0; x.hist = []; } x.hist.push([t, b.p.slice()]); if (x.hist.length > 40) x.hist.shift();
      const [X, Y, Z] = b.p; if ((MAP.fall !== undefined && Y < MAP.fall) || Y < -30 || (MAP.lava && inLava(X, Y, Z)) || (span && X > TRAIN.x0 - .2 && X < TRAIN.x1 + .2 && Y < TRAIN.y1 && Z > span.z0 && Z < span.z1)) this.drop(x, 1); else if (g.fires.some(z => WEAPONS[z.w].pool.floor && Math.hypot(z.p[0] - X, z.p[2] - Z) < WEAPONS[z.w].pool.r && Math.abs(z.p[1] - Y) < .8)) this.hurt(x, dt * 30);
    }
  }
  wire() { return this.l.filter(x => !x.on).map(x => [x.n, r2(x.b.p[0]), r2(x.b.p[1]), r2(x.b.p[2]), r2(x.yaw), x.b.ground ? 1 : 0]); }
}
