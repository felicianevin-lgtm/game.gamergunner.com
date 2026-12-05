// The Jupiter Incident: the story. 7 chapters, choices, quick-time events and 7 endings.
import {
  THREE, camera, canvas, clock, wait, tween, ease, onUpdate, onPress, rand, pick, keys,
  camCut, camMove, camFollow, shake, handheld, camRoll, setFov,
  cine, flashback, alarmMode, fadeIn, fadeOut, setFade, flash, splat, holdSplat, clearSplat,
  card, stamp, say, hideCaption, choice, qteMash, qtePress, hud, setHP, showPrompt, WHO,
} from "./engine.js";
import { person, talk, makeCase, makeBox, makeGun, kie, kies, swarm, removeKie, clearKies, dartTo, mat, actors } from "./actors.js";
import { blood, pool, decal, sparks, shards, burstGlow, tracer, smoke, fire, glow, clearFx, setFloor } from "./fx.js";
import { sets, useSet, currentSet, setAlarm, flickerLights, L, S, SH, SHIP, C, RF, BR } from "./sets.js";
import { sfx, setMusic } from "./sfx.js";

// ---------------- endings ----------------
export const ENDINGS = [
  { id: "all", title: "EVERYONE HOME", tag: "You saved the whole crew", icon: "🏆", color: "#2a9a5a",
    text: "Joe Bart opened the box. Joe Bart paid for it. Everyone else came home: iShowSpeed, Mateo, Kreekcraft, CASEOH and the new guy nobody wanted. The kids who laughed at Mateo watched him land on live TV." },
  { id: "hero", title: "THE HERO", tag: "They all lived. You didn't.", icon: "🕯️", color: "#3a6ad0",
    text: "You held every door. You lifted every shelf. You saved all four of them, and the KIES got you instead. They put your name on the side of the next ship: the random guy who saved everybody." },
  { id: "some", title: "THEY MADE IT HOME", tag: "You died. Some of them made it.", icon: "🚀", color: "#6a4ac0",
    text: "You didn't make it back. Some of the crew did, and they tell everyone the new guy fought harder than any of them. Some seats on the way home stayed empty." },
  { id: "survivors", title: "SURVIVORS", tag: "You lived. Not everyone did.", icon: "🩹", color: "#c08a2a",
    text: "You made it home. Not everyone did. On the launch pad there are gaps in the line where your friends should be standing. You still save their spots." },
  { id: "two", title: "THE LAST TWO", tag: "Just you and CASEOH", icon: "🤝", color: "#c05a2a",
    text: "Two people came home from Jupiter: you and CASEOH. He doesn't talk about it much. He just shares his chips with you now, and CASEOH doesn't share his chips with anybody." },
  { id: "only", title: "THE ONLY SURVIVOR", tag: "Bad ending: everyone died but CASEOH", icon: "💀", color: "#8a1a1a",
    text: "Everyone died. CASEOH came home alone, just like the records say. He never flew again. When people ask what happened on Jupiter in 2011, he only says one word: \"Keys.\"" },
  { id: "keeper", title: "THE NEW KEEPER", tag: "Secret ending: nobody came home", icon: "🗝️", color: "#a07a1a",
    text: "You asked for the box. The KIES chose you. Nobody came home from Jupiter in 2011. The Halcyon is still out there, sinking into the clouds, with one silver case floating in the dark, humming." },
];
export function endingFor(st) {
  if (st.flags.keeper) return "keeper";
  const n = ["speed", "mateo", "cree"].filter((k) => st.alive[k]).length;
  if (st.alive.you) return n === 3 ? "all" : n === 0 ? "two" : "survivors";
  return n === 3 ? "hero" : n === 0 ? "only" : "some";
}

// ---------------- the cast ----------------
WHO["Joe Bart"] = "#d8d8e4"; WHO["iShowSpeed"] = "#ff5a5a"; WHO["Mateo"] = "#6aaaff"; WHO["Kreekcraft"] = "#5aff9a"; WHO["CASEOH"] = "#ffa040";
WHO["You"] = "#ffffff"; WHO["Mission Control"] = "#ffd27a"; WHO["Ms. Porter"] = "#f0c8e0"; WHO["Tyler"] = "#ffb0b0"; WHO["Brianna"] = "#f8d0a0"; WHO["Mom"] = "#ffd0a0"; WHO["Kid"] = "#d0d0ff"; WHO["Little Mateo"] = "#8ac0ff"; WHO["SHIP"] = "#ff6060";
let cast = null;
function makeCast() {
  return {
    joe: person({ name: "Joe Bart", skin: 0xe8b896, hair: 0x8a5a30, hairStyle: "side", stripe: 0x8a8e96, tag: "BART" }),
    speed: person({ name: "iShowSpeed", skin: 0x5a3420, hair: 0x111111, hairStyle: "curly", stripe: 0xe02a2a, tag: "SPEED", bounce: 1.5 }),
    mateo: person({ name: "Mateo", skin: 0xb07a50, hair: 0x2a1a10, hairStyle: "bald", stripe: 0x2a6aff, tag: "MATEO", bulk: 1.25 }),
    cree: person({ name: "Kreekcraft", skin: 0xf0c8a8, hair: 0x6a4a2a, hairStyle: "curly", glasses: true, stripe: 0x2ac85a, tag: "KREEK" }),
    caseoh: person({ name: "CASEOH", skin: 0xeab894, hair: 0x8a4a22, hairStyle: "messy", beard: true, stripe: 0xff8a1a, tag: "CASEOH", bulk: 1.65 }),
  };
}
const FIRST = ["Gary", "Dale", "Kevin", "Todd", "Randy", "Doug", "Barry", "Steve", "Larry", "Wayne", "Carl", "Dwight", "Ronnie", "Terry", "Gus", "Norm", "Lyle", "Herb"];
const LAST = ["Pickett", "Mulberry", "Fudge", "Wimbley", "Crumb", "Dobbins", "Plunkett", "Biscoe", "Tuttle", "Higgins", "Noodleman", "Pemberton", "Gribble", "Toast"];
const SKINS = [0xf2d0b4, 0xe0b090, 0xc68a5e, 0x9a6440, 0x6a4028, 0xf0c8a0];
const HAIRS = [0x2a1a10, 0x5a3a1a, 0x8a6a3a, 0xd0b070, 0x111111, 0x8a3a1a];
const STYLES = ["short", "buzz", "side", "messy", "bald", "curly"];
export function newIdentity() {
  return { first: pick(FIRST), last: pick(LAST), skin: pick(SKINS), hair: pick(HAIRS), style: pick(STYLES), beard: Math.random() < 0.25, glasses: Math.random() < 0.2 };
}
let you = null, youId = null;
function makeYou(id) {
  if (you && youId === id) return you;
  if (you) { you.root.removeFromParent(); actors.splice(actors.indexOf(you), 1); }
  youId = id;
  you = person({ name: "You", skin: id.skin, hair: id.hair, hairStyle: id.style, beard: id.beard, glasses: id.glasses, stripe: 0x9a9aa2, tag: "ROOKIE" });
  return you;
}
export function getYou(id) { return makeYou(id); }
let extras = null;
function makeExtras() {
  const kids = [];
  const shirts = [0xd04040, 0x40a0d0, 0x40c070, 0xe0c040, 0x9050d0, 0xf08030, 0x606060, 0xe070b0, 0x3050a0, 0x70a030, 0xc0c0c0, 0x8a4a2a, 0x20a0a0];
  const styles = ["short", "long", "curly", "buzz", "bun", "side", "messy"];
  for (let i = 0; i < 13; i++) kids.push(person({ name: "Kid", casual: true, kid: true, skin: pick(SKINS), hair: pick(HAIRS), hairStyle: styles[i % styles.length], shirt: shirts[i], pants: pick([0x2a2d3a, 0x3a4a7a, 0x5a4a3a]) }));
  return {
    kids,
    lilMateo: person({ name: "Little Mateo", casual: true, kid: true, skin: 0xb07a50, hair: 0x1a1008, hairStyle: "bald", shirt: 0x2a6aff, pants: 0x3a3a4a }),
    teenMateo: person({ name: "Mateo", casual: true, skin: 0xb07a50, hair: 0x1a1008, hairStyle: "bald", shirt: 0x5a5a6a, pants: 0x2a2a3a, scale: 0.92 }),
    teacher: person({ name: "Ms. Porter", casual: true, skin: 0xf0d0b8, hair: 0xa05a2a, hairStyle: "bun", shirt: 0x8a3a6a, pants: 0x3a2a3a, glasses: true }),
    mom: person({ name: "Mom", casual: true, skin: 0xb88058, hair: 0x1a1008, hairStyle: "long", shirt: 0xc8a060, pants: 0x3a3a4a }),
  };
}

// ---------------- helpers ----------------
const G = () => sets[currentSet()].g;
function stage(name) {
  for (const a of actors) { a.root.removeFromParent(); a.hold(null); a.look = null; a.talking = false; }
  clearKies(); clearSplat();
  const s = useSet(name);
  setAlarm(false); alarmMode(false); flashback(false); camRoll(0); handheld(0.015);
  return s;
}
function put(a, x, z, ry = 0, pose = "idle", y = 0) {
  G().add(a.root); a.revive(); a.place(x, y, z, ry); a.pose = pose; a.root.visible = true; return a;
}
const hv = new THREE.Vector3();
function head(a) { a.root.updateMatrixWorld(true); a.headG.getWorldPosition(hv); return hv.clone().add(new THREE.Vector3(0, 0.15 * a.root.scale.y, 0)); }
function fwd(a) { const r = a.root.rotation.y; return new THREE.Vector3(Math.sin(r), 0, Math.cos(r)); }
function closeOn(a, d = 1.4, side = 0.35, up = 0.05, fov = 38) { // a camera in front of someone's face
  const h = head(a), f = fwd(a), r = new THREE.Vector3(f.z, 0, -f.x);
  const p = h.clone().addScaledVector(f, d).addScaledVector(r, side); p.y += up;
  camCut(p.toArray(), h.toArray(), fov);
}
function overShoulder(a, b, back = 1.1, side = 0.45, fov = 40) { // behind a's shoulder, looking at b
  const ha = head(a), hb = head(b);
  const dir = hb.clone().sub(ha).setY(0).normalize(), r = new THREE.Vector3(dir.z, 0, -dir.x);
  const p = ha.clone().addScaledVector(dir, -back).addScaledVector(r, side); p.y += 0.08;
  camCut(p.toArray(), hb.clone().add(new THREE.Vector3(0, -0.05, 0)).toArray(), fov);
}
async function line(a, text, o = {}) {
  if (!a) { await say("", text, o); return; }
  talk(a, true);
  if (o.expr) a.setExpr(o.expr);
  await say(a.name, text, o);
  talk(a, false);
  if (o.expr && !o.keepExpr) a.setExpr("neutral");
}
const think = (t) => say("", "<em>" + t + "</em>");
function lookAll(target, ...as) { for (const a of as) if (a) a.look = target; }
let launchOn = false;

// ======================================================================
//  CHAPTERS
// ======================================================================
export async function runChapter(i, st) { await CHAPTERS[i](st); }
export const CHAPTER_NAMES = ["THE NEW GUY", "SIX MONTHS TO JUPITER", "MATEO", "ARRIVAL", "THE KIES", "NO ONE LEFT BEHIND", "YOU WERE SUPPOSED TO DIE"];
export const CHAPTERS = [ch1, ch2, ch3, ch4, ch5, ch6, ch7];
function setup(st) {
  if (!cast) cast = makeCast();
  if (!extras) extras = makeExtras();
  makeYou(st.id);
  return cast;
}

