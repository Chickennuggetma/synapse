// v9.6: bosses in every map's waves, the same way Gulpo joins on wave 1000 (gulpo.js). From wave 100 a boss comes
// every 100 waves, rotating through the Warmonger, the Harbinger and the Amalgam; which one comes first depends on the map.
// Each arrives once (pinned to the first enemy spawn point) as a Guardian. Re-checked now and then, because other
// scripts and servers can replace the spawn list after the world loads.
const $EventType = EventType, $Vars = Vars;
const POOL = ["synapse-warmonger", "synapse-harbinger", "synapse-amalgam", "synapse-worldforge", "synapse-warhammer", "synapse-paragrim", "synapse-ice-mage", "synapse-radiance", "synapse-burning-god", "synapse-apache"];   // v9.8: the Amalgam joins the rotation
let types = [];
Events.on($EventType.ContentInitEvent, () => { POOL.forEach($f2); });

function ensure(){
    return $t1();
}
Events.on($EventType.WorldLoadEvent, () => ensure());
Events.on($EventType.PlayEvent, () => ensure());
let acc = 0;
Events.run(Trigger.update, () => { if((acc += Time.delta) > 600){ acc = 0; if($Vars.state.isPlaying()) ensure(); } });
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] boss waves: " + e); } }
function $b1(){
        if(types.length == 0 || $Vars.net.client() || !$Vars.state.rules.waves) return;
        let sp = $Vars.state.rules.spawns, has = false;
        sp.each(cons(g => { if(types.indexOf(g.type) >= 0) has = true; }));
        if(has) return;
        let spawns = $Vars.spawner.getSpawns();
        let first = Math.abs($Vars.state.map.name().length * 31 + $Vars.world.width()) % types.length;
        for(let k = 0; k < types.length; k++){
            let g = new SpawnGroup(types[(first + k) % types.length]);
            g.begin = 99 + k * 100; g.spacing = types.length * 100; g.end = 99999; g.unitAmount = 1; g.unitScaling = 99999;
            g.effect = StatusEffects.boss;
            if(spawns.size > 0) g.spawn = spawns.first().pos();
            sp.add(g);
        }
    }
function $f2(n){ let t = $Vars.content.unit(n); if(t != null) types.push(t); }
