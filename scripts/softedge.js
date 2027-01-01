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
    let L = [];
    names().each(n => {
        let r = n.indexOf("synapse-") < 0 || !packer.has(n) ? null : packer.get(n);
        if(r == null) STATS.missing++; else{ L.push(r); STATS.n++; STATS.px += r.width * r.height; }
    });
    // v23.4: every sprite is a job of its own, so all cores share the work (6 s on one core)
    L.sort((a, b) => b.width * b.height - a.width * a.height);
    let next = new java.util.concurrent.atomic.AtomicInteger(0), work = () => { for(let i = next.getAndIncrement(); i < L.length; i = next.getAndIncrement()){ let r = L[i], p = r.crop(); PX.antialias(p); Drawf.checkBleed(p); r.pixmap.draw(p, r.x, r.y); p.dispose(); } };
    let T = [], k = Math.max(1, Math.min(6, java.lang.Runtime.getRuntime().availableProcessors() - 1)), bad = [];
    for(let i = 0; i < k; i++){ let j = new java.lang.Thread(new java.lang.Runnable({run(){ try{ work(); }catch(e){ bad.push(String(e)); } }}), "synapse-edges"); j.setDaemon(true); j.start(); T.push(j); }
    T.forEach(j => j.join()); work();                                            // whatever a broken thread left over is done here
    if(bad.length) STATS.failed = bad.join(" | ");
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
