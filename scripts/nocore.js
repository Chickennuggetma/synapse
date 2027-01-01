// v14.78: maps with no cores (Proving Grounds, or any map without a single core). The game refuses a map whose player
// team has no core ("no spawn") and ends the game when the last player core is gone, so:
//  * while such a map loads, a temporary Core: Shard is put down for the player team (the load check passes), and a few
//    frames into the game it is taken away again, with rules.canGameOver switched off first;
//  * every player whose team has no core gets an invincible flying builder (a Mega: builds anywhere in sandbox, carries
//    units and blocks) and gets a new one if it is ever lost.
// Maps opt in with the rules tag "synapse-nocore" = "x,y" (where the builder appears); a map with no cores at all also
// counts (the builder then appears in the middle).
// v18.6 (user: "the core does not spawn ... the player is despawned ... when you die in a multiplayer game, I want it like that, where you can just pan the camera around"): maps with
// the rules tag "synapse-arena" (the Unit Arena) give nobody a builder. The player stays without a unit, and the game itself then lets the camera roam (move keys, dragging, zoom).
// The temporary core is gone before the first frame is drawn. Somebody who takes over a unit (the sandbox's "Become", or controlling one) keeps it until it dies or Respawn is pressed.
const $Vars = Vars, $Blocks = Blocks, $Team = Team, $Math = Math, $Groups = Groups, $StatusEffects = StatusEffects, $Log = Log;
(function(){
const UNIT = "mega";
const ghosts = () => $Vars.state.rules.tags.containsKey("synapse-arena");
let active = false, spawnX = 0, spawnY = 0, temp = null, frames = 0, mine = {}, last = {};

function open3(x, y){
    for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){
        let t = $Vars.world.tile(x + dx, y + dy);
        if(t == null || t.build != null || t.floor().isDeep() || (t.block() != $Blocks.air && !t.block().breakable && !t.block().alwaysReplace)) return false;
    }
    return true;
}
Events.on(EventType.WorldLoadEvent, () => {
    let was = temp; if(was != null && was.tiles === $Vars.world.tiles && $Vars.world.build(was.x, was.y) != null && active){ frames = 0; return; }      // v18.0: the same world announced twice: the temporary core still has to go
    active = false; temp = null; frames = 0; mine = {}; last = {};
    return $t1();
});

/** the load check is over: take the core away */
function lift(){
    $Vars.state.rules.canGameOver = false; if(temp == null) return;
    let t = $Vars.world.tile(temp.x, temp.y);
    if(t != null && t.build != null && t.block() == $Blocks.coreShard) t.setNet($Blocks.air, $Team.derelict, 0);
    temp.keep.forEach($f4);
    temp = null;
}
/** v18.7 (user: "the sharded core still spawns"): games saved by older versions hold the temporary core, and it came back with them. An arena loses every core it is loaded with;
 *  one that somebody puts down later on purpose may stay, except in the middle where the temporary one goes */
let gone = 0;
function strip(all){
    let l = []; $Vars.state.teams.getActive().each(cons($c5(l)));
    let m = $Vars.world.build($Math.floor($Vars.world.width() / 2), $Math.floor($Vars.world.height() / 2)); if(m != null && m.block instanceof CoreBlock && l.indexOf(m) < 0) l.push(m);
    l.forEach($c6(all));
}
Events.on(EventType.PlayEvent, () => { $t2(); });
/** the arena: whoever got a unit from a core, or an old save's builder, is set free */
function free(){
    if(frames <= 60){ let l = []; $Groups.unit.each(cons($c7(l))); l.forEach($f8); }
    $Groups.player.each(cons($f9));
}
function builderFor(p){
    let type = $Vars.content.unit(UNIT); if(type == null) return;
    let l = last[p.id], x = l != null ? l[0] : spawnX * 8, y = l != null ? l[1] : spawnY * 8;
    let u = type.spawn(p.team(), x, y);
    u.apply($StatusEffects.invincible, 60 * 60 * 24);
    mine[u.id] = true;
    p.unit(u);
}
Core.app.addListener(extend(ApplicationListener, {update(){
    return $t3();
}}));
module.exports = {ghosts: ghosts, active: () => active, temp: () => temp, gone: () => gone};
function $t1(){ try{ return $b1(); }catch(e){ $Log.err("[Synapse] nocore load: " + e); } }
function $b1(){
        if($Vars.state.isEditor() || $Vars.state.rules.editor) return;
        if(ghosts()){ active = true; frames = 0; }                       // v18.7: an arena never has a core, also not one that an old save brings along
        let r = $Vars.state.rules, tag = r.tags.get("synapse-nocore"), anyCore = false;
        $Vars.state.teams.getActive().each(cons(d => { if(d.cores.size > 0) anyCore = true; }));
        if(tag == null && anyCore) return;
        if(r.defaultTeam.cores().size > 0) return;                       // the player team has a core: nothing to do
        let ride = r.tags.get("synapse-vehicles"); if(ride != null){ let q = JSON.parse(String(ride)); for(let k in q) if(q[k].home == r.defaultTeam.id) return; }      // v17.5: its core is on a vehicle, which comes back in a moment
        active = true;
        let p = tag != null ? String(tag).split(",") : [];
        spawnX = p.length == 2 ? parseInt(p[0]) : $Math.floor($Vars.world.width() / 2);
        spawnY = p.length == 2 ? parseInt(p[1]) : $Math.floor($Vars.world.height() / 2);
        // the temporary core: the nearest open 3x3 spot to the builder's spawn
        for(let rad = 0; rad < 60 && temp == null; rad++) for(let a = 0; a < $Math.max(1, rad * 8) && temp == null; a++){
            let x = $Math.round(spawnX + $Math.cos(a / $Math.max(1, rad * 8) * $Math.PI * 2) * rad), y = $Math.round(spawnY + $Math.sin(a / $Math.max(1, rad * 8) * $Math.PI * 2) * rad);
            if(!open3(x, y)) continue;
            let keep = [];
            for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){ let t = $Vars.world.tile(x + dx, y + dy); keep.push([x + dx, y + dy, t.block()]); }
            let t = $Vars.world.tile(x, y);
            t.setBlock($Blocks.coreShard, r.defaultTeam, 0);
            if(t.build != null && !$Vars.state.teams.cores(r.defaultTeam).contains(t.build)) $Vars.state.teams.registerCore(t.build);
            temp = {x: x, y: y, keep: keep, team: r.defaultTeam, tiles: $Vars.world.tiles}; $Log.info("[Synapse] nocore: temporary core at " + x + "," + y);
        }
    }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] nocore play: " + e); } }
