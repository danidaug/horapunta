// Mapas disponibles y mapa en juego. useMap cambia a la vez lo que ven la física, el servidor y el navegador:
// las exportaciones con let son enlaces vivos, así que quien las importa siempre lee las del mapa actual.
import { MODES } from './config.js'; import * as metro from './maps/metro.js'; import * as oficina from './maps/oficina.js'; import * as barrio from './maps/barrio.js';
export const MAPS = { metro, oficina, barrio };
export const modeOf = (mode, id = MAP.id) => ({ ...MODES[mode], ...(mode === 'punta' && MAPS[id]?.INFO.rush) }); // «Hora punta» cambia según el mapa
export const G = metro.G; // medidas de la estación
export let MAP = null, BOXES = null, SPAWNS = null, ITEMS = null, RACKS = null, BARRELS = null, POWER_SPOTS = null, NODES = null;
export function useMap(id) { const m = MAPS[id] || metro; MAP = m.INFO; ({ BOXES, SPAWNS, ITEMS, RACKS, BARRELS, POWER_SPOTS, NODES } = m); return MAP; }
useMap('metro');
export const barrelBox = ([x, y, z], r = .3, h = .92) => [x - r, y, z - r, x + r, y + h, z + r];
