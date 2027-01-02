// v10.0: the Synapse Codex, an in-game guide to everything the mod adds, and the home of the neural brain's stats.
// Opened from the main menu ("Synapse Codex"), the pause menu, or Settings > Synapse.
//   Welcome      what the mod is, how to start, what is new
//   Neural brains: one card per neural brain: experience, kills and deaths, what it likes to do, its learning curve
//   Unit lines   every line, tier by tier; click a unit for its database page
//   Bosses       who they are, where they come from, what they do
//   Command      stances, neural commands, veterancy
//   Production   warp gates, walking factories, boss summoning
//   War economy  the five earned materials and the giant-killer turrets (v11.0)
//   World        maps, the Spar, wildlife
// The first time a new version runs, a short "what's new" window offers to open the Codex.
const $Color = Color, $Math = Math, $Vars = Vars, $Core = Core, $Draw = Draw, $EventType = EventType, $Log = Log;
const FLASH = require("flashwarn");      // v17.3: the what's-new window waits for the flash warning
const VERSION = "14.0";
const NEWS = [
    ["Walking suppliers (23.9)", "The whole Cradle line locks onto factories now and supplies those around it with points, which they turn into whatever they are short of, like Multimetal and OmniMetal do: 1 a second from a Crib, 75 from a Demiurge. Each one has two small healing guns, green for buildings and blue for units. The Crib builds tier 0 units, and walking factories no longer build what you have not researched. A Baby Proteus hatches in the Micro Fabricator and grows up into the real one. At most 32 animals live on a map, and at most 6 of them are Dunefangs."],
    ["The Crib locks on (23.8)", "The smallest walking factory climbs onto a factory and holds on: that one works 50% faster and gets back 15% of the items it uses. Idle Cribs look for a free factory near them, a move order onto a factory sends one there, and an order to go elsewhere makes it let go. Driving one: Shift, or the button on phones."],
    ["Walking factories repaired (23.7)", "The Cradle line has proper legs, walks round walls instead of into them, has two and a half times the health, and shoots down bullets and missiles with point defense guns. It still has nothing against attackers: guard it. Units now look only as far as they can shoot, plus two blocks; giants keep their far sight."],
    ["Smoother on phones (23.6)", "The mod needs about a third less time per frame on phones, with smaller hitches during fights. Scripts share one list of units, those of giant units sleep while there is none, and the enemies learn on a second processor core. Nothing about units, blocks or balance has changed."],
    ["First steps and nests (23.5)", "Four small beginner sectors around Ground Zero, a generator for 1 copper and 1 lead, and two lines of generators that live on nearby enemies or nearby cliffs. Stingflies have nests, a snake called Dunefang digs burrows in the sand, the Dinghy is very fast and rams, and there is a drill of 24 x 24 tiles. Settings > Synapse has a switch for all jokes."],
    ["Bases and prizes (23.4)", "The higher Crawlers and Novas have thicker legs. Ironvein Assembly is strong at the front and light inside, Cinder Forges is armed against aircraft and weak on the ground, and Overrun Foundry feeds its town from one corner through Wormhole Conveyors. Capturing the late sectors opens the research of tier VIII, IX and X units and of the last turrets; the text of each sector says which."],
    ["Five campaign levels (23.3)", "After the Planetary Launch Terminal come five late levels on Serpulo: Ironvein Assembly, Cinder Forges, Marrow Basin, Overrun Foundry and The Last Arsenal. Their factories feed their turrets, so cutting a supply line silences guns. Tier 0 units turn up in early enemy waves, computer teams open their Titanic Doors for their army, and building menus stay on the screen at every zoom."],
    ["Phone buttons and floating guns (23.2.2)", "On phones the Upgrade all, Walled and Sandbox buttons sit in the top right corner now, out of the way. Seven of the smallest units (Dab, Twinkle, Stiletto, Matchstick, Minnow, Sprat, Dinghy) have no separate gun any more and shoot out of their body; guns that floated beside the Ascendant and the Hornwork sit on the hull."],
    ["Maps and campaign on phones (23.2.1)", "On Android the mod stopped halfway through loading, so maps and saves showed \"corrupted or invalid map file\" and the campaign crashed. Everything loads now."],
    ["Phones (23.2)", "Synapse is one download for computers and phones now. Phones load half-size sprites, a quarter of the memory, and the pictures of the giant units only when one appears; computers get the full-size sprites as before. On phones the 2000 x 2000 and 3000 x 3000 maps are hidden, because no phone has the memory for them, and maps from 900 x 800 up carry a warning. Vehicle parts are in the Units section there."],
    ["Frozen shots (23.2)", "A turret or shot that stops being updated by the game (seen once: a Fuse frozen in the middle of its shot) is started again or removed within a few seconds."],
    ["Sandbox tools (23.2)", "The damage and healing tools of the unit menu work on buildings too, with a click or over an area."],
    ["Fixes (23.2)", "The \"Unit cap reached\" sign of the Warp Gates no longer follows you into other saves and maps. Breaking blocks no longer crashes in changed versions of the game such as Foo's Client. Bombs, bolts and drop pods in flight, and Menders that a shutdown had switched off, are cleaned up when you change maps. Cliff shading and shockwaves are drawn precisely on phones."],
    ["Healing turrets (23.1)", "Three turrets heal your buildings now, in place of the Renewal Projector, Rebirth Spire and Sanctum Spire (old ones turn into them). Renewal Beam: a steady beam that swings round very fast and locks on, 45 blocks, 8% a second. Rebirth Cannon: the beam plus orbs that split into six seeking ones, 70 blocks. Sanctum Star: every 8 seconds a star flies up to 250 blocks to where most damage is, heals along its way, then bursts and rebuilds up to 12 destroyed blocks with materials from your core. More range, less healing in total than before. Phase Fabric makes them heal half as much again."],
    ["One tier 2 reconstructor (23.1)", "The Basic Reconstructor turns every tier 1 unit into tier 2: ground, air and naval. It stands right before the Additive Reconstructor in the menu, no longer in a size picker, and can be built on shallow water. Air and Naval Reconstructors in old saves keep working."],
    ["Conveyors, junctions, cores (23.1)", "Junctions pass about 19 items a second instead of 13, more than a titanium conveyor brings; Hyper Junctions about 25. Titanium conveyors, walled ones and the Titanium Bridge Conveyor never take part in a power grid. Core: Shard is in the size picker of the cores; place it over a Spark or Kernel."],
    ["Bigger Multimetal and OmniMetal factories (23.1)", "New: Industrial (4x4) and Titanic (8x8) Multimetal Smelter, Industrial (6x6) and Titanic (12x12) Omni Forge. They give more metal for the same materials than the small ones."],
    ["Rest while paused (23.1)", "When the game is paused and nobody touches it for 4 seconds, it drops to 8 frames a second, after 30 seconds to 3. Any key or mouse movement wakes it. Not in multiplayer."],
    ["Drills, bridges and walls redrawn (23.1)", "New sprites for all drill upgrades, oil rigs, magma taps, mini drills, bridge upgrades and all walls of 3x3 and larger. 1x1 and 2x2 walls have the game's own sprites again."],
    ["Vehicles without limits (23.0)", "Vehicles can be marked out and launched at any size. The first 25 tiles of hull are free, then every tile costs 0.3 energy a second. New: Small Vehicle Core (1x1). Vehicle Engines make a little power by themselves, even without fuel. The deconstruction area (hold right click and drag) can be any size."],
    ["Packed Multimetal and gate costs (23.0)", "Multimetal must be pressed into a Multimetal Block (5 Multimetal, in the 1x1 Multimetal Packer) before a factory takes it as a stand-in; the Omni Forge takes blocks too. A conveyor that brings loose Multimetal into a factory now stops, so put a Packer in front. Turrets still fire it loose. Warp Gates and their higher units cost Multimetal, OmniMetal, Duranium and Quadanium; a gate keeps the OmniMetal its recipe needs."],
    ["New blocks to look at (23.0)", "Redrawn in the game's own block style: vehicle parts, items and canisters, factories with their Industrial and Titanic sizes, Warp Gates and late reconstructors, payload blocks and flingers, launch pads, shock mines, batteries, nodes, turbines, reactors and lights."],
    ["Drill crash (22.4)", "Selecting or placing a Mechanical Drill, Pneumatic Drill, Water Extractor or Oil Extractor could crash the game. Fixed."],
    ["Calm hovers and helicopters (22.3)", "Scourge, its Striker, Ravager, Devastator, Annihilator and Hurricane, and the helicopters Peregrine, Gyrfalcon, Condor, Lammergeier, Roc and Simurgh, are redrawn with large, quiet facets like the giants of 22.2: pale noses, dark tails and fewer, clearer lights. Their guns, bombs and the great blades of Devastator and Annihilator match. Shapes, rotors, ramming and the sliding knife are unchanged."],
    ["Calm plates on the giants (22.2)", "The big units of five lines wore so many small plates that they shimmered. Panacea to Elysium, Blight to Pandemic, Furnace to Vulcan, Colossus to Armageddon and the walking factories Atelier to Demiurge are redrawn with large, quiet facets, bright in front and dark behind, like the small hand-painted tiers of their own line. Shapes, guns and Armageddon's four wheels stay as they were."],
    ["New legs for the fortresses (22.2)", "Redoubt to Acropolis walk on new legs: two armor shells with a piston between them, a round knee with a light in it and a foot with three broad toes. The old ones were still flat and dark."],
    ["Balance: Plague (22.2)", "Its brood missiles were shot down or caught by shields before they arrived. They now fan out, fly faster and have 6000 health and real armor instead of 700 health, but each one does only about a tenth of the damage. In test duels Plague now beats Imperator, the Dagger of its tier, slowly and by wearing it down."],
    ["Painted by hand (22.1)", "Epsilon, Zeta, Eta and Ascendant, the core units you fly, are painted facet by facet, straight on from Gamma, with new guns. So are 42 small and middle units: Dab to Buttress, Mote to Pall, Cinder to Smelter, Skiff to Reaver, Kestrel to Goshawk, Pike to Juggernaut, Cradle to Workshop, Pox, Hirudo, Leechling, Sporeling, Plaguegrub, Glimmer, Flicker, Speck, Hearthguard and Forgehand."],
    ["Burrowers and fortresses (22.1)", "Fissure to Pangaea lose the criss-cross pattern and get big calm facets. Redoubt to Acropolis are now walls of great plates round their gun platforms, bright on top like the game's own units, with a light in your team's color in the middle."],
    ["Paragrim and Warhammer (22.1)", "Paragrim is an empty hood with two burning eyes and a torn cloak. Warhammer has a ram as wide as the road, clamps over bare tracks and the drum of its chain in the middle."],
    ["Every vanilla line its own skin (22.1)", "The big Daggers, Novas, Monos, Crawlers, battleships and support ships used the same surface and the same crystals. Each line now has its own: riveted panels for the Monos, long lines for the Novas, overlapping plates for the Crawlers, and crystals of another shape for each."],
    ["Balance (22.1)", "Contagion sends out roots of rot that drain the three nearest ground enemies through their armor and mend it, and it is faster. Devastator throws its blades almost twice as often and they turn a little towards the target. Pestis, Plague, Contagion and Devastator have more health, and the creatures of Plague bite harder. Against the Dagger of their tier Contagion and Devastator now win narrowly, Pestis draws, and Plague still loses, but by less."],
    ["The night of the redraws (22.0)", "About 110 units have a new look, drawn in five new ways, one for each kind of machine, after the game's own giants (Reign, Corvus, Toxopid, Omura, Navanax, Oct and the tanks of Erekir), so they no longer look as if they came from one mold. The entries below say what changed."],
    ["Open jaws: the Dab line (22.0)", "All eleven Dab units are redrawn. Each tier is wider than the last and curves inward like an open jaw, without teeth. New ability from Balm on, Open Jaws: shots that fly into the mouth are swallowed and feed a light between the jaws; when it is full it blooms into a wave that heals units and blocks."],
    ["New tanks (22.0)", "Pike to Armageddon are redrawn after the tanks of Erekir, in Serpulo's colors, with new turrets and tracks. Armageddon keeps its four wheels. New ability from Halberd on, Payback: what hits the front armor is stored, and when the marks in front are all lit the armor throws it back as a fan of slag."],
    ["Hover units: Slipstream (22.0)", "Skiff to Hurricane have a calmer look with long lines that flow along the hull. At speed they push a bow wave and leave a wake that carries allied hover units along faster, and Cutter, Marauder, Scourge, Devastator, Annihilator and Hurricane now ram what is in their way and throw it aside. Skiff's ram, Corsair's sliding blade and the dashes are as before."],
    ["Helicopters: Decoy Flares (22.0)", "The whole line wears riveted panels like a real aircraft. From Merlin on they drop flares that homing shots and missiles chase instead of them, and the wind of their rotors slows small ground units below."],
    ["Motes: Hatching (22.0)", "The Mote line is covered in overlapping plates like the shell of an insect. From Wisp on, enemies that die near them burst into Sporelings."],
    ["Fire warriors: Kindled (22.0)", "New plates for the whole Matchstick line. From Ember on they heat up while enemies are close; at full heat a ring of embers burns everything around them for six seconds. Water puts it out."],
    ["The vanilla lines grow up (22.0)", "Dominion to Paramount, Magnetar to Genesis, Dodeca to Apeiron, Theraphos to Nyxarach, Bowhead to Tiamat, Glaucus to Thalassa and Corona to Occultation are redrawn closer to the vanilla units they follow, and the big Crawlers are slimmer."],
    ["Bosses and walking factories (22.0)", "Harbinger, Worldforge, Warmonger, Radiance, Apache, the Burning God and all walking factories have the new plates. Amalgam is welded together again from the giants as they look now."],
    ["Balance (22.0)", "Every line fought the Dagger of its tier in about a hundred duels. Weaker: Autarch, Kraken, Tiamat and Theraphos (each lightning bolt of their shells did the damage of the whole shell), Crucible a little. Stronger in health, damage or both: Reaver, Ravager, Devastator, Annihilator, Hurricane; Miasma, Pestis and the creatures of Plague, Contagion and Pandemic; Juggernaut to Armageddon; Peregrine, Gyrfalcon, Lammergeier; Foundry, Caldera; Nephilos, Arachnarch, Broodmother; Syzygy, Totality; Paramount; Orogen."],
    ["The animals of Serpulo redrawn (21.1)", "Stingfly, Thornmaw, Mossback, Driftwing, Tidecrab, Brinejaw and Gravehorn are drawn anew, each with its own coat, and they are a little larger on screen. Thornmaw, Mossback and Gravehorn have new legs. Gravehorn has three horns and a collar of bone, and Mossback has a meadow on its shell."],
    ["The walking factories redrawn (21.0)", "Every walking factory is now a different machine: a crate with grabbers, a warm core in two rockers, a stem with three pods, a press, a crab with crane arms, a mill with six stacks, a printer with four nozzles, a comb full of cells, a queen with two docks, a mill of great cogs and a hall where four pylons bend over what is being made. New legs and joints for all."],
    ["The Octaplex redrawn (20.9)", "Every plate of the Octaplex now carries fine grooves, slots and lit edges in the game's own colors, and its crystals glow in two tones with the team's light inside. All of it is still drawn live from the real four-dimensional shape, so it changes as the boss turns."],
    ["The Apache redrawn (20.8)", "The Apache is drawn anew at its full giant size, so its detail is as fine as on every other unit: hooked wings full of missile tubes, turbines on its shoulders, two glass seats, a tail like a scorpion's and a long new chaingun."],
    ["Harbinger, Radiance, Warmonger and Worldforge redrawn (20.7)", "Harbinger is a bell whose long split barrel runs through its whole body. Radiance is a caged light with a fan of blades behind it. Warmonger is a horned hulk with two giant rotary guns in its shoulders. Worldforge is a walking dock with cranes, a hearth and eight new legs, and you can see its units take shape in the open bay."],
    ["Amalgam redrawn (20.6)", "Amalgam is now welded together from the giants as they look today: the crown of Paramount, the heads of Tiamat, the ribs of Genesis, the claws of Thalassa, the tentacles of Oblivion, Nyxarach and the ring of Apeiron, all wired into one heart. New legs and guns, and every signature weapon sits on the giant it came from."],
    ["The Burning God redrawn (20.5)", "The Burning God is a forged shell that has broken open, with the fire and the great eye inside it. Its flames, its three armored rings, all their eyes and the Burning Eyes it calls are drawn anew in the game's own style, and it still looks at you."],
    ["The helicopters redrawn (20.4)", "All eleven helicopters, Wren to Simurgh, are drawn anew with dense detail: a new hull for each, new chin guns, rocket pods, laser cannons and bomb racks, and the rotors sit where the new hulls carry them."],
    ["The hover units redrawn (20.3)", "Redrew all eleven hover units and the Scourge's little partner, with new guns, blades and hatches. The fans turn where the new hulls have them. The Annihilator's great blade now lies in a slot of its own size."],
    ["The fire warriors redrawn (20.2)", "Redrew the whole Matchstick line, from the burning match to the crowned god of the forge, with new shields, weapons, arms, legs, loose shells and Vulcan's doors. The five biggest are drawn at (nearly) full size now, not enlarged. Vulcan's great shield no longer hides its head; Ember's scepter is no longer drawn too dark."],
    ["The Mote line redrawn (20.1)", "Redrew the whole Mote line as creatures of the plague: mites, a skate, a horseshoe crab, a jellyfish, a moth, a living base, a crowned beast, a locust with great jaws, a swollen tick and the crown itself, with eyes that follow their target."],
    ["The flying healers redrawn (20.0)", "Redrew the whole Dab line as flying healers with a shape of their own per tier: buds, leaves, a flask, a cross, buttresses, a water lily, a shield bearer, a temple, a pair of hands and six wings."],
    ["The tanks redrawn (19.9)", "Redrew the tanks from Ironclad to Armageddon as heavier, more believable tanks: glacis plates, side skirts over the tracks, engine decks, fuel drums, and new turrets, silos and loose armor."],
    ["The naval lines redrawn (19.8)", "Redrew the last five ships of both naval lines, with new guns, silos and flank armor: Bowhead, Cachalot, Leviathan, Kraken, Tiamat, Glaucus, Tethys, Hexabranch, Chromodoris and Thalassa."],
    ["Healing mechs, drawn anew (19.7)", "Magnetar, Blazar, Singularity, Hypernova and Genesis have new bodies, guns and legs: Magnetar is a horseshoe magnet, Blazar throws two jets, Singularity bends round a hole, Hypernova carries a row of rails, Genesis is a spine with a bore between ribs. The three smaller ones stand on longer legs."],
    ["Slim Crawlers (19.6)", "The higher Crawlers, from Theraphos to Nyxarach, are drawn anew: slimmer bodies and legs, with details as small as the game's own."],
    ["Giants with long sight (19.5)", "The higher Daggers and Crawlers are drawn anew, from Dominion to Paramount and from Theraphos to Nyxarach. Giants see and shoot much farther: an idle one goes out to an enemy it sees and comes back afterwards, unless you gave it an order. Oblivion's thin tendrils are cords of armoured links, and the Ice Mage is nothing but its white hood and cloak."],
    ["Oblivion's god (19.4)", "The Eye of God opens in a door of torn sky and burns with a river of stars; something keeps it censored. The Hand of God comes at an angle and crushes, punches, drops, or scrapes along the ground and closes its fingers. Oblivion's machine arms swing right through what they hit, or stab with one gigantic spear, and its loose limbs slip into the fourth dimension and hurt whatever hides there. All weapon sounds of the mod are much quieter."],
    ["The great Flares, drawn anew (19.3)", "Corona to Oblivion have new bodies and guns in the game's own style, pointed in front and stranger the bigger they are. Loose limbs follow Totality, Occultation and Oblivion: they bob, fall behind and swing wide in a turn. Oblivion's tentacles wave, and its horns, wings and tentacles become its legs when it lands."],
    ["Calm legs (19.2)", "Gargantua and the other walking Spar plant their feet and take calm steps, however fast they turn. The ice boats, Frostling to Absolute Zero, are out of the game; in old saves a ship of the Risso line takes their place."],
    ["Softer sprites (19.1)", "Every sprite of the mod is now smoothed the same way the game smooths its own, outlines included. The biggest burrowers have finer details."],
    ["Crash fixed (19.0.1)", "A bullet could be put away twice in the same moment, for example when a shield caught it while its last blast was still going off. Later two guns were handed the same bullet, and the game closed with \"this.type is null\". That can no longer happen."],
    ["The ground bites back (19.0)", "A new line of eleven units: the burrowers, from the Pebble to Pangaea. They dig under walls and shots and break out below the enemy: a ridge of earth shows where they are, cracks warn you where they come up. Each has its own trick: shockwaves, trenches, a crystal wall, a crack that swallows small units, a tunnel for your army, a pit, shards from the tail, aftershocks, hills, and seven continents that fight on their own. Shift digs when you drive one (Dig button on a phone). Organic creatures now burst into goo that splatters and fades."],
    ["The living colony (18.8)", "All 41 Spar are drawn anew, each after a real animal, and they are soft now: bodies, wings, tentacles and necks bend along their whole length. The big ones are as big as their health. They hunt like animals do: jaws that open before they snap, a frog's tongue, arms that hold and pull, a death roll, a falcon's dive, a scorpion's sting, webs, quills, electric shocks. Small prey is swallowed whole. The Ice Mage has a new body and a white cloak that flows in the wind. In the auto battles you can choose which line fights on each side."],
    ["The logbook (18.7)", "Every battle in the Unit Arena is written down: who won, which units and how many. Press Battle log on the left; a click on a battle shows the damage each unit took and dealt, and a second tab shows how often each unit wins. The same is in synapse-battle-log.txt in the game's data folder. The Bodkin tanks, the hoverships, the Salve line and the Matchstick line are drawn anew. The ground is put back after every match, helicopters are helpless against Parallax turrets, and the ground no longer flickers when you zoom far out."],
    ["Auto battles (18.6)", "The Unit Arena runs battles by itself, for watching or streaming: press Auto on the left. Both sides are of the same tier and about equally strong, and now and then a boss or a joke boss turns up and nothing is fair. Whoever will not fight is ordered to, and a battle that drags on makes room for the next. The spectator camera is new: it follows the units, shows the whole fight, and you set the zoom with the mouse wheel, two fingers or the buttons next to the eye. In the arena you have no core and no unit any more, only a free camera."],
    ["John Mindustry (18.5)", "A new joke boss: a completely normal Dagger with a top hat and a mustache whom nothing can hurt. He strolls up to your buildings, says what he thinks of your defense, and self-destructs after three minutes. He calls on wave 40 and every 60 waves after that, and you can place him in the Sandbox and the Unit Arena."],
    ["Beastmaster (18.4)", "Nyxarach makes things that do the work. Its siphon reaches 120 blocks, hurts almost nothing and heals it, and all its beasts go for whoever hangs on the thread. The Puppeteer plunges its throat to the ground and pours out Scytodes, Solifuges and Megarachnes. Atropos folds blades out of its front legs: deadly to units, scratches to buildings. New block: the Plumb Line pulls whatever has four dimensions into our world and pins it there for a while. The Unit Arena is made of Omni Floor, so ships, tanks and walkers fight anywhere in it. Helicopters and walking fortresses are redrawn, fast guns are short and quiet, Paramount's rotary guns fire nuke shells, and the Dagger line no longer charges."],
    ["Threads (18.3)", "Nyxarach is weak now, but calls Atropos, a spider that dwarfs it. Kill Nyxarach early and Atropos falls apart into golden webs; kill Atropos first and the blast reaches almost across the map. The Puppeteer stabs its fingers through targets. The Octaplex decides for itself where it goes in the fourth dimension, and nothing shows where. Every neural net now feels the fourth dimension and learns to aim up and down. Shot-down aircraft skid along the ground, wrecks burst in the direction of the attack, helicopters fly far higher, the Simurgh drops its nukes from below, the Forge King's steps shake the screen, and the Unit Arena has canals for ships. New tile: the Omni Floor, on which everything can walk, drive and sail. The switch for 3D aiming is now first in Settings > Synapse."],
    ["The fourth dimension (18.2)", "New boss: the Octaplex, a real four-dimensional body that crosses our world. Its shards fly outside the world, where nothing can stop them, and come back in at the target. It drops hyperspheres and steps out of the world to return on top of somebody. For now you find it in the Sandbox, the Unit Arena and the editor."],
    ["Up and down (18.1)", "Units and shots have a height now. Guns tilt up and down, shots pass under aircraft and over buildings, aircraft dive, climb and jink, and idle anti-air turrets shoot down shells and missiles. Switch it off in Settings > Synapse > 3D aiming. Units feel hits on their shields. The arena can spawn units at once and stop after a set number of waves, and the sandbox has a Drag tool."],
    ["Things that should not meet (18.0)", "Oblivion has three giant turrets with rune shells that burst like red nukes, calls the Eye of God and the Hand of God, and can land and crawl. Oblivions keep away from each other; nobody knows why. Genesis keeps only its great beam, which now widens at the far end. The Unit Arena is far bigger, has no core and lets you set the distance between the teams. You can zoom out much further in Settings > Synapse. Multimetal feeds any factory below the Industrial tier, like Omnimetal. Fixed: the arena panel crash and the shrunken turrets on phones."],
    ["Genesis' beam, unleashed (17.8)", "The beam charges for 12 seconds, reaches 200 blocks and ignores armor. It grows wider, louder and up to four times as strong while it burns. Let go in time: after 14 seconds the gun blows up and throws Genesis back. Survivors carry a line of slag, and big shields such as Vulcan's bounce the beam away."],
    ["New Crawlers and Monos (17.7)", "Theraphos to Nyxarach and Dodeca to Apeiron are redrawn after Arkyid, Toxopid, Quad and Oct. Each has a silhouette of its own, the Crawlers walk on new plated legs, and bullets of both lines start at the muzzle. Hit sizes match the new sprites."],
    ["Genesis' great beam, vehicles that run on energy (17.6)", "Genesis fires a gargantuan beam from its spine that burns enemies and mends your buildings. Vehicles need energy: the bigger the part, the more it uses, so take batteries and generators along. Any block works on board, other mods' blocks too, and there is practically no size limit. New 1x1 rotor. In the Sandbox the unit you control can't be hit or targeted (switch: Units > You). The first unit factories are 2x2, and tier 1 units fuse into tier 2."],
    ["New Novas and Flares, cores on wheels (17.5)", "Magnetar to Genesis are redrawn as walking railguns, and Hypernova and Genesis stand tall on long legs. Corona to Oblivion have a stepped, swept-back shell and new guns; Oblivion's tentacles grow from its ribs. A core inside a vehicle yard now drives along and the game goes on while it lives; build a Mobile Core there, or put the yard round your own core. Autarch's missile pods shut properly."],
    ["Arms that are cannons, new deaths (17.4)", "The arms of Dominion to Paramount are their cannons and kick back. Paramount fires electric shells from both arms and its rotary cannons ripple; Autarch launches homing missile salvos; Imperator leaves fewer lingering charges. Oblivion is larger, splits open and glitches away; Occultation escapes through a portal. Hit sizes match the sprites."],
    ["Flash warning, bigger walking factories, new Dagger line art (17.3)", "A photosensitivity warning opens with the game; switch it off in the warning or in Settings, Synapse. Rotor, rumble, engine and beam sounds loop without a skip. Walking factories are 1.6 times as large. Dominion, Hegemon, Imperator, Autarch and Paramount have new hulls, guns and legs."],
    ["Fixes and a transform tool (17.2)", "Shots no longer hang in the air over holes. Blown-up units leave no dark hull, and craters fade after 10 seconds. Contagion rot dies out instead of jumping between two units for ever, and support buffs only reach units near a fight or hurt ones. Sandbox panel: transform into any unit, unit tools in the unit section. The Paramount's armor stays shut."],
    ["Clean depth view, limp legs, craters (17.1)", "The slanted view and smooth ground only shade the floor: nothing is cut or bent any more. Units in holes shoot from their guns. Big deaths are only for this mod's units: legs give way and stay on the wreck, and big walkers and flyers leave a crater. Terrain Lab signs can be read by any team."],
    ["Holes and hills, walking between sectors, bigger deaths (17.0)", "Height tiles: sunken and raised ground in two levels each. Small units can't climb out, giants crush the edges, carriers lift things in and out. Settings, Synapse has a slanted view and smooth ground. Try the Terrain Lab map. Send units into the dark edge of the map and they arrive in the sector on that side. Big units die slowly, with hull plates and a shockwave. New Extinction Mine. Sandbox: unbreakable cores, change team, Alt + click to teleport, summoners with an area and an amount. Tier 1 units and all turrets redrawn."],
    ["Vehicles with real physics, sandbox panel, Exodus pads (16.1)", "Vehicles have their own build section with 41 parts and a 3D simulation: thin ones tip in corners, wide ones turn slowly, tracks are stable, guns kick. Every block works on board. Ground pistons (I), side pistons (O), outriggers (L). Key Controller: hook it to a block and a key does its basic job. Sandbox panel (;): weather, time, map painting, units, damage, effects, rules, speed. Exodus pads (12x12) send items, liquids, units and power to other sectors. Nuclear Shock Mine, solar panels that turn, turrets at full size in the menu. Walled is on K now."],
    ["Tier 1 units, walled belts, turrets on walls (16.0)", "The 1x1 Micro Fabricator makes 15 tier 1 units; Ground, Air and Naval Factories now upgrade them to tier 2. Walled (V): any conveyor, conduit or bridge as a wall with the same speed. Turrets can be built on walls and fire weakly without ammo; Megas and bigger can carry them there (Arm walls). Vehicles: four Markers, a Vehicle Core, walls, turrets, wheels, tracks, engines, thrusters and blades, then Launch. Walking factories boost everything near them and hand out free items, but are much weaker. Fortress units come from the warp gates. New art for 60 turrets, the warp gates and two bridges."],
    ["OmniMetal, canisters and new art (15.10)", "OmniMetal (Omni Forge) replaces any missing input of any factory, liquids too. Multimetal works in Surge Smelters. Canister Filler and Emptier: carry or launch liquids in metaglass canisters. Drizzle: a 1x1 water turret. Eschaton reaches 1000 blocks and hits far harder; the Walker has a quarter of both. Conflux Wall (sandbox): links into one wall of any shape. Quieter turrets, new art for all Serpulo walls and nine factories, a Multifactory that joins conveyors, and Foreshadow's tiers in one size picker."],
    ["Multimetal and the Multifactory (15.09)", "New alloy Multimetal (copper, lead, titanium): turret ammo that splits in midair into plain, homing, piercing and flak fragments, and a part of every Industrial factory, which now cost the materials of the best vanilla factory. The Multifactory replaces the Mini factories: one tile, pick what it makes. Blocks keep their place in the build menu when you change size. Reinforced and Heavy nodes make power; Phase and Quantum nodes shield and repair themselves. Spar units have far less health."],
    ["Core network and lighter loading (15.08)", "Turret tiers are 1.5x the tier before in every stat, and ammo bonuses grow with each tier. Every unlocked core is a default launch loadout. Extra cores give your team a small bonus (bigger for higher tiers). AI teams upgrade and add cores, step by step. The biggest unit sprites load outside the start-up atlas (210 -> 133 M px desktop, 50 -> 34 M px mobile), and per-frame scripts share one unit list and skip off-screen drawing."],
    ["Fortress kits and slag warriors (15.07)", "The Fortress line is twice as big. Redoubt: a bouncing nuke grenade. Ravelin: grenades from five holes and Palisade walls that open for its own team. Barbican: leg motors that can be wrecked (slower, more armour). Donjon: a purple force sphere and four tesla coils. Forge warriors sprint through slag and have new names. No more tank rail shot. Minimap shows ability-made ground; seamless rotor sound."],
    ["Turret lines and the Scrap Crusher (15.06)", "Duo, Scatter, Hail, Arc and Scorch each get five more tiers in the size picker (tier 2 from copper / lead / graphite; Spectre, Ripple and Lancer are tiers of the Duo, Hail and Arc). New Scrap Crusher turns any item into scrap - dearer items give more. No wildlife on captured sectors. The Kestrel no longer starts fires."],
    ["Size memory and faster conveyors (15.05)", "The size picker remembers the size you used last and hides sizes you have not unlocked. The Conveyor moves 12 items/s (like a Bridge Conveyor), the Titanium Conveyor 20 (like a Titanium Bridge), the Hyper Conveyor 30. New Trickle Unloader (5 items/s, copper / lead / graphite). Bigger cores take bigger launch loadouts. The minimap no longer starts blank on new maps. Mini blocks have their own sprites, and mobile build plans are the right size."],
    ["Researched blocks in the build menu (15.04)", "In the campaign a researched Mechanical Drill (and Graphite Press, Pneumatic Drill, Silicon Smelter) could be missing from the build menu, because the menu showed the smallest size of the family - a Mini you had not researched yet. The menu now shows the smallest size you have researched; the others stay in the size picker."],
    ["Research in order (15.03)", "The tech tree is tidied: size families research smallest first, unit lines tier by tier, and the Aquifer tanks and the Sanctum line are back on Serpulo (they had landed on the Erekir tree). Research costs are capped near vanilla's dearest (about 550k items instead of millions), and your progress is kept. Fixed icons: mobile sorters, conduits and payload blocks, and six status effects that showed the error sprite."],
    ["The Eschaton (15.02)", "The last turret: built from every expensive material, it fires a crimson lance, missiles, gatling slugs, pulse lasers and fire grenades - and it can Rise and walk on six legs as the Eschaton Walker, needing no power, then Root again anywhere. Every Fortress tier has its own offensive and defensive ability now. Duranium and Quadanium walls in all nine sizes, in the size picker; Duranium far tougher than Warden blocks. New steam turbine art; the Fission Core is the Thorium Reactor's upgrade in the size picker."],
    ["The Fortress line reaches tier 10 (15.01)", "A unit upgraded in a reconstructor now leaves it instead of waiting for (and getting) the next step. Five new Fortress tiers from three new reconstructors (Lattice, Crown, Pinnacle): the Casemate opens hidden batteries when dug in, the Hornwork raises a hard-light Lattice Aegis dome, the Crownwork fires fission bombs that burst into 4, 16 and 64 blasts, the Citadel garrisons and sends out Redoubts, and the Acropolis cages enemy armies in a Lattice Prison of five Monoliths."],
    ["Duranium, Quadanium and the Fortress line (15.00)", "Two new items from the Genesis Centrifuge: Duranium (the toughest walls, piercing slugs for Spectre / Fuse / Foreshadow) and Quadanium (lattice walls that regrow and turn bullets, fractal shells for Ripple and Cyclone). The Fortress line: walking star forts from tier 1 that cannot be shoved, dig in when still, and join a hard-light lattice that stops shots between them - with the Fracture Lance, Lattice Pylons and the orbital Monolith. Fortress Forge, Duranium and Quadanium Reconstructors. Centrifuges go in a fixed order. Industrial factories redrawn and pricier; silicon smelter recipes; free Minis; longer power nodes; silicon boosts force nodes; auto-command keeps factory commands; Longwatch fixed; Spar health trimmed; no effects while paused."],
    ["Warriors with arms, physics swords, a colossus (14.99)", "Every cinder-line warrior holds its bigger shields and weapons on mechanical arms; moves ease on springs. Swords wind up and strike on physics - faster blades hit harder. Cinder throws daggers, Ember slams a scepter seen from above, Caldera's hammer sends shockwaves and calls down rocks, Crucible has two thruster shields that face the nearest enemy. Furnace to Vulcan wear one solid shell (shield points that break and regrow) and grow up to x2.6 - the Vulcan is a walking colossus with an ancient stone sword and a shield wide enough for a small base. Guards no longer collide, and attacks no longer snap the body round."],
    ["Warriors and walking overclockers (14.98)", "The cinder line fights hand to hand: shields that turn bullets aside and stop lasers for the allies behind them (Shift / Block), swords, a scepter slam, a riot-shield bash, twin swords, a whip that also drives allies to fire faster, spears, the Foundry's chest flame cannon, the Vulcan's magma-making giant sword and floating shield. Furnace, Crucible, Caldera and Vulcan forge guards that stand round them; the Foundry makes Forgehands that shield hurt allies. The cradle line is unarmed and locks onto buildings (Shift) to overclock them and save their input. Hover-line pistols are quieter and the Hurricane's storm sounds like rain."],
    ["The hover line rebuilt (14.97)", "Skiff to Hurricane all hover again, faster, with new kits: homing pistols, ramming, dashes (Shift / the Dash button), a bow blade, blades that stick through targets, Lustre-style and ripple lasers, the Scourge pair, horns and a long charge, bouncing grenades (tornadoes, stasis fields, shockwaves), the Devastator's blade pontoons and teleport, the Annihilator's 12 s centre blade, the Hurricane's storm and tesla panels. A Culmination near an enemy Nyxarach burns the Puppeteer out of the sky (new mechanical body). Mote-line drones wither after their mother dies."],
    ["New Proteus weapons, bigger Evolution (14.96)", "Proteus can grow missile pods, a sniper railgun and nuke pods; spider legs, treads and the new anchor claws resist knockback. Evolution mode: a 4x larger map, enemies from farther away and slowly stronger (capped), boss encounters. The cinder line now fights only with close-range flamethrowers; Miasma, Pall and Pandemic resprited."],
    ["Evolution: gentler waves, weapon modifiers (14.95)", "Evolution mode waves climb a tier every 3 minutes (was much faster). The upgrade screen no longer cuts the sound with a loud crack. Every 10 levels choose a weapon modifier: piercing, explosive, incendiary, cryo, shock, seeker, twin, rapid, heavy, long, fragmentation or leeching."],
    ["Evolution mode (14.94)", "New map Proteus: Evolution: play as Proteus, survive endless waves and choose one of three evolutions at every level up; become the Culmination at level 80. The spectator camera holds its shots and ignores idle armies; Proteus flamers grow with its level."],
    ["Proteus grows a body (14.93)", "Fixes the game audio going silent (broken sound files, often during the Culmination). Proteus grows segments with their own guns and bodies, takes the Spar inside it and breeds them for its team, and at level 80 becomes the Culmination. Every Proteus gun now fires; it takes neural commands; its extra bodies are hidden in the database."],
    ["Proteus evolves without end (14.92)", "Proteus levels up forever and evolves to fit the fight: traits with drawbacks, pairs of weapons in four sizes, and new bodies (spider legs, mech legs, treads, hover, wings or a hull). It grows bigger every level, reaches tier-10 strength near level 50, and late on takes control of organics. The Codex now tells how the Culmination began."],
    ["Arena and Proteus (14.91)", "The Unit Arena map with a panel to set teams, units, wave size and timing; Proteus, a unit that evolves new parts (each with a drawback); a spectator cooldown and area spectating."],
    ["Every team merges (14.90)", "Crowded units of every AI team now fuse, not only red - including summoned armies and teams without a core."],
    ["Mobile build (14.89)", "synapse-mobile.zip runs on phones: half-resolution sprites drawn at full size (a quarter of the memory). Both builds are lighter - the retired Ascendant tiers are removed and armour overlays cropped."],
    ["Spectator camera (14.88)", "An eye button (and a setting) makes the camera follow the most interesting thing on the map: bosses, the biggest fights, explosions and falling cores."],
    ["Murrain fix, rebalanced learning (14.87)", "The Murrain draws correctly and has hover thrusters; the neural AI's rewards favour real fighting over walking at the core; the wave setting restores its groups when switched back on."],
    ["The plague tier (14.86)", "Jawed Plague with tick fabricators and brood missiles that burst into blowflies; Contagion walks on huge organic legs and spreads a contact rot; Pandemic slams a giant tentacle and breeds everything, including the new Murrain, Pox and Hirudo."],
    ["Vanilla-style mote line, Pestis, anchored broods (14.85)", "A new vanilla-style sprite painter for the mote line, team-colour eyes that look and blink, a corroding Haze aura, anchored Blights that hatch faster and fire a leeching laser, and Pestis reborn as a bigger Blight."],
    ["Mote line art, Kraken armour (14.84)", "Real sprites for the mote line, a Mote that walks like a ground unit and aims all round, sounds back on its weapons, whipping Haze tentacles with evenly spread legs, and three stacked armour layers on each side of the Kraken."],
    ["The mote line, rolling wheels (14.83)", "The mote line reborn: tick-spiders, leg-growing hovercraft, slapping tentacles, sporeling swarms, sticky draining orbs and the Blight - a round brood-ship with mechanical eyes that locks down as a base. Light vehicles now have rolling, steering wheels."],
    ["Wrapped armour, wheels, fewer lines (14.82)", "Armour now wraps round each hull with joined corners and struts. The light tanks became a motorcycle, a go-kart, an armoured car and an 8x8. The sniper and orbital lines, orbital attacks and helicopter airstrikes are gone."],
    ["Helicopters, armour and walls (14.81)", "The whole helicopter line reworked: cargo hooks, harpoons, saw rotors, tilting fans, swarm missiles, striker nukes. Tank armour looks like the Bowhead's and is bolted on; Armageddon's nukes scatter skipping fragments; big walls are single giant blocks."],
    ["Top tanks (14.80)", "Goliath charges a devastating cannon (fire early for less), Titanus burns with a spinning-up flamethrower and skipping shells, Armageddon launches nukes and a guarded giant missile. Tank armour sits on the hull sides and blocks lasers. Overheat removed."],
    ["Tanks, power and walls (14.79)", "The tank line has new kits and smaller guns, with breakable armour plates, the Warden's front shield and the Tyrant's shield arm. New power node tiers, the Overclock Nexus, drill upgrades with Upgrade all, cheaper Overclock Array, saner conveyor health, new wall and tank art."],
    ["Proving Grounds (14.78)", "A large 900 x 600 sandbox map with no cores, made for battle simulations: open fields, rocky badlands, a river with three fords, lakes for naval fights, ridges with passes and derelict ruins. You play it as an invincible flying builder."],
    ["Battle simulations (14.77)", "Sandbox gets the invincible Unit Summoner (pick a unit, a team and a summon rate) and no unit cap for any team. Neural Vanguard units hunt down far-off enemies and path around obstacles."],
    ["Clean-up (14.76)", "The retired Ascendants' drone units are gone, and Nephilos survives jumping over void tiles."],
    ["Living hearts, clear names (14.75)", "Spar hearts of any team spread, corrupt and breed. Leviathan launchers animate their missiles, Apeiron orbs link with laser beams, Tiamat's harpoon sound is back, and the sound files have clear names."],
    ["Armadas (14.74)", "Apeiron builds an army and guards its strongest ally with orbs; Leviathan ripple-fires gun-carrying missiles; Bowhead wears breakable flank armour; Cachalot blasts from a dish and builds escorts; Hexabranch heals with both lasers. Tiamat harpoon sound restored, white gun flash fixed."],
    ["Lancets, tendrils and legs (14.73)", "Totality fires lodging lancet missiles, Occultation gets point defence and laser-burst missile racks, Oblivion stabs with hair-like tendrils, Tethys walks on land, Thalassa drops healing beacons, Hexabranch sweeps point lasers. Fabricators show their builds again; Ascendant buffs removed."],
    ["Support craft and sky rules (14.72)", "Mono line tiers 6-10 became support craft (heal beams, point defence, ring shield, builders, the Apeiron's orbs). Strikes from orbit are stopped by shield projectors and walls. Percentage-damage turrets now deal normal damage. No more Blazar footsteps in flight."],
    ["The Culmination's voice (14.71)", "The Culmination's roars, screams, steps and its maw blast are back and carry across the map; its own weapon sounds return. No more floating lights beside the tail or over torn plating."],
    ["Quieter (14.70)", "The tread rumble and hover hum loops are gone, and err no longer plays the reversed error voice."],
    ["The crackle (14.69)", "The skittering-legs loop that legged units played on the ambient channel is gone."],
    ["Flare line redesign (14.68)", "Corona to Oblivion redesigned in the vanilla style with backward-sweeping porcupine quills, and no floating parts. The crawler line is repainted in the game's own style. Arachnarch's Needlers run dry and regrow. Broodmother's shadow is fixed. The passive shield-field crackle is gone."],
    ["Crawler line reworked (14.67)", "New faceted, tightly plated bodies and big Toxopid-style legs for Theraphos to Nyxarach, faster every tier. Theraphos grabs enemies and rips their armour off, with purple flamethrowers. Nephilos leaps up to 50 tiles (Shift toward the cursor when piloted). Arachnarch: Needlers and a harpoon that drags prey to its fangs. Broodmother stalks with its back raised and boosts with legs folded. Nyxarach breeds crawlers, Toxopids and Arkyid pods and calls down web strands held by the Puppeteer - zoom out to see it. The energy-field crackle is gone."],
    ["Hypernova rework (14.66)", "Hypernova: three lasers built into its hull, firing straight ahead from laser chambers in its bow; 13 point-defence turrets; force fields around the three strongest allies near it. Nova line: bulky Corvus-style legs. Imperator: its cannons, railgun and point defence are whole again. Blazar: thrusters while boosting. Genesis: the Heavens dish is back. Lasers sound like the Corvus, laser bolts like the Nova, plasma balls like before. Spinning barrels and turret armour no longer clip into each other."],
    ["Unit fixes (14.65)", "Imperator: aiming twin cannons on its side mounts. Paramount: 3-barrel cylinder cannons that turn a barrel per shot, two more on its empty mounts, Bulwarks spaced out and facing their ally. Autarch: four mortar launchers. Magnetar: no railguns, laser fired from its mouth. Blazar: no centre gun, silent orbital lasers, builds and boosts with dangling legs. Singularity: plain laser sound. Water turrets: no floating marks."],
    ["Imperator and Paramount rework (14.64)", "Imperator: four Reign-style arm cannons with fast exploding shells, a railgun firing 3-shot bursts, electric arcs with full range, point defence, fixed animations. Paramount: two gigantic spin-up rotary cannons, two always-on directional shield projectors wider than itself, and a launcher for Bulwarks - temporary shield units with point defence that guard your most threatened unit."],
    ["Cleanup and sound (14.63)", "The little drones are retired along with the Ascendants. The Culmination's tail is bigger so it fits the body. Water turrets (Wave, Tsunami and the Tsunami upgrades) push far harder. Sounds no longer cut each other off in big fights: each sound can only play a few copies at once."],
    ["Tier 10 is the top (14.62)", "The Ascendant tiers (11-20) are retired: no longer built, fused or spawned (old saves still load). Every unit, turret and boss was measured in test fights and rebalanced: outlier units brought in line with their tier, the Scorch line cut down and end-game turrets raised, bosses with 50-90 million health and 10x damage, damage-taken debuffs that no longer stack into 12x, no executing bosses, and a Culmination that no longer deletes armies."],
    ["Siege, not a charge (14.61)", "Phase 1 of the Culmination now circles your base about 130 tiles out and shells it instead of crawling over your core; its guns pick turrets, walls and units before the core; its damage to buildings is capped at 6,000 a second (a quarter of that to cores) and its tentacle no longer impales cores; health 150 million. Schematics can be up to 400x400 (with a Paste big button for big ones copied as text). New sandbox-only Calibrator turret: set a percentage, and every shot deals that much of the target's maximum health."],
    ["Balanced for the final boss (14.60)", "The Culmination's anchor tendrils now visibly squeeze globs of fluid up into its body. Missing armour plates are replaced around the nest. The Scion goes on scouting runs, spreading flesh. Gargantua hearts keep their team. Balance: percentage damage does a quarter to the Culmination, Gehenna is down to 15%, the strongest outlier units (Executioner, Broodmother, Caldera and others) were brought in line with their tier, and the Culmination's laser, rails and nukes hit much harder."],
    ["A final boss that fights for its life (14.59)", "The Culmination takes a quarter of all damage and can only lose about 1% of its life every 3 seconds, so percentage and execute damage can't delete it, and only it can heal itself. Each phase change plays a short cutscene (it can't be hurt and flees). Phase 1 charges your base; phase 2 keeps its distance but charges now and then. Phase 3 anchors itself with pumping tendrils, leaks blood, corrupts the ground with veins, impales with spiked tentacles, spawns Gargantuas and vomits up a smaller Scion; healed and re-armoured, it rises into phase 1 again. Spar burst from swelling flesh sacs, tentacles come from opening ports, the appendage can be shot back, bigger jaws, a digital eye that breaks to reveal a fleshy one, nukes hit air, and support buffs are weaker and no longer stack."],
    ["The Culmination's last stand (14.58)", "Below 20% health the Culmination flees, coils up on the ground and builds organic and mechanical defences, heals slowly to half health, spawns far more units, and sends Spar workers to carry its fallen armour back and refit itself. Its phase-2 jaw laser is now a long sweeping beam that scorches the ground, its falls leave craters, the gurgling is quiet and only before Spar births, and it can fire again while flying."],
    ["Sounds, and a smarter Culmination phase 2 (14.57)", "50 new sound effects (weapons, footsteps, movement loops, healing) with more variety per weapon, and shorter missile sounds. Ground turrets can now target the Culmination. In phase 2 it hangs back and builds Spar, fabricates units in its bays and lowers them with cranes, gurgles and screams, smashes enemy cores with a gargantuan appendage (never the last one), sometimes falters and catches itself on its legs, and its mind-controlled Spar sometimes rebel or seize."],
    ["The Culmination's second phase (14.56)", "Below half health the Culmination's plating bursts off to show pulsing flesh, it sprouts mechanical wings and flies, grows tentacles that spew blood (and thrash on the ground when severed), and unleashes mind-controlled Spar. Its jaws move smoothly and vent steam after each shot, the legs slide out and speed it up, and flares keep coming."],
    ["The Culmination reborn (14.55)", "Tier-10 units fuse into Ascendants again. The Culmination is now one massive mechanical worm: its jaws open to fire a laser that splits on every hit, a titanic tendril smashes targets into craters, its segments launch hunter flares and Paramount-style warheads, guided missiles carry their own guns, snipers and missiles reach 210 tiles, and when it boosts it unfurls centipede legs. It can no longer turn back into itself."],
    ["The Culmination arms up (14.54)", "Every Culmination segment was redrawn in far more detail, with pulsing running lights. Each combat segment now carries a homing missile rack, a guided missile bay, a very long, slow-turning sniper rail or a fast nuke launcher, and every gun reaches much farther. New missile sprites for missile weapons across the mod."],
    ["Crash fix (14.53.1)", "Fixed a crash when a player-team Culmination was around or despawned."],
    ["Culmination rebuilt (14.53)", "The Culmination's 50 bigger segments each bear a different unit's likeness and weapon; armoured segments shrug off most damage and healing segments mend the worm; its guns follow the head's aim. 53 new sounds for turrets, unit guns and err; new projectile sprites; Apache range 200 blocks; cut-off sprites fixed."],
    ["Worm movement (14.52)", "The Culmination moves like a Terraria worm: wide arcs at a steady speed, charging straight through its target and looping back for another pass. The segments no longer collide with each other, so the body stays a clean chain."],
    ["Any map size (14.51)", "The map editor takes any width and height from 1 to 32,767 tiles (vanilla: 50 to 800), with a tile count and a memory warning for huge maps."],
    ["Ascendants evolve (14.50)", "30 new sound effects (Apache, err, Culmination, boss warnings, helicopters, buffs, drills, overdrives and more). Every Ascendant line now changes shape a little every tier (spires, crowns, wings, rings and sponsons grow tier by tier). Helicopter rotors are drawn in game so they always show, small guns no longer animate, storage and overdrive blocks have new sprites, and the Culmination loading error is fixed."],
    ["Culmination (14.49)", "New boss: the Culmination, a 50-segment mechanical worm made of every tier-20 unit and boss, 500 tiles long, one shared life. The Apache is three times bigger and fires homing nuke missiles. err is bigger, stitched with stolen sprites, and ignores the pause."],
    ["The Apache (14.48)", "New boss: the Apache gunship (a spinning chaingun of small nukes, 500 shots then a 20 s reload, helicopter escorts). Joke boss \"@Y&++*@* err\" on wave 2048. Icons for every buff, x10-per-tier health on Hyper/Arc/Quantum logistics, longer build range for support and core units."],
    ["Support buffs (14.47)", "Support units (Nova, Mono, Retusa and Salve lines) buff every ally around them, better with each tier: 20 buffs from Steadied to Hyperdrive (every positive trait x4) at tier 20. All liquids and buffs are in the core database; off-centre single guns centred; team colour in Synapse block icons."],
    ["Emberfall Ridge (14.46)", "A new attack map: four Crux bases (a river outpost, a mining town, a fungal fort and a volcanic citadel), each a working town with mines, belts, power, factories and turret nests, plus derelict ruins between them."],
    ["Turrets come alive (14.45)", "Every Synapse turret animates (recoiling barrels, muzzle glow, flanks that open while firing). Tsunami upgrades redrawn. Turrets sorted basic to quirky, with upgrades in the size picker. Info panel shows real numbers past 2.1 million. Warden blocks stop all lasers and fire. Longer-range Parallaxes. Purple Francis is now a joke boss on wave 1500."],
    ["Liquid Vault and Genesis (14.44)", "Liquid Vault stores every liquid at once; Liquid Unloaders draw out the one you pick. Thorium Drill (2x2, no power). Richer Industrial / Titanic isotope centrifuges and the Genesis Centrifuge, which makes only expensive items. Steam turbines share one size picker; Siege of the Citadel lost its Ragnaroks; Blood has its icon."],
    ["Enemy builders (14.43)", "Enemy support units (Poly / Mega and Salve lines) build outposts, repair stations and forts beside their route, with better blocks as the waves grow. Settings > Synapse: Enemy builders build bases, and Synapse units in every wave (now applies at once)."],
    ["Blood and screams (14.42)", "Blood from Blood Vats and Hemo Presses (the Burning God needs it); the Burning God summons Burning Eyes and is in awe of the Ascendant; and Purple Francis, a new boss with a scream you will hear."],
    ["The Burning God (14.41)", "A new boss: a gigantic burning eye that always looks at you, ringed by orbiting rings of eyes. Six of them burn your nearest units and blocks; its Gaze, after a long charge, melts everything in a line."],
    ["A weapon for every line (14.40)", "Tiers 8-10 and the Ascendants of every line now carry their line's own weapon: Breach Hammers, Prism Splitters, Brood Mortars, Eclipse Lances, Lattice barriers, Depth Charges, Tidal Siphons, Siege Rams, Skip Shots, Rotor Wash, Spore Clouds, Ricochet Slugs, Focusing Mirrors, Shatter Rounds, Triage Pulses, Slag Spray and Salvage Claws."],
    ["Weapon mechanics (14.39)", "Kindler heats up as it fires (faster and harder hitting, then it seizes). Wreckshot fires payloads: units and blocks become shells whose blast scales with what went in. Oracle learns how each enemy unit type dodges and aims where it will be - and remembers it across saves."],
    ["Five new turrets (14.38)", "Gravemark (kills echo to the next small enemy), Tether (chains two enemies so they share damage), Undertow (waves that drag units toward it), Overclock Array (turrets speed up the more enemies are near) and the Singularity Well (a collapsing star that pulls enemies in, then implodes)."],
    ["Ascendant tanks (14.37)", "The tank Ascendants are redrawn as plated land battleships whose treads line up with the hull, each tier a small step from the last. Ascendant tiers are always on now (no addon setting). The Multi-Press joins the Graphite Press size picker; the Mini Multi-Press, Silicon Crucible, Laser Drill and Airblast Drill are gone."],
    ["Gate lag fix (14.36)", "Chains of the new Hyper / Arc / Quantum overflow and underflow gates no longer lag: each gate now checks the next block once instead of doubling the work down the chain."],
    ["Logistics tiers, bigger units (14.36)", "Every upgrade tier is in the size picker and Upgrade all covers conduits, routers, sorters, gates and unloaders. Faster routers; sorters and gates that chain 4 / 8 / 16 instant transfers; bigger batteries and coal centrifuges. Units are now as big as their art for payloads. More ammo debuffs, visible core-unit guns, Eclipse-style flare line, new silo art."],
    ["Healers, magma, reclaimers (14.35)", "Repair Array, Spire, Nexus and Apex heal high-tier units. The Magma Forge makes four times more Magmatite on cold ground and its big sizes scale evenly; Magmatite is now ammo for 16 turrets. Slag Reclaimers turn slag into scrap in four sizes. The Salve line flies and builds."],
    ["Shields, junctions, pickets (14.34)", "Force Node (1x1), Compact Force Projector (2x2) and the Adaptive Force Projector - type in any radius from 3 to 60 blocks. Phase fabric now boosts the Synapse projectors. Hyper, Arc and Quantum Junctions keep up with their conveyors. Picket, Lookout and Longwatch: cheap long-range turrets that cull tier 1-4 units. The Salve line walks with proper strides."],
    ["Siege of the Citadel (14.33)", "A new 800x400 attack map: break five ever-stronger defence lines and the Citadel, capture enemy outposts on rich resource fields for forward cores, and hold out against waves. The Mono line now casts a flyer's shadow and looks airborne."],
    ["Guns, flyers and flamers (14.32)", "Smaller units carry fewer, better-sized guns; the Mono line flies again; Immolator, Conflagration and Gehenna are giant short-range Scorches; the big Parallaxes are Aberration, Precession and Libration; new art for seven old turrets, the Warden Walls and the Lodestone. The Outpost and Serum Mender are gone."],
    ["Parallaxes and small cores (14.31)", "Huge, Massive and Colossal Parallax pull air units from much farther away. Core: Spark (1x1) and Core: Kernel (2x2) can be built anywhere, with their own builders - the Flicker and the Glimmer."],
    ["Mini turrets removed (14.30)", "The 1x1 Mini turrets are gone - the small vanilla turrets already cover that. Mini factories, drills, pumps and generators stay."],
    ["Outpost fix (14.29)", "Hovering an Outpost no longer shows your core's income per second as if items were flowing through it - it shows the core's stock."],
    ["Bigger Synapse factories (14.28)", "Identitum Forge, Magma Forge, Collapse Chamber, Titan Core Synthesiser and the other Synapse factories now have Industrial and Titanic sizes - far more output for their size. Pick them from the size menu."],
    ["Outposts reworked (14.27)", "The Outpost is one 3x3 block that shows your core's items anywhere: put unloaders against it to take core items out far from the core. It is no longer a core - no storage, no respawning."],
    ["Mini blocks (14.26)", "1x1 versions of the factories, drills, extractors and generators, built from copper and lead. Same output per tile as the full-size block - find them in the build menu, the full sizes in the size menu."],
    ["More wall sizes (14.25)", "Every wall comes in more sizes: Massive 4x4, Giant 5x5, Mammoth 8x8 and Gargantuan 10x10 for the Serpulo walls, up to 8x8 for the Erekir walls, and Warden Walls from 1x1 to 8x8. Pick them from the size menu."],
    ["Test Arena removed (14.24)", "The pause-menu Test Arena and its console commands have been taken out of the mod."],
    ["Bug hunt (14.23)", "Medic and Factory units fire their weapons, units no longer walk into melee because of one short side weapon, and big off-centre guns hit what they aim at."],
    ["Signature weapons (14.22)", "Every one of the 305 modded units now carries a weapon no other unit has - check each unit's database entry for its signature."],
    ["Holding the line (14.20)", "Ablative plating: Warden Walls, the Lodestone decoy and the Sanctum Spire, and armoured Ascendant-era turrets. A full battery now holds two tier 20s."],
    ["Faster and smaller (14.19)", "A 28% smaller download with identical sprites, and big battles that run about half again as fast."],
    ["Ascendant-era turrets (14.18)", "Deicide, Sunspear, Worldsplitter, Swarmbane and the Aegis Array: percentage-damage lances and beams for the giants, flak for their drones, and a dome that intercepts call-down strikes."],
    ["Ascendant Cinder and Factory (14.17)", "Calderas, foundry colossi and a star forge; assembly cathedrals, fabricator wheels and the World Foundry - every line redesigned. Turn speed and holds by size, themed call-downs, new units join existing waves."],
    ["Ascendant Orbital, Frost, Medic (14.16)", "Uplink cathedrals, orreries and a Dyson lattice; icebreakers, glacier citadels and a snowflake fortress; winged hospitals and the Rose Window. Fifteen call-down attacks, a different set on every unit."],
    ["Drones and sky strikes (14.15)", "Support units bring nano motes that heal, assault units launch their own attack drones; high tiers call down lightning, missiles, orbital lasers and meteors. Far more range, centred camera."],
    ["Ascendant Heli, Miasma, Sniper (14.14)", "Gunships with spinning miniguns, plague swarms and censers, tracked rail snipers. Every modded weapon gained a firing pattern or effect; missing and misplaced thrusters fixed."],
    ["Ascendant Retusa, Tank, Hover (14.13)", "Nudibranchs and living reefs, land dreadnoughts and siege engines, storm skimmers and the Eye of the Storm. Weapon parts no longer slide off their guns."],
    ["Ascendant Flare, Mono, Risso (14.12)", "Raptors, void mantas and halo wings; polyhedra and tesseracts; dreadnoughts, carriers and the Abyssal Ark - each with new weapons, plus secondary batteries on every redesigned Ascendant."],
    ["Ascendant Nova and Crawler (14.11)", "Star-engines and giant spiders: new forms and a new weapon on every tier for both lines."],
    ["Ascendant Dagger line II (14.10)", "Sharper, uncut sprites with more machinery, and a different weapon fit on every tier from Warlord to Omnarch."],
    ["Ascendant Dagger line (14.9)", "Warlord to Omnarch redesigned in four forms - mech, Siege Lord, Citadel, Throne - with the new Siege and Citadel weapon kits."],
    ["Ascendant art (14.8)", "Every Ascendant unit has its own sprite now, drawn in its line's style with ascendant vanes, halos and crowns."],
    ["Synapse waves (14.6.1)", "Synapse units and the Ascendant tiers now join every map's waves; see the Synapse units in waves setting."],
    ["Ascendant tiers (14.6)", "Tiers 11-20 of every line, built at the Ascendant and Zenith Gates (part of the full mod since 14.37)."],
    ["Outposts (14.5)", "Weak copies of every core that can be built anywhere: they link to your storage and you respawn at them, but they are fragile and hold little."],
    ["Upgrade all (14.4)", "Select a conveyor or bridge and press Upgrade all to queue upgrades of every slower one you own; or turn on Auto-upgrade conveyors in the Synapse settings."],
    ["Sprites fixed (14.3.1)", "The Warp Gates and build menu no longer show missing textures."],
    ["Guard stance", "Select units and pick Guard: they follow you, form a ring round you, fight at your side and throw themselves between you and danger when you are hurt. A neural net picks which threat each guard takes on and learns, game after game, what keeps you alive."],
    ["Three new bosses (13.0)", "The Paragrim raises what dies near it as wraiths; the Ice Mage entombs units in ice; Radiance's huge field stings everything inside and calls missiles down from orbit."],
    ["Thinking factories (13.0)", "Enemy walking factories choose what to build with a neural net of their own."]
];
let ROLE = {};
try{ ROLE = require("roles-data"); }catch(e){}
const LINES = [
    ["Dominion line", "Heavy assault mechs with rapid autocannons: the Dagger tree's tiers 6-10.", "dominion hegemon imperator autarch paramount"],
    ["Magnetar line", "Legged energy walkers that heal and burn: the Nova tree's tiers 6-10.", "magnetar blazar singularity hypernova genesis"],
    ["Theraphos line", "Spiders and brood-carriers: the Crawler tree's tiers 6-10.", "theraphos nephilos arachnarch broodmother nyxarach"],
    ["Corona line", "Heavy bombers and flying fortresses: the Flare tree's tiers 6-10.", "corona syzygy totality occultation oblivion"],
    ["Dodeca line", "Giant support craft; the Apeiron shields a whole base: the Mono tree's tiers 6-10.", "dodeca icosa myriad chiliagon apeiron"],
    ["Bowhead line", "Capital ships with harpoons and strategic warheads: the Risso tree's tiers 6-10.", "bowhead cachalot leviathan kraken tiamat"],
    ["Glaucus line", "Support boats with healing missiles: the Retusa tree's tiers 6-10.", "glaucus tethys hexabranch chromodoris thalassa"],
    ["Pike line", "Battle tanks. Ten tiers of armour and big guns.", "pike halberd ironclad juggernaut colossus warden tyrant goliath titanus armageddon"],
    ["Cinder line", "Melee warriors: swords, scepters, whips, spears and shields that turn bullets aside and stop lasers for their allies; the big ones forge guards. They cannot heal.", "cinder ember scoria clinker smelter furnace crucible foundry caldera vulcan"],
    ["Salve line", "Medic mechs. Unarmed: they heal, shield and support.", "salve balm tonic remedy buttress panacea aegis sanctum haven elysium"],
    ["Kestrel line", "Helicopters: chin miniguns that wind up, rocket pods, rotor blades that shred what they hover over, airstrikes.", "kestrel merlin harrier goshawk peregrine gyrfalcon condor lammergeier roc simurgh"],
    ["Mote line", "Miasma flyers: poison clouds and swarms of drones.", "mote wisp haze miasma pall blight pestis plague contagion pandemic"],
    ["Skiff line", "Hoverships: fast raiders that hover over land and water - dashes (Shift), blades that stick through targets, bouncing grenades, a storm.", "skiff cutter corsair marauder reaver scourge ravager devastator annihilator hurricane"],
    ["Tremor line", "Burrowers: digging machines full of rose crystal. They travel under walls and shots, break out below the enemy and use the ground as a weapon.", "tremor furrow scarp fissure chasm rift upheaval seismarch orogen pangaea"],
    ["Cradle line", "Walking factories. They build other units, supply the factories around them, lock onto one (Shift) to speed it up, and heal buildings and units. No guns against attackers.", "cradle nursery workshop atelier manufactory fabricator hatchery matriarch progenitor demiurge"],
    ["Core units", "The units of the four new cores, ending with the Ascendant.", "epsilon zeta eta ascendant"],
    ["Proteus", "One unit that never stops evolving. It reads the fight and grows whatever helps: plating, engines, shields, guns, new legs, treads, wings or a hull, and a segmented body whose parts carry their own guns. It gets bigger and stronger every level, without end, and at level 80 it can become the Culmination.", "proteus"]
];
const BOSSES = [
    ["warmonger", "The Hulking Engine of War", "A giant mech with a titanic minigun on each shoulder; it boosts over walls to reach you."],
    ["harbinger", "Herald of the Final Pulse", "A walker built round a spinal cannon. Thin beams sweep the whole map, then it releases a gigantic pulse."],
    ["paragrim", "The Grim Paragon", "A reaper mech with two great scythes and homing soul bolts. Whatever dies near it rises again as a wraith on its side for half a minute: a swarm only feeds it."],
    ["ice-mage", "Keeper of the Long Winter", "A frost mage. Frost Nova entombs everything it bursts on in ice for good; its ultimate, Absolute Zero, entombs everything inside the pillar. Only bosses and the Cinder line melt their way out."],
    ["burning-god", "The Eye Above Every Fire", "A gigantic burning eye with rings of watching eyes orbiting it, summoning Burning Eyes to hunt for it. Its great eye follows you wherever you are (and widens in awe when you pilot an Ascendant, which it will never attack); six eyes on its rings burn whatever of yours is nearest; its Gaze, after a long charge, melts everything in a line. Summoned at the Boss Warp Gate (it needs Blood) or in boss waves."],
    ["apache", "Five Hundred Rounds of Sky", "A titanic gunship, seventy tiles across. Its gigantic spinning chaingun launches small nuke missiles twenty a second, each steering to where it aims; after 500 shots it must reload for twenty seconds. It calls in squadrons of helicopters, and has less armour than the other bosses."],
    ["octaplex", "The Shape From Next Door", "A machine with four dimensions. You only see, and can only hit, the slice of it that crosses this world. Arms that vanish point out of the world, and their shards come back in right at the target. It drops hyperspheres that swell out of nowhere, and a neural net of its own decides when it leaves our world, where it goes and on whom it comes back. Nothing warns you. Violet is one side of our world, teal the other."],
    ["culmination", "Everything, Forged Into One", "Every tier-20 unit and boss forged into one titanic mechanical worm: fifty armed segments, five hundred tiles long, all sharing the head's life. The ground shakes where it slithers. Canon: it is what Proteus became when it never stopped evolving (see World)."],
    ["radiance", "The Lantern Over the World", "A flying lantern whose field reaches 120 blocks and never stops doing a little damage. Everything inside is a target for missiles called down from orbit. Weak to anti-air."],
    ["warhammer", "The Wrecking Engine", "A tracked wrecker dragging a 38-ton ball on a chain. The ball is simulated: it is thrown, reeled back and whirled round, and it crushes whatever it rolls over - enemy or ally. Kill it from the air."],
    ["amalgam", "Every Army in One Body", "Every tier-10 unit welded into one abomination on 24 legs, with the weapons of all of them."],
    ["worldforge", "The Walking World-Factory", "An unarmed boss that builds any unit up to tier 10 for free, twice as fast as the Demiurge."],
    ["gulpo", "It Sings. It Chomps.", "A joke boss that turns up on wave 1000 of every map, chomping in time with its own song."],
    ["err", "SEGMENTATION FAULT", "The third joke boss, on wave 2048 of every map. Every stat is the 64-bit integer limit except speed. It should not be here."],
    ["john-mindustry", "helo", "The fourth joke boss, on wave 40 and every 60 waves after that. A completely normal Dagger with a top hat and a mustache. Nothing can hurt him. He walks up to your buildings, gives his refined opinion of your defense, now and then even a kind one, and after three minutes he self-destructs."],
    ["purple-francis", "The Long Scream", "The second joke boss: he cannot be built and turns up on wave 1500 of every map. A giant purple man in a leather vest; his scream throws everything in front of him back and leaves it reeling, and his fists finish the job."]
];
const LEVELS = ["Newborn", "Fledgling", "Learning", "Trained", "Seasoned", "Hardened", "Expert", "Master", "Apex"];
const ACC = $Color.valueOf("ffd37f"), DIM = $Color.valueOf("8a8d9a"), CARD = $Color.valueOf("1c1d24"), BLUE = $Color.valueOf("8ed1ff");
let api = null, dialog = null, body = null, page = "welcome";
let hist = {};         // domain -> [avg reward per life, ...]

