// Gobble Dash — The Great Turkey Escape: every tuning number and colour in
// one place. The playfield is a fixed 1280x720 logical area; the renderer
// scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** The turkey runs at this x; the world scrolls past it. */
export const TURKEY_X = 230;

export const TURKEY = {
  width: 64,
  height: 58,
  slideHeight: 34,
  gravity: 2600,
  jumpVel: 980,
  doubleJumpVel: 880,
  slideTime: 0.55,
  /** Seconds of mercy after a hit, during which nothing else can hurt it. */
  invulnerable: 1.6,
};

export const LIVES = 3;

/** Distance, in metres, to the Freedom Forest: reach it and the turkey escapes. */
export const GOAL_M = 1500;

/** The farmer starts this far behind the turkey (px) and wins at 0. */
export const FARMER_START_GAP = 190;
/** How far the farmer lunges forward on every stumble. */
export const FARMER_LUNGE = 62;
/** How fast the turkey pulls away again while running clean (px per second). */
export const FARMER_RECOVER = 7;

export const SPEED = { start: 300, perMetre: 0.22, max: 640 };

/** Pixels of run per metre of distance. */
export const PX_PER_M = 50;

/** Obstacle shapes. height is measured up from the ground line. */
export const OBSTACLES = {
  fence: { width: 30, height: 62 },
  hay: { width: 78, height: 58 },
  oven: { width: 96, height: 118 },
};

export const KNIFE = {
  width: 26,
  height: 64,
  /** Seconds of warning glint before a knife starts falling. */
  warnTime: 0.55,
  fallSpeed: 1150,
  /** Seconds a landed knife stays stuck in the ground. */
  stuckTime: 0.9,
};

export const PICKUP = {
  corn: { size: 26, points: 10 },
  golden: { size: 30, points: 50 },
  feather: { size: 28, points: 25 },
};

/** Combo: each corn in a row without a hit raises the multiplier, to x3. */
export const COMBO_MAX = 3;

/** Spawn pacing, in seconds of run between spawns (shrinks as speed rises). */
export const SPAWN = { base: 1.05, min: 0.55 };

export const PALETTE = {
  skyTop: '#ff9e57',
  skyMid: '#ffc98a',
  skyLow: '#ffe9bd',
  sun: '#fff3c4',
  hillFar: '#c98a4b',
  hillNear: '#a86f35',
  barn: '#8e3b2f',
  barnRoof: '#6e2b22',
  ground: '#7a5230',
  groundTop: '#8a6238',
  grass: '#5d8a3c',
  grassDark: '#4a7030',
  turkeyBody: '#8a5a2b',
  turkeyDark: '#6b4420',
  turkeyLight: '#b07a3e',
  tail: ['#c96a2e', '#e08a2e', '#d94f30', '#a34d1e', '#e8b13c'],
  head: '#e8d9c0',
  wattle: '#e5534b',
  beak: '#f2a93b',
  farmerShirt: '#3e6fb0',
  farmerOveralls: '#2f4d7d',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9b25f',
  ovenBrick: '#9c4a34',
  ovenDark: '#7c3626',
  ovenGlow: '#ffb347',
  knifeBlade: '#dfe5ec',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#5d8a3c',
  golden: '#ffd700',
  text: '#fff8ec',
  textDark: '#3a2415',
  muted: '#7a5a40',
  panel: 'rgba(58, 36, 21, 0.82)',
  danger: '#e5484d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
