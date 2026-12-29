// Dónde está el servidor de partidas. Vacío: el mismo que sirve la página. Si la página está en otro sitio, tools/build-web.mjs escribe aquí su dirección.
import { tl } from './idioma.js';
const at = document.querySelector('meta[name=game-server]')?.content || '';
export const api = path => at + path;
export const socket = () => (at || location.origin).replace(/^http/, 'ws') + '/ws';
// Corta una petición que tarda demasiado. AbortSignal.timeout no está en navegadores de antes de 2022.
export const limit = ms => { if (AbortSignal.timeout) return AbortSignal.timeout(ms); const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
// Un servidor gratuito se duerme si no juega nadie y tarda cerca de un minuto en volver. Esto lo despierta y espera; late(aviso) dice qué pasa si no contesta enseguida.
export const SLEEPY = tl('Despertando el servidor. La primera vez puede tardar un minuto…'), CUT = () => navigator.onLine === false ? tl('No hay conexión a internet.') : tl`Este dispositivo no llega al servidor del juego (${new URL(at).host}). Suele cortarlo un bloqueador de anuncios, una VPN o el DNS de la red: quítalo para esta página o prueba con otro navegador. Se sigue intentando…`;
const reach = () => fetch(at + '/health', { mode: 'no-cors', cache: 'no-store', signal: limit(20000) }).then(() => true, e => e.name === 'AbortError' || e.name === 'TimeoutError'); // ¿contesta alguien, aunque sea con un error? Dormido, el servidor hace esperar; si falla al momento, es que no se llega
export async function wake(late, max = 150000) {
  if (!at) return true; const end = Date.now() + max; let cut = 0, over = false; const t = setTimeout(() => { if (cut < 2) late?.(SLEEPY); }, 1500);
  try { while (Date.now() < end) { try { if ((await fetch(at + '/health', { cache: 'no-store', signal: limit(20000) })).ok) return true; cut = 0; } catch { cut = await reach() ? 0 : cut + 1; } if (cut === 2) { over = true; late?.(CUT()); } else if (over && !cut) { over = false; late?.(SLEEPY); } await new Promise(r => setTimeout(r, 2000)); } return false; } finally { clearTimeout(t); }
}
export const awake = wake(); // cuanto antes, mientras se carga lo demás
