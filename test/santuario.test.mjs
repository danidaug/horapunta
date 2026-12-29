// El santuario: nave, altar, gaznate, cápsulas, nido, coro, galería, corazón y fosa.
import test from 'node:test'; import assert from 'node:assert/strict'; import { BOXES, useMap } from '../shared/map.js'; import { rayWorld, floorAt } from '../shared/physics.js'; import { probar } from './comun/mapa.mjs'; import * as M from '../shared/maps/santuario.js';
probar(M, { walk: ['altar', 'nave', 'gaznate', 'cápsulas', 'nido', 'coro', 'galería', 'cripta', 'patio', 'corazón', 'balcón', 'colmena', 'vestíbulo', 'osario', 'orilla oeste', 'espinazo', 'fosa', 'orilla este'], deep: -3.4, high: 8, spots: 7000 });
test('santuario: la nave y la fosa dan al cielo, y dos espinazos las cruzan', () => {
  useMap('santuario'); for (const p of [[.5, 1.6, -6], [.5, 1.6, 9], [6, 1.6, 22.4]]) assert.equal(rayWorld(p, [0, 1, 0], 40), null, `tapado en ${p}`); assert.ok(rayWorld([11, 1.6, -6], [0, 1, 0], 40) && rayWorld([20, 1.6, 9], [0, 1, 0], 40), 'la galería y el corazón, a cubierto');
  for (let x = -5; x < 7; x++) assert.equal(floorAt([x, M.UP + .3, 3.9])[1], M.UP); for (let x = -14; x < 16; x++) assert.equal(floorAt([x, .3, 19.9])[1], 0); assert.equal(floorAt([-8, .3, 22.4])[1], M.LOW, 'fuera del espinazo se cae a la fosa');
});
