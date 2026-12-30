// v14.45: turret animations. tools/turanim.py cuts every Synapse turret head into layers (scripts/turretanim-data.js):
// barrels that kick back on each shot and glow at the muzzle, and armoured flanks that slide open while the turret is
// firing (warmup) and close again when it stops. Added here as DrawTurret parts at ContentInit, before the atlas is
// packed, so the engine also bakes their outlines. The whole-head recoil is reduced, since the barrels now carry it.
(function(){
const DATA = require("turretanim-data");
Events.on(EventType.ContentInitEvent, () => {
    let n = 0;
    for(let key in DATA){
        try{
            let b = Vars.content.block("synapse-" + key), e = DATA[key];
            if(b == null || !(b.drawer instanceof DrawTurret)) continue;
            let parts = b.drawer.parts;
            if(e.side > 0){
                let s = new RegionPart("-side");
                s.mirror = true; s.under = false;
                s.progress = DrawPart.PartProgress.warmup;
                s.moveX = e.side;
                s.heatColor = b.heatColor;
                parts.add(s);
            }
            if(e.barrel > 0){
                let p = new RegionPart("-barrel");
                p.under = true;        // v14.66: recoils back under the head instead of over its front armour
                p.progress = DrawPart.PartProgress.recoil;
                p.moveY = -e.barrel;
                p.heatColor = b.heatColor;
                p.heatProgress = DrawPart.PartProgress.heat;
                parts.add(p);
                b.recoil = b.recoil * 0.35;
                if(b.recoilTime < 0) b.recoilTime = b.reload;
            }
            if(b.shootWarmupSpeed <= 0) b.shootWarmupSpeed = 0.08;
            n++;
        }catch(err){ Log.err("[Synapse] turret animation " + key + ": " + err); }
    }
    Log.info("[Synapse] turret animations: " + n + " turrets");
});
module.exports = {data: DATA};
})();
