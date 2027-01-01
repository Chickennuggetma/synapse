const $Color = Color, $Draw = Draw, $Lines = Lines, $Math = Math, $Angles = Angles, $Time = Time, $Units = Units, $Fx = Fx, $Vars = Vars, $Mathf = Mathf, $Log = Log;
let vis = require("vis");
// v6.0: how the Spar fight.
//  * Bites and all other hunting moves are in sparhunt.js since v18.8.
//  * Camouflage (Skulker, Phantom): after a few seconds without fighting they fade into the ground (Camouflaged: nearly
//    invisible, a third of the damage) and confuse every enemy near them; then they pounce for a crushing strike.
//  * Giants: the Tempest calls lightning
//    down across a wide area, the Maelstrom spins the sea into a whirlpool that drags in and grinds anything afloat.
// Behaviour runs everywhere; damage only on the server.
let kit = require("kit");
let spar = require("spar");
const SKIN = $Color.valueOf("f2b09a"), SKIND = $Color.valueOf("b8413f"), LEC = $Color.valueOf("d0ea6a"), INKC = $Color.valueOf("8a7aa8");
let war = require("sparwar");
function feed(max, u){ let c = spar.of(u.team); if(c != null) c.feedKill(max, u); }
let CAMO = null, CONF = null, WITHER = null;
let TY = {};
let st = {};
let v1 = new Vec2(), v2 = new Vec2();

const SLASH = new Effect(16, cons(e => {
    let r = e.data == null ? 8 : e.data;
    $Draw.color(Tmp.c1.set($Color.white).lerp(SKIND, e.fin()));
    $Lines.stroke($Math.max(0.6, r * 0.14) * e.fout());
    for(let k = -1; k <= 1; k++){
        $Lines.arc(e.x + $Angles.trnsx(e.rotation + 90, k * r * 0.25), e.y + $Angles.trnsy(e.rotation + 90, k * r * 0.25), r * (0.8 + e.fin() * 0.4), 0.28, e.rotation - 50 + e.fin() * 30);
    }
    $Draw.reset();
}));
Events.on(EventType.ContentInitEvent, () => {
    $t1();
});

function alive(t){ return t != null && t.isValid() && !t.dead; }
function size(t){ return t instanceof Unit ? t.hitSize : t.block.size * 8; }
function hurt(t, dmg, u, pierce){
    if(war.isProtected(t)) return;
    let max = t.maxHealth + (t instanceof Unit ? $Math.max(0, t.shield) : 0);
    if(t instanceof Unit){ if(pierce) t.damagePierce((dmg) * 0.95 /*v86*/); else t.damage((dmg) * 0.95 /*v86*/); if(WITHER != null) t.apply(WITHER, 120); }
    else t.damage(u.team,(dmg) * 0.95 /*v86*/);
    if(t.dead || t.health <= 0) $t2(max, u);
}

function state(u){
    let s = st[u.id];
    if(s == null) s = st[u.id] = {u: u, quiet: 0, camo: 0, pounce: 0, pcd: 120, px: 0, py: 0, ptarget: null, inhale: 0, icd: 300, storm: 200, pull: 0};
    return s;
}

// ---------------------------------------------------------------- camouflage, confusion, pounce
const CAMOCFG = {skulker: {aura: 120, leap: 170, speed: 7, dmg: 6000}, phantom: {aura: 190, leap: 240, speed: 8, dmg: 60000}};
function reveal(u, s){ s.camo = 0; s.quiet = -150; if(CAMO != null) u.unapply(CAMO); }
function hunter(u, s, c, server){
    s.quiet += $Time.delta;
    if(u.isShooting || u.hitTime > 0.5){ if(s.camo > 0 && u.isShooting) reveal(u, s); else if(u.hitTime > 0.5) s.quiet = $Math.min(s.quiet, 0); }
    // fade into the ground after a second and a half without fighting
    if(s.quiet > 90){
        s.camo = $Math.min(1, s.camo + $Time.delta / 25);
        if(server && CAMO != null) u.apply(CAMO, 40);
    }
    if(s.camo > 0.6){
        if(server && CONF != null) $Units.nearbyEnemies(u.team, u.x, u.y, c.aura, cons($c5(u, c)));
    }
    if(s.pounce > 0){
        s.pounce -= $Time.delta;
        u.vel.set(s.px, s.py);
        let t = s.ptarget;
        if(alive(t) && u.within(t, size(t) / 2 + u.hitSize / 2 + 8) || s.pounce <= 0){
            s.pounce = 0;
            if(alive(t) && u.within(t, size(t) / 2 + u.hitSize + 16)){
                if(server) hurt(t, c.dmg, u, true);
                SLASH.at(t.x, t.y, u.angleTo(t), SKIND, u.hitSize * 1.4);
                $Fx.titanExplosionSmall.at(t.x, t.y, u.angleTo(t));
                Effect.shake(u.hitSize / 12, 14, t.x, t.y);
                if(!$Vars.headless){ kit.sound("spar-growl").at(t.x, t.y, $Mathf.random(1.0, 1.2), 1); kit.sound("spar-bite").at(t.x, t.y, 0.7, 1.2); }
            }
            reveal(u, s);
        }
        return;
    }
    if((s.pcd -= $Time.delta) > 0 || s.camo < 0.8) return;
    let t = $Units.closestTarget(u.team, u.x, u.y, c.leap, boolf($f6), boolf($f7));
    if(t == null) return;
    let d = u.dst(t);
    if(d < u.hitSize) return;
    s.pcd = 60 * 8; s.pounce = $Math.min(40, d / c.speed + 4); s.ptarget = t;
    v1.set(t.x - u.x, t.y - u.y).setLength(c.speed); s.px = v1.x; s.py = v1.y;
    u.rotation = v1.angle();
    $Fx.landShock.at(u.x, u.y);
}

