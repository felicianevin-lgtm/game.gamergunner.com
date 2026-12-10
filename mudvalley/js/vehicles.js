// MUD VALLEY RP: every ride you can buy, how it drives, and the 3D model (with paint, tires, lift, engine parts and neon).
// Models face +z (forward). Wheels touch the ground at y = 0.
import * as THREE from "/create/vendor/three.module.js";
import { fixNormals } from "./gfx.js";
import { buildCockpit, animateCockpit, wantsCockpit } from "./cockpit.js";
import { makePerson, LOOKS } from "./character.js";
import { mergeGeometries, toCreasedNormals } from "/create/vendor/BufferGeometryUtils.js";
import { addMods, graphics, applyKit, modTune } from "./mods.js";

// top = top speed on the road (m/s), acc = how fast it speeds up, grip = how well it sticks, turn = how fast it turns,
// off = how well it does on dirt / grass / mud (1 = great), size = how much room it takes on a trailer, tow = what trailers it can pull,
// crawl = how well it climbs steep hills (1 = a mountain goat, 0.2 = slides right back down)
export const VEHICLES = [
  { id: "pickup", name: "Rusty Pickup", price: 0, top: 30, acc: 9, grip: 7, turn: 1.9, off: { dirt: 0.8, grass: 0.72, mud: 0.5 }, size: 2, tow: 2, color: 0xc8502a, engine: 70, crawl: 0.55, desc: "Your first truck! A bit rusty, but it can pull a trailer anywhere." },
  { id: "atv", name: "Trail Buddy ATV", price: 1200, top: 23, acc: 12, grip: 8, turn: 2.5, off: { dirt: 1, grass: 0.95, mud: 0.82 }, size: 1, tow: 1, color: 0x3aa04a, engine: 120, open: true, quad: true, crawl: 0.9, desc: "A four-wheeler that LOVES mud and trails. Fits on a small trailer." },
  { id: "bike", name: "Dirt Rocket", price: 1800, top: 27, acc: 14, grip: 7, turn: 2.6, off: { dirt: 1, grass: 0.95, mud: 0.7 }, size: 1, tow: 0, color: 0xff7a1a, engine: 160, open: true, bike: true, crawl: 0.88, desc: "A dirt bike! Super quick, great for jumps and pizza delivery." },
  { id: "sportquad", name: "Sand Viper Sport Quad", price: 3500, top: 30, acc: 15, grip: 7.5, turn: 2.6, off: { dirt: 1, grass: 0.95, mud: 0.75 }, size: 1, tow: 0, color: 0xe0203a, engine: 165, open: true, quad: true, crawl: 0.86, desc: "A light, fast sport quad. Wheelies (T) and burnouts (hold W + S)!" },
  { id: "bigquad", name: "Big Muddy Quad", price: 4800, top: 24, acc: 12, grip: 8, turn: 2.3, off: { dirt: 1, grass: 1, mud: 0.95 }, size: 1, tow: 1, color: 0x4a6a2a, engine: 110, open: true, quad: true, crawl: 0.97, desc: "A big 4x4 quad with racks and huge mud tires. Nothing stops it." },
  { id: "bike450", name: "Thumper 450", price: 4200, top: 33, acc: 17, grip: 7.2, turn: 2.6, off: { dirt: 1, grass: 0.95, mud: 0.72 }, size: 1, tow: 0, color: 0x2a7ad0, engine: 175, open: true, bike: true, crawl: 0.9, desc: "A race dirt bike. Faster than the Dirt Rocket and SUPER good at wheelies." },
  { id: "pitbike", name: "Pit Rat 110 Pit Bike", price: 900, top: 19, acc: 11, grip: 7, turn: 2.9, off: { dirt: 1, grass: 0.95, mud: 0.7 }, size: 1, tow: 0, color: 0xffd23a, engine: 230, open: true, bike: true, crawl: 0.85, desc: "A little 110cc pit bike. Small, light and SO much fun in the dirt." },
  { id: "bike125f", name: "Trail Thumper 125F (4-stroke)", price: 1700, top: 23, acc: 12, grip: 7.2, turn: 2.7, off: { dirt: 1, grass: 0.95, mud: 0.72 }, size: 1, tow: 0, color: 0xe0203a, engine: 150, open: true, bike: true, crawl: 0.88, desc: "A 4-stroke 125 dirt bike. Smooth and torquey (it goes brap instead of ring-ding-ding), easy to ride, great for trails." },
  { id: "dual250", name: "Ranger 250 Dual-Sport (street legal)", price: 5200, top: 34, acc: 14, grip: 7.8, turn: 2.6, off: { dirt: 0.95, grass: 0.9, mud: 0.66 }, size: 1, tow: 0, color: 0xe0203a, engine: 165, open: true, bike: true, street: true, crawl: 0.86, desc: "A street-legal 4-stroke 250 dirt bike: headlight, mirrors, turn signals and a license plate. Ride the trails AND the highway!" },
  { id: "ebike", name: "Volt Trail E-Bike", price: 1100, top: 14, acc: 11, grip: 7, turn: 2.9, off: { dirt: 0.95, grass: 0.9, mud: 0.55 }, size: 1, tow: 0, color: 0x2ac0a0, engine: 420, open: true, bike: true, electric: true, crawl: 0.8, desc: "An electric mountain bike with a battery and a motor. Super quiet, zippy on trails, and it never needs gas!" },
  { id: "efat", name: "Fat Tire E-Bike", price: 1600, top: 13, acc: 10, grip: 7.5, turn: 2.7, off: { dirt: 1, grass: 0.95, mud: 0.75 }, size: 1, tow: 0, color: 0xff7a1a, engine: 380, open: true, bike: true, electric: true, crawl: 0.88, desc: "An electric bike with HUGE fat tires. Rolls right over sand, snow and even some mud." },
  { id: "mudmower", name: "Mud Mower", price: 2200, top: 16, acc: 10, grip: 7.5, turn: 2.6, off: { dirt: 1, grass: 1, mud: 0.95 }, size: 1, tow: 1, color: 0x3aa04a, engine: 140, open: true, mower: true, crawl: 0.92, desc: "A riding lawn mower, lifted, with giant mud tires. Mow the lawn? Nah. Go MUDDING! Pulls the small trailer too." },
  { id: "racemower", name: "Turbo Mud Mower", price: 4500, top: 24, acc: 13, grip: 7.5, turn: 2.6, off: { dirt: 1, grass: 1, mud: 0.97 }, size: 1, tow: 1, color: 0xffd23a, engine: 175, open: true, mower: true, crawl: 0.95, desc: "A race-built mud mower: way more lift, a snorkel, a light bar and a roll bar. The fastest lawn mower in the world!" },
  { id: "bike125", name: "Scrambler 125 Dirt Bike", price: 1400, top: 24, acc: 13, grip: 7, turn: 2.7, off: { dirt: 1, grass: 0.95, mud: 0.7 }, size: 1, tow: 0, color: 0xe0203a, engine: 200, open: true, bike: true, crawl: 0.87, desc: "A 125cc two-stroke dirt bike. Between a pit bike and a full-size bike: light, snappy, great on trails." },
  { id: "sport300", name: "Viper 300 Sport Bike", price: 6500, top: 42, acc: 16, grip: 8.5, turn: 2.5, off: { dirt: 0.45, grass: 0.4, mud: 0.2 }, size: 1, tow: 0, color: 0x3ac04a, engine: 215, open: true, bike: true, crawl: 0.3, desc: "A real street sport bike with a full fairing. Quick and nimble on roads... NOT for mud!" },
  { id: "super1000", name: "Thunder 1000 Superbike", price: 19000, top: 60, acc: 22, grip: 9.2, turn: 2.4, off: { dirt: 0.35, grass: 0.3, mud: 0.15 }, size: 1, tow: 0, color: 0x1a4ad0, engine: 240, open: true, bike: true, crawl: 0.25, desc: "A 1000cc superbike. The fastest thing on two wheels. Hold on tight!" },
  { id: "sxs", name: "Rattler 1000 Side-by-Side", price: 17000, top: 39, acc: 15, grip: 8, turn: 2.4, off: { dirt: 1, grass: 1, mud: 0.9 }, size: 2, tow: 1, color: 0xc81e2a, engine: 150, open: true, air: 0.85, crawl: 0.93, desc: "A long-travel sport side-by-side: two bucket seats, a roll cage, huge suspension and 30-inch tires. Built to fly through the desert!" },
  { id: "sxs4", name: "Rattler 1000 Crew 4-Door Side-by-Side", price: 21000, top: 37, acc: 13.5, grip: 8, turn: 2.1, off: { dirt: 1, grass: 1, mud: 0.88 }, size: 3, tow: 1, color: 0x2a6ad0, engine: 150, open: true, air: 0.8, crawl: 0.92, desc: "The 4-door, 4-seat side-by-side! A longer roll cage, 4 bucket seats and 4 half doors. Bring the whole crew to the desert!" },
  { id: "minitruck", name: "Mini Hauler", price: 2500, top: 24, acc: 8, grip: 7, turn: 2.3, off: { dirt: 0.85, grass: 0.8, mud: 0.6 }, size: 1, tow: 1, color: 0xf4f4f4, engine: 150, crawl: 0.6, desc: "A tiny work truck. Cheap, cute, and it even fits on a small trailer." },
  { id: "jeep", name: "Mud Hog 4x4", price: 5500, top: 31, acc: 10, grip: 7.5, turn: 2.0, off: { dirt: 0.97, grass: 0.93, mud: 0.86 }, size: 2, tow: 2, color: 0x2a7ad0, engine: 85, open: true, crawl: 0.95, desc: "Big tires, a snorkel and a light bar. Goes anywhere, pulls anything." },
  { id: "buggy", name: "Dune Hopper", price: 8000, top: 37, acc: 13.5, grip: 6.5, turn: 2.3, off: { dirt: 1, grass: 0.9, mud: 0.66 }, size: 2, tow: 1, color: 0xffd23a, engine: 140, open: true, air: 0.85, crawl: 0.75, desc: "A light dune buggy that flies off jumps. Fast on dirt!" },
  { id: "sports", name: "Street Comet", price: 12000, top: 50, acc: 16, grip: 9, turn: 2.1, off: { dirt: 0.42, grass: 0.35, mud: 0.2 }, size: 2, tow: 0, color: 0xe0203a, engine: 110, crawl: 0.25, desc: "A super fast sports car. Zooms on roads... but hates dirt and mud!" },
  { id: "ranch", name: "Ranch Hand Dually", price: 9500, top: 32, acc: 9.5, grip: 7.5, turn: 1.8, off: { dirt: 0.82, grass: 0.75, mud: 0.55 }, size: 2, tow: 2, color: 0x7a1a1a, engine: 72, crawl: 0.6, desc: "A big crew-cab pickup with double back wheels. Built for towing heavy trailers." },
  { id: "trailboss", name: "Trail Boss Lifted 4x4", price: 16000, top: 32, acc: 10.5, grip: 7.5, turn: 1.9, off: { dirt: 0.98, grass: 0.95, mud: 0.88 }, size: 2, tow: 2, color: 0x1a1a22, engine: 80, crawl: 0.95, desc: "A lifted pickup with giant tires, a light bar and a bull bar. Climbs like a goat." },
  { id: "dumper", name: "Gravel Dumper", price: 18000, top: 26, acc: 6, grip: 7, turn: 1.5, off: { dirt: 0.78, grass: 0.66, mud: 0.5 }, size: 9, tow: 2, color: 0xffb020, engine: 48, crawl: 0.45, desc: "A big 6-wheel dump truck from the construction site. Loud, slow and HUGE." },
  { id: "prerunner", name: "Desert Runner Trophy Truck", price: 28000, top: 42, acc: 14, grip: 7, turn: 2.1, off: { dirt: 1, grass: 0.95, mud: 0.72 }, size: 2, tow: 0, color: 0xff7a1a, engine: 105, air: 0.85, crawl: 0.82, desc: "A race truck with long springs. Flies over bumps and jumps at full speed." },
  { id: "swamp", name: "Swamp Crawler 6x6", price: 32000, top: 28, acc: 9, grip: 8, turn: 1.6, off: { dirt: 1, grass: 1, mud: 1 }, size: 9, tow: 2, color: 0x4a5a3a, engine: 55, crawl: 1, desc: "A giant 6-wheel-drive army-style truck. Mud, rivers, mountains... nothing stops it." },
  { id: "hauler", name: "Big Bertha Hauler", price: 15000, top: 30, acc: 6.5, grip: 7, turn: 1.5, off: { dirt: 0.72, grass: 0.62, mud: 0.42 }, size: 9, tow: 2, color: 0x6a3ad0, engine: 50, crawl: 0.35, desc: "A giant semi truck. Slow to start, but pulls the big flatbed full of cars." },
  { id: "crew", name: "Ridgeback 1500 Crew Cab (7 ft bed)", price: 14000, top: 38, acc: 11, grip: 8, turn: 1.9, off: { dirt: 0.85, grass: 0.78, mud: 0.58 }, size: 2, tow: 2, color: 0x9aa0aa, engine: 78, crawl: 0.62, desc: "A big, modern full-size crew cab pickup. Chrome grille, four doors, tows anything." },
  { id: "drift", name: "Sideways S200 Drift Coupe", price: 9500, top: 41, acc: 14, grip: 3.2, turn: 2.7, off: { dirt: 0.4, grass: 0.32, mud: 0.18 }, size: 2, tow: 0, color: 0xf2f2f2, engine: 120, crawl: 0.25, desc: "A light rear-wheel-drive coupe built to go SIDEWAYS. Low grip, big steering angle, camber from the factory. Made for the Drift Park!" },
  { id: "foxhatch", name: "Street Fox 5.0 Hatch", price: 11000, top: 46, acc: 15, grip: 8.5, turn: 2.2, off: { dirt: 0.45, grass: 0.38, mud: 0.22 }, size: 2, tow: 0, color: 0xe0203a, engine: 105, crawl: 0.3, desc: "A boxy 80s V8 hatchback. Light, loud and fast. Burnouts all day!" },
  { id: "monster", name: "Stomper Monster Truck", price: 22000, top: 33, acc: 11, grip: 7.5, turn: 1.8, off: { dirt: 1, grass: 1, mud: 0.93 }, size: 9, tow: 2, color: 0x2ac0a0, engine: 60, crawl: 1, desc: "HUGE wheels. Climbs anything, crushes mud, does big jumps." },
  { id: "squarebody", name: "Old School '79 Squarebody", price: 7500, top: 34, acc: 9.5, grip: 7.2, turn: 1.9, off: { dirt: 0.82, grass: 0.75, mud: 0.55 }, size: 2, tow: 2, color: 0x2a6a4a, engine: 68, crawl: 0.6, desc: "A boxy old-school pickup with square headlights and big chrome bumpers. Lift it, mud it, love it." },
  { id: "muscle", name: "Midnight Bandit V8 Coupe", price: 14500, top: 51, acc: 17, grip: 7.6, turn: 2.1, off: { dirt: 0.42, grass: 0.35, mud: 0.18 }, size: 2, tow: 0, color: 0x1a1a22, engine: 92, crawl: 0.25, desc: "A long, low 70s muscle car with gold stripes and a big V8. Smoky burnouts guaranteed." },
  { id: "suv", name: "Trekker 4x4 SUV", price: 12500, top: 38, acc: 11, grip: 7.8, turn: 2.0, off: { dirt: 0.92, grass: 0.88, mud: 0.72 }, size: 2, tow: 2, color: 0x9a3a2a, engine: 80, crawl: 0.85, desc: "A tall 4-door 4x4 with a roof rack and a spare tire on the back. Family trips AND mud trips." },
  { id: "rally", name: "Gravel Rally Hatch", price: 13500, top: 45, acc: 16, grip: 7.4, turn: 2.5, off: { dirt: 0.95, grass: 0.85, mud: 0.6 }, size: 2, tow: 0, color: 0x2a5ad0, engine: 135, crawl: 0.7, air: 0.9, desc: "An all-wheel-drive rally car. Flat out on dirt roads, sideways through every corner." },
  { id: "skidsteer", name: "Dig Dog Skid Steer", price: 11000, top: 9, acc: 8, grip: 9, turn: 3.2, off: { dirt: 1, grass: 1, mud: 0.92 }, size: 1, tow: 1, color: 0xffb020, engine: 58, open: true, heavy: true, pivot: true, crawl: 0.97, desc: "Heavy equipment! A little loader that spins in place. T raises and lowers the bucket." },
  { id: "excavator", name: "Mini Digger Excavator", price: 24000, top: 5.5, acc: 5, grip: 9, turn: 1.4, off: { dirt: 1, grass: 1, mud: 1 }, size: 2, tow: 0, color: 0xffc21a, engine: 52, open: true, heavy: true, pivot: true, crawl: 1, desc: "A mini excavator on rubber tracks. Hold T to dig, and the cab swings around on top!" },
  { id: "ztmower", name: "Zero-Turn Pro Mower", price: 3800, top: 11, acc: 9, grip: 8.5, turn: 3.4, off: { dirt: 0.9, grass: 1, mud: 0.6 }, size: 1, tow: 1, color: 0xe0203a, engine: 120, open: true, mower: true, pivot: true, crawl: 0.75, desc: "A real lawn mower that actually CUTS THE GRASS. Spins in place. B = blades on/off. Get paid to mow!" },
  // electric dirt bikes (motos): light, crazy torque, silent. Battery + brake upgrades at Mud & Chrome (⚡ E-Moto tab)
  { id: "vargmx", name: "Volt EX-1 Electric MX", price: 12500, top: 36, acc: 21, grip: 7.6, turn: 2.65, off: { dirt: 1, grass: 0.96, mud: 0.8 }, size: 1, tow: 0, color: 0xc81e24, engine: 440, open: true, bike: true, electric: true, emoto: true, crawl: 0.94, desc: "A full-size electric motocross race bike: real MX plastics, no headlight, a race number plate, and a silent motor that pulls like a 450. The fastest dirt bike in Mud Valley." },
  { id: "blackout", name: "Blackout E-Moto", price: 4200, top: 26, acc: 17, grip: 7.3, turn: 2.8, off: { dirt: 1, grass: 0.95, mud: 0.74 }, size: 1, tow: 0, color: 0x1a1a22, engine: 520, open: true, bike: true, electric: true, emoto: true, crawl: 0.9, desc: "A light, all-black electric dirt bike. Silent, sneaky and SO quick off the line. Great wheelies!" },
  { id: "ultrab", name: "Hornet Ultra-B E-Moto", price: 6800, top: 31, acc: 19, grip: 7.5, turn: 2.7, off: { dirt: 1, grass: 0.96, mud: 0.78 }, size: 1, tow: 0, color: 0xffd23a, engine: 480, open: true, bike: true, electric: true, emoto: true, crawl: 0.93, desc: "The big electric moto: a full-size frame, a huge battery, long suspension and a torque punch that pulls wheelies all day." },
  { id: "move10", name: "Movement 10 Pro E-Moto", price: 8900, top: 34, acc: 20, grip: 7.6, turn: 2.7, off: { dirt: 1, grass: 0.96, mud: 0.8 }, size: 1, tow: 0, color: 0x2ac0a0, engine: 460, open: true, bike: true, electric: true, emoto: true, crawl: 0.94, desc: "A pro race electric moto. Fastest e-moto in the valley. Bolt on the Ceron 72V battery and Ultra-B brakes to make it a monster." },
  // a little off-road go-kart with a roll cage
  { id: "dirtkart", name: "Mud Rat Dirt Kart", price: 2600, top: 23, acc: 13.5, grip: 7.8, turn: 2.9, off: { dirt: 1, grass: 0.96, mud: 0.82 }, size: 1, tow: 0, color: 0xff7a1a, engine: 215, open: true, crawl: 0.84, air: 0.9, desc: "A tube-frame dirt kart with a roll cage, knobby tires and a loud little engine. Low, slidey, and SO much fun." },
  // a boat! (lives at the Big Bass Lake Marina)
  { id: "bassboat", name: "Metal-Flake Bass Boat", price: 14000, top: 27, acc: 8.5, grip: 7, turn: 1.5, off: { dirt: 0.1, grass: 0.1, mud: 0.1 }, size: 2, tow: 0, color: 0x2a5ad0, engine: 90, open: true, boat: true, crawl: 0.1, desc: "A sparkly 20-foot bass boat with a big outboard, casting decks and a trolling motor. It waits for you at the Big Bass Lake Marina. Stop on the lake, press F to stand up on the deck and fish for MUSKIE!" },
  // a tall retro hatchback wagon: round fenders, an upright grille, a big roof
  // real 3D models (models/hellcat.bin + ram1500.bin): the body is the model, the wheels are the game's own (so every tire mod works)
  { id: "hellcat", name: "Inferno Cat 717 Super Sedan", price: 42000, top: 58, acc: 19.5, grip: 8.6, turn: 2.1, off: { dirt: 0.42, grass: 0.35, mud: 0.2 }, size: 2, tow: 0, color: 0x1a1a22, engine: 92, crawl: 0.25, desc: "A 4-door American muscle sedan with a supercharged V8 that whines like a jet. Huge burnouts, insane speed, and room for the whole family." },
  { id: "ram1500", name: "Thunderhorn 1500 Pickup", price: 24000, top: 40, acc: 11.5, grip: 8, turn: 1.9, off: { dirt: 0.88, grass: 0.8, mud: 0.62 }, size: 2, tow: 2, color: 0x9a1a1a, engine: 76, crawl: 0.66, desc: "A modern full-size crew cab pickup with a big chrome grille. Tows anything, hauls bikes in the bed, and rolls coal if you tune it." },
  { id: "hatch89", name: "'89 Citizen DX Hatchback", price: 3800, top: 42, acc: 10.5, grip: 8.2, turn: 2.4, off: { dirt: 0.5, grass: 0.45, mud: 0.26 }, size: 2, tow: 0, color: 0xb25349, engine: 130, crawl: 0.3, desc: "A tiny, light 1989 Japanese hatchback. 4 cylinders, a 5-speed, flip-up rear hatch and pure 80s style. Cheap, quick and easy to tune." },
  { id: "ptcruise", name: "Retro Cruiser Wagon", price: 6500, top: 40, acc: 11, grip: 8, turn: 2.2, off: { dirt: 0.5, grass: 0.45, mud: 0.28 }, size: 2, tow: 1, color: 0x5a2a6a, engine: 100, crawl: 0.35, desc: "A tall retro hatchback with big round fenders, an upright chrome grille and a TON of room inside. Cruising in style!" },
  { id: "lawntractor", name: "Lawn Tractor 42 inch", price: 1500, top: 8, acc: 7, grip: 8, turn: 2.5, off: { dirt: 0.85, grass: 1, mud: 0.5 }, size: 1, tow: 1, color: 0x3a9a3a, engine: 110, open: true, mower: true, crawl: 0.65, desc: "A classic riding mower that cuts real grass (B = blades on/off). Pulls the small trailer too." },
  // four new trucks + an SUV (original designs, built from simple shapes like the rest of the fleet)
  { id: "midrunner", name: "Dune Fox Double Cab Prerunner", price: 18500, top: 40, acc: 12.5, grip: 7.8, turn: 2.1, off: { dirt: 0.96, grass: 0.9, mud: 0.7 }, size: 2, tow: 1, color: 0xf2f2f2, engine: 90, air: 0.9, crawl: 0.8, desc: "A midsize 4-door desert pickup: wide fender flares, a skid plate, an LED bar in the bumper and a sport bar in the bed. Built to fly down dirt roads." },
  { id: "trail4", name: "Canyon Tracker 4x4 SUV", price: 13500, top: 39, acc: 11.5, grip: 7.8, turn: 2.1, off: { dirt: 0.92, grass: 0.88, mud: 0.74 }, size: 2, tow: 2, color: 0x3a4a5a, engine: 84, crawl: 0.86, desc: "A tough 2000s midsize 4x4 SUV with gray cladding, a hood scoop and a roof rack. Great on trails, great for camping trips." },
  { id: "fullsize", name: "Highline 1500 Double Cab", price: 19500, top: 39, acc: 11.5, grip: 8, turn: 1.95, off: { dirt: 0.86, grass: 0.8, mud: 0.6 }, size: 2, tow: 2, color: 0x1a3a7a, engine: 78, crawl: 0.64, desc: "A modern full-size pickup: a double cab, a tall power-dome hood, split LED headlights and a 6.5 ft bed." },
  { id: "hd2500", name: "Heavy Hauler 2500 HD Diesel", price: 31000, top: 37, acc: 10, grip: 8, turn: 1.75, off: { dirt: 0.86, grass: 0.8, mud: 0.6 }, size: 2, tow: 2, color: 0xe8e8ea, engine: 58, crawl: 0.7, desc: "A giant heavy-duty diesel crew cab: an 8 ft bed, a huge grille, tow mirrors, cab lights on the roof and a gooseneck ball. Pulls the heaviest trailers in the valley." },
  // police cars (you get these when you join the police; they never show up at the dealership)
  { id: "cruiser", name: "Police Cruiser", price: 0, police: true, top: 40, acc: 13, grip: 8.5, turn: 2.1, off: { dirt: 0.7, grass: 0.62, mud: 0.45 }, size: 2, tow: 0, color: 0xf4f4f4, engine: 95, crawl: 0.45, desc: "A sturdy police car with a light bar and a siren (G)." },
  { id: "interceptor", name: "Police Interceptor", price: 15000, police: true, top: 52, acc: 17, grip: 9, turn: 2.2, off: { dirt: 0.6, grass: 0.5, mud: 0.35 }, size: 2, tow: 0, color: 0x1a2a5a, engine: 115, crawl: 0.35, desc: "The super fast police car. Unlocks at Sergeant rank (or buy it at the station)." },
  { id: "hyper", name: "Thunder GT", price: 45000, top: 62, acc: 21, grip: 10, turn: 2.1, off: { dirt: 0.33, grass: 0.28, mud: 0.15 }, size: 2, tow: 0, color: 0x1a1a22, engine: 125, crawl: 0.2, desc: "The fastest car in Mud Valley. Glowing lights, giant wing. Road only!" },
  // ✈️ airplanes: they sit at the Mud Valley Airfield (flight.js) and you can steal them. Never at the dealership.
  // top/acc: air speed (m/s). takeoff = how fast you need to go to lift off, stall = too slow and the nose drops
  { id: "jumbo", name: "Sky Whale Jumbo Jet", price: 0, plane: true, jet: true, top: 82, acc: 8, grip: 8, turn: 0.6, takeoff: 40, stall: 30, off: { dirt: 0.4, grass: 0.45, mud: 0.1 }, size: 9, tow: 0, color: 0xd0302a, engine: 55, crawl: 0.1, desc: "A GIANT four-engine jumbo jet. Needs the whole runway to take off, and makes the biggest boom in the valley." },
  { id: "fighter", name: "Thunderhawk X-9 Fighter Jet", price: 0, plane: true, jet: true, fighter: true, top: 125, acc: 24, grip: 8, turn: 1.6, takeoff: 34, stall: 24, off: { dirt: 0.4, grass: 0.45, mud: 0.1 }, size: 9, tow: 0, color: 0x8a96a4, engine: 70, crawl: 0.1, desc: "A super fast fighter jet with homing missiles (Q or click to fire). Lock on to jets, helicopters, cop cars and buildings!" },
  { id: "bushplane", name: "Puddle Jumper Bush Plane", price: 0, plane: true, top: 44, acc: 9, grip: 8, turn: 0.95, takeoff: 16, stall: 11, off: { dirt: 0.8, grass: 0.85, mud: 0.4 }, size: 9, tow: 0, color: 0xffc21a, engine: 85, crawl: 0.2, desc: "A slow, friendly high-wing plane with big fat tires. Takes off in no time, lands almost anywhere." },
];
export const vehicleById = (id) => VEHICLES.find((v) => v.id === id) || VEHICLES[0];

// what the customize shop sells
export const PAINTS = [0xc8502a, 0xe0203a, 0xff7a1a, 0xffd23a, 0x8adf3a, 0x3aa04a, 0x2ac0a0, 0x3ad0ff, 0x2a7ad0, 0x6a3ad0, 0xff5ad8, 0xffffff, 0x9aa0aa, 0x1a1a22, 0x7a4a2a, 0xd4af37];
export const RIMS = [{ id: "chrome", name: "Chrome", c: 0xd8dde3 }, { id: "black", name: "Black", c: 0x222226 }, { id: "gold", name: "Gold", c: 0xffc42a }, { id: "neon", name: "Neon Green", c: 0x6aff3a }, { id: "red", name: "Red", c: 0xe0203a }];
export const TIRES = [
  { id: "street", name: "Street Tires", price: 0, desc: "Best on roads." },
  { id: "allterrain", name: "All-Terrain Tires", price: 400, desc: "Better on dirt and grass." },
  { id: "mud", name: "Mud Tires", price: 700, desc: "Huge knobby tires. Mud? No problem! A bit slower on roads." },
];
export const ENGINE_COST = [0, 600, 1500, 3500, 7000];
export const LIFT_COST = [0, 400, 800, 1200];
// lowering kits (every ride but dirt bikes + quads): sits closer to the road, grips better on pavement, worse off-road
export const LOWER_COST = [0, 300, 550, 800];
export const LOWER_NAMES = ["Stock height", "Lowered 1 (-6 cm)", "Lowered 2 (-12 cm)", "SLAMMED (-20 cm)"];
const LOWER_M = [0, 0.06, 0.12, 0.2];
export const canLower = (v) => !(v.bike || v.quad);
export const NEONS = [null, 0x3ad0ff, 0xff3ad8, 0x6aff3a, 0xffd23a, 0xff3a3a, 0xffffff];
// trucks with a bed a dirt bike or quad can ride in (bed floor height + the middle of the bed, in the truck's own space)
// (front/back = where the bed starts + ends: the flatbed mod swaps everything in there for a steel deck)
export const BEDS = { crew: { y: 0.74, z: -2.55, front: -1.48, back: -3.62 }, pickup: { y: 0.72, z: -1.45, front: -0.42, back: -2.56 }, minitruck: { y: 0.56, z: -0.65, front: 0.44, back: -1.75 },
  ranch: { y: 0.8, z: -1.95, front: -0.8, back: -3.14 }, trailboss: { y: 1.2, z: -1.7, front: -0.66, back: -2.8 } };
