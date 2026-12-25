// Convierte los GLB originales en modelos ligeros para el juego.
//  - Personajes: vienen sin esqueleto. Aquí se detectan brazos, piernas, torso y cabeza y se les calcula
//    un rig de 18 huesos con pesos, para poder animarlos en el navegador.
//  - Armas: se separan las piezas móviles (tambor, martillo, gatillo, cañones).
// Uso: npm run build:models
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'public/assets/models'); fs.mkdirSync(OUT, { recursive: true });

function openGlb(file) {
  const b = fs.readFileSync(path.join(root, 'source-models', file)), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l).toString()), o = 20 + l + 8;
  const acc = i => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], sz = a.componentType === 5123 ? 2 : 4, st = v.byteStride || n * sz, s = o + (v.byteOffset || 0) + (a.byteOffset || 0), r = [];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) { const at = s + i * st + k * sz; r.push(a.componentType === 5126 ? b.readFloatLE(at) : sz === 2 ? b.readUInt16LE(at) : b.readUInt32LE(at)); }
    return r;
  };
  const image = mat => { const t = j.materials[mat].pbrMetallicRoughness.baseColorTexture; if (!t) return null; const v = j.bufferViews[j.images[j.textures[t.index].source].bufferView], s = o + (v.byteOffset || 0); return b.subarray(s, s + v.byteLength); };
  return { j, acc, image };
}

