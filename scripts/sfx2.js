const $Time = Time, $EventType = EventType, $Vars = Vars, $Math = Math;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.50: sound effects made with ElevenLabs (sounds/*.ogg, prompts in tools/sfx_prompts.json). Looping sounds are set in
// the hjson (loopSound / ambientSound / shootSound / placeSound / stepSound); this script plays the event sounds:
//  * Apache: chaingun spin-up when it opens fire, a launch thump on its nukes (throttled), the reload clank at 500 shots
//  * err: a tearing arrival and glitch bursts while it lives;  Culmination: a roar when it appears, a chain of
//    explosions when it dies;  every boss: a warning horn when it appears;  the Boss Warp Gate: a portal whoom
//  * support buffs: a chime when your own unit gains a buff, a surge when anything gains Hyperdrive
//  * enemy builders starting a block, Warden walls soaking a laser
// ui(name) plays a sound without position (Codex, upgrade button, neural command).
(function(){
let kit = require("kit");
let AP = null, BB = null;
try{ AP = require("apache"); }catch(e){}
try{ BB = require("bossbar"); }catch(e){}
let last = {};
function ok(key, gap){ let t = $Time.millis(); if(last[key] != null && t - last[key] < gap) return false; last[key] = t; return true; }
function at(name, x, y, vol, pitch){ $t1(name, x, y, pitch, vol); }
function ui(name, vol, gap){ $t2(name, gap, vol); }

let apache = null, err = null, cul = null, bossT = new ObjectSet(), hyper = null, buffs = new ObjectSet();
let seen = new IntSet(), shots = {}, idle = {}, rl = {}, gl = {};
// v14.53: the chaingun spin is a seamless loop that runs the whole time the Apache is firing (one SoundLoop per Apache)
const SoundLoop = Packages.mindustry.audio.SoundLoop;
let loops = {};
const ERRN = ["err-glitch", "err-error-chime", "err-modem-screech", "err-buffer-stutter", "err-static-burst", "err-cartridge-crash", "err-drive-failure", "err-glitch-drop"];
Events.on($EventType.ContentInitEvent, () => {
    apache = $Vars.content.unit("synapse-apache"); err = $Vars.content.unit("synapse-err"); cul = $Vars.content.unit("synapse-culmination");
    $t3();
    hyper = $Vars.content.statusEffect("synapse-buff-hyperdrive");
    $Vars.content.statusEffects().each(cons($f12));
});
let warm = 60;
Events.on($EventType.WorldLoadEvent, () => { seen.clear(); shots = {}; idle = {}; rl = {}; gl = {}; warm = 60; for(let k in loops){ $t4(k); } loops = {}; });

let mine = {};   // status names the player's unit had last check
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.headless) return;
    $t5();
});

Events.on($EventType.UnitDestroyEvent, e => {
    $t6(e);
});
Events.on($EventType.UnitCreateEvent, e => {
    $t7(e);
});
Events.on($EventType.BlockBuildBeginEvent, e => {
    return $t8(e);
});
Events.on($EventType.BuildDamageEvent, e => {
    return $t9(e);
});

module.exports = {ui: ui, at: at};
function $t1(name, x, y, pitch, vol){ try{ $b1(name, x, y, pitch, vol); }catch(e){} }
function $b1(name, x, y, pitch, vol){ kit.sound(name).at(x, y, pitch || Mathf.random(0.94, 1.06), vol || 1); }
function $t2(name, gap, vol){ try{ $b2(name, gap, vol); }catch(e){} }
function $b2(name, gap, vol){ if(ok("ui-" + name, gap || 300)) kit.sound(name).play(vol || 0.8); }
function $t3(){ try{ $b3(); }catch(e){} }
function $b3(){ let B = BB.bosses; for(let k in B){ let t = $Vars.content.unit(k); if(t != null) bossT.add(t); } }
function $t4(k){ try{ $b4(k); }catch(e){} }
function $b4(k){ loops[k].stop(); }
function $t5(){ try{ $b5(); }catch(e){ Log.err("[Synapse] sfx2: " + e); } }
function $b5(){
        if(warm > 0) warm--;
        if(hyper != null) vis.sick($f13);
        vis.of("sfx2", $f14, $f15);
        let pu = $Vars.player.unit();
        if(pu != null && !pu.dead){
            let now = {}, gained = false;
            buffs.each(cons(s => { if(pu.hasEffect(s)){ now[s.name] = true; if(!mine[s.name]) gained = true; } }));
            if(gained) ui("buff-chime", 0.5, 2000);
            mine = now;
        }
        if($Math.random() < 0.01){ for(let k in shots){ let un = Groups.unit.getByID(+k); if(un == null || un.dead){ delete shots[k]; delete idle[k]; delete rl[k]; delete gl[k]; if(loops[k]){ loops[k].stop(); delete loops[k]; } } } }
    }
function $t6(e){ try{ $b6(e); }catch(x){} }
function $b6(e){ if(!$Vars.headless && e.unit.type == cul) kit.big("culmination-death", 4000).at(e.unit.x, e.unit.y, 1, 3); }
function $t7(e){ try{ $b7(e); }catch(x){} }
function $b7(e){ if(!$Vars.headless && e.spawner != null && e.spawner.block.name.indexOf("warp-gate") >= 0) at("warp-gate", e.spawner.x, e.spawner.y, 1.4); }
function $t8(e){ try{ return $b8(e); }catch(x){} }
function $b8(e){
        if($Vars.headless || e.breaking || e.team == $Vars.player.team() || e.unit == null) return;
        if(e.team == $Vars.state.rules.waveTeam && ok("ebuild", 1500)) at("enemy-build", e.tile.worldx(), e.tile.worldy(), 0.7);
    }
function $t9(e){ try{ return $b9(e); }catch(x){} }
function $b9(e){
        if($Vars.headless || e.source == null || e.build == null || e.build.block.name.indexOf("warden") < 0) return;
        let bt = e.source.type;
        if((bt instanceof LaserBulletType || bt instanceof ContinuousLaserBulletType || bt instanceof ContinuousFlameBulletType || bt instanceof LightningBulletType) && ok("warden", 350))
            at("warden-block", e.build.x, e.build.y, 0.8);
    }
function $t10(u){ try{ $b10(u); }catch(e){} }
function $b10(u){ kit.big("culmination-roar", 4000).at(u.x, u.y, 0.9, 3); }
function $t11(u){ try{ $b11(u); }catch(e){} }
function $b11(u){ let st = AP.state()[u.id]; let r = st != null && st.rl > 0; if(r && !rl[u.id]) at("apache-reload", u.x, u.y, 1.5); rl[u.id] = r; }
function $f12(s){ if(s.name.indexOf("synapse-buff-") == 0) buffs.add(s); }
function $f13(u){ if(!u.dead && u.hasEffect(hyper) && ok("hyper" + u.id, 30000)) at("hyperdrive", u.x, u.y, 0.8); }
function $f14(t){ return (t == err || t == cul || t == apache || bossT.contains(t)); }
function $f15(u){
            if(u.dead) return;
            let t = u.type, fresh = seen.add(u.id);
            if(fresh && warm <= 0){
                if(t == err) at("err-spawn", u.x, u.y, 1.6);
                else if(t == cul){ $t10(u); }
                if(bossT.contains(t) || t == cul) ui("boss-warning", 0.7, 4000);
            }
            if(t == apache && u.mounts.length > 0){
                let m = u.mounts[0], s = m.totalShots, p = shots[u.id];
                if(p != null && s > p){
                    if((idle[u.id] || 0) > 90) at("apache-chaingun-spin", u.x, u.y, 1.4);
                    idle[u.id] = 0;
                    if(ok("nuke" + u.id, 220)) at("apache-nuke-launch", u.x, u.y, 0.55);
                }else idle[u.id] = (idle[u.id] || 0) + $Time.delta;
                shots[u.id] = s;
                $t11(u);
                let lp = loops[u.id]; if(lp == null){ try{ lp = loops[u.id] = new SoundLoop(kit.sound("apache-chaingun-loop"), 1.3); }catch(e){} }
                if(lp != null) lp.update(u.x, u.y, (idle[u.id] || 0) < 12 && !rl[u.id], 1);
            }
            if(t == err){
                gl[u.id] = (gl[u.id] || 120) - $Time.delta;
                // v14.53: a different error noise almost all the time (every 0.4-1.3 s)
                if(gl[u.id] <= 0){ gl[u.id] = 24 + $Math.random() * 54; at(ERRN[$Math.floor($Math.random() * ERRN.length)], u.x, u.y, 1.1, Mathf.random(0.6, 1.4)); }
            }
        }
})();
