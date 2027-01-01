const $Units = Units, $Time = Time, $Groups = Groups, $Math = Math, $Vars = Vars, $Angles = Angles, $Fx = Fx, $Mathf = Mathf, $Draw = Draw, $Lines = Lines, $Fill = Fill;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.72: the Mono line's tiers 6-10 as support craft (their guns were taken away by tools/gen_v185.py).
//  * Dodeca: calls an orbital healing beam down on the most damaged ally within 560 (itself included); it follows the
//    ally for 2.5 s and heals everything friendly under it. It never hurts enemies.
//  * Myriad: builds and keeps up to 4 Polies and 6 Flares.
//  * Chiliagon: builds and keeps 17 Flares, 2 Megas and a Scepter, and heals with a giant beam from its bow to the most
//    damaged ally within 900 (allies along the beam are healed too). Its ally shields are in hyperfield.js.
//  * Apeiron: three orb units (synapse-apeiron-orb, five point-defence guns each) circle it, linked in a triangle; every
//    0.75 s each orb arcs lightning through up to 7 nearby units - enemies are shocked and hurt, allies healed. A lost
//    orb comes back after 15 s.
(function(){
const HEAL = Color.valueOf("84f491"), PALE = Color.valueOf("e4ffe8");
let KIT = null; try{ KIT = require("kit"); }catch(e){}
let MOTES = null; try{ MOTES = require("motes"); }catch(e){ Log.err("[Synapse] monoline: motes " + e); }   // v14.85: anchored broods
const SKY = new Vec2(-90, 260);      // orbital beams come down from up-left (as the Orbital line's)
let T = {};
Events.on(EventType.ContentInitEvent, () => {
    ["dodeca", "myriad", "chiliagon", "apeiron", "apeiron-orb"].forEach($f5);
    let o = T["apeiron-orb"];
    if(o != null){
        o.controller = func($f6);
        o.aiController = prov($f7);
    }
});

let D = {}, C = {}, K = {}, A = {};
// v14.97: brood drones die off a while after the unit that made them. MOM[child id] = mother id (-1 = no mother:
// placed by a map / summoner, never expires); drones from tick fabricators and brood missiles are adopted by the
// nearest mote-line mother of their team. A drone whose mother is gone withers after 6-14 s.
let MOM = {}, WITHER = {}, adoptT = 0;
const DRONE = {}, MOTHER = {};
["sporeling", "leechling", "blowfly", "plaguegrub", "pox", "hirudo"].forEach(n => DRONE["synapse-" + n] = true);
["miasma", "pall", "blight", "pestis", "plague", "contagion", "pandemic", "pox", "hirudo"].forEach(n => MOTHER["synapse-" + n] = true);
function adopt(k){
    let best = null, bd = 1e12, r = k.type.name == "synapse-blowfly" ? 900 : 420;
    $Units.nearby(k.team, k.x, k.y, r, cons(m => {
        if(m.dead || m == k || !MOTHER[m.type.name] || m.type == k.type) return;
        let d = m.dst2(k); if(d < bd){ bd = d; best = m; }
    }));
    return best == null ? -1 : best.id;
}
function broodLife(server){
    adoptT += $Time.delta;
    let scan = adoptT >= 30; if(scan) adoptT = 0;
    if(!scan) return;
    let live = {};
    $Groups.unit.each(cons($c8(live, server)));
    for(let id in MOM) if(!live[id]) { delete MOM[id]; delete WITHER[id]; }
}
Events.on(EventType.WorldLoadEvent, () => {
    D = {}; C = {}; K = {}; A = {}; MOM = {}; WITHER = {};
    // orbs from a save have no parent here: clear them, the Apeirons call new ones
    $Time.run(2, $f9);
});

function heal(a, amt){ if(a != null && !a.dead && a.damaged()) a.heal(amt); }
function mostDamaged(team, x, y, r, skip, byFraction){
    let best = null, bv = 0;
    $Units.nearby(team, x, y, r, cons(a => {
        if(a.dead || a == skip || !a.damaged() || (T["apeiron-orb"] != null && a.type == T["apeiron-orb"])) return;
        let v = byFraction ? 1 - a.health / a.maxHealth : a.maxHealth - a.health;
        if(v > bv){ bv = v; best = a; }
    }));
    return best;
}

// ---- production
const BUILD = {
    "synapse-myriad": [["poly", 4, 600], ["flare", 6, 240]],
    "synapse-chiliagon": [["flare", 17, 120], ["mega", 2, 900], ["scepter", 1, 2400]],
    // v14.74
    "synapse-apeiron": [["zenith", 12, 150], ["reign", 2, 1500], ["scepter", 1, 1500], ["synapse-dominion", 1, 1800],
        ["crawler", 12, 90], ["arkyid", 2, 1500]],
    "synapse-cachalot": [["flare", 2, 300], ["zenith", 1, 900]],
    // v14.80: the top tanks build too
    "synapse-titanus": [["synapse-pike", 4, 300], ["synapse-halberd", 3, 480], ["synapse-ironclad", 2, 900], ["synapse-juggernaut", 1, 1800]],
    "synapse-armageddon": [["synapse-kestrel", 4, 300], ["synapse-harrier", 2, 900]],
    // v14.81
    "synapse-roc": [["synapse-kestrel", 6, 240]],
    "synapse-simurgh": [["synapse-peregrine", 2, 1800]],
    // v14.83: the mote line's crawlers
    "synapse-miasma": [["synapse-sporeling", 4, 300]],
    "synapse-pall": [["synapse-sporeling", 2, 360]],
    "synapse-blight": [["synapse-sporeling", 12, 100], ["synapse-leechling", 2, 900]],
    // v14.85: [type, max, every, batch] - Pestis hatches 6 sporelings / 3 leechlings at once
    "synapse-pestis": [["synapse-sporeling", 24, 150, 6], ["synapse-leechling", 6, 1000, 3]],
    // v14.86 plague tier: ticks (sporelings), blowflies by the swarm, leechers, Murrain, Pox, Hirudo
    "synapse-contagion": [["synapse-sporeling", 24, 120, 4], ["synapse-blowfly", 40, 60, 8], ["synapse-leechling", 6, 500, 2], ["synapse-plaguegrub", 1, 2400]],
    "synapse-pandemic": [["synapse-sporeling", 30, 100, 6], ["synapse-blowfly", 60, 50, 10], ["synapse-leechling", 8, 400, 3], ["synapse-plaguegrub", 2, 2000], ["synapse-pox", 2, 1800], ["synapse-hirudo", 2, 1800]],
    "synapse-pox": [["synapse-blowfly", 16, 100, 4], ["synapse-sporeling", 10, 140, 2]],
    "synapse-hirudo": [["synapse-leechling", 4, 360, 2]]
};
function groundSpot(x, y){
    for(let r = 0; r < 12; r++){
        for(let k = 0; k < 8 * $Math.max(1, r); k++){
            let a = k * 360 / (8 * $Math.max(1, r)), t = $Vars.world.tileWorld(x + $Angles.trnsx(a, r * 8), y + $Angles.trnsy(a, r * 8));
            if(t != null && !t.solid() && !t.floor().isDeep() && !t.floor().solid) return t;
        }
    }
    return null;
}
function produce(u){
    let list = BUILD[u.type.name]; if(list == null) return;
    let s = K[u.id] || (K[u.id] = {kids: {}, cd: {}});
    // v14.85: an anchored Blight / Pestis builds 2.5x faster and keeps 1.5x as many
    let anch = MOTES != null && MOTES.anchored(u), rate = anch ? 2.5 : 1, cap = anch ? 1.5 : 1;
    for(let i = 0; i < list.length; i++){
        let n = list[i][0], max = $Math.round(list[i][1] * cap), every = list[i][2], batch = list[i][3] || 1;
        let ids = (s.kids[n] || []).filter($c10(u));
        s.kids[n] = ids;
        if(ids.length >= max){ s.cd[n] = $Math.min(s.cd[n] == null ? every : s.cd[n], every); continue; }
        if((s.cd[n] = (s.cd[n] == null ? every * 0.3 : s.cd[n]) - $Time.delta * rate) > 0) continue;
        s.cd[n] = every;
        let t = $Vars.content.unit(n); if(t == null) continue;
        let made = 0;
        for(let b = 0; b < batch && ids.length < max; b++){
            if(!$Units.canCreate(u.team, t)) break;
            let a = u.rotation + 180 + (batch > 1 ? (b - (batch - 1) / 2) * 24 : 0);
            let x = u.x + $Angles.trnsx(a, u.hitSize * 0.3), y = u.y + $Angles.trnsy(a, u.hitSize * 0.3);
            if(!t.flying){ let tl = groundSpot(x, y); if(tl == null) continue; x = tl.worldx(); y = tl.worldy(); }
            let k = t.spawn(u.team, x, y);
            k.rotation = a;
            ids.push(k.id); made++; MOM[k.id] = u.id;
            $Fx.spawnShockwave.at(x, y, t.hitSize * 1.5);
            $Fx.spawn.at(x, y);
        }
        if(made > 0 && !$Vars.headless && (n.endsWith("sporeling") || n.endsWith("leechling"))){ $t2(u); }   // v14.84 brood birth
    }
}

// ---- Apeiron orbs
const GUARD = {};     // ally id -> {by: Apeiron id, t}
function orbs(u){
    let ot = T["apeiron-orb"]; if(ot == null) return;
    let s = A[u.id] || (A[u.id] = {o: [null, null, null], cd: [0, 30, 60], zap: [0, 15, 30]});
    // v14.74: the orbs surround the Apeiron's strongest ally within 1000 (re-chosen every 2 s), else the Apeiron
    let server = !$Vars.net.client();
    if((s.re = (s.re || 0) - $Time.delta) <= 0){
        s.re = 120; let best = null, bv = 0;
        $Units.nearby(u.team, u.x, u.y, 1000, cons(a => {
            if(a == u || a.dead || a.type == ot || a.type instanceof MissileUnitType || a.type == u.type) return;
            // v14.79: an ally another Apeiron's orbs already guard is left to it (several Apeirons used to stack
            // all their orbs on the same unit)
            let g = GUARD[a.id]; if(g != null && g.by != u.id && $Time.time - g.t < 300) return;
            let v = a.maxHealth * (a.damaged() ? 1.5 : 1);
            if(v > bv){ bv = v; best = a; }
        }));
        s.ally = best == null ? -1 : best.id;
        if(best != null) GUARD[best.id] = {by: u.id, t: $Time.time};
    }
    let host = s.ally >= 0 ? $Groups.unit.getByID(s.ally) : null;
    if(host == null || host.dead || !host.within(u, 1300)){ host = u; }
    let R = host == u ? u.hitSize * 0.62 : $Math.max(80, host.hitSize * 0.75 + 50);
    s.hx = s.hx == null ? host.x : $Mathf.lerpDelta(s.hx, host.x, 0.25); s.hy = s.hy == null ? host.y : $Mathf.lerpDelta(s.hy, host.y, 0.25);
    for(let k = 0; k < 3; k++){
        let o = s.o[k] == null ? null : $Groups.unit.getByID(s.o[k]);
        if(o != null && (o.dead || o.type != ot)) o = null;
        if(o == null){
            if(s.o[k] != null){ s.o[k] = null; s.cd[k] = 900; }
            if(!server || (s.cd[k] -= $Time.delta) > 0) continue;
            o = ot.spawn(u.team, u.x, u.y); s.o[k] = o.id; o.rotation = 0;
            $Fx.spawnShockwave.at(u.x, u.y, 60);
        }
        let a = $Time.time * 0.6 + k * 120 + u.id * 31;
        let tx = s.hx + $Angles.trnsx(a, R), ty = s.hy + $Angles.trnsy(a, R);
        // glide to the new host rather than jump
        if(o.dst(tx, ty) > 40) o.set($Mathf.lerpDelta(o.x, tx, 0.12), $Mathf.lerpDelta(o.y, ty, 0.12)); else o.set(tx, ty);
        o.vel.setZero(); o.rotation = a;
        if(o.team != u.team) o.team = u.team;
        if(!server || (s.zap[k] -= $Time.delta) > 0) continue;
        s.zap[k] = 45;
        zap(o, u);
    }
}
function zap(o, owner){
    let seen = {}, cur = o, team = o.team;
    seen[o.id] = 1; seen[owner.id] = 1;
    for(let j = 0; j < 7; j++){
        let best = null, bd = 300 * 300;
        $Units.nearby(cur.x - 300, cur.y - 300, 600, 600, cons(e => {
            if(seen[e.id] || e.dead || (T["apeiron-orb"] != null && e.type == T["apeiron-orb"])) return;
            let ally = e.team == team;
            if(ally ? !e.damaged() : !e.hittable()) return;
            let d = e.dst2(cur); if(d < bd){ bd = d; best = e; }
        }));
        if(best == null) break;
        seen[best.id] = 1;
        let ally = best.team == team;
        $Fx.chainLightning.at(cur.x, cur.y, 0, ally ? HEAL : team.color, best);
        if(ally){ heal(best, 9000); $Fx.healWaveDynamic.at(best.x, best.y, best.hitSize * 0.5); }
        else { best.damage(14000); best.apply(StatusEffects.shocked, 60); $Fx.hitLaserBlast.at(best.x, best.y, team.color); }
        cur = best;
    }
    if(cur != o && !$Vars.headless) Sounds.shootArc.at(o.x, o.y, 1.2, 0.5);
}

// ---- update
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t3();
});

