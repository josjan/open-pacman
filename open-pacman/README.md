# Pac-Man

Juego de Pac-Man hecho con JavaScript vanilla. Sin frameworks, sin bundlers, sin dependencias.

## Cómo ejecutar

Abrir `src/index.html` en cualquier navegador. No se necesita servidor.

## Controles

Flechas del teclado (← → ↑ ↓) para mover a Pac-Man.

## Tecnologías

- HTML5 Canvas
- CSS3
- JavaScript (Vanilla, ES6+)

## Estructura

```
src/
├── index.html       # Punto de entrada
├── css/style.css    # Estilos
└── js/
    ├── maze.js      # Datos del laberinto
    ├── game.js      # Estado y reglas del juego
    ├── render.js    # Dibujado en canvas
    └── main.js      # Bucle principal, teclado, pantallas
```

Los scripts se cargan en orden: `maze.js` → `game.js` → `render.js` → `main.js`.

## Enfoque de desarrollo

Spec-Driven Development. Primero se escribe la especificación, luego se implementa.
