// v19.1 SOFT EDGES: Mindustry smooths its own sprites when it is built, outlines included; a mod's are used as they are.
// tools/soften.py smooths our sprites, but their dark outlines are drawn by the game while it starts, so those are smoothed
// here with the game's own Pixmaps.antialias: a helper content that comes after all blocks and units in the icon step gets
// the packer, smooths every outlined region of the mod in place, and is taken out of the content list again.
// (The biggest units are not in the packer: lazytex.js does theirs.)
let STATS = {n: 0, px: 0, ms: 0, missing: 0, failed: ""};
const PX = Packages.arc.graphics.Pixmaps, SUF = ["", "-outline", "-joint", "-foot", "-joint-base", "-leg", "-leg-base"];
let mine = c => c.minfo.mod != null && String(c.minfo.mod.name) == "synapse";
function names(){
    let S = new ObjectSet(), seq = new Seq();
    Vars.content.units().each(u => mine(u) && u.outlines, u => {
        SUF.forEach(s => S.add(u.name + s)); for(let i = 0; i < u.segments; i++) S.add(u.name + "-segment-outline" + i);
        u.weapons.each(w => { if(w.name.startsWith("synapse-")){ S.add(w.name); S.add(w.name + "-outline"); } });
        u.getRegionsToOutline(seq);
    });
    Vars.content.blocks().each(b => mine(b), b => {
        if(b.outlineIcon){ let g = b.getGeneratedIcons(); if(g.length > 0){ let r = g[b.outlinedIcon >= 0 ? Math.min(b.outlinedIcon, g.length - 1) : g.length - 1]; if(r != null && r.found()) S.add(r.name); S.add("block-" + b.name + "-full"); } }
        b.getRegionsToOutline(seq);
    });
    seq.each(r => { if(r.found()) S.add(r.name + "-outline"); });
    return S;
}
function softenAll(packer){
    let t0 = Time.millis();
    names().each(n => {
        let r = n.indexOf("synapse-") < 0 || !packer.has(n) ? null : packer.get(n);
        if(r == null){ STATS.missing++; return; }
        let p = r.crop(); PX.antialias(p); Drawf.checkBleed(p); r.pixmap.draw(p, r.x, r.y); STATS.n++; STATS.px += p.width * p.height; p.dispose();
    });
    STATS.ms = Time.timeSinceMillis(t0);
}
if(!Vars.headless){
    let E = ContentType.error, it = extend(StatusEffect, "soft-edges", {
        isHidden(){ return true; }, loadIcon(){}, load(){},
        createIcons(packer){ try{ softenAll(packer); }catch(e){ STATS.failed = String(e); Log.err("[Synapse] soft edges: " + e); } }
    });
    Vars.content.getBy(ContentType.status).remove(it); Vars.content.getBy(E).add(it);       // the error list comes after the units and nobody shows it
    Events.on(EventType.ClientLoadEvent, () => { Vars.content.getBy(E).remove(it); Log.info("[Synapse] soft edges: " + STATS.n + " outlined sprites (" + (STATS.px / 1e6).toFixed(1) + " M px) in " + STATS.ms + " ms"); });
}
module.exports = {stats: STATS};
