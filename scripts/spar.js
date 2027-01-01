// v5.1: The Spar, an organic faction that grows across the map.
//  * Growth (server): every few ticks the colony buds from random Spar tissue. Veins creep over open ground,
//    leaning toward the nearest untouched ore deposit; ore they reach is corrupted into blight (no longer mineable)
//    and, where there is room on a deposit, a Node buds. Solid terrain walls near the colony are overgrown into
//    armoured hives. Player buildings block growth, and every piece of tissue can be destroyed.
//  * Pulse: nutrients visibly flow along the veins: a glow travels outward from every node and heart, timed by
//    each vein's distance through the network.
// v5.2: Evolution. Nodes and hearts digest the blight around them (the corrupted ore is used up) and, once they have
//    eaten enough, evolve. Evolved tissue is tougher and can grow bigger organisms; veins around it swell into
//    arteries and nearby hives thicken into bone bastions. Spar flesh burns. A broodsac bursts into mites.
// v5.3:
//  * Biomass is one limited pool for the whole colony (kept in the save). It is only gained by corrupting ore, by
//    digesting blight, from a slow trickle from the hearts, and by killing: every unit or building the Spar destroy
//    feeds it. Every organism grown is paid for out of it; the pool's size grows with the colony's tissue.
//  * Veins grow as branching strands that reach out from their tips and mostly keep apart, instead of a solid mat.
//    Each vein draws strands toward the tissue next to it.
//  * Hearts, nodes and hives turn the ground around them into corrupted flesh, which slows walkers.
//  * More evolution: nodes up to Ancestral, hearts up to Colossal and Primordial; 13 organisms in all, up to the
//    armed hierarch and archon, and finally the gargantua, which a primordial heart grows once the colony is vast.
// The Spar are team 13. A map is a Spar map if it holds Spar tissue.
// v6.4: the colony is a factory. The Spar of team 13 are the colony every map has; on maps with several Spar
// factions (War of the Spar) teams 14-16 are colonies of their own, each with its own biomass, plans, wells,
// tissue and strand renderer. An instance whose team has nothing on the map stays idle.
const $Team = Team, $Color = Color, $Time = Time, $Math = Math, $Vars = Vars, $Mathf = Mathf, $Draw = Draw, $Layer = Layer, $Log = Log, $EventType = EventType, $Blocks = Blocks, $Units = Units, $Fx = Fx, $Effect = Effect, $Angles = Angles, $Trigger = Trigger, $Core = Core;
const SPAR_TEAMS = {
    13: {index: 0, name: "spar", title: "The Spar", col: "ff4f9a", light: "ff9ccb", dark: "8a1f55"},
    14: {index: 1, name: "spar-azure", title: "The Azure Spar", col: "4fb8ff", light: "a8dcff", dark: "1f4f8a"},
    15: {index: 2, name: "spar-verdant", title: "The Verdant Spar", col: "7ee05a", light: "c2f5a8", dark: "2f6e1f"},
    16: {index: 3, name: "spar-violet", title: "The Violet Spar", col: "c06bff", light: "e2b8ff", dark: "4f1f8a"}
};
function colony(TEAMID){
let PRIMARY = TEAMID == 13, SPAR = $Team.get(TEAMID);
// v14.75: a GUEST colony is the Spar tissue of an ordinary team (hearts planted by its mind-controlled Gargantuas, or
// placed in the editor): it grows, corrupts and breeds for that team, but only its synapse-spar-* blocks are tissue and
// the team keeps its own name and colours
const GUEST = SPAR_TEAMS[TEAMID] == null;
const TAG = PRIMARY ? "spar." : GUEST ? "sparT" + TEAMID + "." : "spar" + TEAMID + ".";     // save keys (team 13 keeps the old ones)
const IDENT = GUEST ? {index: -1, name: SPAR.name, title: "Spar of " + SPAR.name, col: SPAR.color.toString().substring(0, 6), light: "ffffff", dark: "444444"} : SPAR_TEAMS[TEAMID];
let kit = require("kit");
const FLESH = $Color.valueOf("b8413f"), PULSE = $Color.valueOf("ff8a6a");
let MAX_TISSUE = 7000; const GROW_EVERY = 18, SPAWN_EVERY = 60, GRACE = 60 * 150, RAMP = 60 * 900;
const NODE_EVOLVE = [70, 220, 600], HEART_EVOLVE = [160, 520, 1300, 2600];   // tiles of blight eaten to reach the next stage
const BM_CORRUPT = 2, BM_DIGEST = 8, BM_KILL = 0.06, BM_KILL_MAX = 60000, BM_START = 300;   // a kill gives 6% of the victim's total health (health + shield)
let clock = 0;
let VEIN, NODE, HIVE, HEART, BLIGHT, TYPES, ARTERY, BASTION, NODES, HEARTS, MITE, BROOD, GARG, FLOOR;
// v5.6: sea tissue
let TENDRIL, SEA_NODE, SEA_HEART, BLOOD, DEEP_BLOOD, seaTimer = 0, landTier = 1;
let fed = new IntIntMap();        // feeder pos -> blight tiles digested (mirrored into rules tags for saves)
let pool = BM_START;              // the colony's biomass
let burnTimer = 0, poolTimer = 0, gargTimer = 0;
let ores = [];                    // packed positions of untouched ore tiles
let dist = new IntIntMap();       // tissue tile -> network distance from the nearest node/heart (for the pulse)
let feedList = null, feedIdx = 0;
let timer = 0, spawnTimer = 0, distTimer = 0, feedTimer = 0, active = false;
let G = {};
const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

// v5.7: the Spar are their own team, "spar", with a colour of their own: a fleshy rose that can't be mistaken for crux
// red or malis violet on the minimap, health bars and team-tinted parts.
const TEAM_C = $Color.valueOf(IDENT.col);
if(!GUEST) SPAR.name = IDENT.name;
function colours(){
    if(GUEST) return;
    $t1(SPAR, IDENT, TEAM_C);
}

function own(b){ return b != null && b.team == SPAR && (!GUEST || b.block.name.indexOf("synapse-spar-") == 0); }
function isSpar(t){ return t != null && own(t.build); }
// the colony's tissue (for a guest: its team's synapse-spar-* buildings only, cached for half a second)
let tisCache = null, tisTime = -1;
function tissue(){
    if(!GUEST) return SPAR.data().buildings;
    if(tisCache != null && $Time.time - tisTime < 30 && $Time.time >= tisTime) return tisCache;
    let out = new Seq(); SPAR.data().buildings.each(cons($c10(own, out)));
    tisCache = out; tisTime = $Time.time; return out;
}
function sparUnits(){
    if(!GUEST) return SPAR.data().units.size;
    let n = 0; SPAR.data().units.each(cons(u => { if(u.type.name.indexOf("synapse-spar") == 0) n++; })); return n;
}
function pulseAt(pos, beat){
    let d = dist.get(pos, 24);
    let p = $Math.pow($Math.max(0, $Math.sin($Time.time * 0.085 - d * 0.55)), 3);
    if(beat) p = $Math.max(p, $Math.pow($Math.max(0, $Math.sin($Time.time * 0.11)), 12), $Math.pow($Math.max(0, $Math.sin($Time.time * 0.11 - 0.7)), 12) * 0.7);
    return p;
}
let reg = $c11(G);

// strands from a vein toward the Spar tissue around it (diagonals only where no straight neighbour already joins)
function drawLinks(b, vname){
    let link = reg(vname + "-link"), lg = reg(vname + "-link-glow");
    if(!link.found()) return;
    let t = b.tile, p = pulseAt(b.pos(), false), thick = vname == "spar-artery" ? 4 : 3;
    for(let k = 0; k < 8; k++){
        let dx = D8[k][0], dy = D8[k][1], n = $Vars.world.tile(t.x + dx, t.y + dy);
        if(!isSpar(n)) continue;
        if(dx != 0 && dy != 0 && (isSpar($Vars.world.tile(t.x + dx, t.y)) || isSpar($Vars.world.tile(t.x, t.y + dy)))) continue;
        let len = $Math.sqrt(dx * dx + dy * dy) * 4 + 0.6, ang = $Mathf.atan2(dx, dy) * $Mathf.radDeg;
        let cx = b.x + dx * 2, cy = b.y + dy * 2;
        $Draw.z($Layer.block - 0.02);
        $Draw.rect(link, cx, cy, len, thick, ang);
        if(lg.found()){
            $Draw.z($Layer.blockAdditive); $Draw.blend(Blending.additive);
            $Draw.color(PULSE, 0.04 + 0.4 * p); $Draw.rect(lg, cx, cy, len, thick, ang);
            $Draw.blend(); $Draw.color();
        }
    }
    $Draw.z($Layer.block);
}

function initBlocks(){
    try{
        colours();
        // v6.8: every Spar building has half the health it used to (once, from the primary colony)
        if(PRIMARY) $Vars.content.blocks().each(cons($f12));
        let b = $f13;
        VEIN = b("spar-vein"); NODE = b("spar-node"); HIVE = b("spar-hive"); HEART = b("spar-heart"); BLIGHT = b("spar-blight");
        ARTERY = b("spar-artery"); BASTION = b("spar-bastion"); FLOOR = b("spar-flesh");
        NODES = [NODE, b("spar-node-mature"), b("spar-node-elder"), b("spar-node-ancestral")];
        TENDRIL = b("spar-tendril"); SEA_NODE = b("spar-sea-node"); SEA_HEART = b("spar-sea-heart");
        BLOOD = b("spar-bloodwater"); DEEP_BLOOD = b("spar-deep-bloodwater");
        HEARTS = [HEART, b("spar-heart-mature"), b("spar-heart-ancient"), b("spar-heart-colossal"), b("spar-heart-primordial")];
        // [unit, biomass cost, chance per try, tissue tier needed, most alive at once]
        // tiers: node 0-3 (normal, mature, elder, ancestral); heart 1-5 (normal, mature, ancient, colossal, primordial)
        TYPES = [["spar-archon", 32000, 0.5, 5, 1], ["spar-skymother", 24000, 0.4, 4, 1], ["spar-hierarch", 22000, 0.5, 4, 2],
                 ["spar-sovereign", 14000, 0.5, 3, 3], ["spar-dreadwing", 13000, 0.4, 3, 3], ["spar-behemoth", 6000, 0.4, 2, 5],
                 ["spar-wyvern", 5000, 0.35, 2, 6], ["spar-hydra", 4500, 0.35, 2, 5], ["spar-maw", 2200, 0.3, 1, 10],
                 ["spar-ravager", 900, 0.35, 1, 16], ["spar-harrier", 900, 0.35, 1, 16], ["spar-broodsac", 700, 0.3, 1, 14],
                 ["spar-brute", 380, 0.4, 0, 40], ["spar-stinger", 160, 0.35, 0, 40], ["spar-spitter", 110, 0.5, 0, 60],
                 ["spar-stalker", 60, 0.5, 0, 60], ["spar-gnat", 40, 0.4, 0, 80], ["spar-mite", 30, 1, 0, 999], ["spar-tick", 20, 0.4, 0, 60]]
            .concat([["spar-mantid", 1200, 0.35, 1, 12]])
            // v6.0: giants and camouflaged hunters
            .concat([["spar-devourer", 60000, 0.5, 5, 1], ["spar-tempest", 45000, 0.5, 5, 1], ["spar-phantom", 6000, 0.35, 3, 3], ["spar-skulker", 500, 0.4, 1, 10]])
            // v6.5: workers, who learn to build walls, pods, menders, glands and outposts
            .concat([["spar-architect", 12000, 0.35, 3, 2], ["spar-mason", 3000, 0.3, 2, 4], ["spar-weaver", 700, 0.45, 1, 5], ["spar-tender", 140, 0.6, 0, 8]])
            // v6.8: new species
            .concat([["spar-gorger", 9000, 0.35, 3, 2], ["spar-thornback", 2400, 0.4, 2, 4], ["spar-siphon", 900, 0.4, 1, 4],
                     ["spar-bloater", 650, 0.35, 1, 5], ["spar-leaper", 380, 0.45, 1, 8], ["spar-spitter", 120, 0.55, 0, 10]])
            .map($f14);
        // v5.6: sea organisms, grown only by sea nodes and sea hearts
        TYPES = TYPES.concat([["spar-leviathan", 30000, 0.5, 5, 1], ["spar-tidemother", 16000, 0.45, 4, 2], ["spar-abyssal", 6000, 0.4, 3, 4],
                 ["spar-siren", 1500, 0.4, 2, 10], ["spar-eel", 200, 0.45, 1, 30], ["spar-leech", 40, 1, 1, 60], ["spar-maelstrom", 50000, 0.5, 5, 1]]
            .map($f15));
        TYPES.sort($f16);
        MITE = $Vars.content.unit("synapse-spar-mite"); BROOD = $Vars.content.unit("synapse-spar-broodsac");
        GARG = $Vars.content.unit("synapse-spar-gargantua");
        let glow = $c17(drawLinks, reg, pulseAt, PULSE);
        // v6.0.1: strands (veins, arteries, tendrils) are drawn by the game's static block cache; their links and
        // pulse are drawn by the chunk renderer below (one batched pass, no per-building scripts)
        if(!PRIMARY) return;          // the blocks are shared: only the first colony sets up how they are drawn
        [VEIN, ARTERY, TENDRIL].forEach($f18);
        glow(SEA_NODE, "spar-sea-node-glow", true, null);
        glow(SEA_HEART, "spar-sea-heart-glow", true, null);
        NODES.forEach($c19(glow));
        if(!GUEST) HEARTS.forEach($c20(glow));
    }catch(e){ $Log.err("[Synapse] spar init: " + e); }
}
if(GUEST) initBlocks(); else Events.on($EventType.ContentInitEvent, initBlocks);

// a biomass readout under the top HUD while the Spar are on the map
if(!GUEST) Events.on($EventType.ClientLoadEvent, () => {
    colours();
    $t2(IDENT, active, pool, capacity, held, planText, hooks);
});

function isOre(t){ return t.overlay() != null && t.overlay() != $Blocks.air && t.overlay() != BLIGHT && t.overlay().itemDrop != null && t.block() == $Blocks.air; }

function onLoad(){
    MAX_TISSUE = parseInt($Vars.state.rules.tags.get("synapse.spar.maxTissue", "7000")) || 7000;     // v6.4: per-map cap per colony
    wells = []; wellSet = {}; held = 0; scanRow = PRIMARY || tissue().size > 0 ? 0 : -1; presence = null; presJob = null; sweep = null; capTime = -1;
    plan = {mode: "grow", goal: null, cost: 0, mats: null, until: 0};
    try{
        colours();
        active = false; ores = []; dist.clear(); fed.clear(); clock = $Vars.state.tick > GRACE ? GRACE : 0;
        let tags = $Vars.state.rules.tags;
        pool = tags.containsKey(TAG + "biomass") ? parseFloat(tags.get(TAG + "biomass")) : BM_START;
        tags.each($c21(TAG, fed));
        tisTime = -1;
        if(!PRIMARY && tissue().size == 0) return;     // (no colony of this team here: skip the scan)
        $Vars.world.tiles.eachTile(cons(t => {
            if(own(t.build)) active = true;
            if(isOre(t)) ores.push(t.pos());
        }));
        if(active){ recomputeDist(true); $Log.info("[Synapse] The Spar (" + IDENT.title + ") are on this map (" + tissue().size + " tissue, " + ores.length + " ore tiles, biomass " + $Math.floor(pool) + ")"); }
    }catch(e){ $Log.err("[Synapse] spar load: " + e); }
}
Events.on($EventType.WorldLoadEvent, onLoad);
if(GUEST && $Vars.state.isGame()) onLoad();

function tierOf(b){
    if(b.block == SEA_NODE) return 1;
    if(b.block == SEA_HEART) return $Math.max(2, landTier);
    let i = NODES.indexOf(b.block); if(i >= 0) return i; i = HEARTS.indexOf(b.block); return i >= 0 ? i + 1 : -1;
}
function isSea(b){ return b.block == SEA_NODE || b.block == SEA_HEART; }
function isFeeder(b){ return NODES.indexOf(b.block) >= 0 || HEARTS.indexOf(b.block) >= 0 || isSea(b); }
function isHeart(b){ return HEARTS.indexOf(b.block) >= 0; }
function feeders(){
    let out = new Seq(), d = SPAR.data();
    NODES.concat(HEARTS).concat([SEA_NODE, SEA_HEART]).forEach($c22(out, d));
    return out;
}
function nearAny(blocks, x, y, r){ for(let i = 0; i < blocks.length; i++) if(nearTissue(blocks[i], x, y, r)) return true; return false; }
function evolved(){ return NODES.slice(1).concat(HEARTS.slice(1)); }

// ---------------------------------------------------------------- biomass
// v6.2: storage grows with the colony's feeders and with every blight well it holds; cached, recomputed each second
let capCache = 2000, capTime = -1;
function capacity(){
    if(capTime >= 0 && $Time.time - capTime < 60) return capCache;
    let c = 2000;
    feeders().each(cons(b => { let t = tierOf(b) + 1; c += 1000 * t * t; }));
    capCache = c + held * WELL_CAP; capTime = $Time.time;
    return capCache;
}

// ---------------------------------------------------------------- v6.2: blight wells
// Corrupted ore is no longer used up. Every blight tile the colony still holds (Spar tissue within a chunk or two)
// is a well that yields WELL_RATE biomass a second and adds WELL_CAP storage: the more ore it corrupts and keeps,
// the richer it gets. Wells are found by a background scan on load and added as ore is corrupted; whether each is
// held is checked against a coarse 8x8-tile grid of where Spar tissue stands, rebuilt a slice at a time.
const WELL_RATE = 0.055, WELL_CAP = 30, PC = 8;   // v6.8: was 0.1 (Spar income nerf)
let wells = [], wellSet = {}, held = 0, scanRow = -1;
let presence = null, presJob = null, sweep = null;
function addWell(t){ let p = t.pos(); if(wellSet[p]) return; wellSet[p] = true; wells.push(p); }
function blightAt(t){ t.setOverlayNet(BLIGHT); addWell(t); }
function wellsTick(){
    let w = $Vars.world.width(), h = $Vars.world.height();
    // the load-time scan for existing blight: a few rows a tick
    if(scanRow >= 0){
        for(let k = 0; k < 6 && scanRow < h; k++, scanRow++){
            for(let x = 0; x < w; x++){ let t = $Vars.world.tile(x, scanRow); if(t.overlay() == BLIGHT) addWell(t); }
        }
        if(scanRow >= h) scanRow = -1;
    }
    // where the tissue is
    if(presJob != null){
        let j = presJob;
        for(let n = 0; n < 1500 && j.i < j.all.size; n++, j.i++){
            let b = j.all.get(j.i), t = b.tile;
            j.grid[$Math.floor(t.x / PC) + $Math.floor(t.y / PC) * j.gw] = 1;
        }
        if(j.i >= j.all.size){ presence = j; presJob = null; sweep = {i: 0, held: 0}; }
    }
    // which wells are held (and which no longer exist)
    if(sweep != null && presence != null){
        let g = presence.grid, gw = presence.gw, gh = presence.gh;
        for(let n = 0; n < 600 && sweep.i < wells.length; n++){
            let p = wells[sweep.i], x = p >>> 16, y = p & 0xFFFF;
            let t = $Vars.world.tile(x, y);
            if(t == null || t.overlay() != BLIGHT){ delete wellSet[p]; wells[sweep.i] = wells[wells.length - 1]; wells.pop(); continue; }
            let cx = $Math.floor(x / PC), cy = $Math.floor(y / PC), ok = false;
            for(let dx = -1; dx <= 1 && !ok; dx++) for(let dy = -1; dy <= 1 && !ok; dy++){
                let ax = cx + dx, ay = cy + dy;
                if(ax >= 0 && ay >= 0 && ax < gw && ay < gh && g[ax + ay * gw] == 1) ok = true;
            }
            if(ok) sweep.held++;
            sweep.i++;
        }
        if(sweep.i >= wells.length){ held = sweep.held; sweep = null; }
    }
}
function startPresence(){
    let gw = $Math.ceil($Vars.world.width() / PC), gh = $Math.ceil($Vars.world.height() / PC), grid = new Array(gw * gh).fill(0);
    presJob = {all: tissue().copy(), i: 0, grid: grid, gw: gw, gh: gh};
}

// ---------------------------------------------------------------- v6.2: saving up
// When it is not under attack, the colony now and then picks something big it can't yet afford (a giant, the top
// organism of its tier) and saves for it: biomass and that organism's materials are held back from lesser spending
// until it can grow it. Under attack it spends everything.
let plan = {mode: "grow", goal: null, cost: 0, mats: null, until: 0}, lastIncome = 0;
// v6.3: every bit of health its hearts lose, as a fraction of their max health, summed (the brain is punished for it)
let heartHurt = 0, heartHp = new IntFloatMap(), heartTimer = 0;
function heartWatch(){
    SPAR.cores().each(cons(c => {
        let p = c.pos(), last = heartHp.get(p, c.health);
        if(c.health < last) heartHurt += (last - c.health) / $Math.max(1, c.maxHealth);
        heartHp.put(p, c.health);
    }));
}
function threatened(){
    let hit = false;
    feeders().each(cons(b => { if(!hit && (isHeart(b) || b.block == SEA_HEART) && $Units.closestEnemy(SPAR, b.x, b.y, 280, boolf($f23)) != null) hit = true; }));
    return hit;
}
function choosePlan(){
    if(clock < GRACE){ plan = {mode: "grow", goal: null, cost: 0, mats: null, until: 0}; return; }
    if(threatened()){ plan = {mode: "defend", goal: null, cost: 0, mats: null, until: clock + 60 * 20}; return; }
    let seaTier = 0;
    feeders().each(cons(b => { if(isSea(b)) seaTier = $Math.max(seaTier, tierOf(b)); }));
    let cap = capacity(), cands = [];
    for(let k = 0; k < TYPES.length; k++){
        let ty = TYPES[k];
        if(ty[0] == null || ty[1] < 1000 || ty[3] > (ty[5] ? seaTier : landTier) || SPAR.data().countType(ty[0]) >= ty[4]) continue;
        if(ty[1] > cap * 0.95) continue;
        // only goals it can reach in about 12 minutes of saving at its current income
        let eta = (ty[1] - pool) / $Math.max(1, lastIncome * 0.55);
        if(eta > 60 * 12) continue;
        cands.push(ty);
    }
    if(cands.length == 0 || $Math.random() < 0.3){ plan = {mode: "grow", goal: null, cost: 0, mats: null, until: clock + 60 * 30}; return; }
    cands.sort($f24);
    let ty = cands[$Math.floor($Math.random() * $Math.min(3, cands.length))];
    let eta = (ty[1] - pool) / $Math.max(1, lastIncome * 0.55);
    plan = {mode: "save", goal: ty, cost: ty[1], mats: hooks.needs != null ? hooks.needs(ty[0]) : null, until: clock + 60 * $Math.max(240, $Math.min(60 * 16, eta * 1.4)), allow: 0};
}
function planText(){
    if(plan.mode == "save" && plan.goal != null) return "  [#ff9ccb]saving for " + plan.goal[0].localizedName + " " + $Math.min(100, $Math.floor(pool / plan.cost * 100)) + "%[]";
    if(plan.mode == "defend") return "  [scarlet]defending[]";
    return "";
}
function saving(){ return plan.mode == "save" ? plan.cost : 0; }
// the goal, when affordable, is grown at the first feeder that can
function growGoal(fs){
    let ty = plan.goal;
    if(ty == null || pool < ty[1]) return false;
    for(let i = 0; i < fs.size; i++){
        let b = fs.get(i);
        if(ty[3] > tierOf(b) || ty[5] != isSea(b) || !$Units.canCreate(SPAR, ty[0])) continue;
        if(hooks.afford != null && !hooks.afford(ty[0], b, true)) continue;
        spend(ty[1]);
        if(hooks.pay != null) hooks.pay(ty[0], b);
        birth(ty[0], b);
        $Vars.ui != null && !$Vars.headless ? $Fx.spawnShockwave.at(b.x, b.y, 80) : null;
        plan = {mode: "grow", goal: null, cost: 0, mats: null, until: clock + 60 * 20};
        return true;
    }
    return false;
}
let hooks = {onGain: null, afford: null, pay: null, hud: null, reserve: null, needs: null};      // main.js: rewards the Spar brain for biomass
function gain(n, owner){ let before = pool; pool = $Math.min(capacity(), pool + n); if(hooks.onGain != null && pool > before) $t3(hooks, pool, before, owner); }
function spend(n){ if(pool < n) return false; pool -= n; return true; }

// kills feed the colony (bullets: bites, acid, stings, drains)
Events.on($EventType.UnitBulletDestroyEvent, e => {
    $t4(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL);
});
Events.on($EventType.BuildingBulletDestroyEvent, e => {
    $t5(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL);
});
function feedKill(maxHealth, owner){ gain($Math.min(BM_KILL_MAX, maxHealth * BM_KILL), owner); }

function water(t){ return t != null && t.build == null && t.block() == $Blocks.air && t.floor().isLiquid && !t.floor().solid; }
function free(t){ return t != null && t.build == null && t.block() == $Blocks.air && !t.floor().isDeep() && !t.floor().solid && !t.floor().isLiquid; }

function nearestOre(x, y){
    let best = -1, bd = 1e9;
    for(let i = 0; i < 28 && ores.length > 0; i++){
        let k = $Math.floor($Math.random() * ores.length), p = ores[k];
        let ox = Point2.x(p), oy = Point2.y(p), d = $Math.abs(ox - x) + $Math.abs(oy - y);
        let t = $Vars.world.tile(p);
        if(t == null || !isOre(t)){ ores[k] = ores[ores.length - 1]; ores.pop(); continue; }
        if(d < bd && d < 60){ bd = d; best = p; }
    }
    return best;
}

function nearTissue(block, x, y, r){
    for(let dx = -r; dx <= r; dx++) for(let dy = -r; dy <= r; dy++){
        let t = $Vars.world.tile(x + dx, y + dy);
        if(t != null && t.build != null && t.build.block == block && t.build.team == SPAR) return true;   // (block is Spar tissue)
    }
    return false;
}

// Spar tissue around a tile other than the building `except`
function crowd(n, except){
    let c = 0;
    for(let k = 0; k < 8; k++){
        let m = $Vars.world.tile(n.x + D8[k][0], n.y + D8[k][1]);
        if(isSpar(m) && m.build != except) c++;
    }
    return c;
}

// ---------------------------------------------------------------- growth
function grow(){
    let bs = tissue();
    if(bs.size == 0){ active = false; return; }
    if(bs.size >= MAX_TISSUE) return;
    let steps = $Math.min(10, 2 + $Math.floor(feeders().size * 0.6));
    for(let s = 0; s < steps; s++){
        let b = bs.random();
        if(b == null || b.block == HIVE || b.block == BASTION) continue;
        let vein = b.block == VEIN || b.block == ARTERY || b.block == TENDRIL;
        let dir = -1;
        if(vein){
            // strands grow from their tips: a vein already joined on several sides rarely sprouts again
            let joins = [];
            for(let k = 0; k < 8; k++) if(isSpar($Vars.world.tile(b.tile.x + D8[k][0], b.tile.y + D8[k][1]))) joins.push(k);
            if(joins.length >= 3 && $Math.random() < 0.85) continue;
            if(joins.length == 2 && $Math.random() < 0.6) continue;
            if(joins.length >= 1) dir = (joins[0] + 4 + [-1, 0, 0, 1][$Math.floor($Math.random() * 4)] + 8) % 8;   // carry on away from the parent
        }
        let off = $Math.floor(b.block.size / 2), ox = b.tile.x - off + $Math.floor($Math.random() * b.block.size), oy = b.tile.y - off + $Math.floor($Math.random() * b.block.size);
        let target = $Math.random() < (vein ? 0.4 : 0.65) ? nearestOre(ox, oy) : -1;
        if(target >= 0){
            let tx = Point2.x(target) - ox, ty = Point2.y(target) - oy;
            let k = $Math.round($Mathf.atan2(tx, ty) / ($Math.PI / 4));
            dir = ((k % 8) + 8) % 8;
            if($Math.random() < 0.35) dir = (dir + ($Math.random() < 0.5 ? 1 : 7)) % 8;     // meander
        }
        if(dir < 0) dir = $Math.floor($Math.random() * 8);
        let dx = D8[dir][0], dy = D8[dir][1];
        let reach = b.block.size > 1 ? $Math.ceil(b.block.size / 2) : 1;
        let n = $Vars.world.tile(ox + dx * reach, oy + dy * reach);
        if(n == null) continue;
        if(n.block().isStatic()){
            // overgrow rock near the heart of the colony into hives
            if($Math.random() < 0.5 && (nearAny(NODES, n.x, n.y, 12) || nearAny(HEARTS, n.x, n.y, 22))){
                n.setNet(nearAny([NODES[2], NODES[3], HEARTS[2], HEARTS[3], HEARTS[4]], n.x, n.y, 12) ? BASTION : HIVE, SPAR, 0);
                $Fx.sapExplosion.at(n.worldx(), n.worldy());
            }
            continue;
        }
        if(water(n) && TENDRIL != null){
            // v5.6: tissue reaching water sends tendrils across it; now and then one swells into a floating sea node
            if(crowd(n, b) > 0 && $Math.random() > 0.05) continue;
            let room = true;
            for(let i = 0; i < 2; i++) for(let j = 0; j < 2; j++) if(!water($Vars.world.tile(n.x + i, n.y + j))) room = false;
            if(room && $Math.random() < 0.08 && !nearTissue(SEA_NODE, n.x, n.y, 9) && !nearTissue(SEA_HEART, n.x, n.y, 8)){
                n.setNet(SEA_NODE, SPAR, 0); $Fx.bubble.at(n.worldx(), n.worldy());
            }else n.setNet(TENDRIL, SPAR, 0);
            continue;
        }
        if(!free(n)) continue;
        // keep strands apart: only now and then does one grow into another and close a loop
        if(crowd(n, b) > 0 && $Math.random() > 0.05) continue;
        if(isOre(n)){
            blightAt(n);
            gain(BM_CORRUPT);
            // bud a node on the deposit if there's room and no node close by
            let room = true;
            for(let i = 0; i < 2; i++) for(let j = 0; j < 2; j++) if(!free($Vars.world.tile(n.x + i, n.y + j))) room = false;
            if(room && !nearAny(NODES, n.x, n.y, 7) && !nearAny(HEARTS, n.x, n.y, 6)){
                n.setNet(NODE, SPAR, 0);
                $Fx.spawnShockwave.at(n.worldx(), n.worldy(), 20);
                continue;
            }
        }
        n.setNet(nearAny(evolved(), n.x, n.y, 8) ? ARTERY : VEIN, SPAR, 0);
    }
}

// blight within reach of a node or heart is digested a few tiles at a time (used up for biomass, and counted toward its
// next evolution); nearby untouched ore is slowly corrupted
function countFeed(b){
    // v6.2: feeders no longer eat their blight; they draw on it (it evolves them) and corrupt more ore within reach
    let tier = tierOf(b), heart = isHeart(b);
    let r = heart ? 14 : 8 + tier * 2, eat = 2 + tier * 2, near = 0;
    for(let dx = -r; dx <= r; dx++) for(let dy = -r; dy <= r; dy++){
        let t = $Vars.world.tile(b.tile.x + dx, b.tile.y + dy);
        if(t == null) continue;
        if(t.overlay() == BLIGHT){ near++; if(!wellSet[t.pos()]) addWell(t); }
        else if(isOre(t) && $Math.random() < 0.15){ blightAt(t); gain(BM_CORRUPT); near++; }
    }
    let fedNow = $Math.min(eat, $Math.floor(near * 0.1 + $Math.random()));
    if(fedNow > 0){
        addFed(b, fedNow);
        if(!$Vars.headless && $Math.random() < 0.5) $Fx.sapped.at(b.x + $Mathf.range(r * 4), b.y + $Mathf.range(r * 4));
    }
}

// support tissue turns the ground around it into flesh
function corrupt(b, r, tries){
    if(FLOOR == null) return;
    if(isSea(b)){
        // sea tissue bleeds into the water around it
        for(let i = 0; i < tries; i++){
            let a = $Math.random() * $Math.PI * 2, d = $Math.sqrt($Math.random()) * r;
            let t = $Vars.world.tile(b.tile.x + $Math.round($Math.cos(a) * d), b.tile.y + $Math.round($Math.sin(a) * d));
            if(t == null || !t.floor().isLiquid || t.floor() == BLOOD || t.floor() == DEEP_BLOOD || t.floor().solid || t.floor().name.startsWith("synapse-spar-")) continue;   // v8.1: leave dug pools alone
            t.setFloorNet(t.floor().isDeep() ? DEEP_BLOOD : BLOOD, t.overlay());
        }
        return;
    }
    for(let i = 0; i < tries; i++){
        let a = $Math.random() * $Math.PI * 2, d = $Math.sqrt($Math.random()) * r;
        let t = $Vars.world.tile(b.tile.x + $Math.round($Math.cos(a) * d), b.tile.y + $Math.round($Math.sin(a) * d));
        if(t == null || t.floor() == FLOOR || t.floor().isDeep() || t.floor().isLiquid || t.floor().solid) continue;
        if(t.build != null && !own(t.build)) continue;
        t.setFloorNet(FLOOR, t.overlay());
    }
}
function corruptAll(){
    feeders().each(cons(b => { if(b.isValid()) corrupt(b, (isHeart(b) || b.block == SEA_HEART ? 5 : 2) + b.block.size / 2 + tierOf(b) * 1.5, 4 + tierOf(b) * 2); }));
    [HIVE, BASTION].forEach($c25(SPAR, corrupt));
}

function addFed(b, n){
    let p = b.pos(), v = fed.get(p, 0) + n;
    fed.put(p, v);
    $Vars.state.rules.tags.put(TAG + "fed." + p, "" + v);
    let heart = isHeart(b), list = heart ? HEARTS : NODES, stage = list.indexOf(b.block);
    let need = (heart ? HEART_EVOLVE : NODE_EVOLVE)[stage];
    if(need != null && v >= need && list[stage + 1] != null) evolve(b, list[stage + 1], stage + 1);
}

function evolve(b, into, stage){
    let t = b.tile, hf = b.healthf(), x = b.x, y = b.y;
    t.setNet(into, SPAR, 0);
    if(t.build != null) t.build.health = t.build.maxHealth * $Math.max(0.6, hf);
    $Fx.spawnShockwave.at(x, y, into.size * 12);
    $Fx.upgradeCore.at(x, y, into.size);
    $Effect.shake(2 + stage * 2, 30, x, y);
    kit.sound("spar-evolve").at(x, y, 1.15 - stage * 0.08, 1);
    // veins around it swell into arteries; old enough tissue hardens the hives around it
    let r = into.size * 2 + 4 + stage * 3;
    for(let dx = -r; dx <= r; dx++) for(let dy = -r; dy <= r; dy++){
        let n = $Vars.world.tile(t.x + dx, t.y + dy);
        if(n == null || !own(n.build) || dx * dx + dy * dy > r * r) continue;
        if(n.build.block == VEIN) n.setNet(ARTERY, SPAR, 0);
        else if(stage >= 2 && n.build.block == HIVE) n.setNet(BASTION, SPAR, 0);
    }
    if(t.build != null) corrupt(t.build, 4 + stage * 2, 30 + stage * 10);
    $Log.info("[Synapse] Spar: " + into.localizedName + " evolved at " + t.x + "," + t.y);
}

// ---------------------------------------------------------------- organisms
function spawn(){
    let fs = feeders();
    // the colony stirs slowly: nothing for the first 2.5 minutes, then it ramps up over 15 minutes
    if(clock < GRACE) return;
    let ramp = $Mathf.clamp((clock - GRACE) / RAMP, 0.15, 1);
    let cap = $Math.min(170, 20 + fs.size * 6);
    if(sparUnits() >= cap) return;
    fs.shuffle();
    if(plan.mode == "save" && growGoal(fs)) return;
    for(let i = 0; i < fs.size; i++){
        if($Math.random() > ramp) continue;
        let b = fs.get(i), tier = tierOf(b), sea = isSea(b);
        for(let k = 0; k < TYPES.length; k++){
            let ty = TYPES[k];
            if(ty[0] == null || ty[3] > tier || ty[5] != sea) continue;
            let few = SPAR.data().countType(ty[0]) < ty[4];
            // old tissue saves biomass for the big organisms only it can grow
            if(ty[3] == tier && tier >= 1 && pool < ty[1] && few && $Math.random() < 0.6) break;
            if(pool < ty[1] || $Math.random() > ty[2] || !few) continue;
            if(!$Units.canCreate(SPAR, ty[0])) break;
            // v6.0: most organisms also need materials from organs connected to the tissue that grows them
            if(hooks.afford != null && !hooks.afford(ty[0], b)) continue;
            // ...and it holds back while it saves up for an organ or a turret (the smallest organisms still come)
            if(hooks.reserve != null && ty[1] > 60 && pool - ty[1] < hooks.reserve()) continue;
            // ...and while it saves for something big, only the cheapest fodder comes, and less of it
            // (a quarter of its income is its allowance for everything else)
            if(plan.mode == "save" && ty != plan.goal && ty[1] > (plan.allow || 0)) continue;
            spend(ty[1]);
            if(plan.mode == "save") plan.allow = (plan.allow || 0) - ty[1];
            if(hooks.pay != null) hooks.pay(ty[0], b);
            birth(ty[0], b);
            break;
        }
    }
    gargantua();
}

function birth(type, b){
    let a = $Math.random() * 360, r = b.block.size * 4 + 6 + type.hitSize * 0.3;
    if(type.naval){
        // sea organisms are born into open water around their sea tissue
        for(let i = 0; i < 12; i++){
            let t = $Vars.world.tileWorld(b.x + $Angles.trnsx(a, r), b.y + $Angles.trnsy(a, r));
            if(t != null && t.floor().isLiquid && !t.solid()) break;
            a += 30;
        }
    }
    let u = type.spawn(SPAR, b.x + $Angles.trnsx(a, r), b.y + $Angles.trnsy(a, r));
    u.rotation = a;
    $Fx.sapExplosion.at(u.x, u.y);
    kit.sound("spar-birth").at(u.x, u.y, $Mathf.clamp(1.4 - type.hitSize / 120, 0.6, 1.3), $Mathf.clamp(0.25 + type.hitSize / 100, 0.25, 1));
    if(type.hitSize > 60){ $Fx.spawnShockwave.at(u.x, u.y, type.hitSize); $Effect.shake(6, 60, u.x, u.y); }
    return u;
}

// the end of the game: a primordial heart grows a gargantua once the colony has been alive long enough and its pool
// is close to full
function gargantua(){
    if(GARG == null || (gargTimer += SPAWN_EVERY) < 600) return;
    gargTimer = 0;
    if(clock < GRACE + 60 * 60 * 20 || SPAR.data().countType(GARG) > 0 || pool < 40000) return;
    let hs = SPAR.data().getBuildings(HEARTS[4]);
    if(hs.size == 0) return;
    spend(40000);
    let u = birth(GARG, hs.random());
    $Log.info("[Synapse] Spar: a Gargantua has been born");
    kit.sound("spar-roar").at(u.x, u.y, 0.8, 2);
    if(!$Vars.headless) $Vars.ui.announce("[#ff4f9a]A Spar Gargantua has been born.", 5);
}

// a gargantua plants new hearts where the colony has none (v14.60: on the gargantua's own team - a Culmination's
// mind-controlled gargantua plants hearts for the Culmination's side)
function plantHeart(x, y, team){
    let t = $Vars.world.tileWorld(x, y);
    if(t == null || nearAny(HEARTS, t.x, t.y, 40)) return false;
    if(team != null && team != SPAR){      // another team's hearts don't show in the colony's tissue map
        let near = false; Groups.build.each(cons(b => { if(!near && HEARTS.indexOf(b.block) >= 0 && b.within(t.worldx(), t.worldy(), 40 * 8)) near = true; }));
        if(near) return false;
    }
    for(let i = -2; i <= 2; i++) for(let j = -2; j <= 2; j++){ let n = $Vars.world.tile(t.x + i, t.y + j); if(n == null || n.build != null || n.solid() || n.floor().isDeep()) return false; }
    t.setNet(HEARTS[1], team || SPAR, 0);
    if(team != null && team != SPAR && module.exports.ensure != null) module.exports.ensure(team);
    $Fx.spawnShockwave.at(t.worldx(), t.worldy(), 60); $Effect.shake(8, 60, t.worldx(), t.worldy());
    if(t.build != null) corrupt(t.build, 8, 60);
    return true;
}

// an old colony (an ancient heart or older) grows a sea heart in open water its tendrils have reached
function plantSeaHeart(){
    if(SEA_HEART == null || landTier < 3 || SPAR.data().getBuildings(SEA_HEART).size >= 2) return;
    let ts = SPAR.data().getBuildings(TENDRIL);
    for(let k = 0; k < 8 && ts.size > 0; k++){
        let t = ts.random().tile;
        if(nearTissue(SEA_HEART, t.x, t.y, 50)) continue;
        let ok = true;
        for(let i = -3; i <= 3 && ok; i++) for(let j = -3; j <= 3 && ok; j++){
            let n = $Vars.world.tile(t.x + i, t.y + j);
            if(n == null || !n.floor().isLiquid || n.solid() || (n.build != null && n.build.block != TENDRIL)) ok = false;
        }
        if(!ok) continue;
        for(let i = -2; i <= 2; i++) for(let j = -2; j <= 2; j++){ let n = $Vars.world.tile(t.x + i, t.y + j); if(n.build != null) n.setAir(); }
        t.setNet(SEA_HEART, SPAR, 0);
        $Fx.spawnShockwave.at(t.worldx(), t.worldy(), 60);
        kit.sound("spar-evolve").at(t.worldx(), t.worldy(), 0.8, 1.5);
        $Log.info("[Synapse] Spar: a sea heart grew at " + t.x + "," + t.y);
        return;
    }
}

// network distance from the nearest feeder, for the pulse. v6.0.1: computed a slice at a time across frames (a full
// pass over thousands of tiles in one frame was a visible stutter); `full` finishes it at once (map load)
let distJob = null, distVersion = 0;
function recomputeDist(full){
    if(distJob != null && !full) return;
    let q = new IntQueue(), nd = new IntIntMap();
    feeders().each(cons($c26(nd, q)));
    distJob = {q: q, nd: nd, guard: 0};
    if(full) distStep(1e9);
}
function distStep(budget){
    let j = distJob;
    if(j == null) return;
    let q = j.q, nd = j.nd, n = 0;
    while(!q.isEmpty() && n++ < budget && j.guard++ < 60000){
        let p = q.removeFirst(), d = nd.get(p, 0), t = $Vars.world.tile(p);
        if(t == null) continue;
        let b = t.build, sz = b != null ? b.block.size : 1, off = $Math.floor(sz / 2);
        for(let i = 0; i < sz; i++) for(let k2 = 0; k2 < sz; k2++){
            let bx = t.x - off + i, by = t.y - off + k2;
            for(let k = 0; k < 8; k++){
                let nb = $Vars.world.build(bx + D8[k][0], by + D8[k][1]);
                if(!own(nb)) continue;
                let np = nb.pos();
                if(nd.containsKey(np)) continue;
                nd.put(np, d + 1);
                q.addLast(np);
            }
        }
    }
    if(q.isEmpty() || j.guard >= 60000){ dist = nd; distJob = null; distVersion++; }
}

// ---------------------------------------------------------------- v6.0.1: strand renderer
// The colony can be thousands of strands. Each 16x16 chunk keeps a flat list of what it draws (links to its
// neighbours, glows), rebuilt only when a tile in or next to it changes; drawing walks the visible chunks only.
// The pulse comes from a per-frame table indexed by network distance. Glows fade out when zoomed far out.
const CH = 16;
let chunks = {}, pulseT = [], pulseFrame = -1;
let SREG = null, DEBUG = {strands: true, glow: true};
function chunkKey(cx, cy){ return cx * 65536 + cy; }
function dirtyAt(x, y){
    for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){
        let c = chunks[chunkKey($Math.floor((x + dx) / CH), $Math.floor((y + dy) / CH))];
        if(c != null) c.dirty = true;
    }
}
Events.on($EventType.TileChangeEvent, $c27(dirtyAt));
Events.on($EventType.WorldLoadEvent, () => { chunks = {}; });
function strandKind(b){ return !own(b) ? -1 : b.block == VEIN ? 0 : b.block == ARTERY ? 1 : b.block == TENDRIL ? 2 : -1; }
function sparAt(x, y){ return own($Vars.world.build(x, y)); }
// one sprite quad (as Draw.rect would draw it, centred and turned) appended to a vertex array
const MIX = $Color.clearFloatBits;
function quad(seq, r, cx, cy, w, h, ang, col){
    let c = $Math.cos(ang * $Mathf.degRad), sn = $Math.sin(ang * $Mathf.degRad), hw = w / 2, hh = h / 2;
    let p = $c28(cx, c, sn, cy);
    let a = p(-hw, -hh), b = p(-hw, hh), d = p(hw, hh), e = p(hw, -hh);
    seq.add(a[0], a[1], col); seq.add(r.u, r.v2, MIX);
    seq.add(b[0], b[1], col); seq.add(r.u, r.v, MIX);
    seq.add(d[0], d[1], col); seq.add(r.u2, r.v, MIX);
    seq.add(e[0], e[1], col); seq.add(r.u2, r.v2, MIX);
}
// pulse brightness levels: the glow of a strand at network distance d uses level round(pulse * 4)
const LEVELS = 4;
let levelCol = null;
function levelColours(){
    if(levelCol != null) return levelCol;
    let out = {glow: [], link: []}, c = new $Color();
    for(let l = 0; l <= LEVELS; l++){
        let p = l / LEVELS;
        c.set(PULSE); c.a = 0.1 + 0.62 * p; out.glow.push(c.toFloatBits());     // (Color.a is a field, not a method)
        c.set(PULSE); c.a = 0.04 + 0.4 * p; out.link.push(c.toFloatBits());
    }
    return levelCol = out;
}
function buildChunk(cx, cy){
    // what a chunk draws, as ready-made vertex arrays:
    //   base[kind]                      the links between strand tiles (drawn every frame, one call per kind)
    //   pulse[d] = {kind: [levels...]}  the glows of strands at network distance d, at each pulse level
    let x0 = cx * CH, y0 = cy * CH, white = $Color.whiteFloatBits, lc = levelColours();
    let c = {base: [null, null, null], pulse: {}, dirty: false, ver: distVersion, n: 0};
    let addPulse = $c29(c, LEVELS, quad, lc);
    for(let x = x0; x < x0 + CH; x++) for(let y = y0; y < y0 + CH; y++){
        let b = $Vars.world.build(x, y);
        let kind = strandKind(b);
        if(kind < 0 || b.tile.x != x || b.tile.y != y) continue;
        let R = SREG[kind], pos = b.pos(), thick = kind == 1 ? 4 : 3, d = $Math.min(63, dist.get(pos, 24));
        c.n++;
        for(let k = 0; k < 8; k++){
            let dx = D8[k][0], dy = D8[k][1];
            if(!sparAt(x + dx, y + dy)) continue;
            if(dx != 0 && dy != 0 && (sparAt(x + dx, y) || sparAt(x, y + dy))) continue;
            // (each link spans half the gap: both tiles draw theirs)
            let lx = b.x + dx * 2, ly = b.y + dy * 2, len = $Math.sqrt(dx * dx + dy * dy) * 4 + 0.6, ang = $Mathf.atan2(dx, dy) * $Mathf.radDeg;
            if(R.link != null){ if(c.base[kind] == null) c.base[kind] = new FloatSeq(); quad(c.base[kind], R.link, lx, ly, len, thick, ang, white); }
            if(R.lg != null) addPulse(d, kind + 3, R.lg, lx, ly, len, thick, ang, true);
        }
        if(R.glow != null) addPulse(d, kind, R.glow, b.x, b.y, R.glow.width * R.glow.scl(), R.glow.height * R.glow.scl(), 0, false);
    }
    chunks[chunkKey(cx, cy)] = c;
    return c;
}
// region (and so texture) of a pulse array's kind: 0-2 strand glows, 3-5 link glows
function pulseReg(kind){ return kind < 3 ? SREG[kind].glow : SREG[kind - 3].lg; }
Events.run($Trigger.draw, () => {
    if(!active || VEIN == null || $Vars.headless || !DEBUG.strands) return;
    try{
        if(SREG == null) SREG = [0, 1, 2].map($c30(reg));
        if(pulseFrame != $Core.graphics.getFrameId()){
            pulseFrame = $Core.graphics.getFrameId();
            for(let d = 0; d < 64; d++) pulseT[d] = $Math.pow($Math.max(0, $Math.sin($Time.time * 0.085 - d * 0.55)), 3);
        }
        let cam = $Core.camera;
        let cx0 = $Math.floor((cam.position.x - cam.width / 2) / 8 / CH) - 1, cx1 = $Math.floor((cam.position.x + cam.width / 2) / 8 / CH) + 1;
        let cy0 = $Math.floor((cam.position.y - cam.height / 2) / 8 / CH) - 1, cy1 = $Math.floor((cam.position.y + cam.height / 2) / 8 / CH) + 1;
        let builds = 0, list = [], t0 = $Time.millis();
        for(let cx = cx0; cx <= cx1; cx++) for(let cy = cy0; cy <= cy1; cy++){
            if(cx < 0 || cy < 0 || cx * CH >= $Vars.world.width() || cy * CH >= $Vars.world.height()) continue;
            let c = chunks[chunkKey(cx, cy)];
            // a few chunks are (re)built per frame; distances refresh with them (a stale pulse phase is harmless)
            // v23.3: never more than about 6 ms of it: a far zoomed out view of a big colony used to build hundreds at once and froze the game for seconds
            if((c == null || c.dirty || (c.ver != distVersion && builds < 2)) && (builds == 0 || $Time.timeSinceMillis(t0) < 6)){ builds++; c = buildChunk(cx, cy); }
            if(c == null) continue;
            if(c.n > 0) list.push(c);
        }
        $Draw.z($Layer.block - 0.02);
        for(let i = 0; i < list.length; i++){
            let B = list[i].base;
            for(let k = 0; k < 3; k++) if(B[k] != null && B[k].size > 0) $Draw.vert(SREG[k].link.texture, B[k].items, 0, B[k].size);
        }
        if(!DEBUG.glow) return;
        $Draw.z($Layer.blockAdditive); $Draw.blend(Blending.additive);
        for(let i = 0; i < list.length; i++){
            let P = list[i].pulse;
            for(let d in P){
                let l = $Math.round(pulseT[d] * LEVELS);
                if(l <= 0) continue;
                let g = P[d];
                for(let kind in g){ let a = g[kind][l]; if(a != null && a.size > 0) $Draw.vert(pulseReg(kind).texture, a.items, 0, a.size); }
            }
        }
        $Draw.blend(); $Draw.z($Layer.block);
    }catch(err){ $Log.err("[Synapse] spar strands: " + err); }
});

