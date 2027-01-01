// v14.56: the Culmination's second phase (art: tools/gen_v172.py). Below half health:
//  * The plating cracks and bursts off in a wave from head to tail: plate chunks fly off, crash down in clouds of dust
//    and stay on the ground; pulsing flesh shows through the holes (<body>-broken over a pulsing <body>-flesh).
//  * Mechanical wings tear out of every other segment (and huge ones from the head) in sprays of blood; the worm flies
//    (shadow below it, legs folded away), faster and turning tighter.
//  * Grotesque tentacles writhe out of every third segment and spew blood (Spar Ichor - it pools and Withers) at enemies.
//    Damage to a segment wounds its tentacle; enough of it severs the tentacle, and the severed piece thrashes on the
//    ground. Gibs, plates and blood stay for as long as the Culmination lives.
//  * Mind-controlled Spar burst from the body (on the Culmination's team), each with a metal implant bolted into it.
// Server side (single player and hosts); drawn on the machine that runs it.
const $Core = Core, $Color = Color, $Math = Math, $Effect = Effect, $Draw = Draw, $Angles = Angles, $Tmp = Tmp, $Interp = Interp, $Layer = Layer, $Mathf = Mathf, $Time = Time, $Vars = Vars, $Groups = Groups, $Units = Units, $Lines = Lines, $Fill = Fill, $Fx = Fx, $Sounds = Sounds, $Log = Log;
(function(){
const Waking = require("profiler").only(["culmination", "culmination-tail", "culmination-scion"]);       // v23.6: asleep while there is none on the map
function ca(t, c, a){ t.set(c); t.a = a; return t; }
const C = require("culmination");
const C2 = require("culmination2");
let kit = require("kit");
let headT = C.head, HOOK = C.HOOK, headOf = C.headOf;
let R = {}; const reg = n => R[n] || (R[n] = $Core.atlas.find("synapse-" + n));
const BLOOD = $Color.valueOf("7a1626"), BLOOD2 = $Color.valueOf("b0283a"), FLESH = $Color.valueOf("5a2434"), FLESH2 = $Color.valueOf("9a4656");
let P2 = {}, loadT = 0;
function snd(n){ return $t1(n); }
function rand(a, b){ return a + $Math.random() * (b - a); }
const fv = f => new Floatc2({get: f});

// ---------------------------------------------------------------- effects
const bloodFx = new $Effect(46, e => {
    $Draw.color(BLOOD2, BLOOD, e.fin());
    $Angles.randLenVectors(e.id, 9, 12 + 70 * e.finpow() * (e.data || 1), e.rotation, 60, fv($c38(e)));
    $Draw.reset();
});
const dustFx = new $Effect(200, e => {
    $Draw.color($Tmp.c1.set($Color.valueOf("a69f92")).lerp($Color.valueOf("6e6a62"), e.fin()), 0.6 * e.fout($Interp.pow2In));
    $Angles.randLenVectors(e.id, 11, 20 + 90 * e.finpow() * (e.data || 1), fv($c39(e)));
    $Draw.reset();
});
dustFx.layer = $Layer.flyingUnitLow - 2; dustFx.clip = 400; bloodFx.clip = 300;

// ---------------------------------------------------------------- ground clutter: blood, plates, gibs
let decals = [], debris = [], gibs = [], spars = {};
function splat(x, y, r){
    if(decals.length > 520) decals.shift();
    decals.push({x: x, y: y, r: r, s: $Math.floor($Math.random() * 1e6)});
}
function bleed(x, y, size, rot){
    bloodFx.at(x, y, rot == null ? $Math.random() * 360 : rot, $Color.white, size);
    for(let k = 0; k < 2 + size * 2; k++) splat(x + $Mathf.range(30 * size), y + $Mathf.range(30 * size), rand(5, 14) * size);
}
let ICHOR = null;
function pool(x, y, amt){ $t2(x, y, amt); }

// ---------------------------------------------------------------- phase state
function idxOf(u){ return u.type == headT ? -1 : (u.type.name == "synapse-culmination-tail" ? 49 : parseInt(u.type.name.substring(u.type.name.length - 2), 10)); }
function burstT(idx){ return 20 + (idx + 1) * 4; }
HOOK.phase = (u, idx) => {
    let h = u.type == headT ? u : headOf[u.id]; if(h == null) return null;
    let st = P2[h.id]; if(st == null) return null;
    let bt = burstT(idx);
    let fixed = st.p3 != null && st.p3.fixed[idx];        // phase 3: plating the workers have put back
    return {broken: st.t >= bt && !fixed, k: $Mathf.clamp((st.t - bt) / 60), fly: st.fly, idx: idx};
};
HOOK.under = (u, rn, ph, region) => {
    let w = region.width * region.scl(), hh = region.height * region.scl();
    if(ph.fly > 0.01){                // the flying worm's shadow on the ground
        $Draw.z($Layer.blockOver + 1);
        $Draw.color(0, 0, 0, 0.22 * ph.fly);
        $Draw.rect(region, u.x - 30 * ph.fly, u.y - 30 * ph.fly, w, hh, u.rotation - 90);
    }
    if(ph.broken){                     // living flesh under the torn plates, pulsing
        let f = reg(rn + "-flesh");
        if(f.found()){
            let p = $Mathf.sin($Time.time * 0.11 + (ph.idx + 2) * 0.7);
            $Draw.z($Layer.flyingUnitLow - 0.001);
            $Draw.color($Tmp.c1.set(1, 0.82 + 0.18 * p, 0.82 + 0.18 * p, 1));
            let s = 0.985 + 0.02 * p;
            $Draw.rect(f, u.x, u.y, w * s, hh * s, u.rotation - 90);
        }
    }
    $Draw.reset();
};
// v14.57: "catching" = the falter window in which it has dropped and crawls on its legs
// ---------------------------------------------------------------- v14.59: phase-change cutscenes and life cycles
// During a phase change the camera is pulled to the Culmination; it can't be hurt, can't attack, and races away from
// the enemy base. CY keeps how often it has been reborn: after one rebirth it changes phase sooner and can't nest again.
let CUTS = {}, CY = {}, camOwned = false;
function cyc(h){ return CY[h.id] || (CY[h.id] = {n: 0}); }
function p2At(h){ return cyc(h).n == 0 ? 0.5 : 0.4; }
function p3At(h){ return cyc(h).n == 0 ? 0.2 : 0.15; }
function healTo(h){ return cyc(h).n == 0 ? 0.6 : 0; }
function cutscene(h, dur, kind){
    let core = h.closestEnemyCore(), a = core != null ? $Angles.angle(core.x, core.y, h.x, h.y) : h.rotation;
    let W = $Vars.world.unitWidth(), H = $Vars.world.unitHeight(), m = 600;
    CUTS[h.id] = {t: 0, dur: dur, kind: kind, away: {x: $Mathf.clamp(h.x + $Angles.trnsx(a, 3000), m, W - m), y: $Mathf.clamp(h.y + $Angles.trnsy(a, 3000), m, H - m)}};
}
HOOK.cutscene = h => CUTS[h.id] != null;
// v14.61: a phase-2 charge dives at the base and peels off once it is close (headAI calls endCharge)
HOOK.charging = h => { let st = P2[h.id]; return st != null && st.p3 == null && st.charging > 0 && CUTS[h.id] == null; };
HOOK.endCharge = h => { let st = P2[h.id]; if(st != null) st.charging = 0; };
HOOK.jawOpen = h => { let st = P2[h.id]; return st != null && st.p3 != null && st.p3.vom != null && st.p3.vom.t < 200; };
function updateCuts(){
    let any = null;
    for(let id in CUTS){
        let c = CUTS[id], h = $Groups.unit.getByID(+id);
        if(h == null || h.dead){ delete CUTS[id]; continue; }
        c.t += $Time.delta;
        if(c.t >= c.dur){ delete CUTS[id]; if(c.kind == "rebirth") finishRebirth(h); continue; }
        any = h;
    }
    if($Vars.headless) return;
    if(any != null){
        // the camera is pulled to it and held there
        let inp = $Vars.control.input; camOwned = true;
        inp.logicCutscene = true; inp.logicCamPan.set(any.x, any.y); inp.logicCamSpeed = 0.12; inp.logicCutsceneZoom = -1;
    }else if(camOwned){ camOwned = false; $Vars.control.input.logicCutscene = false; }
}
function catching(st){ return st != null && st.falter != null && st.falter.t > 45 && st.falter.t < 230; }
HOOK.speed = u => {
    if(CUTS[u.id] != null) return [3.4, 1.6];
    let st = P2[u.id]; if(st == null) return null;
    if(st.p3 != null && st.p3.stage == "flee"){
        // big maps: it flies faster the farther its refuge is (it gets there in about 15 seconds)
        let d = u.dst(st.p3.dest.x, st.p3.dest.y);
        return [$Mathf.clamp(d / (900 * $Math.max(0.3, u.type.speed)), 3.2, 14), 2];
    }
    if(st.p3 != null) return [3.2, 2];
    if(catching(st)){ let b = C.BOOST[u.id] || 0; return [0.6 + 1.1 * b, 1 + 1.5 * b]; }
    return [1 + 1.6 * st.fly, 1 + 1.4 * st.fly];
};
HOOK.flying = h => P2[h.id] != null && !catching(P2[h.id]);
HOOK.phase2 = h => P2[h.id] != null;
HOOK.still = u => { let st = P2[u.id]; return st != null && st.p3 != null && (st.p3.stage == "curl" || st.p3.stage == "nest") && CUTS[u.id] == null; };
// the thrash just before it takes off again after a fall
HOOK.wiggle = u => { let st = P2[u.id]; if(st == null || st.falter == null) return 0; let t = st.falter.t; return t > 185 && t < 232 ? $Mathf.sin($Time.time * 0.7) * 32 * $Mathf.slope((t - 185) / 47) : 0; };
HOOK.layout = (h, i, s) => {
    let st = P2[h.id]; if(st == null || st.p3 == null || st.p3.lay == null || st.p3.stage == "rise") return null;
    let p = st.p3, L = p.lay[i + 1]; if(L == null) return null;
    if(p.stage == "curl"){ let f = p.from[i + 1], k = $Interp.smoother.apply($Math.min(1, p.t / CURL)); if(f == null) return L;
        return [$Mathf.lerp(f[0], L[0], k), $Mathf.lerp(f[1], L[1], k), $Mathf.slerp(f[2], L[2], k)]; }
    return L;
};
HOOK.forceBoost = h => catching(P2[h.id]);
HOOK.elevation = h => { let st = P2[h.id]; if(st != null && st.p3 != null) return st.p3.stage == "flee" ? 1 : 0; return st != null && st.fly > 0.6 ? 1 : 0; };
// phase 2 hangs back: it heads for a point far from the nearest enemy and loiters there, building Spar
const HANG = 1500;
HOOK.target = (h, tg) => {
    if(CUTS[h.id] != null) return CUTS[h.id].away;
    let st0 = P2[h.id]; if(st0 != null && st0.p3 != null) return st0.p3.stage == "flee" ? st0.p3.dest : null;
    let st = P2[h.id]; if(st == null || st.t < 240 || catching(st) || st.app != null) return null;
    // phase 2 keeps its distance, but every minute or so it makes a charge at the base
    if(st.charging > 0) return null;
    if(st.hold == null || (st.holdT -= $Time.delta) <= 0){
        st.holdT = 150;
        let e = tg != null ? tg : $Units.closestTarget(h.team, h.x, h.y, 4000);
        if(e == null){ st.hold = null; return null; }
        let a = $Angles.angle(e.x, e.y, h.x, h.y) + $Mathf.range(35), W = $Vars.world.unitWidth(), H = $Vars.world.unitHeight(), m = 500;
        st.hold = {x: $Mathf.clamp(e.x + $Angles.trnsx(a, HANG), m, W - m), y: $Mathf.clamp(e.y + $Angles.trnsy(a, HANG), m, H - m)};
    }
    return st.hold;
};

// ---------------------------------------------------------------- tentacles
const TN = 16, TLEN = 250, THP = 2500000;
let BLOODB = null;
HOOK.segDamage = (h, s, i, dmg) => {
    let st = P2[h.id]; if(st == null) return;
    st.tents.forEach($c40(i, dmg, h));
};
function newTents(segs){
    let out = [];
    for(let i = 1; i < segs.length - 1; i += 3) out.push({seg: i, sd: (i % 2 == 0 ? 1 : -1), hp: THP, n: TN, e: 0, ph: $Math.random() * 10, cd: rand(30, 90), pts: [], bleed: 0});
    return out;
}
function tentPts(tn, s, tg, reach){
    let bx = s.x + $Angles.trnsx(s.rotation - 90, tn.sd * 46, -18), by = s.y + $Angles.trnsy(s.rotation - 90, tn.sd * 46, -18);
    let ang = s.rotation - 90 * tn.sd - 20 * tn.sd, want = ang;
    if(tg != null) want = $Angles.angle(bx, by, tg.x, tg.y);
    let diff = $Mathf.clamp(((want - ang) % 360 + 540) % 360 - 180, -80, 80);
    let pts = [bx, by], x = bx, y = by, sl = TLEN / TN * tn.e * (reach || 1);
    for(let k = 1; k <= tn.n; k++){
        ang += $Mathf.sin($Time.time * 0.11 + k * 0.7 + tn.ph) * 10 + diff / TN * 1.6;
        x += $Angles.trnsx(ang, sl); y += $Angles.trnsy(ang, sl);
        pts.push(x, y);
    }
    return pts;
}
function cut(h, tn){
    let c = $Math.max(4, $Math.min(tn.n - 3, $Math.floor(rand(5, tn.n - 2))));
    let pts = tn.pts.slice(c * 2), angs = [];
    for(let k = 0; k + 3 < pts.length; k += 2) angs.push($Angles.angle(pts[k], pts[k + 1], pts[k + 2], pts[k + 3]));
    if(angs.length < 2) return;
    gibs.push({x: pts[0], y: pts[1], angs: angs, sl: TLEN / TN, t0: $Time.time, ph: $Math.random() * 10, tip: true, head: h.id});
    if(gibs.length > 120) gibs.shift();
    tn.n = c; tn.hp = THP * 0.6; tn.bleed = 240;
    bleed(pts[0], pts[1], 1.6); pool(pts[0], pts[1], 60);
    let s = snd("explosionReactorNeoplasm"); if(s != null) s.at(pts[0], pts[1], rand(1.2, 1.5), 0.9);
}
function drawCord(pts, n, w0, w1, dark){
    for(let k = 0; k < n; k++){
        let f = k / n, wd = w0 + (w1 - w0) * f;
        $Lines.stroke(wd); $Draw.color(dark ? $Tmp.c1.set(FLESH).mul(0.7) : FLESH);
        $Lines.line(pts[k * 2], pts[k * 2 + 1], pts[k * 2 + 2], pts[k * 2 + 3], false);
        $Lines.stroke(wd * 0.38); $Draw.color(dark ? $Tmp.c1.set(FLESH2).mul(0.7) : FLESH2);
        $Lines.line(pts[k * 2], pts[k * 2 + 1], pts[k * 2 + 2], pts[k * 2 + 3], false);
        if(k % 2 == 1){ $Draw.color(BLOOD); $Fill.circle(pts[k * 2], pts[k * 2 + 1], wd * 0.22); }
    }
    $Draw.color();
}

// ---------------------------------------------------------------- mind-controlled Spar
const SPARS = ["mantid", "ravager", "brute", "thornback", "hydra", "maw", "wyvern", "harrier", "dreadwing"];
let sparT = null;
function spawnSpar(h, segs, force){
    if(sparT == null){ sparT = []; SPARS.forEach($f41); }
    if(sparT.length == 0) return;
    let alive = 0; for(let k in spars){ let o = spars[k]; if(o.u.isValid() && !o.u.dead && o.head == h.id) alive++; }
    alive += births.filter($c42(h)).length;
    let st2 = P2[h.id]; if(alive >= (st2 != null && st2.p3 != null ? 30 : 16)) return;
    let t = force || sparT[$Math.floor($Math.random() * sparT.length)];
    let i = $Math.floor($Math.random() * segs.length), s = segs[i]; if(s == null) return;
    // v14.59: a patch of exposed flesh swells into a sac and bursts; the Spar is flung out and lands with a thud
    births.push({head: h.id, s: s, sd: $Math.random() < 0.5 ? -1 : 1, oy: rand(-35, 35), t: 0, type: t, big: force != null});
}
let births = [], flung = [];
function updateBirths(){
    for(let k = births.length - 1; k >= 0; k--){
        let b = births[k]; b.t += $Time.delta;
        if(b.s == null || !b.s.isValid()){ births.splice(k, 1); continue; }
        let dur = b.big ? 160 : 75;
        if(b.t < dur) continue;
        births.splice(k, 1);
        let h = $Groups.unit.getByID(+b.head); if(h == null) continue;
        let p = sacPos(b), a = b.s.rotation - 90 * b.sd;
        for(let q = 0; q < (b.big ? 6 : 3); q++) bleed(p.x + $Mathf.range(16), p.y + $Mathf.range(16), b.big ? 1.8 : 1.1, a);
        pool(p.x, p.y, b.big ? 90 : 35);
        $t3(p);
        let u = b.type.spawn(h.team, p.x + $Angles.trnsx(a, 20), p.y + $Angles.trnsy(a, 20));
        if(!b.big){ u.maxHealth *= 6; u.health = u.maxHealth; }
        u.rotation = a;
        $t4(u);
        flung.push({u: u, a: a, t: 0, head: h.id, big: b.big});
    }
    for(let k = flung.length - 1; k >= 0; k--){
        let f = flung[k], u = f.u; f.t += $Time.delta;
        if(!u.isValid() || u.dead){ flung.splice(k, 1); continue; }
        if(f.t < 26){ u.vel.set($Tmp.v1.trns(f.a, (f.big ? 3 : 5.5) * (1 - f.t / 30))); continue; }
        // the thud, then the new behaviour
        flung.splice(k, 1);
        u.vel.setZero();
        dustFx.at(u.x, u.y, 0, $Color.white, f.big ? 1.6 : 0.7); $Effect.shake(f.big ? 10 : 3, 14, u.x, u.y);
        $t5(f, u);
        $t6(u);
        let hs = u.type.hitSize;
        spars[u.id] = {u: u, head: f.head, ox: $Mathf.range(hs * 0.18), oy: rand(0.05, 0.32) * hs, r: $Mathf.range(40), sz: $Mathf.clamp(hs * 0.42, 14, f.big ? 90 : 40)};
    }
}
function sacPos(b){ let s = b.s; return {x: s.x + $Angles.trnsx(s.rotation - 90, b.sd * 82, b.oy), y: s.y + $Angles.trnsy(s.rotation - 90, b.sd * 82, b.oy)}; }
function birthDraw(){
    births.forEach($f43);
}
function spawnSparLegacy(){}

// ---------------------------------------------------------------- the phase change
function start(h, quiet){
    let segs = C.chains()[h.id] || [];
    P2[h.id] = {t: quiet ? 9999 : 0, fly: quiet ? 1 : 0, tents: newTents(segs), done: {}, sparT: 320, hold: null, holdT: 0,
        fabT: 420, jobs: [], appT: rand(1800, 3600), app: null, falterT: rand(2700, 4500), falter: null, screamT: rand(400, 900), chargeT: rand(2400, 3600), charging: 0};
    if(quiet) return;
    cutscene(h, 330, "p2");
    $t7(h);
    $Effect.shake(30, 120, h.x, h.y);
}
function burst(h, u, idx, big){
    let n = big ? 9 : $Math.floor(rand(4, 7));
    for(let k = 0; k < n; k++){
        let a = u.rotation + ($Math.random() < 0.5 ? 90 : -90) + $Mathf.range(60), sp = rand(1.5, 4.5) * (big ? 1.3 : 1);
        debris.push({x: u.x + $Mathf.range(60), y: u.y + $Mathf.range(40), z: rand(4, 20), vx: $Angles.trnsx(a, sp), vy: $Angles.trnsy(a, sp), vz: rand(3, 6),
            rot: $Math.random() * 360, vr: $Mathf.range(9), spr: "culmination-debris-" + $Math.floor($Math.random() * 4), sz: rand(0.8, 1.25), landed: false, head: h.id});
    }
    if(idx >= 0 && C2.isPort(idx)){     // the spike-port panel falls off
        let a = u.rotation + $Mathf.range(40);
        debris.push({x: u.x, y: u.y, z: 10, vx: $Angles.trnsx(a, 2.5), vy: $Angles.trnsy(a, 2.5), vz: 5, rot: u.rotation - 90, vr: $Mathf.range(7), spr: "culmination-spike-panel", sz: 1, landed: false, head: h.id, panel: true});
    }
    if(debris.length > 600) debris.splice(0, debris.length - 600);
    for(let k = 0; k < (big ? 6 : 3); k++) bleed(u.x + $Mathf.range(80), u.y + $Mathf.range(50), big ? 1.5 : 1.1);
    pool(u.x, u.y, 40);
    $Effect.shake(big ? 14 : 5, 30, u.x, u.y);
    if($Math.random() < 0.3 || big){ let s = snd("explosionReactorNeoplasm"); if(s != null) s.at(u.x, u.y, rand(0.7, 0.9), 1.4); }
}
function updateHead(h, segs){
    let st = P2[h.id];
    if(st == null){
        if(!$Vars.net.client() && h.health < h.maxHealth * p2At(h)) start(h, loadT < 120);
        return;
    }
    st.t += $Time.delta;
    if(st.p3 == null){ if(st.charging > 0) st.charging -= $Time.delta; else if((st.chargeT -= $Time.delta) <= 0){ st.chargeT = rand(3000, 4800); st.charging = 1100; $t8(h); } }
    st.fly = $Mathf.clamp((st.t - 60) / 180);
    // it sometimes loses flight, drops almost to the ground and catches itself on its legs
    if(st.p3 == null && !$Vars.net.client() && st.t > 400 && h.health < h.maxHealth * p3At(h)) startP3(h, segs, st);
    if(st.p3 != null){ st.falter = null; if(st.app != null) dropNodes(st.app); st.app = null; updateP3(h, segs, st); }
    if(st.p3 == null && st.fly >= 1 && st.falter == null && st.app == null && (st.falterT -= $Time.delta) <= 0){
        st.falter = {t: 0}; st.falterT = rand(2700, 4500);
        $t9(h);
    }
    if(st.falter != null){
        let f = st.falter; f.t += $Time.delta;
        let ft = f.t;
        st.fly = ft < 45 ? 1 - 0.85 * $Interp.pow2In.apply(ft / 45) : ft < 230 ? 0.15 : $Math.min(1, 0.15 + 0.85 * (ft - 230) / 120);
        if(ft < 45 && $Math.random() < 0.3){ let s = segs[$Math.floor($Math.random() * segs.length)]; if(s != null) $Fx.smokeCloud.at(s.x + $Mathf.range(60), s.y + $Mathf.range(60)); }
        if(f.t >= 45 && !f.caught){
            f.caught = true; $Effect.shake(26, 70, h.x, h.y);
            // its feet slam down: big craters either side of the body
            [h].concat(segs).forEach($c44(h));
        }
        if(ft > 185 && ft < 232 && $Math.random() < 0.2){ $Effect.shake(8, 10, h.x, h.y); let s = segs[$Math.floor($Math.random() * segs.length)]; if(s != null) dustFx.at(s.x, s.y, 0, $Color.white, 0.8); }
        if(ft > 350) st.falter = null;
    }
    // the wave of bursting plates
    let all = [h].concat(segs);
    for(let i = 0; i < all.length; i++){
        let u = all[i]; if(u == null) continue;
        let idx = i - 1, bt = burstT(idx);
        if(st.t >= bt && !st.done[idx]){ st.done[idx] = true; if(st.t < bt + 30) burst(h, u, idx, idx < 0); }
        // wings tear out in sprays of blood
        if(st.t >= bt + 10 && st.t < bt + 70 && (idx < 0 || idx % 2 == 0) && $Math.random() < 0.12 * $Time.delta){
            let sd = $Math.random() < 0.5 ? -1 : 1;
            bleed(u.x + $Angles.trnsx(u.rotation - 90, sd * 100, 8), u.y + $Angles.trnsy(u.rotation - 90, sd * 100, 8), 1.2, u.rotation - 90 * sd);
        }
    }
    // tentacles
    let tg = null;
    st.tents.forEach($c45(segs, st, h));
    // mind-controlled Spar
    if(st.t > 320 && !$Vars.net.client() && (st.sparT -= $Time.delta) <= 0){ st.sparT = st.p3 != null && st.p3.stage == "nest" ? rand(100, 180) : rand(240, 420); spawnSpar(h, segs); spawnSpar(h, segs); }
    // rare metallic, horrific screams
    if(st.t > 200 && (st.screamT -= $Time.delta) <= 0){
        st.screamT = rand(900, 1800);
        let u = all[$Math.floor($Math.random() * all.length)];
        if(u != null){ $t10(u); $Effect.shake(6, 50, u.x, u.y); }
    }
    if(!$Vars.net.client() && st.t > 420){ updateFab(h, segs, st); if(st.p3 == null) updateApp(h, segs, st); }
}
// ---------------------------------------------------------------- phase 2: bays fabricate units, cranes lower them
const FAB_OPEN = 40, FAB_BUILD = 300, FAB_CRANE = 430, FAB_END = 470;
let fabTypes = null;
function pickFab(){
    if(fabTypes == null){
        fabTypes = [];
        $t11();
    }
    return fabTypes.length > 0 ? fabTypes[$Math.floor($Math.random() * fabTypes.length)] : null;
}
let FABS = {};   // unit id -> head id (fabricated units alive)
function updateFab(h, segs, st){
    if((st.fabT -= $Time.delta) <= 0 && st.jobs.length < 2){
        st.fabT = rand(900, 1500);
        let alive = 0; for(let k in FABS){ let u = $Groups.unit.getByID(+k); if(u == null || u.dead) delete FABS[k]; else if(FABS[k] == h.id) alive++; }
        let cand = []; segs.forEach($c46(st, cand));
        let type = pickFab();
        if(alive < (st.p3 != null ? 12 : 6) && cand.length > 0 && type != null){
            st.jobs.push({i: cand[$Math.floor($Math.random() * cand.length)], sd: $Math.random() < 0.5 ? -1 : 1, t: 0, type: type});
            // (v14.59: no fabrication crackle)
        }
    }
    for(let k = st.jobs.length - 1; k >= 0; k--){
        let j = st.jobs[k], s = segs[j.i];
        if(s == null || !s.isValid()){ st.jobs.splice(k, 1); continue; }
        let t0 = j.t; j.t += $Time.delta;
        let bay = bayPos(s, j);
        if(t0 < FAB_BUILD && j.t >= FAB_BUILD){ $t12(bay); }
        if(j.t > FAB_OPEN && j.t < FAB_BUILD && $Math.random() < 0.06) $Fx.hitLaserBlast.at(bay.x + $Mathf.range(10), bay.y + $Mathf.range(16), $Math.random() * 360, $Color.valueOf("ffd27a"));
        if(t0 < FAB_CRANE && j.t >= FAB_CRANE){
            let p = cranePos(s, j, 1);
            let u = j.type.spawn(h.team, p.x, p.y); u.rotation = s.rotation;
            FABS[u.id] = h.id;
            dustFx.at(p.x, p.y, 0, $Color.white, 1.2); $Effect.shake(6, 20, p.x, p.y);
            $t13(p);
        }
        if(j.t >= FAB_END) st.jobs.splice(k, 1);
    }
}
function bayPos(s, j){ return {x: s.x + $Angles.trnsx(s.rotation - 90, 25 * j.sd, 25), y: s.y + $Angles.trnsy(s.rotation - 90, 25 * j.sd, 25)}; }
function cranePos(s, j, k){
    let b = bayPos(s, j), out = 170 * $Interp.smooth.apply(k);
    return {x: b.x + $Angles.trnsx(s.rotation - 90, out * j.sd, 0), y: b.y + $Angles.trnsy(s.rotation - 90, out * j.sd, 0)};
}
function fabDraw(h, segs, st){
    st.jobs.forEach($c47(segs, h));
}

// ---------------------------------------------------------------- phase 2: the gargantuan appendage that smashes a core
const APP_WARN = 180, APP_OUT = 480, APP_HOLD = 90, APP_BACK = 150, APP_HP = 30000000;   // v14.59: slow, and it can be shot back
function coreTarget(h){
    let best = null, bc = 1e9;
    $Vars.state.teams.active.each(cons(td => {
        if(td.team == h.team || td.cores.size < 2) return;        // never the last core a team has
        td.cores.each(cons(c => {
            let n = 0; $Vars.indexer.eachBlock(td.team, c.x, c.y, 30 * 8, boolf($f48), cons(b => n++));
            if(n < bc){ bc = n; best = c; }
        }));
    }));
    return best;
}
function updateApp(h, segs, st){
    if(st.app == null){
        if(catching(st) || (st.appT -= $Time.delta) > 0) return;
        st.appT = rand(3600, 6000);
        let c = coreTarget(h); if(c == null) return;
        let s = null, bd = 1e12; [h].concat(segs).forEach(u => { if(u != null){ let d = u.dst(c); if(d < bd){ bd = d; s = u; } } });
        st.app = {core: c, base: s, t: 0, phase: 0, sw: rand(0.12, 0.22) * ($Math.random() < 0.5 ? 1 : -1), tx: c.x, ty: c.y, hp: APP_HP, nodes: []};
        $t14(h);
        return;
    }
    let a = st.app; a.t += $Time.delta;
    if(a.base == null || !a.base.isValid()){ dropNodes(a); st.app = null; return; }
    if(a.phase == 1) updateNodes(h, a);
    if(a.phase == 1 && a.hp <= 0){
        // shot enough: it reels back without striking
        a.ext = $Interp.pow3In.apply($Math.min(1, a.t / APP_OUT));
        let tip = appPoint(a, a.ext);
        a.phase = 3; a.t = 0; a.hurt = true; dropNodes(a);
        for(let k = 0; k < 6; k++) bleed(tip.x + $Mathf.range(80), tip.y + $Mathf.range(80), 1.6);
        $t15(h);
        return;
    }
    if(a.phase == 0 && a.t >= APP_WARN){ a.phase = 1; a.t = 0; }
    else if(a.phase == 1 && a.t >= APP_OUT){
        a.phase = 2; a.t = 0; dropNodes(a);
        if(a.core != null && a.core.isValid() && !a.core.dead){
            Damage.damage(h.team, a.tx, a.ty, 300, 4000000, true, true, true);
            if(a.core.isValid() && !a.core.dead) a.core.kill();
        }
        crater(a.tx, a.ty, 24);
        for(let k = 0; k < 10; k++){ bleed(a.tx + $Mathf.range(160), a.ty + $Mathf.range(160), 2); $Fx.dynamicExplosion.at(a.tx + $Mathf.range(140), a.ty + $Mathf.range(140), 4); }
        $Fx.spawnShockwave.at(a.tx, a.ty, 300); $Effect.shake(40, 120, a.tx, a.ty);
        $t16(a);
    }
    else if(a.phase == 2 && a.t >= APP_HOLD){ a.phase = 3; a.t = 0; }
    else if(a.phase == 3 && a.t >= APP_BACK) st.app = null;
}
function crater(x, y, r){ $t17(x, y, r); }
// hittable points along the appendage (invisible units); what they take comes off its health pool
const nodeT = (() => {
    let t = extend(UnitType, "culmination-appendage-node", { draw(u){}, drawShadow(u){}, drawSoftShadow(u){}, drawCell(u){}, drawLight(u){}, update(u){} });
    t.constructor = prov($f49);
    t.localizedName = "Appendage"; t.description = "A point on the Culmination's gargantuan appendage. Shoot it enough and the appendage reels back.";
    t.hidden = true; t.flying = false; t.hovering = true; t.physics = false; t.health = 1000000; t.armor = 40; t.hitSize = 110; t.speed = 0;
    t.engineSize = 0; t.itemCapacity = 0; t.useUnitCap = false; t.createWreck = false; t.createScorch = false; t.deathExplosionEffect = $Fx.none; t.deathSound = $Sounds.none;
    t.canDrown = false; t.isEnemy = true; t.drawShields = false; t.playerControllable = false; t.logicControllable = false;
    t.aiController = prov($f50); t.controller = func($f51);
    return t;
})();
function appPoint(a, e){
    let bx = a.base.x, by = a.base.y, dx = a.tx - bx, dy = a.ty - by;
    let cx = bx + dx * 0.5 - dy * a.sw, cy = by + dy * 0.5 + dx * a.sw, t = e, q = (1 - t) * (1 - t), w2 = 2 * (1 - t) * t, z2 = t * t;
    return {x: q * bx + w2 * cx + z2 * a.tx, y: q * by + w2 * cy + z2 * a.ty};
}
function updateNodes(h, a){
    if(nodeT == null) return;
    let e = $Interp.pow3In.apply($Math.min(1, a.t / APP_OUT));
    a.nodes = a.nodes.filter($f52);
    if(e > 0.02) for(let k = a.nodes.length; k < 4; k++){ let u = nodeT.spawn(h.team, a.base.x, a.base.y); u.shield = 1e9; a.nodes.push(u); }
    for(let k = 0; k < a.nodes.length; k++){
        let u = a.nodes[k]; if(u == null || !u.isValid()) continue;
        let p = appPoint(a, e * (0.4 + 0.2 * k));
        u.set(p.x, p.y); u.vel.setZero(); u.elevation = 0;
        if(u.shield < 1e9){ a.hp -= (1e9 - u.shield) * 4; }
        u.shield = 1e9; u.health = u.maxHealth;
    }
}
function dropNodes(a){ if(a.nodes) a.nodes.forEach($f53); a.nodes = []; }
function appDraw(st){
    let a = st.app; if(a == null) return;
    if(a.phase == 0){        // a pulsing red warning over the doomed core
        $Draw.z($Layer.flyingUnit + 1);
        let p = $Mathf.absin($Time.time, 6, 1);
        $Lines.stroke(4 + 3 * p, ca($Tmp.c1, $Color.valueOf("ff2a2a"), 0.5 + 0.5 * p)); $Lines.circle(a.tx, a.ty, 120 + 40 * (1 - a.t / APP_WARN));
        $Lines.poly(a.tx, a.ty, 3, 70 + 20 * p, $Time.time * 2); $Draw.reset();
        return;
    }
    let e = a.phase == 1 ? $Interp.pow3In.apply($Math.min(1, a.t / APP_OUT)) : a.phase == 2 ? 1 : (a.ext != null ? a.ext : 1) * (1 - $Interp.pow2.apply($Math.min(1, a.t / APP_BACK)));
    if(e < 0.01) return;
    let bx = a.base.x, by = a.base.y, dx = a.tx - bx, dy = a.ty - by, len = $Math.sqrt(dx * dx + dy * dy);
    let cx = bx + dx * 0.5 - dy * a.sw, cy = by + dy * 0.5 + dx * a.sw;
    let n = $Math.max(6, $Math.min(140, $Math.round(len * e / 50))), pts = [];
    for(let i = 0; i <= n; i++){
        let t = e * i / n, q = (1 - t) * (1 - t), w2 = 2 * (1 - t) * t, z2 = t * t;
        let wob = $Mathf.sin($Time.time * 0.1 + i * 0.5) * 14 * (a.phase == 2 ? 0.4 : 1);
        let px = q * bx + w2 * cx + z2 * a.tx, py = q * by + w2 * cy + z2 * a.ty;
        pts.push(px + $Angles.trnsx($Angles.angle(bx, by, a.tx, a.ty) + 90, wob), py + $Angles.trnsy($Angles.angle(bx, by, a.tx, a.ty) + 90, wob));
    }
    $Draw.z($Layer.flyingUnit + 0.6);
    for(let i = 0; i < n; i++){
        let f = i / n, pulse = 1 + 0.18 * $Mathf.sin($Time.time * 0.2 - i * 0.6), wd = (150 - 80 * f) * pulse;
        $Lines.stroke(wd); $Draw.color($Tmp.c1.set(FLESH).mul(0.85)); $Lines.line(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], false);
        $Fill.circle(pts[i * 2 + 2], pts[i * 2 + 3], wd * 0.5);
        $Draw.color($Tmp.c1.set(FLESH).mul(1.15)); $Fill.circle(pts[i * 2 + 2] + 0, pts[i * 2 + 3], wd * 0.36);
        $Lines.stroke(wd * 0.5); $Draw.color(FLESH2); $Lines.line(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], false);
        $Lines.stroke(wd * 0.12); $Draw.color(BLOOD2); $Lines.line(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], false);
        if(i % 3 == 0){       // bone spurs and sores along it
            let ang = $Angles.angle(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3]);
            $Draw.color($Color.valueOf("d8c8a8")); $Fill.tri(pts[i * 2] + $Angles.trnsx(ang + 90, wd * 0.45), pts[i * 2 + 1] + $Angles.trnsy(ang + 90, wd * 0.45),
                pts[i * 2] + $Angles.trnsx(ang + 90, wd * 0.8), pts[i * 2 + 1] + $Angles.trnsy(ang + 90, wd * 0.8), pts[i * 2] + $Angles.trnsx(ang, 18), pts[i * 2 + 1] + $Angles.trnsy(ang, 18));
            $Draw.color(BLOOD); $Fill.circle(pts[i * 2] + $Angles.trnsx(ang - 90, wd * 0.2), pts[i * 2 + 1] + $Angles.trnsy(ang - 90, wd * 0.2), wd * 0.1);
        }
    }
    // the club at its end: a swollen mass ringed with teeth
    let ex = pts[n * 2], ey = pts[n * 2 + 1];
    $Draw.color($Tmp.c1.set(FLESH).mul(0.8)); $Fill.circle(ex, ey, 120); $Draw.color(FLESH2); $Fill.circle(ex, ey, 86);
    $Draw.color($Color.valueOf("d8c8a8")); for(let k = 0; k < 14; k++){ let ang = k * 360 / 14 + $Time.time * 0.3; $Fill.tri(ex + $Angles.trnsx(ang - 6, 84), ey + $Angles.trnsy(ang - 6, 84), ex + $Angles.trnsx(ang + 6, 84), ey + $Angles.trnsy(ang + 6, 84), ex + $Angles.trnsx(ang, 130), ey + $Angles.trnsy(ang, 130)); }
    $Draw.color(BLOOD); $Fill.circle(ex, ey, 40);
    $Draw.reset();
}

