const $Color = Color, $Mathf = Mathf, $Vars = Vars, $Time = Time, $Units = Units, $Fx = Fx, $Angles = Angles, $Math = Math, $UnitTypes = UnitTypes, $Log = Log, $Draw = Draw, $Tmp = Tmp, $Layer = Layer;
let vis = require("vis");
// v4.5: support-boat mechanics.
//  * Tendrils (Hexabranch, Chromodoris, Thalassa) trail behind the hull. Hexabranch and Chromodoris tendrils spear any
//    enemy that comes close and latch onto damaged allies, pumping healing into them. Thalassa's clawed tendrils fork
//    apart to go after enemies: small ones are grabbed and crushed in a three-pronged hand, big ones are punched.
//  * Chromodoris projects a circular shield that stops enemy bullets, missiles and lasers until its strength runs out.
//  * Thalassa's hyper railgun detonates at its tip as a healing nuke, scatters healing sparks, teleports in a squad of
//    allies and leaves a Bastion Beacon.
const HEALC = $Color.valueOf("84f491"), HEALD = $Color.valueOf("62ae7f");
const CONF = {
    "synapse-hexabranch": {n: 4, len: 130, segs: 10, range: 150, scl: 1.0, hand: false, dmg: 220, anchors: [[18, -92], [-18, -92], [40, -80], [-40, -80]]},
    "synapse-chromodoris": {n: 6, len: 170, segs: 12, range: 200, scl: 1.3, hand: false, dmg: 380, anchors: [[30, -124], [-30, -124], [62, -108], [-62, -108], [94, -82], [-94, -82]]},
    "synapse-thalassa": {n: 6, len: 240, segs: 14, range: 270, scl: 1.7, hand: true, dmg: 4500, anchors: [[40, -176], [52, -170], [-40, -176], [-52, -170], [104, -140], [-104, -140]]}
};
const SMALL = 40;          // Thalassa crushes enemies up to this size, punches anything bigger
const SS = require("shieldsense");
let kit = require("kit");
let types = new ObjectMap(), states = {}, chromo = null, thal = null, hyper = null, ball = null, beacon = null;
let shield = {};           // chromodoris id -> {hp, broken}
let fired = new IntSet();
let R = {};
let reg = n => R[n] || (R[n] = Core.atlas.find("synapse-" + n));
let v1 = new Vec2(), v2 = new Vec2();

Events.on(EventType.ContentInitEvent, () => {
    $t1();
});

function anchor(u, a, out){ return out.trns(u.rotation - 90, a[0], a[1]).add(u.x, u.y); }

function stateOf(u, c){
    let s = states[u.id];
    if(s != null && s.u == u) return s;
    s = {u: u, t: []};
    for(let i = 0; i < c.n; i++){
        anchor(u, c.anchors[i], v1);
        let pts = [];
        for(let k = 0; k <= c.segs; k++) pts.push(new Vec2(v1.x, v1.y));
        s.t.push({pts: pts, target: null, kind: 0, cd: $Mathf.random(15), hit: 0, grab: 0, rest: 0});
    }
    states[u.id] = s;
    return s;
}

function taken(s, target){
    for(let i = 0; i < s.t.length; i++) if(s.t[i].target == target) return true;
    return false;
}

