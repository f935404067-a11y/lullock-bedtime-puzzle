// The world: three slow rings around one moon, and the room that dims as they settle.
//
// Each ring carries eight slots. One slot on each ring holds a moon mark; the rest hold
// small star dots or nothing. A session is finished when every moon mark points at the
// beam angle (straight up, toward the north star). There is no score, no timer and no
// fail state: a ring that is close eases itself the last few degrees, and a settled
// ring simply locks in place and glows a little warmer.
//
// The world also tracks the dimming: each settled moon darkens the room a notch, and
// time alone darkens it a little more, so the end of a session is always darker and
// quieter than the start. Once all three moons settle, the world moves into its
// breathing phase: a fixed number of slow breaths, then rest.
import {
  BEAM_ANGLE,
  BREATHS,
  BREATH_IN_SECONDS,
  BREATH_OUT_SECONDS,
  DIM_DRIFT_PER_SECOND,
  DIM_MAX,
  DIM_PER_MOON,
  RING_COUNT,
  SETTLE_SNAP,
  SETTLE_TOLERANCE,
  SLOTS_PER_RING,
} from './config.js';
import { range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_BREATHE = 'breathe';
export const PHASE_REST = 'rest';

const SLOT_STEP = (Math.PI * 2) / SLOTS_PER_RING;

/** Shortest signed distance from angle `from` to angle `to`, in (-PI, PI]. */
export function angleDifference(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff <= -Math.PI) diff += Math.PI * 2;
  return diff;
}

function wrapAngle(angle) {
  const twoPi = Math.PI * 2;
  let value = angle % twoPi;
  if (value < 0) value += twoPi;
  return value;
}

export function createWorld(random) {
  const state = {
    phase: PHASE_TITLE,
    time: 0,
    // One rotation per ring, in radians. Moon marks start scattered.
    rotation: [],
    // Which slot on each ring holds its moon mark.
    moonSlot: [],
    settled: [],
    // 0 when the session opens, 1 when the room is at its darkest.
    dim: 0,
    // Breathing progress once the moons are all settled.
    breathIndex: 0,
    breathTime: 0,
    breathPhase: 'in',
    // Background stars and drifting motes, placed once from the seed.
    stars: [],
    motes: [],
    // Set to true by step() on the exact step a ring settles, so the
    // caller can play one soft chime for it and nothing else.
    justSettled: -1,
  };

  function reset() {
    state.phase = PHASE_TITLE;
    state.time = 0;
    state.rotation = [];
    state.moonSlot = [];
    state.settled = [];
    state.dim = 0;
    state.breathIndex = 0;
    state.breathTime = 0;
    state.breathPhase = 'in';
    state.justSettled = -1;
    state.stars = [];
    state.motes = [];
    for (let ring = 0; ring < RING_COUNT; ring += 1) {
      // Start each moon mark well away from the beam, on a different slot
      // per ring, so the first turns are real turns and never a snap.
      const slot = (ring * 3 + 2) % SLOTS_PER_RING;
      state.moonSlot.push(slot);
      state.rotation.push(wrapAngle(slot * SLOT_STEP + range(random, 0.5, 1.1)));
      state.settled.push(false);
    }
    for (let index = 0; index < 90; index += 1) {
      state.stars.push({
        x: random(),
        y: random(),
        radius: range(random, 0.6, 1.8),
        twinkle: range(random, 0, Math.PI * 2),
        speed: range(random, 0.12, 0.4),
      });
    }
    for (let index = 0; index < 14; index += 1) {
      state.motes.push({
        x: random(),
        y: random(),
        radius: range(random, 1.2, 2.6),
        drift: range(random, 0.004, 0.012),
        phase: range(random, 0, Math.PI * 2),
      });
    }
  }

  /** Angle of a ring's moon mark right now, in radians. */
  function moonAngle(ring) {
    return wrapAngle(state.rotation[ring] + state.moonSlot[ring] * SLOT_STEP);
  }

  function settledCount() {
    return state.settled.filter(Boolean).length;
  }

  function updateDim() {
    const drift = Math.min(0.14, state.time * DIM_DRIFT_PER_SECOND);
    state.dim = Math.min(DIM_MAX, settledCount() * DIM_PER_MOON + drift);
  }

  /**
   * Advance the world by `dt` seconds. `turns` is one angular delta per ring
   * (radians, positive clockwise); settled rings ignore their turn. Called
   * with zeros on the title screen, where only the sky drifts.
   */
  function step(dt, turns) {
    state.justSettled = -1;
    state.time += dt;
    if (state.phase === PHASE_BREATHE) {
      state.breathTime += dt;
      const span = state.breathPhase === 'in' ? BREATH_IN_SECONDS : BREATH_OUT_SECONDS;
      if (state.breathTime >= span) {
        state.breathTime = 0;
        if (state.breathPhase === 'in') {
          state.breathPhase = 'out';
        } else {
          state.breathPhase = 'in';
          state.breathIndex += 1;
          if (state.breathIndex >= BREATHS) {
            state.phase = PHASE_REST;
            state.breathIndex = BREATHS;
          }
        }
      }
      updateDim();
      return;
    }
    if (state.phase === PHASE_REST) {
      updateDim();
      return;
    }
    for (let ring = 0; ring < RING_COUNT; ring += 1) {
      if (state.settled[ring]) continue;
      const delta = turns && turns[ring] ? turns[ring] : 0;
      state.rotation[ring] = wrapAngle(state.rotation[ring] + delta);
      // Close enough and the ring eases itself the rest of the way home.
      const gap = angleDifference(moonAngle(ring), BEAM_ANGLE);
      if (Math.abs(gap) <= SETTLE_SNAP) {
        state.rotation[ring] = wrapAngle(state.rotation[ring] + gap * 0.25);
      }
      if (Math.abs(angleDifference(moonAngle(ring), BEAM_ANGLE)) <= SETTLE_TOLERANCE) {
        state.rotation[ring] = wrapAngle(BEAM_ANGLE - state.moonSlot[ring] * SLOT_STEP);
        state.settled[ring] = true;
        state.justSettled = ring;
      }
    }
    updateDim();
    if (settledCount() === RING_COUNT && state.phase === PHASE_PLAY) {
      state.phase = PHASE_BREATHE;
      state.breathIndex = 0;
      state.breathTime = 0;
      state.breathPhase = 'in';
    }
  }

  function begin() {
    if (state.phase === PHASE_TITLE) state.phase = PHASE_PLAY;
  }

  reset();
  return { state, reset, step, begin, moonAngle, settledCount };
}