export const FLATBED_PRICE = 800;
// truck bed lengths (Mud & Chrome → 🛻 Bed): the bed (and the wheelbase) gets shorter or longer
export const BED_LENS = [{ name: "Short bed (5.5 ft)", d: -0.36, price: 400 }, { name: "Standard bed", d: 0, price: 0 }, { name: "Long bed (8 ft)", d: 0.5, price: 600 }];
// wheel offset (Mud & Chrome → 🛞 Wheels): tucked in, stock, or poking out past the fenders
// camber (Mud & Chrome → 🛞 Wheels): the tops of the wheels tilt in
export const CAMBERS = [{ name: "Stock", a: 0, price: 0 }, { name: "Mild (-3°)", a: 0.05, price: 200 }, { name: "Stanced (-8°)", a: 0.14, price: 350 }, { name: "Extreme (-15°)", a: 0.26, price: 500 }];
export const OFFSETS = [{ name: "Tucked", d: -0.05, price: 150 }, { name: "Stock", d: 0, price: 0 }, { name: "Poke (+2 in)", d: 0.06, price: 250 }, { name: "Wide poke (+4 in)", d: 0.12, price: 400 }, { name: "Super poke (+6 in)", d: 0.2, price: 600 }];
const bedD = (car) => (BED_LENS[car.bedLen ?? 1] || BED_LENS[1]).d;
// the truck's bed after its length change (in the truck's own space)
export function bedOf(car) { const B = BEDS[car.id], d = bedD(car); if (!B || !d) return B; return { y: B.y, front: B.front, back: B.back - d, z: B.z - d / 2 }; }
// make the bed longer / shorter: the parts in front of the back wheel wells + behind them stretch, the wells + back wheels slide back
function stretchBed(C, B, d) {
  const rw = C.wheels.filter((w) => !w.front), wz = Math.min(...rw.map((w) => w.z)), r = Math.max(...rw.map((w) => w.r0));
  const zA = B.front, zB = wz + r + 0.12, zC = wz - r - 0.12, zD = B.back + 0.15, s1 = Math.max(0.01, zA - zB), s2 = Math.max(0.01, zC - zD);
  const d1 = (d * s1) / (s1 + s2), d2 = d - d1;
  const f = (z) => (z >= zA ? z : z >= zB ? z - (d1 * (zA - z)) / s1 : z >= zC ? z - d1 : z >= zD ? z - d1 - (d2 * (zC - z)) / s2 : z - d);
  const b = C.body; b.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(b.matrixWorld).invert(), rel = new THREE.Matrix4();
  for (const o of [...b.children]) {
    if (!o.isMesh) { o.position.z = f(o.position.z); continue; } // (little groups move as one piece)
    const g = o.geometry.clone(); g.applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld));
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, f(p.getZ(i)));
    p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    o.geometry = g; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
  }
  for (const w of rw) { w.z = f(w.z); w.pivot.position.z = w.z; }
  if (C.hitch) C.hitch.z = f(C.hitch.z);
  for (const p of C.pipes) p.z = f(p.z);
  C.len += d;
}
// the flatbed mod: take the bed off, bolt on a flat steel deck with a headache rack, stake pockets and toolboxes
function flatbed(C, B) {
  const b = C.body, keep = [], box = new THREE.Box3();
  b.updateMatrixWorld(true);
  for (const o of b.children) {
    if (!o.isMesh) { keep.push(o); continue; }
    box.setFromObject(o);
    const inBed = box.min.z >= B.back - 0.1 && box.max.z <= B.front + 0.2 && box.min.y > 0.3; // (everything that lives in the bed area, above the frame)
    if (!inBed) keep.push(o);
  }
  b.children.length = 0; for (const o of keep) { b.add(o); }
  const rear = C.wheels.filter((w) => !w.front), wTop = Math.max(...rear.map((w) => w.r0 * 2 * 1.12)) + 0.04;
  const y = Math.max(B.y, wTop), L = B.front - B.back, z = (B.front + B.back) / 2, W = Math.min(2.5, C.wid + 0.05);
  bx(b, W, 0.12, L, 0, y, z, M.deck); bx(b, W + 0.04, 0.1, 0.06, 0, y - 0.01, B.back + 0.03, M.dark); // the deck + its back edge
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) bx(b, 0.08, 0.1, 0.08, s * (W / 2 + 0.02), y, B.front - 0.25 - k * (L - 0.5) / 3, M.dark); // stake pockets
    bx(b, 0.06, 0.12, L, s * (W / 2 + 0.01), y, z, M.dark); // side rails
    bx(b, 0.4, 0.38, Math.min(0.9, L * 0.35), s * (W / 2 - 0.22), y - 0.32, B.front - 0.55, M.dark); // toolboxes under the deck
    bx(b, 0.07, 0.8, 0.07, s * (W / 2 - 0.1), y + 0.46, B.front - 0.06, M.dark); // headache rack posts
    bx(b, 0.12, 0.08, 0.04, s * (W / 2 - 0.2), y - 0.02, B.back - 0.01, M.tail); // taillights
  }
  for (const h of [0.86, 0.6, 0.34]) bx(b, W - 0.2, 0.06, 0.05, 0, y + h, B.front - 0.06, M.dark); // rack bars
  bx(b, W - 0.2, 0.6, 0.02, 0, y + 0.42, B.front - 0.07, M.grate); // the mesh
  C.flatY = y + 0.06;
}
export const PRICES = { paint: 150, rims: 200, neon: 500 };
// tire size (Mud & Chrome → 🛞 Wheels): dirt bikes, quads, side-by-sides, buggies + the dirt kart
export const TIRE_DIA = [{ name: "Small (-2 in)", k: 0.88, price: 250 }, { name: "Stock size", k: 1, price: 0 }, { name: "Tall (+2 in)", k: 1.08, price: 300 }, { name: "Taller (+4 in)", k: 1.16, price: 450 }, { name: "GIANT (+6 in)", k: 1.26, price: 650 }];
export const TIRE_WID = [{ name: "Skinny", k: 0.8, price: 200 }, { name: "Stock width", k: 1, price: 0 }, { name: "Wide", k: 1.2, price: 300 }, { name: "Extra wide", k: 1.4, price: 450 }, { name: "FAT", k: 1.65, price: 650 }];
export const canTireSize = (v) => !v.boat && v.id !== "excavator"; // (every ride with wheels you can see)
// a snorkel kit: the air intake goes way up high, so you can go through deep water + mud without flooding the engine
export const SNORKEL_PRICE = 450;
// a radiator relocation kit (4-wheelers): the radiator moves up onto the front rack, out of the mud, so the engine doesn't overheat
export const RAD_PRICE = 380;
export const canRadiator = (v) => !!v.quad;
// roll coal (diesel trucks): black smoke when you hit the gas. 3 levels
export const COAL = [{ name: "No coal", price: 0, desc: "Clean exhaust" }, { name: "Coal Tune 1: Puffer", price: 600, desc: "A black puff when you stomp the gas" }, { name: "Coal Tune 2: Smoke Stacks", price: 1200, desc: "Twin chrome stacks in the bed + big black clouds" }, { name: "Coal Tune 3: ROLLING THUNDER", price: 2200, desc: "Giant stacks + a huge wall of black smoke. Not for the faint of heart!" }];
export const canCoal = (v) => !!(BEDS[v.id] || ["dumper", "hauler", "swamp", "monster", "prerunner", "trailboss"].includes(v.id));
export const canSnorkel = (v) => !v.bike && !v.boat && !v.mower && !v.police && !["sports", "drift", "foxhatch", "hatch89", "muscle", "hyper", "jeep", "monster", "swamp"].includes(v.id);
// electric moto upgrades
export const BATTS = [{ name: "Stock 60V battery", price: 0, desc: "The battery it came with" }, { name: "Ceron 72V Power Battery", price: 1400, desc: "+15% top speed, +20% punch off the line" }];
export const BRAKES = [{ name: "Stock brakes", price: 0, desc: "Normal brakes" }, { name: "Ultra-B 4-piston brakes", price: 650, desc: "Huge rotors + gold calipers: stops WAY faster" }];
const INTAKE = { jeep: 1.9, racemower: 1.5, monster: 2.7, swamp: 2.7, dumper: 1.6, hauler: 1.6, excavator: 1.5, skidsteer: 1.2, trailboss: 1.45, prerunner: 1.2, midrunner: 1.2 };

// how rusty it is (0 = shiny, 1 = crusty). The Rusty Pickup comes rusty.
export const rustOf = (car) => car.rust ?? (car.id === "pickup" ? 1 : 0);
// a ride's paint-shop + bolt-on mods as a short code, so friends online see your ride the way you built it
// (one letter per thing; the order never changes, new things only get added at the end)
const num = (k, d = 0, add = 0) => [(c) => (c[k] ?? d) + add, (c, n) => { c[k] = n - add; }];
const yes = (k) => [(c) => (c[k] ? 1 : 0), (c, n) => { c[k] = !!n; }];
const CODE = [
  [(c) => RIMS.findIndex((r) => r.id === c.rims), (c, n) => { if (RIMS[n]) c.rims = RIMS[n].id; }],
  [(c) => TIRES.findIndex((t) => t.id === c.tires), (c, n) => { if (TIRES[n]) c.tires = TIRES[n].id; }],
  num("engine"), num("lift"), num("neon"), num("camber"), num("offset", 1), num("bedLen", 1), yes("flatbed"),
  [(c) => Math.round(rustOf(c) * 35), (c, n) => { c.rust = n / 35; }],
  num("lbar"), num("boards"), num("antenna"), yes("winch"), num("bars"), num("pad", 0, 1), num("grips"), yes("moto"), num("kit"), num("kitCol"), num("helmet", 1), num("lower"),
  num("tdia", 1), num("twid", 1), yes("snork"), num("batt"), num("brk"), yes("rad"), num("coal"), num("rimStyle"),
];
const stockCode = new Map();
export function modCode(car) {
  const code = CODE.map(([g]) => Math.max(0, Math.min(35, Math.round(+g(car) || 0))).toString(36)).join("");
  if (!stockCode.has(car.id)) stockCode.set(car.id, CODE.map(([g]) => Math.max(0, Math.min(35, Math.round(+g(newCar(car.id, 0)) || 0))).toString(36)).join(""));
  return code === stockCode.get(car.id) ? "" : code; // ("" = nothing changed from the dealer)
}
export function carFromCode(id, code, paint) {
  const car = newCar(id, 0); car.paint = paint;
  if (/^[0-9a-z]{1,40}$/.test(code || "")) [...code].forEach((ch, i) => { if (CODE[i]) CODE[i][1](car, parseInt(ch, 36)); });
  return car;
}
// a fresh owned vehicle
export function newCar(id, uid) {
  const v = vehicleById(id);
  return { uid, id, paint: v.color, rims: id === "sxs" || id === "sxs4" ? "black" : "chrome", tires: (v.quad || v.bike) && v.off.dirt > 0.8 || id === "dirtkart" || id === "monster" || id === "swamp" || id === "mudmower" || id === "racemower" || id === "sxs" || id === "sxs4" ? "mud" : ["jeep", "trailboss", "prerunner", "suv", "rally", "midrunner", "trail4"].includes(id) ? "allterrain" : "street", engine: 0, limit: 1, lift: 0, neon: 0, dirt: 0, x: 0, z: 0, yaw: 0, on: null, ...(id === "drift" ? { camber: 2, ownCamber: [0, 2], offset: 2, ownOffset: [1, 2], rims: "black" } : {}) };
}
// final driving numbers after upgrades
export function tune(car) {
  const v = vehicleById(car.id), off = { ...v.off };
  let top = v.top * (1 + 0.06 * car.engine), acc = v.acc * (1 + 0.1 * car.engine), grip = v.grip;
  const t = car.tires;
  if (t === "allterrain") { off.dirt += 0.08; off.grass += 0.08; off.mud += 0.1; top *= 0.98; }
  if (t === "mud") { off.dirt += 0.12; off.grass += 0.12; off.mud += 0.3; top *= 0.94; grip *= 0.92; }
  off.dirt += 0.03 * car.lift; off.grass += 0.03 * car.lift; off.mud += 0.04 * car.lift; grip *= 1 - 0.04 * car.lift;
  const lw = canLower(v) ? car.lower || 0 : 0; if (lw) { off.dirt -= 0.03 * lw; off.grass -= 0.03 * lw; off.mud -= 0.05 * lw; grip *= 1 + 0.03 * lw; }
  for (const k in off) off[k] = Math.min(1, off[k]);
  // tire size: tall tires climb + float in mud (but are slower to spin up), wide ones grip + float
  const dk = canTireSize(v) ? (TIRE_DIA[car.tdia ?? 1] || TIRE_DIA[1]).k : 1, wk = canTireSize(v) ? (TIRE_WID[car.twid ?? 1] || TIRE_WID[1]).k : 1;
  off.mud += (dk - 1) * 0.6 + (wk - 1) * 0.22; off.dirt += (dk - 1) * 0.3; off.grass += (dk - 1) * 0.2; acc *= 1 - (dk - 1) * 0.45; top *= (1 + (dk - 1) * 0.12) * (1 - (wk - 1) * 0.06); grip *= 1 + (wk - 1) * 0.12;
  // electric motos: the big battery
  if (v.emoto && car.batt) { top *= 1.15; acc *= 1.2; }
  for (const k in off) off[k] = Math.min(1, off[k]);
  const crawl = Math.min(1, (v.crawl ?? 0.5) + (t === "mud" ? 0.08 : t === "allterrain" ? 0.04 : 0) + 0.02 * car.lift - 0.03 * lw + (dk - 1) * 0.4);
  // how high the engine breathes from (water or mud over it = the engine floods). Snorkels raise it way up.
  let intake = INTAKE[v.id] ?? (v.bike ? (v.electric ? 0.62 : 0.75) : v.quad ? 0.8 : v.mower ? 0.6 : v.boat ? 99 : v.open ? 0.95 : ["sports", "drift", "foxhatch", "hatch89", "muscle", "hyper", "cruiser", "interceptor", "rally"].includes(v.id) ? 0.62 : 1.1);
  intake += 0.17 * car.lift - (LOWER_M[lw] || 0) + (dk - 1) * 0.6 + (car.snork && canSnorkel(v) ? (v.quad ? 1.65 : 1.5) : 0);
  return modTune(car, { top: top * car.limit, acc, grip, turn: v.turn, off, crawl, air: v.air ?? 1, bike: !!v.bike, quad: !!v.quad, wheelie: !!(v.bike || v.quad), pivot: !!v.pivot, engine: v.engine * (1 + 0.04 * car.engine), intake, brake: v.emoto && car.brk ? 1.7 : 1, boat: !!v.boat, rad: !!(v.quad && car.rad) });
}
// 0..1 bars for the dealership
export function statBars(id, car) {
  const t = tune(car || newCar(id, 0)), v = vehicleById(id);
  return { speed: Math.min(1, t.top / 64), accel: Math.min(1, t.acc / 22), offroad: (t.off.dirt + t.off.grass + t.off.mud) / 3, handling: Math.min(1, (t.grip / 10) * 0.6 + (v.turn / 2.6) * 0.4) };
}

// ---------------------------------------------------------------- 3D models
const M = {};
function mats() {
  if (M.dark) return;
  M.dark = new THREE.MeshLambertMaterial({ color: 0x26282e });
  M.trim = new THREE.MeshLambertMaterial({ color: 0x3a3d44 });
  M.chrome = new THREE.MeshPhongMaterial({ color: 0xd8dde3, shininess: 120, specular: 0xffffff });
  M.glass = new THREE.MeshPhongMaterial({ color: 0x2a3a4a, shininess: 140, specular: 0xbfe6ff });
  M.light = new THREE.MeshBasicMaterial({ color: 0xfff6d0 });
  M.tail = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  M.tire = new THREE.MeshLambertMaterial({ color: 0x1e1f22 });
  M.seat = new THREE.MeshLambertMaterial({ color: 0x2a2a30 });
  M.rust = new THREE.MeshLambertMaterial({ color: 0x8a4a22 });
  M.wood = new THREE.MeshLambertMaterial({ color: 0x9a6a3a });
  M.white = new THREE.MeshLambertMaterial({ color: 0xf4f4f4 });
  M.glow = new THREE.MeshBasicMaterial({ color: 0x6af0ff });
  M.deck = new THREE.MeshPhongMaterial({ color: 0x8a8d92, shininess: 70, specular: 0x777777 });
  M.liner = new THREE.MeshLambertMaterial({ color: 0x2c2d31 });
  M.smoke = new THREE.MeshPhongMaterial({ color: 0x1a2028, transparent: true, opacity: 0.6, shininess: 120, specular: 0x8899aa });
  M.red = new THREE.MeshLambertMaterial({ color: 0xd0302a });
  M.grate = new THREE.MeshLambertMaterial({ color: 0x55585e, transparent: true, opacity: 0.55 });
  M.frame = new THREE.MeshPhongMaterial({ color: 0xa8adb2, shininess: 80, specular: 0x888888 });
  M.fork = new THREE.MeshPhongMaterial({ color: 0xc9a64a, shininess: 90, specular: 0xbbbbbb });
  M.engine = new THREE.MeshPhongMaterial({ color: 0x8a8d92, shininess: 60, specular: 0x666666 });
  M.flame = new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.85, depthWrite: false });
}
function bx(p, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; }
function cy(p, r, h, x, y, z, mat, seg = 10, rx = 0, rz = 0, rTop = r) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); p.add(m); return m; }
const tube = (p, a, b, r, mat) => { const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p.add(m); return m; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the real dirt bike model (models/dirtbike.bin)
// a packed, slimmed-down model: the body + the two wheels (each centered on its axle so it can spin).
let BIKE = null;
// more real bikes (same packed format, plus their own colors): GamerGunner's 4-stroke 125 and 250 models
const XBIKE = {};
export async function loadBikeModel() {
  if (BIKE) return BIKE;
  await Promise.all([["b125", "bike125.bin"], ["b250", "bike250.bin"], ["varg", "varg.bin"], ["hellcat", "hellcat.bin"], ["ram1500", "ram1500.bin"], ["hatch89", "hatch89.bin"], ["jumbo", "jumbojet.bin"]].map(([k, f]) => loadPacked(f).then((b) => { XBIKE[k] = b; }).catch((e) => console.warn("bike model " + f + " didn't load", e))));
  try { BIKE = await loadPacked("dirtbike.bin"); } catch (e) { console.warn("dirt bike model didn't load, using the simple bike", e); }
  return BIKE;
}
// throw away squashed-flat triangles (no size = no "which way it faces"): on some graphics chips they make broken
// pixels, and on Ultra the glow smeared those into big black boxes flashing over the bike
function noFlat(g) {
  const p = g.attributes.position.array, keep = [];
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    if (cx * cx + cy * cy + cz * cz > 1e-14) for (let k = 0; k < 9; k++) keep.push(p[i + k]);
  }
  if (keep.length === p.length) return g;
  const n = new THREE.BufferGeometry(); n.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3)); return n;
}
// each model file's version (version.json, tools/stamp-site.py): models/x.bin?v=<it>, so the browser never uses an old
// saved copy of a model with the new code (that once drew the jumbo jet's old broken engines under the new ones)
let MODELV = null;
async function modelVersions() {
  if (MODELV) return MODELV;
  try { MODELV = (await (await fetch(new URL("../../version.json?t=" + Date.now(), import.meta.url), { cache: "no-store" })).json()).models || {}; } catch { MODELV = {}; }
  return MODELV;
}
async function loadPacked(file) {
  {
    const mv = (await modelVersions())["mudvalley/models/" + file];
    const buf = await (await fetch(new URL("../models/" + file + (mv ? "?v=" + mv : ""), import.meta.url))).arrayBuffer();
    const n = new DataView(buf).getUint32(0, true), hdr = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
    const out = { wheels: hdr.wheels, body: [], front: [], back: [], steerParts: [], axis: hdr.steer || null, colors: hdr.colors, paint: hdr.paint || [], tire: hdr.tire || [], hdr };
    // (the "steer" part: forks + handlebars, relative to the top of the steering axis. Tip it upright so it can turn
    //  around its own up line: bikeModel tips it back again by the rake angle.)
    const unrake = hdr.steer ? new THREE.Matrix4().makeRotationX(-hdr.steer.a) : null;
    for (const p of hdr.parts) {
      const pos = new Int16Array(buf, base + p.off, p.v * 3), idx = new Uint16Array(buf, base + p.off + p.v * 6, p.i);
      const f = new Float32Array(p.v * 3); for (let i = 0; i < f.length; i++) f[i] = pos[i] / 1000;
      let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(f, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      g = noFlat(g.toNonIndexed()); g.computeVertexNormals(); // (flat shading: crisp edges)
      if (p.group === "steer") { g.applyMatrix4(unrake); g.computeVertexNormals(); out.steerParts.push({ mat: p.mat, geo: g }); }
      else out[p.group].push({ mat: p.mat, geo: g });
    }
    return out;
  }
}
// a real car / truck body from a packed model (models/*.bin with car: true): the body pieces by kind (paint takes your
// color), smooth shading with sharp creases, then the game's own wheels where the model's wheels were
function realCar(C, P, o) {
  const H = P.hdr, mat = { paint: C.paint, glass: M.glass, light: M.light, tail: M.tail, chrome: M.chrome, plate: M.white, dark: M.dark, under: M.dark };
  for (const p of P.body) { let g = p.geo; g = toCreasedNormals(g, 0.55); const m = new THREE.Mesh(g, mat[H.kinds[p.mat]] || M.dark); C.body.add(m); }
  C.len = H.len; C.wid = H.wid; C.hood = o.hood || null; C.hitch = o.hitch || null; C.seat.copy(o.seat);
  for (const pp of o.pipes || []) C.pipes.push(pp);
  for (const w of H.wheels) wheel(C, w.x, w.z, w.r, w.w, w.front ? 1 : 0);
  for (const w of C.wheels) w.knobs.visible = false;
  C.realCar = true;
}
// the material for one color of a bike model (the plastics take your paint color)
const XMAT = new Map();
function bikeMat(B, mat, C) {
  if (!B.colors) return (BIKE_MAT[mat] || (() => M.trim))(C);
  if (B.paint.includes(mat)) return C.paint;
  if (B.tire.includes(mat)) return C.tireMat || M.tire;
  const hx = B.colors[mat] || "3a3d44";
  if (!XMAT.has(hx)) { const c = parseInt(hx, 16), shiny = ["c8ccd2", "9a9aa0", "c9a64a", "8a8d92"].includes(hx); XMAT.set(hx, shiny ? new THREE.MeshPhongMaterial({ color: c, shininess: 80, specular: 0x888888 }) : new THREE.MeshLambertMaterial({ color: c })); }
  return XMAT.get(hx);
}
// which color of the model is which part
const BIKE_MAT = {
  color_4634441: (C) => C.paint, // the plastics (your paint color)
  color_2829873: () => M.seat, color_2828838: (C) => C.tireMat || M.tire, color_0: (C) => C.rimMat, color_15277357: () => M.chrome,
  color_10988977: () => M.frame, color_12561038: () => M.fork, color_14077624: () => M.engine, color_6383466: () => M.trim, color_16448250: () => M.white,
};
// dirt bike suspension (Mud & Chrome): taller suspension = the whole bike grows, so the wheels always match
export const SUSP = [{ name: "Lowered", k: 0.92, price: 250 }, { name: "Stock", k: 1, price: 0 }, { name: "Tall", k: 1.08, price: 350 }, { name: "Extra tall", k: 1.16, price: 500 }];
function realBike(C, size, B = BIKE) {
  const k = size * (SUSP[C.car && C.car.susp != null ? C.car.susp : 1] || SUSP[1]).k;
  C.len = 2.5 * k; C.wid = 0.8 * Math.min(1, k); C.seat.set(0, 0.9 * k, -0.2 * k); C.hitch = null; C.hood = null; bikeModel(C, k, B); C.realBike = true;
}
function bikeModel(C, sc = 1, BIKE) {
  const b = C.body;
  for (const p of BIKE.body) { const m = new THREE.Mesh(p.geo, bikeMat(BIKE, p.mat, C)); m.scale.setScalar(sc); b.add(m); }
  // the front end turns with the steering: a pivot at the top of the steering axis, tipped back by the rake angle
  if (BIKE.axis && BIKE.steerParts.length) {
    const piv = new THREE.Group(); piv.position.set(0, BIKE.axis.y * sc, BIKE.axis.z * sc); piv.rotation.x = BIKE.axis.a; piv.scale.setScalar(sc); b.add(piv);
    const steer = new THREE.Group(); piv.add(steer); C.forks = [steer]; C.steerG = steer;
    for (const p of BIKE.steerParts) { const m = new THREE.Mesh(p.geo, bikeMat(BIKE, p.mat, C)); m.castShadow = true; steer.add(m); }
  }
  for (const k of ["front", "back"]) {
    const w0 = BIKE.wheels[k], w = { x: w0.x * sc, z: w0.z * sc, r: w0.r * sc }, pivot = new THREE.Group(); pivot.position.set(w.x, w.r, w.z);
    const spin = new THREE.Group(); pivot.add(spin); spin.scale.setScalar(sc);
    for (const p of BIKE[k]) { const m = new THREE.Mesh(p.geo, bikeMat(BIKE, p.mat, C)); m.castShadow = true; spin.add(m); }
    const knobs = new THREE.Group(); spin.add(knobs);
    C.root.add(pivot);
    C.wheels.push({ pivot, spin, knobs, x: w.x, z: w.z, r0: w.r, r: w.r, front: k === "front", side: 1, bike: true, model: true });
  }
}

// a car body from its side shape: pts = [z, y] going around the outline (arch: ["arch", z, r] = a wheel arch cut out
// of the bottom edge). w = how wide. Rounded edges (bevel) so it looks like a real car instead of boxes.
function profile(p, pts, w, mat, x = 0, bev = 0.05) {
  const s = new THREE.Shape(); let first = true;
  for (const q of pts) {
    if (q[0] === "arch") { const [, z, r, y0] = q; s.lineTo(z - r, y0); s.absarc(z, y0, r, Math.PI, 0, true); continue; }
    if (first) { s.moveTo(q[0], q[1]); first = false; } else s.lineTo(q[0], q[1]);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, w - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 10 });
  const m = new THREE.Mesh(g, mat); m.rotation.y = -Math.PI / 2; m.position.x = x + w / 2 - bev; p.add(m); return m;
}

// a wheel: steer pivot -> spinning part -> tire + rim
function wheel(car, x, z, r, w, front, opts = {}) {
  const pivot = new THREE.Group(); pivot.position.set(x, r, z);
  const spin = new THREE.Group(); pivot.add(spin);
  const style = opts.bike || !car.car ? 0 : car.car.rimStyle || 0;
  // (a fancy rim: the tire is a hollow tube + 2 sidewalls, so you can see deep into the rim)
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16, 1, !!style), car.tireMat || M.tire); tire.rotation.z = Math.PI / 2; spin.add(tire);
  if (style) for (const sd of [-1, 1]) { const sw = new THREE.Mesh(new THREE.RingGeometry(r * 0.6, r, 20), car.tireMat || M.tire); sw.rotation.y = sd * Math.PI / 2; sw.position.x = sd * w / 2; spin.add(sw); }
  if (style) rimStyle(spin, r, w, style, Math.sign(x) || 1, car);
  else {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.04, 10), car.rimMat); rim.rotation.z = Math.PI / 2; spin.add(rim);
    const hub = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, r * 0.22, r * 0.9), car.rimMat); spin.add(hub);
    const hub2 = hub.clone(); hub2.rotation.x = Math.PI / 2; spin.add(hub2);
  }
  // knobby tread (shows with mud / all-terrain tires)
  const knobs = new THREE.Group(); spin.add(knobs);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, k = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, r * 0.16, r * 0.3), car.tireMat || M.tire); k.position.set(0, Math.cos(a) * r, Math.sin(a) * r); k.rotation.x = -a; knobs.add(k); }
  car.root.add(pivot);
  bakeGroup(spin, (o) => o === knobs); bakeGroup(knobs); // (glue the wheel parts together: fewer things to draw)
  const W = { pivot, spin, knobs, x, z, r0: r, r, front, side: Math.sign(x) || 1, bike: !!opts.bike };
  car.wheels.push(W);
  return W;
}

