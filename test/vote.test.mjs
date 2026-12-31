// Mapas y votación de la siguiente partida.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { edges, route } from '../server/bots.js';
import { MAPS, MAP, BOXES, NODES, SPAWNS, ITEMS, BARRELS, POWER_SPOTS, useMap, modeOf } from '../shared/map.js'; import { ROOMS, DOOR, WALLS, roomAt } from '../shared/maps/oficina.js'; import { blocked, moveBody, steer, clear } from '../shared/physics.js'; import { MODES, MOVE, BARREL, VOTE_TIME, VOTED_TIME, RESULT_TIME, TIMES, DARK, MAX_PLAYERS, LEVELS } from '../shared/config.js';
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function world(o = {}) { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, random: rnd, ...o }), step = s => { const e = c.t + s; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = (name, char = 0) => { const log = []; const p = g.add({ name, char, send: s => log.push(JSON.parse(s)) }); p.log = log; p.of = t => log.filter(m => m.t === t); return p; }; return { c, g, step, join }; }
const all = (g, p, map, mode, time) => { g.vote(p, { c: 'map', o: map }); g.vote(p, { c: 'mode', o: mode }); g.vote(p, { c: 'time', o: time }); };

test('la oficina: todo es accesible y nada estorba', () => {
  useMap('oficina'); const E = edges(), seen = new Set([0]), q = [0]; while (q.length) for (const [v] of E[q.pop()]) if (!seen.has(v)) { seen.add(v); q.push(v); } assert.deepEqual(NODES.filter((_, i) => !seen.has(i)), []);
  for (const s of SPAWNS) assert.ok(!blocked(s[0], .01, s[2], .36), `aparición ${s}`); for (const s of ITEMS) assert.ok(!blocked(s[1], .01, s[3], .36), `objeto ${s}`); for (const s of POWER_SPOTS) assert.ok(!blocked(s[0], .01, s[2], .36), `especial ${s}`);
  for (const b of BARRELS) { assert.ok(!blocked(b[0], .01, b[2], BARREL.r, BARREL.h), `bidón ${b}`); for (const s of [...SPAWNS, ...ITEMS.map(i => i.slice(1)), ...POWER_SPOTS]) assert.ok(Math.hypot(b[0] - s[0], b[2] - s[2]) > 1.2, `bidón ${b} sobre ${s}`); }
  for (const [i, r] of ROOMS.entries()) assert.ok(NODES.some(n => roomAt(n[0], n[2]) === i), `nadie puede entrar en ${r[0]}`); // y se llega andando desde la recepción a todos los sitios con algo que coger
  for (const s of [...SPAWNS, ...ITEMS.map(i => i.slice(1)), ...POWER_SPOTS]) assert.ok(route([3.9, 0, 6], s).length, `sin camino a ${s}`); assert.ok(BOXES.every(b => b[0] < b[3] && b[1] < b[4] && b[2] < b[5]));
});
test('la oficina: por todas las puertas cabe una persona andando', () => {
  useMap('oficina'); let n = 0; for (const [ax, c, , , ...doors] of WALLS) for (const d of doors) for (const s of [-1, 1]) { const at = k => ax === 'x' ? [c + k, 0, d] : [d, 0, c + k], b = { p: at(-s * .55), v: [0, 0, 0], ground: true }; assert.ok(!blocked(b.p[0], .01, b.p[2]), `hueco tapado ${ax} ${c} ${d} ${s}`); for (let i = 0; i < 24; i++) { steer(b, ax === 'x' ? s : 0, ax === 'x' ? 0 : s, MOVE.walk, 1 / 60); moveBody(b, 1 / 60); } const to = (ax === 'x' ? b.p[0] : b.p[2]) - c; assert.ok(to * s > .5, `no se cruza ${ax} ${c} ${d} ${s}: ${to}`); n++; } assert.equal(n, 26);
  assert.ok(clear([1.2, 1.5, -.5], [1.2, 1.5, -8]), 'pasillo despejado'); assert.ok(!clear([1.2, 1.5, -4], [5, 1.5, -4]), 'pared');
});
test('al entrar se vota mapa, modo y duración; gana lo más votado y la partida empieza así', () => {
  const { g, step, join, c } = world(), a = join('Ana'), b = join('Beto'), d = join('Cris'); assert.equal(g.phase, 'vote'); assert.ok(a.dead); assert.equal(a.of('spawn').length, 0); assert.equal(g.welcome(a).phase, 'vote'); step(1); assert.equal(g.phase, 'vote'); assert.ok(a.dead, 'nadie aparece mientras se vota');
  all(g, a, 'oficina', 'luna', 180); all(g, b, 'oficina', 'tiro', 600); g.vote(d, { c: 'map', o: 'metro' }); g.vote(d, { c: 'mode', o: 'luna' }); const v = a.of('votes').at(-1); assert.equal(v.all, 0); assert.deepEqual(v.votes.find(x => x[0] === a.id), [a.id, 'oficina', 'luna', 180, 0, 0, 1]); assert.equal(v.votes.find(x => x[0] === d.id)[6], 0);
  g.vote(d, { c: 'time', o: 300 }); g.vote(d, { c: 'time', o: 180 }); assert.equal(a.of('votes').at(-1).all, 1); assert.ok(g.endsAt - c.t <= VOTED_TIME + .01, 'no hace falta esperar'); step(VOTED_TIME + .1); assert.equal(g.phase, 'play'); assert.equal(g.map, 'oficina'); assert.equal(MAP.id, 'oficina'); assert.equal(g.mode, 'luna'); assert.equal(Math.round(g.endsAt - c.t), 180);
  const r = a.of('round').at(-1); assert.deepEqual([r.map, r.mode, r.phase], ['oficina', 'luna', 'play']); assert.ok(!a.dead); assert.equal(g.barrels.length, BARRELS.length); assert.ok(SPAWNS.some(s => s[0] === a.body.p[0] && s[2] === a.body.p[2]));
  step(181); assert.equal(g.phase, 'end'); step(RESULT_TIME + .1); assert.equal(g.phase, 'vote', 'después de cada ronda se vuelve a votar'); assert.equal(g.votes.size, 0); all(g, a, 'metro', 'normal', 300); step(VOTE_TIME + .1); assert.equal(g.map, 'metro'); assert.equal(g.items.length, ITEMS.length); assert.equal(g.round, 2); assert.equal(a.k, 0);
});
test('votos raros no rompen nada, «listo» vale y si nadie vota se juega igual', () => {
  const { g, step, join } = world(), a = join('Ana'); for (const m of [{}, { c: 'map' }, { c: 'map', o: 'constructor' }, { c: 'mode', o: '__proto__' }, { c: 'mode', o: 'toString' }, { c: 'time', o: 5 }, { c: 'time', o: '300' }, { c: '__proto__', o: 1 }, { c: 'map', o: ['oficina'] }, { c: { a: 1 }, o: 1 }, { c: 'constructor', o: 'metro' }]) g.vote(a, m); assert.equal(g.votes.size, 0);
  g.vote(a, { c: 'ready' }); assert.equal(a.of('votes').at(-1).all, 1); const b = join('Beto'); assert.equal(a.of('votes').at(-1).all, 0, 'quien llega también cuenta'); g.remove(b); assert.equal(a.of('votes').at(-1).all, 1); step(VOTED_TIME + .1); assert.equal(g.phase, 'play'); assert.equal(g.map, 'metro'); assert.equal(g.mode, 'normal'); assert.equal(g.roundTime, 300); g.vote(a, { c: 'map', o: 'oficina' }); assert.ok(!g.votes.get(a.id).map, 'fuera de plazo');
  g.endRound(); step(RESULT_TIME + VOTE_TIME + .2); assert.equal(g.phase, 'play'); assert.equal(g.map, 'oficina', 'sin votos cambia de mapa'); assert.notEqual(g.mode, 'normal'); g.remove(a); assert.equal(g.active, false); join('Cris'); assert.equal(g.phase, 'vote', 'sala vacía: se empieza votando');
});
test('los empates se deciden entre lo empatado y «sorpresa» da un modo de verdad', () => {
  const maps = new Set(), modes = new Set(); for (let i = 0; i < 40; i++) { const { g, step, join } = world(), a = join('Ana'), b = join('Beto'); all(g, a, 'metro', 'azar', 180); all(g, b, 'oficina', 'azar', 600); step(VOTED_TIME + .1); maps.add(g.map); modes.add(g.mode); assert.ok(MODES[g.mode] && g.mode !== 'azar'); assert.ok(g.mode === 'carrera' ? g.roundTime === Infinity : [180, 600].includes(g.roundTime)); } assert.equal(maps.size, 2); assert.ok(modes.size > 3);
});
test('lo fijado al arrancar no se vota, y con todo fijado no hay votación', () => {
  let { g, step, join } = world({ mode: 'punos', roundTime: 20 }), a = join('Ana'); assert.equal(g.phase, 'vote'); g.vote(a, { c: 'mode', o: 'luna' }); assert.equal(g.votes.size, 0); g.vote(a, { c: 'map', o: 'oficina' }); assert.equal(a.of('votes').at(-1).all, 1); assert.equal(a.of('votes').at(-1).fixed.mode, 'punos'); step(VOTED_TIME + .1); assert.deepEqual([g.map, g.mode, g.roundTime], ['oficina', 'punos', 20]);
  ({ g, step, join } = world({ mode: 'luna', roundTime: 60, map: 'oficina' })); a = join('Ana'); assert.equal(g.phase, 'play'); assert.equal(g.map, 'oficina'); assert.ok(!a.dead); ({ g, step, join } = world({ vote: false })); join('Ana'); assert.equal(g.phase, 'play'); assert.equal(g.map, 'metro');
});
test('en la oficina no pasa el metro: se va la luz, y «Hora punta» son cortes de luz seguidos', () => {
  assert.equal(modeOf('punta', 'metro').name, 'Hora punta'); assert.equal(modeOf('punta', 'oficina').name, 'Cortes de luz'); assert.equal(modeOf('luna', 'oficina').name, MODES.luna.name);
  for (const mode of ['normal', 'carrera', 'luna']) { const { step, join } = world({ mode, map: 'oficina', roundTime: 300 }), a = join('Ana'); join('Beto'); step(299); assert.equal(a.of('dark').length, 0, mode); } for (const [mode, min] of [['punta', 10]]) { const { g, step, join } = world({ mode, map: 'oficina', roundTime: 300 }), a = join('Ana'); step(299); const l = a.of('dark'); assert.equal(a.of('train').length, 0); assert.ok(l.length >= min, `${mode}: ${l.length} apagones`); for (const m of l) { const s = m.dark.t1 - m.dark.t0; assert.ok(s >= DARK.time[0] && s <= DARK.time[1]); } for (let i = 1; i < l.length; i++) assert.ok(l[i].dark.t0 > l[i - 1].dark.t1); }
});
for (const mode of Object.keys(MODES)) test('la oficina con bots: ' + mode, () => {
  const { g, step, join } = world({ bots: 8, mode, map: 'oficina', roundTime: 300 }), a = join('Ana'); if (g.phase === 'vote') { g.vote(a, { c: 'ready' }); step(VOTED_TIME + .1); } if (g.phase === 'pick') { g.pick(a, { o: 1 }); step(VOTED_TIME + .1); } a.dead = true; a.respawnAt = 1e9; const rooms = new Set(); for (let i = 0; i < 80; i++) { step(.5); for (const p of g.players.values()) if (p.bot && !p.dead) { const [x, y, z] = p.body.p; assert.ok([x, y, z].every(Number.isFinite) && y > -.1 && y < 3 && roomAt(x, z) >= 0, `${p.name} fuera: ${p.body.p}`); rooms.add(ROOMS[roomAt(x, z)][0]); } } assert.ok(MODES[mode].melee ? a.of('hit').length >= 5 : a.of('kill').length >= 3, `${a.of('kill').length} bajas`); assert.ok(rooms.size >= 7, [...rooms].join()); console.log('  ', mode, a.of('kill').length, 'bajas,', a.of('boom').length, 'explosiones,', rooms.size, 'salas');
});

