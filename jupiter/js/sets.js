// The Jupiter Incident: every place in the story. Each set is a Group; useSet() shows one.
import { THREE, scene, renderer, onUpdate, rand, clock } from "./engine.js";
import { mat, textTex } from "./actors.js";
import { glow, setFloor, clearFx, smoke } from "./fx.js";
import { ambience, alarm as alarm_, setMusic, endMusic } from "./sfx.js";

// ---------- environment light (reflections for the metal) ----------
(() => {
  const env = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x20242c, side: THREE.BackSide }));
  env.add(box);
  const panel = (c, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); env.add(m); };
  panel(0xffffff, 0, 9.5, 0, 8, 0.2, 8); panel(0xffd6a0, 9.5, 2, 0, 0.2, 4, 10); panel(0x9ab8ff, -9.5, 3, 2, 0.2, 5, 6); panel(0x606060, 0, -9.5, 0, 16, 0.2, 16);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.04).texture;
  scene.environmentIntensity = 0.55;
})();

// ---------- textures ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const panelTex = (base = "#7c828c") => canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${rand(0, 0.05)})`; x.fillRect(rand(0, w), rand(0, h), rand(1, 6), rand(1, 6)); }
  x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4); x.strokeRect(2, 2, w / 2 - 2, h * 0.6);
  x.strokeStyle = "rgba(255,255,255,0.12)"; x.lineWidth = 1; x.strokeRect(6, 6, w - 12, h - 12);
  x.fillStyle = "rgba(0,0,0,0.5)"; for (const [a, b] of [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]]) { x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); }
  x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(w * 0.6, h * 0.15, w * 0.3, h * 0.08); x.fillRect(w * 0.6, h * 0.3, w * 0.3, h * 0.04);
  x.fillStyle = "#ffb400"; x.fillRect(w * 0.08, h * 0.72, w * 0.18, h * 0.05);
  x.fillStyle = "#222"; for (let i = 0; i < 6; i++) x.fillRect(w * 0.08 + i * w * 0.03, h * 0.72, w * 0.015, h * 0.05);
}, [1, 1]);
const gratingTex = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = "#3a3e46"; x.fillRect(0, 0, w, h);
  x.fillStyle = "#1c1e22"; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) x.fillRect(i * 16 + 3, j * 16 + 3, 10, 10);
  x.strokeStyle = "#555b66"; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
}, [1, 1]);
const concreteTex = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = "#55575a"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},0.03)`; x.fillRect(rand(0, w), rand(0, h), 2, 2); }
  x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); }
}, [40, 40]);
const woodTex = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = "#8a5a32"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(60,30,10,${rand(0.1, 0.35)})`; x.lineWidth = rand(1, 3); x.beginPath(); const y = rand(0, h); x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + rand(-8, 8), w * 0.6, y + rand(-8, 8), w, y + rand(-4, 4)); x.stroke(); }
}, [4, 4]);
export function jupiterTex() {
  return canvasTex(1024, 512, (x, w, h) => {
    const bands = ["#e8d8c0", "#c89a6a", "#f0e4d0", "#b0784a", "#e6c8a0", "#9a6a46", "#f2e2c8", "#c08458", "#e0c09a", "#a0704a", "#ead6b8", "#c49064", "#f0dcc0"];
    let y = 0;
    while (y < h) { const bh = rand(14, 46); x.fillStyle = bands[Math.floor(Math.random() * bands.length)]; x.fillRect(0, y, w, bh + 2); y += bh; }
    for (let i = 0; i < 2600; i++) { const yy = rand(0, h), xx = rand(0, w); x.fillStyle = `rgba(${Math.random() < 0.5 ? "90,50,20" : "255,245,230"},${rand(0.04, 0.14)})`; x.beginPath(); x.ellipse(xx, yy, rand(8, 60), rand(1, 4), 0, 0, 7); x.fill(); }
    for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(255,250,240,${rand(0.08, 0.2)})`; x.lineWidth = rand(1, 3); x.beginPath(); const cx = rand(0, w), cy = rand(0, h), r = rand(6, 18); x.arc(cx, cy, r, 0, rand(3, 6)); x.stroke(); }
    const g = x.createRadialGradient(w * 0.68, h * 0.64, 2, w * 0.68, h * 0.64, 46);
    g.addColorStop(0, "#b0402a"); g.addColorStop(0.6, "#c86a46"); g.addColorStop(1, "rgba(200,120,80,0)");
    x.fillStyle = g; x.beginPath(); x.ellipse(w * 0.68, h * 0.64, 58, 30, 0, 0, 7); x.fill();
  });
}
const earthTex = canvasTex(1024, 512, (x, w, h) => {
  x.fillStyle = "#1a4fa0"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { x.fillStyle = Math.random() < 0.6 ? "#3f7a3a" : "#8a7a4a"; x.beginPath(); const cx = rand(0, w), cy = rand(h * 0.15, h * 0.85); for (let j = 0; j < 9; j++) { const a = (j / 9) * 7, r = rand(30, 90); x.lineTo(cx + Math.cos(a) * r * 1.6, cy + Math.sin(a) * r); } x.fill(); }
  x.fillStyle = "#f4f8ff"; x.fillRect(0, 0, w, 26); x.fillRect(0, h - 22, w, 22);
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(255,255,255,${rand(0.2, 0.6)})`; x.beginPath(); x.ellipse(rand(0, w), rand(0, h), rand(10, 50), rand(3, 9), rand(-0.3, 0.3), 0, 7); x.fill(); }
});
function stars(n = 3000, r = 1500, size = 2) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(r);
    p.set([v.x, v.y, v.z], i * 3);
    const b = rand(0.5, 1); const tint = Math.random();
    c.set(tint < 0.15 ? [b, b * 0.85, b * 0.7] : tint < 0.3 ? [b * 0.8, b * 0.9, b] : [b, b, b], i * 3);
  }
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false }));
}
function M(g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; return o; }
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 32);

export const sets = {};
let current = null;
function newSet(name, o = {}) {
  const g = new THREE.Group(); g.name = name; g.visible = false; scene.add(g);
  sets[name] = { g, bg: o.bg ?? 0x000000, fog: o.fog || null, floor: o.floor ?? 0, env: o.env ?? 0.55, exposure: o.exposure ?? 1.05 };
  return sets[name];
}
export function useSet(name) {
  if (current) sets[current].g.visible = false;
  current = name;
  const s = sets[name];
  s.g.visible = true;
  scene.background = new THREE.Color(s.bg);
  scene.fog = s.fog ? new THREE.FogExp2(s.fog[0], s.fog[1]) : null;
  scene.environmentIntensity = s.env;
  renderer.toneMappingExposure = s.exposure;
  setFloor(s.floor);
  clearFx();
  ambience(name);
  return s;
}
export function currentSet() { return current; }

// ---------- alarm lights (the ship) ----------
const alarmLights = [], alarmStrips = [];
let alarm = false;
const alarmSound = (on) => alarm_(on);
export function setAlarm(on) {
  alarmSound(on); if (on) setMusic("danger"); else endMusic("danger");
  alarm = on;
  for (const l of alarmLights) l.color.set(on ? 0xff2a1a : l.userData.c);
  for (const s of alarmStrips) s.material = on ? stripRed : stripWhite;
}
const stripWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde8ff, emissiveIntensity: 2.2 });
const stripRed = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 2.6 });
onUpdate(() => {
  if (!alarm) { for (const l of alarmLights) l.intensity = l.userData.i; return; }
  const p = 0.35 + Math.max(0, Math.sin(clock.t * 4.2)) * 0.9;
  for (const l of alarmLights) l.intensity = l.userData.i * p;
  stripRed.emissiveIntensity = 0.6 + p * 2;
});
let flicker = 0;
export function flickerLights(sec) { flicker = sec; }
onUpdate((dt) => {
  if (flicker <= 0) return;
  flicker -= dt;
  for (const l of alarmLights) if (Math.random() < 0.3) l.intensity = Math.random() < 0.5 ? 0 : l.userData.i;
});

