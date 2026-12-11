// MUD VALLEY RP (game.gamergunner.com/mudvalley/): a 3D open-world driving role-playing game.
// Drive on roads and muddy trails, do jobs for money, buy rides at the dealership, customize them, tow trailers,
// buy houses and win races. Progress is saved in this browser. Test hook: window.MV (see the bottom). ?thumb draws the thumbnail.
// Files: layout.js (the map plan), terrain.js (the ground), build.js + world.js (buildings, trees, the valley),
// vehicles.js (rides + models), physics.js (driving + walking), trailer.js, character.js (people), jobs.js, races.js,
// save.js, hud.js (on-screen info + maps), menus.js (shop screens), input.js (controls), sfx.js (sounds), fx.js (mud + dust),
// crime.js (robber + cop careers, blasters, wanted stars, jail), fishing.js (rods, casting, reeling, fish).
import * as THREE from "/create/vendor/three.module.js";
import { buildWorld, makeSky, animateWorld, recolorMarker, makeMarker, MARINA } from "./world.js";
import { groundAt, mapCanvas, PATHS, SURF, nearestRoad, waterDepth, speedLimitAt, mudDepthAt } from "./terrain.js";
import { PLACES, HOUSES, WATER_Y, EDGE } from "./layout.js";
import { vehicleById, buildCar, applyLook, animateCar, newCar, brokenCar, PAINTS, loadBikeModel, BEDS, FLATBED_PRICE, SUSP, BED_LENS, bedOf, modCode, carFromCode, canSnorkel, VEHICLES, rustOf } from "./vehicles.js";
import { makeBody, stepCar, placeModel, unflip, retune, makeWalker, stepWalker, bumpPair, speedOf, setPlatforms } from "./physics.js";
import { buildTrailer, trailerById, makeTrailer, stepTrailer, hitchPoint, goosePoint, couplerPoint, freeSlots, loadOnto, cargoBoxes, makeTowable, trailerBack, stepDoor, RV_DOOR } from "./trailer.js";
import { makePerson, LOOKS, lookFor, makeRod, makeBlaster, makeTaser, setOutfit } from "./character.js";
import { Crime, ROB_SPOTS, blasterById, STUN_BLASTER, rankOf } from "./crime.js";
import { Fishing, rodById } from "./fishing.js";
import { Heist } from "./heist.js";
import { NPCs } from "./npcs.js";
import { Drops, PARTS, partById, addPart, have, SHIP_FEE } from "./parts.js";
import { RELAY, account } from "/create/js/net.js";
import { Interiors, buildingById, JAIL_SPOT, POCKET, rvBuilding } from "./interiors.js";
import { MP } from "./mp.js";
import { Camp, campItem, campModel, CAMP_MAX } from "./camp.js";
import { Traffic } from "./traffic.js";
import { FX } from "./fx.js";
import { SFX, audio, setMuted, engine } from "./sfx.js";
import { S, save, uid, slots, pay, spend, money, wipe, saveOwner } from "./save.js";
import { Jobs } from "./jobs.js";
import { Race, raceById } from "./races.js";
import { signTex, GARAGE_DOORS } from "./build.js";
import { pushOut } from "./colliders.js";
import * as H from "./hud.js";
import * as IN from "./input.js";
import { initMenus, UI, checkDev } from "./menus.js";
import { Extras, TRICKS, todOffset } from "./extras.js";
import { GFX, Ultra, fixNormals } from "./gfx.js";
import { isPlane, stepPlane, buildAirport, animateAirport, Airfield } from "./flight.js";
import { City } from "./city.js";
import { Crash } from "./crash.js";
import { Brawl } from "./brawl.js";
import { Jets } from "./jets.js";
import { Rumble, strMult } from "./rumble.js";
import { lbTick, lbWheelie } from "./lb.js";
import { initWreck, crashPts, stageOf, dress, burnFx, charModel, explode, updateBooms, deathScreen, deathTimer, hideDeath, DMG, STAGE_DMG } from "./wreck.js";

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const THUMB = Q.has("thumb"), TEST = Q.has("test");
const DT = 1 / 60;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------------------------------------------------------------- 3D setup
const canvas = $("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: TEST || THUMB });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.3, 900);
// graphics: 0 = Low, 1 = Medium, 2 = Good, 3 = Ultra (Settings → Graphics). Until you pick one, the game picks + lowers it if it gets choppy.
let quality = Q.has("low") ? 0 : Q.has("ultra") ? 3 : S.gfx ?? (IN.touch ? 1 : 2), ultra = null;
function resize() {
  const L = GFX[quality], dpr = L.dpr < 1 ? L.dpr : Math.min(devicePixelRatio || 1, L.dpr);
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
function setGfx(lv) {
  quality = lv; const L = GFX[lv];
  if (lv === 3 && !ultra) ultra = new Ultra(renderer);
  if (lv !== 3 && ultra) { ultra.dispose(); ultra = null; }
  resize();
  const type = lv >= 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (renderer.shadowMap.enabled !== !!L.shadow || renderer.shadowMap.type !== type) {
    renderer.shadowMap.enabled = !!L.shadow; renderer.shadowMap.type = type;
    scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); // (redo the shaders with or without shadows)
  }
  sky.setShadow(L.shadow, L.box); sky.setHDR(lv === 3);
  extras.grass.setLevel(L.grassR, L.blades);
}
addEventListener("resize", resize); resize();
if (IN.touch) document.body.classList.add("touch");

// ---------------------------------------------------------------- game state
const G = {
  mode: "play", // play | side (shop screens) | modal | map | race | thumb
  time: 0, CARS: new Map(), TRS: new Map(), me: null, race: null, tow: null, waypoint: null, panel: null, preview: null,
  shake: 0, hint: null, hintT: 0, siren: false, hold: null, lockWalk: false, aimT: 0, deepT: 0, rescueT: 0,
  // fast travel to your home (from the phone)
  goHome(h) { if (crime.noTeleport()) return; const yaw = h.yaw + Math.PI, f = freeSpot(h.garage.x, h.garage.z, yaw, mine() ? mine().m.len : 2); teleportMe(f.x, f.z, yaw); SFX.phone(); H.toast("Home sweet home!", h.name, "good"); },
};
let sky, world, fx, jobs, crime, fishing, interiors, mp, heist, npcs, drops, camp, traffic, extras, airfield, city, crash, brawl, jets, rumble;
const cam = { yaw: Math.PI, pitch: 0.3, zoom: 1, x: 0, y: 5, z: 0, tx: 0, ty: 0, tz: 0, snap: true };

// ---------------------------------------------------------------- your vehicles + trailers in the world
function spawnCar(s) {
  const m = buildCar(s); scene.add(m.root); if (m.rider) m.rider.root.visible = false; // (nobody sits in a parked ride)
  const b = makeBody(s, m);
  const c = { s, m, b, on: null };
  settle(b);
  G.CARS.set(s.uid, c);
  return c;
}
function settle(b) { // let a parked vehicle sit nicely on the ground
  if (b.t.boat) { for (let i = 0; i < 3; i++) stepCar(b, { thr: 0, steer: 0, hand: true }, 0.5); b.vx = b.vz = b.vy = 0; b.yawRate = 0; placeModel(b); return; } // (boats float)
  b.y = groundAt(b.x, b.z); b.air = false;
  for (let i = 0; i < 8; i++) { stepCar(b, { thr: 0, steer: 0, hand: true }, DT); b.vx = b.vz = b.vy = 0; }
  b.susp = 0; b.suspV = 0; placeModel(b);
}
function spawnTrailer(s) { const t = makeTrailer(s, scene); G.TRS.set(s.uid, t); return t; }
const sizeOf = (c) => vehicleById(c.s.id).size;
const towOf = (c) => vehicleById(c.s.id).tow;
const mine = () => G.me.car;
const body = () => (G.me.car ? G.me.car.b : null);
const myTrailer = () => { const c = mine(); if (!c) return null; for (const t of G.TRS.values()) if (t.hitched === c.b) return t; return null; };
function carCircles(b) {
  const len = b.model.len, wid = b.model.wid, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  if (len <= 3) return [{ x: b.x, z: b.z, r: Math.max(len, wid) * 0.45 }];
  return [{ x: b.x + fx * len * 0.26, z: b.z + fz * len * 0.26, r: wid * 0.52 }, { x: b.x - fx * len * 0.26, z: b.z - fz * len * 0.26, r: wid * 0.52 }];
}
// a free spot to put a vehicle (not on top of another one)
function freeSpot(x, z, yaw, len = 5) {
  const sx = Math.cos(yaw), sz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
  for (const [a, b] of [[0, 0], [4.5, 0], [-4.5, 0], [9, 0], [-9, 0], [0, -7], [4.5, -7], [-4.5, -7], [0, 7], [13.5, 0], [-13.5, 0], [0, -14]]) {
    const px = x + sx * a + fx * b, pz = z + sz * a + fz * b;
    let bad = false;
    for (const c of G.CARS.values()) if (!c.on && c !== mine() && Math.hypot(c.b.x - px, c.b.z - pz) < len / 2 + c.m.len / 2 + 0.5) bad = true;
    for (const t of G.TRS.values()) if (Math.hypot(t.x - px, t.z - pz) < len / 2 + 4) bad = true;
    if (pushOut(px, pz, Math.min(2.4, len / 2), groundAt(px, pz) + 0.5).hit > 0.05) bad = true;
    if (!bad) return { x: px, z: pz };
  }
  return { x, z };
}

// a free spot on the water at the marina (for a new boat, or R = "take my boat back to the marina")
function boatSpot() {
  const M = MARINA.boat;
  for (let k = 0; k < 8; k++) { const x = M.x - (k % 4) * 7, z = M.z + Math.floor(k / 4) * 8; if (![...G.CARS.values()].some((c) => c !== mine() && Math.hypot(c.b.x - x, c.b.z - z) < 6)) return { x, z }; }
  return { x: M.x, z: M.z };
}
const isBoat = (c) => !!(c && c.b.t.boat);
// standing on a parked boat's deck (for fishing from your boat): the deck height there, or -Infinity
function boatDeckAt(x, z) {
  let best = -Infinity;
  for (const c of G.CARS.values()) {
    if (!c.b.t.boat || c === mine() || c.on || Math.abs(x - c.b.x) > 5 || Math.abs(z - c.b.z) > 5) continue;
    const dx = x - c.b.x, dz = z - c.b.z, cs = Math.cos(c.b.yaw), sn = Math.sin(c.b.yaw), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
    if (Math.abs(lx) < 1.0 && Math.abs(lz) < 2.9) best = Math.max(best, c.b.y + 0.06 + 0.8);
  }
  return best;
}
// ---------------------------------------------------------------- you
function makeMe() {
  setOutfit(S.outfit);
  const p = makePerson(lookFor(S.role, S.gear.mask)); scene.add(p.root);
  G.me = { p, w: makeWalker(S.px, S.pz), car: null };
  G.me.w.isWalker = true;
}
// ---------------- going inside buildings (E at the front door)
const inside = () => !!(interiors && interiors.cur);
function goInside(bd, spot) {
  if (mine()) exitCar();
  if (fishing.busy) fishing.cancel();
  const p = interiors.enter(bd, spot), w = G.me.w;
  w.x = p.x; w.z = p.z; w.y = 0; w.vx = w.vz = w.vy = 0; w.air = false; w.yaw = p.yaw; cam.yaw = p.yaw; cam.pitch = 0.32; cam.snap = true;
  SFX.door(); H.flash("#000"); if (S.equip !== "blaster") G.me.p.hold(null); // (you put your stuff away inside: only a blaster stays out)
}
function goOutside() {
  const p = interiors.leaveRoom(); if (!p) return;
  const w = G.me.w; w.x = p.x; w.z = p.z; w.y = groundAt(p.x, p.z); w.vx = w.vz = 0; w.yaw = p.yaw; cam.yaw = p.yaw; cam.snap = true;
  SFX.door(); H.flash("#fff"); applyItem();
}
// where you are on the map (inside a building = at its front door)
function mapPos() { const c = mine(), b = c ? c.b : G.me.w; if (inside()) { const bd = interiors.cur.bd; return { x: bd.dx, y: groundAt(bd.dx, bd.dz), z: bd.dz, vx: 0, vz: 0, yaw: bd.out }; } return b; }
const MENUS = { clothes: () => UI.clothes(), camp: () => UI.camp(), pawn: () => UI.pawn(), dealer: () => UI.dealer(), jobs: () => UI.jobs(), gear: () => UI.gear(), blasters: () => UI.blasters(), bait: () => UI.bait(), police: () => UI.police(), hideout: () => UI.hideout() };
function insideActions(out) {
  const R = interiors.cur, w = G.me.w, l = interiors.local(w), bd = R.bd;
  if (itemsOwned().includes("blaster")) out.Q = { text: "Shoot", fn: useItem };
  if (l.z > bd.d / 2 - 1.7 && Math.abs(l.x) < 1.5) { out.E = { text: "Leave " + bd.name, fn: goOutside }; return out; }
  out.E = crime.robAction({ x: l.x, z: l.z, room: bd.id }) || heist.action(l);
  if (out.E) return out;
  for (const sp of R.spots) {
    if (Math.hypot(sp.x - l.x, sp.z - l.z) > sp.r) continue;
    if (sp.act === "menu") out.E = { text: { dealer: "Talk to the sales clerk (buy rides)", jobs: "Look at the Job Board", gear: "Shop for robber gear", blasters: "Shop for guns", bait: "Buy rods + sell your fish", police: "Talk to the desk sergeant", pawn: "Sell stuff to the pawn broker 💰", camp: "Shop for tents + camping gear ⛺", clothes: "Try on clothes 👕", hideout: "Look at the secret map (stash loot)" }[bd.menu] || "Talk", fn: MENUS[bd.menu] };
    else if (sp.act === "chat") out.E = { text: "Say hi to the " + (bd.keeper || "neighbor").toLowerCase(), fn: () => { SFX.phone(); H.toast("“" + (sp.say || "Hi there! Welcome to " + bd.name + "!") + "”", bd.keeper || "", "", 3200); } };
    else if (sp.act === "snack") out.E = { text: "Buy a snack ($5)", fn: () => { if (spend(5)) { SFX.cash(); H.bumpMoney(); H.toast("Yum! 🍪", "That hit the spot.", "good", 1800); save(); } else SFX.nope(); } };
    else if (sp.act === "snack") out.E = { text: "Grab a snack from the fridge", fn: () => { SFX.phone(); H.toast(["🥪 Yum, a sandwich!", "🧃 A juice box!", "🍎 A crunchy apple!", "🌭 A cold hot dog... still good!"][Math.floor(Math.random() * 4)], "", "good", 2000); } };
    else if (sp.act === "sleep") out.E = { text: !bd.house || S.houses.includes(bd.house.id) ? "Take a nap" : "Test the bed", fn: () => { H.flash("#000"); SFX.phone(); H.toast("Zzz... good morning!", "Nothing beats a nap.", "good", 2400); } };
    else if (sp.act === "tour") out.E = { text: "Buy this house (" + money(bd.house.price) + ")", fn: () => UI.house(bd.house) };
    if (out.E) break;
  }
  if (!out.E && bd.kind === "home" && bd.house && !S.houses.includes(bd.house.id)) G.hint = G.hint || null;
  return out;
}
// ---------------- things you hold (X switches: empty hands -> blaster -> fishing rod -> spike strips)
const itemModels = {};
function itemsOwned() {
  const L = ["none"];
  if (S.blaster || S.role === "cop") L.push("blaster");
  if (S.rod) L.push("rod");
  if (S.role === "cop") L.push("taser", "spikes");
  return L;
}
const ITEM_NAME = { none: "Empty hands", blaster: "Blaster", rod: "Fishing rod", spikes: "Spike strips", taser: "Taser" };
function applyItem() {
  if (!itemsOwned().includes(S.equip)) S.equip = "none";
  let m = null;
  if (S.equip === "blaster") { const bl = blasterById(S.blaster) || STUN_BLASTER, k = "b" + bl.id; m = itemModels[k] || (itemModels[k] = makeBlaster(bl.tier)); }
  if (S.equip === "rod") { const r = rodById(S.rod), k = "r" + r.id; m = itemModels[k] || (itemModels[k] = makeRod(r.color)); }
  if (S.equip === "taser") m = itemModels.taser || (itemModels.taser = makeTaser());
  G.me.p.hold(m);
  document.body.classList.toggle("hasItem", S.equip !== "none");
}
function cycleItem() {
  if (fishing.busy) fishing.cancel();
  let L = itemsOwned();
  if (inside()) { L = L.filter((k) => k === "none" || k === "blaster"); if (L.length < 2) { SFX.nope(); H.toast("Not inside!", "Only a gun can come out indoors.", "warn", 1800); return; } }
  if (L.length < 2) { SFX.nope(); H.toast("Nothing to hold yet", "Buy a gun at the Gun Shop or a fishing rod at the Bait & Tackle.", "warn"); return; }
  S.equip = L[(L.indexOf(S.equip) + 1) % L.length]; applyItem(); SFX.click();
  const tip = { none: "", blaster: "Q = shoot (it aims for you!)", rod: "Face the water and press Q to cast", spikes: "Q = drop a spike strip", taser: "Q = zap! (short range, it aims for you)" }[S.equip];
  H.toast("🔄 " + ITEM_NAME[S.equip], tip, "", 2200);
}
function useItem() {
  const c = mine();
  if (inside()) { if (S.equip !== "blaster" && itemsOwned().includes("blaster") && !crime.jail) { S.equip = "blaster"; applyItem(); } // (Q indoors: out comes your gun)
    if (S.equip === "blaster" && !crime.ko && !crime.jail) { const y = cam.yaw; if (heist.fire(y)) { G.me.w.yaw = y; G.aimT = 0.4; } } return; }
  if (c) { if (S.role === "cop") crime.dropSpikes(); return; }
  if (crime.ko || crime.jail) return;
  if (S.equip === "blaster") { const y = cam.yaw; if (crime.fire(y)) { G.me.w.yaw = y; G.aimT = 0.4; } }
  else if (S.equip === "rod") fishing.press();
  else if (S.equip === "spikes") crime.dropSpikes();
  else if (S.equip === "taser") { const y = cam.yaw; if (crime.tase(y)) { G.me.w.yaw = y; G.aimT = 0.5; } }
  else if (itemsOwned().length > 1) H.toast("Your hands are empty", "Press X to take out your " + itemsOwned().slice(1).map((k) => ITEM_NAME[k].toLowerCase()).join(" or ") + ".", "", 2600);
}
// the police car you get as a cop (it isn't one of your garage rides)
const POLICE_UID = -1;
function policeCar() { return G.CARS.get(POLICE_UID) || null; }
function spawnPoliceCar(x = 420, z = -333, yaw = Math.PI / 2) {
  if (policeCar()) return policeCar();
  const id = S.cop.car === "interceptor" && S.cop.interceptor ? "interceptor" : "cruiser";
  const s = newCar(id, POLICE_UID); Object.assign(s, { x, z, yaw, tires: "allterrain" });
  const c = spawnCar(s); c.police = true; if (c.m.rider) c.m.rider.root.visible = false; return c;
}
function removePoliceCar() {
  const c = policeCar(); if (!c) return;
  if (c === mine()) exitCar();
  for (const t of G.TRS.values()) if (t.hitched === c.b) { t.hitched = null; t.s.hitched = null; }
  scene.remove(c.m.root); G.CARS.delete(POLICE_UID); G.siren = false;
}
// golden light beams over the career's main places (they glow on the maps too: hud.js HOT)
function hotBeacons(r) {
  G.hot = G.hot || {};
  for (const id of Object.keys(G.hot)) { scene.remove(G.hot[id]); delete G.hot[id]; }
  for (const id of Object.keys(H.HOT[r] || {})) { const p = PLACES[id]; if (id.startsWith("pawn")) continue; if (!p) continue; const bc = beacon(0xffd23a); setBeacon(bc, p); bc.children[0].scale.set(0.8, 1, 0.8); G.hot[id] = bc; }
}
function roleChanged(r) {
  G.me.p.setLook(lookFor(r, S.gear.mask)); if (mp) { mp.sendLook(); mp.sendRole(); }
  hotBeacons(r);
  if (r === "robber") {
    const shop = !S.blaster ? "blasters" : !S.gear.drill ? "gear" : null;
    if (shop) { GAME.setWaypoint({ x: PLACES[shop].x, z: PLACES[shop].z, name: PLACES[shop].name }); setTimeout(() => H.toast("🌟 " + (shop === "blasters" ? "The Gun Shop" : "The Tool Barn") + " is on your map!", shop === "blasters" ? "Get a gun to hold up the teller. Then get tools at the Tool Barn next door." : "Get the Super Drill for the bank vault.", "good", 5000), 1600); }
  }
  if (r === "cop") { const c = spawnPoliceCar(); H.toast("👮 Your police car is ready", "It’s parked at the Police Station. Hop in (F) and press G for the siren!", "good", 4200); }
  else removePoliceCar();
  applyItem();
}
function enterCar(c) {
  if (c.on || c.wreck || c.hidden) return;
  // ✈️ stealing a plane off the airfield apron
  if (c.airport && airfield && airfield.atHome(c)) {
    const nm = vehicleById(c.s.id).name;
    const k = jets ? jets.stealStars(c) : 1;
    if (k && S.role !== "cop" && !(mp && mp.copsOff)) { crime.setWanted(Math.min(5, S.wanted + k)); H.toast("✈️ You STOLE the " + nm + "!", "+" + k + " wanted star" + (k > 1 ? "s" : "") + (k >= 2 ? "! The AIR PATROL is coming for you!" : ". Taxi to the runway, hold W to take off!"), "warn", 4200); }
    else H.toast("✈️ You took the " + nm + "!", "Race down the runway with W, then hold W + S to lift off. S = pull up, W = nose down, A/D = roll, G = landing gear.", "good", 4600);
  }
  if (fishing && fishing.busy) fishing.cancel();
  G.me.car = c; G.me.p.root.visible = false; c.m.rider && (c.m.rider.root.visible = true);
  const v = vehicleById(c.s.id);
  // gas dirt bikes: kickstart it! (stand up on the pegs and stomp the kick lever, the 2nd or 3rd kick fires it up)
  if (v.bike && !v.electric && !["sport300", "super1000"].includes(v.id) && !G.race) { G.kick = { c, t: 0, n: Math.random() < 0.35 ? 3 : 2, done: 0 }; cam.yaw = c.b.yaw; SFX.door(); }
  else { G.kick = null; cam.yaw = c.b.yaw; SFX.door(); if (!v.electric) setTimeout(() => SFX.start(), 120); }
  S.driving = c.airport ? null : c.s.uid;
}
function exitCar() {
  const c = mine(); if (!c) return;
  const b = c.b, sx = Math.cos(b.yaw), sz = -Math.sin(b.yaw), d = c.m.wid / 2 + 0.9;
  let px = b.x + sx * d, pz = b.z + sz * d;
  if (pushOut(px, pz, 0.5, b.y + 0.5).hit > 0.1) { px = b.x - sx * d; pz = b.z - sz * d; }
  if (isBoat(c) && !b.beached) { px = b.x + Math.sin(b.yaw) * 1.7; pz = b.z + Math.cos(b.yaw) * 1.7; b.vx = b.vz = 0; b.yawRate = 0; } // (stand up on the front casting deck)
  const w = G.me.w; w.x = px; w.z = pz; w.vx = w.vz = 0; w.yaw = b.yaw;
  G.me.car = null; w.y = groundAt(px, pz); w.air = false; G.me.car = c;
  if (isPlane(c) && b.air && b.y - groundAt(b.x, b.z) > 6) { w.x = b.x - Math.sin(b.yaw) * 3; w.z = b.z - Math.cos(b.yaw) * 3; w.y = b.y - 2.5; w.vy = 0; w.air = true; w.vx = b.vx * 0.3; w.vz = b.vz * 0.3; G.chute = { t: 0 }; chuteModel().visible = true; H.toast("🪂 Parachute open!", "Steer with W A S D. Your plane is going down without you...", "", 3500); }
  G.me.car = null; G.me.p.root.visible = true; if (c.m.rider) c.m.rider.root.visible = false;
  b.vx *= 0.3; b.vz *= 0.3; if (c.police) G.siren = false;
  SFX.door(); engine(false);
  S.driving = null;
  parkOnTrailer(c);
}
function teleportMe(x, z, yaw) {
  if (interiors && interiors.cur && Math.abs(x) < 1000) interiors.leaveRoom();
  const c = mine();
  if (c) { const b = c.b; b.x = x; b.z = z; b.yaw = yaw; b.vx = b.vz = b.vy = 0; b.yawRate = 0; b.flipped = false; b.pitch = b.roll = 0; b.y = groundAt(x, z); b.air = false; placeModel(b); const t = myTrailer(); if (t) { t.x = x - Math.sin(yaw) * (t.T.len + 3); t.z = z - Math.cos(yaw) * (t.T.len + 3); t.yaw = yaw; stepTrailer(t, DT); } }
  else { const w = G.me.w; w.x = x; w.z = z; w.y = groundAt(x, z); w.vx = w.vz = 0; w.yaw = yaw; }
  cam.yaw = yaw; cam.snap = true;
}

// ---------------------------------------------------------------- 💥 crash damage, fire, explosions + dying (wreck.js)
// a fresh model for a ride (after a repair or a tow: the dents are baked into the old one)
function rebuildModel(c) {
  scene.remove(c.m.root); const m = buildCar(c.s); scene.add(m.root); c.m = m; c.b.model = m; c.bedHost = null;
  if (m.rider) m.rider.root.visible = c === mine(); if (c.s.dmg) dress(m, c.s.dmg); placeModel(c.b);
}
// a ride takes damage (pts: 0..100). boom = blow up right now (a plane slamming into the ground)
// (Rides don't take damage any more: only a plane smashing into the ground (boom) still makes a big crash.)
function hurtCar(c, pts, boom) {
  if (!c || c.wreck || c.on || !(pts > 0) || (G.race && c === mine())) return;
  if (!boom) return;
  if (boom) { blowUp(c); return; }
  const s = c.s, was = s.dmg || 0; s.dmg = Math.min(100, was + pts);
  dress(c.m, s.dmg); applyLook(c.m, s);
  if (c === mine() && !boom && s.dmg < 100) {
    if (was < DMG.smoke && s.dmg >= DMG.smoke) H.toast("💨 Your ride is smoking!", "It’s badly banged up. Get it fixed at Mud & Chrome before it catches fire!", "warn", 3600);
    if (was < DMG.fire && s.dmg >= DMG.fire && s.dmg < 100) { H.toast("🔥 YOUR RIDE IS ON FIRE!", "GET OUT NOW (F) and run! It’s going to blow!", "warn", 4200); SFX.alarm(); }
  }
  if (boom || s.dmg >= 100) blowUp(c);
}
function blowUp(c) {
  if (c.wreck) return;
  const b = c.b, v = vehicleById(c.s.id), big = v.jet ? 2.6 : v.plane ? 1.5 : 1;
  c.s.dmg = 100; c.wreck = { t: 0 }; c.fireT = 0;
  explode(b.x, b.y, b.z, big); charModel(c.m);
  if (!v.plane && !v.boat) { b.vy = 6; b.air = true; b.airT = 0; b.vx *= 0.3; b.vz *= 0.3; b.yawRate = (Math.random() - 0.5) * 3; }
  const me = mapPos(), d = Math.hypot(me.x - b.x, me.z - b.z);
  G.shake = Math.max(G.shake, d < 40 * big ? 1 : d < 120 ? 0.4 : 0);
  if (city) city.impact(b.x, b.y, b.z, (v.jet ? 34 : 22) * Math.min(1.4, Math.max(0.6, Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0) / 30)), "crash");
  if (c === mine()) { // (you crawl out of the wreck: crashing can't hurt you)
    exitCar(); const w = G.me.w; w.vx = -Math.sin(b.yaw) * 6; w.vz = -Math.cos(b.yaw) * 6; w.vy = 9; w.air = true; G.chute = null; if (G.me.chute) G.me.chute.visible = false;
    H.toast("💥 KA-BOOM! What a crash!", "You got thrown clear without a scratch. The " + v.name + " is toast... it’ll be back at its spot soon.", "warn", 4200);
  }
  else if (!mine() && !inside() && d < DMG.shove * big) { const w = G.me.w, k = 1 - d / (DMG.shove * big); w.vx = (w.x - b.x) / (d || 1) * 12 * k; w.vz = (w.z - b.z) / (d || 1) * 12 * k; w.vy = 6 * k; w.air = true; }
  // the blast damages every ride close by (chain reactions!)
  for (const o of [...G.CARS.values()]) { if (o === c || o.on || o.wreck) continue; const e = Math.hypot(o.b.x - b.x, o.b.z - b.z); if (e < 10 * big) hurtCar(o, 18 + 50 * (1 - e / (10 * big))); }
  if (c.airport) { c.airport.awayT = 0; }
}
// a friend's ride blew up near you (mp.js): same blast, but nothing of yours is in it
function friendBoom(x, y, z, big, id) {
  explode(x, y, z, big);
  if (G.ride && G.ride === id) { endRide(true); H.toast("💥 The ride you were in crashed!", "You got thrown clear. Phew!", "warn", 3000); }
  if (city) city.impact(x, y, z, 22 * big, "crash");
  const me = mapPos(), d = Math.hypot(me.x - x, me.z - z); G.shake = Math.max(G.shake, d < 40 * big ? 1 : 0.3);
  for (const o of [...G.CARS.values()]) { if (o.on || o.wreck) continue; const e = Math.hypot(o.b.x - x, o.b.z - z); if (e < 10 * big) hurtCar(o, 18 + 50 * (1 - e / (10 * big))); }
}
// every step: rides on fire burn hotter until they blow, wrecks get towed away after a while
function burnTick(dt) {
  for (const c of [...G.CARS.values()]) {
    if (c.on) continue;
    if (c.wreck) { c.wreck.t += dt; if (c.wreck.t > DMG.wreckT && c !== mine() && !c.airport) towWreck(c); }
    else if ((c.s.dmg || 0) >= DMG.fire) { c.s.dmg += DMG.burn * dt; if (c.s.dmg >= 100) blowUp(c); }
    c.stage = stageOf(c.s.dmg || 0, c.wreck);
    // planes nobody is flying (you jumped out!) keep going... nose down, until they hit something
    if (c !== mine() && c.b.air && isPlane(c)) { stepPlane(c.b, { w: 0.4, s: 0, steer: 0, yaw: 0.3, hand: false }, dt); if (c.b.crash) hurtCar(c, c.b.crash > 10 ? 100 : c.b.crash * 3, c.b.crash > 10); else if (c.b.rough) hurtCar(c, c.b.rough, false); }
    else if (c !== mine() && c.wreck && c.b.air) { const b = c.b; b.vy -= 24 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.yaw += b.yawRate * dt; const g = groundAt(b.x, b.z); if (b.y <= g) { b.y = g; b.air = false; b.vy = 0; b.vx = b.vz = 0; } }
  }
}
// the burnt wreck gets towed: your own rides come back fixed (Mud & Chrome, a fee), the police car to the station
function towWreck(c) {
  for (const t of G.TRS.values()) if (t.hitched === c.b) { t.hitched = null; t.s.hitched = null; }
  c.wreck = null; c.s.dmg = 0;
  const b = c.b; Object.assign(b, { vx: 0, vz: 0, vy: 0, yawRate: 0, flipped: false, pitch: 0, roll: 0, air: false, spd: 0 });
  if (isBoat(c)) { const f = boatSpot(); b.x = f.x; b.z = f.z; b.yaw = MARINA.boat.yaw; }
  else if (c.police) { const f = freeSpot(420, -333, Math.PI / 2, c.m.len); b.x = f.x; b.z = f.z; b.yaw = Math.PI / 2; }
  else { const f = freeSpot(PLACES.customs.x + 10, PLACES.customs.z + 6, -Math.PI / 2, c.m.len); b.x = f.x; b.z = f.z; b.yaw = -Math.PI / 2; }
  rebuildModel(c); settle(b);
  if (c.s.uid >= 0) { const fee = Math.min(250, S.money); if (fee > 0) { spend(fee); H.bumpMoney(); } H.toast("🚚 Your " + vehicleById(c.s.id).name + " got towed", "Mud & Chrome fixed it up" + (fee ? " (tow + repair: " + money(fee) + ")" : "") + ". It’s parked by the shop.", "", 5000); save(); }
}
// 💀 you died: the screen goes dark red for a few seconds, then you wake up at the hospital
const DEAD_T = 5;
// Only the cops (police drones, the helicopter, the Air Patrol jets, cop players) can take you out now.
function die(why, byCops) {
  if (G.dead || crime.jail) return;
  if (!byCops) { G.shake = Math.max(G.shake, 0.5); H.toast("😵 OOF!", "That would have hurt... but nothing can take you out except the cops!", "warn", 2200); return; }
  G.dead = { t: 0, why }; G.hold = null; G.chute = null; if (G.me.chute) G.me.chute.visible = false;
  if (fishing.busy) fishing.cancel(); if (G.ride) endRide(false);
  deathScreen(why, DEAD_T); SFX.lose(); S.stats.deaths = (S.stats.deaths || 0) + 1;
}
function respawn() {
  if (mine()) exitCar();
  const lost = crime.died();
  const h = PLACES.hospital; teleportMe(h.x, h.z + 13, 0);
  G.me.w.air = false; G.me.w.vy = 0; G.dead = null; hideDeath();
  const bill = Math.min(100, S.money); if (bill > 0) { spend(bill); H.bumpMoney(); }
  H.toast("🏥 You woke up at the Hospital", (bill ? "Hospital bill: " + money(bill) + ". " : "") + (lost ? "Your " + money(lost) + " loot is gone." : "Be more careful out there!"), "warn", 5000); save();
}
// 🪂 jump out of a plane up in the sky and a parachute pops open
function chuteModel() {
  if (G.me.chute) return G.me.chute;
  const g = new THREE.Group(), cols = [0xff4a3a, 0xffffff, 0x3a8aff, 0xffd23a];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(3, 4, 6, (i / 8) * Math.PI * 2, Math.PI / 4, 0, Math.PI / 2.6), new THREE.MeshLambertMaterial({ color: cols[i % 4], side: THREE.DoubleSide })); m.scale.y = 0.55; g.add(m); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.4, 3), new THREE.MeshBasicMaterial({ color: 0x333333 })); l.position.set(Math.cos(a) * 1.25, -1.2, Math.sin(a) * 1.25); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(l); }
  g.position.y = 4.6; g.visible = false; G.me.p.root.add(g); G.me.chute = g; return g;
}
// G in a plane: landing gear up / down. Not on the ground (it would drop on its belly), except to stand back up
function planeGear(c) {
  const b = c.b, down = (b.gear ?? 1) > 0.5;
  if (down && !b.air) { SFX.nope(); H.toast("🛞 Not on the ground!", "Raise the landing gear once you're flying.", "warn", 1800); return; }
  if (!down && !b.air && Math.abs(b.spd) > 3) { SFX.nope(); H.toast("🛞 Wait till you stop sliding", "", "warn", 1400); return; }
  b.gear = down ? 0 : 1; SFX.click(); H.toast(down ? "🛞 Landing gear UP" : "🛞 Landing gear DOWN", down ? "Faster + quieter. Put it back down (G) before you land!" : b.air ? "Ready to land." : "Standing back up on the wheels.", down ? "" : "good", 1800);
}
// flying: engine sound, landing bumps, splashes + the hints
function planeEffects(c, b, inp, dt) {
  const v = vehicleById(c.s.id), sp = Math.abs(b.spd || 0), top = Math.max(10, b.t.top);
  c.propK = (c.propK || 0) + ((c.wreck ? 0 : 0.35 + Math.abs(inp.thr) * 0.4 + Math.min(0.5, sp / top)) - (c.propK || 0)) * Math.min(1, dt * 3);
  if (b.land > 2.5) { SFX.land(b.land); G.shake = Math.min(0.6, b.land / 12); fx.dust(b.x, b.y, b.z, 8); if (b.rough > 12) {} else if (b.land > 5) H.toast("🛬 Bumpy landing!", "Come in slower and flatter next time.", "", 1800); else if (b.land < 4) H.toast("🛬 Nice landing!", "", "good", 1600); }
  if (b.belly) { H.toast("💥 Belly landing!", "The gear was up! Scraped, but you made it. Press G to put the wheels down.", "warn", 3200); }
  if (b.rough > 12 && b.land) H.toast("💥 Hard landing!", "That shook the plane. Come in slower and flatter.", "warn", 2200);
  if (b.scrape && Math.random() < 0.6) { fx.sparks(b.x + (Math.random() - 0.5) * 2, b.y + 0.2, b.z + (Math.random() - 0.5) * 2, 3); if (Math.random() < 0.2) SFX.crash(0.6); }
  if (b.splash) { b.splash = 0; fx.splash(b.x, WATER_Y, b.z, 40, 2); SFX.splash(); }
  if (!b.air && sp > 6 && b.surf !== SURF.ROAD && b.surf !== SURF.TOWN && Math.random() < 0.4) fx.dust(b.x, b.y, b.z, 1, 0xc8a878, 0.8);
  if (b.flood > 0.5) { G.hint = "💦 The plane is sinking! Get out!"; G.hintT = 0.3; }
  const alt = Math.max(0, Math.round(b.alt || 0)), lift = (sp - v.stall * 0.75) / (v.stall * 0.5);
  if (c.wreck) G.planeHint = null;
  else if (!b.air) G.planeHint = sp < v.takeoff ? "✈️ Hold W to race down the runway: " + Math.round(sp * 2.237) + " / " + Math.round(v.takeoff * 2.237) + " mph, then hold W + S to lift off · A/D or ←/→ steer · S brake" : "✈️ Fast enough! Hold W + S to lift off!";
  else G.planeHint = "✈️ " + alt + " m up · S pull up · W nose down · A/D roll (level it yourself!) · ←/→ turn · Space = slow down" + (b.edgeTurn ? " · turning back (end of the map)" : "");
  const gearUp = (b.gear ?? 1) < 0.5;
  if (G.planeHint) G.planeHint += gearUp ? " · 🛞 gear UP (G)" : b.air ? " · 🛞 gear down (G)" : "";
  if (!b.air && gearUp && !c.wreck) G.planeHint = "🛞 On the belly! Press G to put the landing gear down";
  if (b.air && gearUp && (b.alt || 0) < 45 && b.vy < -1 && !c.wreck) { G.hint = "⚠️ GEAR IS UP! Press G before you land!"; G.hintT = 0.3; }
  if (b.air && lift < 0.6 && !c.wreck) { G.hint = "⚠️ STALL! Too slow: push the nose down (W) to speed up!"; G.hintT = 0.3; }
  if (c.wreck) { engine(false); return; }
  const k = Math.min(1, sp / top);
  engine(true, 0.18 + k * 0.55 + Math.abs(inp.thr) * 0.15 + (inp.hand ? -0.1 : 0.1), 0.6 + Math.abs(inp.thr) * 0.4, b.t.engine, 0, 0);
}

