// v14.62: the Ascendant tiers (T11-T20 of every line, 170 units) are RETIRED. Their content stays in the mod so old
// saves still load with any Ascendants in them, but they are no longer made anywhere:
//  - hidden from the database, the core database and the wave editor (UnitType.hidden), and taken off the tech tree;
//  - the Ascendant Gate and Zenith Gate can't be built (buildVisibility hidden);
//  - tier 10 no longer fuses into tier 11 (fusion.js), Synapse waves stop at tier 10 (modwaves.js), enemy builders
//    are tier 1-10 (enemybuild.js);
//  - spawn groups of Ascendants in a map's waves are removed when the map loads.
// To bring them back: delete this file's require from main.js and revert those three edits (marked v14.62).
(function(){
const data = require("ascendant-data");
const NAMES = [];
for(let ln in data.lines) data.lines[ln].forEach((n, i) => { if(i >= 10) NAMES.push(n); });
const SET = new ObjectSet();
Events.on(EventType.ContentInitEvent, () => {
    NAMES.forEach(n => {
        let t = Vars.content.unit(n); if(t == null) return;
        SET.add(t); t.hidden = true;
        try{ if(t.techNode != null){ t.techNode.remove(); t.techNode = null; } }catch(e){}
    });
    // v16.0: the Fortress line comes out of the warp gates; its own forge and reconstructors only live on in old saves
    ["synapse-ascendant-gate", "synapse-zenith-gate"].concat(["fortress-forge", "duranium-reconstructor", "quadanium-reconstructor", "lattice-reconstructor", "crown-reconstructor", "pinnacle-reconstructor", "mini-rtg-generator", "mini-differential-generator"].map(n => "synapse-" + n))   /* v16.1: + two Minis */.forEach(n => {
        let b = Vars.content.block(n); if(b == null) return;
        b.buildVisibility = BuildVisibility.hidden;
        try{ if(b.techNode != null){ b.techNode.remove(); b.techNode = null; } }catch(e){}
    });
});
// (v14.76: the Ascendants' drone units are deleted from the mod)
Events.on(EventType.WorldLoadEvent, () => {
    try{
        let sp = Vars.state.rules.spawns, n0 = sp.size;
        sp.removeAll(boolf(g => g != null && g.type != null && SET.contains(g.type)));
        if(sp.size != n0) Log.info("[Synapse] retire: removed " + (n0 - sp.size) + " Ascendant spawn groups");
    }catch(e){ Log.err("[Synapse] retire: " + e); }
});
module.exports = {names: NAMES, retired: SET, isRetired: t => t != null && SET.contains(t)};
})();
