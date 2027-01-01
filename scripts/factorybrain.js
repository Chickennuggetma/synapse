// v13.0: enemy walking factories choose what to build with a neural net of their own.
// The net scores every design a walker may build from 14 numbers - what the enemy army around it looks like (how much
// of it flies, how tough and how armoured it is, how many there are, how many friends are near) and what the candidate
// is (flies / floats, tier, health, armour, speed, reach, firepower, can it hit aircraft) - and the walker builds the
// best-scoring one (one time in seven it tries something else, to keep learning). Every unit a walker makes is
// followed: what it destroys, weighed against its own size, is its score; when it dies, or after 90 seconds, the net is
// nudged toward that score for the situation it was chosen in. The weights live beside the unit brain
// (config/synapse/factory-brain.json), so what the factories learn carries over to every map and save.
const $Math = Math, $Time = Time, $EventType = EventType;
const NI = 14, NH = 10, LR = 0.03, EPS = 0.14;
let net = null, pending = {}, updates = 0, dirty = 0;
function file(){ return Core.settings.getDataDirectory().child("synapse").child("factory-brain.json"); }
function fresh(){
    let w1 = [], b1 = [], w2 = [];
    for(let h = 0; h < NH; h++){ let r = []; for(let i = 0; i < NI; i++) r.push(($Math.random() * 2 - 1) * 0.4); w1.push(r); b1.push(0); w2.push(($Math.random() * 2 - 1) * 0.4); }
    return {w1: w1, b1: b1, w2: w2, b2: 0, updates: 0};
}
function load(){
    try{ let f = file(); if(f.exists()){ let n = JSON.parse(f.readString()); if(n.w1 && n.w1.length == NH && n.w1[0].length == NI){ net = n; return; } } }catch(e){}
    net = fresh();
}
function save(){ $t1(); }
function forward(x){
    let h = [], y = net.b2;
    for(let j = 0; j < NH; j++){ let s = net.b1[j]; for(let i = 0; i < NI; i++) s += net.w1[j][i] * x[i]; s = $Math.tanh(s); h.push(s); y += net.w2[j] * s; }
    return {y: y, h: h};
}
function train(x, target){
    let f = forward(x), err = f.y - target;
    for(let j = 0; j < NH; j++){
        let g = err * net.w2[j] * (1 - f.h[j] * f.h[j]);
        net.w2[j] -= LR * err * f.h[j];
        for(let i = 0; i < NI; i++) net.w1[j][i] -= LR * g * x[i];
        net.b1[j] -= LR * g;
    }
    net.b2 -= LR * err;
    net.updates = (net.updates || 0) + 1; updates++;
    if(++dirty >= 12) save();
}
function scene(u){
    let n = 0, air = 0, hp = 0, arm = 0, mine = 0, R = 1400;
    Units.nearbyEnemies(u.team, u.x - R, u.y - R, R * 2, R * 2, cons(o => { if(o.dead || o.type instanceof MissileUnitType) return; n++; if(o.isFlying()) air++; hp += $Math.log($Math.max(10, o.maxHealth)) / $Math.LN10; arm += o.armor; }));
    Units.nearby(u.team, u.x - 500, u.y - 500, 1000, 1000, cons(o => { mine++; }));
    return [n > 0 ? air / n : 0.3, n > 0 ? hp / n / 7 : 0.4, n > 0 ? $Math.min(1.5, arm / n / 66) : 0.2, $Math.min(1.5, n / 30), $Math.min(1.5, mine / 30)];
}
function cand(t, tier){
    return [t.flying ? 1 : 0, t.naval ? 1 : 0, tier / 10, $Math.log($Math.max(10, t.health)) / $Math.LN10 / 7, $Math.min(1.5, t.armor / 100), $Math.min(1.5, t.speed / 3),
            $Math.min(1.5, t.maxRange / 800), $Math.min(1.5, $Math.log(1 + $Math.max(0, t.dpsEstimate)) / 11), t.targetAir && t.weapons.size > 0 ? 1 : 0];
}
function choose(u, list){
    if(net == null) load();
    if(list.length == 0) return null;
    let sc = scene(u), best = null, bestY = -1e9, bestX = null;
    if($Math.random() < EPS){ best = list[$Math.floor($Math.random() * list.length)]; bestX = sc.concat(cand(best.type, best.tier)); }
    else for(let i = 0; i < list.length; i++){
        let e = list[i];
        if(e.type.naval && !(u.floorOn() != null && u.floorOn().isLiquid)) continue;
        let x = sc.concat(cand(e.type, e.tier)), y = forward(x).y + $Math.random() * 0.02;
        if(y > bestY){ bestY = y; best = e; bestX = x; }
    }
    if(best == null){ best = list[0]; bestX = sc.concat(cand(best.type, best.tier)); }
    choices[u.id] = bestX;
    return best;
}
let choices = {};
function born(walker, nu){
    let x = choices[walker.id];
    if(x != null) pending[nu.id] = {x: x, t: $Time.time, score: 0};
}
function settle(id){
    let p = pending[id]; if(p == null) return;
    delete pending[id];
    train(p.x, $Math.min(3, p.score) / 1.5 - 1);            // nothing destroyed = -1, three times its own weight = +1
}
Events.on($EventType.UnitBulletDestroyEvent, e => {
    return $t2(e);
});
try{ Events.on($EventType.BuildingBulletDestroyEvent, e => { $t3(e); }); }catch(e){}
Events.on($EventType.UnitDestroyEvent, e => { $t4(e); });
Events.on($EventType.WorldLoadEvent, () => { for(let k in pending) delete pending[k]; for(let k in choices) delete choices[k]; });
let acc = 0;
Events.run(Trigger.update, () => {
    if((acc += $Time.delta) < 120) return;
    acc = 0;
    $t5();
});
module.exports = {choose: choose, born: born, net: () => { if(net == null) load(); return net; }, pending: pending, save: save, stats: () => "factory brain: " + ((net || {}).updates || 0) + " updates, following " + Object.keys(pending).length};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ file().parent().mkdirs(); file().writeString(JSON.stringify(net)); dirty = 0; }
function $t2(e){ try{ return $b2(e); }catch(err){} }
function $b2(e){
        if(Vars.net.client() || e.bullet == null || e.unit == null) return;
        let k = e.bullet.owner;
        if(k instanceof Unit && pending[k.id] != null) pending[k.id].score += Mathf.clamp(e.unit.maxHealth / $Math.max(1, k.maxHealth), 0.05, 3);
    }
function $t3(e){ try{ $b3(e); }catch(err){} }
function $b3(e){ let k = e.bullet == null ? null : e.bullet.owner; if(k instanceof Unit && pending[k.id] != null) pending[k.id].score += 0.15; }
function $t4(e){ try{ $b4(e); }catch(err){} }
function $b4(e){ if(e.unit != null) settle(e.unit.id); }
function $t5(){ try{ $b5(); }catch(e){} }
function $b5(){ for(let k in pending){ if($Time.time - pending[k].t > 5400) settle(k); } }
