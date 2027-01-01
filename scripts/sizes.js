// v4.3: size picker. Blocks that come in several sizes show only their smallest size in the build menu. Selecting any
// of them opens a small menu on the left edge of the screen listing every size of that block; tap one to place that size.
// (Hidden sizes use placeablePlayer = false, which only hides them from the build menu; they can still be placed.)
// v14.25: every wall family has more sizes: Serpulo 1 2 3 4 5 6 8 10 12, Erekir 1 2 3 4 5 6 8 (missing names are skipped)
const $Log = Log, $EventType = EventType, $Vars = Vars, $Core = Core;
const W = m => [m + "-wall", m + "-wall-large"].concat(["huge", "massive", "giant", "colossal", "mammoth", "gargantuan", "titanic"].map($c9(m)));
const PAY = k => ["synapse-micro-payload-" + k, "synapse-light-payload-" + k, "payload-" + k, "synapse-compact-payload-" + k,
    "synapse-heavy-payload-" + k, "synapse-titan-payload-" + k, "synapse-colossal-payload-" + k, "synapse-gargantuan-payload-" + k];
const TITANIC = n => [n, "synapse-industrial-" + n, "synapse-titanic-" + n];   // v6.9: + the Industrial mid tier
const real = b => { return $t1(b); };       // v16.0: a walled conveyor counts as its original here
const FAMILIES = [
    W("copper"), W("titanium"), W("plastanium"), W("thorium"), W("phase"), W("surge"),
    ["synapse-identitum-wall", "synapse-identitum-wall-large"].concat(["huge", "massive", "giant", "colossal", "mammoth", "gargantuan", "titanic"].map(a => "synapse-" + a + "-identitum-wall")),
    // v15.02: Duranium and Quadanium walls (1 2 3 4 5 6 8 10 12)
    ["synapse-duranium-wall", "synapse-duranium-wall-large"].concat(["huge", "massive", "giant", "colossal", "mammoth", "gargantuan", "titanic"].map(a => "synapse-" + a + "-duranium-wall")),
    ["synapse-quadanium-wall", "synapse-quadanium-wall-large"].concat(["huge", "massive", "giant", "colossal", "mammoth", "gargantuan", "titanic"].map(a => "synapse-" + a + "-quadanium-wall")),
    ["thorium-reactor", "synapse-fission-core"],      // v15.02: the Fission Core is the Thorium Reactor's upgrade
    // v5.3.1: Erekir walls (1x1, 2x2 and the Synapse 3x3); families only ever hold blocks of one planet
    W("beryllium"), W("tungsten"), W("reinforced-surge"), W("carbide"),
    ["door", "door-large", "synapse-titanic-door"],
    ["mender", "mend-projector", "synapse-restoration-projector", "synapse-renewal-projector", "synapse-rebirth-spire", "synapse-sanctum-spire"],
    ["synapse-warden-block", "synapse-warden-wall", "synapse-warden-wall-medium", "synapse-warden-wall-large", "synapse-warden-wall-great",
     "synapse-warden-wall-huge", "synapse-warden-wall-colossal"],      // v14.20, v14.25
    ["synapse-force-node", "synapse-compact-force-projector", "force-projector", "synapse-aegis-projector", "synapse-bastion-projector", "synapse-citadel-dome"],
    ["synapse-overdriver", "overdrive-projector", "overdrive-dome", "synapse-overdrive-spire", "synapse-hyperdrive-dome", "synapse-chronos-dome"],
    ["illuminator", "synapse-floodlight", "synapse-arc-beacon", "synapse-lighthouse"],
    ["synapse-core-spark", "synapse-core-kernel", "core-shard", "core-foundation", "core-nucleus", "synapse-core-vanguard", "synapse-core-monolith", "synapse-core-paragon", "synapse-core-apotheosis"],
    PAY("conveyor"), PAY("router"), PAY("loader"), PAY("unloader"), PAY("deconstructor"),
    ["synapse-micro-block-constructor", "synapse-light-block-constructor", "synapse-compact-block-constructor", "synapse-heavy-block-constructor",
        "synapse-titan-block-constructor", "synapse-colossal-block-constructor", "synapse-gargantuan-block-constructor"],
    ["synapse-payload-flinger", "synapse-payload-sling", "synapse-payload-ballista", "synapse-payload-catapult", "synapse-payload-railgun",
        "synapse-orbital-payload-cannon", "synapse-stellar-payload-cannon"],
    ["pneumatic-drill", "synapse-thorium-drill", "synapse-surge-drill"],   // v14.44: Thorium Drill (2x2) after the pneumatic
    ["steam-generator", "synapse-turbo-steam-generator", "synapse-steam-megaturbine"],   // v14.44: the steam turbines
    ["blast-drill", "synapse-fracture-drill", "synapse-seismic-drill", "synapse-tectonic-drill"],
    ["oil-extractor", "synapse-deep-oil-rig", "synapse-abyssal-oil-rig", "synapse-mantle-siphon"],
    ["synapse-magma-tap", "synapse-deep-magma-tap"],
    ["graphite-press", "multi-press", "synapse-industrial-graphite-press", "synapse-titanic-graphite-press"], ["silicon-smelter", "silicon-crucible", "synapse-industrial-silicon-smelter", "synapse-titanic-silicon-smelter"], TITANIC("kiln"), TITANIC("plastanium-compressor"), TITANIC("phase-weaver"),
    TITANIC("surge-smelter"), TITANIC("pyratite-mixer"), TITANIC("blast-mixer"), TITANIC("cryofluid-mixer"), TITANIC("melter"),
    TITANIC("spore-press"), ["synapse-blastanium-mixer", "synapse-industrial-blastanium-mixer", "synapse-titanic-blastanium-mixer"],
    ["disassembler", "synapse-atomic-disassembler"], ["cultivator", "synapse-spore-incubator", "synapse-spore-ark"],
    // v6.7.1: storage: the 1x1 Crate, the container and the vault
    ["synapse-crate", "container", "vault", "synapse-depot", "synapse-warehouse", "synapse-stockpile", "synapse-repository", "synapse-treasury", "synapse-megavault"],
    // v7.0: liquid tanks and pumps
    ["liquid-container", "liquid-tank", "synapse-cistern", "synapse-reservoir", "synapse-basin", "synapse-aquifer-tank", "synapse-deluge-tank", "synapse-ocean-tank"],
    ["rotary-pump", "impulse-pump", "synapse-hydraulic-pump", "synapse-turbine-pump", "synapse-abyssal-pump"],
    ["repair-point", "repair-turret", "synapse-repair-array", "synapse-repair-spire", "synapse-repair-nexus", "synapse-repair-apex"],   // v14.35
    ["synapse-slag-reclaimer", "synapse-industrial-slag-reclaimer", "synapse-heavy-slag-reclaimer", "synapse-titanic-slag-reclaimer"],
    // v14.36: every upgrade tier is in the picker too (same-size tiers keep the order listed here)
    ["conveyor", "titanium-conveyor", "armored-conveyor", "synapse-hyper-conveyor", "synapse-arc-conveyor", "synapse-quantum-conveyor"],
    ["plastanium-conveyor", "synapse-quantum-batch-conveyor"],
    ["junction", "synapse-hyper-junction", "synapse-arc-junction", "synapse-quantum-junction"],
    ["bridge-conveyor", "synapse-titanium-bridge-conveyor", "phase-conveyor", "synapse-quantum-phase-conveyor"],
    ["synapse-wormhole-conveyor", "mass-driver"],
    ["router", "synapse-hyper-router", "synapse-arc-router", "synapse-quantum-router",
     "distributor", "synapse-hyper-distributor", "synapse-arc-distributor", "synapse-quantum-distributor"],
    ["sorter", "synapse-hyper-sorter", "synapse-arc-sorter", "synapse-quantum-sorter"],
    ["inverted-sorter", "synapse-hyper-inverted-sorter", "synapse-arc-inverted-sorter", "synapse-quantum-inverted-sorter"],
    ["overflow-gate", "synapse-hyper-overflow-gate", "synapse-arc-overflow-gate", "synapse-quantum-overflow-gate"],
    ["underflow-gate", "synapse-hyper-underflow-gate", "synapse-arc-underflow-gate", "synapse-quantum-underflow-gate"],
    ["synapse-trickle-unloader", "unloader", "synapse-rapid-unloader", "synapse-plastanium-unloader", "synapse-surge-unloader", "synapse-quantum-unloader"],
    ["conduit", "pulse-conduit", "plated-conduit", "synapse-surge-conduit", "synapse-plasma-conduit", "synapse-quantum-conduit", "synapse-singularity-conduit"],
    ["bridge-conduit", "phase-conduit", "synapse-quantum-phase-conduit"],
    ["battery", "battery-large", "synapse-huge-battery", "synapse-colossal-battery", "synapse-titanic-battery"],
    TITANIC("coal-centrifuge"),
    ["synapse-drizzle", "wave", "tsunami", "synapse-riptide", "synapse-maelstrom", "synapse-typhoon", "synapse-stormsurge"]
];

