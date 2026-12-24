// Carrera de armas: cada baja da un arma más difícil, a puños se hace retroceder y la última es a puñetazos.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { MODES, LADDER, WEAPONS, W, RELOAD, MAX_HP, ROUND_TIME } from '../shared/config.js'; import { MAPS, useMap, ladder } from '../shared/map.js';
function world(o = {}) { const c = { t: 100 }; let s = 7; const g = new Game({ now: () => c.t, bots: 0, random: () => (s = (s * 16807) % 2147483647) / 2147483647, map: 'metro', mode: 'carrera', vote: false, ...o }), step = d => { const e = c.t + d; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = name => { const log = [], p = g.add({ name, char: 0, send: m => log.push(JSON.parse(m)) }); p.of = t => log.filter(m => m.t === t); return p; }; return { c, g, step, join }; }
const down = (g, by, q, w = by.weapon) => { if (q.dead) g.spawn(q); q.shield = 0; g.damage(q, by, MAX_HP * 2, { w, dir: [0, 0, 1], at: [0, 0, 0] }); };

test('la lista: sin repetir, todas matan y acaba en los puños', () => {
  assert.equal(new Set(LADDER).size, LADDER.length); assert.equal(LADDER.at(-1), 'fists'); for (const k of LADDER) assert.ok(W[k] !== undefined, k); for (const k of ['taser', 'mina']) assert.ok(!LADDER.includes(k), `${k} no sirve para ir avanzando`);
  for (const id of Object.keys(MAPS)) { useMap(id); const l = ladder(); assert.ok(l.length >= 12 && l.at(-1) === 0, id); for (const k of MAPS[id].INFO.ban || []) assert.ok(!l.includes(W[k]), `${id}: ${k}`); }
});
test('se empieza con la primera arma y los puños, sin dinamita ni nada por el suelo', () => {
  const { g, join } = world(), a = join('Ana'), l = g.steps; assert.equal(a.rung, 0); assert.equal(a.weapon, l[0]); assert.equal(a.mag[l[0]], WEAPONS[l[0]].mag); assert.equal(a.dyn, 0); assert.equal(g.guns.size, 0); assert.ok(g.items.filter(i => i.type === 'ammo').every(i => i.at === Infinity)); assert.ok(g.items.some(i => i.type === 'med' && i.at === 0));
  assert.deepEqual(WEAPONS.map((_, i) => i).filter(i => g.owns(a, i)), [0, l[0]].sort((x, y) => x - y)); g.toss(a, {}); assert.equal(g.dyns.length, 0); g.hurl(a, {}); assert.equal(a.gun, l[0], 'no se puede tirar'); assert.equal(a.of('ammo').at(-1).r, 0); assert.equal(a.of('roster').at(-1).l[0][7], 0);
});
test('cada baja da la siguiente arma cargada, y morir no quita nada', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'), l = g.steps; for (let i = 0; i < l.length - 1; i++) { assert.equal(a.weapon, l[i]); down(g, a, b); assert.equal(a.rung, i + 1); assert.equal(a.weapon, l[i + 1]); assert.equal(a.mag[l[i + 1]], WEAPONS[l[i + 1]].mag || 0); assert.equal(b.rung, 0); const k = a.of('kill').at(-1); assert.equal(k.r, i + 1); assert.equal(k.vr, 0); }
  assert.equal(g.guns.size, 0, 'las armas no caen al suelo'); down(g, b, a); assert.equal(a.rung, l.length - 1); g.spawn(a); assert.equal(a.weapon, 0); assert.equal(b.rung, 1);
});
test('a puños o de una patada, la víctima retrocede un arma; nunca por debajo de la primera', () => {
  const { g, join } = world(), a = join('Ana'), b = join('Beto'); b.rung = 2; g.arm(b); down(g, a, b, 0); assert.equal(b.rung, 1); assert.equal(a.rung, 1); assert.equal(a.of('kill').at(-1).dn, 1); g.spawn(b); assert.equal(b.weapon, g.steps[1]); down(g, a, b, 'kick'); assert.equal(b.rung, 0); down(g, a, b, 0); assert.equal(b.rung, 0); assert.equal(a.of('kill').at(-1).dn, undefined); assert.equal(a.rung, 3);
});
test('la última baja tiene que ser a puños, y con ella acaba la ronda y se gana', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'), n = g.steps.length; b.k = 40; a.rung = n - 1; g.arm(a); assert.equal(a.weapon, 0); down(g, a, b, 'boom'); assert.equal(a.rung, n - 1, 'una explosión no vale'); assert.equal(g.phase, 'play'); step(.1); assert.equal(g.phase, 'play');
  b.dead = false; b.hp = 20; b.shield = 0; a.body.p = [0, 0, 0]; b.body.p = [0, 0, -1.2]; b.hist = []; a.cool = 0; a.yaw = 0; g.fire(a, { w: 0, y: 0, x: 0, s: 1 }); assert.ok(b.dead, 'cae de un puñetazo'); step(.1); assert.equal(g.phase, 'end'); assert.equal(a.of('minute').length, 0); const f = g.final; assert.equal(f[0].name, 'Ana', 'gana aunque otro tenga más bajas'); assert.equal(f[0].r, n); assert.equal(f[0].n, n);
});
test('las armas se recargan solas de balas, también las que en otros modos no', () => {
  const { g, step, join } = world(), a = join('Ana'), w = g.steps[0]; a.mag[w] = 0; g.startReload(a); step(RELOAD + .1); assert.equal(a.mag[w], WEAPONS[w].mag);
});
test('quien llega tarde empieza con el último, y el tiempo por defecto es más largo', () => {
  const { g, join } = world(), a = join('Ana'), b = join('Beto'); a.rung = 6; b.rung = 4; const c = join('Carla'); assert.equal(c.rung, 4); assert.equal(c.weapon, g.steps[4]); assert.equal(g.roundTime, MODES.carrera.time); assert.ok(MODES.carrera.time > ROUND_TIME); g.endRound(); g.startRound(); assert.ok([a, b, c].every(p => p.rung === 0));
});
for (const map of Object.keys(MAPS)) test('la carrera con bots se acaba: ' + map, () => {
  const { g, step, join } = world({ bots: 8, map }), a = join('Ana'); a.dead = true; a.respawnAt = 1e9; for (let i = 0; i < 1200 && g.phase === 'play'; i++) step(.5); const l = a.of('kill'), f = g.final; assert.equal(g.phase, 'end'); assert.ok(f[0].r === f[0].n || g.roundTime >= 600, 'gana alguien'); assert.ok(f[0].r >= f[0].n - 3, `${f[0].r} de ${f[0].n}`); assert.equal(a.of('gun').length, 0); const t = Math.round((l.at(-1).T || 0)); console.log('  ', map, l.length, 'bajas,', f[0].r, 'de', f[0].n, 'armas,', l.filter(m => m.dn).length, 'retrocesos');
});
