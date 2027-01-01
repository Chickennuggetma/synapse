// v23.3: the Titanic Doors of AI teams work by themselves. A door opens when ground units of its own team come near and
// closes behind them, so a base stays shut until its army marches out. Player teams keep opening theirs by hand.
// In the mod's own levels (rule tag "synapse-level") the enemy never gets the unit of its core: from the biggest core that
// would be the Ascendant, which flies straight to the player's core.
const $Vars = Vars, $EventType = EventType, $Log = Log;
(function(){
let DOOR = null, list = [], tick = 0, scan = 0;
const level = () => $Vars.state.rules.tags.containsKey("synapse-level");
Events.on($EventType.ContentInitEvent, () => { DOOR = $Vars.content.block("synapse-titanic-door"); });
Events.on($EventType.WorldLoadEvent, () => { list = []; seen = {}; scan = 0; tick = 0; if(DOOR != null) DOOR.teamPassable = false; });
function ai(t){ return t != Team.derelict && t.data().players.size == 0 && (t == $Vars.state.rules.waveTeam || t.isAI()) && !$Vars.state.rules.editor; }
function look(){
    list = [];
    $Vars.state.teams.present.each(cons($f4));
    if(list.length > 0 && !DOOR.teamPassable) path(true);     // the game's path finder takes a closed door for a wall: with this it plans the way through
}
function path(on){
    DOOR.teamPassable = on;
    list.forEach($f5);
}
function coreUnits(){
    $Vars.state.teams.present.each(cons($f6));
    gone.forEach($f7); gone = [];
}
// the belts into the core drag the smallest soldiers along for ever: whoever does not get away is set down a little further on its way
let seen = {};
function stuck(u){
    let c = u.closestCore(), k = u.id, o = seen[k]; if(c == null || !u.within(c, c.block.size * 4 + 90)){ delete seen[k]; return; }
    if(o === undefined || Math.abs(o[0] - u.x) + Math.abs(o[1] - u.y) > 24){ seen[k] = [u.x, u.y]; return; }
    delete seen[k]; let PF = Packages.mindustry.ai.Pathfinder, f = $Vars.pathfinder.getField(u.team, PF.costGround, PF.fieldCore), t = u.tileOn(); if(t == null) return;
    for(let i = 0; i < 22; i++){ let n = $Vars.pathfinder.getTargetTile(t, f); if(n == null || n == t) break; t = n; }
    if(!t.solid()) u.set(t.worldx(), t.worldy());
}
let gone = [];
/** the campaign gives every sector to the Crux and sets its own rules when one is loaded: a level keeps the enemy and the strength it was built with (tags "synapse-foe" = team id,
 *  "synapse-tough" = health, damage and unit factory speed of the enemy) */
function own(){
    if(!level() || $Vars.net.client() || $Vars.state.rules.editor) return; let r = $Vars.state.rules, f = r.tags.get("synapse-foe"), q = r.tags.get("synapse-tough");
    if(f != null){ let t = Team.get(parseInt(f)); if(r.waveTeam != t && t.cores().size > 0){ r.waveTeam = t; r.attackMode = true; r.waves = r.waveTimer = true; r.winWave = 0; if(r.sector != null){ r.sector.info.attack = true; r.sector.info.waves = true; r.sector.info.winWave = 0; } } }
    if(q != null){ let k = String(q).split("_").map(parseFloat), t = r.teams.get(r.waveTeam); t.blockHealthMultiplier = k[0]; t.blockDamageMultiplier = k[1]; t.unitBuildSpeedMultiplier = k[2]; }
}
Events.on($EventType.WorldLoadEvent, () => { $t1(); });
Events.on($EventType.PlayEvent, () => { $t2(); });
Events.run(Trigger.update, () => {
    if(DOOR == null || !$Vars.state.isPlaying() || $Vars.net.client() || (tick += Time.delta) < 12) return;
    tick = 0;
    $t3();
});
module.exports = {doors: () => list, look: look};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] level: " + e); } }
function $b1(){ own(); }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] level: " + e); } }
function $b2(){ own(); }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] gates: " + e); } }
function $b3(){
        if(--scan <= 0){ scan = 25; look(); if(level()){ own(); coreUnits(); } }
        for(let i = 0; i < list.length; i++){
            let b = list[i]; if(!b.isValid()) continue;
            let want = Units.any(b.x - 128, b.y - 128, 256, 256, boolf($c8(b)));
            if(want != b.open) b.configureAny(new java.lang.Boolean(want));
        }
    }
function $f4(d){ if(ai(d.team)) d.getBuildings(DOOR).each(cons($f9)); }
function $f5(b){ return (b.tile.getLinkedTiles(cons($f10))); }
function $f6(d){
        if(!ai(d.team)) return;
        $Vars.state.rules.teams.get(d.team).aiCoreSpawn = false;
        d.units.each(cons($f11));
    }
function $f7(u){ return (u.remove()); }
function $c8(b){ return u => u.team == b.team && u.isGrounded() && !u.type.allowLegStep; }
function $f9(b){ return (list.push(b)); }
function $f10(t){ return ($Vars.pathfinder.updateTile(t)); }
function $f11(u){ if(u.spawnedByCore || u.type.name == "synapse-ascendant") gone.push(u); else if(u.isGrounded() && u.hitSize < 14 && !u.type.allowLegStep) stuck(u); }
})();
