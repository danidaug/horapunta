// Las dunas: dos zonas, túneles, medio y pasillo largo, con varios caminos a cada sitio.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../server/game.js'; import { edges, route } from '../server/bots.js';
import { BOXES, NODES, SPAWNS, ITEMS, RACKS, BARRELS, POWER_SPOTS, useMap, modeOf } from '../shared/map.js'; import { INFO, ZONES, FLOORS, SLOPES, KIND, PROPS, groundAt } from '../shared/maps/dunas.js'; import { blocked, moveBody, steer, rayWorld, floorAt } from '../shared/physics.js'; import { drive } from '../shared/move.js'; import { MOVE, BARREL, FOG } from '../shared/config.js';
let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, [X0, X1, Z0, Z1] = INFO.lim, OPEN = [...FLOORS, ...SLOPES], SPAWN = [-8, 2.4, 26];
function world(o = {}) { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, random: rnd, map: 'dunas', ...o }), step = s => { const e = c.t + s; while (c.t < e - 1e-9) { c.t = Math.min(e, c.t + 1 / 30); g.tick(); } }; const join = name => { const log = [], p = g.add({ name, char: 0, send: s => log.push(JSON.parse(s)) }); p.of = t => log.filter(m => m.t === t); return p; }; return { c, g, step, join }; }
const things = () => [...SPAWNS, ...ITEMS.map(i => i.slice(1)), ...RACKS, ...POWER_SPOTS], inside = (z, [x, , w]) => x >= z[1] && x <= z[2] && w >= z[3] && w <= z[4], zone = n => ZONES.find(z => z[0] === n), nodesOf = n => NODES.flatMap((p, i) => inside(zone(n), p) ? [i] : []);
function reach(from, without = []) { const E = edges(), off = new Set(without.flatMap(nodesOf)), seen = new Set(from.filter(i => !off.has(i))), q = [...seen]; while (q.length) for (const [v] of E[q.pop()]) if (!seen.has(v) && !off.has(v)) { seen.add(v); q.push(v); } return seen; }