function big(v){ return v >= 1e6 ? ($Math.round(v / 1e5) / 10) + "M" : v >= 1e3 ? ($Math.round(v / 100) / 10) + "k" : "" + $Math.round(v); }
function unit(n){ return $Vars.content.unit("synapse-" + n); }
function W(){ return $Math.min($Core.graphics.getWidth() / Scl.scl(1) - 300, 760); }
function head(t, text){ t.add("[accent]" + text).left().padTop(10).row(); t.image().color(ACC).height(3).growX().padBottom(8).row(); }
function para(t, text){ t.add(text).wrap().width(W()).left().padBottom(8).row(); }
function bullet(t, title, text){ t.add("[accent]" + title + "[]  " + text).wrap().width(W()).left().padBottom(6).row(); }
function icons(t, names, size){
    t.table(cons($c8(names, size))).left().padBottom(10).row();
}

// ------------------------------------------------------------------ pages
let pages = {};
pages.welcome = t => {
    head(t, "Synapse  [lightgray]v" + $Vars.mods.getMod("synapse").meta.version);
    para(t, "Every enemy combat unit the computer controls is driven by a [accent]neural network that learns[] from every fight. What it learns is saved outside your saves, so the enemy carries its experience into every map and campaign sector you play.");
    para(t, "Around that sits a much bigger war: [accent]tiers 6-10[] for all seven Serpulo unit trees, [accent]ten whole new unit lines[] of ten tiers each, bosses, a living faction (the Spar), wildlife, new turrets, cores, industry, large maps and five campaign levels of its own.");
    head(t, "Where to start");
    bullet(t, "Build an army.", "Tiers 1-5 come from the usual factories and reconstructors. Tiers 6-10 come from the [accent]Warp Gates[] (Production page).");
    bullet(t, "Command it.", "Select units and pick a stance: [accent]Assault[] keeps them hunting, the [accent]Neural[] commands hand them to your own learning brain (Command page).");
    bullet(t, "Mind the bosses.", "From wave 100 a boss arrives every hundred waves. They rage at half health (Bosses page).");
    bullet(t, "Watch it learn.", "The Neural brains page shows what the AI has learned so far.");
    head(t, "What's new");
    NEWS.forEach($c9(t));
};

