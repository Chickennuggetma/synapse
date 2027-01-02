// v5.6: the "Neural Sentinel" unit command. Select your own units and give them this command (it sits with Move,
// Repair, Rebuild...): each one is then driven by a neural network of its own kind (the "sentinel" brain, saved with
// the others and shared by every save) that learns to protect your buildings and scout for enemies without dying.
//   Actions: Patrol (circle the nearest of your buildings), Scout (head for the stalest part of the map near your
//   base), Guard (go to whichever of your buildings is under attack), Engage, Kite, Retreat (back to a core), Hold.
//   Rewards: + spotting enemies nobody on your team has seen lately, + damage dealt (to units and, v7.0, buildings) and
//   kills near your buildings, + (v7.0) health restored to allies and buildings by healer sentinels,
//   - your buildings being damaged near it, - damage taken, a large penalty for dying, and a small reward for staying
//   alive. Whenever a sentinel spots a new enemy group it pings the spot for your team, like a multiplayer ping.
const $Vars = Vars, $Time = Time, $Log = Log, $EventType = EventType, $Math = Math, $Units = Units, $Mathf = Mathf, $Tmp = Tmp;
let lib = require("brain");
let A = lib.A, NA = lib.NA, NIN = lib.NIN;
const L3 = require("lessons"), nameOf = i => i < NAMES.length ? NAMES[i] : lib.ACTIONS[i];       // v18.3: their own seven actions, and Climb, Dive, Angle, Dodge
const DECIDE = 30, NSTEP = 10, CELL = 16 * 8, STALE = 60 * 90;
const PATROL = 0, SCOUT = 1, GUARD = 2, ENGAGE = 3, KITE = 4, RETREAT = 5, HOLD = 6;
const NAMES = ["Patrol", "Scout", "Guard", "Engage", "Kite", "Retreat", "Hold"];
let brainOf = () => null, cfg = null;
let seen = new IntFloatMap();        // enemy unit id -> time last seen by a sentinel of the player's team
let lastSeenCell = new IntFloatMap();// map cell -> time a sentinel last looked at it
let hitAt = [];                      // recent damage to the player's buildings: {x, y, t, amount}
let cmd = null;
let v1 = new Vec2();

function init(getBrain, config){ brainOf = getBrain; cfg = config; }

// ---------------------------------------------------------------- the command itself (created while content loads)
try{
    let lastBeep = 0;
    cmd = new UnitCommand("neural", "eye", func(u => { if(!$Vars.headless && $Vars.state.isPlaying() && $Time.millis() - lastBeep > 2500){ lastBeep = $Time.millis(); $t1(); } return makeAI(u); }));   // v14.50 sound
    cmd.switchToMove = false; cmd.drawTarget = false; cmd.resetTarget = false;
}catch(e){ $Log.err("[Synapse] neural command: " + e); }
Events.on($EventType.ContentInitEvent, () => {
    if(cmd == null) return;
    $Vars.content.units().each(cons($f7));
});

function makeAI(u){
    let ai = extend(AIController, {
        updateMovement(){
            try{ think(this); }catch(e){ $Log.err("[Synapse] sentinel: " + e); }
        }
    });
    ai.sen = {traj: [], next: $Time.time + $Math.random() * DECIDE, a: PATROL, x: null, hp: u.health + u.shield, dealt: 0, kills: 0,
        spotted: 0, guarded: 0, hurtNear: 0, lastPing: -1e9, scoutX: u.x, scoutY: u.y, home: null, alive: true};
    trackers[u.id] = ai;
    return ai;
}
let trackers = {};

