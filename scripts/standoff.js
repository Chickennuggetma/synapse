// v14.23: stand-off range. The game sets a unit's approach distance (UnitType.range, what the AI closes to) to its
// SHORTEST weapon. So one short side weapon - an 8-tile lightning lance on a unit whose guns reach 80 tiles, or a
// zero-range animation weapon (Paramount's maw, the Warhammer's winch) - made the whole unit walk into point-blank range.
// After content init this takes two kinds of weapon out of that calculation (they still fire at anything in their reach):
//   * marker / animation weapons: no damage, never fired by the AI (reload >= 9999, not controllable, or noAttack)
//   * short side weapons: under 35% of the unit's main range and under 35% of its damage
// Bombs (the bomber lines dive on purpose), melee weapons with their own scripts (rams, jaws), Spar, wildlife and
// missiles are left alone. tools/firetest.py and the range lint check the result.
const $Math = Math, $Log = Log;
(function(){
let changed = [];
function mainRange(t){
    // the longest range R such that the weapons reaching R deal at least half the unit's damage
    let ws = [], tot = 0;
    t.weapons.each(cons(w => { let d = $Math.max(0, w.dps()); ws.push([w.range(), d]); tot += d; }));
    if(tot <= 0) return t.maxRange;
    ws.sort($f3);
    let acc = 0;
    for(let i = 0; i < ws.length; i++){ acc += ws[i][1]; if(acc >= tot * 0.5) return ws[i][0]; }
    return ws[ws.length - 1][0];
}
function fix(t){
    if(t.weapons.size == 0 || t.name.indexOf("synapse-") != 0) return;
    if(t.name.indexOf("spar-") >= 0 || t.name.indexOf("wild-") >= 0 || t.maxRange < 250) return;
    let R = mainRange(t), tot = 0;
    t.weapons.each(cons(w => { tot += $Math.max(0, w.dps()); }));
    let n = 0;
    t.weapons.each(cons(w => {
        if(!w.useAttackRange) return;
        let b = w.bullet, d = w.dps();
        let marker = d <= 0.001 && b.spawnUnit == null && (w.reload >= 9999 || (!w.controllable && !w.aiControllable) || w.noAttack);
        let side = d > 0.001 && w.range() < R * 0.35 && d < tot * 0.35 && !(b instanceof BombBulletType);
        if(marker || side){ w.useAttackRange = false; n++; }
    }));
    if(n == 0) return;
    let r = Number.MAX_VALUE;
    t.weapons.each(cons(w => { if(w.useAttackRange) r = $Math.min(r, w.range() - 4); }));
    let old = t.range, nr = r == Number.MAX_VALUE ? t.maxRange : $Math.max(r, 0);
    if(nr <= old + 1) return;                     // an explicit range from the unit file stays (only ever extended)
    t.range = nr;
    changed.push(t.name.replace("synapse-", "") + " " + $Math.round(old) + "->" + $Math.round(t.range));
}
Events.on(EventType.ContentInitEvent, () => {
    $t1();
    $Log.info("[Synapse] stand-off range fixed on " + changed.length + " units");
});
module.exports = {changed: () => changed};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] standoff: " + e); } }
function $b1(){ Vars.content.units().each(cons($f4)); }
function $t2(t){ try{ $b2(t); }catch(e){ $Log.err("[Synapse] standoff " + t.name + ": " + e); } }
function $b2(t){ fix(t); }
function $f3(a, b){ return (b[0] - a[0]); }
function $f4(t){ $t2(t); }
})();
