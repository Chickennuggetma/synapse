// v14.55: the Culmination's new powers (art: tools/gen_v171.py)
//  * Jaws: the head's two jaws swing open while its great laser charges and fires. The laser splits: every unit or
//    building it hits throws out three smaller lasers at nearby enemies, and each of those splits once more.
//  * Tendril: every 15 s a titanic tendril bursts from the segment nearest the target, whips out (up to 112 tiles),
//    smashes everything at the end and along its length, and leaves a crater (molten rock, char, rubble; walls and
//    boulders blasted away).
//  * Flares: every segment launches hunter drones (Culmination Flares) that seek out enemies on their own (cap 36 a worm).
//  * Boost: like Nova lifting off, but the worm unfurls a pair of legs from each flank of every segment - mechanical
//    and organic in turn - and scuttles like a centipede, faster, stamping the ground. AI worms boost while charging
//    and over walls, buildings and deep water; a pilot holds the boost key.
// Server side (single player and hosts); drawing on the machine that runs it.
const $Core = Core, $Color = Color, $Fx = Fx, $EventType = EventType, $Vars = Vars, $Units = Units, $Math = Math, $Angles = Angles, $Mathf = Mathf, $Time = Time, $Effect = Effect, $Draw = Draw, $Tmp = Tmp, $Interp = Interp, $Layer = Layer, $Sounds = Sounds, $Fill = Fill, $Lines = Lines, $Log = Log, $Groups = Groups;
(function(){
const Waking = require("profiler").only(["culmination", "culmination-tail"]);       // v23.6: asleep while there is none on the map
function ca(t, c, a){ t.set(c); t.a = a; return t; }   // Color.a is a field in JS (the a() method is shadowed)
const C = require("culmination");
let kit = require("kit");
let headT = C.head, segSet = C.segSet, headOf = C.headOf, HT = C.HT, HS = C.HS, BOOST = C.BOOST;
let R = {}; const reg = n => R[n] || (R[n] = $Core.atlas.find("synapse-" + n));
const FLESH = $Color.valueOf("5a2434"), FLESH2 = $Color.valueOf("9a4656"), GLOW = $Color.valueOf("ff8a4c");
let SWB = null, SWEEP = 360, SW = {}, sweepLoops = {};
let JAWB = null, JAWI = -1, SPLIT1 = null, SPLIT2 = null, flareT = null;
function laser(dmg, len, width, life){
    let b = new LaserBulletType(dmg);
    b.length = len; b.width = width; b.lifetime = life;
    b.colors = [$Color.valueOf("ff5a3c66"), $Color.valueOf("ff8a4c"), $Color.valueOf("ffe2b8"), $Color.white];
    b.hitColor = $Color.valueOf("ffd2a0"); b.laserAbsorb = true; b.pierceCap = 4; b.buildingDamageMultiplier = 0;   // v14.61: buildings via culmination.siegeHit
    b.sideAngle = 30; b.sideLength = len * 0.15; b.sideWidth = 2;
    b.status = StatusEffects.melting; b.statusDuration = 180; b.shootEffect = $Fx.none;
    b.init();
    return b;
}
Events.on($EventType.ContentInitEvent, () => {
    $t1();
});

// ---------------------------------------------------------------- the splitting laser
let hits = {}, budget = {}, budgetT = 0;
function split(b, x, y, lvl){
    if($Vars.net.client() || b == null || b.owner == null) return;
    let key = b.id + "_" + lvl, n = hits[key] || 0;
    if(n >= (lvl == 1 ? 6 : 2)) return;
    let oid = b.owner.id, used = budget[oid] || 0;
    if(used >= 40) return;
    hits[key] = n + 1;
    let type = lvl == 1 ? SPLIT1 : SPLIT2, count = lvl == 1 ? 3 : 2, len = type.length;
    budget[oid] = used + count;
    let cands = [];
    $Units.nearbyEnemies(b.team, x - len, y - len, len * 2, len * 2, cons($c16(cands, x, y, len)));
    let owner = b.owner, team = b.team, rot = b.rotation();
    for(let k = 0; k < count; k++){
        let tg = cands.length > 0 ? cands.splice($Math.floor($Math.random() * cands.length), 1)[0] : null;
        let ang = tg != null ? $Angles.angle(x, y, tg.x, tg.y) : rot + $Mathf.range(70);
        $Time.run(2 + $Math.random() * 7, $c17(type, owner, team, x, y, ang));
    }
    $Fx.hitLaserBlast.at(x, y, rot, GLOW);
    $Effect.shake(lvl == 1 ? 3 : 1.5, 10, x, y);
}
Events.on($EventType.BuildDamageEvent, e => {
    return $t3(e);
});

// ---------------------------------------------------------------- jaws (drawn) and the charge glow
let chargeT = {};
// v14.56: the jaws move smoothly (open over ~0.8 s while the laser charges, hold, close over ~1 s) and, after every
// shot, the head vents violent steam from its face grilles, jaw hinges and skull for 2.5 s
let JO = {}, LS = {}, STEAM = {}, steamLoops = {};
const VENTS = [[33, 62], [33, 48], [62, 35], [100, 10], [96, -40]];   // local [across, forward] world units (mirrored)
const steamFx = new $Effect(90, e => {
    let d = e.data == null ? 1 : e.data;
    $Draw.color($Tmp.c1.set($Color.white).lerp($Color.valueOf("9aa0aa"), e.fin()), 0.75 * e.fout($Interp.pow2In));
    $Angles.randLenVectors(e.id, 3, 30 + 110 * e.finpow() * d, e.rotation, 26, new Floatc2({get: $c18(e, d)}));
    $Draw.reset();
});
steamFx.layer = $Layer.flyingUnitLow + 0.04; steamFx.clip = 400;
function updateJaw(h){
    if(JAWI < 0 || JAWI >= h.mounts.length) return;
    let m = h.mounts[JAWI], w = m.weapon;
    let sw = SW[h.id];
    let want = m.charging || m.reload > w.reload - 80 || sw != null || (C.HOOK.jawOpen != null && C.HOOK.jawOpen(h));
    JO[h.id] = $Mathf.approachDelta(JO[h.id] || 0, want ? 1 : 0, want ? 1 / 48 : 1 / 64);
    if(LS[h.id] != null && m.totalShots > LS[h.id]){
        // v14.71: the maw's blast carries across the map (the weapon's own sound fades within ~130 units of the camera)
        if(!$Vars.headless && !h.within($Core.camera.position, 250)){ $t4(w, h); }
        // phase 2+: the laser is held on and swept after the target; steam vents when it finally stops
        if(C.HOOK.phase2 != null && C.HOOK.phase2(h) && SWB != null && !$Vars.net.client()) SW[h.id] = {t: 0, ang: h.rotation, b: null, sc: 0};
        else STEAM[h.id] = 150;
    }
    LS[h.id] = m.totalShots;
    if(sw != null) updateSweep(h, sw);
    let st = STEAM[h.id] || 0;
    if(st > 0){
        STEAM[h.id] = st - $Time.delta;
        let k = st / 150, n = $Math.random() < k * 3 ? $Math.ceil(k * 3) : 0;
        for(let i = 0; i < n; i++){
            let v = VENTS[$Math.floor($Math.random() * VENTS.length)], sd = $Math.random() < 0.5 ? -1 : 1;
            let x = h.x + $Angles.trnsx(h.rotation - 90, v[0] * sd, v[1]), y = h.y + $Angles.trnsy(h.rotation - 90, v[0] * sd, v[1]);
            steamFx.at(x, y, h.rotation - 90 * sd + $Mathf.range(35), $Color.white, 0.6 + k * 0.8);
        }
    }
    if(!$Vars.headless){
        let lp = steamLoops[h.id];
        if(lp == null){ try{ lp = steamLoops[h.id] = new Packages.mindustry.audio.SoundLoop($Sounds.loopSteam, 2.2); }catch(e){ steamLoops[h.id] = false; } }
        if(lp) lp.update(h.x, h.y, st > 0, $Math.min(1, st / 60));
    }
}
let scorchF = null;
function scorch(x, y){
    if(scorchF == null) scorchF = {char: $Vars.content.block("char"), hot: $Vars.content.block("magmarock"), air: $Vars.content.block("air")};
    let cx = World.toTile(x), cy = World.toTile(y);
    for(let dx = -2; dx <= 2; dx++) for(let dy = -2; dy <= 2; dy++){
        if(dx * dx + dy * dy > 5) continue;
        let t = $Vars.world.tile(cx + dx, cy + dy); if(t == null || t.floor().isLiquid) continue;
        let f = dx * dx + dy * dy <= 1 && $Math.random() < 0.5 ? scorchF.hot : scorchF.char;
        if(t.floor() != f) t.setFloorNet(f, scorchF.air);
        if($Math.random() < 0.15) Fires.create(t);
    }
}
function updateSweep(h, sw){
    sw.t += $Time.delta;
    let mx = h.x + $Angles.trnsx(h.rotation, 70), my = h.y + $Angles.trnsy(h.rotation, 70);
    let tg = targetOf(h), want = tg != null ? $Angles.angle(mx, my, tg.x, tg.y) : h.rotation;
    if(h.isPlayer()) want = $Angles.angle(mx, my, h.aimX, h.aimY);
    // the beam tracks its target closely (it may swing up to 70 degrees off the head's heading)
    sw.ang = $Angles.moveToward(sw.ang, want, 1.6 * $Time.delta);
    let off = ((sw.ang - h.rotation) % 360 + 540) % 360 - 180;
    if($Math.abs(off) > 70) sw.ang = h.rotation + $Math.sign(off) * 70;
    if(sw.b == null || !sw.b.isAdded() || sw.b.id != sw.bid){ sw.b = SWB.create(h, h.team, mx, my, sw.ang); sw.bid = sw.b.id; }
    sw.b.set(mx, my); sw.b.rotation(sw.ang);
    // scorched earth along where it is aiming
    let d = tg != null ? $Mathf.clamp($Mathf.dst(mx, my, tg.x, tg.y), 120, SWB.length) : SWB.length * 0.7;
    if((sw.sc -= $Time.delta) <= 0){
        sw.sc = 4;
        for(let k = 0; k < 3; k++){ let dd = d * (0.55 + 0.22 * k); scorch(mx + $Angles.trnsx(sw.ang, dd), my + $Angles.trnsy(sw.ang, dd)); }
        $Fx.massiveExplosion.at(mx + $Angles.trnsx(sw.ang, d), my + $Angles.trnsy(sw.ang, d));
    }
    if(!$Vars.headless){
        let lp = sweepLoops[h.id];
        if(lp == null){ try{ lp = sweepLoops[h.id] = new Packages.mindustry.audio.SoundLoop($Sounds.beamPlasma, 2.4); }catch(e){ sweepLoops[h.id] = false; } }
        if(lp) lp.update(mx, my, true, 1);
    }
    if(sw.t >= SWEEP){
        if(sw.b != null && sw.b.isAdded() && sw.b.id == sw.bid) sw.b.remove();
        delete SW[h.id]; STEAM[h.id] = 150;
        $t5(h); delete sweepLoops[h.id];
    }
}
function jawOpen(h){ let wide = C.HOOK.jawOpen != null && C.HOOK.jawOpen(h) ? 1.35 : 1; return $Interp.smoother.apply(JO[h.id] || 0) * wide; }
const JW = 137.75, JH = 195.75, JOX = 90.5, JOY = 21.75, PIVX = 62.5, PIVY = 35, OPEN = 40;   // v14.59: 1.45x bigger jaws
function drawJaws(h){
    let o = jawOpen(h), rr = reg("culmination-jaw-r"), rl = reg("culmination-jaw-l");
    if(!rr.found()) return;
    let z = $Draw.z();
    if(o > 0.02){                 // the throat glows as it charges
        $Draw.z($Layer.flyingUnitLow + 0.0105);
        let mx = h.x + $Angles.trnsx(h.rotation, 70), my = h.y + $Angles.trnsy(h.rotation, 70);
        $Fill.light(mx, my, 20, 30 + 30 * o, ca($Tmp.c1, GLOW, 0.9 * o), ca($Tmp.c2, GLOW, 0));
    }
    $Draw.z($Layer.flyingUnitLow + 0.012);
    for(let sd = -1; sd <= 1; sd += 2){
        let px = h.x + $Angles.trnsx(h.rotation - 90, PIVX * sd, PIVY), py = h.y + $Angles.trnsy(h.rotation - 90, PIVX * sd, PIVY);
        let ox = sd > 0 ? JOX : JW - JOX;
        $Draw.rect(sd > 0 ? rr : rl, px + JW / 2 - ox, py + JH / 2 - JOY, JW, JH, ox, JOY, h.rotation - 90 - sd * OPEN * o);
    }
    $Draw.z(z);
}

// ---------------------------------------------------------------- tendril
const REACH = 900, TCD = 900, OUT = 34, HOLD = 40, BACK = 42;
let TD = {};            // head id -> tendril state
let floors = null;
function targetOf(h){
    if(h.isPlayer()) return h.isShooting ? {x: h.aimX, y: h.aimY} : null;
    let t = HT[h.id];
    if(t != null && typeof t !== "function" && typeof t.isValid === "function" && t.isValid()) return t;
    let c = h.controller();
    if(c instanceof Packages.mindustry.ai.types.CommandAI){ let a = c.attackTarget; if(a != null && typeof a !== "function") return a; }
    return $Units.closestTarget(h.team, h.x, h.y, 1800);
}
function bez(st, base, e, out){
    // quadratic curve from the base through a side-swung control point to the strike point, cut at e
    let bx = base.x, by = base.y, ex = st.tx, ey = st.ty;
    let dx = ex - bx, dy = ey - by, w = $Mathf.sin($Time.time * 0.12 + st.ph, 1, 1) * (st.phase == 1 ? 0.12 : 0.04);
    let cx = bx + dx * 0.45 - dy * (st.sw + w), cy = by + dy * 0.45 + dx * (st.sw + w);
    let pts = [], n = $Math.max(2, $Math.round(30 * e));
    for(let i = 0; i <= n; i++){
        let t = e * i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
        pts.push(a * bx + b * cx + c * ex, a * by + b * cy + c * ey);
    }
    return pts;
}
function crater(x, y, rr){
    if(floors == null) floors = {hot: $Vars.content.block("magmarock"), char: $Vars.content.block("char"), rub: $Vars.content.block("crater-stone"), air: $Vars.content.block("air")};
    let cx = World.toTile(x), cy = World.toTile(y), r = rr || 18;
    for(let dx = -r; dx <= r; dx++) for(let dy = -r; dy <= r; dy++){
        let d = $Math.sqrt(dx * dx + dy * dy) / r + $Mathf.range(0.06);
        if(d > 1) continue;
        let t = $Vars.world.tile(cx + dx, cy + dy); if(t == null) continue;
        if(t.build == null && t.block() != floors.air && (t.block() instanceof Packages.mindustry.world.blocks.environment.StaticWall || t.block() instanceof Packages.mindustry.world.blocks.environment.Prop) && d < 0.85) t.setNet(floors.air, Team.derelict, 0);
        if(t.floor().isLiquid && t.floor().isDeep() && d > 0.5) continue;
        let f = d < 0.38 ? floors.hot : d < 0.72 ? floors.char : ($Math.random() < 0.7 ? floors.rub : null);
        if(f != null && t.floor() != f) t.setFloorNet(f, d < 0.75 ? floors.air : t.overlay());
    }
}
// v14.59: the spiked tendril impales: everything at its point takes half its maximum health (at least 1.2M) - two
// hits kill most things - and is flung away with enormous force
function impale(h, x, y, r){
    $Units.nearbyEnemies(h.team, x - r, y - r, r * 2, r * 2, cons($c19(x, y, r)));
    // v14.61: cores aren't impaled (killing the core is the phase-2 appendage's job); other blocks lose a quarter of
    // their health, out of the siege budget
    $Vars.indexer.eachBlock(null, x, y, r, boolf($c20(h)), cons($c21(h)));
}
const CoreB = Packages.mindustry.world.blocks.storage.CoreBlock;
function blast(h, x, y, r, dmg){
    $Units.nearbyEnemies(h.team, x - r, y - r, r * 2, r * 2, cons($c22(x, y, r, dmg)));
    $Vars.indexer.eachBlock(null, x, y, r, boolf($c23(h)), cons($c24(h, dmg)));
}
function strike(h, st, base){
    let pts = bez(st, base, 1);
    impale(h, st.tx, st.ty, 200);
    // v14.61: the blast hurts units in full; buildings (never a core) out of the siege budget
    blast(h, st.tx, st.ty, 200, 250000);   // v14.62: 900k -> 250k (tier 10 is the top)
    for(let i = 2; i < pts.length - 2; i += 6) blast(h, pts[i], pts[i + 1], 52, 35000);
    crater(st.tx, st.ty);
    $Fx.titanExplosionLarge.at(st.tx, st.ty); $Fx.spawnShockwave.at(st.tx, st.ty, 200); $Fx.massiveExplosion.at(st.tx, st.ty);
    for(let k = 0; k < 6; k++) $Fx.dynamicExplosion.at(st.tx + $Mathf.range(110), st.ty + $Mathf.range(110), 3 + $Math.random() * 2);
    $Effect.shake(26, 70, st.tx, st.ty);
    $t6(st);
}
function updateTendril(h, segs){
    let st = TD[h.id];
    if(st == null) st = TD[h.id] = {phase: 0, t: 0, cd: 300};
    if(st.phase == 0){
        if((st.cd -= $Time.delta) > 0) return;
        let tg = targetOf(h); if(tg == null) return;
        // v14.59: it only comes out of the spike ports (every fifth segment, from the third)
        let best = null, bd = REACH, bi = -1;
        for(let i = 0; i < segs.length; i++){ if(!isPort(i)) continue; let s = segs[i]; if(s == null || !s.isValid()) continue; let d = $Mathf.dst(s.x, s.y, tg.x, tg.y); if(d < bd){ bd = d; best = s; bi = i; } }
        if(best == null){ st.cd = 30; return; }
        st.base = best; st.port = bi; st.tx = tg.x; st.ty = tg.y; st.phase = 1; st.t = 0; st.sw = $Mathf.range(0.3, 0.45) * ($Math.random() < 0.5 ? 1 : -1); st.ph = $Math.random() * 10;
        $Fx.dynamicExplosion.at(best.x, best.y, 2);
        // the roar was positioned at a far segment and fell off with distance: play it loud, from the port and the head
        $t7(best, h);
        return;
    }
    if(st.base == null || !st.base.isValid()){ st.phase = 0; st.cd = TCD; return; }
    st.t += $Time.delta;
    if(st.phase == 1 && st.t >= OUT){ strike(h, st, st.base); st.phase = 2; st.t = 0; }
    else if(st.phase == 2 && st.t >= HOLD){ st.phase = 3; st.t = 0; }
    else if(st.phase == 3 && st.t >= BACK){ st.phase = 0; st.cd = TCD; }
}
// spike ports: an armoured panel over each port (phase 1) swings open when the tendril comes out; in phase 2 the
// panels have fallen off and the port is an open, raw hole
function isPort(i){ return i % 5 == 2; }
const PORT_Y = 6;
function portOpen(h, i){ let st = TD[h.id]; if(st == null || st.phase == 0 || st.port != i) return 0; return st.phase == 3 ? $Math.max(0, 1 - st.t / BACK) : $Math.min(1, (st.phase == 1 ? st.t / 10 : 1)); }
function drawPorts(h, segs){
    let pr = reg("culmination-spike-panel"), broken = C.HOOK.phase2 != null && C.HOOK.phase2(h), cam = $Core.camera.position;
    $Draw.z($Layer.flyingUnitLow + 0.0125);
    for(let i = 0; i < segs.length; i++){
        if(!isPort(i)) continue;
        let s = segs[i]; if(s == null || !s.within(cam.x, cam.y, $Core.camera.width)) continue;
        let x = s.x + $Angles.trnsx(s.rotation - 90, 0, PORT_Y), y = s.y + $Angles.trnsy(s.rotation - 90, 0, PORT_Y), o = portOpen(h, i);
        if(broken || o > 0){
            $Draw.color($Color.valueOf("3a1018")); $Fill.circle(x, y, 16);
            $Draw.color($Color.valueOf("7a2638")); $Fill.circle(x, y, 10 + $Mathf.absin($Time.time + i * 7, 9, 2));
        }
        if(!broken && pr.found()){
            // hinged at the front edge: it folds forward and up as it opens
            let k = $Interp.smooth.apply(o), hx = s.x + $Angles.trnsx(s.rotation - 90, 0, PORT_Y + 15), hy = s.y + $Angles.trnsy(s.rotation - 90, 0, PORT_Y + 15);
            let len = 30 * (1 - 1.7 * k), cx = hx + $Angles.trnsx(s.rotation - 90, 0, -len / 2), cy = hy + $Angles.trnsy(s.rotation - 90, 0, -len / 2);
            $Draw.color($Tmp.c1.set(1, 1, 1, 1).mul(1 - 0.25 * k));
            $Draw.rect(pr, cx, cy, 34 * (1 + 0.15 * k), len, s.rotation - 90);
        }
        $Draw.reset();
    }
}
function drawTendril(h){
    let st = TD[h.id]; if(st == null || st.phase == 0 || st.base == null) return;
    let e = st.phase == 1 ? $Interp.pow2In.apply($Math.min(1, st.t / OUT)) : st.phase == 2 ? 1 : 1 - $Interp.pow2.apply($Math.min(1, st.t / BACK));
    if(e < 0.02) return;
    let pts = bez(st, st.base, e), n = pts.length / 2 - 1, z = $Draw.z();
    pts[0] = st.base.x + $Angles.trnsx(st.base.rotation - 90, 0, PORT_Y); pts[1] = st.base.y + $Angles.trnsy(st.base.rotation - 90, 0, PORT_Y);
    $Draw.z($Layer.flyingUnitLow + 0.03);
    // the organic core: a thick tapered cord with a lit ridge
    for(let i = 0; i < n; i++){
        let f = i / n, wdt = 54 - 30 * f;
        $Lines.stroke(wdt); $Draw.color(FLESH); $Lines.line(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], false);
        $Lines.stroke(wdt * 0.35); $Draw.color(FLESH2); $Lines.line(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], false);
    }
    $Draw.color();
    // mechanical vertebrae clamped round it
    let link = reg("culmination-tendril-link"), tip = reg("culmination-tendril-tip");
    for(let i = 1; i < n; i += 2){
        let f = i / n, wdt = 54 - 30 * f, a = $Angles.angle(pts[i * 2 - 2], pts[i * 2 - 1], pts[i * 2 + 2], pts[i * 2 + 3]);
        $Draw.rect(link, pts[i * 2], pts[i * 2 + 1], wdt * 1.3, wdt * 0.95, a - 90);
    }
    let ta = $Angles.angle(pts[n * 2 - 2], pts[n * 2 - 1], pts[n * 2], pts[n * 2 + 1]);
    $Draw.rect(tip, pts[n * 2] + $Angles.trnsx(ta, 20), pts[n * 2 + 1] + $Angles.trnsy(ta, 20), 60, 105, ta - 90);
    $Draw.z(z);
}

