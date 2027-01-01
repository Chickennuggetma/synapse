// v14.63: sounds were cutting each other off. In a big fight hundreds of guns fire the same few sounds; every play
// takes a voice, the mixer runs out and steals voices from whatever is playing (roars, explosions, music cues).
// Each one-shot sound used by a weapon, bullet, turret or unit now has at most a few copies playing at once
// (setMaxConcurrent - a new copy replaces the oldest only once that one has played a little while), and the same sound
// can't restart more than once every 35 ms. Looping sounds are left alone.
const $Vars = Vars, $Core = Core, $Math = Math;
(function(){
const LIMIT_GUN = 3, LIMIT_BIG = 5, INTERRUPT = 0.12, MIN_MS = 35;
let minField = null;
const TP = Packages.mindustry.world.blocks.defense.turrets;
function tune(s, big){
    if(s == null || s == Sounds.none) return;
    $t1(s, big);
}
let done = new java.util.HashSet();
function once(s, big){ if(s == null || done.contains(s)) return; done.add(s); tune(s, big); }
function bullet(b, d){
    if(b == null || d > 3) return;
    once(b.hitSound, true); once(b.despawnSound, true);
    bullet(b.fragBullet, d + 1);
}
Events.on(EventType.ClientLoadEvent, () => {
    $t2();
});
// v18.4.1 (wish: "when I paused or unpaused the game, all the sounds were very briefly playing at once, and pretty loud"): the engine stops the whole sound bus in the middle of every wave and
// starts it all again at full volume. Now every pause is soft: the sounds run on for a tenth of a second while they fade out, and come back in over a third of a second.
let V = 1, DUCK = 1, last = 1; const FALL = 0.12, RISE = 0.4;
const isPaused = () => { return $t3(); };
if(!$Vars.headless) $Core.app.post(() => $Core.app.addListener(extend(ApplicationListener, {update(){ return $t4(); }})));
module.exports = {duck: v => { DUCK = v; }, level: () => last, tune: tune, count: () => done.size()};
function $t1(s, big){ try{ $b1(s, big); }catch(e){} }
function $b1(s, big){
        s.setMaxConcurrent(big ? LIMIT_BIG : LIMIT_GUN);
        s.setMinConcurrentInterrupt(INTERRUPT);
        if(minField == null){ minField = java.lang.Class.forName("arc.audio.Sound", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("minInterval"); minField.setAccessible(true); }
        if(minField.getLong(s) < MIN_MS) minField.setLong(s, MIN_MS);
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] soundmix: " + e); } }
function $b2(){
        $Vars.content.units().each(cons($f5));
        $Vars.content.blocks().each(cons($f6));
        Log.info("[Synapse] soundmix: limited " + done.size() + " sounds");
    }
function $t3(){ try{ return $b3(); }catch(e){ return false; } }
function $b3(){ return $Vars.state.isPaused(); }
function $t4(){ try{ return $b4(); }catch(e){} }
function $b4(){
    let p = isPaused(), dt = $Math.min(0.05, $Core.graphics.getDeltaTime()); V = p ? $Math.max(0, V - dt / FALL) : $Math.min(1, V + dt / RISE);
    if(p && V > 0) $Core.audio.setPaused($Core.audio.soundBus.id, false);
    let v = V * V * DUCK; if(require("statfx").muted()){ last = -1; return; } if(v != last){ last = v; $Core.audio.setVolume($Core.audio.soundBus.id, v); }
}
function $f5(t){
            t.weapons.each(cons($f7));
            once(t.deathSound, true); once(t.stepSound, false);
        }
function $f6(b){
            if(b instanceof TP.Turret){
                once(b.shootSound, false); once(b.chargeSound, false);
                if(b instanceof TP.ItemTurret || b instanceof TP.LiquidTurret) b.ammoTypes.each($f8);
                if(b.shootType != null) bullet(b.shootType, 0);
            }
            once(b.destroySound, true); once(b.placeSound, false); once(b.breakSound, false);
        }
function $f7(w){ once(w.shootSound, false); once(w.chargeSound, false); bullet(w.bullet, 0); }
function $f8(k, bt){ return (bullet(bt, 0)); }
})();
