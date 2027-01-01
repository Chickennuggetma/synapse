// v7.6: the "Neural Vanguard" unit command: the attacking twin of the Neural Sentinel. Select your units and give them
// this command: each one is driven by the "vanguard" brain (saved with the others, shared by every save), which learns to
// push into enemy territory, break defences and win fights instead of guarding home.
//   Actions: Advance (push toward the enemy core), Strike (attack the nearest enemy unit), Siege (go for the nearest enemy
//   turret, else any enemy building), Flank (circle round the target at weapon range), Regroup (join the nearest group
//   of friendly units), Kite (keep enemies at the edge of range), Fall Back (pull back behind friendly units).
//   Rewards: + damage to enemy units, + more for damage to enemy buildings, + kills, + destroyed buildings (turrets and
//   cores count more), + ground gained toward the enemy core; - damage taken (lighter than for sentinels), a smaller
//   death penalty, and a small penalty for idling near its own base while enemies are out there.
const $EventType = EventType, $Vars = Vars, $Time = Time, $Math = Math, $Units = Units, $Mathf = Mathf, $Tmp = Tmp;
let lib = require("brain");
let NIN = lib.NIN;
const L3 = require("lessons"), nameOf = i => i < NAMES.length ? NAMES[i] : lib.ACTIONS[i];       // v18.3: their own seven actions, and Climb, Dive, Angle, Dodge
const DECIDE = 30, NSTEP = 10;
const ADVANCE = 0, STRIKE = 1, SIEGE = 2, FLANK = 3, REGROUP = 4, KITE = 5, FALLBACK = 6;
const NAMES = ["Advance", "Strike", "Siege", "Flank", "Regroup", "Kite", "Fall Back"];
let brainOf = () => null, cfg = null, cmd = null, trackers = {};
let v1 = new Vec2(), v2 = new Vec2();

function init(getBrain, config){ brainOf = getBrain; cfg = config; }

try{
    cmd = new UnitCommand("vanguard", "commandAttack", func(u => makeAI(u)));
    cmd.switchToMove = false; cmd.drawTarget = false; cmd.resetTarget = false;
}catch(e){ Log.err("[Synapse] vanguard command: " + e); }
Events.on($EventType.ContentInitEvent, () => {
    if(cmd == null) return;
    $Vars.content.units().each(cons($f7));
});

function makeAI(u){
    let ai = extend(AIController, {
        updateMovement(){ try{ think(this); }catch(e){ Log.err("[Synapse] vanguard: " + e); } }
    });
    ai.van = {traj: [], next: $Time.time + $Math.random() * DECIDE, a: ADVANCE, x: null, hp: u.health + u.shield,
        dealtU: 0, dealtB: 0, kills: 0, razed: 0, coreD: -1, lastPing: -1e9};
    trackers[u.id] = ai;
    return ai;
}
function track(o){ if(o == null || o.id === undefined) return null; let ai = trackers[o.id]; return ai != null && ai.unit == o ? ai : null; }

// ---------------------------------------------------------------- credit
require("kit").onDamageF("neural_vanguard", {owner: trackers}, e => { $t2(e); });
Events.on($EventType.BuildDamageEvent, e => { return $t3(e); });
Events.on($EventType.UnitBulletDestroyEvent, e => { $t4(e); });
Events.on($EventType.BuildingBulletDestroyEvent, e => { return $t5(e); });

