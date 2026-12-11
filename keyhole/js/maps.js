// KEYHOLE maps: the format (shared by the story chapters, the builder and the relay's keyhole.js), the chapters, and the
// "can it be beaten?" checker.
//
// A map: {v:1, w, h, t: tiles (w*h chars, row by row), o: objects, name, s: {story, speed, wake, dark}}
//   tiles: " " nothing, "." wood floor, "," tile floor, ":" carpet, "_" outside (grass, no ceiling),
//          "#" wallpaper wall, "%" brick wall, "=" hedge
//   objects: {k:"door", x, y, l: lock}  {k:"item", x, y, i}  {k:"start"}  {k:"villain"}  {k:"exit", n: [parts it needs]}
//            {k:"closet"} (hide inside)  {k:"prop", p, r: 0-3}  {k:"sign", m: text}
// One map cell is CELL metres wide. Doors and the exit sit on a floor cell (usually a gap in a wall).

export const CELL = 2;
export const FLOORS = { ".": "Wood floor", ",": "Tile floor", ":": "Carpet", "_": "Grass (outside)" };
export const WALLS = { "#": "Wallpaper wall", "%": "Brick wall", "=": "Hedge" };
export const isFloor = (c) => c === "." || c === "," || c === ":" || c === "_";
export const isWall = (c) => c === "#" || c === "%" || c === "=";

export const ITEMS = {
  kred: { name: "Red Key", color: "#e8312a", icon: "🔑" },
  kblue: { name: "Blue Key", color: "#2f7df6", icon: "🔑" },
  kgreen: { name: "Green Key", color: "#2fc24a", icon: "🔑" },
  kyellow: { name: "Yellow Key", color: "#ffd21f", icon: "🔑" },
  kpurple: { name: "Purple Key", color: "#a64bf4", icon: "🔑" },
  hammer: { name: "Hammer", color: "#b0743c", icon: "🔨" },
  wrench: { name: "Wrench", color: "#9aa3ad", icon: "🔧" },
  fuse: { name: "Fuse", color: "#ff9a1f", icon: "🔌" },
  note: { name: "Code Note", color: "#f3ecd2", icon: "📝" },
  crank: { name: "Gate Crank", color: "#c9a227", icon: "⚙️" },
  gear: { name: "Big Gear", color: "#d4a640", icon: "⚙️" },
  battery: { name: "Battery", color: "#3ddc84", icon: "🔋" },
};
// A door's lock = the item that opens it ("code" = type the code from the Code Note, "none" = a normal door).
export const LOCKS = {
  none: { name: "Door" },
  kred: { name: "Red Door", item: "kred" }, kblue: { name: "Blue Door", item: "kblue" }, kgreen: { name: "Green Door", item: "kgreen" },
  kyellow: { name: "Yellow Door", item: "kyellow" }, kpurple: { name: "Purple Door", item: "kpurple" },
  hammer: { name: "Boarded-up Door", item: "hammer" }, wrench: { name: "Bolted Grate", item: "wrench" },
  fuse: { name: "Power Door", item: "fuse" }, code: { name: "Code Door", item: "note" },
};
export const PARTS = ["crank", "gear", "battery", "fuse", "wrench", "hammer", "kred", "kblue", "kgreen", "kyellow", "kpurple"]; // (what an exit can need)
export const PROPS = { table: "Table", shelf: "Bookshelf", bed: "Bed", couch: "Couch", plant: "Plant", lamp: "Lamp", clock: "Big clock", crate: "Crate", barrel: "Barrel", piano: "Piano" };

export function emptyMap(w, h) {
  return { v: 1, w, h, t: " ".repeat(w * h), o: [], name: "My Map", s: { story: "", speed: 1, wake: 15, dark: 0.6 } };
}
export const tileAt = (m, x, y) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? " " : m.t[y * m.w + x]);
export function setTile(m, x, y, c) { const i = y * m.w + x; m.t = m.t.slice(0, i) + c + m.t.slice(i + 1); }

