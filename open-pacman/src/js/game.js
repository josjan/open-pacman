// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame
const GHOST_FRIGHTENED_SPEED = 0.05;
const EYES_SPEED = 0.2;
const POWER_PELLET_SCORE = 50;
const FRIGHTENED_DURATION = 360; // frames (6 s a 60 fps)
const FLASH_START = 120;         // frames restantes para empezar a parpadear
const GHOST_EAT_BASE = 200;

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 || v === 4 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    frightenedTimer: 0,
    ghostEatScore: GHOST_EAT_BASE,
    grid,
    ghostsReleased: 0,
    releaseTimer: 0,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g, i ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEED,
      kind: g.kind,
      name: g.name,
      active: i === 0,
      pen: true,
      frightened: false,
      eaten: false,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor, ghost ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  if ( v === 3 && actor === 'ghost' && ghost && !ghost.pen ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor, ghost ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor, ghost );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Comer Power Pellet.
    if ( grid[ p.y ][ p.x ] === 4 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += POWER_PELLET_SCORE;
      game.dotsRemaining--;
      game.frightenedTimer = FRIGHTENED_DURATION;
      game.ghostEatScore = GHOST_EAT_BASE;
      game.ghosts.forEach( ( g ) => {
        if ( g.active && !g.eaten && !g.pen ) {
          g.dir = OPPOSITE[ g.dir ];
        }
      } );
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function decideGhost( game, g ) {
  const grid = game.grid;
  const p = game.pacman;

  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost', g )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ '' + OPPOSITE[ g.dir ] ];

  // IA asustada: dirección aleatoria
  if ( g.frightened ) {
    const idx = Math.floor( Math.random() * choices.length );
    g.dir = choices[ idx ];
    return;
  }

  const px = Math.round( p.x );
  const py = Math.round( p.y );
  let targetX = px;
  let targetY = py;

  if ( g.kind === 'ambusher' ) {
    const d = DIRS[ p.dir ];
    if ( p.dir === 'up' ) {
      targetX = px - 4;
      targetY = py - 4;
    } else {
      targetX = px + d.x * 4;
      targetY = py + d.y * 4;
    }
  } else if ( g.kind === 'vector' ) {
    const d = DIRS[ p.dir ];
    const aheadX = px + d.x * 2;
    const aheadY = py + d.y * 2;
    const blinky = game.ghosts.find( ( ghost ) => ghost.kind === 'hunter' );
    if ( blinky ) {
      targetX = 2 * aheadX - Math.round( blinky.x );
      targetY = 2 * aheadY - Math.round( blinky.y );
    }
  } else if ( g.kind === 'shy' ) {
    const dist = Math.abs( g.x - px ) + Math.abs( g.y - py );
    if ( dist <= 8 ) {
      targetX = 0;
      targetY = 27;
    }
  }

  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    const nx = g.x + d.x;
    const ny = g.y + d.y;
    const dist = Math.abs( nx - targetX ) + Math.abs( ny - targetY );
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  g.dir = best;
}

function exitPen( game, g ) {
  if ( g.y < 12 ) {
    g.pen = false;
    return;
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );

    const doorCols = [ 13, 14 ];

    if ( doorCols.includes( Math.round( g.x ) ) ) {
      if ( canMove( game.grid, g.x, g.y, 'up', 'ghost', g ) ) {
        g.dir = 'up';
        return;
      }
    }

    const targetCol = Math.round( g.x ) <= 13 ? 13 : 14;
    if ( Math.round( g.x ) < targetCol && canMove( game.grid, g.x, g.y, 'right', 'ghost', g ) ) {
      g.dir = 'right';
      return;
    }
    if ( Math.round( g.x ) > targetCol && canMove( game.grid, g.x, g.y, 'left', 'ghost', g ) ) {
      g.dir = 'left';
      return;
    }

    if ( canMove( game.grid, g.x, g.y, 'up', 'ghost', g ) ) {
      g.dir = 'up';
      return;
    }
  }
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  // Ojos comidos: volar al penal ignorando paredes
  if ( g.eaten ) {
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
      const idx = game.ghosts.indexOf( g );
      g.x = GHOST_STARTS[ idx ].x;
      g.y = GHOST_STARTS[ idx ].y;
      g.dir = 'up';
      g.speed = GHOST_SPEED;
      return;
    }
    const d = DIRS[ g.dir ];
    g.x += d.x * EYES_SPEED;
    g.y += d.y * EYES_SPEED;
    wrapTunnel( g, width );
    return;
  }

  if ( g.pen ) {
    exitPen( game, g );
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    if ( !g.pen ) decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost', g ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.frightenedTimer = 0;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    g.pen = true;
    g.frightened = false;
    g.eaten = false;
    g.speed = GHOST_SPEED;
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  // Liberación escalonada de fantasmas
  game.releaseTimer++;
  if ( game.releaseTimer >= 90 && game.ghostsReleased < game.ghosts.length - 1 ) {
    game.ghostsReleased++;
    game.ghosts[ game.ghostsReleased ].active = true;
    game.releaseTimer = 0;
  }

  // Timer modo asustado
  if ( game.frightenedTimer > 0 ) {
    game.frightenedTimer--;
    game.ghosts.forEach( ( g ) => {
      if ( g.active && !g.eaten && !g.pen ) {
        g.frightened = true;
        g.speed = GHOST_FRIGHTENED_SPEED;
      }
    } );
  } else {
    game.ghosts.forEach( ( g ) => {
      if ( g.frightened ) {
        g.frightened = false;
        g.speed = GHOST_SPEED;
      }
    } );
  }

  movePacman( game );
  game.ghosts.forEach( ( g ) => { if ( g.active ) moveGhost( game, g ); } );

  for ( const g of game.ghosts ) {
    if ( !g.active || g.eaten ) continue;
    if ( collides( game.pacman, g ) ) {
      if ( g.frightened ) {
        g.eaten = true;
        game.score += game.ghostEatScore;
        game.ghostEatScore *= 2;
      } else {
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

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
