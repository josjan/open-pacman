# SPEC 03 — Power Pellets y modo asustado

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-07-30
> **Objetivo:** Añadir Power Pellets al laberinto que al ser comidos pongan a los fantasmas en modo asustado, permitiendo a Pac-Man comerlos y enviar sus ojos de regreso al penal.

## Scope

**In:**

- 4 Power Pellets en las posiciones clásicas: (1,3), (26,3), (1,23), (26,23).
- Valor de grid `4` para Power Pellet (consistente con `0` vacío, `1` pared, `2` dot, `3` puerta).
- Al comer un Power Pellet: +50 puntos, se activa modo asustado durante 6 segundos (360 frames a 60 fps).
- Durante el modo asustado, los fantasmas activos (fuera del penal y no comidos) se vuelven azules, invierten su dirección y se mueven a velocidad reducida (GHOST_FRIGHTENED_SPEED = 0.05).
- IA asustada: en intersecciones, el fantasma elige una dirección aleatoria (nunca la opuesta a la actual, salvo callejón sin salida).
- Parpadeo: durante los últimos 2 segundos (120 frames) del modo asustado, los fantasmas parpadean entre azul y blanco cada 8 frames.
- Al comer un fantasma asustado: secuencia de puntos 200 → 400 → 800 → 1600 (se duplica con cada fantasma comido durante el mismo Power Pellet).
- Los ojos del fantasma comido vuelan al penal a 2× velocidad (EYES_SPEED = 0.2), ignorando paredes.
- Al llegar al penal (y < 12), el fantasma se reinicia con `pen: true`, `frightened: false`, `eaten: false` y reutiliza `exitPen()` para salir.
- Comer otro Power Pellet mientras el modo asustado está activo reinicia el temporizador a 360 frames y resetea la secuencia de puntos a 200.
- Representación visual: Power Pellets se dibujan como círculos grandes (radio 6) con pulso animado.

**Out of scope (specs futuros):**

- Modo scatter (alternar persecución / ir a esquina). Se pospone.
- Dificultad progresiva (reducir duración del modo asustado por nivel).
- Efectos de sonido.
- Animación de "bob" dentro del penal (ya excluida en SPEC 01).
- Niveles adicionales o cambios en el laberinto.

## Data model

### maze.js — nuevo carácter `'O'` y constante

```js
function parseTile( ch ) {
  if ( ch === '#' ) return 1;
  if ( ch === '.' ) return 2;
  if ( ch === '-' ) return 3;
  if ( ch === 'O' ) return 4; // Power Pellet
  return 0;
}

const POWER_PELLET_POSITIONS = [
  { x: 1, y: 3 },
  { x: 26, y: 3 },
  { x: 1, y: 23 },
  { x: 26, y: 23 },
];
```

En MAZE_STR, cambiar los 4 dots de esas posiciones de `'.'` a `'O'`:
- Fila 3 (`'#.####.#####.##.#####.####.#'`): col 1 y col 26 → `'O'`.
- Fila 23 (`'#...##................##...#'`): col 1 y col 26 → `'O'`.

Exportar `window.POWER_PELLET_POSITIONS`.

### game.js — nuevas constantes

```js
const GHOST_FRIGHTENED_SPEED = 0.05; // mitad de GHOST_SPEED (0.1)
const EYES_SPEED = 0.2;              // 2× GHOST_SPEED
const POWER_PELLET_SCORE = 50;
const FRIGHTENED_DURATION = 360;     // frames (6 s a 60 fps)
const FLASH_START = 120;             // frames restantes para empezar a parpadear
const GHOST_EAT_BASE = 200;
```

### game.js — createGame() — nuevo estado

```js
{
  // ... campos existentes
  frightenedTimer: 0,
  ghostEatScore: GHOST_EAT_BASE,

  ghosts: GHOST_STARTS.map( ( g, i ) => ( {
    // ... campos existentes
    frightened: false,
    eaten: false,
  } ) ),
}
```

