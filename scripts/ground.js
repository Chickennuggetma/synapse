// v18.7 (user: "The ground should be reset to how it was after every match. So boats don't explode instantly if the ground is altered beneath them"): while a match runs in an arena, every tile whose
// floor, overlay, rock or wall changes (Vulcan's magma, the Culmination's flesh and craters ...) is remembered as it was, and put back when the match is over. What a player paints with the sandbox
// tools is meant to stay (own()).
const $EventType = EventType;
(function(){
let was = {}, n = 0, on = () => false, busy = false, stats = {back: 0, last: 0}, keepers = {}, bad = 0;
const slot = t => { let k = t.pos(); if(keepers[k]) return null; let q = was[k]; if(q === undefined){ q = was[k] = {t: t, f: null, o: null, b: null}; n++; } return q; };
const oops = e => { if(bad++ < 5) Log.err("[Synapse] ground: " + e); }, rec = () => !busy && !Vars.net.client() && on();
Events.on($EventType.TileFloorChangeEvent, e => { return $t1(e); });
Events.on($EventType.TileOverlayChangeEvent, e => { return $t2(e); });
Events.on($EventType.TilePreChangeEvent, e => { return $t3(e); });
function forget(){ was = {}; n = 0; keepers = {}; }
Events.on($EventType.WorldLoadEvent, forget); Events.on($EventType.ResetEvent, forget);
/** everything back to how it was before the match */
function reset(){
    if(n == 0){ keepers = {}; return 0; } let l = was, c = 0; was = {}; n = 0; busy = true;
    try{
        for(let k in l){ let q = l[k], t = q.t; if(q.f != null && t.floor() != q.f || q.o != null && t.overlay() != q.o){ t.setFloorNet(q.f != null ? q.f : t.floor(), q.o != null ? q.o : t.overlay()); c++; } }
        for(let k in l){ let q = l[k], t = q.t; if(q.b != null && t.build == null && t.block() == Blocks.air){ t.setNet(q.b); c++; } }
    }catch(x){ oops(x); }
    busy = false; keepers = {}; stats.back += c; stats.last = c; return c;
}
module.exports = {reset: reset, setOn: f => { on = f; }, own: t => { if(t == null || !on()) return; let k = t.pos(); keepers[k] = true; if(was[k] !== undefined){ delete was[k]; n--; } }, changed: () => n, stats: stats};
function $t1(e){ try{ return $b1(e); }catch(x){ oops(x); } }
function $b1(e){ if(!rec()) return; let q = slot(e.tile); if(q != null && q.f == null) q.f = e.previous; }
function $t2(e){ try{ return $b2(e); }catch(x){ oops(x); } }
function $b2(e){ if(!rec()) return; let q = slot(e.tile); if(q != null && q.o == null) q.o = e.previous; }
function $t3(e){ try{ return $b3(e); }catch(x){ oops(x); } }
function $b3(e){ if(!rec()) return; let t = e.tile, b = t.block(); if(t.build != null || b == Blocks.air || !(b.isStatic() || b instanceof Prop)) return; let q = slot(t); if(q != null && q.b == null) q.b = b; }
})();
