// Armas que se cogen del suelo: recogida, cambio, lanzamiento y lo especial de cada una.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { route } from '../server/bots.js'; import { spots, off } from '../server/spots.js';
import { G, MAPS, RACKS, ITEMS, SPAWNS, BARRELS, POWER_SPOTS, useMap, NODES } from '../shared/map.js'; import { blocked, flyAt, clear, moveBody } from '../shared/physics.js'; import { W, WEAPONS, FLOOR, MINE, LAPA, BLAST, STUN, MOVE, SPAWN_SHIELD, RESPAWN_TIME, pelletDirs } from '../shared/config.js';
let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function world(o = {}) { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, random: rnd, vote: false, map: 'metro', ...o }), step = s => { const e = c.t + s; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = (name, char = 0) => { const log = []; const p = g.add({ name, char, send: s => log.push(JSON.parse(s)) }); p.log = log; p.of = t => log.filter(m => m.t === t); return p; }; return { c, g, step, join }; }
const put = (p, x, y, z, yaw = 0, pitch = 0) => { p.body.p = [x, y, z]; p.body.v = [0, 0, 0]; p.yaw = yaw; p.pitch = pitch; p.hist = []; p.shield = 0; };
const give = (g, p, id, two = 0) => { const w = W[id]; p.gun = w; p.weapon = w; p.two = two; p.mag[w] = (WEAPONS[w].mag || 0) * (two ? 2 : 1); p.cool = 0; p.charge = 0; return w; };
const shoot = (g, a, more = {}) => { a.cool = 0; g.fire(a, { w: a.weapon, y: a.yaw, x: a.pitch, s: 5, ...more }); };
const duel = (o, gap = 4) => { const w = world(o), a = w.join('Ana'), b = w.join('Beto'); w.g.guns.clear(); w.g.racks = []; w.step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0, 0, -.1); put(b, -.4, 0, -gap); return { ...w, a, b }; };

