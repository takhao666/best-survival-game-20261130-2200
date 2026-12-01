// Emberfall — tiny synthesised sounds (WebAudio, no audio files).
// Everything is an oscillator or filtered noise, made at play time.
let ctx = null;
let muted = false;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from the first user gesture; browsers block audio before one. */
export function unlockAudio() {
  const c = audio();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const c = audio();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish; never let it break the game.
  }
}

function noiseBurst(dur, gain, freq) {
  if (muted) return;
  const c = audio();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(c.destination);
    src.start();
  } catch {
    // Sound is garnish; never let it break the game.
  }
}

export const sfx = {
  chop() { noiseBurst(0.08, 0.25, 900); tone(140, 0.08, 'triangle', 0.2, 90); },
  pickup() { tone(660, 0.09, 'sine', 0.18, 990); },
  hit() { noiseBurst(0.12, 0.3, 1400); tone(220, 0.1, 'square', 0.12, 110); },
  hurt() { tone(180, 0.25, 'sawtooth', 0.2, 70); },
  build() { tone(330, 0.12, 'triangle', 0.2, 440); tone(495, 0.14, 'triangle', 0.15, 660); },
  cook() { tone(520, 0.2, 'sine', 0.15, 780); },
  eat() { tone(440, 0.1, 'sine', 0.15, 560); },
  dawn() { tone(392, 0.4, 'sine', 0.12, 523); tone(523, 0.5, 'sine', 0.1, 659); },
  night() { tone(220, 0.5, 'sine', 0.14, 165); },
  gameover() { tone(330, 0.4, 'triangle', 0.2, 110); tone(220, 0.7, 'triangle', 0.18, 82); },
};
