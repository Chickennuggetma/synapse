// v9.3: Warp Gates (gen_v99). They are UnitFactories with payloadSpeed 0, so a finished unit waits inside. This script
// warps it in just outside: it tries spots in front of the gate (in the output direction), then around it, further out
// each round, until it finds one the unit can stand on (water for naval units; anything for flyers). If there is no
// room yet, the unit waits and the gate tries again. The portal swirls while a unit is forming.
// v9.4: the Boss Warp Gate works the same way and sends its units out as Guardians (the Boss status).
const $Color = Color, $Vars = Vars, $Draw = Draw, $Lines = Lines, $Angles = Angles, $EventType = EventType, $Math = Math, $Trigger = Trigger, $Time = Time;
const NAMES = ["warp-gate", "greater-warp-gate", "apex-warp-gate", "boss-warp-gate", "ascendant-gate", "zenith-gate"];
let BOSSGATE = null;
const VOID = $Color.valueOf("e270d6"), PALE = $Color.valueOf("ffccf4");
// v23.2: a gate of the map played before still counts as "valid" (its old tile still holds it), so "Unit cap reached" stayed on the screen in other saves and maps
const here = b => b != null && b.isAdded() && $Vars.world.build(b.tile.x, b.tile.y) == b && b.payload != null && b.payload.unit != null;
let gates = new ObjectSet(), types = new ObjectSet(), capWait = new ObjectSet(), tick = 0;

const warpFx = new Effect(50, 600, cons(e => {
    let r = e.rotation;
    $Draw.color(PALE, VOID, e.fin());
    $Lines.stroke(4 * e.fout()); $Lines.circle(e.x, e.y, r * (0.3 + e.finpow()));
    $Lines.stroke(2 * e.fout()); $Lines.poly(e.x, e.y, 6, r * (1.3 - e.finpow() * 0.9), e.fin() * 90);
    $Draw.alpha(0.5 * e.fout()); Fill.circle(e.x, e.y, r * 0.7 * e.fout());
    for(let i = 0; i < 8; i++){
        let a = Mathf.randomSeed(e.id + i, 360), d = r * (0.4 + e.finpow() * 0.9);
        $Draw.alpha(e.fout()); $Lines.lineAngle(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), a, r * 0.25 * e.fout());
    }
    $Draw.reset();
}));

Events.on($EventType.ContentInitEvent, () => { NAMES.forEach($f4); BOSSGATE = $Vars.content.block("synapse-boss-warp-gate"); });
function rescan(){ gates.clear(); if(capWait.size > 0){ let gone = []; capWait.each(cons($c5(gone))); gone.forEach($f6); } Groups.build.each($f7); }
Events.on($EventType.WorldLoadEvent, () => { capWait.clear(); rescan(); });
Events.on($EventType.ResetEvent, () => { capWait.clear(); gates.clear(); });
Events.on($EventType.BlockBuildEndEvent, e => { if(e.tile.build != null && types.contains(e.tile.build.block)) gates.add(e.tile.build); });
Events.on($EventType.TileChangeEvent, e => { let b = e.tile.build; if(b != null && types.contains(b.block)) gates.add(b); });
let scanAcc = 0;

function spot(b, u){
    let base = b.block.size * 4 + u.hitSize * 0.6 + 6, rot = b.rotdeg();
    for(let ring = 0; ring < 8; ring++){
        let d = base + ring * $Math.max(8, u.hitSize * 0.5);
        for(let k = 0; k < 12; k++){
            let a = rot + (k % 2 == 0 ? 1 : -1) * $Math.ceil(k / 2) * 30;
            let x = b.x + $Angles.trnsx(a, d), y = b.y + $Angles.trnsy(a, d);
            let tx = World.toTile(x), ty = World.toTile(y);
            if(tx < 0 || ty < 0 || tx >= $Vars.world.width() || ty >= $Vars.world.height()) continue;
            if(u.type.flying || u.canPass(tx, ty)) return [x, y];
        }
    }
    return null;
}

Events.run($Trigger.update, () => {
    if(!$Vars.state.isPlaying() || gates.size == 0 || $Vars.net.client()) return;
    if((scanAcc += $Time.delta) > 300){ scanAcc = 0; rescan(); }       // catches gates placed by other means
    if((tick += $Time.delta) < 6) return;
    tick = 0;
    $t1();
});

