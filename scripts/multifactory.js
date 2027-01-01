// v15.09: the Multifactory (1x1, built with Multimetal) replaces the 13 Mini factories (user). Tap it and pick a product:
// it then works exactly like that Mini did - no items or liquids in, the same slow rate, the full-size block's power -
// so the power use follows the product. Recipes are read from the Minis (mini.js), which stay registered but hidden so
// old saves load; on load every Mini factory on the map, in rebuild plans and in schematics becomes a Multifactory set
// to the same product, with its power links kept.
// The choice is stored as the full-size factory's block, so saves, copies, schematics and logic ("control config" with
// a block) all use the same value.
const $Draw = Draw, $Math = Math, $Mathf = Mathf, $Color = Color, $EventType = EventType, $Vars = Vars, $Log = Log;
(function(){
const PR = Packages.mindustry.world.blocks.production;
let R = [], byBlock = {}, MINI = {};                        // recipes; full block name -> recipe; mini name -> recipe
const PICK = {};                                             // building id -> recipe
const of = b => { let r = PICK[b.id]; return r == null ? null : r; };
const known = r => r.big.unlockedNow();
const isMF = b => b != null && b.block == MF;

const MF = extend(GenericCrafter, "multifactory", {
    outputsItems(){ return true; },                          // v15.10: conveyors ask this before they connect (the recipes are not in outputItems)
    setStats(){
        this.super$setStats();
        this.stats.remove(Stat.productionTime);
        this.stats.add(Stat.output, new StatValue({display: $f6}));
    },
    setBars(){
        this.super$setBars();
        this.addBar("making", func($f7));
    },
    drawPlanConfig(plan, list){
        let r = plan.config instanceof Block ? byBlock[plan.config.name] : null;
        if(r != null) $Draw.rect(r.icon(), plan.drawx(), plan.drawy(), 5, 5);
    }
});
MF.configurable = true; MF.saveConfig = true; MF.clearOnDoubleTap = true;
MF.hasItems = true; MF.hasLiquids = true; MF.outputsLiquid = true; MF.itemCapacity = 10; MF.liquidCapacity = 30;
MF.consumePowerDynamic(floatf(b => { let r = of(b); return r == null ? 0 : r.power; }));
MF.config(Block, new Cons2({get: (b, v) => set(b, byBlock[v.name])}));
MF.configClear(cons(b => set(b, null)));

function pow(r){ return $Math.round(r.power * 600) / 10; }
function set(b, r){
    if(r == null) r = null;
    if(of(b) == r) return;
    if(r == null) delete PICK[b.id]; else PICK[b.id] = r;
    b.progress = 0;
    $t1(b);
}
function room(b, r){
    if(r.liquid != null && b.liquids.get(r.liquid) >= MF.liquidCapacity - 0.01 && r.items.length == 0) return false;
    for(let i = 0; i < r.items.length; i++) if(b.items.get(r.items[i].item) + r.items[i].n > MF.itemCapacity) return false;
    return true;
}

MF.buildType = prov(() => extend(GenericCrafter.GenericCrafterBuild, MF, {
    shouldConsume(){ let r = of(this); return r != null && this.enabled && room(this, r); },
    shouldAmbientSound(){ return this.efficiency > 0; },
    updateTile(){
        let r = of(this);
        if(r != null && this.efficiency > 0 && room(this, r)){
            this.progress += this.getProgressIncrease(r.time);
            this.warmup = $Mathf.approachDelta(this.warmup, 1, 0.02);
            if(r.liquid != null) this.handleLiquid(this, r.liquid, $Math.min(r.flow * this.edelta(), MF.liquidCapacity - this.liquids.get(r.liquid)));
            if(this.progress >= 1){
                this.progress %= 1;
                this.consume();
                r.items.forEach(s => { for(let i = 0; i < s.n; i++) this.offload(s.item); });
                if(r.roll != null) this.offload(r.roll());
                if(this.wasVisible) r.big.craftEffect != null && r.big.size < 3 && Fx.smeltsmoke.at(this.x, this.y);
            }
        }else this.warmup = $Mathf.approachDelta(this.warmup, 0, 0.02);
        this.totalProgress += this.warmup * Time.delta;
        // everything left over from an earlier product goes out too
        if(this.timer.get(0, 5)) this.dump();
        if(this.liquids.currentAmount() > 0.01) this.dumpLiquid(this.liquids.current());
    },
    draw(){
        $Draw.rect(MF.region, this.x, this.y);
        let r = of(this);
        if(r == null){ $Draw.color($Color.gray); $Draw.rect("cross", this.x, this.y, 4, 4); $Draw.color(); return; }
        $Draw.color($Color.gray, $Color.white, 0.35 + this.warmup * (0.55 + 0.1 * $Mathf.sin(this.totalProgress, 8, 1)));
        $Draw.rect(r.icon(), this.x, this.y, 5, 5);
        $Draw.color();
    },
    config(){ let r = of(this); return r == null ? null : r.big; },
    onRemoved(){ this.super$onRemoved(); delete PICK[this.id]; },
    buildConfiguration(table){
        let self = this, avail = R.filter(known), row = 0;
        table.background(Styles.black6);
        if(avail.length == 0){ table.add("Unlock a full-size factory first").pad(8); return; }
        table.table(Tex.whiteui.tint(0.36, 0.38, 0.45, 1), cons(g => avail.forEach(r => {
            let b = g.button(new TextureRegionDrawable(r.icon()), Styles.clearNoneTogglei, 28, run($c8(self, r))).size(44).get();
            b.update(run($c9(b, self, r)));
            b.addListener(new Tooltip(cons($c10(r))));
            if(++row % 5 == 0) g.row();
        }))).row();
        table.label(prov($c11(self))).pad(5).minWidth(230).get().setAlignment(Align.center);
    },
    write(w){ this.super$write(w); let r = of(this); TypeIO.writeString(w, r == null ? "" : r.name); },
    read(r, revision){ this.super$read(r, revision); let n = TypeIO.readString(r), k = n == null ? null : byBlock[String(n)]; if(k != null) PICK[this.id] = k; }
}));

const round2 = v => $Math.round(v * 100) / 100;
Events.on($EventType.ContentInitEvent, () => {
    $t2();
});

// ---------------------------------------------------------------------------------- old Mini factories become Multifactories
function convertWorld(){
    let todo = [], n = 0;
    Groups.build.each(cons($c12(todo)));
    todo.forEach(b => {
        let r = MINI[b.block.name], t = b.tile, team = b.team, hf = b.healthf(), links = [];
        if(b.power != null) for(let i = 0; i < b.power.links.size; i++){ let o = $Vars.world.build(b.power.links.get(i)); if(o != null) links.push(o); }
        t.setBlock(MF, team, 0);
        let nb = t.build;
        if(nb == null) return;
        set(nb, r); nb.health = nb.maxHealth * hf;
        links.forEach($c13(nb));
        n++;
    });
    $Vars.state.teams.active.each(cons($f14));
    if(n > 0) $Log.info("[Synapse] " + n + " Mini factories became Multifactories");
    return n;
}
function convertSchematics(){
    let n = 0;
    $Vars.schematics.all().each(cons(s => s.tiles.each(cons(t => { let r = MINI[t.block.name]; if(r != null){ t.block = MF; t.config = r.big; n++; } }))));
    return n;
}
Events.on($EventType.WorldLoadEvent, () => { if(!$Vars.net.client()) $t4(); });
Events.on($EventType.ClientLoadEvent, () => { $t5(); });
module.exports = {block: MF, recipes: R, of: of, set: set, convertWorld: convertWorld, convertSchematics: convertSchematics};
function $t1(b){ try{ $b1(b); }catch(e){} }
function $b1(b){ if(b.liquids != null) b.liquids.clear(); }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] multifactory: " + e); } }
function $b2(){
        require("mini").factories().forEach($f15);
        $Log.info("[Synapse] Multifactory: " + R.length + " products");
    }
function $t3(o, nb){ try{ $b3(o, nb); }catch(e){} }
function $b3(o, nb){ if(o.isValid() && o.block instanceof PowerNode && !o.power.links.contains(nb.pos())) o.configured(null, new java.lang.Integer(nb.pos())); }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] multifactory world: " + e); } }
function $b4(){ convertWorld(); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] multifactory schematics: " + e); } }
function $b5(){ convertSchematics(); }
function $f6(t){
            t.row();
            R.forEach($c16(t));
        }
