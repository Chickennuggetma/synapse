// v16.1: THE VEHICLE SIMULATION. A vehicle is a rigid body in three dimensions: mass, centre of mass and moments of inertia come from the
// blocks and where they sit; an orientation matrix R (yard frame -> world, z up) and velocities are moved on in small steps by real forces.
//   wheels, tracks, hover pads, pontoons, pistons, outrigger feet and the corners of the hull are contact points on springs;
//   grip is limited by the weight resting on each point, so a part that carries no weight does not push either;
//   guns, thrusters, propellers, blades and hits push where they are, which turns and tips the body.
// No special cases for "too wide" or "too thin": wide bodies are hard to turn (inertia), thin tall ones roll over in corners.
// Units: pixels (8 a block), ticks. Weight 1 = one tile of ordinary block.
const $Math = Math;
(function(){
const G = 0.055, SUB = 3, MAXC = 44;
//        grip along, grip across, rolling drag, weight carried per size^2, top speed, spring height
const ROLL = {wheel: [1.3, 2.0, 0.0035, 9, 2.9, 0], tracks: [1.5, 0.36, 0.013, 14, 1.45, 0], hover: [0, 0.03, 0.002, 12, 2.6, -5], pontoon: [0, 0.12, 0.012, 14, 2, 0]};
const TALL = {wheel: 7, tracks: 6, hover: 5, pontoon: 6, frame: 4, ballast: 5, engine: 9, core: 8};
// v17.6: ENERGY. What each kind of part draws from the vehicle's power network at full work, per second and per tile of its area (so big parts need more).
// Drive power is what the parts really get: PW for every unit of energy a second, on top of the driver's seat's own small motor.
const USE = {wheel: 15, tracks: 20, hover: 20, propeller: 20, pontoon: 6, rotor: 5, gyro: 4}, PW = 0.028, OWN = 0.5;
// v23.0: SIZE. A vehicle of any size can be built; every tile beyond the first FREE ones asks for a little energy too, and turns it into drive like the wheels do.
const HULL = 0.3, FREE = 25;
const heightOf = (k, s) => k != null && TALL[k] !== undefined ? TALL[k] + s * 1.5 : 11 + 4.5 * s;

// parts: [{x, y (yard px), s (size), w (weight), k (kind or null), d (direction in the yard, degrees), ref}], fwd = degrees
function build(parts, fwd, old){
    let b = {m: 0, cx: 0, cy: 0, cz: 0, C: [], J: [], A: [], T: [], O: [], fwd: fwd, fx: $Math.cos(fwd * $Math.PI / 180), fy: $Math.sin(fwd * $Math.PI / 180), power: OWN, gyro: 0, U: {roll: 0, hover: 0, rotor: 0, gyro: 0, hull: 0}, sup: 0, on: 1, lift: 0, n: parts.length, area: 0, kinds: {}};
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, top = 0, ground = false; parts.forEach(p => { if(ROLL[p.k]) ground = true; });
    b.base = ground ? 6 : 0;                                                                   // the floor of the vehicle sits this far above its wheels
    parts.forEach(p => {
        let H = p.h || heightOf(p.k, p.s), low = ROLL[p.k] !== undefined || p.k == "ballast"; p.zc = low ? H * 0.4 : b.base + H * 0.45; p.top = (low ? 0 : b.base) + H;
        b.m += p.w; b.cx += p.x * p.w; b.cy += p.y * p.w; b.cz += p.zc * p.w; b.area += p.s * p.s; if(p.k) b.kinds[p.k] = (b.kinds[p.k] || 0) + p.s * p.s;
        let h = p.s * 4; x0 = $Math.min(x0, p.x - h); x1 = $Math.max(x1, p.x + h); y0 = $Math.min(y0, p.y - h); y1 = $Math.max(y1, p.y + h); top = $Math.max(top, p.top);
    });
    b.m = $Math.max(1, b.m); b.cx /= b.m; b.cy /= b.m; b.cz /= b.m; b.top = top; b.box = [x0, y0, x1, y1]; b.wide = $Math.abs(b.fx) > 0.5 ? y1 - y0 : x1 - x0; b.long = $Math.abs(b.fx) > 0.5 ? x1 - x0 : y1 - y0;
    let ix = 0, iy = 0, iz = 0;
    parts.forEach(p => { let dx = p.x - b.cx, dy = p.y - b.cy, dz = p.zc - b.cz, q = p.s * p.s * 64 / 12, t = 9; ix += p.w * (dy * dy + dz * dz + q / 2 + t); iy += p.w * (dx * dx + dz * dz + q / 2 + t); iz += p.w * (dx * dx + dy * dy + q); });
    b.I = [ix, iy, iz];
    parts.forEach($c1(b));
    let en = b.sup > 0 || b.store > 0 ? $Math.max(0.01, b.sup / 15) : 0; b.engine = en; b.U.hull = HULL * $Math.max(0, b.area - FREE); b.need = b.U.roll + b.U.hover + b.U.hull; b.power += PW * $Math.min(b.need, b.sup > 0 ? b.sup : b.store > 0 ? b.need : 0);
    let con = $c2(b);
    parts.forEach($c3(con, b));
    if(b.C.length > MAXC){ let k = b.C.length / MAXC, o = []; for(let i = 0; i < MAXC; i++){ let c = b.C[$Math.floor(i * k)]; c.cap *= k; o.push(c); } b.C = o; }
    let xm = 1; b.C.forEach(c => { let l = c.x * b.fx + c.y * b.fy; c.l = l; c.s = -c.x * b.fy + c.y * b.fx; xm = $Math.max(xm, $Math.abs(l)); }); b.C.forEach(c => { c.st = c.l / xm; });
    b.H = []; [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(q => [$Math.max(1.5, b.base), top].forEach($c4(b, q)));
    b.track = b.C.filter($f5).length > b.C.length * 0.4; b.nc = $Math.max(1, b.C.length); trim(b);
    let L = 0; b.O.forEach(o => { L += o.max; }); b.lift = L; b.canFly = b.O.length > 0 && en > 0 && L > b.m * G * 1.05; b.land = b.C.some($f6); b.boat = b.C.some($f7); b.float = b.C.some($f8); b.ground = b.C.length > 0;
    // state
    if(old){ let o = old, dx = b.cx - o.cx, dy = b.cy - o.cy, dz = b.cz - o.cz; b.R = o.R; b.w = o.w; b.v = o.v; b.z = o.z + (b.R[6] * dx + b.R[7] * dy + b.R[8] * dz); b.shift = [b.R[0] * dx + b.R[1] * dy + b.R[2] * dz, b.R[3] * dx + b.R[4] * dy + b.R[5] * dz]; b.fly = o.fly; b.on = o.on; b.power = o.power; 
        b.J.forEach($c9(o)); b.A.forEach($c10(o)); }
    else{ b.R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; b.w = [0, 0, 0]; b.v = [0, 0, 0]; b.z = b.cz; b.fly = false; }
    b.sumN = b.m * G; b.still = 0; b.tip = tipOf(b); return b;
}
// blades share the weight so that their lift passes through the centre of mass, as far as they can
function trim(b){
    let n = b.O.length; if(n == 0) return; let need = b.m * G, tot = 0; b.O.forEach(o => { tot += o.max; }); b.O.forEach(o => { o.t = need * o.max / tot; });
    for(let k = 0; k < 60; k++){ let mx = 0, my = 0, a = 1e-6, s = 0; b.O.forEach(o => { mx += o.t * o.x; my += o.t * o.y; a += o.x * o.x + o.y * o.y; }); b.O.forEach(o => { o.t = $Math.max(0, $Math.min(o.max * 0.9, o.t - (mx * o.x + my * o.y) / a * 0.8)); s += o.t; }); if(s > 0) b.O.forEach(o => { o.t = $Math.min(o.max * 0.95, o.t * need / s); }); }
    let mx = 0, my = 0; b.O.forEach(o => { mx += o.t * o.x; my += o.t * o.y; }); b.lean = $Math.sqrt(mx * mx + my * my) / need;      // px between lift and weight
}
// how hard it may be pushed sideways before it goes over, against the grip it has: below 1 it tips in hard corners
function tipOf(b){ let l = 1e9, r = -1e9, hz = b.cz, mu = 0, n = 0; b.C.forEach(c => { l = $Math.min(l, c.s); r = $Math.max(r, c.s); mu += ROLL[c.k][1]; n++; }); if(n == 0) return 0; return $Math.max(0, $Math.min(-l, r)) / $Math.max(1, hz) / $Math.max(0.05, mu / n); }
function topSpeed(b){
    let cr = 0, vm = 0, n = 0; b.C.forEach(c => { let r = ROLL[c.k]; cr += r[2]; vm += r[4] * (c.k == "wheel" ? 1 + 0.12 * (c.p.s - 1) : 1); n++; }); if(n == 0) return 0; cr /= n; vm /= n; let load = 0; b.C.forEach(c => { load += c.cap; }); if(load < b.m) cr *= 1 + 4 * (b.m / load - 1);
    let v = 0; for(let i = 0; i < 80; i++){ let q = (v + 0.02); if(b.power / q * (1 - v / vm) > b.m * (cr + 0.008 * v)) v += 0.04; } return b.track || b.kinds.wheel || b.engine > 0 ? v : 0;
}

const F = [0, 0, 0], Q = [0, 0, 0];
function push(b, rx, ry, rz, fx, fy, fz){ F[0] += fx; F[1] += fy; F[2] += fz; Q[0] += ry * fz - rz * fy; Q[1] += rz * fx - rx * fz; Q[2] += rx * fy - ry * fx; }
function solve(b, tx, ty, tz){ // world torque -> world angular acceleration
    let R = b.R, a = (R[0] * tx + R[3] * ty + R[6] * tz) / b.I[0], c = (R[1] * tx + R[4] * ty + R[7] * tz) / b.I[1], e = (R[2] * tx + R[5] * ty + R[8] * tz) / b.I[2]; return [R[0] * a + R[1] * c + R[2] * e, R[3] * a + R[4] * c + R[5] * e, R[6] * a + R[7] * c + R[8] * e]; }
// an instant push (impulse) at a yard-frame point; z = height above the wheels' ground
function kick(b, x, y, z, jx, jy, jz){
    let R = b.R, lx = x - b.cx, ly = y - b.cy, lz = z - b.cz, rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
    b.v[0] += jx / b.m; b.v[1] += jy / b.m; b.v[2] += jz / b.m; let a = solve(b, ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx); for(let i = 0; i < 3; i++) b.w[i] += a[i]; b.still = 0; }
function kickWorld(b, rx, ry, jx, jy){ b.v[0] += jx / b.m; b.v[1] += jy / b.m; let a = solve(b, 0, 0, rx * jy - ry * jx); b.w[2] += a[2]; b.still = 0; }

const yaw = b => $Math.atan2(b.R[3] * b.fx + b.R[4] * b.fy, b.R[0] * b.fx + b.R[1] * b.fy);
const wrap = a => { while(a > $Math.PI) a -= 2 * $Math.PI; while(a < -$Math.PI) a += 2 * $Math.PI; return a; };
/** in: {mx, my (wanted direction, length 0-1), boost, floor(x, y) -> 0 land 1 shallow 2 deep 3 other liquid, x, y (world place), right (get back on the wheels)} -> [dx, dy] moved */
function step(b, inp, dt){
    let mag = $Math.min(1, $Math.sqrt(inp.mx * inp.mx + inp.my * inp.my)), busy = mag > 0.02 || inp.boost || b.fly || inp.right || b.J.some($f11) || b.A.some($f12) || b.T.some($f13);
    if(busy) b.still = 0; else if(b.still > 40){ b.v[0] = b.v[1] = b.v[2] = 0; b.w[0] = b.w[1] = b.w[2] = 0; return [0, 0]; }
    let R = b.R, X = 0, Y = 0, h = dt / SUB, psi = yaw(b), want = $Math.atan2(inp.my, inp.mx), err = mag > 0.02 ? wrap(want - psi) : 0, rev = 1;
    let speed = b.v[0] * $Math.cos(psi) + b.v[1] * $Math.sin(psi), anch = b.A.some($f14), pw = anch ? 0 : 1;
    if(!b.track && !b.fly && $Math.abs(err) > 2.1 && speed < 0.6){ rev = -1; err = wrap(err + $Math.PI); }
    let turn = mag > 0.02 ? $Math.max(-1, $Math.min(1, err * 2.2 - b.w[2] * (b.track ? 14 : 5))) : $Math.max(-0.4, $Math.min(0.4, -b.w[2] * 6)), thr = mag * rev * (b.track ? $Math.max(0, $Math.cos(err)) : $Math.max(0.5, $Math.cos(err))) * pw; if(mag <= 0.02) thr = 0;
    b.C.forEach(c => { c.f = inp.floor(inp.x + R[0] * c.x + R[1] * c.y, inp.y + R[3] * c.x + R[4] * c.y); });
    // v17.0: uneven ground. Heights count from the ground under the middle, so everything below stays as it was on flat land
    let g0 = 0, gx = 0, gy = 0; if(inp.ground){ g0 = inp.ground(inp.x, inp.y); if(b.g0 === undefined) b.g0 = g0; if(g0 != b.g0){ b.z -= g0 - b.g0; b.g0 = g0; b.still = 0; } b.C.forEach(c => { c.g = inp.ground(inp.x + R[0] * c.x + R[1] * c.y, inp.y + R[3] * c.x + R[4] * c.y) - g0; }); b.H.forEach(c => { c.g = inp.ground(inp.x + R[0] * c[0] + R[1] * c[1], inp.y + R[3] * c[0] + R[4] * c[1]) - g0; }); gx = (inp.ground(inp.x + 3, inp.y) - inp.ground(inp.x - 3, inp.y)) / 6; gy = (inp.ground(inp.x, inp.y + 3) - inp.ground(inp.x, inp.y - 3)) / 6; }else if(b.g0 !== undefined){ b.g0 = undefined; b.C.forEach($f15); b.H.forEach($f16); }
    let kc = b.m * G / (1.5 * b.nc), cc = 0.6 * $Math.sqrt(kc * b.m / b.nc), hung = 0;
    b.J.forEach($c17(dt)); b.A.forEach($c18(dt));
    b.T.forEach($c19(dt));
    for(let s = 0; s < SUB; s++){
        R = b.R; F[0] = b.loaded ? -gx * b.m * G * 0.6 : 0; F[1] = b.loaded ? -gy * b.m * G * 0.6 : 0; F[2] = -b.m * G; Q[0] = Q[1] = Q[2] = 0; let v = b.v, w = b.w, sum = 0, cy = $Math.cos(psi), sy = $Math.sin(psi), up = R[8];
        for(let i = 0; i < b.C.length; i++){
            let c = b.C[i], rx = R[0] * c.x + R[1] * c.y + R[2] * c.z, ry = R[3] * c.x + R[4] * c.y + R[5] * c.z, rz = R[6] * c.x + R[7] * c.y + R[8] * c.z, pen = (c.g || 0) - (b.z + rz), k = ROLL[c.k]; c.N = 0;
            if(pen <= 0 || up < 0.25 || (c.f >= 2 && c.k != "hover" && c.k != "pontoon")) continue;
            let vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx, N = $Math.max(0, kc * pen - cc * vz); if(c.k == "hover") N *= 0.3 + 0.7 * $Math.min(1, b.on * 1.4); if(N <= 0) continue; c.N = N; sum += N;
            let over = N / (c.cap * G), wet = c.k == "wheel" && c.f > 0 ? 0.7 : 1, boatLand = c.k == "pontoon" && c.f == 0, st = c.k == "wheel" ? turn * 0.7 * c.st * (speed < -0.05 ? -1 : 1) : 0, dx = cy * $Math.cos(st) - sy * $Math.sin(st), dy = sy * $Math.cos(st) + cy * $Math.sin(st), vl = vx * dx + vy * dy, vt = -vx * dy + vy * dx;
            let top = k[4] * (c.k == "wheel" ? 1 + 0.12 * (c.p.s - 1) : 1), share = N / $Math.max(1e-6, b.sumN), a = $Math.abs(vl), fl = 0;
            if(c.k == "wheel" || c.k == "tracks"){
                fl = thr * share * $Math.min(b.power / $Math.max(0.3, a), b.m * 0.12) * $Math.max(0, 1 - $Math.max(0, vl * (thr < 0 ? -1 : 1)) / top) * (thr < 0 ? 0.6 : 1);
                fl -= turn * (c.k == "tracks" ? 1.25 : 0.1) * N * ($Math.abs(c.s) < 2 ? 0 : c.s > 0 ? 1 : -1) * $Math.min(1, b.power * 45 / b.m) * pw;
                if(thr == 0 && $Math.abs(turn) < 0.05 || thr * vl < -0.05) fl -= vl * b.m / b.nc * 0.12;
            }else{ let q = 0.22 * b.on; fl = q * N * thr; push(b, 0, 0, 0, 0, 0, 0); Q[2] += turn * q * N * b.long * 0.12 * pw; }
            fl -= $Math.sign(vl) * $Math.min(a * b.m / b.nc * 0.4, N * (k[2] / G) * (over > 1 ? 1 + 4 * (over - 1) : 1) * (boatLand ? 30 : 1)) + b.m / b.nc * 0.008 * vl;
            let ft = -vt * b.m / b.nc * 0.55, gl = $Math.max(0.02, k[0]) * N * wet, gt = k[1] * N * wet * (boatLand ? 5 : 1); if(k[0] == 0) gl = N; let e = $Math.sqrt(fl * fl / (gl * gl) + ft * ft / (gt * gt)); if(e > 1){ fl /= e; ft /= e; }
            push(b, rx, ry, rz, dx * fl - dy * ft, dy * fl + dx * ft, N);
        }
        b.sumN = sum; hung += sum;
        for(let i = 0; i < b.H.length; i++){                                                              // corners of the hull: it can lie on its side or roof
            let c = b.H[i], rz = R[6] * c[0] + R[7] * c[1] + R[8] * c[2], pen = (c.g || 0) - (b.z + rz); if(pen <= 0) continue; let rx = R[0] * c[0] + R[1] * c[1] + R[2] * c[2], ry = R[3] * c[0] + R[4] * c[1] + R[5] * c[2];
            let vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx, N = $Math.max(0, b.m * G * 0.5 * pen - 0.35 * b.m * vz * 0.4), l = $Math.sqrt(vx * vx + vy * vy), f = l < 1e-4 ? 0 : $Math.min(0.6 * N, l * b.m * 0.12) / l; push(b, rx, ry, rz, -vx * f, -vy * f, N);
        }
        b.J.forEach(j => { if(j.e <= 0.2) return; let z = j.z - j.e, rx = R[0] * j.x + R[1] * j.y + R[2] * z, ry = R[3] * j.x + R[4] * j.y + R[5] * z, rz = R[6] * j.x + R[7] * j.y + R[8] * z, pen = -(b.z + rz); if(pen <= 0) return;
            let vz = v[2] + w[0] * ry - w[1] * rx, vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, N = $Math.max(0, $Math.min(j.cap * G, j.cap * G * 0.35 * pen - vz * j.cap * 0.12)), l = $Math.sqrt(vx * vx + vy * vy), f = l < 1e-4 ? 0 : $Math.min(1.1 * N, l * b.m * 0.1) / l;
            push(b, rx, ry, rz, R[2] * N * 0.5 - vx * f, R[5] * N * 0.5 - vy * f, N); });
        b.A.forEach(j => { if(j.e < 0.9) return; for(let q = 0; q < 4; q++){ let x = j.x + (q & 1 ? j.r : -j.r), y = j.y + (q & 2 ? j.r : -j.r), z = -b.cz, rx = R[0] * x + R[1] * y + R[2] * z, ry = R[3] * x + R[4] * y + R[5] * z, rz = R[6] * x + R[7] * y + R[8] * z, pen = -(b.z + rz) - 0.5, vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx, lim = j.cap * G * 0.6;
            let cl = $c20(lim); push(b, rx, ry, rz, cl(-vx * b.m * 0.12), cl(-vy * b.m * 0.12), cl(lim * 0.5 * pen - vz * b.m * 0.12)); } });
        b.T.forEach(t => {
            let f = 0, dx = R[0] * t.dx + R[1] * t.dy, dy = R[3] * t.dx + R[4] * t.dy, dz = R[6] * t.dx + R[7] * t.dy; if(t.k == "thruster"){ if(t.on > 0) f = t.f * 0.3; }else if(mag > 0.02) f = b.on * $Math.max(0, dx * inp.mx + dy * inp.my + 0.15) * t.f * pw / $Math.max(1, (v[0] * dx + v[1] * dy) / 1.4); if(f == 0) return;
            let lz = t.k == "propeller" ? 0 : t.z * 0.5; push(b, R[0] * t.x + R[1] * t.y + R[2] * lz, R[3] * t.x + R[4] * t.y + R[5] * lz, R[6] * t.x + R[7] * t.y + R[8] * lz, dx * f, dy * f, dz * f); });
        if(b.T.length > 0 && mag > 0.02) Q[2] += turn * b.m * 0.006 * $Math.min(60, b.long);                        // rudder
        let spin = b.fly || b.z > b.cz + 6;
        if(b.O.length > 0 && b.on > 0.02 && (b.fly || b.z > b.cz + 1.5)){
            // blades: hold a height, lean towards where it should go; what they can't balance tips it
            let goal = b.fly ? 26 + b.cz : b.cz - 2, az = $Math.max(-0.02, $Math.min(0.03, (goal - b.z) * 0.002 - v[2] * 0.08)), V = 2.1 * $Math.min(1.4, b.lift / (b.m * G)) , ex = (inp.mx * V - v[0]) * 0.03, ey = (inp.my * V - v[1]) * 0.03, el = $Math.sqrt(ex * ex + ey * ey); if(el > 0.035){ ex *= 0.035 / el; ey *= 0.035 / el; }
            let nx = ex / G, ny = ey / G, ux = R[2], uy = R[5], a0 = uy * 1 - R[8] * ny, a1 = R[8] * nx - ux * 1, sc = (G + az) / G, tot = 0, arm = 1; b.O.forEach(o => { arm += o.x * o.x + o.y * o.y; });
            let gx = b.I[0] * (a0 * 0.012 - w[0] * 0.16), gy = b.I[1] * (a1 * 0.012 - w[1] * 0.16), lx = R[0] * gx + R[3] * gy, ly = R[1] * gx + R[4] * gy;
            b.O.forEach(o => { let f = $Math.max(0, $Math.min(o.max * $Math.min(1, b.on * 1.15), o.t * sc + (lx * o.y - ly * o.x) / arm)), cap = f * o.R * 0.35; tot += f; push(b, R[0] * o.x + R[1] * o.y + R[2] * o.z, R[3] * o.x + R[4] * o.y + R[5] * o.z, R[6] * o.x + R[7] * o.y + R[8] * o.z, R[2] * f, R[5] * f, R[8] * f); let r = $Math.sqrt(gx * gx + gy * gy), q = r < 1e-6 ? 0 : $Math.min(1, cap / r) / b.O.length; Q[0] += gx * q; Q[1] += gy * q; });
            Q[2] += $Math.max(-1, $Math.min(1, (mag > 0.02 ? wrap(want - psi) : 0) * 1.5 - w[2] * 30)) * tot * (b.O[0].R * 0.12 + $Math.sqrt(arm / b.O.length) * 0.12); F[0] -= v[0] * b.m * 0.004; F[1] -= v[1] * b.m * 0.004;
        }
        if(b.gyro > 0 || inp.right){ let ax = R[5], ay = -R[2], g = inp.right ? 1 : 0, lim = (b.gyro * 40 * $Math.max(0.2, b.on) + g * b.m * 14) * G, tx = (up < 0 && $Math.abs(ax) + $Math.abs(ay) < 0.1 ? 1 : ax) * (g ? 2.5 : 1) * lim - w[0] * b.I[0] * 0.05, ty = ay * (g ? 2.5 : 1) * lim - w[1] * b.I[1] * 0.05; if(inp.right && up < 0.3) F[2] += b.m * G * 0.5; Q[0] += tx; Q[1] += ty; }
        if(b.C.length > 0 && b.float) { F[0] -= v[0] * b.m * 0.003; F[1] -= v[1] * b.m * 0.003; }
        let A = solve(b, Q[0], Q[1], Q[2]); for(let i = 0; i < 3; i++){ v[i] += F[i] / b.m * h; w[i] = $Math.max(-0.25, $Math.min(0.25, (w[i] + A[i] * h) * (1 - 0.004 * h))); }
        X += v[0] * h; Y += v[1] * h; b.z += v[2] * h; if(b.z < 0.5){ b.z = 0.5; if(v[2] < 0) v[2] = 0; } turnR(b, w, h); if(s < SUB - 1) psi = yaw(b);
    }
    let mv = $Math.abs(b.v[0]) + $Math.abs(b.v[1]) + $Math.abs(b.v[2]), mw = $Math.abs(b.w[0]) + $Math.abs(b.w[1]) + $Math.abs(b.w[2]); if(mv < 0.03 && mw < 0.004) b.still += dt; else b.still = 0;
    b.loaded = hung > 0; return [X, Y];
}
function turnR(b, w, h){
    let R = b.R, a = w[0] * h, c = w[1] * h, e = w[2] * h, n = []; for(let j = 0; j < 3; j++){ let x = R[j], y = R[3 + j], z = R[6 + j]; n[j] = x + c * z - e * y; n[3 + j] = y + e * x - a * z; n[6 + j] = z + a * y - c * x; }
    let l = $Math.sqrt(n[2] * n[2] + n[5] * n[5] + n[8] * n[8]); n[2] /= l; n[5] /= l; n[8] /= l; let d = n[0] * n[2] + n[3] * n[5] + n[6] * n[8]; n[0] -= d * n[2]; n[3] -= d * n[5]; n[6] -= d * n[8]; l = $Math.sqrt(n[0] * n[0] + n[3] * n[3] + n[6] * n[6]); n[0] /= l; n[3] /= l; n[6] /= l;
    n[1] = n[5] * n[6] - n[8] * n[3]; n[4] = n[8] * n[0] - n[2] * n[6]; n[7] = n[2] * n[3] - n[5] * n[0]; b.R = n;
}

// ---------------------------------------------------------------- how heavy a bullet is (user: worked out by itself for every bullet)
// Weight grows with damage (slower for huge numbers) and with the size of the round; the push is weight x speed. Beams push a little.
let BW = {};
function massOf(t){
    let c = BW[t.id]; if(c !== undefined) return c; let d = $Math.max(0, t.damage) + $Math.max(0, t.splashDamage) * 0.6; if(t.fragBullet != null && t.fragBullets > 0) d += $Math.max(0, t.fragBullet.damage) * t.fragBullets * 0.2; if(!(d < 1e7)) d = 1e7; if(d > 400) d = 400 + $Math.pow(d - 400, 0.62);
    let beam = t instanceof LaserBulletType || t instanceof ContinuousBulletType || t instanceof LightningBulletType, big = t.width !== undefined && t.height !== undefined ? t.width * t.height / 90 : t.hitSize * t.hitSize / 16; if(!(big < 60)) big = 60;
    return BW[t.id] = (0.006 * d + 0.012 * big) * (beam ? 0.35 : 1); }
const pushOf = t => massOf(t) * (t.speed < 0.5 ? 6 : $Math.min(14, t.speed));
/** energy a second it wants right now: throttle 0-1 */
const wants = (b, thr) => (b.U.roll + b.U.hull) * (thr > 0.02 ? 0.15 + 0.85 * thr : 0) + b.U.hover * (b.still > 40 ? 0.1 : 0.35 + 0.65 * thr) + (b.fly || b.z > b.cz + 1.5 ? b.U.rotor * (0.75 + 0.25 * thr) : 0) + (b.still > 40 ? 0 : b.U.gyro);
const feed = (b, thr, on) => { b.on = on; b.power = OWN + PW * (b.U.roll + b.U.hover + b.U.hull) * on; };
module.exports = {USE: USE, wants: wants, feed: feed, heightOf: heightOf, G: G, build: build, step: step, kick: kick, kickWorld: kickWorld, yaw: yaw, topSpeed: topSpeed, massOf: massOf, pushOf: pushOf, ROLL: ROLL, wrap: wrap};
function $c1(b){ return p => { b.sup += p.gen || 0; b.store = (b.store || 0) + (p.store || 0); let u = USE[p.k]; if(u) b.U[p.k == "hover" || p.k == "rotor" || p.k == "gyro" ? p.k : "roll"] += u * p.s * p.s; }; }
function $c2(b){ return (p, x, y, z, k, cap) => b.C.push({p: p, x: x - b.cx, y: y - b.cy, z: z - b.cz, k: k, cap: cap, N: 0, f: 0, st: 0}); }
function $c3(con, b){ return p => {
        let r = ROLL[p.k], q = p.s * 4 * 0.75;
        if(r && p.k == "wheel") con(p, p.x, p.y, 0, p.k, r[3] * p.s * p.s);
        else if(r) [[-q, -q], [q, -q], [-q, q], [q, q]].forEach($c21(con, p, r));
        else if(p.k == "jack") b.J.push({p: p, x: p.x - b.cx, y: p.y - b.cy, z: -b.cz, e: 0, on: false, len: 7 + 6 * p.s, cap: 55 * p.s * p.s});
        else if(p.k == "anchor") b.A.push({p: p, x: p.x - b.cx, y: p.y - b.cy, r: p.s * 4 + 8 + 4 * p.s, e: 0, on: false, cap: 160 * p.s * p.s});
        else if(p.k == "thruster" || p.k == "propeller") b.T.push({p: p, x: p.x - b.cx, y: p.y - b.cy, z: p.zc - b.cz, dx: $Math.cos(p.d * $Math.PI / 180), dy: $Math.sin(p.d * $Math.PI / 180), k: p.k, f: p.k == "thruster" ? 9 * p.s * p.s : 0.5 * p.s * p.s, on: 0});
        else if(p.k == "rotor") b.O.push({p: p, x: p.x - b.cx, y: p.y - b.cy, z: p.top - b.cz, max: 45 * p.s * p.s / 9 * G * 1.35, R: p.s * 4, t: 0});
        else if(p.k == "gyro") b.gyro += p.s * p.s * 1;
    }; }
function $c4(b, q){ return z => b.H.push([q[0] - b.cx, q[1] - b.cy, z - b.cz]); }
function $f5(c){ return (c.k == "tracks"); }
function $f6(c){ return (c.k == "wheel" || c.k == "tracks" || c.k == "hover"); }
function $f7(c){ return (c.k == "pontoon"); }
function $f8(c){ return (c.k == "hover"); }
function $c9(o){ return j => { let q = o.J.find($c22(j)); if(q){ j.e = q.e; j.on = q.on; } }; }
function $c10(o){ return j => { let q = o.A.find($c23(j)); if(q){ j.e = q.e; j.on = q.on; } }; }
function $f11(j){ return (j.e > 0 || j.on); }
function $f12(j){ return (j.e > 0 != j.on); }
function $f13(t){ return (t.on > 0); }
function $f14(a){ return (a.on); }
function $f15(c){ c.g = 0; }
function $f16(c){ c.g = 0; }
function $c17(dt){ return j => { j.e += $Math.max(-1.4 * dt, $Math.min(1.5 * dt, (j.on ? j.len : 0) - j.e)); }; }
function $c18(dt){ return j => { j.e = $Math.max(0, $Math.min(1, j.e + (j.on ? 0.05 : -0.05) * dt)); }; }
function $c19(dt){ return t => { if(t.on > 0) t.on -= dt; }; }
function $c20(lim){ return u => $Math.max(-lim, $Math.min(lim, u)); }
function $c21(con, p, r){ return o => con(p, p.x + o[0], p.y + o[1], r[5], p.k, r[3] * p.s * p.s / 4); }
function $c22(j){ return k => k.p.ref == j.p.ref; }
function $c23(j){ return k => k.p.ref == j.p.ref; }
})();