function sparkline(key){
    return extend(Element, {
        draw(){
            let h = hist[key];
            let x = this.x, y = this.y, w = this.width, ht = this.height;
            $Draw.color(CARD, this.parentAlpha); Fill.crect(x, y, w, ht);
            if(h == null || h.length < 2){
                $Draw.reset();
                let f = Fonts.outline; f.getData().setScale(0.7); f.setColor(DIM);
                f.draw("learning curve appears as you play", x + w / 2, y + ht / 2 + 6, Align.center);
                f.setColor($Color.white); f.getData().setScale(1);
                return;
            }
            let lo = 1e9, hi = -1e9;
            h.forEach(v => { lo = $Math.min(lo, v); hi = $Math.max(hi, v); });
            if(hi - lo < 1e-6){ hi += 0.5; lo -= 0.5; }
            Lines.stroke(Scl.scl(2)); $Draw.color(BLUE, this.parentAlpha);
            for(let i = 0; i + 1 < h.length; i++){
                let x1 = x + 4 + (w - 8) * i / (h.length - 1), x2 = x + 4 + (w - 8) * (i + 1) / (h.length - 1);
                let y1 = y + 4 + (ht - 8) * (h[i] - lo) / (hi - lo), y2 = y + 4 + (ht - 8) * (h[i + 1] - lo) / (hi - lo);
                Lines.line(x1, y1, x2, y2);
            }
            $Draw.reset();
        }
    });
}
const DOMAIN_NAMES = {ground: "Ground army", air: "Air force", naval: "Navy", spar: "The Spar", sentinel: "Your Neural Sentinels", builder: "Spar builders", vanguard: "Your Neural Vanguard", fourth: "Octaplex"};
pages.brain = t => {
    head(t, "The neural brains");
    para(t, "Each brain is a small actor-critic network shared by every unit of its kind. It picks what a unit does next, is rewarded for damage dealt and survival, and keeps what it learns between games. The curve is its average reward per life: rising means it is getting better at staying alive and hurting you.");
    if(api == null){ para(t, "[lightgray]The neural AI is not running."); return; }
    let cols = W() > 600 ? 2 : 1, n = 0;
    t.table(cons(grid => {
        for(let key in api.brains){
            let k = key, b = api.brains[k];
            grid.table(Styles.black6, cons($c10(b, k))).top().pad(6);
            if(++n % cols == 0) grid.row();
        }
    })).left().row();
    t.button("Brain tools (save, export, import, reset)", Icon.settings, run($f11)).size(380, 54).left().padTop(10).row();
};
pages.lines = t => {
    head(t, "Unit lines");
    para(t, "Every line has a job, wears that job's colour as its markers, and has a weakness to exploit. Click any unit to open its database page. Each ten-tier line is built tier 1 at a unit factory, tiers 2-5 at the reconstructors, and any tier at a Warp Gate.");
    LINES.forEach($c12(t));
};
pages.bosses = t => {
    head(t, "Bosses");
    para(t, "Bosses join the waves of every map from wave 100, one every hundred waves, and can be summoned at the [accent]Boss Warp Gate[]. Each arrives as a Guardian. At half health a boss bursts and is [scarlet]Enraged[]: +20% damage, +20% fire rate, +15% speed, and every ten seconds a [scarlet]rage pulse[] hurls back everything near it (a closing ring warns you). Destroy an enemy boss and its wreck is salvaged into your core - including the [accent]Titan Cores[] that tier 10 is built from.");
    BOSSES.forEach($c13(t));
};
pages.command = t => {
    head(t, "Stances");
    para(t, "Select units in command mode; stances sit in the command panel.");
    bullet(t, "Assault.", "The unit never idles: it hunts the nearest enemy anywhere on the map, then the next, then marches on the enemy core.");
    bullet(t, "Guard.", "Neural bodyguards. The unit follows you, keeps a ring round you (more of them in front, where you are going or aiming), fights at your side and never strays more than 34 blocks. Which threat each guard takes on is chosen by a learning brain that is rewarded for every threat killed and punished for every hit you take; it spreads guards over threats and carries over between games. If you drop under 40% health the ring pulls in and puts itself between you and the danger.");
    bullet(t, "Produce.", "For units with a weapon that makes units (drone pods, missile launchers, egg launchers): it stays put and keeps firing them.");
    head(t, "Neural commands");
    bullet(t, "Neural Sentinel.", "A command, next to Move and Repair. The unit is driven by your own defensive brain: it patrols and guards your buildings, scouts, and learns from every engagement.");
    bullet(t, "Neural Vanguard.", "The attacking twin: it pushes into enemy territory, sieges turrets, flanks, and learns what works.");
    para(t, "[lightgray]Settings > Synapse > \"New friendly units\" can put every new unit under one of these automatically.");
    head(t, "Veterancy");
    para(t, "A unit earns experience for every unit or building it destroys with its own weapons; tougher victims are worth more. Ranks are kept in saves.");
    t.table(cons($f14)).left().row();
};
pages.production = t => {
    head(t, "Warp Gates");
    para(t, "A Warp Gate summons the unit you pick once its materials are delivered, then warps it in just outside. If you are at the unit cap the gate holds the unit until there is room.");
    [["warp-gate", "tiers 1-4"], ["greater-warp-gate", "tiers 5-8, needs Magmatite"], ["apex-warp-gate", "tiers 9-10, needs Warscrap and Neutronium"], ["boss-warp-gate", "summons bosses, needs Singularium"]].forEach($c15(t));
    head(t, "Walking factories");
    para(t, "The Cradle line builds units in the field. Select a walker (or control it) and a panel at the top of the screen shows what it is building; [accent]Choose[] lists everything it can make. Each tier builds units up to one tier below its own, paid from your core. The Demiurge and the Worldforge build anything up to tier 10 for free.");
    icons(t, LINES[16][2].split(" ").concat(["worldforge"]));
    head(t, "Crowd fusion");
    para(t, "To keep huge battles playable, enemy units of one type that bunch together merge into one unit of the next tier. Settings > Synapse can tune or disable this.");
};
const MATERIALS = [
    ["magmatite", "magma-forge", "Location", "tier 6+", "The Magma Forge makes 0.6 a second on cold ground and up to 3.1 a second on a full bed of magma rock (hot rock and heat vents help too); Industrial and Titanic forges make 5x and 22x as much. Magmatite is also a hot ammo for many turrets."],
    ["warscrap", "wreck-recaster", "Combat", "tier 7+", "Every enemy machine you destroy sends its wreckage to your core: 2 from a Dagger, about 25 from a tier 5, 180 from a tier 10. The Wreck Recaster casts a slow, poor copy from scrap."],
    ["neutronium", "isotope-centrifuge", "Luck", "tier 8+", "The Isotope Centrifuge spins thorium apart under cryofluid. Most batches give scrap metals; about one in seven leaves a pellet."],
    ["singularium", "collapse-chamber", "Power", "tier 9+", "The Collapse Chamber needs 5,400 power units a second to crush Neutronium, phase fabric and Magmatite. Volatile: keep it in the core."],
    ["titan-core", "titan-core-synthesiser", "Bosses", "tier 10", "Bosses drop several when destroyed; a tier-10 wreck holds one about one time in three. The Synthesiser builds one at ruinous cost."]
];
const TURRETS = [
    ["pyroclast", "Lava mortar. Four shells of molten Magmatite that leave pools of slag. Ground only; for crowds of tier 5-7."],
    ["warden-wall", "Neutronium walls with ablative plating, in seven sizes from 1x1 to 8x8: no hit takes more than 1.6% of a 1x1 down to 0.3% of an 8x8, and they lose at most 7% down to 3.5% a second."],
    ["lodestone", "A decoy beacon enemies target before your turrets; ablative core (0.3% a hit, 4% a second)."],
    ["sanctum-spire", "Sends out a healing star that flies to the worst damage, mends along its way, bursts and builds destroyed blocks again."],
    ["deicide", "Built for the Ascendants: a twin-rail lance at 225 blocks that strips 3% of maximum health (1.5% with Neutronium) from every unit in its line, armour ignored."],
    ["sunspear", "Holds a beam of starlight on the strongest enemy for five seconds, then cools: 1.8% of maximum health a second to everything in the beam."],
    ["worldsplitter", "A 275-block siege mortar for ground giants: a huge blast, then 24 shards that each take 0.15% of a unit's maximum health."],
    ["swarmbane", "Quad flak that shreds swarms of small flyers."],
    ["aegis-array", "Point defence that also intercepts call-down strikes (lightning, missiles, orbital lasers, meteors) aimed inside its 60-block dome, one every three seconds."],
    ["skybreaker", "Twin flak rails that only shoot aircraft, at 85 blocks. Warscrap shells burst into piercing shards."],
    ["chronolock", "Locks the strongest enemy in reach in Stasis for five seconds. Bosses are immune."],
    ["longinus", "The giant-killer: its lance ignores armour and takes 4% of the maximum health of everything in a 112-block line."],
    ["event-horizon", "Throws a singularity: a gravity well drags in everything within 24 blocks, tears at it for six seconds, then collapses."]
];
pages.economy = t => {
    head(t, "The war economy");
    para(t, "Tiers 1-5 are built from Serpulo's ordinary materials. From tier 6 every tier needs one more material, and each of the five is [accent]earned a different way[] - you cannot simply mine more.");
    MATERIALS.forEach($c16(t));
    head(t, "Turrets against giants");
    para(t, "Five turrets built for the high tiers. Each does one thing no other turret does.");
    TURRETS.forEach($c17(t));
};
pages.world = t => {
    head(t, "Maps");
    [["Verdant Expanse", "1000 x 1000 survival; 300 waves through every tier. Also in a Spar-infested version."],
     ["Glacial Rift", "600 x 600 survival with naval waves."],
     ["Shattered Continent", "3000 x 3000 survival, the largest."],
     ["Synapse Grid", "2000 x 2000 planned industrial grid with thousands of resource plots."],
     ["War of Four Powers", "900 x 900: you, Crux, Malis and the Spar, each a fortress."],
     ["The Spar Bloom", "600 x 600, overrun by the Spar. Destroy the three hearts."],
     ["War of the Spar", "Four Spar colonies fight each other while you watch."],
     ["Siege of the Citadel", "800 x 400 attack: five defence lines and the Citadel."],
     ["Emberfall Ridge", "384 x 320 attack: four working Crux towns, from a river outpost to a volcanic citadel."],
     ["Proteus: Evolution", "600 x 600 wild basin: the roguelite mode. You are Proteus - survive the waves and choose what you evolve into every level."],
     ["Terrain Lab", "Test map for the height tiles: holes, hills, stairs, a canyon, sunken water and natural walls side by side with signs, plus a driving course for home-made vehicles. Sandbox."],
     ["Proving Grounds", "900 x 600 sandbox arena with no cores: fields, badlands, a river with fords, lakes, ridges and ruins. You get an invincible flying builder; set up Unit Summoners and watch."]].forEach($c18(t));
    head(t, "The Spar");
    para(t, "An organic faction that grows across the land, corrupts ore to breed its organisms and overgrows rock into hives. Its workers build and level up living structures; its organisms evolve up their own chains, and each of them hunts like a real animal: most have to get close, so guns with a long reach are the answer. Each colony learns with its own brain.");
    head(t, "Proteus and the Culmination");
    para(t, "Proteus began as a small walker with one gun and a neural seed that rewarded it for growing. It never stopped. Every fight taught it what it lacked, and every level it grew that thing: plating when it was hurt, wings when walls held it back, a hull when the land ran out, guns for whatever came at it. Near level 50 it is as strong as any tier-10 unit, and it keeps going.");
    para(t, "Somewhere past level 35 it grew neural tendrils and found that the Spar and the mote swarms could be taken over the same way it had taught itself. The organics became its hands; the Spar it touched took root inside it and bred for it. Segment by segment its body grew longer. The Culmination is what Proteus became when nothing was left to stop it: a single body that is every unit at once. (In game: level 80, twelve segments, Spar inside and neural tendrils.)");
    head(t, "Wildlife");
    para(t, "Wild creatures roam the maps: grazers that flee and predators that attack whatever comes near. Stingflies hatch in paper nests and defend them; Dunefangs sleep in burrows in the sand and come out to hunt; Gravehorns keep to the grass. What you kill shows up in the database. Settings > Synapse can switch them off.");
};
const TABS = [["welcome", "Welcome", "info"], ["brain", "Neural brains", "chartBar"], ["lines", "Unit lines", "units"], ["bosses", "Bosses", "warning"],
              ["command", "Command", "commandRally"], ["production", "Production", "production"], ["economy", "War economy", "crafting"],
              ["world", "World", "map"]];

