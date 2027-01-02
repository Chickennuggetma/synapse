const $Color = Color, $Core = Core, $EventType = EventType, $Math = Math, $Trigger = Trigger, $Vars = Vars, $Mathf = Mathf, $Time = Time, $Draw = Draw, $Fill = Fill, $Angles = Angles, $Log = Log;
let vis = require("vis");
// v5.3: what makes the Spar look alive.
//  * Eyes: every organism's eyes (positions from spar_anatomy.js) have pupils that track the nearest enemy or wander
//    about when there is none, each eye a little differently, and they blink now and then.
//  * The gargantua leaves pools of ichor where it steps and plants new hearts where the colony has none.
let ANAT = require("spar_anatomy");
let BODYL = require("sparbody");       // v18.8: soft bodies, drawn by sparbody.js; what they do with them is in sparhunt.js
// v5.5: every organism has a voice. Small ones chirp and squeak; big ones growl and roar. A shared limiter keeps a
// swarm from becoming a wall of noise.
let voiceBudget = 0;
let kit = require("kit");
let spar = require("spar");
const PUPIL = $Color.valueOf("1c080c"), LID = $Color.valueOf("8e2e34"), LIDD = $Color.valueOf("3a1218"),
      SKIN = $Color.valueOf("b8413f"), SKIND = $Color.valueOf("5e1e26"), SKINL = $Color.valueOf("e07a6a"), BONEC = $Color.valueOf("d8ccb2");
const SMALL = 34;
// v5.4: the two-legged giants crush what they step on (mech units have no leg splash of their own)
const STOMP = {};   // v5.5: everything walks on spider legs again (leg splash does the crushing)
let EMPTY = null;     // UnitType -> {region, outline}: the real body sprites, drawn breathing
let types = new ObjectMap(), typeArr = null, st = {}, ICHOR = null, GARG = null, R = {};
let reg = n => R[n] || (R[n] = $Core.atlas.find(n));
let v1 = new Vec2(), v2 = new Vec2(), v3 = new Vec2();

Events.on($EventType.ContentInitEvent, () => {
    $t1();
});

function stateOf(u, a){
    let s = st[u.id];
    if(s != null && s.u == u) return s;
    s = st[u.id] = {u: u, look: $Math.random() * 360, lookT: 0, lookAt: null, blink: 60 + $Math.random() * 200, blinkT: 0,
        jitter: a.eyes.map($f6), bite: 0, pounceCd: 60, pounce: 0, px: 0, py: 0, step: 0, plant: 1800};
    return s;
}
function zOf(u){ return u.elevation > 0.5 ? (u.type.lowAltitude ? Layer.flyingUnitLow : Layer.flyingUnit) : u.type.groundLayer; }
function alive(t){ return t != null && t.isValid() && !t.dead; }

// ---------------------------------------------------------------- behaviour (every tick)
Events.run($Trigger.update, () => {
    if(!$Vars.state.isPlaying() || types.size == 0) return;
    $t2();
});

function voice(u, s, name){
    let big = u.hitSize;
    if(s.voiceT == null) s.voiceT = 60 * $Mathf.random(2, 10);
    let attack = u.isShooting && !s.wasShooting;
    s.wasShooting = u.isShooting;
    if((s.voiceT -= $Time.delta) > 0 && !(attack && $Math.random() < 0.35)) return;
    s.voiceT = 60 * $Mathf.random(5, 12) * (1 + big / 120);
    if(voiceBudget <= 0) return;
    let cam = $Core.camera.position;
    if($Math.abs(u.x - cam.x) > $Core.camera.width || $Math.abs(u.y - cam.y) > $Core.camera.height) return;
    voiceBudget--;
    kit.sound(name).at(u.x, u.y, $Mathf.random(0.9, 1.1), $Mathf.clamp(0.35 + big / 90, 0.35, 1.6));
}
Events.run($Trigger.update, () => { voiceBudget = $Math.min(3, voiceBudget + $Time.delta / 20); });

function stomp(u, s, c, server){
    let ex = u.walkExtension;
    if(ex === undefined) return;
    let sg = ex > 0.2 ? 1 : ex < -0.2 ? -1 : 0;
    if(sg != 0 && sg != s.lastStep){
        if(s.lastStep != null && u.moving()){
            v1.trns(u.baseRotation + 90 * sg, body(u) * 0.25).add(u.x, u.y);
            if(server) Damage.damage(u.team, v1.x, v1.y, c.r,(c.dmg) * 0.95 /*v86*/, true, false, true);
            Fx.landShock.at(v1.x, v1.y);
            kit.sound("spar-slam").at(v1.x, v1.y, $Mathf.random(0.5, 0.65), 0.5);
        }
        s.lastStep = sg;
    }
}

