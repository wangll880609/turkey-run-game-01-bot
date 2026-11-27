// Gobble Dash — the renderer: every pixel is drawn with canvas shapes, so
// the game needs no image files at all. One logical playfield (1280x720),
// scaled to fit the window with letterboxing.
import { FIELD, GOAL_M, KNIFE, LIVES, PALETTE, PX_PER_M, TURKEY, TURKEY_X } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GROUND = FIELD.groundY;

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function heart(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, -2, 2, 3, 0);
  ctx.bezierCurveTo(6, -1, 8, 2, 8, 4);
  ctx.bezierCurveTo(8, 2, 10, -1, 13, 0);
  ctx.bezierCurveTo(18, 2, 16, 8, 8, 14);
  ctx.closePath();
  ctx.fillStyle = filled ? '#e5484d' : 'rgba(255,255,255,0.25)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,21,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** The turkey, drawn at feet position (x, yFeet), facing right. */
function drawTurkey(ctx, x, yFeet, opts = {}) {
  const {
    scale = 1, runPhase = 0, squash = 0, sliding = false,
    stumble = false, blink = false, flap = 0,
  } = opts;
  ctx.save();
  ctx.translate(x, yFeet);
  ctx.scale(scale * (1 + squash * 0.4), scale * (1 - squash * 0.4));
  if (stumble) ctx.rotate(-0.14);
  if (blink) ctx.globalAlpha = 0.45;

  const bodyW = 62;
  const bodyH = sliding ? 34 : 46;
  const bodyY = sliding ? -bodyH / 2 - 6 : -bodyH / 2 - 12;

  // Tail fan, fanned behind the body.
  ctx.save();
  ctx.translate(-bodyW / 2 + 4, bodyY - 6);
  for (let i = 0; i < 5; i += 1) {
    const angle = -0.9 + i * 0.45 + Math.sin(runPhase * 0.5) * 0.03;
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.tail[i];
    ctx.beginPath();
    ctx.ellipse(-16, -14, 9, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,236,0.85)';
    ctx.beginPath();
    ctx.ellipse(-16, -32, 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Legs: two scissoring lines while running, tucked while sliding/airborne.
  const legSwing = sliding ? 0 : Math.sin(runPhase) * 9;
  ctx.strokeStyle = '#e8a33c';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, bodyY + bodyH / 2 - 2);
  ctx.lineTo(-6 + legSwing, sliding ? -4 : 0);
  ctx.moveTo(8, bodyY + bodyH / 2 - 2);
  ctx.lineTo(8 - legSwing, sliding ? -4 : 0);
  ctx.stroke();

  // Body.
  ctx.fillStyle = PALETTE.turkeyBody;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, bodyW / 2, bodyH / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.turkeyLight;
  ctx.beginPath();
  ctx.ellipse(6, bodyY + 8, bodyW / 2 - 12, bodyH / 2 - 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing, flapping a little with the run and hard on a double jump.
  const wingAngle = -0.3 + Math.sin(runPhase * 1.6) * 0.12 + flap * -0.9;
  ctx.save();
  ctx.translate(-4, bodyY - 2);
  ctx.rotate(wingAngle);
  ctx.fillStyle = PALETTE.turkeyDark;
  ctx.beginPath();
  ctx.ellipse(-4, 0, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head, beak, wattle, eye — at the front, up high.
  const headX = bodyW / 2 - 2;
  const headY = bodyY - bodyH / 2 - 6 + (sliding ? 12 : 0);
  ctx.fillStyle = PALETTE.head;
  ctx.beginPath();
  ctx.arc(headX, headY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.beak;
  ctx.beginPath();
  ctx.moveTo(headX + 10, headY - 2);
  ctx.lineTo(headX + 24, headY + 2);
  ctx.lineTo(headX + 10, headY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wattle;
  ctx.beginPath();
  ctx.ellipse(headX + 6, headY + 10, 4, 7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1a0e';
  ctx.beginPath();
  ctx.arc(headX + 5, headY - 4, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(headX + 6, headY - 5, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The farmer, chasing from the left with his carving knife. */
function drawFarmer(ctx, x, yFeet, runPhase, close) {
  ctx.save();
  ctx.translate(x, yFeet);
  const bob = Math.abs(Math.sin(runPhase * 1.4)) * -4;
  ctx.translate(0, bob);
  if (close) ctx.rotate(0.06);
  // Legs.
  const swing = Math.sin(runPhase * 1.4) * 14;
  ctx.strokeStyle = '#2f2a26';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.lineTo(-4 + swing, 0);
  ctx.moveTo(6, -52);
  ctx.lineTo(6 - swing, 0);
  ctx.stroke();
  // Overalls + shirt.
  ctx.fillStyle = PALETTE.farmerOveralls;
  roundRect(ctx, -16, -96, 34, 48, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.farmerShirt;
  roundRect(ctx, -18, -118, 38, 28, 8);
  ctx.fill();
  // Arm reaching forward, knife glinting.
  const reach = Math.sin(runPhase * 1.4) * 4;
  ctx.strokeStyle = PALETTE.farmerShirt;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(14, -108);
  ctx.lineTo(34, -96 + reach);
  ctx.stroke();
  ctx.save();
  ctx.translate(38, -94 + reach);
  ctx.rotate(-0.5 + Math.sin(runPhase) * 0.08);
  ctx.fillStyle = PALETTE.knifeBlade;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(30, -1);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.knifeHandle;
  ctx.fillRect(-8, -4, 9, 8);
  ctx.restore();
  // Head + straw hat.
  ctx.fillStyle = PALETTE.farmerSkin;
  ctx.beginPath();
  ctx.arc(2, -132, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(7, -134, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1a0e';
  ctx.beginPath();
  ctx.arc(7, -134, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.farmerHat;
  ctx.beginPath();
  ctx.ellipse(2, -142, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2, -146, 12, 8, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFence(ctx, x) {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x, GROUND - 62, 8, 62);
  ctx.fillRect(x + 22, GROUND - 62, 8, 62);
  ctx.fillRect(x - 6, GROUND - 52, 42, 8);
  ctx.fillRect(x - 6, GROUND - 30, 42, 8);
}

function drawHay(ctx, x) {
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(x + 39, GROUND - 26, 30, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a8762a';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.arc(x + 39, GROUND - 26, 30, Math.PI + 0.35 * i, Math.PI + 0.35 * i + 0.12);
    ctx.stroke();
  }
  ctx.fillStyle = '#b07a3e';
  ctx.fillRect(x + 4, GROUND - 8, 70, 8);
}

function drawOven(ctx, x, time) {
  // Brick oven with a glowing door: the thing the turkey must not become.
  ctx.fillStyle = PALETTE.ovenBrick;
  roundRect(ctx, x, GROUND - 118, 96, 118, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ovenDark;
  ctx.lineWidth = 2;
  for (let r = 0; r < 4; r += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 4, GROUND - 96 + r * 28);
    ctx.lineTo(x + 92, GROUND - 96 + r * 28);
    ctx.stroke();
  }
  const flicker = 0.75 + Math.sin(time * 9) * 0.15 + Math.sin(time * 23) * 0.1;
  ctx.save();
  ctx.globalAlpha = flicker;
  const glow = ctx.createRadialGradient(x + 48, GROUND - 52, 4, x + 48, GROUND - 52, 46);
  glow.addColorStop(0, 'rgba(255,179,71,0.9)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, GROUND - 100, 96, 100);
  ctx.restore();
  ctx.fillStyle = '#3a1c10';
  roundRect(ctx, x + 24, GROUND - 78, 48, 58, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.ovenGlow;
  ctx.globalAlpha = flicker;
  roundRect(ctx, x + 30, GROUND - 72, 36, 46, 8);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Chimney.
  ctx.fillStyle = PALETTE.ovenDark;
  ctx.fillRect(x + 62, GROUND - 142, 20, 28);
  ctx.fillStyle = PALETTE.ovenBrick;
  ctx.fillRect(x + 58, GROUND - 148, 28, 8);
}

function drawKnife(ctx, o, time) {
  if (o.warn > 0) {
    // Warning: a flashing marker and a dotted drop line where it will land.
    const alpha = 0.45 + 0.4 * Math.sin(time * 18);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#e5484d';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(o.x + KNIFE.width / 2, 0);
    ctx.lineTo(o.x + KNIFE.width / 2, GROUND);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.moveTo(o.x + KNIFE.width / 2, GROUND - 14);
    ctx.lineTo(o.x + KNIFE.width / 2 - 12, GROUND - 34);
    ctx.lineTo(o.x + KNIFE.width / 2 + 12, GROUND - 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(o.x + KNIFE.width / 2, o.y + KNIFE.height / 2);
  if (o.stuck > 0) ctx.rotate(0.28);
  else ctx.rotate(o.y < GROUND - KNIFE.height ? time * 9 : 0);
  ctx.fillStyle = PALETTE.knifeBlade;
  ctx.beginPath();
  ctx.moveTo(-6, -32);
  ctx.lineTo(8, -32);
  ctx.lineTo(14, 6);
  ctx.lineTo(2, 20);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(-2, -28, 3, 40);
  ctx.fillStyle = PALETTE.knifeHandle;
  roundRect(ctx, -8, 18, 16, 14, 4);
  ctx.fill();
  ctx.restore();
}

function drawPickup(ctx, p) {
  const bob = Math.sin(p.bob) * 4;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  if (p.kind === 'corn') {
    ctx.fillStyle = PALETTE.cornHusk;
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.lineTo(-16, 22);
    ctx.lineTo(-4, 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.lineTo(16, 22);
    ctx.lineTo(4, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.corn;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    for (let r = -1; r <= 1; r += 1) {
      ctx.fillRect(-8, r * 8, 16, 2);
    }
  } else if (p.kind === 'golden') {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(p.bob * 2);
    ctx.fillStyle = PALETTE.golden;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.golden;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8ec';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 1);
  } else {
    // Feather: a soft white plume.
    ctx.rotate(Math.sin(p.bob) * 0.2);
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 14, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9c9a8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(-2, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = p.kind === 'dust' ? a * 0.5 : a;
    if (p.kind === 'feather') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBackground(ctx, state, time) {
  // Autumn dawn sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, GROUND + 2);
  // Sun.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1050, 110, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,243,196,0.35)';
  ctx.beginPath();
  ctx.arc(1050, 110, 78, 0, Math.PI * 2);
  ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,248,236,0.85)';
  for (const c of state.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 34 * c.s, c.y + 6 * c.s, 34 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 36 * c.s, c.y + 7 * c.s, 30 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far hills + the farmhouse and barn, scrolling slowly.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  for (let x = 0; x <= FIELD.width; x += 40) {
    const wx = x + state.scrollX * 0.15;
    ctx.lineTo(x, GROUND - 60 - Math.sin(wx * 0.004) * 46 - Math.sin(wx * 0.0013) * 30);
  }
  ctx.lineTo(FIELD.width, GROUND);
  ctx.closePath();
  ctx.fill();
  // Barn silhouette on the far hill.
  const barnX = 880 - ((state.scrollX * 0.15) % 1500);
  ctx.fillStyle = PALETTE.barn;
  ctx.fillRect(barnX, GROUND - 118, 110, 78);
  ctx.fillStyle = PALETTE.barnRoof;
  ctx.beginPath();
  ctx.moveTo(barnX - 8, GROUND - 118);
  ctx.lineTo(barnX + 55, GROUND - 152);
  ctx.lineTo(barnX + 118, GROUND - 118);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9bd';
  ctx.fillRect(barnX + 44, GROUND - 96, 22, 22);
  // Near hill with trees and a fence line, scrolling faster.
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  for (let x = 0; x <= FIELD.width; x += 40) {
    const wx = x + state.scrollX * 0.4;
    ctx.lineTo(x, GROUND - 26 - Math.sin(wx * 0.006 + 2) * 18);
  }
  ctx.lineTo(FIELD.width, GROUND);
  ctx.closePath();
  ctx.fill();
  // Trees.
  for (let i = -1; i < 8; i += 1) {
    const spacing = 220;
    const tx = i * spacing - ((state.scrollX * 0.4) % spacing);
    const th = 46 + hash(i * 7 + Math.floor(state.scrollX * 0.4 / spacing)) * 26;
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(tx - 4, GROUND - 30 - th * 0.4, 8, th * 0.4 + 4);
    ctx.fillStyle = i % 2 ? '#c96a2e' : '#d94f30';
    ctx.beginPath();
    ctx.arc(tx, GROUND - 30 - th * 0.55, th * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a33c';
    ctx.beginPath();
    ctx.arc(tx - th * 0.2, GROUND - 30 - th * 0.4, th * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, GROUND, FIELD.width, FIELD.height - GROUND);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, GROUND, FIELD.width, 10);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, GROUND, FIELD.width, 5);
  // Grass tufts and pebbles scrolling with the ground.
  for (let i = -1; i < 22; i += 1) {
    const spacing = 64;
    const gx = i * spacing - (state.scrollX % spacing);
    const h = hash(i + Math.floor(state.scrollX / spacing));
    ctx.strokeStyle = h > 0.5 ? PALETTE.grass : PALETTE.grassDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, GROUND + 26 + h * 50);
    ctx.lineTo(gx - 3, GROUND + 16 + h * 50);
    ctx.moveTo(gx + 4, GROUND + 26 + h * 50);
    ctx.lineTo(gx + 7, GROUND + 15 + h * 50);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(gx + 30, GROUND + 60 + hash(i * 3) * 30, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Drifting autumn leaves.
  for (const l of state.leaves) {
    ctx.save();
    ctx.translate(l.x + Math.sin(l.sway) * 10, l.y);
    ctx.rotate(l.sway * 0.4);
    ctx.fillStyle = l.hue;
    ctx.beginPath();
    ctx.ellipse(0, 0, l.s, l.s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHUD(ctx, state, best, muted) {
  const progress = Math.min(1, state.distanceM / GOAL_M);
  // Top bar.
  ctx.fillStyle = 'rgba(58,36,21,0.55)';
  roundRect(ctx, 16, 14, 560, 64, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE ${Math.floor(state.score)}`, 32, 42);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(state.distanceM)} m`, 32, 66);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd700';
  if (state.combo > 1) ctx.fillText(`COMBO x${state.combo}`, 250, 66);
  // Progress to the Freedom Forest.
  ctx.fillStyle = 'rgba(58,36,21,0.55)';
  roundRect(ctx, 596, 14, 420, 64, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('TO FREEDOM FOREST', 612, 34);
  ctx.fillStyle = 'rgba(255,248,236,0.3)';
  roundRect(ctx, 612, 44, 388, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#5d8a3c';
  roundRect(ctx, 612, 44, Math.max(14, 388 * progress), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#5d8a3c';
  ctx.beginPath();
  ctx.moveTo(1004, 44);
  ctx.lineTo(992, 62);
  ctx.lineTo(1016, 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(1001, 62, 6, 5);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${GOAL_M} m`, 946, 34);
  // Lives, speed, mute — top right.
  ctx.fillStyle = 'rgba(58,36,21,0.55)';
  roundRect(ctx, 1036, 14, 228, 64, 12);
  ctx.fill();
  for (let i = 0; i < LIVES; i += 1) heart(ctx, 1062 + i * 34, 46, 26, i < state.lives);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${(state.speed / PX_PER_M).toFixed(1)} m/s`, 1168, 40);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = muted ? '#e5484d' : 'rgba(255,248,236,0.7)';
  ctx.fillText(muted ? 'MUTED (M)' : 'M: mute', 1168, 60);
  // Best score, small, under the bar.
  ctx.fillStyle = 'rgba(255,248,236,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`BEST ${Math.floor(best)}`, 32, 96);
  // Danger vignette when the farmer is about to grab the turkey.
  if (state.gap < 90 && !state.over) {
    const a = (90 - state.gap) / 90 * (0.35 + 0.15 * Math.sin(state.time * 8));
    const grad = ctx.createRadialGradient(640, 360, 240, 640, 360, 720);
    grad.addColorStop(0, 'rgba(229,72,77,0)');
    grad.addColorStop(1, `rgba(229,72,77,${a.toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#e5484d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE FARMER IS RIGHT BEHIND YOU!', 640, 120);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,236,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(58,36,21,0.35)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Big turkey mascot, clear of the subtitle above and the text below.
  drawTurkey(ctx, 640, 385, { scale: 2.2, runPhase: state.time * 2, flap: 0.4 });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(58,36,21,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillText('GOBBLE DASH', 640, 130);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffd700';
  ctx.fillText('— The Great Turkey Escape —', 640, 172);
  ctx.fillStyle = '#fff8ec';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Thanksgiving is coming. The farmer is coming faster.', 640, 470);
  ctx.fillText('Run for the Freedom Forest — dodge fences, hay bales, the oven', 640, 500);
  ctx.fillText('and the falling carving knives. Grab corn. Don\'t get caught.', 640, 530);
  panel(ctx, 390, 556, 500, 92);
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('SPACE / ↑ / CLICK — jump (twice for double jump)', 640, 588);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('↓ / S — slide      P — pause      M — mute', 640, 620);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffd700';
  ctx.fillText('▶  PRESS SPACE OR CLICK TO RUN  ◀', 640, 686);
  if (best > 0) {
    ctx.fillStyle = '#fff8ec';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Best score: ${Math.floor(best)}`, 640, 446);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(30,18,10,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 440, 280, 400, 150);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 348);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('P or Esc to keep running', 640, 392);
}

function drawOver(ctx, state, best) {
  const escaped = state.over === 'escaped';
  ctx.fillStyle = escaped ? 'rgba(20,60,20,0.45)' : 'rgba(40,10,10,0.5)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 340, 150, 600, 400);
  ctx.textAlign = 'center';
  if (escaped) {
    // Confetti leaves over the panel.
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = '#ffd700';
    ctx.fillText('ESCAPED!', 640, 240);
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = '#fff8ec';
    ctx.fillText('The turkey made it to the Freedom Forest.', 640, 284);
    ctx.fillText('No dinner today. Gobble gobble!', 640, 316);
    drawTurkey(ctx, 640, 442, { scale: 1.4, runPhase: state.time * 3, flap: 0.6 });
  } else {
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = '#e5484d';
    ctx.fillText('CAUGHT!', 640, 240);
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = '#fff8ec';
    ctx.fillText('The farmer got you… dinner is served.', 640, 284);
    ctx.fillText('Next time, jump the oven. Trust the feathers.', 640, 316);
    drawTurkey(ctx, 540, 452, { scale: 1.3, runPhase: 0, stumble: true });
    ctx.save();
    ctx.translate(712, 452);
    ctx.scale(0.8, 0.8);
    drawFarmer(ctx, 0, 0, 0, true);
    ctx.restore();
  }
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE ${Math.floor(state.score)}   •   ${Math.floor(state.distanceM)} m`, 640, 468);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Best: ${Math.floor(best)}`, 640, 500);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd700';
  ctx.fillText('▶  PRESS SPACE OR CLICK TO RUN AGAIN  ◀', 640, 534);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function draw(state, screen, best, muted) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawBackground(ctx, state, state.time);
    // World entities.
    for (const o of state.obstacles) {
      if (o.kind === 'fence') drawFence(ctx, o.x);
      else if (o.kind === 'hay') drawHay(ctx, o.x);
      else if (o.kind === 'oven') drawOven(ctx, o.x, state.time);
      else if (o.kind === 'knife') drawKnife(ctx, o, state.time);
    }
    for (const p of state.pickups) drawPickup(ctx, p);
    drawParticles(ctx, state.particles);
    // The farmer, always behind the turkey while the run is live.
    if (screen !== SCREEN_TITLE || state.time > 0.5) {
      const farmerX = TURKEY_X - state.gap;
      if (farmerX > -120) {
        drawFarmer(ctx, farmerX, GROUND, state.turkey.runPhase, state.gap < 90);
      }
    }
    // The turkey (blink while invulnerable after a hit).
    const t = state.turkey;
    const blink = t.invulnT > 0 && Math.floor(state.time * 12) % 2 === 0;
    drawTurkey(ctx, TURKEY_X + 30, t.y, {
      runPhase: t.runPhase,
      squash: t.squash,
      sliding: t.sliding,
      stumble: t.stumbleT > 0,
      blink,
      flap: t.jumps === 2 && !t.onGround ? 1 : 0,
    });
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(ctx, state, best, muted);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx);
    else if (screen === SCREEN_OVER) drawOver(ctx, state, best);
    if (screen === SCREEN_PLAY && state.time < 6 && state.distanceM < 60) {
      ctx.fillStyle = 'rgba(58,36,21,0.7)';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPACE to jump — double-tap for a double jump!', 640, 660);
    }
  }

  return { draw };
}
