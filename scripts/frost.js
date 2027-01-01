// v8.0: the Frost line (Rime..Absolute Zero). Freezing attacks for a naval line:
//   shard guns and sleet chill (synapse-chilled); snowball mortars leave frost clouds; the icicle lance freezes the
//   first unit it pierces; frost lasers freeze a target hit three times in four seconds; marker weapons call an
//   icefall, an avalanche, a blizzard, and (Absolute Zero) a gigantic pillar of snowflakes, ice and snow that plays
//   sounds/blizzard.ogg.
// Frozen units carry the synapse-frozen status and are drawn sealed in a diamond-shaped crystal that cracks and
// shatters when they break out. Freeze time shrinks with size (big units break out sooner; bosses at half). Units
// immune to synapse-frozen never freeze; the Forge fire mechs are (gen_v85), and they take no slows from this line either.
const $Math = Math, $Vars = Vars, $Mathf = Mathf, $Draw = Draw, $Lines = Lines, $Angles = Angles, $Fill = Fill, $Effect = Effect, $Layer = Layer, $Time = Time, $Log = Log;
let war = require("sparwar");
let kit = require("kit");
let vis = require("vis");
const NAMES = [];      // v19.2: the frost boats (Frostling to Absolute Zero) are out of the game; the frost itself stays for the Ice Mage and frozen buildings
const PRIMARY = {icefall: 6, avalanche: 7, blizzard: 8, zero: 9};
function C(h){ return Color.valueOf(h); }
const ICE = C("8cd8ff"), ICED = C("3a86c4"), ICEL = C("e0f7ff"), SNOW = C("f4fbff"), DEEP = C("2a5d8c"), WHITE = C("ffffff");
let FROZEN = null, CHILLED = null;
let tierOf = new ObjectMap();
let clouds = [], icicles = [], slides = [], storms = [], pillars = [], decals = [];
let seen = {}, bite = {};
let tmp = new Vec2();

function dmgOf(t){ return 40 * $Math.pow(2.45, t) * (t >= 7 ? 0.4 : 1); }   // v14.62: tiers 8-10 x0.4 (measured at 2.1-2.8x)
function srv(){ return !$Vars.net.client(); }
function ok(o, team){ return o != null && o.team != team && !o.dead && !war.isProtected(o); }
function enemies(team, x, y, r, f){ Units.nearbyEnemies(team, x, y, r, cons($c5(team, f))); }
// v8.0.2: damage is spread over a few ticks (spread) instead of landing on every target in one frame. A big burst used
// to destroy dozens of units and buildings on the same frame, and all their death sounds stacked into one ear-splitting bang.
let pending = [];
function hurt(team, x, y, r, dmg, spread){
    if(!srv()) return;
    spread = spread || 0;
    enemies(team, x, y, r, o => { if(spread > 0) pending.push({o: o, team: team, d: dmg, t: $Math.random() * spread}); else o.damage((dmg) * 0.95 /*v86*/); });
    $Vars.indexer.allBuildings(x, y, r, cons(b => {
        if(b.team != team && !war.isProtected(b)) require("bstatus").apply(b, "frozen", 90 + $Math.min(240, dmg / 40));   // v8.8: big frost attacks freeze buildings
        if(b.team == team || war.isProtected(b)) return;
        if(spread > 0) pending.push({b: b, team: team, d: dmg * 0.5, t: $Math.random() * spread}); else b.damage(team,(dmg * 0.5) * 0.95 /*v86*/);
    }));
}
function flushPending(dt){
    for(let i = pending.length - 1; i >= 0; i--){
        let e = pending[i];
        if((e.t -= dt) > 0) continue;
        pending.splice(i, 1);
        if(e.o != null){ if(!e.o.dead) e.o.damage((e.d) * 0.95 /*v86*/); }
        else if(e.b != null && e.b.isValid()) e.b.damage(e.team,(e.d) * 0.95 /*v86*/);
    }
}
function immune(u){ return u == null || u.dead || FROZEN == null || u.type.immunities.contains(FROZEN); }
function freeze(u, base){
    if(!srv() || immune(u)) return;
    let k = $Mathf.clamp(18 / (u.hitSize + 6), 0.15, 1);
    if(u.isBoss()) k *= 0.5;
    let d = base * 60 * k;
    if(u.hasEffect(FROZEN) && u.getDuration(FROZEN) >= d) return;
    u.apply(FROZEN, d);
    u.vel.setZero();
}
function chill(u, secs){ if(srv() && u != null && !u.dead && CHILLED != null && !u.type.immunities.contains(CHILLED)) u.apply(CHILLED, secs * 60); }

