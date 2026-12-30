// v14.47: build-menu / database icons with the team colour. The engine bakes a block's team region into its icon only
// for vanilla blocks (Block.icons(): "minfo.mod == null"), so the Synapse cores, force projectors, vaults and hearts
// showed plain grey. tools/gen_v161.py writes <name>-teamicon (the block with its team region in Sharded's colours, as
// vanilla's icons are) and this points the icons at it once the atlas is loaded.
(function(){
const NAMES = require("teamicons-data");
Events.on(EventType.ClientLoadEvent, () => {
    let n = 0;
    NAMES.forEach(name => {
        try{
            let b = Vars.content.block("synapse-" + name), r = Core.atlas.find("synapse-" + name + "-teamicon");
            if(b != null && r.found()){ b.fullIcon = r; b.uiIcon = r; n++; }
        }catch(e){}
    });
    Log.info("[Synapse] team-coloured icons: " + n);
});
module.exports = {names: NAMES};
})();
