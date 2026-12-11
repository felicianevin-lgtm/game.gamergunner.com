// KEYHOLE: one round of play. You and up to 7 friends explore a map in first person, pick up items (one at a time),
// open doors with them and fit the exit's parts, while the Tinker hunts you. He catches you = you're out for the round
// (you watch the others). Anyone escapes = everyone wins.
//
// Multiplayer uses the relay's live servers (relay/src/live.js, /create/js/net.js joinLive). The HOST is the player with
// the lowest id: it runs the Tinker's brain and decides every pickup, door and part (the others ask with ev {k:"rq"}),
// then tells everyone. If the host leaves, the next lowest id takes over with its own copy of everything.
//   host -> all:  lob {src, ph, nm} (the lobby), go {rt, cd, sd} (a round starts), fs/fi (the whole state, for late
//                 joiners), it (an item moved), dr (a door), xp / xo (exit part fitted / exit open), v (the Tinker),
//                 cg (caught), es (escaped), end {w, by}, msg {m}, cnt {s} (public lobby countdown)
//   anyone -> host: rq {a: take|drop|use|code|tog|part|esc, ...}
import * as THREE from "/create/vendor/three.module.js";
import { joinLive, newCode } from "/create/js/net.js";
import { buildAvatar, loadAvatar, sanitizeAvatar, animateAvatar } from "/create/js/avatar.js";
import { CELL, ITEMS, LOCKS } from "./maps.js";
import { buildWorld, makeItemMesh, WALL_H } from "./world.js";
import { makeTinker, animateTinker, TinkerBrain } from "./tinker.js";
import { sfx, audioStart, loopsStart, loopsUpdate, loopsStop } from "./sfx.js";

const $ = (id) => document.getElementById(id);
const EYE = 1.6, RAD = 0.32, WALK = 3.4, RUN = 5.6, REACH = 2.5;

let renderer, scene, camera, flash, clock, held3d = null;
let S = null; // the running session
let rafOn = false;
const keys = new Set();
let touch = { mx: 0, mz: 0, run: false };

