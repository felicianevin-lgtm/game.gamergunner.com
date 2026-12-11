// KEYHOLE sounds: all made right here with Web Audio (no sound files). The Tinker TICKS like a clock, louder as he gets
// closer; the chase music kicks in when he's after someone.
let ctx = null, master = null, noiseBuf = null;
let tickGain = null, tickPan = null, chaseGain = null, ambGain = null, started = false;
let muted = false;
try { muted = localStorage.getItem("kh_mute") === "1"; } catch {}

export function audioStart() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setMuted(m) { muted = m; try { localStorage.setItem("kh_mute", m ? "1" : "0"); } catch {} if (master) master.gain.value = m ? 0 : 0.8; }
export function isMuted() { return muted; }

function env(g, t0, a, peak, dec) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); }
function tone(freq, type, dur, vol, at, dest, glideTo) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (at || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  env(g, t0, 0.01, vol, dur); o.connect(g); g.connect(dest || master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, vol, filt, freq, at, dest, q) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (at || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = filt || "lowpass"; f.frequency.value = freq || 1200; f.Q.value = q || 1;
  env(g, t0, 0.005, vol, dur); s.connect(f); f.connect(g); g.connect(dest || master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
}

export const sfx = {
  step(run) { noise(0.09, run ? 0.16 : 0.09, "lowpass", 380 + Math.random() * 120); },
  pickup() { tone(660, "triangle", 0.12, 0.25); tone(990, "triangle", 0.18, 0.2, 0.08); },
  drop() { noise(0.12, 0.25, "lowpass", 500); tone(140, "sine", 0.12, 0.2); },
  doorOpen() { // a creak
    if (!ctx) return;
    const t0 = ctx.currentTime, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(90, t0); o.frequency.linearRampToValueAtTime(140, t0 + 0.25); o.frequency.linearRampToValueAtTime(70, t0 + 0.6);
    f.type = "bandpass"; f.frequency.value = 900; f.Q.value = 6; env(g, t0, 0.05, 0.12, 0.6);
    o.connect(f); f.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.7);
  },
  doorShut() { noise(0.18, 0.4, "lowpass", 300); tone(70, "sine", 0.2, 0.3); },
  unlock() { tone(1400, "square", 0.04, 0.12); tone(900, "square", 0.05, 0.12, 0.07); noise(0.08, 0.2, "highpass", 3000, 0.07); },
  boards() { for (let i = 0; i < 3; i++) { noise(0.15, 0.45, "lowpass", 700, i * 0.18); tone(110, "square", 0.08, 0.1, i * 0.18); } },
  locked() { tone(180, "square", 0.08, 0.12); tone(150, "square", 0.1, 0.12, 0.09); },
  beep() { tone(1200, "sine", 0.06, 0.12); },
  wrong() { tone(220, "sawtooth", 0.25, 0.15, 0, null, 140); },
  install() { tone(220, "square", 0.08, 0.15); noise(0.2, 0.3, "bandpass", 1800, 0.05, null, 3); tone(440, "triangle", 0.3, 0.2, 0.15); },
  gate() { for (let i = 0; i < 8; i++) noise(0.12, 0.3, "bandpass", 600 + i * 40, i * 0.12, null, 4); tone(98, "sawtooth", 1.2, 0.15, 0, null, 130); },
  chime(n) { // the big clock: n deep bongs
    for (let i = 0; i < n; i++) { tone(131, "sine", 2.2, 0.35, i * 0.9); tone(262, "sine", 1.4, 0.12, i * 0.9); tone(196, "triangle", 1.8, 0.08, i * 0.9); }
  },
  scream() { // the jumpscare
    if (!ctx) return;
    noise(1.1, 0.9, "bandpass", 2200, 0, null, 0.7);
    for (const f of [340, 512, 777]) tone(f, "sawtooth", 1.0, 0.25, 0, null, f * 0.55);
    tone(60, "square", 0.8, 0.5, 0, null, 30);
  },
  caughtFar() { tone(300, "sawtooth", 0.5, 0.1, 0, null, 120); noise(0.4, 0.15, "bandpass", 1500); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, "triangle", 0.4, 0.22, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, "sawtooth", 0.5, 0.12, i * 0.25)); },
  wind() { tone(400, "triangle", 0.05, 0.08); tone(600, "triangle", 0.05, 0.08, 0.06); },
};

// Loops: the Tinker's ticking (volume + left/right from where he is), chase music, and a low wind outside.
let tickT = 0, chaseOn = 0, beatT = 0;
export function loopsStart() {
  if (!ctx || started) return;
  started = true;
  tickGain = ctx.createGain(); tickGain.gain.value = 0;
  tickPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (tickPan) { tickGain.connect(tickPan); tickPan.connect(master); } else tickGain.connect(master);
  chaseGain = ctx.createGain(); chaseGain.gain.value = 0; chaseGain.connect(master);
  // chase drone: two detuned saws through a slowly opening filter
  const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420; f.connect(chaseGain);
  for (const fr of [55, 55.7, 82.4]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr; const g = ctx.createGain(); g.gain.value = 0.12; o.connect(g); g.connect(f); o.start(); }
  ambGain = ctx.createGain(); ambGain.gain.value = 0.05; ambGain.connect(master);
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const lf = ctx.createBiquadFilter(); lf.type = "lowpass"; lf.frequency.value = 220; s.connect(lf); lf.connect(ambGain); s.start();
}
// near: 0 (far / none) .. 1 (right next to you); pan -1..1; chase: is he chasing anyone; dt seconds
export function loopsUpdate(dt, near, pan, chase, fast) {
  if (!ctx || !started) return;
  const t = ctx.currentTime;
  tickGain.gain.setTargetAtTime(Math.min(0.9, near * near * 0.9), t, 0.1);
  if (tickPan) tickPan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, pan)), t, 0.1);
  tickT -= dt;
  if (tickT <= 0 && near > 0.02) { // tick . tock
    tickT = fast ? 0.25 : 0.5;
    const hi = (Math.round(t / tickT) % 2) === 0;
    tone(hi ? 2400 : 1700, "square", 0.025, 0.5, 0, tickGain);
    noise(0.03, 0.4, "highpass", 4000, 0, tickGain);
  }
  chaseOn += ((chase ? 1 : 0) - chaseOn) * Math.min(1, dt * (chase ? 3 : 0.6));
  chaseGain.gain.setTargetAtTime(chaseOn * 0.5, t, 0.1);
  beatT -= dt;
  if (chaseOn > 0.1 && beatT <= 0) { beatT = 0.42; tone(55, "sine", 0.15, 0.6 * chaseOn); tone(50, "sine", 0.15, 0.45 * chaseOn, 0.16); }
}
export function loopsStop() { if (tickGain) tickGain.gain.value = 0; if (chaseGain) chaseGain.gain.value = 0; chaseOn = 0; }