function updateTendrils(u, c){
    let s = stateOf(u, c), L = c.len / c.segs, server = !$Vars.net.client();
    for(let i = 0; i < c.n; i++){
        let td = s.t[i], a = anchor(u, c.anchors[i], v1), tip = td.pts[c.segs];
        // targeting
        if(td.target != null && (td.target.dead || !td.target.isAdded() || td.target.dst(a.x, a.y) > c.range * 1.25)){ td.target = null; td.grab = 0; }
        if(td.rest > 0) td.rest -= $Time.delta;
        if((td.cd -= $Time.delta) <= 0 && td.grab <= 0){
            td.cd = 15;
            let e = $Units.closestEnemy(u.team, a.x, a.y, c.range, boolf($c5(u, s)));
            if(e == null) e = $Units.closestEnemy(u.team, a.x, a.y, c.range, boolf($c6(u)));
            if(e != null && td.rest <= 0){ td.target = e; td.kind = 1; }
            else if(!c.hand){
                let f = $Units.closest(u.team, a.x, a.y, c.range, boolf($c7(u)));
                td.target = f; td.kind = f == null ? 0 : 2;
            }else{ td.target = null; td.kind = 0; }
        }
        // where the tip wants to go
        let gx, gy, speed;
        let t = td.target;
        if(t != null){
            let reach = t.hitSize / 2;
            if(c.hand && td.kind == 1 && t.hitSize > SMALL){
                // punching: draw back, then lunge
                let ph = (td.hit % 45) / 45, back = ph < 0.7 ? ph / 0.7 : 1 - (ph - 0.7) / 0.3;
                v2.set(a).sub(t.x, t.y).setLength(reach + 6 + back * 40).add(t.x, t.y);
                gx = v2.x; gy = v2.y; speed = 14;
            }else{
                gx = t.x; gy = t.y; speed = c.hand ? 9 : 7;
            }
        }else{
            let pair = c.hand ? (i >> 1) : i;
            let sway = $Mathf.sin($Time.time + pair * 40, 45, 18) + (c.hand ? (i % 2 == 0 ? -4 : 4) : 0);
            v2.trns(u.rotation + 180 + sway + (c.anchors[i][0] > 0 ? -10 : 10), c.len * 0.88).add(a);
            gx = v2.x; gy = v2.y; speed = 4;
        }
        v2.set(gx - tip.x, gy - tip.y).limit(speed * $Time.delta);
        tip.add(v2);
        // FABRIK: back from the tip, then forward from the anchor
        let p = td.pts;
        for(let k = c.segs - 1; k >= 0; k--){ v2.set(p[k]).sub(p[k + 1]).setLength(L); p[k].set(p[k + 1]).add(v2); }
        p[0].set(a);
        for(let k = 1; k <= c.segs; k++){ v2.set(p[k]).sub(p[k - 1]).setLength(L); p[k].set(p[k - 1]).add(v2); }
        // effects at the tip
        if(t == null){ td.grab = 0; continue; }
        let touching = t.dst(p[c.segs]) < t.hitSize / 2 + 10 * c.scl;
        td.hit += $Time.delta;
        if(td.kind == 2){
            if(touching && td.hit >= 10){
                td.hit = 0;
                if(server) t.heal(t.maxHealth * 0.00036 + 8.4); /*v89*/
                if($Mathf.chance(0.3)) $Fx.heal.at(t.x, t.y);
            }
        }else if(!c.hand){
            if(touching && td.hit >= 20){
                td.hit = 0;
                if(server) t.damagePierce((c.dmg) * 0.95 /*v86*/);
                kit.sound("tendril-strike").at(p[c.segs].x, p[c.segs].y, $Mathf.random(0.85, 1.15), 0.8);
                $Fx.hitBulletBig.at(p[c.segs].x, p[c.segs].y, $Angles.angle(p[c.segs - 1].x, p[c.segs - 1].y, p[c.segs].x, p[c.segs].y));
            }
        }else if(t.hitSize <= SMALL){
            if(touching || td.grab > 0){
                td.grab += $Time.delta;
                t.set(p[c.segs].x, p[c.segs].y); t.vel.setZero();
                if(td.hit >= 15){
                    td.hit = 0;
                    if(server) t.damagePierce(($Math.max(800, t.maxHealth * 0.015)) * 0.95 /*v86*/);
                    $Fx.hitBulletBig.at(t.x, t.y, $Mathf.random(360));
                }
                if(td.grab > 150 || t.dead){ td.grab = 0; td.target = null; td.rest = 90; }
            }
        }else{
            let ph = td.hit % 45;
            if(touching && ph > 30 && !td.punched){
                td.punched = true;
                if(server){
                    t.damagePierce((c.dmg) * 0.95 /*v86*/);
                    v2.set(t.x - a.x, t.y - a.y).setLength($Math.min(6, 2400 / $Math.max(1, t.mass())));
                    t.vel.add(v2);
                }
                $Fx.shockwave.at(t.x, t.y); $Fx.hitBulletBig.at(p[c.segs].x, p[c.segs].y);
                kit.sound("tendril-strike").at(t.x, t.y, 0.6, 1.4);
            }
            if(ph < 30) td.punched = false;
        }
    }
}