// ---------------- CHAPTER 1: THE NEW GUY ----------------
async function ch1(st) {
  const { joe, speed, mateo, cree, caseoh } = setup(st);
  stage("launch"); L.dayMode(false);
  L.stack.position.y = 0; L.stack.visible = true; L.banner.visible = true;
  put(joe, -2.6, 0, 0, "thumbs"); put(speed, -1.3, 0, 0, "cheer"); put(mateo, 0, 0, 0, "idle"); put(cree, 1.3, 0, 0, "wave"); put(caseoh, 2.75, 0, 0, "laugh");
  mateo.setExpr("smile"); caseoh.setExpr("laugh"); joe.setExpr("smile"); speed.setExpr("laugh"); cree.setExpr("smile");
  put(you, 9, 10, -2.4, "idle");
  cine(true);
  camCut([38, 9, 46], [0, 22, -62], 45);
  setFade(1); fadeIn(2.5);
  await card("CHAPTER 1", "THE NEW GUY", "Launch Pad 9 &nbsp;·&nbsp; March 3, 2011 &nbsp;·&nbsp; 4:12 AM", 3.4);
  camMove([20, 4, 22], [0, 14, -40], 7, ease.io);
  await say("Mission Control", "Halcyon crew, this is Mission Control. Five minutes for the photo, then we load up.");
  await say("Mission Control", "Six months to Jupiter, people. Smile like you mean it.");
  camCut([0, 1.55, 7.5], [0, 1.25, 0], 34);
  await wait(0.4);
  await say("Mission Control", "Okay... three... two... one...");
  flash("#fff", 1); shake(0.02); sfx.shutter();
  await wait(1.1);
  for (const a of [joe, speed, mateo, cree, caseoh]) { a.pose = "idle"; a.setExpr("neutral"); }
  camMove([0.5, 1.7, 5.5], [0, 1.4, 0], 3);
  await say("Mission Control", "Wait. Hold on. We've got a <em>sixth seat</em>. Dr. Hollis broke his leg last night.");
  await say("Mission Control", "We sent a replacement.");
  // you walk in
  lookAll(you, joe, speed, mateo, cree, caseoh);
  camCut([6.5, 1.6, 4.5], [8, 1.2, 8], 42);
  const walk = you.walkTo(4.1, 1.3, 1.5);
  camMove([1.2, 1.7, 5.2], [4.4, 1.3, 1.4], 4.2);
  await walk;
  you.faceTo(0, 0); you.look = mateo;
  closeOn(speed, 1.3, -0.3);
  await line(speed, "Who is THAT?? Bro walked in like a side character!", { expr: "shock" });
  camCut([3.6, 1.6, 4.4], [4.1, 1.45, 1.3], 36);
  await say("", `Your custom skin is <em>turned off</em> for this mission. You are a random guy.`, { hold: 2.6 });
  await say("", `You are <em>ROOKIE ${st.id.first.toUpperCase()} ${st.id.last.toUpperCase()}</em>. Nobody knows who you are. Not even you.`, { hold: 3 });
  closeOn(caseoh, 1.6, 0.3);
  await line(caseoh, "Welcome aboard, little man.", { expr: "smile" });
  await line(caseoh, "Quick rule. You touch my chips, you're walking to Jupiter.", { expr: "angry" });
  closeOn(cree, 1.3, -0.25);
  await line(cree, "They replaced a <em>rocket scientist</em> with... him? Do you even know what a gravity ring is?", { expr: "angry" });
  closeOn(mateo, 1.4, 0.25);
  mateo.setExpr("smile");
  await line(mateo, "Ignore them. Everybody's new once. I'm Mateo. I fly the ship.", { expr: "smile" });
  await line(mateo, "Stick with me, rookie. You'll be fine.", { expr: "smile" });
  // Joe and the case
  const kase = makeCase(); joe.hold(kase, 1);
  const jw = joe.walkTo(2.9, 1.1, 1.1);
  camCut([1.4, 1.7, 3.6], [2.4, 1.3, 0.8], 40);
  await jw; joe.faceTo(4.1, 1.3); joe.look = you;
  overShoulder(you, joe, 1.0, 0.4, 36);
  await line(joe, "Joe Bart. Cargo specialist.", { expr: "smile", keepExpr: true });
  await line(joe, "Hey, rookie. Carry this on board for me? Careful. It's... <em>fragile</em>.", { keepExpr: true });
  closeOn(joe, 1.0, 0.2, 0, 32);
  const c1 = await choice("Joe wants you to carry his silver case.", ["Carry Joe's case", "\"Carry your own stuff, Joe.\""], 10, 1);
  if (c1 === 0) {
    st.flags.carried = true;
    joe.hold(null); you.hold(kase, 1); you.pose = "idle";
    camCut([4.6, 1.2, 2.4], [4.1, 0.9, 1.3], 30);
    shake(0.004); handheld(0.03);
    await think("It's warm. And it's... humming?");
    handheld(0.015);
    closeOn(joe, 1.0, -0.2, 0, 30);
    await line(joe, "Don't open it. <em>Ever.</em>", { expr: "evil", keepExpr: true });
    await wait(0.8); joe.setExpr("smile");
  } else {
    st.flags.refusedJoe = true;
    joe.setExpr("neutral");
    await wait(0.6);
    await line(joe, "...Sure. No problem.");
    await wait(1.0);
    await think("He's still staring at you. He hasn't blinked.");
    await line(joe, "Be careful up there, rookie. Space is a long way from home.", { expr: "evil" });
  }
  await say("Mission Control", "Crew, board the Halcyon. T-minus thirty minutes.");
  await fadeOut(1.2);
  // ---- LAUNCH ----
  for (const a of [joe, speed, mateo, cree, caseoh, you]) a.root.removeFromParent();
  L.banner.visible = false;
  camCut([70, 4, 40], [0, 26, -62], 48);
  fadeIn(1.5);
  await say("Mission Control", "T-minus ten... nine... eight... seven...", { hold: 1.2 });
  launchOn = true; startLaunchFx(); sfx.ignition();
  shake(0.05);
  await say("Mission Control", "Main engine start... four... three... two... one...", { hold: 1.0 });
  shake(0.3); sfx.liftoff();
  await say("Mission Control", "<em>LIFTOFF!</em> Liftoff of the Halcyon, and the first crew to Jupiter!", { hold: 0.5, keep: true });
  const y0 = L.stack.position.y;
  camMove([60, 3, 30], [0, 120, -62], 9, ease.in, 55);
  await tween(9, (k) => { L.stack.position.y = y0 + k * k * 460; shake(0.25 * (1 - k)); }, ease.lin);
  hideCaption();
  launchOn = false;
  await fadeOut(1.2);
  // ---- orbit ----
  stage("space");
  S.ship.position.set(3880, -180, 3900); S.ship.rotation.set(0, -2.4, 0); S.ship.visible = true; S.pod.visible = false;
  camCut([3900, -172, 3880], [3880, -180, 3900], 50);
  fadeIn(2);
  camMove([3870, -176, 3920], [3880, -182, 3896], 8, ease.io);
  await tween(8, (k) => { S.ship.position.x = 3880 - k * 6; S.ship.position.z = 3900 + k * 4; }, ease.lin).then(() => {});
  await card("", "SIX MONTHS TO JUPITER", "The Halcyon's engines burn. Earth gets smaller every day.", 2.6);
  await fadeOut(1.2);
}
function startLaunchFx() {
  const off = onUpdate(() => {
    if (!launchOn) { off(); return; }
    for (const n of L.nozzles) {
      const p = n.clone().add(L.stack.position);
      fire(p, rand(3, 6), new THREE.Vector3(rand(-2, 2), -rand(20, 40), rand(-2, 2)), rand(0.25, 0.5));
      if (Math.random() < 0.6) smoke(new THREE.Vector3(p.x + rand(-4, 4), Math.max(1, p.y - 4), p.z + rand(-4, 4)), rand(16, 30), new THREE.Vector3(rand(-6, 6), rand(1, 4), rand(-2, 8)), rand(4, 7), 0xd8d0c8, 0.45);
    }
    if (L.stack.position.y < 30 && Math.random() < 0.7) smoke(new THREE.Vector3(rand(-30, 30), 2, -62 + rand(-20, 20)), rand(20, 40), new THREE.Vector3(rand(-14, 14), rand(0.5, 2), rand(0, 12)), rand(5, 8), 0xffd8b0, 0.5);
  });
}

// ---------------- CHAPTER 2: SIX MONTHS TO JUPITER ----------------
async function ch2(st) {
  const { joe, speed, mateo, cree, caseoh } = setup(st);
  stage("ship"); SHIP.setJupiter(0.05); SHIP.setDoor(1);
  const X = SH.mess;
  put(speed, X - 1.6, -1.3, 0, "sit"); put(mateo, X, -1.3, 0, "sit"); put(cree, X - 0.8, 1.3, Math.PI, "sit");
  put(caseoh, X + 1.2, 1.3, Math.PI, "sit"); put(you, X + 1.6, -1.3, 0, "sit");
  put(joe, X - 4.2, -3.3, 0.6, "idle");
  lookAll(caseoh, speed, mateo, cree, you);
  cine(true);
  camCut([X + 4.2, 2.6, 3.6], [X, 0.9, 0], 46);
  fadeIn(1.5);
  await card("CHAPTER 2", "SIX MONTHS TO JUPITER", "The Halcyon &nbsp;·&nbsp; Month 2", 3);
  camMove([X + 2.6, 1.6, 2.6], [X + 1.2, 1.1, 1.3], 3);
  await line(caseoh, "This space food is <em>terrible</em>.", { expr: "angry" });
  await wait(0.4);
  await line(caseoh, "...I'm gonna need four more.", { expr: "smile" });
  await wait(0.9);
  speed.pose = "idle";
  speed.place(X - 1.6, 0, -2.2, 0.3);
  speed.look = you;
  closeOn(speed, 1.4, 0.3);
  await line(speed, "Yo, rookie! Race me down the corridor. Loser cleans the space toilet!", { expr: "smile" });
  camCut([X - 2.5, 1.3, -4], [X - 1.6, 1.4, -2.2], 36); // (Joe in the back of the shot)
  joe.look = you;
  const c2 = await choice("iShowSpeed wants to race.", ["Race him", "\"Nah, I'm good.\""], 9, 1);
  if (c2 === 0) {
    st.flags.raced = true;
    await fadeOut(0.6);
    stage("ship");
    const RX = SH.run;
    put(speed, RX - 0.8, -2, Math.PI, "idle"); put(you, RX + 0.8, -2, Math.PI, "idle");
    put(caseoh, RX + 0.3, -1, Math.PI, "idle");
    camCut([RX, 1.4, -5.5], [RX, 1.2, -1.6], 44);
    fadeIn(0.5);
    await line(caseoh, "On your marks... get set...");
    await line(caseoh, "GO!", { hold: 0.3 });
    speed.pose = "run"; you.pose = "run"; speed.speed = 1.2; you.speed = 1.2;
    let sp = 0, yz = -2, sz = -2;
    camFollow(() => ({ pos: new THREE.Vector3(RX + 0.9, 1.9, Math.max(yz, sz) + 3.4), look: new THREE.Vector3(RX, 1.2, Math.min(yz, sz) - 3) })); // (inside the corridor, behind the runners)
    const offRun = onUpdate((dt) => { sz -= dt * 7.5; yz -= dt * (5 + sp * 0.6); speed.root.position.z = sz; you.root.position.z = yz; });
    let presses = 0; const offP = onPress((k) => { if (k === " " || k === "tap") { presses++; sp = Math.min(6, sp + 0.7); } });
    const offD = onUpdate((dt) => { sp = Math.max(0, sp - dt * 3); });
    const won = await qteMash("RACE! MASH", " ", 12, 5.5, 0.8);
    offP(); offD();
    if (won) { const off2 = onUpdate(() => { if (yz > sz - 2) yz -= 0.2; }); await wait(0.6); off2(); }
    await wait(0.8); offRun();
    speed.pose = "idle"; you.pose = "idle"; camFollow(null);
    camCut([RX + 1.2, 1.6, Math.min(yz, sz) - 3], [RX, 1.3, Math.min(yz, sz)], 40);
    speed.look = you; you.look = speed;
    if (won) {
      st.flags.wonRace = true;
      await line(speed, "NO WAY. NO WAY! You CHEATED! Rematch! REMATCH!", { expr: "yell" });
      await line(speed, "...Okay, okay. You're cool, rookie. You're cool.", { expr: "smile" });
    } else {
      speed.pose = "cheer";
      await line(speed, "SEWEEEY! Too slow! Enjoy the space toilet!", { expr: "laugh" });
      speed.pose = "idle";
      await line(speed, "Nah, for real though, you tried. Respect.", { expr: "smile" });
    }
    st.flags.speedBond = true;
    await fadeOut(0.8);
  } else {
    speed.setExpr("angry");
    await line(speed, "Boring! Bro's an NPC! Even the NPC skin is boring!", { expr: "angry" });
    await line(caseoh, "Leave him alone. More pudding for me.", { expr: "smile" });
    await fadeOut(0.8);
  }
  // ---- MONTH 4, 3:12 AM ----
  stage("ship");
  const CX = SH.corridor;
  setAlarmDim(true);
  put(you, CX, -6, Math.PI, "walk"); put(cree, CX + 0.4, -14, 0, "type");
  cine(true);
  stamp("MONTH 4 · 3:12 AM");
  camCut([CX - 1, 1.5, -2], [CX, 1.3, -10], 44);
  fadeIn(1.2);
  const w1 = you.walkTo(CX, -12.4, 1.1);
  camMove([CX - 0.8, 1.6, -9], [CX + 0.3, 1.3, -14], 5.5);
  await w1; stamp("");
  cree.pose = "idle"; cree.faceTo(CX, -12.4); cree.look = you; you.look = cree;
  closeOn(cree, 1.3, -0.25);
  await line(cree, "Rookie. You're awake. Good. Look at this.", { expr: "scared" });
  await line(cree, "Something in the cargo bay is putting out energy. Like a LOT of energy. And it's getting stronger every week.");
  await line(cree, "Ship records say the only thing back there is Joe's \"science equipment.\"", { expr: "angry" });
  overShoulder(cree, you, 1.0, 0.4);
  const c3 = await choice("Kreekcraft wants to check the cargo bay.", ["\"Let's go look.\"", "\"Go to sleep, Kreek.\""], 10, 1);
  if (c3 === 0) {
    st.flags.sawJoe = true; st.flags.creeBond = true;
    await fadeOut(0.8);
    stage("ship"); setAlarmDim(true);
    const BX = SH.cargo;
    const box = makeBox(); box.position.set(BX, 0.3, 0); G().add(box); box.userData.glow.intensity = 4;
    put(joe, BX - 0.2, 1.3, Math.PI, "kneelHold");
    put(you, BX + 4.5, 5.6, -2.5, "idle"); put(cree, BX + 5.4, 5.2, -2.5, "idle");
    camCut([BX + 6.5, 1.5, 6.5], [BX, 1, 0.5], 40);
    fadeIn(1);
    await wait(0.8);
    camMove([BX + 3, 1.3, 3.2], [BX - 0.2, 0.9, 1.0], 5);
    await line(joe, "<em>Soon.</em> Just a little longer.", { hold: 2 });
    await line(joe, "Then you can all come out and play.", { hold: 2.2 });
    const glowOff = onUpdate(() => { box.userData.glow.intensity = 3 + Math.sin(clock.t * 6) * 2; });
    await think("Something inside the box is... singing?");
    cree.pose = "walk"; await wait(0.25); cree.pose = "idle";
    sparks(new THREE.Vector3(BX + 5.2, 0.05, 4.9), 6, 2);
    shake(0.02);
    sfx.clank();
  await say("", "<em>CLANK.</em>", { hold: 0.8 });
    await wait(0.5);
    joe.pose = "idle"; await joe.turnTo(BX + 4.8, 5.4, 1.6); joe.look = you;
    closeOn(joe, 1.1, 0.2, 0.02, 30);
    joe.setExpr("smile");
    await wait(0.8);
    await line(joe, "Couldn't sleep?", { keepExpr: true });
    await line(joe, "...Me neither.", { keepExpr: true });
    await line(joe, "Go back to bed. Both of you.", { expr: "evil", keepExpr: true });
    glowOff();
    camCut([BX + 5.6, 1.6, 7], [BX + 5, 1.5, 5.3], 40);
    cree.look = you;
    await line(cree, "Okay. That was the creepiest thing I've ever seen.", { expr: "scared" });
    if (st.flags.carried) {
      await think("You carried that case on board. It hummed the same way.");
      const c4 = await choice("Tell the rest of the crew about Joe?", ["Tell the crew", "Keep quiet"], 10, 1);
      if (c4 === 0) {
        st.flags.warned = true;
        await fadeOut(0.6);
        stage("ship"); SHIP.setJupiter(0.12);
        put(mateo, -1, 1.2, Math.PI, "idle"); put(caseoh, 1.4, 0.8, -2.6, "idle"); put(speed, -2.6, 0, 2.2, "idle"); put(you, 0.2, -1.6, 0, "idle"); put(cree, 1.6, -1.4, -0.4, "idle");
        lookAll(you, mateo, caseoh, speed, cree);
        camCut([3, 1.8, -3], [0, 1.2, 0.4], 45); fadeIn(0.6);
        await line(caseoh, "Joe's weird. But he's not <em>whisper-to-a-box-at-3-AM</em> weird.", { expr: "angry" });
        await line(cree, "He literally was. We saw it.", { expr: "angry" });
        await line(mateo, "Okay. Everybody keep an eye on Joe. CASEOH, you hold on to the armory key.");
        await line(caseoh, "Finally. Some responsibility.", { expr: "smile" });
      }
    }
    await fadeOut(1);
  } else {
    await line(cree, "Fine. But if we all die, I'm telling everyone I was right.", { expr: "angry" });
    cree.walkTo(CX, -30, 1.3);
    camCut([CX - 0.8, 1.6, -9.5], [CX, 1.3, -18], 40);
    await wait(2.4);
    await think("He's probably fine.");
    await fadeOut(1);
  }
  setAlarmDim(false);
}
function setAlarmDim(on) { SHIP.dim = on; }

