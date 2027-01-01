// Synapse v14.59 - the Culmination Scion (v14.60: scouting runs).
// In phase 3 the Culmination opens its jaws and vomits up a half-sized, raw copy of itself. It crawls out of the mouth
// (head first, segments following one by one), then guards the nest: it stays close and attacks whatever comes near.
// The head is a real unit (content/units/culmination-scion.hjson, art from tools/gen_v175.py); the 14 body segments are
// drawn here and carry invisible hittable points, so shooting the body hurts the scion.
const $Color = Color, $Math = Math, $Units = Units, $Tmp = Tmp, $Time = Time, $Angles = Angles, $Mathf = Mathf, $Vars = Vars, $Draw = Draw, $Layer = Layer;
const Waking = require("profiler").only(["culmination", "culmination-tail", "culmination-scion"]);       // v23.6: asleep while there is none on the map
const C3 = require("culmination3");
const kit = require("kit");
let R = {}; const reg = n => R[n] || (R[n] = Core.atlas.find("synapse-" + n));
const NSEG = 14, SP = 50, FIRST = 95, GROW = 90, BLOOD = $Color.valueOf("7a1626"), TINT = $Color.valueOf("f0b0b0");
let scionT = null, E = [], S = {};
const rand = (a, b) => a + $Math.random() * (b - a);

// v14.60: now and then it slips off to scout: it crawls out toward the enemy, spreading flesh behind it, seeds a
// patch where it stops, and comes home (sooner if the nest is attacked)
function scionAI(nest, o){
    return extend(AIController, {
        updateMovement(){
            let u = this.unit;
            if(o.mode == "out" || o.mode == "seed"){
                let near = $Units.closestTarget(u.team, u.x, u.y, 500, $f5, $f6);
                if(near != null){ this.moveTo(near, 220); u.lookAt(near); return; }
                if(o.mode == "out"){ this.moveTo($Tmp.v3.set(o.dest.x, o.dest.y), 40); u.lookAt(o.dest.x, o.dest.y); }
                else{ let a = $Time.time * 0.6, px = o.dest.x + $Angles.trnsx(a, 160), py = o.dest.y + $Angles.trnsy(a, 160); this.moveTo($Tmp.v3.set(px, py), 20); u.lookAt(px, py); }
                return;
            }
            if(o.mode == "home"){ this.moveTo($Tmp.v3.set(nest.x, nest.y), 400); u.lookAt(nest.x, nest.y); return; }
            let t = $Units.closestTarget(u.team, nest.x, nest.y, 1200, $f7, $f8);
            if(t != null && $Mathf.within(t.x, t.y, nest.x, nest.y, 1300)){ this.moveTo(t, 260); u.lookAt(t); }
            else{
                // circle the nest
                let a = $Time.time * 0.15 + u.id * 40, px = nest.x + $Angles.trnsx(a, 520), py = nest.y + $Angles.trnsy(a, 520);
                this.moveTo($Tmp.v3.set(px, py), 60); u.lookAt(px, py);
            }
        }
    });
}

function alive(h){ let n = E.filter($c9(h)).length; for(let k in S) if(S[k].head == h.id) n++; return n; }

function spawn(h, x, y, rot, nest){
    if(scionT == null) scionT = $Vars.content.unit("synapse-culmination-scion");
    if(scionT == null) return;
    E.push({head: h.id, team: h.team, x: x, y: y, rot: rot, nest: {x: nest.x, y: nest.y}, t: 0});
}

function initSegs(x, y, rot){
    let segs = [];
    for(let i = 0; i < NSEG; i++){ let d = FIRST + i * SP; segs.push({x: x - $Angles.trnsx(rot, d), y: y - $Angles.trnsy(rot, d), r: rot}); }
    return segs;
}

Waking.run(Trigger.update, () => {
    if($Vars.state.isPaused()) return;
    $t1();
});

