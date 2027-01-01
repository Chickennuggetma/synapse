// v19.3: the loose limbs of the great Flares (Totality, Occultation, Oblivion). Nothing holds them: each has its own slow frame that turns after the hull, an offset that
// falls behind the flight and swings back, a slow bob and a tilt of its own. They stay at the sides, never in front. When the animal dies they tumble away on their own.
// Kept in the unit's own frame, so that whatever draws the unit somewhere else (exits.js, oblivion-dread.js) can draw them with it: paint(u, layer, shadows).
const $Math = Math, $EventType = EventType, $Mathf = Mathf, $Angles = Angles, $Draw = Draw, $Layer = Layer, $Color = Color, $Lines = Lines, $Time = Time, $Vars = Vars, $Log = Log;
(function(){
const vis = require("vis"), DATA = require("drift-data"), NAMES = Object.keys(DATA), cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), D2R = $Math.PI / 180;
let T = {}, S = {}, tick = 0, bad = 0, stats = {lag: 0, turn: 0};
const wrap = a => { while(a > 180) a -= 360; while(a < -180) a += 360; return a; };
Events.on($EventType.ContentInitEvent, () => NAMES.forEach($f4));
function state(u){
    let s = S[u.id]; if(s !== undefined && s.u == u) return s; let k = T[u.type.id]; if(k === undefined) return null;
    return S[u.id] = {u: u, k: k, x: u.x, y: u.y, rot: u.rotation, t: $Math.random() * 400, gone: 0, l: k.L.map($f5)};
}
/** one step of all limbs of one unit; dt in seconds. a = how far the limb's frame is behind the hull (degrees), x, y = offset in world directions */
function move(u, s, dt){
    let k = s.k, dx = u.x - s.x, dy = u.y - s.y, dr = wrap(u.rotation - s.rot); s.x = u.x; s.y = u.y; s.rot = u.rotation; s.t += dt; if(dx * dx + dy * dy > 1e4) dx = dy = 0;
    let vx = dx / dt, vy = dy / dt, top = $Math.max(6, k.t.speed * 60), far = k.size * 0.085 / top, v = $Math.sqrt(vx * vx + vy * vy), m = v > top * 1.4 ? top * 1.4 / v : 1, n = $Math.ceil(dt * 60), d = dt / n, max = k.size * 0.13, c = $Math.cos(-(u.rotation - 90) * D2R), z = $Math.sin(-(u.rotation - 90) * D2R); vx *= m; vy *= m;
    for(let j = 0; j < s.l.length; j++){
        let q = s.l[j], L = k.L[j], w = q.w, lo = L.sd > 0 ? -17 : -32, hi = L.sd > 0 ? 32 : 17;      // a limb may be left behind a long way, but hardly get ahead: that keeps the front free
        for(let i = 0; i < n; i++){
            q.a -= dr / n; q.va += (-w * w * 4 * q.a - 2.5 * w * q.va) * d; q.a += q.va * d; if(q.a < lo || q.a > hi){ q.a = cl(q.a, lo, hi); q.va *= 0.5; }
            q.vx += (-w * w * 3 * (q.x + vx * far) - 1.5 * w * q.vx) * d; q.vy += (-w * w * 3 * (q.y + vy * far) - 1.5 * w * q.vy) * d; q.x += q.vx * d; q.y += q.vy * d; let g = $Math.sqrt(q.x * q.x + q.y * q.y); if(g > max){ q.x *= max / g; q.y *= max / g; }
            let side = (q.vx * c - q.vy * z) / k.size, goal = 6 * $Math.sin(s.t * 0.9 + L.ph) - cl(side * 130, -24, 24) + q.a * 0.5; q.vr += (9 * (goal - q.r) - 3.6 * q.vr) * d; q.r += q.vr * d;
        }
        stats.lag = $Math.max(stats.lag, $Math.sqrt(q.x * q.x + q.y * q.y) / k.size); stats.turn = $Math.max(stats.turn, $Math.abs(q.a));
    }
}
/** where a limb is now: [x, y, rotation, size] */
function place(u, s, j, out){
    let q = s.l[j], L = s.k.L[j], z = s.k.size, t = s.t, r = u.rotation - 90 + q.a, back = z * 0.03, hx = L.x + L.sd * z * 0.02 + $Math.sin(t * 1.1 + L.ph) * z * 0.012 + $Math.sin(t * 0.47 + L.ph * 2) * z * 0.01, hy = L.y - back + $Math.sin(t * 0.83 + L.ph * 1.7) * z * 0.024, turn = u.rotation - s.rot;
    let ox = q.x, oy = q.y; if(turn != 0){ let c = $Mathf.cosDeg(turn), n = $Mathf.sinDeg(turn); ox = q.x * c - q.y * n; oy = q.x * n + q.y * c; }
    out[0] = u.x + $Angles.trnsx(r, hx, hy) + ox; out[1] = u.y + $Angles.trnsy(r, hx, hy) + oy; out[2] = r + q.r; out[3] = 1 + 0.03 * $Math.sin(t * 0.7 + L.ph); return out;
}
let P = [0, 0, 0, 1];
function paint(u, z, shadows){
    let s = state(u); if(s == null) return; let L = s.k.L, up = u.elevation;
    for(let pass = shadows ? 0 : 1; pass < 2; pass++){
        if(pass == 0){ $Draw.z($Math.min($Layer.darkness, z - 1)); $Draw.color(0, 0, 0, 0.22); }else{ $Draw.z(z); $Draw.color(); }
        for(let j = 0; j < L.length; j++){ let q = L[j]; if(q.r == null) q.r = Core.atlas.find(q.name); if(!q.r.found()) continue; place(u, s, j, P); let k = q.r.scl() * P[3], e = pass == 0 ? 10 + 36 * up + 5 * $Math.sin(s.t * 0.7 + q.ph) : 0; let out = s.l[j].w || 0; if(out >= 0.985) continue; if(out > 0) piece(q, P, k, e, out, s.l[j].ws, pass, z); else $Draw.rect(q.r, P[0] - e * 0.6, P[1] - e, q.r.width * k * q.sd, q.r.height * k, P[2]); }
    }
    $Draw.color();
}
/** v19.4 (deep.js): a limb on its way out of our world: only the piece that still crosses it is there, and a burning seam where it leaves */
let CUT = null; const VI = $Color.valueOf("b98cff"), TE = $Color.valueOf("6fe3d4");
function piece(q, P, k, e, out, sg, pass, z){
    if(CUT == null) CUT = new TextureRegion(); CUT.set(q.r); let v = CUT.v, v2 = CUT.v2, H = q.r.height * k, W = q.r.width * k, a = P[2] + 90, L = H * (1 - out), dir = sg > 0 ? 1 : -1; if(sg > 0) CUT.v2 = v2 - (v2 - v) * out; else CUT.v = v + (v2 - v) * out;
    let o = dir * H * out / 2, x = P[0] - e * 0.6 + $Angles.trnsx(a, o), y = P[1] - e + $Angles.trnsy(a, o); $Draw.rect(CUT, x, y, W * q.sd, L, P[2]); if(pass == 0) return;
    let sx = x - dir * $Angles.trnsx(a, L / 2), sy = y - dir * $Angles.trnsy(a, L / 2), w = W * 0.5 * $Math.min(1, $Math.sin($Math.PI * $Math.min(0.92, $Math.max(0.08, out))) * 1.3); $Draw.z(z + 0.0005); $Draw.blend(Blending.additive); $Draw.color(sg > 0 ? VI : TE, 0.8); $Lines.stroke(7); $Lines.lineAngleCenter(sx, sy, P[2], w * 1.3); $Draw.color($Color.white, 0.9); $Lines.stroke(2.4); $Lines.lineAngleCenter(sx, sy, P[2], w); for(let i = 0; i < 5; i++){ let f = (($Time.time / 22 + i * 0.37) % 1), g = (((i * 0.618 + q.ph) % 1) - 0.5) * w; $Draw.color(sg > 0 ? VI : TE, 1 - f); $Lines.stroke(2 * (1 - f)); $Lines.lineAngle(sx + $Angles.trnsx(P[2], g), sy + $Angles.trnsy(P[2], g), a + 180 * (dir > 0 ? 1 : 0), 26 * f + 4); } $Draw.blend(); $Draw.color(); $Draw.z(z);
}
/** a limb nobody holds together any more: it tumbles away, dims and is gone */
const fall = new Effect(170, 700, cons(e => { let q = e.data, f = e.fin(), g = e.finpow(), k = q.r.scl() * (1 - 0.35 * f), o = 24 * (1 - f); $Draw.z($Layer.flyingUnitLow - 0.1); let x = e.x + q.vx * g, y = e.y + q.vy * g, a = e.rotation + q.spin * g, w = q.r.width * k * q.sd, h = q.r.height * k, al = $Math.min(1, e.fout() * 2.2); $Draw.color(0, 0, 0, 0.2 * al); $Draw.rect(q.r, x - o * 0.6, y - o, w, h, a); $Draw.color($Color.white, $Color.gray, f); $Draw.alpha(al); $Draw.rect(q.r, x, y, w, h, a); $Draw.color(); }));
Events.on($EventType.UnitDestroyEvent, e => { return $t1(e); });
const clear = () => { S = {}; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);
Events.run(Trigger.update, () => { if($Vars.headless || !$Vars.state.isGame() || $Vars.state.isPaused()) return; $t2(); });
Events.run(Trigger.draw, () => { if($Vars.headless) return; $t3(); });
module.exports = {paint: paint, state: state, place: place, stats: stats, bad: () => bad};
function $t1(e){ try{ return $b1(e); }catch(x){ if(bad++ < 3) $Log.err("[Synapse] drift: " + x); } }
function $b1(e){
    let u = e.unit; if($Vars.headless || T[u.type.id] === undefined || /occultation|oblivion/.test(u.type.name)) return;      // those two leave in their own way, limbs included (exits.js)
    let s = state(u), L = s.k.L;
    for(let j = 0; j < L.length; j++){ if(L[j].r == null || !L[j].r.found()) continue; place(u, s, j, P); let a = $Angles.angle(u.x, u.y, P[0], P[1]) + $Mathf.range(25), v = s.k.size * (0.1 + $Math.random() * 0.16); fall.at(P[0], P[1], P[2], {r: L[j].r, sd: L[j].sd, vx: $Angles.trnsx(a, v), vy: $Angles.trnsy(a, v), spin: $Mathf.range(110)}); }
}
function $t2(){ try{ $b2(); }catch(x){ if(bad++ < 3) $Log.err("[Synapse] drift: " + x + " " + (x.lineNumber || "")); } }
function $b2(){
    let dt = cl($Time.delta, 0.05, 8) / 60; for(let i in T) vis.ofType(T[i].t, $c6(dt));
    if((tick += $Time.delta) > 600){ tick = 0; for(let i in S) if(S[i].u.dead || !S[i].u.isAdded()) delete S[i]; }
}
function $t3(){ try{ $b3(); }catch(x){ $Draw.reset(); if(bad++ < 3) $Log.err("[Synapse] drift draw: " + x); } }
function $b3(){
    let c = Core.camera; for(let i in T){ let k = T[i]; if(k.script) continue; vis.ofType(k.t, $c7(c, k)); }
    $Draw.reset();
}
function $f4(n){
    let t = $Vars.content.unit("synapse-" + n); if(t == null) return; if(vis.track) vis.track(t); let size = 0, L = []; DATA[n].forEach((q, i) => { size = $Math.max(size, $Math.abs(q[0]) * 2); [1, -1].forEach($c8(L, q, i, n)); });
    T[t.id] = {t: t, L: L, size: size, script: n == "oblivion"};       // the Oblivion is painted by oblivion2.js, limbs included
}
function $f5(q){ return ({a: 0, va: 0, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, w: 1 + 1.5 * cl(120 / (q.p + 60), 0, 1)}); }
function $c6(dt){ return u => move(u, state(u), dt); }
function $c7(c, k){ return u => { if(u.dead || $Math.abs(u.x - c.position.x) > c.width / 2 + k.size || $Math.abs(u.y - c.position.y) > c.height / 2 + k.size || u.inFogTo($Vars.player.team())) return; paint(u, $Layer.flyingUnitLow - 0.004, true); }; }
function $c8(L, q, i, n){ return sd => L.push({sd: sd, x: q[0] * sd, y: q[1], p: q[2], i: i, ph: L.length * 2.1 + i, name: "synapse-" + n + "-limb" + i, r: null}); }
})();
