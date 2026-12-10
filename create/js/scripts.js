// SCRIPTS for GunnerVerse Studio games: real JavaScript that players write (or start from an example) to make their game
// do anything. A script lives INSIDE a part or a GUI thing (that's `me`), or in the whole game (game.scripts, game.js).
//
// SAFETY: scripts in published games are written by other players, so they never run on the page itself. They run in a
// locked box: a hidden <iframe sandbox="allow-scripts"> (no access to the page, the account or saved games) with a
// Content-Security-Policy that blocks the internet, and inside it a Web Worker (so a loop that never ends can't freeze
// the game; play.js stops scripts that don't answer for 5 seconds). They only talk to the game with messages:
//   game -> scripts: init {things, scripts, p}, tick {dt, p (player), m (things the game moved), ev (clicks, touches, keys)}
//   scripts -> game: {t: "out", c: [commands]} after each tick (see apply() in play.js for the list of commands)
// Words a script shows on the screen go through the same bad-word / link filter as the rest of the game (play.js).

export const HELP = [
  ["This thing (me)", [
    ["me.onClick(function () {\n  \n})", "Do something when this is clicked (GUI buttons, or parts in the game)"],
    ["me.onTouch(function () {\n  \n})", "Do something when the player touches this part"],
    ["me.hide()", "Hide it (and walk through it)"], ["me.show()", "Show it again"], ["me.toggle()", "Hide it if it's showing, show it if it's hidden"],
    ["me.moveTo(0, 5, 0)", "Jump to a spot (x, y, z). Also works with a thing: me.moveTo(player)"],
    ["me.move(0, 1, 0)", "Move a little (x, y, z)"], ["me.forward(2)", "Move forward the way it's facing"],
    ["me.moveToward(player, 1)", "Step toward something"], ["me.follow(player, 6)", "Chase something forever (6 = speed). me.stop() stops"],
    ["me.turn(90)", "Turn (degrees)"], ["me.spin(90)", "Keep spinning (degrees every second)"], ["me.lookAt(player)", "Face something"],
    ["me.color = \"red\"", "Change the color (names like \"red\" or codes like \"#ff0000\")"], ["me.text = \"Hi!\"", "Change the words (signs, GUI)"],
    ["me.solid = false", "Let players walk through it"], ["me.transparency = 50", "See-through: 0 = solid, 100 = invisible (it's still there!)"], ["me.distanceTo(player)", "How far away something is"],
    ["me.play(\"dance\")", "Play an animation: one you made in 🎞️ My animations (its name), walk / run / dance / wave / fly / stop, or an imported model's own animation"], ["me.clone()", "Make a copy (it starts in the same spot)"], ["me.destroy()", "Delete it from the game"],
    ["me.x", "Where it is: me.x, me.y, me.z (GUI: % across and down the screen)"]]],
  ["The player", [
    ["player.teleport(0, 10, 0)", "Send the player somewhere (or player.teleport(find(\"Spot\")))"], ["player.respawn()", "Back to the checkpoint"],
    ["player.speed = 2", "Run 2 times faster (1 = normal)"], ["player.jump = 2", "Jump 2 times higher"],
    ["player.damage(25)", "Hurt the player (health starts at 100)"], ["player.health = 100", "Set the health"],
    ["player.freeze()", "Stop the player from moving (player.unfreeze() lets go)"], ["player.coins", "How many coins they have"], ["player.x", "Where the player is: player.x, player.y, player.z"]]],
  ["Weapons 🎒", [
    ["onAttack(function (aim) {\n  \n})", "In a home-made weapon's script: runs when the player uses it. aim.target = what you aim at (or null), aim.x / aim.y / aim.z = in front of you"],
    ["shoot({ damage: 20, speed: 80, color: \"purple\", size: 0.5 })", "Fire a shot where the player aims (also: drop = falls, freeze = seconds frozen, boom = explosion size, count + spread = many shots)"],
    ["me.onEquip(function () {\n  \n})", "In a script inside a weapon: runs when the player gets it (at the start, or picking it up)"],
    ["me.onAttack(function (aim) {\n  \n})", "In a script inside a weapon: runs every time the player uses it"],
    ["me.damage(25)", "Hurt a monster (it has 100 health; 0 = defeated)"], ["me.onHit(function (damage) {\n  \n})", "Do something when a weapon hits this"]]],
  ["Studio tools 🧰", [
    ["addTool(\"Build a maze\", \"🗺️\", function () {\n  \n})", "Only in a Game Script: adds a button to the 🧰 Tools menu at the top of the studio. Clicking it runs this while you build, and what it builds stays in your game"]]],
  ["Finding things", [
    ["find(\"Door\")", "Get a part or GUI by its name (the name in the Explorer)"], ["findAll(\"Coin\")", "Get every thing with that name"],
    ["build(\"block\", { x: 0, y: 0, z: 0, width: 4, height: 6, depth: 1, color: \"#ff0000\" })", "Build a new part while the game runs (also: texture, textureSize, stretch, material, solid, name, turn). Types: block, ball, cylinder, wedge, coin, light, lava, crate..."]]],
  ["Time", [
    ["after(2, function () {\n  \n})", "Do something after 2 seconds"], ["every(1, function () {\n  \n})", "Do something every second"],
    ["onUpdate(function (dt) {\n  \n})", "Do something every frame (dt = seconds since the last frame)"], ["await wait(1)", "Wait 1 second, then keep going"]]],
  ["Keys, screen and sound", [
    ["onKey(\"f\", function () {\n  \n})", "Do something when a key is pressed"], ["say(\"Hello!\")", "Show a message in the middle of the screen"],
    ["print(\"hi\")", "Write in the Output box (for testing)"], ["sound(\"scream\")", "Sounds: beep coin jump boom door alarm scream win lose click"],
    ["camera.view(find(\"Camera 1\"))", "Look through a Security Camera (camera.reset() goes back)"]]],
  ["The game", [
    ["win(\"You win!\")", "The player wins"], ["lose(\"Game over!\")", "The player loses (they can try again)"], ["game.sky = \"night\"", "Change the sky: day, sunset, night, space, backrooms"],
    ["game.time", "Seconds since the game started"], ["random(1, 10)", "A random whole number"], ["shared.score = 0", "\"shared\" is the same for every script (keep scores here)"]]],
  ["Unity-style scripts ⭐", [
    ["function start() {\n  \n}", "Runs once when the game starts (after every script has run). Write it anywhere in the script"],
    ["function update(dt) {\n  \n}", "Runs every frame. dt = seconds since the last frame"],
    ["function onClick() {\n  \n}", "Runs when this thing is clicked (also: onTouch, onTouchEnd, onTriggerEnter, onTriggerExit)"],
    ["function onCollide(other) {\n  \n}", "Something with physics bumped into something (other = what it hit). Also onCollisionEnter(other)"],
    ["function onKey(key) {\n  \n}", "Any key pressed (also onKeyUp, onMouseDown(pos), onMouseUp, lateUpdate(dt), onDestroy, onHit(damage))"],
    ["this.transform.position.y += 1", "this.gameObject = me, this.transform = me.transform"],
    ["me.transform.rotate(0, 90 * dt, 0)", "Turn on x, y, z (rotate(90) = just around)"], ["me.transform.translate(0, 0, -5 * dt)", "Move by x, y, z"],
    ["me.transform.forward", "Which way it faces ({x, y, z}); also .right, .up"], ["me.rotationX = 45", "Tilt (rotationX / rotationY / rotationZ, degrees)"],
    ["me.scale = 2", "How big it looks (1 = normal). Or me.scale = [1, 2, 1]"], ["me.material = \"neon\"", "plastic, smooth, metal, neon, glass, grass"],
    ["me.tag = \"Enemy\"", "A tag (also in the Inspector). findWithTag(\"Enemy\"), findAllWithTag(\"Coin\")"],
    ["me.parent", "What it's inside (Hierarchy). me.children, me.setParent(find(\"Car\")), me.setParent(null)"],
    ["me.setActive(false)", "Turn it off / on (hidden + walk through)"], ["me.destroy(2)", "Destroy it (and its children) in 2 seconds"]]],
  ["Making things 🧱", [
    ["spawn(\"cube\", { x: 0, y: 10, z: 0, color: \"red\" })", "A new shape: cube, sphere, cylinder, cone, wedge, plane (also size, material, name, tag, gravity, velocity, parent)"],
    ["instantiate(find(\"Coin\"), 0, 5, 0)", "A copy of a thing (and everything inside it), somewhere else"],
    ["destroy(thing, 1)", "Destroy it (in 1 second)"], ["findWithTag(\"Enemy\")", "The first thing with that tag"], ["findAllWithTag(\"Coin\")", "A list of every thing with that tag"]]],
  ["Physics 🪨", [
    ["me.useGravity = true", "It falls and lands on solid things"], ["me.velocity = { x: 0, y: 10, z: 0 }", "Its speed (studs per second). me.setVelocity(0, 10, 0)"],
    ["me.addForce(0, 20, 0)", "A push (adds to its speed)"], ["me.bounciness = 0.6", "0 = no bounce, 1 = super bouncy"], ["me.drag = 1", "Slows it down over time"]]],
  ["Animation from code 🎞️", [
    ["me.tween({ y: me.y + 5 }, 1, { ease: \"bounceOut\" })", "Smoothly change things over 1 second: x y z, rotation, rotationX/Z, scale, color, transparency"],
    ["me.tween({ rotation: 360 }, 2, { loop: true })", "loop: true (or a number), yoyo: true (back and forth), delay: 0.5, onComplete: function"],
    ["await me.tween({ x: 10 }, 1)", "Wait until it's done, then keep going"],
    ["me.animate([\n  { time: 0, y: 0 },\n  { time: 1, y: 5, ease: \"easeOut\" },\n  { time: 2, y: 0 },\n], { loop: true })", "Keyframes: where it is at each time"],
    ["sequence(\n  function () { return me.tween({ y: 5 }, 1) },\n  0.5,\n  function () { return me.tween({ y: 0 }, 1) },\n)", "One thing after another (a number = wait seconds). { loop: true } at the end repeats"],
    ["tween(label, { x: 80, alpha: 0 }, 0.5)", "Works on ui things, GUI and plain objects too"],
    ["const t = me.tween({ x: 5 }, 2)\nt.stop()", "A tween handle: .stop() .pause() .resume() .restart()"],
    ["Ease", "linear, easeIn, easeOut, easeInOut, cubicIn/Out, sineIn/Out/InOut, backIn/Out, elasticIn/Out, bounceIn/Out"]]],
  ["GUI from code 🖥️", [
    ["const label = ui.text(\"Score: 0\", { x: 50, y: 8, size: 30 })", "Words on the screen. x, y = where its middle is (% of the screen)"],
    ["ui.button(\"Play\", { x: 50, y: 60 }, function () {\n  \n})", "A button that does something when clicked (w, h, bg, color, size, round...)"],
    ["const panel = ui.panel({ w: 40, h: 50, bg: \"#1d2a52\", text: \"Shop\" })", "A box; put things inside with { parent: panel } (x, y are then % of the panel)"],
    ["ui.image(\"⭐\", { x: 90, y: 10, w: 8, h: 8 })", "A picture: an emoji or the name of an imported picture"],
    ["ui.slider({ min: 0, max: 100, value: 50, text: \"Volume\" }, function (v) {\n  \n})", "A slider; the function gets the new value"],
    ["const hp = ui.healthBar({ x: 50, y: 5, w: 30 })\nhp.value = player.health", "A bar (value from min to max, color = the fill). ui.bar(...) too"],
    ["label.text = \"Score: \" + score", "Change it any time: text, x, y, w, h, color, bg, size, alpha, visible, value, rotation, scale"],
    ["label.hide()", "hide(), show(), toggle(), destroy(), onClick(fn), tween({...}, secs), ui.clear()"],
    ["anchor: \"topleft\"", "Which corner sits at x, y: topleft, top, topright, left, center, right, bottomleft, bottom, bottomright"]]],
  ["Input, camera, console ⌨️", [
    ["input.key(\"w\")", "Is this key held down right now? (in update)"], ["input.axis(\"horizontal\")", "-1, 0 or 1 from A/D or ←/→ (\"vertical\": W/S or ↑/↓)"],
    ["input.mouseX", "The mouse: input.mouseX / mouseY (% of the screen), input.mouseDown"],
    ["camera.follow(me)", "The camera follows this thing (camera.reset() goes back)"], ["camera.moveTo(0, 30, 30)\ncamera.lookAt(0, 0, 0)", "Put the camera somewhere and point it"],
    ["camera.distance = 25", "How far the camera is (also camera.fov = 80)"], ["camera.shake(1, 0.5)", "Shake the camera (power, seconds)"],
    ["console.log(\"hi\")", "Print to the Console (console.warn / console.error show as warnings / errors)"], ["time.deltaTime", "time.time, time.deltaTime, time.frameCount"],
    ["playTone(440, 0.2)", "Beep a note (Hz, seconds, \"square\" / \"sine\" / \"triangle\" / \"sawtooth\")"], ["restart()", "Start the game over"]]],
];

