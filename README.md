# Synapse — Neural Enemy AI & Ascendant Tiers

A Mindustry mod for **v8 (build 154+, tested on 160.8)**. It works on computers and phones: in the game, open **Mods > Mod Browser** and look for Synapse.
In game, open the **Synapse Codex** from the main menu or the pause menu for a guide to everything below.

## What it is

**The enemy learns.** Every enemy combat unit the computer controls is driven by a small neural network. It is rewarded
for the damage it deals and for surviving, and what it learns is saved outside your saves — so the enemy carries its
experience into every map, custom game and campaign sector. The Codex shows what each brain has learned so far.

**A much bigger war.**

| | |
|---|---|
| **Units** | Tiers 6–10 for all seven Serpulo trees, plus ten new ten-tier lines: burrowers, battle tanks, sniper tanks, flame mechs, medics, orbital-strike walkers, helicopters, miasma flyers, hoverships and walking factories. |
| **Veterancy** | Units earn ranks from kills — Veteran, Elite, Legend — on both sides. |
| **Bosses** | Warmonger, Harbinger, Amalgam, Worldforge and Gulpo. They arrive with a title band and a health bar, rage at half health, send out rage pulses, and leave salvage when they fall. |
| **Command** | Two stances (Assault, Produce) and two neural commands (Sentinel, Vanguard) that hand your own units to a brain that learns for you. |
| **Production** | Warp Gates summon any tier; walking factories build units in the field; the Boss Warp Gate summons bosses. |
| **War economy** | Five materials for tiers 6-10, each earned a different way: Magmatite (hot ground), Warscrap (kills), Neutronium (luck), Singularium (raw power), Titan Cores (bosses). |
| **Industry** | Four new cores, end-game turrets (including five giant-killers: Pyroclast, Skybreaker, Chronolock, Longinus, Event Horizon) and the Ragnarok nuclear silo, Titanic walls and factories, payload logistics, drills, rigs, projectors, Blastanium. |
| **World** | The Spar (a living faction that grows and learns), wildlife, and large maps up to 3000×3000, including the Siege of the Citadel attack map. |
| **Campaign** | Five late levels on Serpulo, 1000×1000 each, after the Planetary Launch Terminal: huge working enemy bases and a Spar nest, each harder than the last. |

## Getting started

1. **Build an army.** Tier 1 of each new line comes from the usual unit factories, tiers 2–5 from the reconstructors,
   and any tier from the Warp Gates (Warp Gate: tiers 1–4, Greater: 5–8, Apex: 9–10). From tier 6 each tier needs a
   new material - see the Codex's *War economy* page.
2. **Command it.** Select units and pick a stance or command. *Assault* keeps them hunting; *Neural Sentinel* and
   *Neural Vanguard* let them learn to defend or attack on their own.
3. **Expect bosses.** From wave 100 a boss arrives every hundred waves.
4. **Options** are under **Settings > Synapse**: the neural AI, crowd fusion, wildlife, veterancy, the boss bar.

## Where things are saved

The neural brains are saved to `synapse/brain.json` in your Mindustry data folder, not in your saves.
**Settings > Synapse > Neural Command panel** can export, import or reset them.

---

# Changelog

## v23.9 - walking suppliers

- **The whole Cradle line locks onto factories**, Crib to Demiurge: 50% faster up to 200% faster, and 15% to 45% of the items come back.
- **It supplies factories with points**, the system behind Multimetal and OmniMetal: 1 point a second from a Crib up to 75 from a Demiurge, shared by the factories around it that are short of something. The factory it is locked onto gets the same amount once more.
- **Two small healing guns** on every one: the green one heals buildings, the blue one heals units. They aim by themselves.
- **The Crib builds tier 0 units.** Fixed: walking factories could build units you had not researched yet.
- **Baby Proteus** in the Micro Fabricator: tiny, one gun, learns and evolves like the big one and grows up into it. The Proteus could not be built any more since the Ground Factory became a reconstructor.
- **Never more than 32 animals on a map**, fewer on small maps, and never more than 6 Dunefangs. Burrows no longer gain two extra snakes every time a save is loaded.

## v23.8 - the Crib locks on

- **The Crib locks onto factories.** It climbs onto a factory of your team and holds on: the factory works 50% faster, and a crafter gets back 15% of the items it uses. One Crib per factory.
- Idle ones do it by themselves when a free factory is within six blocks. Send one onto a factory to choose it, or order it elsewhere to make it let go. Driving one: Shift, or the button "Lock on" on phones.

## v23.7 - the Cradle line walks again

- **Cradle line, Crib to Demiurge:** two and a half times the health and more armor. Every one shoots down bullets and missiles with point defense guns; they still have nothing against attackers, so guard them.
- **Their legs are new.** Both halves were too long for where the feet stood, so the legs folded up and the knees flipped from side to side.
- **They find their way on your team.** They used to walk straight into walls and get stuck there. Walls stop them now like any other ground unit, and they go round.
- **Units look as far as they shoot**, plus two blocks. Small ones used to look up to four times as far. Giants keep their far sight.
- Fewer searches: spore crawlers, entrenched Motes, shields and shots no longer look for enemies every single frame.
- The game calls into the mod's scripts a handful of times per frame instead of some 300 times. That and the shorter sight save about 5% of the time per frame.

## v23.6 - smoother on phones

- The mod needs about a third less time per frame on phones, and the short hitches during fights are smaller. Measured in one battle on a 440x440 sector.
- Each script used to look at every unit on the map, every frame. There is now one shared list, sorted by kind.
- Scripts of giant units sleep until one of them is on the map.
- The enemies still learn while you play, but on a second processor core.
- The scripts are rewritten for speed when the mod is packed, which is why some helper functions have names like `$f12`.
- Nothing about units, blocks or balance changes in this version.

## v23.5 - first steps, nests, and a toy

- **Four beginner sectors around Ground Zero:** Hungry Hollow, Leaky Creek, Rust Garden and Thin Ice. Small bases with copper walls, a gate and Duos fed by drills; now and then they send a tier 0 unit. From the second one on the front guns are Quartets, and the last two have a Volley on each side of the gate. Easy to take. Only peaceful animals live there. John Mindustry pays each of them a visit on wave 10 (his shots are weak there).
- **Generators:** the Galvanic Cell burns 1 copper and 1 lead. The Dread line (Dread Dynamo to Apocalypse Engine) makes more power the more enemies are near, the Echo line (Echo Dynamo to Tectonic Engine) the more terrain walls are near.
- **Comically large Mechanical drill:** 24 x 24 tiles, 999 copper, researched right after the Mechanical Drill. It goes up in one piece and pays back like any building.
- **Animals:** Stingflies hatch in nests and defend them. New: the Dunefang, a sand snake with digging claws that lives in burrows on sand and comes out to bite. Gravehorns only appear on grass. Organic creatures killed near your units or buildings show up in the database.
- **Dinghy:** nearly three times as fast, and it rams enemies every few seconds.
- **Gulpo:** one in ten sings the metal version of his song.
- **Jokes setting** (Settings > Synapse): switches the joke bosses, buildings and events off and on, also in the middle of a game. Gulpo stays.
- Two more things that are not explained here.
- The "Keep going to travel" message at the edge of a sector no longer piles up.

## v23.4.1 - the old unit sprites are back

- The unit bodies redrawn in 23.4 are taken back: those units look as they did in 23.3. The thicker legs of the higher Crawlers and Novas stay, and so does everything else from 23.4.

## v23.4 - sharper sprites, smarter bases, prizes for sectors

- **Sprites.** The bodies of 99 units are redrawn: every line except the Flares and the burrowers, which already had this look. Sharp outlines, pale edges, dark grooves with short struts, and lights as large connected shapes, modelled on how the game draws Reign, Corvus and Navanax.
- **Legs.** The higher Crawlers and Novas stand on much thicker legs.
- **Ironvein Assembly** has nearly all its guns in a fortress at the front. The further in you get, the lighter it is defended.
- **Cinder Forges** is a sky fortress: most guns shoot only at aircraft. Attack it on the ground.
- **Overrun Foundry** has all its factories in one works in the far corner. Chains of Wormhole Conveyors bring everything to the guns and Warp Gates of the town, so cutting a chain starves them.
- **Warp Gates of enemy bases** have a free yard in front and a clear way to the big doors. Some of them built the wrong unit; fixed.
- **Prizes.** Capturing the late sectors opens the top of the tech tree: tier VIII units with Ironvein Assembly, tier IX with Marrow Basin, tier X with Overrun Foundry, and the last turrets of the lines spread over all five. What a save has already researched stays researched.
- **Faster start on computers.** The sprites of the giant units load beside the game while the menu is already open.

## v23.3 - five campaign levels

- **Campaign.** Five late levels on Serpulo, each 1000 x 1000, in this order after the Planetary Launch Terminal: Ironvein Assembly, Cinder Forges, Marrow Basin (a Spar nest), Overrun Foundry (an enemy base and the Spar) and The Last Arsenal. Their factories make the ammunition for their turrets, so cutting a supply line silences guns. They are heavy levels: phones show a size warning first.
- **Waves.** The tier 0 units (Dab, Speck, Midge and the others) now turn up in early enemy waves.
- **Titanic Doors.** Computer teams open their Titanic Doors when their army wants through, and close them again.
- **Menus.** The menu of a building stays on the screen and beside the block panel when the view is zoomed out or the building is near an edge. The Sandbox button no longer covers the core's items. The Unit Arena window shows its labels in full. On phones the pause menu and the Schematics window fit upright screens again.
- **Freeze.** Landing on a map with a big Spar colony froze the game for several seconds while it drew all strands at once. They are drawn bit by bit now.

## v23.2.2 - phone buttons and floating guns

- **Phones.** On phones the Upgrade all, Walled and Sandbox buttons sit in the top right corner now, out of the way.
- **Small units.** Seven of the smallest units (Dab, Twinkle, Stiletto, Matchstick, Minnow, Sprat, Dinghy) have no separate gun any more and shoot out of their body; guns that floated beside the Ascendant and the Hornwork sit on the hull.

## v23.2.1 - maps and campaign on phones

- **Phones.** On Android the mod stopped halfway through loading, so maps and saves showed "corrupted or invalid map file" and the campaign crashed. Everything loads now.

## v23.2 - one mod for computers and phones, and fixes

- **Phones.** Synapse is one download for computers and phones now. Phones load half-size sprites, a quarter of the memory, and the pictures of the giant units only when one appears; computers get the full-size sprites as before. On phones the 2000 x 2000 and 3000 x 3000 maps are hidden, because no phone has the memory for them, and maps from 900 x 800 up carry a warning. Vehicle parts are in the Units section there.
- **Frozen shots.** A turret or shot that stops being updated by the game (seen once: a Fuse frozen in the middle of its shot) is started again or removed within a few seconds.
- **Sandbox tools.** The damage and healing tools of the unit menu work on buildings too, with a click or over an area.
- **Fixes.** The "Unit cap reached" sign of the Warp Gates no longer follows you into other saves and maps. Breaking blocks no longer crashes in changed versions of the game such as Foo's Client. Bombs, bolts and drop pods in flight, and Menders that a shutdown had switched off, are cleaned up when you change maps. Cliff shading and shockwaves are drawn precisely on phones.

## v23.1 - healing turrets, one tier 2 reconstructor, drills, bridges and walls redrawn

- **Healing turrets.** Three turrets heal your buildings now, in place of the Renewal Projector, Rebirth Spire and Sanctum Spire (old ones turn into them). Renewal Beam: a steady beam that swings round very fast and locks on, 45 blocks, 8% a second. Rebirth Cannon: the beam plus orbs that split into six seeking ones, 70 blocks. Sanctum Star: every 8 seconds a star flies up to 250 blocks to where most damage is, heals along its way, then bursts and rebuilds up to 12 destroyed blocks with materials from your core. More range, less healing in total than before. Phase Fabric makes them heal half as much again.
- **One tier 2 reconstructor.** The Basic Reconstructor turns every tier 1 unit into tier 2: ground, air and naval. It stands right before the Additive Reconstructor in the menu, no longer in a size picker, and can be built on shallow water. Air and Naval Reconstructors in old saves keep working.
- **Conveyors, junctions, cores.** Junctions pass about 19 items a second instead of 13, more than a titanium conveyor brings; Hyper Junctions about 25. Titanium conveyors, walled ones and the Titanium Bridge Conveyor never take part in a power grid. Core: Shard is in the size picker of the cores; place it over a Spark or Kernel.
- **Bigger Multimetal and OmniMetal factories.** New: Industrial (4x4) and Titanic (8x8) Multimetal Smelter, Industrial (6x6) and Titanic (12x12) Omni Forge. They give more metal for the same materials than the small ones.
- **Rest while paused.** When the game is paused and nobody touches it for 4 seconds, it drops to 8 frames a second, after 30 seconds to 3. Any key or mouse movement wakes it. Not in multiplayer.
- **Drills, bridges and walls redrawn.** New sprites for all drill upgrades, oil rigs, magma taps, mini drills, bridge upgrades and all walls of 3x3 and larger. 1x1 and 2x2 walls have the game's own sprites again.

## v23.0 - Vehicles without limits, and new blocks
**Vehicles**
- No limit any more to how large a vehicle you can mark out and launch. Energy grows gently with size: the first 25 tiles of hull are free, then every tile costs 0.3 energy a second.
- New: Small Vehicle Core (1x1).
- Vehicle Engines make a little power by themselves, on the ground and without fuel, like a solar panel: 3, 12, 27 and 48 power a second for the four sizes.
- Very large vehicles draw and drive much faster than before.
**Building**
- The deconstruction area (hold right click and drag) can be any size.
**Materials**
- New: Multimetal Block (5 Multimetal) and the Multimetal Packer (1x1) that presses it. Factories no longer take loose Multimetal as a stand-in; it must be packed first. The Omni Forge takes blocks too. Turrets still fire loose Multimetal.
- **Check your old bases:** a conveyor that brings loose Multimetal into a factory now stops; put a Multimetal Packer in front.
- Warp Gate costs use the new materials. Warp Gate: Multimetal. Greater: Multimetal and OmniMetal. Apex: OmniMetal and Duranium. Boss: OmniMetal, Duranium and Quadanium. The units of tier 5 and up and the bosses need some of them too. A gate keeps the OmniMetal its recipe needs.
**Sprites** (about 470 pictures redrawn in the game's own block style)
- Every vehicle part; the new items and all eight canisters.
- The new factories and the Industrial and Titanic sizes of all factories. Each product has its own heart, and flames, weaves and presses sit where the new art has them.
- The four Warp Gates, the Fortress Forge and the five late reconstructors.
- Payload conveyors, routers, loaders, unloaders, constructors and deconstructors in all sizes, the Payload Silo and its unloader, the Payload Flinger and its six upgrades.
- Exodus launch and landing pad and their pod, Nuclear and Extinction Shock Mine, Unit Summoner, Unit Shredder, Atomic Disassembler, Genesis Centrifuge.
- Batteries, power nodes, steam turbines and reactors; Floodlight, Arc Beacon and Lighthouse.

## v22.4 - Mini drill crash
- **Crash fixed.** Choosing the Mini Mechanical Drill or the Mini Pneumatic Drill and pointing at ore crashed the game, because the two drills had no sprites loaded. The Mini Water Extractor and Mini Oil Extractor had the same fault. Every other block was checked too.

## v22.3 - Calm skies
- **Calm hovers and helicopters.** Scourge, its Striker, Ravager, Devastator, Annihilator and Hurricane, and the helicopters Peregrine, Gyrfalcon, Condor, Lammergeier, Roc and Simurgh, are redrawn with large, quiet facets like the giants of 22.2: pale noses, dark tails and fewer, clearer lights. Their guns, bombs and the great blades of Devastator and Annihilator match. Shapes, rotors, ramming and the sliding knife are unchanged.

## v22.2 - Calm giants
- **Calm plates on the giants.** The big units of five lines wore so many small plates that they shimmered. Panacea to Elysium, Blight to Pandemic, Furnace to Vulcan, Colossus to Armageddon and the walking factories Atelier to Demiurge are redrawn with large, quiet facets, bright in front and dark behind, like the small hand-painted tiers of their own line. Shapes, guns and Armageddon's four wheels stay as they were.
- **New legs for the fortresses.** Redoubt to Acropolis walk on new legs: two armor shells with a piston between them, a round knee with a light in it and a foot with three broad toes. The old ones were still flat and dark.
- **Balance: Plague.** Its brood missiles were shot down or caught by shields before they arrived. They now fan out, fly faster and have 6000 health and real armor instead of 700 health, but each one does only about a tenth of the damage. In test duels Plague now beats Imperator, the Dagger of its tier, slowly and by wearing it down.

## v22.1 - Painted by hand
- **Painted by hand.** Epsilon, Zeta, Eta and Ascendant, the core units you fly, are painted facet by facet, straight on from Gamma, with new guns. So are 42 small and middle units: Dab to Buttress, Mote to Pall, Cinder to Smelter, Skiff to Reaver, Kestrel to Goshawk, Pike to Juggernaut, Cradle to Workshop, Pox, Hirudo, Leechling, Sporeling, Plaguegrub, Glimmer, Flicker, Speck, Hearthguard and Forgehand.
- **Burrowers and fortresses.** Fissure to Pangaea lose the criss-cross pattern and get big calm facets. Redoubt to Acropolis are now walls of great plates round their gun platforms, bright on top like the game's own units, with a light in your team's color in the middle.
- **Paragrim and Warhammer.** Paragrim is an empty hood with two burning eyes and a torn cloak. Warhammer has a ram as wide as the road, clamps over bare tracks and the drum of its chain in the middle.
- **Every vanilla line its own skin.** The big Daggers, Novas, Monos, Crawlers, battleships and support ships used the same surface and the same crystals. Each line now has its own: riveted panels for the Monos, long lines for the Novas, overlapping plates for the Crawlers, and crystals of another shape for each.
- **Balance.** Contagion sends out roots of rot that drain the three nearest ground enemies through their armor and mend it, and it is faster. Devastator throws its blades almost twice as often and they turn a little towards the target. Pestis, Plague, Contagion and Devastator have more health, and the creatures of Plague bite harder. Against the Dagger of their tier Contagion and Devastator now win narrowly, Pestis draws, and Plague still loses, but by less.

## v22.0 - The night of the redraws
- About 110 units redrawn in five new styles after the game's own giants; the Dab line is an open jaw that widens with each tier; tanks after Erekir's in Serpulo colors.
- New abilities: Open Jaws (Dab), Payback (tanks), Slipstream and ramming (hovers), Decoy Flares and Rotor Wash (helicopters), Hatching (Motes), Kindled (fire warriors).
- Balance from about a hundred duels; the lightning of Autarch, Kraken, Tiamat and Theraphos no longer hits like a full shell.

## v21.1 - The animals of Serpulo redrawn
- Stingfly, Thornmaw, Mossback, Driftwing, Tidecrab, Brinejaw and Gravehorn are drawn anew, each with its own coat, and they are a little larger on screen. Thornmaw, Mossback and Gravehorn have new legs. Gravehorn has three horns and a collar of bone, and Mossback has a meadow on its shell.

## v21.0 - The walking factories redrawn
- Every walking factory is now a different machine: a crate with grabbers, a warm core in two rockers, a stem with three pods, a press, a crab with crane arms, a mill with six stacks, a printer with four nozzles, a comb full of cells, a queen with two docks, a mill of great cogs and a hall where four pylons bend over what is being made. New legs and joints for all.

## v20.9 - The Octaplex redrawn
- Every plate of the Octaplex now carries fine grooves, slots and lit edges in the game's own colors, and its crystals glow in two tones with the team's light inside. All of it is still drawn live from the real four-dimensional shape, so it changes as the boss turns.

## v20.8 - The Apache redrawn
- The Apache is drawn anew at its full giant size, so its detail is as fine as on every other unit: hooked wings full of missile tubes, turbines on its shoulders, two glass seats, a tail like a scorpion's and a long new chaingun.

## v20.7 - Harbinger, Radiance, Warmonger and Worldforge redrawn
- Harbinger is a bell whose long split barrel runs through its whole body. Radiance is a caged light with a fan of blades behind it. Warmonger is a horned hulk with two giant rotary guns in its shoulders. Worldforge is a walking dock with cranes, a hearth and eight new legs, and you can see its units take shape in the open bay.

## v20.6 - Amalgam redrawn
- Amalgam is now welded together from the giants as they look today: the crown of Paramount, the heads of Tiamat, the ribs of Genesis, the claws of Thalassa, the tentacles of Oblivion, Nyxarach and the ring of Apeiron, all wired into one heart. New legs and guns, and every signature weapon sits on the giant it came from.

## v20.5 - The Burning God redrawn
- The Burning God is a forged shell that has broken open, with the fire and the great eye inside it. Its flames, its three armored rings, all their eyes and the Burning Eyes it calls are drawn anew in the game's own style, and it still looks at you.

## v20.4 - The helicopters redrawn
- All eleven helicopters, Wren to Simurgh, are drawn anew with dense detail: a new hull for each, new chin guns, rocket pods, laser cannons and bomb racks, and the rotors sit where the new hulls carry them.

## v20.3 - The hover units redrawn
- Redrew all eleven hover units and the Scourge's little partner, with new guns, blades and hatches. The fans turn where the new hulls have them. The Annihilator's great blade now lies in a slot of its own size.

## v20.2 - The fire warriors redrawn
- Redrew the whole Matchstick line, from the burning match to the crowned god of the forge, with new shields, weapons, arms, legs, loose shells and Vulcan's doors. The five biggest are drawn at (nearly) full size now, not enlarged. Vulcan's great shield no longer hides its head; Ember's scepter is no longer drawn too dark.

## v20.1 - The Mote line redrawn
- Redrew the whole Mote line as creatures of the plague: mites, a skate, a horseshoe crab, a jellyfish, a moth, a living base, a crowned beast, a locust with great jaws, a swollen tick and the crown itself, with eyes that follow their target.

## v20.0 - The flying healers redrawn
- Redrew the whole Dab line as flying healers with a shape of their own per tier: buds, leaves, a flask, a cross, buttresses, a water lily, a shield bearer, a temple, a pair of hands and six wings.

## v19.9 - The tanks redrawn
- Redrew the tanks from Ironclad to Armageddon as heavier, more believable tanks: glacis plates, side skirts over the tracks, engine decks, fuel drums, and new turrets, silos and loose armor.

## v19.8 - The naval lines redrawn
- Redrew the last five ships of both naval lines, with new guns, silos and flank armor: Bowhead, Cachalot, Leviathan, Kraken, Tiamat, Glaucus, Tethys, Hexabranch, Chromodoris and Thalassa.

## v19.7 - Healing mechs, drawn anew
- Magnetar, Blazar, Singularity, Hypernova and Genesis have new bodies, guns and legs: Magnetar is a horseshoe magnet, Blazar throws two jets, Singularity bends round a hole, Hypernova carries a row of rails, Genesis is a spine with a bore between ribs. The three smaller ones stand on longer legs.

## v19.6 - Crawlers, slim and dense
- Theraphos, Nephilos, Arachnarch, Broodmother and Nyxarach are drawn anew once more: slimmer bodies with air between their limbs, slimmer legs, and details as small as the game's own instead of blown-up ones.

## v19.5 - Giants with long sight

- The higher Daggers (Dominion to Paramount) and Crawlers (Theraphos to Nyxarach) are drawn anew: bodies, guns, arms and legs.
- Giants see and shoot much farther. Reach used to be counted from the middle of the hull, so a hull like Oblivion's used most of it up, and an enemy brain saw nothing beyond 70 blocks.
- An idle giant of yours goes out to an enemy it sees and comes back afterwards. An order, Hold Position or Hold Fire comes first.
- Oblivion's thin tendrils are cords of armoured links now. The Ice Mage is nothing but its white hood and cloak.

## v19.4 - Oblivion's god
- The Eye of God opens in a door of torn sky and burns with a river of stars. Something keeps it censored.
- The Hand of God comes out of its door at an angle and has four ways: it crushes from above, strikes as a fist, lets itself drop, or scrapes along the ground and closes round its prey.
- Oblivion's machine arms are redrawn. They hook right through their target, sink in when they punch, and sometimes it is one gigantic spear that stabs again and again.
- Loose limbs of the Oblivion slip out of our world into the fourth dimension and hurt whatever hides there. A Plumb Line keeps them here.
- All weapon and missile sounds of the mod are much quieter; the bigger the unit, the louder it may be.
- Being that close to something like that is not good for anybody.

## v19.3 - The great Flares, drawn anew

- Corona, Syzygy, Totality, Occultation and Oblivion have new bodies and new guns in the game's own style. Every tier has its own shape, all are pointed in front, and they get stranger the bigger they are.
- Totality, Occultation and Oblivion are followed by loose limbs. Nothing holds them: they bob, tilt, fall behind in flight, swing wide in a turn, and tumble away when their owner dies.
- Oblivion's tentacles wave and stream behind it. When it lands, its horns, wings and tentacles fold down and become its ten legs.
- Shots leave from the muzzles of the new guns, and hit sizes follow the new bodies. Damage, health and speed are unchanged.

## v19.2 - Calm legs

- Gargantua and the other walking Spar plant their feet and take calm steps, however fast they turn. Their legs no longer flicker from side to side. The feet of the other big walkers can't race either.
- The ice boats are out of the game (Frostling, Rime, Floe, Sleet, Snowdrift, Icebreaker, Permafrost, Glacier, Avalanche, Boreas, Absolute Zero). In an old save, a ship of the same tier from the Risso line takes their place.

## v19.1 - Softer sprites

- Every sprite of the mod is now smoothed the same way the game smooths its own, dark outlines included. Units, weapons and blocks of the mod no longer look rougher than the game's.
- Upheaval, Seismarch, Orogen and Pangaea have finer details. They used to grow with the unit.

## v19.0.1 - Crash fixed

- Fixed the crash "Cannot read field accel because this.type is null" (Bullet.update). A bullet that was removed a second time while its last blast was still going off was put away twice; later two guns were handed the same bullet.

## v19.0 - The ground bites back

A new line of eleven units: the **burrowers**, legless digging machines full of rose crystal.

- **They dig.** A burrower sinks into the ground, travels in a straight line under walls and shots, and breaks out below the enemy. A ridge of earth shows where it is, cracks warn you where it comes up. It never comes up in a wall or in deep water. If you drive one: Shift digs towards the mouse, on a phone there is a Dig button.
- **Pebble** (tier 1) bites from below. **Tremor** sends a shockwave that throws units aside. **Furrow** leaves trenches that slow enemies. **Scarp** raises a crystal wall that stops shots. **Fissure** splits the ground: small units fall in. **Chasm** digs a tunnel your walking units can use. **Rift** opens a pit that drags everything to its middle. **Upheaval** turns round and fires a fan of shards from its tail. Near a **Seismarch**, damage done to enemies happens a second time, a quarter as hard. **Orogen** rams and pushes up hills. **Pangaea** (tier 11) breaks into seven continents that fight on their own, then joins again.
- **Building them:** Pebble in the Micro Fabricator or Warp Gate, Tremor in the Ground Factory, Furrow to Chasm in the Additive to Tetrative Reconstructors, everything in the Warp Gates. Costs in the Warp Gates are those of the tank line; the reconstructors ask for their usual materials. They are in the tech tree, the Codex, the Unit Arena, the auto battles and the enemy armies.
- **Goo:** organic creatures no longer explode. They burst into goo that splatters over the ground and fades.

## v18.8 - The living colony

- **The Spar are drawn anew**, all 41 of them, each after a real animal and still mostly red: an anglerfish, a kraken, a mosasaur, a giant centipede, an emperor scorpion, an alligator snapping turtle, a goblin shark, a mantis, a leaf-tailed gecko and many more.
- **They are soft.** Bodies, wings, fins, tentacles, necks and tails bend along their whole length; only teeth, claws and stings are hard.
- **Their size fits their health.** The Abyssal, for one, is as big as a ship now.
- **They hunt like animals** instead of firing odd projectiles: jaws that open before they snap, a frog's tongue, a goblin shark's inner jaws, arms that hold and pull, a death roll, a centipede's coil, a falcon's dive, a rhinoceros beetle's charge, a scorpion's sting, webs, quills, a pistol shrimp's claw, an electric eel's shock. Small prey is swallowed whole.
- **The Ice Mage** has a new body and a white cloak that flows in the wind.
- **Auto battles: choose the lines.** Pick a line for each side; tiers take turns and the numbers are evened out.

## v18.7 - The logbook
- **Battle log** for the Unit Arena: every battle is written down, with who won, which units and how many. The compact list shows the essentials; click a battle for the specifics (health, damage taken and dealt, kills, healing and time of death for each unit). A second tab adds everything up per unit: win rate, damage, how long it lives. Open it from the arena panel or the *Auto* window. It is also a plain text file, `synapse-battle-log.txt` in the game's data folder; *Open folder* takes you there.
- **New looks** for four whole lines, 44 units: the Bodkin tanks (real tracks, long guns, sloped armor), the hoverships, the Salve line of flying medics and the Matchstick line of warriors.
- **The ground is put back after every match.** Lava, craters or changed floor of the Forge King, the Culmination and anything else are gone when the next battle starts. What you painted yourself in the sandbox stays.
- **Helicopters** are now helpless against Parallax turrets and all their bigger versions: the beam grabs them first, stalls the rotor, and tears off health by share, so big ones fall as well.
- Zoomed far out, the ground is one calm picture instead of a flickering pattern.
- Fixed: the Core: Shard still stood in the Unit Arena when the arena came from a save of an older version.

## v18.6 - The show must go on
- **Auto battles** in the Unit Arena, for watching or streaming: press *Auto* on the left and battle follows battle by itself. Both sides are of the same tier, and numbers even out what is left. A card introduces the two sides, a score bar shows health, time and wins, and every unit has a record of battles won and lost.
- Now and then (one battle in eight, adjustable) a **boss** turns up, joke bosses included, and then nothing is fair.
- They really fight: whoever has no enemy in reach walks up to one, and while nobody is hit, everyone goes closer. A battle in which nothing happens, or that runs past the time limit (2 minutes, adjustable), ends and the next one begins.
- *Hide the game's buttons* leaves only the battle, the score and the cards on the screen.
- **Spectator camera** rewritten: it follows the units themselves, keeps the whole fight in the picture and no longer zooms in too far. Set the zoom with the mouse wheel, two fingers or the buttons next to the eye while it keeps following; *Fit* switches the automatic size off.
- **Unit Arena**: no core and no unit for you. You look on with a free camera, as after dying in a multiplayer game.

## v18.5 - John Mindustry
- New joke boss: **John Mindustry**, a completely normal Dagger with a top hat and a mustache. Nothing can hurt him. He walks up to your buildings, comments on your defense in the most refined language, and self-destructs after 3 minutes. Wave 40 and every 60 waves after that, the Sandbox and the Unit Arena.

## v18.4.1
- Fixed: all sound could go silent in big fights until the game was restarted. Some of the new short gun sounds were damaged.
- Pausing and unpausing fades the sounds instead of cutting them, so there is no loud blip any more.
- A few fast guns were nearly silent because their sound was cut before the shot. They can be heard again.

## v18.4 - Beastmaster
- **Nyxarach** has a siphon that reaches 120 blocks. It does barely any damage but heals Nyxarach; what is left over goes to Atropos and the brood. All its beasts attack whoever hangs on the thread.
- **The Puppeteer** plunges its throat to the ground and pours out three new beasts: **Scytodes** spits glue from afar, **Solifuge** is fast and bites through armor, **Megarachne** rolls in and bursts.
- **Atropos** lifts its four front legs, folds a blade out of each and cuts. The wounds open all at once. Extremely heavy damage to units, very little to buildings.
- **Plumb Line**, a new block (3x3): pulls whatever has four dimensions into our world, also when it is elsewhere and can't be seen, and holds it for about 12 seconds. Then it cools down for 8.
- **Unit Arena**: Omni Floor everywhere, so every unit can go anywhere. New tile: Dark Omni Floor.
- All 11 helicopters and 10 walking fortresses are redrawn in the vanilla look.
- Dominion to Paramount no longer charge. Paramount's four rotary guns fire bigger shells that look like nukes.
- Guns that fire very fast have short, quiet sounds that no longer pile up.

## v18.3 - Threads
- **Nyxarach** has little health now, but in its first fight the Puppeteer lowers **Atropos** beside it, far bigger and stronger. If Nyxarach dies before Atropos has killed anything, Atropos falls apart into golden webs. If Atropos dies while Nyxarach lives, it explodes across almost the whole map without hurting its own side. Units and walls in the way take part of the blast and shelter what is behind them. The Puppeteer also runs a finger through the strongest enemy in reach.
- **Octaplex**: a neural net of its own decides when it leaves our world, where it goes and when it comes back. No fixed timer, and nothing shows where it is going.
- **Neural nets** feel the fourth dimension and can dodge what comes from it. They also sense how steep a target is and can climb, dive or find a place from which their guns reach.
- **3D aiming**: guns no longer wait for a target they can't reach, and side guns no longer wait for the main one. The switch to turn it off is first in Settings > Synapse.
- **Unit Arena**: even canals, the same in all twelve directions, so ships can fight too.
- New tile **Omni Floor**: ships sail on it, everything else walks and drives on it at full speed.
- **Deaths**: aircraft that are knocked away skid along the ground before they explode. Wrecks that take 1.5 times their health burst at once, in the direction of the attack.
- **Helicopters** fly far higher than other units. The Simurgh's nukes hang underneath and drop before they fly off.
- **Forge King**: its steps shake the screen and throw up rocks and splinters.
- Paramount's shield units stay with it. The Culmination's segments have armor plates like the tanks.

## v18.2 - The fourth dimension

- **New boss, the Octaplex:** a real four-dimensional body (a 24-cell with eight arms). You see, and can hit, only the slice of it that crosses this world. It turns in all six planes of 4D space, so arms shrink, vanish and come back.
- **4D shards:** arms that point out of the world fire shots that nobody can see, stop or shield against until they cross back in at the target.
- **4D collisions:** a shard's path is a straight line through four dimensions, tested against the whole 4D body of an enemy Octaplex, also the parts outside this world. Two of them can aim at each other and fight where nobody sees them. Ordinary shots hit the arms that show. Ordinary units are flat along the fourth direction and are hit only where a path crosses this world.
- **Hyperspheres** swell out of nowhere, shrink and are gone. A ring shows where.
- **Stepping out:** it leaves the world, cannot be hit, passes over everything and returns on top of its strongest enemy. A ring shows where.
- **Violet** is one side of our world, **teal** the other.
- **Where:** the Sandbox, the Unit Arena and the editor. It does not come with the waves yet.

## v18.1 - Up and down

- **3D aiming:** units and shots have a height. Aircraft cruise, dive to attack, climb away and jink when hit. Turrets and units tilt their guns up and down as well as turning them, with a speed and a limit, and hold fire until they are on target. Shots only hit what is at their own height: they pass under aircraft and over buildings.
- **Good and bad:** fast-turning guns track climbing targets, slow ones lag. Tanks tilt only 40 degrees, so aircraft right above them are safe; anti-air turrets reach 88. The database shows it under *Tilts up to*.
- **Air defense:** anti-air turrets with nothing else to do shoot down enemy shells and missiles.
- **Settings > Synapse:** *3D aiming* turns it off, *Show height and tilt under the mouse* shows the numbers.
- **Neural net:** units feel it when a shield of theirs is hit, react at once and learn from it. They also feel how high they fly.
- **Unit Arena:** *Spawn all* and a *Spawn* button for each team put units down at once. *Waves* sets how many waves come, and the last team standing is announced.
- **Sandbox:** the *Drag* tool in the Units section moves units with the mouse.
- **Oblivion:** tendrils are tied to its spines, it turns slowly on the ground and no longer swells there.

## v18.0 - Things that should not meet

- **Unit Arena:** 1000 x 1000 (600 x 600 on phones), a slider for the distance between the teams, no core, and nobody can target you.
- **Sandbox maps:** the sandbox rules switch on by themselves. Cores and your own unit cannot be targeted.
- **Zoom:** Settings > Synapse > *Zoom out further*, up to 20 times.
- **Genesis:** only the great beam is left. It reaches further and widens at its far end the longer it burns. The dark screen edge stays until the beam ends.
- **Oblivion:** three giant turrets whose rune shells burst like red nukes, the Eye of God, the Hand of God, and an unstable world around it. Its spines fold down so that it can land and crawl, very fast, with far less armor. Missiles and big lasers are gone, the nuclear barrage stays.
- **Oblivions keep away from each other.** Nobody knows why.
- **Occultation:** some of its bullets are magical too.
- **Bodkin** drives like a tank.
- **Multimetal** feeds factories in place of whatever they are short of, like Omnimetal, except Industrial machines and above.
- **Fixed:** a crash when touching a team in the arena panel, shrunken turret sprites on phones.

## v17.8 - Genesis' beam, unleashed

- **Charge:** 12 seconds, with lights, rings, a growing orb and its own slowed-down sound.
- **Beam:** 200 blocks long, ignores armor, and gets wider, brighter, louder and up to four times as strong the longer it burns.
- **Overheat:** after 14 seconds the gun explodes, throws Genesis back and stuns it. Its legs stumble and catch the fall by themselves.
- **Slag:** units that survive the beam keep a glowing line through the hull, which cools and fades.
- **Shields:** big solid shields such as Vulcan's bounce the beam away. The bounced part does half damage to the side that fired it.

## v17.7 - New Crawlers and Monos

- **Theraphos, Nephilos, Arachnarch, Broodmother, Nyxarach** are redrawn with a silhouette each. The last tier is nearly round. New plated legs.
- **Dodeca, Icosa, Myriad, Chiliagon, Apeiron** are redrawn: a kite, an X, a manta, an open jaw and a round citadel.
- Bullets of both lines start at the muzzle. Hit sizes and engines match the new sprites.

## v17.6 - Genesis' great beam, vehicles that run on energy

- **Genesis** fires a gargantuan sustained beam from its spine. It does huge damage at very long range and heals your buildings.
- **Vehicles need energy.** The bigger a wheel, track, rotor or other part is, the more it uses. Put batteries and generators on board.
- **Any block works on a vehicle**, also most blocks of other mods, without a list. Their 3D sides are made from the block's own picture. Practically no size limit.
- **1x1 rotor** with its own blades.
- **Sandbox**: the unit you control can't be hit or targeted. Switch it in the Sandbox panel under Units > You, or World > Rules.
- **Ground, air and naval factory** are 2x2, and tier 1 units fuse into tier 2 like every other tier.

## v17.5 - New Novas and Flares, cores on vehicles

- **Magnetar, Blazar, Singularity, Hypernova, Genesis** are redrawn as broad walking railguns. Hypernova and Genesis stand on long legs.
- **Corona, Syzygy, Totality, Occultation, Oblivion** are redrawn with a shell that turns in 45 degree steps, and have new guns. Oblivion's tentacles grow from its ribs.
- **Cores on vehicles**: a core inside the four Vehicle Markers that touches the vehicle comes along at launch. The new Mobile Core (three sizes) can only be built in
  such a yard. On board it is still your core: units spawn on it, items go to it, enemies go for it, and the game goes on until it is destroyed.
- **Autarch's missile pods** open for a salvo and shut after it. Bullets of the Dagger, Nova and Flare lines start at the muzzle.
- Hit sizes and engines of the redrawn units match the new sprites.

## v17.4 - Arms that are cannons, new deaths for Oblivion and Occultation
- **Dagger line:** the arms of Dominion, Hegemon, Imperator, Autarch and Paramount are the cannons now, and the whole arm kicks back with every shot. Autarch and Paramount got arm cannons they did not have. Large team lights on every hull and arm, about half as many spikes on the weapons, no floating parts, new Paramount warheads.
- **Paramount:** two double-barrelled arm cannons with a near constant rate of fire replace the front gun; their shells burst into electric bullets. The four rotary cannons fire one after another.
- **Imperator:** the mortars fire bursts of three and leave three lingering charges instead of 25; the arc guns fire bolts that burst into sparks.
- **Autarch:** missile pods with sliding doors, 24 homing missiles a salvo, replace the water guns.
- **Oblivion** is 35% larger. When it dies it splits open, a glitch eats it and it vanishes. **Occultation** shivers, cracks open and escapes through a portal.
- Minigun barrels, wheels, arms and other moving parts shrink with a unit that stands in a hole.
- Hit sizes of about 65 units match their sprites now.

## v17.3 - Flash warning, bigger walking factories, new Dagger line art

- A photosensitivity (epilepsy) warning opens every time the game starts. "I acknowledge" closes it after 10 seconds. Switch it off in the warning or in Settings, Synapse.
- Looping sounds (helicopter rotors, the Culmination's rumble, engines, hover fans, beams, legs) repeat in step, without the skip at the end.
- Walking factories are 1.6 times as large, the Crib and the Worldforge 1.35 times.
- Dominion, Hegemon, Imperator, Autarch and Paramount: new hulls, guns, legs and bases. Same weapons, same numbers.

## v17.2 - Fixes, transform tool

- Shots from holes no longer hang in the air while the gun fires. Blown-up units no longer leave a dark hull; craters, plates and wreck pieces are gone after about 10 seconds.
- Status effects: Contagion rot no longer jumps back and forth between two units for ever. Support buffs only go to units near a fight or to hurt ones, and Overclock pulses only while the unit shoots.
- Sandbox panel: "Transform" in the unit section turns you into the picked unit. Unit tools are all there, building tools are in the new Build section.
- Paramount's armor stays shut. The Nyxarach's beast is drawn again when several units are around.

## v17.1 - Clean depth view, limp legs, craters

- The slanted view and smooth ground only shade the floor now. Units, boats and blocks are never cut or bent.
- Shots and muzzle flashes of a unit in a hole start at its guns.
- Terrain Lab: the text of every sign floats above it.
- Big deaths are only for this mod's units; the game's own units die as they always did. Legs give way and stay attached to the wreck. Big walkers and flyers leave a crater.

## v17.0 - Holes and hills, walking between sectors, bigger deaths

- **Height tiles**: Sunken Ground, Deep Sunken Ground, Raised Ground and High Raised Ground go over any floor. Units, blocks and vehicles look smaller the deeper they are. Walkers take a little damage for each extra level they drop; legs, hovering and flying units do not care. Small units can't climb, middling ones climb one level, big ones two, all of them slowly. Gargantuan units crush the edges flat. Carriers can lift units and blocks out or drop them in. Bigger walkers and tanks also climb natural walls.
- **Terrain Lab**: a new sandbox map with every height difference side by side.
- **Settings, Synapse**: slanted view, smooth ground, shockwaves on or off, sandbox mode in the campaign (with warnings), all sectors loaded (off, several warnings).
- **Travel between sectors**: units sent into the dark edge of the map arrive in the sector on that side, on the matching side of its map. Walls close a side to ground units, boats need water. Going to a sector without a base asks first and costs a core.
- **Deaths**: big units take time to die, fall slower, sound deeper, and leave hull plates and a shockwave that bends the screen. New 12 x 12 **Extinction Mine**.
- **Sandbox**: cores can't be hurt or hit, change team, Alt + click teleports you, zoom works with the panel open. Unit Summoners take an amount and an area.
- **Art**: the 15 tier 1 units and all 63 turret heads redrawn. Tier 1 flyers really fly.
- **Order**: every unit list from smallest to biggest, and a One-Offs section in the database. Warp gates build tier 1 units.
- **Vehicles**: one clean shadow, smooth leaning. The Thruster part is now the Rocket Booster.

## v16.1 - Vehicles with real physics, sandbox panel, Exodus pads

- **Vehicles have their own section** in the build menu, with 41 parts in 18 kinds, most of them in several sizes. New: hover pads,
  pontoons, propellers, ballast, gyros, ground pistons, side pistons, outriggers, rams and key controllers.
- **Vehicles are simulated in 3D.** Weight, balance, grip and lift come from the blocks and where they sit. Thin, tall cars tip over in hard
  corners, wide ones turn slowly, tracks are stable and turn on the spot, heavy ones are slow. Wheels work best spread out and near
  the ends. Select the Vehicle Core to see speed, balance and a warning before you launch.
- **Every block works on board:** belts, bridges, item sources, factories, drills, power, containers, menders, turrets. Yards go up to 32 blocks.
- **Recoil:** every bullet gets a weight from its damage, speed and size. Heavy guns, side pistons and hits push a vehicle, or tip it.
- **Pistons:** ground pistons (I) lift or tip it, side pistons (O) punch, outriggers (L) hold it in place. "Set upright" when it has rolled over.
- **Key Controller:** hook it up to a block and pick a key. The key does the block's basic job once: a turret shoots, a door opens, a mine goes off,
  a launch pad launches. It works on the ground as well.
- **Sandbox panel** (button by the minimap, or ;): weather, time of day, live map painting with undo, unit spawning, exact damage, heal, kill,
  delete, copy, change team, effects for any time, explosions, waves, rules and game speed.
- **Exodus Launch Pad and Landing Pad (12x12):** send all kinds of items and liquids together, units and power, to another sector or on one map.
- **Nuclear Shock Mine (3x3):** in the Shock Mine's size picker. Enemies can't see it; the first one to step on it sets off a nuclear blast.
- **Solar panels** turn to face the sun and make a quarter more power.
- **Removed:** Mini RTG Generator and Mini Differential Generator. Saves that have them still load.
- **Fixes:** turrets are full size in the build menu. The list of blocks no longer shows on the screen while you drive. The Eschaton Walker
  matches its turret. **Walled** is on K now, because V is the game's Respawn key.

## v16.0 - Tier 1 units, walled belts, turrets on walls

- **Micro Fabricator (1x1):** makes 15 new tier 1 units, one below each Dagger-sized unit. 12 copper and 8 lead each; support units also
  take 1 or 2 graphite. Each has a small trick of its own: the Stiletto lunges, the Skitter pounces, the Midge drops chaff...
- **Ground, Air and Naval Factories are reconstructors now:** tier 1 goes in, tier 2 (Dagger, Flare, Risso...) comes out, and the
  Additive Reconstructor makes tier 3. AI teams keep their old factories, so enemy bases still work.
- **Walled transport:** every conveyor, conduit, junction, bridge, router and sorter has a wall version with the same speed. Ground units
  can't cross it. Press **Walled** (or V) with a transport block selected; drag over an old line to convert it.
- **Turrets on walls:** build a turret on walls that fill its footprint. It gets the walls' health on top of its own and still takes ammo.
  Without ammo it keeps firing at a quarter of the rate and 35% damage. If it breaks, both are gone.
- **Arm walls:** a new command for support units that carry payloads (Mega and up). They bring turrets from constructors to bare walls.
- **Build your own vehicle:** four **Vehicle Markers** make a yard up to 24 blocks wide. Build walls, turrets and parts round a
  **Vehicle Core**, then press Launch. Wheels are fast but weak, tracks are slow and turn bullets back, engines add speed and explode,
  thrusters boost (Shift), helicopter blades fly (G). Park turns it back into blocks.
- **Walking factories** (Cradle line) no longer lock on. They speed up every building near them and drop free items and ammo into it.
  In return they have 60% less health, 70% less armour and 30% less speed.
- **Fortress units** (Redoubt to Acropolis) are built in the Greater and Apex Warp Gates. Their six own buildings are gone from the menu.
- **Redrawn:** about 60 turrets, all four warp gates, the Titanium Bridge Conveyor and the Quantum Phase Conveyor.
- **Fix:** Precession and other big-headed turrets are centred while you place them.

## v15.10 - OmniMetal, liquid canisters, new walls and factories

- **Quieter turrets:** every Synapse turret was measured against the vanilla ones; about 35 were too loud (the Kindler most) and are now in line.
- **OmniMetal:** all six metals and Multimetal fused in the **Omni Forge** (3x3). Put it in any factory, separator, unit factory
  or reconstructor and it replaces whatever is missing, liquids included. Power is still needed.
- **Multimetal** can stand in for the copper, lead and titanium in every Surge Smelter.
- **Canisters:** the **Canister Filler** puts 20 units of a liquid in a metaglass canister, the **Canister Emptier** pours it out and gives the metaglass back.
  Launch canisters to send liquid to another sector.
- **Drizzle:** a 1x1 water turret for copper and metaglass; the smallest size of the Wave.
- **Eschaton:** 1000 blocks of range and far more damage. The Walker has exactly a quarter of both.
- **Conflux Wall** (sandbox only): links with every Conflux Wall beside it into one wall of any shape.
- **Redrawn:** every Serpulo wall in every size, the vanilla small and large ones too, and nine factory families in all their sizes.
- **Multifactory:** joins conveyors properly, and its menu closes when you pick a recipe.
- **Size picker:** Foreshadow, Longinus, Deicide and Requiem share one slot.

## v15.09 - Multimetal, the Multifactory, working power nodes

- **The Spar are much weaker:** every Spar unit has 65% less health, and the giants lose more (Archon 2.2M to 580k,
  Gargantua 9.4M to 1.5M, Devourer 15M to 2M).
- **Multimetal:** a new alloy made from copper, lead and titanium in the new **Multimetal Smelter** (2x2).
- **Multimetal ammo:** 34 item turrets fire it. Every round splits in midair into a wide cone of five fragments: two
  plain, one homing, one piercing and one flak. Flamethrowers and laser, rail and lightning turrets don't take it.
- **Industrial factories** cost the materials of the best vanilla factory of their kind (Multi-Press, Silicon Crucible,
  Kiln...) plus Multimetal. Synapse's own factories use their normal version's materials plus Multimetal.
- **Multifactory:** one tile that replaces the Mini factories and the Mini Cultivator. Tap it and pick one of 14
  products; its power use follows the product. Mini factories in old saves and schematics turn into Multifactories.
  Mini drills, extractors and generators stay.
- **Build menu:** blocks keep their place when you pick another size. The size you used last is still remembered.
- **Impact Reactor:** the Blastanium Impact Reactor is now in its size picker.
- **Power nodes:** Reinforced (2.4/s) and Heavy (15/s) nodes make a little power. Phase and Quantum nodes have a small
  force field and slowly repair themselves, for 3 and 9 power/s.
- **Longwatch** uses the small laser sound, much quieter.
- **Fix:** boulders no longer stop AI teams from upgrading or placing cores.

## v15.08 - Turret tiers x1.5, core network, AI cores, lighter loading

- **New turret tiers:**
  - Each tier is 1.5x the tier before it in damage, fire rate, range, health, ammo held and power. Turning gets 5%
    slower each tier.
  - Ammo bonuses grow with each tier. A Duo's silicon gives +50% fire rate, a Quartet +100%, a Volley +150%.
- **Launch loadouts:** every core you have unlocked is now a default launch loadout. Cores you haven't unlocked
  stay hidden.
- **Core network:** every core beyond your best one gives your whole team a small bonus. The bonus is bigger for
  higher-tier cores: Shard +2.4%, Nucleus +4%, Apotheosis +7.2%, up to +60% in total. It raises unit and building
  health, unit and turret damage, build speed, unit build speed and mining speed, and runs turrets and production
  faster.
- **AI cores:** AI teams now upgrade their cores one tier at a time (at most every 3 minutes) and build new ones.
  The highest tier they can reach is limited by the wave and, in the campaign, by your research. You can turn this
  off with the setting synapse-aicores.
- **Lighter loading:**
  - The 50 biggest unit sprites (78 M pixels) now load separately, one at a time, after the game starts.
  - The atlas packed at start-up shrinks from 210 to 133 M pixels on desktop and from 50 to 34 M on mobile. The
    start-up peak was what crashed phones.
- **Less script work per frame:** 57 per-frame loops in 32 scripts now share one list of units. The drawing loops
  skip units far off screen. With a big battle off screen, script time per frame dropped by about a third.

## v15.07 - Fortress kits, forge warriors in slag

- **Fortress line:** every tier is twice as big, with its art redrawn at full detail.
  - **Redoubt:** fires one bouncing grenade from the hole in its keep. It bounces twice, then goes off like a nuke.
  - **Ravelin:** throws grenades from its five holes in turn. While it walks it plants **Palisades** along both
    flanks. These duranium stake walls open for its own team and stay shut against everyone else, and rust away after
    45 s. Its shotgun burst is gone.
  - **Barbican:** has a motor on every leg joint. Hits near a joint wear the motor down. Each wrecked motor makes the
    Barbican slower but more heavily armoured, and the motor rebuilds itself after 30 s.
  - **Donjon:** has a constant purple force sphere, and four tesla coils on its gun platforms in place of its guns
    and purple cannons. Their plates swing open, the coils rise and throw lightning, then fold away.
- **Forge warriors (the old Cinder line):** they run faster through slag than on dry ground, never melt, and have new
  names: Squire, Herald, Shieldbearer, Blademaster, Lasher, Forgeguard, Valkyrie, Siegebreaker, Warsmith, Forgeking.
- **Tanks:** the auto-aimed rail shot of tier 5+ tanks is gone.
- **Minimap:** floors and overlays laid by abilities (Spar blood and blight, Culmination flesh) now show up. The Spar
  Blight used to punch black holes into it.
- **Helicopter sound:** the rotor loop is seamless now, instead of cutting out just before it repeats.

## v15.06 - Turret lines, Scrap Crusher

- **Five more tiers for each starting turret.** Each line is in the size picker, and tier 2 is built from copper,
  lead and graphite only. The new turrets fire stronger copies of their ancestor's own ammo.
  - Duo: Quartet, Volley, Fusillade, Spectre, Phantasm. Spectre is the second-to-last tier.
  - Scatter: Spray, Flakburst, Skyscreen, Cumulus, Stratos.
  - Hail: Graupel, Hailstorm, Ripple, Bombard, Meteorfall.
  - Arc: Voltaic, Lancer, Fulgur, Thunderlance, Stormcaller.
  - Scorch: Brazier, Pyre, then the Immolator, Conflagration and Gehenna.
- **Scrap Crusher** (2x2; lead, graphite, silicon): crushes any item into Scrap. Dearer items give more scrap: copper
  0.7, graphite 2, plastanium 3, a Titan Core 29.
- **Wildlife** no longer spawns on captured sectors. The game itself kills AI-only units there, so they used to die
  as soon as they appeared.
- **Kestrel:** its rounds no longer start fires.

## v15.05 - Size memory, faster conveyors, Trickle Unloader, Mini sprites

- **Size picker:**
  - It remembers the size you used last in each family. The build menu reopens on that size, even after a restart.
  - Sizes you haven't unlocked yet no longer appear in it (no spoilers). Keys 1-9 pick from the sizes shown.
- **Faster conveyors:**
  - Conveyor: 12 items/s, about a Bridge Conveyor's 11.
  - Titanium Conveyor: 20 items/s, about a Titanium Bridge Conveyor's 22. Conveyors speed up in steps
    (10, 12, 15, 20, 30 items/s), and 20 is the closest step.
  - Hyper Conveyor: 30 items/s, so it stays faster than titanium.
- **Trickle Unloader:** a new slow unloader (5 items/s) made from copper, lead and graphite. It is researched from
  the Router, so you get one before titanium.
- **Bigger launch loadouts with bigger cores:** a loadout schematic may now be 3 x the core size + 10 tiles wide (up
  to 64). That is 19 for a Shard, 25 for a Nucleus, and more for the big Synapse cores.
- **Minimap fixed:** on a new map or sector it showed only units and buildings until terrain was changed. The extra
  sand laid on new maps cleared it.
- **Mini block sprites:** all 20 Mini blocks have their own 1x1 sprite: a housing with the machine inside. Building
  one no longer shows the full-size vanilla block as its outline.
- **Mobile:** build plans of 373 blocks were drawn at half size, for example the Industrial Silicon Smelter. They are
  the right size now.

## v15.04 - Researched blocks show up in the build menu

- **Fixed:** in the campaign, a researched block could be missing from the build menu. The Mechanical Drill,
  Graphite Press, Pneumatic Drill and Silicon Smelter were all affected.
  - The menu shows one block per size family; the other sizes are in the size picker.
  - It used to show the family's smallest member, which in the campaign was usually a Mini that wasn't researched
    yet. That hid the whole family.
  - Now it shows the smallest member you have researched, and it changes as you research more.
  - Every researched Serpulo block can now be reached from the build menu.

## v15.03 - Research in order, fixed icons

- **Research is organised:**
  - Every size family researches in order, smallest first (walls, tanks, conveyors, routers, factories, cores...).
  - Every unit line researches tier by tier.
  - The Aquifer, Deluge and Ocean tanks and the Sanctum, Haven and Elysium were on the Erekir tree by mistake. They
    are back on Serpulo.
  - Charged Water is on the tree now.
- **Research costs are capped.** Some Synapse nodes cost several million items. The dearest one now costs about
  549k, close to vanilla's dearest (Tetrative Reconstructor, 466k). Dearer content still costs more than cheaper
  content. Research progress you already made is kept.
- **Broken icons fixed:**
  - Mobile build: the Hyper, Arc and Quantum sorters and inverted sorters, the Surge, Plasma, Quantum and
    Singularity conduits, and the Compact / Heavy payload loaders, unloaders and block constructors had a small icon
    stuck in one corner. So did the Payload Ballista, Payload Catapult and Silo Unloader. They are drawn whole now.
  - Six status effects had the error sprite and now have icons: Focused, Contagion, Entrenched, Fan Boost,
    Colossus and Transforming.

## v15.02 - The Eschaton, Fortress abilities, more walls

- **The Eschaton**, the last turret (8x8). It is built from every expensive material: thorium, plastanium, phase
  fabric, surge alloy, blastanium, neutronium, singularium, identitum, magmatite, hemocrystal, warscrap, Titan Cores,
  duranium and quadanium.
  - **Arsenal:** it fires a crimson lance, missile salvos, gatling slugs, pulse lasers and fire grenades.
  - **Rise:** a button in its menu makes it stand up on six legs as the **Eschaton Walker**. The walker goes wherever
    it is sent, fires the same arsenal and needs no power.
  - **Root:** the Root command (or the Root button while you control the walker) settles it back into the turret
    where it stands. Its health carries over both ways.
- **Every Fortress tier now has its own two abilities**, one offensive and one defensive:
  - Redoubt: Breach Shot and Brace.
  - Ravelin: Wedge Barrage and Prow Deflector.
  - Barbican: Fracture Lance and Mending Lattice.
  - Donjon: Lattice Pylons and Last Keep.
  - Stronghold: Monolith and Counter-battery.
  - Casemate: Casemate Batteries and Bombproof.
  - Hornwork: Horn Charge and Lattice Aegis.
  - Crownwork: Fission Launcher and Crown of Thorns.
  - Citadel: Bombardment and Garrison.
  - Acropolis: Lattice Prison and Sanctuary.
  - All of them still can't be shoved, dig in when still, and link with the lattice.
- **Walls:**
  - Duranium and Quadanium walls now come in all nine sizes (1 to 12) and appear in the size picker.
  - Duranium walls are far tougher: 40,000 health per tile and armour 90 or more (Warden blocks: 15,000 and 55).
    They let lasers through.
- **Other changes:**
  - The Turbo Steam Generator and the Steam Megaturbine are redrawn as proper turbine houses.
  - The Fission Core is in the size picker as the Thorium Reactor's upgrade.

## v15.01 - The Fortress line reaches tier 10

- **Reconstructor fix:** a unit upgraded in a reconstructor now leaves it straight away. Before, a reconstructor with
  two steps of one line (for example Redoubt -> Ravelin -> Barbican) held the new unit for the next step: it
  couldn't leave, and was upgraded again as soon as the materials arrived. This applies to every reconstructor.
- **Five new Fortress tiers**, made in three new reconstructors. Every tier keeps everything the earlier tiers can do.
  - **Lattice Reconstructor (13x13):** Stronghold -> Casemate, Casemate -> Hornwork.
  - **Crown Reconstructor (15x15):** Hornwork -> Crownwork, Crownwork -> Citadel.
  - **Pinnacle Reconstructor (16x16, the largest block size the game allows):** Citadel -> Acropolis.
  - The second step in each reconstructor takes two full sets of materials; the Acropolis takes three.
  - **Casemate (T6):** a tower on every bastion. While dug in, hidden batteries round its walls fire duranium slugs
    at everything nearby.
  - **Hornwork (T7):** a two-horned outwork on its prow. While dug in, it raises the **Lattice Aegis**, a hard-light
    dome that stops every shot coming at it while its lattice holds.
  - **Crownwork (T8):** a three-pronged crown and a **Fission Launcher**. One quadanium bomb bursts into 4, then 16,
    then 64 blasts spread across the area.
  - **Citadel (T9):** a second rampart ring with towers. Its **Garrison** builds Redoubts inside its walls and sends
    them out, up to two at a time.
  - **Acropolis (T10):** a stepped temple on its keep. Its **Lattice Prison** drops four Monoliths round the
    thickest enemy force and a fifth in the middle. The lattice cage that forms keeps every ground enemy inside from
    walking out, and slowly crushes them.
- Quadanium mortar and fission shards now burst where they land instead of all going off on the first target, so
  they spread out properly.

## v15.00 - Duranium, Quadanium and the Fortress line

- **Duranium and Quadanium**, two new items made only by the Genesis Centrifuge.
  - **Walls:** Duranium walls (1x1 to 4x4) are the toughest walls in the game. Quadanium walls absorb lasers, turn
    40% of bullets back, and slowly regrow when nothing has hit them for 5 seconds.
  - **Ammo:** Duranium slugs for the Spectre (they pierce 5 targets and buildings), long Duranium shrapnel for the
    Fuse, and a Duranium rail for the Foreshadow (3,400 damage, kept in full through everything it pierces).
    Quadanium shells for the Ripple split into 4 shards, and each shard into 4 more; Quadanium flak for the Cyclone
    splits into 4.
- **The Fortress line** (Redoubt, Ravelin, Barbican, Donjon, Stronghold): walking star forts that start out bigger than
  most tier 5 units. The Fortress Forge builds them, and the Duranium and Quadanium Reconstructors upgrade them.
  - **Common to all five:** they cannot be shoved. They dig in when standing still (35% less damage taken, 35%
    faster reloads). They link to nearby Fortresses with a **Quadanium lattice**: a hard-light wall that stops
    enemy shots and lasers crossing it.
  - **Weapons:** duranium mass drivers, plus fractal quadanium mortars from the Ravelin up. From the Barbican up, the
    **Fracture Lance** strikes one enemy and splits to four more, and from each of those to two more.
  - **Donjon and up:** **Lattice Pylons**, which join the lattice and shoot.
  - **Stronghold:** a crown of four heavy guns and the **Monolith**, an obelisk dropped from orbit onto the thickest
    enemy formation. It then stands there as a giant pylon until it crumbles.
- **Isotope centrifuges** (all four) no longer pick results at random. They go through them in a fixed order, from
  the most valuable down, and repeat. Each item still comes out as often as before.
- **Factories:**
  - Industrial factories cost more than any vanilla factory and now look like upgraded vanilla machines in a
    reinforced housing.
  - The Industrial Silicon Smelter also burns 4 pyratite and makes 8 silicon per cycle.
  - The Titanic Silicon Smelter also eats blastanium and makes 120 silicon per cycle, with 16 metaglass and 4 surge
    alloy as byproducts.
  - Mini factories make their product from nothing, slower and at a higher power draw.
  - The Mini Mechanical Drill needs no lead.
- **Power and shields:** longer power node reach: Reinforced 12, Phase 22, Heavy 36, Quantum 52, Pylon 80. Silicon
  (not phase fabric) boosts the Force Node and the Compact Force Projector.
- **Fixes:**
  - The "New friendly units" setting no longer overrides a factory or reconstructor that has its own command set.
  - The Longwatch no longer flashes a green ring at its barrel tip, and its head no longer swings around off-centre.
  - Status effects (for example from Spar attacks) no longer keep spawning smoke while the game is paused.
  - 37 Spar organisms had far more health than their size; it is now trimmed to match.
  - One Spar sound no longer uses the vanilla wind loop.

## v14.99 - Warriors with arms, physics swords and a walking colossus

- **Mechanical arms.** Every cinder-line warrior now holds its shields and weapons in two jointed mechanical arms -
  nothing floats any more. Weapons and shields are much bigger, and every move (raising a shield, a swing, a throw)
  eases on springs instead of snapping.
- **Swords swing on physics.** Clinker's twin swords and the Vulcan's sword wind up, strike and recover; a hit does
  more damage the faster the blade is moving (up to x2.2, as little as x0.3 for a slow blade).
- **Cinder** throws little daggers instead of carrying a sword. **Ember**'s scepter is seen from above: it grows and
  casts a shadow as it rises, then slams down.
- **Caldera**'s hammer smashes the ground: three shockwaves roll out and throw enemies back, and rocks fall from the
  sky to crush them.
- **Crucible** has two extra shields held up by thrusters that always turn to face the nearest enemy.
- **One solid shell.** Furnace, Crucible, Foundry, Caldera and Vulcan wear a single armoured shell shaped to their
  body (no more tank-style plates), more menacing at each tier. It absorbs damage first, cracks and glows as it wears
  out, breaks, and grows back.
- **Bigger at every tier.** Furnace to Vulcan grow x1.15, x1.35, x1.6, x2 and x2.6. The Vulcan is a walking colossus
  whose floating shield is wide enough to cover a small base; its great sword now looks primordial - ancient chipped
  stone with glowing runes.
- **Guards keep formation.** Warriors made by Furnace, Crucible, Caldera and the Vulcan (and the Foundry's workers)
  no longer collide with each other, so they slide into their ring instead of shoving.
- **Turning fixed.** Warriors no longer spin instantly to face a target when they attack; they turn at their own
  speed and strike once they face it.
- **Tools:** a first sprite generator for tier-6 Erekir units (preview only - nothing is added to the game yet).

## v14.98 - The cinder line fights hand to hand, the cradle line overclocks buildings

- **Cinder line = melee warriors** (no more flamethrowers). Every shield turns enemy bullets aside - back the other
  way, onto your team - and stops lasers, for the bearer and every ally behind it (even a Cinder's). Shields wear down,
  break and grow back. **Shift** raises the shield (a **Block** button on mobile); the AI raises it when shots come.
  They cannot heal.
  - **Cinder**: a small shield on its right, a little sword on its left. Almost as tough as a tier-1 tank.
  - **Ember**: a bigger shield and a scepter it slams into the ground, throwing enemies back.
  - **Scoria**: a riot shield and a shield bash; no weapons, but very tough.
  - **Clinker**: two swords swung from both sides, a heavy shield across its back (Shift swings it round to the
    front). Very slow.
  - **Smelter**: a long whip (its end bites hardest) that also lashes shooting allies into firing faster, an aura
    that cooks enemies, and two small side shields.
  - **Furnace**: ornate armour over its whole body (Shift braces it: everything glances off for 3 s), a spear it
    thrusts, swings wide or throws, and a steady stream of guards - mostly Cinders, some Embers and Scorias - that
    stand round it in a shield wall.
  - **Crucible**: armour, volleys of thrown spears, guards from Cinder to Clinker and its own **Hearthguards** (a
    huge shield, and a field that gives allies shields).
  - **Foundry**: a knight's breakable armour, a huge two-part shield it must open - leaving itself exposed - to fire
    the charged flame cannon in its chest (what it hits is roasted and left blackened), and **Forgehands**: little
    workers that follow hurt allies and hold their shields between them and the enemy.
  - **Caldera**: armour, a tower shield, a ground-shaking war hammer, guards from Cinder to Smelter.
  - **Vulcan**: the heaviest armour, a giant sword whose blow sinks into the ground and turns it to magma, and a
    gargantuan shield flying in front of it on thrusters, three Vulcans wide. It locks itself down to forge a warrior
    of every lower tier - fire pouring out of it - and opens its chest to let them out.
- **Cradle line**: every weapon removed. It climbs onto a building and locks itself on (**Shift** next to one when you
  drive it; AI walkers pick factories, crafters and turrets near them): the building runs x1.25 (Cradle) to x3.05
  (Demiurge) faster, and a crafter gets 14-50 % of each craft's input back. It keeps building units while locked on.
- Hover line: the homing pistols are much quieter; the Hurricane's storm now sounds like rain, and its tornado
  grenades no longer use the vanilla wind sound.

## v14.97 - The hover line rebuilt, the Culmination vs the Puppeteer, mote drones wither

- **The hover line (Skiff..Hurricane) is rebuilt.** Every old weapon is gone; all ten hover on the ground again (Scourge
  to Hurricane no longer fly) and every modded hover unit is faster (the line, Wisp, Haze and Proteus' hover skirt).
  - **Dash**: drive Cutter, Corsair, Reaver, the Scourge Striker or Ravager and press **Shift** (the **Dash** button
    on mobile) to dash the way you are moving; the AI uses it too. Devastator **teleports** instead, through walls
    thinner than 3 blocks.
  - **Skiff**: one homing pistol; ramming enemies at speed hurts them.
  - **Cutter**: three small homing pistols and a quick dash.
  - **Corsair**: no guns - a bow blade that slides out when enemies are near, and a dash that cuts for heavy damage.
  - **Marauder**: little blades grow back along its sides; it launches them and they stick through their targets
    (hilt on one side, point out the other), slowing them. Two fast-turning Lustre-style lasers and point defence.
  - **Reaver**: three fast lasers that fire one after another, two mortars, blade launchers and a cutting dash.
  - **Scourge**: comes as a pair - the Scourge (point defence, blade launchers) and its **Striker** (very fast, three
    homing pistols, a sniper and a devastating dash) that stays beside it.
  - **Ravager**: a crown of horns and a long-distance charge, six lasers firing in a ripple, and two grenade launchers:
    grenades arc, bounce far, can be shot down, and burst into **tornadoes** that pull units in.
  - **Devastator**: its two side pieces are giant blades - it launches them through every unit in their path (even
    the biggest) and they grow back.
  - **Annihilator**: a giant blade in its centre charges for 12 s, then flies 1000 units through everything - only
    Warden walls stop it. Clusters of grenades burst into **stasis fields** that freeze lower-tier, non-boss enemies.
  - **Hurricane**: carries a storm - its tornado catches enemy shots and throws them back at half damage. Huge bursts
    of homing grenades from its flanks bounce with a shockwave each time and shut down enemy repair buildings within
    12 blocks. Now and then two side panels open and tesla coils throw giant arcs of lightning.
- **The Culmination and the Puppeteer**: when a Culmination comes near an enemy Nyxarach, it looks up at the
  gargantuan beast that hangs over it, roars, charges and burns it with a 3-second laser. The wrecked beast can no
  longer help: its arms retract and it lowers no more webs.
- **The Puppeteer** has a new, mechanical, detailed body and limbs.
- **Mote-line drones** (sporelings, leechlings, blowflies and the rest) wither 6-14 s after the unit that made them dies.

## v14.96 - New Proteus weapons, knockback resistance, a bigger Evolution, flamer cinder line, mote line art

- **New Proteus weapons** (for evolution and in Evolution mode):
  - **Missile pods**: launch homing missile units (2-6 per salvo by size) that seek the nearest enemy and burst on
    contact; they carry Proteus' damage bonus.
  - **Railgun**: a sniper - 520-840 range, huge piercing hits, but it turns slowly and fires rarely. It picks its own
    targets.
  - **Nuke pod**: one shot every 9-12 seconds, but an enormous blast (70-160 radius). From level 15.
- **Knockback / pull resistance**: spider legs grip (70%), treads are very hard to push (80%), mech legs are steady
  (40%); a new trait, **anchor claws**, adds 35% per stack (up to 3). Hover skirts and wings still slide.
- **Evolution mode**:
  - the map is **4x larger** (600 x 600): three lakes, two rivers with fords, two spore fields, far more outcrops;
  - enemies spawn **farther away as the run goes on** (540 at the start, up to ~1500 by minute 30);
  - enemies **grow stronger over time, with a ceiling**: health +5% and damage +3% a minute, never above x2.5 / x1.8;
  - **boss encounters**: one of the Synapse bosses every 6-9 minutes (first at 5-7), toned down to your run; beating
    one gives a reroll and a big chunk of experience.
- **The cinder line (Cinder..Vulcan) now only uses close-range, high-damage flamethrowers**: every gun, mortar, lance
  and smite replaced by flamers (1.4x the old damage, short reach that grows with the tier); new nozzle art.
- **The rest of the mote line resprited** in the vanilla style: Miasma, Pall and Pandemic (brood-ship family with
  animated eyes), organic legs for Mote, Sporeling and Leechling, new mote / wisp guns; old unused art removed.

## v14.95 - Evolution: gentler waves, weapon modifiers, no more audio crack

- **Much slower enemy scaling** in Evolution mode. Waves now climb one tier every 3 minutes (tier 10 at minute 27,
  instead of about minute 9) and no longer speed up as you level. Groups are smaller, they come less often, there
  are fewer at once, and nothing comes for the first 10 seconds. Elites every 4 minutes (from minute 4), Spar swarms
  every 2.5 minutes (from minute 3), bosses every 10 minutes from minute 30.
- **No more loud crack at the upgrade screen**: the game used to pause every sound instantly mid-wave and restart them
  all at full volume. Sound now fades out just before the pause and fades back in after it (measured: hard cuts 8 -> 0,
  restart peaks 0.4-0.7 -> 0.06-0.14).
- **Weapon modifiers**: every 10th level, after your evolution, choose 1 of 3 modifiers for all your guns (and every
  gun you grow later): piercing, explosive, incendiary, cryo, shock, seeker, twin barrels, rapid fire, heavy caliber,
  long barrels, fragmentation, leeching. AI Proteus get a random one every 10 levels too.
- Fixed: choosing to become the Culmination at level 80 left the game running under the victory screen.

## v14.94 - Evolution mode, calmer spectator, growing flamers

- **New game mode and map: Proteus: Evolution** (custom games). A roguelite where you ARE Proteus:
  - pick a starting body (spider legs, mech, treads, hover skirt or wings), then survive endless waves;
  - your guns aim and fire on their own - you steer;
  - every level up the game pauses and offers **three evolutions** to choose from (traits, guns, bigger guns, segments,
    new bodies, point defence, segment bodies...), with a few rerolls (3, plus one every 10 levels);
  - waves climb from tier 1 to tier 10 (vanilla and Synapse lines), with elites every 2 minutes, Spar swarms to grow
    Spar inside you, mote-line organics for your tendrils, and bosses from minute 12;
  - reach level 80 with 12 segments, Spar inside and neural tendrils and you can **become the Culmination**;
  - a HUD shows level, experience, time, kills, threat tier and rerolls; death shows a summary and your best run;
  - single player; a saved game resumes the run.
- **Spectator camera**: it no longer jumps between units every few moments. It now holds each shot for the full
  cooldown (only leaving early if its fight goes quiet for 4 s or a much bigger boss fight starts), keeps the same
  unit in focus, glides with a dead zone instead of chasing every move, and zooms smoothly. It now only cares about
  **activity** (firing, taking damage, deaths), so a big group standing around does not attract it.
- **Proteus flamers grow with its level**: longer reach, bigger and faster flames (about 3.5x the reach at level 60).
- A Proteus that has not moved yet now grows its segments behind it, not in front.

## v14.93 - Proteus grows a body; the sound no longer dies

- **Sound fix**: the whole game's audio could break up and then go silent until a restart - most often right when the
  Culmination roared or the Apache's chaingun spun up. 71 of the mod's sound files said they were a few milliseconds
  longer than they are, and the game played whatever happened to be in memory after them; garbage there jammed the
  sound mixer. Every mod sound is now re-encoded so that can't happen (checked by recording the game's audio output
  through a full Culmination fight and every mod sound played at once).
- **Proteus grows segments** (from level 8): a body that trails behind its head. Each segment is a real part with its
  own guns and its own body class (it can grow wings, treads, legs or a hover skirt on its own), so the guns spread
  along the body instead of bunching on the head. A segment that is destroyed is lost and can grow back; when the head
  dies, the body dies with it.
- **Spar inside**: when Proteus touches the Spar (organisms or tissue), Spar take root in it - flesh grows through its
  plates, pulsing in its team's colour, and it breeds Spar organisms that fight for its team (more and bigger the more
  Spar it carries and the higher its level).
- **It can become the Culmination**: at level 80, with 12 segments, Spar inside and neural tendrils, Proteus turns into
  the Culmination itself, on its own team.
- **Every gun fires**: the left gun of every pair never fired (a game rule about alternating guns), rear guns could
  be out of reach, and each level-up reset every turret's aim. All fixed; ranges now stretch so rear guns reach what
  the head is fighting.
- **Neural commands**: Proteus can now take the neural commands (and the "New friendly units" setting) and enemy
  Proteus are run by the neural brain.
- **One Proteus in the database**: its other bodies are hidden there.
- Hull and hover bodies make far fewer ripples; Proteus bodies don't drown or count towards the unit cap.
- Damage dealt gives at most 1 experience a second, so an unkillable target can't be farmed for levels.

## v14.92 - Proteus evolves without end

- **Proteus** no longer has a fixed set of seven parts. It levels up from surviving, dealing damage and kills, and
  every level it **evolves**: it looks at its situation and grows whatever would help most -
  - traits, each with a drawback: plating, engines, regenerators, shields, sensor eyes, spikes, reactors, biomass
    (level 20+) and neural tendrils (level 35+);
  - pairs of weapons: guns, cannons, missiles, lasers, flamers, artillery, flak and sappers, in four sizes that
    unlock as it levels; point defence; bigger guns or swapping a weak weapon type for a better one;
  - **a new body**: spider legs (when walls hold it back), mech legs, tank treads (when it is taking a beating),
    a hover skirt (water around it), wings (stuck, or enemy air), or a hull (out on open water). It keeps everything
    it grew when it changes body. A hull that ends up on land turns into a hover skirt.
  - Air enemies make it favour flak and missiles, swarms favour guns, flamers and spikes, big targets cannons and
    lasers, enemy buildings artillery and point defence, heavy damage plating, regen and shields.
- It is **endless**: each level gives health x1.15, damage x1.11 and armour +0.8, so it is about as strong as a
  tier-10 unit near level 50 and keeps going. It gets **bigger** every level (up to Culmination size) and grows
  more legs, plates, eyes and organic growths as it does. Each level costs a little more experience.
- Its body is drawn live from what it has evolved (vanilla colours), so every Proteus looks different.
- **Neural tendrils** take control of nearby Spar and mote-line organics, which then fight for it.
- **Lore**: the Codex (World tab, and the Culmination's boss page) now tells where the Culmination came from:
  a Proteus that never stopped evolving and took the organics as its hands.

## v14.91 - Arena, evolving Proteus, calmer spectator

- **Spectator camera**:
  - a cooldown between target changes (setting "Spectator: time between target changes", default 10 s); within it,
    only something far bigger elsewhere pulls the camera away, and going back to a spot it just left takes even more -
    no more ping-pong between two fights. It also sticks with the unit it is following.
  - **Spectate an area**: with the camera on, the map button next to the eye lets you tap a spot on the map; the camera
    then follows whatever happens inside that highlighted circle. + / - change its size, X goes back to the whole map.
- **Unit Arena** (new map, best in Sandbox): a round arena with six team pads and cover in the middle. The **Arena**
  button opens a panel: how many teams (2-6), which unit each team sends (any unit, or Random), how many per wave and
  how many seconds between waves; Start / Pause, Clear units, and a Spectate shortcut. A scoreboard shows each team's
  living units.
- **Proteus** (new, ground factory): a unit that evolves. It earns points by surviving and killing and grows up to
  seven parts, each with an upside and a drawback, and you can see every part on it:
  - Engine: +40% speed, -15% max health
  - Armour: +40% max health and +6 armour, -20% speed
  - Cannon: a turret cannon, -10% speed
  - Spikes: hurts everything that touches it, -3 armour
  - Regenerator: heals 0.6% of max health a second, -15% damage
  - Sensor eye: +30% damage, -10% max health
  - Shield: a regenerating shield (35% of max health), -12% speed

## v14.90 - Every team merges

- **Fusion for every team**: crowded units only merged on the red (wave) team. Fusion looked only at teams with a core
  and asked the game whether each team was "AI" - which is false for every team except red when waves are off. Now
  every team without human players merges: summoned armies, coreless teams, every colour. Your own team never does.
  (The "Only fuse while the enemy has more than ..." setting still applies per team - below that count only tier-10
  units fuse; set it lower for small battles.)

## v14.89 - Mobile build and a lighter mod

- **Why it crashed on mobile**: Mindustry loads every sprite of a mod into memory at the same time while it builds its
  texture atlas. Synapse had 341 million pixels of sprites (about 1.4 GB decoded) - far more than a phone can hold.
- **synapse-mobile.zip** (new, for phones): the same mod with every sprite at half resolution and drawn at full size
  (45 million pixels, about a quarter of the memory of the desktop build, 8 texture pages instead of 19). Units,
  armour and buildings are the same size on screen; art is slightly softer. It has the same mod name, so saves and the
  learned brain work with either - install one or the other, not both.
- **Both builds are lighter**:
  - The retired Ascendant tiers (T11-T20, hidden since v14.62 and never spawned) are removed from the mod - 150 units
    and 135 million pixels of art (kept in an archive, not lost), plus the hidden Ascendant / Zenith Gates.
  - Armour overlays are cropped to the armour itself (they were mostly empty full-size images): 33 million pixels saved.
  - The desktop zip is 17 MB instead of 26 MB, and its atlas half the size it was.

## v14.88 - Spectator camera

- **Spectator camera**: turn it on with the new eye button (bottom left of the screen) or in the Synapse settings, and
  the camera follows the most interesting thing on the map - bosses, the biggest fights, big units firing, explosions
  and destroyed units, falling cores. It pans smoothly, follows the unit leading the action, zooms out to fit a
  large battle and in on a single fight, and stays on a scene for a few seconds unless something much bigger happens
  elsewhere. A caption under the screen says what it is watching. It steps aside during boss cinematics. Switch it off
  to take back the camera. Made for watching battle simulations (Unit Summoners, Proving Grounds).

## v14.87 - Murrain fix, rebalanced learning, settings check

- **Murrain**: its eyes sat in front of its head because the name "murrain" already belonged to a retired Ascendant
  unit, and the game drew the new Murrain with the old unit's scale and offset (and hid it from the database). The
  new one now has its own internal name (display name still Murrain); the retired Ascendant is back untouched. It also
  has four glowing hover thrusters that flare while it moves and ripple the water under it.
- **Neural AI rewards rebalanced**: the small "move toward the core" and "don't idle" nudges were as large as a whole
  step of fighting, so big units learned mostly to walk at the core, and the air and ground brains had collapsed onto
  two tactics (Engage / Siege, ~90%). Damage dealt now counts twice as much as damage taken, a pointless death costs
  more (an even trade still pays), the nudges are a few percent of a fight, and exploration is a little higher.
  The Neural Vanguard's "ground gained" bonus was 0.3 a step (it out-paid fighting) and is now 0.06. Existing brains
  keep their training and adjust.
- **Settings checked**: every Synapse setting was switched in a test game. One fix: turning "Synapse units in every
  wave" off and on again did not bring the groups back on maps that also have their own Synapse waves - it does now.

## v14.86 - The plague tier

- **Plague** redrawn with a maw and two huge mandibles that chew (and snap fast in a fight). Its guns are replaced by
  tick fabricators that fling ticks at enemies, and silos that fire brood missiles; each missile bursts into five
  blowflies.
- **Blowfly** (new): a fat green fly made in huge swarms - fragile, fast, with a leeching bite that saps and corrodes.
- **Contagion** walks now, on six huge organic legs that crush what they land on. It spreads **Contagion** (slow,
  weaker, rotting) on contact, and the rot jumps between touching enemies. It breeds ticks, blowflies, leechlings and
  the new **Murrain** - a slow armoured brood-grub with a continuous green laser and swarms of sticky orbs.
- **Pandemic**: four sapper lasers, a huge tentacle it rears up and slams into enemies, and it breeds everything -
  including **Pox** (hatches flies and ticks) and **Hirudo** (hatches leechlings), two legged hives with point defence
  and organic fangs that bite.

## v14.85 - Vanilla-style mote line, Pestis, anchored broods

- **New sprite painter**: I studied the game's own unit art again and rebuilt the generator around it - flat grey
  tones, a darker thickness band under each raised piece, 45-degree facets, bigger vanilla-sized canvases, and no
  baked outline (the game draws one itself; the old sprites had two, which made them look thick and low-res). The
  Mote, Wisp, Haze, Blight, Pestis, sporeling and leechling are redrawn with it.
- **Eyes show the team**: the mote line has no team-colour paint; its small eyes are drawn live in the team colour,
  look where the unit aims, dart about and blink. The Blight's mechanical eyes have team-colour irises and now sit
  exactly in their sockets (they were drawn off-centre).
- **Haze**: a corroding aura (sapped, corroded, spore-slowed) around it, and its climbing legs can no longer stretch
  far away from the body.
- **Blight anchored**: hatches 2.5x faster and keeps 1.5x as many broods, and a panel slides open on its back that
  fires a green leeching laser (like the Arkyid's).
- **Pestis** is now a bigger Blight: the same eyes and anchoring, hatches 6 sporelings and 3 leechlings at a time,
  six leeching defence lasers, four sticky orb guns, and the leech panel.
- Sporelings and leechlings no longer push the unit that made them around; sporelings have no outline.

## v14.84 - Mote line art, Kraken armour

- **Mote line art**: the Mote, Wisp, Haze, Blight, sporeling and leechling have real sprites now - round, faceted
  vanilla-style shells with spore-green markings. The hovercraft ride on a dark skirt with twin lift fans; the Haze has
  tentacle sockets; the Blight's mechanical eyes sit in a brow band on its bow.
- **Mote** moves like the ground unit it is (no more flying-style drift and easing), and its spit gland turns to aim, so
  it can hit things beside and behind it.
- **Sounds**: the Mote spits (acid), the Wisp's sapper saps, the Pall's orbs pop and squelch when they stick, leechlings
  squelch when they latch, broods make a sound when they hatch, the Blight thuds when it locks down, and the Haze's
  tentacles crack when they swing. (The old sound names were silent in build 160; Titanus's flamer was silent too and
  is fixed.)
- **Haze**: its tentacles undulate and whip - a ripple runs down each arm, and the tip lags behind the swing. Its
  climbing legs are spread evenly on both sides (they were bunched up on one side).
- **Kraken**: Bowhead-style armour belts on both flanks, three layers stacked on top of each other (each layer breaks
  on its own and regrows; they block lasers like the tank armour).
- Old tools from early development removed from the tools pack.

## v14.83 - The mote line, rolling wheels

- **Mote line** (all of it now costs blood in the warp gates; every old weapon replaced):
  - Mote: a small round tick-spider that walks and spits a glob of slag (brief melting).
  - Wisp: a hovercraft that grows green legs to climb over walls and buildings; a sapper gun and a tiny point defence.
  - Haze: a hovercraft with two green tentacles that slap anything in reach; it grows legs to walk over walls.
  - Miasma: releases 4 sporelings - tiny, very fast crawlers that burst on enemies (choking, infection, spores) and
    leave a cloud of green gas.
  - Pall: flies, releases 2 sporelings and fires homing orbs that stick to enemies, draining them to heal the Pall.
  - Blight: bigger and round, with animated mechanical eyes that track enemies and blink. Releases 12 sporelings and 2
    leechlings (they latch on, drain straight through armour and keep what they drain). It lands and locks down as a
    base (Entrenched: can't move, takes far less damage) - press boost while piloting; the AI does it near enemies.
- **Wheels** on the Pike, Halberd, Ironclad and Juggernaut are drawn live: the treads roll with the distance driven
  (still when parked) and the front wheels steer. The Ironclad and Juggernaut have a wider stance so the tyres show.
- Pike's shadow fits its narrow frame. Goliath's charge sound now lasts the whole 5-second charge (and stops if it fires
  early).

## v14.82 - Wrapped armour, wheels, fewer lines

- **Armour wraps round the hull:** belts that follow the unit's outline with joined corners, bolted on with struts, layers
  stacked on each other (made by a new tool, autoarmor, straight from each unit's sprite). Halberd now has armour too;
  Warden's armour is flat on its front and back; Bowhead's plates hug its sides.
- **Wheels:** Pike is a motorcycle, Halberd an armoured go-kart, Ironclad an armoured car and Juggernaut an 8x8 military
  armoured car - the wheels roll as they drive.
- **Removed:** the sniper tank line and the orbital line (all twenty tiers of each), every orbital attack (sky strikes,
  orbital beams, the Genesis's heavens beam, the Blazar uplink) and the helicopters' airstrikes and carpet bombing.
- Colossus: main cannon fires every 2 seconds (stronger shots); its minigun is much quieter.
- Helicopter rotor sound 27% quieter.
- Broodmother leans forward: its rear rises toward you, shaded from a darker front to a lighter back.

## v14.81 - Helicopters, armour and walls

- **Tank armour** now looks like the Bowhead's plates and is bolted straight onto the hull (front, back and sides),
  overlapping the edge so nothing floats.
- **Armageddon's nukes** burst into fragments that skip twice along the ground, exploding each time, then shatter into
  smaller shards.
- **Walls** bigger than 2x2 are one giant wall block each, not a mosaic of small walls.
- **Helicopters:**
  - Every helicopter machine gun fires 3x slower with 3x stronger rounds (less lag).
  - Kestrel: machine gun only. Merlin: shotgun removed.
  - Goshawk: the lingering bomblets are gone; a steady stream of rockets instead of bursts; tops up allies' shields.
  - Peregrine and Condor: a loose cargo hook. The AI ferries idle allies and drops them when enemies are near; piloted,
    the pick-up / drop cargo keys work it. Hooked units can still be shot.
  - Gyrfalcon: saw-bladed rotors with five times the blade damage, and two small harpoons that reel enemies in.
  - Condor: two ducted side fans in place of the rotor; after moving for a moment they tilt into the direction of
    travel for a big speed boost. Shotgun removed.
  - Lammergeier: only two flank launchers (missiles bursting into 12 fast, sharp-turning homing missiles) and two burst
    laser cannons that cut through walls.
  - Roc: laser guns instead of machine guns, hyper-fast rocket volleys, a very fast nuke from its spine, builds Kestrels,
    no shield, a huge cargo bay.
  - Simurgh: a laser chaingun and three fast striker nukes; builds a Peregrine every so often.

## v14.80 - Top tanks

- **Goliath:** one great cannon that charges for up to 5 seconds (a meter round the gun shows it); let go early and it
  fires at the charge reached, with less damage and range. Eight heavy point-defence guns, two missile launchers loosing a
  24-missile swarm every 12 seconds (they replace the lightning guns), and bigger mortars that land like small nukes.
- **Titanus:** one huge short-range flamethrower that fires faster the longer it burns (up to x3.5) and wrecks buildings;
  two point-defence guns; its batteries' 3-shell volleys skip twice along the ground, exploding each time; three layers of
  armour on every side; builds Pikes, Halberds, Ironclads and a Juggernaut. No orbital strike.
- **Armageddon:** four silos launch large nukes; the main silo launches a gigantic nuclear missile with its own point
  defence and six fast little guns. Builds Kestrels and Harriers and gives nearby allies temporary shields. Two layers of
  armour on every side.
- Tank armour now sits flush on the front, back and sides (no more floating rings), and it also blocks lasers and rails.
- Tank guns have a proper dark outline (no grey rim). The Tyrant's arms move smoothly, and its shield hangs on a bracket
  with struts.
- The overheat mechanic is gone.

## v14.79 - Tanks, power and walls

- **Tank line reworked:** smaller guns that fit the hulls, and new kits.
  - Pike: one cannon and a point-defence gun. Halberd: one launcher firing tiny tracking missiles.
  - Ironclad: a main cannon and four small corner guns with very fast rounds.
  - Juggernaut: four breakable armour plates; a railgun whose shot ends in a large explosion.
  - Colossus: two layers of breakable plates; a nose minigun and a big cannon whose shell bursts into homing fragments.
  - Warden: a huge breakable shield mounted in front; one large chaingun firing railgun shots.
  - Tyrant: a mechanical arm swings a great shield toward the nearest enemy and bashes anything close; three arms with
    fast-turning chainguns; a main gun that fires a tiny nuke.
  - Goliath, Titanus and Armageddon keep their kits with their oversized guns redrawn smaller.
  - Broken plates and shields grow back after about a minute.
- **Power nodes:** Reinforced and Phase Power Nodes (1x1), Heavy and Quantum Power Nodes (2x2) and the Power Pylon (3x3),
  each with more reach and links. They are in the size picker, and "Upgrade all" upgrades nodes (keeping their links).
- **Upgrade all** also works on drills: same-size drills are swapped for the better one you pick.
- **Overclock Array:** cheaper; +25% turret speed as soon as an enemy is in range, +5% per extra enemy, up to x4. New
  late-game **Overclock Nexus** (5x5): +50%, +8% per extra enemy, up to x8, 40-block reach.
- Hyper / Arc / Quantum conveyors and the rest of that logistics family: health 120 / 200 / 320 per tile instead of
  millions. Force Node needs no power. Compact Force Projector costs graphite instead of titanium. Crate costs lead and
  silicon. The Payload Flinger only throws 1x1 payloads.
- New art for every big wall (3x3 to 12x12) and for the Aquifer, Deluge and Ocean tanks.
- Apeiron: several Apeirons no longer stack their orbs on the same ally, and its crane no longer grabs its own orbs.

## v14.78 - Proving Grounds

- New map **Proving Grounds** (900x600, play it in Sandbox): no cores and no enemy spawns, made for battle
  simulations with the Unit Summoner. Open grass fields in the west, rocky badlands in the east, a river from a northern
  lake to the southern sea (deep enough for naval units, with three shallow fords for ground armies), a lake on each side,
  ridges with passes, rock outcrops and derelict ruins for cover.
- Maps without cores now load: you play as an invincible flying builder (a Mega that can build anywhere in sandbox and
  carry units and blocks), and you get a new one if it is ever lost. The game never ends for having no core on these maps.

## v14.77 - Battle simulations

- New **Unit Summoner** (Units tab, sandbox only). It can't be damaged. Tap it to choose a unit, the team it summons
  for and the seconds between units (0.1 to 3600). Schematics and copy-paste keep its setting.
- In sandbox no team has a unit cap, so two or more computer teams can field armies as big as the red team's.
- Neural Vanguard units no longer stand still when there is no enemy base or building near: they head for the nearest
  enemy unit anywhere on the map. Ground and naval units now path around walls, cliffs and shores.

## v14.76 - Clean-up

- The tiny drone units made for the retired Ascendants (16 types: Hound, Talon, Skitter, the motes and the rest) are
  removed from the mod.
- Nephilos no longer dies when it jumps over void tiles.

## v14.75 - Living hearts, clear names

- Spar hearts now work for every team: a heart planted by a team's mind-controlled Gargantua (or placed in the editor)
  spreads tissue, corrupts the ground and ore, and breeds Spar for that team.
- Leviathan's racks are now real launchers (the Kraken's Maelstrom launcher, scaled down): the doors slide open and
  the next missile grows back in the bay as it reloads.
- Tiamat's harpoon fires with the harpoon sound again.
- Sound files renamed to plain descriptive names (the old w-/g-/t-/h-/m-/u-/cul- codes and numbered err noises).
- Apeiron's orbs project laser beams to each other, forming a glowing triangle around the ally they guard.

## v14.74 - Armadas

- Apeiron: no guns. It builds and keeps a small army (12 Zeniths, 2 Reigns, a Scepter, a Dominion, 12 Crawlers, 2
  Arkyids), and its three orbs now surround its strongest ally (falling back to the Apeiron itself).
- Hexabranch: both point lasers fire together, and they heal allies (units and blocks) as well as burning enemies.
- Cachalot: builds and keeps 2 Flares and a Zenith; its centre gun is now a large dish that sets off a blast all around.
- Leviathan: every gun replaced by 16 missile racks that ripple-fire slowly; each missile carries a gun on its back and
  explodes twice.
- Bowhead: armour plates on both flanks block shots until they break off; they grow back after about a minute.
- Tiamat's harpoon has its earlier firing sound back.
- The white flash on Paramount and Chromodoris guns is fixed (it came from the spinning-barrel heat glow).

## v14.73 - Lancets, tendrils and legs

- Syzygy: no beam; smaller missiles and darts.
- Totality: no lasers (beam, laser scatter and the golden orbital lasers). Lancet launchers fire ultra-fast missiles that
  lodge in their target, blink, then explode.
- Occultation: the laser scatter is replaced by five strong point-defence turrets and a missile rack on each side; the
  missiles burst into lasers.
- Oblivion: the small laser miniguns are gone, and its quills are replaced by long tendrils that stream behind it like
  hair. When an enemy comes close they lash out at it in an instant and stab it again and again.
- The buffs of the retired Ascendant tiers (11-20) are removed.
- Glaucus' auto lasers use the lighter laser sound.
- Tethys grows six legs and walks onto land (no more dying at the shore); back in the water it swims. Its front missiles
  now fly their full range.
- Unit fabricators on Synapse units (not bosses) show the unit being built again.
- Hexabranch: a round shield ring around its hull instead of the big force field; its two launchers sweep point lasers
  like a Lustre.
- Chromodoris' guns no longer flash white when they fire.
- Thalassa: the Chorus fires 6 missiles every 7 s (was 14 every 2.5 s), and each volley drops a healing beacon that shocks
  nearby allies with a powerful buff (Exalted) and heals them, and hurts enemies.

## v14.72 - Support craft and sky rules

- Deicide, Longinus, Sunspear and Worldsplitter deal normal damage now. They used to deal a percentage of the target's
  health, which was meant for the retired Ascendants.
- Blazar (and the other boosting walkers) no longer play footsteps while boosting.
- Picket: its barrels are drawn as part of the head again (they and their glow floated loose).
- The Autarch no longer calls down strikes. Orbital and call-down strikes are now nullified by shield projectors (the
  shield takes the hit and can break), and can't pass over walls: a strike aimed behind a wall lands on the wall.
- Mono line tiers 6-10 are support craft:
  - Dodeca: no guns; calls an orbital healing beam down on the most damaged ally. It never hurts enemies.
  - Icosa: no guns; seven point-defence turrets, a bigger force field and a big hollow ring shield.
  - Myriad: no guns; thrusters on its four bulbs; builds and keeps 4 Polies and 6 Flares.
  - Chiliagon: no guns; builds 17 Flares, 2 Megas and a Scepter, shields up to six allies, heals with a giant beam, and
    carries far more than anything else (payload hold x10, a longer crane that lifts much bigger units).
  - Apeiron: three orbs circle it, linked in a triangle; each has five point-defence guns and arcs lightning that
    hurts enemies and heals allies. A destroyed orb returns after 15 s.

## v14.71 - The Culmination's voice

- The Culmination's own weapon sounds are back (the maw's Deicide blast, the heal pulses and beams); the v14.66 laser
  sound swap had replaced them with Corvus and plain laser sounds.
- Its roars, screams, footfalls, explosions and the maw blast now carry across the map at full volume instead of
  fading out a short way from the camera; the body rumble plays on the sound-effects channel. The gurgle is unchanged.
- Lights: the tail no longer has floating lamps beside it, and torn plating no longer shows team lights over the
  exposed flesh.

## v14.70 - Quieter

- The tank tread rumble and the hover-unit hum loops are removed too (45 units), so no unit plays a movement loop any
  more.
- err no longer plays the reversed "error" voice.

## v14.69 - The crackle, for real

- Removed the skittering-legs loop that every legged unit (Blazar, Nephilos, Broodmother, Genesis and the rest - 39
  units) played on the ambient channel. That was the crackling.

## v14.68 - Flare line redesign, vanilla-style crawlers

- **Flare line T6-T10:** redesigned in the vanilla style: an armoured shield-shaped hull with curved, slightly jagged
  quills that sweep back from the nose like a porcupine's, more of them and a new silhouette each tier. The orbiting
  rings, loose parts, satellites and painted-on eyes of Occultation and Oblivion are gone (no floating parts).
- **Crawler line T6-T10:** repainted in the game's own style (blotchy plating, layered plates, purple stripes).
- **Arachnarch:** the Needlers now run dry after 10 shots and regrow their spines once they pause.
- **Broodmother:** no more dark shadow; the raised back blends in.
- **Sound:** the passive crackle (the shield-regeneration field's sound) is off on every unit.

## v14.67 - The Crawler line reworked

- **Crawler line T6-T10:** redesigned bodies (a faceted, tightly plated sphere with fangs that curl inward), big
  Toxopid-style legs that reach far out, and more speed every tier.
- **Theraphos:** rushes enemies, grabs on with two three-fingered arms and rips their armour plates off (the plates fly
  and clatter on the floor, sometimes sparking); animated fangs; rapid purple flamethrowers instead of the sappers;
  water launchers removed.
- **Nephilos:** leaps up to 50 tiles over walls, cliffs and water (piloted: Shift jumps toward the cursor).
- **Arachnarch:** Needlers (crystal spines that regrow, home in, lodge and blow up together); a harpoon that drags
  ground units to its new biting fangs; the golden-shot gun removed.
- **Broodmother:** walks with its abdomen raised like a riled tarantula; boosts with its legs folded in and thrusters lit.
- **Nyxarach:** new art, no guns and no rings. It breeds crawlers (4 at a time) and Toxopids, calls drop pods of 3
  Arkyids, and has huge web strands lowered onto enemies by the Puppeteer - a gargantuan mechanical beast high in the sky
  that only shows when zoomed out, with an arm above every Nyxarach of any team.
- **Sound:** the energy-field crackle on high-tier units is gone.

## v14.66 - Hypernova rework, Corvus legs, fixed animations

- **Hypernova:** its lasers are built into the hull like the Corvus's: the Horizon plus two more, firing straight ahead
  from three laser chambers in its bow. The smaller guns are gone; 13 point-defence turrets sit on its old mounts, and
  it projects a force field around the three strongest friendly units near it (the crane stays).
- **Nova line (Magnetar to Genesis):** bulky legs made from the Corvus's leg art (vanilla's own sprites are untouched).
- **Imperator:** its cannons, railgun and point defence had pieces missing (the turrets looked broken); they are whole.
- **Blazar:** thrusters light up while it boosts. **Genesis:** the Heavens has its dish back.
- **Sounds:** unit lasers use the Corvus's sound, laser bolts the Nova's, the plasma-ball guns their old vanilla sound;
  Magnetar's laser = Corvus, Singularity's spin-up gun = the Nova's laser (its big beam is back to its old sound).
- **Animations:** spinning-barrel guns no longer swing their barrel halves into each other; turret barrels recoil under
  the head and the opening side armour no longer slides over a copy of itself.

## v14.65 - Unit fixes

- **Imperator:** the arm guns that didn't fit are gone. Its two empty side mounts now carry twin-barrel cannons (four
  barrels in all) that turn to aim and fire the same fast exploding shells.
- **Paramount:** the rotary cannons are now real 3-barrel cylinders: fire, turn one barrel, fire the next (still faster
  the longer they shoot). Two more of them sit on its two empty mounts (each does a bit less, so its total is about
  the same). Bulwarks keep apart from each other and turn their flat face toward the ally they guard.
- **Autarch:** its front two big guns are now the same mortar launchers as the two at the back.
- **Magnetar:** railguns removed; its big laser now fires from its mouth like the Corvus.
- **Blazar:** centre gun removed; the small orbital lasers are silent. It can now build and boost, and while flying its
  legs hang loosely under it, trailing as it moves.
- **Singularity:** its spin-up beam uses the plain laser sound.
- **Water turrets:** the stray marks floating over the Tsunami upgrades are gone.

## v14.64 - Imperator and Paramount rework

- **Imperator:**
  - Four big arm cannons like the Reign's (two pairs, mounted on the arms, not on top): very fast shells that explode
    on contact. They replace the shoulder howitzers.
  - The main barrel is now a railgun that fires a quick burst of 3 heavy rail shots.
  - Its electric guns fire arcs as long as its other guns reach, instead of popping right at the muzzle.
  - New: a pair of point-defence turrets.
  - Its broken gun animations are fixed (the old rail and the rear gun's breech).
- **Paramount:**
  - Two gigantic rotary cannons with spinning barrels that fire faster the longer they fire (up to 3x after 4 seconds).
  - The two rear cannons are now directional shield projectors: always on, an arc of shield wider than the Paramount
    that faces wherever each projector aims and stops enemy shots (420k health each, recharges, drops for 6 seconds
    when broken).
  - Electric guns removed.
  - The gravity well launcher now launches Bulwarks: temporary walking shields (25 seconds, up to 4) with two
    point-defence turrets each, that put themselves between your most threatened unit and the enemy.
  - The broken gun animations go with the replaced guns.
- **Tools:** the unit preview tool now draws animated gun parts in both poses and lists missing part sprites, so broken
  animations can be found without starting the game.

## v14.63 - Cleanup and sound

- **Drones retired:** the little attack and support drones that tier 8+ units and the Ascendants launched are gone
  (any in a save are removed when it loads).
- **Culmination tail** is 45% bigger, so it's as wide as the body in front of it.
- **Water turrets push much harder:** Riptide, Maelstrom, Typhoon and Stormsurge knockback x5, the Undertow's pull x3,
  vanilla Wave and Tsunami x4 (knockback is divided by the target's weight, so big units hardly moved).
- **Sounds stop cutting each other off:** every weapon, bullet, turret and unit sound can have only a few copies playing
  at once and can't restart more than about 30 times a second, so a big fight no longer uses up every sound channel and
  silences roars, explosions and everything else.

## v14.62 - Tier 10 is the top

- **The Ascendant tiers are retired.** Tiers 11-20 of every line (170 units) are no longer built, fused, spawned in
  waves or shown in the database, and the Ascendant and Zenith Gates can't be built. Tier 10 no longer fuses into
  tier 11. They are hidden rather than deleted, so saves with Ascendants in them still load.
- **Measured, then rebalanced.** Every tier 1-10 unit and every Synapse turret was put in front of a test target in the
  game and its real damage per second was measured; bosses and the Culmination were fought by squads of tier-10 units.
  The changes below come from those fights (details in the tools archive, `tools/bal/results-v14.62.md`).
- **Units brought in line with their tier** (damage only):
  - Too strong: Blight, Bowhead, Condor, Tyrant, Avalanche, Goliath, Lammergeier, Boreas, Roc, Titanus, Paramount
    (and its silo warheads), Simurgh, Absolute Zero, Armageddon. Frost tiers 8-10 do 40% of what they did.
  - Too weak: Solstice, Deadeye, Theraphos, Glaucus, Dodeca, Blazar, Overwatch, Equinox, Icosa, Tethys, Imperator,
    Arachnarch, Farsight, Aphelion, Myriad, Caldera, Broodmother, Firmament, Hypernova, Contagion, Kraken, Vulcan,
    Empyrean, Thalassa. Orbital strikes of tiers 6-10 are 3x stronger (they measured at a tenth to half of their tier).
- **Turrets:** the Scorch line was absurd (Gehenna did 3.7 million damage a second) and end-game turrets did less than
  one tier-10 unit. Now: Immolator 39k, Conflagration 90k, Gehenna 183k; Requiem 5x, Behemoth 4x (124k), Eventide 10x
  (117k), Cataclysm 2x, Longinus 2.3x, Tempest 8x; Swarmbane and the Spar Heartspine toned down.
- **Bosses** fell in 5-25 seconds to ten tier-10 units without killing one. Every boss now has 50-90 million health
  and does 10x damage (the Amalgam 3x), and is immune to the damage-taken debuffs.
- **Damage-taken debuffs no longer multiply into huge numbers:** Fear, Marked, Wraith, Fractured, Breached, Spotted and
  Scorched are milder (a target carrying all of them used to take about 12x damage, now about 2.5x).
- **No more executing bosses:** sniper rifles' finishing blow (below a third of health) no longer works on bosses or on
  anything over 3 million health. The Blight-line tongue's drain is limited by the user's own size (a tier-6 unit was
  taking 1.8% of a boss's health a second).
- **The Culmination** hits much less hard now that tier 10 is the top (it wiped thirty tier-10 units in 25 seconds):
  its whole arsenal does 15% of what it did. Thirty tier-10 units now lose about four in the first 20 seconds while
  taking it down about 10%.
- **Fixed:** an error that repeated every frame from the Thalassa's hyper-rail detonation.

## v14.61 - Siege, not a charge

- **Phase 1 keeps its distance:** the Culmination no longer crawls straight over your core. It circles your base about
  130 tiles out and shells it with its long-range guns, reversing its orbit now and then with a wide turn away from your
  base (it turns back along the map edge if the circle runs off the map).
- **Its guns pick the nearest turret, wall or unit first.** Your core is only shot at when nothing else is in reach
  (before, every gun on the worm locked onto the core and killed it in seconds).
- **Grinds your base down instead of erasing it:** the Culmination's weapons no longer damage buildings directly (units
  still take full damage). Each direct hit on a building instead deals 30% of its damage (at most 1,500), and all of
  them together can deal at most 6,000 damage a second to buildings (cores take a quarter of that). Its spiked tentacle
  no longer impales cores (smashing cores is the phase-2 appendage's job), and its tendril blast and impale on other
  buildings come out of the same budget. Vanilla turrets have only a few thousand health and still fall
  quickly; a big Synapse late-game turret (18,000-80,000 health) takes about 3-13 seconds of its full attention.
- **Less health:** 150 million (was 500 million). Its resistance and its limit of about 1% health lost every 3 seconds
  stay the same, so the fastest possible kill doesn't change. A base that deals less than that limit gets through each
  phase about 3x faster.
- **Phase-2 charges** now dive at your base and peel away once they are close.
- **Bigger schematics:** up to 400x400 tiles (was 64x64), with any number of blocks. Big schematics get a lighter preview
  so they don't use huge amounts of video memory, and they load again after a restart (the game itself won't read a
  schematic over 128x128, so Synapse reads those). To import a big schematic copied as text, use the new **Paste big**
  button on the schematics screen.
- **Calibrator (sandbox only):** a testing turret. Tap it and type a percentage, and every shot deals that percentage
  of the target's maximum health (0.001-100%). Armour and boss resistances still apply. Shots on a Culmination segment
  count against the whole worm. 125 blocks, 2 shots a second, free.

## v14.60 - Balanced for the final boss

- **Siphoning tendrils:** the phase-3 anchor tendrils are now muscular tubes. Dark globs of fluid are squeezed up from
  the ground into the body, and the tube swells around each one as it passes. They enter the ground through a torn
  puncture with roots, instead of a flat circle.
- **Lost armour:** if the workers can't find enough plates to repair the Culmination, new plates turn up around the
  nest.
- **Scion scouting:** every 40-70 seconds the Scion crawls out toward your side of the map, leaving a trail of flesh,
  seeds a patch of corruption where it stops, then returns. It turns back at once if the nest is attacked.
- **Gargantua hearts:** hearts planted by a Gargantua now belong to the Gargantua's team (a Culmination's mind-controlled
  Gargantua plants hearts for the Culmination), and they don't crowd within 40 tiles of another heart.
- **Balance:**
  - Percentage damage (Deicide, Longinus, Sunspear, Worldsplitter shards) does a quarter of its usual damage to the
    Culmination. It still works as before against every other boss.
  - Gehenna did about 21 million damage a second with singularium (as much as 40 tier-20 units). All of its ammo now
    does 15% of what it did.
  - Units far above their tier's damage (more than 4x the tier's median, 6x for snipers) were brought down to that
    ceiling: Executioner (its rifle did 6.3 million a shot), Broodmother, Lammergeier, Roc, Furnace, Crucible, Foundry,
    Caldera and Vulcan.
  - The Culmination hits harder against late-game armies: jaw laser 2.5 million (was 400k), split lasers 375k / 125k,
    sweeping beam 40k a hit, sniper rails 1.2 million, nukes 3.3x splash.

## v14.59 - A final boss that fights for its life

- **Much harder to kill:** the Culmination takes a quarter of all damage (percentage-based and "execute" damage too),
  and its life can drop by at most about 1% every 3 seconds, so no single turret or burst can delete it. Nothing but
  the Culmination itself can heal it any more (its own team's healers do nothing).
- **Phase-change cutscenes:** at each phase change the camera is pulled to the Culmination while it transforms. During
  this it can't be hurt, doesn't attack, and races away from your base.
- **Phase 1** charges straight at your base. **Phase 2** keeps its distance and builds units, but makes a charge at
  your base every minute or so.
- **Phase 3:** on huge maps it picks a refuge within reach and flies faster the farther it has to go (no teleporting).
  It sheds its cracked plating around the nest, so the workers' plates no longer get lost far away. Ten tendrils
  anchor it to the ground and visibly pump resources into it. It leaks blood, screams more often, corrupts the ground
  around it into flesh with spreading veins like a Spar heart, grows spiked tentacles that impale anything that comes
  near, spawns Gargantuas from great swelling sacs now and then, and vomits up a smaller, different-looking copy of
  itself (the Scion) that guards the nest. Once it has healed to 60% with all its armour back, the tendrils snap off
  (leaving pools of blood) and it rises back into phase 1. After that one rebirth it can't nest-heal again.
- **Spar births:** a patch of exposed flesh swells and bursts, and the Spar is flung out and lands with a thud before
  joining the fight.
- **Tentacle ports:** the spiked tentacle now comes out of dedicated ports with hinged panels that open in phase 1 and
  fall off in phase 2, and the roar plays when it strikes from a port. Its spike hits for at least half a target's
  health (most things die in two hits) with enormous knockback.
- **Core-smashing appendage:** slower to reach out, and it can be shot. Enough damage makes it reel back without
  striking. Severed tentacles sometimes spurt high-velocity blood that knocks things back.
- **Looks:** bigger jaws; its main eye is a digital lens until phase 2, when the lens breaks off to show the real,
  fleshy eye. Its nukes now hit air units too. The fabrication crackle sound is gone.
- **Support buffs:** support-unit buffs are much weaker, no longer stack (a unit keeps only its strongest), and only go
  to allies smaller than the support unit.

## v14.58 - The Culmination's last stand

- **Phase 3 (below 20% health):** the Culmination screeches and flies far away from your cores, then curls up into a
  coil and settles on the ground. It raises defences around itself: mostly organic (Spar carapace walls, ramparts,
  bastions, thorns, bile spitters, bone lancers, gorges, a rare heartspine, mending nodes) and some mechanical (thorium
  and plastanium walls, Ripples, Fuses and Cyclones it keeps loaded). It heals very slowly up to half health, spawns
  Spar and fabricates units much faster, and sends little Spar workers out to collect its fallen armour plates and
  carry them back. Every three plates delivered to a segment put that segment's plating back.
- **Sweeping beam:** in phases 2 and 3 its jaw laser is held on for 6 seconds after each shot. The beam tracks its
  target closely and leaves scorched, burning earth wherever it aims.
- **Falls:** when it falters, its feet slam down and leave big craters either side of the body. It thrashes briefly
  before it takes off again.
- **Gurgling** is now quiet background noise, heard only in the few seconds before it births more Spar.
- **Fix:** in v14.57 the Culmination couldn't fire anything while flying in phase 2. It shoots normally again.

## v14.57 - Sounds, and a smarter Culmination phase 2

- **50 new sound effects** (ElevenLabs): flamethrowers, autocannons, rifles, energy pistols, needle guns, shotguns, plasma,
  lasers, railguns, big cannons, sonic blasts, acid spit, short missile and rocket launches, artillery, lightning, ice,
  explosions, robot and mech footsteps (light to giant), mechanical spider, tank-tread and hovercraft loops, healing
  chimes, pulses, beams and shields, drone launches and more. Unit weapons now draw from several matching sounds instead
  of one, mechs step by size, legged units, tanks and hovercraft have movement loops, and line units explode on death.
- **Shorter sounds:** missile launches are now 0.75 s, and other overlong weapon and turret shots (guns, cannons,
  artillery, beams, Skybreaker, Swarmbane, Tempest, Ragnarok, flame turrets) were cut down.
- **Ground turrets target the Culmination:** it crawls on the ground now, so every ground turret can hit it. It only
  counts as flying while it's in the air in phase 2, or for a moment while crossing a wall or building.
- **Database icons:** Culmination segments show their sprite instead of the missing-texture icon.
- **Phase 2 behaviour:**
  - **Hangs back:** it retreats swiftly and stays far from the enemy, building Spar faster.
  - **Bays and cranes:** missile bays open, fabricate a high-tier unit (shown building up in the bay), and a crane arm
    swings out and lowers it to the ground (up to 6 alive).
  - **Sounds:** the lumbering rumble stops and is replaced by wet gurgling and rare, horrific metallic screams.
  - **Appendage:** now and then it fixes on an enemy core, marks it with a pulsing warning, and stretches a gargantuan,
    disgusting appendage from its body all the way to the core to smash it, leaving a huge crater. It picks the core
    with the fewest buildings around it, and never a team's last core.
  - **Faltering:** it sometimes loses flight, drops almost to the ground, then sprouts its legs and catches itself
    before taking off again.
  - **Mind control slips:** its Spar sometimes refuse to fight and hurt themselves, or flip onto their backs and seize.

## v14.56 - The Culmination's second phase

- **Phase 2 (below half health):** a wave runs from head to tail. The plating cracks and bursts off, and the chunks
  crash to the ground in clouds of dust and stay there. Pulsing flesh shows through the holes. Mechanical wings tear
  out of the body in sprays of blood and the Culmination flies: it casts a shadow, folds its legs away and moves faster
  with tighter turns.
- **Tentacles:** grotesque tentacles writhe out of every third segment and spew blood at enemies. The blood pools as
  Spar Ichor and Withers whatever wades through it. Damaging a segment wounds its tentacle until it is severed. The
  severed piece thrashes on the ground, and the stump keeps bleeding. Gibs, plates and blood stay for as long as the
  Culmination lives.
- **Mind-controlled Spar** burst from its body and fight on its side, each with a blinking metal implant bolted into
  its head or body.
- **Jaws:** they now open and close smoothly. After every laser shot the head vents violent steam from its face grilles,
  jaw hinges and skull for a few seconds, with a steam hiss. The round toothed mouth is gone. The face is now armoured
  plating around a slotted laser emitter, with steam grilles on either side.
- **Legs:** full-size legs slide out of the housings and unfold instead of growing from nothing. The knees always bend
  the same way, so legs no longer snap to a new angle when a foot finds a new spot. With legs out the worm moves 2.2x
  as fast and turns much tighter.
- **Flares:** each one burns out after 40 seconds, so the segments keep launching new waves (up to 48 at once). Before,
  the first batch filled the cap and no more ever came.

## v14.55 - The Culmination reborn

- **Fusion fixed:** crowds of tier-10 units (Paramounts and every other line's T10) now fuse into their Ascendant tier, and
  Ascendants keep fusing up to tier 20. The tier chain used to stop at T10. Huge units (T10+) fuse whenever four of them
  crowd together, no matter how many enemies there are. (Only computer-controlled units fuse, never your own.)
- **A new Culmination: one massive mechanical worm.** The unit carvings are gone. Every segment was redrawn at full
  resolution: ribbed tergite armour bands curving like a pill bug's, a dorsal spine with glowing vents, lamellar flank
  skirts, hydraulic rams, turret sockets and missile-bay hatches. Plated and healing segments have their own designs.
  The new head has an armoured skull, a ring of sensor eyes round the great eye, a grinding mouth full of teeth and two
  huge jaws.
- **Jaw laser:** the jaws swing open while the throat charges, then it fires an enormous laser. Every unit or building
  it hits throws out three more lasers at nearby enemies, and each of those splits again.
- **Tendril:** every 15 seconds a titanic tendril, mechanical vertebrae clamped round living flesh, bursts from the segment
  nearest the target. It whips out up to 112 tiles, crushes everything along it and at the end, and leaves a massive
  crater of molten rock, char and rubble (walls and boulders are blasted away).
- **Missile bays:** the Paramount's strategic nukes, with the same opening bay doors and sounds, in the hatches of 18 segments.
- **Flares:** every segment launches hunter drones that seek out enemies on their own (up to 36 per worm).
- **Guided missiles with guns:** the Culmination's guided unit missiles carry a small turret that turns and fires very fast.
- **Range:** sniper rails and guided missiles now reach 210 tiles. Sniper rails still charge and turn slowly.
- **Centipede boost:** like Nova lifting off, but the Culmination unfurls a pair of legs from each flank of every
  segment, mechanical and organic in turn, then scuttles 60% faster and stamps the ground. The AI boosts while charging
  and over walls, buildings and deep water. A pilot holds the boost key.
- **No more folding:** the head turns in wide arcs and steers away from its own body, and a piloted head has the same
  turning limit, so it can't turn back into itself.
- The Culmination is immune to status effects (they kept it permanently tinted).

## v14.54 - The Culmination arms up

- **Far more detailed Culmination.** Every segment was redrawn as a proper war machine: jointed crawler legs or road-wheeled
  treads, riveted hull plates and bulwarks, coolant pipes, vents, exhaust grilles, sensor domes, a bolted relief frame around
  each unit likeness, armour scales on the armoured segments and green conduits on the healing ones. Running lights pulse
  down the body in your team colour (green on healers).
- **New heavy weapons on every combat segment**, rotating through four kinds:
  - **Homing missile racks** fire volleys of 8 seekers (range 137 tiles).
  - **Guided missile bays** launch Culmination missiles, small units that hunt their target and explode for 32,000 splash damage (range 181 tiles).
  - **Sniper rails** reach 200 tiles for 150,000 damage, but they charge for a second, fire every 7 seconds and turn very slowly.
  - **Nuke launchers** throw fast nukes (161 tiles) that blast 150,000 damage over a huge radius.
- **More range everywhere.** The head reaches 175 tiles, its maw beam 150; the segments' main guns got 1.2-1.6x more range, varying by gun.
  The head also carries two guided missile bays and a nuke launcher.
- **New missile sprites:** hornet, javelin, hammer, nuke, cruise and swarm missiles, used by missile weapons across the whole mod
  (picked by size, damage, range and homing).

## v14.53.1 - Culmination crash fix
- **Crash fixed.** The game could crash when a Culmination built from the Boss Warp Gate (on your team) was around or despawned. Its segments now read their head's target safely, and that aiming code can no longer crash the game.

## v14.53 - Culmination rebuilt, 53 new sounds, new projectiles, Apache range
- **The Culmination, rebuilt.** Its 50 segments are bigger (about 26 x 16 tiles each). Every segment carries the raised likeness of a different unit: every line's tier-10 and tier-20 machine, plus the bosses. Each one fights with that line's weapon.
  - **Armoured segments** have heavy overlapping scale plates and a thick rim. They pass on only 35% of the damage they take.
  - **Green healing segments** carry repair beams and heal bolts, and slowly mend the worm's shared health.
  - **Aiming:** every segment's guns now follow the head. When you pilot it, the whole body fires where you aim. Under AI, the head's target is every segment's first choice.
  - **Head sprite:** no longer cut off at the top.
- **53 new sounds** (ElevenLabs):
  - **Turrets:** their own firing sounds for Requiem, Cataclysm, Ragnarok, Eventide, Bulwark, Behemoth, Tempest, Pyroclast, Skybreaker, Chronolock, Longinus, Event Horizon, Deicide, Sunspear, Worldsplitter, Swarmbane, the Aegis Array, the Scorches, Picket, Lookout, Longwatch, Gravemark, Tether, Undertow, Kindler, Wreckshot, Oracle and the Singularity Well, plus a hum for the repair turrets.
  - **Unit guns:** about 1,700 of them get a matching sound by type: cannon, artillery, laser, beam, rail, missile, missile swarm, machine gun, shotgun, plasma, lightning, shockwave and healing. Miasma, Frost and Cinder units get spore, ice and fire sounds.
  - **err:** 8 new error noises. A different one plays every half-second or so.
- **Apache:**
  - **Range:** 200 blocks. Its nuke missiles fly faster and last longer, so they reach that far.
  - **Chaingun:** its spinning sound is now a seamless loop that plays the whole time it fires.
- **New projectile sprites:** 13 shapes (shell, slug, spike, dart, flak burst, spore, torpedo, tracer, ice shard, orb, needle, star, ember), coloured by each bullet. About 320 Synapse units and turrets use them, chosen by line (Frost shards, Miasma spores, Cinder embers, Orbital stars, Sniper needles, and so on) or by bullet type.
- **No more cut-off sprites.** Spines, horns, claws, vanes and prows that reached past the edge of a sprite were being clipped, for example Moirai's legs. Fixed by redrawing on a bigger canvas: all 170 Ascendants, including the tank and sniper lines, and the modded Flare line (Corona to Oblivion).

## v14.52 - The Culmination moves like a worm
- **New movement.** The Culmination now moves like a Terraria worm boss. Its head turns in wide arcs at a steady speed and dives straight through its target. It carries on past, swings round in a big loop and comes back for another pass. Before, it slowed down and circled its target, which coiled the whole body into a knot.
- **No more mashing together.** The segments no longer push each other (or the head) around, so the body stays an orderly chain that follows the head's path.
- **Edges and roaming.** It turns back before the map edge. With nothing to attack, it roams between random points instead of circling one spot.
- **One shared health bar.** As before, every segment is part of the worm's health: a hit on any segment comes off the shared total shown in the boss bar.

## v14.51 - Any map size in the editor
- **Make maps of any size.** The editor's resize and new-map dialog now takes any width and height from 1 to 32,767 tiles. That is the most Mindustry's map format can hold; the game normally allows only 50 to 800. A note under the boxes shows the tile count and warns when a map is big enough to need a lot of memory.

## v14.50 - New sound effects, Ascendants evolve every tier, rotors that show, new vaults and overdrives
- **30 new sound effects** (made with ElevenLabs):
  - **Apache:** a rotor thump, a chaingun spin-up, missile launches and a heavy reload clank.
  - **err:** a reality-tearing arrival and glitch bursts.
  - **Culmination:** a rumbling slither, a roar when it arrives, a charging maw beam and a chain of explosions when it dies.
  - **Bosses and gates:** a warning horn when any boss appears, and a portal sound from the Boss Warp Gate.
  - **Helicopters and airstrikes:** rotor sounds on the helicopter line and jet fly-bys when airstrikes come in.
  - **Units:** heavy footsteps for the Ascendant mechs, a chime when your unit gains a support buff, and a power surge for Hyperdrive.
  - **Blocks:** drill, centrifuge and overdrive hums; vault and liquid-tank sounds when placed; a water-cannon blast for the Tsunami upgrades; a tractor hum for the big Parallaxes; and a charge-up for the Longinus.
  - **Other:** enemy builders, Warden walls soaking lasers, the upgrade button, neural commands and the Codex.
- **Loading error fixed.** The Culmination's tail used a misspelt status name, which stopped it loading. The packaging check now catches unknown status names, and the test run flags any content error.
- **Ascendants change shape every tier.** Every Ascendant line (tiers 11-20) is redrawn the way the tank line was: each tier has its own body that grows a little from the one before. Spires get longer, crowns gain spikes, wings sweep and spread, rings wrap further round, and hulls gain sponsons. Each line keeps its own look, from mechs and star walkers to spiders, flyers, hives, ships, slugs and sniper tanks. Weapons, legs, engines, rotors and hover fans stay where they were, and nothing floats.
- **Helicopter rotors show up.** The rotor blades are now drawn as shapes in game instead of textures. Before, some machines only showed the grey disc. Each rotor has its blades, orange tips and a hub, with the motion-blur ghost, on every helicopter, the Ascendant helicopters and the Apache.
- **Small guns stay still.** Small guns on small units no longer animate. Their barrels, fins and doors are part of the gun sprite now, and tiny rotary guns show fixed barrels.
- **New sprites for storage and overdrives.** The Crate, Depot, Warehouse, Stockpile, Repository, Treasury and Megavault each get their own vault design: more lidded bays, a bigger vault door with more bolts and spokes, and more team-coloured latches every tier. The Overdriver, Overdrive Spire, Hyperdrive Dome and Chronos Dome get coil rings that grow with each tier, corner capacitors, team accents and a glowing core.

## v14.49 - Culmination, a far bigger Apache, err unbound
- **New boss: Culmination.** Every tier-20 unit and boss forged into one titanic mechanical worm: a head and 50 segments, about 500 tiles long (half of a 1000x1000 map).
  - **The body:** the segments follow the head like a rope, so the body bends and coils freely.
  - **The head:** the Burning God's great eye (it watches what it shoots at), Paramount's crown, crawler mandibles and a melting beam.
  - **The segments:** each carries the treads of the tank line and crawler legs, plus a module with its own gun:
    - Warmonger/Paramount batteries;
    - Radiance halo lasers;
    - Phoenix-style winged missile racks;
    - burning eyes;
    - Ice Mage crystals;
    - Worldforge forges;
    - Thalassa tendrils;
    - Apache rotor guns;
    - and a spore stinger on the tail.
  - **One life:** every segment can be hit, and all damage goes to the head (500 million health). When it dies the body blows apart from front to back.
  - **Slithering:** the ground rumbles where it slithers, and it grinds whatever lies under it. It can be built in the Boss Warp Gate.
- **The Apache is far bigger**: about 70 tiles across (three times its old size). Its chaingun now launches small nuke missiles, each steering towards wherever the Apache is aiming, like Disrupt's missiles.
- **"@Y&++*@* err"** is far bigger, has random Synapse sprites stitched onto it that keep changing, and ignores the pause: it keeps moving, aiming and firing while the game is paused. If you drive it, you still can.

## v14.48 - The Apache, "@Y&++*@* err", buff icons, tougher belts
- **New boss: the Apache.** A titanic gunship.
  - **Chaingun:** a gigantic eight-barrel chaingun under its chin that spins up and fires small nukes 20 times a second. Each hit is weak but the blasts are huge, and it shoots from 75 tiles away.
  - **Reloading:** after 500 shots it must reload for 20 seconds. The barrels spin down, and an orange ring around it shows the reload.
  - **Escorts:** every 40 seconds it calls in 3-5 smaller helicopters (Peregrine to Roc), up to 12 at once.
  - **The rest:** it has rotor-blade damage and airstrikes like the helicopter line. With 1.8 million health it has less than the other bosses. It can be built in the Boss Warp Gate and joins the boss-wave rotation.
- **New joke boss: "@Y&++*@* err".** Every stat is 9,223,372,036,854,775,807, the 64-bit integer limit, except its speed. Its description is its own code. It's drawn like a rendering fault:
  - a smooth, wet, many-eyed thing among the pixel art;
  - torn into slipping slices, with red and cyan ghosts;
  - flickering missing-texture squares;
  - a name that never spells the same way twice.
  
  It can't be built. It appears once, on wave 2048 of every map.
- **Buff icons**: all 20 support buffs have icons.
- **Tougher high-tier logistics**: Hyper, Arc and Quantum conveyors, junctions, routers, distributors, sorters, gates and unloaders have 30,000 / 300,000 / 3,000,000 health per tile (10 times more per tier) and heavy armour. A Quantum belt survives a few seconds under the strongest units.
- **Longer build range**: support units from tier 6 build from further away (tier 10: 56 tiles, tier 20: 112 tiles). So do the core units of the Synapse cores (up to 100 tiles for the Ascendant).

## v14.47 - Support buffs and Hyperdrive, team-coloured icons
- **Support buffs**: every support unit now keeps a buff on all allies around it, itself included. This covers the Nova mechs, the Mono drones, the Retusa boats and the Salve medics, at every tier from 1 to 20. Tiers 2-10 also pass on the buff one tier below theirs. The aura grows from 9 tiles at tier 1 to 40 tiles at tier 20.
- **20 new buffs**, one per tier:
  - Tiers 1-10: Steadied, Invigorated, Fortified, Empowered, Quickened, Mended, Honed, Warded, Surging, Exalted.
  - Ascendant tiers 11-19: Valiant, Lionheart, Unbreakable, Fleetfoot, Bloodrush, Sanctified, Transcendent, Overcharged, Godspeed.
  - **Hyperdrive**, at tier 20: every positive trait at 400% (four times the speed, toughness, damage, fire rate and build speed) plus 12,000 health a second of repair.
  
  All of them are in the core database.
- **Core database**: Charged Water, Spar Ichor and Spar Pus are no longer hidden, and neither are the Amalgam's Dragging and Lurching statuses.
- **Centred guns**: 103 single (unmirrored) guns sat slightly off the centre line, such as the Floe's rear gun. They're now centred.
- **Team colour in icons**: the build menu and database icons of the Synapse cores, force projectors, vaults, crates and Spar hearts now show the team colour, like vanilla's.

## v14.46 - New attack map: Emberfall Ridge
- **Emberfall Ridge** (384x320, attack): a new attack map built the way the vanilla attack maps are, as working enemy towns instead of neat rows of turrets.
  - **The land:** you land in the green south-west lowlands. A winding river with shallow fords cuts the map in two, and the land climbs into a volcanic north-east.
  - **Four Crux bases, each harder than the last:**
    - a forward outpost by the river;
    - an eastern mining town;
    - a fungal fort in the west;
    - the citadel on the magma fields.
  - **Working bases:** each one has drill fields on belts running to its core, power, unit factories, and turret nests. Walls face your side and menders and shields sit behind them. Each base has a few Synapse turrets at its gates (Lookouts and Gravemarks early, Tempests, a Pyroclast and a Skybreaker at the citadel). Waves come out of the enemy cores and the bases keep building units. Their guns never run dry.
  - **Ruins:** half-destroyed derelict machinery and scrap lie between the bases.
- Siege of the Citadel is still included.

## v14.45 - Turret animations, turret order, big numbers
- **Turret animations**: every Synapse turret now animates. Barrels kick back on each shot and glow at the muzzle, and armoured flanks slide open while the turret is firing and close when it stops. The Spar's organic turrets breathe the same way. This covers 38 turrets.
- **Tsunami upgrades redrawn**: the Riptide, Maelstrom, Typhoon and Stormsurge are drawn in the vanilla Tsunami's style. Each has a chevron hull, wave-blue wings with liquid windows (they show the loaded liquid), pale trim, and a fan of barrels that grows by one per tier, from 3 to 6. The barrels alternate shots and recoil.
- **Turret order**: the Synapse turrets are listed from the most basic (Picket) to the quirkiest (Wreckshot). Upgrades share their turret's size-picker slot:
  - Picket -> Lookout -> Longwatch
  - Segment -> Bulwark -> Aegis Array
  - Wave -> Tsunami -> Riptide -> Maelstrom -> Typhoon -> Stormsurge
  - Scorch -> Immolator -> Conflagration -> Gehenna
  - Parallax -> Huge -> Massive -> Colossal
- **No more 2.1 million cap in the info panel**: power capacity, power output and use, health and shields over about 2.1 million showed as "2147467.2". They now show the real value (6,000,000; 1.25B). The stored power itself was never capped.
- **Warden blocks stop lasers and fire**:
  - Every laser is now absorbed by Warden (and plastanium) walls. The Ragnarok warheads' lasers used to pass straight through.
  - Warden blocks are fireproof.
  - An incendiary blast can't start fires on the far side of a Warden block.
- **Parallax upgrades** have much more range: Huge 67, Massive 95 and Colossal 135 blocks (was 45 / 60 / 85).
- **Purple Francis is the second joke boss**: like Gulpo, he can't be built (he's gone from the Boss Warp Gate and the boss-wave rotation). He turns up once, on wave 1500 of every map.

## v14.44 - Liquid Vault, Thorium Drill, Genesis Centrifuge
- **Liquid Vault** (3x3): stores up to 1800 of *every* liquid at once, each kept apart (a sight window shows a column per liquid, and the info panel shows the four biggest). Anything can pipe liquids in, but nothing comes out on its own.
- **Liquid Unloader** (1x1): pick a liquid and it draws that liquid out of an adjacent Liquid Vault into its other neighbours. With nothing picked, it takes whichever liquid there is most of.
- **Thorium Drill** (2x2): the upgrade to the pneumatic drill. It mines up to thorium about 1.6 times as fast, needs no power, and is boosted by water. It's slower than the Surge Drill. It sits in the pneumatic drill's size picker.
- **Isotope centrifuges**: the Industrial tier now turns about a third of its batches into Neutronium, plus plastanium, phase fabric and some surge alloy. The Titanic tier makes almost only rare items: Neutronium, plastanium, phase fabric, surge alloy, blastanium and a little Singularium.
- **Genesis Centrifuge** (14x14, after the Titanic): every batch is something expensive: thorium, plastanium, phase fabric, surge alloy, Neutronium, Blastanium, Identitum, Magmatite, Hemocrystal, Warscrap, Singularium, and now and then a Titan Core. It does 48 batches a second.
- **Size picker**: the Turbo Steam Generator and Steam Megaturbine are now bigger sizes of the Steam Turbine, in order.
- **Siege of the Citadel**: the five enemy Ragnaroks are gone, along with the sources that fed them.
- **Fix**: Blood had no icon (its sprite had the wrong file name).

## v14.43 - Enemy builders, live wave toggle
- **Enemy builders build bases** (new setting, on): the enemy's support units that can build, meaning the Poly / Mega line and the Salve line, now put up buildings beside their own route:
  - **outposts**: turrets behind a wall arc, with a mender;
  - **repair stations**: these heal the units marching past;
  - **forts**, from wave 55: several turrets, a full wall ring, shields, overdrive and unit repair.
  
  New projects often grow next to old ones, so real bases form. What they can build follows the waves: Duos, Hails and menders early, then Ripples, Spectres and Tempests, up to Behemoths, Gehennas, Rebirth Spires and Bastion projectors from wave 175. They never build on the enemy's own ground route, near a spawn, or close to your cores. This works on survival maps only. While it is on, enemy buildings are free and need no power or ammo; turning the setting off restores the normal rules.
- **Synapse units in every wave**: the toggle now applies at once. Switching it off mid-game takes the Synapse units out of the current map's waves; switching it on puts them back, in tier order (tier 1 at wave 2 ... tier 10 at wave 175). Both toggles are at the top of Settings > Synapse.

## v14.42 - Blood, Burning Eyes, Purple Francis
- **Blood** (new item): grow it in a **Blood Vat** (3x3: spore pods + water + power) or press it from hemocrystal in a
  **Hemo Press** (2x2). The Burning God now needs 1,500 Blood at the Boss Warp Gate.
- **Burning Eyes:** the Burning God summons two little burning eyes every 15 seconds (up to 8) to hunt for it.
- **The Ascendant:** when you pilot an Ascendant, the Burning God's great pupil - and every eye it owns - dilates wide.
  It will not target an Ascendant, and anything its brood does to one is undone.
- **Purple Francis** (new boss): a giant purple man in a leather vest. His Long Scream throws everything in front of him
  back and leaves it reeling - with the scream you supplied - and his fists punch with real recoil. 3.6 million health.

## v14.41 - The Burning God
A new boss, drawn unlike anything else in the game: smooth, high-resolution layers animated live instead of pixel art.
- **The great eye** - a gigantic veined eyeball whose molten iris and slit pupil roll across its surface and always look
  at you (your unit, or the camera when you have none), with smooth pursuit, little saccades and a rare, slow blink of
  charred, ember-cracked lids. A living corona of flame and a heat glow surround it.
- **Rings of eyes** - three tilted rings of dark metal with molten cores precess around it, passing behind and in front
  of the eye. They carry a crowd of small blinking eyes that also watch you, and six great eyes that each lock onto
  your nearest unit or building and burn it with a lance.
- **The Gaze** - every so often the iris flares and the pupil narrows to a thread; then a huge beam melts everything in
  a line.
- **Heat** - your units near it burn and your blocks catch fire.
- 5.2 million health, armour 110. Summon it at the Boss Warp Gate, or meet it in boss waves. Epithet: *The Eye Above
  Every Fire*.

## v14.40 - A weapon for every line
Every line's tiers 8-10 and its ten Ascendants swap their weakest ordinary gun (never the signature) for that line's own
weapon, tuned to the gun it replaces (same damage per second and reach). Mount positions and gun art stay.
- **Dagger - Breach Hammer:** piston shells that knock back hard and wreck walls.
- **Nova - Prism Splitter:** healing bolts that split into three on hitting anything; the splinters arc to enemies.
- **Crawler - Brood Mortar:** lobbed sacs that leave slowing tar; small units they kill hatch a Crawler for you.
- **Flare - Eclipse Lance:** a charged beam along the flight path.
- **Mono - Lattice Projector:** leaves a green hex barrier for 4 s that eats enemy bullets.
- **Risso - Depth Charges:** slow sinking charges that stun what they hit.
- **Retusa - Tidal Siphon:** drains enemy shields and passes them to the nearest friendly unit.
- **Tank - Siege Ram Cannon:** fires only when the tank stands still, and hits up to twice as hard after 10 s in place.
- **Hover - Skip Shot:** shells that skip on to a new ground target up to three times.
- **Helicopter - Rotor Wash:** a downdraft that shoves ground units back and puts out fires on your blocks.
- **Miasma - Spore Cloud:** pods leave a cloud whose corrosion grows the longer enemies stay in it.
- **Sniper - Ricochet Slug:** a piercing slug that fires a second one at the next enemy after its first hit.
- **Orbital - Focusing Mirror:** marks an area for 5 s; enemies in it take a third more damage.
- **Frost - Shatter Round:** weak, but on a frozen target it breaks the ice for 2% of the target's max health.
- **Salve - Triage Pulse:** every 3 s heals allies around it, most to the most hurt (the unarmed top medics get it too).
- **Cinder - Slag Spray:** burning slag that leaves puddles and melts buildings.
- **Factory - Salvage Claw:** a dragging claw; enemies that die near the unit become Warscrap in your core.

## v14.39 - Heat-up guns, payload shells, a turret that learns
The second batch of the new weapon ideas: three turrets, each built around a new mechanic.
- **Kindler** (3x3): a rotary gun that heats up as it fires. The hotter it runs, the faster it shoots (up to three times)
  and the harder it hits (+50%). At full heat it seizes for 4 seconds and vents steam. An arc round the turret shows
  the heat; coolant makes it cool faster.
- **Wreckshot** (4x4, power): fires payloads. Feed it units or blocks with payload conveyors, or drop them on it from a
  carrier; it holds 4. Each payload becomes one shell whose blast grows with what went in.
- **Oracle** (3x3, power): a marksman that studies the enemy. For every enemy unit type it learns how those units dodge
  sideways while its shots are in flight, and aims where they will be. Like the enemy brains, what it learns carries
  over to every save.

## v14.38 - Five new turrets
The first batch of the new weapon ideas.
- **Gravemark** (2x2, cheap): an anti-swarm gun. A small unit it kills bursts into an echo shot that leaps to the next
  small enemy nearby, up to 4 times in a row. It culls small units like the Picket.
- **Tether** (3x3, power): its bolt chains the unit it hits to the nearest other enemy for 8 seconds. 60% of every hit
  either of them takes is dealt to the other as armour-piercing damage.
- **Undertow** (4x4, liquid): slow, wide waves that pass through ground units and drag them toward the turret. Use it to
  pull enemies into your Scorches. Water, cryofluid (freezes, pulls hardest), slag (burns) or oil (tars).
- **Overclock Array** (3x3, effect): no attack. Every turret within 22 blocks gets +5% speed for each enemy unit in
  range, up to double speed.
- **Singularity Well** (6x6, Ascendant era): launches a slow collapsing star that drags every enemy around it inward
  for its whole flight, then implodes. Phase fabric, Neutronium or Singularium.

## v14.37 - Ascendant tanks redrawn, Ascendants always on
- **Ascendant tanks (T11-T20) redrawn** in the Armageddon style: heavy plated land battleships with a full-width prow
  shield, crenellated tread covers, slabbed spines, side shells and solid rear tread guards. Each tier now changes its
  silhouette a little (longer prow, more spikes and covers, shells, sponson blisters, ram horns, bigger citadel and
  exhaust towers) instead of jumping every three tiers. Their treads now line up with the hull: the animated tracks are
  drawn at the treads' own scale. The loose floating triangles are gone. Hitboxes follow the new art.
- **Ascendant tiers are part of the full mod.** The "Ascendant tiers (addon)" setting is gone; the units and the
  Ascendant / Zenith Gates are always available.
- **Multi-Press** is now in the Graphite Press size picker (Mini, 2x2, Multi-Press, Industrial, Titanic).
- **Removed** the Mini Multi-Press, Mini Silicon Crucible, Mini Laser Drill and Mini Airblast Drill (they skipped
  progression).

## v14.36.1 - Overflow gate lag fix
- **Fixed huge lag from chains of the new overflow / underflow gates.** The vanilla gate asks the block after it to
  accept an item twice, so in a chain every gate doubled the work of the one after it - a row of 16 Quantum gates made
  about 65,000 checks per item, every tick. The Synapse gates (and sorters, which could hit the same thing when items
  turn sideways) now check once and reuse that decision, so a 16-gate chain costs about the same as 16 conveyors.

## v14.36.0 - Logistics tiers, bigger units, new flare art
- **Every upgrade tier is in the size picker** - conveyors, junctions, bridges, routers, sorters, gates, unloaders,
  conduits, liquid bridges, batteries, silicon smelters (the vanilla Silicon Crucible now sits with them) and coal
  centrifuges. Same-size tiers are labelled by name. **"Upgrade all"** now also works for conduits, liquid bridges,
  routers, sorters, gates and unloaders (sorters and unloaders keep their item).
- **Faster routers and distributors**: Hyper (20/s), Arc (30/s) and Quantum (60/s); vanilla moves 7.5/s.
- **Higher-tier sorters, inverted sorters, overflow and underflow gates.** They are already instant, so instead of speed
  they allow more of them in a row: Hyper 4, Arc 8, Quantum 16 (vanilla stops at 2).
- **Batteries**: Huge (4x4, 200k), Colossal (6x6, 1.2M) and Titanic (8x8, 6M).
- **Coal centrifuges**: Industrial (4x4, 10 coal/s) and Titanic (8x8, 44 coal/s).
- **Units are as big as they look.** Every Synapse unit's size now matches its art (a Titanus counts as an 18x18
  payload, up from 8x8), so payload blocks and carriers treat them by their real size. Payload carriers lift units their
  own size.
- **More ammo debuffs**: graphite slows, silicon and surge electrify, scrap and thorium corrode, sand muddies, coal and
  pyratite burn, spore pods slow, plastanium tars, phase fabric saps, blast compound blasts - on every item turret
  whose round had no effect yet.
- **Core units show their guns**: Flicker, Glimmer, Epsilon, Zeta, Eta and the Ascendant fire from real, animated weapons
  instead of invisible mounts.
- **The modded Flare line redrawn after the Eclipse**: Corona to Oblivion are now heavy armoured gunships framed by thick
  curved claws instead of fighters.
- **New Payload Silo and Silo Unloader art.**
- The Force Node costs only copper, lead and graphite. The Sanctum Spire (the last mender tier) reaches 200 blocks.

## v14.35.0 - Bigger repair turrets, Magmatite rebalance and ammo, Slag Reclaimers, the Salve line flies
- **Four new unit repair turrets** above the vanilla Repair Turret, in its size menu: Repair Array (3x3, 1,800 health a
  second, 25 blocks), Repair Spire (4x4, 9,000/s, 32 blocks), Repair Nexus (5x5, 36,000/s, 41 blocks) and Repair Apex
  (6x6, 180,000/s, 52 blocks) - sized for tier 5-6, 7-8, 9-10 and Ascendant units. Coolant makes them up to 2.6x faster.
- **Magmatite rebalanced.** The Magma Forge now makes 0.6 Magmatite a second on cold ground (was 0.15) and up to 3.1 on
  magma rock, from 1 titanium and 2 sand each. The Industrial (5x) and Titanic (22x) forges now scale evenly - the
  Titanic used to make 11 times the Industrial's output - and every size reaches its full heat bonus on a full bed of
  magma rock.
- **Magmatite ammo** for 16 turrets: Duo, Scatter, Scorch, Hail, Salvo, Ripple, Fuse, Cyclone, Swarmer, Spectre, Picket,
  Lookout, Tempest, Skybreaker, Cataclysm and Behemoth. Each turret fires a hotter version of its own round: +35%
  damage (+60% for the Scorch), sets targets melting and starts small fires.
- **Slag Reclaimers** turn slag back into scrap: Slag Reclaimer (2x2, 2 scrap a second), Industrial (3x3, 5/s), Heavy
  (4x4, 10/s) and Titanic (6x6, 25/s). Bigger sizes waste less slag per scrap. In the crafting menu, after the Melter.
- **The Salve line flies and builds.** Salve to Elysium and their ten Ascendants are now flying support units that can
  construct and rebuild blocks (build speed 0.5 at tier 1 up to 4 at tier 10, more for the Ascendants), and they move
  faster than they walked.

## v14.34.0 - Small and adaptive force projectors, fast junctions, anti-swarm turrets
- **Force Node (1x1) and Compact Force Projector (2x2).** Small shields for a single turret or drill (4.5 and 8 blocks,
  240 and 450 shield) - in the Force Projector's size menu.
- **Adaptive Force Projector (3x3).** Tap it and type the shield radius you want, from 3 to 60 blocks. Power and shield
  strength grow with the area (12-13 blocks matches a Force Projector; 30 blocks holds about 4,200 damage and draws
  ~1,300 power/s). The radius is saved, copied by schematics and remembered for the next one you place.
- **Phase fabric now boosts every Synapse force projector.** The Aegis, Bastion and Citadel Dome never actually used
  their phase boost; now they do.
- **Faster junctions** that keep up with the Synapse conveyors: Hyper Junction (22/s), Arc Junction (32/s) and Quantum
  Junction (60/s). Dragging a Hyper / Arc / Quantum Conveyor across another line places its own junction, and
  "Upgrade all" upgrades junctions too (select a junction, or upgrade conveyors and their junctions follow).
- **Three cheap, long-range turrets for small units:** Picket (2x2, twin guns, 37 blocks - farther than a Ripple),
  Lookout (3x3, salvos of four homing missiles, 45 blocks) and Longwatch (3x3, power, piercing laser bolts, 52 blocks).
  Built from copper, lead, graphite, silicon and a little titanium. Their shots *cull*: +60% armour-piercing damage
  against tier 1-4 units, while bigger units shrug off most of it - great against early waves and swarms, no answer to
  a Reign.
- **Salve line legs fixed.** The medic mechs took strides twice as long as vanilla mechs, flinging their legs far past
  the hull, and the middle tiers' legs were too long. They now walk with vanilla strides and shorter legs (Ascendants
  of the line included).

## v14.33.0 - Siege of the Citadel; the Mono line really flies
- **New attack map: Siege of the Citadel** (800×400, Custom Games). You land in the west and fight east through five
  fortified lines, each one bulkier and better armed than the last: titanium walls, Duos, Hails and Menders at the
  first ridge; thorium and plastanium walls with Lancers, Salvos, Ripples, Cyclones and Fuses next; then Spectres,
  Meltdowns, Foreshadows, Tempests, Pyroclasts, Skybreakers and Immolators behind huge walls and force projectors;
  and finally Cataclysms, Ragnaroks, Longinus, Chronolocks, Event Horizons and Conflagrations behind Warden Walls.
  The Citadel at the far east holds every Ascendant-era turret, Gehenna, Behemoth, Eventide, Requiem, Sanctum Spires
  and Lodestones around three cores.
  - **Capture the outposts.** Between the ridges sit eight enemy outposts (Shard, Foundation, Nucleus, Vanguard cores)
    on rich fields - titanium, thorium, oil, spore moss, cryofluid, magma, slag and charged water. Destroy an outpost's core and it becomes yours - a forward core to
    build from, with the resources around it.
  - **Waves too.** The first wave arrives after 10 minutes, then every 150 seconds, from behind the Citadel (and a naval
    spawn at the river mouth), with every unit line up to wave 300.
  - The enemy's turrets are fed by item, liquid and power sources, so they never run dry - you have to break them.
- **The Mono line really flies now.** Apeiron, Chiliagon and the others had stopped walking in 14.32 but still drew
  the low ground shadow of a walker, so they looked grounded. That leftover is gone; they cast a flyer's shadow and
  read as airborne.

## v14.32.0 - Fewer, better-sized guns; the Mono line flies; end-game Scorches
- **The Mono line flies again.** Chiliagon, Apeiron and the ten Mono Ascendants (Megagon to Infinigon) are flying
  payload carriers again, like Dodeca, Icosa and Myriad - no more eight-legged walkers.
- **Guns sized and counted like vanilla.** Smaller units had too many guns and many guns were far too big for their
  hulls. Now the bigger the unit, the more guns: at most 3 on a tier 1, 7 on a tier 5, 12 on a tier 10, up to 20 on the
  largest Ascendants; the Sniper and Tank lines carry fewer, bigger guns instead. The weakest extra guns were taken off
  73 units (their damage moved onto the guns that stay, so no unit lost firepower), and oversized gun art on 80 guns
  was scaled down to vanilla proportions, with muzzles and animations scaled to match.
- **New end-game flamethrowers - catastrophically large Scorches.** Immolator (5×5), Conflagration (7×7) and Gehenna
  (10×10): they only reach 19 / 25 / 32 blocks, a fraction of the other end-game guns, but anything that close is
  drowned in 3 / 5 / 7 piercing flames of up to 3,000 / 14,000 / 150,000 damage each. A Gehenna took a third off a
  75-million-health tier 20 in five seconds. In the size menu beside the Scorch.
- **Proper names for the big Parallaxes:** Aberration (3×3), Precession (4×4) and Libration (6×6).
- **New art** from the mod's turret and block generators: Requiem, Cataclysm, Ragnarok, Eventide, Bulwark, Behemoth and
  Tempest (with new bases), the Warden Walls (vanilla-style armour plates instead of the flat grid), the Lodestone and
  the Titanium Bridge Conveyor. The Glimmer's sprite is no longer cut off at the sides.
- **Removed:** the Outpost (the Core: Spark does its job and more), the Serum Mender, and the Minis of blocks vanilla
  already has a 1×1 version of - Mini Large Solar Panel, Mini Steam Generator, Mini Rotary and Impulse Pumps.

## v14.31.0 - Bigger Parallaxes, two small cores
- **Huge (3×3), Massive (4×4) and Colossal (6×6) Parallax.** Bigger tractor-beam turrets with new art: they reach 45 /
  60 / 85 blocks (the Parallax reaches 30), pull air units in with about 2.5× / 5× / 14× the force and burn what they
  hold far harder. In the size menu beside the Parallax; each is researched from the one before.
- **Core: Spark (1×1) and Core: Kernel (2×2).** Real cores you can build anywhere and deconstruct again: they store items
  for your team (300 / 1,500 of each), you can respawn at them, and they add 2 / 4 to the unit cap. A Kernel can be
  placed over a Spark to upgrade it. Both are in the size menu with the other cores (researched from the Shard).
- **Two new builder units:** the **Flicker** (from a Spark) - a small drone that mines copper, lead, sand and scrap and
  builds slowly - and the **Glimmer** (from a Kernel), sturdier, whose twin bolts also patch up your blocks.
- Art from the same generators as the rest of the mod's units, turrets and cores.

## v14.30.0 - Mini turrets removed
- The 14 Mini turrets (Scatter through Meltdown) are gone: the small vanilla turrets already fill that role (a Duo is
  basically a small Salvo). Mini turrets already built in a save disappear when it loads. The 28 Mini factories,
  drills, extractors, pumps and generators stay.

## v14.29.0 - Outpost fix
- **Outposts no longer look like items are flowing through them.** An Outpost used to share your core's item list
  directly, so hovering over it showed your core's whole income per second (everything your drills and factories send
  to the core), as if those items were passing through the Outpost. Nothing was actually moving, but it read that way.
  It now keeps its own copy of the core's stock, refreshed every frame: hovering shows the core's item counts with no
  "/sec" rates, and unloaders still take straight from the core.

## v14.28.0 - Bigger Synapse factories
- **Every Synapse factory now comes in three sizes**, like the vanilla factories: the original, an **Industrial** size
  (twice as wide, up to 8×8) and a **Titanic** size (four times as wide, up to 12×12). Pick them from the size menu when
  the factory is selected; both are researched from the original.
  - Identitum Forge, Magma Forge, Wreck Recaster (3×3 -> 6×6 -> 12×12), Collapse Chamber (4×4 -> 8×8 -> 12×12), Titan
    Core Synthesiser (5×5 -> 8×8 -> 12×12), Isotope Centrifuge (3×3 -> 6×6 -> 12×12), and the 2×2 Blood Centrifuge,
    Charge Condenser, Culture Vat, Pus Distiller and Serum Mixer (-> 4×4 -> 8×8).
- Same terms as the vanilla Industrial / Titanic factories, scaled by area: an Industrial size takes 4× the input of a
  3×3 for 5× the output; a Titanic 12×12 takes 16× the input for 56× the output on three-quarters of the power per
  input. The Isotope and Blood Centrifuges roll their results as before, just many more times per second.
- The Magma Forge's sizes still run faster on hot rock, and a bigger one covers more of it.

## v14.27.0 - Outposts are no longer cores
- **The Outpost is now a single 3×3 block that shows your core's items anywhere on the map.** Place unloaders against
  it to take core items out far from your core (one unloader per item, like on a core). It is no longer a core: it holds
  nothing itself, adds no storage or unit cap, nothing can be put into it, and you can't respawn at it. It's in the
  Distribution menu, still drawn with the Shard's darker hull, and costs 250 copper, 200 lead and 60 silicon.
- Only one size is left: the Foundation to Apotheosis outposts are gone. Outposts already built in your saves become
  the new Outpost; the bigger ones disappear when the save loads.
- Destroying or removing an Outpost never touches your core's stock.

## v14.26.0 - Mini blocks: 1x1 factories, drills and turrets
- **42 Mini blocks**: 1×1 versions of the multi-tile Serpulo blocks, built from **copper and lead only** and researched
  from the full-size block. Each one appears in the build menu in its block's place; the full size (and the bigger
  Synapse sizes) are in the size menu beside it.
  - Factories: Graphite Press, Silicon Smelter, Kiln, Plastanium Compressor, Phase Weaver, Surge Smelter, Cryofluid
    Mixer, Pyratite Mixer, Blast Mixer, Separator, Disassembler, Spore Press, Coal Centrifuge, Multi-Press, Silicon Crucible.
  - Drills and extractors: Mechanical, Pneumatic, Laser and Airblast Drills, Water Extractor, Cultivator, Oil
    Extractor, Rotary and Impulse Pumps.
  - Power: Steam Generator, Differential Generator, RTG Generator, Large Solar Panel.
  - Turrets: Scatter, Wave, Lancer, Parallax, Swarmer, Salvo, Segment, Tsunami, Fuse, Ripple, Cyclone, Foreshadow,
    Spectre, Meltdown.
- **Same output per tile as the full block.** A Mini works at 1/(size×size) of the full block's rate with 1/(size×size)
  of its power and liquids (a Mini Silicon Smelter makes a quarter as much on a quarter of the power); Mini turrets
  keep their range and damage but fire size×size times slower; Mini drills and pumps cover one tile at the same
  speed per tile.
- Minis use the full block's own art at one-tile scale, so their animations, glows and turret recoil all show.

## v14.25.0 - More wall sizes
- **Every wall family has more sizes.** Pick them from the size menu on the left when a wall is selected (number keys
  1-9 work too; big families show in two columns).
  - Copper, titanium, plastanium, thorium, phase, surge and Identitum walls: 1×1, 2×2, Huge 3×3, **Massive 4×4**,
    **Giant 5×5**, Colossal 6×6, **Mammoth 8×8**, **Gargantuan 10×10** and Titanic 12×12.
  - Beryllium, tungsten, reinforced surge and carbide walls (Erekir): 1×1, 2×2, Huge 3×3, **Massive 4×4**, **Giant 5×5**,
    **Colossal 6×6** and **Mammoth 8×8**.
  - Warden Walls: **Warden Block 1×1**, 2×2, **Medium 3×3**, Large 4×4, **Great 5×5**, Huge 6×6 and **Colossal 8×8**, each
    with ablative plating scaled to its size (1.6% a hit and 7% a second for the 1×1 down to 0.3% and 3.5% for the 8×8).
- Health, armour and cost per tile sit between the neighbouring sizes, and each new size keeps its material's special
  traits (plastanium absorbs lasers, phase deflects, surge throws lightning). The even sizes line up with the smaller
  walls: a Massive wall is two Large walls wide, a Mammoth wall two Massive walls.
- Research: each size now unlocks the next one up (Huge -> Massive -> Giant -> Colossal -> Mammoth -> Gargantuan ->
  Titanic). Sizes you had already researched stay unlocked.

## v14.24.0 - Test Arena removed
- The Test Arena is gone: no pause-menu button, no `Synapse.arena()` / `Synapse.arenaEnd()` console commands. A map you
  ran an arena on keeps the free power and ammo it switched on for your team (that setting is saved with the map's
  rules) - turn "cheat" off for the team in the map's custom rules, or keep using it as a sandbox.

## v14.23.0 - Bug hunt: every weapon fires, units keep their distance
- **Medic and Factory lines could not shoot.** All 20 tiers of both lines and every one of their Ascendants inherited
  "never target air / ground" from their healer and builder bases, so their combat fits and signature weapons never
  fired. 52 units fixed. Medics now also aim their guns at foes while they heal.
- **Units no longer walk into point-blank range because of one short side weapon.** The game moves a unit to the reach
  of its *shortest* weapon, so an 8-tile lightning lance, a mine dropper or a zero-range animation weapon (Paramount's
  maw, the Warhammer's winch) dragged the whole unit into melee. Short side weapons now fire at whatever comes close
  while the unit holds off at the reach of its main guns. 32 units affected, among them Paramount (melee -> 44 tiles),
  Autarch, Despot, the Arachne and Nudibranch Ascendants, the Arcnode polygons, Tethys and the Pestis plague line.
  Bombers still dive on their targets.
- **Off-centre fixed guns hit again.** Guns that cannot turn, mounted far out on big hulls (Kelvin's and Ymir's glacier
  lances, the Phoenix line's strafing guns, the Ziz and Fenghuang rocket racks, howitzers on the Dagger Ascendants), only
  fired at targets almost dead ahead *from the gun*, and their shots passed the target by the gun's offset. Their firing
  cone now covers the offset and their shells home in slightly. 26 guns on 24 units; the gun sprites do not turn.
- Big fights: watched bullets (the ones scripts react to) could set off their effect twice once more than 4096 had been
  fired; fixed.
- New test tools behind this release (for development): a fire test that spawns all 305 modded units against dummies
  and reports every weapon that never fires or never lands a hit, and a static lint run on every build.

## v14.22.0 - A signature weapon for every modded unit
- **All 305 modded units** (every tier of the modded lines, tiers 6-10 of the vanilla lines, all 170 Ascendants) carry one
  extra weapon that no other unit has. Each is one of 16 deliveries (lance, repeater, cannon, rocket pod, mortar, flak,
  railgun, arc caster, siphon, shredder, orb projector, wave driver, beam, sprayer, minelayer, swarm rack) with one of
  25 twists (splintering, cluster bomblets, minefields, seeker darts, spiral sprays, chain lightning, gravity pull,
  ramming knockback, frost, fire, melting, shock, blight, tar slicks, slag pools, cryo pools, mending allies, armour
  breaching, repair jamming, draining, phasing through walls, surging speed, echo shots, charged blasts, quakes) and a
  firing pattern (burst, twin helix, serpent, fan, twin, halo, volley) - no delivery and twist pair is used twice.
- Each unit's database entry names its signature and what makes it special. Some examples:
  - Warlord: Burst Gravity Rocket Pod - drags whatever it hits toward the shooter.
  - Omnarch: Burst Ramming Orb Projector - hurls targets back.
  - Kelvin: Burst Cryo Minelayer - leaves pools of cryofluid.
  - Apotheon: Burst Spiral Swarm Rack - sprays a ring of shards as it flies.
  - Sunheart: Burst Chaining Swarm Rack - arcs lightning into nearby foes.
  - Garuda: Twin Slag Minelayer - leaves pools of molten slag.
- A signature is worth about 15% of the unit's own firepower, reaches as far as its other guns and sits on its hull in
  its line's colours.
- Fragments from direct-fire shots now burst forward in a cone instead of a full circle (half used to fly back over the
  shooter).

## v14.21.0 - Test Arena
- Added an in-game Test Arena (removed again in 14.24.0).

## v14.20.0 - Holding the line against tier 20s
Tested in fights where the Ascendants shoot back (blocks at normal health). Before this update a tier-20's single shot
was bigger than any turret's whole health: a battery of the new turrets was wiped in 15 seconds having taken 9% off it.
- **Ablative plating**: no single hit can take more than a set share of a plated block's maximum health, and it can lose
  no more than a set share a second however many hits land (a tier 20 lands hundreds a second). Small hits still do
  full damage.
- **Warden Wall** (2x2, 4x4, 6x6): Neutronium-plated walls - at most 1% / 0.6% / 0.4% a hit and 6% / 5% / 4% a second.
  They absorb lasers. In the size picker as one family.
- **Lodestone** (4x4): a decoy beacon the enemy targets before any turret in reach; at most 0.3% a hit, 4% a second.
- **Sanctum Spire** (5x5): mends every block within 40 blocks by 12% of its health every 4 seconds (the top of the
  mender family); phase fabric boosts it.
- The **Deicide, Sunspear, Worldsplitter, Swarmbane and Aegis Array** now have five times the health and plating
  (4% a hit, 12% a second).
- Test results (2 Deicide, 2 Sunspear, 1 Worldsplitter, 2 Swarmbane, 1 Aegis Array):
  - turrets alone vs one tier-20 Omnarch: the turrets fall within a minute; the Omnarch is left at about a third;
  - with a Sanctum Spire, 14 Large Warden Walls and 2 Lodestones: the Omnarch dies in about 50 seconds (both Lodestones
    and 3 walls lost); two tier 20s (Omnarch and the flying Nihil) die in about 80 seconds; three tier 20s break the
    line after two of them fall.

## v14.19.0 - Faster in big fights, a smaller download
- **Download 28% smaller** (25.5 MB -> 18.4 MB): every sprite is now stored as an indexed PNG - the same pixels, checked
  one by one on all 9,024 sprites, in about a third fewer bytes.
- **Big battles run faster**: in the stress test (every Synapse unit on both teams at once) the server now gets through
  about 14 updates a second instead of 9, and the scripts' share per update dropped by about a third.
  - Every bullet hit used to run through all the mod's damage handlers; now each handler only hears the hits it cares
    about (by owner, target type, team or bullet type), and the per-type lookups are cached. The hub went from 37 to about
    12 microseconds a hit.
  - Trait shields are looked up by team instead of scanning every live effect on every hit.
  - Standing walkers no longer run the footstep checks; the bullet-hook scan and the call-down timers do less work.
- Hidden drone damage statuses got icons (nothing looks for a missing texture any more).

## v14.18.0 - Turrets for the Ascendant era
- **Deicide** (7x7): a twin-rail lance that reaches 225 blocks and ignores armour - every unit in its line loses 3% of
  its maximum health (1.5% with Neutronium). Five seconds between shots.
- **Sunspear** (6x6): a focusing dish that holds a beam of starlight on the strongest enemy for five seconds, then
  cools for five: 1.8% of maximum health a second to every unit in the beam, air or ground.
- **Worldsplitter** (6x6): a 275-block siege mortar for walking and sailing giants - a huge blast, then a crown of 24
  shards that each take 0.15% of a unit's maximum health (a giant's hull catches most of them).
- **Swarmbane** (4x4): quad flak for swarms, air or ground; every hit on a drone or nano mote strips a tenth of its
  health.
- **Aegis Array** (5x5): point defence that shoots down enemy shots and intercepts call-down strikes - lightning,
  missile salvos, barrages, orbital lasers, meteors, ice rain - aimed inside its 60-block dome, one every three seconds.
- All five outrange the Ascendants' weapons or sit behind those that do, and barely scratch buildings. A full battery
  takes about a quarter of a tier-20's health in 25 seconds in tests.

## v14.17.0 - Ascendant Cinder and Factory lines (all 17 lines redesigned); turn speed and holds by size; themed call-downs; waves
- **Cinder line** (forge walkers): Brimstone..Hellforge grow the Vulcan's forge mech with smokestacks and crucibles;
  Magmaheart..Supervolcano are Caldera Walkers - volcanic cones with a lava lake and glowing fissures; Surtr..Coreburn
  are Foundry Colossi with twin blast furnaces and ingot conveyors; Sunheart is the Star Forge, a ring of furnaces round a
  captive sun. Flamers, slag mortars, magma cannons, ember swarms, lava geysers, crucible pours, the pyroclast bombard,
  fissure and meltdown rays, the eruption cannon, the Forge Hammer and Sunflare.
- **Factory line** (walking factories): Architect..Forgemother grow the Demiurge's assembly hall; Primarch..Starsmith are
  Assembly Cathedrals with a lit floor and spanning gantries; Omnifex..Firstcause are Fabricator Wheels of six bays;
  Ain Soph is the World Foundry. Rivet guns, welding and cutting lasers, nail flak, crane drops, press hammers, drone
  hives, the forge cannon, smelter spray, the assembly beam and the Prime Mover. Their legs are laid out round the new
  bodies and drawn at full thickness.
- **Every line now has its own Ascendant designs.**
- **Turn speed and payload hold follow size**: every Ascendant used to turn exactly like its tier-10 base (the big
  helicopters spun like small gunships) and kept a tier-10-sized hold. Turn speed now falls with size by unit kind, and
  payload units carry blocks and units in proportion to their size (up to 16x16).
- **Call-downs kept to the units they fit**: orbital lasers, orbital spears and meteors-from-space belong to the Orbital
  line, ice rain to Frost, poison to Miasma and the Crawler/Retusa stingers, meteors and fire walls to Cinder, rail strikes
  to the snipers, lightning to Nova and the hovercraft, missiles, barrages and cluster bombs to the gun lines, and so on.
- **Waves**: units that are missing from a map's spawn list (new lines, or the Ascendant addon switched on after the map
  was started) are now added to it, not only on maps with no Synapse units yet.

## v14.16.0 - Ascendant Orbital, Frost and Medic lines; legs fixed; turrets over the armour shine; 15 call-down attacks
- **Orbital line** (walking uplink stations): Exosphere..Oortcloud grow the Empyrean's organ-pipe uplink cathedral;
  Kuiper..Galaxy are Ring Stations with spoke arms and sensor pods; Supercluster..Multiverse are Orreries of gimbal rings
  and planet spheres; Omniverse is the Dyson Lattice round a captive star. Ion repeaters, uplink marker lasers, graviton
  orbs, comet rockets, pulsar arcs, ion lances, starfall mortars, meteor swarms, the event-horizon cannon, solar wind,
  nova bursts and the Big Crunch.
- **Frost line** (ice warships): Hoarfrost..Icecap grow the Absolute Zero's trimaran; Cryostasis..Polarnight are
  Icebreakers behind a ridged ram prow; Niflheim..Ymir are terraced Glacier Citadels; Kelvin is the Absolute, a six-armed
  snowflake fortress. Frost cannons, ice shards, hail, glacier torpedoes, cryo lances, shard storms, frostbite missiles,
  blizzards, the shatter cannon, permafrost mines, the Avalanche and Absolute Zero.
- **Medic line** (walking field hospitals): Arcadia..Eden grow the Elysium's wings; Halcyon..Paradiso are Sanctuary
  Walkers with a mending dome and surgical crane arms; Nirvana..Utopia are petal-ringed Garden Arks; Apotheon is the
  Rose Window. Mending bolts, repair beams, lancets, purge orbs, triage lasers, healing mortars, defibrillator arcs, the
  cauterizer, seraph lances, vaccine darts, the resurrection pulse and Apotheosis - their shots heal friends and hurt foes.
- **Legs fixed**: the camera-centring of v14.15 shifted spider units' planted feet with the body, so their legs swung
  round with the unit. Leg units are now centred in their sprite instead; feet stay planted.
- **Armour shine under the turrets**: the armour-plate shine no longer paints over a unit's guns.
- **Every unit its own call-downs**: eight new kinds - chain lightning that leaps between enemies, shockwaves that hurl
  units back, gravity wells that drag them together, minefields, walls of fire, rows of orbital spears, cluster bombs
  and rail strikes - join lightning, missiles, barrages, orbital lasers, meteors, ice rain and poison clouds. Each line
  has a pool of seven and each unit takes its own rotation of it, so neighbouring tiers never share the same set.

## v14.15.0 - Drones, sky strikes, far longer range, units centred
- **Drones**: support units of tier 8+ and the support Ascendants keep a cloud of nano motes that circle them and mend
  nearby allies with beams: the Lumen Mote (Nova line, overclocks), Prism Mote (Mono, recharges shields), Coral Mote
  (Retusa, hardens armour) and Suture Mote (medics, twin beams). Assault units launch attack drones unique to their line:
  Hound (Dagger, twin cannons), Skitter (Crawler, dives and bursts), Talon (Flare, homing missiles), Barracuda (Risso,
  torpedoes), Rivet (tanks, mortar), Squall (hovercraft, lightning), Hornet (helicopters, gun and rockets), Gnat (Miasma,
  choking gas), Watcher (snipers, rail shot), Sputnik (orbital, bolts), Frostling (frost, freezing splinters) and
  Cinderling (Cinder, flamethrower). One drone at tier 8, up to six at tier 20; their health and damage scale with the
  owner. They fight near their owner, come back when nothing is in reach, die shortly after it, and do not count toward
  the unit cap.
- **Call-down attacks** for tiers 9-10 (one) and the Ascendants (one to four, growing each tier): lightning bolts from
  the sky, missile salvos from high above, artillery barrages, orbital lasers, meteors that leave fire, ice-spear rain
  that chills, and poison clouds. Each line has its own mix.
- **Far more range**: every weapon of the tier 6-10 units reaches 1.6x further and the Ascendants' 2x or more (with a
  floor tied to the unit's size, so a giant's guns always outreach its hull by a wide margin).
- **Camera centred**: most Ascendant sprites sat off their unit's true centre (up to ten tiles), so the camera, hitbox
  and halo were off the visible unit. Every Ascendant is now drawn centred on its position, weapons and rotors with it.
- **Floating weapons attached**: 101 weapons that hung in the air beside their unit were moved onto the hull.
- **Armour-plate shine fixed**: units with the armour-plate ability painted a half-size copy of themselves inside
  their body while shooting; the shine now covers the whole unit.
- **More weapon variety**: tier 8-10 weapons gained a second effect, and every Ascendant weapon gained a firing pattern
  on bursts plus two effects (homing, shrapnel spray in flight, blast splash, EMP that tears shields, heal suppression,
  piercing, fragmenting, chain sparks), dps kept the same.

## v14.14.0 - Ascendant Helicopter, Miasma and Sniper lines; weapon variety everywhere; thrusters fixed
- **Helicopter line**: Garuda..Phoenix are tandem Simurgh gunships; Thunderbird..Fenghuang tiltrotor gunships;
  Ziz and Caladrius four-rotor Sky Fortresses; Alicanto the Firebird, a ring hull with four rotors. Every tier has a
  new fit - spinning miniguns, rocket pods, hellfires, door guns, twin miniguns, rotary cannons, cluster racks,
  strafing runs and the Sunfire - plus door-gunner batteries.
- **Miasma line**: Pestilence..Extinction are plague airframes; Murrain..Necrosis bloated gas bags; Sepsis and
  Blightfall swinging Censers; Dirge the Rot Leviathan. Gas clouds that choke, infect, rust, corrode and wither, with
  vent batteries.
- **Sniper line**: Parallax..Parsec are tracked Meridian gun platforms; Azimuth..Vantage Observatories; Panopticon and
  Sightline Railbeds; Lightyear the Starsight. Long rifles, ricochet and seeker rounds, coilguns, flechettes, a rail
  lance and the Lightyear beam, with carbine batteries.
- **Miniguns**: every rotary gun on the new lines uses the spinning-barrel minigun animation, with spin-up.
- **More weapon variety on every modded unit**, including the ones not redesigned yet: burst weapons fire in helix,
  snaking, fanned or alternating patterns, and every damaging weapon gained one effect from its line's theme
  (fragmenting shells, chain sparks, piercing, knockback, incendiary, chill, weaving shots, tracer trails) - never the
  same effect twice on one unit, damage rebalanced so dps stays the same. Weapons without a status got their line's
  signature status.
- **Thrusters**: flying units whose engine had no twin on the other side got it; thrusters floating off the hull were
  moved onto the rear edge; default engine glows placed at the hull's tail.
- **Leaner**: tank treads of the Ascendants are stored at half size, weapon bases/feet/joints trimmed - the atlas is
  ~274 M px (down from ~289 M) even with three more full-detail lines.
- **Faster**: all damage listeners now share one hub, and trait damage bonuses are pooled per unit and applied once
  per frame instead of on every hit.

## v14.13.0 - Ascendant Retusa, Tank and Hover lines; no floating parts; leaner sprites
- **No floating weapon parts**: every animated weapon part in the mod (barrels, breeches, prongs, plates, lids, fins)
  was checked at the end of its travel; 176 slid off their weapon and now stop while still seated on it, and
  over-wide swings are capped.
- **Floating unit parts trail behind**: pieces of an Ascendant body that are not attached to the hull (tentacle
  tips, outrigger fans, nodes, coral) are now separate pieces that lag slightly behind the unit as it moves and bob
  a little.
- **Leaner sprite storage**: weapon part sprites are cropped to their pixels, weapon sprites trimmed, Ascendant
  team-colour layers cropped and drawn at an offset - about 26 M pixels saved, so three more full-detail lines fit
  while the mod got smaller (~289 M px, down from ~292 M).
- **Retusa line** (living support ships): Flabellina..Jorunna grow out of the Thalassa; Tritonia..Melibe are
  Nudibranchs lined with armoured cerata and horned rhinophores; Armina..Hypselodoris are Reef Dancers with a ruffled
  mantle skirt and a feathered gill plume; Oceanus is the Living Reef. Weapons: healing torpedoes, repair beams,
  nematocyst darts, ink mortars, mines, mender orbs, cerata volleys, bioelectric arcs, leech torpedoes, the abyssal
  healing pulse, plume barrages, coral spikes, the Tidal beam and Genesis Bloom. They now fight instead of only
  escorting.
- **Tank line**: Titanomach..Earthshaker grow out of the Armageddon; Doomsday..Apocalypse are Land Dreadnoughts
  with sponsons over the treads; Ruination..Endbringer are Siege Engines carrying a colossal mortar barbette;
  Finality is the Tread Citadel. Weapons: armour-piercing cannons (ground only), coax guns, smoke mortars, hull
  missiles, flak, twin AP turrets, sponson guns, howitzers, thermite rockets, the shatter cannon, siege mortars, the
  Railbreaker, napalm, the Earthquake shell and the Last Word.
- **Hover line** (storm raiders, double damage to buildings): Cyclone..Monsoon grow out of the Hurricane;
  Derecho..Tornado are catamaran Skimmers with great ducted fans; Supercell..Jet Stream are Storm Lancers with fan
  pods on swept booms; Stormlord is the Eye of the Storm. Weapons: arc guns, shock rockets, the gust cannon,
  demolition charges, lightning cannons, squall rockets, ball lightning, the tornado orb, thunder lances, storm
  rockets, hail mortars, Thunderstrike and the Eye.

## v14.12.0 - Ascendant Flare, Mono and Risso lines; more guns; health display fixed
- **Health display**: the unit info panel tops out near 2.1 million and showed "2147467.2" for every bigger unit.
  The real health was always correct; the panel now shows it (e.g. Omnarch: 75.00M).
- **More weapons**: every redesigned Ascendant now also carries a secondary battery of light turrets - two at tier
  11, rising to eight at tier 20 - on top of its tier's weapon fit (Dagger, Nova and Crawler lines redone with them).
- **Flare line** (air superiority): Penumbra..Nadir grow out of the Oblivion; Zodiac..Nightfall are Raptors - twin
  fuselages, forward-swept wings, canards and twin tails; Voidwing..Eternight are Void Mantas - a vast curved flying
  wing with horns, hangar doors and a row of engines; Nihil is the Halo Wing, a ring wing round a central spire.
  Weapons: dogfight cannons, swarm missiles, carpet bombs, flak that bursts in the air, autocannon pods, homing
  racks, cluster bombs, Starfall rockets, a drone bay launching Horizons, rotary guns, missile barrages, heavy bombs,
  an EMP lance, napalm, the Eclipse beam and the Void bomb.
- **Mono line** (geometric support walkers): Megagon..Teragon grow out of the Apeiron; Petagon..Zettagon are
  Polyhedra - nested hexagons with a node on every vertex; Yottagon..Quettagon are Tesseracts - a square within a
  square; Infinigon is a sixteen-pointed star of rings. Weapons: healing prism lasers, repair beams, crystal shard
  spreads, the lattice beam, facet cannons that heal allies, vertex mines, hexbursts, tesseract lances, fractal shells
  that split twice, arc nodes, the Infinity prism and the Singularity polygon; stronger shields and, from Ronnagon,
  an overclock field.
- **Risso line** (warships): Cetus..Charybdis grow out of the Tiamat; Rahab..Jormungandr are Dreadnoughts with a ram
  bow and stepped tower; Abzu..Nammu are trimaran Leviathan Carriers; Tehom is the Abyssal Ark with eight tentacle
  outriggers. Weapons: naval guns, torpedoes, CIWS, depth-charge mortars, a whirlpool, triple batteries, VLS missiles,
  broadsides, a cruise missile, heavy batteries, a drone catapult launching Zeniths, torpedo spreads, the Tsunami
  cannon, the Abyssal lance and the Maelstrom.
- The redesigned Ascendant sprites are stored at half size and drawn double (same pixel art, a quarter of the
  memory): the mod had grown big enough to fail to load on a default 2 GB Java heap; it fits again.

## v14.11.0 - Ascendant Nova and Crawler lines redesigned
Both lines now have their own body designs (four forms each, nothing shared with the Dagger line) and a different
weapon fit on every tier, like the Dagger line in 14.10.
- **Nova line** (healers and star-engines): Kilonova..Protostar grow out of Genesis (longer prongs, stacked radiator
  fins, reactors); Starforge..White Hole are Stellar Engines - a caged star held by crescent arms with a fan of
  radiator vanes; Cosmogony..First Light are Accretion Engines - a segmented disk with node pods on its rim; Primordium
  is the Crown of the First Sun. Weapons: pulse lasers that heal blocks, repair beams, ion orbs that shock what they
  pass, the solar lance, plasma cannons that heal allies in the blast, corona beams, a gravity well, a flare burst of
  sixteen bolts, star lances, nova shells bursting into laser shrapnel, chain lightning, the Sunbeam and, on the
  Primordium, the Supernova.
- **Crawler line** (now giant walking spiders instead of flyers): Weaver..Widowmaker grow out of the Broodmother;
  Funnel-Web..Arachne are Brood Queens with a swollen egg-sac abdomen and great fangs; Atropos..Clotho are Weaver
  Titans with scythe forelimbs and spinnerets; Moirai is the Spindle of Fate, a three-headed spider carrying a great
  wheel. Weapons: sap tendrils that heal the spider, acid spit, venom darts, egg mortars that hatch crawlers (spirocts
  later), fang lances, web cannons and silk nets that slow, brood pods that hatch atraxes, severing beams, venom
  cluster artillery, measuring threads (chain lightning), the Spindle - a huge spinning blade - and Fate's End.

## v14.10.0 - Ascendant Dagger line, second pass
- Sprites are no longer cut off (every body is drawn on a padded canvas and trimmed afterwards) and are drawn at
  twice the detail: fine pixel art with half-size art pixels, at full resolution.
- Proportions: Warlord..Conqueror are slimmer and closer to Paramount; the Siege Lord, Citadel and Throne are heavier.
- More machinery in every design: reactors with turbine blades, hydraulic pistons, hose bundles, battlements,
  exhaust stacks, sensor masts, armour scales, gun ports and lit seams.
- A different weapon fit on every tier, with animations (recoiling barrels, spinning rotary barrels, sliding mortar
  breeches, rocket racks, opening lids and petals):
  - Warlord: Hammer autocannons, Shrapnel flak (pellets burst into splinters), point defence
  - Overlord: + Rocket racks (8-rocket salvos)
  - Conqueror: + Breaker mortar (incendiary cluster shells that set the ground alight)
  - Sovereign: Siege autocannons on the booms, Breacher flak, Cluster mortars, point defence
  - Emperor: + Thunderbolt launcher (heavy shells that split into five homing sub-shells)
  - Kaiser: + Barrage tubes (curtains of ten shells)
  - Despot: Hellstorm rotary cannons, Sunderer cannons, the Cataclysm rocket battery, Bulwark flak, point defence
  - Pharaoh: + Pyre mortars (shells that leave the ground melting and burning)
  - God-King: + the Godhammer (one colossal shell whose shockwave flattens everything round it)
  - Omnarch: all of it upgraded, plus Judgement hunter missiles
  Every tier out-hits the last (13% over the old tier-10-based weapons at Warlord, rising to 35% at Omnarch).

## v14.9.0 - Ascendant Dagger line redesigned, first Ascendant weapons
- The Ascendant Dagger line now follows the Dominion..Paramount pattern - a form bulks up for a few tiers, then the
  silhouette changes:
  - Warlord, Overlord, Conqueror: Paramount's mech with armour piling on (pauldron rims, greaves, rear plate skirts).
  - Sovereign, Emperor, Kaiser: the Siege Lord - a narrow wedge hull with two great gun booms reaching forward like a
    mantis, layered shoulder pauldrons and a mortar battery on the back.
  - Despot, Pharaoh, God-King: the Citadel - a keep with walls running out to four bastion towers.
  - Omnarch: the Throne - a ring of bastions round a raised throne-keep with a prow and pincer arms.
  The spikes, halos and thruster blocks drawn into the old sprites are gone; the sprites keep full detail at every size.
- New weapons (still punchy guns, no rails):
  - Siege kit (Sovereign, Emperor, Kaiser): Siege Autocannons on the booms (4-round bursts of exploding shells that
    burst into fragments and shove targets back), the Breacher flak shotgun (armour-piercing), Cluster Mortars that
    scatter seven bomblets, and point defence.
  - Citadel kit (Despot, Pharaoh, God-King, Omnarch): Hellstorm rotary autocannons, Sunderer shells that punch through
    buildings and burst into a ring of twelve electrified fragments, the Cataclysm battery (12 homing rockets), the
    Bulwark flak and point defence.
  Each kit out-hits the old weapons of its tier (the first by ~15%, the second by ~30%).
- The other sixteen Ascendant lines get the same treatment next, a few at a time.

## v14.8.0 - New sprites for every Ascendant unit
- All 170 Ascendant units now have their own sprites. Each line is drawn with its own tier 1-10 body design (mechs,
  walkers, spiders, aircraft, polygons, ships, sea slugs, tanks, hovercraft, helicopters, walking factories) and its
  role colour, and grows ascendant parts tier by tier: swept vanes, a halo and crown of spikes, spine chevrons, rear
  thrusters, a glowing core and flank spires. Mech legs and hips, leg joints, tank treads, helicopter airframes and
  walking-factory legs are redrawn to match.
- The Ascendant sprites are stored at half resolution and drawn twice as large (the same chunky pixel art, a quarter
  of the memory); the very largest are drawn up to 4x. Weapons are still the tier-10 ones as placeholders.

## v14.7.0 - Ascendant Dagger line sprites
- The ten Ascendant Dagger-line units (Warlord .. Omnarch) have their own sprites, drawn with the same mech design and
  low-resolution painter as Dominion..Paramount, with the line's orange markers. Each tier grows out of the last:
  swept vanes off the shoulders (one pair at Warlord, up to five), a halo behind the head with a crown of spikes (one
  more per tier), spine chevrons, rear thruster banks from Sovereign, a glowing chest core from Despot, and extra
  shoulder spires and a brow spike on the God-King and Omnarch. They also lose Paramount's Maw plates, which belong to
  Paramount's own body. Weapons are still the tier-10 ones (placeholders), drawn to scale.

## v14.6.1 - Unit order, Synapse units in waves
- The Ascendant units now sit in the unit lists (core database, pickers) right after their line's tier 10, in tier
  order, instead of piling up at the end of each list.
- **Synapse units in waves** (new setting, on by default): the game's wave generator only knows vanilla units, so on
  every map with waves the mod now adds tiers 6-10 of the vanilla lines, every tier of the Synapse lines and, with the
  Ascendant addon on, tiers 11-20. Each tier starts at its own wave (tier 1 at wave 2, tier 6 at 75, tier 10 at 175,
  tier 20 at 475), comes every 2-4 waves with the lines staggered, grows by a unit every 10-30 waves up to a cap,
  and gives way two tiers later; each line's top tier keeps coming. Naval lines only appear on maps with a spawn
  point on water. Maps that already list Synapse units in their waves are left alone.

## v14.6.0 - Ascendant tiers (addon)
- New addon setting **Ascendant tiers** (Synapse settings, off by default, restart to apply). It adds tiers 11-20 to
  all 17 unit lines - 170 new units - each line rising from its tier-10 form: bigger with every tier (up to 1.6x the
  size at tier 20), far tougher and harder-hitting (tier 20 has ~29x the health and ~14x the damage of tier 10, plus
  armour), a little slower, and wearing an ascendant halo whose colour deepens from gold to white with one orbiting
  star per tier above 10. Every unit has its own name, e.g. the Dagger line goes Warlord, Overlord, Conqueror,
  Sovereign, Emperor, Kaiser, Despot, Pharaoh, God-King, Omnarch; the Mono line climbs from Megagon to Infinigon.
- Built at two new gates (Units tab): the **Ascendant Gate** (tiers 11-15, researched from the Apex Warp Gate) and
  the **Zenith Gate** (tiers 16-20). Costs grow from the tier-10 cost and add Titan Cores.
- Ascendant helicopters keep their (bigger) rotors, and Ascendant walking factories walk and build like the Cradle
  line. Unit-specific script effects of the tier-10 units (animated parts, special attacks) are not copied.

## v14.5.0 - Cores back in the build menu, Outposts
- **Fixed: the cores were missing from the build menu.** The size picker grouped every core under the Shard, which the
  game never shows in the build menu, so the Foundation and every upgrade after it were hidden with it. The Foundation
  now shows again; select it to get the size picker with the Nucleus, Vanguard, Monolith, Paragon and Apotheosis.
- **Outposts**: a weak copy of every core - Outpost: Shard, Foundation, Nucleus, Vanguard, Monolith, Paragon and
  Apotheosis (Effect tab, one entry with the size picker). They can be built anywhere, link to your team's storage
  (drop items in, build from them) and you respawn at them, with the same size and builder unit as the core they copy.
  But they have about 8% of its health, no armour, 4% of its storage and an eighth of its unit cap, for a quarter of
  its cost, and they're drawn with a darker hull. They can be deconstructed while you have another core. An outpost
  can't be built over a core, and a core can't be built over an outpost (the upgrade is undone and refunded), so
  real cores still have to grow from your main core.

## v14.4.0 - Conveyor upgrades, vanilla liquid floors
- **Upgrade all conveyors**: select a conveyor or a bridge in the build menu and an "Upgrade all" button appears at
  the bottom of the screen. It queues upgrades of every slower conveyor (or shorter-range / slower bridge) you own to
  the selected one; your builder does the work and pays the cost, the old blocks are refunded like any vanilla
  upgrade. Rotations and bridge links are kept; a bridge whose link would be out of the new bridge's range is left
  alone. It never downgrades. New setting **Auto-upgrade conveyors** (Synapse settings) does this by itself whenever
  you select a faster conveyor or bridge.
- The Guard stance now has a proper name and description in the command bar.
- The Synapse Grid uses the vanilla oil (tar), cryofluid and slag floors; the extra Shallow Oil, Shallow Cryofluid and
  Shallow Slag floors added in 14.3 are removed. (They were separate blocks and never replaced the vanilla floors,
  so Erekir and every other map were not affected.) Charged Shallows and Serum Shallows stay, for the modded liquids.

## v14.3.1 - Missing sprites restored
- Fixed the "oh no" textures on the Warp Gates (all four sizes) and in the build menu: the v14.2 cleanup had deleted
  the factory input/output sprites the game looks up by block size. They are back, and the clean-up tool now knows
  the engine's size-based sprites so it can never remove them again.
- Checked every Synapse unit, block, item, liquid and status in the game client: no icon or drawn texture is missing.

## v14.3.0 - Synapse Grid: a starter ring with every resource

- **Synapse Grid**: the core now sits in a ring of 32 resource squares. Each is 8x8 - the footprint of the biggest
  drill, the Tectonic Drill - and lined with shallow water, on roads you can build over. Every resource is there:
  copper, lead, sand, dark sand, coal, titanium, thorium, scrap; water, oil, cryofluid, slag, Charged Water, Regen
  Serum, Spar ichor and Spar pus; hot rock and magma rock for thermal generators (and the Magma Forge); spore moss
  and ice. The basic ores, oil, slag, cryofluid, magma rock and water have a second square. The outer plots now also
  hold slag, hot rock, magma rock, spore moss and the modded liquids, further out.
- **New floors**: Shallow Oil, Shallow Cryofluid, Shallow Slag, Charged Shallows and Serum Shallows. All of them can
  be pumped and built on (the old shallow oil and cryofluid had gone missing from the mod, leaving holes in the map).

## v14.2.0 - Clean-up and performance

- **Faster scripts.** The Spar behaviour, footstep and trait scripts no longer walk every unit on the map each frame -
  they visit only the units they care about, and most hits skip the trait handler at once. Measured with every modded
  unit fighting on both teams (about 400 units): the mod's scripts went from 490 to about 410 ms of CPU per second.
- **Removed dead weight**: the leftover Amalgamator code (the block was removed in v9.8), the old assembler scripts,
  26 sprites nothing used (old factory arrows, a removed Spar weapon), and a stray notes file in the mod folder.
- **Fixed**: the Tiamat's harpoon pointed at a sprite that did not exist.
- **For modders and testers**: `Dev.prof.start()` / `Dev.prof.report()` in the console time every script handler
  the mod registers (which script, which event, milliseconds per second, microseconds per call).

## v14.1.1 - Walking-factory catalogue fixed

The unit picker of the walking factories listed many units under the wrong tier (tier 6 held tier 7-10 units, tier 7-9
were almost empty). The catalogue grouped units by price, and since v11 prices differ between lines of the same tier.
Tiers now come from each unit's place in its line, every tier lists its 16 units in line order, and the catalogue is
rebuilt after the v11 re-costing, so paid units cost what the warp gates charge.

## v14.1.0 - Neural Guard for new units; walking-factory legs fixed

- **Settings > Synapse > "New friendly units"** has a fourth choice, **Neural Guard**: every unit your factories,
  reconstructors and warp gates make (and units made by other units) starts on a move order with the Guard stance -
  it comes to you, forms up round you and fights at your side.
- **Walking factories' legs**: the front legs no longer snap back and forth. They were set down beyond the leg's
  reach, so every frame the leg was clamped and the foot stepped again. Feet now land well inside the reach, a foot
  only moves while it is lifting (then its landing point is fixed), steps take 9-22 ticks depending on speed, and
  there is no lead when the walker is standing still. Measured in game: a Cradle steps about once every 17 ticks per
  leg at full speed, a Workshop about every 30.

## v14.0.0 - The Guard stance: neural bodyguards

Select units in command mode and pick the new **Guard** stance (shield icon). Guards:

- **follow you** - the nearest player of their team - and keep a ring round you, with more of them in front, where
  you are heading or aiming;
- **fight at your side** - each guard picks a threat within 55 blocks of you and attacks it, but never strays more
  than 34 blocks from you; on the way back to the ring their guns still fire at anything in reach;
- **protect you** - if you drop under 40% health the whole ring pulls in tight and puts itself between you and the
  nearest threat.

Which threat each guard takes on is chosen by a **neural net that learns what keeps you alive**. For every threat it
looks at 12 things (its distance to you and to the guard, its range, firepower, toughness and armour, whether you are
in its reach, whether it is shooting, whether it flies, whether the guard can hit it, how many guards are already on
it, how hurt you are). It is rewarded when its threat dies and punished for every share of your health you lose while
it is busy; it learns to spread guards over several threats through the "already on it" input. The weights are saved
next to the unit brain (config/synapse/guard-brain.json), so your bodyguards get better game after game, on every
map.

Guard works for every armed unit (258 types) and switches off Hold Position, Patrol, Pursue, Ram and Assault.

## v13.0.0 - Paragrim, the Ice Mage, Radiance; thinking factories

**Three new bosses** (boss waves from 100, or the Boss Warp Gate):

- **Paragrim**, the Grim Paragon - a reaper mech with two great scythes and homing soul bolts. Any unit destroyed
  within 60 blocks of it rises half a second later as a **wraith** on the Paragrim's side (same unit, 60% toughness,
  80% damage, ghostly purple) and fades after 30 seconds. At most 24 at once. A swarm only feeds it.
- **Ice Mage** - a hovering frost mage that fights with spells. **Frost Nova** (new freeze sound) hurls a ball of cold
  that bursts into an 11-block field of ice: every unit caught is **entombed** - sealed in ice for good, alive but
  unable to move or fire. Its ultimate is the Absolute Zero pillar, which entombs everything inside. Bosses, the Cinder
  line's fire mechs and anything over 800k health only freeze for a few seconds and break out. Entombed units are
  cleared away 45 seconds later once no camera is on them, so long games do not fill up with statues.
- **Radiance** - a vast flying lantern. Its **field** reaches 120 blocks and never switches off: it does very little
  damage (8 a second to units, 6 to buildings) to every enemy inside, all the time. Everything in the field is a
  target for **missiles called down from orbit** - a red mark, a streak from the sky, then a 9-block blast.

**Thinking factories.** Enemy walking factories (Cradle line, Worldforge) now choose what to build with a neural net
of their own: it weighs the army around them (how much flies, how tough and armoured it is, how big) against each
design it could build, follows every unit it makes, and learns from what that unit destroys. What it learns is saved
next to the unit brain and carries over to every map and save.

**Walk cycle fixed.** The walking factories' legs were rebuilt: longer legs that reach out from the hull, knees that
bend outwards, and steps that keep pace with the body at any speed (a foot left too far behind steps at once, and a
leg can never stretch past its length).

## v12.0.0 - Role colours, the Warhammer, weapons with a point

**Role colours.** Every line now wears the colour of its job as bold markers on a plain vanilla-grey hull, the way the
base game does (the v9.8 hull tints are gone): orange for assault (Dagger, tanks, Flare, Risso, helicopters), green
for support (Nova, Mono, Retusa, medics), purple for the legged sappers, ember for the flame mechs, blue for
hovercraft, cyan for marksmen, pale ice for the frost ships, lime for the plague flyers, violet for the orbital
spotters, gold for the walking factories, crimson for bosses. Lines that are not orange carry two small team-coloured
lights so you can still tell whose they are. Every unit's description now opens with its role, what it is good at
and what it is weak to; the Codex's Unit lines page shows the same.

**The Warhammer** - a new boss (waves from 100, or the Boss Warp Gate). A tracked wrecker with crimson markers that
drags a spiked ball on fifty blocks of chain. The ball and chain are physically simulated: the ball lags behind the
hull, swings wide in turns and keeps rolling when the Warhammer stops. It **throws** the ball at ground targets,
**reels** it back through whatever it flew past, and **whirls** it round itself when enemies crowd in. Whatever the
ball rolls over is hit as hard as the ball is moving - units are thrown aside, buildings lose a fifth of their health
per blow - and it does not tell friend from foe: allied units and walls are crushed too. Aircraft fly over it.

**Weapons with a point.** Positions, sprites and moving parts are unchanged; what the guns do is not.

- **Dagger line**: the tier 8-10 rail cannons are gone. Dominion, Imperator, Autarch and Paramount carry fast, punchy
  autocannons again - heavy shells with knockback and splinters, up to the Paramount's twin-shot dreadnought gun.
- **Tanks**: main guns ignore armour and cannot hit aircraft. The Warden fires an AP dart instead of a rail. The
  Armageddon's main gun kicks the hull backwards and makes it brace.
- **Hovercraft**: raiders - double damage to buildings.
- **Sniper tanks**: quarter damage to buildings, and the hull braces (all but stops) after every shot. The
  Executioner's rounds take 4% of the target's maximum health.
- **Flame mechs**: +50% to buildings; their mortars leave pools of slag.
- **EMP weapons** (Corsair, Icosa, Cachalot): four times the damage to shields.
- **Arachnarch, Broodmother**: needles are sticky acid charges that cling, then burst.
- **Kraken**: tentacle shots drag victims toward it. **Ravager**: napalm leaves a burning oil field.
  **Frost ships**: ice lances shatter into freezing splinters.
- **Overheating** (Titanus's lance, Oblivion's Nihil, Singularity's collapse beam, the flamers of Caldera and Vulcan):
  these fire almost without pause now and hit harder, but every second heats the unit - a gauge shows it. Past 80%
  the hull cooks; at 100% it vents: 3% of its health gone and every weapon offline for 3.5 s. AI units vent at 80%.

The balance pass was rerun over all of this.

**Animations.** Moving weapon pieces and recoil now travel whole art pixels (125 pieces that slid a fraction of one
only smeared); 28 spinning energy halos were removed from guns that fire shells or missiles.

**Developer tools.** A global `Dev` (also `Synapse.dev`) in the console: `Dev.spawn`, `Dev.dummy`, `Dev.put`,
`Dev.wipe`, `Dev.stage`, `Dev.report`, and `Dev.mod.*` for the mod's own modules.

## v11.0.0 - Vanilla-style art, a war economy, giant-killer turrets, a full rebalance

**Every unit redrawn in the game's own style.** Vanilla's sprites are low-resolution pixel art: five flat colours,
chunky shapes, clean 45-degree edges, each "art pixel" four sprite pixels wide. The mod's painter now works the same
way - it draws on that coarse grid and scales up with the same edge-smoothing the game's art has - so the 180-odd
modded units, their weapons, legs, treads, rotors and miniguns finally sit next to a Dagger or a Reign without looking
like they came from another game. Weapon positions and animations are unchanged.

- **The Spar were resprited from scratch**: flat three-tone flesh, chitin and bone on the same grid instead of soft
  lumpy shading. All 41 organisms, their legs, wings and mandibles.
- The **Cinder line** (flame mechs) joins the painter-made lines: mech bodies with ember accents.
- New turrets, crafters and items are drawn in the same style.

**A war economy.** Tiers 6-10 used to cost ever bigger piles of silicon, thorium and plastanium. Now each tier needs one
more material, and each of the five is **earned a different way**:

| Material | Earned by | How |
|---|---|---|
| **Magmatite** (tier 6+) | location | The Magma Forge crawls on cold ground and runs nearly 3x on hot rock, magma or vents. |
| **Warscrap** (tier 7+) | combat | Every enemy machine you destroy sends its wreckage to your core (2 from a Dagger, ~25 from a tier 5, ~180 from a tier 10). The Wreck Recaster makes a slow copy from scrap. |
| **Neutronium** (tier 8+) | luck | The Isotope Centrifuge spins thorium apart; about one batch in seven leaves a pellet. |
| **Singularium** (tier 9+) | power | The Collapse Chamber draws 5,400 power units/s. Volatile: a destroyed store of it explodes. |
| **Titan Core** (tier 10) | bosses | Dropped by bosses (4-9 each) and by one tier-10 wreck in three. The Titan Core Synthesiser builds one at ruinous cost. |

Warp Gate plans for tiers 6-10 and the bosses were re-costed around these (bulk costs went down); the Greater, Apex and
Boss gates need them to build. Tiers 1-5 are unchanged.

**Five turrets against giants**, each with a mechanic no other turret has:

- **Pyroclast** (4x4) - lava mortar: four shells of molten Magmatite that leave burning slag pools. The shells arc over
  force fields and cannot be shot down. Ground only.
- **Skybreaker** (5x5) - twin 85-block flak rails that only shoot aircraft; Warscrap shells burst into piercing shards.
- **Chronolock** (4x4) - locks the strongest enemy in reach in *Stasis* for five seconds. Bosses are immune.
- **Longinus** (5x5) - the giant-killer: a lance that ignores armour and takes **4% of the maximum health** of every
  unit in a 112-block line. Wasted on swarms, unmatched against tier 10, the great Spar and bosses.
- **Event Horizon** (6x6) - throws a singularity: a gravity well drags in every enemy within 24 blocks for six
  seconds, tearing 3.5% of their health a second, then collapses for 5% of their maximum health.

**Rebalanced.**

- Every modded unit's own weapons were measured against a damage target for its tier and role - damage per second
  into a unit of its own tier, *armour included* - and re-tuned to meet it. Mindustry lets only a tenth of a hit
  through when the armour is higher than the damage, which had made the fast small guns of the high tiers nearly
  worthless (a tier-10 helicopter's miniguns did a fifth of their listed damage to another tier 10); those shots were
  raised first. The worst outliers: the Cinder line's flamers did 30-45x their tier's norm and the Warmonger's
  miniguns about 8x; some support and sniper units did a third of theirs.
- Health and armour outliers were pulled into a band for their tier and role (sniper tanks are no longer as tough as
  battle tanks).
- **The Spar's weapons** used to be a bite, an acid glob and a drain. Now: bone-spine volleys (piercing, Bleeding),
  homing spore swarms (Infected), a screech (a cone of sound that leaves enemies Rattled), lectic arcs, needle
  bursts, and bile mortars that leave pools of pus. The Hydra's three heads spit three different things; the
  Bloater finally has a weapon. Ambushers still hit far above their weight.
- Boss wrecks now hold Warscrap, Neutronium and Titan Cores.

The Codex has a new **War economy** page.

## v10.0.0 - The revamp: veterancy, boss encounters, the Codex
- **Veterancy.** A unit earns experience for every unit or building it destroys with its own weapons; tougher victims
  are worth more. Ranks are kept in saves and apply to both sides.
  - Veteran: +8% damage, +8% toughness, +5% fire rate.
  - Elite: +16% / +16% / +10%.
  - Legend: +25% / +25% / +15%, and it repairs 0.4% of its health every second.
  - Ranked units wear gold chevrons; a promotion flashes a gold ring. Missiles and unarmed units never rank up.
- **Boss encounters.**
  - A boss arrives with a title band (name and epithet) and a shockwave.
  - While a boss lives, a large bar at the top shows its health, a marker at the 50% rage point, and turns red once
    it is Enraged. When the next wave brings a boss, the bar area says which one.
  - **Rage pulse:** an enraged boss sends out a shockwave every ten seconds or so while enemies are close. A ring
    closes in on it for a second and a half as a warning. It damages and hurls back every enemy unit near it;
    buildings take 30% of the damage.
  - A dying boss goes up in a long chain of explosions. Destroying an enemy boss salvages a cache of silicon, thorium,
    plastanium, surge alloy and phase fabric straight into your core.
  - Big units (hit size 45+) die with a few secondary explosions.
- **The Synapse Codex**, an in-game guide: every unit line (click a unit for its database page), the bosses, stances
  and commands, production, maps, and a visual page for the neural brains (experience, kills and deaths, what each
  brain likes to do, and its learning curve). Open it from the main menu, the pause menu or Settings > Synapse.
  A short "what's new" window appears the first time a new version runs.
- **Clean-up.**
  - Removed the leftover unit-assembly parts that nothing has used since the assemblers went: Tier Amplifier, Fusion
    Core, Reinforced Frame, Identitum Matrix.
  - The mod's description, this README's guide and several unit descriptions were brought up to date. The mod list
    now shows "Synapse" with a subtitle instead of a cut-off name.
  - Fixed the parser warnings the mod logged at start-up.
- New settings: **Veterancy** and **Boss bar and intros** (both on by default).

## v9.12.0 - Walking factories: the Fabricator line and the Worldforge
- **New line, Cradle → Nursery → Workshop → Atelier → Manufactory → Fabricator → Hatchery → Matriarch → Progenitor → Demiurge:** walking unit factories.
  - They have no weapons and never attack.
  - Each walks on 4 to 8 spider legs, and is much bigger than other units of its tier.
  - Each has a big payload hold for blocks and units: 2×2 blocks on the Cradle up to 9×9 on the Demiurge.
  - The unit being built takes shape in the assembly bay on its back, then walks out behind.
- **What they build:**
  - Each tier builds any unit up to one tier below its own; the Cradle and Nursery build Tier 1.
  - Units cost the same as at a warp gate, paid from your core, and take 1.6× as long. A walker waits for the resources.
  - **Demiurge (T10):** fearsomely expensive to make (6× a normal Tier 10 plus 800 identitum), but it builds any unit up to Tier 10, final tiers included, **for free**.
- **Worldforge (boss):**
  - Builds any unit up to Tier 10 for free, twice as fast as the Demiurge.
  - Its 12×12-block payload hold is the biggest in the mod.
  - Summon it at the Boss Warp Gate. It also joins the boss waves and rages at half health like the other bosses.
- **Choosing what they build:** select walkers in command mode, or control one, and a panel at the top of the screen shows what they're building and its progress. **Choose** opens every unit they can make, grouped by tier, with costs in the tooltips. **Stop** clears the choice. The choice is saved with the unit.
- **Where they come from:** the Cradle is built at a Ground Factory, T2–T5 at the reconstructors, and every tier at the warp gates. The Worldforge comes from the Boss Warp Gate.
- **Enemy walkers** pick their own designs, build at half speed, stay back from the fighting and respect the unit cap.

## v9.11.0 - Produce stance
- **New unit stance: Produce.** It is available on the 26 unit types that have a weapon that makes units: drone pods, missile and warhead launchers (those missiles are units) and the Broodmother's egg launcher. A unit set to Produce:
  - stays where it is;
  - keeps firing those weapons at their normal reload, whether or not anything is in range;
  - aims at the nearest enemy within the weapon's range if there is one, or straight ahead if not.

  Its other weapons keep working as usual. Move orders are ignored while Produce is on. Produce switches off Assault, Patrol, Pursue Target and Ram.

## v9.10.0 - Assault stance
- **New unit stance: Assault.** It sits in the command panel next to Hold Fire, Patrol, Pursue Target and Ram, for every unit with weapons. A unit set to Assault never sits idle:
  - it goes for the nearest enemy it can hit, unit or building, however far away;
  - when that target dies it picks the next one;
  - when nothing is left in sight it marches on the nearest enemy core;
  - if something much closer shows up on the way, it switches to that.

  Move orders are ignored while Assault is on. Pick another stance or Cancel Orders to take control back. Assault switches off Hold Fire, Hold Position, Patrol, Pursue Target and Ram, and picking any of those switches Assault off.

## v9.9.2 - Crash fix
- **Fixed a crash when a warp gate was holding a finished unit at the unit cap.** The "Unit cap reached" label used a game function that doesn't exist on every build, and the game crashed. The label is now drawn by the mod itself above the gate.
- The Ascendant's and the Spar level markers' drawing code is now guarded too, so an error there can't crash the game.

## v9.9.1 - Helicopter miniguns wind up; heavy lifters
- **More miniguns on the top tiers:** T1–T5 have one minigun. The last five tiers add one each: Gyrfalcon 2, Condor 3, Lammergeier 4, Roc 5, Simurgh 6. The extra guns sit as chin pairs, door guns and rear sponson guns.
- **Spin-up:** the last five tiers' miniguns wind up the longer they keep firing, and their barrels visibly spin faster and faster.
  - Gyrfalcon: up to 2x its fire rate after 6 seconds
  - Simurgh: up to 8x after 14 seconds of sustained fire, roughly 240 rounds a second per gun

  The spread widens as they wind up, and the guns run back down about 3 seconds after they stop firing.
- **Payloads:** the Roc and Simurgh can pick up and carry blocks and units like a Quad (about 5×5 and 7×7 blocks).

## v9.9.0 - The strike line are helicopters
- **Kestrel through Simurgh are now helicopters.** They have new airframes drawn in the same style as the rest of the art:
  - T1–T3: scout helicopters with skids and a tail rotor
  - T4–T6: attack helicopters with stub wings
  - T7–T8: heavy gunships with four pylons
  - T9–T10: twin-rotor heavy helicopters

  The main rotors and tail rotors spin over the hull. They fly low, and they hover and face their targets instead of circling like jets. Health, armour, speed and size are unchanged.
- **Miniguns:** every helicopter has a chin minigun that fires 30 rounds a second, with real spinning barrels and muzzles that glow when hot. From T5 there are two.
- **Rockets and missiles:** salvos of homing rockets from T2, and heavy homing missile pods from T7. The big helicopters keep their point-defence lasers.
- **Rotor blades:** everything under a rotor disc gets shredded, including enemy units in the air and on the ground, and buildings at half rate. The helicopter takes a quarter of that damage itself, and its rotor disc glows red while grinding. A helicopter above 45% health now and then dives onto the nearest enemy to grind it with its blades.
- **Airstrikes from T4:** the helicopter marks a ground target with a red flare, then bombers sweep in and drop a line of bombs across it. There is one bomber at T4–T5, two at T6–T7, three at T8–T9 and four on the Simurgh.
- The old jet abilities (afterburner, EMP burst, carpet bombing, orbital spears) and weapons (rails, lances, glaive, harpoon, drone bays) are gone from this line.

## v9.8.0 - Boss rage, Amalgam as a boss, single-barrel guns, line colours
- **Bosses rage at half health.** The first time the Warmonger, Harbinger, Amalgam or Gulpo drops to 50% health it bursts, with a flash, shockwave rings, explosions all round its hull and a heavy quake. It is then Enraged for the rest of its life: +20% damage, +20% fire rate, +15% speed, and it takes less damage.
- **The Amalgam is a boss.**
  - Summon it at the Boss Warp Gate for 30k silicon, 15k thorium, 12k plastanium, 9k surge alloy, 7k phase fabric and 1.5k identitum (10 minutes).
  - It joins the boss waves after the Warmonger and the Harbinger.
- **Removed:** the Amalgamator and the Ground, Air and Naval Assemblers. Blocks that were researched from them now come from the Tetrative Reconstructor.
- **Autarch:** its four Judgement launchers now sit on the round mounts of its body.
- **One barrel per one-shot gun.** Weapons that fire one projectile at a time no longer use sprites with twin barrels, gatling bundles or tube racks. That redrew 98 guns.
- **Every gun is in the same style.** Guns that still had older art (129 in all, counting those 98) were redrawn with the v2.5 weapon generator. Animations, positions and stats are unchanged.
- **The Harbinger** is redrawn with the same generator, as a walker in the Nova line's style.
- **Line colours** are worked into the hull plates, and team-colour accents stay:
  - Rime, Spotter and Skiff lines: light blue
  - Mote line: light green
  - Pinpoint line: deep purple

## v9.7.1 - Stacked weapons fixed, Paramount's side guns back, newer lines redrawn
- **Fix: stacked duplicate weapons.** The v9.6.3 weapon restore copied positions by weapon name, so units with several weapons of the same name had them all piled on one spot.
  - Affected units: Autarch (its second pair of Judgement launchers), Broodmother, Cachalot, Genesis, Hypernova, Kraken, Nephilos, Nyxarach, Singularity and Tethys.
  - Every weapon is back in its own place.
- **Paramount's big side guns are back.** The v9.7.0 shrink had also shrunk the Skewer and Inferno and pulled them inward. Paramount now keeps its v9 layout, with the side guns hanging off its flanks, scaled with its hitbox. Its body is 1120 px wide, against Autarch's 880.
- **Redrawn in the same style as the older lines,** using the generator from the v2.5 art:
  - the Mote line (flying)
  - the Spotter line (sniper tanks)
  - the Pinpoint line (orbital walkers)
  - the Rime line (frost ships)
  - the Salve line (medic mechs)

  Each line has its own accent colour, and team colours are kept. Their weapons are redrawn too, and every weapon keeps its current animation, position and stats.

## v9.7.0 - Whole weapons, new miniguns, smaller Paramount, Warmonger redrawn
- **Fix: weapon pieces were missing or hidden.**
  - Many v2.5.0 weapon sprites had holes where their old animated pieces (gatling barrels, breeches, fins, armour plates, hatches) used to be drawn. Those pieces are back, and any piece that animates now uses art that matches its weapon.
  - The Autarch, Imperator and Paramount howitzers (the guns with the heavy tank-style muzzle blast), the Dominion breaker, the Hegemon gatling, the Magnetar lance and the Nephilos spinneret were drawn underneath the body and were almost invisible. They now sit on top.
- **New miniguns** for every unit with a spinning-barrel gun. Each has a new housing and real round barrels with muzzle brakes and clamp rings, in the same style as the rest of the art. The barrels spin up as the gun fires and their muzzles glow when hot.
- **Warmonger:**
  - Redrawn with the same generator as Paramount.
  - Its miniguns spin now.
  - Its shells are much bigger, and the guns fire with the Reign's sound.
- **Paramount** is now only a little bigger than Autarch. The body, legs, weapons, silo and warhead were all redrawn at the new size. Its hitbox went from 92.9 to 82.
- Weapon positions and animations are the same as in v9.6.3, except the Amalgam's: v9.6.3 had stacked each set of its duplicate weapons on one spot, and they're spread out again.

## v9.6.3 - Weapon placement put back
- v9.6.2 reverted more than the sprites: it also moved weapons back to their v2.5.0 positions and restored old animation parts, shoot points and leg/tread geometry. That's undone. Every weapon's position, animation, shoot point and the units' leg/tread settings are back to how they were before v9.6.2. Only the sprite images stay as v2.5.0.

## v9.6.2 - Unit art back to v2.5.0, and a Warp Gate fix
- **Unit and weapon sprites are back to their v2.5.0 art** for every unit that existed in v2.5.0. That covers the Dagger, Pike, Skiff, Nova-continuation, Crawler, Flare, Risso, Mono and Retusa lines, the core units and the missiles.
  - Nyxarach keeps its current look, because it is now a flyer with 3D rings and its old body was a walker's.
  - Units added after v2.5.0 keep their current art: the Forge, Medic, Spotter, Kestrel, Mote, Rime and Orbital lines and the bosses.
  - Buildings are unchanged.
- **Fix:** Warp Gates no longer release a unit when the unit cap is full. Before, the game deleted the new unit and the resources were wasted.
  - The finished unit now waits inside the gate, and the gate shows "Unit cap reached".
  - The gate builds nothing more until there is room again.

## v9.6.1 - Lighter sprites
- **The Dagger line is back to its older art.** Dominion, Hegemon, Imperator, Autarch and Paramount use the bodies, legs and weapons they had up to v9.0.
- **Everything else drawn in the v9.1 style is lighter.** That covers the redesigned unit lines, the Warmonger, the Harbinger, the turrets and the Warp Gates.
  - The greys are lighter, matching the older Dagger-line tones.
  - Recessed panels are no longer near-black, and big plates no longer sit on a darker frame.
  - On average the sprites are about 20% brighter.

## v9.6 - Harbinger, boss waves, and a giant Synapse Grid
- **New boss: Harbinger.** A colossal four-legged walker built around a spinal cannon. It has 6 million health and 120 armour, and its legs crush what they step on. Its attack cycle:
  - **Sweep:** four hair-thin beams sweep a full circle out to the edge of the map, however big the map is. They nick everything they cross for very little damage.
  - **Charge:** its core swells with light for 2 seconds.
  - **Pulse:** a gigantic ring crawls outward for 600 tiles at about 30 tiles a second. Every enemy it passes takes huge damage: units take 150,000 plus 10% of their health; blocks take 15,000 plus 20% of their health.
  - **Rest:** it rests 20 seconds, then repeats. Between cycles its spinal laser fires straight ahead.
  - **How to fight it:** the pulse is slow, so when the sweep ends, get clear or rush it.
  - **Summoning:** from the Boss Warp Gate, for 20,000 silicon, 10,000 thorium, 8,000 plastanium, 6,000 surge alloy and 4,500 phase fabric (8 minutes).
- **Boss waves on every map.** From wave 100, a boss arrives every 100 waves as a Guardian, alternating between the Warmonger and the Harbinger. Which one comes first depends on the map. It works the same way Gulpo joins on wave 1000.
- **Synapse Grid is now 2000x2000.**
  - A walled field of over 3,000 resource plots, each a 14x14 square lined with shallow water, around a Foundation core.
  - Enemies spawn in the far corner and march down a corridor about 3,200 tiles long to reach the field.
  - Nothing on the map is deep: water, oil and cryofluid plots are all shallow, so you can build on every tile.
  - The map takes a few seconds to load and about 500 MB of memory.
- **New floors:** Shallow Oil and Shallow Cryofluid. You can build on them, and pumps draw from them at half the rate of a deep pool. Both are in the map editor.

## v9.5 - More sand, and the Synapse Grid map
- **More sand everywhere.** The first time any map is loaded (new games, campaign sectors, custom and mod maps), sand and dark sand patches are laid on plain ground.
  - Each map ends up with about 2.5 times its sand, or at least 8% of its open land.
  - Ores, liquids, walls and metal floors are left alone.
  - It happens once per map and is remembered in the save, so it never stacks.
  - In multiplayer, the host applies it.
- **New map: Synapse Grid (210x210, survival).**
  - Every resource sits in its own neat 14x14 square, lined with shallow water for pumps, with metal roads between the squares.
  - Squares: copper, lead, sand, coal, scrap, titanium, thorium, dark sand, oil (tar), deep water and cryofluid.
  - The layout is four-way symmetrical around a central plaza with a Foundation core. Waves come from all four corners.
- **New floor: Cryofluid Pool.** Pumps draw cryofluid straight from it. It is also in the map editor.

## v9.4 - Boss units and the Boss Warp Gate
- **Boss Warp Gate (11x11):** summons boss units, one-off war machines that belong to no unit line.
  - Every boss it summons arrives as a Guardian (the Boss status), with a bigger warp effect and a quake.
  - It needs the Apex Warp Gate researched, and costs lead, silicon, thorium, plastanium, surge alloy and phase fabric to build.
- **First boss: Warmonger.** A gigantic hulking mech:
  - **Health:** 3.5 million, armour 110.
  - **Miniguns:** a titanic rotary minigun on each shoulder. They spin up for about a second, then fire armour-piercing shells (9,000 damage each) at about 30 shells a second per gun.
  - **Flight:** it fires its boost thrusters to fly over walls, buildings and deep water, and lands with a quake. Players boost it with the boost key; the computer boosts it whenever its path is blocked.
  - **Weakness:** like every boosting mech, it can't shoot while airborne. The guns only swing 40 degrees to either side, so flank it.
  - **Cost:** 15,000 silicon, 8,000 thorium, 6,000 plastanium, 4,500 surge alloy and 3,000 phase fabric. It takes 6 minutes to summon.

## v9.3 - Warp Gates
- **Three new unit blocks** in the Units menu:

  | Gate | Size | Makes | Build cost |
  |---|---|---|---|
  | Warp Gate | 5x5 | tiers 1-4 | cheap: copper, lead, silicon, graphite, titanium |
  | Greater Warp Gate | 7x7 | tiers 5-8 | adds some plastanium |
  | Apex Warp Gate | 9x9 | tiers 9-10 | adds some surge alloy and phase fabric |

- **How they work:**
  - Tap a gate and pick a unit. Deliver the resources it shows and give the gate power.
  - When the unit has formed, it warps in just outside the gate in the first free spot, starting in the output direction.
  - Naval units need water nearby. If there is no room, the unit waits inside until there is.
- **Unit list:** every Serpulo unit of those tiers.
  - The vanilla trees: Dagger, Nova, Crawler, Flare, Mono, Risso and Retusa.
  - Every Synapse line, from tier 1 Pike, Kestrel or Salve up to the tier-10 units.
- **Unit costs** depend only on tier: from 15 silicon + 15 lead at tier 1, up to silicon, thorium, plastanium, surge alloy and phase fabric at tier 10.
- **Power:** 180, 720 and 1,800 power a second.
- **Existing blocks:** the old factories, reconstructors, assemblers and Tier Amplifiers still work. The gates are a direct alternative to chaining them.

## v9.2.1
- Dominion is back to its v9.1 design. The hand-made art is set aside, not deleted.

## v9.2 - Hand-made Dominion art
- **Dominion** now uses your new artwork, brought down to its in-game size with crisp pixels.
- Its orange lights take the team colour: red on enemy Dominions.
- More units can get custom art the same way.

## v9.1 - Unit and turret redesign
- **New art style for 110 units** in the vanilla Mindustry style:
  - Flat grey armour plates, with lit top edges, dark lower edges and dark seams between pieces.
  - Big plates are split into smaller ones, some engraved with circuit lines.
  - Glowing inset lights.
  - Sharper, more aggressive shapes as tiers go up.
- **Every line now has its own design** instead of one shared generator:
  - **Dominion line:** horned warlords with hooked shoulder blades and a fan of back blades.
  - **Forge line (Cinder-Vulcan):** stone golems with stalagmite spines, chimneys and lava cracks.
  - **Medic line:** winged, reliquary-like bodies with halos and green crosses.
  - **Pike line:** arrowhead siege tanks with skirts over the treads and ramming prows.
  - **Spotter line:** narrow lancer tanks with a forward rail fork.
  - **Kestrel line:** raptors with feathered blade wings.
  - **Mote line:** spore sacs ringed with thorns.
  - **Corona line:** eclipse discs ringed with corona spikes.
  - **Skiff line:** manta hulls over their fan ducts.
  - **Theraphos line:** spiders with mandibles and spined abdomens.
  - **Magnetar line:** crab-shell walkers.
  - **Bowhead line:** armoured whales.
  - **Glaucus line:** frilled sea slugs.
  - **Rime line:** icebreakers with ice crystal shards.
- **Weapons:** unit weapons are redrawn to match. Animated weapons keep their moving parts in the new colours.
- **Unchanged:** the Orbital and Oct lines and the core units.
- **All 11 mod turrets redrawn:** Behemoth, Cataclysm, Requiem, Eventide, Ragnarok, Tempest, Bulwark, and the Riptide, Typhoon, Maelstrom and Stormsurge water cannons. They have new bases, barrel heat glows and liquid reservoirs.
- **Fix:** the medic unit "Bulwark" (added in v8.9) shared its name with the Bulwark point-defence turret and hid the turret from the game. The unit is now called **Buttress**, and the turret is back.

## v9.0 - Bigger walkers, Hellfire flamers and the Oct line rework
- **Sizes.** The Forge line (Cinder to Vulcan) and the Medic line (Salve to Elysium) are now as big as the Dagger tree at each tier: vanilla Dagger to Reign for tiers 1-5, then Dominion to Paramount.
  - Their bodies, legs and weapons were redrawn at the new size.
  - Their hit boxes match too.
  - The Orbital line is unchanged.
- **Hellfire flamethrowers.** Smelter, Furnace, Crucible, Foundry, Caldera and Vulcan now carry twin Hellfire flamethrowers.
  - They fire 20 times a second in a spread of 2-4 jets.
  - Each jet pierces several targets, melts armour and starts fires.
  - Damage per second (both guns, all jets hitting): Smelter about 24,000, Crucible 150,000, Caldera 800,000, Vulcan 1.8 million.
  - In exchange, their range is short: about 15 tiles on Smelter, rising to 27 on Vulcan.
- **Oct line rework.** The repeated lasers are gone, and every tier now fights differently:
  - **Dodeca:** Prism Scatter (a seven-shard shotgun) and its orbiting Facets.
  - **Icosa:** EMP mortar, repair beam and Tessellate (unchanged).
  - **Myriad:** Myriad Swarm (16 homing micro-missiles), point defence and Fractal shells.
  - **Chiliagon (now walks on eight legs):**
    - Vertex Rail, which pierces a long line.
    - Twin Flak batteries.
    - Gravity Orb, a slow orb that sheds lightning and then detonates.
    - Prison.
    - A crane like the Hypernova's (reach 90 tiles).
  - **Apeiron (now walks on eight legs):**
    - Storm Projector, a fan of chain lightning.
    - Twin Barrage mortars that rain shells.
    - Mobius beams.
    - A crane (reach 110 tiles).
    - **Boundless Aegis:** a force field 200 tiles across with 2.5 million shield. If it breaks, it stays down about 20 seconds. Until it is back, the Apeiron gives every ally within 40 tiles a small personal hex shield, up to 15% of that ally's health (60,000 at most).
  - The flying Oct units no longer have an engine glow floating behind them.

## v8.9 - Medic line and a healing nerf
- **New ground line: the Medics** (Salve, Balm, Tonic, Remedy, Buttress, Panacea, Aegis, Sanctum, Haven, Elysium). They are support only: **no weapons, they never attack.** Salve is built in the Ground Factory and upgraded through the usual reconstructors up to Buttress. Panacea to Elysium come from the Ground Assembler (Salve line), using Buttresss and Remedies.
  - Every tier heals nearby units and mends damaged friendly blocks every 2 seconds. Tiers 1-4 mend at half strength. Blocks under heal suppression (Overgrown, enemy suppression fields) are skipped.
  - From Balm up, they also recharge allies' shields.
  - From Buttress up, they raise a force-field bubble.
  - From Panacea up, they overclock nearby allies.
  - From Sanctum up, they also project an arc shield in front of them.
  - On enemy and AI teams they follow the army instead of walking at you. They stay a little behind the most injured armed ally nearby. On your team they take orders like any unit. Automatic Neural Sentinel/Vanguard commands leave them alone.
- **Healing nerf.** These lines now heal at 60%: Nova to Corvus, Magnetar to Genesis, Retusa to Navanax, and Glaucus to Thalassa.
  - This covers heal shots, repair fields, energy-field healing, the support boats' healing missiles, tendrils and Thalassa's healing nuke.
  - Shield-recharge fields are cut to 70%.

## v8.8 - Building status effects
- **Buildings can now have status effects.** Unit bullets apply them on hit, and big scripted attacks (orbital strikes, forge smites, frost blasts, the Lammergeier EMP) apply them in an area. Affected buildings pulse in the status colour and show its icon in a corner. Durations grow with tier; tiers 1-4 apply them for a third as long.

| Status | Effect on the building | Dealt by |
|---|---|---|
| Crushed | takes 35% more damage from bullets | Dominion and Pike lines, Gravehorn |
| Rusting | repairs reach it at only 30% strength | Miasma and Glaucus lines |
| Jammed | runs at a quarter speed | Strike, Magnetar and Hover lines, Lammergeier EMP |
| Frozen | stops working until it thaws | Frost line and frost blasts |
| Molten | loses 1.5% health a second; repairs at half strength | Forge and Corona lines, forge smites |
| Irradiated | loses 1% health a second and spreads to neighbouring blocks | Orbital line and orbital strikes |
| Cracked | takes 20% more damage from bullets | Dodeca and Sniper lines |
| Flooded | runs at 60% speed | Bowhead line |
| Webbed | runs at 40% speed | Theraphos line |
| Overgrown | loses 0.8% health a second and can't be repaired | every Spar organism |

- **Fixed: size keys.** The number-pad version didn't work in play. Now the **number keys above the letters** (and the number pad) pick sizes: with a block that has sizes selected, 1-9 choose its sizes, smallest first. While a sized block is selected, those keys stop picking blocks from the category. They work normally again as soon as anything else is selected. Your key bindings are never changed or saved.

## v8.7
- **Number-pad size selection:** while a block that has sizes is selected, number-pad keys 1-9 pick its sizes, smallest first. 1 is the normal block and 2, 3... the bigger ones. The size picker shows each size's key number. Keys are ignored while typing in a text box. Num Lock must be on.

## v8.6 - Power and a damage nerf
- **New power** (Power tab):

| Block | Size | Runs on | Power | Cost |
|---|---|---|---|---|
| Turbo Steam Generator | 3x3 | 1 coal/s + water | 900/s | cheap (copper, lead, graphite, silicon) |
| Steam Megaturbine | 5x5 | 2 coal/s + water | 3,600/s | cheap for its output |
| Fission Core | 5x5 | thorium + cryofluid | up to 7,200/s | expensive; melts down with a huge blast if it overheats |
| Blastanium Impact Reactor | 6x6 | blastanium + cryofluid | 36,000/s once warmed up | very expensive; needs 3,000/s to ignite |

- **Balance:** every mod unit deals about 5% less damage: bullets, splash, lightning and fragments, plus all scripted attacks such as orbital strikes, frost blasts, airstrikes and abilities. Execute-style finishing blows still kill outright.

## v8.5 - Spore Incubator and code audit
- **Spore Incubator** (4x4, Production): the mid tier between the Cultivator and the Spore Ark. It grows 10 spore pods every 1.7 s (about 6 a second, roughly 14x a Cultivator) from water and power. Researched from the Cultivator; it also appears in the Cultivator's size picker.
- **Audit:**
  - Every content lookup in the scripts points at content that exists.
  - Every effect and sound name used is real.
  - No load warnings on server or desktop; no missing icons.
  - Every marker weapon has a script behind it.
  - No script errors with every mod unit fighting at once, on both server and desktop.
  - All eight liquid machines tested and producing.
- **Fixed:** the Serum Mender never ran. Its phase fabric boost was set up as required instead of optional, so it wouldn't work without phase fabric even when it had Regen Serum.
- **Fixed:** Regen Serum was missing from the tech tree. It now sits under Cryofluid.

## v8.4 - Basic tiers
- **Tiers 1-4 of every ten-tier line** (Tank, Hover, Strike, Miasma, Sniper, Forge, Orbital, Frost), plus the Epsilon, Zeta and Eta core units, no longer get the fancy abilities. Each has a far weaker move instead, shown in its description as "Basic move":

| Line | Tiers 1-4 now | Fancy version (tier 5+) |
|---|---|---|
| Tank | Shove: nudges and knocks the nearest ground enemy | Group ability |
| Hover | Boost: a short burst of speed; marker weapons fire plain shots; Cutter mines are small and short-lived; Skiff only sidesteps a little | Afterburner Drift, skipping charges, bolas, tesla arcs |
| Strike | Flare Bomb: one small bomb | Group ability, carpet bombing |
| Miasma | Spore Puff: slows enemies right next to it; jaws only nip; Miasma's tongue doesn't reel | Clamping jaws, reeling tongues, clouds |
| Sniper | Steady Aim: fires faster for 3 s; beacons lob one small flare shell; Marksman's ricochet is weak | Airstrikes |
| Forge | Heat Pop: a small puff of heat when badly hurt; mortars leave no slag | Overload heatwave, slag pools |
| Orbital | Swat: knocks down one bullet every 1.5 s; dishes send down a weak zap | Orbital strikes |
| Frost | Cold Snap: brief chill only; snowballs leave no cloud | Freezing, frost clouds |
| Core (Epsilon-Eta) | Patch: mends itself a little; Marauder's and Eta's fields are much weaker | Nanite Burst |

  - Every status effect a tier 1-4 weapon applies lasts a third as long.
- **Fixed:** two scripts referred to effects that don't exist (`Fx.dash`, `Fx.spikeShockwave`). The error stopped the Strike line's scripted attacks (Peregrine afterburner, Lammergeier EMP, Roc/Simurgh carpet bombs, Hurricane vortex) every time a Skiff dodged, and broke some Spar variant effects.

## v8.3.1
- SWOON: all other sound effects and music cut out while the screen is black, so only the swoon clip plays. When the 2 seconds are up, the screen snaps straight back with no fade, and the victims are already dead.

## v8.3 - Status effects pass
- **Audit:** every status the mod's weapons, turrets, liquids and floors apply loads and lands correctly. 555 damaging attacks applied no status at all; 130 of them now apply their line's new status (existing statuses kept).
- **16 new status effects, each with its own icon:**
  - **Shell-Shocked** (Dominion line): fires far slower.
  - **Magnetized** (Magnetar line): slowed, and dragged into a clump with other magnetized allies.
  - **Webbed** (Theraphos line): barely moves.
  - **Sunburnt** (Corona line): burns and is weakened.
  - **Fractured** (Dodeca line): takes 43% more damage.
  - **Waterlogged** (Bowhead line): slower, guns jam.
  - **Slimed** (Glaucus line): slowed and stung.
  - **Armor Breached** (Pike line): takes a third more damage.
  - **Rattled** (Skiff line): its shots hit 30% softer.
  - **Concussed** (Strike line and its carpet bombs): fires at half speed.
  - **Choking** (Miasma line): poisoned, and spreads to nearby allies.
  - **Marked** (Sniper line): takes 67% more damage, with a red reticle over it.
  - **Scorched** (Forge line and its smites): burns, hull softened.
  - **Irradiated** (Orbital line and its strikes): loses health, and bursts with radiation that hurts its allies when it dies.
  - **Parasitized** (Spar bites): a Spar Mite hatches from the victim when it dies.
  - **SWOON** (Gulpo): anything Gulpo bites swoons. The screen goes black for 2 seconds to your clip, and when it comes back the victim is dead. One blackout covers every swoon at once, with at least 10 seconds between blackouts; victims stay paralysed until then.

## v8.2.1
- **Fixed:** the seven new machines can now be built. They had no build category, so they were missing from the build menu. The Blood Centrifuge, Pus Distiller, Culture Vat, Serum Mixer and Charge Condenser are under Crafting, the Bile Generator under Power, and the Serum Mender under Units/Effect.
- **Fixed:** missing icons for every mod item, liquid and status effect: Hemocrystal, Identitum, Regen Serum, Spar Ichor, Spar Pus, Charged Water, and all 12 status effects, which now have their own icons.
- **Core database:** a new **Organic** section holds every Spar organism and wild creature, split into Land, Water and Air, weakest to strongest.

## v8.2 - Wildlife and liquid processing
- **Wildlife** roams every map (setting: Wildlife, on by default). Creatures appear at least 40 tiles from any core, with the population capped by map size. Kill one and its loot goes straight into your nearest core.
  - **Passive** (graze near home and flee when hurt): **Mossback**, a moss-shelled beetle with flowers on its back (drops spore pods); **Driftwing**, a floating manta-moth (silicon); **Tidecrab**, a shore crab in the water (titanium).
  - **Aggressive** (hunt anything that enters their territory, and give up if led too far from home): **Thornmaw** packs of three, with bites that cause Bleeding; **Stingfly** swarms; **Brinejaw**, a ship-length sea eel; and after 15 minutes, the rare **Gravehorn**, a colossal horned beast that gores and stomps. These drop **Hemocrystal**; the Gravehorn also drops thorium.
- **New item Hemocrystal**: Duo and Ripple ammo that makes targets bleed, and an ingredient for Regen Serum.
- **New liquid Regen Serum**: the best turret coolant, fuel for the Serum Mender, and Stormsurge ammo that overclocks and heals your units.
- **Machines:**
  - **Blood Centrifuge**: Spar Ichor -> Hemocrystal.
  - **Pus Distiller**: Spar Pus -> oil + spore pods.
  - **Culture Vat**: spore pods + water -> Spar Pus, so you can make pus without a Spar colony.
  - **Bile Generator**: burns Spar Pus for 270 power/s.
  - **Serum Mixer**: Ichor + Hemocrystal + silicon -> Regen Serum.
  - **Serum Mender**: a serum-fed mend projector that heals 22% over a wide area.
  - **Charge Condenser**: water + power -> Charged Water.
- **Stormsurge** now also takes Charged Water (hits harder, more lightning) and Regen Serum.

## v8.1.1
- Fixed the harsh noise at the end of Absolute Zero's snow pillar. The blizzard sound was played twice, once at 2.6x volume, which clipped. The pillar's final blast also hit every target on the same frame, so dozens of death sounds went off at once. The sound now plays once at normal volume, and the big frost blasts spread their damage over a fraction of a second.

## v8.1 - Spar pools
- **Worker Spar now dig pools of blood and pus** for their colony. Pools grow with the worker's tier: Tender radius 2, Weaver 3, Mason 4, Architect 5 tiles. Each pool spreads out from the centre over a few seconds, splashing as it goes.
  - **Blood pools:** crimson and clotted; a Mason or Architect digs a deep middle. Spar standing in blood heal 2% a second. Pumps draw Spar Ichor from it, and sea Spar can grow on it. Non-Spar ground units can drown in the deep middle.
  - **Pus pools:** dug when an enemy is within 30 tiles, as a festering yellow-green moat. Enemies wading through become **Infected**: 25% slower, 10% weaker, and losing health over time. Spar are immune and heal 1% a second in it. Pumps draw the new Spar Pus liquid.
- Workers dig when they choose to harvest and there's no spot for a Nurture Pod. A colony with few pools also sends an idle worker to dig one about every 25 seconds. Each colony can keep 5 + 2 per worker tier pools, and pools are remembered in the save.

## v8.0.1
- Frost ships are now full naval scale, matching the Risso and Bowhead lines tier for tier: Rime is Risso-sized, and Absolute Zero is as big as a Tiamat. The big hulls gained armour detail.
- The Absolute Zero snow pillar is bigger to match: about 25 tiles across.

## v8.0 - The Frost line
- **New naval line, Rime -> Absolute Zero** (built in the Naval Factory and reconstructors; tiers 6-10 at the Naval Assembler as the "rime" line):
  Rime, Floe, Sleet, Snowdrift, Icebreaker, Permafrost, Glacier, Avalanche, Boreas, Absolute Zero.
  - Shard guns and sleet sprayers **chill** (slower movement and reload).
  - Snowball mortars burst into lingering frost clouds.
  - The icicle lance pierces a line of targets and freezes the first one.
  - The frost laser freezes anything it hits three times in four seconds.
  - Glacier calls an **icefall**, Avalanche sends a rolling **avalanche**, and Boreas summons a **blizzard** that freezes everything still inside when it ends.
  - **Absolute Zero** charges with a blizzard roar, then calls down a gigantic pillar of snowflakes, ice and snow over the enemy that freezes everything beneath it.
- **Frozen:** units are sealed in a diamond-shaped ice crystal: they can't move, aim or shoot until it cracks and shatters. Bigger units break out much sooner, and bosses break out in half the time.
- **Fire vs ice:** the Forge fire mechs (Cinder -> Vulcan) are immune to frost freezing and chilling, and deal +75% damage to Frost units. Frost units take +40% damage while burning, and are immune to cold and wet.
- Added to the waves on Verdant Expanse (and its Spar version), Glacial Rift and Shattered Continent, at their naval spawns.

## v7.9.3
- Fixed the Wormhole Conveyor's menu icon showing as a blank grey square. It now has a proper plate and a swirling vortex top.

## v7.9.2 - Performance
- **Lag spikes fixed** (found on a wave-232 Verdant Expanse save with 520+ units):
  - Ragnarok's Surge Warhead released 40 bolts of lightning per blast. Every bolt segment is its own bullet, so each blast added about 1,600 bullets at once, and the Tiamat and Paramount warheads added about 3,000. Big lightning bursts now use fewer bolts that each hit harder, so total damage is about the same. Trail lightning on warheads is halved, with double damage per bolt.
  - Neural learning (enemy AI, Neural Sentinel, Neural Vanguard) is queued and spread out, at most 2 ms per frame. Before, a whole wave dying at once made every brain learn on the same frame.
  - Neural decisions are capped per frame and their timing is staggered, so units spawned together no longer all think on the same frame.
  - About 30 per-frame script loops shared one unit pass instead of each walking every unit. Draw effects skip units far off screen.
  - Trait abilities are spread across frames instead of all firing every 6th tick.
  - The 3D ring geometry reuses its vectors, so less memory is allocated each frame.
  - Script memory churn is down about 30%, and garbage-collection pauses are shorter.
- **Fixed:** units made by other units (brood eggs, drop pods, crawler splits, spawn abilities) now also get the "New friendly units" Neural Sentinel / Vanguard setting. Units already on the map when a save loads keep the commands you gave them.
- Fixed the missing sounds `flame` and `shootArtilleryShock`, and two unknown-field warnings in the log.

## v7.9.1
- Hovership fans and the Hurricane's rotor now spin (faster while moving); the old hover glow pads that floated beside the small hoverships now sit under their new hulls.
- Imperator's side turrets sit on new shoulder pods; the Dagger line's rails charge with an amber effect instead of the green Corvus charge.
- **Easier assembly:** tier 6-10 units no longer need 2 of the previous assembled tier. Each is built from many of its line's tier 4 and 5 units (T6: 3x T5 + 4x T4 ... T10: 16x T5 + 12x T4) plus the usual frames, cores and matrices.
- **Forge walkers, Smelter and up, fight up close** with a devastating signature attack each: Slag Breath (Smelter), Meteor Hammer fissures (Furnace), Molten Wave (Crucible), Cast Spikes (Foundry), Pyroclastic Burst (Caldera) and Supervolcano (Vulcan: charge, shockwave, lava columns, meteor storm). Their hammers now crack the ground into burning fissures and their other weapons are short-ranged.

## v7.9 - Redesigns
- **Dagger line** (Dominion-Paramount) rebuilt as armoured war-walkers: shield knight, drum-backed brute, rail knight, artillery platform and a colossus warlord. New weapons: Ram Spike charge (Dominion), Shrapnel Drum (Hegemon), Arc Halberd (Imperator), Creeping Barrage (Autarch), Gravity Well (Paramount).
- **Crawler line** (Theraphos-Nyxarach) rebuilt as spiders: tarantula, weaver, scorpion-spider, egg-sac broodmother and the void spider. New weapons: Pounce (Theraphos), Silk Lasso (Nephilos), Stinger Tail (Arachnarch), Egg Mortar that hatches crawlers (Broodmother), Void Silk web that disarms air and ground units (Nyxarach).
- **Hoverships** (Skiff-Hurricane): hydrofoil, catamaran, trimaran, skirted hovercraft, ekranoplan, then ducted-fan gunships up to the rotor-ringed Hurricane. New weapons: Skip Charge, Bola, Tesla Chain (Corsair, Devastator), Torpedo Salvo, Ram Prow, Cluster Rockets, Napalm, Gravity Bomb (Annihilator), Storm Eye (Hurricane).
- **Mono tree** (Dodeca-Apeiron): sacred-geometry carriers (12-gon, icosahedral star, nested squares, thousand-faceted rings, a Moebius infinity loop). New weapons: Facet Shards, Tessellation Field, Fractal Splitter, Polygon Prison, Moebius Beam.
- **Pings:** many pings stay on screen at once (12 s each, with arrows at the screen edge for off-screen ones), including Neural Sentinel spotting pings.

## v7.8
- **Faster conduits:** Surge (holds 120), Plasma (300), Quantum (800) and Singularity (2000) conduits, each pushing liquid much harder than the plated conduit (research chain from the Plated Conduit).
- **Wormhole Conveyor:** the last phase-conveyor upgrade (from the Quantum Phase Conveyor). Link it like a mass driver to another Wormhole Conveyor up to 100 tiles away, at any angle; it moves up to 1000 items per second instantly and can be chained into relays. Needs 3 power/s.
- **New friendly units setting** (Settings > Synapse): Off / Neural Sentinel / Neural Vanguard. Every unit your factories, reconstructors and assemblers make starts under that command.

## v7.7 - Traits
Every modded unit line now has a signature ability with its own effects, plus a strength and a weakness (shown in the core database under the unit's description):

| Line | Signature ability | Strength | Weakness |
|---|---|---|---|
| Titans (Dominion-Paramount) | none since v18.4 | Immune to slow, stagger, mud | +40% from behind |
| Luminaries (Magnetar-Genesis) | Aegis Dome: hex dome eats bullets, allies inside take 40% less | Heals and shields | x2 while shocked/electrified |
| Arachnids (Theraphos-Nyxarach) | Web Snare: a web zone that mires ground units | Walks over walls | +40% from explosions |
| Eclipse (Corona-Oblivion) | Solar Flare: homing sun-motes | Fast hunters | +50% while wet/freezing |
| Polyhedra (Dodeca-Apeiron) | Prism Lattice: burning laser lines between allies | Area control | +35% from lasers |
| Leviathans (Bowhead-Tiamat) | Tidal Surge: a rolling wave that shoves and drenches | Sets up shock combos | +35% from air units |
| Nudibranchs (Glaucus-Thalassa) | Biolume Cloud: ink that disarms enemies, heals allies | Shuts weapons down | +60% while burning |
| Tanks (Pike-Armageddon) | Breach Round: AP shell through the line; treads crush small units | -30% from the front | +50% from behind |
| Hovers (Skiff-Hurricane) | Afterburner Drift: dash with a burning wake | 25% dodge while fast | +35% from piercing/rail shots |
| Strike (Kestrel-Simurgh) | Strafing Run: bomblets walked onto the target | Agile | +40% from anti-air-only weapons |
| Miasma (Mote-Pandemic) | Spore Bloom: corroding cloud (also on death) | Regrows in its clouds | +80% while burning |
| Snipers (Spotter-Meridian) | Smoke & Relocate when enemies close in | -35% while standing still | +60% within 12 tiles |
| Forge (Cinder-Vulcan) | Heat Overload firestorm below a third of health | Fireproof, heals in slag | +60% and slowed while wet |
| Orbital (Pinpoint-Empyrean) | Satellite Defence: shoots down bullets nearby | Huge range | +40% within 10 tiles; dish can't aim inside 8 tiles |
| Core units | Nanite Burst: repairs blocks and allies | Keeps the base up | Epsilon-Eta +20% |
| Amalgam | Cataclysm: chains six lines' abilities | Everything | Each Cataclysm costs 1% health |
| Spar organisms | Death Burst acid spray | Regenerate after 4 s unhurt | +50% while burning |
| Gulpo | Bubble Barrage | The beat | None |

## v7.6
- **Neural Vanguard command:** the attacking twin of the Neural Sentinel. Give it to your units (it sits next to Neural Sentinel in the command bar) and they are driven by a new "vanguard" brain that learns to attack: Advance on the enemy core, Strike enemy units, Siege turrets and buildings, Flank, Regroup, Kite or Fall Back. It is rewarded for damage to enemy units, more for damage to buildings, for kills, for destroying buildings (turrets and cores count most) and for gaining ground toward the enemy core; it is penalised less for taking damage and dying than sentinels, and a little for idling at home. Its learning is saved with the other brains and carries across saves.

## v7.5.1
- Bigger Tsunamis now shoot faster and farther each tier: Riptide 35 blocks, Maelstrom 47, Typhoon 65, Stormsurge 200 blocks at very high speed.
- Fix: the "?" info button now appears for sizes picked from the size side bar.

## v7.5
- **Fix:** the unit assembler's construction area and its drones no longer appear offset (the drone AI was overwriting a shared vector the assembler was still using for the area position).
- **Bigger Tsunamis:** Riptide (4x4), Maelstrom (5x5), Typhoon (6x6) and Stormsurge (7x7), each with more streams, range, knockback and damage, and all in the size side bar with the Wave and Tsunami. The Stormsurge needs power and electrifies its water and cryofluid: charged streams that hit very hard, arc lightning, shock targets and leave live puddles. Every tier still puts out fires.

## v7.4
- **New Orbital line (10 tiers):** Pinpoint, Uplink, Relay, Zenith Array, Apogee, Solstice, Equinox, Aphelion, Firmament, Empyrean. Hovering observatory walkers with violet glow and satellites circling them. Their aiming dish calls attacks down from orbit after a visible warning reticle: pinpoint lasers, kinetic rods, orbital lances, sweeping beams, crossing sweeps, a ring of beams closing in, and an ion cannon that drags units in before it detonates. The Empyrean calls an ion cannon, a beam ring and a rod barrage at once. Built at the ground factory, then reconstructors, then the Ground Assembler.
- **Waves:** Glacial Rift, Shattered Continent, Verdant Expanse and Verdant Expanse (Spar) now send the Strike, Miasma, Sniper, Forge and Orbital lines in their waves (each tier starting at its usual wave, with a guardian on the first wave of every top tier). Four Powers' faction armies draw from these lines too. Spar Bloom and War of the Spar stay Spar-only.

## v7.3
- **Gulpo (joke boss):** a grinning pink pufferfish on sneakers that loops its own chiptune song while it lives and chomps on every beat, biting whatever is in front of it. It can't be built anywhere; it arrives on wave 1000 of every map (one per map, as a boss) or through spawn commands.

## v7.2
- **Sniper tanks reworked:** very slow, one turret each, slow-turning turrets on the big tiers, extreme range, long reloads and very heavy single shots. Every tier has its own quirky rifle: Spotter pea rifle (marks targets so they take more damage), Marksman ricochet, Longshot nail driver (pins targets), Arbalest grapnel crossbow (knockback), Ballista echo rail (hits the same line twice), Deadeye coin-flip rail (bounces off a coin into the toughest enemy nearby), Overwatch bell cannon (stun shockwave), Farsight lighthouse rail (paints the next airstrike), Executioner guillotine rail (reloads on a kill), Meridian Line (an orbital lance burns down the whole line).
- **Airstrikes:** every sniper calls in planes that bomb its target, from one toy plane with two tiny bombs (Spotter) to a five-bomber carpet bombing (Meridian).
- **New Forge mech line (10 tiers):** Cinder, Ember, Scoria, Clinker, Smelter, Furnace, Crucible, Foundry, Caldera, Vulcan. Molten foundry walkers with slag pistols, flamethrowers, slag pourers, mortars that leave molten slag, forge hammers and eruption shells that set off lava geysers. From the Smelter up their footsteps leave slag. Built at the ground factory, then reconstructors, then the Ground Assembler.

## v7.1
- **Fix:** picking a bigger size of a block in the size bar no longer shows its name as "???" and greys out its info button.
- **Support mechs redesigned** (Magnetar, Blazar, Singularity, Hypernova, Genesis) in the depth style with heal-green glow: a halo crab, a trefoil, a gravity torus, an outrigger manta and a lotus cathedral. Every weapon sits on a seat or a strut, and the legs, joints, feet and weapons are redrawn to match.

## v7.0
- **Fixes:** Ground/Air/Naval assembler drones in a corner no longer stall (lenient, map-clamped drone AI); miniguns and other barrel overlays now follow mech sway (no wobble on Hegemon and friends); Paramount-class footstep shockwaves fire once per planted foot, at the foot.
- **Neural Sentinels** are rewarded for healing allied units and buildings, and for damaging enemy units and buildings.
- **New depth art style** (chunky bevelled armour, extruded plates, cast shadows, glowing veins) on the redesigned lines.
- **Strike line redesigned:** ten distinct silhouettes (dart, catamaran, ring wing, X-wing, spear, crescent, hex carrier, harpoon gunship, layered crescents, phoenix). Thrusters sit on real nozzles; turrets sit on hull mounts. New weapons: Gyrfalcon returning glaives, Condor escort drones, Lammergeier harpoon (reels in small prey, shocks big prey), Simurgh prism lance (splits into side beams).
- **Miasma line redesigned:** jawed rock beasts with boulder-chain legs. Jaws bite and clamp prey; from Miasma up, a tongue reels prey in and drains it; Contagion and Pandemic inhale enemies in front of them.
- **New Sniper tank line (10 tiers, ice-blue):** Spotter, Marksman, Longshot, Arbalest, Ballista, Deadeye, Overwatch, Farsight, Executioner, Meridian. Laser sights while aiming; charged rails from Ballista; Deadeye and up execute targets below a third of their health.
- Regular tanks get orange paint panels; modded flares get vanilla-style orange paint.
- **Storage:** 6 new item storage tiers (Depot 4x4 to Megavault 9x9), 6 new liquid tanks (Cistern to Ocean Tank), 3 new pumps (Hydraulic, Turbine, Abyssal). All are in the size side bar.

## Installing

**Desktop (Windows / macOS / Linux) and Android**

1. Download `synapse.zip` (do **not** unzip it).
2. In Mindustry open **Mods → Import Mod → Import File** and pick `synapse.zip`.
3. Restart the game when asked.

You can also drop the zip straight into the mods folder:

| Platform | Mods folder |
|---|---|
| Windows | `%AppData%\Mindustry\mods\` |
| Linux | `~/.local/share/Mindustry/mods/` |
| macOS | `~/Library/Application Support/Mindustry/mods/` |
| Dedicated server | `config/mods/` next to `server.jar` |

The mod is pure JavaScript + data, so the same zip works on every platform, including servers.
In multiplayer the host/server runs the AI; clients just need the mod installed for the new units.

---

## The neural AI

* Applies to units of any AI team (wave team, attack-map bases, campaign invasions) whose vanilla AI
  is the standard ground/air/naval combat AI. Builders, miners, healers-only, crawler suicide AI and
  logic-controlled units are left alone. RTS-commanded enemy units are also taken over (toggleable).
* Three shared brains — **ground**, **air**, **naval**. Each is a small actor-critic neural network
  (28 inputs → 40 → 24 → 7 tactics + value estimate), trained online with n-step advantage
  actor-critic and Adam.
* Every half second each unit senses its situation (health, shields, nearby enemy units and turrets,
  local strength ratio, distance to the enemy core, damage just taken/dealt, its previous tactic…)
  and picks one of seven tactics: **Advance, Engage, Kite, Flank, Hold, Regroup, Retreat**.
  "Advance" is the vanilla pathing/targeting behaviour, so the brain chooses *when* to fall back on
  it and when to do something smarter.
* Reward: damage dealt (core damage weighted ×1.6), kills (scaled by the victim's size), minus damage
  taken and death, plus a small push toward the enemy core and a penalty for hiding away from the fight.
* Ships with a pre-trained brain so the enemy is competent from the first wave; your own games keep
  training it from there.

**Where the brain lives:** `<Mindustry data folder>/synapse/brain.json` (+ `brain.backup.json`).
It autosaves every minute of play, on game save, on game over and on exit.

**Settings → Synapse Neural AI**

| Setting | What it does |
|---|---|
| Neural AI controls enemy units | Master switch (off = vanilla AI) |
| Neural AI keeps learning | Off = the brain still plays but stops changing |
| Also override RTS-commanded enemy units | Take over units that the vanilla RTS AI commands |
| Exploration (temperature) | Higher = more experimental tactics, lower = commits to what it learned |
| Open Neural Command panel | Live stats per brain (lives, kills, deaths, reward trend, tactic mix), save, copy brain to clipboard, load brain from clipboard (share trained brains with friends!), reset |

Server owners can use the console: `js Synapse.summary()`, `js Synapse.save()`, `js Synapse.reset()`.

---

## New tiers

Tiers 6–10 are built in the **Ground, Air and Naval Assemblers** (see *Assembly* below). Each recipe takes two units of the tier below plus Reinforced Frames and Fusion Cores; Tier Amplifiers on the edge of the build area pick the tier.
Every unit has its own signature weapons — nothing is reused between tiers. Weapon sprites are built from vanilla weapon art (lengthened, doubled, recoloured); all weapon sounds are vanilla.

| Tree | T6 | T7 | T8 |
|---|---|---|---|
| Dagger → Reign | **Dominion** 62k HP / 38 armor — Breaker autocannons (piercing shells that burst into shrapnel), flak pods, frontal riot shield | **Hegemon** 140k / 46 — rotary Gatling cannons, Obliterator cluster mortar, wider riot shield | **Imperator** 320k / 58 — Sovereign railcannon (100-tick charge, 9500 dmg, 100-tile line), chain-lightning arc lances, thunder howitzers, armour plating |
| Nova → Corvus | **Magnetar** 50k / 24 — charged Flux Lance (2100 dmg, heals allied blocks), arc field, mender bolts | **Blazar** 115k / 32 — twin sustained Jet Beams, healing pulse shotguns, repair + overclock field | **Singularity** 270k / 42 — Event Horizon cannon (7800 dmg, 170 wide), Collapse Orbs that pull units in while discharging lightning, orbiting repair beams, force field, arc field |
| Crawler → Toxopid | **Theraphos** 56k / 30 — sap-shrapnel fangs, acid mortar that leaves molten slag | **Nephilos** 130k / 36 — continuous venom jet, four sap drain tendrils, hatches Spirocts | **Arachnarch** 300k / 44 — tracking sap-laser maw, corrosive needle volleys, Hive artillery splitting into 16 lightning bombs, point defence, births Arkyids |
| Flare → Eclipse | **Corona** 58k / 28 — triple-fan solar lasers, prominence missile swarms | **Syzygy** 135k / 34 — Alignment Beam (sustained incendiary solar laser), twin flak | **Totality** 310k / 44 — Annihilation Ray (sustained beam 4 tiles wide, 80 tiles long), guided Sunfall warheads, scatter flak, force field, burning corona field |
| Risso → Omura | **Bowhead** 60k / 26 — harpoon railgun, shield-ignoring seeking torpedoes, Zenith hangar | **Cachalot** 140k / 33 — twin EMP cannons that black out turrets and power, 10-rocket salvos, point defence | **Leviathan** 320k / 42 — triple-barrel Abyssal cannon salvos, Maelstrom hunter-killer missile silos, antumbra flight deck, shield field |
| Mono → Oct (support) | **Dodeca** 42k / 18 — carries 5×5 payloads, force field, repair field, Restoration Lance | **Icosa** 96k / 24 — EMP mortar (disables enemy grids, heals allies), repair beam, shield field, builds Megas | **Myriad** 230k / 32 — base-sized force dome, overclock + repair fields, Benediction beam (heals allies / burns enemies), launches Quads, carries 10×10 payloads |
| Retusa → Navanax (support boats) | **Glaucus** 46k / 24 — Mercy healing missiles, healing torpedoes, repair beam, shield + overclock fields | **Tethys** 104k / 30 — twin Grace healing-nuke launchers, twin repair beams, suppression field, repair field | **Hexabranch** 240k / 38 — shielded Absolution healing nuke, twin Mercy launchers, force field, overclock + shield fields, spawns Oxynoe escorts |

### Tiers 9 and 10

T9 and T10 are their line's T8 rebuilt bigger: same silhouette and markings, with extra armour
bastions, modules and plating added around it. Each keeps the T8 arsenal (heavier, longer barrels)
and gains one new **signature weapon**.

| Tree | T9 | T10 |
|---|---|---|
| Dagger | **Autarch** 704k HP / 70 armor — twin Judgement cannons: 6000-splash shells that burst into 14 lightning bombs | **Paramount** 1.47M / 82 — Worldbreaker, a sustained beam 112 tiles long |
| Nova | **Hypernova** 594k / 54 — Pulse lance, a 9000-damage charged laser | **Genesis** 1.24M / 66 — Big Bang, a slow star shell with 9000 splash damage |
| Crawler | **Broodmother** 660k / 56 — Brood artillery whose shells hatch Spirocts | **Nyxarach** 1.38M / 68 — Void Maw, a tracking point laser that eats armour |
| Flare | **Occultation** 682k / 56 — Umbra, a 100-tile eclipse beam | **Oblivion** 1.43M / 68 — Nihil, a 1400-dps beam 137 tiles long |
| Risso | **Kraken** 704k / 54 — Tentacle cannons that drag and slow targets | **Tiamat** 1.47M / 66 — Abyssal Warhead silo (600-block guided nuke with an opening/charging animation), Primordial railgun (26000 damage, 160-tile pierce) |
| Mono (support) | **Chiliagon** 506k / 44 — Sanctum beam (heals allies, burns enemies) | **Apeiron** 1.06M / 56 — Infinite beam, a larger and stronger Sanctum |
| Retusa (support boats) | **Chromodoris** 528k / 50 — double Absolution healing nukes, twin Grace launchers, healing torpedo swarms | **Thalassa** 1.1M / 62 — Choir, Chorus and Hive batteries firing swarms of tiny Seraph support missiles (up to 72 in a few seconds) |

### Weapon behaviour (v1.5)

* **Animated weapons.** Heavy cannons (railguns, howitzers, Abyssal cannons, Horizon lasers) blow their
  armour covers open on every shot to vent a glowing coil chamber. Missile and artillery pods (Prominence,
  Maelstrom, Sunfall, Hive, Judgement, Brood) open their hatches while engaged, showing the missiles
  inside. Machine guns, flak, pulse and EMP guns have breech blocks that cycle with every shot.
* **Spin-up machine guns.** (v1.6: both guns of a mirrored pair now keep firing at full spin.) Dominion's Breakers, Hegemon's Gatlings, the crawler-line Needle guns, Syzygy's flak
  and the flare line's Scatter guns start slow and wind up over about three seconds of sustained fire,
  reaching 4 to 5 times their starting fire rate. They also eject spent casings and glow brighter as they spin.
* **Burst lasers.** Prominence, Cachalot rockets, Sunfall and Maelstrom missiles and both Ragnarok
  warheads detonate into a ring of short piercing laser bursts.
* **Fancier effects.** Every bullet of the new units has shock rings, spark bursts, glowing trails and light.
  Heavy shells add a full explosion with embers. Tier 8–10 units go down in a large death explosion.
* **Tiamat's strategic silo.** Tiamat (T10 naval) carries a silo on its spine. When it has a target up to
  **600 blocks** away, the blast doors slide open with rotating hazard markers. The Abyssal Warhead swells
  and charges as rings collapse into it, then launches in a pillar of smoke. The warhead is shielded
  (8000) and armoured, leaves lightning in its wake, and flies to the exact point the silo aimed at. It
  detonates for 36,000 damage across 40 blocks, with a ring of 16 burst lasers and 60 lightning bolts. The doors
  slam shut after launch and the next warhead rises from below over 32 seconds.

### Support boats: healing nukes

The support boats no longer carry lasers. Their launchers aim themselves at the **most damaged ally in
range** (units count extra). When nothing needs mending, they aim at the nearest enemy. Each warhead flies
to that point and detonates, healing allied units and blocks and damaging enemies around it.

| Warhead | Fired by | Radius | Heals units | Heals blocks | Enemy damage |
|---|---|---|---|---|---|
| Mercy | Glaucus, Hexabranch | 5.5 blocks | 8% + 200 | 10% | 240 |
| Grace | Tethys, Chromodoris | 9 blocks | 12% + 600 | 14% | 700 |
| Absolution (shielded) | Hexabranch, Chromodoris | 15.5 blocks | 18% + 2000 | 22% | 2400 + lightning |
| Seraph (tiny, in swarms of 10–24) | Thalassa | 3 blocks | 3% + 120 | 4% | 90 |

Launcher hatches open before each salvo. Repair beams still heal units directly.

### The Amalgam

The **Amalgamator** (16×16, researched after the Ground Assembler) is a fusion "reconstructor". Bring
one of each tier-10 unit within **45 blocks** of it: Paramount, Genesis, Nyxarach, Oblivion, Tiamat, Apeiron
and Thalassa. Naval units must reach it by water. It drags each unit in, which the bar on the block shows. Once
all seven are inside, it spends 90 seconds and 8000 surge alloy, 8000 phase fabric, 10000 plastanium,
12000 thorium, 12000 silicon and 24000 power/s welding them into one **Amalgam**.

* **Body:** the seven hulls cut along jagged lines, slightly mis-aligned and welded onto a scrap frame
  with glowing weld beads, riveted patch plates and scrap spikes. It looks uneven and hastily put together on purpose.
* **Stats:** 10.5M health, 92 armor. It stands on **24 legs**, stomps everything under its feet, and
  **lurches**: a heavy surge forward, then a long drag, over and over.
* **Weapons, placed crudely and unevenly across the hull:**
  - three sets of giant quad-barrel **spin-up gatlings**
  - four **missile hives** firing Maelstrom hunter-killers
  - five **Sunfall** pods
  - the signature weapon of every unit fused into it: Worldbreaker, Big Bang, Void Maw, Nihil, Primordial,
    Infinite and the Choir
* **Abilities:** every ability of every earlier unit (the strongest of each kind), plus hangars for all seven escort types.
  These are force field, repair, status, energy and shield-regen fields, a shield arc, armor plating, lightning
  trail and suppression field, with hangars for Spirocts, Arkyids, Zeniths, Antumbras, Oxynoes, Megas and Quads.
* **Screech:** it lets out a metallic screech whenever it loses another 3% of its health.

Support units fly with the vanilla Defender AI (escorting and shielding their allies); the combat
units are the ones the neural AI drives.

### Assembly (v3.4)

Tiers 6–10 come from three **Synapse Assemblers** that work like Erekir's tank, ship and mech assemblers.

| Block | Size | Lines | Power | Coolant |
|---|---|---|---|---|
| Ground Assembler | 9×9, 27×27 build area | Dagger, Nova, Crawler, Tank, Hover | 2400/s | 30 cryofluid/s |
| Air Assembler | 9×9, 27×27 build area | Flare, Mono | 2400/s | 30 cryofluid/s |
| Naval Assembler | 9×9, 27×27 build area (must be on water) | Risso, Retusa | 2400/s | 30 cryofluid/s |

* **Pick the line** by tapping the assembler; the buttons show each line's tier-6 unit.
* **Pick the tier** with **Tier Amplifiers** (3×3). Place them on the edge of the build area, facing in. None builds tier 6, one builds tier 7, and four build tier 10.
* **Feed it** by payload conveyor: two units of the tier below, plus components.

| Tier | Ingredients | Time |
|---|---|---|
| 6 | 2× T5 unit, 3 Reinforced Frames, 2 Fusion Cores | 6 min |
| 7 | 2× T6 unit, 5 Frames, 4 Cores | 9 min |
| 8 | 2× T7 unit, 8 Frames, 6 Cores | 13 min |
| 9 | 2× T8 unit, 10 Frames, 9 Cores | 18 min |
| 10 | 2× T9 unit, 15 Frames, 12 Cores | 25 min |

**Components** are 4×4 blocks you build in a Heavy Block Constructor (or place and pick up), then send in as payloads:
* **Reinforced Frame:** 600 silicon, 400 plastanium, 200 thorium.
* **Fusion Core:** 400 surge alloy, 300 phase fabric, 100 metaglass.

The five Synapse reconstructors (Pentative to Nonative) are removed. Vanilla reconstructors still make tiers 1–5, and the tank and hover lines still upgrade through them up to tier 5.

In the campaign the Ground Assembler researches after the Tetrative Reconstructor, and each new unit after the unit it
upgrades from. Every build cost stays under a Nucleus core's item cap.

All unit, weapon and turret art is drawn from scratch in Mindustry's own style; no vanilla sprite is copied or enlarged.
* **Units:** the three vanilla greys with plates stacked dark-to-light. Each plate has a darker rear edge and a few
  small slots and holes, kept at the same pixel scale on every unit.
* **Accents:** the line's colour. Team colour goes in -cell sprites, so enemies show their own team colour.
* **Tiers:** each tier keeps its vanilla line's look and adds more of it:
  * Dagger line: more shoulder pods and leg struts.
  * Nova line: more forward prongs.
  * Crawler line: more abdomen segments.
  * Flare line: more crescent wing arcs.
  * Mono line: more diamond rings.
  * Risso line: Omura-style bow forks.
  * Retusa line: more front fingers.
* **Turrets:** the vanilla turret palette, lit from the side so each facet's mirror image is the opposite tone,
  with ammo-coloured stripes on block-style bases.

---

## Turrets

| Turret | Size | What it does | Cost |
|---|---|---|---|
| **Ragnarok** (nuclear silo) | 6×6 | Fires one huge guided nuke every 40 s at ground targets **up to 500 blocks away** (minimum 30 blocks). Uses 30 items per shot. Needs 1800 power/s plus coolant. | 12000 copper, 12000 lead, 9000 silicon, 8000 titanium, 7000 thorium, 4000 plastanium, 3000 phase fabric, 4000 surge alloy, 3000 metaglass |
| **Requiem** | 8×8 | An enormous Foreshadow for killing tier-10 units. Instant rail shot across **162 blocks** that pierces everything in line and detonates around every target it passes through. Ammo (24 per shot): **surge alloy** 60k + 20k blast with lightning, **phase fabric** +62 blocks range and deeper piercing, **plastanium** 40k + 12k blast that bursts into 18 heavy shards, **blast compound** 30k + a 40k, 21-block blast that sets fires. 2700 power/s + coolant. | 9000 copper, 5000 metaglass, 7000 silicon, 4500 plastanium, 4500 surge, 2500 phase, 6000 thorium |
| **Behemoth** | 10×10 | A gigantic quad-barrel Spectre: huge shells at 24 tiles/s across **175 blocks**. **Graphite** 1400 damage at 2.8× fire rate, **thorium** 4000 and piercing, **phase fabric** 3200 with +100 blocks range, **pyratite** 2600 + 4000 explosion that sets the area on fire. | 12000 copper, 6000 graphite, 8000 thorium, 5000 plastanium, 5000 surge, 8000 titanium, 6000 silicon |
| **Eventide** | 9×9 | A gigantic Meltdown: a beam five tiles wide and **100 blocks** long held for 8 s, melting armor. 8400 power/s + coolant. | 10000 copper, 6000 lead, 5000 graphite, 5500 surge, 7000 silicon, 2000 phase, 3000 plastanium |
| **Tempest** | 4×4 | Throws six chains of electrifying lightning (95 dmg each) at air and ground, range 37 blocks | 1200 copper, 900 lead, 800 silicon, 600 titanium, 250 surge |
| **Bulwark** | 3×3 | Point-defence laser that shoots incoming shells and missiles out of the air, range 32 blocks | 400 silicon, 300 titanium, 250 thorium, 80 phase fabric |

**Ragnarok ammo**

* **Phase fabric warhead**: slower (speed 5), with 9000 health and 24 armour, wrapped in a 6000-HP
  force shield, so it survives flying through turret fire and point defence. Detonates for 11000
  damage in a 21-block radius.
* **Surge alloy warhead**: twice as fast (speed 10) but lightly armoured. Detonates for 18000 damage
  in a 25-block radius and releases 40 lightning bolts that electrify everything nearby. It also
  sparks lightning along its flight path.

The warheads are real missile units, so enemy turrets and Bulwarks can shoot them down.
Ragnarok and Requiem research after Foreshadow, Behemoth after Spectre, Eventide after Meltdown; Tempest and Bulwark research after Lancer.

---

## Titanic walls

12×12 walls, each holding 3× the health of the same area of vanilla walls, with heavy armour.
They keep their material's special effects. Each is drawn as a bigger, more powerful version of the
vanilla large wall: its design enlarged, plus eight satellite copies of its motif, a machined seam and rivets.

| Wall | Health | Armor | Cost | Special |
|---|---|---|---|---|
| Titanic Copper Wall | 138,240 | 22 | 1728 copper | – |
| Titanic Titanium Wall | 190,080 | 30 | 1728 titanium | – |
| Titanic Plastanium Wall | 216,000 | 34 | 1440 plastanium, 576 metaglass | absorbs lasers, blocks power nodes |
| Titanic Thorium Wall | 345,600 | 42 | 1728 thorium | – |
| Titanic Phase Wall | 259,200 | 38 | 1728 phase fabric | reflects bullets (higher chance than vanilla) |
| Titanic Surge Wall | 397,440 | 48 | 1728 surge alloy | releases lightning when hit |

Each one researches after the vanilla large wall of the same material.

---

## Upgraded factories

Each upgraded factory is a bigger, more powerful version of the vanilla factory. The vanilla design is
enlarged, keeping its exact palette and shapes. Colossal adds four satellite crucibles, weaves or vents in
the corners, and Titanic adds eight, each with its own flame or weave animation. Every cycle (same cycle time
as vanilla) uses the inputs of 4 / 9 / 16 vanilla factories and gives more than they would.

| Tier | Vanilla equivalents | Inputs per cycle | Output per cycle | Power |
|---|---|---|---|---|
| Industrial | 4 | 4× vanilla | 5× vanilla (×1.25 efficiency) | 3.6× vanilla |
| Colossal | 9 | 9× vanilla | 12× vanilla (×1.33) | 8.1× vanilla |
| Titanic | 16 | 16× vanilla | 28× vanilla (×1.75) | 14.4× vanilla |

Available for the Graphite Press, Silicon Smelter, Kiln, Plastanium Compressor, Phase Weaver, Surge Smelter,
Pyratite Mixer, Blast Mixer and Cryofluid Mixer (27 blocks). Sizes are 4/6/8 tiles (Surge Smelter
6/9/12). Example: a Titanic Silicon Smelter takes 16 coal and 32 sand every 40 ticks and makes 28
silicon. Each tier researches after the one below it, starting from the vanilla factory. They cost
1.5× the materials of their modules plus silicon/titanium (Industrial), plastanium/thorium
(Colossal) or phase fabric/surge alloy (Titanic).

---

## Infrastructure

Every block is a bigger, more powerful version of the vanilla one, and researches after it.

| Line | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|
| Drills (after Blast Drill, 2.3 titanium/s) | **Fracture Drill** 5×5, 7.2/s | **Seismic Drill** 6×6, 17/s | **Tectonic Drill** 8×8, 56/s |
| Oil (after Oil Extractor) | **Deep Oil Rig** 4×4, 2× oil per tile | **Abyssal Oil Rig** 5×5, 3× per tile | **Mantle Siphon** 6×6, 4.4× per tile, also works on plain ground |
| Conveyors (after Titanium, 10/s) | **Hyper Conveyor** 20 items/s | **Arc Conveyor** 30 items/s | **Quantum Conveyor** 60 items/s |
| Shields (after Force Projector: 13 blocks, 750 HP) | **Aegis Projector** 4×4, 25 blocks, 6000 HP | **Bastion Projector** 5×5, 37 blocks, 16000 HP | **Citadel Dome** 6×6, 52 blocks, 45000 HP |
| Menders (after Mend Projector: 11% / 4 s) | **Restoration Projector** 3×3, 20 blocks, 20% / 2.8 s | **Renewal Projector** 4×4, 32 blocks, 28% / 2.2 s | **Rebirth Spire** 5×5, 50 blocks, 40% / 1.5 s |
| Overdrive (after Overdrive Dome: 250%) | **Overdrive Spire** 4×4, 350%, 40 blocks | **Hyperdrive Dome** 5×5, 450%, 56 blocks | **Chronos Dome** 6×6, 600%, 81 blocks |

* **Drills:** mine any ore over their whole footprint. The drill rates above were measured on titanium with no water. Per tile of ore they mine 2×, 3.3× and 6× as fast as a Blast Drill, and harder ores slow them down far less. Water boosts them by 2×, 2.3× and 2.6×.
* **Oil rigs:** need sand, water and power.
* **Conveyors:** the Titanium Conveyor moves 10 items/s.
* **Shields:** take phase fabric as a booster for more radius and health, and coolant for faster regeneration.
* **Menders:** take phase fabric as a booster.
* **Look:** the shield projectors and menders are drawn the same way as the vanilla blocks they come from. Each tier
  keeps the vanilla layout and adds more of its own rings, braces and emitters, plus a symbol in the middle that
  gets more elaborate each tier:
  * **Shields:** a diamond, then a four-point star, then an eight-point star, all in team colour.
  * **Menders:** a cross, then a cross in a diamond, then a radiant cross.

---

## Blastanium

**Blastanium** is an unstable explosive, about twice as explosive as blast compound. Containers holding it
make huge explosions when destroyed.

**Recipe:** 4 blast compound, 3 sand, 3 coal and 1 phase fabric, plus oil (15/s) and power, every 1.5 s.

| Mixer | Size | Inputs per cycle | Blastanium per cycle |
|---|---|---|---|
| **Blastanium Mixer** (after Blast Mixer) | 3×3 | 1× | 1 |
| **Industrial Blastanium Mixer** | 6×6 | 4× | 5 |
| **Colossal Blastanium Mixer** | 9×9 | 9× | 12 |
| **Titanic Blastanium Mixer** | 12×12 | 16× | 28 |

Turrets that fire Blastanium:

* **Cataclysm** (new, 6×6, after Ripple): a giant Ripple that only takes Blastanium.
  - Four-shell salvos at ground targets up to 137 blocks away.
  - Each shell: 14,000 damage in a 17-block blast, plus 10 cluster charges and fire.
* **Requiem:** Blastanium rail shot, 32k + 60k in a 26-block blast with cluster charges and fire.
* **Behemoth:** Blastanium shells, 2.4k + 8k in a 14-block blast with shrapnel and fire.
* **Ripple and Cyclone (vanilla):** both accept Blastanium shells and flak. These explode harder than
  blast compound, set fires and apply Blasted.

---

## Cores

Each core is placed over the one before it, just like upgrading a vanilla core. You need the materials in the
core you're upgrading, so every cost fits within the previous core's storage.

| Core | Size | Storage | Unit cap | Core unit | Cost |
|---|---|---|---|---|---|
| **Core: Vanguard** (over Nucleus) | 6×6 | 20,000 | +32 | **Epsilon**: 650 HP, mines titanium, 1.6× build speed | 11k copper, 11k lead, 8k silicon, 6k titanium, 7k thorium |
| **Core: Monolith** | 7×7 | 32,000 | +40 | **Zeta**: 1,400 HP, mines thorium, homing missiles | 18k copper/lead, 14k silicon, 12k titanium/thorium, 6k plastanium |
| **Core: Paragon** | 8×8 | 60,000 | +52 | **Eta**: 3,200 HP, mines every ore, repair field, healing bolts | 30k copper/lead, 24k silicon, 20k titanium/thorium, 12k plastanium, 6k phase, 8k surge |
| **Core: Apotheosis** | 10×10 | 100,000 | +72 | **Ascendant** (below) | 60k copper/lead, 30k metaglass, 55k silicon, 50k titanium/thorium, 40k plastanium, 35k phase, 40k surge, 25k Blastanium |

The four new cores continue the Shard → Foundation → Nucleus design. Each one adds another raised ring and
bolts, and has a team-coloured sigil that grows more intricate. Apotheosis's sigil is an eye inside a radiant crown.

The Epsilon, Zeta and Eta continue the vanilla Alpha → Beta → Gamma line with the same chunky plates and
team-coloured core. Each tier adds a pair of forward prongs (Zeta gains missile pods, Eta a repair halo).

**The Ascendant** is a seraph:
* **Look:** six blade wings around a great eye, inside three gyroscope rings whose rims are covered in eyes.
* **Animation:** the rings are wide halos well outside its body. They spin, tumble through one another and glow.
* **The eye:** it follows your mouse cursor while you pilot it, glows, and blinks now and then. Other
  players' Ascendants look where those players aim, and AI-controlled ones look at their target.
* **Stats:** 72,000 health, 34 armour, 9× a Gamma's build speed, and it mines every ore.
* **Weapons:** the eye fires the healing Sunlance (2,600 damage, heals blocks it hits). The wings hold spin-up
  autocannons, missile hives and a point-defence ward.
* **Abilities:** a 12,000-HP force field, a repair field, an overclock field and a shield field for
  everything around it.

---

## Turret ammo (v2.0)

| Turret | New ammo |
|---|---|
| Duo | thorium (piercing), surge alloy (lightning) |
| Scatter | plastanium (shrapnel flak), surge alloy (lightning flak) |
| Hail | blast compound, surge alloy, Blastanium |
| Salvo | surge alloy, Blastanium |
| Ripple | surge alloy, phase fabric (+10 blocks range), Blastanium |
| Fuse | surge alloy (lightning shrapnel), phase fabric (longer reach) |
| Swarmer | plastanium (frag missiles), Blastanium |
| Cyclone | phase fabric (longer range), Blastanium |
| Spectre | surge alloy, plastanium, Blastanium |
| Foreshadow | phase fabric (+15 blocks range), Blastanium (explosive rail) |
| **Ragnarok** | thorium warhead (super-armoured, corrodes), plastanium cluster warhead (24 bomblets), Blastanium warhead (biggest blast and a firestorm). Phase and surge warheads as before. |
| **Requiem** | thorium (deepest piercing), pyratite (fire). It now has 7 ammo types. |
| **Behemoth** | surge alloy (lightning), plastanium (shrapnel), silicon (homing, fast fire), blast compound. It now has 9 ammo types. |
| **Cataclysm** | blast compound, pyratite (firestorm), surge alloy (lightning), phase fabric (+50 blocks range), plastanium (20 cluster charges), alongside Blastanium |
| **Tempest** | now an ammo turret (still needs power): silicon, surge alloy (stronger), phase fabric (longer chains), Blastanium (heaviest) |

Eventide (beam) and Bulwark (point defence) still run on power alone. Lancer and Arc are the same in vanilla.

---

## Payload logistics

Three tiers of each block, sized 5×5 (Heavy), 8×8 (Titan) and 12×12 (Colossal). All of them are **Serpulo**
blocks: they research from the Payload Conveyor, Payload Router and Mass Driver, and their art uses Serpulo's
palette.

| Block | What it does |
|---|---|
| Heavy / Titan / Colossal **Payload Conveyor** | Moves blocks and units up to its own size (5 / 8 / 12), faster each tier. The Colossal one carries T9 units. |
| Heavy / Titan / Colossal **Payload Router** | Splits payloads to the sides, configurable by filter. |
| Heavy / Titan / Colossal **Payload Loader** | Fills items (24 / 60 / 144 per load) and liquids into blocks up to its size that are brought in as payloads, then sends them on. |
| Heavy / Titan / Colossal **Payload Unloader** | Empties the items and liquids from payload blocks (12 / 30 / 72 per tick) and recovers their stored power. |
| **Payload Catapult** (5×5) | Payload mass driver: launches payloads up to 4.5×4.5 (blocks or units) up to **250 blocks**. |
| **Payload Railgun** (8×8) | Payloads up to 7.5×7.5, up to **500 blocks**. |
| **Orbital Payload Cannon** (12×12) | Payloads up to 11.5×11.5, up to **1000 blocks**. |
| Heavy / Titan / Colossal **Block Constructor** (5×5 / 8×8 / 12×12) | Builds **any block up to its own size** as a payload, from that block's normal build materials fed in by conveyor. Tap it to pick the block. Pair it with the launcher of the same size to ship whole buildings across the map. |

Link two launchers of the same kind by tapping one, then the other.
Example: a Colossal Block Constructor builds a Titanic wall, a Colossal Payload Conveyor carries it to an
Orbital Payload Cannon, and the cannon throws it 1000 blocks to the front line. Example: load a container with a
Titan Payload Loader, throw it 500 blocks with a Payload Railgun, and empty it with a Titan Payload Unloader.

---

## Maps

Three survival maps come with the mod. Find them under **Play → Custom Game**.

| Map | Size | Theme |
|---|---|---|
| **Glacial Rift** | 600×600 | Frozen tundra: snow fields, ice sheets, frozen lakes and rivers, rocky outcrops, and a cold sea to the east. |
| **Verdant Expanse** | 1000×1000 | Temperate country: grassland, moss and dirt, pine forests, winding rivers, ridge-line mountain ranges, and a wide ocean and inlet to the east. |
| **Shattered Continent** | 3000×3000 | A whole continent in latitude bands: frozen north, a rocky belt, temperate heartland, desert and salt flats, then ash fields and slag pools in the south. An ocean lies to the west. |

* The player starts with a Nucleus on a central plateau, a starting stock of resources, and ore nearby.
  Rarer ores (titanium, thorium) are found further out.
* Enemy land spawns sit on the map edges with cleared valleys to the core. Naval waves come from a spawn
  in the open sea and use a water channel that ends in a bay near the core.
* **No terrain walls (v3.5):** no rock walls or trees anywhere, and all water is shallow, so you can build on it and wall the enemy off wherever you like. Boulders remain and can be broken.
* **Waves (100 s apart, 5 min before the first):** all seven unit lines take part (dagger, crawler, flare,
  nova, mono, risso and retusa). Each line climbs a tier at waves 1, 13, 29, 51, 76 (vanilla T1–T5), then
  101, 136, 171, 211 and 256 (Synapse T6–T10), staggered by a few waves per line. Each tier fades out two
  tiers later, so the enemy mix keeps climbing, and later waves get shields.
* The first wave of every new Synapse tier is led by a **Guardian** (boss) of that unit.
* **Wave 300: the Amalgam.** One spawns, as a Guardian.
* The enemy uses the Synapse neural AI, so it gets smarter the longer you play.

**Hardware note:** Shattered Continent has 9 million tiles. It needs about 1 GB of free memory and takes
a minute or more to load (about 3 minutes on a slow 2-core server). Use a desktop, or a server started with
`-Xmx2g` or more. The other two maps load in a few seconds.

---

## Files

```
mod.hjson                 mod metadata
icon.png                  mod icon
scripts/main.js           neural AI controller, rewards, persistence
scripts/brain.js          actor-critic brain (one per domain)
scripts/nn.js             tiny MLP + Adam library
scripts/ui.js             settings category and Neural Command panel
scripts/angel.js          the Ascendant's spinning rings and cursor-tracking eye
scripts/blocks.js         shield phase boost, extra ammo for vanilla turrets
scripts/fx.js             spin-up guns, warhead guidance, support targeting, healing, Amalgamator fusion, lurch and screech
brain/pretrained.json     starting brain used on first launch
content/units/*.hjson     36 new units (incl. the Amalgam) + 9 missile units (Ragnarok/Tiamat warheads, Sunfall, Maelstrom, 4 healing nukes)
content/items/*.hjson     Blastanium
content/blocks/*.hjson    4 cores, 3 assemblers, the Tier Amplifier, 2 components + the Amalgamator, 7 turrets, 10 hidden ammo libraries for vanilla turrets, 18 infrastructure blocks, 4 Blastanium mixers, 6 titanic walls, 27 factories, 18 payload blocks
maps/*.msav               Glacial Rift, Verdant Expanse, Shattered Continent
content/statuses/*.hjson  the Amalgam's lurch
sounds/amalgam-screech.ogg the Amalgam's metallic screech
sprites/                  unit, weapon and block sprites
bundles/bundle.properties UI text
```

## New in v2.5: Tanks and Hover gunships

Two new ten-tier trees. Their first tiers come from the Ground Factory. Tiers 2–5 upgrade through the vanilla reconstructors; tiers 6–10 come from the Ground Assembler. Neither tree takes part in the Amalgam fusion. Both appear in the waves on the bundled maps.

* **Tanks:** Pike, Halberd, Ironclad, Juggernaut, Colossus, Warden, Tyrant, Goliath, Titanus, Armageddon.
  * They drive on animated treads, built on Erekir's TankUnit.
  * They are slow and turn before they move, but they are heavily armoured and crush small units under their treads.
  * Weapons go from cannons and machine guns, through artillery and rail cannons, up to the Armageddon's shrapnel-storm main gun.
* **Hover gunships:** Skiff, Cutter, Corsair, Marauder, Reaver, Scourge, Ravager, Devastator, Annihilator, Hurricane.
  * They skim over land and water alike on lift skirts with side fans, and can't drown.
  * They are fast raiders armed with guns, laser bolts, lances, beam cannons, flak and missile pods.

**Also in v2.5:**
* **Shading:** every unit has stronger shading and chunky armour bulk around its outline, like Anuke's units.
* **Flare line:** swept-wing strike craft.
* **Naval line:** pointed hulls with metal stabiliser fins.
* **Crawler line:** a wide hammerhead again, in the new style.
* **Paramount:** now the largest and widest unit in the mod. Two armoured silos on its back launch Worldender nuclear warheads, like Tiamat's.
* **Launched warheads:** they are now the same size as the warhead shown charging in the silo.
* **Weapon animations:** varied by weapon type: recoiling barrels with flaring muzzle brakes, sliding breeches, counter-rotating gatling barrels and shrouds, missile lids, petal hatches and racks, opening emitter prongs and venting heat plates.

## New in v2.6: Power, deconstruction and the Gargantuan tier

**Power**

| Block | Size | Input | Output | Notes |
|---|---|---|---|---|
| Petroleum Turbine | 4×4 | Raw oil, 36/s | 1,560/s | No refining needed |
| Surge Discharge Reactor | 5×5 | Surge alloy, 1.5/s | 9,600/s | Explodes violently if destroyed |
| Unit Shredder | 8×8 | Units, by payload conveyor or ordered to enter it | Up to 12,000/s | Runs until its stored energy is spent |

The Unit Shredder grinds each unit up and stores energy equal to that unit's full build cost, including every reconstructor upgrade. Expensive units keep it running far longer: a Reign powers it for minutes, an Amalgam for hours. The stored energy is kept when you save.

**Payload Deconstructors** come in Heavy (5×5), Titan (8×8), Colossal (12×12) and Gargantuan (16×16). Each takes apart any unit or block fed in and refunds everything it cost to build, reconstructor upgrades included.

**The Gargantuan payload tier (16×16)** has a conveyor, router, loader, unloader, block constructor and deconstructor. The conveyors and routers carry units up to 40 tiles across, enough for the Amalgam. The **Stellar Payload Cannon** launches any block, or any unit including the Amalgam, up to 1,750 blocks.

**Outposts on the bundled maps:** Glacial Rift has 5, Verdant Expanse 10 and Shattered Continent 24.
* Each one is a core zone held by a hostile garrison, with a core, turrets and walls. Outposts further from your base are stronger.
* Destroy an outpost's core to capture it. The zone lets you upgrade that core in place, and rich ore lies outside the walls.
* The enemy waves can capture outposts too.

## New in v2.7

* **Crowd fusion (Settings → Synapse):** to reduce lag on the huge maps, enemy units of the same type that crowd close together fuse into one unit of the next tier.
  * By default 4 units fuse into 1, and only while the enemy has more than 60 units.
  * You can switch fusion off, set how many units it takes and change that threshold.
  * Bosses, players' units and core units never fuse.
* **Tanks:**
  * About 2.4× tougher than before.
  * Every reconstructor upgrade costs two full sets of that reconstructor's materials and takes about 1.7× as long.
  * The Pike costs more at the Ground Factory and takes 40 s to build.
  * Their turrets now always draw above the hull.
* **Titanic Door (12×12):** a huge gate. Tap it to open or close; open, it lets even the largest units through. Closed, it is as tough as a Titanic Titanium Wall.
* **Bundled maps:** far fewer terrain walls, trees and boulders, about 3–4% of each map, to leave room for the mod's gigantic blocks.

## New in v2.8

* **Quantum Batch Conveyor:** a stack conveyor that carries batches of 100 items (a plastanium conveyor carries 10) at 2.5 times the speed. It costs plastanium, phase fabric and surge alloy.
* **Escalating shapes:** the Flare, Risso, Tank and Hover lines change silhouette with every tier, and the top tiers have unique hulls.
  * **Flare line:** delta, then canard fighter, then winglet interceptor, then swing-wing bomber, then the Oblivion's spiked flying wing.
  * **Risso line:** from a pointed hull with fins up to trimarans with armed outriggers.
  * **Tanks:** boxy, then wedge glacis, then casemate sponsons, then dozer ram, then superheavy. The Armageddon is a land battleship with a full-width prow shield, citadel ring and buttress spikes.
  * **Hover line:** wedge, then pontoon, then catamaran, then trimaran, then the Annihilator's four-hulled arrowhead and the Hurricane's manta.
* **Healing nuke silos:** Chromodoris (one silo) and Thalassa (two) launch giant healing warheads, Sanctuary and Covenant. They seek out damaged allies and restore whole armies.
* **Hurricane:** a charged, pinpoint lance that fires 1,300 world units (about 160 blocks).
* **Armageddon:** titanic four-barrel gatlings that spin up and hose mini-nuke mortar shells.

## New in v2.8.1

* **The neural AI is rewarded for merging.** Each enemy unit that fuses into a higher tier through crowd fusion earns a bonus. The bonus is a little larger the more tiers the merge gains, and it is capped so it never outweighs actually fighting. Over time the enemy learns to bunch up (its Regroup tactic) and merge into stronger units. Merges are counted in the Synapse stats panel and saved with the brain. Crowd fusion must be switched on for this to happen.

## New in v2.9

* **Spore cultivators:** Spore Nursery (4×4), Spore Grove (6×6) and Spore Ark (8×8).
  * They produce 6, 18 and 40 spore pods per cycle.
  * The Spore Ark is a sealed biosphere that needs no water at all, but costs a lot of materials and power.
* **Spore presses:** Industrial, Colossal and Titanic Spore Press (4×4, 6×6, 8×8). They turn pods into far more oil.
* **Oil Skimmer:** a 1×1 micro drill that can only be built on water. It pumps 3 oil per second from the seabed and uses 66 power per second.
* **Illuminators** (Effect tab): Floodlight (3×3), Arc Beacon (6×6) and Lighthouse (10×10). They are very cheap and use little power, and light radii of about 52, 125 and 275 blocks.
* **Range:** the Chronos Dome and the Citadel Dome now both reach 200 blocks.
* **Team colour:** upgraded cores and force projectors now show team colour in the build menu and the placement preview.
* **Neural AI:** an enemy unit that goes 5 minutes without dealing any damage is penalised, and again every further 5 minutes. Idle penalties are counted in the Synapse stats panel.

## New in v3.0: Unloaders

| Unloader | Items per second | Notes |
|---|---|---|
| Unloader (vanilla) | 11 | |
| Rapid Unloader | 25 | |
| Plastanium Unloader | 50 | |
| Surge Unloader | 100 | |
| Quantum Unloader | 240 | Directional, like Erekir's duct unloader: pulls from the block behind it and pushes into the block in front |

The illuminators have moved from the Power tab to the Effect tab, next to the vanilla Illuminator.

## v3.0.1

* Synapse content is now explicitly Serpulo-only. None of its blocks, units or items show on Erekir, and Erekir's own reconstructors, refabricators and turrets are left untouched.

## New in v3.1: Disassemblers

Each one breaks scrap and slag into random materials, faster and with more kinds of output per tier:

| Disassembler | Size | Speed | Outputs |
|---|---|---|---|
| Reclamation Disassembler | 5×5 | about 9 items/s | 7 kinds: adds copper, lead and coal |
| Molecular Disassembler | 7×7 | 20 items/s | 10 kinds: adds silicon, metaglass and plastanium |
| Atomic Disassembler | 9×9 | 40 items/s | Every Serpulo material (16 kinds), including metaglass, silicon, plastanium, pyratite, spore pods, blast compound, phase fabric, surge alloy and Blastanium |

## New in v3.2: Melters and Magma Taps

| Block | Size | Input | Slag per second |
|---|---|---|---|
| Industrial Melter | 3×3 | 24 scrap/s | 60 |
| Colossal Melter | 5×5 | 60 scrap/s | 160 |
| Titanic Melter | 7×7 | 150 scrap/s | 525 |
| Magma Tap | 3×3 | Power only | 24 |
| Deep Magma Tap | 6×6 | Power only | 156 (third-tier stats) |

The Magma Taps draw slag straight out of the ground on any solid floor, and work faster on hot rock and magma rock.

## v3.3: Factory declutter

Every upgraded factory line now has a single upgraded tier, its old final tier, researched straight from the vanilla factory. Each one makes twice what it used to for 75% of the power:

| Block | Now |
|---|---|
| Titanic factories (graphite press, silicon smelter, kiln, plastanium compressor, phase weaver, surge smelter, pyratite mixer, blast mixer, cryofluid mixer) | 3.5× the output of 16 vanilla factories |
| Titanic Blastanium Mixer | 56 Blastanium per cycle |
| Titanic Melter | 1,050 slag/s |
| Titanic Spore Press | 960 oil/s |
| Atomic Disassembler | 100 items/s |
| Spore Ark | 48 pods/s |

The Industrial and Colossal tiers, the Reclamation and Molecular Disassemblers, and the Spore Nursery and Spore Grove are removed. All vanilla blocks and the base Blastanium Mixer stay. In existing saves, any of the removed blocks will be gone.

## v3.4: Unit assembly

The five Synapse reconstructors are replaced by the Ground, Air and Naval Assemblers, the Tier Amplifier and two component blocks (Reinforced Frame, Fusion Core). See *Assembly* under *New tiers*. In existing saves, placed Synapse reconstructors will be gone. Crowd fusion and the Amalgamator work as before.

## v3.4.1
* Fixed assemblers sometimes ending up with extra drones. Each assembler now re-adopts its own stray drones and removes any beyond its six.

## v3.5
* **Maps:** every terrain wall and tree is gone from the three bundled maps, and all deep water is now shallow water you can build on. Naval units still sail on it.
* **Titanic walls stop anti-air fire.** The six Titanic Walls and the closed Titanic Door absorb bullets that can only hit air units (flak and the like) when they pass over. Those bullets damage the wall instead.
* **Everything is 10% cheaper:** every Synapse block (including the Reinforced Frame and Fusion Core, so assembly too), the first tank and hover units, and the tank reconstructor surcharge (a tank upgrade now takes 1.8 sets instead of 2).

## v3.6: Surge Drill
A 4×4 surge-alloy pneumatic drill (Production tab, researched from the Pneumatic Drill). It costs 81 copper, 54 graphite, 36 silicon and 27 surge alloy, needs no power, mines up to thorium (4.6 thorium/s on full coverage), and is boosted by water.

| Ore (full coverage, no water) | Surge Drill | Pneumatic Drill |
|---|---|---|
| Sand | 8.7/s | 0.6/s |
| Copper / lead | 7.1/s | 0.53/s |
| Coal | 6.0/s | 0.48/s |
| Titanium | 5.2/s | 0.44/s |

Each ore tile is mined about three times as fast as under a pneumatic drill, so one Surge Drill matches 12–14 pneumatic drills.

## v3.7: Rare ammo
Every Serpulo item turret, vanilla and Synapse, now gets **4× the ammo per item** from thorium, plastanium, phase fabric, surge alloy, blast compound, pyratite and Blastanium. Common ammo (copper, graphite, silicon, lead, sand, scrap, metaglass, titanium) is unchanged, and Erekir turrets are untouched. The Surge Drill now mines thorium too.

## v3.7.1
* **Overdriver** (1×1, Effect tab, researched from the Overdrive Projector). Costs 9 lead, 7 silicon, 5 plastanium, 5 thorium and 3 surge alloy, and uses 24 power/s. Tap it, then tap up to four buildings within 9 tiles to link them, like a power node; tap a linked building again to unlink it. Linked buildings run 200% faster (3× speed). It boosts nothing else, and links are kept when you save.
* **Build menu order:** every Synapse block is now listed lowest to highest tier, family by family (payload conveyors, routers, loaders and so on each go small to Gargantuan; titanic walls follow the vanilla wall order). Synapse blocks still come after the vanilla blocks in each tab.
* **20% less power** for every Synapse block that uses power.
* v3.7.2: fixed a crash when selecting or linking an Overdriver.

## v3.8: Bridges
| Block | Range | Speed | Cost | Power |
|---|---|---|---|---|
| Titanium Bridge Conveyor | 4 (like the bridge conveyor) | 22 items/s, 2× the bridge conveyor | 7 lead, 7 titanium, 4 graphite | none |
| Quantum Phase Conveyor | 16 | 240 items/s, 8× the phase conveyor | 14 lead, 14 graphite, 11 silicon, 9 phase fabric, 5 surge alloy | 48/s |

Both are in the Distribution tab, researched from the vanilla bridge they upgrade. To reach 240 items/s the Quantum Phase Conveyor needs to be fed that fast, for example from several inputs or quantum conveyors.

## v3.9: Small payload tiers
| Size | Blocks | Unlocks from |
|---|---|---|
| **Light (2×2)** | Light Payload Conveyor, Router, Loader, Unloader, Deconstructor, Block Constructor, and the **Payload Sling** launcher (75-block range, throws 2×2 payloads since v4.1.1) | the vanilla Payload Conveyor / Router and Mass Driver |
| **Compact (3×3)** | Compact Payload Loader, Unloader, Deconstructor, Block Constructor, and the **Payload Ballista** launcher (137-block range, throws 3×3 payloads since v4.1.1) | the matching Light block |

Serpulo already has 3×3 payload conveyors and routers, so the Compact tier adds the 3×3 blocks that only Erekir had. The Heavy (5×5) through Gargantuan (16×16) tiers are unchanged. Each block handles payloads up to its own size.

## v4.0: Micro payload blocks and charged payloads
* **Micro (1×1) payload blocks**, none of which use power: Micro Payload Conveyor, Router, Loader, Unloader, Deconstructor and Block Constructor. They carry or handle 1×1 payloads (small blocks and units like daggers, flares and novas).
* **Payload Flinger** (1×1, no power, v4.0.1): a tiny launcher that throws payloads up to **2×2** to another Flinger up to 40 blocks away. It unlocks from the Payload Sling.
* **Payload loaders charge any powered building**, not only batteries. A building brought in as a payload gets an internal charge worth two minutes of its full power use, filled in at most 10 seconds. It runs on that charge while it is a payload, so a mender, turret or projector keeps working as it rides payload conveyors. Placed back down, it uses its grid as normal and keeps any leftover charge for the next trip. The Micro loader charges for free; the others charge while powered. Charges are not kept when you save and reload.

## v4.1: Quantum Phase Conduit
A phase conduit with **32 tiles of range** (the phase conduit has 12) and 400 liquid capacity (4×). Liquid tab, researched from the Phase Conduit. Costs 27 metaglass, 14 titanium, 11 silicon, 9 phase fabric and 4 surge alloy, and uses 38 power/s.

## v4.2: Payload Silo
* **Payload Silo** (6×6, cheap: copper, lead, graphite, silicon, titanium). Feed it blocks of any size by payload conveyor and it stores them, up to **250,000 tiles** of block area in total (a 500×500 area). That's 250,000 1×1 blocks, or about 976 Gargantuan 16×16 ones. Its bar shows how full it is. Blocks are stored as types, so they come back out empty. Everything inside is lost if the silo is destroyed or deconstructed. Units can't be stored.
* **Silo Unloader** (3×3). Place it touching a silo, tap it and pick one of the stored blocks; it pushes them out of its front one at a time as payloads.

## v4.3
* **Payload unloaders work again.** v4.0's charging change had been applied to the unloaders as well (they are a kind of loader in the game's code), which stopped them unloading. Fixed in every size.
* **Bigger assembler build areas** so the largest units no longer spawn into the assembler: Ground 45×45, Air 46×46, Naval 45×45 tiles (they were 27×27).
* **Paramount** is back to a normal step up from Autarch (about 1.3× its size, like every other tier), with its silos and warheads scaled down to match.
* **Support healing nerfed** to 40% on every Synapse unit: heal-on-hit, repair fields and repair beams, shield-regen fields, and the healing nukes. Support lines (Nova, Mono, Retusa) also regenerate their own force fields 40% slower.
* **Faster assembly:** T6 takes 4 min 10 s (10 s more than a T5 in the Tetrative Reconstructor), then T7 4:25, T8 4:45, T9 5:10, T10 5:40.
* **Payload Silo stores units** too, each keeping the health and shield it went in with. The Silo Unloader lists stored units alongside blocks.
* **Identitum:** a new item, made in the 3×3 **Identitum Forge** from water, 3 surge alloy, 1 plastanium and 1 thorium.
  * **Identitum walls** in 1×1, 2×2, 6×6 and 12×12. They absorb lasers, block power links and deflect some bullets, and the 12×12 one stops anti-air fire like the other titanic walls.
  * **Identitum Matrix** (4×4 component): identitum, titanium, graphite, pyratite and silicon. Tier 9 recipes need 4, tier 10 recipes need 8.
  * Identitum is now part of the cost of the Rebirth Spire, Citadel Dome, the three assemblers, the Amalgamator, the Tectonic Drill, the Titanic Door and every Titanic wall.
* **Colossal walls (6×6)** for copper, titanium, plastanium, thorium, phase and surge: half the side of a Titanic wall, so two line up with one.
* **Size picker:** blocks that come in several sizes now show only their smallest size in the build menu. Select it and a **Size** menu opens on the left edge of the screen listing every size; tap one to place it. This covers walls, menders, force and overdrive projectors, lights, cores, every payload block, drills, oil rigs, magma taps and the titanic factories.
* **Database order:** Synapse units are listed tree by tree, smallest to largest.
* **Sprite edges:** unit, weapon and turret sprites that touched the edge of their image had their outlines clipped; they now have a margin.
* **Health above 2,147,483,647:** unit health in Mindustry is not an integer, so real health isn't capped. The cap you saw is the wave editor's health graph, which converts its total to an integer for the axis; it's a display limit in the base game.

## v4.4: Attacker boats
* **Bowhead:** the railgun turns twice as fast, charges in half the time and only fires once it is on target, so it tracks the cursor properly.
* **Cachalot:** its four big turrets are now heavy artillery: twin barrels that recoil one after the other (no more side-to-side wiggle), heavy shells with a real artillery sound. The little side nubs still slide out before firing. Its rockets fly twice as far.
* **Leviathan:** twice the range (its artillery and Maelstrom missiles). The loose fins at the front of its main gun are gone.
* **Kraken:**
  * Its own main gun, the **Ruin**: one huge recoiling barrel, firing three-shell bursts.
  * Missile silos open their doors to show the loaded missiles, which sink back down as they fire and rise again as it reloads.
  * Point defence replaced by **three triangular Javelin launchers** (bow and both sides). Javelins bite into whatever they hit and small grinders pummel it for 5 seconds (up to 6 javelins per target).
  * A **forward shield** arc that bounces enemy missiles back at their side and destroys missile units that hit it.
* **Tiamat:**
  * Charge effects are orange-gold instead of cyan.
  * Missile silos open like the Kraken's.
  * A giant **bow harpoon**: it drags the unit it hits to the bow (anything up to Tiamat's own size, except the Amalgam), the bow jaws swing open, and burning, oil-soaked saws shred it for 5 seconds before letting go.

## v4.5: Support boats
* **Glaucus:** open missile pods show their Mercy missiles until launch. Its two turrets are now Navanax-style emitters firing three-shot burst lasers that automatically pick the most damaged ally to heal, or an enemy to burn. A forward arc shield, and its deck builds Polys.
* **Tethys:** six missile pods (was two). Two bomb pods lob **healing bombs** that zap enemies with lightning as they fly and heal allies where they land. Its side hatches swing open over two wide side shields, and it overclocks every ally within 32 tiles.
* **Hexabranch:** no guns. Four **tendrils** trail behind it: they spear any enemy that comes close and latch onto damaged allies, pumping healing into them slowly. Three Flares lift off its deck around the Oxynoe it carries.
* **Chromodoris:** six tendrils; a giant **chaingun** that spins up before firing huge burst lasers that split into nine smaller ones on impact; and a **circular shield** (60,000 strength, recharging) that stops enemy bullets, missiles and lasers until it breaks.
* **Thalassa:**
  * Six clawed tendrils that trail in pairs and **fork apart** to go after enemies. Small enemies are grabbed and crushed in a three-pronged hand; big ones get punched.
  * A **hyper railgun**: its armour shells open and it charges for three seconds while sounding an alarm. The shot detonates at its tip as a **healing nuke**: it damages enemies, heals allied units and blocks, scatters 18 healing electric sparks, teleports in a squad of five allies (Retusas and Oxynoes on water, Novas and Pulsars on land) and leaves a **Bastion Beacon**, a stationary, very tough unit that projects a large shield and repair field for 30 seconds.

## v4.6: The Tiamat grapple and assembled missile pods
* **Tiamat's harpoon is now a four-clawed grapple on a giant chain.** The chain is physically simulated: it pays out behind the grapple in flight, goes slack and coils when there's play in it, and snaps taut under load.
  * The claws are open in flight and **bite shut** on whatever they hit, embedding in the hull where they struck.
  * The winch then drags the prey back. It keeps its own controls, so it can still walk, fly and turn, and a fast unit pulling away makes the winch slip (if the chain stretches past ~110 tiles it snaps). Anything too slow is hauled in, thrashing and throwing up spray.
  * At the bow it is **pulled under and drowned**: it thrashes, sinks into the water (the game's own drowning look) and is killed if it's no bigger than about a T8. Bigger prey takes heavy damage and tears free. The old saws are gone.
* **Support missile pods** (Glaucus and Tethys) are green-lit inside and hold **one** missile each. After every launch the next missile is assembled in the cradle like a unit in an assembler: it fills in behind a sweeping scan line while two emitter beams work on it.
* **For modding:** `scripts/kit.js` is a small toolkit the unit scripts now share: weapon positions and muzzles, a bullet-hit and bullet-spawn registry, per-weapon draw overlays, a verlet rope with a chain renderer, and ready-made splash / bite / snap effects.

## v4.7: Smoother grapple and new sounds
* **The Tiamat's grapple no longer jitters on its prey.** The claws now track the bite point smoothly, the thrashing sways instead of shaking at random, and the winch eases the prey in rather than yanking it every frame.
* **Ten new sound effects** (made with the ElevenLabs sound-effect generator):
  * Missile silos grind shut after each launch (Tiamat, Paramount, Chromodoris, Thalassa silos), and the Kraken and Tiamat Maelstrom hatches clang shut when they stop firing.
  * The grapple has its own sounds: the cannon firing, the claws biting, the chain winching (a loop that plays while prey is dragged), the chain snapping, and a splash as prey is pulled under.
  * The Thalassa's hyper railgun has a new discharge (the charge alarm stays), the tendrils hit with a wet strike, and the Kraken's javelins grind as they saw in.
* **For modding:** `kit.onFall(test, frac, warmup, fn)` fires when a weapon's reload or warmup drops below a threshold (used for the door sounds). `kit.sound(name)` loads a sound from the mod's `sounds/` folder once and caches it.

## v4.8: Paramount feeds, real minigun spin, new weapon art
* **Paramount rework.** The Worldbreaker lasers are gone. Two **Skewer** rails fire hyper-fast slugs on chains: a slug that hits embeds in its target and drags it to the Paramount's chest. As the prey closes in, the **whole hull opens**: the chest plates split apart, the prow lifts, the haunch armour swings out, and a furnace glows inside. The prey is held at the chest between two **giant saws** while two **Inferno flamethrowers** roast it. Anything up to about a T8 is destroyed; bigger prey takes a beating and is thrown clear. Then the hull closes. The Infernos also burn anything that gets close.
* **Rotary guns really spin.** Miniguns, gatlings, flak and scatter guns, needles and chainguns draw a real barrel cluster that turns: barrels sweep across it, the far ones darker, with clamp rings over them. The cluster winds up as the gun warms up and runs down when it stops (it no longer shakes side to side).
* **New weapon sprites** for every modded unit weapon except the boats reworked in v4.4–v4.6. They follow vanilla's construction: chamfered plate stacks, cylinder barrels with collars and orange bore stripes, fins on the outer side of mirrored guns, and moving parts that slide over the housing.
  * The Imperator's main gun no longer has floating pieces (its rails are now whole parts).
  * The Autarch's side guns are single-bore mortars.
* **Walkers never stop to shoot.** No weapon applies "unmoving" or "slow" to its own unit any more (Dagger line and similar).
* **Footstep shockwaves** for T8+ walkers: a ring and a puff of dust each time a foot lands.
* **Smoother animations:**
  * Silo bay doors, and the Thalassa's railgun shells, close slowly after a launch instead of snapping shut.
  * The Thalassa's three-pronged hands clench into fists when punching.
  * The Tiamat's grapple claws are centred on the hub, and its harpoon turret no longer jitters once the prey reaches the bow.

## v4.9: Nova line rework
* **Magnetar:** its two small rear lasers are now **repair beams** that heal nearby units and buildings.
* **Blazar:** its rear guns are **Uplinks**. They call down pinprick lasers from orbit on anything up to 175 tiles away, with a short targeting reticle before each one hits. They do very little damage, but they never stop.
* **Singularity:** the Horizon laser is replaced by the **Cascade**, a burst-laser gatling.
  * It winds up very slowly while it has a target: about 25 seconds from cold to full speed (8× the starting fire rate), with the barrels visibly spinning faster.
  * At full speed its armour shells swing open and the **Collapse** fires a gigantic sustained beam for about 5 seconds. Then it has to wind up again.
* **Hypernova:** a **70-tile telescoping crane** with an electromagnetic clamp.
  * When you control it: click a friendly unit to pick it up. It hangs from the clamp, which follows your aim; click again to set it down.
  * Under AI control, it ferries slow allies from the rear to the front.
  * Units are always set down where they can stand. Land units are never dropped into deep water.
* **Genesis:** the Horizon laser is replaced by **Heavens**, which calls down a colossal beam from orbit. The beam burns everything under it for 8 seconds and sets fires, and it follows the Genesis's aim the whole time: your cursor, or the AI's target. So you can drag it across a base.
* **Fix:** the v4.8 footstep shockwaves threw an error every frame for legged walkers (the Nova and Crawler lines' big units), so those units never got shockwaves. They work now.

## v4.9.1
* **Genesis Heavens now follows your cursor properly.** When you control the Genesis, the beam reads your cursor directly. It also moves much faster now: it eases after the cursor, at up to about 70 tiles a second. Before, it crawled at about 11 tiles a second, so it looked like it wasn't following.
* **The crane no longer kills naval units carried over land.** A unit lifted by the Hypernova's crane is airborne until it is set down. Naval units no longer die for being over land, and land units no longer drown over deep water. If the Hypernova dies mid-lift, its cargo is set down on the nearest spot it can survive on.

## v4.9.2
* **Genesis Heavens really follows the cursor now.** A bug in the aim code pulled the beam toward the map's bottom-left corner instead of your cursor. Fixed.

## v5.0: Crawler tree rework
* **Two new status effects:**
  * **Fear:** the unit runs 40% faster but takes **double damage**.
  * **Wither:** the unit turns sickly (a blighted tint over its sprite and drips of rot), slows to 55% and rots quickly: 360 damage a second plus 0.2% of its max health a second.
* **Heavier legs:** Theraphos, Nephilos, Arachnarch and Broodmother have thicker, bulkier armoured legs, with bigger joints and three-clawed feet.
* **Theraphos:** its fangs now fire **sapping lasers**.
* **Nephilos:** unchanged, apart from the legs.
* **Arachnarch:** much faster (0.45 → 0.68). Its hive lobs **Fear bombs** that burst into a ring of ten sapping lasers; everything hit is struck with Fear.
* **Broodmother:** faster still (0.405 → 0.78). Its hive fires long-range **Blight mortars**, reaching about 100 tiles. Everything in the blast Withers, and **enemy menders within 12 tiles shut down for 12 seconds**; they crackle while disabled and come back on by themselves.
* **Nyxarach is no longer a spider.** It is a flying sapping fortress: a six-winged armoured core with a great eye.
  * Three great wheels covered in eyes circle it like a biblically accurate angel, each tumbling in its own plane.
  * The wheels hang on springs, so they **lag behind when it moves**, swing past when it stops and settle. The outer wheels lag the most, and they spin faster while it fires.
  * It has six sap drains on its wings, its void maw, and an energy field.
  * Its pod bay calls **orbital drop pods**: a targeting ring opens, a pod streaks down from orbit and slams in, then its petals open and it deploys a **Theraphos and two Arkyids**. Deployment respects the unit cap.

## v5.0.1
* **Nyxarach's rings are now physical metal**, not recoloured copies of the Ascendant's glowing rings:
  * the inner ring is a toothed gear rim with riveted plates;
  * the middle ring is a heavy segmented armour band set with six lidded eye-lenses;
  * the outer ring is an orrery lattice of twin rails and zigzag struts.
* The glow is gone. Each ring shows the thickness of its band as it tilts and casts its own shadow on the ground, and its plates, teeth and struts make the spin easy to see.

## v5.0.2
* **Nyxarach's rings are drawn from real 3D geometry**, so they no longer depend on very large images (the likely reason they didn't appear for some players).
  * Each ring is a lit metal hoop: plate seams, gear teeth, eye-lenses and a lattice of twin rails with cross-ties. They are shaded by a fixed light as they really turn, sorted in depth around the body, and cast shadows on the ground.
  * They still lag behind on springs and spin faster while Nyxarach fires.
  * When the rings first draw, the game log shows `[Synapse] ophanim: drawing Nyxarach's rings`.
* **For modding:** `scripts/solid.js` is a small top-down 3D renderer for animations: oriented planes, lit quads, boxes and rings, depth-sorted through the sprite batch, with ground shadows.

## v5.1: The Spar
**The Spar** are a new enemy faction (team 13): an organic colony that grows across the map.
* **Growth:**
  * **Veins** creep over open ground, leaning toward the nearest untouched ore deposit.
  * Ore they reach is **corrupted into blight**, which can no longer be mined. Where there's room on a deposit, a **Node** buds.
  * Solid **terrain walls** near the colony are overgrown into armoured **Spar Hives**.
  * Your buildings block their growth. Every piece of Spar tissue (veins, nodes, hives and hearts) can be destroyed like any other building.
* **Nutrients:** glowing pulses travel outward along the veins from every node and heart. Nodes digest the blight around them and grow Spar organisms:
  * **Spar Mite:** a fast biter whose bite Withers.
  * **Spar Spitter:** lobs acid over walls.
  * **Spar Brute:** a plated bruiser.
  * **Spar Maw:** rarely, a walking colony that spews acid and births mites.
* **Pacing:** the colony stays quiet for the first 2½ minutes and ramps up over 15 minutes. Its unit count is capped by its size.
* **New map: The Spar Bloom** (600×600, attack mode). You land in the south. Three Spar hearts beat in the north among rich ore fields and rock ridges. Destroy every heart to win.

## v5.2: The Spar evolve
* **Proper sprites** for every Spar organism and every piece of tissue. Each is drawn from its own anatomy: segments, carapace plates, mandibles, acid sacs, wings, eyes, teeth and horns.
* **Evolution:** nodes and hearts **digest** the blight around them. The corrupted ore is used up, and once a node or heart has eaten enough it evolves into a tougher, bigger-looking stage:
  * **Spar Node → Mature Node** (ringed in bone) **→ Elder Node** (crowned with spikes).
  * **Spar Heart → Mature Heart** (wrapped in a ribcage) **→ Ancient Heart** (crowned with horns).
  * Evolved tissue has much more health and armour, grows organisms faster, and is the only tissue that can grow the big ones.
  * Veins around evolved tissue swell into **Spar Arteries**. Hives near an elder node or ancient heart harden into bone **Spar Bastions**.
  * Progress is saved with the map.
* **Eight organisms**, each with its own strengths and weaknesses:

  | Organism | Needs | Strength | Weakness |
  |---|---|---|---|
  | Mite | any node | fast swarms with Withering bites | dies to anything |
  | Spitter | any node | acid lobbed over walls | soft; can't hit air |
  | Stinger | any node | flying wasp that stings air and ground | paper-thin armour |
  | Brute | any node | bone plates shrug off small arms | has to get close |
  | Broodsac | mature node / heart | bursts into 8 mites when killed | slow and soft-skinned |
  | Maw | mature node / heart | acid volleys; births mites | slow |
  | Behemoth | elder node / mature heart | huge armour; crushing, ground-shaking steps | melee only, very slow |
  | Sovereign | ancient heart | drains life to heal itself, rains acid, births stingers | huge, slow target |

* **All Spar burn.** Fire and melting do extra damage that scales with the organism's size, so flamethrowers and incendiaries counter their regeneration.
* **Merging:** Spar crowds now merge up their own chain: mite → spitter → stinger → brute → broodsac → maw → behemoth → sovereign. This works on any map, whatever its rules.

## v5.3: Huge walls, and the Spar grow teeth
* **Huge walls (3×3)** for every wall material that has a 2×2 version: copper, titanium, plastanium, thorium, phase, surge, beryllium, tungsten, reinforced surge, carbide and identitum. They sit between Large and Colossal in the tech tree.
* **Biomass is now a limited colony resource.** Everything the Spar grow is paid for out of one shared pool, shown under the top bar while they're on the map. The pool's maximum grows with how evolved their tissue is, and it's kept in your save. They gain biomass only by:
  * corrupting ore,
  * digesting blight,
  * a slow trickle from their hearts,
  * **killing your units and buildings.**
* **The Spar learn with their own neural network**, separate from the ground, air and naval brains. Its knowledge carries over between saves like the others.
* **Veins grow in vein patterns:** branching strands that reach out from their tips, joined by fleshy strands, and mostly kept apart instead of a solid mat.
* **Corrupted ground:** hearts, nodes and hives turn the ground around them into slowing flesh.
* **More evolution:** Spar Node → Mature → Elder → **Ancestral**; Spar Heart → Mature → Ancient → **Colossal** → **Primordial**.
* **Animated eyes** on every Spar organism. They track the nearest enemy, wander when there is none, and blink.
* **Animated mandibles** on mites, stalkers, ravagers and behemoths. They twitch while idle and snap when biting.
* **Redesigned bodies:** the spitter, brute, broodsac, maw and sovereign now have long, segmented bodies instead of round blobs.
* **New organisms:**

  | Organism | Needs | Notes |
  |---|---|---|
  | Stalker | any node | Small four-legged wolf that pounces on prey. Fragile, and bite only. |
  | Ravager | mature node / heart | Big bone wolf that pounces from far away. No ranged attack. |
  | Hierarch | colossal heart | Four great fleshy arms that seize and crush small units and pound big ones. Can't reach behind itself. |
  | Archon | primordial heart | Six arms, a life-draining beam, and it births stalkers. |
  | Gargantua | primordial heart, end game | Grown only when the colony is huge and very old (20+ minutes after the grace period, with 40,000 biomass). Covered in eyes, leaves pools of Withering **Spar ichor** where it steps, plants new Spar hearts where the colony has none, and births ravagers. |

* The merge chain is now mite → stalker → spitter → stinger → brute → ravager → broodsac → maw → behemoth → sovereign → hierarch → archon.

## v5.3.1
* Fix: the Huge beryllium, tungsten, reinforced-surge and carbide walls now only appear on Erekir, and the Serpulo huge walls only on Serpulo.
* Fix: the Huge (3×3) walls are now in the size picker sidebar with their other sizes, instead of showing up loose in the build menu. Erekir's beryllium, tungsten, reinforced surge and carbide walls got their own families too (1×1 in the menu; 2×2 and 3×3 in the sidebar).

## v5.4: The Spar come alive
* **Eyes you can see:** every Spar's eyes are now bigger, with dark slit pupils that track enemies or look around, and they blink. Before, most were too small to notice.
* **Mandibles fixed:** their roots now sit inside the head under the body, so they no longer float off it.
* **Breathing:** every Spar's body slowly swells and settles. Big ones breathe slower, and all of them breathe faster in a fight.
* **Different legs:**
  * Mite: thin insect legs.
  * Stalker and ravager: muscled wolf legs with clawed paws.
  * Brute: plated beetle legs.
  * Broodsac: fat stubby legs.
  * Maw and gargantua: suckered tentacles.
  * Sovereign: bone spikes.
  * **Spitter, behemoth, hierarch and archon now walk on two legs** like daggers and novas. The behemoth, hierarch and archon crush what they step on.
* **New sounds (made with ElevenLabs):** soft squelching footsteps (much quieter than the old slap), mandible bites, wolf snarls on pounce, arm and foot slams, wet births, evolving tissue, small deaths, and the gargantua's roar.
* **Biomass counter toggle:** Settings → Synapse → "Show The Spar's biomass counter".
* **The Spar brain is now rewarded heavily for feeding the colony:** biomass from a unit's own kills is a large reward, and every Spar gets a small share of what the colony gains.

## v5.5: Wings, voices and more Spar
* **Flying Spar, with their own tiers:** gnat → stinger → harrier → wyvern → dreadwing → skymother. Their wings flap: small ones buzz fast, big ones beat slowly and deeply.
  * **Gnat:** tiny swarming fly.
  * **Harrier:** bone-vaned raptor with piercing stings.
  * **Wyvern:** winged serpent that breathes acid.
  * **Dreadwing:** flying manta that bombs and drains.
  * **Skymother:** floating hive on two pairs of wings that births gnats and stingers.
* **New ground Spar:** the **tick** (a leaping acid bomb) and the **hydra** (three heads on long necks).
* **Redesigns:** the behemoth is now a crab-like shellback with great pincers, the hierarch a cephalopod with a crown of feelers, and the archon a mantis-like centaur with great eyes.
* **Back on spider legs**, with more interesting leg designs: banded hunter legs with bristles and hooked tips, pale-banded long legs on spitters, and armoured titan legs with bone greaves on behemoths, hierarchs and archons.
* **Every Spar has its own voice (ElevenLabs):** small ones chirp, squeak and buzz; big ones growl, snarl and roar like gigantic feral beasts.
* **Biomass from kills now scales with the total health (health + shield) of what was killed**, with a much higher cap. The Spar brain's reward for it grows with the victim's size too.
* **Merging:** ground chain tick → mite → stalker → spitter → brute → ravager → broodsac → maw → hydra → behemoth → sovereign → hierarch → archon; air chain gnat → stinger → harrier → wyvern → dreadwing → skymother.

## v5.6: Neural Sentinels and the Spar take to the sea
* **New unit command: Neural Sentinel.** Select any of your units and pick *Neural Sentinel* from the command bar (eye icon). The units then run on their own learning brain, the **sentinel** brain, and choose between Patrol, Scout, Guard, Engage, Kite, Retreat and Hold.
  * They are rewarded for spotting enemies (more for big ones), for fighting near your buildings, and for staying alive. They are penalised for taking damage, for letting nearby buildings get hurt, and for dying.
  * When a sentinel spots a new enemy group it **pings it on the map** the way a multiplayer ping does, with a label such as *Dagger x3*. Each sentinel pings at most once every 4 seconds.
  * The sentinel brain is saved and carries over between saves like the other brains.
* **The Spar in the water:** Spar tissue now creeps across water as floating **Spar Tendrils** and buds **Sea Nodes**. Once the colony is mature (tier 3), it plants **Sea Hearts** in open water. Water near sea tissue turns into **blood water** and **deep blood water**.
* **Naval Spar**, grown only by sea tissue:
  * **Leech:** tiny swimmer.
  * **Eel:** fast, with swaying fins.
  * **Siren:** trails whip tentacles and spits.
  * **Abyssal:** an armoured anglerfish with a glowing lure and a huge gape.
  * **Tidemother:** a drifting brood-bell full of eggs, trailing a curtain of tentacles.
  * **Leviathan:** an armoured sea-serpent whale with a vast jaw and four grasping arms; it costs 30,000 biomass.
  * Their fins sway instead of flapping.
* **New ground Spar: the Mantid.** A fast mantis with scything forelimbs; it sits between the ravager and the broodsac.
* **More varied designs:** the sovereign is now a spider-queen. Each new organism has its own voice.
* **Fixes:**
  * Wings, mandibles and other loose decorations are now joined to their bodies with flesh stalks, and they no longer get shifted by sprite padding.
  * Spar Tendrils, Sea Nodes and Sea Hearts glow and pulse like land tissue.
* **Merging:** the ground chain gains mantid (after ravager). There is a new sea chain: leech → eel → siren → abyssal → tidemother → leviathan.

## v5.7: The Spar stand alone, and the eclipse line re-armed
* **The Spar are their own team.** The game now knows them by name ("The Spar") instead of "team#13". They also have their own rose-pink team colour, so they no longer look like crux (red) or malis (violet) on the minimap, health bars and team-coloured parts. They are hostile to everyone, crux and malis included.
* **Corona:** the triple flare lasers are now twin **laser gatlings**. They spin up the longer they fire, from a steady pulse to six times that rate after about seven seconds, and you can see their barrels turning.
* **Syzygy:** the rear flak pair is now a pair of **missile pods** that fire salvos of six homing solar missiles.
* **Totality:**
  * Its Sunfall missiles now reach about **175 tiles**, roughly twice as far as before. The ship still closes to laser range itself, and the missiles reach far past it.
  * Every few seconds it calls **small golden orbital lasers** down on up to three enemies near its target (about 1,200 damage each).
* **Occultation:**
  * It now floats inside **two lit 3D rings**, with loose metal parts orbiting it and trailing behind as it moves.
  * It has **seven animated mechanical eyes** that track enemies and blink.
  * Its lasers are gone. Instead it opens a **portal** beside its prey, and a **great mechanical jaw** comes through it, gapes open and bites down for heavy damage.
* **Oblivion:**
  * It has **four rings**, six **satellites** that each spin their own small ring, a toothed **halo** over its head and a cloud of drifting parts.
  * Its **ten eyes follow where it is aiming**.
  * It calls **nuclear barrages from orbit**: seven warheads, each with a warning reticle, fall from the sky onto the target area and detonate in fireballs and mushroom smoke. This happens about every 26 seconds.
  * It summons **mechanical arms through portals**, two at a time:
    * Large enemies and buildings get **punched** twice with a heavy shockwave.
    * Small enemies are **grabbed**, lifted, squeezed and **crushed in the fist**.
  * It keeps its lasers.
* The new effects use vanilla sounds for now. If custom clips are added under `sounds/` (`eclipse-portal`, `eclipse-jaw`, `eclipse-punch`, `eclipse-crush`, `eclipse-orbital`, `eclipse-nuke-warn`, `eclipse-nuke`), the game uses them instead.

## v6.0: The Spar get serious
* **New map: War of Four Powers** (900×900, attack mode). It has four fortified corners:
  * **You (Sharded)** hold the south-west.
  * **The Spar** fester in the south-east.
  * **Crux** holds the north-east and **Malis** the north-west.
  * **Defences:**
    * The human-style bases each have about 44 turrets in four rings: lancers up to foreshadows and meltdowns, plus Synapse's Ragnarok, Cataclysm, Tempest and Bulwark. Your turrets start loaded and powered.
    * Each of those bases also has two continuous rings of great walls with gates, force projectors and menders.
    * The Spar citadel is a primordial heart inside a web of arteries, ten organs, every tier of flesh turret and a ring of bone bastions.
  * **Armies:** Crux and Malis raise ever larger armies, climbing from daggers to the Synapse top tiers over about 40 minutes. The Spar grow.
  * **Rivalry:** the three AI factions fight each other as much as you. Destroy every enemy core to win.
* **Real melee:** every Spar bite is now an actual strike. The organism lunges at whatever is in reach of its mouth, with a slash, a crunch and Wither. No more little lasers.
* **Size follows health:** a wounded Spar visibly shrinks (down to 70% near death) and swells back as it regenerates.
* **Spar organs and materials:** the colony grows organs that turn biomass into five materials.
  * **Tough Biofilm** comes from the Biofilm Vat.
  * **Lectic Fluid** comes from the Lectic Gland.
  * **Caustic Bile** comes from the Bile Cyst.
  * **Bone Marrow** comes from the Marrow Forge.
  * **Umbral Ink** comes from the Ink Sac.
  * **Sharing:** materials are stored in the tissue itself and shared by everything connected to it. Touching counts, diagonals included. Only organisms and turrets grown from a network can use that network's materials.
  * **Costs:**
    * Armoured Spar need biofilm.
    * Flyers need lectic fluid.
    * Acid Spar need bile.
    * Giants need marrow.
    * Hunters need ink.
  * **HUD:** the Spar line under the top bar shows the colony's totals.
* **Flesh turrets:** the colony grows its own turrets on the side of its tissue facing its enemies. As the colony matures and its materials allow, they evolve through six tiers:

  | Tier | Turret | What it does |
  |---|---|---|
  | 1 | Thorn | Flicks barbs. A dagger survives it for a while. |
  | 2 | Bile Spitter | Lobs acid. |
  | 3 | Lectic Polyp | Fires chain lightning at air and ground. |
  | 4 | Bone Lancer | Throws piercing bone spears. |
  | 5 | Gorge | A bile mortar with splash damage. |
  | 6 | Heartspine | A lectic-charged bone spear that does 300,000 damage. **Five shots kill a final-tier unit.** |
* **Giant Spar, one for every class:**
  * **Devourer** (ground, 32M HP): a walking mouth. It **inhales**, dragging everything nearby toward its maw, swallowing small units whole and grinding big ones. Its twelve legs crush whatever they land on.
  * **Tempest** (air, 9M HP): a lectic storm-beast. It lashes nearby units with lightning and **calls bolts down from the sky** across a wide area.
  * **Maelstrom** (sea, 18M HP): a living whirlpool. It **drags every ship and ground unit around it into a spiral** and grinds the ones at the centre, while six great arms pull down anything in reach.
* **Camouflaged hunters, the Skulker and the Phantom:**
  * After a moment without fighting, they **fade into the ground**. While hidden they are nearly invisible, take a third of the damage, and **confuse every enemy near them**: confused units drift off course and fire slowly and weakly.
  * Then they **pounce** for a crushing strike (6,000 damage for the Skulker, 60,000 for the Phantom), and hide again.
* **New sounds (ElevenLabs):** voices for the Devourer, Tempest, Maelstrom and the hunters, and wet spits for the flesh turrets.

## v6.0.1: Performance
* **Strand drawing:** Spar strands (veins, arteries, tendrils) no longer run a script per tile every frame. Their base sprite is cached by the game, and their links and pulse are drawn per 16×16 chunk from prebuilt vertex arrays, a handful of draw calls per chunk. Looking at the Spar citadel used to cut the frame rate to a quarter; now it costs about as much as any other base.
* **No more periodic stutters:** the colony's network maps and feeding scans are spread across many frames instead of running all at once every few seconds.
* **Lighter citadel:** the Spar citadel on War of Four Powers is now a web of spokes and rings (about 2,800 tissue instead of about 6,900), the way a colony actually grows.

## v6.1: Earth-shaking steps
* **Big walkers crush terrain:**
  * Every legged or mech unit of size 40 or more smashes the terrain walls (rock, ice, sand and the like) and boulders under its feet as each foot lands, vanilla or Synapse alike.
  * The bigger the unit, the wider the crater: from a single tile for the smallest giants to about 6 tiles across under a Spar Devourer's foot.
  * Big units now slowly chew paths through ridges instead of only walking around them.
  * Buildings are not affected; the map's outer edge is never broken.

## v6.2: The Spar's economy
* **Blight wells:** corrupted ore is no longer used up.
  * **Income:** every blight tile the colony holds (with Spar tissue nearby) is a well that yields 0.1 biomass a second, and adds 30 to its storage. The more ore it corrupts and keeps, the richer and bigger it gets.
  * **Losing wells:** cut its tissue away from a field and that field stops paying.
  * **Evolution:** hearts and nodes still evolve from the blight in their reach.
  * **HUD:** the Spar line shows how many wells it holds.
* **Saving up:** when it isn't under attack, the colony now and then picks something big it can afford within about 12 minutes, such as a Sovereign, a Hierarch or a giant, and saves for it.
  * While it saves, only a quarter of its income goes to other organisms, and turrets stop upgrading. That goal's materials are set aside too.
  * As soon as it can afford the goal, it grows it.
  * Under attack it stops saving and spends everything on defence.
  * **HUD:** shows "saving for …" with progress, or "defending".
* **War of Four Powers:** the Spar citadel now starts with eight blight fields inside its web (about 600 wells), so it earns from the first minute instead of only from kills.
* The Spar HUD line is split into two lines so it fits the screen.

## v6.3: Walls, rewards and supplied fortresses
* **The Spar grow walls:**
  * When an enemy comes within reach of a flesh turret, heart or node, the colony grows an arc of **bastions** in front of it, on the side the enemy is on.
  * It then fuses them: four bastions in a square become a **Carapace Wall** (2×2, 24,000 HP, costs biofilm). A carapace with walls around it becomes a **Bone Rampart** (3×3, 95,000 HP, absorbs lasers, costs bone marrow).
  * Walls respect its savings.
* **The Spar brain learns to value the colony:**
  * Every Spar is rewarded for the biomass the colony gains while it lives (wells, kills, ore) and for the materials its organs make.
  * Every Spar is punished hard when a heart is damaged: 5% of a heart's health costs every Spar as much as several kills earn.
* **War of Four Powers defences are fully supplied:**
  * Every turret, mender, force projector and overdrive dome that needs power now has a power source touching it.
  * Every ammo turret has an item source feeding it its best ammo, so the defences keep firing instead of running dry.
  * Checked: all 165 blocks supplied, all powered at 100%.

## v6.4: War of the Spar
* **A new map, "War of the Spar"** (760×760). Four Spar colonies fight for one world, each with its own citadel, neural network, biomass, materials and HUD line:
  * **The Spar** (rose), north;
  * **The Azure Spar** (blue), east;
  * **The Verdant Spar** (green), south;
  * **The Violet Spar** (purple), west.
  * A rich, open centre has ore worth fighting over.
* **You watch from a sealed pocket** in the south-west corner: a core inside a ring of rock and a moat.
* **On this map only, your team is invincible and untargetable:**
  * Your units and buildings take no damage; anything that gets through is healed straight away.
  * No AI, turret, Spar colony, Spar ability or neural network will pick you as a target, and bullets pass through your units.
  * Every rule is put back the moment another map loads, so all other maps play as before.
* **Under the hood:**
  * The Spar colony and its economy now run once per Spar team. Any map can host up to four colonies by placing hearts for teams 13–16.
  * Kills, income and materials are credited to the right colony, and each colony's network is rewarded for its own gains.
  * Map tags: `synapse.sparwar` turns the watcher rule on; `synapse.spar.maxTissue` caps each colony's size.

## v6.5: Goals, workers and building
* **The neural net can now choose goals as well as reactions.** Alongside Advance, Engage, Kite, Flank, Hold, Regroup and Retreat, every learning unit can pick:
  * **Hunt** the weakest enemy unit it can see.
  * **Snipe** the nearest turret or building.
  * **Siege** the nearest enemy core.
  * **Seize** the nearest ore field its team doesn't hold.
  * **Guard** its own most threatened core or heart.
  * **Scout** a rich ore field elsewhere on the map.
  * **Slip**: carry on with its current goal while holding fire.
* **How goals behave:** units path around walls to reach their goals. Whether they fight on the way is up to them, but the rewards favour fighting. Reaching a seized or scouted field earns a small reward.
* **Existing training carries over:** saved brains are widened in place. Every old reaction keeps its learned behaviour, and each new goal starts as a copy of the closest old action.
* **Worker Spar**, in four tiers, have a learning brain of their own ("builder"):
  * **Spar Tender**: walls, Nurture Pods and Mending Nodes.
  * **Spar Weaver**: also War Glands.
  * **Spar Mason**: also Outposts; builds bigger wall lines.
  * **Spar Architect**: grows Carapace Walls outright and the longest lines.
* **What workers can build** (paid for with biomass, plus biofilm or lectic fluid for some):
  * **Wall**: an arc of bastions between the worker and the nearest enemy. These fuse into carapaces and ramparts as before.
  * **Nurture Pod**: biomass for the colony, more on ore.
  * **Mending Node**: heals Spar units and tissue nearby.
  * **War Gland**: gives nearby Spar Frenzy (+25% damage, +15% speed, +20% fire rate).
  * **Outpost**: a new node at least 14 tiles from the colony, which the colony grows out from to take new ground.
* **Workers learn what helps; nothing is scripted.** They are rewarded for:
  * damage their walls absorb;
  * health their menders restore;
  * allies their glands drive into a Frenzy;
  * biomass their pods make;
  * outposts planted;
  * a share of everything the colony gains, with the same heavy penalty when a heart is hurt.
  * Failed builds cost a little. Over time workers should learn to wall off attacks, back the army with menders and glands, and use outposts to capture and conquer.

## v6.6: Ten levels for every Spar block
* **Every Spar block can now be raised from level 1 to level 10.** That covers hearts, nodes, organs, flesh turrets, walls, pods, menders, glands and tissue.
* **Workers do the upgrading, and only up close.** The worker brain has a new learned action, **Upgrade**. When chosen, it raises the most worthwhile building within the worker's reach by one level. Workers sense whether something upgradable and affordable is in reach, and they decide whether upgrading is worth it.
* **What it costs:** colony biomass (more for big blocks and high levels), plus stored materials from level 3 up: biofilm, then lectic fluid from level 6, bone marrow from level 8 and umbral ink from level 9. Upgrades may use at most half of what the colony is saving.
* **What each level gives:**
  * every block: +35% health and a little regeneration;
  * organs: +30% materials made;
  * turrets: +12% fire rate;
  * Nurture Pods: +35% biomass;
  * Mending Nodes: stronger, wider healing;
  * War Glands: wider and longer Frenzy.
* **Rewards:** workers are rewarded for useful upgrades. They take over credit for the building they raised, so its future output counts toward their learning.
* **On the map:** levels show as pips under the block, in the colony's colour. Level 10 gets a gold frame. Levels are stored in the map, so they survive saving and loading.
* **Existing training carries over:** brains from v6.5 or earlier are widened automatically. Upgrade starts as a copy of Support.

## v6.7: Laser-proof walls, editor support, Verdant Expanse (Spar)
* **Spar walls absorb lasers.** Bastions, Carapace Walls and Bone Ramparts stop enemy lasers dead, like plastanium walls do, and they don't conduct power lasers. Spar lasers still pass through their own walls. Workers already earn credit for damage their walls soak, so this makes walls worth more against laser armies.
* **Map editor support.** While the editor is open, a **Spar panel** appears at the top of the screen:
  * **Team buttons** for the four Spar colonies (Rose, Azure, Verdant, Violet). The editor itself only offers the six base teams.
  * **A palette of every Spar block:** hearts, nodes, tissue, organs, flesh turrets, walls and worker buildings. Clicking one selects it with the pencil tool.
  * **A settings button** that opens the map's Synapse rules:
    * how many hearts each colony has;
    * **Spar war** (the player's team is invincible and untargetable, as on War of the Spar);
    * the **colony size cap**;
    * **Crux** and **Malis armies**.
  * Settings are saved in the map, and the panel can be collapsed.
* **New map: "Verdant Expanse (Spar)".** An exact copy of Verdant Expanse with a single Spar Heart for the Rose Spar, planted on open land as far as possible from your core and the enemy spawns. Nothing else is changed. Left alone, it grows into a colony; in testing it reached about 200 tissue blocks in 3 minutes.

## v6.7.1: Crate and storage sizes
* **New block: Crate**, a one-tile container (effect category; 25 titanium). It holds 80 of each item. Next to a core it adds to the core's storage, like a container, and unloaders can take from it. It's researched straight from Core: Shard.
* **The size picker now covers storage:** Crate (1×1), Container (2×2) and Vault (3×3). The build menu shows only the Crate. Select it and the size menu on the left lets you switch to the container or vault.
* The size menu now also updates while the game is paused.

## v6.8: Strike craft, hoverships take off, new Spar, Spar nerf
* **Spar nerf:**
  * Every Spar building has half the health it had.
  * Corrupted-ore wells make 45% less biomass.
  * Organs brew 45% fewer materials.
  * Nurture Pods make about half as much biomass.
* **New flying line, the strike craft** (tiers 1–5 from the Air Factory and reconstructors, 6–10 in the Air Assembler):
  * **Kestrel:** needle-gun interceptor.
  * **Merlin:** escort fighter with guided rockets.
  * **Harrier:** cannon and guided micro-missiles.
  * **Goshawk:** a rotary cannon that spins up, plus a missile swarm.
  * **Peregrine:** a piercing rail spike, cluster bombs and an afterburner.
  * **Gyrfalcon:** twin rails, point defence and missile drones.
  * **Condor:** a carrier wing launching missile drones in waves, with flak and a force field.
  * **Lammergeier:** a gunship with a heavy rail cannon, heavy missile drones and an EMP burst.
  * **Roc:** a strategic bomber with a beam lance, heavy missile salvos and carpet-bombing runs.
  * **Simurgh:** the flagship, with orbital spears, carpet bombs, swarms of missile drones, twin lances, a shield arc and an energy field.
* **Hoverships reworked:** each tier has its own mix of weapons and abilities.
  * **Skiff:** jinks sideways out of fire.
  * **Cutter:** drops wake mines.
  * **Corsair:** chain lightning.
  * **Marauder:** flak, plus a field that overclocks allies.
  * **Reaver:** homing torpedoes and a shield field.
  * **From Scourge up, the hoverships fly** and fire guided missile drones like Erekir's Quell and Disrupt:
    * **Scourge:** stops enemy repairs.
    * **Ravager:** plasma missiles that burst into lightning, and a laser battery.
    * **Devastator:** rail cannons, heavy missile racks and a force field.
    * **Annihilator:** a sweeping continuous beam and heavy missile salvos.
    * **Hurricane:** a cyclone of missile drones and the eye of the storm, a vortex that drags enemies together under falling lightning.
* **Six new Spar species**, all grown by the colonies:
  * **Spitter:** acid artillery.
  * **Leaper:** springs on prey from up to 28 tiles away.
  * **Siphon:** drains the nearest enemy to heal the Spar around it.
  * **Thornback:** fires bone spines in every direction when hurt.
  * **Bloater:** bursts into acid and five mites when killed.
  * **Gorger:** a brute that flies into a Frenzy below half health.

## v6.8.1: Unit order fix
* Units are now listed line by line, smallest to biggest, everywhere the game lists them (core database, unit pickers). Mindustry loads a mod's unit files alphabetically, so lines read like Condor, Goshawk, Gyrfalcon, Harrier, Kestrel… Now each line runs from tier 1 up:
  * Kestrel → Simurgh, Skiff → Hurricane, Pike → Armageddon, and the tier 6–10 extensions of the vanilla lines.
  * Then the core units.
  * Then the Spar organisms by size, then the Spar workers by tier.
  * Missiles and warheads come last.

## v6.8.2: Lighter on memory
* All scripts were audited for runaway loops and per-frame memory leaks; none were found. The mod loads and plays at about 400 MB of Java heap on the test client.
* Texture memory cut by about 21% (from 138 to 108 million sprite pixels):
  * Fully blank sprites (empty team-colour layers and heat layers) shrink to 2×2.
  * Unit bodies and team-colour layers lose their empty borders symmetrically, so nothing moves on screen.
* The game packs all sprites into graphics memory at startup, and also generates outlines and icons. On computers with integrated graphics (video memory shared with system RAM) this was the heaviest part of loading the mod.

## v6.8.3: Strike craft in the waves
* **Glacial Rift, Shattered Continent, Verdant Expanse and Verdant Expanse (Spar)** now send the strike line in their waves, on the same schedule as every other line:
  * Kestrels from wave 1, Merlins from 13, Harriers from 29, Goshawks from 51, Peregrines from 76;
  * Gyrfalcons from 101, Condors from 136, Lammergeiers from 171, Rocs from 211, Simurghs from 256.
  * Each of tiers 6–10 arrives led by a shielded guardian.
  * Each tier fades out two tiers later, as with the other lines.
* **War of Four Powers:** the crux and malis armies now also raise hoverships and strike craft.
* War of the Spar and Spar Bloom have no waves; their Spar colonies already grow the new Spar species.
* Terrain, buildings and all other waves on the patched maps are unchanged.

## v6.9: Industrial factories
* **An affordable mid tier for every upgraded factory:** Graphite Press, Silicon Smelter, Kiln, Plastanium Compressor, Phase Weaver, Surge Smelter, Pyratite Mixer, Blast Mixer, Cryofluid Mixer, Melter, Spore Press and Blastanium Mixer.
* Each **Industrial** factory is twice the vanilla footprint: 4×4, or 6×6 for the 3×3 machines, and 3×3 for the Melter. It takes four machines' worth of input per cycle and gives 1.25× their output. Example: the Industrial Silicon Smelter turns 4 coal and 8 sand into 5 silicon.
* **Cheap:** about three vanilla machines' materials plus 60 silicon and 40 graphite. The Industrial Silicon Smelter costs 90 copper, 75 lead, 60 silicon and 40 graphite. Each is researched straight from its vanilla factory.
* **Size picker:** pick the vanilla factory, then choose 2×2 / Industrial / Titanic from the size menu on the left.

## v6.10: The Miasma line (flying debuffers)
* **Ten flying units** that do little damage themselves but leave enemies crippled.
  * **Tiers 1–5** come from the Air Factory and reconstructors:
    * **Mote:** sapping needles.
    * **Wisp:** tar spray.
    * **Haze:** corrosive bolts and freezing mist.
    * **Miasma:** shock darts and spore shells.
    * **Pall:** disarming flak and corrosive guns.
  * **Tiers 6–10** come from the Air Assembler:
    * **Blight:** a withering spore field and tar mortars.
    * **Pestis:** blight drones and a sapping, slowing field.
    * **Plague:** a disarming beam and a melting field.
    * **Contagion:** a life-leech beam and frost drones.
    * **Pandemic:** every field at once, plus electrify, disarm and an enemy-repair suppression field.
