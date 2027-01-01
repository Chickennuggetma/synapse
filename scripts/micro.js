// v16.0: what the fifteen tier 1 units can do (tools/microkit.py has their numbers and art). One light pass: movement tricks run every
// tick, everything that searches for units or buildings runs every 12 ticks per unit.
const $Math = Math, $Vars = Vars, $EventType = EventType, $Color = Color, $Fx = Fx, $Time = Time, $Units = Units, $Mathf = Mathf, $Angles = Angles, $Layer = Layer, $Draw = Draw;
(function(){
const vis = require("vis"), kit = require("kit");
const N = Object.keys(require("micro-data"));
let T = {}, UT = [], S = {}, ROTOR = null, STATS = {};
const hit = k => { STATS[k] = (STATS[k] || 0) + 1; };
const st = u => S[u.id] || (S[u.id] = {t: $Math.random() * 12, cd: 0});
const server = () => !$Vars.net.client();
Events.on($EventType.ContentInitEvent, () => { N.forEach($f3); });
Events.on($EventType.ClientLoadEvent, () => { ROTOR = Core.atlas.find("synapse-wren-rotor"); });
Events.on($EventType.WorldLoadEvent, () => { S = {}; });

const RUSH = $Color.valueOf("a3c8ff"), play_ = (n, u, p) => { if(!$Vars.headless) $Vars.tree.loadSound(n).at(u.x, u.y, p, 0.35); };
const bump = (u, s, x, y, a) => { s.run = 0; u.vel.trns(a + 180, 1.6); $Fx.hitBulletBig.at((u.x + x) / 2, (u.y + y) / 2); Effect.shake(0.8, 5, x, y); play_("grapple-bite", u, 1.5); hit("bump"); };
const FAST = {      // every tick
    stiletto(u, s){
        s.cd -= $Time.delta;
        if(s.leap > 0){ s.leap -= $Time.delta; let e = s.e; if(e != null && !e.dead && u.within(e, u.hitSize / 2 + e.hitSize / 2 + 5)){ s.leap = 0; if(server()) e.damage(24); $Fx.hitBulletColor.at(e.x, e.y, u.rotation, Pal.accent); Sounds.shootDuo.at(u.x, u.y, 1.6, 0.4); hit("lunge"); } }
    },
    skitter(u, s){ s.cd -= $Time.delta; },
    dinghy(u, s){       // v23.5 (user): "a little charge where it can knock into an enemy and deal damage"
        s.cd -= $Time.delta; if(!(s.run > 0)) return; s.run -= $Time.delta; if(u.vel.len() < 5.5) u.vel.trns(s.ra, 5.5); if(!$Vars.headless && $Math.random() < 0.6) $Fx.hitBulletColor.at(u.x, u.y, u.rotation + 180, RUSH); if(!server()) return; let R = u.hitSize / 2 + 3, done = false;
        $Units.nearbyEnemies(u.team, u.x - 40, u.y - 40, 80, 80, cons(e => { if(done || e.dead || !e.isGrounded() || !u.within(e, R + e.hitSize / 2)) return; done = true; e.damage(34); let a = u.angleTo(e), p = $Mathf.clamp(40 * u.mass() / $Math.max(1, e.mass()), 0.5, 5); e.vel.add($Angles.trnsx(a, p), $Angles.trnsy(a, p)); bump(u, s, e.x, e.y, a); }));
        if(!done){ let b = $Vars.world.buildWorld(u.x + $Angles.trnsx(u.rotation, R + 3), u.y + $Angles.trnsy(u.rotation, R + 3)); if(b != null && b.team != u.team && b.team != Team.derelict){ b.damage(u.team, 34); bump(u, s, b.x, b.y, u.rotation); } }
    },
    midge(u, s){ s.cd -= $Time.delta; let h = u.health; if(s.h != null && h < s.h - 0.5 && s.cd <= 0){ s.cd = 300; u.apply(StatusEffects.invincible, 30); $Fx.smoke.at(u.x, u.y); hit("flicker"); } s.h = h; },
    twinkle(u, s){
        if(!s.used && server() && u.health < u.maxHealth * 0.5 && u.health > 0){
            s.used = true; let e = $Units.closestEnemy(u.team, u.x, u.y, 160, boolf($f4)), a = e != null ? u.angleTo(e) + 180 : u.rotation + 180;
            for(let k = 0; k < 8; k++){ let q = a + (k % 2 ? 1 : -1) * $Math.ceil(k / 2) * 40, x = u.x + $Angles.trnsx(q, 48), y = u.y + $Angles.trnsy(q, 48), t = $Vars.world.tileWorld(x, y); if(t == null || t.solid()) continue; $Fx.healWave.at(u.x, u.y); u.set(x, y); u.snapInterpolation(); break; }
            u.heal(u.maxHealth * 0.4); $Fx.healWave.at(u.x, u.y); hit("blink");
        }
    }
};
const ally = (u, r, f) => $Units.nearby(u.team, u.x, u.y, r, cons($c5(f)));
const foes = (u, r, f) => $Units.nearbyEnemies(u.team, u.x - r, u.y - r, r * 2, r * 2, cons($c6(u, r, f)));
const SLOW = {      // every 12 ticks
    stiletto(u, s){ if(s.cd > 0) return; let e = $Units.closestEnemy(u.team, u.x, u.y, 44, boolf($f7)); if(e != null){ s.cd = 240; s.leap = 14; s.e = e; let a = u.angleTo(e); u.impulse($Angles.trnsx(a, u.mass() * 5), $Angles.trnsy(a, u.mass() * 5)); } },
    skitter(u, s){ if(s.cd > 0) return; let e = $Units.closestTarget(u.team, u.x, u.y, 48, boolf($f8), boolf($f9)); if(e != null && !u.within(e, 14)){ s.cd = 120; let a = u.angleTo(e); u.impulse($Angles.trnsx(a, u.mass() * 6), $Angles.trnsy(a, u.mass() * 6)); $Fx.landShock.at(u.x, u.y); hit("pounce"); } },
    nibbler(u, s){ let b = $Vars.indexer.findTile(u.team, u.x, u.y, 64, boolf($f10)); if(b != null){ b.applyBoost(1.25, 30); hit("whet"); } },
    sprat(u, s){ s.m = (s.m || 0) + 12; if(s.m >= 360 && server() && $Units.closestEnemy(u.team, u.x, u.y, 240, boolf($f11)) != null){ s.m = 0; MINE.create(u, u.team, u.x, u.y, u.rotation + 180); hit("mine"); } },
    dinghy(u, s){ if(s.cd <= 0 && server()){ let r = u.isPlayer() ? 70 : 90, e = $Units.closestTarget(u.team, u.x, u.y, r, boolf($f12), boolf($f13)); if(e != null && (!u.isPlayer() || $Angles.within(u.rotation, u.angleTo(e), 40))){ s.cd = 200; s.run = 30; s.ra = u.angleTo(e); s.was = null; let a = u.angleTo(e); u.vel.trns(a, 6.4); u.rotation = a; play_("hover-fan-loop", u, 1.7); hit("charge"); } }
        if(u.vel.len() < 0.3) return; ally(u, 40, $c14(u)); },
    wren(u, s){ s.c = (s.c || 0) + 12; if(s.c < 120 || !server()) return; let best = null, bd = 60; Groups.bullet.intersect(u.x - 60, u.y - 60, 120, 120, cons(b => { let d = u.dst(b); if(b.team != u.team && b.type.hittable && d < bd){ bd = d; best = b; } })); if(best != null){ s.c = 0; $Fx.pointHit.at(best.x, best.y); $Fx.pointBeam.at(u.x, u.y, 0, Pal.accent, best); best.remove(); hit("chaff"); } },
    matchstick(u, s){ if(u.health < u.maxHealth * 0.5){ u.apply(WIND, 30); hit("wind"); } },
    crib(u, s){}
};
let MINE = null, SLIP = null, WIND = null;
(function(){
    MINE = new BasicBulletType(0, 0, "mine-bullet"); MINE.width = MINE.height = 6; MINE.lifetime = 1200; MINE.layer = $Layer.scorch; MINE.splashDamage = 30; MINE.splashDamageRadius = 24; MINE.collideFloor = false; MINE.collidesTiles = false; MINE.collidesAir = false; MINE.backColor = $Color.valueOf("62ae7f"); MINE.frontColor = $Color.valueOf("84f491"); MINE.hitEffect = $Fx.flakExplosion; MINE.despawnEffect = $Fx.none; MINE.shrinkY = 0; MINE.keepVelocity = false; MINE.mixColorTo = $Color.white;
    SLIP = extend(StatusEffect, "slipstream", {}); SLIP.speedMultiplier = 1.25; SLIP.color = $Color.valueOf("a3c8ff"); SLIP.localizedName = "Slipstream"; SLIP.show = false;
    WIND = extend(StatusEffect, "second-wind", {}); WIND.speedMultiplier = 1.4; WIND.reloadMultiplier = 2; WIND.color = $Color.valueOf("ffd37f"); WIND.localizedName = "Second Wind"; WIND.show = false;
})();
SLOW.minnow = (u, s) => { let n = 0; ally(u, 80, o => { if(o != u && o.type == T.minnow) n++; }); n = $Math.min(5, n); if(n > 0){ u.apply(SCHOOL[n - 1], 30); hit("school"); } };
const SCHOOL = [1, 2, 3, 4, 5].map(k => { let e = extend(StatusEffect, "school-" + k, {}); e.reloadMultiplier = 1 + 0.08 * k; e.show = false; e.localizedName = "School"; e.color = $Color.valueOf("ffa664"); return e; });

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t1();
});
Events.on($EventType.UnitDestroyEvent, e => {
    let u = e.unit; if(u == null || S[u.id] === undefined) return;
    delete S[u.id];
    if(u.type == T.speck){ hit("burst"); $Fx.sporeSlowed.at(u.x, u.y); for(let k = 0; k < 6; k++) $Fx.titanSmokeSmall.at(u.x + $Mathf.range(16), u.y + $Mathf.range(16), 0, $Color.valueOf("7a9e5a")); if(server()) foes(u, 32, $f15); }
    else if(u.type == T.dab){ hit("dose"); $Fx.healWaveDynamic.at(u.x, u.y, 56); if(server()) ally(u, 56, $f16); }
});
// the Bodkin's sloped front plate
Events.on($EventType.ClientLoadEvent, () => { $t2(); });
let rot = 0;
Events.run(Trigger.draw, () => {
    if($Vars.headless || T.wren == null || ROTOR == null) return;
    if(!$Vars.state.isPaused()) rot += 26 * $Time.delta;
    vis.eachType(T.wren, $f17);
});
module.exports = {T: () => T, stats: () => STATS};
function $t1(){ try{ $b1(); }catch(e){ if($Math.random() < 0.02) Log.err("[Synapse] micro: " + e); } }
function $b1(){
        vis.ofTypes(UT, $f18);
    }
