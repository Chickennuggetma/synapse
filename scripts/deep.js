// v19.4 (wish: "some parts of Oblivion should also be like 4-dimensional ... they can go into the 4th dimension and hurt anything that's in there ... visually disappear from our reality when they go in"):
// the loose limbs of an Oblivion slide out of our world along w. What is left of a limb here is only the piece that still crosses w = 0, with a burning seam where it leaves, and then nothing. Out there they
// look for whoever hides outside (an Octaplex, its hyperspheres and shards) and cut it to pieces where no gun can reach. A Plumb Line of the enemy keeps them in our world.
const $Math = Math, $Color = Color, $Draw = Draw, $Lines = Lines, $Vars = Vars, $EventType = EventType;
(function(){
const Waking = require("profiler").only(["oblivion"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), DR = require("drift"), OC = require("octaplex"), AN = require("anchor"), cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), SENSE = 1100, TRIP = 34, DMG = 5200, EVERY = 26; let OB = null, S = {}, bad = 0; const stats = {trips: 0, hits: 0, spheres: 0, dealt: 0};
const VIOLET = $Color.valueOf("b98cff"), TEAL = $Color.valueOf("6fe3d4"), PALE = $Color.valueOf("f1ecff");
// what one sees in our world of a blow that lands outside it: thin cracks that open and shut
const glimpse = new Effect(38, 400, cons(e => { let R = new Rand(e.id), k = e.fin(), w = $Math.sin($Math.PI * $Math.pow(k, 0.6)); for(let i = 0; i < 5; i++){ let a = e.rotation + R.range(50), x = e.x + R.range(34), y = e.y + R.range(34), L = R.random(26, 74), px = x, py = y; for(let j = 0; j < 3; j++){ let b = a + R.range(38), nx = px + Angles.trnsx(b, L / 3), ny = py + Angles.trnsy(b, L / 3); $Draw.color(e.color, 0.9); $Lines.stroke(5.5 * w * (1 - j * 0.28)); $Lines.line(px, py, nx, ny); $Draw.color(PALE); $Lines.stroke(2 * w * (1 - j * 0.28)); $Lines.line(px, py, nx, ny); px = nx; py = ny; } } Drawf.light(e.x, e.y, 110, e.color, w * 0.7); $Draw.color(); })); glimpse.layer = Layer.flyingUnit + 0.8;
function state(u){ let s = S[u.id], d = DR.state(u); if(d == null) return null; if(s !== undefined && s.u == u && s.d == d) return s; return S[u.id] = {u: u, d: d, next: 60 * (3 + $Math.random() * 4), L: d.l.map($f2)}; }
/** everything of the enemy that lives in four dimensions and is near: [x, y, unit or null, sphere or null, how far out] */
function prey(u){ let L = []; vis.ofType(OC.type, $c3(u, L)); OC.spheres().forEach($c4(u, L)); return L; }
function send(s, n, long){ let F = s.L.filter($f5); for(let k = 0; k < n && F.length > 0; k++){ let l = F.splice($Math.floor($Math.random() * F.length), 1)[0]; l.want = 1; l.t = long; l.sg = $Math.random() < 0.5 ? 1 : -1; l.hit = EVERY * $Math.random(); stats.trips++; } }
function think(u, dt){
    let s = state(u); if(s == null) return; let held = AN.flat(u.team, u.x, u.y) != null, P = null; if((s.look = (s.look || 0) - dt) <= 0){ s.look = 15; s.P = prey(u); } P = s.P || [];
    if((s.next -= dt) <= 0){ s.next = 60 * (P.length > 0 ? 1.5 + $Math.random() * 1.5 : 5 + $Math.random() * 6); if(!held) send(s, P.length > 0 ? 3 : 1 + $Math.floor($Math.random() * 2), 60 * (P.length > 0 ? 6 : 2.5 + $Math.random() * 3)); }
    s.L.forEach(l => {
        if(held) l.want = 0; let old = l.out; l.out = cl(l.out + (l.want ? dt : -dt) / TRIP, 0, 1); s.d.l[l.i].w = l.out; s.d.l[l.i].ws = l.sg; if(!$Vars.headless && (old < 1 && l.out >= 1 || old > 0 && old < 0.1 && l.out <= 0)) Sounds.shockBullet.at(u.x, u.y, 1.7 + $Math.random() * 0.3, 0.12);
        if(l.want == 0) return; if((l.t -= dt) <= 0 && P.length == 0){ l.want = 0; return; } if(l.t < -60 * 6) l.want = 0; if(l.out < 1 || (l.hit -= dt) > 0) return; l.hit = EVERY * (0.8 + $Math.random() * 0.5);
        // out there it strikes: whatever is farthest from our world first, nobody else can reach that
        let b = null; P.forEach(q => { let ok = q[2] != null ? !q[2].dead && q[2].isAdded() : OC.spheres().indexOf(q[3]) >= 0; if(ok && (b == null || q[4] > b[4])) b = q; }); if(b == null) return; let x = b[2] != null ? b[2].x : b[3].x, y = b[2] != null ? b[2].y : b[3].y; stats.hits++;
        if(b[2] != null){ if(!$Vars.net.client()){ let h = b[2].health; b[2].damagePierce(DMG); stats.dealt += h - b[2].health; } }else{ b[3].r *= 0.6; if(b[3].r < 40){ let i = OC.spheres().indexOf(b[3]); if(i >= 0) OC.spheres().splice(i, 1); stats.spheres++; } }
        if(!$Vars.headless){ glimpse.at(x, y, $Math.random() * 360, l.sg > 0 ? VIOLET : TEAL); Sounds.shockBullet.at(x, y, 0.8 + $Math.random() * 0.5, 0.35); }
    });
}
// an Octaplex feels them coming, like everything else that hurts out there
OC.harms.push((u, harm) => { for(let id in S){ let s = S[id]; if(s.u.team == u.team || s.u.dead) continue; let n = 0; s.L.forEach(l => { if(l.out > 0.5) n++; }); if(n > 0 && s.u.within(u, SENSE)) harm(s.u.x, s.u.y, 200 + n * 60); } });
Events.on($EventType.ContentInitEvent, () => { OB = $Vars.content.unit("synapse-oblivion"); }); const clear = () => { S = {}; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);
Waking.run(Trigger.update, () => { if(OB == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; $t1(); });
module.exports = {state: state, send: send, stats: stats, bad: () => bad, glimpse: glimpse};
function $t1(){ try{ $b1(); }catch(e){ if(bad++ < 3) Log.err("[Synapse] deep: " + e + " " + (e.lineNumber || "")); } }
function $b1(){ let dt = Time.delta; vis.ofType(OB, $c6(dt)); for(let id in S) if(S[id].u.dead || !S[id].u.isAdded()) delete S[id]; }
function $f2(q, i){ return ({i: i, out: 0, want: 0, sg: 1, hit: 0, t: 0}); }
function $c3(u, L){ return o => { if(o.team != u.team && !o.dead && o.within(u, SENSE)) L.push([o.x, o.y, o, null, OC.outside(o)]); }; }
function $c4(u, L){ return q => { if(q.team != u.team && u.within(q.x, q.y, SENSE)) L.push([q.x, q.y, null, q, 1]); }; }
function $f5(l){ return (l.want == 0 && l.out <= 0); }
function $c6(dt){ return u => { if(!u.dead) think(u, dt); }; }
})();
