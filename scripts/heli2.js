const $Color = Color, $Vars = Vars, $Angles = Angles, $Mathf = Mathf, $Time = Time, $Math = Math, $Units = Units, $Layer = Layer, $Draw = Draw, $Lines = Lines, $Fill = Fill;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.81: helicopter extras (gen_v191).
//  * Cargo hook (Peregrine, Condor): a loose hook on a cable trails under the helicopter. AI: it picks up an idle
//    friendly ground unit within reach and sets it down when enemies come close (or after a while). Piloted: the
//    "pick up cargo" key hooks the nearest friendly unit, "drop cargo" sets it down. A hooked unit hangs in the air
//    and can still be shot (it counts as flying while it hangs).
//  * Gyrfalcon harpoons: a hit enemy is tethered and reeled in toward the helicopter for a few seconds.
//  * Condor fans: two ducted side fans (drawn here, they never cut); after moving for a moment they tilt into the
//    direction of travel and the Condor gets the Fan Boost status (x1.8 speed).
(function(){
let kit = require("kit");
let HD = {}; try{ HD = require("heli-data"); }catch(e){}
const HOOK = {"synapse-peregrine": {reach: 90, cap: 1.3, rest: 22}, "synapse-condor": {reach: 140, cap: 1.25, rest: 30}};
let HT = new ObjectMap(), FT = null, GY = null, HARP = null, BOOST = null;
const S = {}, HOOKED = new ObjectSet(), TETH = [];
const BO = $Color.valueOf("3f414c"), BG = $Color.valueOf("9a9ca6"), BL = $Color.valueOf("b4b8c2"), BD = $Color.valueOf("6f717e"), BT = $Color.valueOf("ff9e5c");
let v1 = new Vec2(), v2 = new Vec2();

Events.on(EventType.ContentInitEvent, () => {
    for(let n in HOOK){ let t = $Vars.content.unit(n); if(t != null) HT.put(t, HOOK[n]); }
    FT = $Vars.content.unit("synapse-condor"); GY = $Vars.content.unit("synapse-gyrfalcon");
    BOOST = $Vars.content.statusEffect("synapse-fan-boost");
    if(GY != null) GY.weapons.each(cons($f3));
    if(HARP != null) kit.onHit(HARP, $f4);
});

// ------------------------------------------------------------------ cargo hook
function standable(u, x, y){
    let t = $Vars.world.tileWorld(x, y);
    if(t == null) return false;
    if(u.type.flying) return true;
    if(u.type.naval) return t.floor().isLiquid && !t.solid();
    return !t.solid() && !t.floor().isDeep() && !t.floor().solid;
}
function placeNear(u, x, y, out){
    if(standable(u, x, y)) return out.set(x, y);
    for(let r = 1; r <= 10; r++) for(let k = 0; k < r * 8; k++){
        let a = k * 360 / (r * 8), px = x + $Angles.trnsx(a, r * 8), py = y + $Angles.trnsy(a, r * 8);
        if(standable(u, px, py)) return out.set(px, py);
    }
    return null;
}
function canCarry(o, c, u){
    return u != o && !u.dead && u.isAdded() && u.team == o.team && !u.type.flying && !u.isBoss() && !u.type.hidden
        && !(u.type instanceof MissileUnitType) && !HOOKED.contains(u) && u.hitSize <= o.hitSize * c.cap && HT.get(u.type) == null;
}
function release(o, s, place){
    let u = s.cargo; s.cargo = null; HOOKED.remove(u); s.cool = 180;
    if(u == null || u.dead) return;
    if(place && placeNear(u, s.hx, s.hy, v2) != null) u.set(v2.x, v2.y);
    u.elevation = 0;
    Fx.unitLand.at(u.x, u.y, u.hitSize / 8, u.floorOn().mapColor);
}
function hookUpdate(o, c){
    let s = S[o.id] || (S[o.id] = {hx: o.x, hy: o.y, vx: 0, vy: 0, cargo: null, cool: 120, held: 0});
    // the hook: a damped point on a cable of length `len` from the belly
    let len = c.rest + (s.cargo != null ? s.cargo.hitSize * 0.5 : 0);
    s.vx = s.vx * 0.93 - o.vel.x * 0.02; s.vy = s.vy * 0.93 - o.vel.y * 0.02;
    s.vx += $Mathf.sin($Time.time * 0.05 + o.id, 1, 0.04); s.vy += $Mathf.cos($Time.time * 0.045 + o.id, 1, 0.04);
    s.hx += s.vx * $Time.delta; s.hy += s.vy * $Time.delta;
    let dx = s.hx - o.x, dy = s.hy - o.y, d = $Math.sqrt(dx * dx + dy * dy) || 0.001;
    if(d > len){ s.hx = o.x + dx / d * len; s.hy = o.y + dy / d * len; let out = (s.vx * dx + s.vy * dy) / d; if(out > 0){ s.vx -= out * dx / d; s.vy -= out * dy / d; } }
    if(s.cargo != null && (s.cargo.dead || !s.cargo.isAdded())){ HOOKED.remove(s.cargo); s.cargo = null; }
    if($Vars.net.client()) return;
    s.cool -= $Time.delta;
    let local = o.isPlayer() && o == $Vars.player.unit() && !$Vars.headless;
    if(s.cargo == null){
        let pick = null;
        if(local && Core.input.keyTap(Binding.pickupCargo)){
            let best = 1e9;
            $Units.nearby(o.team, o.x, o.y, c.reach, cons(u => { if(canCarry(o, c, u)){ let dd = u.dst(o); if(dd < best){ best = dd; pick = u; } } }));
        }else if(!o.isPlayer() && s.cool <= 0){
            s.cool = 240;
            let foe = $Units.closestTarget(o.team, o.x, o.y, 420, boolf($f5), boolf($f6));
            if(foe == null){
                $Units.nearby(o.team, o.x, o.y, c.reach, cons(u => { if(pick == null && canCarry(o, c, u) && u.vel.len() < 0.3) pick = u; }));
            }
        }
        if(pick != null){
            s.cargo = pick; HOOKED.add(pick); s.held = 0;
            s.hx = pick.x; s.hy = pick.y;
            Fx.healWaveDynamic.at(pick.x, pick.y, pick.hitSize * 0.6);
            if(!$Vars.headless) Sounds.shootLaser.at(pick.x, pick.y, 0.6, 0.6);
        }
    }else{
        let u = s.cargo; s.held += $Time.delta;
        u.set(s.hx, s.hy); u.vel.setZero(); u.elevation = 1;                         // hangs: counts as flying, can be shot
        u.rotation = $Angles.moveToward(u.rotation, $Angles.angle(o.x, o.y, s.hx, s.hy) + 180, 2 * $Time.delta);
        let drop = false;
        if(local) drop = Core.input.keyTap(Binding.dropCargo);
        else if(!o.isPlayer()){
            let foe = $Units.closestTarget(o.team, o.x, o.y, 360, boolf($f7), boolf($f8));
            drop = foe != null || s.held > 1500;
        }
        if(drop) release(o, s, true);
    }
}
function hookDraw(o, c){
    let s = S[o.id]; if(s == null) return;
    let z = $Layer.flyingUnitLow - 0.01;
    $Draw.z(z);
    let ax = o.x, ay = o.y, mx = (ax + s.hx) / 2, my = (ay + s.hy) / 2;
    // the cable sags sideways when slack
    let d = $Mathf.dst(ax, ay, s.hx, s.hy), len = c.rest + (s.cargo != null ? s.cargo.hitSize * 0.5 : 0), slack = $Math.max(0, len - d);
    let a = $Angles.angle(ax, ay, s.hx, s.hy) + 90;
    mx += $Angles.trnsx(a, slack * 0.5); my += $Angles.trnsy(a, slack * 0.5);
    let px = ax, py = ay;
    for(let i = 1; i <= 10; i++){
        let t = i / 10, x = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * s.hx, y = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * s.hy;
        $Lines.stroke(2.4, BO); $Lines.line(px, py, x, y);
        $Lines.stroke(1.1, BG); $Lines.line(px, py, x, y);
        px = x; py = y;
    }
    // the hook: a ring and two curved claws
    let ha = $Angles.angle(ax, ay, s.hx, s.hy);
    $Draw.color(BO); $Fill.circle(s.hx, s.hy, 3.4); $Draw.color(BL); $Fill.circle(s.hx, s.hy, 2.2); $Draw.color(BT); $Fill.circle(s.hx, s.hy, 1);
    for(let side = -1; side <= 1; side += 2){
        let x1 = s.hx + $Angles.trnsx(ha + side * 40, 5), y1 = s.hy + $Angles.trnsy(ha + side * 40, 5);
        let x2 = x1 + $Angles.trnsx(ha - side * 30, 3), y2 = y1 + $Angles.trnsy(ha - side * 30, 3);
        $Lines.stroke(2.2, BO); $Lines.line(s.hx, s.hy, x1, y1); $Lines.line(x1, y1, x2, y2);
        $Lines.stroke(1, BL); $Lines.line(s.hx, s.hy, x1, y1); $Lines.line(x1, y1, x2, y2);
    }
    $Draw.reset();
}

// ------------------------------------------------------------------ Gyrfalcon harpoons
function tetherUpdate(){
    for(let i = TETH.length - 1; i >= 0; i--){
        let t = TETH[i]; t.t -= $Time.delta;
        let o = t.o, e = t.e;
        if(t.t <= 0 || o == null || e == null || o.dead || e.dead || !e.isAdded() || e.within(o, (o.hitSize + e.hitSize) / 2 + 12)){ TETH.splice(i, 1); continue; }
        let k = $Mathf.clamp(30 / $Math.max(8, e.hitSize), 0.12, 1) * 0.55 * $Time.delta;
        v1.set(o.x - e.x, o.y - e.y).setLength(k);
        e.vel.add(v1.x, v1.y);
    }
}
function tetherDraw(){
    if(TETH.length == 0) return;
    $Draw.z($Layer.flyingUnitLow - 0.02);
    for(let i = 0; i < TETH.length; i++){
        let t = TETH[i], o = t.o, e = t.e; if(o == null || e == null || o.dead || e.dead) continue;
        let sx = o.x + $Angles.trnsx(o.rotation, o.hitSize * 0.3), sy = o.y + $Angles.trnsy(o.rotation, o.hitSize * 0.3);
        $Lines.stroke(2.4, BO); $Lines.line(sx, sy, e.x, e.y);
        $Lines.stroke(1, BD); $Lines.line(sx, sy, e.x, e.y);
        let a = $Angles.angle(sx, sy, e.x, e.y);
        $Draw.color(BT); $Fill.tri(e.x + $Angles.trnsx(a, 4), e.y + $Angles.trnsy(a, 4), e.x + $Angles.trnsx(a + 140, 4), e.y + $Angles.trnsy(a + 140, 4), e.x + $Angles.trnsx(a - 140, 4), e.y + $Angles.trnsy(a - 140, 4));
    }
    $Draw.reset();
}

// ------------------------------------------------------------------ Condor fans
function fanUpdate(u){
    let s = S[u.id] || (S[u.id] = {});
    let sp = u.vel.len();
    s.move = sp > u.type.speed * 0.3 ? (s.move || 0) + $Time.delta : $Math.max(0, (s.move || 0) - 2 * $Time.delta);
    s.tilt = $Mathf.approachDelta(s.tilt || 0, s.move > 50 ? 1 : 0, 0.03);
    if(sp > 0.2) s.dir = $Angles.moveToward(s.dir == null ? u.rotation : s.dir, u.vel.angle(), 6 * $Time.delta);
    if(s.tilt > 0.7 && BOOST != null && !$Vars.net.client()) u.apply(BOOST, 20);
}
function ellipsePt(cx, cy, r, th, axis, f, out){
    // point on a circle of radius r squashed by f along the world angle `axis`
    let x = $Math.cos(th) * r, y = $Math.sin(th) * r;
    let ca = $Mathf.cosDeg(axis), sa = $Mathf.sinDeg(axis);
    let along = x * ca + y * sa, across = -x * sa + y * ca;
    along *= f;
    return out.set(cx + along * ca - across * sa, cy + along * sa + across * ca);
}
let pA = new Vec2(), pB = new Vec2(), pC = new Vec2(), pD = new Vec2();
function fanDraw(u){
    let spec = HD["synapse-condor"]; if(spec == null) return;
    let s = S[u.id] || {}, tilt = s.tilt || 0, axis = s.dir == null ? u.rotation : s.dir, f = $Math.cos(tilt * 55 * $Mathf.degRad);
    let z = (u.type.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit) + $Mathf.clamp(u.hitSize / 4000, 0, 0.01) + 0.03;
    for(let i = 0; i < spec.rotors.length; i++){
        let ro = spec.rotors[i]; if(!ro.fan) continue;
        v1.trns(u.rotation - 90, ro.x, ro.y).add(u.x, u.y);
        let cx = v1.x + $Angles.trnsx(axis, tilt * ro.r * 0.25), cy = v1.y + $Angles.trnsy(axis, tilt * ro.r * 0.25), R = ro.r;
        $Draw.z(z);
        // pylon to the hull
        let hx = u.x + $Angles.trnsx(u.rotation - 90, ro.x * 0.35, ro.y), hy = u.y + $Angles.trnsy(u.rotation - 90, ro.x * 0.35, ro.y);
        $Lines.stroke(R * 0.32, BO); $Lines.line(hx, hy, cx, cy); $Lines.stroke(R * 0.22, BG); $Lines.line(hx, hy, cx, cy);
        // spinning blades inside the duct
        $Draw.color(BO, 0.25); polyFill(cx, cy, R * 0.82, axis, f);
        let ang = $Time.time * 24 * (i % 2 == 0 ? 1 : -1) + u.id * 31;
        for(let b = 0; b < 6; b++){
            let th = (ang + b * 60) * $Mathf.degRad, w = 0.22;
            ellipsePt(cx, cy, R * 0.16, th - w, axis, f, pA); ellipsePt(cx, cy, R * 0.78, th - w * 0.6, axis, f, pB);
            ellipsePt(cx, cy, R * 0.78, th + w * 0.6, axis, f, pC); ellipsePt(cx, cy, R * 0.16, th + w, axis, f, pD);
            $Draw.color(BL, 0.85); $Fill.quad(pA.x, pA.y, pB.x, pB.y, pC.x, pC.y, pD.x, pD.y);
        }
        // the duct ring
        let n = 28;
        for(let k = 0; k < n; k++){
            let t0 = k / n * $Mathf.PI2, t1 = (k + 1) / n * $Mathf.PI2;
            ellipsePt(cx, cy, R, t0, axis, f, pA); ellipsePt(cx, cy, R, t1, axis, f, pB);
            ellipsePt(cx, cy, R * 0.8, t1, axis, f, pC); ellipsePt(cx, cy, R * 0.8, t0, axis, f, pD);
            let lit = $Math.sin(t0 + $Mathf.degRad * (axis - u.rotation + 45)) > 0;
            $Draw.color(lit ? BL : BD); $Fill.quad(pA.x, pA.y, pB.x, pB.y, pC.x, pC.y, pD.x, pD.y);
        }
        $Lines.stroke(1.2, BO);
        for(let k = 0; k < n; k++){
            ellipsePt(cx, cy, R + 0.5, k / n * $Mathf.PI2, axis, f, pA); ellipsePt(cx, cy, R + 0.5, (k + 1) / n * $Mathf.PI2, axis, f, pB);
            $Lines.line(pA.x, pA.y, pB.x, pB.y);
        }
        $Draw.color(BO); $Fill.circle(cx, cy, R * 0.2); $Draw.color(BG); $Fill.circle(cx, cy, R * 0.14); $Draw.color(BT); $Fill.circle(cx, cy, R * 0.06);
        if(tilt > 0.7){ $Draw.color(BT, 0.35 * tilt); $Fill.circle(cx - $Angles.trnsx(axis, R * 0.9), cy - $Angles.trnsy(axis, R * 0.9), R * 0.3 + $Mathf.absin($Time.time, 2, 1.5)); }
    }
    $Draw.reset();
}
function polyFill(cx, cy, r, axis, f){
    let n = 20;
    for(let k = 0; k < n; k++){
        ellipsePt(cx, cy, r, k / n * $Mathf.PI2, axis, f, pA); ellipsePt(cx, cy, r, (k + 1) / n * $Mathf.PI2, axis, f, pB);
        $Fill.tri(cx, cy, pA.x, pA.y, pB.x, pB.y);
    }
}

Events.run(Trigger.update, () => {
    return $t1();
});
Events.run(Trigger.draw, () => {
    $t2();
});
Events.on(EventType.UnitDestroyEvent, e => {
    let s = e.unit != null ? S[e.unit.id] : null;
    if(s != null && s.cargo != null){ HOOKED.remove(s.cargo); s.cargo.elevation = 0; }
    if(e.unit != null) delete S[e.unit.id];
});
module.exports = {S: S, TETH: TETH};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] heli2: " + e); } }
function $b1(){
        if($Vars.state.isPaused()) return;
        vis.of("heli2", $f9, $f10);
        tetherUpdate();
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); Log.err("[Synapse] heli2 draw: " + e); } }
function $b2(){
        vis.eachOf("heli2", $f11, $f12);
        tetherDraw();
    }
function $f3(w){ if(w.name.endsWith("gyrfalcon-harpoon")) HARP = w.bullet; }
function $f4(b, e){
        if(e == null || e.dead || e.isBoss() || b.owner == null || b.owner.dead === undefined) return;
        if(TETH.length > 40) return;
        TETH.push({o: b.owner, e: e, t: 170});
    }
function $f5(e){ return (!e.dead); }
function $f6(b){ return (false); }
function $f7(e){ return (!e.dead); }
function $f8(b){ return (true); }
function $f9(t){ return (HT.get(t) != null || t == FT); }
function $f10(u){
            if(u.dead) return;
            let c = HT.get(u.type); if(c != null) hookUpdate(u, c);
            if(u.type == FT) fanUpdate(u);
        }
function $f11(t){ return (HT.get(t) != null || t == FT); }
function $f12(u){
            if(u.dead) return;
            let c = HT.get(u.type); if(c != null) hookDraw(u, c);
            if(u.type == FT) fanDraw(u);
        }
})();
