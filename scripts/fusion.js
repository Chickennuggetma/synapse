// v2.7: crowd fusion. To keep the huge maps playable, AI-team units of the same type that crowd together merge
// into a single unit of the next tier (the tier their reconstructor would upgrade them into). Bosses, player
// units and core units never fuse. Settings: synapse-fusion, synapse-fusion-count, synapse-fusion-threshold.
const $Vars = Vars, $Math = Math, $Core = Core;
let chainData = require("chain-data");
let ascData = require("ascendant-data");   // v14.55: every line T1-T20 (chain-data stopped at T10, so T10 never fused into T11)   // required at load time: a lazy require resolves against whichever mod loaded last
const MICRO = require("micro-data");
let next = null, big = {};   // big: T10+ units, which fuse whenever they crowd (no enemy-count threshold)
let hooks = {onFuse: null};   // set by main.js: rewards the neural AI for every unit that merges
function buildNext(){
    next = {};
    // the tier chain of every Synapse line (chain-data.js, gen_v109)
    let ad = chainData;
    for(let k in ad.next){ let u = $Vars.content.unit(ad.next[k]); if(u != null) next[k] = u; }
    // v17.6: tier 1 units fuse into the tier 2 unit of their line too
    let one = MICRO; for(let k in one){ let u = $Vars.content.unit(one[k][0]); if(u != null) next["synapse-" + k] = u; }
    big = {};
    for(let ln in ascData.lines){
        let L = ascData.lines[ln];
        for(let i = 0; i + 1 < $Math.min(L.length, 10); i++){   // v14.62: tier 10 is the top (Ascendants retired)
            let u = $Vars.content.unit(L[i + 1]);
            if(u != null && $Vars.content.unit(L[i]) != null){ next[L[i]] = u; if(i >= 9) big[L[i]] = true; }
        }
    }
    // v5.2: Spar organisms merge up their own chain, one tier at a time
    // v5.5: a ground chain and a separate chain for the flyers
    const SPAR_CHAINS = [["tick", "mite", "stalker", "spitter", "brute", "ravager", "mantid", "broodsac", "maw", "hydra", "behemoth", "sovereign", "hierarch", "archon"],
                         ["gnat", "stinger", "harrier", "wyvern", "dreadwing", "skymother"],
                         ["leech", "eel", "siren", "abyssal", "tidemother", "leviathan"]];
    SPAR_CHAINS.forEach($f3);
    $Vars.content.blocks().each(cons($f4));
}
let timer = 0;
let seen = new java.util.HashSet();
function fuseTeam(team, count, bigOnly){
    let units = team.data().units;
    seen.clear();
    let fused = 0;
    for(let i = 0; i < units.size; i++){
        let u = units.get(i);
        if(u == null || !u.isValid() || seen.contains(u.id) || u.isPlayer() || u.spawnedByCore || u.hasEffect(StatusEffects.boss)) continue;
        let up = next[u.type.name];
        if(up == null || bigOnly && !big[u.type.name]) continue;
        let r = $Math.max(32, u.hitSize * 2.5);
        let group = [];
        Units.nearby(team, u.x, u.y, r, cons($c5(group, count, u)));
        if(group.length < count) continue;
        let x = 0, y = 0, hp = 0;
        group.forEach(o => { seen.add(o.id); x += o.x; y += o.y; hp += o.healthf(); });
        x /= group.length; y /= group.length;
        let n = up.spawn(team, x, y);
        if(hooks.onFuse != null){
            $t1(group, n);
        }
        group.forEach($f6);
        n.rotation = u.rotation;
        n.health = n.maxHealth * $Math.min(1, hp / group.length);
        Fx.upgradeCore.at(x, y, $Math.max(2, n.hitSize / 8));
        fused++;
        if(fused >= 6) break;   // spread the work over several updates
    }
}
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client()) return;
    timer += Time.delta;
    if(timer < 90) return;
    timer = 0;
    if(!$Core.settings.getBool("synapse-fusion", true)) return;
    if(next == null) buildNext();
    let count = $Math.max(2, $Core.settings.getInt("synapse-fusion-count", 4));
    let threshold = $Core.settings.getInt("synapse-fusion-threshold", 60);
    $t2(count, threshold);
});
Events.on(EventType.WorldLoadEvent, () => { next = null; });

module.exports = hooks;
function $t1(group, n){ try{ $b1(group, n); }catch(e){ Log.err("[Synapse] fusion reward: " + e); } }
function $b1(group, n){ hooks.onFuse(group, n); }
function $t2(count, threshold){ try{ $b2(count, threshold); }catch(e){
        Log.err("[Synapse] fusion: " + e);
    } }
function $b2(count, threshold){
        // v14.89: every team that has units, not only "active" ones (getActive() skips teams without cores, e.g. summoned
        // armies), and no Team.isAI() check (false for every team but the wave team when waves are off) - any team
        // without human players fuses; the local player's team and teams with players never do.
        $Vars.state.teams.present.each(cons($c7(count, threshold)));
    }
function $f3(ch){ for(let i = 0; i + 1 < ch.length; i++){
        let u = $Vars.content.unit("synapse-spar-" + ch[i + 1]);
        if(u != null) next["synapse-spar-" + ch[i]] = u;
    } }
function $f4(b){
        if(b instanceof Reconstructor){
            b.upgrades.each(cons($f8));
        }
    }
function $c5(group, count, u){ return o => {
            if(group.length < count && o.type == u.type && o.isValid() && !seen.contains(o.id) && !o.isPlayer() && !o.hasEffect(StatusEffects.boss)) group.push(o);
        }; }
function $f6(o){ Fx.spawnShockwave.at(o.x, o.y, o.hitSize); o.remove(); }
function $c7(count, threshold){ return data => {
            let team = data.team;
            if(team == Team.derelict || data.units.size < count) return;
            // The Spar (team 13) always merge once they crowd, whatever the map's rules say
            if(team.id >= 13 && team.id <= 16 && data.players.size == 0){ if(data.units.size > $Math.max(24, $Math.min(threshold, 40))) fuseTeam(team, count); return; }
            if(data.players.size > 0 && team != $Vars.state.rules.waveTeam) return;
            if(!$Vars.headless && $Vars.player.team() == team) return;
            fuseTeam(team, count, data.units.size <= threshold);
        }; }
function $f8(pair){ if(pair[0] != null && pair[1] != null && next[pair[0].name] == null) next[pair[0].name] = pair[1]; }
