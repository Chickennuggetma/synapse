// v15.07: the forge warriors (the old Cinder line) wade through slag: on slag they are faster than on dry ground
// (x1.6 instead of the floor's x0.19) and never melt. Applied as the "Slag Stride" status every 10 ticks.
(function(){
const LINE = ["cinder", "ember", "scoria", "clinker", "smelter", "furnace", "crucible", "foundry", "caldera", "vulcan"];
const FAST = 1.6;
const STRIDE = new StatusEffect("slagstride");
STRIDE.color = Color.valueOf("ff9a45");
STRIDE.speedMultiplier = FAST / 0.19;
let types = [], tick = 0, slagMult = 0.19;
Events.on(EventType.ContentInitEvent, () => {
    LINE.forEach(n => { let t = Vars.content.unit("synapse-" + n); if(t != null){ types.push(t); t.immunities.add(StatusEffects.melting); } });
    try{ slagMult = Blocks.slag.speedMultiplier; STRIDE.speedMultiplier = FAST / slagMult; }catch(e){}
});
const onSlag = u => { let f = u.floorOn(); return f != null && (f == Blocks.slag || (f.liquidDrop == Liquids.slag && f.isLiquid)); };
Events.run(Trigger.update, () => {
    if(!Vars.state.isPlaying() || Vars.net.client() || types.length == 0) return;
    if((tick += Time.delta) < 10) return;
    tick = 0;
    try{ require("vis").ofTypes(types, u => { if(!u.dead && !u.isFlying() && onSlag(u)){ u.apply(STRIDE, 15); } }); }catch(e){}
});
module.exports = {STRIDE: STRIDE, types: () => types, FAST: FAST};
})();
