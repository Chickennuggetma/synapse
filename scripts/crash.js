// v18.3: how things fall (user: "units that are flying [that] take enough knockback when they're killed, they scrape against the ground after they fall for a little bit before exploding. If a
// unit takes too much damage, that's like 1.5 times their health while they're in the dying animation, they explode instantly in the direction of the attack").
//   * the blow that kills an aircraft pushes it. If it still moves fast when it reaches the ground, it skids along it, throwing sparks and dirt, slows down, and only then goes up;
//   * wrecks, falling or collapsing, can be shot. Once they have taken 1.5 times their full health they burst at once, away from where the blow came from
const $Math = Math, $EventType = EventType, $Vars = Vars, $Mathf = Mathf, $Time = Time, $Effect = Effect, $Draw = Draw, $Color = Color, $Pal = Pal, $Angles = Angles, $Lines = Lines, $Tmp = Tmp;
(function(){
const vis = require("vis"), cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), MULT = 1.5, FAST = 1.15, stats = {skids: 0, bursts: 0, pushed: 0};
let LAST = {}, SK = {}, bad = 0, sweep = 0; const oops = (n, e) => { if(bad++ < 4) Log.err("[Synapse] crash " + n + ": " + e + " " + (e.lineNumber || "")); };
Events.on($EventType.ContentInitEvent, () => { $Vars.content.units().each(cons($f4)); });
const fromTo = (b, u) => { let v = b.vel.len(), dx = u.x - b.x, dy = u.y - b.y; return b.type.splashDamage > b.damage && dx * dx + dy * dy > 16 ? $Mathf.angle(dx, dy) : v > 0.1 ? b.vel.angle() : b.owner instanceof Unit ? b.owner.angleTo(u) : b.rotation(); };
Events.on($EventType.UnitDamageEvent, e => { let u = e.unit, b = e.bullet; if(b == null || u.health > u.maxHealth * 0.4) return; let q = LAST[u.id]; if(q === undefined) q = LAST[u.id] = {}; q.a = fromTo(b, u); q.t = $Time.time; q.d = $Math.max(b.damage, b.type.splashDamage); q.k = b.type.knockback; });
/** the way a unit is blown apart: the direction of the last hit if it took far too much, or null */
function wayOf(u){ let q = LAST[u.id]; return q !== undefined && $Time.time - q.t < 30 && u.health <= -u.maxHealth * MULT * 0.98 ? q.a : null; }
const jet = new $Effect(38, 900, cons(e => { let s = e.data; $Draw.color($Color.white, $Pal.lightOrange, $Color.gray, e.fin()); $Angles.randLenVectors(e.id, $Math.min(46, $Math.round(10 + s / 5)), s * 2.6 * e.finpow(), e.rotation, 26, new Floatc2({get: $c5(e, s)}));
    $Draw.color($Color.white, $Pal.lightOrange, e.fin()); $Lines.stroke($Math.max(1, s * 0.03) * e.fout()); $Angles.randLenVectors(e.id + 7, $Math.min(30, $Math.round(8 + s / 8)), s * 3.6 * e.finpow(), e.rotation, 20, new Floatc2({get: $c6(e, s)})); $Draw.color(); }));
const dirt = new $Effect(46, 200, cons(e => { $Draw.color(e.color); $Draw.alpha(e.fout() * 0.85); $Angles.randLenVectors(e.id, 7, 6 + e.rotation * 0.7 * e.finpow(), new Floatc2({get: $c7(e)})); $Draw.color(); })); dirt.layer = Layer.debris + 0.2;
const spark = new $Effect(20, 160, cons(e => { let s = e.data; $Draw.color($Color.white, $Pal.lightOrange, e.fin()); $Lines.stroke(1.6 * e.fout() + 0.3); $Angles.randLenVectors(e.id, 9, s * (0.5 + 1.6 * e.finpow()), e.rotation, 34, new Floatc2({get: $c8(e)})); $Draw.color(); }));
Events.on($EventType.UnitDestroyEvent, e => { let u = e.unit; $t1(u); delete SK[u.id]; Core.app.post(run($c9(u))); });
Events.run(Trigger.update, () => {
    if(!$Vars.state.isGame()){ LAST = {}; SK = {}; return; } if($Vars.state.isPaused()) return; let dt = $Time.delta; if((sweep += dt) > 600){ sweep = 0; for(let id in LAST) if($Time.time - LAST[id].t > 600) delete LAST[id]; }
    $t2(dt);
    // big walkers that are collapsing (deaths.js draws them, the game has already let go of them)
    return $t3();
});
module.exports = {wayOf: wayOf, jet: jet, stats: stats, bad: () => bad, last: () => LAST, skids: () => SK};
function $t1(u){ try{ $b1(u); }catch(x){ oops("burst", x); } }
function $b1(u){ let a = wayOf(u); if(a != null && !$Vars.headless){ stats.bursts++; jet.at(u.x, u.y, a, $Color.white, new java.lang.Float(u.hitSize)); let D = require("deaths"); if(!D.isBig(u.type) && !(u.type instanceof MissileUnitType)) D.shards(u, u.hitSize, a); } }
function $t2(dt){ try{ $b2(dt); }catch(e){ oops("fall", e); } }
function $b2(dt){ Groups.unit.each(cons($c10(dt))); }
function $t3(){ try{ return $b3(); }catch(e){ oops("wreck", e); } }
function $b3(){ let G = require("deaths").ghosts(); if(G.length == 0) return; for(let k = 0; k < G.length; k++){ let g = G[k], h = g.u.hitSize / 2 + 3; if(g.seen === undefined){ g.seen = {}; g.took = 0; } let B = Groups.bullet, n = $Math.min(B.size(), 2500); for(let i = 0; i < n; i++){ let b = B.index(i); if(b == null || b.team == g.u.team || g.seen[b.id] || !b.type.collides || $Math.abs(b.x - g.x) > h || $Math.abs(b.y - g.y) > h) continue; g.seen[b.id] = 1; let d = $Math.max(b.damage, b.type.splashDamage); g.took += d; Fx.hitBulletSmall.at(b.x, b.y); if(g.took >= g.u.maxHealth * MULT){ g.way = fromTo(b, g); g.t = g.T; stats.bursts++; jet.at(g.x, g.y, g.way, $Color.white, new java.lang.Float(g.u.hitSize)); break; } } } }
function $f4(t){ if(t.flying && t.createWreck && !(t instanceof MissileUnitType)) t.wreckHealthMultiplier = MULT; }
function $c5(e, s){ return (x, y) => { Fill.circle(e.x + x, e.y + y, s * 0.13 * e.fout() + 0.4); }; }
function $c6(e, s){ return (x, y) => { $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), s * 0.3 * e.fout() + 1); }; }
function $c7(e){ return (x, y) => { Fill.circle(e.x + x, e.y + y, (0.6 + e.rotation * 0.09) * (0.4 + e.fin() * 0.8)); }; }
function $c8(e){ return (x, y) => { $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 3 + 7 * e.fout()); }; }
function $c9(u){ return () => { delete LAST[u.id]; }; }
function $c10(dt){ return u => {
        if(!u.dead || !u.type.flying || u.type instanceof MissileUnitType || u.elevation <= 0) return; let s = SK[u.id], t = u.type;
        if(s === undefined){       // just killed: the blow pushes it, the more the bigger it was for its size
            s = SK[u.id] = {t: 0, on: false, n: 0, w: 0}; let q = LAST[u.id]; if(q !== undefined && $Time.time - q.t < 20){ let p = cl(q.d / $Math.max(1, u.maxHealth) * 3 + $Math.abs(q.k || 0) * 0.16, 0, 1) * 3.2 * cl(40 / u.hitSize, 0.45, 1); $Tmp.v1.trns(q.a, p); u.vel.add($Tmp.v1); if(p > 0.8) stats.pushed++; }
            s.w = $Mathf.range(1.6) * cl(30 / u.hitSize, 0.15, 1); }
        let v = u.vel.len(), low = t.fallSpeed * dt * 2 + 0.012; if(!s.on){ u.rotation += s.w * dt; if(u.elevation < low && v > FAST && !u.onSolid() && !(u.floorOn() != null && u.floorOn().isLiquid)){ s.on = true; stats.skids++; if(!$Vars.headless){ $Effect.shake(2 + u.hitSize / 16, 14, u.x, u.y); Sounds.wreckFallBig.at(u.x, u.y, cl(1.3 - u.hitSize / 160, 0.5, 1.3), 0.7); } } else return; }
        s.t += dt; let T = 60 + $Math.min(90, u.hitSize); u.vel.scl($Math.pow(0.978, dt)); u.rotation += s.w * 0.7 * cl(v / 2, 0, 1) * dt;
        if(v < 0.32 || s.t > T || u.onSolid() || !$Vars.world.tiles.in(u.tileX(), u.tileY())) return;       // it lies still: the game does the rest
        u.elevation = low; if($Vars.headless || (s.n -= dt) > 0) return; s.n = 2.2; let r = u.hitSize * 0.42, a = u.vel.angle(), px = u.x + $Mathf.range(r), py = u.y + $Mathf.range(r), f = u.floorOn();
        dirt.at(px, py, u.hitSize * 0.5 + 6, f == null ? $Color.gray : $Tmp.c1.set(f.mapColor).mul(1.15).cpy()); if($Math.random() < 0.8) spark.at(px, py, a + 180, $Color.white, new java.lang.Float(u.hitSize * 0.35 + 4)); if($Math.random() < 0.3) Fx.fallSmoke.at(px, py); if($Math.random() < 0.12) $Effect.scorch(px, py, $Math.min(9, $Math.round(u.hitSize / 9))); if(u.hitSize > 40) $Effect.shake(1.5, 5, u.x, u.y);
    }; }
})();