function $b2(){ if(active && ghosts()){ lift(); strip(true); } }
function $t3(){ try{ return $b3(); }catch(e){ $Log.err("[Synapse] nocore: " + e); } }
function $b3(){
        if(!active || !$Vars.state.isGame()) return;
        frames++;
        if(temp != null && (frames >= 12 || ghosts())) lift();
        if(ghosts()){ if(!$Vars.headless && $Vars.player.dead()) $Vars.control.input.controlledType = null; if(!$Vars.net.client() && (frames < 5 || frames % 20 == 0)){ strip(frames < 90); if($Vars.state.rules.canGameOver) $Vars.state.rules.canGameOver = false; free(); } return; }
        if($Vars.net.client() || frames % 20 != 0) return;
        if($Vars.state.rules.canGameOver) $Vars.state.rules.canGameOver = false;
        if($Vars.state.rules.tags.containsKey("synapse-rogue")) return;    // v14.94: Evolution mode puts the player in a Proteus itself
        $Groups.player.each(cons($f10));
    }
function $f4(k){ if(k[2] != $Blocks.air){ let u = $Vars.world.tile(k[0], k[1]); if(u != null && u.block() == $Blocks.air) u.setNet(k[2], $Team.derelict, 0); } }
function $c5(l){ return d => { d.cores.each(cons($c11(l))); }; }
function $c6(all){ return c => { if(!all && !(c.block == $Blocks.coreShard && Mathf.dst(c.tile.x, c.tile.y, $Vars.world.width() / 2, $Vars.world.height() / 2) < 4)) return; if(c.tile != null && c.tile.build == c){ c.tile.setNet($Blocks.air, $Team.derelict, 0); gone++; } }; }
function $c7(l){ return u => { if(u.spawnedByCore || u.type.name == UNIT && u.team == $Vars.state.rules.defaultTeam && u.getDuration($StatusEffects.invincible) > 60 * 60) l.push(u); }; }
function $f8(u){ return (u.remove()); }
function $f9(p){ let u = p.unit(); if(p.team().cores().size > 0 || u == null || !u.spawnedByCore) return; p.clearUnit(); u.remove(); }
function $f10(p){
            if(p.team().cores().size > 0) return;
            let u = p.unit();
            if(p.dead() || u == null || !u.isValid()){ builderFor(p); return; }
            if(mine[u.id] == null && u.spawnedByCore){ last[p.id] = [u.x, u.y]; builderFor(p); return; }   // swap the core's Alpha
            last[p.id] = [u.x, u.y];
            if(mine[u.id] != null) u.apply($StatusEffects.invincible, 60 * 60 * 24);
        }
function $c11(l){ return c => { l.push(c); }; }
})();