// ---------------------------------------------------------------------------------------------------- drawing helpers
function flake(x, y, r, rot, a){
    $Draw.alpha(a);
    $Lines.stroke($Math.max(0.6, r * 0.18));
    for(let i = 0; i < 3; i++){
        let ang = rot + i * 60;
        $Lines.lineAngleCenter(x, y, ang, r * 2);
        if(r > 2.2) for(let s = -1; s <= 1; s += 2){
            let bx = x + $Angles.trnsx(ang, r * 0.6 * s), by = y + $Angles.trnsy(ang, r * 0.6 * s);
            $Lines.lineAngle(bx, by, ang + (s > 0 ? 0 : 180) + 40, r * 0.38);
            $Lines.lineAngle(bx, by, ang + (s > 0 ? 0 : 180) - 40, r * 0.38);
        }
    }
}
function diamond(x, y, w, h, rot){   // a long ice spike pointing along rot
    let c = $Mathf.cosDeg(rot), s = $Mathf.sinDeg(rot);
    let tx = x + c * h, ty = y + s * h, bx = x - c * h * 0.35, by = y - s * h * 0.35;
    let lx = x - s * w, ly = y + c * w, rx = x + s * w, ry = y - c * w;
    $Draw.color(ICEL); $Fill.tri(tx, ty, lx, ly, x, y); $Fill.tri(bx, by, lx, ly, x, y);
    $Draw.color(ICE); $Fill.tri(tx, ty, rx, ry, x, y); $Fill.tri(bx, by, rx, ry, x, y);
}
const FX = {
    shard: new $Effect(26, cons(e => {
        $Draw.color(ICEL, ICE, e.fin());
        for(let i = 0; i < 6; i++){ let a = $Mathf.randomSeed(e.id + i, 360), d = e.finpow() * (6 + e.rotation);
            $Fill.square(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), 1.4 * e.fout() + 0.3, a + e.time * 4); }
        $Draw.reset();
    })),
    shatter: new $Effect(48, 300, cons(e => {
        let r = e.rotation;
        $Draw.color(WHITE, ICE, e.fin()); $Lines.stroke(2.5 * e.fout()); $Lines.circle(e.x, e.y, r * (0.4 + e.finpow()));
        for(let i = 0; i < 14; i++){
            let a = $Mathf.randomSeed(e.id + i, 360), d = r * (0.3 + 1.2 * e.finpow()) * $Mathf.randomSeed(e.id + i * 7, 0.6, 1.2);
            $Draw.color(ICEL, ICE, $Mathf.randomSeed(e.id + i * 3)); $Draw.alpha(e.fout());
            let s = $Math.max(1, r * 0.12) * e.fout() + 0.5;
            $Fill.poly(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), 4, s, a + e.time * 6);
        }
        $Draw.reset();
    })),
    puff: new $Effect(60, 300, cons(e => {
        for(let i = 0; i < 10; i++){
            let a = $Mathf.randomSeed(e.id + i, 360), d = e.rotation * e.finpow() * $Mathf.randomSeed(e.id + i * 5, 0.4, 1);
            $Draw.color(SNOW); $Draw.alpha(0.55 * e.fout());
            $Fill.circle(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), e.rotation * 0.25 * (0.5 + e.fin()));
        }
        $Draw.reset();
    })),
    ring: new $Effect(40, 600, cons(e => { $Draw.color(WHITE, ICE, e.fin()); $Lines.stroke(3 * e.fout()); $Lines.circle(e.x, e.y, e.rotation * e.finpow()); $Draw.reset(); }))
};

// ---------------------------------------------------------------------------------------------------- setup
Events.on(EventType.ContentInitEvent, () => {
    $t1();
});
Events.on(EventType.WorldLoadEvent, () => { clouds = []; icicles = []; slides = []; storms = []; pillars = []; decals = []; pending = []; seen = {}; bite = {}; });