// ---------------------------------------------------------------- flares
const FCAP = 48, FLIFE = 2400;   // v14.56: flares burn out after 40 s, so the segments keep launching new waves
let FL = {}, FT = {}, FB = {};
function updateFlares(h, segs){
    if(flareT == null) return;
    let list = FL[h.id] || (FL[h.id] = []);
    for(let i = list.length - 1; i >= 0; i--){
        let f = list[i];
        if(f == null || !f.isValid() || f.dead){ list.splice(i, 1); continue; }
        if($Time.time - (FB[f.id] || 0) > FLIFE){ $Fx.blastExplosion.at(f.x, f.y); f.kill(); list.splice(i, 1); }
    }
    for(let i = 0; i < segs.length; i++){
        let s = segs[i]; if(s == null) continue;
        let t = FT[s.id]; if(t == null) t = FT[s.id] = 120 + $Math.random() * 600;
        if((FT[s.id] = t - $Time.delta) > 0) continue;
        FT[s.id] = 420 + $Math.random() * 300;
        if(list.length >= FCAP) continue;
        let sd = $Math.random() < 0.5 ? -1 : 1, a = s.rotation + 90 * sd;
        let f = flareT.spawn(h.team, s.x + $Angles.trnsx(a, 70), s.y + $Angles.trnsy(a, 70));
        f.rotation = a; f.vel.trns(a, 6);
        list.push(f); FB[f.id] = $Time.time;
        $Fx.shootBig.at(s.x + $Angles.trnsx(a, 60), s.y + $Angles.trnsy(a, 60), a);
        if($Math.random() < 0.35){ $t8(s); }
    }
}