// ---------------------------------------------------------------- senses
function enemyCore(u){ return $t6(u); }
function features(u, s){
    let x = new Array(NIN).fill(0);
    let maxH = $Math.max(1, u.maxHealth), range = $Math.max(40, u.range()), R = $Math.max(range * 2.5, 260);
    let e = $Units.closestEnemy(u.team, u.x, u.y, R, boolf($f8));
    let en = 0, ehp = 0, an = 0, ax = 0, ay = 0;
    $Units.nearbyEnemies(u.team, u.x, u.y, R, cons(o => { en++; ehp += o.health; }));
    $Units.nearby(u.team, u.x, u.y, 400, cons(o => { if(o != u && !o.dead){ an++; ax += o.x; ay += o.y; } }));
    let turret = $Vars.indexer.findEnemyTile(u.team, u.x, u.y, 1400, boolf($f9));
    let bld = turret != null ? turret : $Vars.indexer.findEnemyTile(u.team, u.x, u.y, 1400, boolf($f10));
    let core = enemyCore(u), home = u.closestCore();
    // v14.77: nothing to fight nearby and no enemy base (a sandbox battle between unit armies): head for the nearest
    // enemy unit anywhere on the map instead of standing still
    let far = e == null && core == null && bld == null ? $Units.closestEnemy(u.team, u.x, u.y, 999999, boolf($f11)) : null;
    let tn = 0; if(bld != null) $Vars.indexer.eachBlock(bld.team, bld.x, bld.y, 200, boolf($f12), cons(b => tn++));
    let k = 0;
    x[k++] = (u.health + u.shield) / maxH;
    x[k++] = e == null ? 1 : $Math.min(1, u.dst(e) / R);
    x[k++] = e == null ? 0 : $Mathf.cosDeg(u.angleTo(e) - u.rotation);
    x[k++] = e == null ? 0 : $Mathf.sinDeg(u.angleTo(e) - u.rotation);
    x[k++] = $Math.min(1, en / 10);
    x[k++] = $Math.min(2, ehp / maxH) / 2;
    x[k++] = e == null ? 0 : $Math.min(1, e.range() / range / 2);
    x[k++] = bld == null ? 1 : $Math.min(1, u.dst(bld) / 1400);
    x[k++] = bld == null ? 0 : $Mathf.cosDeg(u.angleTo(bld) - u.rotation);
    x[k++] = bld == null ? 0 : $Mathf.sinDeg(u.angleTo(bld) - u.rotation);
    x[k++] = $Math.min(1, tn / 6);
    x[k++] = core == null ? 1 : $Math.min(1, u.dst(core) / 3000);
    x[k++] = home == null ? 1 : $Math.min(1, u.dst(home) / 2000);
    x[k++] = $Math.min(1, an / 10);
    x[k++] = u.isFlying() ? 1 : 0;
    x[k++] = $Math.min(1, range / 400);
    x[k++] = $Math.min(1, $Math.max(0, s.hp - u.health - u.shield) / maxH * 4);
    x[k++] = turret != null && u.within(turret, turret.block.range != null ? turret.block.range + 16 : 200) ? 1 : 0;
    x[lib.SHIELD] = $Math.min(1, require("shieldsense").take(u) * 4); x[lib.HIGH] = require("height").feel(u); L3.sense(x, u, e);      // v18.1
    for(let i = 0; i < lib.NA; i++) x[lib.NSENSE + i] = s.a == i ? 1 : 0;
    return {x: x, e: e, bld: bld, turret: turret, core: core, home: home, group: an > 0 ? v2.set(ax / an, ay / an).cpy() : null, en: en, far: far};
}

// ---------------------------------------------------------------- decide, reward, act
function think(ai){
    let u = ai.unit, s = ai.van, brain = brainOf();
    if(u == null || brain == null) return;
    s.lastThink = $Time.time;
    if($Time.time >= s.next){
        s.next = $Time.time + DECIDE;
        let f = features(u, s);
        let cd = f.core != null ? u.dst(f.core) : -1;
        if(s.x != null){
            let hp = u.health + u.shield, maxH = $Math.max(1, u.maxHealth);
            let taken = $Math.max(0, s.hp - hp);
            let r = 1.2 * s.dealtU / maxH + 1.6 * s.dealtB / maxH + 1.0 * s.kills + 1.5 * s.razed - 0.4 * taken / maxH;
            if(cd >= 0 && s.coreD >= 0) r += 0.06 * $Mathf.clamp((s.coreD - cd) / $Math.max(1, u.speed() * DECIDE), -1, 1);   // ground gained
            if(f.home != null && u.within(f.home, 420) && f.en == 0 && (f.bld != null || f.core != null)) r -= 0.02;           // idling at home
            s.traj.push({x: s.x, a: s.a, r: $Math.max(-3, $Math.min(3, r)), m: s.m || null});
            if(s.kills > 0) brain.stats.kills += $Math.round(s.kills);
            s.hp = hp; s.dealtU = 0; s.dealtB = 0; s.kills = 0; s.razed = 0;
            if(s.traj.length >= NSTEP && cfg.learning()){ require("learnq").add(brain, s.traj, f.x); s.traj = []; }
            if(s.traj.length > NSTEP * 3) s.traj.shift();
        }
        s.coreD = cd;
        s.m = L3.mask(u); let res = brain.act(f.x, cfg.temp(), false, s.m);
        s.a = res.a; s.x = f.x; s.f = f;
    }
    act(ai, u, s, s.f);
}

