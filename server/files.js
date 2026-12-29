// Archivos del juego: comprimidos y con dirección propia por versión, para que el navegador los guarde y no los vuelva a pedir hasta que cambien.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import zlib from 'node:zlib'; import { promisify } from 'node:util'; import { english } from './en.js';
const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' };
const PACK = new Set(['.html', '.js', '.css', '.json', '.svg', '.bin', '.glb']), LINKS = new Set(['.html', '.js', '.css']), br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip), sha = x => crypto.createHash('sha1').update(x).digest('hex').slice(0, 10);
const VERSIONED = /^\/(assets|vendor|js|css|shared)\/v-([0-9a-f]{10})\//, LINK = /(["'`(])\/(assets|vendor|js|css|shared)\/(?!v-)/g;
export class Files {
  // fixed: los archivos no cambian mientras el servidor está en marcha (internet). Si no, se repasan cada vez que alguien abre la página.
  constructor(root, { fixed = false } = {}) {
    this.fixed = fixed; this.root = root; this.files = new Map(); this.ver = null; const vendor = path.join(root, 'node_modules');
    this.mounts = [['/shared/', path.join(root, 'shared')], ['/vendor/three/', path.join(vendor, 'three/build')], ['/vendor/three-addons/', path.join(vendor, 'three/examples/jsm')], ['/vendor/fonts/', path.join(vendor, '@fontsource')], ['/', path.join(root, 'public')]];
  }
  // Contenido de un archivo; si no ha cambiado en el disco no se vuelve a leer.
  async read(file) {
    const st = await fs.promises.stat(file); if (!st.isFile()) throw new Error('no es un archivo'); const old = this.files.get(file); if (old && old.size === st.size && old.at === st.mtimeMs) return old;
    const body = await fs.promises.readFile(file), f = { size: st.size, at: st.mtimeMs, body, tag: sha(body), out: new Map() }; this.files.set(file, f); return f;
  }
  // La página en inglés sale de la otra; se rehace si cambia.
  async english(file) { const f = await this.read(file); if (!f.en) { const body = Buffer.from(english(f.body.toString('utf8'))); f.en = { body, tag: sha(body), out: new Map() }; } return f.en; }
  async sum(dir) { const l = (await fs.promises.readdir(dir, { withFileTypes: true, recursive: true })).filter(e => e.isFile()).map(e => path.join(e.parentPath ?? e.path, e.name)).sort(), out = []; for (const f of l) out.push(path.relative(dir, f) + (await this.read(f)).tag); return out.join(); }
  // Dos versiones: la de lo que pesa (modelos, sonidos, librerías) y la del código, que cambia más a menudo.
  async versions() {
    const pub = path.join(this.root, 'public'), libs = await Promise.all(['three', '@fontsource/vt323', '@fontsource/silkscreen'].map(n => fs.promises.readFile(path.join(this.root, 'node_modules', n, 'package.json'), 'utf8').then(s => JSON.parse(s).version))), heavy = sha(await this.sum(path.join(pub, 'assets')) + libs);
    return { heavy, code: sha(heavy + await this.sum(path.join(pub, 'js')) + await this.sum(path.join(pub, 'css')) + await this.sum(path.join(this.root, 'shared'))) };
  }
  of(kind) { return kind === 'assets' || kind === 'vendor' ? this.ver.heavy : this.ver.code; }
  // Lo que se manda: con las direcciones de esta versión puestas y, si el navegador lo admite, comprimido.
  async pack(f, ext, links, enc) {
    const key = (links ? this.ver.code : '') + enc; if (f.out.has(key)) return f.out.get(key); if (f.out.size > 6) f.out.clear();
    const job = (async () => { if (enc) { const b = (await this.pack(f, ext, links, '')).body, z = enc === 'br' ? await br(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }) : await gz(b); return z.length < b.length * .92 ? { body: z, enc } : { body: b }; } return { body: links ? Buffer.from(f.body.toString('utf8').replace(LINK, (_, q, kind) => `${q}/${kind}/v-${this.of(kind)}/`)) : f.body }; })();
    f.out.set(key, job); job.catch(() => f.out.delete(key)); return job;
  }
  async serve(req, res, url) {
    if (url === '/en') url += '/'; if (url.endsWith('/')) url += 'index.html'; const en = url === '/en/index.html', page = en || url === '/index.html'; if (en) url = '/index.html'; if (!this.ver || (page && !this.fixed)) this.ver = await (this.busy ??= this.versions().finally(() => { this.busy = null; }));
    let keep = false; url = url.replace(VERSIONED, (_, kind, v) => { keep = v === this.of(kind); return `/${kind}/`; });
    const [prefix, dir] = this.mounts.find(([p]) => url.startsWith(p)) || [], file = dir && path.join(dir, url.slice(prefix.length)); if (!dir || !file.startsWith(dir + path.sep) || url.includes('\0')) { res.writeHead(403).end(); return; }
    let f; try { f = await (en ? this.english(file) : this.read(file)); } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado'); return; }
    const ext = path.extname(file), links = LINKS.has(ext) && !url.startsWith('/vendor/'), ok = String(req.headers['accept-encoding'] || ''), enc = !PACK.has(ext) ? '' : /\bbr\b/.test(ok) ? 'br' : /\bgzip\b/.test(ok) ? 'gzip' : '', tag = f.tag + (links ? '-' + this.ver.code : '');
    const head = { 'content-type': TYPES[ext] || 'application/octet-stream', 'x-content-type-options': 'nosniff', etag: `W/"${tag}"`, 'cache-control': keep ? 'public, max-age=31536000, immutable' : 'no-cache', ...(PACK.has(ext) ? { vary: 'Accept-Encoding' } : null) };
    if (String(req.headers['if-none-match'] || '').includes(`"${tag}"`)) { res.writeHead(304, head).end(); return; }
    const o = await this.pack(f, ext, links, enc); res.writeHead(200, { ...head, 'content-length': o.body.length, ...(o.enc ? { 'content-encoding': o.enc } : null) }); res.end(req.method === 'HEAD' ? undefined : o.body);
  }
}
