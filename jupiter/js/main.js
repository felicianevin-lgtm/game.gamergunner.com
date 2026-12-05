// The Jupiter Incident: menu, saving, the run, and the Ending Room.
import { THREE, camera, canvas, clock, wait, onUpdate, onPress, keys, camCut, camMove, camFollow, cine, flashback, alarmMode, fadeIn, fadeOut, setFade, hud, showPrompt, hideCaption, clearSplat, card } from "./engine.js";
import { actors, clearKies } from "./actors.js";
import { useSet, S, ER, endingMonolith, clearMonoliths, setAlarm } from "./sets.js";
import { clearFx } from "./fx.js";
import { isMuted, setMuted, unlock } from "./sfx.js";
import { ENDINGS, endingFor, runChapter, playEnding, newIdentity, getYou, crewChips, CHAPTER_NAMES } from "./story.js";

const $ = (id) => document.getElementById(id);
const KEY = "gv_jupiter_v1";
let data = { endings: {}, runs: 0, run: null };
try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && typeof d === "object") data = Object.assign(data, d); } catch (e) { /* (no saves in this browser) */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* (private window: progress only lasts this visit) */ } }

const HINTS = {
  all: "Save everyone. Every single choice counts.",
  hero: "Save all of them... no matter what it costs you.",
  some: "Some of your friends make it. You don't.",
  survivors: "You make it. Some of your friends don't.",
  two: "Leave almost everyone behind, but help the big guy.",
  only: "Leave everyone behind. Everyone.",
  keeper: "Carry Joe's case. Go with Kreekcraft at 3 AM. Then ask Joe for something.",
};

// ---------------- menu ----------------
let menuOff = null;
function menuScene() {
  for (const a of actors) a.root.removeFromParent();
  clearKies();
  useSet("space"); cine(false); flashback(false); alarmMode(false); setAlarm(false);
  S.ship.visible = true; S.pod.visible = false;
  S.ship.position.set(-180, 70, 520); S.ship.rotation.set(0.05, Math.PI * 0.9, 0);
  let a = 0;
  menuOff?.();
  menuOff = onUpdate((dt) => {
    a += dt * 0.02;
    S.ship.position.x += dt * 1.5;
    camera.position.set(Math.sin(a) * 40 - 200, 90, 600 + Math.cos(a) * 20);
    camCut([Math.sin(a) * 40 - 200, 90, 600 + Math.cos(a) * 20], [-60, 20, 300], 50);
  });
}
function showMenu() {
  menuScene();
  fadeIn(1.5);
  $("menu").classList.remove("hidden");
  const btns = $("menuBtns"); btns.innerHTML = "";
  const add = (label, cls, fn) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = label; if (cls) b.className = cls; b.addEventListener("click", fn); btns.appendChild(b); };
  if (data.run) add(`▶ CONTINUE · Chapter ${data.run.chapter + 1}`, "big", () => startRun(data.run));
  add(data.run ? "NEW RUN" : "▶ START", data.run ? "" : "big", () => startRun(null));
  add(`🏆 ENDING ROOM · ${Object.keys(data.endings).length} / ${ENDINGS.length}`, "", () => { $("menu").classList.add("hidden"); menuOff?.(); endRoom(); });
  const sb = () => (isMuted() ? "🔇 SOUND OFF" : "🔊 SOUND ON");
  add(sb(), "", (e) => { unlock(); setMuted(!isMuted()); e.currentTarget.innerHTML = sb(); });
  $("menuStats").textContent = data.runs ? `Endings found: ${Object.keys(data.endings).length} of ${ENDINGS.length} · Runs finished: ${data.runs}` : "";
}

// ---------------- a run ----------------
let busy = false;
async function startRun(saved) {
  if (busy) return; busy = true;
  $("menu").classList.add("hidden"); menuOff?.(); menuOff = null;
  await fadeOut(0.8);
  const st = saved ? JSON.parse(JSON.stringify(saved)) : { chapter: 0, flags: {}, alive: { you: true, speed: true, mateo: true, cree: true, caseoh: true }, id: newIdentity() };
  try {
    for (let i = st.chapter; i < CHAPTER_NAMES.length; i++) {
      st.chapter = i;
      data.run = JSON.parse(JSON.stringify(st)); save();
      await runChapter(i, st);
    }
    const id = endingFor(st);
    const isNew = !data.endings[id];
    data.endings[id] = { at: Date.now(), name: st.id.first + " " + st.id.last, crew: crewChips(st) };
    data.runs = (data.runs || 0) + 1;
    data.run = null; save();
    await playEnding(st, id);
    if (isNew) await card("NEW ENDING FOUND", `${Object.keys(data.endings).length} / ${ENDINGS.length}`, "It's waiting for you in the Ending Room.", 2.6);
    busy = false;
    endRoom(id, st.id);
  } catch (e) {
    console.error(e);
    busy = false;
    hideCaption(); clearSplat();
    showMenu();
  }
}

