// v18.0: what the Oblivion asks for. The Eye of God: the ground round its prey comes loose (a piece of the screen itself, cut into slipping bands), an eye opens above it, looks down
// and burns what it looks at. The Hand of God comes down on what lies beneath. v19.4 (wish: "in the style of the nameless deity"): both are photographs (god/, tools/god) that come at an angle out of
// portals of torn sky (godport.js); a black censor box follows the eye wherever it looks, always a moment late; its light is a river of stars. The hand moves like a stock picture somebody animated,
// twelve pictures a second, and has four ways: it crushes from above, punches as a fist, lets itself drop, or comes in low, scrapes along the ground and closes round its prey.
const $Color = Color, $Math = Math, $Layer = Layer, $Vars = Vars, $Units = Units, $Draw = Draw, $Mathf = Mathf, $Sounds = Sounds, $Effect = Effect, $Lines = Lines, $Angles = Angles, $Fill = Fill, $Damage = Damage, $Core = Core, $Time = Time, $EventType = EventType;
(function(){
const Waking = require("profiler").only(["oblivion"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), kit = require("kit"), RU = require("runes"), O2 = require("oblivion2"), GP = require("godport");
const GOLD = $Color.valueOf("ffc35c"), PALE = $Color.valueOf("fff6cc"), DEEP = $Color.valueOf("d06b33"), RED = $Color.valueOf("ff3a2a"), IV = $Color.valueOf("f8f4e8"), IVD = $Color.valueOf("a89a9c"), DARK = $Color.valueOf("2a1a20");
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), step = (t, a, b) => cl((t - a) / (b - a), 0, 1), sm = (t, a, b) => { let k = step(t, a, b); return k * k * (3 - 2 * k); };
const EYE = {cd: 60 * 25, range: 860, glitch: 110, open: 60, burn: 250, close: 46, dmg: 3400, r: 40}, HAND = {cd: 60 * 33, range: 760, dmg: 170000, r: 96}, GAP = 60 * 7;
const Z = $Layer.flyingUnit + 1.3; let U = {}, E = [], H = [], stats = {eyes: 0, hands: 0, burnt: 0, crushed: 0, kinds: {}}, bad = 0, OB = null;
const alive = t => t != null && t.isValid() && !t.dead, size = t => t instanceof Unit ? t.hitSize : t.block.size * 8, big = (s, x, y, p, v) => { if(!$Vars.headless) kit.big(s, 1500).at(x, y, p, v); };
/** the toughest thing in reach; buildings only when there is no unit */
function prey(u, range){ let b = null, bh = 0; $Units.nearbyEnemies(u.team, u.x, u.y, range, cons(e => { if(e.dead || e.type instanceof MissileUnitType || !e.hittable() || !e.targetable(u.team)) return; let h = e.health * (e.type == OB ? 0.6 : 1); if(h > bh){ bh = h; b = e; } })); return b != null ? b : $Units.closestTarget(u.team, u.x, u.y, range, boolf($f2), boolf($f3)); }

// ------------------------------------------------------------------------------------------------ the hand: photographs. 1 cm of it = CM units at size 1 (105 across the palm)
const CM = 12.35, PX = 28, HW = 532, HH = 632, HX = 298, HY = 425, AW = 252, AT = -7, WHITE = $Color.white; let QV = null;
// p-pictures: where the tips of the finger and of the thumb are, in cm from the palm (tools/god/frames.py prints it)
const TIPS = [[[-7.16, 8.74], [-7.30, 2.66]], [[-7.42, 8.05], [-7.25, 2.88]], [[-7.62, 7.31], [-7.20, 3.03]], [[-7.74, 6.54], [-7.14, 3.11]], [[-7.80, 5.74], [-7.08, 3.14]], [[-7.78, 4.94], [-7.02, 3.10]]];
/** one strip of a picture: from b to t (cm along the hand), l to r (cm across), v the picture's own coordinates; the two lower corners may be paler */
function strip(tex, x, y, c, s, u, side, l, r, b, t, v0, v1, colB, colT){
    if(QV == null) QV = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24); let P = [[l, b, 0, v0, colB], [r, b, 1, v0, colB], [r, t, 1, v1, colT], [l, t, 0, v1, colT]];
    for(let i = 0; i < 4; i++){ let q = P[i], px = q[0] * side * u, py = q[1] * u, k = i * 6; QV[k] = x + px * c - py * s; QV[k + 1] = y + px * s + py * c; QV[k + 2] = q[4]; QV[k + 3] = q[2]; QV[k + 4] = q[3]; QV[k + 5] = $Color.clearFloatBits; } $Draw.vert(tex, QV, 0, 24);
}
/** set: "t" from above, "s" from the side, "p" the pinch; f 0..1 open to closed. x, y the palm, rot where the fingers point, sc size, side 1 / -1 a right / left hand; reach: how far behind the palm (units) the arm may be seen (the
 *  door it comes out of), 0 = all of it; col the colour (black for a shadow) */
function limb(set, f, x, y, rot, sc, side, reach, col, al){
    let n = set == "p" ? 5 : 7, h = GP.pic(set + $Math.round(cl(f, 0, 1) * n)), a = GP.pic("arm-" + set); if(h == null || a == null) return; let u = sc * CM, r = rot - 90, c = $Mathf.cosDeg(r), s = $Mathf.sinDeg(r), D = reach > 0 ? -reach / u : -34, k = $Color.toFloatBits(col.r, col.g, col.b, al), k0 = $Color.toFloatBits(col.r, col.g, col.b, 0), FADE = 2.2;
    // cm along the arm to the picture's own v
    let bit = $c4(D, FADE, col, al, x, y, c, s, u, side, k);
    bit(a.t, -AW / 2 / PX, AW / 2 / PX, AT - 27, -7.36, 756, AT); bit(h.t, -HX / PX, (HW - HX) / PX, -7.38, HY / PX, HH, HY / PX);
}
/** what oblivion-dread.js holds the other one with: k 0..1 how far finger and thumb have closed; answers with the points of the two */
function pinch(x, y, rot, sc, k, al, dry){
    let q = cl(k, 0, 1) * 5, i = $Math.min(4, $Math.floor(q)), w = dry ? q - i : $Math.round(q) - i, u = sc * CM, r = rot - 90, c = $Mathf.cosDeg(r), s = $Mathf.sinDeg(r), at = $c5(i, w, u, x, c, s, y);
    if(!dry && al > 0) limb("p", k, x, y, rot, sc, 1, 0, WHITE, al); return [at(1), at(0)];
}

// ------------------------------------------------------------------------------------------------ asking
function think(u, dt){
    let s = U[u.id]; if(s == null || s.u != u) s = U[u.id] = {u: u, eye: 60 * 7, hand: 60 * 14, gap: 0}; s.eye -= dt; s.hand -= dt; s.gap -= dt; if(s.gap > 0 || O2.hidden[u.id] !== undefined) return;
    if(s.eye <= 0){ let t = prey(u, EYE.range); if(t == null) s.eye = 45; else{ eye(u, t); s.eye = EYE.cd * $Mathf.random(0.9, 1.15); s.gap = GAP; return; } }
    if(s.hand <= 0){ let t = prey(u, HAND.range); if(t == null) s.hand = 45; else{ smite(u, t); s.hand = HAND.cd * $Mathf.random(0.9, 1.15); s.gap = GAP; } }
}
function eye(u, t){ let k = cl(size(t) / 60, 0.9, 2.4); E.push({u: u, team: u.team, o: t, t: 0, x: t.x, y: t.y, bx: t.x, by: t.y, k: k, R: 150 * k + 40, seed: $Math.random() * 360, row: [], tick: 0, hit: 0, look: 0, side: $Math.random() < 0.5 ? 1 : -1, bt: 0, bxx: null, byy: 0}); GP.want(["eye-ball", "eye-iris"]); for(let i = 0; i < 7; i++) GP.want(["eye-lid" + i]); O2.state(u).glow = 1; stats.eyes++; big($Sounds.shockBullet, t.x, t.y, 0.45, 1.6); big($Sounds.chargeCorvus, t.x, t.y, 0.42, 1.4); }
// four ways of the hand: at = when it lands, hold = until when it stays, end = when it is gone; dmg and r as shares of HAND's; dist = how far away the door is (in palms)
const WAYS = {crush: {at: 104, hold: 166, end: 232, dmg: 1, r: 1, dist: 3.5, odds: 3}, fist: {at: 56, hold: 76, end: 122, dmg: 1.7, r: 0.8, dist: 3.4, odds: 3}, lazy: {at: 132, hold: 226, end: 306, dmg: 0.75, r: 1.1, dist: 3.3, odds: 2}, scrape: {at: 122, hold: 190, end: 250, dmg: 1.15, r: 0.7, dist: 4.1, odds: 3}};
function smite(u, t, way){
    if(way === undefined){ let q = $Math.random() * 11; for(let n in WAYS){ way = n; if((q -= WAYS[n].odds) < 0) break; } }
    let k = cl(size(t) / 58, 1.5, 4.6), side = $Math.random() < 0.5 ? 1 : -1, a = way == "scrape" ? (side > 0 ? -28 : 208) + $Mathf.range(12) : -90 - side * (28 + $Math.random() * 22);       // a: the way it points
    let set = way == "scrape" ? "s" : "t"; GP.want(["arm-" + set]); for(let i = 0; i < 8; i++) GP.want([set + i]); stats.kinds[way] = (stats.kinds[way] || 0) + 1;
    H.push({u: u, team: u.team, o: t, t: 0, x: t.x, y: t.y, k: k, seed: $Math.random() * 360, side: side, done: false, way: way, a: a, tick: 0, jx: 0, jr: 0, f: 0, ft: 0}); O2.state(u).glow = 1; stats.hands++; big($Sounds.chargeVela, t.x, t.y, 0.4, 1.5);
}

const TE = EYE.glitch + EYE.open, TB = TE + EYE.burn, TC = TB + EYE.close;
const spark = new $Effect(26, cons(e => { $Draw.color(PALE, DEEP, e.fin()); $Lines.stroke(2.2 * e.fout()); $Angles.randLenVectors(e.id, 6, 12 + 50 * e.finpow(), new Floatc2({get: $c6(e)})); }));
const crack = new $Effect(420, 900, cons(e => { let r = e.rotation; $Draw.color(DARK); $Draw.alpha(cl(e.fout() * 1.6, 0, 0.75)); let R = new Rand(e.id); for(let i = 0; i < 11; i++){ let a = i * 32.7 + R.random(20), x = e.x, y = e.y, w = r * 0.07; for(let k = 0; k < 5; k++){ let b = a + R.range(34), l = r * R.random(0.24, 0.4), nx = x + $Angles.trnsx(b, l), ny = y + $Angles.trnsy(b, l); $Lines.stroke(w * (1 - k / 5.5)); $Lines.line(x, y, nx, ny); x = nx; y = ny; } } })); crack.layer = $Layer.debris;
const slam = new $Effect(60, 1400, cons(e => { let r = e.rotation, q = e.finpow(); $Draw.color(PALE, GOLD, e.fin()); $Lines.stroke(20 * e.fout()); $Lines.circle(e.x, e.y, r * (0.6 + 2.0 * q)); $Lines.stroke(7 * e.fout()); $Lines.circle(e.x, e.y, r * (0.4 + 3.0 * q)); $Draw.alpha(e.fout()); RU.ring(e.x, e.y, r * (0.7 + 1.5 * q), 18, e.id * 20 + e.fin() * 40, r * 0.24 * e.fout(), e.id); if(e.fin() < 0.25){ $Draw.color($Color.white, 1 - e.fin() * 4); $Fill.circle(e.x, e.y, r * 1.5); } $Draw.color(); Drawf.light(e.x, e.y, r * 6, GOLD, e.fout()); })); slam.layer = $Layer.flyingUnit + 1.1;
function eyes(dt){
    let server = !$Vars.net.client();
    for(let i = E.length - 1; i >= 0; i--){ let e = E[i], o = e.t, ok = alive(e.o); e.t += dt; let at = $c7(o, e);
        if(ok){ let v = e.t < TE ? 0.12 : 0.028; e.x += (e.o.x - e.x) * v * dt; e.y += (e.o.y - e.y) * v * dt; } if(e.t < TE){ e.bx = e.x; e.by = e.y; }else{ let dx = e.x - e.bx, dy = e.y - e.by, d = $Math.sqrt(dx * dx + dy * dy), m = 2.6 * dt; if(d > m){ dx *= m / d; dy *= m / d; } e.bx += dx; e.by += dy; }
        if(at(EYE.glitch)) big($Sounds.wreckFallBig, e.x, e.y, 0.5, 1.5); if(at(TE)){ big($Sounds.shootCorvus, e.x, e.y, 0.55, 1.8); big($Sounds.beamMeltdown, e.x, e.y, 0.5, 1.4); $Effect.shake(14, 30, e.x, e.y); } if(o >= TE && o < TB && $Math.floor(o / 70) != $Math.floor(e.t / 70)) big($Sounds.beamMeltdown, e.x, e.y, 0.48 + $Math.random() * 0.06, 1);
        if(!$Vars.headless && (e.tick -= dt) <= 0){ e.tick = 2.5 + $Math.random() * 3.5; let f = shaky(e); for(let j = 0; j < 40; j++) e.row[j] = $Math.random() < 0.18 + 0.4 * f ? $Mathf.range(0.05 + 0.16 * f) : (e.row[j] || 0) * 0.4; if($Math.random() < 0.25) $Sounds.shockBullet.at(e.x, e.y, 0.35 + $Math.random(), 0.5 * f); }
        if(e.t >= TE && e.t < TB && (e.hit -= dt) <= 0){ e.hit = 5; stats.burnt++; let r = EYE.r * e.k; if(server){ $Damage.damage(e.team, e.bx, e.by, r, EYE.dmg, true, true, true); } if(!$Vars.headless){ spark.at(e.bx + $Mathf.range(r * 0.4), e.by + $Mathf.range(r * 0.4)); Fx.fallSmoke.at(e.bx + $Mathf.range(r), e.by + $Mathf.range(r)); $Effect.shake(4, 6, e.bx, e.by); } if(server && $Math.random() < 0.5){ let q = $Vars.world.tileWorld(e.bx + $Mathf.range(r), e.by + $Mathf.range(r)); if(q != null) Fires.create(q); } }
        if(e.t >= TC) E.splice(i, 1); }
}
const shaky = e => sm(e.t, 0, 70) * (1 - 0.55 * sm(e.t, TE, TE + 40)) * (1 - sm(e.t, TB, TC));
const dust = new $Effect(70, 300, cons(e => { $Draw.color(e.color, $Color.gray, e.fin() * 0.4); $Draw.alpha(0.8 * e.fout()); let R = new Rand(e.id); for(let i = 0; i < 5; i++){ let a = e.rotation + R.range(50), l = R.random(10, 60) * e.finpow(); $Fill.circle(e.x + $Angles.trnsx(a, l), e.y + $Angles.trnsy(a, l), R.random(5, 13) * (0.4 + e.finpow())); } })); dust.layer = $Layer.debris + 1;
const groove = new $Effect(420, 500, cons(e => { $Draw.color(DARK); $Draw.alpha(cl(e.fout() * 1.5, 0, 0.6)); let r = e.data, a = e.rotation; for(let i = -2; i <= 2; i++){ let o = i * r * 0.17, x = e.x + $Angles.trnsx(a + 90, o), y = e.y + $Angles.trnsy(a + 90, o); $Lines.stroke(r * (0.09 - $Math.abs(i) * 0.018)); $Lines.lineAngleCenter(x, y, a, r * 0.52); } })); groove.layer = $Layer.debris;
const floorCol = (x, y) => { let q = $Vars.world.tileWorld(x, y); return q == null ? $Color.gray : q.getFloorColor(); };
/** where the hand is: palm x, y, hi (height, 0 on the ground), f (0 open to 1 fist), door x, y, open (the door), al */
function pose(h){
    let w = WAYS[h.way], t = h.t, k = h.k, u = k * CM, R = HAND.r * k * 0.62, c = $Mathf.cosDeg(h.a), s = $Mathf.sinDeg(h.a), D = R * w.dist, open = sm(t, 0, 30) * (1 - sm(t, w.end - 34, w.end)), back = sm(t, w.hold, w.end - 26), hi = 0, f = 0, along = 0, ax = h.x, ay = h.y;       // along: how far the palm is from the target, back towards the door
    if(h.way == "crush"){ let q = step(t, 30, w.at - 16), dn = step(t, w.at - 16, w.at); along = D * (1 - sm(q, 0, 1) * 0.86) * (1 - dn * dn); hi = (0.75 + 0.35 * sm(q, 0.3, 1)) * (1 - dn * dn * dn); f = t < w.at ? 0.12 - 0.12 * dn : 0.12 * sm(t, w.at + 6, w.hold); }
    else if(h.way == "fist"){ let q = sm(t, 18, 40), wd = sm(t, 38, 50), dn = step(t, 50, w.at); along = D * (1 - 0.55 * q + 0.22 * wd) * (1 - dn * dn); hi = (0.6 + 0.4 * wd) * (1 - dn * dn); f = 1; }
    else if(h.way == "lazy"){ let q = step(t, 30, w.at - 22), dn = step(t, w.at - 22, w.at), bo = step(t, w.at, w.at + 26); along = D * (1 - sm(q, 0, 1) * 0.9) * (1 - dn) + $Math.sin(t * 0.06) * 6 * k * (1 - dn); hi = (0.7 + 0.05 * $Math.sin(t * 0.07)) * (1 - dn * dn) + 0.10 * $Math.abs($Math.sin(bo * 6.283)) * (1 - bo); f = 0.40 + 0.07 * $Math.sin(t * 0.05) - 0.12 * sm(t, w.at - 4, w.at + 4); }
    else{ let q = sm(t, 22, 58), sl = step(t, 58, w.at - 16), m = sl * sl * (3 - 2 * sl); along = D * (1 - 0.26 * q) * (1 - m) + (0.0) * m; hi = 0.42 * (1 - q); f = 0.42 - 0.08 * q + 0.66 * sm(t, w.at - 16, w.at) - 0.10 * $Math.abs($Math.sin(step(t, w.at + 14, w.hold - 8) * 9.42)); along += R * 0.12; }
    if(back > 0){ along += (D * 1.02 - along) * back * back; hi += (h.way == "scrape" ? 0.15 : 0.7) * back; if(h.way == "crush") f = 0.12 + 0.35 * back; if(h.way == "lazy") f = 0.34 + 0.1 * back; }
    if(h.way == "crush" || h.way == "lazy") along += R * 0.38 * (1 - back); let lift = h.way == "scrape" ? 0.1 : 0.32; if(h.way == "scrape"){ let sg = c > 0 ? 1 : -1; ax -= (3.6 * c - 5.2 * sg * s) * u; ay -= (3.6 * s + 5.2 * sg * c) * u; }       // what it closes round lies between the fingers and the thumb
    return {x: ax - c * along, y: ay - s * along + hi * R * lift, gx: ax - c * along, gy: ay - s * along, hi: hi, f: f, px: ax - c * D, py: ay - s * D + (h.way == "scrape" ? 0 : R * 0.22), open: open, R: R, along: along, D: D, w: w};
}
function strike(h, r, dmg, server){
    if(!$Vars.headless){ crack.at(h.x, h.y, r * 1.1); slam.at(h.x, h.y, r); for(let k = 0; k < 26; k++){ let a = k * 14; Fx.unitLandSmall.at(h.x + $Angles.trnsx(a, r), h.y + $Angles.trnsy(a, r), 4, floorCol(h.x, h.y)); } }
    if(server){ $Units.nearbyEnemies(h.team, h.x, h.y, r + 60, cons($c8(h, r, dmg))); $Damage.damage(h.team, h.x, h.y, r, 26000 * dmg / HAND.dmg, true, false, true); }
}
function hands(dt){
    let server = !$Vars.net.client();
    for(let i = H.length - 1; i >= 0; i--){ let h = H[i], o = h.t, w = WAYS[h.way], scr = h.way == "scrape", lock = scr ? 58 : w.at - 14; h.t += dt; if(h.t < lock && alive(h.o)){ h.x += (h.o.x - h.x) * 0.14 * dt; h.y += (h.o.y - h.y) * 0.14 * dt; }
        let at = $c9(o, h), R = HAND.r * h.k * 0.62, r = R * w.r; if(at(24)) big($Sounds.shockBullet, h.x, h.y, 0.4, 1.2);
        if(at(w.at - (h.way == "fist" ? 10 : 26)) && !scr) big($Sounds.wreckFallBig, h.x, h.y, h.way == "fist" ? 0.7 : 0.4, 1.9);
        if((h.ft -= dt) <= 0){ h.ft = 5; let p = pose(h); h.f = p.f; h.jr = $Mathf.range(0.5); }       // twelve pictures a second
        if(scr && h.t >= 58 && h.t < w.at - 10){       // its edge ploughs through the ground on the way
            if(at(58)){ big($Sounds.wreckFallBig, h.x, h.y, 0.5, 1.6); $Effect.shake(10, 20, h.x, h.y); } if((h.tick -= dt) <= 0){ h.tick = 4; let p = pose(h), c = $Mathf.cosDeg(h.a), s = $Mathf.sinDeg(h.a), ex = p.gx + c * R * 0.5, ey = p.gy + s * R * 0.5; if(!$Vars.headless){ groove.at(p.gx, p.gy, h.a, r); for(let k = -1; k <= 1; k++) dust.at(ex - s * k * r * 0.4, ey + c * k * r * 0.4, h.a + k * 70, floorCol(ex, ey)); spark.at(ex, ey); $Effect.shake(5, 8, ex, ey); if($Math.random() < 0.6) $Sounds.blockExplodeWall.at(ex, ey, 0.4 + $Math.random() * 0.3, 0.5); } if(server) $Damage.damage(h.team, ex, ey, r * 0.6, 5200, true, false, true); }
        }
        if(!h.done && h.t >= w.at){ h.done = true; stats.crushed++; let fist = h.way == "fist"; big($Sounds.explosionTitan, h.x, h.y, fist ? 0.62 : 0.45, scr ? 1.4 : 2.4); if(!scr) big($Sounds.explosionReactor, h.x, h.y, fist ? 0.9 : 0.7, 1.4); $Effect.shake(fist ? 44 : scr ? 16 : 34, fist ? 34 : 46, h.x, h.y); if(scr){ if(!$Vars.headless) for(let k = 0; k < 6; k++) spark.at(h.x + $Mathf.range(r * 0.4), h.y + $Mathf.range(r * 0.4)); if(server) grip(h, r, HAND.dmg * w.dmg * 0.5); }else strike(h, r, HAND.dmg * w.dmg, server); }
        if(scr) for(let j = 1; j <= 3; j++) if(at(w.at + 14 + j * 13)){ big($Sounds.blockExplodeWall, h.x, h.y, 0.5, 1.5); $Effect.shake(9, 12, h.x, h.y); if(!$Vars.headless) spark.at(h.x, h.y); if(server) grip(h, r, HAND.dmg * w.dmg / 6); }       // a little crush, and another
        if(h.t >= w.at && h.t < w.hold && alive(h.o) && h.o instanceof Unit && server && $Mathf.dst(h.o.x, h.o.y, h.x, h.y) < 60 * h.k) h.o.vel.scl(scr ? 0 : 0.2);
        if(h.t >= w.end) H.splice(i, 1); }
}
function grip(h, r, dmg){ $Units.nearbyEnemies(h.team, h.x, h.y, r + 40, cons($c10(h, r, dmg))); $Damage.damage(h.team, h.x, h.y, r * 0.8, 26000 * dmg / HAND.dmg, true, false, true); }

// ------------------------------------------------------------------------------------------------ the ground comes loose: the picture on the screen is taken and put back in bands
let TX = null, V = null;
function band(tex, x, y, w, h, u0, v0, u1, v1, col){ if(V == null) V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24); let k = $Color.clearFloatBits, P = [x, y, u0, v0, x + w, y, u1, v0, x + w, y + h, u1, v1, x, y + h, u0, v1]; for(let i = 0; i < 4; i++){ V[i * 6] = P[i * 4]; V[i * 6 + 1] = P[i * 4 + 1]; V[i * 6 + 2] = col; V[i * 6 + 3] = P[i * 4 + 2]; V[i * 6 + 4] = P[i * 4 + 3]; V[i * 6 + 5] = k; } $Draw.vert(tex, V, 0, 24); }
function glitch(e){
    let f = shaky(e); if(f < 0.02) return; let c = $Core.camera, W = $Core.graphics.getWidth(), G = $Core.graphics.getHeight(), R = e.R * (0.5 + 0.5 * sm(e.t, 0, 60)), sx = W / c.width, sy = G / c.height, l = c.position.x - c.width / 2, b = c.position.y - c.height / 2, x0 = cl($Math.floor((e.x - R * 1.3 - l) * sx), 0, W), x1 = cl($Math.ceil((e.x + R * 1.3 - l) * sx), 0, W), y0 = cl($Math.floor((e.y - R - b) * sy), 0, G), y1 = cl($Math.ceil((e.y + R - b) * sy), 0, G), w = x1 - x0, h = y1 - y0; if(w < 8 || h < 8) return;
    $Draw.flush(); if(TX == null){ TX = new Texture(new Pixmap(2, 2)); TX.setFilter(Texture.TextureFilter.nearest); TX.setWrap(Texture.TextureWrap.clampToEdge); } TX.bind(0); Gl.copyTexImage2D(Gl.texture2d, 0, Gl.rgb, x0, y0, w, h, 0);
    let wx = x0 / sx + l, wy = y0 / sy + b, ww = w / sx, wh = h / sy, n = 40, white = $Color.white.toFloatBits(), red = $Color.toFloatBits(1, 0.1, 0.15, 0.42 * f), cy = $Color.toFloatBits(0.05, 0.85, 1, 0.42 * f), cut = $c11(e, R, wx, ww, wy, wh);
    let hh = 2 * R / n; for(let i = 0; i < n; i++) cut(e.y - R + i * hh, hh + 0.2, (e.row[i] || 0) * R * 2, white, (e.row[i] || 0));
    $Draw.blend(Blending.additive); let o = R * (0.03 + 0.05 * f); for(let i = 0; i < n; i++){ let r = (e.row[i] || 0) * R * 2; cut(e.y - R + i * hh, hh + 0.2, r + o, red, 0); cut(e.y - R + i * hh, hh + 0.2, r - o, cy, 0); } $Draw.blend();
    // loose blocks: bits of the picture in the wrong place, missing squares, scan lines
    for(let i = 0; i < 12; i++){ let k = $Math.floor($Time.time / 5) * 7.13 + i * 3.7 + e.seed, p = $c12(k), a = p(1) * 360, d = $Math.sqrt(p(2)) * R * 0.85, s = R * (0.05 + 0.14 * p(3)) * (0.4 + f), bx = e.x + $Angles.trnsx(a, d), by = e.y + $Angles.trnsy(a, d); if(p(4) > 0.35 + 0.5 * f) continue; if(p(5) < 0.62){ let u0 = p(6) * 0.8, v0 = p(7) * 0.8; band(TX, bx - s, by - s * 0.4, s * 2, s * 0.8, u0, v0, $Math.min(1, u0 + 2 * s / ww), $Math.min(1, v0 + 0.8 * s / wh), white); }else{ $Draw.color(p(8) < 0.5 ? $Color.black : p(8) < 0.75 ? RED : GOLD, 0.9); $Fill.rect(bx, by, s * 1.2, s * 0.5); } }
    $Draw.color(0, 0, 0, 0.17 * f); for(let y = -R; y < R; y += 5){ let hw = $Math.sqrt(R * R - y * y); $Fill.rect(e.x, e.y + y + ($Time.time * 0.3) % 5, hw * 2, 1.3); } $Draw.color(); $Draw.flush();
}

