// El templo: explanada, escalinata, dojo, jardín zen y ruinas.
import test from 'node:test'; import assert from 'node:assert/strict'; import { BOXES, useMap, inLava } from '../shared/map.js'; import { rayWorld, floorAt } from '../shared/physics.js'; import { probar } from './comun/mapa.mjs'; import * as M from '../shared/maps/templo.js';
probar(M, { walk: ['explanada', 'escalinata', 'pórtico', 'dojo', 'galería', 'porche', 'trasera', 'jardín', 'arena', 'bancal oeste', 'bancal este', 'ruinas este', 'altar', 'ruinas oeste'], high: 11, spots: 7000 });
test('templo: se sube por la escalinata al dojo, y al lado quedan el jardín zen y las ruinas', () => {
  useMap('templo'); assert.ok(floorAt([0, 6, -1], 60)[1] > floorAt([0, 6, 20], 60)[1] + 2, 'el templo queda en alto'); assert.ok(rayWorld([0, M.D + 1, -14], [0, 1, 0], 30), 'el dojo está techado'); assert.equal(rayWorld([-18, M.T + 1, -9], [0, 1, 0], 60), null, 'y el jardín, no'); assert.ok(M.ROCKS.length >= 6 && M.TORIIS.length === 2 && M.DINGS.length >= 4); assert.ok(BOXES.some((b, i) => M.KIND[i] === 'arena'));
});
