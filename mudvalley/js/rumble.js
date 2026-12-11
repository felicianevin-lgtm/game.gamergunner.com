// MUD VALLEY RP: after the punch.
//  - Knocked-out people stay down a while. Walk up and press E to PICK THEM UP and carry them over your shoulder.
//    E again puts them down. Near water, E THROWS them in (the cold water wakes them up and they swim off, soaking wet).
//    Near your car (not bikes / quads / planes / boats), E puts them in the TRUNK (2 fit). Drive around: thump thump.
//    Open the trunk (E at your car) to take them back out.
//  - 🤪 PSYCHO METER: goes up when you hurt people (punches, knockouts, the trunk, the pond, running people over).
//    It slowly cools down when you behave... except the very top level, ☠️ IRREDEEMABLE, which is really hard to get
//    and NEVER goes away. P (the phone) shows it.
//  - 💪 STRENGTH (0 to 100): work out at a gym. Hold E on a bench press, or punch the punching bags. Every set makes you
//    a little stronger (less and less as you get really strong), your arms get bigger, and your punches hit way harder.
//    You get tired after a few sets: rest a bit and go again. P shows it too.
// Gyms: in the Fight Plaza (Crash City) and the Muscle Yard in Mud Valley town.
import * as THREE from "/create/vendor/three.module.js";
import { S, save } from "./save.js";
import { SFX } from "./sfx.js";
import { groundAt, waterDepth, surfaceAt, nearestRoad, SURF } from "./terrain.js";
import { WATER_Y, CITY, PLACES } from "./layout.js";
import { pushOut } from "./colliders.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const PSYCHO = [
  { at: 0, icon: "😇", name: "Chill", color: "#5ad87a", say: "Nice and calm. People like you." },
  { at: 10, icon: "😐", name: "Grumpy", color: "#b8d84a", say: "Somebody woke up on the wrong side of the bed." },
  { at: 35, icon: "😠", name: "Hothead", color: "#ffd23a", say: "People are starting to notice..." },
  { at: 90, icon: "😈", name: "Troublemaker", color: "#ff9a2a", say: "The whole town is talking about you." },
  { at: 200, icon: "👹", name: "Menace", color: "#ff5a2a", say: "People RUN when they see you coming." },
  { at: 400, icon: "🤪", name: "Psycho", color: "#e0203a", say: "Nobody is safe around you." },
  { at: 750, icon: "💀", name: "Maniac", color: "#a01040", say: "Even the tough guys are scared of you." },
  { at: 1500, icon: "☠️", name: "IRREDEEMABLE", color: "#5a0014", say: "There's no going back. Ever." },
];
export function psychoLevel() { if (S.irred) return PSYCHO.length - 1; let l = 0; for (let i = 0; i < PSYCHO.length; i++) if ((S.psycho || 0) >= PSYCHO[i].at) l = i; return l; }
const STR = [[0, "Noodle Arms"], [8, "Average"], [20, "Fit"], [35, "Strong"], [55, "Buff"], [75, "Beast"], [92, "Unstoppable"]];
export const strName = (s = S.str || 0) => { let n = STR[0][1]; for (const [a, b] of STR) if (s >= a) n = b; return n; };
export const strMult = () => 1 + (S.str || 0) / 35; // (strength 100 = punches hit almost 4x harder)
const MAX_E = 6, E_REGEN = 20; // sets before you're tired, seconds to get one set back

