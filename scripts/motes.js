const $Color = Color, $EventType = EventType, $Vars = Vars, $Mathf = Mathf, $Angles = Angles, $Layer = Layer, $Math = Math, $Time = Time, $Draw = Draw, $Fill = Fill, $Units = Units, $Fx = Fx, $Sounds = Sounds, $Interp = Interp, $Lines = Lines, $StatusEffects = StatusEffects;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.83: the mote line (gen_v193).
//  * Wisp / Haze are hovercraft: when a wall, building or cliff is under or ahead of the hull they rise (elevation 1, so
//    they pass over it) and grow green organic legs that walk them across; on open ground the legs fold away.
//  * Haze: two tentacles at the bow undulate (segment chain with a travelling wave and whip lag, v14.84) and slap
//    enemies in reach (damage + a shove), one after the other.
//  * Pall: its homing orbs stick where they hit and drain the target every half second, healing the Pall.
//  * Sporelings (baby crawlers): when one bursts it leaves a cloud of green gas (choking, infected, spore-slowed).
//  * Leechlings: latch on to an enemy, drain it straight through armour and keep what they drain (max health grows).
//  * Blight: animated mechanical eyes that track the nearest enemy and blink their iris shutters; it can land and lock
//    down as a base (Entrenched: cannot move, takes far less damage) - the boost key toggles it when piloted, the AI
//    locks when enemies come close and lifts off when they are gone.
(function(){
let kit = require("kit");
const GR = [$Color.valueOf("2b4029"), $Color.valueOf("3a5538"), $Color.valueOf("5c8a4c"), $Color.valueOf("86bd62"), $Color.valueOf("b8e686")];
const GLOW = $Color.valueOf("98ffa9"), MET = $Color.valueOf("8a8c98"), MET2 = $Color.valueOf("5b5d6a"), DARK = $Color.valueOf("2e3038");
let PL = null, CO = null, PN = null, PX = null, HI = null, PM = null, BF = null, MU = null, CST = null;
let WI = null, HZ = null, PA = null, BL = null, PE = null, SP = null, LE = null, ENT = null, ORB = null;
const ORBSET = [];
// v14.85: eye / socket / panel spots painted by tools/motes3.py (world units from the sprite centre, x right, y forward)
const EYED = require("moteeyes-data");
const S = {}, ORBS = [], CLOUDS = [];
let v1 = new Vec2(), v2 = new Vec2();

Events.on($EventType.ContentInitEvent, () => {
    let c = $f3;
    WI = c("wisp"); HZ = c("haze"); PA = c("pall"); BL = c("blight"); PE = c("pestis"); SP = c("sporeling"); LE = c("leechling");
    PL = c("plague"); CO = c("contagion"); PN = c("pandemic"); PX = c("pox"); HI = c("hirudo"); PM = c("plague-missile"); BF = c("blowfly"); MU = c("plaguegrub");
    CST = $Vars.content.statusEffect("synapse-contagion-rot");
    ENT = $Vars.content.statusEffect("synapse-entrenched");
    // crawlers hunt: run straight at the nearest enemy within 200 (else follow the path to the enemy core); the
    // sporeling's death charge fires itself once something is in reach
    let hunt = $f4;
    [SP, LE].forEach($c5(hunt));
    [PA, PE, MU].forEach($f6);   // any mote-line *-orb sticks
    ORBSET.forEach($f7);
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in S) delete S[k]; for(let k in LIDS) delete LIDS[k]; ORBS.length = 0; CLOUDS.length = 0; });
Events.on($EventType.UnitDestroyEvent, e => {
    let u = e.unit; if(u == null) return;
    if(u.type == SP && CLOUDS.length < 80) CLOUDS.push({x: u.x, y: u.y, team: u.team, t: 300, k: 0, seed: u.id});
    // v14.86: a brood missile bursts into five blowflies
    if(u.type == PM && BF != null && !$Vars.net.client()){
        let have = 0; Groups.unit.each(cons(o => { if(o.type == BF && o.team == u.team) have++; }));
        for(let i = 0; i < 5 && have + i < 150; i++){      // at most 150 blowflies per team from missiles
            let f = BF.spawn(u.team, u.x + $Mathf.range(10), u.y + $Mathf.range(10)); f.rotation = u.rotation + $Mathf.range(60);
            f.vel.trns(f.rotation, 2);
        }
    }
    delete S[u.id]; delete LIDS[u.id];
});

// ------------------------------------------------------------------ hovercraft legs
function loc(u, p, out){ return out.set(u.x + $Angles.trnsx(u.rotation - 90, p[0], p[1]), u.y + $Angles.trnsy(u.rotation - 90, p[0], p[1])); }
function bodyZ(u){ let t = u.type; return u.elevation > 0.5 ? (t.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit) : t.groundLayer + $Mathf.clamp(u.hitSize / 4000, 0, 0.01); }
function blocked(x, y){ let t = $Vars.world.tileWorld(x, y); return t == null || t.solid() || t.legSolid(); }
function obstacle(u){
    let r = u.hitSize * 0.5;
    if(blocked(u.x, u.y)) return true;
    for(let k = 0; k < 8; k++){ let a = k * 45; if(blocked(u.x + $Angles.trnsx(a, r), u.y + $Angles.trnsy(a, r))) return true; }
    let sp = u.vel.len();
    if(sp > 0.01){ let d = r + 6 + sp * 10; if(blocked(u.x + u.vel.x / sp * d, u.y + u.vel.y / sp * d)) return true; }
    return false;
}
function hoverLegs(u, n){
    let s = S[u.id] || (S[u.id] = {k: 0, legs: []});
    if(s.legs.length == 0) for(let i = 0; i < n; i++) s.legs.push({x: u.x, y: u.y, sx: 0, sy: 0, fx: u.x, fy: u.y, t: 1});
    if(obstacle(u)){ u.elevation = 1; s.k = $Math.min(1, s.k + $Time.delta / 25); }
    else{ s.k = $Math.max(0, s.k - $Time.delta / 30); u.elevation = s.k > 0.05 ? $Math.min(u.elevation, s.k) : 0; }
    let maxL = u.hitSize * 1.5;      // v14.85: a foot never stays further than this from its hip
    if(s.k <= 0){ for(let i = 0; i < n; i++){ let L = s.legs[i]; L.x = L.fx = u.x; L.y = L.fy = u.y; L.t = 1; } return; }
    let stride = u.hitSize * 0.6;
    for(let i = 0; i < n; i++){
        let L = s.legs[i], a = u.rotation + legAng(i, n), reach = u.hitSize * (0.7 + 0.75 * s.k);   // v14.84: feet well clear of the wider skirt
        v1.set(u.x + $Angles.trnsx(a, reach) + u.vel.x * 7, u.y + $Angles.trnsy(a, reach) + u.vel.y * 7);
        let far = $Mathf.dst(L.x, L.y, u.x, u.y) > maxL;
        if(L.t < 1){ if(far){ L.fx = v1.x; L.fy = v1.y; } L.t = $Math.min(1, L.t + $Time.delta / (far ? 4 : 8)); L.x = $Mathf.lerp(L.sx, L.fx, L.t); L.y = $Mathf.lerp(L.sy, L.fy, L.t); }
        else{
            let grp = i % 2, busy = false;
            for(let j = 0; j < n; j++) if(j % 2 != grp && s.legs[j].t < 1) busy = true;
            if((far || !busy) && $Mathf.dst(L.x, L.y, v1.x, v1.y) > stride){ L.sx = L.x; L.sy = L.y; L.fx = v1.x; L.fy = v1.y; L.t = 0; }
            if(s.k < 1){ L.x = $Mathf.lerp(L.x, v1.x, 0.25); L.y = $Mathf.lerp(L.y, v1.y, 0.25); }
        }
    }
}
// v14.84: legs i < n/2 on the left (+30..+150 from the heading), the rest mirrored on the right (-30..-150)
function legAng(i, n){ let half = n / 2, j = i % half, sp = 120 / $Math.max(1, half - 1), a = 30 + j * sp; return i < half ? a : -a; }
function organic(x1, y1, x2, y2, w1, w2){
    // a tapered green limb with a dark rim and a light ridge
    let a = $Angles.angle(x1, y1, x2, y2);
    let px = $Angles.trnsx(a + 90, 1), py = $Angles.trnsy(a + 90, 1);
    $Draw.color(GR[0]); $Fill.quad(x1 + px * (w1 + 0.7), y1 + py * (w1 + 0.7), x1 - px * (w1 + 0.7), y1 - py * (w1 + 0.7), x2 - px * (w2 + 0.7), y2 - py * (w2 + 0.7), x2 + px * (w2 + 0.7), y2 + py * (w2 + 0.7));
    $Draw.color(GR[2]); $Fill.quad(x1 + px * w1, y1 + py * w1, x1 - px * w1, y1 - py * w1, x2 - px * w2, y2 - py * w2, x2 + px * w2, y2 + py * w2);
    $Draw.color(GR[3]); $Fill.quad(x1 + px * w1 * 0.7, y1 + py * w1 * 0.7, x1 + px * w1 * 0.1, y1 + py * w1 * 0.1, x2 + px * w2 * 0.1, y2 + py * w2 * 0.1, x2 + px * w2 * 0.7, y2 + py * w2 * 0.7);
}
function knob(x, y, r){ $Draw.color(GR[0]); $Fill.circle(x, y, r + 0.7); $Draw.color(GR[2]); $Fill.circle(x, y, r); $Draw.color(GR[4]); $Fill.circle(x - r * 0.3, y + r * 0.3, r * 0.35); }
function drawLegs(u, n){
    let s = S[u.id]; if(s == null || s.k <= 0) return;
    $Draw.z($Layer.flyingUnitLow - 0.02);
    let th = u.hitSize * 0.095 * s.k;
    for(let i = 0; i < n; i++){
        let L = s.legs[i]; if(L == null) continue;
        let a = u.rotation + legAng(i, n), hx = u.x + $Angles.trnsx(a, u.hitSize * 0.38), hy = u.y + $Angles.trnsy(a, u.hitSize * 0.38);
        let fx = L.x, fy = L.y + $Mathf.slope(L.t) * 4;
        let dd = $Mathf.dst(hx, hy, fx, fy), lim = u.hitSize * 1.2;
        if(dd > lim){ fx = hx + (fx - hx) * lim / dd; fy = hy + (fy - hy) * lim / dd; }   // drawn reach is capped too
        let d = $Mathf.dst(hx, hy, fx, fy), up = $Math.max(3, u.hitSize * 0.5 * s.k - d * 0.3);
        let jx = (hx + fx) / 2 + $Angles.trnsx(a, up * 0.2), jy = (hy + fy) / 2 + up * 0.55;
        organic(hx, hy, jx, jy, th * 1.2, th);
        organic(jx, jy, fx, fy, th, th * 0.35);
        knob(jx, jy, th * 1.1); knob(hx, hy, th * 1.3);
    }
    $Draw.reset();
}

// ------------------------------------------------------------------ Haze tentacles
// v14.84: each tentacle is a chain of NSEG segments. Every tick each segment eases toward a target angle - fast at the
// root, slow at the tip - so motion ripples down the arm (follow-through and whip lag for free). Idle targets carry a
// travelling sine wave (the arm undulates and curls); during a slap the root swings out to the side, then sweeps through
// the target while the lagging tip cracks across it.
const TLEN = 2.6, SLAP = 22, TCD = 46, NSEG = 10;
function tentacles(u){
    let s = S[u.id] || (S[u.id] = {k: 0, legs: []});
    if(s.tt == null) s.tt = [{p: -1, cd: 0, side: 1, ph: 0}, {p: -1, cd: 23, side: -1, ph: 2.1}];
    let len = u.hitSize * TLEN;
    for(let i = 0; i < 2; i++){
        let T = s.tt[i]; T.cd -= $Time.delta;
        let tp = EYED["synapse-haze"] && EYED["synapse-haze"].tent ? EYED["synapse-haze"].tent[i] : [T.side * u.hitSize * 0.32, u.hitSize * 0.3];
        loc(u, [$Math.abs(tp[0]) * T.side, tp[1]], v1); let rx = v1.x, ry = v1.y;
        T.rx = rx; T.ry = ry;
        if(T.p >= 0){
            let was = T.p;
            T.p += $Time.delta / SLAP;
            if(was < 0.4 && T.p >= 0.4 && !$Vars.headless) kit.sound("tether-lash").at(rx, ry, $Mathf.random(0.9, 1.15), 0.75);
            if(!T.hit && T.p >= 0.6 && !$Vars.net.client()){
                T.hit = true;
                let tx = T.tx, ty = T.ty, sweep = u.rotation + T.side * 70;
                $Units.nearbyEnemies(u.team, tx - 16, ty - 16, 32, 32, $c8(tx, ty, sweep));
                Damage.damage(u.team, tx, ty, 10, 120, false, false, true);
                $Fx.hitBulletBig.at(tx, ty, sweep, GLOW);
                if(!$Vars.headless) $Sounds.explosionDull.at(tx, ty, 1.5, 0.45);
            }
            if(T.p >= 1){ T.p = -1; T.cd = TCD; }
        }else if(T.cd <= 0 && !$Vars.net.client()){
            let t = $Units.closestTarget(u.team, rx, ry, len, boolf($f9), boolf($f10));
            if(t != null){ T.p = 0; T.hit = false; T.tx = t.x; T.ty = t.y; T.ta = $Angles.angle(rx, ry, t.x, t.y); T.td = $Math.min(len, $Mathf.dst(rx, ry, t.x, t.y)); }
        }
        animTent(u, T, len);
    }
}
function animTent(u, T, len){
    if(T.seg == null){ T.seg = []; for(let k = 0; k < NSEG; k++) T.seg.push(u.rotation - T.side * 30); T.L = len * 0.55; }
    T.ph += $Time.delta * 0.11;      // own phase clock (wave travels tip-ward)
    let tgtL, base, curl, amp;
    if(T.p >= 0){
        let p = T.p;
        // wind-up: swing out to the side and coil; strike: sweep through the target, arm fully stretched
        let o = -T.side;     // outward: the right-hand arm (side 1) winds up to the right, then sweeps across to the left
        base = p < 0.4 ? T.ta + o * $Mathf.lerp(0, 80, $Interp.pow2Out.apply(p / 0.4)) : T.ta + o * $Mathf.lerp(80, -50, $Interp.pow3In.apply((p - 0.4) / 0.6));
        curl = p < 0.4 ? T.side * 9 : o * 4;
        amp = 0; tgtL = p < 0.4 ? T.td * 0.75 : T.td;
    }else{
        base = u.rotation - T.side * (32 + 10 * $Math.sin(T.ph * 0.35 + u.id));   // splayed outward
        curl = T.side * 4.5; amp = 26; tgtL = len * 0.55;                                          // tips hook back in
    }
    T.L = $Mathf.lerpDelta(T.L, tgtL, T.p >= 0 ? 0.3 : 0.08);
    for(let k = 0; k < NSEG; k++){
        let f = k / (NSEG - 1);
        let target = base + curl * k + amp * f * $Math.sin(T.ph - k * 0.8);
        let rate = (T.p >= 0 ? 0.55 : 0.3) * (1 - f * 0.78);
        T.seg[k] = $Angles.moveToward(T.seg[k], target, $Math.max(0.5, $Math.abs($Angles.angleDist(T.seg[k], target)) * $Math.min(1, rate * $Time.delta)));
    }
}
function drawTentacles(u){
    let s = S[u.id]; if(s == null || s.tt == null) return;
    $Draw.z($Layer.flyingUnitLow - 0.01);
    for(let i = 0; i < 2; i++){
        let T = s.tt[i]; if(T.rx == null || T.seg == null) continue;
        let px = T.rx, py = T.ry, w0 = u.hitSize * 0.12, sl = T.L / NSEG;
        for(let k = 0; k < NSEG; k++){
            let f0 = k / NSEG, f1 = (k + 1) / NSEG;
            let x = px + $Angles.trnsx(T.seg[k], sl), y = py + $Angles.trnsy(T.seg[k], sl);
            organic(px, py, x, y, w0 * (1 - f0 * 0.8), w0 * (1 - f1 * 0.8));
            // suckers along the inner edge
            if(k % 2 == 1 && k < NSEG - 1){
                let w = w0 * (1 - f1 * 0.8);
                $Draw.color(GR[4], 0.85); $Fill.circle(x + $Angles.trnsx(T.seg[k] - 90 * T.side, w * 0.45), y + $Angles.trnsy(T.seg[k] - 90 * T.side, w * 0.45), w * 0.32);
            }
            px = x; py = y;
        }
        knob(T.rx, T.ry, w0 * 1.1);
    }
    $Draw.reset();
}

// ------------------------------------------------------------------ Pall orbs, sporeling gas, leechlings
function orbsUpdate(){
    for(let i = ORBS.length - 1; i >= 0; i--){
        let O = ORBS[i]; O.t -= $Time.delta; O.k -= $Time.delta;
        if(O.t <= 0 || O.e == null || O.e.dead || !O.e.isAdded()){ ORBS.splice(i, 1); continue; }
        if(O.k <= 0 && !$Vars.net.client()){
            O.k = 30;
            let dmg = 110; O.e.damage(dmg);
            if(O.o != null && !O.o.dead && O.o.heal) O.o.heal(dmg);
            let x = O.e.x + $Angles.trnsx(O.e.rotation + O.a, O.r), y = O.e.y + $Angles.trnsy(O.e.rotation + O.a, O.r);
            $Fx.healWaveDynamic.at(x, y, 5); if(O.o != null && !O.o.dead) $Fx.chainLightning.at(x, y, 0, GLOW, O.o);
        }
    }
}
function cloudsUpdate(){
    let ch = $Vars.content.statusEffect("synapse-choking"), inf = $Vars.content.statusEffect("synapse-infected");
    for(let i = CLOUDS.length - 1; i >= 0; i--){
        let C = CLOUDS[i]; C.t -= $Time.delta; C.k -= $Time.delta;
        if(C.t <= 0){ CLOUDS.splice(i, 1); continue; }
        if(C.k <= 0 && !$Vars.net.client()){
            C.k = 20;
            $Units.nearbyEnemies(C.team, C.x - 40, C.y - 40, 80, 80, $c11(C, ch, inf));
        }
    }
}
function leechUpdate(u){
    let s = S[u.id] || (S[u.id] = {});
    if(s.base == null) s.base = u.maxHealth;
    let e = s.on;
    if(e != null && (e.dead || !e.isAdded())){ s.on = null; e = null; }
    if(e == null){
        if($Vars.net.client()) return;
        let t = $Units.closestEnemy(u.team, u.x, u.y, u.hitSize * 0.5 + 40, boolf($f12));
        if(t != null && u.within(t, (u.hitSize + t.hitSize) / 2 + 5)){ s.on = t; s.a = $Angles.angle(t.x, t.y, u.x, u.y) - t.rotation; s.k = 0; if(!$Vars.headless) kit.sound("acid-spit").at(u.x, u.y, 0.55, 0.6); }
        return;
    }
    let a = e.rotation + s.a, r = e.hitSize * 0.5 + u.hitSize * 0.25;
    u.set(e.x + $Angles.trnsx(a, r), e.y + $Angles.trnsy(a, r)); u.vel.setZero(); u.rotation = a + 180;
    s.k -= $Time.delta;
    if(s.k <= 0 && !$Vars.net.client()){
        s.k = 15;
        let drain = $Math.min(3000, 120 + e.maxHealth * 0.006);
        e.damagePierce(drain);                                          // straight through armour
        u.maxHealth = $Math.min(s.base * 4, u.maxHealth + drain * 0.25);
        u.heal(drain);
        $Fx.healWaveDynamic.at(u.x, u.y, 4);
    }
}

// ------------------------------------------------------------------ Blight / Pestis: eyes, lock-down, leech panel
// v14.85: Pestis is a bigger Blight (same eyes, lock-down and panel). Eye / panel spots come from moteeyes-data.js.
// Anchored (fully locked): the central panel slides open and its leech laser fires (mount held otherwise), and
// monoline.js builds faster and keeps more broods (anchored(u) below).
const ALIVE = boolf(e => !e.dead), GROUNDED = boolf(e => !e.dead && e.isGrounded()), YES = boolf(b => true), own = u => $Math.max(u.type.maxRange, 80) + u.hitSize / 2 + 16;
let PREY = {}; Events.on($EventType.WorldLoadEvent, () => { PREY = {}; });
function broodUpdate(u){
    let s = S[u.id] || (S[u.id] = {lock: false, lt: 0, idle: 0, eyes: [], pan: 0});
    let local = u.isPlayer() && u == $Vars.player.unit() && !$Vars.headless;
    if(local && Core.input.keyTap(Binding.boost)) s.lock = !s.lock;
    else if(!u.isPlayer() && !$Vars.net.client()){
        if((s.fn = (s.fn || 0) - $Time.delta) <= 0){ s.fn = 15; s.foe = $Units.closestTarget(u.team, u.x, u.y, own(u), ALIVE, YES); }
        let foe = s.foe;
        if(foe != null){ s.lock = true; s.idle = 0; }
        else if(s.lock){ s.idle += $Time.delta; if(s.idle > 240) s.lock = false; }
    }
    let was = s.lt;
    s.lt = $Mathf.approachDelta(s.lt, s.lock ? 1 : 0, 1 / 50);
    if(s.lt > 0){
        u.vel.scl(1 - s.lt);
        if(ENT != null) u.apply(ENT, 20);
        u.elevation = $Math.max(0, 1 - s.lt);
        if(was < 1 && s.lt >= 1){ $Fx.unitLand.at(u.x, u.y, u.hitSize / 6, u.floorOn().mapColor); Effect.shake(3, 20, u.x, u.y); if(!$Vars.headless) $Sounds.mechStepHeavy.at(u.x, u.y, 0.6, 1.2); }
    }
    let op = s.pan;
    s.pan = $Mathf.approachDelta(s.pan, s.lt >= 0.99 ? 1 : 0, 1 / 30);
    if(op < 0.5 && s.pan >= 0.5 && !$Vars.headless) $Sounds.door.at(u.x, u.y, 0.7, 0.8);
    // the leech laser only fires with the panel open
    for(let i = 0; i < u.mounts.length; i++){
        let m = u.mounts[i];
        if(m.weapon.name.endsWith("-leech") && s.pan < 0.9) m.reload = $Math.max(m.reload, m.weapon.reload * 0.5);
    }
    if((s.tn = (s.tn || 0) - $Time.delta) <= 0){ s.tn = 10; s.target = $Units.closestTarget(u.team, u.x, u.y, own(u), ALIVE, YES); }
    let ME = (EYED[u.type.name] || {}).mech_eyes || [];
    if(s.eyes.length != ME.length){ s.eyes = []; for(let i = 0; i < ME.length; i++) s.eyes.push({b: 0, next: 60 + $Math.random() * 240, px: 0, py: 0}); }
    for(let i = 0; i < s.eyes.length; i++){
        let E = s.eyes[i];
        E.next -= $Time.delta; if(E.next <= 0){ E.b = 1; E.next = 180 + $Math.random() * 300; }
        E.b = $Math.max(0, E.b - $Time.delta / 14);
    }
}
function broodDraw(u){
    let s = S[u.id]; if(s == null) return;
    let D = EYED[u.type.name] || {};
    let z = bodyZ(u) + 0.002, R = u.hitSize * 0.5 * 0.92, tc = u.team.color;
    if(s.lt > 0){            // anchor roots when landing / locked
        $Draw.z(bodyZ(u) - 0.01);
        for(let k = 0; k < 8; k++){
            let a = u.rotation + 22.5 + k * 45, x1 = u.x + $Angles.trnsx(a, R * 0.8), y1 = u.y + $Angles.trnsy(a, R * 0.8);
            let x2 = u.x + $Angles.trnsx(a + 8, R * (0.8 + 0.55 * s.lt)), y2 = u.y + $Angles.trnsy(a + 8, R * (0.8 + 0.55 * s.lt));
            organic(x1, y1, x2, y2, R * 0.08, R * 0.03); knob(x2, y2, R * 0.03 + 0.6);
        }
    }
    $Draw.z(z);
    // leech panel: two armoured halves slide apart over a glowing emitter
    if(D.panel){
        loc(u, D.panel, v2); let px = v2.x, py = v2.y, pr = D.panel[2], o = $Interp.pow2Out.apply(s.pan);
        if(o > 0.02){
            $Draw.color(GR[1]); $Fill.circle(px, py, pr * 0.8);
            $Draw.color(GLOW, 0.6 + 0.4 * o); $Fill.circle(px, py, pr * 0.5 * o);
            $Draw.color($Color.white, 0.7 * o); $Fill.circle(px, py, pr * 0.2 * o);
            Drawf.light(px, py, pr * 8 * o, GLOW, 0.8);
        }
        for(let h = -1; h <= 1; h += 2){
            let off = h * pr * 1.05 * o, w = pr, cx = px + $Angles.trnsx(u.rotation - 90, off + h * w * 0.5), cy = py + $Angles.trnsy(u.rotation - 90, off + h * w * 0.5);
            $Draw.color(MET2); $Fill.rect(cx, cy, w * 1.02, pr * 2, u.rotation - 90);
            $Draw.color(MET); $Fill.rect(cx, cy + 0.0, w * 0.8, pr * 1.7, u.rotation - 90);
            $Draw.color(GR[2]); $Fill.rect(cx + $Angles.trnsx(u.rotation - 90, -h * w * 0.3), cy + $Angles.trnsy(u.rotation - 90, -h * w * 0.3), w * 0.12, pr * 1.2, u.rotation - 90);
        }
    }
    let ME = D.mech_eyes || [];
    for(let i = 0; i < ME.length; i++){
        let E = s.eyes[i]; if(E == null) continue;
        loc(u, ME[i], v2); let x = v2.x, y = v2.y, r = ME[i][2];
        $Draw.color(DARK); $Fill.circle(x, y, r * 1.08);
        $Draw.color(MET2); $Lines.stroke(r * 0.22); $Lines.circle(x, y, r * 0.98);
        $Draw.color(MET);
        for(let b = 0; b < 6; b++){ let ba = b * 60 + u.rotation; $Fill.circle(x + $Angles.trnsx(ba, r * 0.98), y + $Angles.trnsy(ba, r * 0.98), r * 0.09); }
        let tx = x, ty = y;
        if(s.target != null){ let ta = $Angles.angle(x, y, s.target.x, s.target.y); tx = x + $Angles.trnsx(ta, r * 0.26); ty = y + $Angles.trnsy(ta, r * 0.26); }
        E.px = $Mathf.lerpDelta(E.px, tx - x, 0.12); E.py = $Mathf.lerpDelta(E.py, ty - y, 0.12);
        let ix = x + E.px, iy = y + E.py;
        $Draw.color(tc); $Fill.circle(ix, iy, r * 0.58);                        // the iris carries the team colour
        $Draw.color(DARK); $Fill.circle(ix, iy, r * 0.27);
        $Draw.color($Color.white, 0.8); $Fill.circle(ix - r * 0.17, iy + r * 0.17, r * 0.09);
        Drawf.light(ix, iy, r * 6, tc, 0.6);
        let shut = E.b > 0 ? $Mathf.slope(E.b) : 0;
        if(shut > 0.01){
            $Draw.color(MET2);
            for(let b = 0; b < 6; b++){
                let a0 = b * 60 + 30, a1 = a0 + 60, ro = r * 0.95, ri = r * (1 - shut) * 0.9;
                $Fill.quad(x + $Angles.trnsx(a0, ro), y + $Angles.trnsy(a0, ro), x + $Angles.trnsx(a1, ro), y + $Angles.trnsy(a1, ro),
                          x + $Angles.trnsx(a1 - 20, ri), y + $Angles.trnsy(a1 - 20, ri), x + $Angles.trnsx(a0 - 20, ri), y + $Angles.trnsy(a0 - 20, ri));
            }
        }
    }
    if(s.lt > 0.95){ $Draw.color(GLOW, 0.25 + $Mathf.absin($Time.time, 8, 0.15)); $Lines.stroke(1.5); $Lines.circle(u.x, u.y, R * 1.05); }
    $Draw.reset();
}
function anchored(u){ let s = S[u.id]; return s != null && s.lt >= 0.99; }

// ------------------------------------------------------------------ small living eyes (team colour), every mote-line unit
// v14.85: the mote line has no team-colour paint - its eyes tell the team. They look where the unit aims (or ahead),
// dart about a little and blink (lids close from the top).
const LIDS = {};
const LID = $Color.valueOf("989aa4");
function smallEyes(u){
    let D = EYED[u.type.name]; if(D == null || D.eyes == null) return;
    let L = LIDS[u.id] || (LIDS[u.id] = {next: 60 + $Math.random() * 200, b: 0, lx: 0, ly: 0, dart: 0, dx: 0, dy: 0});
    L.next -= $Time.delta; if(L.next <= 0){ L.b = 1; L.next = 150 + $Math.random() * 260; }
    L.b = $Math.max(0, L.b - $Time.delta / 9);
    L.dart -= $Time.delta; if(L.dart <= 0){ L.dart = 40 + $Math.random() * 90; L.dx = $Mathf.range(0.5); L.dy = $Mathf.range(0.5); }
    let ang = u.isShooting ? $Angles.angle(u.x, u.y, u.aimX, u.aimY) : u.vel.len() > 0.05 ? u.vel.angle() : u.rotation;
    L.lx = $Mathf.lerpDelta(L.lx, $Angles.trnsx(ang, 1) + L.dx, 0.15); L.ly = $Mathf.lerpDelta(L.ly, $Angles.trnsy(ang, 1) + L.dy, 0.15);
    $Draw.z(bodyZ(u) + 0.0015);
    let shut = L.b > 0 ? $Mathf.slope(L.b) : 0, tc = u.team.color;
    for(let i = 0; i < D.eyes.length; i++){
        let e = D.eyes[i]; loc(u, e, v2); let x = v2.x, y = v2.y, r = e[2];
        $Draw.color(DARK); $Fill.circle(x, y, r);
        let ix = x + L.lx * r * 0.3, iy = y + L.ly * r * 0.3;
        $Draw.color(tc); $Fill.circle(ix, iy, r * 0.72);
        $Draw.color(DARK); $Fill.circle(ix + L.lx * r * 0.1, iy + L.ly * r * 0.1, r * 0.32);
        $Draw.color($Color.white, 0.75); $Fill.circle(ix - r * 0.25, iy + r * 0.25, $Math.max(0.2, r * 0.14));
        if(shut > 0.02){                                              // lid
            $Draw.color(LID); let h = r * 2 * shut;
            let fx = $Angles.trnsx(u.rotation, r - h / 2), fy = $Angles.trnsy(u.rotation, r - h / 2);
            $Fill.rect(x + fx, y + fy, h, r * 2.1, u.rotation);
        }
    }
    $Draw.reset();
}

// v14.87: hover thrusters (Murrain): glowing nozzles that flare while it moves and over water
function thrusters(u){
    let D = EYED[u.type.name]; if(D == null || D.thrusters == null) return;
    let s = S[u.id] || (S[u.id] = {});
    s.th = (s.th || 0) + $Time.delta;
    let fl = u.floorOn(), wet = fl != null && fl.isLiquid ? 1 : 0, mv = $Mathf.clamp(u.vel.len() / $Math.max(0.1, u.type.speed));
    let k = 0.55 + 0.25 * mv + 0.2 * wet;
    $Draw.z(bodyZ(u) + 0.0011);
    for(let i = 0; i < D.thrusters.length; i++){
        let e = D.thrusters[i]; loc(u, e, v2); let r = e[2], f = 0.85 + 0.15 * $Math.sin(s.th * 0.6 + i * 1.7);
        $Draw.color(GLOW, 0.22 * k); $Fill.circle(v2.x, v2.y, r * 2.8 * f);       // jet wash
        $Draw.color(GR[3], 0.95 * k); $Fill.circle(v2.x, v2.y, r * 1.25 * f);
        $Draw.color($Color.white, 0.85 * k); $Fill.circle(v2.x, v2.y, r * 0.6 * f);
        Drawf.light(v2.x, v2.y, r * 10 * k, GLOW, 0.7);
    }
    if(wet > 0 && (s.th % 12) < $Time.delta && !$Vars.headless) $Fx.ripple.at(u.x, u.y, u.hitSize / 4, fl.mapColor);
    $Draw.reset();
}

// ------------------------------------------------------------------ Haze: corroding aura
// v14.85: enemies within AURA of a Haze are sapped, corroded and spore-slowed (refreshed every half second).
const AURA = 64;
function hazeAura(u){
    let s = S[u.id]; if(s == null) return;
    s.au = (s.au || 0) - $Time.delta;
    if(s.au > 0 || $Vars.net.client()) return;
    s.au = 30;
    $Units.nearbyEnemies(u.team, u.x - AURA, u.y - AURA, AURA * 2, AURA * 2, $c13(u));
}
function drawAura(u){
    let s = S[u.id]; if(s == null) return;
    s.ap = (s.ap || 0) + $Time.delta;
    $Draw.z($Layer.groundUnit - 1);
    let p = (s.ap % 90) / 90;
    $Draw.color(GR[3], 0.10); $Fill.circle(u.x, u.y, AURA);
    $Draw.color(GR[4], 0.35 * (1 - p)); $Lines.stroke(1.4); $Lines.circle(u.x, u.y, AURA * (0.35 + 0.65 * p));
    $Draw.color(GR[3], 0.4); $Lines.stroke(1); $Lines.dashCircle(u.x, u.y, AURA);
    $Draw.reset();
}

// ================================================================== v14.86: the plague tier
// Plague jaws (two mandibles chomp: idle chew, fast snapping while it fights), Contagion contact spread, Pox / Hirudo
// fangs + bite, the Pandemic's slam tentacle. Spots from moteeyes-data.js (motes3.py).
const MOTE_LINE = {};
["mote", "wisp", "haze", "miasma", "pall", "blight", "pestis", "plague", "contagion", "pandemic", "sporeling", "leechling",
 "blowfly", "plague-missile", "plaguegrub", "pox", "hirudo"].forEach(n => MOTE_LINE["synapse-" + n] = true);
let JAW = null;
function jawDraw(u){
    let D = EYED[u.type.name]; if(D == null || D.jaw == null || D.jawSize == null) return;
    if(JAW == null) JAW = Core.atlas.find("synapse-plague-jaw");
    let s = S[u.id] || (S[u.id] = {});
    s.jp = (s.jp || 0) + $Time.delta * (u.isShooting ? 0.22 : 0.05);
    let open = u.isShooting ? 8 + 26 * $Math.abs($Math.sin(s.jp)) : 6 + 8 * $Math.abs($Math.sin(s.jp));
    let w = D.jawSize[0], h = D.jawSize[1], ox = D.jawSize[2], oy = D.jawSize[3];
    $Draw.z(bodyZ(u) + 0.001);
    for(let side = -1; side <= 1; side += 2){
        loc(u, [D.jaw[0] * side, D.jaw[1]], v2);
        let rot = u.rotation - 90 - side * open;
        // the right jaw as painted, the left one mirrored (negative width); both turn about their painted root
        let offx = side * (w / 2 - ox), offy = h / 2 - oy;
        $Draw.rect(JAW, v2.x + $Angles.trnsx(rot, offx, offy), v2.y + $Angles.trnsy(rot, offx, offy), side * w, h, rot);
    }
    $Draw.reset();
}

// Contagion: contact infection, spreading between touching units of the infected team
function contagionUpdate(u){
    let s = S[u.id] || (S[u.id] = {});
    s.ct = (s.ct || 0) - $Time.delta; if(s.ct > 0 || CST == null || $Vars.net.client()) return;
    s.ct = 20;
    let r = u.hitSize * 0.62;
    // v22.1: roots of rot reach out to the three nearest enemies, drain them through their armor and mend the Contagion
    let near = []; s.root = near;
    $Units.nearbyEnemies(u.team, u.x - 370, u.y - 370, 740, 740, $c14(u, near));
    near.sort($c15(u)); if(near.length > 3) near.length = 3;
    for(let i = 0; i < near.length; i++){ let d = 8500 / $Math.sqrt(near.length); near[i].damagePierce(d); u.heal(d * 0.6); }
    $Units.nearbyEnemies(u.team, u.x - r - 20, u.y - r - 20, (r + 20) * 2, (r + 20) * 2, $c16(u, r));
}
let spreadT = 0;
function spreadUpdate(){
    if(CST == null || $Vars.net.client()) return;
    if((spreadT -= $Time.delta) > 0) return;
    spreadT = 20;
    let sick = [];
    Groups.unit.each(cons($c17(sick)));
    for(let i = 0; i < sick.length && i < 300; i++){
        let a = sick[i], rr = a.hitSize / 2 + 10;
        $Units.nearby(a.team, a.x - rr - 30, a.y - rr - 30, (rr + 30) * 2, (rr + 30) * 2, $c18(a, rr));
    }
}
function rootsDraw(u){
    let s = S[u.id]; if(s == null || s.root == null) return;
    $Draw.z(bodyZ(u) - 0.002);
    for(let i = 0; i < s.root.length; i++){
        let e = s.root[i]; if(e.dead) continue;
        for(let k = -1; k <= 1; k += 2){
            let a = u.angleTo(e), px = u.x + $Angles.trnsx(a + k * 24, u.hitSize * 0.35), py = u.y + $Angles.trnsy(a + k * 24, u.hitSize * 0.35), d = $Mathf.dst(px, py, e.x, e.y), b = $Angles.angle(px, py, e.x, e.y), n = 10, x0 = px, y0 = py;
            for(let j = 1; j <= n; j++){
                let f = j / n, w = $Math.sin(f * 9 - $Time.time * 0.09 + k + i) * d * 0.05 * (1 - f) + k * $Math.sin(f * $Math.PI) * d * 0.12, x = px + $Angles.trnsx(b, d * f, w), y = py + $Angles.trnsy(b, d * f, w), q = u.hitSize * 0.055;
                organic(x0, y0, x, y, q * (1.1 - (f - 0.1) * 0.8), q * (1.1 - f * 0.8)); x0 = x; y0 = y;
            }
            let g = 1 - ($Time.time * 0.02 + i * 0.3) % 1; $Draw.color(GLOW); $Fill.circle(px + $Angles.trnsx(b, d * g, k * $Math.sin(g * $Math.PI) * d * 0.12), py + $Angles.trnsy(b, d * g, k * $Math.sin(g * $Math.PI) * d * 0.12), u.hitSize * 0.03);
        }
    }
    $Draw.reset();
}
function drawSick(u){
    if(CST == null || !u.hasEffect(CST)) return;
    $Draw.z(bodyZ(u) + 0.003);
    let n = 3, t = ($Time.time + u.id * 37) * 0.05;
    for(let i = 0; i < n; i++){
        let a = t * 40 + i * 120, r = u.hitSize * 0.35;
        $Draw.color(GR[3], 0.55); $Fill.circle(u.x + $Angles.trnsx(a, r), u.y + $Angles.trnsy(a, r), 1 + u.hitSize * 0.05);
    }
    $Draw.reset();
}

// Pox / Hirudo: organic fangs, bite at close range
const BITE = {"synapse-pox": 3200, "synapse-hirudo": 4200, "synapse-contagion": 0};
function biteUpdate(u){
    let s = S[u.id] || (S[u.id] = {}); s.bt = $Math.max(0, (s.bt || 0) - $Time.delta / 14); s.bc = (s.bc || 0) - $Time.delta;
    if(s.bc > 0 || $Vars.net.client()) return;
    let reach = u.hitSize * 0.55 + 10;
    let t = $Units.closestEnemy(u.team, u.x, u.y, reach + 40, boolf($c19(u, reach)));
    if(t == null){ s.bc = 10; return; }
    s.bc = 45; s.bt = 1;
    t.damagePierce(BITE[u.type.name] || 600); t.apply($StatusEffects.corroded, 180);
    $Fx.hitBulletColor.at(t.x, t.y, u.rotation, GLOW);
    if(!$Vars.headless) kit.sound("acid-spit").at(u.x, u.y, 0.5, 0.7);
}
function fangDraw(u){
    let D = EYED[u.type.name]; if(D == null || D.fang == null) return;
    let s = S[u.id] || {};
    let snap = s.bt ? $Mathf.slope(1 - s.bt) : 0;           // 0 open .. 1 shut .. 0
    let L = u.hitSize * 0.42, w = u.hitSize * 0.09;
    $Draw.z(bodyZ(u) + 0.0012);
    for(let side = -1; side <= 1; side += 2){
        loc(u, [D.fang[0] * side, D.fang[1]], v2); let x0 = v2.x, y0 = v2.y;
        let a0 = u.rotation - side * (34 - 40 * snap) + $Mathf.sin($Time.time + u.id, 20, 3);
        let x1 = x0 + $Angles.trnsx(a0, L * 0.55), y1 = y0 + $Angles.trnsy(a0, L * 0.55);
        let a1 = a0 + side * (38 + 20 * snap);
        let x2 = x1 + $Angles.trnsx(a1, L * 0.5), y2 = y1 + $Angles.trnsy(a1, L * 0.5);
        organic(x0, y0, x1, y1, w, w * 0.7); organic(x1, y1, x2, y2, w * 0.7, w * 0.12);
        $Draw.color($Color.valueOf("d8e8d0")); $Fill.circle(x2, y2, w * 0.18);
    }
    $Draw.reset();
}

// Pandemic: a huge tentacle grows out, rears up and slams into an enemy
const SLAM = {cd: 600, grow: 70, strike: 12, hold: 40, back: 55, dmg: 60000, radius: 72, direct: 40000};
function slamUpdate(u){
    let s = S[u.id] || (S[u.id] = {});
    let P = s.sl || (s.sl = {ph: 0, t: 0, cd: 240});
    if(P.ph == 0){
        P.cd -= $Time.delta; if(P.cd > 0 || $Vars.net.client()) return;
        let tg = $Units.closestTarget(u.team, u.x, u.y, 460, boolf($f20), boolf($f21));
        if(tg == null){ P.cd = 60; return; }
        P.ph = 1; P.t = 0; P.tx = tg.x; P.ty = tg.y; P.side = $Mathf.randomSign();
        if(!$Vars.headless) kit.sound("tether-lash").at(u.x, u.y, 0.5, 1.0);
        return;
    }
    P.t += $Time.delta;
    let len = [0, SLAM.grow, SLAM.strike, SLAM.hold, SLAM.back][P.ph];
    if(P.t >= len){
        P.t = 0; P.ph++;
        if(P.ph == 3){                                             // impact
            if(!$Vars.net.client()){
                Damage.damage(u.team, P.tx, P.ty, SLAM.radius, SLAM.dmg, false, false, true);
                $Units.nearbyEnemies(u.team, P.tx - SLAM.radius, P.ty - SLAM.radius, SLAM.radius * 2, SLAM.radius * 2, $c22(P));
            }
            $Fx.bigShockwave.at(P.tx, P.ty); $Fx.titanExplosion.at(P.tx, P.ty, 0, GLOW); Effect.shake(9, 30, P.tx, P.ty);
            $Fx.unitLand.at(P.tx, P.ty, 6, GR[2]);
            if(!$Vars.headless){ $Sounds.explosionTitan.at(P.tx, P.ty, 0.6, 1.4); kit.sound("tether-lash").at(P.tx, P.ty, 0.4, 1.2); }
        }
        if(P.ph >= 5){ P.ph = 0; P.cd = SLAM.cd; }
    }
}
function slamDraw(u){
    let s = S[u.id]; if(s == null || s.sl == null || s.sl.ph == 0) return;
    let P = s.sl, f = P.t / [1, SLAM.grow, SLAM.strike, SLAM.hold, SLAM.back][P.ph];
    // ext = how far toward the target; lift = how high it rears (drawn wider, shadow pushed away)
    let ext, lift, sway;
    if(P.ph == 1){ ext = 0.75 * $Interp.pow2Out.apply(f); lift = $Interp.pow2Out.apply(f); sway = 0.45 * $Interp.pow2Out.apply(f); }
    else if(P.ph == 2){ ext = 0.75 + 0.25 * $Interp.pow3In.apply(f); lift = 1 - $Interp.pow3In.apply(f); sway = 0.45 * (1 - f); }
    else if(P.ph == 3){ ext = 1; lift = 0; sway = 0; }
    else { ext = 1 - $Interp.pow2In.apply(f); lift = 0.3 * $Mathf.slope(f); sway = -0.2 * $Mathf.slope(f); }
    loc(u, [0, u.hitSize * 0.34], v2); let rx = v2.x, ry = v2.y;
    let dx = P.tx - rx, dy = P.ty - ry, d = $Math.sqrt(dx * dx + dy * dy) || 1;
    let nx = -dy / d * P.side, ny = dx / d * P.side;
    let tx = rx + dx * ext + nx * d * sway * 0.5, ty = ry + dy * ext + ny * d * sway * 0.5;
    let cx = rx + dx * ext * 0.5 + nx * d * (0.18 + sway * 0.5), cy = ry + dy * ext * 0.5 + ny * d * (0.18 + sway * 0.5);
    let w0 = u.hitSize * 0.2 * (1 + 0.5 * lift), N = 16;
    if(P.ph <= 2){ $Draw.z($Layer.groundUnit - 1); $Draw.color(GLOW, 0.25 + 0.3 * f); $Lines.stroke(2); $Lines.circle(P.tx, P.ty, SLAM.radius * (P.ph == 2 ? 1 : f)); }
    // shadow of the reared arm
    $Draw.z($Layer.groundUnit - 0.5); $Draw.color(0, 0, 0, 0.22 * lift);
    let sh = 26 * lift;
    for(let k = 0; k < N; k++){
        let a = k / N, b = (k + 1) / N;
        let x0 = (1 - a) * (1 - a) * rx + 2 * (1 - a) * a * cx + a * a * tx, y0 = (1 - a) * (1 - a) * ry + 2 * (1 - a) * a * cy + a * a * ty;
        let x1 = (1 - b) * (1 - b) * rx + 2 * (1 - b) * b * cx + b * b * tx, y1 = (1 - b) * (1 - b) * ry + 2 * (1 - b) * b * cy + b * b * ty;
        $Lines.stroke(w0 * (1 - a * 0.7)); $Lines.line(x0 + sh * a, y0 - sh * a, x1 + sh * b, y1 - sh * b);
    }
    $Draw.z($Layer.flyingUnit + 0.5 * lift + 0.1);
    for(let k = 0; k < N; k++){
        let a = k / N, b = (k + 1) / N;
        let x0 = (1 - a) * (1 - a) * rx + 2 * (1 - a) * a * cx + a * a * tx, y0 = (1 - a) * (1 - a) * ry + 2 * (1 - a) * a * cy + a * a * ty;
        let x1 = (1 - b) * (1 - b) * rx + 2 * (1 - b) * b * cx + b * b * tx, y1 = (1 - b) * (1 - b) * ry + 2 * (1 - b) * b * cy + b * b * ty;
        organic(x0, y0, x1, y1, w0 * (1 - a * 0.72), w0 * (1 - b * 0.72));
        if(k % 3 == 1){ $Draw.color(GR[4], 0.8); $Fill.circle((x0 + x1) / 2 + nx * w0 * 0.25 * (1 - a), (y0 + y1) / 2 + ny * w0 * 0.25 * (1 - a), w0 * 0.12 * (1 - a * 0.6)); }
    }
    knob(rx, ry, w0 * 0.8);
    $Draw.color(GR[1]); $Fill.circle(tx, ty, w0 * 0.42); $Draw.color(GR[3]); $Fill.circle(tx, ty, w0 * 0.28);
    $Draw.reset();
}

Events.run(Trigger.update, () => {
    return $t1();
});
Events.run(Trigger.draw, () => {
    $t2();
});
module.exports = {S: S, ORBS: ORBS, CLOUDS: CLOUDS, anchored: anchored, EYED: EYED};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] motes: " + e); } }
function $b1(){
        if($Vars.state.isPaused()) return;
        vis.of("motes", $f23, $f24);
        orbsUpdate(); cloudsUpdate(); spreadUpdate();
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); Log.err("[Synapse] motes draw: " + e); } }
function $b2(){
        if(CST != null) vis.eachSick($f25);
        vis.eachOf("motes-draw", $f26, $f27);
        if(ORBS.length > 0){
            $Draw.z($Layer.flyingUnit + 0.5);
            for(let i = 0; i < ORBS.length; i++){
                let O = ORBS[i]; if(O.e == null || O.e.dead) continue;
                let x = O.e.x + $Angles.trnsx(O.e.rotation + O.a, O.r), y = O.e.y + $Angles.trnsy(O.e.rotation + O.a, O.r);
                $Draw.color(GR[1]); $Fill.circle(x, y, 2.6); $Draw.color(GLOW, 0.7 + $Mathf.absin($Time.time, 3, 0.3)); $Fill.circle(x, y, 1.8);
            }
            $Draw.reset();
        }
        if(CLOUDS.length > 0){
            $Draw.z($Layer.effect - 0.1);
            for(let i = 0; i < CLOUDS.length; i++){
                let C = CLOUDS[i], f = $Math.min(1, C.t / 60) * $Math.min(1, (300 - C.t) / 20 + 0.2);
                for(let k = 0; k < 7; k++){
                    let a = k * 51 + C.seed * 17 + $Time.time * 0.2 * (k % 2 ? 1 : -1), d = 10 + (k * 7) % 22;
                    $Draw.color(GR[3], 0.22 * f); $Fill.circle(C.x + $Angles.trnsx(a, d), C.y + $Angles.trnsy(a, d), 12 + (k % 3) * 4);
                }
            }
            $Draw.reset();
        }
    }