// ---------------- CHAPTER 3: MATEO ----------------
async function ch3(st) {
  const { mateo } = setup(st);
  const E = extras;
  stage("ship"); SHIP.setJupiter(0.32);
  const OX = SH.obs;
  put(mateo, OX - 0.5, 1.9, 0, "sit");
  put(you, OX + 0.5, -2.8, 0, "walk");
  cine(true);
  camCut([OX + 3.2, 1.6, -2.6], [OX - 0.3, 1.2, 2], 44);
  fadeIn(1.5);
  await card("CHAPTER 3", "MATEO", "The Halcyon &nbsp;·&nbsp; Month 6 &nbsp;·&nbsp; 11 days from Jupiter", 3);
  await you.walkTo(OX + 0.6, 1.9, 1.1);
  you.root.rotation.y = 0; you.pose = "sit";
  camCut([OX + 0.05, 1.35, 6.5], [OX + 0.05, 1.1, 1.9], 38); // (from outside the window, looking in)
  await wait(1.5);
  camCut([OX + 2.1, 1.15, 3.1], [OX - 0.5, 1.05, 1.9], 36);
  mateo.look = SHIP.jupiter.position;
  await line(mateo, "Can't sleep either, huh?");
  await line(mateo, "Look at it. Every day it gets a little bigger.");
  mateo.look = you;
  closeOn(mateo, 1.3, 0.3, 0, 34);
  await line(mateo, "You know, when I was a kid, I told everybody I was gonna go to Jupiter.");
  await line(mateo, "You wanna know what they said?", { expr: "sad" });
  await fadeOut(1.2);
  // ---- FLASHBACK: the classroom ----
  stage("class"); flashback(true); cine(true);
  const kids = E.kids;
  const order = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14];
  let ki = 0;
  for (const di of order) {
    const d = C.desks[di];
    if (di === 7) continue;
    if (ki >= kids.length) break;
    put(kids[ki], d.x, d.z, Math.PI, "sit"); kids[ki].root.position.y = 0.0; ki++;
  }
  const lm = E.lilMateo, tyler = kids[0], bri = kids[1];
  put(lm, C.desks[7].x, C.desks[7].z, Math.PI, "sit");
  put(E.teacher, -1.5, -3.6, 0, "idle");
  for (const k of kids) k.look = E.teacher;
  lm.look = E.teacher;
  stamp("ROOM 14 · SEPTEMBER 2000");
  camCut([5, 2.4, 4.5], [-1, 1, -2.5], 46);
  fadeIn(1.8);
  camMove([3.2, 1.8, 3.4], [-1, 1.1, -2.6], 6);
  await line(E.teacher, "Okay, class! Big question today. What do you want to be when you grow up?");
  await line(E.teacher, "Tyler?");
  tyler.pose = "raise";
  await line(tyler, "An NBA player!", { expr: "smile" });
  tyler.pose = "sit";
  await line(E.teacher, "Great! Brianna?");
  await line(bri, "A doctor! Like my mom!", { expr: "smile" });
  await line(E.teacher, "Wonderful. And... Mateo?");
  stamp("");
  for (const k of kids) k.look = lm;
  lm.pose = "idle"; lm.root.position.z -= 0.3;
  camCut([C.desks[7].x + 0.6, 0.95, C.desks[7].z - 1.6], [C.desks[7].x, 0.95, C.desks[7].z], 34);
  await wait(0.5);
  await line(lm, "An astronaut.", { expr: "smile" });
  await line(lm, "I'm gonna go to <em>Jupiter</em>.", { expr: "smile", keepExpr: true });
  hideCaption();
  await wait(1.4);
  camCut([0, 2.6, 5.5], [0, 0.9, 0], 52);
  await wait(0.6);
  for (const k of kids) { k.pose = "laugh"; k.setExpr("laugh"); }
  shake(0.01);
  await say("", "<em>The whole class laughs.</em>", { hold: 1.6 });
  closeOn(tyler, 1.1, 0.25, 0, 34);
  await line(tyler, "JUPITER?! Your family doesn't even have a CAR!", { expr: "laugh", keepExpr: true });
  await line(kids[3], "Space Boy! SPACE BOY!", { expr: "laugh", keepExpr: true });
  camCut([-2.2, 1.6, -0.8], [-1.5, 1.5, -3.6], 36);
  await line(E.teacher, "Okay, okay, settle down... Mateo, honey, maybe pick something a little more... <em>realistic?</em>", { expr: "smile" });
  // Tyler takes his drawing
  const draw = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), new THREE.MeshStandardMaterial({ map: rocketDrawing(), side: THREE.DoubleSide }));
  tyler.hold(draw, 1); draw.rotation.set(-1.2, 0, 0); draw.position.y = -0.66;
  tyler.pose = "raise";
  camCut([C.desks[0].x + 1.4, 1.5, C.desks[0].z + 1.6], [C.desks[0].x, 1.2, C.desks[0].z], 40);
  await line(tyler, "Look! He drew his little rocket! <em>Space Boy's rocket!</em>", { expr: "laugh", keepExpr: true });
  tyler.pose = "point";
  draw.removeFromParent(); G().add(draw);
  const p0 = new THREE.Vector3(C.desks[0].x + 0.3, 1.4, C.desks[0].z), p1 = new THREE.Vector3(-5.4, 0.45, -4.4);
  draw.position.copy(p0);
  camCut([-4.2, 1.3, -2.6], [-5.4, 0.6, -4.4], 40);
  await tween(1.1, (k) => { draw.position.lerpVectors(p0, p1, k); draw.position.y += Math.sin(k * Math.PI) * 1.2; draw.rotation.z += 0.2; }, ease.lin);
  await wait(0.6);
  for (const k of kids) { k.pose = "sit"; k.setExpr("neutral"); }
  lm.pose = "sit"; lm.root.position.z += 0.3; lm.setExpr("sad"); lm.pose = "sad";
  camCut([C.desks[7].x, 0.95, C.desks[7].z - 2.4], [C.desks[7].x, 0.85, C.desks[7].z], 40);
  camMove([C.desks[7].x, 0.9, C.desks[7].z - 1.1], [C.desks[7].x, 0.8, C.desks[7].z], 5, ease.io, 30);
  await wait(2.2);
  await line(mateo, "Everybody laughed. Even the teacher.", { hold: 2.4 });
  await fadeOut(1.4);
  // ---- FLASHBACK: the rooftop ----
  stage("roof"); flashback(true); cine(true);
  put(lm, 1.6, 0.6, -2.2, "idle"); lm.scale = 1; lm.root.scale.setScalar(0.66); lm.setExpr("neutral");
  put(E.mom, -2.4, 3.2, 2.4, "idle");
  lm.look = RF.jupiterDot.position;
  stamp("THE ROOF · 2003");
  camCut([4.5, 1.2, 4], [1.8, 1.1, 0.3], 44);
  fadeIn(1.8);
  await wait(1);
  const mw = E.mom.walkTo(0.4, 1.4, 0.9);
  await line(E.mom, "Mijo, it's almost midnight. What are you doing up here?");
  await mw; E.mom.faceTo(1.6, 0.6); E.mom.look = lm; stamp("");
  lm.look = E.mom;
  closeOn(lm, 1.2, -0.3, 0.1, 38);
  await line(lm, "Look, Mom. That bright one. That's Jupiter.", { expr: "smile" });
  lm.setExpr("sad");
  await line(lm, "Everybody says I can't go.", { expr: "sad", keepExpr: true });
  E.mom.pose = "kneelHold";
  camCut([2.4, 0.9, 3.2], [1, 0.75, 1], 36);
  await wait(0.8);
  await line(E.mom, "Mateo. Look at me.");
  await line(E.mom, "<em>Everybody</em> isn't you.");
  await line(E.mom, "Don't you ever let them make you small.");
  lm.setExpr("smile");
  camMove([1.6, 1.2, 1.8], [40, 50, -120], 6, ease.io, 40);
  await wait(4);
  await fadeOut(1.4);
  // ---- MONTAGE: the bedroom ----
  stage("bedroom"); flashback(true); cine(true);
  const tm = E.teenMateo;
  put(tm, 0, -1.65, Math.PI, "type"); tm.look = new THREE.Vector3(0, 0.8, -2.4);
  for (const b of BR.books) b.visible = false;
  for (const l of BR.letters) l.visible = false;
  stamp("2004 – 2010");
  camCut([1.8, 1.6, 0.6], [0, 1, -2.2], 44);
  fadeIn(1);
  await say("", "<em>So he studied.</em>", { hold: 1.4 });
  for (let i = 0; i < BR.books.length; i++) { BR.books[i].visible = true; await wait(0.22); }
  await say("", "<em>Every night. Every weekend.</em>", { hold: 1.6 });
  stamp("");
  const L3 = BR.letters;
  const showLetter = async (i, x, z, rot) => { L3[i].visible = true; L3[i].position.set(x, 0.81 + i * 0.002, z); L3[i].rotation.z = rot; };
  camCut([0.2, 1.75, -1.6], [0.1, 0.8, -2.35], 40);
  await showLetter(0, 0.4, -2.3, 0.2); flash("#fff", 0.3); sfx.stamp();
  await say("", "<em>Rejected.</em>", { hold: 1 });
  await showLetter(1, 0.55, -2.35, -0.15); flash("#fff", 0.3); sfx.stamp();
  await say("", "<em>Rejected.</em>", { hold: 1 });
  await showLetter(2, 0.3, -2.45, 0.4); flash("#fff", 0.3); sfx.stamp();
  await say("", "<em>Rejected again.</em>", { hold: 1.2 });
  tm.pose = "sad"; tm.setExpr("sad");
  camCut([1.4, 1.3, -0.6], [0, 1.2, -1.65], 36);
  await wait(1.2);
  await say("", "<em>He applied a fourth time.</em>", { hold: 1.6 });
  camCut([0.2, 1.75, -1.6], [0.35, 0.8, -2.35], 36);
  await showLetter(3, 0.35, -2.3, 0.05); flash("#fff", 0.5); sfx.stamp(); setTimeout(() => sfx.win(), 900);
  await wait(1.6);
  tm.pose = "cheer"; tm.setExpr("laugh");
  camCut([1.8, 1.5, 0.4], [0, 1.3, -1.65], 44);
  shake(0.02);
  await line(tm, "I GOT IN! MOM! MOOOM! I GOT IN!", { expr: "laugh", keepExpr: true });
  await wait(0.6);
  await fadeOut(1.4);
  // ---- back to the ship ----
  stage("ship"); SHIP.setJupiter(0.32); flashback(false);
  put(mateo, OX - 0.5, 1.9, 0, "sit"); put(you, OX + 0.6, 1.9, 0, "sit");
  mateo.look = you; you.look = mateo;
  cine(true);
  closeOn(mateo, 1.3, 0.3, 0, 34);
  fadeIn(1.2);
  await line(mateo, "Every single kid in that room laughed at me.");
  mateo.look = SHIP.jupiter.position;
  await line(mateo, "And now I'm the one looking at Jupiter.", { expr: "smile" });
  mateo.look = you;
  camCut([OX + 2.1, 1.15, 3.1], [OX, 1.05, 1.9], 36);
  const c5 = await choice("What do you tell Mateo?", ["\"They'll stop laughing when you get home.\"", "\"Honestly... I kinda get why they laughed.\""], 10, 0);
  if (c5 === 0) {
    st.flags.mateoTrust = true;
    closeOn(mateo, 1.3, 0.3, 0, 34);
    await line(mateo, "When we get home...", { expr: "smile", keepExpr: true });
    await line(mateo, "I like that. Thanks, rookie.", { expr: "smile" });
    mateo.pose = "point"; await wait(0.8); mateo.pose = "sit";
    await say("", "<em>Mateo gives you a fist bump.</em>", { hold: 1.4 });
  } else {
    mateo.setExpr("sad");
    closeOn(mateo, 1.3, 0.3, 0, 34);
    await wait(1.2);
    await line(mateo, "...Yeah. Everybody does.", { expr: "sad", keepExpr: true });
    mateo.look = SHIP.jupiter.position; mateo.pose = "sad";
    await wait(1.6);
  }
  await fadeOut(1.4);
}
function rocketDrawing() {
  const c = document.createElement("canvas"); c.width = 280; c.height = 200;
  const x = c.getContext("2d"); x.fillStyle = "#fafaf0"; x.fillRect(0, 0, 280, 200);
  x.strokeStyle = "#2a2aa0"; x.lineWidth = 4; x.beginPath(); x.moveTo(140, 30); x.lineTo(170, 90); x.lineTo(170, 150); x.lineTo(110, 150); x.lineTo(110, 90); x.closePath(); x.stroke();
  x.fillStyle = "#e05a2a"; x.beginPath(); x.moveTo(115, 150); x.lineTo(140, 190); x.lineTo(165, 150); x.fill();
  x.fillStyle = "#d8a050"; x.beginPath(); x.arc(230, 50, 28, 0, 7); x.fill();
  x.fillStyle = "#222"; x.font = "16px 'Special Elite'"; x.fillText("ME →", 30, 120); x.fillText("JUPITER", 196, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------- CHAPTER 4: ARRIVAL ----------------
async function ch4(st) {
  const { joe, speed, mateo, cree, caseoh } = setup(st);
  stage("space");
  S.ship.visible = true; S.pod.visible = false;
  S.ship.position.set(-120, 60, 560); S.ship.rotation.set(0, Math.PI * 0.92, 0);
  cine(true);
  camCut([-90, 64, 600], [-100, 50, 500], 50);
  fadeIn(2.5);
  const mv = tween(14, (k) => { S.ship.position.set(-120 + k * 90, 60 - k * 18, 560 - k * 120); }, ease.lin);
  camMove([-150, 70, 520], [0, 0, 0], 14, ease.io, 55);
  await card("CHAPTER 4", "ARRIVAL", "Jupiter orbit &nbsp;·&nbsp; September 9, 2011", 4);
  await mv;
  // the bridge
  stage("ship"); SHIP.setJupiter(1.5);
  put(mateo, 0, 2.6, 0, "sit"); put(cree, -4, 2.6, 0, "sit"); put(speed, 2.2, 1.2, 0, "cheer"); put(caseoh, -2, 0.4, 0.3, "idle"); put(you, 1.4, -0.4, 0.2, "idle");
  lookAll(SHIP.jupiter.position, speed, caseoh, you, cree);
  mateo.root.position.y = 0; cine(true);
  camCut([0, 2.2, -4.5], [0, 2.2, 8], 52);
  fadeIn(1.2);
  camMove([0.4, 1.7, -2.5], [0, 2.4, 8], 5);
  speed.setExpr("laugh");
  await line(speed, "WE'RE AT JUPITER! CHAT! WE'RE AT JUPITER!!", { expr: "laugh", keepExpr: true });
  closeOn(caseoh, 1.6, 0.4);
  caseoh.look = SHIP.jupiter.position;
  await line(caseoh, "It looks like a giant cinnamon roll.", { expr: "smile" });
  await line(cree, "It's a gas giant. You could fit thirteen hundred Earths inside it.", { expr: "angry" });
  await line(caseoh, "...A giant cinnamon roll.", { expr: "smile" });
  closeOn(mateo, 1.2, 0.3, 0, 34);
  mateo.look = you;
  if (st.flags.mateoTrust) await line(mateo, "Hey, rookie. Look where we are. We made it.", { expr: "smile" });
  else await line(mateo, "Eleven years. I've waited eleven years for this.", { expr: "smile" });
  cree.pose = "idle"; cree.place(-4, 0, 2.2, Math.PI); cree.look = speed;
  camCut([-2.6, 1.7, -1.2], [-4, 1.5, 2.2], 38);
  await line(cree, "Wait. Hey... where's Joe?", { expr: "scared" });
  speed.pose = "idle";
  await wait(0.6);
  // ---- the cargo bay ----
  const BX = SH.cargo;
  const box = makeBox(); box.position.set(BX, 0.3, 0); G().add(box);
  put(joe, BX, 1.4, Math.PI, "idle");
  camCut([BX + 3.4, 1.2, 4.2], [BX, 1.2, 0.5], 40);
  box.userData.glow.intensity = 5;
  await wait(1);
  closeOn(joe, 1.1, 0.25, 0, 32);
  await line(joe, "Six months.", { hold: 1.4 });
  await line(joe, "Six months I listened to you sing to me in the dark.", { expr: "smile", keepExpr: true });
  joe.pose = "type";
  camCut([BX - 2.2, 1.6, 2.6], [BX, 0.9, 0.2], 40);
  for (let i = 0; i < 4; i++) setTimeout(() => sfx.tick(), i * 160);
  await say("SHIP", "CARGO CONTAINMENT · CODE ACCEPTED", { hold: 1.4 });
  joe.pose = "idle";
  // the lid opens
  const lid = box.userData.lid;
  camCut([BX + 1.6, 0.8, 2.8], [BX, 1.2, 0], 44);
  shake(0.03);
  sfx.glow(); sfx.doorWhine();
  const glowUp = tween(2.4, (k) => { lid.rotation.x = -1.9 * k; box.userData.glow.intensity = 5 + k * 40; }, ease.out);
  burstGlow(new THREE.Vector3(BX, 1.4, 0), 0xffc050, 6, 1.2);
  await glowUp;
  flash("#ffd080", 0.6);
  const ks = swarm(G(), 34, { center: new THREE.Vector3(BX, 1.6, 0.8), from: new THREE.Vector3(BX, 1, 0), radius: 2.2, hMin: 0, hMax: 2.2, spd: 1.4, big: 0.1 });
  for (const k of ks) k.look = joe;
  camMove([BX + 4, 1.5, 4.6], [BX, 1.8, 0.6], 4);
  joe.pose = "arms"; joe.setExpr("evil");
  await wait(1.4);
  closeOn(joe, 1.6, -0.3, 0.2, 40);
  await line(joe, "Hello, little ones.", { keepExpr: true, hold: 1.6 });
  await line(joe, "Go say hi to the crew.", { keepExpr: true, hold: 1.6 });
  for (const k of ks) { k.look = null; k.mode = "chase"; k.target = new THREE.Vector3(BX + rand(-7, 7), 4.6, rand(-6, 6)); k.spd = rand(5, 9); }
  camCut([BX - 3, 1.2, 3.8], [BX, 2.5, 0], 50);
  await wait(1.8);
  // ---- alarm on the bridge ----
  stage("ship"); SHIP.setJupiter(1.5);
  setAlarm(true); alarmMode(true);
  put(mateo, 0, 2.6, Math.PI, "idle"); put(cree, -4, 2.2, Math.PI, "idle"); put(speed, 2.2, 1.2, Math.PI, "idle"); put(caseoh, -2, 0.4, Math.PI, "idle"); put(you, 1.4, -0.4, 0.2, "idle");
  camCut([0, 2.4, 5.2], [0, 1.4, -2], 50);
  sfx.boom();
  await say("SHIP", "⚠ WARNING · CONTAINMENT BREACH · CARGO BAY ⚠", { hold: 1.6 });
  closeOn(cree, 1.2, 0.3);
  await line(cree, "Someone opened the cargo containment! There's... there's something in the vents!", { expr: "scared", keepExpr: true });
  // a KIE peeks out of the bridge vent
  const peek = kie(0.32, 1); G().add(peek.g); peek.mode = "hover"; peek.center.set(5.6, 3.2, -4.6); peek.g.position.copy(peek.center); peek.look = camera.position;
  camCut([4.2, 2.6, -2.8], [5.6, 3.1, -4.6], 34);
  await wait(1.6);
  await say("", "<em>It has a face. It's smiling at you.</em>", { hold: 2 });
  closeOn(caseoh, 1.6, 0.3);
  await line(caseoh, "Is that a... KEY? With TEETH?", { expr: "shock" });
  await line(mateo, "Everybody out! Through the mess hall to the armory! GO GO GO!", { expr: "yell" });
  await fadeOut(0.8);
}

// ---------------- CHAPTER 5: THE KIES ----------------
async function ch5(st) {
  const { speed, mateo, cree, caseoh } = setup(st);
  stage("ship"); SHIP.setJupiter(1.5); setAlarm(true); alarmMode(true); cine(true);
  const X = SH.mess;
  put(speed, X - 2, -2.2, 1.6, "run"); put(mateo, X - 3.4, -1.0, 1.6, "run"); put(cree, X - 3.6, 2.4, 1.6, "run"); put(caseoh, X - 2.6, 3.0, 1.4, "run"); put(you, X - 4.2, 0.6, 1.6, "run");
  camCut([X + 4.4, 1.8, -3.6], [X - 2, 1.2, 0], 50);
  fadeIn(0.6);
  await card("CHAPTER 5", "THE KIES", "", 2.2);
  const runs = [speed.walkTo(X + 0.6, -2.4, 4, "run"), mateo.walkTo(X + 1.4, -3.4, 4, "run"), cree.walkTo(X + 1.6, 3.4, 4, "run"), caseoh.walkTo(X - 0.6, 3.2, 3.4, "run"), you.walkTo(X - 1.6, -0.6, 4, "run")];
  await wait(1.2);
  // they burst out of the ceiling vent
  shake(0.15); flickerLights(1); sfx.boom(); sfx.clank();
  const vpos = new THREE.Vector3(X + 2, 3.1, 1.5);
  sparks(vpos, 30, 6); burstGlow(vpos, 0xffc040, 2);
  const ks = swarm(G(), 30, { center: new THREE.Vector3(X, 2.2, 0), from: vpos, radius: 3, hMin: -0.6, hMax: 0.8, spd: 2, big: 0.08 });
  for (const k of ks) k.look = you;
  camCut([X - 3.5, 1.2, 2], [X + 1.5, 2.4, 0.5], 56);
  await Promise.all(runs);
  for (const a of [speed, mateo, cree, caseoh, you]) { a.pose = "cower"; a.setExpr("scared"); }
  await wait(1.2);
  // CASEOH and the frying pan
  const pan = new THREE.Group();
  const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.05, 20), mat(0x222222, { m: 0.8, r: 0.3 })); pm.position.y = -0.45; pan.add(pm);
  const ph = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 0.04), mat(0x3a2a1a)); ph.position.y = -0.17; pan.add(ph);
  caseoh.hold(pan, 1); caseoh.pose = "bang"; caseoh.setExpr("yell");
  camCut([X - 2.6, 1.7, 5.6], [X - 0.6, 1.4, 3.2], 42);
  await line(caseoh, "GET AWAY FROM MY FOOD!", { expr: "yell", keepExpr: true, hold: 0.8 });
  for (let i = 0; i < 3; i++) { const k = ks[i]; if (!k) continue; k.g.position.set(X - 0.4 + rand(-0.4, 0.4), 2, 3.4); await wait(0.25); sfx.clank(); sparks(k.g.position.clone(), 14, 4); shards(k.g.position.clone(), 8); removeKie(k); }
  ks.splice(0, 3);
  // they grab Speed
  const grab = ks.slice(0, 12);
  for (const k of grab) { k.mode = "orbit"; k.center.copy(speed.root.position).setY(1.4); k.radius = rand(0.3, 0.7); k.h = rand(-0.4, 0.6); k.spd = 4; k.look = speed; }
  speed.pose = "flail"; speed.setExpr("scared");
  camCut([X + 2.8, 1.6, -0.2], [X + 0.6, 1.5, -2.4], 40);
  await line(speed, "AAAAH! GET 'EM OFF! GET 'EM OFF MEEE!", { expr: "scared", keepExpr: true, hold: 0.8 });
  const sp0 = speed.root.position.clone();
  let liftK = 0, lifting = true;
  const offLift = onUpdate((dt) => { if (!lifting) return; liftK = Math.min(1, liftK + dt / 5); const k = liftK; speed.root.position.y = sp0.y + k * 1.2; speed.root.position.x = sp0.x + (vpos.x - sp0.x) * k * 0.7; speed.root.position.z = sp0.z + (vpos.z - sp0.z) * k * 0.7; for (const g of grab) g.center.copy(speed.root.position).setY(speed.root.position.y + 1.3); });
  blood(head(speed).add(new THREE.Vector3(0, -0.5, 0)), 14, null, 2);
  camCut([X - 1.2, 1.5, 1.6], [X + 0.8, 1.9, -2.2], 46);
  const c6 = await choice("The KIES are dragging iShowSpeed to the vent!", ["PULL HIM DOWN", "RUN"], 5, 1);
  let saved = false;
  if (c6 === 0) {
    you.pose = "lift"; you.place(sp0.x - 0.5, 0, sp0.z + 0.4, Math.atan2(sp0.x - (sp0.x - 0.5), sp0.z - (sp0.z + 0.4)));
    camCut([X + 1.8, 1.4, 0.6], [sp0.x, 1.6, sp0.z], 46);
    saved = await qteMash("PULL HIM DOWN!", " ", st.flags.speedBond ? 8 : 10, 5, 0.8);
  } else {
    you.pose = "run";
    camCut([X - 3.6, 1.5, -0.4], [sp0.x, 2.2, sp0.z], 46);
    await line(speed, "RUUUKIE?! DON'T LEAVE ME!", { expr: "scared", keepExpr: true, hold: 1 });
  }
  if (!saved) await new Promise((r) => { const o = onUpdate(() => { if (liftK >= 1) { o(); r(); } }); });
  lifting = false; offLift();
  if (saved) {
    st.alive.speed = true;
    shake(0.15);
    for (const g of grab) { sparks(g.g.position.clone(), 8, 3); shards(g.g.position.clone(), 5); removeKie(g); }
    const y1 = speed.root.position.y;
    await tween(0.35, (k) => { speed.root.position.y = y1 * (1 - k); }, ease.in);
    speed.pose = "cower"; you.pose = "idle";
    blood(head(speed).add(new THREE.Vector3(0.2, -0.6, 0)), 18, null, 2);
    camCut([sp0.x + 1.6, 1.0, sp0.z + 1.2], [sp0.x, 0.8, sp0.z], 40);
    await line(speed, "THEY BIT ME! BRO, THEY BIT ME!", { expr: "scared" });
    speed.look = you;
    if (st.flags.speedBond) await line(speed, "You raced me, now you saved me? You're my GOAT, rookie!", { expr: "smile" });
    else await line(speed, "...You came back for me. Okay. Okay! I owe you, rookie!", { expr: "smile" });
  } else {
    st.alive.speed = false;
    if (c6 === 0) await say("", "<em>You can't hold on. He slips out of your hands.</em>", { hold: 1.6 });
    you.pose = "cower";
    const top = speed.root.position.clone();
    camCut([X + 0.2, 1.2, 0.4], [vpos.x, 2.8, vpos.z], 50);
    await tween(0.7, (k) => { speed.root.position.lerpVectors(top, vpos.clone().setY(1.9), k); }, ease.in);
    shake(0.2);
    blood(vpos.clone().setY(3.0), 80, new THREE.Vector3(0, -1, 0), 4, 1.4);
    speed.root.visible = false;
    for (let i = 0; i < 4; i++) setTimeout(() => blood(vpos.clone().setY(3.05), 10, new THREE.Vector3(0, -1, 0), 1, 0.2), i * 500);
    pool(new THREE.Vector3(vpos.x, 0, vpos.z), 1.4);
    await say("", "<em>iShowSpeed is gone.</em>", { hold: 2 });
    closeOn(caseoh, 1.5, 0.3);
    await line(caseoh, "SPEED!! NO!", { expr: "yell" });
  }
  await line(mateo, "We can't stay here! GO!", { expr: "yell" });
  clearKies();
  await fadeOut(0.5);
  // ---- THE CORRIDOR RUN ----
  await corridorRun(st);
  // ---- THE DOOR ----
  await doorScene(st);
}