// the 📱 card on the phone (P): psycho meter + strength
export function meCard(energy = MAX_E) {
  const L = psychoLevel(), P = PSYCHO[L], N = PSYCHO[L + 1], prog = N && !S.irred ? clamp(((S.psycho || 0) - P.at) / (N.at - P.at), 0, 1) : 1;
  const seg = PSYCHO.map((p, i) => `<span title="${p.name}" style="flex:1;height:14px;border-radius:4px;background:${i <= L ? p.color : "#ffffff1c"};${i === L ? "box-shadow:0 0 8px " + p.color : ""}"></span>`).join("");
  const s = S.str || 0;
  return `<div style="background:#0006;border-radius:14px;padding:10px 12px;margin:8px 0;text-align:left">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:13px;opacity:.8">🤪 PSYCHO METER</b><b style="font-size:18px;color:${P.color === "#5a0014" ? "#ff3a5a" : P.color}">${P.icon} ${P.name}</b></div>
    <div style="display:flex;gap:3px;margin:6px 0 3px">${seg}</div>
    <div style="height:5px;border-radius:3px;background:#ffffff1c;overflow:hidden"><div style="height:100%;width:${Math.round(prog * 100)}%;background:${P.color === "#5a0014" ? "#ff3a5a" : P.color}"></div></div>
    <div style="font-size:12px;opacity:.75;margin-top:3px">${P.say}${N && !S.irred ? " Next: " + N.icon + " " + N.name : ""}</div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:10px"><b style="font-size:13px;opacity:.8">💪 STRENGTH</b><b style="font-size:18px;color:#ffb03a">${Math.floor(s)} / 100 · ${strName(s)}</b></div>
    <div style="height:12px;border-radius:6px;background:#ffffff1c;overflow:hidden;margin-top:5px"><div style="height:100%;width:${s}%;background:linear-gradient(90deg,#ff7a1a,#ffd23a)"></div></div>
    <div style="font-size:12px;opacity:.75;margin-top:3px">Punches hit ${strMult().toFixed(1)}x harder · Energy ${"⚡".repeat(Math.floor(energy))}${"·".repeat(MAX_E - Math.floor(energy))} · Work out at a 💪 gym</div></div>`;
}

// little text sign that faces you
function label(text, bg = "#ff7a1a") {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, 504, 120, 30); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke();
  g.fillStyle = "#fff"; g.font = "900 64px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 68);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); s.scale.set(4, 1, 1); return s;
}
const M = (c) => new THREE.MeshLambertMaterial({ color: c });
const BOXG = new THREE.BoxGeometry(1, 1, 1);
function bx(g, c, w, h, d, x, y, z) { const m = new THREE.Mesh(BOXG, M(c)); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); return m; }
function cyl(g, c, r, h, x, y, z, rz = 0) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), M(c)); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m; }

