// Sound: everything is generated with WebAudio, nothing is loaded from a file.
// A low, warm hum sits underneath the session and gets quieter as the room
// dims; settling a moon plays one soft chime; the breathing cue breathes with
// a tone so quiet it is closer to a hum than a note. Sound only starts after
// the player first interacts, as browsers require, and M turns it off.
export function createAudio() {
  let context = null;
  let master = null;
  let humGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(context.destination);
      humGain = context.createGain();
      humGain.gain.value = 0.05;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      humGain.connect(filter);
      filter.connect(master);
      for (const frequency of [110, 164.81]) {
        const voice = context.createOscillator();
        voice.type = 'sine';
        voice.frequency.value = frequency;
        voice.connect(humGain);
        voice.start();
      }
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any user gesture: starts the hum, quietly. */
  function unlock() {
    if (ensure() && context.state === 'suspended') void context.resume();
  }

  /** The room's dim level, 0 to 1: the hum fades to a whisper as it grows. */
  function setDim(dim) {
    if (!context || !humGain) return;
    const level = 0.05 * (1 - dim * 0.85);
    humGain.gain.setTargetAtTime(level, context.currentTime, 1.2);
  }

  function chime() {
    if (!context || muted) return;
    const now = context.currentTime;
    for (const [frequency, gain] of [[523.25, 0.05], [783.99, 0.03]]) {
      const voice = context.createOscillator();
      voice.type = 'sine';
      voice.frequency.value = frequency;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(gain, now + 0.05);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      voice.connect(envelope);
      envelope.connect(master);
      voice.start(now);
      voice.stop(now + 3);
    }
  }

  /** A breath tone: it swells on the in-breath and fades on the out-breath. */
  function breathTone(inBreath, seconds) {
    if (!context || muted) return;
    const now = context.currentTime;
    const voice = context.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = 220;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    if (inBreath) envelope.gain.linearRampToValueAtTime(0.035, now + seconds);
    else envelope.gain.linearRampToValueAtTime(0.035, now + 0.4);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    voice.connect(envelope);
    envelope.connect(master);
    voice.start(now);
    voice.stop(now + seconds + 0.1);
  }

  function toggleMute() {
    muted = !muted;
    if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.9, context.currentTime, 0.2);
    return muted;
  }

  return { unlock, setDim, chime, breathTone, toggleMute, isStarted: () => started };
}
