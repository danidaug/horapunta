// Partida autoritativa: vida, munición, impactos con compensación de latencia, metro, objetos, rondas y clasificación.
import { mild } from './names.js';
import { TICK, SNAP_EVERY, ROUND_TIME, END_TIME, RESULT_TIME, VOTE_TIME, VOTED_TIME, PICK_TIME, WHEEL, CHOOSE, TIMES, DARK, FOG, RESPAWN_TIME, SPAWN_SHIELD, MAX_HP, MOVE, CHAT, WEAPONS, PICKUPS, TRAIN, KICK, DYNAMITE, BLAST, BARREL, POWERS, POWER, MODES, BOTS, LEVELS, MAX_PLAYERS, BUILD, W as ARM, DUAL, FLOOR, MINE, LAPA, GOBLIN, HOOK, STUN, FOWL, LAVA, SLIDE, POSE, BURN, HEN, JET, WET, RELOAD, RACE, ALONE, tall, eyeOf, trainSpan, pelletDirs, aimDir } from '../shared/config.js';
import { spots, off } from './spots.js'; import { MAPS, MAP, SPAWNS, ITEMS, RACKS, BARRELS, POWER_SPOTS, useMap, barrelBox, inLava, ladder, wheel } from '../shared/map.js';
import { moveBody, blocked, clear, rayWorld, rayPlayer, throwBody, stepToss, blastAt, shove, rayBox, launch, flyAt, floorAt, mineSpot, mineBox, hookSpot, reelIn, STEP } from '../shared/physics.js';
import { SPARKS } from '../shared/gas.js'; import { PORTAL, link, place, legs, nextGate, turn, inside, look, wire } from '../shared/portals.js'; import { CHARACTERS } from '../shared/characters.js';
import { Bot, BOT_NAMES } from './bots.js'; import { Pack } from './goblins.js'; import { Gasoline } from './gasolina.js'; import { Traps } from './cepos.js'; import { POINTS, DANCES, KNIVES, owns, SKINS, FOUNDER } from '../shared/loot.js';

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, finite = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
const OPTIONS = { map: o => typeof o === 'string' && Object.hasOwn(MAPS, o), mode: o => typeof o === 'string' && (o === 'azar' || Object.hasOwn(MODES, o)), time: o => TIMES.includes(o), bots: o => BOTS.includes(o), level: o => typeof o === 'string' && Object.hasOwn(LEVELS, o) }; // lo que se vota
const EVENT = { dark: DARK, fog: FOG }; // lo que pasa en cada mapa en «Hora punta»
const MASKS = SKINS.filter(s => s.rar !== 'fundador').map(s => s.n); // las que pueden llevar los bots
export class Game {
  // mode, map, roundTime, bots y level fijan esa opción y la quitan de la votación. Con bots fijados, rellenan la sala hasta ese número. vote: false pasa de una ronda a otra sin votar.
  constructor({ now = () => performance.now() / 1000, board, profiles, bots = null, level = null, roundTime = null, random = Math.random, mode = null, map = null, vote = true } = {}) {
    this.now = now; this.board = board; this.profiles = profiles; this.minPlayers = bots || 0; this.bots = 0; this.withBots = false; this.random = random; this.fixed = { map: OPTIONS.map(map) ? map : null, mode: OPTIONS.mode(mode) && mode !== 'azar' ? mode : null, time: roundTime || null, bots: bots === null ? null : bots || 'no', level: OPTIONS.level(level) ? level : bots === 0 ? 'normal' : null }; this.level = this.fixed.level || 'normal'; this.voting = vote && Object.values(this.fixed).some(v => !v); this.roundTime = roundTime || ROUND_TIME;
    this.players = new Map(); this.pack = new Pack(this); this.gas = new Gasoline(this); this.traps = new Traps(this); this.nextId = 1; this.setMap(this.fixed.map || 'metro'); this.votes = new Map(); this.voteEnds = 0; this.readyAt = 0;
    this.phase = 'play'; this.round = 1; this.endsAt = this.now() + this.roundTime; this.train = null; this.dark = null; this.nextEvent = this.now() + 20; this.snapAcc = 0; this.last = this.now(); this.warned = false; this.active = false;
    this.mode = 'normal'; this.bag = []; this.dyns = []; this.flying = []; this.mines = []; this.fires = []; this.nextDyn = 1; this.was = new Map(); /* la última arma que salió en cada sitio */ this.layGuns(); this.power = null; this.nextPower = this.now() + POWER.first; this.blood = false; this.wheel = null; this.drum = []; this.points = [0, 0, 0]; this.homes = null;
  }
  setMap(id) { useMap(id); this.map = MAP.id; this.items = ITEMS.map(([type, x, y, z], i) => ({ id: i, type, p: [x, y, z], at: 0 })); this.barrels = BARRELS.map((p, i) => ({ id: i, p, on: true, hp: BARREL.hp, at: 0, fuse: 0, by: null })); }
  // ---------- armas por el suelo ----------
  layGuns() { // reparte unas pocas armas: cuáles y dónde se sortea. En «Desarmados» hay el doble y no hay munición
    this.guns = new Map(); this.pack.clear(); this.gas.clear(); this.traps.clear(); this.flying = []; this.mines = []; this.fires = []; this.portals = []; this.gates = []; const bare = !!this.rules.bare, ban = MAP.ban || [], n = this.rules.melee || this.rules.given ? 0 : Math.round(RACKS.length * (bare ? FLOOR.bareSome : FLOOR.some));
    this.racks = Array.from({ length: n }, () => ({ p: null, at: 0, n: 0 })); this.kinds = WEAPONS.filter(w => w.found && !ban.includes(w.id) && !(this.rules.oneshot && (w.auto || w.pellets > 1))).map(w => w.id); // con un solo tiro, las que riegan no tienen gracia
    this.steps = this.rules.ladder ? this.race() : null; /* las armas de la carrera */ this.wheel = this.rules.wheel ? { w: 0, to: null, t0: this.now() + WHEEL.first, t1: 0 } : null; if (bare || this.rules.given) for (const i of this.items) if (i.type === 'ammo') i.at = Infinity; for (const r of this.racks) this.stock(r, true);
  }
  spot(last) { // sitio libre al azar: de unos cuantos, el más apartado de las demás armas. Nunca el mismo que acaba de quedar vacío ni encima de alguien
    const guns = [...this.guns.values()], folk = [...this.players.values()].filter(p => !p.dead), free = spots().filter(s => s !== last && guns.every(g => off(g.p, s) > 1.5)), calm = free.filter(s => folk.every(p => off(p.body.p, s) > 4)), l = calm.length ? calm : free; let best = null, score = -1;
    for (let i = 0; i < 4; i++) { const s = l[Math.floor(this.random() * l.length)], d = Math.min(99, ...guns.map(g => off(g.p, s))); if (d > score) { score = d; best = s; } } return best;
  }
  draw(s) { // sortea el arma: ni la última que salió en ese sitio ni, salvo el subfusil (que se lleva a pares), una que ya esté esperando en otro
    const last = this.was.get(s), out = new Set([...this.guns.values()].filter(g => g.rack && !WEAPONS[g.w].dual).map(g => WEAPONS[g.w].id)), fresh = this.kinds.filter(k => k !== last), l = fresh.filter(k => !out.has(k)), pool = l.length ? l : fresh, odds = k => WEAPONS[ARM[k]].odds || 3; let n = this.random() * pool.reduce((a, k) => a + odds(k), 0); return pool.find(k => (n -= odds(k)) < 0) || pool.at(-1);
  }
  stock(r, quiet) { // saca un arma nueva en otro sitio
    const s = this.spot(r.p), k = this.draw(s); r.p = s; this.was.set(s, k);
    r.n = this.lay(ARM[k], r.p, WEAPONS[ARM[k]].mag || 0, 0, { rack: r, quiet }).n; r.at = 0;
  }
  lay(w, p, mag, two, { rack = null, until = Infinity, skip = 0, quiet } = {}) { const g = { n: this.nextDyn++, w, p: p.map(r3), mag, two: two ? 1 : 0, rack, until, skip, wait: skip ? this.now() + 1.1 : 0 }; this.guns.set(g.n, g); if (!quiet) this.cast(this.gunMsg(g)); return g; }
  gunMsg(g) { return { t: 'gun', n: g.n, w: g.w, p: g.p, m: g.mag, two: g.two }; }
  lift(g, id = 0) { this.guns.delete(g.n); if (g.rack) g.rack.at = this.now() + (this.rules.bare ? FLOOR.bare : FLOOR.respawn); this.cast({ t: 'ungun', n: g.n, id, w: g.w }); }
  full(p, g) { const A = WEAPONS[g.w]; return !A.mag || (A.dual && !p.two ? false : p.mag[g.w] >= A.mag * (p.two ? 2 : 1)); }
  grab(p, g) { // la coge, o junta la munición si ya llevaba una igual
    const A = WEAPONS[g.w]; if (p.gun === g.w) { if (A.dual) p.two = 1; p.mag[g.w] = Math.min((A.mag || 0) * (p.two ? 2 : 1), p.mag[g.w] + g.mag); } else { p.gun = g.w; p.two = g.two; p.mag[g.w] = g.mag; } this.lift(g, p.id); this.ammo(p);
  }
  swap(p) { // tecla E: cambia el arma que llevas por la del suelo
    if (p.dead || this.phase !== 'play' || p.stun > this.now()) return; const [x, y, z] = p.body.p; let g = null, best = FLOOR.reach; for (const q of this.guns.values()) { const d = Math.hypot(q.p[0] - x, q.p[2] - z); if (d < best && Math.abs(q.p[1] - y) < 1.4 && !(p.gun === q.w && this.full(p, q))) { best = d; g = q; } } if (!g) return;
    if (p.gun && p.gun !== g.w) this.dropGun(p); this.grab(p, g);
  }
  dropGun(p, lost) { const w = p.gun, A = WEAPONS[w], at = floorAt(p.body.p); p.gun = 0; if (w && !lost && (!A.mag || A.jet || p.mag[w] > 0)) this.lay(w, at, A.jet ? A.mag : p.mag[w], p.two, { until: this.now() + FLOOR.drop, skip: p.id }); p.mag[w] = 0; p.two = 0; }
  hurl(p, m) { // lanza el arma: hace daño a quien le dé y, si aún tiene balas, se puede recoger donde caiga
    const w = p.gun, t = this.now(), A = WEAPONS[w]; if (p.dead || this.phase !== 'play' || !w || this.rules.given || p.stun > t || p.hen > t || t < p.cool - .06) return this.ammo(p); const yaw = Number.isFinite(m.y) ? m.y : p.yaw, pitch = Number.isFinite(m.x) ? Math.max(-1.55, Math.min(1.55, m.x)) : p.pitch;
    this.fly(p, 'gun', launch(p.body.p, yaw, pitch, FLOOR.throw.speed, FLOOR.throw.up, eyeOf(p.flags)), { w, mag: A.jet ? A.mag : p.mag[w], two: p.two, g: this.rules.gravity || MOVE.gravity }); p.gun = 0; p.two = 0; p.mag[w] = 0; p.shield = 0; p.flags &= ~32; p.cool = t + .3; if (p.weapon === w) p.weapon = this.rules.bare ? 0 : 1; if (A.charge || A.spin) p.charge = 0; this.ammo(p);
  }
  fly(p, k, { p: at, v }, more) { const s = { n: this.nextDyn++, by: p.id, k, p: at.map(r3), v: v.map(r3), g: 0, w: 0, t0: this.now(), ...more }; s.last = s.p; s.born = s.t0; this.flying.push(s); this.cast({ t: 'fly', n: s.n, id: s.by, k, w: s.w, p: s.p, v: s.v, g: s.g, t0: s.t0 }); return s; }
  flights(t, span) { // cohetes y armas en el aire: del punto anterior al actual, en línea recta
    const train = span && [TRAIN.x0, TRAIN.y0, span.z0, TRAIN.x1, TRAIN.y1, span.z1];
    for (const s of [...this.flying]) {
      const A = s.k === 'gun' ? {} : WEAPONS[s.w]; if (A.blind && t >= s.born + A.blind.fuse) { this.dazzle(s, A.blind); continue; } const to = flyAt(s, t), d = to.map((v, i) => v - s.last[i]), l = Math.hypot(...d); if (l < 1e-4) continue; for (let i = 0; i < 3; i++) d[i] /= l; const solid = [train, ...this.barrels.map(b => b.on ? barrelBox(b.p) : null)], wall = rayWorld(s.last, d, l, solid, s.k === 'gun'); const gate = this.gates.length ? nextGate(s.last, d, wall ? wall.t : l, this.gates) : null; let max = gate ? gate.t : wall ? wall.t : l, who = null, head = false;
      for (const q of this.players.values()) { if (q.dead || A.blind || s.cut?.has(q.id) || this.mates(q, this.players.get(s.by)) || (q.id === s.by && (s.k === 'goblin' || (A.bounce ? !s.hops || s.paid : A.sticky || t - s.t0 < .35)))) continue; const h = rayPlayer(s.last, d, q.body.p, tall(q.H, q.flags), max, this.rules.head || 1); if (h) { max = h.t; who = q; head = h.head; } }
      const imp = this.pack.l.length && s.k !== 'goblin' && !A.blind && this.pack.graze(s.last, d, max, this.players.get(s.by)); if (imp) { this.pack.hurt(imp, 99); if (s.k === 'rocket' || s.k === 'gra') { this.flying.splice(this.flying.indexOf(s), 1); this.explode(imp.b.p.map((v, i) => v + (i === 1 ? .2 : 0)), this.players.get(s.by) || null, s.k === 'gra' ? 'gra' : 'roc', { n: s.n }); continue; } } // se lleva por delante a un goblin
      if (!who && gate) { s.v = turn(gate.A, this.speed(s, t)).map(r3); s.p = s.last = gate.o.map(r3); s.t0 = t; s.cut = null; if (A.bounce) s.hops ||= 1; this.cast({ t: 'bounce', n: s.n, p: s.p, v: s.v, t0: t, pt: 1 }); continue; } // cruza un portal
      if (!who && !wall) { s.last = to; if (to[1] < (MAP.fall ?? -8) || t - s.born > (A.reel ? A.range / A.speed : 6)) { this.flying.splice(this.flying.indexOf(s), 1); this.cast({ t: 'land', n: s.n, p: to.map(r2) }); } continue; }
      const at = s.last.map((v, i) => v + d[i] * Math.max(0, max - .06)), by = this.players.get(s.by) || null; if (A.blind) { this.clink(s, at, wall, t); continue; } if (A.bounce && this.ricochet(s, A, { at, d, who, head, wall, by, t })) continue;
      this.flying.splice(this.flying.indexOf(s), 1);
      if (s.k === 'goblin') { this.cast({ t: 'land', n: s.n, p: at.map(r2), v: d.map(r2), hit: who ? 1 : 0, w: s.w }); this.pack.born(s, at, who, wall, d, t); continue; }
      if (s.k === 'rocket' || s.k === 'gra') { this.explode(at, by, s.k === 'gra' ? 'gra' : 'roc', { n: s.n }); continue; } this.cast({ t: 'land', n: s.n, p: at.map(r2), v: d.map(r2), hit: who ? 1 : 0, ...(A.reel && who && { on: who.id }), ...(s.k === 'gun' && { e: s.mag || !WEAPONS[s.w].mag ? 0 : 1 }) });
      if (A.sticky) { this.stick(s, at, who, wall, t); continue; } if (A.pool && (!who || A.pool.floor)) this.ignite(at, by, s.w);
      if (s.k !== 'gun') { if (who) this.damage(who, by, this.force(A, by, head), { w: s.w, head, at: at.map(r2), dir: d, knock: A.knock, burn: A.burn, hen: A.hen, ...(A.reel && by && !by.dead && { push: reelIn(who.body.p, by.body.p, this.rules.gravity) }) }); else if (wall?.i > 0) this.hurtBarrel(this.barrels[wall.i - 1], A.dmg, by); continue; }
      if (who) this.damage(who, by, FLOOR.throw.dmg * (head ? 1.6 : 1), { w: 'gun', head, at: at.map(r2), dir: d, knock: FLOOR.throw.knock }); else if (wall?.i > 0) this.hurtBarrel(this.barrels[wall.i - 1], 12, by);
      const spot = floorAt(at); if (spot[1] !== at[1] && (s.mag || !WEAPONS[s.w].mag)) /* si debajo no hay nada, se pierde */ this.lay(s.w, spot, s.mag, s.two, { until: t + FLOOR.drop, skip: s.by });
    }
  }
  speed(s, t) { return [s.v[0], s.v[1] - s.g * Math.max(0, t - s.t0), s.v[2]]; } // la velocidad que lleva ahora
  clink(s, at, wall, t) { // la cegadora rebota y rueda hasta que estalla
    const v = this.speed(s, t).map((x, i) => i === wall.a ? Math.abs(x) * wall.s * .42 : x * .74); if (wall.a === 1 && wall.s > 0 && v[1] < 1.3) { v[1] = 0; s.g = 0; if (Math.hypot(v[0], v[2]) < 1.2) v[0] = v[2] = 0; else { v[0] *= .7; v[2] *= .7; } } if (wall.i > 0) this.hurtBarrel(this.barrels[wall.i - 1], 1, this.players.get(s.by) || null);
    s.v = v.map(r3); s.p = s.last = at.map(r3); s.t0 = t; this.cast({ t: 'bounce', n: s.n, p: s.p, v: s.v, t0: t, g: s.g });
  }
  dazzle(s, B) { // estalla: ciega a quien la tenga delante y sin nada en medio, también a quien la lanzó. De espaldas y cerca, solo un instante
    this.flying.splice(this.flying.indexOf(s), 1); const t = this.now(), c = [s.last[0], s.last[1] + .12, s.last[2]], l = [];
    for (const q of this.players.values()) {
      if (q.dead || q.shield > t || this.mates(q, this.players.get(s.by))) continue; const e = [q.body.p[0], q.body.p[1] + eyeOf(q.flags), q.body.p[2]], v = c.map((x, i) => x - e[i]), d = Math.hypot(...v) || 1e-3; if (d > B.r || !clear(c, e)) continue;
      const f = aimDir(q.yaw, q.pitch), cos = (v[0] * f[0] + v[1] * f[1] + v[2] * f[2]) / d, far = 1 - .55 * Math.max(0, d - 8) / (B.r - 8), time = cos > B.view || d < .6 ? B.time * far : d < 9 ? .7 * (1 - d / 12) : 0; if (time < .15) continue;
      q.blind = Math.max(q.blind || 0, t + time * .85); l.push([q.id, r2(time)]); if (q.id !== s.by) q.pusher = { id: s.by, at: t, w: s.w };
    }
    this.cast({ t: 'flash', n: s.n, id: s.by, p: c.map(r2), l });
  }
  // ---------- portales ----------
  open(g) { // pone una boca; quita la que ya tenía de ese color y, si hay demasiadas parejas, la más antigua
    this.portals = this.portals.filter(q => q.id !== g.id || q.k !== g.k); this.portals.push(g); const who = [...new Set(this.portals.map(q => q.id))]; if (who.length > PORTAL.pairs) this.shut(who.find(id => id !== g.id)); this.gates = link(this.portals); this.cast({ t: 'portal', ...wire(g) });
  }
  shut(id) { const n = this.portals.length; this.portals = this.portals.filter(q => q.id !== id); if (this.portals.length === n) return; this.gates = link(this.portals); this.cast({ t: 'unportal', id }); }
  crossed(p, A, from, t, except) { p.hist = []; p.boost = { v: Math.min(PORTAL.top, Math.hypot(...p.body.v)), until: t + 1.5 }; this.cast({ t: 'tp', id: p.id, T: r3(t), a: from.map(r3), b: p.body.p.map(r3), k: A.k }, except); } // alguien ha cruzado: los demás no lo dibujan volando de una boca a la otra
  force(A, by, head) { return this.rules.oneshot ? MAX_HP : A.dmg * (head ? A.head : 1) * (by && this.has(by, 'furia') ? POWER.dmg : 1); }
  ricochet(s, A, { at, d, who, head, wall, by, t }) { // la sierra atraviesa a la gente y rebota en las paredes; tras el primer rebote también corta a quien la lanzó. Devuelve si sigue volando
    if (who) { (s.cut ||= new Set()).add(who.id); s.paid ||= who === by; /* a quien la lanzó, solo una vez */ s.last = at; this.damage(who, by, this.force(A, by, head) * (who === by ? A.self : 1), { w: s.w, head, at: at.map(r2), dir: d, knock: A.knock }); return true; }
    if (wall.i > 0) this.hurtBarrel(this.barrels[wall.i - 1], A.dmg, by); s.hops = (s.hops || 0) + 1; if (s.hops > A.bounce) return false;
    s.v = s.v.slice(); s.v[wall.a] = Math.abs(s.v[wall.a]) * wall.s; s.p = s.last = at.map(r3); s.t0 = t; s.cut = null; this.cast({ t: 'bounce', n: s.n, p: s.p, v: s.v, t0: t }); return true;
  }
  stick(s, at, who, wall, t) { // la bomba lapa se queda pegada a la pared o a quien le dé
    this.cast({ t: 'land', n: s.n, p: at.map(r2) }); const l = this.mines.filter(m => m.k && m.by === s.by); if (l.length >= LAPA.max) this.defuse(l[0]); const m = { n: this.nextDyn++, by: s.by, k: 'lap', p: at.map(r3), a: 1, s: 1, at: t + LAPA.arm, boom: wall?.i === 0 && !who ? t : 0, on: 0 };
    if (who) { const y = who.yaw, x = at[0] - who.body.p[0], z = at[2] - who.body.p[2]; m.on = who.id; m.off = [x * Math.cos(y) - z * Math.sin(y), Math.max(.3, Math.min(1.45, at[1] - who.body.p[1])), x * Math.sin(y) + z * Math.cos(y)].map(r3); } else { m.a = wall.a; m.s = wall.s; } this.mines.push(m); this.cast(this.mineMsg(m));
  }
  detonate(p) { const t = this.now(); if (p.dead || this.phase !== 'play' || p.weapon !== ARM.lapa || p.stun > t) return false; const l = this.mines.filter(m => m.k && m.by === p.id); for (const m of l) if (t >= m.at) this.blow(m); else m.boom = m.at; /* recién pegada: en cuanto se arme */ return l.length > 0; }
  ignite(at, by, w) { // deja fuego en el suelo o, si es una bengala, donde se clave
    const P = WEAPONS[w].pool, p = P.floor ? floorAt(at, 6) : at; if (P.floor && p[1] === at[1]) return; const z = { n: this.nextDyn++, by: by ? by.id : 0, w, p: p.map(r3), until: this.now() + P.time }; this.fires.push(z); if (this.fires.length > 30) this.fires.shift(); this.cast(this.fireMsg(z));
    if (P.floor) for (const b of this.barrels) if (b.on && Math.hypot(b.p[0] - p[0], b.p[2] - p[2]) < P.r && Math.abs(b.p[1] - p[1]) < 1) this.hurtBarrel(b, BARREL.hp, by);
  }
  fireMsg(z) { return { t: 'fire', n: z.n, w: z.w, p: z.p, until: z.until }; }
  scorch(t) { // quema a quien esté dentro de un fuego, también a quien lo encendió
    this.fires = this.fires.filter(z => t < z.until); for (const z of this.fires) { const W = WEAPONS[z.w], P = W.pool, by = this.players.get(z.by) || null; for (const q of [...this.players.values()]) {
      const [x, y, c] = q.body.p; if (q.dead || t < (q.fireAt || 0) || Math.hypot(x - z.p[0], c - z.p[2]) > P.r + .2 || Math.abs(Math.max(y, Math.min(y + 1.5, z.p[1])) - z.p[1]) > .8 || !clear([z.p[0], z.p[1] + .25, z.p[2]], [x, Math.max(y + .3, Math.min(y + 1.3, z.p[1] + .25)), c])) continue;
      q.fireAt = t + P.every; this.damage(q, by, P.dmg * (q === by ? .5 : 1), { w: z.w, at: [r2(x), r2(y + .8), r2(c)], burn: W.burn });
    } }
  }
  unhook(p) { if (!p.hook) return; p.hook = null; if (p.boost) p.boost.until = Math.min(p.boost.until, this.now() + 1.1); this.cast({ t: 'hook', id: p.id }, p); }
  plant(p, o, yaw, pitch) { // pone una mina donde se señala; devuelve si ha podido
    const s = mineSpot(o, aimDir(yaw, pitch), WEAPONS[ARM.mina].range); if (!s || this.gates.some(g => g.a === s.a && g.s === s.s && Math.abs(g.p[g.a] - s.p[g.a]) < .1 && inside(g, s.p, 1.2))) return false; const mine = this.mines.filter(m => m.by === p.id && !m.k); if (mine.length >= MINE.max) this.defuse(mine[0]);
    const m = { n: this.nextDyn++, by: p.id, p: s.p.map(r3), a: s.a, s: s.s, at: this.now() + MINE.arm, boom: 0 }; this.mines.push(m); this.cast(this.mineMsg(m)); return true;
  }
  mineMsg(m) { return { t: 'mine', n: m.n, id: m.by, p: m.p, a: m.a, s: m.s, at: m.at, ...(m.k && { k: m.k, on: m.on, off: m.off }) }; }
  defuse(m) { this.mines.splice(this.mines.indexOf(m), 1); this.cast({ t: 'unmine', n: m.n }); }
  blow(m) { const i = this.mines.indexOf(m); if (i < 0) return; this.mines.splice(i, 1); const p = [...m.p]; p[m.a] += m.s * .1; this.explode(p, this.players.get(m.by) || null, m.k || 'min', { n: m.n }); }
  follow(m, t) { // bombas lapa: van con quien las lleva encima, caen si muere y se apagan si muere quien las puso
    const by = this.players.get(m.by), q = m.on ? this.players.get(m.on) : null; if (!by || by.dead) return this.defuse(m); if (by.gun !== ARM.lapa && !m.boom) m.boom = t + LAPA.orphan;
    if (q && !q.dead) { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), o = m.off, b = q.body.p; m.p = [b[0] + o[0] * c + o[2] * s, b[1] + Math.min(o[1], tall(1.6, q.flags)), b[2] - o[0] * s + o[2] * c]; } else if (m.on) { m.on = 0; m.off = undefined; m.p = floorAt(m.p).map(r3); this.cast(this.mineMsg(m)); }
    if (m.boom && t >= m.boom) this.blow(m);
  }
  watch(t) { // minas: saltan si se acerca alguien que no sea quien la puso
    for (const m of [...this.mines]) { if (m.k) { if (this.mines.includes(m)) this.follow(m, t); continue; } if (m.boom ? t >= m.boom : t >= m.at && [...this.players.values()].some(q => { if (q.dead || q.id === m.by || q.shield > t || this.mates(q, this.players.get(m.by))) return false; const [x, y, z] = q.body.p, d = Math.hypot(x - m.p[0], Math.max(y, Math.min(y + 1.5, m.p[1])) - m.p[1], z - m.p[2]); return d < MINE.r && clear([m.p[0] + (m.a === 0 ? m.s * .1 : 0), m.p[1] + (m.a === 1 ? m.s * .1 : 0), m.p[2] + (m.a === 2 ? m.s * .1 : 0)], [x, Math.max(y + .3, Math.min(y + 1.4, m.p[1])), z]); })) this.blow(m); }
    for (const r of this.racks) if (r.at && t >= r.at) this.stock(r); for (const g of [...this.guns.values()]) if (t > g.until) this.lift(g);
  }
  owns(p, w) { return w === 0 || (this.rules.given ? w === this.issue(p) : WEAPONS[w].found ? p.gun === w : !this.rules.melee && !this.rules.bare); }

  // ---------- carrera de armas ----------
  race() { // las armas de esta partida: primero las que no salieron en la anterior y el resto a suertes, de más fácil a más difícil; al final, el cuchillo
    const guns = ladder().slice(0, -1), mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, old = this.raced || new Set();
    this.raced = new Set([...mix(guns.filter(w => !old.has(w))), ...mix(guns.filter(w => old.has(w)))].slice(0, RACE - 1)); return [...guns.filter(w => this.raced.has(w)), 0];
  }
  alone(t) { // sin rivales nadie puede ganar: hay un plazo para que entre alguien, y al entrar se quita
    const solo = this.players.size < 2; if (solo === Number.isFinite(this.endsAt)) return; this.endsAt = solo ? t + ALONE : Infinity; this.warned = solo; this.cast({ t: 'limit', endsAt: this.endsAt });
  }
  issue(p) { return this.steps ? this.steps[p.rung] ?? 0 : this.wheel ? this.wheel.w : this.rules.choose ? p.choice : 0; } // el arma que le toca en la carrera o en la ruleta, o la que ha elegido
  arrive(p) { if (!this.rules.choose || p.bot || this.phase !== 'play') return this.spawn(p); p.dead = true; p.fell = -Infinity; p.respawnAt = this.now() + CHOOSE.time + CHOOSE.load; } // al empezar: a jugar o, en el sandbox, a elegir arma
  choose(p, m) { // sandbox: el arma con la que saldrá. Se puede cambiar hasta que sale
    if (!this.rules.choose || this.phase !== 'play' || !p.dead) return; if (m.on) { p.respawnAt = Math.min(p.respawnAt, this.now() + CHOOSE.time); return; } /* ya ve el menú: empieza la cuenta */ if (!Number.isInteger(m.w) || !WEAPONS[m.w]) return; p.choice = m.w; p.respawnAt = Math.min(p.respawnAt, Math.max(this.now(), p.fell + CHOOSE.quick));
  }
  arm(p) { // le da la suya, cargada y con balas de sobra; además, siempre tiene el cuchillo
    const w = this.issue(p), A = WEAPONS[w]; p.weapon = w; p.gun = A.found ? w : 0; p.two = p.charge = p.reloadEnd = 0; p.lunge = p.stab = null; p.mag = WEAPONS.map((_, i) => i === w ? A.mag || 0 : 0); p.res = WEAPONS.map((_, i) => i === w && A.mag ? 999 : 0); p.dyn = 0; p.cool = this.now() + .15;
  }
  climb(by, q, how, pushed) { // una baja: quien mata pasa a la siguiente arma y, si ha sido a cuchillo o de una patada, la víctima vuelve a la anterior
    const last = this.steps.length - 1, punch = how === 0 || (pushed && q.pusher.w === 0), x = {}; if (by.rung < last || punch) by.rung++; /* la última, solo a cuchillo: valen también los que tiran a alguien al vacío o a la vía */ if ((punch || how === 'kick') && q.rung > 0) { q.rung--; x.dn = 1; }
    if (by.rung > last) this.endsAt = this.now(); /* ha ganado: la ronda acaba en este instante */ else if (!by.dead) { this.arm(by); this.ammo(by); } return x;
  }
  slip(q) { return q.rung > 0 && q.rung < this.steps.length && !!q.rung--; } // muere por su propia culpa: vuelve al arma anterior (quien ya ha ganado, no)
  score(p) { return this.steps ? p.rung : p.k; }

  // ---------- ruleta de armas ----------
  spin(t) { // echa a girar la ruleta y, cuando se para, le da a todo el mundo el arma que ha salido
    const R = this.wheel; if (R.to === null) { if (t < R.t0 || this.endsAt - t < WHEEL.last) return; const all = wheel(); this.drum = this.drum.filter(w => all.includes(w)); if (!this.drum.length) { this.drum = all; for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } if (all.at(-1) === R.w) all.unshift(all.pop()); } R.to = this.drum.pop(); R.t1 = t + WHEEL.spin; this.cast(this.wheelMsg()); return; }
    if (t < R.t1) return; R.w = R.to; R.to = null; R.t0 += WHEEL.every; this.cast(this.wheelMsg()); for (const p of this.players.values()) if (!p.dead) { this.unhook(p); this.arm(p); this.ammo(p); }
  }
  wheelMsg() { return { t: 'wheel', ...this.wheel }; }

  // ---------- equipos ----------
  mates(a, b) { return !!a && !!b && a !== b && a.team > 0 && a.team === b.team; }
  side(n, f = () => true) { let k = 0; for (const p of this.players.values()) if (p.team === n && f(p)) k++; return k; }
  few(f) { return this.side(2, f) < this.side(1, f) ? 2 : 1; } // el equipo con menos gente; a igualdad, el azul
  cap() { return Math.ceil(this.players.size / 2); } // cuántas personas caben en un equipo: con bots de sobra para el otro, todas pueden ir juntas
  openPick() { // antes de la ronda cada cual elige bando
    this.phase = 'pick'; this.pickEnds = this.endsAt = this.now() + PICK_TIME; this.readyAt = 0; this.dyns = []; this.power = this.train = this.dark = null; for (const p of this.players.values()) { p.dead = true; p.want = null; p.team = 0; } this.cast({ t: 'round', phase: 'pick', map: this.map, round: this.round, endsAt: this.endsAt, mode: this.mode, ...this.rivals(), ...this.picks() });
  }
  picks() { return { cap: this.cap(), picks: this.humans().filter(p => p.want !== null).map(p => [p.id, p.want]) }; }
  pick(p, m) { // o: 1, azul; 2, rojo; 0, donde falte gente. Se puede cambiar mientras quede tiempo
    if (this.phase !== 'pick' || ![0, 1, 2].includes(m.o) || p.want === m.o) return; if (m.o && this.humans().filter(q => q !== p && q.want === m.o).length >= this.cap()) return; p.want = m.o; p.wantAt = this.now(); this.pollPick();
  }
  pollPick() { const all = this.humans().every(p => p.want !== null), t = this.now(); this.readyAt = all ? this.readyAt || t : 0; this.endsAt = all ? Math.min(this.pickEnds, this.readyAt + VOTED_TIME) : this.pickEnds; this.cast({ t: 'picks', endsAt: this.endsAt, all: all ? 1 : 0, ...this.picks() }); }
  deal() { // reparte: cada persona donde ha pedido, quien no ha pedido donde falte gente y los bots para igualar
    const folk = this.humans(), human = p => !p.bot; for (const p of this.players.values()) p.team = !p.bot && p.want || 0; for (const n of [1, 2]) while (this.side(n) > this.cap()) folk.filter(p => p.team === n).sort((a, b) => b.wantAt - a.wantAt)[0].team = 3 - n; /* se ha ido alguien y ya no caben: cambia quien eligió después */
    for (const p of folk) if (!p.team) p.team = this.few(human); for (const p of this.players.values()) if (p.bot) p.team = this.few();
    let far = -1; for (const a of SPAWNS) for (const b of SPAWNS) { const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + this.random(); if (d > far) { far = d; this.homes = [null, a, b]; } } /* cada equipo empieza en una punta del mapa */
  }
  winner() { const [, a, b] = this.points; return a === b ? 0 : a > b ? 1 : 2; }

  get rules() { return MODES[this.mode]; }
  has(p, k) { return !!p.power && p.power.k === k && p.power.until > this.now(); }
  humans() { return [...this.players.values()].filter(p => !p.bot); }
  send(p, m) { if (p.send) p.send(JSON.stringify(m)); }
  // Chat escrito: lo lee toda la sala. Quien escribe demasiado seguido tiene que esperar.
  say(p, m) {
    const t = this.now(); if (typeof m.x !== 'string' || !m.x) return; p.words = Math.min(CHAT.max, (p.words ?? CHAT.max) + (t - (p.saidAt ?? t)) / CHAT.per); p.saidAt = t; if (p.words < 1) { p.send?.(JSON.stringify({ t: 'hush' })); return; } const x = mild(m.x).slice(0, CHAT.len); if (!x) return; p.words--; this.cast({ t: 'say', id: p.id, x }); /* se filtra después de mirar si escribe demasiado, para que nadie cargue el servidor */
  }
  cast(m, except) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.send && p !== except) p.send(s); }

  // ---------- jugadores ----------
  add({ name, char, send, bot = false, prof = null }) { // prof: su colección (server/profiles.js)
    const used = new Set([...this.players.values()].map(p => p.name)); let n = name; for (let i = 2; used.has(n); i++) n = `${name.slice(0, 11)} ${i}`;
    const p = { id: this.nextId++, name: n, char, prof, dance: bot ? Math.floor(this.random() * DANCES.length) : prof?.dance || 0, knife: bot ? this.nextId % 3 ? 0 : 1 + this.nextId / 3 % (KNIVES.length - 1) : prof?.knife || 0 /* uno de cada tres bots lleva uno raro */, bot, send, body: { p: [0, 0, 0], v: [0, 0, 0], ground: true }, yaw: 0, pitch: 0, flags: 1, weapon: 1, hp: MAX_HP, dead: true, respawnAt: 0, fell: 0, choice: 1 /* en el sandbox: si no elige, el revólver */, life: 0, k: 0, d: 0, ping: 0, joined: this.now(), hist: [], cool: 0, reloadEnd: 0, last: this.now(), budget: 1, H: CHARACTERS[char].height, st: 0, mk: 0, mkT: 0, nem: 0, team: 0, want: null, wantAt: 0, dyn: 0, dynAt: 0, dynCool: 0, kickCool: 0, power: null, boost: null, stat: {}, gun: 0, two: 0, rung: this.steps && this.players.size ? Math.min(...[...this.players.values()].map(q => q.rung)) : 0 /* en la carrera, quien llega tarde empieza con el último */, charge: 0, stun: 0, unstun: 0, lunge: null, stab: null, lookAt: 0, mag: WEAPONS.map(() => 0), res: WEAPONS.map(() => 0) };
    if (!this.active && !bot) { this.active = true; if (this.voting) this.openVote(); else this.startRound(); }
    this.players.set(p.id, p); if (bot) { p.ai = new Bot(this, p); this.withBots = true; } if (this.rules.teams && this.phase !== 'vote' && this.phase !== 'pick') p.team = this.few(); this.balance(); if (this.phase === 'pick') { if (!bot) { this.pickEnds = Math.max(this.pickEnds, this.now() + 8); this.pollPick(); } } else if (this.phase !== 'vote') this.arrive(p); else if (!bot) { this.voteEnds = Math.max(this.voteEnds, this.now() + 8); this.poll(); } /* quien llega al final también vota */ this.roster(); return p;
  }
  remove(p) { if (!this.players.delete(p.id)) return; if (this.phase === 'play') this.pay(p, -1); this.shut(p.id); this.votes.delete(p.id); this.cast({ t: 'left', id: p.id, name: p.name }); if (!p.bot) { if (this.humans().length) { this.balance(); if (this.phase === 'vote') this.poll(); else if (this.phase === 'pick') this.pollPick(); } else { for (const b of [...this.players.values()]) this.players.delete(b.id); this.active = false; this.bots = 0; this.level = this.fixed.level || 'normal'; } } this.roster(); }
  balance() { // tantos bots como se hayan votado, sin quitar sitio a las personas; los fijados al arrancar solo rellenan huecos
    const all = [...this.players.values()], bots = all.filter(p => p.bot), people = all.length - bots.length, want = Math.max(0, this.fixed.bots ? this.minPlayers - people : Math.min(this.bots, MAX_PLAYERS - people));
    for (let i = bots.length; i > want; i--) { const big = 3 - this.few(), b = bots.sort((a, c) => (this.rules.teams ? (c.team === big) - (a.team === big) : 0) || a.k - c.k).shift(); this.players.delete(b.id); this.cast({ t: 'left', id: b.id, name: b.name, bot: 1 }); }
    if (bots.length < want && !this.filling) { this.filling = true; for (let i = bots.length; i < want; i++) { const used = new Set([...this.players.values()].map(p => p.name)), free = BOT_NAMES.filter(n => !used.has(n)); this.add({ name: free[Math.floor(this.random() * free.length)] || 'Bot', char: MASKS[Math.floor(this.random() * MASKS.length)], bot: true }); } this.filling = false; }
  }
  dress(p) { if (!p.prof) return; p.dance = p.prof.dance; p.knife = p.prof.knife || 0; if (p.char !== p.prof.skin) { p.char = p.prof.skin; p.H = CHARACTERS[p.char].height; } } // lo que se cambia entre rondas
  pay(p, i) { // puntos de la ronda; i: su puesto, o -1 si se va antes de acabar. Quien no ha peleado no cobra
    if (!p.prof || !this.profiles || (!p.k && !p.d)) return; const s = p.stat, l = [['Jugar', Math.floor(Math.max(0, this.now() - p.joined) / 60 * POINTS.minute)], ['Bajas', Math.min(POINTS.kills, (s.real || 0) * POINTS.kill + (s.bots || 0) * POINTS.bot)]]; if (p.k > 0 && this.players.size > 1 && i >= 0 && i < 3) l.push(i ? ['Podio', POINTS.podium] : ['Victoria', POINTS.win]);
    const day = this.profiles.daily(p.prof); if (day) l.push(['Racha', day]); // la primera ronda del día
    const got = l.reduce((a, x) => a + x[1], 0); this.profiles.pay(p.prof, got); this.send(p, { t: 'pts', got, l: l.filter(x => x[1]), pts: p.prof.pts, day: p.prof.day, run: p.prof.run, seal: this.profiles.seal?.(p.prof) });
  }
  roster() { this.cast({ t: 'roster', l: this.list() }); }
  list() { return [...this.players.values()].map(p => [p.id, p.name, p.char, p.bot ? 1 : 0, p.k, p.d, Math.round(p.ping), this.steps ? p.rung : null, p.knife, p.team, this.num(p)]); }
  num(p) { return p.char === FOUNDER.n && p.prof?.num || 0; } // el número de las primeras cuentas, si lleva su skin
  welcome(p) { return { t: 'welcome', v: BUILD, map: this.map, vote: this.voting ? 1 : 0, dark: this.dark, ...(this.phase === 'vote' ? this.ballots() : this.phase === 'pick' ? this.picks() : null), points: this.points, wheel: this.wheel, mode: this.mode, ...this.rivals(), off: this.barrels.filter(b => !b.on).map(b => b.id), dyns: this.dyns.map(d => this.dynMsg(d)), ...this.floor(), power: this.power, id: p.id, now: this.now(), phase: this.phase, round: this.round, endsAt: this.endsAt, steps: this.steps, train: this.train, l: this.list(), items: this.items.filter(i => i.at > this.now()).map(i => i.id), final: this.phase === 'end' ? this.final : null, awards: this.phase === 'end' ? this.awards : null, win: this.phase === 'end' ? this.won : null }; }

  floor() { return { guns: [...this.guns.values()].map(g => [g.n, g.w, g.p, g.mag, g.two]), mines: this.mines.map(m => this.mineMsg(m)), fires: this.fires.map(z => this.fireMsg(z)), gobs: this.pack.l.map(x => this.pack.msg(x)), gas: [...this.gas.l.values()].map(x => this.gas.msg(x)), portals: this.portals.map(wire), traps: this.traps.l.map(x => this.traps.msg(x)) }; }

  spawn(p) {
    const T = this.rules.teams, home = T && this.homes?.[p.team]; if (T && p.bot && !home) { const o = 3 - p.team; if (this.side(p.team) > this.side(o) + 1) { p.team = o; this.roster(); } } // si un equipo se queda corto, un bot del otro se cambia al reaparecer
    let best = null, score = -Infinity; for (const s of SPAWNS) {
      let foe = 60, mate = 30, any = 99; for (const o of this.players.values()) if (o !== p && !o.dead) { const l = Math.hypot(o.body.p[0] - s[0], o.body.p[1] - s[1], o.body.p[2] - s[2]); any = Math.min(any, l); if (T && o.team === p.team) mate = Math.min(mate, l); else foe = Math.min(foe, l); }
      const d = home ? -Math.hypot(s[0] - home[0], s[1] - home[1], s[2] - home[2]) - (any < 1.2 ? 200 : 0) : Math.min(foe, 24) + this.random() * 9 - (T ? mate * .25 + (any < 1.2 ? 40 : 0) : 0); if (d > score) { score = d; best = s; } // lejos de los rivales y, por equipos, cerca de los suyos
    }
    p.body.p = best.slice(0, 3); p.body.v = [0, 0, 0]; p.body.ground = true; p.yaw = best.length > 3 ? best[3] : Math.abs(best[2]) < 6 ? (this.random() < .5 ? 0 : Math.PI) : Math.atan2(best[0] + .4, best[2]); p.pitch = 0;
    p.dead = false; p.hp = MAX_HP; p.life++; p.shield = this.now() + SPAWN_SHIELD; p.hist = []; p.reloadEnd = 0; p.budget = 1; p.weapon = this.rules.melee || this.rules.bare ? 0 : 1; p.gun = p.two = p.charge = p.stun = p.unstun = p.hen = p.unhen = p.blind = 0; p.lunge = p.stab = p.lob = p.burning = p.hook = null; p.fireAt = p.wet = p.held = p.unheld = 0; p.pusher = null; p.hurtBy = null; p.flags = 1; p.power = null; p.boost = null; p.st = 0; p.mk = 0;
    const none = this.rules.melee || this.rules.bare; p.mag = WEAPONS.map(w => none || w.found ? 0 : w.mag || 0); p.res = WEAPONS.map(w => none ? 0 : w.reserve || 0); p.dyn = this.rules.melee ? 0 : this.rules.dyn ? DYNAMITE.max : DYNAMITE.start; if (this.rules.choose && p.bot) { const l = wheel(); p.choice = l[Math.floor(this.random() * l.length)]; } if (this.rules.given) this.arm(p); if (p.ai) p.ai.reset();
    this.cast({ t: 'spawn', id: p.id, p: p.body.p, y: r3(p.yaw), life: p.life, w: p.weapon }); this.ammo(p);
  }
  ammo(p) { this.send(p, { t: 'ammo', mag: p.mag.map(r2), res: p.res, d: p.dyn, g: p.gun, two: p.two, ...(this.steps && { r: p.rung }), ...(this.rules.choose && { c: p.choice }) }); }

  // ---------- mensajes del cliente ----------
  onState(p, m) {
    if (p.dead || m.l !== p.life || !finite(m.p) || !finite(m.v) || !Number.isFinite(m.y) || !Number.isFinite(m.x)) return;
    const t = this.now(), dt = Math.min(.5, t - p.last), o = p.body.p; if (p.held > t) { if (Math.hypot(...m.p.map((v, i) => v - o[i])) > .6 && (!p.fix || t - p.fix > .25)) { p.fix = t; this.send(p, { t: 'fix', p: o, life: p.life }); } m.p = o.slice(); m.v = [0, 0, 0]; m.g = 0; } /* en un cepo solo se puede mirar y disparar */ const d = Math.hypot(m.p[0] - o[0], m.p[2] - o[2]); p.last = t;
    const extra = p.boost && t < p.boost.until ? p.boost.v : 0, run = SLIDE.top * (p.power?.k === 'turbo' && t < p.power.until + .5 ? POWER.speed : 1) * (WEAPONS[p.weapon].run || 1);
    p.budget = Math.min(3.2 + extra * .35, p.budget + dt * (run + .8 + extra)); const low = !!(m.f & 8), from = [...o], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] + .85 - b[1], a[2] - b[2]), gate = m.g && t - (p.gateAt || 0) > .08 ? this.gates.find(A => dist(o, A.p) < 3 && dist(m.p, A.to.p) < 3) : null; if (gate) p.gateAt = t; // margen de distancia, contando deslizamientos y paredes: impide teletransportes y velocidad extra
    if ((!gate && (d > p.budget + .3 || Math.abs(m.p[1] - o[1]) > 4)) || blocked(m.p[0], m.p[1] + .05, m.p[2], MOVE.hw - .06, (low ? MOVE.low : MOVE.h) - .1)) { if (!p.fix || t - p.fix > .25) { p.fix = t; this.send(p, { t: 'fix', p: o, life: p.life }); } return; }
    if (!gate) p.budget -= d; p.body.p = m.p.slice(); p.body.v = m.v.map(v => Math.max(-30, Math.min(30, v))); p.yaw = m.y % (Math.PI * 2); p.pitch = Math.max(-1.55, Math.min(1.55, m.x)); p.flags = m.f & 3 | (m.f & 4 ? 32 : 0) | (m.f & 120) << 9 | (p.hen > t ? HEN : 0) | (WEAPONS[p.weapon].jet && !(p.stun > t) ? (m.f & (p.mag[p.weapon] > 0 && !(p.hen > t) ? 3968 : 3840)) << 16 : 0); if (p.flags & JET) p.shield = Math.min(p.shield, t + .5); /* las cuatro posturas de POSE */ if (m.f & 4) p.dance = Number.isInteger(m.n) && DANCES[m.n] && owns(p.prof?.own || [], 'd' + m.n) ? m.n : p.prof?.dance || 0; if (gate) this.crossed(p, gate, from, t, p);
    if (WEAPONS[m.w] && m.w !== p.weapon && this.owns(p, m.w)) { p.weapon = m.w; p.reloadEnd = 0; p.charge = 0; p.lunge = p.stab = null; }
  }
  hold(p, on) { const A = WEAPONS[p.weapon]; p.charge = on && !p.dead && (A.charge || A.spin) ? p.charge || this.now() : 0; } // está cargando el atraviesamuros o girando los cañones
  recoil(p, v) { p.boost = { v: Math.max(v, p.boost && this.now() < p.boost.until ? p.boost.v : 0), until: this.now() + 1.1 }; }
  startReload(p) { const w = WEAPONS[p.weapon]; if (p.dead || p.reloadEnd || !w.mag || w.jet || p.mag[p.weapon] >= w.mag || p.res[p.weapon] <= 0) return; p.reloadEnd = this.now() + (w.reload || RELOAD); p.reloadW = p.weapon; this.cast({ t: 'reload', id: p.id, w: p.weapon }, p); }
  fire(p, m) {
    const w = p.weapon, W = WEAPONS[w], t = this.now(), two = !!W.pair || !!W.dual && !!p.two, H = W.lunge || W.stab, big = !!H && !!m.h; if (p.dead || this.phase !== 'play' || m.w !== w || W.jet || !this.owns(p, w)) return;
    if (W.gas && m.h) { if (t < (p.sparkAt || 0) || p.stun > t || p.hen > t) return; p.sparkAt = t + .4; p.shield = 0; const y = Number.isFinite(m.y) ? m.y : p.yaw; this.cast({ t: 'shot', id: p.id, w, o: p.body.p.map((v, i) => r3(v + (i === 1 ? eyeOf(p.flags) : 0))), y: r3(y), x: r3(p.pitch), s: 1, mv: 0, h: 1 }, p); this.gas.spark(p, y, t); return; } // chispazo
    if (t < p.cool - (W.auto ? .14 : .06) || p.stun > t || p.hen > t || p.reloadEnd || (W.mag && p.mag[w] <= 0) || (W.charge && (!p.charge || t - p.charge < W.charge * .8))) return this.ammo(p);
    p.cool = Math.max(t, p.cool) + (big ? H.cd : W.cd * (two && W.dual ? DUAL.cd : 1)); p.charge = W.charge ? 0 : p.charge; if (W.mag) p.mag[w]--; if (W.kick) this.recoil(p, W.kick); if (W.dash) this.recoil(p, big ? W.lunge.dash : W.dash); p.shield = 0; p.flags &= ~32;
    const eye = [p.body.p[0], p.body.p[1] + eyeOf(p.flags), p.body.p[2]], o = finite(m.o) && Math.hypot(m.o[0] - eye[0], m.o[1] - eye[1], m.o[2] - eye[2]) < 1.3 ? m.o : eye;
    const yaw = Number.isFinite(m.y) ? m.y : p.yaw, pitch = Number.isFinite(m.x) ? Math.max(-1.55, Math.min(1.55, m.x)) : p.pitch, seed = (m.s >>> 0) || 1, moving = !!m.mv;
    const view = p.bot ? t : Math.max(t - .45, Math.min(t, Number.isFinite(m.rt) ? m.rt : t)); // instante que veía el tirador
    if (!W.blade && !W.quiet && w !== ARM.mina && w) p.loud = t; this.cast({ t: 'shot', id: p.id, w, o: o.map(r3), y: r3(yaw), x: r3(pitch), s: seed, mv: moving ? 1 : 0, ...(two && { two: 1 }), ...((big || (W.portal && m.h)) && { h: 1 }) }, p);
    if (W.portal) { const g = place(o, aimDir(yaw, pitch), this.portals, this.barrels.map(b => b.on ? barrelBox(b.p) : null), { id: p.id, k: m.h ? 1 : 0 }); if (g) this.open(g); return; }
    if (W.hook) { if (p.held > t) return; const h = hookSpot(o, aimDir(yaw, pitch), W.range); if (!h) return; p.hook = { until: t + HOOK.time }; p.boost = { v: HOOK.speed + 2, until: t + HOOK.time + 1 }; this.cast({ t: 'hook', id: p.id, p: h.at.map(r3), until: p.hook.until }, p); return; }
    if (W.gas) { this.gas.spray(p, o, yaw, pitch, seed, t); return; }
    if (W.wait) { p.lob = { at: t + W.wait, w, yaw, pitch }; if (this.random() < GOBLIN.nip[0]) { p.lob.nip = t + GOBLIN.nip[2]; this.cast({ t: 'nip', id: p.id }); } return; }
    if (W.shell) { this.fly(p, W.shell, launch(p.body.p, yaw, pitch, W.speed, W.up, eyeOf(p.flags)), { w, g: W.g }); return; } if (w === ARM.mina || w === ARM.cepo) { if (!(w === ARM.mina ? this.plant(p, o, yaw, pitch) : this.traps.set(p, o, aimDir(yaw, pitch)))) p.mag[w]++; if (p.mag[w] <= 0 && !this.rules.given) { p.gun = 0; p.weapon = this.rules.bare ? 0 : 1; } return this.ammo(p); }
    if (big && W.lunge) { p.lunge = { until: t + W.lunge.time, hit: new Set(), yaw, pitch }; return; } if (big) { p.stab = { at: t + W.stab.wait, lag: t - view }; return; }
    this.strike(p, { w, o, yaw, pitch, view, seed, moving, two });
  }
  lob(p, t) { // saca un goblin del cubo: a veces le muerde la mano (nunca lo mata) y luego sale volando hacia donde se mire
    const L = p.lob, W = WEAPONS[L.w]; if (p.dead || p.stun > t || p.hen > t) { p.lob = null; return; } if (L.nip && t >= L.nip) { L.nip = 0; const d = Math.min(GOBLIN.nip[1], p.hp - 1); if (d > 0) this.damage(p, p, d, { w: L.w, at: [r2(p.body.p[0]), r2(p.body.p[1] + 1.2), r2(p.body.p[2])] }); }
    if (t < L.at) return; p.lob = null; this.fly(p, W.shell, launch(p.body.p, p.yaw, p.pitch, W.speed, W.up, eyeOf(p.flags)), { w: L.w, g: W.g });
  }
  thrust(p, t) { // la cuchillada fuerte: llega un poco después, hacia donde se mire entonces
    const s = p.stab; if (p.dead || p.weapon !== 0 || p.stun > t || p.hen > t) { p.stab = null; return; } if (t < s.at) return; p.stab = null; this.strike(p, { w: 0, o: [p.body.p[0], p.body.p[1] + eyeOf(p.flags), p.body.p[2]], yaw: p.yaw, pitch: p.pitch, view: t - s.lag, big: true });
  }
  inspect(p) { const t = this.now(); if (p.dead || p.weapon !== 0 || t < p.lookAt) return; p.lookAt = t + .5; this.cast({ t: 'look', id: p.id }, p); } // luce el cuchillo: lo ven los demás
  strike(p, { w, o, yaw, pitch, view, seed, moving, two, big }) { // a quién le da un disparo o un tajo, y cuánto
    const W = big ? { ...WEAPONS[w], ...WEAPONS[w].stab } : WEAPONS[w];
    const span = trainSpan(this.train, view), solid = [span && [TRAIN.x0, TRAIN.y0, span.z0, TRAIN.x1, TRAIN.y1, span.z1], ...this.barrels.map(b => b.on ? barrelBox(b.p) : null), ...this.mines.map(m => m.on ? null : mineBox(m)), ...this.pack.boxes(p, view), ...this.traps.boxes()], nb = this.barrels.length, imps = new Map(), bug = (i, d) => { const m = i - 1 - nb, x = this.pack.l[m - this.mines.length]; if (x) imps.set(x, (imps.get(x) || 0) + d); else if (m < this.mines.length) pops.add(this.mines[m]); else { const c = this.traps.l[m - this.mines.length - this.pack.l.length]; steel.set(c, (steel.get(c) || 0) + d); } } /* detrás de los bidones van las minas, los goblins y los cepos */, steel = new Map(), pops = new Set(), hits = new Map(), bars = new Map(), hs = this.rules.head || 1, mult = this.has(p, 'furia') ? POWER.dmg : 1;
    const sparks = SPARKS.has(W.id), dirs = w === 0 || W.blade ? (W.blade ? [0, -.18, .18, -.36, .36] : [0, -.16, .16]).map(a => [-Math.sin(yaw + a) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw + a) * Math.cos(pitch)]) : pelletDirs(yaw, pitch, w, seed, moving, two);
    if (W.pierce) { // atraviesa paredes y personas: le da a todo lo que haya en la línea
      let from = o, d = dirs[0], left = W.range; for (let n = 0; n < PORTAL.legs && left > 0; n++) { // si por el camino hay un portal, sigue por el otro lado
        const g = nextGate(from, d, left, this.gates), max = g ? g.t : left, a = from, f = d;
        for (const q of this.players.values()) { if (q === p || q.dead || hits.has(q) || this.mates(p, q)) continue; const at = this.rewind(q, view), h = rayPlayer(a, f, at, at[3], max, hs); if (h) hits.set(q, { dmg: W.dmg, head: h.head, n: 1, at: a.map((v, i) => r2(v + f[i] * h.t)), d: f }); }
        solid.forEach((b, i) => { if (!i || !b || !rayBox(a, f, b, max)) return; if (i <= nb) bars.set(i - 1, W.dmg); else bug(i, W.dmg); }); this.gas.ray(a, f, max, p.id); if (!g) break; from = g.o; d = g.d; left -= g.t;
      }
    } else for (const dir of dirs) {
      let from = o, d = dir, run = 0, wall = null, best = null, who = null;
      for (const L of legs(o, dir, W.range, this.gates, solid)) { ({ o: from, d, t0: run, hit: wall } = L); for (const q of this.players.values()) { if (q === p || q.dead || this.mates(p, q)) continue; const at = this.rewind(q, view), h = rayPlayer(from, d, at, at[3], best ? best.t : L.len, hs); if (h) { best = h; who = q; } } if (sparks) this.gas.ray(from, d, best ? best.t : L.len, p.id, W.burn ? .9 : 0); if (best) break; } // de portal en portal
      if (!best && wall?.i > nb) bug(wall.i, W.stun ? 99 : W.dmg); else if (!best && wall?.i > 0 && ((w && !W.blade) || !bars.size)) bars.set(wall.i - 1, (bars.get(wall.i - 1) || 0) + W.dmg);
      if (!best || (w === 0 && hits.size) || (W.blade && hits.has(who))) continue; let dmg = W.dmg * mult * (best.head ? W.head : 1); if (w && this.rules.oneshot && !W.stun) dmg = MAX_HP; else if (W.far) { const k = Math.max(0, Math.min(1, (run + best.t - W.near) / (W.far - W.near))); dmg *= 1 - k * (1 - W.farK); }
      const h = hits.get(who) || { dmg: 0, head: false, n: 0, at: from.map((v, i) => r2(v + d[i] * best.t)), d }; h.dmg += dmg; h.head ||= best.head; h.n++; hits.set(who, h);
    }
    for (const [q, h] of hits) this.damage(q, p, Math.round(h.dmg), { w, head: h.head, at: h.at, dir: h.d, knock: (W.knock || 0) * h.n, stun: W.stun, burn: W.burn, ...(W.push && { push: [-Math.sin(yaw) * W.push[0], W.push[1], -Math.cos(yaw) * W.push[0]] }) });
    if (W.push) this.swat(p, [-Math.sin(yaw), 0, -Math.cos(yaw)], W.range + .3, 15);
    for (const [i, d] of bars) this.hurtBarrel(this.barrels[i], d, p); for (const x of pops) this.blow(x); for (const [x, d] of imps) this.pack.hurt(x, d); for (const [x, d] of steel) this.traps.hurt(x, d);
  }
  slash(p, t) { // la embestida de la catana corta a todo el que se cruza por el camino
    const L = p.lunge, B = WEAPONS[ARM.katana].lunge; if (t > L.until || p.weapon !== ARM.katana) { p.lunge = null; return; } const o = p.body.p, f = [-Math.sin(L.yaw), 0, -Math.cos(L.yaw)];
    for (const x of this.pack.near([o[0], o[1] + .5, o[2]], B.reach, x => this.pack.foe(x, p))) this.pack.hurt(x, 99); for (const q of [...this.players.values()]) { if (q === p || q.dead || L.hit.has(q.id) || this.mates(p, q)) continue; const a = q.body.p, dx = a[0] - o[0], dz = a[2] - o[2], d = Math.hypot(dx, dz); if (d > B.reach || Math.abs(a[1] - o[1]) > 1.6 || (d > .7 && (dx * f[0] + dz * f[2]) / d < .25) || !clear([o[0], o[1] + 1.1, o[2]], [a[0], a[1] + 1.1, a[2]])) continue; L.hit.add(q.id); this.damage(q, p, B.dmg * (this.has(p, 'furia') ? POWER.dmg : 1), { w: ARM.katana, at: [r2(a[0]), r2(a[1] + 1.1), r2(a[2])], dir: f, knock: 4 }); }
  }

  // ---------- patada, dinamita y bidones ----------
  kick(p, m) { // empuja a quien tengas delante; también devuelve la dinamita
    const t = this.now(); if (p.dead || this.phase !== 'play' || p.stun > t || t < p.kickCool - .06 || p.hen > t) return; p.kickCool = Math.max(t, p.kickCool) + KICK.cd; p.shield = 0; p.flags &= ~32; if (Number.isFinite(m.y)) p.yaw = m.y % (Math.PI * 2);
    const view = p.bot ? t : Math.max(t - .45, Math.min(t, Number.isFinite(m.rt) ? m.rt : t)), f = [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)], o = p.body.p, from = [o[0], o[1] + 1, o[2]]; this.cast({ t: 'kick', id: p.id, y: r3(p.yaw) }, p);
    this.pack.shake(p); const reach = (q, r, c) => { const dx = q[0] - o[0], dz = q[2] - o[2], d = Math.hypot(dx, dz); return d < r && Math.abs(q[1] - o[1]) < 1.5 && (d < .6 || (dx * f[0] + dz * f[2]) / d > c); };
    for (const q of [...this.players.values()]) { if (q === p || q.dead || this.mates(p, q)) continue; const at = this.rewind(q, view); if (!reach(at, KICK.range, KICK.cone) || !clear(from, [at[0], at[1] + 1, at[2]])) continue; this.damage(q, p, KICK.dmg * (this.has(p, 'furia') ? POWER.dmg : 1), { w: 'kick', at: [r2(at[0]), r2(at[1] + 1), r2(at[2])], dir: f, push: [f[0] * KICK.push, KICK.up, f[2] * KICK.push] }); }
    this.swat(p, f, KICK.range + .3, 12);
    for (const b of this.barrels) if (b.on && reach(b.p, KICK.range - .3, KICK.cone)) this.hurtBarrel(b, KICK.dmg, p);
  }
  swat(p, f, r, v) { // devuelve la dinamita que haya delante, de una patada o con el bate
    const t = this.now(), o = p.body.p; for (const x of this.pack.near([o[0] + f[0] * r * .55, o[1] + .5, o[2] + f[2] * r * .55], r * .75, x => this.pack.foe(x, p))) this.pack.hurt(x, 99); for (const d of this.dyns) { const dx = d.b.p[0] - o[0], dz = d.b.p[2] - o[2], l = Math.hypot(dx, dz); if (l > r || Math.abs(d.b.p[1] - o[1]) > 1.9 || (l > .6 && (dx * f[0] + dz * f[2]) / l < .2)) continue; d.b = { p: d.b.p.map(r3), v: [r3(f[0] * v), 4.6, r3(f[2] * v)], n: 0 }; d.b.p[1] = r3(d.b.p[1] + .05); d.t0 = t; d.by = p.id; d.boom = Math.max(d.boom, t + .6); this.cast(this.dynMsg(d)); }
  }
  dynMsg(d) { return { t: 'dyn', n: d.id, id: d.by, p: d.b.p, v: d.b.v, s: d.b.n, t0: d.t0, boom: d.boom }; }
  toss(p, m) {
    const t = this.now(); if (p.dead || this.phase !== 'play' || p.dyn <= 0 || p.stun > t || p.hen > t || t < p.dynCool - .06) return this.ammo(p); p.dynCool = Math.max(t, p.dynCool) + DYNAMITE.cd; if (p.dyn === DYNAMITE.max) p.dynAt = t + DYNAMITE.regen; p.dyn--; p.shield = 0; p.flags &= ~32;
    const yaw = Number.isFinite(m.y) ? m.y : p.yaw, pitch = Number.isFinite(m.x) ? Math.max(-1.55, Math.min(1.55, m.x)) : p.pitch, b = throwBody(p.body.p, yaw, pitch, p.body.v, eyeOf(p.flags)); b.p = b.p.map(r3); b.v = b.v.map(r3);
    const d = { id: this.nextDyn++, by: p.id, b, t0: t, boom: t + DYNAMITE.fuse }; this.dyns.push(d); this.cast(this.dynMsg(d)); this.ammo(p);
  }
  hurtBarrel(b, dmg, by) { if (!b.on || this.phase !== 'play') return; b.hp -= dmg; b.by = by; if (b.hp <= 0) this.burst(b); }
  burst(b) { b.on = false; b.fuse = 0; b.at = this.now() + BARREL.respawn; this.explode([b.p[0], b.p[1] + .5, b.p[2]], b.by, 'bar', { b: b.id }); }
  explode(c, by, kind, more) {
    const B = BLAST[kind], t = this.now(), self = B.self ?? BLAST.self; if (by && !this.players.has(by.id)) by = null; this.cast({ t: 'boom', k: kind, p: c.map(r2), id: by ? by.id : 0, ...more });
    for (const q of [...this.players.values()]) { if (q.dead) continue; const p = q.body.p, f = blastAt(c, p, B, eyeOf(q.flags)); if (!f) continue; const dir = [p[0] - c[0], p[1] + .9 - c[1], p[2] - c[2]], l = Math.hypot(...dir) || 1; this.damage(q, by, Math.round(B.dmg * f * (q === by ? self : 1)), { w: 'boom', kind, at: [r2(p[0]), r2(p[1] + 1), r2(p[2])], dir: dir.map(v => v / l), push: shove(c, p, B.push * (.45 + .55 * f) * (q === by && B.jump || 1)) }); }
    for (const b of this.barrels) if (b.on && !b.fuse && Math.hypot(b.p[0] - c[0], b.p[1] + .5 - c[1], b.p[2] - c[2]) < B.r * .75) { b.fuse = t + BARREL.chain; b.by = by; }
    for (const d of this.dyns) if (Math.hypot(...d.b.p.map((v, i) => v - c[i])) < B.r * .7) d.boom = Math.min(d.boom, t + .12);
    for (const x of [...this.pack.l]) if (Math.hypot(...x.b.p.map((v, i) => v - c[i])) < B.r * .8) this.pack.hurt(x, 99);
    for (const m of this.mines) if (!m.boom && Math.hypot(...m.p.map((v, i) => v - c[i])) < B.r * .7) m.boom = t + .12; this.gas.around(c, B.r * .7, by ? by.id : 0, 2.6); this.traps.around(c, B.r * .6);
  }
  explosives(t, span) {
    for (const d of [...this.dyns]) { while (d.t0 + (d.b.n + 1) * STEP <= t) { d.b.gates = this.gates; stepToss(d.b, this.rules.gravity); if (d.b.tp) { d.b.tp = null; this.cast(this.dynMsg(d)); } } const [x, y, z] = d.b.p, hit = span && x > TRAIN.x0 && x < TRAIN.x1 && y < TRAIN.y1 && z > span.z0 && z < span.z1; if (t < d.boom && !hit) continue; this.dyns.splice(this.dyns.indexOf(d), 1); this.explode(d.b.p, this.players.get(d.by) || null, 'dyn', { n: d.id }); }
    for (const b of this.barrels) { if (b.on && b.fuse && t >= b.fuse) this.burst(b); else if (!b.on && t >= b.at && ![...this.players.values()].some(p => !p.dead && Math.hypot(p.body.p[0] - b.p[0], p.body.p[2] - b.p[2]) < 1)) { b.on = true; b.hp = BARREL.hp; this.cast({ t: 'barrel', b: b.id }); } }
  }
  rewind(q, t) { // dónde estaba alguien y cuánto medía: [x, y, z, alto]
    const h = q.hist, now = [...q.body.p, tall(q.H, q.flags)]; if (!h.length || t >= h[h.length - 1][0]) return now; for (let i = h.length - 1; i > 0; i--) { const a = h[i - 1], b = h[i]; if (a[0] <= t) { const k = (t - a[0]) / (b[0] - a[0] || 1); return [0, 1, 2, 3].map(j => a[1][j] + (b[1][j] - a[1][j]) * k); } } return h[0][1]; }

  damage(q, by, dmg, { w, head, at, dir, knock = 0, train, push, kind, stun, burn, hen }) {
    const t = this.now(); if (q.dead || this.phase !== 'play' || (q.shield > t && !train) || this.mates(q, by)) return;
    dmg = Math.round(dmg); q.hp -= dmg; if (stun && q.hp > 0 && t > q.unstun) { q.stun = t + stun; q.unstun = q.stun + STUN.safe; q.charge = 0; q.reloadEnd = 0; this.cast({ t: 'stun', id: q.id, until: q.stun }); } if (hen && q.hp > 0 && t > q.unhen) this.fowl(q, t + hen); if (burn && by && q.hp > 0) q.burning = { by: by.id, w, until: t + burn.time, at: Math.max(q.burning?.at || 0, t + burn.every) }; if (by && by !== q) { q.pusher = { id: by.id, at: t, w }; q.hurtBy = by.id; }
    const imp = push ? push.map(r2) : dir ? [r2(dir[0] * knock), r2(Math.min(2.6, .35 * knock)), r2(dir[2] * knock)] : [0, 0, 0]; if (q.bot && dir) { imp.forEach((v, i) => q.body.v[i] += v); if (push) q.body.ground = false; } if (push) q.boost = { v: Math.hypot(...push), until: t + 1.3 };
    this.cast({ t: 'hit', v: q.id, a: by ? by.id : 0, d: dmg, h: head ? 1 : 0, w, at, imp, hp: Math.max(0, q.hp) }); if (q.ai && by) q.ai.alert(by); if (q.wet > t && q.hp > 0 && this.gas.hot(w, kind, burn)) return this.gas.flare(q, by, t);
    if (q.hp <= 0) this.kill(q, by, { w, head, dir, train, kind });
  }
  fowl(q, until) { // lo convierte en gallina: pequeña, sin armas y aleteando
    q.hen = until; q.unhen = until + FOWL.safe; q.flags |= HEN; q.charge = q.reloadEnd = 0; q.lunge = q.stab = null; this.unhook(q); this.cast({ t: 'hen', id: q.id, until });
  }
  kill(q, by, { w, head, dir, train, kind }) {
    const t = this.now(); q.dead = true; q.hp = 0; q.d++; q.fell = t; q.respawnAt = t + (this.rules.choose && !q.bot ? CHOOSE.time : RESPAWN_TIME); q.reloadEnd = 0; q.charge = q.stun = q.held = 0; q.lunge = q.stab = q.lob = q.burning = q.hook = null; this.dropGun(q, w === 'fall' || w === 'lava' || !!this.rules.given); const x = { ...(kind && { e: kind }), ...(q.hen > t && { hn: 1 }) }, top = this.leader(), nemesis = by;
    if (train && q.pusher && t - q.pusher.at < 5) by = this.players.get(q.pusher.id) || null; // empujado a la vía, al vacío o a la lava: el punto es de quien lo empujó
    const own = train && !by && !(q.pusher && t - q.pusher.at < 5); // se ha caído, quemado o puesto delante del metro sin ayuda de nadie
    const how = w, add = (p, k) => { p.stat[k] = (p.stat[k] || 0) + 1; };
    if (by && by !== q) {
      by.k++; if (this.rules.teams) this.points[by.team]++; by.st++; by.mk = t - by.mkT < 4.5 ? by.mk + 1 : 1; by.mkT = t; by.stat.streak = Math.max(by.stat.streak || 0, by.st); { const c = q.bot ? 'bots' : 'real'; by.stat[c] = (by.stat[c] || 0) + 1; } if (by.mk > 1) x.m = by.mk; if (by.st > 2) x.s = by.st; if (!this.blood) { this.blood = true; x.fb = 1; } if (by.nem === q.id) { x.rv = 1; by.nem = 0; } q.nem = by.id; if (q.st > 2) x.es = q.st;
      if (this.steps) Object.assign(x, this.climb(by, q, how, train)); if (head) add(by, 'head'); if (how === 'boom') add(by, 'boom'); if (train) add(by, 'push'); if (how === 'kick' || how === 0 || how === 'gun' || WEAPONS[how]?.blade) add(by, 'melee');
      if (top === q && this.players.size > 2) { x.rg = 1; if (!by.dead) { by.hp = Math.min(MAX_HP, by.hp + 50); if (!this.rules.melee && !this.rules.given) by.dyn = Math.min(DYNAMITE.max, by.dyn + 1); this.ammo(by); } } // derribar a quien lleva la corona da premio
    } else { if (by === q) add(q, 'self'); if (this.steps && (by === q || own) && this.slip(q)) x.dn = 1; } if (how === 'train') add(q, 'run'); q.st = 0; q.mk = 0; q.power = null;
    this.cast({ t: 'kill', k: by ? by.id : 0, v: q.id, w: how, h: head ? 1 : 0, dir: dir ? dir.map(r2) : [0, 0, 1], kk: by ? by.k : 0, vd: q.d, ...(this.steps && { r: by ? by.rung : 0, vr: q.rung }), ...(this.rules.teams && { pt: this.points }), ...x });
  }
  leader() { let a = null, tie = false; for (const p of this.players.values()) { const d = a ? this.score(p) - this.score(a) : 1; if (d > 0) { a = p; tie = false; } else if (!d) tie = true; } return a && this.score(a) > 0 && !tie ? a : null; }

  // ---------- rondas ----------
  openVote() { this.phase = 'vote'; this.votes.clear(); this.voteEnds = this.endsAt = this.now() + VOTE_TIME; this.readyAt = 0; this.dyns = []; this.power = this.train = this.dark = null; for (const p of this.players.values()) p.dead = true; this.cast({ t: 'round', phase: 'vote', round: this.round, endsAt: this.endsAt, ...this.ballots() }); }
  rivals() { return { bots: [...this.players.values()].filter(p => p.bot).length, level: this.level }; }
  ballots() { return { fixed: this.fixed, votes: [...this.votes].map(([id, v]) => [id, v.map ?? 0, v.mode ?? 0, v.time ?? 0, v.bots ?? 0, v.level ?? 0, this.voted(id) ? 1 : 0]) }; }
  voted(id) { const v = this.votes.get(id); return !!v && (!!v.ready || Object.keys(OPTIONS).every(c => this.fixed[c] || v[c] || (c === 'level' && (this.fixed.bots || v.bots) === 'no'))); } // sin bots, la dificultad da igual
  vote(p, m) { // c: map, mode, time, bots, level o ready (me da igual lo demás) · o: opción elegida. Se puede cambiar mientras quede tiempo
    if (this.phase !== 'vote' || typeof m.c !== 'string') return; const v = this.votes.get(p.id) || {};
    if (m.c === 'ready') v.ready = 1; else if (Object.hasOwn(OPTIONS, m.c) && !this.fixed[m.c] && OPTIONS[m.c](m.o)) v[m.c] = m.o; else return; this.votes.set(p.id, v); this.poll();
  }
  poll() { // avisa del recuento y acorta la espera si ya ha votado todo el mundo
    const all = this.humans().every(p => this.voted(p.id)), t = this.now(); this.readyAt = all ? this.readyAt || t : 0; this.endsAt = all ? Math.min(this.voteEnds, this.readyAt + VOTED_TIME) : this.voteEnds; this.cast({ t: 'votes', endsAt: this.endsAt, all: all ? 1 : 0, ...this.ballots() });
  }
  tally() { // gana lo más votado; los empates se deciden a suertes
    const out = {}; for (const c of Object.keys(OPTIONS)) { const n = new Map(); for (const v of this.votes.values()) if (v[c]) n.set(v[c], (n.get(v[c]) || 0) + 1); const top = Math.max(0, ...n.values()), l = [...n].filter(([, k]) => k === top).map(([o]) => o); out[c] = l[Math.floor(this.random() * l.length)] || null; } return out;
  }
  special() { if (!this.bag.length) { this.bag = Object.keys(MODES).filter(k => k !== 'normal'); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } const k = this.bag.pop(); return MODES[k].teams && this.humans().length + (this.fixed.bots === 'no' ? 0 : this.fixed.bots || this.bots) < 2 ? this.special() : k; /* sin rivales no hay equipos */ }
  startRound(plan = {}) { // elige mapa y modo; por equipos, antes de empezar se elige bando // lo que nadie ha votado cambia solo: otro mapa y una ronda normal de cada tres. Los bots se quedan como estaban
    const ids = Object.keys(MAPS), map = this.fixed.map || plan.map || (this.phase === 'vote' && this.round > 1 ? ids[(ids.indexOf(this.map) + 1) % ids.length] : this.map); for (const p of this.players.values()) p.dead = true; this.setMap(map); if (plan.bots) this.bots = plan.bots === 'no' ? 0 : plan.bots;
    this.mode = this.fixed.mode || (plan.mode === 'azar' ? this.special() : plan.mode) || (this.round % 3 === 1 ? 'normal' : this.special()); this.roundTime = this.rules.ladder ? Infinity /* la carrera acaba cuando alguien la gana */ : this.fixed.time || plan.time || ROUND_TIME;
    this.level = this.fixed.level || plan.level || this.level; this.balance(); this.withBots = this.rivals().bots > 0; if (this.rules.teams) this.openPick(); else this.kickOff();
  }
  kickOff() {
    this.points = [0, 0, 0]; this.homes = null; if (this.rules.teams) this.deal(); else for (const p of this.players.values()) p.team = 0; this.dyns = []; this.layGuns(); this.power = null; this.nextPower = this.now() + POWER.first; this.blood = false;
    this.phase = 'play'; this.endsAt = this.now() + this.roundTime; this.warned = false; this.train = this.dark = null; this.nextEvent = this.now() + (this.rules.every ? 8 : 18 + this.random() * 10);
    for (const p of this.players.values()) { this.dress(p); p.k = p.rung = 0; p.d = 0; p.joined = this.now(); p.stat = {}; p.nem = 0; } this.cast({ t: 'round', phase: 'play', map: this.map, mode: this.mode, steps: this.steps, wheel: this.wheel, points: this.points, l: this.list(), ...this.rivals(), round: this.round, endsAt: this.endsAt, ...this.floor(), off: this.items.filter(i => i.at === Infinity).map(i => i.id) }); for (const p of this.players.values()) this.arrive(p); this.homes = null; this.roster();
  }
  endRound() {
    this.phase = 'end'; this.endsAt = this.now() + (this.voting ? RESULT_TIME : END_TIME); const T = this.rules.teams, won = this.won = T ? this.winner() : null, rank = [...this.players.values()].sort((a, b) => (won ? (b.team === won) - (a.team === won) : 0) || this.score(b) - this.score(a) || b.k - a.k || a.d - b.d || a.id - b.id);
    this.final = rank.map(p => ({ id: p.id, name: p.name, char: p.char, bot: p.bot ? 1 : 0, k: p.k, d: p.d, e: p.dance, f: this.num(p), ...(T && { tm: p.team }), ...(this.steps && { r: p.rung, n: this.steps.length }) }));
    if (this.board && !this.withBots) this.board.record( /* con bots no cuenta: subir en la clasificación sería cosa de elegirlos fáciles */ rank.map((p, i) => ({ name: p.name, bot: p.bot, char: p.char, k: p.k, d: p.d, win: (T ? p.team === won : i === 0) && p.k > 0 })));
    const best = k => { const p = rank.reduce((a, b) => (b.stat[k] || 0) > (a?.stat[k] || 0) ? b : a, null); return p ? [p.name, p.stat[k]] : null; };
    this.awards = [['Puntería', 'head', 'a la cabeza'], ['Dinamitero', 'boom', 'por los aires'], ['Jefe de estación', 'push', 'de un empujón'], ['Mejor racha', 'streak', 'seguidas'], ['Cuerpo a cuerpo', 'melee', 'de cerca'], ['Carne de vía', 'run', 'bajo el metro'], ['Manazas', 'self', 'por su propia mano']].map(([title, k, text]) => { const b = best(k); return b && !(k === 'streak' && b[1] < 2) ? [title, b[0], `${b[1]} ${text}`] : null; }).filter(Boolean).slice(0, 5);
    this.pack.clear(); this.gas.clear(); this.traps.clear(); this.dyns = []; this.flying = []; this.mines = []; this.fires = []; this.power = null; this.cast({ t: 'round', phase: 'end', vote: this.voting ? 1 : 0, round: this.round, endsAt: this.endsAt, final: this.final, awards: this.awards, points: this.points, win: won }); rank.forEach((p, i) => this.pay(p, !T ? i : won && p.team === won ? 0 : 9)); /* por equipos cobra la victoria todo el que ganó */ this.round++;
  }

  // ---------- simulación ----------
  tick() {
    const t = this.now(), dt = Math.min(.1, t - this.last); this.last = t; if (!this.active) return;
    if (t >= this.endsAt) { if (this.phase === 'play') this.endRound(); else if (this.phase === 'end' && this.voting) this.openVote(); else if (this.phase === 'pick') this.kickOff(); else this.startRound(this.phase === 'vote' ? this.tally() : {}); }
    if (this.steps && this.phase === 'play') this.alone(t); if (this.wheel && this.phase === 'play') this.spin(t);
    if (this.phase === 'play' && !this.warned && this.roundTime > 90 && this.endsAt - t < 60) { this.warned = true; this.cast({ t: 'minute' }); }
    const again = e => t + e[0] + this.random() * (e[1] - e[0]);
    if (MAP.event === 'train' && this.phase !== 'vote' && this.phase !== 'pick') { // el metro
      if (!this.train && t >= this.nextEvent) { this.train = { t0: t + TRAIN.warn, dir: this.random() < .5 ? 1 : -1 }; this.cast({ t: 'train', train: this.train }); }
      if (this.train && t > this.train.t0 + TRAIN.duration) { this.train = null; this.nextEvent = again(this.rules.every || TRAIN.every) - TRAIN.warn; }
    } else if (EVENT[MAP.event] && this.rules.every && this.phase === 'play') { // se va la luz o se cierra la niebla: solo en «Hora punta», que en cada mapa tiene su nombre
      const E = EVENT[MAP.event];
      if (!this.dark && t >= this.nextEvent) { const t0 = t + E.warn; this.dark = { t0, t1: t0 + E.time[0] + this.random() * (E.time[1] - E.time[0]) }; this.cast({ t: 'dark', dark: this.dark }); }
      if (this.dark && t > this.dark.t1) { this.dark = null; this.nextEvent = again(this.rules.every); }
    }
    const span = trainSpan(this.train, t); if (this.phase === 'play') { this.explosives(t, span); this.flights(t, span); this.pack.update(dt, t, span); this.watch(t); this.traps.tick(t); this.scorch(t); this.gas.tick(t); if (!this.power && t >= this.nextPower) { const k = Object.keys(POWERS); this.power = { i: Math.floor(this.random() * POWER_SPOTS.length), k: k[Math.floor(this.random() * k.length)] }; this.cast({ t: 'power', ...this.power }); } }
    for (const p of this.players.values()) {
      if (p.dead) { if (t >= p.respawnAt && this.phase === 'play') this.spawn(p); continue; }
      if (p.ai && this.phase === 'play') { if (!(p.stun > t)) p.ai.think(dt, t); const b = p.body, from = [...b.p]; b.gates = this.gates; if (p.hen > t && b.v[1] < -FOWL.fall) b.v[1] = -FOWL.fall; if (p.held > t) { b.v = [0, 0, 0]; b.ground = true; } else moveBody(b, dt, this.rules.gravity); p.flags = (b.ground ? 1 : 0) | (p.hen > t ? HEN : 0); if (b.tp) { const A = b.tp; b.tp = null; Object.assign(p, look(A, p.yaw, p.pitch)); p.ai.moved?.(); this.crossed(p, A, from, t); } }
      if (!(p.hen > t)) p.flags &= ~HEN;
      p.hist.push([t, [...p.body.p, tall(p.H, p.flags)]]); while (p.hist.length && p.hist[0][0] < t - .7) p.hist.shift();
      if (p.reloadEnd && t >= p.reloadEnd - (p.bot ? 0 : .04)) { const W = WEAPONS[p.reloadW], n = Math.min(W.mag - p.mag[p.reloadW], p.res[p.reloadW]); p.mag[p.reloadW] += n; p.res[p.reloadW] -= n; p.reloadEnd = 0; this.ammo(p); }
      const J = WEAPONS[p.gun].jet; if (J) { const fly = p.flags & JET && p.weapon === p.gun; p.mag[p.gun] = fly ? Math.max(0, p.mag[p.gun] - J.burn * dt) : p.flags & 1 ? Math.min(100, p.mag[p.gun] + J.fill * dt) : p.mag[p.gun]; if (p.mag[p.gun] <= 0) p.flags &= ~JET; } // el depósito del jetpack
      if (p.power && t > p.power.until) p.power = null; if (this.rules.dyn && p.dyn < DYNAMITE.max && t >= p.dynAt) { p.dyn++; p.dynAt = t + DYNAMITE.regen; this.ammo(p); }
      const [x, y, z] = p.body.p, hw = MOVE.hw;
      if (span && x + hw > TRAIN.x0 && x - hw < TRAIN.x1 && y < TRAIN.y1 && y + MOVE.h > TRAIN.y0 && z + hw > span.z0 && z - hw < span.z1) { this.damage(p, null, 999, { w: 'train', at: [r2(x), r2(y + 1), r2(z)], dir: [-.35, .4, span.dir], train: true }); continue; }
      if (MAP.fall !== undefined && y < MAP.fall) { p.shield = 0; /* el escudo de reaparición no salva del vacío */ this.damage(p, null, 999, { w: 'fall', at: [r2(x), r2(y + 1), r2(z)], dir: [0, -1, 0], train: true }); continue; }
      if (MAP.lava && t >= (p.burnAt || 0) && inLava(x, y, z)) { p.burnAt = t + LAVA.every; this.damage(p, null, LAVA.dmg, { w: 'lava', at: [r2(x), r2(y + .4), r2(z)], dir: [0, 1, 0], train: true }); if (p.dead) continue; }
      if (p.burning && t >= p.burning.at) { const b = p.burning, B = WEAPONS[b.w].burn; if (b.at > b.until) p.burning = null; else { b.at += B.every; this.damage(p, this.players.get(b.by) || null, B.dmg, { w: b.w, at: [r2(x), r2(y + 1), r2(z)] }); if (p.dead) continue; } }
      if (p.hook && (t > p.hook.until || p.weapon !== ARM.gancho)) this.unhook(p); if (p.lunge) this.slash(p, t); if (p.stab) this.thrust(p, t); if (p.lob) this.lob(p, t); if (this.phase === 'play') for (const g of this.guns.values()) if (Math.hypot(x - g.p[0], z - g.p[2]) < .95 && Math.abs(y - g.p[1]) < 1.2 && !(g.skip === p.id && t < g.wait) && (!p.gun || (p.gun === g.w && !this.full(p, g)))) { this.grab(p, g); break; }
      for (const i of this.items) if (i.at <= t && Math.hypot(x - i.p[0], z - i.p[2]) < .95 && Math.abs(y - i.p[1]) < 1.2) this.take(p, i, t);
      if (this.power && this.phase === 'play') { const s = POWER_SPOTS[this.power.i]; if (Math.hypot(x - s[0], z - s[2]) < 1.1 && Math.abs(y - s[1]) < 1.4) { p.power = { k: this.power.k, until: t + POWER.time }; this.power = null; this.nextPower = t + POWER.every[0] + this.random() * (POWER.every[1] - POWER.every[0]); this.cast({ t: 'power', i: -1, id: p.id, k: p.power.k, until: p.power.until }); } }
    }
    this.snapAcc += 1; if (this.snapAcc >= SNAP_EVERY) { this.snapAcc -= SNAP_EVERY; this.snapshot(t); }
  }
  take(p, i, t) {
    const c = PICKUPS[i.type]; if (i.type === 'med') { if (p.hp >= MAX_HP) return; p.hp = Math.min(MAX_HP, p.hp + c.hp); }
    else { if (this.rules.melee || (p.dyn >= DYNAMITE.max && p.res.every((r, k) => !WEAPONS[k].max || r >= WEAPONS[k].max))) return; p.dyn = Math.min(DYNAMITE.max, p.dyn + 1); p.res = p.res.map((r, k) => Math.min(WEAPONS[k].max || 0, r + (c.rounds[k] || 0))); this.ammo(p); }
    i.at = t + c.respawn; this.cast({ t: 'item', i: i.id, id: p.id, r: c.respawn });
  }
  snapshot(t) {
    const l = []; for (const p of this.players.values()) { const b = p.body; l.push([p.id, r3(b.p[0]), r3(b.p[1]), r3(b.p[2]), r3(p.yaw), r3(p.pitch), r2(b.v[0]), r2(b.v[2]), p.flags | (p.reloadEnd ? 4 : 0) | (p.dead ? 8 : 0) | (p.shield > t ? 16 : 0) | (p.power && !p.dead ? { furia: 64, turbo: 128, fantasma: 256 }[p.power.k] : 0) | (p.charge && !p.dead ? 512 : 0) | (p.stun > t ? 1024 : 0) | (p.two && p.gun === p.weapon ? 2048 : 0) | (p.burning && !p.dead ? BURN : 0) | (p.wet > t && !p.dead ? WET : 0) | (p.flags & 32 ? p.dance << 17 : 0), p.weapon, Math.max(0, p.hp)]); }
    const g = this.pack.wire(); this.cast({ t: 'snap', T: r3(t), l, ...(g.length && { g }) });
  }
}
export { TICK };