function call(kind, o, t, x, y, f, entomb){
    let d = dmgOf(t) * f, team = o.team;
    if(kind == "icefall"){
        let n = f >= 1 ? 10 : 6;
        for(let i = 0; i < n; i++){
            let a = $Mathf.random(360), r = i == 0 ? 0 : $Mathf.random(12, 70);
            icicles.push({team: team, x: x + $Angles.trnsx(a, r), y: y + $Angles.trnsy(a, r), delay: 30 + i * 6, fall: 26, max: 26, dmg: d / 6, r: 20, size: 1 + t * 0.12});
        }
    }else if(kind == "avalanche"){
        let dir = $Angles.angle(o.x, o.y, x, y), len = $Mathf.dst(o.x, o.y, x, y) + 90;
        slides.push({team: team, x0: o.x + $Angles.trnsx(dir, o.hitSize), y0: o.y + $Angles.trnsy(dir, o.hitSize), dir: dir, len: len, pos: 0,
                     width: f >= 1 ? 150 : 100, dmg: d / 4, hit: {}, puffs: []});
    }else if(kind == "blizzard"){
        storms.push({team: team, x: x, y: y, r: f >= 1 ? 110 : 85, life: 360, max: 360, dmg: d, tick: 0});
    }else if(kind == "zero"){
        pillars.push({team: team, x: x, y: y, r: 200, charge: 90, maxc: 90, life: 210, max: 210, dmg: d, tick: 0, froze: false, entomb: entomb});
        // v8.0.2: played once at normal volume (it was played twice, once at 2.6x, which clipped)
        $t2(x, y);
    }
}

// ---------------------------------------------------------------------------------------------------- update
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t3();
});

// ---------------------------------------------------------------------------------------------------- draw
function drawCrystal(u, prog){
    let jit = prog > 0.85 ? $Mathf.range(1.2) : 0;
    let cx = u.x + jit, cy = u.y + u.hitSize * 0.15, w = u.hitSize * 0.95 + 5, h = u.hitSize * 1.55 + 8;
    let tx = cx, ty = cy + h, rx = cx + w, ry = cy, bx = cx, by = cy - h * 0.8, lx = cx - w, ly = cy, mx = cx - w * 0.18, my = cy + h * 0.18;
    $Draw.z($Layer.flyingUnit + 2);          // above the units and above the snow pillar, so the crystals show inside it
    $Draw.color(ICEL, 0.72); $Fill.tri(tx, ty, lx, ly, mx, my);
    $Draw.color(C("b4e4ff"), 0.55); $Fill.tri(tx, ty, rx, ry, mx, my);
    $Draw.color(C("5aa8e0"), 0.55); $Fill.tri(bx, by, rx, ry, mx, my);
    $Draw.color(C("8cd0ff"), 0.55); $Fill.tri(bx, by, lx, ly, mx, my);
    $Draw.color(WHITE, 0.9); $Lines.stroke(1.4);
    $Lines.line(tx, ty, rx, ry); $Lines.line(rx, ry, bx, by); $Lines.line(bx, by, lx, ly); $Lines.line(lx, ly, tx, ty);
    $Draw.alpha(0.45); $Lines.stroke(0.8);
    $Lines.line(mx, my, tx, ty); $Lines.line(mx, my, rx, ry); $Lines.line(mx, my, bx, by); $Lines.line(mx, my, lx, ly);
    let g = ($Time.time * 0.02 + u.id * 0.37) % 1;          // glint sweeping down the light facet
    $Draw.alpha(0.8 * $Mathf.slope(g));
    $Lines.stroke(1.6); $Lines.line($Mathf.lerp(tx, lx, g * 0.9) - 1, $Mathf.lerp(ty, ly, g * 0.9) - 1, $Mathf.lerp(mx, lx, g * 0.6), $Mathf.lerp(my, ly, g * 0.6));
    if(prog > 0.45){                                           // cracks spread before it breaks
        let n = $Math.floor((prog - 0.45) * 14);
        $Draw.color(WHITE, 0.85); $Lines.stroke(0.9);
        for(let i = 0; i < n; i++){
            let a = $Mathf.randomSeed(u.id * 31 + i, 360), x = mx, y = my, L = $Mathf.randomSeed(u.id + i * 13, 0.3, 0.7);
            for(let k = 0; k < 3; k++){
                let nx = x + $Angles.trnsx(a + $Mathf.randomSeed(u.id + i * 7 + k, -40, 40), w * L * 0.4), ny = y + $Angles.trnsy(a + $Mathf.randomSeed(u.id + i * 9 + k, -40, 40), h * L * 0.35);
                $Lines.line(x, y, nx, ny); x = nx; y = ny;
            }
        }
    }
    $Draw.color(WHITE, 0.9);
    for(let i = 0; i < 3; i++){ let tt = ($Time.time * 0.03 + i / 3 + u.id * 0.1) % 1;
        $Fill.poly(cx + $Mathf.randomSeed(u.id + i, -w * 0.6, w * 0.6), cy + $Mathf.randomSeed(u.id + i * 5, -h * 0.5, h * 0.7), 4, 1.6 * $Mathf.slope(tt), 45); }
}