function $f3(n){ return ($Vars.content.unit("synapse-" + n)); }
function $f4(){ return (extend(AIController, {
        updateMovement(){
            let u = this.unit, q = PREY[u.id] || (PREY[u.id] = {t: null, n: 0});
            // v23.7: 25 blocks instead of 112, and four looks a second instead of sixty
            if((q.n -= $Time.delta) <= 0){ q.n = 15; q.t = $Units.closestTarget(u.team, u.x, u.y, 200, u.type.targetAir ? ALIVE : GROUNDED, YES); }
            let t = q.t;
            if(t != null && (t instanceof Unit ? t.isValid() : t.isAdded())){ this.moveTo(t, 0); u.lookAt(t); }
            else this.pathfind(Pathfinder.fieldCore);
        }
    })); }
function $c5(hunt){ return t => { if(t != null){ t.controller = func($c28(hunt)); t.aiController = prov(hunt); } }; }
function $f6(t){ if(t != null) t.weapons.each(cons($f29)); }
function $f7(ORB){ return (kit.onHit(ORB, $f30)); }
function $c8(tx, ty, sweep){ return e => {
                    if(e.dead || !e.within(tx, ty, 10 + e.hitSize / 2)) return;
                    e.damage(190); e.impulse(Tmp.v1.trns(sweep, 260 * $Math.max(1, e.mass() / 60)));
                }; }
