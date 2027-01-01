// v19.5: closed all the way round, under a hood that hides everything: there is no body any more, only cloth (tools/icehood.py).
// v18.8: the Ice Mage's white cloak (user: "Ice Mage should have like a white cloak that flows in the wind around it").
//   Cloth of 41 strips hung from the shoulders, open only in front. Every strip is a chain: it trails behind when the mage walks or turns, leans with a wind that keeps veering and gusting, and passes waves from the
//   shoulders to the hem. The cloth has a height, and the light falls on that height, so the cloth is shaded by how it moves and not by its picture. Snow drifts round it with the same wind.
const $Math = Math, $Color = Color, $Vars = Vars, $Draw = Draw;
(function(){
const Waking = require("profiler").only(["ice-mage"]);       // v23.6: asleep while there is none on the map
let vis = require("vis"), T = null, reg = null, S = {}; const N = 40, M = 12, PI = $Math.PI, V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24 * N * M), ARC = PI, tmp = new $Color(), SHADE = $Color.valueOf("7c92bc"), LIGHT = $Color.valueOf("ffffff");
Events.on(EventType.ContentInitEvent, () => { T = $Vars.content.unit("synapse-ice-mage"); });
Events.on(EventType.WorldLoadEvent, () => { S = {}; });
const wrap = a => $Math.atan2($Math.sin(a), $Math.cos(a));
function state(u){ let s = S[u.id]; if(s != null && s.u == u) return s; s = S[u.id] = {u: u, t: $Math.random() * 1000, A: [], fl: [], rot: u.rotation}; for(let j = 0; j <= N; j++){ let a = []; for(let i = 0; i <= M; i++) a.push(0); s.A.push(a); } for(let i = 0; i < 34; i++) s.fl.push([$Math.random(), $Math.random() * 6.3, 0.6 + $Math.random() * 0.8, $Math.random()]); return s; }
const X = [], Y = [], H = [];
function draw(u){
    let s = state(u), dt = $Vars.state.isPaused() ? 0 : $Math.min(3, Time.delta), t = s.t += dt, r = u.rotation * PI / 180, c = $Math.cos(r), n = $Math.sin(r), k = u.type.hitSize / 193.5, turn = wrap((u.rotation - s.rot) * PI / 180); s.rot = u.rotation;
    // the wind of the map, veering slowly, with gusts; walking makes wind of its own
    let wd = 2.4 + 0.9 * $Math.sin(t * 0.0031) + 0.5 * $Math.sin(t * 0.0083 + 1), gust = 0.55 + 0.3 * $Math.sin(t * 0.017) + 0.25 * $Math.sin(t * 0.041 + 2), wx = $Math.cos(wd) * gust - u.vel.x * 1.6, wy = $Math.sin(wd) * gust - u.vel.y * 1.6, w = $Math.min(1.4, $Math.sqrt(wx * wx + wy * wy)), wa = $Math.atan2(wy, wx), m = M + 1, fol = 1 - $Math.pow(0.88, dt);
    for(let j = 0; j <= N; j++){
        let q = j / N * 2 - 1, a = q * ARC, back = $Math.cos(a / 2), rx = 52 * $Math.sin(a), ry = -4 - 40 * $Math.cos(a), x = u.x + (n * rx + c * ry) * k, y = u.y + (-c * rx + n * ry) * k;       // rx to the right, ry forward
        let out = r + PI + a * (0.62 + 0.38 * $Math.abs(q)), A = s.A[j], down = $Math.cos(wrap(wa - out)), len = (50 + 72 * $Math.pow(back, 2.2) + 9 * $Math.sin(j * 0.79 + 0.7 * $Math.sin(t * 0.013))) * k * (1 + 0.22 * w * down), st = len / M, lean = wrap(wa - out) * 0.34 * w * (0.5 + 0.5 * back), ph = t * 0.085 - q * 3.1;
        for(let i = 0; i <= M; i++){ let v = i / M, goal = lean * $Math.pow(v, 0.8) * 1.5 + (0.12 + 0.26 * w) * v * $Math.sin(ph - v * 5.5); A[i] += (goal - A[i]) * fol * (1.1 - 0.7 * v) - turn * v * 0.75; if(A[i] > 1.35) A[i] = 1.35; if(A[i] < -1.35) A[i] = -1.35; }
        for(let i = 0; i <= M; i++){ let v = i / M, o = j * m + i, f = $Math.sin(j * 0.98 + 1.1 * $Math.sin(t * 0.021 + v * 2.2 + q * 2)) + 0.45 * $Math.sin(j * 2.2 - t * 0.03 + v * 3), run = $Math.sin(ph * 1.15 - v * 7.5 + j * 0.16); X[o] = x; Y[o] = y; H[o] = (f * (2.5 + 4 * v) + run * (1 + 7 * v) * (0.5 + w * 0.7)) * k; let g = out + A[i], side = f * v * 2.4 * k; x += $Math.cos(g) * st - $Math.sin(g) * side * 0.4; y += $Math.sin(g) * st + $Math.cos(g) * side * 0.4; }
    }
    let z = u.type.groundLayer - 0.02, R = reg || (reg = Core.atlas.find("synapse-ice-mage-cloth")), du = R.u2 - R.u, dv = R.v2 - R.v, mix = $Color.clear.toFloatBits(), o = 0, C = [];
    // a soft shadow under the cloth, then the cloth
    for(let j = 0; j <= N; j++) for(let i = 0; i <= M; i++){ let a = j * m + i, l = j > 0 ? a - m : a, e = j < N ? a + m : a, b = i > 0 ? a - 1 : a, d = i < M ? a + 1 : a, sx = X[e] - X[l], sy = Y[e] - Y[l], sl = $Math.sqrt(sx * sx + sy * sy) + 4 * k, g = (H[e] - H[l]) / sl, tx = X[d] - X[b], ty = Y[d] - Y[b], tl = $Math.sqrt(tx * tx + ty * ty) + 1, g2 = (H[d] - H[b]) / tl, L = (sx * -0.5 + sy * 0.86) / sl * -g + (tx * -0.5 + ty * 0.86) / tl * -g2; tmp.set(SHADE).lerp(LIGHT, $Math.max(0, $Math.min(1, 0.80 + L * 0.95 + H[a] / k * 0.012 - (i == 0 ? 0.3 : i == 1 ? 0.12 : 0)))); C[a] = tmp.toFloatBits(); }
    let quad = (sh, sx, sy) => { o = 0; for(let j = 0; j < N; j++) for(let i = 0; i < M; i++){ let a = j * m + i, U = R.u + du * j / N, U2 = R.u + du * (j + 1) / N, v = R.v + dv * i / M, v2 = R.v + dv * (i + 1) / M, L = [a, U, v, a + 1, U, v2, a + m + 1, U2, v2, a + m, U2, v]; for(let q = 0; q < 12; q += 3){ let p = L[q]; V[o] = X[p] + sx; V[o + 1] = Y[p] + sy; V[o + 2] = sh || C[p]; V[o + 3] = L[q + 1]; V[o + 4] = L[q + 2]; V[o + 5] = mix; o += 6; } } $Draw.vert(R.texture, V, 0, o); };
    $Draw.z(z - 0.01); quad(tmp.set(0, 0, 0, 0.25).toFloatBits(), -9 * k, -12 * k); $Draw.z(z); quad(null, 0, 0);
    // snow in the same wind
    $Draw.z(u.type.groundLayer + 0.3); for(let i = 0; i < s.fl.length; i++){ let f = s.fl[i]; f[0] += dt * 0.004 * f[2]; if(f[0] > 1){ f[0] = 0; f[1] = $Math.random() * 6.3; } f[1] += dt * 0.008 * f[2]; let d = (70 + 110 * f[3]) * k, p = f[0], x = u.x + $Math.cos(f[1]) * d + $Math.cos(wa) * (p - 0.5) * 130 * k, y = u.y + $Math.sin(f[1]) * d * 0.9 + $Math.sin(wa) * (p - 0.5) * 130 * k; $Draw.color(LIGHT, 0.75 * $Math.sin(p * PI)); Fill.circle(x, y, (0.8 + f[3] * 1.3) * k); }
    $Draw.reset();
}
let bad = 0;
Waking.run(Trigger.draw, () => { if($Vars.headless || T == null) return; $t1(); });
module.exports = {state: S};
function $t1(){ try{ $b1(); }catch(e){ $Draw.reset(); if(bad++ < 3) Log.err("[Synapse] ice cloak: " + e); } }
function $b1(){ let cam = Core.camera, w = cam.width / 2 + 260, h = cam.height / 2 + 260; vis.ofTypes([T], $c2(cam, w, h)); }
function $c2(cam, w, h){ return u => { if(u.dead || !u.isValid() || u.inFogTo($Vars.player.team()) || $Math.abs(u.x - cam.position.x) > w || $Math.abs(u.y - cam.position.y) > h) return; draw(u); }; }
})();