function $f7(b){ return (new Bar(prov($c17(b)), prov($f18),
            floatp($c19(b)))); }
function $c8(self, r){ return () => { self.configure(of(self) == r ? null : r.big); self.deselect(); }; }
function $c9(b, self, r){ return () => b.setChecked(of(self) == r); }
function $c10(r){ return t => t.background(Styles.black6).margin(4).add(r.label() + "\n[lightgray]" + r.rate() + "  [accent]" + pow(r) + " power/s"); }
function $c11(self){ return () => { let r = of(self); return r == null ? "[lightgray]Pick a product" : r.label() + "  [lightgray]" + r.rate() + "  [accent]" + pow(r) + " power/s"; }; }
function $c12(todo){ return b => { if(MINI[b.block.name] != null) todo.push(b); }; }
function $c13(nb){ return o => { $t3(o, nb); }; }
function $f14(d){                  // rebuild plans of destroyed Minis
        for(let i = 0; i < d.plans.size; i++){
            let p = d.plans.get(i), r = MINI[p.block.name];
            if(r != null){ d.plans.removeIndex(i); d.plans.addLast(new Teams.BlockPlan(p.x, p.y, p.rotation, MF, r.big)); i--; }
        }
    }
function $f15(o){
            let m = o.mini, big = o.big, r = {name: String(big.name), big: big, mini: m, time: m.craftTime, power: m.consPower == null ? 0.02 : m.consPower.usage, items: [], liquid: null, flow: 0, roll: null};
            if(m instanceof PR.Separator){
                let res = m.results, tot = 0;
                for(let i = 0; i < res.length; i++) tot += res[i].amount;
                r.roll = () => { let k = $Math.random() * tot; for(let i = 0; i < res.length; i++){ k -= res[i].amount; if(k < 0) return res[i].item; } return res[0].item; };
                r.icon = $c20(big); r.label = $c21(big); r.rate = $c22(r);
            }else{
                let it = big.outputItems, li = big.outputLiquids;
                if(it != null) for(let i = 0; i < it.length; i++) r.items.push({item: it[i].item, n: it[i].amount});
                if(li != null && li.length > 0){ r.liquid = li[0].liquid; r.flow = li[0].amount / (o.S * o.S); }
                let main = r.items.length > 0 ? r.items[0].item : r.liquid;
                r.icon = $c23(main); r.label = $c24(main);
                r.rate = $c25(r);
            }
            R.push(r); byBlock[r.name] = r; MINI[m.name] = r;
        }
function $c16(t){ return r => { t.table(Styles.grayPanel, cons($c26(r))).growX().pad(2).row(); }; }
function $c17(b){ return () => { let r = of(b); return r == null ? "Nothing chosen" : r.label(); }; }
function $f18(){ return (Pal.ammo); }
function $c19(b){ return () => of(b) == null ? 0 : $Mathf.clamp(b.progress); }
function $c20(big){ return () => big.uiIcon; }
function $c21(big){ return () => big.localizedName + " results"; }
function $c22(r){ return () => round2(60 / r.time) + " items/s"; }
function $c23(main){ return () => main.uiIcon; }
function $c24(main){ return () => main.localizedName; }
function $c25(r){ return () => r.items.length > 0 ? round2(r.items[0].n * 60 / r.time) + "/s" : round2(r.flow * 60) + "/s"; }
function $c26(r){ return c => {
                c.image(r.icon()).size(24).pad(6).left();
                c.add(r.label()).left().growX().pad(4);
                c.add("[lightgray]" + r.rate() + "   [accent]" + pow(r) + " power/s").right().pad(6);
            }; }
})();