function initRenderer() {
  if (renderer) return;
  const cv = $("cv");
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  scene.background = new THREE.Color("#050407");
  scene.fog = new THREE.FogExp2("#050407", 0.075);
  camera = new THREE.PerspectiveCamera(72, 1, 0.05, 120);
  scene.add(camera);
  flash = new THREE.SpotLight("#fff1d6", 45, 26, 0.6, 0.45, 1.2);
  flash.position.set(0.25, -0.15, 0); camera.add(flash); camera.add(flash.target); flash.target.position.set(0, -0.3, -5);
  clock = new THREE.Clock();
  const resize = () => { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  window.addEventListener("resize", resize); resize();
  initInput();
}

// ---------------------------------------------------------------- starting / leaving
// opts: {map, src, name, intro: [lines], solo, publicKey, code, create, test, onLeave(result), mapId}
export function startGame(opts) {
  initRenderer();
  if (S) leaveGame(true);
  audioStart(); loopsStart();
  S = {
    opts, map: null, world: null, tinker: null, ph: "lobby", rt: 0, code: "0000", net: null, myId: opts.solo ? 1 : 0, myName: "You",
    players: new Map(), // remote players: id -> {id, n, look, g (avatar), x, z, yaw, a, c, alive, esc, tag, item3d}
    me: { x: 0, z: 0, yaw: 0, pitch: 0, alive: false, inRound: false, esc: false, held: -1, hidden: -1, stamina: 1, bob: 0, stepT: 0, sendT: 0, spec: 0 },
    items: [], tk: { x: 0, z: 0, yaw: 0, m: "sleep", tx: 0, tz: 0 },
    brain: null, vSendT: 0, wakeAt: 0, exitParts: new Set(), exitOpen: false, ended: null, cnt: 0, cntSend: 0,
    intro: opts.intro || null, introShown: false, jump: 0, t: 0, roundPlayers: new Set(), playCounted: false,
    lightOn: true, queue: [], loading: false,
  };
  $("game").classList.remove("hidden");
  $("hudMap").textContent = opts.name || "";
  if (opts.map) setupWorld(opts.map);
  showLobby();
  if (opts.solo) { S.myId = 1; S.myName = "You"; beginRound(randRt(), randCode()); }
  else connect();
  if (!rafOn) { rafOn = true; clock.getDelta(); requestAnimationFrame(loop); }
  window.KH.S = S;
}
// the map is known (straight away, or once the lobby's host says which one): build it
function setupWorld(map) {
  S.map = map;
  const world = S.world = buildWorld(scene, map);
  const tinker = S.tinker = makeTinker(); scene.add(tinker);
  const spawn = map.o.find((o) => o.k === "villain") || map.o.find((o) => o.k === "start");
  tinker.position.set(world.wx(spawn.x), 0, world.wz(spawn.y));
  S.tk = { x: tinker.position.x, z: tinker.position.z, yaw: 0, m: "sleep", tx: tinker.position.x, tz: tinker.position.z };
  S.items = map.o.filter((o) => o.k === "item").map((o, idx) => ({ idx, i: o.i, ox: world.wx(o.x), oz: world.wz(o.y), x: world.wx(o.x), z: world.wz(o.y), h: 0, u: 0, mesh: null }));
  for (const it of S.items) { it.mesh = makeItemMesh(it.i); it.mesh.position.set(it.x, 0.35, it.z); scene.add(it.mesh); }
  scene.fog.density = 0.035 + (map.s.dark || 0.6) * 0.04;
  if (!$("hudMap").textContent) $("hudMap").textContent = map.name || "";
}
export function leaveGame(quiet) {
  if (!S) return;
  if (S.net) S.net.close();
  for (const p of S.players.values()) removePlayer(p);
  for (const it of S.items) scene.remove(it.mesh);
  if (S.world) { S.world.dispose(); scene.remove(S.tinker); }
  if (held3d) { camera.remove(held3d); held3d = null; }
  loopsStop();
  const o = S.opts; S = null;
  $("game").classList.add("hidden");
  for (const id of ["lobby", "endP", "pauseP", "keypad", "introP", "specBar", "closetFx", "jumpFx"]) $(id).classList.add("hidden");
  if (document.pointerLockElement) document.exitPointerLock();
  if (!quiet && o.onLeave) o.onLeave();
}
const randRt = () => 1 + Math.floor(Math.random() * 1e9);
const randCode = () => String(1000 + Math.floor(Math.random() * 9000));

// ---------------------------------------------------------------- network
function connect() {
  const o = S.opts;
  const key = o.publicKey || "keyhole";
  const server = o.publicKey ? null : { code: o.code, create: !!o.create };
  S.net = joinLive(key, onNet, server);
}
const send = (e) => { if (S && S.net) S.net.send({ t: "ev", e }); };
const amHost = () => { if (!S) return false; if (S.opts.solo) return true; if (!S.myId) return false; for (const id of S.players.keys()) if (id < S.myId) return false; return true; };
function hostSend(e) { applyHost(e); send(e); } // (the host applies its own news too)

function onNet(m) {
  if (!S) return;
  if (m.t === "error") { netError(m.e); return; }
  if (m.t === "welcome") {
    S.myId = m.id; S.myName = m.n;
    for (const p of S.players.values()) removePlayer(p);
    S.players.clear();
    for (const p of m.players) { const r = addPlayer(p.id, p.n); if (p.k) setLook(r, p.k); if (p.s) remoteState(r, p.s); }
    if (S.net) S.net.send({ t: "look", k: loadAvatar() });
    if (m.code) $("lobCode").textContent = m.code;
    if (S.opts.create) S.opts.code = m.code;
    if (amHost() && S.world && S.ph === "play" && !S.brain) makeBrain(true);
    if (amHost()) announce();
    updateLobby();
    return;
  }
  if (m.t === "reset") { for (const p of S.players.values()) removePlayer(p); S.players.clear(); S.myId = 0; updateLobby(); return; }
  if (m.t === "join") {
    addPlayer(m.id, m.n); feed(m.n + " joined");
    if (amHost() && S.world) { announce(); if (S.ph !== "lobby") sendFull(); }
    updateLobby(); return;
  }
  if (m.t === "leave") {
    const p = S.players.get(m.id); if (!p) return;
    const wasHost = amHost();
    removePlayer(p); S.players.delete(m.id); feed(p.n + " left");
    if (!wasHost && amHost()) becomeHost();
    if (amHost() && S.ph === "play" && S.world) checkEnd();
    updateLobby(); return;
  }
  if (m.t === "look") { const p = S.players.get(m.id); if (p) setLook(p, m.k); return; }
  if (m.t === "s") { const p = S.players.get(m.id); if (p) remoteState(p, m); return; }
  if (m.t === "ev" && m.e && typeof m.e.k === "string") {
    const e = m.e, from = m.id;
    if (!S.world) { // (joined with a code: wait for the host to say which map, load it, then catch up)
      if (e.k === "lob" && !S.loading) {
        S.loading = true; S.opts.name = String(e.nm || "").slice(0, 40); S.opts.src = e.src; S.opts.mapId = e.id || "";
        $("lobWait").textContent = "Loading the map...";
        Promise.resolve(S.opts.loadMap ? S.opts.loadMap(e.src) : null).then((map) => {
          if (!S) return;
          if (!map) { netError("nomap"); return; }
          setupWorld(map); $("hudMap").textContent = S.opts.name || map.name;
          const q = S.queue; S.queue = [];
          for (const x of q) onNet(x);
          updateLobby();
        });
      } else S.queue.push(m);
      return;
    }
    if (e.k === "rq") { if (amHost()) handleRq(from, e); return; }
    applyHost(e, from);
  }
}
function netError(e) {
  const why = e === "nomap" ? "Couldn't load that lobby's map." : e === "nohost" ? "The host left that lobby." : e === "notfound" ? "Nobody is in lobby " + (S.opts.code || "") + ". Check the code with your friend." : e === "full" ? "That lobby is full." : "Couldn't connect (" + e + ").";
  const o = S.opts; leaveGame(true);
  if (o.onError) o.onError(why); else if (o.onLeave) o.onLeave();
}
function becomeHost() {
  if (!S) return;
  if (!S.world) { netError("nohost"); return; }
  feed("You're the host now.");
  if (S.ph === "play") makeBrain(true);
  announce();
}
function announce() { if (!S.map) return; send({ k: "lob", src: S.opts.src || "", ph: S.ph, nm: (S.opts.name || S.map.name || "").slice(0, 40), id: S.opts.mapId || "" }); }

function addPlayer(id, n) {
  if (S.players.has(id)) return S.players.get(id);
  const p = { id, n: String(n || "Player").slice(0, 40), look: null, g: null, x: 0, z: 0, tx: 0, tz: 0, yaw: 0, a: "l", c: "", alive: false, esc: false, item3d: null, heldKey: "" };
  S.players.set(id, p); setLook(p, null); return p;
}
function setLook(p, k) {
  if (p.g) scene.remove(p.g);
  let g;
  try { g = buildAvatar(sanitizeAvatar(k || {})); } catch { g = buildAvatar({}); }
  g.scale.setScalar(0.52); g.visible = false; scene.add(g);
  p.g = g; p.look = k; p.heldKey = ""; p.item3d = null;
  // a name tag
  const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d");
  x.font = "bold 30px Inter, Arial"; x.textAlign = "center"; x.fillStyle = "rgba(0,0,0,0.55)"; x.fillRect(0, 8, 256, 48); x.fillStyle = "#fff"; x.fillText(p.n.slice(0, 18), 128, 44);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); tag.scale.set(2.4, 0.6, 1); tag.position.y = 4.4; g.add(tag);
}
function removePlayer(p) { if (p.g) scene.remove(p.g); p.g = null; }
function remoteState(p, s) {
  if (!Array.isArray(s.p)) return;
  p.tx = s.p[0]; p.tz = s.p[2]; p.yaw = s.r || 0; p.a = s.a || "i"; p.c = s.c || "";
  if (Math.hypot(p.x - p.tx, p.z - p.tz) > 6) { p.x = p.tx; p.z = p.tz; }
}

// ---------------------------------------------------------------- the round
function beginRound(rt, code) {
  S.rt = rt; S.code = code; S.ph = "play"; S.ended = null;
  S.world.reset(); S.exitParts.clear(); S.exitOpen = false;
  for (const it of S.items) { it.x = it.ox; it.z = it.oz; it.h = 0; it.u = 0; it.mesh.visible = true; it.mesh.position.set(it.x, 0.35, it.z); }
  setHeld(-1);
  const sp = S.map.o.find((o) => o.k === "villain") || S.map.o[0];
  S.tk = { x: S.world.wx(sp.x), z: S.world.wz(sp.y), yaw: 0, m: "sleep", tx: S.world.wx(sp.x), tz: S.world.wz(sp.y) };
  S.wakeAt = performance.now() + (S.map.s.wake || 15) * 1000;
  // everyone in the lobby plays; spread out over the start spots
  const ids = [S.myId, ...S.players.keys()].sort((a, b) => a - b);
  S.roundPlayers = new Set(ids);
  for (const p of S.players.values()) { p.alive = true; p.esc = false; }
  const starts = S.map.o.filter((o) => o.k === "start");
  const k = ids.indexOf(S.myId), st = starts[k % starts.length] || starts[0];
  const off = Math.floor(k / starts.length);
  S.me.x = S.world.wx(st.x) + ((off % 3) - 1) * 0.6; S.me.z = S.world.wz(st.y) + (Math.floor(off / 3) % 3 - 1) * 0.6;
  unstick();
  S.me.yaw = faceOpen(st); S.me.pitch = 0;
  S.me.alive = true; S.me.inRound = true; S.me.esc = false; S.me.hidden = -1; S.me.stamina = 1; S.me.spec = 0;
  if (amHost()) makeBrain(false);
  $("lobby").classList.add("hidden"); $("endP").classList.add("hidden"); $("specBar").classList.add("hidden"); $("closetFx").classList.add("hidden");
  sfx.chime(3);
  if (S.intro && !S.introShown) showIntro();
  if (S.opts.mapId && !S.playCounted) { S.playCounted = true; S.opts.countPlay && S.opts.countPlay(); }
  updateObjective(); updateHud();
  if (!S.opts.solo || true) lockPointer();
}
function faceOpen(st) {
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const c = S.world.cell(st.x + dx * 2, st.y + dy * 2); if (c && !c.solid) return Math.atan2(-dx, -dy); }
  return 0;
}
function makeBrain(midRound) {
  const sp = S.map.o.find((o) => o.k === "villain");
  S.brain = new TinkerBrain(S.world, sp, { wake: Math.max(0, (S.wakeAt - performance.now()) / 1000), speed: S.map.s.speed || 1 });
  if (midRound) { S.brain.x = S.tk.x; S.brain.z = S.tk.z; S.brain.yaw = S.tk.yaw; if (S.tk.m !== "sleep") { S.brain.mode = "patrol"; S.brain.sleep = 0; } }
  S.brain.boost = S.exitParts.size * 0.06;
}
// the host's view of everyone, for the Tinker
function brainPlayers() {
  const out = [];
  if (S.roundPlayers.has(S.myId)) out.push({ id: S.myId, x: S.me.x, z: S.me.z, alive: S.me.alive && !S.me.esc, hidden: S.me.hidden >= 0, closet: S.me.hidden });
  for (const p of S.players.values()) if (S.roundPlayers.has(p.id)) out.push({ id: p.id, x: p.x, z: p.z, alive: p.alive && !p.esc, hidden: p.a === "h", closet: closetNear(p.x, p.z) });
  return out;
}
function closetNear(x, z) { let best = -1, bd = 1e9; S.world.closets.forEach((c, i) => { const d = Math.hypot(S.world.wx(c.x) - x, S.world.wz(c.y) - z); if (d < bd) { bd = d; best = i; } }); return best; }

