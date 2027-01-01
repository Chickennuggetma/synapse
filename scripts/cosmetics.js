const $Vars = Vars, $Time = Time, $Draw = Draw, $Math = Math;
let vis = require("vis");
// v5.5: cosmetics. A small general system for animated cosmetic parts on units: wings, fins, flaps, crests, tails.
// A part is a sprite hinged at a root point on the unit; an animation function moves it every frame. Parts are
// purely visual (client only) and are drawn for every unit of the registered type on any team.
//
//   let cos = require("cosmetics");
//   cos.add("synapse-spar-wyvern", {region: "synapse-spar-wyvern-wing", x: 6, y: 4, span: 62, chord: 26,
//       mirror: true, z: -0.004, base: 15, anim: cos.flap({amp: 28, speed: 0.13, fold: 0.4})});
//
//   x, y        root of the part in world units: x to the unit's right, y forward
//   span, chord the part's size in world units (sprite: span along +x outward from the root, leading edge on top)
//   mirror      also draw the left-hand copy
//   base        resting sweep angle, degrees back from straight out to the side
//   z           layer offset from the unit body (negative = under it)
//   anim(u, t, part) -> {rot, sx, sy}: added sweep (degrees), span scale and chord scale. `t` is the unit's own clock,
//               which runs faster while it moves and fights.
// Helpers: cos.flap (wing beats seen from above: the span foreshortens as the wing rises and falls), cos.sway,
// cos.still. They can be combined with cos.mix(a, b).
let types = new ObjectMap();      // UnitType -> [part]
let pending = [];                 // parts added before content loads, by type name
let clocks = {};                  // unit id -> {u, t}
let regs = {};
let v1 = new Vec2();

function add(typeName, part){ pending.push([typeName, part]); resolve(); }
function resolve(){
    if($Vars.content == null || $Vars.content.units().size == 0) return;
    pending = pending.filter($f2);
}
Events.on(EventType.ContentInitEvent, resolve);

let flap = o => $c3(o);
let sway = o => $c4(o);
let still = () => $f5;
let mix = (a, b) => $c6(a, b);

function zOf(u){
    let z = u.elevation > 0.5 ? (u.type.lowAltitude ? Layer.flyingUnitLow : Layer.flyingUnit) : u.type.groundLayer;
    return z + Mathf.clamp(u.hitSize / 4000, 0, 0.01);
}

Events.run(Trigger.update, () => {
    if(types.size == 0 || !$Vars.state.isPlaying()) return;
    if($Time.time % 120 < $Time.delta) for(let id in clocks){ let c = clocks[id]; if(c.u == null || c.u.dead || !c.u.isAdded()) delete clocks[id]; }
});

Events.run(Trigger.draw, () => {
    if($Vars.headless || types.size == 0) return;
    $t1();
});

function drawPart(u, p, t, z){
    let r = regs[p.region] || (regs[p.region] = Core.atlas.find(p.region));
    if(!r.found()) return;
    let a = p.anim != null ? p.anim(u, t, p) : {rot: 0, sx: 1, sy: 1};
    $Draw.z(z + (p.z || 0));
    let sides = p.mirror ? [1, -1] : [p.side || 1];
    for(let k = 0; k < sides.length; k++){
        let s = sides[k];
        // the root on this side, then the part's direction: straight out to the side, swept back by base + anim
        v1.trns(u.rotation - 90, p.x * s, p.y).add(u.x, u.y);
        let ang = u.rotation - 90 * s - ((p.base || 0) + a.rot) * s;
        let len = p.span * a.sx;
        let cx = v1.x + Angles.trnsx(ang, len / 2), cy = v1.y + Angles.trnsy(ang, len / 2);
        // the left-hand copy is flipped so its leading edge still faces forward
        $Draw.rect(r, cx, cy, len, p.chord * a.sy * s, ang);
    }
}

module.exports = {add: add, flap: flap, sway: sway, still: still, mix: mix};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] cosmetics: " + e); } }
function $b1(){
        let cam = Core.camera, vw = cam.width / 2, vh = cam.height / 2;
        vis.eachOf("cosmetics", $f7, $c8(cam, vw, vh));
        $Draw.reset();
    }
function $f2(e){
        let t = $Vars.content.unit(e[0]);
        if(t == null) return true;
        let l = types.get(t);
        if(l == null){ l = []; types.put(t, l); }
        l.push(e[1]);
        return false;
    }
function $c3(o){ return (u, t, p) => {
    let ph = t * o.speed + (o.phase || 0) + u.id * 0.37;
    let lift = $Math.sin(ph);
    // seen from above, a beating wing sweeps a little and its span foreshortens as it rises and falls
    return {rot: (o.sweep || 0) * $Math.cos(ph) - lift * 0.2 * o.amp, sx: (o.fold || 0.35) + (1 - (o.fold || 0.35)) * (0.5 + 0.5 * $Math.cos(ph * 2)),
            sy: 1 - 0.12 * $Math.abs(lift)};
}; }
function $c4(o){ return (u, t, p) => ({rot: o.amp * $Math.sin(t * o.speed + (o.phase || 0) + u.id), sx: 1, sy: 1}); }
function $f5(){ return ({rot: 0, sx: 1, sy: 1}); }
function $c6(a, b){ return (u, t, p) => { let x = a(u, t, p), y = b(u, t, p); return {rot: x.rot + y.rot, sx: x.sx * y.sx, sy: x.sy * y.sy}; }; }
function $f7(t){ return (types.get(t) != null); }
function $c8(cam, vw, vh){ return u => {
            let parts = types.get(u.type);
            if(parts == null || u.dead || !u.isValid() || u.inFogTo($Vars.player.team())) return;
            if($Math.abs(u.x - cam.position.x) > vw + u.hitSize * 3 || $Math.abs(u.y - cam.position.y) > vh + u.hitSize * 3) return;
            let c = clocks[u.id];
            if(c == null || c.u != u) c = clocks[u.id] = {u: u, t: $Math.random() * 100};
            if(!$Vars.state.isPaused()) c.t += $Time.delta * (1 + (u.moving() ? 0.4 : 0) + (u.isShooting ? 0.4 : 0));
            let z = zOf(u);
            for(let i = 0; i < parts.length; i++) drawPart(u, parts[i], c.t, z);
        }; }
