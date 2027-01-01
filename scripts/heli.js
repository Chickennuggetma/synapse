const $Color = Color, $Vars = Vars, $Math = Math, $Angles = Angles, $Fill = Fill, $Draw = Draw, $Mathf = Mathf, $Units = Units, $Fx = Fx, $Time = Time, $Layer = Layer, $Lines = Lines;
const vis = require("vis");    // v15.08 tools/visify.py
// v9.9: the strike line (Kestrel -> Simurgh) are helicopters. Data from heli-data.js (tools/gen_v107.py).
//  * Rotors: each main rotor (two on the tandem T9-T10) spins over the hull with a motion-blur ghost and a faint disc;
//    the tail rotor is a blurred edge-on blade.
//  * Blades: every 1/6 s, everything under a rotor disc (enemy units, air and ground, and buildings at half rate)
//    takes blade damage. A quarter of the damage dealt comes back to the helicopter as damage (pierces armour).
//  * Blade dive: a helicopter above 45% health (not player-driven) now and then dives onto the nearest enemy and hovers
//    over it for 2.5 s to grind it with the blades.
//  * Airstrike (T4+): marks its target with a flare; a moment later bombers fly over and drop a line of bombs.
// Logic runs on the server (or in single player); the rotors are drawn everywhere.
let data = require("heli-data");
let boost = require("spinup");          // v9.9.1: minigun spin-up shared with rotary.js
let winding = {};                        // unit id -> 0..1 spin-up
let extraAcc = new java.util.WeakHashMap();   // mount -> fractional extra shots
const AMB = $Color.valueOf("ffcf6b"), RED = $Color.valueOf("ff5a3c"), DISC = $Color.valueOf("1c1d24");
let spec = new ObjectMap();     // UnitType -> spec
let st = {};                    // unit id -> {dive, cd, air, hit}
let jets = [], bombs = [], flares = [];
let bomberIcon = null;

Events.on(EventType.ContentInitEvent, () => {
    for(let k in data){ let t = $Vars.content.unit(k); if(t != null) spec.put(t, data[k]); }
    let h = $Vars.content.unit("horizon"); if(h != null) bomberIcon = h;
});
Events.on(EventType.WorldLoadEvent, () => { for(let k in st) delete st[k]; for(let k in winding) delete winding[k]; for(let k in boost) delete boost[k]; jets.length = 0; bombs.length = 0; flares.length = 0; });

function S(u){ return st[u.id] || (st[u.id] = {dive: 0, cd: 60 + $Math.random() * 240, air: (data[u.type.name].strike || {}).every * 60 * $Math.random() || 0, hit: 0, tgt: null}); }
let v1 = new Vec2();
function at(u, x, y, out){ return out.set($Angles.trnsx(u.rotation - 90, x, y), $Angles.trnsy(u.rotation - 90, x, y)).add(u.x, u.y); }

