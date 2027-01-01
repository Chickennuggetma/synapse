const $Color = Color, $Vars = Vars, $Log = Log, $Angles = Angles, $Time = Time, $Fx = Fx, $Mathf = Mathf, $Draw = Draw, $Layer = Layer, $Lines = Lines;
let vis = require("vis");
let kit = require("kit");
// v4.4: attacker-boat mechanics.
//  * Kraken Javelins stick into the unit they hit and grind at it for a few seconds (small spinning grinders pummel it).
//  * Kraken's forward shield deflects enemy missiles: missile bullets bounce back, missile units are destroyed on it.
//  (Tiamat's harpoon lives in harpoon.js since v4.6.)
const JAV_TIME = 60 * 5, JAV_TICK = 12, JAV_DMG = 70, JAV_MAX = 6;
const SHIELD_ARC = 55, PULL_SPEED = 5, PULL_TIMEOUT = 60 * 8, SHRED_TIME = 60 * 5, SHRED_TICK = 6;
let JAV = null, KRAKEN = null;
let jav = [];         // {u, ang, dist, t, tick, team}
let R = {};
let reg = n => R[n] || (R[n] = Core.atlas.find("synapse-" + n));
const CHAIN_D = $Color.valueOf("4a4b53"), CHAIN_L = $Color.valueOf("989aa4"), SHIELD = $Color.valueOf("ffd37f"), OIL = $Color.valueOf("1c1a20");

Events.on(EventType.ContentInitEvent, () => {
    $t1();
});

require("kit").onDamageF("naval", {bullet: bt => JAV != null && bt == JAV}, e => {
    return $t2(e);
});

let tmp = new Vec2(), tmp2 = new Vec2();
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t3();
});

function isMissile(t){
    return t instanceof MissileBulletType || t.homingPower > 0.001 || (t.spawnUnit != null && t.spawnUnit instanceof MissileUnitType);
}

Events.run(Trigger.draw, () => {
    $t4();
});

module.exports = {jav: () => jav};
function $t1(){ try{ $b1(); }catch(e){
        $Log.err("[Synapse] naval init: " + e);
    } }
function $b1(){
        KRAKEN = $Vars.content.unit("synapse-kraken");
        if(KRAKEN != null) KRAKEN.weapons.each(cons($f5));
    }
function $t2(e){ try{ return $b2(e); }catch(err){
        $Log.err("[Synapse] naval hit: " + err);
    } }
function $b2(e){
        let b = e.bullet, u = e.unit;
        if(b == null || u == null || u.dead || $Vars.net.client()) return;
        if(JAV != null && b.type == JAV){
            let n = 0;
            for(let i = 0; i < jav.length; i++) if(jav[i].u == u) n++;
            if(n >= JAV_MAX) return;
            let ang = $Angles.angle(u.x, u.y, b.x, b.y) - u.rotation;
            jav.push({u: u, ang: ang, dist: Math.min(u.dst(b), u.hitSize * 0.42), t: JAV_TIME, tick: 0, team: b.team});
                }
    }
function $t3(){ try{ $b3(); }catch(err){
        $Log.err("[Synapse] naval update: " + err);
    } }
function $b3(){
        // javelins
        for(let i = jav.length - 1; i >= 0; i--){
            let j = jav[i];
            j.t -= $Time.delta;
            if(j.u == null || j.u.dead || !j.u.isAdded() || j.t <= 0){ jav.splice(i, 1); continue; }
            if((j.tick += $Time.delta) >= JAV_TICK){
                j.tick = 0;
                if(!$Vars.net.client()) j.u.damagePierce((JAV_DMG) * 0.95 /*v86*/);
                tmp.trns(j.u.rotation + j.ang, j.dist).add(j.u.x, j.u.y);
                $Fx.hitBulletSmall.at(tmp.x, tmp.y, j.u.rotation + j.ang);
                if((j.snd = (j.snd || 0) + 1) % 4 == 1) kit.sound("javelin-grind").at(tmp.x, tmp.y, $Mathf.random(0.9, 1.2), 0.7);
            }
        }
        // kraken shields
        if(KRAKEN != null){
            vis.ofType(KRAKEN, $f6);
        }
    }