// gates holding a finished unit because the unit cap is full say so
// (v9.9.2: drawn as world text here; ui.showLabel doesn't exist with that signature on every build and crashed the game)
Events.run($Trigger.draw, () => {
    if(capWait.size == 0 || $Vars.headless) return;
    $t2();
});

// the portal swirls while a unit forms
Events.run($Trigger.draw, () => {
    if(gates.size == 0) return;
    $t3();
});

module.exports = {gates: gates, waiting: capWait};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] warp gate: " + e); } }
function $b1(){
        let dead = [];
        gates.each($c8(dead));
        dead.forEach($f9);
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){
        capWait.each($f10);
    }
function $t3(){ try{ $b3(); }catch(e){} }
function $b3(){
        let cam = Core.camera;
        gates.each($c11(cam));
        $Draw.reset();
    }
function $f4(n){ let b = $Vars.content.block("synapse-" + n); if(b != null) types.add(b); }
function $c5(gone){ return b => { if(!here(b)) gone.push(b); }; }
function $f6(b){ return (capWait.remove(b)); }
function $f7(b){ if(types.contains(b.block)) gates.add(b); }
function $c8(dead){ return b => {
            if(!b.isValid()){ dead.push(b); capWait.remove(b); return; }
            let p = b.payload;
            if(p == null || p.unit == null){ capWait.remove(b); return; }
            let u = p.unit;
            // v9.6.2: never release over the unit cap (the game would delete the unit and the resources with it).
            // The finished unit waits inside the gate, which also stops the gate from building another.
            if(!Units.canCreate(u.team, u.type)){ capWait.add(b); return; }
            capWait.remove(b);
            let s = spot(b, u);
            if(s == null) return;                      // no room yet: try again shortly
            u.set(s[0], s[1]); u.rotation = b.rotdeg();
            u.add();
            if(b.block == BOSSGATE) u.apply(StatusEffects.boss);
            b.payload = null;
            if(b.payVector != null) b.payVector.setZero();
            warpFx.at(s[0], s[1], $Math.max(16, u.hitSize * 1.2));
            warpFx.at(b.x, b.y, b.block.size * 4);
            if(b.block == BOSSGATE){ warpFx.at(s[0], s[1], u.hitSize * 2.4); Effect.shake(8, 60, s[0], s[1]); }
            Sounds.shootLaser.at(s[0], s[1], 0.6);
        }; }
function $f9(b){ return (gates.remove(b)); }
function $f10(b){
            if(!here(b)) return;
            if(!$Vars.state.isPaused() && Mathf.chance(0.02 * $Time.delta)) Fx.unitCapKill.at(b.x, b.y);
            if(b.team != $Vars.player.team()) return;
            let font = Fonts.outline, data = font.getData(), ints = font.usesIntegerPositions();
            let sx = data.scaleX, sy = data.scaleY;
            $Draw.z(Layer.overlayUI);
            data.setScale(0.4 / Scl.scl(1));
            font.setUseIntegerPositions(false);
            font.setColor($Color.scarlet);
            font.draw("Unit cap reached", b.x, b.y + b.block.size * 4 + 10, Align.center);
            font.setColor($Color.white);
            data.setScale(sx, sy);
            font.setUseIntegerPositions(ints);
            $Draw.reset();
        }
function $c11(cam){ return b => {
            let f = b.isValid() && b.currentPlan != -1 ? b.fraction() : 0;
            if(f <= 0) return;
            if($Math.abs(b.x - cam.position.x) > cam.width / 2 + 80 || $Math.abs(b.y - cam.position.y) > cam.height / 2 + 80) return;
            let r = b.block.size * 8 * 0.3;
            $Draw.z(Layer.blockOver + 0.1);
            for(let i = 0; i < 3; i++){
                $Draw.color(VOID, PALE, f); $Draw.alpha(0.35 + 0.4 * f);
                $Lines.stroke(1.4);
                $Lines.swirl(b.x, b.y, r * (0.5 + i * 0.25), 0.25 + 0.1 * f, $Time.time * (2 + i) * (i % 2 == 0 ? 1 : -1));
            }
            $Draw.alpha(0.15 + 0.25 * f); Fill.circle(b.x, b.y, r * 0.45 * (0.6 + f * 0.4));
        }; }
