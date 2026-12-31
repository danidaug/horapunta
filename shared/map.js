// Mapas disponibles y mapa en juego. useMap cambia a la vez lo que ven la física, el servidor y el navegador:
// las exportaciones con let son enlaces vivos, así que quien las importa siempre lee las del mapa actual.
import { MODES, LADDER, WHEEL, W } from './config.js'; import * as metro from './maps/metro.js'; import * as oficina from './maps/oficina.js'; import * as barrio from './maps/barrio.js'; import * as castillo from './maps/castillo.js'; import * as dunas from './maps/dunas.js'; import * as hormigon from './maps/hormigon.js'; import * as centro from './maps/centro.js'; import * as pueblo from './maps/pueblo.js'; import * as rio from './maps/rio.js'; import * as callejones from './maps/callejones.js'; import * as templo from './maps/templo.js'; import * as central from './maps/central.js'; import * as santuario from './maps/santuario.js'; import * as backrooms from './maps/backrooms.js'; import * as piscinas from './maps/piscinas.js'; import * as bosque from './maps/bosque.js'; import * as cobaya from './maps/cobaya.js';
export const MAPS = { metro, oficina, barrio, castillo, dunas, hormigon, centro, pueblo, rio, callejones, templo, central, santuario, backrooms, piscinas, bosque, cobaya };
export const modeOf = (mode, id = MAP.id) => ({ ...MODES[mode], ...(mode === 'punta' && MAPS[id]?.INFO.rush) }); // «Hora punta» cambia según el mapa
export const G = metro.G; // medidas de la estación
export let MAP = null, BOXES = null, SPAWNS = null, ITEMS = null, RACKS = null, BARRELS = null, POWER_SPOTS = null, NODES = null;
export function useMap(id) { const m = MAPS[id] || metro; MAP = m.INFO; ({ BOXES, SPAWNS, ITEMS, RACKS, BARRELS, POWER_SPOTS, NODES } = m); return MAP; }
useMap('metro');
export const ladder = () => LADDER.filter(k => !(MAP.ban || []).includes(k)).map(k => W[k]); // las que pueden salir en la carrera en el mapa actual, en orden
export const wheel = () => WHEEL.guns.filter(k => !(MAP.ban || []).includes(k)).map(k => W[k]); // las que pueden salir en la ruleta
export const inLava = (x, y, z) => !!MAP.lava && MAP.lava.some(b => x + .2 > b[0] && x - .2 < b[3] && z + .2 > b[2] && z - .2 < b[5] && y < b[4] && y + .6 > b[1]); // MAP.lava: cajas donde se arde · MAP.fall: altura por debajo de la que te mueres
export const wetAt = p => MAP.wet?.find(b => p[0] > b[0] && p[0] < b[1] && p[2] > b[2] && p[2] < b[3] && p[1] > b[4] && p[1] < b[5] - .04)?.[5] ?? 0; // MAP.wet: [x0, x1, z0, z1, fondo, superficie]. Con los pies dentro, chapotea. Da la altura del agua, o 0 si está seco
// ¿Está escondido? Dentro de un arbusto (MAP.bushes: [x, y, z, radio, alto]) y sin asomar por arriba, a más de 4 m no se le ve. p: sus pies · tall: su altura · from: quién mira
export const hiddenAt = (p, tall) => !!MAP.bushes && MAP.bushes.some(b => Math.hypot(p[0] - b[0], p[2] - b[2]) < b[3] * .72 && p[1] > b[1] - .5 && p[1] + tall < b[1] + b[4] + .121), veiled = (p, tall, from) => hiddenAt(p, tall) && Math.hypot(p[0] - from[0], p[2] - from[2]) > 4;
export const barrelBox = ([x, y, z], r = .3, h = .92) => [x - r, y, z - r, x + r, y + h, z + r];
