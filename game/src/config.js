// Every tuning number and colour for Turkey Run, in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The turkey runs right and the world scrolls left; distance is measured
// in metres and freedom waits at the forest gate, 1000 m from the farmhouse door.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of scroll per metre of escape. */
export const PX_PER_METRE = 40;

/** The distance, in metres, where the forest gate stands and the turkey is free. */
export const ESCAPE_DISTANCE = 1000;

export const PLAYER = {
  x: 260,
  width: 64,
  height: 96,
  duckHeight: 52,
  gravity: 2600,
  jumpVelocity: 1120,
  doubleJumpVelocity: 880,
  /** How many times the turkey may leave the ground before landing again. */
  maxJumps: 2,
  /** Seconds of mercy after a stumble, during which the farmer cannot catch the turkey. */
  invulnerable: 1.6,
};

/** Stumbles the turkey can take before the farmer grabs it. */
export const LIVES = 3;

/** The farmer starts this far behind the turkey, in pixels, and closes in on every stumble. */
export const FARMER = {
  startGap: 230,
  stumbleGain: 85,
  /** The gap at or below which the farmer grabs the turkey outright. */
  catchGap: 42,
  /** Pixels per second the gap reopens while the turkey runs clean. */
  recoverRate: 14,
};

export const SPEED = {
  start: 380,
  perMetre: 0.38,
  max: 700,
};

/** Obstacles. An oven or a hay bale is jumped over; a carving knife flies at head height
 * and must be ducked under. Every obstacle's gap after it is scaled to the run speed, so
 * the course is always passable. */
export const OBSTACLE = {
  oven: { width: 88, height: 128 },
  hay: { width: 78, height: 74 },
  fence: { width: 34, height: 96 },
  knife: { width: 118, height: 34, hover: 148 },
  /** Seconds of run between one obstacle and the next, shrinking as the turkey escapes.
   * Never below one full jump's airtime plus a breath, so the turkey always lands
   * before the next hazard. */
  gapMin: 1.35,
  gapMax: 2.1,
  gapShrinkPerMetre: 0.0002,
};

/** Pickups: corn is worth a little, a golden feather more, a slice of pumpkin pie the most. */
export const PICKUP = {
  corn: { size: 30, points: 10 },
  feather: { size: 26, points: 25 },
  pie: { size: 34, points: 50 },
  /** Seconds between pickup spawns, on average. */
  interval: 1.15,
};

/** The three legs of the escape, each with its own sky, ground and dangers. */
export const STAGES = [
  { name: 'The Farmyard', from: 0, skyTop: '#f7b267', skyBottom: '#f4845f', ground: '#7a5a34', grass: '#8a9a3b', far: '#c96f3f', near: '#a85f33' },
  { name: 'The Barn', from: 300, skyTop: '#e2725b', skyBottom: '#8e4a5e', ground: '#5d4630', grass: '#6e7d33', far: '#7a4a3a', near: '#5f3d2c' },
  { name: 'The Kitchen Gauntlet', from: 650, skyTop: '#5e548e', skyBottom: '#231942', ground: '#46382a', grass: '#4d6330', far: '#3d3355', near: '#2c2440' },
  { name: 'The Forest Gate', from: 900, skyTop: '#2d6a4f', skyBottom: '#74c69d', ground: '#386641', grass: '#52b788', far: '#1b4332', near: '#14301f' },
];

export const PALETTE = {
  backdrop: '#1d1420',
  panel: '#241a26',
  panelEdge: '#f2c94c',
  text: '#fff6e5',
  muted: '#d8c9a8',
  accent: '#f2c94c',
  danger: '#e5534b',
  turkeyBody: '#8a5230',
  turkeyBelly: '#c98a4b',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#7a3b1e'],
  head: '#f4ede1',
  beak: '#e8a33c',
  wattle: '#e5534b',
  farmerShirt: '#4a6fa5',
  farmerOveralls: '#3b4a6b',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9a441',
  ovenBody: '#3d3d4d',
  ovenDoor: '#ff9e57',
  knifeBlade: '#dfe3ea',
  knifeHandle: '#5b3a1e',
  hay: '#d9a441',
  fence: '#6b4423',
  corn: '#f2c94c',
  feather: '#ffd94d',
  pie: '#e2725b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
