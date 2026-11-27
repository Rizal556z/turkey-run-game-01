// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Parallax autumn scenery (sky, sun, clouds, hills, barn, fence, pumpkins), a
// hand-drawn running turkey, the farmer chasing behind it, ovens, hay bales, fences and
// flying carving knives, and the HUD and panels in canvas text.

import { ESCAPE_DISTANCE, FIELD, FONT, LIVES, PALETTE, PLAYER } from './config.js';
import {
  KIND_CORN,
  KIND_FENCE,
  KIND_FEATHER,
  KIND_HAY,
  KIND_KNIFE,
  KIND_OVEN,
  KIND_PIE,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 720, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 22;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const distanceLabel = cachedLabel('Distance ');
  const finalLabel = cachedLabel('Score ');
  const distanceFinalLabel = cachedLabel('Distance ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function ellipse(cx, cy, rx, ry) {
    context.beginPath();
    context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** The turkey: a fan of four tail feathers, a round brown body, a small head with a red
   * wattle and an orange beak, and two legs that run. It ducks by squashing flat. */
  function drawTurkey(player, time) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const ducking = player.height < PLAYER.height;
    const airborne = player.y + player.height < FIELD.groundY - 2;
    const legSwing = airborne ? 0.5 : Math.sin(player.runPhase * 2.4) * 0.45;
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0;
    if (blink) return;

    // Legs, tucked while airborne, pumping while running.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(cx - 10, base - 14);
    context.lineTo(cx - 14 + legSwing * 18, base + 2);
    context.moveTo(cx + 10, base - 14);
    context.lineTo(cx + 14 - legSwing * 18, base + 2);
    context.stroke();

    // Tail fan, fanned wide and bobbing with the run.
    const fan = ducking ? 0.5 : 1;
    for (let index = 0; index < 4; index += 1) {
      context.fillStyle = PALETTE.tail[index];
      context.save();
      context.translate(cx - 26, base - 26 * fan);
      context.rotate(-0.7 + index * 0.45);
      context.beginPath();
      context.ellipse(0, -26 * fan, 13, 30 * fan, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    // Body and belly.
    context.fillStyle = PALETTE.turkeyBody;
    ellipse(cx, base - 34 * fan, 30, 32 * fan);
    context.fillStyle = PALETTE.turkeyBelly;
    ellipse(cx + 8, base - 28 * fan, 18, 20 * fan);

    // Head, beak and wattle, stretched forward while running.
    const headX = cx + 22;
    const headY = base - 66 * fan;
    context.fillStyle = PALETTE.head;
    ellipse(headX, headY, 13, 13);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(headX + 10, headY - 2);
    context.lineTo(headX + 24, headY + 3);
    context.lineTo(headX + 10, headY + 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    ellipse(headX + 12, headY + 10, 4, 7);
    context.fillStyle = '#241a26';
    ellipse(headX + 4, headY - 4, 2.5, 2.5);
    void time;
  }

  /** The farmer: tall, flat-capped, apron over a checked shirt, pitchfork in hand, always
   * a few strides behind. His stride matches the turkey's run speed. */
  function drawFarmer(gap, runPhase) {
    const x = PLAYER.x - gap;
    if (x + 70 < 0) return;
    const base = FIELD.groundY;
    const swing = Math.sin(runPhase * 2.4) * 0.5;
    const bob = Math.abs(Math.sin(runPhase * 2.4)) * 4;

    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 28, base - 52 - bob);
    context.lineTo(x + 14 + swing * 22, base);
    context.moveTo(x + 40, base - 52 - bob);
    context.lineTo(x + 54 - swing * 22, base);
    context.stroke();

    // Body: overalls and shirt.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x + 12, base - 108 - bob, 48, 58);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x + 16, base - 88 - bob, 40, 40);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x + 12, base - 108 - bob, 48, 12);

    // Arms, one reaching forward for the turkey.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x + 56, base - 96 - bob);
    context.lineTo(x + 78, base - 78 - bob + swing * 8);
    context.moveTo(x + 16, base - 96 - bob);
    context.lineTo(x + 2, base - 74 - bob - swing * 8);
    context.stroke();

    // Head, moustache and flat cap.
    context.fillStyle = PALETTE.farmerSkin;
    ellipse(x + 36, base - 126 - bob, 15, 15);
    context.fillStyle = '#5b3a1e';
    context.fillRect(x + 24, base - 122 - bob, 24, 6);
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(x + 18, base - 142 - bob, 38, 8);
    context.fillRect(x + 22, base - 152 - bob, 30, 12);
    context.fillStyle = '#241a26';
    ellipse(x + 42, base - 128 - bob, 2, 2);
  }

  /** A kitchen oven on wheels, its door glowing hot, smoke curling from the chimney. */
  function drawOven(thing) {
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(thing.x, thing.y, thing.width, thing.height);
    context.fillStyle = '#2b2b38';
    context.fillRect(thing.x + 8, thing.y + 8, thing.width - 16, thing.height - 16);
    // Glowing door with a turkey-shaped warning: dinner is in there.
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(thing.x + 18, thing.y + 34, thing.width - 36, 52);
    context.fillStyle = '#7a2d12';
    context.fillRect(thing.x + 18, thing.y + 34, thing.width - 36, 8);
    context.fillStyle = '#fff6e5';
    context.font = `bold 26px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('!', thing.x + thing.width / 2, thing.y + 70);
    // Chimney and smoke.
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(thing.x + thing.width - 30, thing.y - 26, 18, 26);
    context.fillStyle = 'rgba(255, 246, 229, 0.55)';
    ellipse(thing.x + thing.width - 21, thing.y - 38, 9, 7);
    ellipse(thing.x + thing.width - 14, thing.y - 54, 12, 9);
    // Wheels.
    context.fillStyle = '#1d1420';
    ellipse(thing.x + 18, thing.y + thing.height - 4, 10, 10);
    ellipse(thing.x + thing.width - 18, thing.y + thing.height - 4, 10, 10);
  }

  /** A carving knife, flying flat at head height: a silver blade over a wooden handle. */
  function drawKnife(thing) {
    const tilt = Math.sin(thing.wobble) * 0.08;
    context.save();
    context.translate(thing.x + thing.width / 2, thing.y + thing.height / 2);
    context.rotate(tilt);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-thing.width / 2, -thing.height / 2, 30, thing.height);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-thing.width / 2 + 30, -thing.height / 2);
    context.lineTo(thing.width / 2, -thing.height / 2 + 6);
    context.lineTo(thing.width / 2 - 6, thing.height / 2);
    context.lineTo(-thing.width / 2 + 30, thing.height / 2);
    context.closePath();
    context.fill();
    context.fillStyle = '#ffffff';
    context.fillRect(-thing.width / 2 + 36, -thing.height / 2 + 4, thing.width - 70, 4);
    context.restore();
  }

  function drawHay(thing) {
    context.fillStyle = PALETTE.hay;
    ellipse(thing.x + thing.width / 2, thing.y + thing.height / 2, thing.width / 2, thing.height / 2);
    context.strokeStyle = '#a87c1e';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(thing.x + thing.width / 2, thing.y + thing.height / 2, thing.width / 2 - 8, thing.height / 2 - 8, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(thing.x + 8, thing.y + 12);
    context.lineTo(thing.x + thing.width - 8, thing.y + thing.height - 12);
    context.moveTo(thing.x + thing.width - 8, thing.y + 12);
    context.lineTo(thing.x + 8, thing.y + thing.height - 12);
    context.stroke();
  }

  function drawFence(thing) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(thing.x, thing.y, 10, thing.height);
    context.fillRect(thing.x + thing.width - 10, thing.y, 10, thing.height);
    context.fillRect(thing.x, thing.y + 14, thing.width, 10);
    context.fillRect(thing.x, thing.y + thing.height / 2 - 5, thing.width, 10);
    context.fillRect(thing.x, thing.y + thing.height - 24, thing.width, 10);
  }

  function drawPickup(thing) {
    const cx = thing.x + thing.width / 2;
    const cy = thing.y + thing.height / 2 + Math.sin(thing.wobble) * 4;
    if (thing.kind === KIND_CORN) {
      context.fillStyle = PALETTE.corn;
      context.save();
      context.translate(cx, cy);
      context.rotate(0.5);
      ellipse(0, 0, 9, 16);
      context.fillStyle = '#7a9a3b';
      context.fillRect(-3, 14, 6, 10);
      context.restore();
    } else if (thing.kind === KIND_FEATHER) {
      context.fillStyle = PALETTE.feather;
      context.save();
      context.translate(cx, cy);
      context.rotate(-0.6 + Math.sin(thing.wobble) * 0.2);
      context.beginPath();
      context.ellipse(0, 0, 7, 18, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.fillStyle = '#fff6e5';
      ellipse(cx - 3, cy - 4, 2, 2);
    } else if (thing.kind === KIND_PIE) {
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(cx - 14, cy + 10);
      context.lineTo(cx + 14, cy + 10);
      context.lineTo(cx, cy - 12);
      context.closePath();
      context.fill();
      context.fillStyle = '#f2c94c';
      ellipse(cx, cy + 10, 14, 4);
    }
  }

  /** Parallax scenery: sky, sun, drifting clouds, far hills, the barn or the trees, a
   * fence line and the ground, all scrolling at their own depth. */
  function drawScenery(state, time) {
    const stage = state.stage;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, stage.skyTop);
    gradient.addColorStop(1, stage.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Sun (or, in the kitchen leg, a low harvest moon).
    context.fillStyle = '#fff3c4';
    ellipse(1080, 110, 44, 44);
    context.fillStyle = 'rgba(255, 243, 196, 0.25)';
    ellipse(1080, 110, 62, 62);

    // Clouds, drifting slowly.
    context.fillStyle = 'rgba(255, 246, 229, 0.8)';
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 340 + time * 12 - state.scroll * 0.05) % 1500 + 1500) % 1500 - 110;
      const cy = 70 + index * 42;
      ellipse(cx, cy, 52, 16);
      ellipse(cx + 34, cy + 6, 38, 13);
      ellipse(cx - 36, cy + 7, 34, 12);
    }

    // Far hills.
    context.fillStyle = stage.far;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const offset = ((x + state.scroll * 0.12) % 640) / 640;
      context.lineTo(x, FIELD.groundY - 90 - Math.sin(offset * Math.PI * 2) * 46);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();

    // Near silhouettes: a barn in the farmyard, kitchen rooftops, then forest pines.
    context.fillStyle = stage.near;
    if (state.distance < 300) {
      const barnX = 820 - ((state.scroll * 0.3) % 1400);
      context.fillRect(barnX, FIELD.groundY - 150, 190, 150);
      context.beginPath();
      context.moveTo(barnX - 14, FIELD.groundY - 150);
      context.lineTo(barnX + 95, FIELD.groundY - 210);
      context.lineTo(barnX + 204, FIELD.groundY - 150);
      context.closePath();
      context.fill();
      context.fillStyle = stage.skyBottom;
      context.fillRect(barnX + 70, FIELD.groundY - 96, 50, 96);
    } else if (state.distance < 900) {
      for (let index = 0; index < 3; index += 1) {
        const houseX = ((index * 520 - state.scroll * 0.3) % 1560 + 1560) % 1560 - 140;
        context.fillRect(houseX, FIELD.groundY - 110, 150, 110);
        context.beginPath();
        context.moveTo(houseX - 10, FIELD.groundY - 110);
        context.lineTo(houseX + 75, FIELD.groundY - 160);
        context.lineTo(houseX + 160, FIELD.groundY - 110);
        context.closePath();
        context.fill();
      }
    } else {
      for (let index = 0; index < 6; index += 1) {
        const treeX = ((index * 260 - state.scroll * 0.35) % 1560 + 1560) % 1560 - 140;
        context.beginPath();
        context.moveTo(treeX, FIELD.groundY - 190);
        context.lineTo(treeX - 46, FIELD.groundY - 90);
        context.lineTo(treeX + 46, FIELD.groundY - 90);
        context.closePath();
        context.fill();
        context.beginPath();
        context.moveTo(treeX, FIELD.groundY - 150);
        context.lineTo(treeX - 36, FIELD.groundY - 70);
        context.lineTo(treeX + 36, FIELD.groundY - 70);
        context.closePath();
        context.fill();
        context.fillRect(treeX - 5, FIELD.groundY - 76, 10, 76);
      }
    }

    // The forest gate, standing at the end of the escape.
    if (state.distance > ESCAPE_DISTANCE - 120) {
      const gateX = FIELD.width - (ESCAPE_DISTANCE - state.distance) * 40 - 40;
      context.fillStyle = '#5b3a1e';
      context.fillRect(gateX, FIELD.groundY - 190, 16, 190);
      context.fillRect(gateX + 150, FIELD.groundY - 190, 16, 190);
      context.fillRect(gateX - 10, FIELD.groundY - 200, 186, 18);
      context.fillStyle = PALETTE.accent;
      context.font = `bold 22px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('FREEDOM', gateX + 83, FIELD.groundY - 212);
    }

    // Ground, fence posts and pumpkins scrolling past, and the dust the turkey kicks up.
    context.fillStyle = stage.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = stage.grass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (!particle.active) continue;
      context.globalAlpha = 0.35 * (particle.life / particle.maxLife);
      context.fillStyle = '#d8c9a8';
      ellipse(particle.x, particle.y, particle.size, particle.size * 0.7);
    }
    context.globalAlpha = 1;
    context.fillStyle = '#6b4423';
    for (let x = -((state.scroll * 0.9) % 130); x < FIELD.width; x += 130) {
      context.fillRect(x, FIELD.groundY - 34, 8, 44);
    }
    context.fillStyle = '#6b4423';
    context.fillRect(0, FIELD.groundY - 26, FIELD.width, 5);
    for (let index = 0; index < 5; index += 1) {
      const px = ((index * 397 - state.scroll) % 1600 + 1600) % 1600 - 100;
      context.fillStyle = '#e2725b';
      ellipse(px, FIELD.groundY - 8, 16, 12);
      context.fillStyle = '#4d6330';
      context.fillRect(px - 2, FIELD.groundY - 24, 4, 10);
    }
  }

  function drawHud(state, time) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left');
    text(distanceLabel(`${Math.floor(state.distance)} / ${ESCAPE_DISTANCE}m`), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    text(state.stage.name, FIELD.width - 24, 18, 24, PALETTE.muted, 'right');
    // Lives as little turkey heads: a brown body, a white head, an orange beak.
    for (let life = 0; life < LIVES; life += 1) {
      const cx = FIELD.width - 24 - (LIVES - life) * (LIFE_SIZE + LIFE_GAP) + LIFE_SIZE / 2;
      const cy = 64;
      const alive = life < state.lives;
      context.fillStyle = alive ? PALETTE.turkeyBody : 'rgba(255, 246, 229, 0.25)';
      context.beginPath();
      context.arc(cx, cy + 5, LIFE_SIZE / 2 - 2, 0, Math.PI * 2);
      context.fill();
      if (alive) {
        context.fillStyle = PALETTE.head;
        context.beginPath();
        context.arc(cx + 5, cy - 3, 6, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.beak;
        context.beginPath();
        context.moveTo(cx + 10, cy - 5);
        context.lineTo(cx + 18, cy - 1);
        context.lineTo(cx + 10, cy + 1);
        context.closePath();
        context.fill();
        context.fillStyle = PALETTE.wattle;
        context.fillRect(cx + 9, cy + 3, 3, 5);
      }
    }
    // Progress bar to freedom, with the farmer's warning when he is close.
    const barWidth = 320;
    const barX = (FIELD.width - barWidth) / 2;
    const barY = 58;
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.fillRect(barX, barY, barWidth, 10);
    context.fillStyle = PALETTE.accent;
    context.fillRect(barX, barY, barWidth * Math.min(1, state.distance / ESCAPE_DISTANCE), 10);
    if (state.farmer.gap < 130 && !state.over) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 8);
      context.globalAlpha = pulse;
      text("HE'S RIGHT BEHIND YOU!", FIELD.width / 2, 84, 26, PALETTE.danger, 'center');
      context.globalAlpha = 1;
    }
    context.textBaseline = 'alphabetic';
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 14, 22, 0.82)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.accent, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming — and you are the main course.',
    'Jump the ovens, duck the carving knives, grab the corn.',
    'Reach the forest gate, 1000 m away.',
    'Space / ↑ / click to jump — ↓ to duck — P to pause.',
    '',
  ];
  const PAUSED_LINES = ['The farmer is catching his breath too.'];
  const CAUGHT_LINES = ['', '', 'The farmer got his Thanksgiving dinner.'];
  const ESCAPED_LINES = ['', '', 'You made it to the forest. Happy Thanksgiving — free.'];

  /** Paint one frame: the scenery, the farmer, the turkey and the course, then the HUD or
   * a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawScenery(state, time);

    const things = state.things;
    for (let index = 0; index < things.length; index += 1) {
      const thing = things[index];
      if (!thing.active) continue;
      if (thing.kind === KIND_OVEN) drawOven(thing);
      else if (thing.kind === KIND_HAY) drawHay(thing);
      else if (thing.kind === KIND_FENCE) drawFence(thing);
      else if (thing.kind === KIND_KNIFE) drawKnife(thing);
      else drawPickup(thing);
    }

    drawFarmer(state.farmer.gap, state.farmer.runPhase);
    drawTurkey(state.player, time);

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best > 0 ? bestLabel(best) : 'A brand-new escape. Good luck, bird.';
      drawPanel('TURKEY RUN', TITLE_LINES, 'Press Space or click to run for it');
      return;
    }
    drawHud(state, time);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      if (state.escaped) {
        ESCAPED_LINES[0] = finalLabel(state.score);
        ESCAPED_LINES[1] = distanceFinalLabel(`${Math.floor(state.distance)}m — escaped!`);
        drawPanel('ESCAPED!', ESCAPED_LINES, 'Press Space or click to run again');
      } else {
        CAUGHT_LINES[0] = finalLabel(state.score);
        CAUGHT_LINES[1] = distanceFinalLabel(`${Math.floor(state.distance)}m of ${ESCAPE_DISTANCE}m`);
        drawPanel('CAUGHT!', CAUGHT_LINES, 'Press Space or click to run again');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
