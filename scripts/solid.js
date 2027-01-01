// v5.1: a tiny 3D renderer for top-down animations ("solid"). Build objects from real geometry instead of squashing
// flat sprites: every face is projected orthographically onto the ground plane, lit by one fixed light (from the
// upper left, above, like vanilla sprite shading), quantised to the vanilla metal palette, depth-sorted through the
// sorted batch (z = base + height * DEPTH, so geometry above an object's plane draws over it and geometry below
// draws under it), and can cast a ground shadow.
//
//   let o = solid.orient(axisAngleDeg, tiltRad)      a plane tilted by tiltRad about an axis in the ground plane
//   solid.ring(x, y, zBase, spec, orient, spin)      a metal hoop: radius, width (radial), thickness (axial),
//                                                    segments, plate spacing, teeth, lenses, rails (lattice)...
//   solid.box(x, y, zBase, cx, cy, cz, hx, hy, hz, orient, tone)   a lit box in the same space
//   solid.quad(x, y, zBase, pts, normal, tone)       any lit quad (pts = 4 local [x, y, z] after orientation)
//   solid.shadow(x, y, pts, height)                  a quad's shadow on the ground
// Heights are world units toward the viewer. Everything is drawn immediately (call from Trigger.draw).
const $Math = Math, $Draw = Draw, $Fill = Fill;
let S = {};
const PAL = ["2d2f39", "4a4b53", "6e7080", "989aa4", "b0bac0", "d4dae0"].map(c => Color.valueOf(c));
const DEPTH = 0.002, SH = Color.valueOf("00000040");
let L = (() => { let x = -0.45, y = 0.55, z = 0.7, d = $Math.sqrt(x * x + y * y + z * z); return [x / d, y / d, z / d]; })();
S.PAL = PAL;

S.orient = (axisDeg, tilt) => {
    let a = axisDeg * Mathf.degRad;
    return {ux: $Math.cos(a), uy: $Math.sin(a), c: $Math.cos(tilt), s: $Math.sin(tilt)};
};
// rotate (x, y, z) about the orient's in-plane axis (Rodrigues); returns into out = [x, y, z]
S.rot = (o, x, y, z, out) => {
    let ux = o.ux, uy = o.uy, c = o.c, s = o.s;
    let dot = ux * x + uy * y;
    // u x v with u = (ux, uy, 0)
    let cx = uy * z, cy = -ux * z, cz = ux * y - uy * x;
    out[0] = x * c + cx * s + ux * dot * (1 - c);
    out[1] = y * c + cy * s + uy * dot * (1 - c);
    out[2] = z * c + cz * s;
    return out;
};
// light a normal: 0..5 index into the palette (bias shifts it, e.g. -1 for a plate gap)
S.tone = (nx, ny, nz, bias) => {
    let d = nx * L[0] + ny * L[1] + nz * L[2];
    let i = 0.28 + 0.78 * $Math.max(0, d);
    // a hint of specular on faces turned straight at the light
    if(d > 0.93) i += 0.18;
    return Mathf.clamp($Math.floor(i * 5.2) + (bias || 0), 0, 5);
};

