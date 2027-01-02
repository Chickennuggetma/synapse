// v15.10: materials that stand in for others.
//  * OMNIMETAL feeds any factory - crafters, separators, unit factories, reconstructors, vanilla and Synapse - in place of
//    whatever item or liquid it is short of (user). It is worth VALUE points of materials (Item.cost each; LIQ points a unit
//    of liquid), so nothing comes out cheaper than it went in. Not power.
//  * MULTIMETAL does the same at MULTI points, but not in Industrial machines or anything above them (v18.0, user). Only packed: as a Multimetal
//    Block, five pressed into one by the Multimetal Packer (v23.0, user).
// The factories simply accept the item (itemFilter); every STEP ticks one loop turns it into the missing inputs. What is
// left of a piece stays in the building's bank. No per-building script code runs for factories that hold none.
const $Math = Math, $Vars = Vars, $Log = Log;
(function(){
const VALUE = 7.5, MULTI = 8.5, LIQ = 0.02, STEP = 10;
const C = Packages.mindustry.world.consumers, P = Packages.mindustry.world.blocks.production, U = Packages.mindustry.world.blocks.units;
const BIG = /industrial|titanic|genesis-/;
let omni = null, multi = null, FACT = [], tick = 0, warned = false;
const BANK = {}, MB = {}, CB = {};       // CB: points from the Cradle line (v23.9, cribs.js / latch.js)
let KIND = {}; const COST = {}; //                                    // building id -> points left over
const holds = (b, i) => b.items != null && b.items.get(i) > 0;

// v23.0: some warp gate recipes ask for OmniMetal itself: that much is kept back for the unit and never turned into other things
function kept(b, i){ if(!(b.block instanceof U.UnitFactory) || b.currentPlan < 0) return 0; let r = b.block.plans.get(b.currentPlan).requirements; for(let k = 0; k < r.length; k++) if(r[k].item == i) return $Math.round(r[k].amount * $Vars.state.rules.unitCost(b.team)); return 0; }
const spare = (b, i) => i == null ? 0 : $Math.max(0, b.items.get(i) - kept(b, i));
function draw(b, item, bank, value, cost){                    // pays cost points from the bank / the stored item; false if it cannot
    let have = bank[b.id] || 0;
    if(have + spare(b, item) * value < cost - 0.001) return false;
    while(have < cost - 0.001){ b.items.remove(item, 1); have += value; }
    bank[b.id] = have - cost;
    return true;
}
function items(b, list, item, bank, value, allow, mult){
    for(let i = 0; i < list.length; i++){
        let it = list[i].item, need = $Math.max(1, $Math.round(list[i].amount * mult));
        if(allow != null && !allow(it)) continue;
        let miss = need - b.items.get(it);
        if(miss <= 0 || it == item) continue;
        if(!draw(b, item, bank, value, miss * it.cost)){      // not enough for all of it: turn what there is into part of it
            let n = $Math.floor(((bank[b.id] || 0) + spare(b, item) * value) / $Math.max(0.01, it.cost));
            if(n > 0 && draw(b, item, bank, value, n * it.cost)) b.items.add(it, $Math.min(n, miss));
            return;
        }
        b.items.add(it, miss);
    }
}
function liquid(b, l, amount, w){
    let cap = b.block.liquidCapacity, goal = $Math.min(cap * 0.95, amount * STEP * 6), miss = goal - b.liquids.get(l);
    if(miss < goal * 0.4) return;
    if(draw(b, w.i, w.b, w.v, miss * LIQ)) b.liquids.add(l, miss);
}
function feed(b, o){
    if(o.multi && (holds(b, multi) || MB[b.id] > 0)) give(b, o, {i: multi, b: MB, v: MULTI});
    if(CB[b.id] > 0.01) give(b, o, {i: null, b: CB, v: 0, no: true});
    if(holds(b, omni) || BANK[b.id] > 0) give(b, o, {i: omni, b: BANK, v: VALUE});
}
const plain = it => it != omni && it != multi && it.name != "synapse-multimetal";      // points from nothing never become the stand-ins themselves
function give(b, o, w){
    let al = w.no ? plain : null;
    if(o.kind == "unit"){
        if(b.currentPlan >= 0){ let p = b.block.plans.get(b.currentPlan); items(b, p.requirements, w.i, w.b, w.v, al, $Vars.state.rules.unitCost(b.team)); }
        return;
    }
    let k = o.kind == "recon" ? $Vars.state.rules.unitCost(b.team) : 1;
    o.items.forEach($c4(b, w, al, k));
    if(b.liquids != null) o.liquids.forEach($c5(b, w));
}

Events.on(EventType.ContentInitEvent, () => {
    omni = $Vars.content.item("synapse-omnimetal"); multi = $Vars.content.item("synapse-multimetal-block");
    if(omni == null) return;
    $Vars.content.blocks().each(cons($f6));
    $Log.info("[Synapse] OmniMetal feeds " + FACT.length + " factories");
});
Events.on(EventType.WorldLoadEvent, () => { for(let k in BANK) delete BANK[k]; for(let k in MB) delete MB[k]; for(let k in CB) delete CB[k]; });
/** puts points into a factory of this kind, at most max; returns what it took (0 = it has enough or takes none) */
function supply(b, pts, max){ if(KIND[b.block.id] === undefined) return 0; let have = CB[b.id] || 0, n = $Math.min(pts, $Math.max(0, max - have)); if(n > 0) CB[b.id] = have + n; return n; }
Events.run(Trigger.update, () => {
    if(omni == null || !$Vars.state.isPlaying() || $Vars.net.client() || (tick += Time.delta) < STEP) return;
    tick = 0;
    $t2();
});
module.exports = {VALUE: VALUE, fact: FACT, supply: supply, takes: b => KIND[b.block.id] !== undefined, points: b => CB[b.id] || 0};
function $t1(b){ try{ return $b1(b); }catch(e){ $Log.err("[Synapse] omnimetal " + b.name + ": " + e); } }
function $b1(b){
        let kind = b instanceof P.GenericCrafter ? "craft" : b instanceof P.Separator ? "sep" : b instanceof U.UnitFactory ? "unit" : b instanceof U.Reconstructor ? "recon" : null;
        if(kind == null || /omni-forge$/.test(b.name) || b.name == "synapse-scrap-crusher" || b.buildVisibility == BuildVisibility.hidden) return;
        let o = {b: b, kind: kind, items: [], liquids: [], multi: multi != null && !BIG.test(String(b.name)) && !/multimetal-/.test(String(b.name))};
        for(let i = 0; i < b.consumers.length; i++){
            let c = b.consumers[i];
            if(c.optional || c.booster) continue;
            if(c instanceof C.ConsumeItems) o.items.push(c.items);
            else if(c instanceof C.ConsumeLiquid) o.liquids.push([c.liquid, c.amount]);
            else if(c instanceof C.ConsumeLiquids) for(let k = 0; k < c.liquids.length; k++) o.liquids.push([c.liquids[k].liquid, c.liquids[k].amount]);
        }
        if(kind != "unit" && o.items.length == 0 && o.liquids.length == 0) return;
        b.hasItems = true; b.acceptsItems = true;
        b.itemFilter[omni.id] = true;
        if(o.multi) b.itemFilter[multi.id] = true;
        if(kind == "unit" || kind == "recon"){ $t3(b, o); }
        // a Separator counts every stored item against its output space: let only a few in (Synapse centrifuges: duranium.js)
        if(kind == "sep" && String(b.buildType.get().getClass().getName()).indexOf("adapter") < 0)
            b.buildType = prov($c7(b, o));
        if(kind == "unit" && String(b.buildType.get().getClass().getName()).indexOf("adapter") < 0)
            b.buildType = prov($c8(b, o));
        FACT.push(o); KIND[b.id] = o;
    }
function $t2(){ try{ $b2(); }catch(e){ if(!warned){ warned = true; $Log.err("[Synapse] omnimetal: " + e); } } }
function $b2(){
        $Vars.state.teams.present.each(cons($f9));
    }
function $t3(b, o){ try{ $b3(b, o); }catch(e){} }
function $b3(b, o){ b.capacities[omni.id] = $Math.max(20, b.capacities[omni.id] + 20); if(o.multi) b.capacities[multi.id] = 10; }
function $c4(b, w, al, k){ return l => items(b, l, w.i, w.b, w.v, al, k); }
function $c5(b, w){ return l => liquid(b, l[0], l[1], w); }
function $f6(b){ return $t1(b); }
function $c7(b, o){ return () => extend(P.Separator.SeparatorBuild, b, {acceptItem(s, i){ return i == omni || o.multi && i == multi ? this.items.get(i) < 4 : this.super$acceptItem(s, i); }}); }
function $c8(b, o){ return () => extend(U.UnitFactory.UnitFactoryBuild, b, {acceptItem(s, i){ return i == omni || o.multi && i == multi ? this.currentPlan >= 0 && this.items.get(i) < 20 + kept(this, i) : this.super$acceptItem(s, i); }}); }
function $f9(d){ for(let k = 0; k < FACT.length; k++){
            let o = FACT[k], list = d.getBuildings(o.b);
            for(let i = 0; i < list.size; i++){ let b = list.get(i); if(b.items != null && (CB[b.id] > 0.01 || b.items.get(omni) > 0 || BANK[b.id] > 0 || (o.multi && (b.items.get(multi) > 0 || MB[b.id] > 0)))) feed(b, o); }
        } }
})();
