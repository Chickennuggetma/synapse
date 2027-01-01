// v16.0: the Ground, Air and Naval Factories are reconstructors now (user). A tier 1 unit from the Micro Fabricator goes in, the
// factory's own plan is paid, and the line's tier 2 unit (Dagger, Flare, Risso...) comes out; the Additive Reconstructor makes tier 3.
// The vanilla blocks stay UnitFactories (saves, schematics and enemy bases keep working): only their building class changes.
// AI teams' factories still build from nothing, so enemy bases on vanilla and Synapse maps go on producing.
const $Blocks = Blocks, $EventType = EventType, $Vars = Vars, $Log = Log, $Draw = Draw, $Layer = Layer;
(function(){
const DATA = require("micro-data");
const FACT = {ground: $Blocks.groundFactory, air: $Blocks.airFactory, naval: $Blocks.navalFactory};
let UP = {};         // tier 1 unit id -> UnitType it becomes
let IN = null;
const classic = b => b.team == Team.derelict || b.team.isAI() || b.team.rules().rtsAi || b.team.rules().buildAi;
function planOf(b, type){ let to = UP[type.id]; if(to == null) return -1; let ps = b.block.plans; for(let i = 0; i < ps.size; i++) if(ps.get(i).unit == to) return i; return -1; }
function working(b){ return b.payload != null && b.payload.unit != null ? planOf(b, b.payload.unit.type) : -1; }

function convert(blk){
    blk.acceptsPayload = true; blk.acceptsUnitPayloads = true;
    blk.buildType = prov($c5(blk));
}
for(let k in FACT){ convert(FACT[k]); FACT[k].size = 2; }          // v17.6: 2x2 (pictures: sprites-override, tools/smallfactory.py). Their building stays where it was in old saves and maps

Events.on($EventType.ContentInitEvent, () => {
    for(let n in DATA){ let a = $Vars.content.unit("synapse-" + n), b = $Vars.content.unit(DATA[n][0]); if(a != null && b != null) UP[a.id] = b; else $Log.err("[Synapse] tier one: " + n); }
    // units without a tier 1 (the Proteus) are made in the Warp Gate for players
    $t1();
});
Events.on($EventType.ClientLoadEvent, () => { IN = Core.atlas.find("factory-in-2"); });
// v23.1 (user): ONE reconstructor for tier 2. The Ground one takes ground, air and naval units; it may stand on water, so ships can leave it.
// The Air and Naval ones stay in the game for old saves and enemy bases, but nobody can build them any more.
const ONE = FACT.ground; ONE.floating = true;
Events.on($EventType.ContentInitEvent, () => { $t2(); });
// goals that ask for the old two are met by the new one
const follow = () => { $t3(); };
Events.on($EventType.ClientLoadEvent, follow); Events.on($EventType.UnlockEvent, e => { if(e.content == ONE) follow(); }); Events.on($EventType.WorldLoadEvent, () => { follow();
    $t4(); });
module.exports = {up: () => UP, planOf: planOf, classic: classic};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] tier one gate: " + e); } }
function $b1(){
        let gate = $Vars.content.block("synapse-warp-gate"), has = {}; for(let k in UP) has[UP[k].id] = true;
        for(let k in FACT) FACT[k].plans.each(cons($c6(has, gate)));
        gate.initCapacities();
    }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] basic reconstructor: " + e); } }
