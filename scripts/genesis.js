// v17.6: GENESIS' SPINE BEAM (user: a gargantuan sustained beam out of the hole at the front of its spine, like Corvus; heals buildings, very large damage
// and range, fancier than every other laser). The weapon is in genesis.hjson ("genesis-spine"); its bullet is replaced by this one.
// v17.8, the whole sequence:
//  * CHARGE: 12 seconds. Lights run up the rails, light streams in, five rings line up in front of the gun, it gets dark, an orb grows, collapses, silence, shot.
//  * v18.0: its only gun. The beam starts at 200 blocks and grows to 320 with the heat, its far end flares out, and the dark edge of the screen stays until it stops.
//  * BEAM: 200 blocks, ignores armor. It burns as long as the trigger is held; heat h goes 0 .. 1 in 14 s: up to 4 x the damage, 1.9 x the width, more and
//    faster strands, rings, splinters and arcs, deeper colours turning to fire, two sound loops that climb.
//  * OVERHEAT at h = 1: a nuclear blast at the gun. Genesis is thrown back and is stunned. Its legs are then run by a small balance controller (stagger()): the
//    body is a mass that only planted feet can hold, each foot is thrown to where the body is about to be, so it stumbles, catches itself and settles.
//  * SCARS: whatever survives keeps a line of slag through its hull (its own sprite is the mask), which cools and fades.
//  * SHIELDS: big solid shields (the warriors', armour arcs) bounce the beam off; the bounced part belongs to the shield's team.
const $Color = Color, $Math = Math, $Core = Core, $Mathf = Mathf, $Fill = Fill, $Draw = Draw, $Time = Time, $Lines = Lines, $Angles = Angles, $Vars = Vars, $Layer = Layer, $Effect = Effect, $Sounds = Sounds, $StatusEffects = StatusEffects, $Fx = Fx, $EventType = EventType, $Trigger = Trigger, $Log = Log;
(function(){
const Waking = require("profiler").only(["genesis"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), kit = require("kit"), DE = require("deaths"), WR = require("warriors"), GEN = "synapse-genesis";
const LEN = 1600, FAR = 2560, W = 44, MOUTH = 82, OPEN = 190, FADE = 26, OVER = 840, CHARGE = 720, MINFIRE = 150, BIGSHIELD = 32, STUN = 330, SCAR = 1500, RELOAD = 600, HOTLOAD = 1300;
const col = c => $Color.valueOf(c), G0 = col("2f6b4a"), G1 = col("3f8a5c"), GM = col("5cc274"), G2 = col("84f491"), G3 = col("d2ffd6"), GOLD = col("ffd75e"), H0 = col("8a2f1c"), H1 = col("c9502a"), H2 = col("ff9a4a"), H3 = col("fff0c8"), BLACK = col("0a0f0d");
const C0 = new $Color(), C1 = new $Color(), CM = new $Color(), C2 = new $Color(), C3 = new $Color(), v1 = new Vec2(), v2 = new Vec2();
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), sm = (v, a, b) => { let k = cl((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const reach = h => LEN + (FAR - LEN) * h, flare = (d, h) => 1 + (0.15 + 1.35 * h) * $Math.pow(cl(d / reach(h), 0, 1), 2.2);      // the beam's length, and how much wider it is at distance d
let ox = 0, oy = 0, dx = 1, dy = 0, WW = W, HT = 0, cx = 0, cy = 0, cw = 0, ch = 0; const X = (d, s) => ox + dx * d - dy * s, Y = (d, s) => oy + dy * d + dx * s;
const bore = () => 0.23 * W * (1 + 0.25 * HT) / WW, grow = d => { let b = bore(); return d < MOUTH ? b : d > OPEN ? flare(d, HT) : b + (1 - b) * Interp.pow2Out.apply((d - MOUTH) / (OPEN - MOUTH)); };
const camera = () => { let c = $Core.camera; cx = c.position.x; cy = c.position.y; cw = c.width / 2 + 160; ch = c.height / 2 + 160; }, seen = d => $Math.abs(X(d, 0) - cx) < cw && $Math.abs(Y(d, 0) - cy) < ch;
let ST = {}, SCARS = {}, STAG = {}, CHG = {}, BUSY = {}, LOOPS = [], stats = {fired: 0, over: 0, bounce: 0, scars: 0, steps: 0};
const stOf = b => { let s = ST[b.id]; if(s == null || s.b != b || b.time < s.last - 1) s = ST[b.id] = {b: b, t: 0, h: 0, off: 0, out: false, path: null, last: 0, base: b.damage, quit: $Math.random() < 0.25 ? 1e9 : 600 + $Math.random() * 180}; return s; };

// ------------------------------------------------------------------------------------------------ the way it takes: straight, or off big shields
function shields(b){
    let out = []; WR.SHL().forEach($c3(out));
    vis.all($c4(b, out));
    return out;
}
/** list of straight parts {x, y, a, d0, d1, team, by}; d counts on from the gun */
function trace(b, len){
    let S = shields(b), P = [], x = b.x, y = b.y, a = b.rotation(), d = 0, team = b.team, last = null;
    for(let k = 0; k < 5; k++){
        let c = $Mathf.cosDeg(a), s = $Mathf.sinDeg(a), best = len - d, hit = null;
        for(let i = 0; i < S.length; i++){ let o = S[i]; if(o.team == team || o == last) continue; if(c * $Mathf.cosDeg(o.a) + s * $Mathf.sinDeg(o.a) > -0.05) continue; if(Intersector.intersectSegments(x, y, x + c * best, y + s * best, o.x1, o.y1, o.x2, o.y2, v1)){ let q = $Mathf.dst(x, y, v1.x, v1.y); if(q < best){ best = q; hit = o; } } }
        P.push({x: x, y: y, a: a, d0: d, d1: d + best, team: team, k: k}); if(hit == null) break;
        x += c * best; y += s * best; d += best; a = 2 * hit.a + 180 - a; team = hit.team; last = hit; if(d > len - 40) break;
    }
    return P;
}
const place = p => { dx = $Mathf.cosDeg(p.a); dy = $Mathf.sinDeg(p.a); ox = p.x - dx * p.d0; oy = p.y - dy * p.d0; };

// ------------------------------------------------------------------------------------------------ the picture
/** one shell of light from d0 to d1, k = share of the full width; the last part ends in a point */
function shell(k, d0, d1, pw, wob, end){
    let w = $c5(k, pw, wob), D = [], tip = (90 + 70 * k) * (1 + 1.2 * HT), stop = end ? d1 - tip : d1; if(d0 < 1) D.push(0, 30, MOUTH); else D.push(d0);
    for(let d = MOUTH + 12; d < OPEN; d += 16) if(d > d0 && d < stop) D.push(d); for(let d = OPEN; d < stop; d += 60) if(d > d0) D.push(d); if(end) for(let i = 0; i <= 5; i++) D.push(stop + tip * i / 5); else D.push(d1);
    for(let i = 0; i + 1 < D.length; i++){ let a = D[i], b = D[i + 1]; if(b <= a || !(seen(a) || seen(b))) continue; let e = $c6(end, stop, tip), p = w(a) * e(a), q = w(b) * e(b); $Fill.quad(X(a, -p), Y(a, -p), X(a, p), Y(a, p), X(b, q), Y(b, q), X(b, -q), Y(b, -q)); }
}
function strand(ph, turns, amp, d0, d1, c, st, pw, front){       // a helix seen from the side: the half in front of the beam, or the half behind it
    $Draw.color(c); let step = 15, sp = 0.16 + 0.2 * HT; for(let d = $Math.max(MOUTH - 20, d0); d < d1; d += step){ if(!seen(d)) continue; let a = ph + d * turns - $Time.time * sp, b = a + step * turns, z = $Math.cos((a + b) / 2); if((z > 0) != front) continue; let A = WW * amp * pw, p = $Math.sin(a) * A * grow(d), q = $Math.sin(b) * A * grow(d + step); $Lines.stroke(st * pw * (0.55 + 0.45 * $Math.abs(z)) * (0.4 + 0.6 * grow(d))); $Lines.line(X(d, p), Y(d, p), X(d + step, q), Y(d + step, q), false); }
}
function strands(d0, d1, pw, front){
    let w = 1 + 0.5 * HT, g = front ? C2 : C1; strand(0, 0.021, 1.42, d0, d1, g, 5.5 * w, pw, front); strand($Math.PI, 0.021, 1.42, d0, d1, g, 5.5 * w, pw, front); strand(1.2, 0.034, 1.2, d0, d1, GOLD, 3.7 * w, pw, front); strand(1.2 + $Math.PI, 0.034, 1.2, d0, d1, GOLD, 3.7 * w, pw, front);
    if(HT > 0.35){ let q = pw * sm(HT, 0.35, 0.6); strand(2.4, 0.027, 1.75, d0, d1, front ? C3 : C1, 4 * w, q, front); strand(2.4 + $Math.PI, 0.027, 1.75, d0, d1, front ? C3 : C1, 4 * w, q, front); }
}
function bolt(x0, y0, x1, y1, amp, st, seed){ let n = 7, px = x0, py = y0, nx = -(y1 - y0), ny = x1 - x0, l = $Math.sqrt(nx * nx + ny * ny) || 1; for(let i = 1; i <= n; i++){ let f = i / n, o = i == n ? 0 : $Mathf.randomSeedRange(seed * 31 + i, amp), x = x0 + (x1 - x0) * f + nx / l * o, y = y0 + (y1 - y0) * f + ny / l * o; $Lines.stroke(st * (1 - 0.6 * f)); $Lines.line(px, py, x, y, false); px = x; py = y; } }
function flower(ex, ey, r, pw, n){ let t = $Time.time; for(let i = 0; i < n; i++){ let a = i * 360 / n + t * 1.6, l = r * (0.7 + 0.4 * $Mathf.absin(t + i * 11, 4, 1)) * pw; $Draw.color(i % 2 ? C2 : GOLD); Drawf.tri(ex, ey, r * 0.2 * pw, l, a); } $Draw.color(C3); $Lines.stroke(4 * pw * (1 - (t % 26) / 26)); $Lines.circle(ex, ey, r * (0.24 + (t % 26) * 0.05)); $Draw.color($Color.white); $Fill.circle(ex, ey, r * 0.2 * pw); }
function tones(h){ let k = sm(h, 0.4, 0.95); C0.set(G0).lerp(H0, k); C1.set(G1).lerp(H1, k); CM.set(GM).lerp(H1, k * 0.9); C2.set(G2).lerp(H2, k * 0.95); C3.set(G3).lerp(H3, k); HT = h; WW = W * (1 + 0.9 * h); }
function beam(b){
    let s = stOf(b), t = $Time.time, pw = cl(s.t / 14, 0, 1) * cl((b.lifetime - b.time) / FADE, 0, 1); if(pw <= 0.01) return; tones(s.h); camera(); if(b.owner instanceof Unit) DARK.want = $Math.max(DARK.want, pw * nearView(b.owner)); let len = reach(s.h) * cl((s.t + 2) / 12, 0.05, 1), P = s.path = trace(b, len), L = P.length;
    P.forEach($c7(L, s, pw, t));
    let e = P[L - 1]; place(e); flower(X(e.d1 - 46, 0), Y(e.d1 - 46, 0), 88 * (1 + 0.7 * s.h) * flare(e.d1, s.h), pw, 10 + $Math.round(8 * s.h));
    // the mouth: a burning eye in the hole, a crown of blades, a second one where it leaves the rails; the rails glow when it gets hot
    place(P[0]); let r = P[0].a, eye = (13 + 4 * s.h + $Mathf.absin(t, 2, 2)) * pw; if(s.h > 0.3){ let k = sm(s.h, 0.3, 1); $Draw.blend(Blending.additive); $Draw.color(H1); $Draw.alpha(k * (0.3 + $Mathf.absin(t, 5 - 3 * k, 0.12))); [-1, 1].forEach($c8(r)); $Draw.blend(); }
    $Draw.color(C2); $Fill.circle(ox, oy, eye); $Draw.color(C3); $Fill.circle(ox, oy, eye * 0.5);
    for(let i = 0; i < 8; i++){ let a = r + 180 + (i - 3.5) * 24 + $Mathf.sin(t, 9, 5); $Draw.color(i % 2 ? GOLD : C2); Drawf.tri(ox + $Angles.trnsx(a, 11), oy + $Angles.trnsy(a, 11), 6 * pw, (22 + 18 * s.h + 12 * $Math.abs($Math.sin(t * 0.1 + i * 1.7))) * pw, a); }
    [-1, 1].forEach($c9(s, pw, t, r));
    if(b.owner != null && !$Vars.headless && $Vars.player.unit() == b.owner) gauge(s.h, C2, s.h > 0.75 ? 5 : 3); $Draw.reset();
}
function gauge(f, c, st){ let x = X(-70, 0), y = Y(-70, 0); $Draw.color(BLACK, 0.55); $Lines.stroke(st + 3); $Lines.circle(x, y, 34); $Draw.color(c); $Lines.stroke(st); $Lines.arc(x, y, 34, f, 90); }       // the pilot's ring: charge, then heat

// v18.0: the dark round the edge of the screen: comes with the charge, stays until the beam is gone
const DARK = {want: 0, k: 0}, nearView = u => { let c = $Core.camera, d = $Mathf.dst(u.x, u.y, c.position.x, c.position.y); return 1 - sm(d, FAR + c.width / 2, FAR * 1.6 + c.width); };
function vignette(){
    DARK.k = $Mathf.lerpDelta(DARK.k, DARK.want, DARK.want > DARK.k ? 0.12 : 0.05); DARK.want = 0; if(DARK.k < 0.01) return; let c = $Core.camera, x = c.position.x, y = c.position.y, w = c.width / 2 + 4, h = c.height / 2 + 4, a = DARK.k, n = 28;
    $Draw.z($Layer.bullet - 0.5); $Draw.color(BLACK, 0.34 * a); $Fill.rect(x, y, w * 2, h * 2); let f0 = $Color.toFloatBits(BLACK.r, BLACK.g, BLACK.b, 0), f1 = $Color.toFloatBits(BLACK.r, BLACK.g, BLACK.b, 0.45 * a), f2 = $Color.toFloatBits(BLACK.r, BLACK.g, BLACK.b, 0.92 * a);
    for(let i = 0; i < n; i++){ let p = i / n * 6.28318, q = (i + 1) / n * 6.28318, cp = $Math.cos(p), sp = $Math.sin(p), cq = $Math.cos(q), sq = $Math.sin(q), R = $c10(x, cp, w, y, sp, h, cq, sq); R(0.5, f0, 0.95, f1); R(0.95, f1, 1.45, f2); }
    $Draw.color();
}

// ------------------------------------------------------------------------------------------------ 12 seconds of charge, c = 0 .. 1
function muzzle(u){ let r = u.rotation - 90; ox = u.x + $Angles.trnsx(r, 0, 57); oy = u.y + $Angles.trnsy(r, 0, 57); dx = $Mathf.cosDeg(u.rotation); dy = $Mathf.sinDeg(u.rotation); }
function charge(u, c){
    let t = $Time.time, r = u.rotation, fall = 1 - sm(c, 0.955, 0.985), big = Interp.pow2In.apply(cl(c / 0.95, 0, 1)); muzzle(u); camera(); tones(0); let od = MOUTH + 16 + 40 * big, X0 = X(od, 0), Y0 = Y(od, 0), rad = (7 + 50 * big) * (0.12 + 0.88 * fall);
    DARK.want = $Math.max(DARK.want, sm(c, 0.3, 0.93) * nearView(u)); $Draw.z($Layer.effect);     // night falls
    // lights run up both rails, one after another, then all of them pulse
    for(let i = 0; i < 12; i++){ let on = sm(c, i * 0.03, i * 0.03 + 0.05); if(on <= 0) continue; let d = -92 + i * 14.5, g = on * (0.55 + 0.45 * $Math.sin(t * (0.1 + 0.25 * c) - i * 0.7)); [-1, 1].forEach($c11(d, on, r, g)); }
    // light and dust stream in from ever further out, winding up
    let n = $Math.round(16 + 70 * c); for(let i = 0; i < n; i++){ let f = (t * (0.006 + 0.014 * c) + i * 0.6180339) % 1, R = (110 + 520 * c) * (0.5 + (i * 37 % 50) / 100) * $Math.pow(1 - f, 1.4) * fall + rad, a = i * 83.7 + f * (150 + 160 * c), k = $Math.min(1, f * 5) * (0.4 + 0.6 * f), x = X0 + $Angles.trnsx(a, R), y = Y0 + $Angles.trnsy(a, R); if(fall < 0.05) break; $Draw.color(i % 4 == 0 ? GOLD : i % 4 == 1 ? G3 : G2, k * fall); Drawf.tri(x, y, (4 + 5 * c) * k, (18 + 50 * c) * k, a + 28); Drawf.tri(x, y, (4 + 5 * c) * k, 9 * k, a + 208); }
    // five rings line up along the barrel and shrink onto the line of fire
    for(let i = 0; i < 5; i++){ let q = sm(c, 0.2 + i * 0.12, 0.3 + i * 0.12); if(q <= 0 || fall <= 0.02) continue; let d = 175 + i * 78, R = (150 - 75 * q - 12 * i + 36 * i * (1 - q)) * (0.25 + 0.75 * fall) * (1 + 0.04 * $Math.sin(t * 0.2 + i)), th = 0.32, px = 0, py = 0; $Draw.color(i % 2 ? GOLD : G2, q); $Lines.stroke(2.2 + 2.6 * q); for(let j = 0; j <= 24; j++){ let a = j / 24 * 6.2832, x = X(d + $Math.cos(a) * R * th, $Math.sin(a) * R), y = Y(d + $Math.cos(a) * R * th, $Math.sin(a) * R); if(j > 0) $Lines.line(px, py, x, y, false); px = x; py = y; }
        $Draw.color(G3, q); for(let j = 0; j < 6; j++){ let a = j * 1.0472 + t * (i % 2 ? -0.03 : 0.03) * (1 + 2 * c); $Fill.poly(X(d + $Math.cos(a) * R * th, $Math.sin(a) * R), Y(d + $Math.cos(a) * R * th, $Math.sin(a) * R), 4, 7 * q, r + j * 15); } }
    // the line of fire
    let ln = sm(c, 0.4, 0.8); if(ln > 0){ $Draw.color(G2, 0.5 * ln * fall + 0.1); $Lines.stroke(1.5 + 2.5 * ln); let far = LEN * ln; for(let d = od + 40 + (t * 5) % 60; d < far; d += 60) if(seen(d)) $Lines.line(X(d, 0), Y(d, 0), X($Math.min(far, d + 34), 0), Y($Math.min(far, d + 34), 0), false); }
    // the orb: a bright skin round a dark heart, arcs to both rails
    if(c > 0.12){ let q = $Math.floor(t / 3); if(fall > 0.1) for(let i = 0; i < 2 + 7 * c; i++){ let a = r + $Mathf.randomSeed(q * 13 + i, 0, 360), g = i % 2 ? 1 : -1; $Draw.color(i % 3 ? G3 : GOLD); if(i < 4) bolt(X(MOUTH - 10 - i * 14, g * 16), Y(MOUTH - 10 - i * 14, g * 16), X0, Y0, 9 + 8 * c, 2.5 + 2 * c, q * 7 + i); else bolt(X0 + $Angles.trnsx(a, rad), Y0 + $Angles.trnsy(a, rad), X0 + $Angles.trnsx(a, rad * 2.4 + 20), Y0 + $Angles.trnsy(a, rad * 2.4 + 20), 12, 3, q * 7 + i); }
        $Draw.blend(Blending.additive); $Draw.color(G1, 0.22); $Fill.circle(X0, Y0, rad * 2.1); $Draw.blend(); $Draw.color(GM); $Fill.circle(X0, Y0, rad * (1.08 + 0.05 * $Math.sin(t * 0.5))); $Draw.color(G2); $Fill.circle(X0, Y0, rad * 0.93); $Draw.color(G3); $Fill.circle(X0, Y0, rad * 0.78); $Draw.color(G0); $Fill.circle(X0, Y0, rad * 0.6 * sm(c, 0.3, 0.7)); $Draw.color(BLACK); $Fill.circle(X0, Y0, rad * 0.5 * sm(c, 0.4, 0.8));
        for(let i = 0; i < 3; i++){ let f = 1 - ((t * 0.02 * (1 + c) + i / 3) % 1); $Draw.color(G2, (1 - f) * fall); $Lines.stroke(3); $Lines.circle(X0, Y0, rad + f * (60 + 160 * c)); } Drawf.light(X0, Y0, rad * 9, G2, 0.85); }
    if(!$Vars.headless && $Vars.player.unit() == u) gauge(c, G2, 3); $Draw.reset();
}
const muzzleFlash = new $Effect(46, 2400, cons(e => { let f = e.finpow(); $Draw.color($Color.white, G2, e.fin()); $Draw.alpha(e.fout()); $Fill.circle(e.x, e.y, 40 + 210 * f); $Draw.alpha(1); for(let i = 0; i < 18; i++){ let a = e.rotation + (i - 8.5) * 17; $Draw.color(i % 3 ? G2 : GOLD); Drawf.tri(e.x, e.y, 26 * e.fout(), (260 + 170 * ((i * 7) % 5) / 4) * (0.4 + 0.6 * f), a); } $Draw.color(G3); $Lines.stroke(12 * e.fout()); $Lines.circle(e.x, e.y, 30 + 420 * f); Drawf.light(e.x, e.y, 900, G2, e.fout()); $Draw.color(); }));

// ------------------------------------------------------------------------------------------------ the bullet
const BT = extend(ContinuousLaserBulletType, {
    draw(b){ $t1(b); },
    update(b){
        let s = stOf(b), dt = $Time.delta, u = b.owner; s.last = b.time;
        if(s.t == 0){ stats.fired++; if(!$Vars.headless){ let a = b.rotation(), x = b.x + $Angles.trnsx(a, MOUTH + 20), y = b.y + $Angles.trnsy(a, MOUTH + 20); muzzleFlash.at(x, y, a); DE.wave(x, y, 620, 16); $Effect.shake(38, 50, x, y); kit.big($Sounds.shootCorvus, 2200).at(x, y, 0.5, 2.4); kit.big($Sounds.explosionTitan, 2200).at(x, y, 0.55, 1.6); LOOPS.push({b: b, s: s, L: [{snd: $Sounds.beamMeltdown, p0: 0.5, p1: 1.02, v0: 0.75, v1: 1.35, id: -1}, {snd: $Sounds.beamLustre, p0: 0.55, p1: 1.35, v0: 0, v1: 1.15, id: -1}], v: 0}); } }
        s.t += dt; s.h = cl(s.t / OVER, 0, 1); s.ring = (s.ring || 0) + dt * (9 + 13 * s.h); if(s.path == null) s.path = trace(b, reach(s.h));
        let m = u instanceof Unit && !u.dead ? mountOf(u) : null;
        if(m != null && !s.out){ let ai = !u.isPlayer(); s.off = m.shoot && !(ai && s.t > s.quit) ? 0 : s.off + dt; if(s.h >= 1){ s.out = true; b.time = b.lifetime - 5; BUSY[u.id] = HOTLOAD; s.boom = true; overheat(u, b); }else if(s.off > 40 && s.t > MINFIRE) s.out = true; if(s.out && !s.boom) b.time = b.lifetime - FADE; else if(!s.out) b.time = $Math.min(b.time, b.lifetime - FADE - 5); u.apply($StatusEffects.slow, 30); }
        if(m == null && !s.out){ s.out = true; b.time = $Math.max(b.time, b.lifetime - FADE); }
        this.super$update(b); if(!$Vars.headless && $Mathf.chanceDelta(0.2 + 0.5 * s.h)) $Effect.shake(3 + 7 * s.h, 6, b.x, b.y);
    },
    currentLength(b){ return reach(stOf(b).h); },
    applyDamage(b){
        let s = stOf(b), hw0 = W * (1 + 0.9 * s.h), wide = $c12(hw0, s), P = trace(b, reach(s.h)), base = s.base, self = this; s.path = P; let mult = 1 + 3 * s.h * s.h;
        P.forEach($c13(wide, b, base, mult, P, self));
        b.damage = base;
    }
});
BT.damage = 9000; BT.pierceArmor = true; BT.length = LEN; BT.width = W; BT.lifetime = OVER + FADE + 400; BT.fadeTime = FADE; BT.damageInterval = 5; BT.healPercent = 2.5; BT.collidesTeam = true; BT.laserAbsorb = false; BT.pierceCap = -1; BT.shake = 0; BT.drawSize = FAR * 2.2; BT.layer = $Layer.effect; BT.incendChance = 0; BT.buildingDamageMultiplier = 0.6; BT.lightColor = G2; BT.hitColor = G2; BT.status = $StatusEffects.electrified; BT.statusDuration = 60; BT.knockback = 0;
BT.hitEffect = new $Effect(18, e => { $Draw.color(G3, G2, e.fin()); $Lines.stroke(2.4 * e.fout()); $Angles.randLenVectors(e.id, 5, 8 + 34 * e.finpow(), new Floatc2({get: $c14(e)})); });
BT.chargeEffect = $Fx.none; if(!$Vars.headless) kit.sound("genesis-charge");       // loaded now: a sound that is asked for the first time stays silent
 let W0 = null, TY = null;
function mountOf(u){ for(let i = 0; i < u.mounts.length; i++) if(u.mounts[i].weapon == W0) return u.mounts[i]; return null; }

// ------------------------------------------------------------------------------------------------ overheat: the blast, the push, the stumble
const green = new $Effect(80, 2600, cons(e => { let f = e.finpow(); $Draw.color(G3, G1, e.fin()); $Lines.stroke(26 * e.fout()); $Lines.circle(e.x, e.y, 60 + 620 * f); $Lines.stroke(9 * e.fout()); $Lines.circle(e.x, e.y, 30 + 860 * f); $Draw.color(G2, GOLD, e.fin()); $Angles.randLenVectors(e.id, 46, 90 + 560 * f, new Floatc2({get: $c15(e)})); $Draw.color(); }));
function overheat(u, b){
    stats.over++; let a = b.rotation(), x = b.x + $Angles.trnsx(a, MOUTH - 14), y = b.y + $Angles.trnsy(a, MOUTH - 14);
    if(!$Vars.headless){ DE.flash.at(x, y, 420); green.at(x, y); DE.ball.at(x, y, 340); for(let i = 0; i < 9; i++){ let k = i * 40 + $Mathf.range(12), r = 110 + $Math.random() * 90, q = 130 + $Math.random() * 90; $Time.run(4 + i * 3, $c16(x, k, r, y, q)); } $Time.run(8, $c17(x, y)); $Time.run(26, $c18(x, y)); DE.wave(x, y, 1300, 34); $Effect.shake(70, 110, x, y); $Effect.scorch(x, y, 9); kit.big($Sounds.explosionReactor2, 3200).at(x, y, 0.62, 3); kit.big($Sounds.explosionReactor, 3200).at(x, y, 0.5, 2.2); $Time.run(14, $c19(x, y)); }
    if(!$Vars.net.client()){ Damage.damage(u.team, x, y, 340, 60000, true, true); u.health = $Math.max(u.maxHealth * 0.02, u.health - u.maxHealth * 0.08); }
    stagger(u, a + 180, 8.2, STUN);
}
/** thrown towards ang; the legs then have to win the balance back by themselves */
function stagger(u, ang, v, T){
    let L = u.legs, n = L.length, F = []; for(let i = 0; i < n; i++){ let l = L[i]; F.push({x: l.base.x, y: l.base.y, x0: 0, y0: 0, x1: 0, y1: 0, jx: l.joint.x, jy: l.joint.y, t: -1, T: 1, z: 0}); }
    u.apply($StatusEffects.disarmed, T); u.apply($StatusEffects.electrified, 60); STAG[u.id] = {u: u, vx: $Angles.trnsx(ang, v), vy: $Angles.trnsy(ang, v), rot: u.rotation, r0: u.rotation, br: u.baseRotation, w: ($Math.random() < 0.5 ? -1 : 1) * 2.1, t: 0, T: T, F: F, legs: true, calm: 0, maxErr: 0, steps: 0, sx: u.x, sy: u.y};
}
function balance(s, dt){
    let u = s.u, t = u.type, len = t.legLength, n = s.F.length, spd = $Math.sqrt(s.vx * s.vx + s.vy * s.vy), air = 0, sxx = 0, syy = 0, k = 0; s.t += dt;
    // the body: only feet on the ground can hold it. It is pulled to the middle of them, and carried on by its own speed
    s.F.forEach(f => { if(f.t >= 0){ air++; return; } sxx += f.x; syy += f.y; k++; }); let grip = k / n; if(k > 0){ s.vx += ((sxx / k - u.x) * 0.0042 - s.vx * 0.036) * grip * dt; s.vy += ((syy / k - u.y) * 0.0042 - s.vy * 0.036) * grip * dt; }
    s.w += (-(s.rot - s.r0) * 0.011 - s.w * 0.055) * dt; s.rot += s.w * dt; u.vel.setZero(); u.move(s.vx * dt, s.vy * dt); hold(s);
    // the feet: the worst placed one goes first, thrown to where its hip will be when it lands
    let worst = null, wi = -1, we = 0, panic = cl(spd / 5, 0, 1);
    s.F.forEach((f, i) => { u.legOffset(v1, i); let hx = u.x + v1.x, hy = u.y + v1.y, a = u.legAngle(i), R = len * t.legLengthScl * (0.86 + 0.1 * panic), rx = hx + $Angles.trnsx(a, R), ry = hy + $Angles.trnsy(a, R);
        if(f.t >= 0){ f.t += dt / f.T; let q = cl(f.t, 0, 1), e = q * q * (3 - 2 * q), lead = f.T * (1 - q); f.x1 += (rx + s.vx * (lead + 9) + f.ox - f.x1) * 0.2; f.y1 += (ry + s.vy * (lead + 9) + f.oy - f.y1) * 0.2; f.x = f.x0 + (f.x1 - f.x0) * e; f.y = f.y0 + (f.y1 - f.y0) * e; f.z = $Math.sin(q * $Math.PI); if(f.t >= 1){ f.t = -1; f.z = 0; land(u, f, 1); } }
        else{ let ex = f.x - hx, ey = f.y - hy, d = $Math.sqrt(ex * ex + ey * ey), mx = len * 1.12; if(d > mx){ f.x = hx + ex / d * mx; f.y = hy + ey / d * mx; if($Mathf.chanceDelta(0.25)) land(u, f, 0); }       // overstretched: the foot is torn along and scrapes
            let err = $Mathf.dst(f.x, f.y, rx + s.vx * 6, ry + s.vy * 6), l = s.F[(i + n - 1) % n], r = s.F[(i + 1) % n], free = panic > 0.55 || (l.t < 0 && r.t < 0); s.maxErr = $Math.max(s.maxErr, err); if(free && err > we){ we = err; worst = f; wi = i; } }
        let ex = f.x - hx, ey = f.y - hy, d = $Math.max(1, $Math.sqrt(ex * ex + ey * ey)), h = $Math.sqrt($Math.max(0, len * len / 4 - d * d / 4)) * 0.8 + 14 * f.z, side = ex * (f.jy - hy) - ey * (f.jx - hx) >= 0 ? 1 : -1, jx = hx + ex / 2 - ey / d * h * side, jy = hy + ey / 2 + ex / d * h * side, q = $Math.min(1, 0.35 * dt); f.jx += (jx - f.jx) * q; f.jy += (jy - f.jy) * q; });
    if(worst != null && air < (panic > 0.55 ? n / 2 : 3) && we > len * (0.2 - 0.09 * panic) + (s.t > 150 ? 0 : -10)){ let f = worst; f.t = 0; f.T = 21 - 11 * panic; f.x0 = f.x1 = f.x; f.y0 = f.y1 = f.y; f.ox = $Mathf.range(len * 0.1) * (0.3 + panic); f.oy = $Mathf.range(len * 0.1) * (0.3 + panic); s.steps++; stats.steps++; }
    s.calm = spd < 0.16 && air == 0 && $Math.abs(s.w) < 0.05 && s.t > 60 ? s.calm + dt : 0; if(s.calm > 20 || s.t > 420) s.legs = false;
}
function land(u, f, k){ if($Vars.headless) return; let q = $Vars.world.tileWorld(f.x, f.y), c = q == null ? $Color.gray : q.getFloorColor(); $Fx.unitLandSmall.at(f.x, f.y, u.type.rippleScale * (0.6 + 0.6 * k), c); if(k > 0){ u.type.stepSound.at(f.x, f.y, u.type.stepSoundPitch * $Mathf.random(0.85, 1.1), u.type.stepSoundVolume * 1.4); $Effect.shake(6, 7, f.x, f.y); } }
function hold(s){       // the controls are dead, and the game's own stepping is painted over
    let u = s.u; u.rotation = s.rot; u.baseRotation = s.br + (s.rot - s.r0); if(!s.legs) return; let L = u.legs; for(let i = 0; i < s.F.length && i < L.length; i++){ let f = s.F[i], l = L[i]; l.base.set(f.x, f.y); l.joint.set(f.jx, f.jy); l.moving = f.t >= 0; l.stage = f.t >= 0 ? cl(f.t, 0, 1) : 0; }
}

// ------------------------------------------------------------------------------------------------ slag through whatever survived it
function scar(u, a, off, hw){       // kept in the unit's own frame, so that it turns with it
    let l = SCARS[u.id], h = u.hitSize, now = $Time.time; if(l == null || l.u != u) l = SCARS[u.id] = {u: u, L: []}; let la = a - (u.rotation - 90), o = cl(-off, -h * 0.42, h * 0.42), q = l.L[l.L.length - 1], w = $Math.min(hw * 0.42, h * 0.13 + 1.5);
    if(q == null || now - q.at > 50){ q = {a: la, o: o, w: w, s: $Math.random() * 99, t: SCAR, at: now}; l.L.push(q); stats.scars++; if(l.L.length > 3) l.L.shift(); }else{ q.a = la; q.o = o; q.w = $Math.max(q.w, w); q.t = SCAR; } q.at = now;
}
let VB = null; const N = 22, CE = new $Color(), CS = new $Color();
function strip(u, q, w, c, mix, al){       // a wavy band cut out of the unit's own sprite: only where it has a hull
    let R = u.type.region, W1 = R.width * R.scl(), H1 = R.height * R.scl(), D = $Math.sqrt(W1 * W1 + H1 * H1) / 2, r = u.rotation - 90, rc = $Mathf.cosDeg(r), rs = $Mathf.sinDeg(r), ca = $Mathf.cosDeg(q.a), sa = $Mathf.sinDeg(q.a), mu = (R.u + R.u2) / 2, mv = (R.v + R.v2) / 2, du = (R.u2 - R.u) / W1, dv = (R.v2 - R.v) / H1, white = $Color.toFloatBits(1, 1, 1, al), mx = $Color.toFloatBits(c.r, c.g, c.b, mix);
    if(VB == null) VB = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24);
    let pt = $c20(D, w, q, ca, sa), put = $c21(u, rc, rs, white, mu, du, mv, dv, mx), inn = $c22(W1, H1);
    let a = pt(0, -1), b = pt(0, 1); for(let i = 1; i <= N; i++){ let e = pt(i, -1), f = pt(i, 1); if(inn(a) && inn(b) && inn(e) && inn(f)){ put(0, a); put(1, b); put(2, f); put(3, e); $Draw.vert(R.texture, VB, 0, 24); } a = e; b = f; }
}
function drawScars(){
    let c = $Core.camera.position, hw = $Core.camera.width / 2, hh = $Core.camera.height / 2; for(let id in SCARS){ let l = SCARS[id], u = l.u; if(!u.isAdded() || u.dead || !u.type.region.found() || $Math.abs(u.x - c.x) > hw + u.hitSize * 2 || $Math.abs(u.y - c.y) > hh + u.hitSize * 2 || u.inFogTo($Vars.player.team())) continue;
        $Draw.z((u.isFlying() ? (u.type.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit) : u.type.groundLayer) + cl(u.type.hitSize / 4000, 0, 0.01) + 0.0004);
        l.L.forEach($c23(u)); }
    $Draw.reset();
}

// ------------------------------------------------------------------------------------------------ sound: louder and higher with the heat, heard along the whole beam
function near(s){ let c = $Core.camera.position, best = 1e9, P = s.path; if(P == null) return best; P.forEach(p => { let a = $Mathf.cosDeg(p.a), q = $Mathf.sinDeg(p.a), d = cl((c.x - p.x) * a + (c.y - p.y) * q, 0, p.d1 - p.d0); best = $Math.min(best, $Mathf.dst(c.x, c.y, p.x + a * d, p.y + q * d)); }); return best; }
function loops(dt){
    for(let i = LOOPS.length - 1; i >= 0; i--){ let l = LOOPS[i], on = ST[l.b.id] == l.s && l.b.isAdded() && !l.s.out && $Vars.state.isGame(); l.v = cl(l.v + (on ? 0.05 : -0.06) * dt, 0, 1); let far = near(l.s), g = cl(1.25 - far / 900, 0, 1), h = l.s.h;
        l.L.forEach($c24(l, g, h, on));
        if(!on && l.v <= 0) LOOPS.splice(i, 1); }
}
function hush(){ LOOPS.forEach($f25); LOOPS = []; for(let i in CHG) if(CHG[i].snd >= 0) $Core.audio.stop(CHG[i].snd); CHG = {}; }
const reset = () => { hush(); ST = {}; SCARS = {}; STAG = {}; BUSY = {}; };
Events.on($EventType.WorldLoadBeginEvent, reset); Events.on($EventType.ResetEvent, reset);
let bad = 0, clean = 0; const safe = (n, f) => $c26(f, n);
Waking.run($Trigger.update, safe("update", () => {
    if(!$Vars.state.isGame()) return; let dt = $Vars.state.isPaused() ? 0 : $Time.delta; if(!$Vars.headless) loops($Math.max(dt, $Vars.state.isPaused() ? 1 : 0)); if(dt == 0 || TY == null) return;
    vis.ofType(TY, $c27(dt));
    for(let id in CHG){ let g = CHG[id]; if(g.u.dead || !g.u.isAdded()){ if(g.snd >= 0) $Core.audio.stop(g.snd); delete CHG[id]; } }
    for(let id in STAG){ let s = STAG[id]; if(s.u.dead || !s.u.isAdded() || s.t > s.T && !s.legs){ delete STAG[id]; continue; } if(s.legs) balance(s, $Math.min(dt, 3)); else{ s.t += dt; s.u.vel.setZero(); hold(s); } if(!$Vars.headless && $Mathf.chanceDelta(0.3)){ let r = s.u.rotation - 90; $Fx.fallSmoke.at(s.u.x + $Angles.trnsx(r, $Mathf.range(26), 90 + $Mathf.range(40)), s.u.y + $Angles.trnsy(r, $Mathf.range(26), 90 + $Mathf.range(40))); if($Mathf.chance(0.25)) $Fx.reactorsmoke.at(s.u.x + $Angles.trnsx(r, $Mathf.range(20), 120), s.u.y + $Angles.trnsy(r, $Mathf.range(20), 120)); } }
    for(let id in SCARS){ let l = SCARS[id]; if(l.u.dead || !l.u.isAdded()){ delete SCARS[id]; continue; } for(let i = l.L.length - 1; i >= 0; i--) if((l.L[i].t -= dt) <= 0) l.L.splice(i, 1); if(l.L.length == 0) delete SCARS[id]; }
    if((clean += dt) > 120){ clean = 0; for(let id in ST) if(!ST[id].b.isAdded() || ST[id].b.type != BT) delete ST[id]; }
}));
Waking.run($Trigger.preDraw, safe("legs", () => { for(let id in STAG) hold(STAG[id]); }));
Waking.run($Trigger.draw, safe("draw", () => { if($Vars.headless) return; vignette(); drawScars(); if(TY != null) vis.ofType(TY, $f28); }));
Events.on($EventType.ContentInitEvent, () => { TY = $Vars.content.unit(GEN); TY.weapons.each(cons($f29)); if(W0 == null) $Log.err("[Synapse] Genesis has no spine beam"); vis.track && vis.track(TY); });
module.exports = {bullet: BT, weapon: () => W0, LEN: LEN, OVER: OVER, CHARGE: CHARGE, stats: stats, state: stOf, stag: () => STAG, scars: () => SCARS, stagger: stagger, mountOf: mountOf, loops: () => LOOPS, errors: () => bad};
function $t1(b){ try{ $b1(b); }catch(e){ $Draw.blend(); $Draw.reset(); if(stats.err == null){ stats.err = "" + e; $Log.err("[Synapse] genesis beam: " + e); } } }
function $b1(b){ beam(b); }
function $t2(f, n){ try{ $b2(f, n); }catch(e){ $Draw.reset(); if(bad++ < 4) $Log.err("[Synapse] genesis " + n + ": " + e); } }
function $b2(f, n){ f(); }
function $c3(out){ return o => { if(o.circle || o.w == null || o.w.h < BIGSHIELD || o.u.dead) return; out.push({x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, a: o.w.a, team: o.team, u: o.u}); }; }
function $c4(b, out){ return u => { if(u.team == b.team || u.abilities.length == 0) return; let ab = u.abilities; for(let i = 0; i < ab.length; i++){ let q = ab[i]; if(!(q instanceof ShieldArcAbility) || q.data <= 0 || (q.whenShooting && !u.isShooting)) continue; let h = q.radius * $Math.sin($Math.min(90, q.angle / 2) * $Math.PI / 180); if(h < BIGSHIELD) continue;
        let a = u.rotation + q.angleOffset, r = u.rotation - 90, x = u.x + $Angles.trnsx(r, q.x, q.y) + $Angles.trnsx(a, q.radius * 0.9), y = u.y + $Angles.trnsy(r, q.x, q.y) + $Angles.trnsy(a, q.radius * 0.9); out.push({x1: x + $Angles.trnsx(a + 90, h), y1: y + $Angles.trnsy(a + 90, h), x2: x - $Angles.trnsx(a + 90, h), y2: y - $Angles.trnsy(a + 90, h), a: a, team: u.team, u: u}); } }; }
function $c5(k, pw, wob){ return d => WW * k * pw * grow(d) * (1 + wob * $Mathf.sin($Time.time * (0.55 + 0.5 * HT) - d * 0.045, 1, 1)); }
function $c6(end, stop, tip){ return d => !end || d < stop ? 1 : $Math.sqrt($Math.max(0, 1 - $Math.pow((d - stop) / tip, 2))); }
function $c7(L, s, pw, t){ return (p, i) => {
        place(p); let end = i == L - 1, d0 = p.d0, d1 = p.d1, dl = end ? d1 - 60 : d1;
        $Draw.blend(Blending.additive); $Draw.color(C1); $Draw.alpha(0.09 + 0.05 * s.h); shell(2.5 + s.h * 0.5, d0, d1, pw, 0.05, end); $Draw.alpha(0.13); shell(1.75, d0, d1, pw, 0.07, end); $Draw.blend(); strands(d0, dl, pw, false);
        $Draw.color(C0); $Draw.alpha(0.9); shell(1.1, d0, d1, pw, 0.05 + 0.06 * s.h, end); $Draw.color(C1); shell(0.92, d0, d1, pw, 0.06, end); $Draw.color(CM); shell(0.66, d0, d1, pw, 0.08, end); $Draw.color(C2); shell(0.4, d0, d1, pw, 0.1, end); $Draw.color(C3); shell(0.17 + 0.09 * s.h, d0, d1, pw, 0.16, end); strands(d0, dl, pw, true);
        // rings that race outwards: ellipses across the beam, closer and faster with the heat
        let gap = 150 - 70 * s.h, r0 = $Math.max(d0, OPEN - 60), ph = (s.ring || 0) % gap; for(let d = $Math.ceil((r0 - ph) / gap) * gap + ph; d < dl - 30; d += gap){ if(!seen(d)) continue; let k = $Math.min(1, (dl - 30 - d) / 120), R = WW * (1.75 + 0.15 * $Math.sin(d * 0.013)) * pw * grow(d), th = R * 0.3; $Draw.color(C3); $Lines.stroke((3.2 + 1.6 * s.h) * k * pw); let px = 0, py = 0; for(let j = 0; j <= 16; j++){ let a = j / 16 * $Math.PI * 2, u = d + $Math.cos(a) * th, q = $Math.sin(a) * R, x = X(u, q), y = Y(u, q); if(j > 0 && !($Math.cos(a - 0.2) < 0 && $Math.abs(q) < WW * grow(d) * 0.9 * pw)) $Lines.line(px, py, x, y, false); px = x; py = y; } }
        // splinters of light along the skin, and arcs that jump off it
        let n = $Math.round(26 + 120 * s.h); for(let j = 0; j < n; j++){ let f = ((t * (0.022 + 0.02 * s.h) + j * 0.381) % 1), d = OPEN + ((j * 173.3 + t * (12 + 14 * s.h)) % (reach(s.h) - OPEN - 60)); if(d < d0 || d > dl || !seen(d)) continue; let q = (j % 2 ? 1 : -1) * WW * grow(d) * (0.9 + f * (1.1 + s.h)) * pw, z = 1 + s.h; $Draw.color(j % 5 == 0 ? GOLD : C2); Drawf.tri(X(d, q), Y(d, q), 5 * z * (1 - f) * pw, 30 * z * (1 - f), p.a); Drawf.tri(X(d, q), Y(d, q), 5 * z * (1 - f) * pw, 12 * z * (1 - f), p.a + 180); }
        if(s.h > 0.2){ let m = $Math.round(16 * s.h), q = $Math.floor(t / 3); for(let j = 0; j < m; j++){ let sd = q * 17 + j * 101, d = OPEN + $Mathf.randomSeed(sd, 0, reach(s.h) - OPEN - 160), g = j % 2 ? 1 : -1; if(d < d0 || d > dl || !seen(d)) continue; let o = $Mathf.randomSeed(sd + 5, 40, 150) * (0.5 + s.h); $Draw.color(j % 3 ? C3 : GOLD); bolt(X(d, g * WW * grow(d) * 0.8), Y(d, g * WW * grow(d) * 0.8), X(d + $Mathf.randomSeed(sd + 9, 20, 140), g * (WW * grow(d) + o)), Y(d + $Mathf.randomSeed(sd + 9, 20, 140), g * (WW * grow(d) + o)), 14, 3.4, sd); } }
        if(i > 0) flower(p.x, p.y, WW * 2.3, pw, 12);        // the shield it bounced off
        Drawf.light(p.x, p.y, X(d1, 0), Y(d1, 0), (260 + 200 * s.h) * pw, C2, 0.75);
    }; }
function $c8(r){ return q => { for(let i = 0; i < 3; i++) $Fill.poly(X(24 + i * 26, q * 26), Y(24 + i * 26, q * 26), 8, 26 - i * 2, r); }; }
function $c9(s, pw, t, r){ return q => { for(let i = 0; i < 4 + $Math.round(s.h * 2); i++){ $Draw.color(i % 2 ? C3 : C2); let l = (150 - 22 * i) * (1 + 0.8 * s.h) * pw * (0.9 + $Mathf.absin(t + i * 9, 3, 0.16)); Drawf.tri(X(MOUTH + 6, q * 11 * pw), Y(MOUTH + 6, q * 11 * pw), (13 - 1.6 * i) * (1 + 0.5 * s.h) * pw, l, r + q * (26 + 17 * i)); } }; }
function $c10(x, cp, w, y, sp, h, cq, sq){ return (r0, c0, r1, c1) => $Fill.quad(x + cp * w * r0, y + sp * h * r0, c0, x + cq * w * r0, y + sq * h * r0, c0, x + cq * w * r1, y + sq * h * r1, c1, x + cp * w * r1, y + sp * h * r1, c1); }
function $c11(d, on, r, g){ return q => { let x = X(d, q * 15), y = Y(d, q * 15); $Draw.color(G2, 0.35 * on); $Fill.poly(x, y, 4, 9 * on, r); $Draw.color(G3, g); $Fill.poly(x, y, 4, 4.5 * on, r); }; }
function $c12(hw0, s){ return d => hw0 * flare(d, s.h) + 6; }
function $c13(wide, b, base, mult, P, self){ return p => { if(p.d1 - p.d0 < 1) return; let c = $Mathf.cosDeg(p.a), q = $Mathf.sinDeg(p.a), len = p.d1 - p.d0, ex = p.x + c * len, ey = p.y + q * len, hw = wide(p.d1), own = p.k == 0 || p.team == b.team; b.damage = base * mult * (own ? 1 : 0.5); if(p.k > 0) stats.bounce++;
            Units.nearbyEnemies(p.team, $Math.min(p.x, ex) - hw, $Math.min(p.y, ey) - hw, $Math.abs(ex - p.x) + hw * 2, $Math.abs(ey - p.y) + hw * 2, cons($c30(p, c, q, len, wide, b, P, self)));
            // buildings: lanes across the whole width
            let seenB = {}, n = $Math.ceil(hw / 14), dmg = b.damage * self.buildingDamageMultiplier; for(let j = -n; j <= n; j++) for(let d = p.k == 0 ? 40 : 0; d < len; d += 9){ let f = p.k == 0 && d < OPEN ? 0.3 + 0.7 * d / OPEN : 1, w = j / n * (wide(p.d0 + d) - 4) * f, t = $Vars.world.buildWorld(p.x + c * d - q * w, p.y + q * d + c * w); if(t == null || seenB[t.id] === 1) continue; seenB[t.id] = 1; if(t.team == p.team){ if(p.k == 0 && t.damaged()){ t.heal(t.maxHealth * self.healPercent / 100); if($Mathf.chance(0.2)) $Fx.healBlockFull.at(t.x, t.y, t.block.size, G2, t.block); } }else t.damage(p.team, dmg); }
        }; }
function $c14(e){ return (x, y) => { $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), e.fout() * 9 + 1); }; }
function $c15(e){ return (x, y) => { Drawf.tri(e.x + x, e.y + y, 15 * e.fout(), 95 * e.fout(), $Mathf.angle(x, y)); }; }
function $c16(x, k, r, y, q){ return () => DE.ball.at(x + $Angles.trnsx(k, r), y + $Angles.trnsy(k, r), q); }
function $c17(x, y){ return () => $Fx.impactReactorExplosion.at(x, y); }
function $c18(x, y){ return () => DE.ball.at(x, y, 260); }
function $c19(x, y){ return () => kit.big($Sounds.blockExplodeElectricBig, 2200).at(x, y, 0.6, 1.6); }
function $c20(D, w, q, ca, sa){ return (i, sd) => { let t = -D + 2 * D * i / N, k = w * (0.78 + 0.3 * $Math.sin(i * 1.9 + q.s) + 0.16 * $Math.sin(i * 4.3 + q.s * 2)), o = q.o + 0.35 * w * $Math.sin(i * 0.9 + q.s * 3) + sd * k; return [ca * t - sa * o, sa * t + ca * o]; }; }
function $c21(u, rc, rs, white, mu, du, mv, dv, mx){ return (j, p) => { let x = p[0], y = p[1], i = j * 6; VB[i] = u.x + x * rc - y * rs; VB[i + 1] = u.y + x * rs + y * rc; VB[i + 2] = white; VB[i + 3] = mu + x * du; VB[i + 4] = mv - y * dv; VB[i + 5] = mx; }; }
function $c22(W1, H1){ return p => $Math.abs(p[0]) <= W1 / 2 && $Math.abs(p[1]) <= H1 / 2; }
function $c23(u){ return q => { let k = q.t / SCAR, al = cl(q.t / 300, 0, 1), hot = sm(k, 0.25, 1), f = 1 + 0.05 * $Math.sin($Time.time * 0.1 + q.s); CE.set(0.1, 0.07, 0.07, 1); strip(u, q, q.w * 1.45, CE, 0.88, al); CS.set(0.24, 0.12, 0.1, 1).lerp(H1, sm(k, 0.12, 0.5)).lerp(H2, sm(k, 0.6, 0.95)); strip(u, q, q.w * f, CS, 0.95, al); if(k > 0.35){ CS.set(H2).lerp(H3, sm(k, 0.6, 1)); strip(u, q, q.w * 0.45 * (0.4 + 0.6 * hot) * f, CS, 1, sm(k, 0.35, 0.55)); } if(hot > 0.2){ let r = u.rotation - 90, x = -$Mathf.sinDeg(q.a + r) * q.o, y = $Mathf.cosDeg(q.a + r) * q.o; Drawf.light(u.x + x, u.y + y, u.hitSize * 1.4, H1, 0.5 * hot); } }; }
function $c24(l, g, h, on){ return q => { let vol = l.v * g * (q.v0 + (q.v1 - q.v0) * (q.v0 > 0 ? h : sm(h, 0.2, 0.95))) * (h > 0.85 ? 1 + 0.12 * $Math.sin($Time.time * 0.9) : 1), pit = q.p0 + (q.p1 - q.p0) * $Math.pow(h, 1.2); if(q.id < 0 && on) q.id = q.snd.loop(0.001, pit, 0); if(q.id >= 0){ $Core.audio.setPitch(q.id, pit); $Core.audio.set(q.id, 0, vol * $Core.settings.getInt("sfxvol") / 100); if(!on && l.v <= 0){ $Core.audio.stop(q.id); q.id = -1; } } }; }
function $f25(l){ return (l.L.forEach($f31)); }
function $c26(f, n){ return () => { $t2(f, n); }; }
function $c27(dt){ return u => { let m = mountOf(u); if(m == null) return; let g = CHG[u.id];
        if(!m.charging){ if(g != null) delete CHG[u.id]; if(m.bullet != null) BUSY[u.id] = BUSY[u.id] == HOTLOAD ? HOTLOAD : RELOAD; else if(BUSY[u.id] != null){ m.reload = BUSY[u.id]; delete BUSY[u.id]; } return; }
        if(g == null || g.u != u){ g = CHG[u.id] = {u: u, snd: -1, n: 0}; if(!$Vars.headless) g.snd = kit.big("genesis-charge", 2200).at(u.x, u.y, 1, 2.2); } m.reload = $Math.max(m.reload, 200); g.n -= dt; let c = m.charge; if(c > 0.35 && g.n <= 0 && !$Vars.headless){ g.n = 9; if(c < 0.955) $Effect.shake(1 + 9 * (c - 0.35), 10, u.x, u.y); if(c > 0.5 && c < 0.95) for(let i = 0; i < 3; i++){ let a = $Math.random() * 360, r = 180 + $Math.random() * 260, x = u.x + $Angles.trnsx(a, r), y = u.y + $Angles.trnsy(a, r), q = $Vars.world.tileWorld(x, y); if(q != null) $Fx.unitLandSmall.at(x, y, 1 + 2 * c, q.getFloorColor()); } } }; }
function $f28(u){ let m = mountOf(u); if(m != null && m.charging) charge(u, m.charge); }
function $f29(w){ if(String(w.name).indexOf("genesis-spine") >= 0){ w.bullet = BT; W0 = w; } }
function $c30(p, c, q, len, wide, b, P, self){ return u => { let px = u.x - p.x, py = u.y - p.y, d = px * c + py * q, o = py * c - px * q, h = u.hitSize / 2; if(d < -h || d > len + h || $Math.abs(o) > h + wide(p.d0 + d) || !u.hittable() || u == b.owner) return; if(p != P[P.length - 1] && d > len) return;
                self.hitEntity(b, u, u.health); self.hitEffect.at(u.x + q * o + $Mathf.range(h * 0.5), u.y - c * o + $Mathf.range(h * 0.5)); if(!u.dead){ u.apply($StatusEffects.melting, 240); scar(u, p.a, o, wide(p.d0 + d)); } }; }
function $f31(q){ if(q.id >= 0) $Core.audio.stop(q.id); }
})();