function show(p){
    if(dialog == null) build();
    if(p) page = p;
    dialog.show();
    $t1();   // v14.50
    rebuild();
}
function rebuild(){
    if(body == null) return;
    body.clear();
    body.top().left();
    $t2();
}
function build(){
    dialog = new BaseDialog("Synapse Codex");
    dialog.addCloseButton();
    dialog.cont.table(cons($f19)).top().padRight(14);
    dialog.cont.pane(cons($f20)).grow().top();
}

function welcome(){
    let d = new BaseDialog("Synapse " + VERSION);
    d.cont.pane(cons($f21)).grow();
    d.buttons.button("Open the Codex", Icon.book, run($c22(d))).size(220, 60);
    d.buttons.button("@close", Icon.ok, run($c23(d))).size(160, 60);
    d.show();
}

function init(a){
    api = a;
    $t3();
    // sample the learning curves every 20 s of play; keep the last 90 points per brain
    let acc = 0, dirty = false;
    Events.run(Trigger.update, () => {
        if(!$Vars.state.isPlaying() || (acc += Time.delta) < 1200) return;
        acc = 0;
        try{
            for(let k in api.brains){
                let st = api.brains[k].stats;
                if(st.lives <= 0) continue;
                let h = hist[k] || (hist[k] = []);
                if(h.length == 0 || $Math.abs(h[h.length - 1] - st.lifeRewardAvg) > 1e-5){ h.push($Math.round(st.lifeRewardAvg * 1000) / 1000); dirty = true; }
                while(h.length > 90) h.shift();
            }
        }catch(e){}
    });
    let flush = () => { if(dirty){ dirty = false; $t4(); } };
    Events.on($EventType.SaveWriteEvent, $c24(flush));
    Events.on($EventType.StateChangeEvent, $c25(flush));

    Events.on($EventType.ClientLoadEvent, $f26);
}

