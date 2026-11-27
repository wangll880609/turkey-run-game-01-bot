// Gobble Dash — the simulation: a turkey runs, the farm scrolls past, the
// farmer chases from behind and the oven waits ahead. Fixed-step, seeded,
// no DOM and no audio here: the caller turns the returned event flags into
// sound and announcements.
import {
  COMBO_MAX, FARMER_LUNGE, FARMER_RECOVER, FARMER_START_GAP, FIELD, GOAL_M,
  KNIFE, LIVES, OBSTACLES, PICKUP, PX_PER_M, SPAWN, SPEED, STEP, TURKEY,
  TURKEY_X,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_CORN = 4;
export const EVENT_GOLDEN = 8;
export const EVENT_FEATHER = 16;
export const EVENT_JUMP = 32;
export const EVENT_DOUBLE_JUMP = 64;
export const EVENT_KNIFE = 128;

const GROUND = FIELD.groundY;

function turkeyHeight(state) {
  return state.turkey.sliding ? TURKEY.slideHeight : TURKEY.height;
}

function turkeyRect(state) {
  const h = turkeyHeight(state);
  return { x: TURKEY_X + 4, y: state.turkey.y - h, w: TURKEY.width - 8, h };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createWorld(random) {
  const state = {
    time: 0,
    distanceM: 0,
    score: 0,
    lives: LIVES,
    combo: 0,
    speed: SPEED.start,
    gap: FARMER_START_GAP,
    scrollX: 0,
    spawnT: 0.8,
    knifeT: 4,
    dustT: 0,
    leafT: 0,
    over: null,
    turkey: {
      y: GROUND, vy: 0, jumps: 0, sliding: false, slideT: 0,
      onGround: true, stumbleT: 0, invulnT: 0, runPhase: 0, squash: 0,
    },
    obstacles: [],
    pickups: [],
    particles: [],
    leaves: [],
    clouds: [],
  };

  // A few clouds placed once, drifting forever.
  for (let i = 0; i < 6; i += 1) {
    state.clouds.push({
      x: random.range(0, FIELD.width), y: random.range(40, 190),
      s: random.range(0.6, 1.4), v: random.range(6, 16),
    });
  }
  for (let i = 0; i < 14; i += 1) {
    state.leaves.push({
      x: random.range(0, FIELD.width), y: random.range(-20, FIELD.height),
      vy: random.range(24, 60), sway: random.range(0, Math.PI * 2),
      s: random.range(5, 11), hue: random.pick(['#d94f30', '#e8a33c', '#c96a2e', '#a34d1e']),
    });
  }

  function addParticle(p) {
    if (state.particles.length < 240) state.particles.push(p);
  }

  function burstFeathers(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      addParticle({
        kind: 'feather', x, y,
        vx: random.range(-160, 60), vy: random.range(-260, -40),
        life: random.range(0.5, 1.1), maxLife: 1.1, size: random.range(5, 10),
        color: random.pick(['#8a5a2b', '#b07a3e', '#e8b13c', '#fff8ec']),
        rot: random.range(0, Math.PI * 2), vr: random.range(-9, 9),
      });
    }
  }

  function burstSparkle(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      addParticle({
        kind: 'spark', x, y,
        vx: random.range(-60, 60), vy: random.range(-120, 20),
        life: random.range(0.3, 0.6), maxLife: 0.6, size: random.range(3, 6),
        color, rot: 0, vr: 0,
      });
    }
  }

  function spawnCornArc(x, baseY) {
    for (let i = 0; i < 5; i += 1) {
      state.pickups.push({
        kind: 'corn', x: x + i * 46, y: baseY - Math.sin((i / 4) * Math.PI) * 70,
        bob: random.range(0, Math.PI * 2), taken: false,
      });
    }
  }

  function spawnPattern() {
    const d = state.distanceM;
    const roll = random.next();
    const x = FIELD.width + 60;
    if (roll < 0.3) {
      // A lone fence or hay bale, sometimes with a corn arc over it.
      const kind = random.next() < 0.55 ? 'fence' : 'hay';
      const o = OBSTACLES[kind];
      state.obstacles.push({ kind, x, w: o.width, h: o.height });
      if (random.next() < 0.6) spawnCornArc(x - 20, GROUND - 120);
    } else if (roll < 0.45 && d > 120) {
      // The oven: tall, glowing, needs a double jump. Corn tempts you over it.
      const o = OBSTACLES.oven;
      state.obstacles.push({ kind: 'oven', x, w: o.width, h: o.height });
      spawnCornArc(x - 30, GROUND - 190);
    } else if (roll < 0.6 && d > 60) {
      // Two low hurdles close together — one jump each, mind the gap.
      state.obstacles.push({ kind: 'hay', x, w: OBSTACLES.hay.width, h: OBSTACLES.hay.height });
      state.obstacles.push({ kind: 'fence', x: x + 300, w: OBSTACLES.fence.width, h: OBSTACLES.fence.height });
    } else if (roll < 0.72 && d > 240) {
      // A carving knife drops from the sky ahead — watch for the glint.
      state.obstacles.push({ kind: 'knife', x: x + 160, y: -80, vy: 0, warn: KNIFE.warnTime, stuck: 0 });
    } else if (roll < 0.86) {
      // A low line of corn on the ground, free for the taking.
      for (let i = 0; i < 4; i += 1) {
        state.pickups.push({ kind: 'corn', x: x + i * 52, y: GROUND - 46, bob: random.range(0, Math.PI * 2), taken: false });
      }
    } else if (roll < 0.94) {
      // Golden corn, high up: only a full double jump reaches it.
      state.pickups.push({ kind: 'golden', x, y: GROUND - 250, bob: 0, taken: false });
    } else if (state.lives < LIVES) {
      // A lucky feather: one life back.
      state.pickups.push({ kind: 'feather', x, y: GROUND - 150, bob: 0, taken: false });
    } else {
      spawnCornArc(x, GROUND - 120);
    }
  }

  function hitTurkey() {
    const t = state.turkey;
    state.lives -= 1;
    state.combo = 0;
    state.gap = Math.max(0, state.gap - FARMER_LUNGE);
    t.stumbleT = 0.55;
    t.invulnT = TURKEY.invulnerable;
    burstFeathers(TURKEY_X + 30, t.y - 30, 16);
    if (state.lives <= 0 || state.gap <= 0) {
      state.over = 'caught';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  /** Advance the world one fixed step. `control` is { jump, slide }. */
  function step(dt, control, demo) {
    const t = state.turkey;
    let events = EVENT_NONE;
    state.time += dt;

    // Speed grows with distance; a stumble briefly slows the turkey down.
    const target = Math.min(SPEED.max, SPEED.start + state.distanceM * SPEED.perMetre);
    const stumbleFactor = t.stumbleT > 0 ? 0.55 : 1;
    state.speed += (target * stumbleFactor - state.speed) * Math.min(1, dt * 2);
    const dx = state.speed * dt;
    state.scrollX += dx;
    if (!demo) {
      state.distanceM += dx / PX_PER_M;
      state.score += dx / PX_PER_M;
    }

    // --- turkey vertical motion ---
    if (control.jump && !demo) {
      if (t.onGround) {
        t.vy = -TURKEY.jumpVel;
        t.onGround = false;
        t.jumps = 1;
        t.squash = -0.18;
        events |= EVENT_JUMP;
      } else if (t.jumps < 2) {
        t.vy = -TURKEY.doubleJumpVel;
        t.jumps = 2;
        events |= EVENT_DOUBLE_JUMP;
        burstFeathers(TURKEY_X + 10, t.y - 6, 5);
      }
    }
    t.vy += TURKEY.gravity * dt;
    t.y += t.vy * dt;
    if (t.y >= GROUND) {
      if (!t.onGround && t.vy > 500) {
        t.squash = 0.22; // landing squash
        for (let i = 0; i < 4; i += 1) {
          addParticle({ kind: 'dust', x: TURKEY_X + random.range(0, 50), y: GROUND - 4, vx: random.range(-40, 40), vy: random.range(-50, -10), life: 0.4, maxLife: 0.4, size: random.range(5, 9), color: '#c9a06a', rot: 0, vr: 0 });
        }
      }
      t.y = GROUND;
      t.vy = 0;
      t.onGround = true;
      t.jumps = 0;
    }
    t.squash *= Math.max(0, 1 - dt * 8);

    // --- slide ---
    if (control.slide && t.onGround && !demo) {
      if (!t.sliding) { t.sliding = true; t.slideT = TURKEY.slideTime; }
      else t.slideT = TURKEY.slideTime;
    }
    if (t.sliding) {
      t.slideT -= dt;
      if (t.slideT <= 0 || !t.onGround) t.sliding = false;
    }

    // --- timers ---
    if (t.stumbleT > 0) t.stumbleT -= dt;
    if (t.invulnT > 0) t.invulnT -= dt;
    if (t.onGround) t.runPhase += dt * state.speed * 0.045;

    // --- the farmer: closes in on every stumble, falls back while clean ---
    if (!demo) {
      if (t.stumbleT <= 0 && state.gap < 200) state.gap = Math.min(200, state.gap + FARMER_RECOVER * dt);
      if (state.gap <= 0 && !state.over) {
        state.over = 'caught';
        events |= EVENT_OVER;
      }
    }

    // --- spawning ---
    state.spawnT -= dt;
    if (state.spawnT <= 0) {
      spawnPattern();
      state.spawnT = Math.max(SPAWN.min, SPAWN.base - state.speed / 900) * random.range(0.85, 1.2);
    }
    state.knifeT -= dt;
    if (state.knifeT <= 0 && state.distanceM > 200) {
      state.obstacles.push({ kind: 'knife', x: TURKEY_X + random.range(260, 520), y: -80, vy: 0, warn: KNIFE.warnTime, stuck: 0 });
      state.knifeT = random.range(3.2, 5.2);
      events |= EVENT_KNIFE;
    }

    // --- obstacles move, knives fall, ovens smoke ---
    const rect = turkeyRect(state);
    for (let i = state.obstacles.length - 1; i >= 0; i -= 1) {
      const o = state.obstacles[i];
      o.x -= dx;
      if (o.kind === 'knife') {
        if (o.warn > 0) {
          o.warn -= dt;
        } else if (o.stuck <= 0) {
          o.vy = KNIFE.fallSpeed;
          o.y += o.vy * dt;
          if (o.y + KNIFE.height >= GROUND) {
            o.y = GROUND - KNIFE.height;
            o.stuck = KNIFE.stuckTime;
          }
        } else {
          o.stuck -= dt;
        }
      } else if (o.kind === 'oven' && random.next() < 0.25) {
        addParticle({ kind: 'ember', x: o.x + random.range(20, o.w - 20), y: GROUND - o.h - 6, vx: random.range(-12, 12), vy: random.range(-70, -30), life: random.range(0.4, 0.9), maxLife: 0.9, size: random.range(2, 4), color: random.pick(['#ffb347', '#ff7a3c', '#ffd700']), rot: 0, vr: 0 });
      }
      if (o.x + o.w < -80) {
        state.obstacles.splice(i, 1);
        continue;
      }
      // Collision (only while playing, not in demo, not while invulnerable).
      if (!demo && !state.over && t.invulnT <= 0) {
        const box = o.kind === 'knife'
          ? { x: o.x, y: o.y, w: KNIFE.width, h: KNIFE.height }
          : { x: o.x, y: GROUND - o.h, w: o.w, h: o.h };
        // A sliding turkey ducks under a falling knife's handle, not its blade.
        if (overlaps(rect, box)) {
          if (o.kind === 'knife') {
            state.obstacles.splice(i, 1);
            events |= hitTurkey();
          } else {
            // Landing on top of a low obstacle is a bounce, not a hit.
            const fallingOnto = t.vy >= 0 && (rect.y + rect.h) - box.y < 18 && o.h <= 62;
            if (fallingOnto) {
              t.y = GROUND - o.h;
              t.vy = -420;
              t.onGround = false;
              t.jumps = 1;
              events |= EVENT_JUMP;
            } else {
              events |= hitTurkey();
            }
          }
          if (state.over) return events;
        }
      }
    }

    // --- pickups ---
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const p = state.pickups[i];
      p.x -= dx;
      p.bob += dt * 4;
      if (p.x < -60) {
        state.pickups.splice(i, 1);
        continue;
      }
      if (!demo && !state.over) {
        const s = PICKUP[p.kind].size;
        const box = { x: p.x - s / 2, y: p.y - s / 2 + Math.sin(p.bob) * 4, w: s, h: s };
        if (overlaps(rect, box)) {
          state.pickups.splice(i, 1);
          if (p.kind === 'corn') {
            state.combo = Math.min(COMBO_MAX, state.combo + 1);
            state.score += PICKUP.corn.points * state.combo;
            burstSparkle(p.x, p.y, '#f2c94c', 6);
            events |= EVENT_CORN;
          } else if (p.kind === 'golden') {
            state.combo = Math.min(COMBO_MAX, state.combo + 1);
            state.score += PICKUP.golden.points * state.combo;
            burstSparkle(p.x, p.y, '#ffd700', 12);
            events |= EVENT_GOLDEN;
          } else {
            if (state.lives < LIVES) state.lives += 1;
            else state.score += PICKUP.feather.points;
            burstSparkle(p.x, p.y, '#fff8ec', 10);
            events |= EVENT_FEATHER;
          }
        }
      }
    }

    // --- running dust ---
    state.dustT -= dt;
    if (t.onGround && state.dustT <= 0) {
      state.dustT = 0.09;
      addParticle({ kind: 'dust', x: TURKEY_X + 8, y: GROUND - 4, vx: random.range(-90, -30), vy: random.range(-40, -5), life: 0.45, maxLife: 0.45, size: random.range(4, 8), color: '#c9a06a', rot: 0, vr: 0 });
    }

    // --- ambient leaves and clouds ---
    state.leafT -= dt;
    if (state.leafT <= 0) {
      state.leafT = 0.5;
      state.leaves.push({ x: FIELD.width + 20, y: random.range(-10, 120), vy: random.range(24, 60), sway: random.range(0, Math.PI * 2), s: random.range(5, 11), hue: random.pick(['#d94f30', '#e8a33c', '#c96a2e', '#a34d1e']) });
    }
    for (let i = state.leaves.length - 1; i >= 0; i -= 1) {
      const l = state.leaves[i];
      l.x -= (state.speed * 0.25 + 20) * dt;
      l.y += l.vy * dt;
      l.sway += dt * 2;
      if (l.x < -20 || l.y > FIELD.height) state.leaves.splice(i, 1);
    }
    for (const c of state.clouds) {
      c.x -= (c.v + state.speed * 0.02) * dt;
      if (c.x < -160) {
        c.x = FIELD.width + 120;
        c.y = random.range(40, 190);
      }
    }

    // --- particles ---
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'feather') {
        p.vy += 320 * dt;
        p.vx *= 1 - dt * 1.5;
        p.rot += p.vr * dt;
      } else if (p.kind === 'dust') {
        p.vy -= 20 * dt;
        p.size += dt * 10;
      } else if (p.kind === 'ember') {
        p.vy -= 30 * dt;
      }
    }

    // --- escape! ---
    if (!demo && !state.over && state.distanceM >= GOAL_M) {
      state.over = 'escaped';
      events |= EVENT_OVER;
    }
    return events;
  }

  function reset() {
    state.time = 0;
    state.distanceM = 0;
    state.score = 0;
    state.lives = LIVES;
    state.combo = 0;
    state.speed = SPEED.start;
    state.gap = FARMER_START_GAP;
    state.scrollX = 0;
    state.spawnT = 0.8;
    state.knifeT = 4;
    state.dustT = 0;
    state.leafT = 0;
    state.over = null;
    const t = state.turkey;
    t.y = GROUND;
    t.vy = 0;
    t.jumps = 0;
    t.sliding = false;
    t.slideT = 0;
    t.onGround = true;
    t.stumbleT = 0;
    t.invulnT = 0;
    t.runPhase = 0;
    t.squash = 0;
    state.obstacles.length = 0;
    state.pickups.length = 0;
    state.particles.length = 0;
  }

  return { state, step, reset };
}