// ---------------------------------------------------------------- legs (boost)
const A = 52, BL = 64, LAG = 14;
let LEGS = {}, PREV = {}, BH = {}, stomp = 0;
function hipsOf(u){
    if(u.type == headT) return [[114, -10], [114, -95]];
    if(u.type.name == "synapse-culmination-tail") return [[56, 20]];
    return [[97, 36], [97, -36]];
}
function legsOf(u, idx){
    let L = LEGS[u.id];
    if(L != null) return L;
    L = LEGS[u.id] = [];
    hipsOf(u).forEach((hp, k) => { for(let sd = -1; sd <= 1; sd += 2) L.push({hx: hp[0] * sd, hy: hp[1], sd: sd, org: (k + idx + (sd > 0 ? 1 : 0)) % 2 == 1,
        fx: u.x, fy: u.y, ox: u.x, oy: u.y, tx: u.x, ty: u.y, t: -1, th: 40 + $Math.random() * 16, init: false}); });
    return L;
}
function local(u, lx, ly, out){ out.x = u.x + $Angles.trnsx(u.rotation - 90, lx, ly); out.y = u.y + $Angles.trnsy(u.rotation - 90, lx, ly); return out; }
let tv = {x: 0, y: 0}, hv = {x: 0, y: 0};
function updateLegs(u, idx, p){
    let L = legsOf(u, idx), pv = PREV[u.id], vx = 0, vy = 0;
    if(pv != null){ vx = (u.x - pv[0]) / $Math.max($Time.delta, 0.1); vy = (u.y - pv[1]) / $Math.max($Time.delta, 0.1); }
    PREV[u.id] = [u.x, u.y];
    for(let i = 0; i < L.length; i++){
        let l = L[i];
        local(u, l.hx + l.sd * 74, l.hy + 8, tv);
        tv.x += vx * LAG; tv.y += vy * LAG;
        if(!l.init || p < 0.05){ l.fx = tv.x; l.fy = tv.y; l.t = -1; l.init = true; continue; }
        if(l.t < 0){
            if($Mathf.dst(l.fx, l.fy, tv.x, tv.y) > l.th){ l.t = 0; l.ox = l.fx; l.oy = l.fy; l.tx = tv.x; l.ty = tv.y; }
        }else{
            l.t += $Time.delta / 9;
            let k = $Math.min(1, l.t);
            l.fx = $Mathf.lerp(l.ox, l.tx, k); l.fy = $Mathf.lerp(l.oy, l.ty, k);
            if(l.t >= 1){
                l.t = -1;
                if($Core.camera.bounds($Tmp.r1).contains(l.fx, l.fy)) $Fx.unitLand.at(l.fx, l.fy, 0, $Tmp.c1.set($Color.gray));
                if(!$Vars.net.client() && ((stomp++) % 3 == 0)) Damage.damage(u.team, l.fx, l.fy, 24, 15000, false, false, true);
            }
        }
    }
}
function drawLegs(u, p){
    let L = LEGS[u.id]; if(L == null) return;
    let z = $Draw.z();
    $Draw.z($Layer.flyingUnitLow - 1);
    for(let i = 0; i < L.length; i++){
        let l = L[i];
        // v14.56: full-size legs slide out of the housings (the hip moves out from under the plating) and unfold;
        // the knee always bends the same way (forward and out), so it never flips when the foot finds a new spot
        local(u, l.hx * (0.35 + 0.65 * p), l.hy, hv);
        let lift = l.t >= 0 ? $Math.sin($Math.PI * $Math.min(1, l.t)) * 10 : 0;
        local(u, l.hx * 0.6, l.hy, tv);
        let fx = tv.x + (l.fx - tv.x) * p, fy = tv.y + (l.fy - tv.y) * p;
        let d = $Mathf.clamp($Mathf.dst(hv.x, hv.y, fx, fy), $Math.abs(A - BL) + 0.5, A + BL - 0.5);
        let base = $Angles.angle(hv.x, hv.y, fx, fy), off = $Math.acos($Mathf.clamp((A * A + d * d - BL * BL) / (2 * A * d), -1, 1)) * $Mathf.radDeg;
        let ka = base + l.sd * off;
        let kx = hv.x + $Angles.trnsx(ka, A), ky = hv.y + $Angles.trnsy(ka, A) + lift;
        let pre = l.org ? "culmination-leg-o" : "culmination-leg-m";
        let ta = $Angles.angle(hv.x, hv.y, kx, ky), tl = $Mathf.dst(hv.x, hv.y, kx, ky);
        let sa = $Angles.angle(kx, ky, fx, fy), sl = $Mathf.dst(kx, ky, fx, fy);
        $Draw.rect(reg(pre + "shin"), (kx + fx) / 2, (ky + fy) / 2, 22, sl, sa - 90);
        $Draw.rect(reg(pre + "thigh"), (hv.x + kx) / 2, (hv.y + ky) / 2, 24, tl, ta - 90);
    }
    $Draw.z(z);
}

