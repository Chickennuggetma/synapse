// v17.0: (1) your core can't be hurt, hit or killed in sandbox; (2) sandbox mode for the campaign, behind three warnings; (3) ask(): settings that
// warn before they switch on (also used by sectors.js).
const $Core = Core, $Vars = Vars;
(function(){
const boolc = f => new Boolc({get: f}), CAMP = "synapse-campsandbox"; let camp = () => $Core.settings.getBool(CAMP, false), forced = false, locks = null;
const sandbox = () => { let r = $Vars.state.rules; return $Vars.state.isGame() && !r.editor && (r.infiniteResources && !r.pvp || String(r.modeName) == "sandbox"); };
const safe = b => b.team == ($Vars.headless ? $Vars.state.rules.defaultTeam : $Vars.player.team()) && sandbox();
Events.on(EventType.ContentInitEvent, () => { $Vars.content.blocks().each(cons($f2)); });
let t = 0;
Events.run(Trigger.update, () => { if((t += Time.delta) < 20 || !$Vars.state.isGame()) return; t = 0; if(sandbox() && !$Vars.net.client()) ($Vars.headless ? $Vars.state.rules.defaultTeam : $Vars.player.team()).cores().each(cons($f3)); campaign(); });
// ---------------------------------------------------------------- sandbox in the campaign: everything unlocked in memory only, nothing is written to your progress
function field(){ let f = java.lang.Class.forName("mindustry.ctype.UnlockableContent", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("unlocked"); f.setAccessible(true); return f; }
function openAll(on){
    let f = field(); if(on && locks == null){ locks = []; $Vars.content.each(cons($c4(f))); }
    else if(!on && locks != null){ locks.forEach($c5(f)); locks = null; } else return; if(!$Vars.headless) $t1(); }
function campaign(){
    if($Vars.net.client()) return; let c = $Vars.state.isCampaign(), r = $Vars.state.rules;
    if(c && camp()){ if(!r.infiniteResources || String(r.tags.get("synapse-campsandbox", "")) == ""){ r.infiniteResources = true; r.tags.put(CAMP, "1"); } openAll(true); }
    else{ openAll(false); if(c && r.tags.containsKey(CAMP)){ r.tags.remove(CAMP); r.infiniteResources = false; } } }
/** a tick box that asks every question in `texts` before it switches on */
function ask(table, key, name, texts, done){
    let box = null; box = table.check(name, $Core.settings.getBool(key, false), boolc(v => {
        if(!v){ $Core.settings.put(key, java.lang.Boolean.valueOf(false)); if(done) done(false); return; }
        box.setChecked(false); let i = 0, next = () => { if(i >= texts.length){ $Core.settings.put(key, java.lang.Boolean.valueOf(true)); box.setChecked(true); if(done) done(true); return; } let s = texts[i++]; $Vars.ui.showCustomConfirm("Warning " + i + " of " + texts.length, s, i == texts.length ? "Turn it on" : "I understand", "Cancel", run(() => $Core.app.post(run(next))), run($f6)); };
        next(); })).left().padTop(4).get(); table.row(); }
const setting = (key, name, texts, done) => extend(SettingsMenuDialog.SettingsTable.Setting, key, {add(t){ ask(t, key, name, texts, done); }});
module.exports = {sandbox: sandbox, safe: safe, setting: setting, campaign: campaign, openAll: openAll, KEY: CAMP,
    prefs: t => { t.pref(setting(CAMP, "Sandbox mode in the campaign", ["This turns the campaign into a sandbox: free building, every block and unit open, and the sandbox panel. It is meant for testing.", "[scarlet]It will spoil most of the content[] and can ruin the campaign for you. New players should leave it off.", "What you build and capture this way stays in your sectors, even after you turn it off. Your research is not changed. Turn it on?"])); }};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ $Vars.ui.hudfrag.blockfrag.rebuild(); }
function $f2(b){
    if(!(b instanceof CoreBlock) || String(b.name).indexOf("spar") >= 0) return;
    b.buildType = prov($c7(b));
}
function $f3(c){ if(c.health < c.maxHealth) c.health = c.maxHealth; }
function $c4(f){ return c => { if(c instanceof UnlockableContent && !f.getBoolean(c)){ locks.push(c); f.setBoolean(c, true); } }; }
function $c5(f){ return c => f.setBoolean(c, $Core.settings.getBool(c.name + "-unlocked", false)); }
function $f6(){}
function $c7(b){ return () => extend(CoreBlock.CoreBuild, b, {
        collide(o){ return safe(this) ? false : this.super$collide(o); }, collision(o){ return safe(this) ? false : this.super$collision(o); },
        damage(a, c, d){ if(safe(this)) return; if(d !== undefined) this.super$damage(a, c, d); else if(c !== undefined) this.super$damage(a, c); else this.super$damage(a); },
        damagePierce(a, c){ if(safe(this)) return; if(c !== undefined) this.super$damagePierce(a, c); else this.super$damagePierce(a); },
        kill(){ if(!safe(this)) this.super$kill(); }, killed(){ if(!safe(this)) this.super$killed(); }
    }); }
})();