// The host decides every request.
function handleRq(from, e) {
  if (!S || S.ph !== "play") return;
  const who = from === S.myId ? { x: S.me.x, z: S.me.z, alive: S.me.alive, n: "You" } : S.players.get(from);
  if (!who || !who.alive || !S.roundPlayers.has(from)) return;
  const name = from === S.myId ? S.myName : who.n;
  const heldBy = (id) => S.items.find((it) => it.h === id && !it.u);
  if (e.a === "take") {
    const it = S.items[e.i | 0]; if (!it || it.u || it.h) return;
    if (Math.hypot(it.x - who.x, it.z - who.z) > REACH + 1.5) return;
    const cur = heldBy(from);
    if (cur) hostSend({ k: "it", rt: S.rt, i: cur.idx, x: r2(it.x), z: r2(it.z), h: 0, u: 0 });
    hostSend({ k: "it", rt: S.rt, i: it.idx, x: r2(it.x), z: r2(it.z), h: from, u: 0 });
  } else if (e.a === "drop") {
    const cur = heldBy(from); if (!cur) return;
    let x = +e.x, z = +e.z; if (!Number.isFinite(x) || Math.hypot(x - who.x, z - who.z) > 2.5) { x = who.x; z = who.z; }
    hostSend({ k: "it", rt: S.rt, i: cur.idx, x: r2(x), z: r2(z), h: 0, u: 0 });
    if (S.brain) S.brain.hear(x, z);
  } else if (e.a === "use" || e.a === "code") {
    const d = S.world.doors[e.d | 0]; if (!d || d.unlocked) return;
    if (Math.hypot(S.world.wx(d.x) - who.x, S.world.wz(d.y) - who.z) > REACH + 1.5) return;
    if (e.a === "code") {
      if (d.lock !== "code") return;
      if (String(e.c) !== S.code) { hostSend({ k: "msg", m: name + " typed the wrong code.", to: from, bad: 1 }); return; }
      hostSend({ k: "dr", rt: S.rt, d: d.idx, o: 1, u: 1 }); hostSend({ k: "msg", m: name + " opened the " + LOCKS[d.lock].name + "!" });
    } else {
      const need = LOCKS[d.lock].item, cur = heldBy(from);
      if (!cur || cur.i !== need || d.lock === "code") return;
      hostSend({ k: "it", rt: S.rt, i: cur.idx, x: 0, z: 0, h: 0, u: 1 });
      hostSend({ k: "dr", rt: S.rt, d: d.idx, o: 1, u: 1 }); hostSend({ k: "msg", m: name + " opened the " + LOCKS[d.lock].name + "!" });
    }
    if (S.brain) S.brain.hear(S.world.wx(d.x), S.world.wz(d.y));
  } else if (e.a === "tog") {
    const d = S.world.doors[e.d | 0]; if (!d || !d.unlocked) return;
    hostSend({ k: "dr", rt: S.rt, d: d.idx, o: d.isOpen ? 0 : 1, u: 1 });
    if (S.brain && Math.random() < 0.5) S.brain.hear(S.world.wx(d.x), S.world.wz(d.y));
  } else if (e.a === "part") {
    const ex = S.world.exit; if (!ex || S.exitOpen) return;
    const cur = heldBy(from); if (!cur || !(ex.o.n || []).includes(cur.i) || S.exitParts.has(cur.i)) return;
    hostSend({ k: "it", rt: S.rt, i: cur.idx, x: 0, z: 0, h: 0, u: 1 });
    hostSend({ k: "xp", rt: S.rt, n: cur.i }); hostSend({ k: "msg", m: name + " fitted the " + ITEMS[cur.i].name + "!" });
    if ((ex.o.n || []).every((n) => S.exitParts.has(n))) { hostSend({ k: "xo", rt: S.rt }); hostSend({ k: "msg", m: "THE WAY OUT IS OPEN! RUN!" }); }
    if (S.brain) { S.brain.boost = S.exitParts.size * 0.06; S.brain.hear(S.world.wx(ex.x), S.world.wz(ex.y)); }
  } else if (e.a === "esc") {
    const ex = S.world.exit; if (!ex || !S.exitOpen) return;
    if (Math.hypot(S.world.wx(ex.x) - who.x, S.world.wz(ex.y) - who.z) > 3.5) return;
    hostSend({ k: "es", rt: S.rt, id: from });
    hostSend({ k: "end", rt: S.rt, w: 1, by: String(name).slice(0, 40) });
  }
}
const r2 = (v) => Math.round(v * 100) / 100;

