// v23.9 (user): factories get POINTS every second, turned into whatever they are short of by omni.js; items out of nothing go only to turrets and machines that take no points.
// v16.0: the cradle line (walking factories) no longer locks onto a building (v14.98 did). Everything of its team near a walker simply
// works faster, and the walker makes items out of nothing and drops them into those buildings: whatever input or ammo they run short of.
// Bigger walkers reach further, help more buildings at a time and can make dearer items. In exchange the whole line is weak and slow.
const $Math = Math, $Vars = Vars, $Items = Items, $Core = Core, $Draw = Draw, $Mathf = Mathf;
(function(){
const vis = require("vis");
const P = "synapse-", NAMES = ["crib", "cradle", "nursery", "workshop", "atelier", "manufactory", "fabricator", "hatchery", "matriarch", "progenitor", "demiurge"];
const GLOW = Color.valueOf("ffd86b");
let RAW = {}; const price = i => RAW[i.id] || i.cost;        // raw items have no cost of their own (it defaults to 1)
let UT = [], TIER = {}, S = {}, STATS = {points: 0, items: 0, boost: 0}, ITEMS = [], can = {};
const PTS = [1, 2, 3, 4.5, 7, 10, 15, 22, 33, 50, 75], OMNI = () => require("omni"), pointsOf = u => PTS[TIER[u.type.id]];
const boostOf = u => 1.15 + 0.1 * TIER[u.type.id], reachOf = u => 40 + 12 * TIER[u.type.id] + u.type.hitSize / 2, countOf = u => 1 + $Math.floor(TIER[u.type.id] * 1.5), costOf = u => 0.55 + 0.17 * TIER[u.type.id];
Events.on(EventType.ContentInitEvent, () => {
    NAMES.forEach($f2);
    $Vars.content.items().each(cons($f3)); [$Items.sand, $Items.coal, $Items.scrap, $Items.sporePod].forEach($f4); ITEMS.sort($f5);
});
Events.on(EventType.WorldLoadEvent, () => { S = {}; });
// blocks that use items up (not storage, not transport)
function fed(bl){
    let c = can[bl.id]; if(c !== undefined) return c;
    c = false; try{ c = bl.hasItems && bl.itemFilter != null && !(bl instanceof StorageBlock) && !(bl instanceof Conveyor) && !(bl instanceof Router) && !(bl instanceof ItemBridge) && !(bl instanceof Unloader) && (bl instanceof ItemTurret || bl.consumers.length > 0); }catch(e){}
    return can[bl.id] = c;
}
function give(b, max){
    let bl = b.block, best = null, bn = 1e9;
    if(bl instanceof ItemTurret){ if(b.totalAmmo > bl.maxAmmo * 0.5) return false; for(let i = 0; i < ITEMS.length; i++){ let it = ITEMS[i]; if(price(it) > max) break; if(bl.ammoTypes.get(it) != null && b.acceptItem(b, it)){ b.handleItem(b, it); return true; } } return false; }
    for(let i = 0; i < ITEMS.length; i++){ let it = ITEMS[i]; if(price(it) > max) break; if(!bl.itemFilter[it.id]) continue; let n = b.items.get(it); if(n < bn && b.acceptItem(b, it)){ bn = n; best = it; } }
    if(best == null) return false;
    b.handleItem(b, best); return true;
}
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client()) return;
    $t1();
});
Events.run(Trigger.draw, () => {
    if($Vars.headless) return;
    vis.ofTypes(UT, $f6);
});
module.exports = {stats: () => STATS, boostOf: boostOf, pointsOf: pointsOf, reachOf: reachOf, tier: TIER};
function $t1(){ try{ $b1(); }catch(e){ if($Math.random() < 0.05) Log.err("[Synapse] walking factory aura: " + e); } }
function $b1(){
        vis.ofTypes(UT, $f7);
    }
function $f2(n, i){ let t = $Vars.content.unit(P + n); if(t != null){ UT.push(t); TIER[t.id] = i; } }
function $f3(i){ if(!i.hidden && String(i.name).indexOf("canister") < 0) ITEMS.push(i); }
function $f4(i){ RAW[i.id] = 0.3; }
function $f5(a, b){ return (price(a) - price(b)); }
function $f6(u){ if(u.dead || !u.isAdded || $Math.abs(u.x - $Core.camera.position.x) > $Core.camera.width || $Math.abs(u.y - $Core.camera.position.y) > $Core.camera.height) return;
        let r = reachOf(u); $Draw.z(Layer.blockUnder + 0.5); $Draw.color(GLOW, 0.05); Fill.circle(u.x, u.y, r); let m = $Core.input.mouseWorld(); if(u.isPlayer() || $Mathf.within(m.x, m.y, u.x, u.y, u.type.hitSize + 8)){ Lines.stroke(1, GLOW); $Draw.alpha(0.35); Lines.dashCircle(u.x, u.y, r); } $Draw.reset(); }
function $f7(u){
            if(u.dead) return;
            let s = S[u.id] || (S[u.id] = {t: $Math.random() * 30, k: 0});
            s.t -= Time.delta; if(s.t > 0) return; s.t = 30;
            let near = [], fac = [], om = OMNI(), k = boostOf(u), r = reachOf(u);
            $Vars.indexer.eachBlock(u.team, u.x, u.y, r, boolf($f8), cons($c9(k, om, fac, near)));
            if(near.length + fac.length > 0) STATS.boost++;
            let pts = pointsOf(u) * 0.5, cap = $Math.max(40, pts * 40), on = require("cribs").state(u), lb = on != null && on.ph == 1 ? $Vars.world.build(on.pos) : null;
            if(lb != null) STATS.points += om.supply(lb, pts, cap);                       // the one it holds gets a full share of its own
            for(let i = 0, left = pts; i < fac.length && left > 0.001; i++){ let b = fac[(s.k + i) % fac.length], n = om.supply(b, left, cap); if(n > 0){ left -= n; STATS.points += n; if(!$Vars.headless && $Mathf.chance(0.25)) Fx.itemTransfer.at(u.x, u.y, 0, GLOW, b); } }
            let n = $Math.min(near.length, countOf(u)), max = costOf(u);
            for(let i = 0; i < near.length && n > 0; i++){ let b = near[(s.k + i) % near.length]; if(give(b, max)){ n--; STATS.items++; s.last = b.pos(); if(!$Vars.headless && $Mathf.chance(0.4)) Fx.itemTransfer.at(u.x, u.y, 0, GLOW, b); } }
            s.k += 1;
        }
function $f8(b){ return (true); }
function $c9(k, om, fac, near){ return b => { if(b.block.canOverdrive) b.applyBoost(k, 45); if(om.takes(b)) fac.push(b); else if(fed(b.block)) near.push(b); }; }
})();
