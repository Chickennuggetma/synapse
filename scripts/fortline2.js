// v15.07: new kits for the first Fortress tiers (art: tools/gen_v206.py, positions: fortline-data.js from fortkit).
//  Redoubt  - one bouncing nuke grenade from the hole in its keep: two bounces, then it goes off like a small nuke.
//  Ravelin  - grenades from its five holes (four bastion platforms + the keep), one after another; while it walks it
//             plants Palisades along both flanks: duranium stake walls that open for its own team (an AutoDoor) and
//             stay shut against everyone else, for 45 s.
//  Barbican - a motor on every leg joint. Hits near a joint wear its motor down; a wrecked motor makes the Barbican
//             slower (x0.84 each) but heavier armoured (+18 each), and it rebuilds after 30 s.
//  Donjon   - a constant purple force sphere (35% of its health, regrows, 5 s down when broken) and four tesla coils
//             on its gun platforms: the plates swing open, the coils rise and throw lightning, then fold away.
const $Color = Color, $Vars = Vars, $Angles = Angles, $Mathf = Mathf, $Units = Units, $Math = Math, $Effect = Effect, $Sounds = Sounds, $Fx = Fx, $Time = Time, $Interp = Interp, $EventType = EventType, $Draw = Draw, $Lines = Lines, $Fill = Fill, $Layer = Layer, $Tmp = Tmp, $Log = Log;
(function(){
const kit = require("kit"), vis = require("vis"), FD = require("fortline-data");
const QV = $Color.valueOf("c890ff"), QL = $Color.valueOf("f8e6ff"), QD = $Color.valueOf("9a5cd6"), DU = $Color.valueOf("9ff3ff");
const ICE = $Color.valueOf("d8c8ff"), BLUE = $Color.valueOf("9a6cff");
const v1 = new Vec2(), v2 = new Vec2();
let T = {}, G = [], FX = [], ZAPS = [], PALS = [], S = {}, RG = {}, CLK = 0, PAL = null;
let STATS = {nukes: 0, grenades: 0, bounces: 0, blasts: 0, palisades: 0, motorsBroken: 0, motorHits: 0, absorbed: 0, zaps: 0, fieldBreaks: 0};
const server = () => !$Vars.net.client();
const isPilot = u => $Vars.player != null && $Vars.player.unit() == u && !$Vars.headless;
const dmgOf = u => u.damageMultiplier == null ? 1 : u.damageMultiplier;
function play(n, x, y, p, v){ if($Vars.headless) return; $t1(n, x, y, p, v); }
function big(n, reach, x, y, p, v){ if($Vars.headless) return; $t2(n, reach, x, y, p, v); }
function loc(u, lx, ly, out){ return out.set(u.x + $Angles.trnsx(u.rotation - 90, lx, ly), u.y + $Angles.trnsy(u.rotation - 90, lx, ly)); }
function bodyZ(u){ return u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01); }
function st(u){ return S[u.id] || (S[u.id] = {gcd: 90, seq: -1, sq: 0, lx: u.x, ly: u.y, walk: 0, mot: null, fld: null, tp: null}); }
function aimAt(u, r){
    if(isPilot(u)) return u.isShooting ? v2.set(u.aimX, u.aimY) : null;
    let e = $Units.closestTarget(u.team, u.x, u.y, r, boolf($f11), boolf($f12));
    return e == null ? null : v2.set(e.x, e.y);
}
const RANGE = u => u.type.maxRange > 0 ? u.type.maxRange : 400;

// ------------------------------------------------------------------------------------------------ grenades
const NUKE = {dmg: 7200, r: 88, bounces: 2, size: 12, spr: "fortress-nuke-grenade"};
const GREN = {dmg: 1200, r: 36, bounces: 1, size: 7, spr: "fortress-grenade"};
function launch(u, x, y, tx, ty, k){
    let d = $Math.max(30, $Mathf.dst(x, y, tx, ty)), a = $Angles.angle(x, y, tx, ty);
    let sum = 1; for(let i = 1, f = 0.315; i <= k.bounces; i++, f *= 0.315) sum += f;     // bounce: vertical x0.45, ground speed x0.7
    let first = d / sum, t1 = $Mathf.clamp(first / 4, 24, 80), g = 0.2;
    G.push({x: x, y: y, z: 4, vx: $Angles.trnsx(a, first / t1), vy: $Angles.trnsy(a, first / t1), vz: g * t1 / 2, g: g, bn: 0, k: k, team: u.team,
            owner: u, dmg: k.dmg * dmgOf(u), t: 0, rot: $Math.random() * 360, spin: 9 + $Math.random() * 6, roll: 0});
    if(k == NUKE){ STATS.nukes++; big("apache-nuke-launch", 1400, x, y, 0.8, 0.9); $Effect.shake(3, 10, x, y); }
    else{ STATS.grenades++; play($Sounds.shootArtillery || $Sounds.shoot, x, y, 1.3, 0.6); }
    $Fx.shootBig.at(x, y, a, k == NUKE ? QV : DU);
}
function detonate(o){
    let k = o.k;
    if(server()) Damage.damage(o.team, o.x, o.y, k.r, o.dmg);
    STATS.blasts++;
    if(k == NUKE){
        $Effect.shake(14, 70, o.x, o.y);
        $t3(o);
        $t4(o);
        FX.push({x: o.x, y: o.y, t: 0, life: 110, r: k.r, nuke: true});
        big($Sounds.explosionReactor, 2400, o.x, o.y, 0.9, 1.4);
        $Units.nearby(null, o.x, o.y, k.r * 1.6, cons($c13(o, k)));
    }else{
        $Effect.shake(4, 16, o.x, o.y);
        $Fx.massiveExplosion.at(o.x, o.y);
        FX.push({x: o.x, y: o.y, t: 0, life: 30, r: k.r, nuke: false});
        play($Sounds.explosionArtillery, o.x, o.y, 1.1, 0.9);
    }
}
function updateGrenades(){
    for(let i = G.length - 1; i >= 0; i--){
        let o = G[i]; o.t += $Time.delta;
        o.x += o.vx * $Time.delta; o.y += o.vy * $Time.delta; o.rot += o.spin * $Time.delta;
        if(o.bn > o.k.bounces){       // rolling to a stop, then it goes off
            o.vx *= $Math.pow(0.9, $Time.delta); o.vy *= $Math.pow(0.9, $Time.delta); o.spin *= $Math.pow(0.9, $Time.delta);
            if((o.roll += $Time.delta) > 24){ detonate(o); G.splice(i, 1); }
            continue;
        }
        o.z += o.vz * $Time.delta; o.vz -= o.g * $Time.delta;
        // touching an enemy near the ground sets it off at once
        if(o.z < 10){
            let hit = $Units.closestEnemy(o.team, o.x, o.y, 10, boolf($c14(o)));
            if(hit != null){ detonate(o); G.splice(i, 1); continue; }
        }
        if(o.z <= 0){
            o.z = 0; o.bn++; STATS.bounces++;
            o.vz = -o.vz * 0.45; o.vx *= 0.7; o.vy *= 0.7;
            $Fx.unitLandSmall.at(o.x, o.y, 0, $Color.gray); play($Sounds.mechStepHeavy, o.x, o.y, o.k == NUKE ? 0.6 : 1.2, 0.8);
            if(o.bn > o.k.bounces){ o.vz = 0; }
        }
        if(o.t > 600){ detonate(o); G.splice(i, 1); }
    }
}
function redoubt(u, s){
    if((s.gcd -= $Time.delta) > 0) return;
    let tg = aimAt(u, RANGE(u)); if(tg == null){ s.gcd = 20; return; }
    let p = loc(u, 0, 0, v1);                                      // the hole in the keep, at the centre
    launch(u, p.x, p.y, tg.x, tg.y, NUKE);
    s.gcd = 240;
}
function ravelin(u, s){
    let d = FD.ravelin;
    // the volley: the five holes one after another
    if(s.seq >= 0){
        if((s.sq -= $Time.delta) > 0) return;
        let holes = holesOf(d), h = holes[s.seq], tg = aimAt(u, RANGE(u));
        if(tg != null){ let p = loc(u, h[0], h[1], v1); launch(u, p.x, p.y, tg.x + $Mathf.range(26), tg.y + $Mathf.range(26), GREN); }
        s.seq++; s.sq = 10;
        if(s.seq >= holes.length){ s.seq = -1; s.gcd = 160; }
        return;
    }
    if((s.gcd -= $Time.delta) > 0) return;
    if(aimAt(u, RANGE(u)) == null){ s.gcd = 20; return; }
    s.seq = 0; s.sq = 0;
}
function holesOf(d){ let h = d.plats.map($f15); h.push([0, 0]); return h; }

// ------------------------------------------------------------------------------------------------ palisades
const PAL_LIFE = 2700, PAL_MAX = 240;
function makePalisade(){
    $t5();
}
makePalisade();
function plant(u, s){
    let moved = $Mathf.dst(u.x, u.y, s.lx, s.ly); s.lx = u.x; s.ly = u.y;
    if((s.walk += moved) < 8 || !server() || PAL == null) return;
    s.walk = 0;
    for(let sd = -1; sd <= 1; sd += 2){
        let p = loc(u, sd * u.hitSize * 0.56, -u.hitSize * 0.2, v1), t = $Vars.world.tileWorld(p.x, p.y);
        if(t == null || t.build != null || t.block() != Blocks.air || t.floor().isDeep() || t.floor().solid) continue;
        if($Units.anyEntities(t.worldx() - 4, t.worldy() - 4, 8, 8, boolf($c16(u)))) continue;
        t.setNet(PAL, u.team, 0);
        PALS.push(t.pos()); STATS.palisades++;
        $Fx.placeBlock.at(t.worldx(), t.worldy(), 1);
    }
    while(PALS.length > PAL_MAX){ let t = $Vars.world.tile(PALS.shift()); if(t != null && t.block() == PAL) t.setNet(Blocks.air, Team.derelict, 0); }
}

// ------------------------------------------------------------------------------------------------ Barbican motors
const MOTOR_FRAC = 0.03, MOTOR_REBUILD = 1800;
function motors(u, s){
    if(s.mot == null){ s.mot = []; for(let i = 0; i < u.type.legCount; i++) s.mot.push({hp: u.maxHealth * MOTOR_FRAC, down: 0, spin: $Math.random() * 360}); }
    let k = 0, sp = u.vel.len();
    for(let i = 0; i < s.mot.length; i++){
        let m = s.mot[i];
        if(m.down > 0){ k++; if((m.down -= $Time.delta) <= 0){ m.hp = u.maxHealth * MOTOR_FRAC * 0.5; $Fx.healBlockFull.at(u.x, u.y, 2, DU); } else if($Math.random() < 0.05 * $Time.delta){ let j = joint(u, i); if(j != null) $Fx.fireSmoke.at(j.x, j.y); } }
        else m.spin += (6 + sp * 30) * $Time.delta;
    }
    $t6(u, k);
    s.broken = k;
}
function joint(u, i){ return $t7(u, i); }
function motorHit(e, b, u){
    if(u == null || u.dead || T.barbican == null || u.type != T.barbican || b == null) return;
    let s = st(u); if(s.mot == null) return;
    let r = FD.barbican.joint * 0.75 + 6, best = -1, bd = 1e9;
    for(let i = 0; i < s.mot.length; i++){ let j = joint(u, i); if(j == null) continue; let d = $Mathf.dst(b.x, b.y, j.x, j.y); if(d < r && d < bd){ bd = d; best = i; } }
    if(best < 0) return;
    let m = s.mot[best]; if(m.down > 0) return;
    m.hp -= b.damage * (b.type.buildingDamageMultiplier > 0 ? 1 : 1);
    STATS.motorHits++;
    if(m.hp <= 0){
        m.down = MOTOR_REBUILD; STATS.motorsBroken++;
        let j = joint(u, best);
        if(j != null){ $Fx.massiveExplosion.at(j.x, j.y); $Effect.shake(5, 20, j.x, j.y); play($Sounds.explosion, j.x, j.y, 0.8, 1); }
    }
}

// ------------------------------------------------------------------------------------------------ Donjon: force sphere + tesla coils
const FIELD_FRAC = 0.35, FIELD_DOWN = 300, ZAP_R = 300, ZAP_DMG = 1200;
function field(u, s){
    let r = u.hitSize * 0.85, max = u.maxHealth * FIELD_FRAC;
    let f = s.fld || (s.fld = {sh: max, down: 0, hit: 0, r: r});
    f.r = r; f.hit = $Math.max(0, f.hit - $Time.delta / 12);
    if(f.down > 0){ if((f.down -= $Time.delta) <= 0) f.sh = max * 0.25; return; }
    f.sh = $Math.min(max, f.sh + max * 0.0006 * $Time.delta);
    Groups.bullet.intersect(u.x - r, u.y - r, r * 2, r * 2, cons($c17(f, u, r)));
}
function coilSites(){ let out = []; FD.donjon.guns.forEach($c18(out)); return out; }
function tesla(u, s){
    let p = s.tp || (s.tp = {ph: 0, t: 0, cd: 120, z: 0});
    p.t += $Time.delta;
    if(p.ph == 0){
        if((p.cd -= $Time.delta) > 0) return;
        if($Units.closestTarget(u.team, u.x, u.y, ZAP_R + u.hitSize * 0.5, boolf($f19), boolf($f20)) == null){ p.cd = 30; return; }
        p.ph = 1; p.t = 0; play("vault-door", u.x, u.y, 0.7, 0.9);
    }else if(p.ph == 1 && p.t >= 40){ p.ph = 2; p.t = 0; big("tempest-thunder", 1600, u.x, u.y, 0.8, 1.2); }
    else if(p.ph == 2){
        if((p.z -= $Time.delta) <= 0){
            p.z = 15;
            coilSites().forEach($c21(u));
        }
        if(p.t >= 240){ p.ph = 3; p.t = 0; }
    }else if(p.ph == 3 && p.t >= 40){ p.ph = 0; p.t = 0; p.cd = 360 + $Math.random() * 180; play("vault-door", u.x, u.y, 0.8, 0.8); }
}
function zap(u, x0, y0, x1, y1, e){
    ZAPS.push({x0: x0, y0: y0, x1: x1, y1: y1, t: 0, life: 14, seed: $Math.random() * 1000});
    if(server()){ e.damage(ZAP_DMG * dmgOf(u)); if(e instanceof Unit) e.apply(StatusEffects.shocked, 60); }
    $Fx.hitLaserBlast.at(x1, y1, ICE); STATS.zaps++;
    play("tesla-zap", x1, y1, 0.5 + $Math.random() * 0.2, 0.9);
}
function panelOpen(u){ let s = S[u.id]; if(s == null || s.tp == null) return 0; let p = s.tp; return p.ph == 1 ? $Interp.pow2Out.apply(p.t / 40) : p.ph == 2 ? 1 : p.ph == 3 ? 1 - $Interp.pow2In.apply(p.t / 40) : 0; }

// ------------------------------------------------------------------------------------------------ update
Events.on($EventType.ContentInitEvent, () => {
    ["redoubt", "ravelin", "barbican", "donjon"].forEach($f22);
    let bs = new ObjectSet(); if(T.barbican != null) bs.add(T.barbican);
    kit.onDamageF("barbican-motor", {units: bs}, $f23);
});
Events.on($EventType.ClientLoadEvent, () => {
    ["fortress-nuke-grenade", "fortress-grenade", "barbican-motor", "barbican-motor-rotor", "barbican-motor-wreck", "hurricane-panel", "hurricane-coil"].forEach($f24);
});
Events.on($EventType.WorldLoadEvent, () => { S = {}; G = []; FX = []; ZAPS = []; PALS = []; });
Events.on($EventType.UnitDestroyEvent, e => { if(e.unit != null) delete S[e.unit.id]; });
const KINDS = () => [T.redoubt, T.ravelin, T.barbican, T.donjon].filter($f25);
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t8();
});

