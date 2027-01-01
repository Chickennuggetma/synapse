// v15.08 LAZY SPRITES: tools/lazify.py moves the biggest unit sprites (>= 0.5 M px - bosses, the Fortress line, end-game
// tiers) out of sprites/ into lazy/, so Mindustry's start-up repack of the whole atlas never decodes them (that peak is
// what crashed phones). Here they are loaded one at a time when the client has loaded, each into its own texture:
// the body is outlined exactly as the engine would (UnitType.createIcons), then the region is registered in the atlas
// (so Core.atlas.find works for every script) and the unit type is pointed at it (region, preview, shadow, cell,
// outline). Menus use the small "<name>-icon" kept in the atlas. Must be required first, so it runs before the other
// scripts' ClientLoad handlers.
// v23.2: with the half-size sprites (phones) nothing is loaded at the start: the regions exist with their size, but show the
// unit's small icon until such a unit is in the world (or somebody asks: want); leaving the map frees them again.
// v23.4: computers no longer wait for the 200 M pixels either (8 s of the start): a thread of its own decodes them while the
// menu is already there, one texture a frame goes to the graphics card, and a unit that appears sooner gets its picture at once.
const $Vars = Vars, $Time = Time, $Core = Core, $Log = Log;
(function(){
const HD = require("hd");
let STATS = {loaded: 0, px: 0, ms: 0, failed: 0, units: 0, later: 0, freed: 0};
const R = {};
function load(){
    let mod = $Vars.mods.getMod("synapse");
    if(mod == null || $Vars.headless) return;
    let idxF = HD.file("lazy", "index.json");
    if(!idxF.exists()) return;
    let t0 = $Time.millis(), idx = JSON.parse(idxF.readString());
    let linear = $Core.settings.getBool("linear", true), filter = linear ? Texture.TextureFilter.linear : Texture.TextureFilter.nearest;
    let byUnit = {}, some = !HD.stats.hd && HD.stats.phone || HD.stats.hd;       // v23.4: computers too, see ahead()
    for(let name in idx){
        let e = idx[name];
        $t1(e, some, name, filter, linear, byUnit);
    }
    for(let u in byUnit){
        let type = $Vars.content.unit("synapse-" + u); if(type == null) continue;
        let n = "synapse-" + u, body = R[n], cell = R[n + "-cell"];
        if(body != null){
            type.region = body; type.previewRegion = body; type.shadowRegion = body;
            if(R[n + "-outline"] != null) type.outlineRegion = R[n + "-outline"];
            let none = $Core.atlas.find("synapse-lazy-none");                    // wrecks were cut from a missing sprite
            for(let i = 0; i < type.wreckRegions.length; i++) type.wreckRegions[i] = none;
            let icon = $Core.atlas.find(n + "-icon");
            if(icon.found()){ type.fullIcon = icon; type.uiIcon = icon; }
        }
        if(cell != null) type.cellRegion = cell;
        STATS.units++;
    }
    STATS.ms = $Time.timeSinceMillis(t0); if(HD.stats.hd) ahead();
    $Log.info("[Synapse] lazy sprites: " + STATS.loaded + " textures (" + (STATS.px / 1e6).toFixed(1) + " M px) for " + STATS.units + " units in " + STATS.ms + " ms" + (STATS.failed ? ", " + STATS.failed + " failed" : ""));
}
function read(name, e, type, filter, linear, into, ready){
    let pix = ready == null ? new Pixmap(HD.file(e[0]).readBytes()) : ready;
    let scale = e[1] / pix.width;                       // 1 at full size, 2 (or 4) for the half-size sprites
    if(e[4] == "body" && e.length < 6 && type != null && type.outlines){          // v19.1: lazify.py draws the outline already (6th entry)
        let out = Packages.arc.graphics.Pixmaps.outline(new PixmapRegion(pix), type.outlineColor, type.outlineRadius);
        Packages.arc.graphics.Pixmaps.antialias(out);          // v19.1: as softedge.js does for the sprites in the atlas
        if(type.alwaysCreateOutline) R[name + "-outline"] = tex(out, name + "-outline", scale, filter, linear, R[name + "-outline"]);
        else{ pix.dispose(); pix = out; }
    }
    STATS.loaded++; STATS.px += pix.width * pix.height;
    return tex(pix, name, scale, filter, linear && ready == null, into);
}
/** phones: the region is there, its picture comes when the unit does */
const WAIT = {}; let blank = null, dead = [];
function empty(){ if(blank == null){ let p = new Pixmap(4, 4); blank = new Texture(p); p.dispose(); } return blank; }
/** the stand-in: the unit's icon stretched to the full size, nothing for its team cell */
function stand(r, name, w, h){
    let ic = $Core.atlas.find(name.replace(/-outline$/, "") + "-icon");
    if(ic.found()) r.set(ic); else r.set(empty()); r.width = w; r.height = h;
}
function sizeOf(f){ let d = new java.io.DataInputStream(f.read()); try{ d.skipBytes(16); return [d.readInt(), d.readInt()]; }finally{ d.close(); } }      // out of the head of the PNG
function later(name, e, filter, linear){
    let q = WAIT[e[3]] || (WAIT[e[3]] = {on: false, list: []}), type = $Vars.content.unit("synapse-" + e[3]), names = [name];
    if(e[4] == "body" && e.length < 6 && type.outlines && type.alwaysCreateOutline) names.push(name + "-outline");
    let z = HD.stats.hd ? [e[1], e[2]] : sizeOf(HD.file(e[0])), w = z[0], h = z[1];
    names.forEach($c5(w, h, e));
    q.list.push({name: name, e: e, filter: filter, linear: linear, unit: e[3], own: e[4] == "body" && e.length < 6 && type.outlines}); STATS.later++;
}
/** computers: everything that is still missing, decoded beside the game and handed over one a frame */
let AHEAD = {on: false, left: 0, t0: 0};
function ahead(){
    let list = []; for(let u in WAIT) WAIT[u].list.forEach($c6(list)); if(list.length == 0) return;
    list.sort($f7);
    let done = new java.util.concurrent.ArrayBlockingQueue(3), files = list.map($f8); AHEAD = {on: true, left: list.length, t0: $Time.millis()};
    let job = new java.lang.Thread(new java.lang.Runnable({run(){
        for(let i = 0; i < list.length; i++){
            let p = null; if(!list[i].got && !list[i].own) try{ p = new Pixmap(files[i].readBytes()); if(list[i].linear) Packages.arc.graphics.Pixmaps.bleed(p, 2); }catch(e){ p = null; }
            done.put([i, p]);
        }
    }}), "synapse-sprites"); job.setDaemon(true); job.setPriority(3); job.start();
    let take = $c9(done, list);
    Events.run(Trigger.update, $c10(take));
}
/** load the pictures of a unit now (does nothing once they are there) */
function want(unit){
    let q = WAIT[unit]; if(q === undefined || q.on) return; q.on = true; let type = $Vars.content.unit("synapse-" + unit);
    q.list.forEach($c11(type));
}
function free(){
    if(HD.stats.hd) return;                             // computers keep them
    for(let u in WAIT){ let q = WAIT[u]; if(!q.on) continue; q.on = false; q.list.forEach($f12); }
    $Core.app.post(run($f13));
}
let clock = 0;
const NAME = {};      // unit type id -> its name here, or null if it has no pictures to wait for
function look(){ require("vis").all($f14); }
Events.run(Trigger.update, () => { if(STATS.later == 0 || ++clock % 15 != 0 || !$Vars.state.isGame()) return; look(); });
Events.on(EventType.WorldLoadEvent, () => { if(STATS.later > 0) free(); });
function tex(pix, name, scale, filter, linear, into){
    if(linear) Packages.arc.graphics.Pixmaps.bleed(pix, 2);
    let t = new Texture(pix);
    t.setFilter(filter, filter);
    let w = pix.width, h = pix.height;
    pix.dispose();
    if(into != null){ into.set(t); into.scale = scale; return into; }
    let r = $Core.atlas.addRegion(name, t, 0, 0, w, h);
    r.scale = scale;
    return r;
}
Events.on(EventType.ClientLoadEvent, () => { $t4(); });
module.exports = {stats: STATS, regions: R, want: want};
function $t1(e, some, name, filter, linear, byUnit){ try{ $b1(e, some, name, filter, linear, byUnit); }catch(err){ STATS.failed++; $Log.err("[Synapse] lazy sprite " + name + ": " + err); } }
function $b1(e, some, name, filter, linear, byUnit){
            let type = $Vars.content.unit("synapse-" + e[3]);
            if(some && type != null) later(name, e, filter, linear);
            else R[name] = read(name, e, type, filter, linear, null);
            (byUnit[e[3]] || (byUnit[e[3]] = [])).push(name);
        }
function $t2(l, p){ try{ $b2(l, p); }catch(e){ STATS.failed++; $Log.err("[Synapse] lazy sprite " + l.name + ": " + e); } }
function $b2(l, p){ read(l.name, l.e, $Vars.content.unit("synapse-" + l.unit), l.filter, l.linear, R[l.name], p); }
function $t3(l, type){ try{ $b3(l, type); }catch(e){ STATS.failed++; $Log.err("[Synapse] lazy sprite " + l.name + ": " + e); } }
function $b3(l, type){ read(l.name, l.e, type, l.filter, l.linear, R[l.name]); }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] lazy sprites: " + e); } }
function $b4(){ load(); }
function $c5(w, h, e){ return n => { let r = $Core.atlas.addRegion(n, empty(), 0, 0, 4, 4); stand(r, n, w, h); r.scale = e[1] / w; R[n] = r; }; }
function $c6(list){ return l => list.push(l); }
function $f7(a, b){ return (a.e[1] * a.e[2] - b.e[1] * b.e[2]); }
function $f8(l){ return (HD.file(l.e[0])); }
function $c9(done, list){ return () => {
        let d = done.poll(); if(d == null) return; let l = list[d[0]], p = d[1]; AHEAD.left--;
        if(l.got){ if(p != null) p.dispose(); }
        else{ l.got = true; $t2(l, p); }
        if(AHEAD.left == 0){ AHEAD.on = false; STATS.later = 0; for(let u in WAIT) WAIT[u].on = true; $Log.info("[Synapse] lazy sprites: all " + STATS.loaded + " textures (" + (STATS.px / 1e6).toFixed(1) + " M px) there after " + $Time.timeSinceMillis(AHEAD.t0) + " ms beside the game"); }
    }; }
function $c10(take){ return () => { if(AHEAD.on) take(); }; }
function $c11(type){ return l => { if(l.got) return; if(HD.stats.hd) l.got = true; $t3(l, type); }; }
function $f12(l){ return ([l.name, l.name + "-outline"].forEach($f15)); }
function $f13(){ dead.forEach($f16); dead = []; }
function $f14(u){ let i = u.type.id, n = NAME[i]; if(n === undefined){ n = String(u.type.name); n = NAME[i] = n.indexOf("synapse-") == 0 && WAIT[n.substring(8)] !== undefined ? n.substring(8) : null; } if(n !== null && !WAIT[n].on) want(n); }
function $f15(n){ let r = R[n]; if(r == null) return; let t = r.texture; stand(r, n, r.width, r.height); if(t == r.texture) return; dead.push(t); STATS.freed++; }
function $f16(t){ return (t.dispose()); }
})();
