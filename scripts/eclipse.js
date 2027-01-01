const $Color = Color, $Layer = Layer, $Sounds = Sounds, $Vars = Vars, $Math = Math, $Units = Units, $Time = Time, $Mathf = Mathf, $Angles = Angles, $Effect = Effect, $Fx = Fx, $Damage = Damage, $Interp = Interp, $Core = Core, $Draw = Draw, $Lines = Lines, $Fill = Fill, $Tmp = Tmp;
let vis = require("vis");
// v5.7: the eclipse line's scripted arsenal and finery.
//  * Totality     marks targets for small golden orbital lasers (orbital.js does the strike).
//  * Occultation  floats inside two lit 3D rings with loose metal parts orbiting it, watches with seven mechanical
//                 eyes, and opens portals beside its prey: a great mechanical jaw lunges through and bites.
//  * Oblivion     wheels inside more rings and satellites, its nine eyes follow its aim, it calls nuclear barrages
//                 down from orbit, and it reaches through portals with mechanical arms: big enemies get punched, small
//                 ones are seized and crushed in the fist.
// Behaviour runs on every machine (so clients see it), damage only on the server.
let kit = require("kit");
let solid = require("solid");
let orbital = {call(){}};   // v14.82: orbital attacks removed

const GOLD = $Color.valueOf("ffc35c"), PALE = $Color.valueOf("fff6cc"), DEEP = $Color.valueOf("d08a3a"), HOT = $Color.valueOf("ff8a3c");
const VOID = $Color.valueOf("0d0a14"), RIM = $Color.valueOf("4a4b53"), LID = $Color.valueOf("989aa4"), LIDD = $Color.valueOf("6e7080");
const NUKE = $Color.valueOf("ff5a36"), NUKEL = $Color.valueOf("ffd27a");
const DEPTH = 0.002;          // solid.js's height-to-z factor

// ---------------------------------------------------------------- per-type finery
// eyes: [side, forward, radius] in world units (sprite design space); rings: as ophanim (spin deg/tick, tumble rad/tick,
// tilt deg, phase, spring k, damping) plus the solid.ring spec(s)
const OCC = {
    eyes: [[0, 33, 9.5], [-107, -16, 7], [107, -16, 7], [-71, -99, 6], [71, -99, 6], [-57, 69, 5], [57, 69, 5]],
    rings: [
        {spin: 0.9, tumble: 0.012, tilt: 20, ph: 0.0, k: 0.007, damp: 0.9, specs: [{r: 206, w: 8, t: 5, seg: 72, plate: 15, teeth: 44, tooth: 2.6}]},
        {spin: -0.6, tumble: 0.009, tilt: -55, ph: 2.4, k: 0.005, damp: 0.9, specs: [{r: 228, w: 10, t: 6, seg: 72, plate: 15, lenses: 8, lensColor: GOLD}]}
    ],
    debris: 16, debrisR: [185, 262], sats: 0, crown: false, look: "target"
};
const OBL = {
    eyes: [[0, 76, 13], [-58, 36, 9], [58, 36, 9], [-126, 13, 9], [126, 13, 9], [0, -9, 8], [-185, -72, 7], [185, -72, 7], [-34, -162, 7], [34, -162, 7]],
    rings: [
        {spin: 1.0, tumble: 0.013, tilt: 10, ph: 0.0, k: 0.008, damp: 0.9, specs: [{r: 262, w: 9, t: 6, seg: 80, plate: 12, teeth: 56, tooth: 3}]},
        {spin: -0.7, tumble: 0.010, tilt: 65, ph: 2.1, k: 0.006, damp: 0.9, specs: [{r: 287, w: 11, t: 7, seg: 80, plate: 15, lenses: 10, lensColor: GOLD}]},
        {spin: 0.5, tumble: -0.008, tilt: -60, ph: 4.2, k: 0.0045, damp: 0.9, specs: [{r: 313, w: 9, t: 1.6, seg: 96, plate: 0, skip: {every: 5, gap: 3}}, {r: 306, w: 2, t: 3, seg: 96, plate: 0}, {r: 320, w: 2, t: 3, seg: 96, plate: 0}]},
        {spin: -1.3, tumble: 0.016, tilt: 120, ph: 1.0, k: 0.009, damp: 0.88, specs: [{r: 238, w: 4, t: 3, seg: 72, plate: 10, lenses: 6, lensColor: HOT}]}
    ],
    debris: 24, debrisR: [215, 340], sats: 6, crown: true, look: "aim"
};

let TY = {};
Events.on(EventType.ContentInitEvent, () => {
    ["totality", "occultation", "oblivion"].forEach($f3);
});

let st = {};
let v1 = new Vec2(), v2 = new Vec2(), v3 = new Vec2();

function cfgOf(u){ return u.type == TY.occultation ? OCC : u.type == TY.oblivion ? OBL : null; }
function alive(t){ return t != null && t.isValid() && !t.dead; }
function size(t){ return t instanceof Unit ? t.hitSize : t.block.size * 8; }
function zOf(u){ return u.elevation > 0.5 ? (u.type.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit) : u.type.groundLayer; }
// sounds: a mod clip sounds/<name>.ogg is used when present, otherwise a fitting vanilla sound
const SND = {"eclipse-portal": [$Sounds.chargeVela, 1.5], "eclipse-jaw": [$Sounds.explosionTitan, 1.2], "eclipse-punch": [$Sounds.explosionArtilleryShockBig, 0.9],
             "eclipse-crush": [$Sounds.blockExplodeWall, 1], "eclipse-nuke-warn": [$Sounds.chargeCorvus, 0.8], "eclipse-nuke": [$Sounds.explosionReactor, 0.85]};
let sndCache = {};
function sound(name){
    let c = sndCache[name];
    if(c === undefined){
        let f = SND[name], own = null;
        try{ if($Vars.tree.get("sounds/" + name + ".ogg").exists()) own = kit.sound(name); }catch(e){}
        c = sndCache[name] = own != null ? [own, 1] : f != null ? f : [$Sounds.none, 1];
    }
    return c;
}
function sfx(name, x, y, pitch, vol){ if($Vars.headless) return; let c = sound(name); c[0].at(x, y, pitch * c[1], vol); }

function state(u, c){
    let s = st[u.id];
    if(s == null){
        s = st[u.id] = {u: u, t: u.id * 131, boost: 0, rings: [], debris: [], sats: [], look: u.rotation, lookAt: null, lookT: 0,
                        blink: 60 + $Math.random() * 200, blinkT: 0, orb: 120, jaw: null, jawCd: 90, arms: [], armCd: 60, nukeCd: 60 * 12};
        if(c != null){
            for(let i = 0; i < c.rings.length; i++) s.rings.push({x: u.x, y: u.y, vx: 0, vy: 0});
            let rnd = new Rand(u.id);
            for(let i = 0; i < c.debris; i++) s.debris.push({r: rnd.random(c.debrisR[0], c.debrisR[1]), a: rnd.random(6.28), sp: rnd.random(0.004, 0.011) * (rnd.chance(0.5) ? 1 : -1),
                tilt: rnd.random(360), inc: rnd.random(-1.2, 1.2), wob: rnd.random(6, 22), wf: rnd.random(0.01, 0.03), h: [rnd.random(1.5, 4), rnd.random(1.5, 4), rnd.random(1.2, 3)],
                ta: rnd.random(360), ts: rnd.random(-0.04, 0.04), lag: rnd.random(0.003, 0.009), x: u.x, y: u.y, vx: 0, vy: 0});
            for(let i = 0; i < c.sats; i++) s.sats.push({r: 250 + i * 14 + rnd.random(10), a: i * 6.283 / c.sats, sp: 0.006 * (i % 2 == 0 ? 1 : -1), tilt: i * 60, inc: rnd.random(-0.9, 0.9), spin: rnd.random(2, 4)});
        }
    }
    return s;
}

