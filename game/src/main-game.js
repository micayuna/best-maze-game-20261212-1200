// main-game.js — game state, smooth movement, collisions, penalties,
// power-ups, overlays, campaign progress and deterministic screenshot modes.

import { CAMPAIGN_LEVELS, levelConfigAt, levelTitle } from './levels-campaign.js';
import { DIRECTIONS, generateMaze, cellIndex } from './maze-generator.js';
import { bfsPath, canStep, openNeighbours, shortestRouteLength } from './pathfinding.js';
import { ITEM_SCORES, itemAt, placeTreasureAndHazards, portalAt } from './treasure-items.js';
import { GUARD_STEP_MS, advanceGuard, spawnGuards } from './guards-ai.js';
import { createFog, drawMinimap, exploredPercent, revealAround } from './minimap-fog.js';
import { formatClock, parForRoute, starString, starsForRun, updateHudElements } from './hud-timer.js';
import { TreasureSoundSynth } from './audio-synth.js';
import { attachKeyboardControls, tileFromClick } from './player-controls.js';
import { boardGeometryFor, drawTreasureBoard } from './render-treasure-maze.js';

const boardCanvas = document.getElementById('board');
const boardCtx = boardCanvas.getContext('2d');
const minimapCtx = document.getElementById('minimap').getContext('2d');
const overlayEl = document.getElementById('overlay');
const bannerEl = document.getElementById('banner');
const sound = new TreasureSoundSynth();

const hudEls = {
  time: document.getElementById('hud-time'),
  steps: document.getElementById('hud-steps'),
  runs: document.getElementById('hud-runs'),
  coins: document.getElementById('hud-coins'),
  gems: document.getElementById('hud-gems'),
  score: document.getElementById('hud-score'),
  lives: document.getElementById('hud-lives'),
  key: document.getElementById('hud-key'),
  levelName: document.getElementById('level-name'),
  mapPercent: document.getElementById('map-percent'),
  mapBarFill: document.getElementById('map-bar-fill'),
  parInfo: document.getElementById('par-info'),
  questText: document.getElementById('quest-text'),
  powerSlots: {
    boots: document.getElementById('power-boots'),
    torch: document.getElementById('power-torch'),
    compass: document.getElementById('power-compass'),
    shield: document.getElementById('power-shield'),
  },
};

function loadCampaignProgress() {
  try {
    const raw = window.localStorage.getItem('labirin-harta-karun-progress');
    if (raw) return JSON.parse(raw);
  } catch (error) { /* storage unavailable: play session-only */ }
  return { unlocked: 0, stars: new Array(CAMPAIGN_LEVELS.length).fill(0) };
}

function saveCampaignProgress() {
  try {
    window.localStorage.setItem('labirin-harta-karun-progress', JSON.stringify(state.progress));
  } catch (error) { /* session-only progress is fine */ }
}

const state = {
  levelIndex: 0,
  config: levelConfigAt(0),
  maze: null,
  items: [],
  portals: [],
  guards: [],
  fog: null,
  player: { x: 0, y: 0, px: 0, py: 0, fromX: 0, fromY: 0, moveStartedAt: 0, moving: false },
  facing: { dx: 1, dy: 0 },
  clickPath: [],
  trail: [],
  steps: 0,
  runs: 1,
  coins: 0,
  gems: 0,
  score: 0,
  bankedScore: 0,
  levelScoreGained: 0,
  lives: 3,
  hasKey: false,
  elapsedSeconds: 0,
  timerRunning: false,
  paused: false,
  overlayOpen: false,
  staged: false,
  shieldUp: false,
  powerUntil: { boots: 0, torch: 0, compass: 0, shield: 0 },
  invulnerableUntil: 0,
  portalCooldown: false,
  flareCharges: 3,
  flareUntil: 0,
  objectiveHtml: '',
  par: { parSteps: 0, parSeconds: 0 },
  mapPercent: 0,
  questText: '',
  levelTitle: '',
  nowMs: 0,
  boardGeometry: null,
  progress: loadCampaignProgress(),
  heldDirection: null,
  guardClockMs: 0,
  lastFrameAt: performance.now(),
  bannerTimer: null,
};