// ---------------------------------------------------------------- per-frame logic
function wantBoost(h){
    if(C.HOOK.forceBoost != null && C.HOOK.forceBoost(h)) return true;    // v14.57: phase 2 catching itself on its legs
    if(C.HOOK.flying != null && C.HOOK.flying(h)) return false;
    try{
        if(h.isLocal()) return $Core.input.keyDown(Packages.mindustry.input.Binding.boost);
    }catch(e){}
    if(h.isPlayer()) return false;
    let hs = HS[h.id], t = h.tileOn(), over = t != null && (t.solid() || t.build != null || t.floor().isDeep());
    if(over || hs != null && hs.charge) BH[h.id] = 150;
    return (BH[h.id] = (BH[h.id] || 0) - $Time.delta) > 0;
}
Waking.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t9();
});
Waking.run(Trigger.draw, () => {
    $t10();
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in sweepLoops){ $t11(k); } sweepLoops = {}; SW = {}; for(let k in steamLoops){ $t12(k); } steamLoops = {}; JO = {}; LS = {}; STEAM = {}; FB = {}; TD = {}; FL = {}; FT = {}; LEGS = {}; PREV = {}; BH = {}; chargeT = {}; hits = {}; budget = {}; });
module.exports = {impale: impale, isPort: isPort, sweeps: () => SW, swb: () => SWB, tendrils: () => TD, flares: () => FL, legs: () => LEGS, boost: BOOST, crater: crater};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] culmination2 init: " + e); } }
function $b1(){
        for(let i = 0; i < headT.weapons.size; i++){ let w = headT.weapons.get(i); if(w.bullet instanceof LaserBulletType){ JAWB = w.bullet; JAWI = i; } }
        SPLIT1 = laser(16000, 520, 46, 34); SPLIT2 = laser(5000, 300, 24, 26);   // v14.62: x0.15 with the rest of its weapons (tests vs tier-10 armies)
        // v14.58: the phase-2 sweeping beam (held on for 6 s after each jaw shot)
        let sb = new ContinuousLaserBulletType(3000);   // v14.62: 3k a hit
        sb.length = 1350; sb.width = 26; sb.lifetime = SWEEP + 20; sb.fadeTime = 20; sb.damageInterval = 5; sb.pierceCap = -1;
        sb.colors = [$Color.valueOf("ff5a3c55"), $Color.valueOf("ff8a4caa"), $Color.valueOf("ffd2a0"), $Color.white];
        sb.hitColor = $Color.valueOf("ffd2a0"); sb.status = StatusEffects.melting; sb.statusDuration = 240; sb.incendChance = 0.3; sb.incendAmount = 1;
        sb.buildingDamageMultiplier = 0; sb.shake = 1; sb.init(); SWB = sb;
        if(JAWB != null) kit.onHit(JAWB, $f25);
        kit.onHit(SPLIT1, $f26);
        flareT = $Vars.content.unit("synapse-culmination-flare");
        if(flareT != null){ flareT.controller = func($f27); flareT.aiController = prov($f28); }
    }