Events.run($Trigger.update, () => {
    if(!$Vars.state.isPlaying() || VEIN == null) return;
    try{
        if(!active){
            if((timer += $Time.delta) > 300){ timer = 0; tisTime = -1; active = tissue().size > 0; if(active) recomputeDist(true); }
            return;
        }
        if((distTimer += $Time.delta) > 240){ distTimer = 0; recomputeDist(false); }
        distStep(1500);
        if($Vars.net.client()) return;
        clock += $Time.delta;
        if((timer += $Time.delta) >= GROW_EVERY){ timer = 0; grow(); }
        // v6.0.1: feeding and corruption are spread over the 10 s cycle, one feeder per tick, instead of all at once
        if((feedTimer += $Time.delta) >= 600){ feedTimer = 0; feedList = feeders(); feedIdx = 0; corruptAll(); startPresence(); }
        wellsTick();
        if((heartTimer += $Time.delta) >= 15){ heartTimer = 0; heartWatch(); }
        if(feedList != null && feedIdx < feedList.size){ let b = feedList.get(feedIdx++); if(b.isValid()) countFeed(b); }
        // v23.3: a level may give the player some quiet minutes first (rule tag, in seconds)
        if((spawnTimer += $Time.delta) >= SPAWN_EVERY && $Vars.state.tick / 60 >= parseFloat(String($Vars.state.rules.tags.get("synapse-grace", "0")))){
            spawnTimer = 0;
            // the hearts' slow trickle
            let trickle = 0;
            HEARTS.forEach((h, i) => trickle += SPAR.data().getBuildings(h).size * 0.3 * (i + 1));
            if(SEA_NODE != null) trickle += SPAR.data().getBuildings(SEA_NODE).size * 0.4 + SPAR.data().getBuildings(SEA_HEART).size * 2;
            landTier = 1; HEARTS.forEach((h, i) => { if(SPAR.data().getBuildings(h).size > 0) landTier = i + 1; });
            if((seaTimer += SPAWN_EVERY) >= 60 * 60){ seaTimer = 0; plantSeaHeart(); }
            // v6.2: the blight wells it holds
            let income = trickle + held * WELL_RATE * SPAWN_EVERY / 60;
            lastIncome = income * 60 / SPAWN_EVERY;
            gain(income);
            if(plan.mode == "save") plan.allow = $Math.min(3000, (plan.allow || 0) + income * 0.25);
            if(clock >= plan.until || (plan.mode == "defend" && clock % 600 < SPAWN_EVERY) || (plan.mode == "save" && threatened())) choosePlan();
            spawn();
        }
        if((burnTimer += $Time.delta) >= 30){ burnTimer = 0; burn(); }
        if((poolTimer += $Time.delta) >= 300){ poolTimer = 0; $Vars.state.rules.tags.put(TAG + "biomass", "" + $Math.floor(pool)); }
    }catch(err){ $Log.err("[Synapse] spar: " + err); }
});

