// Movimiento: correr, agacharse, deslizarse, correr por las paredes y saltar desde ellas.
import test from 'node:test'; import assert from 'node:assert/strict';
import { MAPS, BOXES, SPAWNS, useMap, NODES } from '../shared/map.js'; import { blocked, hookSpot } from '../shared/physics.js'; import { drive } from '../shared/move.js'; import { MOVE, SLIDE, WALL, POSE, SPAWN_SHIELD, rng, tall } from '../shared/config.js'; import { Game } from '../server/game.js';

const DT = 1 / 60, idle = { x: 0, z: 0, speed: 0, jump: false, tap: false, low: false }, speed = b => Math.hypot(b.v[0], b.v[2]);
// Escenario vacío, muy lejos del mapa: suelo y las cajas que haga falta.
function room(...boxes) { useMap('metro'); const all = [[900, -1, 900, 1100, 0, 1100], ...boxes]; BOXES.push(...all); return () => { BOXES.splice(-all.length); }; }
let spot = 0; // la rejilla de colisiones se guarda por zonas, así que cada escenario ocupa una nueva
const body = (x, y, z, v = [0, 0, 0], ground = true) => ({ p: [x, y, z], v, ground });
const run = (b, n, i, f) => { for (let k = 0; k < n; k++) { const e = drive(b, { ...idle, ...(typeof i === 'function' ? i(k) : i) }, DT); f?.(e, k); } return b; };
const north = { x: 0, z: -1, speed: MOVE.run };
function lane(f, ...boxes) { const x = 910 + 20 * spot++, done = room(...boxes.map(([a, y0, b, y1]) => [x + a, y0, 900, x + b, y1, 1100])); try { f(x); } finally { done(); } }

