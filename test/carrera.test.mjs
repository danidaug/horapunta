// Carrera de armas: cada baja da un arma más difícil, a cuchillo se hace retroceder y la última es a cuchillo.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { LADDER, WEAPONS, W, RELOAD, MAX_HP, RACE, ALONE } from '../shared/config.js'; import { MAPS, useMap, ladder } from '../shared/map.js';
function world(o = {}) { const c = { t: 100 }; let s = 7; const g = new Game({ now: () => c.t, bots: 0, random: () => (s = (s * 16807) % 2147483647) / 2147483647, map: 'metro', mode: 'carrera', vote: false, ...o }), step = d => { const e = c.t + d; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = name => { const log = [], p = g.add({ name, char: 0, send: m => log.push(JSON.parse(m)) }); p.of = t => log.filter(m => m.t === t); return p; }; return { c, g, step, join }; }
const down = (g, by, q, w = by.weapon) => { if (q.dead) g.spawn(q); q.shield = 0; g.damage(q, by, MAX_HP * 2, { w, dir: [0, 0, 1], at: [0, 0, 0] }); };

test('la lista: sin repetir, todas matan y acaba en el cuchillo', () => {
  assert.equal(new Set(LADDER).size, LADDER.length); assert.equal(LADDER.at(-1), 'cuchillo'); for (const k of LADDER) assert.ok(W[k] !== undefined, k); for (const k of ['taser', 'mina']) assert.ok(!LADDER.includes(k), `${k} no sirve para ir avanzando`);
  for (const id of Object.keys(MAPS)) { useMap(id); const l = ladder(); assert.ok(l.length >= 12 && l.at(-1) === 0, id); for (const k of MAPS[id].INFO.ban || []) assert.ok(!l.includes(W[k]), `${id}: ${k}`); }
});
test('salen 15 armas por partida, en orden y con el cuchillo al final, y van rotando', () => {
  assert.equal(RACE, 15); for (const id of Object.keys(MAPS)) {
    const { g, join } = world({ map: id }); join('Ana'); join('Beto'); const all = ladder(), seen = new Set(); let old = null; assert.ok(all.length > RACE, id);
    for (let i = 0; i < 6; i++) { const l = g.steps; assert.equal(l.length, RACE); assert.equal(l.at(-1), 0); assert.equal(new Set(l).size, RACE); assert.deepEqual(l, all.filter(w => l.includes(w)), 'de más fácil a más difícil'); if (old) { for (const w of all) if (!old.includes(w)) assert.ok(l.includes(w), 'la que se quedó fuera entra en la siguiente'); assert.notDeepEqual(l, old); } l.forEach(w => seen.add(w)); old = l; g.endRound(); g.startRound(); }
    assert.equal(seen.size, all.length, `${id}: salen todas`);
  }
});
test('todo el mundo recibe la misma lista, también quien llega tarde', () => {
  const { g, join } = world(), a = join('Ana'), b = join('Beto'); assert.deepEqual(JSON.parse(JSON.stringify(g.welcome(b))).steps, g.steps); g.endRound(); g.startRound(); assert.deepEqual(a.of('round').at(-1).steps, g.steps);
});
test('se empieza con la primera arma y el cuchillo, sin dinamita ni nada por el suelo', () => {
  const { g, join } = world(), a = join('Ana'), l = g.steps; assert.equal(a.rung, 0); assert.equal(a.weapon, l[0]); assert.equal(a.mag[l[0]], WEAPONS[l[0]].mag); assert.equal(a.dyn, 0); assert.equal(g.guns.size, 0); assert.ok(g.items.filter(i => i.type === 'ammo').every(i => i.at === Infinity)); assert.ok(g.items.some(i => i.type === 'med' && i.at === 0));
  assert.deepEqual(WEAPONS.map((_, i) => i).filter(i => g.owns(a, i)), [0, l[0]].sort((x, y) => x - y)); g.toss(a, {}); assert.equal(g.dyns.length, 0); g.hurl(a, {}); assert.equal(a.gun, l[0], 'no se puede tirar'); assert.equal(a.of('ammo').at(-1).r, 0); assert.equal(a.of('roster').at(-1).l[0][7], 0);
});
test('cada baja da la siguiente arma cargada, y morir no quita nada', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'), l = g.steps; for (let i = 0; i < l.length - 1; i++) { assert.equal(a.weapon, l[i]); down(g, a, b); assert.equal(a.rung, i + 1); assert.equal(a.weapon, l[i + 1]); assert.equal(a.mag[l[i + 1]], WEAPONS[l[i + 1]].mag || 0); assert.equal(b.rung, 0); const k = a.of('kill').at(-1); assert.equal(k.r, i + 1); assert.equal(k.vr, 0); }
  assert.equal(g.guns.size, 0, 'las armas no caen al suelo'); down(g, b, a); assert.equal(a.rung, l.length - 1); g.spawn(a); assert.equal(a.weapon, 0); assert.equal(b.rung, 1);
});
test('a cuchillo o de una patada, la víctima retrocede un arma; nunca por debajo de la primera', () => {
  const { g, join } = world(), a = join('Ana'), b = join('Beto'); b.rung = 2; g.arm(b); down(g, a, b, 0); assert.equal(b.rung, 1); assert.equal(a.rung, 1); assert.equal(a.of('kill').at(-1).dn, 1); g.spawn(b); assert.equal(b.weapon, g.steps[1]); down(g, a, b, 'kick'); assert.equal(b.rung, 0); down(g, a, b, 0); assert.equal(b.rung, 0); assert.equal(a.of('kill').at(-1).dn, undefined); assert.equal(a.rung, 3);
});
test('morir por culpa propia hace retroceder un arma; si te empujan o ya has ganado, no', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'), l = g.steps, set = (p, r) => { if (p.dead) g.spawn(p); p.rung = r; g.arm(p); p.shield = 0; p.pusher = null; p.hp = MAX_HP; }, last = () => a.of('kill').at(-1);
  for (const w of ['boom', W.molotov, W.sierra]) { set(a, 5); down(g, a, a, w); assert.equal(a.rung, 4); assert.equal(last().dn, 1); assert.equal(last().vr, 4); assert.equal(last().r, 4); g.spawn(a); assert.equal(a.weapon, l[4]); }
  for (const w of ['fall', 'train', 'lava']) { set(a, 5); g.damage(a, null, 999, { w, train: true, at: [0, 0, 0] }); assert.equal(a.rung, 4, w); assert.equal(last().dn, 1); }
  set(a, 5); set(b, 2); g.damage(a, b, 5, { w: 'boom', at: [0, 0, 0] }); g.damage(a, null, 999, { w: 'fall', train: true, at: [0, 0, 0] }); assert.equal(a.rung, 5, 'lo empujaron'); assert.equal(b.rung, 3); assert.equal(last().dn, undefined);
  set(a, 5); set(b, 2); const bar = g.barrels[0]; b.body.p = [90, 0, 90]; a.body.p = [bar.p[0] + .8, bar.p[1], bar.p[2]]; a.hp = 1; g.hurtBarrel(bar, 999, a); assert.ok(a.dead, 'le pilla su barril'); assert.equal(a.rung, 4); assert.equal(b.rung, 2);
  set(a, 0); down(g, a, a, 'boom'); assert.equal(a.rung, 0, 'nunca por debajo de la primera'); assert.equal(last().dn, undefined); set(a, 5); down(g, b, a, 'boom'); assert.equal(a.rung, 5); set(a, l.length - 1); down(g, a, a, 'boom'); assert.equal(a.rung, l.length - 2, 'también desde el cuchillo');
  a.dead = false; a.hp = 9; a.shield = 0; a.pusher = null; a.rung = l.length; g.damage(a, null, 999, { w: 'fall', train: true, at: [0, 0, 0] }); assert.equal(a.rung, l.length, 'quien ya ha ganado');
});
test('la última baja tiene que ser a cuchillo, y con ella acaba la ronda y se gana', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'), n = g.steps.length; b.k = 40; a.rung = n - 1; g.arm(a); assert.equal(a.weapon, 0); down(g, a, b, 'boom'); assert.equal(a.rung, n - 1, 'una explosión no vale'); assert.equal(g.phase, 'play'); step(.1); assert.equal(g.phase, 'play');
  b.dead = false; b.hp = 20; b.shield = 0; a.body.p = [0, 0, 0]; b.body.p = [0, 0, -1.2]; b.hist = []; a.cool = 0; a.yaw = 0; g.fire(a, { w: 0, y: 0, x: 0, s: 1 }); assert.ok(b.dead, 'cae de una cuchillada'); step(.1); assert.equal(g.phase, 'end'); assert.equal(a.of('minute').length, 0); const f = g.final; assert.equal(f[0].name, 'Ana', 'gana aunque otro tenga más bajas'); assert.equal(f[0].r, n); assert.equal(f[0].n, n);
});
test('una patada no gana la carrera, pero tirar a alguien al vacío de una cuchillada sí', () => {
  const { g, join } = world(), a = join('Ana'), b = join('Beto'), n = g.steps.length, fall = w => { if (b.dead) g.spawn(b); b.shield = 0; g.damage(b, a, 5, { w, dir: [0, 0, 1], at: [0, 0, 0] }); g.damage(b, null, 999, { w: 'fall', train: true, at: [0, 0, 0] }); }; a.rung = n - 1; g.arm(a);
  down(g, a, b, 'kick'); assert.equal(a.rung, n - 1); fall('kick'); assert.equal(a.rung, n - 1); fall('boom'); assert.equal(a.rung, n - 1); fall(0); assert.equal(a.rung, n);
});
test('no hay límite de tiempo, aunque se vote o se fije uno, y no se acaba hasta que alguien gana', () => {
  const { g, step, join } = world({ roundTime: 60 }), a = join('Ana'), b = join('Beto'); step(3000); assert.equal(g.phase, 'play'); assert.equal(g.round, 1); assert.equal(a.of('minute').length, 0); assert.equal(JSON.parse(JSON.stringify(g.welcome(a))).endsAt, null); a.rung = g.steps.length - 1; g.arm(a); down(g, a, b, 0); step(.1); assert.equal(g.phase, 'end'); assert.ok(Number.isFinite(g.endsAt));
});
test('sin rivales acaba a los dos minutos, salvo que entre alguien', () => {
  const { g, step, join } = world(), a = join('Ana'); step(ALONE - 5); assert.equal(g.phase, 'play'); assert.ok(a.of('limit').at(-1).endsAt > 0); const b = join('Beto'); step(600); assert.equal(g.phase, 'play'); assert.equal(a.of('limit').at(-1).endsAt, null); g.remove(b); step(ALONE + 1); assert.equal(g.round, 2);
});
test('las armas se recargan solas de balas, también las que en otros modos no', () => {
  const { g, step, join } = world(), a = join('Ana'), w = g.steps[0]; a.mag[w] = 0; g.startReload(a); step(RELOAD + .1); assert.equal(a.mag[w], WEAPONS[w].mag);
});
test('quien llega tarde empieza con el último', () => {
  const { g, join } = world(), a = join('Ana'), b = join('Beto'); a.rung = 6; b.rung = 4; const c = join('Carla'); assert.equal(c.rung, 4); assert.equal(c.weapon, g.steps[4]); g.endRound(); g.startRound(); assert.ok([a, b, c].every(p => p.rung === 0));
});
for (const map of Object.keys(MAPS)) test('la carrera con bots se acaba: ' + map, () => {
  const { g, step, join } = world({ bots: 8, map }), a = join('Ana'); a.dead = true; a.respawnAt = 1e9; for (let i = 0; i < 4800 && g.phase === 'play'; i++) step(.5); const l = a.of('kill'), f = g.final; assert.equal(g.phase, 'end'); assert.equal(f[0].r, f[0].n, 'gana alguien'); assert.equal(a.of('gun').length, 0); const t = Math.round((l.at(-1).T || 0)); console.log('  ', map, l.length, 'bajas,', f[0].r, 'de', f[0].n, 'armas,', l.filter(m => m.dn).length, 'retrocesos');
});