function showBanner(text, sticky) {
  bannerEl.textContent = text;
  bannerEl.classList.add('show');
  if (state.bannerTimer) clearTimeout(state.bannerTimer);
  if (!sticky) {
    state.bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), 2600);
  }
}

function hideBanner() {
  bannerEl.classList.remove('show');
}

function refreshQuestText() {
  if (state.config.needsKey && !state.hasKey) {
    state.questText = '🗝️ Find the GOLD KEY, then open the locked golden EXIT door. Watch the red guards!';
  } else if (state.config.needsKey && state.hasKey) {
    state.questText = '🗝️ Key in hand! Reach the golden EXIT door — grab gems on the way for bonus score.';
  } else {
    state.questText = '🚪 Reach the golden EXIT door! Collect coins & gems, dodge guards and spikes.';
  }
}

function fireLanternFlare() {
  if (state.overlayOpen || state.paused || state.flareCharges <= 0) {
    if (state.flareCharges <= 0) showBanner('🏮 Lantern flare empty — find a torch power-up!');
    return;
  }
  state.flareCharges -= 1;
  state.flareUntil = state.nowMs + 900;
  state.timerRunning = true;
  revealAround(state.fog, state.maze, state.player.x, state.player.y, 5);
  state.mapPercent = exploredPercent(state.fog);
  let stunned = 0;
  for (const guard of state.guards) {
    const dist = Math.abs(guard.x - state.player.x) + Math.abs(guard.y - state.player.y);
    if (dist <= 5) { guard.stunnedUntil = state.nowMs + 3200; guard.chasing = false; stunned += 1; }
  }
  sound.playPowerup();
  showBanner(stunned > 0 ? `🏮 Flare! ${stunned} guard${stunned > 1 ? 's' : ''} stunned ⭐` : '🏮 Lantern flare — map revealed!');
}

function refreshObjectiveTracker() {
  const totalCoins = state.items.filter((i) => i.kind === 'coin').length;
  const totalGems = state.items.filter((i) => i.kind === 'gem').length;
  const rows = [];
  if (state.config.needsKey) rows.push([state.hasKey, '🗝️ Gold key']);
  rows.push([state.coins >= Math.ceil(totalCoins / 2), `🪙 Coins ${state.coins}/${totalCoins}`]);
  rows.push([state.gems >= totalGems, `💎 Gems ${state.gems}/${totalGems}`]);
  rows.push([state.mapPercent >= 80, `🗺️ Map ${state.mapPercent}%`]);
  rows.push([false, `🏮 Flare ×${state.flareCharges} (F)`]);
  const html = rows.map(([done, label]) =>
    `<span class="objective${done ? ' done' : ''}">${done ? '✅' : '⬜'} ${label}</span>`).join('');
  if (html !== state.objectiveHtml) {
    state.objectiveHtml = html;
    document.getElementById('objective-row').innerHTML = html;
  }
}

function revealAtPlayer() {
  const radius = state.powerUntil.torch > state.nowMs ? 4 : 2;
  revealAround(state.fog, state.maze, state.player.x, state.player.y, radius);
  state.mapPercent = exploredPercent(state.fog);
}

function computeParRoute() {
  let route = shortestRouteLength(state.maze, state.maze.start, state.maze.exit);
  const keyItem = state.items.find((item) => item.kind === 'key');
  if (state.config.needsKey && keyItem) {
    route = shortestRouteLength(state.maze, state.maze.start, keyItem) +
      shortestRouteLength(state.maze, keyItem, state.maze.exit);
  }
  state.par = parForRoute(Math.max(1, route));
}

