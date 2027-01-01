// v8.1: Spar pools. Worker Spar dig pools of blood and pus for the colony:
//   Blood pool - a crimson pool (deep in the middle when a Mason or Architect digs it). Spar standing in it heal 2% a
//                second. Pumps draw Spar Ichor from it, and sea Spar (tendrils, sea nodes, sea hearts) can grow on it.
//   Pus pool   - dug toward an enemy when one is near: a festering yellow-green moat. Ground units that are not Spar
//                wading through it become Infected (slower, weaker, losing health). Spar heal 1% a second in it.
// The pool size grows with the worker's tier (radius 2 / 3 / 4 / 5). A worker digs when its brain chooses Harvest
// and no Nurture Pod can be grown, and the colony also sends an idle worker to dig whenever it has few pools.
// Digging spreads out from the centre over a few seconds. Pool centres are kept in the save (rules tag spar.pools).
const $Mathf = Mathf, $Vars = Vars, $Math = Math, $Time = Time;
let sparLib = require("spar"), ecoLib = require("spar_eco"), vis = require("vis");
let works = null;   // spar_works (loaded lazily: it is required by main.js after this module)
const RADIUS = [2, 3, 4, 5], COST_BASE = 120, COST_TILE = 6, SPACING = 4, ASSIGN_TICKS = 25 * 60;
let BLOOD, DEEP, PUS;
let pools = [];      // {x, y, r, kind, team}
let digs = [];       // digs in progress
let assignTimer = 0, effectTimer = 0;
const C_BLOOD = Color.valueOf("8a1c28"), C_PUS = Color.valueOf("d8c95a");
const splat = new Effect(40, cons(e => {
    Draw.color(e.color);
    for(let i = 0; i < 7; i++){
        let a = $Mathf.randomSeed(e.id + i, 360), d = e.finpow() * $Mathf.randomSeed(e.id * 3 + i, 4, 14);
        Fill.circle(e.x + Angles.trnsx(a, d), e.y + Angles.trnsy(a, d) + $Mathf.sin(e.fin() * 3.14) * 6, 2.2 * e.fout() + 0.4);
    }
    Draw.reset();
}));

Events.on(EventType.ContentInitEvent, () => {
    BLOOD = $Vars.content.block("synapse-spar-blood-pool"); DEEP = $Vars.content.block("synapse-spar-deep-blood-pool"); PUS = $Vars.content.block("synapse-spar-pus-pool");
});
function isPool(f){ return f != null && (f == BLOOD || f == DEEP || f == PUS); }

function save(){
    $Vars.state.rules.tags.put("spar.pools", pools.map($f3).join(";"));
}
Events.on(EventType.WorldLoadEvent, () => {
    pools = []; digs = [];
    $t1();
});

// a tile a pool may cover: open ground or shallow liquid, no buildings, no static walls, not already a pool
function diggable(t){ return t != null && t.build == null && t.block() == Blocks.air && !t.floor().solid && !t.floor().isDeep() && !isPool(t.floor()); }
function tilesFor(cx, cy, r){
    let out = [];
    for(let i = -r; i <= r; i++) for(let j = -r; j <= r; j++){
        let d = $Math.sqrt(i * i + j * j) + $Math.random() * 0.6;          // ragged, organic edge
        if(d > r + 0.3) continue;
        let t = $Vars.world.tile(cx + i, cy + j);
        if(diggable(t)) out.push({t: t, d: d});
    }
    out.sort($f4);
    return out;
}
function count(team){ let n = 0; for(let i = 0; i < pools.length; i++) if(pools[i].team == team.id) n++; return n; }
function cap(tier){ return 5 + 2 * tier; }
function threatNear(unit){ return Units.closestEnemy(unit.team, unit.x, unit.y, 30 * 8, boolf($f5)) != null || $Vars.indexer.findEnemyTile(unit.team, unit.x, unit.y, 30 * 8, boolf($f6)) != null; }

