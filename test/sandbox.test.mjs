// El sandbox: elegir arma al empezar y al morir
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { MODES, WEAPONS, CHOOSE, RESPAWN_TIME, SPAWN_SHIELD, W as ARM } from '../shared/config.js'; import { MAPS } from '../shared/map.js';
function world(o = {}) { const c = { t: 100 }; let s = 7; const g = new Game({ now: () => c.t, bots: 0, random: () => (s = (s * 16807) % 2147483647) / 2147483647, mode: 'sandbox', map: 'metro', vote: false, ...o }), step = (t = .1) => { for (const e = c.t + t; c.t < e - 1e-9;) { c.t += 1 / 30; g.tick(); } }, join = name => { const log = [], p = g.add({ name, char: 0, send: m => log.push(typeof m === 'string' ? JSON.parse(m) : m) }); p.log = log; if (o.aviso !== false) g.choose(p, { on: 1 }); p.of = t => log.filter(m => m.t === t); return p; }; return { g, c, step, join }; }
const slay = (g, by, q) => { q.shield = 0; g.damage(q, by, 999, { w: by.weapon, at: [0, 1, 0], dir: [0, 0, 1] }); assert.ok(q.dead); };
test('sandbox: hay cinco segundos para elegir y se sale con lo elegido, además del cuchillo', () => {
  assert.equal(CHOOSE.time, 5); const { g, step, join } = world(), a = join('Ana'); assert.ok(a.dead, 'al entrar, primero se elige'); step(4.8); assert.ok(a.dead); step(.4); assert.ok(!a.dead, 'a los cinco segundos se sale igual'); assert.equal(a.weapon, 1, 'sin elegir, el revólver');
  slay(g, a, a); step(1); assert.ok(a.dead); g.choose(a, { w: ARM.franco }); step(CHOOSE.quick - 1.1); assert.ok(a.dead, 'no se vuelve en el acto'); step(.3); assert.ok(!a.dead, 'pero sí en cuanto se elige'); assert.equal(a.weapon, ARM.franco); assert.ok(g.owns(a, ARM.franco) && g.owns(a, 0) && !g.owns(a, 1)); assert.equal(a.of('ammo').at(-1).c, ARM.franco);
  slay(g, a, a); step(4.8); assert.ok(a.dead); step(.4); assert.ok(!a.dead); assert.equal(a.weapon, ARM.franco, 'si no se toca nada, la última');
});
test('sandbox: al empezar, los cinco segundos cuentan desde que se ve el menú, por lento que sea el equipo', () => {
  const { g, step, join } = world({ aviso: false }), a = join('Ana'), b = join('Beto'); step(8); assert.ok(a.dead && b.dead, 'aún monta el mapa'); g.choose(a, { on: 1 }); step(4.8); assert.ok(a.dead); g.choose(a, { on: 1 }); step(.1); step(.3); assert.ok(b.dead); step(4.8); assert.ok(!a.dead); assert.ok(!b.dead, 'quien no avisa sale igual'); slay(g, a, a); g.choose(a, { on: 1 }); step(5.2); assert.ok(!a.dead);
});
test('sandbox: se puede cambiar de idea hasta que se sale, y lo que no vale no cuenta', () => {
  const { g, step, join } = world(), a = join('Ana'); step(5.2); slay(g, a, a); g.choose(a, { w: ARM.katana }); g.choose(a, { w: ARM.rocket }); for (const w of [-1, 99, 1.5, '3', null, undefined, 'length']) g.choose(a, { w }); step(1.7); assert.equal(a.weapon, ARM.rocket);
  g.choose(a, { w: ARM.katana }); assert.equal(a.choice, ARM.rocket, 'en vida no se cambia'); const b = world({ mode: 'normal' }), p = b.join('Beto'); b.step(.2); slay(b.g, p, p); b.g.choose(p, { w: ARM.rocket }); b.step(1.7); assert.ok(p.dead, 'en otro modo no adelanta la vuelta'); b.step(RESPAWN_TIME); assert.equal(p.weapon, 1);
});
test('sandbox: todas las armas se pueden elegir, disparar y recargar, en todos los mapas', () => {
  for (const map of Object.keys(MAPS)) { const { g, c, step, join } = world({ map }), a = join('Ana'); for (const W of WEAPONS) {
    const w = WEAPONS.indexOf(W); if (!a.dead) slay(g, a, a); g.choose(a, { w }); step(CHOOSE.quick + .1); assert.ok(!a.dead, `${map} ${W.name}`); assert.equal(a.weapon, w, `${map} ${W.name}`); if (map !== 'metro') continue; a.shield = 0;
    for (let i = 0; i < 2 && !a.dead; i++) { a.budget = 1; a.cool = 0; if (W.charge) a.charge = c.t - 9; g.fire(a, { w, o: [a.body.p[0], a.body.p[1] + 1.6, a.body.p[2]], y: a.yaw, x: w === ARM.mina ? -1.5 : .3, s: 5 + i, rt: c.t }); step(.05); } if (a.dead || !W.mag) continue;
    a.mag[w] = 0; assert.equal(a.weapon, w, `${W.name} sigue en la mano`); a.reloadEnd = 0; g.startReload(a); step((W.reload || 3) + .3); if (!a.dead) assert.equal(a.mag[w], W.mag, `${W.name} se recarga`); } }
});
test('sandbox: la última mina no te quita las minas', () => {
  const { g, c, step, join } = world(), a = join('Ana'); g.choose(a, { w: ARM.mina }); step(.2); assert.ok(!a.dead, 'al empezar, elegir es salir'); for (let i = 0; i < 3; i++) { a.budget = 1; a.cool = 0; g.fire(a, { w: ARM.mina, o: [a.body.p[0], a.body.p[1] + 1.6, a.body.p[2]], y: a.yaw, x: -1.5, s: 1, rt: c.t }); step(.7); } assert.equal(a.mag[ARM.mina], 0, 'gastadas'); assert.equal(a.weapon, ARM.mina); assert.equal(a.gun, ARM.mina); g.startReload(a); step(3); assert.equal(a.mag[ARM.mina], 3);
});
test('sandbox: quien aún no ha salido no puede hacer nada, y nadie choca con quien elige', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); g.choose(b, { w: 3 }); step(.2); assert.ok(a.dead && !b.dead); assert.equal(b.of('spawn').filter(m => m.id === a.id).length, 0); const at = [...a.body.p]; for (const f of [() => g.fire(a, { w: 1, o: [0, 1, 0], y: 0, x: 0, s: 1, rt: 100 }), () => g.kick(a, { y: 0, x: 0 }), () => g.toss(a, { y: 0, x: 0 }), () => g.hurl(a, {}), () => g.swap(a), () => g.detonate(a), () => g.unhook(a), () => g.inspect(a), () => g.hold(a, true), () => g.startReload(a), () => g.onState(a, { l: 0, p: [1, 0, 1], v: [0, 0, 0], y: 0, x: 0, w: 1, f: 1 })]) f(); assert.deepEqual(a.body.p, at); assert.ok(a.dead); g.remove(a); step(6); assert.ok(!b.dead);
});
test('sandbox: los bots cambian de arma y cada ronda se vuelve a elegir', () => {
  const { g, step, join } = world({ bots: 6, roundTime: 60 }), a = join('Ana'), seen = new Set(); for (let i = 0; i < 59; i++) { step(1); for (const p of g.players.values()) if (p.bot && !p.dead) { seen.add(p.choice); assert.equal(g.issue(p), p.choice); } } assert.ok(seen.size > 6, `solo ${seen.size} armas`); assert.ok(a.of('kill').filter(m => m.k !== m.v).length > 3);
  while (g.phase === 'play') step(.2); g.mode = 'sandbox'; while (g.phase !== 'play') step(.2); if (g.mode === 'sandbox') assert.ok(a.dead); assert.ok(MODES.sandbox.given && MODES.sandbox.choose); assert.ok(SPAWN_SHIELD > 0);
});
