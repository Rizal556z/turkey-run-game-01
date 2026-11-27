// The screenshot scenes behind ?shot=start|play|end|escape. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by an autopilot (jump the
// ovens and fences, duck the knives, chase the corn), so the frame is what a short game
// really looks like and the same seed always gives the same frame. The end scene's pilot
// is careless on purpose, so it is caught out once the course speeds up, as a hurried
// player is; the escape scene's pilot is careful and runs the whole 1000 m.
import { ESCAPE_DISTANCE, FIELD, STEP } from './config.js';
import { KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const ESCAPE_LIMIT_SECONDS = 600;
/** Jump when the threat is this many seconds away: the jump's arc then covers the
 * obstacle instead of landing on it. Duck a little earlier, while still on the ground. */
const JUMP_LEAD = 0.36;
const DUCK_LEAD = 0.45;

function nextThreats(state) {
  const player = state.player;
  const front = player.x + player.width;
  let ground = null;
  let knife = null;
  for (let index = 0; index < state.things.length; index += 1) {
    const thing = state.things[index];
    if (!thing.active || thing.kind >= 4) continue;
    // Fully past the turkey's rear: no longer a decision to make. (The rear, not the
    // front: a knife whose tail still overlaps the turkey must be ducked under.)
    if (thing.x + thing.width < player.x) continue;
    if (thing.kind === KIND_KNIFE) {
      if (knife === null || thing.x < knife.x) knife = thing;
    } else if (ground === null || thing.x < ground.x) {
      ground = thing;
    }
  }
  return { ground, knife };
}

/** Jump for anything on the ground, duck for a knife. Ground threats outrank knives —
 * an oven must be jumped even while a knife is near — and a knife keeps the turkey
 * ducking until its trailing edge has cleared the turkey. The lead times scale with
 * speed, so the same pilot works from the farmyard to the kitchen. `late` shrinks the
 * lead, so the end scene's pilot reacts too late and gets caught. */
function autopilot(state, late) {
  const player = state.player;
  const front = player.x + player.width;
  const { ground, knife } = nextThreats(state);
  const onGround = player.y + player.height >= FIELD.groundY - 2;
  // A knife overhead outranks the oven: jumping into it is a stumble, and the oven's
  // jump still has room once the knife has cleared.
  const knifeOverhead = knife !== null && knife.x < front && knife.x + knife.width > player.x;
  if (ground !== null && !knifeOverhead) {
    const gap = ground.x - front;
    const lead = JUMP_LEAD * state.speed - late;
    if (gap < lead && gap > -20 && onGround) return { jump: true, duck: false };
  }
  if (knife !== null) {
    const gap = knife.x - front;
    const overhead = knife.x < front && knife.x + knife.width > player.x;
    if (overhead || gap < DUCK_LEAD * state.speed - late) return { jump: false, duck: true };
  }
  return { jump: false, duck: false };
}

/**
 * Set `world` to the named scene (start, play, end or escape; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end' && name !== 'escape') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, false, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'play' ? PLAY_SECONDS : name === 'escape' ? ESCAPE_LIMIT_SECONDS : END_LIMIT_SECONDS;
  const late = name === 'end' ? 130 : 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    const pilot = autopilot(world.state, late);
    world.step(STEP, pilot.jump, pilot.duck, false);
    if (world.state.over) break;
    if (name === 'escape' && world.state.distance >= ESCAPE_DISTANCE) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
