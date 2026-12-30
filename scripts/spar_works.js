// v6.5: worker Spar and what they build. Four tiers of workers (Tender, Weaver, Mason, Architect) are grown by the
// colony like any other organism, but their brain ("builder") can also choose to build:
//   Wall    - an arc of bastions between itself and the nearest enemy (an Architect grows carapaces outright);
//   Support - a Mending Node (heals) or, from Weavers up, a War Gland (Frenzy: +25% damage, +15% speed, +20% fire rate);
//   Harvest - a Nurture Pod, which digests the ground into biomass (more on ore);
//   Outpost - from Masons up, a new node far from the colony's tissue that it grows out from: new territory.
// Nothing tells them when these help. They are paid (main.js) for what their buildings do: damage their walls
// absorb, health their menders restore, allies their glands drive into a frenzy, biomass their pods make, ground an
// outpost claims; and they share in everything the colony gains and suffers like every other Spar.
let sparLib = require("spar"), ecoLib = require("spar_eco");
const WORKERS = ["spar-tender", "spar-weaver", "spar-mason", "spar-architect"];
const POD_CAP = 24, SUPPORT_CAP = 16, OUTPOST_CAP = 10;
const COST = {pod: 150, mend: 260, gland: 400, outpost: 600};
const MATS = {pod: null, mend: {film: 20}, gland: {lectic: 40}, outpost: {film: 40}};
let tierOf = new ObjectMap(), BASTION, CARAPACE, POD, MEND, GLAND, NODE, FRENZY;
let owner = new IntIntMap();          // building pos -> builder unit id
let works = {};                        // team id -> {pods: [], mends: [], glands: [], outposts: []} building positions
let credit = (id, kind, amount) => {}; // set by main.js
let levels = null;                     // spar_levels (loaded lazily: it needs this module)
function L(b, per){ if(levels == null) levels = require("spar_levels"); return levels.mult(b, per); }
let timer = 0;

Events.on(EventType.ContentInitEvent, () => {
    WORKERS.forEach((n, i) => { let u = Vars.content.unit("synapse-" + n); if(u != null) tierOf.put(u, i); });
    let b = n => Vars.content.block("synapse-" + n);
    BASTION = b("spar-bastion"); CARAPACE = b("spar-carapace"); POD = b("spar-nurture-pod"); MEND = b("spar-mending-node");
    GLAND = b("spar-war-gland"); NODE = b("spar-node");
    FRENZY = Vars.content.statusEffect("synapse-spar-frenzy");
});

function rescan(){
    works = {};
    owner.clear();
    sparLib.colonies.forEach(col => {
        let w = works[col.colonyTeam] = {pods: [], mends: [], glands: [], outposts: []};
        col.team.data().buildings.each(cons(bd => {
            if(bd.block == POD) w.pods.push(bd.pos()); else if(bd.block == MEND) w.mends.push(bd.pos()); else if(bd.block == GLAND) w.glands.push(bd.pos());
        }));
    });
}
Events.on(EventType.WorldLoadEvent, () => { try{ rescan(); }catch(e){ Log.err("[Synapse] works: " + e); } });

function W(team){ return works[team.id] || (works[team.id] = {pods: [], mends: [], glands: [], outposts: []}); }
function tier(unit){ return tierOf.get(unit.type, -1); }
function isWorker(unit){ return tierOf.containsKey(unit.type); }

