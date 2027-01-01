const $Vars = Vars, $Mathf = Mathf, $Draw = Draw, $Color = Color, $Fx = Fx, $Groups = Groups;
const Waking = require("profiler").only(["leviathan", "bowhead", "hexabranch"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.74: Bowhead-line and Hexabranch behaviour (content from tools/gen_v187.py).
//  * Leviathan: its 16 missile racks ripple-fire - one rack at a time, at least 20 ticks apart.
//  * Bowhead: its two flank ShieldArcAbility arcs are drawn as armour plates; when one is beaten to 0 it breaks off
//    (plates fly, a blast) and grows back when the arc comes back (about a minute later).
//  * Hexabranch: where its point lasers rest on allies (units or blocks), they heal.
(function(){
let thera = null; try{ thera = require("theraphos"); }catch(e){}
const GAP = 20;
let LV = null, BH = null, HX = null, PLATE = null;
Events.on(EventType.ContentInitEvent, () => {
    LV = $Vars.content.unit("synapse-leviathan"); BH = $Vars.content.unit("synapse-bowhead"); HX = $Vars.content.unit("synapse-hexabranch");
});
let R = {}, P = {}, H = {};
Events.on(EventType.WorldLoadEvent, () => { R = {}; P = {}; H = {}; });

function ripple(u){
    let s = R[u.id] || (R[u.id] = {next: 0, last: []});
    let now = Time.time, ready = [];
    for(let i = 0; i < u.mounts.length; i++){
        let m = u.mounts[i];
        if(!m.weapon.name.endsWith("leviathan-rack")) continue;
        if(s.last[i] != null && m.reload > s.last[i] + 100) s.next = now + GAP;       // this rack just fired
        if(m.reload <= 0) ready.push(m);
        s.last[i] = m.reload;
    }
    for(let k = 0; k < ready.length; k++){
        let hold = (now < s.next ? s.next - now : 0) + GAP * k;
        if(hold > 0) ready[k].reload = hold;
    }
    for(let i = 0; i < u.mounts.length; i++) s.last[i] = u.mounts[i].reload;
}

function plates(u, draw){
    let s = P[u.id] || (P[u.id] = {d: []});
    let k = 0;
    for(let i = 0; i < u.abilities.length; i++){
        let ab = u.abilities[i];
        if(!(ab instanceof ShieldArcAbility)) continue;
        let a = u.rotation + ab.angleOffset, x = u.x + Angles.trnsx(a, ab.radius), y = u.y + Angles.trnsy(a, ab.radius);
        if(draw){
            if(ab.data <= 0) { k++; continue; }
            if(PLATE == null) PLATE = Core.atlas.find("synapse-bowhead-plate");
            let f = $Mathf.clamp(ab.data / ab.max);
            $Draw.z((u.isFlying() ? Layer.flyingUnit : u.type.groundLayer) + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01) + 0.003);
            $Draw.color(Tmp.c1.set($Color.white).lerp($Color.valueOf("8a8a96"), (1 - f) * 0.5));
            $Draw.rect(PLATE, x, y, PLATE.width * PLATE.scl(), PLATE.height * PLATE.scl(), a - 90);
            $Draw.color();
        }else{
            let was = s.d[k];
            if(was != null && was > 0 && ab.data <= 0){
                if(thera != null) thera.spawnPlates(u, x, y, 6);
                $Fx.blastExplosion.at(x, y); $Fx.breakProp.at(x, y, 0, $Color.valueOf("989aa4"));
                if(!$Vars.headless) Sounds.explosion.at(x, y, 1.3, 0.6);
            }else if(was != null && was <= 0 && ab.data > 0){
                $Fx.spawnShockwave.at(x, y, 30);
            }
            s.d[k] = ab.data;
        }
        k++;
    }
}

function hexHeal(u){
    let s = H[u.id] || (H[u.id] = {t: 0});
    if((s.t -= Time.delta) > 0) return;
    s.t = 5;
    for(let i = 0; i < u.mounts.length; i++){
        let m = u.mounts[i], b = m.bullet;
        if(b == null || !m.weapon.name.endsWith("hexabranch-sig") || !b.isAdded()) continue;
        let x = b.aimX, y = b.aimY;
        Units.nearby(u.team, x, y, 30, cons($c3(u)));
        $Vars.indexer.eachBlock(u.team, x, y, 30, boolf($f4), cons($f5));
    }
}

Waking.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t1();
});
Waking.run(Trigger.draw, () => {
    if(BH == null) return;
    $t2();
});
module.exports = {R: () => R, P: () => P};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] naval2: " + e); } }
function $b1(){
        let server = !$Vars.net.client();
        vis.of("naval2", $f6, $c7(server));
        if($Mathf.chance(0.005)){
            for(let id in R) if($Groups.unit.getByID(+id) == null) delete R[id];
            for(let id in P) if($Groups.unit.getByID(+id) == null) delete P[id];
            for(let id in H) if($Groups.unit.getByID(+id) == null) delete H[id];
        }
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){
            // v14.82: Bowhead armour is drawn by tankarmor.js (autoarmor overlays)
        $Draw.reset();
    }
function $c3(u){ return a => { if(a != u && a.damaged()){ a.heal(120 + a.maxHealth * 0.004); $Fx.healWaveDynamic.at(a.x, a.y, 6); } }; }
function $f4(t){ return (t.damaged()); }
function $f5(t){ return (t.heal(120 + t.maxHealth * 0.004)); }
function $f6(t){ return (t == LV || t == HX); }
function $c7(server){ return u => {
            if(u.dead) return;
            if(u.type == LV && server) ripple(u);
            // v14.82: Bowhead armour is drawn by tankarmor.js (autoarmor overlays)
            else if(u.type == HX && server) hexHeal(u);
        }; }
})();