function $f9(e){ return (!e.dead); }
function $f10(b){ return (true); }
function $c11(C, ch, inf){ return e => {
                if(!e.within(C.x, C.y, 38 + e.hitSize / 2)) return;
                if(ch != null) e.apply(ch, 240); if(inf != null) e.apply(inf, 240); e.apply($StatusEffects.sporeSlowed, 240);
            }; }
function $f12(o){ return (!o.dead && o.isGrounded()); }
function $c13(u){ return e => {
        if(e.dead || !e.within(u.x, u.y, AURA + e.hitSize / 2)) return;
        e.apply($StatusEffects.sapped, 75); e.apply($StatusEffects.corroded, 75); e.apply($StatusEffects.sporeSlowed, 75);
    }; }
function $c14(u, near){ return e => { if(!e.dead && e.isGrounded() && e.within(u.x, u.y, 230 + u.hitSize / 2 + e.hitSize / 2)) near.push(e); }; }
function $c15(u){ return (a, b) => a.dst2(u) - b.dst2(u); }
function $c16(u, r){ return e => {
        if(!e.dead && e.within(u.x, u.y, r + e.hitSize / 2 + 8)) e.apply(CST, 600);
    }; }
function $c17(sick){ return u => { if(!u.dead && !MOTE_LINE[u.type.name] && u.hasEffect(CST)) sick.push(u); }; }
function $c18(a, rr){ return o => {
            if(a.getDuration(CST) < 60) return;       // v17.2: each hop is shorter, so it dies out (two units used to reinfect each other for ever)
            if(o == a || o.dead || MOTE_LINE[o.type.name] || o.hasEffect(CST)) return;
            if(o.within(a.x, a.y, rr + o.hitSize / 2)){ o.apply(CST, a.getDuration(CST) * 0.6); $Fx.sporeSlowed.at(o.x, o.y); }
        }; }
