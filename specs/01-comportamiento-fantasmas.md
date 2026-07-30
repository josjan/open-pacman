# SPEC 01 — Comportamiento de los 4 fantasmas

> **Estado:** Aprobado
> **Depende de:** Ninguna
> **Fecha:** 2026-07-30
> **Objetivo:** Añadir 4 fantasmas al juego de Pac-Man, cada uno con una estrategia de movimiento distinta, colores clásicos y liberación escalonada desde la casa de fantasmas.

## Scope

**In:**

- 4 fantasmas con comportamientos clásicos: Blinky (cazador directo), Pinky (emboscador 4 celdas adelante), Inky (vector usando Blinky + Pac-Man), Clyde (tímido: persigue lejos, huye cerca).
- Asignación de colores clásicos: rojo (#ff0000), rosa (#ffb8ff), cian (#00ffff), naranja (#ffb852).
- Todos los fantasmas arrancan dentro del penal con posiciones fijas.
- Liberación escalonada: se libera un fantasma cada ~90 frames (1.5 s a 60 fps). Orden: Blinky → Pinky → Inky → Clyde.
- Pinky incluye el bug clásico: cuando Pac-Man va hacia arriba, apunta 4 arriba + 4 izquierda.
- Todos los fantasmas se mueven a la misma velocidad (GHOST_SPEED = 0.1).
- Los fantasmas inactivos permanecen quietos en su posición dentro del penal.

**Out of scope (specs futuros):**

- Power pellets y modo asustado (frightened).
- Modo scatter (alternar entre persecución e ir a una esquina).
- Ojos de fantasma volviendo al penal tras ser comido.
- Movimiento de "bob" dentro del penal (sube y baja). Los inactivos se quedan quietos.
- Niveles con dificultad progresiva.
- Efectos visuales adicionales.

## Data model

### maze.js — GHOST_STARTS ampliado

```js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'hunter',  name: 'Blinky', color: '#ff0000' },
  { x: 14, y: 14, kind: 'ambusher', name: 'Pinky',  color: '#ffb8ff' },
  { x: 12, y: 14, kind: 'vector',   name: 'Inky',   color: '#00ffff' },
  { x: 13, y: 15, kind: 'shy',      name: 'Clyde',  color: '#ffb852' },
];
```

### game.js — nuevo estado en createGame()

```js
{
  // ...campos existentes
  ghostsReleased: 0,       // cuántos fantasmas se han liberado
  releaseTimer: 0,         // frames acumulados desde la última liberación

  ghosts: GHOST_STARTS.map( ( g, i ) => ( {
    x: g.x,
    y: g.y,
    dir: 'up',
    speed: GHOST_SPEED,
    kind: g.kind,
    name: g.name,
    active: i === 0,       // solo Blinky activo al inicio
  } ) ),
}
```

### Nuevos kinds de comportamiento

| kind       | Estrategia |
|------------|------------|
| `hunter`   | Apunta directo a la celda de Pac-Man (existente). |
| `ambusher` | Apunta 4 celdas adelante de Pac-Man según su dirección. Incluye bug: si Pac-Man mira arriba, target = 4 arriba + 4 izquierda. |
| `vector`   | Target = (Pac-Man + 2 adelante) × 2 − posición de Blinky (hunter). Si Blinky no existe, cae a hunter. |
| `shy`      | Si distancia Manhattan > 8, persigue como hunter. Si ≤ 8, target = esquina inferior-izquierda (x: 0, y: 27). |

## Implementation plan

1. **Ampliar GHOST_STARTS en maze.js**: Reemplazar el array de 2 entradas por 4 entradas con `kind`, `name` y `color`. Agregar `window.GHOST_STARTS`.

2. **Añadir estado de liberación en game.js — createGame()**: Agregar campos `ghostsReleased`, `releaseTimer` y `active: i === 0` a cada fantasma.

3. **Añadir lógica de liberación en game.js — update()**: Al inicio de `update()`, incrementar `releaseTimer`. Cuando alcance ~90 frames y queden fantasmas inactivos, activar el siguiente, incrementar `ghostsReleased` y reiniciar `releaseTimer`. Solo los fantasmas con `active === true` participan en `moveGhost()`.

4. **Agregar comportamiento 'ambusher' en decideGhost()**: Si `g.kind === 'ambusher'`, calcular target = celda 4 pasos adelante de Pac-Man en su dirección actual. Si Pac-Man mira `'up'`, el target es 4 arriba + 4 izquierda (bug clásico).

5. **Agregar comportamiento 'vector' en decideGhost()**: Si `g.kind === 'vector'`, localizar al fantasma `'hunter'` (Blinky) en `game.ghosts`. Calcular target = (pacmanPos + 2_ahead) × 2 − blinkyPos. Si no encuentra a Blinky, usar comportamiento hunter.

6. **Agregar comportamiento 'shy' en decideGhost()**: Si `g.kind === 'shy'`, calcular distancia Manhattan a Pac-Man redondeado. Si > 8, perseguir como hunter. Si ≤ 8, target = {x: 0, y: 27}.

7. **Reordenar GHOST_COLORS en render.js**: Ajustar el array de colores para que coincida con el orden de GHOST_STARTS: `[ '#ff0000', '#ffb8ff', '#00ffff', '#ffb852' ]`.

## Acceptance criteria

- [ ] El juego carga sin errores en la consola.
- [ ] Aparecen 4 fantasmas en el penal al iniciar la partida.
- [ ] Blinky está activo desde el inicio; Pinky sale a los ~1.5 s; Inky a los ~3 s; Clyde a los ~4.5 s.
- [ ] Blinky persigue directamente a Pac-Man por distancia Manhattan mínima.
- [ ] Pinky apunta 4 celdas adelante de Pac-Man; al ir arriba, apunta 4 arriba + 4 izquierda.
- [ ] Inky usa la posición de Blinky más Pac-Man para calcular su target.
- [ ] Clyde persigue cuando está a >8 celdas de Pac-Man y va a su esquina cuando está a ≤8.
- [ ] Todos los fantasmas se mueven a la misma velocidad (0.1 celdas/frame).
- [ ] Los colores de los fantasmas coinciden con los clásicos (rojo, rosa, cian, naranja).
- [ ] No hay errores de wrap en el túnel (fila 14) con 4 fantasmas.

## Decisions

- **Sí:** Nombres y colores clásicos. Reconocibles al instante, sin necesidad de inventar.
- **Sí:** Liberación escalonada por tiempo fijo (1.5 s). Simple y evita depender de puntos comidos.
- **Sí:** Bug de Pinky incluido. Es parte del comportamiento clásico esperado.
- **Sí:** Inky usa la posición de Blinky como referencia directa. Es la implementación más fiel al original.
- **No:** Modo scatter. Se pospone al spec de power-pellets, donde tendrá más sentido.
- **No:** Power pellets / frightened mode. Va en otro spec.
- **No:** Dificultad progresiva por nivel. Se pospone.
- **No:** Movimiento "bob" dentro del penal. Simplificación aceptada.

## What is **not** in this spec

- Power pellets y modo asustado.
- Modo scatter.
- Ojos de fantasma volviendo al penal.
- Movimiento de "bob" dentro del penal.
- Niveles con velocidad progresiva.
