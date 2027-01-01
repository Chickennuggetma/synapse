const $Vars = Vars, $Angles = Angles, $Time = Time, $Units = Units, $Math = Math, $Mathf = Mathf, $Fx = Fx, $Draw = Draw, $Color = Color, $Lines = Lines;
let vis = require("vis");
// v4.9: the Hypernova's crane (v9.0: also the Chiliagon's and Apeiron's). A five-section telescoping boom with an electromagnetic clamp, reaching 70 tiles.
//  * Player control: click a friendly unit to pick it up; it hangs from the clamp, which follows your aim; click
//    again to set it down there.
//  * AI control: every few seconds it picks the friendly ground unit in reach that is furthest from the fight and
//    sets it down near the front, toward the nearest enemy.
// Dropped units are placed on the nearest tile they can stand on (land units are never dropped into deep water).
let kit = require("kit");
// v9.0: the Chiliagon and Apeiron (Oct line walkers) carry bigger cranes with a longer reach
const SEGS = 5;
const SPEC = {hypernova: {reach: 560, sc: 1, rest: 34}, chiliagon: {reach: 1300, sc: 2.3, rest: 60, lift: 3}, apeiron: {reach: 880, sc: 1.7, rest: 66}};
let H = null, TYPES = [], SP = new ObjectMap();
let REACH = 560;
function spec(o){ return SP.get(o.type); }
let cranes = {};      // hypernova id -> state
let carried = new ObjectSet();
let R = {}; let reg = n => R[n] || (R[n] = Core.atlas.find("synapse-" + n));
let v1 = new Vec2(), v2 = new Vec2(), v3 = new Vec2();
let strip = n => n.replace("synapse-", "");

Events.on(EventType.ContentInitEvent, () => {
    for(let n in SPEC){ let t = $Vars.content.unit("synapse-" + n); if(t != null){ TYPES.push(t); SP.put(t, Object.assign({name: n}, SPEC[n])); } }
    H = TYPES.length > 0 ? TYPES[0] : null;
});

function mountOf(o){
    for(let i = 0; i < o.mounts.length; i++) if(strip(o.mounts[i].weapon.name).endsWith("-crane")) return o.mounts[i];
    return null;
}
function rest(o, c, out){ kit.mountPos(o, c.m, out); let r = spec(o).rest; return out.add($Angles.trnsx(o.rotation + 180, r), $Angles.trnsy(o.rotation + 180, r)); }
// a lifted unit is airborne: off the ground it can't drown, and naval units aren't killed for being over land
function lift(u, f){ if(!u.type.flying) u.elevation = f; }
function canCarry(o, u){
    return u != o && !u.dead && u.isAdded() && u.team == o.team && !carried.contains(u) && !u.isBoss() && u.hitSize <= o.hitSize * 1.15 * ((spec(o) || {}).lift || 1)
        && SP.get(u.type) == null && !u.type.name.endsWith("warhead") && !u.spawnedByCore
        && !u.type.hidden && u.type.name != "synapse-apeiron-orb";        // v14.79: never the Apeiron's own orbs
}
function standable(u, x, y){
    let t = $Vars.world.tileWorld(x, y);
    if(t == null) return false;
    if(u.isFlying()) return true;
    if(u.type.naval) return t.floor().isLiquid && !t.solid();
    return !t.solid() && !t.floor().isDeep() && !t.floor().solid;
}
function placeNear(u, x, y, out){
    if(standable(u, x, y)) return out.set(x, y);
    for(let r = 1; r <= 8; r++){
        for(let k = 0; k < r * 8; k++){
            let a = k * 360 / (r * 8);
            let px = x + $Angles.trnsx(a, r * 8), py = y + $Angles.trnsy(a, r * 8);
            if(standable(u, px, py)) return out.set(px, py);
        }
    }
    return null;
}