// Spar flesh burns: fire and melting do extra damage that grows with the organism's size, so flamethrowers and
// incendiaries are the counter to their regeneration and armour
function burn(){
    SPAR.data().units.each(cons($c31(GUEST)));
}

// a broodsac bursts into mites
Events.on($EventType.UnitDestroyEvent, e => {
    return $t7(e, BROOD, MITE);
});
Events.on($EventType.BlockDestroyEvent, $c32(own, isFeeder, fed, TAG));


return {colonyTeam: TEAMID, primary: PRIMARY, guest: GUEST, tissue: tissue, onLoad: onLoad, ident: IDENT, tag: TAG, active: () => active,plantSeaHeart: plantSeaHeart, hooks: hooks, team: SPAR, dist: () => dist, fed: $c33(fed), evolve: evolve, feeders: feeders, addFed: addFed,
    pool: () => pool, capacity: capacity, gain: gain, feedKill: feedKill, plantHeart: plantHeart,
    setClock: c => { clock = c; }, debug: DEBUG, spend: spend, landTier: () => landTier, free: free, water: water, clock: () => clock,
    nearTissue: nearTissue, heartHurt: () => heartHurt, saving: saving, plan: () => plan, choosePlan: choosePlan, wells: () => wells.length, held: () => held, hearts: () => HEARTS, tierOf: tierOf, isFeeder: isFeeder};
}

