// v18.7 (user: "Make the helicopters extremely weak and susceptible to the parallax-like turrets"): a tractor beam upsets the air a rotor needs. Every turret that pulls with a beam (the game's Parallax,
// this mod's bigger ones, and those of any other mod, by their kind and not by name) picks helicopters first, pulls them much harder, and while it holds one the rotor stalls: it crawls, turns and
// shoots slowly, takes more damage, and is torn apart by a share of its own health per second. How large a share depends on the size of the turret against the size of the helicopter.
const $Vars = Vars, $Math = Math;
(function(){
const T = Packages.mindustry.world.blocks.defense.turrets.TractorBeamTurret, HD = require("heli-data"), PULL = 3, SHARE = 0.07, STEP = 6;
let stall = null, kinds = null, t = 0, bad = 0, stats = {held: 0, damage: 0, turned: 0}, IS = {};
Events.on(EventType.ContentInitEvent, () => { stall = $Vars.content.statusEffect("synapse-rotor-stall"); });
const is = ty => { let v = IS[ty.name]; if(v === undefined) v = IS[ty.name] = HD[ty.name] != null; return v; };
/** the share of its health a helicopter loses per second in the beam of one such turret */
const share = (b, u) => SHARE * $Math.max(0.4, $Math.min(2, b.block.size * 8 * 1.6 / u.hitSize));
function beam(b, dt){
    let o = b.block; if(!o.targetAir || b.efficiency <= 0.02 || b.activationTimer > 0) return;
    let u = b.target; if(u == null || !is(u.type)){ let h = Units.closestEnemy(b.team, b.x, b.y, o.range, boolf($f2)); if(h == null) return; if(h != u){ b.target = h; u = h; stats.turned++; } }
    if(!b.any || u.dead || !u.within(b, o.range + u.hitSize / 2)) return;
    let eff = $Math.min(2, b.efficiency * b.coolantMultiplier) * b.timeScale(); stats.held++;
    u.apply(stall, 30); let d = u.maxHealth * share(b, u) * eff * dt / 60 * $Vars.state.rules.blockDamage(b.team); u.damagePierce(d); stats.damage += d;
    let l = $Math.max(1, u.dst(b)), f = (o.force + (1 - l / o.range) * o.scaledForce) * eff * dt * PULL; u.impulseNet(Tmp.v1.set(b.x - u.x, b.y - u.y).limit(f));
}
Events.run(Trigger.update, () => {
    if(stall == null || bad > 5 || !$Vars.state.isGame() || $Vars.state.isPaused() || $Vars.net.client() || (t += Time.delta) < STEP) return; let dt = t; t = 0;
    $t1(dt);
});
module.exports = {is: is, share: share, stats: stats, status: () => stall, kinds: () => kinds};
function $t1(dt){ try{ $b1(dt); }catch(e){ if(bad++ < 3) Log.err("[Synapse] rotor stall: " + e); } }
function $b1(dt){
        if(kinds == null){ kinds = []; $Vars.content.blocks().each(cons($f3)); }
        let ts = $Vars.state.teams.present; for(let i = 0; i < ts.size; i++){ let d = ts.get(i); for(let k = 0; k < kinds.length; k++){ let l = d.getBuildings(kinds[k]); for(let j = 0; j < l.size; j++) beam(l.get(j), dt); } }
    }
function $f2(e){ return (is(e.type) && e.checkTarget(true, false)); }
function $f3(b){ if(b instanceof T) kinds.push(b); }
})();
