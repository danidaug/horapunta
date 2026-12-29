// Las piscinas: la espiral, la nave de los arcos, el pozo, las pozas, las columnas, el túnel y el piso de arriba.
import test from 'node:test'; import assert from 'node:assert/strict'; import { BOXES, useMap } from '../shared/map.js'; import { rayWorld, floorAt } from '../shared/physics.js'; import { route } from '../server/bots.js'; import { probar } from './comun/mapa.mjs'; import * as M from '../shared/maps/piscinas.js';
probar(M, { walk: ['la espiral', 'la sala alta', 'el solárium', 'el rellano', 'la escalera blanca', 'las pozas', 'el pozo', 'el túnel', 'el pasillo redondo', 'nave oeste', 'la galería', 'los vestuarios', 'los ventanales', 'nave centro', 'nave este', 'las columnas'], deep: -99, high: 7.6, spots: 6500 });
test('piscinas: el pozo no tiene fondo, el caracol sube de verdad y el agua cubre las piernas', () => {
  useMap('piscinas'); const [x, z, r] = M.WELL; assert.equal(floorAt([x, .5, z])[1], .5, 'hay suelo en el pozo'); assert.ok(rayWorld([x + r + .5, .5, z], [0, -1, 0], 2), 'no hay suelo junto al pozo'); assert.ok(M.W > .3 && M.W < .7);
  const up = route([-8, 0, 2], [-1.75, M.UP, 6]); assert.ok(up.length > 8 && up.some(n => n[1] > 2 && n[1] < 3 && Math.hypot(n[0] - M.CORE[0], n[2] - M.CORE[1]) < 3.4), 'el camino no pasa por el caracol');
  for (const p of [[-8, 1.6, 0], [0, 1.6, 17], [2, 6.6, -18]]) assert.ok(rayWorld(p, [0, 1, 0], 40), `sin techo en ${p}`);
});
