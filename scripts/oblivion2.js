// v18.0: the Oblivion's body. Its spines are no longer painted on the hull: each is a strip of its own picture that can bend. In the air they lie as they always did; to land they
// swing out, fold down and become ten legs, and it crawls on them, much faster than it flies, with hardly any armor. Its three turrets fire shells wrapped in runes that go off like
// small red suns. paint(u) draws the whole animal under its guns (exits.js and oblivion-dread.js use it too).
const $Color = Color, $Math = Math, $Mathf = Mathf, $Time = Time, $Draw = Draw, $Core = Core, $Vars = Vars, $Layer = Layer, $Log = Log, $Fx = Fx, $Sounds = Sounds, $Effect = Effect, $Fill = Fill, $Angles = Angles, $Lines = Lines, $EventType = EventType, $Trigger = Trigger;
(function(){
const Waking = require("profiler").only(["oblivion"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), kit = require("kit"), RU = require("runes"), D = require("oblivion-spines");
const GOLD = $Color.valueOf("ffc35c"), PALE = $Color.valueOf("fff6cc"), RED = $Color.valueOf("ff3a2a"), DARKRED = $Color.valueOf("8a1420"), ASH = $Color.valueOf("3a2a2e"), HOT = $Color.valueOf("ff9a4a");
const FOLD = 100, ARMOR = 8, FAR = 900;       // ticks to land, armor on the ground, how close an enemy keeps it in the air
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), sm = (t, a, b) => { let k = cl((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
let OB = null, S = {}, bad = 0, stats = {landed: 0, rose: 0, steps: 0, nukes: 0}, reg = {};
const world = (u, x, y) => { let r = u.rotation - 90, c = $Mathf.cosDeg(r), s = $Mathf.sinDeg(r); return [u.x + x * c - y * s, u.y + x * s + y * c]; };

// ------------------------------------------------------------------------------------------------ the spines, prepared once
// every station keeps its place along the spine: heading of the piece after it, and its two edges measured from the middle line
const RIB = D.ribs.map((r, i) => {
    let st = r.st, n = st.length, h = [], len = [];
    for(let k = 0; k < n - 1; k++){ let dx = st[k + 1][0] - st[k][0], dy = st[k + 1][1] - st[k][1]; h.push($Math.atan2(dy, dx)); len.push($Math.sqrt(dx * dx + dy * dy)); }
    let off = st.map($c5(h, n));
    let tot = 0; len.forEach(l => tot += l); let at = [0]; len.forEach($c6(at));
    return {x: st[0][0], y: st[0][1], h: h, len: len, off: off, n: n, tot: tot, at: at, st: st, lights: r.lights, still: r.still, soft: r.soft, reach: $Math.min(262, tot * 0.92), dir: r.dir};        // dir: where the leg points on the ground, from straight out to the side (+ = forward)
});
const LEGS = []; [1, -1].forEach(sd => RIB.forEach($c7(sd)));      // v19.3: five legs a side; the feathers and the inner tentacles only sway
// r.reach = how far a foot stands from its root

function state(u){
    let s = S[u.id]; if(s != null && s.u == u) return s;
    let k = u.elevation < 0.5 ? 1 : 0; s = S[u.id] = {u: u, k: k, want: k == 1, btn: false, hold: 0, legs: LEGS.map($f8), P: LEGS.map($f9), glow: 0, bend: 0, seed: $Math.random() * 999}; return s;
}
/** where a foot belongs when the leg stands easily */
function home(u, l){ let a = l.r.dir * $Mathf.degRad, w = world(u, l.sd * (l.r.x + $Math.cos(a) * l.r.reach * 0.92), l.r.y + $Math.sin(a) * l.r.reach); return w; }

/** the middle line of one spine in the unit's own frame, right side: [x, y, height] per station; k = how far it is folded down */
function pose(u, s, j){
    let l = LEGS[j], r = l.r, P = s.P[j], n = r.n, kk = r.still ? 0 : sm(s.k, 0.05 + 0.07 * l.order, 0.62 + 0.07 * l.order), i;
    if(kk <= 0.001){ let tt = $Time.time, back = (r.soft ? 0.5 : 0.1) * s.bend * l.sd, amp = r.soft ? 0.17 : 0.03, ph = l.i * 0.9 + (l.sd > 0 ? 0 : 1.3); let x = r.x, y = r.y; for(i = 0; i < n; i++){ P[i][0] = x; P[i][1] = y; P[i][2] = 0; if(i < n - 1){ let f = i / n, a = r.h[i] + (amp * $Math.sin(tt * (r.soft ? 0.034 : 0.02) - f * 2.6 + ph) + back) * f * (r.soft ? 1.5 : 1); x += $Math.cos(a) * r.len[i]; y += $Math.sin(a) * r.len[i]; } } return P; }
    // the leg: out from the hull to a raised knee, then down to the foot. Seen from above both halves look shorter than they are
    let dirA = r.dir * $Mathf.degRad, bend = r.dir >= 0 ? 0.62 : -0.62, F = s.legs[j], a1 = dirA + bend, a2 = dirA - bend * 0.95, x = r.x, y = r.y, K = 0.44;
    for(i = 0; i < n; i++){
        let f = r.at[i] / r.tot; P[i][0] = x; P[i][1] = y; P[i][2] = kk * (f < K ? $Math.sin(f / K * 1.571) : $Math.pow(1 - (f - K) / (1 - K), 0.8)); if(i == n - 1) break;
        let g = (r.at[i] + r.len[i] / 2) / r.tot, t = sm(g, K - 0.07, K + 0.07), a = a1 + (a2 - a1) * t + 0.18 * $Math.sin(g * 9) * (r.dir >= 0 ? 1 : -1), q = kk * kk * (3 - 2 * kk), b = r.h[i] + (a - r.h[i]) * q, sc = 1 - (0.3 + 0.08 * t) * kk; x += $Math.cos(b) * r.len[i] * sc; y += $Math.sin(b) * r.len[i] * sc;
    }
    if(F != null && kk > 0.35){       // turned and stretched about the root until the tip stands on its foot
        let ex = P[n - 1][0] - r.x, ey = P[n - 1][1] - r.y, q = u.rotation - 90, c = $Mathf.cosDeg(-q), z = $Mathf.sinDeg(-q), wx = F.x - u.x, wy = F.y - u.y, lx = (wx * c - wy * z) * l.sd - r.x, ly = wx * z + wy * c - r.y, w = sm(kk, 0.35, 0.95), d0 = $Math.sqrt(ex * ex + ey * ey), d1 = $Math.sqrt(lx * lx + ly * ly);
        let da = $Math.atan2(ly, lx) - $Math.atan2(ey, ex); while(da > 3.1416) da -= 6.2832; while(da < -3.1416) da += 6.2832; let sc = 1 + (cl(d1 / d0, 0.55, 1.45) - 1) * w, co = $Math.cos(da * w) * sc, si = $Math.sin(da * w) * sc;
        for(i = 1; i < n; i++){ let dx = P[i][0] - r.x, dy = P[i][1] - r.y; P[i][0] = r.x + dx * co - dy * si; P[i][1] = r.y + dx * si + dy * co; P[i][2] += F.z * 0.35 * i / n; }
    }
    return P;
}
let V = null;
function strip(u, s, j, ox, oy, lift, col, tex){
    if(V == null) V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24); let l = LEGS[j], r = l.r, P = s.P[j], n = r.n, q = u.rotation - 90, c = $Mathf.cosDeg(q), z = $Mathf.sinDeg(q), sd = l.sd, clear = $Color.clearFloatBits, ax, ay, bx, by, au, av, bu, bv;
    for(let i = 0; i < n; i++){
        let a = i == 0 ? $Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]) : i == n - 1 ? $Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) : 0;
        if(i > 0 && i < n - 1){ let x0 = P[i][0] - P[i - 1][0], y0 = P[i][1] - P[i - 1][1], x1 = P[i + 1][0] - P[i][0], y1 = P[i + 1][1] - P[i][1], d0 = $Math.sqrt(x0 * x0 + y0 * y0), d1 = $Math.sqrt(x1 * x1 + y1 * y1); a = $Math.atan2(y0 / d0 + y1 / d1, x0 / d0 + x1 / d1); }
        let co = $Math.cos(a), si = $Math.sin(a), o = r.off[i], w = 1 + 0.16 * P[i][2], h = P[i][2] * lift, st = r.st[i], f = $c10(w, P, i, co, si, sd, u, c, z, ox, h, oy);
        let cx = f(o[0], 0), cy = f(o[0], 1), dx = f(o[1], 0), dy = f(o[1], 1);
        if(i > 0){ V[0] = ax; V[1] = ay; V[3] = au; V[4] = av; V[6] = cx; V[7] = cy; V[9] = st[6]; V[10] = st[7]; V[12] = dx; V[13] = dy; V[15] = st[8]; V[16] = st[9]; V[18] = bx; V[19] = by; V[21] = bu; V[22] = bv; V[2] = V[8] = V[14] = V[20] = col; V[5] = V[11] = V[17] = V[23] = clear; $Draw.vert(tex, V, 0, 24); }
        ax = cx; ay = cy; bx = dx; by = dy; au = st[6]; av = st[7]; bu = st[8]; bv = st[9];
    }
}
/** the team lights of a spine: a slanted plate across it */
function lights(u, s, j, team){
    let l = LEGS[j], r = l.r, P = s.P[j], q = u.rotation - 90, c = $Mathf.cosDeg(q), z = $Mathf.sinDeg(q);
    r.lights.forEach($c11(r, P, l, u, c, z, team));
}
function load(){ if(reg.hull != null) return true; let h = $Core.atlas.find("synapse-oblivion-hull"), sp = $Core.atlas.find("synapse-oblivion-spines"); if(!h.found() || !sp.found()) return false; reg.hull = h; reg.sp = sp; reg.cell = $Core.atlas.find("synapse-oblivion-hull-cell"); reg.full = [$Vars.content.unit("synapse-oblivion").region]; return true; }
const HD = {};       // units that something else draws (oblivion-dread.js)
/** the hull and the spines, at the unit's own height; z = layer */
function paint(u, z, shadows){
    if(!load()) return; let s = state(u), g = s.k, r = u.rotation - 90, up = 1 - g, tex = reg.sp.texture, W = reg.hull.width * reg.hull.scl(), H = reg.hull.height * reg.hull.scl(), white = $Color.white.toFloatBits(); if(u.hitTime > 0){ Tmp.c1.set($Color.white); }
    for(let j = 0; j < LEGS.length; j++) pose(u, s, j);
    if(shadows){       // one shadow far below in the air, one close under it on the ground; the knees stand higher than the feet
        $Draw.z(g > 0.5 ? z - 0.6 : $Math.min($Layer.darkness, z - 1)); let sh = $Color.toFloatBits(0, 0, 0, 0.22), o = 7 + 46 * up; for(let j = 0; j < LEGS.length; j++) strip(u, s, j, -o * 0.6, -o, 1.6 * g, sh, tex); $Draw.color(0, 0, 0, 0.24); let e = 12 + 41 * up + 8 * g; $Draw.rect(reg.hull, u.x - e * 0.6, u.y - e, W, H, r); $Draw.color(); }
    require("drift").paint(u, z - 0.003, shadows);
    $Draw.z(z); for(let j = 0; j < LEGS.length; j++){ strip(u, s, j, 0, 0, 0, white, tex); }
    for(let j = 0; j < LEGS.length; j++) lights(u, s, j, u.team.color);
    $Draw.color(); $Draw.rect(reg.hull, u.x, u.y, W, H, r); $Draw.color(u.type.cellColor(u)); $Draw.rect(reg.cell, u.x, u.y, W, H, r); $Draw.color(); return true;
}

// ------------------------------------------------------------------------------------------------ landing, crawling, rising
const CRAWL = new StatusEffect("oblivion-crawl"); CRAWL.speedMultiplier = 4.6; CRAWL.show = false; CRAWL.outline = false;
let STANCE = null; try{ STANCE = new UnitStance("crawl", "down", null); }catch(e){ $Log.err("[Synapse] oblivion stance: " + e); }
let force = {};       // id -> true: something else wants it on the ground (oblivion-dread.js)
function wants(u, s){
    if(force[u.id]) return true;
    if(u.isPlayer()) return s.btn;
    let c = u.controller(); if(c instanceof CommandAI) return STANCE != null && c.hasStance(STANCE);
    // on its own: it crawls when it has somewhere to go and nothing to fight, and flies when an enemy is close
    if(s.hold > 0) return s.want; s.hold = 120; let near = Units.closestTarget(u.team, u.x, u.y, FAR, boolf($f12), boolf($f13)); return near == null && u.vel.len() > 0.12 || s.want && near == null;
}
function dust(x, y, k){ if($Vars.headless) return; let t = $Vars.world.tileWorld(x, y); $Fx.unitLandSmall.at(x, y, 2.4 * k, t == null ? $Color.gray : t.getFloorColor()); }
function gait(u, s, dt){
    let v = $Math.sqrt(u.deltaX * u.deltaX + u.deltaY * u.deltaY) / $Math.max(0.01, dt), air = [0, 0], T = cl(15 - v * 3.2, 6, 15), lead = T * 1.6 + 10;
    for(let j = 0; j < LEGS.length; j++) if(s.legs[j] != null && s.legs[j].t >= 0) air[LEGS[j].grp]++;
    for(let j = 0; j < LEGS.length; j++){
        if(LEGS[j].r.still) continue;
        let l = LEGS[j], h = home(u, l), f = s.legs[j]; if(f == null){ f = s.legs[j] = {x: h[0], y: h[1], x0: 0, y0: 0, t: -1, T: 1, z: 0, ox: 0, oy: 0}; } let hx = h[0] + u.deltaX / dt * lead * 0.6 + f.ox, hy = h[1] + u.deltaY / dt * lead * 0.6 + f.oy;
        if(f.t >= 0){ f.t += dt / f.T; let q = cl(f.t, 0, 1), e = q * q * (3 - 2 * q); f.x = f.x0 + (hx - f.x0) * e; f.y = f.y0 + (hy - f.y0) * e; f.z = $Math.sin(q * $Math.PI); if(f.t >= 1){ f.t = -1; f.z = 0; stats.steps++; if(s.k > 0.9 && !$Vars.headless && vis.near !== undefined || s.k > 0.9){ dust(f.x, f.y, 0.7); if(!$Vars.headless){ $Sounds.walkerStep.at(f.x, f.y, 0.7 + $Math.random() * 0.25, 0.8); if(v > 0.5) $Effect.shake(1.6, 5, f.x, f.y); } } } continue; }
        let d = $Mathf.dst(f.x, f.y, h[0], h[1]); if(d > 210){ f.x = h[0]; f.y = h[1]; } else if(d > (v > 0.15 ? 34 : 60) && air[1 - l.grp] == 0 || d > 105){ f.t = 0; f.T = T * (0.85 + $Math.random() * 0.3); f.x0 = f.x; f.y0 = f.y; f.ox = $Mathf.range(12); f.oy = $Mathf.range(12); air[l.grp]++; }
    }
}
function step(u, dt){
    let s = state(u), w; s.hold -= dt; w = wants(u, s); if(w != s.want){ s.want = w; s.hold = $Math.max(s.hold, 240); if(!$Vars.headless){ kit.big(w ? $Sounds.wreckFallBig : $Sounds.chargeVela, 1300).at(u.x, u.y, w ? 0.6 : 0.5, 1.1); } }
    let k0 = s.k; s.k = cl(s.k + (w ? dt : -dt) / FOLD, 0, 1); if(s.k <= 0){ if(k0 > 0){ u.elevation = 1; u.armor = OB.armor; s.legs = LEGS.map($f14); } return; }
    let fall = sm(s.k, 0.45, 0.95); u.elevation = fall >= 1 ? 0 : $Math.max(0.01, 1 - fall); u.armor = OB.armor + (ARMOR - OB.armor) * sm(s.k, 0.3, 0.9); gait(u, s, dt);
    if(s.k >= 1){ u.apply(CRAWL, 12); if(k0 < 1){ stats.landed++; if(!$Vars.headless){ $Effect.shake(12, 26, u.x, u.y); kit.big($Sounds.explosionTitan, 1300).at(u.x, u.y, 0.6, 1.2); for(let i = 0; i < 14; i++) dust(u.x + $Mathf.range(170), u.y + $Mathf.range(230), 2.2); } if(!$Vars.net.client()) Damage.damage(u.team, u.x, u.y, 170, 5000, true, false, true); } }
    if(k0 >= 1 && s.k < 1){ stats.rose++; for(let i = 0; i < 10; i++) dust(u.x + $Mathf.range(150), u.y + $Mathf.range(200), 2); }
}

// ------------------------------------------------------------------------------------------------ the shells: a coal with signs round it, and what it leaves
const nuke = new $Effect(78, 620, cons(e => {
    let r = e.rotation, f = e.fin(), n = $Vars.mobile ? 7 : 11, q = e.finpow();
    if(f < 0.16){ let k = f / 0.16; $Draw.color(PALE, RED, k); $Draw.alpha((1 - k) * 0.8); $Fill.circle(e.x, e.y, r * (0.28 + 0.4 * k)); }
    for(let i = 0; i < n; i++){       // rolling fire: every puff is lit from the middle, red going to black
        let a = e.id * 37 + i * 137.5, d = r * (0.15 + 0.6 * ((i * 0.37) % 1)) * (0.35 + 0.75 * q), g = cl(f * 1.9 - 0.3 * ((i * 0.61) % 1), 0, 1), x = e.x + $Angles.trnsx(a, d), y = e.y + $Angles.trnsy(a, d) + f * r * 0.35 * ((i % 3) + 1) / 3, s = r * (0.15 + 0.13 * q) * (0.7 + ((i * 0.53) % 0.55)), al = cl((1 - f) * 1.6, 0, 0.8);
        $Draw.color(g < 0.35 ? DARKRED : ASH); $Draw.alpha(al); $Fill.circle(x, y, s); if(g < 0.75){ $Draw.color(RED, DARKRED, g / 0.75); $Draw.alpha(al * (1 - g / 0.75)); $Fill.circle(x - $Angles.trnsx(a, s * 0.24), y - $Angles.trnsy(a, s * 0.24), s * 0.7); } if(g < 0.3){ $Draw.color(HOT, RED, g / 0.3); $Draw.alpha(al * (1 - g / 0.3)); $Fill.circle(x - $Angles.trnsx(a, s * 0.4), y - $Angles.trnsy(a, s * 0.4), s * 0.42); }
    }
    // the cap that climbs out of it
    let cy = e.y + f * r * 0.7, cr = r * (0.18 + 0.2 * q), al = cl((1 - f) * 1.4, 0, 0.85); $Draw.color(DARKRED, ASH, f); $Draw.alpha(al); $Fill.circle(e.x - cr * 0.7, cy, cr * 0.75); $Fill.circle(e.x + cr * 0.7, cy, cr * 0.75); $Fill.circle(e.x, cy + cr * 0.25, cr); $Draw.color(RED, DARKRED, $Math.min(1, f * 1.6)); $Draw.alpha(al * (1 - f)); $Fill.circle(e.x, cy - cr * 0.1, cr * 0.62);
    $Draw.color(RED); $Draw.alpha(1 - f); $Lines.stroke(3 * e.fout()); $Lines.circle(e.x, e.y, r * (0.3 + 1.1 * q)); if(f < 0.5){ $Draw.color(PALE, RED, f / 0.5); $Draw.alpha(1 - f / 0.5); RU.ring(e.x, e.y, r * (0.45 + 0.8 * q), 7, e.id * 31 + f * 90, 13 * (1 - f), e.id); }
    $Draw.color(); Drawf.light(e.x, e.y, r * 3, RED, 0.7 * e.fout());
})); nuke.layer = $Layer.flyingUnit + 1;
const SHELL = extend(BasicBulletType, {
    draw(b){
        let a = b.rotation(), al = $Math.min(1, b.time / 5), t = $Time.time; $Draw.z($Layer.bullet); this.drawTrail(b);
        $Draw.color(DARKRED); $Draw.alpha(0.8 * al); $Fill.circle(b.x, b.y, 11 + $Mathf.absin(t + b.id * 3, 2.4, 1.6)); $Draw.color(RED); $Fill.circle(b.x, b.y, 8); Drawf.tri(b.x, b.y, 15, 42, a + 180); $Draw.color(PALE); $Fill.circle(b.x, b.y, 4.6); Drawf.tri(b.x, b.y, 7, 24, a + 180); $Lines.stroke(1.1, GOLD); $Draw.alpha(0.75 * al); $Lines.circle(b.x, b.y, 17); RU.orbit(b, 20, 9.5, 5, GOLD); $Draw.reset(); Drawf.light(b.x, b.y, 60, RED, 0.7);
    },
    createSplashDamage(b, x, y){ this.super$createSplashDamage(b, x, y); stats.nukes++; if(!$Vars.headless){ nuke.at(x, y, 92); $Effect.shake(2.4, 12, x, y); } }
});
(b => { b.speed = 13; b.lifetime = 52; b.damage = 900; b.splashDamage = 1500; b.splashDamageRadius = 92; b.buildingDamageMultiplier = 0.3; b.width = 26; b.height = 34; b.trailLength = 11; b.trailWidth = 5.5; b.trailColor = RED; b.hitEffect = b.despawnEffect = $Fx.none; b.despawnHit = true; b.hitShake = 0; b.shootEffect = $Fx.shootBig2; b.smokeEffect = $Fx.shootBigSmoke2; b.hitSound = $Sounds.explosionTitan; b.hitSoundVolume = 0.5; b.hitSoundPitch = 1.15; b.hitSize = 16; b.status = StatusEffects.melting; b.statusDuration = 180; b.collidesGround = true; b.reflectable = true; b.drawSize = 120; b.lightColor = RED; })(SHELL);

/** the same gun, but it does not draw itself while something else draws the whole unit */
function quiet(w){
    let q = extend(Weapon, {draw(u, m){ if(HD[u.id] !== undefined && !HD[u.id].now) return; this.super$draw(u, m); }, drawOutline(u, m){ if(HD[u.id] !== undefined && !HD[u.id].now) return; this.super$drawOutline(u, m); }}); RU.copy(w, q); return q;
}
Events.on($EventType.ContentInitEvent, () => {
    OB = $Vars.content.unit("synapse-oblivion"); if(OB == null) return; if(vis.track) vis.track(OB);
    for(let i = 0; i < OB.weapons.size; i++){ let w = OB.weapons.get(i); if(String(w.name).indexOf("oblivion-maw") >= 0){ w.bullet = SHELL; $t1(i, w); } }
    OB.drawBody = false; OB.drawCell = false; OB.drawSoftShadow = false; OB.hovering = true; OB.canDrown = false; OB.shadowElevation = 0; OB.groundLayer = $Layer.legUnit + 1; OB.canAttack = true; if(STANCE != null) OB.stances.add(STANCE);
});
if(STANCE != null) Events.on($EventType.ContentInitEvent, () => { $t2(); });
const safe = (n, f) => $c15(f, n);
const clear = () => { S = {}; force = {}; for(let k in HD) delete HD[k]; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);
let tick = 0;
// the game lights a disc wider than the unit and paints the turrets white on every hit; a unit this size is always being hit, and its hexagon already shows the shield
Waking.run($Trigger.preDraw, safe("calm", () => { if(OB != null && $Vars.state.isGame()) vis.ofType(OB, $f16); }));
Waking.run($Trigger.update, safe("update", () => { if(OB == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = $Time.delta; if(!$Vars.headless) shadowOff(); vis.ofType(OB, $c17(dt)); if((tick += dt) > 300){ tick = 0; for(let id in S) if(S[id].u.dead || !S[id].u.isAdded()) delete S[id]; } }));
/** the engine's own shadow would show the old picture: it gets an empty one */
let off = false; function shadowOff(){ if(off || !load()) return; off = true; OB.shadowRegion = $Core.atlas.find("synapse-lazy-none"); OB.softShadowRegion = $Core.atlas.find("synapse-lazy-none"); }
const layer = (u, s) => s.k > 0.55 ? OB.groundLayer - 0.01 : $Layer.flyingUnitLow - 0.004;
function aura(u, s){       // the circle it hangs in: dim at rest, bright when it calls for something
    let g = 1 - s.k, sg = s.glow; s.glow = $Math.max(0, s.glow - 0.012 * $Time.delta); let a = 0.16 + 0.5 * sg + 0.14 * (u.isShooting ? 1 : 0); $Draw.z(layer(u, s) - 0.7); $Draw.blend(Blending.additive); RU.circle(u.x, u.y, 340 + 26 * sg, $Time.time * 0.16, GOLD, a * (0.35 + 0.65 * g), u.id, 8); RU.circle(u.x, u.y, 226, -$Time.time * 0.24, RED, a * 0.8 * (0.35 + 0.65 * g), u.id + 3, 0); $Draw.blend();
    if(sg > 0.05){ $Draw.z($Layer.flyingUnit + 0.9); let w = world(u, 0, 40); $Draw.blend(Blending.additive); RU.circle(w[0], w[1], 70 + 40 * sg, $Time.time * 1.4, PALE, sg * 0.8, u.id + 7, 6); $Draw.blend(); } $Draw.reset();
}
Waking.run($Trigger.draw, safe("draw", () => {
    if(OB == null || $Vars.headless) return; let c = $Core.camera, W = c.width / 2 + 620, H = c.height / 2 + 620;
    vis.ofType(OB, $c18(c, W, H));
    $Draw.reset();
}));

// ------------------------------------------------------------------------------------------------ the button for whoever flies one
const mine = () => { let p = $Vars.player, u = p == null ? null : p.unit(); return OB != null && $Vars.state.isGame() && u != null && !p.dead() && u.type == OB ? u : null; };
const flip = () => { let u = mine(); if(u != null){ let s = state(u); s.btn = !s.btn; } };
Events.on($EventType.ClientLoadEvent, () => { if($Vars.headless) return; $t4(); });
Waking.run($Trigger.update, () => { if($Vars.headless || $Vars.mobile || mine() == null || $Core.scene.hasField() || $Core.scene.hasDialog()) return; if($Core.input.keyTap(Binding.boost)) flip(); });

// v18.1: on its legs it is quick on its feet but slow to turn (the crawl's speed counted for turning too): whatever wants to turn it gets no more than this
const TURN = 0.32;
Waking.run($Trigger.afterGameUpdate, safe("turn", () => { if(OB == null) return; vis.ofType(OB, $f19); }));

/** a point of the resting picture follows the spine it lies on: returns the place in the unit's frame, for the tendrils */
let NEAR = {};
function follow(u, x, y){       // v18.1: always tied to the middle line of the spine, well inside its end, so that no root shows; the third number is how far that spine has turned
    let s = S[u.id]; if(s == null) return null; let key = x + "," + y, n = NEAR[key]; if(n === undefined){ n = null; let bd = 40; LEGS.forEach((l, j) => l.r.st.forEach((q, i) => { let d = $Mathf.dst(q[0] * l.sd, q[1], x, y); if(d < bd){ bd = d; n = [j, $Math.min(i, l.r.n - 4), l.sd]; } })); NEAR[key] = n; }
    if(n == null) return null; let P = s.P[n[0]], p = P[n[1]], q = P[n[1] + 1], r = LEGS[n[0]].r; if(p[0] == 0 && p[1] == 0) return [r.st[n[1]][0] * n[2], r.st[n[1]][1], 0]; return [p[0] * n[2], p[1], ($Math.atan2(q[1] - p[1], q[0] - p[0]) - r.h[n[1]]) * n[2] * 57.2958];
}
module.exports = {paint: paint, state: state, all: () => S, hidden: HD, force: () => force, stats: stats, LEGS: LEGS, follow: follow, nuke: nuke, SHELL: SHELL, stance: () => STANCE, crawl: CRAWL, layer: layer, bad: () => bad, world: world, type: () => OB, flip: flip};
function $t1(i, w){ try{ $b1(i, w); }catch(e){ $Log.err("[Synapse] oblivion turret: " + e); } }
function $b1(i, w){ OB.weapons.set(i, quiet(w)); }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){ [UnitStance.holdFire].forEach($f20); }
function $t3(f, n){ try{ $b3(f, n); }catch(e){ $Draw.reset(); if(bad++ < 4) $Log.err("[Synapse] oblivion " + n + ": " + e + " " + (e.lineNumber || "")); } }
function $b3(f, n){ f(); }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] oblivion button: " + e); } }
function $b4(){ $Vars.ui.hudGroup.fill(cons($f21)); }
function $c5(h, n){ return (q, k) => { let a = k == 0 ? h[0] : k == n - 1 ? h[n - 2] : $Math.atan2($Math.sin(h[k - 1]) + $Math.sin(h[k]), $Math.cos(h[k - 1]) + $Math.cos(h[k])), c = $Math.cos(a), s = $Math.sin(a), f = $c22(q, c, s); return [f(q[2], q[3]), f(q[4], q[5]), a]; }; }
function $c6(at){ return l => at.push(at[at.length - 1] + l); }
function $c7(sd){ return (r, i) => { let f = RIB.slice(0, i).filter($f23).length; LEGS.push({r: r, i: i, sd: sd, grp: (f + (sd > 0 ? 0 : 1)) % 2, order: 4 - f}); }; }
function $f8(){ return (null); }
function $f9(l){ return (l.r.st.map($f24)); }
function $c10(w, P, i, co, si, sd, u, c, z, ox, h, oy){ return (e, k) => { let dx = e[0] * w, dy = e[1] * w, lx = (P[i][0] + dx * co - dy * si) * sd, ly = P[i][1] + dx * si + dy * co; return k == 0 ? u.x + lx * c - ly * z + ox * (1 + h) : u.y + lx * z + ly * c + oy * (1 + h); }; }
function $c11(r, P, l, u, c, z, team){ return t => { let d = t[0], i = 0; while(i < r.n - 2 && r.at[i + 1] < d) i++; let f = (d - r.at[i]) / r.len[i], x = P[i][0] + (P[i + 1][0] - P[i][0]) * f, y = P[i][1] + (P[i + 1][1] - P[i][1]) * f, a = $Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), co = $Math.cos(a), si = $Math.sin(a), w = r.st[i][11], L = w * 0.42;
        let pt = $c25(x, co, si, l, y, u, c, z), quad = $c26(L, w, pt);
        $Draw.color(Tmp.c1.set(team).mul(0.8)); $Draw.alpha(1); quad(1.12); $Draw.color(team); quad(0.78); }; }