function loadLevel(index) {
  state.levelIndex = index;
  state.config = levelConfigAt(index);
  state.levelTitle = levelTitle(index);
  state.maze = generateMaze(state.config);
  const placed = placeTreasureAndHazards(state.maze, state.config);
  state.items = placed.items;
  state.portals = placed.portals;
  state.guards = spawnGuards(state.maze, state.config.guards);
  state.fog = createFog(state.maze.cols, state.maze.rows);
  state.player = {
    x: state.maze.start.x, y: state.maze.start.y,
    px: state.maze.start.x, py: state.maze.start.y,
    fromX: state.maze.start.x, fromY: state.maze.start.y,
    moveStartedAt: 0, moving: false,
  };
  state.facing = { dx: 1, dy: 0 };
  state.clickPath = [];
  state.trail = [{ x: state.player.x, y: state.player.y }];
  state.steps = 0;
  state.coins = 0;
  state.gems = 0;
  state.levelScoreGained = 0;
  state.score = state.bankedScore;
  state.lives = 3;
  state.hasKey = false;
  state.elapsedSeconds = 0;
  state.timerRunning = false;
  state.paused = false;
  state.shieldUp = false;
  state.powerUntil = { boots: 0, torch: 0, compass: 0, shield: 0 };
  state.invulnerableUntil = 0;
  state.portalCooldown = false;
  state.flareCharges = 3;
  state.flareUntil = 0;
  state.guardClockMs = 0;
  computeParRoute();
  revealAtPlayer();
  refreshQuestText();
}

function addScore(points) {
  state.levelScoreGained += points;
  state.score = state.bankedScore + state.levelScoreGained;
}

function loseCoinsAndTime(coinLoss, secondLoss, scoreLoss) {
  const lost = Math.min(state.coins, coinLoss);
  state.coins -= lost;
  state.elapsedSeconds += secondLoss;
  addScore(-Math.min(scoreLoss, state.levelScoreGained));
  return lost;
}

function respawnAtStart(reason) {
  state.player.x = state.maze.start.x;
  state.player.y = state.maze.start.y;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.player.moving = false;
  state.clickPath = [];
  state.invulnerableUntil = state.nowMs + 2600;
  revealAtPlayer();
  showBanner(reason);
}

function loseLife(reason) {
  if (state.shieldUp) {
    state.shieldUp = false;
    state.powerUntil.shield = 0;
    state.invulnerableUntil = state.nowMs + 2600;
    showBanner('🛡️ Shield saved you!');
    sound.playPowerup();
    return;
  }
  state.lives -= 1;
  sound.playHurt();
  if (state.lives <= 0) {
    const lost = loseCoinsAndTime(8, 0, 300);
    showBanner(`💀 Out of lives! Lost ${lost} coins — fresh run, go again!`);
    state.runs += 1;
    const keepRuns = state.runs;
    loadLevel(state.levelIndex);
    state.runs = keepRuns;
    state.timerRunning = true;
    return;
  }
  const lost = loseCoinsAndTime(5, 10, 150);
  respawnAtStart(`${reason} −1 ❤️, −${lost} 🪙, +10s`);
}

function collectItemAtPlayer() {
  const item = itemAt(state.items, state.player.x, state.player.y);
  if (!item) return;
  if (item.kind === 'coin') {
    item.taken = true;
    state.coins += 1;
    addScore(ITEM_SCORES.coin);
    sound.playCoin();
  } else if (item.kind === 'gem') {
    item.taken = true;
    state.gems += 1;
    addScore(ITEM_SCORES.gem);
    sound.playGem();
    showBanner('💎 Gem! +150');
  } else if (item.kind === 'chest') {
    item.taken = true;
    state.coins += 6;
    addScore(ITEM_SCORES.chest);
    sound.playChest();
    showBanner('🧰 Treasure chest! +400, +6 🪙');
  } else if (item.kind === 'key') {
    item.taken = true;
    state.hasKey = true;
    addScore(ITEM_SCORES.key);
    sound.playKey();
    showBanner('🗝️ GOLD KEY found — the EXIT door is open!');
    refreshQuestText();
  } else if (item.kind === 'trap') {
    item.taken = true;
    if (state.shieldUp) {
      state.shieldUp = false;
      state.powerUntil.shield = 0;
      showBanner('🛡️ Shield blocked the spikes!');
      sound.playPowerup();
    } else {
      const lost = loseCoinsAndTime(3, 8, 75);
      sound.playHurt();
      showBanner(`🌵 Spike trap! −${lost} 🪙, +8s`);
    }
  } else if (item.kind === 'boots' || item.kind === 'torch' || item.kind === 'compass') {
    item.taken = true;
    const seconds = item.kind === 'compass' ? 18 : item.kind === 'torch' ? 15 : 12;
    state.powerUntil[item.kind] = state.nowMs + seconds * 1000;
    if (item.kind === 'torch') state.flareCharges = Math.min(5, state.flareCharges + 2);
    sound.playPowerup();
    const labels = { boots: '👟 Speed boots!', torch: '🔦 Torch — map reveals wider!', compass: '🧭 Compass points the way!' };
    showBanner(labels[item.kind]);
    revealAtPlayer();
  } else if (item.kind === 'shield') {
    item.taken = true;
    state.shieldUp = true;
    state.powerUntil.shield = state.nowMs + 60000;
    sound.playPowerup();
    showBanner('🛡️ Shield up — one free save!');
  }
}

