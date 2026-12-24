// Armas que se cogen del suelo: recogida, cambio, lanzamiento y lo especial de cada una.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { route } from '../server/bots.js'; import { spots, off } from '../server/spots.js';
import { G, MAPS, RACKS, ITEMS, SPAWNS, BARRELS, POWER_SPOTS, useMap } from '../shared/map.js'; import { blocked, flyAt, clear } from '../shared/physics.js'; import { W, WEAPONS, FLOOR, MINE, BLAST, STUN, MOVE, SPAWN_SHIELD, RESPAWN_TIME, pelletDirs } from '../shared/config.js';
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
test('táser: paraliza un momento, sin poder encadenarlo', () => {
  const { g, step, a, b } = duel({}, 5); give(g, a, 'taser'); shoot(g, a); assert.equal(b.hp, 90); const s = a.of('stun').at(-1); assert.equal(s.id, b.id); g.fire(b, { w: 1, y: 0, x: 0, s: 1 }); assert.equal(b.mag[1], 6, 'no puede disparar'); g.kick(b, { y: Math.PI }); assert.equal(a.of('kick').length, 0); step(1); shoot(g, a); assert.equal(a.of('stun').length, 1, 'sin encadenar'); step(.8); g.fire(b, { w: 1, y: 0, x: 0, s: 1 }); assert.equal(b.mag[1], 5); step(STUN.safe); shoot(g, a); assert.equal(a.of('stun').length, 2);
});
test('minas: se arman, no saltan con quien las pone, matan a quien las pisa y se revientan a tiros', () => {
  const { g, step, a, b } = duel({}, 9); give(g, a, 'mina'); shoot(g, a, { x: -.9 }); assert.equal(g.mines.length, 1); const m = b.of('mine').at(-1); assert.ok(m.p[1] < .05 && m.a === 1 && m.p[2] < -.5, String(m.p)); assert.equal(a.mag[W.mina], 2); put(b, m.p[0], 0, m.p[2]); step(MINE.arm * .8); assert.ok(!b.dead, 'aún no está armada'); step(.3); assert.ok(b.dead); assert.equal(a.of('kill').at(-1).e, 'min'); assert.equal(a.k, 1); assert.equal(g.mines.length, 0);
  put(a, -.4, 0, 4); a.hp = 100; shoot(g, a, { x: -.9 }); step(1.5); put(a, ...g.mines[0].p); step(.3); assert.equal(g.mines.length, 1, 'la dueña pasa por encima'); put(a, g.mines[0].p[0], 0, g.mines[0].p[2] + 6); a.weapon = 1; a.pitch = Math.atan2(.03 - MOVE.eye, 6); shoot(g, a); assert.equal(g.mines.length, 0, 'revienta de un tiro'); assert.equal(a.of('boom').at(-1).k, 'min');
  a.weapon = W.mina; shoot(g, a, { x: -.9 }); assert.equal(a.gun, 0, 'se han acabado'); assert.equal(a.weapon, 1); g.explode([...g.mines[0].p], null, 'dyn'); step(.3); assert.equal(g.mines.length, 0, 'en cadena');
});
test('modos: «Desarmados» empieza sin nada y con más armas; a puño limpio no hay; con un solo tiro no hay ametralladoras', () => {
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
test('el navegador tiene modelo, postura y consejo para cada arma', async () => {
  const { readFile } = await import('node:fs/promises'), at = f => readFile(new URL('../public/js/' + f, import.meta.url), 'utf8'), [ars, mod, main] = await Promise.all(['arsenal.js', 'models.js', 'main.js'].map(at)); for (const [i, w] of WEAPONS.entries()) if (w.found) { assert.match(ars, new RegExp(`\\n  ${w.id}: \\{ muzzle`), w.id); assert.match(main, new RegExp(`TIPS = \\{.*\\b${i}: '`), w.id); if (w.shell) assert.match(ars, new RegExp(`\\n  ${w.shell === 'rocket' ? 'shell' : w.shell}: \\{ muzzle`)); }
  for (const n of ['REC', 'FLASH']) assert.equal(main.match(new RegExp(`${n} = \\[([^\\]]*)\\]`))[1].split(',').length, WEAPONS.length, n); for (const n of ['HOLD', 'VIEW']) assert.equal((mod.match(new RegExp(`const ${n} = \\[[\\s\\S]*?\\];`))[0].match(/\bat: V/g) || []).length, WEAPONS.length - 1, n);
});
for (const map of Object.keys(MAPS)) for (const mode of ['normal', 'suelo', 'tiro', 'luna']) test(`bots con armas del suelo: ${map}, ${mode}`, () => {
  const { g, step, join } = world({ bots: 8, mode, map, roundTime: 300 }), a = join('Ana'); a.dead = true; a.respawnAt = 1e9; const used = {}; step(45); for (const m of a.of('kill')) { const k = m.e || (WEAPONS[m.w]?.id ?? m.w); used[k] = (used[k] || 0) + 1; } for (const p of g.players.values()) assert.ok(p.body.p.every(Number.isFinite) && p.body.p[1] > -2.5 && p.mag.every(v => Number.isFinite(v) && v >= 0), `${p.name} ${p.body.p} ${p.mag}`); const n = a.of('ungun').filter(m => m.id).length; assert.ok(n > 4, `${n} recogidas`); assert.ok(a.of('kill').length >= 3); console.log('  ', map, mode, JSON.stringify(used), 'recogidas', n);
});