// ---------------------------------------------------------------- the mind control slips: Spar resist or seize
let idleAI = () => extend(AIController, { updateMovement(){}, updateWeapons(){ let u = this.unit; for(let i = 0; i < u.mounts.length; i++) u.mounts[i].shoot = false; u.isShooting = false; } });
function updateSpars(){
    for(let k in spars){
        let o = spars[k], u = o.u;
        if(!u.isValid() || u.dead) continue;
        if(o.st == null){
            if((o.cd = (o.cd == null ? rand(300, 900) : o.cd) - $Time.delta) > 0) continue;
            o.cd = rand(400, 900);
            let r = $Math.random();
            if(r < 0.3){ o.st = "resist"; o.t = rand(180, 300); }
            else if(r < 0.5){ o.st = "seize"; o.t = rand(240, 360); o.flip = $Math.random() < 0.5 ? 1 : -1; }
            else continue;
            o.ctrl = u.controller(); u.controller(idleAI());
            $t18(o, u);
            continue;
        }
        o.t -= $Time.delta;
        u.vel.setZero();
        if(o.st == "resist"){
            u.rotation += $Mathf.range(14);
            if($Math.random() < 0.06){ u.damagePierce(u.maxHealth * 0.035); $Fx.hitLaserBlast.at(u.x, u.y, $Math.random() * 360, $Color.valueOf("ff3a3a")); bleed(u.x, u.y, 0.5); }
        }else if($Math.random() < 0.1) bleed(u.x + $Mathf.range(8), u.y + $Mathf.range(8), 0.35);
        if(o.t <= 0){
            o.st = null;
            $t19(u);
        }
    }
}
function seizeDraw(){
    for(let k in spars){
        let o = spars[k], u = o.u;
        if(o.st != "seize" || !u.isValid()) continue;
        // flipped on its back: the belly up (mirrored, darkened), legs thrashing, the whole body jerking
        let icon = u.type.fullIcon, w = icon.width * icon.scl(), hh = icon.height * icon.scl();
        let jx = $Mathf.range(3), jy = $Mathf.range(3), rot = u.rotation - 90 + $Mathf.sin($Time.time * 1.7 + u.id, 1, 22) + $Mathf.range(6);
        $Draw.z((u.type.flying ? $Layer.flyingUnit : $Layer.legUnit) + 0.9);
        $Draw.color(0.62, 0.5, 0.52, 1);
        $Draw.rect(icon, u.x + jx, u.y + jy, w * o.flip, -hh, rot);
        $Draw.color($Tmp.c1.set(FLESH2));
        for(let l = 0; l < 6; l++){
            let a = rot + 90 + (l < 3 ? 60 : -60) + (l % 3 - 1) * 30, wig = $Mathf.sin($Time.time * 2.2 + l * 1.9 + u.id, 1, 30);
            let x1 = u.x + $Angles.trnsx(a, w * 0.25), y1 = u.y + $Angles.trnsy(a, w * 0.25);
            $Lines.stroke($Math.max(2, w * 0.06)); $Lines.line(x1, y1, x1 + $Angles.trnsx(a + wig, w * 0.4), y1 + $Angles.trnsy(a + wig, w * 0.4));
        }
        if($Math.random() < 0.2){ $Draw.color($Color.white); $Fill.circle(u.x + $Mathf.range(w * 0.2), u.y + $Mathf.range(w * 0.2), rand(1, 3)); }
        $Draw.reset();
    }
}

