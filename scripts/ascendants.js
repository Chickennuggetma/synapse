// v14.6: Ascendant tiers (11-20). v14.37: always part of the mod (the old "addon" setting is gone).
// Each Ascendant unit is created here (so it can draw itself bigger), then filled in by its json from tools/gen_v116.py.
// It borrows every sprite of its line's tier-10 unit, drawn K times larger (K = 1.06 .. 1.6), and wears a halo in its
// tier's colour with one orbiting star per tier above 10.
const $EventType = EventType, $Draw = Draw, $Mathf = Mathf, $Math = Math, $Tmp = Tmp, $Time = Time, $Angles = Angles;
(function(){
const data = require("ascendant-data");
const ON = true;
const CTOR = {mech: () => MechUnit.create(), legs: () => LegsUnit.create(), flying: () => UnitEntity.create(),
              naval: () => UnitWaterMove.create(), tank: () => TankUnit.create(), payload: () => PayloadUnit.create()};
const HALO = ["ffe08a", "ffd04a", "ffb84a", "ff8a4a", "ff5a6a", "ff5ab8", "d05aff", "8a6aff", "6ab8ff", "ffffff"].map(c => Color.valueOf(c));
let types = new ObjectSet(), list = [], lag = {}, metas = [];
Events.on($EventType.UnitDestroyEvent, e => { if(e.unit != null) delete lag[e.unit.id]; });
Events.on($EventType.WorldLoadEvent, () => { for(let k in lag) delete lag[k]; });

function copyRegions(dst, src){
    let fs = src.getClass().getFields();
    for(let i = 0; i < fs.length; i++){
        let f = fs[i], n = f.getType().getName();
        if(n.indexOf("TextureRegion") < 0 || java.lang.reflect.Modifier.isStatic(f.getModifiers())) continue;
        $t1(f, dst, src);
    }
}

for(let name in data.units){
    let d = data.units[name], short = name.replace("synapse-", ""), K = d.k, DS = d.ds || 1, TH = d.th || 1, WK = d.wk || d.k, col = HALO[d.tier - 11], stars = d.tier - 10;
    let base = () => Vars.content.unit(d.base), own = false, fl = [], CELL = d.cell || null;
    // v14.15: CY shifts the drawn unit along its facing so the art is centred on the unit (camera, hitbox, halo);
    // weapons are drawn and fire unshifted (gen_v124 moved their json y by the same amount)
    let CY = d.cy || 0, sx = 0, sy = 0, M = {plate: false, shine: 1, zb: 0}, pw = {};
    try{
        let t = extend(d.template == "TankUnitType" ? TankUnitType : UnitType, short, {
            load(){
                this.super$load();
                own = this.region.found();          // v14.7: units with their own sprites (gen_v117) draw them as they are
                if(own){ fl = (d.floats || []).map($c2(name)).filter($f3); return; }
                let b = base(); if(b == null) return;
                b.load(); copyRegions(this, b);
            },
            loadIcon(){
                this.super$loadIcon();
                if(own) return;
                let b = base(); if(b == null) return;
                b.loadIcon(); this.fullIcon = b.fullIcon; this.uiIcon = b.uiIcon;
            },
            // the borrowed tier-10 weapons are drawn K times larger either way (drawWeapons runs inside draw, so / DS)
            drawWeapons(unit){ if(!own){ this.super$drawWeapons(unit); return; } let s = $Draw.scl; $Draw.scl = s * WK / DS; unit.x -= sx; unit.y -= sy; try{ this.super$drawWeapons(unit); }finally{ $Draw.scl = s; unit.x += sx; unit.y += sy; } },
            drawWeaponOutlines(unit){ if(!own){ this.super$drawWeaponOutlines(unit); return; } let s = $Draw.scl; $Draw.scl = s * WK / DS; unit.x -= sx; unit.y -= sy; try{ this.super$drawWeaponOutlines(unit); }finally{ $Draw.scl = s; unit.x += sx; unit.y += sy; } },
            // v14.37: tank treads drawn here in full: the static -treads image AND the animated strips at the treads'
            // own scale TH (the game places the strips at a fixed /4, which misaligned half-res treads)
            drawTank(unit){
                if(!own || TH == 1 && DS == 1){ this.super$drawTank(unit); return; }
                this.applyColor(unit);
                let s = $Draw.scl, rot = unit.rotation - 90; $Draw.scl = s * TH / DS;
                try{ $Draw.rect(this.treadRegion, unit.x, unit.y, rot); }finally{ $Draw.scl = s; }
                if(!this.treadRegion.found()) return;
                let frame = $Mathf.mod($Math.floor(unit.treadTime / TH), this.treadFrames);
                for(let i = 0; i < this.treadRects.length; i++){
                    let region = this.treadRegions[i][frame], r = this.treadRects[i];
                    let xo = -(r.x + r.width / 2), yo = -(r.y + r.height / 2);
                    for(let side = -1; side <= 1; side += 2){
                        $Tmp.v1.set(xo * side, yo).rotate(rot);
                        $Draw.rect(region, unit.x + $Tmp.v1.x * TH / 4, unit.y + $Tmp.v1.y * TH / 4, r.width * TH / 4, region.height * TH / 4, rot);
                    }
                }
            },
            // v14.13: the team-colour cell is stored cropped; draw it at its offset
            drawCell(unit){
                if(!own || CELL == null){ this.super$drawCell(unit); return; }
                this.applyColor(unit); $Draw.color(this.cellColor(unit));
                $Tmp.v1.set(CELL[0], CELL[1]).rotate(unit.rotation - 90);
                $Draw.rect(this.cellRegion, unit.x + $Tmp.v1.x, unit.y + $Tmp.v1.y, unit.rotation - 90);
                $Draw.reset();
            },
            // v14.16: the body's layer is known here; the armour shine goes right on the body, under the turrets
            drawBody(unit){
                this.super$drawBody(unit);
                M.zb = $Draw.z();
                if(!M.plate) return;
                let w = pw[unit.id] || 0; w = $Mathf.lerpDelta(w, unit.isShooting ? 1 : 0, 0.1); pw[unit.id] = w;
                if(w <= 0.001) return;
                let reg = M.reg || (M.reg = Core.atlas.find(name + "-armor", this.region)), rw = reg.width * reg.scl(), rh = reg.height * reg.scl();
                let ux = unit.x, uy = unit.y, rr = unit.rotation - 90, tm = -$Time.time / 20 * M.shine;
                $Draw.draw(M.zb + 0.0005, () => { Shaders.armor.region = reg; Shaders.armor.progress = w; Shaders.armor.time = tm; $Draw.shader(Shaders.armor); $Draw.rect(reg, ux, uy, rw, rh, rr); $Draw.shader(); });
            },
            draw(unit){
                let s = $Draw.scl, z0 = $Draw.z();
                if(!own) $Draw.scl = s * K;
                else if(DS != 1) $Draw.scl = s * DS;        // v14.8: big units' sprites are drawn at 1/DS resolution
                if(own && CY != 0){
                    sx = $Angles.trnsx(unit.rotation - 90, 0, CY); sy = $Angles.trnsy(unit.rotation - 90, 0, CY);
                    unit.x += sx; unit.y += sy;
                }
                try{
                    this.super$draw(unit);
                    // v14.13: detached parts trail slightly behind the unit, bobbing a little
                    if(fl.length > 0){
                        let L = lag[unit.id];
                        if(L == null) L = lag[unit.id] = {x: unit.x, y: unit.y};
                        let f = $Math.min(1, 0.12 * $Time.delta);
                        L.x += (unit.x - L.x) * f; L.y += (unit.y - L.y) * f;
                        let ox = L.x - unit.x, oy = L.y - unit.y, max = unit.hitSize * 0.08, len = $Math.sqrt(ox * ox + oy * oy);
                        if(len > max){ ox *= max / len; oy *= max / len; L.x = unit.x + ox; L.y = unit.y + oy; }
                        $Draw.z(M.zb + 0.001);
                        this.applyColor(unit);
                        for(let i = 0; i < fl.length; i++){
                            let q = fl[i], bob = $Mathf.sin($Time.time + unit.id * 7 + i * 23, 30, unit.hitSize * 0.006);
                            $Tmp.v1.set(q.x, q.y + bob).rotate(unit.rotation - 90);
                            $Draw.rect(q.r, unit.x + $Tmp.v1.x + ox, unit.y + $Tmp.v1.y + oy, unit.rotation - 90);
                        }
                        $Draw.reset(); $Draw.z(z0);
                    }
                }finally{
                    $Draw.scl = s;
                    if(sx != 0 || sy != 0){ unit.x -= sx; unit.y -= sy; sx = 0; sy = 0; }
                }
                // the ascendant halo
                let z = $Draw.z(), r = unit.hitSize * 0.62, tm = $Time.time / 60;
                $Draw.z(Layer.effect);
                $Draw.color(col, 0.35 + $Mathf.absin($Time.time, 12, 0.2));
                Lines.stroke(1.2 + stars * 0.18);
                Lines.circle(unit.x, unit.y, r + $Mathf.absin($Time.time, 20, 3));
                $Draw.color(col);
                for(let i = 0; i < stars; i++){
                    let a = tm * 40 + i * 360 / stars;
                    Fill.poly(unit.x + $Angles.trnsx(a, r), unit.y + $Angles.trnsy(a, r), 4, 2 + stars * 0.25, a);
                }
                $Draw.reset(); $Draw.z(z);
            }
        });
        t.constructor = prov(CTOR[d.kind]);
        if(d.kind == "naval") t.naval = true;
        types.add(t); list.push(t); metas.push({t: t, M: M, fix: DS != 1 || CY != 0});
    }catch(e){ Log.err("[Synapse] ascendant " + name + ": " + e); }
}

Events.on($EventType.ContentInitEvent, () => {
    // v14.16: the armour-plate shine is drawn at the body's layer; lift the turrets just above it so the shine never
    // paints over them (any Synapse unit with the ability)
    Vars.content.units().each(cons($f4));
    metas.forEach($f5);
});
Log.info("[Synapse] Ascendant tiers: " + list.length + " units");

// (v14.12 health-number fix moved to statfix.js in v14.45, which fixes every big stat)

module.exports = {on: ON, types: types, list: list, data: data};
function $t1(f, dst, src){ try{ $b1(f, dst, src); }catch(e){} }
function $b1(f, dst, src){ f.set(dst, f.get(src)); }
function $c2(name){ return (p, i) => ({x: p[0], y: p[1], r: Core.atlas.find(name + "-f" + i)}); }
function $f3(f){ return (f.r.found()); }
function $f4(t){
        if(t.name.indexOf("synapse-") != 0) return;
        let has = false; t.abilities.each(cons(a => { if(a instanceof ArmorPlateAbility) has = true; }));
        if(has) t.weapons.each(cons($f6));
    }
function $f5(m){ if(!m.fix) return; m.t.abilities.each(cons($c7(m))); }
function $f6(w){ if(w.layerOffset == 0) w.layerOffset = 0.002; }
function $c7(m){ return a => { if(a instanceof ArmorPlateAbility && a.drawPlate){ a.drawPlate = false; a.drawShine = false; m.M.plate = true; m.M.shine = a.shineSpeed; } }; }
})();
