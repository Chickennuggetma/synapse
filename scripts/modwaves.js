// v14.6.1: Synapse units join every map's waves (setting "Synapse units in waves", on by default).
// The game's own wave generator only knows the vanilla units, so tiers 6-10 of the vanilla lines, all ten tiers of the
// Synapse lines and - with the Ascendant tiers addon on - tiers 11-20 are added to the spawn list on world load:
// each tier of each line starts at its wave (tier 1 at wave 2 ... tier 10 at 175, tier 20 at 475), comes every 2-4
// waves (lines are staggered so they don't all arrive together), grows by one unit every 10-30 waves up to a cap, and
// fades out two tiers later. Naval lines only come where the map has a spawn point on water (and spawn there).
// Maps whose spawn list already holds Synapse units are left as they are.
const $EventType = EventType, $Vars = Vars, $Log = Log;
(function(){
const data = require("ascendant-data");
let ON = false; try{ ON = require("ascendants").on; }catch(e){}
const B = [0, 2, 10, 22, 38, 55, 75, 95, 120, 145, 175, 205, 235, 265, 295, 325, 355, 385, 415, 445, 475, 99999, 99999];
require("micro-data");   // read now: event handlers can not load files any more
let lines = [], tiny = [], ours = new ObjectSet();
Events.on($EventType.ContentInitEvent, () => {
    let li = 0;
    for(let line in data.lines){
        let ts = [];
        data.lines[line].forEach($c4(ts));
        lines.push({name: line, idx: li++, types: ts});
    }
    // v23.3: the tiny units (tier 0) lead every line in: one more kind each wave from wave 1 on, gone after wave 45
    tiny = Object.keys(require("micro-data")).map($f5).filter($f6); tiny.forEach($f7);
});

function ensure(){
    return $t1();
}
// v14.43: the setting applies at once - switching it off mid-game takes the Synapse groups (the pattern this script writes)
// out of the current map's waves, switching it on puts them back
function strip(){
    return $t2();
}
let last = null, removed = [];
// v14.87: switching back on put nothing back on maps that also carry their own Synapse groups (ensure() leaves those
// alone) - the groups strip() took out are now restored first
function restore(){
    $t3();
}
Events.run(Trigger.update, () => {
    if(!$Vars.state.isGame() || Time.time % 60 > Time.delta) return;
    let on = Core.settings.getBool("synapse-modwaves", true);
    if(last != null && on != last){ if(on) restore(); else strip(); }
    last = on;
});
Events.on($EventType.WorldLoadEvent, () => { last = null; removed = []; ensure(); });
Events.on($EventType.PlayEvent, () => ensure());

module.exports = {ensure: ensure, strip: strip, lines: lines};
function $t1(){ try{ return $b1(); }catch(e){ $Log.err("[Synapse] mod waves: " + e); } }
function $b1(){
        if(lines.length == 0 || $Vars.net.client() || !$Vars.state.rules.waves || !Core.settings.getBool("synapse-modwaves", true) || $Vars.state.rules.tags.containsKey("synapse-level")) return;   // the mod's own levels bring their own waves
        // v14.17: units added since the spawn list was made (new lines, the Ascendant addon switched on later) join an
        // existing list too - unless the map's Synapse groups were set by hand (not the pattern this script writes)
        let sp = $Vars.state.rules.spawns, present = new ObjectSet(), custom = false;
        sp.each(cons(g => {
            if(!ours.contains(g.type)) return;
            present.add(g.type);
            if(g.unitAmount != 1 || [2, 3, 4].indexOf(g.spacing) < 0 || [10, 6, 3].indexOf(g.max) < 0) custom = true;
        }));
        if(custom) return;
        let water = null;
        $Vars.spawner.getSpawns().each(cons(t => { if(water == null && t.floor().isLiquid) water = t; }));
        let n = 0;
        lines.forEach(l => {
            l.types.forEach((e, k) => {
                if((e.type.naval && water == null) || present.contains(e.type)) return;
                let t = e.tier, g = new SpawnGroup(e.type);
                g.spacing = t <= 5 ? 2 : t <= 10 ? 3 : 4;
                g.begin = B[t] + (l.idx % g.spacing);
                g.end = k == l.types.length - 1 ? 99999 : B[t + 2] + 10;     // the line's top tier keeps coming
                g.unitAmount = 1;
                g.unitScaling = t <= 10 ? 10 + t : 30;
                g.max = t <= 5 ? 10 : t <= 10 ? 6 : 3;
                g.shieldScaling = t * 1.5;
                if(e.type.naval) g.spawn = water.pos();
                sp.add(g); n++;
            });
        });
        tiny.forEach((t, i) => {
            if((t.naval && water == null) || present.contains(t)) return;
            let g = new SpawnGroup(t); g.begin = i; g.end = 45; g.spacing = 4; g.unitAmount = 1; g.unitScaling = 6; g.max = 10;
            if(t.naval) g.spawn = water.pos();
            sp.add(g); n++;
        });
        if(n > 0) $Log.info("[Synapse] waves: " + n + " Synapse spawn groups added");
    }
function $t2(){ try{ return $b2(); }catch(e){ $Log.err("[Synapse] mod waves: " + e); } }
function $b2(){
        if($Vars.net.client() || !$Vars.state.rules.waves || $Vars.state.rules.tags.containsKey("synapse-level")) return;
        let sp = $Vars.state.rules.spawns, n = sp.size;
        let mine = $f8;
        sp.each(cons($c9(mine)));      // v14.87: kept, so switching back on restores exactly these
        sp.removeAll(boolf(mine));
        if(n != sp.size) $Log.info("[Synapse] waves: " + (n - sp.size) + " Synapse spawn groups removed");
    }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] mod waves: " + e); } }
function $b3(){
        if(removed.length > 0 && !$Vars.net.client()){
            let sp = $Vars.state.rules.spawns;
            removed.forEach($c10(sp));
            $Log.info("[Synapse] waves: " + removed.length + " Synapse spawn groups restored");
            removed = [];
        }
        ensure();
    }
function $c4(ts){ return (n, i) => {
            let t = $Vars.content.unit(n), tier = i + 1;
            if(t == null || tier > 10 || n.indexOf("synapse-") != 0) return;   // v14.62: Ascendant tiers retired   // vanilla units are in the game's own waves
            ts.push({type: t, tier: tier}); ours.add(t);
        }; }
function $f5(n){ return ($Vars.content.unit("synapse-" + n)); }
function $f6(t){ return (t != null); }
function $f7(t){ return (ours.add(t)); }
function $f8(g){ return (ours.contains(g.type) && g.unitAmount == 1 && [2, 3, 4].indexOf(g.spacing) >= 0 && [10, 6, 3].indexOf(g.max) >= 0); }
function $c9(mine){ return g => { if(mine(g)) removed.push(g); }; }
function $c10(sp){ return g => sp.add(g); }
})();
