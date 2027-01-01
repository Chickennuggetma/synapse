// v7.8: optional automatic neural command. Setting "New friendly units" (Synapse settings): Off / Neural Sentinel /
// Neural Vanguard. Every unit a factory, reconstructor or assembler makes for a player's team then starts under that
// command (it can still be given any other command afterwards). Applied again shortly after creation, because unit
// factories set their own selected command when the unit rolls out.
const $Vars = Vars, $Time = Time;
const KEY = "synapse-autocommand";
let seen = new IntSet(), primed = false, tick = 0;
let sentinel = require("neural_command"), vanguard = require("neural_vanguard"), guard = require("guard");   // v14.1: mode 3 = Neural Guard

function friendly(team){
    if(team == null || team == $Vars.state.rules.waveTeam) return false;
    if(!$Vars.headless && $Vars.player != null) return team == $Vars.player.team();
    return team == $Vars.state.rules.defaultTeam || Groups.player.contains(boolf($c2(team)));
}
function apply(u){
    return $t1(u);
}
Events.on(EventType.UnitCreateEvent, e => {
    if($Vars.net.client()) return;
    let u = e.unit;
    // v15.00: a factory / reconstructor that was given its own command keeps it - the setting only fills in unset ones
    let sp = e.spawner, set = null;
    if(sp != null){ try{ set = sp.command; }catch(x){ set = null; } }
    if(set != null){ if(u != null) seen.add(u.id); return; }
    apply(u);
    $Time.run(30, $c3(u));
    $Time.run(120, $c4(u));
});
// v7.9.2: units made by other units (brood eggs, drop pods, crawler splits, spawn abilities) are created with
// type.spawn(), which fires no UnitCreateEvent. A light scan every 20 ticks catches any friendly unit not seen before.
// Units already on the map when a save loads are marked seen, so loading never overrides commands you gave.
Events.on(EventType.WorldLoadEvent, () => { seen.clear(); primed = false; tick = 0; });
Events.run(Trigger.update, () => {
    if($Vars.net.client() || !$Vars.state.isPlaying() || ++tick % 20 != 0) return;
    let mode = Core.settings.getInt(KEY, 0);
    let teams = $Vars.state.teams.present;
    for(let i = 0; i < teams.size; i++){
        let data = teams.get(i);
        if(!primed || mode == 0 || !friendly(data.team)){
            for(let j = 0; j < data.units.size; j++) seen.add(data.units.get(j).id);
            continue;
        }
        let units = data.units;
        for(let j = 0; j < units.size; j++){
            let u = units.get(j);
            if(!seen.add(u.id) || u.isPlayer()) continue;
            apply(u);
            $Time.run(30, $c5(u));
        }
    }
    primed = true;
});
module.exports = {key: KEY, apply: apply};
function $t1(u){ try{ return $b1(u); }catch(e){ Log.err("[Synapse] auto command: " + e); } }
function $b1(u){
        let mode = Core.settings.getInt(KEY, 0);
        if(mode == 0 || u == null || u.dead || !friendly(u.team)) return;
        if(u.type.weapons.isEmpty()) return;      // v8.9: support-only units (Medic line) keep their own orders
        let ai = u.controller();
        if(!(ai instanceof CommandAI)) return;
        if(mode == 3){                    // Neural Guard: an ordinary move command plus the Guard stance
            let st = guard.stance();
            if(st == null || !u.type.stances.contains(st) || ai.hasStance(st)) return;
            if(ai.command != UnitCommand.moveCommand && u.type.commands.contains(UnitCommand.moveCommand)) ai.command = UnitCommand.moveCommand;
            ai.setStance(st);
            return;
        }
        let cmd = mode == 1 ? sentinel.command() : vanguard.command();
        if(cmd == null || !u.type.commands.contains(cmd)) return;
        if(ai.command == cmd) return;
        ai.command = cmd;               // same as CommandAI.command(cmd) (Rhino resolves the name to the field)
    }
function $c2(team){ return p => p.team() == team; }
function $c3(u){ return () => apply(u); }
function $c4(u){ return () => apply(u); }
function $c5(u){ return () => apply(u); }
