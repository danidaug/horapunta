// Por equipos: elegir bando, reparto, sin fuego amigo, marcador, reapariciones y relevo de bots.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { MAPS } from '../shared/map.js'; import { PICK_TIME, VOTED_TIME, W, MAX_HP } from '../shared/config.js'; import { POINTS } from '../shared/loot.js';
function world(o = {}) { const c = { t: 100 }; let s = 7; const g = new Game({ now: () => c.t, bots: 0, random: () => (s = (s * 16807) % 2147483647) / 2147483647, map: 'metro', mode: 'equipos', vote: false, roundTime: 60, ...o }), step = d => { const e = c.t + d; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }, join = (name, more) => { const log = [], p = g.add({ name, char: 0, send: x => log.push(JSON.parse(x)), ...more }); p.log = log; p.of = t => log.filter(m => m.t === t); return p; }; return { g, step, join, c }; }
const open = (g, a, b) => { const base = MAPS.metro.SPAWNS[0]; a.body.p = base.slice(0, 3); b.body.p = [base[0], base[1], base[2] - 1.4]; a.yaw = a.pitch = 0; a.shield = b.shield = 0; a.hist = []; b.hist = []; a.cool = a.kickCool = 0; };

test('antes de empezar se elige bando, y empieza en cuanto todo el mundo ha elegido', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); assert.equal(g.phase, 'pick'); assert.ok(a.dead && b.dead); step(1); g.pick(a, { o: 2 }); assert.equal(g.phase, 'pick'); assert.deepEqual(a.of('picks').at(-1).picks, [[a.id, 2]]);
  g.pick(b, { o: 2 }); assert.equal(b.want, null, 'sin bots, el rojo ya está completo'); g.pick(b, { o: 9 }); g.pick(b, { o: '1' }); assert.equal(b.want, null); g.pick(b, { o: 1 }); step(VOTED_TIME - .3); assert.equal(g.phase, 'pick'); step(.5); assert.equal(g.phase, 'play'); assert.equal(a.team, 2); assert.equal(b.team, 1); assert.ok(!a.dead && !b.dead);
  assert.deepEqual(a.of('roster').at(-1).l.map(x => x[9]), [2, 1]); g.pick(a, { o: 1 }); assert.equal(a.team, 2, 'ya empezada no se cambia');
});
test('quien no elige va donde falte gente, y al agotarse el tiempo empieza igual', () => {
  const { g, step, join } = world(), l = ['Ana', 'Beto', 'Cris', 'Dani', 'Eva'].map(n => join(n)); g.pick(l[0], { o: 2 }); g.pick(l[1], { o: 0 }); step(PICK_TIME + .2); assert.equal(g.phase, 'play'); assert.equal(l[0].team, 2); assert.equal(Math.abs(g.side(1) - g.side(2)), 1); const f = join('Fran'); assert.equal(g.side(1), 3); assert.equal(g.side(2), 3); assert.ok(f.team && !f.dead);
});
test('con bots, las personas pueden ir todas juntas', () => {
  const { g, step, join } = world({ bots: 8 }), l = ['Ana', 'Beto', 'Cris', 'Dani'].map(n => join(n)); for (const p of l) g.pick(p, { o: 1 }); step(VOTED_TIME + .2); assert.equal(g.phase, 'play'); assert.ok(l.every(p => p.team === 1)); assert.equal(g.side(1), 4); assert.equal(g.side(2), 4); assert.ok([...g.players.values()].filter(p => p.team === 2).every(p => p.bot));
});
test('si alguien se va mientras se elige, no queda un equipo vacío', () => {
  const { g, step, join } = world(), [a, b, c, d] = ['Ana', 'Beto', 'Cris', 'Dani'].map(n => join(n)); g.pick(a, { o: 1 }); step(.1); g.pick(b, { o: 1 }); g.pick(c, { o: 2 }); g.pick(d, { o: 2 }); g.remove(c); g.remove(d); step(VOTED_TIME + .3); assert.equal(g.phase, 'play'); assert.equal(a.team, 1); assert.equal(b.team, 2, 'cambia quien eligió después');
});
test('entre los del mismo equipo no hay daño y las balas pasan de largo', () => {
  const { g, step, join } = world(), l = ['Ana', 'Beto', 'Cris', 'Dani'].map(n => join(n)); [1, 1, 2, 2].forEach((o, i) => g.pick(l[i], { o })); step(VOTED_TIME + .2); const [a, b, r, s] = l; s.body.p = [0, 0, 20]; open(g, a, b); r.body.p = [b.body.p[0], b.body.p[1], b.body.p[2] - 1.4]; r.shield = 0; r.hist = []; a.weapon = 1;
  g.fire(a, { w: 1, y: 0, x: 0, s: 1 }); assert.equal(b.hp, MAX_HP); assert.ok(r.hp < MAX_HP, 'le da al rival que hay detrás'); const v = [...b.body.v]; g.kick(a, { y: 0 }); assert.equal(b.hp, MAX_HP); assert.deepEqual(b.body.v, v); g.explode([b.body.p[0], b.body.p[1] + .5, b.body.p[2]], a, 'dyn'); assert.equal(b.hp, MAX_HP); assert.ok(a.hp < MAX_HP, 'la propia sí duele'); assert.ok(r.dead);
  assert.deepEqual(g.points, [0, 1, 0]); assert.deepEqual(a.of('kill').at(-1).pt, [0, 1, 0]);
});
test('las minas y las cegadoras no saltan con los suyos', () => {
  const { g, step, join } = world(), l = ['Ana', 'Beto', 'Cris', 'Dani'].map(n => join(n)); [1, 1, 2, 2].forEach((o, i) => g.pick(l[i], { o })); step(VOTED_TIME + .2); const [a, b, r, s] = l; a.body.p = [0, 0, 20]; s.body.p = [0, 0, 24]; const p = MAPS.metro.SPAWNS[0]; for (const q of l) q.shield = 0; b.body.p = p.slice(0, 3); r.body.p = [0, 0, 28];
  g.mines.push({ n: 900, by: a.id, p: [p[0], p[1], p[2] + .3], a: 1, s: 1, at: 0, boom: 0 }); step(.3); assert.equal(g.mines.length, 1); r.body.p = [p[0], p[1], p[2] + .6]; step(.2); assert.equal(g.mines.length, 0);
});
test('gana el equipo con más bajas, y cobra la victoria todo el que ganó', () => {
  const paid = [], profiles = { daily: () => 0, pay: (r, n) => paid.push([r.name, n]) }, prof = name => ({ prof: { name, skin: 0, dance: 0, knife: 0, own: [], pts: 0 } }), { g, step, join } = world({ profiles }), l = ['Ana', 'Beto', 'Cris', 'Dani'].map(n => join(n, prof(n))); [1, 1, 2, 2].forEach((o, i) => g.pick(l[i], { o })); step(VOTED_TIME + .2); const [a, b, c] = l; const hit = (x, y) => { y.shield = 0; y.dead = false; y.hp = 1; g.damage(y, x, 50, { w: 1 }); };
  hit(c, a); hit(c, a); hit(a, c); hit(b, c); hit(b, l[3]); assert.deepEqual(g.points, [0, 3, 2]); for (const p of l) p.log.length = 0; g.endRound(); const m = a.of('round').at(-1); assert.equal(m.win, 1); assert.deepEqual(m.final.map(p => p.tm), [1, 1, 2, 2]); assert.equal(m.final[0].name, 'Beto'); const won = n => a && l.find(p => p.name === n).of('pts')[0].l.some(x => x[0] === 'Victoria' && x[1] === POINTS.win); assert.ok(won('Ana') && won('Beto')); assert.ok(!won('Cris')); step(15); assert.equal(g.phase, 'pick', 'en la siguiente se vuelve a elegir'); assert.ok(l.every(p => p.want === null));
});
test('a igualdad de bajas hay empate', () => { const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); g.pick(a, { o: 1 }); g.pick(b, { o: 2 }); step(VOTED_TIME + .2); g.endRound(); assert.equal(a.of('round').at(-1).win, 0); });
for (const map of Object.keys(MAPS)) test('cada equipo empieza junto y lejos del otro, y los bots pelean solo con rivales: ' + map, () => {
  const { g, step, join } = world({ bots: 12, map, roundTime: 200 }), a = join('Ana'); g.pick(a, { o: 1 }); step(VOTED_TIME + .05); assert.equal(g.phase, 'play'); const l = [...g.players.values()], c = n => { const q = l.filter(p => p.team === n); return [0, 1, 2].map(i => q.reduce((s, p) => s + p.body.p[i], 0) / q.length); }; assert.equal(g.side(1), 6); assert.equal(g.side(2), 6); const d = Math.hypot(...c(1).map((v, i) => v - c(2)[i])); assert.ok(d > 8, `${map}: a ${d.toFixed(1)} m`);
  a.dead = true; a.respawnAt = 1e9; step(45); const team = id => g.players.get(id)?.team, k = a.of('kill'), by = k.filter(m => m.k && m.k !== m.v); assert.ok(by.length >= 3, `${by.length} bajas`); assert.equal(by.filter(m => m.pt).length, by.length); assert.equal(g.points[1] + g.points[2], by.length); if (process.env.VER) console.log(map, d.toFixed(1), g.points);
});
test('si un equipo se queda corto, un bot del otro se cambia al reaparecer', () => {
  const { g, step, join } = world({ bots: 6 }), l = ['Ana', 'Beto', 'Cris'].map(n => join(n)); for (const p of l) g.pick(p, { o: 1 }); step(VOTED_TIME + .2); g.minPlayers = 0; g.fixed.bots = null; g.bots = 3; g.remove(l[0]); g.remove(l[1]); assert.ok(g.side(2) - g.side(1) >= 2); const b = [...g.players.values()].find(p => p.team === 2); b.dead = true; g.spawn(b); assert.equal(b.team, 1);
});
test('en los demás modos no hay equipos ni fase de elegir', () => { const { g, step, join } = world({ mode: 'normal' }), a = join('Ana'), b = join('Beto'); step(.1); assert.equal(g.phase, 'play'); assert.equal(a.team, 0); assert.ok(!g.mates(a, b)); });
