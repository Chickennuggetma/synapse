// Synapse — every AI-controlled enemy combat unit is driven by a learning neural network.
// Knowledge is stored in <Mindustry data folder>/synapse/brain.json and shared by every save,
// map and sector, so the enemy keeps getting better the more you play.

const $synCore = Core, $synMath = Math, $synVars = Vars, $synLog = Log, $synTime = Time, $synEventType = EventType, $synUnits = Units, $synMathf = Mathf;
let PROF = require("profiler");       // v14.2: wraps Events so Dev.prof can time every script handler
let REQ0 = require;
require = function(n){ let k = PROF.cur; PROF.cur = n; try{ return REQ0(n); }finally{ PROF.cur = k == "main" ? "main" : k; } };
require("hd");                         // v23.2: full-size sprites on computers, half-size ones on phones (before everything else)
require("lazytex");                    // v15.08: big unit sprites load outside the atlas (first, before other ClientLoad handlers)
require("softedge");                   // v19.1: smooths the outlines the game draws around our sprites
let brainLib = require("brain");
require("kit");
require("fx");
require("blocks");
require("angel");
require("silo");
require("sizes");
require("order");                     // v6.8.1: units listed line by line, smallest to biggest
require("naval");
require("support");
require("harpoon");
require("pods");
require("sfx");
require("rotary");
require("steps");
require("singularity");
require("crane");
require("crawlers");
require("solid");
// require("ophanim");   // v14.67: Nyxarach lost its rings
require("eclipse");          // v5.7: the eclipse line's rings, eyes, portal jaw and arms, orbital lasers and nukes
require("droppods");
let sparLib = require("spar");
require("spar_life");
require("sparhunt");         // v18.8: hunting moves of real animals
require("icecloak");         // v18.8: the Ice Mage's cloak
require("spar_combat");      // v6.0: melee, camouflage, giants
let sparEco = require("spar_eco");   // v6.0: organs, materials, flesh turrets
require("factions");         // v6.0: crux and malis armies on four-faction maps
let fusionHooks = require("fusion");
let Brain = brainLib.Brain, A = brainLib.A, NA = brainLib.NA, NIN = brainLib.NIN, ACTIONS = brainLib.ACTIONS;

let DOMAINS = ["ground", "air", "naval", "spar", "sentinel", "builder", "vanguard", "fourth"];   // v18.3: "fourth" is the Octaplex   // v7.6: "vanguard" learns for the Neural Vanguard command
   // v6.5: "builder" learns for worker Spar
   // v5.6: "sentinel" learns for units given the Neural Sentinel command   // v5.3: the Spar (team 13) learn with a brain of their own
let DECISION_TICKS = 30;     // one decision every half second
let NSTEP = 10;              // learn every 10 decisions (or on death)
let IDLE_PENALTY_TICKS = 60 * 60 * 5;  // 5 minutes without attacking
let IDLE_PENALTY = 0.5;
let SAVE_INTERVAL = 60 * 60; // autosave every minute of game time (only if changed)

// ---------------------------------------------------------------- settings
let KEY_ENABLED = "synapse-enabled", KEY_LEARN = "synapse-learning", KEY_TEMP = "synapse-temperature",
    KEY_RTS = "synapse-override-rts";
$synCore.settings.defaults(KEY_ENABLED, true);
$synCore.settings.defaults(KEY_LEARN, true);
$synCore.settings.defaults(KEY_TEMP, 10);
$synCore.settings.defaults(KEY_RTS, true);

let cfg = {
    enabled: () => $synCore.settings.getBool(KEY_ENABLED, true),
    learning: () => $synCore.settings.getBool(KEY_LEARN, true),
    temp: () => $synMath.max(1, $synCore.settings.getInt(KEY_TEMP, 10)) / 10.0,
    overrideRts: () => $synCore.settings.getBool(KEY_RTS, true)
};

// ---------------------------------------------------------------- persistence
let saveDir = $synVars.dataDirectory.child("synapse");
let brainFile = saveDir.child("brain.json");
let backupFile = saveDir.child("brain.backup.json");
let brains = {};

function freshBrains(){
    for(let i = 0; i < DOMAINS.length; i++) brains[DOMAINS[i]] = new Brain(DOMAINS[i]);
}

function serialize(){
    let o = {mod: "synapse", savedAt: Date.now(), brains: {}};
    for(let i = 0; i < DOMAINS.length; i++) o.brains[DOMAINS[i]] = brains[DOMAINS[i]].toJSON();
    return JSON.stringify(o);
}

function deserialize(text){
    let o = JSON.parse(text);
    if(!o || !o.brains) throw new Error("not a Synapse brain file");
    for(let i = 0; i < DOMAINS.length; i++){
        let d = DOMAINS[i];
        brains[d] = Brain.fromJSON(o.brains[d], d);
    }
}

function loadBrains(){
    freshBrains();
    let files = [brainFile, backupFile];
    for(let i = 0; i < files.length; i++){
        try{
            if(files[i].exists()){
                deserialize(files[i].readString());
                $synLog.info("[Synapse] Loaded neural brain from @", files[i].absolutePath());
                return;
            }
        }catch(e){
            $synLog.err("[Synapse] Could not read @: @", files[i].name(), e);
            freshBrains();
        }
    }
    // first launch: start from the pre-trained brain that ships with the mod
    try{
        let mod = $synVars.mods.getMod("synapse");
        let bundled = mod == null ? null : mod.root.child("brain").child("pretrained.json");
        if(bundled != null && bundled.exists()){
            deserialize(bundled.readString());
            $synLog.info("[Synapse] Starting from the bundled pre-trained brain.");
            return;
        }
    }catch(e){
        $synLog.err("[Synapse] Could not read bundled brain: @", e);
        freshBrains();
    }
    $synLog.info("[Synapse] No saved brain found, starting a fresh one.");
}

function saveBrains(force, later){
    let dirty = false;
    for(let i = 0; i < DOMAINS.length; i++) dirty = dirty || brains[DOMAINS[i]].dirty;
    if(!dirty && !force) return;
    if(later){      // v23.6: the save of every minute is put together on the second core, the game used to stop for it
        for(let i = 0; i < DOMAINS.length; i++) brains[DOMAINS[i]].dirty = false;
        require("learnq").run($synf4); return;
    }
    $synt1();
}

loadBrains();
require("neural_command").init(() => brains.sentinel, cfg);
require("neural_vanguard").init(() => brains.vanguard, cfg);   // v7.6: attacking twin of the sentinel
require("autocmd");                                            // v7.8: new friendly units start under a neural command (setting)

// ---------------------------------------------------------------- safety net
// A scripting error must never crash someone's game: log it, and if errors keep happening,
// hand every unit back to vanilla AI for the rest of the session.
let broken = false, errorCount = 0;
function reportError(where, e){
    errorCount++;
    if(errorCount <= 5) $synLog.err("[Synapse] Error in @: @", where, e);
    if(errorCount >= 200 && !broken){
        broken = true;
        $synLog.err("[Synapse] Too many errors; neural AI disabled for this session (vanilla AI restored).");
    }
}
function safe(where, fn){
    return $sync5(fn, where);
}