// ---- draw
function column(x, y, w, a){
    $Draw.color(HEAL, a * 0.55); $Lines.stroke(w * 1.6); $Lines.line(x + SKY.x, y + SKY.y, x, y);
    $Draw.color(HEAL, a); $Lines.stroke(w); $Lines.line(x + SKY.x, y + SKY.y, x, y);
    $Draw.color(PALE, a); $Lines.stroke(w * 0.4); $Lines.line(x + SKY.x, y + SKY.y, x, y);
    $Fill.circle(x, y, w * 0.9);
    $Draw.color(HEAL, a * 0.5); $Lines.stroke(2); $Lines.circle(x, y, w * 1.6 + $Mathf.absin($Time.time, 3, 4));
    Drawf.light(x, y, w * 6, HEAL, 0.7 * a);
}
Events.run(Trigger.draw, () => {
    $t4();
});
module.exports = {D: () => D, C: () => C, K: () => K, A: () => A, mom: () => MOM, wither: () => WITHER};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ let o = T["apeiron-orb"]; if(o != null && !$Vars.net.client()) $Groups.unit.each(cons($c11(o))); }
function $t2(u){ try{ $b2(u); }catch(e){} }
function $b2(u){ KIT.sound("spore-pod").at(u.x, u.y, $Mathf.random(1.2, 1.5), 0.5); }
function $t3(){ try{ $b3(); }catch(e){ Log.err("[Synapse] monoline: " + e); } }
function $b3(){
        let server = !$Vars.net.client(), seen = {};
        vis.of("monoline", $f12, $c13(seen, server));
        broodLife(server);
        for(let id in D) if(!seen[id]) delete D[id];
        for(let id in C) if(!seen[id]) delete C[id];
        for(let id in A) if(!seen[id]){
            A[id].o.forEach($f14);
            delete A[id];
        }
        if($Mathf.chance(0.005)) for(let id in K) if($Groups.unit.getByID(+id) == null) delete K[id];
    }