test('se corre más deprisa que andando y agachado se va despacio', () => lane(x => {
  const b = body(x, 0, 1090); run(b, 60, north); assert.ok(Math.abs(speed(b) - MOVE.run) < .3, `corre a ${speed(b)}`);
  const c = body(x, 0, 1090); run(c, 60, { ...north, low: true }); assert.ok(speed(c) < MOVE.crouch + .1, `agachado va a ${speed(c)}`); assert.equal(c.h, MOVE.low); run(c, 2, idle); assert.equal(c.h, undefined, 'se levanta');
}));
test('agachado se pasa por debajo de un hueco bajo y no se puede levantar dentro', () => lane(x => {
  const b = body(x, 0, 1000); BOXES.push([x - 5, 1.3, 990, x + 5, 3, 996]); try {
    run(b, 120, { ...north, speed: MOVE.walk }); assert.ok(b.p[2] > 996, 'de pie no cabe'); run(b, 110, { ...north, low: true }); assert.ok(b.p[2] < 995 && b.p[2] > 990.5, `no ha entrado: ${b.p[2]}`);
    run(b, 5, idle); assert.equal(b.h, MOVE.low, 'sigue agachado'); assert.ok(!blocked(...b.p, MOVE.hw, MOVE.low)); run(b, 240, north); assert.ok(b.p[2] < 989 && !b.h, 'al salir se levanta');
  } finally { BOXES.pop(); }
}));
test('deslizarse da un empujón, se frena solo y no se puede repetir sin parar', () => lane(x => {
  const b = body(x, 0, 1090); run(b, 60, north); let slides = 0, top = 0; const z = b.p[2]; run(b, 90, { ...north, low: true }, e => { slides += e.slide ? 1 : 0; top = Math.max(top, speed(b)); });
  assert.equal(slides, 1); assert.ok(top > 9.5 && top <= SLIDE.top + .01, `punta ${top}`); assert.ok(z - b.p[2] > 8, `recorre ${z - b.p[2]}`); assert.ok(speed(b) < MOVE.crouch + .2, 'acaba agachado');
  const c = body(x, 0, 1090); run(c, 60, { ...north, speed: MOVE.walk }); run(c, 5, { ...north, low: true }, e => assert.ok(!e.slide, 'andando no se desliza'));
  const d = body(x, 0, 1095); let max = 0; run(d, 600, k => ({ ...north, low: k % 12 < 6 }), () => { max = Math.max(max, speed(d)); }); assert.ok(max <= SLIDE.top + .01, `encadenando llega a ${max}`);
}));
test('saltar a mitad de un deslizamiento conserva la velocidad', () => lane(x => {
  const b = body(x, 0, 1090); run(b, 60, north); run(b, 6, { ...north, low: true }); const v = speed(b); run(b, 20, k => ({ ...north, jump: true, tap: !k })); assert.ok(!b.ground); assert.ok(speed(b) > v - .2 && v > 9, `${v} → ${speed(b)}`);
}));
test('girar en el aire no da velocidad', () => lane(x => {
  const b = body(x, 60, 1000, [0, 0, -MOVE.run], false); run(b, 90, k => ({ x: Math.cos(k * .05), z: -Math.sin(k * .05), speed: MOVE.run })); assert.ok(speed(b) <= MOVE.run + .01, `${speed(b)}`);
}));
const leap = k => ({ ...north, jump: k < 3, tap: k === 0 });
test('se corre por la pared un rato, una sola vez hasta pisar el suelo', () => lane(x => {
  const b = body(x + 1.62, 0, 1080, [0, 0, -MOVE.run]); let rides = 0, t = 0, low = 9; run(b, 100, leap, () => { if (b.m.wall) { t += DT; low = Math.min(low, b.p[1]); } }); run(b, 0, idle);
  const c = body(x + 1.62, 0, 1080, [0, 0, -MOVE.run]); run(c, 300, k => leap(k), e => { rides += e.ride ? 1 : 0; }); assert.equal(rides, 1); assert.ok(t > 1.1 && t < WALL.time + .1, `dura ${t}`); assert.ok(low > .3, 'sin tocar el suelo'); assert.ok(c.ground, 'acaba cayendo');
  const d = body(x + 1.62, 0, 1080, [0, 0, -2]); run(d, 60, k => ({ ...leap(k), speed: 2 }), e => assert.ok(!e.ride, 'despacio no se pega'));
  const e = body(x - 4, 0, 1080, [0, 0, -MOVE.run]); run(e, 60, leap, r => assert.ok(!r.ride, 'sin pared no hay'));
}, [2, 0, 3, 8]));
test('desde la pared se salta hacia fuera y hacia arriba, y una pared sola no sirve para trepar', () => lane(x => {
  const b = body(x + 1.62, 0, 1080, [0, 0, -MOVE.run]); let kicks = 0, y = 0; run(b, 30, leap); assert.ok(b.m.wall, 'está en la pared'); const x0 = b.p[0]; run(b, 1, { ...north, jump: true, tap: true }, e => assert.ok(e.kick)); assert.ok(b.v[0] < -4 && b.v[1] > 4, `sale con ${b.v}`); run(b, 15, north); assert.ok(x0 - b.p[0] > .8, 'se separa');
  const c = body(x + 1.62, 0, 1080); run(c, 200, k => ({ x: 1, z: 0, speed: MOVE.run, jump: k % 10 < 5, tap: k % 10 === 0 }), e => { kicks += e.kick ? 1 : 0; y = Math.max(y, c.p[1]); }); assert.ok(kicks >= 1, 'también de frente'); assert.ok(y < 2.6, `sube a ${y}`);
  const d = body(x + 1.62, 0, 1080); run(d, 200, { x: 1, z: 0, speed: MOVE.run, jump: true }, e => assert.ok(!e.kick, 'con Espacio mantenido no se salta de la pared'));
}, [2, 0, 3, 20]));
test('entre dos paredes se encadenan como mucho tres saltos', () => lane(x => {
  const b = body(x, 0, 1080); let kicks = 0, best = 0; run(b, 400, k => { const side = b.m?.kicked === '0:-1' ? -1 : 1; return { x: side, z: 0, speed: MOVE.run, jump: true, tap: k % 4 === 0 }; }, () => { kicks = b.m.kicks; best = Math.max(best, kicks); }); assert.equal(best, WALL.kicks);
}, [1, 0, 2, 30], [-2, 0, -1, 30]));

