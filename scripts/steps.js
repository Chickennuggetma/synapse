const $Color = Color, $Effect = Effect, $Draw = Draw, $Angles = Angles, $Layer = Layer, $Vars = Vars, $Log = Log, $Math = Math, $Mathf = Mathf, $Core = Core, $Fx = Fx, $Trigger = Trigger;
let vis = require("vis");
// v4.8: footstep shockwaves. Every Synapse walker of T8 and above (mechs and legged units with hitSize >= 50) sends
// a small ground shockwave and a puff of dust out from each foot as it lands.
// v6.1: big enough walkers (any mech or legged unit with hitSize >= CRUSH_SIZE, vanilla or modded) crush terrain walls
// and boulders under their feet as they land; the bigger the unit, the wider the crater. Done on the server only.
let kit = require("kit");
let big = new ObjectSet(), mode = new ObjectMap(), shock = new ObjectSet();
const CRUSH_SIZE = 40;
let lastExt = new java.util.WeakHashMap(), lastLeg = new java.util.WeakHashMap();
const DUST = $Color.valueOf("c8c3b5");
let stomp = new $Effect(42, cons(e => {
    let r = e.rotation;
    $Draw.color($Color.white, DUST, e.fin());
    $Draw.alpha(e.fout() * 0.85);
    Lines.stroke(e.fout() * (1.4 + r / 30));
    Lines.circle(e.x, e.y, r * (0.25 + e.finpow() * 0.85));
    $Draw.color(DUST);
    $Draw.alpha(e.fout() * 0.6);
    $Angles.randLenVectors(e.id, 10, r * (0.2 + e.finpow() * 0.7), new Floatc2({get: $c3(e, r)}));
    $Draw.reset();
}));
stomp.layer = $Layer.debris;

Events.on(EventType.ContentInitEvent, () => {
    $Vars.content.units().each(cons($f4));
    let s = ""; shock.each(cons(t => { s += t.name.replace("synapse-", "") + " "; }));
    $Log.info("[Synapse] footstep shockwaves: " + s);
    $Log.info("[Synapse] wall-crushing walkers: " + big.size);
});

// v18.3 (user: "whenever forge king takes a step, the screen should shake a lot, and its foot should kick up a bunch of shrapnel, rocks, and such"): chunks of the ground it stands on and
// glowing splinters fly up, spin, fall back and stay for a while
let BITS = [];
const HOT = $Color.valueOf("ff8a4a"), STEEL = $Color.valueOf("6e7080");
function quake(u, x, y){
    let r = u.hitSize * 0.26, f = $Vars.world.floorWorld(x, y), base = f == null ? $Color.gray : f.mapColor, d = $Math.max(0, 1 - $Mathf.dst(x, y, $Core.camera.position.x, $Core.camera.position.y) / 1600);
    $Effect.shake(26, 34, x, y); if(d > 0.35) $Vars.renderer.shake(20 * d, 30); $Fx.landShock.at(x, y); $t1(x, y, u);
    if(BITS.length > 260) BITS.splice(0, BITS.length - 260);
    for(let i = 0; i < 46; i++){
        let a = $Math.random() * 360, k = $Math.sqrt($Math.random()), hot = i % 4 == 0, sp = (hot ? 2.6 : 1.3) + $Math.random() * 2.6, s = hot ? 1.6 + $Math.random() * 2 : 2 + $Math.random() * $Math.random() * 11, P = [], n = 5 + $Math.floor($Math.random() * 3);
        for(let j = 0; j < n; j++){ let q = j / n * 6.283, l = s * (0.65 + $Math.random() * 0.45) * (hot && j % 2 ? 0.35 : 1); P.push($Math.cos(q) * l, $Math.sin(q) * l); }
        BITS.push({x: x + $Angles.trnsx(a, r * k), y: y + $Angles.trnsy(a, r * k), vx: $Angles.trnsx(a, sp), vy: $Angles.trnsy(a, sp), z: 1, vz: 1.4 + $Math.random() * 3.2, r: $Math.random() * 360, w: $Mathf.range(9), t: 0, T: 150 + $Math.random() * 160, P: P, hot: hot, c: new $Color(base).mul(0.7 + $Math.random() * 0.6), s: s});
    }
}
function chunk(p, x, y, r, k){ let c = $Mathf.cosDeg(r) * k, s = $Mathf.sinDeg(r) * k, P = p.P, n = P.length, X = $c5(x, P, n, c, s), Y = $c6(y, P, n, s, c); for(let i = 2; i < n - 2; i += 2) Fill.quad(X(0), Y(0), X(i), Y(i), X(i + 2), Y(i + 2), X(i + 2), Y(i + 2)); }
Events.run($Trigger.update, () => { if(BITS.length == 0 || $Vars.state.isPaused()) return; if(!$Vars.state.isGame()){ BITS = []; return; } let dt = Time.delta, k = 0; for(let i = 0; i < BITS.length; i++){ let p = BITS[i]; p.t += dt; if(p.t > p.T) continue; if(p.z > 0){ p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 0.11 * dt; p.r += p.w * dt; if(p.z <= 0){ if(p.vz < -1.3){ p.z = 0.1; p.vz *= -0.3; p.vx *= 0.45; p.vy *= 0.45; p.w *= 0.5; }else p.z = 0; } } BITS[k++] = p; } BITS.length = k; });
Events.run($Trigger.draw, () => {
    if(BITS.length == 0 || $Vars.headless) return; let c = $Core.camera, w = c.width / 2 + 80, h = c.height / 2 + 80, see = BITS.filter($c7(c, w, h));
    $Draw.z($Layer.debris + 0.3); see.forEach($f8);
    see.forEach($f9); $Draw.reset();
});