// ---------------------------------------------------------------- senses and rewards
function features(u, s){
    let x = new Array(NIN).fill(0);
    let maxH = $Math.max(1, u.maxHealth), range = $Math.max(40, u.range()), R = $Math.max(range * 2.5, 260);
    let see = $Math.min(R, u.range() + u.hitSize / 2 + 16);      // v23.7: looks as far as it shoots; R stays the yardstick of the senses
    let e = $Units.closestEnemy(u.team, u.x, u.y, see, boolf($f8));
    let en = 0, ehp = 0;
    $Units.nearbyEnemies(u.team, u.x, u.y, see, cons(o => { en++; ehp += o.health; }));
    let b = $Units.findAllyTile(u.team, u.x, u.y, 1200, boolf($f9));
    let hot = hottest(u);
    let core = u.closestCore();
    let k = 0;
    x[k++] = (u.health + u.shield) / maxH;
    x[k++] = e == null ? 1 : $Math.min(1, u.dst(e) / R);
    x[k++] = e == null ? 0 : $Mathf.cosDeg(u.angleTo(e) - u.rotation);
    x[k++] = e == null ? 0 : $Mathf.sinDeg(u.angleTo(e) - u.rotation);
    x[k++] = $Math.min(1, en / 10);
    x[k++] = $Math.min(2, ehp / maxH) / 2;
    x[k++] = e == null ? 0 : $Math.min(1, e.range() / range / 2);
    x[k++] = b == null ? 1 : $Math.min(1, u.dst(b) / 800);
    x[k++] = hot == null ? 0 : 1;
    x[k++] = hot == null ? 1 : $Math.min(1, u.dst(hot.x, hot.y) / 800);
    x[k++] = hot == null ? 0 : $Mathf.cosDeg(u.angleTo(hot.x, hot.y) - u.rotation);
    x[k++] = hot == null ? 0 : $Mathf.sinDeg(u.angleTo(hot.x, hot.y) - u.rotation);
    x[k++] = core == null ? 1 : $Math.min(1, u.dst(core) / 2000);
    x[k++] = staleness(s);
    x[k++] = $Math.min(1, ($Time.time - s.lastPing) / (60 * 30));
    x[k++] = u.isFlying() ? 1 : 0;
    x[k++] = $Math.min(1, range / 400);
    x[k++] = u.damaged() ? 1 : 0;
    x[k++] = $Math.min(1, s.hurtNear / maxH);
    x[lib.SHIELD] = $Math.min(1, require("shieldsense").take(u) * 4); x[lib.HIGH] = require("height").feel(u); L3.sense(x, u, e);      // v18.1
    for(let i = 0; i < lib.NA; i++) x[lib.NSENSE + i] = s.a == i ? 1 : 0;
    return {x: x, e: e, hot: hot, b: b, core: core, R: R};
}

// the most recently, most heavily attacked of the player's buildings
function hottest(u){
    let best = null, bv = 0;
    for(let i = hitAt.length - 1; i >= 0; i--){
        let h = hitAt[i];
        if($Time.time - h.t > 600){ hitAt.splice(i, 1); continue; }
        if(h.team != u.team) continue;
        let v = h.amount / (1 + $Mathf.dst(u.x, u.y, h.x, h.y) / 400);
        if(v > bv){ bv = v; best = h; }
    }
    return best;
}
Events.on($EventType.BuildDamageEvent, e => {
    return $t3(e);
});
// v7.0: healing. Healer sentinels (heal bullets, repair beams, repair or energy fields) are credited with the health
// their nearby allies and buildings gain between decisions, shared with any Mend Projectors in reach.
let canHeal = new ObjectMap();
function healer(t){
    let v = canHeal.get(t);
    if(v != null) return v;
    v = false;
    t.weapons.each(cons(w => { if(w instanceof RepairBeamWeapon || (w.bullet != null && w.bullet.heals())) v = true; }));
    t.abilities.each(cons(a => { if(a instanceof RepairFieldAbility || a instanceof EnergyFieldAbility && a.healPercent > 0 || a instanceof StatusFieldAbility) v = true; }));
    canHeal.put(t, v);
    return v;
}
function healSample(u, s){
    let R = $Math.max(80, u.type.maxRange + 24), now = {}, gained = 0, menders = 0;
    $Units.nearby(u.team, u.x, u.y, R, cons(o => { if(o == u) return; now["u" + o.id] = o.health; let p = s.hpOf ? s.hpOf["u" + o.id] : undefined; if(p !== undefined && o.health > p) gained += o.health - p; }));
    $Vars.indexer.eachBlock(u.team, u.x, u.y, R, boolf($f10), cons(b => {
        if(b.block instanceof MendProjector) menders++;
        now["b" + b.pos()] = b.health; let p = s.hpOf ? s.hpOf["b" + b.pos()] : undefined;
        if(p !== undefined && b.health > p) gained += b.health - p;
    }));
    s.hpOf = now;
    return gained / (1 + menders);
}

// damage and kills credited to sentinels (doubled near the team's buildings)
require("kit").onDamageF("neural_command", {owner: trackers}, e => {
    return $t4(e);
});
Events.on($EventType.UnitBulletDestroyEvent, e => {
    return $t5(e);
});

function cellOf(x, y){ return Point2.pack($Math.floor(x / CELL), $Math.floor(y / CELL)); }
function staleness(s){ return $Math.min(1, ($Time.time - lastSeenCell.get(cellOf(s.scoutX, s.scoutY), -1e9)) / STALE); }

