// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, breathing and rest.
//
// ?seed=N fixes the sky and the moons' starting places. ?shot=start|play|late|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_BREATHE, PHASE_PLAY, PHASE_REST, PHASE_TITLE } from './world.js';
import { ACTION_BEGIN, ACTION_MUTE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_BREATHE, SCREEN_PLAY, SCREEN_REST, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function screenForPhase(phase) {
  if (phase === PHASE_PLAY) return SCREEN_PLAY;
  if (phase === PHASE_BREATHE) return SCREEN_BREATHE;
  if (phase === PHASE_REST) return SCREEN_REST;
  return SCREEN_TITLE;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, -1);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => audio.unlock());
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastBreathPhase = 'in';
  let lastBreathIndex = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Turn the rings slowly; settle all three moon marks at the top.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_BEGIN) {
      if (screen === SCREEN_TITLE || screen === SCREEN_REST) startGame();
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      world.reset();
      screen = SCREEN_PLAY;
      announce('Playing again, from the beginning.');
    }
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, [0, 0, 0]);
      return;
    }
    const events = world.step(STEP, input.takeTurns());
    if (world.state.justSettled >= 0) {
      audio.chime();
      const settled = world.settledCount();
      announce(settled === 3
        ? 'All three moons settled. Breathe now.'
        : `${settled} moon${settled === 1 ? '' : 's'} settled. The room grows darker.`);
    }
    if (world.state.phase === PHASE_BREATHE) {
      if (world.state.breathPhase !== lastBreathPhase || world.state.breathIndex !== lastBreathIndex) {
        lastBreathPhase = world.state.breathPhase;
        lastBreathIndex = world.state.breathIndex;
        audio.breathTone(world.state.breathPhase === 'in', world.state.breathPhase === 'in' ? 4 : 6);
        announce(world.state.breathPhase === 'in' ? 'Breathe in…' : 'Breathe out…');
      }
    }
    if (world.state.phase === PHASE_REST && screen !== SCREEN_REST) {
      announce('Goodnight. The moons are settled and the light is low.');
    }
    screen = screenForPhase(world.state.phase);
    audio.setDim(world.state.dim);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_BREATHE) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_BREATHE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, input.getSelected());
  }

  // Leaving the tab pauses nothing — there is nothing to lose — but the
  // hum is quieted while the game is out of sight.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.setDim(1);
    else audio.setDim(world.state.dim);
  });

  canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  announce('Lullock. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