function land(u, x, y, scale){
    if(u.isFlying()) return;
    if(!$Vars.net.client()) crush(u, x, y);
    if($Vars.headless || !shock.contains(u.type) || u.floorOn() == null || u.floorOn().isDeep()) return;
    stomp.at(x, y, u.hitSize * 0.55 * scale);
    if(u.type.name == "synapse-vulcan") quake(u, x, y);
}

// terrain walls and boulders within the footprint of a landing foot are smashed flat
function crush(u, x, y){
    let r = $Mathf.clamp(u.hitSize / 45, 1, 6.5), cx = World.toTile(x), cy = World.toTile(y), ri = $Math.ceil(r), n = 0;
    for(let dx = -ri; dx <= ri; dx++) for(let dy = -ri; dy <= ri; dy++){
        if(dx * dx + dy * dy > r * r) continue;
        let t = $Vars.world.tile(cx + dx, cy + dy);
        if(t == null || t.build != null) continue;
        let b = t.block();
        if(b == Blocks.air) continue;
        // static walls (rock, ice, sand walls...) and props such as boulders; never the map's outer edge
        let wall = b.isStatic() && b.solid, prop = b.breakable && !b.solid;
        if(!wall && !prop) continue;
        if(t.x <= 1 || t.y <= 1 || t.x >= $Vars.world.width() - 2 || t.y >= $Vars.world.height() - 2) continue;
        t.setNet(Blocks.air, Team.derelict, 0);
        if(n++ < 8) $Fx.breakProp.at(t.worldx(), t.worldy(), 0, b.mapColor);
    }
    if(n > 0){
        $Fx.landShock.at(x, y);
        if(!$Vars.headless && n > 3) $Effect.shake($Math.min(4, n / 6), 12, x, y);
    }
}

let bigArr = null;
Events.run($Trigger.update, () => {
    if(!$Vars.state.isPlaying() || big.size == 0) return;
    $t2();
});

module.exports = {crush: crush, bits: () => BITS, quake: quake};
function $t1(x, y, u){ try{ $b1(x, y, u); }catch(e){} }
function $b1(x, y, u){ require("deaths").wave(x, y, u.hitSize * 1.3, 7); }
function $t2(){ try{ $b2(); }catch(err){
        $Log.err("[Synapse] steps: " + err);
    } }
