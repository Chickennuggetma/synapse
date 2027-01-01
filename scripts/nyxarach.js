const $Log = Log, $Color = Color, $EventType = EventType, $Vars = Vars, $Angles = Angles, $Units = Units, $Mathf = Mathf, $Fx = Fx, $Sounds = Sounds, $Groups = Groups, $Time = Time, $Effect = Effect, $Lines = Lines, $Draw = Draw, $Fill = Fill, $Tmp = Tmp, $Math = Math, $Interp = Interp, $Layer = Layer, $UnitTypes = UnitTypes, $Core = Core;
const Waking = require("profiler").only(["nyxarach"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.67: Nyxarach, the brood fortress. No guns. It
//  * drops crawlers four at a time and a Toxopid from its brood bay, and calls down drop pods of three Arkyids;
//  * has huge web strands lowered from the sky onto its enemies (webbed + sap damage while they hang there);
//  * and above it all hangs the Puppeteer: a gargantuan mechanical beast, high in the sky, that holds the strands.
//    It is drawn with parallax (higher things slide further as the camera moves) and only shows when zoomed out far
//    enough. Every Nyxarach on the map - of ANY team - gets its own gargantuan arm, which reaches out from the beast
//    and hovers far above it, its fingers holding puppet strings down to the Nyxarach and the web strands it calls.
//    With no Nyxarach on the map the beast does not exist.
(function(){
const ART = require("crawler-art-data"), PODS = require("droppods");
const CRAWL_EVERY = 60 * 12, TOX_EVERY = 60 * 35, POD_EVERY = 60 * 45, WEB_EVERY = 60 * 8;
const WEB_R = 46, WEB_LIFE = 60 * 9, WEB_DROP = 40, WEB_DPS = 600, STAND = 300, SEEK = 1400;
const H_BODY = 1200, H_HAND = 640;            // heights above the ground (parallax + the up-right lean shadows imply)
let NX = null, A = null, WEBBED = null;
let N = {};          // nyx id -> {tc, tt, tp, tw, arm (0..1 extension), hx, hy, team, seed}
let webs = [];       // {x, y, t, owner, team, seed}
let beast = null;    // {x, y, t} - exists only while a Nyxarach does
const v1 = new Vec2(), v2 = new Vec2(), v3 = new Vec2(), BR = 1250;
// v14.97: the Puppeteer has a painted body (tools/puppeteer.py: plated rings, limb sockets, vents, nine sensor lenses)
// and mechanical limbs. A Culmination that comes near a Nyxarach of another team looks up at it, roars, charges and
// burns it with a 3 s laser from its jaws: the beast is wrecked for the rest of the map (rules tag
// synapse-puppeteer-down) - its arms retract, its strings are cut and it lowers no more webs.
let CU = null; try{ CU = require("culmination"); }catch(e){ $Log.err("[Synapse] nyxarach: culmination " + e); }
let KIT = null; try{ KIT = require("kit"); }catch(e){}
const PM = require("puppeteer-data");
const LOOK = 70, ROAR = 110, CHG = 170, FIRE = 180, SEQ = LOOK + ROAR + CHG + FIRE, TRIG = 2600;
let SHOT = null, BLOOP = null, RG = {};
const HOT = $Color.valueOf("fff4d6"), GOLD = $Color.valueOf("ffc35c"), EMB = $Color.valueOf("ff5a2e"), CRIM = $Color.valueOf("a3132e");
function down(){ return $t1(); }
function setDown(){ $t2(); if(beast != null){ beast.down = true; beast.dt = 0; } }
const M0 = $Color.valueOf("23242c"), M1 = $Color.valueOf("33343f"), M2 = $Color.valueOf("4a4b58"), M3 = $Color.valueOf("6e7080"),
      SAP = $Color.valueOf("bf92f9"), SAPD = $Color.valueOf("665c9f"), SILK = $Color.valueOf("efe8f6");

Events.on($EventType.ContentInitEvent, () => {
    NX = $Vars.content.unit("synapse-nyxarach"); A = ART["nyxarach"];
    WEBBED = $Vars.content.statusEffect("synapse-webbed");
    if(NX != null) NX.aiController = prov($f8);
});
Events.on($EventType.WorldLoadEvent, () => { N = {}; webs = []; beast = null; SHOT = null; if(BLOOP != null){ $t3(); BLOOP = null; } });
Events.on($EventType.ContentInitEvent, () => {
    // the head lies still while it looks, roars, charges and fires (chained after culmination3's own still hook)
    if(CU == null || CU.HOOK == null) return;
    let prev = CU.HOOK.still;
    CU.HOOK.still = $c9(prev);
});
Events.on($EventType.ClientLoadEvent, () => {
    ["", "-arm", "-joint", "-hand", "-finger", "-claw"].forEach($f10);
});

function bayPos(u, out){ return out.set(u.x + $Angles.trnsx(u.rotation - 90, A.bay[0], A.bay[1]), u.y + $Angles.trnsy(u.rotation - 90, A.bay[0], A.bay[1])); }
function open(x, y){ let t = $Vars.world.tileWorld(x, y); return t != null && !t.solid() && !t.legSolid(); }
function spot(x, y, out){
    if(open(x, y)) return out.set(x, y);
    for(let r = 8; r < 120; r += 8) for(let k = 0; k < 12; k++){
        let px = x + $Angles.trnsx(k * 30, r), py = y + $Angles.trnsy(k * 30, r);
        if(open(px, py)) return out.set(px, py);
    }
    return null;
}
function hatch(u, type, n){
    bayPos(u, v1);
    let bx = v1.x, by = v1.y, made = 0;
    for(let k = 0; k < n; k++){
        if(!$Units.canCreate(u.team, type)) break;
        let a = u.rotation + 180 + $Mathf.range(50);
        let p = spot(bx + $Angles.trnsx(a, 10 + k * 6), by + $Angles.trnsy(a, 10 + k * 6), v2);
        if(p == null) continue;
        let c = type.spawn(u.team, p.x, p.y);
        c.rotation = a; c.vel.trns(a, 2);
        made++;
    }
    if(made > 0 && !$Vars.headless){
        $Fx.spawnShockwave.at(bx, by, 30 + n * 6); $Fx.sapExplosion.at(bx, by);
        $Sounds.explosionArtillery.at(bx, by, 1.2, 0.7);
    }
}
function enemyNear(u, r){ return $Units.closestEnemy(u.team, u.x, u.y, r, boolf($f11)); }

Waking.run(Trigger.update, () => {
    if(NX == null || $Vars.state.isPaused()) return;
    $t4();
});

// ---------------------------------------------------------------- the Culmination's laser
function mouth(h, out){ return out.set(h.x + $Angles.trnsx(h.rotation, h.hitSize * 0.55), h.y + $Angles.trnsy(h.rotation, h.hitSize * 0.55)); }
function snd(x, reach){ return $t5(x, reach); }
function culmShot(){
    if(CU == null || beast == null) return;
    if(SHOT != null){
        let h = $Groups.unit.getByID(SHOT.hid);
        if(h == null || h.dead || beast.down){ SHOT = null; return; }
        let t0 = SHOT.t; SHOT.t += $Time.delta;
        let t = SHOT.t, ang = $Angles.angle(h.x, h.y, beast.x + H_BODY * 0.35, beast.y + H_BODY * 0.35);
        h.vel.scl(0.8);
        h.rotation = $Angles.moveToward(h.rotation, ang, (t < LOOK ? 2.6 : 1.2) * $Time.delta);
        let m = mouth(h, v3);
        if(t0 < LOOK && t >= LOOK){
            let r = snd("culmination-roar", 4000); if(r != null) r.at(h.x, h.y, 0.62, 3.2);
            $Effect.shake(9, 100, h.x, h.y);
        }
        if(t > LOOK && t < LOOK + ROAR){ h.rotation += $Mathf.sin(t, 3, 1.6); if($Mathf.chance(0.3 * $Time.delta)) $Fx.smokeCloud.at(m.x + $Mathf.range(40), m.y + $Mathf.range(40)); }
        if(t0 < LOOK + ROAR && t >= LOOK + ROAR){ let c = snd($Sounds.chargeVela, 3000); if(c != null) c.at(m.x, m.y, 0.55, 3); }
        if(t0 < LOOK + ROAR + CHG && t >= LOOK + ROAR + CHG){
            let f = snd($Sounds.shootCorvus, 4000); if(f != null) f.at(m.x, m.y, 0.5, 3.5);
            $Effect.shake(14, 60, m.x, m.y); $Fx.bigShockwave.at(m.x, m.y); $Fx.titanExplosionLarge.at(m.x, m.y, 0, GOLD);
        }
        let firing = t >= LOOK + ROAR + CHG && t < SEQ;
        if(firing){
            beast.hit = 1;
            if(!$Vars.headless){
                if(BLOOP == null) BLOOP = new Packages.mindustry.audio.SoundLoop($Sounds.beamMeltdown, 2.4);
                BLOOP.update(m.x, m.y, true, 1);
                if($Mathf.chance(0.25 * $Time.delta)) $Effect.shake(5, 10, m.x, m.y);
            }
            beast.wa = $Angles.angle(beast.x, beast.y, h.x, h.y);
        }else if(BLOOP != null){ $t6(); BLOOP = null; }
        if(t >= SEQ){
            SHOT = null; setDown();
            let e = snd("tempest-thunder", 5000); if(e != null) e.at(h.x, h.y, 0.6, 3);
            $Effect.shake(10, 120, h.x, h.y);
        }
        return;
    }
    if(beast.down) return;
    // a Culmination near a Nyxarach of another team turns on the beast (once per map)
    $Groups.unit.each(cons($f12));
}

// ---------------------------------------------------------------- drawing
let camx = 0, camy = 0;
function par(x, y, h, out){ let k = 1 + h / 1600; return out.set(camx + (x - camx) * k + h * 0.35, camy + (y - camy) * k + h * 0.35); }
function seg(x0, y0, x1, y1, w, a){
    let r = RG["-arm"];
    if(r == null || !r.found()){
        $Lines.stroke(w + 6); $Draw.color(M0, a); $Lines.line(x0, y0, x1, y1);
        $Draw.color(M1, a); $Lines.stroke(w); $Lines.line(x0, y0, x1, y1);
        return;
    }
    tint(a); $Draw.rect(r, (x0 + x1) / 2, (y0 + y1) / 2, w, $Mathf.dst(x0, y0, x1, y1) + w * 0.3, $Angles.angle(x0, y0, x1, y1) - 90);
}
function tint(a){ let k = beast != null && beast.down ? 0.55 : 0.8; $Draw.color(k, k, k + 0.06, a); }
function joint(x, y, r, a){
    let g = RG["-joint"];
    if(g == null || !g.found()){ $Draw.color(M2, a); $Fill.poly(x, y, 8, r, 22.5); return; }
    tint(a); $Draw.rect(g, x, y, r * 2.2, r * 2.2, $Time.time * 0.05);
}
function bodyRot(){ return beast.down ? 6 + $Mathf.sin(beast.t, 160, 2) : $Mathf.sin(beast.t, 260, 4); }
function local(bx, by, px, py, rot, out){
    // painted pixel (x from the centre line, y from the top of the 1024 canvas) -> world on the drawn body
    let k = BR / PM.R, lx = px * k, ly = (PM.S / 2 - py) * k;
    return out.set(bx + $Angles.trnsx(rot, lx, ly), by + $Angles.trnsy(rot, lx, ly));
}
function drawBeast(a){
    let b = par(beast.x, beast.y, H_BODY, v1), bx = v1.x, by = v1.y, R = BR, t = beast.t, rot = bodyRot();
    let body = RG[""], dn = beast.down;
    // folded idle limbs from the six shoulder sockets
    for(let j = 0; j < 6; j++){
        let an = j * 60 + 30 + rot + 90, sw = $Mathf.sin(t * 0.01 + j, 1, 6) * (dn ? 0.2 : 1);
        let sx = bx + $Angles.trnsx(an, R * 0.82), sy = by + $Angles.trnsy(an, R * 0.82);
        let kx = bx + $Angles.trnsx(an + 8 + sw, R * 1.45), ky = by + $Angles.trnsy(an + 8 + sw, R * 1.45);
        let fx = bx + $Angles.trnsx(an + 30 + sw, R * 1.15), fy = by + $Angles.trnsy(an + 30 + sw, R * 1.15);
        seg(sx, sy, kx, ky, 150, a); seg(kx, ky, fx, fy, 115, a); joint(kx, ky, 70, a);
        let c = RG["-claw"]; if(c != null && c.found()){ tint(a); $Draw.rect(c, fx, fy, 170, 170, $Angles.angle(kx, ky, fx, fy) - 90); }
    }
    if(body == null || !body.found()){ $Draw.color(M1, a); $Fill.poly(bx, by, 14, R, rot); }
    else{
        let k = BR / PM.R;
        tint(a); $Draw.rect(body, bx, by, PM.W * k, PM.W * k, rot);
    }
    // vents breathe, lenses glow (dark and flickering once wrecked)
    for(let j = 0; j < PM.vents.length; j++){
        let p = local(bx, by, PM.vents[j][0], PM.vents[j][1], rot, v2);
        let g = dn ? 0.15 * $Mathf.absin(t + j * 30, 4, 1) : 0.5 + 0.5 * $Mathf.absin(t + j * 20, 9, 1);
        $Fill.light(p.x, p.y, 12, R * 0.1, $Tmp.c1.set(SAP).mul(1, 1, 1, a * g * 0.7), $Tmp.c2.set(SAP).mul(1, 1, 1, 0));
    }
    for(let j = 0; j < PM.eyes.length; j++){
        let e = PM.eyes[j], p = local(bx, by, e[0], e[1], rot, v2), er = e[2] * BR / PM.R;
        let g = dn ? ($Mathf.chance(0.02) ? 0.5 : 0.05) : 0.75 + 0.25 * $Mathf.absin(t + j * 13, 14, 1);
        $Draw.color(SAP, a * g); $Fill.circle(p.x, p.y, er * 0.7);
        $Draw.color($Color.white, a * g * 0.8); $Fill.circle(p.x - er * 0.25, p.y + er * 0.25, er * 0.2);
        $Fill.light(p.x, p.y, 12, er * 2.4, $Tmp.c1.set(SAP).mul(1, 1, 1, a * g * 0.6), $Tmp.c2.set(SAP).mul(1, 1, 1, 0));
    }
    // the laser wound: a molten crater that cools, smoke and sparks
    if(dn || beast.hit > 0){
        let wx = bx + $Angles.trnsx(beast.wa, R * 0.3), wy = by + $Angles.trnsy(beast.wa, R * 0.3);
        let heat = dn ? $Math.max(0.25, 1 - beast.dt / 1800) : beast.hit;
        $Draw.color($Color.valueOf("1b1a20"), a * 0.9); $Fill.poly(wx, wy, 11, R * 0.16, 17);
        $Fill.light(wx, wy, 14, R * 0.3 * (0.6 + heat), $Tmp.c1.set(EMB).mul(1, 1, 1, a * heat), $Tmp.c2.set(CRIM).mul(1, 1, 1, 0));
        $Draw.color(GOLD, a * heat); $Fill.poly(wx, wy, 9, R * 0.09 * heat, 40);
        if(dn) for(let j = 0; j < 9; j++){
            let ph = ((t * 0.6 + j * 97) % 400) / 400, sa = j * 40 + $Mathf.randomSeed(j, 30);
            let px = wx + $Angles.trnsx(sa, R * 0.12) + ph * 260, py = wy + $Angles.trnsy(sa, R * 0.12) + ph * 480;
            $Draw.color($Color.valueOf("3a3a44"), a * 0.5 * (1 - ph)); $Fill.circle(px, py, 60 + ph * 220);
        }
        if($Mathf.chance(dn ? 0.1 : 0.5)){
            let sa = $Mathf.random(360), l = $Mathf.random(80, 260);
            $Draw.color(GOLD, a); $Lines.stroke(6); $Lines.line(wx, wy, wx + $Angles.trnsx(sa, l), wy + $Angles.trnsy(sa, l));
        }
    }
    return v1;
}
function drawArm(s, u, a, bx, by){
    // shoulder on the beast's rim toward this Nyxarach, three mechanical segments to the hand far above it
    let hand = par(s.hx, s.hy, H_HAND, v2), hx = hand.x, hy = hand.y;
    let ang = $Angles.angle(bx, by, hx, hy), R = BR;
    let sx = bx + $Angles.trnsx(ang, R * 0.9), sy = by + $Angles.trnsy(ang, R * 0.9);
    let e = $Interp.pow3Out.apply(s.arm);
    if(e < 0.02) return [];
    hx = $Mathf.lerp(sx, hx, e); hy = $Mathf.lerp(sy, hy, e);
    let d = $Mathf.dst(sx, sy, hx, hy), side = (s.seed % 2 < 1) ? 1 : -1;
    let k1x = sx + (hx - sx) * 0.38 + $Angles.trnsx(ang + 90 * side, d * 0.18), k1y = sy + (hy - sy) * 0.38 + $Angles.trnsy(ang + 90 * side, d * 0.18);
    let k2x = sx + (hx - sx) * 0.72 + $Angles.trnsx(ang - 90 * side, d * 0.08), k2y = sy + (hy - sy) * 0.72 + $Angles.trnsy(ang - 90 * side, d * 0.08);
    let w = 150;
    seg(sx, sy, k1x, k1y, w, a); seg(k1x, k1y, k2x, k2y, w * 0.82, a); seg(k2x, k2y, hx, hy, w * 0.66, a);
    joint(sx, sy, w * 0.62, a); joint(k1x, k1y, w * 0.52, a); joint(k2x, k2y, w * 0.44, a);
    let hr = RG["-hand"], fr = RG["-finger"], cr = RG["-claw"];
    if(hr != null && hr.found()){ tint(a); $Draw.rect(hr, hx, hy, w * 1.5, w * 1.5, ang + 90); }
    else{ $Draw.color(M1, a); $Fill.poly(hx, hy, 6, w * 0.55, 0); }
    let tips = [];
    for(let f = 0; f < 5; f++){
        let fa = ang + 180 + (f - 2) * 38 + $Mathf.sin($Time.time * 0.02 + f, 1, 4);
        let mx = hx + $Angles.trnsx(fa, w * 0.9), my = hy + $Angles.trnsy(fa, w * 0.9);
        let tx = mx + $Angles.trnsx(fa + 25, w * 0.7), ty = my + $Angles.trnsy(fa + 25, w * 0.7);
        if(fr != null && fr.found()){
            tint(a);
            $Draw.rect(fr, (hx + mx) / 2, (hy + my) / 2, w * 0.24, w * 0.95, fa - 90);
            $Draw.rect(fr, (mx + tx) / 2, (my + ty) / 2, w * 0.2, w * 0.75, fa + 25 - 90);
            if(cr != null && cr.found()) $Draw.rect(cr, tx, ty, w * 0.4, w * 0.4, fa + 25 - 90);
        }else{ seg(hx, hy, mx, my, w * 0.18, a); seg(mx, my, tx, ty, w * 0.13, a); }
        $Draw.color(SAP, a); $Fill.circle(tx, ty, 3);
        tips.push(tx, ty);
    }
    return tips;
}
function drawShot(){
    if(SHOT == null || beast == null) return;
    let h = $Groups.unit.getByID(SHOT.hid); if(h == null || h.dead) return;
    let t = SHOT.t, m = mouth(h, v3), mx = m.x, my = m.y;
    let tc = t - LOOK - ROAR, tf = t - LOOK - ROAR - CHG;
    $Draw.z($Layer.flyingUnit + 2);
    if(tc > 0 && tf < 0){
        // charging: streams of light pulled into the jaws, a swelling core, turning rings
        let f = $Mathf.clamp(tc / CHG);
        for(let j = 0; j < 26; j++){
            let ph = ((tc * 1.6 + j * 37) % 90) / 90, aa = $Mathf.randomSeed(j * 7, 360) + tc * 0.4;
            let r = (1 - ph) * (420 - 180 * f);
            let px = mx + $Angles.trnsx(aa, r), py = my + $Angles.trnsy(aa, r);
            $Draw.color(GOLD, HOT, ph); $Draw.alpha(ph * 0.9);
            $Lines.stroke(3 + 5 * ph); $Lines.line(px, py, px + $Angles.trnsx(aa, 40 * (1 - ph)), py + $Angles.trnsy(aa, 40 * (1 - ph)));
        }
        let cr = 10 + 70 * $Interp.pow2In.apply(f) + $Mathf.absin($Time.time, 2, 6 * f);
        $Fill.light(mx, my, 20, cr * 3.2, $Tmp.c1.set(EMB).mul(1, 1, 1, 0.75 * f), $Tmp.c2.set(CRIM).mul(1, 1, 1, 0));
        $Draw.color(GOLD); $Fill.circle(mx, my, cr); $Draw.color(HOT); $Fill.circle(mx, my, cr * 0.6);
        $Lines.stroke(4 * f, GOLD);
        for(let q = 0; q < 3; q++) $Lines.poly(mx, my, 6 + q * 2, cr * (1.5 + q * 0.6), tc * (q % 2 ? -3 : 2.5));
    }
    if(tf >= 0 && tf < FIRE){
        // the beam: from the jaws up into the beast (drawn into its parallax spot)
        let b = par(beast.x, beast.y, H_BODY, v1), ex = b.x + $Angles.trnsx(beast.wa, BR * 0.3), ey = b.y + $Angles.trnsy(beast.wa, BR * 0.3);
        let f = $Math.min(1, tf / 10, (FIRE - tf) / 24), len = $Mathf.dst(mx, my, ex, ey), an = $Angles.angle(mx, my, ex, ey);
        let w = (90 + $Mathf.absin($Time.time, 1.5, 14)) * f;
        $Draw.z($Layer.weather + 0.95);
        $Draw.color(CRIM, 0.35 * f); $Lines.stroke(w * 2.6); $Lines.line(mx, my, ex, ey);
        $Draw.color(EMB, 0.75 * f); $Lines.stroke(w * 1.6); $Lines.line(mx, my, ex, ey);
        $Draw.color(GOLD, f); $Lines.stroke(w); $Lines.line(mx, my, ex, ey);
        $Draw.color(HOT, f); $Lines.stroke(w * 0.45); $Lines.line(mx, my, ex, ey);
        // energy rings travelling up the beam, and arcs crawling round it
        for(let j = 0; j < 14; j++){
            let ph = ((tf * 2.2 + j * len / 14) % len) / len, px = mx + $Angles.trnsx(an, len * ph), py = my + $Angles.trnsy(an, len * ph);
            $Draw.color(HOT, f * 0.9); $Lines.stroke(8 * f);
            $Lines.line(px + $Angles.trnsx(an + 90, w * 0.9), py + $Angles.trnsy(an + 90, w * 0.9), px + $Angles.trnsx(an - 90, w * 0.9), py + $Angles.trnsy(an - 90, w * 0.9));
        }
        $Draw.color(HOT, f); $Lines.stroke(4);
        for(let q = 0; q < 3; q++){
            let x0 = mx, y0 = my;
            for(let k = 1; k <= 12; k++){
                let ph = k / 12, off = $Mathf.range(w * 1.3);
                let x1 = mx + $Angles.trnsx(an, len * ph) + $Angles.trnsx(an + 90, off), y1 = my + $Angles.trnsy(an, len * ph) + $Angles.trnsy(an + 90, off);
                $Lines.line(x0, y0, x1, y1); x0 = x1; y0 = y1;
            }
        }
        $Draw.z($Layer.flyingUnit + 2);
        $Fill.light(mx, my, 24, w * 4, $Tmp.c1.set(GOLD).mul(1, 1, 1, f), $Tmp.c2.set(EMB).mul(1, 1, 1, 0));
        $Draw.color(HOT, f); $Fill.circle(mx, my, w * 0.9);
        $Lines.stroke(6 * f, GOLD); $Lines.circle(mx, my, w * (1.4 + ((tf * 0.05) % 1)));
        $Draw.z($Layer.weather + 1.2);
        $Fill.light(ex, ey, 24, w * 6, $Tmp.c1.set(HOT).mul(1, 1, 1, f), $Tmp.c2.set(EMB).mul(1, 1, 1, 0));
        for(let j = 0; j < 8; j++){
            let sa = $Mathf.random(360), l = $Mathf.random(120, 420) * f;
            $Draw.color(GOLD, f); $Lines.stroke($Mathf.random(4, 10)); $Lines.line(ex, ey, ex + $Angles.trnsx(sa, l), ey + $Angles.trnsy(sa, l));
        }
        $Draw.color(HOT, f); $Fill.circle(ex, ey, w * 1.3);
    }
}
function strand(x0, y0, x1, y1, a, seed, wide){
    for(let f = 0; f < (wide ? 4 : 2); f++){
        let o = (f - 1.5) * (wide ? 3.5 : 1.5) + $Mathf.sin($Time.time * 0.03 + seed + f, 1, wide ? 2 : 1);
        $Lines.stroke(wide ? 2.6 : 1.1, SILK); $Draw.alpha(a * (wide ? 0.85 : 0.6));
        $Lines.line(x0 + o, y0, x1 + o, y1);
    }
}

Waking.run(Trigger.draw, () => {
    if(NX == null || $Vars.headless) return;
    $t7();
});
module.exports = {hand: s => { let h = par(s.hx, s.hy, H_HAND, v3); return {x: h.x, y: h.y}; }, state: () => N, webs: () => webs, beast: () => beast, shot: () => SHOT, down: down};
function $t1(){ try{ return $b1(); }catch(e){ return false; } }
function $b1(){ let tg = $Vars.state.rules.tags; return tg.containsKey("synapse-puppeteer-down"); }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){ $Vars.state.rules.tags.put("synapse-puppeteer-down", "1"); }
function $t3(){ try{ $b3(); }catch(e){} }
function $b3(){ BLOOP.stop(); }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] nyxarach: " + e); } }
function $b4(){
        let seen = {}, any = false, cx = 0, cy = 0, n = 0;
        let server = !$Vars.net.client();
        vis.ofType(NX, u => {
            if(u.type != NX || u.dead) return;
            any = true; seen[u.id] = 1; cx += u.x; cy += u.y; n++;
            let s = N[u.id];
            if(s == null) s = N[u.id] = {tc: CRAWL_EVERY * 0.3, tt: TOX_EVERY * 0.5, tp: POD_EVERY * 0.6, tw: WEB_EVERY * 0.5, arm: 0, hx: u.x, hy: u.y, seed: $Mathf.random(100)};
            s.arm = (beast != null && beast.down) ? $Math.max(0, s.arm - $Time.delta / 240) : $Math.min(1, s.arm + $Time.delta / 150);
            s.hx = $Mathf.lerpDelta(s.hx, u.x, 0.03); s.hy = $Mathf.lerpDelta(s.hy, u.y, 0.03);
            if(!server) return;
            if((s.tc -= $Time.delta) <= 0){ s.tc = CRAWL_EVERY; hatch(u, $UnitTypes.crawler, 4); }
            if((s.tt -= $Time.delta) <= 0){ s.tt = TOX_EVERY; hatch(u, $UnitTypes.toxopid, 1); }
            if((s.tp -= $Time.delta) <= 0){
                s.tp = POD_EVERY;
                let e = enemyNear(u, 520);
                let px = e != null ? e.x + $Mathf.range(60) : u.x + $Mathf.range(120), py = e != null ? e.y + $Mathf.range(60) : u.y + $Mathf.range(120);
                let p = spot(px, py, v1);
                if(p != null) PODS.call(p.x, p.y, u.team, [$UnitTypes.arkyid, $UnitTypes.arkyid, $UnitTypes.arkyid], 1.8);
            }
            if((s.tw -= $Time.delta) <= 0 && !(beast != null && beast.down)){
                s.tw = WEB_EVERY;
                let picked = 0;
                $Units.nearbyEnemies(u.team, u.x - 460, u.y - 460, 920, 920, cons(e => {
                    if(picked >= 3 || e.dead || !e.isGrounded() || !e.within(u, 460)) return;
                    for(let i = 0; i < webs.length; i++) if($Mathf.dst(webs[i].x, webs[i].y, e.x, e.y) < WEB_R) return;
                    webs.push({x: e.x + $Mathf.range(10), y: e.y + $Mathf.range(10), t: 0, owner: u.id, team: u.team, seed: $Mathf.random(100)});
                    picked++;
                }));
            }
        });
        for(let id in N) if(!seen[id]) delete N[id];
        // the beast drifts above the Nyxarachs' middle; it is gone when they are
        if(any){
            cx /= n; cy /= n;
            if(beast == null) beast = {x: cx, y: cy + 1800, t: 0, down: down(), dt: 999, hit: 0, wa: 225};
            beast.t += $Time.delta; beast.dt += $Time.delta;
            beast.hit = $Math.max(0, beast.hit - $Time.delta / 90);
            culmShot();
            beast.x = $Mathf.lerpDelta(beast.x, cx + $Mathf.sin(beast.t * 0.004, 1, 220), 0.004);
            beast.y = $Mathf.lerpDelta(beast.y, cy + 1700 + $Mathf.cos(beast.t * 0.003, 1, 140), 0.004);
        }else beast = null;
        // web strands
        for(let i = webs.length - 1; i >= 0; i--){
            let w = webs[i];
            w.t += $Time.delta;
            if(w.t > WEB_LIFE){ webs.splice(i, 1); continue; }
            if(w.t >= WEB_DROP){
                if(w.t - $Time.delta < WEB_DROP && !$Vars.headless){ $Fx.spawnShockwave.at(w.x, w.y, WEB_R); $Effect.shake(3, 12, w.x, w.y); }
                $Units.nearbyEnemies(w.team, w.x - WEB_R, w.y - WEB_R, WEB_R * 2, WEB_R * 2, cons($c13(w, server)));
            }
        }
    }
function $t5(x, reach){ try{ return $b5(x, reach); }catch(e){ return null; } }
function $b5(x, reach){ return KIT == null ? null : KIT.big(x, reach); }
function $t6(){ try{ $b6(); }catch(e){} }
function $b6(){ BLOOP.stop(); }
function $t7(){ try{ $b7(); }catch(e){ $Log.err("[Synapse] nyxarach draw: " + e); } }
function $b7(){
        camx = $Core.camera.position.x; camy = $Core.camera.position.y;
        // how far out the camera is: the beast fades in once the view is wider than ~90 tiles
        let span = $Math.max($Core.camera.width, $Core.camera.height);
        let seen = $Mathf.clamp((span - 700) / 600) * 0.9;
        let tipsByNyx = {};
        if(beast != null){
            $Draw.z($Layer.weather + 1);
            let b = seen > 0.01 ? drawBeast(seen) : par(beast.x, beast.y, H_BODY, v1);
            let bx = b.x, by = b.y;
            vis.ofType(NX, $c14(seen, bx, by, tipsByNyx));
        }
        drawShot();
        // web strands: lowered from the hand of the Nyxarach that called them
        for(let i = 0; i < webs.length; i++){
            let w = webs[i], s = N[w.owner];
            let top = s != null ? par(s.hx, s.hy, H_HAND, v2) : v2.set(w.x + 300, w.y + 900);
            let drop = $Interp.pow2In.apply($Mathf.clamp(w.t / WEB_DROP)), fade = $Mathf.clamp((WEB_LIFE - w.t) / 60);
            let ex = $Mathf.lerp(top.x, w.x, drop), ey = $Mathf.lerp(top.y, w.y, drop);
            $Draw.z($Layer.flyingUnit + 1);
            strand(top.x, top.y, ex, ey, fade, w.seed, true);
            if(w.t >= WEB_DROP){
                // the web on the ground: radial threads and rings
                $Draw.z($Layer.groundUnit + 1);
                let r = WEB_R * $Interp.pow3Out.apply($Mathf.clamp((w.t - WEB_DROP) / 20));
                $Lines.stroke(1.3, SILK); $Draw.alpha(0.75 * fade);
                for(let k = 0; k < 10; k++){ let a = k * 36 + w.seed; $Lines.line(w.x, w.y, w.x + $Angles.trnsx(a, r), w.y + $Angles.trnsy(a, r)); }
                for(let q = 1; q <= 3; q++) $Lines.poly(w.x, w.y, 10, r * q / 3.2, w.seed + 18);
                $Draw.color(SAP, 0.3 * fade); $Fill.circle(w.x, w.y, 4);
            }
        }
        $Draw.reset();
    }
function $f8(){ return (extend(FlyingAI, {
        updateMovement(){
            let u = this.unit;
            let t = $Units.closestTarget(u.team, u.x, u.y, SEEK, boolf($f15), boolf($f16));
            if(t == null){ let c = u.closestEnemyCore(); if(c != null && u.within(c, SEEK * 3)) t = c; }
            if(t != null){ this.moveTo(t, STAND); u.lookAt(t); }
            else{ let c = u.closestCore(); if(c != null) this.moveTo(c, 200); }
        },
        updateTargeting(){}
    })); }
function $c9(prev){ return u => (SHOT != null && SHOT.hid == u.id) || (prev != null && prev(u)); }
function $f10(k){ return (RG[k] = $Core.atlas.find("synapse-puppeteer" + k)); }
function $f11(e){ return (!e.dead && e.isGrounded()); }
function $f12(h){
        if(SHOT != null || h.dead || CU.head == null || h.type != CU.head) return;
        if(CU.HOOK.cutscene != null && CU.HOOK.cutscene(h)) return;
        let near = false;
        $Groups.unit.each(cons(n => { if(!near && n.type == NX && !n.dead && n.team != h.team && n.within(h, TRIG)) near = true; }));
        if(near) SHOT = {hid: h.id, t: 0};
    }
function $c13(w, server){ return e => {
                    if(e.dead || !e.isGrounded() || !e.within(w.x, w.y, WEB_R + e.hitSize * 0.3)) return;
                    if(WEBBED != null) e.apply(WEBBED, 40);
                    if(server) e.damage(WEB_DPS * $Time.delta / 60);
                }; }
function $c14(seen, bx, by, tipsByNyx){ return u => {
                if(u.type != NX || u.dead) return;
                let s = N[u.id]; if(s == null) return;
                if(beast.down){ if(seen > 0.01){ $Draw.z($Layer.weather + 0.9); drawArm(s, u, seen, bx, by); } return; }
                if(seen > 0.01){
                    $Draw.z($Layer.weather + 0.9);
                    tipsByNyx[u.id] = drawArm(s, u, seen, bx, by);
                }else{
                    let h = par(s.hx, s.hy, H_HAND, v2); tipsByNyx[u.id] = [h.x, h.y];
                }
                // puppet strings from the fingertips down to the Nyxarach (always - they come down from off-screen)
                $Draw.z($Layer.flyingUnit + 1);
                let tp = tipsByNyx[u.id];
                for(let k = 0; k + 1 < tp.length; k += 2){
                    let ex = u.x + $Angles.trnsx(u.rotation + k * 36, u.hitSize * 0.3), ey = u.y + $Angles.trnsy(u.rotation + k * 36, u.hitSize * 0.3);
                    strand(tp[k], tp[k + 1], ex, ey, 0.55, k, false);
                }
            }; }
function $f15(e){ return (!e.dead); }
function $f16(b){ return (true); }
})();
