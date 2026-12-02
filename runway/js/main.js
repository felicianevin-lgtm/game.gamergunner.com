// SKIN RUNWAY (game.gamergunner.com/runway/): a place to show off your avatar. Walk around a neon fashion show with a
// cheering crowd, press 🌟 to walk the catwalk (spotlights follow you, cameras flash), strike poses, and three judges
// score your Glam, Size and Vibe for ⭐ fame (saved in this browser, "rw_fame"). 📸 Photo mode saves a picture of your
// look. Everyone on the server sees your avatar and your poses (create/js/others.js, live key "runway").
// The camera backs up to fit your whole avatar, however big your skin is (avatar.js cameraFit). Test hook: window.RW.
import * as THREE from "/create/vendor/three.module.js";
import { buildAvatar, animateAvatar, loadAvatar, randomAvatar, avatarSize, cameraFit } from "/create/js/avatar.js";
import { startOthers, nameTag } from "/create/js/others.js";
import { account } from "/create/js/net.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const touch = matchMedia("(pointer: coarse)").matches;
if (touch) document.body.classList.add("touch");
const me = account(), myName = me ? me.u : "You";

// ---------------------------------------------------------------- renderer + scene
const canvas = $("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#0a0612");
scene.fog = new THREE.Fog("#0a0612", 45, 110);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener("resize", resize); resize();

scene.add(new THREE.HemisphereLight("#b9a3ff", "#2a1036", 1.1));
const key = new THREE.DirectionalLight("#ffe9ff", 1.2); key.position.set(10, 30, 20); scene.add(key);

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
const glow = (c) => new THREE.MeshBasicMaterial({ color: c });
function box(w, h, d, x, y, z, m, parent) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (parent || scene).add(o); return o; }
function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.c = c; return t; }

// ---------------------------------------------------------------- the venue
// Catwalk: x -2.5..2.5, z -26..15, 1.2 high. Backstage: x -9..9, z -34..-26 (ramps down at both sides, x 9..14).
// Steps at the front (z 15..17), the judges' table past them, the crowd on bleachers both sides.
const CAT = { x: 2.5, z0: -26, z1: 15, h: 1.2 }, BACK = { x: 9, z0: -34, z1: -26 };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), std("#140a1f", { roughness: 0.28, metalness: 0.5 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const glossTop = std("#efe6f7", { roughness: 0.18, metalness: 0.15 });
box(CAT.x * 2, CAT.h, CAT.z1 - CAT.z0, 0, CAT.h / 2, (CAT.z0 + CAT.z1) / 2, [std("#1d0f2b"), std("#1d0f2b"), glossTop, std("#1d0f2b"), std("#1d0f2b"), std("#1d0f2b")]);
box(BACK.x * 2, CAT.h, BACK.z1 - BACK.z0, 0, CAT.h / 2, (BACK.z0 + BACK.z1) / 2, [std("#1d0f2b"), std("#1d0f2b"), std("#2a1640", { roughness: 0.3 }), std("#1d0f2b"), std("#1d0f2b"), std("#1d0f2b")]);
for (const s of [-1, 1]) { // ramps down from backstage
  const r = box(5.3, 0.3, 8, s * 11.5, 0.45, -30, std("#2a1640"));
  r.rotation.z = s * Math.atan2(1.2, 5);
}
box(4, 0.6, 2, 0, 0.3, 16, std("#2a1640")); // the front step
// LED strips along the catwalk edges (their colors chase) and center lights that light up in a wave
const strips = [];
for (const s of [-1, 1]) strips.push(box(0.12, 0.12, CAT.z1 - CAT.z0, s * (CAT.x + 0.02), CAT.h - 0.05, (CAT.z0 + CAT.z1) / 2, glow("#ff4fd8")));
const dots = [];
for (let z = CAT.z0 + 1.5; z < CAT.z1; z += 2.5) dots.push(box(0.5, 0.03, 0.5, 0, CAT.h + 0.01, z, new THREE.MeshBasicMaterial({ color: "#ffffff" })));
// the start pad backstage
const pad = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshBasicMaterial({ color: "#ff4fd8", transparent: true, opacity: 0.6 }));
pad.rotation.x = -Math.PI / 2; pad.position.set(0, CAT.h + 0.02, -30); scene.add(pad);
const padTag = nameTag("🌟 Walk the runway", "#ffd23f"); padTag.position.set(0, CAT.h + 3.2, -30); padTag.scale.set(5, 1.25, 1); scene.add(padTag);
// the arch over the start of the catwalk
const archM = glow("#a62ef0");
for (const s of [-1, 1]) box(0.5, 6, 0.5, s * 3.4, CAT.h + 3, -26, archM);
const archSign = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.4), new THREE.MeshBasicMaterial({ map: canvasTex(512, 96, (g, w, h) => {
  g.fillStyle = "#14081f"; g.fillRect(0, 0, w, h); g.strokeStyle = "#ff4fd8"; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
  g.font = "64px 'Lilita One', Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.shadowColor = "#ff4fd8"; g.shadowBlur = 18; g.fillText("✦ RUNWAY ✦", w / 2, h / 2 + 2);
}) }));
archSign.position.set(0, CAT.h + 6.2, -26); archSign.rotation.y = Math.PI; scene.add(archSign);
const archBack = archSign.clone(); archBack.rotation.y = 0; archBack.position.z = -26.02; scene.add(archBack);

