// v15.10: the Conflux Wall (user: a block that links and combines with its neighbours into one gigantic wall of any shape).
// 1x1, sandbox only. Tiles show their own piece of a seamless 4x4-tile armour texture (by map position) and a rim only
// on sides that touch no wall. Drawn through the engine's static block cache: drawCached runs when a tile or its
// neighbours change, not every frame, so a wall of thousands of tiles costs nothing extra to draw. Art: tools/wallart.py.
const $Vars = Vars, $Draw = Draw;
(function(){
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
let IN = [], EDGE = [], COR = [], PLATE = [];
const W = extend(Wall, "conflux-wall", {
    load(){
        this.super$load();
        const r = $f1;
        for(let i = 0; i < 16; i++){ IN[i] = r("in-" + i); PLATE[i] = r("p" + i); if(i > 0) EDGE[i] = r("e" + i); }
        for(let i = 0; i < 4; i++) COR[i] = r("c" + i);
    },
    icons(){ return [Core.atlas.find("synapse-conflux-wall")]; }
});
function linked(b, dx, dy){ let o = $Vars.world.build(b.tileX() + dx, b.tileY() + dy); return o != null && o.team == b.team && (o.block == W || o.block instanceof Wall); }
function mask(b){ let m = 0; for(let i = 0; i < 4; i++) if(!linked(b, DX[i], DY[i])) m |= 1 << i; return m; }
// a plate spans 2x2 tiles (odd, even); it shows only where all four belong to this wall, so none is ever cut off
function whole(b, x, y){
    let x0 = x & 1 ? x : x - 1, y0 = y & 1 ? y : y - 1;
    for(let i = 0; i < 4; i++){ let o = $Vars.world.build(x0 + (i & 1), y0 + (i >> 1)); if(o == null || o.team != b.team || o.block != W) return false; }
    return true;
}
// corners and plates also depend on diagonal tiles, which get no proximity update of their own
function redraw(b){ for(let dx = -1; dx < 2; dx++) for(let dy = -1; dy < 2; dy++){ let o = $Vars.world.build(b.tileX() + dx, b.tileY() + dy); if(o != null && o.block == W) o.recache(); } }
W.buildType = prov(() => extend(Wall.WallBuild, W, {
    drawCached(){
        let x = this.tileX(), y = this.tileY(), m = mask(this);
        if(m == 15){ $Draw.rect(W.region, this.x, this.y); return; }
        let k = (y & 3) * 4 + (x & 3);
        $Draw.rect(IN[k], this.x, this.y);
        if(PLATE[k].found() && whole(this, x, y)) $Draw.rect(PLATE[k], this.x, this.y);
        if(m > 0) $Draw.rect(EDGE[m], this.x, this.y);
        for(let i = 0; i < 4; i++){ let j = (i + 1) % 4; if(!(m >> i & 1) && !(m >> j & 1) && !linked(this, DX[i] + DX[j], DY[i] + DY[j])) $Draw.rect(COR[i], this.x, this.y); }
    },
    onProximityUpdate(){ this.super$onProximityUpdate(); if(!$Vars.headless) redraw(this); }
}));
module.exports = {block: W, mask: mask};
function $f1(n){ return (Core.atlas.find("synapse-conflux-wall-" + n)); }
})();