// Everyone (the host too) applies the host's news here.
function applyHost(e, from) {
  if (!S) return;
  if (e.rt && e.rt !== S.rt && e.k !== "go" && e.k !== "fs") return; // (old news from another round)
  switch (e.k) {
    case "lob":
      if (e.ph === "lobby" && S.ph !== "lobby" && !amHost()) { S.ph = "lobby"; showLobby(); }
      if (e.nm) $("hudMap").textContent = e.nm;
      updateLobby(); break;
    case "cnt": S.cnt = e.s | 0; updateLobby(); break;
    case "go": beginRound(e.rt, String(e.cd || "0000")); break;
    case "fs": { // the whole state (late joiners: watch until the next round)
      if (e.ph === "play" && S.rt !== e.rt) {
        S.rt = e.rt; S.ph = "play"; S.code = String(e.cd || "0000"); S.world.reset(); S.exitParts.clear(); S.exitOpen = false;
        S.me.inRound = false; S.me.alive = false; S.me.spec = 1; S.roundPlayers = new Set(e.rp || []);
        $("lobby").classList.add("hidden"); showSpec("A round is on. You'll play in the next one!");
      }
      S.roundPlayers = new Set(e.rp || [...S.roundPlayers]);
      for (const [i, o, u] of e.dr || []) S.world.setDoor(i, o, u);
      for (const n of e.ex || []) { S.exitParts.add(n); S.world.setExitPart(n); }
      if (e.eo) { S.exitOpen = true; S.world.setExitOpen(true); }
      for (const id of e.dead || []) { const p = S.players.get(id); if (p) p.alive = false; }
      if (e.tw != null) S.wakeAt = performance.now() + e.tw * 1000;
      break;
    }
    case "fi": for (const [i, x, z, h, u] of e.a || []) setItem(i, x, z, h, u); break;
    case "it": setItem(e.i, e.x, e.z, e.h, e.u); break;
    case "dr": {
      const d = S.world.doors[e.d]; if (!d) break;
      const wasLocked = !d.unlocked;
      S.world.setDoor(e.d, e.o, e.u);
      const near = Math.hypot(S.world.wx(d.x) - S.me.x, S.world.wz(d.y) - S.me.z) < 14;
      if (near) { if (wasLocked && e.u) (d.lock === "hammer" ? sfx.boards() : sfx.unlock()); if (e.o) sfx.doorOpen(); else sfx.doorShut(); }
      break;
    }
    case "xp": S.exitParts.add(e.n); S.world.setExitPart(e.n); sfx.install(); updateObjective(); break;
    case "xo": S.exitOpen = true; S.world.setExitOpen(true); sfx.gate(); updateObjective(); break;
    case "v": if (!amHost()) { S.tk.tx = +e.x || 0; S.tk.tz = +e.z || 0; S.tk.yaw = +e.y || 0; S.tk.m = String(e.m || "patrol"); } break;
    case "cg": caught(e.id); break;
    case "es": { if (e.id === S.myId) S.me.esc = true; else { const p = S.players.get(e.id); if (p) p.esc = true; } break; }
    case "end": endRound(!!e.w, e.by); break;
    case "msg": if (!e.to || e.to === S.myId) { feed(String(e.m || "").slice(0, 80)); if (e.bad && e.to === S.myId) sfx.wrong(); } break;
  }
  updateHud();
}
function sendFull() {
  const dr = S.world.doors.filter((d) => d.isOpen || (d.unlocked && d.lock !== "none")).map((d) => [d.idx, d.isOpen ? 1 : 0, d.unlocked ? 1 : 0]);
  const dead = [...S.players.values()].filter((p) => !p.alive).map((p) => p.id).concat(S.me.alive ? [] : [S.myId]);
  const tw = Math.max(0, (S.wakeAt - performance.now()) / 1000);
  // (messages are at most 600 bytes: big lists go in pieces)
  for (let i = 0; i < Math.max(1, dr.length); i += 25)
    send({ k: "fs", rt: S.rt, ph: S.ph, cd: S.code, dr: dr.slice(i, i + 25), ex: i ? [] : [...S.exitParts], eo: S.exitOpen ? 1 : 0, dead: i ? [] : dead.slice(0, 8), tw: r2(tw), rp: [...S.roundPlayers].slice(0, 9) });
  const its = S.items.filter((it) => it.h || it.u || it.x !== it.ox || it.z !== it.oz).map((it) => [it.idx, r2(it.x), r2(it.z), it.h, it.u]);
  for (let i = 0; i < its.length; i += 14) send({ k: "fi", rt: S.rt, a: its.slice(i, i + 14) });
}
function setItem(i, x, z, h, u) {
  const it = S.items[i]; if (!it) return;
  const wasMine = it.h === S.myId;
  it.x = +x || 0; it.z = +z || 0; it.h = h | 0; it.u = u ? 1 : 0;
  it.mesh.visible = !it.u && !it.h;
  it.mesh.position.set(it.x, 0.35, it.z);
  if (it.h === S.myId && !it.u) { setHeld(i); sfx.pickup(); }
  else if (wasMine) { setHeld(-1); if (!it.u) sfx.drop(); }
  updateObjective();
}
function setHeld(i) {
  S.me.held = i;
  if (held3d) { camera.remove(held3d); held3d = null; }
  if (i >= 0) {
    held3d = makeItemMesh(S.items[i].i); held3d.position.set(0.34, -0.3, -0.62); held3d.rotation.set(0.2, -0.5, 0.15); held3d.scale.setScalar(1.15);
    held3d.traverse((m) => { if (m.material) { m.material = m.material.clone(); m.material.fog = false; } });
    camera.add(held3d);
  }
  updateHud();
}

function caught(id) {
  if (id === S.myId) {
    if (!S.me.alive) return;
    S.me.alive = false; S.me.hidden = -1; $("closetFx").classList.add("hidden");
    if (S.me.held >= 0 && amHost()) { const it = S.items[S.me.held]; hostSend({ k: "it", rt: S.rt, i: it.idx, x: r2(S.me.x), z: r2(S.me.z), h: 0, u: 0 }); }
    S.jump = 1.7; sfx.scream(); $("jumpFx").classList.remove("hidden");
    if (navigator.vibrate) try { navigator.vibrate(400); } catch {}
  } else {
    const p = S.players.get(id); if (!p) return;
    p.alive = false; feed(p.n + " got wound up by the Tinker!"); sfx.caughtFar();
    if (amHost()) { const it = S.items.find((x) => x.h === id && !x.u); if (it) hostSend({ k: "it", rt: S.rt, i: it.idx, x: r2(p.x), z: r2(p.z), h: 0, u: 0 }); }
  }
  if (amHost()) checkEnd();
}
function checkEnd() {
  if (S.ph !== "play" || S.ended) return;
  let alive = 0;
  if (S.roundPlayers.has(S.myId) && S.me.alive) alive++;
  for (const p of S.players.values()) if (S.roundPlayers.has(p.id) && p.alive) alive++;
  if (!alive) hostSend({ k: "end", rt: S.rt, w: 0 });
}
function endRound(win, by) {
  if (S.ended) return;
  S.ended = { win, by, at: performance.now() }; S.ph = "end"; S.brain = null;
  if (document.pointerLockElement) document.exitPointerLock();
  $("endTitle").textContent = win ? "ESCAPED!" : "WOUND UP";
  $("endTitle").className = win ? "win" : "lose";
  $("endText").textContent = win ? (by && by !== "You" ? by + " got the way out open and escaped. Everybody wins!" : "You escaped from the Tinker!") : "The Tinker caught everyone. He winds his key and waits for the next guests...";
  const showIt = () => { if (!S || S.ph !== "end") return; $("endP").classList.remove("hidden"); $("specBar").classList.add("hidden"); $("closetFx").classList.add("hidden"); $("jumpFx").classList.add("hidden"); (win ? sfx.win : sfx.lose)(); };
  if (S.jump > 0) setTimeout(showIt, S.jump * 1000 + 300); else showIt(); // (let the jumpscare finish first)
  if (win && S.opts.onWin) S.opts.onWin();
  $("endAgain").classList.toggle("hidden", !amHost());
  $("endWait").classList.toggle("hidden", amHost());
}
function backToLobby() {
  if (!S) return;
  if (S.opts.solo) { beginRound(randRt(), randCode()); return; }
  S.ph = "lobby"; S.ended = null; S.cnt = 0;
  if (amHost()) announce();
  showLobby();
}