// ---------------------------------------------------------------- Valley Marketplace
const BUYERS = ["Dale", "Tammy", "Bubba", "Crystal", "Junior", "Earl", "Brandy", "Cody", "Darlene", "Skeeter", "Wanda", "Hank", "Trish", "Boone", "Lacey", "Ricky", "Mama June", "Tater", "Wayne", "Jolene"];
const LINES = ["Is this still available?", "Would you take", "Cash in hand today:", "I can pick it up tonight for", "Lowball I know, but", "My kid would love this. How about", "Will trade... no wait, cash:", "Final offer:"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function market() { if (!S.market) S.market = { list: [], used: [], usedT: 0 }; return S.market; }
// what a ride is worth used: about 60% of new (the free Rusty Pickup is worth a little scrap money), less for rust + dirt,
// more for the parts you bolted on
function rideValue(s) {
  const v = vehicleById(s.id); let val = v.price ? v.price * 0.6 : 700;
  val *= 1 - 0.35 * rustOf(s) - 0.08 * (s.dirt || 0);
  val += (s.engine || 0) * 450 + (s.lift || 0) * 250 + (s.winch ? 600 : 0) + (s.lbar ? 250 : 0) + (s.snork ? 250 : 0) + (s.coal || 0) * 400 + (s.batt ? 800 : 0) + (s.flatbed ? 400 : 0);
  return Math.max(150, Math.round(val / 10) * 10);
}
// every second: buyers message your listings, and the used rides for sale change every few minutes
function marketTick(dt) {
  const M = market();
  for (const L of M.list) {
    const c = G.CARS.get(L.uid); if (!c) continue;
    if ((L.next -= dt) > 0 || L.offers.length >= 4) continue;
    const val = rideValue(c.s), greedy = L.price / val; // (asking way too much = fewer, lower offers)
    L.next = (25 + Math.random() * 35) * Math.max(1, greedy * greedy);
    if (Math.random() < Math.min(0.85, 1.4 - greedy * 0.6)) {
      const amount = Math.round(Math.min(L.price, val * (0.62 + Math.random() * 0.48) * (greedy < 0.95 ? 1.12 : 1)) / 10) * 10;
      const o = { name: pick(BUYERS), amount: Math.max(50, amount), line: pick(LINES) }; L.offers.push(o);
      SFX.phone(); H.toast("💬 Marketplace: " + o.name, "Offered " + money(o.amount) + " for your " + vehicleById(c.s.id).name + " (📱 → Marketplace)", "", 4200);
    }
  }
  if ((M.usedT -= dt) <= 0 || M.used.length < 3) {
    M.usedT = 240; const pool = VEHICLES.filter((v) => !v.police && v.price > 0);
    while (M.used.length < 8) {
      const v = pick(pool), car = { id: v.id, paint: pick(PAINTS), rust: Math.random() < 0.35 ? Math.round(Math.random() * 80) / 100 : 0, dirt: Math.random() * 0.6, engine: Math.random() < 0.3 ? 1 + Math.floor(Math.random() * 3) : 0, lift: !v.bike && !v.boat && Math.random() < 0.3 ? 1 + Math.floor(Math.random() * 2) : 0, tires: (v.quad || v.bike || v.off.mud > 0.7) && Math.random() < 0.7 ? "mud" : Math.random() < 0.3 ? "allterrain" : newCar(v.id, 0).tires };
      const price = Math.round(rideValue(car) * (0.8 + Math.random() * 0.35) / 10) * 10;
      M.used.push({ car, price, seller: pick(BUYERS), note: car.rust > 0.4 ? "Runs great, little rust, no lowballers" : car.engine ? "Tuned motor, FAST, must go" : pick(["Clean, garage kept", "Moving, need it gone", "Upgrading, priced to sell", "Mud ready!", "First come first served"]) });
    }
  }
}
// ---------------------------------------------------------------- the kickstart (gas dirt bikes)
const KICK = 0.62; // (seconds per kick)
function kickTick(c, dt) {
  const K = G.kick; K.t += dt;
  const i = Math.floor(K.t / KICK), ph = (K.t % KICK) / KICK;
  if (ph > 0.55 && K.done <= i && i < K.n) { // the stomp
    K.done = i + 1; c.b.suspV -= 1.6; SFX.kick();
    if (i < K.n - 1) setTimeout(() => SFX.sputter(), 60); else setTimeout(() => SFX.start(), 40);
  }
  if (K.t > K.n * KICK + 0.15) { G.kick = null; H.toast("🏍️ Brap brap!", "", "", 900); }
}
// ---------------------------------------------------------------- job props: beacons, passengers, broken-down cars
function beacon(color) {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 80, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = 40; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.5, 7, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25; g.add(ring);
  g.visible = false; scene.add(g); g.userData.ring = ring;
  return g;
}
let jobBeacon, gpsBeacon, passenger = null;
function setBeacon(bc, p) { if (!p) { bc.visible = false; return; } bc.visible = true; bc.position.set(p.x, groundAt(p.x, p.z) + (Math.abs(p.x) < 116 && Math.abs(p.z) < 106 ? 0.14 : 0), p.z); }
function roadsideSpot() {
  const list = PATHS.filter((p) => !p.town && p.kind !== "track" && p.kind !== "speedway" && p.n > 20);
  for (let tries = 0; tries < 40; tries++) {
    const p = list[Math.floor(Math.random() * list.length)], i = 5 + Math.floor(Math.random() * (p.n - 10));
    if (p.bridge[i] || p.ford[i]) continue;
    const tx = p.x[i + 1] - p.x[i], tz = p.z[i + 1] - p.z[i], l = Math.hypot(tx, tz) || 1, side = Math.random() < 0.5 ? 1 : -1;
    const x = p.x[i] - (tz / l) * (p.w / 2 + 3) * side, z = p.z[i] + (tx / l) * (p.w / 2 + 3) * side;
    if (Math.hypot(x - 36, z + 18) < 120) continue;
    if (pushOut(x, z, 2.5, groundAt(x, z) + 0.5).hit > 0.1 || WATER_Y > groundAt(x, z) - 0.3) continue;
    return { id: "breakdown", name: "the broken-down car", x, z, yaw: Math.atan2(tx, tz) + (Math.random() < 0.5 ? Math.PI : 0) };
  }
  return { id: "breakdown", name: "the broken-down car", x: 150, z: 60, yaw: 0 };
}
const jobApi = {
  roadsideSpot, toast: H.toast, hint: (t) => { G.hint = t; G.hintT = 1.2; },
  canTow: () => !!mine() && towOf(mine()) >= 2,
  trailer: () => myTrailer(),
  pos: () => (mine() ? mine().b : G.me.w), body: () => body(), vehicleId: () => (mine() ? mine().s.id : null),
  towHooked: () => !!(G.tow && mine() && G.tow.hitched === mine().b),
  started(j) {
    SFX.job(); H.toast(j.T.icon + " " + j.T.name, j.type === "tow" ? "Find the broken-down car (yellow beam) and hook it up with T!" : "Go to " + j.from.name + " (follow the yellow arrow)", "good", 4200);
    if (j.type === "taxi") { passenger = makePerson(LOOKS.npc[Math.floor(Math.random() * LOOKS.npc.length)]); passenger.root.position.set(j.from.x, groundAt(j.from.x, j.from.z), j.from.z); scene.add(passenger.root); }
    if (j.type === "tow") { const m = brokenCar(PAINTS[Math.floor(Math.random() * PAINTS.length)]); G.tow = makeTowable(m, j.from.x, j.from.z, j.from.yaw, scene); }
    jobGoal(j); UI.close(); save();
  },
  pickedUp(j) {
    SFX.pickup();
    const msg = { delivery: "Got the package!", pizza: "Pizza's hot! Hurry!", taxi: "Passenger is in. Drive smooth!", tow: "Hooked up! Tow it to Mud & Chrome Customs.", haul: "Cargo loaded!", supply: "Supplies loaded!" }[j.type];
    H.toast(msg, "Now deliver to " + j.to.name, "good");
    if (passenger) { scene.remove(passenger.root); passenger = null; }
    if (j.type === "haul") cargoBoxes(myTrailer(), j.cargo);
    jobGoal(j);
  },
  ended(j, ok, cash = 0, bonus = []) {
    if (passenger) { scene.remove(passenger.root); passenger = null; }
    if (G.tow) { const t = G.tow; scene.remove(t.model.root); G.tow = null; }
    for (const t of G.TRS.values()) if (t.cargo) cargoBoxes(t, null);
    setBeacon(jobBeacon, null);
    if (ok) {
      pay(cash); S.stats.jobs++; SFX.cash(); H.bumpMoney();
      H.toast("+" + money(cash), "Job done! " + bonus.map(([n, v]) => n + " +" + money(v)).join(" · "), "cash", 4500);
      const p = mine() ? mine().b : G.me.w; fx.confetti(p.x, p.y + 2, p.z, 40);
      firstGoals();
    } else H.toast("Job cancelled", "", "warn");
    save();
  },
};
function jobGoal(j) {
  j.goal = j.stage === 0 ? (j.type === "tow" ? "Find the broken-down car and press T to hook it up" : j.type === "haul" ? "Drive your trailer to " + j.from.name : "Go to " + j.from.name) : "Deliver to " + j.to.name;
  setBeacon(jobBeacon, jobs.target());
}

// ---------------------------------------------------------------- the house signs (FOR SALE / HOME)
function houseSigns() {
  for (const h of HOUSES) {
    const s = world.signs[h.id]; if (!s) continue;
    const own = S.houses.includes(h.id);
    const t = own ? signTex(S.home === h.id ? "HOME ★" : "YOURS", 256, 128, "#2a9a3a", "#ffffff") : signTex("FOR SALE\n" + money(h.price), 256, 128, "#ffffff", "#d0302a", { border: "#d0302a" });
    s.material.map && s.material.map.dispose(); s.material.map = t; s.material.needsUpdate = true;
    const mk = world.markers["house_" + h.id], mc = own && h.price ? "#3ac04a" : h.price ? "#ff5ad8" : "#7a8aa0";
    if (mk && mk.color !== mc) { mk.color = mc; mk.ring.material.color.set(mc); if (h.price) recolorMarker(mk, mc, "🏠"); }
  }
}

// ---------------------------------------------------------------- what you can do nearby (E / F / T)
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;
function actions() {
  const out = { E: null, F: null, T: null, Q: null };
  const c = mine(), me = c ? c.b : G.me.w;
  // jail + knocked out: not much you can do
  if (crime.jail) { out.E = { text: "Jail break! Press E when the needle is in the green", fn: () => crime.jailTry() }; return out; }
  if (crime.ko || G.dead) return out;
  if (G.placing) { // (choosing where your camp thing goes)
    const P = G.placing;
    out.E = { text: "Put the " + campItem(P.id).name + " here", fn: placeCamp }; out.Q = { text: "Turn it ↻", fn: () => { P.turn += Math.PI / 4; SFX.click(); } }; out.F = { text: "Cancel", fn: () => stopPlacing(true) };
    return out;
  }
  if (G.ride) { out.F = { text: "Get out", fn: () => endRide(true) }; return out; }
  if (inside()) return insideActions(out);
  // Q: use what you're holding
  if (c) { if (S.role === "cop") out.Q = { text: "Drop a spike strip (" + S.cop.spikes + ")", fn: useItem }; }
  else if (S.equip === "blaster") out.Q = { text: "Shoot", fn: useItem };
  else if (S.equip === "rod") out.Q = fishing.state === "bite" ? { text: "HOOK IT!", fn: useItem } : fishing.state === "reel" ? { text: "Hold to reel in", fn: () => {} } : fishing.state === "wait" ? { text: "Waiting for a bite... (Q = reel in)", fn: useItem } : fishing.busy ? null : { text: fishing.waterAhead() ? "Cast your line" : "Face the water to fish", warn: !fishing.waterAhead(), fn: useItem };
  else if (S.equip === "spikes") out.Q = { text: "Drop a spike strip (" + S.cop.spikes + ")", fn: useItem };
  else if (S.equip === "taser") out.Q = { text: "Zap with the taser ⚡", fn: useItem };
  // F: get in / out
  if (c) out.F = { text: "Get out", fn: exitCar };
  else {
    let best = null, bd = 1e9;
    for (const v of G.CARS.values()) { if (v.on || v.hidden || (v.b.air && isPlane(v))) continue; const d = Math.hypot(v.b.x - me.x, v.b.z - me.z) - v.m.len / 2; if (d < 2.2 && d < bd) { bd = d; best = v; } }
    if (best && best.wreck) out.F = { text: "🔥 Burnt wreck (a tow truck is coming for it)", warn: true, fn: () => SFX.nope() };
    else if (best && best.b.flipped) out.F = { text: "It’s flipped over! Push it back on its wheels first (hold E)", warn: true, fn: () => SFX.nope() };
    else if (best) out.F = { text: (best.airport && airfield.atHome(best) ? "✈️ Steal the " : isPlane(best) ? "✈️ Fly the " : "Drive ") + vehicleById(best.s.id).name, fn: () => enterCar(best) };
    else if (mp && mp.on && !inside()) { const fr = mp.rideNear(me.x, me.z); if (fr) out.F = { text: "Hop in with " + fr.n + (fr.car && fr.car.plane ? " ✈️" : " 🚗"), fn: () => startRide(fr) }; }
  }
  // T: hitch / unhitch trailers (and tow-job cars)
  if (c && (c.m.hitch || BEDS[c.s.id])) {
    const t = myTrailer();
    if (t) out.T = { text: "Unhitch trailer", fn: () => { t.hitched = null; t.s.hitched = null; SFX.hitch(); save(); } };
    else if (G.tow && G.tow.hitched === c.b) out.T = { text: "Unhook the car", fn: () => { G.tow.hitched = null; SFX.hitch(); } };
    else {
      const hp = hitchPoint(c.b), gp = goosePoint(c.b);
      for (const tr of G.TRS.values()) {
        const hk = tr.T.goose ? gp : hp;
        if (tr.hitched || !hk || !near(couplerPoint(tr), hk, tr.T.goose ? 3.2 : 4.2)) continue;
        if (tr.T.goose && c.bedHost && c.bedHost.loaded.length) { out.T = { text: "Take the ride out of your truck bed first (the gooseneck ball is in there)", warn: true, fn: () => SFX.nope() }; break; }
        if (towOf(c) < tr.T.need) { out.T = { text: vehicleById(c.s.id).name + " can't pull the " + tr.T.name, warn: true, fn: () => SFX.nope() }; break; }
        out.T = { text: "Hitch the " + tr.T.name, fn: () => { tr.hitched = c.b; tr.s.hitched = c.s.uid; SFX.hitch(); H.toast("Trailer hitched!", "Drive slow around corners. Press T to unhitch.", "good"); save(); } };
        break;
      }
      if (!out.T && hp && G.tow && !G.tow.hitched && near(couplerPoint(G.tow), hp, 5.5)) {
        out.T = towOf(c) >= 2 ? { text: "Hook up the broken car", fn: () => { G.tow.hitched = c.b; SFX.hitch(); } } : { text: "You need a truck to tow cars", warn: true, fn: () => SFX.nope() };
      }
    }
  }
  // T on heavy equipment: raise the bucket / dig
  if (c && !out.T && vehicleById(c.s.id).heavy && !G.race) out.T = { text: c.s.id === "skidsteer" ? (c.armUp ? "Lower the bucket" : "Raise the bucket") : c.dig ? "Stop digging" : "Dig!", fn: () => extras.heavyT(c) };
  // T on a dirt bike or a quad (when there's no trailer to hitch): wheelie!
  if (c && !out.T && c.b.t.wheelie && !G.race) out.T = { text: c.b.wheelie ? "Stop the wheelie" : c.b.thr < -0.1 && speedOf(c.b) > 4 ? "STOPPIE! (keep holding S)" : "Wheelie! (T again or brake to come down) · hold S + T = stoppie", fn: () => { G.wheelieTap = true; } };
  // E: ride a dirt bike / quad into a truck bed, or take it back out
  const v0 = c && vehicleById(c.s.id);
  if (c && (v0.bike || v0.quad)) {
    for (const t of G.CARS.values()) {
      if (t === c || t.on || !BEDS[t.s.id]) continue;
      const bp = bedPoint(t); if (Math.hypot(bp.x - me.x, bp.z - me.z) > 4.5) continue;
      const h = bedHost(t);
      out.E = h.loaded.length ? { text: "This truck bed is full", warn: true, fn: () => SFX.nope() } : { text: "Ride into the " + vehicleById(t.s.id).name + "'s bed", fn: () => loadBed(c, t) };
      break;
    }
  }
  if (!c && !out.E) for (const t of G.CARS.values()) {
    if (!t.bedHost || !t.bedHost.loaded.length || t.on) continue;
    const bp = bedPoint(t); if (Math.hypot(bp.x - me.x, bp.z - me.z) > 4) continue;
    const u = t.bedHost.loaded[0].uid; out.E = { text: "Take the " + vehicleById(G.CARS.get(u).s.id).name + " out of the bed", fn: () => unloadBed(t.bedHost) }; break;
  }
  // E: load / unload trailers
  if (c && sizeOf(c) <= 2 && !out.E) {
    for (const tr of G.TRS.values()) {
      if (tr.hitched === c.b || !near(tr, me, tr.T.enclosed ? 10.5 : 6.5)) continue;
      if (tr.T.enclosed && !tr.s.open) { out.E = { text: "Open the trailer door", fn: () => trailerDoor(tr, true) }; break; }
      const sl = freeSlots(tr, sizeOf(c));
      out.E = sl ? { text: "Drive up the ramp onto the " + tr.T.name + ", then get out", warn: true, fn: () => SFX.nope() } : { text: sizeOf(c) > tr.T.maxSize ? "Too big for this trailer" : "Trailer is full", warn: true, fn: () => SFX.nope() };
      break;
    }
  }
  if (!c) for (const tr of G.TRS.values()) {
    if (!near(tr, me, tr.T.enclosed ? 7.5 : 6.5)) continue;
    if (tr.T.enclosed) { // (the big box trailer: open the door, then unload; T closes it)
      if (!tr.s.open) { out.E = { text: "Open the trailer door", fn: () => trailerDoor(tr, true) }; break; }
      out.T = { text: "Close the trailer door", fn: () => trailerDoor(tr, false) };
      if (!tr.loaded.length) { out.E = { text: "Close the trailer door", fn: () => trailerDoor(tr, false) }; break; }
    }
    if (tr.loaded.length) { const last = tr.loaded[tr.loaded.length - 1]; out.E = { text: "Unload " + vehicleById(G.CARS.get(last.uid).s.id).name, fn: () => unloadCar(tr) }; break; }
  }
  // E (hold): push a flipped ride back over onto its wheels
  if (!c && !out.E) for (const v of G.CARS.values()) {
    if (v.on || !v.b.flipped || v.wreck || v.hidden || isBoat(v)) continue;
    if (Math.hypot(v.b.x - me.x, v.b.z - me.z) - v.m.len / 2 > 2.6) continue;
    const nm = vehicleById(v.s.id).name, heavy = vehicleById(v.s.id).size >= 2;
    out.E = { id: "push_" + v.s.uid, text: "Hold E: Push the " + nm + " back over 💪", hold: heavy ? 2.6 : 1.4,
      start: () => {}, tick: (k) => { G.push = { v, k, t: 0.15 }; if (Math.random() < 0.05) SFX.winch(); },
      done: () => { G.push = null; unflip(v.b); v.b.y = groundAt(v.b.x, v.b.z) + 0.4; SFX.flip(); fx.dust(v.b.x, v.b.y, v.b.z, 8); H.toast("💪 Back on its wheels!", "", "good", 1600); } };
    break;
  }
  // E: open a SkyDrop delivery box
  if (!c && !out.E && drops) { const bx = drops.near(me.x, me.z); if (bx) out.E = { text: "📦 Open your SkyDrop box", fn: () => openDrop(bx) }; }
  // E: robbing, cuffing, booking (hold E)
  const cme = { x: me.x, z: me.z, inCar: !!c };
  if (!out.E) out.E = crime.bookAction(cme) || crime.cuffAction(cme) || (c ? null : crime.robAction(cme) || npcs.bagAction(cme));
  if (!out.E && !c && camp) { const e = camp.near(me.x, me.z); if (e) out.E = campAction(e); }
  if (!out.E && !c) { const rv = rvNear(me); if (rv) out.E = { text: "Go inside your RV", fn: () => goInside(rvDoorBd(rv)) }; }
  if (!out.E && !c) { const bd = interiors.doorNear(me.x, me.z); if (bd) out.E = { text: (bd.kind === "home" ? (S.houses.includes(bd.house.id) ? "Go inside your house" : "Take a tour: " + bd.name) : "Go inside " + bd.name), fn: () => goInside(bd) }; }
  // E: places
  if (!out.E) {
    for (const [id, mk] of Object.entries(world.markers)) {
      if (!near(mk, me, mk.r + (c ? 1.5 : 0))) continue;
      const house = id.startsWith("house_") ? HOUSES.find((h) => "house_" + h.id === id) : null;
      if (house) { out.E = { text: S.houses.includes(house.id) ? "Open garage" : "Look at " + house.name, fn: () => UI.house(house) }; break; }
      if (id === "dealer") { out.E = { text: "Enter Valley Motors", fn: () => UI.dealer() }; break; }
      if (id === "planeshop" && jets) { out.E = { text: "✈️ Shop at the Sky High Plane Shop", fn: () => jets.menu("shop") }; break; }
      if (id === "hangar" && jets) { out.E = { text: "🛩️ Your Hangar (" + (S.hangar || []).length + " plane" + ((S.hangar || []).length === 1 ? "" : "s") + ")", fn: () => jets.menu("hangar") }; break; }
      if (id === "jobs") { out.E = { text: "Look at the Job Board", fn: () => UI.jobs() }; break; }
      if (id === "customs") { out.E = c ? { text: "Customize your " + vehicleById(c.s.id).name, fn: () => UI.customs() } : { text: "Drive in here to customize", warn: true, fn: () => SFX.nope() }; break; }
      if (id === "wash") { out.E = c ? { text: "Car wash (free!)", fn: washCar } : { text: "Drive in to wash your ride", warn: true, fn: () => SFX.nope() }; break; }
      if (id === "lot") { out.E = { text: "Open garage", fn: () => UI.house(HOUSES[0]) }; break; }
      if (raceById(id)) { out.E = { text: "Race: " + raceById(id).name, fn: () => UI.raceInfo(raceById(id)) }; break; }
      if (id === "police") { out.E = { text: "Enter the Police Station", fn: () => UI.police() }; break; }
      if (id === "gear") { out.E = { text: "Shop at the Tool Barn", fn: () => UI.gear() }; break; }
      if (id === "blasters") { out.E = { text: "Shop at the Gun Shop", fn: () => UI.blasters() }; break; }
      if (id === "parts") { out.E = { text: "Shop at Valley Parts", fn: () => UI.parts() }; break; }
      if (id === "bait") { out.E = { text: "Bait & Tackle: rods + sell fish", fn: () => UI.bait() }; break; }
      if (id === "hideout") { out.E = S.role === "robber" ? { text: S.loot ? "Stash your loot (" + money(S.loot) + ")" : "Robber Hideout", fn: () => UI.hideout() } : { text: "A spooky old shack...", fn: () => UI.hideout() }; break; }
    }
  }
  // E: knocked-out people (pick up / put down / throw in the water / trunk) + the gyms (rumble.js)
  if (!c && rumble) { const r = rumble.action(me); if (r && (rumble.carry || rumble.lift || !out.E)) out.E = r; }
  return out;
}
// trailers: you DRIVE your ride up the ramp to load it (the big box trailer's door has to be open). Lined up behind the
// trailer, it lets you through; once you're past the back edge, the ride parks on the deck and you hop out.
// placing camp stuff: a see-through copy follows you around until you press E
function startPlacing(id) {
  if (G.placing) stopPlacing();
  const ghost = campModel(id, campItem(id).tent || id === "chairs" ? S.camp.color ?? 0xff6a3a : undefined);
  ghost.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.5; o.material.depthWrite = false; o.castShadow = false; } });
  scene.add(ghost); G.placing = { id, turn: 0, ghost };
  H.toast(campItem(id).icon + " Where should it go?", "Walk to the spot. E = put it here · Q = turn it · F = cancel", "good", 4500);
}
function stopPlacing(said) { if (!G.placing) return; scene.remove(G.placing.ghost); G.placing = null; if (said) H.toast("Put it back in your bag", "", "", 1500); }
function placeSpot() { const w = G.me.w, P = G.placing, d = P.id === "tent3" ? 4.2 : P.id === "tent2" ? 3.4 : 2.6; return { x: w.x + Math.sin(w.yaw) * d, z: w.z + Math.cos(w.yaw) * d, yaw: w.yaw + Math.PI + P.turn }; }
function placeCamp() {
  const P = G.placing, sp = placeSpot(), why = camp.setUpAt(P.id, sp.x, sp.z, sp.yaw);
  if (why) { SFX.nope(); H.toast("Can’t put it here", why, "warn"); return; }
  stopPlacing(); SFX.load(); fx.dust(sp.x, groundAt(sp.x, sp.z), sp.z, 6);
  H.toast(campItem(P.id).icon + " " + campItem(P.id).name + " is set up!", campItem(P.id).tent ? "Walk up to it and press E to sleep in it." : "", "good", 2400);
}
// riding along in a friend's ride (mp.js): you sit in the other seat, they drive
function startRide(fr) { G.ride = fr.id; SFX.door(); const pl = !!(fr.car && fr.car.plane); H.toast((pl ? "✈️ You're riding in " + fr.n + "'s plane!" : "🚗 You hopped in with " + fr.n + "!"), pl ? "F = jump out (a parachute opens up high)" : "F = get out", "good", 3000); }
function endRide(out) {
  const p = mp && mp.players.get(G.ride); G.ride = 0; G.me.p.root.scale.setScalar(1);
  const w = G.me.w;
  if (p && p.x !== undefined) { const yaw = p.r, side = (p.car ? p.car.wid / 2 : 1) + 1.2; w.x = p.x - Math.cos(yaw) * side; w.z = p.z + Math.sin(yaw) * side; }
  w.y = groundAt(w.x, w.z); w.vx = w.vz = w.vy = 0; if (out) SFX.door();
  // jumping out of a friend's plane up in the sky: the parachute
  if (!G.dead && p && p.car && p.car.plane && p.y !== undefined && p.y - groundAt(p.x, p.z) > 6) { w.x = p.x - Math.sin(p.r) * 3; w.z = p.z - Math.cos(p.r) * 3; w.y = p.y - 2.5; w.air = true; G.chute = { t: 0 }; chuteModel().visible = true; H.toast("🪂 You jumped! Parachute open!", "Steer with W A S D.", "", 3000); }
}
// your camp (camp.js): sleep in your tent, roast marshmallows...
function campAction(e) {
  const id = e.it.id, t = (title, sub) => () => { SFX.phone(); H.toast(title, sub || "", "good", 2600); };
  if (campItem(id).tent) return { text: "Sleep in your tent", fn: () => { H.flash("#000"); SFX.phone(); H.toast("Zzz... good morning, camper! ⛺", "Nothing beats sleeping outside.", "good", 2600); } };
  if (id === "fire") return { text: "Roast a marshmallow 🔥", fn: () => { fx.sparks(e.it.x, groundAt(e.it.x, e.it.z) + 0.9, e.it.z, 10); t(["🔥 Perfectly golden!", "🔥 Oops, it caught on fire! Still yummy.", "🔥 S’mores time!"][Math.floor(Math.random() * 3)])(); } };
  if (id === "grill") return { text: "Grill a burger 🍔", fn: t("🍔 Sizzle sizzle... delicious!") };
  if (id === "chairs") return { text: "Sit and relax", fn: t("😌 Ahh, the great outdoors.") };
  if (id === "table") return { text: "Have a picnic 🧺", fn: t("🧺 Sandwiches, chips and lemonade!") };
  return { text: "Look at the lantern", fn: t("🏮 It’s glowing nicely.") };
}
// your RV camper's side door (in the world) + the "building" you walk into
function rvDoorAt(t, out = 0) { const c = Math.cos(t.yaw), s = Math.sin(t.yaw), lx = RV_DOOR.x - out, lz = RV_DOOR.z; return { x: t.x + lx * c + lz * s, z: t.z - lx * s + lz * c }; }
function rvNear(me) { for (const t of G.TRS.values()) if (t.T.rv) { const p = rvDoorAt(t, 0.6); if (Math.hypot(p.x - me.x, p.z - me.z) < 2.2) return t; } return null; }
function rvDoorBd(t) { const p = rvDoorAt(t, 0.4); return rvBuilding(p.x, p.z, Math.atan2(-Math.cos(t.yaw), Math.sin(t.yaw))); }
const deckBack = (t) => ({ utility: -1.7, flatbed: -4.8, enclosed: -3.6, gooseneck: -6.1 })[t.T.id] ?? -2;
const deckFront = (t) => ({ utility: 2.0, flatbed: 4.6, enclosed: 3.0, gooseneck: 4.3 })[t.T.id] ?? 2;
const rampLen = (t) => ({ utility: 1.3, flatbed: 1.8, enclosed: 2.9, gooseneck: 1.8 })[t.T.id] ?? 1.5;
// how high the trailer's deck / ramp is at a spot (or -Infinity if you're not on it). Cars + people drive up it.
function deckAt(x, z) {
  let best = -Infinity;
  for (const t of G.TRS.values()) {
    if (t.T.rv || Math.abs(x - t.x) > 10 || Math.abs(z - t.z) > 10) continue;
    const p = trailerLocal(t, x, z); if (Math.abs(p.lx) > 1.3) continue;
    const back = deckBack(t), top = t.y + t.T.deckY;
    if (p.lz >= back && p.lz <= deckFront(t)) best = Math.max(best, top);
    else if (p.lz < back && p.lz > back - rampLen(t) && (!t.T.enclosed || t.doorA > 1.2)) best = Math.max(best, top - t.T.deckY * ((back - p.lz) / rampLen(t)));
  }
  return Math.max(best, boatDeckAt(x, z));
}
setPlatforms(deckAt);
// is this ride sitting on a trailer's deck?
function onDeck(c, t) { const p = trailerLocal(t, c.b.x, c.b.z); return Math.abs(p.lx) < 1.4 && p.lz > deckBack(t) + c.m.len / 2 - 0.6 && p.lz < deckFront(t) + 0.3; }
function trailerLocal(t, x, z) { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return { lx: dx * c - dz * s, lz: dx * s + dz * c }; }
function canDriveIn(t, c) {
  if (!c || t.hitched === c.b) return false;
  if (t.T.enclosed && !(t.s.open && t.doorA > 1.2)) return false;
  if (!freeSlots(t, sizeOf(c))) return false;
  const p = trailerLocal(t, c.b.x, c.b.z), dy = Math.abs(Math.atan2(Math.sin(c.b.yaw - t.yaw), Math.cos(c.b.yaw - t.yaw)));
  return Math.abs(p.lx) < 1.5 && p.lz < deckBack(t) + 2.5 && (dy < 0.7 || dy > Math.PI - 0.7);
}
function driveInTrailers() {
  const c = mine(); if (!c || sizeOf(c) > 2) return;
  for (const t of G.TRS.values()) {
    if (t.hitched === c.b) continue;
    const p = trailerLocal(t, c.b.x, c.b.z);
    if (Math.abs(p.lx) > 1.6 || p.lz < deckBack(t) - 0.5 || p.lz > deckFront(t) + 1) continue;
    // up on the deck: the front wall stops you, the side walls keep you lined up
    const maxZ = deckFront(t) - c.m.len / 2 - 0.1, c0 = Math.cos(t.yaw), s0 = Math.sin(t.yaw);
    let lz = Math.min(p.lz, maxZ), lx = Math.max(-0.5, Math.min(0.5, p.lx));
    if (lz !== p.lz || lx !== p.lx) {
      c.b.x = t.x + lx * c0 + lz * s0; c.b.z = t.z - lx * s0 + lz * c0;
      const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), vf = c.b.vx * fx + c.b.vz * fz; if (lz === maxZ && vf > 0) { c.b.vx -= fx * vf; c.b.vz -= fz * vf; }
    }
    if (onDeck(c, t) && !t.hintT) { t.hintT = 1; H.toast("On the trailer!", "Get out (F) to park it here.", "good", 2500); }
  }
}
function onDeckZone(t, c) { if (sizeOf(c) > 2 || !freeSlots(t, sizeOf(c))) return false; const p = trailerLocal(t, c.b.x, c.b.z); return Math.abs(p.lx) < 1.6 && p.lz > deckBack(t) - 0.5 && p.lz < deckFront(t) + 1; }
// you got out: a ride sitting on a trailer deck parks there for real (strapped down, so it rides along when you tow)
function parkOnTrailer(c) {
  if (sizeOf(c) > 2) return;
  for (const t of G.TRS.values()) {
    if (t.hitched === c.b || !onDeck(c, t)) continue;
    const sl = freeSlots(t, sizeOf(c)); if (!sl) continue;
    c.on = t; c.s.on = t.s.uid; c.b.vx = c.b.vz = 0; scene.remove(c.m.root); loadOnto(t, { uid: c.s.uid }, c.m, sl); t.hintT = 0;
    const w = G.me.w, back = deckBack(t) - rampLen(t) - 0.8; w.x = t.x + Math.sin(t.yaw) * back; w.z = t.z + Math.cos(t.yaw) * back; w.y = groundAt(w.x, w.z);
    SFX.load(); H.toast("Parked!", t.T.enclosed ? "Press T to close the door, then hook it to your truck." : "Hook the trailer to your truck (T) and tow it away.", "good"); save();
    return;
  }
}
// house garage doors roll up when it's your house and you come close
function stepGarageDoors(dt) {
  const me = mapPos();
  for (const d of GARAGE_DOORS) {
    const dist = Math.abs(me.x - d.x) + Math.abs(me.z - d.z);
    if (dist > 60 && d.open === 0) continue;
    const tgt = d.house && S.houses.includes(d.house) && !inside() && Math.hypot(me.x - d.x, me.z - d.z) < 16 ? 1 : 0;
    if (tgt !== d.tgt) { d.tgt = tgt; if (dist < 30) SFX.door(); }
    d.open += Math.sign(tgt - d.open) * Math.min(Math.abs(tgt - d.open), dt * 0.9);
    d.g.position.y = d.y0 + d.open * (d.h - 0.25); d.g.scale.y = 1 - d.open * 0.9;
    d.col.top = d.open > 0.8 ? -1e9 : d.y0 + 99;
  }
}
function trailerDoor(tr, open) { tr.s.open = open; SFX.hitch(); save(); }
function loadCar(c, tr, sl) {
  exitCar();
  const w = G.me.w, sx = Math.cos(tr.yaw), sz = -Math.sin(tr.yaw);
  w.x = tr.x + sx * 2.8; w.z = tr.z + sz * 2.8;
  c.on = tr; c.s.on = tr.s.uid; c.b.vx = c.b.vz = 0;
  loadOnto(tr, { uid: c.s.uid }, c.m, sl);
  SFX.load(); H.toast("Loaded!", tr.T.enclosed ? "Press T to close the door, then hook it to your truck." : "Now hop in your truck (F) and tow it away.", "good"); save();
}
function unloadCar(tr) {
  const e = tr.loaded.pop(); const c = G.CARS.get(e.uid);
  tr.model.deck.remove(c.m.root); scene.add(c.m.root);
  const back = trailerBack(tr.T), b = c.b;
  b.yaw = tr.yaw; b.x = tr.x - Math.sin(tr.yaw) * (back + c.m.len / 2 + 1); b.z = tr.z - Math.cos(tr.yaw) * (back + c.m.len / 2 + 1);
  const f = freeSpot(b.x, b.z, b.yaw, c.m.len); b.x = f.x; b.z = f.z;
  c.on = null; c.s.on = null; settle(b);
  SFX.load(); save();
}
// ---- truck beds: a dirt bike or quad rides along in the back of a pickup
function bedPoint(t) { const B = bedOf(t.s), fx = Math.sin(t.b.yaw), fz = Math.cos(t.b.yaw), back = -t.m.len / 2 - 1.2; return { x: t.b.x + fx * back, z: t.b.z + fz * back, mid: B }; }
function bedHost(t) {
  if (!t.bedHost) t.bedHost = { bed: true, truck: t, loaded: [], model: { deck: t.m.body }, s: { uid: "bed" + t.s.uid }, get x() { return t.b.x; }, get z() { return t.b.z; }, get yaw() { return t.b.yaw; } };
  return t.bedHost;
}
function putInBed(c, t) {
  const B0 = bedOf(t.s), B = t.m.flatY ? { y: t.m.flatY, z: (B0.front + B0.back) / 2 } : B0, h = bedHost(t), v = vehicleById(c.s.id);
  scene.remove(c.m.root); t.m.body.add(c.m.root);
  if (v.bike) { c.m.root.position.set(0.05, B.y, B.z + 0.05); c.m.root.rotation.set(0, 0.62, 0.1); } // (corner to corner, leaning a little, so it fits)
  else { c.m.root.position.set(0, B.y, B.z); c.m.root.rotation.set(0, 0, 0); }
  h.loaded.push({ uid: c.s.uid, slots: [0], model: c.m }); c.on = h; c.s.on = null; c.s.bed = t.s.uid; c.b.vx = c.b.vz = 0;
}
function loadBed(c, t) {
  exitCar(); putInBed(c, t);
  const w = G.me.w, sx = Math.cos(t.b.yaw), sz = -Math.sin(t.b.yaw); w.x = t.b.x + sx * 2.2; w.z = t.b.z + sz * 2.2;
  SFX.load(); H.toast("In the bed!", "Hop in the " + vehicleById(t.s.id).name + " (F) and drive. Press E at the back to take it out.", "good", 3200); save();
}
function unloadBed(h) {
  const e = h.loaded.pop(); if (!e) return; const c = G.CARS.get(e.uid), t = h.truck;
  t.m.body.remove(c.m.root); scene.add(c.m.root);
  const b = c.b, back = t.m.len / 2 + c.m.len / 2 + 0.8; b.yaw = t.b.yaw + Math.PI;
  b.x = t.b.x - Math.sin(t.b.yaw) * back; b.z = t.b.z - Math.cos(t.b.yaw) * back;
  const f = freeSpot(b.x, b.z, b.yaw, c.m.len); b.x = f.x; b.z = f.z;
  c.on = null; c.s.bed = null; settle(b); SFX.load(); save();
}
// ---- parts: buy, order by drone, open boxes, build a ride
function openDrop(bx) {
  const items = drops.open(bx), n = {}; for (const id of items) n[id] = (n[id] || 0) + 1;
  SFX.cash(); fx.confetti(bx.d.x, groundAt(bx.d.x, bx.d.z) + 1, bx.d.z, 40);
  H.toast("📦 You got:", Object.entries(n).map(([id, k]) => (k > 1 ? k + "× " : "") + partById(id).name).join(", "), "good", 4500);
}
function washCar() {
  const c = mine(); c.s.dirt = 0; c.s.tmud = 0; applyLook(c.m, c.s); SFX.wash();
  for (let i = 0; i < 6; i++) setTimeout(() => fx.splash(c.b.x + (Math.random() - 0.5) * 3, c.b.y + 2.5, c.b.z + (Math.random() - 0.5) * 3, 8), i * 200);
  H.toast("Squeaky clean!", "Your " + vehicleById(c.s.id).name + " is shiny again.", "good"); save();
}