function $t4(){ try{ $b4(); }catch(e){ $Draw.reset(); } }
function $b4(){
        $Draw.z(Layer.flyingUnit + 0.4);
        for(let id in D){
            let b = D[id].b; if(b == null) continue;
            if(b.t < 40){
                $Draw.color(HEAL, 0.7); $Lines.stroke(2);
                $Lines.circle(b.x, b.y, 50 * (1 - b.t / 40) + 10);
                $Lines.poly(b.x, b.y, 4, 14, $Time.time * 2);
            }else column(b.x, b.y, 18 + $Mathf.absin($Time.time, 2, 4), $Math.min(1, (190 - b.t) / 20, (b.t - 40) / 8));
        }
        for(let id in C){
            let s = C[id]; if(s.id < 0) continue;
            let u = $Groups.unit.getByID(+id), a = $Groups.unit.getByID(s.id); if(u == null || a == null) continue;
            let bx = u.x + $Angles.trnsx(u.rotation, u.hitSize * 0.35), by = u.y + $Angles.trnsy(u.rotation, u.hitSize * 0.35);
            let w = 26 + $Mathf.absin($Time.time, 4, 6);
            $Draw.color(HEAL, 0.35); $Lines.stroke(w * 1.7); $Lines.line(bx, by, a.x, a.y);
            $Draw.color(HEAL, 0.85); $Lines.stroke(w); $Lines.line(bx, by, a.x, a.y);
            $Draw.color(PALE); $Lines.stroke(w * 0.35); $Lines.line(bx, by, a.x, a.y);
            $Fill.circle(bx, by, w * 0.7); $Fill.circle(a.x, a.y, w * 0.6);
            $Draw.color(HEAL, 0.6); $Lines.stroke(3); $Lines.circle(a.x, a.y, a.hitSize * 0.6 + $Mathf.absin($Time.time, 3, 6));
            Drawf.light(bx, by, a.x, a.y, w * 2.5, HEAL, 0.8);
        }
        // v14.75: the orbs project laser beams to each other - a triangle of light around the ally they guard
        let lr = Core.atlas.find("laser"), le = Core.atlas.find("laser-end");
        for(let id in A){
            let os = A[id].o.map($f15).filter($f16);
            if(os.length < 2) continue;
            let pulse = $Mathf.absin($Time.time, 5, 1);
            $Draw.z(Layer.flyingUnit + 1.1);
            if(os.length == 3){ $Draw.color(HEAL, 0.07 + 0.04 * pulse); $Fill.tri(os[0].x, os[0].y, os[1].x, os[1].y, os[2].x, os[2].y); }
            for(let i = 0; i < os.length; i++){
                let p = os[i], q = os[(i + 1) % os.length];
                if(os.length == 2 && i == 1) break;
                $Draw.color(HEAL, 0.9); Drawf.laser(lr, le, p.x, p.y, q.x, q.y, 0.55 + 0.15 * pulse);
                $Draw.color(PALE); Drawf.laser(lr, le, p.x, p.y, q.x, q.y, 0.22);
                Drawf.light(p.x, p.y, q.x, q.y, 22, HEAL, 0.7);
            }
            $Draw.color(HEAL);
            os.forEach($c17(pulse));
        }
        $Draw.reset();
    }