let colonies = [13, 14, 15, 16].map(id => colony(id));
let byTeam = {};
colonies.forEach(c => byTeam[c.colonyTeam] = c);
module.exports = colonies[0];
module.exports.colonies = colonies;
module.exports.of = team => team == null ? null : byTeam[team.id];
module.exports.isSparTeam = team => team != null && byTeam[team.id] != null;
module.exports.teams = SPAR_TEAMS;
// v14.75: any other team that holds a Spar heart gets a (guest) colony of its own
let HEARTSET = null;
module.exports.ensure = team => {
    if(team == null || team == $Team.derelict || byTeam[team.id] != null) return byTeam[team == null ? -1 : team.id];
    let c = colony(team.id); colonies.push(c); byTeam[team.id] = c;
    $Log.info("[Synapse] Spar colony for team " + team.name);
    return c;
};
function scanGuests(){
    $t9();
}
Events.on($EventType.WorldLoadEvent, () => $Time.run(2, scanGuests));
let guestTimer = 0;
Events.run($Trigger.update, () => { if($Vars.state.isPlaying() && (guestTimer += $Time.delta) > 300){ guestTimer = 0; scanGuests(); } });
function $t1(SPAR, IDENT, TEAM_C){ try{ $b1(SPAR, IDENT, TEAM_C); }catch(e){ $Log.err("[Synapse] spar colours: " + e); } }
function $b1(SPAR, IDENT, TEAM_C){
        SPAR.name = IDENT.name;
        SPAR.color.set(TEAM_C);
        if(SPAR.palette != null){ SPAR.palette[0].set($Color.valueOf(IDENT.light)); SPAR.palette[1].set(TEAM_C); SPAR.palette[2].set($Color.valueOf(IDENT.dark)); }
        if(SPAR.palettei != null){ for(let i = 0; i < 3; i++) SPAR.palettei[i] = SPAR.palette[i].rgba(); }
    }
