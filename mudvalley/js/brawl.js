// MUD VALLEY RP: 👊 fist fights. C (or a quick click) throws a punch: jab, cross, UPPERCUT. Tough guys hang out in
// the Fight Plaza in Crash City, and city walkers fight back when you hit them. When someone winds up to hit you,
// a red ❗ pops over their head: press X right then to COUNTER (you dodge it and beat them up). Miss it and you get
// knocked back a little (you never die from a punch). Used by main.js (tick + draw).
// Combo: jab, cross, HOOK, UPPERCUT. You step into every punch, heads snap back, people stagger and fall for real.
// 💪 Strength (rumble.js gyms) makes every punch hit harder. Knocked-out people stay down (pick them up: rumble.js).
import * as THREE from "/create/vendor/three.module.js";
import { makePerson, LOOKS } from "./character.js";
import { groundAt } from "./terrain.js";
import { pushOut } from "./colliders.js";
import { SFX } from "./sfx.js";
import { CITY } from "./layout.js";

const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const PUNCH_T = 0.32, COUNTER_T = 1.05, WINDUP = 0.85;
const TOUGH = [0x1a1a1e, 0xe0203a, 0x2a3550, 0x3aa04a, 0xff7a1a, 0x6a3ad0, 0x9aa0aa];
const NAMES = ["Knuckles", "Big Dee", "Brick", "Tank", "Rocco", "Mitts", "Slugger", "Bruno", "Moose", "Lefty"];

function bang() { // the red ❗ over someone about to swing
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  g.fillStyle = "#ff2a3a"; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 50px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 32, 35);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(0.7, 0.7, 1); s.renderOrder = 20; s.visible = false; return s;
}