// ---------------- the Ending Room ----------------
let roomOff = null;
function endRoom(highlight, identity) {
  for (const a of actors) { a.root.removeFromParent(); a.hold(null); a.look = null; }
  clearKies(); clearSplat(); hideCaption();
  useSet("endroom"); cine(false); flashback(false); alarmMode(false); setAlarm(false);
  clearMonoliths();
  ENDINGS.forEach((e, i) => endingMonolith(i, ENDINGS.length, e, !!data.endings[e.id]));
  const me = getYou(identity || newIdentity());
  ER.group.add(me.root); me.revive(); me.place(0, 0, 6, Math.PI); me.pose = "idle";
  let yaw = Math.PI, vx = 0, vz = 0, near = null;
  const camOff = new THREE.Vector3(0, 3.6, 6.2);
  camFollow(() => ({ pos: me.root.position.clone().add(camOff), look: me.root.position.clone().add(new THREE.Vector3(0, 1.3, -1.5)) }));
  setFade(1); fadeIn(1);
  hud(true, "WASD / arrows to walk · E or click to look"); $("hpRow").style.display = "none";
  let viewing = false;
  const targets = () => [
    ...ER.monos.map((m) => ({ kind: "mono", obj: m, pos: m.position, label: `E · ${m.userData.found ? m.userData.ending.title : "Ending " + (m.userData.index + 1) + " (locked)"}` })),
    { kind: "door", obj: ER.door, pos: ER.door.position, label: "E · START A NEW RUN" },
    { kind: "exit", obj: ER.exit, pos: ER.exit.position, label: "E · BACK TO THE MENU" },
  ];
  const act = (t) => {
    if (!t || viewing) return;
    if (t.kind === "mono") openView(t.obj.userData);
    else if (t.kind === "door") leave(() => startRun(null));
    else leave(() => showMenu());
  };
  const leave = async (fn) => {
    roomOff?.(); roomOff = null; offP(); canvas.removeEventListener("pointerdown", onTap);
    hud(false); $("hpRow").style.display = ""; showPrompt(null); camFollow(null);
    await fadeOut(0.8);
    fn();
  };
  const openView = (u) => {
    viewing = true; showPrompt(null);
    const e = u.ending, found = u.found;
    $("evKicker").textContent = "ENDING " + (u.index + 1) + " OF " + ENDINGS.length;
    $("evTitle").textContent = found ? e.icon + " " + e.title : "? ? ?";
    $("evText").textContent = found ? e.text : "Not found yet. Hint: " + HINTS[e.id];
    const chips = $("evCrew"); chips.innerHTML = "";
    if (found && data.endings[e.id].crew) {
      for (const c of data.endings[e.id].crew) { const s = document.createElement("span"); s.className = c.alive ? "alive" : "dead"; s.textContent = (c.alive ? "✔ " : "✝ ") + c.n; chips.appendChild(s); }
    }
    $("endView").classList.remove("hidden");
  };
  $("evClose").onclick = () => { $("endView").classList.add("hidden"); setTimeout(() => { viewing = false; }, 100); };
  const offP = onPress((k) => {
    if (viewing) { if (k === "e" || k === "Escape" || k === "Enter" || k === " ") $("evClose").onclick(); return; }
    if (k === "e" || k === "Enter") act(near);
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const onTap = (ev) => {
    if (viewing) return;
    ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const ts = targets();
    const hits = ray.intersectObjects(ts.map((t) => t.obj), true);
    if (hits.length) {
      let o = hits[0].object;
      const t = ts.find((t) => { let p = o; while (p) { if (p === t.obj) return true; p = p.parent; } return false; });
      if (t) { act(t); return; }
    }
    // (tap on the floor: walk there)
    const fl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
    if (ray.ray.intersectPlane(fl, hit)) walkTo = hit;
  };
  let walkTo = null;
  canvas.addEventListener("pointerdown", onTap);
  roomOff?.();
  roomOff = onUpdate((dt) => {
    if (viewing) { me.pose = "idle"; return; }
    let ix = 0, iz = 0;
    if (keys.has("w") || keys.has("ArrowUp")) iz -= 1;
    if (keys.has("s") || keys.has("ArrowDown")) iz += 1;
    if (keys.has("a") || keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("d") || keys.has("ArrowRight")) ix += 1;
    if (ix || iz) walkTo = null;
    if (walkTo) { const d = walkTo.clone().sub(me.root.position).setY(0); if (d.length() < 0.2) walkTo = null; else { d.normalize(); ix = d.x; iz = d.z; } }
    const len = Math.hypot(ix, iz);
    const p = me.root.position;
    if (len > 0) {
      ix /= len; iz /= len;
      const sp = 4.2;
      p.x += ix * sp * dt; p.z += iz * sp * dt;
      const r = Math.hypot(p.x, p.z); if (r > 15) { p.x *= 15 / r; p.z *= 15 / r; }
      for (const m of ER.monos) { const d = Math.hypot(p.x - m.position.x, p.z - m.position.z); if (d < 1.3) { p.x = m.position.x + (p.x - m.position.x) * 1.3 / d; p.z = m.position.z + (p.z - m.position.z) * 1.3 / d; } }
      const target = Math.atan2(ix, iz);
      let dy = target - yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      yaw += dy * Math.min(1, dt * 12);
      me.root.rotation.y = yaw; me.pose = "run"; me.speed = 0.8;
    } else me.pose = "idle";
    // what's close?
    near = null; let best = 2.6;
    for (const t of targets()) { const d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z); const lim = t.kind === "mono" ? 2.4 : 3.2; if (d < lim && d < best + (t.kind === "mono" ? 0 : 1)) { best = d; near = t; } }
    showPrompt(near ? near.label : null);
    if (near && near.kind !== "mono" && Math.hypot(p.x - near.pos.x, p.z - near.pos.z) < 1.4) act(near);
  });
  if (highlight) {
    const i = ENDINGS.findIndex((e) => e.id === highlight);
    if (i >= 0) { const m = ER.monos[i]; const at = m.position; me.place(at.x * 0.6, 0, at.z * 0.6 + 0.6, Math.atan2(at.x - at.x * 0.6, at.z - at.z * 0.6 - 0.6)); yaw = me.root.rotation.y; }
  }
}

showMenu();
