// v17.4: two units that do not explode. The Oblivion comes apart: cracks open, the pieces drift away from each other over five seconds while a glitch eats
// them, and it is gone. The Occultation shivers, cracks open in several places, tears a portal in front of itself and is pulled through it.
// The hull is drawn once into a picture when the unit dies; that picture is cut into cells, and neighbouring cells share a piece.
const $Color = Color, $Math = Math, $Vars = Vars, $Angles = Angles, $Sounds = Sounds, $Effect = Effect, $EventType = EventType, $Core = Core, $Draw = Draw, $Fill = Fill, $Lines = Lines, $Log = Log;
(function(){
const NX = 11, NY = 15, L = [], stats = {runs: 0, done: 0}, GOLD = $Color.valueOf("ffc35c"), PALE = $Color.valueOf("fff6cc"), WH = $Color.white.toFloatBits();
const KIND = {"synapse-oblivion": {T: 330, seeds: 15}, "synapse-occultation": {T: 292, seeds: 12}}, IN = 176, GO = 214, SHUT = 246;       // the Occultation's portal opens, takes it, closes
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), step = (t, a, b) => cl((t - a) / (b - a), 0, 1), soft = k => k * k * (3 - 2 * k), rnd = r => ($Math.random() - 0.5) * 2 * r;
let bad = false; const skip = {};       // v18.0: units that end another way
const say = (s, g, p, v) => { $t1(s, g, p, v); };
function cut(g, n){
    let S = [], P = []; g.pieces = [];
    for(let i = 0; i < n; i++){ let a = i / n * 6.283 + rnd(0.35), r = i % 3 == 0 ? 0.1 : i % 3 == 1 ? 0.24 : 0.38; let sx = $Math.cos(a) * r * 0.8, sy = $Math.sin(a) * r * 1.15; S.push([sx, sy]); g.pieces.push({x: sx, y: sy, a: $Math.atan2(sy, sx) + rnd(0.3), far: 0.1 + $Math.random() * 0.14, r: rnd(24), w: $Math.random() * 0.28}); }
    for(let j = 0; j <= NY; j++) for(let i = 0; i <= NX; i++){ let e = i == 0 || j == 0 || i == NX || j == NY; P.push([i / NX - 0.5 + (e ? 0 : rnd(0.34 / NX)), j / NY - 0.5 + (e ? 0 : rnd(0.34 / NY))]); }
    g.cells = []; let own = [];
    for(let j = 0; j < NY; j++) for(let i = 0; i < NX; i++){ let q = j * (NX + 1) + i, c = [P[q], P[q + 1], P[q + NX + 2], P[q + NX + 1]], mx = (c[0][0] + c[2][0]) / 2, my = (c[0][1] + c[2][1]) / 2, b = 0, bd = 9;
        for(let k = 0; k < n; k++){ let d = $Math.hypot(mx - S[k][0], my - S[k][1]); if(d < bd){ bd = d; b = k; } } own.push(b); g.cells.push({c: c, p: b, x: mx, y: my, row: j, off: 0.6 + $Math.random() * 0.38, jx: 0, jy: 0}); }
    // cracks: the borders between two pieces
    g.seams = []; for(let j = 0; j < NY; j++) for(let i = 0; i < NX; i++){ let k = j * NX + i, q = j * (NX + 1) + i; if(i < NX - 1 && own[k] != own[k + 1]) g.seams.push([P[q + 1], P[q + NX + 2], own[k], own[k + 1], $Math.random()]); if(j < NY - 1 && own[k] != own[k + NX]) g.seams.push([P[q + NX + 1], P[q + NX + 2], own[k], own[k + NX], $Math.random()]); }
}
function leave(u){
    if($Vars.headless || bad || skip[u.id]) return; let k = KIND[u.type.name], r = u.type.region, S = $Math.max($Math.max(r.width, r.height) * r.scl() * (k == KIND["synapse-occultation"] ? 1.28 : 1.16), u.hitSize * 1.75), g = {u: u, k: u.type.name == "synapse-oblivion" ? 0 : 1, T: k.T, t: 0, x: u.x, y: u.y, vx: u.vel.x, vy: u.vel.y, rot: u.rotation, S: S, tex: null, buf: null, tick: 0, seed: $Math.random() * 360};
    cut(g, k.seeds); if(L.length >= 4) drop(0); L.push(g); stats.runs++; let d = S * 0.62; g.px = g.x + $Angles.trnsx(g.rot, d); g.py = g.y + $Angles.trnsy(g.rot, d);
    say($Sounds.wreckFallBig, g, 0.34, 1.2); say($Sounds.chargeVela, g, g.k ? 0.55 : 0.4, 0.9); $Effect.shake(9, 40, g.x, g.y);
}
function drop(i){ let g = L[i]; L.splice(i, 1); stats.done++; $t2(g); g.buf = null; }
Events.on($EventType.ContentInitEvent, () => { $Core.app.post(run($f6)); });
Events.on($EventType.UnitDestroyEvent, e => { if(e.unit != null && KIND[e.unit.type.name] !== undefined && !e.unit.spawnedByCore) $t3(e); });
Events.on($EventType.WorldLoadEvent, () => { while(L.length > 0) drop(0); });
Events.run(Trigger.update, () => {
    if(L.length == 0) return; if(!$Vars.state.isGame()){ while(L.length > 0) drop(0); return; } if($Vars.state.isPaused()) return; let dt = Time.delta;
    for(let i = L.length - 1; i >= 0; i--){
        let g = L[i], o = g.t; g.t += dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= 1 - 0.04 * dt; g.vy *= 1 - 0.04 * dt; let at = $c7(o, g);
        if((g.tick -= dt) <= 0){ g.tick = 3 + $Math.random() * 4; let k = g.t / g.T, hard = g.k ? 0 : 0.08 + 0.4 * k, row = {}; g.cells.forEach($c8(row, hard, k, g)); }
        if(g.k){ if(at(66) || at(92) || at(118) || at(144)){ say($Sounds.wreckFallBig, g, 0.7 + $Math.random() * 0.3, 0.9); $Effect.shake(6, 14, g.x, g.y); } if(at(IN - 26)){ g.px = g.x + $Angles.trnsx(g.rot, g.S * 0.62); g.py = g.y + $Angles.trnsy(g.rot, g.S * 0.62); g.vx = g.vy = 0; say($Sounds.chargeVela, g, 0.9, 1.2); } if(at(GO)) say($Sounds.shootMissileLarge, g, 0.6, 1.2); if(at(SHUT)){ say($Sounds.explosionTitan || $Sounds.unitExplode3, g, 1.3, 0.6); $Effect.shake(12, 20, g.px, g.py); } }
        else if($Math.random() < 0.05 * dt) say($Sounds.shockBullet, g, 0.35 + $Math.random() * 0.9, 0.7);
        if(g.t >= g.T) drop(i);
    }
});
/** cracks and cells only where there is hull: looked up once in the finished picture */
function solid(g, n){
    let p = ScreenUtils.getFrameBufferPixmap(0, 0, n, n), at = $c9(p, n), N = 9;
    g.cells = g.cells.filter($c10(N, at));
    let out = []; g.seams.forEach($c11(at, out)); g.seams = out; p.dispose(); }
/** the hull and its guns, once, into a square picture with the nose up */
function shoot(g){
    let u = g.u, n = $Math.min($Vars.mobile ? 1024 : 1536, $Math.round(g.S * 4)), b = new FrameBuffer(n, n), x = u.x, y = u.y, r = u.rotation, t = u.type, eng = t.engineSize, tr = t.trailLength, sh = t.drawSoftShadow; g.buf = b; b.begin($Color.clear);
    try{ $Draw.proj(x - g.S / 2, y - g.S / 2, g.S, g.S); u.rotation = 90; u.hitTime = 0; u.shieldAlpha = 0; t.trailLength = 0; t.drawSoftShadow = false; if(g.k == 0) require("oblivion2").paint(u, $Draw.z(), false); if(g.k == 1) require("drift").paint(u, $Draw.z(), false); t.draw(u); }finally{ u.rotation = r; t.trailLength = tr; t.drawSoftShadow = sh; $Draw.reset(); $Draw.flush(); $t4(g, n); b.end(); $Draw.proj($Core.camera); } g.tex = b.getTexture(); g.tex.setFilter(Texture.TextureFilter.linear);
}
const V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24);
/** one cell. ox, oy = shift in the hull's own frame, in shares of its size */
function cell(g, c, w, col, dx, dy){
    for(let i = 0; i < 4; i++){ let q = c.c[i], z = i * 6, a = w(q[0], q[1], c.p, c.jx); V[z] = a[0] + dx; V[z + 1] = a[1] + dy; V[z + 2] = col; V[z + 3] = q[0] + 0.5; V[z + 4] = q[1] + 0.5; V[z + 5] = $Color.clearFloatBits; } $Draw.vert(g.tex, V, 0, 24); }
