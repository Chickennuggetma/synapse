// v14.89: texture scale guard for the mobile build (synapse-mobile.zip ships half-resolution sprites with
// "texturescale": 2 in mod.hjson, so every region draws at the same world size). Tank tread images stay full
// resolution there - the engine cuts the moving tread strips from them by pixel rectangles - so their scale goes back
// to 1. On the desktop build every scale is already 1 and this does nothing.
const $Log = Log, $Vars = Vars;
(function(){
Events.on(EventType.ClientLoadEvent, () => {
    $t1();
});
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] texscale: " + e); } }
function $b1(){
        let n = 0;
        $Vars.content.units().each(cons(t => {
            if(t.name.indexOf("synapse-") == 0 && t.treadRegion != null && t.treadRegion.found() && t.treadRegion.scale != 1){ t.treadRegion.scale = 1; n++; }
        }));
        if(n > 0) $Log.info("[Synapse] mobile textures: " + n + " full-resolution tread images");
        // v15.03: a block icon that stacks a vanilla layer (sorter base, conduit bottom, payload arrows) under Synapse
        // layers is put together pixel by pixel, so the mobile build ships those Synapse layers full size
        // (tools/mobile_fullsize.txt). They are recognised here by having the vanilla layer's width; scale back to 1.
        let m = 0;
        $Vars.content.blocks().each(cons(b => {
            if(b.name.indexOf("synapse-") != 0) return;
            let g = null; try{ g = b.getGeneratedIcons(); }catch(e){ return; }
            if(g == null || g.length < 2) return;
            let w = -1;
            for(let i = 0; i < g.length; i++) if(g[i] != null && g[i].found() && g[i].scale == 1 && !(g[i].name + "").startsWith("synapse-")) w = g[i].width;
            if(w < 0) return;
            for(let i = 0; i < g.length; i++){
                let r = g[i];
                if(r != null && r.found() && r.scale != 1 && (r.name + "").startsWith("synapse-") && r.width == w){ r.scale = 1; m++; }
            }
        }));
        if(m > 0) $Log.info("[Synapse] mobile textures: " + m + " full-resolution icon layers");
        // v15.05: the game packs a "-full" icon for blocks with several layers; it is a new region at scale 1 although
        // it was put together from half-size layers, so build plans drew those blocks at half size (Industrial Silicon
        // Smelter). It takes the scale of the layer it was built on.
        let ic = 0;
        $Vars.content.blocks().each(cons(b => {
            if(b.name.indexOf("synapse-") != 0 || b.fullIcon == null || !b.fullIcon.found() || b.fullIcon.scale != 1) return;
            let g = null; try{ g = b.getGeneratedIcons(); }catch(e){ return; }
            if(g == null || g.length == 0 || g[0] == null || !g[0].found() || g[0] == b.fullIcon || g[0].scale == 1) return;
            if(Math.abs(b.fullIcon.width - g[0].width) > 1) return;
            let sc = g[0].scale;
            b.fullIcon.scale = sc; ic++;
        }));
        if(ic > 0) $Log.info("[Synapse] mobile textures: " + ic + " block icons rescaled");
        // v15.07: the four biggest Fortresses ship at a quarter size (tools/package_mobile.py QUARTER)
        let q = 0, re = /(^|-)synapse-(hornwork|crownwork|citadel(?!-dome)|acropolis)(-|$)/;
        Core.atlas.getRegions().each(cons(r => { if(r.name != null && re.test(String(r.name)) && r.scale != 1){ r.scale = 4; q++; } }));
        if(q > 0) $Log.info("[Synapse] mobile textures: " + q + " quarter-size Fortress regions");
    }
})();
