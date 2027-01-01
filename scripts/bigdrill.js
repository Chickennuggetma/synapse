// v23.5 (user): "a joke drill that's like a copper drill, but 24 by 24 and costs 999 copper ... slow speed for its size ... slightly more health than a wall of its cost ... faster than the regular drill by a decent amount ... can't mine titanium. It can mine coal".
// The game refuses blocks over 16 tiles in three places: Edges.getEdges / getInsideEdges (who is next to me), ConstructBlock.get (the building site) and Tile.changeBuild (taking a building away). So this block brings its own edges, is put up
// in one go for 999 copper (placing is refused below that) and clears its own tiles when it goes, after which it pretends to be one tile big for the last step.
// It is the game's own Mechanical Drill, drawn twelve times as large.
const $Math = Math, $Vars = Vars, $Blocks = Blocks, $Core = Core, $Items = Items, $Draw = Draw;
(function(){
const SIZE = 24, COST = 999, RATE = 5, GOOD = 0.4, LOW = -$Math.floor((SIZE - 1) / 2), HIGH = LOW + SIZE - 1, out = [], ins = [];
for(let i = LOW; i <= HIGH; i++){ out.push(new Point2(HIGH + 1, i)); ins.push(new Point2(HIGH, i)); } for(let i = HIGH; i >= LOW; i--){ out.push(new Point2(i, HIGH + 1)); ins.push(new Point2(i, HIGH)); } for(let i = HIGH; i >= LOW; i--){ out.push(new Point2(LOW - 1, i)); ins.push(new Point2(LOW, i)); } for(let i = LOW; i <= HIGH; i++){ out.push(new Point2(i, LOW - 1)); ins.push(new Point2(i, LOW)); }
const P2 = new Point2(0, 0).getClass(), arr = L => { let a = java.lang.reflect.Array.newInstance(P2, L.length); L.forEach($c2(a)); return a; }, EDGE = arr(out), INNER = arr(ins);
const SPEED = {copper: 1, lead: 1, sand: 1.2, scrap: 1.2, coal: 0.5}, free = () => $Vars.state.rules.infiniteResources || $Vars.state.isEditor(), W = SIZE * 8; let busy = false;
const D = extend(Drill, "comically-large-mechanical-drill", {
    getEdges(){ return EDGE; }, getInsideEdges(){ return INNER; },
    getDrillTime(i){ let k = SPEED[i.name]; return 60 * SIZE * SIZE / RATE / (k === undefined ? 0.8 : k); },                       // full of copper: 5 a second
    load(){ this.super$load(); let m = $Blocks.mechanicalDrill; this.region = m.region; this.rimRegion = m.rimRegion; this.rotatorRegion = m.rotatorRegion; this.topRegion = m.topRegion; },
    loadIcon(){ this.super$loadIcon(); let i = $Core.atlas.find("block-mechanical-drill-full", $Core.atlas.find("mechanical-drill")); this.fullIcon = i; this.uiIcon = $Core.atlas.find("block-mechanical-drill-ui", i); },
    canPlaceOn(t, team, r){ if(!this.super$canPlaceOn(t, team, r)) return false; if(free() || team.rules().infiniteResources) return true; let c = team.core(); return c != null && c.items.get($Items.copper) >= COST; },
    drawPlace(x, y, r, ok){ this.super$drawPlace(x, y, r, ok); let c = $Vars.player.team().core(); if(!free() && c != null && c.items.get($Items.copper) < COST) this.drawPlaceText("999 copper, please", x, y, false); },
    drawPlanRegion(plan, list){ let r = $Blocks.mechanicalDrill.fullIcon; $Draw.rect(r, plan.drawx(), plan.drawy(), W, W); },
    placeBegan(t, prev, u){ this.super$placeBegan(t, prev); let team = u != null ? u.team : null; busy = false; if(team == null || free() || team.rules().infiniteResources) return; let c = team.core(); if(c != null) c.items.remove($Items.copper, COST); },
    icons(){ return $Blocks.mechanicalDrill.icons(); }
});
// (content/blocks refuses files for blocks over 16 tiles, so everything stands here)
D.requirements = ItemStack.with($Items.copper, COST); D.category = Category.production; D.buildVisibility = BuildVisibility.shown; D.health = 55000; D.localizedName = "Comically large Mechanical drill"; D.description = "best I can do is 5 coppah a second"; D.researchCost = ItemStack.with($Items.copper, COST);
Events.on(EventType.ContentInitEvent, () => { $t1(); });
D.size = SIZE; D.tier = 2; D.instantBuild = true; D.instantDeconstruct = true; D.drillEffectChance = 0.06; D.updateEffectChance = 0.08; D.rotateSpeed = 0.35; D.warmupSpeed = 0.006; D.ambientSound = Sounds.loopDrill; D.ambientSoundVolume = 0.12; D.dumpTime = 4; D.itemCapacity = 60; D.squareSprite = true;
D.consumeLiquid(Liquids.water, 0.6).boost();
const part = (r, b, k, a) => $Draw.rect(r, b.x, b.y, r.width * r.scl() * SIZE / 2 * k, r.height * r.scl() * SIZE / 2 * k, a);      // every picture twelve times as large as on the small one
const near = b => { let L = [], x0 = b.tile.x, y0 = b.tile.y; for(let i = 0; i < out.length; i++){ let o = $Vars.world.build(x0 + out[i].x, y0 + out[i].y); if(o != null && o != b && L.indexOf(o) < 0) L.push(o); } return L; };
D.buildType = prov(() => { let gone = false, down = 0; return extend(Drill.DrillBuild, D, {
    updateProximity(){ if(gone) return; this.proximity.clear(); let L = near(this).filter(o => o.team == this.team); L.forEach(o => { o.proximity.addUnique(this); this.proximity.add(o); }); this.onProximityAdded(); this.onProximityUpdate(); L.forEach($f3); },
    onProximityUpdate(){ if(gone) return; this.super$onProximityUpdate(); this.dominantItems = $Math.min(SIZE * SIZE, $Math.round(this.dominantItems / GOOD)); },        // ore on two fifths of its floor is enough for full speed
    removeFromProximity(){
        if(gone) return; this.onProximityRemoved(); let L = near(this); L.forEach(o => { o.proximity.remove(this, true); o.onProximityUpdate(); }); this.proximity.clear(); gone = true;
        let x0 = this.tile.x, y0 = this.tile.y; for(let x = LOW; x <= HIGH; x++) for(let y = LOW; y <= HIGH; y++){ if(x == 0 && y == 0) continue; let t = $Vars.world.tile(x0 + x, y0 + y); if(t != null && t.build == this){ t.build = null; t.setBlock($Blocks.air); } }
        if($Vars.state.isGame() && !this.dead && !$Vars.net.client() && !free()){ let c = this.team.core(); if(c != null) c.items.add($Items.copper, $Math.min($Math.floor(COST * $Vars.state.rules.deconstructRefundMultiplier), $Math.max(0, c.storageCapacity - c.items.get($Items.copper)))); }
        this.block = $Blocks.copperWall;
    },
    draw(){
        let m = $Blocks.mechanicalDrill; down = $Math.min(1, down + Time.delta / 26); let k = 1 + (1 - Interp.pow3In.apply(down)) * 0.22, z = $Draw.z(); part(m.region, this, k, 0); $Draw.z(z + 0.0002);
        part(m.rotatorRegion, this, k, this.timeDrilled * D.rotateSpeed); part(m.topRegion, this, k, 0); if(this.dominantItem != null && m.drawMineItem){ $Draw.color(this.dominantItem.color); part(m.itemRegion, this, k, 0); $Draw.color(); } $Draw.z(z);
    },
    drawCracks(){},
    placed(){ this.super$placed(); down = 0; if(!$Vars.headless){ Effect.shake(9, 24, this); Sounds.padLand.at(this.x, this.y, 0.8, 1); for(let i = 0; i < 70; i++){ let a = i / 70 * 360, r = W * 0.5 + Mathf.random(18); Fx.mineHuge.at(this.x + Angles.trnsx(a, r), this.y + Angles.trnsy(a, r), 0, Color.valueOf("b9a58a")); } } }
}); });
module.exports = {block: D, edges: out, cost: COST};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] big drill: " + e); } }
function $b1(){ let m = $Blocks.mechanicalDrill.techNode; if(D.techNode == null && m != null) D.techNode = new TechTree.TechNode(m, D, D.researchRequirements()); }
function $c2(a){ return (p, i) => { a[i] = p; }; }
function $f3(o){ return (o.onProximityUpdate()); }
})();
