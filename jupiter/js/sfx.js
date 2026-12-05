// The Jupiter Incident: every sound, made live with Web Audio (no files). No voices: the talking stays captions only.
let ctx = null, master = null, musicBus = null, ambBus = null, noiseBuf = null;
let muted = false;
try { muted = localStorage.getItem("gv_jupiter_mute") === "1"; } catch (e) { /* (no storage) */ }
const last = new Map();
function ok(name, gap) { const t = performance.now(); if (t - (last.get(name) || 0) < gap * 1000) return false; last.set(name, t); return true; }

export function unlock() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(comp);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
  ambBus = ctx.createGain(); ambBus.gain.value = 0.6; ambBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (pendingAmb) { const a = pendingAmb; pendingAmb = null; ambience(a); }
  if (alarmWanted) alarm(true);
}
window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);
export function isMuted() { return muted; }
export function setMuted(m) { muted = m; try { localStorage.setItem("gv_jupiter_mute", m ? "1" : "0"); } catch (e) { /* */ } if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); }
window.addEventListener("keydown", (e) => { if (e.key === "m" || e.key === "M") setMuted(!muted); });

// ---------- building blocks ----------
function env(g, t, a, peak, dur, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + dur); }
function tone(f, dur, o = {}) {
  if (!ctx) return; const t = ctx.currentTime + (o.at || 0);
  const osc = ctx.createOscillator(); osc.type = o.type || "sine"; osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  if (o.detune) osc.detune.value = o.detune;
  const g = ctx.createGain(); env(g, t, o.a || 0.005, o.vol || 0.2, dur);
  let n = osc;
  if (o.lp) { const f2 = ctx.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.value = o.lp; n.connect(f2); n = f2; }
  n.connect(g); g.connect(o.bus || master);
  osc.start(t); osc.stop(t + dur + 0.05);
}
function noise(dur, o = {}) {
  if (!ctx) return; const t = ctx.currentTime + (o.at || 0);
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = o.rate || 1;
  const f = ctx.createBiquadFilter(); f.type = o.type || "lowpass"; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q || 0.8;
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const g = ctx.createGain(); env(g, t, o.a || 0.005, o.vol || 0.2, dur);
  src.connect(f); f.connect(g); g.connect(o.bus || master);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

// ---------- one-shots ----------
export const sfx = {
  braam() { if (!ok("braam", 1)) return; for (const [f, dt] of [[55, 0], [55.6, 7], [82.4, -5]]) tone(f, 3.2, { type: "sawtooth", vol: 0.16, a: 0.08, lp: 420, detune: dt }); tone(36, 3, { vol: 0.35, a: 0.05 }); noise(1.4, { f: 300, vol: 0.12, a: 0.02 }); },
  boom() { if (!ok("boom", 0.15)) return; tone(70, 1.2, { to: 28, vol: 0.6, a: 0.005 }); noise(1.2, { f: 500, to: 80, vol: 0.45 }); },
  shot() { if (!ok("shot", 0.045)) return; noise(0.12, { type: "bandpass", f: 1400, q: 0.6, vol: 0.32 }); tone(120, 0.09, { to: 50, vol: 0.35, type: "triangle" }); noise(0.25, { f: 3500, to: 400, vol: 0.06, at: 0.02 }); },
  splat() { if (!ok("splat", 0.09)) return; noise(0.22, { f: 700, to: 200, vol: 0.32, q: 2 }); tone(140, 0.18, { to: 60, vol: 0.22, type: "triangle" }); noise(0.08, { type: "bandpass", f: 2400, q: 3, vol: 0.08, at: 0.05 }); },
  bigSplat() { if (!ok("bigsplat", 0.3)) return; noise(0.5, { f: 900, to: 120, vol: 0.5, q: 2 }); tone(90, 0.4, { to: 40, vol: 0.4 }); for (let i = 0; i < 5; i++) noise(0.06, { type: "bandpass", f: 1500 + i * 400, q: 4, vol: 0.06, at: 0.08 + i * 0.07 }); },
  clank() { if (!ok("clank", 0.08)) return; for (const [f, v] of [[523, 0.15], [1307, 0.08], [2011, 0.06], [3120, 0.03]]) tone(f * (0.95 + Math.random() * 0.1), 0.5, { vol: v, type: "triangle" }); noise(0.04, { type: "highpass", f: 2000, vol: 0.12 }); },
  spark() { if (!ok("spark", 0.06)) return; noise(0.09, { type: "highpass", f: 3000, vol: 0.12 }); tone(2400 + Math.random() * 1500, 0.06, { vol: 0.05, type: "square" }); },
  shatter() { if (!ok("shatter", 0.06)) return; for (let i = 0; i < 6; i++) tone(1800 + Math.random() * 3000, 0.18, { vol: 0.05, type: "triangle", at: Math.random() * 0.06 }); noise(0.15, { type: "highpass", f: 2500, vol: 0.14 }); },
  chatter(n = 6) { if (!ok("chatter", 0.25)) return; const base = 900 + Math.random() * 900; for (let i = 0; i < n; i++) tone(base * (1 + Math.random() * 0.6), 0.035, { type: "square", vol: 0.045, at: i * 0.045, lp: 3500 }); if (Math.random() < 0.4) tone(base * 1.8, 0.25, { to: base * 2.6, type: "sawtooth", vol: 0.03, at: n * 0.045, lp: 3000 }); },
  swoosh() { if (!ok("swoosh", 0.08)) return; noise(0.35, { type: "bandpass", f: 400, to: 2400, q: 1.5, vol: 0.14, a: 0.05 }); },
  shutter() { noise(0.03, { type: "highpass", f: 3000, vol: 0.25 }); noise(0.05, { type: "bandpass", f: 1800, vol: 0.18, at: 0.07 }); tone(3000, 0.4, { vol: 0.03, at: 0.02 }); },
  doorSlam() { if (!ok("slam", 0.3)) return; tone(60, 0.6, { to: 35, vol: 0.55 }); noise(0.5, { f: 400, to: 60, vol: 0.4 }); sfx.clank(); },
  doorWhine() { noise(1.6, { type: "bandpass", f: 300, to: 180, q: 6, vol: 0.12, a: 0.2 }); tone(110, 1.6, { type: "sawtooth", vol: 0.05, lp: 400, a: 0.2 }); },
  bang() { if (!ok("bang", 0.18)) return; tone(90, 0.2, { to: 50, vol: 0.35 }); noise(0.15, { f: 600, vol: 0.2 }); },
  select() { tone(660, 0.08, { vol: 0.12, type: "triangle" }); tone(990, 0.12, { vol: 0.1, type: "triangle", at: 0.06 }); },
  choiceOpen() { noise(0.5, { type: "bandpass", f: 300, to: 1500, q: 1, vol: 0.08, a: 0.1 }); tone(220, 0.6, { vol: 0.1, a: 0.05, to: 330 }); },
  tick() { tone(1200, 0.03, { vol: 0.05, type: "square" }); },
  qte() { tone(1000, 0.08, { vol: 0.12, type: "square" }); tone(1500, 0.1, { vol: 0.1, type: "square", at: 0.09 }); },
  mash() { if (!ok("mash", 0.03)) return; tone(300 + Math.random() * 200, 0.05, { vol: 0.08, type: "triangle" }); },
  good() { tone(523, 0.15, { vol: 0.15, type: "triangle" }); tone(659, 0.15, { vol: 0.15, type: "triangle", at: 0.1 }); tone(784, 0.3, { vol: 0.15, type: "triangle", at: 0.2 }); },
  bad() { tone(200, 0.5, { to: 90, vol: 0.2, type: "sawtooth", lp: 800 }); },
  hurt() { if (!ok("hurt", 0.2)) return; tone(80, 0.3, { to: 40, vol: 0.4 }); noise(0.2, { f: 800, vol: 0.2 }); },
  heartbeat() { tone(55, 0.12, { vol: 0.45 }); tone(50, 0.14, { vol: 0.35, at: 0.22 }); },
  stamp() { tone(90, 0.25, { to: 50, vol: 0.4 }); noise(0.08, { f: 1200, vol: 0.2 }); },
  roar() { tone(70, 2.2, { type: "sawtooth", vol: 0.25, lp: 500, to: 45, a: 0.1 }); tone(140, 2, { type: "square", vol: 0.06, lp: 900, to: 90, a: 0.1 }); noise(2, { f: 700, to: 200, vol: 0.25, a: 0.1 }); for (let i = 0; i < 10; i++) sfx.chatterRaw(i * 0.15); },
  chatterRaw(at) { const b = 500 + Math.random() * 500; for (let i = 0; i < 4; i++) tone(b * (1 + Math.random() * 0.5), 0.05, { type: "square", vol: 0.05, at: at + i * 0.05, lp: 2500 }); },
  rise() { tone(110, 4, { to: 440, type: "sawtooth", vol: 0.08, lp: 1200, a: 0.5 }); tone(165, 4, { to: 660, type: "sawtooth", vol: 0.05, lp: 1200, a: 0.5 }); noise(4, { type: "bandpass", f: 200, to: 2000, vol: 0.06, a: 1 }); },
  liftoff() { noise(9, { f: 160, vol: 0.7, a: 1.5, rate: 0.6 }); noise(9, { f: 900, to: 200, vol: 0.25, a: 0.5 }); tone(40, 9, { vol: 0.5, a: 1 }); },
  ignition() { noise(2.5, { f: 300, to: 900, vol: 0.4, a: 0.6 }); },
  glow() { for (const f of [392, 494, 587, 784]) tone(f, 2.4, { vol: 0.06, a: 0.4, type: "sine" }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, { vol: 0.12, type: "triangle", at: i * 0.12 })); },
  footstep() { if (!ok("step", 0.2)) return; noise(0.06, { f: 600, vol: 0.06 }); },
};

