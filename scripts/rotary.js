// v4.8: rotary cannons that really turn. The weapon sprite is the motor housing; this draws the barrel cluster
// over it: each barrel sweeps across the cluster as it goes round (lateral offset r*sin(a)), barrels on the far side
// are drawn first and shaded darker, the near ones over them, then the clamp rings on top. Spin speed follows the
// gun's warmup, so spool-up guns visibly wind up and run down. Specs come from rotary-data.js (gen_v48).
const $Mathf = Mathf, $Math = Math, $Angles = Angles, $Draw = Draw;
let kit = require("kit");
let data = require("rotary-data");
const OUTLINE = Color.valueOf("2d2f39"), FAR = Color.valueOf("4a4b53");
let R = {}; let reg = n => R[n] || (R[n] = Core.atlas.find("synapse-" + n));
let spin = new java.util.WeakHashMap();
let boost = require("spinup");    // v9.9.1: helicopter miniguns winding up (heli.js)
let strip = n => n.replace("synapse-", "");
let specOf = new ObjectMap();
let order = [];

function spec(w){
    let s = specOf.get(w);
    if(s == null){ s = data[strip(w.name)] || false; specOf.put(w, s); }
    return s;
}

kit.overlay(w => !!spec(w), (u, m, x, y, rot, prog) => {
    let w = m.weapon, s = spec(w), name = strip(w.name);
    let st = spin.get(m);
    if(st == null){ st = {a: $Mathf.random(6.28), v: 0}; spin.put(m, st); }
    if(!Vars.state.isPaused() && s.step){
        // v14.65 cannon cylinder (Paramount): after each shot it turns one barrel (2pi / n) to line up the next
        if(st.lr == null){ st.lr = m.totalShots; st.a = 0; st.tg = 0; }
        if(m.totalShots > st.lr) st.tg += (m.totalShots - st.lr) * 6.2832 / s.n;
        st.lr = m.totalShots;
        st.a = $Mathf.approachDelta(st.a, st.tg, 0.22 * $Math.min(boost[u.id] || 1, 4.5));
    }else if(!Vars.state.isPaused()){
        let want = $Math.max(m.warmup, m.heat > 0.05 ? 1 : 0);
        st.v = $Mathf.approachDelta(st.v, want, want > st.v ? 0.03 : 0.012);
        st.a += st.v * 0.34 * $Math.min(boost[u.id] || 1, 4.5) * Time.delta * (w.flipSprite ? -1 : 1);
    }
    let recoil = $Math.pow(m.recoil, w.recoilPow) * w.recoil;
    let z = u.elevation > 0.5 ? (u.type.lowAltitude ? Layer.flyingUnitLow : Layer.flyingUnit) : u.type.groundLayer + $Mathf.clamp(u.hitSize / 4000, 0, 0.01);
    z += w.layerOffset + 0.0015;      // weapons are all drawn at the body's z (top only decides the outline)
    let br = reg(name + "-barrel");
    if(!br.found()) return;
    let cx = x + $Angles.trnsx(rot, s.y - recoil), cy = y + $Angles.trnsy(rot, s.y - recoil);
    $Draw.draw(z, run(() => {
        let n = s.n;
        order.length = 0;
        for(let i = 0; i < n; i++){ let a = st.a + i * 6.2832 / n; order.push([$Math.cos(a), $Math.sin(a)]); }
        order.sort($f1);
        let bw = br.width * br.scl(), bl = br.height * br.scl(), bh = reg(name + "-barrel-heat");
        for(let i = 0; i < order.length; i++){
            let depth = order[i][0], off = order[i][1] * s.r;
            let bx = cx + $Angles.trnsx(rot - 90, off), by = cy + $Angles.trnsy(rot - 90, off);
            $Draw.color(OUTLINE);
            $Draw.rect(br, bx, by, bw + 0.75, bl + 0.75, rot - 90);
            $Draw.color();
            if(depth < 0) $Draw.mixcol(FAR, -depth * 0.55);
            $Draw.rect(br, bx, by, rot - 90);
            $Draw.mixcol();
            if(bh.found() && m.heat > 0.01){       // v9.7: hot muzzles
                // v14.74: plain alpha blending - switching to additive inside this deferred draw washed the whole
                // layer out white while the gun was hot (the Chromodoris / Paramount "white flash")
                $Draw.color(w.heatColor, m.heat * (depth < 0 ? 0.35 : 0.7));
                $Draw.rect(bh, bx, by, rot - 90);
                $Draw.color();
            }
        }
        for(let k = 0; k < s.clamps.length; k++){
            let cr = reg(name + "-clamp" + k);
            if(!cr.found()) continue;
            let qx = x + $Angles.trnsx(rot, s.clamps[k] - recoil), qy = y + $Angles.trnsy(rot, s.clamps[k] - recoil);
            $Draw.color(OUTLINE);
            $Draw.rect(cr, qx, qy, cr.width * cr.scl() + 0.75, cr.height * cr.scl() + 0.75, rot - 90);
            $Draw.color();
            $Draw.rect(cr, qx, qy, rot - 90);
        }
        $Draw.reset();
    }));
});

module.exports = {};
function $f1(p, q){ return (p[0] - q[0]); }
