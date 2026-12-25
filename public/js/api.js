// Dónde está el servidor de partidas. Vacío: el mismo que sirve la página. Si la página está en otro sitio, tools/build-web.mjs escribe aquí su dirección.
const at = document.querySelector('meta[name=game-server]')?.content || '';
export const api = path => at + path;
export const socket = () => (at || location.origin).replace(/^http/, 'ws') + '/ws';
