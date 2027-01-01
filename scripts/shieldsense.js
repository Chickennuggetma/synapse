// v18.1: units feel it when a shield of theirs is hit, not only their body (user). Counts what the shield lost, as a share of the unit's full health:
// the game's own shield (force fields give it too) is watched here, shields drawn by our scripts report with hit().
const $Time = Time;
(function(){
const vis = require("vis"); let S = {}, tick = 0, bad = 0, wake = null;
function st(id){ return S[id] || (S[id] = {sh: 0, lost: 0, arc: null, seen: 0}); }
/** a shield of unit u lost this much */
function hit(u, n){ if(u == null || !(n > 0)) return; let s = st(u.id), f = n / Math.max(1, u.maxHealth); s.lost += f; s.seen = $Time.time; if(s.lost > 0.02 && wake != null) wake(u, s.lost); }
/** what the unit has felt since it was last asked */
function take(u){ let s = S[u.id]; if(s === undefined) return 0; let v = s.lost; s.lost = 0; return v; }
let ARC = {}; function arcs(u){ let k = ARC[u.type.id]; if(k === undefined){ k = -1; u.type.abilities.each(cons($f2)); let l = u.type.abilities; for(let i = 0; i < l.size; i++) if(l.get(i) instanceof Packages.mindustry.entities.abilities.ShieldArcAbility) k = i; ARC[u.type.id] = k; } return k; }
Events.run(Trigger.update, () => { return $t1(); });
Events.on(EventType.WorldLoadEvent, () => { S = {}; });
module.exports = {hit: hit, take: take, onHit: f => { wake = f; }, bad: () => bad, peek: u => S[u.id]};
function $t1(){ try{ return $b1(); }catch(e){ if(bad++ < 3) Log.err("[Synapse] shield sense: " + e); } }
function $b1(){
    if(!Vars.state.isGame() || Vars.state.isPaused()) return; let now = $Time.time;
    vis.all($c3(now));
    if((tick -= $Time.delta) <= 0){ tick = 600; for(let id in S) if(now - S[id].seen > 1200) delete S[id]; }
}
function $f2(a){ }
function $c3(now){ return u => { let sh = u.shield, s = S[u.id]; if(sh > 0 || s !== undefined && s.sh > 0){ if(s === undefined) s = st(u.id); if(sh < s.sh - 0.5) hit(u, s.sh - sh); s.sh = sh; s.seen = now; } let k = arcs(u); if(k >= 0 && u.abilities.length > k){ let d = u.abilities[k].data; if(s === undefined) s = st(u.id); if(s.arc != null && d < s.arc - 0.5) hit(u, s.arc - d); s.arc = d; s.seen = now; } }; }
})();
