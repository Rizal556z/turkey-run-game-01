// The game's rules and state, with no drawing and no browser in it: the turkey's run and
// jumps, the scrolling course of ovens, hay bales, fences and flying carving knives, the
// corn and feathers to grab, the farmer closing in behind, the distance to the forest gate
// and the three stumbles that end the escape. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react (and play sounds) without the world
// knowing about screens or speakers. Nothing here allocates after createWorld returns.

import {
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  LIVES,
  OBSTACLE,
  PICKUP,
  PLAYER,
  PX_PER_METRE,
  SPEED,
  STAGES,
} from './config.js';

export const KIND_OVEN = 0;
export const KIND_HAY = 1;
export const KIND_FENCE = 2;
export const KIND_KNIFE = 3;
export const KIND_CORN = 4;
export const KIND_FEATHER = 5;
export const KIND_PIE = 6;

export const EVENT_JUMP = 1;
export const EVENT_DOUBLE_JUMP = 2;
export const EVENT_LAND = 4;
export const EVENT_PICKUP = 8;
export const EVENT_STUMBLE = 16;
export const EVENT_CAUGHT = 32;
export const EVENT_ESCAPED = 64;

/** Obstacles and pickups share one pool, allocated once at boot. */
const POOL_SIZE = 48;

/** Dust puffs kicked up by the turkey's feet, also allocated once. */
const PARTICLE_POOL = 24;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function stageAt(distance) {
  let stage = STAGES[0];
  for (const candidate of STAGES) {
    if (distance >= candidate.from) stage = candidate;
  }
  return stage;
}

