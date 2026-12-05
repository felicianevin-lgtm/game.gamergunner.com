// The Jupiter Incident: renderer, clock, camera rig, input and every on-screen piece of UI (captions, cards, choices, QTEs).
import * as THREE from "/create/vendor/three.module.js";
export { THREE };
import { sfx, setMusic, endMusic } from "./sfx.js";

const $ = (id) => document.getElementById(id);
export const canvas = $("canvas");
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 6000);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const g = $("grain"); g.width = 200; g.height = Math.round(200 * h / w);
  const s = $("splat"); s.width = Math.round(w / 2); s.height = Math.round(h / 2);
}
window.addEventListener("resize", resize);
resize();

// ---------- clock, waits, tweens ----------
export const clock = { t: 0, real: 0, dt: 0, scale: 1, interactive: false };
const timers = [];
const updaters = new Set();
export function wait(sec) { return new Promise((r) => timers.push({ at: clock.t + sec, r })); }
export function onUpdate(fn) { updaters.add(fn); return () => updaters.delete(fn); }
export const ease = {
  lin: (k) => k,
  io: (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
  out: (k) => 1 - Math.pow(1 - k, 3),
  in: (k) => k * k * k,
};
export function tween(dur, fn, e = ease.io) {
  return new Promise((res) => {
    let t = 0;
    if (dur <= 0) { fn(1); res(); return; }
    const off = onUpdate((dt) => {
      t += dt;
      const k = Math.min(1, t / dur);
      fn(e(k), dt);
      if (k >= 1) { off(); res(); }
    });
  });
}
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- camera rig ----------
let camVer = 0; // (a new shot cancels any camera move still running)
const rig = { pos: new THREE.Vector3(0, 2, 8), look: new THREE.Vector3(0, 1, 0), shake: 0, hand: 0.015, follow: null, roll: 0 };
export function camCut(pos, look, fov) {
  camVer++;
  rig.pos.set(...pos); rig.look.set(...look); rig.follow = null;
  if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
export function camMove(pos, look, dur, e = ease.io, fov) {
  rig.follow = null;
  const ver = ++camVer;
  const p0 = rig.pos.clone(), l0 = rig.look.clone(), f0 = camera.fov;
  const p1 = new THREE.Vector3(...pos), l1 = new THREE.Vector3(...look);
  return tween(dur, (k) => {
    if (ver !== camVer) return;
    rig.pos.lerpVectors(p0, p1, k); rig.look.lerpVectors(l0, l1, k);
    if (fov) { camera.fov = f0 + (fov - f0) * k; camera.updateProjectionMatrix(); }
  }, e);
}
export function camFollow(fn) { camVer++; rig.follow = fn; }
export function shake(amount) { rig.shake = Math.max(rig.shake, amount); }
export function handheld(a) { rig.hand = a; }
export function camRoll(r) { rig.roll = r; }
export function setFov(f) { camera.fov = f; camera.updateProjectionMatrix(); }
const tmpV = new THREE.Vector3();
function updateCamera(dt) {
  if (rig.follow) { const f = rig.follow(dt); rig.pos.copy(f.pos); rig.look.copy(f.look); }
  const t = clock.t;
  const h = rig.hand;
  camera.position.set(
    rig.pos.x + Math.sin(t * 0.9) * h * 3 + (Math.random() - 0.5) * rig.shake,
    rig.pos.y + Math.sin(t * 1.3 + 1) * h * 2 + (Math.random() - 0.5) * rig.shake,
    rig.pos.z + Math.cos(t * 0.7) * h * 2 + (Math.random() - 0.5) * rig.shake);
  tmpV.copy(rig.look);
  tmpV.x += Math.sin(t * 0.6 + 2) * h * 4; tmpV.y += Math.cos(t * 0.8) * h * 3;
  camera.up.set(Math.sin(rig.roll), Math.cos(rig.roll), 0);
  camera.lookAt(tmpV);
  rig.shake = Math.max(0, rig.shake - dt * (rig.shake * 2.2 + 0.05));
}

// ---------- input ----------
export const keys = new Set();
const pressListeners = new Set();
export function onPress(fn) { pressListeners.add(fn); return () => pressListeners.delete(fn); }
let advanceFlag = false;
window.addEventListener("keydown", (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  if (!e.repeat) { for (const f of [...pressListeners]) f(k); if (k === " " || k === "Enter") advanceFlag = true; }
  keys.add(k);
});
window.addEventListener("keyup", (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener("blur", () => keys.clear());
canvas.addEventListener("pointerdown", () => { advanceFlag = true; for (const f of [...pressListeners]) f("tap"); });
$("caption").addEventListener("pointerdown", () => { advanceFlag = true; });

// ---------- screen fx ----------
const body = document.body;
export function cine(on) { body.classList.toggle("cine", on); }
export function flashback(on) { body.classList.toggle("flashback", on); if (on) setMusic("memory"); else endMusic("memory"); }
export function alarmMode(on) { body.classList.toggle("alarm", on); }
let fadeA = 1;
export function fadeTo(a, dur = 1) { const a0 = fadeA; return tween(dur, (k) => { fadeA = a0 + (a - a0) * k; $("fade").style.opacity = fadeA; }, ease.lin); }
export const fadeOut = (d = 1) => fadeTo(1, d);
export const fadeIn = (d = 1) => fadeTo(0, d);
export function setFade(a) { fadeA = a; $("fade").style.opacity = a; }
let flashA = 0;
export function flash(color = "#fff", strength = 0.9) { $("flash").style.background = color; flashA = strength; }

const sp = $("splat"), spx = sp.getContext("2d");
export function splat(n = 6, big = 1) {
  sfx.hurt();
  const w = sp.width, h = sp.height;
  for (let i = 0; i < n; i++) {
    const edge = Math.random();
    const x = edge < 0.5 ? (Math.random() < 0.5 ? rand(0, w * 0.25) : rand(w * 0.75, w)) : rand(0, w);
    const y = edge < 0.5 ? rand(0, h) : (Math.random() < 0.5 ? rand(0, h * 0.25) : rand(h * 0.7, h));
    const r = rand(10, 34) * big * (w / 900);
    spx.fillStyle = `rgba(${rand(110, 160) | 0},0,${rand(0, 12) | 0},${rand(0.75, 0.95)})`;
    spx.beginPath(); spx.arc(x, y, r, 0, 7); spx.fill();
    for (let j = 0; j < 7; j++) { // droplets around it
      const a = rand(0, 7), d = r * rand(1.1, 2.4);
      spx.beginPath(); spx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * rand(0.08, 0.3), 0, 7); spx.fill();
    }
    if (Math.random() < 0.7) { // a drip running down
      spx.fillRect(x - r * 0.12, y, r * 0.24, r * rand(1.5, 4));
      spx.beginPath(); spx.arc(x, y + r * rand(1.5, 4), r * 0.18, 0, 7); spx.fill();
    }
  }
}
let splatHold = 0;
export function holdSplat(sec) { splatHold = sec; }
export function clearSplat() { spx.clearRect(0, 0, sp.width, sp.height); }
const gr = $("grain"), grx = gr.getContext("2d");
let grainImg = null;
function updateGrain() {
  if (!grainImg || grainImg.width !== gr.width || grainImg.height !== gr.height) grainImg = grx.createImageData(gr.width, gr.height);
  const d = grainImg.data;
  for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  grx.putImageData(grainImg, 0, 0);
}

// ---------- text: cards, stamps, captions ----------
export async function card(small, big, sub = "", dur = 3.2) {
  $("cardSmall").textContent = small; $("cardBig").textContent = big; $("cardSub").innerHTML = sub;
  if (big) sfx.braam();
  const c = $("card"); c.classList.remove("hidden"); c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
  c.style.opacity = 1;
  await wait(dur);
  await tween(0.6, (k) => { c.style.opacity = 1 - k; }, ease.lin);
  c.classList.add("hidden");
}
export function stamp(text) { const s = $("stamp"); if (!text) { s.classList.add("hidden"); return; } s.textContent = text; s.classList.remove("hidden"); s.style.animation = "none"; void s.offsetWidth; s.style.animation = ""; }

export const WHO = {}; // name -> color (filled by the story)
let typing = false;
export async function say(who, text, opts = {}) {
  const cap = $("caption"), w = $("capWho"), tx = $("capText");
  cap.classList.remove("hidden");
  w.textContent = who ? who.toUpperCase() : "";
  w.style.color = WHO[who] || "#ffd27a";
  const full = text;
  const plain = full.replace(/<[^>]+>/g, "");
  advanceFlag = false; typing = true;
  let shown = 0;
  const cps = opts.cps || 42;
  while (shown < plain.length) {
    await wait(1 / 60);
    shown = Math.min(plain.length, shown + cps * clock.dt * 1.0 + 0.0001);
    if (advanceFlag) { shown = plain.length; advanceFlag = false; }
    tx.innerHTML = partialHTML(full, Math.floor(shown));
  }
  tx.innerHTML = full; typing = false;
  const hold = opts.hold ?? Math.min(4.5, 1.1 + plain.length * 0.035);
  let t = 0; advanceFlag = false;
  while (t < hold && !advanceFlag) { await wait(1 / 60); t += clock.dt; }
  advanceFlag = false;
  if (!opts.keep) cap.classList.add("hidden");
}
function partialHTML(html, n) { // reveal n visible characters but keep tags intact
  let out = "", count = 0;
  for (let i = 0; i < html.length && count < n; i++) {
    if (html[i] === "<") { const j = html.indexOf(">", i); out += html.slice(i, j + 1); i = j; continue; }
    out += html[i]; count++;
  }
  const opens = (out.match(/<em>/g) || []).length - (out.match(/<\/em>/g) || []).length;
  return out + (opens > 0 ? "</em>" : "");
}
export function hideCaption() { $("caption").classList.add("hidden"); }

// ---------- choices ----------
export function choice(prompt, options, time = 8, def = options.length - 1) {
  return new Promise((res) => {
    clock.interactive = true;
    hideCaption();
    const box = $("choice"), btns = $("choiceBtns"), fill = $("choiceFill");
    $("choicePrompt").textContent = prompt;
    btns.innerHTML = "";
    let done = false;
    const finish = (i) => {
      if (done) return; done = true; sfx.select();
      [...btns.children].forEach((b, j) => b.classList.toggle("sel", j === i));
      offU(); offP();
      setTimeout(() => { box.classList.add("hidden"); clock.interactive = false; res(i); }, 380);
    };
    options.forEach((o, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<kbd>${i + 1}</kbd>${o.t || o}`;
      if (o.secret) b.classList.add("secret");
      b.addEventListener("click", () => finish(i));
      btns.appendChild(b);
    });
    $("choiceTimer").style.visibility = time ? "visible" : "hidden";
    sfx.choiceOpen();
    box.classList.remove("hidden");
    let t = 0;
    const offU = onUpdate(() => {
      t += clock.realDt;
      if (time) { fill.style.width = Math.max(0, 100 - (t / time) * 100) + "%"; if (t >= time) finish(def); }
    });
    const offP = onPress((k) => { const n = parseInt(k, 10); if (n >= 1 && n <= options.length) finish(n - 1); });
  });
}

// ---------- quick-time events ----------
const KEYNAME = { " ": "SPACE", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓" };
export function qteMash(text, key, need = 14, time = 4, drain = 2.2) {
  return new Promise((res) => {
    clock.interactive = true;
    const box = $("qte"); box.classList.remove("hidden");
    $("qteText").textContent = text; $("qteKey").textContent = KEYNAME[key] || key.toUpperCase();
    $("qteBar").style.display = ""; let v = 0, t = 0; sfx.qte();
    const offP = onPress((k) => { if (k === key || k === "tap") { v += 1; sfx.mash(); } });
    const offU = onUpdate(() => {
      const dt = clock.realDt; t += dt; v = Math.max(0, v - drain * dt);
      $("qteFill").style.width = Math.min(100, (v / need) * 100) + "%";
      $("qteTimeFill").style.width = Math.max(0, 100 - (t / time) * 100) + "%";
      if (v >= need || t >= time) { offP(); offU(); box.classList.add("hidden"); clock.interactive = false; (v >= need ? sfx.good : sfx.bad)(); res(v >= need); }
    });
  });
}
export function qtePress(text, key, time = 1.2) {
  return new Promise((res) => {
    clock.interactive = true;
    const box = $("qte"); box.classList.remove("hidden");
    $("qteText").textContent = text; $("qteKey").textContent = KEYNAME[key] || key.toUpperCase();
    $("qteBar").style.display = "none"; let t = 0, done = false; sfx.qte();
    const end = (ok) => { if (done) return; done = true; (ok ? sfx.good : sfx.bad)(); offP(); offU(); box.classList.add("hidden"); clock.interactive = false; res(ok); };
    const offP = onPress((k) => { if (k === key || k === "tap") end(true); else if (k.length === 1 || k.startsWith("Arrow")) end(false); });
    const offU = onUpdate(() => { t += clock.realDt; $("qteTimeFill").style.width = Math.max(0, 100 - (t / time) * 100) + "%"; if (t >= time) end(false); });
  });
}

// ---------- hud ----------
export function hud(on, hint = "") { $("hud").classList.toggle("hidden", !on); $("hudHint").textContent = hint; }
export function setHP(f) { $("hpFill").style.width = Math.max(0, f * 100) + "%"; }
export function showPrompt(t) { const p = $("prompt"); if (!t) p.classList.add("hidden"); else { p.textContent = t; p.classList.remove("hidden"); } }

// ---------- main loop ----------
let last = performance.now();
let grainT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let real = Math.min(0.05, (now - last) / 1000); last = now;
  const ff = keys.has("f") && !clock.interactive;
  $("ffTag").classList.toggle("hidden", !ff);
  clock.scale = ff ? 4 : 1;
  clock.realDt = real;
  const dt = real * clock.scale;
  clock.dt = dt; clock.t += dt; clock.real += real;
  for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= clock.t) { const tm = timers[i]; timers.splice(i, 1); tm.r(); }
  for (const f of [...updaters]) f(dt);
  updateCamera(dt);
  if (flashA > 0) { flashA = Math.max(0, flashA - dt * 2.5); $("flash").style.opacity = flashA; }
  if (splatHold > 0) splatHold -= dt;
  else { spx.globalCompositeOperation = "destination-out"; spx.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 0.35)})`; spx.fillRect(0, 0, sp.width, sp.height); spx.globalCompositeOperation = "source-over"; }
  grainT += real; if (grainT > 0.05) { grainT = 0; updateGrain(); }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
