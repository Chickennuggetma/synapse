// v4.6: Tiamat's harpoon. A four-clawed grapple on a giant chain.
//  * In flight the claws are open and the chain pays out behind it (verlet rope: it trails, slackens and snaps taut).
//  * On a hit the claws bite shut and embed where they struck, and the winch starts reeling in. The victim keeps its
//    own controls: it can still walk, fly and turn, and a fast unit pulling away makes the winch slip, but anything
//    not fast enough is dragged in, thrashing and throwing up spray.
//  * At the bow it is pulled under: it thrashes and drowns (the game's own drowning tint), and is killed if it is small
//    enough; bigger prey takes heavy damage and tears free. Misses and tear-outs reel the grapple back in.
const $Math = Math, $Vars = Vars, $Draw = Draw, $Mathf = Mathf, $Angles = Angles, $Log = Log, $Time = Time, $Fx = Fx, $Layer = Layer;
let kit = require("kit");
const MAX_LEN = 900, REEL = 2.6, WINCH = 1.25, OUT_SPEED = 12, LINK = 24, N = 26, SZ = 1.9;
const CLAW_OPEN = [62, 24], CLAW_SHUT = [14, 6];      // outer / inner claw angles from the axis
let TIAMAT = null, HARP = null, W = null;
let lines = {};     // tiamat id -> state
let R = {}; let reg = n => R[n] || (R[n] = Core.atlas.find("synapse-" + n));
let v1 = new Vec2(), v2 = new Vec2(), v3 = new Vec2(), v4 = new Vec2();

Events.on(EventType.ContentInitEvent, () => {
    return $t1();
});

function bow(o, out){ return out.trns(o.rotation, o.hitSize * 1.16).add(o.x, o.y); }
function embed(s, out){ let v = s.v; return out.trns(v.rotation + s.embAng, s.embDist).add(v.x, v.y); }
function release(s){ if(s.v != null){ s.v.drownTime = $Math.min(s.v.drownTime, 0.6); } s.v = null; s.phase = 3; }
function canDrownKill(s){ return s.v.hitSize <= s.o.hitSize * 0.6 && !s.v.isBoss(); }

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || HARP == null) return;
    $t2();
});

function drawGrapple(x, y, rot, shut, z){
    $Draw.z(z);
    let sz = SZ;
    for(let k = 0; k < 4; k++){
        let outer = k == 0 || k == 3, side = k < 2 ? -1 : 1;
        let a = $Mathf.lerp(outer ? CLAW_OPEN[0] : CLAW_OPEN[1], outer ? CLAW_SHUT[0] : CLAW_SHUT[1], shut) * side;
        let w = (outer ? 11 : 9) * sz, h = (outer ? 30 : 26) * sz;
        // v4.8: claws pivot on a ring round the hub's centre: base at the hub, body swung out by its angle. The claw is
        // drawn centred (no custom origin, which Draw.rect measures from the unrotated corner and threw it off-centre).
        let ca = rot + a, px = x + $Angles.trnsx(rot + side * 90, 3.2 * sz) * (outer ? 1 : 0.35), py = y + $Angles.trnsy(rot + side * 90, 3.2 * sz) * (outer ? 1 : 0.35);
        px += $Angles.trnsx(rot, 2 * sz); py += $Angles.trnsy(rot, 2 * sz);
        $Draw.rect(reg("harpoon-claw"), px + $Angles.trnsx(ca, h / 2), py + $Angles.trnsy(ca, h / 2), w * side, h, ca - 90);
    }
    $Draw.rect(reg("harpoon-hub"), x, y, 18 * sz, 18 * sz, rot - 90);
}

Events.run(Trigger.draw, () => {
    $t3();
});

module.exports = {lines: () => lines};
function $t1(){ try{ return $b1(); }catch(e){
        $Log.err("[Synapse] harpoon init: " + e);
    } }
function $b1(){
        TIAMAT = $Vars.content.unit("synapse-tiamat");
        if(TIAMAT == null) return;
        TIAMAT.weapons.each(cons($f4));
        kit.onSpawn(HARP, $f5);
        kit.onHit(HARP, $f6);
    }
function $t2(){ try{ $b2(); }catch(err){
        $Log.err("[Synapse] harpoon update: " + err);
    } }