function updateShield(u){
    let sh = shield[u.id] || (shield[u.id] = {hp: 60000, broken: 0, u: u});
    if(sh.broken > 0){ sh.broken -= $Time.delta; if(sh.broken <= 0) sh.hp = 20000; return; }
    sh.hp = $Math.min(60000, sh.hp + 1.7 * $Time.delta);
    let rad = u.hitSize * 1.7;
    Groups.bullet.intersect(u.x - rad, u.y - rad, rad * 2, rad * 2, cons($c8(u, sh, rad)));
    $Units.nearbyEnemies(u.team, u.x, u.y, rad, cons($c9(sh, u)));
    if(sh.hp <= 0){ sh.broken = 60 * 8; $Fx.shieldBreak.at(u.x, u.y, rad, HEALC); }
}

// instant lasers (laser, rail, point laser) do their damage when fired: refund it to allies inside a live shield
require("kit").onDamageF("support", {bullet: bt => bt instanceof LaserBulletType || bt instanceof RailBulletType || bt instanceof PointLaserBulletType || bt instanceof SapBulletType}, e => {
    return $t2(e);
});

function detonate(b){
    let len = b.fdata > 0 ? b.fdata : (hyper != null && hyper.length > 0 ? hyper.length : 400);   // v14.62: hyper.length was undefined -> error every tick
    v1.trns(b.rotation(), len).add(b.x, b.y);
    let x = v1.x, y = v1.y, team = b.team;
    $Fx.reactorExplosion.at(x, y); $Fx.healWaveDynamic.at(x, y, 220); $Fx.spawnShockwave.at(x, y, 120);
    Sounds.explosionReactor.at(x, y, 1, 1.4);
    Effect.shake(14, 40, x, y);
    if($Vars.net.client()) return;
    Damage.damage(team, x, y, 170,(12000) * 0.95 /*v86*/);
    $Units.nearby(team, x, y, 230, cons($f10));
    $Vars.indexer.eachBlock(team, x, y, 230, boolf($f11), cons($f12));
    for(let i = 0; i < 18; i++) ball.create(b.owner, team, x, y, $Mathf.random(360), -1, $Mathf.random(0.5, 1.4), 1, null);
    let wet = $Vars.world.floorWorld(x, y).isLiquid;
    let squad = wet ? [$UnitTypes.retusa, $UnitTypes.retusa, $UnitTypes.retusa, $UnitTypes.oxynoe, $UnitTypes.oxynoe]
                    : [$UnitTypes.nova, $UnitTypes.nova, $UnitTypes.nova, $UnitTypes.pulsar, $UnitTypes.pulsar];
    squad.forEach($c13(x, y, team));
    if(beacon != null) beacon.spawn(team, x, y);
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t3();
});

Events.run(Trigger.draw, () => {
    $t4();
});

module.exports = {states: () => states, shield: () => shield};
function $t1(){ try{ $b1(); }catch(e){
        $Log.err("[Synapse] support init: " + e);
    } }
function $b1(){
        for(let k in CONF){ let t = $Vars.content.unit(k); if(t != null) types.put(t, CONF[k]); }
        chromo = $Vars.content.unit("synapse-chromodoris");
        thal = $Vars.content.unit("synapse-thalassa");
        beacon = $Vars.content.unit("synapse-thalassa-beacon");
        if(thal != null) thal.weapons.each(cons($f14));
        ball = new BasicBulletType(2.4, 60);
        ball.sprite = "circle-bullet"; ball.width = ball.height = 12; ball.lifetime = 130; ball.drag = 0.012;
        ball.backColor = HEALD; ball.frontColor = $Color.white; ball.trailColor = HEALC; ball.trailLength = 8; ball.trailWidth = 3;
        ball.collidesTeam = true; ball.healPercent = 3; /*v89*/ ball.lightning = 2; ball.lightningLength = 6; ball.lightningDamage = 40;
        ball.lightningColor = HEALC; ball.hitEffect = $Fx.hitLaserColor; ball.despawnEffect = $Fx.hitLaserColor; ball.homingPower = 0.02;
        ball.init();
    }