// ------------------------------------------------------------------ rotors
const BL = $Color.valueOf("b4b8c2"), BD = $Color.valueOf("6f717e"), BO = $Color.valueOf("3f414c"), BT = $Color.valueOf("ff9e5c"), BG = $Color.valueOf("9a9ca6");
function bq(x, y, ca, sa, r0, r1, w0, w1){   // quad along the blade from r0 to r1, offsets w0..w1 across it
    let px = -sa, py = ca;
    $Fill.quad(x + ca * r0 + px * w0, y + sa * r0 + py * w0, x + ca * r1 + px * w0, y + sa * r1 + py * w0,
              x + ca * r1 + px * w1, y + sa * r1 + py * w1, x + ca * r0 + px * w1, y + sa * r0 + py * w1);
}
function blades(x, y, R, n, ang, al, wk){
    let w = $Math.max(0.9, R * wk), o = $Math.max(0.35, w * 0.18), h0 = R * 0.12;
    if(al < 0.5){ $Draw.color(BL, al); for(let i = 0; i < n; i++){ let a = (ang + i * 360 / n) * $Math.PI / 180; bq(x, y, $Math.cos(a), $Math.sin(a), h0, R, -w / 2, w / 2); } return; }       // v23.6: the blur behind a blade is one piece
    for(let i = 0; i < n; i++){
        let a = (ang + i * 360 / n) * $Mathf.degRad, ca = $Math.cos(a), sa = $Math.sin(a);
        $Draw.color(BO, al); bq(x, y, ca, sa, h0, R + o, -w / 2 - o, w / 2 + o);
        $Draw.color(BL, al); bq(x, y, ca, sa, h0, R * 0.86, 0, w / 2);
        $Draw.color(BD, al); bq(x, y, ca, sa, h0, R * 0.86, -w / 2, 0);
        $Draw.color(BT, al); bq(x, y, ca, sa, R * 0.86, R * 0.94, -w / 2, w / 2);
        $Draw.color(BG, al); bq(x, y, ca, sa, R * 0.94, R, -w / 2, w / 2);
    }
}
// v14.81: saw blades (Gyrfalcon): dark steel, a red cutting band and teeth along the leading edge
const SR = $Color.valueOf("e0403a"), SD = $Color.valueOf("4a4b56"), SM = $Color.valueOf("8a8c98");
function sawBlades(x, y, R, n, ang, al){
    let w = $Math.max(1.2, R * 0.11), o = $Math.max(0.4, w * 0.18), h0 = R * 0.12;
    for(let i = 0; i < n; i++){
        let a = (ang + i * 360 / n) * $Mathf.degRad, ca = $Math.cos(a), sa = $Math.sin(a), px = -sa, py = ca;
        $Draw.color(BO, al); bq(x, y, ca, sa, h0, R + o, -w / 2 - o, w / 2 + o);
        $Draw.color(SM, al); bq(x, y, ca, sa, h0, R * 0.8, 0, w / 2);
        $Draw.color(SD, al); bq(x, y, ca, sa, h0, R * 0.8, -w / 2, 0);
        $Draw.color(SR, al); bq(x, y, ca, sa, R * 0.8, R, -w / 2, w / 2);
        // teeth on the leading edge
        let nt = $Math.max(4, $Math.round(R / 3));
        $Draw.color(SR, al);
        for(let t = 1; t < nt; t++){
            let r0 = h0 + (R - h0) * t / nt, r1 = r0 + (R - h0) / nt * 0.6;
            $Fill.tri(x + ca * r0 + px * w / 2, y + sa * r0 + py * w / 2, x + ca * r1 + px * w / 2, y + sa * r1 + py * w / 2,
                     x + ca * (r0 + r1) / 2 + px * (w / 2 + w * 0.7), y + sa * (r0 + r1) / 2 + py * (w / 2 + w * 0.7));
        }
    }
}
function hub(x, y, R){
    let h = $Math.max(1.6, R * 0.14);
    $Draw.color(BO, 0.95); $Fill.circle(x, y, h + $Math.max(0.35, h * 0.12));
    $Draw.color(BG); $Fill.circle(x, y, h);
    $Draw.color(BL); $Fill.circle(x, y, h * 0.68);
    $Draw.color(BT); $Fill.circle(x, y, h * 0.32);
}
let rotorPos = new Vec2();
Events.run(Trigger.draw, () => {
    return $t1();
});

// ------------------------------------------------------------------ logic
function bladeHits(u, s, dt){
    let dealt = 0, per = s.bladeDps * dt / 60;
    for(let i = 0; i < s.rotors.length; i++){
        let ro = s.rotors[i];
        if(ro.fan) continue;
        at(u, ro.x, ro.y, v1);
        let x = v1.x, y = v1.y, r = ro.r;
        $Units.nearbyEnemies(u.team, x - r, y - r, r * 2, r * 2, cons(e => {
            if(e.dead || !e.within(x, y, r + e.hitSize / 2)) return;
            e.damage(per); dealt += per;
            if($Mathf.chance(0.35)) $Fx.hitBulletSmall.at(e.x + $Mathf.range(e.hitSize / 3), e.y + $Mathf.range(e.hitSize / 3));
        }));
        $Vars.indexer.allBuildings(x, y, r, cons(b => {
            if(b.team == u.team || b.dead) return;
            b.damage(u.team, per * 0.5); dealt += per * 0.5;
            if($Mathf.chance(0.25)) $Fx.hitBulletSmall.at(b.x, b.y);
        }));
    }
    if(dealt > 0){
        S(u).hit = $Time.time;
        u.damagePierce(dealt * s.self);
        if($Mathf.chance(0.3)) $Fx.sparkShoot.at(u.x + $Mathf.range(u.hitSize), u.y + $Mathf.range(u.hitSize), $Mathf.random(360));
    }
}