// ---------------------------------------------------------------- unit bookkeeping
let tracked = {};   // unit id -> controller
let sparIncomeT = {};  // v6.4: biomass each Spar colony (team id) has gained this session
let war = require("sparwar");
let dread = require("oblivion-dread");       // v18.0
dread.teach(() => brains.air);
require("spar_editor");               // v6.7: Spar panel and map settings in the map editor
require("strike");                    // v6.8: strike line and hovership abilities
require("turrets");                   // v14.18: Ascendant-era turrets (Swarmbane, Aegis Array)
// require("swarm");                  // v14.63: drones retired with the Ascendants (swarm.js kept; turrets.js copes)
require("spar_variants");             // v6.8: new Spar species
require("armory");                    // v7.0: glaives, escort drones, harpoons, prism lance, sniper sights, jaws, tongues, maws
require("forge");                     // v7.2: Forge walkers
require("gulpo");                     // v7.3: Gulpo, the wave-1000 joke boss
let pools = require("spar_pools");     // v8.1: worker Spar dig blood and pus pools
require("bstatus");                   // v8.8: status effects on buildings (crushed, rusting, jammed, frozen, molten...)
require("statfx");                    // v8.3: special status behaviour (magnetized, choking, marked, irradiated, parasitized, SWOON)
require("jokes"); require("nests"); require("bigdrill"); require("toynuke"); require("wild");                      // v8.2: wildlife (Wild team 21), creature loot, hemocrystal ammo
require("medic");                     // v8.9: Medic line (support mechs: block mending, follow AI) and the vanilla healing nerf
require("octshield");                  // v9.0: the Apeiron's Boundless Aegis: personal shields for allies while its giant shield is down
require("warpgate");                  // v9.3: Warp Gates warp finished units in beside them
require("boss");                      // v9.4: boss behaviour (Warmonger boosts over obstacles)
require("sand");                      // v9.5: more sand on every map, applied once per map
require("harbinger");                 // v9.6: the Harbinger boss: map-wide sweeping beams and a crawling mega-pulse
require("bosswaves");                 // v9.6: a boss every 100 waves from wave 100, on every map
require("rage");                      // v9.8: bosses burst into a rage at half health
require("spinup");
require("heli");                      // v9.9: the strike line are helicopters: rotors, blades, dives, airstrikes
require("assault");                   // v9.10: the Assault stance (units keep hunting)
require("guard");                     // v14.0: the Guard stance (neural bodyguards for the player)
require("produce");                   // v9.11: the Produce stance (unit-making weapons fire nonstop)
require("factory");                   // v9.12: walking unit factories (Fabricator line, Worldforge)
require("veteran");                   // v10.0: veterancy (ranks from kills)
require("bossbar");                   // v10.0: boss intros, health bar, finale and salvage
require("proteus");                  // v14.91: Proteus, the evolving unit
require("arena");                    // v14.91: Unit Arena map controls
require("rogue");                    // v14.94: Evolution mode (play as Proteus, choose each evolution)
require("hoverline");                // v14.97: the hover line kit (dashes, blades, grenades, storm, tesla panels)
require("warriors");                 // v14.98: the cinder line melee kit (shields, swords, guards, forges)
require("latch");                    // v14.98: the cradle line locks onto buildings and overclocks them
require("cribs");                    // v23.8: the Crib locks onto factories
require("duranium");                 // v15.00: duranium / quadanium ammo, fixed-order centrifuges, quadanium walls regrow
require("fortline");                 // v15.00: the Fortress line (lattice, entrenching, abilities per tier)
require("tierone");                  // v16.0: ground / air / naval factories are reconstructors for tier 1 units
require("micro");                    // v16.0: tier 1 units
require("walled");                   // v16.0: walled conveyors, bridges, conduits...
require("turretwall");               // v16.0: turrets embedded in walls
require("turretpics");
require("vehiclecat");               // v16.1: a build-menu section for vehicles
require("genesis");                  // v17.6: Genesis' spine beam
require("vehicle");                  // v16.0: vehicles built from blocks
require("eschaton");                 // v15.02: the Eschaton, the last turret (rises and walks)
require("zoom");                     // v18.0: zoom out further
require("spectator");                // v14.88: spectator camera (follows the most interesting thing)
require("flail");                     // v12.0: the Warhammer's simulated ball and chain
require("bosses13");                  // v13.0: Ice Mage spells and entombing, Radiance's field and orbital missiles, Paragrim wraiths
// v14.80: overheat.js removed (the overheat mechanic is gone)
require("arsenal");                   // v11.0: Warscrap salvage, Titan Cores, the Event Horizon's gravity wells
require("frost");                     // v8.0: Frost naval line (freezing, diamond crystals, Absolute Zero pillar)
require("wormhole");                  // v7.8: Wormhole Conveyor
require("armory2");                   // v7.9: signature weapons of the redesigned dagger, crawler, hovership and mono lines
require("pings");
require("fans");                      // v7.9.1: spinning hovership fans                     // v7.9: many pings on screen at once
require("traits");                    // v7.7: signature abilities, strengths and weaknesses for every modded line
let goals = require("goals");          // v6.5: targets and places a unit can choose to go for
let works = require("spar_works");     // v6.5: worker Spar and what they build
let levels = require("spar_levels");   // v6.6: ten levels for every Spar block, raised by workers
let NSENSE = brainLib.NSENSE, shieldSense = require("shieldsense"), heights = require("height"), four = require("octaplex");
// v18.1: a hard hit on the shield makes a unit think again at once instead of at its next turn
shieldSense.onHit((u, lost) => { let ai = tracked[u.id]; if(ai && ai.unit == u && ai.syn.next > $synTime.time + 4 && $synTime.time - (ai.syn.woke || -99) > 30){ ai.syn.woke = $synTime.time; ai.syn.next = $synTime.time + 2; } });
// which actions each kind of unit may choose: build actions are for workers only, and need the right tier
// (v18.3: climbing and diving are for what flies, leaving our world for the Octaplex alone)
let COMBAT_MASK = ACTIONS.map((n, i) => i < A.WALL || i == A.ANGLE || i == A.DODGE);
let FLYING_MASK = ACTIONS.map((n, i) => COMBAT_MASK[i] || i == A.CLIMB || i == A.DIVE);
let FOURTH_MASK = ACTIONS.map((n, i) => i == A.ENGAGE || i == A.KITE || i == A.FLANK || i == A.HOLD || i == A.RETREAT || i == A.CLIMB || i == A.DIVE || i >= A.DODGE);
let PINNED_MASK = ACTIONS.map((n, i) => FOURTH_MASK[i] && i != A.CLIMB && i != A.DIVE && i <= A.DODGE);       // v18.4: held by a Plumb Line, it can't leave our world
let BUILDER_MASKS = [0, 1, 2, 3].map(t => ACTIONS.map($sync6(t)));
function maskOf(unit, s){ return s.domain == "builder" ? BUILDER_MASKS[$synMath.max(0, works.tier(unit))] : unit.type.flying && heights.on() ? FLYING_MASK : COMBAT_MASK; }
works.setCredit((id, kind, amount) => {
    let ai = tracked[id];
    if(!ai || ai.unit == null || ai.unit.id != id) return;
    let s = ai.syn;
    if(kind == "wall") s.absorbed = (s.absorbed || 0) + amount;
    else if(kind == "heal") s.healed = (s.healed || 0) + amount;
    else if(kind == "buff") s.buffed = (s.buffed || 0) + amount;
});
sparLib.colonies.forEach(col => {
    col.hooks.onGain = $sync7(col);
});
function isSparTeam(team){ return team.id >= 13 && team.id <= 16; }

function domainOf(unit){
    if(isSparTeam(unit.team)) return works.isWorker(unit) ? "builder" : "spar";
    if(unit.type.naval) return "naval";
    if(unit.isFlying() && !unit.type.canBoost) return "air";
    if(unit.type.flying) return "air";
    return "ground";
}

function shouldControl(unit){
    if(!unit.isValid() || unit.dead || unit.isPlayer()) return false;
    if(!unit.team.isAI() && !isSparTeam(unit.team)) return false;
    if(!unit.type.canAttack || !unit.hasWeapons() || unit.type.name == "synapse-john-mindustry") return false;       // John Mindustry has a schedule of his own
    let c = unit.controller();
    if(c == null) return false;
    let mine = tracked[unit.id];
    if(mine && mine.ref == c) return false;
    if(c instanceof CommandAI) return cfg.overrideRts();
    // crawlers keep their kamikaze AI, escorts keep following
    if(c instanceof SuicideAI || c instanceof FlyingFollowAI) return false;
    return (c instanceof GroundAI) || (c instanceof FlyingAI);
}

