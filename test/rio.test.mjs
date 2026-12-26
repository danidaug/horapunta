// El río: el puente con tráfico, la pasarela de debajo y las dos orillas.
import test from 'node:test'; import assert from 'node:assert/strict'; import { BOXES, useMap, inLava } from '../shared/map.js'; import { rayWorld, floorAt } from '../shared/physics.js'; import { probar } from './comun/mapa.mjs'; import * as M from '../shared/maps/rio.js';
probar(M, { walk: ['calle este', 'puente este', 'puente centro', 'puente oeste', 'acera norte', 'pasarela', 'anillo oeste', 'muelle oeste', 'bombas oeste', 'calle oeste', 'terraza oeste', 'acera sur', 'anillo este', 'muelle este', 'terraza este'], deep: M.INFO.fall - 3, high: 7, spots: 5000 });
test('río: como se pidió, con tráfico, pasarela por debajo y agua que mata', () => {
  useMap('rio'); assert.ok(M.CARS.length >= 12 && ['coche', 'camion', 'bus', 'furgon'].every(k => M.CARS.some(c => c[0] === k)), 'coches y camiones'); assert.ok(rayWorld([0, -3, 0], [0, 1, 0], 6), 'la pasarela va bajo el puente'); assert.equal(rayWorld([0, 1, 0], [0, 1, 0], 60), null, 'y el puente, al aire'); assert.equal(floorAt([12, -3, 20], 60)[1], -3, 'en medio del río no hay dónde pisar'); assert.ok(M.INFO.words.fall.length === 5);
});
