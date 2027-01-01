// v23.5 (user): "a setting in the Synapse settings menu to toggle on or off all the joke events and joke content, like the bosses or the buildings. Make it so the game handles that automatically ... should not toggle off gulpo".
// One switch, settings key "synapse-jokes". Off: John Mindustry, Purple Francis and err leave the wave lists, the battlefield and the database; John's visits and the nuclear attack do not happen; the Comically large Mechanical
// drill and the Blood Canister can no longer be made. Nothing is unregistered, so saves always load, drills that already stand stay and work. On: every part comes back by itself (the ensure() of each boss).
const $EventType = EventType, $Vars = Vars, $Log = Log;
(function(){
const UNITS = ["john-mindustry", "purple-francis", "err"], ITEMS = ["canister-blood"], BLOCKS = ["comically-large-mechanical-drill"], back = []; let was = null, t = 0, U = [], I = [], B = []; const stats = {left: 0, groups: 0};
const on = () => Core.settings.getBool("synapse-jokes", true), isJoke = type => U.indexOf(type) >= 0;
Events.on($EventType.ContentInitEvent, () => { let g = $f4; U = g(UNITS, $f5); I = g(ITEMS, $f6); B = g(BLOCKS, $f7); });
function show(yes){ U.forEach($c8(yes)); I.forEach($c9(yes)); B.forEach($c10(yes));
    $t1(); }
/** takes the joke bosses out of this map's waves and off the field; no explosion, no loot, they just are not there */
function sweep(){
    if($Vars.net.client() || !$Vars.state.isGame()) return; let sp = $Vars.state.rules.spawns; for(let i = sp.size - 1; i >= 0; i--) if(isJoke(sp.get(i).type)){ sp.remove(i); stats.groups++; }
    let out = []; Groups.unit.each(cons($c11(out))); out.forEach($f12);
}
function apply(){ let y = on(); if(was === y) return; let first = was === null; was = y; if(!first || !y) show(y); if(y){ if(!first && $Vars.state.isGame()) back.forEach($f13); } else sweep(); }
Events.on($EventType.ClientLoadEvent, () => apply()); Events.on($EventType.WorldLoadEvent, () => { apply(); if(!on()) sweep(); }); Events.on($EventType.PlayEvent, () => { if(!on()) sweep(); });
Events.run(Trigger.update, () => { if((t += Time.delta) < 30) return; t = 0; $t3(); });
module.exports = {on: on, isJoke: isJoke, onBack: f => back.push(f), apply: apply, stats: stats};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] jokes menu: " + e); } }
function $b1(){ if(!$Vars.headless && $Vars.ui != null && $Vars.ui.hudfrag != null && $Vars.ui.hudfrag.blockfrag != null && $Vars.state.isGame()) $Vars.ui.hudfrag.blockfrag.rebuild(); }
function $t2(f){ try{ $b2(f); }catch(e){ $Log.err("[Synapse] jokes: " + e); } }
function $b2(f){ f(); }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] jokes: " + e); } }
function $b3(){ apply(); if(!on()) sweep(); }
function $f4(L, f){ return (L.map($c14(f)).filter($f15)); }
function $f5(n){ return ($Vars.content.unit(n)); }
function $f6(n){ return ($Vars.content.item(n)); }
function $f7(n){ return ($Vars.content.block(n)); }
function $c8(yes){ return x => { x.hidden = !yes; }; }
function $c9(yes){ return x => { x.hidden = !yes; }; }
function $c10(yes){ return x => { x.buildVisibility = yes ? BuildVisibility.shown : BuildVisibility.hidden; }; }
function $c11(out){ return u => { if(isJoke(u.type)) out.push(u); }; }
function $f12(u){ Fx.smokeCloud.at(u.x, u.y); u.remove(); stats.left++; }
function $f13(f){ $t2(f); }
function $c14(f){ return n => f("synapse-" + n); }
function $f15(x){ return (x != null); }
})();
