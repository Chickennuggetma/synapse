// v19.0.1: "Cannot read field accel because this.type is null" (Bullet.update). The game puts a removed bullet back on a shelf to use it again. A bullet still
// counts as "in the world" while its last blast goes off; if that blast sets something off that removes the same bullet once more (a shield, a hook, a claw),
// it lands on the shelf twice, two guns are later handed the same bullet, and the game crashes when the first of them is done with it.
// So, just before the shelf is filled each frame, everything that is listed twice is listed once, and nothing that is flying again goes on the shelf at all.
const seen = new ObjectSet(); let list = null, stats = {twice: 0, alive: 0, who: {}}; const again = boolf(o => { if(!o.isAdded()) return false; stats.alive++; return true; });
function check(){
    if(list == null || list.size == 0) return; list.removeAll(again); if(list.size < 2) return; seen.clear(4096); seen.addAll(list); if(seen.size == list.size) return;
    stats.twice += list.size - seen.size; if(module.exports.watch){ let s = new ObjectSet(); list.each(cons($c3(s))); }
    list.clear(); seen.each(cons($f4)); seen.clear();
}
Events.on(EventType.ClientLoadEvent, () => Core.app.post(run($f5)));
module.exports = {stats: stats, watch: false, check: check, ready: () => list != null};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] onefree: " + e); } }
function $b1(){
    list = Reflect.get(Packages.mindustry.gen.Groups, "freeQueue"); Events.run(Trigger.beforeGameUpdate, $f6);
}
function $t2(){ try{ $b2(); }catch(e){ list = null; Log.err("[Synapse] onefree: " + e); } }
function $b2(){ check(); }
function $c3(s){ return o => { if(!s.add(o) && o.type != null){ let n = o.type.getClass().getSimpleName() + " dmg " + o.damage + " of " + (o.owner && o.owner.type ? o.owner.type.name : o.owner); stats.who[n] = (stats.who[n] || 0) + 1; } }; }
function $f4(o){ list.add(o); }
function $f5(){ $t1(); }
function $f6(){ $t2(); }
