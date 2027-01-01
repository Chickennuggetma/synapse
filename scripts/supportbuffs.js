const $Vars = Vars, $Log = Log;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.47: support units spread buffs. (v14.59: smaller allies only, one buff at a time, numbers cut - see below.) Every unit of the four support lines - Nova (mechs), Mono (drones), Retusa (boats)
// and Salve (medics), tiers 1-10 and their Ascendant tiers 11-20 - keeps its tier's buff on every ally nearby, itself
// included (tiers 2-10 also pass on the buff one tier below). The buffs rise with the tier: Steadied (tier 1) ...
// Exalted (10) ... Transcendent (17), Overcharged (18), Godspeed (19) and Hyperdrive (20: every positive trait x4).
// The aura grows from 9 to 40 tiles. Statuses: content/statuses/buff-*.hjson (tools/gen_v161.py). Server side.
(function(){
const LINES = ["nova", "mono", "retusa", "medic"];
// v14.73: tiers 11-20 (the retired Ascendants' buffs) are gone
const BUFFS = ["steadied", "invigorated", "fortified", "empowered", "quickened", "mended", "honed", "warded", "surging", "exalted"];
let aura = {}, ALL = [];          // unit type id -> {fx: [StatusEffect], r: world units, tier}
Events.on(EventType.ContentInitEvent, () => {
    $t1();
});
let acc = 0;
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client()) return;
    if((acc += Time.delta) < 40) return;
    acc = 0;
    $t2();
});
module.exports = {aura: aura, buffs: BUFFS};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] support buffs: " + e); } }
function $b1(){
        let lines = require("ascendant-data").lines, eff = BUFFS.map($f3); ALL = eff;
        LINES.forEach($c4(lines, eff));
        // v17.2: the pulses that speed up allies (Overclock) only go off while the unit is shooting, not every few seconds in peace
        $Vars.content.units().each(cons($f5));
        $Log.info("[Synapse] support buffs on " + Object.keys(aura).length + " unit types");
        // v14.48: longer build range - support units from tier 6 (220 + 45 per tier above 5: tier 10 445, tier 20 895)
        // and the core units of the Synapse cores (by core size: 260 for a Core: Spark ... 800 for the Apotheosis)
        let nb = 0;
        LINES.forEach(line => (lines[line] || []).forEach((name, i) => {
            let t = $Vars.content.unit(name);
            if(t != null && i + 1 >= 6 && t.buildSpeed > 0){ t.buildRange = Math.max(t.buildRange, 220 + 45 * (i + 1 - 5)); nb++; }
        }));
        $Vars.content.blocks().each(cons(b => {
            if(b instanceof CoreBlock && b.name.indexOf("synapse-") == 0 && b.unitType != null){
                b.unitType.buildRange = Math.max(b.unitType.buildRange, 220 + 58 * b.size); nb++;
            }
        }));
        $Log.info("[Synapse] longer build range on " + nb + " unit types");
    }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] support buffs: " + e); acc = -600; } }
function $b2(){
        vis.of("supportbuffs", $f6, $f7);
    }
function $f3(b){ return ($Vars.content.statusEffect("synapse-buff-" + b)); }
function $c4(lines, eff){ return line => (lines[line] || []).forEach($c8(eff)); }
function $f5(t){ if(t.minfo.mod != null && !t.weapons.isEmpty()) t.abilities.each(cons($f9)); }
function $f6(t){ return (aura[t.id] != null); }
function $f7(s){
            let a = aura[s.type.id];
            if(a == null || s.dead) return;
            // v14.59: only allies clearly smaller than the support unit (never itself), and a unit keeps only its
            // strongest buff (buffs no longer stack; their numbers were cut to a quarter by tools/gen_v174.py)
            // v17.2: only while there is something to fight nearby, or for hurt allies: it used to tick on every small unit in range all the time
            let lim = s.hitSize * 0.75, war = Units.closestTarget(s.team, s.x, s.y, a.r + 240, boolf($f10), boolf($f11)) != null, gave = false;
            Units.nearby(s.team, s.x, s.y, a.r, cons(u => {
                if(u == s || u.hitSize >= lim || !war && u.health > u.maxHealth * 0.98) return;
                let best = -1;
                for(let i = 0; i < ALL.length; i++) if(ALL[i] != null && u.hasEffect(ALL[i])) best = i;
                let mine = a.tier - 1;
                if(best > mine) return;
                for(let i = 0; i < ALL.length; i++) if(i != mine && ALL[i] != null && u.hasEffect(ALL[i])) u.unapply(ALL[i]);
                gave = true; if(u.getDuration(a.fx[0]) < 70) u.apply(a.fx[0], 180);
            }));
            if(gave && Mathf.chance(0.35)) Fx.healWaveDynamic.at(s.x, s.y, a.r * 0.4, ALL[a.tier - 1].color);
        }
function $c8(eff){ return (name, i) => {
            let t = $Vars.content.unit(name), tier = i + 1;
            if(t == null || eff[i] == null) return;
            let fx = [eff[i]];
            if(tier >= 2 && tier <= 10) fx.push(eff[i - 1]);
            aura[t.id] = {fx: fx, r: (9 + (tier - 1) * 1.65) * 8, tier: tier};
        }; }
function $f9(a){ if(a instanceof StatusFieldAbility) a.onShoot = true; }
function $f10(x){ return (!x.dead); }
function $f11(b){ return (true); }
})();