function $b2(){
        let server = !$Vars.net.client();
        for(let id in lines){
            let s = lines[id], o = s.o;
            if(o == null || o.dead || !o.isAdded()){ delete lines[id]; continue; }
            kit.muzzle(o, s.m, v1);
            let mx = v1.x, my = v1.y;
            s.t += $Time.delta;
            if(s.v != null && (s.v.dead || !s.v.isAdded())){ s.v = null; s.phase = 3; }
            if(s.phase == 0){                                   // flying: chain pays out behind the grapple
                if(s.b == null || !s.b.isAdded()){ s.phase = 3; }
                else{ s.ex = s.b.x; s.ey = s.b.y; s.angle = s.b.rotation(); s.len = $Math.max(s.len, $Mathf.dst(mx, my, s.ex, s.ey) * 1.08); }
            }else if(s.phase == 1){                             // bitten: winch against the victim
                let v = s.v;
                embed(s, v2); s.ex = v2.x; s.ey = v2.y;
                let d = $Mathf.dst(mx, my, v.x, v.y);
                // how hard is it pulling away? (its own movement this frame, along the chain)
                v3.set(v.x - mx, v.y - my).nor();
                let out = s.lx == null ? 0 : ((v.x - s.lx) * v3.x + (v.y - s.ly) * v3.y) / $Math.max($Time.delta, 0.001);
                let heavy = $Mathf.clamp(70 / $Math.max(10, v.hitSize), 0.3, 1);
                let strength = WINCH * (0.6 + heavy * 0.6);
                if(out > strength) s.len += (out - strength) * $Time.delta;          // winch slips under a strong pull
                s.len = $Math.max(d * 0.9 - 2, s.len - REEL * heavy * $Time.delta);
                if(s.len > MAX_LEN){
                    kit.fx.snap.at(s.ex, s.ey); kit.sound("chain-snap").at(s.ex, s.ey, 1, 1.4);
                    release(s); continue;
                }
                if(d > s.len){                                  // taut: drag the victim back along the chain
                    let pull = $Math.min(d - s.len, 3.2 * $Time.delta);   // gentle per-frame correction: no tug-of-war jitter
                    v.set(v.x - v3.x * pull, v.y - v3.y * pull);
                    let away = v.vel.x * v3.x + v.vel.y * v3.y;
                    if(away > 0) v.vel.sub(v3.x * away, v3.y * away);
                    // and the Tiamat feels heavy prey
                    o.vel.add(v3.x * pull * 0.02 * (v.hitSize / o.hitSize), v3.y * pull * 0.02 * (v.hitSize / o.hitSize));
                }
                // the winch grinding against the load
                if(!$Vars.headless) $Vars.control.sound.loop(kit.sound("chain-winch"), v1, 1.1);
                // thrashing
                v.rotation += ($Mathf.sin(s.t, 9, 1.6) + $Mathf.sin(s.t + 31, 3.7, 0.6)) * $Time.delta;   // smooth thrashing
                if($Mathf.chanceDelta(0.25)){
                    let x = v.x + $Mathf.range(v.hitSize * 0.5), y = v.y + $Mathf.range(v.hitSize * 0.5);
                    if(kit.water(x, y)) kit.fx.splash.at(x, y, v.hitSize * 0.7);
                    else $Fx.unitLandSmall.at(x, y, 0, v.floorOn().mapColor);
                }
                s.lx = v.x; s.ly = v.y;
                bow(o, v2);
                if(v.dst(v2) < v.hitSize * 0.5 + 10){ kit.sound("drown-splash").at(v.x, v.y, 1, 1.5); s.phase = 2; s.t = 0; s.drown = 60 * (4 + v.hitSize / 40); }
            }else if(s.phase == 2){                             // pulled under at the bow
                let v = s.v;
                bow(o, v2);
                let th = $Mathf.sin(s.t, 6, v.hitSize * 0.12);
                v.set($Mathf.lerpDelta(v.x, v2.x + $Angles.trnsx(o.rotation + 90, th), 0.3), $Mathf.lerpDelta(v.y, v2.y + $Angles.trnsy(o.rotation + 90, th), 0.3));
                v.vel.scl(0.5);
                v.rotation += ($Mathf.sin(s.t, 7, 3.2) + $Mathf.sin(s.t + 17, 2.9, 1.2)) * $Time.delta;
                embed(s, v3); s.ex = v3.x; s.ey = v3.y;
                let p = $Mathf.clamp(s.t / s.drown);
                v.lastDrownFloor = Blocks.deepwater.asFloor();
                v.drownTime = $Math.max(v.drownTime, p * 0.92);
                if($Mathf.chanceDelta(0.45)) kit.fx.splash.at(v.x + $Mathf.range(v.hitSize * 0.6), v.y + $Mathf.range(v.hitSize * 0.6), v.hitSize * (0.6 + $Mathf.random(0.6)));
                if($Mathf.chanceDelta(0.3)) $Fx.bubble.at(v.x + $Mathf.range(v.hitSize * 0.4), v.y + $Mathf.range(v.hitSize * 0.4));
                if((s.tick += $Time.delta) >= 10){
                    s.tick = 0;
                    if(server) v.damagePierce((v.maxHealth * (canDrownKill(s) ? 0.012 : 0.006) + 120) * 0.95 /*v86*/);
                }
                if(p >= 1){
                    if(server && canDrownKill(s)) v.kill();
                    kit.fx.splash.at(v.x, v.y, v.hitSize * 1.6);
                    kit.sound("drown-splash").at(v.x, v.y, 0.8, 1.3);
                    release(s);
                }
            }else{                                              // reeling the empty grapple home
                v2.set(mx - s.ex, my - s.ey);
                let d = v2.len();
                v2.limit(OUT_SPEED * $Time.delta);
                s.ex += v2.x; s.ey += v2.y;
                s.len = $Math.max(20, $Math.min(s.len, d * 1.05) - OUT_SPEED * 0.6 * $Time.delta);
                s.angle = $Angles.angle(mx, my, s.ex, s.ey);
                if(d < 18){ delete lines[id]; continue; }
            }
            // keep the launcher aimed down the chain and loaded while the grapple is out
            // v4.8: aim from the mount's pivot (not the muzzle, which moves with the aim and fed back into it) and ease
            // the turn, holding still when the grapple is right at the bow so it can't spin back and forth
            if(s.m != null){
                s.m.reload = $Math.max(s.m.reload, W.reload * 0.5);
                kit.mountPos(o, s.m, v4);
                if($Mathf.dst(v4.x, v4.y, s.ex, s.ey) > W.shootY + 24){
                    let a = $Angles.angle(v4.x, v4.y, s.ex, s.ey) - o.rotation;
                    s.aim = s.aim == null ? s.m.rotation : s.aim;
                    s.aim = $Angles.moveToward(s.aim, a, 5 * $Time.delta);
                }else if(s.aim == null) s.aim = s.m.rotation;
                s.m.rotation = s.aim; s.m.targetRotation = s.aim;
            }
            s.rope.length = $Math.max(20, s.len);
            s.rope.step(mx, my, s.ex, s.ey, s.phase == 0 ? 0.05 : 0.18);
            if(s.phase >= 1 && s.phase <= 2) s.bite = $Math.min(1, s.bite + $Time.delta / 6);
            else if(s.phase == 3) s.bite = $Math.max(0, s.bite - $Time.delta / 20);
        }
    }
