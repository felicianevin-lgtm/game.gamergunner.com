// MUD VALLEY RP: ✈️ planes of your own + 🚀 the Air Patrol. Buy planes at the Sky High Plane Shop (Crash City air base);
// they wait in YOUR hangar (fly them all you want: no stars). Steal a plane (the apron planes, or a Thunderhawk fighter
// from the Air Patrol hangar) and you get wanted stars: Air Patrol fighter jets scramble and chase you, firing homing
// missiles (turn HARD to shake them). More stars = more jets. Fly a Thunderhawk yourself and you can lock on (hold the
// nose on something) and fire homing missiles (Q or click) at jets, the police helicopter + drones, cop cars and towers.
// Used by main.js. Saved: S.hangar = [{ id, paint }].
import * as THREE from "/create/vendor/three.module.js";
import { buildCar, newCar, vehicleById } from "./vehicles.js";
import { groundAt } from "./terrain.js";
import { SFX } from "./sfx.js";
import { S, save, spend, money } from "./save.js";
import { explode } from "./wreck.js";

const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const PLANE_SHOP = [
  { id: "bushplane", price: 60000, pitch: "Slow, steady and super easy to fly. Lands almost anywhere." },
  { id: "jumbo", price: 180000, pitch: "The biggest plane in the valley. Needs the WHOLE runway." },
  { id: "fighter", price: 350000, pitch: "Crazy fast, with homing missiles (Q / click). Lock on and FIRE!" },
];
const PAINT_PICKS = [0x8a96a4, 0xd0302a, 0x2a6ad8, 0xffc21a, 0x1a1a1e, 0xf4f4f4, 0x3aa04a, 0xff5ad8];
// where your planes park (inside your hangar; the jumbo waits at the west end of the runway, it's too big for the hangar)
const HOME = { bushplane: { x: 481, z: -809, yaw: Math.PI }, fighter: { x: 459, z: -809, yaw: Math.PI }, jumbo: { x: 430, z: -839, yaw: Math.PI / 2 } };
// the Air Patrol's parked fighters (stealable!)
const PATROL = [{ x: 706, z: -809 }, { x: 734, z: -809 }];
const JETS_FOR = [0, 1, 2, 3, 4, 6]; // Air Patrol jets chasing you, by wanted stars
const V = new THREE.Vector3(), V2 = new THREE.Vector3();