FAMILIES.push(["power-node", "synapse-reinforced-power-node", "synapse-phase-power-node", "power-node-large", "synapse-heavy-power-node", "synapse-quantum-power-node", "synapse-power-pylon"]);   // v14.79
try{ Blocks.coreShard.buildVisibility = BuildVisibility.shown; }catch(e){ $Log.err("[Synapse] core shard: " + e); }      // v23.1 (user): Core: Shard is one of the core sizes; it goes over a Spark or Kernel as the Foundation goes over the Shard
["multimetal-smelter", "omni-forge"].forEach(n => FAMILIES.push(["", "industrial-", "titanic-"].map($c10(n))));      // v23.1
FAMILIES.push(["foreshadow", "synapse-longinus", "synapse-deicide", "synapse-requiem"]);   // v15.10: the rail guns
FAMILIES.push(["impact-reactor", "synapse-blastanium-impact-reactor"]);   // v15.09
FAMILIES.push(["shock-mine", "synapse-nuclear-shock-mine", "synapse-extinction-mine"]);   // v16.1
require("vehicle-fam").forEach(f => FAMILIES.push(f));   // v16.1: sizes of the vehicle parts
FAMILIES.push(["synapse-vehicle-home", "synapse-vehicle-home-2", "synapse-vehicle-home-3"]);     // v17.5: cores for vehicles
FAMILIES.push(["synapse-dread-dynamo", "synapse-terror-dynamo", "synapse-panic-engine", "synapse-nightmare-engine", "synapse-apocalypse-engine"]); FAMILIES.push(["synapse-echo-dynamo", "synapse-cavern-dynamo", "synapse-canyon-engine", "synapse-bedrock-engine", "synapse-tectonic-engine"]);     // v23.5
FAMILIES.push(["synapse-overclock-array", "synapse-overclock-nexus"]);   // v14.79
FAMILIES.push(["scorch", "synapse-brazier", "synapse-pyre", "synapse-immolator", "synapse-conflagration", "synapse-gehenna"]);   // v14.32, v15.06
// v15.06: the starting turrets' lines (turretlines.js); Spectre, Ripple and Lancer are tiers of the Duo, Hail and Arc
FAMILIES.push(["duo", "synapse-quartet", "synapse-volley", "synapse-fusillade", "spectre", "synapse-phantasm"]);
FAMILIES.push(["scatter", "synapse-spray", "synapse-flakburst", "synapse-skyscreen", "synapse-cumulus", "synapse-stratos"]);
FAMILIES.push(["hail", "synapse-graupel", "synapse-hailstorm", "ripple", "synapse-bombard", "synapse-meteorfall"]);
FAMILIES.push(["arc", "synapse-voltaic", "lancer", "synapse-fulgur", "synapse-thunderlance", "synapse-stormcaller"]);
FAMILIES.push(["picket", "lookout", "longwatch"].map(n => "synapse-" + n));   // v14.45: the anti-small guns
FAMILIES.push(["segment", "synapse-bulwark", "synapse-aegis-array"]);   // v14.45: point defence
FAMILIES.push(["parallax", "synapse-huge-parallax", "synapse-massive-parallax", "synapse-colossal-parallax"]);   // v14.31
// v14.28: Industrial and Titanic sizes of the Synapse factories
["identitum-forge", "magma-forge", "isotope-centrifuge", "collapse-chamber", "titan-core-synthesiser", "wreck-recaster", "blood-centrifuge",
 "charge-condenser", "culture-vat", "pus-distiller", "serum-mixer"].forEach(n => FAMILIES.push(["", "industrial-", "titanic-"].map($c11(n))));
