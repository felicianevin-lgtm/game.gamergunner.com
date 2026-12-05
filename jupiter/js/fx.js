// The Jupiter Incident: blood, sparks, glow, muzzle flashes, tracers, fire and smoke.
import { THREE, scene, onUpdate, rand } from "./engine.js";
import { sfx } from "./sfx.js";

export const fxRoot = new THREE.Group();
scene.add(fxRoot);
export let floorY = 0;
export function setFloor(y) { floorY = y; }

function glowTex(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, "0.45)")); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const GLOW = glowTex();
const smokeTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d");
  for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(64 + rand(-24, 24), 64 + rand(-24, 24), 0, 64, 64, 60); g.addColorStop(0, "rgba(255,255,255,0.16)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const splatTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"); x.fillStyle = "rgba(255,255,255,1)";
  x.beginPath(); x.arc(64, 64, 34, 0, 7); x.fill();
  for (let i = 0; i < 16; i++) { const a = rand(0, 7), d = rand(30, 58); x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, rand(3, 10), 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); return t;
})();

export function sprite(tex, color, size, additive = true, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}
export function glow(color, size, opacity = 1) { return sprite(GLOW, color, size, true, opacity); }

const parts = [];
const dropGeo = new THREE.SphereGeometry(1, 6, 5);
const bloodMats = [0x8a0008, 0xa0000c, 0x6a0006].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.1 }));
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd060 });
const sparkGeo = new THREE.BoxGeometry(1, 1, 1);
let decals = [];
const decalGeo = new THREE.PlaneGeometry(1, 1);
const decalMat = new THREE.MeshStandardMaterial({ color: 0x5a0006, roughness: 0.15, metalness: 0.1, alphaMap: splatTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

export function blood(pos, n = 40, dir = null, speed = 4, spread = 1) {
  if (n >= 60) sfx.bigSplat(); else if (n >= 12) sfx.splat();
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(dropGeo, bloodMats[i % 3]);
    const s = rand(0.015, 0.05); m.scale.setScalar(s);
    m.position.copy(pos);
    const v = new THREE.Vector3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.3, 1));
    if (dir) v.addScaledVector(dir, speed * 0.8).add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(spread * speed * 0.3));
    fxRoot.add(m);
    parts.push({ m, v, life: rand(1.2, 2.2), g: 9.8, kind: "blood" });
  }
}
export function pool(pos, size = 1) { decal(new THREE.Vector3(pos.x, floorY, pos.z), size, true); }
export function decal(pos, size = 0.3, slow = false, normal = null) {
  const d = new THREE.Mesh(decalGeo, decalMat);
  d.position.copy(pos);
  if (normal) { d.lookAt(pos.clone().add(normal)); d.position.addScaledVector(normal, 0.01); }
  else { d.rotation.x = -Math.PI / 2; d.rotation.z = rand(0, 6); d.position.y = floorY + 0.012 + decals.length * 0.0004; }
  d.scale.setScalar(slow ? 0.01 : size);
  fxRoot.add(d); decals.push(d);
  if (slow) parts.push({ m: d, grow: size, life: 99, t: 0, kind: "grow" });
  if (decals.length > 220) { const o = decals.shift(); o.removeFromParent(); }
  return d;
}
export function sparks(pos, n = 24, speed = 6, color = 0xffd060) {
  sfx.spark();
  const mm = color === 0xffd060 ? sparkMat : new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, mm); m.scale.set(0.02, 0.02, rand(0.05, 0.16));
    m.position.copy(pos);
    const v = new THREE.Vector3(rand(-1, 1), rand(-0.5, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1));
    fxRoot.add(m);
    parts.push({ m, v, life: rand(0.3, 0.8), g: 6, kind: "spark" });
  }
  burstGlow(pos, 0xffb040, 1.2, 0.25);
}
export function shards(pos, n = 10, size = 0.06) { // a KIE breaking apart
  sfx.shatter();
  const gm = new THREE.MeshStandardMaterial({ color: 0xd9a03a, metalness: 0.9, roughness: 0.3, emissive: 0x2a1800 });
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, gm); m.scale.set(rand(0.4, 1.4) * size, rand(0.3, 1) * size, rand(0.2, 0.6) * size);
    m.position.copy(pos);
    const v = new THREE.Vector3(rand(-1, 1), rand(0, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(2, 6));
    fxRoot.add(m);
    parts.push({ m, v, life: rand(1, 2), g: 9.8, kind: "shard", spin: new THREE.Vector3(rand(-12, 12), rand(-12, 12), rand(-12, 12)) });
  }
}
export function burstGlow(pos, color, size = 1, life = 0.3) {
  const s = glow(color, size); s.position.copy(pos); fxRoot.add(s);
  parts.push({ m: s, life, max: life, kind: "glow", size });
}
export function tracer(a, b, color = 0xffe08a) {
  sfx.shot();
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }));
  fxRoot.add(l); parts.push({ m: l, life: 0.07, max: 0.07, kind: "line" });
}
export function smoke(pos, size = 3, vel = null, life = 4, color = 0xcfcfcf, opacity = 0.7) {
  const s = sprite(smokeTex, color, size * 0.4, false, opacity);
  s.position.copy(pos); fxRoot.add(s);
  parts.push({ m: s, v: vel || new THREE.Vector3(rand(-0.5, 0.5), rand(0.5, 1.2), rand(-0.5, 0.5)), life, max: life, kind: "smoke", size, op: opacity });
}
export function fire(pos, size = 2, vel = null, life = 0.5) {
  const s = sprite(GLOW, new THREE.Color().setHSL(rand(0.03, 0.12), 1, rand(0.5, 0.7)), size, true, 0.9);
  s.position.copy(pos); fxRoot.add(s);
  parts.push({ m: s, v: vel || new THREE.Vector3(0, -8, 0), life, max: life, kind: "fire", size });
}

