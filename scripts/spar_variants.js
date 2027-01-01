const $EventType = EventType, $Vars = Vars, $Math = Math, $Time = Time, $Fx = Fx, $Units = Units;
let vis = require("vis");
// v6.8: behaviours of six new Spar species.
//  * Spitter: plain acid artillery (no script).
//  * Leaper: every 5 s, springs on a target 8-28 tiles away and lands in a crushing blow.
//  * Siphon: drinks (sparhunt.js).
//  * Thornback: when hurt (at most every 1.2 s), fires bone spines in every direction.
//  * Bloater: bursts when killed, spraying acid and spilling a brood of mites.
//  * Gorger: below half health it flies into a Frenzy and keeps it while wounded.
let war = require("sparwar"), HUNTS = require("sparhunt");
let T = {}, MITE = null, FRENZY = null;
let st = {}, timer = 0, bursts = 0;
const PINK = Color.valueOf("ff4f9a");

Events.on($EventType.ContentInitEvent, () => {
    ["spar-leaper", "spar-siphon", "spar-thornback", "spar-bloater", "spar-gorger"].forEach($f4);
    MITE = $Vars.content.unit("synapse-spar-mite");
    FRENZY = $Vars.content.statusEffect("synapse-spar-frenzy");
});
Events.on($EventType.WorldLoadEvent, () => { st = {}; });
function S(u){ let s = st[u.id]; if(s == null){ s = {cd: 60 + $Math.random() * 200, leap: 0, hurtT: 0}; st[u.id] = s; } return s; }
function isSpar(t){ return t.id >= 13 && t.id <= 16; }

// thornback spines: answer damage with a ring of spines
let thornSet = new ObjectSet();
Events.on($EventType.ContentInitEvent, () => { let t = $Vars.content.unit("synapse-spar-thornback"); if(t != null) thornSet.add(t); });
require("kit").onDamageF("spar_variants", {units: thornSet}, e => {
    return $t1(e);
});

// bloater: burst into acid and mites
Events.on($EventType.UnitDestroyEvent, e => {
    return $t2(e);
});

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client() || (timer += $Time.delta) < 10) return;
    let dt = timer; timer = 0;
    $t3(dt);
});

module.exports = {bursts: () => bursts};
function $t1(e){ try{ return $b1(e); }catch(err){} }
function $b1(e){
        let u = e.unit;
        if(u == null || u.type != T["spar-thornback"] || $Vars.net.client()) return;
        let s = S(u);
        if($Time.time - s.hurtT < 72) return;
        s.hurtT = $Time.time;
        HUNTS.quills(u, $Math.random() * 30, 12, 330, 70);
        bursts++;
        $Fx.sapExplosion.at(u.x, u.y);   // (Fx.spikeShockwave does not exist; the lookup threw)
    }
function $t2(e){ try{ return $b2(e); }catch(err){ Log.err("[Synapse] bloater: " + err); } }
function $b2(e){
        let u = e.unit;
        if(u == null || u.type != T["spar-bloater"] || $Vars.net.client()) return;
        Damage.damage(u.team, u.x, u.y, 56,(420) * 0.95 /*v86*/, false, true, true);
        $Fx.sporeSlowed != null ? $Fx.sporeSlowed.at(u.x, u.y) : null;
        $Units.nearbyEnemies(u.team, u.x, u.y, 56, cons($f5));
        if(MITE != null) for(let i = 0; i < 5; i++){
            if(!$Units.canCreate(u.team, MITE)) break;
            let m = MITE.spawn(u.team, u.x + ($Math.random() - 0.5) * 24, u.y + ($Math.random() - 0.5) * 24);
            m.rotation = $Math.random() * 360;
        }
    }
function $t3(dt){ try{ $b3(dt); }catch(e){ Log.err("[Synapse] spar variants: " + e); } }
function $b3(dt){
        vis.all($c6(dt));
        if($Math.random() < 0.02){ for(let k in st){ let un = Groups.unit.getByID(+k); if(un == null || un.dead) delete st[k]; } }
    }
function $f4(n){ return (T[n] = $Vars.content.unit("synapse-" + n)); }
function $f5(o){ return (o.apply(StatusEffects.sapped, 300)); }
function $c6(dt){ return u => {
            let ty = u.type;
            if(!isSpar(u.team) || u.dead) return;
            if(ty == T["spar-leaper"]){
                let s = S(u);
                if(s.leap > 0){
                    s.leap -= dt;
                    if(s.leap <= 0){
                        Damage.damage(u.team, u.x, u.y, 30,(700) * 0.95 /*v86*/, false, false, true);
                        $Fx.landShock != null ? $Fx.landShock.at(u.x, u.y) : $Fx.sapExplosion.at(u.x, u.y);
                        Effect.shake(2, 3, u.x, u.y);
                    }
                    return;
                }
                if((s.cd -= dt) > 0) return;
                let t = $Units.closestTarget(u.team, u.x, u.y, 224, $f7, $f8);
                if(t != null && u.dst(t) > 64){
                    let a = u.angleTo(t);
                    u.vel.set(Angles.trnsx(a, 8.5), Angles.trnsy(a, 8.5));
                    u.rotation = a;
                    s.leap = $Math.min(28, u.dst(t) / 8.5);
                    $Fx.smokeCloud.at(u.x, u.y);   // (Fx.dash does not exist; the lookup threw)
                    s.cd = 300;
                }else s.cd = 30;
            }else if(ty == T["spar-gorger"]){
                if(FRENZY != null && u.health < u.maxHealth * 0.5) u.apply(FRENZY, 30);
            }
        }; }
function $f7(o){ return (!war.isProtected(o) && !o.isFlying()); }
function $f8(b){ return (!war.isProtected(b)); }