function $t2(type, owner, team, x, y, ang){ try{ $b2(type, owner, team, x, y, ang); }catch(e){} }
function $b2(type, owner, team, x, y, ang){ type.create(owner, team, x, y, ang); }
function $t3(e){ try{ return $b3(e); }catch(x){} }
function $b3(e){
        let s = e.source; if(s == null || e.build == null) return;
        if(s.type == JAWB) split(s, e.build.x, e.build.y, 1);
        else if(s.type == SPLIT1) split(s, e.build.x, e.build.y, 2);
    }
function $t4(w, h){ try{ $b4(w, h); }catch(e){} }
function $b4(w, h){ kit.big(w.shootSound, 3000).at(h.x, h.y, 1, 3); }
function $t5(h){ try{ $b5(h); }catch(e){} }
function $b5(h){ if(sweepLoops[h.id]) sweepLoops[h.id].stop(); }
function $t6(st){ try{ $b6(st); }catch(e){} }
function $b6(st){ kit.big($Sounds.explosionTitan, 2800).at(st.tx, st.ty, 0.7, 2.4); }
function $t7(best, h){ try{ $b7(best, h); }catch(e){} }
function $b7(best, h){ let r = kit.big("culmination-roar"); r.at(best.x, best.y, 1.25, 3); if(!best.within(h, 600)) r.at(h.x, h.y, 1.25, 1.5); }
function $t8(s){ try{ $b8(s); }catch(e){} }
function $b8(s){ kit.big("drone-launch").at(s.x, s.y, $Mathf.random(0.9, 1.1), 0.7); }
function $t9(){ try{ $b9(); }catch(e){ $Log.err("[Synapse] culmination2: " + e); } }
function $b9(){
        budgetT += $Time.delta;
        if(budgetT > 90){ budgetT = 0; budget = {}; hits = {}; }
        let chains = C.chains(), seen = {};
        for(let id in chains){
            let h = $Groups.unit.getByID(+id); if(h == null || h.dead) continue;
            seen[id] = true;
            let segs = chains[id];
            let b = BOOST[id] || 0, want = wantBoost(h);
            b = $Mathf.approachDelta(b, want ? 1 : 0, 1 / 36); BOOST[id] = b;
            if(b > 0.01){
                updateLegs(h, 0, b);
                for(let i = 0; i < segs.length; i++) if(segs[i] != null) updateLegs(segs[i], i + 1, b);
            }else{
                LEGS[h.id] = null;
                for(let i = 0; i < segs.length; i++) if(segs[i] != null) delete LEGS[segs[i].id];
            }
            $t13(h);
            let cut = C.HOOK.cutscene != null && C.HOOK.cutscene(h);
            if(cut && SW[h.id] != null){ let sw = SW[h.id]; sw.t = SWEEP; }
            if(!$Vars.net.client() && !cut){ updateTendril(h, segs); updateFlares(h, segs); }
        }
        // a worm that died takes its flares with it
        for(let id in steamLoops){ if(!seen[id]){ $t14(id); delete steamLoops[id]; } }
        for(let id in FL){ if(!seen[id]){ FL[id].forEach($f29); delete FL[id]; delete TD[id]; } }
        if($Math.random() < 0.005){ for(let k in LEGS){ let u = $Groups.unit.getByID(+k); if(u == null){ delete LEGS[k]; delete PREV[k]; delete FT[k]; } } }
    }
