// Six synthesised sounds, WebAudio only — no audio files, no network.
// whistle: two-tone pea whistle. kick: low thump. pass: soft tick. goal: crowd-noise
// swell + air horn. save: glove thud. click: UI tick. All of them short and cheap.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq, when = 0, type = 'bandpass') {
    const c = ensure();
    if (!c || muted || !noiseBuf) return;
    const t0 = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    play(name) {
      if (muted) return;
      switch (name) {
        case 'whistle':
          // Pea whistle: three short blasts, the last one long.
          tone(2350, 0.16, 'square', 0.12);
          tone(2350, 0.16, 'square', 0.12, 0.2);
          tone(2350, 0.5, 'square', 0.14, 0.4);
          break;
        case 'kick':
          tone(120, 0.12, 'sine', 0.5, 0, 55);
          noise(0.06, 0.25, 900, 0, 'lowpass');
          break;
        case 'pass':
          tone(300, 0.07, 'sine', 0.22, 0, 180);
          break;
        case 'goal':
          // Crowd roar + air horn, 1.6 s.
          noise(1.6, 0.5, 700);
          tone(233, 1.1, 'sawtooth', 0.1, 0.05);
          tone(311, 1.1, 'sawtooth', 0.1, 0.05);
          tone(466, 0.9, 'sawtooth', 0.08, 0.15);
          break;
        case 'save':
          tone(95, 0.16, 'sine', 0.5, 0, 45);
          noise(0.14, 0.3, 500, 0, 'lowpass');
          break;
        case 'click':
          tone(880, 0.05, 'triangle', 0.16);
          break;
        default:
          break;
      }
    },
  };
}
