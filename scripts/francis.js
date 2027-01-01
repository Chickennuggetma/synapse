// v14.42: Purple Francis (boss; tools/gen_v158.py writes his art and json). His Long Scream plays sounds/francis-scream.ogg
// (the clip the user supplied, ~4 s) every time it fires; the scream's reload (330 ticks) is longer than the clip.
const $EventType = EventType, $Vars = Vars;
(function(){
let scream = null;
Events.on($EventType.ClientLoadEvent, () => {
    return $t1();
});
// v14.45: the second joke boss (after Gulpo, wave 1000): he cannot be built - not in the Boss Warp Gate, not in the
// boss-wave rotation - and arrives once on wave 1500 of every map, pinned to the first enemy spawn.
let type = null;
Events.on($EventType.ContentInitEvent, () => { type = $Vars.content.unit("synapse-purple-francis"); });
function ensure(){
    return $t2();
}
Events.on($EventType.WorldLoadEvent, () => ensure());
Events.on($EventType.PlayEvent, () => ensure());
let acc = 0;
Events.run(Trigger.update, () => { if((acc += Time.delta) > 600){ acc = 0; if($Vars.state.isPlaying()) ensure(); } });
require("jokes").onBack(ensure);
module.exports = {scream: () => scream, ensure: ensure};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] francis: " + e); } }
function $b1(){
        scream = $Vars.tree.loadSound("francis-scream");
        let t = $Vars.content.unit("synapse-purple-francis");
        if(t == null || scream == null) return;
        t.weapons.each($f3);
    }
function $t2(){ try{ return $b2(); }catch(e){ Log.err("[Synapse] francis waves: " + e); } }
function $b2(){
        if(type == null || $Vars.net.client() || !$Vars.state.rules.waves || !require("jokes").on()) return;
        let sp = $Vars.state.rules.spawns, has = false;
        sp.each(cons(g => { if(g.type == type) has = true; }));
        if(has) return;
        let g = new SpawnGroup(type);
        g.begin = 1499; g.end = 1499; g.unitAmount = 1; g.effect = StatusEffects.boss;
        let spawns = $Vars.spawner.getSpawns(); if(spawns.size > 0) g.spawn = spawns.first().pos();
        sp.add(g);
    }
function $f3(w){ if(w.name.indexOf("scream") >= 0) w.shootSound = scream; }
})();
