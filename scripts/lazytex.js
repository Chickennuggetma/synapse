// v15.08 LAZY SPRITES: tools/lazify.py moves the biggest unit sprites (>= 0.5 M px - bosses, the Fortress line, end-game
// tiers) out of sprites/ into lazy/, so Mindustry's start-up repack of the whole atlas never decodes them (that peak is
// what crashed phones). Here they are loaded one at a time when the client has loaded, each into its own texture:
// the body is outlined exactly as the engine would (UnitType.createIcons), then the region is registered in the atlas
// (so Core.atlas.find works for every script) and the unit type is pointed at it (region, preview, shadow, cell,
// outline). Menus use the small "<name>-icon" kept in the atlas. Must be required first, so it runs before the other
// scripts' ClientLoad handlers.
(function(){
let STATS = {loaded: 0, px: 0, ms: 0, failed: 0, units: 0};
const R = {};
function load(){
    let mod = Vars.mods.getMod("synapse");
    if(mod == null || Vars.headless) return;
    let idxF = mod.root.child("lazy").child("index.json");
    if(!idxF.exists()) return;
    let t0 = Time.millis(), idx = JSON.parse(idxF.readString());
    let linear = Core.settings.getBool("linear", true), filter = linear ? Texture.TextureFilter.linear : Texture.TextureFilter.nearest;
    let byUnit = {};
    for(let name in idx){
        let e = idx[name], fi = mod.root; e[0].split("/").forEach(p => fi = fi.child(p));     // a zip root wants one level at a time
        try{
            let pix = new Pixmap(fi.readBytes());
            let scale = e[1] / pix.width;                       // 1 on desktop, 2 (or 4) in the mobile build
            let type = Vars.content.unit("synapse-" + e[3]), body = e[4] == "body";
            if(body && e.length < 6 && type != null && type.outlines){          // v19.1: lazify.py draws the outline already (6th entry)
                let out = Packages.arc.graphics.Pixmaps.outline(new PixmapRegion(pix), type.outlineColor, type.outlineRadius);
                Packages.arc.graphics.Pixmaps.antialias(out);          // v19.1: as softedge.js does for the sprites in the atlas
                if(type.alwaysCreateOutline) R[name + "-outline"] = tex(out, name + "-outline", scale, filter, linear);
                else{ pix.dispose(); pix = out; }
            }
            R[name] = tex(pix, name, scale, filter, linear);
            STATS.loaded++; STATS.px += e[1] * e[2];
            (byUnit[e[3]] || (byUnit[e[3]] = [])).push(name);
        }catch(err){ STATS.failed++; Log.err("[Synapse] lazy sprite " + name + ": " + err); }
    }
    for(let u in byUnit){
        let type = Vars.content.unit("synapse-" + u); if(type == null) continue;
        let n = "synapse-" + u, body = R[n], cell = R[n + "-cell"];
        if(body != null){
            type.region = body; type.previewRegion = body; type.shadowRegion = body;
            if(R[n + "-outline"] != null) type.outlineRegion = R[n + "-outline"];
            let none = Core.atlas.find("synapse-lazy-none");                    // wrecks were cut from a missing sprite
            for(let i = 0; i < type.wreckRegions.length; i++) type.wreckRegions[i] = none;
            let icon = Core.atlas.find(n + "-icon");
            if(icon.found()){ type.fullIcon = icon; type.uiIcon = icon; }
        }
        if(cell != null) type.cellRegion = cell;
        STATS.units++;
    }
    STATS.ms = Time.timeSinceMillis(t0);
    Log.info("[Synapse] lazy sprites: " + STATS.loaded + " textures (" + (STATS.px / 1e6).toFixed(1) + " M px) for " + STATS.units + " units in " + STATS.ms + " ms" + (STATS.failed ? ", " + STATS.failed + " failed" : ""));
}
function tex(pix, name, scale, filter, linear){
    if(linear) Packages.arc.graphics.Pixmaps.bleed(pix, 2);
    let t = new Texture(pix);
    t.setFilter(filter, filter);
    let w = pix.width, h = pix.height;
    pix.dispose();
    let r = Core.atlas.addRegion(name, t, 0, 0, w, h);
    r.scale = scale;
    return r;
}
Events.on(EventType.ClientLoadEvent, () => { try{ load(); }catch(e){ Log.err("[Synapse] lazy sprites: " + e); } });
module.exports = {stats: STATS, regions: R};
})();
