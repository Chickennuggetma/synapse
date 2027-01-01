// v22.0: a signature for each of the mod's own unit lines. All numbers scale with the unit's own health, so every tier keeps up.
//   Dab line (Balm..Elysium)       Open Jaws: shots that fly into the mouth are swallowed; they feed a ball of light between the jaws,
//                                  and a full ball blooms into a wave that heals units and blocks.
//   Tanks (Halberd..Armageddon)    Payback: hits on the front plates are stored; once charged, the plates throw them back as a fan of slag.
//   Hovers (Skiff..Hurricane)      Slipstream: at speed they push a bow wave and leave a wake that carries allied hovers along, and
//                                  they ram: whatever they hit at speed is hurt and thrown aside (Skiff, Corsair & Co. keep their own way of it).
//   Helicopters (Merlin..Simurgh)  Decoy Flares: homing shots and missiles turn after the flares; Rotor Wash slows small ground units below.
//   Motes (Wisp..Pandemic)         Hatching: an enemy that dies near them bursts into Sporelings.
//   Fire warriors (Ember..Vulcan)  Kindled: fighting close up heats them; at full heat a ring of embers burns whatever is near. Water puts it out.
const $Color = Color, $Vars = Vars, $Units = Units, $Angles = Angles, $Effect = Effect, $Draw = Draw, $Fill = Fill, $Lines = Lines, $Math = Math, $EventType = EventType, $Groups = Groups, $Fx = Fx, $Sounds = Sounds, $Mathf = Mathf, $StatusEffects = StatusEffects, $Time = Time, $Layer = Layer, $Log = Log;
const vis = require("vis"), kit = require("kit"), war = require("sparwar"), P = "synapse-";
const LINES = {
    dab: "salve balm tonic remedy buttress panacea aegis sanctum haven elysium",
    tank: "pike halberd ironclad juggernaut colossus warden tyrant goliath titanus armageddon",
    hover: "skiff cutter corsair marauder reaver scourge ravager devastator annihilator hurricane",
    heli: "kestrel merlin harrier goshawk peregrine gyrfalcon condor lammergeier roc simurgh",
    mote: "mote wisp haze miasma pall blight pestis plague contagion pandemic",
    forge: "cinder ember scoria clinker smelter furnace crucible foundry caldera vulcan"};
const c = h => $Color.valueOf(h), GREEN = c("84f491"), PALEG = c("d8ffe0"), HOT = c("ff9a45"), PALEH = c("ffe0a8"), BLUE = c("8fc4ff"), SPORE = c("9cec52"), FLARE = c("ffd37f");
let info = {}, tanks = new ObjectSet(), S = {}, wakes = [], flares = [], shard = null, baby = null, tick = 0, v = new Vec2(), COUNT = {bloom: 0, payback: 0, ram: 0, decoy: 0, hatch: 0, kindle: 0};
// how hard a ram hits, times the speed at the hit (the Skiff, Corsair, Reaver and Ravager have rams and dashes of their own)
const RAM = {cutter: 16, marauder: 55, scourge: 240, devastator: 700, annihilator: 1200, hurricane: 1900};
const server = () => !$Vars.net.client(), foe = (o, t) => o.team != t && !o.dead && !war.isProtected(o);
const near = (team, x, y, r, f) => $Units.nearbyEnemies(team, x, y, r, cons($c5(team, f)));
const st = u => S[u.id] || (S[u.id] = {q: 0, cd: 0, heat: 0, on: 0, ram: {}});
const loc = (u, x, y) => v.set(u.x + $Angles.trnsx(u.rotation - 90, x, y), u.y + $Angles.trnsy(u.rotation - 90, x, y));