async function corridorRun(st) {
  stage("ship"); setAlarm(true); alarmMode(true); cine(false);
  const RX = SH.run;
  const lanes = [RX - 1.05, RX, RX + 1.05];
  let lane = 1, z = -3, hp = st.flags.warned ? 5 : 4, maxHp = hp, hits = 0, inv = 0, t = 0;
  const DUR = 22;
  put(you, RX, z, Math.PI, "run"); you.speed = 1.2;
  const chasers = swarm(G(), 14, { center: new THREE.Vector3(RX, 1.4, z + 5), radius: 1.2, hMin: -0.2, hMax: 1, spd: 3 });
  camFollow(() => ({ pos: new THREE.Vector3(you.root.position.x * 0.5 + RX * 0.5, 2.62, z + 4.6), look: new THREE.Vector3(you.root.position.x * 0.4 + RX * 0.6, 1.3, z - 14) })); // (high behind you, looking down the hall over your head)
  fadeIn(0.4);
  await card("", "RUN!", "<b>A / D</b> or <b>← / →</b> to dodge · tap the left or right side of the screen", 1.6);
  hud(true, "Dodge the KIES!"); setHP(1);
  clock.interactive = true;
  const offP = onPress((k) => { if (k === "a" || k === "ArrowLeft") lane = Math.max(0, lane - 1); if (k === "d" || k === "ArrowRight") lane = Math.min(2, lane + 1); });
  const tap = (e) => { if (e.clientX < window.innerWidth / 2) lane = Math.max(0, lane - 1); else lane = Math.min(2, lane + 1); };
  canvas.addEventListener("pointerdown", tap);
  const incoming = [];
  let spawnT = 0;
  const runKie = (x, z0) => { // big, glowing and a bit slower, so you can see them coming down the hall
    const k = kie(rand(0.9, 1.1)); G().add(k.g); k.mode = "fly";
    k.g.position.set(x, rand(0.85, 1.05), z0 - 30); k.vel.set(0, 0, 4.5); k.look = camera.position;
    const halo = glow(0xffb040, 2.6, 0.6); halo.position.set(0, 0.6, -0.25); k.g.add(halo);
    const lamp = new THREE.PointLight(0xffa030, 3, 5, 1.6); lamp.position.set(0, 0.6, 0.6); k.g.add(lamp); // (lights up the floor and walls around it)
    return k;
  };
  await new Promise((res) => {
    const off = onUpdate((dt) => {
      dt = clock.realDt; t += dt; inv -= dt;
      z -= dt * 6.5;
      you.root.position.z = z;
      you.root.position.x += (lanes[lane] - you.root.position.x) * Math.min(1, dt * 14);
      for (const c of chasers) c.center.set(RX, 1.4, z + 4.2 + Math.sin(t * 3) * 0.5);
      spawnT -= dt;
      if (spawnT <= 0 && t < DUR - 1.5) {
        spawnT = Math.max(0.55, 1.05 - t * 0.025);
        const l = Math.floor(Math.random() * 3);
        incoming.push(runKie(lanes[l], z));
        if (t > 8 && Math.random() < 0.35) { const l2 = (l + 1 + Math.floor(Math.random() * 2)) % 3; incoming.push(runKie(lanes[l2], z)); }
        sfx.swoosh();
      }
      for (let i = incoming.length - 1; i >= 0; i--) {
        const k = incoming[i];
        const dz = k.g.position.z - z;
        if (Math.abs(dz) < 0.5 && Math.abs(k.g.position.x - you.root.position.x) < 0.6 && inv <= 0) {
          hp--; hits++; inv = 0.6; setHP(hp / maxHp);
          splat(5, 1.2); shake(0.15); flash("#ff0000", 0.35); sfx.clank();
          blood(you.root.position.clone().setY(1.3), 20, null, 2.5);
          sparks(k.g.position.clone(), 10, 3); removeKie(k); incoming.splice(i, 1); continue;
        }
        if (dz > 4) { removeKie(k); incoming.splice(i, 1); }
      }
      if (t >= DUR || hp <= 0) { off(); res(); }
    });
  });
  offP(); canvas.removeEventListener("pointerdown", tap);
  clock.interactive = false; hud(false); camFollow(null);
  for (const k of incoming) removeKie(k);
  st.flags.runHits = hits;
  if (hp <= Math.ceil(maxHp / 2)) st.flags.wounded = true;
  if (hp <= 0) {
    you.pose = "cower"; shake(0.3); splat(10, 1.5); holdSplat(1.2);
    camCut([you.root.position.x + 1.2, 0.9, z + 1.6], [you.root.position.x, 0.6, z], 40);
    await say("", "<em>You go down hard. Your arm is bleeding. You get back up anyway.</em>", { hold: 2 });
  } else if (hits === 0) {
    await say("", "<em>Not a scratch.</em>", { hold: 1.2 });
  }
  await fadeOut(0.4);
}