// ---------- loops: ambience per place, the alarm, music ----------
let amb = null, pendingAmb = null, curAmb = null;
function stopLoop(l, fade = 1.2) { if (!l || !ctx) return; const t = ctx.currentTime; l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0.0001, t, fade / 4); setTimeout(() => l.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* */ } }), fade * 1000 + 200); }
function loop(build, vol, bus) {
  const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(bus || ambBus);
  const nodes = build(g);
  g.gain.setTargetAtTime(vol, ctx.currentTime, 0.6);
  return { g, nodes };
}
function noiseSrc(dest, type, f, q = 0.7, vol = 1, rate = 1) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(fl); fl.connect(g); g.connect(dest); s.start(0, Math.random() * 1.5);
  return { s, fl, g };
}
function osc(dest, f, type = "sine", vol = 1) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = vol; o.connect(g); g.connect(dest); o.start(); return { o, g }; }
function lfo(param, rate, depth) { const l = ctx.createOscillator(); l.frequency.value = rate; const g = ctx.createGain(); g.gain.value = depth; l.connect(g); g.connect(param); l.start(); return l; }
const AMBS = {
  ship: (d) => { const a = osc(d, 48, "sine", 0.5), b = osc(d, 96, "sine", 0.18), n = noiseSrc(d, "lowpass", 220, 0.7, 0.35); return [a.o, b.o, n.s, lfo(n.g.gain, 0.15, 0.1)]; },
  space: (d) => { const n = noiseSrc(d, "lowpass", 140, 0.5, 0.5); const a = osc(d, 65.4, "sine", 0.18), b = osc(d, 98, "sine", 0.12), c = osc(d, 130.8, "triangle", 0.05); return [n.s, a.o, b.o, c.o, lfo(c.g.gain, 0.08, 0.04), lfo(b.g.gain, 0.05, 0.08)]; },
  launch: (d) => { const n = noiseSrc(d, "lowpass", 380, 0.6, 0.35); const c = noiseSrc(d, "bandpass", 4200, 8, 0.06); return [n.s, c.s, lfo(n.g.gain, 0.1, 0.15), lfo(c.g.gain, 7, 0.05)]; },
  class: (d) => { const n = noiseSrc(d, "bandpass", 700, 0.5, 0.12); const b = noiseSrc(d, "highpass", 3000, 0.5, 0.02); return [n.s, b.s, lfo(n.g.gain, 0.3, 0.05)]; },
  roof: (d) => { const n = noiseSrc(d, "lowpass", 500, 0.6, 0.4); const c = noiseSrc(d, "bandpass", 4600, 10, 0.08); const traffic = noiseSrc(d, "lowpass", 120, 0.5, 0.3); return [n.s, c.s, traffic.s, lfo(n.g.gain, 0.12, 0.25), lfo(c.g.gain, 9, 0.07)]; },
  bedroom: (d) => { const r = noiseSrc(d, "highpass", 1800, 0.4, 0.12); const n = noiseSrc(d, "lowpass", 300, 0.5, 0.15); return [r.s, n.s, lfo(r.g.gain, 0.2, 0.04)]; },
  endroom: (d) => { const a = osc(d, 110, "sine", 0.12), b = osc(d, 164.8, "sine", 0.08), c = osc(d, 220, "triangle", 0.04), n = noiseSrc(d, "lowpass", 160, 0.5, 0.25); return [a.o, b.o, c.o, n.s, lfo(b.g.gain, 0.07, 0.06), lfo(c.g.gain, 0.11, 0.03)]; },
};
export function ambience(name) {
  if (name === curAmb) return;
  curAmb = name;
  if (!ctx) { pendingAmb = name; return; }
  stopLoop(amb); amb = null;
  if (AMBS[name]) amb = loop(AMBS[name], 1);
}
let alarmLoop = null, alarmWanted = false;
export function alarm(on) {
  alarmWanted = on;
  if (!ctx) return;
  if (on && !alarmLoop) {
    alarmLoop = loop((d) => {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = 680;
      const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 1400;
      const g = ctx.createGain(); g.gain.value = 0.06;
      o.connect(fl); fl.connect(g); g.connect(d); o.start();
      const l = lfo(o.frequency, 0.55, 220);
      const drone = osc(d, 55, "sawtooth", 0.05);
      const pulse = lfo(g.gain, 1.1, 0.04);
      return [o, l, drone.o, pulse];
    }, 0.8, master);
  } else if (!on && alarmLoop) { stopLoop(alarmLoop, 0.8); alarmLoop = null; }
}
// music: a slow music box for the flashbacks, a low pulse for danger
let music = null, musicName = null, musicTimer = null;
export function setMusic(name) {
  if (name === musicName) return;
  musicName = name;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (music) { stopLoop(music, 1.5); music = null; }
  if (!ctx || !name) return;
  if (name === "memory") {
    const notes = [523.3, 659.3, 784, 659.3, 587.3, 784, 880, 784, 523.3, 587.3, 659.3, 523.3, 440, 523.3, 587.3, 392];
    let i = 0;
    music = loop((d) => [osc(d, 130.8, "sine", 0.1).o, osc(d, 196, "sine", 0.06).o], 1, musicBus);
    musicTimer = setInterval(() => { if (!ctx) return; tone(notes[i % notes.length], 1.4, { vol: 0.07, type: "sine", bus: musicBus }); tone(notes[i % notes.length] * 2, 0.6, { vol: 0.02, type: "sine", bus: musicBus }); i++; }, 520);
  } else if (name === "danger") {
    music = loop((d) => { const a = osc(d, 41.2, "sawtooth", 0.06), f = ctx.createBiquadFilter(); return [a.o, lfo(a.g.gain, 2.1, 0.05)]; }, 1, musicBus);
    let k = 0;
    musicTimer = setInterval(() => { if (!ctx) return; if (k % 2 === 0) sfx.heartbeat(); k++; }, 700);
  } else if (name === "hope") {
    music = loop((d) => [osc(d, 261.6, "triangle", 0.05).o, osc(d, 329.6, "triangle", 0.04).o, osc(d, 392, "triangle", 0.04).o, osc(d, 130.8, "sine", 0.1).o], 1, musicBus);
  } else if (name === "dread") {
    music = loop((d) => { const a = osc(d, 73.4, "sine", 0.14), b = osc(d, 77.8, "sine", 0.12), c = osc(d, 155.6, "triangle", 0.03); return [a.o, b.o, c.o, lfo(c.g.gain, 0.3, 0.03)]; }, 1, musicBus);
  }
}
export function endMusic(name) { if (musicName === name) setMusic(null); }
// the KIES chatter whenever there are some around
export function kiesAround(n) { if (!ctx || n <= 0) return; if (Math.random() < Math.min(0.5, n * 0.012)) sfx.chatter(3 + Math.floor(Math.random() * 6)); }
