// Lullock configuration: one slow session, three rings, no score, no timer.
// Every number here is chosen for calm: nothing moves fast, nothing flashes.
export const STEP = 1 / 60;
export const RING_COUNT = 3;
export const SLOTS_PER_RING = 8;
// The angle every moon mark must point at: straight up, toward the north star.
export const BEAM_ANGLE = -Math.PI / 2;
// A ring whose mark is this close to the beam eases itself the rest of the way.
export const SETTLE_SNAP = (6 * Math.PI) / 180;
// A ring counts as settled once its mark is this close to the beam.
export const SETTLE_TOLERANCE = (4 * Math.PI) / 180;
// Dragging turns a ring at 60% of the hand's angle, so a turn always feels slow.
export const DRAG_GAIN = 0.6;
// One key press turns the chosen ring by this much; holding a key repeats gently.
export const KEY_TURN = (1.4 * Math.PI) / 180;
// One wheel notch turns the chosen ring by this much.
export const WHEEL_TURN = (2.2 * Math.PI) / 180;
// The room darkens this much per settled moon, plus a slow drift with time.
export const DIM_PER_MOON = 0.18;
export const DIM_DRIFT_PER_SECOND = 0.0006;
export const DIM_MAX = 0.62;
// Breathing cue: four slow breaths, in for 4 s, out for 6 s.
export const BREATHS = 4;
export const BREATH_IN_SECONDS = 4;
export const BREATH_OUT_SECONDS = 6;
// Palette: dusk blues and lavender, low contrast on purpose.
export const PALETTE = {
  skyTop: '#1b2340',
  skyBottom: '#0a0e22',
  ringLine: '#8fa3d9',
  ringFaint: '#5a6a9e',
  moon: '#f4ead2',
  moonGlow: '#e8d9a8',
  star: '#dfe6ff',
  mote: '#b9c8f2',
  text: '#e9e4f5',
  textSoft: '#aab3d6',
  beam: '#f7ecc8',
};
