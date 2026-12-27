// Fotos de las skins, los bailes y los cuchillos para la colección, y de las armas para la ruleta. npm run build:portraits, abrir la dirección que sale y esperar: guarda public/assets/ui/cosmetics.png. En /armas, public/assets/ui/armas.png.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), UI = path.join(root, 'public/assets/ui'), PORT = +process.env.PORT || 3010;
const MOUNTS = [['/shared/', 'shared'], ['/vendor/three/', 'node_modules/three/build'], ['/vendor/three-addons/', 'node_modules/three/examples/jsm'], ['/', 'public']], TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const PAGE = `<!doctype html><meta charset="utf-8"><title>Retratos</title><style>body{background:#222;color:#eee;font:16px sans-serif}canvas{image-rendering:pixelated}</style><p id="s">Haciendo fotos…</p><canvas id="o"></canvas>
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/addons/":"/vendor/three-addons/"}}</script><script type="module">
import * as THREE from 'three'; import { Avatar } from '/js/models.js'; import { glbs } from '/js/glbs.js'; import { U, dynamic } from '/js/psx.js'; import { SKINS, DANCES, KNIVES } from '/shared/loot.js';
const N = 64, COLS = 8, arms = await glbs(), all = [...SKINS, ...DANCES], sheet = document.querySelector('#o'); sheet.width = sheet.height = N * COLS; const g = sheet.getContext('2d');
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
const ARMS = PAGE.slice(0, PAGE.indexOf("import * as THREE")) + `import * as THREE from 'three'; import { Gun, loadWeapons } from '/js/models.js'; import { U } from '/js/psx.js'; import { WEAPONS } from '/shared/config.js';
const W = 128, H = 64, COLS = 8, ROWS = Math.ceil(WEAPONS.length / COLS), sheet = document.querySelector('#o'); sheet.width = W * COLS; sheet.height = H * ROWS; const g = sheet.getContext('2d'); await loadWeapons();
const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true }); r.setSize(W, H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; U.uRes.value.set(1024, 1024); U.uAffine.value = 0; U.uFogR.value.set(50, 90); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, W / H, .02, 60);
for (const [i, w] of WEAPONS.entries()) { // de lado, mirando a la derecha y llenando la casilla
  if (!i) continue; const a = new Gun(w.id), o = new THREE.Group(); a.o.visible = true; o.add(a.o); scene.add(o); a.mat.side = THREE.DoubleSide; const m = a.mat.uniforms; m.uAmb.value.set(.78, .78, .82); m.uDir.value.set(.55, .7, .35); m.uDirC.value.set(.75, .7, .62);
  o.updateMatrixWorld(true); let box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()); if (s.x > s.z * 1.4) o.rotation.y = Math.PI / 2; /* las anchas y cortas, de frente */ if (s.y > Math.max(s.x, s.z) * 1.15) o.rotation.x = -.9; else o.rotation.x = .16; const turn = { ballesta: [0, 0, -.95], shuriken: [0, 1.2, .5] }[w.id]; /* de canto no se reconocen */ if (turn) o.rotation.set(...turn); o.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(o); s = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3()), d = Math.max(s.y, s.z / 2) * 1.12 / 2 / Math.tan(cam.fov * Math.PI / 360) + s.x / 2; cam.position.set(c.x + d, c.y + d * .1, c.z); cam.lookAt(c); cam.updateMatrixWorld(); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); g.drawImage(r.domElement, i % COLS * W, Math.floor(i / COLS) * H); scene.remove(o);
}
const b = await new Promise(ok => sheet.toBlob(ok, 'image/png')); await fetch('/save/armas', { method: 'POST', body: b }); document.querySelector('#s').textContent = 'Listo: ' + (WEAPONS.length - 1) + ' armas, ' + Math.round(b.size / 1024) + ' KB.';
</script>`;
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]); if (url === '/' || url === '/armas') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(url === '/' ? PAGE : ARMS); return; }
  if (url.startsWith('/save') && req.method === 'POST') { const l = [], out = path.join(UI, url === '/save/armas' ? 'armas.png' : 'cosmetics.png'); req.on('data', d => l.push(d)).on('end', () => { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.concat(l)); console.log('Guardado', out); res.end(); }); return; }
  const [p, d] = MOUNTS.find(([p]) => url.startsWith(p)), dir = path.join(root, d), f = path.join(dir, url.slice(p.length)); if (!f.startsWith(dir + path.sep) || !fs.existsSync(f)) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Abre http://localhost:${PORT} y espera a que diga «Listo»`));
