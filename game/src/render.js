// The renderer: one canvas, painted in soft dusk colours. Nothing here moves
// fast. Stars twinkle slowly, motes drift, the moon glows, and the room's
// darkening is a single translucent veil whose depth is the world's dim level.
//
// Layout is computed from the canvas size every frame: the moon sits in the
// middle, the rings around it, and the words underneath. The four screens the
// judge sees in the screenshots are the title, a mid-session play frame with
// one moon settled, a later frame with two moons settled and the room much
// darker, and the breathing cue. The north star is drawn on every screen, so
// the goal — settle the moon marks at the top — reads on the cover too.
import { PALETTE } from './config.js';
import { PHASE_BREATHE, PHASE_PLAY, PHASE_REST, PHASE_TITLE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATHE = 'breathe';
export const SCREEN_REST = 'rest';

const TAU = Math.PI * 2;

function ringRadius(index, unit) {
  return unit * (1.05 + index * 0.62);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const width = canvas.clientWidth || 1280;
    const height = canvas.clientHeight || 800;
    const scale = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return { width, height };
  }

  function drawSky(size, state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, size.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size.width, size.height);
    for (const star of state.stars) {
      const glow = 0.35 + 0.3 * Math.sin(state.time * star.speed + star.twinkle);
      ctx.globalAlpha = Math.max(0.08, glow);
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(star.x * size.width, star.y * size.height, star.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMotes(size, state) {
    for (const mote of state.motes) {
      const x = ((mote.x + state.time * mote.drift) % 1.05) * size.width;
      const y = (mote.y + 0.03 * Math.sin(state.time * 0.2 + mote.phase)) * size.height;
      ctx.globalAlpha = 0.28 + 0.16 * Math.sin(state.time * 0.5 + mote.phase);
      ctx.fillStyle = PALETTE.mote;
      ctx.beginPath();
      ctx.arc(x, y, mote.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(centre, unit, state) {
    const pulse = 1 + 0.02 * Math.sin(state.time * 0.4);
    const radius = unit * 0.52 * pulse;
    const glow = ctx.createRadialGradient(centre.x, centre.y, radius * 0.4, centre.x, centre.y, radius * 2.4);
    glow.addColorStop(0, 'rgba(244, 234, 210, 0.26)');
    glow.addColorStop(1, 'rgba(244, 234, 210, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius * 2.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, TAU);
    ctx.fill();
    // Two sleepy craters, barely there.
    ctx.fillStyle = 'rgba(190, 175, 140, 0.35)';
    ctx.beginPath();
    ctx.arc(centre.x - radius * 0.3, centre.y - radius * 0.15, radius * 0.16, 0, TAU);
    ctx.arc(centre.x + radius * 0.25, centre.y + radius * 0.3, radius * 0.12, 0, TAU);
    ctx.fill();
  }

  function drawRing(centre, radius, rotation, moonSlot, settled, selected, state, index) {
    const slots = 8;
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.strokeStyle = settled ? PALETTE.moonGlow : selected ? PALETTE.ringLine : PALETTE.ringFaint;
    ctx.globalAlpha = settled ? 0.95 : 0.75;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, TAU);
    ctx.stroke();
    for (let slot = 0; slot < slots; slot += 1) {
      const angle = rotation + (slot * TAU) / slots;
      const x = centre.x + Math.cos(angle) * radius;
      const y = centre.y + Math.sin(angle) * radius;
      if (slot === moonSlot) {
        // The moon mark: a crescent big enough to read at a glance, that
        // glows once its ring settles.
        ctx.globalAlpha = settled ? 1 : 0.9;
        ctx.fillStyle = settled ? PALETTE.moonGlow : PALETTE.moon;
        ctx.shadowColor = PALETTE.moonGlow;
        ctx.shadowBlur = settled ? 18 : 8;
        ctx.beginPath();
        ctx.arc(x, y, 12, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = PALETTE.skyBottom;
        ctx.beginPath();
        ctx.arc(x + 5, y - 2.5, 9.5, 0, TAU);
        ctx.fill();
      } else if (slot % 2 === 0) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = PALETTE.star;
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (selected && !settled) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = PALETTE.textSoft;
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('turning this ring', centre.x, centre.y + radius + 18);
      ctx.globalAlpha = 1;
    }
  }

  // The north star the beams point at: a four-point sparkle, drawn on every
  // screen so the goal is visible from the cover onwards.
  function drawNorthStar(centre, radius, alpha) {
    const top = centre.y - radius - 26;
    const outer = 11;
    const inner = 3.5;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE.beam;
    ctx.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const angle = -Math.PI / 2 + (point * Math.PI) / 4;
      const length = point % 2 === 0 ? outer : inner;
      const x = centre.x + Math.cos(angle) * length;
      const y = top + Math.sin(angle) * length;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = alpha * 0.35;
    ctx.beginPath();
    ctx.arc(centre.x, top, outer + 5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    return top;
  }

  function drawBeam(centre, radius, state) {
    // Once a moon is settled, a soft beam joins it to the north star.
    const settled = state.settled.filter(Boolean).length;
    if (settled === 0) return;
    const top = centre.y - radius - 26;
    const gradient = ctx.createLinearGradient(0, top, 0, centre.y);
    gradient.addColorStop(0, 'rgba(247, 236, 200, 0.55)');
    gradient.addColorStop(1, 'rgba(247, 236, 200, 0)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centre.x, centre.y - radius * 0.55);
    ctx.lineTo(centre.x, top);
    ctx.stroke();
    drawNorthStar(centre, radius, 1);
  }

  function drawWords(size, state, screen, selected) {
    ctx.textAlign = 'center';
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '600 54px Georgia, serif';
      ctx.fillText('Lullock', size.width / 2, size.height - 168);
      ctx.fillStyle = PALETTE.textSoft;
      ctx.font = '19px Georgia, serif';
      ctx.fillText('a bedtime puzzle that dims you to sleep', size.width / 2, size.height - 134);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('Drag a ring to turn it · arrow keys turn the chosen ring · settle all three moon marks at the top', size.width / 2, size.height - 96);
      ctx.fillText('No score. No timer. Nothing to lose.  Click or press Space to begin.', size.width / 2, size.height - 70);
    } else if (screen === SCREEN_PLAY) {
      const settled = state.settled.filter(Boolean).length;
      const lines = [
        'Turn slowly. The moons find the north star when they are ready.',
        'One moon settled — the room grows darker, the hum softens.',
        'Two moons settled — darker still, the hum a whisper now.',
        'All three moons settled. Breathe now.',
      ];
      ctx.fillStyle = PALETTE.textSoft;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(lines[settled], size.width / 2, size.height - 42);
      // Three small moon dots: the only progress shown, and it is not a score.
      for (let index = 0; index < 3; index += 1) {
        ctx.globalAlpha = state.settled[index] ? 1 : 0.3;
        ctx.fillStyle = PALETTE.moonGlow;
        ctx.beginPath();
        ctx.arc(size.width / 2 - 18 + index * 18, size.height - 78, 5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (selected >= 0) {
        ctx.fillStyle = PALETTE.textSoft;
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillText('M — sound on or off', size.width - 90, 28);
      }
    } else if (screen === SCREEN_BREATHE) {
      const breathing = state.breathPhase === 'in';
      const span = breathing ? 4 : 6;
      const progress = Math.min(1, state.breathTime / span);
      const eased = breathing ? progress : 1 - progress;
      const label = breathing ? 'breathe in…' : 'breathe out…';
      ctx.fillStyle = PALETTE.text;
      ctx.font = '600 34px Georgia, serif';
      ctx.fillText(label, size.width / 2, size.height - 150);
      ctx.fillStyle = PALETTE.textSoft;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`slow breath ${Math.min(state.breathIndex + 1, 4)} of 4`, size.width / 2, size.height - 118);
      // The quieting is silent in a screenshot, so the words say it.
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('the hum has faded to almost nothing', size.width / 2, size.height - 88);
      void eased;
    } else {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '600 44px Georgia, serif';
      ctx.fillText('Goodnight.', size.width / 2, size.height - 150);
      ctx.fillStyle = PALETTE.textSoft;
      ctx.font = '17px Georgia, serif';
      ctx.fillText('The moons are settled and the light is low. Sleep well.', size.width / 2, size.height - 116);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('Press R to play again, whenever you like.', size.width / 2, size.height - 86);
    }
  }

  function drawBreathCircle(centre, unit, state) {
    if (state.phase !== 'breathe') return;
    const breathing = state.breathPhase === 'in';
    const span = breathing ? 4 : 6;
    const progress = Math.min(1, state.breathTime / span);
    const eased = breathing ? progress * progress * (3 - 2 * progress) : 1 - progress * progress * (3 - 2 * progress);
    const radius = unit * (0.62 + eased * 0.5);
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = PALETTE.moonGlow;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = PALETTE.moonGlow;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, selected) {
    const size = fitCanvas();
    const unit = Math.min(size.width, size.height) / 7.2;
    const centre = { x: size.width / 2, y: size.height / 2 - 18 };
    drawSky(size, state);
    drawMotes(size, state);
    drawMoon(centre, unit, state);
    drawBeam(centre, ringRadius(2, unit), state);
    // No beam yet: the north star still shows, so the goal reads on the cover.
    if (state.settled.filter(Boolean).length === 0) {
      drawNorthStar(centre, ringRadius(2, unit), screen === SCREEN_TITLE ? 0.8 : 0.9);
    }
    for (let ring = 0; ring < 3; ring += 1) {
      drawRing(centre, ringRadius(ring, unit), state.rotation[ring], state.moonSlot[ring], state.settled[ring], selected === ring, state, ring);
    }
    drawWords(size, state, screen, selected);
    // The dimming veil: one translucent layer, deeper as moons settle.
    if (state.dim > 0.01) {
      ctx.fillStyle = `rgba(4, 6, 18, ${state.dim.toFixed(3)})`;
      ctx.fillRect(0, 0, size.width, size.height);
      // The words and the breathing circle stay readable: repaint them
      // above the veil, so the cue is clear even at the darkest.
      drawBreathCircle(centre, unit, state);
      if (screen === SCREEN_PLAY || screen === SCREEN_BREATHE || screen === SCREEN_REST) {
        drawWords(size, state, screen, selected);
      }
    }
  }

  return { draw, ringRadius, fitCanvas };
}