function target(u, range, pred){
    return $Units.closestTarget(u.team, u.x, u.y, range, boolf($c4(pred)), boolf($c5(pred)));
}

// ---------------------------------------------------------------- behaviour
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || TY.oblivion == null) return;
    $t1();
});

function springs(u, s, c){
    for(let i = 0; i < s.rings.length; i++){
        let r = s.rings[i], k = c.rings[i];
        r.vx += (u.x - r.x) * k.k * $Time.delta; r.vy += (u.y - r.y) * k.k * $Time.delta;
        let dm = $Math.pow(k.damp, $Time.delta); r.vx *= dm; r.vy *= dm;
        r.x += r.vx * $Time.delta; r.y += r.vy * $Time.delta;
        let dx = r.x - u.x, dy = r.y - u.y, d = $Math.sqrt(dx * dx + dy * dy), max = u.hitSize * 0.5;
        if(d > max){ r.x = u.x + dx / d * max; r.y = u.y + dy / d * max; }
    }
    // the loose parts each hang on their own, softer spring: they trail and scatter as it moves
    for(let i = 0; i < s.debris.length; i++){
        let p = s.debris[i];
        p.vx += (u.x - p.x) * p.lag * $Time.delta; p.vy += (u.y - p.y) * p.lag * $Time.delta;
        let dm = $Math.pow(0.92, $Time.delta); p.vx *= dm; p.vy *= dm;
        p.x += p.vx * $Time.delta; p.y += p.vy * $Time.delta;
        let dx = p.x - u.x, dy = p.y - u.y, d = $Math.sqrt(dx * dx + dy * dy), max = u.hitSize * 0.7;
        if(d > max){ p.x = u.x + dx / d * max; p.y = u.y + dy / d * max; }
        p.a += p.sp * $Time.delta * (1 + s.boost); p.ta += p.ts * $Time.delta * 60;
    }
    for(let i = 0; i < s.sats.length; i++) s.sats[i].a += s.sats[i].sp * $Time.delta * (1 + s.boost * 0.6);
}

function eyesThink(u, s, c){
    if((s.lookT -= $Time.delta) <= 0){
        s.lookT = 18 + $Math.random() * 20;
        s.lookAt = target(u, 700);
        if(s.lookAt == null && $Math.random() < 0.35) s.look = u.rotation + $Mathf.range(100);
    }
    if((s.blink -= $Time.delta) <= 0){ s.blinkT = 14; s.blink = 80 + $Math.random() * 260; }
    if(s.blinkT > 0) s.blinkT -= $Time.delta;
}
// where the eyes look (world point)
function lookPoint(u, s, c, out){
    if(c.look == "aim" && u.isShooting) return out.set(u.aimX, u.aimY);
    if(alive(s.lookAt)) return out.set(s.lookAt.x, s.lookAt.y);
    return out.trns(s.look, 400).add(u.x, u.y);
}

// ---------------------------------------------------------------- Totality: orbital lasers
function totality(u, s){
    if((s.orb -= $Time.delta) > 0) return;
    let t = target(u, 620);
    if(t == null){ s.orb = 40; return; }
    s.orb = 60 * $Mathf.random(3.2, 4.6);
    let picks = [t];
    $Units.nearbyEnemies(u.team, t.x, t.y, 170, cons($c6(picks, t)));
    while(picks.length < 3) picks.push({x: t.x + $Mathf.range(48), y: t.y + $Mathf.range(48)});
    for(let i = 0; i < picks.length; i++){
        let p = picks[i], px = p.x + $Mathf.range(4), py = p.y + $Mathf.range(4);
        $Time.run(i * 13, $c7(u, px, py));
    }
}

// ---------------------------------------------------------------- portals (shared by the jaw and the arms)
const GP = require("godport");
/** v19.4: a door of torn sky (godport.js); ang = the way things come out of it, squash = how far it is turned away */
function drawPortal(x, y, r, open, seed, z, ang, squash){ GP.portal(x, y, r, open, seed, z, ang || 0, squash || 1, 0.5, 1); }