// look around: mark what the sentinel can see as explored, and count (and ping) enemies nobody saw recently
function look(u, s){
    let R = $Math.max(u.type.fogRadius > 0 ? u.type.fogRadius * 8 : 0, u.range() * 1.6, 200);
    for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++) lastSeenCell.put(cellOf(u.x + dx * CELL, u.y + dy * CELL), $Time.time);
    let fresh = [], cx = 0, cy = 0;
    $Units.nearbyEnemies(u.team, u.x, u.y, R, cons(o => {
        if(o.dead || !o.isValid()) return;
        if($Time.time - seen.get(o.id, -1e9) > 60 * 30){ fresh.push(o); cx += o.x; cy += o.y; }
        seen.put(o.id, $Time.time);
    }));
    if(fresh.length == 0) return 0;
    if($Time.time - s.lastPing > 60 * 4) ping(u, s, cx / fresh.length, cy / fresh.length, fresh);
    let v = 0;
    fresh.forEach(o => v += 0.3 + 0.4 * $Math.min(1, o.maxHealth / $Math.max(1, u.maxHealth)));
    return $Math.min(2.5, v);
}

function ping(u, s, x, y, list){
    s.lastPing = $Time.time;
    let counts = {};
    list.forEach($c11(counts));
    let txt = "[scarlet]" + Object.keys(counts).slice(0, 3).map($c12(counts)).join(", ");
    $t6(u, x, y, txt);
}

// ---------------------------------------------------------------- decide and act
function think(ai){
    let u = ai.unit, s = ai.sen, brain = brainOf();
    if(u == null || brain == null) return;
    s.lastThink = $Time.time;
    if($Time.time >= s.next){
        s.next = $Time.time + DECIDE;
        let f = features(u, s);
        let spot = look(u, s);
        if(s.x != null){
            let hp = u.health + u.shield, maxH = $Math.max(1, u.maxHealth);
            let taken = $Math.max(0, s.hp - hp);
            let r = 0.01 + spot + 1.0 * s.dealt / maxH + 0.8 * s.kills + 0.5 * $Math.min(1, s.guarded / maxH)
                  - 0.6 * taken / maxH - 0.4 * $Math.min(1, s.hurtNear / (maxH * 2));
            // v7.0: healing allies and buildings is rewarded as strongly as hurting enemies
            try{ if(healer(u.type)){ let h = healSample(u, s); r += 0.9 * $Math.min(1.5, h / maxH); s.healed = (s.healed || 0) + h; } }catch(err){}
            if(s.a == SCOUT) r += 0.05 * staleness(s);
            s.traj.push({x: s.x, a: s.a, r: $Math.max(-3, $Math.min(3, r)), m: s.m || null});
            s.hp = hp; s.dealt = 0; s.kills = 0; s.guarded = 0; s.hurtNear = 0;
            if(s.traj.length >= NSTEP && cfg.learning()){ require("learnq").add(brain, s.traj, f.x); s.traj = []; }
            if(s.traj.length > NSTEP * 3) s.traj.shift();
        }
        s.m = L3.mask(u); let res = brain.act(f.x, cfg.temp(), false, s.m);
        s.a = res.a; s.x = f.x; s.f = f;
        if(s.a == SCOUT) pickScoutTarget(u, s);
    }
    act(ai, u, s, s.f);
}

function pickScoutTarget(u, s){
    // the stalest cell within reach of the unit's base
    let core = u.closestCore(), ox = core != null ? core.x : u.x, oy = core != null ? core.y : u.y;
    let best = -1, bx = u.x, by = u.y;
    for(let i = 0; i < 12; i++){
        let a = $Math.random() * 360, d = 200 + $Math.random() * 900;
        let x = $Mathf.clamp(ox + Angles.trnsx(a, d), 0, $Vars.world.unitWidth()), y = $Mathf.clamp(oy + Angles.trnsy(a, d), 0, $Vars.world.unitHeight());
        let st = $Time.time - lastSeenCell.get(cellOf(x, y), -1e9) - $Mathf.dst(u.x, u.y, x, y) * 2;
        if(st > best){ best = st; bx = x; by = y; }
    }
    s.scoutX = bx; s.scoutY = by;
}

function act(ai, u, s, f){
    if(f == null) return;
    let range = $Math.max(40, u.range());
    if(L3.act(ai, u, s.a, f.e)){ if(f.e != null && u.type.faceTarget) u.lookAt(f.e); return; }
    switch(s.a){
        case PATROL:
            if(f.b != null){ v1.trns($Time.time * 0.6 + u.id * 40, 90).add(f.b.x, f.b.y); ai.moveTo($Tmp.v2.set(v1), 10); }
            break;
        case SCOUT: ai.moveTo($Tmp.v2.set(s.scoutX, s.scoutY), 30); break;
        case GUARD:
            if(f.hot != null) ai.moveTo($Tmp.v2.set(f.hot.x, f.hot.y), range * 0.6);
            else if(f.b != null) ai.moveTo(f.b, 60);
            break;
        case ENGAGE: if(f.e != null) ai.moveTo(f.e, range * 0.7); break;
        case KITE:
            if(f.e != null){ v1.set(u.x - f.e.x, u.y - f.e.y).setLength(range * 0.95).add(f.e.x, f.e.y); ai.moveTo($Tmp.v2.set(v1), 8); }
            break;
        case RETREAT: if(f.core != null) ai.moveTo(f.core, 60); break;
        default: break;
    }
    if(f.e != null && u.type.faceTarget && (s.a == ENGAGE || s.a == KITE || s.a == HOLD)) u.lookAt(f.e);
}