// (the script in the Backrooms game from create/?new=backrooms, also in the Examples list: it builds the whole maze)
export const BACKROOMS_CODE = `// THE BACKROOMS MAZE BUILDER
// This script builds the whole Backrooms when the game starts: a NEW maze every time you play!
// Change these numbers to change your Backrooms:
const ROOMS = 19        // how many rooms across (use an odd number: you start in the middle). Bigger = more lost!
const ROOM = 14         // how wide each room is (studs)
const HEIGHT = 11       // how high the ceiling is
const OPEN = 0.35       // how many extra walls get knocked out (0 = a real maze, 0.6 = big open rooms)
const LIGHTS = 0.6      // how many rooms get a ceiling light (0 = none, 1 = every room)
const BOTTLES = 12      // how many Almond Water bottles are hidden

const SIZE = ROOMS * ROOM, HALF = SIZE / 2
function middle(i) { return -HALF + ROOM / 2 + i * ROOM }   // the middle of room number i
function chance(n) { return Math.random() < n }

// 1. the carpet and the ceiling
build("block", { name: "Carpet", x: 0, y: -1, z: 0, width: SIZE + 2, height: 1, depth: SIZE + 2, texture: "oldcarpet", textureSize: 6 })
build("block", { name: "Ceiling", x: 0, y: HEIGHT, z: 0, width: SIZE + 2, height: 1, depth: SIZE + 2, texture: "ceiling", textureSize: 4 })

// 2. carve a maze: start in the middle room and wander around knocking down walls (so every room can be reached)
const east = [], south = [], seen = []   // east[i][j] = a wall on the east side of room i, j (south = its south side)
for (let i = 0; i < ROOMS; i++) {
  east.push([]); south.push([]); seen.push([])
  for (let j = 0; j < ROOMS; j++) { east[i].push(true); south[i].push(true); seen[i].push(false) }
}
const start = Math.floor(ROOMS / 2)
const path = [[start, start]]
seen[start][start] = true
while (path.length > 0) {
  const [i, j] = path[path.length - 1]
  const next = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(function ([a, b]) {
    return a >= 0 && b >= 0 && a < ROOMS && b < ROOMS && !seen[a][b]
  })
  if (next.length === 0) { path.pop(); continue }
  const [a, b] = next[random(0, next.length - 1)]
  if (a > i) east[i][j] = false
  else if (a < i) east[a][b] = false
  else if (b > j) south[i][j] = false
  else south[a][b] = false
  seen[a][b] = true
  path.push([a, b])
}
// knock out some more walls so it feels like big, confusing rooms
for (let i = 0; i < ROOMS; i++) for (let j = 0; j < ROOMS; j++) {
  if (chance(OPEN)) east[i][j] = false
  if (chance(OPEN)) south[i][j] = false
}

// 3. build the walls (walls in a row become one long wall)
function wall(x, z, w, d) {
  build("block", { name: "Wall", x: x, y: 0, z: z, width: w, height: HEIGHT, depth: d, texture: "wallpaper", textureSize: 6 })
}
wall(0, -HALF, SIZE + 2, 1); wall(0, HALF, SIZE + 2, 1); wall(-HALF, 0, 1, SIZE); wall(HALF, 0, 1, SIZE)   // the outside
for (let i = 0; i < ROOMS - 1; i++) {
  let j = 0
  while (j < ROOMS) {
    if (!east[i][j]) { j++; continue }
    let k = j
    while (k + 1 < ROOMS && east[i][k + 1]) k++
    wall(middle(i) + ROOM / 2, (middle(j) + middle(k)) / 2, 1, (k - j + 1) * ROOM + 1)
    j = k + 1
  }
}
for (let j = 0; j < ROOMS - 1; j++) {
  let i = 0
  while (i < ROOMS) {
    if (!south[i][j]) { i++; continue }
    let k = i
    while (k + 1 < ROOMS && south[k + 1][j]) k++
    wall((middle(i) + middle(k)) / 2, middle(j) + ROOM / 2, (k - i + 1) * ROOM + 1, 1)
    i = k + 1
  }
}

// 4. pillars and buzzing ceiling lights
const lights = []
for (let i = 0; i < ROOMS; i++) for (let j = 0; j < ROOMS; j++) {
  if (chance(0.1) && !(i === start && j === start)) {
    build("block", { name: "Pillar", x: middle(i), y: 0, z: middle(j), width: 2, height: HEIGHT, depth: 2, texture: "wallpaper", textureSize: 6 })
  }
  if (chance(LIGHTS)) {
    lights.push(build("block", { name: "Ceiling Light", x: middle(i) + 3, y: HEIGHT - 0.15, z: middle(j), width: 3, height: 0.2, depth: 6, color: "#fff8dc", material: "neon", solid: false }))
  }
}

// 5. hide the Almond Water
for (let n = 0; n < BOTTLES; n++) {
  build("coin", { name: "Almond Water", x: middle(random(0, ROOMS - 1)) - 3, y: 1.5, z: middle(random(0, ROOMS - 1)) - 3 })
}

// 6. the Entity starts in a far corner... and hunts you
const entity = find("Entity")
entity.moveTo(middle(0), 0, middle(0))

game.sky = "backrooms"
say("You noclipped out of reality... Find all the Almond Water. Don't let the Entity find you!", 5)

// a random light blinks off for a moment
every(0.3, function () {
  const light = lights[random(0, lights.length - 1)]
  if (!light) return
  light.hide()
  after(random(1, 3) / 10, function () { light.show() })
})

// sometimes ALL the lights near you go dark...
every(15, function () {
  const near = lights.filter(function (light) { return light.distanceTo(player) < 25 })
  for (const light of near) light.hide()
  after(1.2, function () { for (const light of near) light.show() })
})

// a warning when the Entity gets close
let warned = false
every(1, function () {
  const d = entity.distanceTo(player)
  if (d < 25 && !warned) { warned = true; say("You hear something behind you...", 2); sound("alarm") }
  if (d > 40) warned = false
})

// drink all the Almond Water to wake up (delete this part if you want it to never end!)
every(0.5, function () {
  if (player.coins >= BOTTLES) win("You found all the Almond Water... and woke up!")
})
`;

// (🧰 the Studio Tools example: a map builder in the Tools menu)
export const MAP_TOOL_CODE = `// 🧰 MAP BUILDER TOOL
// This script adds buttons to the 🧰 Tools menu at the top of the studio.
// Click one and it builds right now, while you're building (not when you Play).
// Tools only work when this script is in GAME SCRIPTS.

// a field of trees and rocks around the middle of the map
addTool("Build a forest", "🌲", function () {
  for (let i = 0; i < 40; i++) {
    const x = random(-80, 80), z = random(-80, 80)
    if (Math.abs(x) < 12 && Math.abs(z) < 12) continue   // (keep the spawn clear)
    build(random(0, 3) === 0 ? "rock" : "tree", { name: "Forest", x: x, y: 0, z: z, turn: random(0, 359) })
  }
  say("Built a forest! (Ctrl+Z takes it back)")
})

// a walled arena with a platform in the middle
addTool("Build an arena", "🏟️", function () {
  const SIZE = 60, HIGH = 6
  build("block", { name: "Arena Wall", x: 0, y: 0, z: -SIZE / 2, width: SIZE, height: HIGH, depth: 2, color: "gray" })
  build("block", { name: "Arena Wall", x: 0, y: 0, z: SIZE / 2, width: SIZE, height: HIGH, depth: 2, color: "gray" })
  build("block", { name: "Arena Wall", x: -SIZE / 2, y: 0, z: 0, width: 2, height: HIGH, depth: SIZE, color: "gray" })
  build("block", { name: "Arena Wall", x: SIZE / 2, y: 0, z: 0, width: 2, height: HIGH, depth: SIZE, color: "gray" })
  build("block", { name: "Arena Middle", x: 0, y: 0, z: 0, width: 10, height: 2, depth: 10, color: "orange" })
  say("Built an arena!")
})

// take away everything the forest tool made
addTool("Clear the forest", "🧹", function () {
  for (const t of findAll("Forest")) t.destroy()
})
`;

