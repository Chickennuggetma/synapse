// v14.41: The Burning God - a boss drawn entirely here, from smooth high-resolution layers (tools/gen_v157.py) and
// procedural geometry, so it looks unlike anything else in the game:
//  * the great eye: a lit eyeball with lava veins; its iris and slit pupil turn on the sphere (foreshortened as they
//    roll toward the edge) and ALWAYS look at the player - your unit, or the camera when you have none - with smooth
//    pursuit and small saccades; wet highlights stay fixed while the iris moves; it blinks rarely and slowly with
//    charred, ember-cracked lids; it breathes;
//  * a living corona of flame tongues (per-vertex gradients, noise-driven) and a heat glow;
//  * three tilted, precessing rings of dark metal with a molten core; they pass behind and in front of the eye (depth
//    sorted) and carry six great eyes and a crowd of small blinking eyelets. The six great eyes each track the nearest
//    enemy building or unit and fire burning lances at it; the eyelets watch the player;
//  * the Gaze (json weapon): a long charge - the iris flares and the pupil narrows to a thread - then a huge beam;
//  * heat: enemies near it burn, enemy blocks nearby catch fire;
//  * v14.42: it summons Burning Eyes (2 every 15 s, up to 8 alive), little eyes drawn the same way that hunt for it;
//    it reveres the Ascendant: when YOU control an Ascendant its great pupil (and every eyelet's) dilates wide, and
//    neither it nor its eyes will target an Ascendant - any hit from its brood on one is undone.
const $Color = Color, $Math = Math, $Tmp = Tmp, $Fx = Fx, $Log = Log, $Units = Units, $Mathf = Mathf, $Time = Time, $Vars = Vars, $Angles = Angles, $Draw = Draw, $Fill = Fill, $Layer = Layer;
(function(){
const R = 96;                                        // eye radius (world units)
const RINGS = [{r: 1.62, tilt: 0.34, a0: -20, prec: 0.010, spd: 0.0040}, {r: 1.86, tilt: 0.5, a0: 25, prec: -0.007, spd: -0.0032},
               {r: 2.1, tilt: 0.24, a0: 70, prec: 0.005, spd: 0.0026}];
const EYELETS = 8, LANCE_R = 600, HEAT_R = R * 2.2;
const C = {white: $Color.valueOf("fff6e0"), gold: $Color.valueOf("ffd36a"), orange: $Color.valueOf("ff8a2c"), red: $Color.valueOf("d8301a"),
           deep: $Color.valueOf("5a0c06"), metal: $Color.valueOf("2c2226"), metalLit: $Color.valueOf("6a5254"), molten: $Color.valueOf("ff9a3c"),
           glow: $Color.valueOf("ff5a1e"), clear: $Color.valueOf("ff5a1e00"), black: $Color.valueOf("080202")};
let R_ = {};                                         // regions
let st = {};                                          // unit id -> state
let enraged = null;
const tmp = new Vec2(), tmp2 = new Vec2();
let Simplex = null; try{ Simplex = Packages.arc.util.noise.Simplex; }catch(e){}
function noise(sd, x, y){ return Simplex != null ? Simplex.noise2d(sd, 2, 0.5, 1, x, y) : 0.5 + 0.25 * $Math.sin(x * 3.1 + sd) + 0.25 * $Math.sin(y * 2.3 + sd * 2); }
function ca(c, a){ $Tmp.c1.set(c); $Tmp.c1.a = a; return $Tmp.c1; }
function dimc(d){ $Tmp.c3.set(d, d, d, 1); return $Tmp.c3; }

let lance = new LaserBulletType(900);
lance.length = LANCE_R; lance.width = 22; lance.lifetime = 18; lance.status = StatusEffects.burning; lance.statusDuration = 300;
lance.buildingDamageMultiplier = 0.5; lance.hitEffect = $Fx.hitMeltdown; lance.sideAngle = 25; lance.sideWidth = 1.2; lance.sideLength = 40;
try{ lance.colors[0] = $Color.valueOf("ff3c1e66"); lance.colors[1] = $Color.valueOf("ff8a3c"); lance.colors[2] = $Color.valueOf("fff0c0"); }catch(e){}

let god = extend(UnitType, "burning-god", {
    update(unit){
        this.super$update(unit);
        try{ think(unit); }catch(e){ if(!this._err){ this._err = true; $Log.err("[Synapse] burning god: " + e); } }
    },
    draw(unit){
        try{ drawGod(unit); }catch(e){ if(!this._derr){ this._derr = true; $Log.err("[Synapse] burning god draw: " + e + " line " + e.lineNumber + " " + e.stack); } }
    },
    drawShadow(unit){}, drawSoftShadow(unit){}
});
god.constructor = prov(() => UnitEntity.create());
const ASC = "synapse-ascendant";
const isAsc = u => u != null && u.type != null && u.type.name == ASC;
function reverentAI(){
    return extend(FlyingAI, {
        target(x, y, range, air, ground){
            let me = this.unit;          // (the field wins over the unit() accessor in Rhino)
            return $Units.closestTarget(me.team, x, y, range, $c1(air, ground), $c2(ground));
        }
    });
}
god.aiController = prov(reverentAI);

// the Burning Eye: a summoned minion, drawn like the god's own eyes
let minion = extend(UnitType, "burning-eye", {
    draw(unit){ try{ drawMinion(unit); }catch(e){ if(!this._derr){ this._derr = true; $Log.err("[Synapse] burning eye draw: " + e); } } },
    drawShadow(unit){}, drawSoftShadow(unit){}
});
minion.constructor = prov(() => UnitEntity.create());
minion.aiController = prov(reverentAI);
const MINION_EVERY = 900, MINION_MAX = 8;

function region(n){ return R_[n] || (R_[n] = Core.atlas.find("synapse-burning-god-" + n)); }
function S(unit){
    let s = st[unit.id];
    if(s == null){
        s = st[unit.id] = {lx: 0, ly: 0, sx: 0, sy: 0, sac: 0, blink: 0, nextBlink: 300 + $Mathf.random(400), heat: 0, fire: 0, eyes: []};
        for(let i = 0; i < 6; i++) s.eyes.push({t: null, cd: 60 + i * 25, lx: 0, ly: 0, flash: 0});
        s.lets = []; for(let i = 0; i < RINGS.length * EYELETS; i++) s.lets.push({b: 0, nb: $Mathf.random(600)});
    }
    return s;
}

// ------------------------------------------------------------------ geometry
function ringAngle(i){ return RINGS[i].a0 + $Time.time * RINGS[i].prec * 57.3; }
/** ring i, parameter t (radians) -> world point in tmp, returns depth (-1 back .. 1 front) */
function ringPoint(unit, i, t, out){
    let g = RINGS[i], a = ringAngle(i) * $Mathf.degRad, rr = g.r * R;
    let px = $Math.cos(t) * rr, py = $Math.sin(t) * rr * g.tilt;
    out.set(unit.x + px * $Math.cos(a) - py * $Math.sin(a), unit.y + px * $Math.sin(a) + py * $Math.cos(a));
    return -$Math.sin(t);                           // the lower half of the ellipse is nearer the viewer
}
function eyeT(i, k){ return $Time.time * RINGS[i].spd * 57.3 * $Mathf.degRad + k * $Math.PI + i * 1.1; }
function letT(i, k){ return $Time.time * RINGS[i].spd * 57.3 * $Mathf.degRad + (k + 0.5) * $Math.PI * 2 / EYELETS + i * 1.1; }

// ------------------------------------------------------------------ behaviour
function viewer(){
    let p = $Vars.player != null ? $Vars.player.unit() : null;
    if(p != null && !p.dead && p.isAdded()) return p;
    return Core.camera.position;
}
function think(unit){
    let s = S(unit), dt = $Time.delta;
    // main eye: smooth pursuit of the viewer, small saccades
    let v = viewer(), m = unit.mounts.length > 0 ? unit.mounts[0] : null, charging = m != null && m.charging;
    s.dil = $Mathf.lerpDelta(s.dil || 0, isAsc($Vars.player != null ? $Vars.player.unit() : null) ? 1 : 0, 0.04);
    // summon Burning Eyes
    s.sum = (s.sum == null ? 300 : s.sum) - dt;
    if(s.sum <= 0 && !$Vars.net.client()){
        s.sum = MINION_EVERY;
        s.brood = (s.brood || []).filter($f3);
        for(let i = 0; i < 2 && s.brood.length < MINION_MAX; i++){
            let a = $Mathf.random(360), r = R * 1.3;
            let b = minion.spawn(unit.team, unit.x + $Angles.trnsx(a, r), unit.y + $Angles.trnsy(a, r));
            if(b != null){ s.brood.push(b); $Fx.spawnShockwave.at(b.x, b.y, 40); }
        }
    }
    let tx = v.x - unit.x, ty = v.y - unit.y;
    if(charging){ tx = $Angles.trnsx(unit.rotation, 400); ty = $Angles.trnsy(unit.rotation, 400); }
    s.sac -= dt;
    if(s.sac <= 0){ s.sac = 50 + $Mathf.random(140); s.sx = $Mathf.range(R * 0.05); s.sy = $Mathf.range(R * 0.05); }
    let d = $Math.max(1, $Math.sqrt(tx * tx + ty * ty)), k = $Math.min(1, d / (R * 5)) * R * 0.2;
    let gx = tx / d * k + s.sx, gy = ty / d * k + s.sy;
    s.lx = $Mathf.lerpDelta(s.lx, gx, charging ? 0.25 : 0.09); s.ly = $Mathf.lerpDelta(s.ly, gy, charging ? 0.25 : 0.09);
    // blink (rare and slow)
    s.nextBlink -= dt;
    if(s.nextBlink <= 0 && s.blink <= 0 && !charging){ s.blink = 0.0001; s.nextBlink = 420 + $Mathf.random(700); }
    if(s.blink > 0){ s.blink += dt / 70; if(s.blink >= 1) s.blink = 0; }
    for(let i = 0; i < s.lets.length; i++){
        let l = s.lets[i]; l.nb -= dt;
        if(l.nb <= 0 && l.b <= 0){ l.b = 0.0001; l.nb = 200 + $Mathf.random(700); }
        if(l.b > 0){ l.b += dt / 25; if(l.b >= 1) l.b = 0; }
    }
    // the six great eyes: track and burn
    let rage = enraged != null && unit.hasEffect(enraged);
    for(let i = 0; i < 6; i++){
        let e = s.eyes[i], ri = $Math.floor(i / 2), kk = i % 2;
        ringPoint(unit, ri, eyeT(ri, kk), tmp);
        let ex = tmp.x, ey = tmp.y;
        if(e.t == null || $Units.invalidateTarget(e.t, unit.team, ex, ey, LANCE_R) || $Mathf.chance(0.01 * dt)){
            e.t = $Units.closestTarget(unit.team, ex, ey, LANCE_R, $f4, $f5);
        }
        let lx = 0, ly = 0;
        if(e.t != null){ let dx = e.t.x - ex, dy = e.t.y - ey, dd = $Math.max(1, $Math.sqrt(dx * dx + dy * dy)); lx = dx / dd; ly = dy / dd; }
        else { let dx = v.x - ex, dy = v.y - ey, dd = $Math.max(1, $Math.sqrt(dx * dx + dy * dy)); lx = dx / dd * 0.6; ly = dy / dd * 0.6; }
        e.lx = $Mathf.lerpDelta(e.lx, lx, 0.12); e.ly = $Mathf.lerpDelta(e.ly, ly, 0.12);
        e.flash = $Math.max(0, e.flash - dt / 20);
        e.cd -= dt * (rage ? 1.35 : 1);
        if(e.t != null && e.cd <= 0){
            e.cd = 150 + $Mathf.random(70); e.flash = 1;
            if(!$Vars.net.client()) lance.create(unit, unit.team, ex, ey, $Angles.angle(ex, ey, e.t.x, e.t.y));
            $Fx.hitMeltdown.at(ex, ey);
        }
    }
    // heat: burning near it, fires on enemy blocks
    s.heat -= dt;
    if(s.heat <= 0 && !$Vars.net.client()){
        s.heat = 30;
        $Units.nearbyEnemies(unit.team, unit.x - HEAT_R, unit.y - HEAT_R, HEAT_R * 2, HEAT_R * 2, $c6(unit));
        if($Mathf.chance(0.5)){
            let b = $Vars.indexer.findEnemyTile(unit.team, unit.x, unit.y, HEAT_R, $f7);
            if(b != null) Fires.create(b.tile);
        }
    }
    if($Mathf.chanceDelta(0.25)) ember.at(unit.x + $Mathf.range(R * 1.1), unit.y + $Mathf.range(R * 1.1));
}
let ember = new Effect(90, cons(e => {
    $Draw.blend(Blending.additive);
    $Draw.color(C.gold, C.red, e.fin());
    $Draw.alpha(e.fout() * 0.9);
    $Fill.circle(e.x + $Mathf.sin(e.time * 0.08 + e.id) * 6, e.y + e.fin() * 46, 2.2 * e.fout() + 0.4);
    $Draw.blend();
}));
ember.layer = $Layer.flyingUnit + 2;

// ------------------------------------------------------------------ drawing
function quadG(x1, y1, c1, x2, y2, c2, x3, y3, c3, x4, y4, c4){ $Fill.quad(x1, y1, c1, x2, y2, c2, x3, y3, c3, x4, y4, c4); }
function fb(c, a){ return $Tmp.c1.set(c).mulA(a).toFloatBits(); }

// flat tones like the sprites': every ring is a band of plates with an ink outline, lit from above; some plates glow
const TN = ["565666", "6e7080", "989aa4", "b0b9c0"].map(c => $Color.valueOf(c).toFloatBits()), TB = ["48485a", "5c5d6e", "7a7c8a", "8d939d"].map(c => $Color.valueOf(c).toFloatBits());
const FT = {a: $Color.valueOf("ffa664").toFloatBits(), b: $Color.valueOf("d06b53").toFloatBits(), c: $Color.valueOf("ffd37f").toFloatBits(), d: $Color.valueOf("8c3f48").toFloatBits()};
const SEAM = [0, 0, 0, 0, 0], SEG = 144, RP = []; for(let k = 0; k <= SEG; k++) RP.push([0, 0, 0, 0, 0, 0]);
function band(p, q, a, b, c){ quadG(p[0] + p[2] * p[4] * a, p[1] + p[3] * p[4] * a, c, q[0] + q[2] * q[4] * a, q[1] + q[3] * q[4] * a, c, q[0] + q[2] * q[4] * b, q[1] + q[3] * q[4] * b, c, p[0] + p[2] * p[4] * b, p[1] + p[3] * p[4] * b, c); }
function drawRing(unit, i, front, z){
    $Draw.z(z); $Draw.color();
    let g = RINGS[i], T = front ? TN : TB, ang = ringAngle(i) * $Mathf.degRad, ca_ = $Math.cos(ang), sa_ = $Math.sin(ang), spin = $Time.time * g.spd, step = $Math.PI * 2 / SEG;
    let off = (spin / step) % 1, base = $Math.floor(spin / step);      // the plates travel along the ring together with its eyes
    for(let k = 0; k <= SEG; k++){
        let t = (k + off) * step, c = $Math.cos(t), s = $Math.sin(t), px = c * g.r * R, py = s * g.r * R * g.tilt, nx = c * g.tilt, ny = s, l = $Math.sqrt(nx * nx + ny * ny), o = RP[k]; nx /= l; ny /= l;
        o[0] = unit.x + px * ca_ - py * sa_; o[1] = unit.y + px * sa_ + py * ca_; o[2] = nx * ca_ - ny * sa_; o[3] = nx * sa_ + ny * ca_; o[4] = 6.6 * (0.66 + 0.34 * $Math.abs(c)) * (front ? 1.08 : 0.92); o[5] = -s;
    }
    for(let pass = 0; pass < 2; pass++) for(let k = 0; k < SEG; k++){
        let p = RP[k], q = RP[k + 1]; if((p[5] + q[5] > 0) != front) continue;
        if(pass == 0){ band(p, q, -1.14, 1.14, T[0]); continue; }
        let id = ((k - base) % SEG + SEG) % SEG, pl = $Math.floor(id / 6), m = id % 6, h = (pl * 37 + i * 11) % 9, up = p[3] - p[2] * 0.45 > 0 ? 1 : -1;
        band(p, q, -up, -up * 0.2, T[1]); band(p, q, -up * 0.2, up * 0.36, T[2]); band(p, q, up * 0.36, up, T[3]);
        if(h < 3 && m > 1 && m < 5){ band(p, q, -0.36, 0.3, T[0]); band(p, q, -0.24, 0.02, FT.b); band(p, q, 0.02, 0.2, FT.a); }
        else if(h < 5 && m == 3) band(p, q, -0.4, 0.5, T[0]);
        else if(h < 7 && (m == 2 || m == 4)) band(p, q, -0.75, -0.3, T[0]);
        if(m == 0){ let e = SEAM; for(let j = 0; j < 5; j++) e[j] = p[j] + (q[j] - p[j]) * 0.34; band(p, e, -1, 1, T[0]); }
    }
}

function drawEyelet(x, y, size, lookX, lookY, blink, dim, iris, flash, dil){
    dil = dil || 0; let q = iris ? "" : "-s", off = size * 0.1, ox = lookX * off, oy = lookY * off, w = size * 0.11 * (1 - dil) + size * 0.32 * dil, h = size * 0.33;
    $Draw.color(dimc(dim)); $Draw.rect(region("eyelet" + q), x, y, size * 1.02, size * 1.02);
    $Draw.color(); $Draw.rect(region("eyelet-iris" + q), x + ox, y + oy, size * 0.48, size * 0.48);
    $Draw.rect(region("eyelet-pupil" + q), x + ox * 1.5, y + oy * 1.5, w, h);
    if(flash > 0){ $Draw.blend(Blending.additive); $Draw.color(C.gold, flash * 0.8); $Fill.poly(x + ox, y + oy, 8, size * 0.235, 22.5); $Draw.blend(); }
    if(blink > 0){
        let c = $Math.sin(blink * $Math.PI) * 0.68, lid = region("eyelet-lid"); $Draw.color(dimc(dim));
        $Draw.rect(lid, x, y + size * 0.34 - size * c / 2, size * 0.68, size * c); $Draw.rect(lid, x, y - size * 0.34 + size * c / 2, size * 0.68, -size * c);
    }
    $Draw.color();
}

/** tongues of flat color, each layer brighter and shorter; they grow, bend and die down */
function tongues(x, y, r0, len, k, sd, col, t, grow){
    for(let j = 0; j < k; j++){
        let a = (j + 0.35 * $Math.sin(j * 12.9898 + sd)) / k * $Math.PI * 2 + t * 0.0016 * (sd % 2 == 0 ? 1 : -1), n = noise(sd + 5, j * 1.7, t * 0.011 + sd), L = len * $Mathf.clamp((n - 0.2) * 1.9, 0.15, 1.25) * grow;
        let w = $Math.PI / k * 1.25, bend = 0.10 + 0.13 * $Math.sin(t * 0.022 + j * 1.3 + sd), oc = 0.96 + 0.045 * $Math.cos(8 * a), r = r0 * oc;
        let ax = x + $Math.cos(a - w) * r, ay = y + $Math.sin(a - w) * r, bx = x + $Math.cos(a + w) * r, by = y + $Math.sin(a + w) * r, m1 = a + bend * 0.3, rm = r + L * 0.5, ww = w * 0.5;
        let cx = x + $Math.cos(m1 - ww) * rm, cy = y + $Math.sin(m1 - ww) * rm, dx = x + $Math.cos(m1 + ww) * rm, dy = y + $Math.sin(m1 + ww) * rm, ex = x + $Math.cos(a + bend) * (r + L), ey = y + $Math.sin(a + bend) * (r + L);
        quadG(ax, ay, col, cx, cy, col, dx, dy, col, bx, by, col); quadG(cx, cy, col, ex, ey, col, ex, ey, col, dx, dy, col);
    }
}
function drawCorona(unit, charge){
    let t = $Time.time, g = 1 + charge * 0.7; $Draw.color();
    tongues(unit.x, unit.y, R * 0.96, R * 0.64, 34, 1, FT.d, t, g); tongues(unit.x, unit.y, R * 0.96, R * 0.46, 38, 2, FT.b, t, g); tongues(unit.x, unit.y, R * 0.96, R * 0.3, 42, 3, FT.a, t, g); tongues(unit.x, unit.y, R * 0.96, R * 0.16, 46, 4, FT.c, t, g);
}

function drawGod(unit){
    let s = S(unit), x = unit.x, y = unit.y, t = $Time.time;
    let m = unit.mounts.length > 0 ? unit.mounts[0] : null, charge = m != null && m.charging ? $Math.max(0.15, m.charge) : 0;
    let rage = enraged != null && unit.hasEffect(enraged);
    let Z = $Layer.flyingUnit;
    // shadow far below, soft
    $Draw.z(Z - 4);
    $Fill.light(x - 24, y - 30, 40, R * 1.6, $Tmp.c1.set(0, 0, 0, 0.32), $Tmp.c2.set(0, 0, 0, 0));
    // heat glow
    $Draw.z(Z - 1);
    $Draw.blend(Blending.additive);
    $Fill.light(x, y, 48, R * (2.7 + charge * 0.8), ca(C.glow, 0.42 + 0.12 * $Mathf.absin(t, 30, 1) + charge * 0.3), C.clear);
    $Draw.blend();
    Drawf.light(x, y, R * 6, C.orange, 0.85);
    // rings and great eyes: back halves
    for(let i = 0; i < RINGS.length; i++) drawRing(unit, i, false, Z - 0.6 + i * 0.01);
    drawRingEyes(unit, s, false, Z - 0.5);
    // corona behind the eyeball
    $Draw.z(Z - 0.3);
    drawCorona(unit, charge + (rage ? 0.35 : 0));
    // the eyeball
    $Draw.z(Z);
    let br = 1 + 0.012 * $Mathf.sin(t * 0.025), ER = R * br;
    $Draw.color();
    $Draw.rect(region("eye"), x, y, ER * 2, ER * 2);
    // iris on the sphere: foreshortened along the gaze direction
    let ox = s.lx, oy = s.ly, off = $Math.sqrt(ox * ox + oy * oy) / ER;
    let ID = ER * (1.13 + charge * 0.07);
    $Draw.rect(region("iris"), x + ox, y + oy, ID, ID, 8 * $Mathf.sin(t * 0.004));
    $Draw.blend(Blending.additive); $Draw.color(rage ? C.white : C.gold, 0.04 + charge * 0.55 + 0.05 * $Mathf.absin(t, 9, 1)); $Draw.rect(region("iris"), x + ox, y + oy, ID, ID, 8 * $Mathf.sin(t * 0.004)); $Draw.blend();
    // the slit: a thread while the Gaze charges, wide open for an Ascendant
    let dil = s.dil || 0, pw = ID * (0.15 - charge * 0.1 + 0.012 * $Mathf.absin(t, 40, 1)) * (1 - dil) + ID * 0.6 * dil;
    $Draw.color(); $Draw.rect(region("pupil"), x + ox * 1.3, y + oy * 1.3, pw, ID * 0.68);
    // slow blink
    if(s.blink > 0){
        let c = $Math.sin(s.blink * $Math.PI);
        $Draw.rect(region("lid"), x, y + ER - ER * c, ER * 2, ER * 2 * c);
        $Draw.rect(region("lid"), x, y - ER + ER * c, ER * 2, -ER * 2 * c);
    }
    // charge: a gathering ring of light round the iris
    if(charge > 0){
        $Draw.blend(Blending.additive);
        $Draw.color(C.white, charge);
        Lines.stroke(3 * charge);
        Lines.circle(x + ox, y + oy, ID * 0.5 * (1.6 - charge * 0.6));
        $Draw.blend();
    }
    // rings and great eyes: front halves
    for(let i = 0; i < RINGS.length; i++) drawRing(unit, i, true, Z + 0.4 + i * 0.01);
    drawRingEyes(unit, s, true, Z + 0.5);
    $Draw.reset();
}

function drawRingEyes(unit, s, front, z){
    $Draw.z(z);
    let v = viewer();
    for(let i = 0; i < RINGS.length; i++){
        for(let k = 0; k < EYELETS; k++){
            let dep = ringPoint(unit, i, letT(i, k), tmp);
            if((dep > 0) != front) continue;
            let dx = v.x - tmp.x, dy = v.y - tmp.y, dd = $Math.max(1, $Math.sqrt(dx * dx + dy * dy));
            drawEyelet(tmp.x, tmp.y, R * 0.15 * (1 + dep * 0.15), dx / dd, dy / dd, s.lets[i * EYELETS + k].b, 0.6 + 0.4 * (0.5 + 0.5 * dep), false, 0, s.dil);
        }
        for(let kk = 0; kk < 2; kk++){
            let e = s.eyes[i * 2 + kk];
            let dep = ringPoint(unit, i, eyeT(i, kk), tmp);
            if((dep > 0) != front) continue;
            let sz = R * 0.4 * (1 + dep * 0.18);
            // a molten socket ring
            $Draw.blend(Blending.additive);
            $Fill.light(tmp.x, tmp.y, 24, sz * 0.85, ca(C.glow, 0.35 + e.flash * 0.5), C.clear);
            $Draw.blend();
            drawEyelet(tmp.x, tmp.y, sz, e.lx, e.ly, 0, 0.75 + 0.25 * (0.5 + 0.5 * dep), true, e.flash, s.dil);
        }
    }
}

function drawMinion(unit){
    let x = unit.x, y = unit.y, t = $Time.time, sz = unit.hitSize * 1.9;
    let pu = $Vars.player != null ? $Vars.player.unit() : null;
    let dil = isAsc(pu) ? 1 : 0;
    $Draw.z($Layer.flyingUnit - 1);
    $Fill.light(x - 10, y - 12, 20, sz * 0.6, $Tmp.c1.set(0, 0, 0, 0.25), $Tmp.c2.set(0, 0, 0, 0));
    $Draw.blend(Blending.additive);
    $Fill.light(x, y, 24, sz * (0.95 + 0.08 * $Mathf.absin(t + unit.id, 6, 1)), ca(C.glow, 0.4), C.clear);
    $Draw.blend(); $Draw.color(); tongues(x, y, sz * 0.47, sz * 0.42, 13, 1, FT.d, t * 2 + unit.id * 50, 1); tongues(x, y, sz * 0.47, sz * 0.3, 15, 2, FT.b, t * 2 + unit.id * 50, 1); tongues(x, y, sz * 0.47, sz * 0.18, 17, 3, FT.a, t * 2 + unit.id * 50, 1);
    $Draw.blend();
    $Draw.z($Layer.flyingUnit);
    let lx = 0, ly = 0;
    if(unit.isShooting){ let dx = unit.aimX - x, dy = unit.aimY - y, dd = $Math.max(1, $Math.sqrt(dx * dx + dy * dy)); lx = dx / dd; ly = dy / dd; }
    else { let v = viewer(), dx = v.x - x, dy = v.y - y, dd = $Math.max(1, $Math.sqrt(dx * dx + dy * dy)); lx = dx / dd * 0.7; ly = dy / dd * 0.7; }
    drawEyelet(x, y, sz, lx, ly, 0, 1, true, unit.isShooting ? 0.3 : 0, dil);
    $Draw.reset();
}
let spare = new ObjectSet();
spare.add(lance);
Events.on(EventType.ContentInitEvent, () => {
    enraged = $Vars.content.statusEffect("synapse-enraged");
    god.weapons.each($f8);
    minion.weapons.each($f9);
});
// the brood never hurts an Ascendant: whatever its fire does to one is undone at once
try{
    require("kit").onDamageF("bg-spare", {bullet: bt => spare.contains(bt)}, (e, b, u) => { if(isAsc(u) && b != null) u.heal($Math.max(b.damage, b.type.splashDamage)); });
}catch(e){ $Log.err("[Synapse] burning god spare hook: " + e); }
Events.on(EventType.WorldLoadEvent, () => { for(let k in st) delete st[k]; });
module.exports = {god: god, minion: minion, state: st, isAsc: isAsc};
function $c1(air, ground){ return u => u.checkTarget(air, ground) && !isAsc(u); }
function $c2(ground){ return b => ground; }
function $f3(b){ return (b.isAdded() && !b.dead); }
function $f4(u){ return (!u.dead && !isAsc(u)); }
function $f5(b){ return (true); }
function $c6(unit){ return u => {
            if(u.within(unit, HEAT_R) && !isAsc(u)){ u.apply(StatusEffects.burning, 120); u.damage(80); }
        }; }
function $f7(bb){ return (true); }
function $f8(w){ return (spare.add(w.bullet)); }
function $f9(w){ return (spare.add(w.bullet)); }
})();
