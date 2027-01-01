// v16.1: THE SUN. A clock for the map (off unless the sandbox panel or a saved map turns it on) that darkens the night, and solar panels that turn to
// face the sun. A turning panel costs nothing: all panels of one kind share one picture, and that is swapped nine times a day.
const $Vars = Vars, $EventType = EventType, $Math = Math, $Mathf = Mathf, $Time = Time;
(function(){
const TAG = "synapse-clock", CAN = {"solar-panel": null, "solar-panel-large": null};
let C = null, at = 4, turnT = 0, amb = 0;
const fresh = () => ({on: false, h: 12, run: true, min: 12});           // hour, does it move, minutes for a whole day
function clock(){ if(C == null){ C = fresh(); $t1(); } return C; }
function save(){ if(C != null) $Vars.state.rules.tags.put(TAG, JSON.stringify(C)); }
Events.on($EventType.WorldLoadEvent, () => { C = null; }); Events.on($EventType.SaveWriteEvent, () => { if(C != null && (C.on || C.old)) save(); });
const height = h => $Math.sin((h - 6) / 12 * $Math.PI);                    // of the sun: 1 at noon, 0 at six, below 0 at night
function shade(){
    let r = $Vars.state.rules, u = height(C.h), k = $Mathf.clamp((0.3 - u) / 0.6), a = 0.8 * k * k * (3 - 2 * k), w = $Mathf.clamp(1 - $Math.abs(u) / 0.35);
    r.lighting = a > 0.02; r.ambientLight.set(0.02 + 0.3 * w, 0.03 + 0.1 * w, 0.1 + 0.02 * w, a); }
/** change the clock: on, h (hour), run, min (minutes a day) */
function set(o){
    let c = clock(), r = $Vars.state.rules; if(o.on === true && !c.on) c.old = [r.lighting ? 1 : 0, String(r.ambientLight.toString())];
    for(let k in o) c[k] = o[k]; c.h = $Mathf.mod(c.h, 24);
    if(c.on) shade(); else if(o.on === false && c.old){ r.lighting = c.old[0] == 1; r.ambientLight.set(Color.valueOf(c.old[1])); delete c.old; }
    save(); if($Vars.net.server()) Call.setRules(r); return c; }
/** where the panels look: -4 morning ... 4 evening */
function facing(){ let c = clock(); if(c.on) return height(c.h) < -0.05 ? 0 : $Mathf.clamp($Math.round((c.h - 12) / 6 * 4.4), -4, 4); let t = ($Vars.state.tick / 36000) % 2; return $Math.round((t < 1 ? t : 2 - t) * 8 - 4); }
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return; let c = clock(); if(c.on && c.run && !$Vars.net.client()){ c.h = $Mathf.mod(c.h + 24 * $Time.delta / (3600 * $Math.max(0.2, c.min)), 24); if((amb -= $Time.delta) <= 0){ amb = 20; shade(); } }
    if($Vars.headless || (turnT -= $Time.delta) > 0) return; turnT = 25; let w = facing() + 4; if(w == at) return; at += w > at ? 1 : -1; show();
});
function show(){ for(let n in CAN){ let r = CAN[n]; if(r != null) $Vars.content.block(n).region = r[at]; } }
Events.on($EventType.ContentInitEvent, () => { for(let n in CAN){ let b = $Vars.content.block(n); b.powerProduction *= 1.25; b.description = b.description + "\n\n[accent]Turns to face the sun by itself, for a quarter more power.[]"; } });
Events.on($EventType.ClientLoadEvent, () => { if($Vars.headless) return; for(let n in CAN){ let l = []; for(let k = 0; k < 9; k++) l.push(Core.atlas.find("synapse-" + n + "-tilt" + k)); if(l.every($f2)) CAN[n] = l; } show(); });
module.exports = {clock: clock, set: set, facing: facing, at: () => at, height: height};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ let s = $Vars.state.rules.tags.get(TAG); if(s != null) C = JSON.parse(String(s)); }
function $f2(r){ return (r.found()); }
})();
