// Reglas del juego, compartidas por el servidor y el navegador.
export const TICK = 30;            // simulaciones por segundo
export const SNAP_EVERY = 1.5;     // un snapshot cada 1,5 ticks (20 por segundo)
export const ROUND_TIME = 300;     // 5 minutos por ronda
export const END_TIME = 14;        // segundos de clasificación entre rondas cuando no hay votación
export const RESULT_TIME = 9;      // segundos de clasificación antes de abrir la votación
export const VOTE_TIME = 25;       // segundos para votar la siguiente partida
export const VOTED_TIME = 3;       // lo que se espera cuando ya ha votado todo el mundo
export const TIMES = [180, 300, 600]; // duraciones que se pueden votar
export const RESPAWN_TIME = 3;
export const SPAWN_SHIELD = 2.5;   // segundos de protección al reaparecer
export const MAX_PLAYERS = 16;
export const MAX_HP = 100;
export const INTERP_MS = 100;      // retardo con el que se dibuja a los demás

export const MOVE = { walk: 4.7, run: 7.2, trot: 6.7, crouch: 2.4, back: .82, accel: 58, dash: 125, airAccel: 14, friction: 11, jump: 5.3, gravity: 15.5, hw: .32, h: 1.72, eye: 1.58, step: .38, low: 1.1, lowEye: 1, slideEye: .78, coyote: .1 }; // trot: lo que corren los bots · accel es la de los bots y dash la de las personas: con el rozamiento, la velocidad no pasa de accel / friction · low: alto del cuerpo agachado; coyote: margen para saltar tras dejar un borde
// Deslizarse: agacharse corriendo a más de min. boost: empujón inicial; top: tope que dan las piernas (sin explosiones ni retrocesos).
export const SLIDE = { min: 5.4, boost: 2.8, top: 10.6, drag: 4.4, stop: 3.2, time: 1.1, cd: .9, turn: 7 };
// Correr por las paredes (time segundos, una vez por pared hasta pisar el suelo) y saltar desde ellas (out: hacia fuera; up: hacia arriba).
export const WALL = { min: 4.8, stop: 3, speed: 8.4, accel: 9, time: 1.35, gravity: .2, lift: 1.1, rise: 3, reach: .12, clear: .3, gap: .16, grace: .14, buffer: .13, out: 5.4, up: 5.4, kicks: 3 };
// Posturas que viajan por la red, y lo que mide alguien agachado respecto a de pie.
export const POSE = { low: 4096, slide: 8192, left: 16384, right: 32768 }, BURN = 65536, LOWK = .64;
export const tall = (H, flags) => flags & POSE.low ? H * LOWK : H, eyeOf = flags => flags & POSE.low ? MOVE.lowEye : MOVE.eye;