// confused units drift off course
let driftT = 0;
function confusion(){
    if((driftT += $Time.delta) < 15 || CONF == null) return;
    driftT = 0;
    vis.sick($f8);
}

// ---------------------------------------------------------------- giants
const TEM = {range: 480, every: 300, bolts: 10, dmg: 4200};
let bolts = [];
Events.on(EventType.ResetEvent, () => { bolts = []; });      // v23.2: nothing of it goes along to the next map
function tempest(u, s, server){
    if((s.storm -= $Time.delta) > 0) return;
    s.storm = TEM.every;
    let picks = [];
    $Units.nearbyEnemies(u.team, u.x, u.y, TEM.range, cons($c9(picks, u)));
    $Vars.indexer.eachBlock(null, u.x, u.y, TEM.range, boolf($c10(u)), cons($c11(picks)));
    for(let i = 0; i < picks.length; i++) bolts.push({x: picks[i][0] + $Mathf.range(12), y: picks[i][1] + $Mathf.range(12), t: -i * 5, team: u.team, owner: u, seed: $Mathf.random(1000)});
}
function boltsUpdate(server){
    for(let i = bolts.length - 1; i >= 0; i--){
        let b = bolts[i];
        b.t += $Time.delta;
        if(b.t >= 30 && !b.hit){
            b.hit = true;
            $Fx.hitLaserBlast.at(b.x, b.y, LEC); $Fx.dynamicWave.at(b.x, b.y, 30);
            if(server){ Damage.damage(b.team, b.x, b.y, 32,(TEM.dmg) * 0.95 /*v86*/, false, true, true); Lightning.create(b.team, LEC, 600, b.x, b.y, $Mathf.random(360), 10); }
            if(!$Vars.headless) Sounds.shockBullet.at(b.x, b.y, $Mathf.random(0.6, 0.8), 1.4);
        }
        if(b.t > 42) bolts.splice(i, 1);
    }
}
const MAEL = {range: 380, inner: 150};
function maelstrom(u, s, server){
    s.pull += $Time.delta;
    $Units.nearbyEnemies(u.team, u.x, u.y, MAEL.range, cons($c12(u, server, s)));
    if(s.pull >= 20) s.pull = 0;
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || CAMO == null) return;
    $t3();
});

// ---------------------------------------------------------------- drawing: inhale, storm, whirlpool, camouflage shimmer
Events.run(Trigger.draw, () => {
    if($Vars.headless || CAMO == null) return;
    $t4();
});

module.exports = {reveal: u => { let s = st[u.id]; if(s != null && s.camo > 0) reveal(u, s); }, camo: u => { let s = st[u.id]; return s == null ? 0 : s.camo; }, CAMO: () => CAMO};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] spar combat init: " + e); } }
function $b1(){
        CAMO = $Vars.content.statusEffect("synapse-spar-camouflaged");
        CONF = $Vars.content.statusEffect("synapse-spar-confused");
        WITHER = $Vars.content.statusEffect("synapse-wither");
        ["tempest", "maelstrom", "skulker", "phantom"].forEach($f13);
    }
function $t2(max, u){ try{ $b2(max, u); }catch(e){} }
function $b2(max, u){ feed(max, u); }
function $t3(){ try{ $b3(); }catch(err){ $Log.err("[Synapse] spar combat: " + err); } }
function $b3(){
        let server = !$Vars.net.client();
        spar.colonies.forEach($c14(server));
        confusion();
        boltsUpdate(server);
        for(let id in st){ let s = st[id]; if(s.u == null || s.u.dead || !s.u.isAdded()) delete st[id]; }
    }
