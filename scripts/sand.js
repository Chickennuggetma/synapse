// v9.5: more sand on every map. The first time a map is loaded (a new game, a sector or a custom map; not a save that
// already had it), sand and dark sand patches are laid on plain ground until sand covers at least 8% of the open land,
// or 2.5x what the map had. Ore tiles, liquids, deep water and walls are left alone. The rules tag "synapse-sand"
// marks the map as done, so it is saved with the game and never applied twice. Server / singleplayer side only.
const $EventType = EventType, $Vars = Vars, $Log = Log, $Blocks = Blocks;
const TAG = "synapse-sand";
Events.on($EventType.WorldLoadEvent, () => {
    if($Vars.net.client()) return;
    return $t1();
});

// v15.07: a block's map colour is the centre pixel of its sprite; for a sprite with a transparent centre (the Spar
// Blight overlay that Spar spread over the ground) it is see-through, so every blighted tile punched a black hole
// into the minimap. Such colours are made opaque.
Events.on($EventType.ClientLoadEvent, () => {
    let n = 0;
    $Vars.content.blocks().each(cons(b => {
        if(b.minfo == null || b.minfo.mod == null || b.mapColor == null || b.mapColor.a >= 0.99) return;
        b.mapColor.a = 1; n++;
    }));
    if(n > 0) $Log.info("[Synapse] map colours made opaque: " + n);
});
// v15.07: the minimap only redraws a tile when its BLOCK changes; floors / overlays laid by Synapse abilities (Spar
// blood and blight, Culmination flesh, scorched ground) never showed. Redraw on floor and overlay changes too.
["TileFloorChangeEvent", "TileOverlayChangeEvent"].forEach(n => {
    $t2(n);
});
function $t1(){ try{ return $b1(); }catch(e){ $Log.err("[Synapse] sand: " + e); } }
function $b1(){
        let rules = $Vars.state.rules;
        if(rules.tags.get(TAG) != null) return;
        rules.tags.put(TAG, "1");
        let tiles = $Vars.world.tiles, W = tiles.width, H = tiles.height;
        let sand = $Blocks.sand, dark = $Blocks.darksand, land = 0, have = 0;
        let ok = $f6;
        tiles.each((x, y) => {
            let t = tiles.get(x, y), f = t.floor();
            if(f.itemDrop == Items.sand) have++;
            else if(!t.solid() && !f.isLiquid) land++;
        });
        let want = Math.max(Math.floor(land * 0.08), have * 2.5) - have;
        if(want <= 0 || land == 0) return;
        let rng = new Rand($Vars.state.map.name().length * 9173 + W * 31 + H);
        let added = 0, tries = 0;
        while(added < want && tries++ < 4000){
            let cx = rng.random(W - 1), cy = rng.random(H - 1), c = tiles.get(cx, cy);
            if(!ok(c)) continue;
            let darkish = c.floor().name.indexOf("dark") >= 0 || c.floor().name.indexOf("basalt") >= 0 || c.floor().name.indexOf("char") >= 0 || c.floor().name.indexOf("dacite") >= 0;
            let fl = darkish ? dark : sand, r = rng.random(3, 8), seed = rng.nextInt();
            for(let dx = -r - 2; dx <= r + 2; dx++) for(let dy = -r - 2; dy <= r + 2; dy++){
                let t = tiles.get(cx + dx, cy + dy);
                if(!ok(t)) continue;
                let wob = Simplex.noise2d(seed, 3, 0.5, 1 / 5, cx + dx, cy + dy) * 3;
                if(dx * dx + dy * dy <= (r + wob) * (r + wob)){ t.setFloor(fl); added++; }
            }
        }
        if(!$Vars.headless){
            $t3();
            // v15.05: reset() alone leaves a blank minimap (only units / buildings got drawn until tiles changed) - redraw it
            $t4();
        }
        $Log.info("[Synapse] sand: +" + added + " sand tiles (had " + have + ", land " + land + ")");
    }
function $t2(n){ try{ $b2(n); }catch(x){} }
function $b2(n){
        let ev = $EventType[n];
        if(ev != null) Events.on(ev, $f7);
    }
function $t3(){ try{ $b3(); }catch(e){} }
function $b3(){ $Vars.renderer.blocks.floor.reload(); }
function $t4(){ try{ $b4(); }catch(e){} }
function $b4(){ $Vars.renderer.minimap.reset(); $Vars.renderer.minimap.updateAll(); }
function $t5(e){ try{ $b5(e); }catch(x){} }
function $b5(e){ if(!$Vars.headless && $Vars.state.isGame() && !$Vars.world.isGenerating()) $Vars.renderer.minimap.update(e.tile); }
function $f6(t){ return (t != null && !t.floor().isLiquid && !t.floor().isDeep() && t.overlay() == $Blocks.air && !t.solid()
                      && t.floor() != $Blocks.metalFloor && t.floor().itemDrop == null && !t.floor().name.startsWith("metal") && !t.floor().name.startsWith("dark-panel") && !t.floor().name.startsWith("space")); }
function $f7(e){ $t5(e); }
