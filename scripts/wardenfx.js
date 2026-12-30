// v14.45: Warden blocks really stop lasers and fire.
//  * Lasers: every laser bullet in the game is made absorbable (laserAbsorb = true). Many Synapse lasers - the Ragnarok
//    warheads' frag lasers among them - had it off, so they passed straight through Warden and plastanium walls.
//  * Fire: Warden blocks are fireproof (fires on them go out at once), and an incendiary blast cannot start fires
//    on the far side of a Warden block: when a bullet that spreads fire ends, fires that appear around it in the next
//    moments are put out if the line from the blast to them crosses an enemy Warden block.
(function(){
const INC = {};                 // bullet type id -> incendiary spread
Events.on(EventType.ContentInitEvent, () => {
    let n = 0;
    Vars.content.bullets().each(cons(b => {
        try{ if(b.laserAbsorb === false){ b.laserAbsorb = true; n++; } }catch(e){}
        if(b.incendAmount > 0 || b.makeFire) INC[b.id] = Math.max(16, b.incendSpread || 0);
    }));
    Log.info("[Synapse] Warden: " + n + " laser bullets made absorbable");
});
function isWarden(build){ return build != null && build.block.name.indexOf("synapse-warden") == 0; }
let live = {}, sources = [], fireHw = -1, tick = 0;
const DBG = {removed: 0, fireproof: 0, sources: 0, last: null};
Events.on(EventType.WorldLoadEvent, () => { live = {}; sources = []; fireHw = -1; });
function blocked(s, f){
    let hit = false;
    World.raycastEachWorld(s.x, s.y, f.x, f.y, (cx, cy) => {
        let t = Vars.world.tile(cx, cy);
        if(t != null && t.build != null && isWarden(t.build) && t.build.team != s.team && !(t.build.tile == f.tile)){ hit = true; return true; }
        return false;
    });
    return hit;
}
Events.run(Trigger.update, () => {
    try{
        if(!Vars.state.isPlaying() || Vars.net.client()) return;
        // incendiary bullets in flight; the ones that just ended become fire sources for 30 ticks
        let seen = {}, now = Time.time;
        for(let i = 0; i < Groups.bullet.size(); i++){
            let b = Groups.bullet.index(i), sp = INC[b.type.id];
            if(sp == null) continue;
            seen[b.id] = true;
            live[b.id] = {x: b.x, y: b.y, team: b.team, r: sp + 24, t: now};
        }
        for(let id in live) if(!seen[id]){ let s = live[id]; s.t = now; sources.push(s); DBG.sources++; DBG.last = s; delete live[id]; }
        if(sources.length > 0) sources = sources.filter(s => now - s.t < 30);
        if(++tick % 2 != 0) return;
        let maxId = fireHw;
        Groups.sync.each(cons(f => {                                          // fires live in the sync group (no Groups.fire)
            if(!(f instanceof Firec) || f.tile == null) return;
            if(isWarden(f.tile.build)){ f.remove(); DBG.fireproof++; return; }                 // fireproof
            if(f.id <= fireHw) return;
            if(f.id > maxId) maxId = f.id;
            for(let k = 0; k < sources.length; k++){
                let s = sources[k];
                if(Mathf.dst(s.x, s.y, f.x, f.y) <= s.r && blocked(s, f)){ f.remove(); DBG.removed++; return; }
            }
        }));
        fireHw = maxId;
    }catch(e){ Log.err("[Synapse] Warden fire: " + e); }
});
module.exports = {dbg: DBG};
})();