export const EXAMPLES = [
  { name: "🧰 Map builder tool (Tools menu)", for: "game", code: MAP_TOOL_CODE },
  { name: "Backrooms maze builder", for: "game", code: BACKROOMS_CODE },
  { name: "Open / close a panel", for: "gui", code: '// When this button is clicked, open (or close) the panel named "Shop".\n// (Change "Shop" to the name of YOUR panel.)\nme.onClick(function () {\n  find("Shop").toggle()\n  sound("click")\n})\n' },
  { name: "Click to open a door", for: "part", code: '// Click this part to open and close the part named "Door".\nconst door = find("Door")\n\nme.onClick(function () {\n  door.toggle()   // hidden = open, showing = closed\n  sound("door")\n})\n' },
  { name: "Chase the player", for: "part", code: '// This thing chases the player! (Great for an imported monster.)\nme.follow(player, 6)   // 6 = how fast\nme.play("Walk")        // imported characters: play a walk animation (if it has one)\n\nme.onTouch(function () {\n  sound("scream")\n  player.respawn()\n  say("It got you!")\n})\n' },
  { name: "Spin forever", for: "part", code: "// Spins around and around.\nme.spin(90)   // 90 degrees every second\n" },
  { name: "Drive back and forth", for: "part", code: "// Drives forward, then turns around every 3 seconds.\nevery(3, function () {\n  me.turn(180)\n})\n\nonUpdate(function (dt) {\n  me.forward(12 * dt)   // 12 studs every second\n})\n" },
  { name: "Countdown timer", for: "gui", code: '// Put this in a Text Label. Counts down, and you lose at 0.\nlet seconds = 60\n\nevery(1, function () {\n  seconds = seconds - 1\n  me.text = "⏱ " + seconds\n  if (seconds <= 0) lose("Time\'s up!")\n})\n' },
  { name: "Lava that hurts a little", for: "part", code: '// Touching this part takes away 25 health.\nme.onTouch(function () {\n  player.damage(25)\n  sound("boom")\n})\n' },
  { name: "Teleporter", for: "part", code: '// Touch this part to teleport to the part named "Exit".\nme.onTouch(function () {\n  player.teleport(find("Exit"))\n  sound("jump")\n})\n' },
  { name: "Flashlight (press F)", for: "game", code: '// Make a Light Bulb named "Flashlight". Press F to turn it on and off.\nconst light = find("Flashlight")\n\nonKey("f", function () {\n  light.toggle()\n  sound("click")\n})\n\n// keep it with the player\nonUpdate(function () {\n  light.moveTo(player.x, player.y + 3, player.z)\n})\n' },
  { name: "Blinking colors", for: "part", code: '// Changes color every half second.\nconst colors = ["red", "orange", "yellow", "green", "blue", "purple"]\nlet i = 0\n\nevery(0.5, function () {\n  me.color = colors[i]\n  i = (i + 1) % colors.length\n})\n' },
  { name: "Coin rain", for: "game", code: '// Every 2 seconds, a copy of the coin named "Coin" falls near the player.\nconst coin = find("Coin")\n\nevery(2, function () {\n  const c = coin.clone()\n  c.moveTo(player.x + random(-8, 8), player.y + 12, player.z + random(-8, 8))\n})\n' },
  { name: "Night guard (scary game)", for: "game", code: '// A scary night-guard game! You need:\n//  - a monster named "Monster" (try an imported model!)\n//  - a door named "Door" with a Wall Button (Switch) that turns it on / off\n//  - a Picture GUI named "Jumpscare" (hidden at start)\nconst monster = find("Monster")\nconst door = find("Door")\ngame.sky = "night"\nsay("Survive until 6 AM! Close the door when it comes!", 4)\n\nevery(3, function () {\n  if (door.visible && monster.distanceTo(door) < 8) return   // door closed: it waits\n  monster.moveToward(player, 3)                            // it sneaks closer...\n  monster.lookAt(player)\n  if (monster.distanceTo(player) < 5) {\n    sound("scream")\n    find("Jumpscare").show()\n    after(1.5, function () { lose("The monster got you!") })\n  }\n})\n\nafter(90, function () {\n  win("6 AM! You survived the night!")\n})\n' },
  { name: "⭐ GUI button + tween (Unity style)", for: "game", code: '// A title, and a button that bounces a part named "Box" up and down.\n// (Make a part and name it Box, or change the name below.)\nconst box = find("Box")\nconst title = ui.text("Press the button!", { x: 50, y: 12, size: 34, bold: true })\n\nconst btn = ui.button("Jump!", { x: 50, y: 85, w: 16, h: 8, size: 24 }, async function () {\n  btn.hide()\n  title.text = "Boing!"\n  await box.tween({ y: box.y + 6 }, 0.5, { ease: "cubicOut" })\n  await box.tween({ y: box.y - 6 }, 0.6, { ease: "bounceOut" })\n  title.text = "Again?"\n  btn.show()\n})\n\nfunction start() {\n  console.log("The GUI is ready")\n}\n' },
  { name: "⭐ Health bar + damage", for: "game", code: '// A health bar made from code. Press H to get hurt, and it turns red when low.\nconst bar = ui.healthBar({ x: 50, y: 5, w: 30, h: 3.5, text: "Health" })\n\nfunction update() {\n  bar.value = player.health\n  bar.color = player.health < 30 ? "#ff3b30" : "#1fae45"\n}\n\nfunction onKey(key) {\n  if (key === "h") { player.damage(10); camera.shake(0.6, 0.3) }\n}\n' },
  { name: "⭐ Keyframe animation", for: "part", code: '// Keyframes from code: where it is (and what color) at each time. Loops forever.\nfunction start() {\n  const x = me.x, y = me.y\n  me.animate([\n    { time: 0, x: x, y: y, color: "#2f7df6" },\n    { time: 1, x: x + 8, y: y + 4, ease: "easeOut" },\n    { time: 2, x: x + 8, y: y, ease: "bounceOut", color: "#ff3b30" },\n    { time: 3, x: x, y: y, color: "#2f7df6" },\n  ], { loop: true })\n}\n' },
  { name: "⭐ Spawn + physics", for: "game", code: '// Every second, a ball falls from the sky and bounces. They go away after 8 seconds.\nevery(1, function () {\n  const b = spawn("sphere", { x: player.x + random(-6, 6), y: player.y + 20, z: player.z + random(-6, 6), size: 1.5, color: "orange", tag: "Ball" })\n  b.useGravity = true\n  b.bounciness = 0.7\n  b.destroy(8)\n})\n' },
  { name: "⭐ Start menu", for: "game", code: '// A menu screen made from code. The player can\'t move until they press Play.\nplayer.freeze()\nconst menu = ui.panel({ w: 44, h: 46, text: "My Awesome Game", size: 30, bg: "#1d2a52" })\nui.text("Collect every coin!", { parent: menu, x: 50, y: 40, size: 20 })\nconst vol = ui.slider({ parent: menu, x: 50, y: 60, w: 60, text: "Music", value: 70 })\nui.button("▶ Play", { parent: menu, x: 50, y: 84, w: 50, h: 16, size: 24 }, async function () {\n  await menu.tween({ y: -40, alpha: 0 }, 0.5, { ease: "backIn" })\n  menu.destroy()\n  player.unfreeze()\n  console.log("Music volume: " + vol.value)\n})\n' },
  { name: "⭐ Move with WASD (update)", for: "part", code: '// Moves this thing with WASD / the arrow keys, every frame.\nconst speed = 10\n\nfunction update(dt) {\n  const x = input.axis("horizontal"), z = -input.axis("vertical")\n  this.transform.translate(x * speed * dt, 0, z * speed * dt)\n  if (x || z) me.rotation = Math.atan2(-x, -z) * 180 / Math.PI\n}\n' },
];

