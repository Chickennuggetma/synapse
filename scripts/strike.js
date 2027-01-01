const $Color = Color, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Math = Math, $Units = Units, $Angles = Angles, $Sounds = Sounds, $Vars = Vars, $Fx = Fx, $StatusEffects = StatusEffects;
let vis = require("vis");
// v6.8: scripted abilities of the strike line (Kestrel -> Simurgh) and of the reworked hoverships.
// v9.9: the strike line became helicopters (heli.js); only the Skiff and Hurricane abilities below still run.
//  * Peregrine: afterburner - a burst of speed while closing on a distant target.
//  * Lammergeier: EMP burst - every 8 s, shocks and damages every enemy unit within 40 tiles and slows buildings.
//  * Roc, Simurgh: carpet bombing - a line of bombs walks through the target, each with a short warning.
//  * Simurgh: orbital spears - a lance from orbit at its target every 9 s (orbital.js "simurgh-spear").
//  * Skiff: jink - a sideways dodge when it closes on an enemy.
//  * Hurricane: eye of the storm - a vortex at its target drags enemies together while lightning falls on them.
// Only the server (or single player) runs the logic; effects are plain Fx so clients see them too.
// v14.82: orbital spears, carpet bombing and the EMP are gone (no airstrikes / orbital attacks)
let war = require("sparwar");
const AMB = $Color.valueOf("ffcf6b"), AMBD = $Color.valueOf("c98a2e"), CY = $Color.valueOf("6fd8ff");
let T = {};
let st = {};                    // unit id -> per-unit state
let jobs = [];                  // pending bombs / strikes: {t, fn}
let timer = 0, used = {carpet: 0, emp: 0, spear: 0, vortex: 0, jink: 0};

Events.on(EventType.ContentInitEvent, () => {
    ["skiff", "hurricane"].forEach($f3);   // v9.9: the strike line are helicopters now (heli.js)
});
Events.on(EventType.WorldLoadEvent, () => { st = {}; jobs = []; });

// a red-gold warning ring where a bomb is about to land (kept trivial: an exception in a draw callback crashes clients)
let warnFx = new $Effect(40, e => {
    $Draw.color(AMB, AMBD, e.fin());
    $Lines.stroke(1.5 * e.fout() + 0.4);
    $Lines.circle(e.x, e.y, e.rotation * (0.4 + 0.6 * e.fin()));
    $Draw.reset();
});
let empFx = new $Effect(30, e => {
    $Draw.color(CY, $Color.white, e.fin());
    $Lines.stroke(4 * e.fout());
    $Lines.circle(e.x, e.y, e.rotation * e.finpow());
    $Draw.reset();
});
let vortexFx = new $Effect(24, e => {
    $Draw.color(CY);
    $Draw.alpha(0.6 * e.fout());
    $Lines.stroke(2.4);
    for(let i = 0; i < 3; i++) $Lines.arc(e.x, e.y, e.rotation * (1 - e.fin() * 0.5), 0.22, i * 120 + e.fin() * 200);
    $Draw.reset();
});

function S(u){ let s = st[u.id]; if(s == null){ s = {cd: 60 + $Math.random() * 120, cd2: 120 + $Math.random() * 120, cd3: 200}; st[u.id] = s; } return s; }
function later(t, fn){ jobs.push({t: t, fn: fn}); }
function target(u, range){
    let t = $Units.closestTarget(u.team, u.x, u.y, range, $f4, $f5);
    return t;
}

function carpet(u, tx, ty, n, spacing, dmg, radius){
    used.carpet++;
    let a = u.angleTo(tx, ty), sx = tx - $Angles.trnsx(a, spacing * n / 2), sy = ty - $Angles.trnsy(a, spacing * n / 2);
    for(let i = 0; i < n; i++){
        let x = sx + $Angles.trnsx(a, spacing * i), y = sy + $Angles.trnsy(a, spacing * i), team = u.team;
        later(i * 5, $c6(x, y, radius));
        later(i * 5 + 40, $c7(team, x, y, radius, dmg));
    }
}

function emp(u, r, dmg){
    used.emp++;
    empFx.at(u.x, u.y, r);
    $Sounds.shootArc != null ? $Sounds.shootArc.at(u.x, u.y, 0.6, 1.4) : null;
    $Units.nearbyEnemies(u.team, u.x, u.y, r, cons($c8(dmg, u)));
    $Vars.indexer.allBuildings(u.x, u.y, r, cons($c9(u, dmg)));
}

function vortex(u, x, y){
    used.vortex++;
    let team = u.team, life = 150;
    for(let k = 0; k < life; k += 6){
        later(k, $c10(x, y, team, k));
    }
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client()) return;
    for(let i = jobs.length - 1; i >= 0; i--){
        let j = jobs[i];
        if((j.t -= Time.delta) <= 0){ jobs.splice(i, 1); $t1(j); }
    }
    if((timer += Time.delta) < 10) return;
    let dt = timer; timer = 0;
    $t2(dt);
});

