// Input: mouse, touch and keyboard, all of them slow on purpose.
//
// Clicking a ring chooses it. Dragging around the centre turns the ring under
// the pointer at a gentle gain. Arrow keys turn the chosen ring a little at a
// time. The wheel turns the chosen ring one soft notch. Space begins, R starts
// over, M toggles sound. Nothing here can be pressed fast enough to hurry the
// game: the world only ever turns as far as the hand asks it to.
import { DRAG_GAIN, KEY_TURN, WHEEL_TURN } from './config.js';

export const ACTION_BEGIN = 1;
export const ACTION_RESTART = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas, onSelect) {
  let selected = 0;
  let dragging = false;
  let lastAngle = 0;
  let turns = [0, 0, 0];
  let actions = 0;
  const heldKeys = new Set();

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - (rect.height / 2 - 18);
    return Math.atan2(y, x);
  }

  function pointerRadius(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - (rect.height / 2 - 18);
    return Math.hypot(x, y);
  }

  /** Which ring, if any, a radius falls on; rings sit ~0.62 units apart. */
  function ringAt(radius, unit) {
    for (let ring = 0; ring < 3; ring += 1) {
      const centre = unit * (1.05 + ring * 0.62);
      if (Math.abs(radius - centre) < unit * 0.3) return ring;
    }
    return -1;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const unit = Math.min(canvas.clientWidth, canvas.clientHeight) / 7.2;
    const ring = ringAt(pointerRadius(event), unit);
    if (ring >= 0) {
      selected = ring;
      onSelect(selected);
    }
    dragging = true;
    lastAngle = pointerAngle(event);
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const angle = pointerAngle(event);
    let delta = angle - lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    lastAngle = angle;
    if (selected >= 0) turns[selected] += delta * DRAG_GAIN;
  });

  function endDrag() {
    dragging = false;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const direction = event.deltaY > 0 ? 1 : -1;
    turns[selected] += direction * WHEEL_TURN;
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      heldKeys.add(event.key);
      return;
    }
    heldKeys.add(event.key);
    if (event.key === ' ' || event.key === 'Enter') {
      actions |= ACTION_BEGIN;
      event.preventDefault();
    } else if (event.key === 'r' || event.key === 'R') {
      actions |= ACTION_RESTART;
    } else if (event.key === 'm' || event.key === 'M') {
      actions |= ACTION_MUTE;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    heldKeys.delete(event.key);
  });

  /** Turns the held arrow keys asked for since the last call, per ring. */
  function takeTurns() {
    if (heldKeys.has('ArrowLeft')) turns[selected] -= KEY_TURN;
    if (heldKeys.has('ArrowRight')) turns[selected] += KEY_TURN;
    const taken = turns;
    turns = [0, 0, 0];
    return taken;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function getSelected() {
    return selected;
  }

  function setSelected(ring) {
    selected = ring;
  }

  return { takeTurns, takeActions, getSelected, setSelected };
}
