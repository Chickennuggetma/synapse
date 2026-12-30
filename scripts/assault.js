const vis = require("vis");    // v15.08 tools/visify.py
// v9.10: "Assault" unit stance. A unit with this stance never sits idle: it keeps hunting. It goes for the nearest
// enemy (any unit it can hit, or a building), however far away; when that one dies it picks the next; when nothing
// is left in sight it marches on the nearest enemy core. It ignores move orders while the stance is on (switch to
// another stance or Cancel Orders to take it back). Works for every unit that has weapons, on the player's side.
// Incompatible with Hold Fire, Hold Position, Patrol, Pursue Target and Ram (picking one switches the other off).
let ASSAULT = null;
try{
    ASSAULT = new UnitStance("assault", "commandAttack", null);
    [UnitStance.holdFire, UnitStance.holdPosition, UnitStance.patrol, UnitStance.pursueTarget, UnitStance.ram].forEach(s => {
        if(s == null) return;
        ASSAULT.incompatibleStances.add(s);
        s.incompatibleStances.add(ASSAULT);
    });
}catch(e){ Log.err("[Synapse] assault stance: " + e); }

Events.on(EventType.ContentInitEvent, () => {
    if(ASSAULT == null) return;
    // make sure the incompatibility bits exist even if the stances were initialised before this script ran
    try{
        ASSAULT.incompatibleStances.each(cons(s => { ASSAULT.incompatibleStanceBits.set(s.id); s.incompatibleStanceBits.set(ASSAULT.id); }));
    }catch(e){}
    let n = 0;
    Vars.content.units().each(cons(t => {
        if(t.stances == null || t.stances.isEmpty() || t.weapons.isEmpty() || t.stances.contains(ASSAULT)) return;
        if(!t.weapons.contains(boolf(w => w.bullet != null && w.bullet.damage + w.bullet.splashDamage > 0 || w.bullet.spawnUnit != null))) return;
        t.stances.add(ASSAULT); n++;
    }));
    Log.info("[Synapse] Assault stance on " + n + " unit types");
});

function foeCore(u){
    let best = null, bd = 1e12;
    Vars.state.teams.active.each(cons(td => {
        if(td.team == u.team || !u.team.isEnemy(td.team)) return;
        td.cores.each(cons(c => { let d = u.dst2(c); if(d < bd){ bd = d; best = c; } }));
    }));
    return best;
}

let acc = 0;
Events.run(Trigger.update, () => {
    if(ASSAULT == null || !Vars.state.isPlaying() || Vars.net.client() || (acc += Time.delta) < 20) return;
    acc = 0;
    try{
        vis.all(u => {
            let ai = u.controller();
            if(!(ai instanceof CommandAI) || !ai.hasStance(ASSAULT) || u.dead) return;
            let cur = ai.attackTarget;
            if(cur != null && cur.isValid() && !(cur instanceof Healthc && cur.dead)){
                // keep the current target unless something enemy is much closer
                if(Mathf.chance(0.15)){
                    let near = Units.closestTarget(u.team, u.x, u.y, u.type.maxRange * 1.5, e => !e.dead && u.checkTarget(e.isFlying(), e.isGrounded()), b => u.type.targetGround);
                    if(near != null && near != cur && u.dst(near) < u.dst(cur) * 0.5) ai.commandTarget(near);
                }
                return;
            }
            let t = Units.closestTarget(u.team, u.x, u.y, 1e5, e => !e.dead && u.checkTarget(e.isFlying(), e.isGrounded()), b => u.type.targetGround);
            if(t == null) t = foeCore(u);
            if(t != null) ai.commandTarget(t);
        });
    }catch(e){ Log.err("[Synapse] assault: " + e); }
});

module.exports = {stance: () => ASSAULT};
