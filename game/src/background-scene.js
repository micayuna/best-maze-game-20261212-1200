// background-scene.js — the painted world behind and inside the maze:
// a layered jungle-temple dusk (sky, moon, temple silhouettes, canopy,
// vines, mist, fireflies) plus the props that dress the board itself
// (burning torches, mossy brickwork, carved stone floors, treasure piles).
// Everything is drawn from code with a seeded pseudo-random generator so
// every frame is identical except for flames, mist and fireflies.

function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawSkyAndMoon(ctx, w, h, rand) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1b1050');
  sky.addColorStop(0.35, '#3d1e8f');
  sky.addColorStop(0.62, '#0b5e63');
  sky.addColorStop(1, '#07332e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // stars
  for (let i = 0; i < 130; i += 1) {
    const x = rand() * w;
    const y = rand() * h * 0.55;
    const r = 0.7 + rand() * 1.8;
    ctx.fillStyle = `rgba(255,248,200,${0.35 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 2) {
      ctx.strokeStyle = 'rgba(255,248,200,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - r * 3, y); ctx.lineTo(x + r * 3, y);
      ctx.moveTo(x, y - r * 3); ctx.lineTo(x, y + r * 3);
      ctx.stroke();
    }
  }
  // big harvest moon with craters + halo, top-right
  const mx = w * 0.88;
  const my = h * 0.14;
  const mr = Math.min(w, h) * 0.085;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.2);
  halo.addColorStop(0, 'rgba(255,224,130,0.55)');
  halo.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - mr * 3.2, my - mr * 3.2, mr * 6.4, mr * 6.4);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,160,60,0.55)';
  for (const [dx, dy, r] of [[-0.35, -0.2, 0.18], [0.3, 0.25, 0.24], [0.05, -0.45, 0.13], [-0.15, 0.45, 0.15]]) {
    ctx.beginPath();
    ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTempleSilhouette(ctx, cx, baseY, size, colour) {
  // stepped pyramid temple with a shrine on top and a glowing doorway
  ctx.fillStyle = colour;
  const steps = 5;
  for (let i = 0; i < steps; i += 1) {
    const wStep = size * (1 - i * 0.16);
    const yStep = baseY - (i + 1) * size * 0.16;
    ctx.fillRect(cx - wStep / 2, yStep, wStep, size * 0.17);
  }
  const topY = baseY - steps * size * 0.16;
  ctx.fillRect(cx - size * 0.13, topY - size * 0.3, size * 0.26, size * 0.3);
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.2, topY - size * 0.3);
  ctx.lineTo(cx, topY - size * 0.48);
  ctx.lineTo(cx + size * 0.2, topY - size * 0.3);
  ctx.closePath();
  ctx.fill();
  // centre stairway
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.07, baseY);
  ctx.lineTo(cx - size * 0.035, topY);
  ctx.lineTo(cx + size * 0.035, topY);
  ctx.lineTo(cx + size * 0.07, baseY);
  ctx.closePath();
  ctx.fill();
  // lit shrine doorway
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(cx - size * 0.045, topY - size * 0.24, size * 0.09, size * 0.24);
}

function drawPalmTree(ctx, x, baseY, height, colour, lean) {
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, height * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + lean * height * 0.18, baseY - height * 0.6, x + lean * height * 0.34, baseY - height);
  ctx.stroke();
  const topX = x + lean * height * 0.34;
  const topY = baseY - height;
  ctx.lineWidth = Math.max(2, height * 0.028);
  for (let i = 0; i < 7; i += 1) {
    const a = Math.PI * (0.08 + i * 0.14);
    const len = height * (0.42 + (i % 3) * 0.07);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(a) * len * 0.7, topY - Math.sin(a) * len * 0.55,
      topX + Math.cos(a) * len, topY - Math.sin(a) * len * 0.18 + len * 0.22,
    );
    ctx.stroke();
  }
  // coconuts
  ctx.fillStyle = colour;
  for (const dx of [-0.05, 0.05, 0]) {
    ctx.beginPath();
    ctx.arc(topX + dx * height, topY + height * 0.05, height * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCanopyLayer(ctx, w, h, rand, baseY, colour, blobMin, blobMax) {
  ctx.fillStyle = colour;
  ctx.fillRect(0, baseY, w, h - baseY);
  for (let x = -40; x < w + 40; x += 26) {
    const r = blobMin + rand() * (blobMax - blobMin);
    ctx.beginPath();
    ctx.arc(x + rand() * 18, baseY + rand() * 14, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHangingVines(ctx, w, h, rand, now) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i += 1) {
    const x = (i / 15) * w + (rand() - 0.5) * 60;
    const len = h * (0.1 + rand() * 0.24);
    const sway = Math.sin(now / 1600 + i * 1.7) * 7;
    ctx.strokeStyle = 'rgba(27,94,32,0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x, -6);
    ctx.quadraticCurveTo(x + sway, len * 0.55, x + sway * 1.7, len);
    ctx.stroke();
    // leaves along the vine
    for (let t = 0.25; t <= 1; t += 0.22) {
      const lx = x + sway * t * 1.5 + (t * 37 % 13) - 6;
      const ly = len * t;
      ctx.fillStyle = t > 0.7 ? '#2e7d32' : '#388e3c';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 9, 4.5, (t * 5) % 1.6 - 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMistBands(ctx, w, h, now) {
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.52 + i * 0.11);
    const drift = ((now / 90 + i * 260) % (w + 520)) - 260;
    const grad = ctx.createRadialGradient(drift, y, 10, drift, y, 300);
    grad.addColorStop(0, 'rgba(200,240,235,0.20)');
    grad.addColorStop(1, 'rgba(200,240,235,0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(drift, y);
    ctx.scale(1, 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, 300, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFireflies(ctx, w, h, now, seed) {
  for (let i = 0; i < 46; i += 1) {
    const bx = hash2(i, seed, 7) * w;
    const by = h * 0.3 + hash2(i, seed, 13) * h * 0.66;
    const x = bx + Math.sin(now / 900 + i * 2.3) * 26;
    const y = by + Math.cos(now / 1150 + i * 1.9) * 16;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(now / 640 + i * 2.7));
    ctx.fillStyle = `rgba(255,235,130,${0.25 * glow})`;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,245,170,${glow})`;
    ctx.beginPath();
    ctx.arc(x, y, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawForegroundFerns(ctx, w, h, rand) {
  // dark fern + rock silhouettes hugging the bottom corners
  for (const side of [0, 1]) {
    const baseX = side === 0 ? 0 : w;
    const dir = side === 0 ? 1 : -1;
    ctx.fillStyle = '#04241f';
    for (let i = 0; i < 9; i += 1) {
      const x = baseX + dir * (i * 26 + rand() * 16);
      const frondH = 46 + rand() * 88;
      ctx.strokeStyle = '#04241f';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (let f = -2; f <= 2; f += 1) {
        ctx.beginPath();
        ctx.moveTo(x, h + 4);
        ctx.quadraticCurveTo(
          x + dir * f * 16, h - frondH * 0.65,
          x + dir * (f * 30 + 12), h - frondH,
        );
        ctx.stroke();
      }
    }
    // boulders
    ctx.fillStyle = '#0a2e2a';
    for (let i = 0; i < 4; i += 1) {
      const x = baseX + dir * (30 + i * 64 + rand() * 22);
      const r = 20 + rand() * 26;
      ctx.beginPath();
      ctx.ellipse(x, h - r * 0.28, r, r * 0.62, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Full layered jungle-temple backdrop painted behind the whole game. */
export function drawJungleTempleBackdrop(ctx, now, levelIndex = 0) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const rand = seededRandom(9100 + levelIndex * 733);
  drawSkyAndMoon(ctx, w, h, rand);
  // far temple ridge
  drawTempleSilhouette(ctx, w * 0.16, h * 0.66, h * 0.52, 'rgba(24,16,72,0.92)');
  drawTempleSilhouette(ctx, w * 0.7, h * 0.68, h * 0.4, 'rgba(30,20,86,0.9)');
  drawTempleSilhouette(ctx, w * 0.45, h * 0.7, h * 0.3, 'rgba(36,26,98,0.88)');
  drawCanopyLayer(ctx, w, h, rand, h * 0.64, 'rgba(8,52,48,0.95)', 30, 64);
  for (let i = 0; i < 7; i += 1) {
    drawPalmTree(ctx, rand() * w, h * (0.78 + rand() * 0.1), h * (0.24 + rand() * 0.14),
      'rgba(6,40,38,0.96)', rand() > 0.5 ? 1 : -1);
  }
  drawCanopyLayer(ctx, w, h, rand, h * 0.8, 'rgba(4,34,30,0.98)', 36, 78);
  drawMistBands(ctx, w, h, now);
  drawHangingVines(ctx, w, h, rand, now);
  drawForegroundFerns(ctx, w, h, rand);
  drawFireflies(ctx, w, h, now, levelIndex + 3);
}

/* ---------------- board dressing props ---------------- */

/** A wall torch: iron bracket, wooden handle, animated teardrop flame. */
export function drawTorch(ctx, cx, cy, tile, now, phase = 0) {
  const flicker = Math.sin(now / 95 + phase * 2.4) * 0.14 + Math.sin(now / 47 + phase) * 0.07;
  const glowR = tile * (1.25 + flicker * 0.5);
  const glow = ctx.createRadialGradient(cx, cy - tile * 0.18, 2, cx, cy - tile * 0.18, glowR);
  glow.addColorStop(0, 'rgba(255,190,70,0.5)');
  glow.addColorStop(0.55, 'rgba(255,120,30,0.18)');
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - glowR, cy - tile * 0.18 - glowR, glowR * 2, glowR * 2);
  // handle + bracket
  ctx.strokeStyle = '#4e2600';
  ctx.lineWidth = Math.max(3, tile * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + tile * 0.34);
  ctx.lineTo(cx, cy - tile * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#37474f';
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.17, cy - tile * 0.02);
  ctx.lineTo(cx + tile * 0.17, cy - tile * 0.02);
  ctx.lineTo(cx + tile * 0.1, cy - tile * 0.2);
  ctx.lineTo(cx - tile * 0.1, cy - tile * 0.2);
  ctx.closePath();
  ctx.fill();
  // flame: outer orange, inner gold, white-hot core, leaning with flicker
  const lean = flicker * tile * 0.22;
  const flameH = tile * (0.52 + flicker * 0.35);
  const layers = [
    ['#f4511e', 0.21, 1], ['#fb8c00', 0.155, 0.8], ['#ffd23f', 0.1, 0.58], ['#fff8e1', 0.05, 0.36],
  ];
  for (const [colour, halfW, hScale] of layers) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(cx - tile * halfW, cy - tile * 0.16);
    ctx.quadraticCurveTo(cx - tile * halfW * 0.7, cy - tile * 0.16 - flameH * hScale * 0.55,
      cx + lean, cy - tile * 0.16 - flameH * hScale);
    ctx.quadraticCurveTo(cx + tile * halfW * 0.7, cy - tile * 0.16 - flameH * hScale * 0.55,
      cx + tile * halfW, cy - tile * 0.16);
    ctx.quadraticCurveTo(cx, cy - tile * 0.05, cx - tile * halfW, cy - tile * 0.16);
    ctx.fill();
  }
  // rising sparks
  ctx.fillStyle = 'rgba(255,213,79,0.9)';
  for (let i = 0; i < 3; i += 1) {
    const t = ((now / 620 + phase * 0.37 + i * 0.33) % 1);
    const sx = cx + Math.sin(t * 9 + phase + i) * tile * 0.14;
    const sy = cy - tile * 0.3 - t * tile * 0.55;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1.1, tile * 0.028 * (1 - t)), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Carved stone-slab floor detail for one explored tile. */
export function drawStoneSlabDetail(ctx, sx, sy, tile, cellX, cellY) {
  const r1 = hash2(cellX, cellY, 21);
  const r2 = hash2(cellX, cellY, 33);
  const r3 = hash2(cellX, cellY, 47);
  // slab bevel: light top-left edge, dark bottom-right edge
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx + 1, sy + tile - 2);
  ctx.lineTo(sx + 1, sy + 1);
  ctx.lineTo(sx + tile - 2, sy + 1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,45,0,0.4)';
  ctx.beginPath();
  ctx.moveTo(sx + tile - 1.5, sy + 2);
  ctx.lineTo(sx + tile - 1.5, sy + tile - 1.5);
  ctx.lineTo(sx + 2, sy + tile - 1.5);
  ctx.stroke();
  // hairline cracks
  ctx.strokeStyle = 'rgba(110,70,20,0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  let px = sx + tile * (0.15 + r1 * 0.4);
  let py = sy + tile * 0.12;
  ctx.moveTo(px, py);
  for (let i = 0; i < 3; i += 1) {
    px += (hash2(cellX, cellY, 60 + i) - 0.35) * tile * 0.34;
    py += tile * 0.26;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  // moss patches creeping from a corner
  if (r2 > 0.45) {
    ctx.fillStyle = 'rgba(46,125,50,0.5)';
    const mx = sx + (r2 > 0.72 ? tile * 0.86 : tile * 0.14);
    const my = sy + (r3 > 0.5 ? tile * 0.85 : tile * 0.15);
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(mx + (hash2(cellX, cellY, 80 + i) - 0.5) * tile * 0.3,
        my + (hash2(cellX, cellY, 90 + i) - 0.5) * tile * 0.3,
        tile * (0.05 + hash2(cellX, cellY, 95 + i) * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // carved rune ring on occasional slabs
  if (r3 > 0.86) {
    ctx.strokeStyle = 'rgba(160,90,0,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx + tile / 2, sy + tile / 2, tile * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx + tile / 2, sy + tile * 0.3);
    ctx.lineTo(sx + tile * 0.68, sy + tile * 0.62);
    ctx.lineTo(sx + tile * 0.32, sy + tile * 0.62);
    ctx.closePath();
    ctx.stroke();
  }
  // scattered pebbles
  ctx.fillStyle = 'rgba(120,80,30,0.5)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(
      sx + tile * (0.14 + hash2(cellX, cellY, 110 + i) * 0.72),
      sy + tile * (0.14 + hash2(cellX, cellY, 120 + i) * 0.72),
      tile * 0.035, tile * 0.024, hash2(cellX, cellY, 130 + i) * 3, 0, Math.PI * 2,
    );
    ctx.fill();
  }
}

/**
 * One brick wall segment between (x1,y1)-(x2,y2): offset brick courses with
 * mortar lines, a darker base, moss in the joints and a gold cap line.
 */
export function drawBrickWallSegment(ctx, x1, y1, x2, y2, thickness, wallColour, wallDark, explored, seedKey) {
  const horizontal = y1 === y2;
  const length = horizontal ? Math.abs(x2 - x1) : Math.abs(y2 - y1);
  const bricks = 3;
  const brickLen = length / bricks;
  const rows = 2;
  const rowH = thickness / rows;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : -brickLen / 2;
    for (let b = -1; b <= bricks; b += 1) {
      const shade = hash2(seedKey, row * 10 + b, 5);
      ctx.fillStyle = shade > 0.66 ? wallColour : (shade > 0.3 ? wallDark : wallColour);
      if (!explored) ctx.fillStyle = shade > 0.5 ? '#3d6a72' : '#33565e';
      let bx; let by; let bw; let bh;
      if (horizontal) {
        bx = Math.min(x1, x2) + offset + b * brickLen;
        by = y1 - thickness / 2 + row * rowH;
        bw = brickLen - 1.6;
        bh = rowH - 1.6;
        if (bx + bw < Math.min(x1, x2) || bx > Math.max(x1, x2)) continue;
        bx = Math.max(bx, Math.min(x1, x2));
        bw = Math.min(bw, Math.max(x1, x2) - bx);
      } else {
        bx = x1 - thickness / 2 + row * rowH;
        by = Math.min(y1, y2) + offset + b * brickLen;
        bw = rowH - 1.6;
        bh = brickLen - 1.6;
        if (by + bh < Math.min(y1, y2) || by > Math.max(y1, y2)) continue;
        by = Math.max(by, Math.min(y1, y2));
        bh = Math.min(bh, Math.max(y1, y2) - by);
      }
      if (bw <= 0 || bh <= 0) continue;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 2.5);
      ctx.fill();
      // top highlight on each brick
      ctx.fillStyle = explored ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx + 1, by + 1, Math.max(0, bw - 2), 2);
      // moss in random joints
      if (shade > 0.78) {
        ctx.fillStyle = 'rgba(56,142,60,0.75)';
        ctx.beginPath();
        ctx.arc(bx + bw * 0.8, by + bh * 0.85, Math.min(bw, bh) * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (explored) {
    ctx.strokeStyle = 'rgba(255,210,63,0.9)';
    ctx.lineWidth = Math.max(1.4, thickness * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

/** Leafy vine cluster draped over a wall junction. */
export function drawVineCluster(ctx, cx, cy, tile, seedKey) {
  const rand = seededRandom(seedKey * 31 + 7);
  ctx.strokeStyle = 'rgba(27,94,32,0.9)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let v = 0; v < 3; v += 1) {
    const startX = cx + (rand() - 0.5) * tile * 0.5;
    const len = tile * (0.4 + rand() * 0.45);
    ctx.beginPath();
    ctx.moveTo(startX, cy - tile * 0.1);
    ctx.quadraticCurveTo(startX + (rand() - 0.5) * tile * 0.3, cy + len * 0.55,
      startX + (rand() - 0.5) * tile * 0.36, cy + len);
    ctx.stroke();
    for (let t = 0.3; t <= 1; t += 0.3) {
      ctx.fillStyle = rand() > 0.5 ? '#2e7d32' : '#43a047';
      ctx.beginPath();
      ctx.ellipse(startX + (rand() - 0.5) * tile * 0.24, cy + len * t,
        tile * 0.11, tile * 0.055, rand() * 2.4 - 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // one bright jungle flower
  const fx = cx + (rand() - 0.5) * tile * 0.4;
  const fy = cy + tile * 0.16;
  ctx.fillStyle = '#ff4081';
  for (let p = 0; p < 5; p += 1) {
    const a = (p / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(fx + Math.cos(a) * tile * 0.07, fy + Math.sin(a) * tile * 0.07,
      tile * 0.065, tile * 0.04, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(fx, fy, tile * 0.045, 0, Math.PI * 2);
  ctx.fill();
}

/** A little mound of gold coins with a gem on top, for board corners. */
export function drawTreasurePile(ctx, cx, cy, tile, now) {
  ctx.fillStyle = '#f9a825';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.16, tile * 0.42, tile * 0.2, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.1, tile * 0.3, tile * 0.17, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  const rand = seededRandom(4242);
  for (let i = 0; i < 16; i += 1) {
    const x = cx + (rand() - 0.5) * tile * 0.66;
    const y = cy + tile * 0.14 - rand() * tile * 0.2;
    ctx.fillStyle = rand() > 0.4 ? '#ffe45e' : '#ffb300';
    ctx.strokeStyle = '#b35400';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, tile * 0.07, tile * 0.045, rand() * 0.8 - 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // sparkles
  ctx.strokeStyle = `rgba(255,255,220,${0.55 + 0.45 * Math.sin(now / 300)})`;
  ctx.lineWidth = 1.8;
  for (const [dx, dy] of [[-0.24, -0.16], [0.2, -0.24], [0.02, -0.34]]) {
    const x = cx + dx * tile;
    const y = cy + dy * tile;
    const r = tile * 0.09;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
  }
}

/** Drifting fog wisps that crawl over the unexplored side of the board. */
export function drawFogWisps(ctx, w, h, now) {
  for (let i = 0; i < 7; i += 1) {
    const y = (hash2(i, 99, 3) * 0.9 + 0.05) * h;
    const x = ((now / (140 + i * 23) + i * 340) % (w + 460)) - 230;
    const grad = ctx.createRadialGradient(x, y, 6, x, y, 190);
    grad.addColorStop(0, 'rgba(190,235,230,0.16)');
    grad.addColorStop(1, 'rgba(190,235,230,0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
