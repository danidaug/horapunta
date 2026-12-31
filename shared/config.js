// Reglas del juego, compartidas por el servidor y el navegador.
export const CHAT = { len: 120, max: 5, per: 1.5 }; // chat: letras por mensaje; mensajes seguidos y segundos en recuperar uno
export const TICK = 30;            // simulaciones por segundo
export const SNAP_EVERY = 1.5;     // un snapshot cada 1,5 ticks (20 por segundo)
export const ROUND_TIME = 300;     // 5 minutos por ronda
export const END_TIME = 14;        // segundos de clasificación entre rondas cuando no hay votación
export const RESULT_TIME = 9;      // segundos de clasificación antes de abrir la votación
export const VOTE_TIME = 25;       // segundos para votar la siguiente partida
export const VOTED_TIME = 3;       // lo que se espera cuando ya ha votado todo el mundo
export const PICK_TIME = 15;       // segundos para elegir equipo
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
export const POSE = { low: 4096, slide: 8192, left: 16384, right: 32768 }, BURN = 65536, LOWK = .64, HEN = 1 << 22, JET = 1 << 23, WET = 1 << 28; // HEN: convertido en gallina (los bits 17 a 21 son el baile). JET: el jetpack está empujando; los bits 24 a 27, hacia dónde lleva los mandos. WET: empapado de gasolina
export const stick = (f, s) => (f > .3 ? 1 : f < -.3 ? 2 : 0) << 8 | (s > .3 ? 1 : s < -.3 ? 2 : 0) << 10, stickOf = flags => [flags >> 24 & 3, flags >> 26 & 3].map(v => v === 1 ? 1 : v === 2 ? -1 : 0); // los mandos: como los manda quien los lleva y como los ven los demás
export const FOWL = { k: .42, eye: .6, safe: 4, fall: 2.6, hops: 3 }; // gallina: alto respecto al suyo, ojos, segundos sin que te puedan volver a convertir, a qué velocidad cae aleteando y cuántos aleteos da en el aire
export const tall = (H, flags) => flags & HEN ? H * FOWL.k : flags & POSE.low ? H * LOWK : H, eyeOf = flags => flags & HEN ? FOWL.eye : flags & POSE.low ? MOVE.lowEye : MOVE.eye;

