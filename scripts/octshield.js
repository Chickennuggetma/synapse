// v9.0: the Apeiron's Boundless Aegis. The Apeiron carries a force field 200 tiles across (gen_v95). While that shield is
// down (it breaks and recharges like any force field), the Apeiron hands out personal shields instead: every second each
// ally within 40 tiles gets a small bubble of shield (15% of its health, at most 60,000), drawn as a little hexagon
// around it with a thin tether back to the Apeiron. Personal shields fade 4 s after the big shield comes back.
const $Vars = Vars, $Draw = Draw, $Lines = Lines, $Time = Time, $Math = Math;
const Waking = require("profiler").only(["apeiron"]);       // v23.6: asleep while there is none on the map
let vis = require("vis");
const RANGE = 320, HOLD = 240;
const MINT = Color.valueOf("84f491"), PALE = Color.valueOf("e4ffe8");
let A = null, acc = 0;
let guarded = {};      // ally id -> {u, until, src}
let down = {};         // apeiron id -> true while its shield is broken

Events.on(EventType.ContentInitEvent, () => { A = $Vars.content.unit("synapse-apeiron"); });
Events.on(EventType.WorldLoadEvent, () => { guarded = {}; down = {}; });

const breakFx = new Effect(60, 1800, cons(e => {
    $Draw.color(MINT, PALE, e.fin()); $Lines.stroke(8 * e.fout());
    $Lines.poly(e.x, e.y, 6, e.rotation * (0.2 + e.finpow() * 0.8), 0);
    $Draw.reset();
}));

Waking.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || A == null) return;
    $t1();
});

Waking.run(Trigger.draw, () => {
    if(A == null) return;
    $t2();
});

module.exports = {guarded: () => guarded};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] octshield: " + e); } }
function $b1(){
        let tick = (acc += $Time.delta) >= 60;
        if(tick) acc = 0;
        vis.ofType(A, $c3(tick));
        for(let id in guarded){
            let g = guarded[id];
            if(g.u.dead || !g.u.isAdded() || $Time.time > g.until) delete guarded[id];
        }
    }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){
        let cam = Core.camera, cx = cam.position.x, cy = cam.position.y, hw = cam.width / 2 + 80, hh = cam.height / 2 + 80;
        for(let id in guarded){
            let g = guarded[id], u = g.u;
            if(u.shield <= 0 || $Math.abs(u.x - cx) > hw || $Math.abs(u.y - cy) > hh) continue;
            let r = u.hitSize * 0.75 + 5, a = $Math.min(1, (g.until - $Time.time) / 40);
            $Draw.z(Layer.shields - 1);
            $Draw.color(MINT, (0.12 + Mathf.absin($Time.time + u.id * 7, 6, 0.06)) * a);
            Fill.poly(u.x, u.y, 6, r, $Time.time * 0.5);
            $Draw.color(PALE, 0.8 * a); $Lines.stroke(1.2);
            $Lines.poly(u.x, u.y, 6, r, $Time.time * 0.5);
            if(g.src != null && !g.src.dead && down[g.src.id]){
                $Draw.color(MINT, 0.18 * a); $Lines.stroke(0.8);
                $Lines.line(g.src.x, g.src.y, u.x, u.y);
            }
        }
        $Draw.reset();
    }
function $c3(tick){ return o => {
            if(o.dead) return;
            let broken = o.shield <= 0;
            if(broken && !down[o.id]){ down[o.id] = true; breakFx.at(o.x, o.y, 1600); }
            if(!broken){ delete down[o.id]; return; }
            if(!tick) return;
            Units.nearby(o.team, o.x, o.y, RANGE, cons($c4(o)));
        }; }
function $c4(o){ return u => {
                if(u == o || u.dead || u.type == A) return;
                let cap = $Math.min(60000, u.maxHealth * 0.15);
                if(!$Vars.net.client() && u.shield < cap) u.shield = $Math.min(cap, u.shield + cap * 0.35);
                guarded[u.id] = {u: u, until: $Time.time + HOLD, src: o};
            }; }
