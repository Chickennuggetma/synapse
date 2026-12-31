// v16.1: a build-menu section of its own for vehicles. Category is a Java enum with ten fixed values, so an eleventh is made by hand:
// an instance allocated without a constructor, given a name and a number, and put into Category.all, which the build menu goes through.
// If any of it fails (a phone, a future game version), the parts simply stay in the Units section.
(function(){
let CAT = null;
try{
    if(Vars.mobile) throw "not possible on phones, the parts are in the Units section";       // Android has no way to change Category.all
    const F = java.lang.Class.forName("sun.misc.Unsafe").getDeclaredField("theUnsafe"); F.setAccessible(true); let U = F.get(null), C = java.lang.Class.forName("mindustry.type.Category", true, Vars.mods.getClass().getClassLoader()), EN = java.lang.Class.forName("java.lang.Enum");
    let c = U.allocateInstance(C); U.putObject(c, U.objectFieldOffset(EN.getDeclaredField("name")), "vehicles"); U.putInt(c, U.objectFieldOffset(EN.getDeclaredField("ordinal")), Category.all.length);
    let n = Category.all.length, a = java.lang.reflect.Array.newInstance(C, n + 1); for(let i = 0; i < n; i++) a[i] = Category.all[i]; a[n] = c;
    let f = C.getDeclaredField("all"); U.putObject(U.staticFieldBase(f), U.staticFieldOffset(f), a);
    if(Category.all.length == n + 1) CAT = c;
}catch(e){ Log.info("[Synapse] vehicle section: " + e); }
function fixMenu(){
    try{
        if(Vars.headless || Vars.ui == null || Vars.ui.hudfrag == null) return; let p = Vars.ui.hudfrag.blockfrag, f = p.getClass().getDeclaredField("categoryEmpty"); f.setAccessible(true);
        if(java.lang.reflect.Array.getLength(f.get(p)) < Category.all.length) f.set(p, java.lang.reflect.Array.newInstance(java.lang.Boolean.TYPE, Category.all.length));
    }catch(e){ Log.err("[Synapse] vehicle section menu: " + e); }
}
fixMenu();
if(CAT != null){
    Core.bundle.getProperties().put("category.vehicles", "Vehicles"); Core.bundle.getProperties().put("category.vehicles.name", "Vehicles");
    Events.on(EventType.ContentInitEvent, () => { Vars.content.blocks().each(cons(b => { if(String(b.name).indexOf("synapse-vehicle-") == 0) b.category = CAT; })); });
    let icon = () => { try{ let d = new TextureRegionDrawable(Core.atlas.find("synapse-category-vehicles")); d.setMinWidth(32); d.setMinHeight(32); Icon.icons.put("vehicles", d); }catch(e){ Log.err("[Synapse] vehicle section icon: " + e); } };
    Events.on(EventType.ClientLoadEvent, () => { icon(); fixMenu(); try{ Vars.ui.hudfrag.blockfrag.rebuild(); }catch(e){} });
}
module.exports = {cat: () => CAT};
})();
