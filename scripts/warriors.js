// v14.98 / v14.99: the cinder line as melee warriors (content and art: tools/gen_v200.py, gen_v201.py, warkit*.py).
//  * ARMS: every shield and weapon is held by a two-segment mechanical arm (shoulder, elbow, wrist; the elbow is
//    solved each frame) - or by a strut (Clinker's back shield, the Smelter's shoulder shields) or thrusters (the
//    Vulcan's great shield, the Crucible's two flying shields). Everything held moves on damped springs.
//  * SHIELDS: a shield is a line segment where it is drawn. Enemy shots that meet its face glance off - turned back the
//    other way and onto the warrior's team - and wear it down; lasers that cross it stop there (the damage they did
//    behind it is undone - for the bearer and every ally behind it). A worn-out shield breaks and grows back. Shift
//    (the Block button on mobile) raises it in front; the AI raises it when shots or enemies come.
//  * SWORDS swing on a spring (Clinker's pair, the Vulcan's ancient stone sword): a hit does more the faster the blade
//    is moving. Cinder throws daggers; Ember lifts and slams a scepter (seen from above, it grows as it rises); the
//    Caldera's hammer sends shockwaves and calls rocks down from the sky.
//  * SHELLS: Furnace .. Vulcan wear one solid shell (their shield points); it cracks, breaks and grows back.
//  * SIZE: Furnace .. Vulcan are drawn x1.15 .. x2.6 (Draw.scl around the normal draw) - the Vulcan is a colossus.
//  * GUARDS: Furnace, Crucible and Caldera keep making lower-tier warriors that stand round them in a shield ring (they
//    don't shove each other: no physics body); the Foundry makes Forgehands; the Vulcan locks down and forges a warrior
//    of every lower tier, then opens its chest to let them out.
const $Color = Color, $Draw = Draw, $Vars = Vars, $Math = Math, $Mathf = Mathf, $Units = Units, $Angles = Angles, $Time = Time, $EventType = EventType, $Interp = Interp, $Fx = Fx, $Sounds = Sounds, $Groups = Groups, $Intersector = Intersector, $Effect = Effect, $StatusEffects = StatusEffects, $Layer = Layer, $Fill = Fill, $Tmp = Tmp, $Lines = Lines, $Log = Log, $Core = Core;
(function(){
const kit = require("kit"), vis = require("vis"), WD = require("warriors-data");
const P = "synapse-";
const EMB = $Color.valueOf("ffb44d"), HOT = $Color.valueOf("fff0b0"), LAVA = $Color.valueOf("ff7a3c"), DEEP = $Color.valueOf("e0542c"),
      ASH = $Color.valueOf("3a3436"), DUST = $Color.valueOf("8a7f78");
const v1 = new Vec2(), v2 = new Vec2(), v3 = new Vec2(), v4 = new Vec2();
let LBT = null; try{ LBT = Packages.mindustry.entities.bullet.LaserBulletType; }catch(e){}
let CLIP = {}, T = {}, ids = {}, UT = [], RG = {}, S = {}, CLK = 0, MOM = {}, KIDS = {}, SHL = [], DEF = {}, FLARE = [], SPEARS = [], CANN = [], CH = {}, ROCKS = [], WAVES = [];
let WHIPPED = null, CHARRED = null, MBB = false, STATS = {deflect: 0, laser: 0, swing: 0, made: 0, magma: 0, cannon: 0, thrown: 0, lash: 0, rocks: 0, waves: 0, fastHit: 0, slowHit: 0};

// sizes are fractions of hitSize (hs); every held thing is drawn at that size whatever its sprite's pixels
const KIT = {
    cinder:   {sh: [{r: "cinder-shield", arm: 1, hp: 300, regen: 420, w: 1.25}], mel: {kind: "dagger", r: "cinder-dagger", arm: -1, L: 0.8, range: 130, dmg: 60, cd: 34}},
    ember:    {sh: [{r: "ember-shield", arm: 1, hp: 800, regen: 420, w: 1.3}], mel: {kind: "slam", r: "ember-scepter-top", arm: -1, L: 0.75, reach: 26, rad: 26, dmg: 160, kb: 3.5, cd: 75}},
    scoria:   {sh: [{r: "scoria-shield", front: true, hp: 4200, regen: 480, w: 1.35}], mel: {kind: "bash", reach: 30, dmg: 420, kb: 5, stun: 45, cd: 110}},
    clinker:  {sh: [{r: "clinker-shield", back: true, hp: 9000, regen: 600, w: 1.25}], mel: {kind: "twin", r: "clinker-sword", L: 1.25, reach: 40, arc: 140, dmg: 750, cd: 50, dur: 14}},
    smelter:  {sh: [{r: "smelter-buckler", mount: 1, hp: 3000, regen: 480, w: 0.45}, {r: "smelter-buckler", mount: -1, hp: 3000, regen: 480, w: 0.45}],
               mel: {kind: "whip", r: "smelter-whip", arm: 1, L: 0.5, reach: 150, dmg: 3200, near: 450, cd: 80, ally: 240}, aura: {r: 80, dps: 160}},
    furnace:  {brace: {dur: 180, cd: 600}, shell: true, mel: {kind: "spear", r: "furnace-spear", both: true, L: 2.0, reach: 72, swing: 64, throwR: 300, dmg: 9000, swingDmg: 4000, throwDmg: 12000, kb: 6, cd: 70, throwCd: 240, volley: 1},
               prod: {every: 300, list: [["cinder", 8], ["ember", 3], ["scoria", 2]]}},
    crucible: {brace: {dur: 180, cd: 600}, shell: true, fly: {r: "crucible-tshield", n: 2, hp: 30000, regen: 600, w: 0.75},
               mel: {kind: "spear", r: "crucible-spear", pair: true, L: 1.6, reach: 80, swing: 72, throwR: 360, dmg: 15000, swingDmg: 6000, throwDmg: 9000, kb: 7, cd: 70, throwCd: 150, volley: 3},
               prod: {every: 360, list: [["cinder", 6], ["ember", 4], ["scoria", 3], ["clinker", 2], ["hearthguard", 2]]}},
    foundry:  {shell: true, sh: [{r: "foundry-shield-l", half: -1, hp: 60000, regen: 900, w: 0.85}, {r: "foundry-shield-r", half: 1, hp: 60000, regen: 900, w: 0.85}],
               cannon: {range: 420, dmg: 60000, charge: 240, cd: 600}, prod: {every: 240, list: [["forgehand", 6]]}},
    caldera:  {shell: true, sh: [{r: "caldera-shield", arm: -1, hp: 140000, regen: 900, w: 0.95}],
               mel: {kind: "hammer", r: "caldera-hammer", arm: 1, L: 1.25, reach: 0.55, rad: 0.55, dmg: 60000, kb: 7, cd: 170, rocks: 9},
               prod: {every: 360, list: [["cinder", 6], ["ember", 4], ["scoria", 3], ["clinker", 2], ["smelter", 1]]}},
    vulcan:   {shell: true, sh: [{r: "vulcan-shield", float: true, hp: 400000, regen: 1200, w: 1.5}],
               mel: {kind: "great", r: "vulcan-sword", both: true, L: 1.5, reach: 0.72, arc: 150, dmg: 250000, cd: 300, dur: 40},
               forge: {every: 2400, list: [["cinder", 4], ["ember", 3], ["scoria", 2], ["clinker", 1], ["smelter", 1], ["furnace", 1], ["crucible", 1], ["foundry", 1], ["caldera", 1]]}},
    forgehand:   {sh: [{r: "forgehand-shield", arm: 1, hp: 1200, regen: 420, w: 1.2}]},
    hearthguard: {sh: [{r: "hearthguard-shield", front: true, hp: 30000, regen: 600, w: 2.6}]}
};
const SCALE = {furnace: 1, crucible: 1, foundry: 1, caldera: 1, vulcan: 1.4};   // = dk in warriors-data.js

// the five unit makers grow: their types are made here (the hjson files fill them) and drawn scaled
for(let n in SCALE){
    (function(n, k){
        let t = extend(UnitType, n, {
            draw(u){ let s0 = $Draw.scl; $Draw.scl = s0 * k; try{ this.super$draw(u); }finally{ $Draw.scl = s0; } }
        });
        t.constructor = prov($f8);
    })(n, SCALE[n]);
}

// ------------------------------------------------------------------------------------------------ helpers
function play(n, x, y, p, v){ if($Vars.headless) return; $t1(n, x, y, p, v); }
function big(n, reach, x, y, p, v){ if($Vars.headless) return; $t2(n, reach, x, y, p, v); }
function loc(u, lx, ly, out){ let r = (u.rotation - 90) * $Math.PI / 180, c = $Math.cos(r), s = $Math.sin(r); return out.set(u.x + c * lx - s * ly, u.y + s * lx + c * ly); }
function bodyZ(u){ return u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01); }
function server(){ return !$Vars.net.client(); }
function dmgOf(u){ return u.damageMultiplier == null ? 1 : u.damageMultiplier; }
function st(u){ return S[u.id] || (S[u.id] = {ai: $Math.random() * 8, cd: 0, cd2: 0, blk: 0, bv: 0, sh: null, it: {}, wp: {}, arms: []}); }
function D(n){ return WD[n]; }
function reg(n){ let r = RG[n]; return r != null && r.found() ? r : null; }
function rw(r){ return r.width * r.scl(); }
function rh(r){ return r.height * r.scl(); }
const ALIVE = boolf(e => !e.dead), WALKS = boolf(e => !e.dead && !e.isFlying()), YES = boolf(b => true);
function nearest(u, r, air){ return $Units.closestTarget(u.team, u.x, u.y, r, air ? ALIVE : WALKS, YES); }
function push(u, e, a, k){ let p = $Mathf.clamp(k * u.mass() / (e.mass() + u.mass()), 0.2, k); e.vel.add($Angles.trnsx(a, p), $Angles.trnsy(a, p)); }
function hurtUnits(u, x, y, r, pred, fn){
    $Units.nearbyEnemies(u.team, x - r - 80, y - r - 80, r * 2 + 160, r * 2 + 160, cons($c9(pred, fn)));
}
function hurtBuilds(u, x, y, r, pred, dmg){
    if(!server()) return;
    $Vars.indexer.allBuildings(x, y, r, cons($c10(u, pred, dmg)));
}
function angDiff(a, b){ return $Angles.angleDist(a, b); }
function wrap(d){ while(d > 180) d -= 360; while(d < -180) d += 360; return d; }
// a critically-damped-ish spring on a local pose {x, y, a, vx, vy, va}
function spring(p, tx, ty, ta, w){
    let dt = $Math.min($Time.delta, 3), z = 0.85;
    p.vx += (w * w * (tx - p.x) - 2 * z * w * p.vx) * dt; p.x += p.vx * dt;
    p.vy += (w * w * (ty - p.y) - 2 * z * w * p.vy) * dt; p.y += p.vy * dt;
    p.va += (w * w * wrap(ta - p.a) - 2 * z * w * p.va) * dt; p.a += p.va * dt;
}
function pose(s, key, x, y, a){ let p = s.it[key]; if(p == null) p = s.it[key] = {x: x, y: y, a: a, vx: 0, vy: 0, va: 0}; return p; }

// ------------------------------------------------------------------------------------------------ content
function guardAI(){ return extend(AIController, {updateMovement(){ try{ guardMove(this); }catch(e){} } }); }
function workerAI(){ return extend(AIController, {updateMovement(){ try{ workerMove(this); }catch(e){} } }); }
Events.on($EventType.ContentInitEvent, () => {
    for(let n in KIT){ let t = $Vars.content.unit(P + n); if(t != null){ T[n] = t; ids[t.id] = n; UT.push(t); } }
    WHIPPED = $Vars.content.statusEffect(P + "whipped"); CHARRED = $Vars.content.statusEffect(P + "charred");
    kit.onDamageF("warriors-laser", {bullet: $f11}, $f12);
});
Events.on($EventType.ClientLoadEvent, () => {
    ["cinder-shield", "cinder-dagger", "ember-shield", "ember-scepter-top", "scoria-shield", "clinker-shield", "clinker-sword", "smelter-buckler",
     "smelter-whip", "furnace-spear", "crucible-spear", "crucible-tshield", "foundry-shield-l", "foundry-shield-r", "caldera-shield", "caldera-hammer",
     "caldera-rock", "vulcan-shield", "vulcan-sword", "vulcan-door-l", "vulcan-door-r", "forgehand-shield", "hearthguard-shield",
     "arm-seg", "arm-joint", "arm-hand", "arm-seg-m", "arm-joint-m", "arm-hand-m", "arm-seg-l", "arm-joint-l", "arm-hand-l", "furnace-shell", "crucible-shell", "foundry-shell", "caldera-shell", "vulcan-shell"].forEach($f13);
    $t3();
});
Events.on($EventType.WorldLoadEvent, () => { S = {}; MOM = {}; KIDS = {}; SHL = []; DEF = {}; FLARE = []; SPEARS = []; CANN = []; CH = {}; ROCKS = []; WAVES = []; });
Events.on($EventType.UnitDestroyEvent, e => { let u = e.unit; if(u == null) return; delete S[u.id]; });

let LINE = {};
function isLine(bt){
    let r = LINE[bt.id]; if(r != null) return r;
    let c = String(bt.getClass().getSimpleName()) + " " + String(bt.getClass().getSuperclass().getSimpleName());
    r = (c.indexOf("Laser") >= 0 && c.indexOf("LaserBolt") < 0) || c.indexOf("Continuous") >= 0 || c.indexOf("Rail") >= 0 || c.indexOf("Sap") >= 0 || c.indexOf("Lightning") >= 0;
    return LINE[bt.id] = r;
}

// ------------------------------------------------------------------------------------------------ poses: what each arm holds and where
function shieldsOf(u, n, s){
    let k = KIT[n];
    if(s.sh == null){
        s.sh = (k.sh || []).map($f14);
        if(k.fly != null) for(let i = 0; i < k.fly.n; i++) s.sh.push({c: {r: k.fly.r, fly: i, hp: k.fly.hp, regen: k.fly.regen, w: k.fly.w}, hp: k.fly.hp, br: 0, key: "f" + i});
    }
    return s.sh;
}
function shieldTarget(u, n, c, p, s){
    // local [x, y, facing] (x right, y forward, 90 = facing forward) for raise p (0 rest .. 1 raised)
    let d = D(n), hs = u.type.hitSize, hx = d.hx, hy = d.hy, f = hs * 0.55 + 2;
    if(c.float) return [0, $Mathf.lerp(hs * 0.96 + 10, hs * 0.86 + 6, p) + $Mathf.sin(CLK, 40, hs * 0.015), 90];
    if(c.front) return [0, $Mathf.lerp(hs * 0.52 + 1, hs * 0.62 + 3, p) + (s.bash || 0) * hs * 0.25, 90];
    if(c.back){ let a = $Mathf.lerp(-90, 90, $Interp.smoother.apply(p)), r = hs * 0.55 + 2; return [$Angles.trnsx(a, r), $Angles.trnsy(a, r), a]; }
    if(c.mount != null){ let sd = c.mount; return [$Mathf.lerp(sd * hx * 1.45, sd * hs * 0.24, p), $Mathf.lerp(hy, hs * 0.6, p), $Mathf.lerp(90 - sd * 70, 90, p)]; }
    if(c.half){ let w = hs * c.w * 0.5, op = s.fc != null ? s.fc.op : 0; return [c.half * (w * 0.9 + op * hx * 0.8), $Mathf.lerp(f + 4, f - 4, op), 90 - c.half * 45 * op]; }
    let sd = c.arm;
    return [$Mathf.lerp(sd * hx * 1.15, sd * hs * 0.10, p), $Mathf.lerp(hy + hs * 0.08, f + 1, p), $Mathf.lerp(90 - sd * 55, 90, p)];
}
function shieldWorld(u, n, sh, s){
    let wp = s.wp[sh.key]; if(wp == null) return null;
    let hs = u.type.hitSize;
    return {x: wp.x, y: wp.y, a: wp.a, h: hs * sh.c.w * 0.47, p: sh.c.half ? 1 - (s.fc != null ? s.fc.op : 0) : 1};
}
// the arms: [side, shoulder local x, y, grip key, grip offset along the held thing, offset off it]
function armsOf(u, n){
    let k = KIT[n], d = D(n), hs = u.type.hitSize, arms = [];
    let sx = d.hx * 0.72, sy = d.hy;
    let held = {}; // side -> [key, along, off]
    (k.sh || []).forEach($c15(held));
    let m = k.mel;
    if(m != null){
        if(m.both){ held[1] = ["w", -0.06, 0]; held[-1] = ["w", m.kind == "great" ? -0.14 : -0.30, 0]; }
        else if(m.pair){ held[1] = ["w", -0.18, 0]; held[-1] = ["w2", -0.18, 0]; }
        else if(m.kind == "twin"){ held[1] = ["w", -0.40, 0]; held[-1] = ["w2", -0.40, 0]; }
        else if(m.arm != null) held[m.arm] = ["w", m.kind == "slam" || m.kind == "hammer" ? -0.42 : -0.35, 0];
    }
    for(let sd = -1; sd <= 1; sd += 2) arms.push({side: sd, sx: sd * sx, sy: sy, hold: held[sd] || null});
    return arms;
}

// ------------------------------------------------------------------------------------------------ shields at work
function deflect(u, b, w, sh){
    let nx = $Angles.trnsx(w.a, 1), ny = $Angles.trnsy(w.a, 1), vn = b.vel.x * nx + b.vel.y * ny;
    b.vel.set(b.vel.x - 2 * vn * nx, b.vel.y - 2 * vn * ny).rotate($Mathf.range(12));
    b.team = u.team; b.owner = u; b.time = $Math.min(b.time, b.lifetime * 0.5);
    DEF[b.id] = CLK;
    let dmg = b.damage + b.type.splashDamage * 0.5;
    if(sh != null){ sh.hp -= dmg; if(sh.hp <= 0) breakShield(u, sh, w); }
    STATS.deflect++;
    $Fx.hitBulletColor.at(b.x, b.y, w.a, EMB);
    if((u.id + CLK) % 6 < 1.5 || dmg > 100) play($Sounds.shieldHit, b.x, b.y, 1.1 + $Mathf.random(0.3), $Math.min(0.8, 0.25 + dmg / 800));
}
function breakShield(u, sh, w){
    sh.hp = 0; sh.br = sh.c.regen;
    $Fx.shieldBreak.at(w.x, w.y, w.h, EMB); play(w.h > 30 ? $Sounds.shieldBreak : $Sounds.shieldBreakSmall, w.x, w.y, 1, 0.8);
}
function guard(u, n, s){
    let shs = shieldsOf(u, n, s);
    for(let i = 0; i < shs.length; i++){
        let sh = shs[i];
        if(sh.br > 0){ if((sh.br -= $Time.delta) <= 0){ sh.hp = sh.c.hp; $Fx.spawnShockwave.at(u.x, u.y, u.hitSize * 0.6); } continue; }
        if(sh.hp < sh.c.hp) sh.hp = $Math.min(sh.c.hp, sh.hp + sh.c.hp / 1800 * $Time.delta);
        let w = shieldWorld(u, n, sh, s); if(w == null) continue;
        if(sh.c.half && w.p < 0.5) continue;           // the Foundry's shield is open: no cover
        let gr = (w.a + 90) * $Math.PI / 180, gc = $Math.cos(gr) * w.h, gs = $Math.sin(gr) * w.h; SHL.push({x1: w.x + gc, y1: w.y + gs, x2: w.x - gc, y2: w.y - gs, team: u.team, u: u, sh: sh, w: w});
        let R = w.h + 16;
        $Groups.bullet.intersect(w.x - R, w.y - R, R * 2, R * 2, cons($c16(u, w, sh)));
    }
    if(s.br > 0){
        s.br -= $Time.delta;
        let R = u.hitSize * 0.62;
        SHL.push({circle: true, x: u.x, y: u.y, r: R, team: u.team, u: u, sh: null});
        $Groups.bullet.intersect(u.x - R - 10, u.y - R - 10, R * 2 + 20, R * 2 + 20, cons($c17(u, R)));
    }
}
function laserHit(b, u){
    if(u == null || u.dead || b.team == u.team) return;
    for(let i = 0; i < SHL.length; i++){
        let o = SHL[i]; if(o.team != u.team) continue;
        let hit = false, hx = 0, hy = 0;
        if(o.circle){ if(o.u == u){ hit = true; hx = u.x; hy = u.y; } }
        else if($Intersector.intersectSegments(b.x, b.y, u.x, u.y, o.x1, o.y1, o.x2, o.y2, v4)){ hit = true; hx = v4.x; hy = v4.y; }
        if(!hit) continue;
        let est = $Math.max(b.damage - u.armor, b.damage * 0.25);
        u.health = $Math.min(u.maxHealth, u.health + est);
        if(o.sh != null){ o.sh.hp -= b.damage; if(o.sh.hp <= 0 && o.sh.br <= 0) breakShield(o.u, o.sh, o.w); }
        STATS.laser++;
        if(FLARE.length < 60) FLARE.push({x: hx, y: hy, t: 0});
        return;
    }
}
function clipLasers(){
    if(SHL.length == 0) return;
    $Groups.bullet.each(cons($f18));
}
// the shell (Furnace .. Vulcan): the unit's shield points; breaks, then grows back
function shell(u, n, s){
    let max = WD.shell != null ? WD.shell[n] : null; if(max == null) return;
    if(s.shl == null){ s.shl = {br: 0}; u.shield = $Math.max(u.shield, max); }
    let sh = s.shl;
    if(sh.br > 0){ if((sh.br -= $Time.delta) <= 0){ u.shield = max * 0.25; $Fx.spawnShockwave.at(u.x, u.y, u.hitSize); play($Sounds.shieldWave, u.x, u.y, 0.7, 1); } return; }
    if(u.shield <= 0){ sh.br = 900; $Fx.shieldBreak.at(u.x, u.y, u.hitSize * 0.5, EMB); big($Sounds.shieldBreak, 1500, u.x, u.y, 0.6, 1.2); for(let i = 0; i < 12; i++) $Fx.breakProp.at(u.x + $Mathf.range(u.hitSize * 0.4), u.y + $Mathf.range(u.hitSize * 0.4), 0, $Color.gray); return; }
    if(u.shield < max) u.shield = $Math.min(max, u.shield + max / 3600 * $Time.delta);
}

// ------------------------------------------------------------------------------------------------ input / AI
const LAZY = {}; for(let n in KIT){ let k = KIT[n]; LAZY[n] = k.prod == null && k.forge == null && k.aura == null && k.cannon == null && k.brace == null && k.fly == null; }
let frame = 0, CAM = null;       // v23.6: where the screen is, looked up once a frame
function far(u){ if(CAM == null) return false; let m = u.type.hitSize * 3 + 120; return $Math.abs(u.x - CAM[0]) > CAM[2] + m || $Math.abs(u.y - CAM[1]) > CAM[3] + m; }
function isPilot(u){ return $Vars.player != null && $Vars.player.unit() == u && !$Vars.headless; }
function wantsBlock(u){ if($Vars.mobile) return MBB; return $t4(); }
function threatened(u, r){
    let t = false;
    $Groups.bullet.intersect(u.x - r, u.y - r, r * 2, r * 2, cons(b => {
        if(t || b.team == u.team || b.vel.len() < 0.3) return;
        let ax = u.x - b.x, ay = u.y - b.y; if(ax * b.vel.x + ay * b.vel.y > 0) t = true;
    }));
    return t;
}
function reachOf(u, m){ if(m == null) return 40; let r = m.reach != null ? m.reach : 30; return r < 2 ? r * u.type.hitSize + u.type.hitSize * 0.5 : r; }
function decide(u, n, s){
    if(isPilot(u)){
        s.wantBlk = wantsBlock(u); s.wantAtk = u.isShooting; s.aimX = u.aimX; s.aimY = u.aimY;
        return;
    }
    if((s.ai -= $Time.delta) > 0) return; s.ai = 8;
    let k = KIT[n], mel = k.mel, reach = reachOf(u, mel);
    let e = nearest(u, $Math.max(u.type.hitSize * 0.5 + 40, mel != null && mel.throwR != null ? mel.throwR : 0, mel != null && mel.range != null ? mel.range : 0, k.cannon != null ? k.cannon.range : 0, reach + 60), true);
    s.tgt = e;
    let near = e != null && u.within(e, reach + (e.hitSize || 8) * 0.5 + 4);
    let threat = threatened(u, 150 + u.hitSize) || (e != null && !near);
    s.wantAtk = e != null; s.calm = e == null && !threat && !s.guard;
    s.wantBlk = (threat || s.guard) && !(near && (s.cd <= 0));
    if(e != null){ s.aimX = e.x; s.aimY = e.y; }
    if(k.brace != null && s.brcd <= 0 && (threatened(u, 120 + u.hitSize) && u.health + u.shield < u.maxHealth * 1.5)) s.wantBrace = true;
}

// ------------------------------------------------------------------------------------------------ attacks
function startAtk(u, s, kind, dur, dir, extra){ s.atk = {kind: kind, t: 0, dur: dur, dir: dir, hit: {}, x: extra || {}}; STATS.swing++; }
function facing(u, dir, tol){
    // turn toward the attack at the unit's own turn speed (no snapping); true once it faces it
    if(angDiff(u.rotation, dir) <= tol) return true;
    u.rotation = $Angles.moveToward(u.rotation, dir, u.type.rotateSpeed * $Time.delta);
    return false;
}
function melee(u, n, s){
    let k = KIT[n], m = k.mel; if(m == null) return;
    if(s.cd > 0) s.cd -= $Time.delta;
    if(s.cd2 > 0) s.cd2 -= $Time.delta;
    if(s.atk != null){ stepAtk(u, n, s, m); return; }
    if(!s.wantAtk || s.cd > 0 || s.aimX == null) return;
    let ax = s.aimX, ay = s.aimY, dir = $Angles.angle(u.x, u.y, ax, ay), dist = u.dst(ax, ay), pilot = isPilot(u);
    let e = s.tgt, er = e != null && e.hitSize != null ? e.hitSize * 0.5 : 4, reach = reachOf(u, m);
    let inReach = dist <= reach + er + 4;
    if(m.kind == "dagger"){
        if(dist > m.range + er && !pilot) return;
        if(!facing(u, dir, 50)) return;
        startAtk(u, s, "dagger", 14, dir, {tx: ax, ty: ay}); s.cd = m.cd; return;
    }
    if(m.kind == "whip"){
        if(s.cd2 <= 0){
            let al = null;
            $Units.nearby(u.team, u.x, u.y, m.reach, cons(o => { if(al == null && o != u && !o.dead && o.isShooting && !(WHIPPED != null && o.hasEffect(WHIPPED)) && ids[o.type.id] == null) al = o; }));
            if(al != null && angDiff(u.rotation, u.angleTo(al)) < 110){ startAtk(u, s, "whip", 18, u.angleTo(al), {ally: al.id, tx: al.x, ty: al.y}); s.cd = 30; s.cd2 = m.ally; return; }
        }
        if((dist <= m.reach + er || pilot) && facing(u, dir, 70)){ startAtk(u, s, "whip", 18, dir, {tx: ax, ty: ay}); s.cd = m.cd; }
        return;
    }
    if(m.kind == "spear"){
        if(!inReach && dist <= m.throwR && s.cd2 <= 0){ if(!facing(u, dir, 30)) return; startAtk(u, s, "throw", 18 + (m.volley - 1) * 10, dir, {n: 0}); s.cd = 40; s.cd2 = m.throwCd; return; }
        if(!inReach && !pilot) return;
        if(!facing(u, dir, 25)) return;
        let crowd = 0; hurtUnits(u, u.x, u.y, m.swing + u.hitSize * 0.5, $c19(u, m), e2 => crowd++);
        if(crowd >= 2){ startAtk(u, s, "spin", 30, dir); s.cd = m.cd * 1.6; }
        else{ startAtk(u, s, "stab", 16, dir); s.cd = m.cd; }
        return;
    }
    if(!inReach && !pilot) return;
    if(!facing(u, dir, m.kind == "great" ? 40 : 30)) return;
    if(m.kind == "twin" || m.kind == "great"){
        if(s.sw != null) for(let k2 in s.sw){ let o2 = s.sw[k2]; if(o2.wu > 0 || o2.on || o2.emb > 0) return; }   // one blow at a time
        let sd = m.kind == "great" ? 1 : (s.side = -(s.side || 1));
        swing(u, n, s, m, sd); s.cd = m.cd;
        if(m.kind == "great") big("culmination-appendage-slam", 3000, u.x, u.y, 0.5, 1.6);
        else play("javelin-grind", u.x, u.y, 1.5 + $Mathf.random(0.2), 0.3);
        return;
    }
    let dur = m.kind == "slam" ? 26 : m.kind == "hammer" ? 44 : 16;
    startAtk(u, s, m.kind, dur, dir); s.cd = m.cd;
}
// ---- spring-driven swords: the blade's local angle a, angular speed w (degrees / tick)
function swordOf(s, key, rest){ if(s.sw == null) s.sw = {}; return s.sw[key] || (s.sw[key] = {a: rest, w: 0, tgt: rest, rest: rest, hit: {}, hb: {}, on: false, emb: 0}); }
function swing(u, n, s, m, sd){
    // a forehand: from out at the side, across the front
    let key = m.kind == "great" ? "w" : (sd > 0 ? "w" : "w2"), rest = 90 - sd * (m.kind == "great" ? 60 : 28);
    let o = swordOf(s, key, rest);
    let end = 90 + sd * (m.kind == "great" ? 80 : 60);
    // wind up (pull the blade back), then the strike: a kick and a stiff spring toward the far side; then a slow recovery
    o.end = end; o.sd = sd; o.on = false; o.wu = m.kind == "great" ? 26 : 9; o.tgt = rest - sd * (m.kind == "great" ? 30 : 32); o.g = 0.6;
    o.hit = {}; o.hb = {}; o.t = 0;
    STATS.swing++;
}
function stepSwords(u, n, s, m){
    if(m == null || (m.kind != "twin" && m.kind != "great")) return;
    let d = D(n), hs = u.type.hitSize, sides = m.kind == "great" ? [1] : [1, -1];
    let dur = m.dur || 14, wn = $Math.PI / dur, K = wn * wn * 1.6, C = 2 * 0.55 * wn * 1.26, wref = m.arc / dur;
    for(let j = 0; j < sides.length; j++){
        let sd = sides[j], key = sd > 0 ? "w" : "w2", rest = 90 - sd * (m.kind == "great" ? 60 : 28), o = swordOf(s, key, rest);
        let dt = $Math.min($Time.delta, 3), a0 = o.a;
        if(o.emb > 0){ o.emb -= $Time.delta; o.w = 0; if(o.emb <= 0){ o.tgt = o.rest; } continue; }
        if(o.wu > 0 && (o.wu -= $Time.delta) <= 0){ o.tgt = o.end; o.on = true; o.g = 1; o.w += o.sd * wref * 0.9; }
        let g = o.g || 0.35;
        o.w += (K * g * wrap(o.tgt - o.a) - C * $Math.sqrt(g) * o.w) * dt; o.a += o.w * dt;
        if(s.drag != null) o.w *= s.drag;                      // (a test hook: a blade dragged through mud)
        if(o.on){ o.t += $Time.delta; if($Math.abs(wrap(o.end - o.a)) < 14 || o.t > dur * 2.5){
            o.on = false;
            o.g = 0.3;
            if(m.kind == "great"){ o.emb = 60; o.a = o.end; embed(u, n, s, m, o); } else o.tgt = o.rest;
        } }
        // the blade sweeps: hits scale with its speed (only on the strike, not the wind-up or the recovery)
        if(!o.on || $Math.abs(o.w) < wref * 0.25) continue;
        let piv = swordPivot(u, n, sd, v3), px = piv.x, py = piv.y, L = hs * m.L, grip = m.kind == "great" ? hs * 0.22 : hs * 0.32;
        let da = wrap(o.a - a0), nq = $Math.min(24, $Math.ceil($Math.abs(da) / 5) + 1);
        for(let q = 0; q < nq; q++){
            let aa = u.rotation - 90 + a0 + da * (q + 1) / nq;   // sample the whole sweep since the last tick
            let hx = px + $Angles.trnsx(aa, grip), hy = py + $Angles.trnsy(aa, grip), tx = hx + $Angles.trnsx(aa, L), ty = hy + $Angles.trnsy(aa, L);
            let f = $Mathf.clamp($Math.abs(o.w) / wref, 0.3, 2.2);
            hurtUnits(u, (hx + tx) / 2, (hy + ty) / 2, L / 2 + 20, $c20(o, hx, hy, tx, ty, hs), $c21(o, m, f, u, s, aa));
            let b = $Vars.world.buildWorld(tx, ty);
            if(b != null && b.team != u.team && !o.hb[b.id] && server()){ o.hb[b.id] = 1; b.damage(u.team, m.dmg * 0.6 * f * dmgOf(u)); }
        }
    }
}
function swordPivot(u, n, sd, out){
    let d = D(n), hs = u.type.hitSize;
    let m = KIT[n].mel;
    if(m.kind == "great") return loc(u, 0, d.hy + hs * 0.12, out);
    return loc(u, sd * d.hx * 0.75, d.hy, out);
}
function stepAtk(u, n, s, m){
    let a = s.atk, f0 = a.t / a.dur; a.t += $Time.delta; let f = $Math.min(1, a.t / a.dur), dm = dmgOf(u), srv = server();
    let d = D(n), hs = u.type.hitSize;
    if(a.kind == "dagger"){
        if(f0 < 0.55 && f >= 0.55){
            let w = s.wp.w, p = w != null ? v1.set(w.x, w.y) : loc(u, d.hx * m.arm, d.hy, v1);
            let dir = $Angles.angle(p.x, p.y, a.x.tx, a.x.ty);
            if(s.tgt != null && !s.tgt.dead && s.tgt.vel != null){ let tt = p.dst(s.tgt) / 8; dir = $Angles.angle(p.x, p.y, s.tgt.x + s.tgt.vel.x * tt, s.tgt.y + s.tgt.vel.y * tt); }
            SPEARS.push({x: p.x, y: p.y, a: dir, d: 0, max: m.range + 20, team: u.team, dmg: m.dmg * dm, r: m.r, spin: true, sz: hs * m.L, spd: 8});
            STATS.thrown++; play("javelin-grind", p.x, p.y, 2.2, 0.25);
            s.cd2 = m.cd * 0.6;          // a new dagger appears in the hand
        }
    }else if(a.kind == "slam" || a.kind == "hammer"){
        let hit = a.kind == "hammer" ? 0.62 : 0.6;
        if(f0 < hit && f >= hit){
            let R = m.rad < 2 ? m.rad * hs : m.rad, fwd = m.reach < 2 ? hs * m.reach : hs * 0.5 + m.reach * 0.45;
            let p = loc(u, d.hx * m.arm * 0.3, fwd, v1), px = p.x, py = p.y;
            hurtUnits(u, px, py, R, $c22(px, py, R), $c23(srv, m, dm, u, px, py));
            hurtBuilds(u, px, py, R, $f24, m.dmg * 0.6 * dm);
            $Fx.bigShockwave.at(px, py); $Effect.shake(a.kind == "hammer" ? 10 : 2, 16, px, py);
            for(let i = 0; i < (a.kind == "hammer" ? 14 : 5); i++) $Fx.smokeCloud.at(px + $Mathf.range(R), py + $Mathf.range(R));
            if(a.kind == "hammer"){
                big("spar-slam", 2400, px, py, 0.7, 1.6);
                for(let i = 0; i < 3; i++) WAVES.push({x: px, y: py, t: -i * 9, life: 46, r: hs * (1.1 + i * 0.55), team: u.team, dmg: m.dmg * 0.25 * dm, kb: m.kb * (1 - i * 0.2), hit: {}});
                STATS.waves += 3;
                // rocks fall from the sky on the enemies in front
                for(let i = 0; i < m.rocks; i++){
                    let ang = u.rotation + $Mathf.range(55), r = hs * $Mathf.random(0.6, 2.2);
                    let tx = px + $Angles.trnsx(ang, r), ty = py + $Angles.trnsy(ang, r);
                    if(i < 3 && s.tgt != null && !s.tgt.dead){ tx = s.tgt.x + $Mathf.range(hs * 0.3); ty = s.tgt.y + $Mathf.range(hs * 0.3); }
                    ROCKS.push({x: tx, y: ty, t: -i * 7 - 20, life: 54, team: u.team, dmg: m.dmg * 0.4 * dm, sz: hs * $Mathf.random(0.18, 0.32), rot: $Mathf.random(360)});
                }
                STATS.rocks += m.rocks;
            }else play("mortar-thump", px, py, 1.4, 0.6);
        }
    }else if(a.kind == "bash"){
        s.bash = $Mathf.slope(f);
        if(f < 0.6) u.vel.trns(u.rotation, 5.5);
        let p = loc(u, 0, hs * 0.62, v1), px = p.x, py = p.y;
        hurtUnits(u, px, py, m.reach * 0.6, $c25(px, py, m), $c26(a, srv, m, dm, u));
        if(f >= 1) s.bash = 0;
    }else if(a.kind == "whip"){
        if(f0 < 0.7 && f >= 0.7){
            let w = s.wp.w, x0 = w != null ? w.x : u.x, y0 = w != null ? w.y : u.y, L = $Math.min(m.reach, $Mathf.dst(x0, y0, a.x.tx, a.x.ty) + 6);
            a.dir = $Angles.angle(x0, y0, a.x.tx, a.x.ty);
            let tx = x0 + $Angles.trnsx(a.dir, L), ty = y0 + $Angles.trnsy(a.dir, L);
            if(a.x.ally != null){
                let al = $Groups.unit.getByID(a.x.ally);
                if(al != null && !al.dead && WHIPPED != null){ al.apply(WHIPPED, 480); STATS.lash++; $Fx.hitBulletColor.at(al.x, al.y, a.dir, EMB); }
                play("tether-lash", tx, ty, 1.5, 0.7);
            }else{
                hurtUnits(u, (x0 + tx) / 2, (y0 + ty) / 2, L / 2 + 10, $c27(x0, y0, tx, ty), $c28(x0, y0, L, srv, m, dm, a));
                hurtBuilds(u, tx, ty, 12, $f29, m.dmg * 0.5 * dm);
                $Fx.hitBulletBig.at(tx, ty, a.dir, HOT); play("tether-lash", tx, ty, 1.2, 0.8);
            }
        }
    }else if(a.kind == "stab" || a.kind == "spin"){
        if(f0 < 0.5 && f >= 0.5){
            if(a.kind == "stab"){
                let x0 = u.x, y0 = u.y, x1 = u.x + $Angles.trnsx(u.rotation, hs * 0.5 + m.reach), y1 = u.y + $Angles.trnsy(u.rotation, hs * 0.5 + m.reach);
                hurtUnits(u, (x0 + x1) / 2, (y0 + y1) / 2, m.reach + hs * 0.5, $c30(x0, y0, x1, y1), $c31(srv, m, dm, u));
                hurtBuilds(u, x1, y1, 16, $f32, m.dmg * 0.6 * dm);
                play("harpoon-fire", x1, y1, 1.3, 0.5);
            }else{
                let R = hs * 0.5 + m.swing;
                hurtUnits(u, u.x, u.y, R, $c33(u, R), $c34(srv, m, dm, u));
                play("javelin-grind", u.x, u.y, 0.8, 0.6);
            }
        }
    }else if(a.kind == "throw"){
        let need = $Math.floor(a.t / 10) + 1;
        while(a.x.n < $Math.min(need, m.volley)){
            let side = (a.x.n % 2 == 0) ? 1 : -1, key = (m.pair && side < 0) ? "w2" : "w", w = s.wp[key];
            a.x.n++;
            let p = w != null ? v1.set(w.x, w.y) : loc(u, d.hx, d.hy, v1), dir = a.dir;
            if(s.tgt != null && !s.tgt.dead && s.tgt.vel != null) dir = $Angles.angle(p.x, p.y, s.tgt.x + s.tgt.vel.x * 20, s.tgt.y + s.tgt.vel.y * 20) + (m.volley > 1 ? (a.x.n - 2) * 4 : 0);
            SPEARS.push({x: p.x, y: p.y, a: dir, d: 0, max: m.throwR + 40, team: u.team, dmg: m.throwDmg * dm, r: m.r, sz: hs * m.L, spd: 9});
            STATS.thrown++; play("harpoon-fire", p.x, p.y, 1.1, 0.6);
            s["gone" + key] = 60;
        }
    }
    if(a.t >= a.dur){ s.atk = null; s.bash = 0; }
}
function embed(u, n, s, m, o){
    // the ancient sword's blow sinks into the ground and turns the tiles along it to magma
    let d = D(n), hs = u.type.hitSize, L = hs * m.L;
    let piv = swordPivot(u, n, 1, v1), aa = u.rotation - 90 + o.a;
    let hx = piv.x + $Angles.trnsx(aa, hs * 0.22), hy = piv.y + $Angles.trnsy(aa, hs * 0.22);
    $Effect.shake(18, 60, u.x, u.y); big("worldsplitter-fire", 4000, hx, hy, 0.45, 1.6);
    let mag = $Vars.content.block("magmarock"), done = {}, cnt = 0;
    for(let t = 0.2; t <= 1.0; t += 0.02){
        let x = hx + $Angles.trnsx(aa, L * t), y = hy + $Angles.trnsy(aa, L * t);
        if($Mathf.chance(0.4)) $Fx.titanExplosionLarge.at(x, y, 0, LAVA);
        if(!server() || mag == null) continue;
        let r = $Math.max(1, $Math.round(hs * 0.03 / 8));
        for(let ox = -r; ox <= r; ox++) for(let oy = -r; oy <= r; oy++){
            let tile = $Vars.world.tileWorld(x + ox * 8, y + oy * 8); if(tile == null) continue;
            let key = tile.pos(); if(done[key]) continue; done[key] = 1;
            if(tile.floor().isLiquid || tile.floor() == mag) continue;
            tile.setFloorNet(mag, tile.overlay()); cnt++;
        }
    }
    STATS.magma += cnt;
    let x1 = hx + $Angles.trnsx(aa, L), y1 = hy + $Angles.trnsy(aa, L);
    hurtUnits(u, (hx + x1) / 2, (hy + y1) / 2, L / 2 + 20, $c35(hx, hy, x1, y1), $c36(m, u));
    s.emb = {x: x1, y: y1, t: 0};
}
function updateProjectiles(){
    let srv = server();
    for(let i = SPEARS.length - 1; i >= 0; i--){
        let o = SPEARS[i], step = (o.spd || 9) * $Time.delta, x1 = o.x + $Angles.trnsx(o.a, step), y1 = o.y + $Angles.trnsy(o.a, step), hit = null;
        $Units.nearbyEnemies(o.team, $Math.min(o.x, x1) - 60, $Math.min(o.y, y1) - 60, $Math.abs(x1 - o.x) + 120, $Math.abs(y1 - o.y) + 120, cons(e => {
            if(hit == null && !e.dead && $Intersector.distanceSegmentPoint(o.x, o.y, x1, y1, e.x, e.y) < e.hitSize * 0.5 + 4) hit = e;
        }));
        let b = $Vars.world.buildWorld(x1, y1);
        o.x = x1; o.y = y1; o.d += step; o.rot = (o.rot || 0) + 24 * $Time.delta;
        if(hit != null){ if(srv) hit.damage(o.dmg); $Fx.hitBulletBig.at(hit.x, hit.y, o.a, EMB); play("grapple-bite", hit.x, hit.y, o.spin ? 1.6 : 0.9, 0.6); SPEARS.splice(i, 1); continue; }
        if(b != null && b.team != o.team){ if(srv) b.damage(o.team, o.dmg * 0.6); $Fx.hitBulletBig.at(x1, y1, o.a, EMB); SPEARS.splice(i, 1); continue; }
        if(o.d >= o.max){ $Fx.hitBulletColor.at(o.x, o.y, o.a, EMB); SPEARS.splice(i, 1); }
    }
    for(let i = WAVES.length - 1; i >= 0; i--){
        let w = WAVES[i]; w.t += $Time.delta;
        if(w.t < 0) continue;
        if(w.t > w.life){ WAVES.splice(i, 1); continue; }
        let R = w.r * $Interp.pow2Out.apply(w.t / w.life);
        $Units.nearbyEnemies(w.team, w.x - R - 40, w.y - R - 40, R * 2 + 80, R * 2 + 80, cons($c37(w, R, srv)));
    }
    for(let i = ROCKS.length - 1; i >= 0; i--){
        let r = ROCKS[i]; r.t += $Time.delta;
        if(r.t < r.life) continue;
        // crash
        $Fx.titanExplosionLarge.at(r.x, r.y, 0, DUST); $Fx.bigShockwave.at(r.x, r.y); for(let k = 0; k < 4; k++) $Fx.breakProp.at(r.x + $Mathf.range(r.sz), r.y + $Mathf.range(r.sz), 0, DUST);
        $Effect.shake(3, 10, r.x, r.y); play("mortar-thump", r.x, r.y, 0.6, 0.9);
        let R = r.sz * 0.9;
        $Units.nearbyEnemies(r.team, r.x - R - 40, r.y - R - 40, R * 2 + 80, R * 2 + 80, cons($c38(r, R, srv)));
        if(srv) $Vars.indexer.allBuildings(r.x, r.y, R, cons($c39(r)));
        ROCKS.splice(i, 1);
    }
}

// ------------------------------------------------------------------------------------------------ Foundry cannon, Smelter aura, brace
function cannon(u, n, s){
    let c = KIT[n].cannon, f = s.fc || (s.fc = {ph: 0, t: 0, cd: 120, op: 0, ov: 0});
    f.t += $Time.delta;
    if(f.cd > 0) f.cd -= $Time.delta;
    let want = f.ph >= 1 && f.ph <= 3 ? 1 : 0, w = 0.08, dt = $Math.min($Time.delta, 3);
    f.ov += (w * w * (want - f.op) - 2 * 0.9 * w * f.ov) * dt; f.op = $Mathf.clamp(f.op + f.ov * dt);
    if(f.ph == 0){
        if(f.cd > 0 || s.wantBlk && isPilot(u)) return;
        let ok = false;
        if(isPilot(u)) ok = u.isShooting && s.aimX != null;
        else ok = s.tgt != null && u.within(s.tgt, c.range * (D(n).k || 1)) && !u.within(s.tgt, u.hitSize);
        if(!ok) return;
        f.ph = 1; f.t = 0; play("vault-door", u.x, u.y, 0.7, 0.9);
    }else if(f.ph == 1 && f.op >= 0.95){ f.ph = 2; f.t = 0; big($Sounds.chargeVela, 2000, u.x, u.y, 0.45, 1.3); }
    else if(f.ph == 2){
        if(s.aimX != null) u.rotation = $Angles.moveToward(u.rotation, $Angles.angle(u.x, u.y, s.aimX, s.aimY), u.type.rotateSpeed * 0.6 * $Time.delta);
        if(f.t >= c.charge){
            let p = loc(u, 0, u.hitSize * 0.35, v1);
            CANN.push({x: p.x, y: p.y, a: u.rotation, d: 0, max: c.range * (D(n).k || 1), team: u.team, dmg: c.dmg * dmgOf(u), hit: {}, hb: {}, w: 26 * (D(n).k || 1)});
            STATS.cannon++;
            big("behemoth-fire", 2600, p.x, p.y, 0.8, 1.6); big($Sounds.shootFlamePlasma, 2000, p.x, p.y, 0.6, 1.4);
            $Effect.shake(10, 40, p.x, p.y); $Fx.titanExplosionLarge.at(p.x, p.y, 0, LAVA);
            f.ph = 3; f.t = 0;
        }
    }else if(f.ph == 3 && f.t >= 30){ f.ph = 0; f.t = 0; f.cd = c.cd; play("vault-door", u.x, u.y, 0.8, 0.8); }
}
function updateCannon(){
    let srv = server();
    for(let i = CANN.length - 1; i >= 0; i--){
        let o = CANN[i], step = 7 * $Time.delta, x0 = o.x, y0 = o.y, x1 = x0 + $Angles.trnsx(o.a, step), y1 = y0 + $Angles.trnsy(o.a, step);
        $Units.nearbyEnemies(o.team, $Math.min(x0, x1) - 80, $Math.min(y0, y1) - 80, $Math.abs(x1 - x0) + 160, $Math.abs(y1 - y0) + 160, cons($c40(o, x0, y0, x1, y1, srv)));
        World.raycastEachWorld(x0, y0, x1, y1, $c41(o, srv));
        if($Mathf.chance(0.5)) $Fx.fire.at(x1 + $Mathf.range(o.w), y1 + $Mathf.range(o.w));
        o.x = x1; o.y = y1; o.d += step;
        if(o.d >= o.max){ $Fx.titanExplosionLarge.at(o.x, o.y, 0, LAVA); $Fx.bigShockwave.at(o.x, o.y); big("pyroclast-fire", 2000, o.x, o.y, 0.8, 1.2); CANN.splice(i, 1); }
    }
}
function aura(u, n, s){
    let a = KIT[n].aura; if(a == null) return;
    if((s.au = (s.au || 0) - $Time.delta) > 0) return; s.au = 15;
    let srv = server();
    hurtUnits(u, u.x, u.y, a.r, $c42(u, a), $c43(srv, a, u));
}
function brace(u, n, s){
    let b = KIT[n].brace; if(b == null) return;
    if(s.brcd > 0) s.brcd -= $Time.delta;
    let want = isPilot(u) ? s.wantBlk : s.wantBrace; s.wantBrace = false;
    if(want && !(s.brcd > 0) && !(s.br > 0)){ s.br = b.dur; s.brcd = b.cd; play($Sounds.shieldWave, u.x, u.y, 0.8, 1); }
}

// ------------------------------------------------------------------------------------------------ makers
function kidsOf(m){ let l = KIDS[m.id] || (KIDS[m.id] = []); for(let i = l.length - 1; i >= 0; i--){ let k = $Groups.unit.getByID(l[i]); if(k == null || k.dead) l.splice(i, 1); } return l; }
function make(m, name, x, y){
    let t = T[name]; if(t == null || !server()) return null;
    if(!$Units.canCreate(m.team, t)) return null;
    // made guards get no physics body: they slide past one another into formation instead of shoving
    let k = t.create(m.team); k.rotation = m.rotation; k.set(x, y);
    k.hasPhysicsRef = true;
    k.add();
    MOM[k.id] = m.id; kidsOf(m).push(k.id);
    k.controller(name == "forgehand" ? workerAI() : guardAI());
    STATS.made++;
    return k;
}
function missing(m, list){
    let l = kidsOf(m), cnt = {};
    for(let i = 0; i < l.length; i++){ let k = $Groups.unit.getByID(l[i]); if(k != null) cnt[ids[k.type.id]] = (cnt[ids[k.type.id]] || 0) + 1; }
    let out = []; for(let i = 0; i < list.length; i++) if((cnt[list[i][0]] || 0) < list[i][1]) out.push(list[i][0]);
    return out;
}
function produce(u, n, s){
    let p = KIT[n].prod; if(p == null) return;
    if(s.pt == null) s.pt = p.every * 0.5;
    if((s.pt -= $Time.delta) > 0) return; s.pt = p.every;
    let need = missing(u, p.list); if(need.length == 0) return;
    let q = loc(u, $Mathf.range(u.hitSize * 0.3), -u.hitSize * 0.55, v1);
    if(make(u, need[0], q.x, q.y) != null){ $Fx.spawnShockwave.at(q.x, q.y, 14); $Fx.titanExplosion.at(q.x, q.y, 0, LAVA); play("flame-burst-short", q.x, q.y, 1.1, 0.6); }
}
function forge(u, n, s){
    let fg = KIT[n].forge; if(fg == null) return;
    let v = s.vf || (s.vf = {ph: 0, t: 0, cd: fg.every * 0.4, out: [], still: 0});
    v.t += $Time.delta;
    if(u.vel.len() < 0.05) v.still += $Time.delta; else v.still = 0;
    if(v.ph == 0){
        if((v.cd -= $Time.delta) > 0) return;
        let need = missing(u, fg.list); if(need.length == 0){ v.cd = 300; return; }
        let ok = isPilot(u) ? v.still > 120 : nearest(u, 220 + u.hitSize, false) == null;
        if(!ok){ v.cd = 60; return; }
        v.ph = 1; v.t = 0; v.out = need; big("spar-slam", 3000, u.x, u.y, 0.5, 1.6); $Effect.shake(8, 40, u.x, u.y);
        return;
    }
    u.vel.setZero(); u.apply($StatusEffects.unmoving, 6);
    if(v.ph == 1 && v.t >= 60){ v.ph = 2; v.t = 0; big("flamethrower-heavy", 3000, u.x, u.y, 0.5, 1.3); }
    else if(v.ph == 2){
        if($Mathf.chance(0.4 * $Time.delta)){ let d = D(n), vt = d.vents[$Math.floor($Math.random() * d.vents.length)], q = loc(u, vt[0], vt[1], v1); $Fx.fire.at(q.x, q.y); $Fx.smokeCloud.at(q.x, q.y); }
        if(v.t >= 360){ v.ph = 3; v.t = 0; play("vault-door", u.x, u.y, 0.4, 1); big($Sounds.explosionTitan, 3000, u.x, u.y, 0.6, 0.8); }
    }else if(v.ph == 3 && v.t >= 50){ v.ph = 4; v.t = 0; v.k = 0; }
    else if(v.ph == 4){
        let i = $Math.floor(v.t / 12);
        while(v.k < $Math.min(i + 1, v.out.length)){
            let q = loc(u, $Mathf.range(u.hitSize * 0.05), D(n).vents[0][1] + u.hitSize * 0.1, v1), k = make(u, v.out[v.k], q.x, q.y);
            if(k != null){ k.vel.trns(u.rotation, 2.5); $Fx.titanExplosion.at(q.x, q.y, 0, LAVA); }
            v.k++;
        }
        if(v.k >= v.out.length && v.t > v.out.length * 12 + 30){ v.ph = 5; v.t = 0; }
    }else if(v.ph == 5 && v.t >= 50){ v.ph = 0; v.t = 0; v.cd = fg.every; }
}
function forgeGlow(u){ let s = S[u.id]; if(s == null || s.vf == null) return 0; let v = s.vf; return v.ph == 1 ? v.t / 60 : v.ph == 2 || v.ph == 3 || v.ph == 4 ? 1 : v.ph == 5 ? 1 - v.t / 50 : 0; }
function chestOpen(u){ let s = S[u.id]; if(s == null || s.vf == null) return 0; let v = s.vf; return v.ph == 3 ? $Interp.pow2Out.apply(v.t / 50) : v.ph == 4 ? 1 : v.ph == 5 ? 1 - $Interp.pow2In.apply(v.t / 50) : 0; }

function guardMove(ai){
    let u = ai.unit, s = st(u), m = MOM[u.id] != null ? $Groups.unit.getByID(MOM[u.id]) : null, t = ai.target;
    if(m == null || m.dead){ s.guard = false; if(t != null){ ai.moveTo(t, u.type.range * 0.8); u.lookAt(t); } return; }
    let l = kidsOf(m).filter($f44);
    let i = l.indexOf(u.id), n = $Math.max(1, l.length);
    let a = m.rotation + 360 * i / n, R = m.hitSize * 0.6 + 10 + u.hitSize * 0.7 + (n > 10 ? 14 : 0);
    let px = m.x + $Angles.trnsx(a, R), py = m.y + $Angles.trnsy(a, R);
    let e = $Units.closestTarget(u.team, u.x, u.y, 300, boolf($f45), boolf($f46));
    s.guard = e != null;
    let mel = KIT[ids[u.type.id]].mel;
    if(e != null && u.within(e, reachOf(u, mel) + 30) && m.within(e, R + 120)) ai.moveTo(e, 6);
    else ai.moveTo(v2.set(px, py), 2);
    if(e != null) u.lookAt(e); else u.lookAt(a);
}
function workerMove(ai){
    let u = ai.unit, s = st(u);
    if((s.wt = (s.wt || 0) - $Time.delta) <= 0){
        s.wt = 30;
        let best = null, bf = 0.93, m = MOM[u.id] != null ? $Groups.unit.getByID(MOM[u.id]) : null, cx = m != null ? m.x : u.x, cy = m != null ? m.y : u.y;
        $Units.nearby(u.team, cx, cy, 500, cons(o => { if(o.dead || o == u || ids[o.type.id] == "forgehand") return; let f = o.health / o.maxHealth; if(f < bf){ bf = f; best = o; } }));
        s.ward = best != null ? best.id : (m != null ? m.id : null);
    }
    let w = s.ward != null ? $Groups.unit.getByID(s.ward) : null;
    if(w == null || w.dead){ s.guard = false; return; }
    let e = $Units.closestEnemy(u.team, w.x, w.y, 420, boolf($f47));
    let a = e != null ? w.angleTo(e) : w.rotation + 90 + (u.id % 3) * 60;
    let px = w.x + $Angles.trnsx(a, w.hitSize * 0.5 + u.hitSize * 0.5 + 6), py = w.y + $Angles.trnsy(a, w.hitSize * 0.5 + u.hitSize * 0.5 + 6);
    ai.moveTo(v2.set(px, py), 1.5);
    s.guard = e != null;
    if(e != null) u.lookAt(e); else u.lookAt(a);
}

// ------------------------------------------------------------------------------------------------ poses each tick: springs, arms, world positions
function weaponTarget(u, n, s, m, key, sd){
    // local [x, y, angle] of a held weapon's centre-line (its grip is found along that line)
    let d = D(n), hs = u.type.hitSize, hx = d.hx, hy = d.hy, a = s.atk, L = hs * (m.L || 1);
    let f = a != null ? $Math.min(1, a.t / a.dur) : 0;
    if(m.kind == "dagger"){
        let x = sd * hx * 1.15, y = hy + hs * 0.18, ang = 90 + sd * 12;
        if(a != null && a.kind == "dagger"){ let back = f < 0.45 ? $Interp.pow2Out.apply(f / 0.45) : 1 - $Interp.pow3In.apply((f - 0.45) / 0.55); y = $Mathf.lerp(hy + hs * 0.6, hy - hs * 0.25, back); x = $Mathf.lerp(sd * hx * 0.6, sd * hx * 1.3, back); ang = 90 + sd * (12 + 40 * back); }
        return [x, y, ang];
    }
    if(m.kind == "slam"){
        let x = sd * hx * 1.2, y = hy + hs * 0.35, lift = 0;
        if(a != null){ if(f < 0.55) lift = $Interp.pow2Out.apply(f / 0.55); else if(f < 0.62) lift = 1 - (f - 0.55) / 0.07; else lift = 0;
            let fwd = f >= 0.55 ? $Interp.pow2In.apply($Math.min(1, (f - 0.55) / 0.07)) : 0;
            x = $Mathf.lerp(sd * hx * 1.2, sd * hx * 0.5, fwd); y = $Mathf.lerp(hy + hs * 0.1 * (1 - lift), hy + hs * 0.5 + (m.reach || 26) * 0.45, fwd); }
        s.lift = lift;
        return [x, y, 90 + sd * 8 - lift * 20 * sd];
    }
    if(m.kind == "hammer"){
        let x = sd * hx * 1.15, y = hy + hs * 0.15, ang = 90 + sd * 25, lift = 0;
        if(a != null){
            if(f < 0.5){ let e = $Interp.pow2Out.apply(f / 0.5); ang = 90 + sd * (25 + 120 * e); lift = e; x = sd * hx * (1.15 - 0.3 * e); y = hy - hs * 0.15 * e; }
            else if(f < 0.62){ let e = $Interp.pow3In.apply((f - 0.5) / 0.12); ang = 90 + sd * 145 * (1 - e); lift = 1 - e; x = $Mathf.lerp(sd * hx * 0.85, sd * hx * 0.35, e); y = $Mathf.lerp(hy - hs * 0.15, hs * 0.5, e); }
            else{ let e = (f - 0.62) / 0.38; ang = 90; x = $Mathf.lerp(sd * hx * 0.35, sd * hx * 1.15, $Interp.smooth.apply(e)); y = $Mathf.lerp(hs * 0.5, hy + hs * 0.15, $Interp.smooth.apply(e)); }
        }
        s.lift = lift;
        return [x, y, ang];
    }
    if(m.kind == "whip") return [sd * hx * 1.2, hy + hs * 0.15, a != null ? 90 - wrap(u.rotation - a.dir) * 0.6 : 90 + sd * 30];
    if(m.kind == "spear"){
        if(m.pair){
            let x = sd * hx * 1.05, y = hy + L * 0.15, ang = 90 + sd * 8;
            if(a != null && a.kind == "throw"){ let ph = (a.t % 20) / 20; y = hy + L * (0.15 - 0.25 * $Mathf.slope(ph)); }
            if(a != null && a.kind == "stab" && sd > 0){ y += (m.reach * 0.6) * $Mathf.slope(f); ang = 90; x = sd * hx * 0.5; }
            if(a != null && a.kind == "spin"){ ang = 90 + 360 * $Interp.pow2Out.apply(f) * sd; }
            return [x, y, ang];
        }
        let x = hx * 0.75, y = hy + L * 0.12, ang = 90 + 10;
        if(a != null && a.kind == "stab"){ x = hx * 0.25; ang = 90; y += m.reach * 0.7 * $Mathf.slope(f); }
        if(a != null && a.kind == "spin"){ ang = 90 + 360 * $Interp.pow2Out.apply(f); x = $Angles.trnsx(ang - 90, hs * 0.1); y = hs * 0.25 + $Angles.trnsy(ang - 90, hs * 0.1); }
        if(a != null && a.kind == "throw"){ y = hy + L * (0.12 - 0.3 * $Mathf.slope(f)); }
        return [x, y, ang];
    }
    return [sd * hx, hy, 90];
}
function updatePoses(u, n, s){
    let k = KIT[n], hs = u.type.hitSize, wsp = 0.22 / $Math.sqrt($Math.max(1, hs / 12)), d = D(n);
    let shs = shieldsOf(u, n, s);
    // shields
    for(let i = 0; i < shs.length; i++){
        let sh = shs[i], c = sh.c;
        if(c.fly != null){
            // a flying shield: turn to face the nearest enemy, side by side in front of the Crucible
            let e = s.tgt != null && !s.tgt.dead ? s.tgt : null, th = e != null ? u.angleTo(e) : u.rotation;
            let side = c.fly == 0 ? 1 : -1, cx = u.x + $Angles.trnsx(th + side * 26, hs * 0.95), cy = u.y + $Angles.trnsy(th + side * 26, hs * 0.95);
            let p = pose(s, sh.key, cx, cy, th);
            spring(p, cx, cy, th, 0.08);
            s.wp[sh.key] = {x: p.x, y: p.y, a: p.a};
            continue;
        }
        let t = shieldTarget(u, n, c, s.blk, s);
        let p = pose(s, sh.key, t[0], t[1], t[2]);
        spring(p, t[0], t[1], t[2], c.float ? wsp * 0.5 : wsp);
        let q = loc(u, p.x, p.y, v1);
        s.wp[sh.key] = {x: q.x, y: q.y, a: u.rotation - 90 + p.a, lx: p.x, ly: p.y, la: p.a};
    }
    // weapons
    let m = k.mel;
    if(m != null){
        if(m.kind == "twin" || m.kind == "great"){
            stepSwords(u, n, s, m);
            let sides = m.kind == "great" ? [1] : [1, -1];
            for(let j = 0; j < sides.length; j++){
                let sd = sides[j], key = sd > 0 ? "w" : "w2", o = swordOf(s, key, 90 - sd * (m.kind == "great" ? 60 : 28));
                let piv = swordPivot(u, n, sd, v1), aa = u.rotation - 90 + o.a, grip = m.kind == "great" ? hs * 0.22 : hs * 0.32, L = hs * m.L;
                let gx = piv.x + $Angles.trnsx(aa, grip), gy = piv.y + $Angles.trnsy(aa, grip);
                s.wp[key] = {x: gx + $Angles.trnsx(aa, L * 0.42), y: gy + $Angles.trnsy(aa, L * 0.42), a: aa, gx: gx, gy: gy};
            }
        }else{
            let keys = m.pair ? [["w", 1], ["w2", -1]] : [["w", m.arm != null ? m.arm : 1]];
            for(let j = 0; j < keys.length; j++){
                let key = keys[j][0], sd = keys[j][1], t = weaponTarget(u, n, s, m, key, sd);
                let p = pose(s, key, t[0], t[1], t[2]);
                spring(p, t[0], t[1], t[2], (s.atk != null ? 2.2 : 1) * wsp);
                let q = loc(u, p.x, p.y, v1);
                s.wp[key] = {x: q.x, y: q.y, a: u.rotation - 90 + p.a};
            }
        }
    }
    // arms: shoulder -> grip, elbow solved, bent outward
    let arms = s.armsDef || (s.armsDef = armsOf(u, n)), L1 = $Math.max(d.hx * 0.62, hs * 0.36), L2 = L1;
    s.arms = null; if($Vars.headless || s.far){ gone(s); return; }      // v23.6: the arms are only for the eye
    s.arms = [];
    for(let i = 0; i < arms.length; i++){
        let ar = arms[i], sp = loc(u, ar.sx, ar.sy, v1), sx = sp.x, sy = sp.y, hx, hy, ha;
        if(ar.hold != null && s.wp[ar.hold[0]] != null && !(s["gone" + ar.hold[0]] > 30 && false)){
            let w = s.wp[ar.hold[0]];
            let along = ar.hold[1], off = ar.hold[2];
            let isShield = ar.hold[0].charAt(0) == "s";
            let ext = isShield ? hs * (shs.find($c48(ar)) != null ? shs.find($c49(ar)).c.w : 1) : hs * (m != null ? m.L || 1 : 1);
            if(isShield){ hx = w.x + $Angles.trnsx(w.a + 90, ext * along) - $Angles.trnsx(w.a, hs * 0.06); hy = w.y + $Angles.trnsy(w.a + 90, ext * along) - $Angles.trnsy(w.a, hs * 0.06); ha = w.a; }
            else if(w.gx != null && along > -0.3){ hx = w.gx + $Angles.trnsx(w.a, ext * (along + 0.0) * 0.5); hy = w.gy + $Angles.trnsy(w.a, ext * (along + 0.0) * 0.5); ha = w.a; }
            else{ hx = w.x + $Angles.trnsx(w.a, ext * along); hy = w.y + $Angles.trnsy(w.a, ext * along); ha = w.a; }
        }else{
            let r = loc(u, ar.side * d.hx * 1.0, d.hy - hs * 0.08, v2); hx = r.x; hy = r.y; ha = u.rotation;
        }
        // reach limit
        let dd = $Mathf.dst(sx, sy, hx, hy), reach = L1 + L2 - 0.01;
        if(dd > reach){ let a = $Angles.angle(sx, sy, hx, hy); hx = sx + $Angles.trnsx(a, reach); hy = sy + $Angles.trnsy(a, reach); dd = reach; }
        let a = $Angles.angle(sx, sy, hx, hy), cosv = $Mathf.clamp((L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * $Math.max(0.01, dd)), -1, 1);
        let bend = $Math.acos(cosv) * 180 / $Math.PI * ar.side;
        let ex = sx + $Angles.trnsx(a - bend, L1), ey = sy + $Angles.trnsy(a - bend, L1);
        s.arms.push({sx: sx, sy: sy, ex: ex, ey: ey, hx: hx, hy: hy, ha: ha});
    }
    gone(s);
}
const GONE = ["gonew", "gonew2"];
function gone(s){ for(let i = 0; i < GONE.length; i++){ let k = GONE[i]; if(s[k] > 0) s[k] -= $Time.delta; } }

// ------------------------------------------------------------------------------------------------ update
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t5();
});

