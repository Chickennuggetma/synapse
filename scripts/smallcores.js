// v14.31: two small cores (user: a 2x2 and 1x1 core with new units for them). Core: Spark (1x1, Flicker) and Core: Kernel
// (2x2, Glimmer). Real cores - they store items, respawn players and add to the unit cap - but unlike the vanilla cores
// they can be built anywhere (not over another core, except a Kernel over a Spark) and deconstructed again.
// The blocks are created here, before the json is parsed; content/blocks/core-spark.hjson / core-kernel.hjson (no "type")
// fill in their stats. Sprites and units: tools/gen_v136.py.
const $Vars = Vars;
(function(){
let tmp = new Seq();
function make(name){
    let blk = extend(CoreBlock, name, {
        canPlaceOn(tile, team, rotation){
            if(tile == null) return false;
            if($Vars.state.isEditor()) return true;
            if(tile.block() instanceof CoreBlock){                       // upgrading a smaller core: vanilla rule (pays up front)
                let core = team.core();
                if(core == null) return false;
                if(!$Vars.state.rules.infiniteResources && !core.items.has(this.requirements, $Vars.state.rules.buildCostMultiplier)) return false;
                return this.size > tile.block().size;
            }
            let ok = true;
            tile.getLinkedTilesAs(this, tmp).each(cons(t => { if(t.build != null && t.build.block instanceof CoreBlock) ok = false; }));
            return ok;
        },
        canBreak(tile){ return true; }
    });
    blk.buildVisibility = BuildVisibility.shown;
    $t1(blk);
    return blk;
}
let spark = make("core-spark"), kernel = make("core-kernel");
module.exports = {spark: spark, kernel: kernel};
function $t1(blk){ try{ $b1(blk); }catch(e){} }
function $b1(blk){ blk.requiresCoreZone = false; }
})();