FAMILIES.find(f => f.indexOf("synapse-titanic-isotope-centrifuge") >= 0).push("synapse-genesis-centrifuge");   // v14.44: the last tier
// v14.26: each Mini block (1x1, scripts/mini.js) joins its big block's family, or starts one with it
try{ require("mini").pairs.forEach(pr => { let f = FAMILIES.find($c12(pr)); if(f != null) f.unshift(pr[0]); else FAMILIES.push([pr[0], pr[1]]); }); }catch(e){ $Log.err("[Synapse] sizes/mini: " + e); }
let famOf = new ObjectMap();     // Block -> Seq<Block> (its family, smallest first)
let hiddenSizes = new ObjectSet();  // bigger sizes kept out of the build menu
Events.on($EventType.ContentInitEvent, () => {
    $t2();
});

// v15.04: the build menu shows ONE member of each family - the smallest one that is unlocked (until v15.03 it was
// always the smallest, so in the campaign a locked Mini hid the researched Mechanical Drill, Graphite Press, ...).
// Re-picked whenever something is researched / unlocked or a world loads; these listeners are registered at script
// load, before the build menu's own, so the menu rebuilds with the new choice.
const PICK = {list: () => []};
let famList = [], selected = () => $Vars.state.isMenu() ? null : $Vars.control.input.block;
// v15.05: the size you used last in a family is remembered (setting synapse-size-<smallest member>) and is the one the
// build menu shows the next time, so the menu reopens on it.
const lastKey = seq => "synapse-size-" + seq.first().name;
function lastUsed(seq){ let n = $Core.settings.getString(lastKey(seq), ""); return n == "" ? null : $Vars.content.block(n); }
function remember(b){
    b = real(b);
    let seq = famOf.get(b);
    if(seq == null || !b.unlockedNowHost()) return false;
    if($Core.settings.getString(lastKey(seq), "") == b.name) return false;
    $Core.settings.put(lastKey(seq), b.name);
    return true;
}
function pickShown(){
    let changed = false;
    famList.forEach(seq => {
        let last = lastUsed(seq), sel = selected();
        let rep = last != null && last.unlockedNowHost() ? last : (seq.find(boolf($f13)) || seq.first());
        seq.each(cons(b => {
            let hide = b != rep;
            if(hide != hiddenSizes.contains(b)) changed = true;
            if(hide){ hiddenSizes.add(b); if(b != sel) b.placeablePlayer = false; }
            else{ hiddenSizes.remove(b); b.placeablePlayer = true; }
        }));
    });
    return changed;
}
[$EventType.UnlockEvent, $EventType.ResearchEvent, $EventType.WorldLoadEvent, $EventType.SectorLaunchEvent, $EventType.StateChangeEvent].forEach(ev => {
    $t3(ev);
});

