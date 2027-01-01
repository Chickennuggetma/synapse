// v14.61: much bigger schematics (vanilla caps them at 64x64 tiles; now 400x400, any number of blocks).
// Vanilla draws each schematic's preview into a framebuffer of 32 px per tile: a 400-tile schematic would need a
// 12800 px texture (~650 MB) and crash or run out of video memory. So big schematics (over BIG tiles a side) get a
// lighter preview made here first - block icons at a few pixels per tile in a framebuffer of at most ~2048 px - and put
// into the game's preview cache, so vanilla never builds the huge one.
const $Vars = Vars, $Math = Math, $Draw = Draw, $Core = Core, $Log = Log;
(function(){
const MAXS = 400, BIG = 96, PX = 2048;
$Vars.maxSchematicSize = MAXS;

let field = null, done = new java.util.HashSet();
function previews(){
    if(field == null){ field = java.lang.Class.forName("mindustry.game.Schematics", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("previews"); field.setAccessible(true); }   // v15.05: Vars.schematics is a subclass (loadout.js)
    return field.get($Vars.schematics);
}
function lightPreview(s){
    let pad = 2, tw = s.width + pad * 2, th = s.height + pad * 2;
    let r = $Math.max(2, $Math.floor(PX / $Math.max(tw, th)));     // pixels per tile
    let fb = new FrameBuffer(tw * r, th * r);
    let pm = Tmp.m1.set($Draw.proj()), tm = Tmp.m2.set($Draw.trans());
    $Draw.flush();
    fb.begin(Color.clear);
    $Draw.trans().idt();
    // the same flip as vanilla's finished preview (its second pass draws the buffer upside down)
    $Draw.proj().setOrtho(0, th * 8, tw * 8, -th * 8);
    $Draw.color(Color.valueOf("00000044")); Fill.rect(tw * 4, th * 4, s.width * 8, s.height * 8); $Draw.color();
    s.tiles.each(cons($c6(pad)));
    $Draw.flush();
    fb.end();
    $Draw.proj(pm); $Draw.trans(tm);
    return fb;
}
$Core.app.addListener(extend(ApplicationListener, {
    update(){
        if($Vars.headless || $Vars.schematics == null) return;
        $t1();
    }
}));
// The game refuses to READ a schematic bigger than 128x128 (or with more than 16384 blocks) - saved big ones would vanish
// on the next launch. readBig() is the same reader without those limits; at load it picks up every .msch file the game
// skipped, and the schematics screen gets a "Paste big" button for big schematics copied as text.
const DIS = java.io.DataInputStream, HEADER = [109, 115, 99, 104];        // "msch"
function readBig(input){
    for(let i = 0; i < 4; i++) if(input.read() != HEADER[i]) throw "not a schematic file";
    let ver = input.read(); if(ver > 1) throw "unknown schematic version " + ver;
    let st = new DIS(new java.util.zip.InflaterInputStream(input));
    try{
        let w = st.readShort(), h = st.readShort(), map = new Packages.arc.struct.StringMap(), n = st.readUnsignedByte();
        for(let i = 0; i < n; i++) map.put(st.readUTF(), st.readUTF());
        // the content ids the schematic was saved with (type ordinal -> name -> id), mapped to this game's content
        let mapper = null;
        if(map.containsKey("contentMap")){
            // (written by arc's Json in minimal form, e.g. {1:{copper:0,"titanium-conveyor":3}}; parsed here because rhino
            // can't walk arc's IntMap / ObjectIntMap iterators)
            let txt = String(map.get("contentMap", "{}")), M = {}, outer = /(\d+)\s*:\s*\{([^}]*)\}/g, m1;
            while((m1 = outer.exec(txt)) != null){
                let ct = Packages.mindustry.ctype.ContentType.all[parseInt(m1[1])], sub = {}, inner = /"?([^",:{}\s]+)"?\s*:\s*(-?\d+)/g, m2;
                while((m2 = inner.exec(m1[2])) != null) sub[parseInt(m2[2])] = $Vars.content.getByName(ct, m2[1]);
                M[parseInt(m1[1])] = sub;
            }
            mapper = new Packages.mindustry.io.TypeIO.ContentMapper({get: $c7(M)});
        }
        let labels = null; try{ labels = Packages.mindustry.io.JsonIO.read(java.lang.Class.forName("[Ljava.lang.String;"), map.get("labels", "[]")); }catch(e){}
        let blocks = [], nb = st.readUnsignedByte();
        for(let i = 0; i < nb; i++){
            let name = st.readUTF(), b = $Vars.content.getByName(Packages.mindustry.ctype.ContentType.block, Packages.mindustry.io.SaveFileReader.fallback.get(name, name));
            blocks.push(b == null || b instanceof Packages.mindustry.world.blocks.legacy.LegacyBlock ? Blocks.air : b);
        }
        let total = st.readInt(), reads = new Packages.arc.util.io.Reads(st), tiles = new Packages.arc.struct.Seq($Math.min(total, 1 << 20));
        for(let i = 0; i < total; i++){
            let b = blocks[st.readByte() & 0xff], pos = st.readInt();
            let cfg = ver == 0 ? (st.readInt(), null) : Packages.mindustry.io.TypeIO.readObject(reads, false, mapper);
            let rot = st.readByte();
            if(b != null && b != Blocks.air) tiles.add(new Packages.mindustry.game.Schematic.Stile(b, Packages.arc.math.geom.Point2.x(pos), Packages.arc.math.geom.Point2.y(pos), cfg, rot));
        }
        let out = new Packages.mindustry.game.Schematic(tiles, map, w, h);
        if(labels != null) out.labels.addAll(labels);
        return out;
    }finally{ st.close(); }
}
function loadSkipped(){
    let have = new java.util.HashSet();
    $Vars.schematics.all().each(cons($c8(have)));
    let n = 0;
    $Vars.schematicDirectory.walk(cons(f => {
        if(f.extension() != $Vars.schematicExtension || have.contains(f.absolutePath())) return;
        try{ let s = readBig(f.read(8192)); s.file = f; $Vars.schematics.all().add(s); n++; }
        catch(e){ $Log.warn("[Synapse] bigschem: could not read " + f.name() + ": " + e); }
    }));
    if(n > 0) $Log.info("[Synapse] bigschem: loaded " + n + " big schematics");
}
Events.on(EventType.ClientLoadEvent, () => {
    // the game loads its schematics after this event: pick up the skipped big ones a few frames later (Time doesn't run
    // in the menu, so count frames) and again whenever the schematics screen opens
    let frames = 0, L = extend(ApplicationListener, { update(){ if(++frames == 90){ $t2(); $Core.app.post(run(() => $Core.app.removeListener(L))); } } });
    $Core.app.addListener(L);
    $t3();
});
module.exports = {MAXS: MAXS, BIG: BIG, readBig: readBig, loadSkipped: loadSkipped};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] bigschem: " + e); } }
function $b1(){
            let all = $Vars.schematics.all(), map = null;
            for(let i = 0; i < all.size; i++){
                let s = all.get(i);
                if(done.contains(s) || $Math.max(s.width, s.height) <= BIG) continue;
                if(map == null) map = previews();
                done.add(s);
                if(!map.containsKey(s)) map.put(s, lightPreview(s));
            }
        }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] bigschem load: " + e); } }