function $t2(IDENT, active, pool, capacity, held, planText, hooks){ try{ $b2(IDENT, active, pool, capacity, held, planText, hooks); }catch(e){ $Log.err("[Synapse] spar hud: " + e); } }
function $b2(IDENT, active, pool, capacity, held, planText, hooks){
        $Vars.ui.hudGroup.fill(cons($c34(IDENT, active, pool, capacity, held, planText, hooks)));
    }
function $t3(hooks, pool, before, owner){ try{ $b3(hooks, pool, before, owner); }catch(e){} }
function $b3(hooks, pool, before, owner){ hooks.onGain(pool - before, owner || null); }
function $t4(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL){ try{ $b4(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL); }catch(err){} }
function $b4(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL){ if(active && e.bullet != null && e.bullet.team == SPAR && e.unit != null && e.unit.team != SPAR) gain($Math.min(BM_KILL_MAX, (e.unit.maxHealth + $Math.max(0, e.unit.shield)) * BM_KILL), e.bullet.owner); }
function $t5(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL){ try{ $b5(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL); }catch(err){} }
function $b5(active, e, SPAR, gain, BM_KILL_MAX, BM_KILL){ if(active && e.bullet != null && e.bullet.team == SPAR && e.build != null && e.build.team != SPAR) gain($Math.min(BM_KILL_MAX, e.build.maxHealth * BM_KILL), e.bullet.owner); }
function $t6(e, dirtyAt){ try{ $b6(e, dirtyAt); }catch(err){} }
function $b6(e, dirtyAt){ if(e.tile != null) dirtyAt(e.tile.x, e.tile.y); }
function $t7(e, BROOD, MITE){ try{ return $b7(e, BROOD, MITE); }catch(err){ $Log.err("[Synapse] spar brood: " + err); } }
function $b7(e, BROOD, MITE){
        let u = e.unit;
        if(BROOD == null || u.type != BROOD || $Vars.net.client()) return;
        let x = u.x, y = u.y, r = u.hitSize / 2, team = u.team;
        // a moment after the death blast, so the young are not caught in it
        $Time.run(12, $c35(team, MITE, x, r, y));
    }