// Las armas con found no se tienen de salida: se cogen del suelo, no se recargan y, vacías, se tiran a la cabeza de alguien.
// near, far y farK: el daño baja con la distancia. kick: empujón que recibe quien dispara. dash: impulso hacia delante.
// shell: lo que dispara vuela (speed, up, g) en vez de llegar al instante. push: manda a volar. burn: deja ardiendo. scope: solo acierta con la mira. quiet: no se oye. odds: papeletas en el sorteo del suelo (3 si no se dice).
export const WEAPONS = [
  { id: 'fists', name: 'Puños', dmg: 34, head: 1.35, cd: .44, range: 1.95, pellets: 1, spread: 0, knock: 5 },
  { id: 'revolver', name: 'Revólver', dmg: 38, head: 2.4, cd: .42, range: 120, pellets: 1, spread: .004, move: .022, mag: 6, reserve: 24, max: 48, reload: 1.9, knock: 1.6 },
  { id: 'shotgun', name: 'Escopeta', dmg: 13, head: 1.4, cd: .36, range: 45, pellets: 9, spread: .062, move: .075, near: 7, far: 22, farK: .3, mag: 2, reserve: 10, max: 24, reload: 2.2, knock: 1.15 },
  { id: 'smg', name: 'Subfusil', con: 'con el subfusil', found: true, auto: true, dual: true, dmg: 12, head: 1.5, cd: .08, range: 60, pellets: 1, spread: .017, move: .04, near: 9, far: 28, farK: .45, mag: 32, knock: .5 },
  { id: 'trabuco', name: 'Trabuco', con: 'con el trabuco', found: true, dmg: 9, head: 1.2, cd: .8, range: 20, pellets: 22, spread: .14, move: .15, near: 3.5, far: 10, farK: .12, mag: 3, knock: .75, kick: 8.5 },
  { id: 'minigun', name: 'Ametralladora', con: 'con la ametralladora', found: true, auto: true, dmg: 11, head: 1.5, cd: .055, range: 80, pellets: 1, spread: .026, move: .05, near: 15, far: 45, farK: .5, mag: 140, knock: .45, spin: .7, slow: .6, loop: 'minigun', odds: 1 },
  { id: 'canon', name: 'Atraviesamuros', con: 'con el atraviesamuros', found: true, dmg: 150, head: 1, cd: 1.1, range: 70, pellets: 1, spread: 0, mag: 4, knock: 9, charge: .85, pierce: true, kick: 9.5, odds: 1 },
  { id: 'rocket', name: 'Lanzacohetes', con: 'con el lanzacohetes', found: true, dmg: 0, cd: .9, range: 80, pellets: 1, spread: 0, mag: 4, shell: 'rocket', speed: 25, up: 0, g: 0, odds: 1 },
  { id: 'katana', name: 'Catana', con: 'con la catana', found: true, blade: true, dmg: 55, head: 1.4, cd: .5, range: 2.7, pellets: 1, spread: 0, knock: 3.5, dash: 6, run: 1.13, jump: 1.12, lunge: { dmg: 120, cd: 1.3, dash: 14, time: .34, reach: 1.75 } },
  { id: 'taser', name: 'Táser', con: 'con el táser', found: true, dmg: 10, head: 1, cd: 1.1, range: 8.5, pellets: 1, spread: .004, mag: 3, knock: 0, stun: 1.6 },
  { id: 'mina', name: 'Minas', con: 'con una mina', found: true, dmg: 0, cd: .6, range: 2.8, pellets: 1, spread: 0, mag: 3 },
  { id: 'fusil', name: 'Fusil de asalto', con: 'con el fusil de asalto', found: true, auto: true, dmg: 20, head: 1.9, cd: .11, range: 100, pellets: 1, spread: .007, move: .034, near: 22, far: 65, farK: .7, mag: 30, knock: .7 },
  { id: 'franco', name: 'Francotirador', con: 'con el francotirador', found: true, scope: true, dmg: 90, head: 2, cd: 1.3, range: 160, pellets: 1, spread: .0004, move: .06, mag: 5, knock: 3, odds: 2 },
  { id: 'granada', name: 'Lanzagranadas', con: 'con el lanzagranadas', found: true, dmg: 0, cd: .65, range: 60, pellets: 1, spread: 0, mag: 6, shell: 'gra', speed: 21, up: 2.2, g: 15.5, odds: 2 },
  { id: 'bate', name: 'Bate', con: 'con el bate', found: true, blade: true, dmg: 45, head: 1.4, cd: .7, range: 2.5, pellets: 1, spread: 0, push: [13, 5], run: 1.08 },
  { id: 'llamas', name: 'Lanzallamas', con: 'con el lanzallamas', found: true, auto: true, dmg: 3, head: 1, cd: .075, range: 7.5, pellets: 3, spread: .09, near: 4, far: 7.5, farK: .5, mag: 110, knock: .05, slow: .9, loop: 'rocket_fly', burn: { dmg: 5, every: .5, time: 2.6 }, odds: 2 },
  { id: 'ballesta', name: 'Ballesta', con: 'con la ballesta', found: true, quiet: true, dmg: 85, head: 1.8, cd: .95, range: 90, pellets: 1, spread: 0, mag: 5, knock: 4, shell: 'virote', speed: 58, up: 0, g: 5 },
];

export const W = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i])); // número de cada arma por su nombre
export const DUAL = { cd: .56, spread: 1.4 }; // un subfusil en cada mano
export const BUILD = 9;             // versión del protocolo: si no coincide, el navegador recarga la página

// Patada: poco daño y mucho empujón. Dinamita y bidones: daño según la distancia.
export const KICK = { dmg: 15, range: 2.15, cone: .55, cd: .85, push: 9.5, up: 3.4 };
export const DYNAMITE = { speed: 13, up: 2.4, fuse: 2.3, max: 3, start: 1, cd: .5, regen: 2.2 };
export const BLAST = { dyn: { dmg: 125, r: 6, full: 1.5, push: 12 }, bar: { dmg: 135, r: 6.6, full: 1.9, push: 13 }, roc: { dmg: 120, r: 4.8, full: 1.1, push: 13, self: .27, jump: 1.3 }, gra: { dmg: 95, r: 4.2, full: 1, push: 11, self: .4 }, min: { dmg: 125, r: 3.6, full: 1.3, push: 12 }, self: .5 }; // self: lo que se hace uno mismo; jump: empujón extra para saltar con el cohete
export const BARREL = { hp: 30, r: .3, h: .92, respawn: 26, chain: .16 };

// Armas por el suelo: some es cuántas hay a la vez respecto a los sitios de cada mapa (RACKS); cuáles y dónde se sortea cada vez (server/spots.js). Lanzar un arma hace daño; las minas esperan a que alguien las pise.
export const FLOOR = { some: .5, bareSome: 1, respawn: 20, bare: 9, drop: 18, reach: 1.7, throw: { dmg: 35, speed: 17, up: 2.2, knock: 5 } };
export const MINE = { arm: 1, r: 1.15, max: 4, size: .12 };
export const LAVA = { dmg: 26, every: .4 }; // daño por estar dentro y cada cuánto
export const STUN = { safe: 2.5 }; // segundos sin que te puedan volver a electrocutar