// close a sentinel's trajectory when it dies or is given another command
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Time.time % 30 > $Time.delta) return;
    let brain = brainOf();
    for(let id in trackers){
        let ai = trackers[id], u = ai.unit;
        // a sentinel whose controller stopped running (given another command, or replaced) is finished
        let gone = u == null || u.dead || !u.isValid() || (ai.sen.lastThink != null && $Time.time - ai.sen.lastThink > 90);
        if(!gone) continue;
        let s = ai.sen;
        if(brain != null && s.x != null && cfg.learning()){
            let dead = u == null || u.dead;
            s.traj.push({x: s.x, a: s.a, r: dead ? -2.5 : 0, m: s.m || null});
            require("learnq").add(brain, s.traj, 0);
            if(dead) brain.stats.deaths++;
        }
        delete trackers[id];
    }
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in trackers) delete trackers[k]; seen.clear(); lastSeenCell.clear(); hitAt = []; });

module.exports = {init: init, command: () => cmd, actions: NAMES, count: () => { let n = 0; for(let k in trackers) n++; return n; }};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ $Vars.tree.loadSound("neural-learn").play(0.5); }
function $t2(t){ try{ $b2(t); }catch(e){} }
function $b2(t){ if(t.commands != null && t.commands.size > 0 && !t.commands.contains(cmd) && t.canAttack) t.commands.add(cmd); }
function $t3(e){ try{ return $b3(e); }catch(err){} }
function $b3(e){
        if(e.build == null || e.source == null || e.build.team == e.source.team) return;
        if(hitAt.length > 200) hitAt.shift();
        hitAt.push({x: e.build.x, y: e.build.y, t: $Time.time, amount: $Math.max(1, e.source.damage), team: e.build.team});
        for(let id in trackers){
            let ai = trackers[id], u = ai.unit;
            if(u != null && u.team == e.build.team && u.within(e.build, 240)) ai.sen.hurtNear += $Math.max(1, e.source.damage);
        }
        // v7.0: damage a sentinel does to enemy buildings counts as damage dealt too
        let o = e.source.owner;
        if(o != null && o.id !== undefined){ let ai = trackers[o.id]; if(ai != null && ai.unit == o) ai.sen.dealt += e.source.damage * 0.6; }
    }
function $t4(e){ try{ return $b4(e); }catch(err){} }
function $b4(e){
        let o = e.bullet != null ? e.bullet.owner : null;
        if(o == null || o.id === undefined) return;
        let ai = trackers[o.id];
        if(ai == null || ai.unit != o) return;
        let near = $Units.findAllyTile(o.team, e.unit.x, e.unit.y, 200, boolf($f13)) != null;
        ai.sen.dealt += e.bullet.damage * (near ? 2 : 1);
        if(near) ai.sen.guarded += e.bullet.damage;
    }
function $t5(e){ try{ return $b5(e); }catch(err){} }
function $b5(e){
        let o = e.bullet != null ? e.bullet.owner : null;
        if(o == null || o.id === undefined) return;
        let ai = trackers[o.id];
        if(ai != null && ai.unit == o) ai.sen.kills += 1 + $Math.min(2, e.unit.maxHealth / $Math.max(1, o.maxHealth));
    }
function $t6(u, x, y, txt){ try{ $b6(u, x, y, txt); }catch(e){ $Log.err("[Synapse] sentinel ping: " + e); } }
function $b6(u, x, y, txt){
        if($Vars.net.server()){
            let p = Groups.player.find(boolf($c14(u)));
            if(p != null) Call.pingLocation(p, x, y, txt);
        }else if(!$Vars.headless && $Vars.player != null && $Vars.player.team() == u.team){
            require("pings").add(x, y, txt, Color.scarlet);     // v7.9: kept alongside other pings instead of replacing them
        }
    }
function $f7(t){
        $t2(t);
    }
function $f8(o){ return (!o.dead); }
function $f9(t){ return (true); }
function $f10(b){ return (true); }
function $c11(counts){ return o => counts[o.type.localizedName] = (counts[o.type.localizedName] || 0) + 1; }
function $c12(counts){ return k => k + (counts[k] > 1 ? " x" + counts[k] : ""); }
function $f13(t){ return (true); }
function $c14(u){ return pl => pl.team() == u.team; }