// rim styles (Mud & Chrome → 🛞 Wheels → Rim style). The wheel spins around x; side = which way is "out" (+x or -x).
// The rim color (RIMS) paints the spokes / face; lips + caps are chrome, the barrel behind is dark.
export const RIM_STYLES = [
  { name: "Stock wheels", price: 0, desc: "The wheels it came with" },
  { name: "Deep Dish", price: 900, desc: "A huge polished lip and the spokes sunk way back in. The classic lowrider / show truck look" },
  { name: "Clean 5-Spoke", price: 600, desc: "Five big smooth spokes and a chrome cap. Clean and classy for nice cars + show trucks" },
  { name: "Mesh 14-Spoke", price: 700, desc: "Lots of skinny spokes, like a fancy sports car" },
  { name: "Off-Road Beadlock", price: 650, desc: "A bolted-on beadlock ring for airing down in the mud" },
  { name: "Steelies", price: 250, desc: "Plain steel wheels with round holes. Old school farm truck" },
  { name: "Turbine Blades", price: 800, desc: "Curvy blades that look like a jet turbine" },
];
function rimStyle(spin, r, w, style, side, car) {
  const RM = car.rimMat, CH = M.chrome, D = M.dark, o = side * (w / 2 + 0.012);
  const add = (geo, mat, x, rx = 0, rz = Math.PI / 2) => { const m = new THREE.Mesh(geo, mat); m.rotation.set(rx, 0, rz); m.position.x = x; spin.add(m); return m; };
  const disc = (rad, len, x, mat, seg = 18) => add(new THREE.CylinderGeometry(rad, rad, len, seg), mat, x);
  const ring = (r0, r1, x, mat) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 28), mat); m.rotation.y = side * Math.PI / 2; m.position.x = x; m.material.side = THREE.DoubleSide; spin.add(m); return m; };
  const spoke = (a, r0, r1, wide, thick, x, mat, twist = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(thick, r1 - r0, wide), mat); m.position.set(x, Math.cos(a) * (r0 + r1) / 2, Math.sin(a) * (r0 + r1) / 2); m.rotation.set(a, twist, 0); spin.add(m); return m; };
  add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w, 18, 1, true), D, 0); // the barrel (a hollow tube)
  if (D.side !== THREE.DoubleSide) { D.side = THREE.DoubleSide; D.needsUpdate = true; }
  if (style === 1) { // deep dish: a wide chrome lip, a tube going in, the face + spokes way back
    const deep = Math.min(w * 0.42, r * 0.38), fx = o - side * deep;
    ring(r * 0.44, r * 0.66, o, CH); add(new THREE.CylinderGeometry(r * 0.445, r * 0.445, deep, 22, 1, true), CH, o - side * deep / 2);
    disc(r * 0.45, 0.02, fx, RM); for (let i = 0; i < 6; i++) spoke((i / 6) * Math.PI * 2, r * 0.08, r * 0.44, r * 0.16, 0.07, fx + side * 0.03, RM);
    disc(r * 0.1, 0.06, fx + side * 0.03, CH, 12); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; disc(r * 0.018, 0.02, o + side * 0.006, CH, 6).position.set(o + side * 0.006, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); } // lip rivets
  } else if (style === 2 || style === 3) { // clean 5-spoke / mesh 14-spoke
    const n = style === 2 ? 5 : 14, wide = style === 2 ? r * 0.17 : r * 0.05;
    disc(r * 0.52, 0.01, o - side * 0.04, D); ring(r * 0.5, r * 0.6, o, style === 3 ? CH : RM);
    for (let i = 0; i < n; i++) spoke((i / n) * Math.PI * 2, r * 0.1, r * 0.53, wide, 0.045, o - side * 0.012, RM);
    disc(r * 0.12, 0.05, o, CH, 14);
  } else if (style === 4) { // beadlock
    disc(r * 0.55, 0.02, o - side * 0.02, RM); ring(r * 0.52, r * 0.65, o + side * 0.01, D);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; disc(r * 0.022, 0.03, 0, CH, 6).position.set(o + side * 0.02, Math.cos(a) * r * 0.585, Math.sin(a) * r * 0.585); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; disc(r * 0.06, 0.03, 0, D, 10).position.set(o - side * 0.005, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36); }
    disc(r * 0.15, 0.05, o, RM, 12);
  } else if (style === 5) { // steelies
    disc(r * 0.58, 0.03, o - side * 0.01, RM, 20);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; disc(r * 0.065, 0.04, 0, D, 10).position.set(o, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36); }
    disc(r * 0.13, 0.05, o + side * 0.01, CH, 12);
  } else { // turbine blades
    disc(r * 0.52, 0.01, o - side * 0.04, D); ring(r * 0.5, r * 0.6, o, CH);
    for (let i = 0; i < 10; i++) spoke((i / 10) * Math.PI * 2, r * 0.12, r * 0.52, r * 0.12, 0.03, o - side * 0.015, RM, side * 0.6);
    disc(r * 0.14, 0.05, o, CH, 14);
  }
}

// glue all the little meshes inside a group into one mesh per material (a car = ~25 draws instead of ~120).
// skip(o) = true keeps that part (and everything in it) separate (things that move, blink or hide).
export function bakeGroup(group, skip = () => false, byColor = false) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), rel = new THREE.Matrix4();
  const by = new Map(), kill = [];
  group.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    for (let q = o; q && q !== group; q = q.parent) if (skip(q) || !q.visible) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(g.attributes)) if (a !== "position" && a !== "normal") g.deleteAttribute(a);
    g.applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld));
    const key = byColor ? o.material.type + o.material.color.getHex() : o.material;
    if (!by.has(key)) by.set(key, { mat: o.material, list: [] });
    by.get(key).list.push(g); kill.push(o);
  });
  if (kill.length < 2) return;
  for (const o of kill) o.parent.remove(o);
  for (const { mat, list } of by.values()) { const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], mat); m.castShadow = true; group.add(m); }
}

// makes the model for an owned vehicle (or a showroom one): returns { root, body, wheels, ... }
// opts.keepRider: leave the rider's arms and legs movable; opts.driver: who drives (a look from LOOKS)
export function buildCar(car, opts = {}) {
  mats();
  const v = vehicleById(car.id);
  const root = new THREE.Group(), lift = new THREE.Group(), body = new THREE.Group(); root.add(lift); lift.add(body);
  const paint = new THREE.MeshPhongMaterial({ color: car.paint, shininess: 70, specular: 0x666666 });
  const paint2 = new THREE.MeshPhongMaterial({ color: new THREE.Color(car.paint).multiplyScalar(0.7), shininess: 50, specular: 0x444444 });
  const rimMat = new THREE.MeshPhongMaterial({ color: 0xd8dde3, shininess: 100, specular: 0xffffff });
  const rustMat = new THREE.MeshLambertMaterial({ color: 0x8a4a22, transparent: true }); // (scrub it off at Mud & Chrome)
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x1e1f22 }); // (each ride has its own: mud cakes onto it)
  const C = { root, lift, body, paint, paint2, rimMat, rustMat, tireMat, wheels: [], seat: V3(0.42, 0.9, 0.2), hitch: V3(0, 0.6, -2.5), len: 4.6, wid: 2.1, hood: null, pipes: [], rider: null, id: car.id, extras: {} };
  C.car = car;
  BUILD[car.id](C, v);
  if (BEDS[car.id] && bedD(car)) stretchBed(C, BEDS[car.id], bedD(car));
  if (car.flatbed && BEDS[car.id]) flatbed(C, bedOf(car));
  C.rearZ = C.wheels.length ? Math.min(...C.wheels.map((w) => w.z)) : 0; // (wheelies tip back around the back wheel)
  C.frontZ = C.wheels.length ? Math.max(...C.wheels.map((w) => w.z)) : 0; // (stoppies tip forward around the front one)
  // engine upgrade parts, neon glow, rider
  C.scoop = new THREE.Group(); body.add(C.scoop);
  if (C.hood) { bx(C.scoop, 0.7, 0.18, 0.9, C.hood.x, C.hood.y + 0.09, C.hood.z, M.dark); const bl = new THREE.Group(); bl.name = "blower"; C.scoop.add(bl); bx(bl, 0.6, 0.35, 0.6, C.hood.x, C.hood.y + 0.3, C.hood.z + 0.05, M.chrome); bx(bl, 0.5, 0.12, 0.4, C.hood.x, C.hood.y + 0.53, C.hood.z + 0.05, M.dark); }
  C.flames = [];
  for (const p of C.pipes) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 8), M.flame); f.rotation.x = -Math.PI / 2; f.position.set(p.x, p.y, p.z - 0.4); f.visible = false; body.add(f); C.flames.push(f); const pipe = cy(body, 0.08, 0.4, p.x, p.y, p.z, M.chrome, 8, Math.PI / 2); pipe.name = "pipe"; }
  const ng = new THREE.Mesh(new THREE.PlaneGeometry(C.wid * 1.5, C.len * 1.2), new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x3ad0ff }));
  ng.rotation.x = -Math.PI / 2; ng.position.y = 0.06; root.add(ng); C.neon = ng;
  const look = opts.driver || LOOKS.you;
  if (v.open || v.bike || v.quad) {
    const p = makePerson(look, 0.85); p.pose(v.bike || v.quad ? "ride" : "sit"); p.root.position.copy(C.seat); if (C.lean) p.root.rotation.x = C.lean; body.add(p.root); C.rider = p;
  } else {
    // a little driver you can see through the window
    const p = makePerson(look, 0.7); p.pose("sit"); p.root.position.copy(C.seat); body.add(p.root); C.rider = p;
  }
  addMods(C, car, v); if (v.bike || v.quad) graphics(C, car);
  if (!opts.keepRider) bakeGroup(C.rider.root, () => false, true);
  const keep = new Set([C.scoop, C.rider.root, ...C.flames, ...(C.lights || []), ...(C.forks || []), ...(C.anim || [])]);
  bakeGroup(body, (o) => keep.has(o) || o.name === "pipe" || o.name === "flag");
  root.traverse((o) => { if (o.isMesh && o !== ng) { o.castShadow = true; } });
  // the inside of the cab, for first person (cockpit.js): built around the driver's eyes
  if (wantsCockpit(v) && C.rider && !opts.noCockpit) { root.updateMatrixWorld(true); const e = C.rider.head.getWorldPosition(new THREE.Vector3()); body.worldToLocal(e); e.y += 0.08; C.topSpeed = v.top; buildCockpit(C, e, C.paint); }
  applyLook(C, car); fixNormals(root);
  return C;
}
let GT = null;
function glowTex() {
  if (GT) return GT;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(0.5, "rgba(255,255,255,0.4)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (GT = new THREE.CanvasTexture(c));
}
const MUD = new THREE.Color(0x5a3d24), TMUD = new THREE.Color(0x4e3520), SCUFF = new THREE.Color(0x6a6662), tmp = new THREE.Color();
export function glassMat() { mats(); return M.glass; } // (wreck.js: a burnt wreck has no windows)
// paint, rims, tires, lift, engine parts, neon (call again after customizing)
export function applyLook(C, car) {
  if (C.burnt) return; // (a burnt wreck stays burnt: wreck.js)
  C.paint.color.set(car.paint).lerp(MUD, Math.min(0.75, car.dirt || 0));
  C.paint2.color.set(car.paint).multiplyScalar(0.7).lerp(MUD, Math.min(0.75, car.dirt || 0));
  // crash damage (wreck.js) scuffs the paint: duller + a bit grayer the more it's been banged up
  const dm = Math.min(1, (car.dmg || 0) / 100); C.paint.color.lerp(SCUFF, dm * 0.3); C.paint2.color.lerp(SCUFF, dm * 0.3); C.paint.shininess = 70 * (1 - dm * 0.8);
  C.rimMat.color.set((RIMS.find((r) => r.id === car.rims) || RIMS[0]).c).lerp(TMUD, Math.min(0.55, (car.tmud || 0) * 0.5));
  const tk = car.tires === "mud" ? 1.12 : car.tires === "allterrain" ? 1.05 : 1;
  const real = C.wheels[0] && C.wheels[0].model; // (the real bike already has knobby tires)
  const v0 = vehicleById(car.id), dk = canTireSize(v0) ? (TIRE_DIA[car.tdia ?? 1] || TIRE_DIA[1]).k : 1, wk = canTireSize(v0) ? (TIRE_WID[car.twid ?? 1] || TIRE_WID[1]).k : 1;
  let grow = 0;
  for (const w of C.wheels) {
    if (!w.base) w.base = w.spin.scale.clone();
    if (w.model) { w.r = w.r0 * dk; w.spin.scale.set(w.base.x * wk, w.base.y * dk, w.base.z * dk); grow += w.r0 * (dk - 1); continue; }
    w.r = w.r0 * tk * dk; w.spin.scale.set((car.tires === "mud" ? 1.15 : 1) * wk * w.base.x, tk * dk * w.base.y, tk * dk * w.base.z); w.knobs.visible = car.tires !== "street" && !(car.moto && w.bike);
    grow += w.r0 * tk * (dk - 1);
  }
  grow = C.wheels.length ? grow / C.wheels.length : 0;
  // mud caked on the tires (and splashed on the rims): car.tmud 0 = clean .. 1 = covered
  if (C.tireMat) C.tireMat.color.setHex(0x1e1f22).lerp(TMUD, Math.min(0.9, (car.tmud || 0) * 0.95));
  const od = (OFFSETS[car.offset ?? 1] || OFFSETS[1]).d; // (wheel offset: the wheels poke out or tuck in)
  const ca = (CAMBERS[car.camber ?? 0] || CAMBERS[0]).a;
  for (const w of C.wheels) if (!w.bike) { w.pivot.position.x = w.x + w.side * od; w.pivot.rotation.z = w.side * ca; }
  C.lift.position.y = grow + (C.wheels[0] && !real ? C.wheels[0].r0 * (tk - 1) : 0) + (C.wheels[0] && C.wheels[0].bike ? 0 : car.lift) * 0.17 - (canLower(vehicleById(car.id)) ? LOWER_M[car.lower || 0] || 0 : 0); // (dirt bikes don't get lifted, bikes + quads don't get lowered)
  C.liftY = C.lift.position.y;
  C.scoop.visible = car.engine >= 2; const bl = C.scoop.getObjectByName("blower"); if (bl) bl.visible = car.engine >= 4;
  C.body.traverse((o) => { if (o.name === "pipe") o.visible = car.engine >= 3; });
  C.neon.visible = !!NEONS[car.neon]; if (NEONS[car.neon]) C.neon.material.color.set(NEONS[car.neon]);
  C.engineLv = car.engine;
  const rust = rustOf(car); C.rustMat.opacity = rust; C.rustMat.visible = rust > 0.02;
  applyKit(C, car);
}
// spin wheels, steer, bounce the wheels onto the ground and lean the bike
export function animateCar(C, st, dt) {
  for (const w of C.wheels) {
    w.spin.rotation.x += ((st.burn && !w.front ? 34 : st.speed) / w.r) * dt * (st.reverse && !st.burn ? -1 : 1); // (burnout: the back wheel spins like crazy)
    if (w.front) w.pivot.rotation.y = -st.steer * (w.bike ? 0.45 : 0.5); // (steer + = turn right = wheels point to the right side, which is local -x)
    w.pivot.position.y = w.r + (st.wheelDrop ? st.wheelDrop[C.wheels.indexOf(w)] || 0 : 0);
  }
  if (C.forks) for (const f of C.forks) f.rotation.y = -(st.steer || 0) * 0.45;
  // a plane's landing gear folding up (st.gear: 1 = down, 0 = up)
  if (C.gearGrp) { const k = st.gear ?? 1, up = (1 - k) * C.bellyDrop, show = k > 0.12; C.gearGrp.position.y = up; C.gearGrp.visible = show; for (const w of C.wheels) { w.pivot.position.y += up; w.pivot.visible = show; } }
  // a plane's propeller: st.prop = how fast it spins (0..1; friends' planes spin when they move). Fast = a see-through blur
  if (C.fans) { const k = st.prop ?? (st.speed > 0.5 ? 1 : 0); for (const f of C.fans) f.rotation.z += (0.15 + k) * 30 * dt; } // (jet engine fans)
  if (C.prop) { const k = st.prop ?? (st.speed > 0.5 ? 1 : 0); C.prop.rotation.z += k * 55 * dt; C.prop.userData.blur.material.opacity = Math.max(0, k - 0.45) * 0.45; for (const b of C.prop.children) if (b !== C.prop.userData.blur) b.visible = k < 0.85 || Math.random() < 0.3; }
  // the police light bar: red, blue, red, blue...
  if (C.lights) { const on = st.siren, ph = Math.floor((st.t || performance.now() / 1000) * 7) % 2; C.lights[0].material.color.setHex(on && ph ? 0xff2a2a : 0x6a1a1a); C.lights[1].material.color.setHex(on && !ph ? 0x2a6aff : 0x1a2a6a); }
  const fl = C.engineLv >= 4 && st.boost > 0.6;
  for (const f of C.flames) { f.visible = fl; if (fl) f.scale.setScalar(0.7 + Math.random() * 0.6); }
  animateCockpit(C, st);
}

// ---------------------------------------------------------------- each vehicle's shape

// ================================================================ realistic bodies
// A body is "lofted": a cross-section (the car cut like a loaf of bread) every 10 cm from the front to the back, joined
// up. The sides lean in toward the roof, the wheel arches are cut out of the bottom, the windows wrap around, and the
// lighting keeps sharp creases while the curves stay smooth. o (meters; z = forward, 0 = the middle of the car):
//  zf / zb: the front / back end, w: half width at the belt line, b: bottom of the body, s: the belt line (window bottoms)
//  hood: hood height at the very front, cowl: hood height at the windshield, roof: roof height
//  ws / wt: windshield bottom / top (z), rb: where the roof ends, rg + deck: back window bottom + trunk height (cars);
//  trucks leave deck out (the cab just ends). roofW / hoodW: half widths up top. wheels: [[z, r]] -> wheel arches.
function shell(C, o, mats) {
  const w = o.w, wb0 = o.wb ?? w - 0.03, nose = o.nose ?? 0.25, roofW = o.roofW ?? w * 0.84, hoodW = o.hoodW ?? w * 0.95, truck = o.deck == null;
  const top = truck ? [[o.zf, o.hood - (o.drop ?? 0.1)], [o.zf - nose, o.hood], [o.ws, o.cowl], [o.wt, o.roof], [o.rb, o.roof], [o.zb, o.roof - 0.03]]
    : [[o.zf, o.hood - (o.drop ?? 0.1)], [o.zf - nose, o.hood], [o.ws, o.cowl], [o.wt, o.roof], [o.rb, o.roof], [o.rg, o.deck], [o.zb + nose * 0.6, o.deck], [o.zb, o.deck - 0.08]];
  const lerpTab = (tab, z) => { for (let i = 0; i < tab.length - 1; i++) { const [z0, v0] = tab[i], [z1, v1] = tab[i + 1]; if (z <= z0 && z >= z1) return z0 === z1 ? v1 : v0 + (v1 - v0) * ((z0 - z) / (z0 - z1)); } return tab[z > tab[0][0] ? 0 : tab.length - 1][1]; };
  const zs = new Set([o.zf, o.zb]); for (let z = o.zf; z > o.zb; z -= 0.1) zs.add(+z.toFixed(3));
  for (const [z] of top) zs.add(z); for (const [zw, r] of o.wheels || []) for (let k = -12; k <= 12; k++) zs.add(+(zw + (k / 12) * (r + 0.08)).toFixed(3));
  const Z = [...zs].filter((z) => z <= o.zf && z >= o.zb).sort((a, b) => b - a);
  const cab0 = o.ws + 1e-3, cab1 = (truck ? o.zb : o.rg) - 1e-3, clamp01 = (v) => Math.max(0, Math.min(1, v));
  const S = Z.map((z) => {
    const t = lerpTab(top, z), g = z <= cab0 && z >= cab1, end = clamp01(Math.min(o.zf - z, z - o.zb) / Math.max(0.05, nose));
    let bot = o.b; for (const [zw, r] of o.wheels || []) { const R = r + 0.08, d = z - zw; if (Math.abs(d) < R) bot = Math.max(bot, r + Math.sqrt(R * R - d * d)); }
    const ww = w - (1 - end) * (o.taper ?? 0.07), s = Math.min(o.s - (1 - end) * 0.05, t - 0.03); bot = Math.min(bot, s - 0.1);
    const up = g ? clamp01((t - o.cowl) / Math.max(0.05, o.roof - o.cowl)) : 0, wt = Math.min(hoodW + (roofW - hoodW) * up, ww - 0.02);
    return { z, t, g, b: bot, s, w: ww, wb: Math.min(wb0, ww) - (1 - end) * 0.02, wt };
  });
  const steep = (A, B) => Math.abs(A.t - B.t) / Math.abs(A.z - B.z) > 0.38;
  const tall = (q) => q.t - q.s > 0.22;
  return loft(C.body, S, (q) => { const r2 = Math.min(0.07, (q.t - q.s) * 0.35 + 0.012), r1 = 0.05;
    return [[q.wb - r1, q.b], [q.wb, q.b + r1], [q.w, q.s], [q.wt, q.t - r2], [q.wt - r2, q.t], [-(q.wt - r2), q.t], [-q.wt, q.t - r2], [-q.w, q.s], [-q.wb, q.b + r1], [-(q.wb - r1), q.b]]; },
  (k, A, B) => (k === 9 ? 2 : k === 2 || k === 6 ? (A.g && B.g && tall(A) && tall(B) ? 1 : 0) : k >= 3 && k <= 5 ? ((A.g || B.g) && steep(A, B) && (k === 4 || tall(A) || tall(B)) ? 1 : 0) : 0),
  mats || [C.paint, M.glass, M.dark], true);
}
// a pickup bed: an open box with an outside skin, rail caps, a dark liner, a DEEP floor down by the frame, and the back
// wheel wells bulging up inside it on both sides (like a real truck). The front wall + inside of the tailgate are lined too.
function bedShell(C, o) {
  const zs = new Set([o.zf, o.zb]); for (let z = o.zf; z > o.zb; z -= 0.08) zs.add(+z.toFixed(3));
  for (const [zw, r] of o.wheels || []) for (let k = -14; k <= 14; k++) zs.add(+(zw + (k / 14) * (r + 0.1)).toFixed(3));
  const Z = [...zs].filter((z) => z <= o.zf && z >= o.zb).sort((a, b) => b - a), w = o.w, wb = w - 0.03, i = w - 0.08, ww = o.well ?? 0.28;
  const S = Z.map((z) => {
    let arch = 0; for (const [zw, r] of o.wheels || []) { const R = r + 0.08, d = z - zw; if (Math.abs(d) < R) arch = Math.max(arch, r + Math.sqrt(R * R - d * d)); }
    const wt = arch ? Math.min(o.rail - 0.12, Math.max(o.floor, arch + 0.04)) : o.floor; // (the wheel well top)
    return { z, wt, b: Math.min(Math.max(o.b, arch), wt - 0.03, o.rail - 0.15) };
  });
  const mats = [C.paint, M.trim, M.dark, M.liner], f = o.floor;
  const S2 = loft(C.body, S, (q) => [[wb - 0.05, q.b], [wb, q.b + 0.05], [w, o.rail], [i, o.rail], [i, q.wt], [i - ww, q.wt], [i - ww, f], [-(i - ww), f], [-(i - ww), q.wt], [-i, q.wt], [-i, o.rail], [-w, o.rail], [-wb, q.b + 0.05], [-(wb - 0.05), q.b]],
    (k) => (k === 13 ? 2 : k === 2 || k === 10 ? 1 : k >= 3 && k <= 9 ? 3 : 0), mats, false);
  bx(C.body, i * 2, o.rail - f, 0.04, 0, (o.rail + f) / 2, o.zf - 0.02, M.liner); // the front wall (inside)
  bx(C.body, i * 2, o.rail - f, 0.03, 0, (o.rail + f) / 2, o.zb + 0.03, M.liner); // the inside of the tailgate
  bx(C.body, (i - ww) * 2, f - Math.min(...S.map((q) => q.b)) + 0.02, (o.zf - o.zb) * 0.98, 0, (f + Math.min(...S.map((q) => q.b))) / 2, (o.zf + o.zb) / 2, M.dark); // under the floor
  return S2;
}
// join the cross-sections into meshes (one per material), smooth curves + sharp creases
function loft(parent, S, sec, matOf, mats, caps) {
  const P = S.map(sec), n = P[0].length, buf = mats.map(() => []);
  const push = (arr, x, y, z) => arr.push(x, y, z);
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, a = P[i][k], b = P[i][k2], c = P[i + 1][k], d = P[i + 1][k2], z0 = S[i].z, z1 = S[i + 1].z, B = buf[matOf(k, S[i], S[i + 1])];
    push(B, a[0], a[1], z0); push(B, c[0], c[1], z1); push(B, b[0], b[1], z0); push(B, b[0], b[1], z0); push(B, c[0], c[1], z1); push(B, d[0], d[1], z1);
  }
  if (caps) for (const [j, f] of [[0, 1], [S.length - 1, -1]]) {
    const pts = P[j], z = S[j].z, cx = 0, cy = pts.reduce((s, p) => s + p[1], 0) / n;
    for (let k = 0; k < n; k++) { const p = pts[k], q = pts[(k + 1) % n]; if (f > 0) { push(buf[0], cx, cy, z); push(buf[0], p[0], p[1], z); push(buf[0], q[0], q[1], z); } else { push(buf[0], cx, cy, z); push(buf[0], q[0], q[1], z); push(buf[0], p[0], p[1], z); } }
  }
  for (let m = 0; m < mats.length; m++) {
    if (!buf[m].length) continue;
    let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(buf[m], 3)); g = toCreasedNormals(g, 0.6);
    const mesh = new THREE.Mesh(g, mats[m]); mesh.castShadow = true; parent.add(mesh);
  }
  return S;
}
// the body slice closest to z (for putting doors, mirrors, lights on the body)
const at = (S, z) => S.reduce((a, q) => (Math.abs(q.z - z) < Math.abs(a.z - z) ? q : a), S[0]);
// details that make it look real
function seam(C, S, z) { const q = at(S, z); for (const s of [-1, 1]) bx(C.body, 0.012, q.s - q.b - 0.1, 0.025, s * ((q.w + q.wb) / 2 + 0.006), (q.s + q.b) / 2 + 0.04, z, M.dark); }
function handle(C, S, z) { const q = at(S, z); for (const s of [-1, 1]) bx(C.body, 0.04, 0.05, 0.2, s * (q.w + 0.01), q.s - 0.12, z, M.chrome); }
function pillar(C, S, z, mat, wide = 0.12) {
  const q = at(S, z), len = Math.hypot(q.w - q.wt, q.t - q.s), a = Math.atan2(q.w - q.wt, q.t - q.s);
  for (const s of [-1, 1]) bx(C.body, 0.03, len, wide, s * ((q.w + q.wt) / 2 + 0.012), (q.s + q.t) / 2, z, mat || C.paint, 0, 0, s * a);
}
function mirror(C, S, z, big) { const q = at(S, z); for (const s of [-1, 1]) { bx(C.body, 0.06, big ? 0.3 : 0.15, big ? 0.32 : 0.22, s * (q.w + (big ? 0.2 : 0.12)), q.s + (big ? 0.14 : 0.08), z, M.dark); bx(C.body, big ? 0.2 : 0.12, 0.04, 0.05, s * (q.w + 0.06), q.s + 0.04, z + 0.04, M.dark); } }
function flare(C, S, zw, r, mat, thick = 0.06) {
  const q = at(S, zw), R = r + 0.09;
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.TorusGeometry(R, thick, 6, 20, Math.PI), mat || M.trim); f.rotation.y = Math.PI / 2; f.position.set(s * (q.wb + 0.01), r, zw); f.scale.set(1, 1, 1.5); C.body.add(f); }
}
function backGlass(C, S, top = 0.05) { const q = S[S.length - 1], h = q.t - q.s - top - 0.06; bx(C.body, q.wt * 2 - 0.12, h, 0.03, 0, q.s + 0.04 + h / 2, q.z - 0.012, M.glass); }
function truckGrille(C, S, o) { // a big pickup grille: chrome frame, dark mesh, chrome bars
  const z = S[0].z + 0.012, y = o.y, gw = o.w, gh = o.h;
  bx(C.body, gw + 0.1, gh + 0.1, 0.05, 0, y - gh / 2 - 0.05, z, M.chrome); bx(C.body, gw, gh, 0.06, 0, y - gh / 2, z + 0.005, M.dark);
  for (let i = 1; i < (o.bars ?? 3); i++) bx(C.body, gw, 0.04, 0.07, 0, y - gh + (i * gh) / (o.bars ?? 3) - 0.02, z + 0.01, M.chrome);
  if (o.cross) bx(C.body, 0.08, gh, 0.07, 0, y - gh / 2, z + 0.01, M.chrome);
}

// a rounded molded part (quad fenders, a buggy's nose, a seat): its top height goes through tops = [[z, y], ...] front -> back
function pod(C, o, mat) {
  const zs = []; for (let z = o.zf; z > o.zb; z -= 0.06) zs.push(z); zs.push(o.zb);
  const lt = (z) => { const T = o.tops; for (let i = 0; i < T.length - 1; i++) if (z <= T[i][0] && z >= T[i + 1][0]) return T[i][1] + (T[i + 1][1] - T[i][1]) * ((T[i][0] - z) / (T[i][0] - T[i + 1][0] || 1)); return T[z > T[0][0] ? 0 : T.length - 1][1]; };
  const S = zs.map((z) => { const e = Math.min(1, Math.min(o.zf - z, z - o.zb) / (o.round ?? 0.15)), end = Math.sqrt(Math.max(0.05, e)); const t = lt(z); return { z, t, b: o.b + (1 - end) * (t - o.b) * 0.35, w: o.w * (0.75 + 0.25 * end) }; });
  return loft(C.body, S, (q) => { const h = q.t - q.b, r = Math.min(0.08, h * 0.45), wt = q.w * (o.top ?? 0.82);
    return [[q.w * 0.92 - 0.03, q.b], [q.w * 0.92, q.b + 0.03], [q.w, q.b + h * 0.5], [wt, q.t - r], [wt - r, q.t], [-(wt - r), q.t], [-wt, q.t - r], [-q.w, q.b + h * 0.5], [-q.w * 0.92, q.b + 0.03], [-(q.w * 0.92 - 0.03), q.b]]; },
  (k) => (k === 9 ? 1 : 0), [mat || C.paint, M.dark], true);
}

