// hud-timer.js — run clock, step counter, par targets and star awards.

export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function parForRoute(shortestSteps) {
  return {
    parSteps: Math.round(shortestSteps * 1.6),
    parSeconds: Math.round(shortestSteps * 1.15),
  };
}

export function starsForRun(steps, seconds, par, mapPercent) {
  let stars = 1;
  if (steps <= par.parSteps && seconds <= par.parSeconds * 1.4) stars = 2;
  if (steps <= par.parSteps * 0.8 && seconds <= par.parSeconds && mapPercent >= 45) stars = 3;
  return stars;
}

export function starString(stars) {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
}

export function updateHudElements(els, state) {
  els.time.textContent = formatClock(state.elapsedSeconds);
  els.steps.textContent = String(state.steps);
  els.runs.textContent = String(state.runs);
  els.coins.textContent = String(state.coins);
  els.gems.textContent = String(state.gems);
  els.score.textContent = String(state.score);
  els.lives.textContent = '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, 3 - state.lives));
  els.key.textContent = state.hasKey ? '🗝 YES' : (state.config.needsKey ? '🔒 need' : 'open');
  els.levelName.textContent = state.levelTitle;
  els.mapPercent.textContent = `${state.mapPercent}% explored`;
  els.mapBarFill.style.width = `${state.mapPercent}%`;
  els.parInfo.textContent = `par ${state.par.parSteps} steps · ${formatClock(state.par.parSeconds)}`;
  els.questText.textContent = state.questText;
  for (const [kind, el] of Object.entries(els.powerSlots)) {
    el.classList.toggle('active', state.powerUntil[kind] > state.nowMs || (kind === 'shield' && state.shieldUp));
  }
}
