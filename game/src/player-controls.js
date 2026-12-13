// player-controls.js — WASD / arrow keys plus click-a-tile auto-walking.

import { DIRECTIONS } from './maze-generator.js';

const KEY_TO_DIRECTION = {
  ArrowUp: DIRECTIONS[0], KeyW: DIRECTIONS[0],
  ArrowRight: DIRECTIONS[1], KeyD: DIRECTIONS[1],
  ArrowDown: DIRECTIONS[2], KeyS: DIRECTIONS[2],
  ArrowLeft: DIRECTIONS[3], KeyA: DIRECTIONS[3],
};

export function directionForKey(code) {
  return KEY_TO_DIRECTION[code] || null;
}

export function attachKeyboardControls(handlers) {
  const held = new Set();
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'KeyP') {
      event.preventDefault();
      handlers.onPauseToggle();
      return;
    }
    if (event.code === 'KeyR') { handlers.onRestart(); return; }
    if (event.code === 'KeyM') { handlers.onMuteToggle(); return; }
    if (event.code === 'KeyF') { handlers.onFlare(); return; }
    const dir = directionForKey(event.code);
    if (dir) {
      event.preventDefault();
      held.add(dir.name);
      handlers.onDirectionHeld(dir);
    }
  });
  window.addEventListener('keyup', (event) => {
    const dir = directionForKey(event.code);
    if (dir) {
      held.delete(dir.name);
      handlers.onDirectionReleased(dir, held);
    }
  });
  return held;
}

export function tileFromClick(canvas, event, maze, boardGeometry) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (event.clientX - rect.left) * scaleX;
  const py = (event.clientY - rect.top) * scaleY;
  const x = Math.floor((px - boardGeometry.offsetX) / boardGeometry.tile);
  const y = Math.floor((py - boardGeometry.offsetY) / boardGeometry.tile);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}
