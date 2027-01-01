// v5.0: Nyxarach's orbital drop pods. Its pod bay fires a marker; a targeting ring opens on the ground, then a pod
// streaks down from orbit, slams in (damaging what it lands on), its four petals open and it deploys a Theraphos
// and two Arkyids, then crumbles away. Deployment respects the team's unit cap.
const $Color = Color, $Core = Core, $Vars = Vars, $Mathf = Mathf, $Sounds = Sounds, $Log = Log, $Fx = Fx, $Angles = Angles, $Draw = Draw, $Layer = Layer, $Lines = Lines;
let kit = require("kit");
const FALL = 55, OPEN = 110, DEPLOY = 140, END = 230;
const SAP = $Color.valueOf("bf92f9"), SAPD = $Color.valueOf("665c9f");
let CARGO = null;
let pods = [];
Events.on(EventType.ResetEvent, () => { pods = []; });      // v23.2: nothing of it goes along to the next map
let R = {}; let reg = n => R[n] || (R[n] = $Core.atlas.find("synapse-" + n));
let v1 = new Vec2();
let strip = n => n.replace("synapse-", "");

Events.on(EventType.ContentInitEvent, () => {
    return $t1();
});

function launch(b, w){
    let o = b.owner;
    b.remove();
    if(o == null || o.mounts == null) return;
    let m = null;
    for(let i = 0; i < o.mounts.length; i++) if(o.mounts[i].weapon == w || strip(o.mounts[i].weapon.name) == "nyxarach-podbay") m = o.mounts[i];
    if(m == null) return;
    let t = !o.isPlayer() && m.target != null ? m.target : null;
    let ax = t != null ? t.x : m.aimX, ay = t != null ? t.y : m.aimY;
    if(o.isPlayer() && !$Vars.headless && o == $Vars.player.unit()){ ax = $Core.input.mouseWorldX(); ay = $Core.input.mouseWorldY(); }
    v1.set(ax - o.x, ay - o.y).limit(w.bullet.range).add(o.x, o.y);
    // land a little short of the target, not on top of it
    let x = v1.x + $Mathf.range(24), y = v1.y + $Mathf.range(24);
    pods.push({x: x, y: y, t: 0, team: o.team, rot: $Mathf.random(360), deployed: false, seed: $Mathf.random(1000)});
    $Sounds.shootMissileLarge.at(o.x, o.y, 0.5, 1.2);
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || pods.length == 0) return;
    $t2();
});

Events.run(Trigger.draw, () => {
    if(pods.length == 0 || $Vars.headless) return;
    $t3();
});

// v14.67: Nyxarach calls pods directly (it has no pod bay weapon any more)
module.exports = {call: (x, y, team, cargo, size) => {
    pods.push({x: x, y: y, t: 0, team: team, rot: $Mathf.random(360), deployed: false, seed: $Mathf.random(1000), cargo: cargo, size: size || 1});
    $Sounds.shootMissileLarge.at(x, y, 0.5, 1.2);
}};
function $t1(){ try{ return $b1(); }catch(e){ $Log.err("[Synapse] droppods init: " + e); } }
function $b1(){
        CARGO = [$Vars.content.unit("synapse-theraphos"), UnitTypes.arkyid, UnitTypes.arkyid];
        let n = $Vars.content.unit("synapse-nyxarach");
        if(n == null) return;
        n.weapons.each(cons($f4));
    }