// the giant screen behind the stage
const screenTex = canvasTex(1024, 432, () => {});
const screen = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), new THREE.MeshBasicMaterial({ map: screenTex }));
screen.position.set(0, 8.5, -34.6); scene.add(screen);
box(27, 12, 0.4, 0, 8.5, -34.95, std("#0d0616"));
box(60, 20, 0.5, 0, 10, -35.5, std("#120819")); // back wall
let screenText = { big: "", small: "" };
function drawScreen(big, small, hue) {
  if (big === screenText.big && small === screenText.small) return;
  screenText = { big, small };
  const g = screenTex.userData.c.getContext("2d"), w = 1024, h = 432;
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "hsl(" + (hue || 300) + ",80%,22%)"); gr.addColorStop(1, "#14081f");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,255,255,.08)"; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x - 120, h); g.stroke(); }
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "44px 'Lilita One', Arial Black, sans-serif"; g.fillStyle = "#ff9be6"; g.fillText("✦ SKIN RUNWAY ✦", w / 2, 60);
  g.font = "96px 'Lilita One', Arial Black, sans-serif"; g.fillStyle = "#fff"; g.shadowColor = "#ff4fd8"; g.shadowBlur = 30;
  g.fillText(big, w / 2, 210, w - 60); g.shadowBlur = 0;
  g.font = "bold 40px Inter, Arial, sans-serif"; g.fillStyle = "#ffd23f"; g.fillText(small, w / 2, 330, w - 60);
  screenTex.needsUpdate = true;
}

// bleachers: 3 tiers on each side, full of fans
const SEAT = { x0: 5.6, x1: 13.4, z0: -21, z1: 14 };
const tierM = [std("#24113a"), std("#2c1546"), std("#341a52")];
for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
  const x = s * (6.7 + i * 2.2), h = 0.7 * (i + 1);
  box(2.2, h, SEAT.z1 - SEAT.z0, x, h / 2, (SEAT.z0 + SEAT.z1) / 2, tierM[i]);
  box(0.06, 0.06, SEAT.z1 - SEAT.z0, x - s * 1.1, h, (SEAT.z0 + SEAT.z1) / 2, glow(i % 2 ? "#13c4c4" : "#ff4fd8"));
}
const fans = [];
for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let z = SEAT.z0 + 1.5; z < SEAT.z1 - 1; z += 3.2 + Math.random() * 1.6) {
  if (fans.length > 46) break;
  const g = buildAvatar(randomAvatar());
  g.scale.setScalar(0.82); g.position.set(s * (6.7 + i * 2.2) + rand(-0.3, 0.3), 0.7 * (i + 1), z);
  g.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; g.rotation.y += rand(-0.25, 0.25);
  g.userData.ph = Math.random() * 10; g.userData.base = g.position.y;
  scene.add(g); fans.push(g);
}
// the judges' table and three judges
const JUDGE = [{ k: "glam", label: "GLAM", c: "#ff4fd8" }, { k: "size", label: "SIZE", c: "#13c4c4" }, { k: "vibe", label: "VIBE", c: "#ffd23f" }];
box(10, 1.1, 1.6, 0, 0.55, 19.6, std("#1d0f2b"));
box(10.1, 0.12, 1.7, 0, 1.14, 19.6, glow("#a62ef0"));
const judges = JUDGE.map((j, i) => {
  const look = randomAvatar(); look.suit = "none"; look.hat = ["crown", "tophat", "wizard"][i]; look.eyes = ["shades", "glasses", "three"][i];
  const g = buildAvatar(look); g.position.set(-3.4 + i * 3.4, 0, 21.2); scene.add(g);
  const tag = nameTag(j.label, j.c); tag.position.y = 3.9; g.add(tag);
  const card = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, () => {}), depthTest: false })); card.scale.set(1.6, 1.6, 1); card.position.y = 5.3; card.visible = false; g.add(card);
  return { ...j, g, card };
});
function setCard(j, n) {
  const t = j.card.material.map, g = t.userData.c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128); g.fillStyle = j.c; g.fillRect(0, 0, 128, 18);
  g.fillStyle = "#2a0f3d"; g.font = "bold 78px Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 64, 74);
  t.needsUpdate = true; j.card.visible = true;
}
// disco dance floor in front
const tiles = [];
for (let x = -9; x <= 9; x += 2) for (let z = 24; z <= 32; z += 2) { const t = box(1.9, 0.05, 1.9, x, 0.03, z, new THREE.MeshBasicMaterial({ color: "#000" })); t.userData.k = Math.random() * 6; tiles.push(t); }
// photo booth (west side): a backdrop, a ring light and a pad
const BOOTH = { x: -24, z: 22 };
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ map: canvasTex(512, 400, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#ff4fd8"); gr.addColorStop(1, "#6b1d8f"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.18)"; g.font = "bold 34px Arial Black, sans-serif";
  for (let y = 30; y < h; y += 60) for (let x = (y / 60) % 2 ? 0 : 60; x < w; x += 130) g.fillText("✦ SR", x, y);
  g.fillStyle = "#fff"; g.font = "56px 'Lilita One', Arial Black, sans-serif"; g.textAlign = "center"; g.fillText("📸 PHOTO BOOTH", w / 2, h - 34);
}) }));
backdrop.position.set(BOOTH.x - 4.5, 3.5, BOOTH.z); backdrop.rotation.y = Math.PI / 2; scene.add(backdrop);
const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 10, 40), glow("#fff6e0")); ring.position.set(BOOTH.x + 5, 2.6, BOOTH.z); ring.rotation.y = Math.PI / 2; scene.add(ring);
box(0.08, 2.6, 0.08, BOOTH.x + 5, 1.3, BOOTH.z, std("#555"));
const bLight = new THREE.PointLight("#fff3e6", 18, 14, 1.6); bLight.position.set(BOOTH.x + 4, 3, BOOTH.z); scene.add(bLight);
const boothPad = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.4, 40), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.7 }));
boothPad.rotation.x = -Math.PI / 2; boothPad.position.set(BOOTH.x, 0.03, BOOTH.z); scene.add(boothPad);
const boothTag = nameTag("📸 Photo booth", "#ffffff"); boothTag.position.set(BOOTH.x, 3.6, BOOTH.z); scene.add(boothTag);
// stage lights: two follow-spots (real lights + see-through beams) and sweeping colored beams from above the screen
function beam(color, r, op) {
  const geo = new THREE.ConeGeometry(r, 1, 32, 1, true); geo.translate(0, -0.5, 0); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  scene.add(m); return m;
}
const spots = [-1, 1].map((s) => {
  const L = new THREE.SpotLight("#fff2fb", 260, 60, 0.22, 0.5, 1.4); L.position.set(s * 9, 16, 20); scene.add(L); scene.add(L.target);
  return { L, b: beam("#ffe6fa", 2.2, 0.1), s };
});
const sweeps = ["#ff4fd8", "#13c4c4", "#a64bf4", "#ffd23f"].map((c, i) => ({ b: beam(c, 3, 0.07), from: new THREE.Vector3(-12 + i * 8, 16, -33), ph: i * 1.7 }));
const stageL = [new THREE.PointLight("#ff4fd8", 40, 30, 1.5), new THREE.PointLight("#13c4c4", 40, 30, 1.5)];
stageL[0].position.set(-6, 6, -8); stageL[1].position.set(6, 6, 6); stageL.forEach((l) => scene.add(l));
// camera flashes along the end of the catwalk (photographers)
const flashTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(255,255,255,.6)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const flashes = [];
for (let i = 0; i < 16; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const side = i % 2 ? 1 : -1; s.position.set(side * rand(3.2, 5.2), rand(1.2, 2.6), rand(-6, 17)); s.scale.setScalar(0); scene.add(s);
  flashes.push({ s, t: 0 });
}
// confetti
const CONF = 260, confGeo = new THREE.PlaneGeometry(0.18, 0.1);
const confetti = new THREE.InstancedMesh(confGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF);
confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const confP = Array.from({ length: CONF }, () => ({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: rand(2, 8) }));
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const confCols = ["#ff4fd8", "#ffd23f", "#13c4c4", "#a64bf4", "#ffffff", "#7be03a"];
for (let i = 0; i < CONF; i++) confetti.setColorAt(i, new THREE.Color(confCols[i % confCols.length]));
scene.add(confetti);
function burst(at, n) {
  for (let i = 0, k = 0; i < CONF && k < n; i++) {
    const c = confP[i]; if (c.p.y > -10) continue; k++;
    c.p.set(at.x + rand(-2, 2), at.y + rand(4, 8), at.z + rand(-2, 2)); c.v.set(rand(-3, 3), rand(-1, 3), rand(-3, 3)); c.r.set(rand(0, 6), rand(0, 6), 0);
  }
}

