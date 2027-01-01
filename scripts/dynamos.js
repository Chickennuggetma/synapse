// v23.5 (user): "several tiers of power generation machines that have the unique quirk of generating more power based on how many enemies are nearby or how many walls are nearby. Terrain walls specifically."
// Two lines of five: the Dread line counts living enemy units in its circle, the Echo line counts tiles of terrain wall (StaticWall: cliffs, rock, trees; never built walls).
// The blocks are made here, content/blocks/*.hjson (no "type") fills in cost, size and power. Power = powerProduction (the full output) x share, share = floor + (1 - floor) x count / full.
// The Dread line's eye looks at the nearest enemy and opens with the share; the Echo line sends rings of light to the edge, faster the more rock it hears.
const $Math = Math, $Vars = Vars, $Time = Time, $Mathf = Mathf, $Draw = Draw;
(function(){
const DATA = {
    "dread-dynamo": {foe: true, range: 22, full: 5, eye: 7.4}, "terror-dynamo": {foe: true, range: 28, full: 10, eye: 11.5}, "panic-engine": {foe: true, range: 36, full: 18, eye: 15}, "nightmare-engine": {foe: true, range: 46, full: 30, eye: 19}, "apocalypse-engine": {foe: true, range: 60, full: 45, eye: 23},
    "echo-dynamo": {range: 6, full: 45}, "cavern-dynamo": {range: 8, full: 85}, "canyon-engine": {range: 11, full: 160}, "bedrock-engine": {range: 14, full: 260}, "tectonic-engine": {range: 18, full: 430}
};
const FLOOR = 0.04, RED = Color.valueOf("ff8a72"), TEAL = Color.valueOf("9fe8ff"), SW = Packages.mindustry.world.blocks.environment.StaticWall, list = {}, R1 = new Rect();
/** tiles of terrain wall whose middle lies within r tiles of the world point */
function walls(wx, wy, r){ let n = 0, cx = wx / 8, cy = wy / 8, x0 = $Math.ceil(cx - r), x1 = $Math.floor(cx + r), y0 = $Math.ceil(cy - r), y1 = $Math.floor(cy + r), rr = r * r, W = $Vars.world; for(let x = x0; x <= x1; x++) for(let y = y0; y <= y1; y++){ if((x - cx) * (x - cx) + (y - cy) * (y - cy) > rr) continue; let t = W.tile(x, y); if(t != null && t.block() instanceof SW) n++; } return n; }
/** living enemy units within r tiles; out.u = the nearest */
function foes(team, wx, wy, r, out){ let n = 0, d = r * 8, best = 1e12, u0 = null; Units.nearbyEnemies(team, R1.set(wx - d, wy - d, d * 2, d * 2), cons(u => { if(u.dead) return; let q = u.dst2(wx, wy); if(q > d * d) return; n++; if(q < best){ best = q; u0 = u; } })); if(out) out.u = u0; return n; }
const share = (D, n) => FLOOR + (1 - FLOOR) * $Math.min(1, n / D.full);
for(let n in DATA) (function(n, D){
    let iris = null, glow = null, col = D.foe ? RED : TEAL, what = D.foe ? "Enemies" : "Terrain walls";
    let blk = extend(PowerGenerator, n, {
        load(){ this.super$load(); iris = Core.atlas.find(this.name + "-iris"); glow = Core.atlas.find(this.name + "-glow"); },
        setStats(){ this.super$setStats(); this.stats.add(Stat.range, D.range, StatUnit.blocks); this.stats.add(Stat.productionTime, "full power with " + D.full + (D.foe ? " enemies" : " tiles of terrain wall") + " in range, " + $Math.round(FLOOR * 100) + "% with none"); },
        setBars(){ this.super$setBars(); this.addBar("near", func($c1(what, D, col))); },
        drawPlace(x, y, r, valid){ this.super$drawPlace(x, y, r, valid); let wx = x * 8 + this.offset, wy = y * 8 + this.offset; Drawf.dashCircle(wx, wy, D.range * 8, col); let c = D.foe ? foes($Vars.player.team(), wx, wy, D.range) : walls(wx, wy, D.range); this.drawPlaceText(what + ": " + c + " / " + D.full + "   " + $Math.round(this.powerProduction * 60 * share(D, c)) + " power/s", x, y, valid); }
    });
    blk.update = true; blk.solid = true; blk.sync = true; blk.category = Category.power; blk.buildVisibility = BuildVisibility.shown; blk.emitLight = true; blk.lightRadius = 40;
    blk.buildType = prov(() => { let S = {n: 0, t: $Math.random() * 20, lv: 0, px: 0, py: 0, ph: $Math.random(), o: {u: null}}; return extend(PowerGenerator.GeneratorBuild, blk, {
        seen(){ return S.n; },
        count(){ S.n = D.foe ? foes(this.team, this.x, this.y, D.range, S.o) : walls(this.x, this.y, D.range); this.productionEfficiency = share(D, S.n); },
        updateTile(){
            if((S.t -= $Time.delta) <= 0){ S.t = D.foe ? 20 : 240 + $Math.random() * 60; this.count(); } if(!this.enabled) this.productionEfficiency = 0; else if(this.productionEfficiency == 0) this.productionEfficiency = share(D, S.n);
            if($Vars.headless) return; S.lv = $Mathf.lerpDelta(S.lv, this.enabled ? $Math.min(1, S.n / D.full) : 0, 0.04); S.ph = (S.ph + $Time.delta * (0.003 + 0.011 * S.lv)) % 1;
            if(D.foe){ let u = S.o.u, k = D.eye * 0.34, a = 0, l = 0; if(u != null && !u.dead){ a = this.angleTo(u); l = k; }else if(S.lv < 0.02){ a = $Time.time * 0.4 + this.id * 50; l = k * 0.4; } S.px = $Mathf.lerpDelta(S.px, Angles.trnsx(a, l), 0.1); S.py = $Mathf.lerpDelta(S.py, Angles.trnsy(a, l), 0.1); }
        },
        draw(){
            $Draw.rect(blk.region, this.x, this.y); let s = blk.size * 8, lv = S.lv;
            if(D.foe){ let o = 0.28 + 0.72 * lv, q = iris.width * iris.scl(); $Draw.rect(iris, this.x + S.px, this.y + S.py, q * (0.7 + 0.3 * lv), q * (0.7 + 0.3 * lv) * ($Math.sin($Time.time / 90 + this.id) > 0.995 ? 0.15 : 1) * $Math.min(1, 0.45 + o)); }
            else{ let r0 = s * 0.14, r1 = s * 0.46; for(let i = 0; i < 2 + $Math.floor(blk.size / 3); i++){ let m = 2 + $Math.floor(blk.size / 3), f = (S.ph + i / m) % 1; $Draw.color(TEAL, (1 - f) * $Math.min(1, f * 6) * (0.18 + 0.7 * lv)); Lines.stroke(0.6 + 0.25 * blk.size * (1 - f)); Lines.poly(this.x, this.y, 8, r0 + (r1 - r0) * f, 22.5); } $Draw.color(); }
            if(lv > 0.02){ $Draw.z(Layer.blockAdditive); $Draw.blend(Blending.additive); $Draw.color(col, lv * (0.45 + $Mathf.absin($Time.time + this.id, 7, 0.2))); $Draw.rect(glow, this.x, this.y); $Draw.blend(); $Draw.color(); $Draw.z(Layer.block); }
        },
        drawSelect(){ this.super$drawSelect(); Drawf.dashCircle(this.x, this.y, D.range * 8, col); if(D.foe) return; let r = D.range, cx = this.x / 8, cy = this.y / 8; $Draw.color(TEAL, 0.25 + $Mathf.absin(5, 0.1)); for(let x = $Math.ceil(cx - r); x <= cx + r; x++) for(let y = $Math.ceil(cy - r); y <= cy + r; y++){ if((x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue; let t = $Vars.world.tile(x, y); if(t != null && t.block() instanceof SW) Fill.square(x * 8, y * 8, 3.4); } $Draw.reset(); },
        drawLight(){ Drawf.light(this.x, this.y, (20 + 14 * blk.size) * (0.4 + S.lv), col, 0.6); }
    }); });
    list[n] = blk;
})(n, DATA[n]);
module.exports = {blocks: list, DATA: DATA, walls: walls, foes: foes, share: share};
function $c1(what, D, col){ return b => new Bar(prov($c2(what, b, D)), prov($c3(col)), floatp($c4(b, D))); }
function $c2(what, b, D){ return () => what + " nearby: " + b.seen() + " / " + D.full; }
function $c3(col){ return () => col; }
function $c4(b, D){ return () => $Math.min(1, b.seen() / D.full); }
})();
