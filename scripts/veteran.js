const $Color = Color, $EventType = EventType, $Draw = Draw, $Lines = Lines, $Math = Math, $Vars = Vars, $Mathf = Mathf;
const vis = require("vis");    // v15.08 tools/visify.py
// v10.0: veterancy. Units that kill, learn. Every combat unit (yours and the enemy's) earns experience for each
// unit or building it destroys with its own weapons, weighted by how tough the victim was next to itself, and is
// promoted: Veteran -> Elite -> Legend. A rank is a status effect (content/statuses, gen_v109), so it is saved with
// the unit and synced in multiplayer:
//     Veteran  +8% damage, +8% toughness, +5% fire rate
//     Elite    +16% / +16% / +10%
//     Legend   +25% / +25% / +15%, and it repairs 0.4% of its health every second
// Ranked units wear gold chevrons above the hull; a promotion flashes a gold ring. Missiles and unarmed units never
// rank up. Setting: Synapse > "Veterancy" (on by default).
const NAMES = ["synapse-veteran", "synapse-elite", "synapse-legend"];
const NEED = [1.5, 5, 12];                     // experience for each rank
const GOLD = $Color.valueOf("ffd37f"), GOLD_D = $Color.valueOf("b87a2e");
let ranks = [];                              // StatusEffects
let xp = {};                                 // unit id -> experience (server)
let shown = {};                              // unit id -> rank (1..3), refreshed twice a second, for drawing
const FOREVER = 60 * 60 * 60 * 24 * 30;

function on(){ return Core.settings.getBool("synapse-veterancy", true); }

Events.on($EventType.ContentInitEvent, () => {
    NAMES.forEach($f5);
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in xp) delete xp[k]; for(let k in shown) delete shown[k]; });

function rankOf(u){
    for(let i = ranks.length - 1; i >= 0; i--) if(u.hasEffect(ranks[i])) return i + 1;
    return 0;
}

let promote = new Effect(70, cons(e => {
    let r = e.rotation;
    $Draw.color(GOLD, $Color.white, e.fin() * 0.4);
    $Lines.stroke(3 * e.fout());
    $Lines.circle(e.x, e.y, r * (0.6 + 1.2 * e.finpow()));
    $Draw.alpha(e.fout());
    for(let i = 0; i < 3; i++){
        let y = e.y + r * 0.6 + 6 + e.fin() * 14 + i * 5;
        $Lines.stroke(1.6 * e.fout());
        $Lines.line(e.x - 5, y - 3, e.x, y); $Lines.line(e.x, y, e.x + 5, y - 3);
    }
    Angles.randLenVectors(e.id, 10, r * (0.5 + e.finpow()), new Floatc2({get: $c6(e)}));
    $Draw.reset();
}));

function credit(killer, value){
    if(!on() || ranks.length < 3 || killer == null || killer.dead || !(killer instanceof Unit)) return;
    let t = killer.type;
    if(t instanceof MissileUnitType || t.weapons.isEmpty() || killer.spawnedByCore) return;
    let cur = rankOf(killer);
    if(cur >= 3) return;
    let have = xp[killer.id];
    if(have == null) have = cur > 0 ? NEED[cur - 1] : 0;
    have += value;
    xp[killer.id] = have;
    let next = cur;
    while(next < 3 && have >= NEED[next]) next++;
    if(next == cur) return;
    if(cur > 0) killer.unapply(ranks[cur - 1]);
    killer.apply(ranks[next - 1], FOREVER);
    promote.at(killer.x, killer.y, $Math.max(8, killer.hitSize));
    if(!$Vars.headless && killer.team == $Vars.player.team()) Sounds.uiUnlock.at(killer.x, killer.y, 1.2, 0.5);
}

Events.on($EventType.UnitBulletDestroyEvent, e => {
    return $t1(e);
});
try{
    Events.on($EventType.BuildingBulletDestroyEvent, e => {
        return $t2(e);
    });
}catch(e){}

let acc = 0;
Events.run(Trigger.update, () => {
    return $t3();
});

Events.run(Trigger.draw, () => {
    return $t4();
});

module.exports = {rankOf: rankOf, credit: credit, names: ["Veteran", "Elite", "Legend"]};
function $t1(e){ try{ return $b1(e); }catch(err){ Log.err("[Synapse] veteran: " + err); } }
function $b1(e){
        if($Vars.net.client() || e.unit == null || e.bullet == null) return;
        let v = e.unit, k = e.bullet.owner;
        if(v.type instanceof MissileUnitType || !(k instanceof Unit) || k.team == v.team) return;
        credit(k, $Mathf.clamp(v.maxHealth / $Math.max(1, k.maxHealth), 0.05, 3));
    }
function $t2(e){ try{ return $b2(e); }catch(err){} }
function $b2(e){
            if($Vars.net.client() || e.build == null || e.bullet == null) return;
            let k = e.bullet.owner;
            if(!(k instanceof Unit) || k.team == e.build.team) return;
            credit(k, $Mathf.clamp(e.build.maxHealth / $Math.max(1, k.maxHealth), 0.02, 1) * 0.5);
        }
function $t3(){ try{ return $b3(); }catch(err){ Log.err("[Synapse] veteran: " + err); } }
function $b3(){
        if(ranks.length < 3 || !$Vars.state.isPlaying() || (acc += Time.delta) < 30) return;
        let dt = acc; acc = 0;
        for(let k in shown) delete shown[k];
        vis.sick($c7(dt));
        if($Math.random() < 0.05){ for(let k in xp){ if(Groups.unit.getByID(+k) == null) delete xp[k]; } }
    }
function $t4(){ try{ return $b4(); }catch(err){ $Draw.reset(); } }
function $b4(){
        if(ranks.length < 3) return;
        $Draw.z(Layer.flyingUnit + 3);
        for(let k in shown){
            let u = Groups.unit.getByID(+k);
            if(u == null || u.dead) continue;
            let r = shown[k];
            let s = $Mathf.clamp(u.hitSize / 28, 0.7, 2.2), w = 3.4 * s, h = 1.9 * s, gap = 2.3 * s;
            let x = u.x, y = u.y + u.hitSize * 0.55 + 4 + s;
            for(let i = 0; i < r; i++){
                let yy = y + i * gap;
                $Lines.stroke(1.5 * s); $Draw.color(GOLD_D);
                $Lines.line(x - w, yy - h, x, yy); $Lines.line(x, yy, x + w, yy - h);
                $Lines.stroke(0.8 * s); $Draw.color(GOLD);
                $Lines.line(x - w, yy - h, x, yy); $Lines.line(x, yy, x + w, yy - h);
            }
        }
        $Draw.reset();
    }
function $f5(n){ let s = $Vars.content.statusEffect(n); if(s != null) ranks.push(s); }
function $c6(e){ return (x, y) => { Fill.square(e.x + x, e.y + y, 1.5 * e.fout() + 0.3, 45); }; }
function $c7(dt){ return u => {
            let r = rankOf(u);
            if(r == 0) return;
            shown[u.id] = r;
            if(r == 3 && !$Vars.net.client() && u.health < u.maxHealth) u.heal(u.maxHealth * 0.004 * dt / 60);
        }; }