function makeController(unit){
    let flying = unit.type.flying;
    let Base = flying ? FlyingAI : GroundAI;
    let ai = extend(Base, {
        updateWeapons(){
            // v6.5: Slip - the unit goes on with its goal holding fire
            if(this.syn != null && this.syn.holdFire && cfg.enabled()){
                let u = this.unit;
                u.isShooting = false;
                for(let i = 0; i < u.mounts.length; i++){ u.mounts[i].shoot = false; u.mounts[i].target = null; }
                return;
            }
            if(this.target instanceof CoreBlock.CoreBuild && !this.target.block.targetable) this.target = null;      // v18.0: safe cores
            this.super$updateWeapons();
        },
        updateMovement(){
            if(broken){
                this.super$updateMovement();
                return;
            }
            try{
                neuralMovement(this);
            }catch(e){
                reportError("movement", e);
                try{ this.super$updateMovement(); }catch(e2){}
            }
        }
    });
    ai.synapse = true;
    ai.syn = {
        domain: domainOf(unit), init: false, next: $synTime.time + $synMath.random() * DECISION_TICKS,
        action: A.ADVANCE, lastX: null, lastA: 0, traj: [],
        lastHp: 0, dealt: 0, kills: 0, coreDist: -1, lifeReward: 0, lastAttack: $synTime.time,
        goal: null, holdFire: false, mask: null, core: null, absorbed: 0, healed: 0, buffed: 0, workR: 0,
        threat: null, allyX: 0, allyY: 0, awayX: 0, awayY: 0, pos: new Vec2(), side: $synMath.random() < 0.5 ? 1 : -1
    };
    return ai;
}

function claim(unit){
    let ai = makeController(unit);
    unit.controller(ai);
    ai.ref = unit.controller();   // the Java-side object, for identity checks
    tracked[unit.id] = ai;
    brains[ai.syn.domain].stats.lives++;
}

function release(id, dead, bonus){
    let ai = tracked[id];
    if(!ai) return;
    delete tracked[id];
    let s = ai.syn, brain = brains[s.domain];
    if(s.lastX == null) return;
    // final transition
    let unit = ai.unit;
    let r = 0;
    if(unit != null){
        let hp = dead ? 0 : (unit.health + unit.shield);
        r = rewardFor(unit, s, $synMath.max(0, s.lastHp - hp), null);
    }
    if(dead){
        r -= 0.8;          // v14.87: was 0.3 - an even trade still pays, a pointless death does not
        brain.stats.deaths++;
    }
    if(bonus) r += bonus;
    s.lifeReward += r;
    brain.stats.lifeRewardAvg = brain.stats.lifeRewardAvg * 0.98 + 0.02 * s.lifeReward;
    if(cfg.learning()){
        s.traj.push({x: s.lastX, a: s.lastA, r: r, m: s.mask});
        queueLearn(brain, s.traj, dead ? 0 : s.lastX);
    }
    s.traj = [];
}

// ---------------------------------------------------------------- sensing
let tmpSense = {n: 0, nearest: null, nearestD: 0, hp: 0, maxRange: 0, cx: 0, cy: 0};
let tmpAlly = {n: 0, hp: 0, cx: 0, cy: 0, hurt: 0};

function clamp01(v){ return v < 0 ? 0 : (v > 1 ? 1 : v); }

/** how far a brain sees. v19.5: 560 was measured from the middle of the unit, which for Oblivion ended just outside its own hull; giants see as far as farsight.js says */
/** v23.7: what a unit looks for ends where its guns end, plus two blocks, so that it sees a target just before it can hit it. Before, small ones looked up to four times as far as they
 *  could shoot and searched all of it. Giants keep their far sight. Workers have no guns to speak of and look out for danger as far as before. eyes() stays the yardstick of the senses, so that what the brains have learned keeps its meaning */
function sight(unit, range, s){ if(s.domain == "builder" || require("farsight").see[unit.type.id] !== undefined) return eyes(unit, range); return $synMath.min(range + unit.hitSize / 2 + 16, 560); }
function eyes(unit, range){ let far = require("farsight").see[unit.type.id]; return far !== undefined ? $synMath.max(far, 560) : $synMath.min($synMath.max(range * 2.5, 240), 560); }

const ANY = boolf(b => !war.isProtected(b));
// v23.7: where the enemy turrets of a team stand, in plain numbers, looked up once a second instead of turret by turret for every decision
let tsets = {};
Events.on($synEventType.WorldLoadEvent, () => { tsets = {}; });
function turretsOf(team){
    let t = tsets[team.id];
    if(t !== undefined && $synTime.time < t.until && $synTime.time >= t.from) return t;
    t = tsets[team.id] = {from: $synTime.time, until: $synTime.time + 60, x: [], y: [], h: [], b: []};
    let l = $synVars.indexer.getEnemy(team, BlockFlag.turret);
    for(let i = 0, n = l.size; i < n; i++){ let b = l.get(i); if(war.isProtected(b)) continue; t.b.push(b); t.x.push(b.x); t.y.push(b.y); t.h.push(b.block.size * 4); }
    return t;
}