// ---------------------------------------------------------------- Occultation: the portal jaw
const JAW = {open: 22, emerge: 50, bite: 58, hold: 82, sink: 104, close: 122, range: 440, cd: 150, dmg: 16000, bdmg: 9000, splash: 2400};
let JR = null, JG = null;
function jawThink(u, s, server){
    if(s.jaw == null){
        if((s.jawCd -= $Time.delta) > 0) return;
        let t = target(u, JAW.range);
        if(t == null){ s.jawCd = 20; return; }
        let sc = $Mathf.clamp(size(t) / 30, 1.5, 3);
        s.jaw = {t: 0, target: t, x: t.x, y: t.y, ang: u.angleTo(t), sc: sc, bit: false, seed: $Mathf.random(360), air: t instanceof Unit && t.isFlying()};
        sfx("eclipse-portal", t.x, t.y, $Mathf.random(0.9, 1.05), 1.1);
        return;
    }
    let j = s.jaw;
    j.t += $Time.delta;
    if(j.t < JAW.bite - 4 && alive(j.target)){ j.x = $Mathf.lerpDelta(j.x, j.target.x, 0.25); j.y = $Mathf.lerpDelta(j.y, j.target.y, 0.25); j.ang = $Angles.moveToward(j.ang, $Angles.angle(u.x, u.y, j.x, j.y), 3 * $Time.delta); }
    if(!j.bit && j.t >= JAW.bite - 2){
        j.bit = true;
        sfx("eclipse-jaw", j.x, j.y, $Mathf.random(0.85, 1.0) / $Math.sqrt(j.sc), 1.4);
        $Effect.shake(4, 18, j.x, j.y);
        $Fx.titanExplosionSmall.at(j.x, j.y, j.ang);
        $Fx.hitBulletBig.at(j.x, j.y, j.ang + 90); $Fx.hitBulletBig.at(j.x, j.y, j.ang - 90);
        if(server){
            let t = j.target;
            if(alive(t) && t.dst(j.x, j.y) < size(t) / 2 + 26 * j.sc){
                if(t instanceof Unit) t.damagePierce((JAW.dmg) * 0.95 /*v86*/); else t.damage(u.team,(JAW.bdmg) * 0.95 /*v86*/);
            }
            $Damage.damage(u.team, j.x, j.y, 26 * j.sc,(JAW.splash) * 0.95 /*v86*/, false, true, true);
        }
    }
    if(j.t >= JAW.bite && j.t < JAW.hold && $Mathf.chanceDelta(0.25)) $Fx.hitBulletColor.at(j.x + $Mathf.range(8), j.y + $Mathf.range(8), $Mathf.random(360), GOLD);
    if(j.t >= JAW.close){ s.jaw = null; s.jawCd = JAW.cd * $Mathf.random(0.8, 1.2); }
}
// 0..1 how far the jaw has come out of the portal, and its opening angle (degrees)
function jawPose(j){
    let t = j.t, e, open;
    if(t < JAW.open){ e = 0; open = 0; }
    else if(t < JAW.emerge){ let f = (t - JAW.open) / (JAW.emerge - JAW.open); e = $Interp.pow2Out.apply(f); open = 48 * $Interp.smooth.apply(f); }
    else if(t < JAW.bite){ let f = (t - JAW.emerge) / (JAW.bite - JAW.emerge); e = 1; open = 48 * (1 - $Interp.pow3In.apply(f)); }
    else if(t < JAW.hold){ e = 1; open = $Math.max(0, $Mathf.absin(t, 2.2, 7)); }
    else if(t < JAW.sink){ let f = (t - JAW.hold) / (JAW.sink - JAW.hold); e = 1 - $Interp.pow2In.apply(f); open = 4 * (1 - f); }
    else { e = 0; open = 0; }
    return [e, open];
}
function portalOpen(t, openEnd, closeStart, closeEnd){
    if(t < openEnd) return $Interp.pow2Out.apply(t / openEnd);
    if(t < closeStart) return 1;
    return $Math.max(0, 1 - (t - closeStart) / (closeEnd - closeStart));
}
function drawJaw(u, s){
    let j = s.jaw;
    if(j == null) return;
    if(JR == null){ JR = $Core.atlas.find("synapse-occultation-jaw"); JG = $Core.atlas.find("synapse-occultation-jaw-glow"); }
    let z = $Layer.flyingUnit + 1.2;     // summoned over everything, flyers included
    let len = 52 * j.sc;                 // hinge to tip (world units at sc)
    drawPortal(j.x, j.y, len * 0.82, portalOpen(j.t, JAW.open, JAW.sink, JAW.close), j.seed, z - 0.1, j.ang, 0.86);
    let pose = jawPose(j), e = pose[0], open = pose[1];
    if(e <= 0.02 || !JR.found()) return;
    let k = j.sc * (0.35 + 0.65 * e);
    // the hinge sits behind the target, the jaw closes over it
    let hx = j.x - $Angles.trnsx(j.ang, len * 0.52 * k / j.sc), hy = j.y - $Angles.trnsy(j.ang, len * 0.52 * k / j.sc);
    let w = JR.width * JR.scl() * k, h = JR.height * JR.scl() * k;
    // Draw.rect centres the sprite on (x, y) and turns it about centre + (origin - size / 2), so to turn each half
    // about its hinge (12.5, 23 world units left of / below the sprite centre at k = 1) the centre goes beside the hinge
    let ox = w / 2 - 12.5 * k, oy = h / 2 - 23 * k, dx = 12.5 * k, dy = 23 * k;
    let half = $c8(dx, dy, w, h, ox, oy, j, open);
    $Draw.z(z);
    $Draw.color($Color.black, 0.25 * e);
    half(JR, hx + 6 * k, hy - 6 * k, false); half(JR, hx + 6 * k, hy - 6 * k, true);
    $Draw.color();
    $Draw.alpha($Math.min(1, e * 1.6));
    half(JR, hx, hy, false); half(JR, hx, hy, true);
    if(JG.found()){
        $Draw.blend(Blending.additive);
        $Draw.color(GOLD, (0.55 + $Mathf.absin($Time.time, 3, 0.35)) * e);
        half(JG, hx, hy, false); half(JG, hx, hy, true);
        $Draw.blend();
    }
    Drawf.light(j.x, j.y, len * 1.6, GOLD, 0.4 * e);
    $Draw.reset();
}