module.exports = {init: init, show: show};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ $Vars.tree.loadSound("codex-open").play(0.6); }
function $t2(){ try{ $b2(); }catch(e){ body.add("[scarlet]" + e).wrap().width(W()); $Log.err("[Synapse] codex page " + page + ": " + e); } }
function $b2(){ pages[page](body); }
function $t3(){ try{ $b3(); }catch(e){ hist = {}; } }
function $b3(){ hist = JSON.parse($Core.settings.getString("synapse-brain-history", "{}")); }
function $t4(){ try{ $b4(); }catch(e){} }
function $b4(){ $Core.settings.put("synapse-brain-history", JSON.stringify(hist)); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] codex menu button: " + e); } }
function $b5(){ $Vars.ui.menufrag.addButton("Synapse Codex", Icon.book, run($f27)); }
function $t6(){ try{ $b6(); }catch(e){ $Log.err("[Synapse] codex pause button: " + e); } }
function $b6(){
            $Vars.ui.paused.shown(run($f28));
        }
function $t7(){ try{ $b7(); }catch(e){ $Log.err("[Synapse] welcome: " + e); } }
function $b7(){ welcome(); }
function $c8(names, size){ return r => {
        r.left();
        names.forEach($c29(r, size));
    }; }
function $c9(t){ return n => bullet(t, n[0] + ".", n[1]); }
function $c10(b, k){ return c => {
                c.margin(10); c.top().left();
                c.label(prov($c30(b, k))).left().row();
                c.label(prov($c31(b))).left().padTop(4).row();
                c.add(sparkline(k)).size(300, 54).padTop(6).left().row();
                c.add("[lightgray]what it likes to do").left().padTop(6).row();
                api.actions.forEach($c32(c, b));
            }; }