// ---------------------------------------------------------------- phase 3 (below 20%): flee, coil, nest, rebuild
const CURL = 240;
function fleePoint(h){
    let cores = [];
    $Vars.state.teams.active.each(cons($c54(h, cores)));
    let W = $Vars.world.unitWidth(), H = $Vars.world.unitHeight(), m = $Math.min(720, $Math.min(W, H) * 0.2), best = null, bs = -1;
    for(let x = m; x <= W - m; x += $Math.max(160, (W - 2 * m) / 14)) for(let y = m; y <= H - m; y += $Math.max(160, (H - 2 * m) / 14)){
        if($Mathf.dst(x, y, h.x, h.y) > 4200) continue;        // big maps: a refuge within reach, not across the world
        let sc = 1e9;
        if(cores.length > 0) cores.forEach(c => { sc = $Math.min(sc, $Mathf.dst(x, y, c.x, c.y)); });
        else sc = $Mathf.dst(x, y, h.x, h.y);
        if(sc > bs){ bs = sc; best = {x: x, y: y}; }
    }
    return best || {x: W / 2, y: H / 2};
}
function spiral(cx, cy, n){
    // an Archimedean coil, tail at the centre, head at the outer end; [x, y, rotation] per unit (0 = head)
    let b = 235 / (2 * $Math.PI), r0 = 120, pts = [], th = 0, s = 0, want = [], lens = [0];
    for(let i = 1; i < n; i++) lens.push(FIRST_ + (i - 1) * 100);
    let total = lens[n - 1], fine = [];
    while(s <= total + 50){ let r = r0 + b * th; fine.push([th, r, s]); let ds = 2; th += ds / $Math.sqrt(r * r + b * b); s += ds; }
    let at = $c55(fine, cx, cy);
    for(let i = 0; i < n; i++){
        let q = total - lens[i], p = at(q), p2 = at(q + 30);
        pts.push([p[0], p[1], $Angles.angle(p[0], p[1], p2[0], p2[1])]);
    }
    return pts;
}
const FIRST_ = 190;
function startP3(h, segs, st){
    st.p3 = {stage: "flee", t: 0, dest: fleePoint(h), lay: null, from: null, fix: {}, fixed: {}, blocks: [], mech: [], workers: [], buildT: 200, workT: 120, wing: 1, ammoT: 0,
        anch: [], veins: [], corr: 6, corrT: 0, leakT: 0, vomT: 900, vom: null, garT: rand(1800, 3000)};
    cutscene(h, 300, "p3");
    for(let k = 0; k < 2; k++){ $t20(k, h); }
    $Effect.shake(36, 150, h.x, h.y);
    for(let k = 0; k < 8; k++) bleed(h.x + $Mathf.range(120), h.y + $Mathf.range(120), 1.5);
}
const NEST = {organic: [["spar-carapace", 30], ["spar-rampart", 9], ["spar-bastion", 10], ["spar-thorn", 8], ["spar-bile-spitter", 10], ["spar-bone-lancer", 8],
    ["spar-gorge", 3], ["spar-heartspine", 1], ["spar-mending-node", 5]], mech: [["thorium-wall-large", 6], ["plastanium-wall-large", 4], ["ripple", 2], ["fuse", 2], ["cyclone", 1]]};
