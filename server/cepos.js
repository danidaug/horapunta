// Los cepos de la partida: quién los pisa, a quién sujetan y cómo se rompen.
import { WEAPONS, W as ARM, TRAP, MOVE } from '../shared/config.js'; import { trapSpot, trapBox, blocked } from '../shared/physics.js'; import { inside } from '../shared/portals.js';
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;
export class Traps { // l: { n, by, p, y: hacia dónde mira, at: cuándo se arma, hp, shut: cerrado, on: a quién sujeta, until }
  constructor(g) { this.g = g; this.l = []; }
  clear() { this.l = []; for (const p of this.g.players?.values() || []) p.held = p.unheld = 0; }
  msg(x) { return { t: 'trap', n: x.n, id: x.by, p: x.p, y: x.y, at: r3(x.at), ...(x.shut && { shut: 1 }) }; }
  set(p, o, d) { // lo deja en el suelo donde se señala; devuelve si ha podido
    const { g } = this, s = trapSpot(o, d, WEAPONS[ARM.cepo].range, this.l); if (!s || g.gates.some(q => q.a === 1 && q.s > 0 && Math.abs(q.p[1] - s[1]) < .1 && inside(q, s, 1.2))) return false; const own = this.l.filter(x => x.by === p.id && !x.shut); if (own.length >= TRAP.max) this.drop(own[0]);
    const x = { n: g.nextDyn++, by: p.id, p: s.map(r3), y: r3(p.yaw), at: g.now() + TRAP.arm, hp: TRAP.hp, shut: false, on: 0, until: Infinity }; this.l.push(x); g.cast(this.msg(x)); return true;
  }
  boxes() { return this.l.map(trapBox); }
  drop(x, broken) { const i = this.l.indexOf(x); if (i < 0) return; this.l.splice(i, 1); const q = x.on && this.g.players.get(x.on); if (q) { q.held = 0; q.unheld = this.g.now() + TRAP.safe; } this.g.cast({ t: 'untrap', n: x.n, ...(broken && { k: 1 }) }); }
  hurt(x, d) { if ((x.hp -= d) <= 0) this.drop(x, true); }
  around(c, r) { for (const x of [...this.l]) if (Math.hypot(...x.p.map((v, i) => v - c[i])) < r) this.drop(x, true); }
  tick(t) {
    for (const x of [...this.l]) {
      if (x.shut) { const q = this.g.players.get(x.on); if (x.on && (!q || q.dead)) { x.on = 0; x.until = Math.min(x.until, t + 1.5); } if (t >= x.until) this.drop(x); continue; }
      if (t < x.at) continue; const by = this.g.players.get(x.by); for (const q of this.g.players.values()) {
        const [a, b, c] = q.body.p, y = b - x.p[1]; if (q.dead || q.id === x.by || q.shield > t || q.held > t || t < (q.unheld || 0) || y > .32 || y < -.25 || Math.hypot(a - x.p[0], c - x.p[2]) > TRAP.r || this.g.mates(q, by)) continue; this.bite(x, q, by, t); break;
      }
    }
  }
  bite(x, q, by, t) {
    const { g } = this, b = q.body, c = [x.p[0], x.p[1] + .002, x.p[2]], H = b.h || MOVE.h; x.shut = true; x.on = q.id; x.until = t + TRAP.hold; if (!blocked(c[0], c[1] + .03, c[2], MOVE.hw, H)) b.p = c; else b.p[1] = c[1]; b.v = [0, 0, 0]; b.ground = true; q.held = x.until; q.boost = null; q.lunge = null; g.unhook(q);
    g.cast({ t: 'bite', n: x.n, id: q.id, p: b.p.map(r3), until: r3(x.until) }); g.damage(q, by || null, TRAP.dmg, { w: ARM.cepo, at: [r2(b.p[0]), r2(b.p[1] + .3), r2(b.p[2])], dir: [0, 1, 0] });
  }
}
