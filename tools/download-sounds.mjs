// Descarga las tomas de ElevenLabs a source-sounds/ a partir de las respuestas JSON guardadas.
// Uso: node tools/download-sounds.mjs respuesta1.json respuesta2.json ...
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'source-sounds');
const NAMES = [
  ['Single heavy magnum', 'revolver'], ['Single 12 gauge', 'shotgun'], ['Empty gun', 'dry'], ['Revolver reload', 'revolver_reload'],
  ['Double barrel shotgun reload', 'shotgun_reload'], ['Fast fist', 'swing'], ['Bare knuckle', 'punch'], ['One single boot', 'step'],
  ['Bullet hitting a concrete', 'impact'], ['Bullet hitting flesh', 'flesh'], ['Man grunting', 'hurt_m'], ['Woman grunting', 'hurt_f'],
  ['Man death', 'death_m'], ['Woman death', 'death_f'], ['Monster creature', 'death_x'], ['Subway train passing', 'train_loop'],
  ['Old subway train', 'train_horn'], ['Abandoned underground', 'ambience'], ['Failing fluorescent', 'buzz'], ['Grabbing a box', 'ammo'],
  ['Health item', 'health'], ['Train station public', 'chime'], ['Body falling', 'bodyfall'], ['Boxing ring', 'bell'], ['Body struck', 'train_hit'],
  ['[neutral station announcer] Atención. Próximo', 'pa_train'], ['[neutral station announcer] Atención, señores', 'pa_minute'],
  ['[neutral station announcer] Fin', 'pa_end'], ['[neutral station announcer] Bienvenidos', 'pa_start'],
  ['Dynamite explosion', 'explosion'], ['Burning dynamite fuse', 'fuse'], ['Power-up pickup', 'power'], ['Cheap 90s eurodance', 'dance'], ['Heavy boot kick', 'kick'],
  ['[neutral station announcer] Primera', 'pa_first'], ['[neutral station announcer] Doble', 'pa_double'], ['[neutral station announcer] ¡Triple', 'pa_triple'], ['[neutral station announcer] ¡Imparable', 'pa_streak'],
  ['[neutral station announcer] Atención. Objeto', 'pa_power'], ['[neutral station announcer] Ronda especial. Gravedad', 'pa_luna'], ['[neutral station announcer] Ronda especial. Cabezones', 'pa_cabezones'],
  ['[neutral station announcer] Ronda especial. A puño', 'pa_punos'], ['[neutral station announcer] Ronda especial. Lluvia', 'pa_dinamita'], ['[neutral station announcer] Ronda especial. Hora', 'pa_punta'], ['[neutral station announcer] Ronda especial. Un solo', 'pa_tiro'],
  ['[neutral station announcer] Bienvenidos a la oficina', 'pa_oficina'], ['[neutral station announcer] Comienza la vot', 'pa_vote'], ['[neutral station announcer] Atención. Han saltado', 'pa_dark'], ['[neutral station announcer] Fin de la jornada', 'pa_end_of'], ['[neutral station announcer] Atención. Queda un minuto', 'pa_minute_of'],
  ['[neutral station announcer] Ronda especial. Cortes', 'pa_cortes'], ['[neutral station announcer] Atención. Objeto especial en la oficina', 'pa_power_of'], ['Power outage', 'dark_off'], ['Electricity comes back', 'dark_on'], ['Empty office at night', 'office'],
  ['Single submachine gun', 'smg'], ['Blunderbuss blast', 'trabuco'], ['Minigun firing', 'minigun'], ['Rotary gun barrels', 'spin'], ['Railgun charging', 'charge'], ['Railgun shot', 'canon'], ['Rocket launcher firing', 'rocket'], ['Rocket motor', 'rocket_fly'],
  ['Katana swing', 'katana'], ['Sword blade cutting', 'slice'], ['Taser gun shot', 'taser'], ['Land mine being', 'mina'], ['Picking up a heavy weapon', 'pickup'], ['Metal gun thrown', 'clatter'], ['[neutral station announcer] Ronda especial. Desarmados', 'pa_suelo'],
  ['Cold wind over', 'wind'], ['Distant civil defense', 'siren'], ['[neutral station announcer] Bienvenidos al barrio', 'pa_barrio'], ['[neutral station announcer] Atención, vecinos', 'pa_niebla'], ['[neutral station announcer] Vecinos, queda', 'pa_minute_ba'], ['[neutral station announcer] Fin de la ronda en el barrio', 'pa_end_ba'], ['[neutral station announcer] Vecinos, hay', 'pa_power_ba'], ['[neutral station announcer] Ronda especial. Niebla', 'pa_cerrada'],
  ['Single Desert Eagle', 'deagle'], ['Single assault rifle', 'fusil'], ['Single sniper rifle', 'franco'], ['Single old hunting', 'caza'], ['Single grenade launcher', 'granada'], ['Single crossbow', 'ballesta'], ['Pneumatic saw', 'sierra'], ['Harpoon gun', 'arpon'], ['Flare gun', 'bengala'], ['Grappling hook launcher', 'gancho'], ['Throwing a ninja', 'shuriken'], ['Throwing a lit', 'molotov'], ['Throwing a heavy', 'lapa'], ['Wooden baseball bat swung', 'bate'], ['Fast airy swoosh', 'bate'], ['Wooden baseball bat hitting', 'batazo'], ['Loud baseball bat', 'batazo'], ['Flamethrower firing', 'llamas'], ['Circular saw blade ricocheting', 'rebote'], ['Spinning circular saw', 'disco'], ['Small metal blade', 'clavar'], ['Heavy steel grappling', 'enganche'], ['Molotov cocktail', 'romper'], ['Sticky bomb', 'pegar'], ['Gasoline fire', 'fuego'],
  ['Submachine gun reload', 'smg_reload'], ['Blunderbuss reload', 'trabuco_reload'], ['Minigun ammo belt', 'minigun_reload'], ['Sci-fi railgun reload', 'canon_reload'], ['Rocket launcher reload', 'rocket_reload'], ['Taser cartridge', 'taser_reload'], ['Taking a metal land mine', 'mina_reload'], ['AK-47 rifle reload', 'fusil_reload'], ['Bolt action sniper', 'franco_reload'], ['Revolving grenade', 'granada_reload'], ['Flamethrower tank', 'llamas_reload'], ['Crossbow reload', 'ballesta_reload'], ['Desert Eagle pistol reload', 'deagle_reload'], ['Old hunting rifle reload', 'caza_reload'], ['Saw blade launcher', 'sierra_reload'], ['Speargun reload', 'arpon_reload'], ['Flare pistol reload', 'bengala_reload'], ['Arming a timer', 'lapa_reload'], ['Lighting a rag', 'molotov_reload'], ['Drawing throwing stars', 'shuriken_reload'], ['Heavy steel pipe slid', 'rocket_reload'], ['Metal latch opened', 'granada_reload'], ['Small metal hinge', 'bengala_reload'], ['Thin steel blades', 'shuriken_reload'], ['Heavy metal disc', 'mina_reload'],
  ['Single sci-fi portal device', 'portales'], ['Quick teleport whoosh', 'cruce'], ['Continuous humming energy portal', 'portal'], ['Pulling a grenade pin', 'cegadora'], ['Stun grenade flashbang', 'destello'], ['Small metal canister', 'bote'], ['Retro 1950s ray gun', 'rayos'], ['Retro sci-fi ray gun recharge', 'rayos_reload'], ['Wizard staff casting', 'baston'], ['Cartoon magic transformation', 'poof'], ['One hen clucking', 'gallina'], ['Panicked chicken squawk', 'graznido'], ['Magic staff recharging', 'baston_reload'],
  ['Rocket jetpack thrusters', 'jetpack'], ['Gasoline squirting', 'gasolina'], ['Spilled gasoline igniting', 'prende'],
  ['Single 9mm pistol', 'beretta'], ['Two 9mm pistols reload', 'beretta_reload'], ['Steel bear trap', 'cepo'], ['Setting a rusty bear trap', 'cepo_pon'],
  ['Tiny goblin screaming', 'gob_grito'], ['Small mischievous goblin', 'gob_risa'], ['Two little goblins', 'gob_pelea'], ['Small creature biting', 'gob_muerde'], ['Tiny goblin dying', 'gob_ay'], ['Grabbing a small creature', 'cubo'], ['Stuffing little goblins', 'cubo_reload'],
];
fs.mkdirSync(OUT, { recursive: true });
const seen = new Set(), counts = {}, jobs = [];
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const g of j.generations) {
    if (seen.has(g.id)) continue; seen.add(g.id);
    if (g.status !== 'completed') { console.log('PENDIENTE', g.prompt, g.status); continue; }
    const n = NAMES.filter(([p]) => g.prompt.startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0]; // el comienzo más largo manda
    if (!n) { console.log('SIN NOMBRE', g.prompt); continue; }
    counts[n[1]] = (counts[n[1]] || 0) + 1;
    jobs.push([path.join(OUT, `${n[1]}_${counts[n[1]]}.mp3`), g.content_url]);
  }
}
await Promise.all(jobs.map(async ([p, u]) => { const r = await fetch(u); if (!r.ok) return console.log('ERROR', r.status, p); fs.writeFileSync(p, Buffer.from(await r.arrayBuffer())); }));
console.log(counts, fs.readdirSync(OUT).length);