// ---------------------------------------------------------------- Oblivion: portal arms
// v19.4 (wish: "carry the swing like an actual real punch instead of stopping dead", "a big spear that violently jabs"): four ways. jab: straight in, twice, the fist sinks in and shoves. hook: a wide
// swing that goes right through its target and out on the other side, dragging what it hits along. spear: one finger of something too big for the door, five or six stabs. grab: small prey is taken and crushed.
const ARM = {max: 2, range: 600, small: 34, punchDmg: 21000, punchB: 14000, hookDmg: 30000, hookB: 20000, stabDmg: 9500, stabB: 6500, crushTick: 12, cd: 70};
let AR = {}, armStats = {jab: 0, hook: 0, spear: 0, grab: 0, hits: 0};
let areg = n => AR[n] || (AR[n] = $Core.atlas.find("synapse-oblivion-" + n));
function taken(s, t){ for(let i = 0; i < s.arms.length; i++) if(s.arms[i].target == t) return true; return false; }
function callArm(u, s, t, way){
    let sz = size(t), grab = t instanceof Unit && t.hitSize <= ARM.small; if(way === undefined){ let q = $Math.random(); way = grab ? "grab" : q < 0.38 ? "hook" : q < 0.68 ? "spear" : "jab"; }
    let base = $Angles.angle(t.x, t.y, u.x, u.y) + $Mathf.range(70), sc = $Mathf.clamp($Math.sqrt(sz / 60), 0.9, 1.9), d = sz / 2 + (way == "grab" ? 165 : way == "spear" ? 175 * sc : 215 * sc), px = t.x + $Angles.trnsx(base, d), py = t.y + $Angles.trnsy(base, d), side = $Math.random() < 0.5 ? 1 : -1;
    s.arms.push({t: 0, target: t, way: way, grab: way == "grab", px: px, py: py, hx: px, hy: py, ox: px, oy: py, ang: base + 180, aim: base + 180, sc: sc, side: side, fist: way == "grab" ? 0 : 1, held: false, punches: 0, link: (way == "grab" ? 165 : 185) * sc, ext: 0, off0: 0, stabs: 5 + $Math.floor($Math.random() * 2), stop: 0, hit: {}, trail: [], phase: "open", pt: 0, seed: $Mathf.random(360), air: t instanceof Unit && t.isFlying(), done: false}); armStats[way]++;
    sfx("eclipse-portal", px, py, $Mathf.random(0.75, 0.9), 1.0); return s.arms[s.arms.length - 1];
}
function armsThink(u, s, server){
    if(s.arms.length < ARM.max && (s.armCd -= $Time.delta) <= 0){
        let t = target(u, ARM.range, $c9(s));
        if(t != null){ callArm(u, s, t); s.armCd = ARM.cd; }else s.armCd = 20;
    }
    for(let i = s.arms.length - 1; i >= 0; i--){ let a = s.arms[i]; armStep(u, s, a, server); if(a.done){ release(a); s.arms.splice(i, 1); } }
}
function moveHand(a, x, y, speed){
    v1.set(x - a.hx, y - a.hy); let d = v1.len(); if(d < 0.01) return true; v1.limit(speed * $Time.delta); a.hx += v1.x; a.hy += v1.y;
    v2.set(a.hx - a.px, a.hy - a.py).limit(a.link * 1.96); a.hx = a.px + v2.x; a.hy = a.py + v2.y;       // never further from its door than the arm is long
    return d <= speed * $Time.delta + 0.5;
}
/** a blow lands at x, y in direction ang: damage, a real shove, dust and sparks thrown on in the same direction; the arm hangs in it for a moment (a.stop) */
function blow(u, a, t, x, y, ang, dmg, bdmg, push, server, k){
    armStats.hits++; sfx("eclipse-punch", x, y, $Mathf.random(0.8, 1.0) / $Math.sqrt(k), 1.3 * k); $Effect.shake(8 * k, 24, x, y); a.stop = 3.5 * k;
    if(!$Vars.headless){ $Fx.titanExplosionLarge.at(x, y, ang); oomph.at(x, y, ang, k); }
    if(server){ if(t instanceof Unit){ t.damagePierce(dmg * 0.95); if(!t.dead) t.impulse(v3.trns(ang, push * $Math.min(5, t.mass() / 600 + 1))); }else t.damage(u.team, bdmg * 0.95); }
}
const oomph = new $Effect(34, 500, cons(e => { let k = e.data || 1, q = e.finpow(), a = e.rotation; $Draw.color(PALE, HOT, e.fin()); for(let i = -4; i <= 4; i++){ let b = a + i * 13, r0 = (16 + 80 * q) * k, L = (70 - $Math.abs(i) * 11) * k * e.fout(); Drawf.tri(e.x + $Angles.trnsx(b, r0), e.y + $Angles.trnsy(b, r0), (9 - $Math.abs(i)) * k * e.fout(), L, b); } $Lines.stroke(7 * k * e.fout()); $Lines.arc(e.x, e.y, (30 + 110 * q) * k, 0.36, a - 65); $Lines.stroke(3 * k * e.fout()); $Lines.arc(e.x, e.y, (18 + 150 * q) * k, 0.22, a - 40); Drawf.light(e.x, e.y, 160 * k, HOT, e.fout()); })); oomph.layer = $Layer.flyingUnit + 1.4;
function sweepHits(u, a, r, dmg, bdmg, ang, server){       // whatever else is in the way of a swing
    $Units.nearbyEnemies(u.team, a.hx, a.hy, r + 60, cons($c10(a, r, u, ang, dmg, bdmg, server))); if(server) $Damage.damage(u.team, a.hx, a.hy, r * 0.8, bdmg * 0.12, true, false, true);
}
function armStep(u, s, a, server){
    if(a.stop > 0){ a.stop -= $Time.delta; return; }       // the moment of the hit: everything hangs
    a.t += $Time.delta; a.pt += $Time.delta; a.trail.push([a.hx, a.hy]); if(a.trail.length > 7) a.trail.shift();
    let t = a.target, ok = alive(t) && (!(t instanceof Unit) || !t.dead), next = $c11(a), sz = ok ? size(t) : 0;
    if(a.phase == "open"){ if(a.pt >= 20) next(!ok ? "retract" : a.way == "spear" ? "aim" : a.way == "hook" ? "cock" : "reach"); return; }
    // ---- the spear: the finger draws back into the door, stabs, tears loose, stabs again
    if(a.phase == "aim"){ if(!ok){ next("retract"); return; } a.aim = $Angles.angle(a.px, a.py, t.x, t.y); a.ang = $Mathf.slerpDelta(a.ang, a.aim + a.off0, 0.3); a.ext = $Mathf.lerpDelta(a.ext, 0.34, 0.25); if(a.pt >= (a.punches == 0 ? 16 : 7)){ a.ang = a.aim + a.off0; next("stab"); } return; }
    if(a.phase == "stab"){
        let far = ok ? $Mathf.dst(a.px, a.py, t.x, t.y) + sz * 0.22 : a.link * 1.2, L = 259 * a.sc, want = $Mathf.clamp(far / L, 0.4, 1.12), old = a.ext; a.ext = $Math.min(want, a.ext + 0.30 * $Time.delta);
        if(a.ext >= want){ a.punches++; let tx = a.px + $Angles.trnsx(a.ang, a.ext * L), ty = a.py + $Angles.trnsy(a.ang, a.ext * L); if(ok && $Mathf.dst(tx, ty, t.x, t.y) < sz / 2 + 30){ blow(u, a, t, tx, ty, a.ang, ARM.stabDmg, ARM.stabB, 900, server, 0.75); if(!$Vars.headless) for(let k = 0; k < 4; k++) $Fx.hitBulletBig.at(tx, ty, a.ang + 180 + $Mathf.range(40)); } if(server) $Damage.damage(u.team, tx, ty, 26 * a.sc, 900, true, true, true); next("tear"); }
        return;
    }
    if(a.phase == "tear"){ a.ext = $Mathf.lerpDelta(a.ext, 0.42, 0.24); if(a.pt >= 7){ a.off0 = $Mathf.range(9); next(ok && a.punches < a.stabs ? "aim" : "retract"); } return; }
    // ---- the hook: back and out to one side, then through
    if(a.phase == "cock"){
        if(!ok){ next("retract"); return; } a.aim = $Angles.angle(a.px, a.py, t.x, t.y); a.R = $Mathf.dst(a.px, a.py, t.x, t.y); let q = a.aim - a.side * 78 * $Interp.pow2Out.apply($Math.min(1, a.pt / 26)), r = $Math.min(a.link * 1.7, a.R) * (0.35 + 0.45 * $Math.min(1, a.pt / 26)); moveHand(a, a.px + $Angles.trnsx(q, r), a.py + $Angles.trnsy(q, r), 13 * a.sc); if(a.pt >= 30){ a.from = q; next("swing"); sfx("eclipse-jaw", a.hx, a.hy, 1.7, 0.5); } return;
    }
    if(a.phase == "swing"){       // the angle runs from -78 to +95 degrees past the target: quickest where it lands, and it does not stop there
        let f = $Math.min(1, a.pt / 19), e = f < 0.45 ? 0.5 * $Math.pow(f / 0.45, 2.2) : 0.5 + 0.5 * (1 - $Math.pow(1 - (f - 0.45) / 0.55, 2)), q = a.from + a.side * 173 * e, r = $Math.min(a.link * 1.9, a.R) * (0.80 + 0.22 * $Math.sin($Math.PI * e)), ox = a.hx, oy = a.hy; a.hx = a.px + $Angles.trnsx(q, r); a.hy = a.py + $Angles.trnsy(q, r); let way = $Angles.angle(ox, oy, a.hx, a.hy); a.way0 = way;
        sweepHits(u, a, 40 * a.sc, ARM.hookDmg, ARM.hookB, way, server);
        if(!a.struck && e >= 0.43){ a.struck = true; a.punches++; if(ok && $Mathf.dst(a.hx, a.hy, t.x, t.y) < sz / 2 + 80 * a.sc){ blow(u, a, t, (a.hx + t.x) / 2, (a.hy + t.y) / 2, way, ARM.hookDmg, ARM.hookB, 5200, server, 1.35); a.carry = 9; } }
        if(a.carry > 0 && ok && t instanceof Unit && server){ a.carry -= $Time.delta; let m = 2.6 * $Time.delta * $Math.min(1, 160 / sz); t.x += $Angles.trnsx(way, m); t.y += $Angles.trnsy(way, m); }
        if(f >= 1) next("follow"); return;
    }
    if(a.phase == "follow"){ let k = $Math.max(0, 1 - a.pt / 14); a.hx += $Angles.trnsx(a.way0, 5 * k * k * $Time.delta); a.hy += $Angles.trnsy(a.way0, 5 * k * k * $Time.delta); if(a.pt >= 16) next("retract"); return; }
    if(a.phase == "reach"){
        if(!ok){ next("retract"); return; } v3.set(a.px - t.x, a.py - t.y).setLength(sz / 2 + (a.grab ? 2 : 46)).add(t.x, t.y); a.fist = a.grab ? $Mathf.approachDelta(a.fist, 0, 0.1) : 1;
        if(moveHand(a, v3.x, v3.y, a.grab ? 7 : 6) || a.pt > 70){ if(a.grab){ next("grab"); a.held = true; sfx("eclipse-crush", t.x, t.y, 1.3, 0.6); }else next("wind"); } return;
    }
    if(a.phase == "wind"){ if(!ok){ next("retract"); return; } v3.set(a.px - t.x, a.py - t.y).setLength(sz / 2 + 120 * a.sc).add(t.x, t.y); moveHand(a, v3.x + $Mathf.range(1), v3.y + $Mathf.range(1), 5.5); if(a.pt >= 20) next("punch"); return; }
    if(a.phase == "punch"){
        if(!ok){ next("retract"); return; } v3.set(a.px - t.x, a.py - t.y).setLength(sz * 0.36).add(t.x, t.y);
        if(moveHand(a, v3.x, v3.y, $Math.min(30, 9 + a.pt * 3.2) * a.sc) || a.pt > 13){ a.punches++; a.way0 = $Angles.angle(a.px, a.py, t.x, t.y); blow(u, a, t, a.hx, a.hy, a.way0, ARM.punchDmg, ARM.punchB, 3400, server, 1.1); next("sink"); } return;
    }
    if(a.phase == "sink"){ let k = $Math.max(0, 1 - a.pt / 9), m = 5.5 * k * $Time.delta; moveHand(a, a.hx + $Angles.trnsx(a.way0, 40), a.hy + $Angles.trnsy(a.way0, 40), 5.5 * k); if(ok && t instanceof Unit && server){ let q = m * $Math.min(1, 110 / sz); t.x += $Angles.trnsx(a.way0, q); t.y += $Angles.trnsy(a.way0, q); } if(a.pt >= 13) next(a.punches < 2 && ok ? "wind" : "retract"); return; }
    if(a.phase == "grab"){
        if(!ok){ a.held = false; next("retract"); return; } a.fist = $Mathf.approachDelta(a.fist, 1, 0.12); v3.set(t.x - a.px, t.y - a.py).setLength(a.link * 0.9).add(a.px, a.py); moveHand(a, v3.x, v3.y, 2.2); hold(t, a);
        if($Mathf.chanceDelta(0.3)) $Fx.hitBulletColor.at(a.hx + $Mathf.range(6), a.hy + $Mathf.range(6), $Mathf.random(360), GOLD);
        if((a.tick = (a.tick || 0) + $Time.delta) >= ARM.crushTick){ a.tick = 0; sfx("eclipse-crush", a.hx, a.hy, $Mathf.random(1.0, 1.25), 0.45); if(server) t.damagePierce($Math.max(300, t.maxHealth * 0.1) * 0.95); $Effect.shake(1.5, 6, a.hx, a.hy); }
        if(a.pt >= 66 || t.dead){ sfx("eclipse-crush", a.hx, a.hy, $Mathf.random(0.8, 0.9), 1.3); $Fx.scatheExplosionSmall.at(a.hx, a.hy); $Effect.shake(4, 16, a.hx, a.hy); for(let k = 0; k < 6; k++) $Fx.hitBulletBig.at(a.hx, a.hy, $Mathf.random(360)); if(server && !t.dead){ t.shield = 0; t.damagePierce(t.health + 100); if(!t.dead) t.kill(); } a.held = false; next("show"); } return;
    }
    if(a.phase == "show"){ if(a.pt >= 18) next("retract"); return; }
    if(a.phase == "retract"){ if(a.held && alive(t)) hold(t, a); else a.held = false; a.ext = $Mathf.approachDelta(a.ext, 0, 0.045); if((a.way == "spear" ? a.ext <= 0 : moveHand(a, a.px, a.py, 8 * a.sc)) && a.pt > 6){ next("close"); a.held = false; } return; }
    if(a.phase == "close" && a.pt >= 16) a.done = true;
}
function hold(t, a){ if(!(t instanceof Unit)) return; t.set(a.hx, a.hy); t.vel.setZero(); }
function release(a){ a.held = false; }
function releaseAll(s){ if(s.arms) for(let i = 0; i < s.arms.length; i++) release(s.arms[i]); }
function armOpen(a){ if(a.phase == "open") return $Interp.pow2Out.apply(a.pt / 20); if(a.phase == "close") return $Math.max(0, 1 - a.pt / 16); return 1; }
/** a picture that points up, its lower end cut off where the door is: from y0 to y1 (share of its height, 0 = bottom), the bottom at x, y */
let CUT = null;
function slice(reg, x, y, rot, w, h, y0){ if(y0 >= 0.99) return; if(CUT == null) CUT = new TextureRegion(); CUT.set(reg); let v2 = reg.v2, v = reg.v; CUT.v2 = v2 - (v2 - v) * y0; let L = h * (1 - y0); $Draw.rect(CUT, x + $Angles.trnsx(rot, L / 2), y + $Angles.trnsy(rot, L / 2), w, L, rot - 90); }
function drawArm(u, a){
    let z = a.air ? $Layer.flyingUnit + 1 : $Layer.groundUnit + 1.5, open = armOpen(a), sc = a.sc, spear = a.way == "spear", out = spear ? a.ang : $Mathf.dst(a.px, a.py, a.hx, a.hy) > 8 ? $Angles.angle(a.px, a.py, a.hx, a.hy) : a.aim; a.face = a.face === undefined ? a.aim : $Mathf.slerpDelta(a.face, spear ? a.aim : a.way == "hook" ? a.aim : out, 0.12);
    drawPortal(a.px, a.py, (spear ? 62 : 58) * sc, open, a.seed, z - 0.1, a.face, 0.62);
    if(a.phase == "open" || a.phase == "close") return;
    if(spear){ let g = areg("spear"), H = g.height * g.scl() * sc, W = g.width * g.scl() * sc, y0 = $Math.max(0, 1 - a.ext), jx = a.phase == "aim" ? $Mathf.range(1.6) : 0, over = $Math.max(0, a.ext - 1) * H, bx = a.px + $Angles.trnsx(a.ang, over) + jx, by = a.py + $Angles.trnsy(a.ang, over) + jx; $Draw.z(z - 0.05); $Draw.color(0, 0, 0, 0.24); slice(g, bx + 9, by - 9, a.ang, W, H, y0); if(a.phase == "stab"){ $Draw.color(HOT, 0.4); slice(g, bx, by, a.ang, W * 0.8, H * 0.92, y0); } $Draw.color(); $Draw.z(z); slice(g, bx, by, a.ang, W, H, y0); if(a.phase == "stab"){ $Draw.blend(Blending.additive); $Draw.color(PALE, 0.7); for(let i = -2; i <= 2; i++){ $Lines.stroke(2.4 * sc); $Lines.lineAngle(a.px + $Angles.trnsx(a.ang + 90, i * 11 * sc), a.py + $Angles.trnsy(a.ang + 90, i * 11 * sc), a.ang, H * a.ext * (0.95 - $Math.abs(i) * 0.17)); } $Draw.blend(); } $Draw.reset(); return; }
    // two bones: door -> elbow -> hand, the elbow out to one side
    let d = $Mathf.dst(a.px, a.py, a.hx, a.hy), L = a.link, bend = $Math.sqrt($Math.max(0, L * L - d * d / 4)), ang = $Angles.angle(a.px, a.py, a.hx, a.hy), side = a.way == "hook" ? -a.side : a.side, ex = (a.px + a.hx) / 2 + $Angles.trnsx(ang + 90 * side, bend * 0.5), ey = (a.py + a.hy) / 2 + $Angles.trnsy(ang + 90 * side, bend * 0.5), g = areg("arm"), jt = areg("arm-joint"), w = g.width * g.scl() * 0.80 * sc, link = $c12(g, w);
    let hang = a.way == "hook" && (a.phase == "swing" || a.phase == "follow") ? $Mathf.slerp($Angles.angle(ex, ey, a.hx, a.hy), a.way0 === undefined ? ang : a.way0, 0.55) : $Angles.angle(ex, ey, a.hx, a.hy), reg = a.fist > 0.5 ? areg("fist") : areg("hand"), hw = reg.width * reg.scl() * (a.grab ? 0.72 : 0.92) * sc, hh = reg.height * reg.scl() * (a.grab ? 0.72 : 0.92) * sc, back = a.grab ? 0 : hh * 0.25, hx = a.hx - $Angles.trnsx(hang, back), hy = a.hy - $Angles.trnsy(hang, back);
    if((a.phase == "swing" || a.phase == "punch") && a.trail.length > 1){ $Draw.z(z + 0.025); for(let i = 0; i < a.trail.length; i++){ let q = a.trail[i]; $Draw.color(HOT, 0.05 + 0.05 * i); $Draw.rect(reg, q[0], q[1], hw * (0.7 + 0.04 * i), hh * (0.7 + 0.04 * i), hang - 90); } }
    $Draw.z(z - 0.05); $Draw.color(0, 0, 0, 0.24); link(a.px + 8, a.py - 8, ex + 8, ey - 8, 1); link(ex + 8, ey - 8, hx + 8, hy - 8, 0.9); $Draw.rect(reg, hx + 9, hy - 9, hw, hh, hang - 90); $Draw.color();
    $Draw.z(z); link(a.px, a.py, ex, ey, 1); link(ex, ey, hx, hy, 0.88); let js = jt.width * jt.scl() * 0.92 * sc; $Draw.z(z + 0.02); $Draw.rect(jt, ex, ey, js, js, ang); $Draw.z(z + 0.03); $Draw.rect(reg, hx, hy, hw, hh, hang - 90);
    $Draw.blend(Blending.additive); $Draw.color(GOLD, 0.20 + $Mathf.absin($Time.time, 4, 0.2)); $Fill.circle(ex, ey, 6 * sc); $Draw.blend(); $Draw.reset();
}