// ---------------------------------------------------------------- lobby
function showLobby() {
  if (!S) return;
  $("endP").classList.add("hidden"); $("specBar").classList.add("hidden");
  if (S.opts.solo) return;
  $("lobby").classList.remove("hidden");
  $("lobCode").textContent = S.opts.code || "";
  $("lobPriv").classList.toggle("hidden", !!S.opts.publicKey);
  $("lobPub").classList.toggle("hidden", !S.opts.publicKey);
  updateLobby();
}
function updateLobby() {
  if (!S || $("lobby").classList.contains("hidden")) return;
  $("lobName").textContent = S.opts.name || (S.map ? S.map.name : "Joining...");
  const ul = $("lobPlayers"); ul.textContent = "";
  const all = [{ id: S.myId, n: (S.myName || "You") + " (you)" }, ...[...S.players.values()].map((p) => ({ id: p.id, n: p.n }))].sort((a, b) => a.id - b.id);
  all.forEach((p, i) => { const li = document.createElement("li"); li.textContent = (i === 0 ? "👑 " : "") + p.n; ul.appendChild(li); });
  const host = amHost();
  $("lobStart").classList.toggle("hidden", !host || !!S.opts.publicKey);
  if (!S.world) { $("lobWait").textContent = "Joining..."; $("lobStart").classList.add("hidden"); return; }
  $("lobWait").textContent = S.opts.publicKey ? (S.cnt > 0 ? "Starting in " + S.cnt + "..." : "Waiting for players...") : host ? "You're the host. Start when everyone's here!" : "Waiting for the host to start...";
  $("lobCount").textContent = all.length + " / 8 players";
}
export function lobbyStart() { if (S && amHost() && S.ph === "lobby") { const rt = randRt(), cd = randCode(); hostSend({ k: "go", rt, cd, sd: 0 }); } }