function $f12(e){ return (!e.dead); }
function $f13(b){ return (true); }
function $f14(){ return (null); }
function $c15(f, n){ return () => { $t3(f, n); }; }
function $f16(u){ u.shieldAlpha = $Math.min(u.shieldAlpha, 0.1); u.hitTime = $Math.min(u.hitTime, 0.15); }
function $c17(dt){ return u => step(u, dt); }
function $c18(c, W, H){ return u => { if($Math.abs(u.x - c.position.x) > W || $Math.abs(u.y - c.position.y) > H || u.inFogTo($Vars.player.team())) return; let s = state(u); aura(u, s); if(HD[u.id] !== undefined) return; paint(u, layer(u, s), true); }; }
function $f19(u){ let s = S[u.id]; if(s === undefined || s.u != u) return; let max = (s.k <= 0 ? 9 : 1.2 + (TURN - 1.2) * $Math.min(1, s.k * 1.6)) * $Time.delta; if(s.rot !== undefined && s.k > 0 && $Angles.angleDist(s.rot, u.rotation) > max) u.rotation = $Angles.moveToward(s.rot, u.rotation, max); let q = s.rot === undefined ? 0 : ((u.rotation - s.rot + 540) % 360 - 180) / $Math.max(0.05, $Time.delta); s.bend += (cl(-q * 0.9, -1, 1) - s.bend) * $Math.min(1, 0.05 * $Time.delta); s.rot = u.rotation; }
function $f20(){}
function $f21(t){ t.bottom(); t.marginBottom($Vars.mobile ? 120 : 70); t.visibility = boolp($f27); let b = t.button("Land", Styles.flatBordert, run(flip)).size(150, 46).get(); b.update(run($c28(b))); }
function $c22(q, c, s){ return (x, y) => { let dx = x - q[0], dy = y - q[1]; return [dx * c + dy * s, -dx * s + dy * c]; }; }
function $f23(q){ return (!q.still); }
function $f24(){ return ([0, 0, 0]); }
function $c25(x, co, si, l, y, u, c, z){ return (e, o, k) => { let lx = (x + e * co - o * si) * l.sd, ly = y + e * si + o * co; return k == 0 ? u.x + lx * c - ly * z : u.y + lx * z + ly * c; }; }
function $c26(L, w, pt){ return m => { let A = [[0, -0.24], [L, -0.24], [L - L, 0.2], [-L, 0.2]].map($c29(m, w)); $Fill.quad(pt(A[0][0], A[0][1], 0), pt(A[0][0], A[0][1], 1), pt(A[1][0], A[1][1], 0), pt(A[1][0], A[1][1], 1), pt(A[2][0], A[2][1], 0), pt(A[2][0], A[2][1], 1), pt(A[3][0], A[3][1], 0), pt(A[3][0], A[3][1], 1)); }; }
function $f27(){ return (mine() != null && $Vars.ui.hudfrag.shown); }
function $c28(b){ return () => { let u = mine(); if(u != null) b.setText(state(u).btn ? "Take off" : "Land"); }; }
function $c29(m, w){ return p => [p[0] * m, p[1] * w * m]; }
})();
