const $EventType = EventType, $Vars = Vars, $Color = Color, $Layer = Layer, $Mathf = Mathf, $Time = Time, $Math = Math, $Angles = Angles, $Fx = Fx, $Draw = Draw, $Lines = Lines, $Fill = Fill, $Tmp = Tmp;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.79: breakable armour on the tank line (gen_v189).
//  * Juggernaut / Colossus / Warden / Tyrant: every ShieldArcAbility arc is drawn as an armour piece
//    (<unit>-plate-<k>, made for that arc's radius and angle). An arc beaten to 0 breaks off (plates fly, a blast) and
//    comes back with a shockwave when the ability has regrown it.
//  * Tyrant: its shield arc swings toward the nearest enemy on a mechanical arm (drawn from a shoulder on the hull) and,
//    when an enemy is close, bashes - the shield lunges out, hurting and throwing back what it hits.
//  * Tyrant chainguns sit on mechanical arms: an arm is drawn from a shoulder on the hull to each armgun mount, the
//    elbow bending with the gun's aim.
(function(){
let thera = null; try{ thera = require("theraphos"); }catch(e){}
const CROP = require("armor-crop-data");
// v14.80: plates sit flush on the front, back and sides; armour also blocks lasers; Goliath charge cannon; Titanus
// flamer spin-up; arms move smoothly and the Tyrant's shield hangs on a strutted bracket.
const TYPES = {}, REG = {}, S = {};
const reg = n => REG[n] || (REG[n] = Core.atlas.find("synapse-" + n));
let TY = null, GO = null, TI = null;
Events.on($EventType.ContentInitEvent, () => {
    ["juggernaut", "colossus", "warden", "tyrant", "goliath", "titanus", "armageddon", "halberd", "bowhead", "kraken"].forEach($f6);
    require("culmination-data").forEach($f7);       // v18.3: plates on the Culmination's segments
    TY = $Vars.content.unit("synapse-tyrant"); GO = $Vars.content.unit("synapse-goliath"); TI = $Vars.content.unit("synapse-titanus");
    initGoliath();
});
const GREY = $Color.valueOf("8a8a96"), C_L = $Color.valueOf("b0b9c0"), C_M = $Color.valueOf("989aa4"), C_D = $Color.valueOf("6e7080"), C_O = $Color.valueOf("3f414c");
function bodyZ(u){ if(u.type.flying) return (u.type.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit) + 0.009; return u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01); }
function arcs(u){ let out = []; for(let i = 0; i < u.abilities.length; i++) if(u.abilities[i] instanceof ShieldArcAbility) out.push(u.abilities[i]); return out; }

// ---- Tyrant shield: aim and bash
const BASH_T = 20, BASH_CD = 80, BASH_OUT = 26;
function tyrant(u, s, ab){
    if(s.base == null) s.base = ab.radius;
    if((s.ln = (s.ln || 0) - $Time.delta) <= 0){ s.ln = 8; s.near = Units.closestTarget(u.team, u.x, u.y, $Math.max(u.type.maxRange, 120) + u.hitSize / 2 + 16, boolf($f8), boolf($f9)); }
    let t = s.near != null && !s.near.dead && s.near.isAdded() ? s.near : null;
    let want = t != null ? $Angles.angle(u.x, u.y, t.x, t.y) - u.rotation : 0;
    ab.angleOffset = $Angles.moveToward(ab.angleOffset, want, 3.2 * $Time.delta);
    s.cd = (s.cd || 0) - $Time.delta;
    if(s.bash > 0){
        s.bash -= $Time.delta;
        let p = 1 - s.bash / BASH_T;
        ab.radius = s.base + BASH_OUT * $Mathf.slope(p);
        if(!s.hit && p >= 0.5){
            s.hit = true;
            let a = u.rotation + ab.angleOffset, x = u.x + $Angles.trnsx(a, ab.radius), y = u.y + $Angles.trnsy(a, ab.radius);
            Units.nearbyEnemies(u.team, x - 46, y - 46, 92, 92, $c10(x, y, a));
            Damage.damage(u.team, x, y, 40, 2500, false, false, true);
            $Fx.bigShockwave.at(x, y); Effect.shake(5, 12, x, y);
            if(!$Vars.headless) Sounds.explosion.at(x, y, 0.7, 0.9);
        }
    }else{
        ab.radius = s.base;
        if(t != null && s.cd <= 0 && ab.data > 0 && u.within(t, s.base + 40 + (t.hitSize || 8) / 2)){
            let ang = $Angles.angle(u.x, u.y, t.x, t.y);
            if($Angles.within(ang, u.rotation + ab.angleOffset, 30)){ s.bash = BASH_T; s.cd = BASH_CD; s.hit = false; }
        }
    }
}

function update(u){
    let s = S[u.id] || (S[u.id] = {d: []});
    let list = arcs(u);
    if(u.type == TY && list.length > 0) tyrant(u, s, list[0]);
    if(u.type == GO) goliathUpdate(u, s);
    if(u.type == TI) titanusUpdate(u, s);
    for(let k = 0; k < list.length; k++){
        let ab = list[k], a = u.rotation + ab.angleOffset, x = u.x + $Angles.trnsx(a, ab.radius), y = u.y + $Angles.trnsy(a, ab.radius);
        let was = s.d[k];
        if(was != null && was > 0 && ab.data <= 0){
            if(thera != null) thera.spawnPlates(u, x, y, $Math.min(10, 3 + $Math.round(ab.angle / 20)));
            $Fx.blastExplosion.at(x, y); $Fx.breakProp.at(x, y, 0, $Color.valueOf("989aa4"));
            if(!$Vars.headless) Sounds.explosion.at(x, y, 1.2, 0.6);
        }else if(was != null && was <= 0 && ab.data > 0){
            $Fx.spawnShockwave.at(x, y, 30);
        }
        s.d[k] = ab.data;
    }
}

// a two-segment arm from (sx, sy) to (ex, ey), bending to side `bend`
function arm(sx, sy, ex, ey, w, bend, z){
    let d = $Mathf.dst(sx, sy, ex, ey), a = $Angles.angle(sx, sy, ex, ey);
    let L = d * 0.56, h = $Math.sqrt($Math.max(0, L * L - d * d / 4));
    let mx = (sx + ex) / 2 + $Angles.trnsx(a + 90 * bend, h), my = (sy + ey) / 2 + $Angles.trnsy(a + 90 * bend, h);
    $Draw.z(z);
    [[sx, sy, mx, my], [mx, my, ex, ey]].forEach($c11(w));
    [[sx, sy, w * 0.9], [mx, my, w * 0.75]].forEach($f12);
    $Draw.color();
}

function draw(u){
    let n = TYPES[u.type.id]; if(n == null) return;
    let list = arcs(u), z = bodyZ(u);
    if(u.type == TY){
        // chaingun arms
        for(let i = 0; i < u.mounts.length; i++){
            let m = u.mounts[i], w = m.weapon;
            if(!w.name.endsWith("tyrant-armgun")) continue;
            let ex = u.x + $Angles.trnsx(u.rotation - 90, w.x, w.y), ey = u.y + $Angles.trnsy(u.rotation - 90, w.x, w.y);
            let lx = w.x * 0.35, ly = w.y * 0.35 + (w.x == 0 ? 0 : 6);
            let sx = u.x + $Angles.trnsx(u.rotation - 90, lx, ly), sy = u.y + $Angles.trnsy(u.rotation - 90, lx, ly);
            let bend = w.x < 0 ? -1 : 1;      // v14.80: a fixed elbow side (it used to flip with the aim)
            arm(sx, sy, ex, ey, 4.5, bend, z + 0.001);
        }
        // the shield arm (v14.80: one fixed shoulder, a fixed elbow side, and a bracket with two struts on the shield)
        if(list.length > 0){
            let ab = list[0], a = u.rotation + ab.angleOffset;
            let sx = u.x + $Angles.trnsx(u.rotation - 90, 20, 22), sy = u.y + $Angles.trnsy(u.rotation - 90, 20, 22);
            let r = ab.radius - 14, ex = u.x + $Angles.trnsx(a, r), ey = u.y + $Angles.trnsy(a, r);
            arm(sx, sy, ex, ey, 7, -1, z + 0.0012);
            if(ab.data > 0){
                let rr = ab.radius - 3, half = ab.angle * 0.22;
                $Draw.z(z + 0.0028);
                for(let side = -1; side <= 1; side += 2){
                    let px = u.x + $Angles.trnsx(a + side * half, rr), py = u.y + $Angles.trnsy(a + side * half, rr);
                    $Lines.stroke(5, C_O); $Lines.line(ex, ey, px, py); $Lines.stroke(3, C_D); $Lines.line(ex, ey, px, py);
                    $Lines.stroke(1.2, C_L); $Lines.line(ex, ey, px, py);
                    $Draw.color(C_O); $Fill.square(px, py, 3.2, a); $Draw.color(C_M); $Fill.square(px, py, 2.2, a); $Draw.color();
                }
                let cx2 = u.x + $Angles.trnsx(a, rr), cy2 = u.y + $Angles.trnsy(a, rr);
                $Lines.stroke(5, C_O); $Lines.line(ex, ey, cx2, cy2); $Lines.stroke(3, C_M); $Lines.line(ex, ey, cx2, cy2);
                $Draw.color(C_O); $Fill.circle(ex, ey, 6); $Draw.color(C_M); $Fill.circle(ex, ey, 4.6); $Draw.color(C_L); $Fill.circle(ex - 1, ey + 1, 1.8); $Draw.color();
            }
        }
    }
    if(u.type == GO) goliathDraw(u);
    for(let k = 0; k < list.length; k++){
        let ab = list[k];
        if(ab.data <= 0) continue;
        let f = $Mathf.clamp(ab.data / ab.max);
        // v14.82: autoarmor overlays - a full-size image of this segment, drawn on the unit itself
        let ov = reg(n + "-armor-" + k);
        if(ov.found()){
            $Draw.z(z + 0.003);
            $Draw.color($Tmp.c1.set($Color.white).lerp(GREY, (1 - f) * 0.5));
            let co = CROP[n + "-armor-" + k];         // v14.89: overlays are cropped to their content (tools/cropoverlays.py)
            let ox = co ? $Angles.trnsx(u.rotation - 90, co[0], co[1]) : 0, oy = co ? $Angles.trnsy(u.rotation - 90, co[0], co[1]) : 0;
            $Draw.rect(ov, u.x + ox, u.y + oy, ov.width * ov.scl(), ov.height * ov.scl(), u.rotation - 90);
            $Draw.color();
            continue;
        }
        let r = reg(n + "-plate-" + k); if(!r.found()) continue;
        let a = u.rotation + ab.angleOffset, x = u.x + $Angles.trnsx(a, ab.radius), y = u.y + $Angles.trnsy(a, ab.radius);
        $Draw.z(z + 0.003);
        $Draw.color($Tmp.c1.set($Color.white).lerp(GREY, (1 - f) * 0.5));
        $Draw.rect(r, x, y, r.width * r.scl(), r.height * r.scl(), a - 90);
        $Draw.color();
    }
}


// ---- Goliath: a charge cannon (v14.80). The weapon never fires on its own (its reload is held); while the unit wants to
// fire it charges up to CH ticks; full charge fires the full shot, letting go early (or losing the target) fires at the
// charge reached (>= 15%): damage x charge, range x (0.35 + 0.65 charge). Five pre-made bullet copies carry the splash.
const CH = 300, TIERS = [0.2, 0.4, 0.6, 0.8, 1.0];
let gW = -1, gB = [];
function initGoliath(){
    if(GO == null) return;
    for(let i = 0; i < GO.weapons.size; i++) if(GO.weapons.get(i).name.endsWith("goliath-cannon")) gW = i;
    if(gW < 0) return;
    let bt = GO.weapons.get(gW).bullet;
    gB = TIERS.map($c13(bt));
}
function goliathFire(u, m, w, c){
    let f = TIERS.find($c14(c)) || 1;
    let bt = gB[TIERS.indexOf(f)] || w.bullet;
    let wr = u.rotation - 90 + m.rotation, mx = u.x + $Angles.trnsx(u.rotation - 90, w.x, w.y), my = u.y + $Angles.trnsy(u.rotation - 90, w.x, w.y);
    let bx = mx + $Angles.trnsx(wr, w.shootX, w.shootY), by = my + $Angles.trnsy(wr, w.shootX, w.shootY);
    bt.create(u, u.team, bx, by, wr + 90, w.bullet.damage * c, 1, 0.35 + 0.65 * c, null);
    m.recoil = 1; m.heat = 1;
    Effect.shake(w.shake * c, w.shake * c, bx, by);
    bt.shootEffect.at(bx, by, wr + 90); bt.smokeEffect.at(bx, by, wr + 90);
    $t1(w, bx, by, c);
}
function goliathUpdate(u, s){
    if(gW < 0 || gW >= u.mounts.length) return;
    let m = u.mounts[gW], w = m.weapon;
    m.reload = w.reload;                        // the engine never fires it
    if(s.cool > 0){ s.cool -= $Time.delta; s.c = 0; return; }
    let want = m.shoot && u.canShoot();
    if(want){
        // v14.83: goliath-charge is rail-charge stretched to the full 5 s charge; cut short if it fires early
        if((s.c || 0) == 0 && !$Vars.headless){ $t2(s, u); }
        s.c = $Math.min(1, (s.c || 0) + $Time.delta / CH);
        if(s.c >= 1 && !$Vars.net.client()){ goliathFire(u, m, w, 1); s.c = 0; s.cool = 30; }
    }else if((s.c || 0) > 0){
        if(s.snd != null && s.snd >= 0){ $t3(s); s.snd = null; }
        if(s.c >= 0.15 && !$Vars.net.client()) goliathFire(u, m, w, s.c);
        s.c = 0; s.cool = 20;
    }
}
const MC = $Color.valueOf("ffa665"), MW = $Color.valueOf("fff6d8");
function goliathDraw(u){
    let s = S[u.id]; if(s == null || gW < 0 || gW >= u.mounts.length) return;
    let c = s.c || 0, m = u.mounts[gW], w = m.weapon;
    let mx = u.x + $Angles.trnsx(u.rotation - 90, w.x, w.y), my = u.y + $Angles.trnsy(u.rotation - 90, w.x, w.y);
    let wr = u.rotation - 90 + m.rotation;
    $Draw.z($Layer.effect);
    // the charge meter: a ring of 20 segments round the gun that fill as it charges
    let R = 30, n = 20;
    for(let i = 0; i < n; i++){
        let a0 = wr + 90 + 180 - i * 18 - 7, lit = i < $Math.floor(c * n + 0.0001);
        if(lit) $Tmp.c1.set(MC).lerp(MW, i / n); else { $Tmp.c1.set(C_O); $Tmp.c1.a = 0.55; }
        $Draw.color($Tmp.c1);
        $Lines.stroke(lit ? 3 : 2);
        $Lines.arc(mx, my, R, 14 / 360, a0 - 7);
    }
    if(c > 0){
        let bx = mx + $Angles.trnsx(wr, w.shootX, w.shootY), by = my + $Angles.trnsy(wr, w.shootX, w.shootY);
        $Draw.color(MC, MW, c); $Draw.alpha(0.35 + 0.5 * c);
        $Fill.circle(bx, by, 3 + 9 * c + $Mathf.absin($Time.time, 3, 1.5 * c));
        $Draw.color($Color.white); $Draw.alpha(0.6 * c); $Fill.circle(bx, by, 2 + 4 * c);
        Drawf.light(bx, by, 60 * c + 20, MC, 0.8);
    }
    $Draw.reset();
}

// ---- Titanus: the flamethrower fires faster the longer it burns (x1 -> x3.5 over 4 s of fire; back down in 2 s)
function titanusUpdate(u, s){
    for(let i = 0; i < u.mounts.length; i++){
        let m = u.mounts[i]; if(!m.weapon.name.endsWith("titanus-flamer")) continue;
        let firing = m.shoot && u.canShoot();
        s.spin = $Mathf.clamp((s.spin || 1) + (firing ? 2.5 / 240 : -2.5 / 120) * $Time.delta, 1, 3.5);
        if(firing && m.reload > 0) m.reload = $Math.max(0, m.reload - (s.spin - 1) * $Time.delta);
    }
}

// ---- armour also stops lasers (v14.80): a laser / rail / continuous hit whose source lies behind an intact plate is
// taken by the plate instead of the hull
let kit = require("kit");
function laserish(bt){ return bt instanceof LaserBulletType || bt instanceof ContinuousBulletType || bt instanceof RailBulletType || bt instanceof PointLaserBulletType || bt instanceof LightningBulletType || !bt.absorbable; }
let armoured = new ObjectSet();
Events.on($EventType.ContentInitEvent, () => { for(let id in TYPES) armoured.add($Vars.content.unit(parseInt(id))); });
kit.onDamageF("tankarmor-laser", {units: armoured}, (e, b, u) => {
    if(b == null || !laserish(b.type) || b.team == u.team) return;
    let o = b.owner != null && b.owner.x != null ? b.owner : b;
    let ang = $Angles.angle(u.x, u.y, o.x, o.y), best = null;
    for(let i = 0; i < u.abilities.length; i++){
        let ab = u.abilities[i];
        if(!(ab instanceof ShieldArcAbility) || ab.data <= 0) continue;
        if($Angles.within(ang, u.rotation + ab.angleOffset, ab.angle / 2) && (best == null || ab.radius > best.radius)) best = ab;
    }
    if(best == null) return;
    let dmg = b.damage / $Math.max(0.0001, u.healthMultiplier);
    u.health = $Math.min(u.maxHealth, u.health + dmg);
    best.data -= b.damage;
    if(best.data <= 0) best.data = -best.cooldown * best.regen;
});
Events.run(Trigger.update, () => {
    return $t4();
});
Events.run(Trigger.draw, () => {
    $t5();
});
Events.on($EventType.UnitDestroyEvent, e => { if(e.unit != null) delete S[e.unit.id]; });
module.exports = {S: S};
function $t1(w, bx, by, c){ try{ $b1(w, bx, by, c); }catch(e){} }
function $b1(w, bx, by, c){ kit.big(w.shootSound, 2200).at(bx, by, 1.3 - 0.3 * c, 0.6 + 0.6 * c); }
function $t2(s, u){ try{ $b2(s, u); }catch(e){} }
function $b2(s, u){ s.snd = kit.big("goliath-charge", 1800).at(u.x, u.y, 1, 1); }
function $t3(s){ try{ $b3(s); }catch(e){ try{ kit.sound("goliath-charge").stop(); }catch(e2){} } }
function $b3(s){ Core.audio.stop(s.snd); }
function $t4(){ try{ return $b4(); }catch(e){ Log.err("[Synapse] tankarmor: " + e); } }
function $b4(){
        if($Vars.state.isPaused()) return;
        vis.of("tankarmor", $f15, $f16);
    }
function $t5(){ try{ $b5(); }catch(e){ Log.err("[Synapse] tankarmor draw: " + e); } }
function $b5(){
        vis.eachOf("tankarmor", $f17, $f18);
    }
function $f6(n){ let t = $Vars.content.unit("synapse-" + n); if(t != null) TYPES[t.id] = n; }
function $f7(e){ let t = $Vars.content.unit("synapse-" + e.name); if(t != null && e.art != "culmination-tail") TYPES[t.id] = e.art; }
function $f8(e){ return (!e.dead && e.isGrounded()); }
function $f9(b){ return (false); }
function $c10(x, y, a){ return e => {
                if(e.dead || !e.within(x, y, 46 + e.hitSize / 2)) return;
                e.damage(4000 + e.maxHealth * 0.01);
                e.impulse($Tmp.v1.trns(a, 900 * $Math.max(1, e.mass() / 400)));
            }; }
function $c11(w){ return sg => {
        $Lines.stroke(w + 2, C_O); $Lines.line(sg[0], sg[1], sg[2], sg[3]);
        $Lines.stroke(w, C_D); $Lines.line(sg[0], sg[1], sg[2], sg[3]);
        $Lines.stroke(w * 0.45, C_L); $Lines.line(sg[0], sg[1], sg[2], sg[3]);
    }; }
function $f12(j){ $Draw.color(C_O); $Fill.circle(j[0], j[1], j[2] + 1); $Draw.color(C_M); $Fill.circle(j[0], j[1], j[2]); $Draw.color(C_L); $Fill.circle(j[0] - j[2] * 0.25, j[1] + j[2] * 0.25, j[2] * 0.4); }
function $c13(bt){ return f => { if(f >= 1) return bt; let c = bt.copy(); c.splashDamage = bt.splashDamage * f; c.splashDamageRadius = bt.splashDamageRadius * (0.5 + 0.5 * f); c.hitShake = bt.hitShake * f; c.despawnShake = bt.despawnShake * f; return c; }; }
function $c14(c){ return t => t >= c - 0.001; }
function $f15(t){ return (TYPES[t.id] != null); }
function $f16(u){ if(!u.dead && TYPES[u.type.id] != null) update(u); }
function $f17(t){ return (TYPES[t.id] != null); }
function $f18(u){ if(!u.dead && TYPES[u.type.id] != null && !u.inFogTo($Vars.player.team())) draw(u); }
})();
