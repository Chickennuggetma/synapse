// v17.0: how height looks. (1) units and buildings in holes are drawn smaller (bigger on hills); (2) switch: a slightly slanted view; (3) switch: smooth
// ground instead of steps. (2) and (3) only shade the floor, before anything
// that stands on it is drawn (v17.1: nothing is moved or bent any more), from a small height map of the tiles on the screen.
const $Vars = Vars, $Core = Core, $Log = Log, $Mathf = Mathf, $Draw = Draw, $Trigger = Trigger, $Groups = Groups, $EventType = EventType, $Math = Math;
(function(){
const T = require("terrain"), ANG = "synapse-angled", SMO = "synapse-smoothground", on = k => !$Vars.headless && $Core.settings.getBool(k, false); T.setView({smooth: () => on(SMO)});
const size = l => l <= -2 ? 0.76 : l == -1 ? 0.88 : l >= 2 ? 1.1 : l == 1 ? 1.05 : 1, M = new Mat(), ID = new Mat();
let tv = null, br = null, tree = null, stats = {shrunk: 0, shots: 0, units: 0, blocks: 0, frames: 0}, bad = {};
const once = (k, e) => { if(!bad[k]){ bad[k] = 1; $Log.err("[Synapse] terrain " + k + ": " + e); } };
function scaled(x, y, sx, sy, rot, f){ let v = M.val, c = $Mathf.cosDeg(rot), s = $Mathf.sinDeg(rot), a = c * c * sx + s * s * sy, b = c * s * (sx - sy), d = s * s * sx + c * c * sy; v[0] = a; v[1] = b; v[2] = 0; v[3] = b; v[4] = d; v[5] = 0; v[6] = x - a * x - b * y; v[7] = y - b * x - d * y; v[8] = 1; $Draw.trans(M); try{ f(); }finally{ $Draw.trans(ID); $Draw.reset(); } }
// ---------------------------------------------------------------- units: taken out of the game's own drawing list while they stand in a hole
const held = {}, SC = {};
Events.run($Trigger.update, () => { if($Vars.headless || !$Vars.state.isGame()) return; if(!T.any()) return;
    $Groups.unit.each(cons($f10)); });
let idx = null;
function take(u){ return $t1(u); }
function back(u){ if(!held[u.id]) return; delete held[u.id]; if(u.isAdded()) $t2(u); }
Events.on($EventType.WorldLoadEvent, () => { for(let k in held) delete held[k]; for(let k in SC) delete SC[k]; });
Events.run($Trigger.draw, () => {
    if($Vars.headless) return; let c = $Core.camera; for(let id in held){ let u = held[id]; if(!u.isAdded()){ delete held[id]; delete SC[id]; continue; } let s = SC[id]; if(s === undefined) continue; let k = u.type.clipSize; if($Math.abs(u.x - c.position.x) > c.width / 2 + k || $Math.abs(u.y - c.position.y) > c.height / 2 + k) continue;
        stats.units++; $Draw.draw(u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01), run($c11(u, s))); } $Draw.reset(); });
// v17.4: what other scripts draw on such a unit (minigun barrels, wheels, arms, armour plates) goes into the sprite batch at full size: those corners
// are pulled in towards the unit afterwards, each at its own depth. Corners far from the unit (the far end of a beam) stay where they are.
let BF = null; const bf = (n, v) => { let f = BF[n]; return v === undefined ? f.get($Core.batch) : f.set($Core.batch, v); };
function shrink(u, f){
    let s = SC[u.id], q0 = -1, v0 = 0;
    try{ if(BF == null){ BF = {}; let c = java.lang.Class.forName("arc.graphics.g2d.SpriteBatch", true, $Vars.mods.getClass().getClassLoader()); ["requestVerts", "requestVertOffset", "requests", "numRequests"].forEach($c12(c)); BF.run = java.lang.Class.forName("arc.graphics.g2d.SpriteBatch$DrawRequest", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("run"); BF.run.setAccessible(true); }
        q0 = Number(bf("numRequests")); v0 = Number(bf("requestVertOffset")); }catch(e){ once("shrink", e); }
    let x = u.x, y = u.y; f(u); if(q0 < 0) return;
    $t3(u, v0, x, y, s, q0); }
function wrapRun(q, x, y, s){ let r = BF.run.get(q); if(r != null) BF.run.set(q, run($c13(x, y, s, r))); }
require("vis").shrinker({on: u => SC[u.id] !== undefined, draw: shrink});
// ---------------------------------------------------------------- buildings: taken off the list of tiles to draw, drawn here instead
let mine = [], baked = [], left = -1, age = 0; Events.on($EventType.WorldLoadEvent, () => { mine = []; baked = []; left = -1; });
const line = b => b instanceof Conveyor || b instanceof Conduit || b instanceof Duct || b instanceof StackConveyor;
Events.run($Trigger.drawOver, () => {
    if($Vars.headless || !T.any()) return;
    $t4(); });
function one(b, s){ let bl = b.block, me = $Vars.player.team(), see = !b.inFogTo(me); if(!see && !b.wasVisible) return; stats.blocks++; if(see){ b.visibleFlags |= 1 << me.id; b.wasVisible = true; } let ln = line(bl);
    $Draw.draw(Layer.block + 0.001, run($c14(b, ln, s, bl, me))); }
// walls and a few others are kept in a baked picture: leave the ones in holes out of it
function unbake(b){ if(!b.block.drawCached || size(T.lap(b.tile, true)) == 1) return; $t5(b); }
Events.on($EventType.TileChangeEvent, e => { dirty(e.tile.x, e.tile.y); if(!$Vars.headless && T.any() && e.tile.build != null) unbake(e.tile.build); });
Events.on($EventType.WorldLoadEvent, () => { CH = {}; if(!$Vars.headless) $Core.app.post(run($f15)); });
// ---------------------------------------------------------------- cliffs and slopes, painted on the floor
const MUL = new Blending(Gl.dstColor, Gl.srcColor);       // the ground times twice the shade: grey leaves it as it is
let CH = {}, pix = null, tex = null, sh = null, dead = false; const N = 256, C = 32;
const dirty = (x, y) => { [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach($c16(x, y)); }; T.listen(dirty);
const FR = ["#define HIGHP", "varying vec2 v_uv;", "uniform sampler2D u_texture; uniform vec4 u_view; uniform vec4 u_opt;",
    "float hn(vec2 w){ return texture2D(u_texture, (floor(w) + 0.5) / 256.0).r * 5.0 - 2.0; }",
    "float hs(vec2 w){ vec2 q = w - 0.5, f = fract(q); f = f * f * (3.0 - 2.0 * f); vec2 b = floor(q); return mix(mix(hn(b + 0.5), hn(b + vec2(1.5, 0.5)), f.x), mix(hn(b + vec2(0.5, 1.5)), hn(b + 1.5), f.x), f.y); }",
    "float hb(vec2 w){ return (hs(w) * 2.0 + hs(w + vec2(0.7, 0.0)) + hs(w - vec2(0.7, 0.0)) + hs(w + vec2(0.0, 0.7)) + hs(w - vec2(0.0, 0.7))) / 6.0; }",
    "void main(){ vec2 w = u_view.xy + v_uv * u_view.zw; float dark = 0.0, light = 0.0;",
    "  if(u_opt.y > 0.5){ float e = 0.35, h = hb(w), k = u_opt.x > 0.5 ? 1.35 : 1.0; vec2 d = vec2(hb(w + vec2(e, 0.0)) - hb(w - vec2(e, 0.0)), hb(w + vec2(0.0, e)) - hb(w - vec2(0.0, e)));",
    "    float s = (d.x * 0.42 - d.y * 0.62) * k + min(h, 0.0) * 0.13 + max(h, 0.0) * 0.05; dark = clamp(-s, 0.0, 0.58); light = clamp(s * 0.55, 0.0, 0.3); }",
    "  else { float h = hn(w); vec2 f = fract(w); float n = hn(w + vec2(0.0, 1.0)) - h, l = hn(w - vec2(1.0, 0.0)) - h, r = hn(w + vec2(1.0, 0.0)) - h, b = hn(w - vec2(0.0, 1.0)) - h, t = 1.0 - f.y;",
    "    if(l > 0.5) dark = max(dark, 0.36 * (1.0 - smoothstep(0.0, 0.16 + 0.14 * min(l, 2.0), f.x)));",
    "    if(r > 0.5) dark = max(dark, 0.2 * (1.0 - smoothstep(0.0, 0.2, 1.0 - f.x)));",
    "    if(n > 0.5){ float F = min(0.22 + 0.24 * n, 0.92); if(t < F){ dark = mix(0.36, 0.58, t / F); if(t < 0.07){ dark = 0.0; light = 0.22; } } else dark = max(dark, 0.34 * (1.0 - smoothstep(F, min(F + 0.45, 1.0), t))); }",
    "    if(b < -0.5 && f.y < 0.07){ dark = 0.0; light = 0.22; } }",
    "  gl_FragColor = vec4(vec3(clamp(0.5 * (1.0 - dark + light * 1.6), 0.0, 1.0)), 0.5); }"].join("\n"), VT = "attribute vec4 a_position;\nattribute vec2 a_texCoord0;\nvarying vec2 v_uv;\nvoid main(){ v_uv = a_texCoord0; gl_Position = a_position; }";
function chunk(cx, cy){ let p = new Pixmap(C, C); for(let y = 0; y < C; y++) for(let x = 0; x < C; x++){ let l = T.level(cx * C + x, cy * C + y), v = $Math.round((l + 2) * 51); p.set(x, y, (v << 24) | 255); } tex.draw(p, ((cx % 8) + 8) % 8 * C, ((cy % 8) + 8) % 8 * C); p.dispose(); }
Events.run($Trigger.draw, () => {
    let a = on(ANG), s = on(SMO); if(!a && !s || dead || !T.any() || !$Vars.state.isGame()) return; let c = $Core.camera, W = c.width / 8, HH = c.height / 8; if(W > 220 || HH > 220) return;
    $t6(c, W, HH, a, s);
});
// ---------------------------------------------------------------- shots leave the smaller gun: new bullets and flashes of a unit in a hole are pulled in with it
let last = -1; const pull = (o, u, s) => { o.x = u.x + (o.x - u.x) * s; o.y = u.y + (o.y - u.y) * s; };
Events.run($Trigger.afterGameUpdate, () => {
    if($Vars.headless || !T.any()) return; let from = last, now = EntityGroup.nextId(), L = []; last = now; if(from < 0) return; for(let id in SC) if(held[id] && held[id].isAdded()) L.push(held[id]); if(L.length == 0) return;
    $t7(from, L); });
const redo = () => { if($Vars.state.isGame() && !$Vars.headless) $t8(); };
function flip(k, v){ $Core.settings.put(k, java.lang.Boolean.valueOf(v)); if(k == SMO) redo(); }
module.exports = {ANG: ANG, SMO: SMO, flip: flip, on: on, stats: stats, held: held, size: size, scales: SC, broken: () => dead || Object.keys(bad).length > 0, prefs: t => { t.checkPref(ANG, false); t.checkPref(SMO, false, boolc($f17)); }};
const boolc = f => new Boolc({get: f});
function $t1(u){ try{ return $b1(u); }catch(e){ once("take", e); } }
function $b1(u){ let i = -1, n = $Groups.draw.size(); for(let k = 0; k < n; k++) if($Groups.draw.index(k) == u){ i = k; break; } if(i < 0) return; $Groups.draw.removeIndex(u, i); u.setIndex__draw(-1); held[u.id] = u; }
function $t2(u){ try{ $b2(u); }catch(e){ once("back", e); } }
function $b2(u){ u.setIndex__draw($Groups.draw.addIndex(u)); }
function $t3(u, v0, x, y, s, q0){ try{ $b3(u, v0, x, y, s, q0); }catch(e){ once("shrink", e); } }
function $b3(u, v0, x, y, s, q0){ let V = bf("requestVerts"), v1 = Number(bf("requestVertOffset")), q1 = Number(bf("numRequests")), R = $Math.pow(u.hitSize * 2.5 + 10, 2);
        for(let i = v0; i < v1; i += 6){ let dx = V[i] - x, dy = V[i + 1] - y; if(dx * dx + dy * dy > R) continue; V[i] = x + dx * s; V[i + 1] = y + dy * s; }
        if(q1 > q0){ let Q = bf("requests"); for(let i = q0; i < q1; i++) wrapRun(Q[i], x, y, s); } stats.shrunk++;
    }
function $t4(){ try{ $b4(); }catch(e){ once("blocks", e); } }
function $b4(){ if(tv == null){ let f = java.lang.Class.forName("mindustry.graphics.BlockRenderer", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("tileview"); f.setAccessible(true); br = f; } tv = br.get($Vars.renderer.blocks);
        // the engine keeps this list until the camera moves or something changes: look through it again only when it is a new one
        if(tv.size != left || ++age > 20){ let fresh = []; for(let i = tv.size - 1; i >= 0; i--){ let b = tv.get(i).build; if(b == null || size(T.lap(b.tile, true)) == 1) continue; tv.remove(i); fresh.push(b); } if(fresh.length > 0) mine = fresh; left = tv.size; age = 0; }
        for(let i = mine.length - 1; i >= 0; i--){ let b = mine[i], s; if(!b.isAdded() || (s = size(T.lap(b.tile, true))) == 1){ mine.splice(i, 1); left = -1; continue; } one(b, s); }
        let c = $Core.camera, cw = c.width / 2 + 20, ch = c.height / 2 + 20; for(let i = baked.length - 1; i >= 0; i--){ let b = baked[i]; if(!b.isAdded() || b.tile.build != b){ baked.splice(i, 1); continue; } if($Math.abs(b.x - c.position.x) > cw || $Math.abs(b.y - c.position.y) > ch) continue; one(b, size(T.lap(b.tile, true))); }
    }
function $t5(b){ try{ $b5(b); }catch(e){ once("bake", e); } }
function $b5(b){ if(tree == null){ tree = java.lang.Class.forName("mindustry.graphics.BlockRenderer", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("blockCachedTree"); tree.setAccessible(true); } tree.get($Vars.renderer.blocks).remove(b.tile); b.recache(); if(baked.indexOf(b) < 0) baked.push(b); }
function $t6(c, W, HH, a, s){ try{ $b6(c, W, HH, a, s); }catch(e){ dead = true; $Log.err("[Synapse] terrain view: " + e); } }
function $b6(c, W, HH, a, s){
        let x0 = c.position.x / 8 - W / 2 + 0.5, y0 = c.position.y / 8 - HH / 2 + 0.5;
        if(sh == null){ sh = new Shader(VT, FR); pix = new Pixmap(N, N); tex = new Texture(pix); tex.setFilter(Texture.TextureFilter.nearest); tex.setWrap(Texture.TextureWrap.repeat); }
        let left = 6, x1 = x0 + W >> 5, y1 = y0 + HH >> 5; for(let cy = y0 - 2 >> 5; cy <= y1; cy++) for(let cx = x0 - 1 >> 5; cx <= x1; cx++){ let id = (cx & 7) + "/" + (cy & 7), me = cx + "," + cy; if(CH[me] && CH[id] == me || left <= 0) continue; left--; chunk(cx, cy); CH[me] = 1; CH[id] = me; }
        let mx = $Math.floor(x0 / N) * N, my = $Math.floor(y0 / N) * N;
        $Draw.draw(Layer.floor + 1, run($c18(x0, mx, y0, my, W, HH, a, s)));
    }
function $t7(from, L){ try{ $b7(from, L); }catch(e){ once("shots", e); } }
function $b7(from, L){
        let G = $Groups.bullet; for(let i = G.size() - 1; i >= 0 && i > G.size() - 400; i--){ let b = G.index(i); if(b.id <= from) continue; let u = b.owner; if(u == null || !(u instanceof Unit) || !held[u.id] || SC[u.id] === undefined) continue; let R = u.type.hitSize * 1.6 + 16; if($Mathf.dst2(b.x, b.y, u.x, u.y) > R * R) continue; pull(b, u, SC[u.id]); b.lastX = b.x; b.lastY = b.y; b.originX = b.x; b.originY = b.y; stats.shots++; }
        L.forEach($c19(from));
        G = $Groups.draw; for(let i = G.size() - 1; i >= 0 && i > G.size() - 250; i--){ let f = G.index(i); if(!(f instanceof EffectState) || f.id <= from) continue; for(let k = 0; k < L.length; k++){ let u = L[k], R = u.type.hitSize * 0.9 + 6; if($Mathf.dst2(f.x, f.y, u.x, u.y) < R * R){ pull(f, u, SC[u.id]); break; } } }
    }
function $t8(){ try{ $b8(); }catch(e){ once("reload", e); } }
function $b8(){ $Vars.renderer.blocks.floor.reload(); }
function $t9(x0, mx, y0, my, W, HH, a, s){ try{ $b9(x0, mx, y0, my, W, HH, a, s); }catch(e){ dead = true; $Log.err("[Synapse] terrain view: " + e); } }
function $b9(x0, mx, y0, my, W, HH, a, s){ $Draw.flush(); tex.bind(0); sh.bind(); sh.setUniformi("u_texture", 0); sh.setUniformf("u_view", x0 - mx, y0 - my, W, HH); sh.setUniformf("u_opt", a ? 1 : 0, s ? 1 : 0, 0, 0); MUL.apply(); $Draw.blit(tex, sh); Blending.normal.apply(); stats.frames++; }
function $f10(u){ let g = !u.type.flying && !u.type.internal && u.type.hitSize < T.GIANT && !u.isFlying() && u.type.name.indexOf("vehicle") < 0, w = g ? size(T.level(u.tileX(), u.tileY())) : 1, s = SC[u.id]; if(s === undefined){ if(w == 1) return; s = w; } s += (w - s) * $Math.min(1, 0.13 * Time.delta);
        if($Math.abs(s - 1) < 0.004 && w == 1){ delete SC[u.id]; back(u); }else{ SC[u.id] = s; if(!held[u.id]) take(u); } }
function $c11(u, s){ return () => scaled(u.x, u.y, s, s, 0, $c20(u)); }
function $c12(c){ return n => { let x = c.getDeclaredField(n); x.setAccessible(true); BF[n] = x; }; }
function $c13(x, y, s, r){ return () => scaled(x, y, s, s, 0, $c21(r)); }
function $c14(b, ln, s, bl, me){ return () => { scaled(b.x, b.y, ln ? 1 : s, s, ln ? b.rotation * 90 : 0, $c22(bl, b, me)); }; }
function $f15(){ if(T.any()) $Vars.world.tiles.eachTile(cons($f23)); }
function $c16(x, y){ return q => { delete CH[(x + q[0] >> 5) + "," + (y + q[1] >> 5)]; }; }
function $f17(v){ return (redo()); }
function $c18(x0, mx, y0, my, W, HH, a, s){ return () => { $t9(x0, mx, y0, my, W, HH, a, s); }; }
function $c19(from){ return u => { let m = u.mounts, s = SC[u.id]; for(let i = 0; i < m.length; i++){ let b = m[i].weapon.continuous || m[i].weapon.alwaysContinuous ? m[i].bullet : null; if(b != null && b.id <= from && b.isAdded()) pull(b, u, s); } }; }
function $c20(u){ return () => u.draw(); }
function $c21(r){ return () => r.run(); }
function $c22(bl, b, me){ return () => { if(bl.drawCached) b.drawCached(); b.draw(); if(b.damaged()) b.drawCracks(); if(b.team != me && bl.drawTeamOverlay) b.drawTeam(); }; }
function $f23(t){ if(t.build != null && t.build.tile == t) unbake(t.build); }
})();
