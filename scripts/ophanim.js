const $Vars = Vars, $Layer = Layer, $Log = Log, $Time = Time;
let vis = require("vis");
// v5.0: Nyxarach's wheels. Three great rings covered in eyes circle the fortress, each tumbling in its own plane
// (the half facing away is drawn under the body, the half facing the viewer over it). Each ring hangs on its own
// damped spring, so when Nyxarach moves the rings physically lag behind it, swing past when it stops, and settle;
// the outer rings are heavier and lag more. They spin faster while it fires.
const RINGS = [  // in-plane spin (deg/tick), tumble (rad/tick), tumble axis tilt (deg), phase, spring stiffness, damping
    {spin: 1.1, tumble: 0.018, tilt: 0, ph: 0.0, k: 0.008, damp: 0.9},
    {spin: -0.8, tumble: 0.014, tilt: 60, ph: 2.1, k: 0.006, damp: 0.9},
    {spin: 0.55, tumble: -0.011, tilt: -60, ph: 4.2, k: 0.0045, damp: 0.9}
];
const SAP = Color.valueOf("bf92f9");
let N = null;
let st = {};     // unit id -> {t, boost, rings: [{x, y, vx, vy}]}

function state(u){
    let s = st[u.id];
    if(s == null){
        s = st[u.id] = {u: u, t: u.id * 131, boost: 0, rings: []};
        for(let i = 0; i < 3; i++) s.rings.push({x: u.x, y: u.y, vx: 0, vy: 0});
    }
    return s;
}

Events.on(EventType.ContentInitEvent, () => { N = $Vars.content.unit("synapse-nyxarach"); });

// physics in update so the lag is the same at any frame rate
Events.run(Trigger.update, () => {
    if(N == null || !$Vars.state.isPlaying()) return;
    $t1();
});

// v5.1: the wheels are real geometry drawn by solid.js (no sprites): lit metal hoops with plate seams, gear teeth,
// eye-lenses and a lattice, depth-sorted around the body and casting shadows on the ground.
let solid = require("solid");
const SPECS = [
    {r: 75, w: 7.5, t: 5, seg: 72, plate: 15, teeth: 48, tooth: 2.6},
    {r: 88, w: 9.5, t: 6.5, seg: 72, plate: 15, lenses: 6, lensColor: Color.valueOf("bf92f9")},
    {r: 101, w: 3, t: 3, seg: 90, plate: 0},
    {r: 101, w: 9, t: 1.6, seg: 90, plate: 0, skip: {every: 5, gap: 3}}
];
let logged = false;
function drawRings(u, s, z){
    for(let i = 0; i < 3; i++){
        let c = RINGS[i], p = s.rings[i];
        let o = solid.orient(c.tilt + s.t * 0.05 * (i + 1), s.t * c.tumble + c.ph);
        let spin = s.t * c.spin * Mathf.degRad;
        let specs = i == 2 ? [SPECS[2], SPECS[3], {r: 108, w: 2, t: 3, seg: 90, plate: 0}, {r: 94, w: 2, t: 3, seg: 90, plate: 0}] : [SPECS[i]];
        for(let k = 0; k < specs.length; k++){
            if(i == 2 && k == 0) continue;
            solid.ring(p.x, p.y, z, specs[k], o, spin, {shadowLayer: $Layer.groundUnit - 1, elevation: 14 + i * 3});
        }
    }
}

Events.run(Trigger.draw, () => {
    if(N == null || $Vars.headless) return;
    $t2();
});

module.exports = {};
function $t1(){ try{ $b1(); }catch(err){ $Log.err("[Synapse] ophanim: " + err); } }
function $b1(){
        vis.ofType(N, $f3);
        for(let id in st){ let s = st[id]; if(s.u == null || s.u.dead || !s.u.isAdded()) delete st[id]; }
    }
function $t2(){ try{ $b2(); }catch(err){ $Log.err("[Synapse] ophanim draw: " + err); } }
function $b2(){
        vis.ofType(N, $f4);
        Draw.reset();
    }
function $f3(u){
            if(u.type != N || u.dead) return;
            let s = state(u);
            s.boost = Mathf.lerpDelta(s.boost, u.isShooting ? 1 : 0, 0.02);
            s.t += $Time.delta * (1 + s.boost * 2);
            for(let i = 0; i < 3; i++){
                let r = s.rings[i], c = RINGS[i];
                r.vx += (u.x - r.x) * c.k * $Time.delta; r.vy += (u.y - r.y) * c.k * $Time.delta;
                let dm = Math.pow(c.damp, $Time.delta);
                r.vx *= dm; r.vy *= dm;
                r.x += r.vx * $Time.delta; r.y += r.vy * $Time.delta;
                // never let a ring drift off entirely (teleports, very fast moves)
                let dx = r.x - u.x, dy = r.y - u.y, d = Math.sqrt(dx * dx + dy * dy), max = u.hitSize * 0.5;
                if(d > max){ r.x = u.x + dx / d * max; r.y = u.y + dy / d * max; }
            }
        }
function $f4(u){
            if(u.type != N || u.dead || !u.isValid() || u.inFogTo($Vars.player.team())) return;
            let s = state(u);
            let z = u.elevation > 0.5 ? (N.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit) : N.groundLayer;
            drawRings(u, s, z);
            if(!logged){ logged = true; $Log.info("[Synapse] ophanim: drawing Nyxarach's rings (solid geometry) at layer " + z); }
            Drawf.light(u.x, u.y, u.hitSize * 2, SAP, 0.35 + 0.2 * s.boost);
        }
