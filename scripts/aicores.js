// v15.08: AI teams with a core expand and upgrade their cores (setting "synapse-aicores", on by default), following
// the core tier ladder: Spark, Kernel, Shard, Foundation, Nucleus, Vanguard, Monolith, Paragon, Apotheosis.
//  - Upgrade: at most every 3 minutes, if the team can pay for the NEXT tier, its best core is rebuilt one tier up (never a skip).
//    On wave maps the tier is also capped by the wave (+1 tier per 12 waves above the Shard), and in the campaign by
//    the player's research (one tier above the best core the player has unlocked).
//  - Otherwise, once a minute:
//  - Expand: when it can also pay, it builds a new core of a tier no higher than its best one, 24-40 tiles from its
//    existing cores, on clear dry ground, away from other teams' buildings (at most 2 + tier cores in all).
// Players' teams, the Spar and derelict blocks are never touched. Costs come out of the team's core like a player build.
const $Vars = Vars, $Math = Math;
(function(){
const KEY = "synapse-aicores", EVERY = 3600;
const ORDER = ["synapse-core-spark", "synapse-core-kernel", "core-shard", "core-foundation", "core-nucleus", "synapse-core-vanguard",
    "synapse-core-monolith", "synapse-core-paragon", "synapse-core-apotheosis"];
let tick = 0, LADDER = null, SINCE = {}, UP_EVERY = 3, STATS = {upgrades: 0, expansions: 0, checks: 0};
const ladder = () => LADDER || (LADDER = ORDER.map($f2).filter($f3));
const free = b => b == Blocks.air || b.alwaysReplace;      // v15.09: a boulder never stopped a player, so it does not stop the AI either
const tierOf = b => ladder().indexOf(b);
function aiTeam(d){
    let t = d.team;
    if(t == Team.derelict || !d.hasCore() || d.players.size > 0) return false;
    if($Vars.state.rules.tags.containsKey("synapse-level")) return false;   // v23.3: the mod's own levels are complete as they are
    if(t.id >= 13 && t.id <= 16) return false;                        // the Spar
    if($Vars.player != null && $Vars.player.team() == t) return false;
    let r = $Vars.state.rules, tr = r.teams.get(t);
    return t == r.waveTeam || t.isAI() || tr.rtsAi || tr.buildAi;
}
function waveCap(){
    let r = $Vars.state.rules, cap = r.waves ? 2 + $Math.floor($Vars.state.wave / 12) : 99;
    // in the campaign the enemy never outgrows the player's own research: one tier above the best core the player has
    if($Vars.state.isCampaign()){ let best = 2; ladder().forEach((b, i) => { if(b.unlockedNow()) best = $Math.max(best, i); }); cap = $Math.min(cap, best + 1); }
    return cap;
}
function pay(core, b){
    let m = $Vars.state.rules.buildCostMultiplier;
    if($Vars.state.rules.teams.get(core.team).infiniteResources) return true;
    if(!core.items.has(b.requirements, m)) return false;
    for(let i = 0; i < b.requirements.length; i++) core.items.remove(b.requirements[i].item, $Math.round(b.requirements[i].amount * m));
    return true;
}
function clearArea(b, x, y, team){
    let off = $Math.floor((b.size - 1) / 2), ok = true;
    for(let dx = -off - 2; dx < b.size - off + 2 && ok; dx++) for(let dy = -off - 2; dy < b.size - off + 2 && ok; dy++){
        let t = $Vars.world.tile(x + dx, y + dy);
        if(t == null){ ok = false; break; }
        let inner = dx >= -off && dx < b.size - off && dy >= -off && dy < b.size - off;
        if(inner && (t.build != null || !free(t.block()) || t.floor().isDeep() || t.floor().solid || t.floor() == Blocks.space)) ok = false;
        if(t.build != null && t.build.team != team) ok = false;
    }
    if(!ok) return false;
    // not on another team's doorstep
    let near = false;
    $Vars.state.teams.present.each(cons(o => { if(o.team != team) o.cores.each(cons(c => { if(c.within(x * 8, y * 8, 30 * 8)) near = true; })); }));
    return !near && !Units.anyEntities(x * 8 - b.size * 4, y * 8 - b.size * 4, b.size * 8, b.size * 8);
}
function upgrade(d){
    let best = null, bt = -1;
    d.cores.each(cons(c => { let t = tierOf(c.block); if(t > bt){ bt = t; best = c; } }));
    if(best == null || bt < 0 || bt + 1 >= ladder().length || bt + 1 > waveCap()) return false;
    let next = ladder()[bt + 1];
    if(!next.isVisible() && next.buildVisibility != BuildVisibility.coreZoneOnly) return false;
    // the bigger core must fit round the old one
    let x = best.tileX(), y = best.tileY(), off = $Math.floor((next.size - 1) / 2), ok = true;
    for(let dx = -off; dx < next.size - off && ok; dx++) for(let dy = -off; dy < next.size - off && ok; dy++){
        let t = $Vars.world.tile(x + dx, y + dy);
        if(t == null || (t.build != best && (t.build != null || !free(t.block()) || t.floor().isDeep() || t.floor().solid))) ok = false;
    }
    if(!ok || !pay(best, next)) return false;
    let items = best.items.copy();
    $Vars.world.tile(x, y).setNet(next, d.team, 0);
    let nb = $Vars.world.tile(x, y).build;
    if(nb != null && nb.items != null) nb.items.add(items);
    Fx.upgradeCore.at(x * 8 + next.offset, y * 8 + next.offset, next.size);
    STATS.upgrades++;
    return true;
}
function expand(d){
    let best = null, bt = -1;
    d.cores.each(cons(c => { let t = tierOf(c.block); if(t > bt){ bt = t; best = c; } }));
    if(best == null || bt < 0 || d.cores.size >= 2 + bt) return false;
    // the dearest tier it can afford, up to its best
    let core = d.core(), pick = null;
    for(let t = bt; t >= 0; t--){ let b = ladder()[t]; if($Vars.state.rules.teams.get(d.team).infiniteResources || core.items.has(b.requirements, $Vars.state.rules.buildCostMultiplier)){ pick = b; break; } }
    if(pick == null) return false;
    for(let tries = 0; tries < 40; tries++){
        let c = d.cores.random(), a = $Math.random() * 360, r = 24 + $Math.random() * 16;
        let x = $Math.round(c.tileX() + Angles.trnsx(a, r)), y = $Math.round(c.tileY() + Angles.trnsy(a, r));
        if(!clearArea(pick, x, y, d.team)) continue;
        if(!pay(core, pick)) return false;
        $Vars.world.tile(x, y).setNet(pick, d.team, 0);
        Fx.placeBlock.at(x * 8 + pick.offset, y * 8 + pick.offset, pick.size);
        STATS.expansions++;
        return true;
    }
    return false;
}
function step(){
    $Vars.state.teams.present.copy().each(cons($f4));
}
Events.on(EventType.WorldLoadEvent, () => { tick = 0; SINCE = {}; });
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client() || !Core.settings.getBool(KEY, true) || $Vars.state.rules.editor) return;
    if((tick += Time.delta) < EVERY) return;
    tick = 0;
    $t1();
});
module.exports = {step: step, upgrade: upgrade, expand: expand, stats: STATS, ladder: ladder, waveCap: waveCap, aiTeam: aiTeam};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] AI cores: " + e); } }
function $b1(){ step(); }
function $f2(n){ return ($Vars.content.block(n)); }
function $f3(b){ return (b != null); }
function $f4(d){
        if(!aiTeam(d)) return;
        STATS.checks++;
        let n = SINCE[d.team.id] = (SINCE[d.team.id] == null ? UP_EVERY : SINCE[d.team.id]) + 1;      // one tier step at most every 3 minutes
        if(n > UP_EVERY && upgrade(d)){ SINCE[d.team.id] = 0; return; }
        expand(d);
    }
})();
