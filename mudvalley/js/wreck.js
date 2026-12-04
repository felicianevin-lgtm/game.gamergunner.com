// MUD VALLEY RP: 💥 crash damage. Every crash does a little more damage (s.dmg goes 0 -> 100):
//   - scratches (bare metal lines) and dents show up where you hit, the paint goes dull
//   - 55+: white smoke from the engine, 72+: black smoke
//   - 82+: FIRE! It keeps burning hotter... at 100 the ride EXPLODES. Get out and run!
//   - if you're inside when it blows up (or standing right next to it) you die and wake up at the hospital
// A burnt wreck gets towed away after a bit (main.js): your own rides come back fixed at Mud & Chrome (for a fee).
// Friends see it too: the damage stage rides along in your car message (mp.js), so they see smoke, fire + the boom.
import * as THREE from "/create/vendor/three.module.js";
import { SFX } from "./sfx.js";
import { glassMat } from "./vehicles.js";

export const DMG = { scratch: 22, smoke: 55, black: 72, fire: 82, burn: 4.2, blast: 7.5, shove: 16, wreckT: 26 };
let FX = null, SCENE = null;
export function initWreck(scene, fx) { SCENE = scene; FX = fx; }
// how many damage points a crash is worth (hit = how fast you slammed into it, m/s)
export const crashPts = (hit) => (hit < 7 ? 0 : (hit - 6) * 2.1);
// 0 = fine, 1 = scratched, 2 = smoking, 3 = on fire, 4 = blown up (a burnt wreck)
export const stageOf = (dmg, wreck) => (wreck ? 4 : dmg >= DMG.fire ? 3 : dmg >= DMG.smoke ? 2 : dmg >= DMG.scratch ? 1 : 0);
export const STAGE_DMG = [0, 30, 62, 88, 100];

// ---------------------------------------------------------------- scratches + dents on a model
// bare shiny metal, gray primer, a black scuff, rusty-brown scraped paint
const SCRATCH = [new THREE.MeshLambertMaterial({ color: 0xe4e8ee }), new THREE.MeshLambertMaterial({ color: 0x8e9298 }), new THREE.MeshLambertMaterial({ color: 0x1e1c1a }), new THREE.MeshLambertMaterial({ color: 0x6a5446 })];
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), tmp = new THREE.Vector3();
// the body panels of a model (what scratches + dents go on), in the body's own space
function panels(C) {
  if (C._panels) return C._panels;
  const list = []; C.body.traverse((m) => { if (m.isMesh && (m.material === C.paint || m.material === C.paint2) && m.parent === C.body) list.push(m); });
  if (!list.length) C.body.children.forEach((m) => { if (m.isMesh) list.push(m); });
  const bb = new THREE.Box3(); for (const m of list) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox); }
  return (C._panels = { list, bb });
}
// add scratches / dents until there are enough for this much damage (0..100)
export function dress(C, dmg) {
  if (!C || !C.body) return;
  const want = Math.min(30, Math.floor(dmg / 3.4));
  C.scarN = C.scarN || 0;
  if (want <= C.scarN) return;
  const P = panels(C); if (!P.list.length) return;
  if (!C.scars) { C.scars = new THREE.Group(); C.body.add(C.scars); }
  C.body.updateWorldMatrix(true, true);
  const bb = P.bb, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  let tries = 0;
  while (C.scarN < want && tries++ < want * 6) {
    // shoot a ray at the body from a random side (left / right / front / back / a corner)
    const side = Math.random(), y = bb.min.y + (bb.max.y - bb.min.y) * (0.2 + Math.random() * 0.6);
    if (side < 0.6) { const s = Math.random() < 0.5 ? -1 : 1; o.set(cx + s * (bb.max.x - bb.min.x + 2), y, bb.min.z + (bb.max.z - bb.min.z) * (0.08 + Math.random() * 0.84)); d.set(-s, 0, 0); }
    else { const s = Math.random() < 0.5 ? -1 : 1; o.set(bb.min.x + (bb.max.x - bb.min.x) * (0.15 + Math.random() * 0.7), y, cz + s * (bb.max.z - bb.min.z + 2)); d.set(0, 0, -s); }
    o.applyMatrix4(C.body.matrixWorld); d.transformDirection(C.body.matrixWorld);
    ray.set(o, d); ray.far = 50;
    const hit = ray.intersectObjects(P.list, false)[0]; if (!hit || !hit.face) continue;
    const p = C.body.worldToLocal(hit.point.clone()); n.copy(hit.face.normal).normalize();
    C.scarN++;
    if (C.scarN % 3 === 0) dent(hit.object, p, n, 0.3 + Math.random() * 0.25, 0.05 + Math.random() * 0.07);
    // a scraped patch (paint rubbed off down to gray primer / bare metal) with 2-4 deep scratch lines across it
    q.setFromUnitVectors(Z, n);
    const ang = (Math.random() - 0.5) * 0.6, big = Math.max(0.6, Math.min(1.6, (C.len || 4) / 4.5));
    if (Math.random() < 0.6) { const m = new THREE.Mesh(BOX, SCRATCH[Math.random() < 0.5 ? 1 : 3]); m.scale.set((0.3 + Math.random() * 0.45) * big, (0.12 + Math.random() * 0.16) * big, 0.006); m.quaternion.copy(q); m.rotateZ(ang); m.position.copy(p).addScaledVector(n, 0.006); C.scars.add(m); }
    const lines = 2 + Math.floor(Math.random() * 3), mat = SCRATCH[Math.random() < 0.7 ? 0 : 2], len = (0.45 + Math.random() * 0.7) * big;
    for (let i = 0; i < lines; i++) {
      const m = new THREE.Mesh(BOX, mat); m.scale.set(len * (0.6 + Math.random() * 0.5), (0.022 + Math.random() * 0.03) * big, 0.008);
      m.quaternion.copy(q); m.rotateZ(ang + (Math.random() - 0.5) * 0.15);
      m.position.copy(p).addScaledVector(n, 0.011); tmp.set((Math.random() - 0.5) * 0.15, (i - (lines - 1) / 2) * 0.06 * big, 0).applyQuaternion(m.quaternion); m.position.add(tmp);
      C.scars.add(m);
    }
  }
}
// push the body in around a spot (a dent)
function dent(mesh, p, nrm, r, depth) {
  const pos = mesh.geometry.attributes.position; if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    const dx = pos.getX(i) - p.x, dy = pos.getY(i) - p.y, dz = pos.getZ(i) - p.z, dd = Math.hypot(dx, dy, dz);
    if (dd >= r) continue;
    const k = (1 - dd / r) ** 2 * depth;
    pos.setXYZ(i, pos.getX(i) - nrm.x * k, pos.getY(i) - nrm.y * k * 0.5, pos.getZ(i) - nrm.z * k);
  }
  pos.needsUpdate = true; mesh.geometry.computeBoundingSphere();
}