export class Brawl {
  // api: { scene, me() → {w, p} | null, busy() → true when you can't fight (driving, knocked out, inside...), fx, toast(t, sub, kind, ms),
  //        shake(k), cheer(x, z, k), civs() → npcs.civs, alarm(x, z, r) }
  constructor(api) {
    this.api = api; this.fighters = []; this.atk = null; this.combo = 0; this.comboT = 0; this.counter = null; this.stun = 0;
    this.kos = 0; this.tipT = 0; this.hitTip = false; this.near = 0;
    this.hint = document.createElement("div"); this.hint.id = "brawlHint";
    this.hint.style.cssText = "position:fixed;left:50%;bottom:30%;transform:translateX(-50%);font:900 30px system-ui,sans-serif;color:#fff;background:#e0203a;padding:8px 22px;border-radius:14px;border:3px solid #fff;box-shadow:0 4px 18px #0008;z-index:30;pointer-events:none;display:none;letter-spacing:1px";
    this.hint.textContent = "❗ PRESS X TO COUNTER!"; document.body.appendChild(this.hint);
    this.built = false;
    // a quick mouse click (no drag) also punches
    const cv = document.querySelector("canvas"); let down = null;
    addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0 && e.target.tagName === "CANVAS") down = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
    addEventListener("pointerup", (e) => { if (!down || e.pointerType !== "mouse") return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y), q = performance.now() - down.t; down = null; if (d < 6 && q < 260) this.clickT = 0.2; }, true);
    void cv;
  }
  // ------------------------------------------------------------ people to fight
  build() {
    if (this.built) return; this.built = true;
    const C = CITY, [ci, ri] = C.plaza, px = (C.xs[ci] + C.xs[ci + 1]) / 2, pz = (C.zs[ri] + C.zs[ri + 1]) / 2;
    this.plaza = { x: px, z: pz };
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3; this.add("tough", px + Math.cos(a) * 10, pz + Math.sin(a) * 10); }
    for (let i = 0; i < 10; i++) this.add("walker");
  }
  add(kind, x, z) {
    const tough = kind === "tough", base = pick(LOOKS.npc);
    const look = tough ? { ...base, shirt: pick(TOUGH), top: pick([0, 3, 3, 2]), bw: pick([2, 3, 3, 4]), cap: Math.random() < 0.4 ? 0x1a1a1e : null, hat: 1, glasses: Math.random() < 0.4 ? 1 : 0, extra: Math.random() < 0.3 ? 1 : 0 }
      : { ...base, top: pick([0, 1, 2, 4]), bw: pick([0, 1, 1, 2]) };
    const P = makePerson(look); P.root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); this.api.scene.add(P.root);
    const mark = bang(); mark.position.y = 2.55; P.root.add(mark);
    const f = { P, mark, kind, tough, name: tough ? pick(NAMES) : "", hpMax: tough ? 7 : 4, hp: tough ? 7 : 4, state: "idle", t: 0, st: 0, x: x ?? 0, z: z ?? 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: Math.random() * 6, home: { x, z },
      aggro: false, cd: rnd(0.5, 2), anim: 0, hitK: 0, line: 0, axis: 0, dir: 1, off: 0 };
    if (!tough) this.placeWalker(f);
    f.y = groundAt(f.x, f.z); this.fighters.push(f); return f;
  }
  placeWalker(f) { // somewhere on a city sidewalk
    const C = CITY; f.axis = Math.random() < 0.5 ? 0 : 1; f.dir = Math.random() < 0.5 ? 1 : -1; f.off = (Math.random() < 0.5 ? -1 : 1) * rnd(7.5, 9);
    if (f.axis === 0) { f.line = pick(C.xs); f.x = f.line + f.off; f.z = rnd(C.zs[0], C.zs[C.zs.length - 1]); }
    else { f.line = pick(C.zs); f.z = f.line + f.off; f.x = rnd(C.xs[0], C.xs[C.xs.length - 1]); }
    f.aggro = false; f.state = "walk"; f.hp = f.hpMax; f.y = groundAt(f.x, f.z);
  }
  // everyone you can hit: fighters + the regular townsfolk (npcs.js)
  targets(me) {
    const out = [];
    for (const f of this.fighters) if (f.P.root.visible && f.state !== "ko" && f.state !== "fly" && f.state !== "getup") out.push({ f, x: f.x, z: f.z });
    for (const c of this.api.civs ? this.api.civs() : []) if (c.state !== "ko") out.push({ c, x: c.x, z: c.z });
    for (const b of this.api.bags ? this.api.bags() : []) out.push({ bag: b, x: b.x, z: b.z });
    if (me) for (const t of out) t.d = Math.hypot(t.x - me.x, t.z - me.z);
    return out;
  }
  // ------------------------------------------------------------ you
  punch() {
    const me = this.api.me(); if (!me || this.api.busy() || this.counter || this.stun > 0) return;
    if (this.atk && this.atk.t < PUNCH_T * 0.7) { this.atk.queued = true; return; }
    this.combo = this.comboT > 0 ? (this.combo + 1) % 4 : 0; this.comboT = 0.8;
    this.atk = { n: this.combo, t: 0, hit: false };
    // turn toward whoever is closest in front of you (a little aim help)
    const w = me.w; let best = null, bs = 1e9;
    for (const t of this.targets(w)) { if (t.d > 3.2) continue; const a = Math.atan2(t.x - w.x, t.z - w.z), dd = Math.abs(Math.atan2(Math.sin(a - w.yaw), Math.cos(a - w.yaw))); const s = t.d + dd * 2; if ((dd < 1.6 || t.d < 2.3) && s < bs) { bs = s; best = t; } }
    if (best) w.yaw = Math.atan2(best.x - w.x, best.z - w.z);
    this.atk.target = best;
    const lunge = best && best.d < 1.4 ? 0.8 : 2.6; w.vx += Math.sin(w.yaw) * lunge; w.vz += Math.cos(w.yaw) * lunge; // (step into the punch)
  }
  // X: counter whoever is winding up on you. Returns true when a fight is going on (so X doesn't switch items)
  x() {
    const me = this.api.me(); if (!me || this.api.busy()) return false;
    const w = me.w; let f = null, bd = 4;
    for (const g of this.fighters) if (g.state === "windup" && g.P.root.visible) { const d = Math.hypot(g.x - w.x, g.z - w.z); if (d < bd) { bd = d; f = g; } }
    if (f && !this.counter && this.stun <= 0) {
      this.counter = { f, t: 0, hits: 0 }; f.state = "countered"; f.st = 0; f.mark.visible = false; this.atk = null;
      w.yaw = Math.atan2(f.x - w.x, f.z - w.z); SFX.counter(); this.api.shake(0.25);
      this.api.toast("💥 COUNTER!", "", "good", 900); return true;
    }
    return this.near < 12;
  }
  hitOne(t, dmg, me, big, n = 0) {
    if (t.bag) { this.api.bagHit && this.api.bagHit(t.bag, dmg, Math.sin(me.w.yaw), Math.cos(me.w.yaw)); this.hs = 0.05; return; }
    dmg *= this.api.str ? this.api.str() : 1; this.hs = big ? 0.1 : 0.05; // (hit-stop: everything freezes for a blink on impact)
    const w = me.w, dx = t.x - w.x, dz = t.z - w.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, fx = this.api.fx;
    SFX.punch(dmg + (big ? 2 : 0)); this.api.shake(big ? 0.35 : 0.12);
    if (fx) { fx.sparks ? fx.sparks(t.x - nx * 0.3, w.y + 1.5, t.z - nz * 0.3, big ? 14 : 6) : null; fx.puff(t.x - nx * 0.3, w.y + 1.5, t.z - nz * 0.3, nx * 2, 1, nz * 2, big ? 0.9 : 0.5, 0xffffff, 0.3, 2); }
    if (t.c) { // a regular townsperson: three hits and they're down
      const c = t.c; c.bhp = (c.bhp ?? 3) - dmg; c.x += nx * (0.4 + dmg * 0.25); c.z += nz * (0.4 + dmg * 0.25); c.hitT = 0.35; c.hitN = n;
      if (c.bhp <= 0) { c.state = "ko"; c.koT = 35; c.fallT = 0.6; c.bhp = 3; c.yaw = Math.atan2(-nx, -nz); SFX.bonk && SFX.bonk(); this.kos++; this.api.alarm && this.api.alarm(c.x, c.z, 25); this.psy(4); }
      else { c.state = "flee"; c.fleeT = 4; c.fx = w.x; c.fz = w.z; this.psy(1); }
      return;
    }
    const f = t.f; f.hp -= dmg; f.aggro = true; const kb = Math.min(2.2, 0.8 + dmg * 0.2); f.vx = nx * (big ? 9 : 4) * kb; f.vz = nz * (big ? 9 : 4) * kb; f.mark.visible = false; f.react = n;
    if (!f.tough) this.psy(f.hp <= 0 ? 4 : 1); else if (f.hp <= 0) this.psy(1);
    if (f.hp <= 0 || big) { f.state = "fly"; f.vy = big ? 7.5 : 4.5; f.vx = nx * (big ? 9 : 5); f.vz = nz * (big ? 9 : 5); f.st = 0; f.hp = Math.max(0, f.hp); if (f.hp <= 0) this.knocked(f); }
    else { f.state = "flinch"; f.st = 0; f.cd = Math.max(f.cd, rnd(0.4, 1.0)); }
  }
  psy(n) { this.api.psycho && this.api.psycho(n); }
  knocked(f) {
    this.kos++; this.api.cheer && this.api.cheer(f.x, f.z, f.tough ? 1.2 : 0.7, 5);
    if (f.tough) this.api.toast("🥊 K.O.!", f.name + " is down for the count! (" + this.kos + " knockouts)", "good", 1800);
  }
  hurtMe(f) {
    const me = this.api.me(); if (!me) return; const w = me.w, dx = w.x - f.x, dz = w.z - f.z, l = Math.hypot(dx, dz) || 1;
    this.stun = 0.75; this.atk = null; w.vx = (dx / l) * 7; w.vz = (dz / l) * 7; SFX.punch(3); this.api.shake(0.45);
    if (this.api.fx) this.api.fx.puff(w.x, w.y + 1.5, w.z, 0, 1, 0, 0.7, 0xffffff, 0.3, 2);
    if (!this.hitTip) { this.hitTip = true; this.api.toast("😵 OOF!", "When you see the red ❗, press X to counter and beat them up!", "", 3200); }
  }
  // ------------------------------------------------------------ every step
  update(dt, IN) {
    const me = this.api.me(), w = me ? me.w : null, busy = this.api.busy();
    if (!w) return;
    const inCity = w.x > CITY.x0 - 120 && w.x < CITY.x1 + 120 && w.z > CITY.z0 - 120 && w.z < CITY.z1 + 120;
    if (inCity) this.build();
    if (this.clickT > 0) this.clickT -= dt;
    if (this.hs > 0) { this.hs -= dt; return; } // (hit-stop)
    if (!busy && (IN.pressed("KeyC") || this.clickT > 0)) { this.clickT = 0; this.punch(); }
    this.comboT -= dt; if (this.stun > 0) this.stun -= dt;
    // your punch
    if (this.atk) {
      const a = this.atk; a.t += dt;
      if (!a.hit && a.t > PUNCH_T * 0.35) {
        a.hit = true; let hit = false;
        for (const t of this.targets(w)) {
          if (t.d > 2.1) continue; const ang = Math.atan2(t.x - w.x, t.z - w.z), dd = Math.abs(Math.atan2(Math.sin(ang - w.yaw), Math.cos(ang - w.yaw)));
          if (dd < 0.9) { this.hitOne(t, [1, 1, 1.5, 2.2][a.n], me, a.n === 3, a.n); hit = true; break; }
        }
        if (!hit) SFX.whiff();
      }
      if (a.t >= PUNCH_T) { const q = a.queued; this.atk = null; if (q) this.punch(); }
    }
    // your counter combo: three quick hits, then a big uppercut that sends them flying
    if (this.counter) {
      const k = this.counter, f = k.f; k.t += dt; w.vx = w.vz = 0;
      const want = [0.12, 0.32, 0.52, 0.78];
      if (k.hits < 4 && k.t >= want[k.hits]) {
        k.hits++; const big = k.hits === 4;
        f.x = w.x + Math.sin(w.yaw) * 1.3; f.z = w.z + Math.cos(w.yaw) * 1.3;
        if (big) { f.hp = 0; this.hitOne({ f, x: f.x, z: f.z }, 3, me, true, 3); } else { SFX.punch(2); this.api.shake(0.15); f.st = 0; if (this.api.fx) this.api.fx.puff(f.x, w.y + 1.5, f.z, 0, 1, 0, 0.5, 0xffffff, 0.25, 2); }
      }
      if (k.t >= COUNTER_T) this.counter = null;
    }
    // the fighters
    let warn = false; this.near = 1e9; let swinging = 0;
    for (const f of this.fighters) if (f.state === "windup" || f.state === "strike") swinging++;
    for (const f of this.fighters) {
      const vis = inCity; f.P.root.visible = vis; if (!vis) continue;
      f.t += dt; f.st += dt;
      const dx = w.x - f.x, dz = w.z - f.z, d = Math.hypot(dx, dz);
      if (f.state !== "ko" && f.state !== "fly" && (f.aggro || f.tough)) this.near = Math.min(this.near, d);
      let mvx = 0, mvz = 0, sp = 0;
      switch (f.state) {
        case "walk": {
          sp = 1.5; if (f.axis === 0) { mvz = f.dir; if ((f.dir > 0 && f.z > CITY.zs[CITY.zs.length - 1]) || (f.dir < 0 && f.z < CITY.zs[0])) f.dir = -f.dir; f.x += (f.line + f.off - f.x) * dt; }
          else { mvx = f.dir; if ((f.dir > 0 && f.x > CITY.xs[CITY.xs.length - 1]) || (f.dir < 0 && f.x < CITY.xs[0])) f.dir = -f.dir; f.z += (f.line + f.off - f.z) * dt; }
          if (f.aggro) f.state = "idle"; break;
        }
        case "idle": {
          const ready = (f.tough && d < 9) || (f.aggro && d < 30);
          if (!ready) { if (f.tough && f.home && Math.hypot(f.home.x - f.x, f.home.z - f.z) > 2) { mvx = f.home.x - f.x; mvz = f.home.z - f.z; sp = 2; } else if (!f.tough && d > 30) { f.aggro = false; f.state = "walk"; } break; }
          f.yaw = Math.atan2(dx, dz); f.cd -= dt;
          if (busy || this.stun > 0 || this.counter) break;
          if (d > 1.7) { mvx = dx; mvz = dz; sp = d > 5 ? 4.5 : 2.6; }
          else if (f.cd <= 0 && swinging < 1) { f.state = "windup"; f.st = 0; swinging++; f.mark.visible = true; SFX.click && SFX.click(); }
          break;
        }
        case "windup": {
          f.yaw = Math.atan2(dx, dz); f.mark.visible = true; f.mark.scale.setScalar(0.7 + Math.abs(Math.sin(f.st * 14)) * 0.25);
          warn = true; if (d > 1.9) { mvx = dx; mvz = dz; sp = 3; }
          if (f.st >= (f.tough ? WINDUP * 0.85 : WINDUP)) { f.state = "strike"; f.st = 0; f.mark.visible = false; SFX.whiff(); }
          break;
        }
        case "strike": {
          if (!f.hitDone && f.st > 0.08) { f.hitDone = true; if (d < 2.4 && !this.counter && !busy) this.hurtMe(f); }
          if (f.st > 0.35) { f.state = "idle"; f.hitDone = false; f.cd = f.tough ? rnd(1.0, 2.2) : rnd(1.5, 3); }
          break;
        }
        case "countered": f.yaw = Math.atan2(dx, dz); f.vx = f.vz = 0; break;
        case "flinch": if (f.st > 0.5) { f.state = "idle"; } break;
        case "fly": {
          f.vy -= 22 * dt; f.y += f.vy * dt;
          const g = groundAt(f.x, f.z); if (f.y <= g) { f.y = g; if (f.hp <= 0) { f.state = "ko"; f.st = 0; SFX.land && SFX.land(1); if (this.api.fx) this.api.fx.dust && this.api.fx.dust(f.x, g, f.z, 6); } else { f.state = "idle"; } }
          break;
        }
        case "ko": f.vx *= 0.9; f.vz *= 0.9; if (f.st > (f.tough ? 20 : 35)) { f.state = "getup"; f.st = 0; } break;
        case "getup": if (f.st > 1.1) { f.hp = f.hpMax; f.aggro = false; if (f.tough) { f.state = "idle"; f.cd = 2; } else this.placeWalker(f); } break;
      }
      // move
      const l = Math.hypot(mvx, mvz);
      if (l > 0.01 && sp > 0) { f.x += (mvx / l) * sp * dt; f.z += (mvz / l) * sp * dt; f.yaw = Math.atan2(mvx, mvz); f.anim += dt * sp; }
      f.x += f.vx * dt; f.z += f.vz * dt; const fr = f.state === "fly" ? 0.995 : 0.85; f.vx *= fr; f.vz *= fr;
      if (f.state !== "fly") { const r = pushOut(f.x, f.z, 0.4, f.y + 0.3); if (r.hit) { f.x = r.x; f.z = r.z; } f.y = groundAt(f.x, f.z); }
      f.moving = l > 0.01 ? sp : 0;
    }
    this.hint.style.display = warn && !this.counter ? "block" : "none";
  }
  // ------------------------------------------------------------ poses
  draw(time) {
    for (const f of this.fighters) {
      if (!f.P.root.visible) continue;
      const P = f.P; P.root.position.set(f.x, f.y, f.z); P.root.rotation.y = f.yaw;
      const s = f.state, u = f.st;
      if (s === "ko") P.pose("ko", time);
      else if (s === "fly") { const k = Math.min(1, f.st / 0.55), e = k * k; P.pose("stand", time); P.body.rotation.x = -Math.PI / 2 * e; P.body.position.z = -0.75 * e; P.body.position.y = 0.28 * e; P.hip.position.y = 0.9 * (1 - e); P.head.rotation.x = -0.6; P.arms[0].rotation.z = 1.2 * e + 0.4; P.arms[1].rotation.z = -1.2 * e - 0.4; P.arms[0].rotation.x = P.arms[1].rotation.x = -1.2 * (1 - e); P.legs[0].rotation.x = -0.5 * (1 - e); }
      else if (s === "getup") { P.pose("stand", time); P.body.rotation.x = -1.2 * (1 - Math.min(1, u)); P.head.rotation.z = Math.sin(time * 6) * 0.3; }
      else if (s === "walk" || (s === "idle" && f.moving > 0.1)) { P.pose(f.moving > 3.5 ? "run" : "walk", f.anim * 1.1, 1); if (f.aggro || f.tough) guard(P, time, 0.6); }
      else if (s === "idle") { P.pose("stand", time); if (f.tough || f.aggro) guard(P, time, 1); }
      else if (s === "windup") { P.pose("stand", time); guard(P, time, 1); const k = Math.min(1, u / 0.35); P.arms[1].rotation.x = -1.0 + 1.9 * k; P.body.rotation.y = -0.55 * k; P.body.rotation.x = -0.12 * k; P.legs[0].rotation.x = -0.3 * k; P.legs[1].rotation.x = 0.3 * k; }
      else if (s === "strike") { P.pose("stand", time); guard(P, time, 1); const k = Math.min(1, u / 0.1); P.arms[1].rotation.x = 0.9 - 2.6 * k; P.body.rotation.y = -0.55 + 1.1 * k; P.body.rotation.x = 0.18 * k; P.legs[0].rotation.x = -0.35; P.legs[1].rotation.x = 0.35; }
      else if (s === "flinch" || s === "countered") { P.pose("stand", time); const k = s === "countered" ? 0.5 + Math.abs(Math.sin(time * 20)) * 0.5 : Math.max(0, 1 - u / 0.5); flinch(P, k, s === "countered" ? Math.floor(time * 5) % 3 : f.react || 0); }
    }
  }
  // you: runs after main.js picks your pose (walk/stand...). Returns true when it changed it.
  posePlayer(P, w, time) {
    if (this.counter) {
      const k = this.counter, i = Math.min(3, Math.floor(k.t / 0.22)), u = (k.t - i * 0.22) / 0.22;
      P.pose("stand", time); guard(P, time, 1);
      if (i < 3) punchPose(P, i === 2 ? 2 : i % 2, Math.min(1, u)); else punchPose(P, 3, Math.min(1, (k.t - 0.66) / 0.3));
      return true;
    }
    if (this.atk) { if (w.moving < 0.5) P.pose("stand", time); guard(P, time, 1); punchPose(P, this.atk.n, this.atk.t / PUNCH_T); return true; }
    if (this.stun > 0) { P.pose("stand", time); flinch(P, Math.min(1, this.stun / 0.4)); return true; }
    if (this.near < 6) { if (w.moving < 0.5) P.pose("stand", time); guard(P, time, w.moving < 0.5 ? 1 : 0.6); return true; }
    return false;
  }
  frozen() { return this.stun > 0.25 || !!this.counter; }
  info() { return { fighters: this.fighters.length, vis: this.fighters.filter((f) => f.P.root.visible).length, states: this.fighters.map((f) => f.state).join(","), kos: this.kos, near: Math.round(this.near), stun: this.stun, counter: !!this.counter }; }
}