async function doorScene(st) {
  const { mateo, cree, caseoh } = setup(st);
  stage("ship"); setAlarm(true); alarmMode(true); cine(true);
  const CX = SH.corridor, DZ = -22;
  SHIP.setDoor(1);
  put(you, CX, DZ + 3, Math.PI, "idle"); put(cree, CX - 0.6, DZ + 7, Math.PI, "idle"); put(caseoh, CX + 0.7, DZ + 8, Math.PI, "idle");
  put(mateo, CX, DZ - 18, 0, "run");
  for (const a of [you, cree, caseoh]) a.look = mateo;
  const chase = swarm(G(), 20, { center: new THREE.Vector3(CX, 1.4, DZ - 21), radius: 1.4, hMin: -0.4, hMax: 1, spd: 3 });
  for (const k of chase) k.look = mateo;
  camCut([CX + 0.9, 1.7, DZ + 5.2], [CX, 1.3, DZ - 8], 44);
  fadeIn(0.5);
  await say("SHIP", "⚠ SECTION B BREACH · BLAST DOOR SEALING ⚠", { hold: 1.2 });
  let doorK = 1;
  const trust = !!st.flags.mateoTrust;
  const mSpeed = trust ? 2.2 : 1.9;
  let mz = DZ - 18, running = true;
  const off = onUpdate((dt) => {
    if (running) { mz = Math.min(DZ - 1.6, mz + dt * mSpeed); mateo.root.position.z = mz; }
    for (const k of chase) k.center.set(CX, 1.4, mz - 2.2);
  });
  sfx.doorWhine();
  const closing = tween(9, (k) => { doorK = 1 - k * 0.9; SHIP.setDoor(doorK); }, ease.lin);
  await line(mateo, "WAIT! WAIT FOR MEEE!", { expr: "yell", keepExpr: true, hold: 0.6 });
  closeOn(mateo, 3, 0, 0.2, 40);
  await wait(0.8);
  camCut([CX - 0.4, 1.6, DZ + 4.5], [CX, 1.2, DZ - 6], 44);
  const c7 = await choice("Mateo is almost there. The door is closing.", ["HOLD THE DOOR", "CLOSE IT. Stay safe."], 6, 1);
  if (c7 === 0) {
    st.flags.heldDoor = true;
    await you.walkTo(CX, DZ + 0.5, 4, "run");
    you.root.rotation.y = Math.PI; you.pose = "push";
    SHIP.setDoor(Math.max(0.35, doorK));
    camCut([CX + 1.1, 1.5, DZ + 2.4], [CX, 1.3, DZ - 2], 46);
    const good = await qteMash("HOLD IT OPEN!", " ", 9, 5, 0.8);
    if (!good) {
      st.flags.wounded = true;
      const k = chase[0];
      if (k) { k.mode = "chase"; k.target = you; k.aimY = 1.3; k.spd = 10; }
      await wait(0.4);
      blood(you.root.position.clone().setY(1.4), 40, new THREE.Vector3(0, 0.5, 1), 3); splat(6, 1.2); shake(0.15);
      if (k) removeKie(k);
      await say("", "<em>A KIE slices your arm. You don't let go.</em>", { hold: 1.4 });
    }
    // Mateo dives through
    running = false;
    await mateo.walkTo(CX, DZ + 2, 6, "run");
    mateo.pose = "cower";
    you.pose = "idle";
    await tween(0.35, (k) => SHIP.setDoor(0.35 * (1 - k)), ease.in);
    shake(0.25); sfx.doorSlam(); sparks(new THREE.Vector3(CX, 1.2, DZ + 0.2), 30, 5);
    for (const k of chase) { k.mode = "chase"; k.target = new THREE.Vector3(CX + rand(-1, 1), rand(0.8, 2.4), DZ - 0.3); k.spd = rand(4, 7); }
    camCut([CX + 1, 1.0, DZ + 3.6], [CX, 0.8, DZ + 2], 40);
    mateo.look = you;
    await wait(0.6);
    if (trust) await line(mateo, "You... you held it. You actually held it.", { expr: "sad" });
    else await line(mateo, "Why'd you... I thought you didn't care.", { expr: "sad" });
    await line(mateo, "I owe you my life, rookie.", { expr: "smile" });
    st.alive.mateo = true;
  } else {
    st.alive.mateo = false;
    you.pose = "point";
    await say("", "<em>You slam the button.</em>", { hold: 0.6 });
    closing.catch?.(() => {});
    await tween(0.5, (k) => SHIP.setDoor(doorK * (1 - k)), ease.in);
    shake(0.25); sfx.doorSlam(); sparks(new THREE.Vector3(CX, 1.2, DZ + 0.2), 30, 5);
    running = false;
    await mateo.walkTo(CX, DZ - 0.45, 4, "run");
    mateo.pose = "bang"; mateo.setExpr("yell"); mateo.root.rotation.y = 0;
    const bangT = setInterval(() => sfx.bang(), 380); setTimeout(() => clearInterval(bangT), 3600);
    camCut([CX + 0.15, 1.65, DZ + 1.3], [CX - 0.05, 1.6, DZ - 0.5], 36);
    if (trust) await line(mateo, "Rookie! ROOKIE! OPEN IT! PLEASE!", { expr: "yell", keepExpr: true });
    else await line(mateo, "I KNEW IT! I KNEW YOU DIDN'T CARE!", { expr: "yell", keepExpr: true });
    for (const k of chase) { k.mode = "orbit"; k.center.set(CX, 1.4, DZ - 0.9); k.radius = rand(0.2, 0.7); k.spd = 5; k.look = mateo; }
    await wait(1);
    mateo.pose = "flail"; mateo.setExpr("scared");
    for (let i = 0; i < 6; i++) {
      blood(head(mateo).add(new THREE.Vector3(0, -0.3, 0.2)), 18, new THREE.Vector3(0, 0, 1), 3);
      decal(new THREE.Vector3(CX + rand(-0.6, 0.6), rand(1.2, 2.0), DZ + 0.115), rand(0.15, 0.4), false, new THREE.Vector3(0, 0, 1));
      shake(0.05);
      await wait(0.25);
    }
    mateo.pose = "slump"; mateo.setExpr("dead");
    camCut([CX + 0.15, 1.2, DZ + 1.2], [CX, 1.0, DZ - 0.5], 34);
    await wait(1);
    if (trust) await line(mateo, "Tell them... tell them I made it to Jupiter...", { hold: 2.6 });
    await mateo.fall(-1, 0.8);
    pool(new THREE.Vector3(CX, 0, DZ - 1), 1.3);
    await wait(1.2);
    closeOn(caseoh, 1.6, 0.3);
    await line(caseoh, "...We gotta keep moving.", { expr: "sad" });
  }
  off();
  await fadeOut(0.8);
}

