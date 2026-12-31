// Cosméticos: skins (los personajes), bailes y cuchillos. Salen en sobres que se pagan con los puntos de jugar; no cambian nada de la partida.
import { CHARACTERS } from './characters.js';
export const RARITIES = { comun: { name: 'Común' }, raro: { name: 'Raro' }, epico: { name: 'Épico' }, legendario: { name: 'Legendario' }, unico: { name: 'Único' }, fundador: { name: 'Fundador' } }; // de menos a más; la de fundador no sale en los sobres
// Los sobres. price: lo que cuestan; odds: de cada 100, cuántos traen cada rareza. Todos pueden traer cualquiera.
export const PACKS = {
  azul: { name: 'Sobre azul', price: 500, odds: { comun: 58, raro: 33, epico: 7, legendario: 1.5, unico: .5 } },
  morado: { name: 'Sobre morado', price: 1250, odds: { comun: 12, raro: 50, epico: 30, legendario: 6, unico: 2 } },
  legendario: { name: 'Sobre legendario', price: 2000, odds: { comun: 3, raro: 12, epico: 48, legendario: 32, unico: 5 } },
};
export const GIFT = PACKS.azul.price, OLD = 250; // con lo que empieza quien entra por primera vez: un sobre azul. OLD: lo que costaba una caja, que es lo que se devuelve por cada skin retirada
// Lo que se gana en cada ronda. bot: baja a un bot; kills: tope por bajas en una ronda; podium: segundo y tercer puesto.
export const POINTS = { minute: 10, kill: 10, bot: 5, kills: 300, win: 60, podium: 25 };
// Racha: puntos de más por jugar cada día, durante siete días seguidos. Al terminar la semana empieza otra; si se falta un día, se vuelve al primero.
export const WEEK = [250, 50, 50, 250, 50, 50, 2000], today = (t = Date.now()) => Math.floor(t / 864e5); // los días cambian a las doce de la noche en hora universal, igual para todo el mundo
export const streak = ({ day = 0, run = 0 } = {}, now = today()) => { const done = day >= now && run > 0, n = done ? run : day === now - 1 ? run % WEEK.length : 0; return { n, done, next: WEEK[n % WEEK.length] }; }; // day: el último día cobrado; run: cuántos seguidos. n: días hechos de esta semana; done: si ya se ha cobrado hoy; next: lo siguiente que toca
export const later = (a, b) => { const [x] = [a, b].filter(r => r?.run).sort((p, q) => q.day - p.day || q.run - p.run); return x ? { day: x.day, run: x.run } : {}; }; // de dos colecciones que se juntan, la racha más reciente
export const FOUNDER = { id: 'n48', n: 48, max: 100 }; // la skin de las primeras cuentas (server/cuentas.js), con el número de cada una
export const FREE = [0]; // skins que tiene todo el mundo
const BY = ['comun', 'comun', 'comun', 'raro', 'raro', 'epico', 'epico', 'legendario', 'comun', 'raro', 'raro', 'epico', 'epico', 'legendario', 'comun', 'raro', 'comun', 'epico', 'legendario', 'legendario', 'epico', 'comun', 'raro', 'epico', 'epico', 'raro', 'comun', 'legendario', 'legendario', 'legendario', 'epico', 'legendario',
  'legendario', 'raro', 'epico', 'legendario', 'comun', 'epico', 'comun', 'raro', 'comun', 'raro', 'legendario', 'raro', 'epico', 'epico', 'raro', 'epico', 'fundador']; // rareza de cada skin, por su número
// El número de cada baile es su sitio en la lista (viaja por la red): los nuevos, al final. Los movimientos están en public/js/dances.js.
export const DANCES = [['Vaivén', 'comun'], ['Palmas', 'comun'], ['Robot', 'comun'], ['Nadador', 'comun'], ['Saltos', 'comun'], ['Twist', 'raro'], ['Molino', 'raro'], ['Verbena', 'raro'], ['Cosaco', 'epico'], ['Zombi', 'epico'], ['Guitarra', 'epico'], ['Peonza', 'legendario'], ['Mortal', 'legendario'], ['Levitar', 'legendario']].map(([name, rar], n) => ({ id: 'd' + n, kind: 'dance', n, name, rar, free: n === 0 }));
// Cuchillos: todos hacen lo mismo, pero cada uno tiene su modelo (model, en public/assets/models), su sonido y sus animaciones (public/js/knives.js). El 0 lo tiene todo el mundo.
export const KNIVES = [['cuchillo', 'Bayoneta'], ['navaja', 'Navaja'], ['bowie', 'Bowie'], ['stiletto', 'Stiletto'], ['kukri', 'Kukri'], ['karambit', 'Karambit'], ['mariposa', 'Mariposa']].map(([model, name], n) => ({ id: 'k' + n, kind: 'knife', n, name, model, rar: n ? 'unico' : 'comun', free: n === 0 }));
export const SKINS = CHARACTERS.map(c => ({ id: 'n' + c.id /* las que empezaban por s eran de los personajes de antes */, kind: 'skin', n: c.id, name: c.name, rar: BY[c.id], free: FREE.includes(c.id) }));
export const GOODS = [...SKINS, ...DANCES, ...KNIVES], GOOD = new Map(GOODS.map(g => [g.id, g])), LOOT = GOODS.filter(g => g.rar !== 'fundador'); // LOOT: lo que sale en los sobres
export const digits = n => String(n).padStart(3, '0'), badge = n => n ? ' #' + digits(n) : ''; // lo que se añade al nombre
export const owns = (own, id) => !!GOOD.get(id)?.free || own.includes(id);
// Abre un sobre: primero se sortea la rareza, con las probabilidades de ese sobre, que no cambian nunca. Dentro de la rareza sale algo que falte; si ya se tiene entera, sale repetido.
export function draw(own, pack, random = Math.random) {
  const { odds } = PACKS[pack], kinds = Object.keys(odds); let n = random() * 100; const rar = kinds.find(r => (n -= odds[r]) < 0) || kinds.at(-1), all = GOODS.filter(g => g.rar === rar && !g.free), left = all.filter(g => !owns(own, g.id)), pool = left.length ? left : all; return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
export const KEY = /^(?:[A-HJ-NP-Z2-9]{16}|[A-HJ-NP-Z2-9]{24})$/; // código de cada colección, de 16 si es de un navegador y de 24 si es de una cuenta: sin letras ni números que se confundan