// ---------------------------------------------------------------- chapter maps (drawn as text: letters are objects)
// Letters: S start, V the Tinker, X exit (needs from the chapter), C closet; doors d (normal) R B G Y P(purple) H(hammer)
// W(wrench) F(fuse) K(code); items r b g y p h w f n c(crank) e(gear) a(battery); props T table O shelf Z bed U couch
// L lamp Q clock E crate A barrel I piano. A letter's floor is the nearest floor around it.
const LEGEND = {
  S: { k: "start" }, V: { k: "villain" }, X: { k: "exit" }, C: { k: "closet" },
  d: { k: "door", l: "none" }, R: { k: "door", l: "kred" }, B: { k: "door", l: "kblue" }, G: { k: "door", l: "kgreen" }, Y: { k: "door", l: "kyellow" },
  P: { k: "door", l: "kpurple" }, H: { k: "door", l: "hammer" }, W: { k: "door", l: "wrench" }, F: { k: "door", l: "fuse" }, K: { k: "door", l: "code" },
  r: { k: "item", i: "kred" }, b: { k: "item", i: "kblue" }, g: { k: "item", i: "kgreen" }, y: { k: "item", i: "kyellow" }, p: { k: "item", i: "kpurple" },
  h: { k: "item", i: "hammer" }, w: { k: "item", i: "wrench" }, f: { k: "item", i: "fuse" }, n: { k: "item", i: "note" }, c: { k: "item", i: "crank" },
  e: { k: "item", i: "gear" }, a: { k: "item", i: "battery" },
  T: { k: "prop", p: "table" }, O: { k: "prop", p: "shelf" }, Z: { k: "prop", p: "bed" }, U: { k: "prop", p: "couch" }, L: { k: "prop", p: "lamp" },
  Q: { k: "prop", p: "clock" }, E: { k: "prop", p: "crate" }, A: { k: "prop", p: "barrel" }, I: { k: "prop", p: "piano" },
  "1": { k: "prop", p: "plant" },
};
function fromText(rows, extra) {
  const h = rows.length, w = rows[0].length;
  for (const r of rows) if (r.length !== w) throw new Error("map row length " + r.length + " != " + w + ": " + r);
  const m = { v: 1, w, h, t: "", o: [], name: extra.name, s: extra.s };
  const grid = rows.map((r) => [...r]);
  const floorNear = (x, y) => {
    for (let d = 1; d < 6; d++) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) {
      const c = (rows[y + dy * d] || "")[x + dx * d];
      if (c && isFloor(c)) return c;
    }
    return ".";
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = grid[y][x], L = LEGEND[c];
    if (!L) continue;
    const o = { ...L, x, y };
    if (o.k === "exit") o.n = extra.exit || [];
    if (o.k === "prop" && extra.rot && extra.rot[x + "," + y] != null) o.r = extra.rot[x + "," + y];
    m.o.push(o);
    grid[y][x] = floorNear(x, y);
  }
  for (const s of extra.signs || []) m.o.push({ k: "sign", ...s });
  m.t = grid.map((r) => r.join("")).join("");
  return m;
}

