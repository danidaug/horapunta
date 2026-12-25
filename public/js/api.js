// Dónde está el servidor de partidas. Vacío: el mismo que sirve la página. Si la página está en otro sitio, tools/build-web.mjs escribe aquí su dirección.
const at = document.querySelector('meta[name=game-server]')?.content || '';
export const api = path => at + path;
export const socket = () => (at || location.origin).replace(/^http/, 'ws') + '/ws';
// Un servidor gratuito se duerme si no juega nadie y tarda cerca de un minuto en volver. Esto lo despierta y espera; late() avisa si no contesta enseguida.
export async function wake(late, max = 150000) {
  if (!at) return true; const end = Date.now() + max, t = setTimeout(() => late?.(), 1500);
  try { while (Date.now() < end) { try { if ((await fetch(at + '/health', { cache: 'no-store', signal: AbortSignal.timeout(20000) })).ok) return true; } catch { /* aún no */ } await new Promise(r => setTimeout(r, 2000)); } return false; } finally { clearTimeout(t); }
}
export const awake = wake(); // cuanto antes, mientras se carga lo demás