function $t8(e, own, isFeeder, fed, TAG){ try{ $b8(e, own, isFeeder, fed, TAG); }catch(err){} }
function $b8(e, own, isFeeder, fed, TAG){ let b = e.tile.build; if(own(b) && isFeeder(b)){ fed.remove(b.pos()); $Vars.state.rules.tags.remove(TAG + "fed." + b.pos()); } }
function $t9(){ try{ $b9(); }catch(e){ $Log.err("[Synapse] spar guests: " + e); } }
function $b9(){
        if(HEARTSET == null){ HEARTSET = []; ["", "-mature", "-ancient", "-colossal", "-primordial"].forEach($f36); let sh = $Vars.content.block("synapse-spar-sea-heart"); if(sh != null) HEARTSET.push(sh); }
        $Vars.state.teams.getActive().each(cons($f37));
    }
function $c10(own, out){ return b => { if(own(b)) out.add(b); }; }
function $c11(G){ return n => G[n] || (G[n] = $Core.atlas.find("synapse-" + n)); }
function $f12(bl){
            if(bl.name.indexOf("synapse-spar-") == 0 && !(bl instanceof Floor) && !(bl instanceof OverlayFloor) && bl.health > 1) bl.health = $Math.max(1, $Math.round(bl.health * 0.5));
        }