// Rellena el negro que hay entre las islas UV para que no aparezcan costuras oscuras al reducir la textura.
async function texture(png, size, colours, file) {
  if (fs.existsSync(path.join(OUT, file)) && !process.argv.includes('--force')) return; // ya convertida
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const { width: w, height: h } = info;
  let cur = Buffer.from(data), solid = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) solid[i] = cur[i * 3] + cur[i * 3 + 1] + cur[i * 3 + 2] > 6 ? 1 : 0;
  for (let pass = 0; pass < 8; pass++) {
    const nx = Buffer.from(cur), ns = Uint8Array.from(solid);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (solid[i]) continue; let r = 0, g = 0, bl = 0, n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (solid[k]) { r += cur[k * 3]; g += cur[k * 3 + 1]; bl += cur[k * 3 + 2]; n++; } }
      if (n) { nx[i * 3] = r / n; nx[i * 3 + 1] = g / n; nx[i * 3 + 2] = bl / n; ns[i] = 1; } }
    cur = nx; solid = ns;
  }
  await sharp(cur, { raw: { width: w, height: h, channels: 3 } }).resize(size, size, { kernel: 'lanczos3' }).png({ palette: true, colours, dither: .6, compressionLevel: 9 }).toFile(path.join(OUT, file));
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const BONES = ['hips', 'spine', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'fingL', 'fingR'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

function rig(P, idx, apron) { // apron: lleva delantal largo, no confundirlo con las manos
  // P: [[x,y,z]...] ya en metros, mirando a -Z, pies en y=0
  const n = P.length, H = Math.max(...P.map(p => p[1]));
  const key = new Map(), weld = P.map(p => { const k = p.map(v => Math.round(v * 1200)).join(); if (!key.has(k)) key.set(k, key.size); return key.get(k); });
  const N = key.size, W = Array(N); weld.forEach((w, i) => W[w] = P[i]);
  const adj = Array.from({ length: N }, () => new Map()), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const link = (a, b) => { if (a === b) return; const d = dist(W[a], W[b]); adj[a].set(b, d); adj[b].set(a, d); };
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [weld[idx[t]], weld[idx[t + 1]], weld[idx[t + 2]]]; link(a, b); link(b, c); link(c, a); }
  const comp = Array(N).fill(-1); let nc = 0; // une las piezas sueltas (pelo, pendientes) a la malla principal
  for (let s = 0; s < N; s++) { if (comp[s] >= 0) continue; const q = [s]; comp[s] = nc; while (q.length) { const a = q.pop(); for (const b of adj[a].keys()) if (comp[b] < 0) { comp[b] = nc; q.push(b); } } nc++; }
  const size = Array(nc).fill(0); comp.forEach(c => size[c]++); const main = size.indexOf(Math.max(...size));
  for (let c = 0; c < nc; c++) if (c !== main) { let best = [1e9]; for (let a = 0; a < N; a++) if (comp[a] === c) for (let b = 0; b < N; b++) if (comp[b] === main) { const d = dist(W[a], W[b]); if (d < best[0]) best = [d, a, b]; } link(best[1], best[2]); }
  const geo = src => { const D = Array(N).fill(1e9), done = Array(N).fill(false); D[src] = 0; for (;;) { let u = -1; for (let i = 0; i < N; i++) if (!done[i] && D[i] < 1e9 && (u < 0 || D[i] < D[u])) u = i; if (u < 0) break; done[u] = true; for (const [v, d] of adj[u]) if (D[u] + d < D[v]) D[v] = D[u] + d; } return D; };
  const mean = f => { const s = [0, 0, 0]; let c = 0; W.forEach((p, i) => { if (f(p, i)) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; c++; } }); return c ? s.map(v => v / c) : null; };
  const slice = (y, r, f = () => true) => mean((p, i) => Math.abs(p[1] - y * H) < r * H && f(p, i));
  const J = Array(18), arms = {};
  for (const [s, side] of [[-1, 'L'], [1, 'R']]) { // el personaje mira a -Z, su izquierda es -X
    const mx = Math.max(...W.map(p => p[0] * s)); let tip = -1;
    W.forEach((p, i) => { if (p[0] * s > mx * (apron ? .8 : .62) && p[1] > .25 * H && p[1] < .62 * H && (tip < 0 || p[1] < W[tip][1])) tip = i; });
    const D = geo(tip), outer = Math.max(...W.map(p => p[1] > .765 * H && p[1] < .815 * H ? p[0] * s : 0));
    const S = [s * (outer - .034 * H), .8 * H, 0], cz = slice(.8, .03, p => p[0] * s > outer - .07 * H); S[2] = cz ? cz[2] : 0;
    const len = dist(S, W[tip]) * 1.02, ring = (a, r) => mean((p, i) => Math.abs(D[i] - a) < r && p[0] * s > S[0] * s * .55);
    const E = ring(len * .575, .03 * H) || [0, 1, 2].map(k => S[k] * .575 + W[tip][k] * .425), Wr = ring(len * .24, .02 * H) || [0, 1, 2].map(k => S[k] * .24 + W[tip][k] * .76);
    J[B['uarm' + side]] = S; J[B['farm' + side]] = E; J[B['hand' + side]] = Wr; J[B['fing' + side]] = [0, 1, 2].map(k => Wr[k] * .48 + W[tip][k] * .52); arms[side] = { D, S, len, s, tip: W[tip] };
    const leg = (y, r) => slice(y, r, (p, i) => p[0] * s > .005 && D[i] > len * .9) || [s * .05 * H, y * H, 0];
    const hip = leg(.47, .03); J[B['thigh' + side]] = [s * Math.max(.045 * H, Math.min(apron ? .05 * H : 9, Math.abs(hip[0]) * .92)), .5 * H, hip[2]]; J[B['shin' + side]] = leg(.275, .03); J[B['foot' + side]] = [leg(.05, .02)[0], .045 * H, leg(.09, .03)[2]];
  }
  const notArm = (p, i) => arms.L.D[i] > arms.L.len && arms.R.D[i] > arms.R.len;
  const c = y => { const m = slice(y, .03, notArm) || slice(y, .05) || [0, 0, 0]; return [0, y * H, m[2]]; };
  J[B.hips] = c(.52); J[B.spine] = c(.59); J[B.chest] = c(.69); J[B.head] = c(.86);
  const weights = W.map((p, i) => {
    const w = new Float32Array(18), y = p[1] / H; let rest = 1;
    for (const side of ['L', 'R']) {
      const a = arms[side], d = a.D[i], x = p[0] * a.s; if (x < 0) continue;
      let k = 1 - smooth(a.len * .9, a.len * 1.12, d);
      if (d > a.len * .7) k *= smooth(a.S[0] * a.s - .05 * H, a.S[0] * a.s - .008 * H, x + Math.max(0, y - .8) * .25 * H);
      if (k <= 0) continue; const hand = 1 - smooth(a.len * .19, a.len * .27, d), fore = 1 - smooth(a.len * .5, a.len * .65, d);
      const fing = 1 - smooth(a.len * .085, a.len * .125, d); w[B['hand' + side]] = k * hand * (1 - fing); w[B['fing' + side]] = k * hand * fing; w[B['farm' + side]] = k * fore * (1 - hand); w[B['uarm' + side]] = k * (1 - fore) * (1 - hand); rest -= k;
    }
    rest = Math.max(0, rest); const legs = 1 - smooth(.455, .535, y), R = smooth(-.012 * H, .012 * H, p[0]);
    const foot = 1 - smooth(.035, .06, y), shin = 1 - smooth(.25, .305, y);
    for (const [side, k] of [['L', 1 - R], ['R', R]]) { const q = rest * legs * k; w[B['foot' + side]] += q * foot; w[B['shin' + side]] += q * shin * (1 - foot); w[B['thigh' + side]] += q * (1 - shin) * (1 - foot); }
    const t = rest * (1 - legs), sp = smooth(.55, .62, y), ch = smooth(.65, .73, y), hd = smooth(.845, .885, y);
    w[B.head] += t * hd; w[B.chest] += t * ch * (1 - hd); w[B.spine] += t * sp * (1 - ch); w[B.hips] += t * (1 - sp);
    return w;
  });
  return { H, J: J.map(v => v.map(x => +x.toFixed(4))), tips: [arms.L.tip, arms.R.tip].map(v => v.map(x => +x.toFixed(4))), weights: weld.map(w => weights[w]) };
}