function update(o){
    REACH = spec(o).reach;
    let c = cranes[o.id];
    if(c == null){
        let m = mountOf(o);
        if(m == null) return;
        c = cranes[o.id] = {o: o, m: m, phase: 0, hx: o.x, hy: o.y, cargo: null, tx: 0, ty: 0, cool: 120, lastShoot: false, jaw: 0, lift: 0};
        rest(o, c, v1); c.hx = v1.x; c.hy = v1.y;
    }
    kit.mountPos(o, c.m, v2);
    let bx = v2.x, by = v2.y;
    let player = o.isPlayer();
    let press = player && o.isShooting && !c.lastShoot;
    c.lastShoot = player && o.isShooting;
    if(c.cargo != null && (c.cargo.dead || !c.cargo.isAdded())){ carried.remove(c.cargo); c.cargo = null; c.phase = 4; }
    let speed = 9;
    // phases: 0 folded, 1 reaching for cargo, 2 carrying, 3 lowering, 4 retracting
    if(c.phase == 0){
        rest(o, c, v1); c.hx = v1.x; c.hy = v1.y;
        c.cool -= $Time.delta;
        let pick = null;
        if(player && press){
            let best = 1e9;
            $Units.nearby(o.team, o.aimX, o.aimY, 60, cons(u => {
                if(!canCarry(o, u) || u.dst(bx, by) > REACH) return;
                let d = u.dst(o.aimX, o.aimY) - u.hitSize / 2;
                if(d < best){ best = d; pick = u; }
            }));
        }else if(!player && c.cool <= 0 && !$Vars.net.client()){
            c.cool = 360;
            let foe = $Units.closestTarget(o.team, o.x, o.y, REACH * 1.6, boolf($f3), boolf($f4));
            if(foe != null){
                let far = -1;
                $Units.nearby(o.team, bx, by, REACH, cons(u => {
                    if(!canCarry(o, u) || u.isFlying() || u.type.naval) return;
                    let d = u.dst(foe);
                    if(d > far && d > REACH * 0.5 && u.speed() < 0.9){ far = d; pick = u; }
                }));
                if(pick != null){
                    v1.set(foe.x - bx, foe.y - by);
                    let dd = $Math.min(REACH * 0.9, $Math.max(40, v1.len() - 90));
                    v1.setLength(dd).add(bx, by);
                    if(placeNear(pick, v1.x, v1.y, v3) == null) pick = null;
                    else{ c.tx = v3.x; c.ty = v3.y; }
                }
            }
        }
        if(pick != null){ c.cargo = pick; carried.add(pick); c.phase = 1; Sounds.chargeLancer.at(bx, by, 1.6, 0.6); }
    }else if(c.phase == 1){
        let u = c.cargo;
        v1.set(u.x - c.hx, u.y - c.hy);
        let d = v1.len();
        v1.limit(speed * $Time.delta); c.hx += v1.x; c.hy += v1.y;
        c.jaw = $Mathf.approachDelta(c.jaw, 0, 0.08);
        if(d < 4){
            c.phase = 2; c.lift = 0;
            $Fx.healWaveDynamic.at(u.x, u.y, u.hitSize * 0.8); Sounds.shootLaser.at(u.x, u.y, 0.5, 0.8);
            if(player){ c.tx = u.x; c.ty = u.y; }
        }
    }else if(c.phase == 2){
        let u = c.cargo;
        c.jaw = $Mathf.approachDelta(c.jaw, 1, 0.08);
        c.lift = $Mathf.approachDelta(c.lift, 1, 0.03);
        if(player){
            v3.set(o.aimX - bx, o.aimY - by).limit(REACH).add(bx, by);
            c.tx = v3.x; c.ty = v3.y;
        }
        let heavy = $Mathf.clamp(36 / $Math.max(8, u.hitSize), 0.35, 1);
        v1.set(c.tx - c.hx, c.ty - c.hy);
        let d = v1.len();
        if(c.lift >= 1) { v1.limit(speed * 0.6 * heavy * $Time.delta); c.hx += v1.x; c.hy += v1.y; }
        // keep the hook within reach of the base
        v1.set(c.hx - bx, c.hy - by).limit(REACH).add(bx, by); c.hx = v1.x; c.hy = v1.y;
        u.set(c.hx, c.hy - (u.hitSize * 0.5 + 10) * c.lift); u.vel.setZero();   // hangs below the clamp
        lift(u, c.lift);
        u.rotation += $Mathf.sin($Time.time + u.id, 40, 0.3) * $Time.delta;
        let drop = player ? press : (d < 6 && c.lift >= 1);
        if(drop){
            let p = placeNear(u, c.hx, c.hy, v3);
            if(p != null){ c.tx = p.x; c.ty = p.y; c.phase = 3; }
            else if(player) $Fx.unitCapKill.at(c.hx, c.hy);
        }
    }else if(c.phase == 3){
        let u = c.cargo;
        v1.set(c.tx - c.hx, c.ty - c.hy).limit(4 * $Time.delta); c.hx += v1.x; c.hy += v1.y;
        c.lift = $Mathf.approachDelta(c.lift, 0, 0.05);
        u.set(c.hx, c.hy - (u.hitSize * 0.5 + 10) * c.lift); u.vel.setZero();   // hangs below the clamp
        lift(u, c.lift);
        if(c.lift <= 0 && $Mathf.dst(c.hx, c.hy, c.tx, c.ty) < 1){
            lift(u, 0); carried.remove(u); c.cargo = null; c.phase = 4;
            $Fx.unitLandSmall.at(u.x, u.y, 0, u.floorOn().mapColor); Effect.shake(2, 10, u.x, u.y);
            $Fx.healWaveDynamic.at(u.x, u.y, u.hitSize);
        }
    }else{
        rest(o, c, v1);
        v1.sub(c.hx, c.hy);
        let d = v1.len();
        v1.limit(speed * 1.2 * $Time.delta); c.hx += v1.x; c.hy += v1.y;
        c.jaw = $Mathf.approachDelta(c.jaw, 0, 0.06);
        if(d < 3){ c.phase = 0; c.cool = $Math.max(c.cool, 200); }
    }
    // the boom turns to face its hook
    let a = $Angles.angle(bx, by, c.hx, c.hy) - o.rotation;
    c.m.rotation = $Angles.moveToward(c.m.rotation, a, 12 * $Time.delta); c.m.targetRotation = c.m.rotation;
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || H == null) return;
    $t1();
});