const AMMO = {"ripple": "graphite", "fuse": "thorium", "cyclone": "plastanium"};
let nestTable = null;
function pickBlock(){
    if(nestTable == null){ nestTable = []; [["organic", NEST.organic], ["mech", NEST.mech]].forEach($f56); }
    let tot = 0; nestTable.forEach(e => tot += e[1]); let r = $Math.random() * tot;
    for(let i = 0; i < nestTable.length; i++){ r -= nestTable[i][1]; if(r <= 0) return nestTable[i]; }
    return nestTable[0];
}
function free(b, tx, ty){
    let off = $Math.floor((b.size - 1) / 2);
    for(let dx = 0; dx < b.size; dx++) for(let dy = 0; dy < b.size; dy++){
        let t = $Vars.world.tile(tx + dx - off, ty + dy - off);
        if(t == null || t.build != null || t.block() != Blocks.air || t.floor().isDeep() || t.floor().isLiquid) return false;
    }
    return true;
}
function build(h, st, p){
    if(p.blocks.length >= 170) return;
    let e = pickBlock(); if(e == null) return;
    let b = e[0], wall = b instanceof Wall, n = wall ? 3 : 1, a = $Math.random() * 360, r = (720 + $Math.random() * 220) / 8;
    let tx = $Math.round(World.toTile(p.dest.x) + $Math.cos(a * $Mathf.degRad) * r), ty = $Math.round(World.toTile(p.dest.y) + $Math.sin(a * $Mathf.degRad) * r);
    for(let k = 0; k < n; k++){
        let x = tx + $Math.round(-$Math.sin(a * $Mathf.degRad) * b.size * k), y = ty + $Math.round($Math.cos(a * $Mathf.degRad) * b.size * k);
        if(!free(b, x, y)) continue;
        let t = $Vars.world.tile(x, y); t.setNet(b, h.team, 0);
        if(t.build != null){
            p.blocks.push(t.build); if(AMMO[b.name] != null) p.mech.push(t.build);
            $Fx.placeBlock.at(t.build.x, t.build.y, b.size);
            if(e[2] == "organic") bleed(t.build.x, t.build.y, 0.5 + b.size * 0.2);
        }
    }
    $t21(e, tx, ty);
}
function feed(p){
    p.mech = p.mech.filter($f57);
    p.mech.forEach($f58);
}
let WORKER = null;
function updateWorkers(h, segs, st, p){
    if(WORKER == null) WORKER = $Vars.content.unit("synapse-spar-tick") || $Vars.content.unit("synapse-spar-mite");
    p.workers = p.workers.filter($f59);
    if(WORKER != null && p.workers.length < 10 && (p.workT -= $Time.delta) <= 0){
        p.workT = 90;
        let s = segs[$Math.floor($Math.random() * segs.length)];
        if(s != null){ let u = WORKER.spawn(h.team, s.x + $Mathf.range(60), s.y + $Mathf.range(60)); $t22(u); p.workers.push({u: u, st: "seek", d: null}); bleed(u.x, u.y, 0.4); }
    }
    let live = debris.filter($c60(h, p));
    // v14.60: plates that can't be found (lost, removed, out of reach) are replaced by new ones turning up around the nest
    if((p.plateT = (p.plateT || 0) - $Time.delta) <= 0){
        p.plateT = 120;
        let need = 0; segs.forEach((sg, i) => { if(sg != null && st.done[i] && !p.fixed[i]) need += 3 - (p.fix[i] || 0); });
        let have = live.length + p.workers.filter($f61).length;
        for(let k = 0; k < $Math.min(4, need - have); k++){
            let a = $Math.random() * 360, r = rand((p.r0 || 600) * 0.6, (p.r0 || 600) + 700), x = p.dest.x + $Angles.trnsx(a, r), y = p.dest.y + $Angles.trnsy(a, r);
            debris.push({x: x, y: y, z: 0, vx: 0, vy: 0, vz: 0, rot: $Math.random() * 360, vr: 0, spr: "culmination-debris-" + $Math.floor($Math.random() * 4), sz: rand(0.8, 1.2), landed: true, head: h.id});
            dustFx.at(x, y, 0, $Color.white, 0.4);
        }
    }
    p.workers.forEach($c62(live, segs, p, st, h));
}
function updateP3(h, segs, st){
    let p = st.p3; p.t += $Time.delta;
    if(p.stage == "flee"){
        st.fly = 1;
        if(h.within(p.dest.x, p.dest.y, 460) || p.t > 60 * 60){
            p.stage = "curl"; p.t = 0;
            p.lay = spiral(p.dest.x, p.dest.y, segs.length + 1);
            p.from = [[h.x, h.y, h.rotation]].concat(segs.map($f63));
            $t24(h);
        }
        return;
    }
    if(p.stage == "curl"){
        let k = $Interp.smoother.apply($Math.min(1, p.t / CURL)), L = p.lay[0], f = p.from[0];
        h.set($Mathf.lerp(f[0], L[0], k), $Mathf.lerp(f[1], L[1], k)); h.rotation = $Angles.moveToward(h.rotation, L[2], 2 * $Time.delta);
        st.fly = 1 - k; p.wing = 1 - k;
        if(p.t >= CURL){
            p.stage = "nest"; p.t = 0;
            nestStart(h, segs, st, p);
            $Effect.shake(30, 90, h.x, h.y);
            [h].concat(segs).forEach($f64);
            $t25(h);
        }
        return;
    }
    if(p.stage == "rise"){ st.fly = 0; p.wing = 0; return; }        // rebirth: it is crawling away (cutscene)
    // the nest
    st.fly = 0; p.wing = 0;
    let L = p.lay[0]; h.set(L[0], L[1]); h.rotation = L[2];
    if(h.health < h.maxHealth * healTo(h)) C.selfHeal(h, h.maxHealth * 0.000012 * $Time.delta);       // ~8 minutes from 20% to 60% (plus repairs)
    updateNest(h, segs, st, p);
    if((p.buildT -= $Time.delta) <= 0){ p.buildT = rand(60, 150); build(h, st, p); }
    if((p.ammoT -= $Time.delta) <= 0){ p.ammoT = 300; feed(p); }
    st.fabT -= $Time.delta;            // fabrication runs twice as fast
    updateWorkers(h, segs, st, p);
}
function nestStart(h, segs, st, p){
    // it sheds cracked plating as it settles - the workers' first loads, right around the nest
    for(let k = 0; k < 110; k++){
        let s = segs[$Math.floor($Math.random() * segs.length)]; if(s == null) continue;
        let a = $Angles.angle(p.dest.x, p.dest.y, s.x, s.y) + $Mathf.range(50), sp = rand(1.5, 3.5);
        debris.push({x: s.x, y: s.y, z: rand(4, 14), vx: $Angles.trnsx(a, sp), vy: $Angles.trnsy(a, sp), vz: rand(2, 4.5), rot: $Math.random() * 360, vr: $Mathf.range(8),
            spr: "culmination-debris-" + $Math.floor($Math.random() * 4), sz: rand(0.8, 1.2), landed: false, head: h.id});
    }
    // the coil's outer edge: veins and corruption spread from there
    let R0 = 0; segs.forEach(s => { if(s != null) R0 = $Math.max(R0, $Mathf.dst(s.x, s.y, p.dest.x, p.dest.y)); });
    p.r0 = R0 = $Math.max(300, R0 + 60);
    // anchor tendrils driven into the ground around the coil
    for(let k = 0; k < 10; k++){
        let i = $Math.floor(rand(2, segs.length - 2)), s = segs[i]; if(s == null) continue;
        let a = $Angles.angle(p.dest.x, p.dest.y, s.x, s.y) + $Mathf.range(40) + (k % 2 == 0 ? 0 : 180), d = rand(220, 340);
        p.anch.push({i: i, ax: s.x + $Angles.trnsx(a, d), ay: s.y + $Angles.trnsy(a, d), ph: $Math.random() * 10, grow: 0, snap: -1});
    }
    // veins spreading through the ground, like a Spar heart's
    for(let k = 0; k < 16; k++){
        let a = k * 22.5 + $Mathf.range(8), r = R0, x = p.dest.x + $Angles.trnsx(a, r), y = p.dest.y + $Angles.trnsy(a, r), pts = [[x, y, r]];
        while(r < R0 + 75 * 8){ a += $Mathf.range(26); let step = rand(30, 60); x += $Angles.trnsx(a, step); y += $Angles.trnsy(a, step); r += step; pts.push([x, y, r]);
            if($Math.random() < 0.12){ let b = a + ($Math.random() < 0.5 ? 45 : -45), bx = x, by = y, br = r, bp = [[bx, by, br]]; for(let j = 0; j < 5; j++){ b += $Mathf.range(25); bx += $Angles.trnsx(b, 34); by += $Angles.trnsy(b, 34); br += 34; bp.push([bx, by, br]); } p.veins.push(bp); } }
        p.veins.push(pts);
    }
}
let fleshFloor = null;
function updateNest(h, segs, st, p){
    // the anchors grow in and pump; the ground corrupts outward into flesh
    p.anch.forEach($f65);
    p.corr = $Math.min(75, p.corr + $Time.delta / 70);
    if((p.corrT -= $Time.delta) <= 0){
        p.corrT = 6;
        if(fleshFloor == null) fleshFloor = $Vars.content.block("synapse-spar-flesh");
        if(fleshFloor != null){
            // creeps outward as one connected stain: a tile turns only next to flesh (or under the coil itself)
            let cx = World.toTile(p.dest.x), cy = World.toTile(p.dest.y), R = p.r0 / 8 + p.corr, seed = p.r0 / 8 + 2, r1 = p.r0 / 8 - 8;
            for(let k = 0; k < 90; k++){
                let a = $Math.random() * 360, r = r1 + $Math.random() * (R - r1);
                let x = cx + $Math.round($Math.cos(a * $Mathf.degRad) * r), y = cy + $Math.round($Math.sin(a * $Mathf.degRad) * r);
                let t = $Vars.world.tile(x, y);
                if(t == null || t.floor().isLiquid || t.floor() == fleshFloor) continue;
                let ok = r < seed;
                for(let q = 0; q < 4 && !ok; q++){ let n = t.nearby(q); if(n != null && n.floor() == fleshFloor) ok = true; }
                if(ok) t.setFloorNet(fleshFloor, t.overlay());
            }
        }
    }
    // it leaks blood
    if((p.leakT -= $Time.delta) <= 0){ p.leakT = 18; let s = segs[$Math.floor($Math.random() * segs.length)]; if(s != null){ bleed(s.x + $Mathf.range(70), s.y + $Mathf.range(40), 0.7); if($Math.random() < 0.3) pool(s.x, s.y, 20); } }
    // more screams
    if(st.screamT > 700) st.screamT = rand(300, 700);
    // a Gargantua now and then, from a great swelling sac
    if((p.garT -= $Time.delta) <= 0){
        p.garT = rand(3600, 5400);
        let g = $Vars.content.unit("synapse-spar-gargantua"), n = 0;
        for(let k in spars){ let o = spars[k]; if(o.u.isValid() && o.u.type == g) n++; }
        if(g != null && n < 2) spawnSpar(h, segs, g);
    }
    // it vomits up a smaller copy of itself to guard the nest
    if(p.vom == null && (p.vomT -= $Time.delta) <= 0){
        p.vomT = rand(4800, 7200);
        let C4 = null; try{ C4 = require("culmination4"); }catch(e){}
        if(C4 != null && C4.alive(h) == 0) p.vom = {t: 0, C4: C4};
    }
    if(p.vom != null){
        let v = p.vom; v.t += $Time.delta;
        let mx = h.x + $Angles.trnsx(h.rotation, 175), my = h.y + $Angles.trnsy(h.rotation, 175);
        if(v.t < 70){ h.rotation += $Mathf.sin($Time.time * 0.9, 1, 2.5); if($Math.random() < 0.3) bleed(mx, my, 0.8, h.rotation); }
        if(v.t >= 70 && !v.done){ v.done = true; $t26(v, h, mx, my, p);
            for(let k = 0; k < 6; k++) bleed(mx + $Mathf.range(30), my + $Mathf.range(30), 1.6, h.rotation); pool(mx, my, 80);
            $t27(mx, my); }
        if(v.t > 240) p.vom = null;
    }
    // healed and re-armoured: it rises again (phase 1)
    let whole = true; segs.forEach((s, i) => { if(st.done[i] && !p.fixed[i]) whole = false; });
    if(healTo(h) > 0 && h.health >= h.maxHealth * healTo(h) - 1 && whole && CUTS[h.id] == null){
        p.stage = "rise"; p.t = 0;
        p.anch.forEach($f66);
        cutscene(h, 300, "rebirth");
        $t28(h);
    }
}
function finishRebirth(h){
    let st = P2[h.id]; if(st == null) return;
    cyc(h).n++;
    delete P2[h.id];
    if(C.HOOK.phase2 != null){}  // eye, plating and flight all return to phase 1
    $Effect.shake(20, 60, h.x, h.y);
}
function anchorDraw(st){
    let p = st.p3; if(p == null || p.anch.length == 0) return;
    let chains = C.chains();
    p.anch.forEach($c67(st, chains));
}
// v14.60: the anchor is a muscular tube. Globs of fluid are squeezed up it from the ground into the body: the tube wall
// swells around each glob as it passes (peristalsis), and the glob itself shows through the stretched wall.
const SIPH = $Color.valueOf("8a1022"), SIPH2 = $Color.valueOf("d0394a"), WALL = $Color.valueOf("6a2a3a"), WALL2 = $Color.valueOf("a65a68");
function blob(x, y, w, h, rot){
    // a filled ellipse from triangles (w along rot, h across)
    let n = 14, px = x + $Angles.trnsx(rot, w), py = y + $Angles.trnsy(rot, w);
    for(let i = 1; i <= n; i++){
        let a = i / n * 360, lx = $Mathf.cosDeg(a) * w, ly = $Mathf.sinDeg(a) * h;
        let qx = x + $Angles.trnsx(rot, lx, ly), qy = y + $Angles.trnsy(rot, lx, ly);
        $Fill.tri(x, y, px, py, qx, qy); px = qx; py = qy;
    }
}
function siphonDraw(a, sx, sy, ex, ey, k){
    let N = 26, pts = [], ang = $Angles.angle(sx, sy, ex, ey) + 90, sway = $Mathf.sin(a.ph + $Time.time * 0.02);
    for(let j = 0; j <= N; j++){ let t = j / N, off = $Mathf.sin(t * $Math.PI) * 30 * sway;
        pts.push(sx + (ex - sx) * t + $Angles.trnsx(ang, off), sy + (ey - sy) * t + $Angles.trnsy(ang, off)); }
    // glob positions along the tube, 0 = body end, 1 = ground end; they travel toward 0
    let G = [], pumping = a.snap < 0;
    for(let q = 0; q < 3; q++) G.push(1 - (($Time.time * 0.009 + q / 3 + a.ph) % 1));
    let bulge = $c68(pumping, G);
    $Draw.z($Layer.flyingUnitLow - 0.5);
    for(let j = 0; j < N; j++){
        let t = (j + 0.5) / N, w = (24 - 8 * t) * (1 + 0.6 * bulge(t)) * (0.4 + 0.6 * k);
        let x1 = pts[j * 2], y1 = pts[j * 2 + 1], x2 = pts[j * 2 + 2], y2 = pts[j * 2 + 3];
        $Draw.color(WALL); $Lines.stroke(w); $Lines.line(x1, y1, x2, y2, false); $Fill.circle(x2, y2, w * 0.5);
    }
    // the channel, with the fluid showing through where it is stretched thin
    for(let j = 0; j < N; j++){
        let t = (j + 0.5) / N, bt = bulge(t), w = (24 - 8 * t) * (0.4 + 0.6 * k);
        let x1 = pts[j * 2], y1 = pts[j * 2 + 1], x2 = pts[j * 2 + 2], y2 = pts[j * 2 + 3];
        $Draw.color($Tmp.c1.set(WALL2).lerp(SIPH, $Math.min(1, bt * 1.2))); $Lines.stroke(w * (0.32 + 0.45 * bt)); $Lines.line(x1, y1, x2, y2, false);
        if(j % 3 == 1){ $Draw.color($Tmp.c1.set(WALL).mul(0.8)); $Lines.stroke(1.5); let an = $Angles.angle(x1, y1, x2, y2) + 90, hw = w * (1 + 0.6 * bt) * 0.48;
            $Lines.line(x2 + $Angles.trnsx(an, hw), y2 + $Angles.trnsy(an, hw), x2 - $Angles.trnsx(an, hw), y2 - $Angles.trnsy(an, hw)); }   // muscle rings
    }
    // the globs: dark, glossy, stretched along the tube
    if(pumping) G.forEach($c69(N, pts, k));
    // where it goes into the ground: a torn puncture with roots, not a disc
    $Draw.z($Layer.blockOver + 0.4);
    let gx = pts[N * 2], gy = pts[N * 2 + 1];
    $Draw.color($Tmp.c1.set(BLOOD).mul(0.55), 0.85); $Fill.circle(gx, gy, 11 * k);
    $Draw.color($Tmp.c1.set(WALL).mul(0.9)); $Lines.stroke(3 * k);
    for(let r = 0; r < 6; r++){ let ra = a.ph * 57 + r * 60 + $Mathf.sin(r * 3.1) * 20, l = (18 + 10 * $Mathf.absin(r * 1.7, 1, 1)) * k;
        let mx = gx + $Angles.trnsx(ra, l * 0.6), my = gy + $Angles.trnsy(ra, l * 0.6);
        $Lines.line(gx, gy, mx, my); $Lines.stroke(1.6 * k); $Lines.line(mx, my, gx + $Angles.trnsx(ra + 18, l), gy + $Angles.trnsy(ra + 18, l)); $Lines.stroke(3 * k); }
    $Draw.color($Tmp.c1.set(SIPH).mul(0.6)); $Fill.circle(gx, gy, 6 * k * (1 + 0.15 * $Mathf.absin($Time.time * 0.12 + a.ph, 1, 1)));
}
function veinDraw(st, cam){
    let p = st.p3; if(p == null || p.veins.length == 0) return;
    let lim = p.r0 + p.corr * 8;
    $Draw.z($Layer.scorch + 2);
    p.veins.forEach($c70(lim, cam, p));
    $Draw.reset();
}
function workerDraw(){
    for(let id in P2){
        let st = P2[id]; if(st.p3 == null) continue;
        st.p3.workers.forEach($f71);
    }
    $Draw.reset();
}