// ---------------- CHAPTER 6: NO ONE LEFT BEHIND ----------------
async function ch6(st) {
  const { cree, caseoh, mateo, speed } = setup(st);
  stage("ship"); SHIP.setJupiter(1.5); setAlarm(true); alarmMode(true); cine(true);
  // where to now
  const CX = SH.corridor;
  put(cree, CX - 0.5, -10, 0.2, "idle"); put(caseoh, CX + 0.8, -11, -0.4, "idle"); put(you, CX, -8, Math.PI, "idle");
  if (st.alive.mateo) put(mateo, CX - 0.9, -7.5, 2.6, "idle");
  if (st.alive.speed) put(speed, CX + 1, -7.2, -2.6, "idle");
  for (const a of [cree, caseoh, mateo, speed]) a.look = you;
  camCut([CX + 1.2, 1.7, -5.5], [CX, 1.3, -10], 46);
  fadeIn(0.8);
  await card("CHAPTER 6", "NO ONE LEFT BEHIND", "", 2.2);
  closeOn(cree, 1.3, 0.3);
  await line(cree, "Listen. The escape pods have no power. I have to reroute it from the engine room.", { expr: "scared" });
  closeOn(caseoh, 1.6, -0.3);
  if (st.flags.warned) await line(caseoh, "And I've got the armory key. Time to get something bigger than a frying pan.", { expr: "angry" });
  else await line(caseoh, "And I'm getting something bigger than a frying pan. Armory.", { expr: "angry" });
  if (st.alive.mateo || st.alive.speed) await line(st.alive.mateo ? mateo : speed, "We'll prep the pods. Rookie, go with Kreek!", { expr: "yell" });
  else await line(caseoh, "Rookie. Go with Kreek. Don't let him die.", { expr: "sad" });
  await fadeOut(0.6);
  // ---- ENGINE ROOM ----
  stage("ship"); setAlarm(true); alarmMode(true); cine(true);
  const EX = SH.engine;
  put(cree, EX + 3.5, 2.3, 0, "type"); put(you, EX + 1, 0.6, 0.5, "idle");
  camCut([EX - 1, 2, -2.5], [EX + 3, 1.4, 2.8], 46);
  fadeIn(0.6);
  await line(cree, "Two minutes. I need TWO MINUTES!", { expr: "scared", keepExpr: true });
  shake(0.08);
  sfx.boom(); sfx.clank();
  const vents = [new THREE.Vector3(EX + 2.4, 3, 5.8), new THREE.Vector3(EX - 2, 3.3, 5.8), new THREE.Vector3(EX, 4.9, 3)];
  for (const v of vents) sparks(v, 16, 5);
  await say("", "<em>Every vent in the room bursts open.</em>", { hold: 1.2 });
  camCut([EX + 0.2, 2.1, -1.2], [EX + 1.2, 2.4, 4.4], 62);
  const c8 = await choice("The KIES are going for Kreekcraft.", ["DEFEND CREECRAFT", "Leave him. Find CASEOH."], 6, 1);
  if (c8 === 0) {
    const ok = await swatGame(st, cree, vents);
    if (ok) {
      st.alive.cree = true;
      await say("SHIP", "POD POWER RESTORED", { hold: 1.2 });
      cree.pose = "cheer"; cree.setExpr("laugh"); cree.look = you;
      closeOn(cree, 1.3, 0.3);
      await line(cree, "I'm alive. I'm ALIVE! Rookie, you absolute LEGEND!", { expr: "laugh", keepExpr: true });
      cree.pose = "idle";
      await line(cree, "Go get CASEOH. I'll meet the others at the pods!", { expr: "smile" });
    } else {
      st.alive.cree = false;
      await creeDies(cree, true);
    }
  } else {
    st.alive.cree = false;
    await you.walkTo(EX - 2, -5, 3.5, "run");
    camCut([EX - 3.5, 1.6, -5.6], [EX + 2, 1.4, 2], 40);
    await line(cree, "Rookie?! ROOKIE?! Where are you GOING?!", { expr: "scared", keepExpr: true });
    await creeDies(cree, false);
  }
  await fadeOut(0.6);
  // ---- ARMORY ----
  stage("ship"); setAlarm(true); alarmMode(true); cine(true);
  const AX = SH.armory;
  const shelf = SHIP.shelves[5];
  shelf.rotation.z = -1.25; shelf.position.set(AX - AX + 2.2, 0.6, 3);
  put(caseoh, AX + 1.6, 3.2, -Math.PI / 2, "slump"); caseoh.setExpr("scared");
  caseoh.root.rotation.y = Math.PI * 0.5;
  put(you, AX - 1.5, -3.6, 0.3, "idle");
  const nibblers = swarm(G(), 6, { center: new THREE.Vector3(AX + 2.3, 0.4, 3.2), radius: 0.4, hMin: 0, hMax: 0.2, spd: 3, max: 0.24 });
  for (const n of nibblers) n.look = caseoh;
  pool(new THREE.Vector3(AX + 2.2, 0, 3.2), 0.9);
  camCut([AX - 0.5, 1.4, 0.5], [AX + 1.8, 0.7, 3.1], 44);
  fadeIn(0.6);
  await line(caseoh, "Rookie! Over here! The shelf fell on me!", { expr: "scared", keepExpr: true });
  await line(caseoh, "This thing weighs more than me. And that's saying something.", { expr: "sad", keepExpr: true });
  caseoh.look = you;
  closeOn(caseoh, 1.5, 0.4, 0.1, 38);
  const c9 = await choice("CASEOH is pinned. The KIES are biting his legs.", ["LIFT THE SHELF", "Leave him. He's too heavy."], 7, 1);
  if (c9 === 0) {
    st.flags.helpedCase = true;
    await you.walkTo(AX + 2.0, 2.2, 3, "run");
    you.faceTo(AX + 2.2, 3); you.pose = "lift";
    camCut([AX + 0.4, 1.2, 1.5], [AX + 2.1, 0.9, 3], 42);
    const ok = await qteMash("LIFT!", " ", st.flags.warned ? 9 : 11, 6, 0.8);
    if (!ok) await say("", "<em>It's too heavy... but CASEOH pushes too. It moves. Barely.</em>", { hold: 1.6 });
    sfx.clank(); sfx.boom();
    await tween(0.6, (k) => { shelf.rotation.z = -1.25 + k * 1.25; shelf.position.y = 0.6 * (1 - k); shelf.position.x = 2.2 + k * 1; }, ease.out);
    for (const n of nibblers) { sparks(n.g.position.clone(), 6, 2); removeKie(n); }
    caseoh.pose = "idle"; caseoh.root.rotation.y = 0; caseoh.setExpr("smile"); you.pose = "idle";
    caseoh.place(AX + 1.6, 0, 3.4, Math.PI);
    caseoh.look = you;
    closeOn(caseoh, 1.6, 0.3);
    await line(caseoh, "I owe you one, little man. A big one.", { expr: "smile" });
    await line(caseoh, "Now go get the launch codes from the bridge. I'm grabbing the <em>big</em> gun.", { expr: "evil" });
  } else {
    st.flags.helpedCase = false;
    caseoh.look = you;
    await wait(0.6);
    await line(caseoh, "...Yeah. Yeah, okay. Go.", { expr: "sad", keepExpr: true });
    await line(caseoh, "I'll... I'll figure it out. GO!", { expr: "yell" });
    await you.walkTo(AX - 1.5, -4.6, 3, "run");
  }
  await fadeOut(0.6);
  // ---- radio ----
  stage("ship"); setAlarm(true); alarmMode(true); cine(true);
  put(you, SH.corridor, -30, 0, "run");
  camCut([SH.corridor + 0.8, 1.7, -26], [SH.corridor, 1.3, -31], 42);
  fadeIn(0.4);
  you.walkTo(SH.corridor, -24, 3, "run");
  const alive = ["speed", "mateo", "cree"].filter((k) => st.alive[k]);
  if (alive.length) {
    const who = alive.includes("mateo") ? mateo : alive.includes("cree") ? cree : speed;
    await say(who.name + " (radio)", "Pods are ready! Rookie, the launch codes are on the bridge! HURRY!");
  } else {
    await say("SHIP", "ESCAPE PODS: STANDING BY · LAUNCH CODES REQUIRED ON THE BRIDGE", { hold: 2 });
    await think("You're the only one left who can do it.");
  }
  await fadeOut(0.6);
}
async function creeDies(cree, fought) {
  const EX = SH.engine;
  clearKies();
  const swarmC = swarm(G(), 22, { center: new THREE.Vector3(EX + 3.5, 1.5, 2.3), radius: 0.6, hMin: -0.6, hMax: 0.6, spd: 5 });
  for (const k of swarmC) k.look = cree;
  cree.pose = "flail"; cree.setExpr("scared");
  camCut([EX + 1, 1.6, -1.5], [EX + 3.5, 1.4, 2.3], 40);
  await line(cree, fought ? "There's too many! THERE'S TOO MAN—" : "NOOO! GET OFF! GET OF—", { expr: "scared", keepExpr: true, hold: 0.5 });
  for (let i = 0; i < 5; i++) { blood(head(cree).add(new THREE.Vector3(0, -0.4, 0)), 25, null, 3.5); shake(0.06); await wait(0.22); }
  splat(3, 0.8);
  await cree.fall(1, 0.7);
  pool(cree.root.position.clone(), 1.5);
  for (const k of swarmC) { k.mode = "chase"; k.target = new THREE.Vector3(EX + rand(-4, 4), 4.6, rand(-4, 4)); k.spd = 4; }
  await wait(0.6);
  await say("SHIP", "POD POWER RESTORED", { hold: 1.2 });
  await think("He finished the job. With his last breath, he finished it.");
}
async function swatGame(st, cree, vents) {
  const need = st.flags.creeBond ? 14 : 20;
  let smashed = 0, reached = 0, t = 0, spawnT = 0.4;
  const TIME = 28, MAXR = 5;
  hud(true, `Click / tap the KIES! 0 / ${need}`); setHP(1);
  const live = [];
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  clock.interactive = true;
  const click = (e) => {
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let best = null, bd = 1e9;
    for (const k of live) {
      const p = k.g.position.clone().project(camera);
      const d = Math.hypot(p.x - ndc.x, p.y - ndc.y);
      if (d < 0.12 + k.size * 0.12 && d < bd) { bd = d; best = k; }
    }
    if (best) {
      sfx.clank(); sparks(best.g.position.clone(), 14, 4); shards(best.g.position.clone(), 8);
      live.splice(live.indexOf(best), 1); removeKie(best); smashed++; shake(0.03);
      hud(true, `Click / tap the KIES! ${smashed} / ${need}`);
    }
  };
  canvas.addEventListener("pointerdown", click);
  const crossOn = document.body.style.cursor; document.body.style.cursor = "crosshair";
  const target = head(cree).add(new THREE.Vector3(0, -0.3, 0));
  const ok = await new Promise((res) => {
    const off = onUpdate(() => {
      const dt = clock.realDt; t += dt; spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = Math.max(0.45, 1.1 - t * 0.03);
        const v = pick(vents);
        const k = kie(rand(0.28, 0.5)); G().add(k.g); k.g.position.copy(v);
        dartTo(k, target, rand(1.6, 2.4) + t * 0.03); k.look = target;
        live.push(k);
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const k = live[i];
        if (k.g.position.distanceTo(target) < 0.45) {
          reached++; blood(target.clone(), 16, null, 2.2); shake(0.05);
          removeKie(k); live.splice(i, 1);
          setHP(1 - reached / MAXR);
        }
      }
      if (smashed >= need) { off(); res(true); }
      else if (reached >= MAXR || t > TIME) { off(); res(false); }
    });
  });
  canvas.removeEventListener("pointerdown", click);
  document.body.style.cursor = crossOn;
  for (const k of live) removeKie(k);
  clock.interactive = false; hud(false);
  return ok;
}

