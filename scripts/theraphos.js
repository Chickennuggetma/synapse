const $Color = Color, $EventType = EventType, $Vars = Vars, $Mathf = Mathf, $Angles = Angles, $Math = Math, $Fx = Fx, $Lines = Lines, $Draw = Draw, $Fill = Fill, $Time = Time;
const Waking = require("profiler").only(["theraphos"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.67: the Theraphos rushes the nearest enemy ground unit, grabs on with two three-fingered arms and rips its armour
// plates off (armour-piercing damage; the plates fly off, sometimes sparking, and clatter onto the floor), its fangs
// working the whole time. Enemy-team Theraphos are driven by this script (their AI only aims and fires); player-team
// ones rush when idle (no move order); a piloted one grabs whatever it walks into but keeps its controls.
(function(){
const ART = require("crawler-art-data");
const REACH = 520, RIP_EVERY = 18, RIP_DMG = 1100, RIP_PCT = 0.004, HOLD_MAX = 60 * 14, PLATE_MAX = 140;
let TH = null, A = null;
let S = {};            // unit id -> state
let plates = [];       // flying / lying armour plates
let PL = [];           // plate regions
let FANG = null;
const v1 = new Vec2(), v2 = new Vec2(), c1 = new $Color(), DARK = $Color.valueOf("565666"), MID = $Color.valueOf("6e7080"), LIGHT = $Color.valueOf("989aa4"), SAP = $Color.valueOf("bf92f9");

Events.on($EventType.ContentInitEvent, () => {
    TH = $Vars.content.unit("synapse-theraphos");
    A = ART["theraphos"];
    if(TH != null) TH.aiController = prov($f3);
});
Events.on($EventType.ClientLoadEvent, () => {
    for(let k = 0; k < 4; k++) PL.push(Core.atlas.find("synapse-crawl-plate-" + k));
    FANG = Core.atlas.find("synapse-theraphos-chelicera");
});
Events.on($EventType.WorldLoadEvent, () => { S = {}; plates = []; });

function st(u){ return S[u.id] || (S[u.id] = {mode: 0, tgt: -1, rel: 0, hold: 0, rip: 0, yank: 0, fang: 0, phase: $Mathf.random(10), seen: 0}); }
function reach(u, t){ return (A != null ? A.head : u.hitSize * 0.5) + t.hitSize * 0.5 + 2; }
function canGrab(u, t){ return t != null && !t.dead && t.team != u.team && t.isGrounded() && t.type != TH && t.hittable(); }
function idlePlayer(u){
    let c = u.controller();
    if(!(c instanceof CommandAI)) return false;
    return c.targetPos == null && c.attackTarget == null;
}

function spawnPlates(t, fx, fy, n){
    for(let k = 0; k < n && plates.length < PLATE_MAX; k++){
        let a = $Angles.angle(t.x, t.y, fx, fy) + $Mathf.range(70);
        let sp = $Mathf.random(1.6, 3.4);
        plates.push({x: t.x + $Angles.trnsx(a, t.hitSize * 0.35), y: t.y + $Angles.trnsy(a, t.hitSize * 0.35), z: 4,
            vx: $Angles.trnsx(a, sp), vy: $Angles.trnsy(a, sp), vz: $Mathf.random(2.2, 4.2), r: $Mathf.random(360), vr: $Mathf.range(14),
            k: $Math.floor($Math.random() * 4), s: $Mathf.random(0.8, 1.25) * $Math.max(1, $Math.min(2.2, t.hitSize / 40)), life: 0, landed: false,
            spark: $Math.random() < 0.45});
    }
}
function rip(u, t, s){
    s.yank = 1;
    if(!$Vars.net.client()){
        let boss = t.hasEffect(StatusEffects.boss);
        let d = RIP_DMG + $Math.min(t.maxHealth * RIP_PCT, boss ? 2000 : 12000);
        t.damagePierce(d);
    }
    if($Vars.headless) return;
    spawnPlates(t, u.x, u.y, 1 + ($Math.random() < 0.4 ? 1 : 0));
    if($Math.random() < 0.5) $Fx.hitBulletColor.at(t.x + $Mathf.range(t.hitSize * 0.3), t.y + $Mathf.range(t.hitSize * 0.3), 0, $Color.white);
}

Waking.run(Trigger.update, () => {
    if(TH == null || $Vars.state.isPaused()) return;
    $t1();
});

// ---- drawing: fangs, arms with three fingers, plates
function limb(x0, y0, x1, y1, w){
    $Lines.stroke(w + 2, DARK); $Lines.line(x0, y0, x1, y1);
    $Lines.stroke(w, MID); $Lines.line(x0, y0, x1, y1);
    $Lines.stroke($Math.max(1, w * 0.35), LIGHT); $Lines.line(x0 + 0.3, y0 + 0.3, x1 + 0.3, y1 + 0.3);
}
function arm(u, side, s, tx, ty, grip){
    let R = A.R, rot = u.rotation - 90;
    let sx = u.x + $Angles.trnsx(rot, A.pod[0] * side, A.pod[1]), sy = u.y + $Angles.trnsy(rot, A.pod[0] * side, A.pod[1]);
    let l1 = R * 0.8, l2 = R * 0.75;
    let d = $Math.min($Mathf.dst(sx, sy, tx, ty), (l1 + l2) * 0.98), base = $Angles.angle(sx, sy, tx, ty);
    let cosA = $Mathf.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    let ea = base - side * $Math.acos(cosA) * $Mathf.radDeg;   // elbow bends outward
    let ex = sx + $Angles.trnsx(ea, l1), ey = sy + $Angles.trnsy(ea, l1);
    let ha = $Angles.angle(ex, ey, tx, ty), hx = ex + $Angles.trnsx(ha, l2), hy = ey + $Angles.trnsy(ha, l2);
    let w = $Math.max(3, R * 0.24);
    let pic = $c4(w), T0 = u.type, J = T0.jointRegion;
    $Draw.color(); pic(T0.legRegion, sx, sy, ex, ey, 0.55); pic(T0.legBaseRegion, ex, ey, hx, hy, 0.55); $Draw.rect(J, ex, ey, J.width * J.scl() * 0.5, J.height * J.scl() * 0.5);
    // hand + three sharp fingers (open 1 -> closed 0)
    $Draw.color(DARK); $Fill.circle(hx, hy, w * 0.9); $Draw.color(MID); $Fill.circle(hx, hy, w * 0.65);
    let open = 1 - grip, fl = R * 0.42;
    for(let k = -1; k <= 1; k++){
        let fa = ha + k * (14 + 30 * open);
        let mx = hx + $Angles.trnsx(fa, fl * 0.55), my = hy + $Angles.trnsy(fa, fl * 0.55);
        let ta = fa - k * (25 + 25 * (1 - open)) ;
        let px = mx + $Angles.trnsx(ta, fl * 0.6), py = my + $Angles.trnsy(ta, fl * 0.6);
        $Lines.stroke(w * 0.55 + 1.5, DARK); $Lines.line(hx, hy, mx, my); $Lines.line(mx, my, px, py);
        $Lines.stroke(w * 0.55, LIGHT); $Lines.line(hx, hy, mx, my);
        $Draw.color(LIGHT);
        $Fill.tri(mx + $Angles.trnsx(ta + 90, w * 0.3), my + $Angles.trnsy(ta + 90, w * 0.3), mx + $Angles.trnsx(ta - 90, w * 0.3), my + $Angles.trnsy(ta - 90, w * 0.3), px, py);
        $Draw.color(SAP); $Fill.circle(px, py, 0.8);
    }
    $Draw.reset();
}

Waking.run(Trigger.draw, () => {
    if(TH == null || $Vars.headless) return;
    $t2();
});

module.exports = {state: () => S, plates: () => plates, spawnPlates: spawnPlates};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] theraphos: " + e); } }
function $b1(){
        let seen = {};
        vis.ofType(TH, $c5(seen));
        for(let id in S) if(!seen[id]) delete S[id];
        // plates: fly, bounce once, lie on the floor, fade
        for(let i = plates.length - 1; i >= 0; i--){
            let p = plates[i];
            p.life += $Time.delta;
            if(!p.landed){
                p.x += p.vx * $Time.delta; p.y += p.vy * $Time.delta; p.z += p.vz * $Time.delta; p.vz -= 0.22 * $Time.delta; p.r += p.vr * $Time.delta;
                if(p.spark && $Math.random() < 0.3 * $Time.delta) $Fx.hitBulletColor.at(p.x, p.y + p.z, 0, $Color.valueOf("ffd37f"));
                if(p.z <= 0){
                    if(p.vz < -2.2){ p.vz *= -0.35; p.vx *= 0.5; p.vy *= 0.5; p.vr *= 0.5; p.z = 0.1; }
                    else{ p.landed = true; p.z = 0; p.life = 0; }
                    if(!$Vars.headless){
                        $Fx.unitLandSmall.at(p.x, p.y, 0, $Color.gray);
                        if(p.spark && $Math.random() < 0.6) $Fx.hitBulletColor.at(p.x, p.y, $Mathf.random(360), $Color.valueOf("ffd37f"));
                    }
                }
            }else if(p.life > 60 * 7) plates.splice(i, 1);
        }
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] theraphos draw: " + e); } }
function $b2(){
        vis.eachType(TH, $f6);
        // plates
        if(plates.length > 0){
            for(let i = 0; i < plates.length; i++){
                let p = plates[i], reg = PL[p.k];
                if(reg == null || !reg.found()) continue;
                let fade = p.landed ? $Mathf.clamp((60 * 7 - p.life) / 60) : 1;
                let w = reg.width * reg.scl() * p.s, h = reg.height * reg.scl() * p.s;
                $Draw.z(p.landed ? Layer.debris : Layer.flyingUnitLow - 1);
                if(!p.landed){ $Draw.color(0, 0, 0, 0.25); $Fill.circle(p.x, p.y, w * 0.4); }
                $Draw.color($Color.white, fade);
                $Draw.rect(reg, p.x, p.y + p.z, w, h, p.r);
            }
            $Draw.reset();
        }
    }
function $f3(){ return (extend(AIController, {updateMovement(){}})); }
function $c4(w){ return (r, x0, y0, x1, y1, k) => $Draw.rect(r, (x0 + x1) / 2, (y0 + y1) / 2, $Mathf.dst(x0, y0, x1, y1) + w * 0.3, r.height * r.scl() * k, $Angles.angle(x0, y0, x1, y1)); }
function $c5(seen){ return u => {
            if(u.type != TH || u.dead) return;
            seen[u.id] = 1;
            let s = st(u);
            s.yank = $Math.max(0, s.yank - $Time.delta / 10);
            let player = u.isPlayer();
            let driven = !player && (u.controller() instanceof AIController && !(u.controller() instanceof CommandAI) || idlePlayer(u));
            let t = s.tgt >= 0 ? Groups.unit.getByID(s.tgt) : null;
            if(s.mode == 2){
                // holding on
                if(!canGrab(u, t) || (s.hold += $Time.delta) > HOLD_MAX || (player && u.dst(t) > reach(u, t) * 1.6)){
                    s.mode = 0; s.tgt = -1; s.hold = 0;
                    if(t != null && !t.dead) u.vel.add(v1.set(u.x - t.x, u.y - t.y).setLength(2.5));
                    return;
                }
                if(!player){
                    let a = t.rotation + s.rel, d = reach(u, t) - 2;
                    u.set(t.x + $Angles.trnsx(a, d), t.y + $Angles.trnsy(a, d));
                    u.vel.setZero();
                    u.rotation = $Angles.angle(u.x, u.y, t.x, t.y);
                }
                if((s.rip += $Time.delta) >= RIP_EVERY){ s.rip = 0; rip(u, t, s); }
                return;
            }
            // looking for a victim / rushing it
            if(t == null || !canGrab(u, t) || u.dst(t) > REACH * 1.3){
                t = Units.closestEnemy(u.team, u.x, u.y, REACH, boolf($c7(u)));
                s.tgt = t == null ? -1 : t.id;
            }
            if(t == null){ s.mode = 0; return; }
            if(u.dst(t) <= reach(u, t) + 3){
                s.mode = 2; s.hold = 0; s.rip = RIP_EVERY * 0.5;
                s.rel = $Angles.angle(t.x, t.y, u.x, u.y) - t.rotation;
                $Fx.unitLandSmall.at(u.x, u.y, 0, $Color.gray);
                return;
            }
            s.mode = 1;
            if(driven){
                v1.set(t.x - u.x, t.y - u.y).setLength(u.speed() * 1.6);
                u.movePref(v1);
                u.lookAt(t);
            }
        }; }
function $f6(u){
            if(u.type != TH || u.dead || !u.isAdded()) return;
            let s = st(u), t = s.tgt >= 0 ? Groups.unit.getByID(s.tgt) : null, rot = u.rotation - 90;
            let z = u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01) + 0.002;
            // fangs: slow idle twitch, opened wide while rushing, fast scissoring while holding on
            let open = s.mode == 2 ? 0.5 + 0.5 * $Mathf.sin($Time.time * 0.6 + s.phase) : (s.mode == 1 ? 0.85 : 0.15 + 0.1 * $Mathf.sin($Time.time * 0.05 + s.phase));
            s.fang = $Mathf.lerpDelta(s.fang, open, 0.25);
            if(FANG != null && FANG.found()){
                $Draw.z(z - 0.006);
                let fw = FANG.width * FANG.scl(), fh = FANG.height * FANG.scl();
                for(let side = -1; side <= 1; side += 2){
                    let bx = u.x + $Angles.trnsx(rot, A.fang[0] * side, A.fang[1]), by = u.y + $Angles.trnsy(rot, A.fang[0] * side, A.fang[1]);
                    let a = rot - side * (-6 + 32 * s.fang);
                    let ox = (FANG.width / 2 - A.pivot[0]) / 4 * side, oy = (A.pivot[1] - FANG.height / 2) / 4;
                    $Draw.rect(FANG, bx + $Angles.trnsx(a, ox, oy), by + $Angles.trnsy(a, ox, oy), fw * side, fh, a);
                }
            }
            // arms
            $Draw.z(z);
            for(let side = -1; side <= 1; side += 2){
                let tx, ty, grip;
                if(s.mode == 2 && t != null){
                    let a = $Angles.angle(t.x, t.y, u.x, u.y) + side * 28;
                    let yank = s.yank * (side > 0 ? 1 : 0.4);
                    let rr = t.hitSize * 0.42 + yank * A.R * 0.5;
                    tx = t.x + $Angles.trnsx(a, rr) + $Mathf.range(0.6); ty = t.y + $Angles.trnsy(a, rr) + $Mathf.range(0.6);
                    grip = 1 - yank * 0.3;
                }else if(s.mode == 1){
                    tx = u.x + $Angles.trnsx(rot, A.pod[0] * side * 1.25, A.head + A.R * 0.75); ty = u.y + $Angles.trnsy(rot, A.pod[0] * side * 1.25, A.head + A.R * 0.75);
                    grip = 0;
                }else{
                    let sw = $Mathf.sin($Time.time * 0.04 + s.phase + side) * A.R * 0.08;
                    tx = u.x + $Angles.trnsx(rot, A.pod[0] * side * 0.55 + sw, A.head + A.R * 0.2); ty = u.y + $Angles.trnsy(rot, A.pod[0] * side * 0.55 + sw, A.head + A.R * 0.2);
                    grip = 0.6;
                }
                arm(u, side, s, tx, ty, grip);
            }
        }
function $c7(u){ return e => canGrab(u, e); }
})();