Events.on($EventType.ClientLoadEvent, () => {
    $t4();
});

module.exports = {families: famOf, familyNames: FAMILIES, picker: PICK, lastUsed: lastUsed, pickShown: pickShown};
function $t1(b){ try{ return $b1(b); }catch(e){ return b; } }
function $b1(b){ return require("walled").baseOf(b); }
function $t2(){ try{ $b2(); }catch(e){
        $Log.err("[Synapse] size families: " + e);
    } }
function $b2(){
        FAMILIES.forEach($f14);
        pickShown();
    }
function $t3(ev){ try{ $b3(ev); }catch(e){} }
function $b3(ev){ Events.on(ev, $f15); }
function $t4(){ try{ $b4(); }catch(e){
        $Log.err("[Synapse] size picker: " + e);
    } }
function $b4(){
        let shownFam = null;
        let pane = new Table(Styles.black6);
        pane.margin(4);
        // v15.05: sizes not unlocked yet are left out (no spoilers); keys 1-9 follow the sizes shown
        let shownList = [];
        PICK.list = () => shownList.map($f16);
        let avail = $f17;
        let rebuild = fam => {
            pane.clearChildren();
            let all = fam;
            shownList = avail(all);
            fam = new Seq(); shownList.forEach(b => fam.add(b));
            let two = fam.size > 6;      // v14.25: wall families have up to 9 sizes - two columns keep the picker on screen
            let sizes = {}, dup = false, mixed = false;      // v14.36: same-size tiers are labelled by name, not "NxN"
            for(let k = 0; k < fam.size; k++){ let sz = fam.get(k).size; if(sizes[sz]) dup = true; sizes[sz] = true; }
            mixed = Object.keys(sizes).length > 1;
            const label = b => !dup ? b.size + "x" + b.size : String(b.localizedName).split(" ")[0] + (mixed ? " " + b.size + "x" : "");
            pane.add(dup ? "Tier" : "Size").color(Pal.accent).padBottom(0).colspan(two ? 2 : 1).row();
            pane.add("keys 1-" + Math.min(9, fam.size)).fontScale(0.6).color(Color.lightGray).padBottom(4).colspan(two ? 2 : 1).row();
            for(let i = 0; i < fam.size; i++){
                let b = fam.get(i);
                let btn = pane.button(cons(t => {
                    t.image(b.uiIcon).size(28).row();
                    t.add((i < 9 ? "[accent]" + (i + 1) + "[] " : "") + label(b)).fontScale(dup ? 0.55 : 0.7);
                }), Styles.clearTogglei, run($c18(b))).size(58, 50).pad(1).get();
                btn.update(run($c19(btn, b)));
                btn.addListener(new Tooltip(cons($c20(b))));
                if(!two || i % 2 == 1) pane.row();
            }
        };
        let holder = null;
        $Vars.ui.hudGroup.fill(cons(t => { t.left(); t.add(pane); holder = t; t.visible = false; }));
        // v6.7.1: visibility is set from the app's frame loop, which keeps running while the game is paused
        // (Element.visible is a field to Rhino, so it is assigned directly)
        // v7.1: the block info panel shows "???" and no info button for blocks with placeablePlayer = false, so the
        // selected bigger size is made placeable while it is selected and hidden again when the selection changes
        let lit = null;
        // v8.7.1: the number keys 1-9 (top row, and the number pad too) pick the sizes in the picker, smallest first, while
        // a block with sizes is selected. Vanilla uses the same keys to pick blocks in the current category, so while a
        // sized block is selected those vanilla bindings are switched off (in memory only, never saved) and put back the
        // moment anything else is selected, a dialog opens, or the game returns to the menu.
        const TOP = [KeyCode.num1, KeyCode.num2, KeyCode.num3, KeyCode.num4, KeyCode.num5, KeyCode.num6, KeyCode.num7, KeyCode.num8, KeyCode.num9];
        const PAD = [KeyCode.numpad1, KeyCode.numpad2, KeyCode.numpad3, KeyCode.numpad4, KeyCode.numpad5, KeyCode.numpad6, KeyCode.numpad7, KeyCode.numpad8, KeyCode.numpad9];
        const BINDS = [Binding.blockSelect01, Binding.blockSelect02, Binding.blockSelect03, Binding.blockSelect04, Binding.blockSelect05,
                       Binding.blockSelect06, Binding.blockSelect07, Binding.blockSelect08, Binding.blockSelect09];
        let padErr = false, saved = null, off = null, tick = 0, lastSel = null, shownSig = "";
        let muteVanilla = on => {
            if(on && saved == null){
                if(off == null) off = new KeyBind.Axis(KeyCode.unset);
                saved = BINDS.map($f21);
                BINDS.forEach(k => k.value = off);
            }else if(!on && saved != null){
                BINDS.forEach((k, i) => k.value = saved[i]);
                saved = null;
            }
        };
        Events.on($EventType.DisposeEvent, $c22(muteVanilla));
        let padPick = () => {
            let fam = $Vars.state.isMenu() || $Core.scene.hasField() || $Core.scene.hasDialog() || $Vars.control.input.block == null ? null : famOf.get(real($Vars.control.input.block));
            muteVanilla(fam != null);
            if(fam == null) return;
            for(let i = 0; i < 9 && i < shownList.length; i++){
                if(!$Core.input.keyTap(TOP[i]) && !$Core.input.keyTap(PAD[i])) continue;
                let b = shownList[i];
                if(b != null && b.unlockedNowHost()){ if(hiddenSizes.contains(b)) b.placeablePlayer = true; $Vars.control.input.block = b; }
                break;
            }
        };
        $Core.app.addListener(extend(ApplicationListener, {update(){
            if(holder == null) return;
            if(++tick % 90 == 0 && !$Vars.state.isMenu()){ $t7(); }
            try{ padPick(); }catch(e){ if(!padErr){ padErr = true; $Log.err("[Synapse] numpad sizes: " + e); } }
            let sel = $Vars.state.isMenu() ? null : $Vars.control.input.block;
            if(sel != null && sel != lastSel){
                lastSel = sel;
                $t8(sel);
            }
            if(sel != lit){
                if(lit != null && hiddenSizes.contains(lit)) lit.placeablePlayer = false;
                lit = sel != null && hiddenSizes.contains(sel) ? sel : null;
                if(lit != null) lit.placeablePlayer = true;
            }
            let show = false;
            if($Vars.ui.hudfrag.shown && !$Vars.state.isMenu() && $Vars.control.input.block != null){
                let fam = famOf.get(real($Vars.control.input.block));
                if(fam != null){
                    show = true;
                    let sig = avail(fam).length;
                    if(fam != shownFam || sig != shownSig){ shownFam = fam; shownSig = sig; rebuild(fam); }
                }
            }
            if(holder.visible != show){ holder.visible = show; holder.invalidateHierarchy(); }
        }}));
    }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] size families: " + e); } }