// ---------------------------------------------------------------- the box the scripts run in
// RUNTIME is turned into text (toString) and runs inside the sandbox, never on the page.
function RUNTIME(send) {
  "use strict";
  const things = new Map();
  const H = { click: new Map(), touch: new Map(), untouch: new Map(), key: new Map(), keyup: new Map(), attack: new Map(), hit: new Map(), equip: new Map(), tool: new Map(),
    collide: new Map(), uiclick: new Map(), uichange: new Map(), mdown: new Map(), mup: new Map(), destroy: new Map() };
  const updates = [], lates = [], timers = [], follows = new Map(), spins = new Map(), errs = new Map();
  const anims = [], uis = new Map(), held = new Set(), M = { x: 50, y: 50, down: false };
  let out = [], now = 0, lastDt = 0, frames = 0, cur = null, nclone = 1, nbuild = 1, nui = 1, ended = false, kidsDirty = true, parentSet = new Set(), wantK = false, wantM = false;
  const P = { x: 0, y: 0, z: 0, ry: 0, coins: 0, health: 100, speed: 1, jump: 1 };
  const shared = {}, missing = new Set();
  const R2D = 180 / Math.PI;
  const ANON = { name: "Script", id: "" }; // (code that runs after an await: we don't know which script any more)
  const MATS = ["plastic", "smooth", "metal", "neon", "glass", "grass"];
  const cmd = (...a) => { if (out.length < 4000) out.push(a); };
  const nice = (v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
  const clampN = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

  function report(e, sc) {
    const s = sc || cur || ANON;
    const n = (errs.get(s) || 0) + 1; errs.set(s, n);
    if (n > 6) return;
    const st = String((e && e.stack) || "");
    const m = st.match(/<anonymous>:(\d+):\d+/) || st.match(/Function:(\d+):\d+/);
    let msg = String((e && e.message) || e).slice(0, 300);
    if (/Cannot read propert(y|ies) of (null|undefined)/.test(msg)) msg += ". (Something you used isn't there: check the names you typed.)";
    else if (/\b(document|window|localStorage|THREE|require|alert|prompt)\b is not defined/.test(msg)) msg += ". (That's code for a web page, not GunnerVerse. Use me, find(\"Name\"), say(...) and the other commands. 🤖 Ask an AI explains them to the AI.)";
    cmd("err", s.name, m ? Math.max(1, +m[1] - 2) : 0, n === 6 ? msg + " (stopped showing this error)" : msg, s.id || "");
  }
  // Call fn for a script (sc), with `this` = self. Errors go to the Output / Console with the script's name and line.
  function call(fn, sc, self, args) {
    sc = sc || ANON;
    if ((errs.get(sc) || 0) > 6) return undefined;
    const prev = cur; cur = sc;
    try { return fn.apply(self, args); }
    catch (e) { report(e, sc); return undefined; }
    finally { cur = prev; }
  }
  function run(fn, sc, ...args) {
    const r = call(fn, sc, undefined, args);
    if (r && typeof r.then === "function") r.then(null, (e) => report(e, sc));
  }
  // ---- parents + children (the Hierarchy): a thing's children move and turn with it
  function refreshKids() { if (!kidsDirty) return; kidsDirty = false; parentSet = new Set(); for (const s of things.values()) if (s.parent && things.has(s.parent)) parentSet.add(s.parent); }
  const hasKids = (id) => { refreshKids(); return !!id && parentSet.has(id); };
  function kidsOf(id) { const o = []; if (!hasKids(id)) return o; for (const s of things.values()) if (s.parent === id) o.push(s); return o; }
  function descendants(id) { const o = [], q = [id], seen = new Set([id]); while (q.length) for (const k of kidsOf(q.shift())) if (!seen.has(k.id)) { seen.add(k.id); o.push(k); q.push(k.id); } return o; }
  function isAncestor(a, b) { for (let s = things.get(b), n = 0; s && n < 200; s = things.get(s.parent), n++) if (s.parent === a) return true; return false; } // (is a above b?)
  // Move every child of s by (dx, dy, dz) and turn them around s by dry degrees (s has already moved / turned).
  function carry(s, dx, dy, dz, dry) {
    const th = dry / R2D, c = Math.cos(th), sn = Math.sin(th);
    for (const k of descendants(s.id)) {
      if (dry) { const rx = k.x - (s.x - dx), rz = k.z - (s.z - dz); k.x = s.x - dx + rx * c + rz * sn; k.z = s.z - dz - rx * sn + rz * c; k.ry = (k.ry || 0) + dry; cmd("rot", k.id, nice(k.ry)); }
      k.x += dx; k.y += dy; k.z += dz;
      cmd("pos", k.id, nice(k.x), nice(k.y), nice(k.z));
    }
  }
  // A live {x, y, z} (changing .x moves the thing), like Unity's Vector3 on a transform.
  function vec3(read, write) {
    const o = {};
    ["x", "y", "z"].forEach((k, i) => Object.defineProperty(o, k, { enumerable: true, get() { return read()[i]; }, set(v) { const a = read().slice(); a[i] = +v || 0; write(a); } }));
    Object.defineProperty(o, "set", { value(x, y, z) { const p = spot(x, y, z); write([p.x, p.y, p.z]); return o; } });
    Object.defineProperty(o, "toJSON", { value() { const a = read(); return { x: nice(a[0]), y: nice(a[1]), z: nice(a[2]) }; } });
    Object.defineProperty(o, "toString", { value() { return "(" + read().map(nice).join(", ") + ")"; } });
    return o;
  }
  function colorOf(v, emptyOk) {
    let c = String(v == null ? "" : v).trim().toLowerCase();
    if (emptyOk && (c === "" || c === "none" || c === "transparent")) return "";
    c = COLORS[c] || c;
    if (/^#[0-9a-f]{3}$/.test(c)) c = "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    if (!/^#[0-9a-f]{6}$/.test(c)) throw new Error('Colors look like "red" or "#ff0000"');
    return c;
  }
  function need(fn, what) { if (typeof fn !== "function") throw new Error(what + " needs a function, like: " + what + "(function () { ... })"); }
  function on(map, id, fn, what) {
    need(fn, what);
    if (!map.has(id)) map.set(id, []);
    map.get(id).push({ fn, sc: cur });
  }
  const spot = (t, y, z) => {
    if (t && typeof t === "object" && "x" in t) return { x: +t.x || 0, y: +t.y || 0, z: +t.z || 0 };
    return { x: +t || 0, y: +y || 0, z: +z || 0 };
  };
  const COLORS = { red: "#e8261c", orange: "#ff7a1a", yellow: "#ffc531", green: "#1fae45", lime: "#7be03a", blue: "#2f7df6", cyan: "#13c4c4", purple: "#a64bf4",
    pink: "#ff4fa3", white: "#ffffff", black: "#111111", gray: "#a3a8b0", grey: "#a3a8b0", brown: "#8b5a2b", gold: "#ffc531" };

  class Thing {
    constructor(s) { Object.defineProperty(this, "_s", { value: s }); }
    get name() { return this._s.name; }
    get kind() { return this._s.kind; }
    get type() { return this._s.type; }
    get x() { return this._s.x; } set x(v) { this.moveTo(v, this._s.y, this._s.z); }
    get y() { return this._s.y; } set y(v) { this.moveTo(this._s.x, v, this._s.z); }
    get z() { return this._s.z; } set z(v) { this.moveTo(this._s.x, this._s.y, v); }
    get rotation() { return this._s.ry; }
    set rotation(v) { const s = this._s, old = s.ry || 0; s.ry = +v || 0; cmd("rot", s.id, nice(s.ry)); if (s.ry !== old && hasKids(s.id)) carry(s, 0, 0, 0, s.ry - old); }
    get rotationY() { return this._s.ry; } set rotationY(v) { this.rotation = v; }
    get rotationX() { return this._s.rx || 0; } set rotationX(v) { setRot3(this, [+v || 0, this._s.ry, this._s.rz || 0]); }
    get rotationZ() { return this._s.rz || 0; } set rotationZ(v) { setRot3(this, [this._s.rx || 0, this._s.ry, +v || 0]); }
    // ---- Unity-style: tag, parent / children, transform, gameObject
    get tag() { return this._s.tag || ""; } set tag(v) { this._s.tag = String(v == null ? "" : v).slice(0, 30); }
    get parent() { return this._s.parent && things.has(this._s.parent) ? get(this._s.parent) : null; }
    set parent(t) { this.setParent(t); }
    setParent(t) {
      if (t && t.gameObject) t = t.gameObject;
      const id = t && t._s ? t._s.id : "";
      if (id && (id === this._s.id || isAncestor(this._s.id, id))) throw new Error("A thing can't go inside itself (or inside its own child)");
      this._s.parent = id; kidsDirty = true; return this;
    }
    get children() { return kidsOf(this._s.id).map((s) => get(s.id)); }
    get gameObject() { return this; }
    get transform() { if (!this._tf) Object.defineProperty(this, "_tf", { value: makeTransform(this) }); return this._tf; }
    get active() { return this.visible; } set active(v) { this.visible = v; }
    setActive(v) { this.visible = !!v; return this; }
    // ---- size on screen (scale: 1 = normal, 2 = twice as big; it doesn't change what you bump into)
    get scale() { return (this._s.scl || [1, 1, 1])[0]; }
    set scale(v) {
      let a = typeof v === "number" ? [v, v, v] : Array.isArray(v) ? v : v && typeof v === "object" ? [v.x, v.y, v.z] : [1, 1, 1];
      a = [0, 1, 2].map((i) => clampN(a[i], 0.01, 100, 1)); this._s.scl = a; cmd("scl", this._s.id, a[0], a[1], a[2]);
    }
    get scaleX() { return (this._s.scl || [1, 1, 1])[0]; } set scaleX(v) { const a = (this._s.scl || [1, 1, 1]).slice(); a[0] = +v; this.scale = a; }
    get scaleY() { return (this._s.scl || [1, 1, 1])[1]; } set scaleY(v) { const a = (this._s.scl || [1, 1, 1]).slice(); a[1] = +v; this.scale = a; }
    get scaleZ() { return (this._s.scl || [1, 1, 1])[2]; } set scaleZ(v) { const a = (this._s.scl || [1, 1, 1]).slice(); a[2] = +v; this.scale = a; }
    get material() { return this._s.mat || "plastic"; }
    set material(v) { v = String(v).toLowerCase(); if (!MATS.includes(v)) throw new Error("Materials: " + MATS.join(", ")); this._s.mat = v; cmd("mat", this._s.id, v); }
    // ---- physics (a Rigidbody): velocity in studs per second, gravity, bounce
    get velocity() { const s = this._s; return vec3(() => [s.vx || 0, s.vy || 0, s.vz || 0], (a) => this.setVelocity(a[0], a[1], a[2])); }
    set velocity(v) { const p = spot(v); this.setVelocity(p.x, p.y, p.z); }
    setVelocity(x, y, z) { const s = this._s, p = spot(x, y, z); s.vx = clampN(p.x, -500, 500, 0); s.vy = clampN(p.y, -500, 500, 0); s.vz = clampN(p.z, -500, 500, 0); cmd("body", s.id, { v: [s.vx, s.vy, s.vz] }); return this; }
    addForce(x, y, z) { const p = spot(x, y, z), s = this._s; return this.setVelocity((s.vx || 0) + p.x, (s.vy || 0) + p.y, (s.vz || 0) + p.z); }
    get useGravity() { return !!this._s.grav; } set useGravity(v) { this._s.grav = !!v; cmd("body", this._s.id, { g: !!v }); }
    get gravity() { return this.useGravity; } set gravity(v) { this.useGravity = v; }
    get bounciness() { return this._s.bounce || 0; } set bounciness(v) { this._s.bounce = clampN(v, 0, 1, 0); cmd("body", this._s.id, { b: this._s.bounce }); }
    get drag() { return this._s.drag || 0; } set drag(v) { this._s.drag = clampN(v, 0, 20, 0); cmd("body", this._s.id, { d: this._s.drag }); }
    // ---- animation from code (see tween / animate below)
    tween(props, secs, opts) { return tween(this, props, secs, opts); }
    animate(keys, opts) { return animate(this, keys, opts); }
    stopTweens() { for (const a of anims) if (a.target === this) a.done = true; return this; }
    onCollide(fn) { on(H.collide, this._s.id, fn, "onCollide"); cmd("want", "collide", this._s.id); return this; }
    get visible() { return this._s.visible; } set visible(v) { this._s.visible = !!v; cmd("vis", this._s.id, !!v); }
    get solid() { return this._s.solid; } set solid(v) { this._s.solid = !!v; cmd("solid", this._s.id, !!v); }
    get transparency() { return this._s.transp || 0; } set transparency(v) { this._s.transp = Math.max(0, Math.min(100, +v || 0)); cmd("transp", this._s.id, this._s.transp); }
    get color() { return this._s.color; }
    set color(v) { v = String(v).toLowerCase(); v = COLORS[v] || v; if (!/^#[0-9a-f]{6}$/.test(v)) throw new Error('Colors look like "red" or "#ff0000"'); this._s.color = v; cmd("color", this._s.id, v); }
    get text() { return this._s.text; } set text(v) { this._s.text = String(v); cmd("text", this._s.id, String(v).slice(0, 200)); }
    get size() { return [this._s.sx, this._s.sy, this._s.sz]; }
    resize(x, y, z) { this._s.sx = +x || 1; this._s.sy = +y || 1; this._s.sz = +z || 1; cmd("size", this._s.id, this._s.sx, this._s.sy, this._s.sz); return this; }
    show() { this.visible = true; return this; }
    hide() { this.visible = false; return this; }
    toggle() { this.visible = !this._s.visible; return this; }
    moveTo(x, y, z) {
      const p = spot(x, y, z), s = this._s, dx = p.x - s.x, dy = p.y - s.y, dz = p.z - s.z;
      s.x = p.x; s.y = p.y; s.z = p.z; cmd("pos", s.id, nice(p.x), nice(p.y), nice(p.z));
      if ((dx || dy || dz) && hasKids(s.id)) carry(s, dx, dy, dz, 0);
      return this;
    }
    move(dx, dy, dz) { return this.moveTo(this._s.x + (+dx || 0), this._s.y + (+dy || 0), this._s.z + (+dz || 0)); }
    forward(n) { const a = this._s.ry / R2D; return this.move(-Math.sin(a) * (+n || 0), 0, -Math.cos(a) * (+n || 0)); }
    turn(deg) { this.rotation = this._s.ry + (+deg || 0); return this; }
    lookAt(t) { const p = spot(t); if (p.x !== this._s.x || p.z !== this._s.z) this.rotation = Math.atan2(-(p.x - this._s.x), -(p.z - this._s.z)) * R2D; return this; }
    distanceTo(t) { const p = spot(t); return Math.hypot(p.x - this._s.x, p.y - this._s.y, p.z - this._s.z); }
    moveToward(t, n) {
      const p = spot(t), dx = p.x - this._s.x, dz = p.z - this._s.z, d = Math.hypot(dx, dz);
      if (d < 1e-6) return this;
      const k = Math.min(d, +n || 1) / d;
      return this.move(dx * k, 0, dz * k);
    }
    follow(t, speed) { follows.set(this, { t: t || player, speed: speed == null ? 6 : +speed || 0 }); return this; }
    spin(speed) { spins.set(this, speed == null ? 90 : +speed || 0); return this; }
    stop() { follows.delete(this); spins.delete(this); return this; }
    play(name) { cmd("anim", this._s.id, String(name == null ? "" : name).slice(0, 60)); return this; }
    onClick(fn) { on(H.click, this._s.id, fn, "onClick"); cmd("want", "click", this._s.id); return this; }
    onTouch(fn) { on(H.touch, this._s.id, fn, "onTouch"); cmd("want", "touch", this._s.id); return this; }
    onTouchEnd(fn) { on(H.untouch, this._s.id, fn, "onTouchEnd"); cmd("want", "touch", this._s.id); return this; }
    onHit(fn) { on(H.hit, this._s.id, fn, "onHit"); cmd("want", "hit", this._s.id); return this; }
    onEquip(fn) { on(H.equip, this._s.id, fn, "onEquip"); return this; }   // (🎒 a weapon: the player got it)
    onAttack(fn) { on(H.attack, this._s.id, fn, "onAttack"); return this; } // (🎒 a weapon: the player used it)
    damage(n) { cmd("hurt", this._s.id, +n || 0); return this; }
    clone() {
      if (this._s.kind !== "part") throw new Error("Only parts can be cloned");
      const s = { ...this._s, id: "k" + nclone++ };
      things.set(s.id, s);
      cmd("clone", this._s.id, s.id);
      return new Thing(s);
    }
    destroy(delay) {
      if (+delay > 0) { api.after(+delay, () => this.destroy()); return; }
      const s = this._s; if (!things.has(s.id)) return;
      for (const k of descendants(s.id).reverse()) kill(k); // (its children go too, like Unity)
      kill(s);
    }
    toString() { return this._s.name; }
  }
  function kill(s) {
    const t = get(s.id);
    fire(H.destroy, s.id);
    things.delete(s.id); follows.delete(t); spins.delete(t); kidsDirty = true;
    for (const a of anims) if (a.target === t) a.done = true;
    cmd("destroy", s.id);
  }
  function setRot3(t, a) {
    const s = t._s, old = s.ry || 0;
    s.rx = +a[0] || 0; s.ry = +a[1] || 0; s.rz = +a[2] || 0;
    cmd("rot3", s.id, nice(s.rx), nice(s.ry), nice(s.rz));
    if (s.ry !== old && hasKids(s.id)) carry(s, 0, 0, 0, s.ry - old);
  }
  // this.transform / me.transform: position, rotation, localScale, forward, translate(), rotate(), lookAt(), parent...
  function makeTransform(t) {
    const s = t._s;
    const rot = () => vec3(() => [s.rx || 0, s.ry || 0, s.rz || 0], (a) => setRot3(t, a));
    return {
      get gameObject() { return t; }, get name() { return s.name; },
      get position() { return vec3(() => [s.x, s.y, s.z], (a) => t.moveTo(a[0], a[1], a[2])); }, set position(v) { t.moveTo(v); },
      get rotation() { return rot(); }, set rotation(v) { const p = spot(v); setRot3(t, [p.x, p.y, p.z]); },
      get eulerAngles() { return rot(); }, set eulerAngles(v) { const p = spot(v); setRot3(t, [p.x, p.y, p.z]); },
      get localScale() { return vec3(() => (s.scl || [1, 1, 1]).slice(), (a) => { t.scale = a; }); }, set localScale(v) { t.scale = v; },
      get forward() { const a = (s.ry || 0) / R2D; return { x: -Math.sin(a), y: 0, z: -Math.cos(a) }; },
      get right() { const a = (s.ry || 0) / R2D; return { x: Math.cos(a), y: 0, z: -Math.sin(a) }; },
      get up() { return { x: 0, y: 1, z: 0 }; },
      get parent() { const p = t.parent; return p ? p.transform : null; }, set parent(p) { t.setParent(p); },
      setParent(p) { t.setParent(p); return this; },
      get childCount() { return kidsOf(s.id).length; },
      getChild(i) { const k = kidsOf(s.id)[i]; return k ? get(k.id).transform : null; },
      translate(x, y, z) { const p = spot(x, y, z); t.move(p.x, p.y, p.z); return this; },
      rotate(x, y, z) { if (y === undefined && z === undefined) { t.turn(x); return this; } setRot3(t, [(s.rx || 0) + (+x || 0), (s.ry || 0) + (+y || 0), (s.rz || 0) + (+z || 0)]); return this; },
      lookAt(o) { t.lookAt(o); return this; },
      toString() { return "Transform(" + s.name + ")"; },
    };
  }
  const wrap = new Map();
  const get = (id) => { const s = things.get(id); if (!s) return null; if (!wrap.has(s)) wrap.set(s, new Thing(s)); return wrap.get(s); };

  // ---------------------------------------------------------------- 🎞️ ANIMATION FROM CODE: tween + keyframes
  // tween(thing, { y: 5, rotation: 90, color: "red" }, 1, { ease: "bounceOut", loop: true, yoyo: true, delay: 0.5 })
  // animate(thing, [{ time: 0, y: 0 }, { time: 1, y: 5, ease: "easeOut" }, { time: 2, y: 0 }], { loop: true })
  // Both work on parts, GUI things, ui.* things and plain objects; they return a handle: .stop() .pause() .resume(), and
  // `await` waits for the end. sequence(fn, 0.5, fn...) runs steps one after another.
  function bounceOut(t) { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; }
  const EASE = {
    linear: (t) => t, easeIn: (t) => t * t, easeOut: (t) => t * (2 - t), easeInOut: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
    cubicIn: (t) => t * t * t, cubicOut: (t) => 1 - Math.pow(1 - t, 3), cubicInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    sineIn: (t) => 1 - Math.cos((t * Math.PI) / 2), sineOut: (t) => Math.sin((t * Math.PI) / 2), sineInOut: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    backIn: (t) => 2.70158 * t * t * t - 1.70158 * t * t, backOut: (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
    elasticOut: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
    elasticIn: (t) => (t === 0 || t === 1 ? t : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * ((2 * Math.PI) / 3))),
    bounceOut, bounceIn: (t) => 1 - bounceOut(1 - t), step: (t) => (t < 1 ? 0 : 1),
  };
  const EASE_LC = Object.fromEntries(Object.entries(EASE).map(([k, v]) => [k.toLowerCase(), v]));
  Object.assign(EASE_LC, { smooth: EASE.easeInOut, in: EASE.easeIn, out: EASE.easeOut, inout: EASE.easeInOut, bounce: bounceOut, elastic: EASE.elasticOut, back: EASE.backOut });
  const easeOf = (e) => (typeof e === "function" ? e : EASE_LC[String(e || "").toLowerCase().replace(/[^a-z]/g, "")] || EASE.easeInOut);
  const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  function mixHex(a, b, f) {
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), ch = (n, s) => (n >> s) & 255;
    return "#" + [16, 8, 0].map((s) => Math.round(ch(A, s) + (ch(B, s) - ch(A, s)) * f).toString(16).padStart(2, "0")).join("");
  }
  const lerpVal = (a, b, f) => (typeof a === "number" && typeof b === "number" ? a + (b - a) * f : isHex(a) && isHex(b) ? mixHex(a, b, f) : f < 1 ? a : b);
  const COLOR_KEYS = { color: 1, bg: 1, border: 1 };
  // {position: {x, y, z}, rotation: {...}, scale: 2} -> the simple keys tween understands
  function expand(target, o) {
    const v = {};
    for (const k in o) {
      if (k === "time" || k === "t" || k === "at" || k === "ease") continue;
      let val = o[k];
      if (k === "position" && val && typeof val === "object") { const p = spot(val); v.x = p.x; v.y = p.y; v.z = p.z; continue; }
      if (target instanceof Thing && k === "rotation" && val && typeof val === "object") { const p = spot(val); v.rotationX = p.x; v.rotation = p.y; v.rotationZ = p.z; continue; }
      if (target instanceof Thing && k === "scale" && val && typeof val === "object") { const a = Array.isArray(val) ? val : [val.x, val.y, val.z]; v.scaleX = +a[0]; v.scaleY = +a[1]; v.scaleZ = +a[2]; continue; }
      if (target instanceof Thing && k === "scale") { v.scaleX = v.scaleY = v.scaleZ = +val; continue; }
      if (target instanceof Thing && (k === "ry" || k === "rotationY")) { v.rotation = +val; continue; }
      if (COLOR_KEYS[k]) val = colorOf(val, k !== "color");
      v[k] = val;
    }
    return v;
  }
  function readProp(t, k) {
    if (t instanceof Thing) {
      const s = t._s, sc = s.scl || [1, 1, 1];
      return { x: s.x, y: s.y, z: s.z, rotation: s.ry || 0, rotationX: s.rx || 0, rotationZ: s.rz || 0, scaleX: sc[0], scaleY: sc[1], scaleZ: sc[2], color: s.color, transparency: s.transp || 0 }[k];
    }
    if (t instanceof UIEl) return t._s[k] !== undefined ? t._s[k] : UI_START[k];
    return t[k];
  }
  function writeProps(t, v) {
    if (t instanceof Thing) {
      const s = t._s;
      if ("x" in v || "y" in v || "z" in v) t.moveTo("x" in v ? v.x : s.x, "y" in v ? v.y : s.y, "z" in v ? v.z : s.z);
      if ("rotationX" in v || "rotationZ" in v) setRot3(t, ["rotationX" in v ? v.rotationX : s.rx || 0, "rotation" in v ? v.rotation : s.ry, "rotationZ" in v ? v.rotationZ : s.rz || 0]);
      else if ("rotation" in v) t.rotation = v.rotation;
      if ("scaleX" in v || "scaleY" in v || "scaleZ" in v) { const c = s.scl || [1, 1, 1]; t.scale = ["scaleX" in v ? v.scaleX : c[0], "scaleY" in v ? v.scaleY : c[1], "scaleZ" in v ? v.scaleZ : c[2]]; }
      if ("color" in v || "transparency" in v) { // (fast: no rebuilding, so it can change every frame)
        if (isHex(v.color)) s.color = v.color;
        if ("transparency" in v) s.transp = clampN(v.transparency, 0, 100, 0);
        cmd("look", s.id, isHex(v.color) ? v.color : null, "transparency" in v ? nice(s.transp) : null);
      }
      return;
    }
    if (t instanceof UIEl) { const p = {}; for (const k in v) { const n = UI_PROPS[k] ? UI_PROPS[k](v[k]) : v[k]; t._s[k] = n; p[k] = typeof n === "number" ? nice(n) : n; } cmd("ui", "set", t._s.id, p); return; }
    Object.assign(t, v);
  }
  function sample(tr, t, dflt) {
    if (t <= tr[0][0]) return tr[0][1];
    for (let i = 1; i < tr.length; i++) {
      if (t > tr[i][0]) continue;
      const A = tr[i - 1], B = tr[i], f = (t - A[0]) / Math.max(1e-6, B[0] - A[0]);
      return lerpVal(A[1], B[1], easeOf(B[2] || dflt)(Math.max(0, Math.min(1, f))));
    }
    return tr[tr.length - 1][1];
  }
  function animate(target, keys, opts) {
    if (!target || typeof target !== "object") throw new Error("animate needs something to move, like: animate(me, [{ time: 0, y: 0 }, { time: 1, y: 5 }])");
    if (!Array.isArray(keys) || !keys.length) throw new Error("animate needs a list of keys, like: [{ time: 0, y: 0 }, { time: 1, y: 5 }]");
    opts = opts && typeof opts === "object" ? opts : {};
    const ks = keys.filter((k) => k && typeof k === "object").map((k) => ({ t: Math.max(0, +(k.time != null ? k.time : k.t != null ? k.t : k.at) || 0), ease: k.ease, v: expand(target, k) })).sort((a, b) => a.t - b.t);
    const props = []; for (const k of ks) for (const p in k.v) if (!props.includes(p)) props.push(p);
    const loop = opts.loop === true ? Infinity : Math.max(0, Math.floor(+opts.loop || 0));
    const a = { target, ks, props, len: Math.max(1e-3, ks.length ? ks[ks.length - 1].t : 0), el: -Math.max(0, +opts.delay || 0), plays: loop || (opts.yoyo ? 2 : 1), yoyo: !!(opts.yoyo || opts.pingpong),
      speed: clampN(opts.speed, 0.01, 100, 1), ease: opts.ease, onUpdate: typeof opts.onUpdate === "function" ? opts.onUpdate : null, onComplete: typeof opts.onComplete === "function" ? opts.onComplete : null,
      sc: cur, tracks: null, done: false, paused: false, waiters: [] };
    if (anims.length >= 2000) throw new Error("Too many animations at once (2000)");
    anims.push(a);
    return handle(a);
  }
  function tween(target, props, secs, opts) {
    if (!props || typeof props !== "object") throw new Error("tween needs what to change, like: tween(me, { y: 5 }, 1)");
    if (typeof secs === "object" && secs) { opts = secs; secs = opts.time || opts.duration || 1; }
    opts = opts && typeof opts === "object" ? opts : {};
    return animate(target, [{ time: 0 }, { ...props, time: Math.max(0.001, +secs || 1), ease: opts.ease }], opts);
  }
  function handle(a) {
    return {
      stop() { finish(a, false); return this; }, pause() { a.paused = true; return this; }, resume() { a.paused = false; return this; },
      restart() { a.el = 0; a.tracks = null; a.paused = false; if (a.done) { a.done = false; anims.push(a); } return this; },
      get done() { return a.done; }, get playing() { return !a.done && !a.paused; }, get time() { return Math.max(0, a.el); },
      then(res, rej) { return new Promise((r) => (a.done ? r() : a.waiters.push(r))).then(res, rej); },
    };
  }
  function finish(a, ok) {
    if (a.done && !a.waiters.length && !ok) return;
    a.done = true;
    if (ok && a.onComplete) run(a.onComplete, a.sc);
    for (const w of a.waiters.splice(0)) w();
  }
  function stepAnims(dt) {
    for (const a of anims.slice()) {
      if (a.done || a.paused) continue;
      const t = a.target;
      if ((t instanceof Thing && !things.has(t._s.id)) || (t instanceof UIEl && !uis.has(t._s.id))) { finish(a, false); continue; }
      a.el += dt * a.speed;
      if (a.el < 0) continue;
      if (!a.tracks) { // (start: anything the first key doesn't say starts from where it is now)
        a.tracks = new Map();
        for (const p of a.props) {
          const tr = a.ks.filter((k) => p in k.v).map((k) => [k.t, k.v[p], k.ease]);
          if (!tr.length || tr[0][0] > 0) { let v0 = readProp(t, p); if (typeof tr[0][1] === "number" && typeof v0 !== "number") v0 = Number(v0) || 0; tr.unshift([0, v0, null]); }
          a.tracks.set(p, tr);
        }
      }
      let cyc = Math.floor(a.el / a.len), lt, end = false;
      if (cyc >= a.plays) { end = true; cyc = a.plays - 1; lt = a.len; } else lt = a.el - cyc * a.len;
      if (a.yoyo && cyc % 2 === 1) lt = a.len - lt;
      const v = {}; for (const [p, tr] of a.tracks) v[p] = sample(tr, lt, a.ease);
      call(writeProps, a.sc, null, [t, v]);
      if (a.onUpdate) run(a.onUpdate, a.sc, a.plays === Infinity ? (a.el % a.len) / a.len : Math.min(1, a.el / (a.len * a.plays)));
      if (end) finish(a, true);
    }
    for (let i = anims.length - 1; i >= 0; i--) if (anims[i].done) anims.splice(i, 1);
  }
  function sequence(...steps) {
    let opts = {};
    const last = steps[steps.length - 1];
    if (last && typeof last === "object" && !Array.isArray(last) && typeof last.then !== "function") opts = steps.pop();
    if (steps.length === 1 && Array.isArray(steps[0])) steps = steps[0];
    const sc = cur; let stopped = false, finished = false; const waiters = [];
    const go = async () => {
      let n = 0;
      do {
        for (const s of steps) {
          if (stopped) return;
          if (typeof s === "number") await api.wait(s);
          else if (typeof s === "function") { const r = s(); if (r && typeof r.then === "function") await r; }
          else if (s && typeof s.then === "function") await s;
        }
        n++;
      } while (!stopped && (opts.loop === true || n < (Math.floor(+opts.loop) || 1)));
    };
    go().then(null, (e) => report(e, sc)).then(() => { finished = true; for (const w of waiters.splice(0)) w(); });
    return { stop() { stopped = true; return this; }, get done() { return finished; }, then(res, rej) { return new Promise((r) => (finished ? r() : waiters.push(r))).then(res, rej); } };
  }

  // ---------------------------------------------------------------- 🖥️ GUI FROM CODE: ui.text / button / panel / image / slider / bar
  // x, y = where its middle is (% of the screen, or of its panel), w, h = size (% too), color = text color, bg = background,
  // size = letter size, value / min / max (sliders + bars), alpha (0 to 1), anchor ("topleft", "bottom"...), parent (a panel).
  const ANCHORS = ["center", "topleft", "top", "topright", "left", "right", "bottomleft", "bottom", "bottomright"];
  const UI_PROPS = {
    text: (v) => String(v == null ? "" : v).slice(0, 200), name: (v) => String(v == null ? "" : v).slice(0, 40),
    x: (v) => clampN(v, -50, 150, 50), y: (v) => clampN(v, -50, 150, 50), w: (v) => clampN(v, 0, 100, 0), h: (v) => clampN(v, 0, 100, 0),
    size: (v) => clampN(v, 6, 120, 20), value: (v) => clampN(v, -1e9, 1e9, 0), min: (v) => clampN(v, -1e9, 1e9, 0), max: (v) => clampN(v, -1e9, 1e9, 100), step: (v) => clampN(v, 0, 1e6, 1),
    alpha: (v) => clampN(v, 0, 1, 1), round: (v) => clampN(v, 0, 100, 10), rotation: (v) => clampN(v, -36000, 36000, 0), scale: (v) => clampN(v, 0, 20, 1),
    color: (v) => colorOf(v), bg: (v) => colorOf(v, true), border: (v) => colorOf(v, true),
    visible: (v) => !!v, bold: (v) => !!v, align: (v) => (["left", "center", "right"].includes(v) ? v : "center"), anchor: (v) => (ANCHORS.includes(v) ? v : "center"),
    image: (v) => String(v == null ? "" : v).slice(0, 60),
  };
  const UI_START = { x: 50, y: 50, w: 0, h: 0, size: 20, value: 0, min: 0, max: 100, alpha: 1, round: 10, rotation: 0, scale: 1, color: "#ffffff", bg: "", visible: true };
  const UI_DEF = { text: {}, button: { bg: "#1fae45", round: 10 }, panel: { bg: "#1d2a52", w: 40, h: 40, round: 14 }, image: { w: 12, h: 12 }, slider: { w: 24, value: 50 }, bar: { w: 26, h: 3.2, value: 100, color: "#1fae45", bg: "#2b2f36", round: 6 } };
  class UIEl {
    constructor(s) { Object.defineProperty(this, "_s", { value: s }); }
    get id() { return this._s.id; } get kind() { return this._s.kind; }
    get parent() { return this._s.parent ? uis.get(this._s.parent) || null : null; }
    set parent(p) { const id = p && p._s && p instanceof UIEl ? p._s.id : ""; this._s.parent = id; cmd("ui", "set", this._s.id, { parent: id }); }
    get children() { return [...uis.values()].filter((u) => u._s.parent === this._s.id); }
    add(child) { if (child instanceof UIEl) child.parent = this; return this; }
    show() { this.visible = true; return this; } hide() { this.visible = false; return this; } toggle() { this.visible = !this._s.visible; return this; }
    moveTo(x, y) { if (x && typeof x === "object") { y = x.y; x = x.x; } writeProps(this, { x: +x, y: +y }); return this; }
    onClick(fn) { on(H.uiclick, this._s.id, fn, "onClick"); return this; }
    onChange(fn) { on(H.uichange, this._s.id, fn, "onChange"); return this; }
    tween(props, secs, opts) { return tween(this, props, secs, opts); }
    animate(keys, opts) { return animate(this, keys, opts); }
    stopTweens() { for (const a of anims) if (a.target === this) a.done = true; return this; }
    destroy() { for (const c of this.children) c.destroy(); if (!uis.has(this._s.id)) return; uis.delete(this._s.id); cmd("ui", "del", this._s.id); }
    toString() { return "ui." + this._s.kind + "(" + (this._s.name || this._s.text || this._s.id) + ")"; }
  }
  for (const k of Object.keys(UI_PROPS)) Object.defineProperty(UIEl.prototype, k, { get() { return this._s[k] !== undefined ? this._s[k] : UI_START[k]; }, set(v) { writeProps(this, { [k]: v }); } });
  for (const [a, b] of [["width", "w"], ["height", "h"], ["opacity", "alpha"], ["background", "bg"]]) Object.defineProperty(UIEl.prototype, a, { get() { return this[b]; }, set(v) { this[b] = v; } });
  function makeUI(kind, o) {
    if (uis.size >= 300) throw new Error("Too many ui things (300 at most). ui.clear() takes them all away.");
    o = o && typeof o === "object" ? o : {};
    const s = { id: "u" + nui++, kind, ...UI_DEF[kind] }, p = { kind, ...UI_DEF[kind] };
    for (const k in o) if (UI_PROPS[k] && o[k] !== undefined) { s[k] = UI_PROPS[k](o[k]); p[k] = s[k]; }
    for (const [a, b] of [["width", "w"], ["height", "h"], ["opacity", "alpha"], ["background", "bg"]]) if (o[a] !== undefined && o[b] === undefined) { s[b] = UI_PROPS[b](o[a]); p[b] = s[b]; }
    if (o.parent instanceof UIEl) { s.parent = o.parent._s.id; p.parent = s.parent; }
    const el = new UIEl(s); uis.set(s.id, el);
    cmd("ui", "make", s.id, p);
    if (typeof o.onClick === "function") el.onClick(o.onClick);
    if (typeof o.onChange === "function") el.onChange(o.onChange);
    return el;
  }
  const ui = {
    text(text, o) { return makeUI("text", { ...(o || {}), text }); },
    label(text, o) { return makeUI("text", { ...(o || {}), text }); },
    button(text, o, fn) { if (typeof o === "function") { fn = o; o = {}; } const b = makeUI("button", { ...(o || {}), text }); if (typeof fn === "function") b.onClick(fn); return b; },
    panel(o) { return makeUI("panel", o); },
    image(img, o) { return makeUI("image", { ...(o || {}), image: img }); },
    slider(o, fn) { if (typeof o === "function") { fn = o; o = {}; } const s = makeUI("slider", o); if (typeof fn === "function") s.onChange(fn); return s; },
    bar(o) { return makeUI("bar", o); },
    healthBar(o) { return makeUI("bar", { color: "#e8261c", text: "", ...(o || {}) }); },
    find(name) { name = String(name); for (const u of uis.values()) if (u._s.name === name || u._s.text === name) return u; return null; },
    all() { return [...uis.values()]; },
    clear() { for (const u of [...uis.values()]) u.destroy(); },
  };

  // ---------------------------------------------------------------- ⌨️ input (keys held down, the mouse)
  const KEYN = { " ": "space", left: "arrowleft", right: "arrowright", up: "arrowup", down: "arrowdown", esc: "escape", ctrl: "control" };
  const normKey = (k) => { k = String(k).toLowerCase(); return KEYN[k] || k; };
  const wantKeys = () => { if (!wantK) { wantK = true; cmd("want", "keys", ""); } };
  const wantMouse = () => { if (!wantM) { wantM = true; cmd("want", "mouse", ""); } };
  const input = {
    key(k) { wantKeys(); return held.has(normKey(k)); },
    isDown(k) { return input.key(k); },
    get anyKey() { wantKeys(); return held.size > 0; },
    axis(name) {
      wantKeys();
      const h = (a, b) => (held.has(a) || held.has(b) ? 1 : 0);
      return /^v/i.test(String(name)) ? h("w", "arrowup") - h("s", "arrowdown") : h("d", "arrowright") - h("a", "arrowleft");
    },
    get mouse() { wantMouse(); return { x: M.x, y: M.y, down: M.down }; },
    get mouseX() { wantMouse(); return M.x; }, get mouseY() { wantMouse(); return M.y; }, get mouseDown() { wantMouse(); return M.down; },
  };
  const CAM = { p: null, t: null, dist: 14, fov: 65 };

  const player = {
    get x() { return P.x; }, get y() { return P.y; }, get z() { return P.z; }, get rotation() { return P.ry; },
    get health() { return P.health; }, set health(v) { P.health = Math.max(0, Math.min(1000, +v || 0)); cmd("phealth", P.health); },
    get coins() { return P.coins; }, set coins(v) { P.coins = Math.max(0, Math.round(+v || 0)); cmd("pcoins", P.coins); },
    get speed() { return P.speed; }, set speed(v) { P.speed = Math.max(0, Math.min(10, +v || 0)); cmd("pspeed", P.speed); },
    get jump() { return P.jump; }, set jump(v) { P.jump = Math.max(0, Math.min(10, +v || 0)); cmd("pjump", P.jump); },
    get name() { return "Player"; }, get kind() { return "player"; },
    teleport(x, y, z) { const p = spot(x, y, z); if (x && typeof x === "object" && x._s) p.y += x._s.sy + 0.2; P.x = p.x; P.y = p.y; P.z = p.z; cmd("ptp", nice(p.x), nice(p.y), nice(p.z)); },
    respawn() { cmd("prespawn"); }, damage(n) { this.health = P.health - (+n || 0); },
    freeze() { cmd("pfreeze", true); }, unfreeze() { cmd("pfreeze", false); },
    distanceTo(t) { const p = spot(t); return Math.hypot(p.x - P.x, p.y - P.y, p.z - P.z); },
    get position() { return { x: P.x, y: P.y, z: P.z }; },
    toString() { return "Player"; },
  };
  const time = { get time() { return now; }, get deltaTime() { return lastDt; }, get frameCount() { return frames; } };
  const say = (lvl) => (...a) => cmd("log", lvl, a.map((v) => (v && typeof v === "object" && !(v instanceof Thing) && !(v instanceof UIEl) ? JSON.stringify(v) : String(v))).join(" ").slice(0, 500));
  const api = {
    player, shared, ui, input, time, Ease: EASE,
    tween, animate, sequence,
    parallel(...fns) { if (fns.length === 1 && Array.isArray(fns[0])) fns = fns[0]; return Promise.all(fns.map((f) => (typeof f === "function" ? f() : f))); },
    lerp(a, b, t) { return lerpVal(a, b, Math.max(0, Math.min(1, +t || 0))); },
    clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, +v)); },
    findWithTag(tag) { tag = String(tag); for (const s of things.values()) if (s.tag === tag) return get(s.id); return null; },
    findAllWithTag(tag) { tag = String(tag); return [...things.values()].filter((s) => s.tag === tag).map((s) => get(s.id)); },
    // a copy of a thing (and everything inside it), optionally somewhere else
    instantiate(t, x, y, z) {
      if (!t || !t._s) throw new Error('instantiate needs a thing, like: instantiate(find("Coin"), 0, 5, 0)');
      const root = t.clone(), ids = new Map([[t._s.id, root._s.id]]);
      for (const k of descendants(t._s.id)) { const c = get(k.id).clone(); c._s.parent = ids.get(k.parent) || root._s.id; ids.set(k.id, c._s.id); }
      kidsDirty = true;
      if (x !== undefined) root.moveTo(x, y, z);
      return root;
    },
    destroy(t, delay) { if (t && typeof t.destroy === "function") t.destroy(delay); },
    // spawn("cube", { x, y, z, size, color, material, name, tag, gravity, velocity }): a new shape while the game runs
    spawn(shape, o) {
      o = o && typeof o === "object" ? o : {};
      const SH = { cube: "block", box: "block", block: "block", sphere: "ball", ball: "ball", cylinder: "cylinder", cone: "cone", wedge: "wedge", ramp: "wedge", plane: "plate", plate: "plate", floor: "plate" };
      const type = SH[String(shape || "cube").toLowerCase()] || String(shape || "block").toLowerCase();
      const prim = !!SH[String(shape || "cube").toLowerCase()];
      let w = o.width, h = o.height, d = o.depth; const sz = o.size;
      if (typeof sz === "number") w = h = d = sz; else if (Array.isArray(sz)) [w, h, d] = sz; else if (sz && typeof sz === "object") { w = sz.x; h = sz.y; d = sz.z; }
      if (prim) { w = w == null ? (type === "plate" ? 8 : 2) : w; h = h == null ? (type === "plate" ? 0.4 : 2) : h; d = d == null ? (type === "plate" ? 8 : 2) : d; }
      const t = api.build(type, { ...o, width: w, height: h, depth: d, material: o.material || o.mat, turn: o.turn != null ? o.turn : o.rotation });
      if (o.tag) t.tag = o.tag;
      if (o.parent) t.setParent(o.parent);
      if (o.scale != null) t.scale = o.scale;
      if (o.gravity || o.useGravity) t.useGravity = true;
      if (o.bounciness != null) t.bounciness = o.bounciness;
      if (o.velocity) t.velocity = o.velocity;
      return t;
    },
    onLateUpdate(fn) { need(fn, "onLateUpdate"); lates.push({ fn, sc: cur }); },
    onKeyUp(key, fn) { if (typeof key === "function") { fn = key; key = "*"; } need(fn, "onKeyUp"); on(H.keyup, key === "*" ? "*" : normKey(key), fn, "onKeyUp"); wantKeys(); },
    onMouseDown(fn) { need(fn, "onMouseDown"); on(H.mdown, "*", fn, "onMouseDown"); wantMouse(); },
    onMouseUp(fn) { need(fn, "onMouseUp"); on(H.mup, "*", fn, "onMouseUp"); wantMouse(); },
    restart() { cmd("restart"); },
    playTone(freq, secs, wave) { cmd("tone", clampN(freq, 30, 5000, 440), clampN(secs, 0.02, 3, 0.2), ["sine", "square", "triangle", "sawtooth"].includes(wave) ? wave : "square"); },
    debug: { log: say("log"), warn: say("warn"), error: say("error"), info: say("info") },
    // (a name that isn't there: a friendly error, and a stand-in that does nothing, so the rest of the script keeps going)
    find(name) {
      name = String(name);
      for (const s of things.values()) if (s.name === name) return get(s.id);
      if (!missing.has(name)) { missing.add(name); report(new Error("There is nothing named \"" + name + "\" in your game. Check the name in the Explorer (capital letters count!)")); }
      return new Thing({ id: "", name, kind: "part", type: "", x: 0, y: 0, z: 0, ry: 0, sx: 1, sy: 1, sz: 1, color: "#ffffff", visible: false, solid: false, text: "" });
    },
    findAll(name) { name = String(name); return [...things.values()].filter((s) => s.name === name).map((s) => get(s.id)); },
    // build("block", {x, y, z, width, height, depth, color, texture, textureSize, stretch, material, solid, name, turn}): a new part (play.js checks it)
    build(type, o) {
      o = o && typeof o === "object" ? o : {};
      const n = (v, d) => (Number.isFinite(+v) && v !== null && v !== "" ? +v : d);
      const s = { id: "b" + nbuild++, kind: "part", type: String(type || "block"), name: String(o.name || type || "Part").slice(0, 40), x: n(o.x, P.x), y: n(o.y, 0), z: n(o.z, P.z), ry: n(o.turn, 0),
        sx: n(o.width, 4), sy: n(o.height, 1), sz: n(o.depth, 4), color: COLORS[String(o.color || "").toLowerCase()] || String(o.color || ""), visible: o.visible !== false, solid: o.solid !== false, text: String(o.text || "") };
      things.set(s.id, s);
      cmd("build", s.id, { type: s.type, name: s.name, pos: [s.x, s.y, s.z], ry: s.ry, size: [s.sx, s.sy, s.sz], color: s.color, tex: String(o.texture || ""), texS: n(o.textureSize, 0),
        fit: o.stretch ? "stretch" : "", mat: String(o.material || ""), solid: s.solid, visible: s.visible, text: s.text });
      return get(s.id);
    },
    all() { return [...things.keys()].map(get); },
    say(text, secs) { cmd("msg", String(text).slice(0, 200), Math.max(0.5, Math.min(30, +secs || 2.2))); },
    print(...a) { cmd("print", a.map((v) => (v && typeof v === "object" && !(v instanceof Thing) ? JSON.stringify(v) : String(v))).join(" ").slice(0, 500)); },
    after(secs, fn) { need(fn, "after"); const t = { at: now + Math.max(0, +secs || 0), fn, sc: cur }; timers.push(t); return { stop() { t.dead = true; } }; },
    every(secs, fn) { need(fn, "every"); const e = Math.max(0.05, +secs || 1); const t = { at: now + e, every: e, fn, sc: cur }; timers.push(t); return { stop() { t.dead = true; } }; },
    wait(secs) { return new Promise((res) => timers.push({ at: now + Math.max(0, +secs || 0), fn: res, sc: cur })); },
    onUpdate(fn) { need(fn, "onUpdate"); updates.push({ fn, sc: cur }); },
    // 🎒 a home-made weapon's script (weapons.js): runs when the player uses that weapon
    onAttack(fn) { need(fn, "onAttack"); on(H.attack, cur ? cur.on || cur.id : "", fn, "onAttack"); }, // (inside a weapon: that weapon; a game script: its own weapon)
    shoot(o) {
      o = o && typeof o === "object" ? o : {};
      let c = String(o.color || "purple").toLowerCase(); c = COLORS[c] || c; if (!/^#[0-9a-f]{6}$/.test(c)) c = "#a64bf4";
      cmd("shoot", { dmg: +o.damage || 0, sp: +o.speed || 80, color: c, size: +o.size || 0.25, drop: +o.drop || 0, freeze: +o.freeze || 0, boom: +o.boom || 0, spread: +o.spread || 0, n: +o.count || 1 });
    },
    // 🧰 STUDIO TOOLS: a Game Script can add buttons to the studio's 🧰 Tools menu (editor.js runTool). Clicking one runs
    // its function while you BUILD: what it builds (build(), destroy(), moveTo...) stays in the game. In Play it does nothing.
    addTool(name, icon, fn) {
      if (typeof icon === "function") { fn = icon; icon = "🧰"; }
      need(fn, "addTool");
      if (cur && cur.on) throw new Error("addTool only works in a Game Script. Right-click this script in the Explorer and pick \"Move to Game Scripts\".");
      name = String(name || "Tool").slice(0, 40);
      if (!H.tool.has(name)) H.tool.set(name, []);
      H.tool.get(name).push({ fn, sc: cur });
    },
    onKey(key, fn) { if (typeof key === "function") { fn = key; key = "*"; } need(fn, "onKey"); on(H.key, key === "*" ? "*" : normKey(key), fn, "onKey"); wantKeys(); },
    sound(name) { cmd("sound", String(name).slice(0, 12)); },
    win(text) { if (!ended) { ended = true; cmd("win", String(text == null ? "You win!" : text).slice(0, 120)); } },
    lose(text) { if (!ended) { ended = true; cmd("lose", String(text == null ? "Game over!" : text).slice(0, 120)); } },
    random(a, b) { if (b == null) { b = a == null ? 1 : a; a = 0; } a = Math.ceil(+a || 0); b = Math.floor(+b || 0); return a + Math.floor(Math.random() * (b - a + 1)); },
    // 🎥 the camera: look through a Security Camera, follow a thing, stand still somewhere, zoom, shake
    camera: {
      view(t) { cmd("cam", t && t._s ? t._s.id : ""); },
      reset() { CAM.p = CAM.t = null; cmd("cam", ""); cmd("camreset"); },
      follow(t) { cmd("camfollow", t && t._s ? t._s.id : ""); },
      moveTo(x, y, z) { const p = spot(x, y, z); CAM.p = [nice(p.x), nice(p.y), nice(p.z)]; cmd("camfix", { p: CAM.p, t: CAM.t }); },
      lookAt(x, y, z) { const p = spot(x, y, z); CAM.t = [nice(p.x), nice(p.y), nice(p.z)]; cmd("camfix", { p: CAM.p, t: CAM.t }); },
      get distance() { return CAM.dist; }, set distance(v) { CAM.dist = clampN(v, 2, 200, 14); cmd("camdist", CAM.dist); },
      get fov() { return CAM.fov; }, set fov(v) { CAM.fov = clampN(v, 20, 120, 65); cmd("camfov", CAM.fov); },
      shake(power, secs) { cmd("camshake", clampN(power, 0, 5, 0.5), clampN(secs, 0, 5, 0.4)); },
    },
    game: { get time() { return now; }, set sky(v) { cmd("sky", String(v)); }, win(t) { api.win(t); }, lose(t) { api.lose(t); }, restart() { api.restart(); } },
  };
  for (const k of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches", "Worker", "SharedWorker"]) { try { self[k] = undefined; } catch {} }
  Object.assign(self, api);
  self.console = { log: api.print, warn: say("warn"), error: say("error"), info: say("info") };

  function fire(map, id, ...args) { for (const h of map.get(id) || []) run(h.fn, h.sc, ...args); }
  // UNITY-STYLE SCRIPTS: a script can just write functions with these names and they're called for it:
  // start() once (after every script has run), update(dt) every frame, lateUpdate(dt), onClick(), onTouch() /
  // onTriggerEnter() / onCollisionEnter(other), onTouchEnd() / onTriggerExit(), onCollide(other), onKey(key), onKeyUp(key),
  // onMouseDown(pos), onMouseUp(pos), onHit(damage), onDestroy(). Inside them `this.gameObject` / `this.transform` = me.
  // (Only when the name is written just once, where it's made: a script that calls its own start() isn't called twice.)
  const HOOKS = ["start", "update", "lateUpdate", "onClick", "onTouch", "onTouchEnd", "onTriggerEnter", "onTriggerExit", "onCollisionEnter", "onCollisionExit", "onCollide",
    "onKey", "onKeyUp", "onMouseDown", "onMouseUp", "onHit", "onDestroy", "onEquip", "onAttack"];
  const bare = (code) => code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g, " "); // (no comments, no words in quotes)
  const countName = (code, n) => (code.match(new RegExp("\\b" + n + "\\b", "g")) || []).length;
  function hookUp(c, h) {
    if (!h || typeof h !== "object") return;
    const { sc, me, ctx } = c, bind = (f) => function (...a) { return f.apply(ctx, a); };
    const prev = cur; cur = sc;
    try {
      if (h.update) updates.push({ fn: bind(h.update), sc });
      if (h.lateUpdate) lates.push({ fn: bind(h.lateUpdate), sc });
      if (me && me._s.id) {
        if (h.onClick) me.onClick(bind(h.onClick));
        for (const f of [h.onTouch, h.onTriggerEnter, h.onCollisionEnter]) if (f) me.onTouch(bind(f));
        for (const f of [h.onTouchEnd, h.onTriggerExit, h.onCollisionExit]) if (f) me.onTouchEnd(bind(f));
        for (const f of [h.onCollide, h.onCollisionEnter]) if (f) me.onCollide(bind(f));
        if (h.onHit) me.onHit(bind(h.onHit));
        if (h.onEquip) me.onEquip(bind(h.onEquip));
        if (h.onAttack) me.onAttack(bind(h.onAttack));
        if (h.onDestroy) on(H.destroy, me._s.id, bind(h.onDestroy), "onDestroy");
      }
      if (h.onKey) api.onKey(bind(h.onKey));
      if (h.onKeyUp) api.onKeyUp(bind(h.onKeyUp));
      if (h.onMouseDown) api.onMouseDown(bind(h.onMouseDown));
      if (h.onMouseUp) api.onMouseUp(bind(h.onMouseUp));
    } catch (e) { report(e, sc); }
    finally { cur = prev; }
    if (h.start) run(bind(h.start), sc);
  }
  function start(d) {
    for (const s of d.things) things.set(s.id, s);
    kidsDirty = true;
    Object.assign(P, d.p || {});
    const AsyncFunction = (async function () {}).constructor;
    for (const sc of d.scripts) {
      let fn = null;
      const plain = d.tool ? "" : bare(sc.code), hooks = d.tool ? [] : HOOKS.filter((n) => countName(plain, n) === 1);
      const tail = hooks.length ? "\n;return {" + hooks.map((n) => n + ": typeof " + n + " === \"function\" && " + n + " !== __gv." + n + " ? " + n + " : undefined").join(", ") + "};" : "";
      try { fn = new AsyncFunction("me", "__gv", sc.code + tail); }
      catch (e) {
        try { fn = new AsyncFunction("me", "__gv", sc.code); } // (the hooks at the end didn't fit: run it without them)
        catch (e2) { cmd("err", sc.name, 0, "Typo: " + e2.message, sc.id); continue; }
      }
      const me = sc.on ? get(sc.on) : null;
      const ctx = { gameObject: me, transform: me ? me.transform : null, name: me ? me.name : sc.name, script: sc.name, enabled: true };
      const c = { sc, me, ctx }, r = call(fn, sc, ctx, [me, api]);
      if (r && typeof r.then === "function") r.then((h) => hookUp(c, h), (e) => report(e, sc));
    }
  }
  function tick(d) {
    const dt = Math.min(1, Math.max(0, +d.dt || 0));
    now += dt; lastDt = dt; frames++;
    if (d.p) Object.assign(P, d.p);
    if (Array.isArray(d.ms)) { M.x = +d.ms[0] || 0; M.y = +d.ms[1] || 0; M.down = !!d.ms[2]; }
    for (const [id, x, y, z, ry, vx, vy, vz] of d.m || []) {
      const s = things.get(id); if (!s) continue;
      const dx = x - s.x, dy = y - s.y, dz = z - s.z, dr = ry - (s.ry || 0);
      s.x = x; s.y = y; s.z = z; s.ry = ry;
      if (vx !== undefined) { s.vx = vx; s.vy = vy; s.vz = vz; }
      if (hasKids(id) && (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1e-4 || Math.abs(dr) > 1e-3)) carry(s, dx, dy, dz, dr); // (the game moved a parent: its children come along)
    }
    for (const [kind, id, v] of d.ev || []) {
      if (kind === "vis") { const s = things.get(id); if (s) s.visible = !!v; }
      else if (kind === "key") { held.add(id); fire(H.key, id); fire(H.key, "*", id); }
      else if (kind === "keyup") { held.delete(id); fire(H.keyup, id); fire(H.keyup, "*", id); }
      else if (kind === "attack") { const a = v && typeof v === "object" ? v : {}; fire(H.attack, id, { x: +a.x || 0, y: +a.y || 0, z: +a.z || 0, dx: +a.dx || 0, dz: +a.dz || 0, target: a.t ? get(a.t) : null }); }
      else if (kind === "hit") fire(H.hit, id, +v || 0);
      else if (kind === "equip") fire(H.equip, id);
      else if (kind === "tool") fire(H.tool, id);
      else if (kind === "collide") fire(H.collide, id, typeof v === "string" ? get(v) : null);
      else if (kind === "uiclick") fire(H.uiclick, id);
      else if (kind === "uichange") { const u = uis.get(id); if (u) u._s.value = +v || 0; fire(H.uichange, id, +v || 0); }
      else if (kind === "mdown" || kind === "mup") { const a = Array.isArray(v) ? v : []; M.x = +a[0] || 0; M.y = +a[1] || 0; M.down = kind === "mdown"; fire(kind === "mdown" ? H.mdown : H.mup, "*", { x: M.x, y: M.y }); }
      else if (kind === "click" || kind === "touch" || kind === "untouch") fire(H[kind], id);
    }
    const due = timers.filter((t) => !t.dead && t.at <= now);
    for (const t of due) {
      if (t.every) t.at += t.every; else t.dead = true;
      run(t.fn, t.sc);
    }
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].dead) timers.splice(i, 1);
    for (const [t, f] of follows) {
      if (!things.has(t._s.id)) continue;
      const p = spot(f.t);
      if (t.distanceTo({ x: p.x, y: t.y, z: p.z }) > 0.8) { t.moveToward(p, f.speed * dt); t.lookAt(p); }
    }
    for (const [t, sp] of spins) if (things.has(t._s.id)) t.rotation = (t._s.ry + sp * dt) % 360;
    stepAnims(dt);
    for (const u of updates.slice()) run(u.fn, u.sc, dt);
    for (const u of lates.slice()) run(u.fn, u.sc, dt);
  }
  return function receive(d) {
    if (!d || typeof d !== "object") return;
    if (d.t === "init") start(d); else if (d.t === "tick") tick(d); else return;
    const c = out; out = [];
    send({ t: "out", c });
  };
}