const bloomFx = new $Effect(46, 1200, cons(e => {
    let r = e.rotation * e.finpow();
    $Draw.color(GREEN, e.fout() * 0.16); $Fill.poly(e.x, e.y, 8, r, 22.5);
    $Draw.color(PALEG, GREEN, e.fin()); $Lines.stroke(e.fout() * (2 + e.rotation * 0.012)); $Lines.poly(e.x, e.y, 8, r, 22.5);
    for(let i = 0; i < 8; i++){ let a = i * 45 + 22.5; Drawf.tri(e.x + $Angles.trnsx(a, r), e.y + $Angles.trnsy(a, r), e.rotation * 0.08 * e.fout(), e.rotation * 0.22 * e.fout(), a + 180); }
    $Draw.reset();
})), fanFx = new $Effect(22, 500, cons(e => {
    $Draw.color(PALEH, HOT, e.fin()); for(let i = -2; i <= 2; i++) Drawf.tri(e.x, e.y, e.data * 0.12 * e.fout(), e.data * (0.7 - $Math.abs(i) * 0.13) * (0.4 + e.finpow() * 0.6), e.rotation + i * 14);
    $Draw.reset();
})), kindleFx = new $Effect(40, 800, cons(e => {
    $Draw.color(PALEH, HOT, e.fin()); $Lines.stroke(e.fout() * 5); $Lines.circle(e.x, e.y, e.rotation * e.finpow());
    $Angles.randLenVectors(e.id, 26, e.rotation * e.finpow() * 1.1, new Floatc2({get: $c6(e)})); $Draw.reset();
}));

Events.on($EventType.ContentInitEvent, () => {
    $t1();
});
Events.on($EventType.WorldLoadEvent, () => { S = {}; wakes = []; flares = []; });