function airstrike(u, s, tgt){
    let a = s.strike, dir = v1.set(tgt.x - u.x, tgt.y - u.y);
    if(dir.len() < 1) dir.set(1, 0);
    dir.nor();
    let dx = dir.x, dy = dir.y;
    flares.push({x: tgt.x, y: tgt.y, r: a.radius, t: 0, life: 90});
    $Fx.smokeCloud.at(tgt.x, tgt.y);
    for(let k = 0; k < a.bombers; k++){
        let side = (k - (a.bombers - 1) / 2) * a.radius * 1.2;
        let ox = tgt.x - dx * 700 - dy * side, oy = tgt.y - dy * 700 + dx * side;
        let sp = 10;
        // first bomb lands (a.bombs-1)/2 spacings before the target
        let spacing = a.radius * 1.15, startAlong = 700 - spacing * (a.bombs - 1) / 2;
        jets.push({x: ox, y: oy, dx: dx * sp, dy: dy * sp, sp: sp, wait: 80 + k * 14, life: 150, team: u.team,
                   drops: a.bombs, next: startAlong, along: 0, spacing: spacing, dmg: a.dmg, radius: a.radius});
    }
}

let acc = 0;
Events.run(Trigger.update, () => {
    return $t2();
});

module.exports = {};
function $t1(){ try{ return $b1(); }catch(e){ $Draw.reset(); } }
function $b1(){
        if(spec.size == 0) return; let hc = Core.camera, hcx = hc.position.x, hcy = hc.position.y, hcw = hc.width / 2 + 24, hch = hc.height / 2 + 24;
        vis.eachOf("heli", $f4, $c5(hcx, hcw, hcy, hch));
        // airstrike flares, bombers and falling bombs
        $Draw.z($Layer.effect);
        for(let i = 0; i < flares.length; i++){
            let f = flares[i], k = f.t / f.life;
            $Draw.color(RED, 0.8 * (1 - k * 0.5));
            $Lines.stroke(2);
            $Lines.circle(f.x, f.y, f.r * (0.6 + 0.4 * $Mathf.absin($Time.time, 4, 1)));
            $Fill.circle(f.x, f.y, 2.5 + $Mathf.absin($Time.time, 2, 1.5));
        }
        for(let i = 0; i < bombs.length; i++){
            let b = bombs[i], k = b.t / b.fall;
            $Draw.color($Color.darkGray);
            $Fill.circle(b.x, b.y, 2.4 * (1.4 - k * 0.6));
            $Draw.color(RED);
            $Fill.circle(b.x, b.y, 0.9);
        }
        if(bomberIcon != null){
            let ic = bomberIcon.fullIcon;
            for(let i = 0; i < jets.length; i++){
                let j = jets[i];
                if(j.wait > 0) continue;
                let ang = $Mathf.angle(j.dx, j.dy) - 90, w = ic.width * ic.scl() * 1.3, h = ic.height * ic.scl() * 1.3;
                $Draw.z($Layer.flyingUnit - 1);
                $Draw.color(0, 0, 0, 0.25);
                $Draw.rect(ic, j.x - 18, j.y - 18, w, h, ang);
                $Draw.z($Layer.flyingUnit + 2);
                $Draw.color();
                $Draw.rect(ic, j.x, j.y, w, h, ang);
                $Draw.color(AMB, 0.7);
                $Fill.circle(j.x - j.dx / j.sp * h * 0.45, j.y - j.dy / j.sp * h * 0.45, 2.2 + $Mathf.absin($Time.time, 1, 1));
            }
        }
        $Draw.reset();
    }