function $b2(){
        if(bigArr == null){ bigArr = []; big.each(cons($f10)); }
        vis.ofTypes(bigArr, $f11);
    }
function $c3(e, r){ return (x, y) => Fill.circle(e.x + x, e.y + y, (1 + e.fout() * 3) * (0.5 + r / 60)); }
function $f4(t){
        if(t.hitSize < CRUSH_SIZE) return;
        let cn = t.constructor.get().getClass().getSimpleName();
        if(cn.indexOf("Mech") >= 0) mode.put(t, "mech");
        else if(cn.indexOf("Legs") >= 0) mode.put(t, "legs");
        else return;
        big.add(t);
        if(t.minfo.mod != null && t.name.startsWith("synapse-") && t.hitSize >= 50) shock.add(t);
    }
function $c5(x, P, n, c, s){ return i => x + P[i % n] * c - P[(i + 1) % n] * s; }
function $c6(y, P, n, s, c){ return i => y + P[i % n] * s + P[(i + 1) % n] * c; }
function $c7(c, w, h){ return p => $Math.abs(p.x - c.position.x) < w && $Math.abs(p.y - c.position.y) < h; }
function $f8(p){ $Draw.color(0, 0, 0, 0.25 * $Math.min(1, (p.T - p.t) / 50)); chunk(p, p.x - p.z * 0.5 - 0.8, p.y - p.z * 0.5 - 0.8, p.r, 1); }
function $f9(p){ let a = $Math.min(1, (p.T - p.t) / 50), k = 1 + p.z / 130, y = p.y + p.z * 0.4; $Draw.z(p.z > 12 ? $Layer.flyingUnitLow - 0.4 : $Layer.debris + 0.4); if(p.hot) $Draw.color(HOT, STEEL, $Math.min(1, p.t / 90)); else $Draw.color(Tmp.c1.set(p.c).mul(0.62)); $Draw.alpha(a); chunk(p, p.x, y, p.r, k * 1.12); if(!p.hot){ $Draw.color(p.c); $Draw.alpha(a); chunk(p, p.x - p.s * 0.08, y + p.s * 0.12, p.r, k * 0.78); } }
function $f10(t){ return (bigArr.push(t)); }
function $f11(u){                 // v14.2: only the units that stomp
            if(u.dead || !u.isAdded() || !u.moving()) return;       // v14.19: standing units don't stomp
            let md = mode.get(u.type);
            if(md == "mech"){
                // v7.0: a foot plants at the far ends of the stride (walk phase 1 and 3 of 4), not when the legs pass;
                // the planted foot is the forward one: drawn mechStride ahead, off to its side of the leg sprite
                let p = u.walkExtend(true), last = lastExt.get(u);
                if(last != null && u.moving()){
                    let hit = 0;
                    if(last < 1 && p >= 1) hit = 1; else if(last < 3 && p >= 3) hit = -1;
                    else if(p < last){ if(last < 3) hit = -1; else if(p >= 1) hit = 1; }   // wrapped past 4
                    if(hit != 0){
                        let lr = u.type.legRegion, lat = lr != null && lr.found() ? lr.width * lr.scl() * 0.33 : u.hitSize * 0.3;
                        land(u, u.x + $Angles.trnsx(u.baseRotation, u.type.mechStride, lat * hit), u.y + $Angles.trnsy(u.baseRotation, u.type.mechStride, lat * hit), 1);
                    }
                }
                lastExt.put(u, new java.lang.Float(p));
            }else if(md == "legs"){
                let legs = u.legs;
                if(legs == null) return;
                let prev = lastLeg.get(u);
                if(prev == null || prev.length != legs.length){ prev = []; for(let i = 0; i < legs.length; i++) prev.push(false); lastLeg.put(u, prev); }
                for(let i = 0; i < legs.length; i++){
                    let l = legs[i];
                    if(prev[i] && !l.moving) land(u, l.base.x, l.base.y, 0.55);
                    prev[i] = l.moving;
                }
            }
        }