// ---------------------------------------------------------------- where you can stand
function groundAt(x, z) {
  const ax = Math.abs(x);
  if (ax <= CAT.x && z >= CAT.z0 && z <= CAT.z1) return CAT.h;
  if (ax <= BACK.x && z >= BACK.z0 && z <= BACK.z1) return CAT.h;
  if (ax > BACK.x && ax <= 14 && z >= BACK.z0 && z <= BACK.z1) return CAT.h * (14 - ax) / 5;
  if (ax <= 2 && z > CAT.z1 && z <= 17) return 0.6;
  return 0;
}
function blocked(x, z, feet) {
  const ax = Math.abs(x);
  if (ax > 50 || z > 45 || z < -34.4) return true;
  if (ax >= SEAT.x0 && ax <= SEAT.x1 && z >= SEAT.z0 && z <= SEAT.z1) return true; // (the crowd's seats)
  if (ax <= 5.1 && z >= 18.7 && z <= 22) return true; // (the judges)
  if (Math.abs(ax - 3.4) < 0.5 && Math.abs(z + 26) < 0.5) return true; // (the arch)
  if (Math.abs(x - (BOOTH.x - 4.5)) < 0.4 && Math.abs(z - BOOTH.z) < 4.6) return true; // (photo backdrop)
  return groundAt(x, z) > feet + 0.7; // (too high to step up: jump)
}

// ---------------------------------------------------------------- you
let look = loadAvatar();
const player = buildAvatar(look);
scene.add(player);
const size = avatarSize(player);
const fit = cameraFit(size, camera.fov, 11, player.userData.headY); // (aims at your head, wherever your skin puts it)
const pos = new THREE.Vector3(0, 0, 28), vel = new THREE.Vector3();
let facing = 0, grounded = true;
let camYaw = 0, camPitch = 0.32, camDist = fit.dist;
const myTag = nameTag("@" + myName, "#ffd23f"); myTag.position.y = Math.max(3.8, size.top + 0.6) / 1; player.add(myTag);