// Objetos especiales: aparecen de uno en uno y duran unos segundos.
export const POWERS = { furia: { name: 'Furia', text: 'daño doble' }, turbo: { name: 'Turbo', text: 'corres y saltas más' }, fantasma: { name: 'Fantasma', text: 'casi invisible' } };
export const POWER = { time: 14, first: 25, every: [30, 45], speed: 1.35, jump: 1.18, dmg: 2 };

// Modos de juego. Se votan; si nadie elige, la primera ronda y una de cada tres son normales.
export const MODES = {
  normal: { name: 'Todos contra todos', text: '' },
  luna: { name: 'Gravedad lunar', text: 'Aquí nadie pesa: salta', gravity: 4.6 },
  cabezones: { name: 'Cabezones', text: 'Cabezas enormes, fáciles de acertar', head: 2.1 },
  punos: { name: 'A puño limpio', text: 'Sin armas: puñetazos y patadas', melee: true },
  dinamita: { name: 'Lluvia de dinamita', text: 'Dinamita sin límite con la G', dyn: true },
  punta: { name: 'Hora punta', text: 'Los trenes no dejan de pasar', every: [9, 16] },
  tiro: { name: 'Un solo tiro', text: 'Cualquier bala mata', oneshot: true },
  suelo: { name: 'Desarmados', text: 'Sin nada: coge armas del suelo', bare: true },
  carrera: { name: 'Carrera de armas', text: 'Cada baja, un arma más difícil. La última, a puños', ladder: true, time: 600, pa: 'none' },
};
// Carrera de armas: de la más fácil a la más difícil. La última baja es siempre a puñetazos; matar a puños hace retroceder un arma a la víctima. En cada mapa se saltan las que no caben (ban).
export const LADDER = ['fusil', 'minigun', 'smg', 'shotgun', 'rocket', 'revolver', 'llamas', 'granada', 'ballesta', 'trabuco', 'franco', 'canon', 'katana', 'bate', 'fists'];
export const RELOAD = 2; // lo que tardan en recargarse, solo en la carrera, las armas que en los demás modos no se recargan

// Bots: cuántos se pueden votar y con qué dificultad. Cómo se porta cada una está en server/bots.js.
export const BOTS = ['no', 3, 6, 10];
export const LEVELS = {
  facil: { name: 'Fácil', text: 'Lentos y con mala puntería' },
  normal: { name: 'Normal', text: 'Se defienden bien' },
  dificil: { name: 'Difícil', text: 'Rápidos y certeros' },
  pesadilla: { name: 'Pesadilla', text: 'Casi no perdonan' },
};

// Apagones de la oficina: cada cuánto y cuánto duran.
export const DARK = { warn: .9, every: [40, 70], time: [6, 11] };
// Bancos de niebla del barrio.
export const FOG = { warn: 2.2, every: [45, 75], time: [14, 20] };
export const isDark = (d, t) => !!d && t >= d.t0 && t < d.t1;

export const PICKUPS = { med: { hp: 50, respawn: 22 }, ammo: { rounds: [0, 12, 6], respawn: 18 } };

// Metro: tras el aviso tarda TRAIN.warn segundos en salir del túnel.
export const TRAIN = { speed: 25, cars: 4, carLen: 15, gap: .6, warn: 6.5, start: 100, x0: 5.9, x1: 8.8, y0: -.95, y1: 2.65, every: [38, 62] };
TRAIN.length = TRAIN.cars * (TRAIN.carLen + TRAIN.gap) - TRAIN.gap;
TRAIN.duration = (TRAIN.start * 2 + TRAIN.length) / TRAIN.speed;

// Tramo que ocupa el metro en el instante t (segundos de servidor), o null si no hay metro en la zona.
export function trainSpan(train, t) {
  if (!train) return null; const e = t - train.t0; if (e < 0 || e > TRAIN.duration) return null;
  const front = -TRAIN.start + e * TRAIN.speed, back = front - TRAIN.length;
  return train.dir > 0 ? { front, z0: back, z1: front, dir: 1 } : { front: -front, z0: -front, z1: -back, dir: -1 };
}

// Generador determinista: el servidor y todos los clientes calculan los mismos perdigones.
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const aimDir = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export function pelletDirs(yaw, pitch, w, seed, moving, two) {
  const W = WEAPONS[w], r = rng(seed), s = (moving ? (W.move || W.spread) : W.spread) * (two ? DUAL.spread : 1), out = [];
  for (let i = 0; i < W.pellets; i++) { const a = r() * Math.PI * 2, m = Math.sqrt(r()) * s; out.push(aimDir(yaw + Math.cos(a) * m, pitch + Math.sin(a) * m)); }
  return out;
}