function sense(ai, unit, s){
    let range = $synMath.max(unit.range(), 8);
    let radius = eyes(unit, range), see = sight(unit, range, s);
    let x = unit.x, y = unit.y, team = unit.team;

    // enemy units
    let e = tmpSense;
    e.n = 0; e.nearest = null; e.nearestD = 1e9; e.hp = 0; e.maxRange = 0; e.cx = 0; e.cy = 0;
    $synUnits.nearbyEnemies(team, x, y, see, $sync8(x, y, see, team, e));

    // allies
    let al = tmpAlly;
    al.n = 0; al.hp = 0; al.cx = 0; al.cy = 0; al.hurt = 0;
    $synUnits.nearby(team, x, y, $synMath.min(radius * 0.7, see * 1.5), $sync9(unit, al));

    // enemy turrets + nearest building
    let turrets = 0, turretD = 1e9, turret = null;
    let tl = turretsOf(team), tx = tl.x, ty = tl.y, th = tl.h;
    for(let i = 0, n = tx.length; i < n; i++){
        let dx = tx[i] - x, dy = ty[i] - y, r = see + th[i];
        if(dx > r || dx < -r || dy > r || dy < -r) continue;
        let d = $synMath.sqrt(dx * dx + dy * dy);
        if(d < r && tl.b[i].isValid()){
            turrets++;
            if(d < turretD){ turretD = d; turret = tl.b[i]; }
        }
    }
    let build = $synUnits.findEnemyTile(team, x, y, see, ANY);
    let buildD = build == null ? 1e9 : $synMathf.dst(x, y, build.x, build.y);

    let core = war.team() == null ? unit.closestEnemyCore() : closestCoreNotProtected(unit);
    let coreD = core == null ? 1e9 : $synMathf.dst(x, y, core.x, core.y);
    s.core = core;

    // tactical memory used by the movement executor
    s.threat = e.nearest != null ? e.nearest : (turret != null ? turret : build);
    s.threatNear = s.threat != null;
    if(al.n > 0){ s.allyX = al.cx / al.n; s.allyY = al.cy / al.n; } else { s.allyX = x; s.allyY = y; }
    if(e.n > 0){
        s.awayX = x - e.cx / e.n; s.awayY = y - e.cy / e.n;
    }else if(s.threat != null){
        s.awayX = x - s.threat.x; s.awayY = y - s.threat.y;
    }else{
        s.awayX = 0; s.awayY = 0;
    }

    let maxH = $synMath.max(1, unit.maxHealth);
    let hpNow = unit.health + unit.shield;
    let taken = $synMath.max(0, s.lastHp - hpNow);

    let x0 = new Array(NIN);
    let k = 0;
    x0[k++] = clamp01(unit.health / maxH);
    x0[k++] = clamp01(unit.shield / maxH);
    x0[k++] = unit.isFlying() ? 1 : 0;
    x0[k++] = unit.type.naval ? 1 : 0;
    x0[k++] = clamp01(unit.hitSize / 60);
    x0[k++] = clamp01(range / radius);
    x0[k++] = clamp01(e.n / 10);
    x0[k++] = e.nearest == null ? 1 : clamp01(e.nearestD / radius);
    x0[k++] = e.nearest == null ? 0 : clamp01(e.nearest.health / $synMath.max(1, e.nearest.maxHealth));
    x0[k++] = e.n == 0 ? 0 : clamp01(e.maxRange / range / 2);
    x0[k++] = (e.hp + al.hp + hpNow) <= 0 ? 0 : e.hp / (e.hp + al.hp + hpNow);
    x0[k++] = clamp01(al.n / 10);
    x0[k++] = turret == null ? 1 : clamp01(turretD / radius);
    x0[k++] = clamp01(turrets / 6);
    x0[k++] = build == null ? 1 : clamp01(buildD / radius);
    x0[k++] = core == null ? 1 : clamp01(coreD / (radius * 4));
    x0[k++] = (core != null && coreD < range + sizeOf(core) / 2) ? 1 : 0;
    x0[k++] = clamp01(taken / maxH * 4);
    x0[k++] = clamp01(s.dealt / maxH * 4);
    x0[k++] = al.n == 0 ? 1 : clamp01($synMathf.dst(x, y, s.allyX, s.allyY) / radius);
    x0[k++] = unit.hasEffect(StatusEffects.boss) ? 1 : 0;
    // v6.5: goals and building
    let g = s.goal, gok = goalValid(unit, g);
    x0[k++] = gok ? 1 : 0;
    x0[k++] = gok ? clamp01($synMathf.dst(x, y, goalX(g), goalY(g)) / (radius * 4)) : 1;
    let worker = s.domain == "builder";
    x0[k++] = worker ? 1 : 0;
    let col = isSparTeam(team) ? sparLib.of(team) : null;
    x0[k++] = col == null ? 0 : clamp01(col.pool() / 3000);
    let w = {walls: 0, sup: 0, mine: 0}, ore = 0;       // v23.6: in an object, so that the callback below doesn't slow down this whole function
    if(worker){
        $synVars.indexer.eachBlock(team, x, y, 80, boolf($synf10), cons($sync11(w)));
        for(let i = 0; i < 9; i++){ let t = $synVars.world.tile(unit.tileX() + (i % 3 - 1) * 2, unit.tileY() + ($synMath.floor(i / 3) - 1) * 2); if(t != null && t.overlay() != Blocks.air && t.overlay().itemDrop != null) ore++; }
    }
    x0[k++] = clamp01(w.walls / 10);
    x0[k++] = clamp01(w.sup / 4);
    x0[k++] = (worker && e.n > 0 && w.mine > 0) ? 1 : 0;
    x0[k++] = clamp01(ore / 5);
    x0[k++] = (worker && levels.candidate(unit, col) != null) ? 1 : 0;   // v6.6: something in reach it could upgrade
    // v18.0: an Oblivion feels another one, of whatever team. If it backs off, it backs off from that
    let dr = dread.feel(unit); s.dread = dr == null ? 0 : dr.d; x0[k++] = s.dread;
    if(dr != null){ let ln = $synMath.sqrt(s.awayX * s.awayX + s.awayY * s.awayY) || 1; s.awayX = s.awayX / ln * (1 - dr.d) + dr.x * (0.3 + 2 * dr.d); s.awayY = s.awayY / ln * (1 - dr.d) + dr.y * (0.3 + 2 * dr.d); }
    // v18.1: its shield being hit is felt like a wound of its own, before anything gets through; and how high it flies
    s.shieldHit = shieldSense.take(unit); x0[k++] = clamp01(s.shieldHit * 4); x0[k++] = heights.feel(unit);
    // v18.3: aiming in three dimensions, and what comes from the fourth
    let af = heights.aimFeel(unit, ai.target instanceof Unit && ai.target.isFlying() ? ai.target : s.threat), h4 = four.feel(unit); s.cant = af[1]; for(let i = 0; i < 4; i++) x0[k++] = af[i];
    x0[k++] = h4.out; x0[k++] = h4.near; x0[k++] = h4.far; x0[k++] = h4.harm; s.harmX = h4.x; s.harmY = h4.y; s.harm = h4.harm;
    s.alliesHurt = al.hurt > 0;
    for(let i = 0; i < NA; i++) x0[k++] = (i === s.action) ? 1 : 0;

    return {x: x0, taken: taken, hpNow: hpNow, coreD: coreD};
}

// v6.4: on War of the Spar the protected team's core is never a goal
function closestCoreNotProtected(unit){
    let best = null, bd = 1e12;
    $synVars.state.teams.getActive().each(cons(td => {
        if(td.team == unit.team || war.isProtected(td.team)) return;
        td.cores.each(cons(c => { let d = unit.dst2(c); if(d < bd){ bd = d; best = c; } }));
    }));
    return best;
}

function rewardFor(unit, s, taken, coreD){
    let maxH = $synMath.max(1, unit.maxHealth);
    // v14.87 rebalance: combat dominates again. Per life: an even trade (deal your own health, take it, get a kill,
    // die) = +0.8; dying without dealing anything = -1.8; dealing your health and surviving half hurt = +1.5. The
    // shaping terms (core progress, idling) were as large as a whole step of fighting and drowned it out - they are
    // now a few percent of it.
    let r = 2.0 * s.dealt / maxH + 0.6 * s.kills - 1.0 * taken / maxH;
    // v5.4: the Spar live on biomass. Feeding the colony (biomass from this unit's kills) is rewarded heavily, and
    // every Spar shares a little in whatever the colony gains while it lives
    if(s.domain == "spar" || s.domain == "builder"){
        // grows with the total health of what was killed (biomass = 6% of it), not with the killer's own size
        if(s.biomass > 0) r += 2.0 * $synMath.min(1.5, $synMath.sqrt(s.biomass / 600));
        // v6.3: every Spar shares in what the colony gains while it lives: biomass (wells, kills, ore) and materials
        // from its organs; and every one of them pays heavily when a heart is hurt (5% of a heart's health = -6)
        // (each Spar shares in its own colony: on War of the Spar four colonies learn against each other)
        let col = sparLib.of(unit.team), eco = sparEco.of(unit.team);
        let income = sparIncomeT[unit.team.id] || 0, made = eco != null ? eco.matMade() : 0, hh = col != null ? col.heartHurt() : 0;
        let inc = income - (s.lastIncome || 0);
        if(s.lastIncome != null && inc > 0) r += 0.6 * $synMath.min(1.5, $synMath.sqrt(inc / 300));
        let mat = made - (s.lastMat || 0);
        if(s.lastMat != null && mat > 0) r += 0.4 * $synMath.min(1.5, $synMath.sqrt(mat / 150));
        let hurt = hh - (s.lastHurt || 0);
        if(s.lastHurt != null && hurt > 0) r -= 6.0 * $synMath.min(1.5, hurt * 20);
        s.lastIncome = income; s.lastMat = made; s.lastHurt = hh; s.biomass = 0;
    }
    // v6.5: goals reached, and what a worker's buildings did since the last decision
    if(s.reachedR){ r += s.reachedR; s.reachedR = 0; }
    if(s.domain == "builder"){
        r += s.workR; s.workR = 0;
        if(s.absorbed > 0){ r += 0.8 * $synMath.min(1.5, $synMath.sqrt(s.absorbed / 2000)); s.absorbed = 0; s.lastAttack = $synTime.time; }
        if(s.healed > 0){ r += 0.5 * $synMath.min(1.5, $synMath.sqrt(s.healed / 1500)); s.healed = 0; s.lastAttack = $synTime.time; }
        if(s.buffed > 0){ r += 0.3 * $synMath.min(1.5, $synMath.sqrt(s.buffed / 20)); s.buffed = 0; s.lastAttack = $synTime.time; }
    }
    if(coreD != null && coreD < 1e8 && s.coreDist > 0 && s.domain != "builder"){
        // shaping term for making progress toward the enemy core
        r += 0.015 * $synMath.max(-1, $synMath.min(1, (s.coreDist - coreD) / 80));
    }
    // waves exist to attack: idling far from any fight is mildly punished so the brain can't learn to hide
    if(s.domain != "builder" && !s.threatNear && s.lastA !== A.ADVANCE && s.lastA !== A.ENGAGE && !(s.lastA >= A.HUNT && s.lastA <= A.SLIP && goalValid(unit, s.goal))) r -= 0.01;
    // a unit that hasn't dealt any damage for 5 minutes is penalised, and again every further 5 minutes
    if(s.dealt > 0 || s.kills > 0){
        s.lastAttack = $synTime.time;
    }else if($synTime.time - s.lastAttack >= IDLE_PENALTY_TICKS){
        r -= IDLE_PENALTY;
        s.lastAttack = $synTime.time;
        brains[s.domain].stats.idlePenalties = (brains[s.domain].stats.idlePenalties || 0) + 1;
    }
    if(s.shieldHit > 0) r -= 0.6 * $synMath.min(1.5, s.shieldHit);      // v18.1: losing shield costs a little over half of what losing health does
    if(s.dread > 0) r += dread.reward(s.dread);      // v18.0: never near another Oblivion, before anything else
    if(s.cant > 0 && s.dealt <= 0) r -= 0.05;      // v18.3: standing where the guns can't reach the target achieves nothing
    s.dealt = 0; s.kills = 0;
    return $synMath.max(-3, $synMath.min(3, r));
}