// ------------------------------------------------------------------------------------------------ drawing
function rect(r, x, y, w, h, rot){ if(r != null && r.found()) $Draw.rect(r, x, y, w, h, rot); }
function bolt(x0, y0, x1, y1, w, seed, a){
    let n = 14, d = $Mathf.dst(x0, y0, x1, y1), ang = $Angles.angle(x0, y0, x1, y1), px = x0, py = y0;
    for(let k = 1; k <= n; k++){
        let f = k / n, off = k == n ? 0 : ($Mathf.randomSeedRange(seed + k * 13 + $Math.floor(CLK / 3), d * 0.09));
        let qx = x0 + $Angles.trnsx(ang, d * f) + $Angles.trnsx(ang + 90, off), qy = y0 + $Angles.trnsy(ang, d * f) + $Angles.trnsy(ang + 90, off);
        $Draw.color(BLUE, a * 0.45); $Lines.stroke(w * 2.6); $Lines.line(px, py, qx, qy);
        $Draw.color(ICE, a); $Lines.stroke(w); $Lines.line(px, py, qx, qy);
        $Draw.color($Color.white, a); $Lines.stroke(w * 0.4); $Lines.line(px, py, qx, qy);
        px = qx; py = qy;
    }
}
function drawUnit(u){
    let s = S[u.id]; if(s == null) return;
    let t = u.type, z = bodyZ(u);
    if(t == T.barbican && s.mot != null){
        let sz = FD.barbican.joint * 1.08, mr = RG["barbican-motor"], rr = RG["barbican-motor-rotor"], wr = RG["barbican-motor-wreck"];
        for(let i = 0; i < s.mot.length; i++){
            let j = joint(u, i); if(j == null) continue;
            let m = s.mot[i];
            $Draw.z(z - 0.0005); $Draw.color();
            if(m.down > 0){ rect(wr, j.x, j.y, sz, sz, u.rotation); $Draw.color($Color.valueOf("ff7a3c"), 0.35 + $Mathf.absin(CLK + i * 9, 4, 0.25)); $Fill.circle(j.x, j.y, sz * 0.12); }
            else{
                rect(mr, j.x, j.y, sz, sz, u.rotation);
                rect(rr, j.x, j.y, sz, sz, m.spin);
                let hf = $Mathf.clamp(m.hp / (u.maxHealth * MOTOR_FRAC));
                if(hf < 0.5){ $Draw.color($Color.valueOf("ff7a3c"), (0.5 - hf) * 0.8); $Fill.circle(j.x, j.y, sz * 0.18); }
            }
        }
    }
    if(t == T.donjon){
        let f = s.fld;
        if(f != null && f.down <= 0 && f.sh > 0){
            let r = f.r, al = $Mathf.clamp(f.sh / (u.maxHealth * FIELD_FRAC));
            $Draw.z($Layer.shields + 0.001 * f.hit);
            $Draw.color(QV, $Color.white, $Mathf.clamp(f.hit) * 0.6);
            if($Vars.renderer.animateShields) $Fill.poly(u.x, u.y, 48, r);
            else{ $Lines.stroke(1.5); $Draw.alpha(0.09 + $Mathf.clamp(0.08 * f.hit)); $Fill.poly(u.x, u.y, 48, r); $Draw.alpha(1); $Lines.poly(u.x, u.y, 48, r); }
            // the sphere's shading: a soft highlight up-left and a darker rim
            $Draw.z($Layer.bullet - 0.5);
            $Fill.light(u.x - r * 0.3, u.y + r * 0.3, 24, r * 0.55, $Tmp.c1.set(QL).mul(1, 1, 1, 0.22 * al), $Tmp.c2.set(QL).mul(1, 1, 1, 0));
            $Draw.color(QD, 0.35 * al); $Lines.stroke(4); $Lines.poly(u.x, u.y, 48, r - 2);
        }
        let o = panelOpen(u), pr = RG["hurricane-panel"], cr = RG["hurricane-coil"], k = u.hitSize / 110;
        if(pr != null && pr.found() && cr != null && cr.found()){
            coilSites().forEach($c26(o, u, z, cr, k, pr));
        }
    }
}
function drawFx(){
    for(let i = 0; i < G.length; i++){
        let o = G[i], r = RG[o.k.spr], sz = o.k.size * (1 + o.z / 160);
        $Draw.z($Layer.groundUnit - 0.5); $Draw.color(0, 0, 0, 0.3); $Fill.circle(o.x + o.z * 0.15, o.y - o.z * 0.15, o.k.size * 0.45);
        $Draw.z($Layer.flyingUnitLow); $Draw.color();
        if(r != null && r.found()) $Draw.rect(r, o.x, o.y + o.z * 0.35, sz, sz, o.rot);
        if(o.k == NUKE){ $Draw.color(QV, 0.4 + $Mathf.absin(CLK, 2, 0.3)); $Fill.circle(o.x, o.y + o.z * 0.35, sz * 0.18); }
    }
    for(let i = 0; i < FX.length; i++){
        let o = FX[i], f = o.t / o.life;
        $Draw.z($Layer.effect + 1);
        if(o.nuke){
            // the flash, two shock rings and the glowing column
            $Fill.light(o.x, o.y, 32, o.r * 1.8 * $Interp.pow2Out.apply($Math.min(1, f * 3)), $Tmp.c1.set($Color.white).mul(1, 1, 1, $Math.max(0, 1 - f * 2.5)), $Tmp.c2.set(QV).mul(1, 1, 1, 0));
            $Draw.color(QL, 1 - f); $Lines.stroke(6 * (1 - f)); $Lines.circle(o.x, o.y, o.r * 2.6 * $Interp.pow3Out.apply(f));
            $Draw.color(QV, (1 - f) * 0.7); $Lines.stroke(3 * (1 - f)); $Lines.circle(o.x, o.y, o.r * 1.6 * $Interp.pow2Out.apply(f));
            $Draw.color($Color.valueOf("5a4a52"), 0.5 * (1 - f)); $Fill.circle(o.x, o.y + o.r * 0.6 * f, o.r * (0.35 + 0.5 * f));
            $Draw.color($Color.valueOf("ffb46a"), 0.6 * (1 - f)); $Fill.circle(o.x, o.y + o.r * 0.6 * f, o.r * (0.2 + 0.25 * f));
        }else{
            $Draw.color(DU, 1 - f); $Lines.stroke(3 * (1 - f)); $Lines.circle(o.x, o.y, o.r * 1.3 * $Interp.pow2Out.apply(f));
        }
    }
    for(let i = 0; i < ZAPS.length; i++){ let z = ZAPS[i], f = 1 - z.t / z.life; $Draw.z($Layer.bullet + 1); bolt(z.x0, z.y0, z.x1, z.y1, 6 * f + 1, z.seed, f); }
    $Draw.color();
}
Events.run(Trigger.draw, () => {
    if($Vars.headless) return;
    $t9();
});