export const CHAPTERS = [
  {
    id: "c1", n: 1, title: "The Clocktower Inn", color: "#c9a227",
    blurb: "A storm drove you into the old inn. At midnight the big clock struck thirteen...",
    intro: [
      "The storm drove your group into the Clocktower Inn, the oldest building in Bramblewick.",
      "The innkeeper was gone. Only the caretaker was there: a tall wind-up man of brass and string. The Tinker.",
      "At midnight the great clock struck THIRTEEN. Every door in the inn locked by itself.",
      "The front gate needs its CRANK and its BIG GEAR to open. Find them. Stay together. Don't let him wind you up.",
    ],
    map: () => fromText([
      "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%",
      "%T,,,,,,,,C#....Q....#COOOOO::::::OOOO:%",
      "%T,,,,h,,,,#.........#:::::::::::::::::%",
      "%,,,,,,,,,,#.L.....L.#:::T:::::::T:::r:%",
      "%,,TT,,,,,,#....V....#:::T:::::::T:::::%",
      "%,,TT,,,,n,#...e.....#:::::::::::::::::%",
      "%,,,,,,,,,,#.........#L:::::::::::::::C%",
      "%1,,,,,,,,L#....T....#:::::OOOOOO::::::%",
      "%,,,,,,,,,,#.........#:::::::::::::::1:%",
      "%####Y##########F#######H##############%",
      "%C.........#1:::::::::::::1#OOOO.....C.%",
      "%..........#:::::::::::::::#...........%",
      "%.L......L.#:::TTT:::::::::#..TTT......%",
      "%..TTTTTT..#:::::::::L:::::#...........%",
      "%..TTTTTT..d:::::::::::::::K...........%",
      "%..........#::::U:::S::::::#.L.........%",
      "%.y........#::::U::::::::::#.........c.%",
      "%1........L#:::::::::::::::#OOOO......1%",
      "%..........#1:::::::::::::1#...........%",
      "%####B##########X#######R##############%",
      "%,,,,,,,,,,#1___L___1#:::::::::::::::::%",
      "%,,AA,,,,,,#_________#:::::::::::::::L:%",
      "%,,AA,,,,,,#_________###d#####d####d###%",
      "%,,,,,,,,,,#1_______1#Z.....#Z....#Z...%",
      "%,,,,f,,,,,#_________#......#.....#....%",
      "%,,,,,,,,,L#____1____#.....C#...b.#...C%",
      "%C,,,,,,,,,#_________#.L....#.....#T...%",
      "%,,,,,,,,,E#1_______1#......#..T..#....%",
      "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%",
    ], {
      name: "The Clocktower Inn", exit: ["crank", "gear"],
      s: { story: "", speed: 1, wake: 18, dark: 0.65 },
      signs: [
        { x: 18, y: 18, m: "FRONT GATE: needs its crank + big gear" },
        { x: 13, y: 8, m: "The clock that struck 13" },
        { x: 2, y: 14, m: "Dining Room" },
      ],
    }),
  },
  { id: "c2", n: 2, title: "Bramblewick School", color: "#2f7df6", soon: 1, blurb: "Detention never ends. The bell rings, and the hallways rearrange themselves." },
  { id: "c3", n: 3, title: "The Toy Factory", color: "#e8312a", soon: 1, blurb: "Where the Tinker was built. The conveyor belts are still running." },
  { id: "c4", n: 4, title: "The Midnight Train", color: "#2fc24a", soon: 1, blurb: "The last train out of town. Every carriage is locked, and something walks the roof." },
  { id: "c5", n: 5, title: "The Tinker's Workshop", color: "#a64bf4", soon: 1, blurb: "Find his winding key. Turn it backwards. End it." },
];

// ---------------------------------------------------------------- checks
// Problems that stop a map from being played, and whether it can really be beaten (keys reachable before their doors...).
export function checkMap(m) {
  const out = [];
  const starts = m.o.filter((o) => o.k === "start"), vill = m.o.filter((o) => o.k === "villain"), exits = m.o.filter((o) => o.k === "exit");
  if (!starts.length) out.push("Add a Player Start (where everyone spawns).");
  if (!vill.length) out.push("Add a Tinker Spawn (where the villain wakes up).");
  if (!exits.length) out.push("Add an Exit (the way out).");
  if (out.length) return { ok: false, problems: out };
  const r = solve(m);
  if (!r.ok) out.push(r.why);
  return { ok: out.length === 0, problems: out, steps: r.steps };
}

