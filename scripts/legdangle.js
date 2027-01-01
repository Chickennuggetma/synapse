const $Mathf = Mathf, $Groups = Groups, $Draw = Draw, $Time = Time, $Angles = Angles, $Lines = Lines;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.65: legged units that can boost (the Blazar) let their legs hang (v14.66: and light their thrusters) while flying - loosely, like a big spider
// picked up by its body: the feet fold in under the body, trail behind when it moves and sway a little.
// Done in the draw pass (Trigger.draw) by moving each leg's foot (base) and knee (joint); when it lands the
// game's own stepping takes over again from wherever the feet hang.
(function(){
const NAMES = ["synapse-blazar", "synapse-nephilos", "synapse-broodmother"];
// v14.67: these fold their legs in tight under the body while airborne, like a dead spider
const FOLD = {"synapse-broodmother": true};
// v14.66: thrusters that light while it is boosting: [x, y, radius] in world units (y < 0 = rear)
const ENG = {"synapse-blazar": [[0, -45, 10], [-27, -41, 6], [27, -41, 6]], "synapse-broodmother": [[0, -60, 13], [-30, -53, 8], [30, -53, 8]]};
let SET = null, D = {};
// v14.72: the game plays a legs unit's stepSound whenever a leg lands, flying or not (LegsComp has no isFlying check), so
// these types' step sounds are taken over here and played only while the unit is on the ground
let STEP = {}, LM = {};
Events.on(EventType.ContentInitEvent, () => { SET = new ObjectSet(); NAMES.forEach($f4); });
Events.run(Trigger.update, () => {
    if(SET == null || Vars.headless) return;
    $t1();
});
function hang(){
    if(SET == null || SET.size == 0) return;
    $t2();
}
// the game doesn't draw legs while a unit flies: draw the hanging ones here, under the body (vanilla leg art)
Events.run(Trigger.draw, () => {
    if(SET == null) return;
    hang();
    $t3();
});
module.exports = {names: NAMES, state: () => D};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){
        vis.of("legdangle", $f5, $f6);
        if($Mathf.chance(0.01)) for(let id in LM) if($Groups.unit.getByID(+id) == null) delete LM[id];
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] legdangle: " + e); } }
function $b2(){
        $Groups.unit.each(cons($f7));
        for(let id in D) if($Groups.unit.getByID(+id) == null) delete D[id];
    }
function $t3(){ try{ $b3(); }catch(e){ Log.err("[Synapse] legdangle draw: " + e); } }
function $b3(){
        for(let id in D){
            let u = $Groups.unit.getByID(+id); if(u == null || u.elevation < 0.05) continue;
            let t = u.type, legs = u.legs, z = (t.lowAltitude ? Layer.flyingUnitLow : Layer.flyingUnit) - 0.01;
            let es = ENG[t.name];
            if(es != null){
                $Draw.z(z - 0.005);
                let sc = $Mathf.clamp(u.elevation * 1.3);
                for(let k = 0; k < es.length; k++){
                    let e = es[k], r = (e[2] + $Mathf.absin($Time.time, 2, e[2] / 4)) * sc;
                    let px = u.x + $Angles.trnsx(u.rotation - 90, e[0], e[1]), py = u.y + $Angles.trnsy(u.rotation - 90, e[0], e[1]);
                    $Draw.color(u.team.color);
                    Fill.circle(px, py, r);
                    $Draw.color(Color.white);
                    Fill.circle(px - $Angles.trnsx(u.rotation, r / 4), py - $Angles.trnsy(u.rotation, r / 4), r / 2);
                    Drawf.light(px, py, r * 4, u.team.color, 0.6 * sc);
                }
                $Draw.color();
            }
            $Draw.z(z);
            for(let i = 0; i < legs.length; i++){
                let L = legs[i], a = u.rotation + D[id][i].rel, flip = (i >= legs.length / 2) ? -1 : 1;
                let hx = u.x + $Angles.trnsx(a, t.legBaseOffset), hy = u.y + $Angles.trnsy(a, t.legBaseOffset);
                if(t.footRegion.found()) $Draw.rect(t.footRegion, L.base.x, L.base.y, $Angles.angle(L.joint.x, L.joint.y, L.base.x, L.base.y));
                $Lines.stroke(t.legBaseRegion.height * t.legBaseRegion.scl() * flip); $Lines.line(t.legBaseRegion, L.joint.x, L.joint.y, L.base.x, L.base.y, false);
                $Lines.stroke(t.legRegion.height * t.legRegion.scl() * flip); $Lines.line(t.legRegion, hx, hy, L.joint.x, L.joint.y, false);
                if(t.jointRegion.found()) $Draw.rect(t.jointRegion, L.joint.x, L.joint.y);
            }
            $Draw.reset();
        }
    }
function $f4(n){ let t = Vars.content.unit(n); if(t != null){
    SET.add(t); STEP[t.name] = t.stepSound; t.stepSound = Sounds.none; } }
function $f5(t){ return (SET.contains(t)); }
function $f6(u){
            if(!SET.contains(u.type)) return;
            let legs = u.legs; if(legs == null) return;
            let m = LM[u.id]; if(m == null) m = LM[u.id] = [];
            let snd = STEP[u.type.name], ground = u.elevation < 0.05;
            for(let i = 0; i < legs.length; i++){
                let mv = legs[i].moving;
                if(m[i] == true && !mv && ground && snd != null && snd != Sounds.none)
                    snd.at(legs[i].base.x, legs[i].base.y, u.type.stepSoundPitch + $Mathf.range(u.type.stepSoundPitchRange), u.type.stepSoundVolume);
                m[i] = mv;
            }
        }
function $f7(u){
            if(!SET.contains(u.type)) return;
            let legs = u.legs; if(legs == null || legs.length == 0) return;
            let e = u.elevation, st = D[u.id];
            if(e < 0.05){ if(st != null) delete D[u.id]; return; }
            let L = u.type.legLength, n = legs.length;
            if(st == null){
                st = D[u.id] = [];
                for(let i = 0; i < n; i++){ let b = legs[i].base; st.push({rel: $Angles.angle(u.x, u.y, b.x, b.y) - u.rotation, x: b.x, y: b.y}); }
            }
            for(let i = 0; i < n; i++){
                let s = st[i], a = u.rotation + s.rel;
                // hanging: feet pulled in toward the body as it rises, dragged behind by its motion, swaying
                let fold = FOLD[u.type.name] == true;
                let reach = fold ? u.type.legBaseOffset * 0.6 + L * (0.5 - 0.45 * e) : u.type.legBaseOffset + L * (1.0 - 0.2 * e);      // measured from the body centre
                let drag = fold ? 2 : 9;
                let tx = u.x + $Angles.trnsx(a, reach) - u.vel.x * drag + $Mathf.sin($Time.time * 0.05 + i * 1.7, 1, 3);
                let ty = u.y + $Angles.trnsy(a, reach) - u.vel.y * drag + $Mathf.cos($Time.time * 0.045 + i * 2.1, 1, 3);
                s.x = $Mathf.lerpDelta(s.x, tx, 0.12); s.y = $Mathf.lerpDelta(s.y, ty, 0.12);
                legs[i].base.set(s.x, s.y);
                // the knee bows outward and droops a little
                let hx = u.x + $Angles.trnsx(a, u.type.legBaseOffset), hy = u.y + $Angles.trnsy(a, u.type.legBaseOffset);
                let mx = (hx + s.x) / 2, my = (hy + s.y) / 2, out = fold ? L * (0.28 - 0.06 * e) : L * 0.28;
                legs[i].joint.set(mx + $Angles.trnsx(a, out), my + $Angles.trnsy(a, out));
            }
        }
})();