Events.run(Trigger.draw, () => {
    return $t4();
});

function drawPillar(p){
    let R = p.r, H = R * 3.4;
    if(p.charge > 0){
        let f = 1 - p.charge / p.maxc;
        $Draw.z($Layer.floor + 0.7);
        $Draw.color(ICE, 0.5 + 0.4 * f); $Lines.stroke(2 + f * 2);
        $Lines.poly(p.x, p.y, 6, R * (1.4 - 0.4 * f), $Time.time * 0.8);
        $Lines.poly(p.x, p.y, 6, R * 0.6 * f, -$Time.time * 1.2);
        $Draw.color(WHITE, 0.6 * f);
        for(let k = 0; k < 6; k++) $Lines.lineAngle(p.x, p.y, k * 60 + $Time.time * 0.8, R * (1.4 - 0.4 * f));
        $Draw.z($Layer.flyingUnit + 0.5); $Draw.color(WHITE);
        for(let k = 0; k < 36; k++){        // snow drawn in toward the target
            let tt = ($Time.time * 0.02 + k * 0.618) % 1, ang = k * 137.5 + $Time.time * 2, rr = R * 1.8 * (1 - tt);
            flake(p.x + $Angles.trnsx(ang, rr), p.y + $Angles.trnsy(ang, rr) + 40 * (1 - tt) * f, 1.5 + (k % 3), $Time.time * 4 + k * 13, 0.9 * $Mathf.slope(tt) * (0.3 + f));
        }
        $Draw.color(ICEL, 0.25 * f); $Fill.rect(p.x, p.y + H / 2, R * 0.12 * f, H);
        return;
    }
    let el = p.max - p.life, a = $Math.min(1, el / 8, p.life / 30);
    // ground: frosted disc and rotating snowflake sigil
    $Draw.z($Layer.floor + 0.7);
    $Draw.color(ICEL, 0.45 * a); $Fill.circle(p.x, p.y, R);
    $Draw.color(WHITE, 0.8 * a); $Lines.stroke(3); $Lines.circle(p.x, p.y, R);
    $Lines.stroke(2); for(let k = 0; k < 6; k++) $Lines.lineAngle(p.x, p.y, k * 60 + el * 0.4, R * 0.95);
    for(let k = 0; k < 3; k++){ let rr = R * ((el * 0.012 + k / 3) % 1); $Draw.alpha(0.7 * a * (1 - rr / R)); $Lines.circle(p.x, p.y, rr); }
    // the column, rising toward the sky (up the screen)
    $Draw.z($Layer.flyingUnit + 1.5);
    let slices = 14;
    for(let s = 0; s < slices; s++){
        let f0 = s / slices, f1 = (s + 1) / slices, w0 = R * (1 - 0.25 * f0), w1 = R * (1 - 0.25 * f1);
        let y0 = p.y + H * f0 - R * 0.2, y1 = p.y + H * f1 - R * 0.2;
        $Draw.color(ICEL, 0.42 * a * (1 - f0 * 0.75)); $Fill.quad(p.x - w0, y0, p.x + w0, y0, p.x + w1, y1, p.x - w1, y1);
        $Draw.color(WHITE, 0.5 * a * (1 - f0 * 0.6)); let c0 = w0 * 0.35, c1 = w1 * 0.3;
        $Fill.quad(p.x - c0, y0, p.x + c0, y0, p.x + c1, y1, p.x - c1, y1);
    }
    $Draw.color(WHITE, 0.45 * a); $Fill.circle(p.x, p.y, R * 0.22);
    // swirling snowflakes and ice falling down the column
    for(let k = 0; k < 90; k++){
        let tt = (el * (0.006 + (k % 4) * 0.002) + k * 0.618) % 1, hgt = H * (1 - tt);
        let ang = k * 137.5 + el * (2 + k % 3), rr = R * (0.15 + 0.8 * ((k * 0.37) % 1)) * (0.75 + 0.25 * tt);
        let x = p.x + $Angles.trnsx(ang, rr), y = p.y + $Angles.trnsy(ang, rr) * 0.35 + hgt - R * 0.2;
        $Draw.color(WHITE);
        flake(x, y, 1.6 + (k % 4) * 0.9, el * 3 + k * 17, 0.95 * a * $Math.min(1, tt * 5));
    }
    for(let k = 0; k < 18; k++){
        let tt = (el * 0.03 + k * 0.618) % 1, x = p.x + (((k * 0.53) % 1) - 0.5) * R * 1.5, y = p.y + H * (1 - tt);
        $Draw.alpha(a); diamond(x, y, 2.6, 13, -90);
        $Draw.color(ICEL, 0.4 * a); $Lines.stroke(1.2); $Lines.line(x, y, x, y + 26);
    }
    // gusts round the base
    $Draw.color(SNOW, 0.6 * a); $Lines.stroke(2);
    for(let k = 0; k < 8; k++){ let ang = k * 45 + el * 3; $Lines.arc(p.x, p.y, R * (0.85 + 0.15 * $Mathf.sin(el * 0.1 + k)), 0.12, ang); }
}

