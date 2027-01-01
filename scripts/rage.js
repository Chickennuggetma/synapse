const $Effect = Effect, $Draw = Draw, $Lines = Lines, $Angles = Angles, $Vars = Vars, $Mathf = Mathf, $Time = Time, $Sounds = Sounds;
const vis = require("vis");    // v15.08 tools/visify.py
// v9.8: bosses go into a rage at half health. The first time a boss drops to 50% it bursts: a blinding flash, a
// shockwave ring, a ring of explosions round its hull and a heavy quake. From then on it is Enraged (content/statuses/
// enraged.hjson: +20% damage, +20% fire rate, +15% speed, takes ~13% less damage) for the rest of its life.
// v10.0: an enraged boss also sends out a rage pulse every ten seconds or so (see below).
// Runs on servers and clients alike (health is synced), so everyone sees the burst; only the server applies the status.
const BOSSES = ["synapse-warmonger", "synapse-harbinger", "synapse-amalgam", "synapse-gulpo", "synapse-worldforge", "synapse-warhammer", "synapse-paragrim", "synapse-ice-mage", "synapse-radiance", "synapse-burning-god", "synapse-apache", "synapse-err", "synapse-octaplex", "synapse-culmination", "synapse-purple-francis"];
let types = new ObjectSet(), enraged = null;
let raged = {};                 // unit id -> true (cleared on world load with delete, never reassigned)
const HOT = Color.valueOf("ff5a3c"), WHITE = Color.valueOf("fff3d6");

let flash = new $Effect(50, 1200, cons(e => {
    let r = e.rotation;
    $Draw.blend(Blending.additive);
    $Draw.color(WHITE, HOT, e.fin());
    $Draw.alpha(e.fout() * 0.85);
    Fill.circle(e.x, e.y, r * (0.5 + e.finpow() * 0.6));
    $Draw.blend();
    $Draw.color(HOT, WHITE, e.fout());
    $Lines.stroke(10 * e.fout() + 1);
    $Lines.circle(e.x, e.y, r * 0.6 + r * 3.2 * e.finpow());
    $Lines.stroke(4 * e.fout());
    $Lines.circle(e.x, e.y, r * 0.4 + r * 2.2 * e.finpow());
    $Angles.randLenVectors(e.id, 26, r * 0.3 + r * 2.6 * e.finpow(), new Floatc2({get: $c2(e)}));
    $Draw.reset();
}));

Events.on(EventType.ContentInitEvent, () => {
    BOSSES.forEach($f3);
    enraged = $Vars.content.statusEffect("synapse-enraged");
});
Events.on(EventType.WorldLoadEvent, () => { for(let k in raged) delete raged[k]; });

function burst(u){
    let r = u.hitSize;
    flash.at(u.x, u.y, r);
    Fx.dynamicExplosion.at(u.x, u.y, r / 9);
    for(let i = 0; i < 10; i++){
        let a = i * 36 + $Mathf.random(18), d = r * $Mathf.random(0.3, 0.6);
        $Time.run(i * 4, $c4(u, a, d));
    }
    $Effect.shake(18, 100, u.x, u.y);
    $Sounds.explosionReactor.at(u.x, u.y, 0.8, 2.5);
    $Sounds.shockwaveTower.at(u.x, u.y, 0.8, 1.6);
}

