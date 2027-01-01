// v16.0: TURRETS ON WALLS (user). A turret can be built straight onto walls that fill its footprint (one wall of its size, or
// several smaller ones). The result is one block: the turret keeps firing and taking ammo, its health is the turret's plus the walls',
// the wall shows round its base, and when it breaks both are gone. Without ammo or power it still fires on its own - every shot at
// 35% damage and a quarter of the fire rate. Payload units place turrets on walls too: drop one by hand, or give them the "Arm
// walls" command and they carry finished turrets from block constructors to bare walls by themselves.
const $EventType = EventType, $Vars = Vars, $Core = Core, $Fx = Fx, $Math = Math, $Time = Time, $Angles = Angles, $Draw = Draw, $Log = Log;
(function(){
const TAG = "synapse-wallturrets", WEAK = 0.35, SLOWER = 4;
let E = {}, pend = {}, broken = [], B = {}, on = 0, STATS = {embed: 0, weak: 0, carried: 0, dropped: 0};
const isWall = b => b != null && b instanceof Wall, isTurret = b => b != null && b instanceof Turret;
let walls = [], cur = null;

// ---------------------------------------------------------------- placing: walls join the turrets' replace group
Events.on($EventType.ContentInitEvent, () => { $Vars.content.blocks().each(cons($f5)); setGroup(BlockGroup.turrets); });
function setGroup(g){ if(cur == g) return; cur = g; walls.forEach($c6(g)); }

function wallNames(seq){ let o = []; seq.each(cons($c7(o))); return o; }
Events.on($EventType.BlockBuildBeginEvent, e => {
    return $t1(e);
});
Events.on($EventType.BlockBuildEndEvent, e => { let b = e.tile.build, p = e.tile.pos(); if(b != null && !e.breaking && isTurret(b.block) && pend[b.pos()] != null) embed(b, pend[b.pos()], 1); delete pend[p]; });
// walls that vanish in this tick (a payload turret lands on them)
Events.on($EventType.TilePreChangeEvent, e => { let b = e.tile.build; if(b != null && isWall(b.block)){ if(broken.length > 200) broken.length = 0; broken.push([b.x, b.y, String(b.block.name), b.id, $Core.graphics.getFrameId()]); } });
function landed(b){
    let r = b.block.size * 4, seen = {}, w = [], fr = $Core.graphics.getFrameId();
    broken.forEach($c8(fr, seen, b, r, w));
    broken.length = 0; if(w.length > 0) embed(b, w, 1);
}
Events.on($EventType.PayloadDropEvent, e => { if(e.build != null && isTurret(e.build.block)) landed(e.build); });

function embed(b, w, frac){
    let hp = 0; w.forEach(n => { let k = $Vars.content.block(n); if(k != null) hp += k.health * (1 + k.armor / 30); });
    if(hp <= 0) return;
    E[b.pos()] = {w: w, id: b.id, hp: hp, t: 0, r: 0}; b.maxHealth = b.block.health + hp; b.health = b.maxHealth * (frac == null ? 1 : frac); on++; STATS.embed++;
    if(!$Vars.headless) $Fx.placeBlock.at(b.x, b.y, b.block.size);
}
function store(){ let o = {}, n = 0; for(let p in E){ let b = $Vars.world.build(+p); if(b == null || !isTurret(b.block)) continue; o[p] = {w: E[p].w, f: $Math.round(b.health / b.maxHealth * 1000) / 1000}; n++; } if(n) $Vars.state.rules.tags.put(TAG, JSON.stringify(o)); else $Vars.state.rules.tags.remove(TAG); }
Events.on($EventType.SaveWriteEvent, () => { $t2(); });
Events.on($EventType.WorldLoadEvent, () => { E = {}; pend = {}; broken.length = 0; });
let restore = () => { let s = $Vars.state.rules.tags.get(TAG); if(s == null) return; let o = JSON.parse(String(s)); for(let p in o){ let b = $Vars.world.build(+p); if(b != null && isTurret(b.block) && E[p] == null) embed(b, o[p].w, o[p].f); } };
Events.on($EventType.WorldLoadEvent, () => { $Core.app.post(run($f9)); });

// ---------------------------------------------------------------- firing without ammo or power
function weak(bt){ let w = B[bt.id]; if(w !== undefined) return w; try{ w = require("turretlines").scaleBullet(bt, WEAK, 1, 0); w.init(); }catch(e){ w = null; } return B[bt.id] = w; }
function round(b){
    let bl = b.block;
    try{
        if(bl instanceof ItemTurret || bl instanceof LiquidTurret){ if(b.hasAmmo()) return null; let best = null; bl.ammoTypes.each((it, bt) => { if(best == null || bt.damage + bt.splashDamage < best.damage + best.splashDamage) best = bt; }); return best; }
        if(bl instanceof PowerTurret) return b.power != null && b.power.status > 0.15 ? null : bl.shootType;
    }catch(e){}
    return null;
}
// one turret's step (vehicle.js uses it for turrets on vehicles)
function weakStep(b, o, slow){
        if(slow) o.b = round(b);
        if(o.b == null || $Vars.net.client()) return;
        o.r += $Time.delta;
        if(slow){ let bl = b.block; o.tg = Units.closestTarget(b.team, b.x, b.y, b.range(), boolf($c10(bl)), boolf($c11(bl))); }
        if(o.tg == null) return;
        let a = b.angleTo(o.tg); b.rotation = $Angles.moveToward(b.rotation, a, b.block.rotateSpeed * $Time.delta);
        if(o.r < b.block.reload * SLOWER || !$Angles.within(b.rotation, a, $Math.max(4, b.block.shootCone))) return;
        o.r = 0; let w = weak(o.b); if(w == null) return;
        let sy = b.block.shootY, x = b.x + $Angles.trnsx(b.rotation, sy), y = b.y + $Angles.trnsy(b.rotation, sy), life = w.scaleLife ? Mathf.clamp(b.dst(o.tg) / $Math.max(1, w.range), 0.1, 1) : 1;
        w.create(b, b.team, x, y, b.rotation, -1, 1, life, null); STATS.weak++;
        o.b.shootEffect.at(x, y, b.rotation); b.block.shootSound.at(x, y, 1, b.block.shootSoundVolume * 0.6);
}
let tick = 0;
Events.run(Trigger.update, () => {
    if($Vars.state.isMenu()) return;
    if(!$Vars.headless){
        let c = $Vars.control.input.block, u = $Vars.player.unit(), pl = false;
        if(isWall(c)){ try{ if(u != null && u.plans != null) for(let i = 0; i < $Math.min(40, u.plans.size); i++) if(isTurret(u.plans.get(i).block)){ pl = true; break; } }catch(e){} }
        setGroup(isWall(c) && !pl ? BlockGroup.walls : BlockGroup.turrets);        // dragging walls never eats turrets
    }
    if(!$Vars.state.isPlaying()) return;
    tick += $Time.delta; let slow = tick >= 10; if(slow) tick = 0;
    for(let p in E){
        let o = E[p], b = $Vars.world.build(+p);
        if(b == null || b.id != o.id || b.dead){ delete E[p]; continue; }
        weakStep(b, o, slow);
    }
});
Events.run(Trigger.draw, () => {
    if($Vars.headless) return;
    let c = $Core.camera, any = false;
    for(let p in E){
        let o = E[p], b = $Vars.world.build(+p); if(b == null || $Math.abs(b.x - c.position.x) > c.width / 2 + 40 || $Math.abs(b.y - c.position.y) > c.height / 2 + 40) continue;
        any = true; $Draw.z(Layer.block + 0.3); $Draw.color();
        let n = o.w.length == 1 ? 1 : $Math.min(b.block.size, $Math.round($Math.sqrt(o.w.length))) || 1, d = b.block.size * 8 / n;
        for(let i = 0; i < n * n; i++){ let k = $Vars.content.block(o.w[$Math.min(i, o.w.length - 1)]); if(k != null) $Draw.rect(k.fullIcon, b.x + ((i % n) - (n - 1) / 2) * d, b.y + ($Math.floor(i / n) - (n - 1) / 2) * d, d, d); }
    }
    if(any) $Draw.reset();
});

// ---------------------------------------------------------------- "Arm walls": payload units carry turrets to walls
let ARM = null;
try{ ARM = new UnitCommand("synapse-arm-walls", "defense", func(u => armAI())); ARM.switchToMove = false; ARM.drawTarget = true; ARM.resetTarget = false; }catch(e){ $Log.err("[Synapse] arm walls command: " + e); }
function held(u){ let ps = u.payloads === undefined ? null : u.payloads; if(ps == null) return null; for(let i = ps.size - 1; i >= 0; i--){ let p = ps.get(i); if(p instanceof BuildPayload && isTurret(p.build.block)) return p; } return null; }
function findWall(u, size, at){ let best = null, bd = 1e12, tw = {}; u.team.data().buildings.each(cons(b => { if(!isWall(b.block) || b.block.size != size) return; let d = b.dst2(at.x, at.y); if(d < bd){ bd = d; best = b; } })); return best; }
function findTurret(u){ let best = null, bd = 1e12; u.team.data().buildings.each(cons(b => { let p = null; if(!b.block.outputsPayload && !b.block.acceptsPayload) return; try{ p = b.getPayload(); }catch(e){} if(p == null || !(p instanceof BuildPayload) || !isTurret(p.build.block) || !u.canPickupPayload(p)) return; let d = b.dst2(u); if(d < bd){ bd = d; best = b; } })); return best; }
function armAI(){
    let wait = 0, goal = null, act = 0;
    return extend(AIController, {
        updateMovement(){
            let u = this.unit; if($Vars.net.client()) return;
            let p = held(u); wait -= $Time.delta;
            if(goal != null && (!goal.isValid() || (p != null) != act)) goal = null;
            if(goal == null && wait <= 0){ wait = 40; act = p != null; let at = u; try{ let t = u.controller().targetPos; if(t != null) at = t; }catch(e){} goal = p != null ? findWall(u, p.build.block.size, at) : findTurret(u); }
            if(goal == null) return;
            this.moveTo(goal, 3);
            if(!u.within(goal, 8)) return;
            if(p == null){ let q = goal.getPayload(); if(q != null && q instanceof BuildPayload && u.canPickupPayload(q)){ goal.takePayload(); u.addPayload(q); STATS.carried++; $Fx.unitPickup.at(goal.x, goal.y); } goal = null; return; }
            let tile = goal.tile, w = [String(goal.block.name)], pay = p; u.payloads.remove(pay);
            pay.place(tile, 0); embed(pay.build, w, 1); STATS.dropped++; $Fx.unitDrop.at(pay.build.x, pay.build.y); goal = null;
        }
    });
}
Events.on($EventType.ContentInitEvent, () => {
    $t4();
    if(ARM == null) return; let n = 0;
    $Vars.content.units().each(cons(t => { try{ if(t.payloadCapacity <= 0 || !t.flying || t.hidden || t.commands.isEmpty()) return; let c = t.constructor.get(); if(c.payloads === undefined || t.commands.contains(ARM)) return; t.commands.add(ARM); n++; }catch(e){} }));
    $Log.info("[Synapse] arm walls: " + n + " carriers");
});
module.exports = {weakStep: weakStep, E: () => E, embed: embed, stats: () => STATS, command: () => ARM, store: store, restore: restore, walls: walls};
function $t1(e){ try{ return $b1(e); }catch(x){ $Log.err("[Synapse] wall turret begin: " + x); } }
function $b1(e){ let b = e.tile.build; if(b == null || e.breaking || b.prevBuild == null || !isTurret(b.current)) return; let w = wallNames(b.prevBuild); if(w.length > 0) pend[b.pos()] = w; else delete pend[b.pos()]; }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] wall turret save: " + e); } }
function $b2(){ store(); }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] wall turret load: " + e); } }
function $b3(){ restore(); }
function $t4(){ try{ $b4(); }catch(e){} }
function $b4(){ $Core.bundle.getProperties().put("command.synapse-arm-walls", "Arm walls"); }
function $f5(b){ if(b instanceof Wall && b.group == BlockGroup.walls) walls.push(b); }
function $c6(g){ return b => { b.group = g; }; }
function $c7(o){ return b => { if(b == null) return; if(isWall(b.block)) o.push(String(b.block.name)); else if(isTurret(b.block)){ let e = E[b.pos()]; if(e != null) e.w.forEach($c12(o)); } }; }
function $c8(fr, seen, b, r, w){ return o => { if(o[4] == fr && !seen[o[3]] && $Math.abs(o[0] - b.x) < r && $Math.abs(o[1] - b.y) < r){ seen[o[3]] = true; w.push(o[2]); } }; }
function $f9(){ $t3(); }
function $c10(bl){ return u => u.checkTarget(bl.targetAir, bl.targetGround); }
function $c11(bl){ return x => bl.targetGround; }
function $c12(o){ return n => o.push(n); }
})();