test('las dunas: todo está unido, nada tapa nada y a todo se llega andando', () => {
  useMap('dunas'); const seen = reach([0]); assert.deepEqual(NODES.filter((_, i) => !seen.has(i)), []); assert.ok(NODES.length <= 330);
  for (const s of things()) { assert.ok(!blocked(s[0], s[1] + .01, s[2], .36), `tapado ${s}`); assert.ok(Math.abs(floorAt([s[0], s[1] + .3, s[2]])[1] - s[1]) < .02, `sin suelo ${s}`); assert.ok(route(SPAWN, s.slice(0, 3)).length, `sin camino a ${s}`); }
  for (const b of BARRELS) { assert.ok(!blocked(b[0], b[1] + .01, b[2], BARREL.r, BARREL.h), `bidón ${b}`); assert.ok(Math.abs(floorAt([b[0], b[1] + .3, b[2]])[1] - b[1]) < .02, `bidón en el aire ${b}`); for (const s of things()) assert.ok(Math.hypot(b[0] - s[0], (b[1] - s[1]) * 3, b[2] - s[2]) > 1.1, `bidón ${b} sobre ${s}`); }
  for (const [t, x, y, z] of PROPS) assert.ok(Math.abs(groundAt(x, z) - y) < .02, `${t} en el aire en ${x}, ${z}`); assert.ok(BOXES.every(b => b[0] < b[3] && b[1] < b[4] && b[2] < b[5])); assert.equal(BOXES.length, KIND.length);
});
test('las dunas: se va andando de cualquier zona a cualquier otra', () => {
  useMap('dunas'); const mid = ZONES.map(z => { const l = nodesOf(z[0]); assert.ok(l.length, `${z[0]} sin puntos de paso`); const c = [(z[1] + z[2]) / 2, (z[3] + z[4]) / 2]; return NODES[l.sort((a, b) => Math.hypot(NODES[a][0] - c[0], NODES[a][2] - c[1]) - Math.hypot(NODES[b][0] - c[0], NODES[b][2] - c[1]))[0]]; });
  mid.forEach((a, i) => mid.forEach((b, j) => { if (i !== j) assert.ok(route(a, b).length > 0, `de ${ZONES[i][0]} a ${ZONES[j][0]}`); }));
  // y con el cuerpo de verdad: se recorre entero el camino, puertas en zigzag, túneles y escaleras incluidos
  let p = SPAWN.slice(), body = null, meters = 0; for (const n of ['puertas de largo', 'foso', 'bordillo de largo', 'sobre el foso', 'zona A', 'patio de A', 'salida CT', 'puertas del medio', 'túnel inferior', 'túnel superior', 'plataforma de B', 'puertas de B', 'rocas', 'medio', 'pasarela', 'corto', 'arco del medio', 'exterior de túneles', 'salida T']) {
    const to = mid[ZONES.findIndex(z => z[0] === n)]; body ||= { p, v: [0, 0, 0], ground: true }; for (const q of route(body.p, to)) { let t = 0; for (; Math.hypot(q[0] - body.p[0], q[2] - body.p[2]) > .3; t++) { assert.ok(t < 240, `atascado hacia ${n} en ${body.p.map(v => v.toFixed(2))}, va a ${q}`); const o = body.p.slice(); steer(body, q[0] - body.p[0], q[2] - body.p[2], MOVE.walk, 1 / 60); moveBody(body, 1 / 60); meters += Math.hypot(body.p[0] - o[0], body.p[2] - o[2]); } } assert.ok(inside(zone(n), body.p), `no ha llegado a ${n}`);
  } console.log('   paseo de', Math.round(meters), 'm');
});
test('las dunas: desde la salida T se llega a A y a B por varios caminos', () => {
  useMap('dunas'); const T = nodesOf('salida T'), to = (n, without) => { const s = reach(T, without); return nodesOf(n).some(i => s.has(i)); };
  for (const cut of [['puertas de largo'], ['corto'], ['puertas del medio'], ['puertas de largo', 'corto'], ['corto', 'puertas del medio']]) assert.ok(to('zona A', cut), `a A sin ${cut}`); assert.ok(!to('zona A', ['puertas de largo', 'corto', 'puertas del medio', 'puertas de B']), 'y no hay más');
  for (const cut of [['túnel superior'], ['túnel inferior'], ['puertas de B'], ['puertas del medio'], ['túnel superior', 'puertas del medio']]) assert.ok(to('zona B', cut), `a B sin ${cut}`); assert.ok(!to('zona B', ['túnel superior', 'puertas de B']), 'y no hay más');
  assert.ok(to('salida CT', ['corto', 'puertas de largo', 'túnel superior']), 'por el medio'); assert.ok(NODES.some((n, i) => nodesOf('foso').includes(i) && n[1] < -1.5) && NODES.some(n => n[1] > 2.3), 'hay desniveles');
});
test('las dunas: nadie sale, ni corriendo por las paredes ni saltando de una a otra', () => {
  useMap('dunas'); let kicks = 0, rides = 0, top = 0; const starts = [...SPAWNS, ...NODES.filter((_, i) => i % 5 === 0), [-13, 3.7, 16.6], [-12.6, 3.15, 18.55], [11.4, 4.15, -22.4], [6.25, 2.95, -21]];
  for (const s of starts) for (let k = 0; k < 6; k++) {
    let a = rnd() * 6.283; const b = { p: [s[0], s[1] + .01, s[2]], v: [0, 0, 0], ground: true };
    for (let i = 0; i < 260; i++) { if (rnd() < .02) a = rnd() * 6.283; const c = b.m?.touch; if (c && b.m.touchT < .1 && rnd() < .3) a = Math.atan2(c.a ? rnd() * 2 - 1 : c.n, c.a ? c.n : rnd() * 2 - 1); const tap = b.ground ? i % 9 === 0 : i % 7 === 0, e = drive(b, { x: Math.sin(a), z: Math.cos(a), speed: MOVE.run, jump: tap, tap, low: false }, 1 / 60); kicks += e.kick ? 1 : 0; rides += e.ride ? 1 : 0; top = Math.max(top, b.p[1]);
      assert.ok(b.p[0] > X0 && b.p[0] < X1 && b.p[2] > Z0 && b.p[2] < Z1 && b.p[1] > -1.7, `fuera desde ${s}: ${b.p.map(v => v.toFixed(1))}`); }
    assert.ok(OPEN.some(f => b.p[0] > f[1] - .7 && b.p[0] < f[2] + .7 && b.p[2] > f[3] - .7 && b.p[2] < f[4] + .7) || (b.p[0] > -14.9 && b.p[0] < -11.2 && b.p[2] > 14.8 && b.p[2] < 18.4), `sobre un tejado desde ${s}: ${b.p.map(v => v.toFixed(1))}`);
  } assert.ok(kicks > 300 && rides > 100, `${kicks} saltos de pared, ${rides} carreras`); console.log('  ', kicks, 'saltos de pared y', rides, 'carreras; lo más alto,', top.toFixed(1), 'm');
  assert.equal(rayWorld([24, 12, 0], [1, 0, 0], 60), null, 'las balas pasan por encima de los tejados'); assert.ok(rayWorld([24, 12, 0], [1, 0, 0], 60, null, true), 'lo que se tira, no');
});
test('las dunas: de todo sitio al que se sube o se cae se puede volver', () => { // rejilla de 40 cm con todas las alturas donde cabe alguien de pie; se sube hasta 1,2 m de un salto y se baja lo que haga falta
  useMap('dunas'); const S = .4, nx = Math.ceil((X1 - X0) / S), nz = Math.ceil((Z1 - Z0) / S), at = [], P = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + (i + .5) * S, z = Z0 + (j + .5) * S, l = []; for (const y of new Set(BOXES.filter(b => !b[6] && x + .32 > b[0] && x - .32 < b[3] && z + .32 > b[2] && z - .32 < b[5]).map(b => b[4]))) if (y > -3 && !blocked(x, y + .005, z)) { l.push(P.length); P.push([x, y, z, i, j]); } at.push(l); }
  const fwd = P.map(() => []), back = P.map(() => []); P.forEach(([, y, , i, j], u) => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (i + a < 0 || j + b < 0 || i + a >= nx || j + b >= nz) continue; for (const v of at[(j + b) * nx + i + a]) { const q = P[v], h = Math.max(y, q[1]) + .005; if (q[1] - y > 1.2 || blocked(P[u][0], h, P[u][2]) || blocked(q[0], h, q[2])) continue; fwd[u].push(v); back[v].push(u); } } });
  const flood = E => { const s0 = P.reduce((b, p, i) => Math.hypot(p[0] - SPAWN[0], p[1] - SPAWN[1], p[2] - SPAWN[2]) < Math.hypot(P[b][0] - SPAWN[0], P[b][1] - SPAWN[1], P[b][2] - SPAWN[2]) ? i : b, 0), seen = new Set([s0]), q = [s0]; while (q.length) for (const v of E[q.pop()]) if (!seen.has(v)) { seen.add(v); q.push(v); } return seen; };
  const go = flood(fwd), ret = flood(back), stuck = [...go].filter(i => !ret.has(i)).map(i => P[i].slice(0, 3).map(v => +v.toFixed(1))); assert.deepEqual(stuck, []); assert.ok(go.size > 9000, `${go.size} sitios`); assert.ok([...go].some(i => P[i][1] > 3.6 && P[i][0] < -11 && P[i][0] > -15 && P[i][2] < 18), 'a la caseta se sube por las cajas'); assert.ok(Math.max(...[...go].map(i => P[i][1])) < 6, 'a los tejados altos, no'); console.log('  ', go.size, 'sitios donde estar de pie');
});
test('en las dunas llega la tormenta de arena, y en «Hora punta» una y otra vez', () => {
  assert.equal(modeOf('punta', 'dunas').name, 'Tormenta de arena'); assert.equal(INFO.say, 'Llega una tormenta de arena');
  for (const mode of ['normal', 'carrera', 'luna']) { const { step, join } = world({ mode, roundTime: 300 }), a = join('Ana'); join('Beto'); step(299); assert.equal(a.of('dark').length, 0, mode); } for (const [mode, min] of [['punta', 7]]) { const { step, join } = world({ mode, roundTime: 300 }), a = join('Ana'); step(299); const l = a.of('dark'); assert.equal(a.of('train').length, 0); assert.ok(l.length >= min, `${mode}: ${l.length} tormentas`); for (const m of l) { const s = m.dark.t1 - m.dark.t0; assert.ok(s >= FOG.time[0] && s <= FOG.time[1]); } }
});
for (const mode of ['normal', 'punta', 'luna', 'tiro', 'punos', 'suelo']) test('las dunas con bots: ' + mode, () => {
  const { g, step, join } = world({ bots: 8, mode, roundTime: 300 }), a = join('Ana'); a.dead = true; a.respawnAt = 1e9; const seen = new Set(); for (let i = 0; i < 180; i++) { step(.5); for (const p of g.players.values()) if (p.bot && !p.dead) { const [x, y, z] = p.body.p; assert.ok([x, y, z].every(Number.isFinite) && y > -1.7 && y < 14 && x > X0 && x < X1 && z > Z0 && z < Z1, `${p.name} fuera: ${p.body.p}`); for (const q of ZONES) if (inside(q, p.body.p)) seen.add(q[0]); } }
  const n = a.of(mode === 'punos' ? 'hit' : 'kill').length; assert.ok(n >= 3, `${n} bajas`); assert.ok(seen.size >= 12, `solo pasan por ${[...seen]}`); console.log('  ', mode, a.of('kill').length, 'bajas,', a.of('boom').length, 'explosiones,', seen.size, 'zonas de', ZONES.length);
});
test('las dunas: las escaleras y las rampas se suben y se bajan de pie, sin agacharse', () => {
  useMap('dunas'); let n = 0;
  for (const [name, x0, x1, z0, z1, ax, a, b] of SLOPES) for (const d of [1, -1]) for (const speed of [MOVE.walk, MOVE.run]) for (const jump of [false, true]) {
    const mid = ax === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2, lo = ax === 'x' ? x0 : z0, hi = ax === 'x' ? x1 : z1, P = u => ax === 'x' ? [u, mid] : [mid, u], [px, pz] = P(d > 0 ? lo - .5 : hi + .5), [ex, ez] = P(d > 0 ? hi + .5 : lo - .5), y = d > 0 ? a : b;
    if (blocked(px, y + .02, pz) || blocked(ex, (d > 0 ? b : a) + .02, ez)) continue; const q = { p: [px, y + .02, pz], v: [0, 0, 0], ground: true }; let t = 0; n++;
    for (; t < 500 && Math.hypot(ex - q.p[0], ez - q.p[2]) > .35; t++) { steer(q, ex - q.p[0], ez - q.p[2], speed, 1 / 60); if (jump && q.ground && t % 25 === 3) { q.v[1] = MOVE.jump; q.ground = false; } moveBody(q, 1 / 60); }
    assert.ok(t < 500, `${name}: ${d > 0 ? 'ida' : 'vuelta'}${jump ? ' saltando' : ''} se para en ${q.p.map(v => v.toFixed(2))}`);
  } assert.ok(n >= 24, `${n} recorridos`); console.log('  ', n, 'recorridos de pie');
});
