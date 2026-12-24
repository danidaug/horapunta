// Dónde pueden aparecer las armas: los sitios elegidos a mano de cada mapa (RACKS) y todos los puntos de paso donde caben.
import { MAP, NODES, RACKS, SPAWNS, ITEMS, BARRELS, POWER_SPOTS, inLava } from '../shared/map.js'; import { blocked, floorAt } from '../shared/physics.js';
const GAP = 1.6, cache = {}, off = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 3, a[2] - b[2]);
const firm = ([x, y, z]) => [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]].every(([a, b]) => { const f = floorAt([x + a, y + .3, z + b], 2); return Math.abs(f[1] - y) < .06; }); // suelo llano alrededor: ni escaleras ni bordes
export function spots() {
  if (cache[MAP.id]) return cache[MAP.id]; const busy = [...SPAWNS, ...ITEMS.map(i => i.slice(1)), ...BARRELS, ...POWER_SPOTS], out = RACKS.map(p => [...p]);
  for (const [x, y, z] of NODES) { const p = [x, y, z]; if (!blocked(x, y + .01, z, .36, 1.2) && !inLava(x, y + .02, z) && firm(p) && busy.every(b => off(b, p) > 1.3) && out.every(b => off(b, p) > GAP)) out.push(p); }
  return cache[MAP.id] = out;
}
export { off };
