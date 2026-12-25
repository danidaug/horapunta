// Reglas añadidas: patada, dinamita, bidones, rondas especiales, rachas y objetos especiales.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js';
import { G, BARRELS, POWER_SPOTS, SPAWNS, ITEMS } from '../shared/map.js'; import { blocked, throwBody, stepToss, blastAt, STEP } from '../shared/physics.js'; import { MODES, DYNAMITE, BLAST, BARREL, KICK, POWER, POWERS, SPAWN_SHIELD, WEAPONS } from '../shared/config.js';
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function world(o = {}) { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, random: rnd, vote: false, ...o }), step = s => { const e = c.t + s; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = (name, char = 0) => { const log = []; const p = g.add({ name, char, send: s => log.push(JSON.parse(s)) }); p.log = log; p.of = t => log.filter(m => m.t === t); return p; }; return { c, g, step, join }; }
const put = (p, x, y, z, yaw = 0) => { p.body.p = [x, y, z]; p.body.v = [0, 0, 0]; p.yaw = yaw; p.pitch = 0; p.hist = []; p.shield = 0; }, slay = (g, a, b, w = 1) => { b.shield = 0; g.damage(b, a, 200, { w, at: [0, 0, 0], dir: [0, 0, -1] }); };
const shoot = (g, a, w = 1) => { a.weapon = w; a.cool = 0; g.fire(a, { w, y: a.yaw, x: a.pitch, s: 5 }); };