// ------------------------------------------------------------------------------------------------ drawing
function seg(r, x0, y0, x1, y1, w){ $Draw.rect(r, (x0 + x1) / 2, (y0 + y1) / 2, w, $Mathf.dst(x0, y0, x1, y1) + w * 0.4, $Angles.angle(x0, y0, x1, y1) - 90); }
function drawArms(u, n, s){
    let q = u.type.hitSize > 150 ? "-l" : u.type.hitSize > 45 ? "-m" : "", as = reg("arm-seg" + q), aj = reg("arm-joint" + q), ah = reg("arm-hand" + q); if(as == null || s.arms == null) return;
    let hs = u.type.hitSize, w = $Math.max(2.2, hs * 0.12), z = bodyZ(u);
    for(let i = 0; i < s.arms.length; i++){
        let a = s.arms[i];
        $Draw.z(z + 0.0016); $Draw.color();
        seg(as, a.sx, a.sy, a.ex, a.ey, w); seg(as, a.ex, a.ey, a.hx, a.hy, w * 0.85);
        $Draw.rect(aj, a.sx, a.sy, w * 1.5, w * 1.5, u.rotation); $Draw.rect(aj, a.ex, a.ey, w * 1.25, w * 1.25, u.rotation);
        $Draw.z(z + 0.0024);
        $Draw.rect(ah, a.hx, a.hy, w * 1.3, w * 1.3, a.ha - 90);
    }
    // struts that carry mounted shields (Clinker's back shield, the Smelter's shoulder shields)
    let shs = s.sh || [];
    for(let i = 0; i < shs.length; i++){
        let c = shs[i].c, wp = s.wp[shs[i].key]; if(wp == null) continue;
        if(c.back || c.mount != null){
            let d = D(n), base = c.back ? loc(u, 0, 0, v1) : loc(u, c.mount * d.hx * 0.8, d.hy, v1);
            $Draw.z(z + 0.0015); seg(as, base.x, base.y, wp.x, wp.y, w * 0.9); $Draw.rect(aj, base.x, base.y, w * 1.4, w * 1.4, u.rotation);
        }
    }
}
function drawShields(u, n, s){
    let shs = s.sh; if(shs == null) return;
    let z = bodyZ(u), hs = u.type.hitSize;
    for(let i = 0; i < shs.length; i++){
        let sh = shs[i], c = sh.c, r = reg(c.r), wp = s.wp[sh.key]; if(r == null || wp == null) continue;
        let grow = sh.br > 0 ? $Math.max(0, 1 - sh.br / 60) : 1;
        if(grow <= 0) continue;
        let wd = hs * c.w, ht = wd * rh(r) / rw(r);
        $Draw.z(c.float || c.fly != null ? $Layer.flyingUnitLow - 0.5 : z + 0.002 + (c.back && s.blk < 0.5 ? -0.0012 : 0));
        if(grow < 1){ $Draw.color(HOT, 0.3 + 0.6 * grow); $Draw.mixcol(EMB, 1 - grow); }
        else{ let dmg = 1 - sh.hp / c.hp; $Draw.color(1, 1 - dmg * 0.25, 1 - dmg * 0.35, 1); }
        $Draw.rect(r, wp.x, wp.y, wd, ht * grow, wp.a - 90);
        $Draw.mixcol();
        if(c.float || c.fly != null){
            // thrusters hold it up
            let nT = c.float ? 5 : 2;
            for(let k = 0; k < nT; k++){
                let off = (k - (nT - 1) / 2) * wd * (c.float ? 0.2 : 0.48), tx = wp.x + $Angles.trnsx(wp.a + 90, off) - $Angles.trnsx(wp.a, ht * 0.55), ty = wp.y + $Angles.trnsy(wp.a + 90, off) - $Angles.trnsy(wp.a, ht * 0.55);
                let fl = ht * (0.35 + 0.1 * $Mathf.absin(CLK + k * 7, 2, 1));
                $Draw.z($Layer.flyingUnitLow - 0.6);
                $Draw.color(LAVA, 0.8); $Fill.tri(tx + $Angles.trnsx(wp.a + 90, ht * 0.12), ty + $Angles.trnsy(wp.a + 90, ht * 0.12), tx - $Angles.trnsx(wp.a + 90, ht * 0.12), ty - $Angles.trnsy(wp.a + 90, ht * 0.12), tx - $Angles.trnsx(wp.a, fl), ty - $Angles.trnsy(wp.a, fl));
                $Draw.color(HOT); $Fill.tri(tx + $Angles.trnsx(wp.a + 90, ht * 0.06), ty + $Angles.trnsy(wp.a + 90, ht * 0.06), tx - $Angles.trnsx(wp.a + 90, ht * 0.06), ty - $Angles.trnsy(wp.a + 90, ht * 0.06), tx - $Angles.trnsx(wp.a, fl * 0.55), ty - $Angles.trnsy(wp.a, fl * 0.55));
                $Fill.light(tx, ty, 10, ht * 0.5, $Tmp.c1.set(HOT).mul(1, 1, 1, 0.5), $Tmp.c2.set(LAVA).mul(1, 1, 1, 0));
            }
            $Draw.z($Layer.groundUnit - 1); $Draw.color(0, 0, 0, 0.22); $Fill.rect(wp.x - hs * 0.06, wp.y - hs * 0.1, wd * 0.8, ht * 0.5);
        }
    }
    $Draw.color();
}
function drawWeapons(u, n, s){
    let k = KIT[n], m = k.mel, z = bodyZ(u), a = s.atk, hs = u.type.hitSize;
    if(m == null) return;
    let r = reg(m.r); if(r == null) return;
    $Draw.z(z + 0.0022); $Draw.color();
    let L = hs * (m.L || 1);
    if(m.kind == "twin" || m.kind == "great"){
        let sides = m.kind == "great" ? [1] : [1, -1];
        for(let j = 0; j < sides.length; j++){
            let key = sides[j] > 0 ? "w" : "w2", w = s.wp[key], o = s.sw != null ? s.sw[key] : null; if(w == null) continue;
            let wd = L * rw(r) / rh(r);
            // a smear behind a fast blade
            if(o != null && $Math.abs(o.w) > 2){
                let aw = $Math.min($Math.abs(o.w) * 3, 80) * (o.w > 0 ? -1 : 1);
                $Draw.color(HOT, $Math.min(0.35, $Math.abs(o.w) / 40)); $Lines.stroke($Math.max(2, wd * 0.5));
                for(let q = 1; q <= 4; q++){
                    let aa = w.a + aw * q / 4, x0 = w.gx + $Angles.trnsx(aa, L * 0.6), y0 = w.gy + $Angles.trnsy(aa, L * 0.6), x1 = w.gx + $Angles.trnsx(aa, L), y1 = w.gy + $Angles.trnsy(aa, L);
                    $Draw.alpha($Math.min(0.3, $Math.abs(o.w) / 50) * (1 - q / 5)); $Lines.line(x0, y0, x1, y1);
                }
                $Draw.color();
            }
            if(s.emb != null && m.kind == "great") $Draw.color(0.85, 0.75, 0.7);
            $Draw.rect(r, w.x, w.y, wd, L, w.a - 90);
            $Draw.color();
        }
        return;
    }
    let keys = m.pair ? ["w", "w2"] : ["w"];
    for(let j = 0; j < keys.length; j++){
        let key = keys[j], w = s.wp[key]; if(w == null) continue;
        if(m.kind == "dagger"){
            if(s.cd2 > 0 && a == null){ let g = 1 - s.cd2 / (m.cd * 0.6); $Draw.color(HOT, 0.3 + 0.6 * g); $Draw.mixcol(EMB, 1 - g); }
            if(!(a != null && a.t / a.dur > 0.55)) $Draw.rect(r, w.x, w.y, L * rw(r) / rh(r), L, w.a - 90);
            $Draw.mixcol(); $Draw.color();
        }else if(m.kind == "slam"){
            // the scepter seen from above: its head grows as it rises, its shadow falls away
            let lift = s.lift || 0, sz = L * (1 + 0.6 * lift), hx = w.x + $Angles.trnsx(w.a, hs * 0.35), hy = w.y + $Angles.trnsy(w.a, hs * 0.35);
            $Draw.z(z + 0.0019); $Draw.color(0, 0, 0, 0.3 * (0.4 + lift)); $Fill.circle(hx - lift * hs * 0.15, hy - lift * hs * 0.25, L * 0.36);
            $Draw.z(z + 0.0022 + lift * 0.001); $Draw.color();
            $Lines.stroke($Math.max(1.5, hs * 0.06), $Color.valueOf("4a4b53")); $Lines.line(w.x, w.y, hx, hy); $Lines.stroke($Math.max(1, hs * 0.03), $Color.valueOf("989aa4")); $Lines.line(w.x, w.y, hx, hy); $Draw.color();
            $Draw.rect(r, hx, hy, sz, sz, w.a - 90 + lift * 25);
        }else if(m.kind == "hammer"){
            let lift = s.lift || 0, sc = 1 + 0.35 * lift, wd = L * rw(r) / rh(r);
            $Draw.z(z + 0.0019); $Draw.color(0, 0, 0, 0.25 * lift); $Draw.rect(r, w.x - hs * 0.1 * lift, w.y - hs * 0.18 * lift, wd, L, w.a - 90);
            $Draw.z(z + 0.0022 + lift * 0.001); $Draw.color(); $Draw.rect(r, w.x + $Angles.trnsx(w.a, L * 0.1 * lift), w.y + $Angles.trnsy(w.a, L * 0.1 * lift), wd * sc, L * sc, w.a - 90);
        }else if(m.kind == "whip"){
            $Draw.rect(r, w.x, w.y, L * rw(r) / rh(r), L, w.a - 90);
            let px = w.x + $Angles.trnsx(w.a, L * 0.45), py = w.y + $Angles.trnsy(w.a, L * 0.45), len = hs * 0.4, dir = w.a + 150, f = 0;
            if(a != null && a.kind == "whip"){ f = $Math.min(1, a.t / a.dur); dir = $Angles.angle(px, py, a.x.tx, a.x.ty); len = $Math.min(m.reach, $Mathf.dst(px, py, a.x.tx, a.x.ty) + 6) * $Interp.pow2Out.apply($Math.min(1, f / 0.7)); }
            let bend = (a != null ? (1 - $Math.min(1, f / 0.7)) : 0.6) * 0.35 * (m.arm || 1);
            $Lines.stroke($Math.max(1.6, hs * 0.05), $Color.valueOf("5a463c"));
            $Lines.beginLine(); $Lines.linePoint(px, py); let ox = px, oy = py;
            for(let k2 = 1; k2 <= 18; k2++){
                let t = k2 / 18, sw = a == null ? $Mathf.sin(CLK * 0.08 + t * 4, 1, 0.2) : 0;
                let wx = px + $Angles.trnsx(dir, len * t) + $Angles.trnsx(dir + 90, ($Math.sin(t * $Math.PI) * bend + sw * t) * len), wy = py + $Angles.trnsy(dir, len * t) + $Angles.trnsy(dir + 90, ($Math.sin(t * $Math.PI) * bend + sw * t) * len);
                $Lines.linePoint(wx, wy); ox = wx; oy = wy;
            }
            $Lines.endLine();
            if(f > 0.6 && f < 0.85){ $Draw.color(HOT); $Fill.circle(ox, oy, 3); }
        }else if(m.kind == "spear"){
            let gone = s["gone" + key] > 0;
            if(gone){ let g = 1 - s["gone" + key] / 60; $Draw.color(HOT, 0.3 + 0.6 * g); $Draw.mixcol(EMB, 1 - g); }
            $Draw.rect(r, w.x, w.y, L * rw(r) / rh(r), L * (gone ? $Math.max(0.05, 1 - s["gone" + key] / 60) : 1), w.a - 90);
            $Draw.mixcol(); $Draw.color();
            if(a != null && a.kind == "spin"){ let f = $Math.min(1, a.t / a.dur); $Draw.color(HOT, 0.3 * (1 - f)); $Lines.stroke(3); $Lines.circle(u.x, u.y, hs * 0.5 + m.swing * $Interp.pow2Out.apply(f)); $Draw.color(); }
        }
    }
    $Draw.color();
}
function drawShell(u, n, s){
    let r = reg(n + "-shell"); if(r == null || s.shl == null) return;
    let k = D(n).dk || 1, max = WD.shell[n], z = bodyZ(u);
    let f = s.shl.br > 0 ? $Math.max(0, 1 - s.shl.br / 90) : 1;
    if(s.shl.br > 0 && f <= 0) return;
    let hp = $Mathf.clamp(u.shield / max);
    $Draw.z(z + 0.0012);
    if(s.shl.br > 0){ $Draw.color(HOT, f * 0.8); $Draw.mixcol(EMB, 1 - f); }
    else $Draw.color(1, 0.72 + 0.28 * hp, 0.62 + 0.38 * hp, 1);
    $Draw.rect(r, u.x, u.y, rw(r) * k, rh(r) * k, u.rotation - 90);
    $Draw.mixcol();
    if(hp < 0.5 && s.shl.br <= 0){
        // cracks glow as it wears out
        $Draw.color(LAVA, (0.5 - hp) * 1.4); $Lines.stroke($Math.max(1, u.hitSize * 0.012));
        for(let i = 0; i < 6; i++){
            let a0 = u.rotation + i * 60 + $Mathf.randomSeed(u.id + i, 40), r0 = u.hitSize * 0.12, x = u.x + $Angles.trnsx(a0, r0), y = u.y + $Angles.trnsy(a0, r0);
            for(let j = 0; j < 3; j++){ let a1 = a0 + $Mathf.randomSeedRange(u.id * 7 + i * 3 + j, 40), x1 = x + $Angles.trnsx(a1, u.hitSize * 0.09), y1 = y + $Angles.trnsy(a1, u.hitSize * 0.09); $Lines.line(x, y, x1, y1); x = x1; y = y1; }
        }
    }
    $Draw.color();
}
function drawForge(u, n, s){
    let d = D(n), z = bodyZ(u), g = forgeGlow(u), vt = d.vents || [];
    let fc = s.fc != null && s.fc.ph == 2 ? s.fc.t / KIT[n].cannon.charge : 0;
    let base = n == "vulcan" ? 0.25 + 0.75 * g : n == "foundry" ? 0.2 + 0.8 * fc : 0.2;
    $Draw.z(z + 0.0025);
    for(let i = 0; i < vt.length; i++){
        let q = loc(u, vt[i][0], vt[i][1], v1), rr = vt[i][2] * (1 + base * 1.5);
        $Fill.light(q.x, q.y, 12, rr * 1.8 + $Mathf.absin(CLK + i * 11, 5, rr * 0.3), $Tmp.c1.set(HOT).mul(1, 1, 1, 0.55 * base), $Tmp.c2.set(LAVA).mul(1, 1, 1, 0));
    }
    if(n == "foundry" && fc > 0){
        let q = loc(u, 0, u.hitSize * 0.35, v1), qx = q.x, qy = q.y, hs = u.type.hitSize;
        $Fill.light(qx, qy, 18, hs * 0.2 + hs * 0.5 * fc, $Tmp.c1.set(HOT).mul(1, 1, 1, fc), $Tmp.c2.set(LAVA).mul(1, 1, 1, 0));
        for(let j = 0; j < 12; j++){ let ph = ((CLK * 1.4 + j * 13) % 50) / 50, aa = j * 30 + CLK, rr = (1 - ph) * hs; $Draw.color(HOT, LAVA, ph); $Draw.alpha(ph * fc); $Lines.stroke(2); $Lines.line(qx + $Angles.trnsx(aa, rr), qy + $Angles.trnsy(aa, rr), qx + $Angles.trnsx(aa, rr - 8), qy + $Angles.trnsy(aa, rr - 8)); }
        $Draw.color();
    }
    if(n == "vulcan"){
        let o = chestOpen(u), cy = vt.length > 0 ? vt[0][1] : 6, dl = reg("vulcan-door-l"), dr = reg("vulcan-door-r"), k = d.dk || 1;
        if(o > 0 && dl != null){ let q = loc(u, 0, cy, v1); $Draw.z(z + 0.0013); $Draw.color($Color.valueOf("201814")); $Fill.rect(q.x, q.y, rw(dl) * k * 1.9, rh(dl) * k * 0.96, u.rotation - 90); $Fill.light(q.x, q.y, 16, 60 * k, $Tmp.c1.set(HOT).mul(1, 1, 1, o), $Tmp.c2.set(LAVA).mul(1, 1, 1, 0)); }
        if(dl != null && dr != null){
            $Draw.z(z + 0.0014); $Draw.color();
            let dw = rw(dl) * k;
            let ql = loc(u, -dw * 0.5 - o * dw * 0.9, cy, v1); $Draw.rect(dl, ql.x, ql.y, rw(dl) * k, rh(dl) * k, u.rotation - 90);
            let qr = loc(u, dw * 0.5 + o * dw * 0.9, cy, v2); $Draw.rect(dr, qr.x, qr.y, rw(dr) * k, rh(dr) * k, u.rotation - 90);
        }
        if(g > 0){
            $Draw.z($Layer.flyingUnitLow - 1);
            for(let j = 0; j < 24; j++){
                let ph = ((CLK * 0.8 + j * 23) % 70) / 70, aa = j * 15 + CLK * 0.3, rr = u.hitSize * (0.4 + ph * 0.5);
                $Draw.color(HOT, LAVA, ph); $Draw.alpha(g * (1 - ph) * 0.7);
                $Fill.circle(u.x + $Angles.trnsx(aa, rr), u.y + $Angles.trnsy(aa, rr), u.hitSize * (0.015 + 0.04 * ph));
            }
            $Lines.stroke(4 * g, LAVA); $Draw.alpha(0.4 * g); $Lines.circle(u.x, u.y, u.hitSize * (0.7 + 0.08 * $Mathf.absin(CLK, 6, 1)));
        }
        if(s.emb != null){ let f = 1 - s.emb.t / 90; $Draw.z($Layer.groundUnit - 0.5); $Fill.light(s.emb.x, s.emb.y, 14, u.hitSize * 0.3, $Tmp.c1.set(HOT).mul(1, 1, 1, f), $Tmp.c2.set(LAVA).mul(1, 1, 1, 0)); }
    }
    $Draw.color();
}
function drawFx(){
    for(let i = 0; i < SPEARS.length; i++){
        let o = SPEARS[i], r = reg(o.r); if(r == null) continue;
        $Draw.z($Layer.flyingUnitLow); $Draw.color();
        let L = o.sz || rh(r), wd = L * rw(r) / rh(r);
        $Draw.rect(r, o.x, o.y, wd, L, (o.spin ? o.rot : o.a) - 90);
    }
    for(let i = 0; i < CANN.length; i++){
        let o = CANN[i];
        $Draw.z($Layer.flyingUnit + 0.5);
        $Fill.light(o.x, o.y, 20, o.w * 2.6, $Tmp.c1.set(HOT).mul(1, 1, 1, 0.95), $Tmp.c2.set(LAVA).mul(1, 1, 1, 0));
        $Draw.color(HOT); $Fill.circle(o.x, o.y, o.w * 0.6);
        for(let k = 0; k < 10; k++){ let bx = o.x - $Angles.trnsx(o.a, k * 9) + $Mathf.range(o.w * 0.5), by = o.y - $Angles.trnsy(o.a, k * 9) + $Mathf.range(o.w * 0.5); $Draw.color(HOT, DEEP, k / 10); $Draw.alpha(1 - k / 10); $Fill.circle(bx, by, o.w * (0.7 - k * 0.05)); }
    }
    // the hammer's shockwaves: a bright ring with a dust wall, ground cracks and flying chips
    for(let i = 0; i < WAVES.length; i++){
        let w = WAVES[i]; if(w.t < 0) continue;
        let f = w.t / w.life, R = w.r * $Interp.pow2Out.apply(f), a = 1 - f;
        $Draw.z($Layer.groundUnit - 0.6);
        $Draw.color(DUST, 0.45 * a); $Lines.stroke(R * 0.12 * a + 2); $Lines.circle(w.x, w.y, R * 0.95);
        $Draw.z($Layer.flyingUnitLow - 0.4);
        $Draw.color(HOT, 0.8 * a); $Lines.stroke(3 * a + 1); $Lines.circle(w.x, w.y, R);
        $Draw.color(EMB, 0.5 * a); $Lines.stroke(1.5); $Lines.circle(w.x, w.y, R * 0.88);
        for(let k = 0; k < 16; k++){
            let aa = k * 22.5 + $Mathf.randomSeed(k + $Math.floor(w.x), 10), x0 = w.x + $Angles.trnsx(aa, R * 0.3), y0 = w.y + $Angles.trnsy(aa, R * 0.3);
            $Draw.color(LAVA, 0.6 * a); $Lines.stroke(2); $Lines.line(x0, y0, w.x + $Angles.trnsx(aa + 4, R * 0.75), w.y + $Angles.trnsy(aa + 4, R * 0.75));
            $Draw.color(DUST, a); $Fill.square(w.x + $Angles.trnsx(aa, R), w.y + $Angles.trnsy(aa, R) + $Math.sin(f * $Math.PI) * 10, 2.5 * a + 1, aa);
        }
    }
    // rocks falling from the sky: a growing shadow, the rock shrinking as it falls
    for(let i = 0; i < ROCKS.length; i++){
        let o = ROCKS[i]; if(o.t < 0) continue;
        let f = $Mathf.clamp(o.t / o.life), h = (1 - $Interp.pow2In.apply(f)) * 260, r = reg("caldera-rock");
        $Draw.z($Layer.groundUnit - 0.5); $Draw.color(0, 0, 0, 0.15 + 0.35 * f); $Fill.circle(o.x, o.y, o.sz * 0.5 * (0.4 + 0.6 * f));
        if(r != null){ $Draw.z($Layer.flyingUnit + 0.3); $Draw.color(); let sc = o.sz * (1 + h / 300); $Draw.rect(r, o.x + h * 0.3, o.y + h, sc, sc, o.rot + f * 120);
            $Draw.color(LAVA, 0.5 * (1 - f)); $Lines.stroke(2); $Lines.line(o.x + h * 0.3, o.y + h, o.x + h * 0.3 + 12, o.y + h + 40); }
    }
    for(let i = 0; i < FLARE.length; i++){ let o = FLARE[i], f = 1 - o.t / 14; $Draw.z($Layer.bullet + 1); $Fill.light(o.x, o.y, 10, 16 * f + 4, $Tmp.c1.set(HOT).mul(1, 1, 1, f), $Tmp.c2.set(EMB).mul(1, 1, 1, 0)); }
    $Draw.z($Layer.flyingUnitLow - 0.2);
    for(let k in CH){
        let e = $Groups.unit.getByID(+k); if(e == null || e.dead) continue;
        let f = $Mathf.clamp((CH[k] - CLK) / 1500);
        for(let j = 0; j < 3; j++){ let ph = ((CLK * 0.5 + j * 40 + e.id * 7) % 120) / 120; $Draw.color(ASH, 0.5 * f * (1 - ph)); $Fill.circle(e.x + $Mathf.sin(CLK * 0.05 + j, 1, e.hitSize * 0.2), e.y + ph * e.hitSize * 0.9, e.hitSize * (0.12 + 0.2 * ph)); }
    }
    $Draw.color();
}
Events.run(Trigger.draw, () => {
    if($Vars.headless) return;
    $t6();
});