function $f11(){ if(api.showPanel) api.showPanel(); }
function $c12(t){ return l => {
        t.add("[accent]" + l[0] + "[]  [lightgray]" + l[1]).wrap().width(W()).left().row();
        let r = ROLE[l[2].split(" ")[0]];
        if(r != null) t.add("[#" + r.color + "]" + r.role + "[] [lightgray]-[] " + r.good + ". [lightgray]Weak:[] " + r.bad + ".").wrap().width(W()).left().padTop(2).row();
        icons(t, l[2].split(" "));
    }; }
function $c13(t){ return b => {
        let u = unit(b[0]); if(u == null) return;
        t.table(Styles.black6, cons($c33(u, b))).left().growX().padBottom(8).row();
    }; }
function $f14(r){
        r.left();
        [["veteran", "Veteran", "+8% damage, +8% toughness, +5% fire rate"], ["elite", "Elite", "+16% / +16% / +10%"], ["legend", "Legend", "+25% / +25% / +15%, self-repair"]].forEach($c34(r));
    }
function $c15(t){ return g => {
        let b = $Vars.content.block("synapse-" + g[0]); if(b == null) return;
        t.table(cons($c35(b, g))).left().row();
    }; }
function $c16(t){ return m => {
        let it = $Vars.content.item("synapse-" + m[0]), b = $Vars.content.block("synapse-" + m[1]); if(it == null) return;
        t.table(Styles.black6, cons($c36(it, b, m))).left().growX().padBottom(8).row();
    }; }