// Las armas con found no se tienen de salida: se cogen del suelo, no se recargan y, vacías, se tiran a la cabeza de alguien.
// near, far y farK: el daño baja con la distancia. kick: empujón que recibe quien dispara. dash: impulso hacia delante.
// shell: lo que dispara vuela (speed, up, g) en vez de llegar al instante. push: manda a volar. burn: deja ardiendo. scope: solo acierta con la mira. quiet: no se oye. odds: papeletas en el sorteo del suelo (3 si no se dice).
// bounce: rebotes que aguanta el disco. reel: trae a quien engancha. pool: fuego que deja donde cae (floor: solo en el suelo). sticky: se pega y se detona a mano. hook: tira de quien dispara. air: saltos de más en el aire con ella en la mano.
// portal: abre bocas en las paredes, azul con un clic y roja con el otro (shared/portals.js). blind: ciega a quien la tenga a la vista al estallar (fuse: mecha; r: alcance; view: coseno de lo que se considera tenerla delante). ray: rayo continuo. hen: segundos que convierte en gallina.
// jet: mochila propulsora; lo que empuja, velocidad de subida y de lado, y lo que gasta en el aire y recupera en el suelo de su depósito (mag, de 0 a 100) por segundo. gas: chorro de gasolina (shared/gas.js).
// pair: siempre una en cada mano; disparan por turnos y comparten munición.
// stab: el ataque fuerte del cuchillo, con el clic derecho; el golpe llega a los wait segundos.
export const WEAPONS = [
  { id: 'cuchillo', name: 'Cuchillo', con: 'con el cuchillo', dmg: 34, head: 1.35, cd: .44, range: 1.95, pellets: 1, spread: 0, knock: 5, stab: { dmg: 75, cd: 1.2, wait: .3, range: 2.1, knock: 8 } },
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
  { id: 'llamas', name: 'Lanzallamas', con: 'con el lanzallamas', found: true, auto: true, dmg: 3, head: 1, cd: .075, range: 7.5, pellets: 3, spread: .09, near: 4, far: 7.5, farK: .5, mag: 110, knock: .05, slow: .9, loop: 'llamas', burn: { dmg: 5, every: .5, time: 2.6 }, odds: 2 },
  { id: 'ballesta', name: 'Ballesta', con: 'con la ballesta', found: true, quiet: true, dmg: 85, head: 1.8, cd: .95, range: 90, pellets: 1, spread: 0, mag: 5, knock: 4, shell: 'virote', speed: 58, up: 0, g: 5 },
  { id: 'deagle', name: 'Deagle', con: 'con la Deagle', found: true, dmg: 62, head: 2.4, cd: .36, range: 110, pellets: 1, spread: .006, move: .045, near: 25, far: 70, farK: .65, mag: 7, knock: 3.4 },
  { id: 'caza', name: 'Rifle de caza', con: 'con el rifle de caza', found: true, dmg: 78, head: 2.2, cd: .95, range: 150, pellets: 1, spread: .0015, move: .028, mag: 6, knock: 3.2 },
  { id: 'sierra', name: 'Lanzasierras', con: 'con una sierra', found: true, dmg: 70, head: 1.5, cd: .75, range: 80, pellets: 1, spread: 0, mag: 6, knock: 3, shell: 'disco', speed: 23, up: 0, g: 0, bounce: 5, self: .6 },
  { id: 'arpon', name: 'Arpón', con: 'con el arpón', found: true, dmg: 35, head: 1.5, cd: 1.3, range: 24, pellets: 1, spread: 0, mag: 4, shell: 'harpon', speed: 46, up: 0, g: 2, reel: true },
  { id: 'bengala', name: 'Pistola de bengalas', con: 'con una bengala', found: true, dmg: 25, head: 1.3, cd: .85, range: 60, pellets: 1, spread: 0, mag: 4, knock: 1, shell: 'luz', speed: 32, up: 1, g: 6, burn: { dmg: 5, every: .5, time: 3.6 }, pool: { r: .9, time: 14, dmg: 6, every: .4 }, odds: 2 },
  { id: 'lapa', name: 'Bomba lapa', con: 'con una bomba lapa', found: true, quiet: true, sticky: true, dmg: 0, cd: .55, range: 30, pellets: 1, spread: 0, mag: 4, shell: 'bomba', speed: 16, up: 2.4, g: 15.5, odds: 2 },
  { id: 'molotov', name: 'Cóctel molotov', con: 'con un cóctel molotov', found: true, quiet: true, dmg: 15, head: 1, cd: .9, range: 30, pellets: 1, spread: 0, mag: 3, knock: 1, shell: 'botella', speed: 15, up: 3, g: 15.5, burn: { dmg: 5, every: .5, time: 1.6 }, pool: { r: 2.6, time: 6.5, dmg: 10, every: .4, floor: true }, odds: 2 },
  { id: 'shuriken', name: 'Shurikens', con: 'con un shuriken', found: true, quiet: true, dmg: 45, head: 2.3, cd: .34, range: 60, pellets: 1, spread: 0, mag: 8, knock: 1.5, shell: 'estrella', speed: 42, up: .8, g: 9, run: 1.05, air: 1 },
  { id: 'gancho', name: 'Gancho', con: 'con el gancho', found: true, quiet: true, hook: true, dmg: 0, cd: .9, range: 34, pellets: 1, spread: 0, odds: 2 },
  { id: 'portales', name: 'Pistola de portales', con: 'con la pistola de portales', found: true, quiet: true, portal: true, dmg: 0, cd: .45, range: 90, pellets: 1, spread: 0 },
  { id: 'cegadora', name: 'Granada cegadora', con: 'con una granada cegadora', found: true, quiet: true, dmg: 0, cd: .8, range: 40, pellets: 1, spread: 0, mag: 3, shell: 'destello', speed: 17, up: 2.6, g: 15.5, blind: { fuse: 1.4, r: 30, time: 4.2, view: .62 } },
  { id: 'rayos', name: 'Pistola de rayos', con: 'con la pistola de rayos', found: true, auto: true, ray: true, dmg: 4, head: 1.35, cd: .06, range: 30, pellets: 1, spread: 0, mag: 130, knock: .12, loop: 'rayos' },
  { id: 'baston', name: 'Bastón mágico', con: 'con el bastón mágico', found: true, dmg: 15, head: 1, cd: 1, range: 70, pellets: 1, spread: 0, mag: 5, knock: 1, shell: 'orbe', speed: 24, up: 0, g: 0, hen: 6 },
  { id: 'cubo', name: 'Cubo de goblins', con: 'a mordisquitos', found: true, quiet: true, dmg: 5, head: 1, cd: 1, range: 24, pellets: 1, spread: 0, mag: 4, shell: 'goblin', wait: .3 /* lo que tarda en sacarlo del cubo y soltarlo */, speed: 13, up: 3, g: 15.5, odds: 2 },
  { id: 'jetpack', name: 'Jetpack', con: 'con el jetpack', found: true, quiet: true, jet: { push: 15, up: 6.4, speed: 7.6, accel: 17, burn: 27, fill: 42 }, dmg: 0, cd: .5, range: 1, pellets: 1, spread: 0, mag: 100, odds: 2 },
  { id: 'gasolina', name: 'Tanque de gasolina', con: 'con gasolina ardiendo', found: true, auto: true, quiet: true, gas: true, dmg: 0, cd: .08, range: 9, pellets: 1, spread: 0, mag: 120, loop: 'gasolina', burn: { dmg: 5, every: .5, time: 3 }, odds: 2 },
  { id: 'beretta', name: 'Berettas', con: 'con las Berettas', found: true, pair: true, dmg: 23, head: 1.9, cd: .125, range: 90, pellets: 1, spread: .009, move: .026, near: 15, far: 45, farK: .5, mag: 30, knock: .8 },
  { id: 'cepo', name: 'Cepos', con: 'con un cepo', found: true, quiet: true, dmg: 0, cd: .8, range: 2.6, pellets: 1, spread: 0, mag: 3 },
];

