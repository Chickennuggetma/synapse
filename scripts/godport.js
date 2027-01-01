// v19.4: the doors that Oblivion's god comes through, and its light. Everything here is painted by two small shaders (no pictures): portal() a tilted hole with a sky behind it, a burning rim
// and turning clockwork round it; burst() the place where the light lands; beam() a river of stars with white edges. pic(name) loads the photographs in god/ the first time they are needed.
const $Math = Math, $Color = Color, $Draw = Draw, $Time = Time, $Mathf = Mathf, $Vars = Vars, $Lines = Lines, $Log = Log;
(function(){
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)); let PS = null, BS = null, bad = 0, TX = {}, V = null, WHITE = null; const stats = {portals: 0, beams: 0, pics: 0};
const VT = "attribute vec4 a_position;\nattribute vec4 a_color;\nattribute vec2 a_texCoord0;\nattribute vec4 a_mix_color;\nuniform mat4 u_projTrans;\nvarying vec4 v_c;\nvarying vec2 v_uv;\nvoid main(){ v_c = a_color; v_c.a *= 255.0 / 254.0; v_uv = a_texCoord0; gl_Position = u_projTrans * a_position; }";
const HEAD = ["#define HIGHP", "varying vec4 v_c; varying vec2 v_uv; uniform sampler2D u_texture; uniform float u_t;",
"float h1(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }",
"float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }",
"float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i = 0; i < 4; i++){ s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }",
"float stars(vec2 p, float d){ vec2 i = floor(p), f = fract(p) - 0.5; float h = h1(i); if(h < d) return 0.0; vec2 o = vec2(h1(i + 7.1), h1(i + 3.7)) - 0.5; float r = length(f - o * 0.7), k = (h - d) / (1.0 - d); return (0.012 + 0.03 * k * k) / (r + 0.012) * smoothstep(0.42, 0.05, r) * (0.7 + 0.3 * sin(u_t * 2.0 + h * 90.0)); }",
"vec3 sky(vec2 p, float kind){ float n = fbm(p * 1.3), m = fbm(p * 2.1 + n * 1.7 + 4.0), c = fbm(p * 3.3 - m * 1.2); vec3 a = mix(vec3(0.015, 0.01, 0.06), vec3(0.03, 0.005, 0.01), kind), b = mix(vec3(0.42, 0.10, 0.72), vec3(0.66, 0.08, 0.05), kind), d = mix(vec3(0.05, 0.42, 0.85), vec3(0.32, 0.04, 0.30), kind), e = mix(vec3(1.0, 0.55, 0.70), vec3(1.0, 0.55, 0.16), kind); vec3 o = a + b * smoothstep(0.42, 0.85, m) * 1.1 + d * smoothstep(0.45, 0.8, n) * 0.8 + e * pow(smoothstep(0.45, 0.95, c * 0.6 + m * 0.5), 2.0) * 1.3; return o; }"].join("\n") + "\n";
const PF = HEAD + ["const float TAU = 6.2831853;", "void main(){ vec2 p = v_uv; float open = v_c.r, seed = v_c.g * 40.0, kind = v_c.b, al = v_c.a, r = length(p), a = atan(p.y, p.x), t = u_t;",
"if(kind > 0.8){ float ray = pow(vn(vec2(a * 5.0 + seed, t * 1.3)), 3.0) * 1.3 + pow(vn(vec2(a * 14.0 - seed, t * 2.1)), 4.0) * 0.9, q = r / max(open, 0.01), core = smoothstep(0.62, 0.15, q), g = exp(-q * 2.6) * 1.5 + ray * exp(-q * 1.7) * 0.9; float ring = exp(-pow((q - 0.72 - 0.03 * sin(t * 9.0)) * 22.0, 2.0)) + 0.6 * exp(-pow((q - 0.98) * 30.0, 2.0)) * step(0.35, fract(a / TAU * 24.0 + t * 0.4)); vec3 c = mix(vec3(0.55, 0.25, 1.0), vec3(1.0, 0.80, 0.45), smoothstep(0.9, 0.2, q)); c = mix(c, vec3(1.0), core) + sky(p * 2.0 + t, 0.0) * 0.6; float k = clamp((g + ring + core) * smoothstep(1.6, 1.0, r), 0.0, 1.0); gl_FragColor = vec4(c * (0.85 + 0.5 * core), k * al); return; }",
"float R = open * (1.0 + 0.045 * (fbm(vec2(a * 3.0 + seed, t * 1.5)) - 0.5) * 2.0), q = r / max(R, 0.001); vec3 col = vec3(0.0); float A = 0.0;",
"if(q < 1.05){ float n = mix(10.0, 6.0, step(0.3, kind)), w = TAU / n, b = a + t * 0.10 + 0.9 * (1.0 - q) * (1.0 - q) + seed; b = abs(mod(b, w) - w * 0.5); vec2 k = vec2(cos(b), sin(b)) * r; float z = 0.55 / (q + 0.22) + t * 0.22; vec3 s1 = sky(k * 2.6 + vec2(z, -z * 0.6), smoothstep(0.2, 0.4, kind)), s2 = sky(vec2(a / TAU * 6.0 + seed, z * 2.4) , smoothstep(0.2, 0.4, kind)); col = mix(s1, s2, 0.32); float st = stars(p * 9.0 / (0.6 + 0.4 * q) + t * 0.12, 0.72) + stars(p * 17.0 + vec2(-t * 0.2, t * 0.1), 0.80) * 0.8 + stars(k * 26.0 + t * 0.3, 0.88) * 0.5; col += vec3(1.0, 0.95, 0.88) * st; col *= 0.42 + 0.9 * smoothstep(0.0, 0.95, q); float web = exp(-abs(b) * r * 60.0) * 0.35 * smoothstep(0.35, 1.0, q); col += mix(vec3(1.0, 0.8, 0.5), vec3(1.0, 0.4, 0.2), smoothstep(0.2, 0.4, kind)) * web; A = smoothstep(1.05, 0.985, q); }",
"vec3 gold = mix(vec3(1.0, 0.74, 0.34), vec3(1.0, 0.36, 0.14), smoothstep(0.2, 0.4, kind)), pale = vec3(1.0, 0.96, 0.86); float fl = fbm(vec2(a * 6.0 + seed, r * 5.0 - t * 2.4)), d = q - 1.0, rim = exp(-abs(d) * 46.0) * 1.5 + exp(-abs(d) * 13.0) * (0.35 + 1.1 * fl) * (d > 0.0 ? 1.0 : 0.7);",
"float tk = fract(a / TAU * 60.0 + t * 0.05), tick = step(abs(tk - 0.5), 0.13) * step(abs(q - 1.17), 0.030 + 0.03 * step(0.8, fract(floor(a / TAU * 60.0 + t * 0.05) / 5.0 + 0.01))), c1 = exp(-pow((q - 1.115) * 150.0, 2.0)) + exp(-pow((q - 1.225) * 130.0, 2.0)) * 0.9;",
"float s8 = mod(a - t * 0.16, TAU / 12.0) - TAU / 24.0, pet = abs(s8) * 3.6 + abs(q - 1.36) * 1.25, pt = smoothstep(0.018, 0.0, abs(pet - 0.15)) + 0.55 * smoothstep(0.075, 0.05, pet); float pris = smoothstep(0.03, 0.0, abs(q - 1.50 - 0.035 * sin(a * 24.0 + t * 1.2)));",
"float ray = pow(vn(vec2(a * 7.0 + seed, t * 0.5)), 2.5) * exp(-max(d, 0.0) * 3.2) * 0.9 * step(0.0, d); vec3 rb = 0.5 + 0.5 * cos(a * 2.0 + t * 0.7 + vec3(0.0, 2.1, 4.2)); float fade = smoothstep(1.62, 1.3, r) * smoothstep(0.12, 0.6, open);",
"vec3 o = mix(gold, pale, clamp(rim * 0.55, 0.0, 1.0)) * rim + (gold * 0.4 + pale * 0.6) * (tick + c1) * 0.95 * fade + mix(gold, rb, 0.45) * (pt + pris * 0.7) * fade + mix(gold, rb, 0.3) * ray * fade; float oa = clamp(max(max(rim, (tick + c1) * 0.9 * fade), max((pt + pris * 0.7) * fade, ray * fade)), 0.0, 1.0);",
"vec3 c = d < 0.0 ? col + o * 0.9 : (oa > 0.001 ? o / max(oa, 0.35) : vec3(0.0)); float af = max(A, oa) * smoothstep(1.62, 1.45, r); gl_FragColor = vec4(c, clamp(af, 0.0, 1.0) * al); }"].join("\n");
const BF = HEAD + ["void main(){ float s = v_uv.x, y = v_uv.y, pw = v_c.r, len = v_c.g * 40.0, al = v_c.a, t = u_t, root = smoothstep(-0.1, 1.5, s); float w = mix(0.34, 1.0, root) * pw, wob = (vn(vec2(s * 2.2 - t * 7.0, 3.0 + sign(y))) - 0.5) * 0.12 + (vn(vec2(s * 7.0 - t * 16.0, 9.0 * sign(y))) - 0.5) * 0.05, q = abs(y) / max(w * (1.0 + wob), 0.001);",
"float cy = clamp(y / max(w, 0.01), -1.0, 1.0), v = asin(cy * 0.98) * 0.8; vec2 f = vec2(s * 0.85 - t * 2.6, v + 0.25 * sin(s * 1.4 - t * 2.0)); vec3 c = sky(f, 0.0) * 1.35 + sky(vec2(s * 0.4 - t * 4.2, v * 2.0 + 9.0), 0.0) * 0.5; c += vec3(1.0, 0.95, 0.9) * (stars(vec2(s * 3.0 - t * 9.0, v * 7.0), 0.70) + stars(vec2(s * 5.0 - t * 17.0, v * 13.0), 0.78)); float str = pow(vn(vec2(s * 0.8 - t * 6.0, v * 11.0)), 5.0) * 1.8; c += mix(vec3(0.7, 0.6, 1.0), vec3(1.0, 0.8, 0.6), vn(vec2(v * 6.0, t))) * str;",
"float e = 1.0 - q; vec3 edge = vec3(exp(-abs(e) * 15.0), exp(-abs(e + 0.03) * 17.0), exp(-abs(e + 0.07) * 14.0)) * 1.4 + exp(-abs(e) * 5.0) * vec3(1.0, 0.72, 0.42) * 0.55; float inside = smoothstep(1.03, 0.97, q), glow = exp(-max(q - 1.0, 0.0) * 5.5) * 0.85; vec3 g = mix(vec3(1.0, 0.72, 0.40), vec3(0.75, 0.45, 1.0), vn(vec2(s * 1.5 - t * 5.0, 1.0)));",
"vec3 o = inside > 0.5 ? c + edge : g * (0.8 + glow * 0.6) + edge; o += vec3(1.0, 0.9, 0.75) * exp(-max(s, 0.0) * 2.4) * exp(-q * 1.2) * 1.2; float a = max(inside, clamp(glow + edge.r * 0.8, 0.0, 1.0)) * smoothstep(1.75, 1.35, abs(y) / max(pw, 0.2)); a *= smoothstep(-0.12, 0.02, s) * smoothstep(0.0, 0.5, len - s); gl_FragColor = vec4(o, a * al); }"].join("\n");
function ready(){
    if(PS != null) return bad == 0; $t1(); return bad == 0;
}
function put(i, x, y, u, v, col){ i *= 6; V[i] = x; V[i + 1] = y; V[i + 2] = col; V[i + 3] = u; V[i + 4] = v; V[i + 5] = $Color.clearFloatBits; }
function flushWith(sh, tex){ $Draw.flush(); sh.bind(); sh.setUniformf("u_t", ($Time.time / 60) % 600); $Draw.shader(sh, false); $Draw.vert(tex, V, 0, 24); $Draw.flush(); $Draw.shader(); }
const quad4 = () => { if(V == null) V = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24); };
function disc(x, y, r, open, seed, ang, squash, kind, al){
    quad4(); let c = $Mathf.cosDeg(ang), s = $Mathf.sinDeg(ang), E = 1.62, col = $Color.toFloatBits(cl(open, 0, 1), (seed % 360) / 360, kind, cl(al, 0, 1)), P = [[-E, -E], [E, -E], [E, E], [-E, E]];
    P.forEach($c5(r, squash, x, c, s, y, col)); flushWith(PS, WHITE);
}
/** a door at x, y: r = its half height, open 0..1, ang = the way things come out of it (it is flattened along that), kind 0 = god's, 0.5 = the machine's */
function portal(x, y, r, open, seed, z, ang, squash, kind, al){
    if(open <= 0.01 || $Vars.headless) return; stats.portals++; let sq = squash || 1, an = ang || 0, k = kind || 0; al = al === undefined ? 1 : al;
    if(!ready()){ $Draw.z(z); $Draw.color($Color.black, 0.9); Fill.circle(x, y, r * open * 0.8); $Lines.stroke(4, $Color.gold); $Lines.circle(x, y, r * open * 0.8); $Draw.reset(); return; }
    $Draw.draw(z, run(() => { $t2(x, y, r, open, seed, an, sq, k, al); }));
    // bits of the torn sky that hang round the edge and turn
    $Draw.z(z + 0.001); for(let i = 0; i < 9; i++){ let q = seed + i * 40 + $Time.time * (0.25 + 0.05 * (i % 3)), d = r * open * (1.62 + 0.16 * $Math.sin($Time.time * 0.02 + i * 2.1)), lx = $Mathf.cosDeg(q) * d * sq, ly = $Mathf.sinDeg(q) * d, c = $Mathf.cosDeg(an), s = $Mathf.sinDeg(an), px = x + lx * c - ly * s, py = y + lx * s + ly * c, w = r * (0.035 + 0.025 * (i % 3)) * open; $Draw.color(k > 0.2 ? $Color.valueOf("3a0c10") : $Color.valueOf("1a0b34"), al); Drawf.tri(px, py, w * 1.5, w * 3.2, q * 1.7); Drawf.tri(px, py, w * 1.5, w * 2.0, q * 1.7 + 180); $Draw.color(k > 0.2 ? $Color.valueOf("ff8a4a") : $Color.valueOf("ffd9a0"), al); $Lines.stroke(r * 0.008); $Lines.lineAngle(px, py, q * 1.7, w * 3.0); }
    Drawf.light(x, y, r * open * 3.2, k > 0.2 ? $Color.valueOf("ff8a4a") : $Color.valueOf("ffc98a"), 0.75 * open * al); $Draw.reset();
}
/** where the light lands */
function burst(x, y, r, open, seed, z, al){ if(open <= 0.01 || $Vars.headless || !ready()) return; $Draw.draw(z, run($c6(x, y, r, open, seed, al))); }
/** a river of stars from x0, y0 to x1, y1; w = half its width at the far end */
function beam(x0, y0, x1, y1, w, power, z, al){
    if(power <= 0.01 || $Vars.headless) return; stats.beams++; let d = $Math.max(1, $Mathf.dst(x0, y0, x1, y1)), cx = (x1 - x0) / d, cy = (y1 - y0) / d, W = w * 1.75, a = -0.12 * w;
    if(!ready()){ $Draw.z(z); $Lines.stroke(w * 2 * power, $Color.valueOf("ffe9c0")); $Lines.line(x0, y0, x1, y1); $Draw.reset(); return; }
    $Draw.draw(z, run($c7(d, w, power, al, x0, cx, cy, W, y0, a)));
}
/** a photograph out of god/, loaded when it is first asked for: {t: texture, w, h} in pixels of the full-size build */
function pic(n){
    let o = TX[n]; if(o !== undefined) return o; o = null; try{ let f = require("hd").file("god", n + ".png"); if(f.exists()){ let p = new Pixmap(f.readBytes()), t = new Texture(p, true); t.setFilter(Texture.TextureFilter.mipMapLinearLinear, Texture.TextureFilter.linear); let k = SIZE[n.replace(/\d+$/, "")]; o = {t: t, w: k ? k[0] : p.width, h: k ? k[1] : p.height, r: new TextureRegion(t)}; p.dispose(); stats.pics++; } }catch(e){ $Log.err("[Synapse] god/" + n + ": " + e); } TX[n] = o; return o;
}
const SIZE = {t: [532, 632], s: [532, 632], "arm-t": [252, 756], "arm-s": [252, 756], "eye-ball": [520, 520], "eye-iris": [300, 300], "eye-lid": [900, 620], face: [380, 560]};
/** load a set of pictures one per frame, so that nothing stutters when the thing arrives */
let QUEUE = []; function want(list){ list.forEach($f8); }
Events.run(Trigger.update, () => { if(QUEUE.length > 0 && !$Vars.headless) pic(QUEUE.shift()); });
module.exports = {portal: portal, burst: burst, beam: beam, pic: pic, want: want, stats: stats, bad: () => bad, waiting: () => QUEUE.length};
function $t1(){ try{ $b1(); }catch(e){ bad = 1; PS = PS || {}; $Log.err("[Synapse] godport: " + e); } }
function $b1(){ PS = new Shader(VT, PF); BS = new Shader(VT, BF); let p = new Pixmap(2, 2); p.fill($Color.white); WHITE = new Texture(p); }
function $t2(x, y, r, open, seed, an, sq, k, al){ try{ $b2(x, y, r, open, seed, an, sq, k, al); }catch(e){ if(bad++ == 0) $Log.err("[Synapse] portal: " + e); $Draw.shader(); } }
function $b2(x, y, r, open, seed, an, sq, k, al){ disc(x, y, r, open, seed, an, sq, k, al); }
function $t3(x, y, r, open, seed, al){ try{ $b3(x, y, r, open, seed, al); }catch(e){ if(bad++ == 0) $Log.err("[Synapse] burst: " + e); $Draw.shader(); } }
function $b3(x, y, r, open, seed, al){ disc(x, y, r, open, seed, 0, 1, 1, al === undefined ? 1 : al); }
function $t4(d, w, power, al, x0, cx, cy, W, y0, a){ try{ $b4(d, w, power, al, x0, cx, cy, W, y0, a); }catch(e){ if(bad++ == 0) $Log.err("[Synapse] beam: " + e); $Draw.shader(); } }
function $b4(d, w, power, al, x0, cx, cy, W, y0, a){ quad4(); let L = (d + w * 0.5) / w, col = $Color.toFloatBits(cl(power, 0, 1), cl(L / 40, 0, 1), 0, al === undefined ? 1 : al), q = $c9(x0, cx, cy, W, y0, w, col); q(0, a, -1); q(1, d + w * 0.5, -1); q(2, d + w * 0.5, 1); q(3, a, 1); flushWith(BS, WHITE); }
function $c5(r, squash, x, c, s, y, col){ return (q, i) => { let lx = q[0] * r * squash, ly = q[1] * r; put(i, x + lx * c - ly * s, y + lx * s + ly * c, q[0], q[1], col); }; }
function $c6(x, y, r, open, seed, al){ return () => { $t3(x, y, r, open, seed, al); }; }
function $c7(d, w, power, al, x0, cx, cy, W, y0, a){ return () => { $t4(d, w, power, al, x0, cx, cy, W, y0, a); }; }
function $f8(n){ if(TX[n] === undefined && QUEUE.indexOf(n) < 0) QUEUE.push(n); }
function $c9(x0, cx, cy, W, y0, w, col){ return (i, l, s) => put(i, x0 + cx * l - cy * s * W, y0 + cy * l + cx * s * W, l / w, s * 1.75, col); }
})();