test('doble salto: uno por salto, más alto, y cambia de dirección en el aire', () => lane(x => {
  const top = air => { const b = body(x, 0, 1080); let y = 0, n = 0; run(b, 90, k => ({ ...north, jump: k % 14 < 3, tap: k % 14 === 0 && k < 60, air }), e => { y = Math.max(y, b.p[1]); n += e.leap ? 1 : 0; }); return [y, n]; }; const [one, none] = top(0), [two, n] = top(1); assert.equal(none, 0); assert.ok(n >= 1 && n <= 2); assert.ok(two > one * 1.6, `${one} → ${two}`);
  const b = body(x, 0, 1080, [0, 0, -MOVE.run]); run(b, 20, k => ({ ...north, jump: k < 3, tap: k === 0, air: 1 })); run(b, 1, { x: 0, z: 1, speed: MOVE.run, jump: true, tap: true, air: 1 }, e => assert.ok(e.leap)); assert.ok(b.v[2] > 5, 'da la vuelta'); run(b, 3, { ...idle, air: 1 }); run(b, 1, { ...north, tap: true, jump: true, air: 1 }, e => assert.ok(!e.leap, 'solo uno'));
}));
test('gancho: sube a una cornisa, se suelta al saltar y no se queda atascado', () => lane(x => { BOXES.push([x - 5, 0, 980, x + 5, 9, 990]); try {
  const at = d => { const l = Math.hypot(...d); return hookSpot([x, MOVE.eye, 1000], d.map(v => v / l), 34); }, h = at([0, 7.3, -10]); assert.ok(h && Math.abs(h.at[2] - 990) < .01, String(h?.at)); const b = body(x, 0, 1000); let hook = h.to, t = 0, top = 0, up = false; run(b, 200, () => ({ ...north, hook }), e => { if (hook) t += DT; if (e.unhook) hook = null; top = Math.max(top, b.p[1]); up ||= b.ground && Math.abs(b.p[1] - 9) < .1 && b.p[2] < 990; }); assert.ok(t < 1.3, `tarda ${t}`); assert.ok(up, `no sube: llega a ${top}`);
  const c = body(x, 0, 1000); hook = h.to; run(c, 20, { ...north, hook }); run(c, 1, { ...north, hook, tap: true, jump: true }, e => assert.ok(e.unhook)); assert.ok(c.v[1] >= MOVE.jump - .3); const d = body(x, 0, 1000); let off = 0; run(d, 200, { ...idle, hook: [x, 5, 980, 1] }, e => { off ||= e.unhook ? 1 : 0; }); assert.ok(off, 'contra una pared se suelta'); assert.equal(at([0, 1, 5]), null, 'al cielo no se agarra');
} finally { BOXES.pop(); } }));

for (const id of Object.keys(MAPS)) test(`${id}: moviéndose a lo loco nadie se sale del mapa ni se queda dentro de una pared`, () => {
  useMap(id); const { fall, lim } = MAPS[id].INFO, own = BOXES.slice(), L = lim || { barrio: [-18, 20, -27, 18] }[id] || [Math.min(...own.map(b => b[0])), Math.max(...own.map(b => b[3])), Math.min(...own.map(b => b[2])), Math.max(...own.map(b => b[5]))], r = rng(7), base = Math.min(0, ...NODES.map(n => n[1])); /* el suelo más bajo */ let rides = 0, kicks = 0, slides = 0, hooks = 0;
  SPAWNS.forEach(([x, y, z], n) => { for (let rep = 0; rep < 3; rep++) { const b = body(x, y, z); let a = r() * 7, low = false, jump = false, hook = null;
    for (let k = 0; k < 1500; k++) { if (r() < .02) a += (r() - .5) * 3; if (r() < .03) low = !low && r() < .5; const was = jump; jump = r() < .3 ? r() < .5 : jump; if (rep === 2 && !hook && r() < .01) { const u = r() * 7, w = r() * 1.6 - .3; hook = hookSpot([b.p[0], b.p[1] + MOVE.eye, b.p[2]], [Math.sin(u) * Math.cos(w), Math.sin(w), Math.cos(u) * Math.cos(w)], 34)?.to; hooks += hook ? 1 : 0; } const e = drive(b, { x: Math.sin(a), z: Math.cos(a), speed: MOVE.run, low, jump, tap: jump && !was, air: rep === 1 ? 1 : 0, hook, k: rep === 2 ? 1.35 : 1, jumpK: rep === 2 ? 1.18 : 1 }, r() < .1 ? .05 : DT, rep === 1 ? 4.6 : MOVE.gravity); if (e.unhook) hook = null; rides += e.ride ? 1 : 0; kicks += e.kick ? 1 : 0; slides += e.slide ? 1 : 0; if (fall !== undefined && b.p[1] < base - 1.5) break; /* se ha caído: muere */
      assert.ok(b.p.every(Number.isFinite) && b.p[0] > L[0] - .1 && b.p[0] < L[1] + .1 && b.p[2] > L[2] - .1 && b.p[2] < L[3] + .1 && b.p[1] > base - 3.1 && b.p[1] < 40, `fuera desde ${n}: ${b.p}`); if (k % 10 === 0) assert.ok(!blocked(b.p[0], b.p[1] + .05, b.p[2], MOVE.hw - .06, (b.h || MOVE.h) - .1), `dentro de algo desde ${n}: ${b.p}`); } } });
  assert.ok(rides > 20 && kicks > 20 && slides > 20 && hooks > 20, `${rides} paredes, ${kicks} saltos de pared, ${slides} deslizamientos`);
});