function $f13(n){ return ($Vars.content.block("synapse-" + n)); }
function $f14(t){ return ([$Vars.content.unit("synapse-" + t[0]), t[1], t[2], t[3], t[4], false]); }
function $f15(t){ return ([$Vars.content.unit("synapse-" + t[0]), t[1], t[2], t[3], t[4], true]); }
function $f16(x, y){ return (y[1] - x[1]); }
function $c17(drawLinks, reg, pulseAt, PULSE){ return (blk, gname, beat, links) => {
            if(blk == null) return;
            // walls are normally drawn once into a static cache; living tissue has to be drawn every frame
            blk.drawCached = false; blk.drawDynamic = true;
            if(links) blk.hasShadow = false;
            blk.buildType = prov($c38(blk, links, drawLinks, reg, gname, pulseAt, beat, PULSE));
        }; }
function $f18(k){ if(k != null) k.hasShadow = false; }
function $c19(glow){ return n => glow(n, n.name.substring(8) + "-glow", true, null); }
function $c20(glow){ return n => glow(n, n.name.substring(8) + "-glow", true, null); }
function $c21(TAG, fed){ return (k, v) => { if(k.startsWith(TAG + "fed.")) fed.put(parseInt(k.substring(TAG.length + 4)), parseInt(v)); }; }
function $c22(out, d){ return k => { if(k != null) out.addAll(d.getBuildings(k)); }; }
function $f23(u){ return (!u.dead); }
function $f24(a, b){ return (b[1] - a[1]); }
function $c25(SPAR, corrupt){ return k => { let s = SPAR.data().getBuildings(k); for(let i = 0; i < $Math.min(30, s.size); i++) corrupt(s.random(), 1.5, 1); }; }
function $c26(nd, q){ return b => { nd.put(b.pos(), 0); q.addLast(b.pos()); }; }
function $c27(dirtyAt){ return e => { $t6(e, dirtyAt); }; }
function $c28(cx, c, sn, cy){ return (lx, ly) => [cx + lx * c - ly * sn, cy + lx * sn + ly * c]; }
function $c29(c, LEVELS, quad, lc){ return (d, kind, r, x, y, w, h, ang, link) => {
        let g = c.pulse[d] || (c.pulse[d] = {});
        let arr = g[kind] || (g[kind] = []);
        for(let l = 1; l <= LEVELS; l++){
            if(arr[l] == null) arr[l] = new FloatSeq();
            quad(arr[l], r, x, y, w, h, ang, link ? lc.link[l] : lc.glow[l]);
        }
    }; }
