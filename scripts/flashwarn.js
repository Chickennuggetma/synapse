// v17.3: the photosensitivity warning. Shown every time the game starts with the mod on, until it is switched off (in the warning itself or in
// Settings > Synapse). It has no close button: "I acknowledge" starts a 10 second countdown, and only then it goes away. Real seconds, not game time.
const $Core = Core, $Math = Math, $Time = Time;
(function(){
const KEY = "synapse-flashwarning", WAIT = 10000;
let dialog = null, since = -1, waiting = [];
$Core.settings.defaults(KEY, true);
function left(){ return since < 0 ? WAIT : $Math.max(0, WAIT - $Time.timeSinceMillis(since)); }
function finish(){ let l = waiting; waiting = []; l.forEach($f3); }
function build(){
    let d = new BaseDialog("@synapse.flash.title"), w = $Math.min($Core.graphics.getWidth() / Scl.scl(1) - 60, 560);
    d.cont.image(Icon.warning).color(Pal.accent).size(64).padBottom(10).row();
    d.cont.add("@synapse.flash.text").wrap().width(w).labelAlign(Align.center).row();
    d.cont.check("@synapse.flash.always", $Core.settings.getBool(KEY, true), new Boolc({get: $f4})).padTop(18);
    let b = d.buttons.button("@synapse.flash.ok", Icon.ok, run($f5)).size(340, 64).get();
    b.setDisabled(boolp($f6));
    d.update(run($c7(b, d)));
    d.hidden(run($f8));
    return d;
}
function show(){ if(dialog != null) return; since = -1; dialog = build(); dialog.show(); }
// runs f once the warning is out of the way (at once if there is none)
function after(f){ if(dialog != null || (!Vars.headless && !started && $Core.settings.getBool(KEY, true))) waiting.push(f); else f(); }
let started = false;
Events.on(EventType.ClientLoadEvent, () => { if(Vars.headless) return; $Time.runTask(20, $f9); });
module.exports = {KEY: KEY, show: show, after: after, left: left, dialog: () => dialog, acknowledge: () => { if(since < 0) since = $Time.millis(); }};
function $t1(f){ try{ $b1(f); }catch(e){ Log.err("[Synapse] after the warning: " + e); } }
function $b1(f){ f(); }
function $t2(){ try{ $b2(); }catch(e){ started = true; Log.err("[Synapse] flash warning: " + e); finish(); } }
function $b2(){ if($Core.settings.getBool(KEY, true)) show(); started = true; if(dialog == null) finish(); }
function $f3(f){ $t1(f); }
function $f4(v){ return ($Core.settings.put(KEY, new java.lang.Boolean(v))); }
function $f5(){ if(since < 0) since = $Time.millis(); }
function $f6(){ return (since >= 0); }
function $c7(b, d){ return () => {
        if(since < 0) return;
        b.setText($Core.bundle.format("synapse.flash.wait", String($Math.ceil(left() / 1000))));
        if(left() <= 0 && d.isShown()){ d.hide(); }
    }; }
function $f8(){ dialog = null; finish(); }
function $f9(){ $t2(); }
})();
