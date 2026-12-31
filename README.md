# GIBBED

FPS multijugador en el navegador, con aspecto de PlayStation 1. Todos contra todos, en un andén abandonado, en la oficina, en un barrio de bloques entre la niebla, en un castillo sobre un precipicio, en un pueblo del desierto, en un puente cortado sobre un río, en un templo, en una central nuclear, en un santuario de hueso y tubos en unas oficinas vacías que no se acaban nunca, en unas piscinas de noche, en un bosque con niebla o en un pueblo de mentira para probar bombas: diecisiete mapas en total. Antes de cada ronda se vota el mapa, el modo, la duración y si hay bots.

## Jugar

```powershell
npm install
npm start
```

Abre http://localhost:3000. Mientras juguéis, no cierres esa ventana: es el servidor.

### Jugar en la misma red

1. Un solo equipo arranca el juego.
2. El menú muestra la dirección para los demás, del tipo `http://192.168.1.50:3000`. Se abre en el navegador de cada equipo, sin instalar nada. Hay que escribirla con `http://`.
3. Caben 16 personas.

Si alguien no puede entrar:

- Comprueba que está en la misma red. Las redes wifi de invitados suelen aislar los equipos entre sí.
- La primera vez, Windows puede pedir permiso para que Node acepte conexiones: hay que aceptarlo.
- Tras reiniciar el router, la dirección puede cambiar. La actual es siempre la del menú.

### Tenerlo en internet

Hace falta un servidor con Node 18.17 o superior y WebSocket. No necesita base de datos. Un solo proceso: la partida vive en su memoria.