// a sport side-by-side (UTV): molded hood + fenders, bucket seats, half doors, a roll cage with a roof, a cargo box,
// LED headlights, long-travel A-arms with coil-over shocks, 30-inch tires on black wheels. four = the 4-door / 4-seat one
function utv(C, four) {
  const b = C.body, P = C.paint, F = four ? 0.45 : 0; // (the 4-door is 0.9 m longer: front half moves forward, back half moves back)
  C.len = 3.5 + 2 * F; C.wid = 1.8; C.seat.set(0.36, 0.6, -0.12 + F); C.hitch.set(0, 0.5, -1.82 - F); C.hood = null;
  bx(b, 1.0, 0.16, 2.9 + 2 * F, 0, 0.48, 0, M.dark); bx(b, 1.42, 0.06, 1.35 + 2 * F, 0, 0.6, -0.1, M.dark); // chassis + floor
  pod(C, { zf: 1.78 + F, zb: 0.5 + F, w: 0.8, b: 0.6, tops: [[1.78 + F, 0.74], [1.55 + F, 0.94], [0.95 + F, 1.04], [0.5 + F, 1.1]], round: 0.28, top: 0.86 }); // hood + front fenders
  pod(C, { zf: -0.72 - F, zb: -1.68 - F, w: 0.8, b: 0.6, tops: [[-0.72 - F, 0.98], [-1.05 - F, 1.02], [-1.68 - F, 0.94]], round: 0.16, top: 0.92 }); // rear fenders
  // cargo box
  const cz = -1.22 - F;
  bx(b, 1.1, 0.05, 0.78, 0, 1.03, cz, M.dark); for (const s of [-1, 1]) bx(b, 0.05, 0.24, 0.78, s * 0.55, 1.16, cz, M.dark); bx(b, 1.1, 0.24, 0.05, 0, 1.16, cz - 0.38, M.dark); bx(b, 1.1, 0.24, 0.05, 0, 1.16, cz + 0.38, M.dark);
  // cockpit: dash, steering wheel, bucket seats (2 or 4), a center console, half doors
  bx(b, 1.36, 0.26, 0.28, 0, 1.0, 0.56 + F, M.dark);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), M.dark); sw.position.set(0.36, 1.12, 0.36 + F); sw.rotation.x = -0.9; b.add(sw); tube(b, V3(0.36, 1.0, 0.5 + F), V3(0.36, 1.12, 0.36 + F), 0.03, M.dark);
  const rows = four ? [[F, 0], [F - 1.0, 0.08]] : [[0, 0]];
  for (const [z0, up] of rows) for (const x of [-0.36, 0.36]) { bx(b, 0.46, 0.14, 0.5, x, 0.72 + up, -0.18 + z0, M.seat); bx(b, 0.46, 0.66, 0.12, x, 1.05 + up, -0.46 + z0, M.seat, 0.15); bx(b, 0.5, 0.12, 0.14, x, 1.4 + up, -0.52 + z0, M.seat, 0.15); }
  bx(b, 0.2, 0.26, 0.8 + 2 * F, 0, 0.76, 0.0, M.dark);
  if (four) bx(b, 1.36, 0.5, 0.06, 0, 1.0, F - 0.62, M.dark); // (a grab bar wall behind the front seats)
  const doors = four ? [[0.33, 0.85], [-0.67, 0.8]] : [[-0.12, 0.95]];
  for (const [dz, dl] of doors) for (const s of [-1, 1]) { bx(b, 0.05, 0.42, dl, s * 0.8, 0.86, dz, P); bx(b, 0.04, 0.3, dl * 0.74, s * 0.775, 0.84, dz, M.dark); }
  // roll cage + roof
  const zf = 0.18 + F, zr = four ? -1.2 : -0.62;
  for (const s of [-1, 1]) {
    tube(b, V3(s * 0.74, 1.05, 0.55 + F), V3(s * 0.66, 1.88, zf), 0.04, M.dark); tube(b, V3(s * 0.66, 1.88, zf), V3(s * 0.66, 1.88, zr), 0.04, M.dark);
    tube(b, V3(s * 0.66, 1.88, zr), V3(s * 0.76, 0.98, zr - 0.16), 0.04, M.dark); tube(b, V3(s * 0.7, 1.4, zr - 0.08), V3(0, 1.05, zr - 0.12), 0.03, M.dark);
    if (four) tube(b, V3(s * 0.66, 1.88, F - 0.6), V3(s * 0.78, 0.98, F - 0.66), 0.04, M.dark); // the middle (B-pillar) hoop
  }
  tube(b, V3(-0.66, 1.88, zf), V3(0.66, 1.88, zf), 0.04, M.dark); tube(b, V3(-0.66, 1.88, zr), V3(0.66, 1.88, zr), 0.04, M.dark);
  if (four) tube(b, V3(-0.66, 1.88, F - 0.6), V3(0.66, 1.88, F - 0.6), 0.04, M.dark);
  bx(b, 1.36, 0.035, zf - zr + 0.06, 0, 1.91, (zf + zr) / 2, M.dark); // roof
  bx(b, 1.0, 0.08, 0.1, 0, 1.9, zf + 0.06, M.dark); bx(b, 0.96, 0.05, 0.03, 0, 1.9, zf + 0.12, M.light); // roof light bar
  // front: grille, mean LED headlights, a tube bumper
  bx(b, 0.9, 0.22, 0.05, 0, 0.8, 1.76 + F, M.dark);
  for (const s of [-1, 1]) { bx(b, 0.3, 0.05, 0.06, s * 0.45, 0.92, 1.66 + F, M.light, 0, -s * 0.35); bx(b, 0.16, 0.04, 0.05, s * 0.6, 0.86, 1.6 + F, M.light, 0, -s * 0.5); bx(b, 0.12, 0.08, 0.05, s * 0.68, 0.95, -1.69 - F, M.tail); }
  tube(b, V3(-0.55, 0.62, 1.9 + F), V3(0.55, 0.62, 1.9 + F), 0.04, M.dark); for (const s of [-1, 1]) tube(b, V3(s * 0.55, 0.62, 1.9 + F), V3(s * 0.45, 0.55, 1.6 + F), 0.04, M.dark);
  // long-travel suspension: A-arms + coil-over shocks at every wheel
  for (const z of [1.18 + F, -1.18 - F]) for (const s of [-1, 1]) {
    tube(b, V3(s * 0.42, 0.46, z + 0.18), V3(s * 0.7, 0.36, z), 0.03, M.trim); tube(b, V3(s * 0.42, 0.46, z - 0.18), V3(s * 0.7, 0.36, z), 0.03, M.trim);
    const zi = z - Math.sign(z) * 0.12;
    tube(b, V3(s * 0.4, 1.0, zi), V3(s * 0.68, 0.44, z), 0.045, M.fork); tube(b, V3(s * 0.45, 0.88, zi + (z - zi) * 0.2), V3(s * 0.6, 0.6, zi + (z - zi) * 0.7), 0.06, M.red);
  }
  C.pipes.push(V3(0.35, 0.78, -1.7 - F));
  for (const [x, z, f] of [[0.82, 1.18 + F, 1], [-0.82, 1.18 + F, 1], [0.82, -1.18 - F, 0], [-0.82, -1.18 - F, 0]]) wheel(C, x, z, 0.36, 0.3, f);
}