// ------------------------------------------------------------------------------------------------ the eye
/** where it is, and where its pupil is */
function eyePlace(e){ let k = e.k, w = 118 * k * 0.8 + 26, D = 285 * k + 90, a = 90 - e.side * 33, out = 1 - (1 - sm(e.t, EYE.glitch - 6, EYE.glitch + 34)) * 1 - sm(e.t, TB + 10, TC); return {w: w, D: D, a: a, x: e.x + $Angles.trnsx(a, D) + 4 * $Math.sin($Time.time * 0.021), y: e.y + $Angles.trnsy(a, D) + 5 * $Math.sin($Time.time * 0.03), out: cl(out, 0, 1)}; }
function rpic(p, x, y, w, h, r, c, al){ if(p == null) return; $Draw.color(c); $Draw.alpha(al); $Draw.rect(p.r, x, y, w, h, r); }
function drawEye(e){
    let q = eyePlace(e), k = e.k, open = sm(e.t, EYE.glitch - 60, EYE.glitch + 6) * (1 - sm(e.t, TC - 26, TC)); if(open <= 0.01) return; let t = $Time.time, w = q.w * 1.45, tilt = -e.side * 17 + 1.5 * $Math.sin(t * 0.017), burn = e.t >= TE && e.t < TB, op = sm(e.t, EYE.glitch + 24, TE - 8) * (1 - sm(e.t, TB + 2, TB + 26)), al = cl(q.out * 3, 0, 1), back = q.a;       // it leans out of its door towards what it looks at
    let dark = sm(e.t, TE - 40, TE) * (1 - sm(e.t, TB, TB + 40)); if(dark > 0.01){ let c = $Core.camera; $Draw.z(Z - 0.35); $Draw.color(0.01, 0, 0.05, 0.42 * dark); $Fill.rect(c.position.x, c.position.y, c.width + 20, c.height + 20); DIM = $Math.max(DIM, dark); }
    let px = q.x + $Angles.trnsx(back, w * 0.25), py = q.y + $Angles.trnsy(back, w * 0.25); GP.portal(px, py, w * 0.98 * (1 + 0.02 * $Math.sin(t * 0.05)), open, e.seed, Z - 0.3, back, 0.80, 0, 1);
    $Draw.z(Z - 0.12); $Draw.blend(Blending.additive); RU.circle(px, py, w * 1.62, t * 0.4, GOLD, 0.35 * open, 3, 0); $Draw.blend(); if(q.out <= 0.01){ $Draw.reset(); return; }
    let sc = 0.35 + 0.65 * q.out, u = w * 2 / 900 * sc, x = px + (q.x - px) * q.out, y = py + (q.y - py) * q.out, c = $Mathf.cosDeg(tilt), s = $Mathf.sinDeg(tilt), L = $c13(x, c, s, u, y);
    let dx = e.bx - x, dy = e.by - y, d = $Math.max(1, $Math.sqrt(dx * dx + dy * dy)), gx = (dx * c + dy * s) / d, gy = (-dx * s + dy * c) / d, wan = burn ? 0 : 26 * $Math.sin(t * 0.05) * (1 - sm(e.t, TE - 30, TE)), I = L(-8 + gx * 92 + wan, 6 + gy * 46), lid = GP.pic("eye-lid" + $Math.round(op * 6)), al2 = al;
    $Draw.z(Z - 0.05); $Draw.color(0, 0, 0, 0.3 * al); let S = L(26, -30); if(lid != null) $Draw.rect(lid.r, S[0], S[1], 900 * u, 620 * u, tilt);
    $Draw.z(Z); if(op > 0.02){ let B = L(-8, 4); rpic(GP.pic("eye-ball"), B[0], B[1], 540 * u, 372 * u, tilt, WHITE, al); let ir = 232 * u * (burn ? 1.03 + 0.02 * $Math.sin(t * 1.1) : 1); rpic(GP.pic("eye-iris"), I[0], I[1], ir, ir, tilt, WHITE, al); }
    if(lid != null) rpic(lid, x, y, 900 * u, 620 * u, tilt, WHITE, al);
    let pw = burn ? sm(e.t, TE, TE + 10) : 1 - sm(e.t, TB, TB + 16), r = EYE.r * k;
    if(e.t >= TE - 34 && e.t < TE){ let g = sm(e.t, TE - 34, TE); $Draw.z(Z + 0.02); $Draw.blend(Blending.additive); $Draw.color(PALE, 0.7 * g); $Lines.stroke(1.5 + 3 * g); $Lines.line(I[0], I[1], e.bx, e.by); for(let i = 0; i < 10; i++){ let f = (t / 24 + i / 10) % 1, a = i * 137.5 + e.seed, l = (1 - f) * w * 1.1; $Draw.color(PALE, f * g); $Lines.stroke(2.4 * f); $Lines.lineAngle(I[0] + $Angles.trnsx(a, l), I[1] + $Angles.trnsy(a, l), a, 26 * f); } $Draw.blend(); GP.burst(I[0], I[1], w * 0.5, g, e.seed, Z + 0.021, 0.9); }
    if(e.t >= TE && e.t < TB + 16 && pw > 0.01){
        GP.beam(I[0], I[1], e.bx, e.by, r * 1.15, pw * (1 + 0.04 * $Math.sin(t * 0.8)) * 0.94, Z + 0.03, 1); GP.burst(e.bx, e.by, r * 2.6, pw * 0.95, e.seed, Z + 0.04, 1); GP.burst(I[0], I[1], r * 1.2, pw * 0.8, e.seed + 9, Z + 0.041, 0.9);
        $Draw.z(Z + 0.05); $Draw.blend(Blending.additive); RU.circle(e.bx, e.by, r * 2.5, t * 2.2, GOLD, 0.9 * pw, 5, 5); for(let i = 0; i < 8; i++){ let f = ((t * 0.02 + i / 8) % 1), z = (i % 2 ? 1 : -1) * r * (0.45 + 1.0 * f), nx = -dy / d, ny = dx / d; $Draw.color(PALE, pw * (1 - f * 0.5)); $Draw.rect(RU.reg(i * 3), I[0] + (e.bx - I[0]) * f + nx * z, I[1] + (e.by - I[1]) * f + ny * z, 18 * k, 18 * k, t * 2 + i * 40); } $Draw.blend(); Drawf.light(e.bx, e.by, r * 9, GOLD, pw);
    }
    // the box: it follows the pupil the way a tired editor would, a few times a second and a little late
    if((e.bt -= $Time.delta) <= 0 || e.bxx == null){ e.bt = 5; let lag = e.bxx == null ? 1 : 0.62; e.bxx = (e.bxx == null ? I[0] : e.bxx) + (I[0] - (e.bxx == null ? I[0] : e.bxx)) * lag; e.byy = (e.bxx == null ? I[1] : e.byy || I[1]) + (I[1] - (e.byy || I[1])) * lag; e.bw = 1 + $Mathf.range(0.02); }
    if(op > 0.02 || e.t > EYE.glitch + 10){ $Draw.z(Z + 0.06); $Draw.color($Color.black, al2); $Fill.rect(e.bxx, e.byy, 520 * u * e.bw, 215 * u); }
    $Draw.reset();
}
let DIM = 0, DUCKED = false;
// ------------------------------------------------------------------------------------------------ the hand comes down
function drawHand(h){
    let p = pose(h), w = p.w, R = p.R, t = h.t, tt = $Time.time, scr = h.way == "scrape", al = sm(t, 14, 24), rot = h.a + h.jr * (p.hi > 0.02 ? 1 : 0.3), sc = h.k * (1 + 0.34 * p.hi), hold = t > w.at && t < w.hold, jit = hold && t < w.at + 14 ? $Mathf.range(2.2 * h.k) : 0, set = scr ? "s" : "t";
    let reach = $Mathf.dst(p.x, p.y, p.px, p.py), ra = $Angles.angle(p.px, p.py, p.x, p.y); if(!scr && reach > R * 0.4) rot = $Mathf.slerp(rot, ra, 0.6);
    if(!scr){ $Draw.z($Layer.flyingUnitLow - 1); $Draw.blend(Blending.additive); RU.circle(h.x, h.y, R * w.r * 1.25, tt * 0.8, GOLD, p.open * 0.8, 4, 7); $Draw.blend(); }
    GP.portal(p.px, p.py, R * (scr ? 0.98 : 1.06) * (1 + 0.015 * $Math.sin(tt * 0.06)), p.open, h.seed, Z - 0.3, ra, 0.52, 0, 1); let proj = $Math.max(reach, 1);
    if(al > 0.01 && t < w.end - 14){ let off = R * (0.10 + 0.55 * p.hi); $Draw.z(scr ? $Layer.flyingUnitLow - 0.5 : Z - 0.32); limb(set, h.f, p.gx + off * 0.7, p.gy - off * 0.6, rot, sc * 0.98, scr ? ($Math.cos(rot * 0.01745) > 0 ? 1 : -1) : h.side, proj, $Color.black, 0.34 * al * (1 - 0.45 * p.hi)); $Draw.z(Z); limb(set, h.f, p.x + jit, p.y + jit * 0.6, rot, sc, scr ? ($Math.cos(rot * 0.01745) > 0 ? 1 : -1) : h.side, proj, WHITE, al); }
    if(h.way == "fist" && t > 50 && t < w.at + 6){ $Draw.z(Z - 0.02); $Draw.blend(Blending.additive); for(let i = 0; i < 9; i++){ let o = (i - 4) * R * 0.17, l = R * (1.1 + 0.5 * $Math.sin(i * 5.1)); $Draw.color(PALE, 0.55); $Lines.stroke(R * 0.02); $Lines.lineAngle(p.x + $Angles.trnsx(rot + 90, o), p.y + $Angles.trnsy(rot + 90, o), rot + 180, l); } $Draw.blend(); }
    Drawf.light(h.x, h.y, R * 4, GOLD, 0.6 * p.open); $Draw.reset();
}
const safe = (n, f) => $c14(f, n), clear = () => { U = {}; E = []; H = []; };
Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear); Events.on($EventType.ContentInitEvent, () => { OB = $Vars.content.unit("synapse-oblivion"); });
Waking.run(Trigger.update, safe("update", () => { if(OB == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = $Time.delta; vis.ofType(OB, $c15(dt)); eyes(dt); hands(dt); for(let id in U) if(U[id].u.dead || !U[id].u.isAdded()) delete U[id]; }));
Waking.run(Trigger.draw, safe("draw", () => { if($Vars.headless) return; let c = $Core.camera, see = $c16(c);
    E.forEach($c17(see)); H.forEach($c18(see)); if(DIM > 0.02 || DUCKED){ let v = 1 - 0.55 * DIM; require("soundmix").duck(v); DUCKED = DIM > 0.02; } DIM = 0; }));
module.exports = {pinch: pinch, limb: limb, pose: pose, WAYS: WAYS, eye: eye, smite: smite, eyes: () => E, hands: () => H, stats: stats, bad: () => bad, of: u => U[u.id]};
function $t1(f, n){ try{ $b1(f, n); }catch(e){ $Draw.blend(); $Draw.reset(); if(bad++ < 4) Log.err("[Synapse] wrath " + n + ": " + e + " " + (e.lineNumber || "")); } }
function $b1(f, n){ f(); }
function $f2(e){ return (false); }
function $f3(q){ return (q.block.targetable); }
function $c4(D, FADE, col, al, x, y, c, s, u, side, k){ return (tex, l, rr, bot, top, H, topcm) => { let b = $Math.max(bot, D); if(b >= top) return; let v = $c19(topcm, H), fd = $Math.min(top, D + FADE); if(b < fd){ let g = $c20(col, al, D, FADE); strip(tex, x, y, c, s, u, side, l, rr, b, fd, v(b), v(fd), g(b), g(fd)); b = fd; } if(b < top) strip(tex, x, y, c, s, u, side, l, rr, b, top, v(b), v(top), k, k); }; }
function $c5(i, w, u, x, c, s, y){ return j => { let a = TIPS[i][j], b = TIPS[i + 1][j], px = (a[0] + (b[0] - a[0]) * w) * u, py = (a[1] + (b[1] - a[1]) * w) * u; return [x + px * c - py * s, y + px * s + py * c]; }; }
function $c6(e){ return (x, y) => { $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 11 * e.fout() + 1); }; }
function $c7(o, e){ return q => o < q && e.t >= q; }
function $c8(h, r, dmg){ return e => { let d = $Math.max(0, $Mathf.dst(h.x, h.y, e.x, e.y) - e.hitSize / 2); if(d > r) return; e.damagePierce(dmg * (1 - 0.6 * d / r)); if(!e.dead) e.apply(StatusEffects.unmoving, 110); }; }
function $c9(o, h){ return q => o < q && h.t >= q; }
function $c10(h, r, dmg){ return e => { if($Mathf.dst(h.x, h.y, e.x, e.y) - e.hitSize / 2 > r * 0.8) return; e.damagePierce(dmg); if(!e.dead) e.apply(StatusEffects.unmoving, 60); }; }
function $c11(e, R, wx, ww, wy, wh){ return (yy, hh, ox, col, k) => { let my = yy + hh / 2 - e.y, q = 1 - my * my / R / R; if(q <= 0) return; let half = R * $Math.sqrt(q) * (1 + (k || 0)), a = cl(e.x - half, wx, wx + ww), z = cl(e.x + half, wx, wx + ww); if(z - a < 1) return; let v0 = cl((yy - wy) / wh, 0, 1), v1 = cl((yy + hh - wy) / wh, 0, 1); if(v1 <= v0) return; let u0 = cl((a + ox - wx) / ww, 0, 1), u1 = cl((z + ox - wx) / ww, 0, 1); band(TX, a, wy + v0 * wh, z - a, (v1 - v0) * wh, u0, v0, u1, v1, col); }; }
function $c12(k){ return q => { let v = $Math.sin(k * 12.9898 + q * 78.233) * 43758.5453; return v - $Math.floor(v); }; }
function $c13(x, c, s, u, y){ return (lx, ly) => [x + (lx * c - ly * s) * u, y + (lx * s + ly * c) * u]; }
function $c14(f, n){ return () => { $t1(f, n); }; }
function $c15(dt){ return u => think(u, dt); }
function $c16(c){ return (x, y, r) => $Math.abs(x - c.position.x) < c.width / 2 + r && $Math.abs(y - c.position.y) < c.height / 2 + r; }
function $c17(see){ return e => { if(!see(e.x, e.y, 700)) return; if(!$Vars.renderer.pixelate) $Draw.draw(Z - 0.2, run(safe("glitch", $c21(e)))); drawEye(e); }; }
function $c18(see){ return h => { if(see(h.x, h.y, 1500)) drawHand(h); }; }
function $c19(topcm, H){ return q => (topcm - q) * PX / H; }
function $c20(col, al, D, FADE){ return q => $Color.toFloatBits(col.r, col.g, col.b, al * cl((q - D) / FADE, 0, 1)); }
function $c21(e){ return () => glitch(e); }
})();
