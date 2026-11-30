// Screenshot scenes behind ?shot=start|play|late|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot that turns each unsettled ring toward the beam at a slow,
// fixed rate. The frame is therefore what a short session really looks like,
// and the same seed always gives the same frame.
//
// start: the title screen after five seconds of drifting sky.
// play:  mid-session, one moon settled and the room already darker.
// late:  later still, two moons settled and the room much darker.
// end:   the breathing cue, two seconds into the first slow out-breath, when
//        the breathing circle is wide and easy to read.
import { STEP } from './config.js';
import { PHASE_BREATHE, PHASE_REST } from './world.js';
import { SCREEN_BREATHE, SCREEN_PLAY, SCREEN_REST, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 40;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** The autopilot's turning rate: slow, like a tired player. */
const TURN_RATE = 0.22;

function autopilot(world) {
  const turns = [0, 0, 0];
  for (let ring = 0; ring < 3; ring += 1) {
    if (world.state.settled[ring]) continue;
    // Turn toward the beam, whichever way is shorter, at the fixed rate.
    const gap = Math.atan2(
      Math.sin(-Math.PI / 2 - world.moonAngle(ring)),
      Math.cos(-Math.PI / 2 - world.moonAngle(ring)),
    );
    const step = Math.max(-TURN_RATE * SAMPLE, Math.min(TURN_RATE * SAMPLE, gap));
    turns[ring] = step;
  }
  return turns;
}

function runFor(world, seconds) {
  for (let index = 0; index < seconds / SAMPLE; index += 1) {
    world.step(SAMPLE, autopilot(world));
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * The world is reset first, so every shot starts from the same seed.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'late' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, [0, 0, 0]);
    return { screen: SCREEN_TITLE };
  }
  // The shots play a real session, so the world must be in its play phase:
  // without begin() the moons would settle but the breathing phase that
  // follows them would never start.
  world.begin();
  if (name === 'play') {
    // Step until exactly one moon settles, then let the sky drift a while
    // so the dimming from that moon is visible in the frame.
    for (let index = 0; index < PLAY_SECONDS / SAMPLE; index += 1) {
      world.step(SAMPLE, autopilot(world));
      if (world.settledCount() >= 1) break;
    }
    for (let index = 0; index < 8 / SAMPLE; index += 1) world.step(SAMPLE, [0, 0, 0]);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'late') {
    // Step until exactly two moons settle, then drift, so the frame shows
    // the room much darker than the one-moon frame.
    for (let index = 0; index < PLAY_SECONDS * 2 / SAMPLE; index += 1) {
      world.step(SAMPLE, autopilot(world));
      if (world.settledCount() >= 2) break;
    }
    for (let index = 0; index < 8 / SAMPLE; index += 1) world.step(SAMPLE, [0, 0, 0]);
    return { screen: SCREEN_PLAY };
  }
  // end: play the whole session through, then breathe two seconds into the
  // first slow out-breath, so the cue and its wide circle are in the frame.
  for (let index = 0; index < END_LIMIT_SECONDS / SAMPLE; index += 1) {
    world.step(SAMPLE, autopilot(world));
    if (world.state.phase === PHASE_BREATHE || world.state.phase === PHASE_REST) break;
  }
  if (world.state.phase === PHASE_BREATHE) {
    for (let index = 0; index < 6 / SAMPLE; index += 1) world.step(SAMPLE, [0, 0, 0]);
  }
  return { screen: world.state.phase === PHASE_REST ? SCREEN_REST : SCREEN_BREATHE };
}