function $t2(){ try{ return $b2(); }catch(e){ Log.err("[Synapse] heli: " + e); } }
function $b2(){
        if(spec.size == 0 || !$Vars.state.isPlaying()) return;
        let dt = $Time.delta;
        // effects and jets advance every tick everywhere they exist
        for(let i = flares.length - 1; i >= 0; i--){ if((flares[i].t += dt) > flares[i].life) flares.splice(i, 1); }
        for(let i = jets.length - 1; i >= 0; i--){
            let j = jets[i];
            if(j.wait > 0){ j.wait -= dt; if(j.wait <= 0 && !$Vars.headless && !j.snd){ j.snd = true; $t3(j); } continue; }   // v14.50 sound
            j.x += j.dx * dt; j.y += j.dy * dt; j.along += j.sp * dt; j.life -= dt;
            while(j.drops > 0 && j.along >= j.next){
                bombs.push({x: j.x, y: j.y, t: 0, fall: 18, team: j.team, dmg: j.dmg, radius: j.radius});
                j.drops--; j.next += j.spacing;
            }
            if(j.life <= 0) jets.splice(i, 1);
        }
        for(let i = bombs.length - 1; i >= 0; i--){
            let b = bombs[i];
            if((b.t += dt) < b.fall) continue;
            bombs.splice(i, 1);
            $Fx.massiveExplosion.at(b.x, b.y);
            Effect.shake(2.5, 10, b.x, b.y);
            Sounds.explosionArtillery.at(b.x, b.y, $Mathf.random(0.9, 1.1), 0.6);
            if(!$Vars.net.client()) Damage.damage(b.team, b.x, b.y, b.radius, b.dmg, false, false, true);
        }
        // v9.9.1 spin-up: the last five tiers' miniguns wind up while they keep firing, up to spin.max times their
        // normal rate (it takes spin.time seconds of sustained fire), and run down over ~3 s when they stop.
        vis.of("heli", $f6, $c7(dt));
        if($Math.random() < 0.01){ for(let k in winding){ let un = Groups.unit.getByID(+k); if(un == null || un.dead){ delete winding[k]; delete boost[k]; } } }
        if($Vars.net.client()) return;
        // dives steer every tick
        vis.of("heli", $f8, $c9(dt));
        if((acc += dt) < 10) return;
        let step = acc; acc = 0;
        vis.of("heli", $f10, $c11(step));
        if($Math.random() < 0.01){ for(let k in st){ let un = Groups.unit.getByID(+k); if(un == null || un.dead) delete st[k]; } }
    }
function $t3(j){ try{ $b3(j); }catch(e){} }
function $b3(j){ $Vars.tree.loadSound("jet-flyover").at(j.x + j.dx * 40, j.y + j.dy * 40, $Mathf.random(0.9, 1.1), 1.2); }
function $f4(t){ return (spec.get(t) != null); }
function $c5(hcx, hcw, hcy, hch){ return u => {
            let s = spec.get(u.type);
            if(s == null || u.dead || $Math.abs(u.x - hcx) > hcw + u.hitSize * 2 || $Math.abs(u.y - hcy) > hch + u.hitSize * 2) return;
            let base = u.type.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit;
            let z = base + $Mathf.clamp(u.hitSize / 4000, 0, 0.01) + 0.03;
            let lift = $Mathf.clamp(u.elevation, 0.2, 1);
            let hot = st[u.id] != null && $Time.time - st[u.id].hit < 12;
            for(let i = 0; i < s.rotors.length; i++){
                let ro = s.rotors[i];
                if(ro.fan) continue;                                // v14.81: ducted fans are drawn by heli2.js
                at(u, ro.x, ro.y, rotorPos);
                let ang = ($Time.time * 21 * lift + u.id * 37) * (i % 2 == 0 ? 1 : -1);
                $Draw.z(z);
                $Draw.color(hot ? RED : DISC, (hot ? 0.22 : 0.12) * (ro.k ? 0.3 : 1));   // v14.49: a faint disc on the huge Apache rotor
                $Fill.circle(rotorPos.x, rotorPos.y, ro.r);
                // v14.50: blades are drawn as geometry (no texture), so they show on every machine
                let R = ro.r, nb = s.blades || 3;
                if(s.style == "saw"){
                    sawBlades(rotorPos.x, rotorPos.y, R, nb, ang * 1.4, 0.95);
                    sawBlades(rotorPos.x, rotorPos.y, R, nb, ang * 1.4 - 360 / nb / 2.6, 0.3);
                }else{
                    blades(rotorPos.x, rotorPos.y, R, nb, ang, 0.9, ro.k ? 0.055 : 0.085);
                    blades(rotorPos.x, rotorPos.y, R, nb, ang - 360 / nb / 2.6, 0.28, ro.k ? 0.055 : 0.085);
                }
                hub(rotorPos.x, rotorPos.y, R * (ro.k ? 0.5 : 1));
            }
            if(s.tail != null){
                at(u, s.tail.x, s.tail.y, rotorPos);
                $Draw.z(z);
                $Draw.color($Color.lightGray, 0.75);
                $Lines.stroke($Math.max(1, s.tail.r * 0.25));
                $Lines.lineAngleCenter(rotorPos.x, rotorPos.y, u.rotation, s.tail.r * 2 * $Math.abs($Mathf.sinDeg($Time.time * 47 + u.id)));
                $Draw.color(DISC, 0.15);
                $Fill.circle(rotorPos.x, rotorPos.y, s.tail.r * 0.7);
            }
            $Draw.color();
        }; }
