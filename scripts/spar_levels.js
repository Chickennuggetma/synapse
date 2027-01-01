// v6.6: every Spar block has ten levels. A worker standing next to one of its colony's buildings can choose (its
// "Upgrade" action, learned like everything else) to spend biomass and stored materials to raise it a level.
// Each level adds 35% health and some regeneration, and makes the block better at its job: organs brew faster,
// turrets fire faster, pods digest more, menders heal more and farther, glands reach farther, nodes and hearts
// knit themselves back together. Levels are kept in the map's rules, so they survive saving and loading.
const $Math = Math, $Vars = Vars, $Color = Color, $Draw = Draw;
const MAX = 10, TAG = "synapse.lv";
let lv = {}, blockOf = {}, nLv = 0;   // pos -> level (> 1), pos -> block id
let dirty = false, saveT = 0, tickT = 0;
let ecoLib = null, worksLib = null;

function isSparBlock(b){ return b != null && b.block != null && b.block.name.indexOf("synapse-spar-") == 0 && b.team.id >= 13 && b.team.id <= 16; }
function level(b){
    if(b == null) return 1;
    let p = b.pos(), l = lv[p] || 1;
    if(l > 1 && blockOf[p] != b.block.id){ drop(p); return 1; }
    return l;
}
function drop(p){ if(lv[p] != null){ delete lv[p]; delete blockOf[p]; nLv--; dirty = true; } }
function set(p, l, id){ if(lv[p] == null) nLv++; lv[p] = l; blockOf[p] = id; }
function mult(b, per){ return 1 + per * (level(b) - 1); }
function apply(b){
    let ratio = b.health / $Math.max(1, b.maxHealth);
    b.maxHealth = b.block.health * mult(b, 0.35);
    b.health = $Math.min(b.maxHealth, $Math.max(1, ratio * b.maxHealth));
}

// what the next level costs: biomass grows with the block's size and the level; materials join in from level 3
function cost(b){
    let l = level(b), s = b.block.size;
    let base = $Math.max(15, $Math.min(2000, b.block.health * 0.015));
    let bio = $Math.round(base * $Math.pow(l, 1.5));
    let m = {};
    if(l >= 3) m.film = 8 * l * s;
    if(l >= 6) m.lectic = 6 * l * s;
    if(l >= 8) m.marrow = 10 * l * s;
    if(l >= 9) m.ink = 40 * s;
    return {bio: bio, mats: m};
}
// how much the colony wants a block improved, per unit of cost (heart > turret > organ/works > node > wall > tissue)
function worth(b){
    let n = b.block.name;
    if(b.block instanceof CoreBlock) return 3;
    if(b.block instanceof Turret) return 2.5;
    if(n.indexOf("vat") >= 0 || n.indexOf("cyst") >= 0 || n.indexOf("gland") >= 0 || n.indexOf("sac") >= 0 || n.indexOf("forge") >= 0) return 2;
    if(n.indexOf("nurture") >= 0 || n.indexOf("mending") >= 0) return 2;
    if(n.indexOf("node") >= 0) return 1.5;
    if(n.indexOf("bastion") >= 0 || n.indexOf("carapace") >= 0 || n.indexOf("rampart") >= 0) return 1.2;
    return 0.3;
}

/** The best building of the unit's team within its reach that the colony could raise a level, or null. */
function candidate(unit, col){
    let reach = unit.hitSize / 2 + 24, best = null, bs = 0;
    $Vars.indexer.eachBlock(unit.team, unit.x, unit.y, reach + 24, boolf($f4), cons(b => {
        if(unit.dst(b) > reach + b.block.size * 4) return;
        let c = cost(b);
        if(col != null && col.pool() - c.bio < col.saving() * 0.5) return;
        let hurt = 1 + (1 - b.health / $Math.max(1, b.maxHealth));
        let w = worth(b), s = w * w * hurt / $Math.pow(c.bio + 1, 0.25) * (1 - level(b) * 0.04);
        if(s > bs){ bs = s; best = b; }
    }));
    return best;
}