function $b5(){ pickShown(); }
function $t6(muteVanilla){ try{ $b6(muteVanilla); }catch(e){} }
function $b6(muteVanilla){ muteVanilla(false); }
function $t7(){ try{ $b7(); }catch(e){} }
function $b7(){ if(pickShown()) $Vars.ui.hudfrag.blockfrag.rebuild(); }
function $t8(sel){ try{ $b8(sel); }catch(e){ $Log.err("[Synapse] size memory: " + e); } }
function $b8(sel){ if(remember(sel) && pickShown()) $Vars.ui.hudfrag.blockfrag.rebuild(); }
function $c9(m){ return a => "synapse-" + a + "-" + m + "-wall"; }
function $c10(n){ return t => "synapse-" + t + n; }
function $c11(n){ return t => "synapse-" + t + n; }
function $c12(pr){ return fm => fm.indexOf(pr[1]) >= 0; }
function $f13(b){ return (b.unlockedNowHost()); }
function $f14(names){
            let seq = new Seq(), order = {};
            names.forEach($c23(order, seq));
            if(seq.size < 2) return;
            seq.sort(floatf($c24(order)));     // v14.36: same-size tiers keep the listed order
            for(let i = 0; i < seq.size; i++) famOf.put(seq.get(i), seq);
            famList.push(seq);      // a JS array: Seq.add(Seq) would add the members one by one
        }
