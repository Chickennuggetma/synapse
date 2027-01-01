// v9.6: the Harbinger's attack cycle (gen_v101). While an enemy exists anywhere on the map:
//   rest     20 s
//   sweep    6 s: four hair-thin beams rotate a full circle, each reaching past the edge of the map. Everything an
//            enemy beam crosses takes a little damage (units 60, blocks 30, every 6 ticks while touched).
//   charge   2 s: its core swells with light.
//   pulse    a gigantic ring crawls outward at 30 tiles a second for 600 tiles. Each enemy unit
//            the ring passes takes 150,000 + 10% of its health; each block 15,000 + 20% of its health.
// Damage is dealt by the server; every client runs the same timer for the visuals.
const $Vars = Vars, $Math = Math, $Angles = Angles, $Groups = Groups, $Draw = Draw, $Time = Time, $Layer = Layer, $Lines = Lines, $Fill = Fill;
const Waking = require("profiler").only(["harbinger"]);       // v23.6: asleep while there is none on the map
let vis = require("vis");
const REST = 1200, SWEEP = 360, CHARGE = 120, PULSE_SPEED = 4, PULSE_RANGE = 600 * 8;
const MINT = Color.valueOf("84f491"), PALE = Color.valueOf("e4ffe8");
let T = null, st = {}, tmp = new Vec2();

Events.on(EventType.ContentInitEvent, () => { T = $Vars.content.unit("synapse-harbinger"); });
Events.on(EventType.WorldLoadEvent, () => { for(let k in st) delete st[k]; });

function mapLen(){ return $Math.hypot($Vars.world.unitWidth(), $Vars.world.unitHeight()) + 80; }
function enemies(team){
    let any = false;
    $Vars.state.teams.getActive().each(cons(d => { if(d.team != team && (d.units.size > 0 || d.buildings.size > 0)) any = true; }));
    return any;
}
function segDst(px, py, x0, y0, x1, y1){
    let dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
    let t = l2 == 0 ? 0 : $Math.max(0, $Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2));
    return $Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

function sweepHit(u, ang){
    let len = mapLen(), x1 = u.x + $Angles.trnsx(ang, len), y1 = u.y + $Angles.trnsy(ang, len);
    $Groups.unit.each($c3(u, x1, y1));
    let seen = new IntSet();
    World.raycastEachWorld(u.x, u.y, x1, y1, $c4(u, seen));
}

function pulseHit(u, r0, r1){
    $Groups.unit.each($c5(u, r0, r1));
    $Vars.state.teams.getActive().each(cons($c6(u, r0, r1)));
}

Waking.run(Trigger.update, () => {
    if(T == null || !$Vars.state.isPlaying()) return;
    $t1();
});

Waking.run(Trigger.draw, () => {
    if(T == null) return;
    $t2();
});

module.exports = {state: st};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] harbinger: " + e); } }
function $b1(){
        let server = !$Vars.net.client();
        vis.ofType(T, $c7(server));
        for(let id in st){ let u = $Groups.unit.getByID(Number(id)); if(u == null || u.dead) delete st[id]; }
    }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){
        vis.ofType(T, $f8);
        $Draw.reset();
    }
function $c3(u, x1, y1){ return o => {
        if(o.team == u.team || o.dead) return;
        if(segDst(o.x, o.y, u.x, u.y, x1, y1) < o.hitSize / 2 + 4) o.damage(60);
    }; }
function $c4(u, seen){ return (tx, ty) => {
        let t = $Vars.world.tile(tx, ty);
        if(t != null && t.build != null && t.build.team != u.team && seen.add(t.build.id)) t.build.damage(u.team, 30);
        return false;
    }; }
function $c5(u, r0, r1){ return o => {
        if(o.team == u.team || o.dead) return;
        let d = o.dst(u);
        if(d > r0 && d <= r1) o.damage(150000 + o.maxHealth * 0.1);
    }; }
