// Fotos de las skins, los bailes y los cuchillos para la colección. npm run build:portraits, abrir la dirección que sale y esperar: guarda public/assets/ui/cosmetics.png.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'public/assets/ui/cosmetics.png'), PORT = +process.env.PORT || 3010;
const MOUNTS = [['/shared/', 'shared'], ['/vendor/three/', 'node_modules/three/build'], ['/vendor/three-addons/', 'node_modules/three/examples/jsm'], ['/', 'public']], TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const PAGE = `<!doctype html><meta charset="utf-8"><title>Retratos</title><style>body{background:#222;color:#eee;font:16px sans-serif}canvas{image-rendering:pixelated}</style><p id="s">Haciendo fotos…</p><canvas id="o"></canvas>
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/addons/":"/vendor/three-addons/"}}</script><script type="module">
import * as THREE from 'three'; import { Avatar } from '/js/models.js'; import { glbs } from '/js/glbs.js'; import { U, dynamic } from '/js/psx.js'; import { SKINS, DANCES, KNIVES } from '/shared/loot.js';
const N = 64, COLS = 7, arms = await glbs(), all = [...SKINS, ...DANCES], sheet = document.querySelector('#o'); sheet.width = sheet.height = N * COLS; const g = sheet.getContext('2d');
const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true }); r.setSize(N, N, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; U.uRes.value.set(512, 512); U.uAffine.value = 0; U.uFogR.value.set(50, 90);
const LONG = ['Costillas', 'Siesta']; // sin camisa: de busto serían iguales
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .05, 30), WHEN = [.1, .36, .5, .2, .36, .6, .1, 1.4, .32, .2, .45, 2.098, 1.19, .1], AT = [1.08, 1.1, .98, 1, 1.12, .9, 1.05, .98, .72, .95, .95, .68, 1.75, 1.3], FAR = { 8: 3.7, 11: 4, 12: 4.2, 13: 3.7 };
for (const [i, it] of all.entries()) {
  const av = new Avatar(); await av.load(it.kind === 'skin' ? it.n : (it.n * 3 + 3) % SKINS.length); scene.add(av.o); const H = av.def.height, t = WHEN[it.n];
  for (let k = 0; k < 40; k++) av.update(.05, { vx: 0, vz: 0, yaw: 0, pitch: 0, weapon: 0, air: false, dance: it.kind === 'dance' ? it.n + 1 : 0, t }); if (it.kind === 'skin') for (const [s, S, x] of [['L', 4, -1], ['R', 7, 1]]) { const p = av.rig.bones[S].position.clone(); av.rig.reach(s, p, p.clone().add(new THREE.Vector3(x * .1, -.52, 0)), new THREE.Vector3(0, -1, 0), new THREE.Vector3(-x, 0, 0), new THREE.Vector3(0, 0, 1), .3); }
  const m = av.mat.uniforms; m.uAmb.value.set(.58, .58, .62); m.uDir.value.set(-.5, .55, -.67); m.uDirC.value.set(.62, .58, .5);
  if (LONG.includes(it.name)) { cam.position.set(-1, 1.45, -3.2); cam.lookAt(0, 1.13, 0); } else if (it.kind === 'skin') { cam.position.set(-.55, H - .14, -1.75); cam.lookAt(0, H - .24, 0); } else { const d = FAR[it.n] || 4.9; cam.position.set(-.3 * d, AT[it.n] + .25, -.95 * d); cam.lookAt(0, AT[it.n], 0); } cam.updateMatrixWorld(); r.setClearColor(0, 0); r.clear(); r.render(scene, cam);
  g.drawImage(r.domElement, i % COLS * N, Math.floor(i / COLS) * N); scene.remove(av.o); av.dispose();
}
for (const [k, it] of KNIVES.entries()) { // de lado, en diagonal y llenando la casilla
  const a = arms[it.model], mat = dynamic(a.tex, { side: THREE.DoubleSide }), o = new THREE.Group(); for (const p of a.parts) { const m = new THREE.Mesh(p.g, mat); m.position.copy(p.at); o.add(m); } scene.add(o); mat.uniforms.uAmb.value.set(.7, .7, .74); mat.uniforms.uDir.value.set(.55, .6, .5); mat.uniforms.uDirC.value.set(.6, .56, .5);
  o.rotation.set(.75, 0, 0); o.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), d = Math.max(s.y, s.z) * 1.08 / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(c.x + d, c.y, c.z); cam.lookAt(c); cam.updateMatrixWorld(); r.setClearColor(0, 0); r.clear(); r.render(scene, cam);
  const i = all.length + k; g.drawImage(r.domElement, i % COLS * N, Math.floor(i / COLS) * N); scene.remove(o);
}
const b = await new Promise(ok => sheet.toBlob(ok, 'image/png')); await fetch('/save', { method: 'POST', body: b }); document.querySelector('#s').textContent = 'Listo: ' + (all.length + KNIVES.length) + ' fotos, ' + Math.round(b.size / 1024) + ' KB.';
</script>`;
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]); if (url === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE); return; }
  if (url === '/save' && req.method === 'POST') { const l = []; req.on('data', d => l.push(d)).on('end', () => { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.concat(l)); console.log('Guardado', out); res.end(); }); return; }
  const [p, d] = MOUNTS.find(([p]) => url.startsWith(p)), dir = path.join(root, d), f = path.join(dir, url.slice(p.length)); if (!f.startsWith(dir + path.sep) || !fs.existsSync(f)) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Abre http://localhost:${PORT} y espera a que diga «Listo»`));