// v14.77: ground and naval units follow the flow field around walls, cliffs and shores instead of pushing straight at
// the goal (they used to get stuck on the first obstacle, or never set off)
function go(ai, u, t, stop){
    if(t == null) return;
    if(u.isFlying() || u.within(t, stop + 12)){ ai.moveTo(t, stop); return; }
    if(ai.vpath == null){ ai.vpath = new Vec2(); ai.vpos = new Vec2(); }
    ai.vpos.set(t.getX(), t.getY());
    let ok = false; try{ ok = $Vars.controlPath.getPathPosition(u, ai.vpos, ai.vpath, null); }catch(e){}
    if(ok) ai.moveTo(ai.vpath, 1); else ai.moveTo(t, stop);
}
function act(ai, u, s, f){
    if(f == null) return;
    let range = $Math.max(40, u.range());
    let goal = f.core != null ? f.core : f.bld != null ? f.bld : f.far;
    if(f.far != null && f.far.dead) f.far = goal = null;
    let a = s.a;
    // with nobody near, the fighting moves have nothing to work on: advance instead of idling
    if(f.e == null && goal != null && (a == STRIKE || a == KITE || a == FLANK || (a == SIEGE && f.bld == null) || (a == FALLBACK && f.home == null) || (a == REGROUP && f.group == null))) a = ADVANCE;
    if(a >= NAMES.length && f.e == null) a = ADVANCE;
    if(!L3.act(ai, u, a, f.e)) switch(a){
        case ADVANCE: if(goal != null) go(ai, u, goal, range * 0.8); break;
        case STRIKE: if(f.e != null) go(ai, u, f.e, range * 0.7); else if(goal != null) go(ai, u, goal, range * 0.8); break;
        case SIEGE: { let t = f.turret != null ? f.turret : f.bld; if(t != null) go(ai, u, t, range * 0.85); break; }
        case FLANK: {
            let t = f.e != null ? f.e : f.bld;
            if(t != null){ let an = t.angleTo(u) + (u.id % 2 == 0 ? 70 : -70); v1.trns(an, range * 0.9).add(t.x, t.y); go(ai, u, $Tmp.v2.set(v1), 10); }
            break;
        }
        case REGROUP: if(f.group != null) go(ai, u, $Tmp.v2.set(f.group), 40); break;
        case KITE: if(f.e != null){ v1.set(u.x - f.e.x, u.y - f.e.y).setLength(range * 0.95).add(f.e.x, f.e.y); ai.moveTo($Tmp.v2.set(v1), 8); } break;
        case FALLBACK:
            if(f.group != null && f.e != null){ v1.set(f.group.x - f.e.x, f.group.y - f.e.y).setLength(80).add(f.group.x, f.group.y); ai.moveTo($Tmp.v2.set(v1), 20); }
            else if(f.home != null) go(ai, u, f.home, 80);
            break;
    }
    // shoot whatever is best in reach, units first, then buildings
    let tgt = f.e != null && u.within(f.e, range + f.e.hitSize / 2) ? f.e : (f.bld != null && u.within(f.bld, range + f.bld.hitSize() / 2) ? f.bld : null);
    if(tgt != null){ ai.target = tgt; if(u.type.faceTarget) u.lookAt(tgt); }
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Time.time % 30 > $Time.delta) return;
    let brain = brainOf();
    for(let id in trackers){
        let ai = trackers[id], u = ai.unit;
        let gone = u == null || u.dead || !u.isValid() || (ai.van.lastThink != null && $Time.time - ai.van.lastThink > 90);
        if(!gone) continue;
        let s = ai.van;
        if(brain != null && s.x != null && cfg.learning()){
            let dead = u == null || u.dead;
            s.traj.push({x: s.x, a: s.a, r: dead ? -1.5 : 0, m: s.m || null});
            require("learnq").add(brain, s.traj, 0);
            if(dead) brain.stats.deaths++;
        }
        delete trackers[id];
    }
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in trackers) delete trackers[k]; });

module.exports = {acts: () => Object.keys(trackers).map($f13), init: init, command: () => cmd, actions: NAMES, count: () => { let n = 0; for(let k in trackers) n++; return n; }};
function $t1(t){ try{ $b1(t); }catch(e){} }
function $b1(t){ if(t.commands != null && t.commands.size > 0 && !t.commands.contains(cmd) && t.canAttack) t.commands.add(cmd); }
function $t2(e){ try{ $b2(e); }catch(err){} }
function $b2(e){ let ai = track(e.bullet != null ? e.bullet.owner : null); if(ai != null) ai.van.dealtU += e.bullet.damage; }
function $t3(e){ try{ return $b3(e); }catch(err){} }
function $b3(e){
    if(e.source == null || e.build == null || e.build.team == e.source.team) return;
    let ai = track(e.source.owner); if(ai != null) ai.van.dealtB += e.source.damage * e.source.type.buildingDamageMultiplier;
}
function $t4(e){ try{ $b4(e); }catch(err){} }
function $b4(e){
    let ai = track(e.bullet != null ? e.bullet.owner : null);
    if(ai != null) ai.van.kills += 1 + $Math.min(2, e.unit.maxHealth / $Math.max(1, ai.unit.maxHealth));
}
function $t5(e){ try{ return $b5(e); }catch(err){} }
function $b5(e){
    let ai = track(e.bullet != null ? e.bullet.owner : null); if(ai == null) return;
    let b = e.build.block;
    ai.van.razed += b instanceof CoreBlock ? 6 : b instanceof Turret ? 1.5 : 0.4 + $Math.min(1, b.size / 4);
}
function $t6(u){ try{ return $b6(u); }catch(e){ return null; } }
function $b6(u){ return u.closestEnemyCore(); }
function $f7(t){
        $t1(t);
    }
function $f8(o){ return (!o.dead); }
function $f9(b){ return (b.block instanceof Turret); }
function $f10(b){ return (true); }
function $f11(o){ return (!o.dead); }
function $f12(b){ return (b.block instanceof Turret); }
function $f13(k){ return (nameOf(trackers[k].van.a)); }