// ------------------------------------------------------------------------------------------------ Dab: Open Jaws
function mouth(u){ let t = info[u.type.id].t; return loc(u, 0, u.hitSize * (0.46 - $Math.max(0, t - 7) * 0.06)); }
function dab(u, s, t){
    if(t < 1) return;
    let r = u.hitSize * 0.42 + 5, cap = u.maxHealth * 0.09, left = 1 + $Math.floor(t / 2); mouth(u); let mx = v.x, my = v.y;
    s.cd -= 4;
    if(s.cd <= 0) $Groups.bullet.intersect(mx - r, my - r, r * 2, r * 2, cons(b => {
        if(left <= 0 || b.team == u.team || !b.type.absorbable || !b.within(mx, my, r)) return;
        left--; s.q = $Math.min(1, s.q + ($Math.max(b.damage, b.type.splashDamage) + 2) / cap); $Fx.absorb.at(b.x, b.y); b.absorb();
    }));
    s.q = $Math.min(1, s.q + 4 / 2400);                      // fills by itself too, in 40 seconds
    if(s.q < 1) return;
    let R = 60 + t * 20 + u.hitSize, hurt = false;
    $Units.nearby(u.team, mx, my, R, cons(o => { if(o.health < o.maxHealth * 0.97) hurt = true; }));
    if(!hurt) hurt = $Vars.indexer.findTile(u.team, mx, my, R, boolf($f7)) != null;
    if(!hurt) return;
    s.q = 0; s.cd = 90; COUNT.bloom++;
    $Units.nearby(u.team, mx, my, R, cons($c8(u)));
    $Vars.indexer.eachBlock(u.team, mx, my, R, boolf($f9), cons($c10(t)));
    bloomFx.at(mx, my, R); $Sounds.healWave.at(mx, my, 1.3 - t * 0.06, 0.8);
}
// ------------------------------------------------------------------------------------------------ tanks: Payback
kit.onDamageF("signature", {units: tanks}, (e, b, u) => {
    if(!$Angles.within(u.rotation, b.rotation() + 180, 70)) return;
    let s = st(u); s.q = $Math.min(1, s.q + $Math.max(b.damage, b.type.splashDamage * 0.5) / (u.maxHealth * 0.12));
});
function tank(u, s, t){
    if(t < 1) return;
    let sum = 0, ab = u.abilities; for(let i = 0; i < ab.length; i++) if(ab[i] instanceof ShieldArcAbility && $Angles.within(0, ab[i].angleOffset, 60)) sum += $Math.max(0, ab[i].data);
    if(s.arc != null && sum < s.arc) s.q = $Math.min(1, s.q + (s.arc - sum) / (u.maxHealth * 0.12));      // what the loose front plates caught counts too
    s.arc = sum;
    if(s.q < 1 || !server()) return;
    let R = u.hitSize + 90 + t * 14, tg = $Units.closestTarget(u.team, u.x, u.y, R, boolf($c11(u)), boolf($c12(u)));
    if(tg == null) return;
    s.q = 0; COUNT.payback++;
    let n = 5 + $Math.floor(t / 2) * 2, a0 = u.angleTo(tg), x = u.x + $Angles.trnsx(u.rotation, u.hitSize * 0.45), y = u.y + $Angles.trnsy(u.rotation, u.hitSize * 0.45), dmg = u.maxHealth * 0.045 / n;
    for(let i = 0; i < n; i++){ let a = a0 + (i - (n - 1) / 2) * (46 / n), b = shard.create(u, u.team, x + $Angles.trnsx(a + 90, (i - (n - 1) / 2) * u.hitSize / n * 0.7), y + $Angles.trnsy(a + 90, (i - (n - 1) / 2) * u.hitSize / n * 0.7), a, dmg, 1, R / 238, null); }
    Call.effect(fanFx, x, y, a0, $Color.white, new java.lang.Float(u.hitSize * 1.2)); $Sounds.explosion.at(x, y, 1.4 - t * 0.06, 0.7); u.vel.add($Angles.trnsx(a0, -0.6), $Angles.trnsy(a0, -0.6));
}
// ------------------------------------------------------------------------------------------------ hovers: Slipstream and ramming
function hover(u, s, t, n){
    let sp = u.vel.len(), fast = sp > u.type.speed * 0.6;
    s.on = $Mathf.approach(s.on, fast ? 1 : 0, 0.2);
    if(!fast) return;
    if(tick % 12 < 4) wakes.push({x: u.x - $Angles.trnsx(u.vel.angle(), u.hitSize * 0.7), y: u.y - $Angles.trnsy(u.vel.angle(), u.hitSize * 0.7), a: u.vel.angle(), r: u.hitSize * 0.75, team: u.team, id: u.id, t: 0});
    for(let i = 0; i < wakes.length; i++){ let w = wakes[i]; if(w.id != u.id && w.team == u.team && u.within(w.x, w.y, w.r + 8) && $Angles.within(w.a, u.vel.angle(), 50)){ u.apply($StatusEffects.fast, 20); break; } }
    let k = RAM[n]; if(k == null || !server()) return;
    let R = u.hitSize * 0.62 + 5, dm = u.damageMultiplier, now = tick;
    near(u.team, u.x, u.y, R + 60, $c13(u, R, s, now, k, sp, dm, t));
}
// ------------------------------------------------------------------------------------------------ helicopters: Decoy Flares and Rotor Wash
function heli(u, s, t){
    if(tick % 20 < 4 && u.isFlying()) near(u.team, u.x, u.y, u.hitSize * 0.9 + 10, $c14(u));
    s.cd -= 4; if(t < 1 || s.cd > 0) return;
    let R = u.hitSize + 70, hit = [], max = 3 + t;
    $Groups.bullet.intersect(u.x - R, u.y - R, R * 2, R * 2, cons($c15(hit, max, u, R)));
    near(u.team, u.x, u.y, R, $c16(hit, max));
    if(hit.length == 0) return;
    s.cd = 480 - t * 20; COUNT.decoy += hit.length;
    let n = 6 + t;
    for(let i = 0; i < n; i++){ let a = u.rotation + 180 + (i - (n - 1) / 2) * (200 / n), q = 2.2 + $Math.random() + u.hitSize * 0.012; flares.push({x: u.x, y: u.y, vx: $Angles.trnsx(a, q), vy: $Angles.trnsy(a, q), t: 0, life: 70 + $Math.random() * 25, r: 1.6 + t * 0.25, tr: [], h: []}); }
    hit.forEach($c17(n)); $Sounds.shootFlame.at(u.x, u.y, 1.5, 0.6);
}
// ------------------------------------------------------------------------------------------------ fire warriors: Kindled
function forge(u, s, t){
    if(t < 1) return;
    if(u.hasEffect($StatusEffects.wet) || u.hasEffect($StatusEffects.freezing)){ s.heat = 0; s.on = 0; return; }
    let R = u.hitSize * 0.9 + 30;
    if(s.on > 0){
        s.on -= 4;
        if(tick % 16 < 4){
            near(u.team, u.x, u.y, R, $c18(u));
            if(server()) $Vars.indexer.allBuildings(u.x, u.y, R, cons($c19(u)));
        }
        if(s.on <= 0) s.heat = 0;
        return;
    }
    let close = false; near(u.team, u.x, u.y, R + 20, e => { close = true; });
    s.heat = $Mathf.clamp(s.heat + (close ? 4 / 420 : -4 / 700), 0, 1);
    if(s.heat >= 1){ s.on = 360; COUNT.kindle++; u.apply($StatusEffects.overdrive, 360); kindleFx.at(u.x, u.y, R * 1.4); $Sounds.shootFlame.at(u.x, u.y, 0.6, 1); }
}
// ------------------------------------------------------------------------------------------------ Motes: Hatching
Events.on($EventType.UnitDestroyEvent, e => {
    let u = e.unit; if(u != null) delete S[u.id];
    return $t2(u);
});