/** Upgrade: raise the best building in reach a level. Returns the building or null. */
function upgrade(unit){
    if(ecoLib == null){ ecoLib = require("spar_eco"); worksLib = require("spar_works"); }
    let col = require("spar").of(unit.team), eco = ecoLib.of(unit.team);
    if(col == null || eco == null) return null;
    let b = candidate(unit, col);
    if(b == null) return null;
    let c = cost(b);
    if(col.pool() < c.bio || !eco.payMats(c.mats) || !col.spend(c.bio)) return null;
    let l = level(b) + 1;
    set(b.pos(), l, b.block.id); dirty = true;
    apply(b);
    worksLib.claim(b, unit);
    Fx.upgradeCore.at(b.x, b.y, b.block.size);
    Fx.healWaveDynamic.at(b.x, b.y, b.block.size * 6);
    return b;
}

function save(){
    let parts = [];
    for(let p in lv) parts.push(p + ":" + lv[p] + ":" + blockOf[p]);
    $Vars.state.rules.tags.put(TAG, parts.join(";"));
    dirty = false;
}
Events.on(EventType.WorldLoadEvent, () => {
    lv = {}; blockOf = {}; nLv = 0; dirty = false;
    return $t1();
});

// once a second: leveled turrets fire faster, leveled blocks regenerate; levels are saved every 10 s when changed
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client()) return;
    if((tickT += Time.delta) >= 60){
        tickT = 0;
        $t2();
    }
    if(dirty && (saveT += Time.delta) >= 600){ saveT = 0; save(); }
});

// level marks: a pip per level under the block (gold at the top level)
let teamCol = {13: $Color.valueOf("ff9ccb"), 14: $Color.valueOf("a8dcff"), 15: $Color.valueOf("c2f5a8"), 16: $Color.valueOf("e2b8ff")};
let gold = $Color.valueOf("ffd27a"), view = new Rect();
Events.run(Trigger.draw, () => { return $t3();  // v9.9.2: a draw error must never crash the game
});

module.exports = {level: level, mult: mult, cost: cost, candidate: candidate, upgrade: upgrade, MAX: MAX, count: () => nLv};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] levels: " + e); } }
function $b1(){
        let s = $Vars.state.rules.tags.get(TAG, "");
        if(s == "") return;
        s.split(";").forEach($f5);
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] levels tick: " + e); } }
function $b2(){
            let gone = [];
            for(let k in lv){
                let p = +k, l = lv[k], b = $Vars.world.build(p);
                if(b == null || b.block.id != blockOf[k]){ gone.push(k); continue; }
                if(b.health < b.maxHealth) b.heal(b.maxHealth * 0.002 * (l - 1));
                if(b.block instanceof Turret) b.applyBoost(1 + 0.12 * (l - 1), 70);
            }
            gone.forEach($f6);
        }
function $t3(){ try{ return $b3(); }catch(e){ $Draw.reset(); } }
function $b3(){
    if(nLv == 0) return;
    Core.camera.bounds(view);
    $Draw.z(Layer.turret + 1);
    for(let k in lv){
        let l = lv[k], b = $Vars.world.build(+k);
        if(b == null || !view.contains(b.x, b.y)) continue;
        let s = b.block.size, r = $Math.max(0.7, $Math.min(1.8, s * 0.45)), w = s * 8;
        $Draw.color(l >= MAX ? gold : (teamCol[b.team.id] || $Color.white));
        let n = l - 1, perRow = $Math.max(3, $Math.min(9, $Math.floor(w / (r * 2.6)))), y0 = b.y - w / 2 + r + 0.5;
        for(let i = 0; i < n; i++){
            let row = $Math.floor(i / perRow), k = i % perRow, cnt = $Math.min(perRow, n - row * perRow);
            Fill.circle(b.x + (k - (cnt - 1) / 2) * r * 2.6, y0 + row * r * 2.6, r);
        }
        if(l >= MAX){ Lines.stroke($Math.max(0.6, s * 0.3)); Lines.square(b.x, b.y, w / 2 - 0.5); }
    }
    $Draw.reset();
}
function $f4(b){ return (isSparBlock(b) && level(b) < MAX); }
function $f5(e){
            let f = e.split(":"); if(f.length < 3) return;
            let p = parseInt(f[0]), l = parseInt(f[1]), id = parseInt(f[2]);
            let b = $Vars.world.build(p);
            if(b == null || b.block.id != id || b.pos() != p) return;
            set(p, $Math.min(MAX, l), id); apply(b);
        }
function $f6(k){ return (drop(k)); }