const BUILD = {
  pickup(C) {
    // an old square-body pickup: flat sides, a big chrome grille + bumpers, a tall cab... and rust
    const b = C.body, P = C.paint;
    C.len = 5.2; C.wid = 2.1; C.seat.set(0.42, 0.95, 0.3); C.hitch.set(0, 0.62, -2.62); C.hood = V3(0, 1.47, 1.75);
    bx(b, 1.5, 0.24, 4.9, 0, 0.5, 0, M.dark); // frame
    const S = shell(C, { zf: 2.6, zb: -0.38, w: 1.0, b: 0.62, s: 1.4, hood: 1.44, cowl: 1.48, roof: 2.04, ws: 0.95, wt: 0.66, rb: -0.28, wheels: [[1.6, 0.52]], nose: 0.1, drop: 0.04, roofW: 0.9, hoodW: 0.98, taper: 0.03 });
    bedShell(C, { zf: -0.42, zb: -2.56, w: 1.0, b: 0.62, rail: 1.4, floor: 0.72, wheels: [[-1.55, 0.52]] });
    bx(b, 1.96, 0.76, 0.07, 0, 1.02, -2.555, P); bx(b, 1.82, 0.36, 0.06, 0, 1.2, -0.46, P); // tailgate + bed front
    backGlass(C, S, 0.08); seam(C, S, 0.88); seam(C, S, -0.32); handle(C, S, -0.14);
    for (const s of [-1, 1]) { const q = at(S, 0.82); bx(b, 0.06, 0.22, 0.18, s * (q.w + 0.13), q.s + 0.14, 0.82, M.chrome); bx(b, 0.14, 0.03, 0.03, s * (q.w + 0.06), q.s + 0.05, 0.84, M.chrome); }
    truckGrille(C, S, { y: 1.36, w: 1.66, h: 0.46, bars: 2, cross: true });
    for (const s of [-1, 1]) { bx(b, 0.24, 0.22, 0.05, s * 0.68, 1.13, 2.625, M.light); bx(b, 0.12, 0.36, 0.06, s * 0.95, 1.05, -2.57, M.tail); }
    bx(b, 2.1, 0.24, 0.22, 0, 0.72, 2.68, M.chrome); bx(b, 2.06, 0.22, 0.2, 0, 0.68, -2.64, M.chrome);
    // rust spots (Mud & Chrome can scrub them off)
    C.hasRust = true;
    for (const [z, w0] of [[2.0, 0.45], [1.25, 0.35]]) bx(b, w0, w0 * 0.6, 0.02, 0.5 - w0, at(S, z).t + 0.006, z, C.rustMat, -Math.PI / 2);
    for (const [z, y, s, w0] of [[0.45, 0.95, -1, 0.32], [-1.95, 0.92, 1, 0.45]]) bx(b, w0, w0 * 0.6, 0.02, s * 1.012, y, z, C.rustMat, 0, Math.PI / 2);
    bx(b, 0.16, 0.16, 0.3, 0, 0.6, -2.72, M.chrome);
    C.pipes.push(V3(-0.7, 0.55, -2.55));
    for (const [x, z, f] of [[0.84, 1.6, 1], [-0.84, 1.6, 1], [0.84, -1.55, 0], [-0.84, -1.55, 0]]) wheel(C, x, z, 0.46, 0.34, f);
  },
  bike(C) {
    const b = C.body, P = C.paint;
    C.len = 2.1; C.wid = 0.8; C.seat.set(0, 0.92, -0.2); C.hitch = null; C.hood = null;
    if (BIKE) return realBike(C, 1); // (no add-on exhaust: the bike has its own)
    // the fork + handlebars turn with the front wheel (a group pivoting on the steering head)
    const fork = new THREE.Group(); fork.position.set(0, 0, 0.62); b.add(fork); C.forks = [fork];
    tube(fork, V3(0, 0.45, 0.13), V3(0, 1.15, -0.12), 0.05, M.chrome);
    tube(b, V3(0, 0.55, -0.1), V3(0, 1.05, 0.45), 0.06, M.trim); tube(b, V3(0, 0.55, -0.1), V3(0, 0.45, -0.75), 0.05, M.trim);
    bx(b, 0.36, 0.3, 0.62, 0, 1.08, 0.2, P); bx(b, 0.3, 0.12, 0.85, 0, 1.0, -0.35, M.seat);
    bx(b, 0.26, 0.08, 0.5, 0, 0.98, 0.8, P, 0.4); bx(b, 0.26, 0.08, 0.6, 0, 1.0, -0.85, P, -0.3); // fenders
    bx(b, 0.32, 0.34, 0.24, 0, 0.6, 0.1, M.trim);
    tube(fork, V3(-0.38, 1.2, -0.12), V3(0.38, 1.2, -0.12), 0.03, M.trim);
    bx(fork, 0.42, 0.34, 0.04, 0, 1.15, 0.13, M.white);
    wheel(C, 0, 0.75, 0.42, 0.16, 1, { bike: true }); wheel(C, 0, -0.75, 0.42, 0.2, 0, { bike: true });
  },
  jeep(C) {
    // an open-top 4x4: a flat tub body with round headlights, fender flares, a roll cage, a snorkel and a light bar
    const b = C.body, P = C.paint;
    C.len = 4.4; C.wid = 2.2; C.seat.set(0.45, 1.15, -0.1); C.hitch.set(0, 0.75, -2.25); C.hood = V3(0, 1.67, 1.35);
    bx(b, 1.6, 0.3, 4.0, 0, 0.8, 0, M.dark);
    const S = shell(C, { zf: 2.1, zb: -2.1, w: 0.98, b: 0.82, s: 1.58, hood: 1.64, cowl: 1.66, roof: 1.66, ws: -1.9, wt: -1.95, rb: -2.0, wheels: [[1.35, 0.64], [-1.35, 0.64]], nose: 0.12, drop: 0.05, roofW: 0.94, hoodW: 0.94, taper: 0.03 });
    flare(C, S, 1.35, 0.64, M.trim, 0.09); flare(C, S, -1.35, 0.64, M.trim, 0.09); seam(C, S, 0.55); seam(C, S, -0.7);
    bx(b, 1.7, 0.05, 2.3, 0, 1.68, -0.75, M.seat); for (const x of [-0.45, 0.45]) bx(b, 0.55, 0.5, 0.5, x, 1.9, -0.2, M.seat);
    bx(b, 1.85, 0.7, 0.05, 0, 2.02, 0.6, M.glass, -0.25); bx(b, 1.92, 0.08, 0.1, 0, 2.36, 0.52, P); for (const s of [-1, 1]) bx(b, 0.06, 0.74, 0.08, s * 0.94, 2.0, 0.6, P, -0.25);
    for (const s of [-1, 1]) { tube(b, V3(s * 0.88, 1.66, 0.55), V3(s * 0.85, 2.5, 0.2), 0.05, M.dark); tube(b, V3(s * 0.85, 2.5, 0.2), V3(s * 0.85, 2.5, -1.6), 0.05, M.dark); tube(b, V3(s * 0.85, 2.5, -1.6), V3(s * 0.88, 1.66, -1.8), 0.05, M.dark); }
    tube(b, V3(-0.85, 2.5, 0.2), V3(0.85, 2.5, 0.2), 0.05, M.dark); tube(b, V3(-0.85, 2.5, -1.6), V3(0.85, 2.5, -1.6), 0.05, M.dark);
    bx(b, 1.4, 0.16, 0.18, 0, 2.6, 0.2, M.dark); for (let i = 0; i < 5; i++) bx(b, 0.2, 0.1, 0.04, -0.56 + i * 0.28, 2.6, 0.3, M.light);
    bx(b, 2.0, 0.28, 0.3, 0, 0.92, 2.18, M.dark); bx(b, 1.2, 0.46, 0.04, 0, 1.3, 2.105, M.dark); for (const s of [-1, 1]) cy(b, 0.17, 0.06, s * 0.68, 1.32, 2.1, M.light, 14, Math.PI / 2);
    for (let i = 0; i < 6; i++) bx(b, 0.06, 0.4, 0.05, -0.4 + i * 0.16, 1.3, 2.12, P);
    bx(b, 2.0, 0.28, 0.26, 0, 0.92, -2.16, M.dark); for (const s of [-1, 1]) bx(b, 0.16, 0.22, 0.05, s * 0.8, 1.32, -2.11, M.tail);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), M.tire); spare.rotation.x = Math.PI / 2; spare.position.set(0, 1.55, -2.28); b.add(spare);
    tube(b, V3(-1.0, 1.5, 1.0), V3(-1.0, 2.5, 0.75), 0.07, M.dark); // snorkel
    C.pipes.push(V3(0.75, 0.75, -2.15));
    for (const [x, z, f] of [[1.0, 1.35, 1], [-1.0, 1.35, 1], [1.0, -1.35, 0], [-1.0, -1.35, 0]]) wheel(C, x, z, 0.56, 0.42, f);
  },
  buggy(C) {
    const b = C.body, P = C.paint;
    C.len = 3.8; C.wid = 2.1; C.seat.set(0, 0.85, -0.15); C.hitch.set(0, 0.55, -1.95); C.hood = null;
    bx(b, 1.2, 0.2, 3.2, 0, 0.6, 0, M.dark);
    pod(C, { zf: 1.95, zb: 0.55, w: 0.68, b: 0.62, tops: [[1.95, 0.72], [1.6, 0.92], [0.9, 1.05], [0.55, 1.08]], round: 0.3 }); // fiberglass nose
    pod(C, { zf: -0.9, zb: -1.85, w: 0.82, b: 0.7, tops: [[-0.9, 1.05], [-1.2, 1.2], [-1.85, 1.1]], round: 0.2 }); // engine cover
    bx(b, 0.6, 0.6, 0.5, 0, 1.0, -0.35, M.seat); bx(b, 0.6, 0.12, 0.6, 0, 0.72, 0, M.seat);
    const cage = [[V3(-0.65, 0.7, 0.75), V3(-0.55, 1.95, 0.1)], [V3(0.65, 0.7, 0.75), V3(0.55, 1.95, 0.1)], [V3(-0.55, 1.95, 0.1), V3(-0.6, 1.9, -0.8)], [V3(0.55, 1.95, 0.1), V3(0.6, 1.9, -0.8)], [V3(-0.6, 1.9, -0.8), V3(-0.7, 0.75, -1.2)], [V3(0.6, 1.9, -0.8), V3(0.7, 0.75, -1.2)], [V3(-0.55, 1.95, 0.1), V3(0.55, 1.95, 0.1)], [V3(-0.6, 1.9, -0.8), V3(0.6, 1.9, -0.8)], [V3(-0.65, 0.7, 0.75), V3(-0.4, 0.6, 1.8)], [V3(0.65, 0.7, 0.75), V3(0.4, 0.6, 1.8)]];
    for (const [a, c] of cage) tube(b, a, c, 0.05, M.trim);
    bx(b, 0.8, 0.5, 0.6, 0, 1.0, -1.65, M.trim); cy(b, 0.1, 0.5, 0.25, 1.3, -1.7, M.chrome); cy(b, 0.1, 0.5, -0.25, 1.3, -1.7, M.chrome);
    tube(b, V3(0.6, 1.9, -0.8), V3(0.7, 3.4, -1.0), 0.015, M.trim); const flag = bx(b, 0.02, 0.35, 0.5, 0.7, 3.25, -1.25, M.tail); flag.name = "flag";
    for (const s of [-1, 1]) cy(b, 0.13, 0.05, s * 0.4, 0.9, 1.85, M.light, 10, Math.PI / 2);
    C.pipes.push(V3(0.35, 0.9, -1.95), V3(-0.35, 0.9, -1.95));
    for (const [x, z, f, r] of [[0.98, 1.3, 1, 0.46], [-0.98, 1.3, 1, 0.46], [1.0, -1.25, 0, 0.54], [-1.0, -1.25, 0, 0.54]]) wheel(C, x, z, r, f ? 0.32 : 0.46, f);
  },
  sports(C) {
    // a low sports car: pointy nose, a long hood, a bubble roof, side intakes, a rear wing
    const b = C.body, P = C.paint;
    C.len = 4.5; C.wid = 2.0; C.seat.set(0.4, 0.12, -0.25); C.hitch = null; C.hood = V3(0, 0.78, 1.35);
    const S = shell(C, { zf: 2.28, zb: -2.26, w: 0.98, b: 0.3, s: 0.7, hood: 0.64, cowl: 0.8, roof: 1.17, ws: 0.98, wt: 0.22, rb: -0.62, rg: -1.6, deck: 0.9, wheels: [[1.42, 0.42], [-1.42, 0.42]], nose: 0.55, drop: 0.18, roofW: 0.7, hoodW: 0.9, taper: 0.12 });
    seam(C, S, 0.9); seam(C, S, -0.55); handle(C, S, -0.4); mirror(C, S, 0.78);
    for (const s of [-1, 1]) {
      const q = at(S, -0.95); bx(b, 0.03, 0.2, 0.55, s * (q.w + 0.005), 0.5, -0.95, M.dark); // side intakes
      bx(b, 0.42, 0.06, 0.18, s * 0.6, 0.55, 2.16, M.light, -0.3); bx(b, 0.5, 0.07, 0.05, s * 0.55, 0.82, -2.27, M.tail);
    }
    bx(b, 1.0, 0.12, 0.05, 0, 0.4, 2.29, M.dark); bx(b, 1.6, 0.16, 0.2, 0, 0.36, -2.22, M.dark);
    tube(b, V3(-0.6, 0.9, -2.0), V3(-0.6, 1.2, -2.1), 0.04, M.dark); tube(b, V3(0.6, 0.9, -2.0), V3(0.6, 1.2, -2.1), 0.04, M.dark);
    bx(b, 1.9, 0.05, 0.42, 0, 1.22, -2.12, P, 0.08); for (const s of [-1, 1]) bx(b, 0.04, 0.22, 0.45, s * 0.95, 1.16, -2.12, M.dark);
    C.pipes.push(V3(0.35, 0.38, -2.25), V3(-0.35, 0.38, -2.25));
    for (const [x, z, f] of [[0.84, 1.42, 1], [-0.84, 1.42, 1], [0.84, -1.42, 0], [-0.84, -1.42, 0]]) wheel(C, x, z, 0.38, 0.32, f);
  },
  // a drift coupe: a long hood, a small greenhouse, wide fender flares, a front lip, a ducktail wing, big single exhaust
  drift(C) {
    const b = C.body, P = C.paint;
    C.len = 4.4; C.wid = 1.95; C.seat.set(0.38, 0.16, -0.3); C.hitch = null; C.hood = V3(0, 0.82, 1.3);
    const S = shell(C, { zf: 2.2, zb: -2.18, w: 0.92, b: 0.3, s: 0.72, hood: 0.7, cowl: 0.84, roof: 1.27, ws: 0.95, wt: 0.3, rb: -0.7, rg: -1.6, deck: 0.92, wheels: [[1.32, 0.4], [-1.32, 0.4]], nose: 0.5, drop: 0.16, roofW: 0.72, hoodW: 0.86, taper: 0.1 });
    seam(C, S, 0.85); seam(C, S, -0.6); handle(C, S, -0.45); mirror(C, S, 0.8);
    flare(C, S, 1.32, 0.4, M.dark, 0.08); flare(C, S, -1.32, 0.4, M.dark, 0.1);
    for (const s of [-1, 1]) {
      bx(b, 0.36, 0.08, 0.12, s * 0.58, 0.66, 2.12, M.light, -0.2); bx(b, 0.36, 0.03, 0.14, s * 0.58, 0.72, 2.08, M.dark, -0.2); // slim headlights + "eyelids"
      bx(b, 0.46, 0.09, 0.05, s * 0.52, 0.8, -2.19, M.tail); // taillights
      bx(b, 0.04, 0.1, 2.2, s * 0.94, 0.36, 0, M.dark); // side skirts
    }
    bx(b, 1.7, 0.05, 0.18, 0, 0.29, 2.22, M.dark); // front lip
    bx(b, 0.8, 0.12, 0.04, 0, 0.5, 2.21, M.dark); // grille
    bx(b, 1.6, 0.16, 0.18, 0, 0.36, -2.18, M.dark); // rear bumper
    for (const s of [-1, 1]) tube(b, V3(s * 0.55, 0.92, -1.95), V3(s * 0.55, 1.12, -2.04), 0.035, M.dark);
    bx(b, 1.7, 0.05, 0.36, 0, 1.14, -2.05, M.dark, 0.1); for (const s of [-1, 1]) bx(b, 0.04, 0.2, 0.4, s * 0.85, 1.1, -2.05, M.dark); // the wing
    bx(b, 0.12, 0.05, 0.9, 0.2, 1.285, -0.2, M.dark); // a roof vent stripe
    C.pipes.push(V3(-0.5, 0.36, -2.2));
    for (const [x, z, f] of [[0.84, 1.32, 1], [-0.84, 1.32, 1], [0.86, -1.32, 0], [-0.86, -1.32, 0]]) wheel(C, x, z, 0.36, 0.3, f);
  },
  hauler(C) {
    // a big semi truck: long hood, a tall sleeper cab, chrome stacks + tanks
    const b = C.body, P = C.paint;
    C.len = 7.6; C.wid = 2.5; C.seat.set(0.55, 1.75, 1.9); C.hitch.set(0, 1.05, -2.9); C.hood = V3(0, 2.15, 3.2);
    bx(b, 1.6, 0.4, 7.0, 0, 0.95, -0.1, M.dark);
    const S = shell(C, { zf: 3.9, zb: 0.0, w: 1.2, b: 0.95, s: 2.15, hood: 2.1, cowl: 2.3, roof: 3.32, ws: 2.45, wt: 2.2, rb: 0.1, wheels: [[3.0, 0.68]], nose: 0.3, drop: 0.12, roofW: 1.1, hoodW: 1.1, taper: 0.06 });
    seam(C, S, 2.3); seam(C, S, 1.0); handle(C, S, 1.15); mirror(C, S, 2.35, true); flare(C, S, 3.0, 0.68, M.chrome, 0.05);
    bx(b, 1.5, 0.9, 0.06, 0, 1.6, 3.91, M.chrome); for (let i = 0; i < 6; i++) bx(b, 1.4, 0.04, 0.08, 0, 1.25 + i * 0.14, 3.93, M.dark);
    bx(b, 2.5, 0.35, 0.3, 0, 1.0, 3.98, M.chrome);
    for (const s of [-1, 1]) { bx(b, 0.32, 0.22, 0.05, s * 0.88, 1.62, 3.88, M.light); cy(b, 0.12, 3.2, s * 1.3, 2.9, -0.15, M.chrome, 8); cy(b, 0.3, 1.3, s * 1.32, 0.78, 1.2, M.chrome, 14, Math.PI / 2); }
    bx(b, 2.2, 0.3, 3.2, 0, 1.2, -1.6, M.trim); cy(b, 0.7, 0.12, 0, 1.35, -1.4, M.dark, 16);
    for (const s of [-1, 1]) { bx(b, 0.3, 0.2, 0.06, s * 1.05, 1.0, -3.2, M.tail); bx(b, 0.7, 0.6, 1.9, s * 1.1, 1.2, -1.8, M.dark); }
    C.pipes.push(V3(1.3, 4.5, -0.15), V3(-1.3, 4.5, -0.15));
    for (const [x, z, f] of [[1.08, 3.0, 1], [-1.08, 3.0, 1], [1.08, -1.2, 0], [-1.08, -1.2, 0], [1.08, -2.45, 0], [-1.08, -2.45, 0]]) wheel(C, x, z, 0.6, 0.46, f);
  },
  monster(C) {
    const b = C.body, P = C.paint;
    C.len = 5.4; C.wid = 3.2; C.seat.set(0.45, 2.35, 0.2); C.hitch.set(0, 1.2, -2.7); C.hood = V3(0, 2.75, 1.6);
    bx(b, 1.6, 0.4, 4.6, 0, 1.25, 0, M.dark);
    for (const z of [1.55, -1.55]) { bx(b, 2.4, 0.18, 0.3, 0, 1.15, z, M.trim); for (const s of [-1, 1]) { tube(b, V3(s * 0.7, 1.2, z + 0.2), V3(s * 1.0, 2.2, z + 0.1), 0.09, M.chrome); tube(b, V3(s * 0.7, 1.2, z - 0.2), V3(s * 1.0, 2.2, z - 0.1), 0.09, M.chrome); } }
    const S = shell(C, { zf: 2.42, zb: -0.4, w: 1.1, b: 2.0, s: 2.72, hood: 2.78, cowl: 2.84, roof: 3.45, ws: 1.05, wt: 0.55, rb: -0.32, wheels: [], nose: 0.18, drop: 0.06, roofW: 0.98, hoodW: 1.05 });
    bedShell(C, { zf: -0.44, zb: -2.42, w: 1.1, b: 2.0, rail: 2.72, floor: 2.06, wheels: [] }); bx(b, 2.16, 0.72, 0.07, 0, 2.36, -2.415, P);
    backGlass(C, S); seam(C, S, 0.95); seam(C, S, -0.3); handle(C, S, -0.12); mirror(C, S, 0.9, true); truckGrille(C, S, { y: 2.74, w: 1.6, h: 0.5, bars: 3 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bx(b, 0.04, 0.22, 0.8 - i * 0.15, s * 1.11, 2.35 + (i % 2) * 0.12, 1.2 - i * 0.6, [M.tail, M.flame][i % 2]); // flame stripes
    bx(b, 2.3, 0.3, 0.3, 0, 2.1, 2.5, M.chrome); bx(b, 2.3, 0.3, 0.3, 0, 2.1, -2.5, M.chrome);
    for (const s of [-1, 1]) { bx(b, 0.3, 0.2, 0.05, s * 0.86, 2.55, 2.42, M.light); bx(b, 0.12, 0.4, 0.06, s * 1.06, 2.45, -2.42, M.tail); }
    bx(b, 1.6, 0.14, 0.2, 0, 3.52, 0.6, M.dark); for (let i = 0; i < 4; i++) bx(b, 0.24, 0.1, 0.04, -0.45 + i * 0.3, 3.52, 0.72, M.light);
    C.pipes.push(V3(0.8, 1.5, -2.5));
    for (const [x, z, f] of [[1.45, 1.6, 1], [-1.45, 1.6, 1], [1.45, -1.6, 0], [-1.45, -1.6, 0]]) wheel(C, x, z, 1.05, 0.85, f);
  },
  // a modern full-size crew cab pickup (real body shape: wheel arches, sloped windshield, four doors, chrome grille)
  crew(C) {
    // a modern full-size crew cab pickup: tall hood, big grille, four doors, tow mirrors, a real open bed
    const b = C.body, P = C.paint;
    C.len = 6.65; C.wid = 2.12; C.seat.set(0.45, 1.02, 0.1); C.hitch.set(0, 0.62, -3.76); C.hood = V3(0, 1.57, 2.1);
    bx(b, 1.5, 0.22, 6.3, 0, 0.5, -0.45, M.dark); // frame
    const S = shell(C, { zf: 3.0, zb: -1.44, w: 1.03, b: 0.62, s: 1.4, hood: 1.52, cowl: 1.58, roof: 2.04, ws: 1.18, wt: 0.4, rb: -1.32, wheels: [[1.92, 0.52]], nose: 0.2, drop: 0.06, roofW: 0.9, hoodW: 0.99, taper: 0.05 });
    bedShell(C, { zf: -1.48, zb: -3.62, w: 1.03, b: 0.62, rail: 1.42, floor: 0.74, wheels: [[-2.4, 0.52]] }); // (a 7 ft bed)
    bx(b, 2.02, 0.8, 0.07, 0, 1.02, -3.615, P); bx(b, 0.4, 0.05, 0.03, 0, 1.3, -3.655, M.dark); bx(b, 1.88, 0.32, 0.06, 0, 1.26, -1.5, P); // tailgate + bed front
    backGlass(C, S); pillar(C, S, -0.42, M.dark, 0.14); pillar(C, S, -1.36, P, 0.16);
    for (const z of [1.13, -0.42, -1.36]) seam(C, S, z); handle(C, S, -0.22); handle(C, S, -1.16); mirror(C, S, 1.02, true);
    flare(C, S, 1.92, 0.52, M.trim, 0.05); flare(C, S, -2.4, 0.52, M.trim, 0.05);
    truckGrille(C, S, { y: 1.44, w: 1.5, h: 0.6, bars: 3, cross: true });
    for (const s of [-1, 1]) {
      bx(b, 0.3, 0.18, 0.05, s * 0.84, 1.33, 2.99, M.light); bx(b, 0.32, 0.035, 0.06, s * 0.84, 1.22, 3.0, M.white); // headlights + LED strip
      bx(b, 0.16, 0.08, 0.05, s * 0.7, 0.72, 3.18, M.light); // fog lights
      bx(b, 0.1, 0.46, 0.06, s * 0.98, 1.17, -3.62, M.tail); bx(b, 0.2, 0.06, 2.6, s * 1.08, 0.6, -0.15, M.trim); // taillights, running boards
    }
    bx(b, 2.08, 0.3, 0.26, 0, 0.74, 3.06, M.chrome); bx(b, 1.7, 0.16, 0.22, 0, 0.52, 3.0, M.dark);
    bx(b, 2.08, 0.26, 0.24, 0, 0.68, -3.72, M.chrome); bx(b, 0.18, 0.18, 0.3, 0, 0.6, -3.86, M.dark); bx(b, 0.32, 0.05, 0.04, 0, 1.99, -1.46, M.tail);
    C.pipes.push(V3(-0.75, 0.52, -3.7));
    for (const [x, z, f] of [[0.86, 1.92, 1], [-0.86, 1.92, 1], [0.86, -2.4, 0], [-0.86, -2.4, 0]]) wheel(C, x, z, 0.46, 0.34, f);
  },
  // a boxy 80s V8 hatchback coupe (four little headlights, a slanted hatch, a lip spoiler)
  foxhatch(C) {
    // a boxy 80s V8 hatchback coupe (four little headlights, a slanted glass hatch, a lip spoiler)
    const b = C.body, P = C.paint;
    C.len = 4.6; C.wid = 1.9; C.seat.set(0.38, 0.2, -0.3); C.hitch = null; C.hood = V3(0, 0.9, 1.45);
    const S = shell(C, { zf: 2.3, zb: -2.28, w: 0.93, b: 0.36, s: 0.78, hood: 0.76, cowl: 0.86, roof: 1.3, ws: 0.86, wt: 0.05, rb: -0.78, rg: -2.0, deck: 0.98, wheels: [[1.38, 0.38], [-1.3, 0.38]], nose: 0.14, drop: 0.06, roofW: 0.78, hoodW: 0.9, taper: 0.04 });
    seam(C, S, 0.82); seam(C, S, -0.88); handle(C, S, -0.7); mirror(C, S, 0.72); pillar(C, S, -0.32, P, 0.1);
    for (const s of [-1, 1]) {
      const q = at(S, 0); bx(b, 0.02, 0.1, 3.6, s * ((q.w + q.wb) / 2 + 0.012), 0.52, 0, M.dark); // the black side stripe
      for (const x of [0.32, 0.6]) bx(b, 0.22, 0.12, 0.05, s * x, 0.64, 2.31, M.light); // four little headlights
      bx(b, 0.56, 0.16, 0.05, s * 0.52, 0.78, -2.29, M.tail);
    }
    bx(b, 0.5, 0.1, 0.05, 0, 0.66, 2.32, M.dark); bx(b, 1.86, 0.18, 0.2, 0, 0.36, 2.3, M.dark); bx(b, 1.86, 0.2, 0.18, 0, 0.38, -2.28, M.dark);
    bx(b, 1.5, 0.05, 0.3, 0, 1.0, -2.1, P, -0.15); for (let i = 0; i < 4; i++) bx(b, 0.9, 0.025, 0.05, 0, at(S, 1.05 - i * 0.12).t + 0.012, 1.05 - i * 0.12, M.dark);
    C.pipes.push(V3(0.55, 0.32, -2.3), V3(-0.55, 0.32, -2.3));
    for (const [x, z, f] of [[0.78, 1.38, 1], [-0.78, 1.38, 1], [0.78, -1.3, 0], [-0.78, -1.3, 0]]) wheel(C, x, z, 0.34, 0.26, f);
  },
  // a pit bike + a 125: the real dirt bike, smaller
  pitbike(C) { if (BIKE) return realBike(C, 0.72); BUILD.bike(C); },
  bike125(C) { if (BIKE) return realBike(C, 0.86); BUILD.bike(C); },
  bike125f(C) { if (XBIKE.b125 || BIKE) return realBike(C, 0.9, XBIKE.b125 || BIKE); BUILD.bike(C); },
  dual250(C) { if (XBIKE.b250 || BIKE) realBike(C, 0.97, XBIKE.b250 || BIKE); else BUILD.bike(C); if (C.realBike) streetKit250(C); else streetKit(C); },
  sport300(C) { sportBike(C, 1.2, false); },
  super1000(C) { sportBike(C, 1.27, true); },
  // a sport side-by-side (UTV): molded hood + fenders, two bucket seats, half doors, a roll cage with a roof,
  // a cargo box, LED headlights, long-travel A-arms with coil-over shocks, 30-inch tires on black wheels
  sxs(C) { utv(C, false); },
  sxs4(C) { utv(C, true); }, // the 4-door: longer, 4 seats, 4 doors, a longer cage
  atv(C) { quad(C, 1, 0.36); },
  sportquad(C) { quad(C, 0.95, 0.34, { sport: true }); },
  bigquad(C) { quad(C, 1.18, 0.44, { racks: true }); },
  bike450(C) {
    BUILD.bike(C);
    if (C.realBike) return;
    const b = C.body; // race number plates + a longer seat
    for (const s of [-1, 1]) bx(b, 0.04, 0.3, 0.42, s * 0.17, 0.98, -0.45, M.white);
    bx(b, 0.34, 0.05, 0.9, 0, 1.08, -0.3, M.dark);
  },
  minitruck(C) {
    // a little cab-over work truck: the cab sits right over the front wheels, a fold-down bed
    const b = C.body, P = C.paint;
    C.len = 3.6; C.wid = 1.5; C.seat.set(0.3, 0.72, 0.95); C.hitch.set(0, 0.45, -1.85); C.hood = null;
    bx(b, 1.2, 0.2, 3.4, 0, 0.42, 0, M.dark);
    const S = shell(C, { zf: 1.78, zb: 0.48, w: 0.74, b: 0.42, s: 1.12, hood: 1.15, cowl: 1.17, roof: 1.84, ws: 1.72, wt: 1.38, rb: 0.56, wheels: [[1.05, 0.34]], nose: 0.05, drop: 0.05, roofW: 0.68, hoodW: 0.72, taper: 0.03 });
    bedShell(C, { zf: 0.44, zb: -1.75, w: 0.74, b: 0.42, rail: 1.05, floor: 0.56, wheels: [[-1.0, 0.34]], well: 0.2 });
    bx(b, 1.44, 0.6, 0.06, 0, 0.75, -1.745, P); bx(b, 1.3, 0.22, 0.06, 0, 0.94, 0.4, P);
    backGlass(C, S, 0.06); seam(C, S, 1.6); seam(C, S, 0.6); handle(C, S, 0.7); mirror(C, S, 1.6);
    for (const s of [-1, 1]) { bx(b, 0.22, 0.14, 0.04, s * 0.5, 0.82, 1.79, M.light); bx(b, 0.14, 0.22, 0.05, s * 0.62, 0.85, -1.76, M.tail); }
    bx(b, 1.52, 0.16, 0.12, 0, 0.55, 1.82, M.chrome);
    C.pipes.push(V3(0.45, 0.4, -1.75));
    for (const [x, z, f] of [[0.6, 1.05, 1], [-0.6, 1.05, 1], [0.6, -1.0, 0], [-0.6, -1.0, 0]]) wheel(C, x, z, 0.3, 0.22, f);
  },
  ranch(C) {
    // a big crew cab dually: double back wheels under wide fenders
    const b = C.body, P = C.paint;
    C.len = 6.3; C.wid = 2.6; C.seat.set(0.45, 1.08, 0.45); C.hitch.set(0, 0.68, -3.25); C.hood = V3(0, 1.62, 2.3);
    bx(b, 1.6, 0.26, 6.0, 0, 0.62, 0, M.dark);
    const S = shell(C, { zf: 3.14, zb: -0.76, w: 1.04, b: 0.68, s: 1.46, hood: 1.58, cowl: 1.64, roof: 2.12, ws: 1.34, wt: 0.6, rb: -0.64, wheels: [[2.05, 0.56]], nose: 0.2, drop: 0.06, roofW: 0.92, hoodW: 1.0, taper: 0.05 });
    bedShell(C, { zf: -0.8, zb: -3.14, w: 1.04, b: 0.68, rail: 1.46, floor: 0.8, wheels: [[-1.95, 0.56]] });
    bx(b, 2.04, 0.78, 0.07, 0, 1.07, -3.135, P); bx(b, 1.9, 0.32, 0.06, 0, 1.3, -0.84, P);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.36, 20, 1, false, 0, Math.PI), P); f.rotation.z = Math.PI / 2; f.position.set(s * 1.2, 0.5, -1.95); b.add(f); } // wide back fenders
    backGlass(C, S); pillar(C, S, 0.3, M.dark, 0.14);
    for (const z of [1.32, 0.3, -0.7]) seam(C, S, z); handle(C, S, 0.48); handle(C, S, -0.52); mirror(C, S, 1.18, true); flare(C, S, 2.05, 0.56, M.trim, 0.05);
    truckGrille(C, S, { y: 1.5, w: 1.6, h: 0.66, bars: 4 });
    for (const s of [-1, 1]) { bx(b, 0.32, 0.22, 0.05, s * 0.86, 1.32, 3.13, M.light); bx(b, 0.1, 0.44, 0.06, s * 0.99, 1.2, -3.14, M.tail); bx(b, 0.2, 0.06, 2.8, s * 1.1, 0.66, 0.3, M.trim); }
    bx(b, 2.2, 0.3, 0.28, 0, 0.8, 3.2, M.chrome); bx(b, 2.2, 0.26, 0.24, 0, 0.76, -3.26, M.chrome);
    C.pipes.push(V3(-0.75, 0.6, -3.2));
    for (const [x, z, f] of [[0.9, 2.05, 1], [-0.9, 2.05, 1]]) wheel(C, x, z, 0.5, 0.36, f);
    for (const x of [0.86, -0.86, 1.2, -1.2]) wheel(C, x, -1.95, 0.5, 0.3, 0);
  },
  trailboss(C) {
    // a lifted 4x4: big tires poking out under fender flares, a steel bumper + bull bar, a roof light bar
    const b = C.body, P = C.paint;
    C.len = 5.7; C.wid = 2.5; C.seat.set(0.45, 1.6, 0.25); C.hitch.set(0, 1.0, -2.95); C.hood = V3(0, 2.07, 1.9);
    bx(b, 1.5, 0.3, 5.2, 0, 1.0, 0, M.dark); for (const z of [1.75, -1.65]) { bx(b, 1.9, 0.2, 0.25, 0, 0.75, z, M.trim); for (const s of [-1, 1]) tube(b, V3(s * 0.5, 0.8, z), V3(s * 0.45, 1.15, z + 0.25), 0.07, M.red); }
    const S = shell(C, { zf: 2.85, zb: -0.62, w: 1.03, b: 1.15, s: 1.92, hood: 2.0, cowl: 2.06, roof: 2.62, ws: 1.05, wt: 0.35, rb: -0.52, wheels: [[1.75, 0.74]], nose: 0.18, drop: 0.05, roofW: 0.9, hoodW: 0.98 });
    bedShell(C, { zf: -0.66, zb: -2.8, w: 1.03, b: 1.15, rail: 1.92, floor: 1.2, wheels: [[-1.65, 0.74]] });
    bx(b, 2.0, 0.78, 0.07, 0, 1.53, -2.795, P); bx(b, 1.88, 0.42, 0.06, 0, 1.71, -0.7, P);
    backGlass(C, S); seam(C, S, 0.95); seam(C, S, -0.3); handle(C, S, -0.1); mirror(C, S, 0.88, true);
    flare(C, S, 1.75, 0.74, M.dark, 0.09); flare(C, S, -1.65, 0.74, M.dark, 0.09);
    truckGrille(C, S, { y: 1.95, w: 1.5, h: 0.55, bars: 3 });
    tube(b, V3(-0.95, 1.2, 2.95), V3(-0.85, 2.1, 2.9), 0.06, M.dark); tube(b, V3(0.95, 1.2, 2.95), V3(0.85, 2.1, 2.9), 0.06, M.dark); tube(b, V3(-0.85, 2.1, 2.9), V3(0.85, 2.1, 2.9), 0.06, M.dark);
    bx(b, 2.3, 0.32, 0.3, 0, 1.3, 2.9, M.dark); bx(b, 2.2, 0.28, 0.26, 0, 1.3, -2.86, M.dark);
    bx(b, 1.8, 0.14, 0.2, 0, 2.7, 0.75, M.dark); for (let i = 0; i < 6; i++) bx(b, 0.22, 0.1, 0.04, -0.7 + i * 0.28, 2.7, 0.86, M.light);
    for (const s of [-1, 1]) { bx(b, 0.3, 0.2, 0.05, s * 0.8, 1.8, 2.855, M.light); bx(b, 0.1, 0.42, 0.06, s * 0.98, 1.72, -2.8, M.tail); }
    C.pipes.push(V3(0.75, 1.0, -2.85));
    for (const [x, z, f] of [[1.12, 1.75, 1], [-1.12, 1.75, 1], [1.12, -1.65, 0], [-1.12, -1.65, 0]]) wheel(C, x, z, 0.66, 0.5, f);
  },
  prerunner(C) {
    // a desert trophy truck: long sloped hood, wide fiberglass fenders, a cage out back with the spare
    const b = C.body, P = C.paint;
    C.len = 5.6; C.wid = 2.5; C.seat.set(0.4, 1.02, -0.2); C.hitch = null; C.hood = V3(0, 1.5, 1.7);
    bx(b, 1.4, 0.26, 4.8, 0, 0.85, 0, M.dark);
    const S = shell(C, { zf: 2.72, zb: -0.95, w: 1.0, b: 0.95, s: 1.5, hood: 1.42, cowl: 1.6, roof: 2.25, ws: 0.72, wt: 0.12, rb: -0.85, wheels: [[1.8, 0.66]], nose: 0.5, drop: 0.14, roofW: 0.84, hoodW: 0.95 });
    bedShell(C, { zf: -0.98, zb: -2.62, w: 1.0, b: 0.95, rail: 1.45, floor: 1.0, wheels: [[-1.75, 0.66]] });
    bx(b, 1.96, 0.46, 0.06, 0, 1.2, -2.615, P);
    flare(C, S, 1.8, 0.66, P, 0.13); flare(C, S, -1.75, 0.66, P, 0.13); backGlass(C, S); seam(C, S, 0.6); handle(C, S, -0.7);
    for (const s of [-1, 1]) { tube(b, V3(s * 0.8, 1.6, -1.0), V3(s * 0.8, 2.2, -1.9), 0.05, M.trim); tube(b, V3(s * 0.8, 2.2, -1.9), V3(s * 0.8, 1.45, -2.6), 0.05, M.trim); }
    tube(b, V3(-0.8, 2.2, -1.9), V3(0.8, 2.2, -1.9), 0.05, M.trim);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.36, 14), M.tire); spare.position.set(0, 1.4, -1.8); b.add(spare);
    bx(b, 1.6, 0.14, 0.2, 0, 2.32, 0.15, M.dark); for (let i = 0; i < 5; i++) bx(b, 0.22, 0.1, 0.04, -0.56 + i * 0.28, 2.32, 0.26, M.light);
    for (const s of [-1, 1]) { bx(b, 0.36, 0.12, 0.05, s * 0.6, 1.24, 2.7, M.light); bx(b, 0.2, 0.2, 0.06, s * 0.88, 1.3, -2.62, M.tail); const q = at(S, -0.2); bx(b, 0.02, 0.3, 0.9, s * (q.w + 0.012), 1.18, -0.2, M.white); }
    bx(b, 1.8, 0.2, 0.25, 0, 0.95, 2.75, M.dark);
    C.pipes.push(V3(0.3, 0.9, -2.62), V3(-0.3, 0.9, -2.62));
    for (const [x, z, f] of [[1.15, 1.8, 1], [-1.15, 1.8, 1], [1.15, -1.75, 0], [-1.15, -1.75, 0]]) wheel(C, x, z, 0.58, 0.44, f);
  },
  dumper(C) {
    // a big dump truck: a square work cab and a steel dump box
    const b = C.body, P = C.paint;
    C.len = 7.5; C.wid = 2.7; C.seat.set(0.55, 1.85, 2.2); C.hitch.set(0, 1.0, -3.6); C.hood = V3(0, 2.15, 3.2);
    bx(b, 1.6, 0.45, 7.0, 0, 1.0, 0, M.dark);
    const S = shell(C, { zf: 3.72, zb: 0.82, w: 1.25, b: 1.0, s: 2.2, hood: 2.1, cowl: 2.25, roof: 3.25, ws: 2.5, wt: 2.32, rb: 0.92, wheels: [[2.95, 0.7]], nose: 0.25, drop: 0.1, roofW: 1.16, hoodW: 1.14 });
    seam(C, S, 2.4); seam(C, S, 1.0); handle(C, S, 1.15); mirror(C, S, 2.4, true); flare(C, S, 2.95, 0.7, M.dark, 0.08); backGlass(C, S);
    bx(b, 1.6, 0.9, 0.06, 0, 1.65, 3.73, M.chrome); for (let i = 0; i < 5; i++) bx(b, 1.5, 0.04, 0.08, 0, 1.3 + i * 0.16, 3.75, M.dark); bx(b, 2.6, 0.35, 0.3, 0, 1.0, 3.8, M.dark);
    for (const s of [-1, 1]) { bx(b, 0.32, 0.22, 0.05, s * 1.0, 1.68, 3.7, M.light); cy(b, 0.11, 2.8, s * 1.32, 2.7, 0.65, M.chrome, 8); }
    bx(b, 2.6, 1.6, 4.0, 0, 2.15, -1.45, P2(C)); bx(b, 2.4, 0.1, 3.8, 0, 2.97, -1.45, M.dark);
    for (let z = -3.2; z <= 0.4; z += 0.9) for (const s of [-1, 1]) bx(b, 0.08, 1.5, 0.14, s * 1.32, 2.15, z, M.trim);
    bx(b, 2.6, 0.12, 1.0, 0, 3.36, 0.85, P2(C));
    for (const s of [-1, 1]) bx(b, 0.3, 0.2, 0.06, s * 1.1, 1.2, -3.5, M.tail);
    C.pipes.push(V3(1.32, 4.1, 0.65));
    for (const [x, z, f] of [[1.12, 2.95, 1], [-1.12, 2.95, 1], [1.12, -0.9, 0], [-1.12, -0.9, 0], [1.12, -2.3, 0], [-1.12, -2.3, 0]]) wheel(C, x, z, 0.62, 0.5, f);
  },
  swamp(C) {
    // a giant army-style 6x6: a tall square cab, a canvas-top box, a snorkel
    const b = C.body, P = C.paint;
    C.len = 6.8; C.wid = 3.0; C.seat.set(0.5, 2.3, 1.0); C.hitch.set(0, 1.3, -3.4); C.hood = V3(0, 2.6, 2.6);
    bx(b, 1.8, 0.5, 6.2, 0, 1.45, 0, M.dark);
    const S = shell(C, { zf: 3.34, zb: -0.45, w: 1.3, b: 1.5, s: 2.6, hood: 2.52, cowl: 2.62, roof: 3.62, ws: 1.62, wt: 1.3, rb: -0.35, wheels: [[2.15, 0.92], [0, 0.92]], nose: 0.22, drop: 0.08, roofW: 1.22, hoodW: 1.24, taper: 0.05 });
    seam(C, S, 1.5); seam(C, S, 0.0); handle(C, S, 0.15); mirror(C, S, 1.5, true); backGlass(C, S);
    bx(b, 2.6, 1.2, 3.0, 0, 2.15, -1.95, P); for (let i = 0; i < 4; i++) tube(b, V3(-1.3, 2.75, -0.6 - i * 0.9), V3(1.3, 2.75, -0.6 - i * 0.9), 0.04, M.dark);
    bx(b, 2.8, 0.4, 0.4, 0, 1.55, 3.42, M.dark); for (let i = 0; i < 5; i++) bx(b, 0.12, 0.6, 0.05, -0.6 + i * 0.3, 2.05, 3.35, M.dark);
    for (const s of [-1, 1]) { cy(b, 0.18, 0.06, s * 0.9, 2.3, 3.35, M.light, 12, Math.PI / 2); bx(b, 0.3, 0.2, 0.06, s * 1.15, 2.0, -3.46, M.tail); }
    tube(b, V3(-1.36, 2.2, 1.9), V3(-1.36, 3.9, 1.7), 0.09, M.dark); // snorkel
    C.pipes.push(V3(1.0, 1.4, -3.4));
    for (const [x, z, f] of [[1.32, 2.15, 1], [-1.32, 2.15, 1], [1.32, 0.0, 0], [-1.32, 0.0, 0], [1.32, -2.05, 0], [-1.32, -2.05, 0]]) wheel(C, x, z, 0.82, 0.62, f);
  },
  hyper(C) {
    // the supercar: super low, a wedge nose, glowing strips, a giant wing
    const b = C.body, P = C.paint;
    C.len = 4.7; C.wid = 2.1; C.seat.set(0.38, 0.0, -0.2); C.hitch = null; C.hood = V3(0, 0.82, -1.5);
    const S = shell(C, { zf: 2.35, zb: -2.35, w: 1.02, b: 0.24, s: 0.6, hood: 0.5, cowl: 0.72, roof: 1.06, ws: 0.85, wt: 0.0, rb: -0.7, rg: -1.75, deck: 0.8, wheels: [[1.45, 0.42], [-1.45, 0.42]], nose: 0.6, drop: 0.2, roofW: 0.66, hoodW: 0.92, taper: 0.14 });
    seam(C, S, 0.8); mirror(C, S, 0.7);
    for (const s of [-1, 1]) { const q = at(S, -0.6); bx(b, 0.03, 0.22, 0.9, s * (q.w + 0.005), 0.46, -0.6, M.dark); bx(b, 0.03, 0.04, 3.4, s * (q.w + 0.01), 0.32, 0, M.glow); bx(b, 0.5, 0.05, 0.1, s * 0.58, 0.46, 2.26, M.glow, -0.2); }
    tube(b, V3(-0.7, 0.85, -2.05), V3(-0.7, 1.45, -2.2), 0.05, M.dark); tube(b, V3(0.7, 0.85, -2.05), V3(0.7, 1.45, -2.2), 0.05, M.dark);
    bx(b, 2.2, 0.06, 0.6, 0, 1.48, -2.22, P, 0.12); for (const s of [-1, 1]) bx(b, 0.05, 0.34, 0.66, s * 1.1, 1.4, -2.22, M.dark);
    bx(b, 1.8, 0.05, 0.05, 0, 0.72, -2.36, M.tail); bx(b, 1.7, 0.14, 0.36, 0, 0.3, -2.3, M.dark);
    C.pipes.push(V3(0.2, 0.42, -2.36), V3(-0.2, 0.42, -2.36));
    for (const [x, z, f] of [[0.9, 1.45, 1], [-0.9, 1.45, 1], [0.9, -1.45, 0], [-0.9, -1.45, 0]]) wheel(C, x, z, 0.38, 0.36, f);
  },
};
// a quad (4-wheeler). s = how big, wr = wheel size
function quad(C, s, wr, o = {}) {
  const b = C.body, P = C.paint, up = wr - 0.36, y = (v) => v * s + up;
  C.len = 2.2 * s; C.wid = 1.3 * s; C.seat.set(0, y(0.88), -0.25 * s); C.hitch = o.sport ? null : V3(0, y(0.5), -1.15 * s); C.hood = null;
  bx(b, 0.9 * s, 0.35 * s, 1.7 * s, 0, y(0.62), 0, M.dark);
  // molded plastic fenders that wrap over the wheels, a rounded tank in the middle, a padded seat
  pod(C, { zf: 1.05 * s, zb: 0.2 * s, w: 0.62 * s, b: y(0.74), tops: [[1.05 * s, y(0.86)], [0.85 * s, y(1.04)], [0.4 * s, y(1.06)], [0.2 * s, y(0.98)]], round: 0.18 * s, top: 0.9 });
  pod(C, { zf: -0.25 * s, zb: -1.05 * s, w: 0.62 * s, b: y(0.74), tops: [[-0.25 * s, y(1.0)], [-0.5 * s, y(1.04)], [-0.9 * s, y(1.02)], [-1.05 * s, y(0.9)]], round: 0.18 * s, top: 0.9 });
  pod(C, { zf: 0.42 * s, zb: 0.1 * s, w: 0.28 * s, b: y(0.85), tops: [[0.42 * s, y(1.02)], [0.25 * s, y(1.12)], [0.1 * s, y(1.06)]], round: 0.12 * s });
  pod(C, { zf: 0.12 * s, zb: -0.62 * s, w: 0.26 * s, b: y(0.9), tops: [[0.12 * s, y(1.1)], [-0.1 * s, y(1.12)], [-0.62 * s, y(1.13)]], round: 0.1 * s, top: 0.9 }, M.seat);
  if (!o.sport) for (const z of [0.85, -0.85]) bx(b, 0.9 * s, 0.05, 0.4 * s, 0, y(1.1), z * s, M.trim); // racks
  if (o.racks) for (const z of [0.85, -0.85]) for (const x of [-0.42, 0.42]) tube(b, V3(x * s, y(1.1), (z - 0.18) * s), V3(x * s, y(1.25), (z + 0.18) * s), 0.03, M.trim);
  if (o.sport) { for (const sd of [-1, 1]) bx(b, 0.06, 0.18, 0.9 * s, sd * 0.6 * s, y(0.86), 0, M.white); bx(b, 0.6, 0.06, 0.25, 0, y(0.7), 1.05 * s, M.dark); }
  tube(b, V3(0, y(0.95), 0.5 * s), V3(0, y(1.3), 0.62 * s), 0.04, M.trim); tube(b, V3(-0.4 * s, y(1.32), 0.6 * s), V3(0.4 * s, y(1.32), 0.6 * s), 0.035, M.trim);
  bx(b, 0.3 * s, 0.16 * s, 0.08, 0, y(0.95), 0.98 * s, M.light); bx(b, 0.5 * s, 0.18 * s, 0.06, 0, y(0.65), 1.02 * s, M.trim);
  C.pipes.push(V3(0.3 * s, y(0.7), -0.95 * s));
  for (const [x, z, f] of [[0.55, 0.62, 1], [-0.55, 0.62, 1], [0.55, -0.62, 0], [-0.55, -0.62, 0]]) wheel(C, x * s * (o.sport ? 1.08 : 1), z * s, wr, 0.3 * s * (o.racks ? 1.25 : 1), f);
}
function P2(C) { return C.paint2; }
// a street sport bike, built like a real 300 sport bike: a narrow pointed upper fairing with twin angled headlights and
// a smoked screen, big side fairings over a black lower cowl, a tank, a rider seat + a higher passenger seat, a slim tail
// with a hanging plate bracket, a side muffler, silver forks + brake discs, 17-inch wheels (1.4 m wheelbase).
// big = the 1000cc superbike (a bit bigger, a fat back tire, winglets)
function sportBike(C, k, big) {
  const b = C.body, P = C.paint, K = (v) => v * k;
  C.len = K(2.02); C.wid = 0.72; C.seat.set(0, K(0.72), K(-0.26)); C.hitch = null; C.hood = null; C.lean = 0.32;
  // frame, engine, radiator, swingarm
  for (const s of [-1, 1]) { tube(b, V3(s * K(0.09), K(0.86), K(0.5)), V3(s * K(0.11), K(0.44), K(-0.18)), K(0.035), M.dark); tube(b, V3(s * K(0.1), K(0.43), K(-0.18)), V3(s * K(0.09), K(0.31), K(-0.7)), K(0.035), M.frame); }
  bx(b, K(0.32), K(0.28), K(0.42), 0, K(0.42), K(0.06), M.engine); bx(b, K(0.28), K(0.2), K(0.2), 0, K(0.6), K(0.24), M.engine, -0.5); bx(b, K(0.34), K(0.3), K(0.05), 0, K(0.6), K(0.42), M.dark, -0.2);
  // bodywork
  pod(C, { zf: K(1.0), zb: K(0.44), w: K(0.2), b: K(0.62), tops: [[K(1.0), K(0.74)], [K(0.9), K(0.87)], [K(0.62), K(1.0)], [K(0.44), K(1.0)]], round: K(0.32), top: 0.55 }); // the pointed upper fairing
  pod(C, { zf: K(0.72), zb: K(-0.02), w: K(big ? 0.285 : 0.27), b: K(0.4), tops: [[K(0.72), K(0.72)], [K(0.45), K(0.83)], [K(0.1), K(0.8)], [K(-0.02), K(0.7)]], round: K(0.14), top: 0.9 }); // side fairings
  pod(C, { zf: K(0.56), zb: K(0.0), w: K(big ? 0.29 : 0.275), b: K(0.36), tops: [[K(0.56), K(0.52)], [K(0.3), K(0.54)], [K(0.0), K(0.5)]], round: K(0.1) }, M.dark); // the black lower cowl
  pod(C, { zf: K(0.4), zb: K(-0.12), w: K(0.2), b: K(0.78), tops: [[K(0.4), K(0.98)], [K(0.2), K(1.02)], [K(-0.12), K(0.9)]], round: K(0.12) }); // tank
  pod(C, { zf: K(-0.38), zb: K(-1.0), w: K(0.15), b: K(0.76), tops: [[K(-0.38), K(0.85)], [K(-0.68), K(0.94)], [K(-1.0), K(0.98)]], round: K(0.2), top: 0.65 }); // tail
  pod(C, { zf: K(-0.1), zb: K(-0.44), w: K(0.15), b: K(0.8), tops: [[K(-0.1), K(0.83)], [K(-0.44), K(0.86)]], round: K(0.05) }, M.seat); // rider seat
  pod(C, { zf: K(-0.46), zb: K(-0.7), w: K(0.11), b: K(0.86), tops: [[K(-0.46), K(0.93)], [K(-0.7), K(0.96)]], round: K(0.05) }, M.seat); // passenger seat
  for (const s of [-1, 1]) bx(b, K(0.13), K(0.2), 0.012, s * K(0.06), K(1.03), K(0.6), M.smoke, -1.2, s * 0.22); // a smoked windscreen that wraps around (two angled halves)
  for (const s of [-1, 1]) {
    bx(b, K(0.11), K(0.05), 0.03, s * K(0.075), K(0.8), K(0.955), M.light, -0.35, s * 0.45); // twin headlights
    bx(b, 0.012, K(0.05), K(0.22), s * K(big ? 0.29 : 0.275), K(0.66), K(0.35), M.dark, 0, 0, s * 0.1); bx(b, 0.012, K(0.035), K(0.16), s * K(big ? 0.29 : 0.275), K(0.6), K(0.32), M.dark); // side vents
    bx(b, 0.012, K(0.03), K(0.55), s * K(big ? 0.29 : 0.275), K(0.74), K(0.3), M.white, 0.12); // a white stripe
    tube(b, V3(s * K(0.18), K(0.95), K(0.66)), V3(s * K(0.3), K(0.99), K(0.62)), 0.012, M.dark); bx(b, K(0.1), K(0.06), K(0.03), s * K(0.32), K(1.0), K(0.62), M.dark); // mirrors
    if (big) bx(b, 0.012, K(0.08), K(0.2), s * K(0.285), K(0.72), K(0.75), M.dark); // winglets
  }
  bx(b, K(0.12), K(0.04), 0.03, 0, K(0.93), K(-1.0), M.tail, 0.3); // taillight
  tube(b, V3(0, K(0.8), K(-0.92)), V3(0, K(0.62), K(-1.1)), 0.015, M.dark); bx(b, K(0.18), K(0.12), 0.015, 0, K(0.58), K(-1.12), M.white, 0.3); // plate bracket
  bx(b, K(0.12), K(0.04), K(0.5), 0, K(0.66), K(-0.6), M.dark); // rear hugger
  // exhaust: headers under the engine, a short muffler on the right by the back wheel
  tube(b, V3(K(0.06), K(0.32), K(0.32)), V3(K(0.12), K(0.27), K(-0.12)), K(0.03), M.chrome); tube(b, V3(K(0.12), K(0.27), K(-0.12)), V3(K(0.17), K(0.42), K(-0.32)), K(0.035), M.chrome);
  cy(b, K(big ? 0.085 : 0.075), K(0.42), K(0.18), K(0.5), K(-0.48), M.dark, 14, Math.PI / 2 - 0.35); cy(b, K(0.05), K(0.03), K(0.18), K(0.57), K(-0.68), M.chrome, 12, Math.PI / 2 - 0.35);
  // front end: silver forks with black lowers, clip-on bars, a front fender, brake discs (turn with the front wheel)
  const fork = new THREE.Group(); fork.position.set(0, 0, K(0.7)); b.add(fork); C.forks = [fork];
  for (const s of [-1, 1]) { tube(fork, V3(s * K(0.085), K(0.42), K(-0.05)), V3(s * K(0.085), K(0.93), K(-0.25)), K(0.03), M.frame); tube(fork, V3(s * K(0.085), K(0.29), 0), V3(s * K(0.085), K(0.45), K(-0.06)), K(0.038), M.dark); }
  for (const s of [-1, 1]) tube(fork, V3(s * K(0.085), K(0.9), K(-0.26)), V3(s * K(0.27), K(0.87), K(-0.32)), K(0.018), M.dark);
  bx(fork, K(0.13), K(0.035), K(0.4), 0, K(0.62), K(0.02), P, 0.15);
  for (const s of [-1, 1]) cy(fork, K(0.14), 0.01, s * K(0.07), K(0.29), 0, M.frame, 16, 0, Math.PI / 2);
  cy(b, K(0.11), 0.01, -K(0.08), K(0.31), K(-0.7), M.frame, 16, 0, Math.PI / 2);
  // 17-inch wheels on fat street tires
  wheel(C, 0, K(0.7), K(0.29), K(0.11), 1, { bike: true }); wheel(C, 0, K(-0.7), K(0.31), K(big ? 0.19 : 0.15), 0, { bike: true });
  for (const w of C.wheels) w.knobs.visible = false;
}
// a police car: white doors, a push bar and a red + blue light bar on the roof
function police(C, fast) {
  // a police sedan (the fast one is lower and sleeker): black + white doors, push bar, light bar
  const b = C.body, P = C.paint, r = fast ? 0.38 : 0.42, roof = fast ? 1.36 : 1.52;
  C.len = 4.9; C.wid = 2.1; C.seat.set(0.42, 0.25, -0.15); C.hitch = null; C.hood = null;
  const S = shell(C, { zf: 2.45, zb: -2.45, w: 1.0, b: 0.38, s: 0.92, hood: 0.9, cowl: 1.0, roof, ws: 0.92, wt: 0.15, rb: -0.95, rg: -1.62, deck: 1.04, wheels: [[1.5, r + 0.04], [-1.45, r + 0.04]], nose: 0.3, drop: 0.12, roofW: 0.84, hoodW: 0.95 });
  for (const s of [-1, 1]) { const q = at(S, -0.05); bx(b, 0.02, q.s - q.b - 0.12, 1.92, s * ((q.w + q.wb) / 2 + 0.008), (q.s + q.b) / 2 + 0.03, -0.05, fast ? M.dark : M.white); bx(b, 0.03, 0.28, 0.28, s * ((q.w + q.wb) / 2 + 0.02), 0.68, 0.3, new THREE.MeshBasicMaterial({ color: 0xffd23a })); }
  seam(C, S, 0.92); seam(C, S, -0.05); seam(C, S, -1.0); handle(C, S, 0.1); handle(C, S, -0.85); mirror(C, S, 0.8); pillar(C, S, -0.05, M.dark, 0.14);
  bx(b, 1.4, 0.1, 0.34, 0, roof + 0.02, -0.35, M.dark);
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0x6a1a1a })); red.position.set(-0.36, roof + 0.15, -0.35); b.add(red);
  const blue = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0x1a2a6a })); blue.position.set(0.36, roof + 0.15, -0.35); b.add(blue);
  C.lights = [red, blue];
  bx(b, 1.5, 0.34, 0.12, 0, 0.5, 2.6, M.dark); for (const s of [-1, 1]) { bx(b, 0.1, 0.6, 0.1, s * 0.6, 0.48, 2.56, M.dark); bx(b, 0.4, 0.12, 0.05, s * 0.66, 0.78, 2.43, M.light); bx(b, 0.42, 0.14, 0.05, s * 0.64, 0.88, -2.44, M.tail); }
  bx(b, 1.96, 0.18, 0.16, 0, 0.44, 2.44, M.dark); bx(b, 1.96, 0.2, 0.16, 0, 0.46, -2.44, M.dark);
  C.pipes.push(V3(0.45, 0.34, -2.46));
  for (const [x, z, f] of [[0.86, 1.5, 1], [-0.86, 1.5, 1], [0.86, -1.45, 0], [-0.86, -1.45, 0]]) wheel(C, x, z, r, 0.32, f);
}
// the street-legal kit for a dirt bike: a headlight, 2 mirrors, turn signals, a tail light + a license plate
function streetKit(C) {
  const b = C.body, w = C.wheels, fz = Math.max(...w.map((q) => q.z)), rz = Math.min(...w.map((q) => q.z)), r = w[0].r0, L = C.len;
  bx(b, 0.2, 0.16, 0.08, 0, r + L * 0.3, fz + 0.12, M.light); bx(b, 0.24, 0.2, 0.06, 0, r + L * 0.3, fz + 0.08, M.dark); // headlight
  for (const s of [-1, 1]) { tube(b, V3(s * 0.26, r + L * 0.37, fz - 0.42), V3(s * 0.32, r + L * 0.45, fz - 0.44), 0.012, M.dark); bx(b, 0.12, 0.08, 0.02, s * 0.33, r + L * 0.46, fz - 0.44, M.chrome); } // mirrors
  for (const s of [-1, 1]) { bx(b, 0.07, 0.05, 0.05, s * 0.16, r + L * 0.28, fz + 0.1, M.yellowL || M.light); bx(b, 0.07, 0.05, 0.05, s * 0.13, r + L * 0.2, rz - 0.22, M.tail); } // turn signals
  bx(b, 0.24, 0.15, 0.02, 0, r + L * 0.13, rz - 0.3, M.white); bx(b, 0.2, 0.03, 0.025, 0, r + L * 0.15, rz - 0.3, M.dark); bx(b, 0.12, 0.05, 0.05, 0, r + L * 0.2, rz - 0.26, M.tail); // plate + tail light
}
// the street-legal kit placed exactly on the 250 model (measured from models/bike250.bin, k = its size):
// the headlight sits right on the front number plate, the license plate tucks up under the rear fender
function streetKit250(C) {
  const b = C.body, k = C.len / 2.5, K = (v) => v * k;
  const hl = new THREE.Group(); hl.position.set(0, K(1.15), K(0.515)); hl.rotation.x = -0.3; b.add(hl);
  const mir = new THREE.Group(); b.add(mir);
  bx(hl, K(0.22), K(0.15), K(0.06), 0, 0, 0, M.dark); bx(hl, K(0.17), K(0.1), K(0.03), 0, 0, K(0.03), M.light); // headlight on the plate
  for (const s of [-1, 1]) bx(hl, K(0.06), K(0.04), K(0.05), s * K(0.15), K(-0.06), K(0.02), M.yellowL || M.light); // front turn signals
  for (const s of [-1, 1]) { tube(mir, V3(s * K(0.28), K(1.38), K(0.3)), V3(s * K(0.34), K(1.56), K(0.28)), 0.012, M.dark); bx(mir, K(0.12), K(0.08), 0.02, s * K(0.35), K(1.58), K(0.28), M.chrome); } // mirrors (on the handlebars)
  if (C.steerG) { C.root.updateMatrixWorld(true); C.steerG.attach(hl); C.steerG.attach(mir); } // (they turn with the handlebars)
  const pl = new THREE.Group(); pl.position.set(0, K(1.08), K(-1.03)); pl.rotation.x = 0.35; b.add(pl); // (tilted like the fender)
  bx(pl, K(0.24), K(0.15), 0.02, 0, 0, 0, M.white); bx(pl, K(0.2), K(0.03), 0.025, 0, K(0.02), -0.002, M.dark); bx(pl, K(0.05), K(0.08), 0.02, 0, K(0.08), 0.01, M.dark); // license plate + its bracket
  bx(b, K(0.1), K(0.04), K(0.05), 0, K(1.125), K(-1.08), M.tail); // tail light under the fender tip
  for (const s of [-1, 1]) bx(b, K(0.06), K(0.04), K(0.05), s * K(0.14), K(1.1), K(-1.0), M.tail); // back turn signals
}
// an electric mountain bike (fat = the fat-tire one): a thin frame, a battery on the down tube, a hub motor in the back wheel
function ebike(C, fat) {
  const b = C.body, P = C.paint, r = fat ? 0.37 : 0.35, tw = fat ? 0.2 : 0.07, fz = 0.6, rz = -0.55;
  C.len = 1.9; C.wid = 0.7; C.seat.set(0, 0.93, -0.27); C.hitch = null; C.hood = null;
  const fork = new THREE.Group(); fork.position.set(0, 0, fz); b.add(fork); C.forks = [fork];
  for (const s of [-1, 1]) tube(fork, V3(s * (tw / 2 + 0.03), r, 0), V3(s * 0.04, 0.98, -0.1), 0.022, M.chrome);
  tube(fork, V3(0, 0.98, -0.1), V3(0, 1.13, -0.16), 0.025, M.dark); tube(fork, V3(-0.33, 1.13, -0.17), V3(0.33, 1.13, -0.17), 0.022, M.dark);
  for (const s of [-1, 1]) bx(fork, 0.09, 0.04, 0.04, s * 0.3, 1.13, -0.17, M.seat);
  bx(fork, 0.11, 0.08, 0.07, 0, 0.98, 0.0, M.light); bx(fork, 0.09, 0.05, 0.02, 0.1, 1.15, -0.15, M.glow); // headlight + a little screen
  const H = V3(0, 0.98, fz - 0.1), BB = V3(0, 0.36, -0.04), ST = V3(0, 0.88, -0.2);
  tube(b, H, ST, 0.03, P); tube(b, V3(0, 0.88, fz - 0.06), BB, 0.04, P); tube(b, BB, ST, 0.03, P);
  for (const s of [-1, 1]) { tube(b, BB, V3(s * (tw / 2 + 0.03), r, rz), 0.018, P); tube(b, ST, V3(s * (tw / 2 + 0.03), r, rz), 0.016, P); }
  const bat = bx(b, 0.13, 0.13, 0.5, 0, 0.66, 0.26, M.dark, -0.66); bx(bat, 0.135, 0.02, 0.2, 0, 0.06, 0.08, M.glow); // the battery (with a charge light)
  cy(b, 0.1, tw + 0.06, 0, r, rz, M.engine, 12, 0, Math.PI / 2); // the hub motor
  tube(b, ST, V3(0, 0.92, -0.24), 0.02, M.chrome); bx(b, 0.15, 0.06, 0.3, 0, 0.94, -0.26, M.seat);
  bx(b, 0.42, 0.03, 0.04, 0, 0.36, -0.04, M.dark); for (const s of [-1, 1]) bx(b, 0.1, 0.03, 0.08, s * 0.24, 0.36 - s * 0.12, -0.04 + s * 0.05, M.dark); // cranks + pedals
  bx(b, 0.2, 0.025, 0.42, 0, r * 2 + 0.06, rz - 0.04, M.dark); bx(b, 0.08, 0.04, 0.02, 0, r * 2 + 0.06, rz - 0.26, M.tail); // rack + tail light
  if (fat) { bx(b, tw + 0.08, 0.025, 0.5, 0, r * 2 + 0.03, rz + 0.05, P, 0.15); bx(fork, tw + 0.08, 0.025, 0.4, 0, r * 2 + 0.04, 0.02, P, -0.2); } // fenders
  wheel(C, 0, fz, r, tw, 1, { bike: true }); wheel(C, 0, rz, r, tw, 0, { bike: true });
}
// a riding lawn mower built for MUD: lifted, giant back tires, a mower deck underneath (turbo = more lift + a roll bar)
function mower(C, turbo, lawn = false) {
  const b = C.body, P = C.paint, up = lawn ? 0 : turbo ? 0.26 : 0.1, y = (v) => v + up, rf = lawn ? 0.2 : turbo ? 0.34 : 0.3, rr = lawn ? 0.32 : turbo ? 0.5 : 0.44;
  C.deck = { z: 0.12, w: lawn ? 1.2 : 1.15 };
  C.len = 2.2; C.wid = 1.4; C.seat.set(0, y(0.86), -0.32); C.hitch = V3(0, 0.55, -1.05); C.hood = null;
  bx(b, 0.62, 0.14, 1.7, 0, y(0.42), 0.1, M.dark); // frame
  bx(b, 1.15, 0.16, 0.78, 0, y(0.24), 0.12, M.trim); bx(b, 1.2, 0.04, 0.82, 0, y(0.32), 0.12, P); // the mower deck
  bx(b, 0.74, 0.34, 0.72, 0, y(0.66), 0.62, P); bx(b, 0.72, 0.2, 0.3, 0, y(0.6), 1.03, P, 0.5); // hood
  bx(b, 0.52, 0.24, 0.04, 0, y(0.62), 1.0, M.dark); for (const s of [-1, 1]) bx(b, 0.13, 0.07, 0.04, s * 0.24, y(0.76), 0.99, M.light);
  bx(b, 0.95, 0.05, 0.55, 0, y(0.5), 0.0, M.dark); // the footboard
  bx(b, 1.0, 0.32, 0.62, 0, y(0.62), -0.55, P); // the back of the body
  for (const s of [-1, 1]) { bx(b, 0.34, 0.05, 0.92, s * 0.62, rr * 2 + 0.1, -0.5, P); bx(b, 0.05, 0.3, 0.6, s * 0.79, rr * 2 - 0.05, -0.5, P); } // fenders over the big tires
  bx(b, 0.52, 0.12, 0.44, 0, y(0.82), -0.36, M.seat); bx(b, 0.52, 0.42, 0.1, 0, y(1.06), -0.6, M.seat, -0.15);
  tube(b, V3(0, y(0.82), 0.36), V3(0, y(1.12), 0.18), 0.03, M.dark);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 14), M.dark); sw.position.set(0, y(1.13), 0.17); sw.rotation.x = -1.1; b.add(sw);
  bx(b, 0.18, 0.08, 0.04, -0.28, y(0.82), 0.25, M.red); // the "blades" lever
  if (turbo) {
    for (const s of [-1, 1]) tube(b, V3(s * 0.45, y(0.78), -0.78), V3(s * 0.42, y(1.75), -0.74), 0.035, M.dark);
    tube(b, V3(-0.42, y(1.75), -0.74), V3(0.42, y(1.75), -0.74), 0.035, M.dark);
    bx(b, 0.8, 0.1, 0.12, 0, y(1.82), -0.72, M.dark); for (let i = 0; i < 4; i++) bx(b, 0.14, 0.07, 0.03, -0.27 + i * 0.18, y(1.82), -0.65, M.light);
    tube(b, V3(0.32, y(0.8), 0.45), V3(0.32, y(1.45), 0.4), 0.05, M.dark); // snorkel
    bx(b, 0.5, 0.06, 0.2, 0, y(0.84), 0.62, M.dark); // hood scoop
  }
  C.pipes.push(V3(0.3, y(0.62), -0.88));
  for (const s of [-1, 1]) { wheel(C, s * 0.5, 0.74, rf, lawn ? 0.16 : 0.24, 1); wheel(C, s * 0.64, -0.5, rr, lawn ? 0.24 : turbo ? 0.4 : 0.36, 0); }
}
BUILD.ebike = (C) => ebike(C, false);
BUILD.efat = (C) => ebike(C, true);
BUILD.mudmower = (C) => mower(C, false);
BUILD.racemower = (C) => mower(C, true);
// ================================================================ new rides (classic pickup, muscle car, SUV, rally car, heavy equipment, real mowers)
BUILD.squarebody = (C) => {
  // a boxy late-70s pickup: flat hood, square headlights, big chrome bumpers, a regular cab and a long bed
  const b = C.body, P = C.paint;
  C.len = 5.5; C.wid = 2.0; C.seat.set(0.42, 0.98, 0.2); C.hitch.set(0, 0.6, -2.95); C.hood = V3(0, 1.42, 1.55);
  bx(b, 1.4, 0.2, 5.1, 0, 0.48, -0.2, M.dark); // frame
  const S = shell(C, { zf: 2.6, zb: -0.55, w: 0.98, b: 0.56, s: 1.32, hood: 1.36, cowl: 1.4, roof: 1.92, ws: 1.05, wt: 0.58, rb: -0.48, wheels: [[1.66, 0.42]], nose: 0.06, drop: 0.03, roofW: 0.9, hoodW: 0.97, taper: 0.02 });
  bedShell(C, { zf: -0.6, zb: -2.78, w: 0.98, b: 0.56, rail: 1.3, floor: 0.72, wheels: [[-1.76, 0.42]] });
  bx(b, 1.92, 0.68, 0.07, 0, 0.98, -2.775, P); bx(b, 1.86, 0.06, 0.08, 0, 1.31, -2.775, M.chrome); backGlass(C, S); pillar(C, S, -0.5, P, 0.14);
  seam(C, S, 1.0); seam(C, S, -0.45); handle(C, S, -0.28); mirror(C, S, 0.95, true);
  truckGrille(C, S, { y: 1.3, w: 1.58, h: 0.42, bars: 2, cross: true });
  for (const s of [-1, 1]) {
    const q = at(S, 0.4); bx(b, 0.015, 0.06, 4.9, s * ((q.w + q.wb) / 2 + 0.012), 1.02, -0.15, M.chrome); // the chrome side trim
    bx(b, 0.22, 0.18, 0.05, s * 0.78, 1.12, 2.62, M.light); bx(b, 0.14, 0.08, 0.05, s * 0.78, 0.94, 2.62, M.light); // square headlights + parking lights
    bx(b, 0.08, 0.36, 0.06, s * 0.96, 1.0, -2.8, M.tail);
  }
  bx(b, 2.08, 0.26, 0.2, 0, 0.66, 2.66, M.chrome); bx(b, 2.04, 0.24, 0.2, 0, 0.62, -2.88, M.chrome);
  C.pipes.push(V3(-0.7, 0.45, -2.85));
  for (const [x, z, f] of [[0.84, 1.66, 1], [-0.84, 1.66, 1], [0.84, -1.76, 0], [-0.84, -1.76, 0]]) wheel(C, x, z, 0.4, 0.3, f);
};
BEDS.squarebody = { y: 0.72, z: -1.69, front: -0.64, back: -2.74 };
BUILD.muscle = (C) => {
  // a long, low 70s V8 muscle coupe: a hood scoop, gold stripes, a ducktail spoiler, fat back tires
  const b = C.body, P = C.paint, gold = new THREE.MeshPhongMaterial({ color: 0xd4af37, shininess: 90, specular: 0x998844 });
  C.len = 5.0; C.wid = 1.96; C.seat.set(0.4, 0.2, -0.35); C.hitch = null; C.hood = V3(0, 0.96, 1.45);
  const S = shell(C, { zf: 2.5, zb: -2.48, w: 0.97, b: 0.33, s: 0.8, hood: 0.84, cowl: 0.9, roof: 1.27, ws: 0.72, wt: 0.02, rb: -0.68, rg: -1.5, deck: 0.92, wheels: [[1.5, 0.38], [-1.48, 0.4]], nose: 0.12, drop: 0.05, roofW: 0.78, hoodW: 0.93, taper: 0.03 });
  seam(C, S, 0.7); handle(C, S, -0.48); mirror(C, S, 0.6); pillar(C, S, -0.6, P, 0.14);
  for (let z = 2.42; z > -2.42; z -= 0.08) { const q = at(S, z); for (const s of [-1, 1]) bx(b, 0.13, 0.012, 0.085, s * 0.17, q.t + 0.006, z, gold); } // racing stripes over the top
  for (const s of [-1, 1]) {
    const q = at(S, 0); bx(b, 0.012, 0.08, 3.4, s * ((q.w + q.wb) / 2 + 0.012), 0.66, 0.1, gold);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), M.light); hl.rotation.x = Math.PI / 2; hl.position.set(s * 0.66, 0.66, 2.51); b.add(hl);
  }
  bx(b, 1.1, 0.2, 0.05, 0, 0.64, 2.51, M.dark); bx(b, 1.7, 0.14, 0.2, 0, 0.36, 2.48, M.chrome); bx(b, 1.7, 0.14, 0.18, 0, 0.38, -2.5, M.chrome);
  bx(b, 1.5, 0.12, 0.05, 0, 0.74, -2.49, M.tail); bx(b, 1.6, 0.05, 0.28, 0, 0.97, -2.3, P, -0.25); // full-width taillight, ducktail
  C.pipes.push(V3(0.5, 0.3, -2.5), V3(-0.5, 0.3, -2.5));
  wheel(C, 0.8, 1.5, 0.35, 0.27, 1); wheel(C, -0.8, 1.5, 0.35, 0.27, 1); wheel(C, 0.8, -1.48, 0.37, 0.36, 0); wheel(C, -0.8, -1.48, 0.37, 0.36, 0);
};
BUILD.suv = (C) => {
  // a tall 4-door 4x4 SUV: roof rack, a spare tire on the back, fender flares
  const b = C.body;
  C.len = 5.0; C.wid = 2.0; C.seat.set(0.44, 0.98, 0.35); C.hitch.set(0, 0.6, -2.62); C.hood = V3(0, 1.44, 1.6);
  bx(b, 1.4, 0.2, 4.6, 0, 0.5, 0, M.dark);
  const S = shell(C, { zf: 2.5, zb: -2.4, w: 0.98, b: 0.6, s: 1.32, hood: 1.38, cowl: 1.44, roof: 2.0, ws: 1.0, wt: 0.42, rb: -2.3, wheels: [[1.6, 0.45], [-1.55, 0.45]], nose: 0.14, drop: 0.05, roofW: 0.9, hoodW: 0.95, taper: 0.04 });
  backGlass(C, S); pillar(C, S, -0.62, M.dark, 0.14); pillar(C, S, -1.72, M.dark, 0.16);
  for (const z of [0.98, -0.6, -1.66]) seam(C, S, z); handle(C, S, -0.4); handle(C, S, -1.42); mirror(C, S, 0.92, false);
  flare(C, S, 1.6, 0.45, M.trim, 0.06); flare(C, S, -1.55, 0.45, M.trim, 0.06);
  truckGrille(C, S, { y: 1.32, w: 1.3, h: 0.44, bars: 2 });
  for (const s of [-1, 1]) {
    bx(b, 0.3, 0.16, 0.05, s * 0.76, 1.2, 2.51, M.light); bx(b, 0.1, 0.4, 0.06, s * 0.93, 1.35, -2.41, M.tail);
    bx(b, 0.05, 0.06, 2.6, s * 0.72, 2.07, -0.8, M.dark); for (const z of [0.3, -1.9]) bx(b, 0.08, 0.08, 0.08, s * 0.72, 2.02, z, M.dark); // roof rack rails
  }
  for (const z of [0.1, -0.8, -1.7]) bx(b, 1.48, 0.04, 0.05, 0, 2.11, z, M.dark);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 16), M.tire); sp.rotation.x = Math.PI / 2; sp.position.set(0, 1.25, -2.56); b.add(sp);
  const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10), C.rimMat); spr.rotation.x = Math.PI / 2; spr.position.set(0, 1.25, -2.57); b.add(spr);
  bx(b, 2.0, 0.24, 0.22, 0, 0.7, 2.55, M.dark); bx(b, 2.0, 0.22, 0.2, 0, 0.66, -2.46, M.dark);
  C.pipes.push(V3(-0.7, 0.5, -2.45));
  for (const [x, z, f] of [[0.84, 1.6, 1], [-0.84, 1.6, 1], [0.84, -1.55, 0], [-0.84, -1.55, 0]]) wheel(C, x, z, 0.43, 0.32, f);
};
BUILD.rally = (C) => {
  // a little all-wheel-drive rally hatch: big wing, hood scoop, a light pod on the nose, mud flaps
  const b = C.body, P = C.paint;
  C.len = 4.3; C.wid = 1.86; C.seat.set(0.36, 0.3, -0.2); C.hitch = null; C.hood = V3(0, 1.0, 1.25);
  const S = shell(C, { zf: 2.12, zb: -2.05, w: 0.92, b: 0.4, s: 0.86, hood: 0.86, cowl: 0.94, roof: 1.42, ws: 0.92, wt: 0.12, rb: -1.2, rg: -1.8, deck: 1.04, wheels: [[1.32, 0.36], [-1.3, 0.36]], nose: 0.16, drop: 0.08, roofW: 0.78, hoodW: 0.88, taper: 0.05 });
  seam(C, S, 0.84); seam(C, S, -0.32); handle(C, S, -0.1); handle(C, S, -1.0); mirror(C, S, 0.78); pillar(C, S, -0.3, M.dark, 0.1); pillar(C, S, -1.2, P, 0.14);
  flare(C, S, 1.32, 0.36, P, 0.07); flare(C, S, -1.3, 0.36, P, 0.07);
  for (const s of [-1, 1]) {
    bx(b, 0.3, 0.12, 0.05, s * 0.6, 0.76, 2.11, M.light); bx(b, 0.3, 0.14, 0.05, s * 0.66, 0.9, -2.04, M.tail);
    bx(b, 0.32, 0.3, 0.02, s * 0.74, 0.25, -1.75, M.red); bx(b, 0.32, 0.26, 0.02, s * 0.74, 0.23, 0.85, M.red); // mud flaps
    bx(b, 0.05, 0.3, 0.05, s * 0.62, 1.32, -1.95, M.dark);
  }
  bx(b, 1.62, 0.04, 0.32, 0, 1.48, -1.98, P); bx(b, 0.5, 0.1, 0.5, 0, 0.95, 1.2, M.dark); // the wing, the hood scoop
  bx(b, 1.1, 0.18, 0.14, 0, 0.62, 2.2, M.dark); for (const x of [-0.39, -0.13, 0.13, 0.39]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), M.light); l.rotation.x = Math.PI / 2; l.position.set(x, 0.62, 2.28); b.add(l); } // 4 rally lights
  bx(b, 1.78, 0.2, 0.2, 0, 0.42, 2.1, M.dark); bx(b, 1.78, 0.2, 0.2, 0, 0.44, -2.04, M.dark);
  C.pipes.push(V3(0.55, 0.36, -2.06));
  for (const [x, z, f] of [[0.78, 1.32, 1], [-0.78, 1.32, 1], [0.78, -1.3, 0], [-0.78, -1.3, 0]]) wheel(C, x, z, 0.33, 0.25, f);
};
BUILD.skidsteer = (C) => {
  // a compact skid steer loader: a cage you sit in, two lift arms and a bucket (T raises / lowers it)
  const b = C.body, P = C.paint;
  C.len = 3.0; C.wid = 1.72; C.seat.set(0, 0.92, -0.18); C.hitch = null; C.hood = null;
  bx(b, 1.12, 0.62, 2.0, 0, 0.72, -0.25, P); bx(b, 1.16, 0.56, 0.6, 0, 0.9, -1.0, P); bx(b, 0.9, 0.3, 0.03, 0, 0.95, -1.31, M.grate); // body + engine
  bx(b, 1.14, 0.12, 2.04, 0, 1.06, -0.25, M.dark);
  for (const [x, z] of [[-0.54, 0.45], [0.54, 0.45], [-0.54, -0.7], [0.54, -0.7]]) bx(b, 0.07, 1.05, 0.07, x, 1.62, z, M.dark); // the cage
  bx(b, 1.2, 0.08, 1.3, 0, 2.17, -0.12, P); bx(b, 1.0, 0.85, 0.02, 0, 1.6, 0.46, M.grate); bx(b, 0.02, 0.8, 1.1, 0.55, 1.6, -0.12, M.grate); bx(b, 0.02, 0.8, 1.1, -0.55, 1.6, -0.12, M.grate);
  bx(b, 0.5, 0.12, 0.45, 0, 1.17, -0.2, M.seat); bx(b, 0.5, 0.5, 0.1, 0, 1.45, -0.46, M.seat, -0.1);
  for (const s of [-1, 1]) { bx(b, 0.04, 0.3, 0.04, s * 0.22, 1.3, 0.12, M.dark); bx(b, 0.06, 0.06, 0.06, s * 0.22, 1.47, 0.12, M.red); } // joysticks
  for (const s of [-1, 1]) bx(b, 0.12, 0.1, 0.05, s * 0.4, 2.1, 0.47, M.light);
  // the lift arms + bucket swing around a pin at the back
  const arm = new THREE.Group(); arm.position.set(0, 1.6, -0.95); b.add(arm); C.arm = arm; C.anim = [arm];
  for (const s of [-1, 1]) { tube(arm, V3(s * 0.66, 0, 0), V3(s * 0.66, -0.25, 1.35), 0.07, P); tube(arm, V3(s * 0.66, -0.25, 1.35), V3(s * 0.7, -1.05, 2.08), 0.07, P); bx(arm, 0.1, 0.4, 0.1, s * 0.66, -1.0, 2.1, M.dark); }
  tube(arm, V3(-0.66, -0.25, 1.35), V3(0.66, -0.25, 1.35), 0.05, P);
  const bk = new THREE.Group(); bk.position.set(0, -1.1, 2.12); arm.add(bk);
  bx(bk, 1.66, 0.6, 0.06, 0, 0.12, 0.0, M.dark); bx(bk, 1.66, 0.06, 0.62, 0, -0.18, 0.3, M.dark); for (const s of [-1, 1]) bx(bk, 0.05, 0.42, 0.62, s * 0.83, 0.0, 0.3, M.dark);
  bx(bk, 1.7, 0.05, 0.08, 0, -0.2, 0.62, M.frame); C.bucket = bk;
  for (const [x, z] of [[0.72, 0.42], [-0.72, 0.42], [0.72, -0.72], [-0.72, -0.72]]) wheel(C, x, z, 0.36, 0.3, 0);
};
BUILD.excavator = (C) => {
  // a mini excavator: rubber tracks, a cab on a turntable, a boom + stick + bucket (hold T to dig)
  const b = C.body, P = C.paint;
  C.len = 3.4; C.wid = 1.8; C.seat.set(0.3, 1.25, -0.15); C.hitch = null; C.hood = null;
  for (const s of [-1, 1]) {
    bx(b, 0.42, 0.5, 2.6, s * 0.7, 0.3, 0, M.tire); bx(b, 0.3, 0.3, 2.3, s * 0.7, 0.32, 0, M.dark);
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.44, 8), M.frame); r.rotation.z = Math.PI / 2; r.position.set(s * 0.7, 0.18, -0.9 + i * 0.45); b.add(r); }
  }
  bx(b, 1.8, 0.1, 0.5, 0, 0.3, 1.35, M.dark); // the dozer blade
  const up = new THREE.Group(); up.position.set(0, 0.6, 0); b.add(up); C.upper = up;
  bx(up, 1.5, 0.4, 2.0, 0, 0.25, -0.15, P); bx(up, 1.5, 0.5, 0.5, 0, 0.45, -1.0, M.dark); // house + counterweight
  bx(up, 0.85, 1.2, 1.05, 0.3, 1.05, 0.05, P); bx(up, 0.8, 0.7, 0.02, 0.3, 1.22, 0.58, M.glass); bx(up, 0.02, 0.65, 0.9, 0.73, 1.22, 0.05, M.glass); bx(up, 0.02, 0.65, 0.9, -0.13, 1.22, 0.05, M.glass);
  bx(up, 0.95, 0.06, 1.12, 0.3, 1.68, 0.05, M.dark); bx(up, 0.12, 0.08, 0.05, 0.6, 1.62, 0.6, M.light);
  const boom = new THREE.Group(); boom.position.set(-0.4, 0.5, 0.75); up.add(boom); C.boom = boom;
  tube(boom, V3(0, 0, 0), V3(0, 1.3, 0.9), 0.12, P); tube(boom, V3(0, 1.3, 0.9), V3(0, 1.0, 2.0), 0.11, P);
  const stick = new THREE.Group(); stick.position.set(0, 1.0, 2.0); boom.add(stick); C.stick = stick;
  tube(stick, V3(0, 0, 0), V3(0, -1.3, 0.25), 0.08, P); tube(boom, V3(0.12, 0.2, 0.25), V3(0.12, 1.1, 1.0), 0.05, M.chrome);
  const bk = new THREE.Group(); bk.position.set(0, -1.3, 0.25); stick.add(bk); C.bucket = bk;
  bx(bk, 0.5, 0.45, 0.06, 0, -0.1, 0.0, M.dark); bx(bk, 0.5, 0.06, 0.4, 0, -0.32, 0.18, M.dark); for (const s of [-1, 1]) bx(bk, 0.04, 0.4, 0.4, s * 0.25, -0.15, 0.18, M.dark);
  for (let i = 0; i < 4; i++) bx(bk, 0.06, 0.04, 0.1, -0.18 + i * 0.12, -0.33, 0.42, M.frame);
  C.anim = [up, boom, stick, bk];
  for (const [x, z] of [[0.7, 0.9], [-0.7, 0.9], [0.7, -0.9], [-0.7, -0.9]]) { const w = wheel(C, x, z, 0.25, 0.3, 0); w.pivot.visible = false; }
};
BUILD.ztmower = (C) => {
  // a zero-turn mower: two big drive wheels in back, little caster wheels in front, a wide deck, lap bars, a roll bar
  const b = C.body, P = C.paint;
  C.len = 2.2; C.wid = 1.55; C.seat.set(0, 0.86, -0.42); C.hitch = V3(0, 0.45, -1.05); C.hood = null;
  bx(b, 0.9, 0.12, 1.9, 0, 0.42, 0.05, M.dark); // frame
  bx(b, 1.5, 0.18, 0.86, 0, 0.26, 0.42, P); bx(b, 1.54, 0.04, 0.9, 0, 0.36, 0.42, M.dark); for (const s of [-1, 1]) bx(b, 0.04, 0.2, 0.7, s * 0.77, 0.24, 0.42, M.dark); // the cutting deck
  bx(b, 0.2, 0.1, 0.3, 0.78, 0.3, 0.3, M.dark); // the chute
  bx(b, 0.9, 0.06, 0.55, 0, 0.5, 0.55, P); // footrest
  bx(b, 1.0, 0.45, 0.7, 0, 0.72, -0.72, P); bx(b, 0.8, 0.2, 0.3, 0, 0.62, -1.05, M.dark); // engine + tank
  bx(b, 0.56, 0.12, 0.48, 0, 0.82, -0.4, M.seat); bx(b, 0.56, 0.5, 0.12, 0, 1.08, -0.66, M.seat, -0.12);
  for (const s of [-1, 1]) { tube(b, V3(s * 0.33, 0.8, -0.2), V3(s * 0.33, 1.14, 0.0), 0.025, M.dark); tube(b, V3(s * 0.33, 1.14, 0.0), V3(s * 0.12, 1.14, 0.08), 0.025, M.dark); bx(b, 0.28, 0.32, 0.05, s * 0.48, 0.66, -0.15, P); } // lap bars + side pods
  for (const s of [-1, 1]) tube(b, V3(s * 0.5, 0.75, -1.0), V3(s * 0.5, 1.75, -0.95), 0.035, M.dark);
  tube(b, V3(-0.5, 1.75, -0.95), V3(0.5, 1.75, -0.95), 0.035, M.dark);
  C.pipes.push(V3(0.3, 0.6, -1.12));
  C.deck = { z: 0.42, w: 1.5 };
  for (const s of [-1, 1]) { wheel(C, s * 0.48, 0.92, 0.16, 0.12, 0); wheel(C, s * 0.6, -0.65, 0.36, 0.32, 0); }
};
// ================================================================ electric dirt bikes (e-motos)
// A slim aluminum frame with a big battery box where the engine would be, the motor down by the swingarm pivot driving
// a chain, dirt bike plastics, a long flat seat, upside-down forks, knobby 19-inch wheels. style: "black" (the light
// all-black Blackout), "ultra" (the big Hornet Ultra-B), "move" (the Movement 10 Pro: race plastics, the biggest battery)
function emoto(C, k, style) {
  const b = C.body, P = C.paint, K = (v) => v * k, car = C.car || {};
  const blk = style === "black", gold = new THREE.MeshPhongMaterial({ color: 0xd8a830, shininess: 90, specular: 0xbbbbbb });
  const frameM = blk ? M.dark : M.frame, accent = blk ? M.red : M.white;
  C.len = K(1.95); C.wid = 0.74; C.seat.set(0, K(0.84), K(-0.22)); C.hitch = null; C.hood = null;
  const fz = K(0.66), rz = K(-0.66), r = K(blk ? 0.3 : 0.33), tw = K(blk ? 0.09 : 0.11);
  // frame: twin spars from the steering head down to the swingarm pivot, a cradle under the battery
  const head = V3(0, K(0.98), K(0.43)), piv = V3(0, K(0.47), K(-0.2)), low = V3(0, K(0.3), K(0.18));
  for (const s of [-1, 1]) { tube(b, V3(s * K(0.06), head.y, head.z), V3(s * K(0.12), piv.y + K(0.12), piv.z + K(0.05)), K(0.03), frameM); tube(b, V3(s * K(0.12), piv.y + K(0.12), piv.z + K(0.05)), V3(s * K(0.1), piv.y, piv.z), K(0.03), frameM); }
  tube(b, head, low, K(0.032), frameM); tube(b, low, V3(0, K(0.32), K(-0.14)), K(0.03), frameM);
  for (const s of [-1, 1]) tube(b, V3(s * K(0.1), K(0.82), K(-0.2)), V3(s * K(0.08), K(0.86), K(-0.8)), K(0.02), frameM); // subframe
  // the battery box (bigger on the Movement + with the 72V battery), with a charge light
  const bw = K(style === "move" || car.batt ? 0.27 : 0.23), bh = K(style === "move" ? 0.4 : 0.36), bl = K(0.5);
  bx(b, bw, bh, bl, 0, K(0.62), K(0.1), M.dark, 0.18);
  bx(b, bw + 0.012, K(0.025), K(0.16), 0, K(0.75), K(0.18), car.batt ? new THREE.MeshBasicMaterial({ color: 0x6aff3a }) : M.glow, 0.18);
  if (car.batt) bx(b, bw + 0.014, K(0.08), K(0.14), 0, K(0.56), K(0.04), M.red, 0.18); // the "72V" sticker
  // the motor + controller by the pivot, a chain to the back sprocket
  cy(b, K(0.1), K(0.16), 0, K(0.36), K(-0.08), M.engine, 14, 0, Math.PI / 2); bx(b, K(0.12), K(0.1), K(0.18), K(0.1), K(0.42), K(-0.04), M.dark);
  tube(b, V3(K(0.09), K(0.36), K(-0.08)), V3(K(0.09), r, rz), K(0.012), M.dark); cy(b, K(0.1), 0.012, K(0.09), r, rz, M.chrome, 16, 0, Math.PI / 2);
  // swingarm + rear shock
  for (const s of [-1, 1]) tube(b, V3(s * K(0.08), piv.y, piv.z), V3(s * (tw / 2 + 0.03), r, rz), K(0.028), frameM);
  tube(b, V3(0, K(0.74), K(-0.18)), V3(0, K(0.45), K(-0.38)), K(0.035), car.brk ? gold : M.red);
  // plastics: shrouds over the battery (your color), a long flat seat, a rear fender that sweeps up, side number plates
  pod(C, { zf: K(0.48), zb: K(-0.06), w: K(0.17), b: K(0.58), tops: [[K(0.48), K(0.92)], [K(0.3), K(0.98)], [K(0.06), K(0.9)], [K(-0.06), K(0.82)]], round: K(0.1), top: 0.85 }, P);
  pod(C, { zf: K(0.12), zb: K(-0.66), w: K(0.12), b: K(0.78), tops: [[K(0.12), K(0.86)], [K(-0.2), K(0.88)], [K(-0.66), K(0.9)]], round: K(0.06) }, M.seat);
  pod(C, { zf: K(-0.52), zb: K(-1.02), w: K(0.1), b: K(0.82), tops: [[K(-0.52), K(0.9)], [K(-0.8), K(0.98)], [K(-1.02), K(1.06)]], round: K(0.08), top: 0.7 }, blk ? M.dark : P);
  for (const s of [-1, 1]) bx(b, 0.012, K(0.2), K(0.3), s * K(0.12), K(0.72), K(-0.62), accent, 0.15); // side number plates
  bx(b, K(0.08), K(0.035), 0.02, 0, K(0.96), K(-1.02), M.tail);
  // front end (turns with the bars): upside-down forks, a number plate with a round LED headlight, a front fender, bars
  const fork = new THREE.Group(); fork.position.set(0, 0, fz); b.add(fork); C.forks = [fork]; C.steerG = fork;
  for (const s of [-1, 1]) { tube(fork, V3(s * K(0.08), r, 0), V3(s * K(0.08), K(0.62), K(-0.1)), K(0.03), blk ? M.dark : M.chrome); tube(fork, V3(s * K(0.08), K(0.6), K(-0.1)), V3(s * K(0.075), K(1.02), K(-0.25)), K(0.038), blk ? M.dark : gold); }
  bx(fork, K(0.2), K(0.04), K(0.08), 0, K(1.0), K(-0.25), M.dark); tube(fork, V3(0, K(1.04), K(-0.26)), V3(0, K(1.1), K(-0.3)), K(0.02), M.dark);
  tube(fork, V3(-K(0.38), K(1.12), K(-0.31)), V3(K(0.38), K(1.12), K(-0.31)), K(0.016), blk ? M.dark : M.frame);
  for (const s of [-1, 1]) bx(fork, K(0.1), K(0.04), K(0.04), s * K(0.34), K(1.12), K(-0.31), M.seat);
  bx(fork, K(0.16), K(0.035), K(0.5), 0, r * 2 + K(0.05), K(0.04), blk ? M.dark : P, -0.1); // front fender
  bx(fork, K(0.24), K(0.24), K(0.03), 0, K(0.86), K(-0.1), blk ? M.dark : accent, -0.35); // number plate
  if (style !== "black") { const hl = new THREE.Mesh(new THREE.CylinderGeometry(K(0.06), K(0.06), 0.03, 14), M.light); hl.rotation.x = Math.PI / 2 - 0.35; hl.position.set(0, K(0.86), K(-0.08)); fork.add(hl); }
  bx(fork, K(0.08), K(0.05), 0.012, 0, K(1.09), K(-0.2), M.glow, -0.6); // the little screen
  // brakes: Ultra-B = huge rotors + gold calipers
  const rot = car.brk ? K(0.15) : K(0.11);
  cy(fork, rot, 0.008, -K(0.07), r, 0, M.frame, 18, 0, Math.PI / 2); cy(b, rot * 0.9, 0.008, -K(0.08), r, rz, M.frame, 18, 0, Math.PI / 2);
  bx(fork, 0.03, K(0.08), K(0.06), -K(0.08), r + rot * 0.7, -K(0.02), car.brk ? gold : M.dark); bx(b, 0.03, K(0.07), K(0.06), -K(0.09), r + rot * 0.7, rz + K(0.05), car.brk ? gold : M.dark);
  if (style === "move") { for (const s of [-1, 1]) bx(b, 0.012, K(0.05), K(0.4), s * K(0.175), K(0.86), K(0.2), M.white, 0.08); } // race stripes on the shrouds
  wheel(C, 0, fz, r, tw, 1, { bike: true }); wheel(C, 0, rz, r, tw * 1.15, 0, { bike: true });
}
BUILD.vargmx = (C) => { if (XBIKE.varg) realBike(C, 1.0, XBIKE.varg); else emoto(C, 1.13, "move"); };
BUILD.blackout = (C) => emoto(C, 0.94, "black");
BUILD.ultrab = (C) => emoto(C, 1.1, "ultra");
BUILD.move10 = (C) => emoto(C, 1.13, "move");