function $t2(e){ try{ return $b2(e); }catch(err){
        $Log.err("[Synapse] shield laser: " + err);
    } }
function $b2(e){
        let b = e.bullet, v = e.unit;
        if(b == null || v == null || $Vars.net.client()) return;
        if(!(b.type instanceof LaserBulletType || b.type instanceof RailBulletType || b.type instanceof PointLaserBulletType || b.type instanceof SapBulletType)) return;
        for(let id in shield){
            let sh = shield[id], u = sh.u;
            if(u == null || u.dead || u.team != v.team || sh.broken > 0) continue;
            let rad = u.hitSize * 1.7;
            if(u.dst(v) > rad || u.dst(b) < rad) continue;
            let amt = $Math.min(b.damage, v.maxHealth - v.health);
            if(amt > 0){ v.health += amt; sh.hp -= amt; $Fx.absorb.at(v.x, v.y); }
            if(sh.hp <= 0){ sh.broken = 60 * 8; $Fx.shieldBreak.at(u.x, u.y, rad, HEALC); }
            return;
        }
    }
function $t3(){ try{ $b3(); }catch(err){
        $Log.err("[Synapse] support update: " + err);
    } }
function $b3(){
        vis.of("support", $f15, $f16);
        for(let id in states){ let s = states[id]; if(s.u == null || s.u.dead || !s.u.isAdded()) delete states[id]; }
        for(let id in shield){ let s = shield[id]; if(s.u == null || s.u.dead || !s.u.isAdded()) delete shield[id]; }
        if(hyper != null){
            Groups.bullet.each(cons($f17));
            if(fired.size > 64) fired.clear();
        }
    }
function $t4(){ try{ $b4(); }catch(err){
        $Log.err("[Synapse] support draw: " + err);
    } }
function $b4(){
        vis.eachOf("support", $f18, $f19);
        $Draw.reset();
    }
function $c5(u, s){ return o => !o.dead && o.targetable(u.team) && !(o.type instanceof MissileUnitType) && !taken(s, o); }
function $c6(u){ return o => !o.dead && o.targetable(u.team) && !(o.type instanceof MissileUnitType); }
function $c7(u){ return o => o != u && !o.dead && o.damaged() && !(o.type instanceof MissileUnitType); }
function $c8(u, sh, rad){ return b => {
        if(b.team == u.team || sh.hp <= 0) return;
        let laser = b.type instanceof ContinuousBulletType;
        if(laser){
            // a beam fired from outside that reaches into the shield is cut off at the source
            if(u.dst(b) < rad) { }
            else{
                let len = b.type.length;
                $Tmp.v1.trns(b.rotation(), len).add(b.x, b.y);
                if(Intersector.distanceSegmentPoint(b.x, b.y, $Tmp.v1.x, $Tmp.v1.y, u.x, u.y) > rad) return;
            }
            sh.hp -= b.type.damage * 4; SS.hit(u, b.type.damage * 4);
            b.remove();
        }else{
            if(u.dst(b) > rad) return;
            sh.hp -= b.damage + b.type.splashDamage; SS.hit(u, b.damage + b.type.splashDamage);
            $Fx.absorb.at(b.x, b.y);
            b.absorb();
        }
    }; }
function $c9(sh, u){ return m => {
        if(!(m.type instanceof MissileUnitType) || sh.hp <= 0) return;
        sh.hp -= m.health; SS.hit(u, m.health); $Fx.absorb.at(m.x, m.y);
        if(!$Vars.net.client()) m.remove();
    }; }
function $f10(a){ if(!a.dead) a.heal(a.maxHealth * 0.072 + 900); /*v89*/ }
function $f11(bl){ return (bl.damaged()); }
function $f12(bl){ return (bl.heal(bl.maxHealth * 0.12 /*v89*/)); }
function $c13(x, y, team){ return (t, i) => {
        let a = i * 72 + $Mathf.random(20);
        let sx = x + $Angles.trnsx(a, 56), sy = y + $Angles.trnsy(a, 56);
        $Fx.spawn.at(sx, sy); $Fx.unitSpawn.at(sx, sy, 0, t);
        t.spawn(team, sx, sy);
    }; }