function $c19(u, reach){ return e => !e.dead && $Angles.within(u.angleTo(e), u.rotation, 70) && e.within(u.x, u.y, reach + e.hitSize / 2); }
function $f20(e){ return (!e.dead); }
function $f21(b){ return (true); }
function $c22(P){ return e => {
                    if(e.dead || !e.within(P.tx, P.ty, SLAM.radius + e.hitSize / 2) || !e.isGrounded()) return;
                    e.damagePierce(SLAM.direct); e.apply(CST || $StatusEffects.corroded, 600);
                    e.impulse(Tmp.v1.set(e.x - P.tx, e.y - P.ty).setLength(900 * $Math.max(1, e.mass() / 80)));
                }; }
function $f23(t){ return (t == WI || t == HZ || t == BL || t == PE || t == LE || t == CO || t == PX || t == HI || t == PN); }
function $f24(u){
            if(u.dead) return;
            let t = u.type;
            if(t == WI) hoverLegs(u, 4);
            else if(t == HZ){ hoverLegs(u, 6); tentacles(u); hazeAura(u); }
            else if(t == BL || t == PE) broodUpdate(u);
            else if(t == LE) leechUpdate(u);
            else if(t == CO) contagionUpdate(u);
            else if(t == PX || t == HI) biteUpdate(u);
            else if(t == PN) slamUpdate(u);
        }
