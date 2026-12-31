// Los charcos de gasolina de la partida: dónde caen, a quién empapan, qué los prende y cómo corre el fuego de uno a otro.
import { WEAPONS, W as ARM, BARREL, JET, tall } from '../shared/config.js'; import { barrelBox, inLava, wetAt } from '../shared/map.js'; import { rayWorld, rayPlayer, clear } from '../shared/physics.js'; import { GAS, SPARKS, squirt, flow } from '../shared/gas.js';
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100, flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
const ground = (x, y, z, max) => { const h = rayWorld([x, y + .12, z], [0, -1, 0], max); return h ? y + .12 - h.t : null; };
export class Gasoline { // l: número → { n, p, r, top: lo más que puede crecer ahí, by, dry, lit: cuándo prende (0, sin prender), out, pop }
  constructor(g) { this.g = g; this.clear(); }
  clear() { this.l = new Map(); this.drops = []; this.news = new Set(); this.gone = []; this.next = 0; }
  msg(x) { return [x.n, ...x.p, r2(x.r), r3(x.lit), r3(x.out)]; }
  spray(p, o, yaw, pitch, seed, t) { // un golpe de chorro: cae cuando llega, y por el camino van cayendo gotas que unen el charco con quien lo echa
    const g = this.g, body = (a, d, l) => { let b = null; for (const q of g.players.values()) { if (q === p || q.dead || g.mates(p, q)) continue; const h = rayPlayer(a, d, q.body.p, tall(q.H, q.flags), b ? b.t : l); if (h) b = { t: h.t, who: q }; } return b; }, J = squirt(o, yaw, pitch, seed, g.barrels.map(b => b.on ? barrelBox(b.p) : null), body);
    if (!J.lost) this.drops.push({ at: t + J.T, J, by: p.id }); if ((p.spill = (p.spill || 0) + 1) % 2) { const k = .12 + J.k[0] * .8, q = flow(J, J.T * k); if (flat(q, o) > .8) this.drops.push({ at: t + J.T * k + .2, p: q, by: p.id }); }
  }
  fall(D, t) {
    const g = this.g, J = D.J; if (!J) return this.puddle(D.p, D.by, t, GAS.drip); const q = J.who; if (q) { const by = g.players.get(D.by); if (!q.dead && !(q.shield > t) && !g.mates(q, by)) { q.wet = t + GAS.soak; if (q.burning) this.flare(q, g.players.get(q.burning.by) || by, t); } return this.puddle([q.body.p[0], q.body.p[1] + .3, q.body.p[2]], D.by, t, GAS.drip); }
    const e = J.end.slice(); if (J.a !== 1) e[J.a] += J.s * .25; else if (J.s < 0) e[1] -= .1; this.puddle(e, D.by, t, GAS.r);
  }
  puddle([x, y0, z], by, t, r) {
    let y = ground(x, y0, z, 7); if (y === null || inLava(x, y, z)) return; const w = wetAt([x, y + .02, z]); if (w) y = w; let near = null, d = GAS.join; for (const q of this.l.values()) { const l = flat(q.p, [x, y, z]); if (l < d && Math.abs(q.p[1] - y) < .3) { d = l; near = q; } }
    if (near) { near.r = Math.min(near.top, near.r + .035); if (!near.lit) { near.dry = t + GAS.dry; near.by = by; } else if (t < near.out) near.out = Math.max(near.out, Math.min(near.out + .5, t + GAS.time)); this.news.add(near); return near; }
    let top = GAS.max; for (const [c, s] of ROUND) { const h = rayWorld([x, y + .09, z], [c, 0, s], top); if (h) top = Math.max(.24, h.t + .1); } if (!w) while (top > .24 && ROUND.some(([c, s]) => Math.abs((ground(x + c * top * .85, y, z + s * top * .85, 1) ?? -99) - y) > .06)) top *= .75; // no se sale del escalón ni de la cornisa
    const q = { n: this.g.nextDyn++, p: [r3(x), r3(y), r3(z)], r: Math.min(r, top), top, by, dry: t + GAS.dry, lit: 0, out: 0 }; this.l.set(q.n, q); this.news.add(q); const mine = [...this.l.values()].filter(v => v.by === by); if (mine.length > GAS.own) this.drop(mine.find(v => !v.lit) || mine[0]); if (this.l.size > GAS.all) this.drop(this.l.values().next().value);
    for (const v of this.l.values()) if (v !== q && v.lit && t < v.out && this.touch(v, q)) { this.light(q, v.by, Math.max(t, v.lit) + .1); break; } return q;
  }
  drop(x) { this.l.delete(x.n); this.news.delete(x); this.gone.push(x.n); }
  touch(a, b) { return Math.abs(a.p[1] - b.p[1]) < .9 && flat(a.p, b.p) < a.r + b.r + GAS.gap; }
  light(x, by, t = this.g.now()) { // prende un charco y calcula cuándo llegará el fuego a todos los que se tocan con él
    if (x.lit && x.lit <= t) return; const todo = [[t, x]]; while (todo.length) { let i = 0; todo.forEach((q, k) => { if (q[0] < todo[i][0]) i = k; }); const [at, a] = todo.splice(i, 1)[0]; if (a.lit && a.lit <= at) continue; a.lit = at; a.out = at + GAS.time * (.85 + this.g.random() * .3); a.by = by; this.news.add(a); for (const b of this.l.values()) if (b !== a && !(b.lit && b.lit <= at) && this.touch(a, b)) todo.push([at + Math.max(.05, flat(a.p, b.p)) / GAS.run, b]); }
  }
  around(c, r, by, up = 1) { const t = this.g.now(); for (const x of this.l.values()) if (!x.lit && Math.abs(x.p[1] - c[1]) < up && flat(x.p, c) < r + x.r) this.light(x, by, t); } // fuego cerca de un punto
  ray(o, d, len, by, wide = 0) { // una bala que da en un charco, o una llamarada que le pasa rozando
    if (!this.l.size) return; const t = this.g.now(); for (const x of this.l.values()) { if (x.lit) continue; const c = [x.p[0], x.p[1] + .03, x.p[2]], k = wide ? Math.max(0, Math.min(len, d[0] * (c[0] - o[0]) + d[1] * (c[1] - o[1]) + d[2] * (c[2] - o[2]))) : d[1] < -1e-3 ? (c[1] - o[1]) / d[1] : -1; if (k < 0 || k > len + .2) continue; const q = o.map((v, i) => v + d[i] * k); if (flat(q, c) < x.r + .06 + wide * .4 && Math.abs(q[1] - c[1]) < .05 + wide) this.light(x, by, t); }
  }
  spark(p, yaw, t) { // clic derecho: un chispazo en la boquilla. Prende el charco más cercano o a quien se tenga delante empapado
    const o = p.body.p, f = [-Math.sin(yaw), -Math.cos(yaw)], ahead = q => { const x = q[0] - o[0], z = q[2] - o[2], d = Math.hypot(x, z); return d < 1.1 || (x * f[0] + z * f[1]) / d > .3; }; let b = null, d = GAS.spark; for (const x of this.l.values()) { if (x.lit) continue; const l = Math.max(0, flat(x.p, o) - x.r); if (l < d && Math.abs(x.p[1] - o[1]) < 1.6 && ahead(x.p)) { d = l; b = x; } } if (b) this.light(b, p.id, t + .06);
    for (const q of this.g.players.values()) if (q !== p && !q.dead && q.wet > t && !this.g.mates(p, q) && flat(q.body.p, o) < 2.4 && Math.abs(q.body.p[1] - o[1]) < 1.6 && ahead(q.body.p)) this.flare(q, p, t); return !!b;
  }
  flare(q, by, t) { // estaba empapado y le ha llegado una chispa: arde de golpe
    q.wet = 0; this.g.cast({ t: 'flare', id: q.id }); const [x, y, z] = q.body.p; this.g.damage(q, by, GAS.flare * (q === by ? .5 : 1), { w: ARM.gasolina, at: [r2(x), r2(y + 1), r2(z)], burn: WEAPONS[ARM.gasolina].burn });
  }
  hot(w, kind, burn) { return !!burn || !!kind || SPARKS.has(WEAPONS[w]?.id); }
  tick(t) {
    const g = this.g; if (this.drops.length) { const l = this.drops.filter(D => D.at <= t); if (l.length) { this.drops = this.drops.filter(D => D.at > t); for (const D of l) this.fall(D, t); } }
    for (const x of [...this.l.values()]) {
      if (x.lit ? t >= x.out : t >= x.dry) { this.drop(x); continue; } if (!x.lit || x.pop || t < x.lit) continue; x.pop = true; const by = g.players.get(x.by) || null; // acaba de prender: se lleva por delante bidones, dinamita, minas y goblins
      for (const b of g.barrels) if (b.on && flat(b.p, x.p) < x.r + .3 && Math.abs(b.p[1] - x.p[1]) < 1) g.hurtBarrel(b, BARREL.hp, by); for (const d of g.dyns) if (flat(d.b.p, x.p) < x.r && Math.abs(d.b.p[1] - x.p[1]) < .6) d.boom = Math.min(d.boom, t + .25); for (const m of g.mines) if (!m.boom && !m.on && flat(m.p, x.p) < x.r && Math.abs(m.p[1] - x.p[1]) < .6) m.boom = t + .2;
    }
    if (this.l.size && t >= this.next) {
      this.next = t + .1; for (const z of g.fires) this.around(z.p, WEAPONS[z.w].pool.r * .8, z.by); const lit = [...this.l.values()].filter(x => x.lit && x.lit <= t);
      for (const p of [...g.players.values()]) {
        if (p.dead) continue; const o = p.body.p; if (p.burning) this.around(o, .3, p.burning.by, .7); if (p.flags & JET) { const y = ground(...o, 2.6); if (y !== null) this.around([o[0], y, o[2]], .3, p.id, .4); } // quien arde y el escape del jetpack también prenden
        if (t < (p.gasAt || 0)) continue; const x = lit.find(q => flat(q.p, o) < q.r + .22 && o[1] - q.p[1] < 1 && q.p[1] - o[1] < .7); if (!x) continue; p.gasAt = t + GAS.every; const by = g.players.get(x.by) || null; g.damage(p, by, GAS.dmg * (p === by ? .5 : 1), { w: ARM.gasolina, at: [r2(o[0]), r2(o[1] + .6), r2(o[2])], burn: WEAPONS[ARM.gasolina].burn });
      }
      for (const x of lit) for (const b of g.pack.near(x.p, x.r + .15, () => true)) g.pack.hurt(b, 99);
    }
    if (this.news.size) { g.cast({ t: 'gas', l: [...this.news].map(x => this.msg(x)) }); this.news.clear(); } if (this.gone.length) { g.cast({ t: 'dry', l: this.gone }); this.gone = []; }
  }
}