// ---------------------------------------------------------------- smoke + fire on a model (works for anyone's ride)
const FLAME = [0xffb22a, 0xff6a1a, 0xffe36a].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
const CONE = new THREE.ConeGeometry(0.32, 1.1, 7).translate(0, 0.55, 0);
function fireGroup(C) {
  if (C.fire) return C.fire;
  const P = panels(C), bb = P.bb, g = new THREE.Group();
  const top = bb.max.y, front = bb.max.z, w = (bb.max.x - bb.min.x) / 2;
  g.position.set(0, top * (C.plane ? 0.85 : 0.82), front - Math.min(1.1, (front - bb.min.z) * 0.22));
  for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(CONE, FLAME[i % 3]); f.position.set((Math.random() - 0.5) * w * 1.1, 0, (Math.random() - 0.5) * 1.0); f.userData.k = 0.6 + Math.random() * 0.8; g.add(f); }
  g.visible = false; C.body.add(g); C.fire = g; return g;
}
// every frame: stage 2 = smoke, 3 = fire + black smoke, 4 = a burnt wreck (burns low, then smokes). k = how big (0..1)
const W = new THREE.Vector3();
export function burnFx(C, stage, dt, wreckT = 0) {
  if (!C || !C.body || !FX) return;
  const g = stage >= 3 ? fireGroup(C) : C.fire, on = stage === 3 || (stage === 4 && wreckT < 14);
  if (g) {
    g.visible = on;
    if (on) for (const f of g.children) { const s = f.userData.k * (stage === 4 ? 0.7 + wreckT * -0.03 : 1.1) * (0.7 + Math.random() * 0.6); f.scale.set(s * 0.9, s * (1 + Math.random() * 0.8), s * 0.9); f.rotation.y += dt * 6; }
  }
  if (stage < 2) return;
  const P = panels(C), bb = P.bb;
  W.set(0, bb.max.y * 0.9, bb.max.z - (bb.max.z - bb.min.z) * 0.2); C.body.localToWorld(W);
  const rate = stage === 2 ? 0.12 : stage === 3 ? 0.55 : wreckT < 18 ? 0.4 : 0.12;
  if (Math.random() < rate) { const blk = stage >= 3 || C.dmgBlack; FX.puff(W.x + (Math.random() - 0.5) * 0.6, W.y + (stage >= 3 ? 1.2 : 0.2), W.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.8, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 0.8, stage >= 3 ? 0.9 : 0.55, blk ? [0x1c1c1e, 0x2a2a2c, 0x333335][Math.floor(Math.random() * 3)] : 0x9a9a9a, 2.2, 2.6); }
  if (stage === 3 && Math.random() < 0.06) FX.sparks(W.x, W.y + 0.6, W.z, 2);
}
// burnt to a crisp: dark paint, no windows, nobody inside
export function charModel(C) {
  if (!C || C.burnt) return; C.burnt = true;
  C.paint.color.setHex(0x1f1c1a); C.paint.shininess = 4; C.paint2.color.setHex(0x161412); C.tireMat.color.setHex(0x0e0e0e); C.rimMat.color.setHex(0x3a3633);
  const glass = glassMat(); C.body.traverse((m) => { if (m.isMesh && m.material === glass) m.visible = false; });
  if (C.rider) C.rider.root.visible = false;
  if (C.scars) C.scars.visible = false;
  if (C.neon) C.neon.visible = false;
}