function $f6(t){ return (spec.get(t) != null); }
function $c7(dt){ return u => {
            let s = spec.get(u.type);
            if(s == null || s.spin == null || u.dead) return;
            let firing = false;
            for(let i = 0; i < u.mounts.length; i++){ let m = u.mounts[i]; if(m.shoot && m.weapon.name.endsWith("-minigun") && m.warmup >= m.weapon.minWarmup) firing = true; }
            let w = winding[u.id] || 0;
            w = firing ? $Math.min(1, w + dt / (s.spin.time * 60)) : $Math.max(0, w - dt / 180);
            winding[u.id] = w;
            let f = 1 + (s.spin.max - 1) * $Math.pow(w, 1.6);
            if(f > 1.001) boost[u.id] = f; else delete boost[u.id];
            if(!firing || f <= 1.001 || $Vars.net.client()) return;
            for(let mi = 0; mi < u.mounts.length; mi++){
                let m = u.mounts[mi], wp = m.weapon;
                if(!m.shoot || !wp.name.endsWith("-minigun") || m.warmup < wp.minWarmup) continue;
                let a = (extraAcc.get(m) || 0) + (f - 1) * dt / $Math.max(1, wp.reload);
                let n = $Math.floor(a);
                extraAcc.put(m, a - n);
                if(n <= 0) continue;
                let rot = u.rotation - 90, wr = rot + (wp.rotate ? m.rotation : wp.baseRotation);
                let mx = u.x + $Angles.trnsx(rot, wp.x, wp.y), my = u.y + $Angles.trnsy(rot, wp.x, wp.y);
                let bx = mx + $Angles.trnsx(wr, wp.shootX, wp.shootY), by = my + $Angles.trnsy(wr, wp.shootX, wp.shootY);
                for(let i = 0; i < n; i++){
                    wp.bullet.create(u, u.team, bx, by, wr + 90 + $Mathf.range(wp.inaccuracy + 2 * f), -1, 1 + $Mathf.range(wp.velocityRnd), 1, null);
                }
                m.heat = 1;
                if($Mathf.chance(0.25)) wp.bullet.shootEffect.at(bx, by, wr + 90, wp.bullet.hitColor);
                if($Mathf.chance(0.08)) $Fx.casing1.at(mx, my, wr + 90);
            }
        }; }
function $f8(t){ return (spec.get(t) != null); }
function $c9(dt){ return u => {
            let s = spec.get(u.type);
            if(s == null || u.dead) return;
            let m = st[u.id];
            if(m == null || m.dive <= 0) return;
            m.dive -= dt;
            let t = m.tgt;
            if(t == null || t.dead || !t.isValid() || u.health < u.maxHealth * 0.35){ m.dive = 0; return; }
            let d = u.dst(t);
            if(d > 3) u.vel.set(t.x - u.x, t.y - u.y).setLength($Math.min(u.speed() * 1.35, d * 0.2));
            u.lookAt(t);
        }; }
function $f10(t){ return (spec.get(t) != null); }
function $c11(step){ return u => {
            let s = spec.get(u.type);
            if(s == null || u.dead || !u.isFlying()) return;
            let m = S(u);
            bladeHits(u, s, step);
            m.cd -= step;
            if(m.dive <= 0 && m.cd <= 0 && !u.isPlayer() && u.health > u.maxHealth * 0.45){
                let reach = s.rotors[0].r * 4 + 120;
                let t = $Units.closestEnemy(u.team, u.x, u.y, reach, $f12);
                if(t != null){ m.tgt = t; m.dive = 150; m.cd = 420 + $Math.random() * 240; } else m.cd = 60;
            }
            if(s.strike != null){
                m.air -= step;
                if(m.air <= 0){
                    let t = $Units.closestTarget(u.team, u.x, u.y, s.strike.range, $f13, $f14);
                    if(t != null){ airstrike(u, s, t); m.air = s.strike.every * 60 * (0.85 + $Math.random() * 0.3); } else m.air = 90;
                }
            }
        }; }
function $f12(e){ return (!e.dead); }
function $f13(e){ return (!e.dead && !e.isFlying()); }
function $f14(b){ return (true); }
