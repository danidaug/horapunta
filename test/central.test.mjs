// La central: cubas de ácido, pasarelas, foso, piscina, control, turbinas y búnker.
import test from 'node:test'; import assert from 'node:assert/strict'; import { BOXES, useMap, inLava } from '../shared/map.js'; import { rayWorld, floorAt } from '../shared/physics.js'; import { probar } from './comun/mapa.mjs'; import * as M from '../shared/maps/central.js';
probar(M, { walk: ['turbinas', 'pasarelas', 'laboratorio', 'vestuario', 'control', 'balcón norte', 'foso', 'balcón sur', 'altillo', 'piscina', 'búnker', 'almacén', 'descontaminación', 'generador', 'escalera norte'], deep: -4.5, high: 8, spots: 7000 });
test('central: el ácido quema en las cubas y en la piscina, y en ningún otro sitio', () => {
  useMap('central'); for (const [x, z] of M.VATS) { assert.ok(inLava(x + 1.5, 0, z)); assert.ok(!inLava(x, M.LOW, z + 3.6), 'al pie de la cuba no'); assert.ok(!inLava(x + 2.86, M.RIM, z), 'en el borde tampoco'); } assert.ok(inLava(-15, -2.6, -3)); assert.ok(!inLava(-17, 0, -1), 'la pasarela de la piscina es segura'); for (const [x, z] of M.FLOATS) assert.ok(!inLava(x, -.5, z), 'sobre las cajas no se quema nadie'); assert.ok(M.VATS.length === 4 && M.INFO.words.lava.length === 5);
});