// ---------------------------------------------------------------- input
function lockPointer() { if (matchMedia("(pointer: coarse)").matches) return; try { const p = $("cv").requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch {} }
function initInput() {
  const cv = $("cv");
  cv.addEventListener("click", () => { audioStart(); if (S && S.ph === "play" && !document.pointerLockElement && $("keypad").classList.contains("hidden")) lockPointer(); else if (S && S.me.spec) cycleSpec(); });
  document.addEventListener("pointerlockchange", () => {
    if (!S) return;
    const locked = !!document.pointerLockElement;
    if (!locked && S.ph === "play" && $("keypad").classList.contains("hidden") && !S.ended && !matchMedia("(pointer: coarse)").matches) $("pauseP").classList.remove("hidden");
    if (locked) $("pauseP").classList.add("hidden");
  });
  document.addEventListener("mousemove", (e) => {
    if (!S || document.pointerLockElement !== cv) return;
    look(e.movementX * 0.0024, e.movementY * 0.0024);
  });
  window.addEventListener("keydown", (e) => {
    if (!S || e.target.tagName === "INPUT") return;
    const k = e.key.toLowerCase();
    if (!$("keypad").classList.contains("hidden")) { keypadKey(e.key); e.preventDefault(); return; }
    keys.add(k);
    if (k === "e" && !e.repeat) interact();
    if ((k === "g" || k === "q") && !e.repeat) drop();
    if (k === "f" && !e.repeat) { S.lightOn = !S.lightOn; flash.visible = S.lightOn; }
    if (k === " " && S.me.spec) cycleSpec();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  // touch: left half = move stick, right half = look; buttons
  const stick = $("stick"), knob = $("knob");
  let moveId = null, lookId = null, sx = 0, sy = 0, lx = 0, ly = 0;
  cv.addEventListener("touchstart", (e) => {
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.45 && moveId == null) { moveId = t.identifier; sx = t.clientX; sy = t.clientY; stick.style.left = sx - 60 + "px"; stick.style.top = sy - 60 + "px"; stick.classList.add("on"); }
      else if (lookId == null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  cv.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === moveId) { let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy); if (d > 50) { dx *= 50 / d; dy *= 50 / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; touch.mx = dx / 50; touch.mz = dy / 50; touch.run = d > 46; }
      if (t.identifier === lookId) { look((t.clientX - lx) * 0.006, (t.clientY - ly) * 0.006); lx = t.clientX; ly = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === moveId) { moveId = null; touch.mx = touch.mz = 0; touch.run = false; knob.style.transform = ""; stick.classList.remove("on"); } if (t.identifier === lookId) { lookId = null; if (S && S.me.spec) cycleSpec(); } } };
  cv.addEventListener("touchend", end); cv.addEventListener("touchcancel", end);
  $("tUse").onclick = () => interact(); $("tDrop").onclick = () => drop();
  $("tLight").onclick = () => { if (S) { S.lightOn = !S.lightOn; flash.visible = S.lightOn; } };
  $("resume").onclick = () => { $("pauseP").classList.add("hidden"); lockPointer(); };
  $("lobStart").onclick = lobbyStart;
  $("endAgain").onclick = () => { if (S && amHost()) { if (S.opts.solo) beginRound(randRt(), randCode()); else { backToLobby(); } } };
  $("introP").onclick = () => $("introP").classList.add("hidden");
  // keypad buttons
  for (const b of document.querySelectorAll("#keypad .keys button")) b.onclick = () => keypadKey(b.dataset.k);
}
function look(dx, dy) {
  if (!S) return;
  S.me.yaw -= dx; S.me.pitch = Math.max(-1.35, Math.min(1.35, S.me.pitch - dy));
  if (S.me.hidden >= 0) { const c = S.world.closets[S.me.hidden], f = Math.atan2(-c.face.dx, -c.face.dy); let d = S.me.yaw - f; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; S.me.yaw = f + Math.max(-0.7, Math.min(0.7, d)); }
}

// what's in front of you (an item, a door, a closet, the exit)
function target() {
  if (!S || !S.me.alive || S.ph !== "play") return null;
  if (S.me.hidden >= 0) return { kind: "closet", i: S.me.hidden, inside: true };
  const fx = -Math.sin(S.me.yaw), fz = -Math.cos(S.me.yaw);
  let best = null, bestS = 1e9;
  const consider = (kind, i, x, z, y, maxD) => {
    const dx = x - S.me.x, dz = z - S.me.z, d = Math.hypot(dx, dz);
    if (d > (maxD || REACH) || d < 0.01) { if (d >= 0.01 || kind === "item") { if (d > (maxD || REACH)) return; } }
    const dot = d < 0.01 ? 1 : (dx * fx + dz * fz) / d;
    // looking up / down at it: the item's height vs your aim
    const want = Math.atan2(y - EYE, Math.max(0.3, d));
    const pitchOff = Math.abs(want - S.me.pitch);
    if (dot < 0.72 || pitchOff > 0.75) return;
    const s = d * (2 - dot) + pitchOff;
    if (s < bestS) { bestS = s; best = { kind, i }; }
  };
  for (const it of S.items) if (!it.u && !it.h) consider("item", it.idx, it.x, it.z, 0.35);
  for (const d of S.world.doors) consider("door", d.idx, S.world.wx(d.x), S.world.wz(d.y), 1.2, REACH + 0.4);
  S.world.closets.forEach((c, i) => consider("closet", i, S.world.wx(c.x), S.world.wz(c.y), 1.3, REACH + 0.5));
  if (S.world.exit) consider("exit", 0, S.world.wx(S.world.exit.x), S.world.wz(S.world.exit.y), 1.5, REACH + 0.8);
  return best;
}
function promptFor(t) {
  if (!t) return "";
  const held = S.me.held >= 0 ? S.items[S.me.held] : null;
  if (t.kind === "item") { const n = ITEMS[S.items[t.i].i].name; return (held ? "E  Swap for the " : "E  Pick up the ") + n; }
  if (t.kind === "closet") return t.inside ? "E  Get out" : "E  Hide in the closet";
  if (t.kind === "door") {
    const d = S.world.doors[t.i], L = LOCKS[d.lock];
    if (d.unlocked) return d.isOpen ? "E  Close the door" : "E  Open the door";
    if (d.lock === "code") return "E  Type the code";
    if (held && held.i === L.item) return "E  Use the " + ITEMS[held.i].name;
    return "🔒 " + L.name + ": needs " + (d.lock === "hammer" ? "a Hammer" : d.lock === "wrench" ? "a Wrench" : d.lock === "fuse" ? "a Fuse" : "the " + ITEMS[L.item].name);
  }
  if (t.kind === "exit") {
    const need = S.world.exit.o.n || [];
    if (S.exitOpen) return "RUN THROUGH THE GATE!";
    if (held && need.includes(held.i) && !S.exitParts.has(held.i)) return "E  Fit the " + ITEMS[held.i].name;
    return "The way out needs: " + need.map((n) => (S.exitParts.has(n) ? "✅ " : "❌ ") + ITEMS[n].name).join("   ");
  }
  return "";
}
function interact() {
  if (!S) return;
  if (S.ph === "lobby" || S.ended) return;
  const t = target(); if (!t) return;
  const rq = (o) => (amHost() ? handleRq(S.myId, o) : send({ k: "rq", ...o }));
  if (t.kind === "item") rq({ a: "take", i: t.i });
  else if (t.kind === "closet") { if (t.inside) unhide(); else hide(t.i); }
  else if (t.kind === "door") {
    const d = S.world.doors[t.i];
    if (d.unlocked) rq({ a: "tog", d: d.idx });
    else if (d.lock === "code") openKeypad(d.idx);
    else { const held = S.me.held >= 0 ? S.items[S.me.held] : null; if (held && held.i === LOCKS[d.lock].item) rq({ a: "use", d: d.idx }); else sfx.locked(); }
  } else if (t.kind === "exit") {
    const held = S.me.held >= 0 ? S.items[S.me.held] : null;
    if (held && (S.world.exit.o.n || []).includes(held.i)) rq({ a: "part" }); else if (!S.exitOpen) sfx.locked();
  }
}
function drop() {
  if (!S || S.me.held < 0 || !S.me.alive) return;
  const fx = -Math.sin(S.me.yaw), fz = -Math.cos(S.me.yaw);
  let x = S.me.x + fx * 0.8, z = S.me.z + fz * 0.8;
  if (blocked(x, z)) { x = S.me.x; z = S.me.z; }
  const o = { a: "drop", x: r2(x), z: r2(z) };
  amHost() ? handleRq(S.myId, o) : send({ k: "rq", ...o });
}
function hide(i) {
  const c = S.world.closets[i];
  S.me.hidden = i; S.me.preX = S.me.x; S.me.preZ = S.me.z;
  S.me.x = S.world.wx(c.x) - c.face.dx * 0.05; S.me.z = S.world.wz(c.y) - c.face.dy * 0.05;
  S.me.yaw = Math.atan2(-c.face.dx, -c.face.dy); S.me.pitch = -0.05;
  c.target = 1; setTimeout(() => { c.target = 0; }, 450);
  $("closetFx").classList.remove("hidden"); sfx.doorShut();
}
function unhide() {
  const c = S.world.closets[S.me.hidden];
  S.me.hidden = -1; $("closetFx").classList.add("hidden");
  S.me.x = S.world.wx(c.x + c.face.dx); S.me.z = S.world.wz(c.y + c.face.dy);
  c.target = 1; setTimeout(() => { c.target = 0; }, 450); sfx.doorOpen();
  unstick();
}

// keypad (code doors)
let kpDoor = -1, kpVal = "";
function openKeypad(d) { kpDoor = d; kpVal = ""; $("kpShow").textContent = "____"; $("keypad").classList.remove("hidden"); if (document.pointerLockElement) document.exitPointerLock(); }
function keypadKey(k) {
  if (k === "Escape" || k === "x") { $("keypad").classList.add("hidden"); lockPointer(); return; }
  if (k === "Backspace" || k === "<") kpVal = kpVal.slice(0, -1);
  else if (/^\d$/.test(k) && kpVal.length < 4) { kpVal += k; sfx.beep(); }
  $("kpShow").textContent = (kpVal + "____").slice(0, 4);
  if (kpVal.length === 4 || k === "Enter") {
    if (kpVal.length === 4) { const o = { a: "code", d: kpDoor, c: kpVal }; amHost() ? handleRq(S.myId, o) : send({ k: "rq", ...o }); }
    setTimeout(() => { $("keypad").classList.add("hidden"); lockPointer(); }, 250);
  }
}

// ---------------------------------------------------------------- moving (grid collision)
function cellBlocked(cx, cy) {
  const c = S.world.cell(cx, cy);
  if (!c || c.solid) return true;
  if (c.door >= 0) return !S.world.doors[c.door].isOpen;
  if (c.exit) return !S.exitOpen;
  return false;
}
function blocked(x, z) { return cellBlocked(Math.floor(x / CELL), Math.floor(z / CELL)); }
function collide() {
  const cx = Math.floor(S.me.x / CELL), cz = Math.floor(S.me.z / CELL);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const gx = cx + dx, gy = cz + dy;
    if (!cellBlocked(gx, gy)) continue;
    // a door that's closed only blocks a thin slab through the middle of its cell
    const c = S.world.cell(gx, gy);
    let x0 = gx * CELL, x1 = x0 + CELL, z0 = gy * CELL, z1 = z0 + CELL;
    if (c && (c.door >= 0 || c.exit)) { const al = c.door >= 0 ? S.world.doors[c.door].alongX : S.world.exit.alongX; if (al) { z0 += CELL / 2 - 0.15; z1 -= CELL / 2 - 0.15; } else { x0 += CELL / 2 - 0.15; x1 -= CELL / 2 - 0.15; } }
    const px = Math.max(x0, Math.min(S.me.x, x1)), pz = Math.max(z0, Math.min(S.me.z, z1));
    const ddx = S.me.x - px, ddz = S.me.z - pz, d = Math.hypot(ddx, ddz);
    if (d < RAD) {
      if (d > 1e-5) { S.me.x = px + (ddx / d) * RAD; S.me.z = pz + (ddz / d) * RAD; }
      else { S.me.x += 0.01; }
    }
  }
}
function unstick() { // spawned inside something? hop to the nearest free cell
  if (!blocked(S.me.x, S.me.z)) return;
  const cx = Math.floor(S.me.x / CELL), cz = Math.floor(S.me.z / CELL);
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!cellBlocked(cx + dx, cz + dy)) { S.me.x = S.world.wx(cx + dx); S.me.z = S.world.wz(cz + dy); return; }
}