function room(parent, cx, cz, w, h, d, o = {}) {
  const g = new THREE.Group(); g.position.set(cx, 0, cz); parent.add(g);
  const wallM = new THREE.MeshStandardMaterial({ map: panelTex(o.wall || "#7c828c"), roughness: 0.55, metalness: 0.35 });
  wallM.map.repeat.set(1, 1);
  const floorT = gratingTex.clone(); floorT.needsUpdate = true; floorT.repeat.set(w / 1.6, d / 1.6);
  const floorM = new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.45, metalness: 0.6 });
  const fl = M(BOX, floorM, 0, -0.05, 0, w, 0.1, d); g.add(fl);
  const ceilM = new THREE.MeshStandardMaterial({ map: panelTex("#4a4f58"), roughness: 0.7, metalness: 0.3 });
  const ce = M(BOX, ceilM, 0, h + 0.05, 0, w, 0.1, d); g.add(ce);
  const wall = (x, z, ww, hh, ry, y = hh / 2) => {
    const m = wallM.clone(); m.map = wallM.map.clone(); m.map.needsUpdate = true; m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(Math.max(1, ww / 2.2), Math.max(1, hh / 2.2));
    const p = M(BOX, m, x, y, z, ww, hh, 0.2); p.rotation.y = ry; g.add(p); return p;
  };
  const sides = { n: [0, -d / 2, w, 0], s: [0, d / 2, w, 0], e: [w / 2, 0, d, Math.PI / 2], wst: [-w / 2, 0, d, Math.PI / 2] };
  for (const [k, [x, z, len, ry]] of Object.entries(sides)) {
    if (o.open && o.open.includes(k)) continue;
    if (o.window === k) {
      const sill = o.sill ?? 0.8, top = o.wtop ?? h - 0.4, margin = o.wmargin ?? 0.8;
      wall(x, z, len, sill, ry, sill / 2);
      wall(x, z, len, h - top, ry, top + (h - top) / 2);
      const mx = (len - margin) / 2;
      if (ry === 0) { wall(x - len / 2 + margin / 4, z, margin / 2, top - sill, 0, sill + (top - sill) / 2); wall(x + len / 2 - margin / 4, z, margin / 2, top - sill, 0, sill + (top - sill) / 2); }
      else { wall(x, z - len / 2 + margin / 4, margin / 2, top - sill, ry, sill + (top - sill) / 2); wall(x, z + len / 2 - margin / 4, margin / 2, top - sill, ry, sill + (top - sill) / 2); }
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(len - margin, top - sill), new THREE.MeshStandardMaterial({ color: 0x9ab8ff, transparent: true, opacity: 0.08, roughness: 0, metalness: 1, depthWrite: false }));
      glass.position.set(x, sill + (top - sill) / 2, z); glass.rotation.y = ry; g.add(glass);
      // window struts
      for (let i = 1; i < 4; i++) { const t = -len / 2 + margin / 2 + (len - margin) * (i / 4); const s = M(BOX, mat(0x30343c, { m: 0.7, r: 0.4 }), ry === 0 ? x + t : x, sill + (top - sill) / 2, ry === 0 ? z : z + t, 0.12, top - sill, 0.12); g.add(s); }
      g.userData.glass = glass;
      continue;
    }
    wall(x, z, len, h, ry);
  }
  // light strips + lights
  const rows = Math.max(1, Math.round(w / 4));
  for (let i = 0; i < rows; i++) {
    const sx = -w / 2 + (i + 0.5) * (w / rows);
    const s = M(BOX, stripWhite, sx, h - 0.02, 0, 0.18, 0.04, d * 0.8); s.castShadow = false; g.add(s); alarmStrips.push(s);
  }
  const nl = o.lights ?? Math.max(1, Math.round((w * d) / 40));
  for (let i = 0; i < nl; i++) {
    const l = new THREE.PointLight(o.lc ?? 0xe4ecff, o.li ?? 9, Math.max(w, d) * 1.2, 1.6);
    l.position.set(rand(-w / 3, w / 3), h - 0.4, nl === 1 ? 0 : -d / 2 + (i + 0.5) * (d / nl));
    l.userData.c = o.lc ?? 0xe4ecff; l.userData.i = o.li ?? 9;
    g.add(l); alarmLights.push(l);
  }
  // base trim
  for (const z of [-d / 2 + 0.12, d / 2 - 0.12]) { const t = M(BOX, mat(0x22252b, { m: 0.6, r: 0.5 }), 0, 0.08, z, w - 0.1, 0.16, 0.06); g.add(t); }
  return g;
}
function vent(parent, x, y, z, ry = 0, w = 0.9, h = 0.5) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  g.add(M(BOX, mat(0x1a1c20, { m: 0.6 }), 0, 0, 0, w, h, 0.06));
  for (let i = 0; i < 5; i++) g.add(M(BOX, mat(0x6a707a, { m: 0.8, r: 0.4 }), 0, -h / 2 + (i + 0.5) * (h / 5), 0.04, w * 0.95, 0.03, 0.04));
  return g;
}
function console_(parent, x, z, ry = 0, w = 1.6) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  g.add(M(BOX, mat(0x2a2e36, { m: 0.6, r: 0.4 }), 0, 0.45, 0, w, 0.9, 0.7));
  const top = M(BOX, mat(0x1a1d22, { m: 0.5, r: 0.3 }), 0, 0.95, 0.08, w, 0.1, 0.6); top.rotation.x = -0.35; g.add(top);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.85, 0.42), new THREE.MeshBasicMaterial({ map: screenTex(), toneMapped: false }));
  scr.position.set(0, 1.25, -0.22); scr.rotation.x = -0.15; g.add(scr);
  g.add(M(BOX, mat(0x22252b), 0, 1.25, -0.27, w * 0.9, 0.5, 0.06));
  for (let i = 0; i < 8; i++) { const b = M(BOX, mat([0xff3a3a, 0x3aff7a, 0xffc43a, 0x3ab0ff][i % 4], { e: [0xff1a1a, 0x1aff5a, 0xffa41a, 0x1a90ff][i % 4], ei: 1.5 }), -w * 0.35 + i * (w * 0.1), 1.0, 0.14, 0.06, 0.03, 0.06); b.rotation.x = -0.35; b.castShadow = false; g.add(b); }
  return g;
}
const screenTexs = [];
function screenTex() {
  const t = canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = "#04121c"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#1affb0"; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < w; i += 4) x.lineTo(i, h * 0.5 + Math.sin(i * 0.08 + rand(0, 6)) * 20 + rand(-6, 6)); x.stroke();
    x.fillStyle = "#3ac8ff"; x.font = "12px monospace"; for (let i = 0; i < 6; i++) x.fillText(["SYS OK", "O2 98%", "PWR 1.21", "NAV LOCK", "ΔV 4.2", "TEMP 21C"][i], 8, 16 + i * 18);
    x.strokeStyle = "rgba(58,200,255,0.4)"; x.strokeRect(4, 4, w - 8, h - 8);
  });
  screenTexs.push(t); return t;
}