function tryPortalTeleport() {
  const portal = portalAt(state.portals, state.player.x, state.player.y);
  if (!portal) {
    state.portalCooldown = false;
    return;
  }
  if (state.portalCooldown) return;
  state.portalCooldown = true;
  state.player.x = portal.pairX;
  state.player.y = portal.pairY;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.player.moving = false;
  state.clickPath = [];
  sound.playPortal();
  showBanner('🌀 Portal! New corridor…');
  revealAtPlayer();
  collectItemAtPlayer();
}

function checkGuardCatch() {
  if (state.invulnerableUntil > state.nowMs || state.overlayOpen) return;
  const catcher = state.guards.find((g) => g.x === state.player.x && g.y === state.player.y);
  if (catcher) loseLife('💂 Caught by a guard!');
}

function checkExitArrival() {
  if (state.player.x !== state.maze.exit.x || state.player.y !== state.maze.exit.y) return;
  if (state.config.needsKey && !state.hasKey) {
    sound.playLocked();
    showBanner('🔒 Locked! Find the gold key first 🗝️');
    return;
  }
  winLevel();
}

function onArriveAtCell() {
  state.steps += 1;
  state.trail.push({ x: state.player.x, y: state.player.y });
  if (state.trail.length > 90) state.trail.shift();
  revealAtPlayer();
  collectItemAtPlayer();
  tryPortalTeleport();
  checkGuardCatch();
  if (!state.overlayOpen) checkExitArrival();
}

function playerSpeedCellsPerSecond() {
  return state.powerUntil.boots > state.nowMs ? 10.5 : 6.8;
}

function beginStepTo(nextX, nextY) {
  state.facing = { dx: Math.sign(nextX - state.player.x), dy: Math.sign(nextY - state.player.y) };
  state.player.fromX = state.player.x;
  state.player.fromY = state.player.y;
  state.player.x = nextX;
  state.player.y = nextY;
  state.player.moveStartedAt = state.nowMs;
  state.player.moving = true;
  state.timerRunning = true;
  sound.playStep();
}

function updatePlayerMovement() {
  const player = state.player;
  if (player.moving) {
    const durationMs = 1000 / playerSpeedCellsPerSecond();
    const t = Math.min(1, (state.nowMs - player.moveStartedAt) / durationMs);
    player.px = player.fromX + (player.x - player.fromX) * t;
    player.py = player.fromY + (player.y - player.fromY) * t;
    if (t >= 1) {
      player.moving = false;
      player.px = player.x;
      player.py = player.y;
      onArriveAtCell();
    }
    return;
  }
  if (state.overlayOpen || state.paused) return;
  if (state.heldDirection) {
    const dir = state.heldDirection;
    if (canStep(state.maze, player.x, player.y, dir)) {
      beginStepTo(player.x + dir.dx, player.y + dir.dy);
    } else {
      state.facing = { dx: dir.dx, dy: dir.dy };
    }
    return;
  }
  if (state.clickPath.length > 0) {
    const next = state.clickPath.shift();
    if (Math.abs(next.x - player.x) + Math.abs(next.y - player.y) === 1) {
      beginStepTo(next.x, next.y);
    } else {
      state.clickPath = [];
    }
  }
}

