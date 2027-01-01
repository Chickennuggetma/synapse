// v15.08: CORE NETWORK - every core a team has beyond its best one strengthens the whole team a little, more for a
// higher-tier core: +0.8% per tier step of each extra core (Spark 0.8%, Shard 2.4%, Nucleus 4%, Apotheosis 7.2%),
// at most +60%. The bonus raises the team's unit and block health, unit and turret damage, unit build speed, building
// speed and mining speed (team rules, so the engine applies it everywhere), and runs turrets and production faster
// (a light overdrive pulse on every turret / crafter / drill / factory, which never lowers a stronger boost).
// The team rules a map or mode set are kept as the base, saved in the rules tags, so saving and loading never compounds.
const $Vars = Vars;
(function(){
const ORDER = ["synapse-core-spark", "synapse-core-kernel", "core-shard", "core-foundation", "core-nucleus", "synapse-core-vanguard",
    "synapse-core-monolith", "synapse-core-paragon", "synapse-core-apotheosis"];
const STEP = 0.008, CAP = 0.6, EVERY = 60;
const FIELDS = ["unitHealthMultiplier", "blockHealthMultiplier", "unitDamageMultiplier", "blockDamageMultiplier",
    "unitBuildSpeedMultiplier", "buildSpeedMultiplier", "unitMineSpeedMultiplier"];
let tick = 0, last = {}, BONUS = {};
const tierOf = b => ORDER.indexOf(b.name) + 1;           // 0 for Spar hearts and other special cores
const tagKey = t => "synapse-corenet-" + t.id;
function bonusFor(data){
    let tiers = [];
    data.cores.each(cons($c2(tiers)));
    if(tiers.length < 2) return 0;
    tiers.sort($f3); tiers.shift();             // the best core is the base, the rest add
    let s = 0; tiers.forEach(t => s += STEP * t);
    return Math.min(CAP, s);
}
function base(team){
    let r = $Vars.state.rules, tr = r.teams.get(team), raw = r.tags.get(tagKey(team));
    if(raw != null){ let p = String(raw).split(","); if(p.length == FIELDS.length) return p.map(Number); }
    let b = FIELDS.map($c4(tr));
    r.tags.put(tagKey(team), b.join(","));
    return b;
}
function apply(team, bonus){
    let tr = $Vars.state.rules.teams.get(team), b = base(team), k = 1 + bonus, prev = last[team.id];
    // a value changed from outside (another script, the logic "setrule", the editor) becomes the new base
    if(prev != null){
        let changed = false;
        FIELDS.forEach((f, i) => { if(Math.abs(tr[f] - prev[i]) > 1e-4){ b[i] = tr[f] / (1 + (BONUS[team.id] || 0)); changed = true; } });
        if(changed) $Vars.state.rules.tags.put(tagKey(team), b.join(","));
    }
    let now = FIELDS.map($c5(b, k));
    FIELDS.forEach($c6(tr, now));
    last[team.id] = now; BONUS[team.id] = bonus;
}
function pulse(team, bonus){
    if(bonus <= 0) return;
    let k = 1 + bonus;
    team.data().buildings.each(cons($c7(k)));
}
Events.on(EventType.WorldLoadEvent, () => { last = {}; BONUS = {}; tick = 0; });
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client()) return;
    if((tick += Time.delta) < EVERY) return;
    tick = 0;
    $t1();
});
module.exports = {bonusFor: bonusFor, bonus: t => BONUS[t.id] || 0, ORDER: ORDER, STEP: STEP, CAP: CAP, FIELDS: FIELDS};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] core network: " + e); } }
function $b1(){
        $Vars.state.teams.present.each(cons($f8));
    }
function $c2(tiers){ return c => tiers.push(tierOf(c.block)); }
function $f3(a, b){ return (b - a); }
function $c4(tr){ return f => tr[f]; }
function $c5(b, k){ return (f, i) => b[i] * k; }
function $c6(tr, now){ return (f, i) => tr[f] = now[i]; }
function $c7(k){ return b => {
        let bl = b.block;
        if(bl instanceof Turret || bl instanceof GenericCrafter || bl instanceof Drill || bl instanceof UnitFactory || bl instanceof Reconstructor || bl instanceof Separator)
            if(b.timeScale < k) b.applyBoost(k, EVERY + 10);
    }; }
function $f8(d){
            if(d.team == Team.derelict) return;
            let bonus = bonusFor(d);
            if(bonus <= 0 && BONUS[d.team.id] == null) return;    // never touched: leave the team's rules alone
            apply(d.team, bonus);
            pulse(d.team, bonus);
        }
})();