// severed tentacles now and then spurt high-velocity blood that knocks things back
let spewT = 120, HVB = null;
function gibSpew(){
    if($Vars.net.client() || gibs.length == 0 || HVB == null || (spewT -= $Time.delta) > 0) return;
    spewT = rand(90, 220);
    let g = gibs[$Math.floor($Math.random() * gibs.length)], h = $Groups.unit.getByID(+g.head); if(h == null) return;
    let x = g.x, y = g.y; for(let k = 0; k < g.angs.length; k++){ x += $Angles.trnsx(g.angs[k], g.sl); y += $Angles.trnsy(g.angs[k], g.sl); }
    let e = $Units.closestEnemy(h.team, x, y, 500, $f72), a = e != null ? $Angles.angle(x, y, e.x, e.y) : $Math.random() * 360;
    for(let k = 0; k < 4; k++) HVB.create(h, h.team, x, y, a + $Mathf.range(8), 1 + $Mathf.range(0.15));
    bloodFx.at(x, y, a, $Color.white, 1.2);
}
function updateClutter(){
    for(let i = 0; i < debris.length; i++){
        let d = debris[i]; if(d.landed) continue;
        d.x += d.vx * $Time.delta; d.y += d.vy * $Time.delta; d.z += d.vz * $Time.delta; d.vz -= 0.16 * $Time.delta; d.rot += d.vr * $Time.delta;
        if(d.z <= 0){
            d.z = 0; d.landed = true;
            dustFx.at(d.x, d.y, 0, $Color.white, rand(0.8, 1.3) * d.sz);
            $Effect.shake(2, 10, d.x, d.y);
            if($Math.random() < 0.35){ let s = snd("wreckFallBig"); if(s != null) s.at(d.x, d.y, rand(0.8, 1.1), 0.8); }
        }
    }
}