module.exports = {S: () => S, SHL: () => SHL, MOM: () => MOM, KIDS: () => KIDS, SPEARS: () => SPEARS, CANN: () => CANN, CH: () => CH, ROCKS: () => ROCKS, WAVES: () => WAVES, stats: () => STATS, KIT: KIT, T: T,
    attack: (u, x, y) => { let s = st(u); s.aimX = x; s.aimY = y; s.wantAtk = true; s.cd = 0; },
    block: (u, on) => { st(u).forceBlk = on; }, brace: u => { let s = st(u); s.br = 180; },
    forgeNow: u => { let s = st(u); if(s.vf == null) s.vf = {ph: 0, t: 0, cd: 0, out: [], still: 999}; s.vf.cd = 0; },
    fireCannon: u => { let s = st(u); s.fc = {ph: 1, t: 0, cd: 0, op: 0, ov: 0}; }, press: on => { MBB = on; }};
function $t1(n, x, y, p, v){ try{ $b1(n, x, y, p, v); }catch(e){} }
function $b1(n, x, y, p, v){ let s = typeof n == "string" ? kit.sound(n) : n; if(s != null) s.at(x, y, p, v); }
function $t2(n, reach, x, y, p, v){ try{ $b2(n, reach, x, y, p, v); }catch(e){} }
function $b2(n, reach, x, y, p, v){ kit.big(n, reach).at(x, y, p, v); }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] warriors button: " + e); } }
function $b3(){
        if($Vars.mobile) $Vars.ui.hudGroup.fill(cons($f50));
    }