Al contar dots para `dotsRemaining`, incluir `v === 4`.

### game.js — movePacman() — comer Power Pellet

```js
if ( grid[ p.y ][ p.x ] === 2 ) {
  grid[ p.y ][ p.x ] = 0;
  game.score += 10;
  game.dotsRemaining--;
}
// Nuevo: Power Pellet
if ( grid[ p.y ][ p.x ] === 4 ) {
  grid[ p.y ][ p.x ] = 0;
  game.score += POWER_PELLET_SCORE;
  game.dotsRemaining--;
  game.frightenedTimer = FRIGHTENED_DURATION;
  game.ghostEatScore = GHOST_EAT_BASE;
  // Invertir dirección de fantasmas activos asustables
  game.ghosts.forEach( ( g ) => {
    if ( g.active && !g.eaten && !g.pen ) {
      g.dir = OPPOSITE[ g.dir ];
    }
  } );
}
```

### game.js — update() — gestión del timer

```js
// En update(), antes de movePacman() o después de la liberación:
if ( game.frightenedTimer > 0 ) {
  game.frightenedTimer--;
  game.ghosts.forEach( ( g ) => {
    if ( g.active && !g.eaten ) g.frightened = true;
  } );
} else {
  game.ghosts.forEach( ( g ) => { g.frightened = false; } );
}
```

### game.js — decideGhost() — IA asustada

Cuando `g.frightened`, elegir dirección aleatoria en intersecciones (sin incluir opuesto). Si solo hay una salida (callejón), permitir giro de 180 (misma lógica existente).

```js
if ( g.frightened ) {
  const idx = Math.floor( Math.random() * choices.length );
  g.dir = choices[ idx ];
  return;
}
```

### game.js — moveGhost() — ojos (eaten)

```js
if ( g.eaten ) {
  // Mover ojos hacia el penal ignorando paredes
  const target = { x: 13, y: 11 };
  const dx = target.x - g.x;
  const dy = target.y - g.y;
  if ( Math.abs( dx ) > 0.01 ) {
    g.dir = dx > 0 ? 'right' : 'left';
  } else if ( Math.abs( dy ) > 0.01 ) {
    g.dir = dy > 0 ? 'down' : 'up';
  }
  // Si ya llegó al penal, resetear
  if ( g.y < 12 && aligned( g.x ) && aligned( g.y ) ) {
    g.eaten = false;
    g.frightened = false;
    g.pen = true;
    g.x = GHOST_STARTS[ game.ghosts.indexOf( g ) ].x;
    g.y = GHOST_STARTS[ game.ghosts.indexOf( g ) ].y;
    g.dir = 'up';
    return;
  }
  // Avanzar a velocidad de ojos
  const d = DIRS[ g.dir ];
  g.x += d.x * EYES_SPEED;
  g.y += d.y * EYES_SPEED;
  wrapTunnel( g, width );
  return; // no ejecutar decideGhost() ni colisiones
}
```

### game.js — update() — colisión Pac-Man / fantasma

Reemplazar el bloque actual de colisiones:

```js
for ( const g of game.ghosts ) {
  if ( !g.active || g.eaten ) continue;
  if ( collides( game.pacman, g ) ) {
    if ( g.frightened ) {
      // Comer fantasma
      g.eaten = true;
      game.score += game.ghostEatScore;
      game.ghostEatScore *= 2;
    } else {
      // Perder vida
      game.lives--;
      if ( game.lives <= 0 ) {
        game.state = 'lost';
        return;
      }
      resetPositions( game );
      break;
    }
  }
}
```

### game.js — resetPositions() — reiniciar estado por muerte

Agregar al forEach de ghosts:
```js
g.frightened = false;
g.eaten = false;
```
Y en el padre: `game.frightenedTimer = 0;`

### render.js — drawPowerPellets()

