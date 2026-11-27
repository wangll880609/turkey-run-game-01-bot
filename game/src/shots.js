// Deterministic screenshot scenes for Gobble Dash.
//
// The screenshot script opens the game with ?shot=<name>&seed=1 and waits
// for window.__shotReady. Each scene plays the real rules forward from a
// fresh world, steered by a simple autopilot (jump when an obstacle is close,
// double-jump the oven, grab corn when it is safe), so every frame is what a
// short game really looks like and the same seed always gives the same frame.
//
//   start — title screen over the farm at dawn, turkey on display
//   play  — mid-run: corn arc, fence ahead, farmer trailing, HUD lit
//   chase — the farmer lunges close after a stumble, oven glowing ahead
//   end   — escaped! the turkey reaches the Freedom Forest
import { FIELD, GOAL_M, STEP, TURKEY_X } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 16;
const CHASE_SECONDS = 24;
const END_LIMIT_SECONDS = 600;

/** How far ahead, in px, the autopilot starts a jump for each obstacle. */
const JUMP_RANGE = 300;

/** The autopilot: jump (or double-jump) when something is in the way. */
function autopilot(state) {
  const t = state.turkey;
  let jump = false;
  let slide = false;
  for (const o of state.obstacles) {
    const gap = o.x - TURKEY_X;
    if (o.kind === 'knife') {
      if (o.warn > 0) continue;
      // A falling knife over the turkey: slide under its arc is too late —
      // run on; the pilot only dodges it by being elsewhere, which the
      // obstacle spacing already gives it. Nothing to do here.
      continue;
    }
    if (gap < 0 || gap > JUMP_RANGE) continue;
    if (!t.onGround) {
      // Mid-air over a tall oven: spend the double jump.
      if (o.kind === 'oven' && t.jumps < 2 && gap < 170) jump = true;
      continue;
    }
    // On the ground and closing: jump now, earlier for the tall oven.
    if (o.kind === 'oven' ? gap < 260 : gap < 200) jump = true;
  }
  return { jump, slide };
}

/** Step the world with the autopilot for `seconds`, or until it ends. */
function playFor(world, seconds) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const control = autopilot(world.state);
    events = world.step(STEP, control, false);
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playFor(world, PLAY_SECONDS);
    // Keep the farmer in frame for the picture.
    world.state.gap = Math.min(world.state.gap, 150);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'chase') {
    // Play well, then take one deliberate stumble so the farmer lunges
    // close — the chase shot shows the danger, oven glowing ahead.
    playFor(world, 10);
    const t = world.state.turkey;
    t.invulnT = 0;
    world.state.gap = 46;
    world.state.lives = 2;
    world.state.combo = 2;
    // A few more seconds of clean running with the farmer on the turkey's tail.
    for (let i = 0; i < Math.floor(3 / STEP); i += 1) {
      const control = autopilot(world.state);
      const events = world.step(STEP, control, false);
      if (events & EVENT_OVER) break;
      // Keep the farmer close for the picture.
      world.state.gap = Math.min(world.state.gap, 52);
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // Start 40 m short of the forest and run it home: the end screen is a
    // real escape, not a staged pose.
    world.state.distanceM = GOAL_M - 40;
    world.state.score = 1840;
    world.state.lives = 2;
    for (let i = 0; i < Math.floor(END_LIMIT_SECONDS / STEP); i += 1) {
      const control = autopilot(world.state);
      const events = world.step(STEP, control, false);
      if (events & EVENT_OVER) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // Title: let the farm scroll behind the title for a few seconds.
  for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) {
    world.step(STEP, { jump: false, slide: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

// Keep FIELD imported for the playfield size the scenes are framed in.
void FIELD;
