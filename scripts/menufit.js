// v23.3: the menu of a building hangs under the building. Tall ones (Unit Summoner, Warp Gates) used to hang out of the screen when the building was near the bottom edge or the view was
// zoomed far out or in; now a menu slides back until all of it can be seen, and out from under the block panel. The same for the list of what a building holds.
const $Math = Math, $Vars = Vars;
(function(){
let tables = null, moved = 0, panel = null, P = new Vec2();
function fit(t){
    if(t == null || !t.visible) return; let W = Core.scene.getWidth(), H = Core.scene.getHeight(), w = t.getWidth(), h = t.getHeight(); if(w < 2 || h < 2) return;
    // a building that is itself out of sight takes its menu with it, as always
    let x = t.x, y = t.y; if(x > W || x + w < 0 || y > H || y + h < 0) return;
    let nx = w >= W ? 0 : $Math.max(0, $Math.min(W - w, x)), ny = h >= H ? H - h : $Math.max(0, $Math.min(H - h, y)); if(panel != null && panel.visible && panel.parent != null && panel.parent.visible && $Vars.ui.hudfrag.shown && panel.getWidth() > 2){      // the shorter way out from under the block panel: left or up
        let q = panel.localToStageCoordinates(P.set(0, 0)), px = q.x, top = q.y + panel.getHeight();
        if(nx + w > px && ny < top){ let l = nx + w - px, u = top - ny, L = px - w >= 0, U = top + h <= H; if(L && (l <= u || !U)) nx = px - w; else if(U) ny = top; }
    }
    if(nx != x || ny != y){ t.setPosition(nx, ny); moved++; }
}
Events.on(EventType.ClientLoadEvent, () => { if($Vars.headless) return; $t1(); });
module.exports = {moved: () => moved};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] menufit: " + e); } }
function $b1(){
    // the last child of the HUD acts after the menus have been put under their buildings
    $Vars.ui.hudGroup.addChild(extend(Element, {act(d){ try{ this.toFront(); let i = $Vars.control.input; if(tables == null || tables.i != i) tables = {i: i, l: [Reflect.get(i.config, "table"), Reflect.get(i.inv, "table")]}; panel = Reflect.get($Vars.ui.hudfrag.blockfrag, "toggler"); panel = panel.getChildren().size > 0 ? panel.getChildren().first() : null; tables.l.forEach(fit); }catch(e){ if(moved >= 0){ moved = -1; Log.err("[Synapse] menufit: " + e); } } }}));
}
})();
