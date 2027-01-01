const $Draw = Draw;
const Waking = require("profiler").only(["broodmother"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.67: Broodmother stalks with its back raised like a riled tarantula: its abdomen (everything behind the split
// line, synapse-broodmother-abdomen) is drawn again over the body, enlarged about the split line as if lifted toward
// the viewer, with a deeper shadow under it and a slow menacing bob while it walks. The guns on the abdomen sit above
// it (layerOffset in the hjson). Skipped while it boosts (the body is then drawn in the air).
(function(){
const ART = require("crawler-art-data");
let BM = null, AB = null, AC = null, A = null;
Events.on(EventType.ContentInitEvent, () => { BM = Vars.content.unit("synapse-broodmother"); A = ART["broodmother"]; });
Events.on(EventType.ClientLoadEvent, () => { AB = Core.atlas.find("synapse-broodmother-abdomen"); AC = Core.atlas.find("synapse-broodmother-abdomen-cell"); });

Waking.run(Trigger.draw, () => {
    if(BM == null || AB == null || !AB.found() || Vars.headless) return;
    $t1();
});
module.exports = {};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] broodmother: " + e); } }
function $b1(){
        vis.eachType(BM, $f2);
    }
function $f2(u){
            if(u.type != BM || u.dead || !u.isAdded() || u.elevation > 0.3) return;
            let rot = u.rotation - 90, moving = Mathf.clamp(u.vel.len() / Math.max(0.1, u.speed()));
            let s = 1.09 + 0.012 * Mathf.sin(Time.time * 0.09 + u.id) * moving;
            let split = A.split, back = -2.5;
            let ly = split + (0 - split) * s + back;
            let cx = u.x + Angles.trnsx(rot, 0, ly), cy = u.y + Angles.trnsy(rot, 0, ly);
            let w = AB.width * AB.scl() * s, h = AB.height * AB.scl() * s;
            $Draw.z(Layer.legUnit + 0.0105);
            $Draw.color(Color.white);
            if(u.hitTime > 0) $Draw.mixcol(Color.white, u.hitTime * 0.6);
            $Draw.rect(AB, cx, cy, w, h, rot);
            $Draw.mixcol(); if(AC.found()){ $Draw.color(BM.cellColor(u)); $Draw.rect(AC, cx, cy, w, h, rot); }
            $Draw.reset();
        }
})();
