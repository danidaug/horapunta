// Armas modeladas aparte, en .glb con su textura (las genera tools/build-weapons.py y se pueden retocar en Blender).
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { tex } from './psx.js'; import { KNIVES } from '/shared/loot.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GLOW = { bengala: [1.3, .3, .15], lapa: [1.5, .2, .1], molotov: [1.6, .8, .25], luz: [2.2, 1.3, .9], botella: [1.8, .9, .3], bomba: [1.5, .2, .1], canon: [1.5, 1.5, 1.5], taser: [.35, .8, 1.1], llamas: [1.5, .75, .2], mina: [1.2, .2, .1] };
const FILES = ['deagle', 'caza', 'sierra', 'arpon', 'bengala', 'lapa', 'molotov', 'shuriken', 'gancho', 'smg', 'trabuco', 'minigun', 'canon', 'rocket', 'katana', 'taser', 'mina', 'fusil', 'franco', 'granada', 'bate', 'llamas', 'ballesta', ...KNIVES.map(k => k.model)], FLY = { rocket: 'shell', ballesta: 'virote', sierra: 'disco', arpon: 'harpon', bengala: 'luz' }; // lo que sale volando va en el mismo archivo, en las piezas «vuelo»
function make(id, l, t, ud = {}, turn = null) { // l: [pieza, malla]
  const box = new THREE.Box3(), parts = l.map(([k, m]) => { const at = V(), s = V(), q = new THREE.Quaternion(); m.updateWorldMatrix(true, false); m.matrixWorld.decompose(at, q, s); const g = m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().compose(V(), q, s)); if (turn) { g.applyMatrix4(turn); at.applyMatrix4(turn); } g.computeBoundingBox(); if (!k.startsWith('cuerda')) box.union(g.boundingBox.clone().translate(at)); return { id: k, g, at, c: at.lengthSq() ? V() : g.boundingBox.getCenter(V()) /* sobre qué gira */, m: g.boundingBox.getCenter(V()).add(at), glow: k === 'glow' ? GLOW[id] : undefined }; });
  return { tex: t, parts, muzzle: V(...(ud.muzzle || [0, 0, 0])), fore: V(...(ud.fore || [0, 0, 0])), mid: box.getCenter(V()), nock: ud.nock && V(...ud.nock), rest: ud.rest && V(...ud.rest), ring: ud.ring && V(...ud.ring), found: true };
}
const R = (x, z = 0) => new THREE.Matrix4().makeRotationX(x).multiply(new THREE.Matrix4().makeRotationZ(z)), PINCH = R(-1, .35).premultiply(new THREE.Matrix4().makeTranslation(-.004, -.012, -.062)); // el shuriken va entre los dedos y, al volar, tumbado con una punta por delante
export async function glbs() {
  const load = new GLTFLoader(), out = {}; await Promise.all(FILES.map(async id => {
    const { scene } = await load.loadAsync('/assets/models/' + id + '.glb'); let ud = {}, t = null; const own = [], fly = []; scene.traverse(o => { if (o.userData.muzzle) ud = o.userData; if (!o.isMesh) return; t ??= tex(o.material.map); const k = o.name.replace(/[._]\d+$/, ''); if (k.startsWith('vuelo')) fly.push([k === 'vuelo' ? 'body' : 'glow', o]); else own.push([k, o]); });
    out[id] = make(id, own, t, ud, id === 'shuriken' ? PINCH : null); if (FLY[id]) out[FLY[id]] = make(FLY[id], fly, t);
    if (id === 'lapa') out.bomba = make('bomba', own, t); if (id === 'molotov') out.botella = make('botella', own, t); if (id === 'shuriken') out.estrella = make('estrella', own, t, {}, R(Math.PI / 2, Math.PI / 4));
  })); return out;
}
