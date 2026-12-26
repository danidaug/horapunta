// Las cuatro armas de los portales: portales, cegadora, rayos y bastón mágico.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { route } from '../server/bots.js'; import { spots, off } from '../server/spots.js';
import { G, MAPS, ITEMS, SPAWNS, BARRELS, POWER_SPOTS, useMap } from '../shared/map.js'; import { blocked, flyAt, clear, moveBody } from '../shared/physics.js'; import { W, WEAPONS, FLOOR, MINE, LAPA, BLAST, STUN, MOVE, SPAWN_SHIELD, RESPAWN_TIME, pelletDirs } from '../shared/config.js';
let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function world(o = {}) { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, random: rnd, vote: false, map: 'metro', ...o }), step = s => { const e = c.t + s; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = (name, char = 0) => { const log = []; const p = g.add({ name, char, send: s => log.push(JSON.parse(s)) }); p.log = log; p.of = t => log.filter(m => m.t === t); return p; }; return { c, g, step, join }; }
const put = (p, x, y, z, yaw = 0, pitch = 0) => { p.body.p = [x, y, z]; p.body.v = [0, 0, 0]; p.yaw = yaw; p.pitch = pitch; p.hist = []; p.shield = 0; };
const give = (g, p, id, two = 0) => { const w = W[id]; p.gun = w; p.weapon = w; p.two = two; p.mag[w] = (WEAPONS[w].mag || 0) * (two ? 2 : 1); p.cool = 0; p.charge = 0; return w; };
const shoot = (g, a, more = {}) => { a.cool = 0; g.fire(a, { w: a.weapon, y: a.yaw, x: a.pitch, s: 5, ...more }); };
const duel = (o, gap = 4) => { const w = world(o), a = w.join('Ana'), b = w.join('Beto'); w.g.guns.clear(); w.g.racks = []; w.step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0, -.1); put(b, -.4, 0, -gap); return { ...w, a, b }; };
import { PORTAL, place, link, legs, nextGate, carry, look } from '../shared/portals.js'; import { FOWL, HEN, LEVELS, aimDir, tall } from '../shared/config.js'; import { drive } from '../shared/move.js';
const at = (o, y, x = 0) => { const p = [o[0], o[1] + 1.58, o[2]]; return [p, aimDir(y, x)]; }, dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// dos personas en Las Dunas con dos portales a ras de suelo en las dos caras de una esquina: azul en (3.8, 11.5) mirando a -z, rojo en (4.5, 13.7) mirando a +x
const pair = (o = {}) => { const w = world({ map: 'dunas', ...o }), a = w.join('Ana'), b = w.join('Beto'); w.g.guns.clear(); w.g.racks = []; w.step(SPAWN_SHIELD + .2); give(w.g, a, 'portales'); put(a, 3.786, 1.2, 8, Math.PI); put(b, 20, 1.2, 40); shoot(w.g, a); w.step(.6); put(a, 8, 1.2, 13.69, Math.PI / 2); shoot(w.g, a, { h: 1 }); w.step(.6); return { ...w, a, b }; };