// ============ LAUNCH PAD ============
export const L = {};
{
  const s = newSet("launch", { bg: 0x070b18, fog: [0x0a0e1c, 0.0045], floor: 0, env: 0.35, exposure: 1.15 });
  const g = s.g;
  const ground = M(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; g.add(ground);
  const sky = stars(2500, 1400, 1.6); g.add(sky); L.stars = sky;
  const hemi = new THREE.HemisphereLight(0x5a6a9a, 0x1a1a22, 0.9); g.add(hemi); L.hemi = hemi;
  const moon = new THREE.DirectionalLight(0xaab8ff, 0.7); moon.position.set(-40, 80, 30); g.add(moon); L.moon = moon;
  // floodlight towers
  L.floods = [];
  for (const [x, z] of [[-26, 10], [24, 14], [-60, -50], [55, -45]]) {
    const pole = M(CYL, mat(0x8a8e96, { m: 0.7 }), x, 14, z, 0.3, 28, 0.3); g.add(pole);
    const head = M(BOX, mat(0x222222), x, 28, z, 3, 1.6, 0.6); g.add(head);
    const gl = glow(0xfff2d8, 12, 0.9); gl.position.set(x, 28, z + 0.5); g.add(gl);
    const sp = new THREE.SpotLight(0xfff0d8, 2600, 140, 0.55, 0.6, 1.4); sp.position.set(x, 28, z); sp.target.position.set(x * 0.15, 0, -4 + z * 0.1); g.add(sp, sp.target); L.floods.push(sp);
  }
  L.floods[0].castShadow = true; L.floods[0].shadow.mapSize.set(2048, 2048); L.floods[0].shadow.bias = -0.0005;
  // the stack
  const stack = new THREE.Group(); stack.position.set(0, 0, -62); g.add(stack); L.stack = stack;
  const white = mat(0xf0f0ee, { r: 0.6 }), orange = mat(0xc86a2a, { r: 0.75 }), black = mat(0x1a1a1a, { r: 0.6 });
  const tank = M(CYL, orange, 0, 26, 0, 4.2, 46, 4.2); stack.add(tank);
  const tcone = M(new THREE.ConeGeometry(4.2, 8, 32), orange, 0, 53, 0); stack.add(tcone);
  for (const sx of [-6.2, 6.2]) {
    stack.add(M(CYL, white, sx, 22, 0, 1.9, 40, 1.9));
    stack.add(M(new THREE.ConeGeometry(1.9, 5, 24), white, sx, 44.5, 0));
    stack.add(M(new THREE.CylinderGeometry(1.9, 2.5, 3, 24), black, sx, 1.5, 0));
  }
  const orb = new THREE.Group(); orb.position.set(0, 20, 5.6); stack.add(orb);
  orb.add(M(BOX, white, 0, 0, 0, 4.6, 28, 4.4));
  orb.add(M(new THREE.ConeGeometry(2.4, 6, 24), black, 0, 17, 0));
  const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.lineTo(9, -10); wing.lineTo(9, -14); wing.lineTo(0, -14); wing.lineTo(0, 0);
  for (const sx of [-1, 1]) { const w = M(new THREE.ExtrudeGeometry(wing, { depth: 0.5, bevelEnabled: false }), white, 2.2 * sx, 2, -0.25); w.scale.x = sx; orb.add(w); }
  orb.add(M(BOX, black, 0, -6, 2.25, 4.0, 14, 0.15));
  const fin = M(BOX, white, 0, -9, 4.5, 0.4, 8, 4); orb.add(fin);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 10), new THREE.MeshBasicMaterial({ map: textTex(["HALCYON"], { w: 128, h: 512, color: "#1a2a5a", size: 70 }), transparent: true }));
  logo.position.set(2.31, 2, 0); logo.rotation.y = Math.PI / 2; logo.rotation.z = Math.PI / 2; orb.add(logo);
  L.nozzles = [new THREE.Vector3(-6.2, -0.5, 0), new THREE.Vector3(6.2, -0.5, 0), new THREE.Vector3(0, 4, 5.6)];
  // gantry
  const gan = new THREE.Group(); gan.position.set(-14, 0, -62); g.add(gan); L.gantry = gan;
  const steel = mat(0x8a3a24, { r: 0.7, m: 0.3 });
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) gan.add(M(BOX, steel, x, 32, z, 0.5, 64, 0.5));
  for (let y = 4; y < 64; y += 4) { gan.add(M(BOX, steel, 0, y, -3, 6.5, 0.3, 0.3)); gan.add(M(BOX, steel, 0, y, 3, 6.5, 0.3, 0.3)); gan.add(M(BOX, steel, -3, y, 0, 0.3, 0.3, 6.5)); gan.add(M(BOX, steel, 3, y, 0, 0.3, 0.3, 6.5)); }
  const arm = M(BOX, steel, 6, 40, 0, 8, 1.2, 1.5); gan.add(arm); L.arm = arm;
  for (let y = 8; y < 64; y += 12) { const r = glow(0xff2020, 1.2); r.position.set(3.4, y, 3.4); gan.add(r); }
  // the pad + flame trench
  g.add(M(BOX, mat(0x3a3c40, { r: 0.9 }), 0, 0.5, -62, 40, 1, 30));
  // banner (in front of the crew)
  const banner = new THREE.Group(); banner.position.set(0, 0, 2.2); g.add(banner); L.banner = banner;
  banner.add(M(BOX, mat(0x2a2e36), -4.2, 0.5, 0, 0.1, 1, 0.1)); banner.add(M(BOX, mat(0x2a2e36), 4.2, 0.5, 0, 0.1, 1, 0.1));
  const bt = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.75), new THREE.MeshStandardMaterial({ map: textTex(["JUPITER EXPEDITION  ✦  2011"], { w: 1024, h: 90, bg: "#1a3aa0", color: "#ffffff", size: 56 }), roughness: 0.7 }));
  bt.position.set(0, 0.62, 0.06); banner.add(bt);
  // cars / props
  for (let i = 0; i < 4; i++) { const c = M(BOX, mat([0xe0e0e0, 0x2a3a8a, 0x222222, 0x8a1a1a][i], { r: 0.4, m: 0.4 }), -20 + i * 5, 0.8, 18 + rand(-2, 2), 2, 1.4, 4.4); g.add(c); }
  L.ground = ground;
  L.dayMode = (on) => {
    s.bg = on ? 0x8ab8e8 : 0x070b18; scene.background = new THREE.Color(s.bg);
    s.fog = on ? [0xb8d0ea, 0.004] : [0x0a0e1c, 0.0045]; scene.fog = new THREE.FogExp2(s.fog[0], s.fog[1]);
    hemi.intensity = on ? 2.2 : 0.9; hemi.color.set(on ? 0xdfefff : 0x5a6a9a);
    moon.intensity = on ? 3 : 0.7; moon.color.set(on ? 0xfff2dd : 0xaab8ff); moon.position.set(on ? 40 : -40, 80, 30);
    moon.castShadow = on; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 }); moon.shadow.camera.updateProjectionMatrix();
    sky.visible = !on; for (const f of L.floods) f.visible = !on;
    s.exposure = on ? 0.95 : 1.15; renderer.toneMappingExposure = s.exposure;
  };
}

