const $Log = Log, $EventType = EventType, $Vars = Vars, $Math = Math, $Mathf = Mathf, $Time = Time;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.0: the "Guard" stance. Units on Guard follow the nearest player of their team, keep a formation round them,
// step in between them and danger, and fight at their side. Which threat to take on is decided by a small neural net
// that learns, over every game, what keeps players alive:
//
//   inputs per threat (12): its distance to the player and to this guard, its range, firepower, toughness and armour,
//   whether it is in reach of the player, whether it is shooting, whether it flies, whether this guard can hit it, how
//   many guards are already on it, and how hurt the player is.
//   choice: every guard scores the threats within 55 blocks of its player and takes the best (one time in ten it
//   tries another, to keep learning); spreading out is learned through the "already on it" input.
//   reward: +1 when the chosen threat dies, -1 scaled by the share of the player's health lost while the guard was
//   on it, a little less for every second the threat survives. The weights are saved next to the unit brain
//   (config/synapse/guard-brain.json) and carry over to every map and save.
//
// Movement: with nothing to fight, guards hold a ring round the player (more of them in front, where the player is
// heading or aiming). When a threat is chosen they attack it, but never go more than 34 blocks from the player; if
// the player drops under 40% health the whole ring pulls in tight and puts itself between the player and the
// nearest threat. Works for every armed unit on a player's side; incompatible with Hold Position, Patrol, Pursue,
// Ram and Assault.
let GUARD = null, assault = null;
try{ assault = require("assault").stance(); }catch(e){}
try{
    GUARD = new UnitStance("guard", "defense", null);
    [UnitStance.holdPosition, UnitStance.patrol, UnitStance.pursueTarget, UnitStance.ram, assault].forEach(s => {
        if(s == null) return;
        GUARD.incompatibleStances.add(s); s.incompatibleStances.add(GUARD);
    });
}catch(e){ $Log.err("[Synapse] guard stance: " + e); }

Events.on($EventType.ContentInitEvent, () => {
    if(GUARD == null) return;
    $t1();
    let n = 0;
    $Vars.content.units().each(cons(t => {
        if(t.stances == null || t.stances.isEmpty() || t.stances.contains(GUARD)) return;
        if(t.weapons.isEmpty()) return;
        t.stances.add(GUARD); n++;
    }));
    $Log.info("[Synapse] Guard stance on " + n + " unit types");
});

// ------------------------------------------------------------------ the guard net
const NI = 12, NH = 10, LR = 0.04, EPS = 0.1, SCAN = 440, LEASH = 272;
let net = null, dirty = 0;
function file(){ return Core.settings.getDataDirectory().child("synapse").child("guard-brain.json"); }
function fresh(){
    let w1 = [], b1 = [], w2 = [];
    for(let h = 0; h < NH; h++){ let r = []; for(let i = 0; i < NI; i++) r.push(($Math.random() * 2 - 1) * 0.4); w1.push(r); b1.push(0); w2.push(($Math.random() * 2 - 1) * 0.4); }
    // a sensible start: close to the player, in reach of the player and shooting matter most
    w1[0][0] = -1.2; w1[0][6] = 1.0; w1[0][7] = 0.8; w2[0] = 0.9;
    return {w1: w1, b1: b1, w2: w2, b2: 0, updates: 0};
}
function load(){
    try{ let f = file(); if(f.exists()){ let n = JSON.parse(f.readString()); if(n.w1 && n.w1.length == NH && n.w1[0].length == NI){ net = n; return; } } }catch(e){}
    net = fresh();
}
function save(){ $t2(); }
function forward(x){
    let h = [], y = net.b2;
    for(let j = 0; j < NH; j++){ let s = net.b1[j]; for(let i = 0; i < NI; i++) s += net.w1[j][i] * x[i]; s = $Math.tanh(s); h.push(s); y += net.w2[j] * s; }
    return {y: y, h: h};
}
function train(x, target){
    if(net == null) load();
    let f = forward(x), err = f.y - target;
    for(let j = 0; j < NH; j++){
        let g = err * net.w2[j] * (1 - f.h[j] * f.h[j]);
        net.w2[j] -= LR * err * f.h[j];
        for(let i = 0; i < NI; i++) net.w1[j][i] -= LR * g * x[i];
        net.b1[j] -= LR * g;
    }
    net.b2 -= LR * err;
    net.updates = (net.updates || 0) + 1;
    if(++dirty >= 20) save();
}
function feats(g, p, e, hurt, on){
    let dps = e instanceof Unit ? e.type.dpsEstimate : 0, rng = e instanceof Unit ? e.type.maxRange : (e.block != null && e.block instanceof Turret ? e.block.range : 0);
    let hp = e instanceof Unit ? e.maxHealth : e.maxHealth, arm = e instanceof Unit ? e.armor : (e.block != null ? e.block.armor : 0);
    let dp = $Mathf.dst(e.x, e.y, p.x, p.y);
    return [dp / SCAN, $Mathf.dst(e.x, e.y, g.x, g.y) / SCAN, $Math.min(1.5, rng / 600), $Math.min(1.5, $Math.log(1 + $Math.max(0, dps)) / 10),
            $Math.log($Math.max(10, hp)) / $Math.LN10 / 7, $Math.min(1.5, arm / 60), dp < rng + p.hitSize ? 1 : 0,
            e instanceof Unit && e.isShooting ? 1 : (e.block != null && e.block instanceof Turret ? 1 : 0),
            e instanceof Unit && e.isFlying() ? 1 : 0, g.checkTarget(e instanceof Unit && e.isFlying(), !(e instanceof Unit) || e.isGrounded()) ? 1 : 0,
            $Math.min(1.5, (on[e.id] || 0) / 4), hurt];
}

