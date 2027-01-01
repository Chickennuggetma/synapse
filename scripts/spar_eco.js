// v6.0: the Spar economy.
//  * Organs turn the colony's biomass into five materials: Tough Biofilm, Lectic Fluid, Caustic Bile, Bone Marrow and
//    Umbral Ink. Materials live in the tissue: every connected network of Spar tissue (anything touching) shares one
//    store, and only organisms and turrets grown from that network can use it.
//  * The colony grows its own organs where a network lacks a material it can use, and its own flesh turrets on the
//    side of the network facing its enemies; turrets evolve up six tiers as the colony matures and its materials allow.
//  * Organisms cost materials (see NEEDS) on top of biomass.
// v6.4: one economy per Spar colony (see spar.js): each has its own networks and stores
const $EventType = EventType, $Vars = Vars, $Math = Math, $Fx = Fx, $Mathf = Mathf, $Blocks = Blocks, $Angles = Angles, $Time = Time, $Draw = Draw, $Layer = Layer;
let war = require("sparwar");
let levels = require("spar_levels");
function economy(spar){
let SPAR = spar.team, PRIMARY = spar.primary;
const MATS = ["film", "lectic", "bile", "marrow", "ink"];
const MNAME = {film: "biofilm", lectic: "lectic", bile: "bile", marrow: "marrow", ink: "ink"};
const MCOL = {film: "e2bc6c", lectic: "d0ea6a", bile: "bcc852", marrow: "f0d8c0", ink: "9282ae"};
// organ block -> [material, made per second, biomass per second, landTier needed]
// v6.8: production cut to 55% (Spar income nerf)
const ORGANS = {"spar-biofilm-vat": ["film", 1.65, 1.5, 1], "spar-bile-cyst": ["bile", 1.65, 1.2, 1], "spar-lectic-gland": ["lectic", 1.38, 1.5, 2],
                "spar-ink-sac": ["ink", 1.1, 1.2, 2], "spar-marrow-forge": ["marrow", 2.2, 3, 3]};
// organism -> materials per birth
const NEEDS = {
    "spar-stinger": {lectic: 8}, "spar-harrier": {lectic: 40}, "spar-wyvern": {lectic: 200}, "spar-dreadwing": {lectic: 600, film: 200},
    "spar-skymother": {lectic: 1500, marrow: 800}, "spar-tempest": {lectic: 5000, marrow: 3000},
    "spar-spitter": {bile: 8}, "spar-broodsac": {bile: 40}, "spar-maw": {bile: 150, film: 60}, "spar-hydra": {bile: 300, film: 300},
    "spar-siren": {bile: 80}, "spar-abyssal": {bile: 300, film: 200}, "spar-tidemother": {bile: 800, marrow: 400},
    "spar-leviathan": {marrow: 2500, bile: 1200}, "spar-maelstrom": {marrow: 5000, bile: 4000},
    "spar-brute": {film: 40}, "spar-mantid": {film: 60}, "spar-behemoth": {film: 400, marrow: 300}, "spar-sovereign": {film: 600, marrow: 500},
    "spar-hierarch": {film: 1200, marrow: 1200}, "spar-archon": {film: 2000, marrow: 2000}, "spar-gargantua": {marrow: 6000, film: 4000},
    "spar-devourer": {marrow: 8000, film: 6000},
    "spar-skulker": {ink: 40}, "spar-phantom": {ink: 400, film: 200}
};
// flesh turrets, tier by tier: block, landTier needed, biomass, materials
const TURRETS = [["spar-thorn", 1, 40, {}], ["spar-bile-spitter", 1, 300, {bile: 60}], ["spar-lectic-polyp", 2, 800, {lectic: 120}],
                 ["spar-bone-lancer", 3, 3000, {marrow: 300, film: 200}], ["spar-gorge", 4, 9000, {bile: 800, film: 600, marrow: 600}],
                 ["spar-heartspine", 5, 24000, {marrow: 2500, lectic: 2000, film: 1500}]];

let BASTION = null, CARAPACE = null, RAMPART = null, matMade = 0;
let organBlocks = new ObjectMap(), turretBlocks = [], turretTier = new ObjectMap(), needs = new ObjectMap();
let comp = new IntIntMap();      // building pos -> network id
let nets = {};                   // id -> {size, mats: {film...}, organs: {mat: n}, turrets: n, builds: Seq}
let netList = [];
let want = 0;                     // biomass the colony is saving for its next organ or turret (spawning holds back)
let wallTimer = 0, wallEvoTimer = 0;
let timer = 0, prodTimer = 0, organTimer = 0, turretTimer = 0, evolveTimer = 0, saveTimer = 0, loaded = false;

Events.on($EventType.ContentInitEvent, () => {
    BASTION = $Vars.content.block("synapse-spar-bastion"); CARAPACE = $Vars.content.block("synapse-spar-carapace"); RAMPART = $Vars.content.block("synapse-spar-rampart");
    for(let k in ORGANS){ let b = $Vars.content.block("synapse-" + k); if(b != null) organBlocks.put(b, ORGANS[k]); }
    TURRETS.forEach($c1(turretBlocks, turretTier));
    for(let k in NEEDS){ let u = $Vars.content.unit("synapse-" + k); if(u != null) needs.put(u, NEEDS[k]); }
});
Events.on($EventType.WorldLoadEvent, () => { comp.clear(); nets = {}; netList = []; loaded = false; job = null; });

function emptyMats(){ let m = {}; MATS.forEach($c2(m)); return m; }
function netOf(b){ let id = comp.get(b.pos(), -1); return id < 0 ? null : nets[id]; }
function cap(n, k){ return 3000 + 4000 * (n.organs[k] || 0) + n.size * 2; }

// ---------------------------------------------------------------- networks: connected Spar tissue
// v6.0.1: the network map is rebuilt a slice at a time (BUDGET buildings per frame) and swapped in when complete;
// the old map stays in use meanwhile. recompute(true) finishes it at once.
const BUDGET = 900;
let job = null;
function recompute(full){
    if(job == null) job = {all: SPAR.data().buildings.copy(), idx: 0, comp: new IntIntMap(), nets: {}, list: [], next: 0, queue: new Seq(), cur: null};
    step(full ? 1e9 : BUDGET);
}
function step(budget){
    let j = job, n = 0;
    while(n < budget){
        if(j.cur == null || j.queue.size == 0){
            // start the next network from the next unvisited building
            while(j.idx < j.all.size && j.comp.containsKey(j.all.get(j.idx).pos())) j.idx++;
            if(j.idx >= j.all.size){ finish(j); return; }
            let b = j.all.get(j.idx), id = j.next++;
            if(!b.isValid()){ j.idx++; continue; }
            j.cur = {id: id, size: 0, mats: emptyMats(), organs: {}, turrets: 0, walls: 0, builds: new Seq(), from: {}, organList: [], guards: []};
            j.nets[id] = j.cur; j.list.push(j.cur);
            j.queue.clear(); j.queue.add(b); j.comp.put(b.pos(), id);
        }
        let net = j.cur;
        while(j.queue.size > 0 && n < budget){
            let c = j.queue.pop(); n++;
            net.size++; net.builds.add(c);
            let o = organBlocks.get(c.block); if(o != null){ net.organs[o[0]] = (net.organs[o[0]] || 0) + 1; net.organList.push(c); }
            if(turretTier.containsKey(c.block)){ net.turrets++; net.guards.push(c); }
            else if(spar.isFeeder(c)) net.guards.push(c);
            if(c.block == BASTION || c.block == CARAPACE || c.block == RAMPART) net.walls++;
            let oid = comp.get(c.pos(), -1); if(oid >= 0) net.from[oid] = (net.from[oid] || 0) + 1;
            // touching includes corners: Spar strands grow diagonally
            let sz = c.block.size, off = $Math.floor((sz - 1) / 2), x0 = c.tile.x - off - 1, y0 = c.tile.y - off - 1;
            for(let i = 0; i < sz + 2; i++) for(let k = 0; k < sz + 2; k++){
                if(i > 0 && k > 0 && i < sz + 1 && k < sz + 1) continue;
                let p = $Vars.world.build(x0 + i, y0 + k);
                if(p != null && p.team == SPAR && !j.comp.containsKey(p.pos())){ j.comp.put(p.pos(), net.id); j.queue.add(p); }
            }
        }
    }
}
function finish(j){
    let old = nets;
    // stores follow their tissue: a network that split shares its store by size, networks that joined pool theirs
    j.list.forEach($c3(old, MATS, cap));
    // whatever the networks gained or spent while the new map was being built is lost in a split by at most a few
    // seconds of production: acceptable
    j.list.sort($f4);
    comp = j.comp; nets = j.nets; netList = j.list; job = null;
    if(!loaded){ loaded = true; restore(); }
}

// saves: the colony's totals are kept in the map rules and handed back to its networks by size
function restore(){
    let tags = $Vars.state.rules.tags, total = 0;
    netList.forEach(n => total += n.size);
    if(total <= 0) return;
    MATS.forEach(k => {
        let v = parseFloat(tags.get(spar.tag + "mat." + k, "0")) || 0;
        netList.forEach(n => n.mats[k] += v * n.size / total);
    });
}
function save(){
    let tot = totals();
    MATS.forEach($c5(spar, tot));
}
function totals(){ let t = emptyMats(); netList.forEach($c6(MATS, t)); return t; }

// ---------------------------------------------------------------- spending
function has(n, m){ if(n == null) return false; for(let k in m) if(n.mats[k] < m[k]) return false; return true; }
function take(n, m){ for(let k in m) n.mats[k] -= m[k]; }
// v6.2: while the colony saves for something big, lesser organisms and turrets leave that goal's materials alone
function planMats(){ let p = spar.plan(); return p.mode == "save" && p.mats != null ? p.mats : null; }
function hasBeyond(n, m, keep){
    if(n == null) return false;
    for(let k in m) if(n.mats[k] < m[k] + (keep != null && keep[k] != null ? keep[k] : 0)) return false;
    return true;
}
spar.hooks.needs = $c7(needs);
spar.hooks.afford = $c8(needs, has, netOf, hasBeyond, planMats);
spar.hooks.pay = $c9(needs, netOf, take);
spar.hooks.reserve = () => $Math.min(want, spar.capacity() * 0.8);
spar.hooks.hud = () => {
    if(netList.length == 0) return "";
    let t = totals(), s = "";
    MATS.forEach(k => { if(t[k] >= 1) s += (s == "" ? "" : "  ") + "[#" + MCOL[k] + "]" + MNAME[k] + "[] " + $Math.floor(t[k]); });
    if(s == "") return "";
    return "\n" + s + (netList.length > 1 ? "  [lightgray](" + netList.length + " networks)[]" : "");
};

// ---------------------------------------------------------------- organs at work
function produce(){
    netList.forEach(n => {
        for(let i = 0; i < n.organList.length; i++){
            let b = n.organList[i], o = organBlocks.get(b.block);
            if(o == null || !b.isValid()) continue;
            if(n.mats[o[0]] >= cap(n, o[0])) continue;
            let lm = levels.mult(b, 0.3);                 // v6.6: a leveled organ brews more, and eats a little more
            if(!spar.spend(o[2] * (1 + (lm - 1) * 0.5))) continue;               // organs eat biomass
            let before = n.mats[o[0]];
            n.mats[o[0]] = $Math.min(cap(n, o[0]), n.mats[o[0]] + o[1] * lm);
            matMade += n.mats[o[0]] - before;
            if($Math.random() < 0.15) $Fx.bubble.at(b.x + $Mathf.range(b.block.size * 4), b.y + $Mathf.range(b.block.size * 4));
        }
    });
}

// a free square of land (tissue may be overgrown) of the given size whose centre tile is (x, y)
function room(x, y, size, allowTissue){
    let off = $Math.floor((size - 1) / 2);
    for(let i = 0; i < size; i++) for(let j = 0; j < size; j++){
        let t = $Vars.world.tile(x - off + i, y - off + j);
        if(t == null || t.floor().isDeep() || t.floor().solid || t.floor().isLiquid) return false;
        if(t.build != null){
            if(!allowTissue || t.build.team != SPAR || t.build.block.size > 1 || !(t.build.block instanceof Wall) || organBlocks.containsKey(t.build.block)) return false;
        }else if(t.block() != $Blocks.air) return false;
    }
    return true;
}
function clear(x, y, size){
    let off = $Math.floor((size - 1) / 2);
    for(let i = 0; i < size; i++) for(let j = 0; j < size; j++){ let t = $Vars.world.tile(x - off + i, y - off + j); if(t != null && t.build != null) t.removeNet(); }
}
// a spot next to the network's tissue: pick a strand and look a few tiles out from it
function spotNear(n, size, toward){
    for(let tries = 0; tries < 30; tries++){
        let b = n.builds.random();
        if(b == null || !b.isValid()) continue;
        let a = toward != null && $Math.random() < 0.8 ? $Angles.angle(b.x, b.y, toward.x, toward.y) + $Mathf.range(50) : $Mathf.random(360);
        let d = b.block.size / 2 + size / 2 + 0.5;
        let x = $Math.round(b.tile.x + $Angles.trnsx(a, d)), y = $Math.round(b.tile.y + $Angles.trnsy(a, d));
        if(room(x, y, size, true)) return $Vars.world.tile(x, y);
    }
    return null;
}

function growOrgans(){
    let tier = spar.landTier();
    for(let i = 0; i < $Math.min(3, netList.length); i++){
        let n = netList[i];
        if(n.size < 25) continue;
        let max = 1 + $Math.floor(n.size / 180);
        // the material this network is shortest of, among those it can make
        let best = null, bestScore = 1e9;
        for(let k in ORGANS){
            let o = ORGANS[k], blk = $Vars.content.block("synapse-" + k);
            if(blk == null || o[3] > tier || (n.organs[o[0]] || 0) >= max) continue;
            let score = n.mats[o[0]] / cap(n, o[0]) + (n.organs[o[0]] || 0) * 0.5;
            if(score < bestScore){ bestScore = score; best = blk; }
        }
        if(best == null) continue;
        let cost = 150 * best.size * best.size;
        if(spar.pool() < cost){ want = $Math.max(want, cost); continue; }
        let t = spotNear(n, best.size, null);
        if(t == null) continue;
        spar.spend(cost); want = 0;
        clear(t.x, t.y, best.size);
        t.setNet(best, SPAR, 0);
        $Fx.spawnShockwave.at(t.worldx(), t.worldy(), best.size * 10);
    }
}

// ---------------------------------------------------------------- flesh turrets
function enemyNear(n){
    // the nearest enemy building or core to a sample of this network's tissue
    let b = n.builds.random();
    if(b == null) return null;
    let e = Units.closestTarget(SPAR, b.x, b.y, 600, boolf($f10), boolf($f11));
    if(e != null) return e;
    let best = null, bd = 1e12;
    $Vars.state.teams.getActive().each(cons(td => {
        if(td.team == SPAR || war.isProtected(td.team)) return;
        td.cores.each(cons(c => { let d = c.dst2(b); if(d < bd){ bd = d; best = c; } }));
    }));
    return best;
}
function growTurrets(){
    let tier = spar.landTier();
    for(let i = 0; i < $Math.min(4, netList.length); i++){
        let n = netList[i];
        if(n.size < 15 || n.turrets >= 2 + $Math.floor(n.size / 45)) continue;
        if(spar.pool() < TURRETS[0][2]){ want = $Math.max(want, TURRETS[0][2]); continue; }
        if(spar.pool() - TURRETS[0][2] < spar.saving()) continue;
        let e = enemyNear(n);
        let t = spotNear(n, 1, e);
        if(t == null || turretBlocks[0] == null) continue;
        spar.spend(TURRETS[0][2]);
        clear(t.x, t.y, 1);
        t.setNet(turretBlocks[0], SPAR, 0);
        n.turrets++;
        $Fx.sapExplosion.at(t.worldx(), t.worldy());
    }
}
function evolveTurrets(){
    let tier = spar.landTier();
    netList.forEach(n => {
        if(n.turrets == 0) return;
        for(let tries = 0; tries < 3; tries++){
            let b = n.builds.random();
            if(b == null || !b.isValid()) continue;
            let ti = turretTier.get(b.block, -1);
            if(ti < 0 || ti + 1 >= TURRETS.length) continue;
            let nx = TURRETS[ti + 1], blk = turretBlocks[ti + 1];
            if(blk == null || nx[1] > tier || !hasBeyond(n, nx[3], planMats())) continue;
            if(spar.saving() > 0 && spar.pool() - nx[2] < spar.saving()) continue;
            if(spar.pool() < nx[2]){ if($Math.random() < 0.3) want = $Math.max(want, nx[2]); continue; }
            // the bigger turret grows over the tissue around it
            let x = b.tile.x, y = b.tile.y, size = blk.size;
            let old = b.block.size;
            let ok = true, off = $Math.floor((size - 1) / 2);
            for(let i = 0; i < size && ok; i++) for(let j = 0; j < size && ok; j++){
                let t = $Vars.world.tile(x - off + i, y - off + j);
                if(t == null || t.floor().isDeep() || t.floor().solid || t.floor().isLiquid) ok = false;
                else if(t.build != null && t.build != b && !(t.build.team == SPAR && t.build.block.size == 1 && t.build.block instanceof Wall && !organBlocks.containsKey(t.build.block))) ok = false;
                else if(t.build == null && t.block() != $Blocks.air) ok = false;
            }
            if(!ok) continue;
            spar.spend(nx[2]); take(n, nx[3]); want = 0;
            b.tile.removeNet();
            clear(x, y, size);
            $Vars.world.tile(x, y).setNet(blk, SPAR, b.rotation);
            $Fx.spawnShockwave.at(x * 8, y * 8, size * 14); $Fx.sapExplosion.at(x * 8, y * 8);
            if(ti + 1 >= 4) Effect.shake(3, 30, x * 8, y * 8);
            break;
        }
    });
}


// ---------------------------------------------------------------- v6.3: walls
// The colony grows bastions in arcs in front of its turrets and feeders on the side its enemies are, then fuses them:
// four bastions in a square become a Carapace Wall (2x2, biofilm), a carapace with walls round it a Bone Rampart
// (3x3, marrow). Only where an enemy is within reach of what they protect.
const WALL_COST = [30, 150, 600], WALL_MATS = [{}, {film: 60}, {marrow: 200, film: 100}];
function strand(b){ return b != null && b.team == SPAR && b.block.size == 1 && b.block instanceof Wall && b.block != BASTION && !organBlocks.containsKey(b.block); }
function wallable(t){
    if(t == null || t.floor().isDeep() || t.floor().solid || t.floor().isLiquid) return false;
    if(t.build != null) return strand(t.build);
    return t.block() == $Blocks.air;
}
function growWalls(){
    if(BASTION == null) return;
    for(let i = 0; i < $Math.min(4, netList.length); i++){
        let n = netList[i];
        if(n.guards.length == 0 || n.walls >= 8 + n.size / 5) continue;
        if(spar.pool() - WALL_COST[0] * 5 < spar.saving()) continue;
        let g = n.guards[$Math.floor($Math.random() * n.guards.length)];
        if(g == null || !g.isValid()) continue;
        let e = Units.closestTarget(SPAR, g.x, g.y, 520, boolf($f12), boolf($f13));
        if(e == null) continue;
        let a = $Angles.angle(g.x, g.y, e.x, e.y), d = g.block.size / 2 + 3 + $Math.floor($Math.random() * 3), placed = 0;
        for(let k = -3; k <= 3; k++){
            let px = g.tile.x + $Math.round($Angles.trnsx(a, d) + $Angles.trnsx(a + 90, k)), py = g.tile.y + $Math.round($Angles.trnsy(a, d) + $Angles.trnsy(a + 90, k));
            let t = $Vars.world.tile(px, py);
            if(!wallable(t) || !spar.spend(WALL_COST[0])) continue;
            t.setNet(BASTION, SPAR, 0); placed++; n.walls++;
        }
        if(placed > 0) $Fx.spawnShockwave.at(g.x + $Angles.trnsx(a, d * 8), g.y + $Angles.trnsy(a, d * 8), 20);
    }
}
function evolveWalls(){
    if(CARAPACE == null || RAMPART == null) return;
    netList.forEach(n => {
        if(n.walls < 4) return;
        for(let tries = 0; tries < 6; tries++){
            let b = n.builds.random();
            if(b == null || !b.isValid()) continue;
            if(b.block == BASTION){
                // four bastions in a square -> a carapace (2x2 covers its tile and the three up and right of it)
                let x = b.tile.x, y = b.tile.y, ok = true;
                for(let i = 0; i < 2 && ok; i++) for(let j = 0; j < 2 && ok; j++){ let o = $Vars.world.build(x + i, y + j); if(o == null || o.block != BASTION || o.team != SPAR) ok = false; }
                if(!ok || !hasBeyond(n, WALL_MATS[1], planMats()) || spar.pool() - WALL_COST[1] < spar.saving() || !spar.spend(WALL_COST[1])) continue;
                take(n, WALL_MATS[1]);
                for(let i = 0; i < 2; i++) for(let j = 0; j < 2; j++) $Vars.world.tile(x + i, y + j).removeNet();
                $Vars.world.tile(x, y).setNet(CARAPACE, SPAR, 0);
                $Fx.sapExplosion.at(x * 8 + 4, y * 8 + 4);
                return;
            }
            if(b.block == CARAPACE){
                // a carapace with walls, strands or open ground round it -> a rampart (3x3 centred on one of its tiles)
                let x = b.tile.x, y = b.tile.y;
                let centres = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
                for(let c = 0; c < 4; c++){
                    let cx = centres[c][0], cy = centres[c][1], ok = true, walls = 0;
                    for(let i = -1; i <= 1 && ok; i++) for(let j = -1; j <= 1 && ok; j++){
                        let t = $Vars.world.tile(cx + i, cy + j);
                        if(t == null){ ok = false; continue; }
                        if(t.build == b){ walls++; continue; }
                        if(t.build != null && t.build.block == BASTION && t.build.team == SPAR){ walls++; continue; }
                        if(!wallable(t)) ok = false;
                    }
                    if(!ok || walls < 6) continue;
                    if(!hasBeyond(n, WALL_MATS[2], planMats()) || spar.pool() - WALL_COST[2] < spar.saving() || !spar.spend(WALL_COST[2])) return;
                    take(n, WALL_MATS[2]);
                    for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++){ let t = $Vars.world.tile(cx + i, cy + j); if(t.build != null) t.removeNet(); }
                    $Vars.world.tile(cx, cy).setNet(RAMPART, SPAR, 0);
                    $Fx.spawnShockwave.at(cx * 8, cy * 8, 40); Effect.shake(2, 20, cx * 8, cy * 8);
                    return;
                }
            }
        }
    });
}

