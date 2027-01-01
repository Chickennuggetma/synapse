// v14.83: rolling wheels for the wheeled light vehicles (Pike, Halberd, Ironclad, Juggernaut). Each tyre is drawn just
// under the hull; its tread bands move with the distance the vehicle has actually travelled (so they stop when it
// stops), and the front wheels steer into turns. Wheel data: scripts/wheels-data.js (gen_v193).
const $Vars = Vars, $Color = Color, $Draw = Draw, $Mathf = Mathf, $Angles = Angles;
(function(){
const vis = require("vis");    // v15.08 tools/visify.py: one shared unit walk per frame

let D = {}; try{ D = require("wheels-data"); }catch(e){}
let T = new ObjectMap(), S = {};
Events.on(EventType.ContentInitEvent, () => { for(let n in D){ let t = $Vars.content.unit(n); if(t != null) T.put(t, D[n]); } });
Events.on(EventType.WorldLoadEvent, () => { S = {}; });
const C0 = $Color.valueOf("2e3038"), C1 = $Color.valueOf("3f414c"), C2 = $Color.valueOf("5b5d6a"), HUB = $Color.valueOf("8a8c98");
let white = null;
Events.run(Trigger.update, () => {
    if($Vars.state.isPaused()) return;
    $t1();
});
Events.run(Trigger.draw, () => {
    $t2();
});
module.exports = {S: () => S};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] wheels: " + e); } }
function $b1(){
        vis.of("wheels", $f3, $f4);
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); Log.err("[Synapse] wheels draw: " + e); } }
function $b2(){
        if(white == null) white = Core.atlas.white();
        vis.eachOf("wheels", $f5, $f6);
    }
function $f3(t){ return (T.get(t) != null); }
function $f4(u){
            if(u.dead || T.get(u.type) == null) return;
            let s = S[u.id] || (S[u.id] = {d: 0, r: u.rotation, st: 0});
            let sp = u.vel.len();
            // which way along the hull it moves (reversing rolls the tyres backwards)
            let fwd = sp > 0.001 ? $Mathf.cosDeg(u.vel.angle() - u.rotation) : 0;
            s.d += sp * (fwd >= 0 ? 1 : -1) * Time.delta;
            let sign = ((u.rotation - s.r + 540) % 360) - 180;
            s.st = $Mathf.lerpDelta(s.st, $Mathf.clamp(sign * 10, -28, 28) * (sp > 0.05 ? 1 : 0.3), 0.15);
            s.r = u.rotation;
        }
function $f5(t){ return (T.get(t) != null); }
function $f6(u){
            let W = T.get(u.type); if(W == null || u.dead || u.inFogTo($Vars.player.team())) return;
            let s = S[u.id] || {d: 0, st: 0};
            let z = u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01) - 0.001;
            $Draw.z(z);
            for(let i = 0; i < W.length; i++){
                let w = W[i];
                let x = u.x + $Angles.trnsx(u.rotation - 90, w.x, w.y), y = u.y + $Angles.trnsy(u.rotation - 90, w.x, w.y);
                let rot = u.rotation + (w.steer ? s.st : 0);
                $Draw.color(C0); $Draw.rect(white, x, y, w.h + 0.6, w.w + 0.6, rot);
                $Draw.color(C1); $Draw.rect(white, x, y, w.h, w.w, rot);
                // tread bands rolling along the tyre
                let sp = 1.5, off = ((s.d % sp) + sp) % sp, n = Math.floor(w.h / sp) + 1;
                $Draw.color(C2);
                for(let k = 0; k < n; k++){
                    let a = -w.h / 2 + k * sp + off;
                    if(a > w.h / 2 - 0.3) a -= w.h;
                    if(a < -w.h / 2 + 0.2) continue;
                    $Draw.rect(white, x + $Angles.trnsx(rot, a), y + $Angles.trnsy(rot, a), 0.5, w.w * 0.92, rot);
                }
                $Draw.color(HUB, 0.6); $Draw.rect(white, x, y, w.h * 0.18, w.w * 0.35, rot);
            }
            $Draw.color();
        }
})();
