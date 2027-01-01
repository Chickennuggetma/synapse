// v23.5 (user): "a setting in the Synapse settings menu to toggle on or off all the joke events and joke content, like the bosses or the buildings. Make it so the game handles that automatically ... should not toggle off gulpo".
// One switch, settings key "synapse-jokes". Off: John Mindustry, Purple Francis and err leave the wave lists, the battlefield and the database; John's visits and the nuclear attack do not happen; the Comically large Mechanical
// drill and the Blood Canister can no longer be made. Nothing is unregistered, so saves always load, drills that already stand stay and work. On: every part comes back by itself (the ensure() of each boss).
(function(){
const UNITS = ["john-mindustry", "purple-francis", "err"], ITEMS = ["canister-blood"], BLOCKS = ["comically-large-mechanical-drill"], back = []; let was = null, t = 0, U = [], I = [], B = []; const stats = {left: 0, groups: 0};
const on = () => Core.settings.getBool("synapse-jokes", true), isJoke = type => U.indexOf(type) >= 0;
Events.on(EventType.ContentInitEvent, () => { let g = (L, f) => L.map(n => f("synapse-" + n)).filter(x => x != null); U = g(UNITS, n => Vars.content.unit(n)); I = g(ITEMS, n => Vars.content.item(n)); B = g(BLOCKS, n => Vars.content.block(n)); });
function show(yes){ U.forEach(x => { x.hidden = !yes; }); I.forEach(x => { x.hidden = !yes; }); B.forEach(x => { x.buildVisibility = yes ? BuildVisibility.shown : BuildVisibility.hidden; });
    try{ if(!Vars.headless && Vars.ui != null && Vars.ui.hudfrag != null && Vars.ui.hudfrag.blockfrag != null && Vars.state.isGame()) Vars.ui.hudfrag.blockfrag.rebuild(); }catch(e){ Log.err("[Synapse] jokes menu: " + e); } }
/** takes the joke bosses out of this map's waves and off the field; no explosion, no loot, they just are not there */
function sweep(){
    if(Vars.net.client() || !Vars.state.isGame()) return; let sp = Vars.state.rules.spawns; for(let i = sp.size - 1; i >= 0; i--) if(isJoke(sp.get(i).type)){ sp.remove(i); stats.groups++; }
    let out = []; Groups.unit.each(cons(u => { if(isJoke(u.type)) out.push(u); })); out.forEach(u => { Fx.smokeCloud.at(u.x, u.y); u.remove(); stats.left++; });
}
function apply(){ let y = on(); if(was === y) return; let first = was === null; was = y; if(!first || !y) show(y); if(y){ if(!first && Vars.state.isGame()) back.forEach(f => { try{ f(); }catch(e){ Log.err("[Synapse] jokes: " + e); } }); } else sweep(); }
Events.on(EventType.ClientLoadEvent, () => apply()); Events.on(EventType.WorldLoadEvent, () => { apply(); if(!on()) sweep(); }); Events.on(EventType.PlayEvent, () => { if(!on()) sweep(); });
Events.run(Trigger.update, () => { if((t += Time.delta) < 30) return; t = 0; try{ apply(); if(!on()) sweep(); }catch(e){ Log.err("[Synapse] jokes: " + e); } });
module.exports = {on: on, isJoke: isJoke, onBack: f => back.push(f), apply: apply, stats: stats};
})();
