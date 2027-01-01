// v18.7 (user: "When you zoom out far enough, tiles appear like way bigger, like a fractal, which makes it flash a lot when the camera moves ... make it display as one solid color when you're zoomed out
// far enough"). The game draws floor pictures of 32 pixels a tile without smaller versions of them. Once a tile gets much smaller than its picture, the screen only catches every 5th or 20th
// pixel of it, which makes false patterns that jump with the camera. So from there on every tile fades into its own average color: the game's minimap picture (one pixel a tile), drawn with
// properly shrunk versions (mipmaps), so nothing can flicker however far the camera is away.
const $Vars = Vars, $EventType = EventType, $Draw = Draw;
(function(){
let tex = null, reg = null, map = null, dirty = true, wait = 0, bad = 0, FROM = 1.5, TO = 0.8, made = 0, off = false;
/** the game takes the middle pixel of a mod's floor for the minimap; the average of the picture (floor-colors.js) is truer */
const C = require("floor-colors");
function colors(){ let n = 0; for(let k in C){ let b = $Vars.content.block("synapse-" + k); if(b != null){ b.mapColor.set(Color.valueOf(C[k])); n++; } } return n; }
Events.on($EventType.ClientLoadEvent, () => { if(!$Vars.headless) $t1(); });
Events.on($EventType.WorldLoadEvent, () => { map = null; dirty = true; wait = 0; });
Events.on($EventType.TileChangeEvent, e => { dirty = true; }); Events.on($EventType.TileFloorChangeEvent, e => { if(!dirty) wait = 60; dirty = true; });
function make(){
    let pm = $Vars.renderer.minimap.getPixmap(); if(pm == null || pm.isDisposed() || pm.width != $Vars.world.width()) return false;
    let mip = Core.gl30 != null, data = new Packages.arc.graphics.gl.PixmapTextureData(pm, mip, false);
    if(tex == null || tex.isDisposed()) tex = new Texture(data); else tex.load(data);
    tex.setFilter(mip ? Texture.TextureFilter.mipMapLinearLinear : Texture.TextureFilter.linear, Texture.TextureFilter.linear); tex.setWrap(Texture.TextureWrap.clampToEdge);
    reg = new TextureRegion(tex); map = $Vars.world.tiles; dirty = false; made++; return true;
}
const depth = () => { let s = $Vars.renderer.getDisplayScale(); return s >= FROM ? 0 : s <= TO ? 1 : (FROM - s) / (FROM - TO); };
Events.run(Trigger.draw, () => {
    if(off || $Vars.headless || bad > 5 || !$Vars.state.isGame() || $Vars.state.isEditor()) return;
    return $t2();
});
module.exports = {depth: depth, made: () => made, setOff: v => { off = v; }, colors: colors};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] calm floor colors: " + e); } }
function $b1(){ colors(); }
function $t2(){ try{ return $b2(); }catch(e){ if(bad++ < 3) Log.err("[Synapse] calm floor: " + e); } }
function $b2(){
        let a = depth(); if(a <= 0) return; wait -= Time.delta;
        if((map != $Vars.world.tiles || dirty) && wait <= 0){ wait = 90; $Vars.renderer.minimap.update(); if(!make()) return; } if(reg == null || map != $Vars.world.tiles) return;
        let w = $Vars.world.width() * 8, h = $Vars.world.height() * 8, z = $Draw.z(); $Draw.z(Layer.floor + 0.02); $Draw.color(1, 1, 1, a); $Draw.rect(reg, w / 2 - 4, h / 2 - 4, w, h); $Draw.color(); $Draw.z(z);
    }
})();
