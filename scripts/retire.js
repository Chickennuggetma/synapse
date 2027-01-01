// v14.62: the Ascendant tiers (T11-T20 of every line, 170 units) are RETIRED. Their content stays in the mod so old
// saves still load with any Ascendants in them, but they are no longer made anywhere:
//  - hidden from the database, the core database and the wave editor (UnitType.hidden), and taken off the tech tree;
//  - the Ascendant Gate and Zenith Gate can't be built (buildVisibility hidden);
//  - tier 10 no longer fuses into tier 11 (fusion.js), Synapse waves stop at tier 10 (modwaves.js), enemy builders
//    are tier 1-10 (enemybuild.js);
//  - spawn groups of Ascendants in a map's waves are removed when the map loads.
// To bring them back: delete this file's require from main.js and revert those three edits (marked v14.62).
const $Vars = Vars;
(function(){
const data = require("ascendant-data");
const NAMES = [];
for(let ln in data.lines) data.lines[ln].forEach((n, i) => { if(i >= 10) NAMES.push(n); });
const SET = new ObjectSet();
Events.on(EventType.ContentInitEvent, () => {
    NAMES.forEach($f4);
    // v16.0: the Fortress line comes out of the warp gates; its own forge and reconstructors only live on in old saves
    ["synapse-ascendant-gate", "synapse-zenith-gate"].concat(["fortress-forge", "duranium-reconstructor", "quadanium-reconstructor", "lattice-reconstructor", "crown-reconstructor", "pinnacle-reconstructor", "mini-rtg-generator", "mini-differential-generator"].map($f5))   /* v16.1: + two Minis */.forEach($f6);
});
// (v14.76: the Ascendants' drone units are deleted from the mod)
Events.on(EventType.WorldLoadEvent, () => {
    $t3();
});
module.exports = {names: NAMES, retired: SET, isRetired: t => t != null && SET.contains(t)};
function $t1(t){ try{ $b1(t); }catch(e){} }
function $b1(t){ if(t.techNode != null){ t.techNode.remove(); t.techNode = null; } }
function $t2(b){ try{ $b2(b); }catch(e){} }
function $b2(b){ if(b.techNode != null){ b.techNode.remove(); b.techNode = null; } }
function $t3(){ try{ $b3(); }catch(e){ Log.err("[Synapse] retire: " + e); } }
function $b3(){
        let sp = $Vars.state.rules.spawns, n0 = sp.size;
        sp.removeAll(boolf($f7));
        if(sp.size != n0) Log.info("[Synapse] retire: removed " + (n0 - sp.size) + " Ascendant spawn groups");
    }
function $f4(n){
        let t = $Vars.content.unit(n); if(t == null) return;
        SET.add(t); t.hidden = true;
        $t1(t);
    }
function $f5(n){ return ("synapse-" + n); }
function $f6(n){
        let b = $Vars.content.block(n); if(b == null) return;
        b.buildVisibility = BuildVisibility.hidden;
        $t2(b);
    }
function $f7(g){ return (g != null && g.type != null && SET.contains(g.type)); }
})();