let q = [0, 0, 0];
S.quad = (x, y, zBase, p, n, tone, color) => {
    if(n[2] <= 0.001) return;                                   // back-facing: the viewer looks down
    let h = (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4;
    $Draw.z(zBase + h * DEPTH);
    $Draw.color(color != null ? color : PAL[tone]);
    $Fill.quad(x + p[0][0], y + p[0][1], x + p[1][0], y + p[1][1], x + p[2][0], y + p[2][1], x + p[3][0], y + p[3][1]);
};
S.shadow = (x, y, p, height, layer) => {
    let ox = -0.9 * height, oy = -0.9 * height;
    $Draw.z(layer);
    $Draw.color(SH);
    $Fill.quad(x + p[0][0] + ox, y + p[0][1] + oy, x + p[1][0] + ox, y + p[1][1] + oy, x + p[2][0] + ox, y + p[2][1] + oy, x + p[3][0] + ox, y + p[3][1] + oy);
};

// v7.9.2: pt/nrm hand out scratch vectors from a rotating pool instead of new arrays (a ring made tens of thousands of
// short-lived arrays a frame). A result is only valid until 64 more calls, so results must not be kept across segments.
const POOL = [];
for(let i = 0; i < 64; i++) POOL.push([0, 0, 0]);
let poolI = 0;
function scratch(){ poolI = (poolI + 1) & 63; return POOL[poolI]; }
function pt(o, r, a, z){ return S.rot(o, r * $Math.cos(a), r * $Math.sin(a), z, scratch()); }
function nrm(o, x, y, z){ return S.rot(o, x, y, z, scratch()); }

// A hoop in its own plane (local z = axial), oriented by o, turned by spin (radians) about its own axis.
// spec: {r, w, t, seg, plate (deg), teeth (count), tooth (len), lenses (count), lensColor, rails (offset), struts}
S.ring = function(x, y, zBase, sp, o, spin, opts){
    opts = opts || {};
    let n = sp.seg || 72;
    let r0 = sp.r - sp.w / 2, r1 = sp.r + sp.w / 2, ht = sp.t / 2;
    let up = S.rot(o, 0, 0, 1, [0, 0, 0]), down = [-up[0], -up[1], -up[2]];     // kept for the whole ring: not pooled
    let shadowLayer = opts.shadowLayer, elev = opts.elevation || 0;
    for(let i = 0; i < n; i++){
        let a0 = spin + i * 6.2832 / n, a1 = spin + (i + 1) * 6.2832 / n, am = (a0 + a1) / 2;
        let local = (i + 0.5) * 360 / n;                       // angle on the ring itself (moves with the spin)
        let gap = sp.plate > 0 && (local % sp.plate) < 360 / n ? -1 : 0;
        if(sp.skip && ((i % sp.skip.every) < sp.skip.gap)) continue;     // lattice openings
        let to0 = pt(o, r1, a0, ht), to1 = pt(o, r1, a1, ht), ti0 = pt(o, r0, a0, ht), ti1 = pt(o, r0, a1, ht);
        let bo0 = pt(o, r1, a0, -ht), bo1 = pt(o, r1, a1, -ht), bi0 = pt(o, r0, a0, -ht), bi1 = pt(o, r0, a1, -ht);
        let radial = nrm(o, $Math.cos(am), $Math.sin(am), 0), inward = [-radial[0], -radial[1], -radial[2]];
        // faces: top / bottom (axial), outer / inner walls
        S.quad(x, y, zBase, [ti0, to0, to1, ti1], up, S.tone(up[0], up[1], up[2], gap));
        S.quad(x, y, zBase, [bi0, bi1, bo1, bo0], down, S.tone(down[0], down[1], down[2], gap));
        S.quad(x, y, zBase, [to0, bo0, bo1, to1], radial, S.tone(radial[0], radial[1], radial[2], gap - 1));
        S.quad(x, y, zBase, [ti0, ti1, bi1, bi0], inward, S.tone(inward[0], inward[1], inward[2], gap - 1));
        if(shadowLayer != null) S.shadow(x, y, [ti0, to0, to1, ti1], elev, shadowLayer);
        // gear teeth on the outer rim
        if(sp.teeth && ((local / (360 / sp.teeth)) % 1) < 0.5){
            let r2 = r1 + sp.tooth, th = ht * 0.7;
            let a2 = pt(o, r2, a0 + 0.01, th), a3 = pt(o, r2, a1 - 0.01, th), a4 = pt(o, r2, a0 + 0.01, -th), a5 = pt(o, r2, a1 - 0.01, -th);
            let b0 = pt(o, r1, a0, th), b1 = pt(o, r1, a1, th), c0 = pt(o, r1, a0, -th), c1 = pt(o, r1, a1, -th);
            S.quad(x, y, zBase, [b0, a2, a3, b1], up, S.tone(up[0], up[1], up[2], 0));
            S.quad(x, y, zBase, [c0, c1, a5, a4], down, S.tone(down[0], down[1], down[2], 0));
            S.quad(x, y, zBase, [a2, a4, a5, a3], radial, S.tone(radial[0], radial[1], radial[2], -1));
        }
    }
    // lenses set into the top and bottom faces (eyes that turn with the ring)
    if(sp.lenses){
        for(let k = 0; k < sp.lenses; k++){
            let a = spin + k * 6.2832 / sp.lenses + 0.13;
            for(let side = -1; side <= 1; side += 2){
                let nz = side > 0 ? up : down;
                if(nz[2] <= 0.05) continue;
                let c = pt(o, sp.r, a, side * (ht + 0.05));
                let rr = sp.w * 0.32;
                // a small disc in the face plane, projected: tangent and radial directions
                let tg = nrm(o, -$Math.sin(a), $Math.cos(a), 0), rd = nrm(o, $Math.cos(a), $Math.sin(a), 0);
                $Draw.z(zBase + c[2] * DEPTH + 0.0001);
                for(let layer = 0; layer < 3; layer++){
                    let s = [1, 0.62, 0.3][layer];
                    $Draw.color(layer == 0 ? PAL[1] : layer == 1 ? (sp.lensColor || PAL[5]) : PAL[0]);
                    $Fill.polyBegin();
                    for(let v = 0; v < 10; v++){
                        let t = v * 6.2832 / 10, ex = $Math.cos(t) * rr * 1.35 * s, ey = $Math.sin(t) * rr * 0.8 * s;
                        $Fill.polyPoint(x + c[0] + tg[0] * ex + rd[0] * ey, y + c[1] + tg[1] * ex + rd[1] * ey);
                    }
                    $Fill.polyEnd();
                }
            }
        }
    }
    $Draw.color();
};

// a lit box (local axes after orientation), e.g. for hubs, pods or struts
S.box = function(x, y, zBase, cx, cy, cz, hx, hy, hz, o, bias){
    let c = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map($c1(o, cx, hx, cy, hy, cz, hz));
    let F = [[[4, 5, 6, 7], [0, 0, 1]], [[0, 3, 2, 1], [0, 0, -1]], [[1, 2, 6, 5], [1, 0, 0]], [[0, 4, 7, 3], [-1, 0, 0]], [[3, 7, 6, 2], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]]];
    for(let f = 0; f < F.length; f++){
        let nn = S.rot(o, F[f][1][0], F[f][1][1], F[f][1][2], [0, 0, 0]);
        S.quad(x, y, zBase, F[f][0].map($c2(c)), nn, S.tone(nn[0], nn[1], nn[2], bias || 0));
    }
};

module.exports = S;
function $c1(o, cx, hx, cy, hy, cz, hz){ return v => S.rot(o, cx + v[0] * hx, cy + v[1] * hy, cz + v[2] * hz, [0, 0, 0]); }
function $c2(c){ return k => c[k]; }