module.exports = {carpet: carpet, emp: emp, vortex: vortex, used: () => used};
function $t1(j){ try{ $b1(j); }catch(e){ Log.err("[Synapse] strike job: " + e); } }
function $b1(j){ j.fn(); }
function $t2(dt){ try{ $b2(dt); }catch(e){ Log.err("[Synapse] strike: " + e); } }
function $b2(dt){
        vis.ofTypes([T.skiff, T.hurricane], $c11(dt));
        // forget the dead
        if($Math.random() < 0.02){ for(let k in st){ let un = Groups.unit.getByID(+k); if(un == null || un.dead) delete st[k]; } }
    }
function $f3(n){ return (T[n] = $Vars.content.unit("synapse-" + n)); }
function $f4(un){ return (!war.isProtected(un)); }
function $f5(b){ return (!war.isProtected(b)); }
function $c6(x, y, radius){ return () => warnFx.at(x, y, radius); }
function $c7(team, x, y, radius, dmg){ return () => {
            Damage.damage(team, x, y, radius,(dmg) * 0.95 /*v86*/, false, false, true);
            let cc = $Vars.content.statusEffect("synapse-concussed"); if(cc != null && !$Vars.net.client()) $Units.nearbyEnemies(team, x, y, radius, cons($c12(cc)));   // v8.3
            $Fx.massiveExplosion.at(x, y);
            $Fx.scatheExplosion != null ? $Fx.scatheExplosion.at(x, y) : null;
            $Effect.shake(3, 4, x, y);
            $Sounds.explosionArtillery != null ? $Sounds.explosionArtillery.at(x, y, 0.9 + $Math.random() * 0.2, 0.6) : null;
        }; }
function $c8(dmg, u){ return o => {
        if(war.isProtected(o)) return;
        o.damagePierce((dmg) * 0.95 /*v86*/);
        o.apply($StatusEffects.shocked, 30);
        o.apply($StatusEffects.electrified, 240);
        $Fx.chainLightning.at(u.x, u.y, 0, CY, o);
    }; }
function $c9(u, dmg){ return b => {
        if(b.team == u.team || war.isProtected(b)) return;
        require("bstatus").apply(b, "jammed", 240);   // v8.8: the EMP jams buildings (building status)
        b.damage((dmg * 0.4) * 0.95 /*v86*/);
    }; }
function $c10(x, y, team, k){ return () => {
            vortexFx.at(x, y, 300);
            $Units.nearbyEnemies(team, x, y, 300, cons($c13(x, y, k)));
            if(k % 18 == 0){
                let lx = x + ($Math.random() - 0.5) * 380, ly = y + ($Math.random() - 0.5) * 380;
                Lightning.create(team, CY, 420, lx, ly, $Math.random() * 360, 14);
                $Fx.lightningShoot != null ? $Fx.lightningShoot.at(lx, ly) : null;
            }
        }; }
function $c11(dt){ return u => {
            let ty = u.type;
            if(ty != T.peregrine && ty != T.lammergeier && ty != T.roc && ty != T.simurgh && ty != T.skiff && ty != T.hurricane) return;
            if(u.dead || war.isProtected(u)) return;
            let s = S(u);
            s.cd -= dt; s.cd2 -= dt; s.cd3 -= dt;
            if(false){      // v14.97: the Skiff's sidestep is gone (hoverline.js)
                if(s.cd <= 0){
                    let t = target(u, u.range() * 1.3);
                    if(t != null){
                        let a = u.angleTo(t) + ($Math.random() < 0.5 ? 90 : -90);
                        u.vel.add($Angles.trnsx(a, 2), $Angles.trnsy(a, 2));   // v8.4: a small sidestep (tier 1)
                        $Fx.smokeCloud.at(u.x, u.y);   // (Fx.dash does not exist; the lookup threw and stopped this whole loop)
                        s.cd = 480 + $Math.random() * 180;
                    }else s.cd = 40;
                }
            }else if(ty == T.peregrine){
                let t = target(u, 900);
                if(t != null && u.dst(t) > u.range() * 1.4) u.apply($StatusEffects.fast, 30);
            }else if(false){      // v14.97: the Hurricane's vortex is gone (its storm is in hoverline.js)
                if(s.cd <= 0){
                    let t = target(u, 760);
                    if(t != null){ vortex(u, t.x, t.y); s.cd = 720 * (0.85 + $Math.random() * 0.3); } else s.cd = 90;
                }
            }
        }; }
function $c12(cc){ return o => o.apply(cc, 150); }
function $c13(x, y, k){ return o => {
                if(war.isProtected(o)) return;
                let d = $Math.max(20, Mathf.dst(o.x, o.y, x, y)), f = 0.9 * (1 - d / 320) * $Math.max(1, o.mass() / 80);
                o.impulseNet(Tmp.v1.set(x - o.x, y - o.y).setLength(f * 60).rotate(25));
                if(k % 30 == 0) o.damagePierce(($Math.max(200, o.maxHealth * 0.004)) * 0.95 /*v86*/);
            }; }