function pack({ P, N, UV, I, weights }) { // pos f32x3, uv f32x2, normal i8x4, huesos u8x4, pesos u8x4, luego índices u16
  const n = P.length, buf = Buffer.alloc(8 + n * 32 + I.length * 2); buf.writeUInt32LE(n, 0); buf.writeUInt32LE(I.length, 4); let o = 8;
  P.forEach(p => p.forEach(v => { buf.writeFloatLE(v, o); o += 4; })); UV.forEach(p => p.forEach(v => { buf.writeFloatLE(v, o); o += 4; }));
  N.forEach(p => { p.forEach(v => buf.writeInt8(Math.round(clamp(v, -1, 1) * 127), o++)); o++; });
  const top = P.map((_, i) => { if (!weights) return [[0, 255]]; const l = [...weights[i]].map((w, k) => [k, w]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, x) => a + x[1], 0) || 1; const q = l.map(([k, w]) => [k, Math.round(w / s * 255)]); q[0][1] += 255 - q.reduce((a, x) => a + x[1], 0); return q; });
  top.forEach(l => { for (let k = 0; k < 4; k++) buf[o++] = l[k]?.[0] || 0; }); top.forEach(l => { for (let k = 0; k < 4; k++) buf[o++] = l[k]?.[1] || 0; });
  I.forEach(v => { buf.writeUInt16LE(v, o); o += 2; }); return buf;
}
const tri = a => { const r = []; for (let i = 0; i < a.length; i += 3) r.push([a[i], a[i + 1], a[i + 2]]); return r; }, duo = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };

// ---------- personajes ----------
// Nombre de cada personaje, por su número: el orden en que vienen en el modelo
const NAMES = [
  'Domingo', 'Grillo', 'Bohemio', 'Motero', 'Becario', 'Tomate', 'Cuñado', 'Menta', 'Galleta', 'Marengo', 'Siesta',
  'Resaca', 'Ciclón', 'Padrino', 'Brillantina', 'Cuervo', 'Sirena', 'Porras', 'Lince', 'Esposas', 'Multas', 'Coyote',
  'Cobra', 'Cactus', 'Sombra', 'Ariete', 'Manguera', 'Chispas', 'Bisturí', 'Cobalto', 'Matasanos', 'Trueno', 'Cuarentena',
  'Limón', 'Canario', 'Toxina', 'Don Julio', 'Abuela Pili', 'Mostaza', 'Doña Perla', 'Coronel', 'Tía Nieves', 'Párroco', 'Doña Paca',
  'Trinchera', 'Carmín', 'Grunge', 'Bruma', 'Ceniza', 'Tormenta', 'Telaraña', 'Medianoche', 'Pantera', 'Gótica', 'Humo',
  'Canela', 'Chicle', 'Rockera', 'Azabache', 'Saco', 'Sin Rostro', 'Calavera', 'Quemado', 'Desollado', 'Cerdo', 'Cara Dorada',
  'Payaso', 'Sonrisas', 'Barro', 'Enano', 'La Llorona', 'Hambre', 'Sonámbulo', 'Ascua', 'Llamarada', 'Vendas', 'Jeringa',
];
const chars = openGlb('characters_psx.glb'), list = [];
for (const node of chars.j.nodes) {
  if (node.mesh === undefined) continue; const mesh = chars.j.meshes[node.mesh], pr = mesh.primitives[0], name = chars.j.materials[pr.material].name, img = chars.image(pr.material);
  if (!img) { console.log('sin textura, se omite:', name); continue; }
  const conv = ([x, y, z]) => [-y, z, -x], raw = tri(chars.acc(pr.attributes.POSITION)).map(conv), lo = Math.min(...raw.map(p => p[1])), hi = Math.max(...raw.map(p => p[1])), k = Math.min(.386, 1.98 / (hi - lo));
  const P = raw.map(([x, y, z]) => [x * k, (y - lo) * k, z * k]), N = tri(chars.acc(pr.attributes.NORMAL)).map(conv), I = chars.acc(pr.indices), r = rig(P, I, /Killer(_01|_05|_06)?$/.test(name));
  const f = /Female/.test(name) || name === 'Character_Monster_03';
  const cat = /Killer/.test(name) ? 'asesinos' : /Monster/.test(name) ? 'monstruos' : /Police/.test(name) ? 'policia' : /Fire|Doctor|HM/.test(name) ? 'servicios' : 'viajeros';
  const id = list.length, file = String(id).padStart(2, '0');
  fs.writeFileSync(path.join(OUT, `c${file}.bin`), pack({ P, N, UV: duo(chars.acc(pr.attributes.TEXCOORD_0)), I, weights: r.weights })); await texture(img, 256, 128, `c${file}.png`);
  list.push({ id, name: NAMES[id] || name, cat, voice: cat === 'monstruos' ? 'x' : f ? 'f' : 'm', height: +r.H.toFixed(3), joints: r.J, tips: r.tips });
}