export function speedAt(distance) {
  return Math.min(SPEED.max, SPEED.start + distance * SPEED.perMetre);
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x,
    y: FIELD.groundY - PLAYER.height,
    width: PLAYER.width,
    height: PLAYER.height,
    vy: 0,
    jumps: 0,
    ducking: false,
    invulnerable: 0,
    runPhase: 0,
    stumbleTime: 0,
  };
  const farmer = { gap: FARMER.startGap, runPhase: 0 };
  const things = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    things.push({ active: false, kind: KIND_OVEN, x: 0, y: 0, width: 0, height: 0, points: 0, wobble: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 0 });
  }
  const state = {
    player,
    farmer,
    things,
    particles,
    score: 0,
    distance: 0,
    lives: LIVES,
    elapsed: 0,
    speed: SPEED.start,
    stage: STAGES[0],
    over: false,
    escaped: false,
    obstacleTimer: 1.1,
    pickupTimer: 0.7,
    dustTimer: 0,
    scroll: 0,
    lastPickup: '',
  };

  // Pickup points are kept apart from distance points so the score never double-counts.
  let pickupPoints = 0;

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.jumps = 0;
    player.ducking = false;
    player.invulnerable = 0;
    player.runPhase = 0;
    player.stumbleTime = 0;
    farmer.gap = FARMER.startGap;
    farmer.runPhase = 0;
    for (const thing of things) thing.active = false;
    for (const particle of particles) particle.active = false;
    state.score = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.elapsed = 0;
    state.speed = SPEED.start;
    state.stage = STAGES[0];
    state.over = false;
    state.escaped = false;
    state.obstacleTimer = 1.1;
    state.pickupTimer = 0.7;
    state.dustTimer = 0;
    state.scroll = 0;
    state.lastPickup = '';
    pickupPoints = 0;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  /** A puff of dust at the turkey's feet: a soft kick-up while running, a burst on landing. */
  function spawnDust(count, spread) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      particle.active = true;
      particle.x = player.x + 8 + random() * 30;
      particle.y = FIELD.groundY - 4 - random() * 8;
      particle.vx = -40 - random() * 60;
      particle.vy = -30 - random() * 50;
      particle.maxLife = 0.4 + random() * 0.3;
      particle.life = particle.maxLife;
      particle.size = (4 + random() * 6) * spread;
    }
  }

  function freeThing() {
    for (let index = 0; index < things.length; index += 1) {
      if (!things[index].active) return things[index];
    }
    return null;
  }

  function spawnObstacle() {
    const thing = freeThing();
    if (thing === null) return false;
    // Knives grow more common as the escape deepens: the kitchen fights back.
    const knifeChance = 0.24 + Math.min(0.18, state.distance / 1000);
    const roll = random();
    const x = FIELD.width + 60;
    if (roll < knifeChance) {
      thing.kind = KIND_KNIFE;
      thing.width = OBSTACLE.knife.width;
      thing.height = OBSTACLE.knife.height;
    } else if (roll < knifeChance + 0.26) {
      thing.kind = KIND_OVEN;
      thing.width = OBSTACLE.oven.width;
      thing.height = OBSTACLE.oven.height;
    } else if (roll < knifeChance + 0.46) {
      thing.kind = KIND_HAY;
      thing.width = OBSTACLE.hay.width;
      thing.height = OBSTACLE.hay.height;
    } else {
      thing.kind = KIND_FENCE;
      thing.width = OBSTACLE.fence.width;
      thing.height = OBSTACLE.fence.height;
    }
    thing.active = true;
    thing.x = x;
    thing.y = thing.kind === KIND_KNIFE
      ? FIELD.groundY - OBSTACLE.knife.hover
      : FIELD.groundY - thing.height;
    thing.points = 0;
    thing.wobble = random() * Math.PI * 2;
    // A knife often trails a ground obstacle, so the turkey must jump and then duck in
    // one breath — the combo that catches a careless runner. It trails far enough
    // behind (about a second of run) that landing and ducking stays possible, and the
    // next obstacle waits a breath longer, so a knife never crowds the hazard after it.
    let combo = false;
    if (thing.kind !== KIND_KNIFE && random() < 0.18 + Math.min(0.18, state.distance / 2500)) {
      const knife = freeThing();
      if (knife !== null) {
        knife.active = true;
        knife.kind = KIND_KNIFE;
        knife.width = OBSTACLE.knife.width;
        knife.height = OBSTACLE.knife.height;
        knife.x = x + 430 + random() * 60;
        knife.y = FIELD.groundY - OBSTACLE.knife.hover;
        knife.points = 0;
        knife.wobble = random() * Math.PI * 2;
        combo = true;
      }
    }
    return combo;
  }

  function spawnPickup() {
    const thing = freeThing();
    if (thing === null) return;
    const roll = random();
    if (roll < 0.62) {
      thing.kind = KIND_CORN;
      thing.width = PICKUP.corn.size;
      thing.height = PICKUP.corn.size;
      thing.points = PICKUP.corn.points;
    } else if (roll < 0.9) {
      thing.kind = KIND_FEATHER;
      thing.width = PICKUP.feather.size;
      thing.height = PICKUP.feather.size;
      thing.points = PICKUP.feather.points;
    } else {
      thing.kind = KIND_PIE;
      thing.width = PICKUP.pie.size;
      thing.height = PICKUP.pie.size;
      thing.points = PICKUP.pie.points;
    }
    thing.active = true;
    thing.x = FIELD.width + 40;
    // Corn rides low enough to grab on the run, feathers and pie hang on a jump arc.
    thing.y = thing.kind === KIND_CORN
      ? FIELD.groundY - 60 - random() * 40
      : FIELD.groundY - 150 - random() * 90;
    thing.wobble = random() * Math.PI * 2;
  }

  function obstacleGap() {
    const shrink = 1 - Math.min(0.35, state.distance * OBSTACLE.gapShrinkPerMetre);
    return (OBSTACLE.gapMin + random() * (OBSTACLE.gapMax - OBSTACLE.gapMin)) * shrink;
  }

  /**
   * One fixed step. `jump` is a fresh press this step, `duck` is held, `attract` is the
   * turkey's box this step (it shrinks while ducking). With `harmless` set (the title
   * screen's backdrop) the world scrolls but nothing touches the player and nothing scores.
   */
  function step(dt, jump, duck, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.speed = speedAt(state.distance);
    state.stage = stageAt(state.distance);

    const groundY = FIELD.groundY;
    const onGround = player.y + player.height >= groundY - 0.5;

    // The turkey's legs: jump, double jump, duck, and gravity. Standing up out of a
    // duck keeps the feet where they are, so a jump out of a duck starts from the ground
    // instead of snapping the turkey down mid-air.
    const wasDucking = player.ducking;
    player.ducking = duck && onGround;
    if (!player.ducking && wasDucking) player.y -= PLAYER.height - PLAYER.duckHeight;
    if (jump && !player.ducking) {
      if (onGround) {
        player.vy = -PLAYER.jumpVelocity;
        player.jumps = 1;
        events |= EVENT_JUMP;
      } else if (player.jumps < PLAYER.maxJumps) {
        player.vy = -PLAYER.doubleJumpVelocity;
        player.jumps += 1;
        events |= EVENT_DOUBLE_JUMP;
      }
    }
    player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    if (player.y + player.height >= groundY) {
      if (!onGround && player.vy > 500) events |= EVENT_LAND;
      player.y = groundY - player.height;
      player.vy = 0;
      player.jumps = 0;
    }
    player.height = player.ducking ? PLAYER.duckHeight : PLAYER.height;
    if (player.ducking) player.y = groundY - player.height;
    player.runPhase += dt * (onGround ? state.speed / 34 : 0);
    if (player.stumbleTime > 0) player.stumbleTime -= dt;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // Dust: a burst on landing, and a steady kick-up while the turkey runs on the ground.
    if (events & EVENT_LAND) spawnDust(6, 1.4);
    else if (player.y + player.height >= groundY - 0.5 && !player.ducking) {
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        spawnDust(1, 1);
        state.dustTimer = 0.12;
      }
    }

    // The scroll is the escape: distance grows, and the score is distance plus pickups.
    const advance = (state.speed * dt) / PX_PER_METRE;
    state.distance += advance;
    state.scroll += state.speed * dt;
    state.score = Math.floor(state.distance) + pickupPoints;

    // The farmer: he gains on every stumble and slowly loses ground to a clean run.
    if (player.stumbleTime <= 0) {
      farmer.gap = Math.min(FARMER.startGap, farmer.gap + FARMER.recoverRate * dt);
    }
    farmer.runPhase += dt * (state.speed / 30);

    // Spawning, paced by the run speed so the course stays passable.
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      const combo = spawnObstacle();
      state.obstacleTimer = obstacleGap() + (combo ? 0.55 : 0);
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickup();
      state.pickupTimer = PICKUP.interval * (0.7 + random() * 0.7);
    }

    // Everything scrolls left; knives wobble as they fly.
    for (let index = 0; index < things.length; index += 1) {
      const thing = things[index];
      if (!thing.active) continue;
      thing.x -= state.speed * dt;
      if (thing.kind === KIND_KNIFE) {
        thing.wobble += dt * 6;
        thing.y = FIELD.groundY - OBSTACLE.knife.hover + Math.sin(thing.wobble) * 10;
      } else if (thing.kind >= KIND_CORN) {
        thing.wobble += dt * 3;
      }
      if (thing.x + thing.width < -80) {
        thing.active = false;
        continue;
      }
      if (harmless || player.invulnerable > 0) continue;
      const turkeyBox = { x: player.x + 8, y: player.y, width: player.width - 16, height: player.height };
      if (!overlaps(thing, turkeyBox)) continue;
      if (thing.kind >= KIND_CORN) {
        thing.active = false;
        pickupPoints += thing.points;
        state.lastPickup = thing.kind === KIND_CORN ? 'corn' : thing.kind === KIND_FEATHER ? 'feather' : 'pie';
        events |= EVENT_PICKUP;
      } else {
        // A stumble: the obstacle is cleared, a life goes, the farmer closes in.
        thing.active = false;
        state.lives -= 1;
        player.invulnerable = PLAYER.invulnerable;
        player.stumbleTime = 0.55;
        farmer.gap -= FARMER.stumbleGain;
        events |= EVENT_STUMBLE;
        if (state.lives <= 0 || farmer.gap <= FARMER.catchGap) {
          state.over = true;
          state.escaped = false;
          events |= EVENT_CAUGHT;
        }
      }
    }

    // The dust drifts with the world and fades.
    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      if (!particle.active) continue;
      particle.x -= state.speed * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 60 * dt;
      particle.life -= dt;
      if (particle.life <= 0 || particle.x < -20) particle.active = false;
    }

    // The forest gate: reaching it ends the run in freedom.
    if (!state.over && state.distance >= ESCAPE_DISTANCE) {
      state.over = true;
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }
    return events;
  }

  return { state, reset, step };
}