// ================================================================ the dirt kart
BUILD.dirtkart = (C) => {
  const b = C.body, P = C.paint;
  C.len = 2.35; C.wid = 1.5; C.seat.set(0, 0.36, -0.2); C.hitch = null; C.hood = null;
  bx(b, 0.95, 0.06, 2.05, 0, 0.28, 0, M.dark); // the floor pan
  for (const s of [-1, 1]) { tube(b, V3(s * 0.48, 0.32, 0.95), V3(s * 0.5, 0.32, -0.95), 0.035, P); tube(b, V3(s * 0.48, 0.32, 0.3), V3(s * 0.72, 0.36, 0.0), 0.03, P); tube(b, V3(s * 0.72, 0.36, 0.0), V3(s * 0.48, 0.32, -0.4), 0.03, P); } // side rails + nerf bars
  // the roll cage
  for (const s of [-1, 1]) { tube(b, V3(s * 0.45, 0.32, 0.55), V3(s * 0.38, 1.6, -0.05), 0.035, P); tube(b, V3(s * 0.45, 0.32, -0.55), V3(s * 0.38, 1.6, -0.4), 0.035, P); tube(b, V3(s * 0.38, 1.6, -0.05), V3(s * 0.38, 1.6, -0.4), 0.035, P); }
  for (const z of [-0.05, -0.4]) tube(b, V3(-0.38, 1.6, z), V3(0.38, 1.6, z), 0.035, P);
  tube(b, V3(-0.45, 0.32, 0.55), V3(0.45, 0.32, 0.55), 0.03, P);
  bx(b, 0.8, 0.03, 0.42, 0, 1.63, -0.22, M.dark); // roof panel
  // the nose: a bumper loop + a little hood, the seat, the steering wheel
  tube(b, V3(-0.4, 0.3, 1.12), V3(0.4, 0.3, 1.12), 0.03, M.dark); for (const s of [-1, 1]) tube(b, V3(s * 0.4, 0.3, 1.12), V3(s * 0.45, 0.32, 0.9), 0.03, M.dark);
  pod(C, { zf: 1.05, zb: 0.45, w: 0.36, b: 0.3, tops: [[1.05, 0.42], [0.7, 0.52], [0.45, 0.58]], round: 0.12 }, P);
  bx(b, 0.46, 0.08, 0.44, 0, 0.36, -0.22, M.seat); bx(b, 0.46, 0.5, 0.08, 0, 0.62, -0.48, M.seat, -0.25);
  tube(b, V3(0, 0.45, 0.6), V3(0, 0.72, 0.25), 0.02, M.dark);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 14), M.dark); sw.position.set(0, 0.74, 0.22); sw.rotation.x = -1.0; b.add(sw);
  // the engine behind the seat, an air filter and an exhaust
  bx(b, 0.42, 0.34, 0.36, 0.1, 0.5, -0.8, M.engine); bx(b, 0.2, 0.22, 0.2, 0.1, 0.78, -0.8, M.dark); cy(b, 0.09, 0.16, -0.18, 0.62, -0.78, M.red, 10, 0, Math.PI / 2);
  tube(b, V3(0.3, 0.5, -0.85), V3(0.42, 0.6, -1.12), 0.035, M.chrome);
  bx(b, 0.1, 0.05, 0.03, -0.3, 0.42, -1.04, M.tail); bx(b, 0.1, 0.05, 0.03, 0.3, 0.42, -1.04, M.tail);
  for (const s of [-1, 1]) bx(b, 0.12, 0.08, 0.04, s * 0.22, 0.42, 1.12, M.light);
  C.pipes.push(V3(0.42, 0.6, -1.14));
  for (const s of [-1, 1]) { wheel(C, s * 0.66, 0.78, 0.29, 0.22, 1); wheel(C, s * 0.7, -0.74, 0.34, 0.3, 0); }
};