// ---------- armas ----------
const v3 = { cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }, mul = (m, p, w = 1) => [0, 1, 2].map(k => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k] * w);
function weaponParts(glb) { const out = []; const walk = (i, M) => { const n = glb.j.nodes[i]; const chain = n.matrix ? [n.matrix, ...M] : M; if (n.mesh !== undefined) { const pr = glb.j.meshes[n.mesh].primitives[0], ap = (p, w) => chain.reduce((q, m) => mul(m, q, w), p); out.push({ name: n.name, P: tri(glb.acc(pr.attributes.POSITION)).map(p => ap(p, 1)), N: tri(glb.acc(pr.attributes.NORMAL)).map(p => { const q = ap(p, 0), l = Math.hypot(...q) || 1; return q.map(v => v / l); }), UV: duo(glb.acc(pr.attributes.TEXCOORD_0)), I: glb.acc(pr.indices), mat: pr.material }); } (n.children || []).forEach(c => walk(c, chain)); }; walk(glb.j.scenes[0].nodes[0], []); return out; }
const box = P => [0, 1, 2].map(k => [Math.min(...P.map(p => p[k])), Math.max(...P.map(p => p[k]))]);
const weapons = {}, saveW = async (id, glb, parts) => { weapons[id] = { parts: [] }; for (const p of parts) { const file = `${id}_${p.id}.bin`; fs.writeFileSync(path.join(OUT, file), pack(p)); weapons[id].parts.push({ id: p.id, file, box: box(p.P).map(r => r.map(v => +v.toFixed(4))) }); } await sharp(glb.image(0)).png({ palette: true }).toFile(path.join(OUT, `${id}.png`)); };
const rv = openGlb('psx_revolver.glb'), rp = weaponParts(rv), sg = openGlb('psx_double_barrel_shotgun.glb'), sp = weaponParts(sg);
if (process.argv.includes('--info')) for (const p of [...rp, ...sp]) console.log(p.name, JSON.stringify(box(p.P).map(r => r.map(v => +v.toFixed(3)))));
await saveW('revolver', rv, rp.map((p, i) => ({ ...p, id: ['frame', 'barrel', 'guard', 'trigger', 'hammer', 'cylinder'][i] })));
await saveW('shotgun', sg, sp.map(p => ({ ...p, id: 'body' })));
fs.writeFileSync(path.join(OUT, 'models.json'), JSON.stringify({ bones: BONES, characters: list, weapons }));
fs.writeFileSync(path.join(root, 'shared/characters.js'), `// Generado por tools/build-models.mjs\nexport const CHARACTERS = ${JSON.stringify(list.map(({ id, name, cat, voice, height }) => ({ id, name, cat, voice, height })))};\n`);
console.log(list.length, 'personajes', Object.keys(weapons));