function $c17(t){ return m => {
        let b = $Vars.content.block("synapse-" + m[0]); if(b == null) return;
        t.table(cons($c37(b, m))).left().padBottom(6).row();
    }; }
function $c18(t){ return m => bullet(t, m[0] + ".", m[1]); }
function $f19(side){
        side.top();
        TABS.forEach($c38(side));
    }
function $f20(p){ body = p; }
function $f21(t){
        t.top().left();
        let w = $Math.min($Core.graphics.getWidth() / Scl.scl(1) - 80, 560);
        t.add("[accent]What's new").left().row();
        t.image().color(ACC).height(3).growX().padBottom(8).row();
        NEWS.forEach($c39(t, w));
    }
function $c22(d){ return () => { d.hide(); show("welcome"); }; }
function $c23(d){ return () => d.hide(); }
function $c24(flush){ return () => flush(); }
function $c25(flush){ return e => { if(e.to == GameState.State.menu) flush(); }; }
function $f26(){
        $t5();
        $t6();
        if($Core.settings.getString("synapse-welcome", "") != VERSION){
            $Core.settings.put("synapse-welcome", VERSION);
            Time.runTask(40, $f40);
        }
    }
function $f27(){ return (show()); }
function $f28(){
                let c = $Vars.ui.paused.cont;
                c.row();
                c.button("Synapse Codex", Icon.book, run($f41)).colspan($Vars.mobile ? $Math.max(1, c.getColumns()) : 2).width($Vars.mobile ? 410 : 450).height(55).padTop(6);      // v23.3: phones have three or more columns there; over two of them the button pushed the menu out of the screen
            }
