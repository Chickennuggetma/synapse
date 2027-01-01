// v18.4 (user: "there's got to be a way to counter that ... I might do more 4-dimensional units in the future"): the Plumb Line. Inside its circle there is no way out of our world.
//   Whatever has four dimensions and comes near, also somebody who is outside and can't be seen, is pulled back in to w = 0 and held there: it can be seen and hit. Hyperspheres are pressed flat.
//   Holding is hard work: one Plumb Line lasts about 12 seconds, then it has to cool down. Two or more take turns or hold together for longer.
// Any future unit with four dimensions joins with `kind(f)`: f calls back with {u, w, pin(strength), out}
const $Math = Math, $Color = Color, $Vars = Vars, $EventType = EventType, $Time = Time, $Draw = Draw, $Lines = Lines, $Angles = Angles, $Mathf = Mathf;
(function(){
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), R = 272, HOLD = 720, COOL = 480, H = require("hypershape"), VIOLET = $Color.valueOf("b98cff"), TEAL = $Color.valueOf("6fe3d4"), PALE = $Color.valueOf("f1ecff"), HOT = $Color.valueOf("ff8a5c");
let B = null, L = [], A = {}, KINDS = [], tick = 0, bad = 0; const stats = {held: 0, caught: 0, spheres: 0, burnt: 0}, oops = (n, e) => { if(bad++ < 4) Log.err("[Synapse] plumb line " + n + ": " + e + " " + (e.lineNumber || "")); };
const snd = {}, say = (n, x, y, p, v) => { if($Vars.headless) return; if(snd[n] === undefined){ $t1(n); } snd[n].at(x, y, p, v); };
Events.on($EventType.ContentInitEvent, () => { B = $Vars.content.block("synapse-plumb-line"); }); const clear = () => { L = []; A = {}; tick = 0; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);
const st = b => { let s = A[b.id]; return s !== undefined && s.b == b ? s : (A[b.id] = {b: b, heat: 0, out: 0, on: 0, G: [], M: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], ring: 0}); };
const works = s => s.out <= 0 && s.b.efficiency > 0.4 && s.b.enabled;
Events.run(Trigger.update, () => { if(B == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = $Time.delta; return $t2(dt); });
/** is this place held flat against somebody of this team? (for what comes out of the fourth dimension without being a unit) */
function flat(team, x, y){ for(let i = 0; i < L.length; i++){ let b = L[i], s = A[b.id]; if(s !== undefined && b.team != team && b.isAdded() && works(s) && b.within(x, y, R)){ stats.spheres++; return b; } } return null; }
const caught = new Effect(50, 500, cons(e => { let b = e.data, k = Interp.pow3Out.apply(e.fin()); for(let i = 0; i < 4; i++){ $Draw.color(PALE, e.color, e.fin()); $Lines.stroke(5 * e.fout()); $Lines.poly(e.x, e.y, 4, 190 * (1 - k) + 40 + i * 14, i * 22.5 + 90 * k); } $Lines.stroke(6 * e.fout()); $Lines.line(b.x, b.y, e.x, e.y); for(let i = 0; i < 18; i++){ let a = i * 20 + e.id, d = 150 * (1 - k); $Lines.stroke(2 * e.fout()); $Lines.lineAngle(e.x + $Angles.trnsx(a, d + 30), e.y + $Angles.trnsy(a, d + 30), a, 24 * e.fout()); } $Draw.color(); }));

// what one sees: a small tesseract turns over the pit, its inner cube and its outer cube change places; while it holds something, it is drawn flat and taut lines run to what it holds
const C = [], ED = []; for(let i = 0; i < 16; i++) C.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]); for(let i = 0; i < 16; i++) for(let b = 1; b < 16; b <<= 1) if(!(i & b)) ED.push([i, i | b, b == 8]);
Events.run(Trigger.draw, () => { if(B == null || L.length == 0 || $Vars.headless || !$Vars.state.isGame()) return; $t3(); });
module.exports = {kind: f => { KINDS.push(f); }, flat: flat, stats: stats, bad: () => bad, state: () => A, list: () => L, R: R, HOLD: HOLD, COOL: COOL};
function $t1(n){ try{ $b1(n); }catch(e){ snd[n] = Sounds.none; } }
function $b1(n){ snd[n] = Sounds[n] || $Vars.tree.loadSound(n); }
function $t2(dt){ try{ return $b2(dt); }catch(e){ oops("update", e); } }
function $b2(dt){
    if((tick -= dt) <= 0){ tick = 40; L = []; $Vars.state.teams.getActive().each(cons($f4)); for(let id in A) if(!A[id].b.isAdded()) delete A[id]; } if(L.length == 0) return;
    L.forEach($c5(dt)); L.forEach($f6);
}
function $t3(){ try{ $b3(); }catch(e){ $Draw.reset(); oops("draw", e); } }
function $b3(){ let c = Core.camera, p = $Vars.state.isPaused();
    L.forEach($c7(c, p)); $Draw.reset();
}
function $f4(d){ let q = d.getBuildings(B); for(let i = 0; i < q.size; i++) L.push(q.get(i)); }
function $c5(dt){ return b => { if(!b.isAdded()) return; let s = st(b), had = s.G.length; s.G = []; if(s.out > 0){ s.out -= dt; s.on = $Math.max(0, s.on - dt / 30); return; } s.on = cl(s.on + (works(s) ? dt : -dt) / 60, 0, 1); if(!works(s)) return;
        KINDS.forEach($c8(b, s, dt));
        if(s.G.length > 0){ s.heat += dt / HOLD; stats.held += dt; s.ring = $Math.min(1, s.ring + dt / 12); if(s.heat >= 1){ s.heat = 1; s.out = COOL; stats.burnt++; s.G = []; say("explosionArtillery", b.x, b.y, 1.4, 0.6); if(!$Vars.headless) for(let i = 0; i < 6; i++) Fx.smokeCloud.at(b.x + $Mathf.range(12), b.y + $Mathf.range(12)); } }else{ s.heat = $Math.max(0, s.heat - dt / COOL); s.ring = $Math.max(0, s.ring - dt / 40); }
    }; }