function $f14(w){ if(w.name.endsWith("thalassa-hyperrail")) hyper = w.bullet; }
function $f15(t){ return (types.get(t) != null || t == chromo); }
function $f16(u){
            if(u.dead) return;
            let c = types.get(u.type);
            if(c != null) updateTendrils(u, c);
            if(u.type == chromo) updateShield(u);
        }
function $f17(b){
                if(b.type != hyper || fired.contains(b.id)) return;
                fired.add(b.id);
                detonate(b);
            }
function $f18(t){ return (types.get(t) != null || t == chromo); }
function $f19(u){
            if(u.dead) return;
            let c = types.get(u.type);
            if(c != null){
                let s = states[u.id];
                if(s == null) return;
                for(let i = 0; i < s.t.length; i++){
                    let td = s.t[i], p = td.pts, healing = td.kind == 2 && td.target != null;
                    $Draw.z($Layer.groundUnit - 0.5);
                    for(let k = 0; k < c.segs; k++){
                        let a = p[k], b = p[k + 1];
                        let w = (9 - k * 3.5 / c.segs) * c.scl;
                        if(healing) $Draw.mixcol(HEALC, 0.35 + $Mathf.absin($Time.time - k * 4, 4, 0.35));
                        $Draw.rect(reg("tendril-seg"), (a.x + b.x) / 2, (a.y + b.y) / 2, w, a.dst(b) + 3 * c.scl, $Angles.angle(a.x, a.y, b.x, b.y) - 90);
                    }
                    $Draw.mixcol();
                    $Draw.z($Layer.groundUnit + 1);
                    let tip = p[c.segs], ang = $Angles.angle(p[c.segs - 1].x, p[c.segs - 1].y, tip.x, tip.y);
                    if(!c.hand){
                        $Draw.rect(reg("tendril-spear"), tip.x, tip.y, 8 * c.scl, 18 * c.scl, ang - 90);
                    }else{
                        // v4.8: the hand clenches into a fist for punches (tight on the lunge), clamps on grabs, opens when idle
                        let tg = td.target, want = 0;
                        if(td.grab > 0) want = 1;
                        else if(tg != null && td.kind == 1) want = tg.hitSize > SMALL ? ((td.hit % 45) / 45 > 0.4 ? 1 : 0.55) : 0.15;
                        td.close = $Mathf.approachDelta(td.close || 0, want, 0.14);
                        let cl = td.close;
                        for(let f = 0; f < 3; f++){
                            let fa = ang + (f - 1) * $Mathf.lerp(48, -10, cl);
                            let base = $Mathf.lerp(5, 3.5, cl) * c.scl, reach = $Mathf.lerp(7, 4.2, cl) * c.scl;
                            let fx = tip.x + $Angles.trnsx(ang + (f - 1) * 120, base), fy = tip.y + $Angles.trnsy(ang + (f - 1) * 120, base);
                            $Draw.rect(reg("tendril-finger"), fx + $Angles.trnsx(fa, reach), fy + $Angles.trnsy(fa, reach), 5 * c.scl, $Mathf.lerp(14, 11, cl) * c.scl, fa - 90);
                        }
                        $Draw.rect(reg("tendril-palm"), tip.x, tip.y, 12 * c.scl, 12 * c.scl, ang - 90);
                    }
                }
            }
            if(u.type == chromo){
                let sh = shield[u.id];
                if(sh == null || sh.broken > 0) return;
                let rad = u.hitSize * 1.7;
                $Draw.z($Layer.shields);
                $Draw.color(HEALC, 0.1 + 0.08 * (sh.hp / 60000));
                Fill.poly(u.x, u.y, 32, rad);
                $Draw.color(HEALC, 0.7);
                Lines.stroke(2);
                Lines.poly(u.x, u.y, 32, rad);
                $Draw.reset();
            }
        }
