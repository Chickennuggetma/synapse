// v17.3: the photosensitivity warning. Shown every time the game starts with the mod on, until it is switched off (in the warning itself or in
// Settings > Synapse). It has no close button: "I acknowledge" starts a 10 second countdown, and only then it goes away. Real seconds, not game time.
(function(){
const KEY = "synapse-flashwarning", WAIT = 10000;
let dialog = null, since = -1, waiting = [];
Core.settings.defaults(KEY, true);
function left(){ return since < 0 ? WAIT : Math.max(0, WAIT - Time.timeSinceMillis(since)); }
function finish(){ let l = waiting; waiting = []; l.forEach(f => { try{ f(); }catch(e){ Log.err("[Synapse] after the warning: " + e); } }); }
function build(){
    let d = new BaseDialog("@synapse.flash.title"), w = Math.min(Core.graphics.getWidth() / Scl.scl(1) - 60, 560);
    d.cont.image(Icon.warning).color(Pal.accent).size(64).padBottom(10).row();
    d.cont.add("@synapse.flash.text").wrap().width(w).labelAlign(Align.center).row();
    d.cont.check("@synapse.flash.always", Core.settings.getBool(KEY, true), new Boolc({get: v => Core.settings.put(KEY, new java.lang.Boolean(v))})).padTop(18);
    let b = d.buttons.button("@synapse.flash.ok", Icon.ok, run(() => { if(since < 0) since = Time.millis(); })).size(340, 64).get();
    b.setDisabled(boolp(() => since >= 0));
    d.update(run(() => {
        if(since < 0) return;
        b.setText(Core.bundle.format("synapse.flash.wait", String(Math.ceil(left() / 1000))));
        if(left() <= 0 && d.isShown()){ d.hide(); }
    }));
    d.hidden(run(() => { dialog = null; finish(); }));
    return d;
}
function show(){ if(dialog != null) return; since = -1; dialog = build(); dialog.show(); }
// runs f once the warning is out of the way (at once if there is none)
function after(f){ if(dialog != null || (!Vars.headless && !started && Core.settings.getBool(KEY, true))) waiting.push(f); else f(); }
let started = false;
Events.on(EventType.ClientLoadEvent, () => { if(Vars.headless) return; Time.runTask(20, () => { try{ if(Core.settings.getBool(KEY, true)) show(); started = true; if(dialog == null) finish(); }catch(e){ started = true; Log.err("[Synapse] flash warning: " + e); finish(); } }); });
module.exports = {KEY: KEY, show: show, after: after, left: left, dialog: () => dialog, acknowledge: () => { if(since < 0) since = Time.millis(); }};
})();
