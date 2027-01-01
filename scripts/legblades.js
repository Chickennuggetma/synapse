// v18.4 (user: "The giant creature nyxarach summons should be able to transform its legs into blades and slice in with them, doing extremely heavy damage to other units, but being very bad against buildings").
// Atropos stands on its back four legs, lifts the front four, and an edge folds out of each. Six cuts. For a moment nothing happens: only thin golden lines hang where the edges went. Then all of
// them open at once. The damage falls with the lines, not with the swing. Buildings only take scratches.
const $Math = Math, $Color = Color, $Vars = Vars, $EventType = EventType, $Effect = Effect, $Angles = Angles, $Draw = Draw, $Lines = Lines, $Mathf = Mathf, $Interp = Interp, $Fill = Fill, $Time = Time, $Trigger = Trigger;
(function(){
const Waking = require("profiler").only(["atropos"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), PI = $Math.PI, FRONT = [[0, 1], [7, -1], [1, 1], [6, -1]], ORDER = [0, 1, 2, 3, 0, 1], CUT = 17, HOLD = 26, OPEN = 46, REST = 66, REACH = 470, L1 = 250, L2 = 258, BLADE = 310;
const GOLD = $Color.valueOf("ffc35c"), PALE = $Color.valueOf("fff6df"), DARK = $Color.valueOf("c07e34"); let T = null, S = {}, SLIT = [], bad = 0; const stats = {cuts: 0, bursts: 0, dealt: 0, built: 0};
const oops = (n, e) => { if(bad++ < 5) Log.err("[Synapse] legblades " + n + ": " + e + " " + (e.lineNumber || "")); }, alive = u => u != null && !u.dead && u.isAdded(), snd = {};
const say = (n, x, y, p, v) => { if($Vars.headless) return; if(snd[n] === undefined){ $t1(n); } snd[n].at(x, y, p, v); };
Events.on($EventType.ContentInitEvent, () => { T = $Vars.content.unit("synapse-atropos"); }); const clear = () => { S = {}; SLIT = []; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);
function prey(u, not){ let b = null, bv = 0; Units.nearbyEnemies(u.team, u.x, u.y, REACH + 90, cons(e => { if(e.dead || !e.hittable() || !e.targetable(u.team) || e.type instanceof MissileUnitType || u.dst(e) - e.hitSize / 2 > REACH) return; let v = (e.health + 1) * (e == not ? 0.4 : 1); if(v > bv){ bv = v; b = e; } })); return b; }
function think(u, s, dt){
    if((s.look -= dt) <= 0){ s.look = 12; let g = s.g; if(!alive(g) || u.dst(g) - g.hitSize / 2 > REACH || s.ph == "rest") s.g = prey(u, null); if(s.g != null) s.idle = 0; } s.idle += dt; let want = s.idle < 110 ? 1 : 0, o0 = s.open; s.open = cl(s.open + (want ? dt : -dt) / OPEN, 0, 1);
    if(o0 == 0 && s.open > 0){ say("spikes", u.x, u.y, 0.4, 1.1); say("doorOpen", u.x, u.y, 0.5, 1.2); } if(o0 < 1 && s.open >= 1){ say("spikes", u.x, u.y, 1.3, 1); s.glint = 1; s.ph = "rest"; s.t = REST - 24; } s.glint = $Math.max(0, s.glint - dt / 34); if(s.open < 1){ s.ph = "rest"; return; }
    s.t += dt; if(s.ph == "rest"){ if(s.t > REST && alive(s.g)){ s.ph = "cut"; s.t = 0; s.i = 0; aim(u, s); } return; }
    if(s.ph == "cut"){
        if(!s.done && s.t >= CUT * 0.55){ s.done = true; slice(u, s); } if(s.t >= CUT){ s.i++; s.t -= CUT; if(s.i >= ORDER.length){ s.ph = "hold"; s.t = 0; say("spikes", u.x, u.y, 1.9, 0.9); return; } aim(u, s); }
    }else if(s.ph == "hold" && s.t >= HOLD){ s.ph = "rest"; s.t = 0; s.glint = 1; fall(u, s); }
}
function aim(u, s){ s.done = false; let g = alive(s.g) && u.dst(s.g) - s.g.hitSize / 2 < REACH ? s.g : (s.g = prey(u, null)); if(g != null){ s.a = u.angleTo(g); s.d = cl(u.dst(g) + 60 + g.hitSize * 0.2, 210, 500); }else{ s.a = u.rotation; s.d = 380; } s.w = 58 + (s.i * 37) % 20; let q = FRONT[ORDER[s.i]]; say("shootLaser", u.x, u.y, 0.55 + 0.07 * s.i, 0.55); s.side = q[1] * (s.i >= 4 ? -1 : 1); }
/** an edge has gone through: remember who it touched */
function slice(u, s){
    stats.cuts++; $Effect.shake(5, 7, u.x, u.y); let k = $Vars.state.rules.unitDamage(u.team), a = s.a + s.side * -20, L = []; Units.nearbyEnemies(u.team, u.x, u.y, s.d + 120, cons($c5(u, s, L)));
    L.forEach($c6(s, u));
    if(!$Vars.net.client()) $Vars.indexer.eachBlock(null, u.x, u.y, s.d, boolf($c7(u, s)), cons($c8(u, k))); say("shootReign", u.x + $Angles.trnsx(s.a, s.d), u.y + $Angles.trnsy(s.a, s.d), 2.1, 0.4);
}
/** the lines open */
function fall(u, s){
    let any = false, k = $Vars.state.rules.unitDamage(u.team); for(let id in s.hits){ let h = s.hits[id], e = h.e; if(!alive(e)) continue; any = true; if(!$Vars.net.client()){ let d = h.n * (14000 + e.maxHealth * 0.035) * k; stats.dealt += d; e.damagePierce(d); if(e.dead) u.flag = 1; } $Effect.shake(9, 14, e.x, e.y); }
    s.hits = {}; SLIT.forEach($c9(s)); if(any){ stats.bursts++; say("explosionTitan", u.x, u.y, 1.7, 0.8); say("shootForeshadow", u.x, u.y, 1.5, 0.7); }
}
const spark = new $Effect(22, 200, cons(e => { $Draw.color($Color.white, GOLD, e.fin()); $Lines.stroke(2 * e.fout()); for(let i = 0; i < 10; i++){ let a = e.rotation + $Mathf.randomSeedRange(e.id + i, 16) + (i % 2 ? 180 : 0), d = 90 * e.finpow() * (0.3 + $Mathf.randomSeed(e.id * 3 + i)); $Lines.lineAngle(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), a, 16 * e.fout()); } $Draw.color(); }));
const open = new $Effect(46, 400, cons(e => { let l = e.data, f = e.fin(), k = $Interp.pow3Out.apply(f); $Draw.color($Color.white, GOLD, f); let w = 15 * $Math.sin($Math.min(1, f * 2.2) * PI / 2) * e.fout(), c = $Angles.trnsx(e.rotation, l / 2 * (1 + k * 0.5)), s = $Angles.trnsy(e.rotation, l / 2 * (1 + k * 0.5)), nx = $Angles.trnsx(e.rotation + 90, w), ny = $Angles.trnsy(e.rotation + 90, w); $Fill.quad(e.x - c, e.y - s, e.x + nx, e.y + ny, e.x + c, e.y + s, e.x - nx, e.y - ny);
    for(let i = 0; i < 16; i++){ let z = (i % 2 ? 1 : -1), p = $Mathf.randomSeedRange(e.id * 5 + i, l * 0.45), d = (20 + $Mathf.randomSeed(e.id + i, 90)) * k, a = e.rotation + 90 * z + $Mathf.randomSeedRange(e.id * 7 + i, 24), x = e.x + $Angles.trnsx(e.rotation, p) + $Angles.trnsx(a, d), y = e.y + $Angles.trnsy(e.rotation, p) + $Angles.trnsy(a, d); $Draw.color(PALE, DARK, f); $Fill.poly(x, y, 3, (2 + $Mathf.randomSeed(e.id * 9 + i, 5)) * e.fout(), e.time * 9 + i * 40); } $Draw.color(); }));

// ------------------------------------------------------------------------------------------------ the legs themselves
const ease = $Interp.pow3, V = new Vec2();
/** where the point of one front leg is now: [angle from the body, distance] */
function pose(u, s, n){
    let q = FRONT[n], a0 = q[1] * (n < 2 ? 34 : 62), idle = [u.rotation + a0 + $Math.sin($Time.time * 0.03 + n * 1.7) * 4, 330 + (n < 2 ? 40 : 0) + $Math.sin($Time.time * 0.041 + n) * 12];
    if(s.ph == "cut"){ let c = ORDER[s.i], nx = ORDER[s.i + 1]; if(c == n){ let k = ease.apply(cl(s.t / (CUT * 0.8), 0, 1)); return [s.a + s.side * s.w * (1 - 2 * k), s.d * (0.86 + 0.14 * $Math.sin(k * PI))]; } if(nx == n) return [s.a + (n % 2 ? -1 : 1) * 74, 300]; return [idle[0], 300]; }
    if(s.ph == "hold") return [u.rotation + a0 * 0.55, 380 + 30 * cl(s.t / HOLD, 0, 1)]; return idle;
}
function legs(u, s, dt){
    let L = u.legs, off = T.legBaseOffset; if(L == null || L.length < 8 || s.open <= 0) return; for(let n = 0; n < 4; n++){
        let q = FRONT[n], l = L[q[0]], st = u.rotation + (q[0] + 0.5) * 45, bx = u.x + $Angles.trnsx(st, off), by = u.y + $Angles.trnsy(st, off), p = pose(u, s, n), tx = u.x + $Angles.trnsx(p[0], p[1]), ty = u.y + $Angles.trnsy(p[0], p[1]), h = s.L[n]; if(h.x === undefined || s.open < 0.02){ h.x = l.base.x; h.y = l.base.y; }
        let fast = s.ph == "cut" && ORDER[s.i] == n ? 1 : cl(0.16 * dt, 0, 1); h.x += (tx - h.x) * fast; h.y += (ty - h.y) * fast; let dx = h.x - bx, dy = h.y - by, d = $Math.sqrt(dx * dx + dy * dy), D = cl(d, 60, L1 + L2 - 6), an = $Math.atan2(dy, dx), ca = cl((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), ja = an + q[1] * $Math.acos(ca);
        l.joint.set(bx + $Math.cos(ja) * L1, by + $Math.sin(ja) * L1); l.base.set(bx + $Math.cos(an) * D, by + $Math.sin(an) * D); l.moving = false; let ba = $Angles.angle(l.joint.x, l.joint.y, l.base.x, l.base.y), k = $Interp.pow3Out.apply(cl(s.open * 1.7 - 0.7, 0, 1)); h.a = ba; h.jx = l.joint.x; h.jy = l.joint.y; let R = h.R; R.push([an * 57.29578, D, s.ph == "cut" && ORDER[s.i] == n ? 1 : 0, by - u.y, bx - u.x]); if(R.length > 11) R.shift(); h.k = k; }
}
function draw(u, s){
    if(s.open <= 0) return; let r = Core.atlas.find("synapse-atropos-legblade"), z = 75.4; for(let n = 0; n < 4; n++){
        let h = s.L[n]; if(h.a === undefined) continue; let R = h.R; $Draw.z(74.9); let px = 0, py = 0, qx = 0, qy = 0, on = false, m = R.length; for(let i = 1; i < m; i++){ let p = R[i - 1], q = R[i], da = ((q[0] - p[0]) % 360 + 540) % 360 - 180; if(!q[2] || !p[2]){ on = false; continue; }       // the path of the point, drawn along the arc
            for(let j = on ? 1 : 0; j <= 5; j++){ let f = j / 5, g = (i - 1 + f) / (m - 1), an = p[0] + da * f, d = p[1] + (q[1] - p[1]) * f + 8, cx = u.x + q[4], cy = u.y + q[3], w = 105 * g * g, ox = cx + $Angles.trnsx(an, d), oy = cy + $Angles.trnsy(an, d), ix = cx + $Angles.trnsx(an, d - w), iy = cy + $Angles.trnsy(an, d - w); if(on || j > 0){ $Draw.color(GOLD, PALE, g); $Draw.alpha(0.34 * g * g); $Fill.quad(px, py, qx, qy, ix, iy, ox, oy); $Draw.color($Color.white); $Draw.alpha(g); $Lines.stroke(3.5 * g); $Lines.line(px, py, ox, oy); } px = ox; py = oy; qx = ix; qy = iy; on = true; } }
        let k = h.k, sg = (n % 2 ? 1 : -1), c = BLADE * 0.5 * (0.6 + 0.4 * k) - 14; $Draw.z(z); $Draw.color(0, 0, 0, 0.22 * k); $Draw.rect(r, h.jx + $Angles.trnsx(h.a, c) - 16, h.jy + $Angles.trnsy(h.a, c) - 20, BLADE * (0.6 + 0.4 * k), 65 * k * sg, h.a); $Draw.color(); $Draw.rect(r, h.jx + $Angles.trnsx(h.a, c), h.jy + $Angles.trnsy(h.a, c), BLADE * (0.6 + 0.4 * k), 65 * $Math.max(0.12, k) * sg, h.a);
        if(s.glint > 0){ let g = 1 - s.glint, x = h.jx + $Angles.trnsx(h.a, 40 + g * 250) , y = h.jy + $Angles.trnsy(h.a, 40 + g * 250), w = 26 * $Math.sin(g * PI); $Draw.color($Color.white); $Draw.z(z + 0.03); for(let i = 0; i < 4; i++) Drawf.tri(x, y, 4, w * (i % 2 ? 0.5 : 1.5), i * 90 + 45); }       // light runs along the edge once it stands
        if(s.ph == "hold"){ let q = s.t / HOLD; $Draw.z(z + 0.03); $Draw.color(PALE); $Draw.alpha(q); $Lines.stroke(2.4 * q); $Lines.line(h.jx + $Angles.trnsx(h.a, 30), h.jy + $Angles.trnsy(h.a, 30), h.jx + $Angles.trnsx(h.a, BLADE * 0.98), h.jy + $Angles.trnsy(h.a, BLADE * 0.98)); }
    } $Draw.color();
}
/** the thin lines that hang in whatever was cut */
function drawSlit(q){ if(q.b >= 0) return; let e = q.e, k = $Interp.pow3Out.apply(cl(q.t / 7, 0, 1)), hot = q.s.ph == "hold" ? q.s.t / HOLD : 0, x = e.x + q.dx, y = e.y + q.dy, c = $Angles.trnsx(q.a, q.l / 2 * k), s = $Angles.trnsy(q.a, q.l / 2 * k), w = 1.3 + 1.6 * hot + 3 * (1 - k), nx = $Angles.trnsx(q.a + 90, w), ny = $Angles.trnsy(q.a + 90, w); $Draw.color(GOLD, $Color.white, 0.3 + 0.7 * hot); $Fill.quad(x - c, y - s, x + nx, y + ny, x + c, y + s, x - nx, y - ny); $Draw.color(); }
Waking.run($Trigger.update, () => { if(T == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = $Time.delta; $t2(dt); });
Waking.run($Trigger.afterGameUpdate, () => { if(T == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; $t3(); });
Waking.run($Trigger.draw, () => { if(T == null || $Vars.headless || !$Vars.state.isGame()) return; $t4(); });
module.exports = {stats: stats, bad: () => bad, state: () => S, slits: () => SLIT, REACH: REACH};
function $t1(n){ try{ $b1(n); }catch(e){ snd[n] = Sounds.none; } }
function $b1(n){ snd[n] = Sounds[n] || $Vars.tree.loadSound(n); }
function $t2(dt){ try{ $b2(dt); }catch(e){ oops("update", e); } }
function $b2(dt){
    vis.ofType(T, $c10(dt));
    for(let id in S) if(!alive(S[id].u)) delete S[id]; for(let i = SLIT.length - 1; i >= 0; i--){ let q = SLIT[i]; q.t += dt; if(q.b >= 0 || q.t > 260 || !alive(q.e) || !alive(q.s.u)) SLIT.splice(i, 1); }
}
function $t3(){ try{ $b3(); }catch(e){ oops("legs", e); } }
function $b3(){ for(let id in S) if(alive(S[id].u)) legs(S[id].u, S[id], $Time.delta); }
function $t4(){ try{ $b4(); }catch(e){ $Draw.reset(); oops("draw", e); } }
function $b4(){ for(let id in S) if(alive(S[id].u)) draw(S[id].u, S[id]); if(SLIT.length > 0){ $Draw.z(Layer.flyingUnit + 1.3); SLIT.forEach(drawSlit); } $Draw.reset(); }
function $c5(u, s, L){ return e => { if(e.dead || !e.hittable()) return; let d = u.dst(e), r = e.hitSize / 2; if(d - r > s.d || d + r < 90) return; if($Angles.angleDist(u.angleTo(e), s.a) > s.w + $Math.atan(r / $Math.max(20, d)) * 57.3) return; L.push(e); }; }
function $c6(s, u){ return e => { let h = s.hits[e.id] || (s.hits[e.id] = {e: e, n: 0}); h.n++; e.vel.scl(0.3); if(!$Vars.net.client()) e.apply(StatusEffects.unmoving, 20); let c = u.angleTo(e) + 90 + s.side * (12 + (s.i * 41) % 34) * (s.i % 2 ? 1 : -1), l = $Math.max(50, e.hitSize * (1.15 + 0.15 * (s.i % 3))), o = (((s.i * 73) % 100) / 100 - 0.5) * e.hitSize * 0.5; SLIT.push({s: s, e: e, dx: $Angles.trnsx(c + 90, o), dy: $Angles.trnsy(c + 90, o), a: c, l: l, t: 0, b: -1}); if(!$Vars.headless) spark.at(e.x, e.y, c); }; }
function $c7(u, s){ return b => b.team != u.team && b.team != Team.derelict && $Angles.angleDist(u.angleTo(b), s.a) < s.w; }
function $c8(u, k){ return b => { b.damage(u.team, 60 * k); stats.built += 60 * k; }; }
function $c9(s){ return q => { if(q.s == s && q.b < 0){ q.b = 0; if(!$Vars.headless) open.at(q.e.x + q.dx, q.e.y + q.dy, q.a, GOLD, new java.lang.Float(q.l)); } }; }
function $c10(dt){ return u => { if(u.dead || !u.isAdded()) return; let s = S[u.id]; if(s === undefined) s = S[u.id] = {u: u, open: 0, idle: 999, look: 0, g: null, ph: "rest", t: 0, i: 0, a: 0, d: 300, w: 60, side: 1, done: false, hits: {}, glint: 0, L: [0, 1, 2, 3].map($f11)}; think(u, s, dt); }; }
function $f11(){ return ({R: []}); }
})();