let FLESH_F = null;
function stain(x, y, r, tries){
    if(FLESH_F == null) FLESH_F = $Vars.content.block("synapse-spar-flesh");
    if(FLESH_F == null) return;
    let cx = World.toTile(x), cy = World.toTile(y);
    for(let k = 0; k < tries; k++){
        let a = $Math.random() * $Math.PI * 2, d = $Math.sqrt($Math.random()) * r, t = $Vars.world.tile(cx + $Math.round($Math.cos(a) * d), cy + $Math.round($Math.sin(a) * d));
        if(t != null && !t.floor().isLiquid && t.floor() != FLESH_F) t.setFloorNet(FLESH_F, t.overlay());
    }
}
function scout(o, u){
    let A = o.ai; A.t += $Time.delta;
    let attacked = $Units.closestEnemy(u.team, o.nest.x, o.nest.y, 900, $f10) != null;
    if(A.mode == "guard"){
        if((A.scoutT -= $Time.delta) <= 0 && !attacked){
            // toward the nearest enemy core, give or take, 1500-2600 out, inside the map
            let core = u.closestEnemyCore(), base = core != null ? $Angles.angle(o.nest.x, o.nest.y, core.x, core.y) : $Math.random() * 360;
            let a = base + $Mathf.range(70), d = rand(1500, 2600), m = 300;
            A.dest = {x: $Mathf.clamp(o.nest.x + $Angles.trnsx(a, d), m, $Vars.world.unitWidth() - m), y: $Mathf.clamp(o.nest.y + $Angles.trnsy(a, d), m, $Vars.world.unitHeight() - m)};
            A.mode = "out"; A.t = 0;
            $t2(u);
        }
        return;
    }
    // a trail of flesh under its body while it is away
    if((A.trailT = (A.trailT || 0) - $Time.delta) <= 0){
        // wide enough to show past its own body (13 tiles across): heaviest behind the tail, bleeding out the flanks
        A.trailT = 8;
        let tail = o.segs[o.segs.length - 1]; if(tail != null) stain(tail.x, tail.y, 8, 16);
        let s = o.segs[$Math.floor($Math.random() * o.segs.length)];
        if(s != null) for(let sd = -1; sd <= 1; sd += 2) stain(s.x + $Angles.trnsx(s.r + 90 * sd, 64), s.y + $Angles.trnsy(s.r + 90 * sd, 64), 3, 5);
    }
    if(attacked && A.mode != "home"){ A.mode = "home"; A.t = 0; }
    if(A.mode == "out" && (u.within(A.dest.x, A.dest.y, 120) || A.t > 1800)){ A.mode = "seed"; A.t = 0; }
    else if(A.mode == "seed"){ if((A.seedT = (A.seedT || 0) - $Time.delta) <= 0){ A.seedT = 6; stain(A.dest.x, A.dest.y, 4 + 10 * $Math.min(1, A.t / 300), 14); } if(A.t > 360){ A.mode = "home"; A.t = 0; } }
    else if(A.mode == "home" && (u.within(o.nest.x, o.nest.y, 500) || A.t > 2400)){ A.mode = "guard"; A.t = 0; A.scoutT = rand(2400, 4200); }
}

function drawSeg(x, y, rot, sc, k){
    let fl = reg("culmination-body-b-flesh"), br = reg("culmination-body-b-broken");
    $Draw.color(TINT);
    if(fl.found()) $Draw.rect(fl, x, y, fl.width * fl.scl() * sc * 2, fl.height * fl.scl() * sc * 2, rot - 90);
    if(br.found()) $Draw.rect(br, x, y, br.width * br.scl() * sc, br.height * br.scl() * sc, rot - 90);
    // a pulsing raw seam
    $Draw.color(BLOOD, 0.5 + 0.3 * $Mathf.sin($Time.time * 0.1 + k));
    Fill.circle(x, y, 10 * sc * 2);
    $Draw.color();
}

Waking.run(Trigger.draw, () => {
    $t3();
});

Events.on(EventType.WorldLoadEvent, () => { E = []; S = {}; });

