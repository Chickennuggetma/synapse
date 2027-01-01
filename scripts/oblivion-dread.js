// v18.0: why nobody stations two Oblivions together. What they feel of each other is one number for the net (feel) and a negative reward (main.js, rewardFor): keeping away is learned, not
// ordered. A net that has never met it practises a little first (teach), on the same reward. What happens when they do come close is below, and nobody has explained it.
const $Math = Math, $Color = Color, $Vars = Vars, $Mathf = Mathf, $Sounds = Sounds, $Time = Time, $Angles = Angles, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Fill = Fill, $Layer = Layer, $Core = Core, $EventType = EventType;
(function(){
const Waking = require("profiler").only(["oblivion"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), kit = require("kit"), RU = require("runes"), O2 = require("oblivion2"), W = require("oblivion-wrath"), BR = require("brain"), NN = require("nn");
const NEAR = 600, FEEL = 1500, S = 920, NG = 20, cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), sm = (t, a, b) => { let k = cl((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const GOLD = $Color.valueOf("ffc35c"), PALE = $Color.valueOf("fff6cc"), HOT = $Color.valueOf("ff8a3c"), VOID = $Color.valueOf("07040a");
let OB = null, D = {}, G = [], bad = 0, stats = {crushed: 0, freed: 0, worst: 0, practised: 0};
const say = (s, x, y, p, v) => { if(!$Vars.headless) kit.big(s, 1800).at(x, y, p, v); };

/** the closest other one, of any team */
function other(u){ let b = null, bd = 1e9; vis.ofType(OB, o => { if(o.id == u.id || o.dead) return; let d = $Mathf.dst(u.x, u.y, o.x, o.y); if(d < bd){ bd = d; b = o; } }); return b == null ? null : {u: b, d: bd}; }
/** for main.js: 0 = alone .. 1 = touching, and the way out */
function feel(u){ if(OB == null || u.type != OB) return null; let o = other(u); if(o == null || o.d > FEEL) return null; let k = $Math.max(1, o.d); return {d: cl(1 - (o.d - 400) / (FEEL - 400), 0, 1), x: (u.x - o.u.x) / k, y: (u.y - o.u.y) / k}; }

// ------------------------------------------------------------------------------------------------ it begins
const h2 = (a, b, c) => { let v = $Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - $Math.floor(v); };
function state(u){ let s = D[u.id]; if(s != null && s.u == u) return s; let r = [0, 0.33, 0.67, 1]; for(let i = 3; i > 0; i--){ let j = $Math.floor($Math.random() * (i + 1)), q = r[i]; r[i] = r[j]; r[j] = q; } return D[u.id] = {u: u, p: 0, was: 0, grip: 0.72 + $Math.random() * 0.6, side: r, seed: $Math.random() * 50, buf: null, near: null, snd: 0, victim: false}; }
/** when a piece of the hull (its place in the unit's own frame) gives way */
function gives(s, lx, ly){ let i = $Math.round(lx / 92), j = $Math.round(ly / 92), a = $Math.abs(lx) * 1.15 > $Math.abs(ly) ? (lx > 0 ? 0 : 1) : (ly > 0 ? 2 : 3); return 0.08 + 0.5 * s.side[a] + 0.2 * h2(i, j, s.seed) + 0.05 * (1 - cl($Math.sqrt(lx * lx + ly * ly) / 380, 0, 1)); }
function step(u, dt){
    let o = other(u), near = o != null && o.d < NEAR, s = D[u.id]; if(!near && s == null) return; s = state(u); s.near = near ? o.u : null; s.was = s.p;
    if(near) s.p += dt / 1000 * (0.45 + 1.1 * (1 - o.d / NEAR)) * (1 + 1.3 * s.p); else s.p -= dt / 2300;
    if(s.p <= 0){ drop(u.id, s); return; } let p = s.p; stats.worst = $Math.max(stats.worst, p);
    if(near && s.was < 0.03 && p >= 0.03) say($Sounds.chargeVela, u.x, u.y, 0.3, 1.6);
    if(p > 0.02){ if(O2.hidden[u.id] === undefined) O2.hidden[u.id] = {now: false}; }else delete O2.hidden[u.id];
    u.armor = $Math.min(u.armor, OB.armor) * (1 - 0.7 * cl(p * 1.4, 0, 1)); if(p > 0.45) u.apply(StatusEffects.disarmed, 8);
    // it can no longer hold itself up; on the ground it runs, and the other one pulls
    if(p > 0.27 && near || s.fall && p > 0.16){ s.fall = true; O2.force()[u.id] = true; }else if(s.fall){ s.fall = false; delete O2.force()[u.id]; if(!near) stats.freed++; }
    let far = o != null && o.d < 1150; if(s.fall && far && u.isGrounded() && !$Vars.net.client()){ let dx = (u.x - o.u.x) / $Math.max(1, o.d), dy = (u.y - o.u.y) / $Math.max(1, o.d), v = s.grip * 1.9 * (1 - 0.8 * p) - (near ? 2.3 * p : 0); if(u.isPlayer()) u.vel.add(-dx * 0.05 * p * dt, -dy * 0.05 * p * dt); else{ let w = 0.35 * $Math.sin($Time.time * 0.21 + s.seed); u.vel.set((dx - dy * w) * v, (dy + dx * w) * v); u.rotation = $Mathf.slerpDelta(u.rotation, $Angles.angle(dx, dy), 0.05); } }
    else if(near && p > 0.1) u.vel.scl($Math.max(0, 1 - 0.03 * p * dt));
    if(!$Vars.headless){ if($Mathf.chanceDelta(0.05 + 0.5 * p)) $Effect.shake(1 + 7 * p, 5, u.x, u.y); if((s.snd -= dt) <= 0 && near){ s.snd = 46 - 26 * p + $Math.random() * 20; say($Math.random() < 0.5 ? $Sounds.wreckFallBig : $Sounds.blockExplodeWall, u.x, u.y, 0.34 + $Math.random() * 0.3 + 0.2 * p, 0.5 + p); } if(near || p > 0.5) breakUp(u, s, dt); }
    if(p >= 1) end(u, s);
}
/** little things going off inside the pieces that are being pulled in */
const bits = new $Effect(30, cons(e => { let r = e.rotation; $Draw.color(PALE, HOT, e.fin()); $Lines.stroke(1.8 * e.fout()); $Angles.randLenVectors(e.id, 7, r * 3 * e.finpow() + 4, new Floatc2({get: $c4(e)})); $Draw.color(PALE, $Color.darkGray, cl(e.fin() * 2, 0, 1)); $Draw.alpha(e.fout()); for(let i = 0; i < 4; i++){ let a = e.id * 50 + i * 90; $Fill.circle(e.x + $Angles.trnsx(a, r * 0.5 * e.finpow()), e.y + $Angles.trnsy(a, r * 0.5 * e.finpow()), r * 0.42 * e.fout()); } $Draw.color(); Drawf.light(e.x, e.y, r * 5, HOT, e.fout()); })); bits.layer = $Layer.flyingUnit + 0.7;
function breakUp(u, s, dt){ let n = 0.12 + 0.8 * s.p, r = u.rotation - 90, c = $Mathf.cosDeg(r), z = $Mathf.sinDeg(r); if(!$Mathf.chanceDelta(n)) return; for(let k = 0; k < 12; k++){ let lx = $Mathf.range(240), ly = $Mathf.range(300), q = pull(s, lx, ly); if(q < 0.03 || q > 0.75) continue; let m = 1 - q * 0.9, x = (lx * c - ly * z) * m, y = (lx * z + ly * c) * m; bits.at(u.x + x, u.y + y, 8 + $Math.random() * 16); if($Math.random() < 0.3) $Sounds.explosion.at(u.x + x, u.y + y, 1 + $Math.random() * 0.6, 0.35); return; } }
const pull = (s, lx, ly) => { let f = gives(s, lx, ly); return sm(s.p, f, f + 0.17); };
const gone = new $Effect(130, 2400, cons(e => { let f = e.fin(), k = sm(f, 0, 0.34); if(f < 0.34){ $Draw.color(VOID); $Fill.circle(e.x, e.y, 90 * (1 - k)); $Draw.blend(Blending.additive); $Lines.stroke(8 * (1 - k) + 1, PALE); $Lines.circle(e.x, e.y, 96 * (1 - k)); for(let i = 0; i < 3; i++){ $Lines.stroke(3, HOT); $Draw.alpha(k); $Lines.circle(e.x, e.y, (420 + i * 160) * (1 - k)); } $Draw.blend(); }else{ let g = (f - 0.34) / 0.66; $Draw.blend(Blending.additive); $Draw.color($Color.white, 1 - cl(g * 3, 0, 1)); $Fill.circle(e.x, e.y, 130 * cl(g * 4, 0, 1)); $Draw.color(PALE, 1 - g); $Fill.quad(e.x - 1200 * g, e.y, e.x, e.y + 9 * (1 - g), e.x + 1200 * g, e.y, e.x, e.y - 9 * (1 - g)); $Draw.color(GOLD, 1 - g); $Lines.stroke(5 * (1 - g)); $Lines.circle(e.x, e.y, 700 * Interp.pow3Out.apply(g)); RU.ring(e.x, e.y, 90 + 420 * Interp.pow3Out.apply(g), 24, e.id * 9 + g * 30, 34 * (1 - g), e.id); $Draw.blend(); } $Draw.color(); })); gone.layer = $Layer.flyingUnit + 1;
function end(u, s){ stats.crushed++; let x = u.x, y = u.y, id = u.id; drop(id, s); if(!$Vars.headless){ gone.at(x, y); say($Sounds.shockBullet, x, y, 0.25, 2); say($Sounds.explosionReactor, x, y, 0.4, 2); $Effect.shake(26, 60, x, y); } let X = require("exits"); X.skip[id] = true; if(!$Vars.net.client()){ if(u.isPlayer()) u.getPlayer().clearUnit(); u.health = -1; u.destroy(); if(u.isAdded()) u.remove(); } $Time.run(120, $c5(X, id)); }
function drop(id, s){ if(s.buf != null){ $t1(s); s.buf = null; } if(s.u.isAdded() && !s.u.dead) s.u.armor = OB.armor; delete O2.hidden[id]; delete O2.force()[id]; delete D[id]; }

// ------------------------------------------------------------------------------------------------ what it looks like
let V = null;
function shoot(u, s){       // the animal as it stands, guns and all, into a square picture
    let n = $Vars.mobile ? 640 : 1024; if(s.buf == null) s.buf = new FrameBuffer(n, n); let b = s.buf, t = OB, eng = t.engineSize; b.begin($Color.clear); O2.hidden[u.id].now = true; try{ $Draw.proj(u.x - S / 2, u.y - S / 2, S, S); let z = $Draw.z(); O2.paint(u, z, false); for(let i = 0; i < u.mounts.length; i++){ let m = u.mounts[i]; m.weapon.draw(u, m); } }finally{ if(O2.hidden[u.id] !== undefined) O2.hidden[u.id].now = false; $Draw.reset(); $Draw.flush(); b.end(); $Draw.proj($Core.camera); }
    let x = b.getTexture(); x.setFilter(Texture.TextureFilter.linear); return x;
}
function draw(u, s){
    let tex = shoot(u, s), p = s.p, r = u.rotation - 90, c = $Mathf.cosDeg(-r), z = $Mathf.sinDeg(-r), jt = 1.2 + 7 * p, jx = $Mathf.range(jt), jy = $Mathf.range(jt), clear = $Color.clearFloatBits, ph = S / NG; if(V == null) V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24); let back = [], front = [];
    let sq = 1 - 0.07 * p, tw = 1.7, cells = $c6(ph, c, z, s, p, tw, sq, u, jx, jy, clear, tex);
    let up = 1 - O2.state(u).k; cells(-8 - 26 * up, -12 - 42 * up, true); cells(0, 0, false);
    // what sits in the middle of it
    let R = 6 + 74 * $Math.pow(p, 1.35), t = $Time.time; if(p > 0.05){ $Draw.color(VOID, 0.35); $Fill.circle(u.x, u.y, R * 1.7); $Draw.blend(Blending.additive); for(let i = 0; i < 5; i++){ let a = t * (3 + i * 1.3) + i * 72; $Lines.stroke((3.4 - i * 0.4) * (0.5 + p), i % 2 ? HOT : PALE); $Draw.alpha(0.8); $Lines.arc(u.x, u.y, R * (1.15 + i * 0.16), 0.3, a); $Lines.arc(u.x, u.y, R * (1.15 + i * 0.16), 0.2, a + 170); } $Draw.blend(); $Draw.color(VOID); $Fill.circle(u.x, u.y, R); $Lines.stroke(1.6 + 2 * p, PALE); $Lines.circle(u.x, u.y, R * 1.03);
        $Draw.blend(Blending.additive); for(let i = 0; i < 16; i++){ let q = ((t / 46) + i / 16) % 1, a = i * 137.5 + q * 160, d = R + (1 - q) * 210 * (0.4 + p); $Draw.color(PALE, q * 0.9 * cl(p * 3, 0, 1)); $Lines.stroke(1.4); $Lines.lineAngle(u.x + $Angles.trnsx(a, d), u.y + $Angles.trnsy(a, d), a + 40, 8 + 14 * q); } $Draw.blend(); }
    $Draw.reset(); $Draw.flush();
}
// From far enough away the rest can be seen: who is holding it
function fingers(u, s){
    let see = sm($Core.camera.width, 1700, 2700) * sm(s.p, 0.03, 0.2); if(see <= 0.01) return; let k = cl(s.p * 1.05, 0, 1), sc = 8.6, rot = -128 + 1.2 * $Math.sin($Time.time * 0.011);
    let T = W.pinch(0, 0, rot, sc, k, 0, true), mx = (T[0][0] + T[1][0]) / 2, my = (T[0][1] + T[1][1]) / 2, jit = $Mathf.range(1.5 + 3 * s.p); s.gap = $Mathf.dst(T[0][0], T[0][1], T[1][0], T[1][1]); $Draw.color(1, 0.9, 0.6, 0.1 * see); $Draw.blend(Blending.additive); RU.circle(u.x, u.y, 560, $Time.time * 0.12, PALE, 0.5 * see, 2, 12); $Draw.blend(); W.pinch(u.x - mx + jit, u.y - my + jit, rot, sc, k, 0.96 * see, false); $Draw.reset();
}
const safe = (n, f) => $c7(f, n), clear = () => { for(let id in D) if(D[id].buf != null) $t3(id); D = {}; };
Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear); Events.on($EventType.ContentInitEvent, () => { OB = $Vars.content.unit("synapse-oblivion"); });
Waking.run(Trigger.update, safe("update", () => {
    practise(); if(OB == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = $Time.delta, L = []; vis.ofType(OB, $c8(L)); L.forEach($c9(dt)); for(let id in D) if(D[id].u.dead || !D[id].u.isAdded()) drop(id, D[id]);
    // one of them is chosen: the one that was moving towards the other
    for(let id in D){ let s = D[id]; if(s.near == null) continue; let o = D[s.near.id]; if(o != null && !s.victim && !o.victim){ let dx = o.u.x - s.u.x, dy = o.u.y - s.u.y; if(s.u.vel.x * dx + s.u.vel.y * dy >= o.u.vel.x * -dx + o.u.vel.y * -dy) s.victim = true; else o.victim = true; } }
}));
Waking.run(Trigger.draw, safe("draw", () => { if($Vars.headless || OB == null) return; let c = $Core.camera; for(let id in D){ let s = D[id], u = s.u; if(O2.hidden[id] === undefined || $Math.abs(u.x - c.position.x) > c.width / 2 + 500 || $Math.abs(u.y - c.position.y) > c.height / 2 + 500) continue; $Draw.draw(O2.layer(u, O2.state(u)), run(safe("hull", $c10(u, s)))); } $Draw.z($Layer.flyingUnit + 1.6); for(let id in D) if(D[id].victim) fingers(D[id].u, D[id]); $Draw.reset(); }));

// ------------------------------------------------------------------------------------------------ practice: a net without experience of it plays the same situation in its head, with the
// same reward. Only the weights that leave the two neurons fed by this sense (brain.js, grow) are touched, so nothing else it has learned changes
const LESSONS = 300, GAMMA = 0.95; let PB = () => null, sh = null, gt = 0, base = [];
function teach(b){ PB = b; sh = null; }
function reward(d){ return -2.6 * d; }
function lesson(){
    let net = PB().net, NA = BR.NA, X0 = BR.EXTRA, H2 = net.sizes[2], w = net.W[2], O0 = BR.outlet(net, BR.DREAD); if(O0 < 0) return; if(sh == null || sh.W !== net.W){ sh = {W: net.W, m: NN.zeros(NA * X0), v: NN.zeros(NA * X0)}; gt = 0; base = []; }
    let x = [], d = 0.2 + $Math.random() * 0.8, T = [], last = $Math.floor($Math.random() * 7), g = NN.zeros(NA * X0); for(let i = 0; i < BR.NSENSE; i++) x.push($Math.random() < 0.35 ? 0 : $Math.random()); x[2] = $Math.random() < 0.7 ? 1 : 0; x[3] = 0; x[4] = 1; x[21] = 0; x[23] = 0;       // no goal, not a worker: the seven plain actions
    for(let t = 0; t < 8; t++){ let X = x.slice(); X[BR.DREAD] = d; for(let i = 0; i < NA; i++) X.push(i == last ? 1 : 0); let A = net.forward(X), p = NN.softmax(A[A.length - 1].slice(0, 7), 7, 1), a = NN.sample(p); last = a; d = cl(d + (a == BR.A.RETREAT ? -0.17 : a == BR.A.HOLD ? 0.02 : 0.03 + $Math.random() * 0.08), 0, 1); T.push({h: A[2].slice(O0, O0 + X0), p: p, a: a, r: reward(d)}); }
    let R = 0; for(let t = T.length - 1; t >= 0; t--){ R = T[t].r + GAMMA * R; let q = T[t], b = base[t] === undefined ? R : base[t], adv = cl(R - b, -4, 4); base[t] = b * 0.95 + R * 0.05; for(let i = 0; i < 7; i++) for(let k = 0; k < X0; k++) g[i * X0 + k] += (q.p[i] - (i == q.a ? 1 : 0)) * adv * q.h[k] / T.length; }
    gt++; for(let i = 0; i < 7; i++) for(let k = 0; k < X0; k++){ let n = i * X0 + k, o = i * H2 + O0 + k; sh.m[n] = 0.9 * sh.m[n] + 0.1 * g[n]; sh.v[n] = 0.99 * sh.v[n] + 0.01 * g[n] * g[n]; w[o] = cl(w[o] - 0.05 * (sh.m[n] / (1 - $Math.pow(0.9, gt))) / ($Math.sqrt(sh.v[n] / (1 - $Math.pow(0.99, gt))) + 1e-6), -6, 6); }
}
let bore = 0; function practise(){ let b = PB(); if(b == null || b.stats.dread >= LESSONS || bad > 3 || (bore++ % 6) != 0) return; if($Vars.state.isGame()) require("learnq").run(lesson); else lesson(); b.stats.dread++; stats.practised++; if(b.stats.dread == LESSONS) b.dirty = true; }
module.exports = {feel: feel, reward: reward, teach: teach, lesson: lesson, state: () => D, begin: (u, p) => { state(u).p = p; }, stats: stats, bad: () => bad, NEAR: NEAR, LESSONS: LESSONS};
function $t1(s){ try{ $b1(s); }catch(e){} }
function $b1(s){ s.buf.dispose(); }
function $t2(f, n){ try{ $b2(f, n); }catch(e){ $Draw.blend(); $Draw.reset(); if(bad++ < 4) Log.err("[Synapse] dread " + n + ": " + e + " " + (e.lineNumber || "")); } }
function $b2(f, n){ f(); }
function $t3(id){ try{ $b3(id); }catch(e){} }
function $b3(id){ D[id].buf.dispose(); }
function $c4(e){ return (x, y) => { $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 9 * e.fout() + 1); }; }
function $c5(X, id){ return () => { delete X.skip[id]; }; }
function $c6(ph, c, z, s, p, tw, sq, u, jx, jy, clear, tex){ return (dx, dy, dark) => { for(let i = 0; i < NG; i++) for(let j = 0; j < NG; j++){ let mx = (i + 0.5) * ph - S / 2, my = (j + 0.5) * ph - S / 2; if(mx * mx + my * my > S * S * 0.23) continue; let lx = mx * c - my * z, ly = mx * z + my * c, q = pull(s, lx, ly), al = 1, sh = 1 - 0.72 * q; if(q > 0.995 && p > 0.3) continue; let a = q * q * tw, m = (1 - q * 0.96) * sq, co = $Math.cos(a) * m, si = $Math.sin(a) * m, cr = 4 * q * (1 - q) * 34, col = dark ? $Color.toFloatBits(0, 0, 0, 0.22 * (1 - q)) : $Color.toFloatBits(sh, sh * (1 - 0.12 * q), sh * (1 - 0.2 * q), 1);
        for(let k = 0; k < 4; k++){ let ii = i + (k == 1 || k == 2 ? 1 : 0), jj = j + (k >= 2 ? 1 : 0), x = ii * ph - S / 2, y = jj * ph - S / 2, w = q > 0.01 ? cr : 0, nx = x + w * (h2(ii, jj, 3.1) - 0.5), ny = y + w * (h2(ii, jj, 7.7) - 0.5); V[k * 6] = u.x + nx * co - ny * si + jx + dx; V[k * 6 + 1] = u.y + nx * si + ny * co + jy + dy; V[k * 6 + 2] = col; V[k * 6 + 3] = ii / NG; V[k * 6 + 4] = jj / NG; V[k * 6 + 5] = clear; } $Draw.vert(tex, V, 0, 24); } }; }
function $c7(f, n){ return () => { $t2(f, n); }; }
function $c8(L){ return u => L.push(u); }
function $c9(dt){ return u => { if(!u.dead) step(u, dt); }; }
function $c10(u, s){ return () => draw(u, s); }
})();
