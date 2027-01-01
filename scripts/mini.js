// v14.26: Mini blocks - 1x1 versions of the multi-tile Serpulo factories, drills, extractors, pumps, generators (user: more size variations that are 1x1, taking very cheap resources).
// Each Mini is a copy of its full-size block made at script load (before content init) by copying the block's public
// fields, then shrunk to one tile:
//   * built from copper and lead only (a fraction of the big block's cost), researched from the big block
//   * per-tile parity: crafters and separators take size^2 times as long per craft, extractors / generators make
//     1/size^2 as much, turrets reload size^2 times slower; power and liquid use scale the same way. Drills and pumps
//     already work per tile, so they keep their speeds.
//   * drawn with the big block's own sprites at 1/size scale (Draw.scl), so animations, heat and turret parts all work;
//     the big block's drawer is shared and never reloaded (reloading it would point the big block at missing regions)
// v14.32: no Minis of blocks vanilla already has a 1x1 version of (Large Solar Panel -> Solar Panel, Steam ->
// Combustion Generator, Rotary / Impulse Pump -> Mechanical Pump).
// v14.37: no Mini Multi-Press / Silicon Crucible / Laser Drill / Airblast Drill (they skipped progression).
// sizes.js puts each Mini into its big block's size family: the Mini shows in the build menu, every bigger size in the
// size picker beside it.
const $Math = Math, $Items = Items, $Core = Core, $Draw = Draw, $Log = Log;
(function(){
const NAMES = [
    // crafters
    "graphite-press", "silicon-smelter", "kiln", "plastanium-compressor", "phase-weaver", "surge-smelter", "cryofluid-mixer",
    "pyratite-mixer", "blast-mixer", "separator", "disassembler", "spore-press", "coal-centrifuge",
    // drills, extractors, pumps
    "mechanical-drill", "pneumatic-drill", "water-extractor", "cultivator", "oil-extractor",
    
    // power
    "differential-generator", "rtg-generator"
    // (v14.30: no turrets - the small vanilla turrets already fill that role, e.g. the Duo is a small Salvo)
];
// fields never copied from the big block (identity, sizes, things rebuilt or computed at init)
const SKIP = {};
["id", "name", "localizedName", "description", "details", "unlocked", "techNode", "techNodes", "uiIcon", "fullIcon", "stats", "bars",
 "size", "offset", "health", "buildType", "consumeBuilder", "consumers", "optionalConsumers", "nonOptionalConsumers", "updateConsumers",
 "consPower", "requirements", "outputLiquid", "outputLiquids", "clipSize", "buildCost", "researchCostMultiplier", "minfo",
 "itemFilter", "liquidFilter", "lastConfig", "placeablePlayer", "subclass", "cacheLayer"].forEach(n => SKIP[n] = true);
const Mod = java.lang.reflect.Modifier;
const TR = TextureRegion;
const PRIM = {"float": "Float", "int": "Int", "boolean": "Boolean", "double": "Double", "long": "Long", "short": "Short", "byte": "Byte"};
const C = Packages.mindustry.world.consumers;
const PR = Packages.mindustry.world.blocks.production, PW = Packages.mindustry.world.blocks.power;
const TURRET = Packages.mindustry.world.blocks.defense.turrets.Turret;
function stacks(src, k){ let a = java.lang.reflect.Array.newInstance(LiquidStack, src.length); for(let i = 0; i < src.length; i++) a[i] = new LiquidStack(src[i].liquid, src[i].amount / k); return a; }

let pairs = [], made = [], free = [];

function pkg(cls){
    while(cls.isAnonymousClass()) cls = cls.getSuperclass();
    let p = Packages; String(cls.getName()).split(/[.$]/).forEach(s => { p = p[s]; });
    return p;
}

function copyFields(big, mini){
    let F = big.getClass().getFields();
    for(let i = 0; i < F.length; i++){
        let f = F[i], m = f.getModifiers(), n = String(f.getName());
        if(Mod.isStatic(m) || Mod.isFinal(m) || SKIP[n]) continue;
        let t = f.getType();
        if(t == TR || (t.isArray() && String(t.getName()).indexOf("TextureRegion") >= 0)) continue;   // copied in load()
        $t1(t, f, mini, big);
    }
}

function copyRegions(big, mini){
    let F = big.getClass().getFields();
    for(let i = 0; i < F.length; i++){
        let f = F[i], t = f.getType();
        if(Mod.isStatic(f.getModifiers()) || Mod.isFinal(f.getModifiers())) continue;
        if(String(f.getName()) == "fullIcon" || String(f.getName()) == "uiIcon") continue;     // v15.05: the Mini's own icon
        if(t == TR || (t.isArray() && String(t.getName()).indexOf("TextureRegion") >= 0)){ $t2(f, mini, big); }
    }
}

let cbField = null;     // Block.consumeBuilder is protected: reached by reflection
function cbf(big){
    if(cbField == null){
        let c = big.getClass(); while(c != null && String(c.getName()) != "mindustry.world.Block") c = c.getSuperclass();
        cbField = c.getDeclaredField("consumeBuilder"); cbField.setAccessible(true);
    }
    return cbField;
}
// v15.00: Mini crafters and separators make their product from nothing - no items or liquids in - at a slower rate,
// and pay for it in power: the full block's power (at least 1.2 / s) instead of a per-tile share.
function isFree(mini){ return mini instanceof PR.GenericCrafter || mini instanceof PR.Separator; }
function consumes(big, mini, k){
    let out = new Seq(), free = isFree(mini), hadPower = false;
    cbf(big).get(big).each(cons(c => {
        if(free && (c instanceof C.ConsumeItems || c instanceof C.ConsumeItemFilter || c instanceof C.ConsumeLiquid || c instanceof C.ConsumeLiquids || c instanceof C.ConsumeLiquidFilter || c instanceof C.ConsumeCoolant)){
            if(!c.booster && !c.optional) return;
        }
        if(free && c instanceof C.ConsumePower && !(c instanceof C.ConsumePowerDynamic)){
            hadPower = true;
            let p = new C.ConsumePower($Math.max(c.usage, 1.2 / 60), 0, false); out.add(p); return;
        }
        let n = c;
        try{
            if(c instanceof C.ConsumePower && !(c instanceof C.ConsumePowerDynamic)) n = new C.ConsumePower(c.usage / k, c.capacity / k, c.buffered);
            else if(c instanceof C.ConsumeLiquid) n = new C.ConsumeLiquid(c.liquid, c.amount / k);
            else if(c instanceof C.ConsumeLiquids) n = new C.ConsumeLiquids(stacks(c.liquids, k));
            if(n !== c){ n.optional = c.optional; n.booster = c.booster; n.update = c.update; }
        }catch(e){ n = c; }
        out.add(n);
    }));
    if(free && !hadPower){ out.add(new C.ConsumePower(1.2 / 60, 0, false)); mini.hasPower = true; mini.conductivePower = false; }
    cbf(big).set(mini, out);
}

function scale(big, mini, S){
    let k = S * S;
    if(mini instanceof PR.GenericCrafter){
        mini.craftTime = big.craftTime * k * 1.5;         // v15.00: free, so a little slower than per-tile parity
        if(big.outputLiquid != null) mini.outputLiquid = new LiquidStack(big.outputLiquid.liquid, big.outputLiquid.amount / k);
        if(big.outputLiquids != null) mini.outputLiquids = stacks(big.outputLiquids, k);
    }
    if(mini instanceof PR.Separator) mini.craftTime = big.craftTime * k * 1.5;
    if(mini instanceof PR.SolidPump) mini.pumpAmount = big.pumpAmount / k;
    if(mini instanceof PR.Fracker) mini.itemUseTime = big.itemUseTime * k;
    if(mini instanceof PW.PowerGenerator) mini.powerProduction = big.powerProduction / k;
    if(mini instanceof PW.ConsumeGenerator) mini.itemDuration = big.itemDuration * k;
    if(mini instanceof TURRET){
        mini.reload = big.reload * k;
        mini.shootY = big.shootY / S; mini.recoil = big.recoil / S; mini.elevation = big.elevation / S; mini.shake = big.shake / S;
    }
    // health: an explicit health is shared out by area; otherwise the per-tile scaledHealth applies at init
    mini.health = big.health > 0 ? $Math.max(40, $Math.round(big.health / k)) : -1;
    // very cheap: copper and lead only
    let tot = 0; for(let i = 0; i < big.requirements.length; i++) tot += big.requirements[i].amount;
    tot /= k;
    let lead = false; for(let i = 0; i < big.requirements.length; i++) if(big.requirements[i].item == $Items.lead) lead = true;
    // v15.00: a block that needs no lead (the Mechanical Drill) makes a Mini that needs none either
    mini.requirements = lead ? ItemStack["with"]($Items.copper, $Math.max(8, $Math.round(tot * 0.35)), $Items.lead, $Math.max(4, $Math.round(tot * 0.2)))
                             : ItemStack["with"]($Items.copper, $Math.max(8, $Math.round(tot * 0.5)));
    mini.researchCostMultiplier = 0.25;
}

const INNER = 24 / 32;
let frameR = null;
function frame(){ if(frameR == null || !frameR.found()) frameR = $Core.atlas.find("synapse-mini-frame"); return frameR; }

function make(bn){
    let big = Vars.content.block(bn);
    if(big == null || big.size < 2) return;
    let S = big.size, base = null, rotor = null;
    let mini = extend(pkg(big.getClass()), "mini-" + bn, {
        // v15.05: own 1x1 icon (tools/gen_v204.py: housing + the big block shrunk to 24 px) for menus, plans and the
        // construction ghost, which used to show the full-size vanilla block
        loadIcon(){ let r = $Core.atlas.find("synapse-mini-" + bn); if(r.found()){ this.fullIcon = r; this.uiIcon = r; }else{ this.fullIcon = big.fullIcon; this.uiIcon = big.uiIcon; } },
        createIcons(packer){},
        load(){ if(big.region == null) big.load(); copyRegions(big, this); },      // v23.0: size families put a Mini before its big block (order.js), which then had no sprites yet to copy: placing a Mini drill crashed
                 // never super: it would reload the shared drawer with missing regions
        getGeneratedIcons(){ return big.getGeneratedIcons(); },
        drawPlanRegion(plan, list){ $Draw.rect(this.fullIcon, plan.drawx(), plan.drawy()); }
    });
    copyFields(big, mini);
    mini.size = 1;
    consumes(big, mini, S * S);
    scale(big, mini, S);
    let bcls = pkg(big.buildType.get().getClass());
    mini.buildType = prov(() => extend(bcls, mini, {
        // v23.1: its own sprite and a turning rotor. (It used to draw the big block shrunk inside a housing, which had come out black.)
        draw(){
            if(base == null){ base = $Core.atlas.find(mini.name + "-base"); rotor = $Core.atlas.find(mini.name + "-rotator"); }
            if(!base.found()){ $Draw.rect(mini.fullIcon, this.x, this.y); return; }
            $Draw.rect(base, this.x, this.y); let t = this.timeDrilled !== undefined ? this.timeDrilled : this.pumpTime !== undefined ? this.pumpTime : 0; Drawf.spinSprite(rotor, this.x, this.y, t * 2 % 360);
        }
    }));
    made.push({mini: mini, big: big, S: S});
    // v15.09: the Mini factories (and the Mini Cultivator) are replaced by the Multifactory (multifactory.js). They stay registered, hidden and
    // out of the size families and the tech tree, so old saves still load and can be converted.
    if(isFree(mini)){ mini.buildVisibility = BuildVisibility.hidden; free.push(made[made.length - 1]); }
    else if(bn == "rtg-generator" || bn == "differential-generator") mini.buildVisibility = BuildVisibility.hidden;      // v16.1: taken out (retire.js), old saves still load them
    else pairs.push([String(mini.name), String(big.name)]);
}

NAMES.forEach(n => { $t3(n); });

Events.on(EventType.ContentInitEvent, () => {
    made.forEach($f5);
    $Log.info("[Synapse] " + made.length + " Mini blocks");
});

module.exports = {pairs: pairs, made: () => made, factories: () => free};
function $t1(t, f, mini, big){ try{ $b1(t, f, mini, big); }catch(e){} }
function $b1(t, f, mini, big){
            let pr = PRIM[String(t.getName())];
            if(pr) f["set" + pr](mini, f["get" + pr](big)); else f.set(mini, f.get(big));
        }
function $t2(f, mini, big){ try{ $b2(f, mini, big); }catch(e){} }
function $b2(f, mini, big){ f.set(mini, f.get(big)); }
function $t3(n){ try{ $b3(n); }catch(e){ $Log.err("[Synapse] mini " + n + ": " + e); } }
function $b3(n){ make(n); }
function $t4(o){ try{ return $b4(o); }catch(e){ $Log.err("[Synapse] mini init " + o.mini.name + ": " + e); } }
function $b4(o){
            let m = o.mini, b = o.big;
            m.localizedName = "Mini " + b.localizedName;
            m.description = "A 1×1 " + b.localizedName + " built from " + (m.requirements.length > 1 ? "copper and lead" : "copper") + ". " +
                (m instanceof TURRET ? "Fires " + (o.S * o.S) + "× slower than the full turret." :
                 m instanceof PR.Drill || (m instanceof PR.Pump && !(m instanceof PR.SolidPump)) ? "Works one tile, at the same speed per tile." :
                 isFree(m) ? "Makes its product from nothing - no items or liquids needed - at 1/" + (o.S * o.S * 1.5) + " of the full block's rate, but draws " + $Math.round(m.consPower != null ? m.consPower.usage * 600 : 12) / 10 + " power/s." :
                 "Works at 1/" + (o.S * o.S) + " of the full block's rate, with 1/" + (o.S * o.S) + " of its power and liquids.");
            if(isFree(m)) return;
            let parent = TechTree.all.find(boolf($c6(b)));
            if(parent != null && m.techNode == null) m.techNode = new TechTree.TechNode(parent, m, m.researchRequirements());
        }
function $f5(o){
        return $t4(o);
    }
function $c6(b){ return n => n.content == b; }
})();
