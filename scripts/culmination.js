const $Color = Color, $Time = Time, $Math = Math, $Draw = Draw, $Layer = Layer, $Angles = Angles, $Fill = Fill, $Tmp = Tmp, $Core = Core, $Mathf = Mathf, $EventType = EventType, $Vars = Vars, $Lines = Lines;
const Waking = require("profiler").only(["culmination", "culmination-tail"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.49: the Culmination - a titanic segmented mechanical worm (art and stats: tools/gen_v163.py). The head is the
// boss; 50 segments (49 body modules of 8 kinds, then the tail) follow it like a rope: each keeps 80 world units
// behind the one in front and turns to face it, so the body bends and coils freely. About 500 tiles long.
//  * Segments are real units (flying, low, no shadow) with their own guns, so they can be targeted and hit; whatever
//    damage a segment takes is passed to the head and the segment is mended, so the whole worm shares one life. When
//    the head dies the body blows apart from front to back.
//  * The head slithers: it heads for its target along a weaving path. The ground rumbles under the body (dust and
//    screen shake near the camera) and every segment grinds the ground units and buildings under it.
//  * The great eye in the head (the Burning God's iris) watches what it is shooting at.
// Server side, except the rumble and the eye.
(function(){
function ca(t, c, a){ t.set(c); t.a = a; return t; }   // Color.a is a field in JS (the a() method is shadowed)
// v14.53: 49 segment types + the tail (tools/gen_v168.py, scripts/culmination-data.js), each bearing a different unit's
// likeness; bigger (210 x 130 world) and spaced 100 apart. Roles: armored segments pass on only 35% of the damage they
// take; healing segments mend the shared life (0.005% of it a second each) and carry repair beams. Segment guns
// follow the head's aim: a piloted Culmination's whole body fires where its pilot aims, and an AI head's target is
// every segment's first choice.
const DS = 1, SPACE = 100, FIRST = 190, ARMOR = 0.35, HEAL = 0.00005 / 60;
const SEGS = require("culmination-data");
const N = SEGS.length;
let iris = null;
// v14.54: running lights. Every segment's light strips pulse, and a wave of light travels down the body from the
// head to the tail (healing segments glow green, the rest in team colour); an energy seam flickers across each collar.
// v14.55: the lights sit on the new body's leg-housing lamps and the spine vents
const LP = [[101, -36], [101, 36], [0, -23], [0, 11]];      // world units: [across, along (+ = rear)]
const HEALC = $Color.valueOf("98ffa9");
// v14.71: the tail has its own lamps (the body's outer lamps sat in the air beside the tapered tail), and torn plating
// (phase 2 "-broken" art) has lost its spine vents, so only the outer lamps light up there
const LP_TAIL = [[50, -16], [35, 28], [0, -21]];
function lights(unit, idx, heal, tail, broken){
    let ph = $Time.time * 0.07 - idx * 0.55, a = 0.35 + 0.65 * $Math.pow($Math.max(0, $Math.sin(ph)), 3);
    let c = heal ? HEALC : unit.team.color, z = $Draw.z();
    let L = tail ? LP_TAIL : (broken && !heal ? LP.slice(0, 2) : LP);
    $Draw.z($Layer.flyingUnitLow + 0.0115);
    for(let k = 0; k < L.length; k++){
        for(let sd = -1; sd <= (L[k][0] == 0 ? -1 : 1); sd += 2){
            let lx = L[k][0] * sd, ly = -L[k][1];
            let x = unit.x + $Angles.trnsx(unit.rotation - 90, lx, ly), y = unit.y + $Angles.trnsy(unit.rotation - 90, lx, ly);
            $Fill.light(x, y, 10, 7 + 3 * a, ca($Tmp.c1, c, 0.85 * a), ca($Tmp.c2, c, 0));
        }
    }
    $Draw.reset(); $Draw.z(z);
}
function scaledType(name, eye){
    let m = /-s(\d\d)$/.exec(name), idx = m ? parseInt(m[1], 10) : (eye ? -1 : 49);
    let heal = false, art = null; SEGS.forEach(e => { if(e.name == name){ if(e.role == "healing") heal = true; if(e.art != "culmination-tail") art = e.art; } });
    let t = extend(UnitType, name, {
        // v14.55: the 49 segment types share four body designs (culmination-body-a / -b / -armored / -healing)
        load(){
            this.super$load();
            if(art != null){
                this.region = $Core.atlas.find("synapse-" + art);
                this.cellRegion = $Core.atlas.find("synapse-" + art + "-cell", $Core.atlas.find("power-cell"));
                // v14.57: their own sprite names no longer exist - the database showed the missing-texture icon
                this.fullIcon = this.region; this.uiIcon = this.region;
            }
        },
        draw(unit){
            let s = $Draw.scl, r0 = this.region, rn = name == "culmination" ? "culmination" : art;
            // v14.56 phase 2 (culmination3.js): a shadow below the flying worm, pulsing flesh under torn plating
            let ph = null;
            if(HOOK.phase != null && rn != null){ try{ ph = HOOK.phase(unit, idx); }catch(e){} }
            let c0 = this.cellRegion, broken = false;
            if(ph != null){
                $t1(unit, rn, ph, r0);
                if(ph.broken){
                    let br = $Core.atlas.find("synapse-" + rn + "-broken");
                    if(br.found()){
                        this.region = br; broken = true;
                        // v14.71: the team-light cells of torn plating (they glowed over the flesh where the armour was gone)
                        let bc = $Core.atlas.find("synapse-" + rn + "-broken-cell"); if(bc.found()) this.cellRegion = bc;
                    }
                }
            }
            $Draw.scl = s * DS;
            try{ this.super$draw(unit); }finally{ $Draw.scl = s; this.region = r0; this.cellRegion = c0; }
            if(eye) $t2(unit);
            else $t3(unit, idx, heal, art, broken);
        },
        drawShadow(unit){}, drawSoftShadow(unit){}
    });
    t.constructor = prov($f7);
    return t;
}
let headT = scaledType("culmination", true);
let segT = {}, role = {}, segSet = new ObjectSet();
SEGS.forEach(e => { let t = scaledType(e.name, false); segT[e.name] = t; role[e.name] = e.role; segSet.add(t); });
let headOf = {};       // segment id -> head unit
let chains = {};       // head id -> [segment units]
let HT = {};           // head id -> its AI's current target (set by headAI, which can read its own protected field)
const RBW = Packages.mindustry.type.weapons.RepairBeamWeapon;
// segments never move by themselves; their guns follow the head's aim (pilot) or target (AI), else pick their own
// v14.61: its guns pick the nearest turret, wall or unit; an enemy core is only shot at when nothing else is in reach
// (the whole worm locking onto the core killed it in seconds)
const CoreB = Packages.mindustry.world.blocks.storage.CoreBlock;
function noCore(team, x, y, range, air, ground){
    let t = Units.closestTarget(team, x, y, range, $c8(air, ground), $c9(ground));
    return t != null ? t : Units.closestTarget(team, x, y, range, $c10(air, ground), $c11(ground));
}
function segAI(){ return extend(AIController, {
    updateMovement(){},
    findTarget(x, y, range, air, ground){ return noCore(this.unit.team, x, y, range, air, ground); },
    findMainTarget(x, y, range, air, ground){ return noCore(this.unit.team, x, y, range, air, ground); },
    updateWeapons(){
        this.super$updateWeapons();
        try{ this.followHead(); }catch(e){}        // never let aiming crash the game
    },
    followHead(){
        let u = this.unit, h = headOf[u.id];
        if(h == null || !h.isValid()) return;
        let tx, ty, shoot, piloted = h.isPlayer();
        if(piloted){ tx = h.aimX; ty = h.aimY; shoot = h.isShooting; }
        else{
            // v14.53.1: the head's target comes from headAI (HT); a player-team head (Boss Warp Gate) runs CommandAI,
            // whose target field is protected - JS saw the target() METHOD there and crashed - so use attackTarget
            let tg = HT[h.id], c = h.controller();
            if(tg == null && c instanceof Packages.mindustry.ai.types.CommandAI){ let a = c.attackTarget; if(a != null && typeof a !== "function") tg = a; }
            if(tg == null || typeof tg === "function" || typeof tg.isValid !== "function" || !tg.isValid()) return;
            tx = tg.x; ty = tg.y; shoot = true;
        }
        let any = false;
        for(let i = 0; i < u.mounts.length; i++){
            let m = u.mounts[i], w = m.weapon;
            if(w instanceof RBW || !w.controllable) continue;
            let mx = u.x + $Angles.trnsx(u.rotation - 90, w.x, w.y), my = u.y + $Angles.trnsy(u.rotation - 90, w.x, w.y);
            let inR = $Mathf.within(mx, my, tx, ty, w.range() + 20);
            if(!piloted && !inR) continue;          // the head's target is out of reach: keep its own
            m.aimX = tx; m.aimY = ty; m.rotate = true; m.shoot = shoot && (inR || piloted); m.target = null;
            any = any || m.shoot;
        }
        if(any || piloted){ u.aimX = tx; u.aimY = ty; u.isShooting = any; }
    }
}); }
// v14.51: the head steers like a Terraria worm. It has a velocity of constant length and turns it a little each tick
// towards its target (a turning radius of ~40 tiles, so it sweeps in wide arcs). When it gets close it stops turning
// and charges straight through, then swings round for another pass, instead of orbiting the target (which coiled the
// body up). Near the map edge it turns back towards the middle.
// v14.61: siege damage to buildings. Each direct hit on a building by anything of the Culmination's (worm, flares,
// missiles, warheads) deals 30% of the bullet's damage, at most HIT_CAP, from a budget that refills at SIEGE_DPS per
// second per team (2 s banked); cores take a quarter. So a base is ground down over minutes, not erased in seconds.
const SIEGE_DPS = 6000, HIT_CAP = 1500, CORE_K = 0.25;
let BUD = {};
function siegeHit(team, build, amount, cap){
    if(build == null || build.dead || build.team == team) return;
    let B = BUD[team.id] || (BUD[team.id] = {pool: SIEGE_DPS * 2, t: $Time.time});
    B.pool = $Math.min(SIEGE_DPS * 2, B.pool + ($Time.time - B.t) / 60 * SIEGE_DPS); B.t = $Time.time;
    let amt = $Math.min(cap || HIT_CAP, amount) * (build.block instanceof CoreB ? CORE_K : 1);
    amt = $Math.min(amt, B.pool); if(amt <= 0) return;
    B.pool -= amt;
    build.damage(team, amt);
}
const fromCul = o => o != null && o.type != null && o.type.name != null && String(o.type.name).indexOf("synapse-culmination") == 0;
Events.on($EventType.BuildDamageEvent, e => {
    return $t4(e);
});
const PASS = 260, REARM = 900, STAND = 1050;   // v14.61: siege ring radius around the enemy core (phase 1)
// v14.55: a wider minimum turning radius (620 world, x0.6 near the map edge) and self-avoidance - the head steers away
// from its own body ahead of it - so it can't fold back into itself. Boosting (legs out) speeds it up.
const TURN_R = 620, AVOID = 330, LOOK = 380;
// v14.57: the worm crawls on the ground (elevation 0) so ground-only turrets and weapons can target it; it lifts
// (elevation 1) only in phase-2 flight, and a unit over a wall / building lifts for that moment (canBoost) instead of
// being killed or blocked. hovering: no floor effects or drowning.
function solidAhead(h){
    let a = h.vel.len() > 0.01 ? h.vel.angle() : h.rotation;
    for(let d = 8; d <= h.hitSize * 0.5 + 32; d += 8){ let t = $Vars.world.tileWorld(h.x + $Angles.trnsx(a, d), h.y + $Angles.trnsy(a, d)); if(t == null || t.solid()) return true; }
    return false;
}
// v14.59: a final boss that preserves its life. Every Culmination unit carries Colossus (a hidden permanent status:
// all damage, percentage-based included, divided by 4); the shared life loses at most 0.35% of its maximum a second
// (a 3-second pool absorbs bursts, so "execute" effects and percentage hits can't delete it); it can't be healed by
// anything but itself (selfHeal); and it is untouchable during a phase-change cutscene (HOOK.cutscene).
const DPS_CAP = 0.0035 / 60, POOL_S = 180;
let COLOSSUS = null, INVULN = null, LH = {}, ALLOW = {}, POOL = {};
function selfHeal(h, amt){ if(h == null || amt <= 0) return; let a = $Math.min(amt, h.maxHealth - h.health); if(a <= 0) return; h.health += a; ALLOW[h.id] = (ALLOW[h.id] || 0) + a; }
// a single huge hit would kill the head inside damage(), before the guard runs; so the head carries an invisible
// buffer shield (3x its life) that takes every hit, and the guard moves what the buffer lost onto the real life, capped
let SH = {};
function realKill(h){ h.shield = 0; h.kill(); }
function guard(h){
    let id = h.id, max = h.maxHealth;
    if(SH[id] != null && h.shield < SH[id]) h.health -= SH[id] - h.shield;
    h.shield = SH[id] = max * 3;
    let L = LH[id], cur = h.health;
    if(L == null){ LH[id] = cur; POOL[id] = max * DPS_CAP * POOL_S; ALLOW[id] = 0; return; }
    let allow = ALLOW[id] || 0; ALLOW[id] = 0;
    if(cur > L + allow + 0.5) cur = L + allow;                       // healed by something else: refused
    let pool = $Math.min(max * DPS_CAP * POOL_S, (POOL[id] || 0) + max * DPS_CAP * $Time.delta);
    if(HOOK.cutscene != null && HOOK.cutscene(h)) pool = 0;
    let base = L + allow, lost = base - cur;
    if(lost > pool){ cur = base - pool; lost = pool; }
    POOL[id] = pool - $Math.max(0, lost);
    h.health = $Math.min(max, cur); LH[id] = h.health;
}
let HOOK = {charging: null, endCharge: null, cutscene: null, phase: null, under: null, segDamage: null, speed: null, target: null, elevation: null, flying: null, forceBoost: null, still: null, wiggle: null, layout: null, phase2: null};   // set by culmination3.js (phase 2)
let BOOST = {};        // head id -> 0..1 (culmination2.js animates it; here it scales the speed)
let HS = {};           // head id -> {charge}
function avoidAngle(u, cur){
    let segs = chains[u.id]; if(segs == null) return null;
    let lx = u.x + $Angles.trnsx(cur, LOOK), ly = u.y + $Angles.trnsy(cur, LOOK), best = null, bd = AVOID;
    for(let i = 4; i < segs.length; i++){
        let s = segs[i]; if(s == null) continue;
        let d = $Mathf.dst(lx, ly, s.x, s.y);
        if(d < bd){ bd = d; best = s; }
    }
    if(best == null) return null;
    // turn toward whichever side of the heading is farther from that segment
    let side = $Angles.angleDist(cur + 30, $Angles.angle(u.x, u.y, best.x, best.y)) > $Angles.angleDist(cur - 30, $Angles.angle(u.x, u.y, best.x, best.y)) ? 1 : -1;
    return cur + side * 90;
}
function headAI(){
    let V = null, charge = false, wx = -1, wy = -1, dir = $Math.random() < 0.5 ? 1 : -1, dirT = 2400, dirT2 = 0, turning = false, turnSide = 1;
    return extend(AIController, {
        findTarget(x, y, range, air, ground){ return noCore(this.unit.team, x, y, range, air, ground); },
        findMainTarget(x, y, range, air, ground){ return noCore(this.unit.team, x, y, range, air, ground); },
        updateMovement(){
            // v14.58: phase 3 nest - the head lies still in its coil
            if(HOOK.still != null && HOOK.still(this.unit)){ this.unit.vel.setZero(); HT[this.unit.id] = this.target; return; }
            // v14.56: legs out = 2.2x speed and a much tighter turn; phase 2 (flying) faster still
            let u = this.unit, bst = BOOST[u.id] || 0, sk = HOOK.speed != null ? HOOK.speed(u) : null;
            let sp = u.speed() * (sk != null ? sk[0] : (1 + 1.2 * bst)), tr = TURN_R / (sk != null ? sk[1] : (1 + 1.5 * bst));
            HT[u.id] = this.target;
            if(V == null) V = new Vec2().trns(u.rotation, sp);
            let W = $Vars.world.unitWidth(), H = $Vars.world.unitHeight(), m = $Math.min(900, $Math.min(W, H) * 0.2);
            // v14.61: phase 1 besieges the enemy base: it circles the nearest core at STAND (out of reach of most guns,
            // its own long guns still reaching the defences) instead of crawling over it
            let core = u.closestEnemyCore(), tg = core != null ? core : this.target;
            let rush = HOOK.charging != null && HOOK.charging(u);

            let rush0 = HOOK.charging != null && HOOK.charging(u), hold0 = HOOK.target != null ? HOOK.target(u, tg) : null;
            // v14.61: while besieging, only the outer 260 counts as the edge (cores often sit near it; the old 900 margin
            // turned it back toward the map centre - straight over the core)
            let sieging = hold0 == null && core != null && !rush0, mE = sieging ? 260 : m;
            let edge = u.x < mE || u.y < mE || u.x > W - mE || u.y > H - mE;
            // nothing to hunt: roam between random waypoints (never circle one spot)
            if(wx < 0 || u.dst(wx, wy) < PASS){ wx = $Mathf.random(m, W - m); wy = $Mathf.random(m, H - m); }
            let tx = wx, ty = wy;
            // v14.57: phase 2 keeps its distance (culmination3 gives a point far from the enemy)
            let hold = hold0;
            let siege = !edge && hold == null && core != null && !rush;
            if(edge){ tx = W / 2; ty = H / 2; }
            else if(hold != null){ tx = hold.x; ty = hold.y; }
            else if(tg != null){ tx = tg.x; ty = tg.y; }
            let d = u.dst(tx, ty);
            if(rush && core != null && u.within(core, 650)) HOOK.endCharge(u);   // phase-2 charge: a dive, then away
            let sAng = null, fs = 0;
            if(siege){
                // orbit the core at STAND. Outside the ring it heads along the tangent line (so it meets the ring
                // already going round it, never straight in); inside it spirals out. To reverse - now and then, or where
                // the ring runs off the map - it turns AWAY from the core (a forced turn), never across it.
                let toC = $Angles.angle(u.x, u.y, core.x, core.y), dC = u.dst(core), R = STAND * 0.95;
                let tangent = () => dC > R ? toC + dir * $Math.asin($Math.min(1, R / dC)) * $Mathf.radDeg : toC + dir * (90 + 50 * (R - dC) / R);
                sAng = tangent();
                dirT -= $Time.delta; dirT2 -= $Time.delta;
                let la = 650, lx = u.x + $Angles.trnsx(sAng, la), ly = u.y + $Angles.trnsy(sAng, la), Mg = 350;
                let blocked = lx < Mg || ly < Mg || lx > W - Mg || ly > H - Mg;
                if(!turning && $Math.abs(dC - STAND) < 250 && ((blocked && dirT2 <= 0) || dirT <= 0)){
                    dir = -dir; turning = true; dirT2 = 600; dirT = $Mathf.random(3600, 6000); sAng = tangent();
                    let rel = ((V.angle() - toC) % 360 + 540) % 360 - 180;                   // heading relative to the core bearing
                    turnSide = rel >= 0 ? 1 : -1;                                           // turn further from it, fixed for the turn
                }
                if(turning){
                    fs = turnSide;
                    if($Math.abs(((V.angle() - sAng) % 360 + 540) % 360 - 180) < 20) turning = false, fs = 0;
                }
                tx = u.x + $Angles.trnsx(sAng, 400); ty = u.y + $Angles.trnsy(sAng, 400); d = 400;
                charge = false;
            }
            if(edge || hold != null || siege) charge = false;
            else if(charge && d > REARM) charge = false;
            else if(!charge && d < PASS && tg != null) charge = true;
            HS[u.id] = {charge: charge, siege: siege, edge: edge, hold: hold != null, rush: rush, dir: dir};
            let cur = V.angle(), rate = sp / (tr * (edge ? 0.6 : 1)) * $Mathf.radDeg * $Time.delta;
            let av = avoidAngle(u, cur);
            // besieging and already inside 80% of the ring: getting back out matters more than not crossing its body
            if(av != null && sAng != null && core != null && u.within(core, STAND * 0.8)) av = null;
            if(av != null) cur = $Angles.moveToward(cur, av, rate);
            else if(sAng != null){ if(fs != 0) cur += fs * rate; else cur = $Angles.moveToward(cur, sAng, rate); }
            else if(!charge){
                let ang = $Angles.angle(u.x, u.y, tx, ty) + $Mathf.sin($Time.time + u.id * 13, 160, 10);
                cur = $Angles.moveToward(cur, ang, rate);
            }
            V.trns(cur, sp);
            // never leave the map (units outside it die)
            if(u.x < 8 || u.x > W - 8 || u.y < 8 || u.y > H - 8){ u.set($Mathf.clamp(u.x, 8, W - 8), $Mathf.clamp(u.y, 8, H - 8)); }
            // v14.58: a short thrash (phase 2 catching itself) swings the head about without bending its course
            let wig = HOOK.wiggle != null ? HOOK.wiggle(u) : 0;
            u.vel.set(V).rotate(wig);
            u.rotation = V.angle() + wig;
        }
    });
}
// a piloted head obeys the same turning limit (so the pilot can't reverse into the body either)
let PH = {};
function limitPilot(h){
    let v = h.vel, len = v.len(), prev = PH[h.id] != null ? PH[h.id] : h.rotation;
    if(len > 0.05){
        let sp = $Math.max(len, 0.5), rate = sp / (TURN_R * 0.75) * $Mathf.radDeg * $Time.delta;
        let a = $Angles.moveToward(prev, v.angle(), rate);
        v.trns(a, len); prev = a;
    }
    h.rotation = prev; PH[h.id] = prev;
}
function all0(){ let a = [headT]; for(let k in segT) a.push(segT[k]); return a; }
Events.on($EventType.ContentInitEvent, () => {
    // no unit-to-unit physics: overlapping segments pushed each other (and the head) about, and the worm mashed together
    for(let k in segT){ let t = segT[k]; t.controller = func($f12); t.aiController = prov($f13); t.playerControllable = false; t.physics = false; t.healFlash = false; }
    headT.aiController = prov($f14); headT.physics = false; headT.healFlash = false; headT.drawShields = false;
    all0().forEach($f15);
    // v14.55: immune to status effects - a boss under constant fire was permanently tinted by them (green, grey, black)
    let all = [headT]; for(let k in segT) all.push(segT[k]);
    // v14.61: nothing the Culmination fires hurts buildings directly (splash included); siegeHit() below deals a capped
    // share of each direct hit out of a per-team budget instead - units still take full damage
    let seen = new java.util.HashSet();
    let bdm = b => { if(b == null || seen.contains(b)) return; seen.add(b); b.buildingDamageMultiplier = 0; bdm(b.fragBullet); bdm(b.intervalBullet); };
    $Vars.content.units().each(cons($c16(bdm)));
    COLOSSUS = $Vars.content.statusEffect("synapse-culmination-colossus"); INVULN = $Vars.content.statusEffect("synapse-culmination-invulnerable");
    $Vars.content.statusEffects().each(cons($c17(all)));
});
Events.on($EventType.ClientLoadEvent, () => { iris = $Core.atlas.find("synapse-burning-god-iris"); });

// v14.59: phase 1 - an artificial lens: a ringed digital optic with rotating segments, a scanning line and a
// pixel-grid pupil. Phase 2+ - the lens is gone and the real eye shows: wet, bloodshot and fleshy, a slit pupil.
function drawEye(u){
    let fx = $Angles.trnsx(u.rotation, -2.5), fy = $Angles.trnsy(u.rotation, -2.5), cx = u.x + fx, cy = u.y + fy;
    let tx = u.aimX, ty = u.aimY, a = $Angles.angle(cx, cy, tx, ty);
    let ex = cx + $Angles.trnsx(a, 4), ey = cy + $Angles.trnsy(a, 4);
    let real = HOOK.phase2 != null && HOOK.phase2(u);
    $Draw.z($Layer.flyingUnitLow + 0.02);
    if(!real){
        let c = u.team.color, T = $Time.time;
        $Draw.color($Color.valueOf("0c0f16")); $Fill.circle(cx, cy, 16);
        $Lines.stroke(1.6, ca($Tmp.c1, c, 0.9)); $Lines.circle(cx, cy, 15);
        for(let k = 0; k < 8; k++){ let an = k * 45 + T * 0.8; $Lines.stroke(2.2, ca($Tmp.c1, c, 0.55 + 0.45 * $Mathf.absin(T + k * 9, 10, 1))); $Lines.arc(cx, cy, 12, 0.08, an); }
        $Lines.stroke(1, ca($Tmp.c1, $Color.valueOf("8ff6ff"), 0.8)); $Lines.poly(ex, ey, 6, 8, -T * 1.4);
        $Draw.color(ca($Tmp.c1, $Color.valueOf("8ff6ff"), 0.9));
        for(let gx = -1; gx <= 1; gx++) for(let gy = -1; gy <= 1; gy++) if((gx + gy + $Math.floor(T / 12)) % 2 == 0) $Fill.square(ex + gx * 2.4, ey + gy * 2.4, 1);
        let sy = $Mathf.sin(T * 0.06, 1, 13);
        $Lines.stroke(0.8, ca($Tmp.c1, c, 0.7)); $Lines.line(cx - $Math.sqrt($Math.max(0, 196 - sy * sy)), cy + sy, cx + $Math.sqrt($Math.max(0, 196 - sy * sy)), cy + sy);
        $Fill.light(ex, ey, 10, 9, ca($Tmp.c1, c, 0.6), ca($Tmp.c2, c, 0));
    }else{
        $Draw.color($Color.valueOf("e8d4c4")); $Fill.circle(cx, cy, 15.5);
        $Draw.color($Color.valueOf("a42a2a"));
        for(let k = 0; k < 9; k++){ let an = k * 40 + $Mathf.sin($Time.time * 0.02 + k, 1, 6); $Lines.stroke(0.9); $Lines.lineAngle(cx + $Angles.trnsx(an, 15), cy + $Angles.trnsy(an, 15), an + 180 + $Mathf.sin(k * 3.1, 1, 25), 7 + (k % 3) * 2); }
        if(iris != null && iris.found()){ $Draw.color($Color.valueOf("ffb0a0")); $Draw.rect(iris, ex, ey, 22, 22, $Time.time * 0.1); }
        $Draw.color($Color.valueOf("150406")); let p = 1 + $Mathf.absin($Time.time, 14, 0.6);
        $Fill.poly(ex, ey, 4, 1, a); $Draw.rect($Core.atlas.white(), ex, ey, 2.4 * p, 11, a);
        $Draw.color($Color.white, 0.7); $Fill.circle(ex - 3, ey + 4, 1.6);
        $Draw.color($Color.valueOf("5a1220"), 0.6); $Lines.stroke(2); $Lines.circle(cx, cy, 16);
    }
    $Draw.reset();
}

Events.on($EventType.WorldLoadEvent, () => {
    chains = {};
    if($Vars.net.client()) return;
    // a saved worm is rebuilt behind its head (old segments are cleared)
    $Time.run(2, $f18);
});
function kindOf(i){ return SEGS[i].name; }
function spawnChain(h){
    let list = [];
    for(let i = 0; i < N; i++){
        let d = FIRST + i * SPACE;
        let s = segT[kindOf(i)].spawn(h.team, $Mathf.clamp(h.x - $Angles.trnsx(h.rotation, d), 4, $Vars.world.unitWidth() - 4), $Mathf.clamp(h.y - $Angles.trnsy(h.rotation, d), 4, $Vars.world.unitHeight() - 4));
        s.rotation = h.rotation;
        list.push(s);
    }
    return list;
}
let rumble = 0, grind = 0;
Waking.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t5();
});
// v14.60: percentage damage (bullets with maxDamageFraction, e.g. Deicide, Longinus, Sunspear, Worldsplitter shards) does
// only a quarter of its usual damage to the Culmination, on top of Colossus - giant-killers stay giant-killers against
// the other bosses without deleting the final one. The hit already landed (UnitDamageEvent comes after it), so the
// difference is handed back: into the head's buffer shield (the guard sees less loss) or a segment's health.
const PCT_KEEP = 0.25;
require("kit").onDamageF("cul-pct", {bullet: bt => bt.maxDamageFraction > 0 && bt.maxDamageFraction < 0.5}, (e, b, u) => {
    if(u == null || b == null || !(u.type == headT || segSet.contains(u.type))) return;
    let dmg = $Math.min(b.damage, b.type.maxDamageFraction * u.maxHealth) / $Math.max(1, u.healthMultiplier), back = dmg * (1 - PCT_KEEP);
    if(u.type == headT) u.shield += back; else u.health = $Math.min(u.maxHealth, u.health + back);
});
module.exports = {siegeHit: siegeHit, selfHeal: selfHeal, guardReset: h => { LH[h.id] = h.health; }, setHealth: (h, v) => { h.health = v; LH[h.id] = v; }, head: headT, segments: segT, segSet: segSet, chains: () => chains, headOf: headOf, HT: HT, HS: HS, BOOST: BOOST, SEGS: SEGS, HOOK: HOOK};
function $t1(unit, rn, ph, r0){ try{ $b1(unit, rn, ph, r0); }catch(e){} }
function $b1(unit, rn, ph, r0){ HOOK.under(unit, rn, ph, r0); }
function $t2(unit){ try{ $b2(unit); }catch(e){} }
function $b2(unit){ drawEye(unit); }
function $t3(unit, idx, heal, art, broken){ try{ $b3(unit, idx, heal, art, broken); }catch(e){} }
function $b3(unit, idx, heal, art, broken){ lights(unit, idx, heal, art == null, broken); }
function $t4(e){ try{ return $b4(e); }catch(er){} }
function $b4(e){
        let b = e.source; if(b == null || !fromCul(b.owner)) return;
        siegeHit(b.team, e.build, b.damage * 0.3 + b.type.splashDamage * 0.1);
    }
function $t5(){ try{ $b5(); }catch(e){ Log.err("[Synapse] culmination: " + e); } }
function $b5(){
        let server = !$Vars.net.client();
        if(server){
            let seen = {};
            vis.ofType(headT, $c19(seen));
            for(let id in LH) if(!seen[id]){ delete LH[id]; delete ALLOW[id]; delete POOL[id]; delete SH[id]; }
            for(let id in chains){
                if(seen[id]) continue;
                chains[id].forEach($f20); delete HT[id]; delete HS[id]; delete BOOST[id]; delete PH[id];
                let segs = chains[id];
                delete chains[id];
                segs.forEach($f21);
            }
            if((grind += $Time.delta) >= 30){
                grind = 0;
                for(let id in chains) chains[id].forEach($f22);
            }
        }
        // the ground rumbles (everywhere): dust under random segments, shake near the camera
        if((rumble += $Time.delta) >= 10){
            rumble = 0;
            let cam = $Core.camera.position;
            vis.of("cul-seg", $f23, $c24(cam));
        }
    }
function $t6(h, s, i, dmg){ try{ $b6(h, s, i, dmg); }catch(e){} }
function $b6(h, s, i, dmg){ HOOK.segDamage(h, s, i, dmg); }
function $f7(){ return (UnitEntity.create()); }
function $c8(air, ground){ return u => u.checkTarget(air, ground); }
function $c9(ground){ return b => ground && !(b.block instanceof CoreB); }
function $c10(air, ground){ return u => u.checkTarget(air, ground); }
function $c11(ground){ return b => ground; }
function $f12(u){ return (segAI()); }
function $f13(){ return (segAI()); }
function $f14(){ return (headAI()); }
function $f15(t){ t.canBoost = false; t.hovering = true; t.canDrown = false; t.groundLayer = $Layer.flyingUnitLow; }
function $c16(bdm){ return t => { if(t.name.indexOf("synapse-culmination") == 0) t.weapons.each(cons($c25(bdm))); }; }
function $c17(all){ return s => { if(s != StatusEffects.boss && s != StatusEffects.none && s != COLOSSUS && s != INVULN) all.forEach($c26(s)); }; }
function $f18(){
        Groups.unit.each(cons($f27));
    }
function $c19(seen){ return h => {
                if(h.type != headT || h.dead) return;
                seen[h.id] = true;
                if(h.isPlayer()) limitPilot(h);
                let segs = chains[h.id];
                if(segs == null) segs = chains[h.id] = spawnChain(h);
                let el = HOOK.elevation != null ? HOOK.elevation(h) : 0;
                h.elevation = el > 0.5 || solidAhead(h) || h.onSolid() ? 1 : 0;
                for(let q = 0; q < segs.length; q++){ let sg = segs[q]; if(sg != null) sg.elevation = el > 0.5 || sg.onSolid() ? 1 : 0; }
                let px = h.x, py = h.y, gap = FIRST;
                for(let i = 0; i < segs.length; i++){
                    let s = segs[i];
                    if(s == null || !s.isValid()){
                        s = segs[i] = segT[kindOf(i)].spawn(h.team, px - $Angles.trnsx(h.rotation, gap), py - $Angles.trnsy(h.rotation, gap));
                    }
                    let dx = s.x - px, dy = s.y - py, len = $Math.sqrt(dx * dx + dy * dy);
                    if(len < 0.01){ dx = -$Angles.trnsx(h.rotation, 1); dy = -$Angles.trnsy(h.rotation, 1); len = 1; }
                    let nx = px + dx / len * gap, ny = py + dy / len * gap;
                    let lay = HOOK.layout != null ? HOOK.layout(h, i, s) : null;     // v14.58: phase 3 coil
                    if(lay != null){ nx = lay[0]; ny = lay[1]; }
                    // keep the body inside the map (units outside it die): on a small map the tail bunches at the edge
                    nx = $Mathf.clamp(nx, 4, $Vars.world.unitWidth() - 4); ny = $Mathf.clamp(ny, 4, $Vars.world.unitHeight() - 4);
                    s.set(nx, ny); s.vel.setZero();
                    s.rotation = lay != null ? lay[2] : $Angles.angle(nx, ny, px, py);
                    headOf[s.id] = h;
                    let r = role[SEGS[i].name];
                    if(s.health < s.maxHealth){                 // one shared life (armoured plates soak most of a hit)
                        let dmg = (s.maxHealth - s.health) * (r == "armored" ? ARMOR : 1);
                        h.health -= dmg;
                        if(HOOK.segDamage != null){ $t6(h, s, i, dmg); }
                        s.health = s.maxHealth;
                    }
                    if(r == "healing") selfHeal(h, h.maxHealth * HEAL * $Time.delta);
                    if(COLOSSUS != null && !s.hasEffect(COLOSSUS)) s.apply(COLOSSUS, 1e9);
                    px = nx; py = ny; gap = SPACE;
                }
                if(COLOSSUS != null && !h.hasEffect(COLOSSUS)) h.apply(COLOSSUS, 1e9);
                let cut = HOOK.cutscene != null && HOOK.cutscene(h);
                if(cut){
                    // changing phase: untouchable and silent - no weapon fires
                    [h].concat(segs).forEach($f28);
                }
                guard(h);
                if(h.health <= 0) realKill(h);
            }; }
function $f20(s){ if(s != null) delete headOf[s.id]; }
function $f21(s, i){ return ($Time.run(4 + i * 4, $c29(s))); }
function $f22(s){ if(s.isValid()) Damage.damage(s.team, s.x, s.y, 70, 9000, false, false, true); }
function $f23(t){ return (segSet.contains(t)); }
function $c24(cam){ return s => {
                if(!segSet.contains(s.type)) return;
                if($Mathf.chance(0.25)){
                    let t = s.tileOn(), c = t != null ? $Tmp.c1.set(t.floor().mapColor) : $Tmp.c1.set($Color.gray);
                    for(let k = 0; k < 3; k++) Fx.unitLand.at(s.x + $Mathf.range(40), s.y + $Mathf.range(40), 0, c);
                }
                if(s.dst(cam.x, cam.y) < 400) Effect.shake(1.6, 12, s.x, s.y);
            }; }
function $c25(bdm){ return w => bdm(w.bullet); }
function $c26(s){ return t => t.immunities.add(s); }
function $f27(u){ if(segSet.contains(u.type)) u.remove(); }
function $f28(u){ if(u == null) return; if(INVULN != null) u.apply(INVULN, 30);
                        for(let q = 0; q < u.mounts.length; q++){ let m = u.mounts[q]; m.reload = $Math.max(m.reload, m.weapon.reload); m.shoot = false; } }
function $c29(s){ return () => { if(s.isValid()){ Fx.massiveExplosion.at(s.x, s.y); Effect.shake(6, 20, s.x, s.y); s.remove(); } }; }
})();
