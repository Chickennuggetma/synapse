// v15.10: liquid canisters (user: send liquid to other sectors). One item per Serpulo / Synapse liquid,
// content/items/canister-<liquid>.hjson. Filler: 20 units + 1 metaglass -> 1 canister; Emptier: the reverse.
const $Items = Items, $Draw = Draw, $Mathf = Mathf, $Vars = Vars;
(function(){
const UNITS = 20;
const NAMES = ["water", "slag", "oil", "cryofluid", "synapse-charged-water", "synapse-regen-serum", "synapse-spar-ichor", "synapse-spar-pus"];
const ITEM = {}, LIQ = {}; let list = [];                    // liquid name -> canister; canister name -> liquid
const GB = GenericCrafter.GenericCrafterBuild;

function block(name, time){
    let b = extend(GenericCrafter, name, {
        outputsItems(){ return true; },
        load(){ this.super$load(); liqR[name] = Core.atlas.find("synapse-" + name + "-liquid"); },
        setStats(){ this.super$setStats(); this.stats.add(Stat.output, new StatValue({display: $f2})); }
    });
    b.craftTime = time; b.hasItems = true; b.hasLiquids = true; b.itemCapacity = 10; b.liquidCapacity = 80; b.hasPower = true;
    b.consumePower(0.3);
    return b;
}
const liqR = {}; let BLOOD = null, VIAL = null; const PINT = 5;
/** v23.5 (user, a joke): blood goes in too. 5 Blood + 1 metaglass = "what" */
const jar = b => VIAL != null && b.items.get(BLOOD) >= PINT && b.items.has($Items.metaglass) && b.liquids.currentAmount() < UNITS && b.items.get(VIAL) < 10 && require("jokes").on();
function draw(b, name){
    $Draw.rect(b.block.region, b.x, b.y);
    let f = b.liquids.currentAmount() / b.block.liquidCapacity;
    if(f > 0.01){ $Draw.color(b.liquids.current().color, $Mathf.clamp(0.25 + f)); $Draw.rect(liqR[name], b.x, b.y); $Draw.color(); }
}
const total = b => { let n = 0; list.forEach(i => n += b.items.get(i)); return n; };

const F = block("canister-filler", 30);
F.consumeItem($Items.metaglass, 1);
F.buildType = prov(() => extend(GB, F, {
    acceptItem(s, i){ if(i == BLOOD && i != null) return require("jokes").on() && this.items.get(i) < PINT * 3; return this.super$acceptItem(s, i); },
    acceptLiquid(s, l){ return ITEM[l.name] != null && (this.liquids.current() == l || this.liquids.currentAmount() < 0.2); },
    shouldConsume(){ return jar(this) && this.enabled || this.enabled && total(this) < F.itemCapacity && this.liquids.currentAmount() >= UNITS; },
    updateTile(){
        if(this.efficiency > 0 && this.shouldConsume()){
            this.progress += this.getProgressIncrease(F.craftTime); this.warmup = $Mathf.approachDelta(this.warmup, 1, 0.02);
            if(this.progress >= 1){
                this.progress %= 1; if(jar(this)){ this.items.remove(BLOOD, PINT); this.items.remove($Items.metaglass, 1); this.offload(VIAL); } else { let l = this.liquids.current(), it = ITEM[l.name];
                if(it != null){ this.consume(); this.liquids.remove(l, UNITS); this.offload(it); } }
            }
        }else this.warmup = $Mathf.approachDelta(this.warmup, 0, 0.02);
        if(this.timer.get(0, 5)) if(VIAL == null || this.items.get(VIAL) <= 0 || !this.dump(VIAL)) for(let i = 0; i < list.length; i++) if(this.items.get(list[i]) > 0 && this.dump(list[i])) break;
    },
    draw(){ draw(this, "canister-filler"); }
}));

const E = block("canister-emptier", 15);
E.outputsLiquid = true;
E.buildType = prov(() => extend(GB, E, {
    acceptItem(s, i){ return LIQ[i.name] != null && total(this) < E.itemCapacity; },
    acceptLiquid(){ return false; },
    shouldConsume(){ return this.enabled && total(this) > 0 && this.items.get($Items.metaglass) < E.itemCapacity && this.liquids.currentAmount() <= E.liquidCapacity - UNITS; },
    updateTile(){
        if(this.efficiency > 0 && this.shouldConsume()){
            this.progress += this.getProgressIncrease(E.craftTime); this.warmup = $Mathf.approachDelta(this.warmup, 1, 0.02);
            if(this.progress >= 1){
                this.progress %= 1;
                let cur = this.liquids.current(), empty = this.liquids.currentAmount() < 0.2, pick = null;     // the liquid in the tank first; another one only once it has drained
                for(let i = 0; i < list.length && pick == null; i++) if(this.items.get(list[i]) > 0 && (empty || LIQ[list[i].name] == cur)) pick = list[i];
                if(pick != null){ if(empty) this.liquids.clear(); this.items.remove(pick, 1); this.liquids.add(LIQ[pick.name], UNITS); this.offload($Items.metaglass); }
            }
        }else this.warmup = $Mathf.approachDelta(this.warmup, 0, 0.02);
        if(this.timer.get(0, 5)) this.dump($Items.metaglass);
        if(this.liquids.currentAmount() > 0.01) this.dumpLiquid(this.liquids.current());
    },
    draw(){ draw(this, "canister-emptier"); }
}));

Events.on(EventType.ContentInitEvent, () => { $t1(); });
module.exports = {filler: F, emptier: E, items: ITEM, units: UNITS};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] canisters: " + e); } }
function $b1(){ BLOOD = $Vars.content.item("synapse-blood"); VIAL = $Vars.content.item("synapse-canister-blood"); if(VIAL != null && VIAL.techNode == null && F.techNode != null){ let t = new TechTree.TechNode(F.techNode, VIAL, VIAL.researchRequirements()); t.objectives.add(new Objectives.Produce(VIAL)); VIAL.techNode = t; }
    NAMES.forEach($f3);
}
function $f2(t){ t.row(); t.table(cons($f4)); }
function $f3(n){
        let l = $Vars.content.liquid(n), i = $Vars.content.item("synapse-canister-" + n.replace("synapse-", ""));
        if(l == null || i == null){ Log.err("[Synapse] canister " + n); return; }
        ITEM[l.name] = i; LIQ[i.name] = l; list.push(i);
        if(i.techNode == null && F.techNode != null){ let t = new TechTree.TechNode(F.techNode, i, i.researchRequirements()); t.objectives.add(new Objectives.Produce(i)); i.techNode = t; }
    }
function $f4(g){ return (list.forEach($c5(g))); }
function $c5(g){ return (i, k) => { g.image(i.uiIcon).size(28).pad(3); if(k % 8 == 7) g.row(); }; }
})();