test('el servidor acepta el movimiento nuevo sin corregirlo y sigue parando a quien hace trampas', () => {
  let t = 100; const fixes = [], g = new Game({ now: () => t, bots: 0, vote: false, map: 'metro', mode: 'normal' }), p = g.add({ name: 'Ana', char: 0, send: s => { const m = JSON.parse(s); if (m.t === 'fix') fixes.push(m); } }); const b = body(-.4, 0, 24, [0, 0, 0]); p.body.p = b.p.slice(); p.shield = 0;
  const send = f => g.onState(p, { l: p.life, p: b.p.slice(), v: b.v.slice(), y: 0, x: 0, w: 1, f }); let top = 0; const r = rng(3); let a = Math.PI;
  for (let k = 0; k < 1800; k++) { t += DT; if (r() < .02) a += (r() - .5) * 2; drive(b, { x: Math.sin(a), z: Math.cos(a), speed: MOVE.run, low: k % 70 > 45 && k % 70 < 60, jump: k % 70 >= 60, tap: k % 70 === 60 }, DT); top = Math.max(top, speed(b)); if (k % 2 === 0) send((b.ground ? 1 : 0) | (b.m.low ? 8 : 0) | (b.m.slide ? 16 : 0)); }
  assert.ok(top > 9.5); assert.equal(fixes.length, 0, 'ninguna corrección');
  for (let k = 0; k < 40; k++) { t += 1 / 30; b.p = [p.body.p[0], 0, p.body.p[2] + (k ? .8 : 0)]; send(1); } assert.ok(fixes.length > 0, 'a 24 m/s se corrige');
});
test('agachado se es un blanco más bajo, también al compensar la latencia', () => {
  let t = 100; const g = new Game({ now: () => t, bots: 0, vote: false, map: 'metro', mode: 'normal' }), a = g.add({ name: 'A', char: 0, send() { } }), q = g.add({ name: 'B', char: 0, send() { } }); a.body.p = [-.4, 0, 8]; q.body.p = [-.4, 0, 4]; a.yaw = 0; t += SPAWN_SHIELD + .1; a.hist = []; q.hist = [];
  const shoot = y => { t += 1; q.hp = 100; q.shield = 0; a.mag[1] = 6; g.fire(a, { w: 1, y: 0, x: Math.atan2(y - MOVE.eye, 4), s: 5, rt: t }); return q.hp < 100; };
  assert.ok(shoot(1.5), 'de pie le da'); q.flags = 1 | POSE.low; assert.ok(!shoot(1.5), 'agachado le pasa por encima'); assert.ok(shoot(.6), 'más abajo sí'); assert.ok(tall(q.H, q.flags) < 1.3);
  q.hist = [[t - .3, [...q.body.p, q.H]], [t + 5, [...q.body.p, q.H]]]; assert.equal(g.rewind(q, t)[3], q.H, 'recuerda que entonces estaba de pie');
});