module.exports = {stats: () => STATS, S: () => S, grenades: () => G, palisades: () => PALS, PAL: () => PAL, T: T, launch: launch, NUKE: NUKE, GREN: GREN,
    coilSites: coilSites, holes: () => holesOf(FD.ravelin), zapR: ZAP_R};
function $t1(n, x, y, p, v){ try{ $b1(n, x, y, p, v); }catch(e){} }
function $b1(n, x, y, p, v){ let s = typeof n == "string" ? kit.sound(n) : n; if(s != null) s.at(x, y, p, v); }
function $t2(n, reach, x, y, p, v){ try{ $b2(n, reach, x, y, p, v); }catch(e){} }
function $b2(n, reach, x, y, p, v){ kit.big(n, reach).at(x, y, p, v); }
function $t3(o){ try{ $b3(o); }catch(e){} }
function $b3(o){ $Fx.reactorExplosion.at(o.x, o.y); }
function $t4(o){ try{ $b4(o); }catch(e){} }
function $b4(o){ $Fx.scorch.at(o.x, o.y, 4); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] palisade: " + e); } }
function $b5(){
        PAL = extend(AutoDoor, "palisade", {});
        PAL.size = 1; PAL.health = 2400; PAL.armor = 20; PAL.buildVisibility = BuildVisibility.hidden; PAL.category = Category.defense;
        PAL.doorSound = $Sounds.none; PAL.rebuildable = false; PAL.breakable = false; PAL.instantDeconstruct = true;
        PAL.buildType = prov($f27);
    }
