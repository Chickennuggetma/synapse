// v14.36: more ammo types give debuffs, on every item turret (user). Each ammo item has a status that fits it; a round that
// already has a status (designed ones, Magmatite's melting, pyratite's burning...) keeps its own.
(function(){
const MAP = {
    "graphite": ["slow", 60], "silicon": ["electrified", 120], "metaglass": ["slow", 90], "scrap": ["corroded", 120],
    "sand": ["muddy", 120], "coal": ["burning", 120], "spore-pod": ["sporeSlowed", 180], "pyratite": ["burning", 240],
    "blast-compound": ["blasted", 60], "thorium": ["corroded", 180], "plastanium": ["tarred", 180],
    "surge-alloy": ["electrified", 180], "phase-fabric": ["sapped", 120],
    "synapse-warscrap": ["corroded", 150], "synapse-neutronium": ["slow", 150], "synapse-singularium": ["sapped", 180],
    "synapse-blastanium": ["blasted", 90], "synapse-hemocrystal": ["sapped", 150]
};
let count = 0;
Events.on(ContentInitEvent, () => {
    $t1();
});
module.exports = {count: () => count};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] ammofx: " + e); } }
function $b1(){
        let fx = {};
        for(let k in MAP){
            let it = Vars.content.item(k), st = null;
            try{ st = StatusEffects[MAP[k][0]]; }catch(e){}
            if(it != null && st != null) fx[it.id] = [st, MAP[k][1]];
        }
        Vars.content.blocks().each(cons($c2(fx)));
        Log.info("[Synapse] ammo debuffs added to " + count + " rounds");
    }
function $c2(fx){ return b => {
            if(!(b instanceof ItemTurret) || b.buildVisibility == BuildVisibility.hidden) return;
            b.ammoTypes.each($c3(fx));
        }; }
function $c3(fx){ return (item, bt) => {
                let f = fx[item.id];
                if(f == null || bt == null || (bt.status != null && bt.status != StatusEffects.none)) return;
                bt.status = f[0]; bt.statusDuration = Math.max(bt.statusDuration, f[1]);
                count++;
            }; }
})();