function updateGuards(deltaMs) {
  if (!state.timerRunning || state.paused || state.overlayOpen) return;
  state.guardClockMs += deltaMs;
  while (state.guardClockMs >= GUARD_STEP_MS) {
    state.guardClockMs -= GUARD_STEP_MS;
    for (const guard of state.guards) {
      if (guard.stunnedUntil > state.nowMs) continue;
      advanceGuard(state.maze, guard, state.player, state.maze.rng, state.nowMs);
    }
    checkGuardCatch();
  }
}

function winLevel() {
  state.timerRunning = false;
  const mapBonus = state.mapPercent * 4;
  const parBonus = Math.max(0, (state.par.parSteps - state.steps)) * 6;
  const lifeBonus = state.lives * 100;
  const bonus = 300 + mapBonus + parBonus + lifeBonus;
  addScore(bonus);
  const stars = starsForRun(state.steps, state.elapsedSeconds, state.par, state.mapPercent);
  state.progress.stars[state.levelIndex] = Math.max(state.progress.stars[state.levelIndex], stars);
  state.progress.unlocked = Math.max(state.progress.unlocked, Math.min(CAMPAIGN_LEVELS.length - 1, state.levelIndex + 1));
  saveCampaignProgress();
  state.bankedScore = state.score;
  sound.playWin();
  showWinOverlay(stars, bonus, mapBonus, parBonus, lifeBonus);
}

function openOverlay(html) {
  overlayEl.innerHTML = html;
  overlayEl.classList.remove('hidden');
  state.overlayOpen = true;
}

function closeOverlay() {
  overlayEl.classList.add('hidden');
  overlayEl.innerHTML = '';
  state.overlayOpen = false;
}

function showWinOverlay(stars, bonus, mapBonus, parBonus, lifeBonus) {
  const isFinal = state.levelIndex >= CAMPAIGN_LEVELS.length - 1;
  openOverlay(`
    <div class="overlay-card">
      <h2>${isFinal ? '👑 CAMPAIGN COMPLETE!' : '🏆 LEVEL COMPLETE!'}</h2>
      <div class="stars">${starString(stars)}</div>
      <p>${state.levelTitle} cleared${isFinal ? ' — the Maze Crown is yours!' : '!'}</p>
      <div class="stat-grid">
        <div class="stat-box"><b>${formatClock(state.elapsedSeconds)}</b><span>TIME</span></div>
        <div class="stat-box"><b>${state.steps}</b><span>STEPS (PAR ${state.par.parSteps})</span></div>
        <div class="stat-box"><b>${state.mapPercent}%</b><span>MAP FILLED</span></div>
        <div class="stat-box"><b>${state.coins} 🪙 ${state.gems} 💎</b><span>TREASURE</span></div>
        <div class="stat-box"><b>+${bonus}</b><span>BONUS</span></div>
        <div class="stat-box"><b>${state.score}</b><span>SCORE</span></div>
      </div>
      <p>Bonus: finish 300 · map +${mapBonus} · under-par +${parBonus} · lives +${lifeBonus}</p>
      ${isFinal ? '' : '<button id="ov-next" type="button">▶ Next Level</button>'}
      <button id="ov-replay" class="secondary" type="button">↻ Replay</button>
      <button id="ov-levels" class="secondary" type="button">🗺 Levels</button>
    </div>`);
  const nextBtn = document.getElementById('ov-next');
  if (nextBtn) nextBtn.addEventListener('click', () => {
    closeOverlay();
    state.runs = 1;
    loadLevel(state.levelIndex + 1);
    showBanner(`🗺️ ${state.levelTitle}`);
  });
  document.getElementById('ov-replay').addEventListener('click', () => {
    closeOverlay();
    state.bankedScore = state.score - state.levelScoreGained;
    state.runs += 1;
    const keepRuns = state.runs;
    loadLevel(state.levelIndex);
    state.runs = keepRuns;
  });
  document.getElementById('ov-levels').addEventListener('click', showCampaignOverlay);
}

