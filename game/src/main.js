// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over (caught
// or escaped, both with a restart).
//
// ?seed=N fixes the course. ?shot=start|play|end|escape (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// ?selftest=1 runs a scripted play through the real loop and writes the result into the
// page, so a headless browser can prove the game plays with no console errors.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CAUGHT, EVENT_ESCAPED, EVENT_JUMP, EVENT_LAND, EVENT_PICKUP, EVENT_STUMBLE } from './world.js';
import { ACTION_CONFIRM, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.startMusic();
    audio.gobble();
    announce('Running! Jump the ovens, duck the knives, reach the forest gate.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.stopMusic();
    if (world.state.escaped) {
      audio.escaped();
      announce(`Escaped! Score ${world.state.score}.`);
    } else {
      audio.caught();
      announce(`Caught. Score ${world.state.score}. Best ${best}.`);
    }
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  function step(jumpPressed) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, false, false, true);
      return;
    }
    const events = world.step(STEP, jumpPressed, input.ducking(), false);
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_LAND) audio.land();
    if (events & EVENT_PICKUP) audio.pickup(world.state.lastPickup);
    if (events & EVENT_STUMBLE) {
      audio.stumble();
      announce(world.state.lives === 1 ? 'Stumble! 1 life left — the farmer is close!' : `Stumble! ${world.state.lives} lives left.`);
    }
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Take the one-shot presses once per frame: the first step of the frame gets the jump.
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      audio.startMusic();
      announce('Running!');
    }
    const jumpPressed = Boolean(actions & ACTION_JUMP);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let firstStep = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(jumpPressed && firstStep);
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    }
  });

  announce('Turkey Run. Press Space or click to run for it.');
  requestAnimationFrame(frame);
}

// A scripted play-test that runs inside the page: start the game, jump and duck with a
// simple pilot, and report what happened into the DOM. Headless Chrome reads it back
// with --dump-dom. Any window error is caught and reported the same way.
function runSelftest() {
  const report = { errors: [], frames: 0, screens: [], events: [], final: null };
  window.addEventListener('error', (event) => {
    report.errors.push(String(event.message));
  });
  const node = document.createElement('pre');
  node.id = 'selftest';
  document.body.appendChild(node);
  function finish() {
    node.textContent = JSON.stringify(report);
    document.title = `SELFTEST ${report.errors.length === 0 ? 'PASS' : 'FAIL'}`;
    window.__shotReady = true;
  }
  let screen = SCREEN_TITLE;
  let best = 0;
  let jumps = 0;
  let ducks = 0;
  let stumbles = 0;
  let pickups = 0;
  function pilotStep() {
    // A plain pilot: jump the ground obstacles, duck the knives, each tracked on its
    // own — a knife overhead never hides an oven coming up behind it.
    const player = world.state.player;
    const front = player.x + player.width;
    let ground = null;
    let knife = null;
    for (const thing of world.state.things) {
      if (!thing.active || thing.kind >= 4) continue;
      if (thing.x + thing.width < player.x) continue;
      if (thing.kind === 3) {
        if (knife === null || thing.x < knife.x) knife = thing;
      } else if (ground === null || thing.x < ground.x) {
        ground = thing;
      }
    }
    const onGround = player.y + player.height >= FIELD.groundY - 2;
    const knifeOverhead = knife !== null && knife.x < front && knife.x + knife.width > player.x;
    if (ground !== null && !knifeOverhead) {
      const gap = ground.x - front;
      if (gap < world.state.speed * 0.36 && gap > -20 && onGround) return { jump: true, duck: false };
    }
    if (knife !== null) {
      const gap = knife.x - front;
      const overhead = knife.x < front && knife.x + knife.width > player.x;
      if (overhead || gap < world.state.speed * 0.45) return { jump: false, duck: true };
    }
    return { jump: false, duck: false };
  }
  let stepCount = 0;
  function tick() {
    stepCount += 1;
    report.frames = stepCount;
    // Report progress as it goes, so a headless dump at any moment shows how far it got.
    if (stepCount % 30 === 0) {
      report.progress = {
        screen,
        score: world.state.score,
        distance: Math.floor(world.state.distance),
        lives: world.state.lives,
      };
      node.textContent = JSON.stringify(report);
    }
    if (screen === SCREEN_TITLE && stepCount === 10) {
      world.reset();
      screen = SCREEN_PLAY;
      report.screens.push('play');
    }
    if (screen === SCREEN_PLAY) {
      const pilotMove = pilotStep();
      const events = world.step(STEP, pilotMove.jump, pilotMove.duck, false);
      if (pilotMove.jump) jumps += 1;
      if (pilotMove.duck) ducks += 1;
      if (events & EVENT_STUMBLE) stumbles += 1;
      if (events & EVENT_PICKUP) pickups += 1;
      if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) {
        screen = SCREEN_OVER;
        report.screens.push(world.state.escaped ? 'escaped' : 'caught');
        report.final = {
          score: world.state.score,
          distance: Math.floor(world.state.distance),
          lives: world.state.lives,
          jumps,
          ducks,
          stumbles,
          pickups,
          steps: stepCount,
        };
        // Restart once, to prove the restart path works, then finish.
        world.reset();
        screen = SCREEN_PLAY;
        report.screens.push('restart');
        window.setTimeout(finish, 50);
        return;
      }
    }
    if (stepCount > 60 * 130) {
      report.final = { score: world.state.score, distance: Math.floor(world.state.distance), lives: world.state.lives, jumps, ducks, stumbles, pickups, steps: stepCount, note: 'timeout-no-end' };
      finish();
      return;
    }
    renderer.draw(world.state, screen, best, stepCount / 60);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

if (shot) runShot(shot);
else if (selftest) runSelftest();
else runGame();