/** a worker digs a pool near itself. Returns true when it started one. */
function dig(unit, forceKind){
    if(works == null) works = require("spar_works");
    if(unit == null || unit.dead || BLOOD == null || !works.isWorker(unit)) return false;
    let col = sparLib.of(unit.team), eco = ecoLib.of(unit.team), tier = $Math.max(0, works.tier(unit));
    if(col == null || count(unit.team) >= cap(tier)) return false;
    for(let i = 0; i < digs.length; i++) if(digs[i].unit == unit.id) return false;
    let r = RADIUS[$Math.min(3, tier)], kind = forceKind || (threatNear(unit) ? "pus" : "blood");
    let best = null, bs = 0, tx = unit.tileX(), ty = unit.tileY();
    for(let k = 0; k < 16; k++){
        let x = tx + $Math.floor(($Math.random() * 2 - 1) * 7), y = ty + $Math.floor(($Math.random() * 2 - 1) * 7);
        let clash = false;
        for(let i = 0; i < pools.length && !clash; i++){ let p = pools[i]; if($Math.abs(p.x - x) < p.r + r + SPACING && $Math.abs(p.y - y) < p.r + r + SPACING) clash = true; }
        if(clash) continue;
        let tiles = tilesFor(x, y, r);
        if(tiles.length > bs){ bs = tiles.length; best = {x: x, y: y, tiles: tiles}; }
    }
    if(best == null || bs < (r * 2 + 1) * (r * 2 + 1) * 0.45) return false;
    let cost = COST_BASE + COST_TILE * bs;
    if(col.pool() - cost < col.saving() * 0.5 || !col.spend(cost)) return false;
    let p = {x: best.x, y: best.y, r: r, kind: kind, team: unit.team.id};
    pools.push(p); save();
    digs.push({pool: p, tiles: best.tiles, i: 0, t: 0, unit: unit.id, deep: kind == "blood" && r >= 4 ? r * 0.4 : -1});
    if(works.claimPool) works.claimPool(unit);
    return true;
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client() || BLOOD == null) return;
    $t2();
});

module.exports = {dig: dig, isPool: isPool, pools: () => pools};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] pools load: " + e); } }
function $b1(){
        let s = $Vars.state.rules.tags.get("spar.pools", "");
        if(s != null && s.length > 0) s.split(";").forEach($f7);
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] pools: " + e); } }
function $b2(){
        // digs spread out from the centre, a few tiles every few ticks
        for(let k = digs.length - 1; k >= 0; k--){
            let d = digs[k];
            if((d.t += $Time.delta) < 3) continue;
            d.t = 0;
            for(let n = 0; n < 3 && d.i < d.tiles.length; n++, d.i++){
                let e = d.tiles[d.i], t = e.t;
                if(!diggable(t)) continue;
                let f = d.pool.kind == "pus" ? PUS : (e.d <= d.deep ? DEEP : BLOOD);
                t.setFloorNet(f, Blocks.air);
                splat.at(t.worldx(), t.worldy(), 0, d.pool.kind == "pus" ? C_PUS : C_BLOOD);
            }
            if(d.i >= d.tiles.length){
                Fx.bubble.at(d.pool.x * 8, d.pool.y * 8);
                digs.splice(k, 1);
            }
        }
        // colonies with few pools send an idle worker to dig one
        if((assignTimer += $Time.delta) >= ASSIGN_TICKS){
            assignTimer = 0;
            if(works == null) works = require("spar_works");
            sparLib.colonies.forEach($f8);
        }
        // Spar standing in pools heal
        if((effectTimer += $Time.delta) >= 60){
            effectTimer = 0;
            vis.all($f9);
        }
        // forget pools that have been built over or filled in
        if($Mathf.chanceDelta(0.002)){
            let before = pools.length;
            pools = pools.filter($f10);
            if(pools.length != before) save();
        }
    }
function $f3(p){ return ([p.x, p.y, p.r, p.kind == "pus" ? 1 : 0, p.team].join(",")); }
function $f4(a, b){ return (a.d - b.d); }
function $f5(u){ return (true); }
function $f6(b){ return (true); }
function $f7(e){ let v = e.split(",").map(Number); if(v.length >= 5) pools.push({x: v[0], y: v[1], r: v[2], kind: v[3] == 1 ? "pus" : "blood", team: v[4]}); }
function $f8(col){
                if(!col.active()) return;
                let team = col.team, list = [];
                team.data().units.each(cons($c11(list)));
                if(list.length == 0 || count(team) >= 2 + list.length / 3) return;
                dig(list[$Math.floor($Math.random() * list.length)]);
            }
function $f9(u){
                if(u.isFlying() || !sparLib.isSparTeam(u.team)) return;
                let f = u.floorOn();
                if(f == BLOOD || f == DEEP){ if(u.damaged()) u.heal(u.maxHealth * 0.02); }
                else if(f == PUS){ if(u.damaged()) u.heal(u.maxHealth * 0.01); }
            }
function $f10(p){ let t = $Vars.world.tile(p.x, p.y); return t != null && (isPool(t.floor()) || digs.some($c12(p))); }
function $c11(list){ return u => { if(works.isWorker(u) && !u.dead) list.push(u); }; }
function $c12(p){ return d => d.pool == p; }