function $b2(){
    ONE.localizedName = "Basic Reconstructor"; ONE.description = "Turns any tier 1 unit from the Micro Fabricator into the tier 2 unit of its line: ground, air and naval. Build it on shallow water for ships. The Additive Reconstructor makes tier 3 of them. [lightgray]Enemy bases still build tier 2 from nothing here.[]";
    [["air", "Air Reconstructor"], ["naval", "Naval Reconstructor"]].forEach($f7);
    ONE.initCapacities();
}
function $t3(){ try{ $b3(); }catch(e){} }
function $b3(){ if(ONE.unlocked) [FACT.air, FACT.naval].forEach($f8); }
function $t4(){ try{ $b4(); }catch(e){} }
function $b4(){ $Vars.state.rules.objectives.each(cons($f9)); }
function $c5(blk){ return () => extend(UnitFactory.UnitFactoryBuild, blk, {
        acceptUnitPayload(u){ return !classic(this) && planOf(this, u.type) >= 0; },
        acceptPayload(source, pay){
            if(classic(this) || this.payload != null || !(this.enabled || source == this) || pay.unit === undefined || pay.unit == null) return false;
            if(source != this && this.relativeTo(source) == this.rotation) return false;
            let i = planOf(this, pay.unit.type); if(i < 0) return false;
            let to = blk.plans.get(i).unit;
            if(!to.unlockedNowHost()){ pay.showOverlay(Icon.tree); return false; }
            if(to.isBanned()){ pay.showOverlay(Icon.cancel); return false; }
            return true;
        },
        handlePayload(source, pay){ this.super$handlePayload(source, pay); let i = working(this); if(i >= 0){ this.currentPlan = i; this.progress = 0; } },
        acceptItem(source, item){ return classic(this) ? this.super$acceptItem(source, item) : blk.capacities[item.id] > 0 && this.items.get(item) < this.getMaximumAccepted(item); },
        getMaximumAccepted(item){ return Math.round(blk.capacities[item.id] * $Vars.state.rules.unitCost(this.team)); },
        shouldConsume(){ return classic(this) ? this.super$shouldConsume() : this.enabled && working(this) >= 0; },
        shouldShowConfigure(player){ return classic(this) ? this.super$shouldShowConfigure(player) : this.canSetCommand(); },
        buildConfiguration(table){
            if(classic(this)){ this.super$buildConfiguration(table); return; }
            let self = this, u = this.unit(); if(u == null) return;
            table.background(Styles.black6);
            u.commands.each(cons($c10(table, self, u)));
        },
        updateTile(){
            if(classic(this)){ this.super$updateTile(); return; }
            let i = working(this);
            if(i < 0){ this.speedScl = Mathf.lerpDelta(this.speedScl, 0, 0.05); this.progress = 0; if(this.payload != null) this.moveOutPayload(); return; }
            this.currentPlan = i;
            let plan = blk.plans.get(i), on = false;
            if(this.moveInPayload() && this.efficiency > 0){
                on = true;
                let k = this.edelta() * $Vars.state.rules.unitBuildSpeed(this.team);
                this.progress += k; this.time += k * this.speedScl;
            }
            this.speedScl = Mathf.lerpDelta(this.speedScl, on ? 1 : 0, 0.05);
            if(this.progress >= plan.time){
                this.progress = 0;
                let old = this.payload.unit, u = plan.unit.create(this.team);
                if(this.commandPos != null && u.isCommandable()) u.command().commandPosition(this.commandPos);
                if(u.isCommandable()){ let c = this.command == null ? plan.unit.defaultCommand : this.command; if(c != null && plan.unit.commands.contains(c)) u.controller().command = c; }      // (the method of the same name is hidden in Rhino)
                u.rotation = old.rotation;
                this.payload = new UnitPayload(u); this.payVector.setZero();
                this.consume();
                Effect.shake(2, 3, this); Fx.producesmoke.at(this.x, this.y); blk.createSound.at(this.x, this.y, 1, blk.createSoundVolume);
                Events.fire(new $EventType.UnitCreateEvent(u, this));
            }
        },
        draw(){
            if(classic(this)){ this.super$draw(); return; }
            $Draw.rect(blk.region, this.x, this.y);
            let any = false;
            for(let i = 0; i < 4; i++) if(i != this.rotation && this.blends(i)){ $Draw.rect(IN, this.x, this.y, i * 90 - 180); any = true; }
            if(!any) $Draw.rect(IN, this.x, this.y, this.rotation * 90);
            $Draw.rect(blk.outRegion, this.x, this.y, this.rotdeg());
            let i = working(this);
            if(i >= 0 && this.progress > 0){
                let plan = blk.plans.get(i), f = this.progress / plan.time, self = this, from = this.payload.unit.type.fullIcon;
                $Draw.draw($Layer.blockOver, run($c11(f, from, self, plan)));
            }else{ $Draw.z($Layer.blockOver); this.payRotation = this.rotdeg(); this.drawPayload(); }
            $Draw.z($Layer.blockOver + 0.1); $Draw.rect(blk.topRegion, this.x, this.y); $Draw.reset();
        }
    }); }
function $c6(has, gate){ return p => { if(!has[p.unit.id] && gate.plans.find(boolf($c12(p))) == null) gate.plans.add(p); }; }
function $f7(q){ let b = FACT[q[0]]; b.localizedName = q[1]; b.description = "An older tier 2 reconstructor. It still works where it stands; the Basic Reconstructor does its job now.";
        b.plans.each(cons($f13)); b.buildVisibility = BuildVisibility.hidden;
        let n = b.techNode; if(n != null && ONE.techNode != null){ n.children.toArray(TechTree.TechNode).forEach($f14); n.children.clear(); n.remove(); b.techNode = null; } }
function $f8(b){ if(!b.unlocked) b.quietUnlock(); }
function $f9(o){ if(o.block !== undefined && (o.block == FACT.air || o.block == FACT.naval)) o.block = ONE; }
function $c10(table, self, u){ return c => { let b = table.button(c.getIcon(), Styles.clearNoneTogglei, 44, run($c15(self, c))).get(); b.update(run($c16(b, self, c, u))); }; }
function $c11(f, from, self, plan){ return () => { $Draw.alpha(1 - f); $Draw.rect(from, self.x, self.y, self.rotdeg() - 90); $Draw.reset(); Drawf.construct(self, plan.unit, self.rotdeg() - 90, f, self.speedScl, self.time); }; }
function $c12(p){ return q => q.unit == p.unit; }
function $f13(p){ if(ONE.plans.find(boolf($c17(p))) == null) ONE.plans.add(p); }
function $f14(c){ c.parent = ONE.techNode; ONE.techNode.children.add(c); }
function $c15(self, c){ return () => { self.configure(c); self.deselect(); }; }
function $c16(b, self, c, u){ return () => b.setChecked(self.command == c || self.command == null && u.defaultCommand == c); }
function $c17(p){ return o => o.unit == p.unit; }
})();
