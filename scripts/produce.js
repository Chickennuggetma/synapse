const $Log = Log, $Vars = Vars, $Angles = Angles;
const vis = require("vis");    // v15.08 tools/visify.py
// v9.11: "Produce" unit stance, for every unit with a weapon that makes units (drone pods, missile and warhead
// launchers - those missiles are units - and the Broodmother's egg launcher, which hatches crawlers).
// A unit set to Produce stays where it is (move orders are dropped) and fires those weapons over and over at their
// normal reload, whether or not anything is in range: at the nearest enemy in the weapon's range if there is one,
// otherwise straight ahead. Its other weapons keep working as usual.
// Incompatible with Assault, Patrol, Pursue Target and Ram.
let PRODUCE = null;
const SCRIPTED = ["synapse-broodmother-eggs"];       // weapons whose bullets turn into units through scripts
try{
    PRODUCE = new UnitStance("produce", "units", null);
    [UnitStance.patrol, UnitStance.pursueTarget, UnitStance.ram].forEach(s => {
        if(s == null) return;
        PRODUCE.incompatibleStances.add(s); s.incompatibleStances.add(PRODUCE);
    });
}catch(e){ $Log.err("[Synapse] produce stance: " + e); }

function makesUnits(b, depth){
    if(b == null || depth > 3) return false;
    return b.spawnUnit != null || makesUnits(b.fragBullet, depth + 1);
}
function spawner(w){ return w != null && w.bullet != null && (makesUnits(w.bullet, 0) || SCRIPTED.indexOf(w.name) >= 0); }

Events.on(EventType.ContentInitEvent, () => {
    if(PRODUCE == null) return;
    $t1();
    let n = 0;
    $Vars.content.units().each(cons(t => {
        if(t.stances == null || t.stances.isEmpty() || t.stances.contains(PRODUCE)) return;
        if(!t.weapons.contains(boolf($f3))) return;
        t.stances.add(PRODUCE); n++;
    }));
    $Log.info("[Synapse] Produce stance on " + n + " unit types");
});

let timers = new java.util.WeakHashMap();     // mount -> ticks since its last scripted shot
let v = new Vec2();

function fire(u, m){
    let w = m.weapon;
    let rot = u.rotation - 90;
    let mx = u.x + $Angles.trnsx(rot, w.x, w.y), my = u.y + $Angles.trnsy(rot, w.x, w.y);
    let range = w.bullet.range > 0 ? w.bullet.range : w.range();
    let t = Units.closestTarget(u.team, mx, my, range, $c4(u), $c5(u));
    let ang = t != null ? $Angles.angle(mx, my, t.x, t.y) : (w.rotate ? rot + m.rotation + 90 : u.rotation + w.baseRotation);
    let wr = ang - 90;
    let bx = mx + $Angles.trnsx(wr, w.shootX, w.shootY), by = my + $Angles.trnsy(wr, w.shootX, w.shootY);
    let shots = w.shoot != null ? Math.max(1, w.shoot.shots) : 1, delay = w.shoot != null ? w.shoot.shotDelay : 0;
    for(let i = 0; i < shots; i++){
        let go = $c6(u, w, bx, by, ang, shots, i);
        if(i == 0 || delay <= 0) go(); else Time.run(i * delay, go);
    }
    m.recoil = 1; m.heat = 1; m.reload = w.reload;   // the weapon's own firing waits out the same reload
    if(t != null && w.rotate) m.rotation = $Angles.angleDist(ang, u.rotation) < w.rotationLimit / 2 ? ang - u.rotation : m.rotation;
}

Events.run(Trigger.update, () => {
    if(PRODUCE == null || !$Vars.state.isPlaying() || $Vars.net.client()) return;
    $t2();
});

module.exports = {stance: () => PRODUCE};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] produce stance bits: " + e); } }
function $b1(){
        let A = require("assault").stance();
        if(A != null){ PRODUCE.incompatibleStances.add(A); A.incompatibleStances.add(PRODUCE); }
        PRODUCE.incompatibleStances.each(cons($f7));
    }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] produce: " + e); } }
function $b2(){
        let dt = Time.delta;
        vis.all($c8(dt));
    }
function $f3(w){ return (spawner(w)); }
function $c4(u){ return e => !e.dead && u.checkTarget(e.isFlying(), e.isGrounded()); }
function $c5(u){ return b => u.type.targetGround; }
function $c6(u, w, bx, by, ang, shots, i){ return () => {
            if(u.dead || !u.isAdded()) return;
            w.bullet.create(u, u.team, bx, by, ang + Mathf.range(w.inaccuracy) + (shots > 1 ? (i - (shots - 1) / 2) * 4 : 0));
            w.bullet.shootEffect.at(bx, by, ang, w.bullet.hitColor);
            w.bullet.smokeEffect.at(bx, by, ang, w.bullet.hitColor);
            if(w.shootSound != null) w.shootSound.at(bx, by, Mathf.random(w.soundPitchMin, w.soundPitchMax), w.shootSoundVolume);
        }; }
function $f7(s){ PRODUCE.incompatibleStanceBits.set(s.id); s.incompatibleStanceBits.set(PRODUCE.id); }
function $c8(dt){ return u => {
            let ai = u.controller();
            if(!(ai instanceof CommandAI) || !ai.hasStance(PRODUCE) || u.dead) return;
            // hold still
            ai.targetPos = null; ai.attackTarget = null;
            u.vel.setZero();
            for(let i = 0; i < u.mounts.length; i++){
                let m = u.mounts[i];
                if(!spawner(m.weapon)) continue;
                let k = (timers.get(m) || 0) + dt * u.reloadMultiplier;
                if(k >= m.weapon.reload){ k = 0; fire(u, m); }
                timers.put(m, k);
            }
        }; }