// ---------------------------------------------------------------- Oblivion: nuclear barrage from orbit
const NK = {cd: 60 * 26, range: 820, count: 7, spread: 115, warn: 96, stagger: 11, fall: 34, radius: 84, dmg: 8500};
let nukes = [];
Events.on(EventType.ResetEvent, () => { nukes = []; });      // v23.2: nothing of it goes along to the next map
function nukeThink(u, s){
    if((s.nukeCd -= $Time.delta) > 0) return;
    let t = target(u, NK.range);
    if(t == null){ s.nukeCd = 60; return; }
    s.nukeCd = NK.cd * $Mathf.random(0.85, 1.15);
    sfx("eclipse-nuke-warn", t.x, t.y, 1, 1.4);
    if(!$Vars.headless && $Vars.player != null && $Vars.player.team() != u.team && $Vars.player.within(t.x, t.y, 900)) $Vars.ui.announce("[#ff5a36]⚠ Nuclear barrage incoming", 2.5);
    for(let i = 0; i < NK.count; i++){
        let a = $Mathf.random(360), r = i == 0 ? 0 : $Mathf.random(30, NK.spread);
        nukes.push({team: u.team, owner: u, x: t.x + $Angles.trnsx(a, r), y: t.y + $Angles.trnsy(a, r), t: -i * NK.stagger, seed: $Mathf.random(360), hit: false});
    }
}
function nukesUpdate(){
    if(nukes.length == 0) return;
    let server = !$Vars.net.client();
    for(let i = nukes.length - 1; i >= 0; i--){
        let n = nukes[i];
        n.t += $Time.delta;
        if(!n.hit && n.t >= NK.warn + NK.fall){
            n.hit = true;
            $Fx.titanExplosionLarge.at(n.x, n.y, $Mathf.random(360));
            $Fx.bigShockwave.at(n.x, n.y); $Fx.dynamicWave.at(n.x, n.y, NK.radius * 1.3);
            for(let k = 0; k < 4; k++) $Fx.titanExplosion.at(n.x + $Mathf.range(NK.radius * 0.5), n.y + $Mathf.range(NK.radius * 0.5), $Mathf.random(360));
            $Effect.shake(9, 50, n.x, n.y);
            sfx("eclipse-nuke", n.x, n.y, $Mathf.random(0.85, 1.05), 2);
            if(server){
                $Damage.damage(n.team, n.x, n.y, NK.radius,(NK.dmg) * 0.95 /*v86*/, false, true, true);
                for(let k = 0; k < 6; k++){
                    let tl = $Vars.world.tileWorld(n.x + $Mathf.range(NK.radius * 0.7), n.y + $Mathf.range(NK.radius * 0.7));
                    if(tl != null) Fires.create(tl);
                }
            }
        }
        if(n.t > NK.warn + NK.fall + 150) nukes.splice(i, 1);
    }
}
function drawNukes(){
    for(let i = 0; i < nukes.length; i++){
        let n = nukes[i];
        if(n.t < 0) continue;
        $Draw.z($Layer.effect + 0.6);
        if(n.t < NK.warn + NK.fall){
            // warning: a closing reticle with a turning trefoil
            let f = $Mathf.clamp(n.t / NK.warn), rr = NK.radius * (1.6 - 0.6 * f);
            let pulse = $Mathf.absin($Time.time, 3, 1);
            $Lines.stroke(1.6 + f * 1.4, NUKE); $Draw.alpha(0.45 + 0.5 * pulse);
            $Lines.circle(n.x, n.y, rr);
            $Lines.stroke(1, NUKEL); $Draw.alpha(0.4 + 0.4 * f);
            $Lines.circle(n.x, n.y, NK.radius * 0.35);
            $Draw.color(NUKE, 0.12 + 0.18 * f * pulse); $Fill.circle(n.x, n.y, NK.radius * f);
            $Draw.color(NUKE, 0.55 + 0.35 * pulse);
            for(let k = 0; k < 3; k++){
                let a = n.seed + $Time.time * 1.5 + k * 120;
                $Fill.arc(n.x, n.y, NK.radius * 0.3, 1 / 6, a - 30);
                $Lines.stroke(2.2, NUKE);
                $Lines.lineAngle(n.x + $Angles.trnsx(a, rr), n.y + $Angles.trnsy(a, rr), a + 180, rr * 0.22);
            }
            $Draw.color(NUKEL, 0.9); $Fill.circle(n.x, n.y, 3 + pulse * 1.5);
            // the falling warhead: a white-hot streak coming down out of the sky
            if(n.t >= NK.warn){
                let q = (n.t - NK.warn) / NK.fall, hx = n.x - 140 * (1 - q), hy = n.y + 520 * (1 - q);
                $Draw.z($Layer.effect + 0.8);
                $Draw.blend(Blending.additive);
                let c0 = $Tmp.c1.set(NUKEL.r, NUKEL.g, NUKEL.b, 0.9).toFloatBits(), c1 = $Tmp.c2.set(NUKE.r, NUKE.g, NUKE.b, 0).toFloatBits();
                let tx = hx - 140 * 0.3, ty = hy + 520 * 0.3;
                $Fill.quad(hx - 6, hy, c0, hx + 6, hy, c0, tx + 2, ty, c1, tx - 2, ty, c1);
                $Draw.color(NUKE, 0.5); $Fill.circle(hx, hy, 14 + q * 8);
                $Draw.color(NUKEL, 0.8); $Fill.circle(hx, hy, 8 + q * 4);
                $Draw.color($Color.white); $Fill.circle(hx, hy, 5);
                $Draw.blend();
                $Draw.color($Color.black, 0.3 * q); $Fill.circle(n.x, n.y, 4 + q * 10);
            }
        }else{
            // the fireball, a rolling cloud of smoke rising from it, and the heat ring
            let tt = n.t - NK.warn - NK.fall, f = $Math.min(1, tt / 70), g = $Math.min(1, tt / 150);
            // smoke: puffs around the blast, swelling and drifting up and out as they darken and fade
            for(let k = 0; k < 14; k++){
                let a = n.seed + k * 137.5, d = NK.radius * (0.3 + 0.55 * ((k * 0.37) % 1)) * (0.6 + g * 0.8);
                let px = n.x + $Angles.trnsx(a, d), py = n.y + $Angles.trnsy(a, d) + g * 30 * ((k % 3) + 1) / 3;
                $Draw.color($Tmp.c1.set(NUKE).lerp($Color.darkGray, $Math.min(1, g * 1.6)), (1 - g) * 0.75);
                $Fill.circle(px, py, NK.radius * (0.22 + 0.25 * g) * (0.8 + ((k * 0.61) % 0.4)));
            }
            // the rising cap of the mushroom cloud
            $Draw.color($Tmp.c1.set(NUKEL).lerp($Color.gray, $Math.min(1, g * 1.4)), (1 - g) * 0.8);
            $Fill.circle(n.x, n.y + g * 60, NK.radius * (0.35 + g * 0.45));
            if(f < 1){
                $Draw.blend(Blending.additive);
                $Draw.color(NUKEL, (1 - f) * 0.9); $Fill.circle(n.x, n.y, NK.radius * (0.5 + f * 0.6));
                $Draw.color(NUKE, (1 - f) * 0.6); $Fill.circle(n.x, n.y, NK.radius * (0.8 + f * 0.7));
                $Draw.blend();
                $Lines.stroke(6 * (1 - f), NUKEL); $Draw.alpha(1 - f);
                $Lines.circle(n.x, n.y, NK.radius * (1 + f * 1.4));
            }
            Drawf.light(n.x, n.y, NK.radius * 5, NUKE, 1 - g);
        }
        $Draw.reset();
    }
}