// ---------------------------------------------------------------- v6.5: goals and building
// a goal is a unit or building to go for ({t}) or a place to go to ({x, y}); it lasts until reached, gone or stale
function goalX(g){ return g.t != null ? g.t.x : g.x; }
function goalY(g){ return g.t != null ? g.t.y : g.y; }
function goalValid(unit, g){
    if(g == null || $synTime.time > g.until) return false;
    if(g.t != null) return g.own ? g.t.isValid() : goals.valid(g.t, unit.team);
    return true;
}
function setGoal(s, kind, t, x, y, secs, own){
    s.goal = t == null && x == null ? null : {kind: kind, t: t, x: x, y: y, until: $synTime.time + secs * 60, own: !!own, reached: false};
}
/** Runs once per decision: commits goals and carries out build actions. */
function choose(unit, s, a){
    s.holdFire = false;
    let range = $synMath.max(unit.range(), 8), radius = sight(unit, range, s);
    let g = s.goal, keep = goalValid(unit, g) && g.kind == a;
    switch(a){
        case A.HUNT: if(!keep){ let t = goals.hunt(unit, radius); setGoal(s, a, t, null, null, 15); } break;
        case A.SNIPE: if(!keep){ let t = goals.snipe(unit, radius); setGoal(s, a, t, null, null, 20); } break;
        case A.SIEGE: if(!keep) setGoal(s, a, s.core, null, null, 60); break;
        case A.SEIZE: if(!keep){ let c = goals.seize(unit); if(c != null) setGoal(s, a, null, c.x, c.y, 45); else s.goal = null; } break;
        case A.GUARD: if(!keep){ let c = goals.guard(unit); setGoal(s, a, c, null, null, 30, true); } break;
        case A.SCOUT: if(!keep){ let c = goals.scout(unit); if(c != null) setGoal(s, a, null, c.x, c.y, 40); else s.goal = null; } break;
        case A.SLIP: s.holdFire = true; break;
        case A.WALL: {
            let t = validThreat(s, unit) ? s.threat : s.core;
            let n = works.wall(unit, t);
            if(n > 0){
                s.workR += 0.04 * $synMath.min(4, n) * (s.threatNear ? 1 : 0.25);
                s.lastAttack = $synTime.time; brains.builder.stats.walls = (brains.builder.stats.walls || 0) + n;
            }else s.workR -= 0.05;
            break;
        }
        case A.SUPPORT: { let k = works.support(unit, s.alliesHurt); if(k != null){ s.workR += 0.05; s.lastAttack = $synTime.time; brains.builder.stats.supports = (brains.builder.stats.supports || 0) + 1; } else s.workR -= 0.05; break; }
        case A.HARVEST: { if(works.harvest(unit) || pools.dig(unit)){ /* v8.1: no pod spot -> dig a blood/pus pool */ s.workR += 0.05; s.lastAttack = $synTime.time; brains.builder.stats.pods = (brains.builder.stats.pods || 0) + 1; } else s.workR -= 0.05; break; }
        case A.UPGRADE: {
            // v6.6: raise the most worthwhile building within reach a level (the worker has to be right next to it)
            let b = levels.upgrade(unit);
            if(b != null){
                s.workR += 0.06 + 0.02 * levels.level(b); s.lastAttack = $synTime.time;
                brains.builder.stats.upgrades = (brains.builder.stats.upgrades || 0) + 1;
            }else s.workR -= 0.03;
            break;
        }
        case A.OUTPOST: { if(works.outpost(unit)){ s.workR += 0.5; s.lastAttack = $synTime.time; brains.builder.stats.outposts = (brains.builder.stats.outposts || 0) + 1; } else s.workR -= 0.01; break; }
    }
}
function goTo(ai, unit, x, y, stop){
    let s = ai.syn;
    if($synMathf.dst(unit.x, unit.y, x, y) <= stop) return true;
    s.pos.set(x, y);
    if(unit.isFlying()){ ai.moveTo(s.pos, stop); return false; }
    if(s.path == null) s.path = new Vec2();
    if($synVars.controlPath.getPathPosition(unit, s.pos, s.path, null)) ai.moveTo(s.path, 1);
    else ai.moveTo(s.pos, stop);
    return false;
}

// v7.9.2: a frame budget. A wave that spawns all at once used to make every unit think on the same frame, and a wave
// that dies all at once made every brain learn on the same frame. Decisions over the cap slip a few ticks; learning
// goes through a shared queue (learnq.js) drained a few milliseconds per frame.
const MAX_DECISIONS = 40;
let decisionsThisFrame = 0, learnq = require("learnq"), vis = require("vis");
function queueLearn(brain, traj, v){ learnq.add(brain, traj, v); }

function decide(ai, unit, s){
    if(decisionsThisFrame >= MAX_DECISIONS){ s.next = $synTime.time + 1 + $synMath.random() * 6; return; }
    decisionsThisFrame++;
    let brain = brains[s.domain];
    let obs = sense(ai, unit, s);

    if(!s.init){
        s.init = true;
        s.lastHp = obs.hpNow;
        s.coreDist = obs.coreD;
    }else if(s.lastX != null){
        let r = rewardFor(unit, s, obs.taken, obs.coreD);
        s.lifeReward += r;
        if(cfg.learning()){
            s.traj.push({x: s.lastX, a: s.lastA, r: r, m: s.mask});
            if(s.traj.length >= NSTEP){
                queueLearn(brain, s.traj, obs.x);
                s.traj = [];
            }
        }else{
            s.traj = [];
        }
    }

    let mask = maskOf(unit, s);
    let res = brain.act(obs.x, cfg.temp(), false, mask);
    s.mask = mask;
    s.action = res.a; heights.mood(unit, brainLib.ACTIONS[res.a]);
    $synt3(unit, s, res);
    s.lastX = obs.x;
    s.lastA = res.a;
    s.lastHp = obs.hpNow;
    s.coreDist = obs.coreD;
    s.next = $synTime.time + DECISION_TICKS * (0.85 + $synMath.random() * 0.3);
}