const SANDBOX = (src) => '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' blob:; worker-src blob:">' +
  "<script>(function () {\n" +
  "  var src = " + JSON.stringify(src) + ", w = null, recv = null;\n" +
  "  try { w = new Worker(URL.createObjectURL(new Blob([src + '\\nvar recv = RUNTIME(function (m) { postMessage(m); }); onmessage = function (e) { recv(e.data); };'], { type: 'text/javascript' })));\n" +
  "    w.onmessage = function (e) { parent.postMessage(e.data, '*'); };\n" +
  "    w.onerror = function (e) { parent.postMessage({ t: 'fatal', m: String(e.message || 'error') }, '*'); };\n" +
  "  } catch (e) { w = null; recv = (new Function(src + '; return RUNTIME;'))()(function (m) { parent.postMessage(m, '*'); }); }\n" +
  "  onmessage = function (e) { if (e.source !== parent) return; if (w) w.postMessage(e.data); else recv(e.data); };\n" +
  "  parent.postMessage({ t: 'hello', worker: !!w }, '*');\n" +
  "})();<\/script>";

// Start the scripts for one Play. things = [{id, kind: part / gui, type, name, x, y, z, ry, sx, sy, sz, color, visible, solid, text}]
// cb = {apply(commands), fatal(text)}. opts = {tool: true} for a 🧰 Studio Tool (no start() / update() hooks).
// Returns {tick(dt, p, moved, extra), event(kind, id, v), stop()}; extra = {ms: [mouse x %, y %, down]}.
export function startScripts(scripts, things, p, cb, opts) {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
  frame.srcdoc = SANDBOX(RUNTIME.toString());
  let ready = false, waiting = false, sentAt = 0, dead = false, dtSum = 0, events = [];
  const onMsg = (e) => {
    if (dead || e.source !== frame.contentWindow || !e.data || typeof e.data !== "object") return;
    const d = e.data;
    if (d.t === "hello") { ready = true; frame.contentWindow.postMessage({ t: "init", things, scripts, p, tool: !!(opts && opts.tool) }, "*"); waiting = true; sentAt = performance.now(); }
    else if (d.t === "out") { waiting = false; if (Array.isArray(d.c)) cb.apply(d.c); }
    else if (d.t === "fatal") cb.fatal("A script crashed: " + String(d.m).slice(0, 200));
  };
  window.addEventListener("message", onMsg);
  document.body.appendChild(frame);
  const host = {
    tick(dt, pl, moved, extra) {
      if (dead || !ready) return;
      dtSum += dt;
      if (waiting) {
        if (performance.now() - sentAt > 5000) { host.stop(); cb.fatal("A script was stuck (maybe a loop that never ends), so the scripts were stopped."); }
        return;
      }
      frame.contentWindow.postMessage({ t: "tick", dt: dtSum, p: pl, m: moved, ev: events, ms: extra && extra.ms }, "*");
      dtSum = 0; events = []; waiting = true; sentAt = performance.now();
    },
    event(kind, id, v) { if (!dead && events.length < 200) events.push([kind, id, v]); },
    stop() { if (dead) return; dead = true; window.removeEventListener("message", onMsg); frame.remove(); },
  };
  return host;
}

// Quick typo check in the editor (compiling only: nothing runs). Returns "" or the problem.
export function checkTypos(code) {
  try { new (async function () {}).constructor("me", code); return ""; }
  catch (e) { return String(e.message || e); }
}