// poses (yours and other players'): 1 wave, 2 flex, 3 spin, 4 point, 5 cheer
const POSE_LEN = 2.2, poses = new Map(); // avatar -> {k, t}
function setPose(g, k) { poses.set(g, { k: Number(k), t: 0 }); }
function applyPose(g, P, dt) {
  const L = g.userData.limbs;
  if (!P) { L.armL.rotation.z = 0; L.armR.rotation.z = 0; return 0; }
  P.t += dt;
  const t = P.t, e = Math.min(1, t * 5) * Math.min(1, (POSE_LEN - t) * 5);
  let spin = 0, hop = 0;
  L.armL.rotation.z = 0; L.armR.rotation.z = 0;
  if (P.k === 1) { L.armR.rotation.z = e * (2.6 + Math.sin(t * 14) * 0.35); L.armR.rotation.x = 0; }
  else if (P.k === 2) { const f = e * (2.0 + Math.sin(t * 9) * 0.12); L.armR.rotation.z = f; L.armL.rotation.z = -f; L.armL.rotation.x = L.armR.rotation.x = -0.5 * e; }
  else if (P.k === 3) { spin = Math.min(1, t / 1.1) * Math.PI * 2; L.armR.rotation.z = e * 1.3; L.armL.rotation.z = -e * 1.3; }
  else if (P.k === 4) { L.armR.rotation.x = -1.6 * e; L.armL.rotation.z = -0.5 * e; }
  else if (P.k === 5) { L.armR.rotation.z = e * (2.8 + Math.sin(t * 16) * 0.2); L.armL.rotation.z = -e * (2.8 + Math.sin(t * 16 + 1) * 0.2); hop = Math.abs(Math.sin(t * 7)) * 0.5 * e; }
  if (t >= POSE_LEN) poses.delete(g);
  g.rotation.y += spin; g.position.y += hop;
  return spin;
}

// ---------------------------------------------------------------- other players (they see your look and poses)
let others = null;
function startOnline() {
  others = startOthers(scene, "runway", () => ({ p: pos, r: facing, air: !grounded, look }), toast, null, { ev(g, e) { if (e && e.a === "pose" && e.k >= 1 && e.k <= 5) setPose(g, e.k); } });
}