export function clearFx() {
  for (const p of parts) p.m.removeFromParent();
  parts.length = 0;
  for (const d of decals) d.removeFromParent();
  decals = [];
}

onUpdate((dt) => {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.kind === "grow") { p.t += dt; const k = Math.min(1, p.t / 3); p.m.scale.setScalar(Math.max(0.01, p.grow * Math.sqrt(k))); if (k >= 1) parts.splice(i, 1); continue; }
    if (p.life <= 0) { if (p.kind !== "blood") p.m.removeFromParent(); else p.m.removeFromParent(); parts.splice(i, 1); continue; }
    if (p.v) { p.v.y -= (p.g || 0) * dt; p.m.position.addScaledVector(p.v, dt); }
    if (p.kind === "blood" && p.m.position.y <= floorY + 0.01) {
      if (Math.random() < 0.55) decal(p.m.position, rand(0.06, 0.28));
      p.m.removeFromParent(); parts.splice(i, 1); continue;
    }
    if (p.kind === "shard") { p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt; if (p.m.position.y < floorY + 0.02) { p.m.position.y = floorY + 0.02; p.v.multiplyScalar(0.5); p.v.y = Math.abs(p.v.y) * 0.3; p.spin.multiplyScalar(0.6); } }
    if (p.kind === "glow") { const k = p.life / p.max; p.m.material.opacity = k; p.m.scale.setScalar(p.size * (1.4 - k * 0.4)); }
    if (p.kind === "line") p.m.material.opacity = p.life / p.max;
    if (p.kind === "smoke") { const k = 1 - p.life / p.max; p.m.scale.setScalar(p.size * (0.4 + k)); p.m.material.opacity = p.op * (1 - k); p.v.multiplyScalar(1 - dt * 0.6); }
    if (p.kind === "fire") { const k = p.life / p.max; p.m.material.opacity = k; p.m.scale.setScalar(p.size * (0.6 + (1 - k))); }
  }
});