const RUN = {dab: dab, tank: tank, hover: hover, heli: heli, forge: forge};
let types = null, acc = 0;
function list(){ if(types == null){ types = []; for(let k in info) if(RUN[info[k].g] != null) types.push(info[k].ty); } return types; }
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    return $t3();
});

// ------------------------------------------------------------------------------------------------ drawing
const DRAW = {
    dab(u, s, t){
        if(t < 1 || s.q < 0.08) return; mouth(u); let r = u.hitSize * (0.05 + (0.13 - $Math.max(0, t - 6) * 0.015) * s.q) + $Mathf.absin($Time.time, 5, 0.6 + t * 0.12), x = v.x, y = v.y, a = $Time.time * 1.5;
        $Draw.color(GREEN, 0.25); $Fill.circle(x, y, r * 1.7); $Draw.color(GREEN); $Fill.circle(x, y, r); $Draw.color(PALEG); $Fill.circle(x, y, r * 0.55);
        $Lines.stroke(0.8 + t * 0.12, GREEN); for(let k = 0; k < 3; k++) $Lines.arc(x, y, r * 1.55, 0.18, a + k * 120);
        for(let k = -1; k <= 1; k += 2){ loc(u, k * u.hitSize * 0.42, u.hitSize * 0.52); $Lines.stroke((0.6 + t * 0.1) * s.q); $Lines.line(v.x, v.y, x, y); }
    },
    tank(u, s, t){
        if(s.q < 0.05) return; let n = 5, hs = u.hitSize;
        for(let i = 0; i < n; i++){ if(i / n > s.q) break; for(let k = i == 0 ? 1 : -1; k <= 1; k += 2){ let a = u.rotation + k * i * 9; let x = u.x + $Angles.trnsx(a, hs * 0.62), y = u.y + $Angles.trnsy(a, hs * 0.62); $Draw.color(HOT, PALEH, s.q >= 1 ? $Mathf.absin($Time.time, 3, 1) : 0); $Lines.stroke(0.8 + hs * 0.022); $Lines.lineAngleCenter(x, y, a + 90, hs * 0.08); } }
    },
    hover(u, s, t){       // the bow wave: curved crests that part in front of the hull and run back along its sides
        if(s.on < 0.1) return; let a = u.vel.angle(), hs = u.hitSize; $Draw.z(u.type.groundLayer - 1);
        for(let i = 0; i < 3; i++) for(let k = -1; k <= 1; k += 2){
            let px = 0, py = 0, w = hs * (0.62 + i * 0.13) + $Mathf.absin($Time.time + i * 5, 4, hs * 0.03);
            for(let j = 0; j <= 7; j++){
                let f = j / 7, lx = w * $Math.sin(f * 2.0) * k, ly = hs * (0.2 + i * 0.09) + w * $Math.cos(f * 2.0), x = u.x + $Angles.trnsx(a - 90, lx, ly), y = u.y + $Angles.trnsy(a - 90, lx, ly);
                if(j > 0){ $Draw.color($Color.white, BLUE, $Math.min(1, f + i * 0.3)); $Draw.alpha(s.on * (1 - f) * (0.85 - i * 0.22)); $Lines.stroke((1.2 + hs * 0.03) * (1 - f * 0.6)); $Lines.line(px, py, x, y); }
                px = x; py = y;
            }
        }
        $Draw.z($Layer.flyingUnit + 0.5);
    },
    forge(u, s, t){
        if(s.on <= 0){ if(s.heat < 0.3) return; $Draw.color(HOT, s.heat * 0.5); $Lines.stroke(1 + t * 0.15); $Lines.arc(u.x, u.y, u.hitSize * 0.75, s.heat, u.rotation - s.heat * 180); return; }
        let R = u.hitSize * 0.9 + 26, f = $Math.min(1, s.on / 40), n = 8 + t;
        $Draw.color(HOT, 0.10 * f); $Fill.circle(u.x, u.y, R); $Lines.stroke(1.4 + t * 0.2);
        for(let i = 0; i < n; i++){ let a = i * 360 / n + $Time.time * (i % 2 ? 1.7 : 2.3), d = R * (0.82 + 0.16 * $Mathf.sin($Time.time + i * 40, 14, 1)); $Draw.color(HOT, PALEH, i % 3 / 2); $Draw.alpha(f); Drawf.tri(u.x + $Angles.trnsx(a, d), u.y + $Angles.trnsy(a, d), 2 + t * 0.5, 7 + t * 1.6, a - 90); }
    }
};
Events.run(Trigger.draw, () => {
    $t4();
});
module.exports = {count: COUNT, state: u => st(u), info: info};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] signature init: " + e); } }
function $b1(){
        for(let g in LINES) LINES[g].split(" ").forEach($c20(g));
        baby = $Vars.content.unit(P + "sporeling");
        shard = new BasicBulletType(7, 10); shard.width = 9; shard.height = 15; shard.lifetime = 34; shard.pierce = true; shard.pierceCap = 3; shard.trailLength = 5; shard.trailWidth = 2; shard.shrinkY = 0.3;
        shard.frontColor = PALEH; shard.backColor = HOT; shard.trailColor = HOT; shard.hitEffect = $Fx.hitBulletColor; shard.hitColor = HOT; shard.despawnEffect = $Fx.none; shard.status = $StatusEffects.burning; shard.statusDuration = 180; shard.collidesAir = false; shard.init();
    }