// ---------------------------------------------------------------- the game api (used by the shop screens in menus.js)
export const GAME = {
  get S() { return S; }, G, mine, myTrailer, freeSpot, scene, camera,
  slotsLeft: () => slots() - S.cars.length,
  buyCar(id, color) {
    const v = vehicleById(id);
    if (S.cars.length >= slots()) { H.toast("Your garage is full!", "Buy a bigger house to own more rides (or sell one).", "warn"); SFX.nope(); return false; }
    if (!spend(v.price)) { SFX.nope(); H.toast("Not enough money", "Do some jobs to earn " + money(v.price - S.money) + " more.", "warn"); return false; }
    const s = newCar(id, uid()); s.yaw = Math.PI; if (color != null) s.paint = color;
    const f = v.boat ? boatSpot() : freeSpot(-36, 12, Math.PI, 5); s.x = f.x; s.z = f.z; if (v.boat) s.yaw = MARINA.boat.yaw;
    S.cars.push(s); const c = spawnCar(s);
    if (mine()) exitCar();
    if (inside()) { interiors.leaveRoom(); applyItem(); H.flash("#fff"); } // (walk out of the showroom and straight into your new ride)
    enterCar(c); SFX.buy(); H.bumpMoney(); fx.confetti(s.x, groundAt(s.x, s.z) + 2, s.z, 60);
    if (v.boat) { cam.yaw = s.yaw; cam.snap = true; H.toast("🚤 Your boat is at the Big Bass Lake Marina!", "Drive it on the lake. Stop, press F to stand on the deck, then Q to fish for muskie!", "good", 6000); }
    H.banner("NEW RIDE!", v.name); save(); return true;
  },
  buyTrailer(type, color, at) {
    const T = trailerById(type);
    if (!spend(T.price)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    const s = { uid: uid(), type, x: -60, z: -16, yaw: 0, hitched: null };
    if (T.paintable) s.color = color ?? (T.rv ? 0x2a7ad0 : 0x1a1a1e);
    if (T.enclosed) s.open = false;
    const p = at || { x: -60, z: 14, yaw: 0 }, f = freeSpot(p.x, p.z, p.yaw, T.len * 2); s.x = f.x; s.z = f.z; s.yaw = p.yaw;
    S.trailers.push(s); spawnTrailer(s); SFX.buy(); H.bumpMoney();
    H.toast(T.name + " bought!", "It's parked " + (at ? at.name || "outside" : "by the dealership") + ". Back your truck up to it and press T." + (T.rv ? " Walk up to its side door and press E to go inside!" : ""), "good", 5500); save(); return true;
  },
  sellCar(u, amount) {
    const c = G.CARS.get(u); if (!c || S.cars.length <= 1) return false;
    if (c === mine()) exitCar();
    if (c.on) { const tr = c.on; const i = tr.loaded.findIndex((e) => e.uid === u); tr.loaded.splice(i, 1); tr.model.deck.remove(c.m.root); }
    if (c.bedHost && c.bedHost.loaded.length) unloadBed(c.bedHost); // (selling a truck: the bike in the back stays yours)
    for (const t of G.TRS.values()) if (t.hitched === c.b) { t.hitched = null; t.s.hitched = null; }
    scene.remove(c.m.root); G.CARS.delete(u); S.cars = S.cars.filter((s) => s.uid !== u);
    pay(amount ?? Math.round(vehicleById(c.s.id).price * 0.5)); SFX.cash(); if (S.market) S.market.list = S.market.list.filter((l) => l.uid !== u); save(); return true;
  },
  // ---- Valley Marketplace (📱 phone): list your rides, buyers send offers; buy used rides from other sellers
  get market() { return market(); },
  marketValue(s) { return rideValue(s); },
  marketList(u, price) {
    const M = market(), c = G.CARS.get(u); if (!c || S.cars.length <= 1) { SFX.nope(); H.toast("You need at least one other ride", "You can't sell your only ride!", "warn"); return false; }
    M.list = M.list.filter((l) => l.uid !== u); M.list.push({ uid: u, price: Math.max(50, Math.round(price)), t: G.time, next: 8 + Math.random() * 12, offers: [] });
    SFX.cash(); H.toast("📢 Listed on Marketplace!", "Buyers will message you with offers. Keep playing!", "good", 3000); save(); return true;
  },
  marketUnlist(u) { const M = market(); M.list = M.list.filter((l) => l.uid !== u); SFX.click(); save(); },
  marketAccept(u, i) {
    const M = market(), L = M.list.find((l) => l.uid === u), o = L && L.offers[i], c = G.CARS.get(u); if (!o || !c) return false;
    const name = vehicleById(c.s.id).name;
    if (!GAME.sellCar(u, o.amount)) { SFX.nope(); H.toast("Can't sell it", "You need at least one other ride.", "warn"); return false; }
    M.list = M.list.filter((l) => l.uid !== u); S.stats.marketSold = (S.stats.marketSold || 0) + 1;
    H.bumpMoney(); H.toast("🤝 SOLD to " + o.name + "!", name + " for " + money(o.amount), "cash", 3500); save(); return true;
  },
  marketDecline(u, i) { const L = market().list.find((l) => l.uid === u); if (L) L.offers.splice(i, 1); SFX.click(); save(); },
  marketBuy(i) {
    const M = market(), it = M.used[i]; if (!it) return false;
    if (S.cars.length >= slots()) { H.toast("Your garage is full!", "Buy a bigger house (or sell a ride).", "warn"); SFX.nope(); return false; }
    if (!spend(it.price)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    const me = mapPos(), s = { ...newCar(it.car.id, uid()), ...it.car, uid: uid() }, f = freeSpot(me.x + 6, me.z + 6, me.yaw || 0, 5);
    s.x = f.x; s.z = f.z; s.yaw = me.yaw || 0; if (vehicleById(s.id).boat) { const b = boatSpot(); s.x = b.x; s.z = b.z; }
    S.cars.push(s); spawnCar(s); M.used.splice(i, 1);
    SFX.buy(); H.bumpMoney(); H.toast("🤝 You bought " + it.seller + "'s " + vehicleById(s.id).name + "!", vehicleById(s.id).boat ? "It's waiting at the Big Bass Lake Marina." : "They dropped it off right next to you.", "good", 4000); save(); return true;
  },
  bringCar(u, h, drive) {
    const c = G.CARS.get(u); if (!c || crime.noTeleport()) return;
    if (c.on) unloadCarByUid(u);
    for (const t of G.TRS.values()) if (t.hitched === c.b && c !== mine()) { t.hitched = null; t.s.hitched = null; }
    const far = Math.hypot(c.b.x - h.garage.x, c.b.z - h.garage.z) > 60;
    if (far && !spend(25)) { SFX.nope(); return; }
    if (c === mine() && !drive) exitCar();
    const yaw = h.yaw + Math.PI, f = freeSpot(h.garage.x, h.garage.z, yaw, c.m.len);
    const b = c.b; b.x = f.x; b.z = f.z; b.yaw = yaw; b.vx = b.vz = 0; b.flipped = false; settle(b);
    if (drive) { if (mine() && mine() !== c) exitCar(); if (!mine()) enterCar(c); cam.snap = true; UI.close(); }
    SFX.click(); if (far) H.toast("Delivered!", "A tow service brought it here for $25.", ""); save();
  },
  bringTrailer(u, h) {
    const t = G.TRS.get(u); if (!t || crime.noTeleport()) return; t.hitched = null; t.s.hitched = null;
    const yaw = h.yaw + Math.PI, f = freeSpot(h.garage.x, h.garage.z, yaw, t.T.len * 2);
    t.x = f.x; t.z = f.z; t.yaw = yaw; stepTrailer(t, DT); SFX.click(); save();
  },
  buyHouse(h) {
    if (S.houses.includes(h.id)) return;
    if (!spend(h.price)) { SFX.nope(); H.toast("Not enough money", "You need " + money(h.price - S.money) + " more.", "warn"); return false; }
    S.houses.push(h.id); S.home = h.id; houseSigns(); SFX.buy(); H.bumpMoney(); fx.confetti(h.x, groundAt(h.x, h.z) + 6, h.z, 120);
    H.banner("NEW HOME!", h.name + " · garage room: " + slots() + " rides"); save(); return true;
  },
  setHome(id) { S.home = id; houseSigns(); save(); },
  // ---- camping (camp.js): buy at the Camp Store, set up anywhere from the phone
  buyCamp(id, color) { const it = campItem(id); if (!it || !spend(it.price)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; } camp.buy(id, color); SFX.cash(); H.bumpMoney(); return true; },
  setUpCamp(id) {
    if (inside()) { SFX.nope(); H.toast("Go outside first!", "You can set up your camp anywhere outside.", "warn"); return false; }
    if (mine()) { SFX.nope(); H.toast("Get out of your ride first", "", "warn"); return false; }
    if (!(S.camp.have[id] > 0)) { SFX.nope(); return false; }
    if (S.camp.set.length >= CAMP_MAX) { SFX.nope(); H.toast("Your camp is full", "Pack something up first.", "warn"); return false; }
    startPlacing(id); return true;
  },
  // clothes (the clothing store): put on the outfit you picked and show it to friends
  buyCloth(key, price) { if (S.closet.includes(key)) return true; if (!spend(price)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; } S.closet.push(key); SFX.cash(); H.bumpMoney(); save(); return true; },
  wearOutfit() { setOutfit(S.outfit); G.me.p.setLook(lookFor(S.role, S.gear.mask)); if (mp && mp.on) mp.sendLook(); save(); },
  packCamp(u) { camp.packUp(u); SFX.load(); },
  get camp() { return camp; },
  // sell a house back for 60% of what it cost (you need room left for all your rides)
  sellHouse(h) {
    if (!S.houses.includes(h.id) || !h.price) return false;
    const rest = S.houses.filter((x) => x !== h.id), room = rest.reduce((n, id) => n + (HOUSES.find((q) => q.id === id) || HOUSES[0]).slots, 0);
    if (S.cars.length > room) { SFX.nope(); H.toast("Too many rides!", "Your other garages only fit " + room + " rides. Sell " + (S.cars.length - room) + " first.", "warn", 3500); return false; }
    S.houses = rest;
    if (S.home === h.id) S.home = rest.reduce((a, id) => ((HOUSES.find((q) => q.id === id) || HOUSES[0]).slots > (HOUSES.find((q) => q.id === a) || HOUSES[0]).slots ? id : a), "lot");
    const cash = Math.round(h.price * 0.6); pay(cash); houseSigns(); SFX.cash(); H.bumpMoney(); H.toast("🏠 Sold " + h.name, "+" + money(cash), "cash", 3000); save(); return true;
  },
  // customizing the vehicle you're in
  // ---- car parts
  buyPart(id) { const p = partById(id); if (!p || !spend(p.price)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; } addPart(id); SFX.cash(); H.bumpMoney(); save(); return true; },
  cartAdd(id) { if (S.cart.length >= 12) { SFX.nope(); H.toast("Cart is full", "A drone can only carry 12 parts at a time.", "warn"); return; } S.cart.push(id); SFX.click(); save(); },
  cartRemove(i) { S.cart.splice(i, 1); SFX.click(); save(); },
  orderCart() {
    if (!S.cart.length) return false;
    const sub = S.cart.reduce((a, id) => a + partById(id).price, 0), total = sub + SHIP_FEE(sub);
    if (!spend(total)) { SFX.nope(); H.toast("Not enough money", "You need " + money(total - S.money) + " more.", "warn"); return false; }
    drops.order(S.cart.slice()); S.cart = []; SFX.buy(); H.bumpMoney();
    H.toast("🚁 Order placed!", "A SkyDrop drone is on its way to you. Look up!", "good", 3500); save(); return true;
  },
  // put the parts together in your garage
  buildRide(h, o) {
    const fr = partById(o.frame), mo = partById(o.motor), ti = partById(o.tires);
    const need = [o.frame, o.motor, o.tires, "p_seat", ...(fr && fr.body ? ["p_body"] : []), ...(o.lift ? ["p_lift"] : [])];
    const cnt = {}; for (const id of need) cnt[id] = (cnt[id] || 0) + 1;
    if (!fr || !mo || !ti || Object.entries(cnt).some(([id, k]) => have(id) < k)) { SFX.nope(); H.toast("Missing parts!", "Check the list: you need every part.", "warn"); return false; }
    if (S.cars.length >= slots()) { H.toast("All your garages are full!", "Sell a ride or buy another house first.", "warn"); SFX.nope(); return false; }
    for (const id of need) addPart(id, -1);
    const s = newCar(fr.model, uid()); Object.assign(s, { paint: o.color ?? s.paint, engine: mo.lv, maxEngine: mo.lv, tires: ti.tires, ownTires: ["street", ti.tires], lift: o.lift ? 1 : 0, maxLift: o.lift ? 1 : 0, rust: 0, built: true,
      rims: o.rims || "chrome", neon: o.neon || 0, ownNeon: [0, o.neon || 0], name: String(o.name || "").trim().slice(0, 24) || undefined, flatbed: !!(o.flat && BEDS[fr.model]), ownFlat: !!(o.flat && BEDS[fr.model]) });
    const yaw = h.yaw + Math.PI, f = freeSpot(h.garage.x, h.garage.z, yaw, 6); s.x = f.x; s.z = f.z; s.yaw = yaw;
    S.cars.push(s); const c = spawnCar(s); fx.confetti(s.x, groundAt(s.x, s.z) + 2, s.z, 80); SFX.buy();
    H.banner("YOU BUILT IT!", vehicleById(s.id).name + " · " + mo.name); save(); return c;
  },
  // ---- the build contest: enter a ride you built; the 🛠 Dev menu picks 3 winners, and everyone can buy those here
  enterContest(u) {
    const s = S.cars.find((c) => c.uid === u); if (!s || !s.built) return Promise.resolve(false);
    const a = account(), b = { base: s.id, name: s.name || "", paint: s.paint, rims: s.rims, tires: s.tires, engine: s.engine, lift: s.lift, neon: s.neon, m: modCode(s) }; // (m: light bars, bumpers etc., so the Dev menu sees the whole build)
    return fetch(RELAY + "/mv/build", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ b, by: a ? a.u : "" }) }).then((r) => r.json()).then((r) => {
      if (r.ok) { s.entered = true; save(); SFX.buy(); H.toast("🏆 Entered!", "The GunnerVerse team will look at your build. If it wins, everyone can buy it at Valley Motors!", "good", 4500); return true; }
      H.toast("Couldn't enter it", r.e === "slowdown" ? "You entered a lot of builds. Try again later." : "Try again in a bit.", "warn"); return false;
    }).catch(() => { H.toast("Couldn't reach GunnerVerse", "Check your internet and try again.", "warn"); return false; });
  },
  get winners() { return G.winners || []; },
  buyWinner(i) {
    const w = (G.winners || [])[i]; if (!w) return false; const v = vehicleById(w.base), price = Math.round(v.price * 1.25 / 100) * 100;
    if (S.cars.length >= slots()) { H.toast("Your garage is full!", "Buy a bigger house to own more rides (or sell one).", "warn"); SFX.nope(); return false; }
    if (!spend(price)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    const s = w.m ? Object.assign(carFromCode(w.base, w.m, w.paint), { uid: uid() }) : newCar(w.base, uid()); Object.assign(s, { paint: w.paint, rims: w.rims, tires: w.tires, ownTires: ["street", w.tires], engine: w.engine, maxEngine: w.engine, lift: v.bike ? Math.min(1, w.lift) : w.lift, maxLift: w.lift, neon: w.neon, ownNeon: [0, w.neon], rust: 0, name: w.name, by: w.by });
    s.yaw = Math.PI; const f = freeSpot(-36, 12, Math.PI, 5); s.x = f.x; s.z = f.z; S.cars.push(s); const c = spawnCar(s);
    if (mine()) exitCar(); if (inside()) { interiors.leaveRoom(); applyItem(); H.flash("#fff"); }
    enterCar(c); SFX.buy(); H.bumpMoney(); fx.confetti(s.x, groundAt(s.x, s.z) + 2, s.z, 60); H.banner("NEW RIDE!", w.name + " (built by " + w.by + ")"); save(); return true;
  },
  winnerPreview(i) { const w = (G.winners || [])[i]; if (w) GAME.showroomCar({ ...(w.m ? carFromCode(w.base, w.m, w.paint) : newCar(w.base, 0)), paint: w.paint, rims: w.rims, tires: w.tires, engine: w.engine, lift: w.lift, neon: w.neon }); },
  // the flatbed mod (Mud & Chrome → 🛻 Bed): rebuilds the truck with a flat deck (or puts the bed back)
  setFlatbed(on) {
    const c = mine(); if (!c || !BEDS[c.s.id] || !!c.s.flatbed === !!on) return false;
    if (c.bedHost && c.bedHost.loaded.length) { SFX.nope(); H.toast("Take the ride out of the back first", "", "warn"); return false; }
    const cost = on && !c.s.ownFlat ? FLATBED_PRICE : 0;
    if (cost && !spend(cost)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    c.s.flatbed = !!on; if (on) c.s.ownFlat = true;
    scene.remove(c.m.root); const m = buildCar(c.s); scene.add(m.root); c.m = m; c.b.model = m; c.bedHost = null; placeModel(c.b);
    if (cost) { SFX.cash(); H.bumpMoney(); } else SFX.click(); fx.sparks(c.b.x, c.b.y + 1.2, c.b.z, 14); save(); return true;
  },
  // truck bed length (Mud & Chrome → 🛻 Bed): short, standard or long. The truck gets rebuilt.
  setBedLen(i) {
    const c = mine(); if (!c || !BEDS[c.s.id] || !BED_LENS[i] || (c.s.bedLen ?? 1) === i) return false;
    if (c.bedHost && c.bedHost.loaded.length) { SFX.nope(); H.toast("Take the ride out of the back first", "", "warn"); return false; }
    const own = c.s.ownBed || [1], cost = own.includes(i) ? 0 : BED_LENS[i].price;
    if (cost && !spend(cost)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    c.s.bedLen = i; c.s.ownBed = [...new Set([...own, i])];
    scene.remove(c.m.root); const m = buildCar(c.s); scene.add(m.root); c.m = m; c.b.model = m; c.bedHost = null; placeModel(c.b);
    if (cost) { SFX.cash(); H.bumpMoney(); } else SFX.click(); fx.sparks(c.b.x, c.b.y + 1.2, c.b.z, 14); save(); return true;
  },
  // dirt bike suspension (the whole bike grows or shrinks so the wheels always match)
  setSuspension(i) {
    const c = mine(); if (!c || !c.m.realBike || !SUSP[i] || (c.s.susp ?? 1) === i) return false;
    if (c.bedHost && c.bedHost.loaded.length) return false;
    const own = c.s.ownSusp || [1], cost = own.includes(i) ? 0 : SUSP[i].price;
    if (cost && !spend(cost)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    c.s.susp = i; c.s.ownSusp = [...new Set([...own, i])];
    scene.remove(c.m.root); const m = buildCar(c.s); scene.add(m.root); c.m = m; c.b.model = m; placeModel(c.b);
    if (cost) { SFX.cash(); H.bumpMoney(); } else SFX.click(); fx.sparks(c.b.x, c.b.y + 0.8, c.b.z, 10); save(); return true;
  },
  // bolt-on mods (Mud & Chrome: light bars, running boards, antennas, winch, bike bars/pads/grips, supermoto, helmets, mower deck)
  setMod(kind, val, cost) {
    const c = mine(); if (!c) return false;
    if (c.bedHost && c.bedHost.loaded.length) { SFX.nope(); H.toast("Take the ride out of the back first", "", "warn"); return false; }
    if (cost && !spend(cost)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    c.s[kind] = val; c.s["own_" + kind] = [...new Set([...(c.s["own_" + kind] || []), val])];
    scene.remove(c.m.root); const m = buildCar(c.s); scene.add(m.root); c.m = m; c.b.model = m; c.bedHost = null; retune(c.b); placeModel(c.b);
    if (cost) { SFX.cash(); H.bumpMoney(); } else SFX.click(); fx.sparks(c.b.x, c.b.y + 1.0, c.b.z, 10); save(); return true;
  },
  gfx() { return { level: quality, picked: S.gfx != null, list: GFX }; },
  setGfx(lv) { S.gfx = lv; save(); setGfx(lv); },
  dayMode() { S.dayMode = ((S.dayMode || 0) + 1) % 3; save(); return S.dayMode; },
  // Dev menu: day + night for everybody in the lobby (or just you when you're playing alone). m: 0 cycle, 1 always day,
  // 2 always night; tod: a time to jump to (null = keep the time)
  devTime(m, tod) {
    const L = mp && mp.on ? mp.lobbyTime() : null;
    if (L) { mp.sendTime(m, tod == null ? L.o : todOffset(tod, L.now / 1000)); return "lobby"; }
    S.dayMode = m; if (tod != null) S.tod = tod; save(); return "solo";
  },
  energy() { return rumble ? rumble.energy : 6; },
  timeInfo() { const L = mp && mp.on ? mp.lobbyTime() : null; return { lobby: !!L, m: L ? L.m : S.dayMode || 0, text: extras.timeText() }; },
  radio() { audio(); IN.forceTap("KeyN"); },
  buyScrubber() { if (!spend(25)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; } S.scrubber = true; SFX.cash(); H.bumpMoney(); save(); return true; },
  scrubFx(done) {
    const c = mine(); if (!c) return; SFX.wash(); for (let i = 0; i < 3; i++) fx.splash(c.b.x + (Math.random() - 0.5) * 2.5, c.b.y + 1.4, c.b.z + (Math.random() - 0.5) * 3, 6);
    if (done) { fx.confetti(c.b.x, c.b.y + 2.5, c.b.z, 40); H.toast("✨ Rust gone!", "Your " + vehicleById(c.s.id).name + " is shiny now.", "good"); }
  },
  // 🔧 fix the dents, scratches + smoke (Mud & Chrome → Repair)
  repairCost() { const c = mine(); return c ? Math.round((c.s.dmg || 0) * 6) : 0; },
  repair() {
    const c = mine(); if (!c || !(c.s.dmg > 0)) return false; const cost = GAME.repairCost();
    if (!spend(cost)) { SFX.nope(); H.toast("Not enough money", "Fixing it costs " + money(cost) + ".", "warn"); return false; }
    c.s.dmg = 0; rebuildModel(c); SFX.cash(); H.bumpMoney(); fx.confetti(c.b.x, c.b.y + 2.5, c.b.z, 40); H.toast("🔧 Good as new!", "No more dents or scratches.", "good"); save(); return true;
  },
  custom(kind, val, cost) {
    const c = mine(); if (!c) return false;
    if (cost && !spend(cost)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; }
    c.s[kind] = val; applyLook(c.m, c.s); retune(c.b); if (cost) { SFX.cash(); H.bumpMoney(); } else SFX.click();
    save(); return true;
  },
  startRace(id) {
    const def = raceById(id), c = mine();
    if (!c) { H.toast("You need a vehicle to race!", "", "warn"); return; }
    if (crime.noTeleport()) return;
    if (jobs.active) { H.toast("You're on a job", "Finish or quit your job first (phone → Jobs).", "warn"); return; }
    const t = myTrailer(); if (t) { t.hitched = null; t.s.hitched = null; }
    UI.close();
    G.race = new Race(scene, def, { teleport: teleportMe });
    G.raceFrom = { x: PLACES[def.place].x, z: PLACES[def.place].z };
    G.mode = "race"; H.toast("🏁 " + def.name, "Get ready! Drive through the glowing hoops. R = back to the track.", "good", 4000); S.stats.races++;
  },
  quitRace() { endRace(); },
  takeJob(i) { return jobs.take(i); }, cancelJob() { jobs.cancel(); }, get jobs() { return jobs; },
  mePos() { return mapPos(); },
  sellItem(i) { const list = i < 0 ? S.backpack.splice(0) : S.backpack.splice(i, 1); const n = list.reduce((a, it) => a + it.v, 0); if (!n) return; pay(n); S.stats.pawned = (S.stats.pawned || 0) + n; SFX.cash(); H.bumpMoney(); H.toast("+" + money(n), "Sold " + list.length + " thing" + (list.length === 1 ? "" : "s") + " to the pawn shop.", "cash", 2400); save(); },
  setWaypoint(p) { G.waypoint = p; setBeacon(gpsBeacon, p); if (p) H.toast("GPS set", "Follow the purple arrow to " + (p.name || "your spot"), ""); },
  showroomCar(car) { // (a whole car setup on the showroom stand: contest winners)
    GAME.showroom(null); const m = buildCar(car); const R = inside() && interiors.cur.stage ? interiors.cur : null;
    if (R && R.featured) R.featured.visible = false;
    G.previewAt = R ? { x: POCKET.x + R.stage.x, y: R.stage.y, z: POCKET.z + R.stage.z, inside: true } : { x: -36, y: 1.45, z: 18 };
    m.root.position.set(G.previewAt.x, G.previewAt.y, G.previewAt.z); scene.add(m.root); G.preview = m;
  },
  showroom(id, color) {
    if (G.preview) { scene.remove(G.preview.root); G.preview = null; }
    if (!id) { if (inside() && interiors.cur.featured) interiors.cur.featured.visible = true; return; }
    const isT = !!trailerById(id);
    const m = isT ? { root: (() => { const g = new THREE.Group(); g.add(trailerModel(id, color)); return g; })() } : buildCar(Object.assign(newCar(id, 0), color != null ? { paint: color } : {}));
    const R = inside() && interiors.cur.stage ? interiors.cur : null; // (inside the showroom: it shows up on the big middle turntable)
    if (R && R.featured) R.featured.visible = false;
    G.previewAt = R ? { x: POCKET.x + R.stage.x, y: R.stage.y, z: POCKET.z + R.stage.z, inside: true } : { x: -36, y: 1.45, z: 18 };
    m.root.position.set(G.previewAt.x, G.previewAt.y, G.previewAt.z); scene.add(m.root); G.preview = m;
  },
  // ---- the phone's Dev app (code 2468)
  devMoney(n) { S.money = Math.max(0, Math.min(999999999, Math.round(n))); H.bumpMoney(); save(); },
  devCar(id) {
    const v = vehicleById(id), s = newCar(id, uid()); s.yaw = Math.PI; const me = mapPos();
    const f = inside() ? freeSpot(-36, 12, Math.PI, 5) : freeSpot(me.x + 6, me.z, 0, 5); s.x = f.x; s.z = f.z;
    S.cars.push(s); spawnCar(s); SFX.buy(); H.toast("🛠 Free ride!", v.name + " is parked " + (inside() ? "outside Valley Motors." : "right next to you."), "good", 3000); save();
  },
  devHouses() { S.houses = ["lot", ...HOUSES.filter((h) => h.price).map((h) => h.id)]; SFX.buy(); houseSigns(); H.toast("🛠 You own every house!", "Way more garage room now.", "good"); save(); },
  devWanted(n) { crime.setWanted(n); save(); },
  paintTrailer(u, color) { const t = G.TRS.get(u); if (!t || !t.model.body || !spend(150)) { SFX.nope(); return false; } t.s.color = color; t.model.body.color.set(color); SFX.buy(); H.bumpMoney(); save(); return true; },
  wipe() { wipe(); location.reload(); },
  get crime() { return crime; }, get fishing() { return fishing; }, get mp() { return mp; },
  copAtStation() { const why = crime.copAtStation(); if (why) { SFX.nope(); H.toast("Can’t switch right now", why, "warn"); return false; } return true; },
  setRole(r) { const why = crime.setRole(r); if (why) { SFX.nope(); H.toast("Can’t switch right now", why, "warn"); return false; } return true; },
  buyGear(g) { if (S.gear[g.id]) return false; if (!spend(g.price)) { SFX.nope(); H.toast("Not enough money", "You need " + money(g.price - S.money) + " more.", "warn"); return false; } S.gear[g.id] = true; SFX.buy(); H.bumpMoney(); if (g.id === "mask") G.me.p.setLook(lookFor(S.role, true)); save(); return true; },
  buyBlaster(bl) { if (!S.blasters.includes(bl.id)) { if (!spend(bl.price)) { SFX.nope(); H.toast("Not enough money", "You need " + money(bl.price - S.money) + " more.", "warn"); return false; } S.blasters.push(bl.id); SFX.buy(); H.bumpMoney(); } S.blaster = bl.id; S.equip = "blaster"; applyItem(); save(); return true; },
  buyRod(r) { if (!S.rods.includes(r.id)) { if (!spend(r.price)) { SFX.nope(); H.toast("Not enough money", "You need " + money(r.price - S.money) + " more.", "warn"); return false; } S.rods.push(r.id); SFX.buy(); H.bumpMoney(); } S.rod = r.id; S.equip = "rod"; applyItem(); save(); return true; },
  sellFish() { const { n, c } = fishing.sellAll(); if (!c) { SFX.nope(); return 0; } pay(n); SFX.cash(); H.bumpMoney(); H.toast("+" + money(n), "Sold " + c + " fish!", "cash"); save(); return n; },
  copCar(id) { S.cop.car = id; const c = policeCar(); if (c) { const { x, z } = c.b, yaw = c.b.yaw, was = c === mine(); removePoliceCar(); const n = spawnPoliceCar(x, z, yaw); if (was) enterCar(n); } save(); },
  refillSpikes() { S.cop.spikes = 3; SFX.load(); save(); },
  buyInterceptor() { if (S.cop.interceptor) return true; if (!spend(15000)) { SFX.nope(); H.toast("Not enough money", "", "warn"); return false; } S.cop.interceptor = true; SFX.buy(); H.bumpMoney(); GAME.copCar("interceptor"); return true; },
  policeCar,
  muted(m) { S.muted = m; setMuted(m); $("bMute").textContent = m ? "🔇" : "🔊"; save(); },
};
function trailerModel(id, color) { const tm = makeTrailer({ type: id, x: 0, z: 0, yaw: 0, color }, new THREE.Group()); tm.model.root.position.set(0, 0, 0); tm.model.root.rotation.set(0, 0, 0); return tm.model.root; }
function unloadCarByUid(u) { const c = G.CARS.get(u), tr = c.on; if (tr.bed) { unloadBed(tr); return; } const i = tr.loaded.findIndex((e) => e.uid === u); const [e] = tr.loaded.splice(i, 1); tr.loaded.push(e); unloadCar(tr); }
function endRace() {
  if (!G.race) return;
  G.race.dispose(); G.race = null; G.mode = "play";
  const p = G.raceFrom; teleportMe(p.x + 4, p.z, mine() ? mine().b.yaw : 0);
}

// ---------------------------------------------------------------- the main loop
let fixT = 0, acc = 0, last = performance.now(), saveT = 0, fpsT = 0, frames = 0, slowT = 0, miniT = 0, limT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (G.mode === "thumb") return;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  if (!G.frozen) { acc += dt; let n = 0; while (acc >= DT && n < 4) { tick(DT); acc -= DT; n++; } if (n >= 4) acc = 0; }
  draw(dt);
  // automatic quality: if the computer is struggling, draw fewer pixels
  if ((fixT -= dt) <= 0) { fixT = 2; fixNormals(scene); }
  frames++; fpsT += dt;
  if (fpsT > 2) { const fps = frames / fpsT; frames = 0; fpsT = 0; if (fps < 32 && quality && S.gfx == null) { slowT++; if (slowT >= 2) { slowT = 0; setGfx(quality - 1); H.toast("Graphics lowered to " + GFX[quality].name, "So the game runs smoother. Change it in Settings.", "", 2600); } } else slowT = 0; }
}
function tick(dt) {
  G.time += dt;
  extras.clock(dt);
  const blocked = G.mode === "side" || G.mode === "modal" || G.mode === "map";
  const c = mine();
  const raceLock = G.race && G.race.state === "count";
  if (G.dead) { G.actions = {}; G.dead.t += dt; deathTimer(DEAD_T - G.dead.t); if (G.dead.t >= DEAD_T) respawn(); }
  if (G.push && (G.push.t -= dt) <= 0) { if (G.push.v.b.flipped) G.push.v.b.roll = 1.55; G.push = null; }
  // keys that work anytime you're playing
  if (!blocked && !G.dead) {
    const A = actions(); G.actions = A;
    if (IN.pressed("KeyF") && A.F && !G.race && !crime.jail && !crime.ko) A.F.fn();
    // E: tap, or hold for things like robbing + cuffing
    const eTap = IN.pressed("KeyE");
    if (A.E && A.E.hold && !G.race) {
      const h = G.hold && G.hold.id === A.E.id ? G.hold : null;
      if (IN.isHeld("KeyE")) {
        if (!h) { G.hold = { id: A.E.id, t: 0 }; A.E.start && A.E.start(); }
        G.hold.t += dt; A.E.tick && A.E.tick(G.hold.t / A.E.hold);
        if (G.hold.t >= A.E.hold) { G.hold = null; A.E.done(); }
      } else if (h) { h.t = Math.max(0, h.t - dt * 0.5); }
    } else { G.hold = null; if (eTap && A.E && !G.race) A.E.fn(); }
    if (IN.pressed("KeyT") && A.T && !G.race) A.T.fn();
    if (IN.pressed("KeyQ") && !G.race) { if (G.placing && A.Q) A.Q.fn(); else if (!(jets && jets.fire())) useItem(); }
    if (IN.pressed("KeyV")) toggleFP();
    if (IN.pressed("KeyX") && !G.race && !c) { if (!(brawl && brawl.x())) cycleItem(); }
    if (IN.pressed("KeyG")) { if (c && isPlane(c) && !c.wreck) planeGear(c); else if (c && c.police) { G.siren = !G.siren; SFX.click(); H.toast(G.siren ? "🚨 Siren ON" : "Siren off", "", "", 1200); } else if (c) SFX.nope(); }
    if (IN.pressed("KeyH")) (c && ["hauler", "monster"].includes(c.s.id) ? SFX.hornBig : SFX.horn)();
    if (IN.pressed("KeyR")) resetVehicle();
    extras.keys(IN.pressed, c);
  } else IN.pressed("KeyN");
  // driving
  if (c) {
    const inp = blocked || raceLock || G.dead ? { thr: 0, steer: 0, hand: true } : IN.drive();
    if (isPlane(c)) { // (planes read W and S on their own: both together = lift off. The arrow keys turn the nose, not the camera)
      const on = !(blocked || raceLock || G.dead);
      inp.w = on && (IN.isHeld("KeyW") || inp.thr > 0.3) ? 1 : 0; inp.s = on && (IN.isHeld("KeyS") || inp.thr < -0.3) ? 1 : 0; inp.yaw = on ? IN.arrowLook().x : 0;
    }
    if (c.wreck && isPlane(c)) { inp.w = 1; inp.s = 0; inp.steer = 0.4; inp.hand = false; } // (a burning plane spirals down)
    inp.wheelie = G.wheelieTap; G.wheelieTap = false;
    if (G.kick && G.kick.c === c) { inp.thr = 0; inp.wheelie = false; kickTick(c, dt); } else if (G.kick) G.kick = null;
    if (G.mode === "side" && G.panel === "customs") { c.b.vx = c.b.vz = 0; c.b.x += (36 - c.b.x) * 0.2; c.b.z += (-40 - c.b.z) * 0.2; c.b.yaw += dt * 0.35; } // (spinning on the turntable)
    const plane = isPlane(c), spd0 = Math.hypot(c.b.vx || 0, c.b.vz || 0), b = plane ? stepPlane(c.b, inp, dt) : stepCar(c.b, inp, dt);
    if (city && !c.wreck) city.rideHit(b, spd0, plane);
    if (plane) planeEffects(c, b, inp, dt); else if (!c.wreck) carEffects(c, b, inp, dt); else engine(false);
    extras.tick(dt, c);
  } else {
    extras.tick(dt, null);
    const w = IN.walk(); const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
    const frozen = blocked || G.lockWalk || (brawl && brawl.frozen()) || (rumble && rumble.frozen()) || !!crime.ko || !!G.dead || !!G.ride || (fishing.busy && fishing.state !== "wait");
    if (fishing.state === "wait" && Math.hypot(w.x, w.y) > 0.3) fishing.cancel(); // (walking away reels the line in)
    const mx = frozen ? 0 : -fz * w.x + fx * w.y, mz = frozen ? 0 : fx * w.x + fz * w.y;
    const jump = !frozen && !fishing.busy && IN.pressed("Space");
    if (jump) SFX.jump();
    if (inside()) interiors.step(G.me.w, G.lockWalk ? 0 : mx, G.lockWalk ? 0 : mz, w.run, jump && !G.lockWalk, dt);
    else if (!G.lockWalk) {
      const W0 = G.me.w, fall = W0.air ? W0.vy : 0;
      if (G.chute) W0.vy = Math.max(W0.vy, -5);
      stepWalker(W0, mx, mz, w.run, jump && !G.chute, dt);
      if (G.chute) { if (!W0.air) { G.chute = null; G.me.chute.visible = false; SFX.land(1); H.toast("🪂 Touchdown!", "", "good", 1500); } }
      else if (!W0.air && fall < -26 && waterDepth(W0.x, W0.z) < 0.6) { G.shake = 0.6; SFX.land(3); if (city) city.api.fx.dust(W0.x, W0.y, W0.z, 10); H.toast("💥 SUPER HERO LANDING!", "That was a long way down... and you're fine!", "good", 2200); }
    }
  }
  if (G.ride) { // (riding along: you go wherever your friend's ride goes)
    const p = mp && mp.on ? mp.players.get(G.ride) : null;
    if (!p || !p.car || p.away || p.room || c) endRide(false);
    else { const st = MP.seatAt(p.car, p.x, p.y + 0.06, p.z, p.r), w = G.me.w; w.x = st.x; w.z = st.z; w.y = st.y; w.yaw = p.r; w.vx = w.vz = w.vy = 0; w.moving = 0; }
  }
  if (G.placing && (c || inside())) stopPlacing();
  // bumping into other vehicles / trailers
  const me = c ? c.b : G.me.w;
  if (c) {
    carVsStuff(c.b);
    const b = c.b; let pts = crashPts(b.hit) + crashPts(b.bumpHit || 0) + (b.land > 22 && !isPlane(c) ? (b.land - 20) * 2 : 0); b.bumpHit = 0;
    if (b.flipped && !c.wasFlipped) pts += 6; c.wasFlipped = b.flipped;
    if (b.crash) { pts += b.crash > 11 ? 100 : b.crash * 3; if (b.crash > 11) G.shake = 1; else { SFX.crash(b.crash / 2); G.shake = 0.6; } }
    if (b.rough) { pts += b.rough; SFX.crash(Math.min(8, b.rough / 6)); G.shake = Math.min(1, 0.3 + b.rough / 60); fx.sparks(b.x, b.y + 0.5, b.z, 12 + Math.round(b.rough / 2)); fx.dust(b.x, b.y, b.z, 10); } // (a plane's rough landing: damage, no boom)
    if (pts > 0) hurtCar(c, pts, b.crash > 11);
  }
  else if (!G.ride) { for (const o of G.CARS.values()) if (!o.on && !(o.b.t.boat && G.me.w.y > o.b.y + 0.3)) for (const k of carCircles(o.b)) bumpPair(G.me.w, 0.4, k, k.r, true); if (mp && mp.on) for (const k of mp.carCircles()) bumpPair(G.me.w, 0.4, k, k.r, true); }
  burnTick(dt);
  if (crash) crash.update(dt, mapPos()); if (city) city.update(dt);
  if (brawl) brawl.update(dt, IN); if (jets) jets.update(dt); if (rumble) rumble.update(dt);
  lbTick(dt);
  for (const t of G.TRS.values()) { stepTrailer(t, dt); stepDoor(t, dt); }
  stepGarageDoors(dt);
  driveInTrailers();
  if (G.tow) stepTrailer(G.tow, dt);
  if (G.race) raceTick(dt);
  jobs.update(dt);
  crime.update(dt);
  traffic.update(dt, inside() || !!G.race || THUMB);
  if (inside()) heist.update(dt);
  npcs.update(dt, inside() || !!G.race);
  drops.update(dt);
  fishing.update(dt, !blocked && IN.isHeld("KeyQ"));
  G.mktT = (G.mktT || 0) + dt; if (G.mktT >= 1) { marketTick(G.mktT); G.mktT = 0; }
  mp.update(dt);
  airfield.update(dt);
  if (G.aimT > 0) G.aimT -= dt;
  G.rescueT -= dt; if (G.rescueT <= 0 && !inside()) { G.rescueT = 0.5; rescue(); }
  if (G.waypoint && !inside() && Math.hypot(G.waypoint.x - me.x, G.waypoint.z - me.z) < 14) { G.waypoint = null; setBeacon(gpsBeacon, null); H.toast("You made it!", "", "good"); SFX.check(); }
  if (G.hintT > 0) G.hintT -= dt;
  fx.update(dt);
  saveT += dt; if (saveT > 6) { saveT = 0; syncSave(); }
}
// ---------------- the safety net: anything that leaves the valley, falls through the ground or sinks in deep water
// gets put back on the nearest road (or trail)
const lost = (o, y) => !Number.isFinite(o.x) || !Number.isFinite(o.z) || !Number.isFinite(y) || Math.abs(o.x) > EDGE + 3 || Math.abs(o.z) > EDGE + 3 || y < groundAt(o.x, o.z) - 2.5;
function rescue() {
  const c = mine(), me = c ? c.b : G.me.w;
  // stuck in deep water (the pond, the deep part of the river)
  const deep = c && !isBoat(c) ? c.b.floodT > 3.4 : false, mudDeep = deep && c.b.mudD > 0.2;
  if (lost(me, me.y) || deep) {
    const p = nearestRoad(Number.isFinite(me.x) ? me.x : 0, Number.isFinite(me.z) ? me.z : 0);
    teleportMe(p.x, p.z, p.yaw); if (c) { c.b.flood = 0; c.b.floodT = 0; }
    const tip = c && canSnorkel(vehicleById(c.s.id)) && !c.s.snork ? "Get a snorkel kit at Mud & Chrome to go deeper!" : "We put you back on the nearest road.";
    H.toast(mudDeep ? "Blub! Your engine sucked up mud" : deep ? "Glub glub! Your engine flooded" : "Whoa! Back on solid ground", deep ? "Towed out. " + tip : "We put you back on the nearest road.", "warn", 4200);
  }
  for (const o of G.CARS.values()) if (o !== c && !o.on && (lost(o.b, o.b.y) || !o.b.t.boat && waterDepth(o.b.x, o.b.z) > 2.2)) { const p = nearestRoad(Number.isFinite(o.b.x) ? o.b.x : 0, Number.isFinite(o.b.z) ? o.b.z : 0); const f = freeSpot(p.x, p.z, p.yaw, o.m.len); Object.assign(o.b, { x: f.x, z: f.z, yaw: p.yaw, vx: 0, vz: 0, vy: 0, flipped: false }); settle(o.b); }
  for (const t of G.TRS.values()) if (!t.hitched && lost(t, t.y)) { const p = nearestRoad(Number.isFinite(t.x) ? t.x : 0, Number.isFinite(t.z) ? t.z : 0); t.x = p.x; t.z = p.z; t.yaw = p.yaw; stepTrailer(t, DT); }
  for (const k of crime.cops) if (lost(k.b, k.b.y)) { const p = nearestRoad(k.b.x || 0, k.b.z || 0); Object.assign(k.b, { x: p.x, z: p.z, yaw: p.yaw, vx: 0, vz: 0, vy: 0, y: groundAt(p.x, p.z) }); }
  const rc = crime.call && crime.call.robber.car.b; if (rc && lost(rc, rc.y)) { const p = nearestRoad(rc.x || 0, rc.z || 0); Object.assign(rc, { x: p.x, z: p.z, yaw: p.yaw, vx: 0, vz: 0, vy: 0, y: groundAt(p.x, p.z) }); }
}
// push the driven vehicle off parked ones (a simple version of bumpPair that moves the car body)
// crashing into your friends' cars in a lobby: you bounce off on your screen, and they get shoved on theirs
const bumpT = new Map();
function friendCars(b) {
  if (!mp || !mp.on) return;
  for (const k of mp.carCircles()) for (const a of carCircles(b)) {
    const dx = a.x - k.x, dz = a.z - k.z, d = Math.hypot(dx, dz), m = a.r + k.r;
    if (d >= m || d < 1e-4 || Math.abs(b.y - k.y) > 2.5) continue;
    const nx = dx / d, nz = dz / d; b.x += nx * (m - d); b.z += nz * (m - d);
    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) {
      b.vx -= nx * vn * 1.4; b.vz -= nz * vn * 1.4; b.hit = Math.max(b.hit, -vn);
      const now = performance.now();
      if (-vn > 2 && now - (bumpT.get(k.id) || 0) > 250) { bumpT.set(k.id, now); mp.bump(k.id, -nx * -vn * 0.9, -nz * -vn * 0.9); }
    }
  }
}
function carVsStuff(b) {
  friendCars(b);
  for (const o of G.CARS.values()) {
    if (o.b === b || o.on) continue;
    for (const a of carCircles(b)) for (const k of carCircles(o.b)) {
      const dx = a.x - k.x, dz = a.z - k.z, d = Math.hypot(dx, dz), m = a.r + k.r;
      if (d >= m || d < 1e-4 || Math.abs(b.y - o.b.y) > 2.5) continue;
      const nx = dx / d, nz = dz / d, pen = m - d; b.x += nx * pen; b.z += nz * pen;
      const vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= nx * vn * 1.3; b.vz -= nz * vn * 1.3; b.hit = Math.max(b.hit, -vn); if (-vn > 7) hurtCar(o, crashPts(-vn)); }
    }
  }
  const me = mine();
  for (const t of G.TRS.values()) {
    if (t.hitched === b || Math.abs((t.y ?? b.y) - b.y) > 3) continue; // (flying over it)
    if (me && me.b === b && (canDriveIn(t, me) || onDeckZone(t, me))) continue; // (lined up behind it / up on it: let the ride drive up the ramp)
    const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), half = t.T.id === "flatbed" ? 4.5 : t.T.id === "gooseneck" ? 5.2 : t.T.enclosed ? 3.2 : t.T.rv ? 3.4 : 1.8;
    for (const a of carCircles(b)) for (const s of t.T.rv ? [-3.4, -1.7, 0, 1.7, 3.4] : [-half, 0, half]) {
      const kx = t.x + fx * s, kz = t.z + fz * s, dx = a.x - kx, dz = a.z - kz, d = Math.hypot(dx, dz), m = a.r + 1.3;
      if (d >= m || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d; b.x += nx * (m - d); b.z += nz * (m - d);
      const vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= nx * vn * 1.2; b.vz -= nz * vn * 1.2; }
    }
  }
  if (G.race) for (const a of G.race.ais) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 2.4 && d > 1e-3) { b.x += (dx / d) * (2.4 - d); b.z += (dz / d) * (2.4 - d); } }
}
// mud, dust, splashes, crashes, landings, big air, the engine sound
let lookT = 0, wasAir = false;
function carEffects(c, b, inp, dt) {
  const sp = speedOf(b), fx2 = Math.sin(b.yaw), fz2 = Math.cos(b.yaw);
  if (b.hit > 6) { SFX.crash(b.hit / 3); G.shake = Math.min(1, b.hit / 20); fx.sparks(b.x + fx2 * c.m.len / 2, b.y + 0.8, b.z + fz2 * c.m.len / 2, 12); jobs.crash(); }
  if (b.land > 5) { SFX.land(b.land / 2); G.shake = Math.min(0.8, b.land / 30); fx.dust(b.x, b.y, b.z, 6); if (b.surf === SURF.MUD) { fx.mud(b.x, b.y, b.z, 0, 0, 30, 1.4); SFX.squish(); } if (b.surf === SURF.WATER) { fx.splash(b.x, WATER_Y, b.z, 30, 1.4); SFX.splash(); } }
  if (wasAir && !b.air && b.airT > 1.0 && sp > 8 && !G.race) {
    const cash = Math.round(b.airT * 12); pay(cash); S.stats.bigAir++; H.bumpMoney();
    H.toast(b.airT > 2 ? "MEGA AIR!" : "BIG AIR!", b.airT.toFixed(1) + " seconds in the air! +" + money(cash), "cash", 2200); SFX.air();
  }
  wasAir = b.air;
  if (b.flipped) { G.hint = G.race ? "Oops, you flipped! Press R to flip back" : "🙃 You flipped! Get out (F), then hold E next to it to push it back over"; G.hintT = 0.3; }
  if (b.heat > 1) { G.hint = "🌡️ OVERHEATING! The radiator is full of mud. Get out of the mud to cool off (a radiator relocation kit fixes it)"; G.hintT = 0.3; if (Math.random() < 0.4) fx.smoke(b.x + Math.sin(b.yaw) * c.m.len * 0.4, b.y + 1.0, b.z + Math.cos(b.yaw) * c.m.len * 0.4, 1); }
  else if (b.heat > 0.7) { G.hint = "🌡️ Engine getting hot in the mud..."; G.hintT = 0.3; }
  // roll coal: stomp the gas and black smoke pours out of the stacks (more at higher levels, a huge cloud when you floor it from slow)
  if (c.m.coalAt && !b.flood && inp.thr > 0.4) {
    const lv = c.m.coalLv || 1, punch = Math.max(0, 1 - speedOf(b) / 14), k = Math.min(0.85, (0.2 + punch * 0.8) * [0, 0.35, 0.6, 0.85][lv]);
    if (Math.random() < k) { c.m.body.updateMatrixWorld(true); for (const p of c.m.coalAt) { const w = c.m.body.localToWorld(p.clone()); fx.coal(w.x, w.y, w.z, -Math.sin(b.yaw) * speedOf(b) * 0.3, lv, punch); } }
  }
  if (b.flood > 0.5) { G.hint = "💦 ENGINE FLOODED! " + (b.mudD > 0.2 ? "The mud is too deep" : "The water is too deep") + (canSnorkel(vehicleById(c.s.id)) && !c.s.snork ? " (a snorkel kit lets you go deeper)" : ""); G.hintT = 0.3; }
  if (isBoat(c) && b.beached && sp < 1) { G.hint = "🚤 Boats don't drive on land! R = back to the marina"; G.hintT = 0.3; }
  mudFx(c, b, sp, fx2, fz2, dt);
  // the ground flies up behind your wheels
  if (!b.air && sp > 3) {
    const rx = b.x - fx2 * c.m.len * 0.4, rz = b.z - fz2 * c.m.len * 0.4;
    if (b.surf === SURF.MUD) { if (Math.random() < 0.7) fx.mud(rx, b.y + (b.mudD || 0) * 0.8, rz, fx2, fz2, 2, Math.min(1.6, (sp / 12) * (1 + (b.mudD || 0)))); c.s.dirt = Math.min(1, (c.s.dirt || 0) + dt * 0.1); if (Math.random() < 0.03) SFX.squish(); }
    else if (isBoat(c) && !b.beached) { if (Math.random() < Math.min(0.8, sp / 14)) fx.spray(rx - fx2 * 0.8, WATER_Y + 0.1, rz - fz2 * 0.8, fx2, fz2, 3, Math.min(1.5, sp / 12)); if (sp > 7 && Math.random() < 0.45) for (const sd of [-1, 1]) fx.spray(b.x + fx2 * 1.6 + fz2 * sd * 1.15, WATER_Y + 0.05, b.z + fz2 * 1.6 - fx2 * sd * 1.15, -fz2 * sd, fx2 * sd, 1, 0.7); }
    else if (b.surf === SURF.WATER) { if (Math.random() < 0.6) fx.splash(rx, WATER_Y + 0.1, rz, 3, Math.min(1.2, sp / 14)); c.s.dirt = Math.max(0, (c.s.dirt || 0) - dt * 0.15); if (Math.random() < 0.04) SFX.splash(); }
    else if ([SURF.DIRT, SURF.TRACK, SURF.SAND, SURF.ROCK].includes(b.surf)) { if (Math.random() < Math.min(0.5, sp / 40)) fx.dust(rx, b.y, rz, 1, 0xc8a878, 0.3 + sp / 90); c.s.dirt = Math.min(1, (c.s.dirt || 0) + dt * 0.01); }
    else if (b.slip > 5 && Math.random() < 0.5) fx.dust(rx, b.y, rz, 1, b.surf === SURF.GRASS ? 0x9ad07a : 0xdddddd, 0.45);
  }
  // burnout: smoke (or dirt, or mud) pours off the spinning back wheel
  if (b.burn) {
    const rx = b.x - fx2 * (c.m.len * 0.5 + 0.6), rz = b.z - fz2 * (c.m.len * 0.5 + 0.6), dirty = [SURF.DIRT, SURF.TRACK, SURF.SAND, SURF.ROCK].includes(b.surf);
    if (b.surf === SURF.MUD) { if (Math.random() < 0.8) fx.mud(rx, b.y, rz, -fx2, -fz2, 2, 1.1); c.s.dirt = Math.min(1, (c.s.dirt || 0) + dt * 0.12); }
    else if (Math.random() < 0.3) fx.dust(rx, b.y, rz, 1, dirty ? 0xc8a878 : b.surf === SURF.GRASS ? 0x9ad07a : 0xe6e6e6, 0.5);
  }
  // wheelie: a timer while you're up, cash when you come down after a long one
  if (b.wa > 0.3) { G.hint = "🏍️ WHEELIE! " + b.wheelieT.toFixed(1) + " s"; G.hintT = 0.2; }
  if (b.skim) { G.hint = "🌊 SKIMMING ACROSS THE WATER! Stay over 80 mph!"; G.hintT = 0.2; }
  if (b.sa > 0.2) { G.hint = "🏍️ STOPPIE! " + b.stoppieT.toFixed(1) + " s"; G.hintT = 0.2; }
  if (b.stoppieDone) {
    const t = Math.min(10, b.stoppieDone); b.stoppieDone = 0;
    if (t > 0.8 && !G.race) { const cash = Math.round(t * 25); pay(cash); H.bumpMoney(); H.toast(t > 2 ? "MEGA STOPPIE!" : "STOPPIE!", t.toFixed(1) + " seconds on the front wheel! +" + money(cash), "cash", 2200); SFX.air(); }
  }
  if (b.wheelieDone) {
    const t = Math.min(30, b.wheelieDone); if (!G.race) lbWheelie(b.wheelieDone); b.wheelieDone = 0;
    if (t > 2 && !G.race) { const cash = Math.round(t * 10); pay(cash); H.bumpMoney(); H.toast(t > 6 ? "MEGA WHEELIE!" : "WHEELIE!", t.toFixed(1) + " seconds on the back wheel! +" + money(cash), "cash", 2200); SFX.air(); }
  }
  lookT += dt; if (lookT > 0.5) { lookT = 0; applyLook(c.m, c.s); }
  if (G.kick && G.kick.c === c) { engine(false); return; }
  if (b.flood > 0.5) { engine(false); return; }
  // engine sound: rpm climbs through 5 gears
  const top = Math.max(10, b.t.top), k = clamp(sp / top, 0, 1) * 5, gear = Math.min(4, Math.floor(k));
  const rpm = clamp((k - gear) * 0.75 + 0.25 + Math.abs(inp.thr) * 0.1, 0, 1);
  if (b.burn) { engine(true, 0.86 + Math.random() * 0.1, 1, b.t.engine, b.surf === SURF.ROAD || b.surf === SURF.TOWN ? 9 : 0, b.surf !== SURF.ROAD && b.surf !== SURF.TOWN ? 0.3 : 0); return; } // (revving like crazy)
  engine(true, sp < 0.5 ? 0.1 + Math.abs(inp.thr) * 0.3 : rpm, Math.abs(inp.thr), b.t.engine, b.surf === SURF.ROAD || b.surf === SURF.TOWN ? b.slip : 0, !b.air && b.surf !== SURF.ROAD && b.surf !== SURF.TOWN ? Math.min(0.35, sp / 60) : 0);
}
// mud on the tires (it builds up in mud, flies off on dry ground, washes off in water), tire ruts, roost from a
// spinning wheel, a bow wave when you plow through deep mud, and the hints for stuck + flooded
function mudFx(c, b, sp, fx2, fz2, dt) {
  const md = b.mudD || 0, s = c.s, inMud = b.surf === SURF.MUD && !b.air, sx = fz2, sz = -fx2;
  if (inMud) s.tmud = Math.min(1, (s.tmud || 0) + dt * (0.3 + md * 0.5) * (sp > 0.5 || b.spin > 0.05 ? 1 : 0.15));
  else if (b.surf === SURF.WATER && !isBoat(c)) s.tmud = Math.max(0, (s.tmud || 0) - dt * 0.22);
  else if (sp > 4 && !b.air) s.tmud = Math.max(0, (s.tmud || 0) - dt * 0.006 * sp * (b.surf === SURF.ROAD || b.surf === SURF.TOWN ? 1.6 : 0.6));
  // chunks of mud fly off muddy tires on dry ground
  if (!inMud && !b.air && (s.tmud || 0) > 0.15 && sp > 6 && Math.random() < s.tmud * 0.35) { const w = c.m.wheels[Math.floor(Math.random() * c.m.wheels.length)]; if (w && w.pivot.visible !== false) fx.mud(b.x + fx2 * w.z + sx * w.x, b.y + w.r * 1.6, b.z + fz2 * w.z + sz * w.x, fx2, fz2, 1, 0.5); }
  if (!inMud) { b.rutD = 0; return; }
  // roost: a spinning back wheel sprays mud way up behind you
  if (b.spin > 0.08 && Math.random() < 0.4 + b.spin) { const rw = c.m.rearZ || -1; fx.mud(b.x + fx2 * rw, b.y + md * 0.9, b.z + fz2 * rw, fx2 * 1.4, fz2 * 1.4, 3, 1.1 + b.spin * 1.2); if (Math.random() < 0.05) SFX.squish(); }
  // plowing: deep mud piles up and splashes out to both sides at the front
  if (md > 0.3 && sp > 2.2 && Math.random() < 0.7) for (const sd of [-1, 1]) fx.mud(b.x + fx2 * c.m.len * 0.45 + sx * sd * c.m.wid * 0.5, b.y + md * 0.85, b.z + fz2 * c.m.len * 0.45 + sz * sd * c.m.wid * 0.5, -sx * sd, -sz * sd, 1, 0.6 + Math.min(0.9, sp / 14));
  // ruts: dark tire tracks pressed into the mud
  b.rutD += sp * dt;
  if (b.rutD > 0.42) { b.rutD = 0; for (const w of c.m.wheels) if (w.pivot.visible !== false && (!w.front || w.bike)) fx.rut(b.x + fx2 * w.z + sx * w.x, b.y + md + 0.035, b.z + fz2 * w.z + sz * w.x, b.yaw, Math.max(0.16, (w.w || 0.3) * 0.9)); }
  if (b.stuckT > 1.0) { G.hint = "🟫 STUCK in the mud! Rock it: tap W, then S, then W" + (s.winch ? " (or J to winch out)" : ""); G.hintT = 0.3; }
}
function resetVehicle() {
  const c = mine();
  if (G.race && c && G.race.state === "go") { const p = G.race.resetPos(); teleportMe(p.x, p.z, p.yaw); SFX.flip(); return; }
  if (c && isBoat(c) && c.b.beached) { const f = boatSpot(); teleportMe(f.x, f.z, MARINA.boat.yaw); c.b.y = WATER_Y - 0.3; H.toast("🚤 Back to the marina", "", "", 1800); SFX.flip(); return; }
  if (c && c.b.flipped) { SFX.nope(); H.toast("🙃 No magic flips!", "Get out (F), walk up to it and hold E to push it back on its wheels.", "warn", 3200); }
}
function raceTick(dt) {
  const r = G.race, p = mine() ? mine().b : G.me.w;
  for (const e of r.update(dt, p)) {
    if (e.type === "count") { H.count(e.n); SFX.beep(); }
    else if (e.type === "go") { H.count("GO!"); SFX.go(); }
    else if (e.type === "cp") SFX.check();
    else if (e.type === "lap") { SFX.lap(); H.banner(e.lap === r.laps ? "FINAL LAP!" : "LAP " + e.lap, ""); }
    else if (e.type === "aiLand") fx.dust(e.a.x, e.a.y, e.a.z, 3);
    else if (e.type === "drift") { SFX.check(); H.toast("💨 DRIFT +" + e.got.toLocaleString() + (e.combo > 1 ? " (x" + e.combo + " combo!)" : ""), "", "cash", 1300); }
    else if (e.type === "driftLost") { SFX.nope(); H.toast("Spun out! Drift lost", "", "warn", 1200); }
    else if (e.type === "finish") {
      const prize = r.def.prize[e.place - 1] || 100;
      r.prize = prize; pay(prize); H.bumpMoney();
      const best = S.best[r.def.id];
      if (r.def.drift) { r.newBest = !best || r.score > best; if (r.newBest) S.best[r.def.id] = r.score; }
      else { r.newBest = !best || e.time < best; if (r.newBest) S.best[r.def.id] = Math.round(e.time * 10) / 10; }
      if (r.def.drift) { (e.place <= 3 ? SFX.win : SFX.lap)(); if (e.place === 1) { S.wins[r.def.id] = (S.wins[r.def.id] || 0) + 1; fx.confetti(p.x, p.y + 3, p.z, 120); } H.banner(["🥇 GOLD!", "🥈 SILVER!", "🥉 BRONZE!", "NICE DRIFTING!"][e.place - 1], r.score.toLocaleString() + " points · +" + money(prize)); }
      else if (e.place === 1) { S.wins[r.def.id] = (S.wins[r.def.id] || 0) + 1; SFX.win(); fx.confetti(p.x, p.y + 3, p.z, 120); H.banner("YOU WIN!", "+" + money(prize)); }
      else { (e.place <= 3 ? SFX.lap : SFX.lose)(); H.banner(H.ordinal(e.place) + " PLACE", "+" + money(prize)); }
      save();
    } else if (e.type === "results") UI.raceResults(r);
  }
}

