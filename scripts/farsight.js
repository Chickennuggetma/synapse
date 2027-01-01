// v19.5: the giants see far. (user: "The much larger units should definitely have a far bigger detection range ... I put Oblivion right by Genesis, and Oblivion didn't do anything until it was touching it.")
// The game measures every range from the middle of a unit, so a hull like Oblivion's used up most of its own reach.
//  1. Reach: the main guns of a giant shoot at least as far as its size asks for, counted from the edge of its hull (longer flight, same speed and damage).
//     The enemy's brains used to see no farther than 560 units from their middle; main.js (eyes) takes the giants' sight from here.
//  2. Sight: a giant that has nothing to do looks much farther than it can shoot, goes to what it finds and fights it. An order of the player always comes first; a giant of the
//     player's own team that left its post on its own goes back there when nothing is left.
const $Math = Math, $Vars = Vars, $Log = Log;
(function(){
const vis = require("vis"), SKIP = /spar-|wild-|culmination|octaplex|worldforge|proteus|-s\d+$|minion|john|err$|warhammer|francis/, EACH = 24;
let SEE = {}, S = {}, log = [], bad = 0, off = false; const stats = {found: 0, went: 0, back: 0};
const reachOf = t => t.hitSize * 0.5 + 330 + t.hitSize * 1.7;
function longer(t){
    let want = reachOf(t), top = 0; t.weapons.each(cons(w => { if(w.useAttackRange && w.dps() > 0.001) if(w.range() < 2000) top = $Math.max(top, w.range()); })); if(top <= 0) return;
    let old = t.range, done = [];
    t.weapons.each(cons(w => { let b = w.bullet, r = w.range(); if(!w.useAttackRange || w.dps() <= 0.001 || r < top * 0.55 || r >= want || b.speed < 1 || b.lifetime < 2 || b.spawnUnit != null || b instanceof BombBulletType || b instanceof ContinuousBulletType || b instanceof LaserBulletType || done.indexOf(b) >= 0) return;
        let k = $Math.min(want / r, 2.4); done.push(b); b.lifetime *= k; b.range *= k; if(b.maxRange > 0) b.maxRange *= k; if(b.homingDelay > 0) b.homingDelay *= k; }));
    if(done.length == 0) return; let lo = 1e9, hi = 0; t.weapons.each(cons(w => { if(!w.useAttackRange) return; let r = w.range(); hi = $Math.max(hi, r); if(w.dps() > 0.001 && r >= want * 0.55) lo = $Math.min(lo, r - 4); }));
    if(lo < 1e9) t.range = $Math.max(t.range, $Math.min(lo, want)); t.maxRange = $Math.max(t.maxRange, hi); log.push(t.name.substring(8) + " " + $Math.round(old) + ">" + $Math.round(t.range));
}
Events.on(EventType.ContentInitEvent, () => { $Vars.content.units().each(cons($f3)); $Log.info("[Synapse] farsight: " + log.length + " giants reach farther"); });
Events.on(EventType.WorldLoadEvent, () => { S = {}; });
const alive = t => t != null && (t instanceof Unit ? !t.dead && t.isAdded() : t.isAdded());
const seek = (u, r) => Units.closestTarget(u.team, u.x, u.y, r, boolf($c4(u)), boolf($c5(u)));
const PLAIN = {FlyingAI: 1, GroundAI: 1, HugAI: 1}, plain = c => PLAIN[c.getClass().getSimpleName()] === 1;
function step(u){
    let c = u.controller(), s = S[u.id]; if(s === undefined || s.u != u) s = S[u.id] = {u: u, cd: $Math.random() * EACH, t: null, home: null, mine: null, last: null, going: false};
    let cmd = c instanceof CommandAI, net = !cmd && c.syn !== undefined && c.syn != null; if(!cmd && !net && !plain(c)){ s.t = null; return; }
    if((s.cd -= Time.delta) <= 0){ s.cd = EACH; let busy = false;
        if(cmd){ if(c.hasStance(UnitStance.holdFire) || c.hasStance(UnitStance.holdPosition) || c.command != null && c.command != UnitCommand.moveCommand) busy = true; let q = c.targetPos, at = $c6(q);
            if(c.attackTarget != null ? c.attackTarget != s.mine : q != null && !(s.mine != null && at(s.last, 60)) && !(s.going && at(s.home, 8))){ busy = true; s.home = s.mine = null; s.going = false; }
            else if(c.attackTarget == null && s.mine != null){ s.mine = null; c.clearCommands(); } }
        else busy = c.target != null && !(c.target instanceof Building && !u.within(c.target, SEE[u.type.id]));
        let had = s.t != null; s.t = busy ? null : seek(u, SEE[u.type.id]); if(s.t != null && !had) stats.found++;
        if(cmd && !busy){
            if(s.t != null){ if(s.home == null) s.home = [u.x, u.y]; s.going = false; s.last = [s.t.x, s.t.y]; if(s.mine != s.t){ s.mine = s.t; c.commandTarget(s.t); stats.went++; } }
            else if(s.home != null){ s.mine = null; if(!s.going){ s.going = true; c.commandPosition(new Vec2(s.home[0], s.home[1])); stats.back++; } if(u.within(s.home[0], s.home[1], 40 + u.hitSize * 0.3)){ s.home = null; s.going = false; } }
        } }
    if(cmd || !alive(s.t) || net && c.target != null) return; let t = s.t, d = Mathf.dst(u.x, u.y, t.x, t.y), stop = u.type.range * 0.8 + (t instanceof Unit ? t.hitSize * 0.3 : 0);
    if(d > stop && (u.type.flying || u.closestEnemyCore() == null)) u.movePref(new Vec2(t.x - u.x, t.y - u.y).setLength(u.speed()));
    if(u.type.faceTarget) u.lookAt(t);
}
Events.run(Trigger.update, () => { if(off || !$Vars.state.isPlaying() || $Vars.net.client() || $Vars.state.isEditor()) return; $t2(); });
module.exports = {see: SEE, state: S, log: () => log, stats: stats, bad: () => bad, off: v => { off = v; }};
function $t1(t){ try{ return $b1(t); }catch(e){ $Log.err("[Synapse] farsight " + t.name + ": " + e); } }
function $b1(t){
    if(!t.name.startsWith("synapse-") || t.hitSize < 60 || SKIP.test(t.name) || t.weapons.size == 0) return;
    if(t.hitSize >= 90) longer(t); if(t.maxRange < 60) return; SEE[t.id] = $Math.min(3200, $Math.max(t.maxRange * 1.25, t.maxRange + 260 + t.hitSize * 3.2));
}
function $t2(){ try{ $b2(); }catch(e){ if(bad++ < 3) $Log.err("[Synapse] farsight: " + e); } }
function $b2(){ vis.of("farsight", $f7, $f8); if($Math.random() < 0.01) for(let k in S) if(!S[k].u.isAdded()) delete S[k]; }
function $f3(t){ return $t1(t); }
function $c4(u){ return e => !e.dead && e.hittable() && !(e.type instanceof MissileUnitType) && u.checkTarget(e.isFlying(), e.isGrounded()) && !e.inFogTo(u.team); }
function $c5(u){ return b => u.type.targetGround && !b.block.underBullets && !b.inFogTo(u.team); }
function $c6(q){ return (p, m) => p != null && Mathf.dst(q.x, q.y, p[0], p[1]) < m; }
function $f7(t){ return (SEE[t.id] !== undefined); }
function $f8(u){ if(SEE[u.type.id] === undefined || u.dead || u.isPlayer()) return; step(u); }
})();