// ---------------- CHAPTER 7: YOU WERE SUPPOSED TO DIE ----------------
async function ch7(st) {
  const { joe, caseoh } = setup(st);
  stage("ship"); SHIP.setJupiter(1.7); setAlarm(true); alarmMode(true); cine(true);
  put(joe, 0, 4.4, 0, "idle"); joe.look = SHIP.jupiter.position;
  put(you, 0, -5.4, 0, "walk");
  const orbit = swarm(G(), 26, { center: new THREE.Vector3(0, 1.4, 4.4), radius: 2.2, hMin: -0.2, hMax: 1.8, spd: 0.5, big: 0.12 });
  camCut([0, 1.7, -5.7], [0, 1.6, 5], 50);
  fadeIn(1.2);
  await card("CHAPTER 7", "YOU WERE SUPPOSED TO DIE", "", 2.8);
  await you.walkTo(0, -1.6, 1.0);
  you.pose = "idle";
  camCut([0.15, 1.65, -0.8], [0, 1.6, 4.4], 34);
  await wait(1.2);
  joe.pose = "idle";
  await joe.turnTo(0, -1.6, 1.8);
  joe.look = you; you.look = joe;
  closeOn(joe, 1.2, 0, 0.02, 30);
  joe.setExpr("neutral");
  await wait(1);
  await line(joe, "Oh...", { hold: 1.4 });
  await line(joe, "...you were <em>supposed to die</em>.", { hold: 2.2 });
  if (st.flags.sawJoe) await line(joe, "You and Kreekcraft should have stayed in bed that night.", { expr: "angry" });
  else if (st.flags.carried) await line(joe, "You carried them on board for me. Did you know that? They liked you.", { expr: "smile" });
  else if (st.flags.refusedJoe) await line(joe, "You wouldn't even carry my case. Smart. Not smart enough.", { expr: "angry" });
  overShoulder(joe, you, 1.2, 0.5, 38);
  const opts = ["\"Why, Joe?\"", "\"Stay away from me!\""];
  const secret = st.flags.carried && st.flags.sawJoe;
  if (secret) opts.push({ t: "\"Give me the box.\"", secret: true });
  const c10 = await choice("Joe Bart is between you and the launch codes.", opts, 12, 1);
  closeOn(joe, 1.3, 0.2, 0.05, 32);
  if (c10 === 0) {
    await line(joe, "Why? Because nobody comes back from Jupiter, rookie. That was always the deal.", { expr: "smile" });
    await line(joe, "They open every door. Every lock. Every heart. And I opened <em>theirs</em>.", { expr: "evil", keepExpr: true });
  } else if (c10 === 1) {
    joe.pose = "laugh"; joe.setExpr("laugh");
    await line(joe, "Stay away? Rookie... where would you even go?", { expr: "laugh", keepExpr: true });
    joe.pose = "idle";
  } else {
    st.flags.keeper = true;
    await wait(0.6);
    await line(joe, "...", { hold: 1.2 });
    await line(joe, "You want them? <em>You?</em>", { expr: "smile", keepExpr: true });
    await line(joe, "Ha. Maybe they want you too.", { expr: "evil", keepExpr: true });
  }
  // ---- Joe rises ----
  joe.pose = "float"; joe.setExpr("evil");
  const more = swarm(G(), 18, { center: new THREE.Vector3(0, 2.2, 4.4), from: new THREE.Vector3(0, 4, 6), radius: 2.6, hMin: -0.5, hMax: 2.2, spd: 0.9, big: 0.3 });
  const all = [...orbit, ...more];
  for (const k of all) { k.center.set(0, 1.6, 4.4); k.spd *= 1.6; k.look = joe; }
  camCut([2.6, 0.7, 0.6], [0, 2.2, 4.4], 50);
  shake(0.05);
  sfx.rise();
  tween(5, (k) => { joe.root.position.y = k * 1.5; for (const kk of all) kk.center.y = 1.6 + k * 1.5; }, ease.io);
  await line(joe, "Look at them. They chose ME. I'm their <em>KEEPER</em>.", { expr: "evil", keepExpr: true, hold: 1.6 });
  camMove([1.6, 1.8, 1.4], [0, 3, 4.4], 4, ease.io, 42);
  await wait(2.2);
  // one big KIE stops
  const big = kie(1.1, 0); G().add(big.g);
  { const h = glow(0xffb040, 2.8, 0.7); h.position.set(0, 0.6, -0.3); big.g.add(h); const l = new THREE.PointLight(0xffa030, 6, 6, 1.5); l.position.set(0, 0.6, 0.8); big.g.add(l); }
  big.g.position.set(-1.6, 3.4, 5.6); big.mode = "hover"; big.center.copy(big.g.position); big.look = joe;
  camCut([-2.4, 3.2, 2.6], [-1.6, 3.3, 5.6], 38);
  await wait(1.4);
  await say("", "<em>One of the big ones stops circling.</em>", { hold: 1.4 });
  await say("", "<em>It turns. It looks at Joe.</em>", { hold: 1.4 });
  closeOn(joe, 1.3, 0.2, 0.05, 32);
  joe.setExpr("scared");
  await line(joe, "...What are you doing?", { expr: "scared", keepExpr: true, hold: 1 });
  await line(joe, "I opened the box. I <em>OPENED THE BOX</em>—", { expr: "yell", keepExpr: true, hold: 0.3 });
  // it flies into his face
  camCut([3.4, 2.7, 1.8], [-0.6, 3.1, 4.8], 52); // (Joe and the KIE in one shot)
  big.mode = "hover"; big.center.set(-2.2, 3.5, 5.4); big.tilt = -Math.PI / 2; big.look = joe;
  sfx.chatter(8);
  await wait(0.9); // (it pulls back... then strikes)
  dartTo(big, joe, 7); big.aimY = 1.62; sfx.swoosh();
  await new Promise((res) => { const off = onUpdate(() => { if (big.g.position.distanceTo(head(joe)) < 0.35) { off(); res(); } }); setTimeout(res, 1500); });
  const hp = head(joe);
  blood(hp, 120, new THREE.Vector3(0, 0.2, -1), 5, 1.2);
  blood(hp, 60, null, 3);
  splat(8, 1.4); holdSplat(1.5); shake(0.35); flash("#a00000", 0.5);
  big.mode = "hover"; big.center.copy(hp).add(new THREE.Vector3(0, 0, -0.05)); big.g.position.copy(big.center); big.look = you;
  joe.pose = "dead"; joe.setExpr("dead");
  for (const k of all) { k.mode = "hover"; k.center.copy(k.g.position); }
  await wait(0.8);
  await tween(0.6, (k) => { joe.root.position.y = 1.5 * (1 - k); }, ease.in);
  removeKie(big);
  blood(head(joe), 40, null, 2);
  await joe.fall(1, 0.5);
  pool(new THREE.Vector3(0, 0, 4.2), 1.8);
  camCut([1.2, 0.5, 2.0], [0, 0.2, 4.6], 40);
  await wait(2);
  await say("", "<em>Joe Bart is dead.</em>", { hold: 2 });
  // ---- they turn to you ----
  for (const k of all) k.look = you;
  camCut([0, 1.7, -0.6], [0, 2, 4.4], 50);
  await wait(1.2);
  await say("", "<em>Every single KIE in the room turns to look at you.</em>", { hold: 2 });
  if (st.flags.keeper) return keeperFinale(st, all);
  // charge
  for (const k of all) { k.mode = "chase"; k.target = you; k.aimY = 1.4; k.spd = rand(1.2, 2.2); k.tilt = -Math.PI / 2; }
  let caseOnTime = st.flags.helpedCase;
  let dodged = true;
  if (!caseOnTime) {
    camCut([0.6, 1.5, -2.6], [0, 1.5, 3], 50);
    const key = pick(["a", "d"]);
    dodged = await qtePress(key === "a" ? "DODGE LEFT!" : "DODGE RIGHT!", key, st.flags.wounded ? 0.75 : 1.05);
    if (dodged) {
      you.pose = "cower"; you.place(key === "a" ? 1.6 : -1.6, 0, -2, Math.PI * 0.1);
      for (const k of all) k.spd = 6;
      await wait(0.3);
      for (const k of all.slice(0, 8)) { sparks(k.g.position.clone(), 6, 3); }
      await say("", "<em>You dive. They hit the wall. They're turning around...</em>", { hold: 1.2 });
    } else {
      st.alive.you = false;
      for (const k of all) k.spd = 8;
      await wait(0.25);
      you.pose = "flail";
      for (let i = 0; i < 5; i++) { blood(head(you).add(new THREE.Vector3(0, -0.4, 0)), 30, null, 3.5); splat(5, 1.4); shake(0.12); await wait(0.2); }
      holdSplat(4); flash("#ff0000", 0.6);
      await you.fall(1, 0.5);
      pool(you.root.position.clone(), 1.8);
    }
  }
  // ---- CASEOH ----
  put(caseoh, 0, -5.2, 0, "run_gun");
  const gun = makeGun(); caseoh.hold(gun, 1);
  caseoh.setExpr("yell");
  camCut([1.4, 1.2, -3.2], [0, 1.6, -5.2], 40);
  sfx.doorSlam();
  await line(caseoh, "NOT TODAY!", { expr: "yell", keepExpr: true, hold: 0.6 });
  caseoh.pose = "aim";
  await gunFight(caseoh, gun, all, 6);
  // the King KIE
  const king = kie(2.2, 0); G().add(king.g);
  { const h = glow(0xffb040, 2.4, 0.6); h.position.set(0, 0.6, -0.3); king.g.add(h); const l = new THREE.PointLight(0xffa030, 10, 10, 1.4); l.position.set(0, 0.6, 0.6); king.g.add(l); }
  king.g.position.set(0, 4.5, 4.2); king.mode = "hover"; king.center.set(0, 1.3, 3.6); king.look = caseoh;
  shake(0.4); flickerLights(1.2); sfx.boom(); sfx.roar();
  sparks(new THREE.Vector3(0, 3.9, 4.5), 40, 6);
  camCut([-2.6, 1.0, -0.6], [0, 2.4, 3.6], 58);
  await say("", "<em>Something HUGE tears through the ceiling.</em>", { hold: 1.4 });
  closeOn(caseoh, 1.7, 0.3, 0.05, 40);
  await line(caseoh, "Oh, you're <em>BIG</em> big.", { expr: "angry", keepExpr: true });
  caseoh.pose = "aim";
  camCut([6.3, 2.3, -0.4], [0, 1.6, -1.5], 66); // (from the side: CASEOH on the left, the King KIE on the right)
  king.mode = "chase"; king.target = caseoh; king.aimY = 0.6; king.spd = 0.7;
  const muzzle = new THREE.Vector3();
  let kingHp = 60;
  await new Promise((res) => {
    let t = 0, ft = 0;
    const off = onUpdate((dt) => {
      t += dt; ft -= dt;
      if (ft <= 0) {
        ft = 0.06;
        gun.userData.muzzle.getWorldPosition(muzzle);
        const hit = king.g.position.clone().add(new THREE.Vector3(rand(-0.8, 0.8), rand(-0.6, 1.4), rand(-0.3, 0.3)));
        tracer(muzzle, hit); burstGlow(muzzle, 0xffd080, 0.9, 0.06); sparks(hit, 5, 4); shake(0.04);
        kingHp--;
      }
      if (kingHp <= 0 || t > 6) { off(); res(); }
    });
  });
  const kp = king.g.position.clone();
  removeKie(king);
  sfx.boom(); setTimeout(() => sfx.boom(), 120);
  shards(kp, 60, 0.4); sparks(kp, 80, 9); burstGlow(kp, 0xffc040, 10, 0.8); flash("#ffd080", 0.8); shake(0.5);
  caseoh.pose = "idle";
  await wait(1.6);
  // aftermath
  if (st.alive.you) {
    put(you, 0.8, -1.6, Math.PI, "idle"); you.look = caseoh; caseoh.look = you;
    camCut([2.6, 1.6, -1.2], [0, 1.5, -3.6], 42);
    await line(caseoh, "...And <em>STAY</em> dead.", { expr: "angry" });
    if (!st.flags.helpedCase) await line(caseoh, "You left me under a shelf, rookie. ...But you lived. That's something.", { expr: "sad" });
    else await line(caseoh, "Told you I owed you one.", { expr: "smile" });
    await say("", "<em>You punch in the launch codes.</em>", { hold: 1.4 });
  } else {
    caseoh.walkTo(0.1, -1.2, 1.5);
    camCut([1.4, 0.9, -0.4], [0, 0.4, -1.6], 40);
    await wait(1.4);
    caseoh.pose = "kneelHold"; caseoh.look = you;
    closeOn(caseoh, 1.4, 0.2, -0.2, 36);
    await line(caseoh, "Hey... hey, little man. Stay with me.", { expr: "sad", keepExpr: true });
    await line(caseoh, "Come on. You're the new guy. You're supposed to be the lucky one...", { expr: "sad", keepExpr: true });
    await wait(1.5);
    await say("", "<em>CASEOH punches in the launch codes alone.</em>", { hold: 1.8 });
  }
  await fadeOut(1.5);
  clearSplat();
}
async function gunFight(caseoh, gun, all, dur) {
  const muzzle = new THREE.Vector3();
  await new Promise((res) => {
    let t = 0, ft = 0;
    const off = onUpdate((dt) => {
      t += dt; ft -= dt;
      if (ft <= 0 && all.length) {
        ft = 0.07;
        gun.userData.muzzle.getWorldPosition(muzzle);
        const k = all[Math.floor(Math.random() * Math.min(all.length, 6))];
        const p = k.g.position.clone();
        tracer(muzzle, p); burstGlow(muzzle, 0xffd080, 0.8, 0.05); sparks(p, 12, 5); shards(p, 6, 0.05 + k.size * 0.1);
        removeKie(k); all.splice(all.indexOf(k), 1); shake(0.05);
      }
      if (t > dur || !all.length) { off(); res(); }
    });
  });
  for (const k of all) { sparks(k.g.position.clone(), 6, 3); removeKie(k); }
  all.length = 0;
}
async function keeperFinale(st, all) {
  const { caseoh } = setup(st);
  for (const k of all) { k.mode = "orbit"; k.center.set(0, 1.4, -1.6); k.radius = rand(1, 2.2); k.spd = 0.8; k.look = null; }
  camCut([0, 1.4, 1.6], [0, 1.6, -1.6], 42);
  await wait(1.2);
  await say("", "<em>They don't attack. They circle you. Slowly. Like they're... bowing.</em>", { hold: 2.4 });
  you.pose = "arms";
  closeOn(you, 1.3, 0.2, 0.05, 34);
  you.setExpr("evil");
  await wait(1.6);
  put(caseoh, 0, -5.2, 0, "run_gun");
  const gun = makeGun(); caseoh.hold(gun, 1);
  camCut([1.4, 1.4, -2.2], [0, 1.6, -5.2], 40);
  await line(caseoh, "Rookie...? What did you DO?!", { expr: "shock", keepExpr: true });
  you.pose = "raise";
  camCut([2.2, 1.2, -0.6], [0, 1.6, -3], 48);
  await say("", "<em>You raise your hand.</em>", { hold: 1.2 });
  for (const k of all) { k.mode = "chase"; k.target = caseoh; k.aimY = 1.4; k.spd = rand(3, 5); k.look = caseoh; k.tilt = -Math.PI / 2; }
  caseoh.pose = "aim";
  const firing = gunFight(caseoh, gun, all.slice(0, 10), 2.5);
  await wait(1.6);
  caseoh.pose = "flail"; caseoh.setExpr("scared");
  for (let i = 0; i < 6; i++) { blood(head(caseoh).add(new THREE.Vector3(0, -0.5, 0)), 30, null, 3.5); shake(0.06); await wait(0.25); }
  await firing;
  await caseoh.fall(1, 0.8);
  pool(caseoh.root.position.clone(), 2);
  st.alive = { you: false, speed: false, mateo: false, cree: false, caseoh: false };
  await wait(1.6);
  await fadeOut(1.5);
}