// ================================================================ the bass boat
// A V hull lofted from cross-sections (pointy bow, wide flat transom), metal-flake paint on top, a darker bottom, gray
// carpet on the deck, a console with a windshield, two bucket seats, casting pedestals front + back, a big outboard and a
// trolling motor on the bow. (2 hidden "wheels" so the rest of the game can treat it like any ride.)
BUILD.bassboat = (C) => {
  const b = C.body, P = C.paint, carpet = new THREE.MeshLambertMaterial({ color: 0x6a6e78 });
  C.len = 6.4; C.wid = 2.3; C.seat.set(0.48, 1.0, -0.85); C.hitch = null; C.hood = null;
  const zf = 3.15, zb = -3.1, S = [];
  for (let z = zf; z > zb; z -= 0.12) S.push({ z }); S.push({ z: zb });
  const half = (z) => (z > 0.5 ? 1.12 * Math.sqrt(Math.max(0.0015, (zf - z) / (zf - 0.5))) : 1.12);
  const top = (z) => 0.8 + 0.14 * Math.max(0, (z - 1.4) / 1.75);
  const keel = (z) => (z > 2.0 ? (z - 2.0) * 0.42 : 0);
  // cross-section (counter-clockwise from the front): keel, right side, the deck across the top, left side
  const sec = (q) => { const w = half(q.z), t = top(q.z), k = keel(q.z), c = Math.max(k, 0.24); return [[0, k], [w * 0.5, Math.max(k, 0.1)], [w * 0.95, c], [w, Math.max(c, 0.34)], [w * 0.98, t], [-w * 0.98, t], [-w, Math.max(c, 0.34)], [-w * 0.95, c], [-w * 0.5, Math.max(k, 0.1)]]; };
  loft(b, S, sec, (k) => (k === 4 ? 2 : k === 0 || k === 1 || k === 7 || k === 8 ? 1 : 0), [P, C.paint2, carpet], true);
  // a chrome rub rail along the top edge
  for (let i = 0; i < S.length - 1; i += 1) { const z0 = S[i].z, z1 = S[i + 1].z; for (const s of [-1, 1]) tube(b, V3(s * half(z0), top(z0) - 0.02, z0), V3(s * half(z1), top(z1) - 0.02, z1), 0.025, M.chrome); }
  // the console (right side) with a smoked windshield, a steering wheel + a little screen; a passenger console on the left
  bx(b, 0.62, 0.62, 0.66, 0.5, top(0) + 0.3, -0.2, P); bx(b, 0.6, 0.3, 0.02, 0.5, top(0) + 0.76, 0.1, M.smoke, -0.5); bx(b, 0.3, 0.16, 0.02, 0.5, top(0) + 0.66, 0.02, M.glow, -0.5);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 16), M.dark); sw.position.set(0.5, top(0) + 0.62, -0.18); sw.rotation.x = -1.2; b.add(sw);
  bx(b, 0.62, 0.5, 0.6, -0.5, top(0) + 0.25, -0.2, P); bx(b, 0.6, 0.26, 0.02, -0.5, top(0) + 0.66, 0.06, M.smoke, -0.5);
  // two bucket seats + a back bench
  for (const s of [-1, 1]) { bx(b, 0.5, 0.18, 0.48, s * 0.5, top(0) + 0.1, -0.85, M.seat); bx(b, 0.5, 0.5, 0.12, s * 0.5, top(0) + 0.38, -1.12, M.seat, -0.12); }
  bx(b, 1.7, 0.3, 0.5, 0, top(0) + 0.12, -2.45, M.seat);
  // casting pedestal seats (front deck + back deck)
  for (const z of [1.9, -2.0]) { cy(b, 0.035, 0.42, 0, top(z) + 0.2, z, M.chrome, 8); bx(b, 0.42, 0.1, 0.4, 0, top(z) + 0.45, z, M.seat); bx(b, 0.42, 0.28, 0.08, 0, top(z) + 0.62, z - 0.2, M.seat, -0.1); }
  // the outboard: a tall black cowling on the transom, the leg down into the water, a prop
  const ob = new THREE.Group(); ob.position.set(0, top(zb), zb - 0.12); b.add(ob);
  bx(ob, 0.5, 0.62, 0.62, 0, 0.32, -0.18, M.dark); bx(ob, 0.52, 0.06, 0.64, 0, 0.32, -0.18, P); bx(ob, 0.44, 0.12, 0.54, 0, 0.66, -0.2, M.dark);
  bx(ob, 0.16, 1.05, 0.22, 0, -0.5, -0.18, M.dark); bx(ob, 0.36, 0.04, 0.42, 0, -0.62, -0.2, M.dark); cy(ob, 0.07, 0.2, 0, -0.92, -0.3, M.frame, 8, Math.PI / 2);
  for (let i = 0; i < 3; i++) bx(ob, 0.04, 0.3, 0.06, 0, -0.92, -0.42, M.frame, 0, 0, (i * Math.PI * 2) / 3);
  // the trolling motor on the bow, nav lights, rod locker + livewell lids
  tube(b, V3(0.08, top(zf - 0.3) + 0.02, zf - 0.3), V3(0.08, -0.45, zf + 0.05), 0.022, M.dark); cy(b, 0.08, 0.28, 0.08, -0.48, zf + 0.05, M.dark, 8, Math.PI / 2);
  bx(b, 0.07, 0.05, 0.05, 0.1, top(zf - 0.15) + 0.03, zf - 0.15, new THREE.MeshBasicMaterial({ color: 0x3aff6a })); bx(b, 0.07, 0.05, 0.05, -0.1, top(zf - 0.15) + 0.03, zf - 0.15, M.tail);
  for (const [x, z, w, d] of [[0.42, 1.0, 0.5, 1.3], [-0.42, 1.0, 0.5, 1.3], [0, -2.95, 1.2, 0.25]]) bx(b, w, 0.02, d, x, top(z) + 0.01, z, M.trim);
  // hidden wheels (so the rest of the game can treat it like any ride)
  for (const [x, z, f] of [[0.7, 1.8, 1], [-0.7, 1.8, 1], [0.7, -1.8, 0], [-0.7, -1.8, 0]]) { const w = wheel(C, x, z, 0.2, 0.2, f); w.pivot.visible = false; }
};
BUILD.hellcat = (C) => { if (XBIKE.hellcat) realCar(C, XBIKE.hellcat, { seat: V3(0.4, 0.32, -0.3), hood: V3(0, 1.02, 1.55), pipes: [V3(0.55, 0.28, -2.52), V3(-0.55, 0.28, -2.52)] }); else BUILD.muscle(C); };
BUILD.ram1500 = (C) => { if (XBIKE.ram1500) realCar(C, XBIKE.ram1500, { seat: V3(0.42, 0.95, 0.15), hood: V3(0, 1.36, 1.85), hitch: V3(0, 0.6, -2.78), pipes: [V3(0.62, 0.42, -2.66)] }); else BUILD.crew(C); };
BEDS.ram1500 = { y: 0.8, z: -1.82, front: -0.98, back: -2.66 };
BUILD.hatch89 = (C) => { if (XBIKE.hatch89) realCar(C, XBIKE.hatch89, { seat: V3(0.36, 0.3, -0.1), hood: V3(0, 0.86, 1.4), pipes: [V3(-0.5, 0.22, -1.98)] }); else BUILD.foxhatch(C); };
BUILD.ptcruise = (C) => {
  // a tall retro hatchback: round swoopy front fenders, an upright chrome grille, round headlights, a tall roof
  const b = C.body, P = C.paint;
  C.len = 4.4; C.wid = 1.9; C.seat.set(0.4, 0.42, -0.1); C.hitch.set(0, 0.55, -2.25); C.hood = V3(0, 1.08, 1.35);
  const S = shell(C, { zf: 2.15, zb: -2.12, w: 0.9, b: 0.4, s: 0.98, hood: 0.98, cowl: 1.08, roof: 1.72, ws: 0.9, wt: 0.15, rb: -2.02, wheels: [[1.35, 0.4], [-1.32, 0.4]], nose: 0.32, drop: 0.16, roofW: 0.8, hoodW: 0.82, taper: 0.06 });
  backGlass(C, S); pillar(C, S, -0.42, M.dark, 0.13); pillar(C, S, -1.45, P, 0.16);
  for (const z of [0.88, -0.42, -1.4]) seam(C, S, z); handle(C, S, -0.2); handle(C, S, -1.2); mirror(C, S, 0.82);
  // the big round front fenders + rear fender bulges
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), P); f.scale.set(0.5, 0.78, 1.25); f.position.set(s * 0.82, 0.56, 1.35); b.add(f); const r = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), P); r.scale.set(0.38, 0.62, 1.05); r.position.set(s * 0.86, 0.58, -1.32); b.add(r); }
  // the upright grille (chrome frame + bars) and round headlights in the fenders
  bx(b, 0.62, 0.42, 0.06, 0, 0.78, 2.16, M.chrome); for (let i = 0; i < 4; i++) bx(b, 0.52, 0.035, 0.07, 0, 0.64 + i * 0.09, 2.18, M.dark);
  for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), M.light); hl.rotation.x = Math.PI / 2; hl.position.set(s * 0.6, 0.74, 2.14); b.add(hl); const rg = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 16), M.chrome); rg.position.set(s * 0.6, 0.74, 2.16); b.add(rg); bx(b, 0.1, 0.34, 0.05, s * 0.75, 1.05, -2.13, M.tail); }
  bx(b, 1.7, 0.2, 0.18, 0, 0.42, 2.1, M.dark); bx(b, 1.76, 0.22, 0.18, 0, 0.46, -2.12, M.dark); bx(b, 0.08, 0.04, 0.05, 0, 1.6, -2.1, M.tail); // bumpers + a 3rd brake light
  bx(b, 1.3, 0.03, 0.08, 0, 1.75, -0.4, M.dark); bx(b, 1.3, 0.03, 0.08, 0, 1.75, -1.5, M.dark); // roof rails
  C.pipes.push(V3(-0.55, 0.32, -2.15));
  for (const [x, z, f] of [[0.8, 1.35, 1], [-0.8, 1.35, 1], [0.8, -1.32, 0], [-0.8, -1.32, 0]]) wheel(C, x, z, 0.35, 0.26, f);
};
// ================================================================ midsize prerunner, 2000s SUV, modern full-size, heavy duty
BUILD.midrunner = (C) => {
  // a midsize double-cab desert pickup: a sloped sporty nose, big body-color fender flares, a skid plate, an LED bar, a sport bar
  const b = C.body, P = C.paint;
  C.len = 5.4; C.wid = 2.2; C.seat.set(0.42, 0.94, 0.02); C.hitch.set(0, 0.62, -2.8); C.hood = V3(0, 1.34, 1.7);
  bx(b, 1.3, 0.2, 4.9, 0, 0.55, -0.05, M.dark); // frame
  const S = shell(C, { zf: 2.65, zb: -0.55, w: 0.95, b: 0.62, s: 1.3, hood: 1.28, cowl: 1.38, roof: 1.95, ws: 0.98, wt: 0.3, rb: -0.45, wheels: [[1.62, 0.45]], nose: 0.32, drop: 0.12, roofW: 0.84, hoodW: 0.9, taper: 0.06 });
  bedShell(C, { zf: -0.6, zb: -2.65, w: 0.95, b: 0.62, rail: 1.3, floor: 0.74, wheels: [[-1.68, 0.45]] });
  bx(b, 1.86, 0.56, 0.07, 0, 1.02, -2.645, P); bx(b, 1.76, 0.3, 0.06, 0, 1.15, -0.62, P); // tailgate + bed front
  backGlass(C, S); pillar(C, S, -0.02, M.dark, 0.12);
  for (const z of [0.9, -0.02, -0.5]) seam(C, S, z); handle(C, S, 0.12); handle(C, S, -0.38); mirror(C, S, 0.86);
  flare(C, S, 1.62, 0.45, P, 0.11); flare(C, S, -1.68, 0.45, P, 0.11);
  truckGrille(C, S, { y: 1.2, w: 1.14, h: 0.34, bars: 2 });
  for (const s of [-1, 1]) {
    bx(b, 0.34, 0.1, 0.05, s * 0.66, 1.12, 2.64, M.light, 0, 0, s * 0.15); // slim angled headlights
    bx(b, 0.1, 0.4, 0.06, s * 0.9, 1.05, -2.65, M.tail);
    bx(b, 0.012, 0.09, 1.5, s * 0.962, 1.12, -1.62, M.dark); bx(b, 0.012, 0.05, 1.1, s * 0.962, 0.98, -1.8, M.red); // bed-side stripes
    tube(b, V3(s * 0.82, 1.3, -0.9), V3(s * 0.7, 1.82, -1.0), 0.04, M.dark); // the sport bar
  }
  tube(b, V3(-0.7, 1.82, -1.0), V3(0.7, 1.82, -1.0), 0.04, M.dark);
  bx(b, 1.95, 0.26, 0.24, 0, 0.72, 2.66, M.dark); bx(b, 1.0, 0.07, 0.04, 0, 0.74, 2.79, M.light); // bumper + LED bar
  bx(b, 1.2, 0.06, 0.5, 0, 0.58, 2.5, M.frame, 0.25); // skid plate
  bx(b, 1.9, 0.22, 0.22, 0, 0.68, -2.72, M.dark);
  C.pipes.push(V3(0.6, 0.5, -2.72));
  for (const [x, z, f] of [[0.84, 1.62, 1], [-0.84, 1.62, 1], [0.84, -1.68, 0], [-0.84, -1.68, 0]]) wheel(C, x, z, 0.42, 0.34, f);
};
BEDS.midrunner = { y: 0.74, z: -1.62, front: -0.62, back: -2.6 };
BUILD.trail4 = (C) => {
  // a 2000s midsize 4x4 SUV: smooth body, gray lower cladding + flares, a hood scoop, roof rails, a little roof spoiler
  const b = C.body, P = C.paint;
  C.len = 4.8; C.wid = 2.04; C.seat.set(0.42, 0.9, -0.1); C.hitch.set(0, 0.6, -2.6); C.hood = V3(0, 1.36, 1.35);
  bx(b, 1.35, 0.2, 4.4, 0, 0.5, 0, M.dark);
  const S = shell(C, { zf: 2.42, zb: -2.38, w: 0.95, b: 0.58, s: 1.28, hood: 1.3, cowl: 1.4, roof: 1.95, ws: 0.92, wt: 0.28, rb: -2.25, wheels: [[1.45, 0.44], [-1.45, 0.44]], nose: 0.24, drop: 0.1, roofW: 0.86, hoodW: 0.9, taper: 0.06 });
  backGlass(C, S); pillar(C, S, -0.08, M.dark, 0.13); pillar(C, S, -1.15, P, 0.2);
  for (const z of [0.88, -0.08, -1.1]) seam(C, S, z); handle(C, S, 0.1); handle(C, S, -0.95); mirror(C, S, 0.8);
  flare(C, S, 1.45, 0.44, M.trim, 0.07); flare(C, S, -1.45, 0.44, M.trim, 0.07);
  truckGrille(C, S, { y: 1.24, w: 1.0, h: 0.3, bars: 3 });
  bx(b, 0.5, 0.07, 0.36, 0, 1.36, 1.85, M.dark); bx(b, 0.42, 0.05, 0.03, 0, 1.38, 2.03, M.grate); // the hood scoop
  for (const s of [-1, 1]) {
    const q = at(S, 0);
    for (const [z0, z1] of [[0.9, -0.9], [2.38, 1.98], [-1.98, -2.36]]) bx(b, 0.03, 0.24, z0 - z1, s * (q.wb + 0.012), 0.72, (z0 + z1) / 2, M.trim); // cladding
    bx(b, 0.36, 0.2, 0.05, s * 0.64, 1.12, 2.41, M.light); bx(b, 0.08, 0.12, 0.05, s * 0.88, 1.1, 2.39, M.white); // headlights + corner lights
    bx(b, 0.14, 0.08, 0.04, s * 0.7, 0.7, 2.53, M.light); // fog lights
    bx(b, 0.1, 0.42, 0.06, s * 0.88, 1.3, -2.38, M.tail);
    bx(b, 0.05, 0.06, 2.6, s * 0.74, 2.0, -0.75, M.dark); // roof rails
    bx(b, 0.16, 0.06, 1.8, s * 1.0, 0.56, 0, M.trim); // step bars
  }
  for (const z of [0.2, -1.6]) bx(b, 1.48, 0.04, 0.05, 0, 2.04, z, M.dark);
  bx(b, 1.5, 0.05, 0.22, 0, 1.94, -2.3, M.dark, -0.1); // roof spoiler
  bx(b, 1.92, 0.3, 0.22, 0, 0.72, 2.4, M.trim); bx(b, 1.9, 0.24, 0.22, 0, 0.7, -2.4, M.trim);
  C.pipes.push(V3(-0.65, 0.48, -2.42));
  for (const [x, z, f] of [[0.82, 1.45, 1], [-0.82, 1.45, 1], [0.82, -1.45, 0], [-0.82, -1.45, 0]]) wheel(C, x, z, 0.4, 0.3, f);
};
BUILD.fullsize = (C) => {
  // a modern full-size double cab: flat tall nose, a body-color bar across the grille, split LED headlights, a power-dome hood
  const b = C.body, P = C.paint;
  C.len = 6.15; C.wid = 2.12; C.seat.set(0.45, 1.02, 0.05); C.hitch.set(0, 0.62, -3.12); C.hood = V3(0, 1.58, 1.8);
  bx(b, 1.5, 0.22, 5.8, 0, 0.5, -0.1, M.dark);
  const S = shell(C, { zf: 3.0, zb: -0.95, w: 1.03, b: 0.62, s: 1.42, hood: 1.55, cowl: 1.6, roof: 2.04, ws: 1.15, wt: 0.38, rb: -0.85, wheels: [[1.92, 0.52]], nose: 0.12, drop: 0.04, roofW: 0.9, hoodW: 0.99, taper: 0.04 });
  bedShell(C, { zf: -1.0, zb: -3.0, w: 1.03, b: 0.62, rail: 1.42, floor: 0.74, wheels: [[-2.0, 0.52]] }); // (a 6.5 ft bed)
  bx(b, 2.02, 0.78, 0.07, 0, 1.02, -2.995, P); bx(b, 1.88, 0.32, 0.06, 0, 1.26, -1.02, P);
  backGlass(C, S); pillar(C, S, 0.02, M.dark, 0.14); pillar(C, S, -0.88, P, 0.14);
  for (const z of [1.1, 0.02, -0.82]) seam(C, S, z); handle(C, S, 0.2); handle(C, S, -0.66); mirror(C, S, 1.0);
  bx(b, 1.3, 0.62, 0.06, 0, 1.2, 3.012, M.dark); bx(b, 1.36, 0.06, 0.07, 0, 0.92, 3.03, M.chrome); bx(b, 1.36, 0.05, 0.07, 0, 1.06, 3.03, M.chrome); // the grille
  bx(b, 1.96, 0.13, 0.08, 0, 1.3, 3.03, P); // the big body-color bar across it
  for (const s of [-1, 1]) {
    bx(b, 0.34, 0.035, 0.05, s * 0.8, 1.45, 3.01, M.light); bx(b, 0.24, 0.15, 0.05, s * 0.8, 1.16, 3.0, M.light); // split headlights (LED strip up top)
    bx(b, 0.04, 0.03, 1.4, s * 0.42, 1.585, 2.1, P); // power-dome hood ridges
    bx(b, 0.1, 0.46, 0.06, s * 0.98, 1.17, -3.0, M.tail); bx(b, 0.18, 0.06, 1.9, s * 1.08, 0.6, 0.1, M.trim); // taillights, running boards
  }
  bx(b, 2.1, 0.32, 0.26, 0, 0.74, 3.06, M.chrome); bx(b, 1.7, 0.16, 0.22, 0, 0.54, 3.0, M.dark);
  bx(b, 2.08, 0.26, 0.24, 0, 0.68, -3.1, M.chrome); bx(b, 0.18, 0.18, 0.3, 0, 0.6, -3.24, M.dark); bx(b, 0.32, 0.05, 0.04, 0, 1.99, -0.94, M.tail);
  C.pipes.push(V3(-0.75, 0.52, -3.08));
  for (const [x, z, f] of [[0.86, 1.92, 1], [-0.86, 1.92, 1], [0.86, -2.0, 0], [-0.86, -2.0, 0]]) wheel(C, x, z, 0.46, 0.34, f);
};
BEDS.fullsize = { y: 0.74, z: -2.0, front: -1.04, back: -2.98 };
BUILD.hd2500 = (C) => {
  // a heavy-duty diesel crew cab with a long bed: very tall flat hood with a scoop, a giant grille, tow mirrors, cab lights
  const b = C.body, P = C.paint, amber = new THREE.MeshBasicMaterial({ color: 0xffa020 });
  C.len = 7.5; C.wid = 2.25; C.seat.set(0.46, 1.16, 0.2); C.hitch.set(0, 0.72, -4.22); C.hood = V3(0, 1.745, 2.0);
  bx(b, 1.6, 0.26, 7.0, 0, 0.6, -0.4, M.dark);
  const S = shell(C, { zf: 3.25, zb: -1.5, w: 1.06, b: 0.72, s: 1.55, hood: 1.72, cowl: 1.76, roof: 2.2, ws: 1.32, wt: 0.55, rb: -1.38, wheels: [[2.1, 0.56]], nose: 0.12, drop: 0.04, roofW: 0.92, hoodW: 1.02, taper: 0.04 });
  bedShell(C, { zf: -1.55, zb: -3.95, w: 1.06, b: 0.72, rail: 1.55, floor: 0.86, wheels: [[-2.7, 0.56]] }); // (an 8 ft bed)
  bx(b, 2.08, 0.84, 0.07, 0, 1.13, -3.945, P); bx(b, 1.94, 0.34, 0.06, 0, 1.38, -1.57, P);
  backGlass(C, S); pillar(C, S, 0.0, M.dark, 0.15); pillar(C, S, -1.4, P, 0.16);
  for (const z of [1.28, 0.0, -1.4]) seam(C, S, z); handle(C, S, 0.2); handle(C, S, -1.2); mirror(C, S, 1.18, true);
  flare(C, S, 2.1, 0.56, M.trim, 0.05); flare(C, S, -2.7, 0.56, M.trim, 0.05);
  bx(b, 0.62, 0.1, 0.7, 0, 1.78, 2.6, M.dark); bx(b, 0.56, 0.06, 0.04, 0, 1.8, 2.96, M.grate); // the hood scoop
  bx(b, 1.74, 0.86, 0.05, 0, 1.3, 3.262, M.chrome); bx(b, 1.6, 0.74, 0.06, 0, 1.3, 3.268, M.dark); // the giant grille
  for (const y of [1.05, 1.3, 1.55]) bx(b, 1.6, 0.07, 0.07, 0, y, 3.28, M.chrome);
  for (const s of [-1, 1]) {
    bx(b, 0.16, 0.44, 0.05, s * 0.93, 1.36, 3.25, M.light); // tall headlights
    bx(b, 0.08, 0.12, 0.12, s * 0.6, 0.62, 3.42, M.red); // tow hooks
    bx(b, 0.1, 0.5, 0.06, s * 1.0, 1.3, -3.95, M.tail); bx(b, 0.22, 0.06, 2.8, s * 1.12, 0.66, -0.1, M.trim);
  }
  for (let i = -2; i <= 2; i++) bx(b, 0.1, 0.05, 0.07, i * 0.22, 2.225, 0.5, amber); // cab lights on the roof
  bx(b, 2.24, 0.36, 0.3, 0, 0.84, 3.32, M.chrome); bx(b, 1.9, 0.18, 0.24, 0, 0.6, 3.26, M.dark);
  bx(b, 2.16, 0.3, 0.26, 0, 0.8, -4.04, M.chrome); bx(b, 0.18, 0.18, 0.3, 0, 0.7, -4.2, M.dark); bx(b, 0.34, 0.05, 0.04, 0, 2.15, -1.4, M.tail);
  cy(b, 0.05, 0.12, 0, 0.92, -2.7, M.chrome, 8); // gooseneck ball
  C.pipes.push(V3(0.8, 0.6, -4.0));
  for (const [x, z, f] of [[0.9, 2.1, 1], [-0.9, 2.1, 1], [0.9, -2.7, 0], [-0.9, -2.7, 0]]) wheel(C, x, z, 0.5, 0.38, f);
};
BEDS.hd2500 = { y: 0.86, z: -2.75, front: -1.6, back: -3.9 };
// ================================================================ ✈️ airplanes (flight.js flies them)
// a smooth round fuselage: a lathe spun around the z axis. prof = [[z, radius], ...] from the tail to the nose
// (sx squeezes it sideways, sy squashes it up/down, seg = how round)
function fuselage(C, prof, y, mat, sx = 0.88, sy = 1, seg = 18) {
  const g = new THREE.LatheGeometry(prof.map(([z, r]) => new THREE.Vector2(Math.max(0.002, r), z)), seg);
  g.rotateX(Math.PI / 2); g.scale(sx, sy, 1); g.translate(0, y, 0);
  const m = new THREE.Mesh(g, mat); C.body.add(m); return m;
}
// a wing (both sides): span = one side's length, from x0 out. root/tip = how deep (front to back) it is at the
// body / at the tip, sweep = how far back the tip sits, up = how much the tip rises (dihedral)
function wings(C, o, mat) {
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(o.span, o.thick, o.root, 6, 1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / o.span + 0.5, c = o.root + (o.tip - o.root) * u;
      p.setZ(i, (p.getZ(i) / o.root) * c - (o.sweep || 0) * u); p.setY(i, p.getY(i) * (1 - 0.35 * u) + (o.up || 0) * u);
      p.setX(i, s * (o.x0 + u * o.span));
    }
    if (s < 0) g.index.array.reverse(); // (mirrored: flip the triangles so they face out)
    g.computeVertexNormals(); g.translate(0, o.y, o.z);
    C.body.add(new THREE.Mesh(g, mat));
  }
}
// the tail fin, leaning back
function fin(C, x, y0, z, h, root, tip, lean, mat) {
  const g = new THREE.BoxGeometry(0.07, h, root, 1, 4, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getY(i) / h + 0.5; p.setZ(i, (p.getZ(i) / root) * (root + (tip - root) * u) - lean * u); }
  g.computeVertexNormals(); g.translate(x, y0 + h / 2, z); const m = new THREE.Mesh(g, mat); C.body.add(m); return m;
}
// the spinning propeller (C.prop: animateCar spins it)
function propeller(C, y, z, len, mat) {
  const p = new THREE.Group(); p.position.set(0, y, z); C.body.add(p);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, len, 0.035), mat || M.dark); b.position.y = s * len / 2; b.rotation.y = s * 0.25; p.add(b); }
  const blur = new THREE.Mesh(new THREE.CircleGeometry(len, 24), new THREE.MeshBasicMaterial({ color: 0xcfd6de, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  blur.position.z = 0.02; p.add(blur); p.userData.blur = blur;
  C.prop = p; C.anim = [...(C.anim || []), p];
  return p;
}
// Sky Whale Jumbo Jet: a giant 4-engine airliner (models/jumbojet.bin, made from GamerGunner's airplane model: the red
// stripes take your paint color). The model flies with its wheels up, so the game adds the landing gear.
function realPlane(C, P) {
  const H = P.hdr, mat = { paint: C.paint, white: M.white, gray: M.frame, dark: M.dark };
  for (const p of P.body) C.body.add(new THREE.Mesh(toCreasedNormals(p.geo, 0.6), mat[p.mat] || M.white));
  C.len = H.len; C.wid = H.wid; C.span = H.span; C.hood = null; C.hitch.set(0, 0, -60); C.plane = true;
  const g = H.gear; C.seat.set(0.5, g.nose.y + 1.6, g.nose.z + 2.5);
  // the 4 engines: smooth covers built here (the model's own fell apart when it got shrunk), at the model's engine spots
  C.fans = [];
  for (const e of H.engines || []) {
    const r = e.r, L = e.len * 1.5, z0 = e.z + e.len * 0.5;
    const cow = new THREE.LatheGeometry([[r * 0.5, -L], [r * 0.62, -L * 0.75], [r * 0.95, -L * 0.42], [r * 1.05, -L * 0.15], [r * 1.02, 0], [r * 0.9, 0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 22);
    cow.rotateX(Math.PI / 2); cow.translate(e.x, e.y, z0); C.body.add(new THREE.Mesh(cow, M.cowl || (M.cowl = new THREE.MeshLambertMaterial({ color: 0xf4f4f4, side: THREE.DoubleSide }))));
    const inlet = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 22), M.dark); inlet.position.set(e.x, e.y, z0 - 0.25); C.body.add(inlet);
    const fan = new THREE.Group(); fan.position.set(e.x, e.y, z0 - 0.2); C.body.add(fan); C.fans.push(fan);
    for (let i = 0; i < 12; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.1, r * 0.8, 0.02), M.frame); bl.position.y = r * 0.45; const arm = new THREE.Group(); arm.rotation.z = (i / 12) * Math.PI * 2; bl.rotation.y = 0.5; arm.add(bl); fan.add(arm); }
    cy(fan, r * 0.22, 0.35, 0, 0, 0.12, M.frame, 12, Math.PI / 2, 0, 0.02); // (the spinner in the middle)
    cy(C.body, r * 0.42, L * 0.3, e.x, e.y, z0 - L * 1.08, M.dark, 14, -Math.PI / 2, 0, r * 0.12); // exhaust cone
    bx(C.body, 0.22, 0.6, e.len * 1.1, e.x, e.y + r + 0.2, z0 - L * 0.45, M.white); // the pylon up to the wing
  }
  C.anim = [...(C.anim || []), ...C.fans];
  // nose gear (2 wheels) + the two main gear legs (2 wheels each). They fold up into the belly (G, gearUp)
  const n0 = C.body.children.length;
  tube(C.body, V3(0, g.nose.y + 0.3, g.nose.z), V3(0, 0.5, g.nose.z), 0.13, M.frame);
  wheel(C, 0.3, g.nose.z, 0.5, 0.32, true); wheel(C, -0.3, g.nose.z, 0.5, 0.32, true);
  for (const s of [-1, 1]) {
    const x = s * g.main.x; tube(C.body, V3(x, g.main.y + 0.3, g.main.z), V3(x, 0.6, g.main.z), 0.2, M.frame); bx(C.body, 0.3, 0.2, 2.1, x, 0.62, g.main.z, M.frame);
    wheel(C, x, g.main.z + 0.75, 0.6, 0.5, false); wheel(C, x, g.main.z - 0.75, 0.6, 0.5, false);
  }
  const low = Math.min(g.main.y, g.nose.y, ...(H.engines || []).map((e) => e.y - e.r * 1.05));
  gearUp(C, n0, Math.max(0.3, Math.min(2.5, low - 0.05)));
}
// the landing gear legs (everything added to the body since n0) go in one group that folds up into the plane;
// drop = how far the plane sinks onto its belly with the gear up (animateCar: st.gear 1 = down, 0 = up)
function gearUp(C, n0, drop) {
  const g = new THREE.Group(), parts = C.body.children.slice(n0); C.body.add(g); for (const o of parts) g.add(o);
  C.gearGrp = g; C.bellyDrop = drop; C.anim = [...(C.anim || []), g];
}
BUILD.jumbo = (C) => { if (XBIKE.jumbo) realPlane(C, XBIKE.jumbo); else BUILD.bushplane(C); };
// Puddle Jumper Bush Plane: a yellow high-wing plane with a roomy cabin, wing struts and big fat tundra tires
BUILD.bushplane = (C) => {
  const b = C.body, P = C.paint, Y = 1.4;
  C.len = 7.0; C.wid = 1.8; C.seat.set(0, 1.05, 0.35); C.hitch.set(0, 0, -20); C.hood = null; C.plane = true;
  fuselage(C, [[-3.5, 0.08], [-3.2, 0.15], [-2.2, 0.36], [-0.8, 0.6], [0.4, 0.66], [1.6, 0.62], [2.6, 0.5], [3.05, 0.34], [3.12, 0.02]], Y, P, 0.82, 1.05, 8);
  for (const s of [-1, 1]) { bx(b, 0.03, 0.08, 4.6, s * 0.5, 1.25, -0.5, M.dark); bx(b, 0.03, 0.05, 1.4, s * 0.47, 1.1, 1.9, M.dark, -0.1); } // black stripes
  cy(b, 0.17, 0.3, 0, Y, 3.25, M.chrome, 12, Math.PI / 2, 0, 0.03); // spinner
  propeller(C, Y, 3.2, 1.15);
  // cabin: windshield, side windows, a roof the wing sits on
  bx(b, 0.95, 0.5, 0.06, 0, 1.95, 1.2, M.glass, -0.45);
  for (const s of [-1, 1]) { bx(b, 0.03, 0.42, 1.5, s * 0.55, 1.75, 0.35, M.glass); bx(b, 0.03, 0.4, 0.06, s * 0.555, 1.75, -0.42, P); }
  bx(b, 1.0, 0.25, 1.8, 0, 2.05, 0.3, P);
  wings(C, { span: 5.1, x0: 0.25, root: 1.6, tip: 1.45, thick: 0.16, sweep: 0, up: 0.1, y: 2.25, z: 0.35 }, P);
  for (const s of [-1, 1]) { tube(b, V3(s * 0.55, 1.0, 0.55), V3(s * 2.7, 2.18, 0.7), 0.04, M.dark); tube(b, V3(s * 0.55, 1.0, 0.2), V3(s * 2.7, 2.18, -0.05), 0.04, M.dark); } // wing struts
  wings(C, { span: 1.55, x0: 0.08, root: 1.0, tip: 0.75, thick: 0.08, sweep: 0.08, up: 0, y: 1.6, z: -3.0 }, P);
  fin(C, 0, 1.55, -3.1, 1.15, 1.15, 0.7, 0.3, P);
  // fat tires on a spring gear, + a nose wheel (they fold up too)
  const n0 = b.children.length;
  tube(b, V3(0, 0.95, 2.4), V3(0, 0.3, 2.45), 0.05, M.frame);
  for (const s of [-1, 1]) { tube(b, V3(s * 0.4, 0.88, 1.05), V3(s * 1.12, 0.45, 1.0), 0.05, M.frame); tube(b, V3(s * 0.4, 0.88, 0.45), V3(s * 1.12, 0.45, 1.0), 0.05, M.frame); }
  gearUp(C, n0, 0.68);
  bx(b, 0.08, 0.06, 0.12, 5.38, 2.25, 0.4, M.tail); bx(b, 0.08, 0.06, 0.12, -5.38, 2.25, 0.4, new THREE.MeshBasicMaterial({ color: 0x2aff6a }));
  wheel(C, 0, 2.45, 0.27, 0.15, true); wheel(C, 1.15, 1.0, 0.44, 0.3, false); wheel(C, -1.15, 1.0, 0.44, 0.3, false);
};