function $t4(){ try{ return $b4(); }catch(e){ return false; } }
function $b4(){ return $Core.input.keyDown(Packages.mindustry.input.Binding.boost) && !$Core.scene.hasField(); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] warriors: " + e); } }
function $b5(){
        CLK += $Time.delta; SHL = []; frame++; let cm = $Core.camera; CAM = $Vars.headless || cm == null ? null : [cm.position.x, cm.position.y, cm.width / 2, cm.height / 2];
        vis.ofTypes(UT, $f51);
        clipLasers(); updateProjectiles(); updateCannon();
        for(let i = FLARE.length - 1; i >= 0; i--) if((FLARE[i].t += $Time.delta) > 14) FLARE.splice(i, 1);
        if($Math.random() < 0.02){ for(let k in DEF) if(CLK - DEF[k] > 60) delete DEF[k]; CLIP = {}; for(let k in CH) if(CH[k] < CLK) delete CH[k]; for(let k in S) if($Groups.unit.getByID(+k) == null) delete S[k]; }
    }
function $t6(){ try{ $b6(); }catch(e){ $Draw.reset(); $Log.err("[Synapse] warriors draw: " + e); } }
function $b6(){
        let cam = $Core.camera, cx = cam.position.x, cy = cam.position.y, hw = cam.width / 2 + 60, hh = cam.height / 2 + 60;
        vis.ofTypes(UT, $c52(cx, hw, cy, hh));
        drawFx();
        $Draw.reset();
    }