// can the colony pay? builds may dip into half of what the colony is saving
function afford(col, eco, bio, mats){
    if(col.pool() - bio < col.saving() * 0.5) return false;
    if(mats != null && !eco.payMats(mats)) return false;
    return col.spend(bio);
}
function freeArea(x, y, size){
    let o = Math.floor((size - 1) / 2);
    for(let i = 0; i < size; i++) for(let j = 0; j < size; j++){ if(!sparLib.free(Vars.world.tile(x - o + i, y - o + j))) return false; }
    return true;
}
function oreUnder(x, y, size){
    let n = 0, o = Math.floor((size - 1) / 2);
    for(let i = 0; i < size; i++) for(let j = 0; j < size; j++){ let t = Vars.world.tile(x - o + i, y - o + j); if(t != null && t.overlay() != Blocks.air && t.overlay().itemDrop != null) n++; }
    return n;
}
// a spot for a size-2 block within r tiles of the unit, scored by f (higher is better)
function spot(unit, r, f){
    let tx = unit.tileX(), ty = unit.tileY(), best = null, bs = -1e9;
    for(let k = 0; k < 24; k++){
        let x = tx + Math.floor((Math.random() * 2 - 1) * r), y = ty + Math.floor((Math.random() * 2 - 1) * r);
        if(!freeArea(x, y, 2)) continue;
        let s = f(x, y);
        if(s > bs){ bs = s; best = [x, y]; }
    }
    return best;
}
function near(list, x, y, r){ for(let i = 0; i < list.length; i++){ let p = list[i]; if(Math.abs(Point2.x(p) - x) <= r && Math.abs(Point2.y(p) - y) <= r) return true; } return false; }
function place(unit, block, x, y, list){
    let t = Vars.world.tile(x, y);
    t.setNet(block, unit.team, 0);
    if(t.build != null){ owner.put(t.build.pos(), unit.id); if(list) list.push(t.build.pos()); }
    Fx.spawnShockwave.at(x * 8 + 4, y * 8 + 4, 18);
    Fx.sapExplosion.at(x * 8 + 4, y * 8 + 4);
}

/** Wall: an arc across the direction of the nearest enemy (or the nearest enemy core). Returns walls placed. */
function wall(unit, threat){
    let col = sparLib.of(unit.team), eco = ecoLib.of(unit.team), tr = tier(unit);
    if(col == null || threat == null) return 0;
    let a = unit.angleTo(threat), d = 3 + tr, half = [2, 3, 4, 6][tr], placed = 0;
    let big = tr >= 3;
    for(let k = -half; k <= half; k += big ? 2 : 1){
        let px = unit.tileX() + Math.round(Angles.trnsx(a, d) + Angles.trnsx(a + 90, k)), py = unit.tileY() + Math.round(Angles.trnsy(a, d) + Angles.trnsy(a + 90, k));
        if(big && CARAPACE != null && freeArea(px, py, 2) && afford(col, eco, eco.wallCost[1], {film: 30})){
            place(unit, CARAPACE, px, py, null); placed += 4; continue;
        }
        let t = Vars.world.tile(px, py);
        if(!eco.wallable(t)) continue;
        if(!afford(col, eco, eco.wallCost[0], null)) break;
        t.setNet(BASTION, unit.team, 0);
        if(t.build != null) owner.put(t.build.pos(), unit.id);
        placed++;
    }
    if(placed > 0) Fx.spawnShockwave.at(unit.x + Angles.trnsx(a, d * 8), unit.y + Angles.trnsy(a, d * 8), 20);
    return placed;
}

/** Support: a mending node where allies are hurt or none is near, otherwise (weaver+) a war gland. */
function support(unit, alliesHurt){
    let col = sparLib.of(unit.team), eco = ecoLib.of(unit.team), tr = tier(unit), w = W(unit.team);
    if(col == null || w.mends.length + w.glands.length >= SUPPORT_CAP * (1 + tr * 0.25)) return null;
    let tx = unit.tileX(), ty = unit.tileY();
    let gland = tr >= 1 && GLAND != null && !alliesHurt && near(w.mends, tx, ty, 14) && !near(w.glands, tx, ty, 10);
    let kind = gland ? "gland" : "mend", list = gland ? w.glands : w.mends;
    if(!gland && near(w.mends, tx, ty, 8)) return null;
    let s = spot(unit, 5, (x, y) => -Math.abs(x - tx) - Math.abs(y - ty));
    if(s == null || !afford(col, eco, COST[kind], MATS[kind])) return null;
    place(unit, gland ? GLAND : MEND, s[0], s[1], list);
    return kind;
}

/** Harvest: a nurture pod on the best ore nearby. */
function harvest(unit){
    let col = sparLib.of(unit.team), eco = ecoLib.of(unit.team), w = W(unit.team);
    if(col == null || POD == null || w.pods.length >= POD_CAP) return false;
    let s = spot(unit, 6, (x, y) => oreUnder(x, y, 2) * 2 - (near(w.pods, x, y, 3) ? 10 : 0));
    if(s == null || near(w.pods, s[0], s[1], 2) || !afford(col, eco, COST.pod, MATS.pod)) return false;
    place(unit, POD, s[0], s[1], w.pods);
    return true;
}

