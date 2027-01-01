// v15.05: launch loadout schematics may be bigger with a bigger core. Vanilla allows core size + 10 (a Nucleus: 15x15,
// whatever core the schematic holds); now it is 3 x core size + 10, at most 64 (Shard 19, Foundation 22, Nucleus 25,
// a 10x10 Synapse core 40). Schematics.getMaxLaunchSize is used when every schematic is checked, so the schematic
// list is swapped for one that overrides it and reloaded once the game has loaded.
const $Vars = Vars, $Log = Log;
(function(){
const maxFor = b => Math.min($Vars.maxSchematicSize, b.size * 3 + $Vars.maxLoadoutSchematicPad * 2);
let S2 = null;
if(!$Vars.headless){
    try{
        S2 = extend(Schematics, {
            getMaxLaunchSize(b){ return maxFor(b); },
            // v15.08: the launch dialog lists loadouts by core; cores the player hasn't unlocked are left out
            getLoadouts(){
                if(arguments.length == 1) return this.super$getLoadouts(arguments[0]);
                let all = this.super$getLoadouts();
                if(!$Vars.state.isCampaign() && !$Vars.state.isMenu()) return all;
                let out = new ObjectMap();
                all.each($c2(out));
                return out;
            }
        });
    }catch(e){ $Log.err("[Synapse] loadout: " + e); }
}
Events.on(EventType.ClientLoadEvent, () => {
    if(S2 == null) return;
    $t1();
});
// v15.08: every core gets a default loadout (the core alone), so all cores can be picked when launching
function defaults(S){
    let made = 0, f = java.lang.Class.forName("mindustry.game.Schematics", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("defaultLoadouts");
    f.setAccessible(true);
    let dl = f.get(S);
    $Vars.content.blocks().each(cons(b => {
        if(!(b instanceof CoreBlock) || b.name.indexOf("spar-heart") >= 0 || b.buildVisibility == BuildVisibility.hidden || dl.containsKey(b)) return;
        let off = Math.floor((b.size - 1) / 2), tiles = new Seq();
        tiles.add(new Schematic.Stile(b, off, off, null, 0));
        let tags = new StringMap(); tags.put("name", b.localizedName);
        let s = new Schematic(tiles, tags, b.size, b.size);
        S.getLoadouts(b).add(s); dl.put(b, s); made++;
    }));
    $Log.info("[Synapse] loadout: " + made + " core loadouts added");
}
module.exports = {maxFor: maxFor, list: () => S2, defaults: defaults};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] loadout: " + e); } }
function $b1(){
        $Vars.schematics = S2;
        S2.load();
        defaults(S2);
        $Log.info("[Synapse] loadout: schematics reloaded, launch size = 3 x core + 10");
    }
function $c2(out){ return (k, v) => { if(k.unlockedNow()) out.put(k, v); }; }
})();