function $t6(u, k){ try{ $b6(u, k); }catch(err){} }
function $b6(u, k){
        let e = u.applyDynamicStatus();
        e.speedMultiplier = $Math.pow(0.84, k);
        e.armorOverride = k > 0 ? u.type.armor + 18 * k : -1;
    }
function $t7(u, i){ try{ return $b7(u, i); }catch(e){ return null; } }
function $b7(u, i){ let l = u.legs; if(l == null || i >= l.length) return null; return l[i].joint; }
function $t8(){ try{ $b8(); }catch(e){ $Log.err("[Synapse] fortline2: " + e); } }
function $b8(){
        CLK += $Time.delta;
        vis.ofTypes(KINDS(), $f28);
        updateGrenades();
        for(let i = FX.length - 1; i >= 0; i--) if((FX[i].t += $Time.delta) > FX[i].life) FX.splice(i, 1);
        for(let i = ZAPS.length - 1; i >= 0; i--) if((ZAPS[i].t += $Time.delta) > ZAPS[i].life) ZAPS.splice(i, 1);
        if($Math.random() < 0.01) for(let k in S) if(Groups.unit.getByID(+k) == null) delete S[k];
    }
function $t9(){ try{ $b9(); }catch(e){ $Draw.reset(); $Log.err("[Synapse] fortline2 draw: " + e); } }
function $b9(){
        vis.ofTypes(KINDS(), $f29);
        drawFx();
        $Draw.reset();
    }