`render.yaml` lo deja preparado para [Render](https://render.com): al crear un *Blueprint* con este repositorio, monta el servidor en el plan gratuito. Se duerme tras 15 minutos sin nadie y tarda cerca de un minuto en volver: la página lo despierta y avisa. Al dormirse pierde los archivos, así que cada navegador guarda una copia firmada de su colección (`SEAL_KEY`) y la clasificación empieza de cero. Con un plan de pago y un disco no pasa nada de esto. Publicar cambios se hace a mano, porque cada publicación corta la partida.

La página puede ir aparte, en Vercel, que la sirve más rápido: `vercel.json` y `npm run build:web` dejan en `dist/` lo necesario, y las partidas siguen en Render. Vercel no sirve para las partidas. La dirección del servidor va en la variable `GAME_SERVER` (por defecto, `https://gibbed.onrender.com`). Al publicar una versión nueva hay que publicar en los dos sitios. Las visitas se ven en el panel de Vercel, en *Analytics*: el contador solo se añade al construir allí, no en la red local ni en Render. La página que sirve Render también funciona sola. En `vercel.json`, la regla que guarda los archivos un año va detrás de `"handle": "hit"` para que solo valga con los que existen: si se guardara también un «no encontrado», a quien entrase justo al publicar no le cargaría el juego.

Para los buscadores y la vista previa al compartir están el título y las etiquetas de `public/index.html`, el apartado «El juego» del menú, `public/robots.txt`, `public/sitemap.xml` y `public/compartir.jpg` (1200 × 630). Llevan escrita la dirección `https://gibbed.io/`: si cambia, hay que cambiarla en `index.html`, `robots.txt` y `tools/build-guias.mjs`. Además hay tres guías en los dos idiomas (`/como-jugar/`, `/armas/` y `/mapas/`; en inglés, `/en/how-to-play/`, `/en/weapons/` y `/en/maps/`): se enlazan al final de «El juego», y `npm run build:guias` las rehace, junto con el mapa del sitio, a partir de los datos del juego y de `tools/guias-textos.mjs`. `npm test` avisa si el texto del menú se queda atrás al añadir mapas, modos, armas o personajes.

Con `PUBLIC=1` (ya puesto en `render.yaml`) el servidor sabe que está detrás de un proxy. Solo debe usarse así: sin proxy, cualquiera podría falsear su dirección.

- **Carga**: los archivos van comprimidos y con la versión en la dirección (`/assets/v-…/`), así que el navegador los guarda y solo vuelve a pedir lo que cambia. Lo hace `server/files.js`, sin pasos de compilación.
- **Límites por persona** (`server/limits.js`): 8 conexiones a la vez, 12 colecciones nuevas de golpe y una más cada 5 minutos, y un tope de peticiones. En la red local no se aplican.
- **Nombres** (`server/names.js`): no se admiten insultos ni apología, tampoco disfrazados con cifras o espacios. Es un filtro sencillo; las listas están al principio del archivo.
- **Móvil y tableta**: controles táctiles (`public/js/tactil.js`) que salen solos al tocar la pantalla y se quitan al mover el ratón. Palanca a la izquierda, arrastrar para mirar a la derecha y botones con iconos. Con un rival en la mira dispara solo (`public/js/auto.js`; se quita en Ajustes o en la pausa). Un arma sin balas se recarga sola, se lanza si es del suelo o se cambia por otra. En Android entra a pantalla completa y tumbado; en iPhone hay que añadir el juego a la pantalla de inicio (`public/assets/app.webmanifest`).
- `/health` responde `ok` si el servidor está en marcha.

| Variable | Qué hace | Por defecto |
| --- | --- | --- |
| `PORT` | Puerto | 3000 |
| `BOTS` | Rellena la sala con bots hasta ese número de jugadores (12 como mucho); ceden su sitio a las personas. Con `0` no hay bots | se vota |
| `LEVEL` | Fija la dificultad de los bots: `facil`, `normal`, `dificil` o `pesadilla` | se vota |
| `MAP` | Fija el mapa: `metro`, `oficina`, `barrio`, `castillo`, `dunas`, `hormigon`, `centro`, `pueblo`, `rio`, `callejones`, `templo`, `central`, `santuario`, `backrooms`, `piscinas`, `bosque` o `cobaya` | se vota |
| `MODE` | Fija el modo: `normal`, `luna`, `cabezones`, `punos`, `dinamita`, `punta`, `tiro`, `suelo` o `carrera` | se vota |
| `ROUND` | Fija los segundos por ronda, menos en la carrera, que no tiene límite | se vota |
| `VOTE` | Con `0` no hay votación: mapas y modos se van turnando | 1 |
| `ROOMS` | Salas a la vez | 30; 10 con `PUBLIC` |
| `PUBLIC` | Con `1`, el juego está en internet detrás de un proxy | 0 |
| `SEAL_KEY` | Clave secreta con la que se firma la copia de la colección que guarda cada navegador. Si cambia, las copias dejan de valer | sin copias |
| `PER_IP` | Conexiones a la vez desde la misma casa, si no es la red local | 8 |
| `COMPRESS` | Con `1`, comprime lo que se manda a cada jugador: gasta un tercio de los datos. Si la partida empieza a ir con retraso se apaga sola y vuelve cuando se calma; lo apunta en el registro. Con `0`, nunca | 1 con `PUBLIC` |
| `CPU` | Núcleos que tiene el servidor, para apuntar en el registro cuánto gasta | lo que diga el sistema; 0,15 con `PUBLIC` |
| `BOARD_FILE` | Archivo de la clasificación histórica | `data/leaderboard.json` |
| `PROFILE_FILE` | Archivo de los puntos y colecciones | `profiles.json`, junto a la clasificación |

## Salas

Al pulsar «Jugar» se elige entre crear una sala o unirse a otra. Cada sala es una partida aparte, con su votación, su mapa y sus bots.

- La primera vez que se entra desde un navegador, la portada pide el nombre antes de nada. Después se cambia en la ficha del menú.
- **Crear**: nombre y, si se quiere privada, contraseña. Sale un mensaje con el enlace para invitar (y la contraseña, si la hay); con «Listo» se entra. El mensaje se puede volver a copiar en la votación y en la pausa.
- **Unirse**: la lista enseña todas las salas, qué se está jugando y cuánta gente hay. Las privadas piden la contraseña. Quien abre un enlace (`?sala=CÓDIGO`) va directamente a su sala.
- Caben 16 personas por sala. Al vaciarse, la sala dura 90 segundos; si nadie llega a entrar, 15 minutos. Todo vive en la memoria del servidor: si se reinicia o se duerme, las salas se pierden.
- La contraseña no sale en la lista ni en el enlace, y los intentos están limitados. Cada persona puede tener tres salas vacías como mucho.
- Las opciones fijadas con variables (`MAP`, `BOTS`…) valen para todas las salas. Los topes están al principio de `server/rooms.js`.

## Chat escrito

- **T** abre el chat: lo lee toda la sala. Intro envía y Esc cierra. Se puede usar jugando, en la votación y en los resultados.
- Las palabras inapropiadas salen con asteriscos: tacos fuertes, insultos, sexo, odio y enlaces a otras páginas (los de `gibbed.io` sí pasan, para invitar). Reconoce las trampas más comunes: `p u t a`, `put4`, `ma ricon`. Las listas están en `mild`, en `server/names.js`.
- Frena a quien escribe demasiado seguido (`CHAT`, en `shared/config.js`) y en la pausa se puede silenciar a cualquiera. No se guarda nada.

## Votación

Sale al entrar en una sala vacía y después de cada ronda. Hay 25 segundos para elegir mapa, modo, duración (3, 5 o 10 minutos) y bots, y se ve qué ha votado cada persona.

- Gana lo más votado en cada apartado. Los empates se deciden a suertes; lo que nadie vota se va turnando.
- Los bots son la excepción: al principio no hay, y si nadie los vota siguen como en la ronda anterior.
- Se puede cambiar de voto hasta el final. Cuando ha votado todo el mundo, la ronda empieza a los 3 segundos. «Listo» sirve para no elegir en algún apartado.
- Quien entra con la ronda empezada juega directamente y vota en la siguiente.

## Sobres, skins, bailes y cuchillos

Las skins, los 14 bailes y seis cuchillos se consiguen en sobres, y los sobres se pagan con puntos que se ganan jugando. No cambian nada de la partida y no hay dinero de por medio. La skin Beta no sale en los sobres: es de las 100 primeras cuentas.

| Puntos por ronda | |
| --- | --- |
| Cada minuto jugado | 10 |
| Baja a una persona | 10 |
| Baja a un bot | 5 |
| Ganar la ronda | 60 |
| Quedar en segundo o tercer puesto | 25 |

- Las bajas dan como mucho 300 puntos por ronda. Quien ni mata ni muere no cobra. Quien se va antes cobra lo jugado, pero no el puesto.
- Racha diaria: la primera ronda de cada día da puntos de más, 250, 50, 50, 250, 50, 50 y 2000 en siete días seguidos (2700 en total). Al terminar la semana empieza otra, y si se falta un día se vuelve al primero. El día cambia a las doce de la noche en hora universal (la 1:00 en España, las 2:00 en verano). Está en `WEEK`, en `shared/loot.js`, y se ve arriba a la derecha del menú.
- Se empieza con 500 puntos, lo justo para un sobre azul, además de una skin y un baile.
- Hay tres sobres, y en cualquiera puede tocar cualquier rareza:

| Sobre | Puntos | Común | Raro | Épico | Legendario | Único |
| --- | --- | --- | --- | --- | --- | --- |
| Azul | 500 | 58 % | 33 % | 7 % | 1,5 % | 0,5 % |
| Morado | 1250 | 12 % | 50 % | 30 % | 6 % | 2 % |
| Legendario | 2000 | 3 % | 12 % | 48 % | 32 % | 5 % |

- Las probabilidades no cambian nunca, tengas lo que tengas. Dentro de la rareza que toca sale primero algo que te falte; si ya la tienes entera, sale repetido, y un repetido no devuelve puntos. Con toda la colección completa no se cobra.
- Se abren en la Colección, en el menú o durante la votación. La animación (`public/js/sobres.js`) tiene más efectos cuanto más caro es el sobre y cuanto mejor es el premio; con un toque, Espacio o Intro se acelera, y se queda quieta si el equipo pide menos movimiento. Al pulsar algo bloqueado se ve en el personaje. Lo que te pongas durante una ronda se ve en la siguiente.
- La colección se guarda en el servidor y va con un código que tiene cada navegador. Para seguir en otro equipo, o si cambias de `localhost` a la dirección de red, copia el código que sale al final de la colección. Quien lo tenga puede usarla.
- La página está en `https://gibbed.io` y también en la dirección antigua, `https://gibbed.vercel.app`. Cada dirección guarda lo suyo, así que la primera visita a la nueva pasa un instante por `pasar.html` en la antigua y se trae la colección y los ajustes (guion `traspaso` de `public/index.html`). Si hay dos colecciones se queda la que más vale y la otra se guarda en `antes`. Quien ya se ha mudado y entra por la antigua acaba en la nueva.
- Los cuchillos son la rareza más alta («Único»). Todos hacen el mismo daño; cambian el modelo, el sonido y las animaciones.
- Precios, probabilidades, bailes y cuchillos están en `shared/loot.js`; los movimientos, en `public/js/dances.js` y `public/js/knives.js`. Los dibujos de los sobres están en `source-models/sobres` y `tools/build-sobres.py` saca de ahí las imágenes en español y en inglés. Tras añadir una skin, un baile o un cuchillo, `npm run build:portraits` rehace las fotos.

### Cuentas con Google

Son opcionales: sin cuenta se juega igual. Al entrar con Google, lo que hubiera en ese navegador pasa a la cuenta y se ve en cualquier aparato. El apartado «Cuenta» del menú solo sale si el servidor tiene estas tres variables, que se escriben en Render y nunca en el repositorio:

| Variable | De dónde sale |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Google Cloud › Google Auth Platform › Clients. Acaba en `.apps.googleusercontent.com` |
| `SUPABASE_URL` | La dirección del proyecto de Supabase: `https://….supabase.co` |
| `SUPABASE_KEY` | Supabase › Settings › API Keys, la clave secreta (`sb_secret_…`). Da acceso a toda la base de datos |

- Al abrir el juego sin haber entrado sale una ventana que invita a hacerlo. No sale si se pulsó «No volver a preguntar» ni si un bloqueador corta a Google.
- También hace falta `SEAL_KEY`, que ya está puesta. La tabla se crea una vez con `tools/cuentas.sql`.
- Las 100 primeras cuentas se llevan la skin Beta con un número del 001 al 100, por orden de llegada. Se enciende pegando `tools/fundadores.sql` en Supabase, después de `tools/cuentas.sql`. El número sale en la espalda, en el pecho y junto al nombre de quien la lleve puesta. Si se borra la cuenta, no se vuelve a dar.
- El navegador recibe una credencial de Google y el servidor comprueba su firma (`server/cuentas.js`). No se guarda el nombre ni el correo, solo la huella del número de usuario.
- Cada cuenta tiene un código de 24 letras que funciona como el de los navegadores. Si se entra con otra colección, se juntan las cosas y se queda la cifra de puntos más alta. El sobre de regalo no se suma.
- Los cambios se guardan a los dos segundos y al apagar el servidor. Si la base de datos no contesta, se reintenta.
- Lo que se cuenta a la gente está en `public/privacidad.html`. El contacto es el correo del juego.

## Bots

En la votación se elige cuántos (ninguno, 3, 6 o 10) y su dificultad. Se suman a las personas y solo dejan el sitio si la sala pasa de 16. También sirven para jugar a solas.

| Dificultad | Cómo juegan |
| --- | --- |
| Fácil | Tardan más de un segundo en reaccionar, apuntan mal, andan despacio y casi no usan dinamita |
| Normal | Reaccionan en medio segundo largo y fallan bastante de lejos |
| Difícil | Rápidos y certeros; oyen los disparos cercanos y van a por las armas del suelo |
| Pesadilla | Disparan casi al verte, buscan la cabeza y se adelantan a tus movimientos con los cohetes |

La dificultad solo cambia cómo juegan: tienen la misma vida, las mismas armas y hacen el mismo daño que tú. Los valores están al principio de `server/bots.js`.

## Mapas

- **El andén**: de vez en cuando pasa un metro que arrolla a quien esté en la vía.
- **La oficina**: recepción con cocina, pasillo, sala de mesas, reuniones, taller, estudio y despachos. En «Cortes de luz» se va la luz unos segundos, una y otra vez; quedan las ventanas, las señales de salida y una linterna débil.
- **El barrio**: un patio entre bloques de pisos, con tienda, sótano, pisos comunicados y azoteas a las que se sube por tres escaleras. En «Niebla cerrada» solo se ve de cerca.
- **El castillo**: en lo alto de una montaña, de noche. Por fuera, patio, andamio y una pasarela estrecha sobre el precipicio: si te caes, te mueres, y si alguien te empuja se lleva el punto. Por dentro, sala de lava, cripta, salón gótico y azotea con una torre en ruinas. En «Noche cerrada» se apagan las antorchas.
- **Las dunas**: callejones de arenisca bajo el sol, con la distribución de Dust II: largo con su foso, corto, medio, túneles y dos zonas, A y B. En «Tormenta de arena» llega una tras otra.
- **Hormigón**: brutalismo en gris. Una nave colosal con pórticos, una pared inclinada con gradas y tiras de sol entre viga y viga; un atrio con claraboya, dos galerías y mirillas por las que se puede disparar; y una plaza hundida con una torre de bloques. Las figuras tapadas con una sábana son estatuas, aunque de lejos parezcan alguien. En «Polvo de cemento» se levantan nubes de cemento.
- **Centro comercial**: abandonado y de dos plantas. Un atrio con la fuente seca, techo de lucernarios hexagonales, dos parejas de escaleras mecánicas paradas, la torre del reloj y una galería que da toda la vuelta. Abajo, híper, ropa, recreativos, juguetes, discos, zapatos y farmacia; arriba, patio de comidas, muebles, fotos, peluquería, electro y un cine con gradas. Las tiendas se comunican por detrás, y los escaparates y las barandillas paran a la gente pero no las balas. En «Hora de cierre» se apagan las tiendas una y otra vez y solo queda la luz de los lucernarios.
- **El pueblo**: un pueblecito italiano antiguo en cuesta, con tres alturas. De la puerta sale la calle grande, que pasa bajo un paso cubierto y sube a la plaza de la fuente; a los lados, callejones, arcos y escaleras que llevan hasta la iglesia. Se entra en cinco edificios: la trattoria con el albergo encima, la cantina de los toneles, la panadería, una casa de dos pisos con salida a la calle alta y la iglesia, con coro. Por el paso cubierto se cruza de la trattoria a la terraza de la cantina. En «Niebla del valle» la niebla baja una y otra vez.
- **El río**: un puente colgante cortado al tráfico, con coches, furgones, camiones y un autobús atravesados para cubrirse, y una acera a cada lado. En las aceras hay trampillas por las que se baja a una pasarela que va por debajo del puente y rodea los pilares hasta los muelles de las dos orillas; en cada orilla, una sala de bombas, la calle y una terraza en alto. El mapa es igual por los dos lados. Si te caes al agua, te mueres.
- **Callejones**: ladrillo rojo, ventanas rotas, grafitis y un cielo de sangre. Tres callejones largos y cuatro que los cruzan, un pasadizo, una casa de dos pisos con portales y escalera de incendios, un taller con un coche a medio arreglar y azotea, un muelle de carga, una ruina sin techo y un solar con alambradas.
- **El templo**: la explanada de losas con sus calderos de bronce, la escalinata con la rampa del dragón, el pórtico rojo y el dojo, de tatami y paneles de papel, con una galería alrededor. Al oeste, un jardín zen de arena rastrillada, rocas y un pino retorcido; al este, unas ruinas con musgo, arcos y un altar en alto.
- **La central**: una central nuclear a cubierto. En el centro, cuatro cubas de ácido verde entre pasarelas de rejilla, con un foso debajo y dos balcones encima; al oeste, la piscina, con cajas a flote sobre las que se puede saltar; al norte, el laboratorio y, encima, la sala de control; al sur, las turbinas, y al este, un búnker con luces naranjas. El ácido abrasa: se puede salir vivo, si se sale enseguida.
- **El santuario**: un templo biomecánico, de costillas, vértebras, tendones y tubos anillados. En el centro, la nave a cielo abierto con el trono en lo alto de las gradas; al este, una galería sobre pilares de vértebras y la cámara del corazón, que late; al oeste, un túnel de carne que lleva al osario, a las cápsulas, al nido de capullos y, encima, al coro. Un espinazo cruza la nave por arriba y otro hace de puente sobre la fosa del sur, a la que se puede bajar. En «Aliento helado» la niebla se cierra una y otra vez.
- **El nivel cero**: al estilo de los *backrooms*. Al oeste, un laberinto de papel pintado y moqueta húmeda con gateras para deslizarse; al noreste, un salón enorme de dos pisos con su escalera, columnas y ventiladores; al sur, la sala de la galería curva, con ventanas que no dan a ningún sitio; y arriba, oficinas vacías y una sala de estar. A veces, al fondo de un pasillo, se asoma alguien que ya no está cuando te acercas. En «Se acaba la luz» los fluorescentes se apagan una y otra vez.
- **Las piscinas**: al estilo de las *poolrooms*, de noche. En medio, una escalera de caracol que sale del agua y sube por un hueco redondo del techo; al sur, la nave de los arcos; al noroeste, un pozo sin fondo (si te caes, te mueres); al norte, las pozas; al este, las columnas; al oeste, el túnel de anillos. Arriba, un solárium inundado bajo la luna, vestuarios y una galería. El agua refleja la sala y al pisarla se chapotea, así que se oye a quien se acerca. En «Agua negra» los focos del agua se apagan una y otra vez.
- **El bosque**: pinos, lluvia y niebla. Dos trincheras de tablones en zigzag con un refugio cubierto, montículos, cráteres, rocas, un tronco hueco, un cementerio, un puesto de caza en alto y una cabaña encendida. Dentro de un arbusto, agachado o sin asomar por arriba, no se te ve a más de cuatro metros: ni los bots ni la ayuda de disparo del móvil te apuntan hasta que disparas (`INFO.bushes`, `veiled()` en `shared/map.js`). En «Niebla cerrada» la niebla baja una y otra vez.
- **Villa Cobaya**: un pueblo falso en el desierto, de trazado propio, inspirado en los pueblos que se levantaron en Nevada en los años 50 para probar bombas. Una calle con la torre de instrumentos en medio, a la que se sube; una casa de ladrillo de dos plantas con balcón y refugio en el sótano; un túnel que cruza la calle hasta un búnker con mirillas; gasolinera con tejado al que se sube; caravanas; y una casa quemada cuyo tejado caído hace de rampa. Los vecinos, los coches y los muebles son piezas propias de Blender (`tools/piezas/cobaya.py`). A lo lejos, de vez en cuando, estalla una prueba (`INFO.siren`: en «Hora punta» suena además la sirena).

## Movimiento

| Acción | Cómo se hace |
| --- | --- |
| Correr | Mantén Mayús, o pulsa W dos veces y mantén la segunda |
| Agacharse | Mantén C. Eres un blanco más bajo, tus pasos casi no se oyen y disparas con la precisión de estar quieto |
| Deslizarse | Pulsa C mientras corres. Si saltas a mitad, conservas la velocidad |
| Correr por la pared | Salta corriendo junto a una pared y sigue avanzando. Dura algo más de un segundo |
| Saltar desde la pared | Pulsa Espacio otra vez en el aire, tocando una pared |
| Doble salto | Con los shurikens en la mano, pulsa Espacio otra vez en el aire. Puedes cambiar de dirección |
| Gancho | Dispáralo a una pared, un techo o una cornisa y te lleva hasta allí. Salta para soltarte antes |

- Cada pared sirve una vez hasta que pisas el suelo o usas otra. Entre dos paredes enfrentadas se pueden encadenar hasta tres saltos.
- La tecla es C y no Ctrl porque Ctrl + W cierra la pestaña del navegador.
- Los bots corren y saltan, pero no se deslizan ni usan las paredes, el doble salto o el gancho.
- Los bots cruzan los portales que se encuentran, pero no usan la pistola de portales.
- Los valores están en `MOVE`, `SLIDE`, `WALL` y `HOOK`, en `shared/config.js`; la lógica, en `shared/move.js`.

## Reglas

- Gana quien consiga más bajas. En caso de empate, quien haya muerto menos.
- Revólver: preciso; un tiro a la cabeza casi mata. Escopeta: letal de cerca, dos cartuchos. Cuchillo (3): con el clic izquierdo, tajos rápidos, tres para matar; con el derecho, una cuchillada que quita más del doble pero tarda en llegar y en recuperarse. Con V lo luces.
- Patada (F): quita poca vida, pero empuja mucho. También manda a volar cuerpos y devuelve la dinamita.
- Dinamita (G): explota a los 2,3 segundos y rebota. Empiezas con una y cada caja de munición da otra, hasta tres. A ti también te hiere, la mitad.
- Los bidones rojos explotan si les disparas y vuelven a salir a los 26 segundos.
- Quien va en cabeza lleva corona. Quien se la quita recupera 50 de vida y gana una dinamita.
- Cada poco aparece un objeto especial, que dura 14 segundos: Furia (daño doble), Turbo (corres y saltas más) o Fantasma (casi invisible).
- Bailar (B) no sirve para nada. Te pueden disparar. Con la rueda cambias entre tus bailes.
- En el andén, si empujas a alguien a la vía y lo arrolla el metro, la baja es tuya.
- También en el andén: en la pared de la vía hay dos nichos de refugio, con un botiquín y munición.
- La clasificación histórica solo cuenta las rondas entre personas. Si ha habido bots, la ronda no puntúa.

## Armas del suelo

Además del revólver y la escopeta, por el mapa hay armas de usar y tirar, al estilo de STRAFTAT. Se cogen al pasar por encima, solo se lleva una a la vez y no se recargan.

| Arma | Qué hace |
| --- | --- |
| Subfusil | Dispara muy rápido. Si coges otro, llevas uno en cada mano |
| Trabuco | 22 perdigones: mortal pegado, inútil de lejos. Su retroceso te empuja |
| Ametralladora | 140 balas, pero tarda en girar y te frena. El clic derecho la mantiene girando |
| Atraviesamuros | Se carga manteniendo pulsado. Mata de un disparo y atraviesa paredes |
| Lanzacohetes | Cuatro cohetes. Disparando al suelo se salta mucho más |
| Catana | Corres más. Clic izquierdo, tajo; clic derecho, embestida |
| Táser | Paraliza un segundo y medio a quien tengas cerca |
| Minas | Se pegan al suelo o a la pared. Explotan al acercarse alguien o al dispararles |
| Fusil de asalto | 30 balas en automático, preciso a media distancia |
| Francotirador | Casi mata de un disparo; a la cabeza, siempre. El clic derecho abre la mira |
| Lanzagranadas | Seis granadas que vuelan en arco y explotan al tocar algo |
| Bate | Corres algo más, manda lejos a quien golpea y devuelve la dinamita |
| Berettas | Una en cada mano, siempre a pares. Treinta balas entre las dos y disparan por turnos, tan rápido como hagas clic. Se quedan cortas de lejos |
| Cepos | Lleva tres y se pueden tener cuatro puestos. Se dejan en el suelo y tardan casi un segundo en armarse. A quien lo pisa le quitan 40 de vida y lo sujetan tres segundos: puede apuntar y disparar, pero no moverse. Se rompen a tiros o con una explosión. Los tuyos y los de tu equipo brillan en verde, y no os muerden |
| Jetpack | Mantén el salto para volar y dirígelo con las teclas de moverte. La carga dura unos cuatro segundos y se recupera sola en el suelo |
| Tanque de gasolina | Deja un reguero en el suelo o empapa a la gente. No hace daño hasta que algo lo prende: una bala, una explosión, cualquier fuego o el chispazo del clic derecho. La llama recorre toda la línea y dura unos segundos |
| Lanzallamas | Corto alcance. Quien se quema sigue perdiendo vida un par de segundos |
| Ballesta | Silenciosa. El virote tarda en llegar y cae un poco: apunta por delante |
| Deagle | Siete balas y mucho retroceso. Dos tiros al cuerpo o uno a la cabeza |
| Rifle de caza | Seis balas. Preciso de lejos incluso sin apuntar; a la cabeza, mata |
| Lanzasierras | El disco atraviesa a la gente y rebota hasta cinco veces. Después del primer rebote también te corta a ti |
| Arpón | Engancha a alguien a menos de 24 metros y te lo trae a los pies, listo para una patada |
| Pistola de bengalas | Prende fuego a quien le da. Donde cae, arde 14 segundos: alumbra en los apagones y se ve a través de la niebla |
| Bomba lapa | Se pega a una pared o a alguien. El clic derecho detona todas las que tengas puestas, hasta cuatro. Si sueltas el arma, estallan solas; si mueres, se apagan |
| Cóctel molotov | Deja un charco de fuego de seis segundos y medio que corta el paso. A ti te quema la mitad |
| Shurikens | Ocho estrellas silenciosas. Con ellos en la mano tienes doble salto |
| Gancho | No hace daño: tira de ti hasta donde lo claves, a 34 metros como mucho. No se gasta |
| Pistola de portales | Clic, portal azul; clic derecho, rojo. Con los dos puestos se abren: se ve lo que hay al otro lado y los cruzan personas, balas, proyectiles, dinamita y cadáveres, en paredes, suelo y techo. No se gasta |
| Granada cegadora | Rebota y estalla: a quien la tenga delante se le queda la pantalla en blanco y con un pitido unos cuatro segundos. También a ti |
| Pistola de rayos | Rayo rojo continuo mientras mantengas pulsado, a 30 metros como mucho. Cada chispazo quita poco, pero da 16 por segundo |
| Bastón mágico | Convierte en gallina durante seis segundos a quien le des: es más pequeña y aletea, pero no puede disparar |
| Cubo de goblins | Lleva cuatro. Los lanzas, caen chillando y corren hacia el rival más cercano; al alcanzarlo se le agarran y le muerden durante cinco segundos y medio. Pueden ir hasta cuatro encima de la misma persona. Se les puede disparar mientras corren, y una patada se quita de encima al que más lleva. A veces, al sacarlo, el goblin te muerde a ti: quita 8 de vida, pero nunca te mata |

- E cambia tu arma por la que tienes al lado. La 4 o la rueda la sacan.
- X la lanza y hace daño. Cuando se vacía, basta con hacer clic.
- Al morir, tu arma cae al suelo si le queda munición.
- Las del mapa salen en puntos al azar: seis o siete a la vez, según el mapa, y el doble en «Desarmados». Al coger una, a los 20 segundos sale otra en otro sitio, y en un mismo punto nunca se repite la última arma que hubo.
- En la oficina no salen el lanzacohetes, la ametralladora ni el francotirador.
- Cuántas hay y cada cuánto vuelven está en `FLOOR`, en `shared/config.js`; lo frecuente que es cada una, en su `odds`.

## Modos

Además del normal («Todos contra todos») hay diez. «Sorpresa» elige uno de ellos al azar.

| Modo | Qué cambia |
| --- | --- |
| Por equipos | Azules contra rojos. Antes de empezar, cada cual elige bando; gana el equipo con más bajas |
| Gravedad lunar | Se salta mucho más y los cuerpos flotan |
| Cabezones | Cabezas enormes, más fáciles de acertar |
| A cuchillo | Sin armas ni dinamita: cuchilladas y patadas |
| Lluvia de dinamita | La dinamita se repone sola |
| Hora punta (en la oficina, Cortes de luz; en el barrio, Niebla cerrada; en el castillo, Noche cerrada; en las dunas, Tormenta de arena; en el hormigón, Polvo de cemento; en el centro comercial, Hora de cierre; en el pueblo, Niebla del valle; en el río, Bruma de río; en los callejones, Barrio sin luz; en el templo, Bruma sagrada; en la central, Fallo del reactor; en el santuario, Aliento helado; en el nivel cero, Se acaba la luz; en las piscinas, Agua negra; en el bosque, Niebla cerrada; en Villa Cobaya, Cuenta atrás) | Pasan metros sin parar, la luz se va una y otra vez, o la niebla vuelve sin descanso. Es el único modo con apagones, niebla o tormentas |
| Un solo tiro | Cualquier bala mata |
| Desarmados | Se empieza con el cuchillo y solo valen las armas del suelo |
| Carrera de armas | Quince armas que cambian en cada partida. Cada baja te da la siguiente, más difícil; la última es a cuchillo y hasta que alguien la consigue no acaba la ronda |
| Ruleta de armas | Cada 30 segundos gira una ruleta y a todo el mundo le toca la misma arma |
| Sandbox | Eliges el arma que quieras entre todas, al empezar y cada vez que mueres |

En la «Carrera de armas»:

- Salen 15 armas en cada partida (`RACE`), contando el cuchillo, que es siempre la última. Se sortean, y las que se quedan fuera entran seguro en la siguiente.
- De más fácil a más difícil: fusil, ametralladora, subfusil, escopeta, lanzacohetes, rifle de caza, Berettas, revólver, lanzallamas, pistola de rayos, Deagle, lanzagranadas, lanzasierras, ballesta, trabuco, cubo de goblins, pistola de bengalas, francotirador, atraviesamuros, shurikens, molotov, catana, bate y cuchillo. En la oficina se saltan las tres que no caben. Está en `LADDER`, en `shared/config.js`.
- Matar a cuchillo o de una patada también cuenta para avanzar y, además, la víctima vuelve al arma anterior. Para ganar, en la última, solo vale el cuchillo.
- Morir por tu propia culpa también te hace volver al arma anterior: con tu fuego, tu explosión, un barril que has reventado, o si te caes, te quemas en la lava o te pilla el metro sin que nadie te empuje. No avanza nadie.
- Que te maten de otra forma no quita nada.
- La munición no se acaba: se recarga con R. No hay dinamita ni armas por el suelo, y la tuya no se puede lanzar.
- No hay límite de tiempo, aunque se vote una duración. Solo si te quedas sin rivales acaba a los dos minutos. Quien entra a media ronda empieza donde vaya la persona más retrasada.

En «Por equipos»:

- Tras la votación hay 15 segundos (`PICK_TIME`) para elegir azul, rojo o «Me da igual»; si todo el mundo ha elegido, empieza ya. En cada equipo cabe la mitad de los jugadores, contando bots: con bots de sobra, todas las personas pueden ir juntas.
- Quien no elige, quien entra a media ronda y los bots van donde falte gente. Si un equipo se queda corto, un bot del otro se cambia al reaparecer.
- Entre compañeros no hay daño: las balas pasan de largo y las minas no saltan. Lo tuyo sí te hace daño a ti.
- La ropa se tiñe del color del equipo y los tuyos llevan una flecha encima que se ve a través de las paredes. En móvil no se dispara sola a los compañeros.
- Cada equipo empieza junto, en una punta del mapa. La victoria la cobra todo el equipo que gana. Colores y nombres, en `TEAMS`.

En la «Ruleta de armas»:

- Se empieza a cuchillo y la primera arma sale a los seis segundos. No se repite ninguna hasta que han salido todas. Tiempos y armas, en `WHEEL`, en `shared/config.js`; no salen las que no sirven para pelear ni las que no caben en el mapa.
- Al reaparecer o al entrar tarde llevas la que toque en ese momento, además del cuchillo.
- La munición no se acaba: se recarga con R. No hay dinamita ni armas por el suelo, y la tuya no se puede lanzar.
- Las fotos de las armas están en `public/assets/ui/armas.png`: con `npm run build:portraits`, en `/armas`, se rehacen.

En el «Sandbox»:

- Al empezar, al entrar y al morir se abre un menú con todas las armas y hay 5 segundos para elegir (`CHOOSE`, en `shared/config.js`). En cuanto eliges, sales, aunque nunca antes de segundo y medio desde la baja. Si no eliges, sigues con la última; la primera vez, con el revólver.
- Salen todas, también las que no aparecen en la carrera ni en la ruleta y las que un mapa no pone por el suelo. Además del arma, siempre llevas el cuchillo.
- La munición no se acaba: se recarga con R. No hay dinamita ni armas por el suelo, y la tuya no se puede lanzar. Los bots cambian de arma al azar cada vez que salen.
- El menú (`public/js/elige.js`) se maneja sin soltar el ratón, con las flechas e Intro o tocando.

## Menús

Van a la escala de una consola de 32 bits: 1 rem son 8 píxeles de los de entonces y se amplía siempre por un número entero (×2, ×3 o ×4 según la ventana). Se manejan con el ratón o con las flechas, Intro y Escape (`public/js/pad.js`). La portada va pasando por los mapas y los va construyendo; en el móvil enseña solo uno. Cada mapa se construye la primera vez que se juega en él. Las fotos de la votación están en `public/assets/mapas`.

- El rótulo, los marcos, los fondos y las letras salen de `tools/build-ui.py`: `pip install fonttools brotli pillow numpy` y `npm run build:ui`. El nombre del rótulo está en la función `logo`.

## Idiomas

El juego está en español y en inglés. Sale el del navegador (español, catalán, gallego, euskera, asturiano o aragonés: español; los demás, inglés) y se cambia con el botón «English» del menú, que se recuerda. La página `/en/` sale siempre en inglés: es la que se enseña a los buscadores.

Todo se escribe en español. En el navegador, los textos pasan por `tl('…')`, o por `` tl`Ronda ${n}` `` si llevan huecos (`public/js/idioma.js`), y la traducción está en `shared/en.js`, con el texto en español como clave. Las armas, los mapas, los personajes y demás datos compartidos se traducen al cargar, y los textos de `index.html` también. El servidor habla siempre en español y quien juega en inglés lo ve traducido, incluidos los nombres de los bots, así que en una sala puede haber gente en los dos idiomas. `npm test` avisa si falta algún texto. Los carteles pintados en los mapas siguen en español, y la megafonía solo suena en español: en inglés queda el aviso escrito.

## Cómo está hecho

- `shared/`: reglas, mapas (`shared/maps/`) y colisiones, comunes al servidor y al navegador.
- `server/`: el servidor decide vida, munición, impactos, metro y rondas; compensa la latencia y rechaza teletransportes.
- `public/js/ragdoll.js`: los cuerpos con física. Cada navegador calcula los suyos, así que pueden caer distinto en cada pantalla; no afecta a las reglas.
- `public/`: el juego (three.js, sin compilación). Las texturas de los mapas se generan por código y la luz se calcula al construir cada mapa.
- `public/js/anims.js`: animaciones de disparo y de recarga de cada arma, por fotogramas: cómo se mueven el arma, sus piezas y las manos.
- `public/js/arsenal.js`: la granada del lanzagranadas, hecha por código.
- `tools/build-weapons.py` (`npm run build:weapons`, con Python, numpy y opencv-python): modela las armas de `source-models/armas/` a partir de sus láminas y las guarda como `.glb` con textura en `public/assets/models/`. Se pueden abrir y retocar en Blender: el juego lee las piezas por su nombre (`body`, `bolt`, `disc`, `warhead`, `glow`, `vuelo`).
- `tools/build-mochilas.py` (`python tools/build-mochilas.py`, con numpy y opencv-python): modela el jetpack, el tanque de gasolina y el cepo a partir de sus láminas de `source-models/armas/`.
- `tools/build-piezas.py` (`python tools/build-piezas.py [pieza…]`, con Blender y Python con numpy y opencv-python): esculpe las figuras y los muebles de los mapas (guardianes, vértebras, leones, la fuente, butacas…) descritos en `tools/piezas/`, les hornea la textura y los guarda en `public/assets/models/piezas/`. Con nombres detrás solo rehace esos.
- `tools/build-bodies.py` (`npm run build:bodies`, con Python, numpy, opencv-python y pillow): modela los personajes a partir de sus láminas de `source-models/cuerpos/`, con las vistas de frente, de lado y de espaldas, y les pone el esqueleto. Una ropa nueva es otra lámina del mismo muñeco en la misma postura, apuntada en `BODIES`. Después hay que rehacer las fotos con `npm run build:portraits`. Con números detrás (`python tools/build-bodies.py 45 46`) solo rehace esos. Lo que tiene volumen propio (pelucas, gorras, volantes, plumas, mochilas) es una función de «piezas con volumen propio», que la ficha llama con `extra`.
- `tools/build-ambientes.py` (`python tools/build-ambientes.py`, con numpy y ffmpeg): hace por código el ambiente de las piscinas y del bosque, el chapoteo y el roce de hojas. Si se rehacen todas las tomas con `process-sounds.mjs`, hay que lanzarlo después, porque la lista de sonidos se escribe de cero.
- `tools/process-sounds.mjs`: recorta y normaliza las tomas de `source-sounds/`. Con nombres detrás (`node tools/process-sounds.mjs deagle caza`) solo rehace esos.
- `npm test`: pruebas de reglas, armas, mapas y votación, y una ronda corta con dos clientes por red.

## Créditos y licencias

- Sonidos y megafonía creados con ElevenLabs.
- Letras de los menús y del marcador: [MGS1 Fonts](https://gleeson.itch.io/mgs1-fonts), de Andrew Gleeson, con licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Modificadas: se les han añadido las letras y signos del español, y conservan esa licencia ([texto](public/assets/fonts/LICENSE.txt)).
- En los carteles de los mapas, VT323 y Silkscreen (OFL). Motor: three.js (MIT).