function showCampaignOverlay() {
  const tiles = CAMPAIGN_LEVELS.map((cfg, i) => {
    const locked = i > state.progress.unlocked;
    const stars = state.progress.stars[i] || 0;
    return `<button class="level-tile${locked ? ' locked' : ''}" data-level="${i}" type="button">
      ${locked ? '🔒' : '🗺️'} Level ${i + 1}<small>${cfg.name}</small>
      <small>${cfg.cols}×${cfg.rows} · ${cfg.guards} guard${cfg.guards > 1 ? 's' : ''}${cfg.needsKey ? ' · 🗝 key' : ''}</small>
      <span class="tile-stars">${starString(stars)}</span></button>`;
  }).join('');
  openOverlay(`
    <div class="overlay-card">
      <h2>🗺️ TREASURE CAMPAIGN</h2>
      <p>8 mazes, bigger and trickier each time. Beat par, fill the map, earn 3 stars!</p>
      <div class="level-grid">${tiles}</div>
      <button id="ov-close" class="secondary" type="button">✖ Close</button>
    </div>`);
  overlayEl.querySelectorAll('.level-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      const index = Number(tile.dataset.level);
      if (index > state.progress.unlocked) {
        showBanner('🔒 Clear the previous maze first!');
        sound.playLocked();
        return;
      }
      closeOverlay();
      state.bankedScore = 0;
      state.runs = 1;
      loadLevel(index);
      showBanner(`🗺️ ${state.levelTitle}`);
    });
  });
  document.getElementById('ov-close').addEventListener('click', closeOverlay);
}

function showStartMenu() {
  openOverlay(`
    <div class="overlay-card">
      <h2>🏆 LABIRIN HARTA KARUN</h2>
      <p>Race the clock through 8 treasure mazes. Fill in your map as you walk,
      grab the gold key, dodge red guards &amp; spikes, ride portals — and escape
      through the golden door!</p>
      <div class="stat-grid">
        <div class="stat-box"><b>WASD / ←↑↓→</b><span>MOVE</span></div>
        <div class="stat-box"><b>Click tile</b><span>AUTO-WALK</span></div>
        <div class="stat-box"><b>🪙💎🧰</b><span>TREASURE = SCORE</span></div>
        <div class="stat-box"><b>💂🌵</b><span>WRONG TURN COSTS!</span></div>
      </div>
      <button id="ov-start" type="button">▶ Start Level 1</button>
      <button id="ov-levels" class="secondary" type="button">🗺 Levels</button>
    </div>`);
  document.getElementById('ov-start').addEventListener('click', () => {
    sound.ensureStarted();
    closeOverlay();
    showBanner('🚪 Reach the golden EXIT!');
  });
  document.getElementById('ov-levels').addEventListener('click', showCampaignOverlay);
}

function restartCurrentRun() {
  state.bankedScore = state.score - state.levelScoreGained;
  state.runs += 1;
  const keepRuns = state.runs;
  closeOverlay();
  loadLevel(state.levelIndex);
  state.runs = keepRuns;
  showBanner(`↻ Run ${state.runs} — good luck, explorer!`);
}

function togglePause() {
  if (state.overlayOpen) return;
  state.paused = !state.paused;
  document.getElementById('btn-pause').textContent = state.paused ? '▶ Resume' : '⏸ Pause';
}

function toggleMute() {
  sound.ensureStarted();
  const muted = sound.toggleMuted();
  document.getElementById('btn-mute').textContent = muted ? '🔇 Muted' : '🔊 Sound';
}

document.getElementById('btn-levels').addEventListener('click', () => { sound.ensureStarted(); showCampaignOverlay(); });
document.getElementById('btn-pause').addEventListener('click', () => { sound.ensureStarted(); togglePause(); });
document.getElementById('btn-restart').addEventListener('click', () => { sound.ensureStarted(); restartCurrentRun(); });
document.getElementById('btn-mute').addEventListener('click', toggleMute);
document.getElementById('btn-flare').addEventListener('click', () => { sound.ensureStarted(); fireLanternFlare(); });

attachKeyboardControls({
  onDirectionHeld(dir) {
    sound.ensureStarted();
    state.heldDirection = dir;
    state.clickPath = [];
    if (state.overlayOpen) closeOverlay();
  },
  onDirectionReleased(dir, held) {
    if (state.heldDirection === dir) {
      const remaining = [...held][0];
      state.heldDirection = DIRECTIONS.find((d) => d.name === remaining) || null;
    }
  },
  onPauseToggle: togglePause,
  onRestart: restartCurrentRun,
  onMuteToggle: toggleMute,
  onFlare: () => { sound.ensureStarted(); fireLanternFlare(); },
});