// ---------------------------------------------------------------- glow on organs (they're walls: drawn by us)
Events.on($EventType.ContentInitEvent, $c14(PRIMARY, organBlocks, MCOL));

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || !spar.active()) return;
    try{
        if($Vars.net.client()) return;
        if(!loaded){ recompute(true); }
        else if(job != null) step(BUDGET);
        else if((timer += $Time.delta) >= 600){ timer = 0; recompute(false); }
        if($Vars.net.client()) return;
        if((prodTimer += $Time.delta) >= 60){ prodTimer = 0; produce(); }
        if(spar.clock() < 60 * 60) return;                       // a minute of quiet before organs and turrets appear
        if((organTimer += $Time.delta) >= 60 * 25){ organTimer = 0; growOrgans(); }
        if((turretTimer += $Time.delta) >= 60 * 12){ turretTimer = 0; growTurrets(); }
        if((evolveTimer += $Time.delta) >= 60 * 18){ evolveTimer = 0; evolveTurrets(); }
        if((wallTimer += $Time.delta) >= 60 * 10){ wallTimer = 0; growWalls(); }
        if((wallEvoTimer += $Time.delta) >= 60 * 14){ wallEvoTimer = 0; evolveWalls(); }
        if((saveTimer += $Time.delta) >= 600){ saveTimer = 0; save(); }
    }catch(err){ Log.err("[Synapse] spar eco: " + err); }
});

