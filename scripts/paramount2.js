const $Vars = Vars, $Time = Time, $Math = Math, $Units = Units, $Tmp = Tmp, $Angles = Angles, $Fx = Fx, $Draw = Draw;
const Waking = require("profiler").only(["paramount"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.64: the Paramount's new kit (weapons from tools/gen_v179.py).
//  * Rotary cannons (paramount-gatling): they spin up while firing - each mount's reload runs up to SPIN_MAX times as
//    fast after SPIN_TIME ticks of shooting and winds down when it stops; rotary.js spins the barrels to match.
//  * Shield projectors (paramount-aegis-orb): always on. Each throws an arc of shield in the direction the projector
//    is aiming, radius R, ARC degrees wide (a chord ~1.4x the Paramount's width), that stops enemy projectiles crossing
//    it. Each has SHIELD health, regenerates REGEN a second, and drops for BREAK_CD ticks when broken.
//  * Bulwarks (paramount-bulwark, launched by the old gravity launcher): temporary shield units. Each one stays with its
//    Paramount, between it and the nearest enemy (several spread side by side), or in front of it when all is quiet; point-defence turrets shoot down projectiles. They crumble after LIFE ticks; at most CAP per Paramount.
(function(){
const spin = require("spinup");
const SPIN_MAX = 3, SPIN_TIME = 240;
const R = 210, ARC = 110, SHIELD = 420000, REGEN = 2500, BREAK_CD = 360, BAND = 22;
const LIFE = 1500, CAP = 4;
let PT = null, BT = null;
let S = {};               // unit id -> {spin, sh: [hp, hp], cd: [t, t], alpha: [a, a]}
let BW = {};              // bulwark id -> {born, owner, slot}
const team = new Color();

Events.on(EventType.ContentInitEvent, () => {
    PT = $Vars.content.unit("synapse-paramount"); BT = $Vars.content.unit("synapse-paramount-bulwark");
    if(BT != null){ BT.controller = func($f2); BT.aiController = prov($f3); }
});
function st(u){ return S[u.id] || (S[u.id] = {spin: 0, sh: [SHIELD, SHIELD], cd: [0, 0], fl: [0, 0]}); }
function mountPos(u, m, side, out){
    let w = m.weapon;
    return out.trns(u.rotation - 90, w.x, w.y).add(u.x, u.y);
}
function aimOf(u, m){ return u.rotation + m.rotation; }

// v17.4: the four rotary cannons fire one after another, left to right and round again, instead of each on its own clock. All of them are held loaded;
// the one whose turn it is gets released. BEAT = ticks between two shots before spin-up. One that cannot fire (its target is out of reach) is passed over.
const BEAT = 11, HOLD = 30;
function ripple(u, s, guns){
    if(guns.length == 0) return; let n = guns.length; if(s.turn === undefined){ s.turn = 0; s.beat = 0; s.fired = 0; }
    guns.sort($f4); s.beat -= $Time.delta * s.spin * u.reloadMultiplier;
    let m = guns[s.turn % n];
    if(s.open){ if(m.totalShots != s.fired || (s.wait += $Time.delta) > 4){ s.open = false; s.turn = (s.turn + 1) % n; m = guns[s.turn]; } }
    for(let i = 0; i < n; i++) guns[i].reload = HOLD;
    if(!s.open && s.beat <= 0 && m.shoot){ s.open = true; s.wait = 0; s.fired = m.totalShots; s.beat = $Math.max(-BEAT, s.beat) + BEAT; }
    if(s.open) m.reload = 0; else if(s.beat < 0 && !m.shoot){ s.beat = 0; s.turn = (s.turn + 1) % n; }
}
// ---- bulwark brain
function bulwarkAI(){
    return extend(AIController, {
        updateMovement(){
            let u = this.unit, b = BW[u.id];
            if(b == null) return;
            if((b.re = (b.re || 0) - $Time.delta) <= 0){
                b.re = 15; b.ally = b.enemy = null;
                // v18.3: it stays with its Paramount (it used to run off to whichever ally was in most danger). One whose Paramount is gone looks for another, then helps whoever needs it
                if(b.owner == null || !b.owner.isValid()) b.owner = $Units.closest(u.team, u.x, u.y, 1600, boolf($f5));
                if(b.owner != null){ b.ally = b.owner; b.enemy = $Units.closestTarget(u.team, b.owner.x, b.owner.y, 700, boolf($f6), boolf($f7)); }
                else{
                    let bs = 1e9;
                    $Units.nearby(u.team, u.x, u.y, 900, cons(a => {
                        if(a == u || a.type == BT || a.dead) return;
                        let e = $Units.closestEnemy(u.team, a.x, a.y, 700, $f8); if(e == null) return;
                        let q = a.dst(e) * (0.5 + a.healthf()); if(q < bs){ bs = q; b.ally = a; b.enemy = e; }
                    }));
                }
            }
            let a = b.ally, e = b.enemy, own = b.owner;
            if(own != null && own.isValid()){ let far = u.dst(own) - own.hitSize * 0.7 - 60; if(far > 30) u.vel.add($Tmp.v3.set(own).sub(u).setLength($Math.min(0.5, far * 0.004) * $Time.delta)); }       // left behind: it hurries
            if(a == null || !a.isValid() || e == null || !e.isValid()){
                if(own != null && own.isValid()){ this.moveTo($Tmp.v1.trns(own.rotation, own.hitSize * 0.7 + 30, (b.slot - 1.5) * 58).add(own.x, own.y), 8); u.lookAt(own.rotation + 180); }
                return;
            }
            // v14.65: side by side with the other Bulwarks guarding the same ally (58 apart, no overlap), flat face
            // (the sprite's front) turned toward the ally
            let mates = [], me = 0;
            for(let k in BW){ let o = BW[k]; if(o.ally == a){ mates.push(+k); } }
            mates.sort($f9); me = $Math.max(0, mates.indexOf(u.id));
            let off = (me - (mates.length - 1) / 2) * 58;
            let ang = $Angles.angle(a.x, a.y, e.x, e.y), d = a.hitSize / 2 + 34 + u.hitSize / 2;
            let px = a.x + $Angles.trnsx(ang, d, off), py = a.y + $Angles.trnsy(ang, d, off);
            this.moveTo($Tmp.v1.set(px, py), 4);
            u.lookAt(a.x, a.y);
        }
    });
}

Waking.run(Trigger.update, () => {
    if($Vars.state.isPaused() || PT == null) return;
    $t1();
});

function block(u, m, s, i){
    let p = mountPos(u, m, 0, $Tmp.v2), cx = p.x, cy = p.y, aim = aimOf(u, m);
    Groups.bullet.intersect(cx - R - BAND, cy - R - BAND, (R + BAND) * 2, (R + BAND) * 2, cons($c10(u, s, i, cx, cy, aim)));
}

Waking.run(Trigger.draw, () => {
    if(PT == null) return;
    vis.eachType(PT, $f11);
});
Events.on(EventType.WorldLoadEvent, () => { S = {}; BW = {}; });
module.exports = {state: () => S, bulwarks: () => BW, R: R, ARC: ARC};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] paramount2: " + e); } }
function $b1(){
        let seen = {};
        vis.ofType(PT, $c12(seen));
        for(let id in S) if(!seen[id]){ delete S[id]; delete spin[id]; }
        // bulwarks: lifetime, and claim new ones for their Paramount
        vis.ofType(BT, $f13);
        for(let id in BW){ let x = Groups.unit.getByID(+id); if(x == null || x.dead) delete BW[id]; }
    }
function $f2(u){ return (bulwarkAI()); }
function $f3(){ return (bulwarkAI()); }
function $f4(a, b){ return (a.weapon.x - b.weapon.x); }
function $f5(x){ return (x.type == PT && !x.dead); }
function $f6(x){ return (!x.dead); }
function $f7(x){ return (x.block instanceof Turret); }
function $f8(x){ return (!x.dead); }
function $f9(p, q){ return (p - q); }
function $c10(u, s, i, cx, cy, aim){ return b => {
        if(b.team == u.team || !b.type.absorbable || s.sh[i] <= 0) return;
        let d = Mathf.dst(b.x, b.y, cx, cy);
        if(d < R - BAND || d > R + 4) return;
        if(!$Angles.within($Angles.angle(cx, cy, b.x, b.y), aim, ARC / 2)) return;
        s.sh[i] -= b.damage + b.type.splashDamage * 0.5;
        s.fl[i] = 1;
        b.absorb();
        if(s.sh[i] <= 0){ s.cd[i] = BREAK_CD; $Fx.shieldBreak.at(cx, cy, R, u.team.color); }
    }; }
function $f11(u){
        if(u.type != PT || u.dead) return;
        let s = S[u.id]; if(s == null) return;
        let k = 0;
        for(let mi = 0; mi < u.mounts.length; mi++){
            let m = u.mounts[mi];
            if(m.weapon.name != "synapse-paramount-aegis-orb") continue;
            let i = k++; if(s.cd[i] > 0) continue;
            let p = mountPos(u, m, 0, $Tmp.v3), aim = aimOf(u, m), f = s.sh[i] / SHIELD;
            $Draw.z(Layer.shields);
            team.set(u.team.color).lerp(Color.white, s.fl[i] * 0.6);
            $Draw.color(team, 0.18 + 0.25 * s.fl[i]);
            // the arc: a band of quads between R - BAND and R
            let n = 24;
            for(let j = 0; j < n; j++){
                let a0 = aim - ARC / 2 + ARC * j / n, a1 = aim - ARC / 2 + ARC * (j + 1) / n;
                Fill.quad(p.x + $Angles.trnsx(a0, R - BAND), p.y + $Angles.trnsy(a0, R - BAND), p.x + $Angles.trnsx(a0, R), p.y + $Angles.trnsy(a0, R),
                          p.x + $Angles.trnsx(a1, R), p.y + $Angles.trnsy(a1, R), p.x + $Angles.trnsx(a1, R - BAND), p.y + $Angles.trnsy(a1, R - BAND));
            }
            $Draw.color(team, 0.55 + 0.4 * f);
            Lines.stroke(2.2);
            for(let j = 0; j < n; j++){
                let a0 = aim - ARC / 2 + ARC * j / n, a1 = aim - ARC / 2 + ARC * (j + 1) / n;
                Lines.line(p.x + $Angles.trnsx(a0, R), p.y + $Angles.trnsy(a0, R), p.x + $Angles.trnsx(a1, R), p.y + $Angles.trnsy(a1, R));
            }
            $Draw.reset();
        }
    }
function $c12(seen){ return u => {
            if(u.type != PT || u.dead) return;
            seen[u.id] = 1;
            let s = st(u), firing = false, k = 0, guns = [];
            for(let mi = 0; mi < u.mounts.length; mi++){
                let m = u.mounts[mi], n = m.weapon.name;
                if(n == "synapse-paramount-gatling"){
                    if(m.shoot || m.heat > 0.2) firing = true;
                    guns.push(m);
                }else if(n == "synapse-paramount-aegis-orb"){
                    let i = k++;
                    if(s.cd[i] > 0){ s.cd[i] -= $Time.delta; if(s.cd[i] <= 0) s.sh[i] = SHIELD * 0.3; }
                    else s.sh[i] = $Math.min(SHIELD, s.sh[i] + REGEN * $Time.delta / 60);
                    s.fl[i] = $Math.max(0, s.fl[i] - $Time.delta / 20);
                    if(s.cd[i] <= 0 && !$Vars.net.client()) block(u, m, s, i);
                }
            }
            let target = firing ? $Math.min(SPIN_MAX, s.spin + (SPIN_MAX - 1) * $Time.delta / SPIN_TIME) : $Math.max(1, s.spin - $Time.delta / 90);
            s.spin = $Math.max(1, target);
            ripple(u, s, guns);
            spin[u.id] = s.spin;
        }; }
function $f13(u){
            if(u.type != BT) return;
            let b = BW[u.id];
            if(b == null){
                let o = $Units.closest(u.team, u.x, u.y, 1600, boolf($f14));
                let mine = 0, used = {}; for(let k2 in BW) if(BW[k2].owner == o){ mine++; used[BW[k2].slot] = 1; } let sl = 0; while(used[sl]) sl++;
                if(mine >= CAP && !$Vars.net.client()){ u.remove(); return; }
                b = BW[u.id] = {born: $Time.time, owner: o, slot: sl};
                $Fx.spawnShockwave.at(u.x, u.y);
            }
            if($Time.time - b.born > LIFE && !$Vars.net.client()){ $Fx.blastExplosion.at(u.x, u.y); u.kill(); }
            // keep apart (they have no physics of their own)
            $Units.nearby(u.team, u.x, u.y, 56, cons($c15(u)));
        }
function $f14(x){ return (x.type == PT && !x.dead); }
function $c15(u){ return o => { if(o != u && o.type == BT){ let d = $Math.max(1, u.dst(o)); if(d < 52) u.vel.add($Tmp.v2.set(u).sub(o).setLength((52 - d) * 0.06)); } }; }
})();