export class Rumble {
  // api: { scene, fx, me() → {w, p} while you walk around outside (else null), car() → the ride you're in or null,
  //        cars() → every ride, trunkOk(v), toast(t, sub, kind, ms), shake(k), npcs, brawl() }
  constructor(api) {
    this.api = api; this.carry = null; this.bodies = []; this.lift = null; this.energy = MAX_E; this.calm = 0; this.saveT = 0;
    this.respawn = []; this.thumpT = 6; this.tips = {}; this.fleeT = 0; this.stations = [];
    S.psycho = Math.max(0, +S.psycho || 0); S.str = clamp(+S.str || 0, 0, 100); S.irred = !!S.irred;
    this.gym(640, -706, 0, "💪 FIGHT PLAZA GYM");
    const t = this.townSpot(); this.gym(t.x, t.z, t.yaw, "💪 MUSCLE YARD");
    PLACES.gym = { name: "Muscle Yard Gym (get stronger!)", x: t.x, z: t.z, icon: "💪", color: "#ff7a1a" };
  }
  // ------------------------------------------------------------ gyms
  townSpot() { // a clear, dry spot near Town Hall for the Muscle Yard
    const fits = (x, z) => { // (the whole 18 x 5 m floor on dry, flat grass, away from roads and buildings)
      const g0 = groundAt(x, z);
      for (let dx = -10; dx <= 10; dx += 2.5) for (let dz = -3.5; dz <= 3.5; dz += 3.5) {
        const px = x + dx, pz = z + dz, s = surfaceAt(px, pz);
        if (s !== SURF.GRASS && s !== SURF.DIRT) return false;
        if (waterDepth(px, pz) > -0.4 || Math.abs(groundAt(px, pz) - g0) > 0.7) return false;
        if (pushOut(px, pz, 1.5, g0 + 0.3).hit) return false;
        const r = nearestRoad(px, pz); if (Math.hypot(r.x - px, r.z - pz) < 9) return false;
      }
      return true;
    };
    for (let ring = 0; ring <= 24; ring++) for (let k = 0; k < Math.max(1, ring * 8); k++) {
      const a = (k / Math.max(1, ring * 8)) * Math.PI * 2, x = -70 + Math.cos(a) * ring * 6, z = -40 + Math.sin(a) * ring * 6;
      if (fits(x, z)) return { x: Math.round(x), z: Math.round(z), yaw: 0 };
    }
    return { x: -62, z: -52, yaw: 0 };
  }
  gym(x, z, yaw, name) {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (dx, dz) => ({ x: x + dx * c + dz * s, z: z - dx * s + dz * c });
    for (const dx of [-7, -3.5]) { const p = at(dx, 0); this.bench(p.x, p.z, yaw); }
    for (const dx of [3.5, 6.5]) { const p = at(dx, 0); this.bag(p.x, p.z); }
    const sg = label(name); sg.position.set(x, groundAt(x, z) + 4.2, z); this.api.scene.add(sg);
    // a rubber floor
    const fl = new THREE.Mesh(new THREE.BoxGeometry(18, 0.2, 5), M(0x2a2a30)); fl.position.set(x, groundAt(x, z) + 0.1, z); fl.rotation.y = yaw; this.api.scene.add(fl);
  }
  bench(x, z, yaw) {
    const g = new THREE.Group(), y = groundAt(x, z); g.position.set(x, y, z); g.rotation.y = yaw;
    bx(g, 0xb0202a, 0.42, 0.1, 1.5, 0, 0.5, 0.2); bx(g, 0x4a4a52, 0.1, 0.45, 0.1, 0, 0.22, 0.75); bx(g, 0x4a4a52, 0.1, 0.45, 0.1, 0, 0.22, -0.4);
    for (const sx of [-0.55, 0.55]) bx(g, 0x6a6a72, 0.08, 1.2, 0.08, sx, 0.6, -0.62);
    const bar = new THREE.Group(); bar.position.set(0, 1.18, -0.62); g.add(bar);
    cyl(bar, 0xd8dce0, 0.03, 2.1, 0, 0, 0, Math.PI / 2);
    for (const sx of [-0.85, 0.85]) cyl(bar, 0x1a1a1e, 0.24, 0.1, sx, 0, 0, Math.PI / 2);
    for (const sx of [-0.73, 0.73]) cyl(bar, 0x2a2a30, 0.19, 0.08, sx, 0, 0, Math.PI / 2);
    this.api.scene.add(g);
    this.stations.push({ kind: "bench", x, z, y, yaw, g, bar, i: this.stations.length });
  }
  bag(x, z) {
    const g = new THREE.Group(), y = groundAt(x, z); g.position.set(x, y, z);
    bx(g, 0x3a3a40, 0.14, 3, 0.14, -0.8, 1.5, 0); bx(g, 0x3a3a40, 1, 0.12, 0.12, -0.35, 2.95, 0);
    const piv = new THREE.Group(); piv.position.set(0, 2.9, 0); g.add(piv);
    bx(piv, 0x9aa0aa, 0.03, 0.4, 0.03, 0, -0.2, 0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 1.15, 14), M(0xc0202a)); b.position.y = -0.98; piv.add(b);
    bx(piv, 0x1a1a1e, 0.62, 0.08, 0.62, 0, -0.42, 0);
    this.api.scene.add(g);
    this.stations.push({ kind: "bag", x, z, y, g, piv, ax: 0, az: 0, vx: 0, vz: 0, i: this.stations.length });
  }
  bags() { return this.stations.filter((s) => s.kind === "bag"); }
  bagHit(st, dmg, nx, nz) { // (brawl.js: you punched a punching bag)
    st.vx += nz * dmg * 1.6; st.vz -= nx * dmg * 1.6; SFX.punch(1 + dmg); this.api.shake(0.08);
    if (this.energy >= 0.25) { this.energy -= 0.25; this.addStr(0.35 * Math.pow(1 - S.str / 100, 1.4) + 0.01); }
    else this.tired();
  }
  tired() { if (this.tips.tired && performance.now() - this.tips.tired < 6000) return; this.tips.tired = performance.now(); this.api.toast("😮‍💨 You're tired!", "Rest a little, then work out again. Your energy comes back by itself.", "warn", 2600); }
  addStr(g) {
    const a = S.str, n0 = strName(a); S.str = clamp(a + g, 0, 100); this.dirty = true;
    if (strName(S.str) !== n0) { SFX.win(); this.api.toast("💪 STRONGER! You're " + strName(S.str).toUpperCase(), "Strength " + Math.floor(S.str) + " / 100: your punches hit harder now.", "good", 3200); }
    else if (Math.floor(S.str) > Math.floor(a)) this.api.toast("💪 Strength " + Math.floor(S.str) + " / 100", strName(S.str) + " · punches hit " + strMult().toFixed(1) + "x harder", "good", 1500);
  }
  // ------------------------------------------------------------ 🤪 psycho meter
  addPsycho(n) {
    if (!(n > 0)) return;
    const l0 = psychoLevel(); S.psycho = (S.psycho || 0) + n; this.calm = 0; this.dirty = true;
    let l = psychoLevel();
    if (l >= PSYCHO.length - 1 && !S.irred) { S.irred = true; l = PSYCHO.length - 1; }
    if (l > l0) {
      const P = PSYCHO[l];
      if (S.irred) { SFX.busted(); this.api.shake(0.6); this.api.toast("☠️ IRREDEEMABLE ☠️", "You went too far. This never goes away. Ever.", "warn", 5000); }
      else { SFX.alarm(); this.api.toast(P.icon + " PSYCHO METER: " + P.name.toUpperCase(), P.say + " (P to see it)", "warn", 3200); }
      save();
    }
  }
  // ------------------------------------------------------------ carrying people
  // who's knocked out right next to you?
  koNear(w) {
    let best = null, bd = 2.2;
    const npcs = this.api.npcs(), brawl = this.api.brawl();
    if (npcs) for (const c of npcs.civs) if (c.state === "ko" && !(c.fallT > 0)) { const d = Math.hypot(c.x - w.x, c.z - w.z); if (d < bd) { bd = d; best = { c }; } }
    if (brawl) for (const f of brawl.fighters) if (f.state === "ko" && f.P.root.visible) { const d = Math.hypot(f.x - w.x, f.z - w.z); if (d < bd) { bd = d; best = { f }; } }
    for (const b of this.bodies) if (b.state === "ground") { const d = Math.hypot(b.x - w.x, b.z - w.z); if (d < bd) { bd = d; best = { b }; } }
    return best;
  }
  pickUp(k) {
    let b;
    if (k.c) { const npcs = this.api.npcs(), c = k.c; npcs.civs.splice(npcs.civs.indexOf(c), 1); b = { root: c.m.root, P: c.m, civ: true }; }
    else if (k.f) {
      const brawl = this.api.brawl(), f = k.f; brawl.fighters.splice(brawl.fighters.indexOf(f), 1); f.mark.visible = false;
      b = { root: f.P.root, P: f.P, civ: false };
      this.respawn.push({ t: 25, tough: f.tough, x: f.home && f.home.x, z: f.home && f.home.z }); // (somebody new shows up later)
    } else { b = k.b; this.bodies.splice(this.bodies.indexOf(b), 1); }
    b.state = "carried"; b.ko = 30; b.t = 0; this.carry = b; SFX.pickup(); this.addPsycho(1);
    if (!this.tips.carry) { this.tips.carry = 1; this.api.toast("🫳 You picked them up!", "E = put them down · walk to water + E = throw them in 💦 · walk to your car + E = trunk 🚗", "good", 5000); }
  }
  waterAhead(w) { for (const d of [1.4, 2.4, 3.4, 4.4]) { const x = w.x + Math.sin(w.yaw) * d, z = w.z + Math.cos(w.yaw) * d; if (waterDepth(x, z) > 0.6) return { x, z }; } return waterDepth(w.x, w.z) > 0.6 ? { x: w.x, z: w.z } : null; }
  trunkCar(w, filled) {
    let best = null, bd = 2.4;
    for (const v of this.api.cars()) {
      if (v.on || v.hidden || !this.api.trunkOk(v)) continue;
      if (filled && !(v.trunk && v.trunk.length)) continue;
      const d = Math.hypot(v.b.x - w.x, v.b.z - w.z) - v.m.len / 2; if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  drop(wpt) {
    const b = this.carry, me = this.api.me(); if (!b || !me) return; const w = me.w; this.carry = null;
    if (wpt) { b.state = "toss"; b.t = 0; b.from = { x: b.root.position.x, y: b.root.position.y, z: b.root.position.z }; b.to = wpt; b.yaw = w.yaw; SFX.jump(); }
    else { b.state = "ground"; b.x = w.x + Math.sin(w.yaw) * 1.1; b.z = w.z + Math.cos(w.yaw) * 1.1; b.yaw = w.yaw + Math.PI / 2; const r = pushOut(b.x, b.z, 0.3, groundAt(b.x, b.z) + 0.3); if (r.hit) { b.x = r.x; b.z = r.z; } b.y = groundAt(b.x, b.z); SFX.land(1); }
    this.bodies.push(b);
  }
  toTrunk(v) {
    const b = this.carry; if (!b) return; v.trunk = v.trunk || [];
    if (v.trunk.length >= 2) { SFX.nope(); this.api.toast("The trunk is full!", "Only 2 people fit in a trunk.", "warn", 2000); return; }
    this.carry = null; b.state = "trunk"; this.api.scene.remove(b.root); v.trunk.push(b); SFX.door(); this.addPsycho(6); this.api.shake(0.2);
    this.api.toast("🚗 In the trunk!", "They're going for a ride... (" + v.trunk.length + " / 2 in there)", "warn", 2400);
  }
  fromTrunk(v) {
    const b = v.trunk.pop(); if (!b) return; this.api.scene.add(b.root); b.state = "carried"; b.ko = Math.max(b.ko, 12); this.carry = b; SFX.door();
    this.api.toast("🚗 Opened the trunk", v.trunk.length ? v.trunk.length + " more still in there" : "", "", 1600);
  }
  // E (main.js actions): what you can do right here. Returns an action or null.
  action(w) {
    if (this.lift) return this.benchAction(this.lift.st);
    if (this.carry) {
      const v = this.trunkCar(w);
      if (v) return (v.trunk || []).length >= 2 ? { text: "The trunk is full (2 / 2)", warn: true, fn: () => SFX.nope() } : { text: "🚗 Put them in the trunk (" + (v.trunk || []).length + " / 2)", fn: () => this.toTrunk(v) };
      const wp = this.waterAhead(w);
      return wp ? { text: "💦 THROW THEM IN THE WATER!", fn: () => this.drop(wp) } : { text: "Put them down", fn: () => this.drop(null) };
    }
    const k = this.koNear(w); if (k) return { text: "🫳 Pick them up", fn: () => this.pickUp(k) };
    const v = this.trunkCar(w, true); if (v) return { text: "🚗 Open the trunk (" + v.trunk.length + " inside)", fn: () => this.fromTrunk(v) };
    let st = null; for (const s of this.stations) if (Math.hypot(s.x - w.x, s.z - w.z) < (s.kind === "bench" ? 1.4 : 1.6)) st = s;
    if (st && st.kind === "bench") {
      if (this.energy < 1) return { text: "😮‍💨 Too tired to lift... rest a little (energy comes back)", warn: true, fn: () => this.tired() };
      return this.benchAction(st);
    }
    if (st && st.kind === "bag") return { text: "🥊 Punch the bag (C or click) to get stronger!", warn: true, fn: () => SFX.click() };
    return null;
  }
  benchAction(st) {
    { return { id: "gym" + st.i, text: "Hold E: BENCH PRESS 🏋️ (Strength " + Math.floor(S.str) + ")", hold: 2.6, start: () => this.startLift(st), tick: (k) => { if (!this.lift) this.startLift(st); this.lift.k = k; this.lift.hold = 0.25; }, done: () => this.endLift(true) };
    }
  }
  startLift(st) { this.lift = { st, k: 0, hold: 0.25 }; }
  endLift(done) {
    const L = this.lift; this.lift = null; if (!L) return;
    L.st.bar.position.y = 1.18;
    if (!done) return;
    this.energy -= 1; SFX.land(2);
    this.addStr(2.2 * Math.pow(1 - S.str / 100, 1.4) + 0.05);
    if (!this.tips.lift) { this.tips.lift = 1; this.api.toast("🏋️ Nice set!", "Keep going: every set makes you stronger. P shows your strength.", "good", 3000); }
  }
  busy() { return !!(this.carry || this.lift); }
  frozen() { return !!this.lift; }
  // ------------------------------------------------------------ every step
  update(dt) {
    const me = this.api.me(), car = this.api.car();
    this.energy = Math.min(MAX_E, this.energy + dt / E_REGEN);
    // cooling down (not IRREDEEMABLE: that's forever)
    this.calm += dt; if (this.calm > 45 && !S.irred && S.psycho > 0) { S.psycho = Math.max(0, S.psycho - 1); this.calm = 30; this.dirty = true; }
    this.saveT -= dt; if (this.dirty && this.saveT <= 0) { this.saveT = 4; this.dirty = false; save(); }
    // you got in a car / knocked out / went inside while carrying someone
    if (this.carry && !me) {
      const b = this.carry; this.carry = null;
      if (car && this.api.trunkOk(car)) { car.trunk = car.trunk || []; if (car.trunk.length < 2) { b.state = "trunk"; this.api.scene.remove(b.root); car.trunk.push(b); this.addPsycho(6); this.api.toast("🚗 You tossed them in the trunk", "", "warn", 1800); } else { b.state = "gone"; this.api.scene.remove(b.root); } }
      else { b.state = "gone"; this.api.scene.remove(b.root); }
    }
    if (this.lift) { this.lift.hold -= dt; if (this.lift.hold <= 0 || !me) this.endLift(false); else { const w = me.w, st = this.lift.st; w.x = st.x; w.z = st.z; w.yaw = st.yaw; w.vx = w.vz = 0; } }
    // thump thump (people in your trunk)
    if (car && car.trunk && car.trunk.length) { this.thumpT -= dt; if (this.thumpT <= 0) { this.thumpT = 5 + Math.random() * 8; SFX.bonk(); this.api.shake(0.1); if (!this.tips.thump) { this.tips.thump = 1; this.api.toast("🫨 *THUMP THUMP*", "Someone's banging on the trunk...", "warn", 2400); } } }
    // at MENACE and up, people run when they see you
    if (me && psychoLevel() >= 4) { this.fleeT -= dt; if (this.fleeT <= 0) { this.fleeT = 1.5; const n = this.api.npcs(); if (n) n.alarm(me.w.x, me.w.z, psychoLevel() >= 6 ? 16 : 10); } }
    // punching bags swing back
    for (const s of this.stations) if (s.kind === "bag") { s.vx += (-s.ax * 30 - s.vx * 2.5) * dt; s.vz += (-s.az * 30 - s.vz * 2.5) * dt; s.ax += s.vx * dt; s.az += s.vz * dt; s.piv.rotation.set(s.ax, 0, s.az); }
    // the people on the ground / flying / swimming
    for (const b of this.bodies.slice()) {
      b.t += dt;
      if (b.state === "ground") { b.ko -= dt; if (b.ko <= 0) { b.state = "run"; b.t = 0; const w = me ? me.w : { x: b.x + 1, z: b.z }; b.yaw = Math.atan2(b.x - w.x, b.z - w.z); SFX.stun(); } }
      else if (b.state === "run") { const sp = b.t < 0.8 ? 0 : 5; b.x += Math.sin(b.yaw) * sp * dt; b.z += Math.cos(b.yaw) * sp * dt; const r = pushOut(b.x, b.z, 0.4, b.y + 0.3); if (r.hit) { b.x = r.x; b.z = r.z; b.yaw += 1.2 * dt; } b.y = groundAt(b.x, b.z); if (waterDepth(b.x, b.z) > 0.4) b.yaw += Math.PI; if (b.t > 8) this.gone(b); }
      else if (b.state === "toss") {
        const k = Math.min(1, b.t / 0.55);
        if (k >= 1) { b.state = "swim"; b.t = 0; b.x = b.to.x; b.z = b.to.z; this.api.fx.splash(b.x, WATER_Y, b.z, 22, 1.4); SFX.splash(); this.api.shake(0.25); this.addPsycho(8);
          this.api.toast("💦 SPLASH!", "The cold water woke them up. They swam away, soaking wet and SUPER mad!", "warn", 3200); }
      }
      else if (b.state === "swim") { b.x += Math.sin(b.yaw) * 1.6 * dt; b.z += Math.cos(b.yaw) * 1.6 * dt; if (Math.random() < dt * 3) this.api.fx.splash(b.x, WATER_Y, b.z, 2, 0.4); if (waterDepth(b.x, b.z) < 0.2) b.yaw += Math.PI * 0.6; if (b.t > 7) this.gone(b); }
    }
    // new people show up where the old ones were taken away
    for (const r of this.respawn.slice()) { r.t -= dt; if (r.t <= 0) { this.respawn.splice(this.respawn.indexOf(r), 1); const br = this.api.brawl(); if (br && br.built) br.add(r.tough ? "tough" : "walker", r.x, r.z); } }
  }
  gone(b) { this.api.scene.remove(b.root); const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); }
  // ------------------------------------------------------------ drawing
  draw(time) {
    const me = this.api.me();
    if (this.carry && me) { // over your shoulder
      // (lying across your shoulders: the middle of their body sits right on top of you)
      const w = me.w, b = this.carry, R = b.root, a = w.yaw + Math.PI / 2, mid = b.civ ? -0.45 : -1.75;
      b.P.pose("ko", time); if (b.P.stars) b.P.stars.visible = false;
      R.position.set(w.x - Math.sin(a) * mid + Math.sin(w.yaw) * 0.05, w.y + (b.civ ? 1.42 : 1.38), w.z - Math.cos(a) * mid + Math.cos(w.yaw) * 0.05); R.rotation.set(0, a, 0);
    }
    for (const b of this.bodies) {
      const R = b.root;
      if (b.state === "ground") { b.P.pose("ko", time); R.position.set(b.x, b.y, b.z); R.rotation.set(0, b.yaw, 0); }
      else if (b.state === "toss") { const k = Math.min(1, b.t / 0.55); b.P.pose("ko", time); R.position.set(b.from.x + (b.to.x - b.from.x) * k, b.from.y + (WATER_Y - b.from.y) * k + Math.sin(k * Math.PI) * 1.6, b.from.z + (b.to.z - b.from.z) * k); R.rotation.set(-k * 2.5, b.yaw + Math.PI / 2, 0); }
      else if (b.state === "swim") { b.P.pose("walk", time * 1.4, 1); R.position.set(b.x, WATER_Y - 1.05 + Math.sin(time * 3) * 0.05, b.z); R.rotation.set(0.5, b.yaw, 0); }
      else if (b.state === "run") { b.P.pose(b.t < 0.8 ? "walk" : "run", time, b.t < 0.8 ? 0.2 : 1); R.position.set(b.x, b.y, b.z); R.rotation.set(b.t < 0.8 ? -1.2 * (1 - b.t / 0.8) : 0, b.yaw, 0); }
    }
  }
  // your pose (main.js, after it picks walk / stand). Returns true when it changed it.
  posePlayer(P, w, time) {
    const m = 1 + (S.str || 0) / 110; // (bigger arms when you're strong)
    for (const a of P.arms) a.scale.set(m, 1, m);
    if (this.lift) {
      const L = this.lift, ph = (L.k * 3) % 1, ext = 0.5 + 0.5 * Math.cos(ph * Math.PI * 2), barY = 0.98 + 0.45 * ext;
      P.pose("stand", time); P.body.rotation.x = -Math.PI / 2; P.body.position.set(0, 0.74, 1.4); P.hip.position.y = 0.9;
      for (const l of P.legs) l.rotation.x = Math.PI / 2;
      const z = Math.acos(clamp((barY - 0.74) / 0.66, -1, 1));
      P.arms[0].rotation.set(-Math.PI / 2, 0, 0); P.arms[1].rotation.set(-Math.PI / 2, 0, 0);
      P.arms[0].rotation.y = z; P.arms[1].rotation.y = -z;
      L.st.bar.position.y = barY;
      return true;
    }
    if (this.carry) { P.arms[0].rotation.set(-2.6, 0, 0.25); P.arms[1].rotation.set(-2.4, 0, -0.15); return true; }
    return false;
  }
  info() { return { carry: !!this.carry, bodies: this.bodies.map((b) => b.state).join(","), lift: !!this.lift, energy: +this.energy.toFixed(2), psycho: S.psycho, lvl: psychoLevel(), str: +(+S.str).toFixed(2), stations: this.stations.length, gym: PLACES.gym }; }
}