function $f6(b){ let s = A[b.id]; if(s !== undefined && s.out > 0) s.heat = cl(s.out / COOL, 0, 1); }
function $c7(c, p){ return b => { let s = A[b.id]; if(s === undefined || !b.isAdded() || $Math.abs(b.x - c.position.x) > c.width / 2 + R || $Math.abs(b.y - c.position.y) > c.height / 2 + R) return; let dt = p ? 0 : $Time.delta, hold = s.ring, o = s.on, q = s.M; H.turn(q, 0, 3, 0.016 * dt * (1 + hold * 2)); H.turn(q, 1, 2, 0.011 * dt); H.turn(q, 0, 1, 0.006 * dt); if((s.n = (s.n || 0) + 1) % 200 == 0) H.tidy(q);
        $Draw.z(Layer.effect); let col = Tmp.c3.set(VIOLET).lerp(HOT, s.heat * s.heat), P = C.map($c9(q, hold, b));
        if(o > 0) ED.forEach($c10(P, col, o));
        $Draw.color(col); $Draw.alpha(o * (0.16 + 0.5 * hold)); $Lines.stroke(1 + 1.6 * hold); $Lines.dashCircle(b.x, b.y, R); if(hold > 0){ let k = ($Time.time * 0.012) % 1; $Draw.alpha(hold * 0.4 * (1 - k)); $Lines.stroke(3 * (1 - k)); $Lines.poly(b.x, b.y, 4, R * (1 - k), 45); }
        s.G.forEach($c11(s, col, b)); }; }
function $c8(b, s, dt){ return f => f($c12(b, s, dt)); }
function $c9(q, hold, b){ return v => { let w = H.dot(q[3], v), k = 7.5 / (2.6 - w * 0.75 * (1 - hold * 0.9)), z = H.dot(q[2], v); return [b.x + H.dot(q[0], v) * k * 2.4, b.y + 4 + H.dot(q[1], v) * k * 2.4 + z * 1.6 * (1 - hold), w]; }; }
function $c10(P, col, o){ return e => { let a = P[e[0]], d = P[e[1]]; $Draw.color(col, e[2] ? TEAL : PALE, 0.35); $Draw.alpha(o * (0.55 + 0.25 * (a[2] + d[2]) / 2)); $Lines.stroke(e[2] ? 0.8 : 1.3); $Lines.line(a[0], a[1], d[0], d[1]); }; }
function $c11(s, col, b){ return g => { let u = g.u; for(let i = 0; i < 4; i++){ let a = i * 90 + 45 + $Math.sin($Time.time * 0.05) * 5, r = 52, x = u.x + $Angles.trnsx(a, r), y = u.y + $Angles.trnsy(a, r), j = $Mathf.range(1.6 * s.heat * 3); $Draw.color(col, $Color.white, 0.4 + 0.3 * $Math.sin($Time.time * 0.7 + i)); $Draw.alpha(0.9); $Lines.stroke(1.6); $Lines.line(b.x + $Angles.trnsx(a, 9), b.y + $Angles.trnsy(a, 9), x + j, y - j); Drawf.tri(x, y, 7, 15, a + 180); } }; }
function $c12(b, s, dt){ return o => { let u = o.u; if(u.team == b.team || u.dead || !u.isAdded() || !b.within(u, R)) return; s.G.push(o); o.pin(dt, b); if(o.fresh){ stats.caught++; caught.at(u.x, u.y, b.angleTo(u), o.w > 0 ? VIOLET : TEAL, b); say("event-horizon-fire", u.x, u.y, 1.3, 1); Effect.shake(12, 24, u.x, u.y); } }; }
})();
