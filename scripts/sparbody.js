// v18.8: the Spar as soft, living bodies (user: "For any animated parts on the spar, there should never, ever be any sharp edges ... they're supposed to be these organic creatures").
//   Nothing here turns on a hinge. The body is one picture laid along a spine that follows the head and swims (flex, wave, freq, stiff); fins, tentacles, tails, necks and legs are pictures laid along curves that
//   bend from root to tip; jaws and claws are the only hard parts. The pictures and all measures come from tools/sparart.py (sparbody-data.js), lengths in hundredths of the body, x to the right, y towards the tail.
//   sparhunt.js moves them through pose(u): jaw (0 shut .. 1 open), gulp (a lump going down the body), swell, arm[], reach[] (what a tentacle holds), twist, lift.
const $Math = Math, $Vars = Vars, $Draw = Draw, $Color = Color;
(function(){
const DATA = require("sparbody-data"), T = {}, R = {}, V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24 * 260), PI = $Math.PI, RAD = PI / 180, cl = (v, a, b) => v < a ? a : v > b ? b : v;
const reg = n => R[n] || (R[n] = Core.atlas.find("synapse-spar-" + n));
let P = {}, stats = {bodies: 0, quads: 0, flat: 0};
Events.on(EventType.ContentInitEvent, () => { for(let k in DATA){ let t = $Vars.content.unit("synapse-spar-" + k); if(t != null) T[t.id] = {n: k, d: DATA[k], t: t}; } });
const of = u => T[u.type.id];
Events.on(EventType.WorldLoadEvent, () => { P = {}; });
/** the pose of one creature; everything in it moves softly towards its goal */
function pose(u){
    let s = P[u.id]; if(s != null && s.u == u) return s;
    let q = of(u), n = {}; if(q == null) return null;
    s = P[u.id] = {u: u, lag: u.rotation, ph: $Math.random() * 10, walk: $Math.random() * 6, t: $Math.random() * 100, jaw: 0, jawTo: 0, coil: 0, roll: 0, grip: 0, gulp: -1, swell: 0, swellTo: 0, arm: [null, null], armK: [0, 0], reach: {}, ang: {}, twist: 0, lift: 0, hs: 1, sx: 1, X: [], Y: [], H: [], N: 0, k: q.d.s, seen: 0}; return s;
}
// a swarm is drawn with fewer pieces each
let crowd = 1, drawn = 0; Events.run(Trigger.preDraw, () => { crowd = 1 + $Math.min(1.5, drawn / 70); drawn = 0; });
let sweepT = 0; Events.run(Trigger.update, () => { if((sweepT += Time.delta) < 300) return; sweepT = 0; for(let id in P){ let u = P[id].u; if(u == null || u.dead || !u.isAdded()) delete P[id]; } });

// ---------------------------------------------------------------- the spine
function spine(u, s, d, N){
    let L = d.h, k = s.k, r = u.rotation + s.twist, dif = Angles.angleDist(s.lag, r) * ((((s.lag - r) % 360 + 540) % 360 - 180) < 0 ? -1 : 1), sp = $Math.min(1, u.vel.len() / $Math.max(0.2, u.type.speed)), amp = d.wave * (0.45 + 0.9 * sp + (u.isShooting ? 0.2 : 0)), y0 = -L * d.stiff * 0.5, len = L / 2 - y0, st = L / N;
    for(let i = 0; i <= N; i++){ let y = -L / 2 + st * i, t = y <= y0 ? 0 : (y - y0) / len; s.H[i] = (r + d.flex * dif * t + (t > 0 ? amp * 3 * $Math.pow(t, 1.25) * $Math.sin(s.ph - t * 4.4) : 0) + (t == 0 ? -amp * 0.35 * $Math.sin(s.ph + 0.6) : 0) + (s.coil || 0) * 290 * (i / N - 0.5)) * RAD; }
    // from the middle outwards
    let m = N >> 1; s.X[m] = u.x; s.Y[m] = u.y; st *= k;
    for(let i = m; i < N; i++){ let h = (s.H[i] + s.H[i + 1]) / 2; s.X[i + 1] = s.X[i] - $Math.cos(h) * st; s.Y[i + 1] = s.Y[i] - $Math.sin(h) * st; }
    for(let i = m; i > 0; i--){ let h = (s.H[i] + s.H[i - 1]) / 2; s.X[i - 1] = s.X[i] + $Math.cos(h) * st; s.Y[i - 1] = s.Y[i] + $Math.sin(h) * st; }
    s.N = N;
}
let ax = 0, ay = 0, ah = 0;
/** where a point of the drawing is in the world: ax, ay, and ah, the way the body points there */
function at(s, d, x, y){
    let L = d.h, f = cl((y + L / 2) / L * s.N, 0, s.N), i = $Math.min(s.N - 1, $Math.floor(f)), t = f - i, over = y > L / 2 ? y - L / 2 : y < -L / 2 ? y + L / 2 : 0; ah = s.H[i] * (1 - t) + s.H[i + 1] * t; let c = $Math.cos(ah), n = $Math.sin(ah), q = x * s.k * s.sx;
    ax = s.X[i] * (1 - t) + s.X[i + 1] * t + n * q - c * over * s.k; ay = s.Y[i] * (1 - t) + s.Y[i + 1] * t - c * q - n * over * s.k;
}
/** a picture along a curve. X, Y: n + 1 points; w: half its width (number or list). along: the picture lies on its side (fins); flip: mirrored; rev: from its lower end */
function ribbon(r, X, Y, n, w, flip, along, rev){
    if(n > 40) n = 40; let col = $Draw.getColor().toFloatBits(), mix = $Draw.getMixColor().toFloatBits(), u0 = r.u, v0 = r.v, u1 = r.u2, v1 = r.v2, list = typeof w != "number", px = 0, py = 0, qx = 0, qy = 0, o = 0, ua = 0, va = 0;
    if(flip){ if(along){ let z = v0; v0 = v1; v1 = z; }else{ let z = u0; u0 = u1; u1 = z; } } if(rev){ let z = v0; v0 = v1; v1 = z; }
    for(let i = 0; i <= n; i++){
        let a = i == 0 ? 0 : i - 1, b = i == n ? n : i + 1, dx = X[b] - X[a], dy = Y[b] - Y[a], l = $Math.sqrt(dx * dx + dy * dy) || 1, W = list ? w[i] : w, nx = -dy / l * W, ny = dx / l * W, lx = X[i] + nx, ly = Y[i] + ny, rx = X[i] - nx, ry = Y[i] - ny, f = i / n, uu = u0 + (u1 - u0) * f, vv = v0 + (v1 - v0) * f;
        if(i > 0){
            // left and right are those of somebody walking along the curve; a picture with its root at the top is seen from above, so its left edge is on the right hand
            if(along){ V[o] = px; V[o + 1] = py; V[o + 3] = ua; V[o + 4] = v0; V[o + 6] = lx; V[o + 7] = ly; V[o + 9] = uu; V[o + 10] = v0; V[o + 12] = rx; V[o + 13] = ry; V[o + 15] = uu; V[o + 16] = v1; V[o + 18] = qx; V[o + 19] = qy; V[o + 21] = ua; V[o + 22] = v1; }
            else{ V[o] = px; V[o + 1] = py; V[o + 3] = u1; V[o + 4] = va; V[o + 6] = lx; V[o + 7] = ly; V[o + 9] = u1; V[o + 10] = vv; V[o + 12] = rx; V[o + 13] = ry; V[o + 15] = u0; V[o + 16] = vv; V[o + 18] = qx; V[o + 19] = qy; V[o + 21] = u0; V[o + 22] = va; }
            V[o + 2] = col; V[o + 5] = mix; V[o + 8] = col; V[o + 11] = mix; V[o + 14] = col; V[o + 17] = mix; V[o + 20] = col; V[o + 23] = mix; o += 24;
        }
        px = lx; py = ly; qx = rx; qy = ry; ua = uu; va = vv;
    }
    $Draw.vert(r.texture, V, 0, o); stats.quads += n;
}
/** the body: a fine grid, because one wide piece that is broader at one end than at the other is drawn with a crease */
const GX = [], GY = [];
function sheet(r, X, Y, n, w, cols){
    let col = $Draw.getColor().toFloatBits(), mix = $Draw.getMixColor().toFloatBits(), u0 = r.u, v0 = r.v, du = r.u2 - r.u, dv = r.v2 - r.v, o = 0, m = cols + 1;
    for(let i = 0; i <= n; i++){ let a = i == 0 ? 0 : i - 1, b = i == n ? n : i + 1, dx = X[b] - X[a], dy = Y[b] - Y[a], l = $Math.sqrt(dx * dx + dy * dy) || 1, nx = dy / l * w[i], ny = -dx / l * w[i]; for(let j = 0; j <= cols; j++){ let q = 1 - 2 * j / cols; GX[i * m + j] = X[i] + nx * q; GY[i * m + j] = Y[i] + ny * q; } }
    for(let i = 0; i < n; i++) for(let j = 0; j < cols; j++){ if(o >= 24 * 256){ $Draw.vert(r.texture, V, 0, o); o = 0; } let a = i * m + j, b = a + m, U = u0 + du * j / cols, U2 = u0 + du * (j + 1) / cols, v = v0 + dv * i / n, v2 = v0 + dv * (i + 1) / n;
        V[o] = GX[a]; V[o + 1] = GY[a]; V[o + 3] = U; V[o + 4] = v; V[o + 6] = GX[b]; V[o + 7] = GY[b]; V[o + 9] = U; V[o + 10] = v2; V[o + 12] = GX[b + 1]; V[o + 13] = GY[b + 1]; V[o + 15] = U2; V[o + 16] = v2; V[o + 18] = GX[a + 1]; V[o + 19] = GY[a + 1]; V[o + 21] = U2; V[o + 22] = v; V[o + 2] = V[o + 8] = V[o + 14] = V[o + 20] = col; V[o + 5] = V[o + 11] = V[o + 17] = V[o + 23] = mix; o += 24; }
    $Draw.vert(r.texture, V, 0, o); stats.quads += n * cols;
}
const CX = [], CY = [], CW = [];
// ---------------------------------------------------------------- the parts
function fin(q, s, d, p, sd, det){
    at(s, d, p.x * sd, p.y); let k = s.k, n = det > 1 ? 7 : det > 0 ? 4 : 2, L = p.w * k, c = p.h * k * 0.5, ph = s.t * p.spd * 0.11 + p.ph + (sd < 0 ? 0.25 : 0), fly = p.r.indexOf("wing") == 0 && q.t.flying, beat = $Math.sin(ph), a = ah + (-sd) * (PI / 2 + (p.a + p.amp * 0.32 * beat + 14 * s.lift) * RAD), st = L / n * (fly ? 0.84 + 0.16 * $Math.cos(ph + 0.7) : 0.95 + 0.05 * $Math.cos(ph)) * (1 - 0.35 * s.lift);
    // the root is laid a little into the flesh, so that nothing sticks on from outside
    let bx = $Math.cos(a), by = $Math.sin(a), x = ax - bx * L * 0.07, y = ay - by * L * 0.07, back = p.h * k * 0.08; x -= $Math.cos(ah) * back; y -= $Math.sin(ah) * back;
    for(let i = 0; i <= n; i++){ let t = i / n; CX[i] = x; CY[i] = y; CW[i] = c * (1 + 0.06 * $Math.sin(ph - t * 2.2)); let b = a + (-sd) * p.amp * RAD * (0.75 * t * $Math.sin(ph - 0.9 - t * 1.9) + 0.35 * s.lift * t); x += $Math.cos(b) * st; y += $Math.sin(b) * st; }
    ribbon(reg(q.n + "-" + p.r), CX, CY, n, CW, sd > 0 ? false : true, true);
}
function chain(q, s, d, p, sd, idx, det, dt, u){
    let id = idx * 2 + (sd > 0 ? 0 : 1), hold = s.reach[id], n = det > 1 ? p.n + 9 : det > 0 ? 6 : 3, k = s.k, L = p.h * k; if(p.hide && (hold == null || hold.k < 0.02)) return;
    at(s, d, p.x * sd, p.y); let x = ax, y = ay, a0 = ah + PI - (-sd) * p.a * RAD, st = L / n, A = s.ang[id];
    if(A == null || A.length != n + 1){ A = s.ang[id] = []; for(let i = 0; i <= n; i++) A.push(a0); }
    let sw = p.sw * 0.16, tm = s.t * 0.045 + idx * 1.7 + sd, fol = 1 - $Math.pow($Math.pow(0.80, n / 12), dt); A[0] = a0 + sw * 0.6 * $Math.sin(tm);
    for(let i = 1; i <= n; i++){ let goal = A[i - 1] + sw * $Math.sin(tm - i * 9 / n) * (0.4 + i / n) * 12 / n, df = goal - A[i]; df = $Math.atan2($Math.sin(df), $Math.cos(df)); A[i] += df * fol; let off = $Math.atan2($Math.sin(A[i] - A[i - 1]), $Math.cos(A[i] - A[i - 1])); let mx = 4.2 / n; if(off > mx) A[i] = A[i - 1] + mx; else if(off < -mx) A[i] = A[i - 1] - mx; }
    let hx = ah; CX[0] = x; CY[0] = y; for(let i = 1; i <= n; i++){ x += $Math.cos(A[i]) * st; y += $Math.sin(A[i]) * st; CX[i] = x; CY[i] = y; }
    if(hold != null && hold.k > 0.001){
        // reaching: from its own hang to a smooth curve that ends on the prey, the last third wound round it
        let g = hold.k, tx = hold.x, ty = hold.y, dx = tx - CX[0], dy = ty - CY[0], D = $Math.sqrt(dx * dx + dy * dy) || 1, rad = hold.r || 0, wrap = rad > 0 ? 0.62 : 1, b0 = a0, m = D * 0.45, mx = CX[0] + $Math.cos(b0) * m + $Math.sin(s.t * 0.12 + idx) * D * 0.05, my = CY[0] + $Math.sin(b0) * m + $Math.cos(s.t * 0.1 + idx) * D * 0.05, ea = $Math.atan2(CY[0] - ty, CX[0] - tx) + 0.5 * (sd > 0 ? 1 : -1), ex = tx + $Math.cos(ea) * rad, ey = ty + $Math.sin(ea) * rad, x0 = CX[0], y0 = CY[0];
        for(let i = 1; i <= n; i++){ let t = i / n, X, Y; if(t <= wrap){ let v = t / wrap, z = 1 - v; X = z * z * x0 + 2 * z * v * mx + v * v * ex; Y = z * z * y0 + 2 * z * v * my + v * v * ey; } else{ let v = (t - wrap) / (1 - wrap), w = ea + (sd > 0 ? 1 : -1) * v * $Math.min(4.4, L * 0.4 / $Math.max(rad, 1)), rr = rad * (1 - 0.12 * v); X = tx + $Math.cos(w) * rr; Y = ty + $Math.sin(w) * rr; } CX[i] += (X - CX[i]) * g; CY[i] += (Y - CY[i]) * g; }
        s["tip" + id] = [CX[n], CY[n]];
    }else if(p.sting && p.head){
        // a scorpion's tail: arched over the back, the sting ahead of the hips
        let c = $Math.cos(hx), v = $Math.sin(hx), g = 0.94, nod = $Math.sin(s.t * 0.05) * 2.4; for(let i = 1; i <= n; i++){ let t = i / n, b = (14 * $Math.sin(t * 2.6) - t * (60 + nod)) * k, w = $Math.sin(s.t * 0.03 - t * 2) * 3 * t * k, X = CX[0] - c * b + v * w, Y = CY[0] - v * b - c * w; CX[i] += (X - CX[i]) * g; CY[i] += (Y - CY[i]) * g; }
    }
    let w = p.w * k * 0.5 * (p.lure ? 1 : 1 - 0.18 * (hold != null ? hold.k * cl($Math.sqrt((CX[n] - CX[0]) * (CX[n] - CX[0]) + (CY[n] - CY[0]) * (CY[n] - CY[0])) / L - 1, 0, 2) : 0));
    ribbon(reg(q.n + "-" + p.r), CX, CY, n, w, sd < 0);
    if(p.head){ let h = d.dim[p.head], dx = CX[n] - CX[n - 1], dy = CY[n] - CY[n - 1], l = $Math.sqrt(dx * dx + dy * dy) || 1, bx = CX[n], by = CY[n], H = h[1] * k; dx /= l; dy /= l; CX[0] = bx - dx * H * 0.2; CY[0] = by - dy * H * 0.2; CX[1] = bx + dx * H * 0.8; CY[1] = by + dy * H * 0.8; ribbon(reg(q.n + "-" + p.head), CX, CY, 1, h[0] * k * 0.5, sd < 0, false, true); s["head" + id] = [bx + dx * H * 0.4, by + dy * H * 0.4]; }
    if(p.lure){ s.lure = [CX[n], CY[n]]; if(!$Vars.headless){ let g = 0.75 + 0.25 * $Math.sin(s.t * 0.1); Drawf.light(CX[n], CY[n], 70 * k * g * (1 + s.jaw), EYEC, 0.8); $Draw.blend(Blending.additive); $Draw.color(EYEC, 0.22 * g * (1 + s.jaw)); Fill.circle(CX[n], CY[n], 9 * k * g * (1 + s.jaw)); $Draw.blend(); $Draw.color(); } }
}
const EYEC = $Color.valueOf("ffd860");
function jaw(q, s, d, p, sd){
    at(s, d, p.x * sd, p.y); let k = s.k, tw = 0.06 + 0.06 * $Math.sin(s.t * 0.06 + p.y), o = cl(s.jaw + tw * (1 - s.jaw), -0.25, 1.15), a = ah - sd * (p.a0 + (p.a1 - p.a0) * o) * RAD, c = $Math.cos(a), n = $Math.sin(a), H = p.h * k; CX[0] = ax - c * H * 0.08; CY[0] = ay - n * H * 0.08; CX[1] = ax + c * H * 0.92; CY[1] = ay + n * H * 0.92; ribbon(reg(q.n + "-" + p.r), CX, CY, 1, p.w * k * 0.5, sd < 0, false, true);
}
function arm(q, s, d, p, sd){
    at(s, d, p.x * sd, p.y); let k = s.k, rx = ax, ry = ay, h = ah, c = $Math.cos(h), n = $Math.sin(h), i = sd > 0 ? 0 : 1, wob = $Math.sin(s.t * 0.05 + sd) * 1.4, fx = p.rest[0] * sd * k - p.x * sd * k * 0, fy = (p.rest[1] + wob) * k, big = p.big && sd > 0 ? p.big : 1, l1 = p.l1 * k, l2 = p.l2 * k * big; at(s, d, 0, p.y); let tx = ax + n * fx - c * fy, ty = ay - c * fx - n * fy, g = s.armK[i], to = s.arm[i];
    if(to != null && g > 0.001){ tx += (to[0] - tx) * g; ty += (to[1] - ty) * g; }
    let dx = tx - rx, dy = ty - ry, D = $Math.sqrt(dx * dx + dy * dy) || 1, m = $Math.max(1, D / ((l1 + l2) * 0.98)); l1 *= $Math.min(1.35, m); let l = $Math.max($Math.min(D, (l1 + l2) * 0.98), $Math.abs(l1 - l2) * 1.05); dx /= D; dy /= D; let e = (l1 * l1 + l * l - l2 * l2) / (2 * l), f = $Math.sqrt($Math.max(0, l1 * l1 - e * e)) * sd, ex = rx + dx * e + dy * f, ey = ry + dy * e - dx * f, gx = rx + dx * l, gy = ry + dy * l;
    let dim = d.dim[p.r1]; for(let j = 0; j <= 3; j++){ let t = j / 3, b = $Math.sin(t * PI) * l1 * 0.09 * sd; let t0 = t; t = -0.12 + t * 1.22; CX[j] = rx + (ex - rx) * t + (ey - ry) / l1 * b; CY[j] = ry + (ey - ry) * t - (ex - rx) / l1 * b; } ribbon(reg(q.n + "-" + p.r1), CX, CY, 3, dim[0] * k * 0.5, sd < 0);
    let q1 = $Math.atan2(gy - ey, gx - ex), H = p.h * k * big; CX[0] = ex - $Math.cos(q1) * H * 0.09; CY[0] = ey - $Math.sin(q1) * H * 0.09; CX[1] = ex + $Math.cos(q1) * H * 0.91; CY[1] = ey + $Math.sin(q1) * H * 0.91; ribbon(reg(q.n + "-" + p.r), CX, CY, 1, p.w * k * 0.5 * big * (1 + (s.grip || 0) * 0.12), sd < 0);
}
const TILT = [0, 0];
function limb(r, hx, hy, kx, ky, fx, fy, w, flip, det){ let n = det > 1 ? 8 : det > 0 ? 5 : 3, mx = kx * 1.5 - (hx + fx) * 0.25, my = ky * 1.5 - (hy + fy) * 0.25; for(let i = 0; i <= n; i++){ let t = i / n, z = 1 - t; CX[i] = z * z * hx + 2 * z * t * mx + t * t * fx; CY[i] = z * z * hy + 2 * z * t * my + t * t * fy; } ribbon(r, CX, CY, n, w, flip); }
function legs(u, q, s, d, p, det, dt){
    let k = s.k, r = reg(q.n + "-leg"), w = p.w * k * 0.5, L = p.h * k;
    if(p.spine || u.legs == null || !(u.legs.length > 0)){
        // many legs, moving in a wave from tail to head
        let N = p.spine ? 11 : 3, y0 = p.spine ? -33 : -20, y1 = p.spine ? 45 : 16; s.walk += $Math.min(0.2, u.vel.len() * 0.9 / $Math.sqrt(k * 20) * (p.spine ? 0.8 : 1)) * dt;
        for(let i = 0; i < N; i++) for(let sd = -1; sd <= 1; sd += 2){ let v = N > 1 ? i / (N - 1) : 0, y = y0 + (y1 - y0) * v, ph = s.walk + i * (p.spine ? 0.75 : 2.1) + (sd > 0 ? 0 : p.spine ? 0.9 : PI), a = (-34 + v * 72 + $Math.sin(ph) * 17) * RAD, l = 1 - 0.08 * $Math.max(0, $Math.cos(ph)); at(s, d, (p.spine ? 5 : 9) * sd, y); let hx = ax, hy = ay, b = ah - sd * (PI / 2 + a - 0.3), e = ah - sd * (PI / 2 + a + 0.55), X = hx + $Math.cos(b) * L * 0.46 * l, Y = hy + $Math.sin(b) * L * 0.46 * l; limb(r, hx, hy, X, Y, X + $Math.cos(e) * L * 0.44 * l, Y + $Math.sin(e) * L * 0.44 * l, w, sd < 0, det); }
        return;
    }
    walk(u, s, d, L, dt); let h = s.lh * RAD, c = $Math.cos(h), v = $Math.sin(h);
    s.feet.forEach($c1(L, r, w, det));
}
/** v19.2: the steps. The game's own feet follow the direction of travel, so a creature that turns or changes its mind quickly had its legs jump from side to side. Here every foot belongs to one hip, stands
 *  still on the ground, and takes one calm step when its hip has moved too far away; the two halves of the legs take turns. The hips follow the body with a turning speed the feet can keep up with. */
function walk(u, s, d, L, dt){
    let k = s.k, T0 = 8 + 12 * $Math.sqrt(k), sp = u.vel.len(), T = $Math.max(T0 * 0.4, $Math.min(T0, sp > 0.01 ? 0.5 * L / sp : T0)), P = $Math.max(2, $Math.round(u.legs.length / 2));
    if(s.lh === undefined) s.lh = u.rotation;
    let df = ((u.rotation - s.lh) % 360 + 540) % 360 - 180, cap = 24 / T0 * dt, w = $Math.max(-cap, $Math.min(cap, df * (1 - $Math.pow(0.93, dt)))); s.lh += w;
    let h = s.lh * RAD, c = $Math.cos(h), v = $Math.sin(h), place = $c2(h, u, c, v, k, L, T);
    if(s.feet == null || s.feet.length != P * 2){ s.feet = []; for(let i = 0; i < P; i++) for(let sd = -1; sd <= 1; sd += 2){ let o = {f: (P - 0.5 - i) / P, sd: sd, g: (i + (sd > 0 ? 1 : 0)) % 2, t: 1, up: 0, sx: 0, sy: 0}; place(o, 0); o.x = o.gx; o.y = o.gy; s.feet.push(o); } }
    let F = s.feet, busy = [0, 0], lead = dt > 0 ? w / dt * T * 0.5 * RAD : 0; F.forEach($c3(place, lead, busy));
    let pick = -1, most = L * 0.2; F.forEach(o => { let e = Mathf.dst(o.x, o.y, o.gx, o.gy); if(o.t >= 1 && e > most){ most = e; pick = o.g; } });
    F.forEach(o => {
        let e = Mathf.dst(o.x, o.y, o.gx, o.gy);
        if(e > L * 3.5){ o.x = o.gx; o.y = o.gy; o.t = 1; o.up = 0; return; }      // it was somewhere else: just stand
        if(o.t >= 1 && o.g == pick && busy[1 - o.g] == 0 && e > L * 0.1){ o.t = 0; o.sx = o.x; o.sy = o.y; }
        if(o.t < 1){ o.t = $Math.min(1, o.t + dt / T); let q = o.t * o.t * (3 - 2 * o.t); o.x = o.sx + (o.gx - o.sx) * q; o.y = o.sy + (o.gy - o.sy) * q; o.up = $Math.sin(o.t * PI); }else o.up = 0;
        let dx = o.x - o.hx, dy = o.y - o.hy, D = $Math.sqrt(dx * dx + dy * dy); if(D > L * 1.08){ let q = L * 1.08 / D; o.x = o.hx + dx * q; o.y = o.hy + dy * q; }      // never longer than the leg: it is dragged along
    });
}
// ---------------------------------------------------------------- one creature
const WHITE = $Color.white, GL = new $Color();
/** hs: how much of it is left (a wounded one shrinks); br: its breath */
function draw(u, z, alpha, hs, br){
    let q = of(u), s = pose(u); if(q == null || s == null) return null;
    let d = q.d, dt = $Vars.state.isPaused() ? 0 : $Math.min(3, Time.delta), k = s.k = d.s * hs, px = d.h * k * $Vars.renderer.getDisplayScale(); s.hs = hs; stats.bodies++; drawn++;
    if(dt > 0){
        s.t += dt * (u.isShooting ? 1.35 : 1); s.ph += dt * 0.09 * d.freq * (0.6 + 1.1 * $Math.min(1.2, u.vel.len() / $Math.max(0.2, u.type.speed))) / $Math.sqrt($Math.max(0.35, d.s * 2)); let r = u.rotation, df = ((r - s.lag) % 360 + 540) % 360 - 180; s.lag += df * (1 - $Math.pow(0.945, dt / $Math.sqrt($Math.max(0.3, d.s)))); if($Math.abs(((r - s.lag) % 360 + 540) % 360 - 180) > 100) s.lag = r - 100 * (df > 0 ? 1 : -1);
        s.jaw += (s.jawTo - s.jaw) * (1 - $Math.pow(s.jawTo < s.jaw ? 0.45 : 0.8, dt)); s.swell += (s.swellTo - s.swell) * (1 - $Math.pow(0.9, dt)); if(s.gulp >= 0){ s.gulp += dt / 60; if(s.gulp > 1.1) s.gulp = -1; }
    }
    if(px < 13){ let r = reg(q.n); $Draw.z(z); $Draw.color(WHITE, alpha); $Draw.mixcol(WHITE, cl(u.hitTime, 0, 1) * 0.4); $Draw.rect(r, u.x, u.y, d.iw * k, d.ih * k, u.rotation - 90); $Draw.mixcol(); $Draw.color(); stats.flat++; s.N = 0; return s; }
    let det = px > 150 * crowd ? 2 : px > 55 * crowd ? 1 : 0, N = det > 1 ? 24 : det > 0 ? 10 : 4;  s.sx = br * (1 + 0.6 * s.swell) * (s.roll ? 0.72 + 0.28 * $Math.abs($Math.cos(s.roll)) : 1); spine(u, s, d, N); s.det = det; if(d.mouth) gape(s, d);
    $Draw.color(WHITE, alpha); $Draw.mixcol(WHITE, cl(u.hitTime, 0, 1) * 0.4);
    let each = $f4, PT = d.parts, some = $c5(z, PT, each, q, s, d, det, dt, u);
    $Draw.z(z - 0.004); for(let i = 0; i < PT.length; i++) if(PT[i].k == "leg") legs(u, q, s, d, PT[i], det, dt);
    let busy = $c6(s), i = 0; const low = $f7;
    some(-0.002, low);
    for(let j = 0; j <= N; j++){ let v = j / N, w = 1; if(s.gulp >= 0){ let e = (v - 0.12 - s.gulp * 0.8) / 0.12; w += (d.w > d.h * 0.75 ? 0.07 : 0.24) * $Math.exp(-e * e); } if(d.mouth && s.jaw != 0){ let e = (v - 0.16) / 0.16; w += 0.16 * s.jaw * $Math.exp(-e * e); } CW[j] = d.w * k * 0.5 * s.sx * w; }
    let W = CW.slice(0, N + 1); $Draw.z(z); let cols = det > 1 ? (d.w > 55 ? 8 : 4) : det > 0 ? 2 : 1; sheet(reg(q.n + "-body"), s.X, s.Y, N, W, cols);
    // the glowing organs take the colour of the team and beat like a heart
    let b = 0.5 + 0.32 * $Math.pow($Math.abs($Math.sin(s.t * 0.045)), 3), g = reg(q.n + "-glow"); if(alpha > 0.5 && g.found()){ GL.set(u.team.color); $Draw.z(z + 0.0006); $Draw.color(GL, b * alpha); sheet(g, s.X, s.Y, N, W, cols); if(det > 0) Drawf.light(u.x, u.y, d.h * k * 0.7, GL, 0.25 * b); }
    $Draw.color(WHITE, alpha); some(0.0014, $c8(low)); $Draw.mixcol(); $Draw.color(); return s;
}
/** an open mouth: the head swells and its front moves forward; shut, the lips come together */
function gape(s, d){ let N = s.N, L = d.h * s.k / N, m = d.mouth, e = $Math.round((m + d.h / 2) / d.h * N), f = 0.86 + 0.5 * s.jaw; for(let i = $Math.min(N - 1, e); i > 0; i--){ let h = (s.H[i] + s.H[i - 1]) / 2; s.X[i - 1] = s.X[i] + $Math.cos(h) * L * f; s.Y[i - 1] = s.Y[i] + $Math.sin(h) * L * f; } }
/** a point of the drawing in the world (for eyes, muzzles): [x, y, angle] or null while it is only a dot on the screen */
function point(u, x, y){ let q = of(u), s = P[u.id]; if(q == null) return null; if(s == null || !(s.N > 0)){ let a = u.rotation * RAD, k = q.d.s; return [u.x + ($Math.sin(a) * x - $Math.cos(a) * y) * k, u.y - ($Math.cos(a) * x + $Math.sin(a) * y) * k, u.rotation]; } at(s, q.d, x, y); return [ax, ay, ah / RAD]; }
module.exports = {draw: draw, pose: pose, point: point, of: of, stats: stats, ribbon: ribbon, data: DATA, scale: u => { let q = of(u); return q == null ? 1 : q.d.s; }};
function $c1(L, r, w, det){ return o => {
        let hx = o.hx, hy = o.hy, dx = o.x - hx, dy = o.y - hy, D = $Math.sqrt(dx * dx + dy * dy) || 1, b = $Math.sqrt($Math.max(0, L * L * 0.22 - D * D * 0.2)) * 0.75, out = o.f < 0.5 ? 1 : -1, q = 1 + 0.07 * o.up, fx = hx + dx * q, fy = hy + dy * q;
        limb(r, hx, hy, hx + dx * 0.48 + dy / D * b * o.sd * out, hy + dy * 0.48 - dx / D * b * o.sd * out, fx, fy, w * (1 + 0.1 * o.up), o.sd < 0, det); }; }
function $c2(h, u, c, v, k, L, T){ return (o, a) => { let e = h + a - o.sd * (28 + o.f * 124) * RAD, y = 27 - 44 * o.f; o.hx = u.x + (c * y + v * 10 * o.sd) * k; o.hy = u.y + (v * y - c * 10 * o.sd) * k; o.gx = o.hx + $Math.cos(e) * L * 0.8 + u.vel.x * T * 0.8; o.gy = o.hy + $Math.sin(e) * L * 0.8 + u.vel.y * T * 0.8; }; }
function $c3(place, lead, busy){ return o => { place(o, lead); if(o.t < 1) busy[o.g]++; }; }
function $f4(p, i, f){ if(p.one) f(p, 1, i); else { f(p, -1, i); f(p, 1, i); } }
function $c5(z, PT, each, q, s, d, det, dt, u){ return (dz, ok) => { $Draw.z(z + dz); for(let i = 0; i < PT.length; i++) if(ok(PT[i])) each(PT[i], i, $c9(q, s, d, det, i, dt, u)); }; }
function $c6(s){ return i => s.reach[i * 2] != null || s.reach[i * 2 + 1] != null; }
function $f7(p){ return (p.k == "fin" && (p.z || 0) <= 0 || p.k == "tent" && (p.z || 0) <= 0 && !p.hide || p.k == "arm" || p.k == "jaw" && (p.z || 0) < 0); }
function $c8(low){ return p => !low(p) && p.k != "leg"; }
function $c9(q, s, d, det, i, dt, u){ return (p, sd) => { if(p.k == "fin") fin(q, s, d, p, sd, det); else if(p.k == "tent") chain(q, s, d, p, sd, i, det, dt, u); else if(p.k == "jaw") jaw(q, s, d, p, sd); else if(p.k == "arm") arm(q, s, d, p, sd); }; }
})();
