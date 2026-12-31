// Página suelta en dist/, para alojarla aparte del servidor de partidas (por ejemplo, en Vercel). GAME_SERVER: dirección de ese servidor.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Files } from '../server/files.js'; import { PAGES } from './build-guias.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'dist'), game = new URL(process.env.GAME_SERVER || 'https://gibbed.onrender.com').origin;
const files = new Files(root, { fixed: true }), done = new Set(); files.ver = await files.versions(); fs.rmSync(out, { recursive: true, force: true });
const src = url => { const [p, d] = files.mounts.find(([p]) => url.startsWith(p)); return path.join(d, url.slice(p.length)); }, plain = url => url.replace(/^\/en\/index\.html$/, '/index.html').replace(/^\/(\w+)\/v-[0-9a-f]{10}\//, '/$1/');
// Visitas (Vercel Web Analytics): solo en la página de Vercel, que es quien sirve ese archivo.
const visits = process.env.VERCEL ? '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}</script><script defer src="/_vercel/insights/script.js"></script>' : '';
const guides = Object.values(PAGES).flat().map(p => p + 'index.html'); // las guías para Google
// Se guarda cada archivo y se siguen sus enlaces, para no llevarse three.js entero.
async function add(url) {
  const real = plain(url); if (done.has(url)) return; done.add(url); const f = await (url === '/en/index.html' ? files.english(src(real)) : files.read(src(real))), ext = path.extname(real), links = ['.js', '.css', '.html'].includes(ext); let body = (await files.pack(f, ext, links && !real.startsWith('/vendor/'), '')).body;
  if (real === '/index.html') { const s = String(body), t = s.replace('<meta name="game-server" content="">', `<meta name="game-server" content="${game}"><link rel="preconnect" href="${game}" crossorigin>${visits}`); if (s === t) throw new Error('falta la etiqueta game-server'); body = Buffer.from(t); } else if (guides.includes(url)) body = Buffer.from(String(body).replace('</head>', visits + '</head>'));
  const to = path.join(out, url); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, body); if (!links) return; const s = String(body);
  if (ext === '.js') for (const m of s.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"\n]+\.js|three(?:\/[^'"\n]*)?)['"]/g)) { const v = files.ver.heavy, q = m[1] === 'three' ? `/vendor/v-${v}/three/three.module.js` : m[1].startsWith('three/addons/') ? `/vendor/v-${v}/three-addons/${m[1].slice(13)}` : path.posix.resolve(path.posix.dirname(url), m[1]); await add(q); }
  if (ext === '.html' || ext === '.css') for (const m of s.matchAll(/["'(](\/(?:assets|vendor|js|css|shared)\/v-[^"')]+\.\w+)["')]/g)) await add(m[1]);
}
for (const f of ['index.html', 'en/index.html', 'robots.txt', 'sitemap.xml', 'compartir.jpg', 'pasar.html', 'privacidad.html', 'google006bf3242a119bb1.html', ...guides.map(g => g.slice(1))]) await add('/' + f); // para los buscadores y la vista previa al compartir; el último demuestra a Google de quién es la página: si se borra, se pierde el acceso a Search Console
for (const e of fs.readdirSync(path.join(root, 'public/assets'), { recursive: true, withFileTypes: true })) if (e.isFile()) await add(`/assets/v-${files.ver.heavy}/` + path.relative(path.join(root, 'public/assets'), path.join(e.parentPath ?? e.path, e.name)).replaceAll('\\', '/'));
const size = [...done].reduce((n, u) => n + fs.statSync(path.join(out, u)).size, 0); console.log(`dist/: ${done.size} archivos, ${(size / 1e6).toFixed(1)} MB. Partidas en ${game}`);