// Walk from the start: pick up every item you can reach, open every door you have the item for, repeat. Items are used up
// when they open a door (like in the game), so the checker spends an item only on a door that leads somewhere new.
export function solve(m) {
  const W = m.w, H = m.h;
  const at = new Map(); // "x,y" -> objects
  for (const o of m.o) { const k = o.x + "," + o.y; if (!at.has(k)) at.set(k, []); at.get(k).push(o); }
  const solidProp = (x, y) => (at.get(x + "," + y) || []).some((o) => o.k === "prop" || o.k === "closet");
  const door = (x, y) => (at.get(x + "," + y) || []).find((o) => o.k === "door" || o.k === "exit");
  const start = m.o.find((o) => o.k === "start");
  const opened = new Set(), have = {}, taken = new Set();
  const exit = m.o.find((o) => o.k === "exit");
  const needs = [...(exit.n || [])];
  let steps = 0;
  const reach = () => {
    const seen = new Set([start.x + "," + start.y]), q = [[start.x, start.y]], blockers = [];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + "," + ny;
        if (seen.has(k) || !isFloor(tileAt(m, nx, ny)) || solidProp(nx, ny)) continue;
        const d = door(nx, ny);
        if (d && d.l !== "none" && !opened.has(k)) { if (!blockers.includes(d)) blockers.push(d); continue; }
        if (d && d.k === "exit") { if (!blockers.includes(d)) blockers.push(d); continue; }
        seen.add(k); q.push([nx, ny]);
      }
    }
    return { seen, blockers };
  };
  for (let guard = 0; guard < 400; guard++) {
    const { seen, blockers } = reach();
    for (const o of m.o) if (o.k === "item" && !taken.has(o) && seen.has(o.x + "," + o.y)) { taken.add(o); have[o.i] = (have[o.i] || 0) + 1; }
    // the exit: every part reachable?
    const ex = blockers.find((b) => b.k === "exit");
    if (ex) {
      const missing = needs.filter((n) => !have[n]);
      if (!missing.length) return { ok: true, steps };
    }
    const d = blockers.find((b) => b.k === "door" && have[LOCKS[b.l].item] > 0 && !(needs.includes(LOCKS[b.l].item) && have[LOCKS[b.l].item] <= 1 && b.l !== "code"));
    const d2 = d || blockers.find((b) => b.k === "door" && have[LOCKS[b.l].item] > 0);
    if (!d2) {
      if (ex) return { ok: false, why: "The Exit needs " + needs.filter((n) => !have[n]).map((n) => ITEMS[n].name).join(" + ") + ", but players can't reach " + (needs.filter((n) => !have[n]).length > 1 ? "them." : "it."), steps };
      const b = blockers.find((b) => b.k === "door");
      if (b) return { ok: false, why: "Players get stuck at the " + LOCKS[b.l].name + ": they can't reach a " + ITEMS[LOCKS[b.l].item].name + " first.", steps };
      return { ok: false, why: "Players can't walk from the Player Start to the Exit.", steps };
    }
    opened.add(d2.x + "," + d2.y);
    if (d2.l !== "code") have[LOCKS[d2.l].item]--; // (the Code Note is kept: you just read it)
    steps++;
  }
  return { ok: false, why: "This map is too tangled to check.", steps };
}

// ---------------------------------------------------------------- small helpers
export function mapFrom(src, shared) { // "c1" -> a chapter map; a share code -> the fetched map
  const ch = CHAPTERS.find((c) => c.id === src);
  if (ch && ch.map) return ch.map();
  return shared || null;
}
// a little top-down picture of a map (the builder's publish picture, community cards)
export function drawMapPicture(m, cv) {
  const g = cv.getContext("2d");
  const s = Math.min(cv.width / m.w, cv.height / m.h), ox = (cv.width - m.w * s) / 2, oy = (cv.height - m.h * s) / 2;
  g.fillStyle = "#07070b"; g.fillRect(0, 0, cv.width, cv.height);
  const col = { ".": "#6b4a2e", ",": "#8c9298", ":": "#7a2a33", "_": "#2f5a2a", "#": "#2c2238", "%": "#5a2e24", "=": "#1f3d1c" };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = m.t[y * m.w + x]; if (c === " ") continue;
    g.fillStyle = col[c]; g.fillRect(ox + x * s, oy + y * s, s + 0.5, s + 0.5);
  }
  for (const o of m.o) {
    let c = null;
    if (o.k === "door") c = o.l === "none" ? "#c08a50" : (ITEMS[LOCKS[o.l].item] || {}).color;
    else if (o.k === "item") c = ITEMS[o.i].color;
    else if (o.k === "exit") c = "#ffffff";
    else if (o.k === "start") c = "#33ff88";
    else if (o.k === "villain") c = "#ff2222";
    else if (o.k === "prop" || o.k === "closet") c = "#3a3026";
    if (!c) continue;
    g.fillStyle = c;
    const k = o.k === "item" ? 0.25 : 0.08;
    g.fillRect(ox + (o.x + k) * s, oy + (o.y + k) * s, s * (1 - 2 * k), s * (1 - 2 * k));
  }
}