test('bidones y objetos especiales están en sitios libres y no estorban', () => {
  for (const b of BARRELS) { assert.ok(!blocked(b[0], b[1] + .01, b[2], BARREL.r, BARREL.h), `bidón ${b}`); for (const s of [...SPAWNS, ...ITEMS.map(i => i.slice(1))]) assert.ok(Math.hypot(b[0] - s[0], b[2] - s[2]) > 1.2, `bidón ${b} sobre ${s}`); } for (const s of POWER_SPOTS) assert.ok(!blocked(s[0], s[1] + .01, s[2], .3, 1), `especial ${s}`);
});
test('la patada quita poca vida, empuja fuerte y respeta alcance, ángulo y cadencia', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, 3, 0, 20, -Math.PI / 2); put(b, 4.6, 0, 20); g.kick(a, { y: a.yaw }); const h = b.of('hit').at(-1); assert.equal(b.hp, 100 - KICK.dmg); assert.equal(h.w, 'kick'); assert.ok(h.imp[0] > 9 && h.imp[1] > 3); g.kick(a, { y: a.yaw }); assert.equal(b.hp, 100 - KICK.dmg, 'cadencia');
  step(1); put(b, 1.4, 0, 20); g.kick(a, { y: a.yaw }); assert.equal(b.hp, 100 - KICK.dmg, 'detrás no'); step(1); put(a, 0, 0, 20, -Math.PI / 2); put(b, 3, 0, 20); g.kick(a, { y: a.yaw }); assert.equal(b.hp, 100 - KICK.dmg, 'lejos no');
  // tirar a alguien a la vía de una patada da el punto si lo pilla el metro
  step(1); put(a, 3.6, 0, 20, -Math.PI / 2); put(b, 5, 0, 20); g.kick(a, { y: a.yaw }); step(1); put(b, 7.3, G.pit, 20); g.damage(b, null, 999, { w: 'train', train: true, at: [0, 0, 0], dir: [0, 0, 1] }); assert.ok(b.dead); assert.equal(a.k, 1); assert.equal(b.of('kill').at(-1).w, 'train');
});
test('la dinamita vuela igual en el servidor y en los navegadores, y explota a su hora', () => {
  const { g, step, join, c } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, -.4, 0, 24, 0); put(b, -11, 0, -20); a.pitch = .2; assert.equal(a.dyn, DYNAMITE.start); g.toss(a, { y: 0, x: .2 }); assert.equal(a.dyn, 0); const m = b.of('dyn').at(-1); assert.equal(m.id, a.id); g.toss(a, { y: 0, x: .2 }); assert.equal(b.of('dyn').length, 1, 'sin dinamita no lanza');
  put(a, -11, 0, 18); step(DYNAMITE.fuse + .1); const boom = b.of('boom').at(-1); assert.equal(boom.n, m.n); assert.equal(g.dyns.length, 0);
  const s = { p: [...m.p], v: [...m.v], n: m.s }, end = c.t; while (m.t0 + (s.n + 1) * STEP <= m.boom) stepToss(s); assert.ok(Math.hypot(...s.p.map((v, i) => v - boom.p[i])) < .12, `cliente ${s.p} servidor ${boom.p}`); assert.ok(s.p[1] > 0 && s.p[1] < .2 && s.p[2] < 18, `queda en el suelo, lejos: ${s.p}`); assert.ok(end > m.boom);
});
test('la explosión hiere según la distancia, no atraviesa paredes y a quien la lanza le hace la mitad', () => {
  assert.equal(blastAt([0, .1, 1], [0, 0, 0], BLAST.dyn), 1); const far = blastAt([0, .1, 24], [0, 0, 20], BLAST.dyn); assert.ok(far > .3 && far < .8, String(far)); assert.equal(blastAt([-7.8, .1, 8], [-10.6, 0, 8], BLAST.dyn), 0, 'pared'); assert.equal(blastAt([0, .1, 20], [0, 0, 27], BLAST.dyn), 0);
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, 0, 0, 20); put(b, 0, 0, 24.6); g.explode([0, .1, 20.8], a, 'dyn', { n: 1 }); assert.equal(a.hp, 100 - Math.round(BLAST.dyn.dmg / 2)); assert.ok(b.hp < 60 && b.hp > 0, String(b.hp)); assert.ok(b.of('hit').at(-1).imp[2] > 3, 'empuja hacia fuera');
});
test('se puede devolver la dinamita de una patada y la baja pasa a ser de quien la devuelve', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, 0, 0, 24); put(b, 0, 0, 19.2, Math.PI); g.dyns.push({ id: 50, by: a.id, b: { p: [0, .08, 20.4], v: [0, 0, 0], n: 0, rest: true }, t0: g.now(), boom: g.now() + .2 }); g.kick(b, { y: Math.PI }); const d = a.of('dyn').at(-1); assert.equal(d.id, b.id); assert.ok(d.v[2] > 10); a.hp = 20; step(.75); assert.ok(a.dead); assert.equal(b.k, 1);
});
test('los bidones explotan a tiros, en cadena, y vuelven a salir', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); const [x, y, z] = BARRELS[3]; put(a, x, y, z + 9, 0); put(b, x - 1.2, y, z - .6); a.pitch = Math.atan2(.5 - 1.58, 9); g.barrels[4].p = [x - 3, y, z]; shoot(g, a); assert.equal(g.barrels[3].on, false); assert.ok(b.dead, 'mata a quien está al lado'); assert.equal(a.k, 1); assert.equal(a.of('kill').at(-1).w, 'boom'); assert.equal(g.barrels[4].on, true); step(.3); assert.equal(g.barrels[4].on, false, 'cadena'); g.barrels[4].p = BARRELS[4]; put(a, -11, 0, 0); step(BARREL.respawn + .5); assert.ok(g.barrels[3].on); assert.ok(a.of('barrel').length >= 2);
});
test('las rondas especiales cambian las reglas y se turnan con las normales', () => {
  const { g, step, join, c } = world({ roundTime: 20 }), a = join('Ana'); join('Beto'); const seen = [g.mode]; for (let i = 0; i < 9; i++) { step(20 - (100 - 100)); if (g.mode === 'carrera') g.endRound(); /* no tiene límite de tiempo */ while (g.phase === 'play') step(.5); while (g.phase === 'end') step(.5); seen.push(g.mode); assert.equal(a.of('round').at(-1).mode, g.mode); } assert.deepEqual([0, 3, 6, 9].map(i => seen[i]), Array(4).fill('normal')); const special = seen.filter(m => m !== 'normal'); assert.equal(new Set(special).size, Math.min(special.length, Object.keys(MODES).length - 1), 'salen todas sin repetir'); assert.ok(special.every(m => MODES[m]));
});
test('modos: solo cuchillo, un solo tiro, cabezones y luna', () => {
  let w = world({ mode: 'punos' }), a = w.join('Ana'), b = w.join('Beto'); w.step(.2); assert.equal(a.weapon, 0); assert.ok(a.mag.every(v => v === 0)); assert.equal(a.dyn, 0); w.g.onState(a, { l: a.life, p: a.body.p, v: [0, 0, 0], y: 0, x: 0, w: 1, f: 1 }); assert.equal(a.weapon, 0); assert.equal(a.of('spawn').at(-1).w, 0);
  w = world({ mode: 'tiro' }); a = w.join('Ana'); b = w.join('Beto'); w.step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0); put(b, -.4, 0, -4); a.pitch = -.12; shoot(w.g, a); assert.ok(b.dead);
  w = world({ mode: 'cabezones' }); a = w.join('Ana'); b = w.join('Beto'); w.step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0); put(b, -.4, 0, -4); a.pitch = Math.atan2(b.H + .16 - 1.58, 4); shoot(w.g, a); assert.ok(b.hp < 20, `por encima de una cabeza normal: ${b.hp}`); w = world(); a = w.join('Ana'); b = w.join('Beto'); w.step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0); put(b, -.4, 0, -4); a.pitch = Math.atan2(b.H + .16 - 1.58, 4); shoot(w.g, a); assert.equal(b.hp, 100);
  w = world({ mode: 'dinamita' }); a = w.join('Ana'); w.step(.1); assert.equal(a.dyn, 3); for (let i = 0; i < 3; i++) { w.g.toss(a, { y: 0, x: .5 }); a.dynCool = 0; } assert.equal(a.dyn, 0); a.shield = 1e9; w.step(DYNAMITE.regen * 3 + .5); assert.equal(a.dyn, 3);
});
test('rachas: primera sangre, doble baja, venganza, racha cortada y corona', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'), c = join('Cris'); step(.1); const last = () => a.of('kill').at(-1); slay(g, a, b); assert.equal(last().fb, 1); assert.equal(last().m, undefined); slay(g, a, c); assert.equal(last().m, 2); assert.equal(last().fb, undefined); step(8); slay(g, a, b); assert.equal(last().s, 3); assert.equal(last().m, undefined); step(3.5); b.hp = 30; slay(g, b, a); assert.equal(last().rv, 1); assert.equal(last().es, 3); assert.equal(last().rg, 1); assert.equal(b.hp, 80); assert.equal(a.st, 0);
  a.dead = false; a.shield = 0; g.damage(a, a, 500, { w: 'boom', at: [0, 0, 0], dir: [0, 1, 0], push: [0, 3, 0] }); assert.equal(last().k, a.id); assert.equal(a.k, 3, 'explotarse no suma'); g.endRound(); const aw = a.of('round').at(-1).awards; assert.deepEqual(aw.find(x => x[0] === 'Mejor racha').slice(1), ['Ana', '3 seguidas']); assert.equal(aw.find(x => x[0] === 'Manazas')[1], 'Ana');
});
test('el objeto especial aparece, se coge y caduca', () => {
  const { g, step, join, c } = world(), a = join('Ana'), b = join('Beto'); step(POWER.first + .3); const m = a.of('power').at(-1); assert.ok(POWERS[m.k]); g.power.k = 'furia'; put(a, ...POWER_SPOTS[g.power.i]); step(.1); assert.equal(g.power, null); assert.equal(a.of('power').at(-1).id, a.id); assert.ok(g.has(a, 'furia')); put(a, -.4, 0, 0, 0); put(b, -.4, 0, -4); a.pitch = -.12; shoot(g, a); assert.equal(b.hp, 100 - WEAPONS[1].dmg * 2); step(POWER.time + .2); assert.ok(!g.has(a, 'furia')); step(POWER.every[1]); assert.ok(g.power);
  // un empujón fuerte no se toma por trampa
  put(b, -6.6, 0, 0); b.dead = false; b.hp = 100; g.damage(b, a, 5, { w: 'boom', at: [0, 0, 0], dir: [0, 0, 1], push: [0, 5, 10] }); b.log.length = 0; let z = 0; for (let i = 0; i < 24; i++) { c.t += 1 / 30; z += 10 / 30; g.onState(b, { l: b.life, p: [-6.6, 0, z], v: [0, 0, 10], y: 0, x: 0, w: 1, f: 0 }); } assert.equal(b.of('fix').length, 0); assert.ok(b.body.p[2] > 7.9);
});
test('cuatro minutos de bots con todas las reglas no rompen nada', () => {
  for (const mode of Object.keys(MODES)) { const { g, step, join } = world({ bots: 8, mode }), a = join('Ana'); a.dead = true; a.respawnAt = 1e9; step(35); const kinds = {}; for (const m of a.of('kill')) kinds[m.w] = (kinds[m.w] || 0) + 1; for (const p of g.players.values()) assert.ok(p.body.p.every(Number.isFinite) && p.body.p[1] > -2.5, `${p.name} ${p.body.p}`); console.log('  ', mode, JSON.stringify(kinds), 'explosiones', a.of('boom').length, 'patadas', a.of('kick').length); }
});