// ============ SPACE ============
export const S = {};
{
  const s = newSet("space", { bg: 0x000000, env: 0.25, exposure: 1.1 });
  const g = s.g;
  g.add(stars(5000, 2600, 1.8));
  const sun = new THREE.DirectionalLight(0xfff4e0, 3.2); sun.position.set(-600, 200, 600); g.add(sun); S.sun = sun;
  g.add(new THREE.AmbientLight(0x101830, 0.6));
  const jup = new THREE.Mesh(new THREE.SphereGeometry(300, 96, 64), new THREE.MeshStandardMaterial({ map: jupiterTex(), roughness: 0.95 }));
  jup.rotation.z = 0.05; g.add(jup); S.jupiter = jup;
  const atm = glow(0xffd8a8, 760, 0.28); g.add(atm); S.atm = atm;
  const earth = new THREE.Mesh(new THREE.SphereGeometry(120, 64, 48), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.7 }));
  earth.position.set(4000, -300, 4000); g.add(earth); S.earth = earth;
  const eglow = glow(0x6aa8ff, 300, 0.35); eglow.position.copy(earth.position); g.add(eglow);
  // the ship (Halcyon)
  const ship = new THREE.Group(); g.add(ship); S.ship = ship;
  const hull = mat(0xdcdcd8, { r: 0.5, m: 0.4 }), dark = mat(0x3a3e46, { r: 0.4, m: 0.7 }), gold = mat(0xd4a84a, { r: 0.3, m: 1 });
  const body = M(new THREE.CylinderGeometry(2.2, 2.2, 22, 24), hull); body.rotation.x = Math.PI / 2; ship.add(body);
  const nose = M(new THREE.SphereGeometry(2.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), hull, 0, 0, 11); nose.rotation.x = Math.PI / 2; ship.add(nose);
  const wnd = M(new THREE.SphereGeometry(2.25, 24, 16, -0.6, 1.2, 0.9, 0.5), mat(0x0a1a30, { r: 0.05, m: 1, e: 0x1a3050 }), 0, 0, 11); wnd.rotation.x = Math.PI / 2; ship.add(wnd);
  const ring = new THREE.Group(); ring.position.z = 1; ship.add(ring); S.ring = ring;
  ring.add(M(new THREE.TorusGeometry(7.5, 0.9, 12, 48), hull));
  for (let i = 0; i < 4; i++) { const sp = M(BOX, dark, 0, 0, 0, 0.4, 13, 0.4); sp.rotation.z = (i / 4) * Math.PI; ring.add(sp); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const w = M(BOX, mat(0xffe8b0, { e: 0xffd890, ei: 2 }), Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0.9, 0.3, 0.3, 0.05); ring.add(w); }
  const eng = M(new THREE.CylinderGeometry(2.6, 1.6, 4, 24), dark, 0, 0, -12.5); eng.rotation.x = Math.PI / 2; ship.add(eng);
  for (const [x, y] of [[0, 0], [1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) { const n = M(new THREE.CylinderGeometry(0.5, 0.8, 1.4, 16), dark, x * 0.8, y * 0.8, -15); n.rotation.x = Math.PI / 2; ship.add(n); }
  const flame = glow(0x6ab8ff, 9, 0.9); flame.position.z = -16.5; ship.add(flame); S.flame = flame;
  for (const sx of [-1, 1]) { const p = M(BOX, gold, sx * 6.5, 0, -6, 9, 0.08, 3); ship.add(p); const st = M(BOX, dark, sx * 2.8, 0, -6, 1.4, 0.2, 0.4); ship.add(st); }
  const name = new THREE.Mesh(new THREE.PlaneGeometry(6, 1), new THREE.MeshBasicMaterial({ map: textTex("HALCYON  J-11", { w: 512, h: 80, color: "#1a2a5a", size: 54 }), transparent: true }));
  name.position.set(2.21, 0, 4); name.rotation.y = Math.PI / 2; ship.add(name);
  ship.add(M(BOX, dark, 0, 2.4, -2, 1.2, 0.6, 6));
  onUpdate((dt) => { if (s.g.visible) { ring.rotation.z += dt * 0.25; jup.rotation.y += dt * 0.004; flame.material.opacity = 0.75 + Math.random() * 0.25; } });
  // the escape pod (endings)
  const pod = new THREE.Group(); g.add(pod); pod.visible = false; S.pod = pod;
  pod.add(M(new THREE.SphereGeometry(1.6, 20, 14), hull, 0, 0, 0, 1, 1, 1.3));
  pod.add(M(new THREE.CylinderGeometry(1.2, 0.8, 1, 16), dark, 0, 0, -2).rotateX(Math.PI / 2));
  const pf = glow(0xff9a40, 4); pf.position.z = -2.8; pod.add(pf);
}

// ============ THE SHIP (all rooms) ============
export const SH = { bridge: 0, corridor: 40, mess: 80, obs: 120, cargo: 160, engine: 200, armory: 240, pods: 280, run: 320 };
export const SHIP = {};
{
  const s = newSet("ship", { bg: 0x000000, fog: [0x05070c, 0.01], env: 0.6, exposure: 1.1 });
  const g = s.g;
  g.add(stars(4000, 2000, 1.7));
  const jup = new THREE.Mesh(new THREE.SphereGeometry(260, 80, 56), new THREE.MeshStandardMaterial({ map: jupiterTex(), roughness: 0.95, fog: false }));
  jup.position.set(140, 30, 900); g.add(jup); SHIP.jupiter = jup;
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2); sun.position.set(400, 300, 900); sun.target.position.set(140, 0, 0); g.add(sun, sun.target);
  const jgl = glow(0xffd8a8, 640, 0.22); jgl.position.copy(jup.position); jgl.material.fog = false; g.add(jgl);
  SHIP.setJupiter = (scale, show = true) => { jup.visible = jgl.visible = show; jup.scale.setScalar(scale); jgl.scale.setScalar(640 * scale); };
  g.add(new THREE.HemisphereLight(0x8090b0, 0x202228, 0.35));

  // BRIDGE (x=0): window faces +z
  {
    const r = room(g, SH.bridge, 0, 14, 4, 12, { window: "s", sill: 0.7, wtop: 3.6, wmargin: 0.6, lights: 2, li: 7 });
    console_(r, -4, 3.6, Math.PI, 2.2); console_(r, 0, 4.2, Math.PI, 2.6); console_(r, 4, 3.6, Math.PI, 2.2);
    console_(r, -6.2, -2, -Math.PI / 2, 2); console_(r, 6.2, -2, Math.PI / 2, 2);
    for (const x of [-4, 0, 4]) { const ch = new THREE.Group(); ch.position.set(x, 0, 2.6); r.add(ch); ch.add(M(BOX, mat(0x2a2a30), 0, 0.5, 0, 0.7, 0.12, 0.7)); ch.add(M(BOX, mat(0x2a2a30), 0, 0.95, -0.32, 0.7, 0.9, 0.1)); ch.add(M(CYL, mat(0x555a64, { m: 0.8 }), 0, 0.25, 0, 0.06, 0.5, 0.06)); }
    r.add(M(BOX, mat(0x2a2e36, { m: 0.6 }), 0, 0.5, -2, 3.4, 1, 1.6)); // (map table)
    const holo = glow(0x3ac8ff, 2.4, 0.6); holo.position.set(0, 1.5, -2); r.add(holo);
    SHIP.bridge = r;
  }
  // CORRIDOR (x=40): along -z, 0 .. -44, blast door at z=-22
  {
    const r = room(g, SH.corridor, -22, 3.6, 3, 44, { lights: 5, li: 6 });
    for (let z = -1; z > -44; z -= 3) { const rib = M(new THREE.TorusGeometry(2.05, 0.14, 6, 4, Math.PI), mat(0x4a4f58, { m: 0.7, r: 0.4 }), 0, 0.9, z + 22); rib.rotation.z = 0; rib.scale.set(0.95, 1.05, 1); r.add(rib); }
    for (let z = -4; z > -44; z -= 8) { vent(r, 1.75, 2.4, z + 22, -Math.PI / 2); vent(r, -1.75, 0.4, z + 18, Math.PI / 2, 0.7, 0.35); }
    for (let z = -2; z > -44; z -= 6) { const p = M(CYL, mat(0x8a5a2a, { m: 0.8, r: 0.3 }), 1.6, 2.75, z + 22, 0.08, 6, 0.08); p.rotation.x = Math.PI / 2; r.add(p); }
    // blast door
    const door = new THREE.Group(); door.position.set(0, 0, 0); r.add(door);
    door.add(M(BOX, mat(0x3a3e46, { m: 0.7 }), -1.6, 1.5, 0, 0.5, 3, 0.6)); door.add(M(BOX, mat(0x3a3e46, { m: 0.7 }), 1.6, 1.5, 0, 0.5, 3, 0.6));
    door.add(M(BOX, mat(0x3a3e46, { m: 0.7 }), 0, 2.85, 0, 3.6, 0.3, 0.6));
    const stripeTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = "#ffc400"; x.fillRect(0, 0, w, h); x.fillStyle = "#111"; for (let i = -4; i < 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 16, 0); x.lineTo(i * 32 + 16 + h, h); x.lineTo(i * 32 + h, h); x.fill(); } }, [2, 1]);
    const halves = [-1, 1].map((sx) => {
      const h = new THREE.Group(); h.position.x = sx * 0.68; door.add(h);
      h.add(M(BOX, mat(0x6a707a, { m: 0.7, r: 0.4 }), 0, 1.35, 0, 1.36, 2.7, 0.2));
      const st = M(BOX, new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 }), 0, 0.25, 0.11, 1.36, 0.3, 0.02); h.add(st);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshStandardMaterial({ color: 0x88aacc, transparent: true, opacity: 0.25, roughness: 0, metalness: 1 }));
      win.position.set(-sx * 0.25, 1.7, 0.105); h.add(win);
      return h;
    });
    SHIP.door = { g: door, halves, open: 1, z: 0 };
    SHIP.setDoor = (k) => { SHIP.door.open = k; halves[0].position.x = -0.68 - k * 1.3; halves[1].position.x = 0.68 + k * 1.3; };
    SHIP.setDoor(1);
    const dl = glow(0xffa020, 0.8); dl.position.set(1.6, 2.6, 0.32); door.add(dl); SHIP.doorLight = dl;
    SHIP.corridor = r;
  }
  // MESS HALL (x=80)
  {
    const r = room(g, SH.mess, 0, 10, 3.2, 9, { lights: 2, li: 9, lc: 0xfff0dc });
    r.add(M(BOX, mat(0xcfd3d8, { r: 0.3, m: 0.3 }), 0, 0.85, 0, 5, 0.1, 1.6));
    r.add(M(BOX, mat(0x555a64, { m: 0.6 }), 0, 0.42, 0, 0.3, 0.84, 0.3));
    for (const z of [-1.3, 1.3]) r.add(M(BOX, mat(0x40464e, { m: 0.4 }), 0, 0.45, z, 5, 0.1, 0.5));
    for (let i = 0; i < 6; i++) { const t = M(BOX, mat(0xb0b4bc, { m: 0.8, r: 0.3 }), -2 + i * 0.8, 0.92, i % 2 ? 0.45 : -0.45, 0.5, 0.03, 0.36); r.add(t); const f = M(new THREE.SphereGeometry(0.09, 10, 8), mat([0xd8a040, 0x8a3a1a, 0x6aa040][i % 3]), -2 + i * 0.8, 0.97, i % 2 ? 0.45 : -0.45); r.add(f); }
    r.add(M(BOX, mat(0x8a9098, { m: 0.6, r: 0.4 }), -4.2, 0.5, -3.6, 1.4, 1, 1.6)); // counter
    r.add(M(BOX, mat(0x8a9098, { m: 0.6, r: 0.4 }), -2.2, 0.5, -3.9, 3, 1, 1));
    r.add(M(BOX, mat(0xdadde2, { r: 0.3, m: 0.5 }), 4.3, 1, -3.9, 1.2, 2, 0.9)); // fridge
    const snack = M(BOX, mat(0xff4a2a), 4.3, 2.15, -3.9, 0.5, 0.3, 0.3); r.add(snack);
    vent(r, 2, 3.18, 1.5, 0, 1.2, 0.8).rotation.x = -Math.PI / 2;
    vent(r, -4.9, 2.3, 1.5, Math.PI / 2, 0.9, 0.6);
    SHIP.mess = r;
  }
  // OBSERVATION (x=120): window faces +z
  {
    const r = room(g, SH.obs, 0, 9, 3.4, 7, { window: "s", sill: 0.5, wtop: 3.1, wmargin: 0.5, lights: 1, li: 3, lc: 0x8aa8ff });
    r.add(M(BOX, mat(0x30343c), 0, 0.25, 2.2, 6, 0.5, 0.9));
    r.add(M(BOX, mat(0x22252b), 0, 0.52, 2.2, 6, 0.06, 0.9));
    for (let i = 0; i < 3; i++) { const pl = M(CYL, mat(0x5a4030), -3.6 + i * 0.2, 0.3, -2.8, 0.25, 0.6, 0.25); r.add(pl); r.add(M(new THREE.SphereGeometry(0.4, 10, 8), mat(0x3a8a3a), -3.6 + i * 0.2, 0.9, -2.8)); }
    SHIP.obs = r;
  }
  // CARGO BAY (x=160)
  {
    const r = room(g, SH.cargo, 0, 16, 6, 14, { lights: 3, li: 14, wall: "#6a6e76" });
    for (let i = 0; i < 14; i++) {
      const sx = rand(0.8, 1.6), sy = rand(0.8, 1.4);
      const x = (i % 2 ? -1 : 1) * rand(3.5, 7), z = rand(-6, 6);
      const c = M(BOX, mat([0x5a6a3a, 0x8a5a2a, 0x3a4a6a, 0x6a6a6a][i % 4], { r: 0.8 }), x, sy / 2, z, sx, sy, sx); c.rotation.y = rand(-0.3, 0.3); r.add(c);
      if (Math.random() < 0.4) { const c2 = M(BOX, mat(0x7a6a4a, { r: 0.8 }), x, sy + 0.4, z, 0.8, 0.8, 0.8); r.add(c2); }
    }
    r.add(M(BOX, mat(0x2a2e36, { m: 0.6 }), 0, 0.15, 0, 3.4, 0.3, 3)); // platform
    const ring = M(new THREE.TorusGeometry(1.6, 0.05, 6, 40), mat(0xffc400, { e: 0xaa7700, ei: 1 }), 0, 0.31, 0); ring.rotation.x = -Math.PI / 2; r.add(ring);
    const bay = M(BOX, mat(0x4a4e56, { m: 0.6 }), 0, 3, -6.95, 8, 5.4, 0.1); r.add(bay);
    for (let i = 0; i < 5; i++) r.add(M(BOX, mat(0xffc400), -3.2 + i * 1.6, 0.6, -6.85, 0.6, 0.12, 0.05));
    for (const x of [-7.4, 7.4]) for (const z of [-5, 0, 5]) vent(r, x, 4.6, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, 1, 0.6);
    SHIP.cargo = r;
  }
  // ENGINE ROOM (x=200)
  {
    const r = room(g, SH.engine, 0, 12, 5, 12, { lights: 2, li: 6, lc: 0x9ab8ff, wall: "#5a5e66" });
    const core = M(CYL, new THREE.MeshStandardMaterial({ color: 0x3ab0ff, emissive: 0x1a90ff, emissiveIntensity: 2.4, roughness: 0.2, transparent: true, opacity: 0.85 }), 0, 2.5, -2.5, 0.9, 5, 0.9); r.add(core);
    for (const y of [0.4, 4.6]) r.add(M(CYL, mat(0x3a3e46, { m: 0.8 }), 0, y, -2.5, 1.4, 0.8, 1.4));
    for (let i = 0; i < 4; i++) { const cage = M(BOX, mat(0x6a707a, { m: 0.8 }), Math.cos(i * 1.57) * 1.2, 2.5, -2.5 + Math.sin(i * 1.57) * 1.2, 0.08, 4, 0.08); r.add(cage); }
    const cl = new THREE.PointLight(0x3ab0ff, 20, 14, 1.5); cl.position.set(0, 2.5, -2.5); r.add(cl); SHIP.coreLight = cl;
    for (let i = 0; i < 6; i++) { const p = M(CYL, mat(0x8a6a3a, { m: 0.8, r: 0.3 }), -5.6, 0.5 + i * 0.7, 0, 0.12, 12, 0.12); p.rotation.x = Math.PI / 2; r.add(p); }
    console_(r, 3.5, 3, Math.PI, 2.4);
    vent(r, 5.9, 3.5, -2, -Math.PI / 2, 1.2, 0.8); vent(r, -5.9, 3.5, 3, Math.PI / 2, 1.2, 0.8); vent(r, 0, 4.98, 3, 0, 1.2, 0.8).rotation.x = -Math.PI / 2;
    vent(r, 2.4, 3, 5.88, Math.PI, 1.1, 0.7); vent(r, -2, 3.3, 5.88, Math.PI, 1.1, 0.7);
    onUpdate(() => { if (s.g.visible) core.material.emissiveIntensity = 2 + Math.sin(clock.t * 3) * 0.6; });
    SHIP.engine = r;
  }
  // ARMORY (x=240)
  {
    const r = room(g, SH.armory, 0, 8, 3, 10, { lights: 2, li: 7 });
    SHIP.shelves = [];
    for (const x of [-3.2, 3.2]) for (const z of [-3, 0, 3]) {
      const sh = new THREE.Group(); sh.position.set(x, 0, z); r.add(sh);
      for (const y of [0.4, 1.1, 1.8, 2.5]) sh.add(M(BOX, mat(0x4a4e56, { m: 0.7 }), 0, y, 0, 1.2, 0.06, 2.2));
      for (const zz of [-1.05, 1.05]) sh.add(M(BOX, mat(0x3a3e46, { m: 0.7 }), 0, 1.4, zz, 1.2, 2.8, 0.06));
      for (let i = 0; i < 4; i++) sh.add(M(BOX, mat([0x5a6a3a, 0x3a3a3a, 0x8a5a2a][i % 3]), rand(-0.3, 0.3), 0.6 + i * 0.7, rand(-0.6, 0.6), 0.4, 0.3, 0.5));
      SHIP.shelves.push(sh);
    }
    const rack = M(BOX, mat(0x2a2e36, { m: 0.6 }), 0, 1.4, -4.85, 4, 2.4, 0.2); r.add(rack);
    for (let i = 0; i < 5; i++) { const gun = M(BOX, mat(0x1d1f24, { m: 0.7 }), -1.6 + i * 0.8, 1.4, -4.7, 0.12, 1.4, 0.1); r.add(gun); }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshBasicMaterial({ map: textTex("ARMORY", { w: 512, h: 100, bg: "#8a1a1a", color: "#fff", size: 70 }) }));
    sign.position.set(0, 2.75, -4.74); r.add(sign);
    SHIP.armory = r;
  }
  // RUN TUNNEL (x=320): a long corridor for the chase, z 0 .. -200
  {
    const r = room(g, SH.run, -100, 3.6, 3, 200, { lights: 8, li: 12 });
    for (let z = -1.5; z > -200; z -= 3) { const rib = M(new THREE.TorusGeometry(2.05, 0.14, 6, 4, Math.PI), mat(0x4a4f58, { m: 0.7, r: 0.4 }), 0, 0.9, z + 100); rib.scale.set(0.95, 1.05, 1); r.add(rib); }
    for (let z = -6; z > -200; z -= 9) { vent(r, 1.75, 2.3, z + 100, -Math.PI / 2); vent(r, -1.75, 2.3, z + 104, Math.PI / 2); }
    for (let z = -4; z > -200; z -= 20) { const p = M(CYL, mat(0x8a5a2a, { m: 0.8, r: 0.3 }), -1.6, 2.75, z + 100, 0.08, 18, 0.08); p.rotation.x = Math.PI / 2; r.add(p); }
    SHIP.run = r;
  }
  // POD BAY (x=280)
  {
    const r = room(g, SH.pods, 0, 10, 3.6, 8, { lights: 2, li: 7 });
    SHIP.podDoors = [];
    for (let i = 0; i < 3; i++) {
      const x = -3 + i * 3;
      const ring = M(new THREE.TorusGeometry(1, 0.15, 10, 30), mat(0xd0d0d4, { m: 0.6, r: 0.4 }), x, 1.4, -3.9); r.add(ring);
      const hatch = M(new THREE.CircleGeometry(0.95, 30), mat(0x3a3e46, { m: 0.7 }), x, 1.4, -3.88); r.add(hatch);
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.3), new THREE.MeshBasicMaterial({ map: textTex("POD " + (i + 1), { w: 256, h: 64, bg: "#1a1d22", color: "#ffc400", size: 40 }) }));
      lbl.position.set(x, 2.7, -3.88); r.add(lbl);
      SHIP.podDoors.push(hatch);
    }
    SHIP.pods = r;
  }
}