function $t10(u){ try{ return $b10(u); }catch(err){ if($Math.random() < 0.01) $Log.err("[Synapse] fortline2 " + u.type.name + ": " + err); } }
function $b10(u){
            if(u.dead) return;
            let s = st(u), t = u.type;
            if(t == T.redoubt) redoubt(u, s);
            else if(t == T.ravelin){ ravelin(u, s); plant(u, s); }
            else if(t == T.barbican) motors(u, s);
            else if(t == T.donjon){ field(u, s); tesla(u, s); }
        }
function $f11(o){ return (!o.dead); }
function $f12(b){ return (true); }
function $c13(o, k){ return e => { if(e.team != o.team && !e.dead){ let f = 1 - $Mathf.clamp(e.dst(o) / (k.r * 1.6)); e.impulse(v1.set(e.x - o.x, e.y - o.y).setLength(e.mass() * 6 * f)); } }; }
function $c14(o){ return e => !e.dead && !e.isFlying() && e.within(o.x, o.y, e.hitSize / 2 + 4); }
function $f15(p){ return ([p[0], p[1]]); }
function $c16(u){ return e => e.team != u.team && !e.isFlying(); }
function $c17(f, u, r){ return b => {
        if(f.down > 0 || b.team == u.team || !b.type.absorbable || !b.within(u, r)) return;
        b.absorb(); f.sh -= b.damage; require("shieldsense").hit(u, b.damage); f.hit = 1; STATS.absorbed++;
        $Fx.absorb.at(b.x, b.y, QV);
        if(f.sh <= 0){ f.sh = 0; f.down = FIELD_DOWN; STATS.fieldBreaks++; $Fx.shieldBreak.at(u.x, u.y, r, QV); play($Sounds.shieldHit, u.x, u.y, 0.5, 1); }
    }; }
