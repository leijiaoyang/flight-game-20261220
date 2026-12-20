// Procedural WebAudio: piston engine, slipstream wind, warning horn and
// soft chimes. No samples, no network. Starts on first user gesture.
let ctx = null, engine, engineGain, wind, windGain, master, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows RPM.
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine = [ctx.createOscillator(), ctx.createOscillator()];
    engine[0].type = 'sawtooth'; engine[1].type = 'square';
    engine[1].detune.value = 1205; // octave-ish growl
    engine.forEach(o => { o.connect(filt); o.start(); });
    filt.connect(engineGain); engineGain.connect(master);
    // Wind: filtered noise, level follows airspeed.
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(bp); bp.connect(windGain); windGain.connect(master); src.start();
    wind = bp;
  } catch { ctx = null; }
}

export function updateAudio(rpm, speedKt, running) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const f = 42 + rpm * 88;
  engine[0].frequency.setTargetAtTime(f, t, 0.08);
  engine[1].frequency.setTargetAtTime(f / 2, t, 0.08);
  engineGain.gain.setTargetAtTime(running ? 0.05 + rpm * 0.11 : 0, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.16, speedKt / 900), t, 0.15);
  wind.frequency.setTargetAtTime(500 + speedKt * 7, t, 0.2);
}

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
export const chime = () => { tone(880, 0.35); tone(1318, 0.5, 'sine', 0.13, 0.09); };
export const thud = () => tone(64, 0.4, 'sine', 0.5);
export const horn = () => tone(392, 0.22, 'square', 0.05);
export const fanfare = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.16, i * 0.13));
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