export class Jets {
  // api: { scene, camera, spawn(s) -> c, mine(), me() -> {x,y,z}, toast(), shake(k), fx, city, crime, home(c) (fix + park),
  //        shotDown(c) (the Air Patrol got you), modal(on), canvas }
  constructor(api) {
    this.api = api; this.slots = []; this.enemies = []; this.missiles = []; this.spawnT = 2; this.fireCd = 0; this.lock = null; this.lockT = 0; this.warnT = 0; this.kills = 0;
    if (!Array.isArray(S.hangar)) S.hangar = [];
    for (const h of S.hangar) this.park(h.id, h.paint, true);
    PATROL.forEach((p, i) => this.addSlot("fighter", 0x5a6a5a, -320 - i, p.x, p.z, Math.PI, { patrol: true }));
    // a model for the enemy jets (copied for each one)
    const t = buildCar({ ...newCar("fighter", -399), paint: 0x4a5a4a }); if (t.gearGrp) t.gearGrp.visible = false; for (const w of t.wheels || []) if (w.pivot) w.pivot.visible = false;
    if (t.rider) t.rider.root.visible = true; this.tpl = t.root; this.tplFlame = t.jetFlame;
    // HUD: the lock-on box + the missile warning
    const box = document.createElement("div"); box.style.cssText = "position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border:3px solid #3aff6a;border-radius:6px;pointer-events:none;z-index:25;display:none;box-shadow:0 0 8px #000a";
    const tag = document.createElement("div"); tag.style.cssText = "position:absolute;top:48px;left:50%;transform:translateX(-50%);font:800 12px system-ui;color:#fff;white-space:nowrap;text-shadow:0 1px 3px #000"; box.appendChild(tag);
    document.body.appendChild(box); this.box = box; this.tag = tag;
    const warn = document.createElement("div"); warn.style.cssText = "position:fixed;left:50%;top:18%;transform:translateX(-50%);font:900 26px system-ui;color:#fff;background:#d01a2a;padding:6px 18px;border-radius:12px;z-index:26;pointer-events:none;display:none";
    warn.textContent = "🚀 MISSILE! TURN HARD!"; document.body.appendChild(warn); this.warn = warn;
    // quick click (no drag) = fire, when you fly a fighter
    let down = null;
    addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0 && e.target.tagName === "CANVAS") down = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
    addEventListener("pointerup", (e) => { if (!down || e.pointerType !== "mouse") return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y), q = performance.now() - down.t; down = null; if (d < 6 && q < 260) this.fire(); }, true);
  }
  // ------------------------------------------------------------ your planes + the Air Patrol's parked ones
  addSlot(id, paint, uid, x, z, yaw, extra = {}) {
    const s = newCar(id, uid); Object.assign(s, { paint, x, z, yaw });
    const sl = { id, paint, x, z, yaw, awayT: 0, ...extra }, c = this.api.spawn(s); c.airport = sl; sl.c = c; this.slots.push(sl); return sl;
  }
  park(id, paint) { const h = HOME[id]; return this.addSlot(id, paint, -300 - ["bushplane", "jumbo", "fighter"].indexOf(id), h.x, h.z, h.yaw, { owned: true }); }
  owns(id) { return S.hangar.some((h) => h.id === id); }
  buy(id, paint) {
    const it = PLANE_SHOP.find((p) => p.id === id); if (!it || this.owns(id)) return false;
    if (!spend(it.price)) { SFX.nope(); this.api.toast("Not enough money", "The " + vehicleById(id).name + " costs " + money(it.price) + ".", "warn", 2600); return false; }
    S.hangar.push({ id, paint }); save(); this.park(id, paint); SFX.cash && SFX.cash();
    this.api.toast("✈️ You bought the " + vehicleById(id).name + "!", id === "jumbo" ? "It’s waiting at the west end of the runway." : "It’s parked in YOUR HANGAR, right next door.", "good", 4200); this.api.bumpMoney && this.api.bumpMoney();
    return true;
  }
  repaint(id, paint) {
    const h = S.hangar.find((q) => q.id === id), sl = this.slots.find((q) => q.owned && q.id === id); if (!h || !sl) return;
    if (sl.c === this.api.mine()) { SFX.nope(); return; }
    h.paint = paint; save(); this.api.remove(sl.c); this.slots.splice(this.slots.indexOf(sl), 1); this.park(id, paint);
  }
  bringBack(id) { const sl = this.slots.find((q) => q.owned && q.id === id); if (sl && sl.c !== this.api.mine()) { this.sendHome(sl); SFX.click(); this.api.toast("🛠️ Your " + vehicleById(id).name + " is fixed up and parked", "", "good", 2200); } }
  home(c) { const sl = c.airport; return Math.hypot(c.b.x - sl.x, c.b.z - sl.z) < 4; }
  sendHome(sl) {
    const c = sl.c, b = c.b; this.api.reset(c);
    Object.assign(b, { x: sl.x, z: sl.z, yaw: sl.yaw, vx: 0, vz: 0, vy: 0, spd: 0, air: false, pitch: 0, roll: 0, flipped: false, yawRate: 0, gear: 1, gearK: 1 });
    b.y = groundAt(sl.x, sl.z); sl.awayT = 0;
  }
  // stealing: what the stars are for this one (main.js enterCar)
  stealStars(c) { return c.airport && c.airport.owned ? 0 : c.s.id === "fighter" ? 3 : c.s.id === "jumbo" ? 2 : 1; }
  // ------------------------------------------------------------ the shop + hangar screens
  menu(kind) {
    this.close(); this.api.modal(true);
    const el = document.createElement("div"); this.el = el;
    el.style.cssText = "position:fixed;inset:0;background:#0009;z-index:60;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif";
    const card = document.createElement("div"); card.style.cssText = "background:#1d2330;color:#fff;border-radius:18px;padding:18px 22px;width:min(560px,92vw);max-height:86vh;overflow:auto;box-shadow:0 10px 40px #000a;border:3px solid " + (kind === "shop" ? "#ffd23a" : "#6ad0ff");
    el.appendChild(card); document.body.appendChild(el);
    const draw = () => {
      card.innerHTML = "";
      const h = document.createElement("div"); h.style.cssText = "font:900 24px system-ui;margin-bottom:4px"; h.textContent = kind === "shop" ? "✈️ Sky High Plane Shop" : "🛩️ Your Hangar"; card.appendChild(h);
      const sub = document.createElement("div"); sub.style.cssText = "opacity:.8;margin-bottom:12px"; sub.textContent = kind === "shop" ? "You have " + money(S.money) + ". Planes you buy are yours to fly: no wanted stars!" : S.hangar.length ? "Your planes. Walk up to one and press F to fly it." : "No planes yet! Buy one at the Sky High Plane Shop next door."; card.appendChild(sub);
      for (const it of PLANE_SHOP) {
        const own = this.owns(it.id); if (kind === "hangar" && !own) continue;
        const v = vehicleById(it.id), row = document.createElement("div"); row.style.cssText = "background:#2a3242;border-radius:12px;padding:10px 12px;margin:8px 0";
        row.innerHTML = `<div style="font:800 18px system-ui">${it.id === "fighter" ? "🚀" : it.id === "jumbo" ? "✈️" : "🛩️"} ${v.name}</div><div style="opacity:.8;font-size:14px;margin:2px 0 8px">${it.pitch}</div>`;
        const sw = document.createElement("div"); sw.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center";
        const cur = own ? S.hangar.find((q) => q.id === it.id).paint : (this.pick && this.pick[it.id]) ?? v.color;
        for (const p of PAINT_PICKS) {
          const b = document.createElement("button"); b.style.cssText = `width:26px;height:26px;border-radius:50%;border:3px solid ${p === cur ? "#fff" : "#0000"};background:#${p.toString(16).padStart(6, "0")};cursor:pointer`;
          b.onclick = () => { if (own) this.repaint(it.id, p); else { this.pick = this.pick || {}; this.pick[it.id] = p; } SFX.click(); draw(); }; sw.appendChild(b);
        }
        const go = document.createElement("button"); go.style.cssText = "margin-left:auto;font:800 15px system-ui;padding:8px 14px;border-radius:10px;border:0;cursor:pointer;color:#111;background:" + (own ? "#6ad0ff" : S.money >= it.price ? "#3aff6a" : "#8a8f99");
        go.textContent = own ? (kind === "shop" ? "✔ Yours (in your hangar)" : "🛠️ Fix up + park it") : "Buy " + money(it.price);
        go.onclick = () => { if (own) { if (kind === "hangar") this.bringBack(it.id); return; } if (this.buy(it.id, cur)) draw(); };
        sw.appendChild(go); row.appendChild(sw); card.appendChild(row);
      }
      const x = document.createElement("button"); x.textContent = "Close"; x.style.cssText = "margin-top:10px;width:100%;font:800 16px system-ui;padding:10px;border-radius:12px;border:0;background:#444c5c;color:#fff;cursor:pointer";
      x.onclick = () => this.close(); card.appendChild(x);
    };
    draw(); SFX.click();
    el.addEventListener("pointerdown", (e) => { if (e.target === el) this.close(); });
    this.onKey = (e) => { if (e.code === "Escape") this.close(); }; addEventListener("keydown", this.onKey);
  }
  close() { if (!this.el) return; this.el.remove(); this.el = null; removeEventListener("keydown", this.onKey); this.api.modal(false); }
  // ------------------------------------------------------------ every step
  update(dt) {
    const me = this.api.me(), my = this.api.mine(), crime = this.api.crime;
    // planes that flew off go back home once you're far away
    for (const sl of this.slots) {
      const c = sl.c; if (!c) continue;
      if (c === my || this.home(c)) { sl.awayT = 0; continue; }
      sl.awayT += dt; const far = Math.hypot(me.x - c.b.x, me.z - c.b.z) > 220;
      if ((far && sl.awayT > 40) || (c.wreck && c.wreck.t > 22 && far) || sl.awayT > 600) this.sendHome(sl);
    }
    // your jet's afterburner
    if (my && my.m.jetFlame) { const k = clamp((my.b.spd || 0) / 60, 0, 1); my.m.jetFlame.visible = k > 0.15; my.m.jetFlame.scale.set(0.6 + k * 0.5, 0.4 + k * (0.8 + Math.random() * 0.5), 0.6 + k * 0.5); }
    // ---- the Air Patrol: how many jets should be up?
    const flying = my && my.m.plane && !my.wreck, wanted = S.role === "cop" ? 0 : S.wanted || 0;
    const want = flying || this.enemies.some((e) => !e.leaving && !e.down) ? JETS_FOR[wanted] : 0;
    const up = this.enemies.filter((e) => !e.leaving && !e.down).length;
    this.spawnT -= dt;
    if (up < want && flying && this.spawnT <= 0) { this.spawnT = 3.5; this.spawnJet(me); if (up === 0) { SFX.siren && SFX.siren(); this.api.toast("🚨✈️ AIR PATROL SCRAMBLED!", "Fighter jets are coming for you! Turn hard when a missile comes!", "warn", 3800); } }
    if (up > want) { for (const e of this.enemies) if (!e.leaving && !e.down && this.enemies.filter((q) => !q.leaving && !q.down).length > want) e.leaving = true; }
    this.warnT = Math.max(0, this.warnT - dt);
    for (const e of this.enemies.slice()) this.stepJet(e, dt, me, my);
    // jets close by can see you: you can't lose your stars while they're on your tail (shoot them down or outrun them!)
    if (wanted && this.enemies.some((e) => !e.leaving && !e.down && Math.hypot(e.x - me.x, e.z - me.z) < 700)) crime.jetSee = crime.t + 0.5;
    // ---- your missiles: lock on + fire
    this.fireCd -= dt;
    const fighter = my && my.s.id === "fighter" && !my.wreck;
    if (fighter) this.aim(my, dt); else { this.lock = null; this.box.style.display = "none"; }
    let incoming = false;
    for (const m of this.missiles.slice()) { this.stepMissile(m, dt, my); if (m.enemy && m.target === "you") incoming = true; }
    this.warn.style.display = incoming && flying ? "block" : "none";
  }
  // ------------------------------------------------------------ Air Patrol jets
  spawnJet(me) {
    const a = Math.random() * 6.283, d = rnd(500, 700), m = this.tpl.clone(true); this.api.scene.add(m);
    const flame = m.getObjectByProperty("geometry", this.tplFlame.geometry);
    const e = { m, flame, x: me.x + Math.cos(a) * d, z: me.z + Math.sin(a) * d, y: Math.max(me.y + 60, groundAt(me.x, me.z) + 120), fwd: new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)), spd: 100, hp: 2, fireT: rnd(4, 7), roll: 0, leaving: false, down: false, t: 0 };
    this.enemies.push(e); return e;
  }
  stepJet(e, dt, me, my) {
    e.t += dt; const g = groundAt(e.x, e.z);
    if (e.down) { // shot down: smoking, spinning, falling
      e.fwd.y = Math.max(-0.9, e.fwd.y - dt * 0.6); e.fwd.normalize(); e.roll += dt * 6;
      e.x += e.fwd.x * e.spd * dt; e.y += e.fwd.y * e.spd * dt; e.z += e.fwd.z * e.spd * dt;
      if (Math.random() < 0.7) this.api.fx.puff(e.x, e.y, e.z, 0, 2, 0, 1.6, 0x2a2a2a, 2.5, 3);
      if (e.y <= g + 1 || e.t > 25) { explode(e.x, Math.max(g, e.y), e.z, 2.2); this.api.city && this.api.city.impact(e.x, Math.max(g, e.y), e.z, 30, "crash"); this.near(e.x, e.z, 1); this.kill(e); return; }
    } else {
      // chase: aim a little ahead of you (or circle overhead when you're on the ground)
      let tx, ty, tz;
      if (e.leaving) { tx = e.x + e.fwd.x * 100; tz = e.z + e.fwd.z * 100; ty = e.y + 40; if (e.t > 900 || Math.hypot(e.x - me.x, e.z - me.z) > 1400) { this.kill(e); return; } }
      else if (e.breakT > 0) { // (zoomed past you: swing wide, then come back around for another run)
        e.breakT -= dt; tx = e.x + e.fwd.x * 200 + e.side * e.fwd.z * 160; tz = e.z + e.fwd.z * 200 - e.side * e.fwd.x * 160; ty = e.y + 30;
      }
      else if (my && my.m.plane && my.b.air) {
        const b = my.b, lead = 1.2; tx = b.x + (b.vx || 0) * lead; ty = b.y + (b.vy || 0) * lead; tz = b.z + (b.vz || 0) * lead;
        if (Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z) < 85) { e.breakT = rnd(3, 5); e.side = Math.random() < 0.5 ? -1 : 1; }
      }
      else { const a = e.t * 0.35 + e.spd; tx = me.x + Math.cos(a) * 160; tz = me.z + Math.sin(a) * 160; ty = groundAt(me.x, me.z) + 150; }
      ty = Math.max(ty, g + 25);
      V.set(tx - e.x, ty - e.y, tz - e.z); const dist = V.length(); V.normalize();
      const turn = 0.95 * dt, before = Math.atan2(e.fwd.x, e.fwd.z);
      e.fwd.lerp(V, Math.min(1, turn * 1.4)).normalize();
      if (e.y < g + 25) { e.fwd.y = Math.max(e.fwd.y, 0.35); e.fwd.normalize(); } // (pull up!)
      let yr = Math.atan2(e.fwd.x, e.fwd.z) - before; yr = Math.atan2(Math.sin(yr), Math.cos(yr)); e.roll += (clamp(-yr / dt * 0.9, -1.2, 1.2) - e.roll) * Math.min(1, dt * 3);
      const close = my && my.b.air ? Math.hypot(my.b.x - e.x, my.b.z - e.z) : 1e9;
      e.spd += ((e.breakT > 0 ? 135 : close < 220 ? 100 : 130) - e.spd) * Math.min(1, dt * 0.8);
      e.x += e.fwd.x * e.spd * dt; e.y += e.fwd.y * e.spd * dt; e.z += e.fwd.z * e.spd * dt;
      // fire a missile when you're in front of it
      e.fireT -= dt;
      if (!e.leaving && my && my.m.plane && my.b.air && !my.wreck && e.fireT <= 0 && dist < 520 && dist > 60) {
        V2.set(my.b.x - e.x, my.b.y - e.y, my.b.z - e.z).normalize();
        if (V2.dot(e.fwd) > 0.82) { e.fireT = rnd(5.5, 8.5) / (1 + (S.wanted || 0) * 0.08); this.launch(e.x + e.fwd.x * 6, e.y - 1, e.z + e.fwd.z * 6, e.fwd, "you", true); SFX.missile && SFX.missile(); }
      }
    }
    e.m.position.set(e.x, e.y, e.z); e.m.lookAt(e.x + e.fwd.x, e.y + e.fwd.y, e.z + e.fwd.z); e.m.rotateZ(e.roll);
    if (e.flame) { e.flame.visible = true; e.flame.scale.set(1, 0.8 + Math.random() * 0.6, 1); }
    if (!e.byT || e.t > e.byT) { const d = Math.hypot(e.x - me.x, e.y - (me.y || 0), e.z - me.z); if (d < 90 && !e.down) { e.byT = e.t + 6; SFX.jetby && SFX.jetby(); } }
  }
  kill(e) { this.api.scene.remove(e.m); this.enemies.splice(this.enemies.indexOf(e), 1); }
  near(x, z, k) { const me = this.api.me(), d = Math.hypot(me.x - x, me.z - z); if (d < 200) this.api.shake(k * (1 - d / 200)); }
  // ------------------------------------------------------------ missiles
  launch(x, y, z, dir, target, enemy) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 8), new THREE.MeshLambertMaterial({ color: enemy ? 0xd0d4d8 : 0xffffff }));
    body.rotation.x = Math.PI / 2; g.add(body); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 8), new THREE.MeshLambertMaterial({ color: 0xd01a2a })); tip.rotation.x = Math.PI / 2; tip.position.z = 1.0; g.add(tip);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 8), new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.9 })); fl.rotation.x = -Math.PI / 2; fl.position.z = -1.2; g.add(fl);
    g.position.set(x, y, z); this.api.scene.add(g);
    const m = { g, fl, x, y, z, dir: dir.clone().normalize(), spd: enemy ? 170 : 185, turn: enemy ? 1.2 : 3.2, life: enemy ? 8 : 6, target, enemy, t: 0 };
    this.missiles.push(m); return m;
  }
  targetPos(t, my) {
    if (t === "you") return my && my.b.air && !my.wreck ? { x: my.b.x, y: my.b.y + 1, z: my.b.z } : null;
    if (!t) return null;
    if (t.kind === "jet") return t.ref.down || !this.enemies.includes(t.ref) ? null : { x: t.ref.x, y: t.ref.y, z: t.ref.z };
    if (t.kind === "tower") return t.ref.state === "ok" ? { x: t.x, y: t.y, z: t.z } : null;
    const r = t.ref; if (t.kind === "cop") return this.api.crime.cops.includes(r) ? { x: r.b.x, y: r.b.y + 1, z: r.b.z } : null;
    if (t.kind === "drone") return r.dead ? null : { x: r.x, y: r.y - 1.8, z: r.z };
    if (t.kind === "heli") return r.dead || r.leaving ? null : { x: r.x, y: r.y - 2.5, z: r.z };
    return null;
  }
  stepMissile(m, dt, my) {
    m.t += dt; const p = this.targetPos(m.target, my);
    if (p) { V.set(p.x - m.x, p.y - m.y, p.z - m.z); const d = V.length(); V.normalize(); m.dir.lerp(V, Math.min(1, m.turn * dt)).normalize(); if (d < (m.target === "you" ? 5 : 6)) return this.boom(m, p, true); }
    m.x += m.dir.x * m.spd * dt; m.y += m.dir.y * m.spd * dt; m.z += m.dir.z * m.spd * dt;
    m.g.position.set(m.x, m.y, m.z); m.g.lookAt(m.x + m.dir.x, m.y + m.dir.y, m.z + m.dir.z); m.fl.scale.y = 0.7 + Math.random() * 0.7;
    if (Math.random() < 0.8) this.api.fx.puff(m.x - m.dir.x * 1.5, m.y, m.z - m.dir.z * 1.5, 0, 0.4, 0, 0.55, 0xdcdcdc, 1.4, 2.5);
    const g = groundAt(m.x, m.z), hitTower = !m.enemy && this.api.city ? this.api.city.towerAt(m.x, m.y, m.z, 0.5) : null;
    if (m.y <= g + 0.3 || hitTower) return this.boom(m, { x: m.x, y: Math.max(g, m.y), z: m.z }, false);
    if (m.t > m.life) { if (m.target === "you" && my && my.b.air) { SFX.click && SFX.click(); } this.remove(m); explode(m.x, m.y, m.z, 0.6); }
  }
  remove(m) { this.api.scene.remove(m.g); const i = this.missiles.indexOf(m); if (i >= 0) this.missiles.splice(i, 1); }
  boom(m, p, direct) {
    this.remove(m); explode(p.x, p.y, p.z, 1.4); this.near(p.x, p.z, 0.8);
    if (this.api.city) this.api.city.impact(p.x, p.y, p.z, 16, "missile");
    if (!direct) return;
    const t = m.target, my = this.api.mine();
    if (t === "you") { if (my && my.b.air && !my.wreck) this.api.shotDown(my); return; }
    if (t.kind === "jet") { const e = t.ref; e.hp -= 2; if (e.hp <= 0 && !e.down) { e.down = true; e.t = 0; this.kills++; SFX.crash && SFX.crash(8); this.api.toast("💥✈️ AIR PATROL JET DOWN!", "That’s " + this.kills + "! (More are coming...)", "good", 2400); this.api.city && this.api.city.cheer(e.x, e.z, 1, 4); } }
    else if (t.kind === "cop") { const c = t.ref, cr = this.api.crime; explode(c.b.x, c.b.y, c.b.z, 1.2); cr.removeCop(c); cr.setWanted(Math.min(5, (S.wanted || 0) + 1)); }
    else if (t.kind === "drone" || t.kind === "heli") { const air = this.api.crime.air; for (let i = 0; i < 4; i++) air.hit(t, { splash: true }); }
  }
  // ------------------------------------------------------------ your fighter: lock on (keep your nose on it) + fire
  targets() {
    const out = [], cr = this.api.crime;
    for (const e of this.enemies) if (!e.down && !e.leaving) out.push({ kind: "jet", ref: e, x: e.x, y: e.y, z: e.z, name: "AIR PATROL JET" });
    for (const t of cr.air.targets()) if (t.kind !== "footcop") out.push({ ...t, name: t.kind === "heli" ? "POLICE HELICOPTER" : "POLICE DRONE" });
    for (const c of cr.cops) out.push({ kind: "cop", ref: c, x: c.b.x, y: c.b.y + 1, z: c.b.z, name: "COP CAR" });
    if (this.api.city) for (const t of this.api.city.targets()) out.push({ kind: "tower", ref: t.ref || t, x: t.x, y: t.y, z: t.z, name: "TOWER" });
    return out;
  }
  aim(my, dt) {
    const b = my.b, fwd = V2.set(Math.sin(b.yaw) * Math.cos(b.pitch || 0), Math.sin(b.pitch || 0), Math.cos(b.yaw) * Math.cos(b.pitch || 0)).normalize();
    let best = null, bs = 0.9;
    for (const t of this.targets()) {
      V.set(t.x - b.x, t.y - b.y, t.z - b.z); const d = V.length(); if (d < 25 || d > (t.kind === "tower" ? 900 : 750)) continue;
      const c = V.normalize().dot(fwd) - (t.kind === "tower" ? 0.02 : 0); if (c > bs) { bs = c; best = t; }
    }
    if (best && this.lock && this.lock.ref === best.ref) { this.lockT += dt; this.lock = best; }
    else { this.lock = best; this.lockT = 0; if (best) SFX.lock && SFX.lock(); }
    if (this.lock && this.lockT >= 0.6 && !this.lock.locked) { this.lock.locked = true; SFX.locked && SFX.locked(); }
    if (this.lock && this.lockT >= 0.6) this.lock.locked = true;
    // the box on screen
    if (!this.lock) { this.box.style.display = "none"; return; }
    V.set(this.lock.x, this.lock.y, this.lock.z).project(this.api.camera);
    if (V.z > 1) { this.box.style.display = "none"; return; }
    const lk = this.lockT >= 0.6;
    this.box.style.display = "block"; this.box.style.left = ((V.x + 1) / 2) * innerWidth + "px"; this.box.style.top = ((1 - V.y) / 2) * innerHeight + "px";
    this.box.style.borderColor = lk ? "#ff2a3a" : "#3aff6a"; this.box.style.transform = lk ? "rotate(45deg)" : "none"; this.tag.style.transform = lk ? "translateX(-50%) rotate(-45deg)" : "translateX(-50%)";
    this.tag.textContent = (lk ? "🔒 " : "") + this.lock.name;
  }
  // Q / click in a fighter. Returns true when you're in one (so Q doesn't do anything else)
  fire() {
    const my = this.api.mine(); if (!my || my.s.id !== "fighter" || my.wreck) return false;
    if (this.fireCd > 0) return true; this.fireCd = 0.55; this.side = -(this.side || 1);
    const b = my.b, fwd = new THREE.Vector3(Math.sin(b.yaw) * Math.cos(b.pitch || 0), Math.sin(b.pitch || 0), Math.cos(b.yaw) * Math.cos(b.pitch || 0)).normalize();
    const sx = Math.cos(b.yaw) * this.side * 2.5, sz = -Math.sin(b.yaw) * this.side * 2.5;
    const target = this.lock && this.lockT >= 0.6 ? { ...this.lock } : null;
    const m = this.launch(b.x + sx + fwd.x * 3, b.y + 0.8, b.z + sz + fwd.z * 3, fwd, target, false); m.spd += Math.max(0, b.spd || 0) * 0.6;
    SFX.missile && SFX.missile(); return true;
  }
  info() { return { slots: this.slots.map((s) => s.id + (s.owned ? "*" : s.patrol ? "!" : "")).join(","), enemies: this.enemies.length, down: this.enemies.filter((e) => e.down).length, missiles: this.missiles.length, lock: this.lock ? this.lock.name + (this.lockT >= 0.6 ? " LOCKED" : "") : null, kills: this.kills, hangar: S.hangar.map((h) => h.id).join(",") }; }
}
