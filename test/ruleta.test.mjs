// Ruleta de armas: gira cada 30 segundos y a todo el mundo le toca la misma.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { MAPS, MAP, useMap, wheel } from '../shared/map.js'; import { WHEEL, WEAPONS, W, LADDER } from '../shared/config.js';
function world(o = {}) { const c = { t: 100 }; let s = 7; const g = new Game({ now: () => c.t, bots: 0, random: () => (s = (s * 16807) % 2147483647) / 2147483647, map: 'metro', mode: 'ruleta', vote: false, roundTime: 300, ...o }), step = d => { const e = c.t + d; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }, join = name => { const log = [], p = g.add({ name, char: 0, send: x => log.push(JSON.parse(x)) }); p.of = t => log.filter(m => m.t === t); return p; }; return { g, step, join, c }; }

test('empieza a cuchillo, gira y todo el mundo recibe la misma arma cargada', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); assert.equal(a.weapon, 0); assert.ok(!g.owns(a, 1)); step(WHEEL.first + .1); const m = a.of('wheel'); assert.equal(m.length, 1); assert.ok(m[0].to > 0); assert.equal(m[0].w, 0); assert.equal(a.weapon, 0, 'aún está girando'); step(WHEEL.spin + .1); const w = m[0].to; assert.equal(a.of('wheel').at(-1).w, w); for (const p of [a, b]) { assert.equal(p.weapon, w); assert.equal(p.mag[w], WEAPONS[w].mag || 0); assert.ok(g.owns(p, w) && g.owns(p, 0) && !g.owns(p, w === 1 ? 2 : 1)); }
});
test('gira cada 30 segundos y no repite hasta que han salido todas', () => {
  const { g, step, join } = world({ roundTime: 1200 }), a = join('Ana'); join('Beto'); step(1190); const l = a.of('wheel').filter(m => m.to !== null); for (let i = 1; i < l.length; i++) assert.ok(Math.abs(l[i].t1 - l[i - 1].t1 - WHEEL.every) < .1); const n = wheel().length, seen = l.map(m => m.to); assert.equal(new Set(seen.slice(0, n)).size, n); for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
});
test('al reaparecer o entrar tarde toca la que esté puesta, y no hay armas por el suelo', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(8); const w = g.wheel.w; assert.ok(w); assert.equal(g.guns.size, 0); b.shield = 0; g.damage(b, a, 500, { w }); assert.ok(b.dead); assert.equal(g.guns.size, 0, 'al morir no se cae'); step(3.2); assert.equal(b.weapon, w); assert.equal(join('Cris').weapon, w); g.hurl(a, {}); assert.equal(a.weapon, w, 'no se lanza'); assert.equal(g.welcome(a).wheel.w, w); assert.ok(g.items.filter(i => i.type === 'ammo').every(i => i.at === Infinity));
});
test('no gira si queda muy poco, y en la ronda siguiente se empieza de cero', () => {
  const { g, step, join } = world({ roundTime: 40 }), a = join('Ana'); join('Beto'); step(39.5); assert.equal(a.of('wheel').filter(m => m.to !== null).length, 1); step(15); assert.equal(g.phase, 'play'); assert.equal(g.wheel.w, 0); assert.equal(a.weapon, 0);
});
test('salen las armas que sirven para pelear, y ninguna vetada en el mapa', () => {
  for (const k of LADDER) assert.ok(k === 'cuchillo' || WHEEL.guns.includes(k), k); for (const k of WHEEL.guns) assert.ok(W[k], k); for (const k of ['mina', 'gancho', 'portales', 'cegadora']) assert.ok(!WHEEL.guns.includes(k)); for (const id of Object.keys(MAPS)) { useMap(id); assert.ok(wheel().length >= 12); for (const k of MAP.ban || []) assert.ok(!wheel().includes(W[k])); } useMap('metro');
});
for (const k of WHEEL.guns) test('con bots, todos con: ' + k, () => {
  const { g, step, join } = world({ bots: 8, map: 'dunas' }), a = join('Ana'); a.dead = true; a.respawnAt = 1e9; if (!wheel().includes(W[k])) return; g.wheel = { w: 0, to: W[k], t0: 100, t1: 100.1 }; let n = 0; for (let i = 0; i < 28; i++) { step(1); for (const p of g.players.values()) if (!p.dead) { assert.ok([0, W[k]].includes(p.weapon)); assert.ok(p.body.p.every(Number.isFinite)); } } n = a.of('kill').length; if (process.env.VER) console.log(k, n, a.of('kill').filter(m => m.w === 0).length); assert.ok(n >= 1, `${k}: ${n} bajas`);
});
