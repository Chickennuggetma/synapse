const $Vars = Vars, $Angles = Angles, $Mathf = Mathf, $Fx = Fx, $Color = Color, $Time = Time, $Core = Core, $Draw = Draw, $Lines = Lines, $Math = Math;
const Waking = require("profiler").only(["nephilos"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.67: Nephilos leaps. It springs into the air (elevation 1: walls, cliffs and water don't stop it and ground guns
// can't hit it mid-air), flies a high arc and lands up to MAX away, shaking the ground and hurting what it lands on.
// Piloted: Shift jumps toward the cursor (clamped to MAX). AI: jumps at enemies more than 30 tiles away, or when stuck.
// Player-team units with a far move order jump along it. The legs dangle in the air (legdangle.js).
(function(){
const MAX = 400, CD = 60 * 8, AI_CD = 60 * 11, LAND_DMG = 26000, LAND_R = 70;
let NP = null;
let J = {};        // id -> {t, dur, x0, y0, x1, y1}
let CDS = {};      // id -> cooldown ticks left
let STK = {};      // id -> stuck ticks
const v1 = new Vec2();
let NPB = false;
Events.on(EventType.ContentInitEvent, () => { NP = $Vars.content.unit("synapse-nephilos"); if(NP != null) NPB = NP.canBoost; });
Events.on(EventType.WorldLoadEvent, () => { J = {}; CDS = {}; STK = {}; });

function landable(x, y){
    let t = $Vars.world.tileWorld(x, y);
    return t != null && !t.legSolid() && !t.solid();
}
function landing(x, y){
    if(landable(x, y)) return v1.set(x, y);
    for(let r = 8; r <= 96; r += 8){
        for(let k = 0; k < 16; k++){
            let a = k * 22.5, px = x + $Angles.trnsx(a, r), py = y + $Angles.trnsy(a, r);
            if(landable(px, py)) return v1.set(px, py);
        }
    }
    return null;
}
function jump(u, tx, ty){
    if(J[u.id] != null || (CDS[u.id] || 0) > 0) return false;
    v1.set(tx - u.x, ty - u.y).limit(MAX).add(u.x, u.y);
    v1.x = $Mathf.clamp(v1.x, 16, $Vars.world.unitWidth() - 16); v1.y = $Mathf.clamp(v1.y, 16, $Vars.world.unitHeight() - 16);
    let p = landing(v1.x, v1.y);
    if(p == null) return false;
    let d = $Mathf.dst(u.x, u.y, p.x, p.y);
    if(d < 48) return false;
    J[u.id] = {t: 0, dur: 55 + d * 0.16, x0: u.x, y0: u.y, x1: p.x, y1: p.y};
    CDS[u.id] = u.isPlayer() ? CD : AI_CD;
    u.rotation = $Angles.angle(u.x, u.y, p.x, p.y);
    if(!$Vars.headless){
        Effect.shake(3, 14, u.x, u.y);
        for(let k = 0; k < 8; k++) $Fx.unitLandSmall.at(u.x + $Mathf.range(u.hitSize * 0.5), u.y + $Mathf.range(u.hitSize * 0.5), 0, $Color.gray);
        Sounds.explosionArtillery.at(u.x, u.y, 0.7, 0.6);
    }
    return true;
}

Waking.run(Trigger.update, () => {
    if(NP == null || $Vars.state.isPaused()) return;
    $t1();
});

// the pilot's reach ring while Shift is held
Waking.run(Trigger.draw, () => {
    if(NP == null || $Vars.headless) return;
    return $t2();
});
module.exports = {jump: jump, jumps: () => J, MAX: MAX};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] crawljump: " + e); } }
function $b1(){
        for(let id in CDS) if((CDS[id] -= $Time.delta) <= 0) delete CDS[id];
        // the local pilot
        let pu = $Vars.headless ? null : $Vars.player.unit();
        if(pu != null && pu.type == NP && !pu.dead && $Core.input.keyTap(KeyCode.shiftLeft) && !$Core.scene.hasKeyboard()){
            jump(pu, $Core.input.mouseWorldX(), $Core.input.mouseWorldY());
        }
        // v14.76: mid-jump over a void / deep-dark tile (legSolid) the engine killed the unit - it only spares a unit
        // that can boost (and lifts it instead), so the type can boost while any Nephilos is in the air
        let air = false; for(let k in J){ air = true; break; }
        if(NP.canBoost != (air || NPB)) NP.canBoost = air || NPB;
        vis.ofType(NP, $f3);
        for(let id in J) if(Groups.unit.getByID(+id) == null) delete J[id];
    }
function $t2(){ try{ return $b2(); }catch(e){ Log.err("[Synapse] crawljump draw: " + e); } }
function $b2(){
        let pu = $Vars.player.unit();
        if(pu == null || pu.type != NP || pu.dead || !$Core.input.keyDown(KeyCode.shiftLeft)) return;
        $Draw.z(Layer.overlayUI);
        let ready = (CDS[pu.id] || 0) <= 0;
        $Lines.stroke(1.5, ready ? Pal.accent : $Color.gray);
        $Draw.alpha(0.5);
        $Lines.dashCircle(pu.x, pu.y, MAX);
        v1.set($Core.input.mouseWorldX() - pu.x, $Core.input.mouseWorldY() - pu.y).limit(MAX).add(pu.x, pu.y);
        $Draw.alpha(1);
        $Lines.circle(v1.x, v1.y, pu.hitSize * 0.5);
        $Draw.reset();
    }
function $f3(u){
            if(u.type != NP || u.dead) return;
            let j = J[u.id];
            if(j != null){
                j.t += $Time.delta;
                let f = $Mathf.clamp(j.t / j.dur), e = Interp.smoother.apply(f);
                u.set($Mathf.lerp(j.x0, j.x1, e), $Mathf.lerp(j.y0, j.y1, e));
                u.vel.setZero();
                u.elevation = 1;
                if(f >= 1){
                    delete J[u.id];
                    u.elevation = 0;
                    if(!$Vars.net.client()){
                        Units.nearbyEnemies(u.team, u.x - LAND_R, u.y - LAND_R, LAND_R * 2, LAND_R * 2, cons($c4(u)));
                    }
                    if(!$Vars.headless){
                        Effect.shake(9, 30, u.x, u.y);
                        $Fx.spawnShockwave.at(u.x, u.y, LAND_R * 1.4);
                        for(let k = 0; k < 14; k++) $Fx.unitLandSmall.at(u.x + $Mathf.range(u.hitSize), u.y + $Mathf.range(u.hitSize), 0, $Color.gray);
                        Sounds.explosionArtilleryShockBig.at(u.x, u.y, 0.8, 1.2);
                    }
                }
                return;
            }
            if(u.isPlayer() || (CDS[u.id] || 0) > 0) return;
            let c = u.controller();
            // a far move order (player team)
            if(c instanceof CommandAI){
                if(c.targetPos != null && u.dst(c.targetPos) > 320) jump(u, c.targetPos.x, c.targetPos.y);
                return;
            }
            // AI: leap at enemies out of reach, or out of a dead end
            let t = Units.closestTarget(u.team, u.x, u.y, MAX * 1.8, boolf($f5));
            if(t == null) t = $Vars.indexer.findEnemyTile(u.team, u.x, u.y, MAX * 1.8, boolf($f6));
            if(t == null) return;
            let d = u.dst(t);
            STK[u.id] = (u.vel.len() < 0.08 && d > 200) ? (STK[u.id] || 0) + $Time.delta : 0;
            if(d > 240 || STK[u.id] > 90){
                v1.set(t.x - u.x, t.y - u.y);
                let go = $Math.max(0, $Math.min(d - 140, MAX));
                if(go > 60 || STK[u.id] > 90) jump(u, u.x + v1.setLength($Math.max(go, 140)).x, u.y + v1.y);
            }
        }
function $c4(u){ return e => {
                            if(!e.dead && e.isGrounded() && e.within(u, LAND_R + e.hitSize / 2)){
                                e.damage(LAND_DMG);
                                e.impulse(v1.set(e.x - u.x, e.y - u.y).setLength(e.mass() * 3));
                            }
                        }; }
function $f5(e){ return (!e.dead); }
function $f6(b){ return (true); }
})();
