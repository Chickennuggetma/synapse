const $Color = Color, $Math = Math, $Draw = Draw, $Vars = Vars, $Time = Time, $Mathf = Mathf;
let vis = require("vis");
// The Ascendant's living parts, drawn every frame on top of its body sprite:
//  * three gyroscope rings rimmed with eyes, each spinning in its own plane; the half of a ring facing away is
//    drawn behind the body, the half facing the viewer in front of it. They spin faster while it fires.
//  * the great eye: an iris that follows the pilot's mouse cursor (or the aim point of anyone else's Ascendant,
//    or the AI's target), foreshortening as it looks to the side, glowing, and blinking now and then.
let type = null, R = null;
let RINGS = [  // in-plane spin (deg/tick), tumble speed (rad/tick), tilt of the tumble axis (deg), phase
    {spin: 1.4, tumble: 0.021, tilt: 0, ph: 0.0},
    {spin: -0.95, tumble: 0.016, tilt: 60, ph: 2.1},
    {spin: 0.6, tumble: -0.012, tilt: -60, ph: 4.2}
];
let spinBoost = {}, ringClock = {};

function regions(){
    if(R != null) return R;
    let f = $f2;
    R = {rings: [], sclera: f("sclera"), iris: f("iris"), glow: f("iris-glow"), lid: f("lid")};
    for(let i = 0; i < 3; i++){
        R.rings.push({front: f("ring" + i + "-front"), back: f("ring" + i + "-back"),
                      frontCell: f("ring" + i + "-front-cell"), backCell: f("ring" + i + "-back-cell"),
                      frontGlow: f("ring" + i + "-front-glow"), backGlow: f("ring" + i + "-back-glow")});
    }
    return R;
}

let GOLD = $Color.valueOf("ffd37f");
function drawRing(u, r, cfg, t, z, front, cell, boost){
    let tumble = t * cfg.tumble + cfg.ph;
    let c = $Math.cos(tumble), s = $Math.sin(tumble);
    // the local "front" half (sprite's lower half) faces the viewer when sin > 0
    let reg = (s > 0) == front ? r.front : r.back;
    let creg = (s > 0) == front ? r.frontCell : r.backCell;
    let greg = (s > 0) == front ? r.frontGlow : r.backGlow;
    let w = reg.width * reg.scl(), h = reg.height * reg.scl() * $Math.max($Math.abs(c), 0.04) * (c < 0 ? -1 : 1);
    let rot = cfg.tilt + t * cfg.spin;
    $Draw.z(z - 0.005);
    $Draw.blend(Blending.additive);
    $Draw.color(GOLD, (front ? 0.45 : 0.25) + 0.35 * boost);
    $Draw.rect(greg, u.x, u.y, w, h, rot);
    $Draw.blend(); $Draw.color();
    $Draw.z(z);
    $Draw.rect(reg, u.x, u.y, w, h, rot);
    $Draw.color(cell);
    $Draw.rect(creg, u.x, u.y, w, h, rot);
    $Draw.color();
}

Log.info("[Synapse] Ascendant eye script loaded");
Events.run(Trigger.draw, () => { return $t1();  // v9.9.2: a draw error must never crash the game
});
function $t1(){ try{ return $b1(); }catch(e){ $Draw.reset(); } }
function $b1(){
    if($Vars.headless) return;
    if(type == null){
        type = $Vars.content.unit("synapse-ascendant");
        if(type == null) return;
    }
    let rr = regions();
    vis.ofType(type, $c3(rr));
    if($Time.time % 600 < $Time.delta){
        for(let id in spinBoost) if(Groups.unit.getByID(Number(id)) == null){ delete spinBoost[id]; delete ringClock[id]; }
    }
}
function $f2(n){ return (Core.atlas.find("synapse-ascendant-" + n)); }
function $c3(rr){ return u => {
        if(u.type != type || !u.isValid() || u.inFogTo($Vars.player.team())) return;
        let base = type.flyingLayer > 0 ? type.flyingLayer : Layer.flyingUnitLow;
        // spin up while firing
        let b = spinBoost[u.id] || 0;
        b = $Mathf.lerpDelta(b, u.isShooting ? 1 : 0, 0.02);
        spinBoost[u.id] = b;
        // accumulate the ring clock per unit so speeding up never makes the rings jump
        let t = (ringClock[u.id] || u.id * 131) + $Time.delta * (1 + b * 2.5);
        ringClock[u.id] = t;
        let cell = u.type.cellColor(u);
        // (the rings themselves are unit parts in ascendant.hjson since v2.3, so they draw even without scripts)
        // the eye
        let ax, ay;
        if(u == $Vars.player.unit()){
            let m = Core.input.mouseWorld(); ax = m.x; ay = m.y;
        }else{
            ax = u.aimX; ay = u.aimY;
        }
        let dx = ax - u.x, dy = ay - u.y, d = $Math.sqrt(dx * dx + dy * dy);
        let k = $Math.min(d / 60, 1), max = 3.4;
        let ang = $Math.atan2(dy, dx);
        let ox = d > 0.01 ? $Math.cos(ang) * k * max : 0, oy = d > 0.01 ? $Math.sin(ang) * k * max : 0;
        $Draw.z(base + 0.1);
        $Draw.rect(rr.sclera, u.x, u.y);
        // iris foreshortens along the look direction
        let iw = rr.iris.width * rr.iris.scl(), ih = rr.iris.height * rr.iris.scl();
        $Draw.z(base + 0.12);
        $Draw.rect(rr.iris, u.x + ox, u.y + oy, iw * (1 - 0.28 * k), ih, ang * $Mathf.radDeg);
        $Draw.blend(Blending.additive);
        $Draw.color($Color.valueOf("ffd37f"), 0.35 + 0.25 * b + $Mathf.absin($Time.time, 8, 0.15));
        $Draw.rect(rr.glow, u.x + ox, u.y + oy, iw * (1 - 0.28 * k), ih, ang * $Mathf.radDeg);
        $Draw.blend(); $Draw.color();
        Drawf.light(u.x + ox, u.y + oy, 70 + 40 * b, $Color.valueOf("ffd37f"), 0.9);
        // blink every few seconds
        let ph = ($Time.time + u.id * 97) % 330;
        if(ph < 14){
            let closed = 1 - $Math.abs(ph - 7) / 7;
            $Draw.z(base + 0.14);
            $Draw.rect(rr.lid, u.x, u.y, rr.lid.width * rr.lid.scl(), rr.lid.height * rr.lid.scl() * closed);
        }
    }; }