```js
function drawPowerPellets( ctx, grid, frame ) {
  ctx.fillStyle = DOT_COLOR; // mismo color que dots
  for ( let y = 0; y < grid.length; y++ ) {
    for ( let x = 0; x < grid[ 0 ].length; x++ ) {
      if ( grid[ y ][ x ] !== 4 ) continue;
      const { cx, cy } = cellCenter( x, y );
      // Pulso: radio varía entre 5 y 7 según el frame
      const pulse = 6 + Math.sin( frame * 0.08 ) * 1;
      ctx.beginPath();
      ctx.arc( cx, cy, pulse, 0, Math.PI * 2 );
      ctx.fill();
    }
  }
}
```

### render.js — drawGhost() — modo asustado y ojos

Modificar la firma: `drawGhost( ctx, g, color, frame )`.

- Si `g.eaten`: dibujar solo ojos (misma lógica de ojos actual, sin cuerpo).
- Si `g.frightened`:
  - Si `game.frightenedTimer < FLASH_START` y el frame actual tiene parpadeo activo (ej. `Math.floor( frame / 8 ) % 2 === 0`), color = blanco `'#fff'`.
  - Sino, color = azul asustado `'#2121ff'` (mismo que paredes).
  - Dibujar cuerpo azul/blanco y ojos (sin pupila o pupilas pequeñas).
- Caso normal: mismo código actual.

### render.js — draw() — nuevo orden

```js
drawWalls( ctx, grid );
drawDoor( ctx, grid );
drawDots( ctx, grid );
drawPowerPellets( ctx, grid, frame ); // ← nuevo
drawPacman( ctx, game.pacman, frame );
game.ghosts.forEach( ( g, i ) => drawGhost( ctx, g, GHOST_COLORS[ i ] || '#ff0000', frame ) );
drawHUD( ctx, game, W );
```

## Implementation plan

1. **maze.js — parseTile() y MAZE_STR**: Agregar `'O'` → `4` en parseTile. Cambiar los 4 dots de las posiciones Power Pellet a `'O'` en MAZE_STR. Exportar `window.POWER_PELLET_POSITIONS`.

2. **game.js — constantes y createGame()**: Agregar constantes `GHOST_FRIGHTENED_SPEED`, `EYES_SPEED`, `POWER_PELLET_SCORE`, `FRIGHTENED_DURATION`, `FLASH_START`, `GHOST_EAT_BASE`. En createGame(), agregar `frightenedTimer: 0`, `ghostEatScore: GHOST_EAT_BASE` y `frightened: false`, `eaten: false` a cada ghost. Contar `v === 4` en dotsRemaining.

3. **game.js — movePacman()**: Agregar bloque `if ( grid[ p.y ][ p.x ] === 4 )` que limpia la celda, suma 50 pts, inicia `frightenedTimer`, resetea `ghostEatScore` y revierte dirección de fantasmas activos no comidos fuera del penal.

4. **game.js — frightened timer en update()**: Decrementar `frightenedTimer`. Si > 0, marcar `g.frightened = true` en ghosts activos no comidos. Si llega a 0, marcar `g.frightened = false`.

5. **game.js — decideGhost()**: Insertar bloque early-return: si `g.frightened`, elegir dirección aleatoria de `choices`.

6. **game.js — moveGhost()**: Insertar bloque early-return para `g.eaten`: mover ojos hacia penal ignorando paredes. Al llegar (y < 12), resetear ghost con `pen: true`.

7. **game.js — colisión update()**: Reemplazar el bucle de colisiones para distinguir: `g.frightened` → comer fantasma (sumar ghostEatScore, duplicar); si no → perder vida. Saltar ghosts con `g.eaten`.

8. **game.js — resetPositions()**: Agregar `g.frightened = false`, `g.eaten = false` y `game.frightenedTimer = 0`.

9. **render.js — drawPowerPellets()**: Nueva función que dibuja círculos grandes (radio 6 con pulso) en celdas `=== 4`. Llamar desde `draw()`.