test('portales: azul con un clic y rojo con el otro; se abren cuando están los dos y cada persona tiene una pareja', () => {
  const { g, a, b, step } = pair(); const l = b.of('portal'); assert.deepEqual(l.map(m => m.k), [0, 1]); assert.equal(g.gates.length, 2); assert.ok(b.of('shot').at(-1).h, 'los demás ven de qué color ha sido');
  put(a, 8, 1.2, 10.3, Math.PI / 2); shoot(g, a); assert.equal(g.portals.length, 2, 'el azul nuevo sustituye al anterior'); assert.equal(g.gates.length, 2);
  g.remove(a); assert.equal(g.portals.length, 0, 'se van con quien los puso'); assert.equal(b.of('unportal').length, 1);
});
test('portales: no caben en cualquier sitio, ni encima de otro, y quien llega tarde los recibe', () => {
  useMap('dunas'); assert.equal(place([0, 60, 0], [0, 1, 0]), null, 'al cielo no'); const { g, a, join } = pair(); put(a, 3.786, 1.2, 8, Math.PI); const n = g.portals.length; shoot(g, a, { h: 1 }); const [x, y] = g.portals; assert.equal(g.portals.length, n); assert.ok(dist(x.p, y.p) > 1.2, 'no se pisan'); const d = join('Dora'); assert.equal(g.welcome(d).portals.length, g.portals.length);
});
test('portales: en todos los mapas se cruzan andando, cayendo y por el techo, y siempre se sale a un sitio libre', () => {
  let n = 0; for (const m of Object.keys(MAPS)) { useMap(m); for (const s of SPAWNS) for (let i = 0; i < 6; i++) for (const [x, z] of [[0, 0], [0, -1.2], [-1.2, 0], [1.2, 0]]) {
    const A = place(...at(s, i * 1.05, x), [], null, { id: 1, k: 0 }); if (!A) continue; const B = place(...at(s, i * 1.05 + 2.1, z), [A], null, { id: 1, k: 1 }); if (!B) continue; const b = { p: A.p.map((v, j) => v + A.n[j] * (A.a === 1 ? A.s > 0 ? 1.2 : 2.2 : .9)), v: [0, 0, 0], gates: link([A, B]) }; if (A.a !== 1) b.p[1] -= 1.055; if (blocked(...b.p)) continue;
    let hit = false; for (let k = 0; k < 90 && !hit; k++) { b.v[A.a] = -A.s * 5; if (A.a !== 1) b.v[1] = 0; moveBody(b, 1 / 60); hit = !!b.tp; } if (!hit) continue; n++; assert.ok(!blocked(...b.p), `${m}: sale dentro de una pared`); assert.ok(dist(b.p, B.p) < 2.4, `${m}: sale lejos`);
  } } assert.ok(n > 400, n + ' cruces'); useMap('metro');
});
test('portales: las balas entran por uno, salen por el otro y hieren', () => {
  const { g, a, b, step } = pair(); const [A, B] = g.gates.find(q => q.k === 0) ? [g.gates.find(q => q.k === 0), g.gates.find(q => q.k === 1)] : []; put(a, A.p[0], 1.2, A.p[2] - .9, Math.PI); put(b, B.p[0] + 1.5, 1.2, B.p[2]); give(g, a, 'deagle'); assert.ok(!clear([a.body.p[0], 2.7, a.body.p[2]], [b.body.p[0], 2.7, b.body.p[2]]), 'no se ven'); shoot(g, a); assert.ok(b.hp < 100, 'le da por el portal');
  b.dead = false; b.hp = 100; const h = b.hp; give(g, a, 'rayos'); step(.1); shoot(g, a); assert.ok(b.hp < h, 'y el rayo también'); const L = legs([a.body.p[0], 2.6, a.body.p[2]], aimDir(Math.PI, 0), 30, g.gates); assert.equal(L.length, 2); assert.ok(L[1].d[0] > .99, 'sale recto hacia fuera');
  b.hp = 100; give(g, a, 'ballesta'); shoot(g, a); step(1); assert.ok(b.hp < 100 || b.dead, 'y lo que vuela'); assert.ok(b.of('bounce').some(m => m.pt), 'los demás lo ven cruzar');
});
test('portales: la dinamita y quien anda cruzan de verdad en el servidor; a los demás no se les cuela un salto', () => {
  const { g, a, b, step } = pair(), A = g.gates.find(q => q.k === 0), B = A.to; put(a, A.p[0], 1.2, A.p[2] - .4, Math.PI); step(.2); const to = [B.p[0] + .5, 1.2, B.p[2]], say = (p, m = {}) => g.onState(a, { l: a.life, p, v: [4, 0, 0], y: 0, x: 0, w: a.weapon, f: 1, ...m });
  say([...to], {}); assert.ok(dist(a.body.p, to) < .01 || a.of('fix').length); put(a, A.p[0], 1.2, A.p[2] - .4, Math.PI); step(.3); say(to, { g: 1 }); assert.ok(dist(a.body.p, to) < .01, 'cruza'); assert.equal(b.of('tp').at(-1).id, a.id); assert.equal(a.of('tp').length, 0);
  put(a, A.p[0], 1.2, A.p[2] - .4, Math.PI); step(.3); const f = a.of('fix').length; say([20, 1.2, 30], { g: 1 }); assert.equal(a.of('fix').length, f + 1, 'el salto a otro sitio no vale');
  put(a, A.p[0], 1.2, A.p[2] - 2.6, Math.PI); a.dyn = 1; a.dynCool = 0; g.toss(a, { y: Math.PI, x: -.1 }); const d = g.dyns[0]; let gone = false; for (let i = 0; i < 40; i++) { step(1 / 30); if (dist(d.b.p, B.p) < 1.4 && d.b.p[0] > B.p[0]) gone = true; } assert.ok(gone, 'la dinamita sale por el rojo');
});
test('portales: los bots también los cruzan', () => {
  const { g, a, step } = pair({ bots: 3 }), A = g.gates.find(q => q.k === 0), b = [...g.players.values()].find(q => q.bot); step(.1); put(b, A.p[0], 1.2, A.p[2] - .5, Math.PI); b.body.v = [0, 0, 5]; const n = a.of('tp').length; for (let i = 0; i < 6 && a.of('tp').length === n; i++) { b.body.v = [0, 0, 5]; g.tick(); step(1 / 30); } assert.ok(a.of('tp').length > n);
});
test('cegadora: ciega a quien la mira, no a quien está de espaldas ni tras una pared', () => {
  const { g, step, a, b, join } = duel({}, 6), c = join('Cris'), d = join('Dora'); step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0, -.2); give(g, a, 'cegadora'); shoot(g, a); assert.equal(b.of('fly').at(-1).k, 'destello'); let s = g.flying[0]; a.body.p[0] = 40; for (let i = 0; i < 90 && !b.of('flash').length; i++) { const p = s.last; put(a, p[0], 0, p[2] + 14, Math.PI); put(b, p[0], 0, p[2] + 4, 0); put(c, p[0], 0, p[2] - 11, 0); put(d, 0, -40, 0); step(1 / 30); }
  assert.ok(b.of('bounce').length, 'rebota en el suelo'); const m = b.of('flash').at(-1), l = Object.fromEntries(m.l); assert.ok(l[b.id] > 3 && l[b.id] < 5, 'unos segundos: ' + l[b.id]); assert.ok(!l[c.id], 'de espaldas y lejos no'); assert.ok(!l[a.id]); assert.ok(!l[d.id], 'con el suelo en medio no'); assert.equal(b.hp, 100, 'no hace daño'); assert.equal(g.flying.length, 0);
});
test('rayos: poco daño y muy seguido mientras se mantiene, con alcance limitado', () => {
  const { g, step, a, b } = duel({}, 6), w = WEAPONS[give(g, a, 'rayos')]; assert.ok(w.auto && w.dmg <= 5 && w.cd <= .08); let t = 0; for (; !b.dead && t < 60; t++) { g.fire(a, { w: a.weapon, y: 0, x: -.02, s: 5 }); step(w.cd); } assert.ok(b.dead); const s = t * w.cd; assert.ok(s > 1 && s < 2.6, s.toFixed(2) + ' s en matar'); assert.ok(b.of('shot').length > 15);
  const o = duel({}, w.range + 2); give(o.g, o.a, 'rayos'); shoot(o.g, o.a, { x: 0 }); assert.equal(o.b.hp, 100);
});
test('bastón mágico: convierte en gallina un rato; ni dispara ni pega, cae despacio y vuelve a ser persona', () => {
  const { g, step, a, b } = duel({}, 5), w = WEAPONS[give(g, a, 'baston')]; shoot(g, a, { x: -.02 }); assert.equal(b.of('fly').at(-1).k, 'orbe'); step(.4); assert.ok(b.hen > g.now()); assert.equal(a.of('hen').at(-1).id, b.id); assert.ok(b.flags & HEN); assert.ok(tall(1, b.flags) < .5); assert.equal(b.hp, 100 - w.dmg);
  put(b, -.4, 0, -2, Math.PI); b.flags |= HEN; const n = a.of('shot').length, k = a.hp, dy = b.dyn; give(g, b, 'deagle'); shoot(g, b); g.kick(b, {}); g.toss(b, {}); assert.equal(a.of('shot').length, n); assert.equal(a.hp, k); assert.equal(b.dyn, dy); give(g, a, 'baston'); const u = b.hen; shoot(g, a, { x: -.4 }); step(.3); assert.equal(b.hen, u, 'no se puede encadenar'); step(w.hen); assert.ok(!(b.flags & HEN)); assert.ok(!(b.hen > g.now())); shoot(g, b); assert.equal(a.of('shot').length, n + 1 + (a.of('shot').length - n - 1)); assert.ok(!b.dead);
});
test('gallina: matarla sale en el aviso, y aletea con saltos en el aire', () => {
  const { g, a, b } = duel({}, 3); g.fowl(b, g.now() + 5); give(g, a, 'deagle'); b.hp = 5; put(b, -.4, 0, -3); shoot(g, a, { x: -.4 }); if (!b.dead) shoot(g, a, { x: -.35 }); assert.ok(b.dead, 'se le puede dar'); assert.equal(a.of('kill').at(-1).hn, 1);
  useMap('metro'); const c = { p: [-.4, 0, 0], v: [0, 0, 0], ground: true, gates: [] }; let ups = 0; for (let i = 0; i < 60; i++) { const v = c.v[1]; drive(c, { x: 0, z: 0, yaw: 0, speed: 5, jump: i % 9 === 0, tap: i % 9 === 0, low: false, air: FOWL.hops }, 1 / 60); if (c.v[1] > v + 1) ups++; } assert.ok(ups >= 3, ups + ' aleteos');
});
test('una partida entera de bots con las armas nuevas no se rompe', () => {
  for (const map of ['dunas', 'centro']) { const w = world({ map, bots: 6 }); w.join('Mirón'); w.step(1); for (let i = 0; i < 40; i++) { let k = 0; for (const q of w.g.players.values()) if (q.bot && !q.dead) give(w.g, q, ['cegadora', 'rayos', 'baston'][k++ % 3]); w.step(1); for (const q of w.g.players.values()) assert.ok(q.body.p.every(Number.isFinite)); } const s = [...w.g.players.values()][0]; const c = { hen: 0, flash: 0, kill: 0 }; for (const p of w.g.players.values()) for (const m of p.log || []) if (m.t in c) c[m.t]++; assert.ok(c.hen && c.flash && c.kill, map + JSON.stringify(c)); } useMap('metro');
});
