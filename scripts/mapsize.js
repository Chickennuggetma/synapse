// v14.51: any map size in the editor. Vanilla's resize dialog (also used for new maps) only takes 50..800 and three
// digits; this lifts it to 1..32767 (the map format stores sizes as 16-bit numbers and packs tile positions into
// them, so that is the real ceiling) and widens the text fields. A note under the fields shows the tile count and
// warns when a map is so big it will need a lot of memory.
const $Core = Core;
(function(){
const MRD = Packages.mindustry.editor.MapResizeDialog;
const MAX = 32767;
Events.on(EventType.ClientLoadEvent, () => {
    $t1();
});

let done = new java.util.WeakHashMap();
function fields(el, out){
    if(el instanceof TextField) out.push(el);
    if(el instanceof Group){ let ch = el.getChildren(); for(let i = 0; i < ch.size; i++) fields(ch.get(i), out); }
    return out;
}
$Core.app.addListener(extend(ApplicationListener, {update(){
    return $t2();
}}));
module.exports = {max: MAX};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] mapsize: " + e); } }
function $b1(){ MRD.minSize = 1; MRD.maxSize = MAX; }
function $t2(){ try{ return $b2(); }catch(e){} }
function $b2(){
        if($Core.scene == null) return;
        let d = $Core.scene.getDialog();
        if(d == null || !(d instanceof MRD)) return;
        let fs = fields(d, []);
        if(fs.length < 2 || done.get(fs[0]) != null) return;      // the dialog rebuilds its fields every time it opens
        fs.forEach($f3);
        let w = fs[0], h = fs[1];
        d.cont.row();
        d.cont.label(prov($c4(w, h))).colspan(2).padTop(6).center();
    }
function $f3(f){ f.setMaxLength(5); done.put(f, true); }
function $c4(w, h){ return () => {
            let a = parseInt(String(w.getText())) || 0, b = parseInt(String(h.getText())) || 0, n = a * b;
            let s = "[lightgray]" + a + " x " + b + " = " + Math.round(n).toLocaleString() + " tiles";
            if(n > 25000000) s += "\n[scarlet]Enormous: may run out of memory or take minutes to load.";
            else if(n > 4000000) s += "\n[orange]Very large: needs plenty of memory and a strong PC.";
            return s;
        }; }
})();