function $t7(u){ try{ return $b7(u); }catch(err){ if($Math.random() < 0.01) $Log.err("[Synapse] warrior " + u.type.name + ": " + err); } }
function $b7(u){
            let n = ids[u.type.id]; if(n == null || u.dead) return;
            let s = st(u); if(s.blk == null) s.blk = 0; if(s.cd == null) s.cd = 0; if(s.cd2 == null) s.cd2 = 0; if(s.bv == null) s.bv = 0; if(s.it == null){ s.it = {}; s.wp = {}; }
            decide(u, n, s);
            // v23.6: a small one that nobody sees, with no enemy and no shot near it, gets a turn every fourth frame
            if(s.calm && !s.wantAtk && s.far && s.atk == null && s.forceBlk == null && s.blk < 0.01 && !(s.br > 0) && LAZY[n] && (frame + u.id) % 4 != 0) return;
            if(s.forceBlk != null) s.wantBlk = s.forceBlk;
            let hasShield = KIT[n].sh != null && !KIT[n].sh[0].half;
            let want = hasShield && s.wantBlk && s.atk == null ? 1 : 0, w = 0.16, dt = $Math.min($Time.delta, 3);
            s.bv += (w * w * (want - s.blk) - 2 * 0.9 * w * s.bv) * dt; s.blk = $Mathf.clamp(s.blk + s.bv * dt);
            if(s.blk > 0.5 && !isPilot(u)) u.vel.scl(0.85);
            melee(u, n, s);
            if(n == "foundry") cannon(u, n, s);
            s.far = far(u); if(!s.far || s.atk != null || s.blk > 0.01 || s.arms === undefined || (frame + u.id) % 4 == 0) updatePoses(u, n, s);      // v23.6: nobody sees it: every fourth time will do
            guard(u, n, s);
            shell(u, n, s);
            brace(u, n, s);
            aura(u, n, s);
            produce(u, n, s);
            forge(u, n, s);
            if(s.emb != null && (s.emb.t += $Time.delta) > 90) s.emb = null;
        }
