// Convierte los GLB originales en modelos ligeros para el juego.
//  - Armas: se separan las piezas móviles (tambor, martillo, gatillo, cañones).
// Uso: npm run build:models. Los personajes los hace tools/build-bodies.py.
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

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function pack({ P, N, UV, I, weights }) { // pos f32x3, uv f32x2, normal i8x4, huesos u8x4, pesos u8x4, luego índices u16
  const n = P.length, buf = Buffer.alloc(8 + n * 32 + I.length * 2); buf.writeUInt32LE(n, 0); buf.writeUInt32LE(I.length, 4); let o = 8;
  P.forEach(p => p.forEach(v => { buf.writeFloatLE(v, o); o += 4; })); UV.forEach(p => p.forEach(v => { buf.writeFloatLE(v, o); o += 4; }));
  N.forEach(p => { p.forEach(v => buf.writeInt8(Math.round(clamp(v, -1, 1) * 127), o++)); o++; });
  const top = P.map((_, i) => { if (!weights) return [[0, 255]]; const l = [...weights[i]].map((w, k) => [k, w]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, x) => a + x[1], 0) || 1; const q = l.map(([k, w]) => [k, Math.round(w / s * 255)]); q[0][1] += 255 - q.reduce((a, x) => a + x[1], 0); return q; });
  top.forEach(l => { for (let k = 0; k < 4; k++) buf[o++] = l[k]?.[0] || 0; }); top.forEach(l => { for (let k = 0; k < 4; k++) buf[o++] = l[k]?.[1] || 0; });
  I.forEach(v => { buf.writeUInt16LE(v, o); o += 2; }); return buf;
}
const tri = a => { const r = []; for (let i = 0; i < a.length; i += 3) r.push([a[i], a[i + 1], a[i + 2]]); return r; };

// ---------- armas ----------
const v3 = { cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }, mul = (m, p, w = 1) => [0, 1, 2].map(k => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k] * w);
function weaponParts(glb) { const out = []; const walk = (i, M) => { const n = glb.j.nodes[i]; const chain = n.matrix ? [n.matrix, ...M] : M; if (n.mesh !== undefined) { const pr = glb.j.meshes[n.mesh].primitives[0], ap = (p, w) => chain.reduce((q, m) => mul(m, q, w), p); out.push({ name: n.name, P: tri(glb.acc(pr.attributes.POSITION)).map(p => ap(p, 1)), N: tri(glb.acc(pr.attributes.NORMAL)).map(p => { const q = ap(p, 0), l = Math.hypot(...q) || 1; return q.map(v => v / l); }), UV: duo(glb.acc(pr.attributes.TEXCOORD_0)), I: glb.acc(pr.indices), mat: pr.material }); } (n.children || []).forEach(c => walk(c, chain)); }; walk(glb.j.scenes[0].nodes[0], []); return out; }
const box = P => [0, 1, 2].map(k => [Math.min(...P.map(p => p[k])), Math.max(...P.map(p => p[k]))]);
const weapons = {}, saveW = async (id, glb, parts) => { weapons[id] = { parts: [] }; for (const p of parts) { const file = `${id}_${p.id}.bin`; fs.writeFileSync(path.join(OUT, file), pack(p)); weapons[id].parts.push({ id: p.id, file, box: box(p.P).map(r => r.map(v => +v.toFixed(4))) }); } await sharp(glb.image(0)).png({ palette: true }).toFile(path.join(OUT, `${id}.png`)); };
const rv = openGlb('psx_revolver.glb'), rp = weaponParts(rv), sg = openGlb('psx_double_barrel_shotgun.glb'), sp = weaponParts(sg);
if (process.argv.includes('--info')) for (const p of [...rp, ...sp]) console.log(p.name, JSON.stringify(box(p.P).map(r => r.map(v => +v.toFixed(3)))));
await saveW('revolver', rv, rp.map((p, i) => ({ ...p, id: ['frame', 'barrel', 'guard', 'trigger', 'hammer', 'cylinder'][i] })));
await saveW('shotgun', sg, sp.map(p => ({ ...p, id: 'body' })));
const f = path.join(OUT, 'models.json'); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), weapons }));
console.log(Object.keys(weapons));