function $t2(){ try{ $b2(); }catch(err){ $Log.err("[Synapse] droppods: " + err); } }
function $b2(){
        let server = !$Vars.net.client();
        for(let i = pods.length - 1; i >= 0; i--){
            let p = pods[i];
            let before = p.t;
            p.t += Time.delta;
            if(before < FALL && p.t >= FALL){
                Effect.shake(7, 30, p.x, p.y);
                $Fx.spawnShockwave.at(p.x, p.y, 70);
                $Fx.sapExplosion.at(p.x, p.y);
                $Sounds.explosionArtilleryShockBig.at(p.x, p.y, 0.8, 1.6);
                if(server) Damage.damage(p.team, p.x, p.y, 44,(2500) * 0.95 /*v86*/);
                for(let k = 0; k < 10; k++) $Fx.unitLandSmall.at(p.x + $Mathf.range(20), p.y + $Mathf.range(20), 0, $Color.gray);
            }
            if(!p.deployed && p.t >= DEPLOY){
                p.deployed = true;
                if(server){
                    let cargo = p.cargo || CARGO;
                    for(let k = 0; k < cargo.length; k++){
                        let ty = cargo[k];
                        if(ty == null || !Units.canCreate(p.team, ty)) continue;
                        let a = p.rot + k * 120, sx = p.x + $Angles.trnsx(a, 14 * (p.size || 1)), sy = p.y + $Angles.trnsy(a, 14 * (p.size || 1));
                        let u = ty.spawn(p.team, sx, sy);
                        u.rotation = a;
                    }
                }
                $Fx.spawn.at(p.x, p.y); $Fx.sapExplosion.at(p.x, p.y);
            }
            if(p.t >= END) pods.splice(i, 1);
        }
    }
function $t3(){ try{ $b3(); }catch(err){ $Log.err("[Synapse] droppods draw: " + err); } }
function $b3(){
        for(let i = 0; i < pods.length; i++){
            let p = pods[i];
            if(p.t < FALL){
                let f = p.t / FALL, fin = Interp.pow3In.apply(f);
                // targeting ring on the ground
                $Draw.z($Layer.groundUnit - 1);
                $Lines.stroke(2 + f * 1.5, SAP); $Draw.alpha(0.4 + f * 0.6);
                $Lines.circle(p.x, p.y, 40 * (1.6 - f));
                for(let k = 0; k < 3; k++){
                    let a = p.seed + Time.time * 3 + k * 120;
                    $Lines.lineAngle(p.x + $Angles.trnsx(a, 40 * (1.6 - f)), p.y + $Angles.trnsy(a, 40 * (1.6 - f)), a + 180, 10);
                }
                // the pod falling in from the sky: big and high, shrinking as it drops, with a burning trail
                let sx = p.x + 140 * (1 - fin), sy = p.y + 420 * (1 - fin), sc = 1 + 2.2 * (1 - fin);
                $Draw.z($Layer.flyingUnit + 2);
                $Draw.blend(Blending.additive);
                $Lines.stroke(10 * sc, SAP); $Draw.alpha(0.35);
                $Lines.line(sx, sy, sx + 70, sy + 210);
                $Draw.blend(); $Draw.color();
                Drawf.shadow(p.x, p.y, 30 * (0.4 + fin));
                $Draw.rect(reg("nyx-pod"), sx, sy, 20 * sc * (p.size || 1), 20 * sc * (p.size || 1), p.rot + p.t * 4);
            }else{
                let fade = $Mathf.clamp((END - p.t) / 40);
                let open = $Mathf.clamp((p.t - OPEN) / (DEPLOY - OPEN));
                $Draw.z($Layer.groundUnit - 0.5);
                $Draw.alpha(fade);
                $Draw.rect(reg("nyx-pod"), p.x, p.y, 20 * (p.size || 1), 20 * (p.size || 1), p.rot);
                for(let k = 0; k < 4; k++){
                    let a = p.rot + 45 + k * 90;
                    let ps = p.size || 1, px = p.x + $Angles.trnsx(a, (6 + open * 8) * ps), py = p.y + $Angles.trnsy(a, (6 + open * 8) * ps);
                    $Draw.rect(reg("nyx-pod-petal"), px, py, 9 * ps, 12 * (1 - open * 0.3) * ps, a - 90 + open * 70);
                }
                if(open > 0 && open < 1){
                    $Draw.blend(Blending.additive); $Draw.color(SAP, 0.5 * (1 - open));
                    Fill.circle(p.x, p.y, 10 + open * 16); $Draw.blend();
                }
                $Draw.reset();
            }
        }
        $Draw.reset();
    }
function $f4(w){
            if(strip(w.name) != "nyxarach-podbay") return;
            kit.onSpawn(w.bullet, $c5(w));
        }
function $c5(w){ return b => launch(b, w); }