// v13: the Ice Mage calls these (bosses.js)
module.exports = {call: call, crystal: drawCrystal, freeze: freeze};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] frost init: " + e); } }
function $b1(){
        FROZEN = $Vars.content.statusEffect("synapse-frozen"); CHILLED = $Vars.content.statusEffect("synapse-chilled");
        NAMES.forEach($f6);
    }
function $t2(x, y){ try{ $b2(x, y); }catch(e){} }
function $b2(x, y){ kit.sound("blizzard").at(x, y, 1, 1); }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] frost: " + e); } }
function $b3(){
        let dt = $Time.delta;
        flushPending(dt);
        for(let i = clouds.length - 1; i >= 0; i--){
            let c = clouds[i]; c.life -= dt;
            if($Math.floor(c.life / 20) != $Math.floor((c.life + dt) / 20)){ hurt(c.team, c.x, c.y, c.r, c.dmg); if(srv()) enemies(c.team, c.x, c.y, c.r, $f7); }
            if(c.life <= 0) clouds.splice(i, 1);
        }
        for(let i = icicles.length - 1; i >= 0; i--){
            let s = icicles[i];
            if(s.delay > 0){ s.delay -= dt; continue; }
            s.fall -= dt;
            if(s.fall <= 0){
                hurt(s.team, s.x, s.y, s.r, s.dmg);
                if(srv()) enemies(s.team, s.x, s.y, s.r, $f8);
                FX.shatter.at(s.x, s.y, s.r * 1.2); FX.puff.at(s.x, s.y, s.r * 1.4);
                $Effect.shake(1.5, 8, s.x, s.y);
                decals.push({x: s.x, y: s.y, r: s.r * 1.1, life: 240, max: 240});
                icicles.splice(i, 1);
            }
        }
        for(let i = slides.length - 1; i >= 0; i--){
            let s = slides[i]; s.pos += 4.2 * dt;
            let fx = s.x0 + $Angles.trnsx(s.dir, s.pos), fy = s.y0 + $Angles.trnsy(s.dir, s.pos);
            if(srv()) enemies(s.team, fx, fy, s.width * 0.6, $c9(s, fx, fy));
            if(srv()) $Vars.indexer.allBuildings(fx, fy, s.width / 2, cons($c10(s)));
            if($Mathf.chanceDelta(0.5)) FX.puff.at(fx + $Angles.trnsx(s.dir + 90, $Mathf.range(s.width / 2)), fy + $Angles.trnsy(s.dir + 90, $Mathf.range(s.width / 2)), 22);
            if(s.pos >= s.len){ FX.puff.at(fx, fy, s.width * 0.5); slides.splice(i, 1); }
        }
        for(let i = storms.length - 1; i >= 0; i--){
            let s = storms[i]; s.life -= dt; s.tick += dt;
            if(s.tick >= 20){ s.tick -= 20; hurt(s.team, s.x, s.y, s.r, s.dmg / 40, 18); if(srv()) enemies(s.team, s.x, s.y, s.r, $f11); }
            if(s.life <= 0){
                hurt(s.team, s.x, s.y, s.r, s.dmg / 8, 30);
                if(srv()) enemies(s.team, s.x, s.y, s.r, $f12);
                FX.ring.at(s.x, s.y, s.r * 1.3); FX.puff.at(s.x, s.y, s.r);
                decals.push({x: s.x, y: s.y, r: s.r, life: 420, max: 420});
                storms.splice(i, 1);
            }
        }
        for(let i = pillars.length - 1; i >= 0; i--){
            let p = pillars[i];
            if(p.charge > 0){
                p.charge -= dt;
                if(srv()) enemies(p.team, p.x, p.y, p.r * 1.6, $c13(p, dt));
                if(p.charge <= 0){ $Effect.shake(9, 70, p.x, p.y); FX.ring.at(p.x, p.y, p.r * 1.6); FX.ring.at(p.x, p.y, p.r); }
                continue;
            }
            p.life -= dt; p.tick += dt;
            if(p.tick >= 10){ p.tick -= 10; hurt(p.team, p.x, p.y, p.r, p.dmg / 45, 10); $Effect.shake(2.5, 10, p.x, p.y); }
            if(!p.froze && p.max - p.life >= (p.entomb != null ? 0 : 20)){
                p.froze = true;
                if(srv()) enemies(p.team, p.x, p.y, p.r, $c14(p));
            }
            if(p.life <= 0){
                hurt(p.team, p.x, p.y, p.r, p.dmg / 5, 45);
                FX.shatter.at(p.x, p.y, p.r); FX.ring.at(p.x, p.y, p.r * 2); FX.puff.at(p.x, p.y, p.r * 1.2);
                $Effect.shake(6, 40, p.x, p.y);
                decals.push({x: p.x, y: p.y, r: p.r * 1.15, life: 900, max: 900});
                pillars.splice(i, 1);
            }
        }
        for(let i = decals.length - 1; i >= 0; i--){ decals[i].life -= dt; if(decals[i].life <= 0) decals.splice(i, 1); }
    }