function $c6(u, r0, r1){ return td => {
        if(td.team == u.team) return;
        td.buildings.each(cons($c9(u, r0, r1)));
    }; }
function $c7(server){ return u => {
            if(u.dead) return;
            let s = st[u.id] || (st[u.id] = {ph: 0, t: REST * 0.5, a0: 0, r: 0, x: 0, y: 0});
            s.t += $Time.delta;
            if(s.ph == 0){                                   // rest
                if(s.t >= REST && enemies(u.team)){ s.ph = 1; s.t = 0; s.a0 = u.rotation; }
            }else if(s.ph == 1){                             // sweep
                if(server && $Math.floor(s.t / 6) != $Math.floor((s.t - $Time.delta) / 6)){
                    for(let k = 0; k < 4; k++) sweepHit(u, s.a0 + k * 90 + 360 * s.t / SWEEP);
                }
                if(s.t >= SWEEP){ s.ph = 2; s.t = 0; }
            }else if(s.ph == 2){                             // charge
                if(Mathf.chanceDelta(0.3)) Fx.greenLaserCharge.at(u.x, u.y);
                if(s.t >= CHARGE){ s.ph = 3; s.t = 0; s.r = 0; s.x = u.x; s.y = u.y; Effect.shake(10, 90, u.x, u.y); }
            }else{                                           // pulse
                let r0 = s.r; s.r += PULSE_SPEED * $Time.delta;
                if(server){ tmp.set(u.x, u.y); u.x = s.x; u.y = s.y; pulseHit(u, r0, s.r); u.x = tmp.x; u.y = tmp.y; }
                if(s.r >= PULSE_RANGE){ s.ph = 0; s.t = 0; }
            }
        }; }
function $f8(u){
            let s = st[u.id];
            if(s == null || u.dead) return;
            if(s.ph == 1){
                let len = mapLen();
                $Draw.z($Layer.bullet + 1);
                for(let k = 0; k < 4; k++){
                    let a = s.a0 + k * 90 + 360 * s.t / SWEEP;
                    let x1 = u.x + $Angles.trnsx(a, len), y1 = u.y + $Angles.trnsy(a, len);
                    $Draw.color(MINT, 0.35); $Lines.stroke(4); $Lines.line(u.x, u.y, x1, y1);
                    $Draw.color(PALE, 0.9); $Lines.stroke(1.2); $Lines.line(u.x, u.y, x1, y1);
                }
                $Draw.color(PALE); $Fill.circle(u.x, u.y, 10 + Mathf.absin($Time.time, 4, 4));
            }else if(s.ph == 2){
                let f = s.t / CHARGE;
                $Draw.z($Layer.effect);
                $Draw.color(MINT, 0.4 * f); $Fill.circle(u.x, u.y, u.hitSize * (0.3 + f * 0.5));
                $Draw.color(PALE, f); $Fill.circle(u.x, u.y, u.hitSize * 0.25 * f);
                $Lines.stroke(3 * f); $Lines.circle(u.x, u.y, u.hitSize * (1.6 - f));
            }else if(s.ph == 3){
                let cam = Core.camera, far = $Math.hypot(cam.position.x - s.x, cam.position.y - s.y);
                if($Math.abs(far - s.r) > $Math.hypot(cam.width, cam.height)) return;      // ring not on screen
                let fade = 1 - s.r / PULSE_RANGE;
                $Draw.z($Layer.effect + 1);
                $Draw.color(MINT, 0.25 * fade); $Lines.stroke(60); $Lines.circle(s.x, s.y, s.r - 20);
                $Draw.color(MINT, 0.8 * fade); $Lines.stroke(16); $Lines.circle(s.x, s.y, s.r);
                $Draw.color(PALE, fade); $Lines.stroke(5); $Lines.circle(s.x, s.y, s.r);
            }
        }
function $c9(u, r0, r1){ return b => {
            let d = b.dst(u);
            if(d > r0 && d <= r1) b.damage(u.team, 15000 + b.maxHealth * 0.2);
        }; }
