// v14.73: the Oblivion's tendrils. Its quills are gone (tools/gen_v186.py); from the same roots grow long tendrils that
// stream behind it like hair - waving, and swept back by its motion. When an enemy comes within a tendril's reach, the
// tendril whips out to it in an instant and stabs it again and again (6 tendrils at most at a time, a stab every 10
// ticks), then flows back.
const $Color = Color, $Vars = Vars, $Angles = Angles, $Math = Math, $Mathf = Mathf, $Time = Time, $Draw = Draw;
(function(){
const Waking = require("profiler").only(["oblivion"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py: one shared unit walk per frame

const DATA = require("oblivion-data");
const MAXACT = 6, STAB = 10, DMG = 420, N = 14;
const OL = $Color.valueOf("565666"), DK = $Color.valueOf("6e7080"), MD = $Color.valueOf("989aa4"), OR = $Color.valueOf("ffa664"), ORD = $Color.valueOf("d06b53");
let OB = null, roots = [], S = {};
Events.on(EventType.ContentInitEvent, () => {
    OB = $Vars.content.unit("synapse-oblivion");
    roots = [];
    (DATA.roots || []).forEach($f3);
});
Events.on(EventType.WorldLoadEvent, () => { S = {}; });

let O2 = null; const spots = () => O2 || (O2 = require("oblivion2"));
function world(u, lx, ly, out){ let f = spots().follow(u, lx, ly); if(f != null){ lx = f[0]; ly = f[1]; } return out.set(u.x + $Angles.trnsx(u.rotation - 90, lx, ly), u.y + $Angles.trnsy(u.rotation - 90, lx, ly)); }
let v1 = new Vec2(), v2 = new Vec2();

function state(u){
    let s = S[u.id];
    if(s == null){ s = S[u.id] = {t: roots.map($f4), scan: 0, pts: roots.map($f5)}; }
    return s;
}

Waking.run(Trigger.update, () => {
    if(OB == null || !$Vars.state.isPlaying()) return;
    $t1();
});

// points of one tendril: a waving chain swept back by the motion, blended toward a lash curve when attacking
function points(u, r, t, i, out){
    world(u, r.x, r.y, v1);
    let spd = u.vel.len(), va = u.vel.angle() + 180;
    let fo = spots().follow(u, r.x, r.y), base = u.rotation + r.a + (fo == null ? 0 : fo[2]);
    if(spd > 0.05) base = $Angles.moveToward(base, va, $Math.min(1, spd / 2) * 35 * 0.6);
    let gk = fo == null ? 0 : spots().state(u).k, seg = r.L * (1 - 0.8 * gk) / N, x = v1.x, y = v1.y;
    out.length = 0; out.push(x, y);
    for(let j = 1; j <= N; j++){
        let f = j / N;
        let ang = base + r.side * 22 * f + 16 * $Mathf.sin($Time.time * 0.06 - j * 0.55 + r.ph) * (0.3 + f);
        x += $Angles.trnsx(ang, seg); y += $Angles.trnsy(ang, seg);
        out.push(x, y);
    }
    if(t.k > 0){
        // lash: a quadratic curve root -> control (along the rest direction) -> tip at the target
        let cx = v1.x + $Angles.trnsx(u.rotation + r.a * 0.5, r.L * 0.3), cy = v1.y + $Angles.trnsy(u.rotation + r.a * 0.5, r.L * 0.3);
        let k = Interp.pow2Out.apply(t.k);
        for(let j = 0; j <= N; j++){
            let f = j / N, a1 = (1 - f) * (1 - f), b1 = 2 * (1 - f) * f, c1 = f * f;
            let lx = a1 * v1.x + b1 * cx + c1 * t.tx, ly = a1 * v1.y + b1 * cy + c1 * t.ty;
            out[j * 2] = $Mathf.lerp(out[j * 2], lx, k); out[j * 2 + 1] = $Mathf.lerp(out[j * 2 + 1], ly, k);
        }
    }
    return out;
}

// v19.5 (user: the thin tendrils "don't look good anymore ... make those look mechanical instead, with the same spriting style as Oblivion now"): a cord of armoured links that overlap like
// the hull's own plates, smaller toward the end, a light in every fourth, a hooked blade at the tip (tools/van/cords.py). The links lie along the same chain of points as before.
let RG = null;
function chain(p, r, hot){
    if(RG == null) RG = ["", "-lit", "-tip"].map($f6);
    let tot = 0, at = [0], n = p.length / 2; for(let j = 1; j < n; j++){ tot += $Mathf.dst(p[j * 2 - 2], p[j * 2 - 1], p[j * 2], p[j * 2 + 1]); at.push(tot); }
    if(tot < 4) return; let L = [], d = 0, big = 0.86 + 0.065 * r.w; while(d < tot){ let k = big * (1 - 0.5 * d / tot); L.push([d, k]); d += 9.2 * k; }
    let j = n - 2, place = (d) => { while(j > 0 && at[j] > d) j--; let f = (d - at[j]) / $Math.max(0.01, at[j + 1] - at[j]); return [$Mathf.lerp(p[j * 2], p[j * 2 + 2], f), $Mathf.lerp(p[j * 2 + 1], p[j * 2 + 3], f), $Angles.angle(p[j * 2], p[j * 2 + 1], p[j * 2 + 2], p[j * 2 + 3]) - 90]; };
    $Draw.color(); for(let i = L.length - 1; i >= 0; i--){ let q = place(L[i][0]), g = i == L.length - 1 ? RG[2] : i % 4 == 2 ? RG[1] : RG[0], k = L[i][1] * (i == L.length - 1 ? 1.15 : 1); if(hot > 0.5 && i == L.length - 1) $Draw.mixcol(OR, (hot - 0.5) * 0.7); $Draw.rect(g, q[0], q[1], g.width * g.scl() * k, g.height * g.scl() * k, q[2]); $Draw.mixcol(); }
}

Waking.run(Trigger.draw, () => {
    if(OB == null) return;
    $t2();
});
module.exports = {S: () => S, roots: () => roots};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] oblivion: " + e); } }
function $b1(){
        let seen = {}, server = !$Vars.net.client();
        vis.ofType(OB, $c7(seen, server));
        for(let id in S) if(!seen[id]) delete S[id];
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){
        vis.ofType(OB, $f8);
        $Draw.reset();
    }
function $f3(r, i){
        // rest direction: the outward normal turned back toward the tail
        let na = $Angles.angle(r[2], r[3]) - 90;           // local angle, 0 = forward
        [1, -1].forEach($c9(i, r, na));
    }
function $f4(){ return ({tg: -1, k: 0, stab: 0, tx: 0, ty: 0}); }
function $f5(){ return ([]); }
function $f6(k){ return (Core.atlas.find("synapse-oblivion-cord" + k)); }
function $c7(seen, server){ return u => {
            if(u.type != OB || u.dead) return;
            seen[u.id] = 1;
            let s = state(u);
            let active = 0; s.t.forEach(t => { if(t.tg >= 0) active++; });
            if((s.scan -= $Time.delta) <= 0 && server){
                s.scan = 15;
                for(let i = 0; i < roots.length && active < MAXACT; i++){
                    let t = s.t[i]; if(t.tg >= 0) continue;
                    let r = roots[i]; world(u, r.x, r.y, v1);
                    let e = Units.closestEnemy(u.team, v1.x, v1.y, r.L * 1.05, boolf($f10));
                    if(e != null){ t.tg = e.id; t.stab = 0; active++; }
                }
            }
            for(let i = 0; i < roots.length; i++){
                let t = s.t[i], r = roots[i];
                let e = t.tg >= 0 ? Groups.unit.getByID(t.tg) : null;
                world(u, r.x, r.y, v1);
                if(e == null || e.dead || !e.within(v1, r.L * 1.25)){ t.tg = -1; t.k = $Math.max(0, t.k - 0.07 * $Time.delta); continue; }
                t.k = $Math.min(1, t.k + 0.34 * $Time.delta);     // a sudden lash
                // stab: the tip drives into the target and pulls back
                let ph = $Mathf.absin($Time.time + i * 7, 2.2, 1);
                let a = $Angles.angle(v1.x, v1.y, e.x, e.y), back = e.hitSize * 0.5 * (0.3 + 0.9 * ph);
                t.tx = e.x - $Angles.trnsx(a, back); t.ty = e.y - $Angles.trnsy(a, back);
                if(server && t.k > 0.8 && (t.stab -= $Time.delta) <= 0){
                    t.stab = STAB;
                    e.damage(DMG);
                    Fx.hitBulletColor.at(e.x - $Angles.trnsx(a, e.hitSize * 0.3), e.y - $Angles.trnsy(a, e.hitSize * 0.3), a, OR);
                }
            }
        }; }
function $f8(u){
            if(u.type != OB || u.dead) return;
            if(spots().hidden[u.id] !== undefined) return;
            let s = state(u), gz = u.elevation < 0.45;
            $Draw.z(gz ? OB.groundLayer - 0.03 : (OB.lowAltitude ? Layer.flyingUnitLow : Layer.flyingUnit) - 0.01);
            for(let i = 0; i < roots.length; i++){
                let r = roots[i], p = points(u, r, s.t[i], i, s.pts[i]);
                chain(p, r, s.t[i].k);
            }
        }
function $c9(i, r, na){ return side => {
            let back = 62 + 14 * (i % 3);
            roots.push({x: r[0] * side, y: r[1], a: r[5] !== undefined ? r[5] * side : side > 0 ? na - back : -na + back, L: 70 + 190 * r[4], w: 5 + 4 * r[4], ph: i * 1.7 + (side > 0 ? 0 : 0.9), side: side});
        }; }
function $f10(x){ return (!x.dead && x.hittable()); }
})();