// ---------------------------------------------------------------- input
const keys = new Set();
let photo = false;
addEventListener("keydown", (e) => {
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(); keys.add(k);
  if (/^[1-5]$/.test(k)) pose(Number(k));
  if (k === "p") togglePhoto();
  if (k === "e" && nearPad() && !show) startShow();
  if (k === " " ) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());
let drag = null;
canvas.addEventListener("pointerdown", (e) => { if (stickId === e.pointerId) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  camYaw -= (e.clientX - drag.x) * 0.006; camPitch = clamp(camPitch + (e.clientY - drag.y) * 0.004, -0.15, 1.3);
  drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener("pointerup", () => (drag = null));
canvas.addEventListener("wheel", (e) => { camDist = clamp(camDist + e.deltaY * 0.012 * Math.max(1, fit.dist / 12), 3, Math.max(40, fit.dist * 2.2)); e.preventDefault(); }, { passive: false });
// touch joystick
let stickId = null, stick = { x: 0, y: 0 };
const stickEl = $("stick"), knob = stickEl.querySelector("i");
stickEl.addEventListener("pointerdown", (e) => { stickId = e.pointerId; stickEl.setPointerCapture(e.pointerId); moveStick(e); });
stickEl.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
stickEl.addEventListener("pointerup", () => { stickId = null; stick = { x: 0, y: 0 }; knob.style.transform = ""; });
function moveStick(e) {
  const r = stickEl.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  stick = { x, y }; knob.style.transform = "translate(" + x * 35 + "px," + y * 35 + "px)";
}
let jumpTap = false;
$("tJump").addEventListener("pointerdown", () => (jumpTap = true));
document.querySelectorAll("[data-pose]").forEach((b) => b.addEventListener("click", () => pose(Number(b.dataset.pose))));
$("bWalk").onclick = () => startShow();
$("bPhoto").onclick = () => togglePhoto();
$("bPhotoOff").onclick = () => togglePhoto();
$("bSnap").onclick = () => savePhoto();
$("bHelp").onclick = () => panel('<h2>How to play</h2><p>🌟 <b>Walk the runway</b>: press the button (or stand on the glowing pad backstage and press E). Strike poses on the way (1-5) and a big one at the end. The judges score:</p><p>💖 <b>Glam</b>: colors, glowing and shiny pieces, your drawings<br>📏 <b>Size</b>: how many pieces you built, how big your look is, whole skins<br>✨ <b>Vibe</b>: your poses (different ones count more)</p><p>📸 <b>Photo mode</b> (P): spin around your avatar and save a picture.</p><p>👕 Change your look in My Avatar. Build a whole skin in 🛠️ Build!</p><button type="button" id="pOk">Got it</button>');
$("bMute").onclick = () => { muted = !muted; try { localStorage.setItem("rw_mute", muted ? "1" : ""); } catch {} $("bMute").textContent = muted ? "🔇" : "🔊"; if (master) master.gain.value = muted ? 0 : 0.6; };
function panel(html) { const p = $("panel"); p.innerHTML = '<div class="box">' + html + "</div>"; p.classList.remove("hidden"); const ok = p.querySelector("#pOk"); if (ok) ok.onclick = () => p.classList.add("hidden"); }

// ---------------------------------------------------------------- HUD bits
function toast(text) { const d = document.createElement("div"); d.textContent = text; $("toasts").appendChild(d); setTimeout(() => d.remove(), 3200); }
let bannerT = 0;
function banner(html, secs) { const b = $("banner"); b.innerHTML = html; b.classList.add("show"); bannerT = secs || 1.8; }
function flash(a) { const f = $("flash"); f.style.transition = "none"; f.style.opacity = a || 0.6; requestAnimationFrame(() => { f.style.transition = "opacity .35s"; f.style.opacity = 0; }); }
const TITLES = [[0, "Newcomer"], [50, "Rising Star"], [150, "Trendsetter"], [300, "Style Icon"], [600, "Runway Legend"], [1000, "Fashion Royalty"]];
let fame = Number(localStorage.getItem("rw_fame")) || 0;
const titleOf = (f) => TITLES.filter(([n]) => f >= n).pop()[1];
function drawFame() { $("fame").querySelector("b").textContent = fame; $("title").textContent = titleOf(fame); }
drawFame();
function pose(k) {
  setPose(player, k);
  document.querySelectorAll("[data-pose]").forEach((b) => b.classList.toggle("on", Number(b.dataset.pose) === k));
  setTimeout(() => document.querySelectorAll("[data-pose]").forEach((b) => b.classList.remove("on")), POSE_LEN * 1000);
  if (others) others.send({ a: "pose", k });
  if (show) { if (show.phase === "walk") show.walkPoses.add(k); if (show.phase === "pose" && !show.endPose) { show.endPose = k; flash(0.5); sfx.cheer(1); hype = 1; } }
  sfx.pose();
}
const nearPad = () => Math.hypot(pos.x, pos.z + 30) < 1.6 && pos.y > 1;
const nearBooth = () => Math.hypot(pos.x - BOOTH.x, pos.z - BOOTH.z) < 1.6;

// ---------------------------------------------------------------- the show: walk, pose, get scored
let show = null, hype = 0.15;
function startShow() {
  if (show || photo) return;
  look = loadAvatar();
  show = { phase: "ready", t: 0, walkPoses: new Set(), endPose: 0 };
  pos.set(0, CAT.h, -29.5); vel.set(0, 0, 0); facing = Math.PI;
  $("bWalk").disabled = true;
  banner("NEXT UP<small>@" + esc(myName) + "</small>", 2);
  drawScreen("@" + myName, "is walking the runway!", 320);
  sfx.cheer(0.6); hype = 0.6;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// what the judges think of your look (avatar.js format: colors, built cosmetics, suits, drawings, width)
function judge() {
  const made = look.made || [], pieces = made.reduce((n, m) => n + m.b.length, 0);
  const cols = new Set([look.skin, look.shirt, look.pants, look.shoes, look.accent]);
  let glowN = 0, shiny = 0;
  for (const m of made) for (const p of m.b) { cols.add(p.c); if (p.g) glowN++; if (p.m) shiny++; }
  const kit = made.some((m) => m.a === "kit"), r = () => rand(-0.6, 0.6);
  const glam = 3.5 + Math.min(3, cols.size / 3) + Math.min(2, glowN * 0.5) + (shiny ? 0.8 : 0) + (look.art || look.pantsArt ? 1 : 0) + (look.suit !== "none" ? 1 : 0) + r();
  const big = Math.max(0, size.top - 3.4) * 0.6 + Math.max(0, size.w - 2.2) * 0.5;
  const sz = 3 + Math.min(3.5, pieces / 7) + Math.min(2.5, big) + (kit ? 1.2 : 0) + ((look.width || 1) > 1.5 ? 0.5 : 0) + r();
  const vibe = 3.5 + Math.min(3, show.walkPoses.size) + (show.endPose ? 2 : 0) + (look.hat !== "none" || look.hand !== "none" ? 0.6 : 0) + rand(0, 1);
  return [glam, sz, vibe].map((v) => clamp(Math.round(v), 1, 10));
}
function updateShow(dt) {
  const s = show; s.t += dt;
  if (s.phase === "ready") { if (s.t > 2) { s.phase = "walk"; s.t = 0; banner("WORK IT!<small>press 1-5 to pose on the way</small>", 2.2); } return; }
  if (s.phase === "walk") {
    pos.z = Math.min(13, pos.z + 3.9 * dt); pos.y = CAT.h; facing = Math.PI;
    if (Math.random() < dt * 3) popFlash(pos.z + rand(-2, 5));
    hype = Math.min(1, hype + dt * 0.05);
    if (pos.z >= 13) { s.phase = "pose"; s.t = 0; banner("POSE!<small>press 1-5</small>", 2); for (let i = 0; i < 6; i++) popFlash(14 + rand(-3, 2)); sfx.cheer(0.8); }
    return;
  }
  if (s.phase === "pose") {
    if (Math.random() < dt * 6) popFlash(14 + rand(-3, 2));
    if (s.t > 2.2 && !s.endPose) pose(5);
    if (s.t > 3.6) { s.phase = "score"; s.t = 0; s.scores = judge(); s.shown = 0; $("cards").innerHTML = ""; }
    return;
  }
  if (s.phase === "score") {
    const want = Math.min(3, Math.floor(s.t / 0.9) + 1);
    while (s.shown < want) {
      const i = s.shown++, j = judges[i], n = s.scores[i];
      setCard(j, n); sfx.ding(n);
      const d = document.createElement("div"); d.className = "card"; d.innerHTML = "<span>" + j.label + "</span><b>" + n + "</b><small>" + ["💖 colors & shine", "📏 pieces & size", "✨ poses"][i] + "</small>"; $("cards").appendChild(d);
      requestAnimationFrame(() => d.classList.add("show"));
    }
    if (s.t > 3 && !s.done) {
      s.done = true;
      const total = s.scores.reduce((a, b) => a + b, 0), before = titleOf(fame);
      fame += total; try { localStorage.setItem("rw_fame", String(fame)); } catch {} drawFame();
      banner((total >= 25 ? "SLAY! 🔥" : total >= 19 ? "FIERCE!" : total >= 13 ? "NICE!" : "KEEP SHINING!") + "<small>" + total + " / 30 · ⭐ +" + total + " fame</small>", 3);
      drawScreen(total + " / 30", "@" + myName + (total >= 25 ? " SLAYED IT!" : " walked the runway"), total >= 25 ? 50 : 280);
      sfx.cheer(total / 24); hype = 1; burst(new THREE.Vector3(0, CAT.h, 13), total >= 19 ? 260 : 120);
      if (titleOf(fame) !== before) setTimeout(() => { banner("NEW TITLE!<small>" + titleOf(fame) + "</small>", 3); sfx.ding(10); }, 2600);
    }
    if (s.t > 6) {
      show = null; $("cards").innerHTML = ""; judges.forEach((j) => (j.card.visible = false)); $("bWalk").disabled = false;
      camYaw = 0; camPitch = 0.3;
      setTimeout(() => { if (!show) drawScreen("WALK THE RUNWAY", "press 🌟 and show off your skin", 300); }, 5000);
    }
  }
}
function popFlash(z) { const f = flashes.find((x) => x.t <= 0); if (!f) return; f.t = 0.25; f.s.position.z = clamp(z, -6, 18); sfx.click(); }

// ---------------------------------------------------------------- 📸 photo mode
function togglePhoto() {
  if (show) return;
  photo = !photo;
  $("hud").classList.toggle("hidden", photo); $("photoBar").classList.toggle("hidden", !photo);
  myTag.visible = !photo;
  if (photo) { camPitch = 0.12; camYaw = facing + Math.PI; camDist = Math.max(6, fit.dist * 0.75); }
  else camDist = fit.dist;
}
function savePhoto() {
  renderFrame(0);
  const w = canvas.width, h = canvas.height, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.drawImage(canvas, 0, 0);
  const f = Math.max(1, h / 700);
  g.font = 34 * f + "px 'Lilita One', Arial Black, sans-serif"; g.textAlign = "right"; g.fillStyle = "rgba(0,0,0,.45)"; g.fillText("✦ SKIN RUNWAY · @" + myName, w - 18 * f + 2, h - 22 * f + 2);
  g.fillStyle = "#fff"; g.fillText("✦ SKIN RUNWAY · @" + myName, w - 18 * f, h - 22 * f);
  const a = document.createElement("a"); a.download = "skin-runway-" + myName + ".png"; a.href = c.toDataURL("image/png"); a.click();
  flash(0.9); sfx.click(); toast("📸 Saved your photo!");
}

// ---------------------------------------------------------------- sound: a simple beat (louder during a walk) + crowd
let actx = null, master = null, muted = localStorage.getItem("rw_mute") === "1", beatAt = 0, step = 0, noiseBuf = null;
$("bMute").textContent = muted ? "🔇" : "🔊";
function audioOn() {
  if (actx) return;
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = actx.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(actx.destination);
  noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  beatAt = actx.currentTime + 0.1;
  setInterval(schedule, 40);
}
function tone(t, f, len, type, vol, f2) {
  const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(master); o.start(t); o.stop(t + len + 0.02);
}
function noise(t, len, vol, freq, q) {
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = noiseBuf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q || 1;
  g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.08, len / 4)); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
}
const BASS = [55, 55, 65.4, 49, 55, 55, 73.4, 65.4];
function schedule() {
  if (!actx || document.hidden) return;
  const spb = 60 / 122 / 2, loud = show ? 1 : 0.45; // (eighth notes at 122 bpm)
  while (beatAt < actx.currentTime + 0.12) {
    const t = beatAt, s = step % 16;
    if (s % 4 === 0) tone(t, 120, 0.25, "sine", 0.55 * loud, 40);
    if (s % 4 === 2) noise(t, 0.08, 0.12 * loud, 7000, 0.7);
    if (s === 4 || s === 12) noise(t, 0.18, 0.25 * loud, 1800, 0.8);
    if (s % 2 === 0) tone(t, BASS[(step >> 1) % 8], 0.22, "sawtooth", 0.08 * loud);
    if (show && s % 8 === 6) tone(t, [440, 523, 587, 659][(step >> 3) % 4], 0.3, "triangle", 0.05);
    beatAt += spb; step++;
  }
}
const sfx = {
  cheer(v) { if (actx) noise(actx.currentTime, 1.8, 0.3 * clamp(v, 0.2, 1.2), 1200, 0.4); },
  click() { if (actx) noise(actx.currentTime, 0.05, 0.12, 4000, 2); },
  pose() { if (actx) tone(actx.currentTime, 880, 0.15, "triangle", 0.12, 1320); },
  ding(n) { if (actx) tone(actx.currentTime, 400 + n * 60, 0.4, "square", 0.06); },
};
document.addEventListener("visibilitychange", () => { if (!actx) return; if (document.hidden) actx.suspend(); else actx.resume(); });

// ---------------------------------------------------------------- the loop
const camTarget = new THREE.Vector3(), camDir = new THREE.Vector3();
let last = performance.now(), time = 0, playing = false;
function step1(dt) {
  time += dt;
  // moving (not during your walk)
  if (!show) {
    let ix = 0, iz = 0;
    if (!photo) {
      if (keys.has("w") || keys.has("arrowup")) iz -= 1;
      if (keys.has("s") || keys.has("arrowdown")) iz += 1;
      if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
      if (keys.has("d") || keys.has("arrowright")) ix += 1;
      ix += stick.x; iz += stick.y;
    }
    const l = Math.hypot(ix, iz);
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = -fz, rz = fx; // (forward = away from the camera)
    let dx = 0, dz = 0;
    if (l > 0.1) { const k = Math.min(1, l) / l; dx = (fx * -iz + rx * ix) * k; dz = (fz * -iz + rz * ix) * k; facing = Math.atan2(-dx, -dz); }
    const sp = 9;
    vel.x = dx * sp; vel.z = dz * sp;
    if ((keys.has(" ") || jumpTap) && grounded && !photo) { vel.y = 11; grounded = false; }
    jumpTap = false;
    vel.y -= 30 * dt;
    const nx = pos.x + vel.x * dt, nz = pos.z + vel.z * dt;
    if (!blocked(nx, pos.z, pos.y)) pos.x = nx;
    if (!blocked(pos.x, nz, pos.y)) pos.z = nz;
    pos.y += vel.y * dt;
    const gh = groundAt(pos.x, pos.z);
    // (on the ground, or walking down a step / ramp: stay on it; walking off the catwalk edge: fall)
    if (pos.y <= gh || (grounded && vel.y <= 0 && pos.y - gh < 0.65)) { pos.y = gh; vel.y = 0; grounded = true; } else grounded = false;
    if (nearPad() && !show) $("prompt").textContent = touch ? "🌟 Tap Walk the runway!" : "🌟 Press E (or the button) to walk the runway!";
    else if (nearBooth()) $("prompt").textContent = "📸 Press P (or 📸) for photo mode";
    $("prompt").classList.toggle("hidden", !(nearPad() || nearBooth()) || photo);
  } else { updateShow(dt); $("prompt").classList.add("hidden"); }
  // your avatar
  player.position.copy(pos); player.rotation.y = facing;
  const moving = show ? (show.phase === "walk" ? 4.2 : 0) : Math.hypot(vel.x, vel.z);
  animateAvatar(player, dt, grounded || !!show, moving);
  if (show && show.phase === "walk") player.position.y += Math.abs(Math.sin(player.userData.t)) * 0.06; // (a little strut)
  applyPose(player, poses.get(player), dt);
  if (others) { others.update(dt); $("people").textContent = "👥 " + others.count; }
  for (const [g, P] of poses) { if (g === player) continue; if (!g.parent) { poses.delete(g); continue; } applyPose(g, P, dt); }
  // the crowd: bob along, cheer when someone is on the catwalk
  const onCat = (p) => Math.abs(p.x) <= CAT.x + 0.2 && p.z > CAT.z0 && p.z < CAT.z1 && p.y > 1;
  let someone = onCat(pos); if (others) for (const o of others.players()) if (onCat(o.p)) someone = true;
  hype += ((show ? 0.85 : someone ? 0.55 : 0.12) - hype) * Math.min(1, dt * 0.8);
  for (const f of fans) {
    const ph = f.userData.ph + time * (3 + hype * 4), L = f.userData.limbs;
    f.position.y = f.userData.base + Math.max(0, Math.sin(ph)) * 0.25 * hype;
    const up = hype > 0.4 ? (2.4 + Math.sin(ph * 1.3) * 0.4) * Math.min(1, (hype - 0.4) * 3) : 0;
    L.armR.rotation.z = up; L.armL.rotation.z = -up * (Math.sin(f.userData.ph) > 0 ? 1 : 0.3);
    L.armR.rotation.x = L.armL.rotation.x = 0; L.legL.rotation.x = L.legR.rotation.x = 0;
  }
  for (const j of judges) { const L = j.g.userData.limbs; L.armR.rotation.z = j.card.visible ? 2.7 : 0; }
  // lights
  const hue = (time * 0.08) % 1;
  strips.forEach((s, i) => s.material.color.setHSL((hue + i * 0.5) % 1, 1, 0.6));
  dots.forEach((d, i) => { const w = Math.max(0, Math.sin(time * 4 - i * 0.6)); d.material.color.setHSL((hue + 0.15) % 1, 1, 0.35 + w * 0.5); });
  pad.material.opacity = 0.4 + Math.sin(time * 4) * 0.25; padTag.visible = !show;
  boothPad.material.opacity = 0.45 + Math.sin(time * 3) * 0.25;
  tiles.forEach((t) => { const k = Math.floor(time * 2 + t.userData.k) % 6; t.material.color.setHSL(((k / 6) + hue) % 1, 1, 0.18 + (k === 0 ? 0.35 : 0)); });
  const star = show || onCat(pos) ? pos : new THREE.Vector3(Math.sin(time * 0.6) * 2, CAT.h, -5 + Math.sin(time * 0.4) * 14);
  for (const s of spots) {
    s.L.target.position.lerp(star, Math.min(1, dt * 6)); s.L.intensity = 120 + hype * 220;
    s.b.position.copy(s.L.position); s.b.lookAt(s.L.target.position); s.b.scale.z = s.L.position.distanceTo(s.L.target.position);
  }
  for (const w of sweeps) {
    const tx = Math.sin(time * 0.7 + w.ph) * 14, tz = Math.cos(time * 0.5 + w.ph) * 18;
    w.b.position.copy(w.from); w.b.lookAt(tx, 0, tz); w.b.scale.z = w.from.distanceTo(new THREE.Vector3(tx, 0, tz));
    w.b.material.opacity = 0.04 + hype * 0.06;
  }
  stageL[0].color.setHSL(hue, 1, 0.55); stageL[1].color.setHSL((hue + 0.5) % 1, 1, 0.55);
  if (!show && Math.random() < dt * (hype > 0.5 ? 2.5 : 0.25)) popFlash(rand(-6, 17));
  for (const f of flashes) { f.t -= dt; const k = Math.max(0, f.t / 0.25); f.s.scale.setScalar(k * 1.6); }
  // confetti
  let live = false;
  for (let i = 0; i < CONF; i++) {
    const c = confP[i]; if (c.p.y < -10) { tmpM.makeScale(0, 0, 0); confetti.setMatrixAt(i, tmpM); continue; }
    live = true; c.v.y = Math.max(-2.2, c.v.y - 6 * dt); c.v.x *= 0.98; c.v.z *= 0.98; c.p.addScaledVector(c.v, dt); c.r.x += dt * c.w; c.r.y += dt * c.w * 0.7;
    if (c.p.y < 0.05) c.p.y = -50;
    tmpQ.setFromEuler(c.r); tmpM.compose(c.p, tmpQ, ONE); confetti.setMatrixAt(i, tmpM);
  }
  if (live || confetti.userData.live) confetti.instanceMatrix.needsUpdate = true;
  confetti.userData.live = live;
  if (bannerT > 0 && (bannerT -= dt) <= 0) $("banner").classList.remove("show");
  if (!show && !screenText.big) drawScreen("WALK THE RUNWAY", "press 🌟 and show off your skin", 300);
}
function renderFrame(dt) {
  // the camera: behind you while you walk around; in front of you (backing up for big skins) during a show
  if (show) {
    const d = Math.max(7.5, fit.dist * 0.85), side = Math.sin(time * 0.5) * 2.5;
    const ph = show.phase, ahead = ph === "ready" ? 12 : d;
    // (scoring: from the side, so you see yourself and the judges' cards together)
    const k = Math.max(1, fit.dist / 11);
    const want = ph === "score" ? new THREE.Vector3(13 * k, pos.y + 7.5 * k, 15.5) : new THREE.Vector3(pos.x + side, pos.y + fit.up * 0.75 + 0.6, pos.z + ahead);
    camera.position.lerp(want, Math.min(1, dt * 3));
    if (ph === "score") camTarget.set(0, pos.y + fit.up * 0.6, 16.5); else camTarget.set(pos.x, pos.y + fit.up * 0.7, pos.z);
    camera.lookAt(camTarget);
  } else {
    camTarget.copy(pos); camTarget.y += fit.up;
    camDir.set(Math.sin(camYaw) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(camYaw) * Math.cos(camPitch));
    camera.position.copy(camTarget).addScaledVector(camDir, camDist);
    if (camera.position.y < 0.4) camera.position.y = 0.4;
    camera.lookAt(camTarget);
  }
  renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing) step1(dt); else { time += dt; camYaw += dt * 0.15; for (const s of spots) { s.b.position.copy(s.L.position); s.b.lookAt(0, CAT.h, 0); s.b.scale.z = 20; } }
  renderFrame(dt);
}
drawScreen("WALK THE RUNWAY", "press 🌟 and show off your skin", 300);
requestAnimationFrame(frame);

$("bPlay").onclick = () => {
  $("intro").classList.add("hidden"); $("hud").classList.remove("hidden");
  playing = true; audioOn(); startOnline(); canvas.focus();
  banner("WELCOME<small>@" + esc(myName) + " · " + titleOf(fame) + "</small>", 2.2);
  if (size.top > 6 || size.w > 5) setTimeout(() => toast("📏 Big look! The camera backed up to fit all of you."), 1200);
};

window.RW = {
  get show() { return show; }, get pos() { return pos; }, get fit() { return fit; }, get size() { return size; }, get fame() { return fame; },
  startShow, pose, togglePhoto, player, camera, play() { $("bPlay").click(); },
  tick(secs) { for (let t = 0; t < secs; t += 1 / 30) { step1(1 / 30); renderFrame(1 / 30); } }, // (tests: run the game without the screen)
};
