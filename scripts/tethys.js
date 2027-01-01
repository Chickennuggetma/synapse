const $Vars = Vars, $Angles = Angles, $Draw = Draw, $Mathf = Mathf, $Math = Math, $Lines = Lines, $Time = Time;
const Waking = require("profiler").only(["tethys"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.73: the Tethys walks onto land. Near a shore it lifts off the water (elevation 1 - the engine kills a grounded
// naval unit on land, and an elevated one is not blocked by the shoreline), and six long jointed legs unfold from under
// its hull and carry it; back over open water the legs fold away and it settles and swims. Done every tick before the
// unit moves, looking ahead along its velocity, so it never touches land grounded. Weapons keep working (it is not a
// canBoost unit). Legs use the Nova-line leg art.
(function(){
const NL = 6, LEGART = "synapse-magnetar";
let TT = null, R = {}, S = {};
Events.on(EventType.ContentInitEvent, () => { TT = $Vars.content.unit("synapse-tethys"); });
Events.on(EventType.WorldLoadEvent, () => { S = {}; });
let reg = n => R[n] || (R[n] = Core.atlas.find(LEGART + "-" + n));

function landAt(x, y){
    let t = $Vars.world.tileWorld(x, y);
    return t == null || !t.floor().isLiquid || t.solid();
}
function nearLand(u){
    let r = u.hitSize * 0.45;
    if(landAt(u.x, u.y)) return true;
    for(let k = 0; k < 8; k++){ let a = k * 45; if(landAt(u.x + $Angles.trnsx(a, r), u.y + $Angles.trnsy(a, r))) return true; }
    let sp = u.vel.len();
    if(sp > 0.01){
        let ax = u.x + u.vel.x / sp * (r + 16 + sp * 6), ay = u.y + u.vel.y / sp * (r + 16 + sp * 6);
        if(landAt(ax, ay)) return true;
    }
    return false;
}
function st(u){
    let s = S[u.id];
    if(s == null){
        s = S[u.id] = {k: 0, legs: []};
        for(let i = 0; i < NL; i++) s.legs.push({x: u.x, y: u.y, fx: u.x, fy: u.y, t: 1, sx: 0, sy: 0});
    }
    return s;
}
function legAngle(i){ let side = i < NL / 2 ? 1 : -1, j = i % (NL / 2); return side > 0 ? -45 + j * 45 : 225 - j * 45; }   // relative to forward: front, side, back
function home(u, i, k, out){
    let a = u.rotation + legAngle(i) - 0;
    let reach = u.hitSize * (0.4 + 0.62 * k);
    return out.set(u.x + $Angles.trnsx(a, reach) + u.vel.x * 8, u.y + $Angles.trnsy(a, reach) + u.vel.y * 8);
}
let v1 = new Vec2();

Waking.run(Trigger.update, () => {
    if(TT == null || !$Vars.state.isPlaying()) return;
    $t1();
});

Waking.run(Trigger.draw, () => {
    if(TT == null) return;
    $t2();
});
module.exports = {S: () => S};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] tethys: " + e); } }
function $b1(){
        let seen = {};
        vis.ofType(TT, $c3(seen));
        for(let id in S) if(!seen[id]) delete S[id];
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){
        let leg = reg("leg"), base = reg("leg-base"), foot = reg("foot"), joint = reg("joint");
        for(let id in S){
            let s = S[id], u = Groups.unit.getByID(+id);
            if(u == null || u.dead || s.k <= 0) continue;
            $Draw.z(Layer.flyingUnitLow - 0.02);
            let thick = u.hitSize * 0.085;
            for(let i = 0; i < NL; i++){
                let L = s.legs[i], a = u.rotation + legAngle(i);
                let hx = u.x + $Angles.trnsx(a, u.hitSize * 0.28), hy = u.y + $Angles.trnsy(a, u.hitSize * 0.28);
                // the foot rises while stepping
                let lift = $Mathf.slope(L.t) * 6;
                let fx = L.x, fy = L.y + lift;
                // knee: out from the midpoint, bowed upward (a long-legged walker)
                let mx = (hx + fx) / 2, my = (hy + fy) / 2, d = $Mathf.dst(hx, hy, fx, fy);
                let out = $Math.max(6, u.hitSize * 0.55 * s.k - d * 0.35);
                let jx = mx + $Angles.trnsx(a, out * 0.25), jy = my + $Angles.trnsy(a, out * 0.25) + out * 0.6;
                let flip = i < NL / 2 ? 1 : -1;
                if(foot.found()) $Draw.rect(foot, fx, fy, foot.width * foot.scl() * s.k * 0.8, foot.height * foot.scl() * s.k * 0.8, $Angles.angle(jx, jy, fx, fy));
                $Draw.color();
                $Lines.stroke(thick * s.k * flip); $Lines.line(base, jx, jy, fx, fy, false);
                $Lines.stroke(thick * 1.2 * s.k * flip); $Lines.line(leg, hx, hy, jx, jy, false);
                if(joint.found()) $Draw.rect(joint, jx, jy, joint.width * joint.scl() * s.k * 0.7, joint.height * joint.scl() * s.k * 0.7);
            }
        }
        $Draw.reset();
    }
function $c3(seen){ return u => {
            if(u.type != TT || u.dead) return;
            seen[u.id] = 1;
            let s = st(u), land = nearLand(u);
            if(land){ u.elevation = 1; s.k = $Math.min(1, s.k + $Time.delta / 35); }
            else{
                s.k = $Math.max(0, s.k - $Time.delta / 30);
                u.elevation = s.k > 0.05 ? $Math.min(u.elevation, s.k) : 0;
            }
            if(s.k <= 0) return;
            // stepping: a leg steps when its foot is too far from its home spot; opposite groups alternate
            let stride = u.hitSize * 0.35;
            for(let i = 0; i < NL; i++){
                let L = s.legs[i]; home(u, i, s.k, v1);
                if(L.t < 1){
                    L.t = $Math.min(1, L.t + $Time.delta / 9);
                    L.x = $Mathf.lerp(L.sx, L.fx, L.t); L.y = $Mathf.lerp(L.sy, L.fy, L.t);
                    if(L.t >= 1 && !$Vars.headless && s.k > 0.9) Fx.unitLandSmall.at(L.x, L.y, 0.6, Color.valueOf("8a8a8a"));
                }else{
                    let grp = (i + (i >= NL / 2 ? 1 : 0)) % 2, other = false;
                    for(let j = 0; j < NL; j++){ let g2 = (j + (j >= NL / 2 ? 1 : 0)) % 2; if(g2 != grp && s.legs[j].t < 1) other = true; }
                    if(!other && $Mathf.dst(L.x, L.y, v1.x, v1.y) > stride){ L.sx = L.x; L.sy = L.y; L.fx = v1.x; L.fy = v1.y; L.t = 0; }
                    if(s.k < 1){ L.x = $Mathf.lerp(L.x, v1.x, 0.2); L.y = $Mathf.lerp(L.y, v1.y, 0.2); }
                }
            }
        }; }
})();
