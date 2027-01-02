// v17.0: walk, sail or fly to the next sector. A unit that pushes against the edge of the map on purpose (you steer it there, or its order lies at the
// edge) leaves for the neighbour on that side of the planet's tile (five or six sides), and comes in there on the side that faces where it came from.
// Second part: the "all sectors stay loaded" switch: the other bases are really loaded and run, one after the other.
const $Vars = Vars, $Time = Time, $Math = Math, $Mathf = Mathf, $Core = Core, $Groups = Groups, $Log = Log;
(function(){
const CG = require("cargo"), KEY = "synapse-walk-", OPENK = "synapse-edges-", LIVE = "synapse-allsectors", SLOTS = 24, HOLD = 40, stats = {left: 0, came: 0, refused: 0, visits: 0, ms: 0};
const here = () => $Vars.state.isCampaign() ? $Vars.state.rules.sector : null, id = s => s.planet.name + "-" + s.id, toast = s => { if(!$Vars.headless) $Vars.ui.hudfrag.showToast(s); };
// v23.5: the game queues these messages one after the other, so each kind waits until the last one is long gone
const SAID = {}; function say(kind, secs, s){ let t = $Time.millis(); if(SAID[kind] !== undefined && t - SAID[kind] < secs * 1000) return false; SAID[kind] = t; stats.told = (stats.told || 0) + 1; toast(s); return true; }
const turn = a => ((a % 360) + 360) % 360, away = (a, b) => { let d = $Math.abs(turn(a - b)); return $Math.min(d, 360 - d); };
// ---------------------------------------------------------------- the planet: which neighbour lies which way
function angleTo(s, o){ let r = s.rect, c = r.center.cpy(), d = o.tile.v.cpy().nor().sub(s.tile.v.cpy().nor()); return turn($Math.atan2(d.dot(r.top.cpy().nor()), d.dot(r.right.cpy().nor())) * 180 / $Math.PI); }
function sides(s){ let l = []; s.near().each(cons($c4(l))); return l.filter($f5).map($c6(s)); }
function toward(s, ang){ let best = null; sides(s).forEach(q => { if(best == null || away(q.a, ang) < away(best.a, ang)) best = q; }); return best == null ? null : best.s; }
/** where a line from the middle of the map meets its edge */
function box(){ let r = $Vars.state.rules; return r.limitMapArea ? [r.limitX, r.limitY, r.limitWidth, r.limitHeight] : [0, 0, $Vars.world.width(), $Vars.world.height()]; }
function edge(ang, inset){ let B = box(), w = B[2], h = B[3], c = $Mathf.cosDeg(ang), s = $Mathf.sinDeg(ang), k = $Math.min($Math.abs(c) < 1e-4 ? 1e9 : (w / 2 - inset) / $Math.abs(c), $Math.abs(s) < 1e-4 ? 1e9 : (h / 2 - inset) / $Math.abs(s)); return [$Math.round(B[0] + w / 2 + c * k), $Math.round(B[1] + h / 2 + s * k)]; }
// ---------------------------------------------------------------- which sides are open, for walkers and for boats
const fits = (t, kind) => t != null && (kind == "air" || !(kind == "legs" ? t.legSolid() : t.solid()) && (kind == "sea" ? t.floor().isLiquid : kind == "legs" || kind == "hover" || !t.floor().isDeep()) && !(t.floor().solid)), kindOf = t => t.flying ? "air" : t.naval ? "sea" : t.allowLegStep ? "legs" : t.hovering || t.canBoost ? "hover" : "land";
function spot(ang, kind, reach){ let e = edge(ang, 3), B = box(), w = B[2], h = B[3]; for(let r = 0; r <= reach; r++) for(let i = 0; i < $Math.max(1, r * 6); i++){ let a = i * 360 / $Math.max(1, r * 6), x = $Math.round(e[0] + $Mathf.cosDeg(a) * r), y = $Math.round(e[1] + $Mathf.sinDeg(a) * r), bx = x - B[0], by = y - B[1]; if(bx < 2 || by < 2 || bx > w - 3 || by > h - 3) continue; if(kind != "air" && $Math.min(bx, by, w - bx, h - by) > 6) continue; if(fits($Vars.world.tile(x, y), kind)) return [x * 8, y * 8]; } return null; }
// v23.6: the same, a few hundred tiles at a time: looking at all sides at once stopped the game for a moment every two minutes (on big maps with closed sides)
let job = null;
function surveyStep(){
    let s = here(); if(s == null || job.id != id(s)){ job = null; return; } let B = job.B, w = B[2], h = B[3], n = 0;
    while(n < 24){
        if(job.i >= SLOTS * 2){ $Core.settings.put(OPENK + job.id, JSON.stringify(job.o)); stats.surveys = (stats.surveys || 0) + 1; job = null; return; }
        let kind = job.i < SLOTS ? "land" : "sea", e = job.e || (job.e = edge((job.i % SLOTS) * 360 / SLOTS, 3)), m = $Math.max(1, job.r * 6), hit = false;
        for(let i = 0; i < m && !hit; i++){ let a = i * 360 / m, x = $Math.round(e[0] + $Mathf.cosDeg(a) * job.r), y = $Math.round(e[1] + $Mathf.sinDeg(a) * job.r), bx = x - B[0], by = y - B[1]; if(bx < 2 || by < 2 || bx > w - 3 || by > h - 3 || $Math.min(bx, by, w - bx, h - by) > 6) continue; if(fits($Vars.world.tile(x, y), kind)) hit = true; }
        n += m; if(hit || ++job.r > job.reach){ job.o[kind] += hit ? "1" : "0"; job.i++; job.r = 0; job.e = null; }
    }
}
function surveyLater(){ let s = here(); if(s == null || $Vars.world.width() < 20) return; job = {id: id(s), B: box(), i: 0, r: 0, e: null, reach: $Math.round($Math.max(8, $Vars.world.width() * 0.09)), o: {land: "", sea: ""}}; }
function survey(){ let s = here(); if(s == null || $Vars.world.width() < 20) return; let o = {land: "", sea: ""}; ["land", "sea"].forEach($c7(o)); $Core.settings.put(OPENK + id(s), JSON.stringify(o)); return o; }
function known(s){ return $t1(s); }
function shut(to, from, kind){ if(kind != "land" && kind != "sea") return false; let k = known(to); if(k == null) return false; let i = $Math.round(angleTo(to, from) / (360 / SLOTS)) % SLOTS; return k[kind].charAt(i) == "0"; }
// ---------------------------------------------------------------- leaving
const dirOf = u => { let B = box(); return turn($Math.atan2(u.y / 8 - B[1] - B[3] / 2, u.x / 8 - B[0] - B[2] / 2) * 180 / $Math.PI); };
const OUT_ = {}; let asking = 0, auto = false, arrive = null, pend = null, tk = 0, sv = 0;
function side(x, y){ let r = $Vars.state.rules, l = r.limitMapArea, w = $Vars.world.unitWidth() - 8, h = $Vars.world.unitHeight() - 8, m = 13; if(l){ x -= r.limitX * 8; y -= r.limitY * 8; w = r.limitWidth * 8 - 8; h = r.limitHeight * 8 - 8; } return [x < m ? -1 : x > w - m ? 1 : 0, y < m ? -1 : y > h - m ? 1 : 0]; }
function wants(u){
    let s = side(u.x, u.y); if(s[0] == 0 && s[1] == 0) return false;
    if(u.isPlayer()){ if(u.getPlayer() != $Vars.player) return false; let ax = 0, ay = 0; if(!$Vars.mobile){ ax = $Core.input.axis(Binding.moveX); ay = $Core.input.axis(Binding.moveY); }else{ ax = $Core.camera.position.x - u.x; ay = $Core.camera.position.y - u.y; } return ax * s[0] > 0 || ay * s[1] > 0 || push != null && push[0] * s[0] + push[1] * s[1] > 0; }
    let c = u.controller(); if(!(c instanceof CommandAI) || c.targetPos == null) return false; let q = side(c.targetPos.x, c.targetPos.y); return q[0] != 0 && q[0] == s[0] || q[1] != 0 && q[1] == s[1]; }
let push = null;       // tests: which way the player leans
function cost(){ let b = $Vars.state.rules.sector.planet.defaultCore || Blocks.coreShard; return b; }
function leave(u, from, to){
    let k = kindOf(u.type), me = u.isPlayer(); if(shut(to, from, k)){ stats.refused++; say("wall" + id(to), 30, to.name() + " is walled off on this side" + (k == "sea" ? " for boats" : "")); return false; }
    let d = CG.pack(u), a = angleTo(to, from); stats.left++;
    if(!me){ let key = KEY + id(to), l = CG.list(key); if(l.length > 400) return false; l.push({d: d, a: a}); CG.put(key, l); Fx.unitPickup.at(u); u.remove(); say("left" + id(to), 8, u.type.localizedName + " left for " + to.name() + (to.hasBase() ? "" : "[lightgray] and waits there for you")); return true; }
    let go = $c8(d, a, u, to, from);
    if(to.hasBase()){ go(); return true; }
    let b = cost(), core = $Vars.player.team().core(), need = b.requirements, ok = core != null, txt = ""; for(let i = 0; i < need.length; i++){ txt += need[i].item.emoji() + " " + need[i].amount + "  "; if(ok && !core.items.has(need[i].item, need[i].amount)) ok = false; } if($Vars.state.rules.infiniteResources) ok = true;
    if(!ok){ stats.refused++; say("poor", 45, "You have no base in " + to.name() + ". Taking a " + b.localizedName + " with you costs " + txt); return false; }
    if($Time.time < asking) return false; let yes = $c9(core, need, go); if(auto){ yes(); return true; } asking = $Time.time + 600; $Vars.ui.showCustomConfirm(to.name(), "You have no base there. Go on foot and set up a " + b.localizedName + "?\n" + txt, "Go", "Stay", run(yes), run($c10(u))); return false; }
// ---------------------------------------------------------------- arriving
function land(d, a, core){ let t = $Vars.content.unit(d.t); if(t == null) return null; let p = spot(a, kindOf(t), $Math.round($Math.max(10, $Vars.world.width() * 0.13))); if(p == null) return null; let n = $Groups.unit.size(); CG.unpack(d, $Vars.state.rules.defaultTeam, p[0], p[1]); let got = null; $Groups.unit.each(cons(u => { if(u.type == t && $Math.abs(u.x - p[0]) < 1 && $Math.abs(u.y - p[1]) < 1) got = u; })); if(got != null){ got.rotation = turn(a + 180); stats.came++; } return got; }
function here_(){
    let s = here(); if(s == null) return;
    if(arrive != null){ if(arrive.to != id(s)){ if((arrive.t += 6) > 1200) arrive = null; }else if($Vars.player.team().core() != null && (arrive.t += 6) > 30){ let w = arrive, u = land(w.d, w.a, w.core); arrive = null;
            if(u == null) toast("That side is walled off: you start at the core"); else{ u.spawnedByCore = w.core === true; $Vars.player.unit(u); $Core.camera.position.set(u.x, u.y); } } }
    if(pend == null) pend = CG.list(KEY + id(s)); if(pend.length == 0 || tk % 60 != 0) return; let left = []; pend.forEach($c11(left)); if(left.length == pend.length && tk % 3600 == 0) toast(left.length + " units wait outside: their side of this sector is walled off"); if(left.length != pend.length) toast((pend.length - left.length) + " units arrived from the next sector"); pend = left; CG.put(KEY + id(s), left); }
Events.on(EventType.WorldLoadEvent, () => { pend = null; tk = 0; for(let k in OUT_) delete OUT_[k]; });
Events.run(Trigger.update, () => {
    if(!$Vars.state.isGame() || $Vars.state.isPaused() || $Vars.net.active() || busy) return; if(job != null) $t2(); let s = here(); if(s == null) return; if((sv += $Time.delta) < 6) return; sv = 0; tk += 6; if(tk == 300 || tk % 7200 == 0) surveyLater(); here_();
    if(tk < 120) return; let l = [], tm = $Vars.player.team(); $Groups.unit.each(cons($c12(tm, l)));
    for(let i = 0; i < l.length; i++){ let u = l[i], w = u.isPlayer() ? HOLD * 1.6 : HOLD; if((OUT_[u.id] = (OUT_[u.id] || 0) + 6) < w){ if(u.isPlayer() && OUT_[u.id] == 24){ let q = toward(s, dirOf(u)); if(q != null && $Time.time >= asking) say("keep", 30, "Keep going to travel to [accent]" + q.name()); } continue; }
        delete OUT_[u.id]; let to = toward(s, dirOf(u)); if(to != null){ let me = u.isPlayer(); leave(u, s, to); if(me) break; } }
    live(s); });
// ---------------------------------------------------------------- all sectors loaded. The engine has room for one map, so they take turns: the others are
// loaded from their saves, run at full speed for a few seconds of game time, and are saved again
let busy = false, next = 0, turnNo = 0; const EVERY = 1200, TICKS = 300, BUDGET = 3500;
function bases(s){ let l = []; s.planet.sectors.each(cons($c13(s, l))); return l; }
function live(s){ if(!$Core.settings.getBool(LIVE, false) || $Vars.state.gameOver || $Vars.headless || (next += 6) < EVERY || $Core.scene.hasDialog() || $Core.scene.hasKeyboard()) return; next = 0; let l = bases(s); if(l.length == 0 || $Vars.control.saves.getCurrent() == null) return; visit(s, l[turnNo++ % l.length], TICKS); }
function visit(s, o, n){
    let cur = $Vars.control.saves.getCurrent(), t0 = Date.now(), cam = $Core.camera.position.cpy(), pu = $Vars.player.unit(), me = pu == null || pu.dead ? null : {id: pu.id, d: CG.pack(pu), x: pu.x, y: pu.y, r: pu.rotation, core: pu.spawnedByCore}, sel = []; $Vars.control.input.selectedUnits.each(cons($c14(sel))); busy = true; let quiet = $Vars.headless, ok = false;
    try{
        cur.save(); $Vars.headless = true; $Vars.logic.reset(); o.save.load($Vars.world.makeSectorContext(o)); $Vars.state.rules.sector = o; $Vars.state.set(GameState.State.playing); let r = $Vars.state.rules;
        for(let i = 0; i < n && Date.now() - t0 < BUDGET; i++){ $Vars.state.tick += 1; $Vars.state.updateId++; $Vars.state.teams.updateTeamStats(); $Time.update(); if(r.waves && r.waveTimer){ $Vars.state.wavetime = $Math.max(0, $Vars.state.wavetime - $Time.delta); if($Vars.state.wavetime <= 0) $Vars.logic.runWave(); } $Groups.update(); if($Vars.state.rules.defaultTeam.cores().isEmpty()) break; }
        o.info.update(); o.save.save(); stats.visits++; ok = true;
    }catch(e){ $Log.err("[Synapse] all sectors: " + e); }
    $t3(quiet, cur, s, me, cam, sel);
    stats.ms = Date.now() - t0; return ok; }
module.exports = {box: box, dirOf: dirOf, angleTo: angleTo, sides: sides, toward: toward, spot: spot, survey: survey, later: surveyLater, surveying: () => job != null,  known: known, shut: shut, leave: leave, visit: visit, bases: bases, stats: stats, LIVE: LIVE, KEY: KEY, id: id, lean: v => { push = v; }, auto: v => { auto = v; }, busy: () => busy,
    prefs: t => { t.pref(require("sandcore").setting(LIVE, "Keep all sectors loaded (extreme lag)", ["Every base you own on this planet keeps running for real while you play somewhere else: its map is loaded, its turrets shoot and its units fight.", "[scarlet]This will probably lag ridiculously.[] The game can only hold one map, so the bases take turns: every 20 seconds the game stops for a moment, up to several seconds with big bases.", "It loads and saves your sectors all the time. Make a copy of your campaign first (Settings, Game Data, Export). It does nothing outside the campaign.", "Last question: turn on [scarlet]extreme lag[]? You can turn it off here at any time."])); }};
function $t1(s){ try{ return $b1(s); }catch(e){ return null; } }
function $b1(s){ return JSON.parse(String($Core.settings.getString(OPENK + id(s), "null"))); }
function $t2(){ try{ $b2(); }catch(e){ job = null; $Log.err("[Synapse] edges: " + e); } }
function $b2(){ surveyStep(); }
function $t3(quiet, cur, s, me, cam, sel){ try{ $b3(quiet, cur, s, me, cam, sel); }catch(e){ $Log.err("[Synapse] all sectors, coming back: " + e); $Core.settings.put(LIVE, java.lang.Boolean.valueOf(false)); }finally{ $Vars.headless = quiet; busy = false; } }
function $b3(quiet, cur, s, me, cam, sel){
        $Vars.logic.reset(); $Vars.headless = quiet; cur.load($Vars.world.makeSectorContext(s)); $Vars.state.rules.sector = s; $Vars.state.set(GameState.State.playing);
        if(me != null){ let u = $Groups.unit.getByID(me.id); if(u == null || u.type.name != me.d.t){ CG.unpack(me.d, $Vars.player.team(), me.x, me.y); $Groups.unit.each(cons(q => { if(String(q.type.name) == me.d.t && $Math.abs(q.x - me.x) < 1 && $Math.abs(q.y - me.y) < 1) u = q; })); } if(u != null){ u.rotation = me.r; u.spawnedByCore = me.core; $Vars.player.unit(u); } } $Core.camera.position.set(cam); $Vars.control.input.selectedUnits.clear(); sel.forEach($f15);
    }
function $c4(l){ return o => l.push(o); }
function $f5(o){ return (o != null); }
function $c6(s){ return o => ({s: o, a: angleTo(s, o)}); }
function $c7(o){ return k => { for(let i = 0; i < SLOTS; i++) o[k] += spot(i * 360 / SLOTS, k, $Math.round($Math.max(8, $Vars.world.width() * 0.09))) != null ? "1" : "0"; }; }
function $c8(d, a, u, to, from){ return () => { arrive = {d: d, a: a, core: u.spawnedByCore, to: id(to), t: 0}; $Vars.player.clearUnit(); if(u.isAdded()) u.remove(); if(!$Vars.headless) $Vars.ui.hudfrag.showToast(Icon.right, "On the way to " + to.name()); $Vars.control.playSector(from, to); }; }
function $c9(core, need, go){ return () => { if(!$Vars.state.rules.infiniteResources && core.isValid()) core.items.remove(need); go(); }; }
function $c10(u){ return () => { OUT_[u.id] = -400; }; }
function $c11(left){ return (q, i) => { if(i > 40 || land(q.d, q.a, false) == null) left.push(q); }; }
function $c12(tm, l){ return u => { if(u.team == tm && u.type.bounded !== false && !u.dead && (u.isPlayer() || CG.canGo(u)) && wants(u)) l.push(u); else if(OUT_[u.id] !== undefined && OUT_[u.id] > 0) delete OUT_[u.id]; }; }
function $c13(s, l){ return o => { if(o != s && o.hasBase() && o.save != null) l.push(o); }; }
function $c14(sel){ return u => sel.push(u.id); }
function $f15(i){ let u = $Groups.unit.getByID(i); if(u != null) $Vars.control.input.selectedUnits.add(u); }
})();
