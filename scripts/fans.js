const $Color = Color, $Draw = Draw, $Lines = Lines, $Math = Math;
let vis = require("vis");
// v7.9.1: spinning fan blades for the hoverships. The ducts are painted open in the sprites; the blades (and the
// Hurricane's rotor) are drawn here, spinning faster while the ship moves, with a faint motion-blur disc.
let data = require("fans_data");
let types = [], byId = {}, tmp = new Vec2();
const DARK = $Color.valueOf("46485a"), MID = $Color.valueOf("898c99"), LIGHT = $Color.valueOf("d2d6de"), AQUA = $Color.valueOf("7db4ff");

Events.on(EventType.ContentInitEvent, () => {
    for(let n in data){ let t = Vars.content.unit("synapse-" + n); if(t != null){ let e = {t: t, fans: data[n]}; types.push(e); byId[t.id] = e; } }
});

function blades(x, y, r, n, ang){
    $Draw.color(AQUA, 0.12); Fill.circle(x, y, r);
    for(let i = 0; i < n; i++){
        let a = ang + i * 360 / n;
        $Lines.stroke($Math.max(1.2, r * (n > 3 ? 0.12 : 0.26)));
        $Draw.color(DARK); $Lines.lineAngle(x, y, a, r);
        $Lines.stroke($Math.max(0.6, r * (n > 3 ? 0.05 : 0.1))); $Draw.color(MID); $Lines.lineAngle(x, y, a + 4, r * 0.95);
    }
    $Draw.color(LIGHT); Fill.circle(x, y, $Math.max(1, r * 0.16));
}

Events.run(Trigger.draw, () => {
    if(types.length == 0) return;
    $t1();
});
module.exports = {};
function $t1(){ try{ $b1(); }catch(e){ $Draw.reset(); } }
function $b1(){
        vis.eachOf("fans", $f2, $f3);
        $Draw.reset();
    }
function $f2(t){ return (byId[t.id] != null); }
function $f3(u){
            let e = byId[u.type.id];
            if(e == null) return;
            $Draw.z((u.isFlying() ? Layer.flyingUnit : u.type.groundLayer + Mathf.clamp(u.type.hitSize / 4000, 0, 0.01)) + 0.001);   // v14.97: over a ground hull's body layer
            let spin = Time.time * (10 + u.vel.len() * 6) + u.id * 47;
            for(let k = 0; k < e.fans.length; k++){
                let f = e.fans[k];
                for(let sx = 1; sx >= (f[3] ? -1 : 1); sx -= 2){
                    tmp.trns(u.rotation - 90, f[0] * sx, f[1]).add(u.x, u.y);
                    blades(tmp.x, tmp.y, f[2], f[4], (sx > 0 ? spin : -spin) + k * 30);
                }
            }
        }