test('cada mapa tiene muchos sitios para las armas, libres y a los que se llega andando', () => {
  for (const id of Object.keys(MAPS)) { useMap(id); const l = spots(); assert.ok(l.length >= RACKS.length * 3, `${id}: ${l.length} sitios`); for (const [x, y, z] of l) { assert.ok(!blocked(x, y + .01, z, .36, 1.2), `${id} ${[x, y, z]} tapado`); if (id !== 'metro' || y >= 0) assert.ok(route(SPAWNS[0].slice(0, 3), [x, y, z]).length, `${id} ${[x, y, z]} sin camino`); for (const s of [...SPAWNS, ...ITEMS.map(i => i.slice(1)), ...BARRELS, ...POWER_SPOTS]) assert.ok(off(s, [x, y, z]) > 1.15, `${id} ${[x, y, z]} encima de ${s}`); } } useMap('metro');
});
test('las armas salen al azar: pocas, repartidas y nunca dos veces seguidas la misma en el mismo sitio', () => {
  for (const map of Object.keys(MAPS)) {
    const { g } = world({ map }), n = Math.round(RACKS.length * FLOOR.some), at = new Set(), kinds = new Set(), last = new Map(); let first = '', same = 0; assert.ok(n < RACKS.length);
    for (let i = 0; i < 60; i++) { g.layGuns(); const l = [...g.guns.values()]; assert.equal(l.length, n, map); const key = l.map(q => q.p + ':' + q.w).sort().join('|'); if (key === first) same++; first = key; for (const q of l) { const s = String(q.p); assert.notEqual(last.get(s), q.w, 'repite arma en el mismo sitio'); last.set(s, q.w); at.add(s); kinds.add(WEAPONS[q.w].id); for (const o of l) assert.ok(o === q || off(o.p, q.p) > 1.5, 'amontonadas'); } const ids = l.map(q => q.w).filter(w => w !== W.smg); assert.equal(new Set(ids).size, ids.length, 'solo el subfusil sale repetido'); }
    assert.equal(same, 0); assert.ok(at.size > RACKS.length * 2, `${map}: ${at.size} sitios usados`); const all = WEAPONS.filter(w => w.found).map(w => w.id), ban = MAPS[map].INFO.ban || []; assert.deepEqual([...kinds].sort(), all.filter(k => !ban.includes(k)).sort(), map);
  } useMap('metro');
});
test('se coge al pasar por encima, vuelve a salir y no se recarga', () => {
  const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); step(.1); const n = g.guns.size, q = [...g.guns.values()].find(x => x.p[1] >= 0), was = [...q.p], r = q.rack; q.w = W.smg; q.mag = 32; put(b, 0, 0, 24); put(a, ...was); step(.1); assert.equal(a.gun, W.smg); assert.equal(a.mag[W.smg], 32); assert.equal(g.guns.size, n - 1); assert.equal(b.of('ungun').at(-1).id, a.id); assert.equal(a.of('ammo').at(-1).g, W.smg);
  put(a, 0, 0, 20); a.weapon = W.smg; a.mag[W.smg] = 3; g.startReload(a); assert.equal(a.reloadEnd, 0); step(FLOOR.respawn + .2); assert.equal(g.guns.size, n); assert.notDeepEqual(r.p, was, 'vuelve a salir en otro sitio'); assert.deepEqual(b.of('gun').at(-1).p, r.p);
});
test('dos subfusiles: uno en cada mano, con el doble de balas y más cadencia', () => {
  const { g, step, a, b } = duel(); give(g, a, 'smg'); a.mag[W.smg] = 20; g.lay(W.smg, [-.4, 0, 0], 32, 0); step(.05); assert.equal(a.two, 1); assert.equal(a.mag[W.smg], 52); shoot(g, a); assert.equal(b.of('shot').at(-1).two, 1); const cd = a.cool - g.now(); assert.ok(cd < .05, String(cd)); g.snapshot(g.now()); assert.ok(b.of('snap').at(-1).l.find(p => p[0] === a.id)[8] & 2048);
  g.lay(W.smg, [-.4, 0, 0], 32, 0); step(.05); assert.equal(a.mag[W.smg], 64, 'tope'); const m = g.guns.size; g.lay(W.smg, [-.4, 0, 0], 32, 0); step(.05); assert.equal(g.guns.size, m + 1, 'llena no recoge más'); assert.deepEqual(pelletDirs(1, 0, W.smg, 9, 0, 1), pelletDirs(1, 0, W.smg, 9, 0, 1)); assert.notDeepEqual(pelletDirs(1, 0, W.smg, 9, 0, 1), pelletDirs(1, 0, W.smg, 9, 0));
});
test('con otra arma encima no se coge sola; con la E se cambian', () => {
  const { g, step, a } = duel(); give(g, a, 'katana'); g.lay(W.rocket, [-.4, 0, .3], 4, 0); step(.1); assert.equal(a.gun, W.katana); g.swap(a); assert.equal(a.gun, W.rocket); assert.equal(a.mag[W.rocket], 4); assert.deepEqual([...g.guns.values()].map(q => q.w), [W.katana]); step(.2); assert.equal(a.gun, W.rocket); g.swap(a); assert.equal(a.gun, W.katana); assert.equal(g.guns.size, 1);
  // no se puede usar un arma que no se tiene
  g.onState(a, { l: a.life, p: a.body.p, v: [0, 0, 0], y: 0, x: 0, w: W.minigun, f: 1 }); assert.notEqual(a.weapon, W.minigun); a.weapon = W.minigun; const n = a.of('ammo').length; shoot(g, a); assert.equal(a.of('ammo').length, n);
});
test('al morir se cae el arma y la puede coger otra persona; vacía desaparece', () => {
  const { g, step, a, b, c } = duel(); give(g, b, 'minigun'); b.mag[W.minigun] = 77; g.damage(b, a, 500, { w: 1, at: [0, 0, 0], dir: [0, 0, -1] }); const q = [...g.guns.values()]; assert.equal(q.length, 1); assert.deepEqual([q[0].w, q[0].mag], [W.minigun, 77]); assert.equal(b.gun, 0); put(a, ...q[0].p); step(.05); assert.equal(a.gun, W.minigun); assert.equal(a.mag[W.minigun], 77);
  a.mag[W.minigun] = 0; g.damage(a, b, 500, { w: 1, at: [0, 0, 0], dir: [0, 0, -1] }); assert.equal(g.guns.size, 0); step(RESPAWN_TIME + .1); assert.equal(a.gun, 0); assert.equal(a.weapon, 1); g.lay(W.canon, [0, 0, 20], 1, 0, { until: g.now() + 1 }); step(1.2); assert.equal(g.guns.size, 0, 'lo tirado caduca');
});
test('lanzar el arma: hace daño, y con balas se queda en el suelo', () => {
  let { g, step, a, b } = duel({}, 5); give(g, a, 'smg'); a.mag[W.smg] = 0; g.hurl(a, { y: 0, x: -.06 }); assert.equal(a.gun, 0); assert.equal(a.weapon, 1); assert.equal(b.of('fly').at(-1).k, 'gun'); step(.6); assert.equal(b.hp, 100 - FLOOR.throw.dmg); assert.equal(b.of('hit').at(-1).w, 'gun'); assert.equal(g.guns.size, 0, 'vacía no se recoge'); assert.equal(b.of('land').at(-1).e, 1);
  put(b, -11, 0, 0); give(g, a, 'canon'); a.mag[W.canon] = 2; g.hurl(a, { y: 0, x: .1 }); step(2); const q = [...g.guns.values()][0]; assert.equal(q.w, W.canon); assert.equal(q.mag, 2); assert.ok(Math.abs(q.p[1]) < .02, `en el suelo: ${q.p}`); assert.ok(q.p[2] < -4); const s = b.of('fly').at(-1), l = b.of('land').at(-1); assert.ok(Math.abs(flyAt(s, s.t0 + (s.p[2] - l.p[2]) / -s.v[2])[1] - l.p[1]) < .3, 'el navegador dibuja el mismo vuelo'); b.hp = 10; put(b, -.4, 0, -5); give(g, a, 'katana'); a.cool = 0; g.hurl(a, { y: 0, x: -.06 }); step(.6); assert.ok(b.dead); assert.equal(a.of('kill').at(-1).w, 'gun');
});
test('trabuco: brutal pegado y ridículo de lejos', () => {
  const hp = gap => { const { g, a, b } = duel({}, gap); give(g, a, 'trabuco'); shoot(g, a); return b.dead ? 0 : b.hp; }; assert.equal(hp(1.6), 0); assert.ok(hp(8) >= 60, String(hp(8))); const { g, a } = duel(); give(g, a, 'trabuco'); shoot(g, a); assert.ok(a.boost.v >= 8, 'el retroceso cuenta como empujón');
});
test('atraviesamuros: hay que cargarlo, atraviesa la pared y a varias personas', () => {
  const { g, step, a, b, join, c } = duel({ map: 'oficina' }); useMap('oficina'); const d = join('Cris'); step(SPAWN_SHIELD + .2); const row = () => { put(a, 1.2, 0, -4, -Math.PI / 2, -.12); put(b, 4.2, 0, -4); put(d, 6.6, 0, -4); }; row(); assert.ok(!clear([1.2, 1.5, -4], [4.2, 1.5, -4]), 'hay pared'); give(g, a, 'canon'); shoot(g, a); assert.equal(b.hp, 100, 'sin cargar no dispara'); assert.equal(a.mag[W.canon], 4);
  g.hold(a, true); step(.4); row(); shoot(g, a); assert.equal(b.hp, 100, 'a medio cargar tampoco'); step(.6); row(); shoot(g, a); assert.ok(b.dead && d.dead); assert.equal(a.k, 2); assert.equal(a.mag[W.canon], 3); assert.equal(a.charge, 0); useMap('metro');
});
test('lanzacohetes: vuela, explota al chocar y sirve para saltar', () => {
  const { g, step, a, b } = duel({}, 12); give(g, a, 'rocket'); shoot(g, a, { x: -.02 }); const f = b.of('fly').at(-1); assert.equal(f.k, 'rocket'); assert.equal(f.g, 0); assert.equal(b.hp, 100); step(.7); assert.ok(b.dead); assert.equal(a.of('boom').at(-1).k, 'roc'); assert.equal(a.of('boom').at(-1).n, f.n); assert.equal(a.of('kill').at(-1).e, 'roc');
  put(a, -.4, 0, 0, 0, -1.5); a.hp = 100; shoot(g, a); step(.2); assert.ok(a.hp > 60 && a.hp < 100, `se quita poco: ${a.hp}`); assert.ok(a.of('hit').at(-1).imp[1] > 7, 'sale por los aires');
});
test('catana: corta de cerca y la embestida mata a quien pilla por el camino', () => {
  const { g, step, a, b, join, c } = duel({}, 2.2); give(g, a, 'katana'); shoot(g, a); assert.equal(b.hp, 45); assert.equal(a.mag[W.katana], 0); shoot(g, a); assert.ok(b.dead); const d = join('Cris'); step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0); put(d, -.4, 0, -4.2); shoot(g, a, { h: 1 }); assert.equal(d.hp, 100, 'aún no llega'); assert.equal(d.of('shot').at(-1).h, 1);
  for (let i = 1; i <= 10; i++) { a.body.p[2] = -i * .42; step(1 / 30); } assert.ok(d.dead, `vida ${d.hp}`); assert.ok(a.cool > g.now() + .5, 'y luego hay que esperar'); put(d, -.4, 0, -2); d.dead = false; d.hp = 100; put(a, -.4, 0, 0, Math.PI); shoot(g, a); assert.equal(d.hp, 100, 'detrás no');
});
test('cuchillo: tajo rápido con el izquierdo y cuchillada fuerte, más lenta, con el derecho', () => {
  const { g, step, a, b } = duel({}, 1.5), K = WEAPONS[0], again = () => { b.dead = false; b.hp = 100; b.shield = 0; put(a, -.4, 0, 0, 0, -.1); put(b, -.4, 0, -1.5); }; a.weapon = 0; shoot(g, a); assert.equal(b.hp, 100 - K.dmg); assert.equal(b.of('shot').at(-1).h, undefined); assert.ok(Math.abs(a.cool - g.now() - K.cd) < .05);
  assert.ok(K.stab.dmg > K.dmg * 2 && K.stab.cd > K.cd * 2); again(); shoot(g, a, { h: 1 }); assert.equal(b.of('shot').at(-1).h, 1); assert.equal(b.hp, 100, 'tarda en llegar'); assert.ok(a.cool - g.now() > K.stab.cd - .05); step(K.stab.wait - .1); assert.equal(b.hp, 100); step(.2); assert.equal(b.hp, 100 - K.stab.dmg); step(1); assert.equal(b.hp, 100 - K.stab.dmg, 'una sola vez');
  again(); shoot(g, a, { h: 1 }); a.weapon = 1; step(.5); assert.equal(b.hp, 100, 'al cambiar de arma no sale'); a.weapon = 0; again(); shoot(g, a, { h: 1 }); put(b, -.4, 0, -4); step(.5); assert.equal(b.hp, 100, 'si se aparta, falla'); again(); shoot(g, a, { h: 1 }); a.dead = true; step(.5); assert.equal(b.hp, 100, 'si cae antes, tampoco'); a.dead = false;
  a.weapon = 0; g.inspect(a); g.inspect(a); assert.equal(b.of('look').length, 1, 'sin repetir'); a.weapon = 1; step(1); g.inspect(a); assert.equal(b.of('look').length, 1);
});
test('táser: paraliza un momento, sin poder encadenarlo', () => {
  const { g, step, a, b } = duel({}, 5); give(g, a, 'taser'); shoot(g, a); assert.equal(b.hp, 90); const s = a.of('stun').at(-1); assert.equal(s.id, b.id); g.fire(b, { w: 1, y: 0, x: 0, s: 1 }); assert.equal(b.mag[1], 6, 'no puede disparar'); g.kick(b, { y: Math.PI }); assert.equal(a.of('kick').length, 0); step(1); shoot(g, a); assert.equal(a.of('stun').length, 1, 'sin encadenar'); step(.8); g.fire(b, { w: 1, y: 0, x: 0, s: 1 }); assert.equal(b.mag[1], 5); step(STUN.safe); shoot(g, a); assert.equal(a.of('stun').length, 2);
});
test('minas: se arman, no saltan con quien las pone, matan a quien las pisa y se revientan a tiros', () => {
  const { g, step, a, b } = duel({}, 9); give(g, a, 'mina'); shoot(g, a, { x: -.9 }); assert.equal(g.mines.length, 1); const m = b.of('mine').at(-1); assert.ok(m.p[1] < .05 && m.a === 1 && m.p[2] < -.5, String(m.p)); assert.equal(a.mag[W.mina], 2); put(b, m.p[0], 0, m.p[2]); step(MINE.arm * .8); assert.ok(!b.dead, 'aún no está armada'); step(.3); assert.ok(b.dead); assert.equal(a.of('kill').at(-1).e, 'min'); assert.equal(a.k, 1); assert.equal(g.mines.length, 0);
  put(a, -.4, 0, 4); a.hp = 100; shoot(g, a, { x: -.9 }); step(1.5); put(a, ...g.mines[0].p); step(.3); assert.equal(g.mines.length, 1, 'la dueña pasa por encima'); put(a, g.mines[0].p[0], 0, g.mines[0].p[2] + 6); a.weapon = 1; a.pitch = Math.atan2(.03 - MOVE.eye, 6); shoot(g, a); assert.equal(g.mines.length, 0, 'revienta de un tiro'); assert.equal(a.of('boom').at(-1).k, 'min');
  a.weapon = W.mina; shoot(g, a, { x: -.9 }); assert.equal(a.gun, 0, 'se han acabado'); assert.equal(a.weapon, 1); g.explode([...g.mines[0].p], null, 'dyn'); step(.3); assert.equal(g.mines.length, 0, 'en cadena');
});
test('modos: «Desarmados» empieza sin nada y con más armas; a cuchillo no hay; con un solo tiro no hay ametralladoras', () => {
  let { g, step, join } = world({ mode: 'suelo' }), a = join('Ana'); step(.1); const ammo = ITEMS.filter(i => i[0] === 'ammo').length; assert.equal(a.weapon, 0); assert.equal(a.mag[1], 0); assert.equal(g.guns.size, RACKS.length); assert.equal(g.welcome(a).items.length, ammo); g.onState(a, { l: a.life, p: a.body.p, v: [0, 0, 0], y: 0, x: 0, w: 1, f: 1 }); assert.equal(a.weapon, 0, 'no hay revólver'); const q = [...g.guns.values()].find(x => x.p[1] >= 0); put(a, ...q.p); step(.05); assert.equal(a.gun, q.w); step(FLOOR.bare + .2); assert.equal(g.guns.size, RACKS.length);
  ({ g } = world({ mode: 'punos' })); world; g.mode = 'punos'; g.layGuns(); assert.equal(g.guns.size, 0); g.mode = 'tiro'; for (let i = 0; i < 6; i++) { g.layGuns(); for (const x of g.guns.values()) assert.ok(!WEAPONS[x.w].auto && WEAPONS[x.w].pellets === 1); }
});
test('fusil de asalto: a ráfagas, y de lejos aún hace daño', () => {
  const { g, a, b } = duel({}, 18); put(a, 2.5, 0, 0); put(b, 2.5, 0, -18); give(g, a, 'fusil'); a.pitch = -.03; shoot(g, a); assert.equal(b.hp, 80); assert.equal(a.mag[W.fusil], 29); assert.ok(a.cool - g.now() < .12);
});
test('francotirador: casi mata al cuerpo, mata a la cabeza y sin la mira se desvía', () => {
  const { g, a, b } = duel({}, 20); put(a, 2.5, 0, 0); put(b, 2.5, 0, -20); give(g, a, 'franco'); a.pitch = Math.atan2(1 - MOVE.eye, 20); shoot(g, a); assert.equal(b.hp, 10); assert.equal(b.of('hit').at(-1).h, 0); b.hp = 100; a.pitch = Math.atan2(b.H - .12 - MOVE.eye, 20); shoot(g, a); assert.ok(b.dead); assert.equal(b.of('hit').at(-1).h, 1);
  const spread = mv => Math.max(...Array.from({ length: 40 }, (_, i) => Math.abs(pelletDirs(0, 0, W.franco, i + 1, mv)[0][0]))); assert.ok(spread(0) < .001 && spread(1) > .03);
});
test('lanzagranadas: en arco, explota al chocar y mata por los aires', () => {
  const { g, step, a, b } = duel({}, 9); give(g, a, 'granada'); shoot(g, a, { x: .02 }); const f = b.of('fly').at(-1); assert.equal(f.k, 'gra'); assert.ok(f.g > 0); assert.equal(b.hp, 100); step(1.2); assert.equal(a.of('boom').at(-1).k, 'gra'); assert.ok(b.hp < 30, `vida ${b.hp}`); b.hp = 5; if (!b.dead) { put(b, -.4, 0, -9); shoot(g, a, { x: .02 }); step(1.2); } assert.equal(a.of('kill').at(-1).e, 'gra'); assert.equal(a.k, 1);
});
test('ballesta: el virote tarda en llegar, no hace ruido y a la cabeza mata', () => {
  const { g, step, a, b } = duel({}, 12); give(g, a, 'ballesta'); a.loud = undefined; shoot(g, a, { x: -.03 }); assert.equal(a.loud, undefined); assert.equal(b.hp, 100); assert.equal(b.of('fly').at(-1).k, 'virote'); step(.5); assert.equal(b.hp, 15); assert.equal(g.guns.size, 0); const l = b.of('land').at(-1); assert.equal(l.hit, 1); assert.equal(l.e, undefined); shoot(g, a, { x: -.03 }); step(.5); assert.ok(b.dead); assert.equal(a.of('kill').at(-1).w, W.ballesta);
});
test('bate: manda a volar, el punto por la caída es de quien batea, y devuelve la dinamita', () => {
  const { g, step, a, b } = duel({}, 1.8); give(g, a, 'bate'); shoot(g, a); assert.equal(b.hp, 55); const h = b.of('hit').at(-1); assert.ok(h.imp[1] >= 4 && h.imp[2] < -10, String(h.imp)); assert.ok(b.boost.v > 12, 'el servidor acepta el vuelo'); g.damage(b, null, 999, { w: 'fall', at: [0, 0, 0], dir: [0, -1, 0], train: true }); assert.equal(a.k, 1);
  g.toss(a, { y: 0, x: 0 }); g.dyns[0].b.p = [-.4, 1, -1.5]; shoot(g, a); assert.ok(g.dyns[0].b.v[2] < -10); step(.1);
});
test('lanzallamas: de cerca quema, deja ardiendo un rato y no llega lejos', () => {
  const { g, step, a, b } = duel({}, 3); give(g, a, 'llamas'); for (let i = 0; i < 4; i++) shoot(g, a, { s: i + 1 }); const hp = b.hp; assert.ok(hp < 90 && hp > 50, String(hp)); g.snapshot(g.now()); const fl = () => a.of('snap').at(-1).l.find(p => p[0] === b.id)[8] & 65536; assert.ok(fl()); step(4); assert.ok(b.hp <= hp - 20 && b.hp >= hp - 30, `siguió ardiendo: ${hp} → ${b.hp}`); assert.ok(!fl()); b.hp = 4; shoot(g, a); if (!b.dead) step(1); assert.ok(b.dead); assert.equal(a.of('kill').at(-1).w, W.llamas); step(RESPAWN_TIME + .2); assert.equal(b.burning, null); put(b, -.4, 0, -9); b.hp = 100; shoot(g, a); assert.equal(b.hp, 100);
});
test('Deagle: dos tiros al cuerpo o uno a la cabeza', () => {
  const { g, a, b } = duel({}, 10); put(a, 2.5, 0, 0, 0, Math.atan2(1 - MOVE.eye, 10)); put(b, 2.5, 0, -10); give(g, a, 'deagle'); shoot(g, a); assert.equal(b.hp, 38); assert.equal(a.mag[W.deagle], 6); shoot(g, a); assert.ok(b.dead); assert.equal(a.of('kill').at(-1).w, W.deagle);
});
test('rifle de caza: preciso sin mira y a la cabeza mata', () => {
  const { g, a, b } = duel({}, 20); put(a, 2.5, 0, 0, 0, Math.atan2(1 - MOVE.eye, 20)); put(b, 2.5, 0, -20); give(g, a, 'caza'); shoot(g, a); assert.equal(b.hp, 22); b.hp = 100; a.pitch = Math.atan2(b.H - .12 - MOVE.eye, 20); shoot(g, a); assert.ok(b.dead); assert.ok(a.cool - g.now() > .9);
});
test('lanzasierras: atraviesa a la gente, rebota contra las paredes y puede volver', () => {
  const { g, step, a, b, join } = duel({}, 3), d = join('Cris'); step(SPAWN_SHIELD + .2); put(a, -.4, 0, 0); put(b, -.4, 0, -3); put(d, -.4, 0, -5); give(g, a, 'sierra'); shoot(g, a, { x: 0 }); a.body.p[0] = 2.5; const f = b.of('fly').at(-1); assert.equal(f.k, 'disco'); step(.35); assert.equal(b.hp, 30); assert.equal(d.hp, 30, 'sigue y corta a quien hay detrás');
  put(b, 2.5, 0, 10); put(d, 2.5, 0, 12); let n = 0; for (let i = 0; i < 300 && g.flying.length; i++) { step(1 / 30); n = b.of('bounce').length; } assert.ok(n >= 1 && n <= WEAPONS[W.sierra].bounce, `${n} rebotes`); assert.equal(g.flying.length, 0, 'no vuela para siempre');
  g.setMap('oficina'); const o = duel({ map: 'oficina' }); put(o.a, 1.2, 0, -4, -Math.PI / 2); put(o.b, 1.2, 0, 8); give(o.g, o.a, 'sierra'); shoot(o.g, o.a, { x: 0 }); o.step(.5); assert.equal(o.a.hp, 100 - Math.round(70 * WEAPONS[W.sierra].self), 'vuelve y corta a quien la lanzó'); assert.ok(o.b.of('bounce').length); useMap('metro');
});
test('arpón: engancha y trae a los pies, sin llegar muy lejos', () => {
  for (const gap of [6, 13, 20]) { const { g, step, a, b } = duel({}, gap); put(a, 1.5, 0, 0); put(b, 1.5, 0, -gap); give(g, a, 'arpon'); shoot(g, a, { x: -.03 }); step(.55); assert.equal(b.hp, 65, `a ${gap} m`); const v = b.of('hit').at(-1).imp; assert.ok(v[2] > 4 && v[1] >= 2.5, String(v)); assert.ok(b.boost.v > 5); const q = { p: [1.5, 0, -gap], v: [...v], ground: false }; for (let i = 0; i < 90 && !q.ground; i++) moveBody(q, 1 / 60); assert.ok(Math.abs(q.p[2]) < 2.6 && q.p[2] < -.6, `cae a ${q.p[2]}`); }
  const { g, step, a, b } = duel({}, 27); put(a, 1.5, 0, 0); put(b, 1.5, 0, -27); give(g, a, 'arpon'); shoot(g, a, { x: 0 }); step(1.5); assert.equal(b.hp, 100); assert.equal(g.flying.length, 0);
});
test('bengala: quema a quien le da y, si falla, se queda ardiendo donde cae', () => {
  const { g, step, a, b } = duel({}, 8); give(g, a, 'bengala'); shoot(g, a, { x: -.04 }); step(.4); assert.ok(b.hp <= 75 && b.burning); assert.equal(g.fires.length, 0); step(5); assert.ok(b.hp > 20 && b.hp < 50, String(b.hp)); shoot(g, a, { x: -.5 }); step(.4); assert.equal(g.fires.length, 1); const m = b.of('fire').at(-1); assert.equal(m.w, W.bengala); assert.equal(g.welcome(b).fires.length, 1); b.hp = 100; b.burning = null; put(b, ...m.p); step(.2); assert.ok(b.hp < 100); step(WEAPONS[W.bengala].pool.time); assert.equal(g.fires.length, 0);
});
test('molotov: deja un charco que quema a cualquiera, y a quien lo tira la mitad', () => {
  const { g, step, a, b } = duel({}, 14); give(g, a, 'molotov'); shoot(g, a, { x: -.5 }); step(1); assert.equal(g.fires.length, 1); const z = g.fires[0]; assert.ok(Math.abs(z.p[1]) < .05); assert.equal(b.hp, 100); put(b, z.p[0] + 1, 0, z.p[2]); step(1); assert.ok(b.hp < 80 && b.hp > 40, String(b.hp)); put(a, z.p[0] - 1, 0, z.p[2]); a.hp = 100; step(1); assert.ok(a.hp < 95 && a.hp > 60, String(a.hp)); step(3); assert.ok(b.dead); assert.equal(a.of('kill').find(m => m.v === b.id).w, W.molotov); step(6); assert.equal(g.fires.length, 0);
});
test('bomba lapa: se pega a la pared o a alguien, va con quien la lleva y estalla cuando se quiere', () => {
  const { g, step, a, b } = duel({}, 7); give(g, a, 'lapa'); shoot(g, a, { x: -.02 }); step(.6); assert.equal(g.mines.length, 1); let m = g.mines[0]; assert.equal(m.on, b.id); assert.equal(b.hp, 100); assert.equal(b.of('mine').at(-1).on, b.id); put(b, 2, 0, -12, 1); step(.3); assert.ok(Math.hypot(m.p[0] - 2, m.p[2] + 12) < .6, String(m.p)); assert.ok(g.detonate(a)); assert.ok(b.dead); assert.equal(a.of('kill').at(-1).e, 'lap'); assert.equal(a.hp, 100); assert.ok(!g.detonate(a), 'no quedan'); { const o = duel({}, 5); give(o.g, o.a, 'lapa'); shoot(o.g, o.a, { x: -.02 }); while (!o.g.mines.length) o.step(1 / 60); assert.ok(o.g.detonate(o.a)); assert.equal(o.b.hp, 100); o.step(LAPA.arm + .1); assert.ok(o.b.dead, 'si se pulsa nada más pegarse, estalla al armarse'); }
  shoot(g, a, { x: -.9 }); step(.7); m = g.mines[0]; assert.equal(m.on, 0); step(3); assert.equal(g.mines.length, 1, 'no salta sola'); g.hurl(a, { y: Math.PI, x: 0 }); put(a, 0, 0, 20); step(LAPA.orphan + .2); assert.equal(g.mines.length, 0, 'sin el arma acaba estallando'); give(g, a, 'lapa'); shoot(g, a, { x: -.9 }); step(.7); assert.equal(g.mines.length, 1); g.damage(a, b, 500, { w: 1, at: [0, 0, 0], dir: [0, 0, 1] }); step(.1); assert.equal(g.mines.length, 0, 'si muere quien la puso, se apaga');
  const o = duel({}, 5); give(o.g, o.a, 'lapa'); shoot(o.g, o.a, { x: -.02 }); o.step(.5); assert.equal(o.g.mines[0].on, o.b.id); o.g.damage(o.b, null, 500, { w: 'boom', at: [0, 0, 0], dir: [0, 0, 1] }); o.step(.1); assert.equal(o.g.mines[0].on, 0, 'cae al suelo'); for (let i = 0; i < 6; i++) { o.a.mag[W.lapa] = 4; shoot(o.g, o.a, { x: -.9 }); o.step(.7); } assert.equal(o.g.mines.length, LAPA.max);
});
test('shurikens: rápidos, silenciosos y a la cabeza matan', () => {
  const { g, step, a, b } = duel({}, 9); give(g, a, 'shuriken'); a.loud = undefined; shoot(g, a, { x: -.05 }); step(.4); assert.equal(b.hp, 55); assert.equal(a.loud, undefined); assert.equal(a.mag[W.shuriken], 7); shoot(g, a, { x: Math.atan2(b.H - .14 - MOVE.eye, 9) }); step(.4); assert.ok(b.dead); assert.equal(b.of('hit').at(-1).h, 1);
});
test('gancho: sin daño; el servidor deja ir deprisa solo mientras tira', () => {
  const { g, step, a, b } = duel({}, 20); put(a, 1.5, 0, 0); give(g, a, 'gancho'); shoot(g, a, { x: -.05 }); const h = b.of('hook').at(-1); assert.equal(h.id, a.id); assert.ok(h.p[2] < -3); assert.ok(a.boost.v > 18); const go = v => { const n = a.of('fix').length; for (let i = 0; i < 20; i++) { step(1 / 30); g.onState(a, { l: a.life, p: [a.body.p[0], a.body.p[1], a.body.p[2] - v / 30], v: [0, 0, -v], y: 0, x: 0, w: a.weapon, f: 0 }); } return a.of('fix').length - n; };
  put(b, -11, 0, 0); assert.equal(go(18), 0); put(a, 1.5, 0, 0); g.unhook(a); assert.equal(b.of('hook').at(-1).p, undefined); step(2); put(a, 1.5, 0, 20); a.budget = 1; assert.ok(go(18) > 0, 'sin gancho se corrige'); a.weapon = 1; assert.equal(a.gun, W.gancho);
});
test('los .glb de las armas traen sus piezas, su textura y dónde está la boca', async () => {
  const { readFile } = await import('node:fs/promises'), dir = new URL('../public/', import.meta.url), files = [...(await readFile(new URL('js/glbs.js', dir), 'utf8')).match(/FILES = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(x => x[1]), extra = { sierra: ['disc', 'vuelo'], arpon: ['warhead', 'vuelo'], gancho: ['warhead'], bengala: ['glow', 'vuelo', 'vuelo_glow'], lapa: ['glow'], molotov: ['glow'], deagle: ['bolt'], caza: ['bolt'], smg: ['mag', 'bolt'], fusil: ['mag', 'bolt'], franco: ['mag', 'bolt'], granada: ['drum', 'hammer'], taser: ['mag', 'glow'], trabuco: ['hammer', 'frizzen', 'rod'], minigun: ['barrels', 'belt'], canon: ['mag', 'glow'], rocket: ['warhead', 'vuelo'], llamas: ['mag', 'glow'], ballesta: ['arcoL', 'arcoR', 'cuerdaL', 'cuerdaR', 'warhead', 'vuelo'], mina: ['glow'] }; assert.deepEqual([...files].sort(), WEAPONS.filter(w => w.found).map(w => w.id).sort());
  for (const id of files) { const b = await readFile(new URL('assets/models/' + id + '.glb', dir)); assert.equal(b.toString('latin1', 0, 4), 'glTF'); assert.equal(b.readUInt32LE(8), b.length); const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))), names = j.nodes.map(n => n.name); for (const k of ['body', ...(extra[id] || [])]) assert.ok(names.includes(k), id + ' ' + k); assert.ok(j.images[0].mimeType === 'image/png' && j.nodes.some(n => n.extras?.muzzle?.length === 3 && n.extras.fore.length === 3), id); assert.ok(j.accessors.every(a => !a.min || [...a.min, ...a.max].every(v => Math.abs(v) < 1.3)), id + ': medidas'); }
});
test('cada arma tiene su animación de disparo y de recarga, y todas acaban como empiezan', async () => {
  const { ANIMS, act, reachFor } = await import('../public/js/anims.js'), flat = a => a.every(v => Math.abs(v) < 1e-9);
  for (const w of WEAPONS.filter(w => w.found && !w.blade)) { const A = ANIMS[w.id]; assert.ok(A?.fire || A?.cycle, w.id + ' disparo'); if (w.id !== 'gancho' && !w.portal) assert.ok(A.load, w.id + ' recarga');
    for (const [n, c] of Object.entries(A)) for (const l of [c.gun, c.hand, c.right, ...Object.values(c.parts || {})]) if (l) for (let i = 1; i < l.length; i++) assert.ok(l[i][0] >= l[i - 1][0], `${w.id} ${n}: fotogramas desordenados`);
    for (const st of [{ shot: 99, load: -1 }, { shot: 99, load: 1 }]) { const S = act(w.id, { ...st, cd: w.cd, loaded: true, odd: false }); assert.ok(flat(S.gun), w.id); assert.equal(S.gone.size, 0, w.id); }
    for (let t = 0; t < 1; t += .01) for (const st of [{ shot: t * w.cd, load: -1 }, { shot: 99, load: t }]) for (const loaded of [true, false]) { const S = act(w.id, { ...st, cd: w.cd, loaded, odd: true }), h = reachFor(S.hand, [0, 0, 0], () => [0, 0, 0]); assert.ok([...S.gun, ...Object.values(S.parts).flat(), ...h.p, S.nock].every(Number.isFinite), `${w.id} ${t}`); } }
});
test('el navegador tiene modelo, postura y consejo para cada arma', async () => {
  const { readFile } = await import('node:fs/promises'), at = f => readFile(new URL('../public/js/' + f, import.meta.url), 'utf8'), [ars, mod, main, own] = await Promise.all(['arsenal.js', 'models.js', 'main.js', 'glbs.js'].map(at)), files = [...own.match(/FILES = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(x => x[1]), made = id => files.includes(id) || new RegExp(`(: |out\\.)'?${id}'?( =|,| \\})`).test(own); for (const [i, w] of WEAPONS.entries()) if (w.found) { if (!files.includes(w.id)) assert.match(ars, new RegExp(`\\n  ${w.id}: \\{ muzzle`), w.id); assert.match(main, new RegExp(`TIPS = \\{.*\\b${i}: '`), w.id); if (w.shell && !made(w.shell)) assert.match(ars, new RegExp(`\\n  ${w.shell === 'rocket' ? 'shell' : w.shell}: \\{ muzzle`)); }
  for (const n of ['REC', 'FLASH']) assert.equal(main.match(new RegExp(`${n} = \\[([^\\]]*)\\]`))[1].split(',').length, WEAPONS.length, n); for (const n of ['HOLD', 'VIEW']) assert.equal((mod.match(new RegExp(`const ${n} = \\[[\\s\\S]*?\\];`))[0].match(/\bat: V/g) || []).length, WEAPONS.length - 1, n);
});
for (const map of Object.keys(MAPS)) for (const mode of ['normal', 'suelo', 'tiro', 'luna']) test(`bots con armas del suelo: ${map}, ${mode}`, () => {
  const { g, step, join } = world({ bots: 8, mode, map, roundTime: 300 }), a = join('Ana'); a.dead = true; a.respawnAt = 1e9; const used = {}; step(75); for (const m of a.of('kill')) { const k = m.e || (WEAPONS[m.w]?.id ?? m.w); used[k] = (used[k] || 0) + 1; } for (const p of g.players.values()) assert.ok(p.body.p.every(Number.isFinite) && p.body.p[1] > Math.min(MAPS[map].INFO.fall ?? 0, ...NODES.map(n => n[1])) - 2.5 && p.mag.every(v => Number.isFinite(v) && v >= 0), `${p.name} ${p.body.p} ${p.mag}`); const n = a.of('ungun').filter(m => m.id).length; assert.ok(n > 4, `${n} recogidas`); assert.ok(a.of('kill').length >= 3); console.log('  ', map, mode, JSON.stringify(used), 'recogidas', n);
});

test('cada arma tiene su propio sonido, también al recargar', async () => {
  const { readFileSync, existsSync } = await import('node:fs'), dir = new URL('../public/assets/sfx/', import.meta.url), man = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8'));
  for (const w of WEAPONS.slice(1)) { const l = man[w.loop || w.id]; assert.ok(l?.length, `${w.name} no suena`); for (const f of l) assert.ok(existsSync(new URL(f, dir)), f); }
  for (const w of WEAPONS.filter(x => x.mag)) { const l = man[w.id + '_reload']; assert.ok(l?.length, `${w.name} no suena al recargar`); for (const f of l) assert.ok(existsSync(new URL(f, dir)), f); }
  for (const n of ['rebote', 'disco', 'clavar', 'enganche', 'romper', 'pegar', 'fuego', 'batazo']) assert.ok(man[n]?.length, n);
});
