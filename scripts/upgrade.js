// v14.4: upgrade every conveyor (or item bridge) of your team to the one you have selected.
// v14.34: junctions too - select a junction to upgrade every slower one; upgrading conveyors also upgrades the junctions to
// that conveyor's own junction (junctionReplacement, set in junctions.js) when it is faster.
// With a conveyor or bridge selected in the build menu, an "Upgrade all" button appears at the bottom centre; it queues
// replacement build plans for every slower conveyor / shorter-range bridge (your builder does the work and pays the
// cost; the old block is refunded as with any vanilla upgrade). Rotation is kept; bridges keep their links, and a bridge
// whose link would be out of the new bridge's range is left alone. Never downgrades.
// v14.36: also conduits, liquid bridges, routers / distributors (same size only), sorters, inverted sorters, overflow and
// underflow gates (they keep their sort item) and unloaders - every tier family in the size picker can be upgraded.
// Setting "Auto-upgrade conveyors": the same thing happens on its own whenever you select a faster conveyor/bridge.
const $Math = Math, $Vars = Vars, $Core = Core;
(function(){
const Kind = {CONV: 1, BRIDGE: 2, JUNC: 3, CONDUIT: 4, LBRIDGE: 5, ROUTER: 6, SORTER: 7, ISORTER: 8, GATE: 9, UGATE: 10, UNLOADER: 11, DRILL: 12, PNODE: 13};
function kind(b){
    if(b == null) return 0;
    if(b instanceof StackConveyor) return 0;
    if(b instanceof Conveyor) return Kind.CONV;                        // incl. armoured and the Synapse conveyors
    if(b instanceof LiquidBridge) return Kind.LBRIDGE;
    if(b instanceof ItemBridge && b.hasItems) return Kind.BRIDGE;
    if(b instanceof Junction) return Kind.JUNC;
    if(b instanceof Conduit) return Kind.CONDUIT;                      // incl. plated and the Synapse conduits
    if(b instanceof Router) return Kind.ROUTER;
    if(b instanceof Sorter) return b.invert ? Kind.ISORTER : Kind.SORTER;
    if(b instanceof OverflowGate) return b.invert ? Kind.UGATE : Kind.GATE;
    if(b instanceof Unloader) return Kind.UNLOADER;
    if(b instanceof Drill) return Kind.DRILL;                          // v14.79: same-size better drills
    if(b instanceof PowerNode) return Kind.PNODE;                      // v14.79: power node tiers
    return 0;
}
function tier(b){
    let k = kind(b);
    if(k == Kind.CONV) return b.displayedSpeed + b.speed;
    if(k == Kind.JUNC) return $Math.min(60, b.capacity * 60 / b.speed);
    if(k == Kind.CONDUIT) return b.liquidCapacity * (b.liquidPressure || 1);
    if(k == Kind.LBRIDGE) return b.range * 100000 + b.liquidCapacity;
    if(k == Kind.ROUTER) return 60 / b.speed;
    if(k == Kind.SORTER || k == Kind.ISORTER || k == Kind.GATE || k == Kind.UGATE) return b.maxConsecutive;
    if(k == Kind.UNLOADER) return 60 / b.speed;
    if(k == Kind.DRILL) return b.tier * 100000 + 60000 / $Math.max(1, b.drillTime);
    if(k == Kind.PNODE) return b.laserRange * 1000 + b.maxNodes;
    return b.range * 1000 + rate(b);
}
function rate(b){ return b instanceof BufferedItemBridge ? 11 * b.speed / 74 : 60 / $Math.max(0.5, b.transportTime); }   // items per second
function eligible(b){ return kind(b) != 0 && b.isVisible() && b.environmentBuildable() && b.unlockedNow(); }

// every building of the team that is slower than `target`; returns [plans, skipped]
function plansFor(target, team){
    let k = kind(target), t = tier(target), out = [], skipped = 0;
    team.data().buildings.each(cons(b => {
        let bl = b.block;
        if(require("walled").isWalled(bl) != require("walled").isWalled(target)) return;      // v16.0: an upgrade never tears down (or adds) walls
        if(bl == target || kind(bl) != k || tier(bl) >= t || bl.size != target.size || b.tile == null || b.tile.build != b) return;
        let cfg = null;
        if(k == Kind.SORTER || k == Kind.ISORTER || k == Kind.UNLOADER) cfg = b.sortItem;
        if(k == Kind.PNODE){ try{ cfg = b.config(); }catch(e){} }          // keeps the node's links
        if(k == Kind.BRIDGE || k == Kind.LBRIDGE){
            if(b.link != -1){
                let p = Point2.unpack(b.link);
                if($Math.max($Math.abs(p.x - b.tileX()), $Math.abs(p.y - b.tileY())) > target.range){ skipped++; return; }
                cfg = new Point2(p.x - b.tileX(), p.y - b.tileY());
            }
        }
        if(!Build.validPlace(target, team, b.tileX(), b.tileY(), b.rotation, true)){ skipped++; return; }
        out.push(new BuildPlan(b.tileX(), b.tileY(), b.rotation, target, cfg));
    }));
    if(k == Kind.CONV && target.junctionReplacement != null && kind(target.junctionReplacement) == Kind.JUNC){
        let j = plansFor(target.junctionReplacement, team);
        out = out.concat(j[0]); skipped += j[1];
    }
    return [out, skipped];
}

function run(target, quiet){
    let u = $Vars.player.unit();
    if(u == null || !u.canBuild()){ if(!quiet) $Vars.ui.showInfoToast($Core.bundle.get("synapse.upgrade.nobuild"), 3); return 0; }
    let r = plansFor(target, $Vars.player.team()), plans = r[0];
    // don't queue the same tile twice
    let have = new IntSet(); u.plans.each(cons($c3(have)));
    let n = 0;
    plans.forEach(p => { if(have.add(Point2.pack(p.x, p.y))){ u.addBuild(p, false); n++; } });
    if(n > 0){ $t1(); }   // v14.50
    if(!quiet || n > 0) $Vars.ui.showInfoToast($Core.bundle.format("synapse.upgrade.done", n, target.localizedName) + (r[1] > 0 ? "\n[lightgray]" + $Core.bundle.format("synapse.upgrade.skipped", r[1]) : ""), 3);
    return n;
}

const corner = require("corner");
Events.on(EventType.ClientLoadEvent, () => {
    $t2();
});

module.exports = {plansFor: plansFor, run: run, kind: kind, tier: tier};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ $Vars.tree.loadSound("unit-upgrade").play(0.7); }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] conveyor upgrade: " + e); } }
function $b2(){
        let lastAuto = null;
        let run0 = $f4;
        $Vars.ui.hudGroup.fill(cons($c5(run0)));
        Events.run(Trigger.update, () => {
            if(!$Vars.state.isGame()){ lastAuto = null; return; }
            let b = $Vars.control.input.block;
            if(b == lastAuto) return;
            lastAuto = b;
            if(b != null && kind(b) != 0 && eligible(b) && $Core.settings.getBool("synapse-autoupgrade", false)) run(b, true);
        });
    }
function $c3(have){ return p => have.add(Point2.pack(p.x, p.y)); }
function $f4(){ let b = $Vars.control.input.block; if(b != null && eligible(b)) run(b, false); }
function $c5(run0){ return t => {
            if($Vars.mobile) corner.add(t, 0); else t.bottom().marginBottom(10);      // v23.2.2: phones: top right corner
            t.visibility = boolp($f6);
            let btn = t.button("", Styles.flatBordert, run0).minWidth($Vars.mobile ? 120 : 160).height(44).pad(2).get();
            btn.update($c7(btn));
        }; }
function $f6(){
                if(!$Vars.state.isGame() || !$Vars.ui.hudfrag.shown) return false;
                let b = $Vars.control.input.block;
                return b != null && eligible(b) && !($Vars.mobile && corner.box.open());
            }
function $c7(btn){ return () => { let b = $Vars.control.input.block; if(b != null) btn.setText($Core.bundle.format("synapse.upgrade.button", b.localizedName)); }; }
})();