function $f8(){ return (MechUnit.create()); }
function $c9(pred, fn){ return e => { if(!e.dead && pred(e)) fn(e); }; }
function $c10(u, pred, dmg){ return b => { if(b.team != u.team && pred(b)) b.damage(u.team, dmg); }; }
function $f11(bt){ return (isLine(bt)); }
function $f12(e, b, u){ return (laserHit(b, u)); }
function $f13(n){ return (RG[n] = $Core.atlas.find(P + n)); }
function $f14(c, i){ return ({c: c, hp: c.hp, br: 0, key: "s" + i}); }
function $c15(held){ return (c, i) => {
        if(c.arm != null) held[c.arm] = ["s" + i, 0, -1];
        else if(c.front){ held[1] = ["s" + i, -0.28, -1]; held[-1] = ["s" + i, 0.28, -1]; }
        else if(c.half) held[c.half] = ["s" + i, c.half * -0.25, -1];
    }; }
function $c16(u, w, sh){ return b => {
            if(b.team == u.team || DEF[b.id] != null && CLK - DEF[b.id] < 30) return;
            if(b.vel.len() < 0.3 || isLine(b.type)) return;
            let nx = $Angles.trnsx(w.a, 1), ny = $Angles.trnsy(w.a, 1), tx = -ny, ty = nx;
            let rx = b.x - w.x, ry = b.y - w.y, dn = rx * nx + ry * ny, dt = rx * tx + ry * ty, vn = b.vel.x * nx + b.vel.y * ny;
            if(vn >= 0 || $Math.abs(dt) > w.h + b.hitSize * 0.5) return;
            if(dn < -3 || dn > 3 + $Math.abs(vn) * $Time.delta + b.hitSize * 0.5) return;
            deflect(u, b, w, sh);
        }; }
