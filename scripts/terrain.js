// v17.0: ground with height. Overlays (they keep the floor, water or anything under them) for one and two levels down and up; natural walls count as
// one level up. Rules: small units can't climb, middle ones one level, big ones two; more than one level down hurts walkers a little; legs and flyers
// don't care; climbing is slow; the gargantuan ones crush whatever they step on. Drawing smaller things in holes and the views are in terrainview.js.
const $Math = Math, $Draw = Draw, $EventType = EventType, $Vars = Vars, $Blocks = Blocks, $Fx = Fx;
(function(){
const vis = require("vis");
const LV = {}, BL = {}, DD = [[1, 0, "e"], [0, 1, "n"], [-1, 0, "w"], [0, -1, "s"]], DG = [[1, 1, "ne", 0, 1], [-1, 1, "nw", 2, 1], [-1, -1, "sw", 2, 3], [1, -1, "se", 0, 3]], stats = {falls: 0, climbs: 0, crushed: 0, stopped: 0};
const SMALL = 9.5, BIG = 22, GIANT = 60, CLIMB = 13; let any = false, LAST = {}, tick = 0, R = {}, listeners = [];
const reg = n => R[n] || (R[n] = Core.atlas.find("synapse-" + n));
[["sunken-ground", "Sunken Ground", -1, "One level down. Lay it over any floor, water too: what stands in it looks smaller. Small units that drop in can't climb out by themselves."],
 ["deep-sunken-ground", "Deep Sunken Ground", -2, "Two levels down. Walkers that drop straight in from normal ground are hurt a little, and only big ones get back up without a step in between."],
 ["raised-ground", "Raised Ground", 1, "One level up, like a low hill. Units climb it slowly; the smallest can't."],
 ["high-raised-ground", "High Raised Ground", 2, "Two levels up. Put Raised Ground around it and it can be climbed in two steps."]].forEach(q => {
    let lv = q[2], tint = (lv < 0 ? "depth-tint" : "hill-tint") + $Math.abs(lv);
    let b = extend(OverlayFloor, q[0], {
        drawBase(t){ if(!view.smooth()){ $Draw.rect(reg(tint), t.worldx(), t.worldy()); let hi = []; for(let i = 0; i < 4; i++){ let o = t.nearby(DD[i][0], DD[i][1]), d = o == null ? 0 : lap(o) - lv; hi[i] = d; if(d > 0 && !(o.block() instanceof StaticWall && lap(o, true) <= lv)) $Draw.rect(reg("cliff-" + DD[i][2] + $Math.min(2, d)), t.worldx(), t.worldy()); else if(d < 0 && lv > 0) $Draw.rect(reg("rim-" + DD[i][2]), t.worldx(), t.worldy()); }
            for(let i = 0; i < 4; i++){ let g = DG[i]; if(hi[g[3]] > 0 || hi[g[4]] > 0) continue; let o = t.nearby(g[0], g[1]), d = o == null ? 0 : lap(o) - lv; if(d > 0) $Draw.rect(reg("cliff-" + g[2] + $Math.min(2, d)), t.worldx(), t.worldy()); } } }
    });
    b.localizedName = q[1]; b.description = q[3]; b.variants = 1; b.needsSurface = false; b.inEditor = true; b.alwaysUnlocked = true; b.speedMultiplier = 1; LV[b.id] = lv; BL[lv] = b;
});
let view = {smooth: () => false};
Events.on($EventType.ContentInitEvent, () => { for(let k in LV) delete LV[k]; for(let l in BL) LV[BL[l].id] = Number(l); });
/** height by overlay only, or with natural walls as one level more */
function lap(t, flat){ let v = LV[t.overlay().id]; if(v === undefined) v = 0; if(!flat && t.build == null && t.block() instanceof StaticWall) v = $Math.max(1, v + 1); return v; }
const level = (x, y) => { let t = $Vars.world.tile(x, y); return t == null ? 0 : lap(t); }, levelAt = (x, y) => level($Math.round(x / 8), $Math.round(y / 8));
/** smooth height in levels: half a tile either side of an edge is a slope */
function height(wx, wy){ let x = wx / 8, y = wy / 8, x0 = $Math.floor(x), y0 = $Math.floor(y), s = $f2, f = s(x - x0), g = s(y - y0), a = flat(x0, y0), b = flat(x0 + 1, y0), c = flat(x0, y0 + 1), d = flat(x0 + 1, y0 + 1); return (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g; }
const flat = (x, y) => { let t = $Vars.world.tile(x, y); return t == null ? 0 : lap(t, true); };
function set(t, lv){ let b = lv == 0 ? $Blocks.air : BL[lv]; if(t.overlay() == b) return; if($Vars.net.active()) t.setOverlayNet(b); else t.setOverlay(b); touch(t); if(lv != 0) any = true; }
function touch(t){ t.recache(); for(let i = 0; i < 4; i++){ let o = t.nearby(DD[i][0], DD[i][1]); if(o != null) o.recache(); } listeners.forEach($c3(t)); }
Events.on($EventType.WorldLoadEvent, () => { any = false; $Vars.world.tiles.eachTile(cons($f4)); LAST = {}; });
// ---------------------------------------------------------------- big walkers go over natural walls. The engine kills what stands in a solid tile, so the
// piece of wall under and just ahead of them turns into walkable high ground that looks exactly the same, and back again once they are off it
const OPEN = {}, wrapped = {}, hill = extend(OverlayFloor, "climbed-wall", {drawBase(t){ let r = OPEN[t.pos()]; if(r) r.w.drawBase(t); }}); hill.inEditor = false; hill.needsSurface = false; hill.localizedName = "Hill";
Events.on($EventType.ContentInitEvent, () => { LV[hill.id] = 1; $Vars.content.units().each(cons($f5)); });
function openWall(t){ OPEN[t.pos()] = {w: t.block(), o: t.overlay(), t: tick}; t.setBlock($Blocks.air); t.setOverlay(hill); t.recache(); }
function shut(k, r){ let t = $Vars.world.tile(Number(k)); delete OPEN[k]; if(t == null) return; if(t.overlay() == hill) t.setOverlay(r.o); if(t.build == null && t.block() == $Blocks.air) t.setBlock(r.w); t.recache(); }
const shutAll = () => { for(let k in OPEN) shut(k, OPEN[k]); };
Events.on($EventType.SaveWriteEvent, shutAll); Events.on($EventType.WorldLoadBeginEvent, () => { for(let k in OPEN) delete OPEN[k]; });
function climb(u){
    let v = u.vel, l = v.len(); if(l < 0.04 || $Vars.net.active()) return; let on = LV[u.tileOn() == null ? 0 : u.tileOn().overlay().id] == 1, dx = v.x / l, dy = v.y / l;
    for(let k = 0; k < 3; k++){ let x = u.x + dx * (k * 5), y = u.y + dy * (k * 5); for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++){ if(k == 0 && !on) continue; let wx = x + i * 5, wy = y + j * 5, t = $Vars.world.tileWorld(wx, wy); if(t == null) continue; let r = OPEN[t.pos()]; if(r){ r.t = tick; continue; } if(t.build == null && t.block() instanceof StaticWall && !t.floor().isDeep() && !t.floor().solid) openWall(t); } } }
let memo = {}, CP = Packages.mindustry.ai.ControlPathfinder, PT = Packages.mindustry.gen.PathTile;
const climbCost = new Packages.mindustry.ai.Pathfinder.PathCost({getCost: (team, t) => { let k = t * 256 + team, v = memo[k]; if(v !== undefined) return v; let base = CP.costGround.getCost(team, t); if(base == -1 && !PT.allDeep(t) && PT.solid(t) && PT.team(t) == 0 && PT.health(t) == 0 && !PT.legSolid(t)) base = 26; return memo[k] = base; }});
const CID = (CP.costTypes.add(climbCost), CP.costTypes.indexOf(climbCost));
// ---------------------------------------------------------------- going up and down
const slow = extend(StatusEffect, "climbing", {}); slow.speedMultiplier = 0.42; slow.show = false; slow.color = Color.clear;

const reach = h => h < SMALL ? 0 : h < BIG ? 1 : 2;
function enter(u, q, lv, x, y){
    let d = lv - q.l, t = u.type, walker = u instanceof Mechc;
    if(d > 0){
        if(d > reach(t.hitSize)){ stats.stopped++; let ox = q.x, oy = q.y; if(levelAt(ox, y) <= q.l){ u.set(ox, y); u.vel.x *= -0.1; }else if(levelAt(x, oy) <= q.l){ u.set(x, oy); u.vel.y *= -0.1; }else{ u.set(ox, oy); u.vel.scl(-0.1); } return false; }
        stats.climbs++; u.apply(slow, 22 + d * 16);
    }else if(d < -1 && walker){ stats.falls++; u.damagePierce($Math.max(4, u.maxHealth * 0.05 * (-d - 1))); $Fx.unitLand.at(u.x, u.y, t.hitSize / 8, Color.gray); Effect.shake(t.hitSize / 14, 4, u.x, u.y); u.apply(slow, 16); }
    return true; }
function crush(u){
    let r = u.type.hitSize * 0.42, tr = $Math.ceil(r / 8), cx = u.tileX(), cy = u.tileY(), n = 0;
    for(let dx = -tr; dx <= tr; dx++) for(let dy = -tr; dy <= tr; dy++){ if(dx * dx + dy * dy > tr * tr) continue; let t = $Vars.world.tile(cx + dx, cy + dy); if(t == null || t.build != null) continue;
        let wall = t.block() instanceof StaticWall && dx * dx + dy * dy <= tr * tr * 0.6; if(wall){ t.setNet($Blocks.air); n++; if($Math.random() < 0.25) $Fx.breakProp.at(t.worldx(), t.worldy(), 1, t.floor().mapColor); listeners.forEach($c6(t)); }
        if(LV[t.overlay().id] === undefined) continue; let l = lap(t, true), edge = false; for(let i = 0; i < 4 && !edge; i++){ let o = t.nearby(DD[i][0], DD[i][1]); edge = o != null && lap(o, true) != l; }
        if(edge){ set(t, 0); n++; if($Math.random() < 0.3) $Fx.unitLandSmall.at(t.worldx(), t.worldy(), 0, t.floor().mapColor); } }
    if(n > 0){ stats.crushed += n; Effect.shake(3, 6, u.x, u.y); } }
Events.run(Trigger.update, () => {
    if(!$Vars.state.isGame() || $Vars.state.isPaused() || $Vars.state.rules.editor) return; tick++; let cl = $Vars.net.client();
    vis.of("terrain", $f7, $c8(cl));
    if(tick % 20 == 0) for(let k in OPEN){ let r = OPEN[k]; if(r.t < tick - 45){ let t = $Vars.world.tile(Number(k)); if(t == null || !Units.anyEntities(t, true)) shut(k, r); else r.t = tick; } }
    if(tick % 600 == 0) for(let k in LAST) if(LAST[k].t < tick - 5) delete LAST[k];
});
// a middle or big unit reaches the drop with its nose first: slow it a little before it falls too
// The game scatters default ores over a map without its own filter list, on top of the height tiles: picking one in the map editor
// gives that map an empty list (ore filters added by hand still work).
Timer.schedule(() => { return $t1(); }, 1, 0.5);

// v17.1: on maps with this rules tag the text of every message block floats above it, readable for any team
Events.on($EventType.WorldLoadEvent, () => { if(!$Vars.headless) Core.app.post(run($f9)); });

module.exports = {level: level, levelAt: levelAt, lap: lap, height: height, set: set, touch: touch, blocks: BL, stats: stats, any: () => any, note: () => { any = true; }, listen: f => listeners.push(f), setView: v => { view = v; }, SMALL: SMALL, BIG: BIG, GIANT: GIANT, CLIMB: CLIMB, crush: crush, wrapped: wrapped, open: OPEN, isWall: t => t.build == null && t.block() instanceof StaticWall};
function $t1(){ try{ return $b1(); }catch(x){} }
function $b1(){
    let e = $Vars.editor; if($Vars.headless || e == null || $Vars.ui.editor == null || !$Vars.ui.editor.isShown()) return;
    let b = e.drawBlock; if(b != null && (b == BL[-2] || b == BL[-1] || b == BL[1] || b == BL[2]) && String(e.tags.get("genfilters", "")) == "") e.tags.put("genfilters", "[]");
}
function $f2(v){ v = $Math.max(0, $Math.min(1, (v - 0.5) * 1.6 + 0.5)); return v; }
function $c3(t){ return f => f(t.x, t.y); }
function $f4(t){ if(!any && t.overlay() instanceof OverlayFloor && LV[t.overlay().id] !== undefined) any = true; }
function $f5(t){ if(t.hitSize < CLIMB || t.flying || t.internal || t.constructor == null || t.hovering || t.naval || t.allowLegStep || t.name.indexOf("vehicle") >= 0) return; let s = t.constructor.get(); if(!(s instanceof Mechc || s instanceof Tankc)) return; wrapped[t.name] = 1; t.pathCost = climbCost; t.pathCostId = CID; }
function $c6(t){ return f => f(t.x, t.y); }
function $f7(t){ return (!(t.flying || t.allowLegStep || t.internal)); }
function $c8(cl){ return u => {
        let t = u.type, h = t.hitSize; if(!any && h < CLIMB) return; if(u.isFlying()){ delete LAST[u.id]; return; }
        if(h >= CLIMB && !cl && (tick + u.id) % 3 == 0 && wrapped[t.name]) climb(u); if(h >= GIANT && !cl && (tick + u.id) % 12 == 0 && u.vel.len2() > 0.0004) crush(u); if(h >= GIANT) return;
        let x = u.x, y = u.y, lv = levelAt(x, y), q = LAST[u.id]; if(q === undefined || q.t < tick - 2 || $Math.abs(q.x - x) + $Math.abs(q.y - y) > 24){ LAST[u.id] = {x: x, y: y, l: lv, t: tick}; return; }
        q.t = tick; if(lv != q.l){ if(!cl && !enter(u, q, lv, x, y)){ q.x = u.x; q.y = u.y; return; } q.l = lv; } q.x = x; q.y = y; }; }
function $f9(){ if(!$Vars.state.rules.tags.containsKey("synapse-signs")) return; $Vars.world.tiles.eachTile(cons($f10)); }
function $f10(t){ let b = t.build; if(b == null || !(b instanceof MessageBlock.MessageBuild) || b.message.length() == 0) return; let l = WorldLabel.create(); l.text = String(b.message); l.fontSize = 1.1; l.z = Layer.playerName + 1; l.set(b.x, b.y - 14); l.add(); }
})();