// v6.5: worker Spar pay for what they build out of the colony's largest network that can afford it
function payMats(m){
    if(m == null) return true;
    for(let i = 0; i < netList.length; i++){ let n = netList[i]; if(hasBeyond(n, m, null)){ take(n, m); return true; } }
    return false;
}
return {payMats: payMats, wallable: wallable, wallCost: WALL_COST, matMade: () => matMade, growWalls: growWalls, evolveWalls: evolveWalls, nets: () => netList, totals: totals, netOf: netOf, recompute: $c15(recompute), growOrgans: growOrgans, growTurrets: growTurrets, evolveTurrets: evolveTurrets};
}
let sparLib = require("spar");
let ecos = sparLib.colonies.map(c => economy(c));
let ecoByTeam = {};
ecos.forEach((e, i) => ecoByTeam[sparLib.colonies[i].colonyTeam] = e);
module.exports = ecos[0];
module.exports.all = ecos;
module.exports.of = team => team == null ? null : ecoByTeam[team.id];
function $c1(turretBlocks, turretTier){ return (t, i) => { let b = $Vars.content.block("synapse-" + t[0]); turretBlocks.push(b); if(b != null) turretTier.put(b, i); }; }
function $c2(m){ return k => m[k] = 0; }
function $c3(old, MATS, cap){ return n => {
        for(let oid in n.from){
            let o = old[oid];
            if(o == null || o.size <= 0) continue;
            let f = n.from[oid] / o.size;
            MATS.forEach($c16(n, o, f));
        }
        MATS.forEach($c17(n, cap));
    }; }
