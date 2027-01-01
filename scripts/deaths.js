// v17.0: how big units die. A shockwave that bends the picture as it travels, shards of the unit's own hull thrown out, a slow death with chained
// explosions (tier 7 and up, or anything that size), slower falls and deeper sounds the bigger they are. wave() is also used by the giant mine.
const $Math = Math, $Mathf = Mathf, $Vars = Vars, $Trigger = Trigger, $Core = Core, $Angles = Angles, $Color = Color, $Draw = Draw, $Effect = Effect, $Pal = Pal, $Fill = Fill, $Layer = Layer, $Sounds = Sounds, $Lines = Lines, $Fx = Fx;
(function(){
const SMALL = 28, SLOW = 44, stats = {craters: 0, limp: 0, waves: 0, shards: 0, slow: 0, falls: 0}, floatc2 = f => new Floatc2({get: f});
const big = t => t.hitSize >= SMALL && !t.internal, cl = (v, a, b) => $Math.max(a, $Math.min(b, v));
/** 1.0 for a small unit down to 0.3 for the biggest */
const pitch = h => cl(1.12 - $Math.sqrt(h) * 0.068, 0.3, 1);
const say = (s, x, y, h, v) => s.at(x, y, pitch(h) * $Mathf.random(0.94, 1.06), v);
// ---------------------------------------------------------------- the shockwave
const WAVES = []; let sh = null, tex = null, bad = false;
const VERT = "attribute vec4 a_position;\nattribute vec2 a_texCoord0;\nvarying vec2 v_uv;\nvoid main(){ v_uv = a_texCoord0; gl_Position = a_position; }", FRAG = ["#define HIGHP", "varying vec2 v_uv;", "uniform sampler2D u_texture; uniform vec2 u_res; uniform vec4 u_w0; uniform vec4 u_w1; uniform vec4 u_w2; uniform vec4 u_w3; uniform vec4 u_wide;", "vec3 ring(vec2 p, vec4 w, float wide){ if(w.w <= 0.0) return vec3(0.0); vec2 d = p - w.xy; float r = length(d), k = (r - w.z) / wide; if(abs(k) >= 1.0) return vec3(0.0); float s = 1.0 - k * k; s *= s; return vec3(d / max(r, 1.0) * w.w * s * (0.35 - k), s * (0.6 - k * 0.8)); }", "void main(){ vec2 p = v_uv * u_res; vec3 a = ring(p, u_w0, u_wide.x) + ring(p, u_w1, u_wide.y) + ring(p, u_w2, u_wide.z) + ring(p, u_w3, u_wide.w);", "vec2 q = clamp((p - a.xy) / u_res, 0.0, 1.0); gl_FragColor = vec4(texture2D(u_texture, q).rgb * (1.0 + a.z * 0.16), 1.0); }"].join("\n");
/** r = how far it goes (world units), power = how hard it bends the picture */
function wave(x, y, r, power){ stats.waves++; if($Vars.headless) return; if(WAVES.length >= 4) WAVES.shift(); WAVES.push({x: x, y: y, R: r, p: power, t: 0, T: 26 + $Math.sqrt(r) * 3.4}); }
Events.run($Trigger.postDraw, () => {
    if(WAVES.length == 0 || bad) return; if(!$Vars.state.isGame()){ WAVES.length = 0; return; }
    if(!$Core.settings.getBool("synapse-shockwaves", true)){ WAVES.length = 0; return; }
    $t1();
});
// ---------------------------------------------------------------- shards of the hull
let SH = []; const vtx = [];
/** way: the direction it is blown apart in, or null for all round */
function shards(u, h, way){
    if($Vars.headless) return; let reg = u.type.region, n = $Math.min(56, $Math.round(8 + h * 0.42)), W = reg.width * reg.scl(), H = reg.height * reg.scl(), ca = $Mathf.cosDeg(u.rotation - 90), sa = $Mathf.sinDeg(u.rotation - 90); stats.shards += n;
    for(let i = 0; i < n; i++){
        let a = $Math.random() * 6.283, r = 0.08 + $Math.random() * 0.27, cx = $Math.cos(a) * r, cy = $Math.sin(a) * r, s = 0.05 + $Math.random() * 0.085, P = [], a0 = $Math.random() * 6.283;       // a ragged four-cornered cut, in shares of the picture
        for(let k = 0; k < 4; k++){ let q = a0 + k * 1.571 + ($Math.random() - 0.5) * 0.9, l = s * (0.55 + $Math.random() * 0.75); P.push($Math.cos(q) * l, $Math.sin(q) * l); }
        let ox = cx * W, oy = -cy * H, wx = ox * ca - oy * sa, wy = ox * sa + oy * ca, d = $Math.sqrt(wx * wx + wy * wy) || 1, sp = (0.5 + $Math.random() * 2.3) * (0.6 + h / 170), ex = 0, ey = 0; if(way != null){ let q = way + $Mathf.range(24), l = (1.6 + $Math.random() * 3) * (0.7 + h / 150); ex = $Angles.trnsx(q, l); ey = $Angles.trnsy(q, l); sp *= 0.35; }
        SH.push({reg: reg, cx: cx, cy: cy, P: P, W: W, H: H, x: u.x + wx, y: u.y + wy, vx: wx / d * sp + u.vel.x * 0.5 + ex, vy: wy / d * sp + u.vel.y * 0.5 + ey, z: 2 + $Math.random() * 6, vz: 1.1 + $Math.random() * 1.5 + h / 130, r: u.rotation - 90, w: $Mathf.range(9) * 30 / (15 + h * s * 3), t: 0, T: 360 + $Math.random() * 240, big: h * s, down: 0}); }
    if(SH.length > 260) SH.splice(0, SH.length - 260);
}
function shard(p, dx, dy, sc, col){
    let c = $Mathf.cosDeg(p.r), s = $Mathf.sinDeg(p.r), R = p.reg, mx = (R.u + R.u2) / 2, my = (R.v + R.v2) / 2, du = R.u2 - R.u, dv = R.v2 - R.v, m = $Color.clearFloatBits, V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24);
    for(let k = 0; k < 4; k++){ let a = p.P[k * 2], b = p.P[k * 2 + 1], x = a * p.W * sc, y = -b * p.H * sc, i = k * 6; V[i] = p.x + dx + x * c - y * s; V[i + 1] = p.y + dy + x * s + y * c; V[i + 2] = col; V[i + 3] = mx + (p.cx + a) * du; V[i + 4] = my + (p.cy + b) * dv; V[i + 5] = m; }
    $Draw.vert(R.texture, V, 0, 24); }
const fire = new $Effect(26, e => { $Draw.color($Color.white, $Pal.lightOrange, $Color.gray, e.fin()); $Fill.circle(e.x, e.y, e.rotation * (0.4 + e.fout() * 0.6)); });
// ---------------------------------------------------------------- the blast: fireballs that swell and turn to smoke, sized to the unit
const ball = new $Effect(110, 1200, cons(e => { let s = e.rotation; $Angles.randLenVectors(e.id, $Math.min(60, $Math.round(14 + s / 3)), s * (0.25 + 1.0 * e.finpow()), floatc2($c4(s, e)));
    $Draw.color(); }));  ball.layer = $Layer.flyingUnit + 1;
const flash = new $Effect(16, 1600, cons(e => { $Draw.color($Color.white, $Pal.lightOrange, e.fin()); $Draw.alpha(e.fout() * 0.8); $Fill.circle(e.x, e.y, e.rotation * (0.5 + e.finpow() * 0.9)); $Draw.color(); Drawf.light(e.x, e.y, e.rotation * 5, $Pal.lightOrange, e.fout()); })); flash.layer = $Layer.flyingUnit + 1.1;
function blast(u, h, way){
    let x = u.x, y = u.y; flash.at(x, y, h * 1.1); ball.at(x, y, h * 0.85); if(h > 60) Time.run(7, $c5(x, h, y)); shards(u, h, way);
    wave(x, y, 90 + h * 6, 3 + h * 0.11); $Effect.shake(4 + h * 0.16, 14 + h * 0.4, x, y); say(h > 90 ? $Sounds.explosionReactor : $Sounds.unitExplode3, x, y, h, cl(0.6 + h / 160, 0.6, 1.4)); if(h > 60) say($Sounds.explosionTitan || $Sounds.unitExplode3, x, y, h * 1.4, 0.8);
    let pit = crater(u, h); if(!pit) $Effect.scorch(x, y, $Math.min(9, $Math.round(h / 5))); let w = u.type.wreckRegions; for(let i = 0; i < w.length; i++) if(w[i].found()) WR.push({w: w[i], x: x + $Mathf.range(h * 0.4), y: y + $Mathf.range(h * 0.4), r: u.rotation - 90 + $Mathf.range(50), t: 0}); if(WR.length > 60) WR.splice(0, WR.length - 60);
}
// ---------------------------------------------------------------- v17.1: craters under big walkers and flyers
let CR = [], WR = [], clear = null, cr = {}; const CT = 600;
const creg = n => cr[n] || (cr[n] = $Core.atlas.find("synapse-crater-" + n)), walks = u => u.mounts != null && (u instanceof Mechc || u instanceof Legsc);
function crater(u, h){ let t = u.type; if(h < SLOW || !(t.flying || walks(u) || u.canBoost)) return false; let q = $Vars.world.tileWorld(u.x, u.y); if(q == null || q.floor().isLiquid || !q.floor().hasSurface()) return false;
    stats.craters++; if(CR.length >= 40) CR.shift(); CR.push({x: u.x, y: u.y, d: h * 1.55, n: h > 80 ? ($Math.random() < 0.5 ? "c" : "d") : ($Math.random() < 0.5 ? "a" : "b"), t: 0, f: $Math.random() < 0.5 ? -1 : 1}); return true; }
// ---------------------------------------------------------------- v17.1: legs give way and stay on the hull
const ease = k => { k = cl(k, 0, 1); return k < 0.72 ? k * k / 0.5184 : 1 - $Math.sin((k - 0.72) / 0.28 * $Math.PI) * 0.07; };       // falls, bounces a little
function limpStart(u){ let t = u.type, g = {}; if(u instanceof Legsc && u.legs != null && u.legs.length > 0){ g.L = []; let n = u.legs.length; for(let i = 0; i < n; i++){ let l = u.legs[i], h = u.legOffset(new Vec2(), i), hx = h.x, hy = h.y, a = $Mathf.angle(l.base.x - u.x - hx, l.base.y - u.y - hy), d = $Mathf.dst(l.base.x - u.x, l.base.y - u.y, hx, hy), R = $Math.max(d, t.legLength * 0.75);
            let side = $Math.random() < 0.5 ? -1 : 1, a2 = a + $Mathf.range(26), r2 = R * $Mathf.random(0.72, 0.98), bend = side * t.legLength * $Mathf.random(0.1, 0.3); g.L.push({hx: hx, hy: hy, bx: l.base.x - u.x, by: l.base.y - u.y, jx: l.joint.x - u.x, jy: l.joint.y - u.y, ex: hx + $Angles.trnsx(a2, r2), ey: hy + $Angles.trnsy(a2, r2),
                kx: hx + $Angles.trnsx(a2, r2 * 0.5, bend), ky: hy + $Angles.trnsy(a2, r2 * 0.5, bend), w: $Math.random() * 0.45}); } }
    else if(u instanceof Mechc) g.M = [-1, 1].map($f6); else return null;
    g.rot = Number(u.baseRotation); return g; }
/** k = how far the fall has got (0-1); drawn relative to the unit */
function limpDraw(u, g, k, tone, al){ let t = u.type; $Draw.mixcol(); $Draw.color(tone, tone, tone, al);
    if(g.L){ let n = g.L.length; for(let i = 0; i < n; i++){ let l = g.L[i], q = ease((k - l.w * 0.5) / (1 - l.w * 0.5)), m = $c7(q), hx = u.x + l.hx, hy = u.y + l.hy, bx = u.x + m(l.bx, l.ex), by = u.y + m(l.by, l.ey), jx = u.x + m(l.jx, l.kx), jy = u.y + m(l.jy, l.ky), f = i >= n / 2 ? 1 : -1, s = t.legRegion.scl();
            if(t.footRegion.found()) $Draw.rect(t.footRegion, bx, by, $Angles.angle(hx, hy, bx, by)); let e = Tmp.v1.set(jx - bx, jy - by).setLength(t.legExtension), ax = jx + e.x, ay = jy + e.y;
            let upper = $c8(t, s, f, hx, hy, jx, jy), lower = $c9(t, s, f, ax, ay, bx, by); if(t.legBaseUnder){ lower(); upper(); }else{ upper(); lower(); }
            if(t.jointRegion.found()) $Draw.rect(t.jointRegion, jx, jy); }
        if(t.baseJointRegion.found()) for(let i = 0; i < n; i++) $Draw.rect(t.baseJointRegion, u.x + g.L[i].hx, u.y + g.L[i].hy, g.rot); }
    else{ let R = g.legs, w = R.width * R.scl(), h = R.height * R.scl(); g.M.forEach($c10(k, R, u, g, w, h)); }
    $Draw.color(); $Lines.stroke(1); }
/** the hull above its own limp legs: the type's drawing without the standing legs */
function hullDraw(u, g){ let t = u.type; if(clear == null) clear = $Core.atlas.find("clear"); let F = ["legRegion", "legBaseRegion", "footRegion", "jointRegion", "baseJointRegion"], keep = F.map($c11(t)); $t2(g, t, F, u, keep); }
const small = (x, y, h) => { let a = $Math.random() * 360, r = $Math.random() * h * 0.42, s = h * (0.1 + $Math.random() * 0.12); x += $Angles.trnsx(a, r); y += $Angles.trnsy(a, r); flash.at(x, y, s); ball.at(x, y, s * 1.3); if($Math.random() < 0.6) say($Sounds.explosion, x, y, h, 0.35 + h / 400); $Effect.shake(h / 60, 6, x, y); };
// ---------------------------------------------------------------- slow deaths
const GOO = require("goo").MARK; const MARK = {}; let GH = [], falling = {}, tick = 0;
const slow = t => t.hitSize >= SLOW;
Events.on(EventType.ContentInitEvent, () => { $Core.app.post(run($f12)); });
const isBig = t => MARK[t.name] === 1;
Events.on(EventType.UnitDestroyEvent, e => { let u = e.unit, t = u.type; if(!isBig(t) || u.spawnedByCore || $Vars.headless) return; delete falling[u.id];
    let way = require("crash").wayOf(u); if(!t.flying && slow(t) && way == null){ stats.slow++; let g = limpStart(u); if(g != null){ stats.limp++; g.legs = t.legRegion; } GH.push({u: u, g: g, x: u.x, y: u.y, t: 0, T: cl(40 + (t.hitSize - SLOW) * 1.9, 45, 260), n: 0}); groan(u); }else blast(u, t.hitSize, way); });
function groan(u){ let h = u.type.hitSize; say($Sounds.wreckFallBig, u.x, u.y, h * 1.25, cl(0.7 + h / 250, 0.7, 1.3)); }
Events.run($Trigger.update, () => {
    if(!$Vars.state.isGame()){ GH = []; SH = []; CR = []; WR = []; falling = {}; return; } if($Vars.state.isPaused()) return; let dt = Time.delta;
    for(let i = WAVES.length - 1; i >= 0; i--) if((WAVES[i].t += dt) >= WAVES[i].T) WAVES.splice(i, 1);
    if($Vars.headless) return;
    if((tick += dt) >= 6){ tick = 0; Groups.unit.each(cons($f13)); }
    for(let i = GH.length - 1; i >= 0; i--){ let g = GH[i], h = g.u.type.hitSize; g.t += dt; g.n -= dt; if(g.n <= 0){ g.n = $Math.max(3, 16 * (1 - g.t / g.T)) * (0.6 + $Math.random() * 0.8); small(g.x, g.y, h); if($Math.random() < 0.3) $Fx.fallSmoke.at(g.x + $Mathf.range(h / 2), g.y + $Mathf.range(h / 2)); } if(g.t >= g.T){ GH.splice(i, 1); g.u.x = g.x; g.u.y = g.y; blast(g.u, h, g.way); } }
    for(let i = CR.length - 1; i >= 0; i--) if((CR[i].t += dt) > CT) CR.splice(i, 1); for(let i = WR.length - 1; i >= 0; i--) if((WR[i].t += dt) > CT) WR.splice(i, 1);
    for(let i = SH.length - 1; i >= 0; i--){ let p = SH[i]; p.t += dt; if(p.t > p.T){ SH.splice(i, 1); continue; } if(p.down > 2) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 0.075 * dt; p.r += p.w * dt; if(p.big > 2.2 && p.t < 60 && $Mathf.chanceDelta(0.22)) fire.at(p.x, p.y + p.z * 0.4, cl(p.big * 0.35, 0.8, 5)); if(p.z <= 0){ p.z = 0; p.down++; p.vz = $Math.abs(p.vz) * 0.32; p.vx *= 0.45; p.vy *= 0.45; p.w *= 0.4; if(p.down == 1 && p.big > 3) $Fx.unitLandSmall.at(p.x, p.y, 0, $Pal.darkerGray); if(p.down > 2) p.w = 0; } }
});
Events.run($Trigger.draw, () => {
    if($Vars.headless) return;
    GH.forEach($f14);
    let cv = $Core.camera.position, cw = $Core.camera.width; CR.forEach($c15(cv, cw));
    WR.forEach($c16(cv, cw));
    if(SH.length == 0) return; let v = $Core.camera.position, w = $Core.camera.width, see = SH.filter($c17(v, w));
    let low = see.filter($f18), high = see.filter($f19); $Draw.z($Layer.debris + 0.1); see.forEach($f20);
    low.forEach($f21); $Draw.z($Layer.flyingUnit + 0.5); high.forEach($f22); $Draw.reset();
});
module.exports = {craters: () => CR, wrecks: () => WR, wave: wave, blast: blast, ball: ball, flash: flash, pitch: pitch, stats: stats, ghosts: () => GH, bits: () => SH, shards: shards, MARK: MARK, isBig: isBig, broken: () => bad};
function $t1(){ try{ $b1(); }catch(e){ bad = true; Log.err("[Synapse] shockwave: " + e); } }
function $b1(){
        let w = $Core.graphics.getWidth(), h = $Core.graphics.getHeight(), sc = $Vars.renderer.getDisplayScale(); if(sh == null){ sh = new Shader(VERT, FRAG); tex = new Texture(4, 4); tex.setFilter(Texture.TextureFilter.linear); tex.setWrap(Texture.TextureWrap.clampToEdge); }
        $Draw.flush(); tex.bind(0); Gl.copyTexImage2D(Gl.texture2d, 0, 6407, 0, 0, w, h, 0);
        sh.bind(); sh.setUniformi("u_texture", 0); sh.setUniformf("u_res", w, h); let wd = [1, 1, 1, 1];
        for(let i = 0; i < 4; i++){ let q = WAVES[i]; if(!q){ sh.setUniformf("u_w" + i, 0, 0, 0, 0); continue; } let k = q.t / q.T, r = q.R * (1 - $Math.pow(1 - k, 1.7)), v = $Core.camera.project(new Vec2(q.x, q.y)); wd[i] = (14 + r * 0.22) * sc; sh.setUniformf("u_w" + i, v.x, v.y, r * sc, q.p * sc * (1 - k) * (1 - k * 0.3)); }
        sh.setUniformf("u_wide", wd[0], wd[1], wd[2], wd[3]); $Draw.blit(tex, sh);
    }
function $t2(g, t, F, u, keep){ try{ $b2(g, t, F, u, keep); }catch(e){} finally{ F.forEach($c23(t, keep)); } }
function $b2(g, t, F, u, keep){ if(g.M) t.legRegion = clear; else F.forEach($c24(t)); t.draw(u); }
function $t3(u){ try{ $b3(u); }catch(e){} }
function $b3(u){ u.type.draw(u); }
function $c4(s, e){ return (x, y) => { let d = 1 - $Math.sqrt(x * x + y * y) / (s * 1.4), k = cl(e.fin() * 1.5 - d * 0.25, 0, 1); $Draw.color($Color.white, k < 0.25 ? $Pal.lightishOrange : $Pal.lightOrange, $Math.min(1, k * 4)); if(k > 0.25) $Draw.color($Pal.lightOrange, $Color.darkGray, $Math.min(1, (k - 0.25) * 3)); $Draw.alpha(cl((1 - e.fin()) * 1.8, 0, 0.9)); $Fill.circle(e.x + x, e.y + y, s * (0.17 + 2.4 / (s + 12)) * (0.35 + d * 0.8) * (0.55 + 0.45 * $Math.sin($Math.min(1, e.fin() * 2.2 + 0.2) * 1.571))); }; }
function $c5(x, h, y){ return () => ball.at(x + $Mathf.range(h * 0.3), y + $Mathf.range(h * 0.3), h * 0.55); }
function $f6(i){ return ({i: i, out: $Mathf.random(0.2, 0.32), fwd: $Mathf.range(0.22), r: $Mathf.random(16, 40) * ($Math.random() < 0.25 ? -1 : 1), w: $Math.random() * 0.4}); }
function $c7(q){ return (a, b) => a + (b - a) * q; }
function $c8(t, s, f, hx, hy, jx, jy){ return () => { $Lines.stroke(t.legRegion.height * s * f); $Lines.line(t.legRegion, hx, hy, jx, jy, false); }; }
function $c9(t, s, f, ax, ay, bx, by){ return () => { $Lines.stroke(t.legBaseRegion.height * s * f); $Lines.line(t.legBaseRegion, ax, ay, bx, by, false); }; }
function $c10(k, R, u, g, w, h){ return l => { let q = ease((k - l.w * 0.5) / (1 - l.w * 0.5)); $Draw.rect(R, u.x + $Angles.trnsx(g.rot - 90, l.i * l.out * w * q, l.fwd * h * q), u.y + $Angles.trnsy(g.rot - 90, l.i * l.out * w * q, l.fwd * h * q), w * l.i, h, g.rot - 90 - l.i * l.r * q); }; }
function $c11(t){ return f => t[f]; }
function $f12(){ $Vars.content.units().each(cons($f25)); }
function $f13(u){ if(!u.dead || !isBig(u.type)) return; if(!falling[u.id]){ falling[u.id] = 1; stats.falls++; groan(u); wave(u.x, u.y, 40 + u.type.hitSize * 2, 2 + u.type.hitSize * 0.04); } if($Math.random() < 0.55) small(u.x, u.y, u.type.hitSize); }
function $f14(g){ let k = g.t / g.T, j = 0.4 + k * k * g.u.type.hitSize * 0.02, u = g.u; u.x = g.x + $Mathf.range(j); u.y = g.y + $Mathf.range(j); u.hitTime = $Math.random() < 0.15 + k * 0.4 ? 0.8 : 0; if(g.g == null){ $t3(u); }else{ $Draw.z(u.type.groundLayer - 0.02); limpDraw(u, g.g, g.t / $Math.min(g.T * 0.6, 80), 0.9, 1); $Draw.reset(); hullDraw(u, g.g); } $Draw.reset(); }
function $c15(cv, cw){ return c => { if($Math.abs(c.x - cv.x) > cw || $Math.abs(c.y - cv.y) > cw) return; $Draw.z($Layer.scorch - 0.5); $Draw.alpha($Math.min(1, (CT - c.t) / 180)); $Draw.rect(creg(c.n), c.x, c.y, c.d * c.f, c.d); $Draw.reset(); }; }
function $c16(cv, cw){ return c => { if($Math.abs(c.x - cv.x) > cw || $Math.abs(c.y - cv.y) > cw) return; let a = $Math.min(1, (CT - c.t) / 240); $Draw.z($Layer.debris); $Draw.color(0.7, 0.7, 0.72, a); $Draw.rect(c.w, c.x, c.y, c.r); $Draw.reset(); }; }
function $c17(v, w){ return p => $Math.abs(p.x - v.x) < w && $Math.abs(p.y - v.y) < w; }
function $f18(p){ return (p.down > 0 || p.z < 8); }
function $f19(p){ return (!(p.down > 0 || p.z < 8)); }
function $f20(p){ let a = $Math.min(1, (p.T - p.t) / 90); shard(p, -p.z * 0.6 - 0.8, -p.z * 0.6 - 0.8, 1, $Color.toFloatBits(0, 0, 0, 0.3 * a)); }
function $f21(p){ let a = $Math.min(1, (p.T - p.t) / 90); shard(p, 0, p.z * 0.4, 1, $Color.toFloatBits(0.62, 0.62, 0.66, a)); }
function $f22(p){ return (shard(p, 0, p.z * 0.4, 1 + p.z / 160, $Color.toFloatBits(0.8, 0.8, 0.84, 1))); }
function $c23(t, keep){ return (f, i) => { t[f] = keep[i]; }; }
function $c24(t){ return f => { t[f] = clear; }; }
function $f25(t){
    if(t.minfo.mod == null) return;       // v17.1: the game's own units keep their own deaths
    if(GOO[t.name] !== undefined) return;       // v18.9: organic creatures burst into goo instead
    if(!big(t) || !t.createScorch || t.deathExplosionEffect == $Fx.none || /missile|culmination|vehicle|synapse-oblivion$|synapse-octaplex$|synapse-occultation$/.test(t.name)) return;
    MARK[t.name] = 1; t.createScorch = false; t.deathExplosionEffect = $Fx.none; t.deathSound = $Sounds.none; t.deathShake = 0;
    if(t.flying && t.createWreck){ t.fallSpeed = $Math.min(t.fallSpeed, cl(0.018 * $Math.pow(22 / t.hitSize, 0.9), 0.0032, 0.018)); t.wreckSound = $Sounds.none; } }
})();