function $c29(r, size){ return n => {
            let u = unit(n); if(u == null) return;
            r.button(new TextureRegionDrawable(u.uiIcon), Styles.cleari, size || 38, run($c42(u))).size((size || 38) + 10).pad(1).tooltip(u.localizedName);
        }; }
function $c30(b, k){ return () => {
                    let st = b.stats, lvl = $Math.min(LEVELS.length - 1, $Math.floor($Math.log(st.updates / 40 + 1) / $Math.LN2 / 1.6));
                    return "[accent]" + (DOMAIN_NAMES[k] || k) + "[]   [lightgray]" + LEVELS[lvl];
                }; }
function $c31(b){ return () => {
                    let st = b.stats;
                    return "[lightgray]lives [white]" + big(st.lives) + "[]   kills [white]" + big(st.kills) + "[]   deaths [white]" + big(st.deaths) + "[]\nlessons learned [white]" + big(st.updates);
                }; }
function $c32(c, b){ return (name, i) => {
                    c.add(new Bar(prov($c43(name)), prov($f44), floatp($c45(b, i)))).size(300, 18).padTop(2).left().row();
                }; }
function $c33(u, b){ return c => {
            c.margin(8).left();
            c.button(new TextureRegionDrawable(u.uiIcon), Styles.cleari, 64, run($c46(u))).size(76).padRight(10);
            c.table(cons($c47(u, b))).left();
        }; }
function $c34(r){ return v => {
            let s = $Vars.content.statusEffect("synapse-" + v[0]);
            if(s != null) r.image(s.uiIcon).size(28).padRight(6);
            r.add("[accent]" + v[1] + "[]  " + v[2]).left().padRight(20).row();
        }; }
function $c35(b, g){ return r => {
            r.left();
            r.button(new TextureRegionDrawable(b.uiIcon), Styles.cleari, 34, run($c48(b))).size(44).padRight(8);
            r.add("[accent]" + b.localizedName + "[]  [lightgray]" + g[1]).left();
        }; }
function $c36(it, b, m){ return c => {
            c.margin(8).left();
            c.button(new TextureRegionDrawable(it.uiIcon), Styles.cleari, 40, run($c49(it))).size(52).padRight(4);
            if(b != null) c.button(new TextureRegionDrawable(b.uiIcon), Styles.cleari, 40, run($c50(b))).size(52).padRight(10);
            c.table(cons($c51(it, m))).left();
        }; }
function $c37(b, m){ return r => {
            r.left();
            r.button(new TextureRegionDrawable(b.uiIcon), Styles.cleari, 40, run($c52(b))).size(52).padRight(8);
            r.add("[accent]" + b.localizedName + "[]  " + m[1]).wrap().width(W() - 80).left();
        }; }
function $c38(side){ return tb => {
            let id = tb[0];
            let ic = Icon[tb[2]] || Icon.book;
            side.button(tb[1], ic, Styles.flatTogglet, run($c53(id))).size(210, 52).padBottom(4).update($c54(id)).row();
        }; }
function $c39(t, w){ return n => t.add("[accent]" + n[0] + ".[]  " + n[1]).wrap().width(w).left().padBottom(8).row(); }
function $f40(){ return (FLASH.after($f55)); }
function $f41(){ $Vars.ui.paused.hide(); show(); }
function $c42(u){ return () => $Vars.ui.content.show(u); }
function $c43(name){ return () => name; }
function $f44(){ return (Pal.accent); }
function $c45(b, i){ return () => {
                        let st = b.stats, tot = 0, mx = 0;
                        for(let j = 0; j < st.actionCounts.length; j++){ tot += st.actionCounts[j]; }
                        return tot > 0 ? st.actionCounts[i] / tot : 0;
                    }; }
function $c46(u){ return () => $Vars.ui.content.show(u); }
function $c47(u, b){ return d => {
                d.left();
                d.add("[accent]" + u.localizedName + "[]  [lightgray]" + b[1]).left().row();
                d.add(b[2]).wrap().width(W() - 120).left().padTop(4).row();
                d.add("[lightgray]health [white]" + big(u.health) + "[]   armour [white]" + $Math.round(u.armor)).left().padTop(4);
            }; }
function $c48(b){ return () => $Vars.ui.content.show(b); }
function $c49(it){ return () => $Vars.ui.content.show(it); }
function $c50(b){ return () => $Vars.ui.content.show(b); }
function $c51(it, m){ return d => {
                d.left();
                d.add("[accent]" + it.localizedName + "[]  [lightgray]earned by " + m[2].toLowerCase() + "  -  " + m[3]).left().row();
                d.add(m[4]).wrap().width(W() - 170).left().padTop(4).row();
            }; }
function $c52(b){ return () => $Vars.ui.content.show(b); }
function $c53(id){ return () => { page = id; rebuild(); }; }
function $c54(id){ return b => b.setChecked(page == id); }
function $f55(){ $t7(); }