// ------------------------------------------------------------------ guarding
let extra = [];
let jobs = {};          // guard id -> {x: features, t: target, since, hp: player health share at the start}
function settle(id, r){
    let j = jobs[id]; if(j == null) return;
    delete jobs[id];
    train(j.x, $Mathf.clamp(r, -1, 1));
}
function wardOf(u){
    let best = null, bd = 1e12;
    Groups.player.each(cons(p => {
        if(p.team() != u.team || p.unit() == null || p.unit().dead) return;
        let d = u.dst2(p.unit()); if(d < bd){ bd = d; best = p.unit(); }
    }));
    for(let i = 0; i < extra.length; i++){                 // test harnesses (Dev.mod.guard.extra.push(unit))
        let w = extra[i];
        if(w == null || w.dead || w.team != u.team) continue;
        let d = u.dst2(w); if(d < bd){ bd = d; best = w; }
    }
    return best;
}
function threats(p){
    let out = [];
    Units.nearbyEnemies(p.team, p.x - SCAN, p.y - SCAN, SCAN * 2, SCAN * 2, cons($c5(p, out)));
    if(out.length < 6) $Vars.indexer.allBuildings(p.x, p.y, SCAN * 0.7, cons($c6(p, out)));
    return out;
}
let tmp = new Vec2(), acc = 0, slot = 0, dbg = {ticks: 0, guards: 0, wards: 0};
Events.on($EventType.UnitDestroyEvent, e => {
    return $t3(e);
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in jobs) delete jobs[k]; if(dirty > 0) save(); });

Events.run(Trigger.update, () => {
    if(GUARD == null || !$Vars.state.isPlaying() || $Vars.net.client() || (acc += $Time.delta) < 15) return;
    let dt = acc; acc = 0;
    $t4();
});

module.exports = {extra: extra, dbg: dbg, wardOf: wardOf, stance: () => GUARD, jobs: jobs, net: () => { if(net == null) load(); return net; }, save: save,
                  stats: () => "guard brain: " + ((net || {}).updates || 0) + " updates, " + Object.keys(jobs).length + " guards engaged"};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ GUARD.incompatibleStances.each(cons($f7)); }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){ file().parent().mkdirs(); file().writeString(JSON.stringify(net)); dirty = 0; }