function draw(g){
    if(g.tex == null) shoot(g);
    let t = g.t, S = g.S, a0 = g.rot - 90, cs = Mathf.cosDeg(a0), sn = Mathf.sinDeg(a0), open, shake, cx = g.x, cy = g.y, sc = 1, spin = 0;
    if(g.k){ open = 0.05 * soft(step(t, 60, 110)) + 0.13 * soft(step(t, 110, IN)); shake = S * 0.006 * step(t, 0, 30) * (1 + step(t, 60, IN)); let k = step(t, GO, SHUT - 6); k = k * k * k; cx += (g.px - cx) * k; cy += (g.py - cy) * k; sc = 1 - 0.97 * k; open *= 1 - k * 0.5; spin = 0; }
    else{ open = 0.05 * soft(step(t, 0, 60)) + 1.0 * $Math.pow(step(t, 40, g.T), 1.35); shake = S * 0.003 * (1 - step(t, 0, 90)); }
    cx += rnd(shake); cy += rnd(shake);
    let M = g.pieces.map(p => { let o = cl(open * (1 + p.w), 0, 1.3), r = p.r * o * (g.k ? 0.35 : 1) * 0.01745; return {x: $Math.cos(p.a) * p.far * o, y: $Math.sin(p.a) * p.far * o * 1.2, c: $Math.cos(r), s: $Math.sin(r), px: p.x, py: p.y}; });
    let w = (x, y, i, j) => { let m = M[i], dx = x - m.px, dy = y - m.py, lx = (m.px + dx * m.c - dy * m.s + m.x + (j || 0)) * S * sc, ly = (m.py + dx * m.s + dy * m.c + m.y) * S * sc; return [cx + lx * cs - ly * sn, cy + lx * sn + ly * cs]; };
    let k = t / g.T, see = $c12(g, k), z = $Math.max(0, 1 - k * 0.55);
    if(g.k){ let po = soft(step(t, IN - 26, GO - 8)) * (1 - soft(step(t, SHUT, g.T))); if(po > 0.01) require("eclipse").portal(g.px, g.py, S * 0.46, po, g.seed, $Draw.z()); }
    let dark = $Color.toFloatBits(0, 0, 0, 0.22 * (1 - k)); if(!g.k) g.cells.forEach($c13(see, g, w, dark, S));
    // light behind the cracks
    let hot = g.k ? step(t, 50, 120) * (1 - step(t, GO, SHUT)) : step(t, 10, 60) * (1 - step(t, g.T * 0.22, g.T * 0.5));
    if(hot > 0.01){ let cut = g.k ? step(t, 50, IN) : step(t, 0, 80); $Draw.blend(Blending.additive); g.seams.forEach(s => { if(s[4] > cut) return; let a = w(s[0][0], s[0][1], s[2]), b = w(s[1][0], s[1][1], s[2]), c = w(s[0][0], s[0][1], s[3]), d = w(s[1][0], s[1][1], s[3]); $Draw.color(GOLD, 0.6 * hot * (1 - 0.9 * step(open, 0.02, g.k ? 0.2 : 0.16))); $Fill.quad(a[0], a[1], b[0], b[1], d[0], d[1], c[0], c[1]); }); $Draw.blend(); $Draw.color(); }
    let base = $Color.toFloatBits(z, z, z, 1); g.cells.forEach($c14(see, g, w, base));
    if(hot > 0.01){ let cut = g.k ? step(t, 50, IN) : step(t, 0, 80); g.seams.forEach(s => { if(s[4] > cut) return; let a = w(s[0][0], s[0][1], s[2]), b = w(s[1][0], s[1][1], s[2]); $Lines.stroke(S * 0.009 * hot * sc, $Color.black); $Draw.alpha(0.7 * hot); $Lines.line(a[0], a[1], b[0], b[1]); $Lines.stroke(S * 0.003 * hot * sc, PALE); $Lines.line(a[0], a[1], b[0], b[1]); let c = w(s[0][0], s[0][1], s[3]), d = w(s[1][0], s[1][1], s[3]); $Lines.line(c[0], c[1], d[0], d[1]); }); $Draw.color(); }
    if(!g.k){       // the glitch: red and cyan ghosts, rows that slip, missing-picture squares, scan lines
        let f = 0.25 + 0.75 * step(t, 20, g.T * 0.6), o = S * (0.006 + 0.02 * f) * ($Math.random() < 0.12 ? 2.6 : 1), al = 0.32 * f * (1 - step(t, g.T * 0.85, g.T) * 0.6), red = $Color.toFloatBits(1, 0, 0.12, al), cy2 = $Color.toFloatBits(0, 0.9, 1, al);
        $Draw.blend(Blending.additive); g.cells.forEach($c15(k, g, w, red, o, cy2)); $Draw.blend();
        g.cells.forEach($c16(k, w, S));
        $Draw.color(0, 0, 0, 0.2 * f * (1 - k)); for(let y = -S * 0.55; y < S * 0.55; y += S * 0.022){ let hw = $Math.sqrt($Math.max(0, 0.3 - $Math.pow(y / S, 2))) * S * 0.7; $Fill.rect(g.x, g.y + y + (Time.time % 20) / 20 * S * 0.022, hw * 2, S * 0.005); }
    }
    $Draw.reset();
}
Events.run(Trigger.draw, () => { if(L.length == 0 || $Vars.headless) return; let c = $Core.camera; L.forEach($c17(c)); $Draw.reset(); });
module.exports = {skip: skip, list: () => L, stats: stats, KIND: KIND, broken: () => bad};
function $t1(s, g, p, v){ try{ $b1(s, g, p, v); }catch(e){} }
function $b1(s, g, p, v){ s.at(g.x, g.y, p, v); }
function $t2(g){ try{ $b2(g); }catch(e){} }
function $b2(g){ if(g.buf != null) g.buf.dispose(); }
function $t3(e){ try{ $b3(e); }catch(x){ $Log.err("[Synapse] exits: " + x); } }
function $b3(e){ leave(e.unit); }
function $t4(g, n){ try{ $b4(g, n); }catch(e){ $Log.err("[Synapse] exits: " + e); } }
function $b4(g, n){ solid(g, n); }
function $t5(g){ try{ $b5(g); }catch(e){ bad = true; $Draw.reset(); $Log.err("[Synapse] exits draw: " + e); } }
function $b5(g){ draw(g); }
function $f6(){ for(let n in KIND){ let t = $Vars.content.unit(n); if(t == null) continue; t.createWreck = false; t.createScorch = false; t.deathExplosionEffect = Fx.none; t.deathSound = $Sounds.none; t.deathShake = 0; } }
function $c7(o, g){ return q => o < q && g.t >= q; }
function $c8(row, hard, k, g){ return c => { let y = c.row; if(row[y] === undefined) row[y] = $Math.random() < hard ? rnd(0.05 + 0.1 * k) : 0; c.jx = row[y] + ($Math.random() < hard * 0.25 ? rnd(0.08) : 0); c.flash = $Math.random() < hard * 0.13 ? ($Math.random() < 0.5 ? 1 : 2) : 0; c.hide = !g.k && $Math.random() < hard * 0.12; }; }
function $c9(p, n){ return (x, y) => (p.get(cl($Math.floor((x + 0.5) * n), 0, n - 1), cl($Math.floor((y + 0.5) * n), 0, n - 1)) & 255) > 60; }
function $c10(N, at){ return c => { for(let i = 0; i <= N; i++) for(let j = 0; j <= N; j++){ let u = i / N, v = j / N, q = $c18(c, u, v); if(at(q(0), q(1))) return true; } return false; }; }
function $c11(at, out){ return s => { let a = s[0], b = s[1], run0 = -1; for(let i = 0; i <= 24; i++){ let k = i / 24, ok = i < 24 && at(a[0] + (b[0] - a[0]) * (k + 0.02), a[1] + (b[1] - a[1]) * (k + 0.02)); if(ok && run0 < 0) run0 = k; if(!ok && run0 >= 0){ let f = $c19(a, b); out.push([f(run0), f(k), s[2], s[3], s[4]]); run0 = -1; } } }; }
function $c12(g, k){ return c => !c.hide && (g.k || k < c.off); }
function $c13(see, g, w, dark, S){ return c => { if(see(c)) cell(g, c, w, dark, -S * 0.03, -S * 0.05); }; }
function $c14(see, g, w, base){ return c => { if(see(c)) cell(g, c, w, base, 0, 0); }; }
function $c15(k, g, w, red, o, cy2){ return c => { if(c.hide || k > c.off + 0.06) return; cell(g, c, w, red, o, 0); cell(g, c, w, cy2, -o, o * 0.2); }; }
function $c16(k, w, S){ return c => { if(!c.flash || k > c.off + 0.04) return; let q = w(c.x, c.y, c.p, c.jx), h = S / NY * 0.34; $Draw.color(c.flash == 1 ? $Color.magenta : $Color.cyan); $Fill.rect(q[0] - h / 2, q[1] + h / 2, h, h); $Fill.rect(q[0] + h / 2, q[1] - h / 2, h, h); $Draw.color($Color.black); $Fill.rect(q[0] + h / 2, q[1] + h / 2, h, h); $Fill.rect(q[0] - h / 2, q[1] - h / 2, h, h); }; }
function $c17(c){ return g => { if(bad || $Math.abs(g.x - c.position.x) > c.width / 2 + g.S || $Math.abs(g.y - c.position.y) > c.height / 2 + g.S) return; $Draw.draw(Layer.flyingUnit + 0.6, run($c20(g))); }; }
function $c18(c, u, v){ return k => (c.c[0][k] * (1 - u) + c.c[1][k] * u) * (1 - v) + (c.c[3][k] * (1 - u) + c.c[2][k] * u) * v; }
function $c19(a, b){ return q => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; }
function $c20(g){ return () => { $t5(g); }; }
})();