function $f4(a, b){ return (b.size - a.size); }
function $c5(spar, tot){ return k => $Vars.state.rules.tags.put(spar.tag + "mat." + k, "" + $Math.floor(tot[k])); }
function $c6(MATS, t){ return n => MATS.forEach($c18(t, n)); }
function $c7(needs){ return type => needs.get(type); }
function $c8(needs, has, netOf, hasBeyond, planMats){ return (type, b, goal) => { let m = needs.get(type); return m == null || (goal ? has(netOf(b), m) : hasBeyond(netOf(b), m, planMats())); }; }
function $c9(needs, netOf, take){ return (type, b) => { let m = needs.get(type), n = netOf(b); if(m != null && n != null) take(n, m); }; }
function $f10(u){ return (!u.dead); }
function $f11(x){ return (true); }
function $f12(u){ return (!u.dead); }
function $f13(x){ return (true); }
function $c14(PRIMARY, organBlocks, MCOL){ return () => {
    if(!PRIMARY) return;            // organs are shared blocks: drawn once for every colony
    organBlocks.each($c19(MCOL));
}; }
function $c15(recompute){ return () => recompute(true); }
function $c16(n, o, f){ return k => n.mats[k] += o.mats[k] * f; }
function $c17(n, cap){ return k => n.mats[k] = $Math.min(n.mats[k], cap(n, k)); }
function $c18(t, n){ return k => t[k] += n.mats[k]; }
function $c19(MCOL){ return (blk, o) => {
        blk.drawCached = false; blk.drawDynamic = true;
        let col = Color.valueOf(MCOL[o[0]]), glow = null;
        blk.buildType = prov(() => extend(Wall.WallBuild, blk, {
            draw(){
                $Draw.z($Layer.block);
                $Draw.rect(blk.region, this.x, this.y);
                if(glow == null) glow = Core.atlas.find(blk.name + "-glow");
                if(!glow.found()) return;
                $Draw.z($Layer.blockAdditive); $Draw.blend(Blending.additive);
                $Draw.color(col, 0.35 + $Mathf.absin($Time.time + this.id * 7, 9, 0.4));
                $Draw.rect(glow, this.x, this.y);
                $Draw.blend(); $Draw.color(); $Draw.z($Layer.block);
            }
        }));
    }; }