function $b2(){ loadSkipped(); }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] bigschem button: " + e); } }
function $b3(){
        let dlg = $Vars.ui.schematics;
        dlg.shown(run($c9(dlg)));
    }
function $t4(){ try{ $b4(); }catch(e){} }
function $b4(){ loadSkipped(); }
function $t5(dlg){ try{ $b5(dlg); }catch(e){ $Vars.ui.showInfo("Couldn't read a schematic from the clipboard:\n" + e); } }
function $b5(dlg){
                    let txt = $Core.app.getClipboardText();
                    let s = readBig(new java.io.ByteArrayInputStream(java.util.Base64.getDecoder().decode(String(txt).trim())));
                    $Vars.schematics.add(s); dlg.hide(); dlg.show();
                    $Vars.ui.showInfoFade("Imported " + s.name() + " (" + s.width + "x" + s.height + ")");
                }
function $c6(pad){ return t => {
        let b = t.block; if(b == null) return;
        let off = (b.size + 1) % 2 * 4, x = (t.x + pad) * 8 + off, y = (t.y + pad) * 8 + off;
        let reg = b.fullIcon;
        if(reg == null || !reg.found()) return;
        $Draw.rect(reg, x, y, b.size * 8, b.size * 8, b.rotate ? t.rotation * 90 : 0);
    }; }
function $c7(M){ return (type, id) => { let sub = M[type.ordinal()]; return sub != null && sub[id] != null ? sub[id] : null; }; }
function $c8(have){ return s => { if(s.file != null) have.add(s.file.absolutePath()); }; }
function $c9(dlg){ return () => {
            $t4();
            if(dlg.buttons.find("syn-bigpaste") != null) return;
            if($Core.graphics.getWidth() / Scl.scl(1) < 660) dlg.buttons.row();      // v23.3: no room for three buttons side by side on an upright phone
            dlg.buttons.button("Paste big", Icon.paste, run($c10(dlg))).size(210, 64).name("syn-bigpaste");
        }; }
function $c10(dlg){ return () => {
                $t5(dlg);
            }; }
})();