module.exports = {alive: alive, spawn: spawn, scions: () => S};
function $t1(){ try{ $b1(); }catch(er){ Log.err("[Synapse] culmination4: " + er); } }
function $b1(){
        for(let k = E.length - 1; k >= 0; k--){
            let e = E[k]; e.t += $Time.delta;
            if(e.t < GROW) continue;
            E.splice(k, 1);
            if($Vars.net.client()) continue;
            let fx = e.x + $Angles.trnsx(e.rot, 150), fy = e.y + $Angles.trnsy(e.rot, 150);
            let u = scionT.spawn(e.team, fx, fy); u.rotation = e.rot;
            let o0 = {mode: "guard", t: 0, scoutT: rand(1200, 2400), dest: null};
            $t4(u, e, o0);
            // the body trails back into the mother's mouth and straightens out as it crawls free
            let segs = []; for(let i = 0; i < NSEG; i++){ let f = (i + 1) / NSEG; segs.push({x: fx + (e.x - fx) * f, y: fy + (e.y - fy) * f, r: e.rot}); }
            S[u.id] = {u: u, head: e.head, nest: e.nest, segs: segs, nodes: [], ai: o0};
        }
        for(let id in S){
            let o = S[id], u = o.u;
            if(!u.isValid() || u.dead){
                o.nodes.forEach($f11);
                o.segs.forEach($f12);
                Effect.shake(10, 40, u.x, u.y);
                delete S[id]; continue;
            }
            u.elevation = u.onSolid() ? 1 : 0;      // crawls on the ground, so ground turrets can hit it
            if(!$Vars.net.client()) scout(o, u);
            // rope
            let px = u.x, py = u.y, pr = u.rotation;
            for(let i = 0; i < o.segs.length; i++){
                let s = o.segs[i], want = i == 0 ? FIRST * 0.6 : SP, d = $Mathf.dst(s.x, s.y, px, py);
                if(d > want){ let a = $Angles.angle(px, py, s.x, s.y); s.x = px + $Angles.trnsx(a, want); s.y = py + $Angles.trnsy(a, want); }
                s.r = $Angles.angle(s.x, s.y, px, py);
                px = s.x; py = s.y;
            }
            // hittable points (every other segment); what they take comes off the scion's health
            let nodeT = C3.nodeType();
            if(nodeT != null && !$Vars.net.client()){
                o.nodes = o.nodes.filter($f13);
                while(o.nodes.length < NSEG / 2){ let n = nodeT.spawn(u.team, u.x, u.y); n.hitSize = 60; n.shield = 1e9; o.nodes.push(n); }
                for(let k = 0; k < o.nodes.length; k++){
                    let n = o.nodes[k], s = o.segs[k * 2 + 1]; if(!n.isValid() || s == null) continue;
                    n.set(s.x, s.y); n.vel.setZero(); n.elevation = u.elevation;
                    if(n.shield < 1e9) u.damagePierce((1e9 - n.shield) * 0.6);
                    n.shield = 1e9; n.health = n.maxHealth;
                }
            }
        }
    }
function $t2(u){ try{ $b2(u); }catch(e){} }
function $b2(u){ kit.big("culmination-scream-3").at(u.x, u.y, 1.5, 1.2); }
function $t3(){ try{ $b3(); }catch(er){ Log.err("[Synapse] culmination4 draw: " + er); } }
function $b3(){
        let tail = reg("culmination-tail");
        // emerging: the head pushes out of the mouth and grows, the body following one segment every few ticks
        E.forEach($f14);
        for(let id in S){
            let o = S[id], u = o.u; if(!u.isValid()) continue;
            $Draw.z(u.elevation > 0.5 ? $Layer.flyingUnitLow - 0.02 : $Layer.groundUnit - 0.02);
            for(let i = o.segs.length - 1; i >= 0; i--){
                let s = o.segs[i];
                if(i == o.segs.length - 1 && tail.found()){ $Draw.color(TINT); $Draw.rect(tail, s.x, s.y, tail.width * tail.scl() * 0.5, tail.height * tail.scl() * 0.5, s.r - 90); $Draw.color(); }
                else drawSeg(s.x, s.y, s.r, 0.5, i);
            }
            $Draw.reset();
        }
    }
function $t4(u, e, o0){ try{ $b4(u, e, o0); }catch(er){} }
function $b4(u, e, o0){ u.controller(scionAI(e.nest, o0)); }
function $f5(e){ return (!e.dead); }
function $f6(b){ return (true); }
function $f7(e){ return (!e.dead); }
function $f8(b){ return (true); }
function $c9(h){ return e => e.head == h.id; }
function $f10(e){ return (!e.dead); }
function $f11(n){ if(n.isValid()) n.remove(); }
function $f12(s, i){ if(i % 3 == 0) Fx.dynamicExplosion.at(s.x, s.y, 3); }
function $f13(n){ return (n.isValid()); }
function $f14(e){
            let k = $Math.min(1, e.t / GROW), sc = 0.2 + 0.8 * Interp.pow2Out.apply(k), d = 150 * k;
            let hx = e.x + $Angles.trnsx(e.rot, d), hy = e.y + $Angles.trnsy(e.rot, d);
            $Draw.z($Layer.groundUnit + 0.5);
            let n = $Math.min(NSEG, $Math.floor(e.t / 5));
            for(let i = n - 1; i >= 0; i--){ let f = (i + 1) / (NSEG + 1); if(f * d > d) continue;
                drawSeg(hx + (e.x - hx) * f, hy + (e.y - hy) * f, e.rot, 0.5 * sc, i); }
            let r = reg("culmination-scion");
            if(r.found()){ $Draw.color($Color.white); $Draw.rect(r, hx, hy, r.width * r.scl() * sc, r.height * r.scl() * sc, e.rot - 90); }
            $Draw.color(BLOOD, 0.8 * (1 - k)); Fill.circle(e.x, e.y, 40 * (1 - k) + 10);
            $Draw.reset();
        }
