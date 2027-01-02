// v23.8: the Crib (tier 0 of the Cradle line) climbs onto a factory of its team and locks itself on, as the whole line did up to v15.
// The factory works half again as fast and a crafter gets back 15% of what each craft uses. One Crib for each factory.
//  * Idle ones look for a free factory within six blocks by themselves. A move order onto a factory sends one there, an order to go elsewhere makes it let go.
//  * Drive one and press Shift (phones: the button "Lock on") next to a factory to lock on or let go.
// v23.9 (user): the whole line does it, Crib to Demiurge; +15% speed and +3% given back for every tier. The bigger ones of a computer team don't lock on by themselves: they go to war.
// Nothing is saved: after loading it stands on its factory, idle, and locks on again.
const $Vars = Vars, $EventType = EventType, $Core = Core, $Math = Math, $Angles = Angles, $Mathf = Mathf, $Draw = Draw;
(function(){
const vis = require("vis");
const NAMES = ["crib", "cradle", "nursery", "workshop", "atelier", "manufactory", "fabricator", "hatchery", "matriarch", "progenitor", "demiurge"];
const NEAR = 48, CLIMB = 30, GLOW = Color.valueOf("ffd86b"), YES = boolf(b => true);
const GC = Packages.mindustry.world.blocks.production.GenericCrafter, CI = Packages.mindustry.world.consumers.ConsumeItems;
let UT = [], TIER = {}, L = {}, TAKEN = {}, WAIT = {}, NOT = {}, CLAMP = null, tap = false, STATS = {lock: 0, off: 0, back: 0};
const tier = u => TIER[u.type.id] || 0, boost = u => 1.5 + 0.15 * tier(u), back = u => 0.15 + 0.03 * tier(u), half = u => tier(u) > 0 ? u.type.hitSize / 2 : 0;
const server = () => !$Vars.net.client();
/** what counts as a factory: everything of the crafting and units tabs that works faster when overdriven */
const isFactory = b => b.block.canOverdrive && (b.block.category == Category.crafting || b.block.category == Category.units) && b.block.update && !(b.block instanceof StorageBlock);
Events.on($EventType.ContentInitEvent, () => { NAMES.forEach($f4); });
Events.on($EventType.WorldLoadEvent, () => { L = {}; TAKEN = {}; WAIT = {}; NOT = {}; });
Events.on($EventType.UnitDestroyEvent, e => { if(e.unit != null && TIER[e.unit.type.id] !== undefined) drop(e.unit.id); });
Events.on($EventType.ClientLoadEvent, () => {
    CLAMP = $Core.atlas.find("synapse-cradle-clamp");
    if($Vars.mobile) $t1();
});
function drop(id){ let l = L[id]; if(l !== undefined && TAKEN[l.pos] == id) delete TAKEN[l.pos]; delete L[id]; }
function pressed(u){
    if($Vars.headless || $Vars.player == null || $Vars.player.unit() != u) return false; if(tap){ tap = false; return true; }
    return !$Vars.mobile && $Core.input.keyTap(Packages.mindustry.input.Binding.boost) && !$Core.scene.hasField();
}
function free(u, b){ let k = TAKEN[b.pos()]; return (k === undefined || k == u.id) && isFactory(b); }
/** the nearest free factory whose edge is at most r away */
function find(u, r, skip){
    let o = {b: null, d: 1e9};
    $Vars.indexer.eachBlock(u.team, u.x, u.y, r + 70, YES, cons($c5(u, r, o, skip)));
    return o.b;
}
function lock(u, b){ L[u.id] = {pos: b.pos(), ph: 0, t: 0, x0: u.x, y0: u.y, x1: b.x, y1: b.y, bt: 0}; TAKEN[b.pos()] = u.id; delete NOT[u.id]; STATS.lock++; if(!$Vars.headless) Sounds.unitCreate.at(b.x, b.y, 1.2, 0.5); }
/** steps down onto open ground beside the factory, on the side it is told to go to */
function release(u, l, tx, ty){
    let b = $Vars.world.build(l.pos), rr = (b != null ? b.block.size * 4 : 8) + $Math.min(24, u.type.hitSize * 0.5) + 4, best = null, bd = 1e12;
    for(let q = 0; q < 6 && best == null; q++) for(let a = 0; a < 360; a += 30){
        let x = l.bx + $Angles.trnsx(a, rr + q * 12), y = l.by + $Angles.trnsy(a, rr + q * 12), t = $Vars.world.tileWorld(x, y); if(t == null || t.solid() || t.floor().isDeep()) continue;
        let d = $Mathf.dst2(x, y, tx, ty); if(d < bd){ bd = d; best = [x, y]; }
    }
    if(best == null) return false;
    delete TAKEN[l.pos]; NOT[u.id] = l.pos; WAIT[u.id] = 60; STATS.off++;
    L[u.id] = {pos: -1, ph: 2, t: 0, x0: u.x, y0: u.y, x1: best[0], y1: best[1]}; return true;
}
/** the order it has from its commander, or null */
function order(u){ let c = u.controller(); return c instanceof CommandAI && c.targetPos != null ? c.targetPos : null; }
function giveBack(l, b, BACK){
    if(!(b.block instanceof GC)) return; let p = l.pr, now = b.progress; l.pr = now; if(p === undefined || now >= p - 0.5) return;
    let acc = l.acc || (l.acc = {}), cs = b.block.consumers;
    for(let i = 0; i < cs.length; i++){ if(!(cs[i] instanceof CI)) continue; let it = cs[i].items; for(let j = 0; j < it.length; j++){ let s = it[j], k = s.item.id; acc[k] = (acc[k] || 0) + s.amount * BACK; let n = $Math.floor(acc[k] + 1e-6); if(n > 0 && b.items.get(s.item) + n <= b.block.itemCapacity){ b.items.add(s.item, n); acc[k] -= n; STATS.back += n; } } }
}
function step(u){
    if(u.dead) return; let l = L[u.id], dt = Time.delta, press = pressed(u);
    if(l === undefined){
        if(press){ let b = find(u, NEAR + half(u), -1); if(b != null) lock(u, b); return; }
        if(u.isPlayer()) return;
        if(u.elevation > 0.01){       // just loaded (the game saves how high it stood): back on its factory at once; on the ground it would be crushed by it
            let b = $Vars.world.buildWorld(u.x, u.y); if(b != null && b.team == u.team && free(u, b)) lock(u, b); else if(b != null){ L[u.id] = {pos: b.pos(), bx: b.x, by: b.y}; if(!release(u, L[u.id], u.x, u.y)) delete L[u.id]; }else u.elevation = 0; return;
        }
        if((WAIT[u.id] = (WAIT[u.id] === undefined ? 20 : WAIT[u.id]) - dt) > 0) return; WAIT[u.id] = 20;
        let o = order(u), skip = NOT[u.id];
        if(skip !== undefined){ let b = $Vars.world.build(skip); if(b == null || u.dst(b) > b.block.size * 4 + NEAR + half(u) + 24 || o != null && b.within(o.x, o.y, b.block.size * 4)){ delete NOT[u.id]; skip = undefined; } }
        if(o != null){ let b = $Vars.world.buildWorld(o.x, o.y); if(b != null && b.team == u.team && free(u, b) && u.dst(b) < b.block.size * 4 + 24 + half(u)) lock(u, b); return; }       // sent onto a factory
        if(u.team.core() == null || u.vel.len() > 0.08 && u.team == $Vars.player.team()) return;        // a wave has no base to work for
        if(tier(u) > 0 && u.team != $Vars.state.rules.defaultTeam) return;
        let b = find(u, NEAR + half(u), skip === undefined ? -1 : skip); if(b != null) lock(u, b); return;
    }
    l.t += dt; u.vel.setZero();
    if(l.ph == 2){ let f = $Math.min(1, l.t / CLIMB); u.set(l.x0 + (l.x1 - l.x0) * f, l.y0 + (l.y1 - l.y0) * f); u.elevation = f < 1 ? 0.5 : 0; if(f >= 1) delete L[u.id]; return; }
    let b = $Vars.world.build(l.pos); u.elevation = 0.5;
    if(b == null || b.dead || b.team != u.team){ l.bx = l.x1; l.by = l.y1; if(!release(u, l, u.x, u.y)){ drop(u.id); u.elevation = 0; } return; }
    l.bx = b.x; l.by = b.y; let o = u.isPlayer() ? null : order(u), h = b.block.size * 4;
    if(press || o != null && ($Math.abs(o.x - b.x) > h + 2 || $Math.abs(o.y - b.y) > h + 2)){ if(release(u, l, o != null ? o.x : u.aimX, o != null ? o.y : u.aimY)) return; }
    else if(o != null) u.controller().targetPos = null;      // it is where it was sent
    if(l.ph == 0){ let f = $Math.min(1, l.t / CLIMB); u.set(l.x0 + (b.x - l.x0) * f, l.y0 + (b.y - l.y0) * f); if(f >= 1){ l.ph = 1; l.t = 0; if(!$Vars.headless){ Fx.unitLand.at(b.x, b.y, 1, GLOW); Sounds.mechStepHeavy.at(b.x, b.y, 1.3, 0.5); } } return; }
    u.set(b.x, b.y); u.snapInterpolation();
    if((l.bt -= dt) <= 0){ l.bt = 20; b.applyBoost(boost(u), 45); }
    giveBack(l, b, back(u));
}
Events.run(Trigger.update, () => { if(UT.length == 0 || !$Vars.state.isPlaying() || !server()) return; $t2(); });
function claws(u){
    let l = L[u.id]; if(l === undefined || l.ph > 1) return; let b = $Vars.world.build(l.pos); if(b == null) return; let c = $Core.camera.position; if($Math.abs(u.x - c.x) > $Core.camera.width || $Math.abs(u.y - c.y) > $Core.camera.height) return;
    let f = l.ph == 0 ? $Math.min(1, l.t / CLIMB) : 1, hs = b.block.size * 4, big = tier(u) > 0 ? $Math.max(hs, half(u)) : hs; $Draw.z(Layer.groundUnit - 0.5);
    if(tier(u) == 0 || half(u) < hs) for(let k = 0; k < 4; k++){       // from its corners to the corners of the factory
        let a = 45 + k * 90, sx = u.x + $Angles.trnsx(a, 2.5), sy = u.y + $Angles.trnsy(a, 2.5), tx = sx + (b.x + $Angles.trnsx(a, hs * 1.2) - sx) * f, ty = sy + (b.y + $Angles.trnsy(a, hs * 1.2) - sy) * f, len = $Mathf.dst(sx, sy, tx, ty);
        if(CLAMP != null && CLAMP.found() && len > 2){ $Draw.color(); $Draw.rect(CLAMP, (sx + tx) / 2, (sy + ty) / 2, $Math.min(4.5, 2 + hs * 0.2), len, $Angles.angle(sx, sy, tx, ty) + 90); }
    }
    if(l.ph == 1){ let p = $Mathf.absin(Time.time + l.t, 6, 1); $Draw.z(Layer.blockOver); Lines.stroke(1.2, GLOW); $Draw.alpha(0.3 + 0.35 * p); Lines.square(b.x, b.y, big + 1 + p); $Draw.reset(); }
}
Events.run(Trigger.draw, () => { if($Vars.headless || UT.length == 0) return; $t3(); });
module.exports = {state: u => L[u.id], stats: () => STATS, lock: lock, release: release, isFactory: isFactory, forget: () => { L = {}; TAKEN = {}; WAIT = {}; NOT = {}; }, press: () => { tap = true; }};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] crib button: " + e); } }
function $b1(){ $Vars.ui.hudGroup.fill(cons($f6)); }
function $t2(){ try{ $b2(); }catch(e){ if($Math.random() < 0.05) Log.err("[Synapse] crib: " + e + " " + e.lineNumber); } }
function $b2(){ vis.ofTypes(UT, step); }
function $t3(){ try{ $b3(); }catch(e){ $Draw.reset(); } }
function $b3(){ vis.ofTypes(UT, claws); $Draw.reset(); }
function $f4(n, i){ let t = $Vars.content.unit("synapse-" + n); if(t != null){ UT.push(t); TIER[t.id] = i; } }
function $c5(u, r, o, skip){ return b => { let d = u.dst(b) - b.block.size * 4; if(d < r && d < o.d && b.pos() != skip && free(u, b)){ o.d = d; o.b = b; } }; }
function $f6(t){ t.bottom().right(); t.button("Lock on", Styles.defaultt, run($f7)).size(120, 56).padBottom(324).padRight(8); t.visibility = boolp($f8); }
function $f7(){ tap = true; }
function $f8(){ let u = $Vars.player.unit(); return u != null && !u.dead && TIER[u.type.id] !== undefined; }
})();