// Thunderhawk X-9 Fighter Jet: a sleek gray delta-wing jet with a bubble canopy, twin tails and a big afterburner
BUILD.fighter = (C) => {
  const b = C.body, P = C.paint, Y = 1.35;
  C.len = 11.5; C.wid = 2.2; C.span = 8.4; C.seat.set(0, 1.55, 2.0); C.hitch.set(0, 0, -30); C.hood = null; C.plane = true;
  fuselage(C, [[-5.6, 0.42], [-5.2, 0.5], [-3.6, 0.62], [-1.2, 0.72], [1.2, 0.7], [3.0, 0.55], [4.6, 0.32], [5.6, 0.12], [5.9, 0.01]], Y, P, 1.25, 0.8, 16);
  // the bubble canopy + a dark nose cone + the intakes on the sides
  const can = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), M.glass); can.scale.set(1, 0.85, 2.6); can.position.set(0, Y + 0.48, 2.0); b.add(can);
  cy(b, 0.2, 0.9, 0, Y, 5.55, M.dark, 10, Math.PI / 2, 0, 0.01);
  for (const s of [-1, 1]) { bx(b, 0.42, 0.62, 2.6, s * 0.95, Y - 0.12, 0.6, P); bx(b, 0.38, 0.52, 0.06, s * 0.95, Y - 0.12, 1.92, M.dark); }
  // delta wings, little front canards, twin leaning tails, tail planes
  wings(C, { span: 3.6, x0: 0.55, root: 5.2, tip: 1.0, thick: 0.14, sweep: 2.6, up: -0.05, y: Y - 0.05, z: -1.2 }, P);
  wings(C, { span: 1.0, x0: 0.6, root: 0.9, tip: 0.35, thick: 0.06, sweep: 0.3, up: 0.05, y: Y + 0.1, z: 3.1 }, P);
  wings(C, { span: 1.7, x0: 0.6, root: 1.6, tip: 0.6, thick: 0.08, sweep: 0.8, up: 0, y: Y - 0.1, z: -4.6 }, P);
  for (const s of [-1, 1]) { const f = fin(C, s * 0.75, Y + 0.25, -4.3, 1.9, 2.2, 0.8, 1.2, P); f.rotation.z = -s * 0.32; }
  for (const s of [-1, 1]) { bx(b, 0.04, 0.1, 3.2, s * 0.62, Y + 0.42, -1.0, M.dark); bx(b, 0.08, 0.06, 0.12, s * 4.15, Y - 0.08, -2.8, s > 0 ? M.tail : new THREE.MeshBasicMaterial({ color: 0x2aff6a })); } // stripes, wingtip lights
  // the jet nozzle + the afterburner flame (C.jetFlame: jets.js makes it roar when you go fast)
  cy(b, 0.42, 0.7, 0, Y, -5.75, M.dark, 14, Math.PI / 2, 0, 0.36);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.6, 12), M.flame); fl.rotation.x = -Math.PI / 2; fl.position.set(0, Y, -7.3); b.add(fl); C.jetFlame = fl; C.anim = [...(C.anim || []), fl];
  // landing gear (folds up)
  const n0 = b.children.length;
  tube(b, V3(0, Y - 0.4, 3.6), V3(0, 0.3, 3.65), 0.06, M.frame);
  for (const s of [-1, 1]) tube(b, V3(s * 1.0, Y - 0.4, -1.4), V3(s * 1.25, 0.4, -1.45), 0.07, M.frame);
  gearUp(C, n0, 0.75);
  wheel(C, 0, 3.65, 0.3, 0.18, true); wheel(C, 1.25, -1.45, 0.4, 0.28, false); wheel(C, -1.25, -1.45, 0.4, 0.28, false);
};

BUILD.lawntractor = (C) => mower(C, false, true);
BUILD.cruiser = (C) => police(C, false);
BUILD.interceptor = (C) => police(C, true);

// ---------------------------------------------------------------- the broken-down car for the tow job (no driver)
export function brokenCar(color = 0x8a9aa8) {
  const C = buildCar({ id: "sports", paint: color, rims: "black", tires: "street", engine: 0, limit: 1, lift: 0, neon: 0, dirt: 0.3 });
  C.body.remove(C.rider.root); C.rider = null;
  const smoke = new THREE.Group(); C.body.add(smoke); C.smoke = smoke;
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshLambertMaterial({ color: 0x9a9a9a, transparent: true, opacity: 0.6 })); s.position.set(0, 1 + i * 0.4, 1.5); smoke.add(s); }
  return C;
}