10. **render.js — drawGhost()**: Modificar para aceptar `frame`. Si `g.eaten`, dibujar solo ojos. Si `g.frightened`, color azul (`#2121ff`) con parpadeo a blanco cuando `frightenedTimer < FLASH_START`. Ojos con pupila pequeña o sin pupila en modo asustado.

## Acceptance criteria

- [ ] El juego carga sin errores en la consola.
- [ ] Aparecen 4 Power Pellets en las posiciones (1,3), (26,3), (1,23), (26,23). Son visualmente más grandes que los dots normales y tienen pulso.
- [ ] Al comer un Power Pellet, Pac-Man gana 50 puntos y los fantasmas activos se vuelven azules e invierten su dirección.
- [ ] Los fantasmas asustados se mueven a la mitad de velocidad (0.05) y eligen dirección aleatoria en intersecciones.
- [ ] El modo asustado dura exactamente 6 segundos (360 frames).
- [ ] En los últimos 2 segundos, los fantasmas parpadean entre azul y blanco cada ~8 frames.
- [ ] Al colisionar con un fantasma asustado, el fantasma se convierte en ojos y otorga puntos (200, luego 400, 800, 1600).
- [ ] Los ojos vuelan al penal a 2× velocidad ignorando paredes.
- [ ] Al llegar al penal, el fantasma reaparece con `pen: true` y sale por `exitPen()` normalmente.
- [ ] Comer otro Power Pellet mientras el modo asustado está activo reinicia el timer a 360 frames y resetea la secuencia de puntos a 200.
- [ ] Si un fantasma no asustado toca a Pac-Man, pierde una vida y se reinician posiciones (comportamiento existente).
- [ ] Los fantasmas dentro del penal o no liberados no se ven afectados por el modo asustado.
- [ ] Al reiniciar tras perder una vida, el temporizador de asustado se resetea a 0.
- [ ] Al comer todos los dots y power pellets, el estado cambia a `'won'`.

## Decisions

- **Sí:** Power Pellet como valor de grid `4`. Es simple, extensible y consistente con la convención actual.
- **Sí:** Ojos vuelan ignorando paredes. Es fiel al original y evita bugs de navegación en el penal.
- **Sí:** Ojos reusan `exitPen()` al salir del penal. Aprovecha la lógica ya implementada en SPEC 02.
- **Sí:** Secuencia 200/400/800/1600. Es la secuencia clásica y da incentivo para comer múltiples fantasmas.
- **Sí:** Velocidad reducida 0.05 para asustados. Hace más fácil comer fantasmas sin ser trivial.
- **Sí:** Parpadeo últimos 2 segundos. Señal clara de que el modo está por terminar.
- **No:** Modo scatter. Se pospone a futuro spec. Separar scatter de frightened evita acoplar dos mecánicas distintas.
- **No:** Dificultad progresiva (reducir duración por nivel). Va en un spec de niveles cuando exista.
- **No:** Efectos de sonido. Se añadirían en un spec de audio global.

## Risks

| Risk | Mitigation |
|---|---|
| Ojos se quedan atascados fuera del penal si la posición target no es accesible | Los ojos ignoran paredes, siempre llegan. El reset ocurre al cruzar `y < 12`. |
| Power Pellet en (1,23) muy cerca de Pac-Man al inicio | Es así en el original. Pac-Man puede comerlo inmediatamente y vaciar el penal antes de la liberación escalonada. Es comportamiento esperado. |
| `ghostEatScore` se resetea al comer otro Power Pellet mientras hay fantasmas comidos activos | Es el comportamiento clásico: la secuencia se reinicia con cada Power Pellet, independientemente de ojos en tránsito. |

## What is **not** in this spec

- Modo scatter.
- Dificultad progresiva por nivel.
- Efectos de sonido.
- Niveles adicionales.
- Animación "bob" dentro del penal.