// ---------------------------------------------------------------- drawing
const WW = 160, WH = 145, WOX = 5.5, WOY = 62.5;
function drawWings(u, idx, k){
    let rr = reg("culmination-wing-r"), rl = reg("culmination-wing-l"); if(!rr.found()) return;
    let big = idx < 0 ? 1.6 : 1, z = $Draw.z();
    $Draw.z($Layer.flyingUnitLow + 0.008);
    let flap = $Mathf.sin($Time.time * 0.16 + idx * 0.45);
    for(let sd = -1; sd <= 1; sd += 2){
        let px = u.x + $Angles.trnsx(u.rotation - 90, sd * 92 * (idx < 0 ? 1.15 : 1), 8), py = u.y + $Angles.trnsy(u.rotation - 90, sd * 92 * (idx < 0 ? 1.15 : 1), 8);
        let fs = (0.72 + 0.28 * $Math.abs($Mathf.cos($Time.time * 0.16 + idx * 0.45))) * $Interp.pow2Out.apply(k);
        let w = WW * big * fs, hh = WH * big * (0.55 + 0.45 * k), ox = sd > 0 ? WOX * big * fs : w - WOX * big * fs, oy = WOY * big * (0.55 + 0.45 * k);
        let ang = u.rotation - 90 + sd * (flap * 22 - 6 - 70 * (1 - k));
        $Draw.rect(sd > 0 ? rr : rl, px + w / 2 - ox, py + hh / 2 - oy, w, hh, ox, oy, ang);
    }
    $Draw.z(z);
}
function decalDraw(cam){
    $Draw.z($Layer.scorch + 1);
    let vw = cam.width / 2 + 100, vh = cam.height / 2 + 100;
    for(let i = 0; i < decals.length; i++){
        let d = decals[i];
        if($Math.abs(d.x - cam.position.x) > vw || $Math.abs(d.y - cam.position.y) > vh) continue;
        $Draw.color(BLOOD, 0.85); $Fill.circle(d.x, d.y, d.r);
        let s = d.s;
        for(let k = 0; k < 3; k++){ s = (s * 9301 + 49297) % 233280; let a = s / 233280 * 360; $Fill.circle(d.x + $Angles.trnsx(a, d.r * 1.2), d.y + $Angles.trnsy(a, d.r * 1.2), d.r * 0.35); }
    }
    $Draw.reset();
}
function debrisDraw(cam){
    let vw = cam.width / 2 + 200, vh = cam.height / 2 + 200;
    for(let i = 0; i < debris.length; i++){
        let d = debris[i];
        if($Math.abs(d.x - cam.position.x) > vw || $Math.abs(d.y - cam.position.y) > vh) continue;
        if(d.carried != null) continue;
        let r = reg(d.spr); if(!r.found()) continue;
        let w = r.width * r.scl() * d.sz, hh = r.height * r.scl() * d.sz, s = 1 + d.z / 240;
        if(!d.landed){
            $Draw.z($Layer.blockOver + 1); $Draw.color(0, 0, 0, 0.3); $Draw.rect(r, d.x - d.z * 0.6, d.y - d.z * 0.6, w, hh, d.rot);
            $Draw.z($Layer.flyingUnitLow + 0.05); $Draw.color(); $Draw.rect(r, d.x, d.y, w * s, hh * s, d.rot);
        }else{
            $Draw.z($Layer.blockOver + 0.5); $Draw.color(0.82, 0.82, 0.82, 1); $Draw.rect(r, d.x, d.y, w, hh, d.rot);
        }
    }
    $Draw.reset();
}
function gibDraw(cam){
    $Draw.z($Layer.blockOver + 0.6);
    let vw = cam.width / 2 + 300, vh = cam.height / 2 + 300, tip = reg("culmination-tentacle-tip");
    for(let i = 0; i < gibs.length; i++){
        let g = gibs[i];
        if($Math.abs(g.x - cam.position.x) > vw || $Math.abs(g.y - cam.position.y) > vh) continue;
        let age = $Time.time - g.t0, amp = 38 * $Math.max(0.3, $Math.exp(-age / 700));
        let pts = [g.x, g.y], x = g.x, y = g.y;
        for(let k = 0; k < g.angs.length; k++){
            let a = g.angs[k] + $Mathf.sin($Time.time * 0.32 + k * 0.9 + g.ph) * amp * (0.4 + k / g.angs.length);
            x += $Angles.trnsx(a, g.sl); y += $Angles.trnsy(a, g.sl); pts.push(x, y);
        }
        let n = g.angs.length;
        drawCord(pts, n, 22, 10, true);
        if(g.tip && tip.found()){ let a = $Angles.angle(pts[n * 2 - 2], pts[n * 2 - 1], pts[n * 2], pts[n * 2 + 1]); $Draw.rect(tip, pts[n * 2], pts[n * 2 + 1], 22, 26, a - 90); }
    }
    $Draw.reset();
}
function tentDraw(st){
    let tip = reg("culmination-tentacle-tip"), z = $Draw.z(), spiky = st.p3 != null;
    $Draw.z($Layer.flyingUnitLow + 0.02);
    st.tents.forEach($c73(spiky, tip));
    $Draw.z(z);
}
function implantDraw(){
    let r = reg("culmination-implant"); if(!r.found()) return;
    $Draw.z($Layer.flyingUnit + 0.5);
    for(let k in spars){
        let o = spars[k], u = o.u;
        if(!u.isValid() || u.dead){ delete spars[k]; continue; }
        let x = u.x + $Angles.trnsx(u.rotation - 90, o.ox, o.oy), y = u.y + $Angles.trnsy(u.rotation - 90, o.ox, o.oy);
        $Draw.z(u.type.flying ? $Layer.flyingUnit + 0.5 : $Layer.legUnit + 1);
        $Draw.rect(r, x, y, o.sz, o.sz, u.rotation - 90 + o.r);
        let bl = ($Time.time + u.id * 7) % 50 < 12;
        if(bl) $Fill.light(x, y, 8, o.sz * 0.5, ca($Tmp.c1, $Color.valueOf("ff3a3a"), 0.8), ca($Tmp.c2, $Color.valueOf("ff3a3a"), 0));
    }
    $Draw.reset();
}

// ---------------------------------------------------------------- hooks into the game loop
Events.on(EventType.ContentInitEvent, () => {
    $t30();
});
Waking.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t31();
});
Waking.run(Trigger.draw, () => {
    $t32();
});
// phase 2 sound: the lumbering rumble stops; the guts gurgle (loop) instead
// v14.71: the rumble was the type's loopSound, which plays on the Ambient channel and falls off within ~130 units of the
// camera (the head is usually far from it): it is now a script loop on the sound-effects channel, full volume within
// 1200 units of the head
let rumble = null, gurgles = {}, rumbles = {};
function updateSound(){
    if(rumble == null){ rumble = kit.sound("culmination-rumble"); $t33(); }
    headT.loopSound = $Sounds.none;
    if($Vars.headless) return;
    require("vis").ofType(headT, $f74);
    for(let id in rumbles){ let h = $Groups.unit.getByID(+id); if(h == null || h.dead){ $t34(id); delete rumbles[id]; } }
    for(let id in P2){
        let h = $Groups.unit.getByID(+id); if(h == null) continue;
        let lp = gurgles[id];
        if(lp == null){ try{ lp = gurgles[id] = new Packages.mindustry.audio.SoundLoop(kit.sound("culmination-gurgle-loop"), 0.3); }catch(e){ gurgles[id] = false; } }
        let st = P2[id], soon = st != null && st.t > 320 && st.sparT < 210;
        if(lp) lp.update(h.x, h.y, soon, soon ? $Math.min(1, (210 - st.sparT) / 60) : 0);
    }
    for(let id in gurgles) if(P2[id] == null){ $t35(id); delete gurgles[id]; }
}
Events.on(EventType.WorldLoadEvent, () => { CUTS = {}; CY = {}; births = []; flung = []; if(camOwned && !$Vars.headless){ camOwned = false; $Vars.control.input.logicCutscene = false; } for(let k in gurgles){ $t36(k); } gurgles = {}; for(let k in rumbles){ $t37(k); } rumbles = {}; P2 = {}; decals = []; debris = []; gibs = []; spars = {}; FABS = {}; loadT = 0; });
module.exports = {nodeType: () => nodeT, cuts: () => CUTS, cycles: () => CY, startP3: h => { let st = P2[h.id]; if(st != null) startP3(h, C.chains()[h.id] || [], st); }, coreTarget: coreTarget, state: () => P2, start: h => start(h, false), gibs: () => gibs, debris: () => debris, spars: () => spars};
function $t1(n){ try{ return $b1(n); }catch(e){ return null; } }
function $b1(n){ return $Sounds[n] == null ? null : kit.big($Sounds[n], n.indexOf("Reactor") >= 0 ? 1900 : n.indexOf("wreck") >= 0 ? 700 : 1500); }
function $t2(x, y, amt){ try{ $b2(x, y, amt); }catch(e){} }
function $b2(x, y, amt){ let t = $Vars.world.tileWorld(x, y); if(t != null && ICHOR != null) Puddles.deposit(t, ICHOR, amt); }
function $t3(p){ try{ $b3(p); }catch(e){} }
function $b3(p){ kit.big("spar-birth").at(p.x, p.y, rand(0.8, 1), 1.3); let s2 = snd("explosionReactorNeoplasm"); if(s2 != null) s2.at(p.x, p.y, rand(1.1, 1.4), 0.9); }
function $t4(u){ try{ $b4(u); }catch(e){} }
function $b4(u){ u.controller(idleAI()); }
function $t5(f, u){ try{ $b5(f, u); }catch(e){} }
function $b5(f, u){ kit.big(f.big ? "step-giant" : "step-heavy-mech").at(u.x, u.y, rand(0.8, 1), f.big ? 2 : 0.9); }
function $t6(u){ try{ $b6(u); }catch(e){} }
function $b6(u){ u.controller(u.type.flying ? new FlyingAI() : new GroundAI()); }
function $t7(h){ try{ $b7(h); }catch(e){} }
function $b7(h){ kit.big("culmination-roar").at(h.x, h.y, 0.6, 3); }
function $t8(h){ try{ $b8(h); }catch(e){} }
function $b8(h){ kit.big("culmination-roar").at(h.x, h.y, 0.8, 3); }
function $t9(h){ try{ $b9(h); }catch(e){} }
function $b9(h){ kit.big("culmination-falter").at(h.x, h.y, 1, 2.2); }
function $t10(u){ try{ $b10(u); }catch(e){} }
function $b10(u){ kit.big("culmination-scream-" + (1 + $Math.floor($Math.random() * 3))).at(u.x, u.y, rand(0.85, 1.05), 3); }
function $t11(){ try{ $b11(); }catch(e){} }
function $b11(){ let L = require("ascendant-data").lines; ["dagger", "nova", "crawler", "tank", "frost", "cinder", "miasma", "flare", "heli"].forEach($c75(L)); }
function $t12(bay){ try{ $b12(bay); }catch(e){} }
function $b12(bay){ kit.big("culmination-crane").at(bay.x, bay.y, 1, 1.5); }
function $t13(p){ try{ $b13(p); }catch(e){} }
function $b13(p){ kit.big("build-complete").at(p.x, p.y, 0.8, 1.2); }
function $t14(h){ try{ $b14(h); }catch(e){} }
function $b14(h){ kit.big("culmination-scream-" + (1 + $Math.floor($Math.random() * 3))).at(h.x, h.y, 0.8, 3); }
function $t15(h){ try{ $b15(h); }catch(e){} }
function $b15(h){ kit.big("culmination-scream-2").at(h.x, h.y, 1.1, 3); }
function $t16(a){ try{ $b16(a); }catch(e){} }
function $b16(a){ kit.big("culmination-appendage-slam").at(a.tx, a.ty, 0.9, 3); }
function $t17(x, y, r){ try{ $b17(x, y, r); }catch(e){} }
function $b17(x, y, r){ C2.crater(x, y, r); }
function $t18(o, u){ try{ $b18(o, u); }catch(e){} }
function $b18(o, u){ kit.big(o.st == "resist" ? "spar-resist" : "spar-seize").at(u.x, u.y, rand(0.9, 1.15), 1); }
function $t19(u){ try{ $b19(u); }catch(e){} }
function $b19(u){ u.controller(u.type.flying ? new FlyingAI() : new GroundAI()); }
function $t20(k, h){ try{ $b20(k, h); }catch(e){} }
function $b20(k, h){ kit.big("culmination-scream-" + (1 + k)).at(h.x, h.y, 0.7 + k * 0.15, 3.5); }
function $t21(e, tx, ty){ try{ $b21(e, tx, ty); }catch(x){} }
function $b21(e, tx, ty){ kit.big(e[2] == "organic" ? "spar-birth" : "build-complete").at(tx * 8, ty * 8, rand(0.85, 1.1), 0.8); }
function $t22(u){ try{ $b22(u); }catch(e){} }
function $b22(u){ u.controller(idleAI()); }
function $t23(u){ try{ $b23(u); }catch(e){} }
function $b23(u){ kit.big("nanobot-repair").at(u.x, u.y, 1, 0.8); }
function $t24(h){ try{ $b24(h); }catch(e){} }
function $b24(h){ kit.big("culmination-scream-3").at(h.x, h.y, 0.6, 3); }
function $t25(h){ try{ $b25(h); }catch(e){} }
function $b25(h){ kit.big("step-giant").at(h.x, h.y, 0.5, 3); }
function $t26(v, h, mx, my, p){ try{ $b26(v, h, mx, my, p); }catch(e){ $Log.err("[Synapse] scion: " + e); } }
function $b26(v, h, mx, my, p){ v.C4.spawn(h, mx, my, h.rotation, p.dest); }
function $t27(mx, my){ try{ $b27(mx, my); }catch(e){} }
function $b27(mx, my){ let s2 = snd("explosionReactorNeoplasm"); if(s2 != null) s2.at(mx, my, 0.7, 2); kit.big("culmination-scream-1").at(mx, my, 1.2, 2.5); }
function $t28(h){ try{ $b28(h); }catch(e){} }
function $b28(h){ kit.big("culmination-roar").at(h.x, h.y, 0.9, 3.5); }
function $t29(a){ try{ $b29(a); }catch(e){} }
function $b29(a){ let s2 = snd("explosionReactorNeoplasm"); if(s2 != null) s2.at(a.ax, a.ay, rand(1.3, 1.6), 1.2); }
function $t30(){ try{ $b30(); }catch(e){ $Log.err("[Synapse] culmination3 init: " + e); } }
function $b30(){
        ICHOR = $Vars.content.liquid("synapse-spar-ichor");
        if(ICHOR != null){
            let b = new LiquidBulletType(ICHOR);
            b.speed = 7.5; b.lifetime = 66; b.damage = 9000; b.puddleSize = 14; b.orbSize = 6; b.knockback = 1.5;
            b.status = $Vars.content.statusEffect("synapse-wither") || StatusEffects.corroded; b.statusDuration = 240;
            b.buildingDamageMultiplier = 0; b.init(); BLOODB = b;
            let v = new LiquidBulletType(ICHOR);
            v.speed = 15; v.lifetime = 32; v.damage = 30000; v.puddleSize = 10; v.orbSize = 5; v.knockback = 26; v.buildingDamageMultiplier = 0; v.init(); HVB = v;
        }

    }
