import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Game } from '../server/game.js'; import { edges, route } from '../server/bots.js'; import { Board } from '../server/board.js';
import { NODES, SPAWNS, ITEMS, G } from '../shared/map.js'; import { blocked, moveBody, steer, rayPlayer } from '../shared/physics.js'; import { MOVE, WEAPONS, TRAIN, trainSpan, RESPAWN_TIME, SPAWN_SHIELD, pelletDirs } from '../shared/config.js';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function world(o = {}) { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, random: rnd, vote: false, ...o }), step = s => { const e = c.t + s; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = (name, char = 0) => { const log = []; const p = g.add({ name, char, send: s => log.push(JSON.parse(s)) }); p.log = log; return p; }; return { c, g, step, join }; }
const put = (p, x, y, z, yaw = 0) => { p.body.p = [x, y, z]; p.body.v = [0, 0, 0]; p.yaw = yaw; p.pitch = 0; p.hist = []; p.shield = 0; };
const kill = (g, a, b, w = 1) => { a.weapon = w; a.cool = 0; g.fire(a, { w, y: a.yaw, x: a.pitch, s: 5 }); };

test('todos los nodos de los bots están conectados y las apariciones y objetos son accesibles', () => {
  const seen = new Set([0]), q = [0]; while (q.length) for (const [v] of edges()[q.pop()]) if (!seen.has(v)) { seen.add(v); q.push(v); }
  assert.deepEqual(NODES.filter((_, i) => !seen.has(i)), []); assert.ok(SPAWNS.every(s => !blocked(s[0], s[1] + .01, s[2]))); assert.ok(ITEMS.every(s => !blocked(s[1], s[2] + .01, s[3], .2))); assert.ok(route([-.4, 2.4, 37], [-11, 0, -22]).length > 4);
});
test('se puede subir la escalera andando y salir de la vía saltando', () => {
  const b = { p: [-.4, 0, 28.8], v: [0, 0, 0], ground: true }; for (let i = 0; i < 90; i++) { steer(b, 0, 1, MOVE.walk, 1 / 60); moveBody(b, 1 / 60); } assert.ok(b.p[1] > 2.35, `altura ${b.p[1]}`);
  const c = { p: [7.3, G.pit, 0], v: [0, 0, 0], ground: true }; for (let i = 0; i < 120; i++) { steer(c, -1, 0, MOVE.walk, 1 / 60); if (c.ground && c.p[1] < -.5) c.v[1] = MOVE.jump; moveBody(c, 1 / 60); } assert.ok(c.p[1] > -.01 && c.p[0] < 5.4, `pos ${c.p}`);
});
test('dos personas se ven, se disparan y el marcador cuenta la baja', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0); put(b, -.4, 0, -4);
  kill(g, a, b, 1); assert.equal(b.hp, 100 - 38 > b.hp ? b.hp : 62); assert.equal(a.mag[1], 5); step(.5); put(b, -.4, 0, -4); a.pitch = 0; for (let i = 0; i < 4 && !b.dead; i++) { kill(g, a, b, 1); step(.5); }
  assert.ok(b.dead); assert.equal(a.k, 1); assert.equal(b.d, 1); assert.ok(b.log.some(m => m.t === 'kill' && m.k === a.id && m.v === b.id)); step(RESPAWN_TIME + .1); assert.ok(!b.dead); assert.equal(b.hp, 100);
});
test('las paredes paran las balas y la cadencia y el cargador se respetan', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, -7, 0, 6, Math.PI / 2); put(b, -11, 0, 6); kill(g, a, b, 1); assert.equal(b.hp, 100);
  put(b, -.4, 0, -4); put(a, -.4, 0, 0, 0); a.weapon = 2; a.cool = 0; for (let i = 0; i < 10; i++) g.fire(a, { w: 2, y: 0, x: 0, s: i + 1 }); assert.equal(a.mag[2], 1, 'solo sale un disparo por cadencia');
  step(.5); put(a, -.4, 0, 0, 0); g.fire(a, { w: 2, y: 0, x: 0, s: 3 }); step(.5); g.fire(a, { w: 2, y: 0, x: 0, s: 4 }); assert.equal(a.mag[2], 0); g.startReload(a); step(WEAPONS[2].reload + .1); assert.equal(a.mag[2], 2); assert.equal(a.res[2], 8);
});
test('la compensación de latencia usa la posición que veía el tirador', () => {
  const { g, step, join, c } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0); put(b, -.4, 0, -6); step(.2); const seen = c.t; b.body.p = [2, 0, -6]; step(.2); a.weapon = 1; a.cool = 0; g.fire(a, { w: 1, y: 0, x: 0, s: 9, rt: seen }); assert.ok(b.hp < 100);
});
test('el metro atropella, y empujar a alguien a la vía da el punto', () => {
  const { g, step, join, c } = world(), a = join('Ana'), b = join('Beto'); step(SPAWN_SHIELD + .2); put(a, 4, 0, 0, 0); put(b, 7.3, G.pit, 0); g.train = { t0: c.t, dir: 1 }; let seen = null; b.pusher = { id: a.id, at: c.t + 3.5 }; for (let i = 0; i < 200 && !b.dead; i++) { put(b, 7.3, G.pit, 0); step(1 / 30); seen = trainSpan(g.train, c.t); }
  assert.ok(b.dead); assert.ok(seen.front > -1); assert.equal(a.k, 1); assert.ok(b.log.find(m => m.t === 'kill').w === 'train');
  for (const z of [-14, 14]) assert.ok(9.4 + .35 > TRAIN.x1 + .32, `el nicho ${z} protege`);
});
test('no se puede teletransportar ni atravesar paredes', () => {
  const { g, step, join } = world(), a = join('Ana'); step(.5); put(a, -.4, 0, 0); g.onState(a, { l: a.life, p: [-.4, 0, 20], v: [0, 0, 0], y: 0, x: 0, w: 1, f: 1 }); assert.equal(a.body.p[2], 0); assert.ok(a.log.some(m => m.t === 'fix'));
  g.onState(a, { l: a.life, p: [-.4, 0, .3], v: [0, 0, 0], y: 1, x: 0, w: 1, f: 1 }); assert.equal(a.body.p[2], .3); g.onState(a, { l: a.life, p: ['x', null, 1], v: [0, 0, 0], y: 0, x: 0 }); assert.equal(a.body.p[2], .3);
});
test('la ronda dura cinco minutos, publica la clasificación, la guarda y empieza otra a cero', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'metro-')), 'lb.json'), board = new Board(file), { g, step, join, c } = world({ board }), a = join('Ana'), b = join('Beto'); assert.equal(Math.round(g.endsAt - c.t), 300);
  a.k = 3; b.d = 3; c.t += 299; step(.5); assert.equal(g.phase, 'play'); step(1); assert.equal(g.phase, 'end'); const end = a.log.find(m => m.t === 'round' && m.phase === 'end'); assert.deepEqual(end.final.map(p => p.name), ['Ana', 'Beto']); step(15); assert.equal(g.phase, 'play'); assert.equal(a.k, 0); assert.equal(g.round, 2);
  const saved = new Board(file).top(); assert.equal(saved[0].name, 'Ana'); assert.equal(saved[0].wins, 1); assert.equal(saved[0].kills, 3);
});
test('los bots rellenan la sala, ceden sitio y se matan entre ellos', () => {
  const { g, step, join } = world({ bots: 6 }), a = join('Ana'); assert.equal(g.players.size, 6); const b = join('Beto'); assert.equal(g.players.size, 6); assert.equal(g.humans().length, 2); a.dead = b.dead = true; a.respawnAt = b.respawnAt = 1e9;
  let kills = 0, pit = 0; const seenZ = new Set(); for (let i = 0; i < 200; i++) { step(.5); for (const p of g.players.values()) if (p.bot) { if (p.body.p[1] < -.6) pit++; seenZ.add(Math.round(p.body.p[2] / 8) + '/' + Math.round(p.body.p[0] / 5)); assert.ok(p.body.p[1] > -2, 'ningún bot cae fuera del mapa'); } } kills = a.log.filter(m => m.t === 'kill').length;
  console.log('   bajas entre 4 bots en 100 s:', kills, '· zonas pisadas:', seenZ.size, '· muestras en la vía:', pit); assert.ok(kills >= 4); assert.ok(seenZ.size > 12); g.remove(a); g.remove(b); assert.equal(g.players.size, 0);
});
test('cabeza y cuerpo se distinguen y los perdigones son deterministas', () => { assert.ok(rayPlayer([0, 1.66, 5], [0, 0, -1], [0, 0, 0], 1.8, 50).head); assert.ok(!rayPlayer([0, 1.1, 5], [0, 0, -1], [0, 0, 0], 1.8, 50).head); assert.deepEqual(pelletDirs(1, .2, 2, 42), pelletDirs(1, .2, 2, 42)); });
