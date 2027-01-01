// v18.2: FOUR-DIMENSIONAL SHAPES. Nothing here knows about the game (tools/hyperprev.js runs it in node).
// A place has four numbers: x, y, z (up, towards the viewer) and w, the fourth direction. Our world is everything with w = 0. What we can see of a four-dimensional body is where it
// crosses our world: a solid, just as a ball that passes through a sheet of paper shows as a growing and shrinking disc. slice() works that solid out.
//   shape(points, cells)   a convex body: its corners, and the solids that bound it, each a list of corners. The edges and the outward direction of each cell are worked out once
//   turn(M, a, b, t)       turns the 4x4 matrix M by t radians in the plane of the axes a and b (six such planes: xy xz yz and the three with w)
//   slice(S, M, off, out)  the faces of the solid that look up at us, each {p: [x, y, ...] in order, z, l: light 0..1, c: which cell, ana: -1..1 how far the cell leans along w}
const $Math = Math;
(function(){
const LX = -0.42, LY = 0.5, LZ = 0.757;
function sub(a, b){ return [a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]]; }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
/** the direction at right angles to three others */
function cross(a, b, c){
    let d = $c1(a, b, c);
    return [d(1, 2, 3), -d(0, 2, 3), d(0, 1, 3), -d(0, 1, 2)];
}
function shape(P, cells, isEdge){
    let mid = [0, 0, 0, 0], E = [], key = {}, C = [], far = 0; P.forEach(p => { for(let i = 0; i < 4; i++) mid[i] += p[i] / P.length; far = $Math.max(far, $Math.sqrt(dot(p, p))); });
    cells.forEach($c2(P, mid, isEdge, key, E, C));
    return {P: P, E: E, C: C, far: far, W: P.map($f3), X: E.map($f4)};
}
const unit = () => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
function turn(M, a, b, t){ let c = $Math.cos(t), s = $Math.sin(t), A = M[a], B = M[b]; for(let i = 0; i < 4; i++){ let p = A[i], q = B[i]; A[i] = c * p - s * q; B[i] = s * p + c * q; } return M; }
/** rounding errors add up: makes the four rows stand at right angles again */
function tidy(M){ for(let i = 0; i < 4; i++){ for(let j = 0; j < i; j++){ let d = dot(M[i], M[j]); for(let k = 0; k < 4; k++) M[i][k] -= d * M[j][k]; } let l = $Math.sqrt(dot(M[i], M[i])); for(let k = 0; k < 4; k++) M[i][k] /= l; } return M; }
function slice(S, M, off, out){
    let P = S.P, W = S.W, E = S.E, X = S.X, pos = 0, m0 = M[0], m1 = M[1], m2 = M[2], m3 = M[3];
    for(let i = 0; i < P.length; i++){ let p = P[i], w = W[i]; w[3] = dot(m3, p) + off + 1e-7; if(w[3] > 0) pos++; }
    if(pos == 0 || pos == P.length) return out;
    for(let i = 0; i < P.length; i++){ let p = P[i], w = W[i]; w[0] = dot(m0, p); w[1] = dot(m1, p); w[2] = dot(m2, p); }
    for(let i = 0; i < E.length; i++){ let a = W[E[i][0]], b = W[E[i][1]], x = X[i]; x[3] = a[3] > 0 != b[3] > 0; if(!x[3]) continue; let t = a[3] / (a[3] - b[3]); x[0] = a[0] + (b[0] - a[0]) * t; x[1] = a[1] + (b[1] - a[1]) * t; x[2] = a[2] + (b[2] - a[2]) * t; }
    for(let i = 0; i < S.C.length; i++){
        let c = S.C[i], nz = dot(m2, c.n); if(nz <= 0.001) continue; let q = [], cx = 0, cy = 0, cz = 0;
        for(let k = 0; k < c.e.length; k++){ let x = X[c.e[k]]; if(x[3]){ q.push(x); cx += x[0]; cy += x[1]; cz += x[2]; } }
        let n = q.length; if(n < 3) continue; cx /= n; cy /= n; cz /= n;
        let a = q.map(x => [$Math.atan2(x[1] - cy, x[0] - cx), x]); a.sort($f5); let p = []; for(let k = 0; k < n; k++) p.push(a[k][1][0], a[k][1][1]);
        let nx = dot(m0, c.n), ny = dot(m1, c.n), nl = $Math.sqrt(nx * nx + ny * ny + nz * nz);
        out.push({p: p, z: cz, x: cx, y: cy, l: $Math.max(0, (nx * LX + ny * LY + nz * LZ) / nl), c: c.i, ana: dot(m3, c.n)});
    }
    return out;
}
/** a place seen from the body: p = [x, y, z, w] measured from its middle, in units of its size */
function inner(M, p){ let r = [0, 0, 0, 0]; for(let i = 0; i < 4; i++) r[i] = M[0][i] * p[0] + M[1][i] * p[1] + M[2][i] * p[2] + M[3][i] * p[3]; return r; }
/** where a straight line through 4D space from a to b (both from inner()) enters the body, 0..1 along the line, or -1 if it misses. fat = how thick the line is */
function pierce(S, a, b, fat){
    let t0 = 0, t1 = 1; for(let i = 0; i < S.C.length; i++){ let c = S.C[i], u = c.d + fat - dot(c.n, a), v = c.d + fat - dot(c.n, b); if(u < 0 && v < 0) return -1; if(u < 0) t0 = $Math.max(t0, u / (u - v)); else if(v < 0) t1 = $Math.min(t1, u / (u - v)); if(t0 > t1) return -1; } return t0;
}
/** the outline of a set of faces: the smallest ring round all their corners */
function hull(F){
    let q = []; F.forEach($c6(q)); q.sort($f7); if(q.length < 3) return [];
    let half = $f8;
    let a = half(q), b = half(q.slice().reverse()), r = []; a.concat(b).forEach($c9(r)); return r;
}
// ---------------------------------------------------------------- the bodies
/** the 24-cell or octaplex: 24 corners, 24 octahedra. It has no counterpart in three dimensions */
function octaplex(){
    let P = [], C = [], h = [-0.5, 0.5], s = $Math.SQRT1_2; for(let i = 0; i < 4; i++) [1, -1].forEach($c10(i, P));
    h.forEach($c11(h, P));
    for(let i = 0; i < 4; i++) for(let j = i + 1; j < 4; j++) [1, -1].forEach($c12(P, i, j, s, C));
    return shape(P, C, $f13);
}
/** an arm along one axis: a cube that widens and then ends in a point. r = [root, elbow, tip], h = [half width at the root, at the elbow] */
function arm(axis, sign, r, h){
    let O = [0, 1, 2, 3].filter($c14(axis)), P = [], S = [-1, 1]; [0, 1].forEach($c15(S, axis, sign, r, O, h, P));
    let t = [0, 0, 0, 0]; t[axis] = sign * r[2]; P.push(t); let C = [[0, 1, 2, 3, 4, 5, 6, 7]];
    for(let bit = 1; bit < 8; bit *= 2) [0, 1].forEach($c16(bit, C));
    let one = $f17;
    let s = shape(P, C, $c18(one)); s.axis = axis; s.sign = sign; s.tip = t; return s;
}
/** the simplest body there is in four dimensions: five corners */
function simplex(k){ let q = 1 / $Math.sqrt(5), P = [[1, 1, 1, -q], [1, -1, -1, -q], [-1, 1, -1, -q], [-1, -1, 1, -q], [0, 0, 0, 4 * q]].map($c19(k)), C = [0, 1, 2, 3, 4].map($f20); return shape(P, C, $f21); }
module.exports = {shape: shape, unit: unit, turn: turn, tidy: tidy, slice: slice, inner: inner, pierce: pierce, hull: hull, octaplex: octaplex, arm: arm, simplex: simplex, dot: dot};
function $c1(a, b, c){ return (i, j, k) => a[i] * (b[j] * c[k] - b[k] * c[j]) - a[j] * (b[i] * c[k] - b[k] * c[i]) + a[k] * (b[i] * c[j] - b[j] * c[i]); }
function $c2(P, mid, isEdge, key, E, C){ return (v, ci) => {
        let n = null; for(let i = 1; i < v.length && n == null; i++) for(let j = i + 1; j < v.length && n == null; j++) for(let k = j + 1; k < v.length && n == null; k++){
            let q = cross(sub(P[v[i]], P[v[0]]), sub(P[v[j]], P[v[0]]), sub(P[v[k]], P[v[0]])), l = $Math.sqrt(dot(q, q)); if(l > 1e-6) n = q.map($c22(l)); }
        if(dot(n, sub(P[v[0]], mid)) < 0) n = n.map($f23);
        let e = []; for(let i = 0; i < v.length; i++) for(let j = i + 1; j < v.length; j++){ if(!isEdge(v[i], v[j], P[v[i]], P[v[j]])) continue; let a = $Math.min(v[i], v[j]), b = $Math.max(v[i], v[j]), k = a + "," + b; if(key[k] === undefined){ key[k] = E.length; E.push([a, b]); } e.push(key[k]); }
        C.push({n: n, e: e, i: ci, d: dot(n, P[v[0]])});
    }; }
function $f3(){ return ([0, 0, 0, 0]); }
function $f4(){ return ([0, 0, 0, false]); }
function $f5(g, h){ return (g[0] - h[0]); }
function $c6(q){ return f => { for(let i = 0; i < f.p.length; i += 2) q.push([f.p[i], f.p[i + 1]]); }; }
function $f7(a, b){ return (a[0] - b[0] || a[1] - b[1]); }
function $f8(l){ let h = []; l.forEach($c24(h)); h.pop(); return h; }
function $c9(r){ return p => { r.push(p[0], p[1]); }; }
function $c10(i, P){ return k => { let p = [0, 0, 0, 0]; p[i] = k; P.push(p); }; }
function $c11(h, P){ return a => h.forEach($c25(h, P, a)); }
function $c12(P, i, j, s, C){ return a => [1, -1].forEach($c26(P, i, a, j, s, C)); }
function $f13(a, b, p, q){ let d = sub(p, q); return $Math.abs(dot(d, d) - 1) < 1e-6; }
function $c14(axis){ return i => i != axis; }
function $c15(S, axis, sign, r, O, h, P){ return k => S.forEach($c27(S, axis, sign, r, k, O, h, P)); }
function $c16(bit, C){ return v => { let q = []; for(let i = 0; i < 8; i++) if(((i & bit) != 0) == (v == 1)) q.push(i); C.push(q.concat(q.map($f28))); C.push(q.map($f29).concat([16])); }; }
function $f17(x){ return (x == 1 || x == 2 || x == 4); }
function $c18(one){ return (a, b) => { if(a > b){ let q = a; a = b; b = q; } return b == 16 ? a >= 8 : b - a == 8 && a < 8 || (a < 8) == (b < 8) && one(a ^ b); }; }
function $c19(k){ return p => p.map($c30(k)); }
function $f20(i){ return ([0, 1, 2, 3, 4].filter($c31(i))); }
function $f21(){ return (true); }
function $c22(l){ return x => x / l; }
function $f23(x){ return (-x); }
function $c24(h){ return p => { while(h.length > 1){ let a = h[h.length - 2], b = h[h.length - 1]; if((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break; h.pop(); } h.push(p); }; }
function $c25(h, P, a){ return b => h.forEach($c32(h, P, a, b)); }
function $c26(P, i, a, j, s, C){ return b => { let v = []; P.forEach($c33(i, a, j, b, s, v)); C.push(v); }; }
function $c27(S, axis, sign, r, k, O, h, P){ return a => S.forEach($c34(S, axis, sign, r, k, O, a, h, P)); }
function $f28(i){ return (i + 8); }
function $f29(i){ return (i + 8); }
function $c30(k){ return x => x * k / 1.79; }
function $c31(i){ return j => j != i; }
function $c32(h, P, a, b){ return c => h.forEach($c35(P, a, b, c)); }
function $c33(i, a, j, b, s, v){ return (p, k) => { if((p[i] * a + p[j] * b) * s > 0.7) v.push(k); }; }
function $c34(S, axis, sign, r, k, O, a, h, P){ return b => S.forEach($c36(axis, sign, r, k, O, a, h, b, P)); }
function $c35(P, a, b, c){ return d => { P.push([a, b, c, d]); }; }
function $c36(axis, sign, r, k, O, a, h, b, P){ return c => { let p = [0, 0, 0, 0]; p[axis] = sign * r[k]; p[O[0]] = a * h[k]; p[O[1]] = b * h[k]; p[O[2]] = c * h[k]; P.push(p); }; }
})();