function $t2(u){ try{ return $b2(u); }catch(err){ $Log.err("[Synapse] hatching: " + err); } }
function $b2(u){
        if(u == null || baby == null || !server() || u.isFlying() && u.hitSize < 12 || u.hitSize < 7 || u.type instanceof MissileUnitType || u.type == baby || war.isProtected(u)) return;
        let host = null, ht = 0;
        near(u.team, u.x, u.y, 260, o => { let i = info[o.type.id]; if(i != null && i.g == "mote" && i.t >= 1 && o.within(u, o.type.maxRange * 0.8 + 40) && i.t >= ht){ host = o; ht = i.t; } });
        if(host == null) return;
        let have = 0; $Units.nearby(host.team, u.x, u.y, 300, cons(o => { if(o.type == baby) have++; }));
        let n = $Math.min(1 + $Math.floor(ht / 3), $Math.floor(4 + ht) - have, 1 + $Math.floor(u.hitSize / 10));
        for(let i = 0; i < n; i++){ let a = $Math.random() * 360, b = baby.spawn(host.team, u.x + $Angles.trnsx(a, u.hitSize * 0.3), u.y + $Angles.trnsy(a, u.hitSize * 0.3)); b.rotation = a; b.vel.trns(a, 2.5); COUNT.hatch++; }
        if(n > 0) Call.effect($Fx.sporeSlowed, u.x, u.y, 0, SPORE);
    }
function $t3(){ try{ return $b3(); }catch(e){ $Log.err("[Synapse] signature: " + e); } }
function $b3(){
        let dt = $Time.delta;
        for(let i = wakes.length - 1; i >= 0; i--) if((wakes[i].t += dt) > 45) wakes.splice(i, 1);
        for(let i = flares.length - 1; i >= 0; i--){
            let f = flares[i]; f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.97; f.vy *= 0.97; f.tr.push(f.x, f.y); if(f.tr.length > 20) f.tr.splice(0, 2);
            for(let k = f.h.length - 1; k >= 0; k--){
                let b = f.h[k], gone = b instanceof Unit ? b.dead : !b.isAdded(); if(gone){ f.h.splice(k, 1); continue; }
                let a = $Angles.angle(b.x, b.y, f.x, f.y);
                if(b.within(f.x, f.y, 9) || f.t + dt >= f.life){ $Fx.flakExplosion.at(b.x, b.y); if(server()){ if(b instanceof Unit) b.kill(); else b.remove(); } f.h.splice(k, 1); }
                else if(b instanceof Unit){ b.rotation = a; b.vel.setAngle(a); } else b.rotation($Angles.moveToward(b.rotation(), a, 14 * dt));
            }
            if(f.t >= f.life) flares.splice(i, 1);
        }
        if((acc += dt) < 4) return; acc = 0; tick += 4;
        vis.ofTypes(list(), $f21);
        if(tick % 1200 < 4) for(let k in S) if($Groups.unit.getByID(+k) == null) delete S[k];
    }
