// v18.3 (user: "have the nukes mounted on the bottom instead, and where you can see them dropping a little bit before starting to fly"): the Simurgh's nukes hang under its wings and
// its belly. Let go, one falls for most of a second, nose tipping down, its shadow catching up with it; then the motor lights and it flies off as the missile it always was
const $Draw = Draw, $EventType = EventType, $Vars = Vars;
(function(){
const NAME = "synapse-simurgh-striker", T = 46, H = require("height"); let ST = null, reg = null, bad = 0, stats = {drops: 0, lit: 0};
const oops = (n, e) => { if(bad++ < 4) Log.err("[Synapse] nukedrop " + n + ": " + e + " " + (e.lineNumber || "")); }, D = {};
const lit = new Effect(34, 200, cons(e => { let s = 1 - e.fin(); $Draw.color(Color.white, Pal.lightOrange, e.fin()); Drawf.tri(e.x, e.y, 13 * s, 70 * s, e.rotation + 180); $Draw.color(Color.gray); $Draw.alpha(0.7 * s); Angles.randLenVectors(e.id, 14, 10 + 46 * e.finpow(), e.rotation + 180, 50, new Floatc2({get: $c4(e)})); $Draw.color(); }));
const B = extend(BulletType, 0, 0, {
    init(b){ if(b === undefined){ this.super$init(); return; } this.super$init(b); $t1(b); },
    draw(b){ let s = D[b.id]; if(s === undefined || reg == null) return; let k = b.time / T, f = k * k, w = reg.width * reg.scl(), h = reg.height * reg.scl(), sc = 1 - 0.17 * f, sh = (s.z * 0.28) * (1 - f * 0.45), r = s.rot - 90 + s.tip * f * 3;
        $Draw.z(Layer.flyingUnitLow - 0.6); $Draw.color(0, 0, 0, 0.24); $Draw.rect(reg, b.x - sh, b.y - sh, w * 0.95, h * 0.95, r); $Draw.color(); $Draw.z(Layer.flyingUnitLow - 0.5); $Draw.rect(reg, b.x, b.y - f * 7, w * sc, h * sc * (1 - 0.1 * f), r); },
    drawLight(b){},
    despawned(b){ let s = D[b.id]; delete D[b.id]; if(s === undefined || ST == null) return; return $t2(b, s); }
});
B.lifetime = T; B.collides = B.collidesTiles = B.hittable = B.absorbable = B.reflectable = B.keepVelocity = false; B.rangeOverride = 1300; B.despawnEffect = B.hitEffect = B.shootEffect = B.smokeEffect = Fx.none; B.drawSize = 200; B.lightOpacity = 0;
Events.on($EventType.ContentInitEvent, () => { $t3(); });
Events.on($EventType.ClientLoadEvent, () => { if(ST != null) reg = ST.region; }); Events.on($EventType.WorldLoadEvent, () => { for(let k in D) delete D[k]; });
module.exports = {stats: stats, bad: () => bad, bullet: B};
function $t1(b){ try{ $b1(b); }catch(e){ oops("init", e); } }
function $b1(b){ let o = b.owner; stats.drops++; D[b.id] = {b: b, rot: o instanceof Unit ? o.rotation : b.rotation(), z: o instanceof Unit ? Math.max(60, H.height(o)) : 120, tip: Math.random() < 0.5 ? 1 : -1}; if(o instanceof Unit) b.vel.set(o.vel).scl(0.9); }
function $t2(b, s){ try{ return $b2(b, s); }catch(e){ oops("light", e); } }
function $b2(b, s){ let y = b.y - 7; lit.at(b.x, y, s.rot); Sounds.shootMissileLarge.at(b.x, y, 0.55, 1); Effect.shake(5, 14, b.x, y); if($Vars.net.client()) return; stats.lit++;
        let u = ST.create(b.team); u.set(b.x, y); u.rotation = s.rot; u.vel.set(b.vel); if(u.controller() instanceof MissileAI && b.owner instanceof Unit) u.controller().shooter = b.owner; u.add(); }
function $t3(){ try{ $b3(); }catch(e){ oops("content", e); } }
function $b3(){ ST = $Vars.content.unit(NAME); let t = $Vars.content.unit("synapse-simurgh"); t.weapons.each(cons($f5)); H.skip(B); }
function $c4(e){ return (x, y) => { Fill.circle(e.x + x, e.y + y, 2 + 6 * e.fin()); }; }
function $f5(w){ if(String(w.name).indexOf("simurgh-nuke") >= 0) w.bullet = B; }
})();