function $t3(e){ try{ return $b3(e); }catch(err){} }
function $b3(e){ if(e.unit == null) return; for(let k in jobs){ if(jobs[k].t == e.unit) settle(k, 1); } delete jobs[e.unit.id]; }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] guard: " + e); } }
function $b4(){
        dbg.ticks++;
        if(net == null) load();
        let groups = {};                   // ward id -> {p, list}
        vis.all($c8(groups));
        for(let key in groups){
            let p = groups[key].p, list = groups[key].list;
            dbg.wards++;
            list.sort($f9);
            let hurt = 1 - p.health / p.maxHealth, low = hurt > 0.6;
            let ts = threats(p), on = {};
            for(let i = 0; i < list.length; i++){ let j = jobs[list[i].id]; if(j != null && j.t != null) on[j.t.id] = (on[j.t.id] || 0) + 1; }
            // where the ring faces: where the player is going, or aiming
            let face = p.vel.len() > 0.3 ? p.vel.angle() : (p.isShooting ? Angles.angle(p.x, p.y, p.aimX, p.aimY) : p.rotation);
            let near = null, nd = 1e12;
            for(let i = 0; i < ts.length; i++){ let d = p.dst2(ts[i]); if(d < nd){ nd = d; near = ts[i]; } }
            if(low && near != null) face = Angles.angle(p.x, p.y, near.x, near.y);
            let rad = p.hitSize / 2 + 26;
            for(let i = 0; i < list.length; i++){
                let g = list[i], ai = g.controller();
                // ---- the threat
                let j = jobs[g.id];
                if(j != null){
                    let gone = j.t == null || !j.t.isValid() || (j.t instanceof Healthc && j.t.dead) || !j.t.within(p, SCAN * 1.2);
                    let lost = $Math.max(0, j.hp - p.health / p.maxHealth);
                    if(gone) settle(g.id, j.t != null && j.t.isValid() && !(j.t instanceof Healthc && j.t.dead) ? -0.2 - lost * 3 : 0.2 - lost * 3);
                    else if($Time.time - j.since > 480){ settle(g.id, -0.1 - lost * 3); j = null; }
                    else if(lost > 0.1){ train(j.x, -lost * 3); j.hp = p.health / p.maxHealth; }
                }
                j = jobs[g.id];
                if(j == null && ts.length > 0){
                    let best = null, by = -1e9, bx = null;
                    if($Math.random() < EPS){ best = ts[$Math.floor($Math.random() * ts.length)]; bx = feats(g, p, best, hurt, on); }
                    else for(let k = 0; k < ts.length; k++){
                        let x = feats(g, p, ts[k], hurt, on);
                        if(x[9] == 0) continue;
                        let y = forward(x).y;
                        if(y > by){ by = y; best = ts[k]; bx = x; }
                    }
                    if(best != null){ jobs[g.id] = j = {x: bx, t: best, since: $Time.time, hp: p.health / p.maxHealth}; on[best.id] = (on[best.id] || 0) + 1; }
                }
                // ---- where to be
                let n = list.length, k = i - (n - 1) / 2;
                let ang = face + k * $Math.min(48, 300 / $Math.max(1, n)) * (low ? 0.6 : 1);
                let r = rad + g.hitSize * 0.8 + (low ? 0 : 10 + $Math.floor(i / 8) * (g.hitSize + 12));
                tmp.trns(ang, r).add(p.x, p.y);
                let target = j != null ? j.t : null;
                if(target != null && !low && g.within(p, LEASH) && target.within(p, LEASH + g.type.maxRange)){
                    ai.commandTarget(target);
                }else{
                    ai.commandPosition(tmp);          // its guns still fire at whatever comes in reach on the way
                }
            }
        }
        for(let k in jobs){ let u = Groups.unit.getByID(+k); if(u == null || u.dead) delete jobs[k]; }
    }
function $c5(p, out){ return e => {
        if(!e.dead && e.within(p, SCAN) && !(e.type instanceof MissileUnitType) && out.length < 40) out.push(e);
    }; }
function $c6(p, out){ return b => { if(b.team != p.team && b.team != Team.derelict && !b.dead && b.block instanceof Turret && out.length < 46) out.push(b); }; }
function $f7(s){ GUARD.incompatibleStanceBits.set(s.id); s.incompatibleStanceBits.set(GUARD.id); }
function $c8(groups){ return u => {
            let ai = u.controller();
            if(u.dead || !(ai instanceof CommandAI) || !ai.hasStance(GUARD)) return;
            dbg.guards++;
            let p = wardOf(u);
            if(p == null){ settle(u.id, 0); return; }
            let gr = groups[p.id]; if(gr == null) gr = groups[p.id] = {p: p, list: []}; gr.list.push(u);
        }; }
function $f9(a, b){ return (a.id - b.id); }
