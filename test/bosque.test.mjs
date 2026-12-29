// El bosque: montículos, trincheras con su refugio, la cabaña, el puesto de caza, el cementerio y los arbustos que esconden.
import test from 'node:test'; import assert from 'node:assert/strict'; import { useMap, veiled } from '../shared/map.js'; import { rayWorld, floorAt, blocked } from '../shared/physics.js'; import { route } from '../server/bots.js'; import { probar } from './comun/mapa.mjs'; import * as M from '../shared/maps/bosque.js';
probar(M, { walk: ['la trinchera grande', 'el refugio', 'el claro', 'la cabaña', 'el porche', 'la loma del este', 'el puesto de caza', 'el pinar del norte', 'la trinchera del norte', 'la loma del talud', 'el pinar del sur', 'el cementerio'], deep: -3, high: 9, spots: 9000 });
test('bosque: la trinchera cubre, el tronco hueco se cruza agachado y el refugio tiene techo', () => {
  useMap('bosque'); assert.ok(rayWorld([7, -.4, 5.1], [0, 0, 1], 3), 'agachado en la trinchera se ve fuera'); assert.ok(!rayWorld([6, .4, 5.1], [0, 0, 1], 2.4), 'de pie en la trinchera no se asoma');
  const [x, , z] = M.LOG; for (let u = -3; u <= 3; u += .2) { assert.ok(!blocked(x + u, .02, z, .32, 1.1), 'el tronco no se cruza agachado'); if (Math.abs(u) < 2) assert.ok(blocked(x + u, .02, z, .32, 1.72)); }
  assert.ok(rayWorld([-10.2, 0, 4.5], [0, 1, 0], 2)); assert.equal(floorAt([-10.2, 3, 4.5])[1].toFixed(2), '1.20'); assert.ok(route([0, 0, 12], [9.6, .24, -10]).length > 4);
});
test('bosque: dentro de un arbusto no te ven de lejos; de cerca, asomado o recién disparado, sí', () => {
  useMap('bosque'); const [x, y, z, r, h] = M.BUSHES[0]; assert.ok(M.BUSHES.length >= 24); assert.ok(veiled([x, y, z], 1.1, [x + 12, y, z])); assert.ok(!veiled([x, y, z], 1.1, [x + 2, y, z]), 'de cerca se te ve'); assert.ok(!veiled([x + r + .3, y, z], 1.1, [x + 12, y, z]), 'fuera del arbusto se te ve'); assert.ok(!veiled([x, y + 1.2, z], 1.72, [x + 12, y, z]), 'saltando se te ve'); assert.equal(veiled([x, y, z], 1.72, [x + 12, y, z]), h > 1.6); useMap('metro'); assert.ok(!veiled([x, y, z], 1.1, [x + 12, y, z]));
});