function $f5(n){ return (T[n] = $Vars.content.unit("synapse-" + n)); }
function $f6(u){ return (new AIController()); }
function $f7(){ return (new AIController()); }
function $c8(live, server){ return k => {
        if(k.dead || !DRONE[k.type.name]) return;
        live[k.id] = 1;
        if(MOM[k.id] == null) MOM[k.id] = adopt(k);
        let mid = MOM[k.id]; if(mid < 0) return;
        let m = $Groups.unit.getByID(mid);
        if(m != null && !m.dead && m.team == k.team) return;
        if(WITHER[k.id] == null) WITHER[k.id] = 360 + $Math.random() * 480;
        if((WITHER[k.id] -= 30) > 0 || !server) return;
        $Fx.sporeSlowed.at(k.x, k.y); $Fx.greenCloud.at(k.x, k.y);
        k.kill();
    }; }
function $f9(){ $t1(); }
function $c10(u){ return id => { let k = $Groups.unit.getByID(id); return k != null && !k.dead && k.team == u.team; }; }
function $c11(o){ return u => { if(u.type == o) u.remove(); }; }
function $f12(t){ return (t == T.dodeca || t == T.chiliagon || t == T.apeiron || BUILD[t.name] != null); }
function $c13(seen, server){ return u => {
            if(u.dead) return;
            let t = u.type;
            if(t == T.dodeca){
                seen[u.id] = 1;
                let s = D[u.id] || (D[u.id] = {cd: 60, b: null});
                if(s.b == null){
                    if((s.cd -= $Time.delta) <= 0){
                        let a = mostDamaged(u.team, u.x, u.y, 560, null, true);
                        if(a != null){ s.b = {x: a.x, y: a.y, t: 0, id: a.id}; Sounds.chargeLancer.at(a.x, a.y, 0.8, 0.6); }
                        else s.cd = 30;
                    }
                }else{
                    let b = s.b, a = $Groups.unit.getByID(b.id);
                    b.t += $Time.delta;
                    if(a != null && !a.dead){ b.x = $Mathf.lerpDelta(b.x, a.x, 0.08); b.y = $Mathf.lerpDelta(b.y, a.y, 0.08); }
                    if(b.t > 40 && server){
                        let r = 44 + (a != null ? a.hitSize * 0.5 : 0);
                        $Units.nearby(u.team, b.x, b.y, r, cons($f18));
                    }
                    if(b.t > 190){ s.b = null; s.cd = 240; }
                }
            }else if(t == T.chiliagon){
                seen[u.id] = 1;
                let s = C[u.id] || (C[u.id] = {re: 0, id: -1});
                if((s.re -= $Time.delta) <= 0){ s.re = 60; let a = mostDamaged(u.team, u.x, u.y, 900, u, false); s.id = a == null ? -1 : a.id; }
                let a = s.id < 0 ? null : $Groups.unit.getByID(s.id);
                if(a == null || a.dead || !a.damaged() || !a.within(u, 1000)){ s.id = -1; }
                else if(server){
                    heal(a, (6000 + a.maxHealth * 0.015) / 60 * $Time.delta);
                    let bx = u.x + $Angles.trnsx(u.rotation, u.hitSize * 0.35), by = u.y + $Angles.trnsy(u.rotation, u.hitSize * 0.35);
                    $Units.nearby(u.team, (bx + a.x) / 2, (by + a.y) / 2, a.dst(bx, by) / 2 + 60, cons($c19(a, u, bx, by)));
                }
            }else if(t == T.apeiron){
                seen[u.id] = 1;
                orbs(u);
            }
            if(server && BUILD[t.name] != null) produce(u);
        }; }
function $f14(oid){ let o = oid == null ? null : $Groups.unit.getByID(oid); if(o != null && !o.dead && !$Vars.net.client()) o.kill(); }
function $f15(oid){ return (oid == null ? null : $Groups.unit.getByID(oid)); }
function $f16(o){ return (o != null && !o.dead); }
function $c17(pulse){ return o => { $Fill.circle(o.x, o.y, 5 + 2 * pulse); $Draw.color(PALE); $Fill.circle(o.x, o.y, 2.5); $Draw.color(HEAL); }; }
function $f18(f){ return (heal(f, (900 + f.maxHealth * 0.006) / 60 * $Time.delta)); }
function $c19(a, u, bx, by){ return f => {
                        if(f == a || f == u) return;
                        if(Intersector.distanceSegmentPoint(bx, by, a.x, a.y, f.x, f.y) < 50 + f.hitSize / 2) heal(f, 1800 / 60 * $Time.delta);
                    }; }
})();