function $t31(){ try{ $b31(); }catch(e){ $Log.err("[Synapse] culmination3: " + e); } }
function $b31(){
        loadT += $Time.delta;
        let chains = C.chains(), seen = {};
        for(let id in chains){
            let h = $Groups.unit.getByID(+id); if(h == null || h.dead) continue;
            seen[id] = true;
            updateHead(h, chains[id]);
        }
        // when the Culmination dies its gibs, plates and blood go with it
        for(let id in P2) if(!seen[id]){
            delete P2[id];
            gibs = gibs.filter($c76(id)); debris = debris.filter($c77(id));
            if(Object.keys(P2).length == 0) decals = [];
        }
        updateClutter();
        updateSpars();
        updateSound();
        updateBirths();
        updateCuts();
        gibSpew();
    }
function $t32(){ try{ $b32(); }catch(e){ $Log.err("[Synapse] culmination3 draw: " + e); } }
function $b32(){
        let cam = $Core.camera;
        if(decals.length > 0) decalDraw(cam);
        if(debris.length > 0) debrisDraw(cam);
        if(gibs.length > 0) gibDraw(cam);
        let chains = C.chains();
        for(let id in P2){
            let st = P2[id], h = $Groups.unit.getByID(+id); if(h == null) continue;
            let segs = chains[id] || [], all = [h].concat(segs);
            for(let i = 0; i < all.length; i++){
                let u = all[i], idx = i - 1; if(u == null || (idx >= 0 && idx % 2 == 1)) continue;
                let k = $Mathf.clamp((st.t - burstT(idx) - 10) / 70);
                if(st.p3 != null) k *= st.p3.wing;
                if(k > 0) drawWings(u, idx, k);
            }
            tentDraw(st);
            fabDraw(h, segs, st);
            appDraw(st);
            anchorDraw(st);
            veinDraw(st, cam);
        }
        implantDraw();
        seizeDraw();
        workerDraw();
        birthDraw();
    }
function $t33(){ try{ $b33(); }catch(e){} }
function $b33(){ rumble.setFalloffOffset(1200); }
function $t34(id){ try{ $b34(id); }catch(e){} }
function $b34(id){ if(rumbles[id]) rumbles[id].stop(); }
function $t35(id){ try{ $b35(id); }catch(e){} }
function $b35(id){ if(gurgles[id]) gurgles[id].stop(); }
function $t36(k){ try{ $b36(k); }catch(e){} }
function $b36(k){ if(gurgles[k]) gurgles[k].stop(); }
function $t37(k){ try{ $b37(k); }catch(e){} }
function $b37(k){ if(rumbles[k]) rumbles[k].stop(); }
function $c38(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, (2 + 5 * (e.data || 1)) * e.fout()); }
function $c39(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, (10 + 34 * e.fin()) * (e.data || 1)); }
function $c40(i, dmg, h){ return tn => { if(tn.seg == i && tn.n > 5 && tn.e > 0.5){ tn.hp -= dmg; if(tn.hp <= 0) cut(h, tn); } }; }
function $f41(n){ let t = $Vars.content.unit("synapse-spar-" + n); if(t != null) sparT.push(t); }
function $c42(h){ return b => b.head == h.id; }
function $f43(b){
        if(b.s == null || !b.s.isValid()) return;
        let p = sacPos(b), dur = b.big ? 160 : 75, k = $Math.min(1, b.t / dur), puls = 1 + 0.12 * $Mathf.sin($Time.time * (0.2 + k * 0.6)), r = (b.big ? 14 + 50 * k : 6 + 22 * k) * puls;
        $Draw.z($Layer.flyingUnitLow + 0.014);
        $Draw.color($Tmp.c1.set(FLESH).mul(0.75)); $Fill.circle(p.x, p.y, r * 1.12);
        $Draw.color($Tmp.c1.set(FLESH2).lerp($Color.valueOf("e0707a"), k)); $Fill.circle(p.x, p.y, r);
        $Draw.color($Tmp.c1.set(BLOOD).mul(0.8)); $Lines.stroke($Math.max(1, r * 0.08));
        for(let v = 0; v < 6; v++){ let an = v * 60 + b.oy * 3; $Lines.lineAngle(p.x + $Angles.trnsx(an, r * 0.15), p.y + $Angles.trnsy(an, r * 0.15), an + $Mathf.sin($Time.time * 0.05 + v, 1, 20), r * 0.8); }
        if(k > 0.8){ $Draw.color($Color.valueOf("ffd0c0"), (k - 0.8) * 3); $Fill.circle(p.x - r * 0.3, p.y + r * 0.3, r * 0.2); }
        $Draw.reset();
    }
function $c44(h){ return (u, i) => { if(u == null || i % 3 != 0) return;
                for(let sd = -1; sd <= 1; sd += 2){ let x = u.x + $Angles.trnsx(u.rotation - 90, sd * 160, 0), y = u.y + $Angles.trnsy(u.rotation - 90, sd * 160, 0);
                    crater(x, y, 5); dustFx.at(x, y, 0, $Color.white, 1.5); if(!$Vars.net.client()) Damage.damage(h.team, x, y, 60, 200000, false, false, true); } }; }
function $c45(segs, st, h){ return tn => {
        let s = segs[tn.seg]; if(s == null || !s.isValid()){ tn.pts = []; return; }
        tn.e = $Mathf.clamp((st.t - burstT(tn.seg) - 40) / 60);
        if(tn.e <= 0){ tn.pts = []; return; }
        let bx = s.x, by = s.y;
        let t = $Units.closestTarget(h.team, bx, by, 620, $f78, $f79);
        // phase 3: spiked; anything that comes near is impaled (a lunge, then half its health and a huge shove)
        if(st.p3 != null && tn.n >= 6 && !$Vars.net.client()){
            tn.lcd = (tn.lcd || 0) - $Time.delta;
            if(tn.lunge == null && tn.lcd <= 0){ let e = $Units.closestEnemy(h.team, bx, by, 380, $f80); if(e != null){ tn.lunge = {t: 0, u: e}; } }
        }
        if(tn.lunge != null){
            let L = tn.lunge; L.t += $Time.delta;
            let tgt = L.u != null && L.u.isValid() ? L.u : null;
            tn.pts = tentPts(tn, s, tgt != null ? tgt : t, 1 + 0.7 * $Mathf.slope($Math.min(1, L.t / 28)));
            if(L.t >= 14 && !L.hit){ L.hit = true; let n = tn.n; C2.impale(h, tn.pts[n * 2], tn.pts[n * 2 + 1], 70); bleed(tn.pts[n * 2], tn.pts[n * 2 + 1], 0.8); }
            if(L.t >= 28){ tn.lunge = null; tn.lcd = 100; }
        }else tn.pts = tentPts(tn, s, t);
        if(tn.bleed > 0){ tn.bleed -= $Time.delta; if($Math.random() < 0.08){ let n = tn.n; bleed(tn.pts[n * 2], tn.pts[n * 2 + 1], 0.6); } }
        if(t != null && tn.e >= 1 && BLOODB != null && !$Vars.net.client() && (tn.cd -= $Time.delta) <= 0){
            tn.cd = rand(16, 30);
            let n = tn.n, x = tn.pts[n * 2], y = tn.pts[n * 2 + 1];
            BLOODB.create(s, h.team, x, y, $Angles.angle(x, y, t.x, t.y) + $Mathf.range(6));
            if($Math.random() < 0.3) bloodFx.at(x, y, $Angles.angle(x, y, t.x, t.y), $Color.white, 0.7);
        }
    }; }