function $c17(u, R){ return b => {
            if(b.team == u.team || DEF[b.id] != null && CLK - DEF[b.id] < 30 || b.vel.len() < 0.3 || isLine(b.type)) return;
            if(!b.within(u, R + b.hitSize * 0.5)) return;
            let a = $Angles.angle(u.x, u.y, b.x, b.y);
            if(b.vel.x * $Angles.trnsx(a, 1) + b.vel.y * $Angles.trnsy(a, 1) >= 0) return;
            deflect(u, b, {x: b.x, y: b.y, a: a, h: 1}, null);
        }; }
function $f18(b){
        if(b.time > 12 || CLIP[b.id] == b.time || !isLine(b.type) || b.fdata <= 0) return;
        if(LBT == null || !(b.type instanceof LBT)) return;
        let ex = b.x + $Angles.trnsx(b.rotation(), b.fdata), ey = b.y + $Angles.trnsy(b.rotation(), b.fdata), best = b.fdata;
        for(let i = 0; i < SHL.length; i++){
            let o = SHL[i]; if(o.team == b.team || o.circle) continue;
            if($Intersector.intersectSegments(b.x, b.y, ex, ey, o.x1, o.y1, o.x2, o.y2, v4)){ let d = b.dst(v4.x, v4.y); if(d < best) best = d; }
        }
        CLIP[b.id] = b.time;
        if(best < b.fdata){ b.fdata = best; if(FLARE.length < 60) FLARE.push({x: b.x + $Angles.trnsx(b.rotation(), best), y: b.y + $Angles.trnsy(b.rotation(), best), t: 0}); }
    }
