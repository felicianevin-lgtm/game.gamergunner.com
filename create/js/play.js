// PLAY TEST for GunnerVerse Studio: runs a game (game.js) in the same 3D world. A blocky player with simple physics
// (gravity + pushing out of solid boxes), a third-person camera, cars you drive with E, and every behavior from
// assets.js BEHAVIORS: coins, checkpoints, lava, jump pads, spinners, moving platforms, doors, talking characters, finish.
// The player is three spheres stacked up (feet, middle, head); solid things are boxes (world.js worldBoxes).
// Screen GUI (gui.js) shows on top: buttons run their action (open / close a GUI, show / hide a part, look through a
// Security Camera...), the Developer Menu button asks for its code and then opens the dev menu (fly, super speed, super
// jump, no lava, teleport to the finish, collect every coin). Switch parts turn the part or GUI they point at on / off.
// SCRIPTS (scripts.js) run in a locked sandbox: each frame they get the player and what moved, and send back commands
// (applyScripts() below checks every one). Text they show goes through the chat word filter (filter.js).
// The player is your avatar from the home page (avatar.js).
// 🎞️ MY ANIMATIONS (obj.anims, keyanim.js) start by themselves: when the game starts, after some seconds, when a GUI
// button / the thing is clicked, touched or a player comes close, or from a script's me.play("name"). One at a time per thing.
// "While it moves" / "While it stands still" ones loop by themselves (a walk you animated yourself, with 🦴 bones) and
// take over from the 🎬 walk styles; any other animation that starts plays first, then they come back.
import * as THREE from "../vendor/three.module.js";
import { buildObject, worldBoxes, boundsBox } from "./world.js";
import { renderGui } from "./gui.js";
import { startScripts } from "./scripts.js";
import { filterText } from "./filter.js";
import { buildAvatar, animateAvatar, loadAvatar, avatarSize, cameraFit, avatarBody } from "./avatar.js";
import { fileUrl, updateMixers, clearMixers } from "./files.js";
import { animateThing, motionOf, withPlay } from "./motion.js";
import { playScare, scareSound, stopScare } from "./scare.js";
import { animAt, shiftPose, applyBones, animBones, sampleAnim, LOOPS } from "./keyanim.js";
import { sanitize, newObj } from "./game.js";
import { startOthers, nameTag } from "./others.js";
import { startingWeapons, weaponDef, heldModel, poseArm, shotModel, weaponFromObject, MAX_HELD } from "./weapons.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const D2R = Math.PI / 180;
let RADIUS = 0.6, SPHERES = [0.6, 1.5, 2.4]; // the player's body (heights above the feet); a big skin makes it bigger (avatarBody)

