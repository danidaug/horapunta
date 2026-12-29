// Para probar en Node los archivos del navegador: /shared/… es la carpeta shared del proyecto.
import { register } from 'node:module'; const root = new URL('../', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s.startsWith('/shared/') ? next(${JSON.stringify(root)} + s.slice(1), c) : next(s, c);`));
