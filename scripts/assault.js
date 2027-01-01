const $Log = Log, $Vars = Vars;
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
}catch(e){ $Log.err("[Synapse] assault stance: " + e); }

Events.on(EventType.ContentInitEvent, () => {
    if(ASSAULT == null) return;
    // make sure the incompatibility bits exist even if the stances were initialised before this script ran
    $t1();
    let n = 0;
    $Vars.content.units().each(cons(t => {
        if(t.stances == null || t.stances.isEmpty() || t.weapons.isEmpty() || t.stances.contains(ASSAULT)) return;
        if(!t.weapons.contains(boolf($f3))) return;
        t.stances.add(ASSAULT); n++;
    }));
    $Log.info("[Synapse] Assault stance on " + n + " unit types");
});

function foeCore(u){
    let best = null, bd = 1e12;
    $Vars.state.teams.active.each(cons(td => {
        if(td.team == u.team || !u.team.isEnemy(td.team)) return;
        td.cores.each(cons(c => { let d = u.dst2(c); if(d < bd){ bd = d; best = c; } }));
    }));
    return best;
}

let acc = 0;
Events.run(Trigger.update, () => {
    if(ASSAULT == null || !$Vars.state.isPlaying() || $Vars.net.client() || (acc += Time.delta) < 20) return;
    acc = 0;
    $t2();
});

module.exports = {stance: () => ASSAULT};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){
        ASSAULT.incompatibleStances.each(cons($f4));
    }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] assault: " + e); } }
function $b2(){
        vis.all($f5);
    }
function $f3(w){ return (w.bullet != null && w.bullet.damage + w.bullet.splashDamage > 0 || w.bullet.spawnUnit != null); }
function $f4(s){ ASSAULT.incompatibleStanceBits.set(s.id); s.incompatibleStanceBits.set(ASSAULT.id); }
function $f5(u){
            let ai = u.controller();
            if(!(ai instanceof CommandAI) || !ai.hasStance(ASSAULT) || u.dead) return;
            let cur = ai.attackTarget;
            if(cur != null && cur.isValid() && !(cur instanceof Healthc && cur.dead)){
                // keep the current target unless something enemy is much closer
                if(Mathf.chance(0.15)){
                    let near = Units.closestTarget(u.team, u.x, u.y, u.type.maxRange * 1.5, $c6(u), $c7(u));
                    if(near != null && near != cur && u.dst(near) < u.dst(cur) * 0.5) ai.commandTarget(near);
                }
                return;
            }
            let t = Units.closestTarget(u.team, u.x, u.y, 1e5, $c8(u), $c9(u));
            if(t == null) t = foeCore(u);
            if(t != null) ai.commandTarget(t);
        }
function $c6(u){ return e => !e.dead && u.checkTarget(e.isFlying(), e.isGrounded()); }
function $c7(u){ return b => u.type.targetGround; }
function $c8(u){ return e => !e.dead && u.checkTarget(e.isFlying(), e.isGrounded()); }
function $c9(u){ return b => u.type.targetGround; }
