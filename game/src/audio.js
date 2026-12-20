// Engine and chimes, synthesised with WebAudio — no audio files to load.
// The engine is a low sawtooth through a filter whose cutoff follows the
// throttle; rings chime, warnings buzz, touchdown thumps.

export function createAudio() {
  let ctx = null, engine = null, filter = null, gain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320; filter.Q.value = 2;
    gain = ctx.createGain(); gain.gain.value = 0;
    engine = ctx.createOscillator();
    engine.type = 'sawtooth'; engine.frequency.value = 52;
    const sub = ctx.createOscillator();
    sub.type = 'triangle'; sub.frequency.value = 26;
    const subGain = ctx.createGain(); subGain.gain.value = 0.7;
    engine.connect(filter); sub.connect(subGain); subGain.connect(filter);
    filter.connect(gain); gain.connect(ctx.destination);
    engine.start(); sub.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (gain) gain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(throttle, speed, running) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(48 + throttle * 74 + speed * 0.05, t, 0.08);
      filter.frequency.setTargetAtTime(260 + throttle * 1250, t, 0.1);
      gain.gain.setTargetAtTime(running ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    },
    ring(centre) { tone(880 + centre * 440, 0.35, 'sine', 0.18); tone(1320 + centre * 440, 0.5, 'sine', 0.1); },
    warn() { tone(196, 0.22, 'square', 0.07); },
    thump(hard) { tone(hard ? 70 : 96, 0.3, 'sine', 0.3, 42); },
    crash() { tone(160, 0.9, 'sawtooth', 0.22, 34); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.16), i * 130)); },
  };
}