function $t4(){ try{ $b4(); }catch(e){ $Draw.reset(); } }
function $b4(){
        $Draw.z($Layer.flyingUnit + 0.5);
        vis.eachOf("signature", $f22, $f23);
        $Draw.z($Layer.debris + 0.1); for(let i = 0; i < wakes.length; i++){ let w = wakes[i], f = 1 - w.t / 45; $Draw.color(BLUE, f * 0.4); $Lines.stroke(1.4); for(let k = -1; k <= 1; k += 2) $Lines.lineAngleCenter(w.x + $Angles.trnsx(w.a + 90 * k, w.r * (0.8 + w.t / 60)), w.y + $Angles.trnsy(w.a + 90 * k, w.r * (0.8 + w.t / 60)), w.a + k * 14, 12); }
        $Draw.z($Layer.effect); for(let i = 0; i < flares.length; i++){ let f = flares[i], q = 1 - f.t / f.life; for(let k = 2; k < f.tr.length; k += 2){ $Lines.stroke(f.r * k / f.tr.length * q, HOT); $Lines.line(f.tr[k - 2], f.tr[k - 1], f.tr[k], f.tr[k + 1]); } $Draw.color(FLARE, 0.35 * q); $Fill.circle(f.x, f.y, f.r * 3.2); $Draw.color($Color.white, FLARE, f.t / f.life); $Fill.circle(f.x, f.y, f.r * (0.7 + $Mathf.absin(f.t, 1.4, 0.5))); }
        $Draw.reset();
    }
function $c5(team, f){ return o => { if(foe(o, team)) f(o); }; }
function $c6(e){ return (x, y) => $Fill.square(e.x + x, e.y + y, 0.8 + e.fout() * 2.6, 45); }
function $f7(b){ return (b.damaged()); }
function $c8(u){ return o => { if(o.damaged()) o.heal($Math.min(o.maxHealth * 0.12, u.maxHealth * 0.1)); }; }
function $f9(b){ return (b.damaged() && !b.isHealSuppressed()); }
function $c10(t){ return b => b.heal(b.maxHealth * (0.04 + t * 0.008)); }
function $c11(u){ return o => foe(o, u.team) && !o.isFlying() && $Angles.within(u.rotation, u.angleTo(o), 40); }
function $c12(u){ return b => $Angles.within(u.rotation, u.angleTo(b), 40); }
function $c13(u, R, s, now, k, sp, dm, t){ return e => {
        if(e.isFlying() || !e.within(u, R + e.hitSize * 0.5) || !$Angles.within(u.vel.angle(), u.angleTo(e), 80) || (s.ram[e.id] || 0) > now) return;
        s.ram[e.id] = now + 45; COUNT.ram++;
        let a = u.angleTo(e), push = $Mathf.clamp(5 * u.mass() / (e.mass() + u.mass()), 0.3, 5);
        e.damage(k * sp * dm); e.vel.add($Angles.trnsx(a, push), $Angles.trnsy(a, push)); u.vel.scl(0.75);
        $Fx.hitBulletColor.at(e.x, e.y, a, BLUE); $Effect.shake(1 + t * 0.4, 8, e.x, e.y); let g = kit.sound("grapple-bite"); if(g != null) g.at(e.x, e.y, 1.5 - t * 0.08, 0.6);
    }; }
function $c14(u){ return e => { if(!e.isFlying() && e.hitSize < u.hitSize * 0.6) e.apply($StatusEffects.slow, 30); }; }
function $c15(hit, max, u, R){ return b => { if(hit.length < max && b.team != u.team && b.type.homingPower > 0.01 && b.type.hittable && b.vel.len() > 0.5 && b.within(u, R)) hit.push(b); }; }
function $c16(hit, max){ return e => { if(hit.length < max && e.type instanceof MissileUnitType && !e.type.name.startsWith(P)) hit.push(e); }; }
function $c17(n){ return (h, i) => flares[flares.length - 1 - i % n].h.push(h); }
function $c18(u){ return e => { e.apply($StatusEffects.burning, 90); if(server()) e.damage(u.maxHealth * 0.0022); }; }
function $c19(u){ return b => { if(b.team != u.team && !war.isProtected(b)) b.damage(u.team, u.maxHealth * 0.0012); }; }
function $c20(g){ return (n, t) => { let ty = $Vars.content.unit(P + n); if(ty == null) return; info[ty.id] = {g: g, t: t, n: n, ty: ty}; if(g == "tank" && t > 0) tanks.add(ty); }; }
function $f21(u){ let i = info[u.type.id]; RUN[i.g](u, st(u), i.t, i.n); }
function $f22(t){ return (info[t.id] != null); }
function $f23(u){ let i = info[u.type.id], s = S[u.id]; if(i != null && s != null && DRAW[i.g] != null) DRAW[i.g](u, s, i.t); }