Events.run(Trigger.draw, () => {
    if(H == null) return;
    $t2();
});

module.exports = {cranes: () => cranes};
function $t1(){ try{ $b1(); }catch(err){ Log.err("[Synapse] crane: " + err); } }
function $b1(){
        vis.ofTypes(TYPES, $f5);
        for(let id in cranes){
            let c = cranes[id];
            if(c.o == null || c.o.dead || !c.o.isAdded()){
                if(c.cargo != null){
                    // the crane died mid-lift: set the cargo down on the nearest spot it can survive on
                    let u = c.cargo, p = placeNear(u, u.x, u.y, v3);
                    if(p != null) u.set(p.x, p.y);
                    lift(u, 0); carried.remove(u);
                }
                delete cranes[id];
            }
        }
    }
function $t2(){ try{ $b2(); }catch(err){ Log.err("[Synapse] crane draw: " + err); } }
function $b2(){
        for(let id in cranes){
            let c = cranes[id], o = c.o;
            if(o == null || o.dead) continue;
            let sc = spec(o).sc;
            kit.mountPos(o, c.m, v1);
            let bx = v1.x, by = v1.y;
            let L = $Mathf.dst(bx, by, c.hx, c.hy), ang = $Angles.angle(bx, by, c.hx, c.hy);
            let z = Layer.flyingUnit + 1 + (c.lift > 0 ? 0.5 : 0);
            $Draw.z(z);
            // telescoping sections: each one a little narrower, sliding out of the one behind it
            let seg = reg("crane-seg");
            let sec = $Math.max(8, L / SEGS);
            for(let k = 0; k < SEGS; k++){
                let s0 = k * sec * 0.92, s1 = $Math.min(L, s0 + sec * 1.12);
                if(s1 <= s0) continue;
                let wdt = (13 - k * 1.6) * sc;
                let mx = bx + $Angles.trnsx(ang, (s0 + s1) / 2), my = by + $Angles.trnsy(ang, (s0 + s1) / 2);
                $Draw.color($Color.valueOf("2d2f39"));
                $Draw.rect(seg, mx, my, wdt + 1, s1 - s0 + 1, ang - 90);
                $Draw.color();
                $Draw.rect(seg, mx, my, wdt, s1 - s0, ang - 90);
            }
            // cable + clamp; it hangs a little lower (drawn a touch offset) while lifting
            let hx = c.hx, hy = c.hy;
            if(c.cargo != null && c.phase >= 2){
                $Lines.stroke(1.6, $Color.valueOf("4a4b53"));
                for(let side = -1; side <= 1; side += 2) $Lines.line(hx + side * 3, hy - 4, c.cargo.x + side * c.cargo.hitSize * 0.3, c.cargo.y + c.cargo.hitSize * 0.3);
            }
            let hr = ang - 90;
            for(let side = -1; side <= 1; side += 2){
                let ja = hr + side * $Mathf.lerp(38, 8, c.jaw);
                $Draw.rect(reg("crane-jaw"), hx + $Angles.trnsx(ja + 90, 7 * sc), hy + $Angles.trnsy(ja + 90, 7 * sc), 5.5 * side * sc, 13.5 * sc, ja);
            }
            $Draw.rect(reg("crane-hook"), hx, hy, 16 * sc, 16 * sc, hr);
            if(c.cargo != null && c.phase >= 2){
                $Draw.blend(Blending.additive);
                $Draw.color($Color.valueOf("84f491"), 0.25 + $Mathf.absin($Time.time, 4, 0.15));
                $Lines.stroke(2);
                $Lines.circle(c.cargo.x, c.cargo.y, c.cargo.hitSize * 0.6 + 3);
                $Draw.blend();
                // a shadow under the lifted unit sells the height
                $Draw.z(Layer.groundUnit - 1);
                Drawf.shadow(c.cargo.x - 6 * c.lift, c.cargo.y - 6 * c.lift, c.cargo.hitSize * 1.6 * c.lift + 1);
            }
            $Draw.reset();
        }
    }
function $f3(e){ return (!e.dead); }
function $f4(b){ return (true); }
function $f5(o){ if(!o.dead) update(o); }