function $c46(st, cand){ return (s, i) => { if(s != null && C.SEGS[i] != null && C.SEGS[i].silo && !st.jobs.some($c81(i))) cand.push(i); }; }
function $c47(segs, h){ return j => {
        let s = segs[j.i]; if(s == null) return;
        let b = bayPos(s, j), rot = s.rotation - 90, t = j.t;
        let open = t < FAB_OPEN ? t / FAB_OPEN : t > FAB_CRANE ? $Math.max(0, 1 - (t - FAB_CRANE) / (FAB_END - FAB_CRANE)) : 1;
        $Draw.z($Layer.flyingUnitLow + 0.016);
        // the open pit and the sliding doors
        $Draw.color($Color.valueOf("1c1a22")); $Draw.rect($Core.atlas.white(), b.x, b.y, 24 * open, 40, rot);
        $Draw.color($Color.valueOf("6e7080"));
        for(let sd = -1; sd <= 1; sd += 2){
            let dx = sd * (6 + 9 * open);
            $Draw.rect($Core.atlas.white(), b.x + $Angles.trnsx(rot, dx, 0), b.y + $Angles.trnsy(rot, dx, 0), 12, 42, rot);
        }
        $Draw.color();
        let icon = j.type.fullIcon, big = $Math.max(icon.width, icon.height) / 4, fit = $Math.min(1, 34 / big);
        if(t > FAB_OPEN && t < FAB_CRANE){
            let p = $Mathf.clamp((t - FAB_OPEN) / (FAB_BUILD - FAB_OPEN));
            let w = icon.width * icon.scl() * fit, hh = icon.height * icon.scl() * fit;
            $Draw.draw($Layer.flyingUnitLow + 0.017, run($c82(icon, p, h, b, w, hh, rot)));
            if(p < 1){ $Draw.z($Layer.flyingUnitLow + 0.018); $Lines.stroke(1.2, h.team.color); let ly = -hh / 2 + hh * p; $Lines.lineAngleCenter(b.x + $Angles.trnsx(rot, 0, ly), b.y + $Angles.trnsy(rot, 0, ly), rot, w); $Draw.reset(); }
        }
        if(t >= FAB_BUILD && t < FAB_CRANE){
            // the crane: a jointed arm swings out from the bay rim and lowers the unit on a cable
            let k = (t - FAB_BUILD) / (FAB_CRANE - FAB_BUILD), p = cranePos(s, j, k), sc = fit + (1 - fit) * k;
            let base = {x: b.x + $Angles.trnsx(rot, 14 * j.sd, -18), y: b.y + $Angles.trnsy(rot, 14 * j.sd, -18)};
            let tip = {x: p.x + $Angles.trnsx(rot, 0, -6), y: p.y + $Angles.trnsy(rot, 0, -6)};
            let mx = (base.x + tip.x) / 2 + $Angles.trnsx(rot, 0, -40), my = (base.y + tip.y) / 2 + $Angles.trnsy(rot, 0, -40);
            $Draw.z($Layer.flyingUnitLow + 0.02);
            $Draw.rect(icon, p.x, p.y, icon.width * icon.scl() * sc, icon.height * icon.scl() * sc, rot);
            $Draw.z($Layer.flyingUnitLow + 0.021);
            $Lines.stroke(7, $Color.valueOf("4a4c58")); $Lines.line(base.x, base.y, mx, my); $Lines.line(mx, my, tip.x, tip.y);
            $Lines.stroke(4, $Color.valueOf("8a8c98")); $Lines.line(base.x, base.y, mx, my); $Lines.line(mx, my, tip.x, tip.y);
            $Draw.color($Color.valueOf("c4ccd2")); $Fill.circle(base.x, base.y, 5); $Fill.circle(mx, my, 4);
            $Lines.stroke(1.4, $Color.valueOf("2a2a30")); $Lines.line(tip.x, tip.y, p.x, p.y);
            $Draw.reset();
        }
    }; }
function $f48(b){ return (true); }
function $f49(){ return (UnitEntity.create()); }
function $f50(){ return (new AIController()); }
function $f51(u){ return (new AIController()); }
function $f52(u){ return (u != null && u.isValid()); }
function $f53(u){ if(u != null && u.isValid()) u.remove(); }
function $c54(h, cores){ return td => { if(td.team != h.team) td.cores.each(cons($c83(cores))); }; }
function $c55(fine, cx, cy){ return q => { let f = fine[$Math.min(fine.length - 1, $Math.max(0, $Math.round(q / 2)))]; return [cx + $Math.cos(f[0]) * f[1], cy + $Math.sin(f[0]) * f[1]]; }; }
function $f56(g){ return (g[1].forEach($c84(g))); }
function $f57(b){ return (b.isValid()); }
function $f58(b){ let it = $Vars.content.item(AMMO[b.block.name]); if(it == null) return; for(let k = 0; k < 40 && b.acceptItem(b, it); k++) b.handleItem(b, it); }
function $f59(w){ return (w.u.isValid() && !w.u.dead); }
function $c60(h, p){ return d => d.head == h.id && d.landed && !d.panel && $Mathf.within(d.x, d.y, p.dest.x, p.dest.y, 2600); }
function $f61(w){ return (w.st == "carry"); }
function $c62(live, segs, p, st, h){ return w => {
        let u = w.u, tx = null, ty = null;
        if(w.st == "seek"){
            if(w.d == null || w.d.claim != u.id || debris.indexOf(w.d) < 0){
                w.d = null; let bd = 1e12;
                live.forEach(d => { if(d.claim == null && d.carried == null){ let dd = u.dst(d.x, d.y); if(dd < bd){ bd = dd; w.d = d; } } });
                if(w.d != null) w.d.claim = u.id;
            }
            if(w.d != null){ tx = w.d.x; ty = w.d.y; if(u.within(tx, ty, 14)){ w.d.carried = u.id; w.st = "carry"; } }
        }else{
            let best = -1, bd = 1e12;
            segs.forEach((s, i) => { if(s != null && !p.fixed[i] && st.done[i]){ let dd = u.dst(s); if(dd < bd){ bd = dd; best = i; } } });
            if(best < 0){ debris.splice(debris.indexOf(w.d), 1); w.d = null; w.st = "seek"; }
            else{
                let s = segs[best]; tx = s.x; ty = s.y;
                if(u.within(tx, ty, 70)){
                    let i0 = debris.indexOf(w.d); if(i0 >= 0) debris.splice(i0, 1);
                    w.d = null; w.st = "seek";
                    p.fix[best] = (p.fix[best] || 0) + 1;
                    if(p.fix[best] >= 3) p.fixed[best] = true;
                    if(h.health < h.maxHealth * healTo(h)) C.selfHeal(h, h.maxHealth * 0.0015);
                    $Fx.hitLaserBlast.at(u.x, u.y, 0, $Color.valueOf("ffd27a"));
                    if($Math.random() < 0.3){ $t23(u); }
                }
            }
        }
        if(tx == null){ tx = p.dest.x + $Mathf.sin($Time.time * 0.01 + u.id, 1, 300); ty = p.dest.y + $Mathf.cos($Time.time * 0.013 + u.id, 1, 300); }
        $Tmp.v1.set(tx - u.x, ty - u.y); if($Tmp.v1.len() > 1){ $Tmp.v1.setLength(u.speed()); u.movePref($Tmp.v1); u.lookAt(tx, ty); }
    }; }
function $f63(s){ return (s == null ? null : [s.x, s.y, s.rotation]); }
function $f64(u, i){ if(u != null && i % 2 == 0) dustFx.at(u.x, u.y, 0, $Color.white, 1.8); }
function $f65(a){ a.grow = $Math.min(1, a.grow + $Time.delta / 120); }
function $f66(a){ a.snap = 0; }
function $c67(st, chains){ return a => {
        let h0 = null; for(let id in P2){ if(P2[id] == st) h0 = id; }
        let segs = chains[h0]; if(segs == null) return;
        let s = segs[a.i]; if(s == null) return;
        if(a.snap >= 0){
            a.snap += $Time.delta;
            if(a.snap > 24) return;
            if(!a.snapped){ a.snapped = true; bleed(a.ax, a.ay, 1.3); pool(a.ax, a.ay, 45); for(let q = 0; q < 3; q++) splat(a.ax + $Mathf.range(30), a.ay + $Mathf.range(30), rand(10, 18));
                $t29(a); }
        }
        let k = a.snap >= 0 ? $Math.max(0, 1 - a.snap / 24) : a.grow;
        let sx = s.x, sy = s.y, ex = sx + (a.ax - sx) * k, ey = sy + (a.ay - sy) * k;
        if(a.snap >= 0){ ex += $Mathf.range(12); ey += $Mathf.range(12); }
        siphonDraw(a, sx, sy, ex, ey, k);
        $Draw.reset();
    }; }
function $c68(pumping, G){ return t => { let b = 0; if(pumping) G.forEach(g => { let d = (t - g) / 0.07; b += $Math.exp(-d * d); }); return b; }; }
function $c69(N, pts, k){ return g => {
        let j = $Math.min(N - 1, $Math.floor(g * N)), f = g * N - j;
        let x = pts[j * 2] + (pts[j * 2 + 2] - pts[j * 2]) * f, y = pts[j * 2 + 1] + (pts[j * 2 + 3] - pts[j * 2 + 1]) * f;
        let rot = $Angles.angle(pts[j * 2], pts[j * 2 + 1], pts[j * 2 + 2], pts[j * 2 + 3]), w = (24 - 8 * g) * (0.4 + 0.6 * k);
        $Draw.color(SIPH, 0.85); blob(x, y, w * 0.75, w * 0.42, rot);
        $Draw.color(SIPH2, 0.55); blob(x + $Angles.trnsx(rot + 90, w * 0.12), y + $Angles.trnsy(rot + 90, w * 0.12), w * 0.35, w * 0.12, rot);
    }; }
function $c70(lim, cam, p){ return v => {
        for(let j = 0; j + 1 < v.length; j++){
            let a = v[j], b = v[j + 1]; if(a[2] > lim) break;
            if($Math.abs(a[0] - cam.position.x) > cam.width && $Math.abs(a[1] - cam.position.y) > cam.height) continue;
            let w = $Math.max(1.2, 6 - (a[2] - p.r0) / 110), grow = $Mathf.clamp((lim - a[2]) / 40);
            let ex = a[0] + (b[0] - a[0]) * grow, ey = a[1] + (b[1] - a[1]) * grow;
            $Draw.color($Tmp.c1.set(BLOOD).mul(0.6), 0.9); $Lines.stroke(w); $Lines.line(a[0], a[1], ex, ey, false); $Fill.circle(a[0], a[1], w * 0.5);
            let pulse = $Mathf.absin($Time.time * 0.05 - a[2] * 0.012, 1, 1);
            $Draw.color($Color.valueOf("c8404c"), 0.25 + 0.45 * pulse); $Lines.stroke(w * 0.3); $Lines.line(a[0], a[1], ex, ey, false);
        }
    }; }
function $f71(w){
            if(w.d == null || w.d.carried == null || !w.u.isValid()) return;
            let r = reg(w.d.spr); if(!r.found()) return;
            $Draw.z($Layer.legUnit + 1);
            $Draw.rect(r, w.u.x, w.u.y, r.width * r.scl() * w.d.sz * 0.6, r.height * r.scl() * w.d.sz * 0.6, w.u.rotation - 90 + w.d.rot * 0.1);
        }
function $f72(u){ return (!u.dead); }
function $c73(spiky, tip){ return tn => {
        if(tn.pts.length < 4) return;
        let n = $Math.min(tn.n, tn.pts.length / 2 - 1);
        drawCord(tn.pts, n, 30, 12, false);
        if(spiky){ $Draw.color($Color.valueOf("d8c8a8"));
            for(let k = 1; k < n; k += 2){ let a = $Angles.angle(tn.pts[k * 2 - 2], tn.pts[k * 2 - 1], tn.pts[k * 2], tn.pts[k * 2 + 1]), w = 30 - 18 * k / n;
                for(let sd = -1; sd <= 1; sd += 2){ let bx = tn.pts[k * 2] + $Angles.trnsx(a + 90 * sd, w * 0.4), by = tn.pts[k * 2 + 1] + $Angles.trnsy(a + 90 * sd, w * 0.4);
                    $Fill.tri(bx + $Angles.trnsx(a, 4), by + $Angles.trnsy(a, 4), bx - $Angles.trnsx(a, 4), by - $Angles.trnsy(a, 4), bx + $Angles.trnsx(a + 60 * sd, w * 0.7), by + $Angles.trnsy(a + 60 * sd, w * 0.7)); } }
            $Draw.color(); }
        if(n == TN && tip.found()){ let a = $Angles.angle(tn.pts[n * 2 - 2], tn.pts[n * 2 - 1], tn.pts[n * 2], tn.pts[n * 2 + 1]); $Draw.rect(tip, tn.pts[n * 2], tn.pts[n * 2 + 1], 30, 35, a - 90); }
        else if(n < TN){ $Draw.color(BLOOD2); $Fill.circle(tn.pts[n * 2], tn.pts[n * 2 + 1], 7); $Draw.color(); }
    }; }
function $f74(h){
        if(h.dead) return;
        let lp = rumbles[h.id];
        if(lp == null){ try{ lp = rumbles[h.id] = new Packages.mindustry.audio.SoundLoop(rumble, 1.2); }catch(e){ rumbles[h.id] = false; } }
        if(lp) lp.update(h.x, h.y, P2[h.id] == null, 1);
    }
function $c75(L){ return l => {
            let ns = L[l]; if(ns == null) return; [8, 9].forEach($c85(ns)); }; }
function $c76(id){ return g => g.head != id; }
function $c77(id){ return d => d.head != id; }
function $f78(u){ return (!u.dead); }
function $f79(b){ return (true); }
function $f80(u){ return (!u.dead); }
function $c81(i){ return j => j.i == i; }
function $c82(icon, p, h, b, w, hh, rot){ return () => {
                Shaders.build.region = icon; Shaders.build.progress = p; Shaders.build.color.set(h.team.color); Shaders.build.color.a = 1; Shaders.build.time = -$Time.time / 20;
                $Draw.shader(Shaders.build); $Draw.rect(icon, b.x, b.y, w, hh, rot); $Draw.shader(); $Draw.reset();
            }; }
function $c83(cores){ return c => cores.push(c); }
function $c84(g){ return e => { let b = $Vars.content.block(e[0]) || $Vars.content.block("synapse-" + e[0]); if(b != null) nestTable.push([b, e[1], g[0]]); }; }
function $c85(ns){ return i => { let t = $Vars.content.unit(ns[i]); if(t != null) fabTypes.push(t); }; }
})();