function $c30(reg){ return i => { let n = ["spar-vein", "spar-artery", "spar-tendril"][i], f = $f39; return {link: f(reg(n + "-link")), lg: f(reg(n + "-link-glow")), glow: f(reg(n + "-glow"))}; }; }
function $c31(GUEST){ return u => {
        if(GUEST && u.type.name.indexOf("synapse-spar") != 0) return;
        let m = (u.hasEffect(StatusEffects.burning) ? 1 : 0) + (u.hasEffect(StatusEffects.melting) ? 2 : 0);
        if(m == 0) return;
        u.damagePierce(u.maxHealth * 0.01 * m + 6 * m);      // outpaces their regeneration (about 1.5%/s)
        if($Math.random() < 0.5) $Fx.fire.at(u.x + $Mathf.range(u.hitSize / 2), u.y + $Mathf.range(u.hitSize / 2));
    }; }
function $c32(own, isFeeder, fed, TAG){ return e => {
    $t8(e, own, isFeeder, fed, TAG);
}; }
function $c33(fed){ return () => fed; }
function $c34(IDENT, active, pool, capacity, held, planText, hooks){ return t => {
            t.top().marginTop(118 + IDENT.index * 44);
            t.visibility = boolp($c40(active));
            let txt = "", at = 0;      // v23.3: worked out once a second, not every frame: adding up the stores of a big colony took a fifth of the frame
            t.label(prov(() => { if(txt != "" && $Math.abs($Time.millis() - at) < 1000) return txt; at = $Time.millis(); return txt = "[#" + IDENT.col + "]" + IDENT.title + "[]  biomass " + $Math.floor(pool) + " / " + $Math.floor(capacity()) + "  [lightgray]wells " + held + "[]" + planText() + (hooks.hud != null ? hooks.hud() : ""); })).style(Styles.outlineLabel);
        }; }
function $c35(team, MITE, x, r, y){ return () => {
            for(let i = 0; i < 8; i++){
                if(!$Units.canCreate(team, MITE)) break;
                let m = MITE.spawn(team, x + $Mathf.range(r), y + $Mathf.range(r));
                m.rotation = $Math.random() * 360;
            }
        }; }
function $f36(s){ let b = $Vars.content.block("synapse-spar-heart" + s); if(b != null) HEARTSET.push(b); }
function $f37(td){
            if(byTeam[td.team.id] != null || td.team == $Team.derelict) return;
            for(let i = 0; i < HEARTSET.length; i++) if(td.getBuildings(HEARTSET[i]).size > 0){ module.exports.ensure(td.team); break; }
        }
function $c38(blk, links, drawLinks, reg, gname, pulseAt, beat, PULSE){ return () => extend(blk instanceof CoreBlock ? CoreBlock.CoreBuild : Wall.WallBuild, blk, {
                draw(){
                    if(links) drawLinks(this, links);
                    if(blk instanceof CoreBlock) this.super$draw();
                    else{ $Draw.z($Layer.block); $Draw.rect(blk.variants > 0 ? blk.variantRegions[$Mathf.randomSeed(this.tile.pos(), 0, blk.variantRegions.length - 1)] : blk.region, this.x, this.y); }
                    let g = reg(gname);
                    if(!g.found()) return;
                    let p = pulseAt(this.pos(), beat);
                    $Draw.z($Layer.blockAdditive);
                    $Draw.blend(Blending.additive);
                    $Draw.color(PULSE, 0.12 + 0.6 * p);
                    let s = 1 + (beat ? 0.04 * p : 0);
                    $Draw.rect(g, this.x, this.y, g.width * g.scl() * s, g.height * g.scl() * s);
                    $Draw.blend(); $Draw.color();
                    $Draw.z($Layer.block);
                }
            }); }
function $f39(r){ return (r.found() ? r : null); }
function $c40(active){ return () => active && $Vars.state.isGame() && $Vars.ui.hudfrag.shown && $Core.settings.getBool("synapse-spar-hud", true); }
