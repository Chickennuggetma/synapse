// v23.5 (user): "fauna that are like snakes that have little digging claws and try to burrow and make their burrows, which they live in, and occasionally come out to attack something. Only spawn on sand" and "the little bees ... from now on make nests and try to
// defend their nests. And they spawn from the nests too". The nests are buildings of the Wild team (21), at least 40 tiles from every core; wild.js places them.
//   Stingfly Nest: keeps up to SWARM flies around it, one more every 14 s. Hit it and every fly of that nest goes for the nearest enemy.
//   Dunefang Burrow: two snakes live inside. Every 25-60 s one digs itself out, hunts on the sand for a while, and goes home; badly hurt, it digs in on the spot and wakes up at home. Now and then one digs a new burrow somewhere else.
const $Math = Math, $Vars = Vars, $Mathf = Mathf, $Time = Time, $Angles = Angles, $EventType = EventType, $Draw = Draw;
(function(){
const vis = require("vis"), WILD = Team.get(21), SWARM = 7, HOLES = 8, stats = {flies: 0, out: 0, home: 0, dug: 0, alarms: 0}, cl = (v, a, b) => $Math.max(a, $Math.min(b, v)); let FLY = null, SNAKE = null, R = {}, S = {};
const sandy = t => t != null && !t.solid() && t.build == null && /sand/.test(String(t.floor().name)) && !t.floor().isLiquid, grassy = t => t != null && !t.solid() && /grass|moss/.test(String(t.floor().name)) && !t.floor().isLiquid, dust = (x, y, n) => { if($Vars.headless) return; for(let i = 0; i < n; i++) Fx.mineBig.at(x + $Mathf.range(9), y + $Mathf.range(9), 0, Color.valueOf("d9b878")); };
const alive = u => u != null && !u.dead && u.isAdded(), calm = () => $Vars.net.client() || $Vars.state.isEditor() || require("wild").capturedSector();
/** whoever bothers a nest: the nearest unit, or else the nearest building */
const foe = (x, y, r, ground) => Units.closestTarget(WILD, x, y, r, boolf($c2(ground)), boolf($f3));
function base(name, size, hp, f){
    let b = extend(Wall, name, {setStats(){ this.super$setStats(); this.stats.remove(Stat.buildTime); }}); b.size = size; b.health = hp; b.update = true; b.solid = true; b.destructible = true; b.breakable = false; b.rebuildable = false; b.alwaysUnlocked = false; b.buildVisibility = BuildVisibility.sandboxOnly; b.category = Category.units; b.insulated = false; b.squareSprite = false; b.canOverdrive = false; b.drawTeamOverlay = false; b.targetable = true; b.underBullets = false; b.hasShadow = true;
    b.buildType = prov($c4(b, f));
    return b;
}
const NEST = base("stingfly-nest", 3, 900, (b, s) => {
    if(b.team != WILD) return; if(s.angry > 470 && s.mine.length){ stats.alarms++; let p = foe(b.x, b.y, 46 * 8, false); s.mine.forEach($c5(p)); }
    if((s.t -= $Time.delta * (s.angry > 0 ? 2.5 : 1)) > 0 || s.mine.length >= SWARM || FLY == null) return; s.t = 840; if(!require("wild").room(FLY)) return; hatch(b, s); });
function hatch(b, s){ let a = $Math.random() * 360, u = FLY.spawn(WILD, b.x + $Angles.trnsx(a, 9), b.y + $Angles.trnsy(a, 9)); u.rotation = a; R[u.id] = {nest: b, prey: null, look: 0}; s.mine.push(u); stats.flies++; if(!$Vars.headless) Fx.spawn.at(u.x, u.y); return u; }
const HOLE = base("dunefang-burrow", 2, 650, (b, s) => {
    if(b.team != WILD || s.inside <= 0 || SNAKE == null) return; if(s.angry > 0) s.t -= $Time.delta * 6; if((s.t -= $Time.delta) > 0) return; s.t = 1500 + $Math.random() * 2100; if(!require("wild").room(SNAKE)){ s.t = 600; return; } s.inside--; let p = foe(b.x, b.y, 46 * 8, true), a = p != null ? b.angleTo(p) : $Math.random() * 360, u = SNAKE.spawn(WILD, b.x + $Angles.trnsx(a, 4), b.y + $Angles.trnsy(a, 4)); u.rotation = a;
    R[u.id] = {nest: b, prey: p, look: 60, age: 0, hole: $Math.random() < 0.3}; s.mine.push(u); stats.out++; dust(b.x, b.y, 14); });
/** home of a unit that came from a nest; wild.js keeps it near that place. Flies without one (older saves) adopt the nearest nest */
function home(u){ let m = R[u.id]; if(m == null){ m = R[u.id] = {nest: null, prey: null, look: 0, age: 0, hole: true}; let t = u.type == SNAKE ? HOLE : NEST, best = 1e9; if(WILD.data() != null) WILD.data().getBuildings(t).each(cons(b => { let d = b.dst(u); if(d < best){ best = d; m.nest = b; } })); if(m.nest != null){ let q = m.nest.nest(); q.mine.push(u); if(t == HOLE) q.inside = $Math.max(0, q.inside - 1); } }      // v23.9: after loading a burrow counted two snakes inside besides those already out: two more with every load
 return m; }
function dig(u, m){ let b = m.nest; dust(u.x, u.y, 16); stats.home++; if(b != null && b.isAdded() && !b.dead) b.nest().inside++; u.remove(); delete S[u.id]; }
const V = new Vec2();
function snakeMove(ai){
    let u = ai.unit, m = home(u), b = m.nest != null && m.nest.isAdded() && !m.nest.dead ? m.nest : null, hx = b != null ? b.x : (m.hx = m.hx || u.x), hy = b != null ? b.y : (m.hy = m.hy || u.y); m.age = (m.age || 0) + $Time.delta;
    if(u.health < u.maxHealth * 0.4 && b != null){ dig(u, m); return; }
    if((m.look -= $Time.delta) <= 0){ m.look = 30; let p = foe(u.x, u.y, 24 * 8, true); m.prey = p != null && $Mathf.dst(p.x, p.y, hx, hy) < 50 * 8 ? p : null; }
    let p = m.prey; if(p != null && (p.dead === true || p.isAdded && !p.isAdded())) p = m.prey = null; let back = m.age > 2100;
    if(p != null && !back){ ai.target = p; go(ai, u, p.x, p.y, (p.block ? p.block.size * 4 : p.hitSize / 2) + 2); return; } ai.target = null;
    if(back && b != null){ if(u.within(b, 16)){ dig(u, m); return; } go(ai, u, b.x, b.y, 2); return; }
    if(m.age > 900 && !m.hole){ let t = u.tileOn(), n = WILD.data().getBuildings(HOLE); m.age -= 60; if(sandy(t) && n.size < HOLES && $Mathf.dst(u.x, u.y, hx, hy) > 9 * 8){ let q = place(HOLE, t.x, t.y); if(q != null){ m.hole = true; m.nest = q; q.nest().inside = 0; stats.dug++; dust(u.x, u.y, 24); dig(u, m); return; } } else if(m.age > 1500) m.hole = true; }
    if(m.tx === undefined || u.within(m.tx, m.ty, 12) || (m.wait -= $Time.delta) < 0){ m.wait = 260; for(let k = 0; k < 10; k++){ let a = $Math.random() * 360, r = (3 + $Math.random() * 13) * 8, x = hx + $Angles.trnsx(a, r), y = hy + $Angles.trnsy(a, r); if(sandy($Vars.world.tileWorld(x, y))){ m.tx = x; m.ty = y; break; } } if(m.tx === undefined){ m.tx = hx; m.ty = hy; } }
    go(ai, u, m.tx, m.ty, 4);
}
function go(ai, u, x, y, near){ let d = $Mathf.dst(u.x, u.y, x, y); if(d > near + u.hitSize * 0.5){ let a = $Angles.angle(u.x, u.y, x, y) + $Math.sin($Time.time / 11 + u.id) * (d > 30 ? 26 : 6); V.trns(a, u.speed()); u.movePref(V); u.lookAt(a); } else u.lookAt(x, y); }
/** puts a nest down around a tile if all its ground is free */
function place(block, x, y){ let t = $Vars.world.tile(x, y); if(t == null) return null; let o = block == HOLE ? 1 : 2; for(let i = -o; i <= o; i++) for(let j = -o; j <= o; j++){ let q = $Vars.world.tile(x + i, y + j); if(q == null || q.solid() || q.build != null || q.floor().isLiquid || block == HOLE && !/sand/.test(String(q.floor().name))) return null; if(q.block() != Blocks.air && !q.block().alwaysReplace) return null; } t.setNet(block, WILD, 0); return t.build; }
/** wild.js: a new home somewhere on the map. Returns true if it found a place */
function settle(block, far){ let w = $Vars.world.width(), h = $Vars.world.height(), most = block == HOLE ? HOLES : 6; if(WILD.data().getBuildings(block).size >= $Math.min(most, $Math.max(1, $Math.round(w * h / 22000)))) return false; for(let k = 0; k < 90; k++){ let x = 4 + $Math.floor($Math.random() * (w - 8)), y = 4 + $Math.floor($Math.random() * (h - 8)), t = $Vars.world.tile(x, y); if(t == null || t.solid() || !far(x, y)) continue; let b = place(block, x, y); if(b == null) continue; if(block == NEST) for(let i = 0; i < 4 && require("wild").room(FLY); i++) hatch(b, b.nest()); return true; } return false; }
Events.on($EventType.ContentInitEvent, () => { FLY = $Vars.content.unit("synapse-wild-stingfly"); SNAKE = $Vars.content.unit("synapse-wild-dunefang"); });
Events.on($EventType.WorldLoadEvent, () => { R = {}; S = {}; }); Events.on($EventType.UnitDestroyEvent, e => { delete R[e.unit.id]; delete S[e.unit.id]; });
// ------------------------------------------------------------------------------------------------ the snake's body: a trail of places the head has been
let REG = null; const GAP = 5.6, BODY = [["seg", 1], ["seg", 0], ["seg", 1], ["seg2", 0], ["seg2", 0], ["tail", 0]];
Events.on($EventType.ClientLoadEvent, () => { if($Vars.headless) return; REG = {}; ["seg", "seg2", "tail", "claw"].forEach($f6); });
Events.run(Trigger.draw, () => { if(REG == null || SNAKE == null || !$Vars.state.isGame()) return; $t1(); });
HOLE.solid = false; HOLE.hasShadow = false;       // a hole: everybody can walk over it (a snake inside a solid block would die)
module.exports = {nest: NEST, hole: HOLE, settle: settle, place: place, hatch: hatch, home: home, snakeMove: snakeMove, sandy: sandy, grassy: grassy, stats: stats};
function $t1(){ try{ $b1(); }catch(e){ $Draw.reset(); if($Math.random() < 0.01) Log.err("[Synapse] dunefang: " + e); } }
function $b1(){ vis.ofType(SNAKE, $f7); $Draw.reset(); }
function $c2(ground){ return o => o.team != WILD && !o.dead && (!ground || !o.isFlying()); }
function $f3(b){ return (b.team != WILD && b.team != Team.derelict); }
function $c4(b, f){ return () => { let s = {t: 120 + $Math.random() * 200, hp: -1, mine: [], inside: 2, angry: 0}; return extend(Wall.WallBuild, b, {
        nest(){ return s; }, drawTeam(){}, updateTile(){ if(s.hp < 0) s.hp = this.health; if(this.health < s.hp - 0.5){ s.angry = 480; } s.hp = this.health; if(s.angry > 0) s.angry -= $Time.delta; else if(this.health < this.maxHealth) this.heal(this.maxHealth * 0.0001 * $Time.delta); if(calm()) return; s.mine = s.mine.filter(alive); try{ f(this, s); }catch(e){ Log.err("[Synapse] nest: " + e); } } }); }; }
function $c5(p){ return u => { let m = R[u.id]; if(m != null && p != null){ m.prey = p; m.look = 200; } }; }
function $f6(k){ REG[k] = Core.atlas.find("synapse-wild-dunefang-" + k); }
function $f7(u){ if(!alive(u)) return; let s = S[u.id]; if(s == null){ s = S[u.id] = {p: []}; for(let i = 0; i < 24; i++) s.p.push([u.x - $Angles.trnsx(u.rotation, i * 2), u.y - $Angles.trnsy(u.rotation, i * 2)]); } let P = s.p;
    let d = $Mathf.dst(P[0][0], P[0][1], u.x, u.y); if(d > 60){ delete S[u.id]; return; } while(d > 2){ let k = 2 / d; P.unshift([P[0][0] + (u.x - P[0][0]) * k, P[0][1] + (u.y - P[0][1]) * k]); P.pop(); d = $Mathf.dst(P[0][0], P[0][1], u.x, u.y); }
    let at = D => { let f = $Math.max(0, (D - d) / 2), i = $Math.min(22, $Math.floor(f)), q = $Math.min(1, f - i), a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; }, pr = [u.x, u.y], hit = cl(u.hitTime, 0, 1), go_ = $Math.min(1, u.vel.len() * 2), L = [];
    for(let i = 0; i < BODY.length; i++){ let q = at((i + 1) * GAP + 1.5), a = $Angles.angle(q[0], q[1], pr[0], pr[1]); L.push([q[0], q[1], a]); pr = q; }
    for(let i = BODY.length - 1; i >= 0; i--){ let q = L[i], b = BODY[i], r = REG[b[0]], w = r.width * r.scl(), h = r.height * r.scl(); $Draw.z(Layer.groundUnit - 1.2 - i * 0.001); $Draw.color(0, 0, 0, 0.2); $Draw.rect(r, q[0] - 1.6, q[1] - 1.6, w, h, q[2] - 90); $Draw.color(); $Draw.mixcol(Color.white, hit);
        if(b[1]){ let c = REG.claw, cw = c.width * c.scl() * 0.8, ch = c.height * c.scl() * 0.8, t = $Time.time / 4 + i * 1.6 + u.id; for(let e = -1; e <= 1; e += 2){ let sw = $Math.sin(t + (e > 0 ? 0 : $Math.PI)) * 30 * go_ - 8, x = q[0] + $Angles.trnsx(q[2] - 90, e * 4.6), y = q[1] + $Angles.trnsy(q[2] - 90, e * 4.6), aa = q[2] - 90 + e * sw; $Draw.rect(c, x + $Angles.trnsx(aa, e * 2.6), y + $Angles.trnsy(aa, e * 2.6), cw * e, ch, aa); } }
        $Draw.rect(r, q[0], q[1], w, h, q[2] - 90); $Draw.mixcol(); } }
})();
