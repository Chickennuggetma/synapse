// v16.0: turrets whose head is larger than their base (Precession, Longwatch, Behemoth...) showed an off-centre picture while being placed:
// the engine glues the layers together at the corner. They use their own centred picture instead (<name>-pic, tools/turretart.py).
// Set at ContentInit, before the engine looks the icons up.
const $Vars = Vars;
(function(){
const NAMES = require("turretpics-data");
Events.on(EventType.ContentInitEvent, () => {
    NAMES.forEach($f2);
});
// v16.1: the build menu fits the whole picture into its square, which made turrets with long barrels look tiny there: they show just their base square
Events.on(EventType.ClientLoadEvent, () => { NAMES.forEach($f3); $t1(); });
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ $Vars.ui.hudfrag.blockfrag.rebuild(); }
function $f2(n){ let b = $Vars.content.block("synapse-" + n); if(b != null) b.fullOverride = "synapse-" + n + "-pic"; }
function $f3(n){ let b = $Vars.content.block("synapse-" + n), r = Core.atlas.find("synapse-" + n + "-menu"); if(b != null && r.found()) b.uiIcon = r; }
})();