// ---------------------------------------------------------------- camera + drawing
// first person: see the world through your own eyes (V or the 👁️ button)
const fpOn = () => !!G.fp && G.mode !== "side" && G.mode !== "map";
function toggleFP() {
  G.fp = !G.fp; camera.near = G.fp ? 0.06 : 0.3; camera.updateProjectionMatrix(); cam.snap = true; SFX.click();
  H.toast(G.fp ? "👁️ First person" : "🎥 Third person", "Press V (or 👁️) to switch back", "", 1600);
}
const EYE = new THREE.Vector3(), LOOKV = new THREE.Vector3();
function fpCamera(c) {
  const head = c && c.m.rider ? c.m.rider.head : G.me.p.head;
  if (c && c.m.eye) { c.m.body.updateWorldMatrix(true, false); EYE.copy(c.m.eye); c.m.body.localToWorld(EYE); } // (in a cab: from the driver's seat, see cockpit.js)
  else { head.updateWorldMatrix(true, false); head.getWorldPosition(EYE); EYE.y += c ? 0.08 : 0.1; }
  const v = c && vehicleById(c.s.id), open = !!(v && (v.bike || v.quad));
  // (on a dirt bike or quad: 0.5 m back + a little up, looking a bit down, so you see the handlebars + mirrors)
  if (c) { EYE.addScaledVector(LOOKV.set(Math.sin(c.b.yaw), 0, Math.cos(c.b.yaw)), open ? -0.5 : c.m.eye ? 0 : 0.12); }
  const pitch = (cam.pitch - 0.28) * 1.3 + (open ? 0.38 : 0), yaw = cam.yaw;
  camera.position.copy(EYE); camera.lookAt(EYE.x + Math.sin(yaw) * Math.cos(pitch), EYE.y - Math.sin(pitch), EYE.z + Math.cos(yaw) * Math.cos(pitch));
}
function updateCamera(dt) {
  const c = mine(), t = c ? c.b : G.me.w;
  const tw = c ? myTrailer() || (G.tow && G.tow.hitched === c.b ? G.tow : null) : null;
  let dist = (c ? 4.5 + c.m.len * 1.05 + (tw ? (tw.T ? tw.T.len : tw.len) * 0.8 : 0) : 6) * cam.zoom;
  // drag to look around; while driving it swings back behind you after a moment
  const sens = IN.controls.sens || 1, inv = IN.controls.invert ? -1 : 1; // (📱 Settings → 🎮 Controls: camera speed + flip up/down)
  cam.yaw -= IN.look.dx * 0.006 * sens; cam.pitch = clamp(cam.pitch + IN.look.dy * 0.004 * sens * inv, -0.05, 1.25);
  IN.look.dx = IN.look.dy = 0;
  const ak = IN.arrowLook(); // arrow keys turn the camera too (not left / right in a plane: they steer it)
  if (c && c.m.plane) ak.x = 0;
  if (ak.x || ak.y) { cam.yaw -= ak.x * dt * 2.4 * sens; cam.pitch = clamp(cam.pitch - ak.y * dt * 1.2 * sens * inv, -0.05, 1.25); IN.look.lastT = performance.now(); }
  if (IN.look.zoom) { cam.zoom = clamp(cam.zoom * (IN.look.zoom > 0 ? 1.12 : 0.89), 0.55, 2); IN.look.zoom = 0; }
  const dragging = performance.now() - IN.look.lastT < 1300;
  if (c && !dragging && G.mode !== "side") {
    const sp = speedOf(c.b), goal = c.b.yaw;
    if (sp > 1.5) cam.yaw += wrap(goal - cam.yaw) * Math.min(1, dt * (1.2 + sp * 0.08));
    cam.pitch += ((tw ? 0.4 : 0.28) - cam.pitch) * Math.min(1, dt * 0.8);
  }
  if (!c && G.ride && mp && mp.on) { const fr = mp.players.get(G.ride); if (fr && fr.car) { dist = (4.5 + fr.car.len * (fr.car.plane ? 0.95 : 1.05)) * cam.zoom; if (!dragging) cam.yaw += wrap((fr.r || 0) - cam.yaw) * Math.min(1, dt * 2); } }
  if (inside()) dist = 3.6 * Math.min(1.2, cam.zoom);
  if (c && c.m.plane) { dist *= c.m.len > 20 ? 0.85 : 1.15; if (!dragging && G.mode !== "side") { cam.yaw += wrap(c.b.yaw - cam.yaw) * Math.min(1, dt * 2.2); cam.pitch += ((c.b.air ? 0.22 : 0.3) - cam.pitch) * Math.min(1, dt * 1.5); } }
  let tx = t.x, ty = t.y + (c ? 1.2 + (c.m.liftY || 0) + (c.m.plane ? c.m.len * 0.08 : 0) : 1.4), tz = t.z;
  let px = tx - Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist, pz = tz - Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist, py = ty + Math.sin(cam.pitch) * dist + (inside() ? 0.5 : 1.2);
  if (inside() && G.mode !== "side") { [px, py, pz] = interiors.clampCam(px, py, pz); }
  else if (!inside()) { const md = mudDepthAt(px, pz); if (md > 0) py = Math.max(py, groundAt(px, pz) + md + 0.5); } // (never under the mud)
  // shop screens get their own camera
  if (G.mode === "side" && G.panel === "dealer") {
    const P = G.previewAt || { x: -36, y: 1.45, z: 18 }, ins = !!P.inside && inside();
    tx = P.x; ty = P.y + 1.15; tz = P.z; px = P.x + Math.sin(G.time * 0.25) * (ins ? 1.2 : 2) + (ins ? 4.8 : 8.5); py = ins ? 3.2 : 5.2; pz = P.z + (ins ? 6.2 : -9.5);
  }
  if (G.mode === "side" && G.panel === "customs" && c) { tx = c.b.x; ty = c.b.y + 0.9; tz = c.b.z; px = tx + 4.2; pz = tz + Math.min(9.5, 3 + c.m.len); py = c.b.y + 2.8; } // (inside the bay, near the door)
  if (G.mode === "side" && G.panel === "house" && G.houseView) {
    // look at the front of the house from a little to the side
    const h = G.houseView, fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), sx = Math.cos(h.yaw), sz = -Math.sin(h.yaw);
    const d = { mansion: 40, farm: 42, family: 26, cabin: 24, camper: 18, small: 20 }[h.build] || 30, k = h.id === "lot" ? 0 : 1;
    const hx = k ? h.x : h.garage.x, hz = k ? h.z : h.garage.z;
    tx = hx; ty = groundAt(hx, hz) + 3.5; tz = hz; px = hx + fx * d + sx * d * 0.55; pz = hz + fz * d + sz * d * 0.55; py = ty + d * 0.32;
  }
  // with a shop screen open on the left, center the view in the part you can see
  if (G.mode === "side" && innerWidth > 700) camera.setViewOffset(innerWidth, innerHeight, -Math.min(460, innerWidth) / 2, 0, innerWidth, innerHeight);
  else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  const gy = inside() ? 0.6 : groundAt(px, pz) + 1.0; if (py < gy) py = gy;
  // don't let a hill get between the camera and you
  if (G.mode !== "side" && !inside()) { let lift = 0; for (let k = 0.25; k < 1.01; k += 0.15) { const x = tx + (px - tx) * k, z = tz + (pz - tz) * k, y = ty + (py - ty) * k; lift = Math.max(lift, (groundAt(x, z) + 0.9 - y) / k); } py += lift; }
  const k = cam.snap ? 1 : Math.min(1, dt * 10);
  cam.x += (px - cam.x) * k; cam.y += (py - cam.y) * k; cam.z += (pz - cam.z) * k;
  cam.tx += (tx - cam.tx) * k; cam.ty += (ty - cam.ty) * k; cam.tz += (tz - cam.tz) * k; cam.snap = false;
  const sh = G.shake; G.shake = Math.max(0, G.shake - dt * 2.5);
  if (fpOn()) fpCamera(c);
  else { camera.position.set(cam.x + (Math.random() - 0.5) * sh * 0.5, cam.y + (Math.random() - 0.5) * sh * 0.5, cam.z); camera.lookAt(cam.tx, cam.ty, cam.tz); }
  sky.sky.position.copy(camera.position);
  sky.follow(t.x, t.y, t.z);
}
const sunV = new THREE.Vector3();
function draw(dt) {
  const c = mine();
  // models
  for (const v of G.CARS.values()) if (!v.on) { placeModel(v.b); animateCar(v.m, { prop: v === c ? v.propK || 0 : v.b.air ? 1 : 0, speed: v === c ? speedOf(v.b) : 0, burn: v === c && v.b.burn, reverse: v.b.vf < 0, steer: v.b.steer, gear: v.b.gearK ?? 1, wheelDrop: v.b.wheelDrop, boost: v.b.boost, siren: v.police && G.siren && v === c, t: G.time }, dt); }
  if (!c) {
    const w = G.me.w, p = G.me.p;
    p.root.position.set(w.x, w.y + (!G.ride && Math.abs(w.x) < 116 && Math.abs(w.z) < 106 ? 0.12 : 0), w.z); p.root.rotation.y = w.yaw;
    if (G.ride) { p.root.scale.setScalar(0.85); p.pose("sit", G.time); }
    else if (crime.ko || G.dead) p.pose("ko", G.time);
    else if (G.push) { p.pose("aim", G.time); const v = G.push.v; w.yaw = Math.atan2(v.b.x - w.x, v.b.z - w.z); v.b.roll = 1.55 - G.push.k * 0.7 + Math.sin(G.time * 14) * 0.05; }
    else if (G.chute) p.pose("cheer", G.time);
    else if (fishing.busy) { /* (fishing.draw does the pose) */ }
    else if (G.aimT > 0) p.pose("aim", G.time);
    else p.pose(w.air ? "jump" : w.moving > 7 ? "run" : w.moving > 0.5 ? "walk" : "stand", w.t, Math.min(1, w.moving / 4));
    if (brawl && !G.ride && !crime.ko && !G.dead && !G.push && !G.chute && !fishing.busy && !w.air) brawl.posePlayer(p, w, G.time);
    if (rumble && !G.ride && !crime.ko && !G.dead) rumble.posePlayer(p, w, G.time);
  }
  if (brawl) brawl.draw(G.time); if (rumble) rumble.draw(G.time);
  if (G.placing) { const sp = placeSpot(), gh = G.placing.ghost; gh.position.set(sp.x, groundAt(sp.x, sp.z), sp.z); gh.rotation.y = sp.yaw; }
  if (c && G.kick && G.kick.c === c) {
    const p = G.me.p, K = G.kick, seat = c.m.seat.clone(); c.m.body.updateMatrixWorld(true); c.m.body.localToWorld(seat);
    p.root.visible = !fpOn(); p.root.position.copy(seat); p.root.rotation.set(0, c.b.yaw, 0); p.root.scale.setScalar(0.85);
    p.pose("kick", G.time, Math.min(K.n - 0.001, K.t / KICK) % 1);
  } else if (c && G.me.p.root.visible && !G.kick) { G.me.p.root.visible = false; G.me.p.root.scale.setScalar(1); }
  { const fp = fpOn(); if (!c) { G.me.p.root.visible = !fp; G.me.p.root.scale.setScalar(G.ride ? 0.85 : 1); } else if (c.m.rider) c.m.rider.root.visible = !fp && !(G.kick && G.kick.c === c); for (const v of G.CARS.values()) { if (v.m.cockpit) v.m.cockpit.visible = fp && v === c; if (v.m.scoop) v.m.scoop.visible = v.m.engineLv >= 2 && !(fp && v === c); } } // (first person: the inside of your cab shows, and the hood scoop / blower don't float in front of you) // (first person: you don't see your own head)
  for (const v of G.CARS.values()) if (!v.on && v.stage >= 2) burnFx(v.m, v.stage, dt, v.wreck ? v.wreck.t : 0);
  updateBooms(dt); animateAirport(G.airport, G.time);
  crime.draw(dt, G.time); traffic.draw(dt, G.time); fishing.draw(dt, G.time); mp.draw(dt, G.time); camp.draw(G.time); if (inside()) { interiors.draw(G.time, G.me.w); heist.draw(G.time); } npcs.draw(G.time);
  if (G.robMarks) { const show = S.role === "robber" && !G.race; for (const m of G.robMarks) { m.g.visible = show; if (show) { m.icon.position.y = 2.6 + Math.sin(G.time * 2 + m.x) * 0.2; m.ring.material.opacity = crime.t < m.spot.readyAt ? 0.15 : 0.6 + Math.sin(G.time * 4) * 0.25; } } }
  if (passenger) passenger.pose("wave", G.time);
  if (G.tow && G.tow.towCar.smoke) { G.tow.towCar.smoke.children.forEach((s, i) => { s.position.y = 1 + ((G.time * 0.8 + i * 0.4) % 1.6); s.scale.setScalar(0.6 + ((G.time * 0.8 + i * 0.4) % 1.6) * 0.6); }); }
  if (G.preview) { G.preview.root.rotation.y = G.time * 0.5; if (G.preview.wheels) animateCar(G.preview, { speed: 0, steer: 0 }, dt); }
  for (const bc of [jobBeacon, gpsBeacon, ...Object.values(G.hot || {})]) if (bc.visible) { bc.userData.ring.rotation.z = G.time; bc.children[0].material.opacity = 0.22 + Math.sin(G.time * 4) * 0.08; }
  if (G.race) { G.race.hoop.rotation.z = 0; G.race.hoopRing.material.opacity = 0.6 + Math.sin(G.time * 6) * 0.3; }
  animateWorld(world, G.time, dt, camera.position, !!G.race);
  // day + night (the sky, the light, the clouds), then headlights, grass, tricks, the winch cable
  extras.dark = sky.update(S.tod ?? 0.33); { const e = 1 - extras.dark * 0.85; world.clouds.material.emissive.setRGB(0.6 * e, 0.66 * e, 0.72 * e); world.clouds.material.color.setScalar(0.25 + 0.75 * e); }
  extras.draw(dt, c, camera.position, G.time, !inside() && G.mode !== "thumb");
  updateCamera(dt);
  if (G.camOverride) { const o = G.camOverride; camera.far = Math.max(camera.far, 3000); camera.updateProjectionMatrix(); camera.position.set(o[0], o[1], o[2]); camera.lookAt(o[3], o[4], o[5]); } // (test hook: MV.G.camOverride = [x, y, z, lookX, lookY, lookZ])
  if (ultra) ultra.render(scene, camera, sky.sunAt(sunV), extras.dark); else renderer.render(scene, camera);
  hudTick(dt);
}
function hudTick(dt) {
  if (THUMB) return;
  document.body.classList.toggle("inmenu", G.mode === "side" || G.mode === "modal" || G.mode === "map");
  document.body.classList.toggle("copCar", !!(mine() && mine().police));
  const c = mine(), b = c ? c.b : null, me = mapPos();
  const j = jobs.active;
  let target = null;
  const CH = crime.hud();
  if (G.race && !G.race.finished) { const n = G.race.nextCp(); target = { x: n.x, z: n.z, kind: "race" }; }
  else if (CH.jail) target = null;
  else if (CH.target) target = { ...CH.target, kind: "crime" };
  else if (j) target = { ...jobs.target(), kind: "" };
  else if (G.waypoint) target = { ...G.waypoint, kind: "gps" };
  const vehicles = [...G.CARS.values()].filter((v) => !v.on && v !== c).map((v) => ({ x: v.b.x, z: v.b.z }));
  const role = S.role === "cop" ? "👮 " + rankOf().name : S.role === "robber" ? "🦹 Robber" : "";
  const g = { friends: mp.dots(), pins: G.pins, crime: CH, reel: fishing.hud(), role, item: !c && S.equip !== "none" ? ITEM_NAME[S.equip] : "", cops: [...crime.cops, ...crime.patrols].map((k) => ({ x: k.b.x, z: k.b.z })), vehLabel: (role ? role + " · " : "") + (c ? vehicleById(c.s.id).name : "On foot"), speed: b ? speedOf(b) : 0, topSpeed: b ? b.t.top : 30, driving: !!c, reverse: b && b.vf < -0.5, job: j, race: G.race, target, px: me.x, pz: me.z, camYaw: cam.yaw, pyaw: me.yaw, vehicles, trailerDots: [...G.TRS.values()].map((t) => ({ x: t.x, z: t.z })) };
  limT += dt; if (limT > 0.3) { limT = 0; G.limit = c && !inside() ? speedLimitAt(b.x, b.z) : 0; }
  g.limit = G.limit;
  H.updateHud(g);
  miniT += dt; if (miniT > 0.08) { miniT = 0; H.drawMini(g); }
  if (G.mode === "map") H.drawBigMap(g);
  G.hudState = g;
  // hints for what you can press
  const list = [];
  if (G.mode === "play" || G.mode === "race") {
    const A = G.actions || {};
    if (G.hintT > 0 && G.hint) list.push({ key: "", text: G.hint, warn: true });
    if (c && isPlane(c) && G.planeHint) list.push({ key: "", text: G.planeHint });
    if (c && !G.race && !G.dead && !c.wreck && (c.s.dmg || 0) >= 5) { const d = Math.round(c.s.dmg), n = Math.round(d / 10); list.push({ key: "", text: (d >= DMG.fire ? "🔥 ON FIRE! GET OUT (F)! " : d >= DMG.smoke ? "💨 Damage " : "🔧 Damage ") + "█".repeat(n) + "░".repeat(10 - n) + " " + d + "%", warn: d >= DMG.smoke, hot: d >= DMG.fire }); }
    if (!G.race) {
      if (A.E) list.push({ key: "E", text: A.E.text, warn: A.E.warn, bar: A.E.hold && G.hold && G.hold.id === A.E.id ? G.hold.t / A.E.hold : A.E.hold ? 0 : undefined });
      if (A.F) list.push({ key: "F", text: A.F.text }); if (A.T) list.push({ key: "T", text: A.T.text, warn: A.T.warn });
      if (A.Q) list.push({ key: "Q", text: A.Q.text, warn: A.Q.warn, hot: fishing.state === "bite" });
      if (c && c.police) list.push({ key: "G", text: G.siren ? "Siren off" : "Siren on" });
      if (c) { const v = vehicleById(c.s.id); if (v.mower) list.push({ key: "B", text: c.blades ? "Blades off" : "Blades on (mow!)" }); if (c.s.winch && !v.bike && !v.mower) list.push({ key: "J", text: extras.winch ? "Let go of the winch" : "Winch", warn: c.b.spinOut > 0 || (c.b.surf === SURF.MUD && speedOf(c.b) < 1.5) }); }
    }
    { const th = extras.hint(c); if (th) list.push({ key: "", text: th, hot: true }); }
    if (G.race && G.race.state === "go" && c && (c.b.flipped || (G.race && Math.hypot(me.x - target?.x, me.z - target?.z) > 90))) list.push({ key: "R", text: "Back to the track" });
  }
  H.hints(list);
  { const el = $("clockTxt"); if (el) { const tt = extras.timeText(); if (el.textContent !== tt) el.textContent = (extras.dark > 0.5 ? "🌙 " : "☀️ ") + tt; } }
  if (G.hold && G.actions && G.actions.E && G.actions.E.hold) H.holdBar(G.hold.t / G.actions.E.hold); else H.holdBar(0);
}
function syncSave() {
  for (const c of G.CARS.values()) { if (!c.on) { c.s.x = Math.round(c.b.x * 10) / 10; c.s.z = Math.round(c.b.z * 10) / 10; c.s.yaw = Math.round(c.b.yaw * 100) / 100; } c.s.on = c.on ? c.on.s.uid : null; }
  for (const t of G.TRS.values()) { t.s.x = t.x; t.s.z = t.z; t.s.yaw = t.yaw; let hu = null; for (const c of G.CARS.values()) if (t.hitched === c.b) hu = c.s.uid; t.s.hitched = hu; }
  const me = mapPos(); S.px = me.x; S.pz = me.z; S.driving = mine() ? mine().s.uid : null;
  if (G.race) { S.px = G.raceFrom.x; S.pz = G.raceFrom.z; }
  save();
}
addEventListener("beforeunload", () => { try { syncSave(); } catch {} });
document.addEventListener("visibilitychange", () => { if (document.hidden) try { syncSave(); } catch {} });