/** Outpost (mason+): a node at least 14 tiles from the colony's tissue, from which it grows. */
function outpost(unit){
    let col = sparLib.of(unit.team), eco = ecoLib.of(unit.team), w = W(unit.team);
    if(col == null || NODE == null || tier(unit) < 2 || w.outposts.length >= OUTPOST_CAP) return false;
    if(Vars.indexer.findTile(unit.team, unit.x, unit.y, 14 * 8, boolf(b => b.block != POD && b.block != MEND && b.block != GLAND && b.block != BASTION && b.block != CARAPACE)) != null) return false;
    let s = spot(unit, 4, (x, y) => oreUnder(x, y, 2));
    if(s == null || !afford(col, eco, COST.outpost, MATS.outpost)) return false;
    place(unit, NODE, s[0], s[1], w.outposts);
    return true;
}

function valid(list, block){
    for(let i = list.length - 1; i >= 0; i--){ let b = Vars.world.build(list[i]); if(b == null || b.block != block) list.splice(i, 1); }
}

// once a second: pods feed the colony, menders heal, glands enrage; owners are credited
Events.run(Trigger.update, () => {
    if(!Vars.state.isPlaying() || Vars.net.client() || (timer += Time.delta) < 60) return;
    timer = 0;
    try{
        sparLib.colonies.forEach(col => {
            if(!col.active()) return;
            let w = works[col.colonyTeam];
            if(w == null) return;
            valid(w.pods, POD); valid(w.mends, MEND); valid(w.glands, GLAND); valid(w.outposts, NODE);
            w.pods.forEach(p => {
                let b = Vars.world.build(p);
                let n = (0.8 + 0.3 * oreUnder(b.tile.x, b.tile.y, 2)) * L(b, 0.35);   // v6.8: was 1.5 + 0.5 per ore
                let id = owner.get(p, -1), u = id >= 0 ? Groups.unit.getByID(id) : null;
                col.gain(n, u != null && !u.dead ? u : null);
            });
            w.mends.forEach(p => {
                let b = Vars.world.build(p), healed = 0, m = L(b, 0.25), r = (9 + (m - 1) * 2.4) * 8;
                Units.nearby(col.team, b.x, b.y, r, cons(u => { let h = Math.min(u.maxHealth - u.health, u.maxHealth * 0.02 * m); if(h > 0){ u.heal(h); healed += h; } }));
                Vars.indexer.eachBlock(col.team, b.x, b.y, r * 0.78, boolf(o => o.damaged()), cons(o => { let h = Math.min(o.maxHealth - o.health, o.maxHealth * 0.01 * m); o.heal(h); healed += h; }));
                if(healed > 0){ Fx.healWaveDynamic.at(b.x, b.y, r); credit(owner.get(p, -1), "heal", healed); }
            });
            w.glands.forEach(p => {
                let b = Vars.world.build(p), k = 0, m = L(b, 0.2);
                Units.nearby(col.team, b.x, b.y, (11 + (m - 1) * 5) * 8, cons(u => { if(FRENZY != null){ u.apply(FRENZY, 90 * m); k++; } }));
                if(k > 0) credit(owner.get(p, -1), "buff", k);
            });
        });
    }catch(e){ Log.err("[Synapse] works update: " + e); }
});

// damage soaked by a worker's walls is credited to it
Events.on(EventType.BuildDamageEvent, e => {
    try{
        let b = e.build;
        if(b == null || (b.block != BASTION && b.block != CARAPACE) || !sparLib.isSparTeam(b.team)) return;
        let id = owner.get(b.pos(), -1);
        if(id >= 0 && e.source != null) credit(id, "wall", e.source.damage);
    }catch(err){}
});

module.exports = {isWorker: isWorker, tier: tier, wall: wall, support: support, harvest: harvest, outpost: outpost, works: W,
    names: WORKERS, setCredit: f => { credit = f; }, rescan: rescan,
    claim: (b, unit) => { if(b != null && unit != null) owner.put(b.pos(), unit.id); }};
