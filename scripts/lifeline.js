// v23.2: a Fuse was seen frozen in the middle of a shot: its three shrapnel spikes stayed in the air for good and the turret never fired again, although the
// rest of the game went on. Nobody could make it happen on purpose, so this looks after it: about once a second it checks that every turret and every shot is
// still being updated by the game. What has stopped is started again (turrets) or taken away (shots), with a line in the log that says what it was.
const $Groups = Groups, $Vars = Vars;
(function(){
const EVERY = 60, P = Packages.mindustry.entities.bullet, stats = {shots: 0, ghosts: 0, turrets: 0, numbers: 0, looks: 0};
let acc = 0, was = {}, beat = {}, field = null, told = 0;
const say = m => { if(told++ < 12) Log.warn("[Synapse] lifeline: " + m); };
const held = t => t instanceof P.ContinuousBulletType || t instanceof P.PointLaserBulletType;        // their guns hold them at one age on purpose
const nameOf = o => { return $t1(o); };
/** out of every list, without going back on the shelf (somebody may still hold it) */
function drop(b){ if(b.isAdded()){ b.hit = true; b.remove(); } $Groups.bullet.remove(b); $Groups.draw.remove(b); }
function shots(){
    let G = $Groups.bullet, D = $Groups.draw, n = G.size(), now = {}, ids = {}, bad = []; if(n > 3000 || D.size() > 9000){ was = {}; return; }
    for(let i = 0; i < n; i++){
        let b = G.index(i), id = b.id, t = b.time, w = was[id]; ids[id] = true; if(b.type == null || held(b.type)) continue;
        if(w !== undefined && w.b == b && w.t == t && w.x == b.x && w.y == b.y || t != t){ let k = w === undefined ? 1 : w.k + 1; if(k >= 2) bad.push(b); now[id] = {b: b, t: t, x: b.x, y: b.y, k: k}; }
        else now[id] = {b: b, t: t, x: b.x, y: b.y, k: 0};
    }
    was = now;
    for(let i = D.size() - 1; i >= 0; i--){ let b = D.index(i); if(b instanceof Bullet && !ids[b.id]){ stats.ghosts++; say("a shot of " + nameOf(b.owner) + " was drawn but no longer in the game"); D.remove(b); } }
    bad.forEach($f3);
}
function turrets(){
    let now = {}; if(field == null){ field = java.lang.Class.forName("mindustry.gen.Building", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("timeScaleDuration"); field.setAccessible(true); }      // counts down in every update of a building
    $Vars.state.teams.present.each(cons($c4(now))); beat = now;
}
const look = () => { stats.looks++; shots(); if(!$Vars.net.client()) turrets(); };
Events.run(Trigger.afterGameUpdate, () => { if((acc += Time.delta) < EVERY) return; acc = 0; if($Vars.state.isEditor()) return; $t2(); });
[EventType.WorldLoadEvent, EventType.ResetEvent].forEach(e => Events.on(e, $f5));
module.exports = {stats: stats, look: look};
function $t1(o){ try{ return $b1(o); }catch(e){ return "?"; } }
function $b1(o){ return o == null ? "nobody" : String(o.block ? o.block.name : o.type.name); }
function $t2(){ try{ $b2(); }catch(e){ if(!stats.err) Log.err("[Synapse] lifeline: " + e); stats.err = String(e); } }
function $b2(){ look(); }
function $f3(b){ stats.shots++; say("a shot of " + nameOf(b.owner) + " stood still at " + b.time + " of " + b.lifetime + ", in the game: " + b.isAdded()); drop(b); }
function $c4(now){ return d => { let l = $Vars.indexer.getFlagged(d.team, BlockFlag.turret); for(let i = 0; i < l.size && i < 1500; i++){
        let b = l.get(i), id = b.id; if(b.block.update == false || b.dead || $Vars.world.build(b.tile.x, b.tile.y) != b) continue;
        if(b.reloadCounter !== undefined && !isFinite(b.reloadCounter)){ b.reloadCounter = 0; stats.numbers++; say(nameOf(b) + " had lost count of its reload"); }
        let v = field.getFloat(b), w = beat[id], k = w !== undefined && w.v == v && Math.abs(v) < 1e7 ? w.k + 1 : 0;
        if(k >= 2){ stats.turrets++; say(nameOf(b) + " was no longer updated, in the game: " + b.isAdded()); if(b.isAdded()){ $Groups.build.remove(b); b.setIndex__build($Groups.build.addIndex(b)); }else b.add(); k = 0; }
        now[id] = {v: v, k: k};
    } }; }
function $f5(){ was = {}; beat = {}; acc = 0; }
})();