// first goals to help new players
function firstGoals() {
  if (S.stats.jobs === 1) setTimeout(() => H.toast("Nice work!", "Keep doing jobs. Save up $1,200 for an ATV at Valley Motors!", "good", 5000), 4800);
}

// ---------------------------------------------------------------- start up
async function boot() {
  try { await Promise.race([document.fonts.load('40px "Russo One"'), new Promise((r) => setTimeout(r, 2500))]); } catch {}
  sky = makeSky(scene);
  world = buildWorld(scene);
  fx = new FX(scene);
  initWreck(scene, fx); G.airport = buildAirport(scene); // (💥 wreck.js + ✈️ the airfield: flight.js)
  // 🏙️ Crash City + flying trees (city.js, crash.js)
  crash = new Crash(scene);
  city = new City(scene, { fx, crash, toast: (...a) => H.toast(...a), shake: (k) => { G.shake = Math.max(G.shake || 0, k); }, me: () => (G.me ? mapPos() : { x: 0, y: 0, z: 0 }), dark: () => extras.dark || 0 });
  brawl = new Brawl({ scene, fx, toast: (...a) => H.toast(...a), shake: (k) => { G.shake = Math.max(G.shake || 0, k); }, cheer: (x, z, k, s) => city && city.cheer(x, z, k, s), me: () => (G.me && !mine() ? G.me : null), busy: () => !!mine() || !!crime.ko || !!G.dead || inside() || !!G.ride || !!G.race || G.mode !== "play" || !!(rumble && rumble.busy()), civs: () => (npcs ? npcs.civs : []), alarm: (x, z, r) => npcs && npcs.alarm(x, z, r),
    str: strMult, psycho: (n) => rumble && rumble.addPsycho(n), bags: () => (rumble ? rumble.bags() : []), bagHit: (b, d, nx, nz) => rumble && rumble.bagHit(b, d, nx, nz) });
  // tricks, winch, lights, mowing, heavy equipment, the clock + the radio (extras.js)
  extras = new Extras(scene, { toast: H.toast, pay, bumpMoney: () => H.bumpMoney(), money, fx, S, save, low: !quality || IN.touch, inRace: () => !!G.race, lobbyTime: () => (mp && mp.on ? mp.lobbyTime() : null),
    radioText: (t) => { const el = $("radioTxt"); if (el) { el.textContent = t; el.classList.toggle("hidden", !t); } } });
  extras.dark = sky.update(S.tod ?? 0.33);
  setGfx(quality);
  fixNormals(scene);
  jobBeacon = beacon(0xffd23a); gpsBeacon = beacon(0xc86aff);
  H.setMapBase(mapCanvas(1024));
  await loadBikeModel();
  fetch(RELAY + "/mv/winners").then((r) => r.json()).then((r) => { if (r && Array.isArray(r.winners)) G.winners = r.winners.filter((w) => vehicleById(w.base).id === w.base); }).catch(() => {});
  makeMe();
  for (const s of S.trailers) spawnTrailer(s);
  for (const s of S.cars) {
    const c = spawnCar(s);
    if (s.on && G.TRS.has(s.on)) { const tr = G.TRS.get(s.on); const sl = freeSlots(tr, sizeOf(c)); if (sl) { c.on = tr; loadOnto(tr, { uid: s.uid }, c.m, sl); } else s.on = null; }
  }
  for (const c of G.CARS.values()) if (c.s.dmg) { c.s.dmg = 0; dress(c.m, 0); applyLook(c.m, c.s); } // (rides don't take damage any more: old saved dents are gone)
  for (const c of G.CARS.values()) if (c.s.bed && G.CARS.has(c.s.bed) && !c.on && BEDS[G.CARS.get(c.s.bed).s.id]) putInBed(c, G.CARS.get(c.s.bed)); else c.s.bed = null;
  for (const t of G.TRS.values()) if (t.s.hitched && G.CARS.has(t.s.hitched) && !G.CARS.get(t.s.hitched).on) t.hitched = G.CARS.get(t.s.hitched).b;
  jobs = new Jobs(jobApi);
  crime = new Crime({
    scene, fx, makeBeacon: (col) => beacon(col), setBeacon, toast: H.toast, banner: H.banner, bumpMoney: H.bumpMoney,
    me() { const c = mine(), b = mapPos(), w = G.me.w; return { x: b.x, y: b.y, z: b.z, vx: b.vx, vz: b.vz, yaw: b.yaw, inCar: !!c, car: c, body: c ? c.b : null, walker: inside() ? { x: b.x, z: b.z, vx: 0, vz: 0, isWalker: true } : w, speed: inside() ? 0 : Math.hypot(b.vx || 0, b.vz || 0), len: c ? c.m.len : 1, indoors: inside() }; },
    goJail() { goInside(buildingById("police"), JAIL_SPOT); G.lockWalk = true; cam.yaw = 0; cam.pitch = 0.25; cam.snap = true; },
    leaveJail(p) { G.lockWalk = false; if (inside()) interiors.leaveRoom(); teleportMe(p.x, p.z, p.yaw); },
    exitCar: () => { if (mine()) exitCar(); }, teleport: (x, z, yaw) => teleportMe(x, z, yaw), lockWalk: (v) => { G.lockWalk = v; }, roleChanged, policeCar, mySiren: () => G.siren && !!mine() && mine().police, shake: (k) => { G.shake = Math.max(G.shake, k); },
    indoors: () => inside(), roomId: () => (inside() ? interiors.cur.bd.id : null), openVault: () => heist.openVault(),
    civilians: () => npcs.targets(), knockCiv: (c, role) => npcs.knock(c, role), alarm: (x, z, r) => npcs.alarm(x, z, r), dropMine: (x, z) => npcs.dropMine(x, z), confiscate: () => npcs.confiscate(),
    racing: () => !!G.race, copsOff: () => !!(mp && mp.copsOff), onRoad: () => !!mine() && (mine().b.surf === SURF.ROAD || mine().b.surf === SURF.TOWN),
    hurtMyCar: (pts) => { const c = mine(); if (c) hurtCar(c, pts); }, die: (why, byCops = true) => die(why, byCops), dead: () => !!G.dead,
    friends: () => (mp && mp.on ? mp.list() : []), zap: (id, k) => mp.zap(id, k), shared: (x, y, z, tx, ty, tz, w) => mp.shot([x, y, z], [tx, ty, tz], w),
  });
  fishing = new Fishing({ scene, fx, toast: H.toast, banner: H.banner, me: () => G.me.w, person: () => G.me.p, onBoat: () => boatDeckAt(G.me.w.x, G.me.w.z) > -1e9, rodModel: () => (S.equip === "rod" ? G.me.p.item && G.me.p.item.userData.bend ? G.me.p.item : itemModels["r" + S.rod] : null) });
  interiors = new Interiors({ scene, onEnter: (c) => heist.enter(c), onLeave: () => heist.leave() });
  drops = new Drops({ scene, me: () => { const b = mapPos(); return { x: b.x, z: b.z, yaw: b.yaw || 0 }; }, indoors: () => inside(),
    dropped: () => { SFX.door(); H.toast("📦 Special delivery!", "Your SkyDrop box just dropped. Walk up to it and press E to open it.", "good", 3500); },
    landed: (x, y, z) => { fx.dust(x, y, z, 10); SFX.land(2); } });
  npcs = new NPCs({ scene, me: () => crime.api.me(), toast: H.toast, bumpMoney: H.bumpMoney, crime, quality: () => quality, psycho: (n) => rumble && rumble.addPsycho(n) });
  // knocked-out people you can carry, the trunk, the 🤪 psycho meter + 💪 gyms (rumble.js)
  rumble = new Rumble({ scene, fx, toast: (...a) => H.toast(...a), shake: (k) => { G.shake = Math.max(G.shake || 0, k); }, npcs: () => npcs, brawl: () => brawl,
    me: () => (G.me && !mine() && !inside() && !crime.ko && !G.dead && !G.ride ? G.me : null), car: () => mine(), cars: () => G.CARS.values(),
    trunkOk: (v) => !v.wreck && !isPlane(v) && !isBoat(v) && !vehicleById(v.s.id).open && !vehicleById(v.s.id).heavy });
  heist = new Heist({ scene, crime, interiors, me: () => G.me.w, toast: H.toast, banner: H.banner, bumpMoney: H.bumpMoney,
    aim() { G.aimT = 0.3; const w = G.me.w; if (w.moving < 0.5) w.yaw = heist.aimYaw(); } });
  camp = new Camp(scene);
  // everyday traffic on the paved roads (traffic.js)
  traffic = new Traffic({ scene, crime, me: () => crime.api.me(), friends: () => (mp && mp.on ? mp.list() : []), many: () => (quality ? 7 : 4), shake: (k) => { G.shake = Math.max(G.shake, k); } });
  G.pins = [];
  mp = new MP({
    scene, toast: H.toast, look: () => lookFor(S.role, S.gear.mask),
    room: () => (inside() ? (interiors.cur.bd.id === "rv" ? "rv_" + mp.id : interiors.cur.bd.id) : ""),
    riding: () => G.ride || 0, mapPos: () => mapPos(),
    myRide() { const c = mine(); return c ? { x: c.m.root.position.x, y: c.m.root.position.y, z: c.m.root.position.z, yaw: c.b.yaw, C: c.m } : null; },
    me() {
      const c = mine(), p = inside() ? G.me.w : mapPos(), b = c && c.b;
      // tilt = how the ride is tipped (nose up/down incl. wheelies + flips, lean, wheelie, trick spin) so friends see it
      const tilt = b && !inside() ? [-(b.pitch || 0) - (b.wa || 0) + (b.sa || 0) - (b.tPitch || 0), (b.roll || 0) + (b.tRoll || 0), (b.wa || 0) - (b.sa || 0), b.tYaw || 0].map((v) => Math.round(v * 100) / 100) : null;
      return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, moving: c ? speedOf(c.b) > 1 : G.me.w.moving > 0.5, speed: c ? speedOf(c.b) : 0, tilt, car: c ? { id: c.s.id, paint: c.s.paint, code: modCode(c.s), st: stageOf(c.s.dmg || 0, c.wreck) } : null };
    },
    // what you have out near you, so friends see it too: parked rides, trailers, your camp (closest first)
    // (things riding along with the ride you're driving, like a bike in your truck bed or your hitched trailer and the
    //  rides on it, are sent relative to your ride: x/z/yaw/y in its own space, towing = 1, so friends see them move with you)
    parked() {
      const me = mapPos(), my = mine(), out = [], d = (x, z) => Math.hypot(x - me.x, z - me.z);
      if (inside()) return [];
      const wp = new THREE.Vector3(), wd = new THREE.Vector3();
      const world = (root) => { root.updateWorldMatrix(true, false); root.getWorldPosition(wp); root.getWorldDirection(wd); return { x: wp.x, y: wp.y, z: wp.z, yaw: Math.atan2(wd.x, wd.z) }; };
      const rel = (p) => { const r = my.m.root.position, yw = my.b.yaw, dx = p.x - my.b.x, dz = p.z - my.b.z, cs = Math.cos(yw), sn = Math.sin(yw); return { x: dx * cs - dz * sn, z: dx * sn + dz * cs, y: p.y - r.y, yaw: p.yaw - yw }; };
      const withMe = (c) => !!(my && c.on && (c.on.bed ? c.on.truck === my : c.on.hitched === my.b));
      for (const c of G.CARS.values()) {
        if (c === my) continue;
        if (c.on) { // (in a truck bed or on a trailer)
          const p = world(c.m.root);
          if (withMe(c)) { const l = rel(p); out.push([-1, "c", c.s.id, c.s.paint, l.x, l.z, l.yaw, 1, l.y]); }
          else if (d(p.x, p.z) < 250) out.push([d(p.x, p.z), "c", c.s.id, c.s.paint, p.x, p.z, p.yaw, 0, p.y]);
          continue;
        }
        if (c.hidden || (airfield && airfield.atHome(c))) continue; // (everyone has their own planes on the airfield)
        if (d(c.b.x, c.b.z) < 250) out.push([d(c.b.x, c.b.z), "c", c.s.id, c.wreck ? 0x141414 : c.s.paint, c.b.x, c.b.z, c.b.yaw, 0, ...(c.b.air || c.b.y > groundAt(c.b.x, c.b.z) + 1 ? [c.b.y] : [])]);
      }
      for (const t of G.TRS.values()) {
        if (my && t.hitched === my.b) { const l = rel(world(t.model.root)); out.push([-2, "t", t.T.id, t.s.color ?? 0x4a4e58, l.x, l.z, l.yaw, 1, l.y]); }
        else if (!t.hitched && d(t.x, t.z) < 250) out.push([d(t.x, t.z), "t", t.T.id, t.s.color ?? 0x4a4e58, t.x, t.z, t.yaw, 0]);
      }
      for (const it of S.camp.set) if (d(it.x, it.z) < 250) out.push([d(it.x, it.z), "p", it.id, it.c ?? 0xff6a3a, it.x, it.z, it.yaw || 0, 0]);
      return out.sort((a, b) => a[0] - b[0]).map((q) => q.slice(1));
    },
    pin(who, x, z) { G.pins.push({ x, z, name: who }); if (G.pins.length > 5) G.pins.shift(); GAME.setWaypoint({ x, z, name: who + "’s pin 📍" }); },
    changed() { UI.mpChanged && UI.mpChanged(); $("bPhone").classList.toggle("dot", mp.unread > 0); },
    zapped: (p, k) => crime.zappedBy(p, k), shot: (p, x, w) => crime.friendShot(p, x, w),
    boom: (x, y, z, big, id) => friendBoom(x, y, z, big, id), // (a friend's ride blew up)
    // a friend rammed you: your ride gets shoved (on foot you just stumble)
    bumped(p, vx, vz) {
      const c = mine(); const sp = Math.hypot(vx, vz);
      if (c) { c.b.vx += vx; c.b.vz += vz; c.b.yawRate += (Math.random() - 0.5) * sp * 0.15; } else { G.me.w.vx = (G.me.w.vx || 0) + vx * 0.6; G.me.w.vz = (G.me.w.vz || 0) + vz * 0.6; }
      if (sp > 3) { SFX.crash(sp / 3); G.shake = Math.min(1, sp / 20); const q = mapPos(); fx.sparks(q.x, q.y + 0.8, q.z, 10); }
    },
  });
  // little red rings where robbers can rob things outside (only robbers see them)
  G.robMarks = ROB_SPOTS.filter((sp) => !sp.room).map((sp) => { const m = makeMarker(scene, sp.x, sp.z, 1.4, "#ff4a4a", sp.icon); m.icon.scale.set(1.6, 1.6, 1); m.icon.position.y = 2.6; m.spot = sp; m.g.visible = false; return m; });
  // ✈️ the planes on the airfield apron (not yours: they go back to their spots, flight.js)
  airfield = new Airfield({ spawn: (s) => spawnCar(s), mine: () => mine(), me: () => mapPos(), taken: (id, paint) => !!(mp && mp.on && mp.hasRide(id, paint)),
    reset: (c) => { c.wreck = null; c.s.dmg = 0; rebuildModel(c); } });
  jets = new Jets({ scene, camera, spawn: (s) => spawnCar(s), mine: () => mine(), me: () => mapPos(), toast: (...a) => H.toast(...a), shake: (k) => { G.shake = Math.max(G.shake || 0, k); }, fx, city, crime, bumpMoney: () => H.bumpMoney(),
    reset: (c) => { c.wreck = null; c.s.dmg = 0; rebuildModel(c); }, remove: (c) => { scene.remove(c.m.root); G.CARS.delete(c.s.uid); },
    shotDown: (c) => { blowUp(c); die("🚀 The Air Patrol shot you down!", true); }, modal: (on) => { G.mode = on ? "modal" : "play"; } });
  if (S.role === "cop") { const c = spawnPoliceCar(); if (S.driving === POLICE_UID) { Object.assign(c.b, { x: S.px, z: S.pz }); settle(c.b); } }
  hotBeacons(S.role);
  applyItem();
  houseSigns();
  setMuted(!!S.muted); $("bMute").textContent = S.muted ? "🔇" : "🔊";
  initMenus(GAME);
  IN.initInput(canvas, {
    block: () => G.mode === "side" || G.mode === "modal" || G.mode === "map" || G.mode === "thumb",
    onTap: () => audio(),
    onKey: (k) => {
      audio();
      if (k === "Escape") { if (G.mode === "map") UI.closeMap(); else if (G.mode === "side" || G.mode === "modal") UI.close(); }
      if ((k === "KeyM") && (G.mode === "play" || G.mode === "race" || G.mode === "map")) UI.map();
      if ((k === "KeyP" || k === "Tab") && (G.mode === "play" || G.mode === "race")) UI.phone();
    },
  });
  $("bPhone").addEventListener("click", () => { audio(); UI.phone(); });
  $("bMap").addEventListener("click", () => { audio(); UI.map(); });
  $("bMute").addEventListener("click", () => { audio(); GAME.muted(!S.muted); });
  $("bView").addEventListener("click", () => { toggleFP(); $("canvas").focus(); });
  $("bRadio").addEventListener("click", () => { audio(); IN.forceTap("KeyN"); $("canvas").focus(); });
  $("jailBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); audio(); crime.jailTry(); });
  if (S.driving && G.CARS.has(S.driving) && !G.CARS.get(S.driving).on) { const c = G.CARS.get(S.driving); G.me.car = c; G.me.p.root.visible = false; cam.yaw = c.b.yaw; }
  for (const c of G.CARS.values()) if (c.m.rider) c.m.rider.root.visible = c === mine();
  $("loading").classList.add("hidden");
  if (THUMB) { thumbnail(); return; }
  $("hud").classList.remove("hidden");
  S.stats.played++; save();
  if (!S.intro && !TEST) UI.intro(); else if (!TEST) UI.news(true); // (🆕 What's New: once per update, menus.js NEWS_V)
  // ?join=12345678: a friend's lobby, from the Join button on the GunnerVerse home page
  const joinCode = (Q.get("join") || "").replace(/\D/g, "");
  if (/^\d{8}$/.test(joinCode)) setTimeout(() => mp.join(joinCode), 600);
  requestAnimationFrame((t) => { last = t; frame(t); });
}