function $t4(){ try{ return $b4(); }catch(e){ $Log.err("[Synapse] frost draw: " + e); } }
function $b4(){
        if(FROZEN == null) return;
        // frozen crystals (any frozen unit, whatever froze it)
        vis.eachSick($f15);
        for(let id in seen){ let s = seen[id]; if($Time.time - s.last > 8){ FX.shatter.at(s.x, s.y, s.r * 0.9 + 6); delete seen[id]; } }
        let z0 = $Layer.floor + 0.6;
        // frost decals left on the ground and water
        for(let i = 0; i < decals.length; i++){
            let d = decals[i], a = $Math.min(1, d.life / 90) * 0.35;
            $Draw.z(z0); $Draw.color(ICEL, a); $Fill.circle(d.x, d.y, d.r);
            $Draw.color(WHITE, a * 1.2); $Lines.stroke(1.2);
            for(let k = 0; k < 6; k++) $Lines.lineAngle(d.x, d.y, k * 60 + d.x % 30, d.r * 0.9);
        }
        $Draw.z($Layer.effect - 0.4);
        for(let i = 0; i < clouds.length; i++){
            let c = clouds[i], a = $Math.min(1, c.life / 40, (c.max - c.life) / 10);
            for(let k = 0; k < 7; k++){ let ang = k * 51 + $Time.time * 0.6, rr = c.r * 0.55;
                $Draw.color(SNOW, 0.16 * a); $Fill.circle(c.x + $Angles.trnsx(ang, rr * 0.6), c.y + $Angles.trnsy(ang, rr * 0.6), c.r * 0.45); }
            $Draw.color(WHITE);
            for(let k = 0; k < 6; k++){ let ang = k * 60 + $Time.time * 1.4, rr = c.r * (0.3 + 0.12 * (k % 3)); flake(c.x + $Angles.trnsx(ang, rr), c.y + $Angles.trnsy(ang, rr), 2.4, $Time.time * 2 + k * 20, 0.7 * a); }
        }
        for(let i = 0; i < icicles.length; i++){
            let s = icicles[i], warn = s.delay > 0 ? 1 - s.delay / 60 : 1;
            $Draw.z($Layer.floor + 0.7); $Draw.color(DEEP, 0.35 * $Mathf.clamp(warn)); $Fill.circle(s.x, s.y, s.r * (s.delay > 0 ? 0.4 : 0.4 + 0.6 * (1 - s.fall / s.max)));
            $Draw.color(ICE, 0.6); $Lines.stroke(1); $Lines.circle(s.x, s.y, s.r);
            if(s.delay > 0) continue;
            let f = s.fall / s.max, hgt = 220 * f * f;
            $Draw.z($Layer.flyingUnit + 0.5);
            diamond(s.x - hgt * 0.25, s.y + hgt, 4.5 * s.size, 22 * s.size, -75);
        }
        for(let i = 0; i < slides.length; i++){
            let s = slides[i];
            $Draw.z($Layer.effect - 0.3);
            for(let row = 0; row < 4; row++){
                let p = s.pos - row * 16; if(p < 0) continue;
                let fx = s.x0 + $Angles.trnsx(s.dir, p), fy = s.y0 + $Angles.trnsy(s.dir, p), n = $Math.floor(s.width / 12);
                for(let k = 0; k <= n; k++){
                    let off = -s.width / 2 + k * s.width / n, wob = $Mathf.sin($Time.time * 0.2 + k * 1.7 + row) * 3;
                    let x = fx + $Angles.trnsx(s.dir + 90, off) + $Angles.trnsx(s.dir, wob), y = fy + $Angles.trnsy(s.dir + 90, off) + $Angles.trnsy(s.dir, wob);
                    $Draw.color(row == 0 ? WHITE : SNOW, 0.75 - row * 0.15); $Fill.circle(x, y, 9 - row * 1.5 + $Mathf.absin($Time.time + k, 4, 2));
                }
            }
        }
        for(let i = 0; i < storms.length; i++){
            let s = storms[i], a = $Math.min(1, s.life / 40, (s.max - s.life) / 30);
            $Draw.z($Layer.flyingUnit + 0.5);
            $Draw.color(DEEP, 0.18 * a); $Fill.circle(s.x, s.y, s.r);
            $Draw.color(ICEL, 0.5 * a); $Lines.stroke(2); $Lines.circle(s.x, s.y, s.r);
            $Draw.color(WHITE);
            for(let k = 0; k < 40; k++){
                let sp = 0.8 + (k % 5) * 0.25, ang = k * 137.5 + $Time.time * sp, rr = s.r * ((k * 0.618) % 1);
                flake(s.x + $Angles.trnsx(ang, rr), s.y + $Angles.trnsy(ang, rr), 1.6 + (k % 3), $Time.time * 3 + k * 11, 0.85 * a);
            }
            $Draw.color(SNOW, 0.5 * a); $Lines.stroke(1.2);
            for(let k = 0; k < 16; k++){
                let tt = ($Time.time * 0.03 + k * 0.618) % 1, rr = s.r * ((k * 0.37) % 1), ang = k * 71;
                let x = s.x + $Angles.trnsx(ang, rr) + (tt - 0.5) * s.r, y = s.y + $Angles.trnsy(ang, rr) - (tt - 0.5) * s.r * 0.4;
                if($Mathf.within(x, y, s.x, s.y, s.r)) $Lines.lineAngle(x, y, -20, 10 + (k % 4) * 3);
            }
        }
        for(let i = 0; i < pillars.length; i++) drawPillar(pillars[i]);
        $Draw.reset();
    }
