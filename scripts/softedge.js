// v19.1 SOFT EDGES: Mindustry smooths its own sprites when it is built, outlines included; a mod's are used as they are.
// tools/soften.py smooths our sprites, but their dark outlines are drawn by the game while it starts, so those are smoothed
// here with the game's own Pixmaps.antialias: a helper content that comes after all blocks and units in the icon step gets
// the packer, smooths every outlined region of the mod in place, and is taken out of the content list again.
// (The biggest units are not in the packer: lazytex.js does theirs.)
const $Vars = Vars, $Math = Math;
let STATS = {n: 0, px: 0, ms: 0, missing: 0, failed: ""};
const PX = Packages.arc.graphics.Pixmaps, SUF = ["", "-outline", "-joint", "-foot", "-joint-base", "-leg", "-leg-base"];
let mine = c => c.minfo.mod != null && String(c.minfo.mod.name) == "synapse";
function names(){
    let S = new ObjectSet(), seq = new Seq();
    $Vars.content.units().each($f3, $c4(S, seq));
    $Vars.content.blocks().each($f5, $c6(S, seq));
    seq.each($c7(S));
    return S;
}
function softenAll(packer){
    let t0 = Time.millis();
    let L = [];
    names().each($c8(packer, L));
    // v23.4: every sprite is a job of its own, so all cores share the work (6 s on one core)
    L.sort($f9);
    let next = new java.util.concurrent.atomic.AtomicInteger(0), work = $c10(next, L);
    let T = [], k = $Math.max(1, $Math.min(6, java.lang.Runtime.getRuntime().availableProcessors() - 1)), bad = [];
    for(let i = 0; i < k; i++){ let j = new java.lang.Thread(new java.lang.Runnable({run(){ $t1(work, bad); }}), "synapse-edges"); j.setDaemon(true); j.start(); T.push(j); }
    T.forEach($f11); work();                                            // whatever a broken thread left over is done here
    if(bad.length) STATS.failed = bad.join(" | ");
    STATS.ms = Time.timeSinceMillis(t0);
}
if(!$Vars.headless){
    let E = ContentType.error, it = extend(StatusEffect, "soft-edges", {
        isHidden(){ return true; }, loadIcon(){}, load(){},
        createIcons(packer){ $t2(packer); }
    });
    $Vars.content.getBy(ContentType.status).remove(it); $Vars.content.getBy(E).add(it);       // the error list comes after the units and nobody shows it
    Events.on(EventType.ClientLoadEvent, () => { $Vars.content.getBy(E).remove(it); Log.info("[Synapse] soft edges: " + STATS.n + " outlined sprites (" + (STATS.px / 1e6).toFixed(1) + " M px) in " + STATS.ms + " ms"); });
}
module.exports = {stats: STATS};
function $t1(work, bad){ try{ $b1(work, bad); }catch(e){ bad.push(String(e)); } }
function $b1(work, bad){ work(); }
function $t2(packer){ try{ $b2(packer); }catch(e){ STATS.failed = String(e); Log.err("[Synapse] soft edges: " + e); } }
function $b2(packer){ softenAll(packer); }
function $f3(u){ return (mine(u) && u.outlines); }
function $c4(S, seq){ return u => {
        SUF.forEach($c12(S, u)); for(let i = 0; i < u.segments; i++) S.add(u.name + "-segment-outline" + i);
        u.weapons.each($c13(S));
        u.getRegionsToOutline(seq);
    }; }
function $f5(b){ return (mine(b)); }
function $c6(S, seq){ return b => {
        if(b.outlineIcon){ let g = b.getGeneratedIcons(); if(g.length > 0){ let r = g[b.outlinedIcon >= 0 ? $Math.min(b.outlinedIcon, g.length - 1) : g.length - 1]; if(r != null && r.found()) S.add(r.name); S.add("block-" + b.name + "-full"); } }
        b.getRegionsToOutline(seq);
    }; }
function $c7(S){ return r => { if(r.found()) S.add(r.name + "-outline"); }; }
function $c8(packer, L){ return n => {
        let r = n.indexOf("synapse-") < 0 || !packer.has(n) ? null : packer.get(n);
        if(r == null) STATS.missing++; else{ L.push(r); STATS.n++; STATS.px += r.width * r.height; }
    }; }
function $f9(a, b){ return (b.width * b.height - a.width * a.height); }
function $c10(next, L){ return () => { for(let i = next.getAndIncrement(); i < L.length; i = next.getAndIncrement()){ let r = L[i], p = r.crop(); PX.antialias(p); Drawf.checkBleed(p); r.pixmap.draw(p, r.x, r.y); p.dispose(); } }; }
function $f11(j){ return (j.join()); }
function $c12(S, u){ return s => S.add(u.name + s); }
function $c13(S){ return w => { if(w.name.startsWith("synapse-")){ S.add(w.name); S.add(w.name + "-outline"); } }; }