// ---------------------------------------------------------------- thumbnail mode (?thumb): a posed action shot + the title
function thumbnail() {
  G.mode = "thumb"; document.body.classList.add("thumb"); $("thumbTitle").classList.remove("hidden");
  for (const c of G.CARS.values()) c.m.root.visible = false;
  for (const t of G.TRS.values()) t.model.root.visible = false;
  G.me.p.root.visible = false;
  for (const k in world.markers) world.markers[k].g.visible = false;
  import("./thumb.js").then((m) => m.pose({ scene, camera, renderer, sky, fx, world })).catch((e) => console.error(e));
}

// ---------------------------------------------------------------- test hook
const MV = {
  get state() { const c = mine(), me = c ? c.b : G.me.w; return { role: S.role, wanted: S.wanted, loot: S.loot, cops: crime.cops.length, jail: crime.jail ? +crime.jail.t.toFixed(1) : 0, ko: !!crime.ko, fishing: fishing.state, fish: S.fish.length, equip: S.equip, mode: G.mode, money: S.money, driving: c ? c.s.id : null, x: me.x, y: me.y, z: me.z, speed: c ? speedOf(c.b) : 0, surf: c ? c.b.surf : null, cars: S.cars.map((s) => s.id), trailers: S.trailers.map((t) => t.type), houses: S.houses.slice(), job: jobs.active ? { type: jobs.active.type, stage: jobs.active.stage } : null, race: G.race ? { state: G.race.state, lap: G.race.lap, place: G.race.place, next: G.race.next, time: G.race.time, finished: G.race.finished } : null, flipped: c ? c.b.flipped : false, air: c ? c.b.air : false }; },
  S, G, GAME, UI, jobs: () => jobs, H,
  give(n) { pay(n); save(); return S.money; },
  teleport(x, z, yaw = 0) { teleportMe(x, z, yaw); },
  input: null,
  // drive with a fixed input for n steps (headless tests)
  drive(thr, steer, n = 60, hand = false) { const c = mine(); if (!c) return "on foot"; for (let i = 0; i < n; i++) { const pl = isPlane(c), b = pl ? stepPlane(c.b, { w: Math.max(0, thr), s: Math.max(0, -thr), steer, hand }, DT) : stepCar(c.b, { thr, steer, hand }, DT); if (pl) planeEffects(c, b, { thr, steer, hand }, DT); else carEffects(c, b, { thr, steer, hand }, DT); carVsStuff(c.b); for (const t of G.TRS.values()) stepTrailer(t, DT); if (G.tow) stepTrailer(G.tow, DT); jobs.update(DT); if (G.race) raceTick(DT); fx.update(DT); G.time += DT; } return MV.state; },
  get airfield() { return airfield; }, hurt(pts) { hurtCar(mine(), pts); return mine() && mine().s.dmg; }, die(why = "test") { die(why, true); },
  step(n = 1) { for (let i = 0; i < n; i++) tick(DT); },
  render() { draw(DT); },
  freeze(v = true) { G.frozen = v; },
  actions() { const a = actions(); return { E: a.E && a.E.text, F: a.F && a.F.text, T: a.T && a.T.text }; },
  get traffic() { return traffic; },
  press(k) { const a = actions(); if (a[k]) { a[k].fn(); return a[k].text; } return null; },
  enter(id) { const c = [...G.CARS.values()].find((v) => v.s.id === id && !v.on); if (c) { if (mine()) exitCar(); enterCar(c); } return !!c; },
  exit() { exitCar(); },
  startJob(type) { jobs.offers.unshift(jobs.makeOffer(type)); return jobs.take(0); },
  get job() { return jobs.active; },
  target() { return jobs.target(); },
  startRace(id) { GAME.startRace(id); return !!G.race; },
  get race() { return G.race; },
  sync() { syncSave(); },
  camYaw(v) { cam.yaw = v; cam.snap = true; },
  info() { return { ...renderer.info.render, quality, pixelRatio: renderer.getPixelRatio() }; },
  ultra: () => ultra,
  get city() { return city; }, get crash() { return crash; }, get brawl() { return brawl; }, get rumble() { return rumble; }, get jets() { return jets; },
  get crime() { return crime; }, get fishing() { return fishing; }, get world() { return world; }, scene, camera, renderer,
  // hold a key for n steps (e.g. MV.hold("KeyE", 300) robs / cuffs)
  hold(code, n = 60) { IN.forceHeld(code, true); MV.step(n); IN.forceHeld(code, false); return MV.state; },
  tap(code) { IN.forceTap(code); MV.step(1); return MV.state; },
  setRole(r) { return GAME.setRole(r); },
  equip(k) { S.equip = k; applyItem(); return S.equip; },
  cam(yaw, pitch) { cam.yaw = yaw; if (pitch !== undefined) cam.pitch = pitch; cam.snap = true; },
  rescueNow() { G.rescueT = 0; MV.step(1); return MV.state; },
  get interiors() { return interiors; }, get mp() { return mp; }, get npcs() { return npcs; },
  goIn(id) { const bd = buildingById(id); const w = G.me.w; if (mine()) exitCar(); teleportMe(bd.dx + Math.sin(bd.out) * 1.2, bd.dz + Math.cos(bd.out) * 1.2, bd.out + Math.PI); const a = actions(); if (a.E && a.E.text.includes(bd.name.split(" ")[0]) || (a.E && /inside|tour/i.test(a.E.text))) { a.E.fn(); return a.E.text; } return a.E && a.E.text; },
  walkTo(lx, lz) { const w = G.me.w, P = interiors.cur ? { x: w.x - interiors.local(w).x, z: w.z - interiors.local(w).z } : { x: 0, z: 0 }; w.x = P.x + lx; w.z = P.z + lz; return MV.actions(); },
};
MV.extras = () => extras;
window.MV = MV;
checkDev(); // (🛠 Dev menu: only the @GamerGunner account, the relay checks)
// signed in or out as someone else (in another tab)? Each account has its own save, so load that account's game
addEventListener("storage", (e) => { if (e.key !== "gg_account") return; const a = account(); if ((a ? a.u.toLowerCase() : "") !== saveOwner()) location.reload(); else checkDev(); });
boot().catch((e) => { console.error(e); $("loading").querySelector("span").textContent = "Oops! Something went wrong: " + e.message; });