// ---------------- ENDINGS ----------------
export async function playEnding(st, id) {
  setup(st);
  const { speed, mateo, cree, caseoh } = cast;
  const E = ENDINGS.find((e) => e.id === id);
  if (id === "keeper") {
    stage("space"); cine(true);
    S.ship.visible = true; S.pod.visible = false;
    S.ship.position.set(0, 120, 420); S.ship.rotation.set(0.3, Math.PI, 0.2);
    camCut([60, 150, 520], [0, 100, 300], 50);
    fadeIn(2);
    setMusic("dread");
    const sink = tween(14, (k) => { S.ship.position.set(0, 120 - k * 90, 420 - k * 140); S.ship.rotation.z = 0.2 + k * 0.8; }, ease.in);
    camMove([30, 90, 420], [0, 0, 0], 14, ease.io, 45);
    await say("", "<em>Nobody came home from Jupiter in 2011.</em>", { hold: 3 });
    await say("", "<em>The Halcyon is still out there, sinking slowly into the clouds.</em>", { hold: 3 });
    await say("", "<em>And if you listen closely... something on board is still humming.</em>", { hold: 3.4 });
    await sink;
    await fadeOut(2);
  } else {
    // the pod leaves the ship
    stage("space"); cine(true);
    S.ship.visible = true; S.ship.position.set(-60, 40, 480); S.ship.rotation.set(0, Math.PI * 0.85, 0);
    S.pod.visible = true; S.pod.position.copy(S.ship.position).add(new THREE.Vector3(3, -2, 2)); S.pod.rotation.set(0, -0.6, 0);
    camCut([-40, 46, 520], [-60, 40, 480], 46);
    fadeIn(1.5);
    const p0 = S.pod.position.clone();
    sfx.boom(); sfx.swoosh(); setMusic(id === "only" ? "dread" : "hope");
    tween(10, (k) => { S.pod.position.set(p0.x + k * 260, p0.y + k * 30, p0.z + k * 520); }, ease.in);
    camMove([-30, 50, 540], [100, 60, 900], 10, ease.io);
    const survivors = ["speed", "mateo", "cree", "caseoh", "you"].filter((k) => st.alive[k]);
    await say("", survivors.length === 1 ? "<em>One escape pod. One passenger.</em>" : `<em>One escape pod. ${survivors.length} passengers.</em>`, { hold: 2.4 });
    await say("", "<em>Behind them, Jupiter keeps the Halcyon.</em>", { hold: 2.6 });
    await fadeOut(1.6);
    // home: the photo again
    stage("launch"); L.dayMode(true); cine(true);
    L.stack.visible = false; L.banner.visible = true;
    const spots = { speed: [-1.3, speed], mateo: [0, mateo], cree: [1.3, cree], caseoh: [2.75, caseoh], you: [4.1, you] };
    const flowers = [];
    for (const [k, [x, a]] of Object.entries(spots)) {
      if (st.alive[k]) { put(a, x, 0, 0, "idle"); a.setExpr("smile"); }
      else { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.25, 12), mat(0x5a4a3a)); f.position.set(x, 0.12, 0); G().add(f); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xe04a6a)); fl.position.set(x, 0.38, 0); G().add(fl); flowers.push(f, fl); }
    }
    const fx = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.25, 12), mat(0x5a4a3a)); fx.position.set(-2.6, 0.12, 0); G().add(fx); // (Joe's spot)
    stamp("HOME · MARCH 2012");
    camCut([0.8, 1.55, 8], [0.8, 1.2, 0], 40);
    fadeIn(2);
    await wait(1.2); stamp("");
    if (st.alive.mateo) { mateo.pose = "cheer"; }
    if (st.alive.speed) { speed.pose = "cheer"; speed.setExpr("laugh"); }
    if (st.alive.caseoh) caseoh.pose = st.alive.you ? "thumbs" : "sad";
    if (!st.alive.you && st.alive.caseoh) caseoh.setExpr("sad");
    if (st.alive.you) you.pose = "wave";
    await say("Mission Control", "Okay, everybody... one more photo.", { hold: 2 });
    await say("Mission Control", "Three... two... one...", { hold: 1.4 });
    flash("#fff", 1); sfx.shutter();
    await wait(1.5);
    if (st.alive.mateo) { closeOn(mateo, 1.4, 0.3, 0, 34); await line(mateo, st.flags.mateoTrust ? "Hey, Space Boy made it home. Who's laughing now?" : "I made it. I actually made it home.", { expr: "smile" }); }
    if (id === "only") { closeOn(caseoh, 1.6, 0.3, 0, 34); await say("", "<em>CASEOH stands alone where the photo used to be full.</em>", { hold: 2.6 }); }
    camMove([0.8, 3, 14], [0.8, 1.2, 0], 5);
    await wait(2);
    await fadeOut(1.6);
  }
  // the ending card
  stage("endroom"); cine(false); setMusic(null);
  setFade(1);
  await card("ENDING " + (ENDINGS.indexOf(E) + 1) + " OF " + ENDINGS.length, E.title, E.text, 7.5);
}
export function crewChips(st) {
  const names = { you: `You (${st.id.first})`, speed: "iShowSpeed", mateo: "Mateo", cree: "Kreekcraft", caseoh: "CASEOH" };
  return Object.entries(names).map(([k, n]) => ({ n, alive: !!st.alive[k] })).concat([{ n: "Joe Bart", alive: false }]);
}
export { you as theYou };
