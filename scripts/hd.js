// v23.2 ONE MOD FOR COMPUTERS AND PHONES. Mindustry decodes every sprite of a mod at once while it starts; at full size that
// is far more memory than a phone has, and the game was closed by the phone. So sprites/ holds half-size sprites (drawn at
// their full size: "texturescale: 2" in mod.hjson) and hd/ holds the full-size ones. Scripts run just before the game reads
// the sprites, so on a computer this script puts the full-size folders in place of the small ones first. A phone never
// touches hd/. If anything here fails, the half-size sprites are used and the mod still works. Must be required first.
const $Vars = Vars, $Log = Log, $EventType = EventType;
(function(){
const S = {hd: false, phone: !$Vars.headless && $Vars.mobile, why: "", outlines: 0};
let mod = $Vars.mods.getMod("synapse"), root = mod == null ? null : mod.root;
let has = () => root != null && root.child("hd").child("sprites").exists();
function field(o, n){ let c = o.getClass(); while(c != null){ let f = c.getDeclaredFields(); for(let i = 0; i < f.length; i++) if(String(f[i].getName()) == n){ f[i].setAccessible(true); return f[i]; } c = c.getSuperclass(); } throw "no field " + n; }
function swap(){
    let hd = root.child("hd"), DIRS = ["sprites", "sprites-override"];
    if(String(root.getClass().getName()).endsWith("ZipFi")){
        DIRS.forEach($c3(hd));
    }else{                                                      // an unpacked mod (Steam workshop): a folder that answers with hd/ for these names
        let old = root;
        field(mod, "root").set(mod, new JavaAdapter(Fi, {child(n){ return old.child(DIRS.indexOf(String(n)) >= 0 && hd.child(n).exists() ? "hd/" + n : n); }}, old.file()));
        if(String(mod.root.child("sprites").path()).indexOf("hd/sprites") < 0) throw "folder not replaced";
    }
    mod.meta.texturescale = 1; S.hd = true;
}
if(!$Vars.headless && has()){
    if(!S.phone) try{ swap(); }catch(e){ S.why = String(e); mod.meta.texturescale = 2; $Log.err("[Synapse] full-size sprites: " + e); }
    // half-size sprites get a thinner outline. The units do not exist yet; a helper content in a list that nobody uses comes before them in the icon step
    if(!S.hd){
        let T = ContentType.mech_UNUSED, it = extend(StatusEffect, "half-size-outlines", {isHidden(){ return true; }, loadIcon(){}, load(){}, createIcons(packer){
            $Vars.content.units().each($f4); }});
        $Vars.content.getBy(ContentType.status).remove(it); $Vars.content.getBy(T).add(it);
        Events.on($EventType.ClientLoadEvent, () => $Vars.content.getBy(T).remove(it));
    }
    if(S.hd) Events.on($EventType.ClientLoadEvent, () => { $t1(); });
    $Log.info("[Synapse] sprites: " + (S.hd ? "full size" : "half size" + (S.phone ? " (phone)" : "")));
}
/** phones: the game needs about 100 bytes and more for every tile, so the giant maps cannot work there; the big ones get a warning */
function phoneMaps(){
    let all = $Vars.maps.all(); for(let i = all.size - 1; i >= 0; i--){ let m = all.get(i), a = m.width * m.height; if(m.mod != mod) continue;
        if(a > 1500000){ all.remove(m); S.hidden = (S.hidden || 0) + 1; }
        else if(a > 700000) m.tags.put("description", "[scarlet]Very big: may close the game on phones with little memory.[] " + (m.tags.get("description") || "")); }
}
if(S.phone) Events.on($EventType.ClientLoadEvent, () => { $t2(); });
/** the full Unit Arena takes the place of the smaller one for phones */
function maps(){
    let dir = root.child("hd").child("maps"), M = Packages.mindustry.io.MapIO, all = $Vars.maps.all(); if(!dir.exists()) return;
    dir.list().forEach($c5(all, M));
}
/** a file of the mod: the full-size one on a computer, the small one otherwise */
function file(){
    let parts = []; for(let i = 0; i < arguments.length; i++) String(arguments[i]).split("/").forEach($c6(parts));      // a zip wants one folder at a time
    let at = $c7(parts), big = S.hd ? at(root.child("hd")) : null;
    return big != null && big.exists() ? big : at(root);
}
module.exports = {stats: S, file: file};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] full-size maps: " + e); } }
function $b1(){ maps(); }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] maps on phones: " + e); } }
function $b2(){ phoneMaps(); }
function $c3(hd){ return d => { let a = root.child(d), b = hd.child(d); if(!a.exists() || !b.exists()) return; a.list(); b.list(); let f = field(a, "children"); f.set(a, f.get(b)); }; }
function $f4(u){ if(u.minfo.mod == mod && u.outlineRadius > 1){ u.outlineRadius = 1; S.outlines++; } }
function $c5(all, M){ return f => { for(let i = 0; i < all.size; i++){ let m = all.get(i); if(m.mod == mod && String(m.file.name()) == String(f.name())){ let n = M.createMap(f, false); n.mod = mod; if(n.name() == null) n.tags.put("name", m.file.nameWithoutExtension()); n.texture = m.texture; all.set(i, n); S.maps = (S.maps || 0) + 1; } } }; }
function $c6(parts){ return p => parts.push(p); }
function $c7(parts){ return f => { parts.forEach(p => f = f.child(p)); return f; }; }
})();
