// v4.6: support-boat missile pods. Each pod holds one missile, assembled in its green-lit cradle the way unit
// assemblers build units: the build shader fills it in behind a sweeping scan line while two emitter beams work on
// it. When the pod fires, the next one starts assembling at once.
const $Draw = Draw, $Lines = Lines, $Angles = Angles;
let kit = require("kit");
const PODS = ["glaucus-mercy", "tethys-grace", "tethys-bomber"];
const HEAL = Color.valueOf("84f491"), HEALD = Color.valueOf("62ae7f");
let fit = new ObjectMap();   // weapon -> {region, k, half}

function podOf(w){
    let n = w.name.replace("synapse-", "");
    return PODS.indexOf(n) >= 0 && w.bullet != null && w.bullet.spawnUnit != null;
}

kit.overlay(podOf, (u, m, x, y, rot, prog) => {
    let w = m.weapon, f = fit.get(w);
    if(f == null){
        let r = w.bullet.spawnUnit.fullIcon;
        let pod = w.region != null && w.region.found() ? w.region.height * w.region.scl() : 16;
        let k = Math.min(1, pod * 0.62 / Math.max(1, r.height * r.scl()));
        f = {r: r, k: k, half: pod * 0.3};
        fit.put(w, f);
    }
    let z = (u.isFlying() ? Layer.flyingUnit : Layer.groundUnit) + 0.05;
    let time = Time.time + u.id * 17;
    $Draw.draw(z, run(() => {
        let ox = $Draw.xscl, oy = $Draw.yscl;
        $Draw.xscl = $Draw.yscl = f.k;
        if(prog < 0.999){
            Drawf.construct(x, y, f.r, HEALD, rot - 90, prog, 1, time);
            $Draw.xscl = ox; $Draw.yscl = oy;
            // sweeping scan line across the cradle
            let s = Mathf.sin(time, 18, f.half);
            $Lines.stroke(1.1, HEAL);
            $Draw.alpha(0.9);
            $Lines.lineAngleCenter(x + $Angles.trnsx(rot, s), y + $Angles.trnsy(rot, s), rot + 90, f.half * 2);
            // two emitter beams from the front corners onto the work point
            let wx = x + $Angles.trnsx(rot, s * 0.8), wy = y + $Angles.trnsy(rot, s * 0.8);
            for(let side = -1; side <= 1; side += 2){
                let ex = x + $Angles.trnsx(rot, f.half * 0.78) + $Angles.trnsx(rot + 90, side * f.half * 0.78);
                let ey = y + $Angles.trnsy(rot, f.half * 0.78) + $Angles.trnsy(rot + 90, side * f.half * 0.78);
                $Draw.color(HEAL, 0.5 + Mathf.absin(time + side * 7, 3, 0.4));
                $Lines.stroke(0.8);
                $Lines.line(ex, ey, wx, wy);
                Fill.circle(ex, ey, 1.1);
            }
        }else{
            $Draw.rect(f.r, x, y, rot - 90);
            $Draw.xscl = ox; $Draw.yscl = oy;
        }
        $Draw.reset();
    }));
});

module.exports = {};
