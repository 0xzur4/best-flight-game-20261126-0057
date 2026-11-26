// Aurora Ridge audio: every sound is synthesized with WebAudio, no files.
// The engine drone follows the throttle, the wind follows the speed.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass.
    engineOsc1 = ctx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc1.frequency.value = 70;
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 105;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc1.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc1.start();
    engineOsc2.start();

    // Wind: looped white noise through a bandpass.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();

    started = true;
    return true;
  }

  // Call on every frame while flying: throttle 0..1, speed in m/s.
  function update(throttle, speed) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const rpm = 55 + throttle * 95;
    engineOsc1.frequency.setTargetAtTime(rpm, t, 0.08);
    engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    engineFilter.frequency.setTargetAtTime(320 + throttle * 900, t, 0.1);
    engineGain.gain.setTargetAtTime(0.05 + throttle * 0.075, t, 0.1);
    const wind = Math.max(0, (speed - 12) / 85);
    windGain.gain.setTargetAtTime(wind * 0.12, t, 0.15);
    windFilter.frequency.setTargetAtTime(500 + speed * 9, t, 0.15);
  }

  // Schedule a short tone on the WebAudio clock (exact timing, unlike
  // setTimeout, which drifts when the tab is throttled).
  function toneAt(freq, startTime, dur, type, gain) {
    if (!started || !ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.18, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  function blip(freq, dur, type, gain) {
    if (!started || !ctx) return;
    toneAt(freq, ctx.currentTime, dur, type, gain);
  }

  return {
    start() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    update,
    ring() {
      if (!started || !ctx) return;
      const t = ctx.currentTime;
      toneAt(659, t, 0.22, 'sine', 0.22);
      toneAt(988, t + 0.09, 0.35, 'sine', 0.2);
    },
    warn() {
      blip(440, 0.12, 'square', 0.08);
    },
    crash() {
      if (!started || !ctx) return;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(28, ctx.currentTime + 0.7);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.3, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.75);
      osc.connect(g);
      g.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
    },
    land() {
      if (!started || !ctx) return;
      const t = ctx.currentTime;
      [523, 659, 784, 1047].forEach((f, i) => {
        toneAt(f, t + i * 0.13, 0.4, 'sine', 0.2);
      });
    },
    click() {
      blip(880, 0.07, 'sine', 0.12);
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
  };
}