function $t10(){ try{ $b10(); }catch(e){ $Log.err("[Synapse] culmination2 draw: " + e); } }
function $b10(){
        let chains = C.chains(), cam = $Core.camera, vw = cam.width / 2 + 500, vh = cam.height / 2 + 500;
        for(let id in chains){
            let h = $Groups.unit.getByID(+id); if(h == null || h.dead) continue;
            let b = BOOST[id] || 0, segs = chains[id], p = $Interp.smooth.apply(b);
            if(b > 0.01){
                if($Math.abs(h.x - cam.position.x) < vw && $Math.abs(h.y - cam.position.y) < vh) drawLegs(h, p);
                for(let i = 0; i < segs.length; i++){ let s = segs[i]; if(s != null && $Math.abs(s.x - cam.position.x) < vw && $Math.abs(s.y - cam.position.y) < vh) drawLegs(s, p); }
            }
            $t15(h, segs);
            drawTendril(h);
            if($Math.abs(h.x - cam.position.x) < vw && $Math.abs(h.y - cam.position.y) < vh) drawJaws(h);
        }
    }
function $t11(k){ try{ $b11(k); }catch(e){} }
function $b11(k){ if(sweepLoops[k]) sweepLoops[k].stop(); }
function $t12(k){ try{ $b12(k); }catch(e){} }
function $b12(k){ if(steamLoops[k]) steamLoops[k].stop(); }
function $t13(h){ try{ $b13(h); }catch(e){ if($Math.random() < 0.01) $Log.err("[Synapse] culmination jaw: " + e); } }
function $b13(h){ updateJaw(h); }
function $t14(id){ try{ $b14(id); }catch(e){} }
function $b14(id){ if(steamLoops[id]) steamLoops[id].stop(); }
function $t15(h, segs){ try{ $b15(h, segs); }catch(e){} }
function $b15(h, segs){ drawPorts(h, segs); }
function $c16(cands, x, y, len){ return u => { if(cands.length < 10 && !u.dead && u.within(x, y, len) && !u.within(x, y, 8)) cands.push(u); }; }
function $c17(type, owner, team, x, y, ang){ return () => { $t2(type, owner, team, x, y, ang); }; }
function $c18(e, d){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 5 + 26 * e.fin() * d); }
function $c19(x, y, r){ return u => {
        if(u.dead || !u.within(x, y, r + u.hitSize / 2) || C.segSet.contains(u.type)) return;
        let a = $Angles.angle(x, y, u.x, u.y);
        u.damagePierce($Math.max(400000, u.maxHealth * 0.5));
        u.vel.add($Tmp.v1.trns(a, 26 * $Math.max(0.15, 1 - u.hitSize / 300)));
        u.rotation += $Mathf.range(60);
    }; }
function $c20(h){ return b => b.team != h.team && !(b.block instanceof CoreB); }
function $c21(h){ return b => C.siegeHit(h.team, b, b.maxHealth * 0.25, 40000); }
function $c22(x, y, r, dmg){ return u => {
        if(u.dead || C.segSet.contains(u.type)) return;
        let d = u.dst(x, y) - u.hitSize / 2; if(d > r) return;
        u.damage(dmg * $Mathf.lerp(1, 0.4, $Math.max(0, d) / r)); u.vel.add($Tmp.v1.trns($Angles.angle(x, y, u.x, u.y), 4 * $Math.max(0.2, 1 - u.hitSize / 300)));
    }; }
function $c23(h){ return b => b.team != h.team && !(b.block instanceof CoreB); }
function $c24(h, dmg){ return b => C.siegeHit(h.team, b, dmg * 0.3, 20000); }
function $f25(b, v){ return (split(b, v.x, v.y, 1)); }
function $f26(b, v){ return (split(b, v.x, v.y, 2)); }
function $f27(u){ return (new FlyingAI()); }
function $f28(){ return (new FlyingAI()); }
function $f29(f){ if(f != null && f.isValid()) f.kill(); }
})();