function $t2(){ try{ $b2(); }catch(x){ Log.err("[Synapse] bodkin: " + x); } }
function $b2(){ let bk = new ObjectSet(); bk.add(T.bodkin); kit.onDamageF("bodkin", {units: bk}, $f19); }
function $f3(n){ let t = $Vars.content.unit("synapse-" + n); if(t != null){ T[n] = t; UT.push(t); } }
function $f4(x){ return (true); }
function $c5(f){ return o => { if(!o.dead) f(o); }; }
function $c6(u, r, f){ return o => { if(!o.dead && u.within(o, r + o.hitSize / 2)) f(o); }; }
function $f7(x){ return (x.isGrounded()); }
function $f8(x){ return (x.isGrounded()); }
function $f9(b){ return (true); }
function $f10(x){ return (x.block instanceof Drill); }
function $f11(x){ return (true); }
function $f12(x){ return (x.isGrounded()); }
function $f13(b){ return (true); }
function $c14(u){ return o => { if(o != u && o.isGrounded() && $Angles.within(u.vel.angle() + 180, u.angleTo(o), 60)) { o.apply(SLIP, 30); hit("slip"); } }; }
function $f15(o){ o.damage(12); o.apply(StatusEffects.sporeSlowed, 240); }
function $f16(o){ return (o.heal(40)); }
function $f17(u){ if(u.type != T.wren) return; $Draw.z(u.elevation > 0.5 ? $Layer.flyingUnitLow + 0.01 : $Layer.groundUnit); $Draw.alpha(0.85); $Draw.rect(ROTOR, u.x + $Angles.trnsx(u.rotation, 1.6), u.y + $Angles.trnsy(u.rotation, 1.6), rot + u.id * 40); $Draw.reset(); }
function $f18(u){
            if(u.dead) return; let s = st(u), n = String(u.type.name).substring(8);
            let f = FAST[n]; if(f !== undefined) f(u, s);
            s.t -= $Time.delta; if(s.t > 0) return; s.t = 12;
            let g = SLOW[n]; if(g !== undefined) g(u, s);
        }
function $f19(e, b, u){ if(b == null || !$Angles.within(b.rotation() + 180, u.rotation, 60)) return; u.heal($Math.max(0, b.damage * 0.5)); hit("slope"); }
})();