// fists up (k = how much): a real boxing stance. Feet apart (left foot forward), knees bent, chin tucked,
// hands by the face, bouncing on your toes and slipping side to side a little.
function guard(P, t, k) {
  const b = Math.sin(t * 6) * 0.06, sway = Math.sin(t * 2.3) * 0.07 * k;
  P.arms[0].rotation.x = -1.35 * k + b; P.arms[1].rotation.x = -1.2 * k - b; P.arms[0].rotation.z = 0.42 * k; P.arms[1].rotation.z = -0.42 * k;
  P.arms[0].rotation.y = -0.25 * k; P.arms[1].rotation.y = 0.25 * k;
  if (k >= 1) {
    P.hip.position.y = 0.84 + Math.abs(Math.sin(t * 6)) * 0.04;
    P.legs[0].rotation.x = -0.32; P.legs[1].rotation.x = 0.3; P.legs[0].rotation.z = -0.08; P.legs[1].rotation.z = 0.08;
    P.body.rotation.x = 0.1; P.body.rotation.y = 0.18 + sway; P.body.rotation.z = sway * 0.6; P.head.rotation.x = 0.15;
  }
}
// jab (n 0, lead hand), cross (n 1, rear hand), HOOK (n 2, lead hand swings around), UPPERCUT (n 3). u = 0..1
// Snap out fast, come back slower. The hips + shoulders turn into it and the back foot pivots.
function punchPose(P, n, u) {
  const ext = u < 0.3 ? u / 0.3 : Math.max(0, 1 - (u - 0.3) / 0.7), e = ext * ext * (3 - 2 * ext);
  if (n === 0) { P.arms[0].rotation.x = -1.35 - 0.3 * e; P.arms[0].rotation.z = 0.42 * (1 - e); P.arms[0].rotation.y = -0.25 * (1 - e); P.body.rotation.y = 0.18 + 0.3 * e; P.body.rotation.x = 0.1 + 0.08 * e; P.head.rotation.y = -0.2 * e; }
  else if (n === 1) { P.arms[1].rotation.x = -1.2 - 0.45 * e; P.arms[1].rotation.z = -0.42 * (1 - e); P.arms[1].rotation.y = 0.25 * (1 - e); P.body.rotation.y = 0.18 - 0.85 * e; P.body.rotation.x = 0.1 + 0.15 * e; P.legs[1].rotation.x = 0.3 - 0.2 * e; P.legs[1].rotation.y = -0.6 * e; P.hip.position.y = 0.84 - 0.04 * e; }
  else if (n === 2) { P.arms[0].rotation.x = -1.55; P.arms[0].rotation.z = 1.25 * (1 - e) + 0.15; P.arms[0].rotation.y = -0.3; P.body.rotation.y = 0.65 - 1.25 * e; P.body.rotation.z = -0.1 * e; P.legs[0].rotation.y = 0.5 * e; P.hip.position.y = 0.82; }
  else { const d = u < 0.2 ? u / 0.2 : 1; P.arms[1].rotation.x = -0.45 - 2.4 * e; P.arms[1].rotation.z = -0.15; P.body.rotation.y = -0.35 * e; P.body.rotation.x = 0.25 * (1 - d) - 0.25 * e; P.hip.position.y = 0.78 + 0.22 * e; P.legs[0].rotation.x = -0.25 * e; P.legs[1].rotation.x = 0.1; }
}
// rocked by a hit: the head snaps the way the punch went (jab / cross = straight back, hook = sideways, uppercut = up),
// the body folds and they stumble a step back with their guard knocked open
function flinch(P, k, n = 0) {
  if (n === 2) { P.head.rotation.y = 0.9 * k; P.head.rotation.z = -0.3 * k; P.body.rotation.y = 0.45 * k; P.body.rotation.z = 0.18 * k; }
  else if (n === 3) { P.head.rotation.x = -0.9 * k; P.body.rotation.x = -0.4 * k; P.hip.position.y = 0.9 + 0.08 * k; }
  else { P.head.rotation.x = -0.6 * k; P.body.rotation.x = -0.32 * k; P.head.rotation.y = (n ? 0.25 : -0.25) * k; }
  P.arms[0].rotation.z = 0.8 * k; P.arms[1].rotation.z = -0.8 * k; P.arms[0].rotation.x = -0.5 * k; P.arms[1].rotation.x = -0.3 * k;
  P.legs[0].rotation.x = 0.35 * k; P.legs[1].rotation.x = -0.45 * k;
}
