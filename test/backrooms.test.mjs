// El nivel cero: laberinto, salón de dos pisos, galería curva, almacén, oficinas y sala de estar.
import test from 'node:test'; import assert from 'node:assert/strict'; import { BOXES, useMap } from '../shared/map.js'; import { rayWorld, floorAt } from '../shared/physics.js'; import { probar } from './comun/mapa.mjs'; import * as M from '../shared/maps/backrooms.js';
probar(M, { walk: ['salón', 'azotea del cuarto', 'mirador oeste', 'oficina norte', 'oficina central', 'laberinto centro', 'laberinto norte', 'laberinto sur', 'laberinto hondo', 'sala de la galería', 'galería', 'sala de estar', 'mirador este', 'cuarto de contadores', 'pasillo', 'almacén', 'cuarto de salida'], high: 6, spots: 7000 });
test('backrooms: todo está bajo techo, el salón es de dos pisos y la gatera cruza por debajo de la galería', () => {
  useMap('backrooms'); for (const p of [[0, 1.6, 0], [6, 5, -12], [-15, 1.6, -9], [0, 1.6, 20], [17, 5, 12], [-20, 5, 0]]) assert.ok(rayWorld(p, [0, 1, 0], 40), `se ve el cielo en ${p}`);
  assert.ok(rayWorld([8, 1.6, -2], [0, 1, 0], 40).t > 5, 'el hueco del salón'); const mid = (M.HATCH[0] + M.HATCH[1]) / 2; assert.equal(rayWorld([mid, .6, 8], [0, 0, 1], 6), null, 'la gatera está cegada'); assert.equal(floorAt([mid, M.UP + .3, 11])[1], M.UP);
});
