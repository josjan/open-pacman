# SPEC 02 — Salida de fantasmas del penal

> **Estado:** Aprobado
> **Depende de:** SPEC 01
> **Fecha:** 2026-07-30
> **Objetivo:** Añadir lógica de salida del penal para que los 4 fantasmas naveguen hacia la puerta (fila 12, cols 13–14) y salgan al mapa antes de activar su IA normal.

## Scope

**In:**

- Lógica de salida del penal: los fantasmas navegan en línea recta hacia la puerta (fila 12, cols 13–14) y salen al mapa.
- Cambio de coordenada de Clyde: de `{x:13, y:15}` a `{x:13, y:14}` (misma fila que los demás).
- Nuevo campo `pen: boolean` en cada fantasma, inicializado en `true`.
- Mientras `pen === true`, el fantasma ignora `decideGhost()` y usa una función `exitPen()` que lo guía hacia la salida.
- Una vez que el fantasma pasa la fila de la puerta (`y < 12`), `pen` pasa a `false` y comienza a usar su IA normal.
- Puerta unidireccional: cuando `pen === false`, la celda de tipo `3` (puerta) se comporta como pared para ese fantasma (no puede re-ingresar al penal).
- Liberación escalonada: al activarse (`active = true`), el fantasma ejecuta `exitPen()` desde su posición inicial.

**Out of scope (specs futuros):**

- Ojos de fantasma volviendo al penal tras ser comido.
- Power pellets / modo asustado.
- Modo scatter.
- Efectos visuales adicionales (animación de salida).

## Data model

### maze.js — Clyde movido a fila 14

```js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'hunter',  name: 'Blinky', color: '#ff0000' },
  { x: 14, y: 14, kind: 'ambusher', name: 'Pinky',  color: '#ffb8ff' },
  { x: 12, y: 14, kind: 'vector',   name: 'Inky',   color: '#00ffff' },
  { x: 13, y: 14, kind: 'shy',      name: 'Clyde',  color: '#ffb852' }, // antes y:15
];
```

### game.js — nuevo campo pen en createGame()

```js
ghosts: GHOST_STARTS.map( ( g, i ) => ( {
  x: g.x,
  y: g.y,
  dir: 'up',
  speed: GHOST_SPEED,
  kind: g.kind,
  name: g.name,
  active: i === 0,
  pen: true,          // ← nuevo: dentro del penal
} ) ),
```

### game.js — nueva función exitPen()

```js
function exitPen( game, g ) {
  // Si ya salió del penal, marcar y salir
  if ( g.y < 12 ) {
    g.pen = false;
    return;
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );

    const doorCols = [ 13, 14 ];

    // Si está en una columna de puerta, subir
    if ( doorCols.includes( Math.round( g.x ) ) ) {
      if ( canMove( game.grid, g.x, g.y, 'up', 'ghost' ) ) {
        g.dir = 'up';
        return;
      }
    }

    // Si no está en columna de puerta, moverse horizontalmente hacia la más cercana
    const targetCol = Math.round( g.x ) <= 13 ? 13 : 14;
    if ( Math.round( g.x ) < targetCol && canMove( game.grid, g.x, g.y, 'right', 'ghost' ) ) {
      g.dir = 'right';
      return;
    }
    if ( Math.round( g.x ) > targetCol && canMove( game.grid, g.x, g.y, 'left', 'ghost' ) ) {
      g.dir = 'left';
      return;
    }

    // Último recurso: subir si es posible
    if ( canMove( game.grid, g.x, g.y, 'up', 'ghost' ) ) {
      g.dir = 'up';
      return;
    }
  }
}
```

### isWall() — puerta unidireccional

```js
function isWall( grid, x, y, actor, ghost ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  // Fantasma fuera del penal: la puerta es pared
  if ( v === 3 && actor === 'ghost' && ghost && !ghost.pen ) return true;
  return false;
}
```

Se pasa el ghost opcional a `isWall` y `canMove` para esta verificación.

## Implementation plan

1. **maze.js**: Cambiar `y: 15` a `y: 14` en la entrada de Clyde en `GHOST_STARTS`.

2. **game.js — createGame()**: Agregar `pen: true` a cada objeto fantasma en el `map`.

3. **game.js — isWall()**: Modificar la firma para aceptar `ghost` opcional. Agregar condición: si `v === 3 && actor === 'ghost' && ghost && !ghost.pen` → es pared.

4. **game.js — canMove()**: Pasar `ghost` como 5to argumento a `isWall()`. Actualizar la firma para aceptarlo y propagarlo.

5. **game.js — exitPen()**: Implementar la función nueva según el data model.

6. **game.js — moveGhost()**: Al inicio, si `g.pen === true`, llamar `exitPen( game, g )` y retornar (no ejecutar `decideGhost()`).

7. **game.js — resetPositions()**: Agregar `g.pen = true` en el `forEach` de reinicio.

## Acceptance criteria

- [ ] Clyde aparece en `{x:13, y:14}` en lugar de `{x:13, y:15}`.
- [ ] Al iniciar la partida, los 4 fantasmas tienen `pen: true`.
- [ ] Blinky (activo desde el inicio) comienza a subir hacia la puerta inmediatamente.
- [ ] Inky (x:12) se mueve primero a la derecha (x:13 o 14) antes de subir.
- [ ] Cada fantasma pasa por la puerta (fila 12, cols 13–14) y continúa hacia arriba.
- [ ] Una vez que un fantasma cruza `y < 12`, su `pen` cambia a `false` y empieza a usar `decideGhost()`.
- [ ] Un fantasma con `pen: false` no puede atravesar la puerta de vuelta al penal (celda tipo 3 le es pared).
- [ ] El juego carga sin errores en la consola.
- [ ] No hay cambios en el comportamiento de Pac-Man ni en el laberinto.

## Decisions

- **Sí:** Lógica `exitPen()` separada de `decideGhost()`. Más fácil de entender y debuggear que mezclar la lógica de salida en la IA.
- **Sí:** Puerta unidireccional vía `isWall()` con flag `ghost.pen`. Simple y no requiere estado adicional.
- **Sí:** Clyde movido a fila 14. Simplifica la lógica de salida (todos parten de la misma fila) y no afecta el gameplay.
- **No:** Ruta dura (hardcoded waypoints). La aproximación "subir hasta la puerta, luego salir" es más robusta y se adapta si cambia el mapa.
- **No:** Animación de "bob" dentro del penal. Se queda quieto hasta liberarse (consistente con SPEC 01).

## Risks

| Risk | Mitigation |
|---|---|
| Inky en x:12 no encuentra camino porque pared en (13,12) bloquea subida directa | `exitPen()` mueve primero a x:13 o x:14 horizontalmente, luego sube. Ya cubierto. |
| Fantasma se desalinea y no reconoce estar en columna de puerta | `exitPen()` usa `Math.round(g.x)` y `aligned()` antes de decidir. |
| Release timer (90 frames) coincide con medio movimiento y el ghost queda en posición no alineada | `exitPen()` solo cambia dirección cuando `aligned()`, así que espera a la siguiente alineación. |

## What is **not** in this spec

- Ojos de fantasma volviendo al penal tras ser comido.
- Power pellets / modo asustado.
- Modo scatter.
- Efectos visuales adicionales (animación de salida).