function $c18(out){ return g => { out.push([g[0], g[1]]); out.push([-g[0], g[1]]); }; }
function $f19(o){ return (!o.dead); }
function $f20(b){ return (true); }
function $c21(u){ return c0 => {
                let c = loc(u, c0[0], c0[1], v1), cx = c.x, cy = c.y, n = 0;
                $Units.nearbyEnemies(u.team, cx - ZAP_R, cy - ZAP_R, ZAP_R * 2, ZAP_R * 2, cons(e => {
                    if(n >= 2 || e.dead || !e.within(cx, cy, ZAP_R)) return;
                    n++; zap(u, cx, cy, e.x, e.y, e);
                }));
                if(n == 0){ let b = $Vars.indexer.findEnemyTile(u.team, cx, cy, ZAP_R, boolf($f30)); if(b != null) zap(u, cx, cy, b.x, b.y, b); }
            }; }
function $f22(n){ let t = $Vars.content.unit("synapse-" + n); if(t != null) T[n] = t; }
function $f23(e, b, u){ return (motorHit(e, b, u)); }
function $f24(n){ return (RG[n] = Core.atlas.find("synapse-" + n)); }
function $f25(t){ return (t != null); }
function $c26(o, u, z, cr, k, pr){ return c0 => {
                let sd = c0[0] >= 0 ? 1 : -1;
                if(o > 0){
                    let c = loc(u, c0[0], c0[1], v1);
                    $Draw.z(z + 0.0008); $Draw.color();
                    rect(cr, c.x, c.y, cr.width * cr.scl() * k * (0.5 + 0.5 * o), cr.height * cr.scl() * k * (0.5 + 0.5 * o), u.rotation - 90);
                    if(o >= 1){ let q = loc(u, c0[0], c0[1] + 9 * k, v2); $Fill.light(q.x, q.y, 10, 22 * k + $Mathf.absin(CLK, 3, 8), $Tmp.c1.set(ICE).mul(1, 1, 1, 0.7), $Tmp.c2.set(BLUE).mul(1, 1, 1, 0)); }
                }
                let p = loc(u, c0[0] + sd * 22 * k * o, c0[1] - 4 * k * o, v1);
                $Draw.z(z + 0.0012); $Draw.color();
                rect(pr, p.x, p.y, pr.width * pr.scl() * k * (1 - 0.3 * o), pr.height * pr.scl() * k, u.rotation - 90 + 22 * o * sd);
            }; }
function $f27(){ let life = 0; return extend(AutoDoor.AutoDoorBuild, PAL, {
            updateTile(){
                this.super$updateTile();
                if((life += $Time.delta) > PAL_LIFE && server()) this.kill();
            }
        }); }
function $f28(u){ return $t10(u); }
function $f29(u){ if(!u.dead) drawUnit(u); }
function $f30(x){ return (true); }
})();