function $c19(u, m){ return e2 => !e2.isFlying() && e2.within(u, m.swing + u.hitSize * 0.5 + e2.hitSize * 0.5); }
function $c20(o, hx, hy, tx, ty, hs){ return e => !e.isFlying() && !o.hit[e.id] && $Intersector.distanceSegmentPoint(hx, hy, tx, ty, e.x, e.y) < e.hitSize * 0.5 + hs * 0.05; }
function $c21(o, m, f, u, s, aa){ return e => {
                o.hit[e.id] = 1;
                if(server()) e.damage(m.dmg * f * dmgOf(u));
                if(f > 1) STATS.fastHit++; else STATS.slowHit++;
                if(STATS.fs == null) STATS.fs = []; if(STATS.fs.length < 40) STATS.fs.push($Math.round(f * 100) / 100 + "@" + (s.drag != null ? "d" : "n"));
                push(u, e, u.angleTo(e), (m.kind == "great" ? 8 : 1.5) * f);
                $Fx.hitBulletColor.at(e.x, e.y, aa, EMB); play("grapple-bite", e.x, e.y, m.kind == "great" ? 0.55 : 1.3, 0.3 + 0.2 * f);
            }; }
function $c22(px, py, R){ return e => !e.isFlying() && e.within(px, py, R + e.hitSize * 0.5); }
function $c23(srv, m, dm, u, px, py){ return e => {
                if(srv) e.damage(m.dmg * dm); push(u, e, $Angles.angle(px, py, e.x, e.y), m.kb);
            }; }
function $f24(b){ return (true); }
function $c25(px, py, m){ return e => !e.isFlying() && e.within(px, py, m.reach * 0.6 + e.hitSize * 0.5); }
function $c26(a, srv, m, dm, u){ return e => {
            if(a.hit[e.id]) return; a.hit[e.id] = 1;
            if(srv){ e.damage(m.dmg * dm); e.apply($StatusEffects.unmoving, m.stun); }
            push(u, e, u.rotation, m.kb); $Fx.hitBulletBig.at(e.x, e.y, u.rotation, EMB); play($Sounds.shieldHit, e.x, e.y, 0.7, 0.9);
        }; }
function $c27(x0, y0, tx, ty){ return e => $Intersector.distanceSegmentPoint(x0, y0, tx, ty, e.x, e.y) < e.hitSize * 0.5 + 6; }
function $c28(x0, y0, L, srv, m, dm, a){ return e => {
                    let along = $Mathf.dst(x0, y0, e.x, e.y) / $Math.max(1, L);
                    if(srv) e.damage((along > 0.75 ? m.dmg : m.near) * dm); $Fx.hitBulletColor.at(e.x, e.y, a.dir, along > 0.75 ? HOT : EMB);
                }; }
function $f29(b){ return (true); }
function $c30(x0, y0, x1, y1){ return e => !e.isFlying() && $Intersector.distanceSegmentPoint(x0, y0, x1, y1, e.x, e.y) < e.hitSize * 0.5 + 8; }
function $c31(srv, m, dm, u){ return e => {
                    if(srv) e.damage(m.dmg * dm); push(u, e, u.rotation, 2); $Fx.hitBulletBig.at(e.x, e.y, u.rotation, EMB);
                }; }
function $f32(b){ return (true); }
function $c33(u, R){ return e => !e.isFlying() && e.within(u, R + e.hitSize * 0.5); }
function $c34(srv, m, dm, u){ return e => {
                    if(srv) e.damage(m.swingDmg * dm); push(u, e, u.angleTo(e), m.kb); $Fx.hitBulletColor.at(e.x, e.y, u.angleTo(e), EMB);
                }; }
function $c35(hx, hy, x1, y1){ return e => !e.isFlying() && $Intersector.distanceSegmentPoint(hx, hy, x1, y1, e.x, e.y) < e.hitSize * 0.5 + 20; }
function $c36(m, u){ return e => {
        if(server()) e.damage(m.dmg * 0.3 * dmgOf(u)); e.apply($StatusEffects.melting, 300);
    }; }
function $c37(w, R, srv){ return e => {
            if(e.dead || e.isFlying() || w.hit[e.id]) return;
            let dd = e.dst(w.x, w.y); if($Math.abs(dd - R) > e.hitSize * 0.5 + 10) return;
            w.hit[e.id] = 1;
            if(srv) e.damage(w.dmg);
            let a = $Angles.angle(w.x, w.y, e.x, e.y), p = $Mathf.clamp(w.kb * 60 / $Math.sqrt($Math.max(1, e.mass())), 0.5, w.kb * 1.5);
            e.vel.add($Angles.trnsx(a, p), $Angles.trnsy(a, p));
        }; }
function $c38(r, R, srv){ return e => { if(!e.dead && !e.isFlying() && e.within(r.x, r.y, R + e.hitSize * 0.5) && srv){ e.damage(r.dmg); e.apply($StatusEffects.unmoving, 30); } }; }
function $c39(r){ return b => { if(b.team != r.team) b.damage(r.team, r.dmg * 0.6); }; }
function $c40(o, x0, y0, x1, y1, srv){ return e => {
            if(e.dead || o.hit[e.id] || $Intersector.distanceSegmentPoint(x0, y0, x1, y1, e.x, e.y) > o.w + e.hitSize * 0.5) return;
            o.hit[e.id] = 1;
            if(srv){ e.damage(o.dmg); e.apply($StatusEffects.burning, 600); if(CHARRED != null) e.apply(CHARRED, 1500); }
            CH[e.id] = CLK + 1500;
            $Fx.titanExplosionLarge.at(e.x, e.y, 0, LAVA);
        }; }
function $c41(o, srv){ return (tx, ty) => {
            let b = $Vars.world.build(tx, ty);
            if(b != null && b.team != o.team && !o.hb[b.id]){ o.hb[b.id] = 1; if(srv) b.damage(o.team, o.dmg * 0.5); Fires.create(b.tile); }
            return false;
        }; }
function $c42(u, a){ return e => e.within(u, a.r + e.hitSize * 0.5); }
function $c43(srv, a, u){ return e => { if(srv) e.damage(a.dps / 4 * dmgOf(u)); e.apply($StatusEffects.burning, 90); }; }
function $f44(id){ let k = $Groups.unit.getByID(id); return k != null && ids[k.type.id] != "forgehand"; }
function $f45(o){ return (!o.dead); }
function $f46(b){ return (false); }
function $f47(o){ return (!o.dead); }
function $c48(ar){ return x => x.key == ar.hold[0]; }
function $c49(ar){ return x => x.key == ar.hold[0]; }
function $f50(t){
            t.bottom().right();
            t.button("Block", Styles.togglet, run($f53)).size(120, 56).padBottom(262).padRight(8).checked(boolf($f54));
            t.visibility = boolp($f55);
        }
function $f51(u){ return $t7(u); }
function $c52(cx, hw, cy, hh){ return u => {
            let n = ids[u.type.id]; if(n == null || u.dead) return;
            if($Math.abs(u.x - cx) > hw + u.hitSize * 2 || $Math.abs(u.y - cy) > hh + u.hitSize * 2) return;
            let s = S[u.id]; if(s == null) return;
            drawShell(u, n, s); drawArms(u, n, s); drawShields(u, n, s); drawWeapons(u, n, s);
            if(D(n).vents != null) drawForge(u, n, s);
            if(s.br > 0){ $Draw.z(bodyZ(u) + 0.003); $Lines.stroke(3, HOT); $Draw.alpha(0.5 + 0.3 * $Mathf.absin(CLK, 3, 1)); $Lines.poly(u.x, u.y, 12, u.hitSize * 0.62, CLK); $Draw.color(); }
            let au = KIT[n].aura; if(au != null){ $Draw.z($Layer.groundUnit - 0.8); $Lines.stroke(2, LAVA); $Draw.alpha(0.25 + 0.1 * $Mathf.absin(CLK, 8, 1)); $Lines.dashCircle(u.x, u.y, au.r); $Draw.color(); }
        }; }
function $f53(){ MBB = !MBB; }
function $f54(b){ return (MBB); }
function $f55(){ let u = $Vars.player.unit(); return u != null && !u.dead && ids[u.type.id] != null; }
})();