// ---------------------------------------------------------------- v18.3: the mind of the Octaplex
// It decides for itself, on whatever side it is and whoever commands it, when to leave our world, where to go there and when to come back. Same net, senses and rewards as every
// other unit; octaplex.js carries out what it picks. Works without the neural setting too: then it goes by what it has learned so far, and learns nothing
four.mind(u => {
    let ai = tracked[u.id], c = u.controller();
    if(ai === undefined || ai.unit != u || ai.ref != c){
        ai = tracked[u.id] = {unit: u, ref: c, target: null, syn: {domain: "fourth", init: false, next: 0, action: A.ENGAGE, lastX: null, lastA: 0, traj: [], lastHp: 0, dealt: 0, kills: 0, coreDist: -1, lifeReward: 0, lastAttack: $synTime.time, goal: null, core: null, threat: null, allyX: 0, allyY: 0, awayX: 0, awayY: 0, pos: new Vec2()}};
        brains.fourth.stats.lives++;
    }
    let s = ai.syn, brain = brains.fourth, obs = sense(ai, u, s);
    if(s.lastX != null){
        let r = rewardFor(u, s, obs.taken, obs.coreD); if(four.outside(u) > 0.9) r -= 0.04;       // out there nobody can hurt it, but it achieves nothing either
        s.lifeReward += r; if(cfg.learning()){ s.traj.push({x: s.lastX, a: s.lastA, r: r, m: s.mask}); if(s.traj.length >= NSTEP){ queueLearn(brain, s.traj, obs.x); s.traj = []; } }else s.traj = [];
    }else s.lastHp = obs.hpNow;
    let fm = four.pinned(u) ? PINNED_MASK : FOURTH_MASK, res = brain.act(obs.x, cfg.temp(), false, fm); s.mask = fm; s.action = s.lastA = res.a; s.lastX = obs.x; s.lastHp = obs.hpNow; s.coreDist = obs.coreD;
    return {act: ACTIONS[res.a], threat: validThreat(s, u) ? s.threat : null, ax: s.awayX, ay: s.awayY, hx: s.harmX, hy: s.harmY};
}, (u, n) => { let ai = tracked[u.id]; if(ai && ai.unit == u){ ai.syn.dealt += n; brains.fourth.stats.damageDealt += n; } });
require("lessons").teach(() => brains);

// ---------------------------------------------------------------- acting
function sizeOf(t){
    let h = t.hitSize;
    return typeof h === "number" ? h : t.hitSize();
}

function validThreat(s, unit){
    let t = s.threat;
    return t != null && t.isValid() && t.team != unit.team;
}

function neuralMovement(ai){
    let unit = ai.unit;
    if(unit == null) return;
    let s = ai.syn;

    if(!cfg.enabled()){
        ai.super$updateMovement();
        return;
    }

    if($synTime.time >= s.next) decide(ai, unit, s);

    let range = $synMath.max(unit.range(), 8);
    let pos = s.pos;
    let act = s.action;
    let hasThreat = validThreat(s, unit);
    if(!hasThreat && (act === A.ENGAGE || act === A.KITE || act === A.FLANK)) act = A.ADVANCE;

    // v19.5: a healthy giant that sees an enemy beyond its reach goes for it instead of waiting, gathering or backing off
    if(hasThreat && unit.type.hitSize >= 90 && unit.health > unit.maxHealth * 0.35 && (act === A.HOLD || act === A.REGROUP || act === A.RETREAT || act === A.KITE || act >= A.WALL) && !unit.within(s.threat, range + sizeOf(s.threat) / 2)) act = A.ENGAGE;

    // v6.5: goal actions (and Slip, which goes on with whatever goal the unit has)
    if(act >= A.HUNT && act <= A.SLIP){
        let g = s.goal;
        if(!goalValid(unit, g)){ s.goal = null; if(act === A.SLIP){ ai.super$updateMovement(); return; } act = hasThreat ? A.ENGAGE : A.ADVANCE; }
        else{
            if(g.t != null){
                let stop = g.own ? sizeOf(g.t) / 2 + 24 : range * 0.8 + sizeOf(g.t) / 2;
                goTo(ai, unit, g.t.x, g.t.y, stop);
                if(!g.own && !s.holdFire) ai.target = g.t;
            }else if(goTo(ai, unit, g.x, g.y, 24) && !g.reached){
                g.reached = true;
                if(g.kind === A.SEIZE || g.kind === A.SCOUT) s.reachedR = (s.reachedR || 0) + (g.kind === A.SEIZE ? 0.25 : 0.1);
            }
            faceAfter(ai, unit, hasThreat, s);
            return;
        }
    }
    // v18.3: height. Climbing keeps its distance, diving closes in (how high it goes is up to height.js), Angle finds a place from which the guns reach; Dodge gets away from harm
    if(act === A.CLIMB || act === A.DIVE || act === A.ANGLE){
        if(!hasThreat) act = A.ADVANCE;
        else if(act === A.ANGLE){ let far = $synMath.min(range * 0.92, $synMath.max(range * 0.5, heights.away(unit, s.threat) + 16)); ai.moveTo(s.threat, far, 20, true, null); faceAfter(ai, unit, hasThreat, s); return; }
        else act = act === A.CLIMB ? A.KITE : A.ENGAGE;
    }
    if(act === A.DODGE){ if(s.harm > 0){ pos.set(s.harmX, s.harmY).setLength(160).add(unit.x, unit.y); ai.moveTo(pos, 4); faceAfter(ai, unit, hasThreat, s); return; } act = hasThreat ? A.ENGAGE : A.ADVANCE; }
    // build actions: the unit stays put while it grows what it chose
    if(act >= A.WALL) act = A.HOLD;
    switch(act){
        case A.ADVANCE:
            ai.super$updateMovement();
            return;
        case A.ENGAGE:
            ai.moveTo(s.threat, range * 0.75 + sizeOf(s.threat) / 2);
            break;
        case A.KITE:
            ai.moveTo(s.threat, range * 0.92, 20, true, null);
            break;
        case A.FLANK:
            ai.circle(s.threat, range * 0.85);
            break;
        case A.HOLD:
            break;
        case A.REGROUP:
            pos.set(s.allyX, s.allyY);
            ai.moveTo(pos, unit.hitSize * 1.5 + 8);
            break;
        case A.RETREAT:
            if(s.awayX === 0 && s.awayY === 0){
                pos.set(s.allyX, s.allyY);
                ai.moveTo(pos, unit.hitSize * 1.5 + 8);
            }else{
                pos.set(s.awayX, s.awayY).setLength(range + 40).add(unit.x, unit.y);
                ai.moveTo(pos, 4);
            }
            break;
    }

    faceAfter(ai, unit, hasThreat, s);
}

function faceAfter(ai, unit, hasThreat, s){
    // facing
    if(unit.isFlying()){
        let t = ai.target != null ? ai.target : (hasThreat ? s.threat : null);
        if(t != null && unit.type.faceTarget) unit.lookAt(t);
    }else{
        if(unit.type.canBoost && unit.elevation > 0.001 && !unit.onSolid()){
            unit.elevation = $synMathf.approachDelta(unit.elevation, 0, unit.type.descentSpeed);
        }
        ai.faceTarget();
    }
}

// ---------------------------------------------------------------- reward signals
function creditDamage(bullet, amount){
    if(bullet == null) return;
    let owner = bullet.owner;
    if(owner == null || owner.id === undefined) return;
    let ai = tracked[owner.id];
    if(!ai || ai.unit != owner) return;
    ai.syn.dealt += amount;
    brains[ai.syn.domain].stats.damageDealt += amount;
}

function bulletDamage(b){
    return $synMath.max(b.damage, b.type.splashDamage * 0.6);
}

require("kit").onDamageF("main", {owner: tracked}, (e, b, u) => {      // v14.19: only hits by brain-driven units
    if(u.team != b.team) creditDamage(b, bulletDamage(b));
});

Events.on($synEventType.BuildDamageEvent, safe("BuildDamageEvent", e => {
    if(e.source == null || e.build == null || e.build.team == e.source.team) return;
    // cores are what actually ends games: weigh them up
    let mult = (e.build.block instanceof CoreBlock) ? 1.6 : 1.0;
    creditDamage(e.source, bulletDamage(e.source) * mult);
}));

