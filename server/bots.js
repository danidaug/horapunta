// Bots: patrullan por una red de nodos, van a por objetos cuando los necesitan y pelean mejor o peor según la dificultad.
import { MAP, NODES, inLava, veiled } from '../shared/map.js'; import { WEAPONS, MOVE, W as ARM, isDark, tall, eyeOf } from '../shared/config.js'; import { blocked, clear, floorAt, near, steer } from '../shared/physics.js';
const STYLE = { [ARM.revolver]: [11, 60], [ARM.shotgun]: [4.5, 15], [ARM.smg]: [7, 26], [ARM.trabuco]: [2.6, 7], [ARM.minigun]: [11, 45], [ARM.canon]: [13, 60], [ARM.rocket]: [10, 36], [ARM.katana]: [0, 5.5], [ARM.taser]: [4, 7.5], [ARM.fusil]: [12, 55], [ARM.franco]: [20, 90], [ARM.granada]: [9, 22], [ARM.bate]: [0, 2.3], [ARM.llamas]: [3, 6.5], [ARM.ballesta]: [12, 45], [ARM.deagle]: [9, 45], [ARM.beretta]: [8, 34], [ARM.caza]: [17, 75], [ARM.sierra]: [8, 26], [ARM.arpon]: [9, 19], [ARM.bengala]: [9, 28], [ARM.lapa]: [8, 15], [ARM.molotov]: [8, 14], [ARM.shuriken]: [7, 26], [ARM.cegadora]: [9, 20], [ARM.rayos]: [9, 25], [ARM.baston]: [8, 30], [ARM.cubo]: [10, 20] };
const NEAR = new Set([ARM.rocket, ARM.granada, ARM.lapa, ARM.molotov, ARM.cegadora]), USELESS = new Set([ARM.mina, ARM.cepo, ARM.gancho, ARM.portales, ARM.jetpack, ARM.gasolina]); // las que no se usan pegado a alguien y las que no sirven para pelear // distancia a la que se pelea con cada arma y alcance
// La dificultad solo cambia cómo juegan: vida, daño y armas son los mismos para todos. Con dos valores, a cada bot le toca un punto entre el torpe y el fino.
// react: lo que tarda en disparar al verte (s) · aim: error al apuntar (rad) · turn: lo rápido que gira (rad/s) · wait y gap: pausa fija y al azar entre tiros (s) · burst: con qué frecuencia corta una ráfaga y cuánto
// see: hasta dónde ve (m) · hear: a qué distancia oye disparos (m) · pace: velocidad · jump y head: cuánto salta y cuánto busca la cabeza · lead: si se adelanta a tu movimiento · boom: espera entre dinamitas (s) · kick: espera entre patadas (s) · loot: ganas de coger armas
const AI = {
  facil: { react: [1.5, 1.05], aim: [.2, .14], turn: [3, 4.2], wait: .35, gap: [1.2, .7], burst: [.22, .9], see: 24, hear: 0, pace: .78, jump: 0, head: 0, lead: 0, boom: [24, 44], kick: 2.2, loot: .25 },
  normal: { react: [.7, .5], aim: [.108, .048], turn: [6.5, 9.5], wait: .14, gap: [.52, .25], burst: [.06, .5], see: 34, hear: 0, pace: 1, jump: .12, head: 0, lead: 0, boom: [6, 20], kick: .5, loot: .45 },
  dificil: { react: [.48, .34], aim: [.054, .034], turn: [11, 14], wait: .07, gap: [.22, .1], burst: [.03, .3], see: 46, hear: 14, pace: 1, jump: .16, head: .15, lead: .6, boom: [5, 13], kick: .3, loot: .6 },
  pesadilla: { react: [.22, .13], aim: [.018, .01], turn: [17, 23], wait: .01, gap: [.08, .02], burst: [.01, .15], see: 60, hear: 28, pace: 1, jump: .22, head: .4, lead: 1, boom: [4, 9], kick: .15, loot: .75 },
};
export const BOT_NAMES = ['Revisor', 'Taquillero', 'Vagón 13', 'Trasbordo', 'El Carteras', 'Línea Negra', 'Torniquete', 'Hora Punta', 'Andenero', 'Maquinista', 'Sin Billete', 'Catenaria', 'Último Tren', 'Bocacalle', 'Rata Gris', 'Farolillo'];
function walkable(a, b) { // ¿se puede ir andando en línea recta?
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), n = Math.ceil(l / .1); let y = a[1];
  for (let i = 1; i <= n; i++) { const x = a[0] + dx * i / n, z = a[2] + dz * i / n; const up = blocked(x, y + .02, z, .34, MOVE.h);
    if (up) { if (up[4] - y > MOVE.step || blocked(x, up[4] + .02, z, .34, MOVE.h)) return false; y = up[4]; continue; }
    let top = -9; for (const q of near(x, z)) if (q[4] > top && q[4] < y + .03 && x + .3 > q[0] && x - .3 < q[3] && z + .3 > q[2] && z - .3 < q[5]) top = q[4]; if (y - top > .45) return false; y = top; // baja con el suelo
  }
  return Math.abs(y - b[1]) < .3;
}
const nets = {}; // caminos de cada mapa: se calculan la primera vez que hacen falta
export function edges() {
  if (nets[MAP.id]) return nets[MAP.id]; const E = nets[MAP.id] = NODES.map(() => []);
  for (let i = 0; i < NODES.length; i++) for (let j = i + 1; j < NODES.length; j++) { const d = Math.hypot(NODES[i][0] - NODES[j][0], NODES[i][2] - NODES[j][2]); if (d < MAP.links && walkable(NODES[i], NODES[j]) && walkable(NODES[j], NODES[i])) { E[i].push([j, d]); E[j].push([i, d]); } }
  return E;
}
const nearest = p => { const l = NODES.map((n, i) => [Math.hypot(n[0] - p[0], (n[1] - p[1]) * 3, n[2] - p[2]), i]).sort((a, b) => a[0] - b[0]); for (const [d, i] of l) { const n = NODES[i]; if (d < 1.2 || clear([p[0], p[1] + .6, p[2]], [n[0], n[1] + .6, n[2]])) return i; } return 0; }; // el punto de paso más cercano a la vista: por orden, para trazar pocos rayos
export function route(from, to) {
  const EDGES = edges(), a = nearest(from), z = nearest(to), D = NODES.map(() => 1e9), prev = [], done = new Set(); D[a] = 0;
  for (;;) { let u = -1; D.forEach((d, i) => { if (!done.has(i) && d < 1e9 && (u < 0 || d < D[u])) u = i; }); if (u < 0 || u === z) break; done.add(u); for (const [v, d] of EDGES[u]) if (D[u] + d < D[v]) { D[v] = D[u] + d; prev[v] = u; } }
  if (D[z] >= 1e9) return []; const path = [z]; while (path[0] !== a) path.unshift(prev[path[0]]); const out = path.map(i => NODES[i]), e = out.at(-1), d = Math.hypot(e[0] - to[0], e[2] - to[2]); if (d > .4 && d < 3 && walkable(e, to)) out.push(to.slice(0, 3)); return out; // acaba en el sitio pedido, no en el punto de paso de al lado
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Bot {
  constructor(g, p) { this.g = g; this.p = p; this.fine = g.random(); this.reset(); }
  reset() { if (this.level !== this.g.level) { this.level = this.g.level; this.k = Object.fromEntries(Object.entries(AI[this.level]).map(([k, v]) => [k, Array.isArray(v) && k !== 'burst' && k !== 'boom' ? v[0] + (v[1] - v[0]) * this.fine : v])); } this.path = []; this.foe = null; this.seen = 0; this.lastSeen = -9; this.strafe = 1; this.strafeT = 0; this.scan = 0; this.stuck = 0; this.err = [0, 0]; this.errT = 0; this.trigger = 0; this.high = false; }
  alert(by) { if (!this.foe) { this.foe = by.id; this.seen = this.g.now() - .1; this.lastSeen = this.g.now(); } }
  eye(q) { return [q.body.p[0], q.body.p[1] + eyeOf(q.flags), q.body.p[2]]; }
  look(t) { // busca el enemigo visible más cercano dentro del campo de visión
    const lit = q => this.g.fires.some(z => Math.hypot(z.p[0] - q.body.p[0], z.p[2] - q.body.p[2]) < 7); /* junto a un fuego se ve a cualquiera */ let best = null, bd = isDark(this.g.dark, t) ? MAP.event === 'fog' ? 10 : 8 : this.k.see; /* a oscuras o con niebla ven poco */ for (const q of this.g.players.values()) { if (q === this.p || q.dead || q.shield > t || this.g.mates(this.p, q)) continue; const dx = q.body.p[0] - this.p.body.p[0], dz = q.body.p[2] - this.p.body.p[2], d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(-dx, -dz) - this.p.yaw)); if (d > (bd < 11 && !best && lit(q) ? this.k.see : bd) || (a > 1.15 && d > 3.5) || veiled(q.body.p, tall(MOVE.h, q.flags), this.p.body.p) && t - (q.loud ?? -9) > 1.5) continue; /* metido en un arbusto no se le ve, salvo que dispare */ if (clear(this.eye(this.p), this.eye(q)) || clear(this.eye(this.p), [q.body.p[0], q.body.p[1] + .9 * tall(1, q.flags), q.body.p[2]])) { best = q; bd = d; } }
    if (best) { if (this.foe !== best.id) { this.foe = best.id; this.seen = t; } this.lastSeen = t; this.known = best.body.p.slice(); }
    this.visible = !!best && best.id === this.foe; if (!best && !this.foe && this.k.hear) { let near = this.k.hear; for (const q of this.g.players.values()) { const d = Math.hypot(q.body.p[0] - this.p.body.p[0], q.body.p[2] - this.p.body.p[2]); if (q !== this.p && !q.dead && !this.g.mates(this.p, q) && t - (q.loud ?? -9) < .4 && d < near) { near = d; this.foe = q.id; this.seen = this.lastSeen = t; this.known = q.body.p.slice(); this.path = []; } } } /* ha oído un disparo: va a mirar */ if (!best && t - this.lastSeen > 4) this.foe = null;
  }
  vermin(t) { // los goblins ajenos que le vienen corriendo: si no tiene a nadie más cerca, les dispara a ellos
    const { p, g } = this, me = p.body.p, was = this.imp; this.imp = null; if (!g.pack.l.length) return; const eye = this.eye(p), q = this.visible && g.players.get(this.foe), near = q ? Math.hypot(q.body.p[0] - me[0], q.body.p[2] - me[2]) - 1 : 9; let d = Math.min(p.weapon === ARM.cubo ? 3 : 7, near); for (const x of g.pack.l) { const o = x.b.p, l = Math.hypot(o[0] - me[0], o[2] - me[2]); if (x.on || l > d || !g.pack.foe(x, p) || !clear(eye, [o[0], o[1] + .3, o[2]])) continue; d = l; this.imp = x; } if (this.imp && this.imp !== was) this.spot = t;
  }
  scratch(t) { // lleva alguno agarrado: al rato se da cuenta y se lo quita a patadas
    const { p, g, k: K } = this; if (!g.pack.riders(p).length) { this.itch = 0; return; } if (!this.itch) this.itch = t + K.react + .9 + g.random() * (K.kick + .5); else if (t > this.itch && t > p.kickCool && !(g.steps && p.rung === g.steps.length - 1)) { this.itch = t + .7 + K.kick; g.kick(p, { y: p.yaw }); }
  }
  moved() { this.path = []; this.nextAt = 0; this.stuck = 0; } // ha cruzado un portal: el camino que llevaba ya no vale
  pop() { // detona sus bombas si hay alguien al lado de una y le pillan lejos
    const { p, g } = this, off = (m, q) => Math.hypot(...m.p.map((v, i) => v - q.body.p[i] - (i === 1 ? .8 : 0))), l = g.mines.filter(m => m.k && m.by === p.id && g.now() >= m.at + .3 / this.k.pace); if (l.some(m => [...g.players.values()].some(q => q !== p && !q.dead && !g.mates(p, q) && off(m, q) < 2.6)) && l.every(m => off(m, p) > 4)) g.detonate(p);
  }
  safe(dx, dz, far) { // ¿hay suelo firme hacia allí? En los mapas con precipicio o lava, los bots miran antes de pisar
    const p = this.p.body.p, l = Math.hypot(dx, dz) || 1; for (const k of far > 1.5 ? [.5, 1] : [1]) { const q = [p[0] + dx / l * far * k, p[1] + .5, p[2] + dz / l * far * k], f = floorAt(q, 2.4); if (f[1] === q[1] || p[1] - f[1] > 1.4 || inLava(f[0], f[1] + .02, f[2])) return false; } return true;
  }
  goal() {
    const { p, g } = this, need = p.hp < 45 ? 'med' : g.rules.bare || g.rules.melee || g.rules.given ? null : p.res[1] + p.mag[1] < 8 && p.res[2] + p.mag[2] < 3 ? 'ammo' : null, me = p.body.p;
    if (!p.gun && !need && g.guns.size && (g.rules.bare || g.random() < this.k.loot)) { let b = null, d = g.rules.bare ? 60 : 16; for (const q of g.guns.values()) { if (q.w !== ARM.mina && q.w !== ARM.cepo && USELESS.has(q.w)) continue; const l = Math.hypot(q.p[0] - me[0], q.p[2] - me[2]) + Math.abs(q.p[1] - me[1]) * 3; if (l < d && (MAP.event !== 'train' || q.p[1] > -.5)) { d = l; b = q; } } if (b) return b.p; }
    if (this.foe && this.known && !need && !(p.hen > g.now())) return this.known;
    if (need || g.random() < .3) { const l = g.items.filter(i => i.type === (need || 'ammo') && i.at < g.now() && (MAP.event !== 'train' || i.p[1] > -.5)).sort((a, b) => Math.hypot(a.p[0] - me[0], (a.p[1] - me[1]) * 3, a.p[2] - me[2]) - Math.hypot(b.p[0] - me[0], (b.p[1] - me[1]) * 3, b.p[2] - me[2])); if (l[0]) return l[0].p; }
    return NODES[Math.floor(g.random() * NODES.length)];
  }
  think(dt, t) {
    const { p, g, k: K } = this, b = p.body, me = b.p, edgy = MAP.fall !== undefined || !!MAP.lava, hen = p.hen > t;
    if (p.blind > t) { p.yaw = wrap(p.yaw + this.strafe * 2.4 * dt); if (p.charge) g.hold(p, false); const x = -Math.sin(p.yaw), z = -Math.cos(p.yaw), go = !edgy && MAP.event !== 'train'; steer(b, go ? x : 0, go ? z : 0, MOVE.walk * .5, dt); this.visible = false; this.path = []; return; } // deslumbrado: da vueltas a ciegas
    if (hen && b.ground && g.random() < dt * 1.5 && (!edgy || this.safe(b.v[0], b.v[2], 3))) b.v[1] = MOVE.jump * .8; if ((this.scan -= dt) <= 0) { this.scan = .12; this.look(t); this.vermin(t); if (p.weapon === ARM.lapa) this.pop(); }
    if (!hen) this.scratch(t); const imp = this.imp && !this.imp.on && g.pack.l.includes(this.imp) ? this.imp : null, foe = imp ? { body: { p: [imp.b.p[0], imp.b.p[1] - .77, imp.b.p[2]], v: imp.b.v }, H: 1.12, flags: 0 } : this.foe && g.players.get(this.foe), fight = foe && !foe.dead && (imp || this.visible) && !hen; let wx = 0, wz = 0, speed = MOVE.walk, yaw = p.yaw, pitch = 0;
    if (fight) {
      const S = WEAPONS[p.weapon], span = S.shell ? Math.hypot(foe.body.p[0] - me[0], foe.body.p[2] - me[2]) / S.speed : 0, fly = K.lead * span, dx = foe.body.p[0] + foe.body.v[0] * fly - me[0], dz = foe.body.p[2] + foe.body.v[2] * fly - me[2], d = Math.hypot(dx, dz) || .01; if ((this.errT -= dt) <= 0) { this.errT = .3 + g.random() * .4; this.err = [(g.random() - .5) * 2 * K.aim, (g.random() - .5) * 1.2 * K.aim]; this.high = g.random() < K.head; }
      yaw = Math.atan2(-dx, -dz) + this.err[0] * (1 + Math.min(1, Math.hypot(foe.body.v[0], foe.body.v[2]) / 5)); pitch = Math.atan2(foe.body.p[1] + (this.high ? tall(foe.H, foe.flags) * .91 : 1.02 * tall(1, foe.flags)) - me[1] - MOVE.eye + (S.shell ? .5 * S.g * span * span - S.up * span : 0) /* lo que cae por el camino */, d) + this.err[1];
      const has = w => p.mag[w] + p.res[w] > 0, own = p.gun && !USELESS.has(p.gun) && !(imp && p.gun === ARM.cubo) && d < STYLE[p.gun][1] * 1.6 && !(NEAR.has(p.gun) && d < 4), race = g.rules.given ? g.issue(p) : null, want = g.rules.given ? d < 1.8 && ((S.shell && !S.quiet) || NEAR.has(race) || S.charge || S.scope || !race) || race === ARM.cubo && (imp || d < 2.2) || race === ARM.baston && foe.hen > t /* a la gallina, a cuchillo */ ? 0 : race : own ? p.gun : d < 9 && has(2) ? 2 : has(1) ? 1 : has(2) ? 2 : 0; if (want !== p.weapon && !p.reloadEnd && t > (this.swap || 0)) { p.weapon = want; this.swap = t + 1; p.cool = Math.max(p.cool, t + .35); }
      if ((this.strafeT -= dt) <= 0) { this.strafeT = .5 + g.random() * 1.1; this.strafe = g.random() < .5 ? -1 : 1; if (g.random() < K.jump && b.ground && (!edgy || this.safe(b.v[0], b.v[2], 3.6))) b.v[1] = MOVE.jump; }
      const [ideal, far] = STYLE[p.weapon] || [0, 1.8], k = d > ideal + 1.5 ? 1 : d < ideal - 2 ? -.8 : 0; wx = dx / d * k + -dz / d * this.strafe * .8; wz = dz / d * k + dx / d * this.strafe * .8; if (ideal === 0) speed = MOVE.trot;
      const off = Math.abs(wrap(yaw - p.yaw)), W = WEAPONS[p.weapon]; if (W.spin) speed *= W.slow; if (W.charge || W.spin) g.hold(p, d < far); if (!g.rules.given && W.found && W.mag && p.mag[p.weapon] <= 0) { if (off < .3) g.hurl(p, { y: p.yaw, x: p.pitch + .05 }); } else if (W.mag && p.mag[p.weapon] === 0) g.startReload(p);
      else if (t - (imp ? this.spot : this.seen) > K.react && off < .16 && t > p.cool + this.trigger && !p.reloadEnd && d < far && (!W.charge || t - p.charge > W.charge) && (!W.spin || t - p.charge > W.spin)) { this.trigger = W.auto ? (g.random() < K.burst[0] ? K.burst[1] : 0) : K.wait + g.random() * K.gap; g.fire(p, { w: p.weapon, y: p.yaw, x: p.pitch, s: Math.floor(g.random() * 1e9) + 1, mv: Math.hypot(b.v[0], b.v[2]) > 2.5, h: W.stab ? g.random() < .3 ? 1 : 0 : W.lunge && d > 2.4 && (!edgy || this.safe(dx, dz, 4)) ? 1 : 0 }); if (W.dash) { const v = d > 2.4 && (!edgy || this.safe(dx, dz, 4)) ? W.lunge.dash : W.dash; b.v[0] -= Math.sin(p.yaw) * v; b.v[2] -= Math.cos(p.yaw) * v; b.v[1] = Math.max(b.v[1], 1.4); b.ground = false; } }
      if (d < 1.9 && off < .5 && (!imp || t - this.spot > K.react + .4) && !(g.steps && p.rung === g.steps.length - 1) /* con el cuchillo, una patada no gana la carrera */ && t > p.kickCool + K.kick + g.random() * (K.kick + .5)) g.kick(p, { y: p.yaw }); else if (d > 7 && d < 17 && off < .16 && p.dyn > 0 && t > (this.boom || 0)) { this.boom = t + K.boom[0] + g.random() * (K.boom[1] - K.boom[0]); if (this.lit) g.toss(p, { y: p.yaw, x: p.pitch + .1 }); this.lit = true; }
      this.path = [];
    } else {
      if ((p.gun === ARM.mina || p.gun === ARM.cepo) && b.ground && t > (this.mineAt || 0)) { this.mineAt = t + 5 + g.random() * 8; if (this.laid) { p.weapon = p.gun; g.fire(p, { w: p.gun, y: p.yaw, x: -1.1, s: 1 }); if (p.weapon && p.weapon === p.gun && !g.rules.bare) p.weapon = 1; } this.laid = true; }
      if (p.charge) g.hold(p, false); if (!g.rules.bare && !g.rules.melee) for (const w of g.rules.given ? [g.issue(p)] : [1, 2]) if (!p.reloadEnd && p.mag[w] < WEAPONS[w].mag && p.res[w] > 0) { p.weapon = w; g.startReload(p); break; }
      if (!this.path.length && t > (this.nextAt || 0)) { this.nextAt = t + .2; this.path = route(me, this.goal()); }
      const n = this.path[0]; if (n) { const dx = n[0] - me[0], dz = n[2] - me[2], d = Math.hypot(dx, dz); if (d < .55) this.path.shift(); else { wx = dx / d; wz = dz / d; yaw = Math.atan2(-dx, -dz); } } speed = this.foe || hen ? MOVE.trot : MOVE.walk + .6;
    }
    if (MAP.event !== 'train') { /* sin vías no hay foso */ } else if (me[1] < -.4) { wx = me[0] > 5.9 ? -1 : -.8; wz = 0; yaw = Math.PI / 2; if (b.ground) b.v[1] = MOVE.jump; speed = MOVE.trot; } // si cae a la vía, sale corriendo
    else if (me[0] > 4.55 && b.ground) wx = Math.min(wx, -.35); // no se acerca al borde
    if (edgy && b.ground && Math.hypot(wx, wz) > .05 && !this.safe(wx, wz, .6 + Math.hypot(b.v[0], b.v[2]) * .12)) { // al borde: prueba hacia los lados y, si no, se para
      const o = [[-wz, wx], [wz, -wx], [-wx, -wz]].find(([a, c]) => this.safe(a, c, 1)); if (fight && o) { [wx, wz] = o; this.strafe *= -1; } else { wx = wz = 0; this.path = []; } b.v[0] *= .6; b.v[2] *= .6;
    }
    const turn = (fight ? K.turn : 6) * dt; p.yaw = wrap(p.yaw + Math.max(-turn, Math.min(turn, wrap(yaw - p.yaw)))); p.pitch += Math.max(-turn, Math.min(turn, pitch - p.pitch));
    steer(b, wx, wz, speed * (me[1] < -.4 ? 1 : K.pace), dt);
    if (Math.hypot(wx, wz) > .3) { this.stuck = Math.hypot(b.v[0], b.v[2]) < .7 ? this.stuck + dt : 0; if (this.stuck > .5) { this.stuck = 0; this.path = []; this.strafe *= -1; if (b.ground) b.v[1] = MOVE.jump * .9; } }
  }
}