// ---------------------------------------------------------------- the BOOM
const booms = [];
const BALL = new THREE.SphereGeometry(1, 18, 12);
export function explode(x, y, z, big = 1) {
  if (!SCENE) return;
  const fire = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0xffa83a, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
  const core = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
  const smoke = new THREE.Mesh(BALL, new THREE.MeshLambertMaterial({ color: 0x2a2624, transparent: true, opacity: 0.85, depthWrite: false }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  for (const m of [fire, core, smoke, ring]) { m.position.set(x, y + 1, z); SCENE.add(m); }
  ring.position.y = y + 0.2;
  booms.push({ fire, core, smoke, ring, t: 0, big });
  if (FX) {
    FX.sparks(x, y + 1, z, 40);
    for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, s = 4 + Math.random() * 10; FX.chunk(x, y + 1.2, z, Math.cos(a) * s, 6 + Math.random() * 10, Math.sin(a) * s, 0.12 + Math.random() * 0.22, [0x1a1a1a, 0x3a3634, 0xff7a1a, 0x5a5a5e][i % 4], 1.6 + Math.random(), 1, 10); }
    for (let i = 0; i < 10; i++) FX.puff(x + (Math.random() - 0.5) * 3, y + 1 + Math.random() * 2, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4, 3 + Math.random() * 3, (Math.random() - 0.5) * 4, 1.6 + Math.random(), [0x1c1c1e, 0x2e2c2a][i % 2], 3, 3);
  }
  SFX.crash(14); SFX.bang(2); setTimeout(() => SFX.crash(7), 140); setTimeout(() => SFX.pop(), 260);
}
export function updateBooms(dt) {
  for (let i = booms.length - 1; i >= 0; i--) {
    const B = booms[i]; B.t += dt; const t = B.t, k = B.big;
    B.fire.scale.setScalar((1.5 + Math.min(1, t / 0.35) * 6) * k); B.fire.material.opacity = Math.max(0, 1 - t / 0.9);
    B.core.scale.setScalar((1 + Math.min(1, t / 0.2) * 3.5) * k); B.core.material.opacity = Math.max(0, 1 - t / 0.4);
    B.smoke.scale.setScalar((2 + t * 3.2) * k); B.smoke.position.y += dt * 2.5; B.smoke.material.opacity = Math.max(0, 0.85 - t / 3.2);
    B.ring.scale.setScalar((1 + t * 26) * k); B.ring.material.opacity = Math.max(0, 0.8 - t * 1.6);
    if (t > 3.2) { for (const m of [B.fire, B.core, B.smoke, B.ring]) { SCENE.remove(m); m.material.dispose(); } booms.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- "you died" screen
let deathEl = null;
export function deathScreen(why, secs) {
  if (!deathEl) {
    deathEl = document.createElement("div");
    deathEl.style.cssText = "position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;background:radial-gradient(ellipse at center,rgba(60,0,0,0.25),rgba(40,0,0,0.85));color:#fff;text-align:center;font-family:'Russo One',sans-serif;opacity:0;transition:opacity 0.6s";
    deathEl.innerHTML = '<div style="font-size:clamp(44px,9vw,96px);letter-spacing:3px;color:#ff4a3a;text-shadow:0 4px 0 #000,0 0 30px #000">💀 YOU DIED</div><div data-w style="font-size:clamp(16px,3vw,24px);margin-top:10px;text-shadow:0 2px 6px #000"></div><div data-t style="font-size:clamp(14px,2.4vw,18px);margin-top:18px;opacity:0.85;text-shadow:0 2px 6px #000"></div>';
    document.body.appendChild(deathEl);
  }
  deathEl.querySelector("[data-w]").textContent = why || "";
  deathEl.style.display = "flex"; requestAnimationFrame(() => { deathEl.style.opacity = "1"; });
  deathTimer(secs);
}
export function deathTimer(secs) { if (deathEl) deathEl.querySelector("[data-t]").textContent = "🏥 Waking up at the hospital in " + Math.max(1, Math.ceil(secs)) + "..."; }
export function hideDeath() { if (!deathEl) return; deathEl.style.opacity = "0"; setTimeout(() => { if (deathEl && deathEl.style.opacity === "0") deathEl.style.display = "none"; }, 650); }