// ---------------------------------------------------------------- drawing: rings, debris, satellites, eyes
function drawRings(u, s, c, z){
    for(let i = 0; i < c.rings.length; i++){
        let k = c.rings[i], p = s.rings[i];
        let o = solid.orient(k.tilt + s.t * 0.05 * (i + 1), s.t * k.tumble + k.ph);
        let spin = s.t * k.spin * $Mathf.degRad;
        for(let q = 0; q < k.specs.length; q++) solid.ring(p.x, p.y, z, k.specs[q], o, spin, {shadowLayer: $Layer.groundUnit - 1, elevation: 16 + i * 3});
    }
}
function drawDebris(u, s, z){
    for(let i = 0; i < s.debris.length; i++){
        let p = s.debris[i];
        let oo = solid.orient(p.tilt, p.inc);
        let r = p.r + $Mathf.sin(s.t * p.wf + i, 1, p.wob);
        let w = solid.rot(oo, r * $Math.cos(p.a), r * $Math.sin(p.a), 0, [0, 0, 0]);
        let to = solid.orient(p.ta, p.ta * 0.7 * $Mathf.degRad);
        solid.box(p.x + w[0], p.y + w[1], z + w[2] * DEPTH, 0, 0, 0, p.h[0], p.h[1], p.h[2], to, 0);
    }
}
// v7.9.2: shared option objects (these were rebuilt for every satellite every frame)
let SAT_RING = null, CROWN_A = null, CROWN_B = null, CROWN_SH = null, satW = [0, 0, 0];
function drawSats(u, s, z){
    if(SAT_RING == null){
        SAT_RING = {r: 15, w: 2.6, t: 2.2, seg: 28, plate: 0, lenses: 2, lensColor: GOLD};
        CROWN_A = {r: 46, w: 6, t: 4, seg: 48, plate: 12, teeth: 24, tooth: 3.5}; CROWN_B = {r: 34, w: 3, t: 3, seg: 40, plate: 0, lenses: 4, lensColor: GOLD};
        CROWN_SH = {shadowLayer: $Layer.groundUnit - 1, elevation: 30};
    }
    let p0 = s.rings[0];
    for(let i = 0; i < s.sats.length; i++){
        let q = s.sats[i];
        let oo = solid.orient(q.tilt + s.t * 0.02, q.inc);
        let w = solid.rot(oo, q.r * $Math.cos(q.a), q.r * $Math.sin(q.a), 0, satW);
        let x = p0.x + w[0], y = p0.y + w[1], zz = z + w[2] * DEPTH;
        let ro = solid.orient(s.t * 0.9 + i * 40, s.t * 0.03 + i);
        solid.ring(x, y, zz, SAT_RING, ro, s.t * q.spin * $Mathf.degRad);
        solid.box(x, y, zz, 0, 0, 0, 4.5, 4.5, 4.5, solid.orient(s.t * 2 + i * 30, s.t * 0.04), 0);
        $Draw.z(zz + 0.03); $Draw.blend(Blending.additive); $Draw.color(GOLD, 0.5 + $Mathf.absin(s.t + i * 7, 5, 0.4)); $Fill.circle(x, y, 2.4); $Draw.blend();
    }
    $Draw.color();
}
function drawCrown(u, s, z){
    if(CROWN_A == null) drawSats(u, {rings: [], sats: []}, z);
    // a toothed halo floating just above the head, turning flat to the viewer
    v1.trns(u.rotation, 150).add(s.rings[0].x, s.rings[0].y);
    let o = solid.orient(u.rotation + 90, 0.25 + $Mathf.sin(s.t, 60, 0.12));
    solid.ring(v1.x, v1.y, z + 40 * DEPTH, CROWN_A, o, s.t * 1.6 * $Mathf.degRad, CROWN_SH);
    solid.ring(v1.x, v1.y, z + 40 * DEPTH, CROWN_B, o, -s.t * 2.4 * $Mathf.degRad);
}