function $c5(team, f){ return o => { if(ok(o, team)) f(o); }; }
function $f6(n, t){
            let u = $Vars.content.unit("synapse-" + n); if(u == null) return;
            tierOf.put(u, t);
            u.weapons.each(cons($c16(n, t)));
        }
function $f7(o){ return (chill(o, 1.2)); }
function $f8(o){ return (freeze(o, 1.5)); }
function $c9(s, fx, fy){ return o => {
                if(s.hit[o.id]) return;
                tmp.set(o.x - fx, o.y - fy).rotate(-s.dir);
                if($Math.abs(tmp.x) > 22 || $Math.abs(tmp.y) > s.width / 2) return;
                s.hit[o.id] = true;
                o.damage((s.dmg) * 0.95 /*v86*/);
                o.vel.add(tmp.trns(s.dir, $Math.min(5, 160 / (o.hitSize + 10))));
                freeze(o, 2);
            }; }
function $c10(s){ return b => {
                if(b.team == s.team || war.isProtected(b) || s.hit["b" + b.id]) return;
                s.hit["b" + b.id] = true; b.damage(s.team,(s.dmg * 0.4) * 0.95 /*v86*/);
            }; }
function $f11(o){ return (chill(o, 1.5)); }
function $f12(o){ return (freeze(o, 3)); }
function $c13(p, dt){ return o => { tmp.set(p.x - o.x, p.y - o.y).setLength($Math.min(1.2, 40 / (o.hitSize + 10)) * dt); o.vel.add(tmp); }; }
function $c14(p){ return o => { if(p.entomb != null) p.entomb(o); else freeze(o, 6); }; }
function $f15(u){
            let s = seen[u.id];
            if(u.hasEffect(FROZEN)){
                let rem = u.getDuration(FROZEN);
                if(s == null || rem > s.max){ s = seen[u.id] = {max: rem, x: u.x, y: u.y, r: u.hitSize}; }
                s.x = u.x; s.y = u.y; s.last = $Time.time;
                drawCrystal(u, 1 - rem / $Math.max(1, s.max));
            }else if(s != null){
                FX.shatter.at(u.x, u.y, u.hitSize * 0.9 + 6);
                delete seen[u.id];
            }
        }
