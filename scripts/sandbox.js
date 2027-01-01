// v16.1: SANDBOX PANEL (user: change weather, edit the map live, spawn units, move the time of day, damage / delete / create / kill / buff).
// Shown next to the minimap when resources are infinite, on the host only. Tools work with a click or a drag on the map: while a tool is on, a
// see-through sheet under the interface takes the clicks, so nothing is shot, built or selected by accident. Right click or Esc puts it away.
const $Vars = Vars, $Core = Core, $Team = Team, $Groups = Groups, $Trigger = Trigger, $Math = Math, $Fx = Fx, $Pal = Pal, $Blocks = Blocks, $Mathf = Mathf, $Draw = Draw, $Lines = Lines, $Log = Log, $StatusEffects = StatusEffects;
(function(){
const sky = require("sky"), floatc = f => new Floatc({get: f}), SECS = ["Time", "Map", "Units", "Build", "World"];
let P = {sec: 0, tool: null, r: 2, square: false, amount: 100, area: 0, secs: 30, forever: false, count: 1, team: -1, buff: "overdrive", unit: "dagger", brush: null, rot: 0, intensity: 1, wmin: 5, speed: 1, aiOff: false}, open = false, undo = [], stroke = null, last = null, body = null, dirty = false, frozen = null;
const on = () => { let r = $Vars.state.rules; return $Vars.state.isGame() && !$Vars.net.client() && !r.editor && (r.infiniteResources || String(r.modeName) == "sandbox"); }, wheel = p => { if(!p.hasScroll()) return; let h = $Core.scene.getHoverElement(); if(h == null || !h.isDescendantOf(p)) $Core.scene.setScrollFocus(null); };
const T = () => P.team < 0 ? $Vars.player.team() : $Team.get(P.team), status = n => $Vars.content.statusEffect(n), num = (s, d) => { let v = parseFloat(s); return isNaN(v) ? d : v; };
const rules = () => { if($Vars.net.server()) Call.setRules($Vars.state.rules); };
// ---------------------------------------------------------------- v17.6: the unit you control can't be hurt, hit or aimed at
// (user: AI units should not chase the player for reward in the sandbox). A game rule, on by default there, kept in the save as rules.tags
// "synapse-untouchable" = "1" / "0". The game looks units up in one quadtree per team, for aiming and for bullets alike, and fills it anew every tick;
// the teams with players get a tree that leaves the players' units out. The invincible effect covers whatever hurts without looking there.
const TAG = "synapse-untouchable", safe = () => { let v = $Vars.state.rules.tags.get(TAG); return v == null || String(v) == "1"; };
const CORE = "synapse-safecore", safeCore = () => { let v = $Vars.state.rules.tags.get(CORE); return v == null || String(v) == "1"; };      // v18.0: nothing aims at cores in a sandbox
let GH = {}, TREES = {}, coreOff = null, AIMED = {};
function cores(){ let off = $Vars.state.isGame() && on() && !$Vars.state.rules.tags.containsKey("synapse-rogue") && safeCore(); if(off === coreOff) return; coreOff = off; $Vars.content.blocks().each(cons($c6(off))); }
function setSafe(v){ $Vars.state.rules.tags.put(TAG, v ? "1" : "0"); rules(); if(!v) $Groups.player.each(cons($f7)); }
function ghostTree(){ return extend(QuadTree, $Vars.world.getQuadBounds(new Rect()), {insert(u){ if(GH[u.id] !== true) this.super$insert(u); }}); }
function ghosts(){
    let act = $Vars.state.isGame() && !$Vars.net.client() && on() && !$Vars.state.rules.tags.containsKey("synapse-rogue") && safe(), want = {}; GH = {};
    if(act) $Groups.player.each(cons($c8(want)));
    for(let k in want){ let d = want[k].data(); if(TREES[k] === undefined || d.unitTree != TREES[k]) d.unitTree = TREES[k] = ghostTree(); }
    for(let k in TREES) if(want[k] === undefined){ let d = $Team.get(+k).data(); if(d.unitTree == TREES[k]) d.unitTree = null; delete TREES[k]; }
}
Events.run($Trigger.update, () => { $t1(); });
// ---------------------------------------------------------------- what the tools do
const TOOLS = {
    damage: ["Damage", "Hurts the units and buildings you click"], heal: ["Heal", "Fully repairs the units and buildings you click"], kill: ["Kill", "Destroys it, explosions and all"], erase: ["Delete", "Removes it without a trace"], clone: ["Copy", "Makes another one next to it"],
    team: ["Change team", "Moves it to the chosen team"], buff: ["Give effect", "For the time set below"], cure: ["Clear effects", "Takes every effect off"], control: ["Take over", "You become the unit you click"], spawn: ["Spawn", ""], brush: ["Paint", ""], boom: ["Explosion", "With the damage and area below"], move: ["Bring units", "Your selected units appear here"], drag: ["Drag", "Hold a unit and pull it anywhere. Selected units come along"], port: ["Teleport me", "You appear where you click. Alt + click works at any time"]};
function units(x, y, f){ let l = []; if(P.area > 0) $Groups.unit.each(cons($c9(x, y, l))); else{ let b = null, bd = 1e9; $Groups.unit.each(cons(u => { let d = u.dst(x, y); if(d < $Math.max(8, u.hitSize * 0.6) && d < bd){ bd = d; b = u; } })); if(b != null) l.push(b); } l.forEach(f); return l.length; }
function builds(x, y, f){ let l = [], seen = {}; if(P.area > 0) eachTile(x, y, P.area, false, $c10(seen, l)); else{ let b = $Vars.world.buildWorld(x, y); if(b != null) l.push(b); } l.forEach(f); return l.length; }
function eachTile(x, y, r, sq, f){ let cx = $Math.round(x / 8), cy = $Math.round(y / 8), n = $Math.floor(r); for(let i = -n; i <= n; i++) for(let j = -n; j <= n; j++){ if(!sq && i * i + j * j > r * r + 0.5) continue; let t = $Vars.world.tile(cx + i, cy + j); if(t != null) f(t); } }
function hurtU(u){ if(P.amount >= u.health + u.shield && P.amount > 0) u.kill(); else u.damagePierce(P.amount); }
const effect = u => { let s = status(P.buff); if(s != null) u.apply(s, P.forever ? 1e9 : P.secs * 60); };
/** one unit or building, for a click, the selected units or yourself */
const ON_U = {damage: hurtU, heal: u => { u.health = u.maxHealth; u.dead = false; $Fx.heal.at(u); }, kill: u => u.kill(), erase: u => { $Fx.breakBlock.at(u.x, u.y, u.hitSize / 8); u.remove(); }, clone: u => { let c = u.type.spawn(u.team, u.x + u.hitSize + 4, u.y); c.rotation = u.rotation; c.health = u.health; }, team: u => { u.team = T(); u.resetController(); }, buff: effect, cure: u => u.clearStatuses(), control: u => { u.team = $Vars.player.team(); $Vars.player.unit(u); }};
const ON_B = {damage: b => b.damage(P.amount), heal: b => { b.health = b.maxHealth; b.healFract(1); $Fx.healBlockFull.at(b.x, b.y, b.block.size, $Pal.heal, b.block); }, kill: b => b.kill(), erase: b => { keep(b.tile); b.tile.setNet($Blocks.air); }, team: b => b.changeTeam(T()), buff: b => { let t = P.forever ? 1e9 : P.secs * 60, s = status(P.buff); if(s != null) b.applyBoost($Math.max(0.05, s.speedMultiplier * s.reloadMultiplier), t); }, cure: b => { b.timeScale = 1; b.enabled = true; },
    clone: b => { let n = b.block.size, t = $Vars.world.tile(b.tile.x + n, b.tile.y); if(t != null && Build.validPlaceIgnoreUnits(b.block, b.team, t.x, t.y, b.rotation, false, false)){ keep(t); t.setNet(b.block, b.team, b.rotation); let c = b.config(); if(c != null) t.build.configured(null, c); } }};
function use(x, y, first){
    let k = P.tool; if(k == "brush"){ paint(x, y); return; } if(!first) return;
    if(k == "spawn"){ spawn(P.unit, x, y, P.count); return; }
    if(k == "boom"){ let r = $Math.max(2, P.area) * 8; Damage.damage(x, y, r, P.amount); $Fx.dynamicExplosion.at(x, y, $Math.min(20, r / 12)); Sounds.explosion.at(x, y); return; }
    if(k == "move"){ let l = $Vars.control.input.selectedUnits, n = l.size; l.each(cons($c11(x, n, y))); if(n == 0){ let u = $Vars.player.unit(); if(u != null) u.set(x, y); } return; }
    if(k == "drag"){ grab(x, y); return; }
    if(k == "port"){ port(x, y); return; }
    let n = 0, both = k == "damage" || k == "heal";      // v23.2: these two work on units and buildings alike, whichever menu they were picked in
    if((P.sec != 3 || both) && ON_U[k]) n = units(x, y, ON_U[k]); if((P.sec != 2 || both && (P.area > 0 || n == 0)) && ON_B[k]) builds(x, y, ON_B[k]); }
// v18.1: units held by the mouse. Whoever is held stands still where the pointer is, until it is let go
let HELD = [];
function grab(x, y){ let b = null, bd = 1e9; $Groups.unit.each(cons(u => { let d = u.dst(x, y); if(d < $Math.max(10, u.hitSize * 0.6) && d < bd){ bd = d; b = u; } })); HELD = []; if(b == null) return; let sel = $Vars.control.input.selectedUnits, all = P.area > 0 ? [] : [b]; if(sel.contains(b)){ all = []; sel.each(cons(u => { if(!u.dead) all.push(u); })); }; if(P.area > 0) units(x, y, u => all.push(u)); if(all.indexOf(b) < 0) all.push(b); HELD = all.map($c12(x, y)); }
function carry(){ if(HELD.length == 0) return; if(stroke == null || P.tool != "drag"){ HELD = []; return; } let m = $Core.input.mouseWorld(), W = $Vars.world.unitWidth(), H = $Vars.world.unitHeight(); HELD = HELD.filter($f13); HELD.forEach($c14(m, W, H)); }
Events.run($Trigger.afterGameUpdate, () => { $t2(); });
function port(x, y){ let u = $Vars.player.unit(); if(u == null || u.dead) return; $Fx.teleport.at(u.x, u.y, 0, $Pal.accent); u.set(x, y); u.vel.setZero(); u.lastX = x; u.lastY = y; $Core.camera.position.set(x, y); $Fx.teleport.at(x, y, 0, $Pal.accent); }
/** play for another team, with the unit you are in */
function join(tm){ let u = $Vars.player.unit(); $Vars.player.team(tm); if(u != null && !u.dead){ u.team = tm; $Vars.player.unit(u); } $Vars.control.input.selectedUnits.clear(); if(tm.core() == null) $Vars.ui.hudfrag.showToast("This team has no core: you can't respawn"); }
/** become a new unit of this type, where you are */
function morph(name){ let t = $Vars.content.unit(name), p = $Vars.player, old = p.unit(); if(t == null) return null; let c = $Core.camera.position, has = old != null && !old.dead && old.isAdded(), x = has ? old.x : c.x, y = has ? old.y : c.y, u = t.spawn(p.team(), x, y); if(has) u.rotation = old.rotation; $Fx.spawn.at(x, y); p.unit(u); if(has && old != u) old.remove(); if(P.spawnBuff) effect(u); return u; }
function spawn(name, x, y, n){ let t = $Vars.content.unit(name); if(t == null) return; for(let i = 0; i < n; i++){ let a = i * 2.4, d = n == 1 ? 0 : t.hitSize * 0.6 * $Math.sqrt(i), u = t.spawn(T(), x + $Math.cos(a) * d, y + $Math.sin(a) * d); $Fx.spawn.at(u.x, u.y); if(P.spawnBuff) effect(u); } }
/** remember a tile for Undo */
function keep(t){ require("ground").own(t); if(stroke == null || t == null) return; let k = t.pos(); if(stroke.seen[k]) return; stroke.seen[k] = true; let b = t.build, own = b == null || b.tile == t; stroke.l.push([t.x, t.y, t.floor(), t.overlay(), own ? t.block() : null, b == null ? null : b.team, b == null ? 0 : b.rotation, b == null || !own ? null : b.config()]); }
function begin(){ stroke = {l: [], seen: {}}; } function end(){ if(stroke != null && stroke.l.length > 0){ undo.push(stroke.l); if(undo.length > 30) undo.shift(); } stroke = null; }
function undoIt(){ let l = undo.pop(); if(l == null) return; l.forEach($f15); l.forEach($f16); }
function paint(x, y){
    let b = P.brush; if(b == null) return; if(typeof b == "string"){ eachTile(x, y, P.r, P.square, $c17(b)); return; }
    if(b.isFloor()){ eachTile(x, y, P.r, P.square, $c18(b)); return; }
    let put = $c19(b);
    if(b.size > 1){ let t = $Vars.world.tileWorld(x - b.offset, y - b.offset); if(t != null) put(t); }else eachTile(x, y, P.r, P.square, put); }
function line(x, y, first){ if(P.tool != "brush" || first || last == null){ use(x, y, first); last = [x, y]; return; } let d = $Mathf.dst(last[0], last[1], x, y), n = $Math.max(1, $Math.ceil(d / 8)); for(let i = 1; i <= n; i++) use(last[0] + (x - last[0]) * i / n, last[1] + (y - last[1]) * i / n, false); last = [x, y]; }
const mine = f => { let u = $Vars.player.unit(); if(u != null && !u.dead) f(u); }, chosen = f => $Vars.control.input.selectedUnits.copy().each(cons(f));
// ---------------------------------------------------------------- the panel
function pick(title, all, cb){
    let d = new BaseDialog(title), q = "", grid = new Table(); d.addCloseButton(); let fill = () => { grid.clear(); let n = 0, per = $Math.max(4, $Math.floor($Core.graphics.getWidth() / Scl.scl(62)) - 1); all.forEach(c => { if(q != "" && String(c.localizedName).toLowerCase().indexOf(q) < 0 && String(c.name).indexOf(q) < 0) return; grid.button(new TextureRegionDrawable(c.uiIcon), Styles.flati, 40, run($c20(cb, c, d))).size(54).tooltip(c.localizedName); if(++n % per == 0) grid.row(); }); };
    d.cont.field("", cons(s => { q = String(s).toLowerCase(); fill(); })).width(300).get().setMessageText("Search"); d.cont.row(); d.cont.pane(grid).grow(); fill(); d.show(); }
const icon = c => new TextureRegionDrawable(c.uiIcon), listed = (seq, ok) => { let l = []; seq.each(cons($c21(ok, l))); return l; };
function row(t, f){ t.table(cons($c22(f))).left().growX().padTop(2).row(); }
function bt(r, n, f, w){ r.button(n, Styles.flatt, run($c23(f))).size(w || 104, 38).pad(1); }
function tg(r, n, is, f, w){ r.button(n, Styles.flatTogglet, run($c24(f))).size(w || 104, 38).pad(1).checked(boolf($c25(is))); }
function head(t, s){ t.add("[accent]" + s).left().padTop(7).row(); }
function field(r, n, get, set, w){ r.add(n).padRight(4); r.field("" + get(), cons($c26(set, get))).width(w || 80).padRight(8); }
function slide(t, n, a, b, st, get, set){ row(t, $c27(n, get, a, b, st, set)); }
function tool(r, k, w){ tg(r, TOOLS[k][0], $c28(k), $c29(k), w); }
function teams(t){ row(t, $f30); }
function buffs(t){ head(t, "Effect"); row(t, $f31); row(t, $f32); }
const UTOOLS = ["damage", "heal", "kill", "erase", "clone", "team", "buff", "cure", "control", "drag", "move", "port"], BTOOLS = ["damage", "heal", "kill", "erase", "clone", "team", "buff", "cure", "boom"];
function hits(t){ row(t, $f33); slide(t, $f34, 0, 40, 1, $f35, $f36); }
const DRAW = [
    t => { // time and weather
        let c = sky.clock(); head(t, "Time of day"); row(t, $f37);
        slide(t, $f38, 0, 23.9, 0.1, $f39, $f40);
        row(t, $f41); slide(t, $f42, 1, 60, 1, $f43, $f44);
        head(t, "Weather"); slide(t, $f45, 0.1, 3, 0.1, $f46, $f47); slide(t, $f48, 1, 61, 1, $f49, $f50);
        let n = 0; t.table(cons(r => { $Vars.content.weathers().each(cons(w => { if(w.hidden) return; r.button(w.localizedName, Styles.flatTogglet, run($c51(w))).size(158, 40).pad(1).checked(boolf($c52(w))); if(++n % 2 == 0) r.row(); })); })).left().row(); row(t, $f53); },
    t => { // map
        head(t, "Paint with"); row(t, $c54(t));
        slide(t, $f55, 0, 20, 1, $f56, $f57); row(t, $f58); row(t, $f59); head(t, "Team for buildings"); teams(t); },
    t => { // units: making them, and every tool that works on them
        let say = $c60(t), l = UTOOLS;
        head(t, "Unit"); row(t, $f61);
        row(t, $f62); row(t, $f63);
        slide(t, $f64, 1, 50, 1, $f65, $f66); head(t, "Team"); teams(t); row(t, $f67);
        head(t, "Click on a unit"); for(let i = 0; i < l.length; i += 3) row(t, $c68(l, i)); say(l); hits(t); row(t, $f69); buffs(t);
        head(t, "You"); row(t, $f70); row(t, $f71);
        head(t, "All of that team"); row(t, $f72); },
    t => { // buildings
        let l = BTOOLS; head(t, "Click on a building"); for(let i = 0; i < l.length; i += 3) row(t, $c73(l, i));
        t.label(prov($c74(l))).left().row(); hits(t); head(t, "Team"); teams(t); buffs(t); },
    t => { // world
        let R = $Vars.state.rules, sw = [["Waves", "waves"], ["Wave timer", "waveTimer"], ["Fires", "fire"], ["Reactors explode", "reactorExplosions"], ["Explosions hurt", "damageExplosions"], ["Fog of war", "fog"], ["Units need ammo", "unitAmmo"], ["Ghost blocks", "ghostBlocks"], ["No unit limit", "disableUnitCap"], ["Schematics", "schematicsAllowed"]];
        slide(t, $f75, 0.1, 4, 0.1, $f76, $f77); row(t, $f78);
        head(t, "Waves"); row(t, $f79); row(t, $f80);
        head(t, "Core"); row(t, $f81);
        head(t, "Rules"); row(t, $f82); row(t, $f83); for(let i = 0; i < sw.length; i += 2) row(t, $c84(sw, i));
        [["Unit damage", "unitDamageMultiplier"], ["Unit health", "unitHealthMultiplier"], ["Block health", "blockHealthMultiplier"], ["Block damage", "blockDamageMultiplier"], ["Build speed", "buildSpeedMultiplier"], ["Unit factories", "unitBuildSpeedMultiplier"], ["Solar power", "solarMultiplier"]].forEach($c85(t)); }
];
let paced = false; function pace(){ if(P.speed == 1 && !paced) return; paced = true; Time.setDeltaProvider(floatp($f86)); }
function thaw(){ $Groups.unit.each(cons($f87)); }
function fill(){ if(body == null) return; body.clear(); body.top().left(); body.table(cons($f88)).row(); body.pane(cons($f89)).width(346).maxHeight($Math.max(150, $Core.graphics.getHeight() / Scl.scl(1) - ($Vars.mobile ? 110 : 190))).scrollX(false).left().update(cons(wheel)); }
Events.on(EventType.ClientLoadEvent, () => {
    if($Vars.headless) return; let hot = extend(Element, {}); hot.setFillParent(true); hot.touchable = Touchable.enabled; hot.visibility = boolp($f90);
    let pan = false, at = $f91;
    hot.addListener(extend(InputListener, {touchDown(e, x, y, p, b){ if(b == KeyCode.mouseRight){ P.tool = null; return true; } if(p != 0){ if($Vars.mobile && stroke != null){ end(); last = null; pan = true; } return $Vars.mobile; } if(b == KeyCode.mouseMiddle) return false; pan = false; let m = at(); begin(); $t4(m); return true; }, touchDragged(e, x, y, p){ if(pan){ if(p == 0){ let s = $Vars.renderer.getDisplayScale(); $Core.camera.position.sub($Core.input.deltaX() / s, $Core.input.deltaY() / s); } return; } if(stroke == null || p != 0) return; let m = at(); $t5(m); }, touchUp(e, x, y, p, b){ if(p != 0) return; pan = false; end(); last = null; }}));
    $Vars.ui.hudGroup.addChildAt(0, hot);
    // v23.3: the button moves below the core's item bar where the two would overlap (any window narrower than about 1500)
    let low = 0, side = $f92;
    let clear = $c93(side);
    let place = (t, r, m) => { low = clear(); let k = low + "," + r; if(t.name != k){ t.name = k; t.marginRight(r); t.marginTop(m + low); t.invalidate(); } };
    $Vars.ui.hudGroup.fill(cons($c94(place, side)));
    $Vars.ui.hudGroup.fill(cons($c95(place)));
});
function show(v){ open = v; if(!v){ P.tool = null; if(body != null) body.clear(); } else dirty = true; }
Events.run($Trigger.update, () => {
    if($Vars.headless) return; if(!on()){ if(open) show(false); P.tool = null; if(P.speed != 1){ P.speed = 1; } return; }
    if(!$Core.scene.hasField() && !$Core.scene.hasDialog()){ if($Core.input.keyTap(KeyCode.semicolon)) show(!open); if(P.tool != null && $Core.input.keyTap(KeyCode.escape)) P.tool = null; }
    if(!$Vars.mobile && $Core.input.keyDown(KeyCode.altLeft) && $Core.input.keyTap(KeyCode.mouseLeft) && !$Core.scene.hasMouse()){ let m = $Core.input.mouseWorld(); port(m.x, m.y); }
    if(P.aiOff && $Vars.state.isPlaying()) $Groups.unit.each(cons($f96));
});
Events.on(EventType.WorldLoadEvent, () => { $Core.app.post(run($f97));       // v18.0: both rules are on whenever a sandbox starts
    undo = []; stroke = null; P.tool = null; P.aiOff = false; TREES = {}; GH = {}; P.speed = 1; });
// what the tool will hit
Events.run($Trigger.draw, () => {
    if($Vars.headless || P.tool == null || !on() || !open) return; let m = $Core.input.mouseWorld(), x = m.x, y = m.y, k = P.tool; $Draw.z(Layer.overlayUI); $Lines.stroke(1.4, $Pal.accent);
    if(k == "brush"){ let b = P.brush, tx = $Math.round(x / 8) * 8, ty = $Math.round(y / 8) * 8; if(b == null){} else if(typeof b != "string" && b.size > 1){ let t = $Vars.world.tileWorld(x - b.offset, y - b.offset); if(t != null){ $Draw.alpha(0.6); $Draw.color(); $Draw.alpha(0.6); $Draw.rect(b.fullIcon, t.worldx() + b.offset, t.worldy() + b.offset, b.rotate ? P.rot * 90 : 0); $Lines.stroke(1.4, T().color); $Lines.square(t.worldx() + b.offset, t.worldy() + b.offset, b.size * 4); } }else{ let r = $Math.floor(P.r) * 8 + 4; if(P.square) $Lines.square(tx, ty, r); else $Lines.circle(tx, ty, r); } }
    else if(k == "spawn"){ let u = $Vars.content.unit(P.unit); $Draw.color(); $Draw.alpha(0.55); $Draw.rect(u.fullIcon, x, y); $Lines.stroke(1.4, T().color); $Lines.circle(x, y, u.hitSize * 0.6 * $Math.max(1, $Math.sqrt(P.count))); }
    else if(P.area > 0 || k == "boom") $Lines.circle(x, y, $Math.max(k == "boom" ? 2 : 0, P.area) * 8); else{ if(P.sec != 3) units(x, y, $f98); let b = P.sec == 2 && k != "damage" && k != "heal" ? null : $Vars.world.buildWorld(x, y); if(b != null) $Lines.square(b.x, b.y, b.block.size * 4 + 1); else $Lines.circle(x, y, 3); }
    $Draw.reset();
});
{ let c = require("corner").box; c.open = () => open && on(); c.shown = () => on(); }      // v23.2.2
module.exports = {ghost: u => GH[u.id] === true, safeCore: () => coreOff === true, P: P, morph: morph, on: on, show: show, use: use, begin: begin, end: end, undo: undoIt, spawn: spawn, paint: paint, U: ON_U, B: ON_B, fill: fill, secs: SECS, body: () => body, speed: pace, port: port, join: join};
function $t1(){ try{ $b1(); }catch(e){ if(!GH.err){ $Log.err("[Synapse] untouchable: " + e); } GH.err = true; } }
function $b1(){ ghosts(); cores(); }
function $t2(){ try{ $b2(); }catch(e){ HELD = []; $Log.err("[Synapse] drag: " + e); } }
function $b2(){ carry(); }
function $t3(t){ try{ $b3(t); }catch(e){ $Log.err("[Synapse] sandbox panel: " + e + " " + e.stack); } }
function $b3(t){ DRAW[P.sec](t); }
function $t4(m){ try{ $b4(m); }catch(q){ $Log.err("[Synapse] sandbox tool: " + q); } }
function $b4(m){ line(m[0], m[1], true); }
function $t5(m){ try{ $b5(m); }catch(q){ $Log.err("[Synapse] sandbox tool: " + q); } }
function $b5(m){ line(m[0], m[1], false); }
function $c6(off){ return b => { if(!(b instanceof CoreBlock)) return; if(AIMED[b.id] === undefined) AIMED[b.id] = b.targetable; b.targetable = off ? false : AIMED[b.id]; }; }
function $f7(p){ let u = p.unit(); if(u != null) u.unapply($StatusEffects.invincible); }
function $c8(want){ return p => { let u = p.unit(); if(u == null || p.dead() || !u.isAdded()) return; GH[u.id] = true; want[p.team().id] = p.team(); u.apply($StatusEffects.invincible, 30); }; }
function $c9(x, y, l){ return u => { if(u.within(x, y, P.area * 8 + u.hitSize / 2)) l.push(u); }; }
function $c10(seen, l){ return t => { let b = t.build; if(b != null && !seen[b.id]){ seen[b.id] = true; l.push(b); } }; }
function $c11(x, n, y){ return u => { u.set(x + $Mathf.range(4 * $Math.sqrt(n)), y + $Mathf.range(4 * $Math.sqrt(n))); u.vel.setZero(); }; }
function $c12(x, y){ return u => ({u: u, dx: u.x - x, dy: u.y - y}); }
function $f13(h){ return (!h.u.dead && h.u.isAdded()); }
function $c14(m, W, H){ return h => { let u = h.u, x = $Mathf.clamp(m.x + h.dx, 0, W), y = $Mathf.clamp(m.y + h.dy, 0, H); u.vel.setZero(); u.set(x, y); u.lastX = x; u.lastY = y; }; }
function $f15(q){ let t = $Vars.world.tile(q[0], q[1]); require("ground").own(t); if(t.block() != $Blocks.air && (t.build == null || t.build.tile == t)) t.setNet($Blocks.air); }
function $f16(q){ let t = $Vars.world.tile(q[0], q[1]); t.setFloorNet(q[2], q[3]); if(q[4] != null && q[4] != $Blocks.air){ if(q[5] != null){ t.setNet(q[4], q[5], q[6]); if(q[7] != null && t.build != null) t.build.configured(null, q[7]); }else t.setNet(q[4]); } }
function $c17(b){ return t => { if(b == "ore"){ if(t.overlay() != $Blocks.air){ keep(t); t.setOverlayNet($Blocks.air); } }else if(t.block() != $Blocks.air){ let q = t.build != null ? t.build.tile : t; if(q.block() == $Blocks.air) return; keep(q); q.setNet($Blocks.air); } }; }
function $c18(b){ return t => { if(b.isOverlay() && !(b instanceof Prop)){ if(t.overlay() != b && !t.floor().isLiquid){ keep(t); if(require("terrain").lap(t, true) != 0 || /ground/.test(b.name)){ require("terrain").set(t, 0); } t.setOverlayNet(b); if(/(sunken|raised)-ground/.test(b.name)){ require("terrain").note(); require("terrain").touch(t); } } }else if(t.floor() != b){ keep(t); t.setFloorNet(b, t.overlay()); } }; }
function $c19(b){ return t => { if(b.isStatic() || b instanceof Prop || !b.hasBuilding()){ if(t.block() == b || t.build != null) return; keep(t); t.setNet(b); }else if(Build.validPlaceIgnoreUnits(b, T(), t.x, t.y, P.rot, false, false) || b instanceof CoreBlock && t.build == null){ keep(t); t.setNet(b, T(), P.rot); } }; }
function $c20(cb, c, d){ return () => { cb(c); d.hide(); dirty = true; }; }
function $c21(ok, l){ return c => { if(c.uiIcon != null && c.uiIcon.found() && ok(c)) l.push(c); }; }
function $c22(f){ return r => { r.left(); f(r); }; }
function $c23(f){ return () => { f(); dirty = true; }; }
function $c24(f){ return () => { f(); }; }
function $c25(is){ return b => is(); }
function $c26(set, get){ return s => set(num(s, get())); }
function $c27(n, get, a, b, st, set){ return r => { r.label(prov($c99(n, get))).width(176).left(); r.slider(a, b, st, get(), floatc($c100(set))).width(144); }; }
function $c28(k){ return () => P.tool == k; }
function $c29(k){ return () => { P.tool = P.tool == k ? null : k; }; }
function $f30(r){ let own = $Vars.player.team(); let l = [own]; for(let i = 0; i < $Team.baseTeams.length; i++) if($Team.baseTeams[i] != own) l.push($Team.baseTeams[i]); l.forEach($c101(r, own)); r.label(prov($f102)).padLeft(6); }
function $f31(r){ let s = status(P.buff); r.button(s.localizedName, icon(s), Styles.flatt, 28, run($f103)).size(200, 40); }
function $f32(r){ field(r, "Seconds", $f104, $f105); tg(r, "For good", $f106, $f107); }
function $f33(r){ return (field(r, "Damage", $f108, $f109, 110)); }
function $f34(v){ return (v == 0 ? "Just the one" : "Area " + v + " blocks"); }
function $f35(){ return (P.area); }
function $f36(v){ P.area = v; }
function $f37(r){ tg(r, "Day and night", $f110, $f111, 158); tg(r, "Time moves", $f112, $f113, 158); }
function $f38(v){ let h = sky.clock().h, m = $Math.floor(h % 1 * 60); return "Clock " + $Math.floor(h) + ":" + (m < 10 ? "0" : "") + m; }
function $f39(){ return (sky.clock().h); }
function $f40(v){ return (sky.set({h: v, on: true})); }
function $f41(r){ return ([["Dawn", 6.3], ["Noon", 12], ["Dusk", 17.8], ["Night", 0]].forEach($c114(r))); }
function $f42(v){ return ("A day lasts " + v + " min"); }
function $f43(){ return (sky.clock().min); }
function $f44(v){ return (sky.set({min: v})); }
function $f45(v){ return ("Strength " + $Math.round(v * 100) + "%"); }
function $f46(){ return (P.intensity); }
function $f47(v){ P.intensity = v; $Groups.weather.each(cons($c115(v))); }
function $f48(v){ return (v > 60 ? "Lasts for good" : "Lasts " + v + " min"); }
function $f49(){ return (P.wmin); }
function $f50(v){ P.wmin = v; }
function $c51(w){ return () => { if(w.isActive()) w.remove(); else{ let s = w.create(P.intensity, P.wmin > 60 ? 1e9 : P.wmin * 3600); s.intensity = P.intensity; s.opacity = 0; } }; }
function $c52(w){ return b => w.isActive(); }
function $f53(r){ return (bt(r, "Clear the sky", $f116, 158)); }
function $c54(t){ return r => { let b = P.brush, set = $f117, F = $Vars.content.blocks(); if(b != null && typeof b != "string") r.image(b.uiIcon).size(36).padRight(6); r.label(prov($f118)).left(); t.row();
            row(t, $c119(F, set));
            row(t, $c120(F, set)); }; }
function $f55(v){ return ("Brush size " + ($Math.floor(v) * 2 + 1)); }
function $f56(){ return (P.r); }
function $f57(v){ P.r = v; }
function $f58(r){ tg(r, "Square", $f121, $f122); bt(r, "Turn", $f123); bt(r, "Undo", undoIt); }
function $f59(r){ return (tool(r, "brush", 158)); }
function $c60(t){ return ks => t.label(prov($c124(ks))).left().row(); }
function $f61(r){ let u = $Vars.content.unit(P.unit); r.button(u.localizedName, icon(u), Styles.flatt, 32, run($f125)).size(320, 44); }
function $f62(r){ tool(r, "spawn", 158); bt(r, "Transform", $f126, 158); }
function $f63(r){ return (tg(r, "With the effect", $f127, $f128, 158)); }
function $f64(v){ return ("How many: " + v); }
function $f65(){ return (P.count); }
function $f66(v){ P.count = v; }
function $f67(r){ bt(r, "Join this team", $f129, 158); r.label(prov($f130)).padLeft(6); }
function $c68(l, i){ return r => l.slice(i, i + 3).forEach($c131(r)); }
function $f69(r){ r.add("Selected units: ").left(); bt(r, "Do it", $f132, 78); }
function $f70(r){ bt(r, "Kill me", $f133); bt(r, "Heal me", $f134); bt(r, "Effect on me", $f135); }
function $f71(r){ return (tg(r, "Untouchable (no one can hurt or target you)", safe, $f136, 320)); }
function $f72(r){ let all = $f137; bt(r, "Kill", $c138(all)); bt(r, "Heal", $c139(all)); bt(r, "Give effect", $c140(all)); }
function $c73(l, i){ return r => l.slice(i, i + 3).forEach($c141(r)); }
function $c74(l){ return () => "[lightgray]" + (P.tool && l.indexOf(P.tool) >= 0 ? TOOLS[P.tool][1] : "Pick a tool, then click"); }
function $f75(v){ return ("Game speed " + $Math.round(v * 100) + "%"); }
function $f76(){ return (P.speed); }
function $f77(v){ P.speed = v; pace(); }
function $f78(r){ bt(r, "Normal speed", $f142, 158); tg(r, "Freeze other teams", $f143, $f144, 158); }
function $f79(r){ bt(r, "Next wave", $f145); bt(r, "+10 waves", $f146); bt(r, "Kill enemies", $f147); }
function $f80(r){ return (field(r, "Wave", $f148, $f149)); }
function $f81(r){ let core = $f150; bt(r, "Fill", $c151(core)); bt(r, "Empty", $c152(core)); bt(r, "Heal buildings", $f153); }
function $f82(r){ return (tg(r, "Your own unit is untouchable", safe, $f154, 320)); }
function $f83(r){ return (tg(r, "Cores can't be targeted", safeCore, $f155, 320)); }
function $c84(sw, i){ return r => sw.slice(i, i + 2).forEach($c156(r)); }
function $c85(t){ return q => slide(t, $c157(q), 0.1, 10, 0.1, $c158(q), $c159(q)); }
function $f86(){ let d = $Core.graphics.getDeltaTime() * 60; return $Mathf.clamp(isNaN(d) ? 1 : d, 0.0001, $Vars.maxDeltaClient === undefined ? 6 : $Vars.maxDeltaClient) * P.speed; }
function $f87(u){ if(u.team != $Vars.player.team()) u.unapply($StatusEffects.disarmed); }
function $f88(r){ SECS.forEach($c160(r)); }
function $f89(t){ t.top().left().margin(4); $t3(t); }
function $f90(){ return (on() && P.tool != null); }
function $f91(x, y){ let v = $Core.input.mouseWorld($Core.input.mouseX(), $Core.input.mouseY()); return [v.x, v.y]; }
function $f92(){ return ($Vars.mobile ? ($Core.settings.getBool("minimap", false) ? 175 : 4) : 165); }
function $c93(side){ return () => { let c = $Vars.ui.hudfrag.coreItems, W = $Core.scene.getWidth(); if(c == null || c.getWidth() < 2 || !c.visible || c.parent == null || c.parent.color.a < .1 || !$Core.settings.getBool("coreitems")) return 0; let p = c.localToStageCoordinates(new Vec2(0, 0)), gap = $Core.scene.getHeight() - p.y; return p.x + c.getWidth() > W - Scl.scl(side() + 158) && gap > 0 && gap < $Core.scene.getHeight() * .4 ? gap / Scl.scl(1) + 4 : 0; }; }
function $c94(place, side){ return t => { t.top().right(); t.update(run($c161(place, t, side))); t.visibility = boolp($f162); t.button("Sandbox", Icon.wrenchSmall === undefined ? Icon.settings : Icon.wrenchSmall, Styles.flatTogglet, run($f163)).size(150, 40).checked(boolf($f164)); }; }
function $c95(place){ return t => { t.top().right().marginRight($Vars.mobile ? 4 : 330).marginTop($Vars.mobile ? 46 : 64); t.visibility = boolp($f165); body = new Table(Styles.black6); t.add(body); body.visibility = boolp($f166); t.update(run($c167(place, t))); }; }
function $f96(u){ if(u.team != $Vars.player.team()){ u.vel.setZero(); u.apply($StatusEffects.disarmed, 20); } }
function $f97(){ if(!$Vars.state.isGame() || !on()) return; let g = $Vars.state.rules.tags; if(!g.containsKey("synapse-rogue")){ g.put(TAG, "1"); g.put(CORE, "1"); } }
function $f98(u){ return ($Lines.circle(u.x, u.y, u.hitSize * 0.7)); }
function $c99(n, get){ return () => n(get()); }
function $c100(set){ return v => set(v); }
function $c101(r, own){ return q => { r.button(Tex.whiteui, Styles.clearNoneTogglei, 24, run($c168(q, own))).size(36).pad(1).checked(boolf($c169(q))).get().getImage().setColor(q.color); }; }
function $f102(){ return (T().localized()); }
function $f103(){ return (pick("Effect", listed($Vars.content.statusEffects(), $f170), $f171)); }
function $f104(){ return (P.secs); }
function $f105(v){ P.secs = v; }
function $f106(){ return (P.forever); }
function $f107(){ P.forever = !P.forever; }
function $f108(){ return (P.amount); }
function $f109(v){ P.amount = $Math.max(0, v); }
function $f110(){ return (sky.clock().on); }
function $f111(){ return (sky.set({on: !sky.clock().on})); }
function $f112(){ return (sky.clock().run); }
function $f113(){ return (sky.set({run: !sky.clock().run})); }
function $c114(r){ return q => bt(r, q[0], $c172(q), 78); }
function $c115(v){ return w => { w.intensity = v; }; }
function $f116(){ return ($Vars.content.weathers().each(cons($f173))); }
function $f117(c){ P.brush = c; P.tool = "brush"; }
function $f118(){ return (P.brush == null ? "[lightgray]Nothing yet" : P.brush == "ore" ? "Ore eraser" : P.brush == "all" ? "Block eraser" : P.brush.localizedName); }
function $c119(F, set){ return q => { bt(q, "Ground", $c174(F, set)); bt(q, "Ore", $c175(F, set)); bt(q, "Rocks", $c176(F, set)); }; }
function $c120(F, set){ return q => { bt(q, "Buildings", $c177(F, set)); bt(q, "Erase ore", $c178(set)); bt(q, "Erase block", $c179(set)); }; }
function $f121(){ return (P.square); }
function $f122(){ P.square = !P.square; }
function $f123(){ P.rot = (P.rot + 1) % 4; }
function $c124(ks){ return () => "[lightgray]" + (P.tool && ks.indexOf(P.tool) >= 0 ? TOOLS[P.tool][1] : "Pick a tool, then click"); }
function $f125(){ return (pick("Unit", listed($Vars.content.units(), $f180), $f181)); }
function $f126(){ return (morph(P.unit)); }
function $f127(){ return (P.spawnBuff === true); }
function $f128(){ P.spawnBuff = !P.spawnBuff; }
function $f129(){ return (join(T())); }
function $f130(){ return ("You are " + $Vars.player.team().localized()); }
function $c131(r){ return k => tool(r, k); }
function $f132(){ let f = ON_U[P.tool]; if(f && P.tool != "control") chosen(f); }
function $f133(){ return (mine($f182)); }
function $f134(){ return (mine(ON_U.heal)); }
function $f135(){ return (mine(effect)); }
function $f136(){ return (setSafe(!safe())); }
function $f137(f){ let l = []; $Groups.unit.each(cons($c183(l))); l.forEach(f); }
function $c138(all){ return () => all($f184); }
function $c139(all){ return () => all(ON_U.heal); }
function $c140(all){ return () => all(effect); }
function $c141(r){ return k => tool(r, k); }
function $f142(){ P.speed = 1; pace(); }
function $f143(){ return (P.aiOff); }
function $f144(){ P.aiOff = !P.aiOff; if(!P.aiOff) thaw(); }
function $f145(){ return ($Vars.logic.runWave()); }
function $f146(){ $Vars.state.wave += 10; }
function $f147(){ let l = []; $Groups.unit.each(cons($c185(l))); l.forEach($f186); }
function $f148(){ return ($Vars.state.wave); }
function $f149(v){ $Vars.state.wave = $Math.max(1, $Math.round(v)); }
function $f150(f){ let c = $Vars.player.team().core(); if(c != null) $Vars.content.items().each(cons($c187(c, f))); }
function $c151(core){ return () => core($f188); }
function $c152(core){ return () => core($f189); }
function $f153(){ $Vars.player.team().data().buildings.each(cons($f190)); }
function $f154(){ return (setSafe(!safe())); }
function $f155(){ $Vars.state.rules.tags.put(CORE, safeCore() ? "0" : "1"); rules(); }
function $c156(r){ return q => tg(r, q[0], $c191(q), $c192(q), 158); }
function $c157(q){ return v => q[0] + " x" + $Math.round(v * 100) / 100; }
function $c158(q){ return () => $Vars.state.rules[q[1]]; }
function $c159(q){ return v => { $Vars.state.rules[q[1]] = v; }; }
function $c160(r){ return (n, i) => { r.button(n, Styles.flatTogglet, run($c193(i))).size(64, 38).checked(boolf($c194(i))); }; }
function $c161(place, t, side){ return () => place(t, side(), 0); }
function $f162(){ return (on() && $Vars.ui.hudfrag.shown); }
function $f163(){ show(!open); }
function $f164(b){ return (open); }
function $f165(){ return (on() && $Vars.ui.hudfrag.shown && open); }
function $f166(){ return (open); }
function $c167(place, t){ return () => { place(t, $Vars.mobile ? 4 : 330, $Vars.mobile ? 46 : 64); if(dirty && open){ dirty = false; fill(); } }; }
function $c168(q, own){ return () => { P.team = q == own ? -1 : q.id; }; }
function $c169(q){ return b => T() == q; }
function $f170(c){ return (c != $StatusEffects.none); }
function $f171(c){ P.buff = String(c.name); }
function $c172(q){ return () => sky.set({h: q[1], on: true}); }
function $f173(w){ if(w.isActive()) w.remove(); }
function $c174(F, set){ return () => pick("Ground", listed(F, $f195), set); }
function $c175(F, set){ return () => pick("Ore", listed(F, $f196), set); }
function $c176(F, set){ return () => pick("Rocks and walls", listed(F, $f197), set); }
function $c177(F, set){ return () => pick("Buildings", listed(F, $f198), set); }
function $c178(set){ return () => set("ore"); }
function $c179(set){ return () => set("all"); }
function $f180(c){ return (!c.isHidden() && !(c instanceof MissileUnitType)); }
function $f181(c){ P.unit = String(c.name); P.tool = "spawn"; }
function $f182(u){ return (u.kill()); }
function $c183(l){ return u => { if(u.team == T()) l.push(u); }; }
function $f184(u){ return (u.kill()); }
function $c185(l){ return u => { if(u.team != $Vars.player.team()) l.push(u); }; }
function $f186(u){ return (u.kill()); }
function $c187(c, f){ return i => c.items.set(i, f(c)); }
function $f188(c){ return (c.storageCapacity); }
function $f189(c){ return (0); }
function $f190(b){ b.health = b.maxHealth; b.updateProximity; }
function $c191(q){ return () => $Vars.state.rules[q[1]]; }
function $c192(q){ return () => { $Vars.state.rules[q[1]] = !$Vars.state.rules[q[1]]; rules(); }; }
function $c193(i){ return () => { if(P.sec != i) P.tool = null; P.sec = i; dirty = true; }; }
function $c194(i){ return b => P.sec == i; }
function $f195(c){ return (c instanceof Floor && !(c instanceof OverlayFloor) && c != $Blocks.air); }
function $f196(c){ return (c instanceof OverlayFloor && c != $Blocks.air); }
function $f197(c){ return (!(c instanceof Floor) && c != $Blocks.air && (c.isStatic() || c instanceof Prop || c instanceof TreeBlock)); }
function $f198(c){ return (c.hasBuilding() && !(c instanceof ConstructBlock) && !c.isHidden()); }
})();