function drawEyes(u, s, c, z){
    let look = lookPoint(u, s, c, v3);
    let lx = look.x, ly = look.y;
    let blink = s.blinkT > 0 ? $Mathf.slope(1 - s.blinkT / 14) : 0;
    for(let i = 0; i < c.eyes.length; i++){
        let e = c.eyes[i];
        v1.trns(u.rotation - 90, e[0], e[1]).add(u.x, u.y);
        let x = v1.x, y = v1.y, r = e[2];
        let la = $Angles.angle(x, y, lx, ly), ld = $Math.min(1, $Mathf.dst(x, y, lx, ly) / 120);
        let ix = x + $Angles.trnsx(la, r * 0.34 * ld), iy = y + $Angles.trnsy(la, r * 0.34 * ld);
        $Draw.z(z + 0.02);
        // socket and rim
        $Draw.color(RIM); $Fill.circle(x, y, r * 1.28);
        $Draw.color(VOID); $Fill.circle(x, y, r * 1.08);
        // iris: a glowing gold lens with an inner ring and a dark aperture
        $Draw.color(DEEP); $Fill.circle(ix, iy, r * 0.8);
        $Draw.color(GOLD); $Fill.circle(ix, iy, r * 0.66);
        $Lines.stroke($Math.max(0.6, r * 0.09), DEEP); $Lines.circle(ix, iy, r * 0.46);
        let ap = r * (0.24 + 0.08 * $Mathf.absin($Time.time + i * 13, 6, 1)) * (u.isShooting ? 0.75 : 1);
        $Draw.color(VOID); $Fill.circle(ix, iy, ap);
        $Draw.color(PALE, 0.9); $Fill.circle(ix - r * 0.22, iy + r * 0.22, r * 0.13);
        // shutters: two metal lids sliding in along the body's long axis
        if(blink > 0.01){
            let R = r * 1.1, edge = R * (1 - blink);
            for(let sd = -1; sd <= 1; sd += 2){
                $Draw.color(sd > 0 ? LID : LIDD);
                let pts = [];
                let a0 = $Math.asin($Mathf.clamp(edge / R, -1, 1));
                for(let k = 0; k <= 10; k++){
                    let th = a0 + ($Math.PI - 2 * a0) * k / 10;
                    pts.push(R * $Math.cos(th), sd * R * $Math.sin(th));
                }
                for(let k = 0; k + 3 < pts.length; k += 2){
                    // fan from the lid's chord centre
                    let cx = 0, cy = sd * edge;
                    tri(u, x, y, cx, cy, pts[k], pts[k + 1], pts[k + 2], pts[k + 3]);
                }
            }
        }
        $Draw.blend(Blending.additive);
        $Draw.color(GOLD, 0.35 * (1 - blink)); $Fill.circle(ix, iy, r * 0.9);
        $Draw.blend();
    }
    $Draw.reset();
}
// a triangle given in the unit's frame (side, forward) around (x, y)
function tri(u, x, y, ax, ay, bx, by, cx, cy){
    let r = u.rotation - 90;
    let p = $c13(r, x, y);
    p(ax, ay, v1); let x0 = v1.x, y0 = v1.y;
    p(bx, by, v1); let x1 = v1.x, y1 = v1.y;
    p(cx, cy, v1);
    $Fill.tri(x0, y0, x1, y1, v1.x, v1.y);
}