function $c16(n, t){ return w => {
                let key = w.name.substring(("synapse-" + n + "-").length), bt = w.bullet;
                if(key == "shard") kit.onHit(bt, $c17(t));
                else if(key == "sleet") kit.onHit(bt, $f18);
                else if(key == "lance") kit.onHit(bt, $f19);
                else if(key == "beam") kit.onHit(bt, $f20);
                else if(key == "snowball") kit.onDespawn(bt, $c21(t, bt));
                else if(PRIMARY[key] != null) kit.onSpawn(bt, $c22(key, t));
            }; }
function $c17(t){ return (b, v) => { chill(v, t < 4 ? 0.6 : 1.5 + t * 0.1); FX.shard.at(v.x, v.y, 2); }; }
function $f18(b, v){ return (chill(v, 1)); }
function $f19(b, v){
                    FX.shard.at(v.x, v.y, 4);
                    if(b.collided.size <= 1) freeze(v, 1.2); else chill(v, 2);
                }
function $f20(b, v){
                    chill(v, 2);
                    let s = bite[v.id];
                    if(s == null || $Time.time - s.t > 240) s = bite[v.id] = {n: 0, t: $Time.time};
                    s.n++; s.t = $Time.time;
                    if(s.n >= 3){ freeze(v, 1.5); delete bite[v.id]; }
                }
function $c21(t, bt){ return (x, y, type, team, owner) => {
                    if(t < 4){ FX.puff.at(x, y, 20); if(srv()) enemies(team, x, y, bt.splashDamageRadius, $f23); return; }   // v8.4: basic: just a chill puff
                    let r = bt.splashDamageRadius * 1.2;
                    clouds.push({team: team, x: x, y: y, r: r, life: 180, max: 180, dmg: dmgOf(t) * 0.04});
                    FX.puff.at(x, y, r); FX.ring.at(x, y, r);
                    if(srv()) enemies(team, x, y, r, $f24);
                }; }
function $c22(key, t){ return b => {
                    b.remove();
                    let o = b.owner; if(o == null) return;
                    let x = b.aimX, y = b.aimY;
                    if(!(x > 0 || x < 0) || $Mathf.dst(o.x, o.y, x, y) < 4){ let tg = Units.closestTarget(o.team, o.x, o.y, o.type.maxRange); if(tg == null) return; x = tg.x; y = tg.y; }
                    call(key, o, t, x, y, PRIMARY[key] == t ? 1 : 0.45);
                }; }
function $f23(o){ return (chill(o, 1)); }
function $f24(o){ if(o.hitSize < 12) freeze(o, 1); else chill(o, 2.5); }