function $t4(){ try{ $b4(); }catch(err){
        $Log.err("[Synapse] naval draw: " + err);
    } }
function $b4(){
        // javelins and their grinders
        for(let i = 0; i < jav.length; i++){
            let j = jav[i], u = j.u;
            if(u == null || u.dead) continue;
            let a = u.rotation + j.ang;
            tmp.trns(a, j.dist).add(u.x, u.y);
            $Draw.z((u.isFlying() ? $Layer.flyingUnit : $Layer.groundUnit) + 1);
            $Draw.rect(reg("javelin"), tmp.x + $Angles.trnsx(a, 7), tmp.y + $Angles.trnsy(a, 7), 6, 20, a + 90);
            let pump = Math.abs($Mathf.sin($Time.time + i * 13, 2.2, 3.2));     // grinders hammer in and out
            for(let s = -1; s <= 1; s += 2){
                let gx = tmp.x + $Angles.trnsx(a + s * 90, 4) - $Angles.trnsx(a, pump), gy = tmp.y + $Angles.trnsy(a + s * 90, 4) - $Angles.trnsy(a, pump);
                $Draw.rect(reg("javelin-grinder"), gx, gy, 9, 9, $Time.time * 18 * s);
            }
        }
        // kraken shields
        if(KRAKEN != null){
            $Draw.z($Layer.shields + 1);
            vis.ofType(KRAKEN, $f7);
            $Draw.reset();
        }
        $Draw.reset();
    }
function $f5(w){ if(w.name.endsWith("kraken-javelin")) JAV = w.bullet; }
function $f6(k){
                if(k.type != KRAKEN || k.dead) return;
                let rad = k.hitSize * 1.05;
                Groups.bullet.intersect(k.x - rad - 20, k.y - rad - 20, rad * 2 + 40, rad * 2 + 40, cons($c8(k, rad)));
                Units.nearbyEnemies(k.team, k.x, k.y, rad + 16, cons($c9(k, rad)));
            }
function $f7(k){
                if(k.type != KRAKEN || k.dead) return;
                let rad = k.hitSize * 1.05;
                $Lines.stroke(3, SHIELD); $Draw.alpha(0.35 + $Mathf.absin($Time.time, 6, 0.25));
                $Lines.arc(k.x, k.y, rad, SHIELD_ARC * 2 / 360, k.rotation - SHIELD_ARC, 48);
                $Lines.stroke(1.2); $Draw.alpha(0.8);
                $Lines.arc(k.x, k.y, rad + 4, SHIELD_ARC * 2 / 360, k.rotation - SHIELD_ARC, 48);
            }
function $c8(k, rad){ return b => {
                    if(b.team == k.team || !isMissile(b.type)) return;
                    let d = k.dst(b);
                    if(d < rad - 14 || d > rad + 14) return;
                    if(!$Angles.within(k.angleTo(b), k.rotation, SHIELD_ARC)) return;
                    // deflect straight back, now on the Kraken's side
                    b.vel.scl(-1);
                    b.rotation(b.vel.angle());
                    b.team = k.team; b.owner = k;
                    $Fx.absorb.at(b.x, b.y);
                }; }
function $c9(k, rad){ return m => {
                    if(!(m.type instanceof MissileUnitType)) return;
                    let d = k.dst(m);
                    if(d < rad - 16 || !$Angles.within(k.angleTo(m), k.rotation, SHIELD_ARC)) return;
                    $Fx.absorb.at(m.x, m.y); $Fx.shieldBreak.at(m.x, m.y, 6, SHIELD);
                    if(!$Vars.net.client()) m.remove();
                }; }
