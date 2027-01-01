const $Draw = Draw, $Vars = Vars, $Time = Time, $Math = Math;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.48: the Apache - a titanic gunship boss (art: tools/gen_v162.py; rotors, blades and airstrikes come from heli.js
// via heli-data, the spinning 8-barrel chaingun from rotary.js via rotary-data).
//  * Magazine: after 500 shots the chaingun must cool and reload for 20 seconds (the barrels spin down; a ring round
//    the Apache shows the reload).
//  * Escorts: every 40 seconds while it has something to shoot at it calls in 3-5 smaller helicopters (Peregrine to Roc)
//    around itself, at most 12 alive at once. Server side; the reload ring is drawn everywhere.
(function(){
// v14.49: far bigger - the airframe is a full size picture since v20.8 (DS 1); its rotor
// carries k 2.3 in heli-data, the chaingun barrels in rotary-data are full size.
const DS = 1;
let apT = extend(UnitType, "apache", {
    draw(unit){ let s = $Draw.scl; $Draw.scl = s * DS; try{ this.super$draw(unit); }finally{ $Draw.scl = s; } }
});
apT.constructor = prov(() => UnitEntity.create());
const MAG = 500, RELOAD = 60 * 20, CALL = 60 * 40, MAXESC = 12;
const ESC = ["synapse-peregrine", "synapse-gyrfalcon", "synapse-gyrfalcon", "synapse-condor", "synapse-condor", "synapse-lammergeier", "synapse-roc"];
let type = null, escT = [], st = {};
Events.on(EventType.ContentInitEvent, () => {
    type = $Vars.content.unit("synapse-apache");
    escT = ESC.map($f3).filter($f4);
});
Events.on(EventType.WorldLoadEvent, () => { st = {}; });
function S(u){ let s = st[u.id]; if(s == null){ s = st[u.id] = {mark: u.mounts.length > 0 ? u.mounts[0].totalShots : 0, rl: 0, call: CALL * 0.4, esc: []}; } return s; }
Events.run(Trigger.update, () => {
    if(type == null || !$Vars.state.isPlaying()) return;
    $t1();
});
Events.run(Trigger.draw, () => {
    if(type == null) return;
    $t2();
});
module.exports = {mag: MAG, state: () => st};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] apache: " + e); } }
function $b1(){
        vis.ofType(type, $f5);
    }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){
        vis.eachType(type, $f6);
    }
function $f3(n){ return ($Vars.content.unit(n)); }
function $f4(t){ return (t != null); }
function $f5(u){
            if(u.type != type || u.dead || u.mounts.length == 0) return;
            let m = u.mounts[0], s = S(u);
            if(s.rl > 0){
                s.rl -= $Time.delta;
                if(m.reload < s.rl) m.reload = s.rl;
                m.warmup = $Math.max(0, m.warmup - 0.004 * $Time.delta);
                if(s.rl <= 0) s.mark = m.totalShots;
            }else if(m.totalShots - s.mark >= MAG){
                s.rl = RELOAD; m.reload = RELOAD;
                Fx.steam.at(u.x, u.y); 
            }
            if($Vars.net.client()) return;
            s.call -= $Time.delta;
            if(s.call <= 0 && (u.isShooting || m.target != null)){
                s.call = CALL;
                s.esc = s.esc.filter($f7);
                let n = $Math.min(3 + $Math.floor($Math.random() * 3), MAXESC - s.esc.length);
                for(let i = 0; i < n; i++){
                    let t = escT[$Math.floor($Math.random() * escT.length)], a = Mathf.random(360), r = u.hitSize * (0.8 + Mathf.random(0.5));
                    let e = t.spawn(u.team, u.x + Angles.trnsx(a, r), u.y + Angles.trnsy(a, r));
                    e.rotation = u.rotation; Fx.spawnShockwave.at(e.x, e.y, e.hitSize);
                    s.esc.push(e);
                }
            }
        }
function $f6(u){
            if(u.type != type || u.dead) return;
            let s = st[u.id];
            if(s == null || s.rl <= 0) return;
            $Draw.z(Layer.flyingUnit + 1);
            Lines.stroke(3, Color.valueOf("ffcf6b"));
            $Draw.alpha(0.8);
            Lines.arc(u.x, u.y, u.hitSize * 0.62, 1 - s.rl / RELOAD, 90);
            $Draw.reset();
        }
function $f7(e){ return (e.isValid() && !e.dead); }
})();