// v10.0: the rage pulse. An enraged boss gathers itself every ten seconds or so while enemies are close: a ring
// closes in on it for a second and a half (the warning), then a shockwave bursts out, damaging and hurling back
// every enemy unit within about two hull-lengths (0.2% of the boss's health as damage; buildings take 30% of that).
let telegraph = new $Effect(100, 1200, cons(e => {
    let u = e.data, x = (u != null && u.x !== undefined) ? u.x : e.x, y = (u != null && u.y !== undefined) ? u.y : e.y;
    let r = e.rotation;
    $Draw.color(HOT, WHITE, e.fin());
    $Lines.stroke(1.5 + 3 * e.fin());
    $Lines.circle(x, y, r * (1 - 0.75 * e.finpow()));
    $Draw.alpha(0.5 * e.fin());
    $Lines.stroke(1.2);
    $Lines.dashCircle(x, y, r);
    $Draw.reset();
}));
let pulse = new $Effect(45, 1600, cons(e => {
    let r = e.rotation;
    $Draw.color(WHITE, HOT, e.fin());
    $Lines.stroke(14 * e.fout() + 1);
    $Lines.circle(e.x, e.y, r * e.finpow());
    $Draw.blend(Blending.additive);
    $Draw.alpha(0.35 * e.fout());
    Fill.circle(e.x, e.y, r * e.finpow());
    $Draw.blend();
    $Angles.randLenVectors(e.id, 30, r * e.finpow(), new Floatc2({get: $c5(e)}));
    $Draw.reset();
}));
let push = new Vec2();
function ragePulse(u, st){
    let R = u.hitSize * 1.6 + 70;
    if(!st.warn && $Time.time >= st.next - 100){
        if(Units.closestTarget(u.team, u.x, u.y, R * 1.3, $f6, $f7) == null){ st.next = $Time.time + 160; return; }
        st.warn = true; st.next = $Time.time + 100;
        if(!$Vars.headless){ telegraph.at(u.x, u.y, R, HOT, u); $Sounds.shockwaveTower.at(u.x, u.y, 1.5, 0.9); }
        return;
    }
    if(st.warn && $Time.time >= st.next){
        st.warn = false; st.next = $Time.time + 600 + $Mathf.random(120);
        if(!$Vars.headless){ pulse.at(u.x, u.y, R); $Effect.shake(10, 30, u.x, u.y); $Sounds.explosionReactor.at(u.x, u.y, 1.3, 1.6); }
        if($Vars.net.client()) return;
        let dmg = Math.min(u.maxHealth * 0.002, 25000);
        $Vars.indexer.allBuildings(u.x, u.y, R, cons($c8(u, dmg)));   // buildings take 30%
        Units.nearbyEnemies(u.team, u.x - R, u.y - R, R * 2, R * 2, cons($c9(u, R, dmg)));
    }
}

let acc = 0;
Events.run(Trigger.update, () => {
    return $t1();
});

module.exports = {};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] rage: " + e); } }
function $b1(){
        if(types.size == 0 || !$Vars.state.isPlaying() || (acc += $Time.delta) < 6) return;
        acc = 0;
        vis.of("rage", $f10, $f11);
    }
function $c2(e){ return (x, y) => {
        $Lines.stroke(3 * e.fout());
        $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 6 + 22 * e.fout());
    }; }
function $f3(n){ let t = $Vars.content.unit(n); if(t != null) types.add(t); }
function $c4(u, a, d){ return () => { if(!u.dead) Fx.reactorExplosion.at(u.x + $Angles.trnsx(a, d), u.y + $Angles.trnsy(a, d)); }; }
function $c5(e){ return (x, y) => {
        $Lines.stroke(2.5 * e.fout());
        $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 4 + 16 * e.fout());
    }; }
function $f6(e){ return (!e.dead); }
function $f7(b){ return (true); }
function $c8(u, dmg){ return b => { if(b.team != u.team && !b.dead) b.damage(u.team, dmg * 0.3); }; }
function $c9(u, R, dmg){ return e => {
            if(e.dead || !e.within(u, R + e.hitSize / 2)) return;
            e.damage(dmg);
            push.set(e.x - u.x, e.y - u.y);
            if(push.len2() < 0.01) push.set(1, 0);
            e.impulse(push.setLength(e.mass() * 3.5));
        }; }
function $f10(t){ return (types.contains(t)); }
function $f11(u){
            if(!types.contains(u.type) || u.dead) return;
            let st = raged[u.id];
            if(st != null){ ragePulse(u, st); return; }
            let already = enraged != null && u.hasEffect(enraged);      // e.g. a loaded save: no second burst
            if(!already && u.health > u.maxHealth * 0.5) return;
            raged[u.id] = {next: $Time.time + 420, warn: false};
            if(already) return;
            if(!$Vars.headless) burst(u);
            if(!$Vars.net.client() && enraged != null) u.apply(enraged, 60 * 60 * 60 * 24);
        }