function $t4(){ try{ $b4(); }catch(err){ $Log.err("[Synapse] spar combat draw: " + err); } }
function $b4(){
        $Draw.z(Layer.effect);
        spar.colonies.forEach($f15);
        for(let i = 0; i < bolts.length; i++){
            let b = bolts[i];
            if(b.t < 0) continue;
            if(b.t < 30){
                // the sky darkens and a crackle gathers over the target
                let f = b.t / 30;
                $Draw.color(LEC, 0.15 + f * 0.4); $Lines.stroke(1 + f * 2);
                $Lines.circle(b.x, b.y, 30 * (1.4 - f * 0.6));
            }else{
                let f = (b.t - 30) / 12;
                $Draw.color($Color.white, 1 - f); $Lines.stroke(4 * (1 - f) + 1);
                let px = b.x, py = b.y + 400, rnd = new Rand(b.seed);
                for(let k = 0; k < 9; k++){
                    let ny = b.y + 400 * (1 - (k + 1) / 9), nx = b.x + (k < 8 ? rnd.range(28) : 0);
                    $Lines.line(px, py, nx, ny); px = nx; py = ny;
                }
                $Draw.color(LEC, (1 - f) * 0.6); Fill.circle(b.x, b.y, 22 * (1 - f) + 6);
            }
        }
        $Draw.reset();
    }
function $c5(u, c){ return e => { if(!e.dead && e.within(u, c.aura) && !war.isProtected(e)) e.apply(CONF, 50); }; }
function $f6(e){ return (!e.dead && !e.isFlying()); }
function $f7(b){ return (false); }
function $f8(e){
        if(e.dead || !e.hasEffect(CONF)) return;
        e.vel.rotate($Mathf.range(60));
        e.impulse(v1.trns($Mathf.random(360), e.mass() * 0.6));
    }
function $c9(picks, u){ return e => { if(picks.length < TEM.bolts && !e.dead && e.within(u, TEM.range) && !war.isProtected(e)) picks.push([e.x, e.y]); }; }
function $c10(u){ return b => b.team != u.team && b.team != Team.derelict && !war.isProtected(b); }
function $c11(picks){ return b => { if(picks.length < TEM.bolts) picks.push([b.x, b.y]); }; }
function $c12(u, server, s){ return e => {
        if(e.dead || e.isFlying() || !e.within(u, MAEL.range) || war.isProtected(e)) return;
        let d = $Math.max(1, e.dst(u)), a = $Angles.angle(e.x, e.y, u.x, u.y);
        // a spiral: mostly around, partly in
        e.impulse(v1.trns(a + 70, 0.35 * e.mass() * (1.3 - d / MAEL.range) * $Time.delta));
        if(server && d < MAEL.inner && s.pull >= 20) hurt(e, e.maxHealth * 0.006 + 300, u, true);
    }; }
function $f13(n){ return (TY[n] = $Vars.content.unit("synapse-spar-" + n)); }
function $c14(server){ return col => col.team.data().units.each(cons($c16(server))); }
function $f15(col){ return (col.team.data().units.each(cons($f17))); }
function $c16(server){ return u => {
            if(u.dead) return;
            let t = u.type;
            if(t == TY.skulker || t == TY.phantom) hunter(u, state(u), CAMOCFG[t == TY.skulker ? "skulker" : "phantom"], server);
            else if(t == TY.tempest) tempest(u, state(u), server);
            else if(t == TY.maelstrom) maelstrom(u, state(u), server);
        }; }
function $f17(u){
            if(u.dead) return;
            let s = st[u.id];
            if(s == null) return;
            if(u.type == TY.maelstrom){
                for(let k = 0; k < 4; k++){
                    let q = (($Time.time / 120) + k / 4) % 1;
                    $Lines.stroke(3 * (1 - q), $Color.valueOf("86365288")); $Draw.alpha(0.6 * (1 - q));
                    $Lines.arc(u.x, u.y, MAEL.range * (1 - q * 0.7), 0.6, $Time.time * 2 + k * 90);
                }
            }
            if(s.camo > 0.05){
                // a faint heat-shimmer where the hidden hunter is
                $Lines.stroke(1, INKC); $Draw.alpha(0.18 * s.camo * (0.6 + $Mathf.absin($Time.time, 6, 0.4)));
                $Lines.circle(u.x, u.y, u.hitSize * (0.6 + $Mathf.absin($Time.time + u.id, 9, 0.15)));
            }
        }