function $f25(u){ if(!u.dead && !u.inFogTo($Vars.player.team())) drawSick(u); }
function $f26(t){ return (t == WI || t == HZ || t == BL || t == PE || t == LE || t == CO || t == PX || t == HI || t == PN || t == PL || EYED[t.name] != null); }
function $f27(u){
            if(u.dead || u.inFogTo($Vars.player.team())) return;
            let t = u.type;
            smallEyes(u); thrusters(u);
            if(t == WI) drawLegs(u, 4);
            else if(t == HZ){ drawLegs(u, 6); drawTentacles(u); drawAura(u); }
            else if(t == BL || t == PE) broodDraw(u);
            else if(t == PL) jawDraw(u);
            else if(t == CO) rootsDraw(u);
            else if(t == PX || t == HI) fangDraw(u);
            else if(t == PN) slamDraw(u);
            else if(t == LE){
                let s = S[u.id];
                if(s != null && s.on != null && !s.on.dead){
                    $Draw.z($Layer.flyingUnitLow - 0.01);
                    let p = $Mathf.absin($Time.time, 4, 1);
                    $Lines.stroke(2.2 + p * 0.6, GR[0]); $Lines.line(u.x, u.y, s.on.x, s.on.y);
                    $Lines.stroke(1.2 + p * 0.4, GLOW); $Lines.line(u.x, u.y, (u.x + s.on.x) / 2, (u.y + s.on.y) / 2);
                    $Draw.reset();
                }
            }
        }
function $c28(hunt){ return u => hunt(); }
function $f29(w){ if(w.name.endsWith("-orb") && ORBSET.indexOf(w.bullet) < 0) ORBSET.push(w.bullet); }
function $f30(b, e){
        if(e == null || e.dead || b.owner == null || ORBS.length > 60) return;
        let a = $Angles.angle(e.x, e.y, b.x, b.y) - e.rotation;
        ORBS.push({o: b.owner, e: e, a: a, r: $Math.min(e.hitSize * 0.4, e.dst(b)), t: 360, k: 30});
        if(!$Vars.headless) kit.sound("acid-spit").at(b.x, b.y, 0.7, 0.5);   // v14.84: wet stick
    }
})();