export const W = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i])); // número de cada arma por su nombre
export const DUAL = { cd: .56, spread: 1.4 }; // un subfusil en cada mano
export const BUILD = 34;             // versión del protocolo: si no coincide, el navegador recarga la página

// Patada: poco daño y mucho empujón. Dinamita y bidones: daño según la distancia.
export const KICK = { dmg: 15, range: 2.15, cone: .55, cd: .85, push: 9.5, up: 3.4 };
export const DYNAMITE = { speed: 13, up: 2.4, fuse: 2.3, max: 3, start: 1, cd: .5, regen: 2.2 };
export const BLAST = { dyn: { dmg: 125, r: 6, full: 1.5, push: 12 }, bar: { dmg: 135, r: 6.6, full: 1.9, push: 13 }, roc: { dmg: 120, r: 4.8, full: 1.1, push: 13, self: .27, jump: 1.3 }, gra: { dmg: 95, r: 4.2, full: 1, push: 11, self: .4 }, min: { dmg: 125, r: 3.6, full: 1.3, push: 12 }, lap: { dmg: 115, r: 4.6, full: 1.2, push: 12 }, self: .5 }; // self: lo que se hace uno mismo; jump: empujón extra para saltar con el cohete
export const BARREL = { hp: 30, r: .3, h: .92, respawn: 26, chain: .16 };

// Armas por el suelo: some es cuántas hay a la vez respecto a los sitios de cada mapa (RACKS); cuáles y dónde se sortea cada vez (server/spots.js). Lanzar un arma hace daño; las minas esperan a que alguien las pise.
export const FLOOR = { some: .5, bareSome: 1, respawn: 20, bare: 9, drop: 18, reach: 1.7, throw: { dmg: 35, speed: 17, up: 2.2, knock: 5 } };
// Cepos: lo que tardan en armarse, a qué distancia muerden, daño, segundos que sujetan, los que tarda en poder pillarte otro, lo que aguantan a tiros y cuántos puede tener puestos cada persona.
export const TRAP = { arm: .8, r: .44, dmg: 40, hold: 3, safe: 1.5, hp: 25, max: 4 };
export const MINE = { arm: 1, r: 1.15, max: 4, size: .12 };
// goblins sueltos: alto y ancho (m), vida, velocidad, cuánto corretean sin pillar a nadie, cuánto aguantan agarrados y cada cuánto muerden (s), en qué momento del mordisco cierran la boca, a qué distancia se agarran y huelen a la gente, cuántos caben en una persona y cuántos sueltos por jugador, y lo que pasa a veces al sacarlos del cubo: [probabilidad, daño, a los cuántos segundos]
export const GOBLIN = { h: .46, w: .24, hp: 22, speed: 6.7, life: 14, grip: 5.5, every: .55, dmg: 5, snap: .59, reach: .72, hug: .3, see: 40, riders: 4, max: 6, nip: [.18, 8, .14] };
export const LAPA = { arm: .3, max: 4, orphan: 1.5 }; // orphan: lo que tardan en estallar solas si quien las puso suelta el arma
// Gancho: velocidad, lo que aguanta enganchado, a qué distancia se suelta, impulso final para subir a la cornisa y cuánto espera si algo lo frena.
export const HOOK = { speed: 19, time: 2.6, reach: .6, hop: 7.2, stop: .16, keep: 11 };
export const LAVA = { dmg: 26, every: .4 }; // daño por estar dentro y cada cuánto
export const STUN = { safe: 2.5 }; // segundos sin que te puedan volver a electrocutar

// Objetos especiales: aparecen de uno en uno y duran unos segundos.
export const POWERS = { furia: { name: 'Furia', text: 'daño doble' }, turbo: { name: 'Turbo', text: 'corres y saltas más' }, fantasma: { name: 'Fantasma', text: 'casi invisible' } };
export const POWER = { time: 14, first: 25, every: [30, 45], speed: 1.35, jump: 1.18, dmg: 2 };