function creditKill(bullet, victimMaxHealth){
    if(bullet == null || bullet.owner == null || bullet.owner.id === undefined) return;
    let ai = tracked[bullet.owner.id];
    if(!ai || ai.unit != bullet.owner) return;
    let own = $synMath.max(1, ai.unit.maxHealth);
    ai.syn.kills += 0.3 + 0.7 * $synMath.min(1, victimMaxHealth / own);
    brains[ai.syn.domain].stats.kills++;
}

Events.on($synEventType.UnitBulletDestroyEvent, safe("UnitBulletDestroyEvent", e => {
    if(e.unit != null && e.bullet != null && e.unit.team != e.bullet.team) creditKill(e.bullet, e.unit.maxHealth);
}));

Events.on($synEventType.BuildingBulletDestroyEvent, safe("BuildingBulletDestroyEvent", e => {
    if(e.build != null && e.bullet != null && e.build.team != e.bullet.team) creditKill(e.bullet, e.build.maxHealth);
}));

Events.on($synEventType.UnitDestroyEvent, safe("UnitDestroyEvent", e => {
    if(e.unit != null && tracked[e.unit.id]) release(e.unit.id, true);
}));

// merging: every unit that fuses into a higher tier gets a reward for that last decision (it bunched up with its
// allies, usually via Regroup), and its trajectory is closed as a success. The bonus grows with the tier gained
// and is capped so merging never outweighs actually fighting.
let MERGE_REWARD = 0.8;
fusionHooks.onFuse = (group, merged) => {
    let tierUp = $synMath.max(1, merged.maxHealth / $synMath.max(1, group[0].maxHealth));
    let bonus = $synMath.min(1.5, MERGE_REWARD * (0.7 + 0.3 * $synMath.log(1 + tierUp)));
    for(let i = 0; i < group.length; i++){
        let u = group[i];
        let ai = tracked[u.id];
        if(!ai) continue;
        brains[ai.syn.domain].stats.merges = (brains[ai.syn.domain].stats.merges || 0) + 1;
        release(u.id, false, bonus);
    }
};

// ---------------------------------------------------------------- main loop
let scanTimer = 0, saveTimer = 0;

Events.run(Trigger.update, safe("update", () => {
    decisionsThisFrame = 0;
    if(broken || !$synVars.state.isGame() || $synVars.net.client()) return;
    learnq.drain($synf12);

    scanTimer += $synTime.delta;
    if(scanTimer >= 10){
        scanTimer = 0;
        let enabled = cfg.enabled();

        // drop units that left the world without dying (upgraded, picked up, game reset...)
        for(let id in tracked){
            let ai = tracked[id];
            let u = ai.unit;
            if(u == null || !u.isValid() || u.controller() != ai.ref) release(id, u != null && u.dead);
        }

        if(enabled){
            vis.all($synf13);
        }
    }

    saveTimer += $synTime.delta;
    if(saveTimer >= SAVE_INTERVAL){
        saveTimer = 0;
        saveBrains(false, true);
    }
}));

Events.on($synEventType.WorldLoadEvent, () => {
    learnq.clear();
    for(let id in tracked) delete tracked[id];
});
Events.on($synEventType.SaveWriteEvent, () => saveBrains(false));
Events.on($synEventType.GameOverEvent, () => saveBrains(false));
Events.on($synEventType.DisposeEvent, () => saveBrains(false));

// ---------------------------------------------------------------- public API (console / other mods)
let api = {
    brains: brains,
    actions: ACTIONS,
    save: () => saveBrains(true),
    reload: loadBrains,
    reset: () => { freshBrains(); saveBrains(true); },
    exportText: serialize,
    importText: text => { deserialize(text); saveBrains(true); },
    trackedCount: () => { let n = 0; for(let id in tracked) n++; return n; },
    file: brainFile,
    summary: () => {
        let out = "";
        for(let i = 0; i < DOMAINS.length; i++){
            let st = brains[DOMAINS[i]].stats;
            let tot = 0;
            for(let k = 0; k < NA; k++) tot += st.actionCounts[k];
            let mix = ACTIONS.map((n, k) => n + " " + (tot > 0 ? $synMath.round(st.actionCounts[k] / tot * 100) : 0) + "%").join(", ");
            out += DOMAINS[i] + ": lives " + st.lives + ", deaths " + st.deaths + ", kills " + st.kills +
                ", updates " + st.updates + ", decisions " + st.decisions +
                ", merges " + (st.merges || 0) + ", idle penalties " + (st.idlePenalties || 0) + ", avg reward/step " + st.rewardAvg.toFixed(4) + ", avg reward/life " + st.lifeRewardAvg.toFixed(3) +
                "\n    action mix: " + mix + "\n";
        }
        return out;
    }
};
try{ $synVars.mods.getScripts().scope.Synapse = api; }catch(e){ $synLog.warn("[Synapse] could not expose console API: @", e); }