boardCanvas.addEventListener('click', (event) => {
  sound.ensureStarted();
  if (state.overlayOpen || state.paused) return;
  const geo = state.boardGeometry || boardGeometryFor(boardCanvas, state.maze);
  const tile = tileFromClick(boardCanvas, event, state.maze, geo);
  if (!tile) return;
  const path = bfsPath(state.maze, state.player, tile);
  if (path && path.length > 0) {
    state.clickPath = path;
    state.heldDirection = null;
  }
});

/* ---------- deterministic screenshot staging (?shot=1..4) ---------- */

function bfsRevealOrder() {
  const order = [];
  const seen = new Set([cellIndex(state.maze.cols, state.maze.start.x, state.maze.start.y)]);
  const queue = [state.maze.start];
  while (queue.length > 0) {
    const cur = queue.shift();
    order.push(cur);
    for (const next of openNeighbours(state.maze, cur.x, cur.y)) {
      const idx = cellIndex(state.maze.cols, next.x, next.y);
      if (!seen.has(idx)) {
        seen.add(idx);
        queue.push(next);
      }
    }
  }
  return order;
}

function stageExploration(fraction) {
  const order = bfsRevealOrder();
  const revealCount = Math.floor(order.length * fraction);
  for (let i = 0; i < revealCount; i += 1) {
    state.fog.explored[cellIndex(state.maze.cols, order[i].x, order[i].y)] = true;
  }
  const playerCell = order[Math.max(0, revealCount - 4)];
  state.player.x = playerCell.x;
  state.player.y = playerCell.y;
  state.player.px = playerCell.x;
  state.player.py = playerCell.y;
  state.trail = bfsPath(state.maze, state.maze.start, playerCell) || [];
  revealAtPlayer();
  return order;
}

function stageCollectedTreasure(coins, gems, score) {
  // only some explored treasure is marked taken, so the staged board still
  // shows plenty of coins and gems waiting to be grabbed
  let coinLeft = Math.ceil(coins * 0.45);
  let gemLeft = Math.ceil(gems * 0.4);
  for (const item of state.items) {
    if (item.kind === 'coin' && coinLeft > 0 && state.fog.explored[cellIndex(state.maze.cols, item.x, item.y)]) {
      item.taken = true;
      coinLeft -= 1;
    }
    if (item.kind === 'gem' && gemLeft > 0 && state.fog.explored[cellIndex(state.maze.cols, item.x, item.y)]) {
      item.taken = true;
      gemLeft -= 1;
    }
  }
  state.coins = coins;
  state.gems = gems;
  state.levelScoreGained = score;
  state.score = state.bankedScore + score;
}

function stageGuardsNearPlayer() {
  const order = bfsRevealOrder();
  const playerIdx = order.findIndex((c) => c.x === state.player.x && c.y === state.player.y);
  state.guards.forEach((guard, i) => {
    const cell = order[Math.max(0, Math.min(order.length - 1, playerIdx - 6 - i * 14))] || guard;
    guard.x = cell.x;
    guard.y = cell.y;
    guard.px = cell.x;
    guard.py = cell.y;
    guard.fromX = cell.x;
    guard.fromY = cell.y;
    guard.moveStartedAt = performance.now() - GUARD_STEP_MS;
    guard.chasing = i === 0;
  });
}

