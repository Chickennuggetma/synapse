// v6.4: War of the Spar. On a map tagged "synapse.sparwar" (e.g. "13,14,15,16;sharded") the listed Spar teams fight
// each other and the protected team (the player's) only watches: it is invincible (its units and buildings take no
// damage) and untargetable (no AI, turret, Spar colony or neural network picks it as a target, bullets pass through
// its units). The rule is only active on such a map; every flag is put back when another map loads.
const $Vars = Vars, $Team = Team;
let prot = null;
let saved = null;          // [object, field, value] to restore

function protectedTeam(){ return prot; }
function isProtected(t){ return prot != null && t != null && (t == prot || t.team == prot); }

function setFlag(o, field, v){ saved.push([o, field, o[field]]); o[field] = v; }
function restore(){
    if(saved != null) for(let i = saved.length - 1; i >= 0; i--){ let s = saved[i]; s[0][s[1]] = s[2]; }
    saved = null; prot = null;
}

Events.on(EventType.WorldLoadEvent, () => {
    return $t1();
});

// belt and braces: whatever still reaches the protected team is healed straight away
let healT = 0;
Events.run(Trigger.update, () => {
    if(prot == null || !$Vars.state.isPlaying() || $Vars.net.client()) return;
    if((healT += Time.delta) < 20) return;
    healT = 0;
    prot.data().units.each(cons($f2));
    prot.data().buildings.each(cons($f3));
});

module.exports = {team: protectedTeam, isProtected: isProtected};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] sparwar: " + e); } }
function $b1(){
        restore();
        let tag = $Vars.state.rules.tags.get("synapse.sparwar", "");
        if(tag == "") return;
        let pname = tag.indexOf(";") >= 0 ? tag.substring(tag.indexOf(";") + 1).trim() : "sharded";
        for(let i = 0; i < $Team.all.length; i++) if($Team.all[i].name == pname) prot = $Team.all[i];
        if(prot == null) prot = $Team.sharded;
        saved = [];
        let spar = require("spar");
        // nothing that isn't Spar can be targeted or hit on this map (only the protected team has such things here)
        $Vars.content.units().each(cons($f4));
        $Vars.content.blocks().each(cons($f5));
        let r = $Vars.state.rules.teams.get(prot);
        setFlag(r, "unitHealthMultiplier", 1e9);
        setFlag(r, "blockHealthMultiplier", 1e9);
        Log.info("[Synapse] War of the Spar: " + prot.name + " is protected (invincible, untargetable)");
    }
function $f2(u){ if(u.health < u.maxHealth) u.health = u.maxHealth; u.clearStatuses(); }
function $f3(b){ if(b.health < b.maxHealth) b.health = b.maxHealth; }
function $f4(t){ if(t.name.indexOf("synapse-spar-") != 0){ setFlag(t, "targetable", false); setFlag(t, "hittable", false); } }
function $f5(b){ if(b.name.indexOf("synapse-spar-") != 0) setFlag(b, "targetable", false); }