// ---------------------------------------------------------------- UI (desktop / mobile only)
if(!$synVars.headless){
    require("ui").init(api, cfg);
}
require("devtools");
require("upgrade");
require("junctions");                 // v14.34: conveyors place their matching junction
require("dynamos");                   // v23.5: generators fed by nearby enemies or terrain walls
require("healturrets");               // v23.1: turrets that mend blocks
require("rest");                      // v23.1: the game rests while it is paused and idle
require("smallcores");                // v14.31: Core: Spark (1x1) and Core: Kernel (2x2)
require("adaptive");                  // v14.34: Adaptive Force Projector (typed radius) + phase boost fix
require("calibrator");                // v14.61: sandbox-only testing turret (percentage of max health a shot)
require("bigschem");                  // v14.61: schematics up to 400x400 (light previews for big ones)
require("magmatite");                 // v14.35: Magmatite ammo for vanilla and Synapse turrets
require("routing");                   // v14.36: Hyper / Arc / Quantum sorters and gates (consecutive transfers)
require("ammofx");                    // v14.36: a status effect for every ammo item on every item turret
require("cull");                      // v14.34: Picket / Lookout / Longwatch cull small units
require("texscale");                 // v14.89: mobile build texture-scale guard
require("ascendants");                // v14.6: Ascendant tiers 11-20
require("newturrets");                // v14.38: Gravemark, Tether, Undertow, Overclock Array, Singularity Well
require("mechanics");                 // v14.39: Kindler (heat-up), Wreckshot (payload ammo), Oracle (counter-ammo)
require("burninggod");               // v14.41: The Burning God (boss)
require("francis");                   // v14.42: Purple Francis (boss) and his scream
require("lineweapons");               // v14.40: a unique weapon per line on T8-T10 + Ascendants
require("standoff");                  // v14.23: short side weapons no longer drag units into point-blank range
require("farsight");                  // v19.5: giants see and shoot farther
require("modwaves");                  // v14.6.1: Synapse units in every map's waves
require("menufit");                   // v23.3: building menus stay on the screen
require("gates");                     // v23.3: AI teams open their Titanic Doors for their army
require("legdangle");                 // v14.65: boosting legged units let their legs hang
require("hyperfield");                // v14.66: Hypernova force fields around its 3 strongest allies
require("monoline");                 // v14.72: Mono line T6-T10 support craft (heal beams, builds, Apeiron orbs)
require("spawnfab");                 // v14.73: unit fabricator build ghosts drawn above the hull
require("flaremiss");                // v14.73: Totality lancets lodge and explode
require("runes");                    // v18.0: signs round shells and circles
require("drift");                    // v19.3: loose limbs of the great Flares
require("oblivion2");                // v18.0: Oblivion: folding spines, crawling, rune shells
require("deep");                      // v19.4: the limbs of the Oblivion that slip out of our world
require("whisper");
require("oblivion-wrath");           // v18.0: Oblivion: the Eye of God, the Hand of God
require("oblivion-dread");           // v18.0: two Oblivions
require("oblivion");                 // v14.73: Oblivion tendrils
require("tethys");                   // v14.73: Tethys walks on land
require("beacon");                   // v14.73: Thalassa healing beacons
require("naval2");                   // v14.74: Leviathan ripple racks, Bowhead plates, Hexabranch healing lasers
require("theraphos");                 // v14.67: Theraphos grabs and rips armour off
require("crawljump");                 // v14.67: Nephilos leaps
require("arachnarch");                // v14.67: Needlers, harpoon, fangs
require("broodmother");               // v14.67: raised abdomen
require("nyxarach");                  // v14.67: brood fortress + the Puppeteer
require("paramount2");                // v14.64: Paramount rotary spin-up, shield projectors, Bulwarks
require("quiet");                     // v19.4: weapon sounds under a ceiling that grows with the unit
require("soundmix");                  // v14.63: per-sound concurrency limits (sounds were stealing each other's voices)
require("gone"); require("calmlegs"); require("onefree"); require("sky"); require("goo"); require("burrow"); require("deaths"); require("crash"); require("nukedrop"); require("atropos"); require("legblades"); require("brood"); require("anchor"); require("exits"); require("nuke"); require("cargo"); require("sectors"); require("terrain"); require("terrainview"); require("sandcore"); require("sandbox");   // v16.1: day clock + turning solar panels, Nuclear Shock Mine, Exodus pads, sandbox panel
require("retire");                    // v14.62: Ascendant tiers (T11-T20) retired - hidden, saves still load
require("conveyors");                 // v15.05: copper / titanium conveyors as fast as the bridges
require("turretlines");                // v15.06: five more tiers for each starting turret
require("multimetal");                 // v15.09: Multimetal ammo (after turretlines: copies its finished ammo)
require("multifactory");               // v15.09: Multifactory, replaces the Mini factories
require("omni"); require("bigbreak");                       // v15.10: OmniMetal feeds any factory, Multimetal in Surge Smelters
require("canisters");                  // v15.10: liquid canisters
require("conflux");                    // v15.10: Conflux Wall
require("powernodes");                 // v15.09: power nodes that make power / shield and repair themselves
require("crusher");                    // v15.06: Scrap Crusher
require("fortline2");                 // v15.07: Redoubt / Ravelin grenades, palisades, Barbican motors, Donjon sphere + teslas
require("slagstride");                // v15.07: forge warriors run through slag
require("corenet");                   // v15.08: extra cores strengthen the team
require("aicores");                   // v15.08: AI teams upgrade and add cores
require("loadout");                   // v15.05: bigger cores take bigger launch loadout schematics
require("research");                  // v15.03: tech tree in order (families, unit lines, planets) and research costs capped
require("liquidstore");
require("statfix");                   // v14.45: real numbers for stats over ~2.1 million (power, health...)
require("wardenfx");                  // v14.45: Warden blocks stop every laser and incendiary spread
require("turretanim");
require("teamicons");                 // v14.47: team colour in the icons of Synapse cores, projectors and vaults
require("supportbuffs");
require("apache");                    // v14.48: the Apache gunship boss (500-round chaingun, helicopter escorts)
require("err");
require("lifeline");                  // v23.2: restarts turrets and takes away shots that the game has stopped updating
require("autobattle");                // v18.6: nonstop battles in the Unit Arena
require("calmfloor");                 // v18.7: far out, the floor is one calm color per tile
require("rotorstall");                // v18.7: tractor beams stall helicopters
require("john");                      // v18.5: John Mindustry
require("octaplex");                  // v18.2: the boss with four dimensions
require("culmination"); require("culmination2"); require("culmination3"); require("culmination4");   // v14.55: jaws + splitting laser, tendril, flares, centipede boost
              // v14.49: the Culmination, a 50-segment mechanical worm boss                       // v14.48: "@Y&++*@* err", a joke boss on wave 2048              // v14.47: support units of every tier buff their allies (up to Hyperdrive)                // v14.45: recoiling barrels and opening flanks on every Synapse turret               // v14.44: Liquid Vault (mixed liquids) + Liquid Unloader
require("enemybuild");                // v14.43: enemy support units build outposts, repair stations and forts
require("sfx2");                      // v14.50: ElevenLabs sound effects (Apache, err, Culmination, bosses, buffs, Warden, builders)
require("mapsize");                   // v14.51: any map size in the editor (1..32767)
require("summoner");                  // v14.77: sandbox Unit Summoner + no unit cap for any team in sandbox
require("nocore");                    // v14.78: coreless maps (Proving Grounds): temporary load core, invincible flying builder
require("tankarmor");                 // v14.79: tank armour plates, Warden shield, Tyrant shield arm + bash, chaingun arms
require("heli2");                     // v14.81: cargo hooks (Peregrine, Condor), Gyrfalcon harpoons, Condor tilting fans
require("wheels");                    // v14.83: rolling, steering wheels on the light vehicles
require("motes");                     // v14.83: mote line - hover legs, tentacles, sticky orbs, gas, leeches, Blight eyes + lock-down
require("signature");                 // v22.0: one signature ability per line: Open Jaws, Payback, Slipstream, Decoy Flares, Hatching, Kindled
require("balance");                   // v22.0: damage of the lines evened out
function $synt1(){ try{ $synb1(); }catch(e){
        $synLog.err("[Synapse] Failed to save brain: @", e);
    } }
function $synb1(){
        require("learnq").finish(); saveDir.mkdirs();
        let text = serialize();
        if(brainFile.exists()) brainFile.copyTo(backupFile);
        brainFile.writeString(text);
        for(let i = 0; i < DOMAINS.length; i++) brains[DOMAINS[i]].dirty = false;
    }
function $synt2(fn, a, where){ try{ $synb2(fn, a, where); }catch(e){ reportError(where, e); } }
function $synb2(fn, a, where){ fn(a); }
function $synt3(unit, s, res){ try{ $synb3(unit, s, res); }catch(e){ reportError("goal", e); } }
function $synb3(unit, s, res){ choose(unit, s, res.a); }
function $synf4(){ saveDir.mkdirs(); let text = serialize(); if(brainFile.exists()) brainFile.copyTo(backupFile); brainFile.writeString(text); }
function $sync5(fn, where){ return function(a){
        $synt2(fn, a, where);
    }; }
function $sync6(t){ return (n, i) => i < A.CLIMB && (i != A.OUTPOST || t >= 2); }
function $sync7(col){ return (n, owner) => {
        sparIncomeT[col.colonyTeam] = (sparIncomeT[col.colonyTeam] || 0) + n;
        if(owner != null && owner.id !== undefined){ let ai = tracked[owner.id]; if(ai && ai.unit == owner) ai.syn.biomass = (ai.syn.biomass || 0) + n; }
    }; }
function $sync8(x, y, see, team, e){ return other => {
        let d = $synMathf.dst(x, y, other.x, other.y);
        if(d > see && d - other.hitSize / 2 > see || !other.isValid() || !other.targetable(team) || war.isProtected(other)) return;
        e.n++;
        e.hp += other.health + other.shield;
        e.cx += other.x; e.cy += other.y;
        let r = other.range();
        if(r > e.maxRange) e.maxRange = r;
        if(d < e.nearestD){ e.nearestD = d; e.nearest = other; }
    }; }
function $sync9(unit, al){ return other => {
        if(other === unit || other.dead) return;
        al.n++;
        if(other.health < other.maxHealth * 0.7) al.hurt++;
        al.hp += other.health + other.shield;
        al.cx += other.x; al.cy += other.y;
    }; }
function $synf10(b){ return (true); }
function $sync11(w){ return b => {
            let n = b.block.name;
            w.mine++;
            if(n.indexOf("bastion") >= 0 || n.indexOf("carapace") >= 0 || n.indexOf("rampart") >= 0) w.walls++;
            else if(n.indexOf("mending") >= 0 || n.indexOf("war-gland") >= 0 || n.indexOf("nurture") >= 0) w.sup++;
        }; }
function $synf12(e){ return (reportError("learn", e)); }
function $synf13(u){
                if(shouldControl(u)) claim(u);
            }
