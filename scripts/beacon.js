const $Color = Color, $Vars = Vars, $Time = Time, $Fx = Fx, $Draw = Draw, $Math = Math, $Mathf = Mathf, $Angles = Angles, $Fill = Fill;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.73: the Thalassa's healing beacon. Each Chorus volley (now 6 seraph missiles every 7 s) also drops a beacon where
// the Chorus is aiming (in range) - or beside the Thalassa when it has no target. For 12 s the beacon arcs lightning every
// 0.5 s: allies within 190 are healed (2% of their health + 800) and charged with the Exalted buff (the strongest support
// buff) for 2 s; enemies within 190 take 6000 and are shocked.
(function(){
const R = 190, LIFE = 720, EVERY = 30, HEALC = $Color.valueOf("84f491"), PALE = $Color.valueOf("e4ffe8");
let TH = null, EX = null, B = [], LS = {};
Events.on(EventType.ContentInitEvent, () => { TH = $Vars.content.unit("synapse-thalassa"); EX = $Vars.content.statusEffect("synapse-buff-exalted"); });
Events.on(EventType.WorldLoadEvent, () => { B = []; LS = {}; });

function chorus(u){ for(let i = 0; i < u.mounts.length; i++) if(u.mounts[i].weapon.name.endsWith("thalassa-chorus")) return u.mounts[i]; return null; }

Events.run(Trigger.update, () => {
    if(TH == null || !$Vars.state.isPlaying()) return;
    $t1();
});

Events.run(Trigger.draw, () => {
    if(B.length == 0) return;
    $t2();
});
module.exports = {B: () => B};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] beacon: " + e); } }
function $b1(){
        let server = !$Vars.net.client();
        vis.ofType(TH, $c3(server));
        for(let i = B.length - 1; i >= 0; i--){
            let b = B[i];
            b.t += $Time.delta;
            if(b.t < b.fall) continue;
            if(b.t - $Time.delta < b.fall){ $Fx.healWaveDynamic.at(b.x, b.y, R); if(!$Vars.headless) Sounds.shootArc.at(b.x, b.y, 0.8, 0.8); }
            if((b.z -= $Time.delta) <= 0){
                b.z = EVERY;
                if(server){
                    let n = 0;
                    Units.nearby(b.x - R, b.y - R, R * 2, R * 2, cons(e => {
                        if(e.dead || !e.within(b.x, b.y, R)) return;
                        if(e.team == b.team){
                            if(e.damaged()) e.heal(800 + e.maxHealth * 0.02);
                            if(EX != null) e.apply(EX, 120);
                            if(n++ < 8) $Fx.chainLightning.at(b.x, b.y + 18, 0, HEALC, e);
                        }else if(e.hittable()){
                            e.damage(6000); e.apply(StatusEffects.shocked, 60);
                            if(n++ < 12) $Fx.chainLightning.at(b.x, b.y + 18, 0, b.team.color, e);
                        }
                    }));
                    if(n > 0 && !$Vars.headless) Sounds.shootArc.at(b.x, b.y, 1.1, 0.4);
                }
            }
            if(b.t > LIFE){ $Fx.healWaveDynamic.at(b.x, b.y, 40); B.splice(i, 1); }
        }
        for(let id in LS) if(Groups.unit.getByID(+id) == null) delete LS[id];
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){
        B.forEach($f4);
        $Draw.reset();
    }
function $c3(server){ return u => {
            if(u.type != TH || u.dead) return;
            let m = chorus(u); if(m == null) return;
            let last = LS[u.id];
            if(last != null && m.totalShots > last && $Math.floor(last / m.weapon.shoot.shots) != $Math.floor(m.totalShots / m.weapon.shoot.shots) && server){
                let x = m.aimX, y = m.aimY, rng = m.weapon.range();
                if(!(x > 0 || x < 0) || $Mathf.dst(u.x, u.y, x, y) < 40){ x = u.x + $Angles.trnsx(u.rotation, u.hitSize * 0.7); y = u.y + $Angles.trnsy(u.rotation, u.hitSize * 0.7); }
                if($Mathf.dst(u.x, u.y, x, y) > rng){ let a = $Angles.angle(u.x, u.y, x, y); x = u.x + $Angles.trnsx(a, rng); y = u.y + $Angles.trnsy(a, rng); }
                B.push({x: x, y: y, t: 0, z: 0, team: u.team, fall: 30});
                $Fx.spawnShockwave.at(x, y, 60);
            }
            LS[u.id] = m.totalShots;
        }; }
function $f4(b){
            let fall = $Mathf.clamp(1 - b.t / b.fall), y = b.y + fall * 220;
            $Draw.z(Layer.flyingUnitLow - 0.5);
            // ring of reach (only while active)
            if(fall <= 0){
                let fade = $Math.min(1, (LIFE - b.t) / 40);
                $Draw.color(HEALC, 0.25 * fade); Lines.stroke(2); Lines.dashCircle(b.x, b.y, R);
                $Draw.color(HEALC, 0.12 * fade); $Fill.circle(b.x, b.y, R * (0.2 + 0.8 * ((b.t % 60) / 60)));
            }
            // the pylon: a dark octagonal base, a mast, a glowing green cell
            $Draw.color($Color.valueOf("565666")); $Fill.poly(b.x, y, 8, 11, 22.5);
            $Draw.color($Color.valueOf("989aa4")); $Fill.poly(b.x, y, 8, 8, 22.5);
            $Draw.color($Color.valueOf("6e7080")); $Fill.rect(b.x, y + 9, 5, 18);
            let pulse = 0.6 + $Mathf.absin($Time.time, 4, 0.4);
            $Draw.color(HEALC); $Fill.poly(b.x, y + 18, 4, 6 * pulse, 45);
            $Draw.color(PALE); $Fill.poly(b.x, y + 18, 4, 3 * pulse, 45);
            Drawf.light(b.x, y + 18, 60, HEALC, 0.8);
        }
})();
