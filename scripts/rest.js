// v23.1 (user): the game rests while it is paused and nobody touches it. Paused, Mindustry still draws and thinks at full speed; here the main
// loop sleeps between frames instead: 8 frames a second after 4 idle seconds, 3 after 30. Any key, click, scroll or mouse movement wakes it at once
// (within one of those frames). Not in multiplayer, not on servers, not while a menu is animating a download or a text is being typed.
const $Vars = Vars, $Core = Core;
(function(){
const FIRST = 4000, DEEP = 30000; let last = 0, mx = -1, my = -1, level = 0, scr = false, forced = null;
const loading = () => { let f = $Vars.ui.loadfrag; return f != null && (typeof f.shown == "function" ? f.shown() == true : f.shown === true); };
const now = () => java.lang.System.currentTimeMillis();
Events.on(EventType.ClientLoadEvent, () => { $t1(); });
module.exports = {level: () => level, wake: () => { last = now(); }, back: ms => { last -= ms; }};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] rest: " + e); } }
function $b1(){
    last = now(); $Core.input.addProcessor(extend(InputProcessor, {scrolled(x, y){ last = now(); return false; }, keyDown(k){ last = now(); return false; }, touchDown(x, y, p, b){ last = now(); return false; }}));
    $Core.app.addListener(extend(ApplicationListener, {
        update(){
            let t = now(), x = $Core.input.mouseX(), y = $Core.input.mouseY(); if(x != mx || y != my || $Core.input.isTouched() || $Core.input.keyDown(KeyCode.anyKey)){ mx = x; my = y; last = t; }
            let idle = !$Vars.state.isMenu() && $Vars.state.isPaused() && !$Vars.net.active() && !$Core.scene.hasField() && !loading(); if(!idle && forced == null) last = t;
            level = t - last > DEEP ? 2 : t - last > FIRST ? 1 : 0; if(level > 0) java.lang.Thread.sleep(level == 2 ? 320 : 120); },
        resume(){ last = now(); }, resize(w, h){ last = now(); }
    }));
}
})();
