// Cosméticos: skins (los personajes), bailes y cuchillos. Salen en cajas que se pagan con los puntos de jugar; no cambian nada de la partida.
import { CHARACTERS } from './characters.js';
export const RARITIES = { comun: { name: 'Común', odds: 59 }, raro: { name: 'Raro', odds: 26 }, epico: { name: 'Épico', odds: 11 }, legendario: { name: 'Legendario', odds: 3 }, unico: { name: 'Único', odds: 1 } }; // odds: de cada 100 cajas
export const BOX = 250, GIFT = 250; // lo que cuesta una caja y con lo que empieza quien entra por primera vez
// Lo que se gana en cada ronda. bot: baja a un bot; kills: tope por bajas en una ronda; podium: segundo y tercer puesto.
export const POINTS = { minute: 10, kill: 10, bot: 5, kills: 300, win: 60, podium: 25 };
export const FREE = [0]; // skins que tiene todo el mundo
const BY = ['comun', 'comun', 'comun', 'raro', 'raro', 'epico', 'epico', 'legendario', 'comun', 'raro', 'raro', 'epico', 'epico', 'legendario', 'comun', 'raro', 'comun', 'epico', 'legendario', 'legendario', 'epico', 'comun', 'raro', 'epico', 'epico', 'raro', 'comun', 'legendario', 'legendario', 'legendario', 'epico', 'legendario',
  'legendario', 'raro', 'epico', 'legendario', 'comun', 'epico', 'comun', 'raro', 'comun', 'raro', 'legendario', 'raro', 'epico', 'epico', 'raro', 'epico']; // rareza de cada skin, por su número
// El número de cada baile es su sitio en la lista (viaja por la red): los nuevos, al final. Los movimientos están en public/js/dances.js.
export const DANCES = [['Vaivén', 'comun'], ['Palmas', 'comun'], ['Robot', 'comun'], ['Nadador', 'comun'], ['Saltos', 'comun'], ['Twist', 'raro'], ['Molino', 'raro'], ['Verbena', 'raro'], ['Cosaco', 'epico'], ['Zombi', 'epico'], ['Guitarra', 'epico'], ['Peonza', 'legendario'], ['Mortal', 'legendario'], ['Levitar', 'legendario']].map(([name, rar], n) => ({ id: 'd' + n, kind: 'dance', n, name, rar, free: n === 0 }));
// Cuchillos: todos hacen lo mismo, pero cada uno tiene su modelo (model, en public/assets/models), su sonido y sus animaciones (public/js/knives.js). El 0 lo tiene todo el mundo.
export const KNIVES = [['cuchillo', 'Bayoneta'], ['navaja', 'Navaja'], ['bowie', 'Bowie'], ['stiletto', 'Stiletto'], ['kukri', 'Kukri'], ['karambit', 'Karambit'], ['mariposa', 'Mariposa']].map(([model, name], n) => ({ id: 'k' + n, kind: 'knife', n, name, model, rar: n ? 'unico' : 'comun', free: n === 0 }));
export const SKINS = CHARACTERS.map(c => ({ id: 'n' + c.id /* las que empezaban por s eran de los personajes de antes */, kind: 'skin', n: c.id, name: c.name, rar: BY[c.id], free: FREE.includes(c.id) }));
export const GOODS = [...SKINS, ...DANCES, ...KNIVES], GOOD = new Map(GOODS.map(g => [g.id, g]));
export const owns = (own, id) => !!GOOD.get(id)?.free || own.includes(id);
// Abre una caja: primero se sortea la rareza y luego la pieza, siempre entre lo que falta. Los cuchillos no suben de probabilidad cuando se acaban otras rarezas, salvo que ya no quede nada más. null si ya se tiene todo.
export function draw(own, random = Math.random) {
  const left = GOODS.filter(g => !owns(own, g.id)), kinds = Object.keys(RARITIES).filter(r => left.some(g => g.rar === r)); if (!left.length) return null;
  const rest = kinds.reduce((a, r) => a + (r === 'unico' ? 0 : RARITIES[r].odds), 0), w = r => r === 'unico' && rest ? rest * RARITIES.unico.odds / (100 - RARITIES.unico.odds) : RARITIES[r].odds;
  let n = random() * kinds.reduce((a, r) => a + w(r), 0); const rar = kinds.find(r => (n -= w(r)) < 0) || kinds.at(-1), pool = left.filter(g => g.rar === rar); return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
export const KEY = /^[A-HJ-NP-Z2-9]{16}$/; // código de cada colección: sin letras ni números que se confundan