// opts = {onStop(again): again = true when the player pressed "Try again", output(kind, text): the studio's Output box,
//         live: the published game's id = play together with everyone else playing it (others.js),
//         server: {code, create} = a private server with friends instead of a public one}
export function startPlay(world, game, opts) {
  const { scene, camera } = world;
  const S = game.settings;
  world.setSky(S.sky);
  // The editor's objects come back when Play stops (editor.js rebuildAll).
  while (world.root.children.length) world.root.remove(world.root.children[0]);
  clearMixers();

  // ---------------------------------------------------------------- the things in the game
  function makeEnt(o) {
    const g = buildObject(o);
    g.visible = o.visible && !(o.scare && o.scare.hide); // (a hidden jump scare only shows when it jumps out)
    world.root.add(g);
    const e = { o, g, k: o.b.k, base: g.position.clone(), baseQ: g.quaternion.clone(), offset: new THREE.Vector3(), done: false, off: false, prevPos: g.position.clone(), prevQ: g.quaternion.clone() };
    e.moving = ["spin", "move", "door", "car"].includes(e.k);
    e.boxes = o.solid ? worldBoxes(o) : [];
    e.bounds = boundsBox(o);
    e.walker = typeof o.bump === "boolean" ? o.bump : o.type === "monster" || !!o.chase; // (walls stop it when it moves)
    if (e.walker) { e.vy = 0; e.home = g.position.clone(); }
    e.clip = !!(o.anim && o.type === "model"); // (an imported model playing its own animation)
    if (o.anims) { e.kas = o.anims.filter((a) => a.when !== "scare"); e.kaOwnWalk = e.kas.some((a) => LOOPS[a.when]); e.kLast = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; e.kBase = { s: g.scale.clone() }; }
    return e;
  }
  const isHeldWeapon = (o) => o.type === "weapon" && !(o.w && o.w.start === false); // (🎒 the player starts holding it: not in the world)
  const ents = game.objects.filter((o) => !isHeldWeapon(o)).map(makeEnt);
  // (switched off / hidden by a script: not shown, not solid, can't be touched)
  const solids = () => ents.filter((e) => e.boxes.length && !e.off && !(e.k === "coin" && e.done));
  let lowest = Math.min(0, ...game.objects.map((o) => o.pos[1]));

  // ---------------------------------------------------------------- the player
  const player = buildAvatar(loadAvatar());
  scene.add(player);
  const spawnEnt = ents.find((e) => e.k === "spawn");
  const spawnAt = spawnEnt ? new THREE.Vector3(spawnEnt.o.pos[0], spawnEnt.o.pos[1] + spawnEnt.o.size[1] + 0.2, spawnEnt.o.pos[2]) : new THREE.Vector3(0, 6, 0);
  let checkpoint = spawnAt.clone();
  const pos = spawnAt.clone(), vel = new THREE.Vector3();
  let grounded = false, groundEnt = null, facing = spawnEnt ? spawnEnt.o.rot[1] * D2R : 0;
  // (camera behind the player; a big avatar (huge cosmetics, a giant skin) makes it back up so you see all of you)
  const mySize = avatarSize(player), myBody = avatarBody(mySize);
  RADIUS = myBody.r; SPHERES = myBody.spheres;
  const fit = cameraFit(mySize, camera.fov, 14, player.userData.headY);
  let camYaw = facing, camPitch = 0.35, camDist = fit.dist;
  let coins = 0, time = 0, won = false, lost = false, driving = null, msgTimer = 0, viewCam = null;
  const mods = { speed: false, jump: false, gravity: false, fly: false, god: false }; // (GUI buttons + dev menu)
  const sc = { speed: 1, jump: 1, frozen: false, health: 100, showHealth: false }; // (set by scripts)
  let totalCoins = ents.filter((e) => e.k === "coin").reduce((n, e) => n + (Number(e.o.b.points) || 1), 0);

  // ---------------------------------------------------------------- input
  const keys = new Set();
  let inputOff = false; // (the studio's Scene view while playing: the keys and mouse are for the studio camera)
  const onKey = (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return; // (typing the dev menu code)
    if (inputOff) { keys.clear(); return; }
    const k = e.key.toLowerCase();
    if (e.type === "keydown") {
      if (e.key === "Escape") { stop(); return; }
      if (k === "e" && !e.repeat) toggleCar();
      if (k === "q") attack();
      if (/^[1-6]$/.test(k) && !e.repeat && arms[+k - 1]) holdWeapon(+k - 1);
      if (host && wantKeys && !e.repeat) host.event("key", k === " " ? "space" : k);
      if (["w", "a", "s", "d", " ", "arrowleft", "arrowright", "arrowup", "arrowdown", "shift"].includes(k)) e.preventDefault();
      keys.add(k);
    } else { keys.delete(k); if (host && wantKeys) host.event("keyup", k === " " ? "space" : k); }
  };
  let drag = null;
  const canvas = world.renderer.domElement;
  let press = null;
  const mouse = { x: 50, y: 50, down: false };
  const mousePct = (e) => { const r = canvas.getBoundingClientRect(); return [r3(((e.clientX - r.left) / Math.max(1, r.width)) * 100), r3(((e.clientY - r.top) / Math.max(1, r.height)) * 100)]; };
  const onDown = (e) => {
    if (inputOff) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; press = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    const m = mousePct(e); mouse.x = m[0]; mouse.y = m[1]; mouse.down = true; if (host && wantMouse) host.event("mdown", "", m);
  };
  const onMove = (e) => {
    if (inputOff) return;
    if (wantMouse && e.target === canvas) { const m = mousePct(e); mouse.x = m[0]; mouse.y = m[1]; }
    if (!drag || e.pointerId !== drag.id) return; // (a finger on the joystick doesn't turn the camera)
    camYaw -= (e.clientX - drag.x) * 0.006; camPitch = Math.max(-0.2, Math.min(1.3, camPitch + (e.clientY - drag.y) * 0.005));
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onUp = (e) => {
    if (mouse.down) { mouse.down = false; if (host && wantMouse) host.event("mup", "", mousePct(e)); }
    if (inputOff) { drag = null; press = null; return; }
    if (drag && e.pointerId === drag.id) drag = null;
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) clickWorld(e.clientX, e.clientY);
    press = null;
  };
  // Clicking a part in the game: Switches and scripts with onClick.
  const pick = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function clickWorld(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    pick.setFromCamera(ndc, camera);
    for (const h of pick.intersectObjects(world.root.children, true)) {
      let p = h.object; while (p && !p.userData.id) p = p.parent;
      const e = p && entById.get(p.userData.id);
      if (!e || e.off || !e.g.visible) continue;
      if (h.distance > 80) break;
      const used = (e.k === "switch" && e.o.b.how !== "touch") || wantClick.has(e.o.id);
      if (e.k === "switch" && e.o.b.how !== "touch") flip(e);
      if (wantClick.has(e.o.id) && host) host.event("click", e.o.id);
      kaFire(e, "click");
      if (!used) attack(); // (clicking anything else uses your weapon)
      return;
    }
    attack();
  }
  const onWheel = (e) => { if (inputOff) return; camDist = Math.max(5, Math.min(Math.max(40, fit.dist * 2), camDist + e.deltaY * 0.02 * Math.max(1, fit.dist / 14))); e.preventDefault(); };
  window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKey);
  canvas.addEventListener("pointerdown", onDown); window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  const blur = () => keys.clear();
  window.addEventListener("blur", blur);
  $("btnStop").onclick = stop;
  $("hud").classList.remove("hidden");
  const touchUI = (navigator.maxTouchPoints > 0 || "ontouchstart" in window) ? addTouchControls(keys, toggleCar) : null;
  if (touchUI) $("hudHelp").textContent = "Left stick: move · Jump · drag the screen to look";
  const guiLayer = document.createElement("div");
  guiLayer.className = "gui-layer in-play" + (touchUI ? " touch-on" : "");
  $("hud").appendChild(guiLayer);
  const gui = game.gui || [];
  const guiById = new Map(gui.map((g) => [g.id, g]));
  let guiDirty = true;
  function drawGui() { guiDirty = false; renderGui(guiLayer, gui, { onClick: (g, el, ev) => guiClick(g, el, ev), fileUrl }); }
  let devPanel = null;

  function toggle(key, onText, offText) { mods[key] = !mods[key]; showMsg(mods[key] ? onText : offText, 1.4); beep(mods[key] ? 660 : 330, 0.12, "triangle"); refreshDev(); }
  // Turn a part or a GUI thing on / off (Switches, buttons, scripts).
  function setOn(id, on) {
    const g = guiById.get(id);
    if (g) { if (g.visible !== on) { g.visible = on; guiDirty = true; if (host) host.event("vis", id, on); } return; }
    const e = entById.get(id);
    if (!e) return;
    e.off = !on; e.g.visible = on && e.o.visible;
    if (e === viewCam && !on) lookThrough(null);
    if (host) host.event("vis", id, on);
  }
  function isOn(id) { const g = guiById.get(id); if (g) return g.visible; const e = entById.get(id); return !!e && !e.off; }
  function flip(e) { const t = e.o.b.target; if (!t || !isKnown(t)) { showMsg("This switch isn't hooked up to anything yet", 1.6); return; } setOn(t, !isOn(t)); beep(520, 0.08, "square", 300); }
  const isKnown = (id) => guiById.has(id) || entById.has(id);
  function guiClick(g, el, ev) {
    canvas.focus();
    if (g.kind === "frame") { if (ev && ev.target && ev.target.dataset.close) { setOn(g.id, false); beep(400, 0.06, "square"); } else if (host) host.event("click", g.id); return; } // (panels: onClick scripts work too)
    if (host) host.event("click", g.id);
    if (g.kind === "button") for (const e of ents) if (e.kas && !e.off) for (const a of e.kas) if (a.when === "button" && a.btn === g.id) kaStart(e, a);
    if (g.kind === "button") {
      if (g.action === "message") showMsg(g.message || "Hello!", 2.2);
      else if (g.action === "spawn") respawn("Back to the checkpoint!");
      else if (g.action === "speed") toggle("speed", "Super speed ON!", "Super speed off");
      else if (g.action === "jump") toggle("jump", "Super jump ON!", "Super jump off");
      else if (g.action === "gravity") toggle("gravity", "Low gravity ON!", "Low gravity off");
      else if (g.action === "gui" || g.action === "part") { if (g.target && isKnown(g.target)) { setOn(g.target, !isOn(g.target)); beep(520, 0.06, "square"); } }
      else if (g.action === "camera") { const e = entById.get(g.target); if (e) lookThrough(viewCam === e ? null : e); }
    } else if (g.kind === "devmenu") openDev(g, el);
  }
  // Security cameras: the view jumps to the camera until you click again (or a script says camera.reset()).
  function lookThrough(e) {
    viewCam = e && !e.off ? e : null;
    $("hud").classList.toggle("cam-view", !!viewCam);
    $("camName").textContent = viewCam ? "📹 " + viewCam.o.name : "";
    beep(viewCam ? 900 : 500, 0.05, "square");
  }
  // The Developer Menu: first the code, then the powers. It opens next to its button.
  function openDev(g, el) {
    if (devPanel) { devPanel.remove(); devPanel = null; return; }
    devPanel = document.createElement("div");
    devPanel.className = "dev-panel";
    const r = el.getBoundingClientRect(), hr = $("hud").getBoundingClientRect();
    devPanel.style.left = Math.min(Math.max(8, r.left - hr.left + r.width / 2 - 100), hr.width - 216) + "px";
    devPanel.style.top = (r.bottom - hr.top + 280 > hr.height ? Math.max(8, r.top - hr.top - 288) : r.bottom - hr.top + 6) + "px";
    $("hud").appendChild(devPanel);
    if (devPanel.unlocked || g.unlocked) return refreshDev(g);
    devPanel.innerHTML = '<b>🛠 Developer Menu</b><p>Type the code:</p><form><input maxlength="12" autocomplete="off" inputmode="text" aria-label="Code"><button type="submit">Open</button></form><p class="dev-err"></p>';
    const input = devPanel.querySelector("input");
    input.focus();
    devPanel.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      if (input.value.trim() === g.code) { g.unlocked = true; beep(880, 0.15, "triangle", 1320); refreshDev(g); }
      else { devPanel.querySelector(".dev-err").textContent = "Wrong code!"; input.value = ""; beep(160, 0.25, "sawtooth"); }
    };
  }
  function refreshDev(g) {
    if (!devPanel || !devPanel.isConnected) return;
    if (g === undefined && !devPanel.querySelector("[data-dev]")) return;
    const b = (k, label) => '<button type="button" data-dev="' + k + '" class="' + (mods[k] ? "on" : "") + '">' + label + (k in mods ? (mods[k] ? " ✓" : "") : "") + "</button>";
    devPanel.innerHTML = '<b>🛠 Developer Menu</b>' + b("fly", "🕊 Fly") + b("speed", "⚡ Super speed") + b("jump", "🦘 Super jump") + b("god", "🛡 No lava") +
      b("finish", "🏁 Teleport to finish") + b("coins", "🪙 Collect all coins") + '<button type="button" data-dev="close" class="close">Close</button>';
    devPanel.querySelectorAll("[data-dev]").forEach((x) => (x.onclick = () => {
      const k = x.dataset.dev;
      if (k === "close") { devPanel.remove(); devPanel = null; canvas.focus(); return; }
      if (k === "fly") { if (driving) leaveCar(); toggle("fly", "Flying! Space = up, Shift = down", "Fly off"); }
      else if (k === "speed") toggle("speed", "Super speed ON!", "Super speed off");
      else if (k === "jump") toggle("jump", "Super jump ON!", "Super jump off");
      else if (k === "god") toggle("god", "No lava: you can't get hurt!", "Lava hurts again");
      else if (k === "finish") {
        const f = ents.find((e) => e.k === "finish");
        if (!f) { showMsg("This game has no Finish Line", 1.6); return; }
        if (driving) leaveCar();
        pos.set(f.bounds.c.x, f.o.pos[1] + 0.2, f.bounds.c.z); vel.set(0, 0, 0);
      } else if (k === "coins") {
        let n = 0;
        for (const e of ents) if (e.k === "coin" && !e.done) { e.done = true; e.g.visible = false; coins += Number(e.o.b.points) || 1; n++; }
        showMsg(n ? "Got " + n + " coin" + (n === 1 ? "" : "s") + "!" : "No coins left", 1.6); beep(990, 0.2, "square", 1500);
      }
      refreshDev();
    }));
  }
  canvas.focus();
  showMsg(game.name, 2);
  $("hud").insertAdjacentHTML("beforeend", '<div class="cam-overlay"><span id="camName"></span><small>Click the button again to go back</small></div>' +
    '<div class="end-box hidden" id="endBox"><b id="endText"></b><button type="button" class="play" id="btnAgain">↻ Try again</button></div>');
  $("btnAgain").onclick = () => stop(true);

  // ---------------------------------------------------------------- sounds (tiny beeps, no files)
  let ac = null;
  function beep(freq, len, type, slide) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || "square"; o.frequency.value = freq;
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, ac.currentTime + len);
      g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + len);
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + len);
    } catch {}
  }

  // Sounds scripts can play (no files: all made with beeps and noise).
  let soundsThisSec = 0, soundSec = -1;
  function noise(len, freq, vol) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const n = ac.createBufferSource(), buf = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      n.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq;
      const g = ac.createGain(); g.gain.value = vol || 0.2;
      n.connect(f); f.connect(g); g.connect(ac.destination); n.start();
    } catch {}
  }
  function sound(name) {
    const sec = Math.floor(time);
    if (sec !== soundSec) { soundSec = sec; soundsThisSec = 0; }
    if (++soundsThisSec > 8) return;
    const later = (ms, f) => setTimeout(() => running && f(), ms);
    if (name === "coin") beep(990, 0.12, "square", 1500);
    else if (name === "jump") beep(330, 0.25, "triangle", 900);
    else if (name === "boom") { noise(0.7, 400, 0.35); beep(90, 0.5, "sine", 40); }
    else if (name === "door") { beep(140, 0.35, "sawtooth", 90); later(250, () => beep(220, 0.15, "square", 180)); }
    else if (name === "alarm") for (let i = 0; i < 4; i++) later(i * 300, () => beep(i % 2 ? 660 : 880, 0.25, "square"));
    else if (name === "scream") { noise(1.1, 3000, 0.3); beep(1400, 1.0, "sawtooth", 300); beep(1180, 1.0, "square", 250); }
    else if (name === "win") [523, 659, 784, 1046].forEach((f, i) => later(i * 130, () => beep(f, 0.2, "square")));
    else if (name === "lose") [392, 330, 262, 196].forEach((f, i) => later(i * 180, () => beep(f, 0.3, "triangle")));
    else if (name === "click") beep(1200, 0.03, "square");
    else beep(660, 0.12, "square");
  }

  function showMsg(text, secs) { $("hudMsg").textContent = text; $("hudMsg").classList.add("show"); msgTimer = secs || 1.6; }
  function respawn(why) {
    if (driving) leaveCar();
    pos.copy(checkpoint); vel.set(0, 0, 0);
    showMsg(why || "Oof!", 1.2);
    beep(220, 0.35, "sawtooth", 80);
  }

  // ---------------------------------------------------------------- cars
  function toggleCar() {
    if (driving) { leaveCar(); return; }
    let best = null, bd = 7;
    for (const e of ents) if (e.k === "car") { const d = e.bounds.c.distanceTo(pos); if (d < bd + Math.max(e.o.size[0], e.o.size[2]) / 2) { bd = d; best = e; } }
    if (!best) return;
    driving = best;
    best.speed = 0; best.vy = 0;
    best.yaw = best.g.rotation.y;
    player.visible = false;
    camDist = Math.max(camDist, 16);
    $("hudHelp").textContent = "W / S drive · A / D steer · Space brake · E: get out · Esc: stop";
  }
  function leaveCar() {
    const e = driving; driving = null;
    const side = new THREE.Vector3(Math.cos(e.yaw), 0, -Math.sin(e.yaw)).multiplyScalar(e.o.size[0] / 2 + 1.5);
    pos.copy(e.g.position).add(side); pos.y += 1; vel.set(0, 0, 0);
    player.visible = true;
    $("hudHelp").textContent = "W A S D move · Space jump · drag or arrows to look · E: car · Esc: stop";
  }

  // ---------------------------------------------------------------- collision
  const _p = new THREE.Vector3(), _p2 = new THREE.Vector3(), _local = new THREE.Vector3(), _iq = new THREE.Quaternion(), _n = new THREE.Vector3();
  // Push a sphere out of a box. Returns the push (world) or null.
  function pushOut(center, r, b) {
    _iq.copy(b.q).invert();
    _local.copy(center).sub(b.c).applyQuaternion(_iq);
    const cx = Math.max(-b.h.x, Math.min(b.h.x, _local.x)), cy = Math.max(-b.h.y, Math.min(b.h.y, _local.y)), cz = Math.max(-b.h.z, Math.min(b.h.z, _local.z));
    let dx = _local.x - cx, dy = _local.y - cy, dz = _local.z - cz;
    let d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r * r) return null;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2), k = (r - d) / d;
      return _n.set(dx * k, dy * k, dz * k).applyQuaternion(b.q).clone();
    }
    // the center is inside the box: leave by the closest face
    const ox = b.h.x - Math.abs(_local.x), oy = b.h.y - Math.abs(_local.y), oz = b.h.z - Math.abs(_local.z);
    if (oy <= ox && oy <= oz) _n.set(0, Math.sign(_local.y || 1) * (oy + r), 0);
    else if (ox <= oz) _n.set(Math.sign(_local.x || 1) * (ox + r), 0, 0);
    else _n.set(0, 0, Math.sign(_local.z || 1) * (oz + r));
    return _n.applyQuaternion(b.q).clone();
  }
  function touches(b, extra) { // does the player (or the car they're driving) touch box b?
    if (driving) {
      const e = driving, r = carRadius(e), half = e.o.size[2] * 0.28;
      const fwd = _n.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)).clone();
      for (const sgn of [1, -1]) if (pushOut(_p.copy(e.g.position).addScaledVector(fwd, half * sgn).setY(e.g.position.y + r), r + (extra || 0) + 0.3, b)) return true;
      return false;
    }
    for (const h of SPHERES) if (pushOut(_p.set(pos.x, pos.y + h, pos.z), RADIUS + (extra || 0), b)) return true;
    return false;
  }
  function carRadius(e) { return e.o.type === "dirtbike" ? e.o.size[1] * 0.32 : Math.min(e.o.size[0], e.o.size[1] * 1.4) * 0.42; } // (thin bikes get balls as big as their wheels, so they climb curbs)
  function collidePlayer() {
    grounded = false; groundEnt = null;
    for (let pass = 0; pass < 3; pass++) {
      let any = false;
      for (const e of solids()) {
        if (e === driving) continue;
        if (e.bounds.c.distanceToSquared(pos) > (e.bounds.h.length() + 4) ** 2) continue;
        for (const b of e.boxes) {
          for (const h of SPHERES) {
            const push = pushOut(_p.set(pos.x, pos.y + h, pos.z), RADIUS, b);
            if (!push) continue;
            any = true;
            const len = push.length(), ny = push.y / (len || 1);
            if (ny > 0.55) { grounded = true; groundEnt = e; if (vel.y < 0) vel.y = 0; pos.y += push.y; pos.x += push.x * 0.2; pos.z += push.z * 0.2; }
            else { pos.add(push); if (ny < -0.6 && vel.y > 0) vel.y = 0; }
          }
        }
      }
      if (!any) break;
    }
  }

  // ---------------------------------------------------------------- the loop
  const camTarget = new THREE.Vector3(), camDir = new THREE.Vector3(), camRay = new THREE.Raycaster(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const entById = new Map(ents.map((e) => [e.o.id, e]));
  function update(dt) {
    if (!running) return;
    if (!won && !lost) time += dt;
    // moving things first (so riders move with them); things scripts move count too
    for (const e of ents) if (e.moving || e.scripted) { e.prevPos.copy(e.g.position); e.prevQ.copy(e.g.quaternion); }
    applyScripts();
    for (const e of ents) if (e.o.chase && !e.off && e !== driving && !(e.frozenT > time)) chaseStep(e, dt);
    for (const e of ents) if (e.walker && !e.off && e !== driving) stepWalker(e, dt);
    checkScares();
    for (const e of ents) {
      if (!e.moving || e === driving) continue;
      const b = e.o.b;
      if (e.k === "spin") e.g.quaternion.copy(e.baseQ).premultiply(q.setFromAxisAngle(Y, (time * (Number(b.speed) || 0)) * D2R));
      else if (e.k === "move") {
        const dist = Math.max(0.1, Number(b.distance) || 0), w = 2 * (Number(b.speed) || 0) / dist;
        const off = Math.sin(time * w) * dist / 2;
        e.g.position.copy(e.base); e.g.position[b.axis || "x"] += off;
      } else if (e.k === "door") {
        const near = e.bounds.c.distanceTo(_p.set(pos.x, pos.y + 1.5, pos.z)) < 7 + e.o.size[0] / 2;
        e.offset.y += ((near ? e.o.size[1] * 0.95 : 0) - e.offset.y) * Math.min(1, dt * 5);
        e.g.position.copy(e.base).add(e.offset);
      }
      if (e.k !== "car") refreshBoxes(e);
    }
    stepKeyAnims(dt);
    // ride along on whatever we stand on
    if (groundEnt && (groundEnt.moving || groundEnt.scripted) && !driving) {
      const e = groundEnt;
      const dq = e.g.quaternion.clone().multiply(e.prevQ.clone().invert());
      const rel = pos.clone().sub(e.prevPos).applyQuaternion(dq);
      pos.copy(e.g.position).add(rel);
      facing += Math.atan2(2 * (dq.w * dq.y + dq.x * dq.z), 1 - 2 * (dq.y * dq.y + dq.x * dq.x)) || 0;
    }
    if (keys.has("arrowleft")) camYaw += dt * 2.2; if (keys.has("arrowright")) camYaw -= dt * 2.2;
    if (keys.has("arrowup")) camPitch = Math.min(1.3, camPitch + dt * 1.2); if (keys.has("arrowdown")) camPitch = Math.max(-0.2, camPitch - dt * 1.2);

    if (driving) driveCar(dt);
    else {
      const steps = dt > 1 / 45 ? 2 : 1, h = dt / steps;
      for (let i = 0; i < steps; i++) movePlayer(h);
    }
    if ((driving ? driving.g.position.y : pos.y) < lowest - 60) respawn("You fell!");

    // touching things (on foot or in a car)
    for (const e of ents) {
      if (e.done || e === driving || e.off) continue;
      const b = e.o.b;
      const hurts = e.k === "lava" || ((e.k === "spin" || e.k === "move") && b.hurts);
      if (!hurts && !["coin", "checkpoint", "finish", "jump"].includes(e.k)) continue;
      if (e.bounds.c.distanceToSquared(pos) > (e.bounds.h.length() + 4) ** 2) continue;
      const box = e.k === "spin" && e.boxes.length ? e.boxes[0] : e.bounds;
      if (!touches(box, 0.12)) continue;
      if (hurts) { if (mods.god || won || lost) continue; respawn("Ouch! Back to the checkpoint"); break; }
      if (e.k === "coin") { e.done = true; e.g.visible = false; coins += Number(b.points) || 1; beep(990, 0.12, "square", 1500); }
      else if (e.k === "jump") { if (driving) driving.vy = Math.max(driving.vy || 0, Number(b.power) || 30); else { vel.y = Number(b.power) || 30; grounded = false; } beep(330, 0.25, "triangle", 900); }
      else if (e.k === "checkpoint") { const cp = new THREE.Vector3(e.o.pos[0], e.o.pos[1] + e.o.size[1] + 0.2, e.o.pos[2]); if (cp.distanceTo(checkpoint) > 0.5) { checkpoint.copy(cp); showMsg("Checkpoint!"); beep(660, 0.2, "triangle", 990); } }
      else if (e.k === "finish" && !won && !lost) { won = true; showMsg((b.message || "You win!") + "\n" + fmt(time) + (totalCoins ? "  ·  🪙 " + coins + " / " + totalCoins : ""), 999); beep(523, 0.15, "square"); setTimeout(() => beep(784, 0.3, "square"), 150); }
    }
    // Animations (motion.js): monsters and anything with Animation settings move their legs and arms. "Walk when it moves"
    // watches how fast the thing really goes (a script moving it, a moving platform...) and walks faster when it's faster.
    for (const e of ents) {
      if (e.kas && (e.kaOwnWalk || (e.ka && e.ka.bones))) continue; // (its own animations move it: keyanim.js)
      const mo = withPlay(motionOf(e.o), e.play), inner = e.g.userData.inner;
      if (!mo || !inner) continue;
      if (!e.lastP) e.lastP = e.g.position.clone();
      const v = Math.hypot(e.g.position.x - e.lastP.x, e.g.position.z - e.lastP.z) / Math.max(dt, 1e-3); e.lastP.copy(e.g.position);
      e.walkAmt = (e.walkAmt || 0) + (Math.min(1, v / Math.max(1, e.o.size[1] * 0.5)) - (e.walkAmt || 0)) * Math.min(1, dt * 6);
      inner.userData.mixing = e.clip; // (the model's own animation moves its bones)
      animateThing(inner, e.o.size[1], time + (e.base.x % 7), e.walkAmt, mo);
    }
    // spinning coins
    for (const e of ents) if (e.k === "coin" && !e.done && !e.scripted) e.g.quaternion.copy(e.baseQ).premultiply(q.setFromAxisAngle(Y, time * 2.5));
    // touch Switches + parts whose scripts wait for a touch (they fire once each time you step on)
    for (const e of ents) {
      if (!(e.k === "switch" && e.o.b.how === "touch") && !wantTouch.has(e.o.id) && !(e.o.scare && e.o.scare.when === "touch") && !(e.kas && e.kas.some((a) => a.when === "touch"))) continue;
      const now = !e.off && e.bounds.c.distanceToSquared(pos) < (e.bounds.h.length() + 4) ** 2 && touches(e.bounds, 0.15);
      if (now && !e.touching) { if (e.k === "switch" && e.o.b.how === "touch") flip(e); if (host && wantTouch.has(e.o.id)) host.event("touch", e.o.id); }
      if (!now && e.touching && host && wantTouch.has(e.o.id)) host.event("untouch", e.o.id);
      if (now && !e.touching && e.o.scare && e.o.scare.when === "touch") scareFrom(e);
      if (now && !e.touching) kaFire(e, "touch");
      e.touching = now;
    }
    stepArms(dt);
    stepBodies(dt);
    if (host) host.tick(dt, { x: r3(pos.x), y: r3(pos.y), z: r3(pos.z), ry: r3(facing / D2R), coins, health: sc.health }, movedList(), wantMouse ? { ms: [mouse.x, mouse.y, mouse.down ? 1 : 0] } : null);
    updateMixers(dt);
    if (guiDirty) drawGui();

    // the avatar + camera
    player.position.copy(pos); player.rotation.y = facing;
    animateAvatar(player, dt, grounded, Math.hypot(vel.x, vel.z));
    if (held && !driving) poseArm(player.userData.limbs.armR, held.def.kind, armT);
    if (others) { others.update(dt); $("hudPeople").textContent = (others.code ? "🔒 Private " + others.code + " · " : "") + "👥 " + others.count; }
    const camEnt = scam.follow && entById.get(scam.follow);
    const follow = camEnt && !camEnt.off ? camEnt.g.position : driving ? driving.g.position : pos;
    camTarget.copy(follow); camTarget.y += driving ? 2 : fit.up;
    if (driving) camYaw += angleDiff(camYaw, driving.yaw) * Math.min(1, dt * 2);
    // camera behind the player, pulled in front of any wall in between
    camDir.set(Math.sin(camYaw) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(camYaw) * Math.cos(camPitch));
    let dist = camDist;
    camRay.set(camTarget, camDir); camRay.far = camDist;
    for (const h of camRay.intersectObjects(world.root.children, true)) {
      if (!h.object.visible || (h.object.material && h.object.material.transparent)) continue;
      let p = h.object; while (p && !p.userData.id) p = p.parent;
      const e = p && entById.get(p.userData.id);
      if (!e || !e.o.solid || !e.o.visible || e === driving) continue;
      dist = Math.max(1.5, h.distance - 0.4); break;
    }
    camera.position.copy(camTarget).addScaledVector(camDir, dist);
    camera.lookAt(camTarget);
    if (scam.p || scam.t) { // (a script put the camera somewhere / made it look at something)
      if (scam.p) camera.position.set(scam.p[0], scam.p[1], scam.p[2]);
      camera.lookAt(scam.t ? _p.set(scam.t[0], scam.t[1], scam.t[2]) : camTarget);
    }
    if (scam.shakeT > 0) { scam.shakeT -= dt; const k = scam.shake * Math.min(1, scam.shakeT * 4); camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; camera.position.z += (Math.random() - 0.5) * k; }
    if (viewCam) { // looking through a Security Camera: from just in front of its lens
      camera.quaternion.copy(viewCam.g.quaternion);
      camera.position.copy(viewCam.g.position).add(_p.set(0, viewCam.o.size[1] * 0.64, -viewCam.o.size[2] * 0.55).applyQuaternion(viewCam.g.quaternion));
    }
    world.follow(viewCam ? viewCam.g.position : follow);

    // HUD
    $("hudCoins").textContent = "🪙 " + coins + (totalCoins ? " / " + totalCoins : "");
    $("hudTime").textContent = "⏱ " + fmt(time);
    if (sc.showHealth) { const hp = $("hudHealth"); hp.classList.remove("hidden"); hp.textContent = "❤ " + Math.ceil(sc.health); hp.classList.toggle("low", sc.health <= 30); }
    if (msgTimer > 0 && (msgTimer -= dt) <= 0) $("hudMsg").classList.remove("show");
    drawBubbles();
  }

  function movePlayer(dt) {
    const free = !sc.frozen && !won && !lost;
    const f = free ? (keys.has("w") ? 1 : 0) - (keys.has("s") ? 1 : 0) : 0, s = free ? (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0) : 0;
    const want = new THREE.Vector3();
    if (f || s) {
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw); // camera forward on the ground
      want.set(fx * f - fz * s, 0, fz * f + fx * s).normalize().multiplyScalar(S.walk * (keys.has("shift") && !mods.fly ? 1.5 : 1) * (mods.speed ? 2.2 : 1) * sc.speed);
      facing += angleDiff(facing, Math.atan2(-want.x, -want.z)) * Math.min(1, dt * 12);
    }
    const acc = flungT > 0 ? 0.5 : grounded ? 12 : 4; // (just flung: you fly, steering barely works)
    vel.x += (want.x - vel.x) * Math.min(1, dt * acc); vel.z += (want.z - vel.z) * Math.min(1, dt * acc);
    if (mods.fly) { // flying: no gravity, Space up, Shift down
      const up = (keys.has(" ") ? 1 : 0) - (keys.has("shift") ? 1 : 0);
      vel.y += (up * S.walk * (mods.speed ? 2.2 : 1) - vel.y) * Math.min(1, dt * 8);
    } else {
      if (keys.has(" ") && grounded && free) { vel.y = S.jump * (mods.jump ? 1.7 : 1) * Math.sqrt(sc.jump); grounded = false; beep(440, 0.08, "square", 660); }
      vel.y -= S.gravity * (mods.gravity ? 0.35 : 1) * dt;
    }
    vel.y = Math.max(vel.y, -120);
    pos.addScaledVector(vel, dt);
    collidePlayer();
  }

  function driveCar(dt) {
    const e = driving, top = Number(e.o.b.speed) || 40;
    const f = (keys.has("w") ? 1 : 0) - (keys.has("s") ? 1 : 0), s = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0);
    if (keys.has(" ")) e.speed *= Math.pow(0.02, dt);
    else if (f) e.speed += f * (f * e.speed < 0 ? 60 : 28) * dt;
    else e.speed *= Math.pow(0.4, dt);
    e.speed = Math.max(-top * 0.4, Math.min(top, e.speed));
    e.yaw -= s * dt * 1.9 * Math.max(-1, Math.min(1, e.speed / 10));
    e.vy = (e.vy || 0) - S.gravity * dt;
    const fwd = new THREE.Vector3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
    const p = e.g.position;
    p.addScaledVector(fwd, e.speed * dt); p.y += e.vy * dt;
    // the car is two balls (front + back) that bump into solid things
    const r = carRadius(e), half = e.o.size[2] * 0.28;
    let onGround = false;
    for (let pass = 0; pass < 3; pass++) for (const sgn of [1, -1]) {
      const c = p.clone().addScaledVector(fwd, half * sgn); c.y += r;
      for (const o of solids()) {
        if (o === e || o.bounds.c.distanceToSquared(c) > (o.bounds.h.length() + r + 2) ** 2) continue;
        for (const b of o.boxes) {
          const push = pushOut(c, r, b);
          if (!push) continue;
          const ny = push.y / (push.length() || 1);
          if (ny > 0.5) { onGround = true; if (e.vy < 0) e.vy = 0; p.y += push.y; }
          else { p.x += push.x; p.z += push.z; e.speed *= 0.6; if (ny < -0.5 && e.vy > 0) e.vy = 0; }
          c.add(push);
        }
      }
    }
    if (onGround && Math.abs(e.speed) > 1) e.vy = Math.min(e.vy, 0);
    e.g.rotation.set(0, e.yaw, 0);
    if (e.o.type === "dirtbike") { // (bikes lean into turns)
      e.lean = (e.lean || 0) + (s * 0.4 * Math.min(1, Math.abs(e.speed) / 15) - (e.lean || 0)) * Math.min(1, dt * 6);
      e.g.rotation.z = -e.lean;
    }
    e.o.rot = [0, e.yaw / D2R, 0];
    refreshBoxes(e);
    pos.copy(p);
  }
  // WALKERS: monsters (and things with "Walls stop it" on) don't go through walls. A script's small moves (follow,
  // moveToward, forward...) become walking: the thing slides along walls, steps up low steps, falls with gravity and
  // stands on whatever is under it. Big jumps (moveTo far away) still teleport. Flying things skip gravity.
  // 👾 CHASERS (Properties > Monster, obj.chase): anything can hunt the player. It walks at them (walls stop it unless
  // "Walls stop it" is off), turns to face them, and each hit hurts and knocks them back. With a "starts chasing" distance
  // it waits until you come close, and gives up once you get far enough away.
  // ---- 👀 EYES: can it see the player? (in front of it, close enough, and no wall in between; right next to it, it feels you)
  const _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _siq = new THREE.Quaternion(), _eye = new THREE.Vector3(), _you = new THREE.Vector3();
  function segHitsBox(a, b, box) { // does the line a-b go through the (turned) box?
    _siq.copy(box.q).invert();
    _sa.copy(a).sub(box.c).applyQuaternion(_siq); _sb.copy(b).sub(box.c).applyQuaternion(_siq);
    let t0 = 0, t1 = 1;
    for (const k of ["x", "y", "z"]) {
      const s = _sa[k], dd = _sb[k] - s, h = box.h[k];
      if (Math.abs(dd) < 1e-9) { if (s < -h || s > h) return false; continue; }
      let ta = (-h - s) / dd, tb = (h - s) / dd; if (ta > tb) { const x = ta; ta = tb; tb = x; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return false;
    }
    return true;
  }
  function canSee(e) {
    const c = e.o.chase, p = e.g.position, h = e.o.size[1];
    const dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz);
    if (d > (c.r || 90)) return false;
    if (d < Math.max(4, Math.max(e.o.size[0], e.o.size[2]))) return true;
    const yaw = e.yawNow != null ? e.yawNow : e.o.rot[1] * D2R;
    if ((-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d < 0.42) return false; // (about 130° in front of it)
    _eye.set(p.x, p.y + Math.max(0.5, h * 0.85), p.z); _you.set(pos.x, pos.y + 2.2, pos.z);
    for (const o of solids()) {
      if (o === e || !o.o.visible || o.o.transp >= 50 || o.o.mat === "glass" || o.k === "coin") continue;
      for (const b of o.boxes) if (segHitsBox(_eye, _you, b)) return false;
    }
    return true;
  }

  // ---- 🗺️ THE WALKING MAP: a grid of where a walker fits, made from the walls around it (again when scripts change them)
  let navDirty = 1;
  const _rm = new THREE.Matrix4();
  function buildNav(e) {
    const p = e.g.position, sz = e.o.size;
    const r = Math.max(0.25, Math.min(6, Math.min(sz[0], sz[2]) * 0.45)) * 0.85, stepH = Math.max(0.5, sz[1] * 0.3);
    const lo = p.y + stepH, hi = p.y + Math.max(stepH + 0.5, Math.min(sz[1], 4)); // (only walls at its height count: floors and high ceilings don't)
    const obs = [];
    let x0 = Math.min(p.x, pos.x), x1 = Math.max(p.x, pos.x), z0 = Math.min(p.z, pos.z), z1 = Math.max(p.z, pos.z);
    for (const o of solids()) {
      if (o === e || o.moving || o.walker || o.k === "car" || o.k === "coin") continue;
      for (const b of o.boxes) {
        _rm.makeRotationFromQuaternion(b.q); const m = _rm.elements;
        const hx = Math.abs(m[0]) * b.h.x + Math.abs(m[4]) * b.h.y + Math.abs(m[8]) * b.h.z;
        const hy = Math.abs(m[1]) * b.h.x + Math.abs(m[5]) * b.h.y + Math.abs(m[9]) * b.h.z;
        const hz = Math.abs(m[2]) * b.h.x + Math.abs(m[6]) * b.h.y + Math.abs(m[10]) * b.h.z;
        if (b.c.y + hy <= lo || b.c.y - hy >= hi) continue;
        if (hx > 400 || hz > 400) continue; // (giant blocks: the ground, not a wall)
        obs.push([b.c.x - hx - r, b.c.x + hx + r, b.c.z - hz - r, b.c.z + hz + r]);
        x0 = Math.min(x0, b.c.x - hx); x1 = Math.max(x1, b.c.x + hx); z0 = Math.min(z0, b.c.z - hz); z1 = Math.max(z1, b.c.z + hz);
      }
    }
    x0 -= 6; z0 -= 6; x1 += 6; z1 += 6;
    let cs = Math.max(0.75, Math.min(2, r));
    while (((x1 - x0) / cs) * ((z1 - z0) / cs) > 90000) cs *= 1.25;
    const W = Math.ceil((x1 - x0) / cs), H = Math.ceil((z1 - z0) / cs), g = new Uint8Array(W * H);
    for (const [a, b, c2, d] of obs) {
      const i0 = Math.max(0, Math.ceil((a - x0) / cs - 0.5)), i1 = Math.min(W - 1, Math.floor((b - x0) / cs - 0.5));
      const j0 = Math.max(0, Math.ceil((c2 - z0) / cs - 0.5)), j1 = Math.min(H - 1, Math.floor((d - z0) / cs - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * W + i] = 1;
    }
    return { x0, z0, cs, W, H, g, ver: navDirty, at: time };
  }
  function navFor(e) {
    if (!e.nav || (e.nav.ver !== navDirty && time - e.nav.at > 0.8)) e.nav = buildNav(e);
    return e.nav;
  }
  const cellOf = (N, x, z) => [Math.max(0, Math.min(N.W - 1, Math.floor((x - N.x0) / N.cs))), Math.max(0, Math.min(N.H - 1, Math.floor((z - N.z0) / N.cs)))];
  const cellPos = (N, i, j) => [N.x0 + (i + 0.5) * N.cs, N.z0 + (j + 0.5) * N.cs];
  function nearestFree(N, i, j) { // (the closest open cell, if it's standing in a wall's edge)
    if (!N.g[j * N.W + i]) return [i, j];
    for (let rad = 1; rad < 8; rad++) for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < N.W && b < N.H && !N.g[b * N.W + a]) return [a, b];
    }
    return null;
  }
  function clearLine(N, ax, az, bx, bz) { // (can it walk straight from a to b?)
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (N.cs * 0.5));
    for (let k = 1; k <= n; k++) { const [i, j] = cellOf(N, ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (N.g[j * N.W + i]) return false; }
    return true;
  }
  // A* on the grid: the way from here to there around the walls, smoothed into a few straight walks
  function findPath(N, fx, fz, tx, tz) {
    const s = nearestFree(N, ...cellOf(N, fx, fz)), t = nearestFree(N, ...cellOf(N, tx, tz));
    if (!s || !t) return null;
    const W = N.W, S = s[1] * W + s[0], T = t[1] * W + t[0];
    const gs = new Float32Array(W * N.H).fill(Infinity), from = new Int32Array(W * N.H).fill(-1), shut = new Uint8Array(W * N.H);
    const heap = [], push = (f, k) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const pi = (i - 1) >> 1; if (heap[pi][0] <= heap[i][0]) break; [heap[pi], heap[i]] = [heap[i], heap[pi]]; i = pi; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const hh = (k) => { const dx = Math.abs((k % W) - t[0]), dz = Math.abs(((k / W) | 0) - t[1]); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    gs[S] = 0; push(hh(S), S);
    let n = 0;
    while (heap.length && n++ < 60000) {
      const [, k] = pop(); if (k === T) break; if (shut[k]) continue; shut[k] = 1;
      const i = k % W, j = (k / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= N.H) continue;
        const q = b * W + a; if (N.g[q] || shut[q]) continue;
        if (di && dj && (N.g[j * W + a] || N.g[b * W + i])) continue; // (no cutting corners)
        const ng = gs[k] + (di && dj ? 1.414 : 1);
        if (ng < gs[q]) { gs[q] = ng; from[q] = k; push(ng + hh(q), q); }
      }
    }
    if (from[T] < 0 && T !== S) return null;
    const cells = []; for (let k = T; k >= 0 && k !== S; k = from[k]) cells.push(k); cells.reverse();
    const pts = cells.map((k) => cellPos(N, k % W, (k / W) | 0));
    const out = []; let ax = fx, az = fz, i = 0;
    while (i < pts.length) { let j = pts.length - 1; while (j > i && !clearLine(N, ax, az, pts[j][0], pts[j][1])) j--; out.push(pts[j]); [ax, az] = pts[j]; i = j + 1; }
    return out;
  }
  // walk toward (tx, tz) along a path (made again now and then, or when the goal moves), at speed sp
  function walkTo(e, tx, tz, sp, dt, stopAt) {
    const p = e.g.position, d = Math.hypot(tx - p.x, tz - p.z);
    if (d <= (stopAt || 0.6)) return true;
    let gx = tx, gz = tz;
    if (e.walker) {
      const N = navFor(e);
      if (!clearLine(N, p.x, p.z, tx, tz)) {
        if (!e.path || time > e.pathAt + 0.5 || Math.hypot(e.pathGoal[0] - tx, e.pathGoal[1] - tz) > 3) { e.path = findPath(N, p.x, p.z, tx, tz); e.pathAt = time; e.pathGoal = [tx, tz]; }
        while (e.path && e.path.length > 1 && Math.hypot(e.path[0][0] - p.x, e.path[0][1] - p.z) < N.cs * 0.8) e.path.shift();
        if (e.path && e.path.length) [gx, gz] = e.path[0];
        else if (!e.path) e.noPath = (e.noPath || 0) + dt; // (no way there: it just leans toward you, the old way)
      } else e.path = null;
    }
    const gd = Math.hypot(gx - p.x, gz - p.z) || 1, step = Math.min(sp * dt, Math.max(0, d - (stopAt || 0)));
    const nx = p.x + ((gx - p.x) / gd) * step, nz = p.z + ((gz - p.z) / gd) * step;
    e.moveDir = Math.atan2(-(gx - p.x), -(gz - p.z));
    if (e.walker) e.want = new THREE.Vector3(nx, flies(e) ? pos.y : p.y, nz);
    else { p.x = nx; p.z = nz; e.o.pos = [p.x, p.y, p.z]; refreshBoxes(e); }
    return false;
  }
  function faceTo(e, yaw, dt, k) { // (its front, -z, turns; any tilt it was placed with stays)
    if (e.yawNow == null) { e.baseYaw = e.o.rot[1] * D2R; e.yawNow = e.baseYaw; e.tiltQ = new THREE.Quaternion().setFromAxisAngle(Y, -e.baseYaw).multiply(e.baseQ); }
    e.yawNow += angleDiff(e.yawNow, yaw) * Math.min(1, dt * (k || 6));
    e.g.quaternion.setFromAxisAngle(Y, e.yawNow).multiply(e.tiltQ);
    e.o.rot = [e.o.rot[0], e.yawNow / D2R, e.o.rot[2]];
    refreshBoxes(e);
  }
  function wanderSpot(e) { // (somewhere open nearby it can walk to)
    const N = navFor(e), p = e.g.position;
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 30, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      const [i, j] = cellOf(N, x, z);
      if (!N.g[j * N.W + i] && findPath(N, p.x, p.z, x, z)) return [x, z];
    }
    return null;
  }

  // 👾 CHASERS (Properties > Monster, obj.chase): anything can hunt the player. Walkers find their way around walls (the
  // walking map above), turn to face where they go, and each hit hurts and knocks you back.
  //  - "Only chases when it can see you" (c.see): it wanders around; when it sees you it chases; when you get out of sight
  //    it goes to where it last saw you and looks around, then wanders again. c.r = how far it can see.
  //  - otherwise: with a "starts chasing" distance it waits until you come close, and gives up once you get far away.
  function chaseStep(e, dt) {
    const c = e.o.chase, p = e.g.position;
    e.hitCool = Math.max(0, (e.hitCool || 0) - dt);
    if (won || lost) return;
    const dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz);
    const reach = Math.max(e.o.size[0], e.o.size[2]) / 2 + 0.4;
    if (c.see) {
      e.lookT = (e.lookT || 0) - dt;
      if (e.lookT <= 0) { e.lookT = 0.15; const saw = canSee(e); if (saw) e.lastSeen = [pos.x, pos.z]; e.sees = saw; }
      if (e.sees) { // chase!
        e.searchT = 0; e.wander = null;
        walkTo(e, pos.x, pos.z, c.sp, dt, reach);
        faceTo(e, Math.atan2(-dx, -dz), dt, 6);
      } else if (e.lastSeen) { // go to where it last saw you, then look around
        if (walkTo(e, e.lastSeen[0], e.lastSeen[1], c.sp, dt, 1.2)) {
          e.searchT = (e.searchT || 0) + dt;
          faceTo(e, (e.yawNow || 0) + Math.sin(e.searchT * 2.2) * 1.4, dt, 2);
          if (e.searchT > 3) { e.lastSeen = null; e.searchT = 0; }
        } else faceTo(e, e.moveDir, dt, 5);
      } else { // wander: walk somewhere, stop, look around, walk again
        e.waitT = (e.waitT || 0) - dt;
        if (!e.wander && e.waitT <= 0) { e.wander = e.walker ? wanderSpot(e) : [p.x + (Math.random() - 0.5) * 40, p.z + (Math.random() - 0.5) * 40]; if (!e.wander) e.waitT = 1; }
        if (e.wander) {
          if (walkTo(e, e.wander[0], e.wander[1], Math.max(1, c.sp * 0.45), dt, 1) || (e.wanderT = (e.wanderT || 0) + dt) > 20) { e.wander = null; e.wanderT = 0; e.waitT = 1 + Math.random() * 2.5; }
          else faceTo(e, e.moveDir, dt, 4);
        } else faceTo(e, (e.yawNow || 0) + Math.sin(time * 1.3) * 0.8, dt, 1.5);
      }
    } else {
      e.hunting = !c.r || d < (e.hunting ? c.r * 1.5 : c.r);
      if (!e.hunting || d < 1e-3) return;
      walkTo(e, pos.x, pos.z, c.sp, dt, reach);
      if (c.face) faceTo(e, Math.atan2(-dx, -dz), dt, 6);
    }

    if (c.dmg > 0 && e.hitCool <= 0 && !mods.god && !driving && touches(e.bounds, 0.3)) {
      e.hitCool = 1;
      scareSound(c.snd);
      vel.x += (dx / d) * 14; vel.z += (dz / d) * 14; vel.y = Math.max(vel.y, 9); grounded = false;
      sc.health -= c.dmg; sc.showHealth = true;
      if (sc.health <= 0) { sc.health = 100; respawn("A monster got you!"); } else showMsg("Ouch! -" + c.dmg, 0.8);
      if (e.o.scare && e.o.scare.when === "touch") scareFrom(e);
    }
  }
  // 😱 JUMP SCARES (Properties > Jump scare, obj.scare): when a player comes close (or touches it) the thing (or a picture)
  // jumps at the screen (scare.js). Once per game unless "every time" is on.
  function scareFrom(e) {
    const s = e.o.scare;
    if ((e.scared && !s.again) || time < (e.scareAt || 0) || won) return;
    e.scared = true; e.scareAt = time + s.secs + 3;
    let thing = null;
    try { if (!s.pic) thing = buildObject(e.o); } catch {}
    playScare(thing, e.o, s.pic ? fileUrl(s.pic) : null);
  }
  function checkScares() {
    for (const e of ents) {
      const s = e.o.scare;
      if (!s || s.when !== "near" || e.off || (e.scared && !s.again)) continue;
      const half = Math.max(e.o.size[0], e.o.size[2]) / 2;
      if (Math.hypot(e.bounds.c.x - pos.x, e.bounds.c.z - pos.z) - half < s.r && Math.abs(e.bounds.c.y - pos.y) < s.r + e.o.size[1]) scareFrom(e);
    }
  }
  // 🎞️ My animations (keyanim.js): each thing plays one at a time, on top of wherever it is (so chasers, movers and
  // things scripts move can animate too).
  function kaStart(e, a) { if (e.ka) kaStop(e); e.ka = { a, t0: time, bones: animBones(a).length > 0 }; e.moving = true; if (a.walk) { e.kaWalkWas = e.play; e.play = a.walk; } }
  function kaFire(e, when) { if (e.kas && !e.off) for (const a of e.kas) if (a.when === when) kaStart(e, a); }
  function kaStop(e) { if (e.ka && e.ka.a.walk) e.play = e.kaWalkWas || null; e.ka = null; }
  function stepKeyAnims(dt) {
    for (const e of ents) {
      if (!e.kas || e === driving) continue;
      for (const a of e.kas) { // (starting by themselves)
        if (a.when === "start" && !e.kaStarted) { e.kaStarted = true; kaStart(e, a); }
        else if (a.when === "time" && time >= a.at && !(e.kaFired || (e.kaFired = new Set())).has(a.id)) { e.kaFired.add(a.id); kaStart(e, a); }
        else if (a.when === "near" && !e.off) {
          const near = Math.hypot(e.bounds.c.x - pos.x, e.bounds.c.z - pos.z) - Math.max(e.o.size[0], e.o.size[2]) / 2 < a.r && Math.abs(e.bounds.c.y - pos.y) < a.r + e.o.size[1];
          if (near && !e.kaNear) kaStart(e, a);
          e.kaNear = near;
        }
      }
      e.kaStarted = true;
      if (e.kaOwnWalk) { // walking / chasing or standing still: how fast it really goes (not counting the animation's own moves)
        const bx = e.g.position.x - e.kLast.p.x, bz = e.g.position.z - e.kLast.p.z;
        if (e.kaPrev) { const v = Math.hypot(bx - e.kaPrev.x, bz - e.kaPrev.z) / Math.max(dt, 1e-3); e.kaSpeed = (e.kaSpeed || 0) + (v - (e.kaSpeed || 0)) * Math.min(1, dt * 8); }
        e.kaPrev = { x: bx, z: bz };
        if (!e.ka || LOOPS[e.ka.a.when]) {
          const want = e.kas.find((a) => a.when === ((e.kaSpeed || 0) > 0.6 ? "moving" : "idle")) || null;
          if (want && (!e.ka || e.ka.a !== want)) kaStart(e, want);
          else if (!want && e.ka) { const rest = sampleAnim(e.ka.a, 0); shiftPose(e.g, e.kBase, rest, e.kLast); applyBones(e.g.userData.inner, rest); kaStop(e); } // (back to how it stands)
        }
      }
      if (!e.ka) continue;
      const { pose, done } = animAt(e.ka.a, time - e.ka.t0);
      if (e.k === "spin" || e.k === "move" || e.k === "door") { e.kLast.p.set(0, 0, 0); e.kLast.q.identity(); } // (those were just placed from scratch)
      shiftPose(e.g, e.kBase, pose, e.kLast);
      applyBones(e.g.userData.inner, pose); // (🦴 its bones)
      refreshBoxes(e);
      if (done) kaStop(e);
    }
  }
  function flies(e) {
    const mo = withPlay(motionOf(e.o), e.play);
    return !!(mo && (mo.w === "idle" ? mo.i === "fly" : mo.g === "fly" || (mo.w === "move" && mo.i === "fly"))) || !!(e.o.mon && (e.o.mon.float || e.o.mon.ghost));
  }
  function stepWalker(e, dt) {
    const p = e.g.position, sz = e.o.size, fly = flies(e);
    const r = Math.max(0.25, Math.min(6, Math.min(sz[0], sz[2]) * 0.45)), stepH = Math.max(0.5, sz[1] * 0.3);
    if (e.want) {
      let dx = e.want.x - p.x, dz = e.want.z - p.z;
      const len = Math.hypot(dx, dz);
      if (e.detour > 0 && len > 1e-4) { // (going around a wall: sideways until the way forward is open, 8 s at most)
        const ux = dx / len, uz = dz / len;
        e.detour -= dt; e.detourT = (e.detourT || 0) + dt;
        if (e.detourT < 8 && walkerBlocked(e, ux, uz, r, stepH)) e.detour = Math.max(e.detour, 0.25);
        if (walkerBlocked(e, -uz * e.side - ux * 0.3, ux * e.side - uz * 0.3, r, stepH, 0.6)) { e.side = -e.side; e.detour = Math.max(e.detour, 1); } // (that side is blocked too)
        dx = (ux * 0.2 - uz * e.side) * len; dz = (uz * 0.2 + ux * e.side) * len;
        if (e.detour <= 0) e.detourT = 0;
      }
      const x0 = p.x, z0 = p.z, n = Math.min(20, Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5))));
      for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; walkerSides(e, r, stepH); }
      // stuck against a wall for a moment? walk sideways along it for a while (the other way if that side is blocked too)
      if (len > 1e-3 && Math.hypot(p.x - x0, p.z - z0) < len * 0.25) {
        e.stuck = (e.stuck || 0) + dt;
        if (e.stuck > 0.3) { e.side = !e.side ? (Math.random() < 0.5 ? -1 : 1) : e.detour > 0 ? -e.side : e.side; e.detour = 2.2; e.stuck = 0; }
      } else e.stuck = 0;
      if (fly) p.y = e.want.y;
      e.want = null;
    } else if (fly) walkerSides(e, r, stepH);
    if (!fly) {
      e.vy = Math.max(-120, e.vy - S.gravity * dt);
      p.y += e.vy * dt;
      walkerGround(e, r, stepH);
    }
    if (p.y < lowest - 60) { p.copy(e.home); e.vy = 0; }
    e.o.pos = [p.x, p.y, p.z];
    refreshBoxes(e);
  }
  function walkerSides(e, r, stepH) { // push the body (balls from just above step height to the top) out of walls
    const p = e.g.position, tall = e.o.size[1], rr = Math.min(r, tall / 2);
    const lo = Math.min(stepH + rr, tall - rr), hi = Math.max(lo, tall - rr), n = Math.min(5, Math.max(1, Math.ceil((hi - lo) / (rr * 1.5)) + 1));
    for (const o of solids()) {
      if (o === e || o === driving || o.bounds.c.distanceToSquared(p) > (o.bounds.h.length() + tall + r + 2) ** 2) continue;
      for (const b of o.boxes) for (let i = 0; i < n; i++) {
        const push = pushOut(_p.set(p.x, p.y + lo + (n > 1 ? (hi - lo) * i / (n - 1) : 0), p.z), rr, b);
        if (!push || Math.abs(push.y) > push.length() * 0.7) continue; // (floors and ceilings aren't walls)
        p.x += push.x; p.z += push.z;
      }
    }
  }
  function walkerBlocked(e, ux, uz, r, stepH, k) { // is there a wall just ahead in direction (ux, uz)?
    const p = e.g.position, tall = e.o.size[1], rr = Math.min(r, tall / 2), y = p.y + Math.min(stepH + rr, tall - rr), d = r + Math.max(0.6, r * 0.5);
    _p2.set(p.x + ux * d, y, p.z + uz * d);
    for (const o of solids()) {
      if (o === e || o === driving || o.bounds.c.distanceToSquared(_p2) > (o.bounds.h.length() + rr + 2) ** 2) continue;
      for (const b of o.boxes) { const push = pushOut(_p2, rr * (k || 0.9), b); if (push && Math.abs(push.y) <= push.length() * 0.7) return true; }
    }
    return false;
  }
  function walkerGround(e, r, stepH) { // stand on floors, step up onto low steps
    const p = e.g.position, rf = Math.min(r, 0.6);
    for (const o of solids()) {
      if (o === e || o === driving || o.bounds.c.distanceToSquared(p) > (o.bounds.h.length() + r + 2) ** 2) continue;
      for (const b of o.boxes) {
        const push = pushOut(_p.set(p.x, p.y + rf, p.z), rf, b);
        if (!push) continue;
        const ny = push.y / (push.length() || 1), top = b.c.y + Math.abs(b.h.y);
        if (ny > 0.5) { p.y += push.y; if (e.vy < 0) e.vy = 0; }
        else if (top <= p.y + stepH && top > p.y) { p.y = top; if (e.vy < 0) e.vy = 0; }
      }
    }
  }
  function refreshBoxes(e) {
    if (e.o.solid) e.boxes = worldBoxes(e.o, e.g.position, e.g.quaternion);
    e.bounds = boundsBox(e.o, e.g.position, e.g.quaternion);
  }

  // Talking characters: a speech bubble when you walk up.
  const _v = new THREE.Vector3();
  function drawBubbles() {
    let html = "";
    const rect = canvas.getBoundingClientRect();
    for (const e of ents) {
      if (e.k !== "npc" || !e.g.visible || e.off) continue;
      if (e.bounds.c.distanceTo(pos) > 10 || driving) continue;
      _v.set(e.g.position.x, e.g.position.y + e.o.size[1] + 0.6, e.g.position.z).project(camera);
      if (_v.z > 1) continue;
      html += '<div class="bubble" style="left:' + ((_v.x + 1) / 2 * rect.width) + "px;top:" + ((1 - _v.y) / 2 * rect.height) + 'px"><b>' + esc(e.o.name) + "</b>" + esc(e.o.text || "...") + "</div>";
    }
    const box = $("bubbles");
    if (box.innerHTML !== html) box.innerHTML = html;
  }

  // ---------------------------------------------------------------- losing (a script said lose)
  function endScreen(loseText) {
    $("endBox").classList.toggle("hidden", loseText == null);
    if (loseText != null) $("endText").textContent = loseText;
  }

  // ---------------------------------------------------------------- scripts
  const wantClick = new Set(), wantTouch = new Set(), wantHit = new Set();
  let wantKeys = false, wantMouse = false, host = null, pending = [];
  const wantCollide = new Set();
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const known = new Set(game.objects.map((o) => o.id).concat(gui.map((g) => g.id)));
  const scripts = (game.scripts || []).filter((x) => !x.on || known.has(x.on)); // (scripts inside deleted things don't run)
  if (scripts.length) {
    const things = ents.map((e) => ({ id: e.o.id, kind: "part", type: e.o.type, name: e.o.name, x: e.o.pos[0], y: e.o.pos[1], z: e.o.pos[2], ry: e.o.rot[1], rx: e.o.rot[0], rz: e.o.rot[2],
      sx: e.o.size[0], sy: e.o.size[1], sz: e.o.size[2], color: e.o.color, visible: true, solid: e.o.solid, text: e.o.text || "", transp: e.o.transp || 0, mat: e.o.mat, tag: e.o.tag || "", parent: e.o.parent || "" }))
      .concat(game.objects.filter(isHeldWeapon).map((o) => ({ id: o.id, kind: "weapon", type: "weapon", name: o.name, x: 0, y: 0, z: 0, ry: 0, sx: o.size[0], sy: o.size[1], sz: o.size[2], color: o.color, visible: true, solid: false, text: "", transp: 0 })))
      .concat(gui.map((g) => ({ id: g.id, kind: "gui", type: g.kind, name: g.name, x: g.x, y: g.y, z: 0, ry: 0, sx: g.w || 0, sy: g.h || 0, sz: 0, color: g.color, visible: g.visible, solid: false, text: g.text, transp: g.transp || 0 })));
    host = startScripts(scripts, things, { x: pos.x, y: pos.y, z: pos.z, coins, health: 100 }, {
      apply(c) { pending.push(...c.slice(0, 4000)); if (pending.length > 8000) pending = pending.slice(-8000); },
      fatal(text) { out("err", text); showMsg(text, 4); },
    });
  }
  function out(kind, text, where) { if (opts.output) opts.output(kind, text, where); } // (where = {id, line}: which script)
  // Moving things the scripts should know about (their positions change without the scripts doing it).
  const _eu = new THREE.Euler();
  function movedList() {
    const m = [];
    for (const e of ents) {
      if (!(e.moving || e.walker || e.body) || e.done) continue;
      const row = [e.o.id, r3(e.g.position.x), r3(e.g.position.y), r3(e.g.position.z), r3(_eu.setFromQuaternion(e.g.quaternion, "YXZ").y / D2R)];
      if (e.body) row.push(r3(e.body.v.x), r3(e.body.v.y), r3(e.body.v.z));
      m.push(row);
    }
    return m;
  }
  const NUM = (v, lo, hi) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
  let clones = 0, builds = 0;
  const BUILDABLE = new Set(["block", "ball", "cylinder", "wedge", "plate", "coin", "light", "lamp", "lava", "jumppad", "crate", "barrel", "cone", "rock", "bush", "tree", "pine", "sign", "checkpoint", "door", "stairs", "fence", "wall", "spinner", "mover"]);
  function rebuildEnt(e) {
    const g2 = buildObject(e.o);
    g2.position.copy(e.g.position); g2.quaternion.copy(e.g.quaternion); g2.visible = e.g.visible;
    world.root.remove(e.g); world.root.add(g2); e.g = g2;
    refreshBoxes(e);
  }
  // Every command from the scripts, checked before it changes anything.
  function applyScripts() {
    if (!pending.length) return;
    const list = pending; pending = [];
    if (list.some((c) => Array.isArray(c) && /^(build|destroy|solid|vis|size|clone)$/.test(c[0]))) navDirty++;
    for (const c of list) {
      if (!Array.isArray(c)) continue;
      const [k, a, b, cc, d] = c;
      const e = typeof a === "string" ? entById.get(a) : null, g = typeof a === "string" ? guiById.get(a) : null;
      if (k === "pos") {
        if (g) { const x = NUM(b, -50, 150), y = NUM(cc, -50, 150); if (x != null && y != null) { g.x = x; g.y = y; guiDirty = true; } }
        else if (e && e !== driving) {
          const x = NUM(b, -5000, 5000), y = NUM(cc, -5000, 5000), z = NUM(d, -5000, 5000);
          if (x == null || y == null || z == null) continue;
          const p = e.g.position;
          if (e.walker && Math.hypot(x - p.x, z - p.z) < Math.max(4, Math.min(e.o.size[0], e.o.size[2]) * 2)) { e.want = new THREE.Vector3(x, y, z); e.scripted = true; continue; } // (walks: stepWalker)
          p.set(x, y, z); e.o.pos = [x, y, z]; e.base.copy(p); e.scripted = true; if (e.walker) { e.vy = 0; e.home = p.clone(); } e.lastSeen = null; e.sees = false; e.path = null; e.wander = null; refreshBoxes(e); // (teleported: a chaser forgets where it saw you)
        }
      } else if (k === "rot" && e && e !== driving) {
        const ry = NUM(b, -1e6, 1e6); if (ry == null) continue;
        e.g.rotation.set(e.o.rot[0] * D2R, ry * D2R, e.o.rot[2] * D2R); e.o.rot[1] = ry % 360; e.baseQ.copy(e.g.quaternion); e.scripted = true; refreshBoxes(e);
      }
      else if (k === "size" && e) { const s = [b, cc, d].map((v) => NUM(v, 0.1, 1024)); if (s.includes(null)) continue; e.o.size = s; rebuildEnt(e); }
      else if (k === "vis") { if (g || e) setOn(a, !!b); }
      else if (k === "transp") { const v = NUM(b, 0, 100); if (v == null) continue; if (g) { g.transp = v; guiDirty = true; } else if (e) { e.o.transp = v; rebuildEnt(e); } }
      else if (k === "solid" && e) { e.o.solid = !!b; e.boxes = e.o.solid ? worldBoxes(e.o, e.g.position, e.g.quaternion) : []; }
      else if (k === "color" && /^#[0-9a-f]{6}$/i.test(b)) { if (g) { g.color = b; guiDirty = true; } else if (e) { e.o.color = b; rebuildEnt(e); } }
      else if (k === "text") { const t = filterText(b, g ? 60 : 120); if (g) { g.text = t; guiDirty = true; } else if (e) { e.o.text = t; if (e.k !== "npc") rebuildEnt(e); } }
      else if (k === "anim" && e) {
        const inner = e.g.userData.inner, m = inner && inner.userData.copy, name = String(b || "").toLowerCase();
        const motionName = name === "auto" || name === "idle" || withPlay(null, name).w !== "move";
        const mine = e.kas && e.kas.find((x) => x.name.toLowerCase() === name);
        if (mine) { kaStart(e, mine); continue; } // (🎞️ one of its own animations)
        if (e.ka && (name === "stop" || name === "none")) kaStop(e);
        if (m && m.userData.play && (m.userData.has(String(b)) || !motionName)) { m.userData.play(String(b) || true); e.clip = true; e.play = null; } // (the model's own animation)
        else if (motionName) { if (m && m.userData.play && e.clip) { m.userData.play(null); e.clip = false; } e.play = name === "auto" || !name ? null : name === "idle" ? "breathe" : name; } // (walk, run, stomp, dance, wave, fly, stop... motion.js withPlay)
      }
      else if (k === "want") { if (a === "click") wantClick.add(String(b)); else if (a === "touch") wantTouch.add(String(b)); else if (a === "hit") wantHit.add(String(b)); else if (a === "keys") wantKeys = true; else if (a === "mouse") wantMouse = true; else if (a === "collide") wantCollide.add(String(b)); }
      else if (k === "hurt" && e) { const n = NUM(b, -1000, 1000); if (n) hurt(e, n, null, null, true); }
      else if (k === "shoot" && a && typeof a === "object" && scriptShots++ < 60) fire({ id: held ? held.def.id : "", look: held ? held.def.look : "wand", kind: "ranged", color: a.color, shotColor: a.color, shotSize: NUM(a.size, 0.05, 3) || 0.25,
        dmg: NUM(a.dmg, 0, 1000) || 0, sp: NUM(a.sp, 5, 300) || 80, grav: NUM(a.drop, 0, 100) || 0, freeze: NUM(a.freeze, 0, 30) || 0, boom: NUM(a.boom, 0, 30) || 0, range: 150, n: Math.round(NUM(a.n, 1, 12) || 1), spread: NUM(a.spread, 0, 60) || 0 });
      else if (k === "clone" && e && typeof b === "string" && /^k\d{1,6}$/.test(b) && !entById.has(b) && clones < 300) {
        clones++;
        const o = JSON.parse(JSON.stringify(e.o)); o.id = b;
        const n = makeEnt(o); n.g.position.copy(e.g.position); n.g.quaternion.copy(e.g.quaternion); n.base.copy(n.g.position);
        ents.push(n); entById.set(b, n);
      } else if (k === "build" && typeof a === "string" && /^b\d{1,6}$/.test(a) && !entById.has(a) && builds < 2500 && b && typeof b === "object") {
        builds++; // (a script's build(): cleaned like a saved game, so only real parts with sensible sizes)
        const raw = { id: a, type: BUILDABLE.has(b.type) ? b.type : "block", name: b.name, pos: b.pos, rot: [0, b.ry, 0], size: b.size, solid: b.solid, visible: b.visible, mat: b.mat || undefined, tex: b.tex, texS: b.texS, texFit: b.fit, text: b.text || undefined };
        raw.b = newObj(raw.type).b; // (its normal behavior: coins are collected, lava hurts, lights glow...)
        if (/^#[0-9a-f]{6}$/i.test(b.color || "")) raw.color = b.color; else if (b.tex) raw.color = "#ffffff";
        const o = sanitize({ objects: [raw] }).objects[0]; if (!o) continue;
        const n = makeEnt(o); ents.push(n); entById.set(a, n);
        if (n.k === "coin") totalCoins += Number(o.b.points) || 1;
      } else if (k === "destroy") {
        if (e) { world.root.remove(e.g); ents.splice(ents.indexOf(e), 1); entById.delete(a); if (e === viewCam) lookThrough(null); if (groundEnt === e) groundEnt = null; }
        else if (g) { gui.splice(gui.indexOf(g), 1); guiById.delete(a); guiDirty = true; }
      }
      else if (k === "msg") showMsg(filterText(a, 200), NUM(b, 0.5, 30) || 2.2);
      else if (k === "print") out("print", String(a).slice(0, 500));
      else if (k === "err") out("err", "📜 " + String(a).slice(0, 40) + (b ? " (line " + b + ")" : "") + ": " + String(cc).slice(0, 300), { id: String(d || ""), line: +b || 0 });
      else if (k === "ptp") { const x = NUM(a, -5000, 5000), y = NUM(b, -5000, 5000), z = NUM(cc, -5000, 5000); if (x == null || y == null || z == null) continue; if (driving) leaveCar(); pos.set(x, y, z); vel.set(0, 0, 0); }
      else if (k === "prespawn") respawn("Back to the checkpoint!");
      else if (k === "pspeed") sc.speed = NUM(a, 0, 10) ?? 1;
      else if (k === "pjump") sc.jump = NUM(a, 0, 10) ?? 1;
      else if (k === "pfreeze") sc.frozen = !!a;
      else if (k === "pcoins") coins = Math.round(NUM(a, 0, 1e6) || 0);
      else if (k === "phealth") {
        sc.health = NUM(a, 0, 1000) ?? 100; sc.showHealth = true;
        if (sc.health <= 0) { sc.health = 100; if (!mods.god) respawn("Ouch! Out of health"); }
      }
      else if (k === "sound") sound(String(a));
      else if (k === "win" && !won && !lost) { won = true; showMsg(filterText(a, 120) || "You win!", 999); sound("win"); }
      else if (k === "lose" && !won && !lost) { lost = true; $("hudMsg").classList.remove("show"); endScreen(filterText(a, 120) || "Game over!"); sound("lose"); }
      else if (k === "sky" && ["day", "sunset", "night", "space", "backrooms"].includes(a)) world.setSky(a);
      else if (k === "cam") lookThrough(a ? entById.get(a) || null : null);
      // ---- Unity-style script commands (scripts.js): turning on 3 axes, size on screen, fast color / see-through,
      // materials, physics, the camera, GUI made by code, console levels, tones, restart
      else if (k === "rot3" && e && e !== driving) {
        const r = [b, cc, d].map((v) => NUM(v, -1e6, 1e6)); if (r.includes(null)) continue;
        e.g.rotation.set(r[0] * D2R, r[1] * D2R, r[2] * D2R); e.o.rot = r.map((v) => v % 360); e.baseQ.copy(e.g.quaternion); e.scripted = true; refreshBoxes(e);
      }
      else if (k === "scl" && e) { const v = [b, cc, d].map((x) => NUM(x, 0.01, 100)); if (!v.includes(null)) { e.g.scale.set(v[0], v[1], v[2]); if (e.kBase) e.kBase.s.set(v[0], v[1], v[2]); } }
      else if (k === "look") {
        const col = /^#[0-9a-f]{6}$/i.test(b || "") ? b : null, tr = NUM(cc, 0, 100);
        if (g) { if (col) g.color = col; if (tr != null) g.transp = tr; guiDirty = true; }
        else if (e) lookOf(e, col, tr);
      }
      else if (k === "mat" && e && ["plastic", "smooth", "metal", "neon", "glass", "grass"].includes(b)) { e.o.mat = b; rebuildEnt(e); }
      else if (k === "body" && e && b && typeof b === "object") {
        const bd = e.body || (e.body = { v: new THREE.Vector3(), g: false, b: 0, d: 0, ground: false, hits: new Set() });
        if (Array.isArray(b.v)) bd.v.set(NUM(b.v[0], -500, 500) || 0, NUM(b.v[1], -500, 500) || 0, NUM(b.v[2], -500, 500) || 0);
        if ("g" in b) bd.g = !!b.g; if ("b" in b) bd.b = NUM(b.b, 0, 1) || 0; if ("d" in b) bd.d = NUM(b.d, 0, 20) || 0;
        bd.sleep = false; e.scripted = true;
      }
      else if (k === "camfollow") scam.follow = typeof a === "string" ? a : "";
      else if (k === "camfix" && a && typeof a === "object") {
        const v3 = (v) => (Array.isArray(v) && v.length === 3 && v.every((x) => NUM(x, -1e5, 1e5) != null) ? v.map(Number) : null);
        scam.p = v3(a.p); scam.t = v3(a.t);
      }
      else if (k === "camreset") { scam.p = scam.t = null; scam.follow = ""; camDist = fit.dist; camera.fov = baseFov; camera.updateProjectionMatrix(); }
      else if (k === "camdist") { const v = NUM(a, 2, 200); if (v != null) camDist = v; }
      else if (k === "camfov") { const v = NUM(a, 20, 120); if (v != null) { camera.fov = v; camera.updateProjectionMatrix(); } }
      else if (k === "camshake") { scam.shake = NUM(a, 0, 5) || 0; scam.shakeT = NUM(b, 0, 5) || 0; }
      else if (k === "ui") uiCmd(a, b, cc);
      else if (k === "log") out(a === "warn" ? "warn" : a === "error" ? "err" : a === "info" ? "info" : "print", String(b).slice(0, 500));
      else if (k === "tone") { const sec = Math.floor(time); if (sec !== soundSec) { soundSec = sec; soundsThisSec = 0; } if (++soundsThisSec <= 12) beep(NUM(a, 30, 5000) || 440, NUM(b, 0.02, 3) || 0.2, ["sine", "square", "triangle", "sawtooth"].includes(cc) ? cc : "square"); }
      else if (k === "restart") setTimeout(() => stop(true), 0);
    }
  }
  // ---- the camera from scripts
  const scam = { follow: "", p: null, t: null, shake: 0, shakeT: 0 };
  const baseFov = camera.fov;
  // ---- fast color / see-through (tweens change these every frame): the thing gets its own copies of its materials once
  function lookOf(e, col, tr) {
    if (col) e.o.color = col;
    if (tr != null) { if (tr > 0) e.o.transp = tr; else delete e.o.transp; }
    if (!e.ownMats) {
      e.ownMats = [];
      e.g.traverse((m) => {
        if (!m.isMesh || !m.material) return;
        m.material = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => { const c = x.clone(); c.userData.op0 = x.opacity ?? 1; c.userData.tr0 = !!x.transparent; e.ownMats.push(c); return c; });
        if (m.material.length === 1) m.material = m.material[0];
      });
    }
    for (const mt of e.ownMats) {
      if (col && mt.color && !mt.map) { mt.color.set(col); if (mt.emissive && mt.emissiveIntensity > 0.5) mt.emissive.set(col); }
      if (tr != null) { const k = 1 - tr / 100; mt.opacity = mt.userData.op0 * k; mt.transparent = mt.userData.tr0 || k < 1; mt.depthWrite = k > 0.6; }
    }
  }
  // ---- 🪨 physics bodies (a script set velocity / useGravity): they fall, land on solid things, bounce and slide.
  // (Simple: they stand on the tops of solid boxes and stop at walls; they don't spin.) onCollide fires when they bump into something.
  const _bx = new THREE.Vector3();
  function boxTopAt(b, x, z, pad) { // (is (x, z) over this box? then its top)
    _iq.copy(b.q).invert(); _bx.set(x, b.c.y, z).sub(b.c).applyQuaternion(_iq);
    return Math.abs(_bx.x) <= b.h.x + pad && Math.abs(_bx.z) <= b.h.z + pad ? b.c.y + b.h.y : null;
  }
  function stepBodies(dt) {
    for (const e of ents) {
      const bd = e.body; if (!bd || e.off || e.done || e === driving) continue;
      if (bd.g) bd.v.y -= S.gravity * 0.6 * dt;
      if (bd.d) bd.v.multiplyScalar(Math.exp(-bd.d * dt));
      if (bd.v.lengthSq() < 1e-6 && !bd.g) continue;
      const p = e.g.position, r = Math.max(0.2, Math.min(e.o.size[0], e.o.size[2]) * 0.45 * e.g.scale.x), oldX = p.x, oldZ = p.z;
      p.addScaledVector(bd.v, dt);
      bd.ground = false;
      for (const o of solids()) {
        if (o === e || o.bounds.c.distanceToSquared(p) > (o.bounds.h.length() + e.o.size[1] + 6) ** 2) continue;
        for (const b of o.boxes) {
          const top = boxTopAt(b, p.x, p.z, r * 0.5); if (top == null) continue;
          const bottom = b.c.y - b.h.y;
          if (p.y < top && p.y > top - Math.max(1, -bd.v.y * dt * 2 + 0.6)) { // (landing on it)
            p.y = top; bd.ground = true;
            if (bd.v.y < 0) bd.v.y = Math.abs(bd.v.y) > 3 ? -bd.v.y * bd.b : 0;
          } else if (p.y + e.o.size[1] * e.g.scale.y > bottom + 0.05 && p.y < top - 0.05) { // (a wall: back out, bounce off)
            p.x = oldX; p.z = oldZ;
            bd.v.x *= -bd.b; bd.v.z *= -bd.b;
          }
        }
      }
      if (bd.ground) { const f = Math.exp(-4 * dt); bd.v.x *= f; bd.v.z *= f; }
      if (p.y < lowest - 80) { bd.v.set(0, 0, 0); bd.g = false; }
      e.base.copy(p); e.o.pos = [p.x, p.y, p.z];
      refreshBoxes(e);
      // bumping into things (for onCollide / onCollisionEnter)
      if (!host || !(wantCollide.size)) continue;
      const now = new Set();
      for (const o of ents) {
        if (o === e || o.off || !o.g.visible || o.done) continue;
        const A = e.bounds, B = o.bounds;
        if (Math.abs(A.c.x - B.c.x) > A.h.x + B.h.x + 0.05 || Math.abs(A.c.y - B.c.y) > A.h.y + B.h.y + 0.05 || Math.abs(A.c.z - B.c.z) > A.h.z + B.h.z + 0.05) continue;
        now.add(o.o.id);
        if (!bd.hits.has(o.o.id)) { if (wantCollide.has(e.o.id)) host.event("collide", e.o.id, o.o.id); if (wantCollide.has(o.o.id)) host.event("collide", o.o.id, e.o.id); }
      }
      bd.hits = now;
    }
  }
  // ---- 🖥️ GUI made by scripts (ui.text, ui.button, ui.panel, ui.image, ui.slider, ui.bar in scripts.js)
  const uiLayer = document.createElement("div");
  uiLayer.className = "sui-layer";
  const uiEls = new Map(); // id -> {el, p (its settings), kind}
  const ANCH = { center: [-50, -50], topleft: [0, 0], top: [-50, 0], topright: [-100, 0], left: [0, -50], right: [-100, -50], bottomleft: [0, -100], bottom: [-50, -100], bottomright: [-100, -100] };
  const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v || "");
  function uiPicture(v) { // an imported picture (its name in My imports) or an emoji / a few letters
    const files = game.files || {};
    const id = files[v] ? v : Object.keys(files).find((k) => files[k].name === v || files[k].name.replace(/\.[a-z0-9]+$/i, "") === v);
    return id && /^(png|jpeg)$/.test(files[id].type) ? { url: fileUrl(id) } : { text: filterText(v, 8) };
  }
  function uiDraw(u) {
    const p = u.p, el = u.el, an = ANCH[p.anchor] || ANCH.center;
    el.style.left = (p.x ?? 50) + "%"; el.style.top = (p.y ?? 50) + "%";
    el.style.transform = "translate(" + an[0] + "%," + an[1] + "%)" + (p.rotation ? " rotate(" + p.rotation + "deg)" : "") + (p.scale != null && p.scale !== 1 ? " scale(" + p.scale + ")" : "");
    el.style.width = p.w ? p.w + "%" : ""; el.style.height = p.h ? p.h + "%" : "";
    el.style.display = p.visible === false ? "none" : "";
    el.style.opacity = p.alpha != null ? String(p.alpha) : "";
    el.style.fontSize = (p.size || (u.kind === "button" ? 18 : 20)) + "px";
    el.style.color = hexOk(p.color) ? p.color : "";
    el.style.borderRadius = p.round != null ? p.round + "px" : "";
    el.style.fontWeight = p.bold ? "800" : "";
    el.style.textAlign = p.align || "";
    el.style.border = hexOk(p.border) ? "2px solid " + p.border : "";
    const bg = hexOk(p.bg) ? p.bg : "";
    if (u.kind === "bar") {
      const lo = p.min ?? 0, hi = p.max ?? 100, f = hi > lo ? Math.max(0, Math.min(1, ((p.value ?? 0) - lo) / (hi - lo))) : 0;
      el.style.background = bg || "#2b2f36";
      u.fill.style.width = f * 100 + "%"; u.fill.style.background = hexOk(p.color) ? p.color : "#1fae45";
      u.label.textContent = filterText(p.text || "", 60);
      el.style.color = "";
    } else if (u.kind === "slider") {
      el.style.background = bg;
      u.input.min = String(p.min ?? 0); u.input.max = String(p.max ?? 100); u.input.step = String(p.step ?? 1);
      if (document.activeElement !== u.input) u.input.value = String(p.value ?? 0);
      u.label.textContent = filterText(p.text || "", 60);
      u.input.style.accentColor = hexOk(p.color) ? p.color : "";
    } else if (u.kind === "image") {
      el.style.background = bg;
      const pic = uiPicture(p.image || "");
      if (pic.url) { if (!u.img || u.img.tagName !== "IMG") { el.innerHTML = ""; u.img = document.createElement("img"); u.img.alt = ""; u.img.draggable = false; el.appendChild(u.img); } if (u.img.getAttribute("src") !== pic.url) u.img.src = pic.url; }
      else { if (!u.img || u.img.tagName !== "SPAN") { el.innerHTML = ""; u.img = document.createElement("span"); el.appendChild(u.img); } u.img.textContent = pic.text; }
    } else {
      el.style.background = bg || (u.kind === "panel" ? "rgba(29,42,82,.9)" : "");
      const t = filterText(p.text || "", 200);
      if (u.kind === "panel") { if (u.title.textContent !== t) u.title.textContent = t; u.title.style.display = t ? "" : "none"; }
      else if (el.textContent !== t) el.textContent = t;
    }
  }
  function uiCmd(op, id, p) {
    if (typeof id !== "string" || !/^u\d{1,6}$/.test(id)) return;
    if (op === "del") { const u = uiEls.get(id); if (u) { u.el.remove(); uiEls.delete(id); } return; }
    if (!p || typeof p !== "object") return;
    let u = uiEls.get(id);
    if (op === "make" && !u) {
      if (uiEls.size >= 300) return;
      const kind = ["text", "button", "panel", "image", "slider", "bar"].includes(p.kind) ? p.kind : "text";
      const el = document.createElement(kind === "button" ? "button" : "div");
      el.className = "sui sui-" + kind;
      u = { el, kind, p: {} };
      if (kind === "button") { el.type = "button"; el.addEventListener("click", (ev) => { ev.stopPropagation(); if (host) host.event("uiclick", id); canvas.focus(); }); }
      if (kind === "panel") { u.title = document.createElement("div"); u.title.className = "sui-title"; el.appendChild(u.title); }
      if (kind === "bar") { u.fill = document.createElement("div"); u.fill.className = "sui-fill"; u.label = document.createElement("span"); el.append(u.fill, u.label); }
      if (kind === "slider") {
        u.label = document.createElement("span"); u.input = document.createElement("input"); u.input.type = "range";
        u.input.addEventListener("input", () => { const v = Number(u.input.value); u.p.value = v; if (host) host.event("uichange", id, v); });
        u.input.addEventListener("change", () => canvas.focus());
        el.append(u.label, u.input);
      }
      uiEls.set(id, u);
    }
    if (!u) return;
    for (const key of Object.keys(p)) if (key !== "kind") u.p[key] = p[key];
    if ("parent" in p || op === "make") { const par = u.p.parent && uiEls.get(u.p.parent); (par && par.kind === "panel" ? par.el : uiLayer).appendChild(u.el); }
    uiDraw(u);
  }

  // ---------------------------------------------------------------- 🎒 WEAPONS (weapons.js): what the player starts holding
  // 1-4 switches, click (or Q, or the ⚔ button) attacks toward where the camera looks. Melee hits everything in front;
  // ranged weapons shoot shots that fly (and drop), stop at walls and hit monsters. Monsters (👾 chasers and monster
  // parts) have 100 health: hits push them back, freeze them, and at 0 they're defeated (they disappear).
  // A home-made weapon runs its script's onAttack() (scripts.js), which can shoot() and damage() things itself.
  // In a live game the others see what you hold, your swings and your shots (others.js), but only you hurt your monsters.
  // 🎒 Weapon things (obj.type "weapon"): "start" ones are in your hand from the start; the others lie in the world
  // until you walk into them. Older games keep their settings.start list (weapons.js startingWeapons).
  const arms = game.objects.filter(isHeldWeapon).map(weaponFromObject).concat(startingWeapons(game)).slice(0, MAX_HELD);
  let armI = 0, armT = 0, armCd = 0, held = null, armBar = null, scriptShots = 0, flungT = 0;
  const shots = [], fxs = [];
  const builtModel = (o) => buildObject(o); // (a home-made weapon's parts, world.js)
  const defFor = (id) => { if (/^o/.test(id || "")) { const o = game.objects.find((x) => "o" + x.id === id && x.type === "weapon"); return o ? weaponFromObject(o) : null; } return weaponDef(game, id); };
  function holdWeapon(i) {
    if (held) { if (held.g.parent) held.g.parent.remove(held.g); held = null; }
    armI = i; const def = arms[i]; if (!def) return;
    const g = heldModel(def, builtModel); g.position.set(0, -1.1, -0.12);
    player.userData.limbs.armR.add(g);
    held = { def, g }; armT = 0;
    if (armBar) armBar.querySelectorAll("[data-i]").forEach((b, j) => b.classList.toggle("on", j === i));
  }
  function drawArmBar() {
    if (armBar) armBar.remove();
    armBar = document.createElement("div"); armBar.className = "arm-bar";
    armBar.innerHTML = arms.map((d, i) => '<button type="button" data-i="' + i + '" class="' + (held && held.def === d ? "on" : "") + '" title="' + esc(d.name) + " (" + (i + 1) + ')"><b>' + (i + 1) + "</b>" + d.icon + "<span>" + esc(d.name) + "</span></button>").join("") +
      '<button type="button" class="arm-go" title="Attack (click or Q)">⚔</button>';
    armBar.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => { holdWeapon(+b.dataset.i); canvas.focus(); }));
    armBar.querySelector(".arm-go").onpointerdown = (e) => { e.preventDefault(); attack(); };
    $("hud").appendChild(armBar);
  }
  if (arms.length) {
    holdWeapon(0); drawArmBar();
    $("hudHelp").textContent += " · Click or Q: attack" + (arms.length > 1 ? " · 1-" + arms.length + ": switch" : "");
    if (host) for (const d of arms) if (d.thing) host.event("equip", d.thing); // (me.onEquip in the weapons' scripts)
  }
  // walking into a weapon lying in the world picks it up
  function pickUps() {
    for (const e of ents) {
      if (e.o.type !== "weapon" || e.done || e.off || !e.g.visible) continue;
      if (e.g.position.distanceToSquared(pos) > 9 + e.o.size[2] * e.o.size[2] / 4) continue;
      if (arms.length >= MAX_HELD) { if (!e.full) showMsg("Your hands are full!", 1.2); e.full = true; continue; }
      e.done = true; e.g.visible = false;
      const d = weaponFromObject(e.o); arms.push(d); holdWeapon(arms.length - 1); drawArmBar();
      showMsg("🎒 You got the " + e.o.name + "!", 1.6); beep(660, 0.12, "triangle", 990);
      if (host) host.event("equip", e.o.id);
    }
  }
  const isFoe = (e) => !e.off && e.g.visible && !e.dead && (!!e.o.chase || e.o.type === "monster" || wantHit.has(e.o.id));
  const _ad = new THREE.Vector3(), _ab = new THREE.Vector3(), _am = new THREE.Vector3();
  function aimTarget(dir, range, cone) { // the closest foe in front (inside the cone)
    let best = null, bd = Infinity;
    for (const e of ents) {
      if (!isFoe(e)) continue;
      const b = boundsBox(e.o, e.g.position, e.g.quaternion);
      _ab.copy(b.c).sub(pos); const d = Math.hypot(_ab.x, _ab.z), reach = d - Math.max(b.h.x, b.h.z);
      if (reach > range || d < 1e-3) continue;
      if ((_ab.x * dir.x + _ab.z * dir.z) / d < cone && reach > 1.2) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function attack() {
    if (!held || driving || won || lost || armCd > 0 || !running) return;
    const def = held.def;
    armCd = def.cd; armT = 0.001;
    facing = camYaw;
    const dir = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const from = pos.clone().add(new THREE.Vector3(0, 2.2, 0)).addScaledVector(dir, 1.2);
    if (others) others.send({ a: "atk", w: def.id, p: [from.x, from.y, from.z].map(r3), d: [r3(dir.x), r3(dir.z)] });
    if (def.thing && host) { const t = aimTarget(dir, def.range || 60, 0.85); host.event("attack", def.thing, { x: r3(from.x + dir.x * 2), y: r3(from.y), z: r3(from.z + dir.z * 2), dx: r3(dir.x), dz: r3(dir.z), t: t ? t.o.id : "" }); } // (me.onAttack in its scripts)
    if (def.custom) {
      const t = aimTarget(dir, 60, 0.85);
      if (host && def.script && (game.scripts || []).some((x) => x.id === def.script)) host.event("attack", def.script, { x: r3(from.x + dir.x * 2), y: r3(from.y), z: r3(from.z + dir.z * 2), dx: r3(dir.x), dz: r3(dir.z), t: t ? t.o.id : "" });
      else showMsg(def.name + " has no script yet", 1.4);
      return;
    }
    if (def.kind === "melee") {
      noise(0.12, 900, 0.12);
      setTimeout(() => {
        if (!running) return;
        let n = 0;
        const d2 = new THREE.Vector3(-Math.sin(facing), 0, -Math.cos(facing));
        for (const e of ents) {
          if (!isFoe(e)) continue;
          const b = boundsBox(e.o, e.g.position, e.g.quaternion);
          _ab.copy(b.c).sub(pos); const d = Math.hypot(_ab.x, _ab.z), reach = d - Math.max(b.h.x, b.h.z);
          if (reach > def.range || Math.abs(_ab.y) > b.h.y + 3) continue;
          if (d > 1.2 && (_ab.x * d2.x + _ab.z * d2.z) / d < 0.35) continue;
          hurt(e, def.dmg, d2, def); n++;
        }
        if (def.fling > 0 && others) for (const p of others.players()) { // (💨 fling: other players get knocked back too)
          _ab.copy(p.p).sub(pos); const d = Math.hypot(_ab.x, _ab.z);
          if (d - 0.8 > def.range || Math.abs(_ab.y) > 4 || (d > 1.2 && (_ab.x * d2.x + _ab.z * d2.z) / d < 0.35)) continue;
          flingPlayer(p.id, d2, def.fling); n++;
        }
        if (def.boom) boomFx(pos.clone().addScaledVector(d2, 2.5).setY(pos.y + 0.3), def.boom, def.color);
        if (n) beep(150, 0.12, "square", 80);
      }, 110);
    } else fire(def, dir, from);
  }
  // Shots: def = a weapon (or a script's shoot()), dir = the way it goes (default: where the camera looks).
  function fire(def, dir, from) {
    if (!dir) { facing = camYaw; armT = armT || 0.001; dir = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw)); }
    if (!from) from = pos.clone().add(new THREE.Vector3(0, 2.2, 0)).addScaledVector(dir, 1.2);
    const t = aimTarget(dir, def.range || 80, 0.93);
    let up = 0;
    if (t) { const b = boundsBox(t.o, t.g.position, t.g.quaternion); up = Math.atan2(b.c.y - from.y, Math.hypot(b.c.x - from.x, b.c.z - from.z)); }
    const n = def.n || 1, sp = def.sp || 80;
    for (let i = 0; i < n && shots.length < 120; i++) {
      const yaw = Math.atan2(dir.x, dir.z) + (n > 1 ? (Math.random() - 0.5) * (def.spread || 14) * D2R : 0);
      const pitch = up + (n > 1 ? (Math.random() - 0.5) * 0.12 : 0) + (def.grav ? Math.min(0.35, (def.grav * 0.5) / sp) : 0);
      addShot(def, from.clone(), new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(sp), false);
    }
    if (def.look === "tube") { noise(0.4, 300, 0.25); beep(110, 0.3, "sawtooth", 60); }
    else if (def.look === "bow" || def.look === "slingshot") noise(0.08, 2500, 0.12);
    else beep(def.look === "ray" ? 1400 : 900, 0.07, "square", def.look === "ray" ? 1800 : 300);
  }
  function addShot(def, p, v, fake) {
    const m = shotModel(def); m.position.copy(p); m.lookAt(_am.copy(p).sub(v)); scene.add(m);
    shots.push({ m, p, v, def, fake, left: (def.range || 80) / Math.max(1, v.length()) + 0.5, r: def.shotSize || 0.25 });
  }
  function hurt(e, dmg, dir, def, fromScript) {
    if (!e || e.dead || e.off) return;
    if (host && wantHit.has(e.o.id)) host.event("hit", e.o.id, dmg);
    const b = boundsBox(e.o, e.g.position, e.g.quaternion);
    if (!(e.o.chase || e.o.type === "monster") && !fromScript) { sparkFx(b.c, def ? def.color : "#ffffff"); return; }
    e.hp = (e.hp == null ? 100 : e.hp) - dmg;
    numberFx(b.c.clone().add(new THREE.Vector3(0, b.h.y + 0.8, 0)), dmg > 0 ? "-" + Math.round(dmg) : "+" + Math.round(-dmg), dmg > 0 ? "#ffd25a" : "#7be03a");
    sparkFx(b.c, def ? def.shotColor || def.color : "#ff4f4f");
    if (def && def.freeze) e.frozenT = time + def.freeze;
    if (dir && def && def.fling > 0) { // 💨 FLING: it flies back (and up), how far = the weapon's Fling strength
      e.flingV = dir.clone().setY(0).normalize().multiplyScalar(6 + def.fling * 0.9); e.frozenT = Math.max(e.frozenT || 0, time + 0.4 + def.fling * 0.012);
      if (e.walker) { e.vy = 4 + def.fling * 0.35; e.g.position.y += 0.2; }
    } else if (dir && def && e.walker) { e.g.position.addScaledVector(dir, (def.kb || 6) * 0.12); e.want = null; refreshBoxes(e); }
    if (e.hp <= 0) { e.dead = true; setOn(e.o.id, false); boomFx(b.c, Math.max(2, b.h.length()), "#ffffff"); noise(0.35, 600, 0.25); showMsg("Defeated " + e.o.name + "!", 1.4); }
  }
  // Little effects: sparks, booms, damage numbers.
  function sparkFx(at, color) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({ color, transparent: true })); m.position.copy(at); scene.add(m); fxs.push({ m, life: 0.25, max: 0.25, grow: 5 }); }
  function boomFx(at, r, color) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: color || "#ff9a3a", transparent: true, opacity: 0.8 }));
    m.position.copy(at); scene.add(m); fxs.push({ m, life: 0.4, max: 0.4, size: r });
  }
  function splash(at, def) {
    boomFx(at, def.boom, "#ff9a3a"); noise(0.6, 400, 0.3); beep(80, 0.4, "sine", 40);
    for (const e of ents) {
      if (!isFoe(e)) continue;
      const b = boundsBox(e.o, e.g.position, e.g.quaternion), d = b.c.distanceTo(at) - Math.max(b.h.x, b.h.z);
      if (d < def.boom) hurt(e, def.dmg * (1 - (Math.max(0, d) / def.boom) * 0.6), b.c.clone().sub(at).setY(0).normalize(), def);
    }
  }
  function numberFx(at, text, color) { const s = nameTag(text, color); s.scale.set(2.4, 0.6, 1); s.position.copy(at); scene.add(s); fxs.push({ m: s, life: 0.9, max: 0.9, rise: 2.5 }); }
  const _sp = new THREE.Vector3(), _tmpBox = { c: new THREE.Vector3(), q: new THREE.Quaternion(), h: new THREE.Vector3() };
  function stepArms(dt) {
    armCd = Math.max(0, armCd - dt); scriptShots = Math.max(0, scriptShots - dt * 30); flungT = Math.max(0, flungT - dt);
    pickUps();
    for (const e of ents) if (e.flingV) { // (flung things fly and slow down; walls still stop walkers)
      const p = e.g.position; p.addScaledVector(e.flingV, dt);
      if (e.walker) { const sz = e.o.size, r = Math.max(0.25, Math.min(6, Math.min(sz[0], sz[2]) * 0.45)); walkerSides(e, r, Math.max(0.5, sz[1] * 0.3)); }
      e.flingV.multiplyScalar(Math.exp(-1.6 * dt)); e.want = null; refreshBoxes(e);
      if (e.flingV.lengthSq() < 1) e.flingV = null;
    }
    if (armT > 0) { armT += dt / (held && held.def.kind === "ranged" ? 0.18 : 0.35); if (armT >= 1) armT = 0; }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.left -= dt;
      _sp.copy(s.p); if (s.def.grav) s.v.y -= s.def.grav * dt;
      s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p);
      if (s.def.grav || s.def.look === "tube") s.m.lookAt(_am.copy(s.p).sub(s.v));
      let hit = null, wall = false;
      const mid = _am.copy(_sp).add(s.p).multiplyScalar(0.5), segLen = _sp.distanceTo(s.p);
      for (const e of ents) {
        if (e.off || !e.g.visible || e.dead) continue;
        const foe = !s.fake && isFoe(e);
        if (!foe && !(e.o.solid && e.boxes.length)) continue;
        if (e.bounds.c.distanceTo(mid) > e.bounds.h.length() + segLen + 4) continue;
        if (foe) { const b = boundsBox(e.o, e.g.position, e.g.quaternion); _tmpBox.c.copy(b.c); _tmpBox.q.copy(b.q); _tmpBox.h.copy(b.h).addScalar(s.r + 0.2); if (segHitsBox(_sp, s.p, _tmpBox)) { hit = e; break; } }
        if (e.o.solid && e.k !== "coin") for (const bx of e.boxes) if (segHitsBox(_sp, s.p, bx)) { wall = true; break; }
        if (wall) break;
      }
      if (!hit && !wall && !s.fake && s.def.fling > 0 && others) for (const p of others.players()) { // (💨 a flinging shot knocks other players back)
        _tmpBox.c.set(p.p.x, p.p.y + 1.6, p.p.z); _tmpBox.q.identity(); _tmpBox.h.set(0.9 + s.r, 1.7 + s.r, 0.9 + s.r);
        if (segHitsBox(_sp, s.p, _tmpBox)) { flingPlayer(p.id, s.v.clone().setY(0).normalize(), s.def.fling); sparkFx(s.p, s.def.shotColor || s.def.color); s.left = 0; break; }
      }
      if (s.p.y < lowest - 30) s.left = 0;
      if (hit || wall || s.left <= 0) {
        if (!s.fake && s.def.boom && (hit || wall)) splash(s.p.clone(), s.def);
        else if (hit) hurt(hit, s.def.dmg, s.v.clone().setY(0).normalize(), s.def);
        else if (wall || s.fake) sparkFx(s.p, s.def.shotColor || s.def.color);
        scene.remove(s.m); shots.splice(i, 1);
      }
    }
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i]; f.life -= dt; const k = 1 - Math.max(0, f.life) / f.max;
      if (f.size) f.m.scale.setScalar(0.3 + k * f.size); else if (f.grow) f.m.scale.setScalar(1 + k * f.grow);
      if (f.rise) f.m.position.y += f.rise * dt;
      f.m.material.opacity = Math.max(0, 1 - k);
      if (f.life <= 0) { scene.remove(f.m); fxs.splice(i, 1); }
    }
  }
  // Someone else in a live game attacked: show their shots (they don't hurt your monsters).
  function flingPlayer(id, dir, power) { if (others) others.send({ a: "fling", to: id, v: [r3(dir.x * (8 + power * 0.9)), r3(6 + power * 0.3), r3(dir.z * (8 + power * 0.9))] }); }
  function flungBy(v, who) { // (someone's weapon flung me)
    if (!Array.isArray(v) || driving || mods.god) return;
    const k = (i, lim) => Math.max(-lim, Math.min(lim, +v[i] || 0));
    vel.x += k(0, 110); vel.y = Math.max(vel.y, k(1, 50)); vel.z += k(2, 110); grounded = false; flungT = 1.2;
    showMsg("💨 " + (who || "Someone") + " flung you!", 1.2); noise(0.25, 1200, 0.15);
  }
  function othersAttack(e) {
    const def = defFor(e.w);
    if (!def || def.kind !== "ranged" || def.custom || !Array.isArray(e.p) || !Array.isArray(e.d)) return;
    const from = new THREE.Vector3(+e.p[0] || 0, +e.p[1] || 0, +e.p[2] || 0), yaw = Math.atan2(+e.d[0] || 0, +e.d[1] || 0);
    for (let i = 0; i < (def.n || 1) && shots.length < 120; i++) {
      const y2 = yaw + (def.n > 1 ? (Math.random() - 0.5) * 14 * D2R : 0), pitch = def.grav ? Math.min(0.35, (def.grav * 0.5) / def.sp) : 0;
      addShot(def, from.clone(), new THREE.Vector3(Math.sin(y2) * Math.cos(pitch), Math.sin(pitch), Math.cos(y2) * Math.cos(pitch)).multiplyScalar(def.sp), true);
    }
  }

  let running = true;
  function stop(again) {
    if (!running) return;
    running = false;
    stopScare();
    if (host) host.stop();
    if (others) { others.stop(); $("hudPeople").remove(); }
    for (const s of shots) scene.remove(s.m); for (const f of fxs) scene.remove(f.m); if (armBar) armBar.remove(); if (held) held.g.parent && held.g.parent.remove(held.g);
    if (devPanel) devPanel.remove();
    clearMixers();
    window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKey); window.removeEventListener("blur", blur);
    canvas.removeEventListener("pointerdown", onDown); window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("wheel", onWheel);
    scene.remove(player);
    if (touchUI) touchUI.remove();
    guiLayer.remove(); uiLayer.remove();
    camera.fov = baseFov; camera.updateProjectionMatrix();
    while (world.root.children.length) world.root.remove(world.root.children[0]);
    $("hud").classList.add("hidden"); $("hud").classList.remove("cam-view"); $("hudMsg").classList.remove("show"); $("bubbles").innerHTML = "";
    $("hud").querySelectorAll(".cam-overlay, .end-box").forEach((x) => x.remove());
    $("hudHealth").classList.add("hidden");
    $("hudHelp").textContent = "W A S D move · Space jump · drag or arrows to look · E: car · Esc: stop";
    try { if (ac) ac.close(); } catch {}
    opts.onStop(again === true);
  }
  drawGui();
  $("hud").appendChild(uiLayer);
  // Playing a published game: everyone else playing it right now is here too (their own copy of the game).
  const myLook = loadAvatar();
  const others = opts.live ? startOthers(scene, opts.live, () => ({ p: pos, r: facing, air: !grounded, look: myLook, c: held && !driving ? held.def.id : "" }), (t) => showMsg(t, 3), opts.server,
    { held: (id) => { const d = defFor(id); return d ? heldModel(d, builtModel) : null; }, kind: (id) => { const d = defFor(id); return d ? d.kind : ""; }, attack: othersAttack, flung: flungBy }) : null;
  if (others) $("hud").querySelector(".hud-top").insertAdjacentHTML("afterbegin", '<span class="hud-chip" id="hudPeople" title="Players here">👥 1</span>');
  return { update, stop, pos, vel, isOn, setInput(on) { inputOff = !on; if (inputOff) { keys.clear(); drag = null; press = null; } }, get uiCount() { return uiEls.size; }, get code() { return others ? others.code : ""; }, get health() { return sc.health; }, get lost() { return lost; }, get viewCam() { return viewCam ? viewCam.o.name : ""; }, get host() { return host; }, get coins() { return coins; }, get won() { return won; }, get driving() { return driving ? driving.o.name : ""; }, get checkpoint() { return checkpoint; } }; // (pos / vel etc. for testing)
}