const count = g => [...g.players.values()].filter(p => p.bot).length;
test('se votan los bots y su dificultad, y por defecto no hay', () => {
  const { g, step, join } = world({ bots: null }), a = join('Ana'); assert.equal(count(g), 0); g.vote(a, { t: 'v', c: 'ready' }); step(VOTED_TIME + .2); assert.equal(g.phase, 'play'); assert.equal(count(g), 0); assert.equal(a.of('round').at(-1).bots, 0);
  g.endsAt = g.now(); step(RESULT_TIME + .3); assert.equal(g.phase, 'vote'); for (const o of ['3', 4, 100, -1, null, '__proto__']) g.vote(a, { t: 'v', c: 'bots', o }); for (const o of ['imposible', 'constructor', 2]) g.vote(a, { t: 'v', c: 'level', o }); assert.equal(g.votes.size, 0);
  g.vote(a, { t: 'v', c: 'bots', o: 6 }); g.vote(a, { t: 'v', c: 'level', o: 'pesadilla' }); g.vote(a, { t: 'v', c: 'ready' }); step(VOTED_TIME + .2); assert.equal(g.phase, 'play'); assert.equal(count(g), 6); assert.deepEqual([a.of('round').at(-1).bots, a.of('round').at(-1).level], [6, 'pesadilla']); for (const p of g.players.values()) if (p.bot) assert.equal(p.ai.level, 'pesadilla');
  const b = join('Beto'); assert.equal(count(g), 6, 'quien llega no quita bots'); g.endsAt = g.now(); step(RESULT_TIME + .3); g.vote(a, { t: 'v', c: 'level', o: 'facil' }); g.vote(a, { t: 'v', c: 'mode', o: 'normal' }); /* por equipos se elige bando antes y los bots cambian después */ for (const p of [a, b]) g.vote(p, { t: 'v', c: 'ready' }); step(VOTED_TIME + .2); assert.equal(count(g), 6, 'si nadie dice nada, siguen'); for (const p of g.players.values()) if (p.bot) assert.equal(p.ai.level, 'facil');
  g.endsAt = g.now(); step(RESULT_TIME + .3); for (const p of [a, b]) { g.vote(p, { t: 'v', c: 'bots', o: 'no' }); g.vote(p, { t: 'v', c: 'ready' }); } step(VOTED_TIME + .2); assert.equal(count(g), 0); assert.equal(g.players.size, 2);
});
test('sin bots no hace falta elegir dificultad para acabar de votar', () => {
  const { g, join } = world({ bots: null }), a = join('Ana'); for (const [c, o] of [['map', 'metro'], ['mode', 'normal'], ['time', 180]]) g.vote(a, { t: 'v', c, o }); assert.equal(g.voted(a.id), false); g.vote(a, { t: 'v', c: 'bots', o: 3 }); assert.equal(g.voted(a.id), false); g.vote(a, { t: 'v', c: 'level', o: 'normal' }); assert.equal(g.voted(a.id), true); const { g: h, join: j } = world({ bots: null }), b = j('Beto'); for (const [c, o] of [['map', 'metro'], ['mode', 'normal'], ['time', 180], ['bots', 'no']]) h.vote(b, { t: 'v', c, o }); assert.equal(h.voted(b.id), true);
});
test('los bots dejan sitio si la sala se llena, y se van con la última persona', () => {
  const { g, step, join } = world({ bots: null }), a = join('Ana'); g.vote(a, { t: 'v', c: 'bots', o: 10 }); g.vote(a, { t: 'v', c: 'ready' }); step(VOTED_TIME + .2); assert.equal(count(g), 10); const more = Array.from({ length: 9 }, (_, i) => join('P' + i)); assert.equal(g.players.size, MAX_PLAYERS); assert.equal(count(g), 6); for (const p of more) g.remove(p); assert.equal(count(g), 10); g.remove(a); assert.equal(g.players.size, 0); join('Cleo'); assert.equal(count(g), 0, 'la sala vuelve a empezar sin bots');
});
test('las rondas con bots no cuentan para la clasificación', () => {
  const saved = [], board = { record: r => saved.push(r) }, { g, step, join } = world({ bots: null, board }), a = join('Ana'); g.vote(a, { t: 'v', c: 'bots', o: 3 }); g.vote(a, { t: 'v', c: 'ready' }); step(VOTED_TIME + .2); a.k = 9; g.endsAt = g.now(); step(.1); assert.equal(g.phase, 'end'); assert.equal(g.final.length, 4); assert.equal(saved.length, 0);
  step(RESULT_TIME + .3); g.vote(a, { t: 'v', c: 'bots', o: 'no' }); g.vote(a, { t: 'v', c: 'ready' }); step(VOTED_TIME + .2); a.k = 2; g.endsAt = g.now(); step(.1); assert.equal(saved.length, 1);
});
test('BOTS y LEVEL quitan esas opciones de la votación', () => {
  const { g, join } = world({ bots: 5, level: 'dificil' }), a = join('Ana'), m = g.ballots(); assert.deepEqual([m.fixed.bots, m.fixed.level], [5, 'dificil']); g.vote(a, { t: 'v', c: 'bots', o: 3 }); g.vote(a, { t: 'v', c: 'level', o: 'facil' }); assert.equal(g.votes.size, 0); assert.equal(g.players.size, 5);
});
test('cada dificultad gana a la anterior', () => {
  const levels = Object.keys(LEVELS); for (let n = 0; n < levels.length - 1; n++) {
    const { g, step, join } = world({ bots: 7, vote: false, map: 'metro', mode: 'normal', roundTime: 900 }), a = join('Ana'), pair = [levels[n], levels[n + 1]], k = [0, 0]; a.dead = true; a.respawnAt = 1e9;
    const l = [...g.players.values()].filter(p => p.bot); l.forEach((p, i) => { const R = p.ai.reset; p.ai.reset = function () { const o = g.level; g.level = pair[i % 2]; R.call(this); g.level = o; }; p.ai.reset(); }); step(600); l.forEach((p, i) => k[i % 2] += p.k); assert.ok(k[1] > k[0] * 1.1, `${pair}: ${k}`);
  }
});