Events.run(Trigger.draw, () => {
    if($Vars.headless || TY.oblivion == null) return;
    $t2();
});

module.exports = {portal: drawPortal, state: () => st, nukes: () => nukes, callArm: (u, t, way) => callArm(u, state(u, cfgOf(u)), t, way), armStats: armStats};
function $t1(){ try{ $b1(); }catch(err){ Log.err("[Synapse] eclipse: " + err); } }
function $b1(){
        let server = !$Vars.net.client();
        vis.ofTypes([TY.totality, TY.occultation, TY.oblivion], $c14(server));
        for(let id in st){ let s = st[id]; if(s.u == null || s.u.dead || !s.u.isAdded()){ releaseAll(s); delete st[id]; } }
        nukesUpdate();
    }
function $t2(){ try{ $b2(); }catch(err){ Log.err("[Synapse] eclipse draw: " + err); } }
function $b2(){
        { let cam = $Core.camera, cw = cam.width / 2 + 520, ch = cam.height / 2 + 520;     // v7.9.2: skip giants far off screen (satellites reach ~450)
          let draw1 = $c15(cam, cw, ch); vis.ofType(TY.occultation, draw1); vis.ofType(TY.oblivion, draw1); };
        drawNukes();
        $Draw.reset();
    }
function $f3(n){ return (TY[n] = $Vars.content.unit("synapse-" + n)); }
function $c4(pred){ return e => !e.dead && !(e.type instanceof MissileUnitType) && (pred == null || pred(e)); }
function $c5(pred){ return b => pred == null || pred(b); }
function $c6(picks, t){ return e => { if(picks.length < 3 && e != t && !e.dead && !(e.type instanceof MissileUnitType)) picks.push(e); }; }
function $c7(u, px, py){ return () => { if(!u.dead) orbital.call(u, px, py, "totality-orbital"); }; }
function $c8(dx, dy, w, h, ox, oy, j, open){ return (reg, x, y, mirror) => mirror ? $Draw.rect(reg, x - dx, y + dy, -w, h, -ox, oy, j.ang - 90 + open)
                                             : $Draw.rect(reg, x + dx, y + dy, w, h, ox, oy, j.ang - 90 - open); }
function $c9(s){ return e => !taken(s, e) && !(e instanceof Unit && e.type == TY.oblivion); }
function $c10(a, r, u, ang, dmg, bdmg, server){ return e => { if(a.hit[e.id] || e == a.target || e.dead || e.dst(a.hx, a.hy) > r + e.hitSize / 2) return; a.hit[e.id] = true; blow(u, a, e, e.x, e.y, ang, dmg * 0.6, bdmg * 0.6, 3000, server, 0.7); a.stop = 1; }; }
function $c11(a){ return p => { a.phase = p; a.pt = 0; }; }
function $c12(g, w){ return (x0, y0, x1, y1, k) => { let q = $Mathf.dst(x0, y0, x1, y1); if(q > 1) $Draw.rect(g, (x0 + x1) / 2, (y0 + y1) / 2, w * k, q, $Angles.angle(x0, y0, x1, y1) - 90); }; }
function $c13(r, x, y){ return (sx, fy, out) => out.trns(r, sx, fy).add(x, y); }
function $c14(server){ return u => {
            if(u.dead) return;
            let tt = u.type;
            if(tt != TY.totality && tt != TY.occultation && tt != TY.oblivion) return;
            let c = cfgOf(u), s = state(u, c);
            if(tt == TY.totality) return;      // v14.73: the Totality's golden orbital lasers are gone (it fires lancets now)
            s.boost = $Mathf.lerpDelta(s.boost, u.isShooting || s.jaw != null || s.arms.length > 0 ? 1 : 0, 0.02);
            s.t += $Time.delta * (1 + s.boost * 1.5);
            springs(u, s, c);
            eyesThink(u, s, c);
            if(tt == TY.occultation) jawThink(u, s, server);
            else{ armsThink(u, s, server); nukeThink(u, s); }
        }; }
function $c15(cam, cw, ch){ return u => {
            if($Math.abs(u.x - cam.position.x) > cw + u.hitSize || $Math.abs(u.y - cam.position.y) > ch + u.hitSize) return;
            if(u.dead || !u.isValid()) return;
            let tt = u.type;
            if(tt != TY.occultation && tt != TY.oblivion) return;
            if(u.inFogTo($Vars.player.team())) return;
            let c = cfgOf(u), s = state(u, c), z = zOf(u);
            // v14.68: no rings, orbiting debris, satellites, crown or painted-on eyes (they floated off the new hulls)
            Drawf.light(u.x, u.y, u.hitSize * 2.2, GOLD, 0.3 + 0.2 * s.boost);
            if(s.jaw != null) drawJaw(u, s);
            for(let i = 0; i < s.arms.length; i++) drawArm(u, s.arms[i]);
        }; }