// ============ CLASSROOM (2000) ============
export const C = {};
{
  const s = newSet("class", { bg: 0xcfe0f0, env: 0.8, exposure: 1.0 });
  const g = s.g;
  const r = new THREE.Group(); g.add(r);
  const W = 12, D = 10, H = 3.4;
  const floor = M(BOX, new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? "#c8c2b0" : "#a8b0a0"; x.fillRect(i * 32, j * 32, 32, 32); } }, [6, 5]), roughness: 0.6 }), 0, -0.05, 0, W, 0.1, D); r.add(floor);
  const wallM = mat(0xe8dcc0, { r: 0.9 });
  r.add(M(BOX, wallM, 0, H / 2, -D / 2, W, H, 0.2)); r.add(M(BOX, wallM, -W / 2, H / 2, 0, 0.2, H, D)); r.add(M(BOX, wallM, 0, H / 2, D / 2, W, H, 0.2));
  // windows wall (east)
  r.add(M(BOX, wallM, W / 2, 0.45, 0, 0.2, 0.9, D)); r.add(M(BOX, wallM, W / 2, H - 0.3, 0, 0.2, 0.6, D));
  for (let i = 0; i < 5; i++) r.add(M(BOX, mat(0xffffff), W / 2, 1.9, -D / 2 + i * (D / 4), 0.22, 2, 0.15));
  r.add(M(BOX, mat(0xf0f0f0, { r: 0.9 }), 0, H, 0, W, 0.1, D));
  const sun = new THREE.DirectionalLight(0xfff0d0, 3.5); sun.position.set(20, 12, 4); sun.target.position.set(0, 0, 0); g.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sun.shadow.camera.updateProjectionMatrix();
  g.add(new THREE.HemisphereLight(0xfff8f0, 0x8a8070, 1.4));
  const fill = new THREE.PointLight(0xfff0e0, 6, 14); fill.position.set(-2, 3, 2); g.add(fill);
  // chalkboard on north wall
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 2), new THREE.MeshStandardMaterial({ map: canvasTex(1024, 340, (x, w, h) => {
    x.fillStyle = "#24382a"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(255,255,255,${rand(0, 0.04)})`; x.fillRect(rand(0, w), rand(0, h), rand(4, 40), rand(1, 3)); }
    x.fillStyle = "#f4f4ec"; x.font = "56px 'Special Elite', monospace"; x.textAlign = "center";
    x.fillText("What do you want to be", w / 2, 110); x.fillText("when you grow up?", w / 2, 180);
    x.font = "30px 'Special Elite', monospace"; x.textAlign = "left"; x.fillText("Sept. 12, 2000", 30, 300);
    x.fillText("- doctor  - firefighter  - NBA", w / 2 - 60, 270);
  }), roughness: 0.9 }));
  board.position.set(0, 1.9, -D / 2 + 0.11); r.add(board);
  r.add(M(BOX, mat(0x8a6a3a), 0, 0.88, -D / 2 + 0.2, 6.2, 0.06, 0.15));
  // teacher desk
  r.add(M(BOX, new THREE.MeshStandardMaterial({ map: woodTex }), -3.5, 0.75, -3, 2, 0.1, 1));
  r.add(M(BOX, mat(0x6a4a2a), -3.5, 0.38, -3, 1.9, 0.74, 0.9));
  r.add(M(new THREE.SphereGeometry(0.12, 12, 10), mat(0xc02020), -3.9, 0.9, -3.1));
  // student desks (5 x 3)
  C.desks = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
    const x = -4 + col * 2, z = -0.6 + row * 1.9;
    const d = new THREE.Group(); d.position.set(x, 0, z); r.add(d);
    d.add(M(BOX, new THREE.MeshStandardMaterial({ map: woodTex }), 0, 0.55, 0, 0.9, 0.05, 0.6));
    for (const [a, b] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) d.add(M(CYL, mat(0x5a5e66, { m: 0.8 }), a, 0.27, b, 0.02, 0.55, 0.02));
    d.add(M(BOX, mat(0x3a5a8a), 0, 0.3, 0.55, 0.45, 0.05, 0.4)); // chair seat
    d.add(M(BOX, mat(0x3a5a8a), 0, 0.55, 0.75, 0.45, 0.45, 0.04));
    C.desks.push({ x, z: z + 0.55 });
  }
  // posters
  const poster = (txt, col, x, y, z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.3), new THREE.MeshStandardMaterial({ map: textTex(txt, { w: 200, h: 260, bg: col, color: "#fff", size: 30 }) })); p.position.set(x, y, z); p.rotation.y = ry; r.add(p); };
  poster(["READ!", "★"], "#c0402a", -W / 2 + 0.11, 2, -2, Math.PI / 2);
  poster(["THE", "PLANETS"], "#1a2a6a", -W / 2 + 0.11, 2, 1.5, Math.PI / 2);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshStandardMaterial({ map: textTex("10:15", { w: 128, h: 128, bg: "#fff", color: "#111", size: 34 }) }));
  clockFace.position.set(3.8, 2.9, -D / 2 + 0.11); r.add(clockFace);
  // trash can
  r.add(M(new THREE.CylinderGeometry(0.22, 0.18, 0.55, 16), mat(0x5a6a7a, { m: 0.4 }), -5.4, 0.28, -4.4));
  C.board = board;
}

// ============ ROOFTOP (night, 2003) ============
export const RF = {};
{
  const s = newSet("roof", { bg: 0x0a1028, fog: [0x101838, 0.012], env: 0.3, exposure: 1.25 });
  const g = s.g;
  g.add(stars(2500, 900, 1.6));
  g.add(new THREE.HemisphereLight(0x4a5aa0, 0x101018, 0.9));
  const moon = new THREE.DirectionalLight(0x9ab0ff, 1.2); moon.position.set(-20, 30, -10); g.add(moon);
  const roof = M(BOX, mat(0x4a4a50, { r: 0.95 }), 0, -0.1, 0, 14, 0.2, 12); g.add(roof);
  for (const [x, z, w, d] of [[0, -6, 14, 0.3], [0, 6, 14, 0.3], [-7, 0, 0.3, 12], [7, 0, 0.3, 12]]) g.add(M(BOX, mat(0x6a6460, { r: 0.9 }), x, 0.4, z, w, 0.8, d));
  g.add(M(CYL, mat(0x6a5a4a, { r: 0.9 }), -4.5, 2.2, -3.5, 1.2, 2, 1.2)); // water tank
  for (const [x, z] of [[-5.3, -4.3], [-3.7, -4.3], [-5.3, -2.7], [-3.7, -2.7]]) g.add(M(CYL, mat(0x4a4038), x, 0.6, z, 0.08, 1.2, 0.08));
  g.add(M(BOX, mat(0x8a8a90, { m: 0.5 }), 4.5, 0.6, -4, 1.6, 1.2, 1.2)); // ac unit
  // city
  const winTex = canvasTex(64, 128, (x, w, h) => { x.fillStyle = "#14161c"; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) if (Math.random() < 0.45) { x.fillStyle = Math.random() < 0.7 ? "#ffd88a" : "#a8c8ff"; x.fillRect(4 + i * 15, 4 + j * 12, 8, 7); } }, [1, 1]);
  for (let i = 0; i < 70; i++) {
    const a = rand(0, Math.PI * 2), d = rand(30, 110), h = rand(6, 40), w = rand(5, 12);
    const t = winTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.round(w / 4), Math.round(h / 8));
    const b = M(BOX, new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.9 }), Math.cos(a) * d, h / 2 - 12, Math.sin(a) * d, w, h, w);
    g.add(b);
  }
  const jdot = glow(0xffe0b0, 3.2); jdot.position.set(60, 55, -140); g.add(jdot); RF.jupiterDot = jdot;
  const moonS = glow(0xe8eeff, 30, 0.9); moonS.position.set(-120, 90, -200); g.add(moonS);
  // telescope (cardboard + tape)
  const tel = new THREE.Group(); tel.position.set(2.2, 0, 0.5); g.add(tel); RF.telescope = tel;
  for (let i = 0; i < 3; i++) { const l = M(CYL, mat(0x8a6a4a), Math.cos(i * 2.1) * 0.25, 0.5, Math.sin(i * 2.1) * 0.25, 0.025, 1.05, 0.025); l.rotation.z = Math.cos(i * 2.1) * 0.25; l.rotation.x = -Math.sin(i * 2.1) * 0.25; tel.add(l); }
  const tube = M(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 16), mat(0xb0885a, { r: 0.95 }), 0, 1.15, 0); tube.rotation.z = 0.9; tube.rotation.y = -0.6; tel.add(tube);
  const tape = M(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 16), mat(0xc0c0b8), 0, 1.15, 0); tape.rotation.copy(tube.rotation); tel.add(tape);
  const lamp = new THREE.PointLight(0xffc880, 6, 10); lamp.position.set(-2, 2.6, 3); g.add(lamp);
  const lampBulb = glow(0xffc880, 0.8); lampBulb.position.copy(lamp.position); g.add(lampBulb);
  g.add(M(BOX, mat(0x5a5a5e), -2, 1.3, 3.6, 0.1, 2.6, 0.1));
}

// ============ BEDROOM (montage) ============
export const BR = {};
{
  const s = newSet("bedroom", { bg: 0x101018, env: 0.4, exposure: 1.15 });
  const g = s.g;
  const r = new THREE.Group(); g.add(r);
  r.add(M(BOX, new THREE.MeshStandardMaterial({ map: woodTex }), 0, -0.05, 0, 7, 0.1, 6));
  const wallM = mat(0x5a6a8a, { r: 0.9 });
  r.add(M(BOX, wallM, 0, 1.5, -3, 7, 3, 0.2)); r.add(M(BOX, wallM, -3.5, 1.5, 0, 0.2, 3, 6)); r.add(M(BOX, wallM, 3.5, 1.5, 0, 0.2, 3, 6));
  // desk + lamp + books
  r.add(M(BOX, new THREE.MeshStandardMaterial({ map: woodTex }), 0, 0.75, -2.4, 2.4, 0.08, 1));
  for (const x of [-1.1, 1.1]) r.add(M(BOX, mat(0x6a4a2a), x, 0.37, -2.4, 0.08, 0.74, 0.9));
  const lamp = new THREE.PointLight(0xffc070, 14, 7, 1.6); lamp.position.set(0.8, 1.45, -2.5); lamp.castShadow = true; g.add(lamp); BR.lamp = lamp;
  r.add(M(new THREE.ConeGeometry(0.18, 0.22, 16, 1, true), mat(0x2a4a2a), 0.8, 1.5, -2.5));
  r.add(M(CYL, mat(0x222222), 0.8, 1.1, -2.6, 0.02, 0.7, 0.02));
  const lb = glow(0xffc070, 0.6); lb.position.set(0.8, 1.42, -2.5); r.add(lb);
  BR.books = [];
  for (let i = 0; i < 9; i++) { const b = M(BOX, mat([0x8a1a1a, 0x1a3a8a, 0x2a6a2a, 0xc0a030, 0x5a2a6a][i % 5]), -0.7 + rand(-0.05, 0.05), 0.82 + i * 0.07, -2.4 + rand(-0.05, 0.05), 0.6, 0.06, 0.45); b.rotation.y = rand(-0.2, 0.2); r.add(b); BR.books.push(b); }
  const pst = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshStandardMaterial({ map: jupiterTex() }));
  pst.position.set(-1.4, 1.9, -2.88); r.add(pst);
  const pt = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: textTex("JUPITER", { w: 256, h: 64, bg: "#111", color: "#ffd88a", size: 42 }) }));
  pt.position.set(-1.4, 0.95, -2.87); r.add(pt);
  r.add(M(BOX, mat(0x3a4a8a), 2.4, 0.3, 0.5, 1.6, 0.4, 3)); r.add(M(BOX, mat(0xf0f0f0), 2.4, 0.55, -0.7, 1.4, 0.12, 0.5));
  g.add(new THREE.HemisphereLight(0x5a6a9a, 0x201810, 0.45));
  // letters (3 rejections + 1 acceptance), lying on the desk
  BR.letters = [];
  const letter = (lines, accept) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.55), new THREE.MeshStandardMaterial({ map: canvasTex(420, 550, (x, w, h) => {
      x.fillStyle = "#f6f2e6"; x.fillRect(0, 0, w, h);
      x.fillStyle = "#1a2a5a"; x.font = "bold 28px Oswald, sans-serif"; x.textAlign = "center"; x.fillText("SPACE ACADEMY", w / 2, 50);
      x.fillStyle = "#222"; x.font = "20px 'Special Elite', monospace"; x.textAlign = "left";
      lines.forEach((l, i) => x.fillText(l, 30, 120 + i * 32));
      if (accept) { x.strokeStyle = "#1a8a3a"; x.lineWidth = 6; x.strokeRect(w / 2 - 110, h - 140, 220, 70); x.fillStyle = "#1a8a3a"; x.font = "bold 34px Oswald"; x.textAlign = "center"; x.fillText("ACCEPTED", w / 2, h - 94); }
      else { x.strokeStyle = "#a01a1a"; x.lineWidth = 6; x.strokeRect(w / 2 - 110, h - 140, 220, 70); x.fillStyle = "#a01a1a"; x.font = "bold 34px Oswald"; x.textAlign = "center"; x.fillText("DENIED", w / 2, h - 94); }
    }), roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.visible = false; r.add(m); BR.letters.push(m); return m;
  };
  letter(["Dear Mateo,", "", "We regret to inform", "you that you have not", "been selected..."], false);
  letter(["Dear Mateo,", "", "Thank you for applying", "again. Unfortunately..."], false);
  letter(["Dear Mateo,", "", "After careful review,", "we cannot offer..."], false);
  letter(["Dear Mateo,", "", "CONGRATULATIONS!", "You have been selected", "for the Jupiter", "Expedition, 2011."], true);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({ color: 0x0a1030 }));
  win.position.set(3.38, 1.8, -1); win.rotation.y = -Math.PI / 2; r.add(win);
  const rain = []; BR.rain = rain;
}

// ============ ENDING ROOM ============
export const ER = { monos: [] };
{
  const s = newSet("endroom", { bg: 0x03040a, fog: [0x05060e, 0.03], env: 0.4, exposure: 1.15 });
  const g = s.g;
  const floor = M(new THREE.CircleGeometry(26, 64), new THREE.MeshStandardMaterial({ color: 0x0c0e14, roughness: 0.18, metalness: 0.8 })); floor.rotation.x = -Math.PI / 2; g.add(floor);
  const ringM = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff9020, emissiveIntensity: 1.6 });
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(11, 0.04, 6, 120), ringM); r1.rotation.x = -Math.PI / 2; r1.position.y = 0.02; g.add(r1);
  g.add(stars(2000, 300, 1.5));
  g.add(new THREE.HemisphereLight(0x3a4a7a, 0x05050a, 0.6));
  const jup = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 48), new THREE.MeshStandardMaterial({ map: jupiterTex(), roughness: 0.95, fog: false }));
  jup.position.set(0, 26, -120); g.add(jup); ER.jupiter = jup;
  const jl = new THREE.DirectionalLight(0xffe0c0, 1.2); jl.position.set(30, 40, 40); g.add(jl);
  const jg = glow(0xffd8a8, 120, 0.25); jg.position.copy(jup.position); jg.material.fog = false; g.add(jg);
  // the door to a new run (north) + the exit to the menu (south)
  const door = new THREE.Group(); door.position.set(0, 0, -14); g.add(door); ER.door = door;
  door.add(M(BOX, mat(0x1a1d24, { m: 0.7 }), -2.2, 2.2, 0, 0.5, 4.4, 0.6)); door.add(M(BOX, mat(0x1a1d24, { m: 0.7 }), 2.2, 2.2, 0, 0.5, 4.4, 0.6)); door.add(M(BOX, mat(0x1a1d24, { m: 0.7 }), 0, 4.6, 0, 4.9, 0.5, 0.6));
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 4.2), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); portal.position.set(0, 2.2, 0); door.add(portal); ER.portal = portal;
  const dsign = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.6), new THREE.MeshBasicMaterial({ map: textTex("NEW RUN", { w: 512, h: 80, color: "#ffd88a", size: 60 }), transparent: true })); dsign.position.set(0, 5.3, 0.31); door.add(dsign);
  const dl = new THREE.PointLight(0xffa040, 18, 12); dl.position.set(0, 2, 1); door.add(dl);
  const exit = new THREE.Group(); exit.position.set(0, 0, 14); exit.rotation.y = Math.PI; g.add(exit); ER.exit = exit;
  exit.add(M(BOX, mat(0x1a1d24, { m: 0.7 }), 0, 1.3, 0, 2.4, 2.6, 0.3));
  const esign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial({ map: textTex("MENU", { w: 256, h: 64, color: "#9ab8ff", size: 44 }), transparent: true })); esign.position.set(0, 2.9, 0.2); exit.add(esign);
  const ep = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.2), new THREE.MeshBasicMaterial({ color: 0x5a8aff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); ep.position.set(0, 1.2, 0.16); exit.add(ep);
  const title = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6), new THREE.MeshBasicMaterial({ map: textTex("THE ENDINGS", { w: 1024, h: 120, color: "#ffffff", size: 90 }), transparent: true }));
  title.position.set(0, 7.2, -14.4); g.add(title);
  ER.monoAt = (i, n) => { const a = Math.PI * (0.18 + (i / (n - 1)) * 0.64); return { x: -Math.cos(a) * 9, z: -Math.sin(a) * 9 + 2.5, ry: Math.atan2(Math.cos(a), Math.sin(a)) }; };
  onUpdate(() => { if (s.g.visible) { portal.material.opacity = 0.45 + Math.sin(clock.t * 2) * 0.12; jup.rotation.y += 0.0008; for (const m of ER.monos) if (m.userData.halo) m.userData.halo.material.opacity = 0.5 + Math.sin(clock.t * 2 + m.position.x) * 0.2; } });
  ER.group = g;
}
export function endingMonolith(i, n, ending, found) {
  const at = ER.monoAt(i, n);
  const g = new THREE.Group(); g.position.set(at.x, 0, at.z); g.rotation.y = at.ry; ER.group.add(g);
  g.add(M(BOX, mat(0x14161c, { m: 0.7, r: 0.3 }), 0, 1.9, 0, 1.7, 3.8, 0.4));
  g.add(M(BOX, mat(0x0c0d10, { m: 0.8 }), 0, 0.1, 0, 2.2, 0.2, 0.9));
  const c = document.createElement("canvas"); c.width = 300; c.height = 600;
  const x = c.getContext("2d");
  const grd = x.createLinearGradient(0, 0, 0, 600);
  grd.addColorStop(0, found ? ending.color : "#14161c"); grd.addColorStop(1, "#05060a");
  x.fillStyle = grd; x.fillRect(0, 0, 300, 600);
  x.textAlign = "center"; x.fillStyle = found ? "#fff" : "#4a4e5a";
  x.font = "bold 26px Oswald, sans-serif"; x.fillText("ENDING " + (i + 1), 150, 60);
  x.font = "bold 40px Oswald, sans-serif";
  const words = (found ? ending.title : "? ? ?").split(" ");
  let line = "", y = 230; const lines = [];
  for (const w of words) { if (x.measureText(line + w).width > 260 && line) { lines.push(line); line = ""; } line += w + " "; }
  lines.push(line);
  lines.forEach((l, j) => x.fillText(l.trim(), 150, y + j * 46));
  x.font = "20px Inter, sans-serif"; x.fillStyle = found ? "#e0e0e8" : "#3a3e48";
  x.fillText(found ? ending.tag : "Not found yet", 150, 520);
  if (found) { x.font = "56px serif"; x.fillText(ending.icon, 150, 150); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  scr.position.set(0, 2, 0.21); g.add(scr);
  if (found) {
    const halo = glow(new THREE.Color(ending.color), 5, 0.6); halo.position.set(0, 2, -0.4); g.add(halo); g.userData.halo = halo;
    const sl = new THREE.PointLight(new THREE.Color(ending.color), 6, 6); sl.position.set(0, 3, 1.2); g.add(sl);
  }
  g.userData.ending = ending; g.userData.found = found; g.userData.index = i;
  ER.monos.push(g);
  return g;
}
export function clearMonoliths() { for (const m of ER.monos) m.removeFromParent(); ER.monos.length = 0; }