// Touch screens: a joystick (left) that presses W A S D for you, and JUMP / CAR buttons (right).
// Dragging anywhere else on the screen still turns the camera (the canvas pointer handlers above).
function addTouchControls(keys, toggleCar) {
  const box = document.createElement("div");
  box.className = "touch";
  box.innerHTML = '<div class="stick" id="tStick"><div class="knob" id="tKnob"></div></div>' +
    '<button class="tbtn jump" id="tJump" type="button">JUMP</button><button class="tbtn car" id="tCar" type="button">CAR</button>';
  document.getElementById("hud").appendChild(box);
  const stick = box.querySelector("#tStick"), knob = box.querySelector("#tKnob");
  let sid = null;
  const setDir = (dx, dy) => {
    const set = (k, on) => (on ? keys.add(k) : keys.delete(k));
    set("w", dy < -0.35); set("s", dy > 0.35); set("a", dx < -0.35); set("d", dx > 0.35);
    knob.style.transform = "translate(" + dx * 34 + "px," + dy * 34 + "px)";
  };
  const move = (e) => {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    setDir(dx, dy);
  };
  stick.addEventListener("pointerdown", (e) => { sid = e.pointerId; stick.setPointerCapture(sid); move(e); e.preventDefault(); });
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === sid) move(e); });
  const end = (e) => { if (e.pointerId === sid) { sid = null; setDir(0, 0); } };
  stick.addEventListener("pointerup", end); stick.addEventListener("pointercancel", end);
  const hold = (el, k) => {
    el.addEventListener("pointerdown", (e) => { keys.add(k); e.preventDefault(); });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(t, () => keys.delete(k));
  };
  hold(box.querySelector("#tJump"), " ");
  box.querySelector("#tCar").addEventListener("pointerdown", (e) => { e.preventDefault(); toggleCar(); });
  return box;
}

function fmt(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ":" + String(s).padStart(2, "0"); }
function angleDiff(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
