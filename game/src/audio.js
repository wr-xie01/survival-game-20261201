// All sound is synthesized with WebAudio — no audio files, no network.
// The context is created on the first player gesture, so it never blocks load.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo > 0) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.1, cutoff = 1200) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    ensure,
    toggle() { muted = !muted; return muted; },
    get muted() { return muted; },
    click() { tone(660, 0.06, 'square', 0.05); },
    chop() { noise(0.09, 0.16, 900); tone(140, 0.08, 'triangle', 0.1, 70); },
    rockHit() { noise(0.07, 0.14, 2400); tone(220, 0.06, 'square', 0.06, 140); },
    pickup() { tone(520, 0.09, 'sine', 0.1, 780); },
    craft() { tone(392, 0.12, 'triangle', 0.1); setTimeout(() => tone(523, 0.14, 'triangle', 0.1), 90); },
    eat() { tone(300, 0.1, 'sine', 0.1, 420); },
    hurt() { tone(180, 0.22, 'sawtooth', 0.12, 60); noise(0.12, 0.08, 700); },
    wolfDown() { tone(320, 0.3, 'sawtooth', 0.1, 50); },
    growl() { tone(75, 0.5, 'sawtooth', 0.07, 55); },
    nightSting() { tone(220, 0.5, 'sine', 0.09, 110); tone(165, 0.7, 'sine', 0.07, 82); },
    daySting() { tone(523, 0.18, 'sine', 0.09); tone(659, 0.22, 'sine', 0.09); tone(784, 0.3, 'sine', 0.08); },
  };
}
