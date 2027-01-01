// v16.1: BUILD YOUR OWN VEHICLE (user: like Minecraft's Create). Four markers make a yard; every block in it that touches the Vehicle Core
// becomes one unit when you press Launch.
//  * THE BLOCKS STAY REAL. Each vehicle carries a small hidden map of its own (s.G, a Tiles grid) with the buildings standing on it as they
//    stood in the yard, neighbours and all. For the moment they are updated or drawn, that grid takes the place of the world's
//    (within()), so conveyors, bridges, sources, factories, unloaders, nodes... work without knowing they are on wheels. Turrets, menders
//    and shields run on the real world, from the place they have in it. All power blocks on board share one network.
//  * HOW IT MOVES is a 3D simulation (vehphys.js). The unit's own velocity is only used to read what the pilot or the AI wants (its
//    speed is made tiny on purpose); the simulation then moves and turns it.
//  * SAVING: just before a save the blocks are handed to the unit as payloads (which the game saves) and taken back after; the layout is in
//    rules.tags "synapse-vehicles" under the number in unit.flag. Saves from v16.0 load too.
//  * CORES RIDE ALONG (v17.5): a game core inside the yard (or a Mobile Core built there) stays the team's core on board: units spawn at it, items go
//    to it, enemies go for it and the game goes on while it lives. See "the team's core on board".
//  * ENERGY (v17.6): everything on board shares one power graph. The driver's seat is the consumer that stands for all moving parts: it asks for what
//    they want (vehphys.wants) and hands on what it gets (vehphys.feed). Engines, any generator and any battery feed it.
//  * ANY BLOCK (v17.6): nothing is listed by name. What a block needs is read off its class: does it act on the world around it (outside), does it read
//    the ground (digs) or the walls in front of it (eyes), does it hold links to other places (linkOf). Pictures for the sides are made from its icon (side).
// Damage goes to the block that was hit. Park puts the blocks back on the ground.
const $Vars = Vars, $Sounds = Sounds, $Time = Time, $Math = Math, $Fx = Fx, $Pal = Pal, $Units = Units, $Core = Core, $Angles = Angles, $Layer = Layer, $Blocks = Blocks, $Mathf = Mathf, $EventType = EventType, $Trigger = Trigger, $Log = Log, $Color = Color, $Draw = Draw, $Fill = Fill, $Lines = Lines;
(function(){
const TAG = "synapse-vehicles", TS = Packages.mindustry.world.Tiles, PG = Packages.mindustry.world.blocks.power.PowerGraph;
const DATA = require("vehicle-data"), phys = require("vehphys"), kit = require("kit"), wt = require("turretwall"), cat = require("vehiclecat");
let V = {}, markers = {}, cores = {}, REG = {}, STATS = {launched: 0, lost: 0, deflect: 0, parked: 0, boom: 0, tipped: 0, rams: 0, punch: 0}, TYPE = null, yard = {}, HIT = {}, KIND = {}, KEYS = {}, CTL = {};
const v1 = new Vec2(), v2 = new Vec2(), M4 = new Mat();
const fld = (c, n) => { let f = java.lang.Class.forName("mindustry.world." + c, true, $Vars.mods.getClass().getClassLoader()).getDeclaredField(n); f.setAccessible(true); return f; }, TB = fld("Tile", "block"), TF = fld("Tile", "floor"), TO = fld("Tile", "overlay");
const kindOf = b => { let k = KIND[b.id]; if(k === undefined){ let d = DATA[String(b.name).replace("synapse-vehicle-", "")]; k = KIND[b.id] = d === undefined ? null : d[0]; } return k; };      // (ids are only final once content is loaded)

// ---------------------------------------------------------------- the parts
let WANT = {};       // energy the moving parts of a vehicle ask for: driver's seat id -> power a second
const IDLE = 0.2;
let run_ = {};       // engines running on a vehicle: building id -> true
for(let n in DATA){
    let k = DATA[n][0], b = extend(Block, "vehicle-" + n, {}); b.update = false; b.solid = true; b.destructible = true; b.group = BlockGroup.none;
    if(k == "core"){
        b.hasPower = true; b.consumesPower = true; b.enableDrawStatus = false; b.consumePowerDynamic(new Floatf({get: c => (WANT[c.id] || 0) / 60}));
        b.update = true; b.configurable = true; b.rotate = true; b.drawArrow = true;
        b.config(java.lang.Integer, new Cons2({get: (c, v) => { $t1(v, c); }}));
        b.buildType = prov(() => extend(Building, { buildConfiguration(table){
            let self = this, y = scan(this); table.background(Styles.black6); table.margin(6); table.add(y.err != null ? "[scarlet]" + y.err : describe(y)).width(300).wrap().left().row();
            if(y.err == null) table.button("Launch", Icon.up, Styles.flatt, run($c22(self))).size(300, 48); } }));
    }else if(k == "engine"){ b.hasPower = true; b.outputsPower = true; b.consumesPower = false; b.update = true; let out = DATA[n][1] * DATA[n][1] * 15 / 60; b.buildType = prov(() => extend(Building, { getPowerProduction(){ return run_[this.id] ? out : out * IDLE; } }));      // v23.0: idling, like a solar panel (user)
 }
    else if(k == "controller") controller(b);
    else if(b.name && (k == "thruster" || k == "propeller" || k == "piston" || k == "ram")){ b.rotate = true; }
}
// Key Controller: hooks a key to a block
function controller(b){
    b.update = true; b.configurable = true; b.saveConfig = true; b.config(java.lang.String, new Cons2({get: $f23}));
    b.buildType = prov($f24);
}
let catching = null; function catchKey(f){ catching = f; }
const POOL = ["y", "u", "comma", "num1", "num2", "num3", "num4", "num5", "num6", "num7", "num8", "num9"]; let poolAt = 0;
function freeKey(){ let used = {}; for(let i in CTL) if(CTL[i].isValid()) used[CTL[i].st().k] = true; for(let i = 0; i < POOL.length; i++) if(!used[POOL[i]]) return POOL[i]; return POOL[(poolAt++) % POOL.length]; }
const shoot_ = {}; function method(o, n){ let c = o.getClass(); while(c != null){ let ms = c.getDeclaredMethods(); for(let i = 0; i < ms.length; i++) if(ms[i].getName() == n && ms[i].getParameterTypes().length == 1){ ms[i].setAccessible(true); return ms[i]; } c = c.getSuperclass(); } return null; }
/** what a key does: the block's most basic job, once. s, p = the vehicle and part it is on, if any */
function activate(b, s, p){
    if(b == null || b.dead) return false; let bl = b.block, k = kindOf(bl);
    if(k == "core"){ if(s) return park(s); return launch(b) != null; }
    if(s){
        if(k == "thruster"){ let t = s.B.T.find($c25(p)); if(t) fire(s, t); return true; }
        if(k == "propeller"){ let t = s.B.T.find($c26(p)); if(t){ t.f = t.f > 0 ? 0 : 0.5 * bl.size * bl.size; } return true; }
        if(k == "jack"){ let j = s.B.J.find($c27(p)); j.on = !j.on; s.B.still = 0; sound($Sounds.door, b); return true; } if(k == "anchor"){ let j = s.B.A.find($c28(p)); j.on = !j.on; s.B.still = 0; sound($Sounds.door, b); return true; }
        if(k == "piston"){ punch(s, p); return true; } if(k == "rotor"){ toggle(s); return true; }
    }else if(k == "piston"){ punchFree(b); return true; }
    if(bl instanceof Turret){
        let c = CTL["c" + b.id] || 0; if($Time.time < c) return false; let bt = b.hasAmmo() ? b.peekAmmo() : null; if(bt == null || b.power != null && bl.consPower != null && b.power.status < 0.3) return false;
        CTL["c" + b.id] = $Time.time + bl.reload / $Math.max(0.25, b.timeScale()); let m = shoot_[bl.id] || (shoot_[bl.id] = method(b, "shoot")); b.shootWarmup = 1; if(!s) aimAt(b); m.invoke(b, bt); b.curRecoil = 1; b.heat = 1; return true;
    }
    if(b.open !== undefined && bl.openfx !== undefined){ b.configure(java.lang.Boolean.valueOf(!b.open)); return true; }
    if(bl instanceof ShockMine){ if(b.nuke !== undefined) b.nuke(); else b.triggered(); return true; }
    if(b.launchNow !== undefined){ b.launchNow(); return true; }
    if(bl instanceof Packages.mindustry.world.blocks.logic.SwitchBlock){ b.configure(java.lang.Boolean.valueOf(!b.enabled)); return true; }
    let off = b.enabled; b.enabled = !off; b.enabledControlTime = off ? 1e9 : 0; $Fx.placeBlock.at(b.x, b.y, bl.size, off ? $Pal.remove : $Pal.heal); return true;
}
function aimAt(b){ let t = b.target; if(t == null) t = $Units.closestTarget(b.team, b.x, b.y, b.range()); if(t != null){ b.targetPos.set(t); b.rotation = b.angleTo(t); }else if(!$Vars.headless){ b.targetPos.set($Core.input.mouseWorld()); b.rotation = b.angleTo(b.targetPos); } }
function sound(sn, b){ sn.at(b.x, b.y, 1, 0.6); }
function punchFree(b){ let d = b.rotation * 90, r = b.block.size; knock(b.team, b, b.x + $Angles.trnsx(d, r * 4 + 6), b.y + $Angles.trnsy(d, r * 4 + 6), d, r, null); }

TYPE = extend(UnitType, "vehicle", {draw(u){ drawVehicle(u); }, drawShadow(u){}, drawSoftShadow(u){}, display(u, t){ let s = V[u.id]; this.super$display(u, t); if(s){ t.row(); t.label(prov($c29(s))).left(); } } });
TYPE.constructor = prov(() => PayloadUnit.create());
TYPE.flying = false; TYPE.health = 1000; TYPE.speed = 0.002; TYPE.accel = 20; TYPE.drag = 0; TYPE.rotateSpeed = 0; TYPE.hitSize = 24; TYPE.payloadCapacity = 0; TYPE.range = 200; TYPE.maxRange = 200; TYPE.itemCapacity = 80; TYPE.faceTarget = false; TYPE.omniMovement = true; TYPE.strafePenalty = 1; TYPE.floorMultiplier = 0; TYPE.speed = 0.002;
TYPE.localizedName = "Custom Vehicle"; TYPE.description = "Whatever you built, on wheels, tracks, water or blades."; TYPE.engineSize = 0; TYPE.canDrown = false; TYPE.allowedInPayloads = false; TYPE.pickupUnits = false; TYPE.useUnitCap = false; TYPE.hidden = false; TYPE.alwaysUnlocked = true; TYPE.isEnemy = true; TYPE.createWreck = false; TYPE.outlines = false; TYPE.logicControllable = true; TYPE.groundLayer = $Layer.groundUnit;

const D_ = Packages.mindustry.world.blocks, isTurret = b => b instanceof Turret || b instanceof BaseTurret;
const outside = b => isTurret(b) || b instanceof MendProjector || b instanceof OverdriveProjector || b instanceof ForceProjector || b instanceof RepairTurret;      // these run on the real world
const eyes = b => b instanceof BeamDrill || b instanceof WallCrafter;                                  // looks at the walls in front of it
const digs = b => b instanceof Drill || b instanceof Pump || eyes(b) || b.attribute != null || b.baseEfficiency !== undefined;      // reads the ground: drills, pumps, thermal generators, cultivators...
const energyText = s => { let g = s.g, on = $Math.round((s.B.on || 0) * 100), st = g.getLastPowerStored(), cp = g.getLastCapacity(); return (on < 95 ? "[scarlet]" : "[green]") + on + "%[]  " + $Math.round(g.getLastScaledPowerOut() * 60) + " of " + $Math.round(g.getLastScaledPowerIn() * 60) + "/s" + (cp > 0 ? "  stored " + UI.formatAmount($Math.round(st)) + "/" + UI.formatAmount($Math.round(cp)) : ""); };
const okBlock = b => !(b instanceof ConstructBlock) && kindOf(b) != "marker" && String(b.name) != "synapse-conflux-wall";
const WG = {frame: 0.35, wheel: 0.8, tracks: 2.4, hover: 0.8, pontoon: 0.5, rotor: 0.9, propeller: 0.9, engine: 1.3, thruster: 1, ballast: 6, gyro: 2.2, jack: 1.4, piston: 1.4, anchor: 1.8, ram: 2.4, controller: 0.5, core: 1.2};
function weight(bl, b){ let k = kindOf(bl), t = bl.size * bl.size, w = k != null ? WG[k] : bl instanceof Wall ? $Math.max(0.8, $Math.min(6, 0.7 + bl.health / t / 400)) : isTurret(bl) ? 1.3 : bl.solid ? 1 : 0.35; if(bl instanceof CoreBlock) w = 2; w *= t; if(b != null && b.items != null) w += $Math.min(3 * t, b.items.total() * 0.004); if(b != null && b.liquids != null) w += $Math.min(2 * t, b.liquids.currentAmount() * 0.002); return w; }
const bodyParts = P => P.map($f30);
const tallOf = b => kindOf(b) != null || b instanceof CoreBlock ? undefined : b.solid ? 11 + 4.5 * b.size : 5;      // belts, conduits and plates lie flat
const genOf = b => kindOf(b) == "engine" ? 15 * b.size * b.size : b instanceof PowerGenerator ? b.powerProduction * 60 : 0;       // power a second, running
const bs = v => $Math.round(v * 7.5 * 10) / 10;
function describe(y){
    let b = y.B, v = phys.topSpeed(b), l = ["[accent]" + y.parts.length + " blocks[], weight " + $Math.round(b.m) + ", " + $Math.round(b.wide / 8) + " wide, " + $Math.round(b.long / 8) + " long"], cap = 0; b.C.forEach(c => { cap += c.cap; });
    if(b.land || b.boat) l.push("Top speed about " + bs(v) + " blocks/s" + (cap < b.m ? " [orange](overloaded)[]" : ""));
    if(b.land && !b.float){ l.push(b.tip < 0.25 ? "[scarlet]Falls over: spread the wheels round its middle[]" : b.tip < 0.62 ? "[scarlet]Tips over easily in corners[]" : b.tip < 0.85 ? "[orange]Can tip in fast corners[]" : "[green]Stable[]"); let q = b.I[2] / b.m / $Math.max(6, b.long); l.push("Turning: " + (q > 45 ? "[orange]very slow[]" : q > 18 ? "slow" : "quick") + (b.track ? ", turns on the spot" : "")); }
    if(b.O.length > 0) l.push(b.engine == 0 ? "[orange]Blades need energy[]" : !b.canFly ? "[orange]Too heavy to fly: lifts " + $Math.round(b.lift / phys.G) + "[]" : b.lean > 3 ? "[orange]Lifts off-centre by " + $Math.round(b.lean / 0.8) / 10 + " blocks: it will lean and crash[]" : "[green]Can fly[]");
    if(b.boat) l.push("Floats"); if(y.parts.some($f31)) l.push("[green]Carries your core[]: units spawn on it, and the game goes on while it lives"); let all = b.need + b.U.rotor + b.U.gyro; if(all > 0) l.push((b.sup >= all || b.store > 0 ? "" : "[orange]") + "Energy: moving takes up to " + $Math.round(all) + "/s, sources on board make up to " + $Math.round(b.sup) + "/s" + (b.store > 0 ? ", batteries hold " + UI.formatAmount($Math.round(b.store)) : "") + (b.sup >= all || b.store > 0 ? "" : ". It moves slower without enough[]")); if(!b.ground && !b.canFly) l.push("[scarlet]Needs wheels, tracks, hover pads, pontoons or blades[]"); return l.join("\n");
}

// ---------------------------------------------------------------- the yard
function rectOf(c){
    let tx = c.tileX(), ty = c.tileY(), ms = [], has = {}, best = null;
    for(let p in markers){ let b = $Vars.world.build(+p); if(b == null || kindOf(b.block) != "marker"){ delete markers[p]; continue; } if(b.team == c.team){ ms.push([b.tileX(), b.tileY()]); has[b.tileX() + "," + b.tileY()] = true; } }
    ms.forEach(a => ms.forEach(b => { if(a[0] >= tx || a[1] >= ty || b[0] <= tx + 1 || b[1] <= ty + 1 || !has[a[0] + "," + b[1]] || !has[b[0] + "," + a[1]]) return; let ar = (b[0] - a[0]) * (b[1] - a[1]); if(best == null || ar < best[4]) best = [a[0], a[1], b[0], b[1], ar]; }));
    return best;
}
function scan(c){
    let r = rectOf(c), qi = 0; if(r == null) return {err: "No yard: put four Vehicle Markers at the corners of a rectangle round this core, as far apart as you like."};
    let seen = {}, q = [c], parts = []; seen[c.id] = true;
    while(qi < q.length){
        let b = q[qi++]; parts.push(b);
        b.proximity.each(cons($c32(seen, c, r, q)));
    }
    return {r: r, parts: parts, B: phys.build(bodyParts(parts.map($f33)), c.rotation * 90), err: null};
}
function toast(team, t){ if(!$Vars.headless && $Vars.player.team() == team) $Vars.ui.hudfrag.showToast(t); }

// ---------------------------------------------------------------- the team's core on board
// The core building stays registered with the team (Teams.cores), at the place it has in the world. The indexer, which enemy flyers and the ground path
// finder read, only knows cores by their tile on the real map, so a stand-in with the vehicle's tile is put in its list.
const PF = $Vars.pathfinder.getClass().getDeclaredField("needsRefresh"); PF.setAccessible(true);
const isHome = b => b.block instanceof CoreBlock, flags = t => $Vars.indexer.getFlagged(t, BlockFlag.core);
function unlink(o){ o.linkedCore = null; o.items = new Packages.mindustry.world.modules.ItemModule(); }
/** before a core leaves the ground: storage coming along is linked again on board; storage left behind keeps what the core can't hold any more */
function uproot(c, parts){
    let last = $Vars.state.teams.cores(c.team).size == 1, cap = c.block.itemCapacity, out = [];
    c.proximity.each(cons(o => { if(o.linkedCore != c) return; if(parts.indexOf(o) >= 0) cap += o.block.itemCapacity; else out.push(o); unlinkLater.push(o); }));
    unlinkLater.forEach(unlink); unlinkLater.length = 0;
    if(last) $Vars.content.items().each(cons(i => { let over = c.items.get(i) - cap; out.forEach(o => { let n = $Math.min(over, o.block.itemCapacity); if(n > 0){ o.items.add(i, n); c.items.remove(i, n); over -= n; } }); }));
}
const unlinkLater = [];
function board(s){
    s.homes = s.P.filter($f34); if(!s.px) s.px = {};
    s.homes.forEach($c35(s));
}
function ashore(s, b, keep){ let q = s.px && s.px[b.id]; if(!q) return; delete s.px[b.id]; flags(q.team).remove(q); q.team.data().unitCap -= b.block.unitCapModifier; if(!keep) $Vars.state.teams.unregisterCore(b); PF.set($Vars.pathfinder, true); }
function follow(s){ s.homes.forEach($c36(s)); }
const guard = (s, p) => p != null && p.k == "core" && s.homes && s.homes.length > 0 ? s.homes[0] : p;       // while a core is on board, hits on the driver's seat land on that core
/** the core blocks for vehicles: vanilla's three, allowed inside a yard */
[["", "coreShard", 3, "alpha"], ["-2", "coreFoundation", 4, "beta"], ["-3", "coreNucleus", 5, "gamma"]].forEach(d => {
    let V0 = $Blocks[d[1]], inYard = $c37(d);
    let b = extend(CoreBlock, "vehicle-home" + d[0], {
        canPlaceOn(t, team, r){ return inYard(t, team) || $Vars.state.isEditor(); },
        canReplace(o){ return o.alwaysReplace || o.replaceable && o != this && o.group == this.group && this.group != BlockGroup.none; },
        drawPlace(x, y, r, ok){ let t = $Vars.world.tile(x, y); if(t != null && !inYard(t, $Vars.player.team())) this.drawPlaceText("Only inside a vehicle yard (four Vehicle Markers)", x, y, ok); },
        load(){ this.super$load(); this.region = V0.region; this.teamRegion = V0.teamRegion; this.teamRegions = V0.teamRegions; this.thruster1 = V0.thruster1; this.thruster2 = V0.thruster2; this.fullIcon = V0.fullIcon; this.uiIcon = V0.uiIcon; }
    });
    b.size = d[2]; b.unitType = UnitTypes[d[3]]; b.itemCapacity = V0.itemCapacity; b.unitCapModifier = V0.unitCapModifier; b.thrusterLength = V0.thrusterLength; b.generateIcons = false;
});

// ---------------------------------------------------------------- the hidden grid
let depth = 0; function within(s, f){ let old = $Vars.world.tiles, ru = $Vars.state.rules, fi = ru.fire; $Vars.world.tiles = s.G; ru.fire = false; try{ return f(); }finally{ $Vars.world.tiles = old; ru.fire = fi; } }      // (no fires: they would burn at the grid's place on the real map)
function newGrid(w, h){ let g = new TS(w, h); for(let x = 0; x < w; x++) for(let y = 0; y < h; y++){ let t = new Tile(x, y); TF.set(t, $Blocks.metalFloor); g.set(x, y, t); } return g; }
function cells(b, f){ let n = b.block.size, o = $Math.floor((n - 1) / 2), t = b.tile; for(let i = 0; i < n; i++) for(let j = 0; j < n; j++) f(t.x - o + i, t.y - o + j); }
function seat(s, b, tx, ty){ b.tile = s.G.get(tx, ty); cells(b, $c38(s, b)); }
function unseat(s, b){ within(s, $c39(b, s)); }
function wire(s){ let g = new PG(); s.P.forEach($c40(g)); g.checkAdd(); s.g = g; }
function links(b, c){ // connections kept as offsets, like a schematic: they survive the move onto the grid and back
    if(c == null) return; if(b.link !== undefined && !(b instanceof Packages.mindustry.world.blocks.distribution.StackConveyor.StackConveyorBuild)){ $t3(b); } if(b.power != null) b.power.links.clear(); if(b.incoming !== undefined) $t4(b); $t5(b, c); }
const PT = java.lang.Class.forName("arc.math.geom.Point2", true, $Vars.mods.getClass().getClassLoader()), PTS = java.lang.Class.forName("[Larc.math.geom.Point2;", true, $Vars.mods.getClass().getClassLoader()), LINKS = {};
const holdsLinks = bl => { let k = LINKS[bl.id]; if(k === undefined) k = LINKS[bl.id] = bl instanceof LogicBlock || bl.configurations.containsKey(PT) || bl.configurations.containsKey(PTS); return k; };       // blocks whose settings point at other places
function linkOf(b){ if(!holdsLinks(b.block)) return null; return $t6(b); }
let tags = null;
function TAGS(){ if(tags == null){ let s = $Vars.state.rules.tags.get(TAG); tags = s == null ? {} : JSON.parse(String(s)); } return tags; }
function saveTags(){ $Vars.state.rules.tags.put(TAG, JSON.stringify(TAGS())); }
// v17.6: where each block stands goes into a chunk of its own in the save file: rules (and so tags) can't be longer than 64 KB, and vehicles can be any size now
let LAY = {};        // unit.flag -> [[x, y], ...]
SaveVersion.addCustomChunk("synapse-vehicles", new JavaAdapter(Packages.mindustry.io.SaveFileReader.CustomChunk, {
    shouldWrite(){ for(let k in TAGS()) return true; return false; }, writeNet(){ return false; },
    write(w){ let T = TAGS(), L = Object.keys(T).filter($f41); w.writeInt(L.length); L.forEach($c42(w)); },
    read(r){ let n = r.readInt(); for(let i = 0; i < n; i++){ let k = r.readInt(), m = r.readInt(), c = []; for(let j = 0; j < m; j++){ let x = r.readShort(); c.push([x, r.readShort()]); } LAY[k] = c; } }
}));
function record(s){ LAY[s.u.flag] = s.P.map($f43); TAGS()[s.u.flag] = {v: 3, r: s.r0, w: s.G.width, h: s.G.height, home: s.homes.length > 0 ? s.u.team.id : -1}; saveTags(); }

function launch(c){
    if($Vars.net.client()) return null; let y = scan(c); if(y.err != null){ toast(c.team, "No yard round this core"); return null; }
    if(!y.B.ground && !y.B.canFly){ toast(c.team, "It needs wheels, tracks, hover pads, pontoons or blades"); return null; }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; y.parts.forEach(b => { let o = $Math.floor((b.block.size - 1) / 2), a = b.tile.x - o, d = b.tile.y - o; x0 = $Math.min(x0, a); y0 = $Math.min(y0, d); x1 = $Math.max(x1, a + b.block.size); y1 = $Math.max(y1, d + b.block.size); });
    let u = TYPE.create(c.team), r0 = c.rotation * 90, pad = y.parts.some($f44) ? 16 : 1, s = {u: u, G: newGrid(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad), r0: r0, P: []}, ox = x0 - pad, oy = y0 - pad; u.flag = $Math.floor($Math.random() * 1e9) + 1;
    let at = y.parts.map($c45(ox, oy));
    y.parts.forEach($c46(y));
    at.slice().sort($f47).forEach($f48);
    at.forEach($c49(c, s));
    y.parts.forEach($f50); ready(s); within(s, $c51(at)); wire(s);
    u.set(ox * 8 + s.B.cx, oy * 8 + s.B.cy); u.rotation = r0; place(s); u.add(); u.health = u.maxHealth; s.last = u.health; V[u.id] = s; record(s);
    STATS.launched++; $Fx.spawnShockwave.at(u.x, u.y, s.hs); $Sounds.unitCreateBig.at(u.x, u.y); return u;
}
// everything a vehicle needs besides its blocks; also after a loss
function ready(s){
    s.P.forEach($f52);
    within(s, $c53(s)); wire(s); refresh(s);
}
function refresh(s, soft){
    let old = s.B; s.B = phys.build(bodyParts(s.P), s.r0, old || null); if(old && !soft){ s.u.x += s.B.shift[0]; s.u.y += s.B.shift[1]; }else if(old){ s.u.x += s.B.shift[0]; s.u.y += s.B.shift[1]; }
    let mx = 0; s.P.forEach(p => { mx += $Math.max(p.b.maxHealth, p.b.health); }); s.hs = $Math.max(12, (s.B.wide + s.B.long) * 0.47); s.u.maxHealth = $Math.max(1, mx); s.u.armor = $Math.min(20, 2 + (s.B.kinds.tracks || 0) * 0.5); s.core = s.P.find($f54); board(s);
    // cells on the outside, for bumping into things
    let G = s.G, E = []; for(let x = 1; x < G.width - 1; x++) for(let y = 1; y < G.height - 1; y++) if(G.get(x, y).build != null && (G.get(x - 1, y).build == null || G.get(x + 1, y).build == null || G.get(x, y - 1).build == null || G.get(x, y + 1).build == null)) E.push([x * 8, y * 8, G.get(x, y).build]);
    if(E.length > 200){ let k = E.length / 200, o = []; for(let i = 0; i < 200; i++) o.push(E[$Math.floor(i * k)]); E = o; } s.E = E; s.w0 = s.B.m; s.n = {}; s.P.forEach($c55(s));
    s.keys = s.P.filter($f56); s.dig = s.P.some($f57); let hk = {}; s.keys.forEach($c58(s, hk)); s.hook = hk; s.P.forEach($f59);
    s.order = s.P.slice().sort($f60); s.sig = (s.sig || 0) + 1;
    // v23.0: vehicles have no size limit any more, so per-tick work goes only through the blocks that do something, and a side that is covered by a neighbour at least as tall is never drawn
    s.act = s.P.filter($f61); s.pays = s.P.filter($f62); s.vis = null;
    s.P.forEach($c63(s, G));
}
const rank = p => { let b = p.b.block; return p.k == "wheel" || p.k == "tracks" || p.k == "hover" || p.k == "pontoon" ? 0 : p.tur ? 5 : b instanceof ItemBridge || b instanceof PowerNode ? 6 : p.k == "rotor" ? 7 : p.b.block.solid ? 3 : 2; };
const TOPS = {}, tops = b => TOPS[b.block.id] || (TOPS[b.block.id] = {b: {block: b.block}});
/** a vehicle read back from a save */
function revive(u){
    let l = TAGS()[u.flag]; if(l == null || u.payloads.size == 0) return null; let s = {u: u, P: [], r0: 0}, bl = []; for(let i = 0; i < u.payloads.size; i++){ let p = u.payloads.get(i); if(p instanceof BuildPayload) bl.push(p.build); }
    if(l.v >= 2){ let at = l.c || LAY[u.flag] || []; s.r0 = l.r; s.G = newGrid(l.w, l.h); bl.forEach($c64(at, u, s)); }
    else{ let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; bl.forEach((b, i) => { let q = l[i], h = b.block.size * 4; x0 = $Math.min(x0, q[0] - h); x1 = $Math.max(x1, q[0] + h); y0 = $Math.min(y0, q[1] - h); y1 = $Math.max(y1, q[1] + h); }); s.G = newGrid($Math.round((x1 - x0) / 8) + 2, $Math.round((y1 - y0) / 8) + 2);
        bl.forEach((b, i) => { let q = l[i], h = b.block.size * 4, o = $Math.floor((b.block.size - 1) / 2); b.team = u.team; b.rotation = $Mathf.mod(q[2], 4); seat(s, b, $Math.round((q[0] - h - x0) / 8) + 1 + o, $Math.round((q[1] - h - y0) / 8) + 1 + o); s.P.push({b: b, wall: null}); }); }
    s.P.forEach($c65(s));       // (each was saved with a copy of the core's items)
    u.payloads.clear(); let yaw = u.rotation; ready(s); let a = (yaw - s.r0) * $Math.PI / 180; s.B.R = [$Math.cos(a), -$Math.sin(a), 0, $Math.sin(a), $Math.cos(a), 0, 0, 0, 1]; if(u.elevation > 0.5){ s.B.fly = true; s.B.z = 24; } place(s); s.last = u.health; V[u.id] = s; record(s); return s;
}
Events.on($EventType.SaveWriteEvent, () => { for(let id in V){ let s = V[id]; if(s.u.dead || !s.u.isAdded()) continue; s.u.payloads.clear(); s.P.forEach($c66(s)); record(s); } });

// ---------------------------------------------------------------- where things are
/** yard-frame point at height z -> world */
function spot(s, x, y, z, out){ let B = s.B, R = B.R, a = x - B.cx, b = y - B.cy, c = z - B.cz; return out.set(s.u.x + R[0] * a + R[1] * b + R[2] * c, s.u.y + R[3] * a + R[4] * b + R[5] * c); }
const turned = s => phys.yaw(s.B) * 180 / $Math.PI - s.r0;
function place(s){
    let u = s.u, t = turned(s), d = s.yaw === undefined ? 0 : t - s.yaw; s.yaw = t; u.rotation = $Mathf.mod(t + s.r0, 360);
    let B = s.B, R = B.R, a = R[0], b = R[1], c = R[3], e = R[4], X = u.x - a * B.cx - b * B.cy, Y = u.y - c * B.cx - e * B.cy, P = s.P, tm = s.tm != u.team; s.tm = u.team;
    let many = P.length > 600 && s.act && !tm && s.placed, st = 1, i0 = 0; if(many){ s.act.forEach($c67(X, a, b, Y, c, e, d)); st = 10; i0 = s.placed++ % 10; }else s.placed = 1;      // the still parts of a big one follow in turns
    for(let i = i0; i < P.length; i += st){ let p = P[i], q = p.b; if(many && p.tur) continue; q.x = X + a * p.x + b * p.y; q.y = Y + c * p.x + e * p.y; if(tm) q.team = u.team; if(p.tur && d != 0) q.rotation += d; }
}
function nearest(s, x, y){ let best = null, bd = 1e12, B = s.B, a = -s.yaw * $Math.PI / 180, dx = x - s.u.x, dy = y - s.u.y, lx = B.cx + dx * $Math.cos(a) - dy * $Math.sin(a), ly = B.cy + dx * $Math.sin(a) + dy * $Math.cos(a); s.P.forEach(p => { let d = $Math.max($Math.abs(p.x - lx), $Math.abs(p.y - ly)) - p.h; if(d < bd){ bd = d; best = p; } }); return best; }

// ---------------------------------------------------------------- damage lands on blocks
function lose(s, list){
    let u = s.u, q = list.slice();
    while(q.length > 0){
        let p = q.shift(), i = s.P.indexOf(p); if(i < 0) continue; let b = p.b, x = b.x, y = b.y; if(p.k == "core" && s.homes.some($c68(p, s, q))){ b.health = b.maxHealth * 0.5; continue; }
        if(isHome(b)) within(s, $c69(b)); unlinkLater.forEach(unlink); unlinkLater.length = 0;
        s.P.splice(i, 1); unseat(s, b); b.dead = true; b.tile = $Vars.emptyTile; delete run_[b.id]; delete CTL[b.id]; delete WANT[b.id]; STATS.lost++; $Sounds.explosion.at(x, y, 1.2, 0.5);
        if(p.k == "engine"){ let n = b.block.size; STATS.boom++; $Fx.massiveExplosion.at(x, y); Effect.shake(2 * n, 12, x, y); Damage.damage(u.team, x, y, 28 + 8 * n, 65 * n * n, true); if(s.B) phys.kickWorld(s.B, x - u.x, y - u.y, (u.x - x) * n * 0.6, (u.y - y) * n * 0.6); s.P.forEach($c70(p, n, q)); }
        else $t7(b, x, y);
        if(isHome(b)) ashore(s, b); if(p.k == "core"){ gone(s); u.kill(); return; }
    }
    // blocks no longer joined to the core fall off
    let core = s.P.find($f71); if(core == null){ gone(s); u.kill(); return; }
    let on = {}, st = [core.b]; on[core.b.id] = true; s.P.forEach($c72(on, st)); while(st.length > 0) st.pop().proximity.each(cons($c73(on, st)));
    let off = s.P.filter($c74(on)); if(off.length > 0){ lose(s, off); return; }
    ready(s); place(s); record(s); let hp = 0; s.P.forEach(p => { hp += p.b.health; }); u.health = hp; s.last = hp;
}
function gone(s){ s.P.forEach($c75(s)); if(s.g) s.g.clear(); }
function settle(s){
    let u = s.u, d = s.last - u.health, h = HIT[u.id]; delete HIT[u.id];
    if(h !== undefined) h.forEach($c76(s, u));
    if(d > 0.01){
        let hs = h === undefined ? [null] : h, each = d / hs.length, dead = [];
        hs.forEach($c77(s, u, each, dead));
        s.last = u.health; if(dead.length > 0) lose(s, dead);
    }else if(d < -0.01){ let a = -d; s.P.forEach(p => { if(a <= 0) return; let m = $Math.min(a, $Math.max(0, p.b.maxHealth - p.b.health)); p.b.health += m; a -= m; }); s.last = u.health; }
}
function hurt(s, p, a){ p = guard(s, p); p.b.health -= a; s.u.health -= a; s.last -= a; if(p.b.health <= 0) lose(s, [p]); }
Events.on($EventType.ContentInitEvent, () => { TYPE.speed = 0.002; TYPE.payloadCapacity = 0; let g = new ObjectSet(); g.add(TYPE); kit.onDamageF("vehicle", {units: g}, $f78); });

// ---------------------------------------------------------------- every tick
const press = {boost: false, fly: false, park: false, right: false, jack: false, piston: false, anchor: false};
const floorAt = (x, y) => { let t = $Vars.world.tileWorld(x, y); if(t == null) return 0; let f = t.floor(); return f.isLiquid ? (f.isDeep() ? 2 : 1) : 0; };
const LEVEL = 6.5, land = (x, y) => require("terrain").height(x, y) * LEVEL;
const IN = {mx: 0, my: 0, floor: floorAt, x: 0, y: 0, right: false, boost: false};
function drive(s, pilot){
    let u = s.u, B = s.B, d = $Math.min(3, $Time.delta), sp = $Math.max(1e-6, u.speed()), mx = u.vel.x / sp, my = u.vel.y / sp, l = $Math.sqrt(mx * mx + my * my); u.vel.setZero(); if(l > 1){ mx /= l; my /= l; l = 1; }
    if(!pilot && l > 0){ let t = null; try{ t = u.controller().targetPos; }catch(e){} if(t != null){ let q = u.dst(t), v = $Math.sqrt(B.v[0] * B.v[0] + B.v[1] * B.v[1]), k = $Mathf.clamp((q - v * v * 14) / 24, 0, 1); mx *= k; my *= k; } }
    if(s.core){ let q = s.core.b; WANT[q.id] = phys.wants(B, $Math.min(1, l)); phys.feed(B, l, q.power == null ? 0 : $Mathf.clamp(q.power.status)); }
    if(pilot && press.boost || !pilot && s.n.thruster && s.cd <= 0 && l > 0.4 && $Math.random() < 0.01 && $Units.closestEnemy(u.team, u.x, u.y, 180, boolf($f79)) != null) startBoost(s);
    if(pilot){ if(press.fly) toggle(s); if(press.jack) B.J.forEach($c80(B)); if(press.anchor){ let on = !B.A.some($f81); B.A.forEach($c82(on)); B.still = 0; } if(press.piston) s.P.forEach($c83(s)); if(press.right && B.R[8] < 0.8) s.right = 150; }
    if(!pilot && B.canFly && !$Vars.net.client()){ let t = null; try{ t = u.controller().targetPos; }catch(e){} B.fly = t != null && !u.within(t, 60) || !B.ground && t != null && !u.within(t, 12) || (B.fly && u.onSolid()); }
    if(!B.canFly) B.fly = false; else if(!B.fly && B.z > B.cz + 6 && u.onSolid()) B.fly = true;
    s.cd = $Math.max(0, (s.cd || 0) - d); if(B.R[8] < 0.35 && B.still > 20){ s.over = (s.over || 0) + d; if(s.over < 30 && !s.told){ s.told = true; STATS.tipped++; } if(s.over > 420){ s.right = 150; s.over = 0; } }else if(B.R[8] > 0.8){ s.over = 0; s.told = false; }
    s.right = $Math.max(0, (s.right || 0) - d); if(B.R[8] > 0.97) s.right = 0; IN.right = s.right > 0; IN.mx = mx; IN.my = my; IN.x = u.x; IN.y = u.y; IN.boost = B.T.some($f84); let TR = require("terrain"); IN.ground = TR.any() ? land : null; let kk = 1 + (TR.any() ? TR.height(u.x, u.y) * (B.fly ? 0 : 0.11) : 0); s.k = (s.k || 1) + (kk - (s.k || 1)) * 0.12 * d;
    let m = phys.step(B, IN, d), psi = phys.yaw(B); u.x += m[0]; u.y += m[1]; s.dist = (s.dist || 0) + m[0] * $Math.cos(psi) + m[1] * $Math.sin(psi); s.spin = (s.spin || 0) + (B.fly || B.z > B.cz + 4 ? 24 * (0.15 + 0.85 * $Math.min(1, B.on)) : 0) * d;
    u.elevation = $Mathf.clamp((B.z - B.cz - 3) / 16); bump(s); let W = $Vars.world.unitWidth(), H = $Vars.world.unitHeight(); if(u.x < 0 || u.y < 0 || u.x > W || u.y > H){ u.x = $Mathf.clamp(u.x, 0, W); u.y = $Mathf.clamp(u.y, 0, H); B.v[0] *= 0.5; B.v[1] *= 0.5; }
}
const gate = {};
function blocked(s, t, deepOk){ if(t == null) return false; if(t.solid()){ let b = t.build; return !(b != null && b.team == s.u.team && b.block.teamPassable); } return !deepOk && t.floor().isDeep(); }
/** the outline against walls, buildings and deep water: stops, turns, crushes, takes damage */
function bump(s){
    let B = s.B, u = s.u; if(B.still > 0 || B.z > B.cz + 11) return; let deepOk = B.boat || B.float || B.fly || floorAt(u.x, u.y) == 2, px = 0, py = 0, w = 0, seen = null;
    for(let i = 0; i < s.E.length; i++){
        let e = s.E[i]; spot(s, e[0], e[1], B.cz, v2); let t = $Vars.world.tileWorld(v2.x, v2.y); if(!blocked(s, t, deepOk)) continue;
        if(t.build == null && t.breakable()){ if(!$Vars.net.client()){ t.block().breakEffect.at(t.worldx(), t.worldy(), t.block().size, t.block().mapColor); t.setAir(); } phys.kickWorld(B, 0, 0, -B.v[0] * 0.6, -B.v[1] * 0.6); continue; }
        let dx = v2.x - t.worldx(), dy = v2.y - t.worldy(), rx = v2.x - u.x, ry = v2.y - u.y, nx = 0, ny = 0; if(!($Math.abs(rx) + $Math.abs(ry) > 0)) continue;
        let ox = !blocked(s, $Vars.world.tile(t.x + (rx > 0 ? -1 : 1), t.y), deepOk), oy = !blocked(s, $Vars.world.tile(t.x, t.y + (ry > 0 ? -1 : 1)), deepOk); if(ox && (!oy || $Math.abs(dx) >= $Math.abs(dy) || $Math.abs(B.v[0]) > 3 * $Math.abs(B.v[1]))) nx = rx > 0 ? -1 : 1; else if(oy) ny = ry > 0 ? -1 : 1; else{ nx = rx > 0 ? -0.7 : 0.7; ny = ry > 0 ? -0.7 : 0.7; }
        let depth_ = $Math.min(4, 5 - (nx != 0 ? dx * nx : dy * ny)); if(depth_ > 0){ if($Math.abs(nx * depth_) > $Math.abs(px)) px = nx * depth_; if($Math.abs(ny * depth_) > $Math.abs(py)) py = ny * depth_; }
        let vx = B.v[0] - B.w[2] * ry, vy = B.v[1] + B.w[2] * rx, vn = vx * nx + vy * ny; if(vn >= 0) continue; let rn = rx * ny - ry * nx, j = -1.15 * vn / (1 / B.m + rn * rn / B.I[2]); phys.kickWorld(B, rx, ry, nx * j, ny * j);
        if(vn < -0.7 && seen == null){ seen = true; crash(s, e[2], t, vn, v2.x, v2.y); if(u.dead) return; }
    }
    if(px != 0 || py != 0){ u.x += px * 0.35; u.y += py * 0.35; }
}
function crash(s, b, t, vn, x, y){
    let e = s.B.m * vn * vn, ram = kindOf(b.block) == "ram"; if($Time.time < (s.crash || 0)) return; s.crash = $Time.time + 12; STATS.rams++; $Fx.hitBulletBig.at(x, y); Effect.shake($Math.min(5, e / 40), 5, x, y); if(e > 15) $Sounds.shootArtillery.at(x, y, 0.6, 0.4); if($Vars.net.client()) return;
    if(t.build != null && t.team() != s.u.team) t.build.damage(s.u.team, e * (ram ? 16 : 4)); let p = s.P.find($c85(b)); if(p) hurt(s, p, e * (ram ? 0.1 : 1.2)); }
// units in the way are pushed aside and hurt by a fast vehicle
function mow(s){
    let u = s.u, B = s.B, v = $Math.sqrt(B.v[0] * B.v[0] + B.v[1] * B.v[1]); if(v < 0.35 || B.z > B.cz + 11 || $Vars.net.client()) return; let r = s.hs * 0.9;
    $Units.nearbyEnemies(u.team, u.x - r, u.y - r, r * 2, r * 2, cons($c86(s, B, v, u)));
}
function fire(s, t){ if(t.on > 0 || $Time.time < (t.cd || 0)) return false; t.on = 40; t.cd = $Time.time + 200; s.B.still = 0; $Sounds.shootMissile.at(s.u.x, s.u.y, 0.6, 0.6); return true; }
function startBoost(s){ if(!s.n.thruster || s.cd > 0) return; s.cd = 200; s.B.T.forEach($c87(s)); }
function toggle(s){ let B = s.B; if(!B.canFly){ if(!$Vars.headless && s.u.isPlayer()) $Vars.ui.hudfrag.showToast(s.n.rotor ? "Too heavy, or nothing on board makes energy" : "It has no blades"); return; } if(B.fly && s.u.onSolid()) return; B.fly = !B.fly; B.still = 0; }
// side pistons
function punch(s, p){ if($Time.time < (p.cd || 0)) return; p.cd = $Time.time + 40; p.ext = 1; let b = p.b, n = b.block.size, d = b.rotation * 90 + s.yaw; knock(s.u.team, b, b.x + $Angles.trnsx(d, n * 4 + 6 + 3 * n), b.y + $Angles.trnsy(d, n * 4 + 6 + 3 * n), d, n, s); }
function knock(team, b, x, y, d, n, s){
    STATS.punch++; $Sounds.door.at(x, y, 0.7, 0.8); $Fx.hitBulletSmall.at(x, y, d); let J = 34 * n * n, hit = false, t = $Vars.world.tileWorld(x, y); if($Vars.net.client()) return;
    if(t != null && t.solid() && !(s == null && t.build == b)){ hit = true; if(t.build != null && t.team() != team) t.build.damage(team, 60 * n * n); }
    $Units.nearby(x - 5 * n, y - 5 * n, 10 * n, 10 * n, cons(o => { if(s != null && o == s.u || o.dead) return; hit = true; if(o.type == TYPE && V[o.id]){ phys.kickWorld(V[o.id].B, x - o.x, y - o.y, $Angles.trnsx(d, J), $Angles.trnsy(d, J)); return; } let k = $Math.min(9, J * 60 / $Math.max(40, o.mass())); o.vel.add($Angles.trnsx(d, k), $Angles.trnsy(d, k)); if(o.team != team) o.damage(35 * n * n); }));
    if(hit && s != null) phys.kickWorld(s.B, b.x - s.u.x, b.y - s.u.y, -$Angles.trnsx(d, J), -$Angles.trnsy(d, J));
}
/** the blocks on board do their work */
function work(s, pilot, slow){
    let u = s.u, st = u.stack, B = s.B, shoot = pilot && $Vars.player.shooting, lost = null;
    within(s, () => { for(let i = 0; i < s.act.length; i++){ let p = s.act[i], b = p.b; if(p.out || !b.block.update) continue; $t9(b, p); if(b.dead || b.health <= 0) (lost || (lost = [])).push(p); } });
    if(slow && !$Vars.net.client()) s.pays.forEach($c88(s));
    if(slow && st.amount > 0) for(let i = 0; i < s.P.length && st.amount > 0; i++){ let b = s.P[i].b; if(b.block.hasItems && !(b.block instanceof Conveyor) && s.P[i].k == null) while(st.amount > 0 && b.acceptItem(b, st.item)){ b.handleItem(b, st.item); st.amount--; } }
    let A = s.act; for(let i = 0; i < A.length; i++){
        let p = A[i], b = p.b; if(p.ext > 0) p.ext = $Math.max(0, p.ext - 0.05 * $Time.delta); if(!p.out) continue; let bl = b.block, hooked = s.hook[b.id];
        if(bl instanceof Turret && pilot && (shoot || hooked)) $t11(b, u, shoot, hooked);
        $t12(b, p, bl);
        if(bl instanceof Turret){
            if(!hooked || !pilot) wt.weakStep(b, p.wk, slow); let n = b.totalShots - p.ts; p.ts = b.totalShots;
            if(n > 0 && n < 100){ let bt = null; try{ bt = b.peekAmmo(); }catch(e){} if(bt == null) try{ bt = bl.shootType; }catch(e){} if(bt != null){ let J = phys.pushOf(bt) * n, a = b.rotation; phys.kick(B, p.x, p.y, B.top * 0.8, -$Angles.trnsx(a, J), -$Angles.trnsy(a, J), 0); s.kicked = (s.kicked || 0) + J; } }
        }else if(slow && (bl instanceof MendProjector || bl instanceof OverdriveProjector) && b.efficiency > 0){ s.P.forEach($c89(p, bl, b, u, s)); }
        if(b.dead) (lost || (lost = [])).push(p);
    }
    if(lost != null) lose(s, lost);
}
const D4 = [{x: 1, y: 0}, {x: 0, y: 1}, {x: -1, y: 0}, {x: 0, y: -1}];
/** blocks that read the ground stand on whatever the vehicle stands on; beam drills and wall crafters also see the real walls ahead of them */
function ground(s){
    let ch = [], copy = $c90(s);
    s.P.forEach($c91(copy, s, ch));
    if(ch.length > 0) within(s, $c92(ch));
}
/** a finished ground unit leaves a factory on board: the game would look for free ground on the vehicle's own small map, so it is set down beside the hull */
function letOut(s, p){
    let b = p.b, q = b.payload; if(q == null || q.unit === undefined || q.unit == null || q.unit.type.flying) return; let n = b.block.size; v1.trns(b.rotation * 90, n * 4); if(!b.payVector.within(v1, 0.5) || within(s, $c93(b)) != null) return;
    let u = q.unit, d = D4[$Mathf.mod(b.rotation, 4)], x = b.tile.x, y = b.tile.y, k = 0; if(!$Units.canCreate(u.team, u.type)) return; while(k < 1000){ let g = s.G.get(x + d.x * k, y + d.y * k); if(g == null || g.build == null) break; k++; }
    let a = b.rotation * 90 + s.yaw, l = k * 8 + u.hitSize * 0.6 + 2, px = b.x + $Angles.trnsx(a, l), py = b.y + $Angles.trnsy(a, l), so = u.solidity(); if(so != null && so.solid(World.toTile(px), World.toTile(py))) return;
    u.set(px, py); u.rotation = a; b.payload = null; u.add(); u.unloaded(); Events.fire(new $EventType.UnitUnloadEvent(u)); $Units.notifyUnitSpawn(u);
}
const keyOn = c => { let k = c.st().k; if(k == "") return false; return $t13(k); };
const typing = () => $Core.scene.hasField() || $Core.scene.hasDialog() || catching != null;
function worked(c, s){ let t = s ? within(s, $c94(c)) : c.target(); if(t == null) return; let p = s ? s.P.find($c95(t)) : null; if(s && p == null) return; $t14(t, s, p); }
// v17.6: a tap on a block on board opens its own settings (sorters, factories, sources, processors...), as on the ground
let dn = null;
function tapped(){
    let t = $Core.input.isTouched(); if(t){ if(dn == null) dn = $Core.scene.hasMouse() ? 0 : [$Core.input.mouseX(), $Core.input.mouseY(), $Time.millis()]; return; } let q = dn; dn = null; if(!q || $Time.millis() - q[2] > 300 || $Math.abs($Core.input.mouseX() - q[0]) + $Math.abs($Core.input.mouseY() - q[1]) > 14) return;
    let I = $Vars.control.input; if(I.block != null || $Core.scene.hasMouse() || typing()) return; let m = $Core.input.mouseWorld(), mx = m.x, my = m.y;
    for(let id in V){ let s = V[id], u = s.u; if(u.team != $Vars.player.team() || !u.within(mx, my, s.hs * 1.6)) continue; let p = nearest(s, mx, my), b = p == null ? null : p.b; if(b == null || !$Mathf.within(b.x, b.y, mx, my, p.h * 1.42)) continue;
        let bl = b.block; if(p.k == "core" || !bl.configurable || holdsLinks(bl) && !(bl instanceof LogicBlock) || !b.shouldShowConfigure($Vars.player)) return; $Time.run(1, $c96(b, id, s, I)); return; }
}
let tick = 0, mt = 0;
const wake = () => Groups.unit.each(cons($f97));
Events.on($EventType.SaveLoadEvent, () => { if(!$Vars.net.client()) wake(); });          // at once: a core on board has to be there before the game looks for one
Events.run($Trigger.update, () => {
    if(catching != null){ let all = KeyCode.all; for(let i = 0; i < all.length; i++){ let k = all[i], n = String(k.name()); if(n.indexOf("mouse") == 0 || n == "scroll" || n == "anyKey" || n == "unset" || n == "unknown") continue; if($Core.input.keyTap(k)){ let f = catching; catching = null; if(n != "escape") f(n); break; } } }
    if(!$Vars.state.isPlaying()) return; tick += $Time.delta; let slow = tick >= 10; if(slow){ tick = 0; mt++; }
    let me = $Vars.headless ? null : $Vars.player.unit(), mine = me != null && !me.dead && me.type == TYPE, free = !$Vars.headless && !typing();
    if(mine && !$Vars.mobile && free){ if($Core.input.keyTap(Binding.boost)) press.boost = true; if($Core.input.keyTap(KeyCode.g)) press.fly = true; if($Core.input.keyTap(KeyCode.i)) press.jack = true; if($Core.input.keyTap(KeyCode.o)) press.piston = true; if($Core.input.keyTap(KeyCode.l)) press.anchor = true; }
    if(slow) wake(); if(!$Vars.headless) tapped();
    if(free) for(let i in CTL){ if(i.charAt(0) == "c") continue; let c = CTL[i]; if(c.dead || c.tile == null || c.tile.build != c){ delete CTL[i]; continue; } if(mine && V[me.id] && V[me.id].keys.some($c98(c))){ if(keyOn(c)) worked(c, V[me.id]); }else if(c.team == $Vars.player.team() && $Vars.world.tile(c.tile.x, c.tile.y) == c.tile && keyOn(c)) worked(c, null); }
    for(let id in V){
        let s = V[id], u = s.u; if(u.dead || !u.isAdded()){ delete V[id]; gone(s); if(u.dead){ delete TAGS()[u.flag]; saveTags(); } continue; }
        try{
            if(u.payloads.size > 0) u.payloads.clear(); let pilot = mine && me == u; u.hitSize = s.hs; settle(s); if(u.dead) continue; drive(s, pilot); if(u.dead) continue; place(s); follow(s); work(s, pilot, slow); if(u.dead) continue; if(slow){ mow(s); if(s.dig && mt % 3 == 0) ground(s); if(mt % 12 == 0){ let w = 0; s.P.forEach(p => { w += weight(p.b.block, p.b); }); if($Math.abs(w - s.w0) > s.w0 * 0.03 + 1){ refresh(s, true); place(s); } } } if(pilot && press.park) park(s);
        }catch(e){ if(!s.err || $Math.random() < 0.02){ s.err = true; $Log.err("[Synapse] vehicle: " + e + (e.stack ? " " + e.stack : "")); } }
    }
    for(let k in press) press[k] = false;
});
// ---------------------------------------------------------------- back to blocks
function room(bl, t){ let n = bl.size, o = $Math.floor((n - 1) / 2); for(let i = 0; i < n; i++) for(let j = 0; j < n; j++){ let q = $Vars.world.tile(t.x - o + i, t.y - o + j); if(q == null || q.build != null || !q.block().alwaysReplace && q.block() != $Blocks.air || q.floor().isDeep()) return false; } return true; }          // (the game itself only allows cores on core zones)
function park(s){
    let u = s.u, c = s.core, B = s.B; if(c == null || $Vars.net.client()) return false; let say = $c99(u);
    if(B.z > B.cz + 6){ say("Land first"); return false; } if(B.R[8] < 0.9){ say("It is lying on its side"); return false; }
    let k = $Mathf.mod($Math.round(s.yaw / 90), 4), v = new Vec2(); spot(s, c.x, c.y, B.cz, v); let of = c.b.block.offset, gx = $Math.round((v.x - of) / 8) * 8 + of, gy = $Math.round((v.y - of) / 8) * 8 + of, spots = [], ok = true;
    s.P.forEach(p => { v.set(p.x - c.x, p.y - c.y).rotate(k * 90); let bl = p.b.block, t = $Vars.world.tile($Math.round((gx + v.x - bl.offset) / 8), $Math.round((gy + v.y - bl.offset) / 8)); if(t == null || !(bl instanceof CoreBlock ? room(bl, t) : Build.validPlaceIgnoreUnits(bl, u.team, t.x, t.y, 0, false, true))){ ok = false; s.why = bl.name + (t == null ? " off the map" : " on " + t.block().name + "/" + t.floor().name + " at " + t.x + "," + t.y); } spots.push([p, t, $Mathf.mod(k + p.b.rotation, 4)]); });
    if(!ok){ say("No room to park here"); return false; }
    let turnP = $c100(k), lk = within(s, $c101(s, turnP));
    delete V[u.id]; delete TAGS()[u.flag]; saveTags(); s.P.forEach($c102(k)); s.homes.forEach($c103(s)); s.g.clear(); u.payloads.clear(); u.remove();
    spots.forEach($f104); spots.forEach($c105(lk)); STATS.parked++; $Fx.spawnShockwave.at(u.x, u.y, s.hs); return true;
}
// ---------------------------------------------------------------- drawing: the grid is drawn as it stands, through the body's own matrix, so it leans, rolls and shows its sides
const reg = n => REG[n] || (REG[n] = $Core.atlas.find(n)), DARK = $Color.valueOf("3f414c"), SIDE = $Color.valueOf("5b5d6a"), BELLY = $Color.valueOf("4a4b53"), TREAD = $Color.valueOf("6e7080");
function matrix(s, h){ let B = s.B, R = s.D || B.R, v = M4.val, c = h - B.cz, k = s.k || 1; if($Math.abs(k - 1) > 0.002) R = R.map($c106(k)); v[0] = R[0]; v[1] = R[3]; v[2] = 0; v[3] = R[1]; v[4] = R[4]; v[5] = 0; v[6] = s.u.x - R[0] * B.cx - R[1] * B.cy + R[2] * c; v[7] = s.u.y - R[3] * B.cx - R[4] * B.cy + R[5] * c; v[8] = 1; $Draw.trans(M4); }
const ID = new Mat();
function drawVehicle(u){ let s = V[u.id]; if(s === undefined) return; let z = u.elevation > 0.5 ? $Layer.flyingUnitLow : $Layer.groundUnit - 1; $Draw.draw(z, run($c107(s))); if(s.keys.length > 0 && u.isPlayer() && u.getPlayer() == $Vars.player) labels(s); }
function labels(s){ let z = $Draw.z(); $Draw.z($Layer.flyingUnit + 2); s.keys.forEach($c108(s)); $Draw.z(z); $Draw.reset(); }
function rolling(p){ return p.k == "wheel" || p.k == "tracks" || p.k == "hover" || p.k == "pontoon"; }
// v17.0: the body is drawn from one smoothed 3D pose, sides included, so it leans in small steps instead of switching between two pictures
const FACE = [[1, 0], [0, 1], [-1, 0], [0, -1]], q8 = new Float32Array(8), SHADE = new $Color();
function pose(s){
    let R = s.B.R, D = s.D; if(!D){ s.D = R.slice(); return; } if(s.Dt == $Vars.state.tick) return; s.Dt = $Vars.state.tick;
    if(R[8] * D[8] + R[2] * D[2] + R[5] * D[5] < 0 || R[0] * D[0] + R[3] * D[3] + R[6] * D[6] < 0){ s.D = R.slice(); return; }
    let k = $Math.min(1, 0.3 * $Time.delta), n = []; for(let i = 0; i < 9; i++) n[i] = D[i] + (R[i] - D[i]) * k;
    let l = $Math.sqrt(n[2] * n[2] + n[5] * n[5] + n[8] * n[8]); n[2] /= l; n[5] /= l; n[8] /= l; let d = n[0] * n[2] + n[3] * n[5] + n[6] * n[8]; n[0] -= d * n[2]; n[3] -= d * n[5]; n[6] -= d * n[8]; l = $Math.sqrt(n[0] * n[0] + n[3] * n[3] + n[6] * n[6]); n[0] /= l; n[3] /= l; n[6] /= l;
    n[1] = n[5] * n[6] - n[8] * n[3]; n[4] = n[8] * n[0] - n[2] * n[6]; n[7] = n[2] * n[3] - n[5] * n[0]; s.D = n; }
/** the side of a box between two heights, seen from above */
function side(s, x, y, w, hh, f, h0, h1){
    let B = s.B, R = $Math.abs((s.k || 1) - 1) > 0.002 ? s.D.map($c109(s)) : s.D, ex = x + f[0] * w - B.cx, ey = y + f[1] * hh - B.cy, tx = f[1] * w, ty = f[0] * hh, a = h0 - B.cz, b = h1 - B.cz, ox = s.u.x, oy = s.u.y, X = $c110(ox, R), Y = $c111(oy, R);
    $Fill.quad(X(ex - tx, ey - ty, a), Y(ex - tx, ey - ty, a), X(ex + tx, ey + ty, a), Y(ex + tx, ey + ty, a), X(ex + tx, ey + ty, b), Y(ex + tx, ey + ty, b), X(ex - tx, ey - ty, b), Y(ex - tx, ey - ty, b)); }
// v17.6: 3D PICTURES BY THEMSELVES. The side of any block, also one from another mod, is the outer rim of its own icon folded down over the edge and darkened
// towards the ground. Nothing has to be drawn or listed for it.
const VB = java.lang.reflect.Array.newInstance(java.lang.Float.TYPE, 24), W0 = $Color.white.toFloatBits(), CL = $Color.clear.toFloatBits();
function skin(s, p, f, h0, h1, li){
    let bl = p.b.block, ic = p.ic; if(ic === undefined) ic = p.ic = bl.fullIcon != null && bl.fullIcon.found() ? bl.fullIcon : null; if(ic == null) return;
    let B = s.B, D = s.D, k = $Math.abs((s.k || 1) - 1) > 0.002 ? s.k : 1, w = p.h, ex = p.x + f[0] * w - B.cx, ey = p.y + f[1] * w - B.cy, ro = bl.rotate ? $Mathf.mod(p.b.rotation, 4) : 0, um = (ic.u + ic.u2) / 2, vm = (ic.v + ic.v2) / 2, uh = (ic.u2 - ic.u) / 2, vh = (ic.v2 - ic.v) / 2, lo = $Color.toFloatBits(li * 0.42, li * 0.42, li * 0.46, 1), hi = $Color.toFloatBits(li * 0.86, li * 0.86, li * 0.88, 1);
    for(let i = 0; i < 4; i++){
        let t = i == 0 || i == 3 ? -1 : 1, up = i > 1, q = up ? 0.96 : 0.5, a = ex + f[1] * w * t, b = ey + f[0] * w * t, c = (up ? h1 : h0) - B.cz, x = f[0] * q + f[1] * t * 0.97, y = f[1] * q + f[0] * t * 0.97; for(let n = 0; n < ro; n++){ let z = x; x = y; y = -z; }
        let j = i * 6; VB[j] = s.u.x + (D[0] * a + D[1] * b + D[2] * c) * k; VB[j + 1] = s.u.y + (D[3] * a + D[4] * b + D[5] * c) * k; VB[j + 2] = up ? hi : lo; VB[j + 3] = um + x * uh; VB[j + 4] = vm - y * vh; VB[j + 5] = CL;
    }
    $Draw.vert(ic.texture, VB, 0, 24);
}
const topOf = (s, p) => { if(p.B0 === undefined) p.B0 = phys.heightOf(null, p.b.block.size); if(p.B1 === undefined){ let t = tallOf(p.b.block); p.B1 = true; if(t !== undefined) p.B0 = t; } return s.B.base + p.B0; };
function sides(s, list, h0, h1, col){       // h1 undefined = to the top of each block
    let R = s.D; $Draw.trans(ID); FACE.forEach($c112(R, list, h1, s, h0, col)); $Draw.color(); }
/** the whole shape in one colour, for the shadow */
function shape(s){
    pose(s); let V_ = seen(s), B = s.B, u = s.u, sx = u.x, sy = u.y, oz = 3 + $Math.max(0, B.z - B.cz - (s.gz || 0)) * 0.8, R = s.D; u.x -= oz; u.y -= oz; matrix(s, B.base); V_.forEach($f113);
    if($Math.abs(R[8]) < 0.98){ matrix(s, B.top); V_.forEach($f114); $Draw.trans(ID); FACE.forEach($c115(V_, s, B)); }
    $Draw.trans(ID); u.x = sx; u.y = sy; }
let sbuf = null;
Events.run($Trigger.draw, () => { if($Vars.headless) return; let any = false; for(let id in V){ any = true; break; } if(!any) return;       // one shadow for all of them: nothing adds up where blocks or vehicles overlap
    $Draw.draw($Layer.groundUnit - 1.5, run($f116)); });
/** the parts on the screen; for a big vehicle the list is made with a margin and kept until the view has moved */
function seen(s){
    if(s.P.length < 80) return s.order; let cam = $Core.camera, cw = cam.width / 2, ch = cam.height / 2, M = s.P.length > 600 ? 60 : 0, B = s.B, D = s.D || B.R, u = s.u, k = [cam.position.x - u.x, cam.position.y - u.y, cw, ch, s.yaw * $Math.max(B.wide, B.long) / 115], o = s.visAt;
    if(M > 0 && s.vis && o && k.every($c117(o))) return s.vis; s.visAt = k;
    let X = u.x - cam.position.x, Y = u.y - cam.position.y; return s.vis = s.order.filter($c118(B, X, D, cw, M, Y, ch)); }
function paint(s){
    pose(s); let cam = $Core.camera, cw = cam.width / 2, ch = cam.height / 2, all = seen(s);      // big ones: only what is on the screen
    let B = s.B, up = s.D[8], low = all.filter(rolling), high = all.filter($f119), H = {};
    B.A.forEach($c120(s));
    B.J.forEach($c121(s));
    high.forEach($c122(s, H)); let hs = Object.keys(H).map(Number).sort($f123), wheels = $c124(s, low);
    if(up > 0){ wheels(); matrix(s, 7); low.forEach($c125(s)); hs.forEach($c126(s, H, B)); blades(s); }
    else{ hs.reverse().forEach($c127(s, H, B)); matrix(s, B.base); $Draw.color(BELLY); all.forEach($f128); $Draw.color(); wheels(); matrix(s, -0.5); low.forEach($c129(s)); }
}
function one(s, p){
    let b = p.b, bl = b.block, x = b.x, y = b.y, r = b.rotation, px = p.x, py = p.y, k = p.k, a = s.r0, B = s.B; $Draw.color();
    if(k == "wheel" || k == "tracks"){
        if(k == "wheel"){ let c = B.C.find($c130(p)); if(c && $Math.abs(c.st) > 0.2) a += $Mathf.clamp(B.w[2] * 900 * c.st, -26, 26); } $Draw.rect(bl.region, px, py, a); $Draw.color(TREAD); let n = k == "wheel" ? 1 : 2, w = p.h - 0.5, gap = 3.2, off = (((s.dist || 0) % gap) + gap) % gap, bw = $Math.max(1, p.h * 0.2), at = p.h - bw - 0.5;
        for(let q = 0; q < n; q++) for(let t = -w + off; t < w; t += gap){ let ly = n == 1 ? 0 : (q ? at : -at); v1.set(t, ly).rotate(a); $Draw.rect("whiteui", px + v1.x, py + v1.y, 0.9, n == 1 ? p.h * 1.25 : bw * 1.9, a); } $Draw.color();
    }else if(k == "thruster" || k == "propeller"){
        $Draw.rect(bl.region, px, py, r * 90); let t = B.T.find($c131(p)); if(t && k == "thruster" && t.on > 0){ let n = bl.size; for(let q = 0; q < 3; q++){ v1.trns(r * 90 + 180, p.h + q * 3 * n); $Draw.color(q == 0 ? $Color.white : $Pal.accent); $Fill.circle(px + v1.x, py + v1.y, (3 - q) * 1.1 * n + $Mathf.absin($Time.time, 2, 0.7)); } $Draw.color(); }
    }else if(k == "piston"){ if(p.ext > 0){ v1.trns(r * 90, p.ext * (6 + 3 * bl.size)); $Draw.rect(reg(bl.name + "-head"), px + v1.x, py + v1.y, r * 90); } $Draw.rect(bl.region, px, py, r * 90); }
    else if(k == "core"){ $Draw.rect(bl.region, px, py, r * 90); $Draw.color(s.u.team.color); $Draw.rect(reg(bl.name + "-team"), px, py, r * 90); $Draw.color(); }
    else if(k == "ram") $Draw.rect(bl.region, px, py, r * 90); else if(k != null) $Draw.rect(bl.region, px, py);
    else{
        b.x = px; b.y = py; let ro = b.recoilOffset, ox = 0, oy = 0; if(p.tur){ b.rotation -= s.yaw; if(ro !== undefined){ ox = ro.x; oy = ro.y; ro.rotate(-s.yaw); } } let br = b.broken; if(bl instanceof ForceProjector) b.broken = true;
        $t20(s, bl, b, p); if(bl instanceof ForceProjector) b.broken = br; b.x = x; b.y = y; b.rotation = r; if(p.tur && ro !== undefined) ro.set(ox, oy); $Draw.reset();
    }
    if(k == "engine" && B.still == 0 && $Mathf.chanceDelta(0.03)) $Fx.smoke.at(x, y);
    let f = b.health / $Math.max(1, b.maxHealth); if(f < 0.7){ $Draw.color(0, 0, 0, 0.45 * (0.7 - f) / 0.7); $Fill.square(px, py, p.h); $Draw.color(); }
}
function blades(s){ if(!s.n.rotor) return; s.P.forEach($c132(s)); }
Events.run($Trigger.draw, () => { if($Vars.headless) return; for(let id in V){ let s = V[id]; s.P.forEach($f133); } $Draw.reset(); });
// yards on the ground
const track = b => { let k = kindOf(b.block); if(k == "marker") markers[b.pos()] = 1; else if(k == "core") cores[b.pos()] = 1; };
Events.on($EventType.TileChangeEvent, e => { let b = e.tile.build; if(b != null) track(b); });
Events.on($EventType.WorldLoadEvent, () => { V = {}; tags = null; LAY = {}; WANT = {}; markers = {}; cores = {}; yard = {}; CTL = {}; run_ = {}; HIT = {}; $Vars.world.tiles.eachTile(cons($f134)); });      // (markers have no update, so they are not in Groups.build)
let yt = 0, yn = 0;
Events.run($Trigger.draw, () => {
    if($Vars.headless) return; let any = false; yt -= $Time.delta; let re = yt <= 0; if(re) yt = $Math.max(40, yn / 6), yn = 0;
    for(let p in cores){
        let c = $Vars.world.build(+p); if(c == null || kindOf(c.block) != "core"){ delete cores[p]; delete yard[p]; continue; }
        if($Math.abs(c.x - $Core.camera.position.x) > $Core.camera.width || $Math.abs(c.y - $Core.camera.position.y) > $Core.camera.height) continue;
        if(re || yard[p] === undefined) { yard[p] = scan(c); yn += yard[p].parts ? yard[p].parts.length : 0; } let y = yard[p]; if(y.err != null) continue; any = true; let r = y.r;
        $Draw.z($Layer.overlayUI - 1); $Lines.stroke(1.4, $Pal.accent); $Draw.alpha(0.8); $Lines.dashLine(r[0] * 8, r[1] * 8, r[2] * 8, r[1] * 8, 16); $Lines.dashLine(r[0] * 8, r[3] * 8, r[2] * 8, r[3] * 8, 16); $Lines.dashLine(r[0] * 8, r[1] * 8, r[0] * 8, r[3] * 8, 16); $Lines.dashLine(r[2] * 8, r[1] * 8, r[2] * 8, r[3] * 8, 16);
        $Draw.color($Pal.accent); $Draw.alpha(0.1 + $Mathf.absin($Time.time, 10, 0.06)); y.parts.forEach($f135);
        $Draw.color($Pal.heal); $Draw.alpha(0.9); $Lines.stroke(1.2); $Lines.circle(y.B.cx, y.B.cy, 3); $Lines.line(y.B.cx - 5, y.B.cy, y.B.cx + 5, y.B.cy); $Lines.line(y.B.cx, y.B.cy - 5, y.B.cx, y.B.cy + 5);      // the centre of mass
    }
    if(any) $Draw.reset();
});
Events.on($EventType.ClientLoadEvent, () => {
    TYPE.region = reg("synapse-vehicle-core"); TYPE.fullIcon = TYPE.uiIcon = TYPE.region; if($Vars.headless) return;
    let drv = $f136, last = "";
    $Vars.ui.hudGroup.fill(cons(t => {
        t.bottom().right(); t.marginBottom(300); let inner = new Table(); t.add(inner);
        let fill = $c137(inner, drv);
        t.update(run(() => { let s = drv(), k = s == null ? "" : s.u.id + ":" + s.sig; if(k != last){ last = k; fill(s); } })); t.visibility = boolp($c138(drv));
    }));
});
const PART = {}; Events.on($EventType.ContentInitEvent, () => { for(let k in WG) PART[k] = $Vars.content.block("synapse-vehicle-" + k); PART.marker = $Vars.content.block("synapse-vehicle-marker"); });
module.exports = {V: () => V, type: TYPE, part: PART, kindOf: kindOf, scan: scan, launch: launch, park: park, toggle: toggle, boost: startBoost, stats: () => STATS, describe: describe, activate: activate, within: within, punch: punch, revive: revive, press: press, topSpeed: phys.topSpeed, weight: weight, energy: energyText, want: () => WANT, worked: worked, tags: TAGS};
function $t1(v, c){ try{ $b1(v, c); }catch(e){ $Log.err("[Synapse] vehicle launch: " + e); } }
function $b1(v, c){ if(v == 1) launch(c); }
function $t2(c, v){ try{ $b2(c, v); }catch(e){} }
function $b2(c, v){ c.parse(v); }
function $t3(b){ try{ $b3(b); }catch(e){} }
function $b3(b){ b.link = -1; }
function $t4(b){ try{ $b4(b); }catch(e){} }
function $b4(b){ b.incoming.clear(); }
function $t5(b, c){ try{ $b5(b, c); }catch(e){ $Log.warn("[Synapse] vehicle link " + b.block.name + ": " + e); } }
function $b5(b, c){ b.configured(null, c); }
function $t6(b){ try{ return $b6(b); }catch(e){ return null; } }
function $b6(b){ return b.config(); }
function $t7(b, x, y){ try{ $b7(b, x, y); }catch(e){ $Fx.dynamicExplosion.at(x, y, b.block.size * 0.6); } }
function $b7(b, x, y){ b.onDestroyed(); }
function $t8(b, u, k){ try{ $b8(b, u, k); }catch(e){} }
function $b8(b, u, k){ if(b.collidesGround || b.collidesAir) b.create(u, u.team, k[0] + $Angles.trnsx(k[3] + 180, 10), k[1] + $Angles.trnsy(k[3] + 180, 10), k[3] + 180 + $Mathf.range(35)); }
function $t9(b, p){ try{ $b9(b, p); }catch(e){ if(!p.err){ p.err = true; $Log.err("[Synapse] on board, " + b.block.name + ": " + e); } } }
function $b9(b, p){ b.update(); }
function $t10(s, p){ try{ $b10(s, p); }catch(e){ if(!p.err){ p.err = true; $Log.err("[Synapse] unit off board: " + e); } } }
function $b10(s, p){ letOut(s, p); }
function $t11(b, u, shoot, hooked){ try{ $b11(b, u, shoot, hooked); }catch(e){} }
function $b11(b, u, shoot, hooked){ b.control(LAccess.shoot, u.aimX / 8, u.aimY / 8, shoot && !hooked ? 1 : 0, 0); }
function $t12(b, p, bl){ try{ $b12(b, p, bl); }catch(e){ if(!p.err){ p.err = true; $Log.err("[Synapse] on board, " + bl.name + ": " + e); } } }
function $b12(b, p, bl){ b.update(); }
function $t13(k){ try{ return $b13(k); }catch(e){ return false; } }
function $b13(k){ return $Core.input.keyTap(KeyCode.valueOf(k)); }
function $t14(t, s, p){ try{ $b14(t, s, p); }catch(e){ $Log.err("[Synapse] key controller: " + e); } }
function $b14(t, s, p){ activate(t, s, p); }
function $t15(s, I, b){ try{ $b15(s, I, b); }catch(e){ $Log.err("[Synapse] settings on board: " + e); } }
function $b15(s, I, b){ within(s, $c139(I, b)); }
function $t16(u){ try{ $b16(u); }catch(e){ $Log.err("[Synapse] vehicle load: " + e); u.remove(); } }
function $b16(u){ if(revive(u) == null){ u.remove(); } }
function $t17(q){ try{ $b17(q); }catch(e){} }
function $b17(q){ wt.embed(q[0].b, q[0].wall); q[0].b.health = $Math.min(q[0].b.health, q[0].b.maxHealth); }
function $t18(s){ try{ $b18(s); }catch(e){ if(!s.derr){ s.derr = true; $Log.err("[Synapse] vehicle drawing: " + e); } }finally{ $Draw.trans(ID); $Draw.reset(); } }
function $b18(s){ paint(s); }
function $t19(){ try{ $b19(); }catch(e){} }
function $b19(){ $Draw.color($Color.black); for(let id in V){ let s = V[id]; if(s.u.isAdded() && s.u.type.drawShadow !== undefined) shape(s); } }
function $t20(s, bl, b, p){ try{ $b20(s, bl, b, p); }catch(e){ if(!p.derr){ p.derr = true; $Log.err("[Synapse] drawing on board, " + bl.name + ": " + e); } } }
function $b20(s, bl, b, p){ within(s, $c140(bl, b)); }
function $t21(p){ try{ $b21(p); }catch(e){} }
function $b21(p){ p.b.drawShield(); }
function $c22(self){ return () => { self.configure(new java.lang.Integer(1)); self.deselect(); }; }
function $f23(c, v){ $t2(c, v); }
function $f24(){ let S = {k: "", x: 0, y: 0}; return extend(Building, {
        parse(v){ let a = String(v).split("|"); S.k = a[0]; S.x = +a[1] || 0; S.y = +a[2] || 0; }, str(){ return String(S.k + "|" + S.x + "|" + S.y); }, st(){ return S; }, config(){ return this.str(); },
        placed(){ this.super$placed(); if(S.k == "") S.k = freeKey(); }, updateTile(){ CTL[this.id] = this; if(S.k == "") S.k = freeKey(); },
        target(){ return S.x == 0 && S.y == 0 ? null : $Vars.world.build(this.tile.x + S.x, this.tile.y + S.y); },
        onConfigureBuildTapped(o){ if(o == this) return true; if(o.team != this.team || !this.within(o, 200 * 8)) return true; let t = this.target(); if(t == o) this.configure(S.k + "|0|0"); else this.configure(S.k + "|" + (o.tile.x - this.tile.x) + "|" + (o.tile.y - this.tile.y)); return false; },
        buildConfiguration(t){ let self = this; t.background(Styles.black6); t.margin(6); t.label(prov($c141(self, S))).width(230).wrap().row();
            t.button("", Styles.flatt, run($c142(self, S))).size(230, 44).update(cons($c143(S))); },
        drawConfigure(){ this.super$drawConfigure(); let o = this.target(); if(o != null){ Drawf.square(o.x, o.y, o.block.size * 4 + 1, 0, $Pal.accent); Drawf.dashLine($Pal.accent, this.x, this.y, o.x, o.y); } },
        draw(){ this.super$draw(); let o = $Core.settings.getBool("synapse-keylabels", true); if(!o || S.k == "") return; let z = $Draw.z(); $Draw.z($Layer.blockOver + 1); this.block.drawPlaceText === undefined || Fonts.outline.draw(S.k.toUpperCase(), this.x, this.y + 7, $Pal.accent, 0.18, false, Align.center); $Draw.z(z); },
        write(w){ this.super$write(w); w.str(this.str()); }, read(r, v){ this.super$read(r, v); this.parse(r.str()); }
    }); }
function $c25(p){ return q => q.p.ref == p; }
function $c26(p){ return q => q.p.ref == p; }
function $c27(p){ return q => q.p.ref == p; }
function $c28(p){ return q => q.p.ref == p; }
function $c29(s){ return () => "Weight " + $Math.round(s.B.m) + "  Speed " + $Math.round($Math.sqrt(s.B.v[0] * s.B.v[0] + s.B.v[1] * s.B.v[1]) * 75) / 10 + " blocks/s\nEnergy " + energyText(s); }
function $f30(p){ return ({x: p.x, y: p.y, s: p.b.block.size, w: weight(p.b.block, p.b), k: kindOf(p.b.block), d: p.b.rotation * 90, h: tallOf(p.b.block), gen: genOf(p.b.block), store: p.b.block.consPower != null && p.b.block.consPower.buffered ? p.b.block.consPower.capacity : 0, ref: p}); }
function $f31(p){ return (p.block instanceof CoreBlock); }
function $c32(seen, c, r, q){ return o => {
            if(seen[o.id] || o.team != c.team || !okBlock(o.block) || (kindOf(o.block) == "core" && o != c)) return; seen[o.id] = true;
            let h = o.block.size * 4; if(o.x - h < r[0] * 8 + 4 || o.y - h < r[1] * 8 + 4 || o.x + h > r[2] * 8 - 4 || o.y + h > r[3] * 8 - 4) return;
            q.push(o);
        }; }
function $f33(b){ return ({b: b, x: b.x, y: b.y}); }
function $f34(p){ return (isHome(p.b)); }
function $c35(s){ return p => { let b = p.b; if(s.px[b.id]) return; $Vars.state.teams.registerCore(b); let q = b.block.newBuilding(); q.block = b.block; q.team = b.team; q.health = 1; q.x = b.x; q.y = b.y; q.tile = $Vars.world.tileWorld(s.u.x, s.u.y) || $Vars.world.tile(0, 0); s.px[b.id] = q; flags(b.team).add(q); b.team.data().unitCap += b.block.unitCapModifier; PF.set($Vars.pathfinder, true); }; }
function $c36(s){ return p => { let q = s.px[p.b.id], b = p.b; if(!q) return; q.x = b.x; q.y = b.y; let t = $Vars.world.tileWorld(b.x, b.y); if(t != null && $Math.max($Math.abs(t.x - q.tile.x), $Math.abs(t.y - q.tile.y)) >= 4){ q.tile = t; PF.set($Vars.pathfinder, true); } }; }
function $c37(d){ return (t, team) => { if(t == null) return false; let r = rectOf({team: team, tileX: $c144(t), tileY: $c145(t)}), o = $Math.floor((d[2] - 1) / 2), x = t.x - o, y = t.y - o; return r != null && x > r[0] && y > r[1] && x + d[2] - 1 < r[2] && y + d[2] - 1 < r[3]; }; }
function $c38(s, b){ return (x, y) => { let t = s.G.get(x, y); t.build = b; TB.set(t, b.block); }; }
function $c39(b, s){ return () => { cells(b, $c146(s)); b.removeFromProximity(); }; }
function $c40(g){ return p => { if(p.b.power != null){ p.b.power.init = false; g.add(p.b); } }; }
function $f41(k){ return (LAY[k] !== undefined); }
function $c42(w){ return k => { let c = LAY[k]; w.writeInt(+k); w.writeInt(c.length); for(let i = 0; i < c.length; i++){ w.writeShort(c[i][0]); w.writeShort(c[i][1]); } }; }
function $f43(p){ return ([p.b.tile.x, p.b.tile.y]); }
function $f44(b){ return (eyes(b.block)); }
function $c45(ox, oy){ return b => [b, b.tile.x - ox, b.tile.y - oy, linkOf(b)]; }
function $c46(y){ return b => { if(isHome(b)) uproot(b, y.parts); }; }
function $f47(a, b){ return (isHome(b[0]) - isHome(a[0])); }
function $f48(q){ let b = q[0], e = wt.E()[b.pos()]; q[4] = e; b.pickedUp(); b.tile.remove(); b.afterPickedUp(); }
function $c49(c, s){ return q => { q[0].team = c.team; s.P.push({b: q[0], wall: q[4] ? q[4].w : null}); seat(s, q[0], q[1], q[2]); }; }
function $f50(b){ if(isHome(b)) $Vars.state.teams.registerCore(b); }
function $c51(at){ return () => at.forEach($f147); }
function $f52(p){ let b = p.b, o = b.block.offset; p.x = b.tile.x * 8 + o; p.y = b.tile.y * 8 + o; p.h = b.block.size * 4; p.k = kindOf(b.block); if(p.wk === undefined) p.wk = {r: 0, t: 0}; if(p.ts === undefined) p.ts = b.totalShots === undefined ? 0 : b.totalShots; p.out = outside(b.block); p.tur = isTurret(b.block); p.ext = p.ext || 0; p.pay = b.payload !== undefined && b.payVector !== undefined; }
function $c53(s){ return () => s.P.forEach($f148); }
function $f54(p){ return (p.k == "core"); }
function $c55(s){ return p => { if(p.k) s.n[p.k] = (s.n[p.k] || 0) + 1; }; }
function $f56(p){ return (p.k == "controller"); }
function $f57(p){ return (digs(p.b.block)); }
function $c58(s, hk){ return p => { let o = within(s, $c149(p)); if(o != null) hk[o.id] = true; }; }
function $f59(p){ if(p.k == "engine") run_[p.b.id] = true; }
function $f60(a, b){ return (rank(a) - rank(b)); }
function $f61(p){ return (p.out || p.b.block.update || p.k == "piston" || isHome(p.b)); }
function $f62(p){ return (p.pay); }
function $c63(s, G){ return p => { let b = p.b, n = b.block.size, o = $Math.floor((n - 1) / 2), x0 = b.tile.x - o, y0 = b.tile.y - o, t = topOf(s, p), lo = rolling(p); p.open = FACE.map($c150(n, G, x0, y0, lo, s, t)); }; }
function $c64(at, u, s){ return (b, i) => { if(at[i] == null) return; b.team = u.team; seat(s, b, at[i][0], at[i][1]); s.P.push({b: b, wall: null}); }; }
function $c65(s){ return p => { if(!isHome(p.b)) return; let c = p.b.tile, n = p.b.block.size, o = $Math.floor((n - 1) / 2); s.P.forEach($c151(c, o, n)); }; }
function $c66(s){ return p => s.u.payloads.add(new BuildPayload(p.b)); }
function $c67(X, a, b, Y, c, e, d){ return p => { let q = p.b; q.x = X + a * p.x + b * p.y; q.y = Y + c * p.x + e * p.y; if(p.tur && d != 0) q.rotation += d; }; }
function $c68(p, s, q){ return h => h != p && s.P.indexOf(h) >= 0 && q.indexOf(h) < 0; }
function $c69(b){ return () => b.proximity.each(cons($c152(b))); }
function $c70(p, n, q){ return k => { if($Math.max($Math.abs(k.x - p.x) - k.h, $Math.abs(k.y - p.y) - k.h) < 6 + 4 * n){ k.b.health -= 45 * n * n; if(k.b.health <= 0) q.push(k); } }; }
function $f71(p){ return (p.k == "core"); }
function $c72(on, st){ return p => { if(isHome(p.b)){ on[p.b.id] = true; st.push(p.b); } }; }
function $c73(on, st){ return o => { if(!on[o.id]){ on[o.id] = true; st.push(o); } }; }
function $c74(on){ return p => !on[p.b.id]; }
function $c75(s){ return p => { if(isHome(p.b) && s.px && s.px[p.b.id]){ p.b.dead = true; ashore(s, p.b); $Fx.coreExplosion.at(p.b.x, p.b.y, p.b.team.color); Events.fire(new $EventType.CoreChangeEvent(p.b)); } delete run_[p.b.id]; delete CTL[p.b.id]; delete WANT[p.b.id]; }; }
function $c76(s, u){ return k => { if(k[4] != null) phys.kickWorld(s.B, k[0] - u.x, k[1] - u.y, $Angles.trnsx(k[3], k[4]), $Angles.trnsy(k[3], k[4])); }; }
function $c77(s, u, each, dead){ return k => {
            let p = k != null ? nearest(s, k[0], k[1]) : s.P[$Mathf.random(s.P.length - 1)]; p = guard(s, p); if(p == null) return;
            if(k != null && p.k == "tracks" && k[2] != null && $Mathf.chance(0.45)){       // tracks throw it back
                u.health += each; STATS.deflect++; let b = k[2]; $Fx.hitBulletColor.at(k[0], k[1], k[3] + 180, $Pal.accent); $Sounds.shootDuo.at(k[0], k[1], 2, 0.2);
                $t8(b, u, k); return;
            }
            p.b.health -= each; if(p.b.health <= 0 && dead.indexOf(p) < 0) dead.push(p);
        }; }
function $f78(e, b, u){ (HIT[u.id] || (HIT[u.id] = [])).push([b.x, b.y, b.type.hittable && b.type.collides ? b.type : null, b.rotation(), phys.pushOf(b.type)]); }
function $f79(x){ return (true); }
function $c80(B){ return j => { j.on = !j.on; B.still = 0; }; }
function $f81(a){ return (a.on); }
function $c82(on){ return a => { a.on = on; }; }
function $c83(s){ return p => { if(p.k == "piston") punch(s, p); }; }
function $f84(t){ return (t.on > 0); }
function $c85(b){ return q => q.b == b; }
function $c86(s, B, v, u){ return o => { if(o.dead || !o.isGrounded()) return; let p = nearest(s, o.x, o.y); if(p == null || !$Mathf.within(p.b.x, p.b.y, o.x, o.y, p.h * 1.3 + o.hitSize / 2)) return; let ram = p.k == "ram"; o.damage(B.m * v * v * (ram ? 4 : 1)); let k = $Math.min(5, v * 2.2 * $Math.min(1.5, B.m / $Math.max(4, o.hitSize))); v1.set(o.x - u.x, o.y - u.y).setLength(k); o.impulse(v1.x * o.mass(), v1.y * o.mass()); STATS.rams++; phys.kickWorld(B, 0, 0, -B.v[0] * $Math.min(B.m * 0.5, o.hitSize * 0.15), -B.v[1] * $Math.min(B.m * 0.5, o.hitSize * 0.15)); }; }
function $c87(s){ return t => { if(t.k == "thruster" && !s.hook[t.p.ref.b.id]) fire(s, t); }; }
function $c88(s){ return p => { if(p.pay) $t10(s, p); }; }
function $c89(p, bl, b, u, s){ return q => { if($Math.max($Math.abs(q.x - p.x), $Math.abs(q.y - p.y)) > bl.range) return; if(bl instanceof OverdriveProjector) q.b.applyBoost(b.realBoost(), 15); else{ let a = $Math.min(q.b.maxHealth - q.b.health, q.b.maxHealth * bl.healPercent / 100 * 10 / bl.reload); if(a > 0){ q.b.health += a; u.health += a; s.last += a; } } }; }
function $c90(s){ return (x, y, wall) => { let g = s.G.get(x, y), c = false; if(g == null) return false; spot(s, x * 8, y * 8, 0, v1); let t = $Vars.world.tileWorld(v1.x, v1.y), f = t == null ? $Blocks.metalFloor : t.floor(), o = t == null ? $Blocks.air : t.overlay();
        if(g.floor() != f || g.overlay() != o){ TF.set(g, f); TO.set(g, o); c = true; } if(wall && g.build == null){ let b = t == null || t.build != null ? $Blocks.air : t.block(); if(g.block() != b){ TB.set(g, b); c = true; } } return c; }; }
function $c91(copy, s, ch){ return p => { let b = p.b, bl = b.block; if(!digs(bl)) return; let c = false; cells(b, (x, y) => { if(copy(x, y, false)) c = true; });
        if(eyes(bl)){ let d = D4[$Mathf.mod(b.rotation, 4)], n = $Math.min(15, (bl.range || 1) + 1); cells(b, (x, y) => { for(let k = 1; k <= n; k++){ let g = s.G.get(x + d.x * k, y + d.y * k); if(g == null || g.build != null && g.build != b) break; if(g.build == null && copy(x + d.x * k, y + d.y * k, true)) c = true; } }); } if(c) ch.push(b); }; }
function $c92(ch){ return () => ch.forEach($f153); }
function $c93(b){ return () => b.front(); }
function $c94(c){ return () => c.target(); }
function $c95(t){ return q => q.b == t; }
function $c96(b, id, s, I){ return () => { if(!b.dead && V[id] == s) $t15(s, I, b); }; }
function $f97(u){ if(u.type == TYPE && V[u.id] === undefined && !u.dead){ $t16(u); } }
function $c98(c){ return p => p.b == c; }
function $c99(u){ return t => { if(!$Vars.headless && u.isPlayer()) $Vars.ui.hudfrag.showToast(t); }; }
function $c100(k){ return (c, bl) => { for(let i = 0; i < k; i++) c = BuildPlan.pointConfig(bl, c, cons($f154)); return c; }; }
function $c101(s, turnP){ return () => s.P.map($c155(turnP)); }
function $c102(k){ return p => { let b = p.b; delete run_[b.id]; delete WANT[b.id]; b.proximity.clear(); if(b.power != null){ b.power.links.clear(); b.power.graph = new PG(); b.power.init = false; } if(p.k == "controller"){ let S = b.st(); for(let i = 0; i < k; i++){ let x = S.x; S.x = -S.y; S.y = x; } } }; }
function $c103(s){ return p => ashore(s, p.b, true); }
function $f104(q){ let b = q[0].b, hp = b.health; new BuildPayload(b).place(q[1], q[0].tur || !b.block.rotate ? 0 : q[2]); b.health = hp; }
function $c105(lk){ return (q, i) => { if(lk[i] != null) links(q[0].b, lk[i]); if(q[0].wall) $t17(q); }; }
function $c106(k){ return q => q * k; }
function $c107(s){ return () => { $t18(s); }; }
function $c108(s){ return p => { let t = within(s, $c156(p)); if(t != null) Fonts.outline.draw(p.b.st().k.toUpperCase(), t.x, t.y + 4, $Pal.accent, 0.22, false, Align.center); }; }
function $c109(s){ return q => q * s.k; }
function $c110(ox, R){ return (p, q, z) => ox + R[0] * p + R[1] * q + R[2] * z; }
function $c111(oy, R){ return (p, q, z) => oy + R[3] * p + R[4] * q + R[5] * z; }
function $c112(R, list, h1, s, h0, col){ return (f, fi) => { let up = R[6] * f[0] + R[7] * f[1]; if(up < 0.002) return; let wx = R[0] * f[0] + R[1] * f[1], wy = R[3] * f[0] + R[4] * f[1], li = 0.86 + 0.16 * (wy - wx);
        list.forEach($c157(fi, h1, s, h0, li, f, col)); }; }
function $f113(p){ return ($Fill.square(p.x, p.y, p.h + 0.5)); }
function $f114(p){ if(!rolling(p)) $Fill.square(p.x, p.y, p.h); }
function $c115(V_, s, B){ return (f, fi) => V_.forEach($c158(fi, s, f, B)); }
function $f116(){ if(sbuf == null) sbuf = new FrameBuffer(); let w = $Core.graphics.getWidth() >> 1, h = $Core.graphics.getHeight() >> 1; sbuf.resize(w, h); sbuf.begin($Color.clear);
        $t19(); $Draw.trans(ID); $Draw.color(); $Draw.flush(); sbuf.end();
        let c = $Core.camera, r = $Draw.wrap(sbuf.getTexture()); $Draw.color(0, 0, 0, 0.26); $Draw.rect(r, c.position.x, c.position.y, c.width, -c.height); $Draw.color(); $Draw.flush(); }
function $c117(o){ return (q, i) => $Math.abs(q - o[i]) < 12; }
function $c118(B, X, D, cw, M, Y, ch){ return p => { let a = p.x - B.cx, b = p.y - B.cy; return $Math.abs(X + D[0] * a + D[1] * b) < cw + p.h * 2 + M && $Math.abs(Y + D[3] * a + D[4] * b) < ch + p.h * 2 + M; }; }
function $f119(p){ return (!rolling(p)); }
function $c120(s){ return j => { if(j.e <= 0) return; matrix(s, 0); let r = j.r * j.e, p = j.p.ref; for(let q = 0; q < 4; q++){ let x = p.x + (q & 1 ? r : -r), y = p.y + (q & 2 ? r : -r); $Lines.stroke(3, DARK); $Lines.line(p.x, p.y, x, y); $Lines.stroke(1.6, $Pal.lightishGray); $Lines.line(p.x, p.y, x, y); $Draw.color(); $Draw.rect(reg(p.b.block.name + "-foot"), x, y); } }; }
function $c121(s){ return j => { if(j.e < 0.5) return; let p = j.p.ref; for(let q = 0; q < 4; q++){ matrix(s, -j.e * (1 - q / 4)); $Draw.color(q == 0 ? DARK : SIDE); $Fill.square(p.x, p.y, q == 0 ? p.h * 0.7 : p.h * 0.3); } $Draw.color(); }; }
function $c122(s, H){ return p => { let h = topOf(s, p); (H[h] || (H[h] = [])).push(p); }; }
function $f123(a, b){ return (a - b); }
function $c124(s, low){ return () => sides(s, low, 0, 7, DARK); }
function $c125(s){ return p => one(s, p); }
function $c126(s, H, B){ return h => { sides(s, H[h], B.base, h, SIDE); matrix(s, h); H[h].forEach($c159(s)); }; }
function $c127(s, H, B){ return h => sides(s, H[h], B.base, h, SIDE); }
function $f128(p){ return ($Fill.square(p.x, p.y, p.h - 0.4)); }
function $c129(s){ return p => one(s, p); }
function $c130(p){ return q => q.p.ref == p; }
function $c131(p){ return q => q.p.ref == p; }
function $c132(s){ return p => { if(p.k != "rotor") return; matrix(s, s.B.base + 11 + 4.5 * p.b.block.size + 2); $Draw.alpha(0.9); $Draw.rect(reg(p.b.block.name + "-blades"), p.x, p.y, (s.spin || 0) * (1 + 0.6 / p.b.block.size)); $Draw.color(); }; }
function $f133(p){ if(p.out && p.b.block instanceof ForceProjector) $t21(p); }
function $f134(t){ let b = t.build; if(b != null && b.tile == t && kindOf(b.block) != null) track(b); }
function $f135(b){ if(b.isValid()) $Fill.square(b.x, b.y, b.block.size * 4); }
function $f136(){ let u = $Vars.player.unit(); return u != null && !u.dead && u.type == TYPE ? V[u.id] || null : null; }
function $c137(inner, drv){ return s => { inner.clear(); if(s == null) return; inner.label(prov($c160(drv))).size(220, 24).right().row(); inner.defaults().size(150, 46).pad(2).right(); let bt = $c161(inner); if(s.n.thruster) bt("Boost", Icon.right, $f162); if(s.n.rotor) bt("Take off / land", Icon.up, $f163); if(s.n.jack) bt("Ground pistons", Icon.upload, $f164); if(s.n.piston) bt("Side pistons", Icon.play, $f165); if(s.n.anchor) bt("Outriggers", Icon.lock, $f166);
            if($Vars.mobile) s.keys.forEach($c167(s, bt)); inner.button("Set upright", Icon.rotate, Styles.cleart, run($f168)).disabled(boolf($c169(s))); inner.row(); bt("Park", Icon.download, $f170); }; }
function $c138(drv){ return () => $Vars.ui.hudfrag.shown && !$Vars.state.isMenu() && drv() != null; }
function $c139(I, b){ return () => I.config.showConfig(b); }
function $c140(bl, b){ return () => { if(bl.drawCached) b.drawCached(); if(bl.drawDynamic !== false) b.draw(); }; }
function $c141(self, S){ return () => { let o = self.target(); return o == null ? "[lightgray]Tap a block to hook it up" : "[accent]" + S.k.toUpperCase() + "[] works the " + o.block.localizedName; }; }
function $c142(self, S){ return () => { catchKey($c171(self, S)); }; }
function $c143(S){ return q => q.setText(catching != null ? "[accent]Press a key..." : "Key: " + S.k.toUpperCase()); }
function $c144(t){ return () => t.x; }
function $c145(t){ return () => t.y; }
function $c146(s){ return (x, y) => { let t = s.G.get(x, y); t.build = null; TB.set(t, $Blocks.air); }; }
function $f147(q){ return (links(q[0], q[3])); }
function $f148(p){ p.b.updateProximity(); }
function $c149(p){ return () => p.b.target(); }
function $c150(n, G, x0, y0, lo, s, t){ return f => { for(let i = 0; i < n; i++){ let c = G.get(f[0] == 0 ? x0 + i : f[0] > 0 ? x0 + n : x0 - 1, f[1] == 0 ? y0 + i : f[1] > 0 ? y0 + n : y0 - 1), q = c == null ? null : c.build; if(q == null) return true; let qk = kindOf(q.block), ql = qk == "wheel" || qk == "tracks" || qk == "hover" || qk == "pontoon"; if(lo != ql) return true; if(!lo && topOf(s, tops(q)) < t) return true; } return false; }; }
function $c151(c, o, n){ return q => { let b = q.b, m = b.block.size, k = $Math.floor((m - 1) / 2); if(b.linkedCore === undefined || !b.block.coreMerge) return; let gx = $Math.max(c.x - o - (b.tile.x - k + m), b.tile.x - k - (c.x - o + n)), gy = $Math.max(c.y - o - (b.tile.y - k + m), b.tile.y - k - (c.y - o + n)); if(gx <= 0 && gy <= 0 && gx + gy < 0) unlink(b); }; }
function $c152(b){ return o => { if(o.linkedCore == b) unlinkLater.push(o); }; }
function $f153(b){ b.onProximityAdded(); b.onProximityUpdate(); }
function $f154(q){ return (q.set(-q.y, q.x)); }
function $c155(turnP){ return p => { let q = linkOf(p.b); return q == null ? null : turnP(q, p.b.block); }; }
function $c156(p){ return () => p.b.target(); }
function $c157(fi, h1, s, h0, li, f, col){ return p => { if(p.open && !p.open[fi]) return; let t = h1 === undefined ? topOf(s, p) : h1, m = h0 + (t - h0) * 0.28; $Draw.color(SHADE.set(DARK).mul(li)); side(s, p.x, p.y, p.h, p.h, f, h0, m); $Draw.color(SHADE.set(col).mul(li)); side(s, p.x, p.y, p.h, p.h, f, m, t); if(col == SIDE) skin(s, p, f, h0, t, li); }; }
function $c158(fi, s, f, B){ return p => { if(!rolling(p) && (!p.open || p.open[fi])) side(s, p.x, p.y, p.h, p.h, f, B.base, topOf(s, p)); }; }
function $c159(s){ return p => one(s, p); }
function $c160(drv){ return () => { let q = drv(); return q == null || q.g == null ? "" : "Energy " + energyText(q); }; }
function $c161(inner){ return (n, ic, f) => { inner.button(n, ic, Styles.cleart, run(f)); inner.row(); }; }
function $f162(){ press.boost = true; }
function $f163(){ press.fly = true; }
function $f164(){ press.jack = true; }
function $f165(){ press.piston = true; }
function $f166(){ press.anchor = true; }
function $c167(s, bt){ return p => { let o = within(s, $c172(p)); if(o != null) bt(o.block.localizedName, Icon.link, $c173(p, s)); }; }
function $f168(){ press.right = true; }
function $c169(s){ return b => s.B.R[8] > 0.8; }
function $f170(){ press.park = true; }
function $c171(self, S){ return k => self.configure(k + "|" + S.x + "|" + S.y); }
function $c172(p){ return () => p.b.target(); }
function $c173(p, s){ return () => worked(p.b, s); }
})();
