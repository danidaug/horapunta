# Último Metro

FPS multijugador en el navegador, con aspecto de PlayStation 1. Todos contra todos, en un andén abandonado, en la oficina o en un barrio de bloques entre la niebla. Antes de cada ronda se vota el mapa, el modo, la duración y si hay bots.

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

Para jugar por internet hace falta alojarlo en un servidor con Node 18 o superior y WebSocket. No necesita base de datos.

| Variable | Qué hace | Por defecto |
| --- | --- | --- |
| `PORT` | Puerto | 3000 |
| `BOTS` | Rellena la sala con bots hasta ese número de jugadores (12 como mucho); ceden su sitio a las personas. Con `0` no hay bots | se vota |
| `LEVEL` | Fija la dificultad de los bots: `facil`, `normal`, `dificil` o `pesadilla` | se vota |
| `MAP` | Fija el mapa: `metro`, `oficina` o `barrio` | se vota |
| `MODE` | Fija el modo: `normal`, `luna`, `cabezones`, `punos`, `dinamita`, `punta`, `tiro` o `suelo` | se vota |
| `ROUND` | Fija los segundos por ronda | se vota |
| `VOTE` | Con `0` no hay votación: mapas y modos se van turnando | 1 |
| `BOARD_FILE` | Archivo de la clasificación histórica | `data/leaderboard.json` |

## Votación

Sale al entrar en una partida vacía y después de cada ronda. Hay 25 segundos para elegir mapa, modo, duración (3, 5 o 10 minutos) y bots, y se ve qué ha votado cada persona.

- Gana lo más votado en cada apartado. Los empates se deciden a suertes; lo que nadie vota se va turnando.
- Los bots son la excepción: al principio no hay, y si nadie los vota siguen como en la ronda anterior.
- Se puede cambiar de voto hasta el final. Cuando ha votado todo el mundo, la ronda empieza a los 3 segundos. «Listo» sirve para no elegir en algún apartado.
- Quien entra con la ronda empezada juega directamente y vota en la siguiente.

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
- **La oficina**: recepción con cocina, pasillo, sala de mesas, reuniones, taller, estudio y despachos. De vez en cuando se va la luz unos segundos; quedan las ventanas, las señales de salida y una linterna débil.
- **El barrio**: un patio entre bloques de pisos, con tienda, sótano, pisos comunicados y azoteas a las que se sube por tres escaleras. De vez en cuando se cierra la niebla y solo se ve de cerca.

## Reglas

- Gana quien consiga más bajas. En caso de empate, quien haya muerto menos.
- Revólver: preciso; un tiro a la cabeza casi mata. Escopeta: letal de cerca, dos cartuchos. Puños: tres golpes, y empujan.
- Patada (F): quita poca vida, pero empuja mucho. También manda a volar cuerpos y devuelve la dinamita.
- Dinamita (G): explota a los 2,3 segundos y rebota. Empiezas con una y cada caja de munición da otra, hasta tres. A ti también te hiere, la mitad.
- Los bidones rojos explotan si les disparas y vuelven a salir a los 26 segundos.
- Quien va en cabeza lleva corona. Quien se la quita recupera 50 de vida y gana una dinamita.
- Cada poco aparece un objeto especial, que dura 14 segundos: Furia (daño doble), Turbo (corres y saltas más) o Fantasma (casi invisible).
- Bailar (B) no sirve para nada. Te pueden disparar.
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

- E cambia tu arma por la que tienes al lado. La 4 o la rueda la sacan.
- X la lanza y hace daño. Cuando se vacía, basta con hacer clic.
- Al morir, tu arma cae al suelo si le queda munición. Las del mapa vuelven a salir a los 20 segundos.

## Modos

Además del normal («Todos contra todos») hay siete. «Sorpresa» elige uno de ellos al azar.

| Modo | Qué cambia |
| --- | --- |
| Gravedad lunar | Se salta mucho más y los cuerpos flotan |
| Cabezones | Cabezas enormes, más fáciles de acertar |
| A puño limpio | Sin armas ni dinamita: puñetazos y patadas |
| Lluvia de dinamita | La dinamita se repone sola |
| Hora punta (en la oficina, Cortes de luz; en el barrio, Niebla cerrada) | Pasan metros sin parar, la luz se va una y otra vez, o la niebla vuelve sin descanso |
| Un solo tiro | Cualquier bala mata |
| Desarmados | Se empieza con los puños y solo valen las armas del suelo |

## Cómo está hecho

- `shared/`: reglas, mapas (`shared/maps/`) y colisiones, comunes al servidor y al navegador.
- `server/`: el servidor decide vida, munición, impactos, metro y rondas; compensa la latencia y rechaza teletransportes.
- `public/js/ragdoll.js`: los cuerpos con física. Cada navegador calcula los suyos, así que pueden caer distinto en cada pantalla; no afecta a las reglas.
- `public/`: el juego (three.js, sin compilación). Las texturas de los mapas se generan por código y la luz se calcula al cargar.
- `public/js/arsenal.js`: modelos de las armas del suelo, hechos por código.
- `tools/build-models.mjs` (`npm run build:models`): convierte los GLB de `source-models/` y les calcula un esqueleto.
- `tools/process-sounds.mjs`: recorta y normaliza las tomas de `source-sounds/`.
- `npm test`: pruebas de reglas, armas, mapas y votación, y una ronda corta con dos clientes por red.

## Créditos y licencias

- [«Characters PSX»](https://sketchfab.com/3d-models/characters-psx-d940162487c3493b9e203d624fdd763a), de Elbolillo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adaptados. La licencia obliga a mantener esta atribución, que también aparece en el menú del juego.
- «PSX Revolver», de Timnuts, y «PSX Double Barrel Shotgun», de Charckes: licencia estándar de Sketchfab. Se pueden usar dentro del juego, pero no redistribuir los modelos sueltos, así que sus GLB originales no están en el repositorio. Solo hacen falta para repetir `npm run build:models`: descárgalos de Sketchfab y ponlos en `source-models/` como `psx_revolver.glb` y `psx_double_barrel_shotgun.glb`.
- Sonidos y megafonía creados con ElevenLabs.
- Tipografías VT323 y Silkscreen (OFL). Motor: three.js (MIT).