// ---------------------------------------------------------------- spectating
function showSpec(text) { $("specBar").classList.remove("hidden"); $("specText").textContent = text; }
function cycleSpec() { S.me.spec = (S.me.spec || 0) + 1; }
function specTarget() {
  const alive = [...S.players.values()].filter((p) => p.alive && !p.esc && S.roundPlayers.has(p.id));
  if (!alive.length) return null;
  return alive[(S.me.spec || 0) % alive.length];
}

// ---------------------------------------------------------------- HUD
let feedT = 0;
function feed(m) { if (!m) return; const d = document.createElement("div"); d.textContent = m; $("feed").appendChild(d); while ($("feed").children.length > 5) $("feed").firstChild.remove(); setTimeout(() => d.remove(), 6000); }
function updateObjective() {
  if (!S || !S.world.exit) { $("obj").textContent = ""; return; }
  const need = S.world.exit.o.n || [];
  $("obj").textContent = S.exitOpen ? "🚪 The way out is OPEN! Get there!" : need.length ? "Fix the way out: " + need.map((n) => (S.exitParts.has(n) ? "✅" : "⬜") + " " + ITEMS[n].name).join("  ") : "Find the way out!";
}
function updateHud() {
  if (!S) return;
  const it = S.me.held >= 0 ? S.items[S.me.held] : null;
  $("slot").innerHTML = it ? `<span style="color:${ITEMS[it.i].color}">${ITEMS[it.i].icon}</span> ${ITEMS[it.i].name}<small>G to drop</small>` : "<small>Hands empty</small>";
  $("noteCode").classList.toggle("hidden", !(it && it.i === "note"));
  $("noteCode").textContent = "The note says: " + S.code;
  // who's still in
  const ul = $("who"); ul.textContent = "";
  const rows = [{ n: "You", alive: S.me.alive, esc: S.me.esc, inR: S.me.inRound }];
  for (const p of S.players.values()) rows.push({ n: p.n, alive: p.alive, esc: p.esc, inR: S.roundPlayers.has(p.id) });
  if (rows.length > 1 || !S.opts.solo) for (const r of rows) { const li = document.createElement("li"); li.textContent = (r.esc ? "🏃 " : !r.inR ? "👀 " : r.alive ? "🟢 " : "⚙️ ") + r.n; if (!r.alive && r.inR) li.className = "out"; ul.appendChild(li); }
}
function showIntro() {
  S.introShown = true;
  const box = $("introText"); box.textContent = "";
  for (const line of S.intro) { const p = document.createElement("p"); p.textContent = line; box.appendChild(p); }
  $("introTitle").textContent = S.opts.name || "";
  $("introP").classList.remove("hidden");
  setTimeout(() => $("introP").classList.add("hidden"), 9000);
}