function $t3(){ try{ $b3(); }catch(err){
        $Log.err("[Synapse] harpoon draw: " + err);
    } }
function $b3(){
        for(let id in lines){
            let s = lines[id];
            if(s.o == null || s.o.dead) continue;
            s.rope.drawChain(reg("chain-link"), reg("chain-edge"), 17, LINK, $Layer.groundUnit + 0.6);
            // embedded: point into the hull (fixed to the victim, so it can't jitter with the chain); otherwise along the flight
            let want = s.v != null ? s.v.rotation + s.embAng + 180 : s.angle;
            s.drawRot = s.drawRot == null ? want : $Angles.moveToward(s.drawRot, want, (s.v != null ? 20 : 8) * $Time.delta);
            let rot = s.drawRot;
            let z = s.v != null ? (s.v.isFlying() ? $Layer.flyingUnit + 0.5 : $Layer.groundUnit + 1.2) : $Layer.groundUnit + 1.2;
            let shut = s.phase == 0 ? 0 : s.bite;
            // embedded: the hub sinks into the hull, claws clamped round it
            let sink = s.v != null ? 10 : 0;
            drawGrapple(s.ex - $Angles.trnsx(rot, -sink), s.ey - $Angles.trnsy(rot, -sink), rot, shut, z);
        }
        $Draw.reset();
    }
function $f4(w){ if(w.name.endsWith("tiamat-harpoon")){ HARP = w.bullet; W = w; } }
function $f5(b){
            let o = b.owner;
            if(o == null || o.type != TIAMAT) return;
            let m = kit.findMount(o, $f7);
            kit.muzzle(o, m, v1);
            let s = {o: o, m: m, b: b, phase: 0, len: 40, rope: new kit.Rope(N, 40), v: null, ex: b.x, ey: b.y,
                     embAng: 0, embDist: 0, bite: 0, t: 0, tick: 0, angle: b.rotation()};
            s.rope.reset(v1.x, v1.y, b.x, b.y);
            let old = lines[o.id];
            if(old != null && old.v != null) release(old);
            lines[o.id] = s;
        }
function $f6(b, u){
            let o = b.owner;
            let s = o == null ? null : lines[o.id];
            if(s == null || s.phase != 0 || u == o || u.team == o.team || u.dead) return;
            if(u.type.name == "synapse-amalgam" || u.hitSize > o.hitSize * 1.4) return;
            s.v = u; s.phase = 1; s.t = 0;
            s.embAng = $Angles.angle(u.x, u.y, b.x, b.y) - u.rotation;
            s.embDist = $Math.min(u.dst(b), u.hitSize * 0.38);
            s.angle = b.rotation();
            kit.fx.bite.at(b.x, b.y, b.rotation() + 180);
            $Fx.hitBulletBig.at(b.x, b.y);
            kit.sound("grapple-bite").at(b.x, b.y, $Mathf.random(0.9, 1.05), 1.6);
            Effect.shake(5, 18, b.x, b.y);
            b.remove();
        }
function $f7(w){ return (w == W || w.name.endsWith("tiamat-harpoon")); }
