// v16.0: WALLED transport (user: any conveyor or transport block can be turned into a wall that still carries things at the same
// speed). Every non-solid transport block gets a twin "walled-<name>": same class, every stat copied from the original after
// content init, but solid, tougher, and in the way of every ground unit. A "Walled" switch appears while a transport block is
// selected (key: K); with it on you place the twin, and dragging it over an existing line converts that line in place.
// The twins are plain Java blocks, so they cost no script time; only their armour corners are drawn here, for tiles on screen.
const $Items = Items, $EventType = EventType, $Vars = Vars, $Core = Core, $Math = Math, $Draw = Draw, $Log = Log;
(function(){
const LIST = require("walled-data"), routing = require("routing");
const CLS = {Conveyor: Conveyor, ArmoredConveyor: ArmoredConveyor, StackConveyor: StackConveyor, Junction: Junction, BufferedItemBridge: BufferedItemBridge, ItemBridge: ItemBridge, Router: Router, Sorter: Sorter, OverflowGate: OverflowGate, Conduit: Conduit, ArmoredConduit: ArmoredConduit, LiquidJunction: LiquidJunction, LiquidBridge: LiquidBridge, LiquidRouter: LiquidRouter};
let WALL = {}, BASE = {}, pairs = [], on = false, tracked = {}, rim = [], STATS = {};
const Mod = java.lang.reflect.Modifier;
const SKIP = {}; ["name", "id", "buildType", "minfo", "localizedName", "description", "details", "techNode", "stats", "solid", "health", "armor", "requirements", "buildVisibility", "placeablePlayer", "alwaysUnlocked", "unlocked",
    "underBullets", "junctionReplacement", "bridgeReplacement", "lastBuild", "subclass", "scaledHealth", "buildTime", "shownPlanets", "databaseTabs", "iconId", "selectionSize"].forEach(n => SKIP[n] = true);

LIST.forEach(l => {
    $t1(l);
});
function copyFields(from, to, only){
    let fs = to.getClass().getFields();
    for(let i = 0; i < fs.length; i++){
        let f = fs[i], m = f.getModifiers(), n = String(f.getName());
        if(Mod.isStatic(m) || Mod.isFinal(m) || SKIP["$" + n] || SKIP.hasOwnProperty(n)) continue;
        let t = String(f.getType().getSimpleName());
        if(only != null && t.indexOf("Region") < 0) continue;
        $t2(t, f, to, from, only, n);
    }
}
function plate(b){      // what the armour adds, by the dearest metal of the original
    let has = {}; for(let i = 0; i < b.requirements.length; i++) has[b.requirements[i].item.name] = true;
    let a = b.size * b.size;
    if(has["phase-fabric"] || has["surge-alloy"] || has["thorium"]) return [$Items.thorium, 6 * a, 800 * a, 8];
    if(has["plastanium"] || has["titanium"]) return [$Items.titanium, 6 * a, 440 * a, 4];
    return [$Items.copper, 6 * a, 320 * a, 1];
}
Events.on($EventType.ContentInitEvent, () => {
    pairs.forEach($f5);
    // lines dragged across each other use walled junctions / bridges
    for(let id in BASE){ let b = $Vars.content.block(+id), a = BASE[id]; if(a instanceof Conveyor || a instanceof Conduit){ let w = $f6; b.junctionReplacement = w(a.junctionReplacement); b.bridgeReplacement = w(a.bridgeReplacement); } }
});
const baseOf = b => b == null ? null : BASE[b.id] || b, wallOf = b => b == null ? null : WALL[b.id] || null, isWalled = b => b != null && BASE[b.id] !== undefined;

// ---------------------------------------------------------------- the switch
function setOn(v){ on = v; let c = $Vars.control.input.block; if(c == null) return; if(on && wallOf(c) != null) $Vars.control.input.block = wallOf(c); else if(!on && isWalled(c)) $Vars.control.input.block = baseOf(c); }
let lit = null;
const corner = require("corner");
Events.on($EventType.ClientLoadEvent, () => {
    $t4();
});
Events.run(Trigger.update, () => {
    if($Vars.headless || $Vars.state.isMenu()) return;
    let c = $Vars.control.input.block;
    if(c != null && !$Core.scene.hasField() && !$Vars.mobile && $Core.input.keyTap(KeyCode.k) && (wallOf(c) != null || isWalled(c))) setOn(!on);
    if(on && c != null && wallOf(c) != null) $Vars.control.input.block = c = wallOf(c);
    if(c != lit){ if(lit != null && isWalled(lit)) lit.placeablePlayer = false; lit = c; if(c != null && isWalled(c)) c.placeablePlayer = true; }
});

// ---------------------------------------------------------------- armour corners
let cells = {};      // "cx,cy" (16-tile cells) -> {pos: size}
const key = (x, y) => (x >> 4) + "," + (y >> 4);
function add(b){ let k = key(b.tileX(), b.tileY()); (cells[k] || (cells[k] = {}))[b.pos()] = b; }
Events.on($EventType.WorldLoadEvent, () => { cells = {}; Groups.build.each(cons($f7)); });
Events.on($EventType.TileChangeEvent, e => { let b = e.tile.build; if(b != null && isWalled(b.block)) add(b); });
Events.run(Trigger.draw, () => {
    if($Vars.headless || rim.length == 0) return; let some = false; for(let k in cells){ some = true; break; } if(!some) return;
    let c = $Core.camera, x0 = $Math.floor((c.position.x - c.width / 2) / 128) - 1, x1 = $Math.floor((c.position.x + c.width / 2) / 128) + 1, y0 = $Math.floor((c.position.y - c.height / 2) / 128) - 1, y1 = $Math.floor((c.position.y + c.height / 2) / 128) + 1;
    if((x1 - x0) * (y1 - y0) > 400) return;         // zoomed far out: too small to see
    $Draw.z(Layer.block + 0.2); $Draw.color();
    for(let x = x0; x <= x1; x++) for(let y = y0; y <= y1; y++){ let m = cells[x + "," + y]; if(m === undefined) continue; for(let p in m){ let b = m[p]; if(!b.isValid()){ delete m[p]; continue; } $Draw.rect(rim[b.block.size], b.x, b.y); } }
    $Draw.reset();
});
module.exports = {baseOf: baseOf, wallOf: wallOf, isWalled: isWalled, setOn: setOn, on: () => on, count: () => Object.keys(BASE).length};
function $t1(l){ try{ $b1(l); }catch(e){ $Log.err("[Synapse] walled " + l[0] + ": " + e); } }
function $b1(l){
        let short = l[0].replace("synapse-", ""), c = l[1].split("*"), b;
        if(c.length > 1) b = c[0] == "Sorter" ? routing.sorter("walled-" + short, c[1] == "1") : routing.gate("walled-" + short, c[1] == "1");
        else b = new CLS[c[0]]("walled-" + short);
        b.solid = true; b.update = true; b.category = Category.distribution; b.requirements = ItemStack["with"]($Items.copper, 1);
        b.buildVisibility = BuildVisibility.shown; b.placeablePlayer = false; b.alwaysUnlocked = true;
        pairs.push([l[0], b]);
    }
function $t2(t, f, to, from, only, n){ try{ $b2(t, f, to, from, only, n); }catch(e){ if(only == null) $Log.warn("[Synapse] walled field " + n + ": " + e); } }
function $b2(t, f, to, from, only, n){ if(t == "float") f.setFloat(to, f.getFloat(from)); else if(t == "int") f.setInt(to, f.getInt(from)); else if(t == "boolean") f.setBoolean(to, f.getBoolean(from)); else f.set(to, f.get(from)); }
function $t3(a, b, p){ try{ $b3(a, b, p); }catch(e){ $Log.err("[Synapse] walled copy " + p[0] + ": " + e); } }
function $b3(a, b, p){
            copyFields(a, b, null);
            let pl = plate(a), req = [], done = false;
            for(let i = 0; i < a.requirements.length; i++){ let s = a.requirements[i]; if(s.item == pl[0]){ req.push(new ItemStack(s.item, s.amount + pl[1])); done = true; }else req.push(new ItemStack(s.item, s.amount)); }
            if(!done) req.push(new ItemStack(pl[0], pl[1]));
            b.requirements = java.lang.reflect.Array.newInstance(ItemStack, req.length); req.forEach($c8(b));
            b.buildTime = a.buildTime + pl[1] * pl[0].cost * 1.2 * 1.4; b.health = $Math.round($Math.max(a.health, 20) + pl[2]); b.armor = a.armor + pl[3];
            b.localizedName = "Walled " + a.localizedName; b.description = "The " + a.localizedName + " inside a wall: moves things exactly as fast, but nothing on the ground can walk over it, friend or foe. Flyers, hoverers and long legs still get across.";
            b.solid = true; b.underBullets = false; b.priority = TargetPriority.base; b.shownPlanets.clear(); b.shownPlanets.addAll(a.shownPlanets);
            WALL[a.id] = b; BASE[b.id] = a;
        }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] walled ui: " + e); } }
function $b4(){
        for(let id in BASE){ let b = $Vars.content.block(+id), a = BASE[id]; copyFields(a, b, true); b.uiIcon = a.uiIcon; b.fullIcon = a.fullIcon; }
        rim = [null, $Core.atlas.find("synapse-walled-rim-1"), $Core.atlas.find("synapse-walled-rim-2")];
        $Vars.ui.hudGroup.fill(cons($f9));
    }
function $f5(p){
        let a = $Vars.content.block(p[0]), b = p[1]; if(a == null) return;
        $t3(a, b, p);
    }
function $f6(x){ return (x == null ? null : WALL[x.id] || x); }
function $f7(b){ if(isWalled(b.block)) add(b); }
function $c8(b){ return (s, i) => { b.requirements[i] = s; }; }
function $f9(t){
            let M = $Vars.mobile, b = null; if(M) corner.add(t, 1); else t.bottom();      // v23.2.2: phones: top right corner, under "Upgrade all"
            b = t.button("Walled", Icon.defense, Styles.togglet, run($f10)).size(M ? 124 : 150, 46).padBottom(M ? 0 : 12).get();
            b.update(run(() => b.setChecked(on))); b.addListener(new Tooltip(cons($f11)));
            t.visibility = boolp($f12);
        }
function $f10(){ return (setOn(!on)); }
function $f11(tt){ return (tt.background(Styles.black6).margin(4).add("Build this transport block as a wall [accent](V)[]")); }
function $f12(){ let c = $Vars.control.input.block; return $Vars.ui.hudfrag.shown && !$Vars.state.isMenu() && !($Vars.mobile && corner.box.open()) && c != null && (wallOf(c) != null || isWalled(c)); }
})();