// ---------------------------------------------------------------- the loop
function loop() {
  if (!S) { rafOn = false; return; }
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  step(dt);
  renderer.render(scene, camera);
}
function step(dt) {
  if (!S) return;
  if (!S.world) { camera.position.set(0, 5, 10); camera.lookAt(0, 0, 0); return; }
  S.t += dt;
  const me = S.me, playing = S.ph === "play" && !S.ended;
  // me: walking
  let moving = 0, running = false;
  if (playing && me.alive && me.hidden < 0 && !me.esc && me.inRound && $("keypad").classList.contains("hidden")) {
    let ix = 0, iz = 0;
    if (keys.has("w") || keys.has("arrowup")) iz -= 1; if (keys.has("s") || keys.has("arrowdown")) iz += 1;
    if (keys.has("a") || keys.has("arrowleft")) ix -= 1; if (keys.has("d") || keys.has("arrowright")) ix += 1;
    ix += touch.mx; iz += touch.mz;
    const len = Math.hypot(ix, iz);
    if (len > 0.1) {
      ix /= Math.max(1, len); iz /= Math.max(1, len);
      running = (keys.has("shift") || touch.run) && me.stamina > 0.05 && iz < 0.2;
      const sp = running ? RUN : WALK, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
      const vx = (ix * c + iz * s) * sp, vz = (-ix * s + iz * c) * sp;
      me.x += vx * dt; collide(); me.z += vz * dt; collide();
      moving = Math.min(1, len) * sp;
    }
    me.stamina = running ? Math.max(0, me.stamina - dt * 0.24) : Math.min(1, me.stamina + dt * (moving ? 0.1 : 0.18));
    me.bob += dt * moving * 2.2;
    me.stepT -= dt * moving;
    if (me.stepT <= 0 && moving > 0) { me.stepT = 1.9; sfx.step(running); }
    // walked through the open gate?
    if (S.exitOpen && S.world.exit && Math.hypot(S.world.wx(S.world.exit.x) - me.x, S.world.wz(S.world.exit.y) - me.z) < 1.3 && !me.escReq) {
      me.escReq = true; setTimeout(() => { if (S) S.me.escReq = false; }, 1500);
      const o = { a: "esc" }; amHost() ? handleRq(S.myId, o) : send({ k: "rq", ...o });
    }
  }
  $("stam").style.width = me.stamina * 100 + "%";
  // others: smooth toward their reported spot
  for (const p of S.players.values()) {
    p.x += (p.tx - p.x) * Math.min(1, dt * 10); p.z += (p.tz - p.z) * Math.min(1, dt * 10);
    if (!p.g) continue;
    const inR = S.ph !== "lobby" && S.roundPlayers.has(p.id);
    p.g.visible = inR && p.alive && !p.esc && p.a !== "h";
    p.g.position.set(p.x, 0, p.z); p.g.rotation.y = p.yaw + Math.PI;
    const sp = p.a === "r" ? 5.5 : p.a === "w" ? 3.2 : 0;
    animateAvatar(p.g, dt, true, sp);
    if (p.heldKey !== p.c) { // the item in their hand
      p.heldKey = p.c;
      const L = p.g.userData.limbs;
      if (p.item3d) { p.item3d.parent && p.item3d.parent.remove(p.item3d); p.item3d = null; }
      if (p.c && ITEMS[p.c] && L && L.armR) { p.item3d = makeItemMesh(p.c); p.item3d.scale.setScalar(2.4); p.item3d.position.set(0, -1.05, 0.25); L.armR.add(p.item3d); }
    }
  }
  // the Tinker
  const tk = S.tk;
  if (amHost() && S.brain && playing) {
    const r = S.brain.update(dt, brainPlayers());
    tk.x = S.brain.x; tk.z = S.brain.z; tk.yaw = S.brain.yaw; tk.m = S.brain.mode;
    if (r.caught) hostSend({ k: "cg", rt: S.rt, id: r.caught });
    S.vSendT -= dt;
    if (S.vSendT <= 0) { S.vSendT = 0.12; send({ k: "v", x: r2(tk.x), z: r2(tk.z), y: r2(tk.yaw), m: tk.m }); }
  } else if (!amHost()) {
    tk.x += (tk.tx - tk.x) * Math.min(1, dt * 8); tk.z += (tk.tz - tk.z) * Math.min(1, dt * 8);
  }
  const tkSpeed = tk.m === "chase" ? 4.3 : tk.m === "sleep" || tk.m === "stun" ? 0 : 2.4;
  S.tinker.position.set(tk.x, 0, tk.z); S.tinker.rotation.y = tk.yaw;
  animateTinker(S.tinker, dt, tkSpeed, tk.m);
  // public lobbies: the host counts down and starts by itself
  if (S.ph === "lobby" && S.opts.publicKey && amHost() && S.myId) {
    S.cntSend -= dt;
    if (S.cntSend <= 0) {
      S.cntSend = 1;
      if (!S.cnt) S.cnt = 16;
      S.cnt--; send({ k: "cnt", s: S.cnt }); updateLobby();
      if (S.cnt <= 0) { S.cnt = 0; lobbyStart(); }
    }
  }
  if (S.ended && amHost() && !S.opts.solo && S.opts.publicKey && performance.now() - S.ended.at > 8000) backToLobby();
  // camera
  if (S.jump > 0) { // caught: the Tinker's face fills the screen
    S.jump -= dt;
    const hx = tk.x + Math.sin(tk.yaw) * 0.75, hz = tk.z + Math.cos(tk.yaw) * 0.75;
    camera.position.set(hx + (Math.random() - 0.5) * 0.08, 2.5 + (Math.random() - 0.5) * 0.08, hz);
    camera.lookAt(tk.x, 2.55, tk.z);
    if (S.jump <= 0) { $("jumpFx").classList.add("hidden"); showSpec("The Tinker wound you up! Watching your friends... (click to switch)"); }
  } else if (me.alive && me.inRound && !me.esc && S.ph !== "lobby") {
    camera.position.set(me.x, EYE + (me.hidden >= 0 ? 0 : Math.sin(me.bob) * 0.04), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0, "YXZ");
  } else if (S.ph === "lobby") { // the lobby: a slow look around the map from above
    const cx = S.world.W * CELL / 2, cz = S.world.H * CELL / 2, R = Math.max(S.world.W, S.world.H) * CELL * 0.45;
    camera.position.set(cx + Math.sin(S.t * 0.08) * R, 26, cz + Math.cos(S.t * 0.08) * R); camera.lookAt(cx, 0, cz);
  } else { // watching someone
    const p = specTarget();
    if (p) { const bx = p.x + Math.sin(p.yaw) * 3.2, bz = p.z + Math.cos(p.yaw) * 3.2; camera.position.lerp(new THREE.Vector3(bx, 2.8, bz), Math.min(1, dt * 4)); camera.lookAt(p.x, 1.4, p.z); $("specText").textContent = (S.me.esc ? "You escaped! " : S.me.inRound ? "Wound up! " : "") + "Watching " + p.n + " (click to switch)"; }
    else { camera.position.set(tk.x + 4, 7, tk.z + 4); camera.lookAt(tk.x, 1, tk.z); }
  }
  flash.visible = S.lightOn && me.alive && me.inRound && S.ph === "play";
  if (held3d) { held3d.visible = me.alive && me.hidden < 0; held3d.position.y = -0.3 + Math.sin(me.bob * 2) * 0.012; }
  // items bob + spin
  for (const it of S.items) if (it.mesh.visible) { it.mesh.rotation.y += dt * 1.2; it.mesh.position.y = 0.35 + Math.sin(S.t * 2 + it.idx) * 0.06; }
  S.world.update(dt, camera.position, tk.m === "sleep" ? null : tk, S.t);
  // send my state (10 a second)
  me.sendT -= dt;
  if (S.net && me.sendT <= 0 && S.myId) {
    me.sendT = 0.1;
    const a = !me.inRound ? "s" : me.esc ? "e" : !me.alive ? "d" : me.hidden >= 0 ? "h" : running ? "r" : moving ? "w" : "i";
    S.net.send({ t: "s", p: [r2(me.x), 0, r2(me.z)], r: r2(me.yaw), a, h: me.alive ? 100 : 0, c: me.held >= 0 && me.alive ? S.items[me.held].i : "", k: 0 });
  }
  // sounds: the ticking + chase
  const d = Math.hypot(tk.x - camera.position.x, tk.z - camera.position.z);
  const near = tk.m === "sleep" ? 0 : Math.max(0, 1 - d / 24);
  const ang = Math.atan2(tk.x - camera.position.x, tk.z - camera.position.z) - (me.yaw + Math.PI);
  loopsUpdate(dt, playing ? near : 0, -Math.sin(ang), playing && tk.m === "chase" && d < 22, tk.m === "chase");
  // HUD
  if (playing || S.ph === "end") {
    const t = me.alive ? target() : null;
    $("prompt").textContent = promptFor(t);
    $("cross").classList.toggle("on", !!t);
    const left = Math.ceil((S.wakeAt - performance.now()) / 1000);
    $("wake").textContent = playing && left > 0 ? "The Tinker wakes up in " + left + "..." : "";
    $("danger").style.opacity = playing && me.alive && tk.m === "chase" ? String(Math.max(0, 1 - d / 12) * 0.85) : "0";
  } else { $("prompt").textContent = ""; $("wake").textContent = ""; $("danger").style.opacity = "0"; }
  $("hud").classList.toggle("hidden", S.ph === "lobby");
}

// test hooks (the browser pane pauses requestAnimationFrame when hidden)
window.KH = window.KH || {};
window.KH.tick = (n, dt) => { for (let i = 0; i < (n || 1); i++) step(dt || 1 / 30); if (renderer) renderer.render(scene, camera); };
window.KH.keys = keys;
window.KH.interact = () => interact();
window.KH.target = () => target();
window.KH.tp = (x, z) => { if (S) { S.me.x = x; S.me.z = z; } };
window.KH.face = (yaw, pitch) => { if (S) { S.me.yaw = yaw; S.me.pitch = pitch || 0; } };