// Modos de juego. Se votan; si nadie elige, la primera ronda y una de cada tres son normales.
export const MODES = {
  normal: { name: 'Todos contra todos', text: '' },
  equipos: { name: 'Por equipos', text: 'Azules contra rojos: elige bando. Gana el equipo con más bajas', teams: true, pa: 'none' },
  luna: { name: 'Gravedad lunar', text: 'Aquí nadie pesa: salta', gravity: 4.6 },
  cabezones: { name: 'Cabezones', text: 'Cabezas enormes, fáciles de acertar', head: 2.1 },
  punos: { name: 'A cuchillo', text: 'Sin armas de fuego: cuchilladas y patadas', melee: true },
  dinamita: { name: 'Lluvia de dinamita', text: 'Dinamita sin límite con la G', dyn: true },
  punta: { name: 'Hora punta', text: 'Los trenes no dejan de pasar', every: [9, 16] },
  tiro: { name: 'Un solo tiro', text: 'Cualquier bala mata', oneshot: true },
  suelo: { name: 'Desarmados', text: 'Sin nada: coge armas del suelo', bare: true },
  carrera: { name: 'Carrera de armas', text: 'Quince armas al azar, sin límite de tiempo. Gana quien mate a cuchillo en la última', ladder: true, given: true, pa: 'none' },
  ruleta: { name: 'Ruleta de armas', text: 'Cada 30 segundos gira la ruleta y a todo el mundo le toca la misma arma', wheel: true, given: true, pa: 'none' },
  sandbox: { name: 'Sandbox', text: 'Elige el arma que quieras, de todas las que hay. Cada vez que mueres, la puedes cambiar', choose: true, given: true, pa: 'none' },
}; // given: el arma te la da el modo, siempre con munición
// Por equipos: el 0 es no tener. Entre los del mismo equipo no hay daño y las balas pasan de largo.
export const TEAMS = [null, { id: 'azul', name: 'Azul', all: 'los azules', win: 'Ganan los azules', color: [.6, .87, 1.6] }, { id: 'rojo', name: 'Rojo', all: 'los rojos', win: 'Ganan los rojos', color: [1.65, .66, .58] }];
// Ruleta de armas: gira cada every segundos (la primera vez, a los first), tarda spin en pararse y no gira si quedan menos de last. No repite arma hasta que hayan salido todas.
export const WHEEL = { every: 30, first: 1.5, spin: 4.5, last: 12, guns: ['revolver', 'shotgun', 'smg', 'trabuco', 'minigun', 'canon', 'rocket', 'katana', 'taser', 'fusil', 'franco', 'granada', 'bate', 'llamas', 'ballesta', 'deagle', 'caza', 'sierra', 'arpon', 'bengala', 'lapa', 'molotov', 'shuriken', 'rayos', 'baston', 'cubo', 'beretta'] };
// Sandbox: segundos para elegir arma al empezar y al morir. Quien elige antes sale antes, pero no hasta que pasan quick desde la baja. Al empezar, el tiempo cuenta desde que ve el menú; si no avisa (load: lo que puede tardar en montar el mapa), se le saca igual.
export const CHOOSE = { time: 5, quick: 1.5, load: 10 };
// Carrera de armas: de la más fácil a la más difícil. La última baja es siempre a cuchillo, y matar con él hace retroceder un arma a la víctima; morir por culpa propia, también. En cada mapa se saltan las que no caben (ban).
// En cada partida salen RACE, contando el cuchillo: se sortean y las que se quedan fuera entran seguro en la siguiente. No hay límite de tiempo, salvo que alguien se quede sin rivales: entonces acaba a los ALONE segundos.
export const RACE = 15, ALONE = 120;
export const LADDER = ['fusil', 'minigun', 'smg', 'shotgun', 'rocket', 'caza', 'beretta', 'revolver', 'llamas', 'rayos', 'deagle', 'granada', 'sierra', 'ballesta', 'trabuco', 'cubo', 'bengala', 'franco', 'canon', 'shuriken', 'molotov', 'katana', 'bate', 'cuchillo'];
export const RELOAD = 2; // lo que tardan en recargarse, solo en la carrera y en la ruleta, las armas que en los demás modos no se recargan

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
  const W = WEAPONS[w], r = rng(seed), s = (moving ? (W.move || W.spread) : W.spread) * (two && W.dual ? DUAL.spread : 1), out = [];
  for (let i = 0; i < W.pellets; i++) { const a = r() * Math.PI * 2, m = Math.sqrt(r()) * s; out.push(aimDir(yaw + Math.cos(a) * m, pitch + Math.sin(a) * m)); }
  return out;
}