function $f15(){ $t5(); }
function $f16(b){ return (String(b.name)); }
function $f17(fam){ let a = []; fam.each(cons($c25(a))); return a; }
function $c18(b){ return () => { if(b.unlockedNowHost()){ if(hiddenSizes.contains(b)) b.placeablePlayer = true; $Vars.control.input.block = b; } }; }
function $c19(btn, b){ return () => {
                    btn.setChecked(real($Vars.control.input.block) == b);
                    btn.setDisabled(!b.unlockedNowHost());
                }; }
function $c20(b){ return tt => tt.background(Styles.black6).margin(4).add(b.localizedName); }
function $f21(k){ return (k.value); }
function $c22(muteVanilla){ return () => { $t6(muteVanilla); }; }
function $c23(order, seq){ return (n, idx) => {
                let b = $Vars.content.block(n);
                if(b != null) order[b.id] = idx;
                if(b != null && b.buildVisibility != BuildVisibility.hidden && b.buildVisibility != BuildVisibility.sandboxOnly
                   && b.buildVisibility != BuildVisibility.editorOnly && b.buildVisibility != BuildVisibility.coreZoneOnly) seq.add(b);    // v14.5: the Shard is core-zone-only; as the family's smallest it hid every core
            }; }
function $c24(order){ return b => b.size * 1000 + order[b.id]; }
function $c25(a){ return b => { if(b.unlockedNowHost()) a.push(b); }; }