function stageScreenshot(shot) {
  state.staged = true;
  state.nowMs = performance.now();
  if (shot === 1) {
    loadLevel(3);
    stageExploration(0.60);
    state.hasKey = true;
    const keyItem = state.items.find((i) => i.kind === 'key');
    if (keyItem) keyItem.taken = true;
    stageCollectedTreasure(17, 4, 1425);
    stageGuardsNearPlayer();
    state.steps = 86;
    state.runs = 2;
    state.elapsedSeconds = 83;
    state.lives = 3;
    state.powerUntil.boots = state.nowMs + 9000;
    state.flareUntil = state.nowMs + 520;
    state.flareCharges = 2;
    if (state.guards[0]) state.guards[0].stunnedUntil = state.nowMs + 3000;
    state.powerUntil.compass = state.nowMs + 12000;
    const path = bfsPath(state.maze, state.player, state.maze.exit);
    state.clickPath = path ? path.slice(0, 7) : [];
    state.timerRunning = true;
    refreshQuestText();
    showBanner('🗝️ Key found — reach the golden EXIT!', true);
  } else if (shot === 2) {
    loadLevel(6);
    stageExploration(0.42);
    // make sure the key, portals and power-ups are on the filled-in map
    for (const item of state.items) {
      if (['key', 'boots', 'torch', 'compass', 'shield', 'chest'].includes(item.kind)) {
        revealAround(state.fog, state.maze, item.x, item.y, 2);
      }
    }
    for (const portal of state.portals) revealAround(state.fog, state.maze, portal.x, portal.y, 2);
    revealAround(state.fog, state.maze, state.maze.exit.x, state.maze.exit.y, 2);
    state.mapPercent = exploredPercent(state.fog);
    stageCollectedTreasure(23, 6, 2180);
    stageGuardsNearPlayer();
    state.steps = 141;
    state.runs = 3;
    state.elapsedSeconds = 132;
    state.lives = 2;
    state.shieldUp = true;
    state.powerUntil.shield = state.nowMs + 60000;
    state.timerRunning = true;
    refreshQuestText();
    showBanner('🔒 Vault door locked — find the gold key 🗝️', true);
  } else if (shot === 3) {
    loadLevel(2);
    stageExploration(0.72);
    state.player.x = state.maze.exit.x;
    state.player.y = state.maze.exit.y;
    state.player.px = state.player.x;
    state.player.py = state.player.y;
    state.hasKey = true;
    const keyItem = state.items.find((i) => i.kind === 'key');
    if (keyItem) keyItem.taken = true;
    stageCollectedTreasure(19, 5, 1690);
    state.steps = Math.round(state.par.parSteps * 0.72);
    state.elapsedSeconds = Math.round(state.par.parSeconds * 0.8);
    state.runs = 1;
    state.lives = 3;
    state.mapPercent = exploredPercent(state.fog);
    refreshQuestText();
    const mapBonus = state.mapPercent * 4;
    const parBonus = Math.max(0, state.par.parSteps - state.steps) * 6;
    const lifeBonus = state.lives * 100;
    const bonus = 300 + mapBonus + parBonus + lifeBonus;
    addScore(bonus);
    state.progress.stars[0] = 3;
    state.progress.stars[1] = 2;
    state.progress.stars[2] = 3;
    state.progress.unlocked = 3;
    showWinOverlay(3, bonus, mapBonus, parBonus, lifeBonus);
  } else if (shot === 4) {
    loadLevel(4);
    stageExploration(0.5);
    stageCollectedTreasure(14, 3, 980);
    state.steps = 64;
    state.elapsedSeconds = 71;
    state.runs = 1;
    state.progress = { unlocked: 5, stars: [3, 3, 2, 3, 2, 0, 0, 0] };
    refreshQuestText();
    showCampaignOverlay();
  }
}

/* ---------- main loop ---------- */

function frame(now) {
  const deltaMs = Math.min(100, now - state.lastFrameAt);
  state.lastFrameAt = now;
  state.nowMs = now;
  if (!state.staged) {
    if (state.timerRunning && !state.paused && !state.overlayOpen) {
      state.elapsedSeconds += deltaMs / 1000;
    }
    updatePlayerMovement();
    updateGuards(deltaMs);
  }
  drawTreasureBoard(boardCtx, state, now);
  drawMinimap(minimapCtx, state);
  updateHudElements(hudEls, state);
  refreshObjectiveTracker();
  requestAnimationFrame(frame);
}

const shotParam = Number(new URLSearchParams(window.location.search).get('shot'));
if (shotParam >= 1 && shotParam <= 4) {
  stageScreenshot(shotParam);
} else {
  loadLevel(0);
  showStartMenu();
}
requestAnimationFrame(frame);