const SIZES = require("spar-size");
function body(u){ return SIZES[u.type.name] || u.hitSize; }
function gargantua(u, s, server){
    // ichor seeps from its feet wherever it walks
    if((s.step += $Time.delta) >= 12 && ICHOR != null && u.moving()){
        s.step = 0;
        if(u.legs != null && u.legs.length > 0){
            let leg = u.legs[$Math.floor($Math.random() * u.legs.length)];
            let t = $Vars.world.tileWorld(leg.base.x, leg.base.y);
            if(t != null) Puddles.deposit(t, ICHOR, 40);
        }
    }
    if((s.roarT = (s.roarT == null ? 600 : s.roarT) - $Time.delta) <= 0){ s.roarT = 60 * $Mathf.random(14, 26); kit.sound("spar-roar").at(u.x, u.y, $Mathf.random(0.7, 0.9), 1.6); }
    if(server && (s.plant -= $Time.delta) <= 0){
        s.plant = 60 * 45;
        v1.trns(u.rotation + 180, body(u) * 0.7).add(u.x, u.y);
        if(spar.plantHeart(v1.x, v1.y, u.team) && !$Vars.headless) $Vars.ui.announce(u.team == $Vars.player.team() ? "[#9aff4f]Your Gargantua has planted a new heart." : "[#ff4f9a]The Gargantua has planted a new heart.", 3);
    }
}

// ---------------------------------------------------------------- drawing
Events.run($Trigger.draw, () => {
    if($Vars.headless || types.size == 0) return;
    $t3();
});

// every organism breathes: the body swells and settles, slower for bigger ones, faster while it fights
function breath(u, s){
    let rate = 0.07 / $Math.sqrt($Math.max(1, u.hitSize / 10)) * (u.isShooting ? 1.8 : 1);
    s.bt = (s.bt || $Math.random() * 100) + $Time.delta * rate;
    let b = $Math.sin(s.bt);
    // v6.0: health is size: a wounded organism shrinks, a healed one swells back (down to 70% at death's door)
    let hs = 0.7 + 0.3 * $Mathf.clamp(u.health / $Math.max(1, u.maxHealth));
    s.hs = $Mathf.lerpDelta(s.hs == null ? hs : s.hs, hs, 0.05);
    s.sx = (1 + 0.035 * b) * s.hs; s.sy = (1 + 0.018 * $Math.sin(s.bt - 0.6)) * s.hs;
}
let combat = null;
Events.on($EventType.ClientLoadEvent, () => { $t4(); });
// Spar bodies are drawn here instead of by the game, so that they can breathe (their type's own body sprite is
// swapped for an empty one when the game loads)
Events.on($EventType.ClientLoadEvent, () => {
    $t5();
});
function drawEyes(u, eyes, s, z){
    $Draw.z(z);
    let blink = s.blinkT > 0 ? $Math.sin($Math.min(1, (9 - s.blinkT) / 9) * $Math.PI) : 0;
    let target = s.lookAt;
    let base = target != null && alive(target) ? u.angleTo(target) : s.look + $Mathf.sin($Time.time + u.id, 70, 14);
    for(let i = 0; i < eyes.length; i++){
        let e = eyes[i];
        let q = BODYL.point(u, e[0], e[1]); if(q == null) return; v1.set(q[0], q[1]);
        let r = e[2] * BODYL.scale(u) * s.hs;
        if(blink > 0.5){
            $Draw.color(LID); $Fill.circle(v1.x, v1.y, r * 1.05);
            $Draw.color(LIDD); Lines.stroke($Math.max(0.4, r * 0.25));
            v2.trns(u.rotation, r * 0.9); Lines.line(v1.x - v2.x, v1.y - v2.y, v1.x + v2.x, v1.y + v2.y);
            continue;
        }
        let ang = target != null ? $Angles.angle(v1.x, v1.y, target.x, target.y) : base + s.jitter[i];
        // a dark slit pupil, turned across the direction it looks and pushed toward that side of the eye
        v2.trns(ang, r * 0.42);
        let px = v1.x + v2.x, py = v1.y + v2.y;
        v3.trns(ang + 90, r * 0.62); let wx = $Angles.trnsx(ang, r * 0.26), wy = $Angles.trnsy(ang, r * 0.26);
        $Draw.color(PUPIL);
        $Fill.quad(px + v3.x, py + v3.y, px + wx, py + wy, px - v3.x, py - v3.y, px - wx, py - wy);
        $Draw.color($Color.white, 0.9); $Fill.circle(v1.x - r * 0.3, v1.y + r * 0.3, $Math.max(0.3, r * 0.16));
        if(blink > 0){ $Draw.color(LID); $Fill.circle(v1.x, v1.y, r * 1.05 * blink); }
    }
    $Draw.color();
}

module.exports = {};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] spar life init: " + e); } }
function $b1(){
        for(let k in ANAT){ let t = $Vars.content.unit("synapse-" + k); if(t != null) types.put(t, ANAT[k]); }
        ICHOR = $Vars.content.liquid("synapse-spar-ichor");
        GARG = $Vars.content.unit("synapse-spar-gargantua");
    }
function $t2(){ try{ $b2(); }catch(err){ $Log.err("[Synapse] spar life: " + err); } }
function $b2(){
        let server = !$Vars.net.client();
        if(typeArr == null){ typeArr = []; types.keys().toSeq().each(cons($f7)); }
        vis.ofTypes(typeArr, $c8(server));
        if($Time.time % 120 < $Time.delta) for(let id in st){ let s = st[id]; if(s.u == null || s.u.dead || !s.u.isAdded()) delete st[id]; }
    }
function $t3(){ try{ $b3(); }catch(err){ $Log.err("[Synapse] spar life draw: " + err); } }
function $b3(){
        let cam = $Core.camera, vw = cam.width / 2 + 200, vh = cam.height / 2 + 200;
        vis.eachOf("spar-life", $f9, $c10(cam, vw, vh));
        $Draw.reset();
    }
function $t4(){ try{ $b4(); }catch(e){} }
function $b4(){ combat = require("spar_combat"); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] spar breathing: " + e); } }
function $b5(){
        EMPTY = new TextureRegion($Core.atlas.white().texture, 0, 0, 0, 0);
        types.each($f11);
    }
function $f6(){ return ($Mathf.range(25)); }
function $f7(t){ return (typeArr.push(t)); }
function $c8(server){ return u => {                // v14.2: only the Spar, not every unit on the map
            let a = types.get(u.type);
            if(a == null || u.dead) return;
            let s = stateOf(u, a);
            // what the eyes look at
            if((s.lookT -= $Time.delta) <= 0){
                s.lookT = 30 + $Math.random() * 30;
                s.lookAt = Units.closestTarget(u.team, u.x, u.y, $Math.max(u.type.maxRange, 60) + u.hitSize / 2 + 16);
                if(s.lookAt == null && $Math.random() < 0.3) s.look = u.rotation + $Mathf.range(80);
            }
            if((s.blink -= $Time.delta) <= 0){ s.blinkT = 9; s.blink = 90 + $Math.random() * 300; }
            if(s.blinkT > 0) s.blinkT -= $Time.delta;
            if(!$Vars.headless && a.voice != null) voice(u, s, a.voice);
            s.bite = $Mathf.lerpDelta(s.bite, u.isShooting ? 1 : 0, 0.15);
            if(u.type == GARG) gargantua(u, s, server);
            if(STOMP[u.type.name] != null) stomp(u, s, STOMP[u.type.name], server);
        }; }
function $f9(t){ return (types.get(t) != null); }
function $c10(cam, vw, vh){ return u => {
            let a = types.get(u.type);
            if(a == null || u.dead || !u.isValid() || u.inFogTo($Vars.player.team())) return;
            if($Math.abs(u.x - cam.position.x) > vw + u.hitSize * 2 || $Math.abs(u.y - cam.position.y) > vh + u.hitSize * 2) return;
            let s = stateOf(u, a), z = zOf(u) + $Mathf.clamp(u.hitSize / 4000, 0, 0.01);
            breath(u, s);
            // v6.0: a camouflaged hunter is all but invisible
            let camo = combat == null ? 0 : combat.camo(u), alpha = 1 - camo * 0.92;
            BODYL.draw(u, z, alpha, s.hs, s.sx / s.hs);
            if(camo < 0.5 && u.hitSize * $Vars.renderer.getDisplayScale() > 14) drawEyes(u, a.eyes, s, z + 0.0022);
        }; }
function $f11(t, a){
            ["region", "outlineRegion", "cellRegion", "legRegion", "legBaseRegion", "jointRegion", "baseJointRegion", "footRegion"].forEach($c12(t));
            let d = BODYL.data[String(t.name).replace("synapse-spar-", "")]; if(d != null) t.clipSize = $Math.max(t.clipSize, $Math.max(d.iw, d.ih) * d.s * 1.6);
        }
function $c12(t){ return f => { t[f] = EMPTY; }; }
