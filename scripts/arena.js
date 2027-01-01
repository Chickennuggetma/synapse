// v14.91: Unit Arena. On a map whose rules carry the tag "synapse-arena" (the Unit Arena map), an Arena panel (button on the left of the HUD) sets up the fight: how many teams (2-6), which unit each team
// sends (any unit, or "Random"), how many per wave and how often. Start / Pause / Clear. Each team spawns on its own
// pad under the Neural Vanguard command, so the armies find each other. Settings are remembered (synapse-arena).
// A small scoreboard shows how many units each team has alive while the arena runs.
const $Team = Team, $Core = Core, $Vars = Vars, $Math = Math, $Angles = Angles, $Time = Time, $Draw = Draw, $Lines = Lines;
(function(){
const KEY = "synapse-arena";
const TEAMS = () => [$Team.crux, $Team.blue, $Team.green, $Team.malis, $Team.get(6), $Team.get(7)];
let vanguard = null; try{ vanguard = require("neural_vanguard"); }catch(e){}
let cfg = {teams: 2, dist: 200, every: 8, amount: 3, waves: 0, types: ["dagger", "flare", "nova", "crawler", "mace", "horizon"], run: false};
try{ let s = $Core.settings.getString(KEY, ""); if(s && s.length > 2){ let c = JSON.parse(s); for(let k in c) cfg[k] = c[k]; } }catch(e){}
cfg.run = false;
const save = () => { $t1(); };
let show = null;             // v18.6: the auto battles (autobattle.js) hang themselves in here
const LOG = require("battlelog"), GROUND = require("ground");
let pads = [], timer = 0, spawned = 0, sent = 0, over = false;       // sent: waves so far (v18.1); over: the last one is out, the fight is on

function isArena(){ return $Vars.state.rules.tags.containsKey(KEY); }
// v18.0: the pads stand on a ring round the middle, one per team in the fight; cfg.dist is the way from one to the next, in blocks
const EDGE = 40;
function maxDist(n){ return $Math.floor(($Math.min($Vars.world.width(), $Vars.world.height()) / 2 - EDGE) * 2 * $Math.sin($Math.PI / n)); }
function readPads(){
    pads = []; let n = $Math.max(2, $Math.min(6, cfg.teams)), d = $Math.max(30, $Math.min(cfg.dist, maxDist(n))), r = d / (2 * $Math.sin($Math.PI / n)) * 8, mx = $Vars.world.unitWidth() / 2, my = $Vars.world.unitHeight() / 2;
    for(let i = 0; i < n; i++){ let a = (n == 2 ? 180 : 90) + i * 360 / n; pads.push([mx + $Angles.trnsx(a, r), my + $Angles.trnsy(a, r)]); }
}
/** an open spot near x, y: units on the ground must not start inside a pillar */
let taken = [];       // v18.3: ships go into the nearest deep canal, side by side
function moor(t, x, y){
    let cx = $Math.round(x / 8), cy = $Math.round(y / 8), need = $Math.min(5, $Math.ceil(t.hitSize / 24)); if(taken.length > 60) taken = []; for(let r = 0; r < 140; r += 2) for(let k = 0, n = $Math.max(1, $Math.round(r * 2)); k < n; k++){
        let a = k * 2 * $Math.PI / n, tx = $Math.round(cx + $Math.cos(a) * r), ty = $Math.round(cy + $Math.sin(a) * r), wet = $c4(tx, ty);
        if(!wet(0, 0) || !wet(need, 0) || !wet(-need, 0) || !wet(0, need) || !wet(0, -need)) continue; let ok = true; taken.forEach(o => { if($Time.time - o[2] < 120 && Mathf.dst(o[0], o[1], tx, ty) * 8 < o[3] + t.hitSize * 0.5) ok = false; }); if(!ok) continue;
        taken.push([tx, ty, $Time.time, t.hitSize * 0.5]); return [tx * 8, ty * 8]; }
    return [x, y];
}
function open(t, x, y){ if(t.naval) return moor(t, x, y); if(t.flying) return [x, y]; for(let k = 0; k < 40; k++){ let a = k * 137.5, d = k * 6, q = $Vars.world.tileWorld(x + $Angles.trnsx(a, d), y + $Angles.trnsy(a, d)); if(q != null && !q.solid() && !q.floor().isDeep()) return [q.worldx(), q.worldy()]; } return [x, y]; }
let BOSSES = {}; try{ BOSSES = require("bossbar").bosses || {}; }catch(e){}
function pool(all){
    let out = [];
    $Vars.content.units().each(cons($c5(all, out)));
    return out;
}
function typeFor(i){
    let n = cfg.types[i] || "dagger";
    if(n == "random"){ let p = pool(); return p[$Math.floor($Math.random() * p.length)]; }
    return $Vars.content.unit(n) || $Vars.content.unit("synapse-" + n) || UnitTypes.dagger;
}
/** one group for every team, or for team `only` */
function wave(only){
    let ts = TEAMS(); if(pads.length == 0) readPads(); $Vars.state.rules.disableUnitCap = true;
    for(let i = 0; i < $Math.min(cfg.teams, pads.length); i++){
        if(only !== undefined && only != i) continue;
        let team = ts[i], p = pads[i];
        for(let k = 0; k < cfg.amount; k++){
            let t = typeFor(i); if(t == null) continue;
            let a = k * 137.5, d = 6 + t.hitSize * 0.55 * $Math.sqrt(k), q = open(t, p[0] + $Angles.trnsx(a, d), p[1] + $Angles.trnsy(a, d));      // big units side by side, not on one spot
            let u = t.spawn(team, q[0], q[1]);
            u.rotation = $Angles.angle(p[0], p[1], $Vars.world.unitWidth() / 2, $Vars.world.unitHeight() / 2); if(LOG.running()) LOG.sent(u); else LOG.start("manual", 0, ts.slice(0, cfg.teams), [u]);
            Fx.spawn.at(u.x, u.y); spawned++;
            if(vanguard != null && vanguard.command != null && vanguard.command() != null){
                let ai = u.controller();
                if(ai instanceof CommandAI && u.type.commands.contains(vanguard.command())) ai.command = vanguard.command();
            }
        }
    }
}
/** v18.1: which teams still have somebody; when the set waves are over and one is left, it has won */
function alive(){ let ts = TEAMS(), l = []; for(let i = 0; i < cfg.teams; i++){ let n = 0; ts[i].data().units.each(cons(u => { if(!u.dead && !(u.type instanceof MissileUnitType)) n++; })); if(n > 0) l.push(ts[i]); } return l; }
let watch = 0;
function judge(dt){ if(!over || (watch -= dt) > 0) return; watch = 30; let l = alive(); if(l.length > 1) return; over = false; LOG.end(l.length == 0 ? -1 : TEAMS().indexOf(l[0]), l.length == 0 ? "Nobody is left standing" : ""); GROUND.reset(); if(!$Vars.headless) $Vars.ui.announce(l.length == 0 ? "Nobody is left standing" : "[#" + l[0].color + "]" + l[0].localized() + "[] wins", 5); }
function clear(){ over = false; let l = LOG.current(); if(l != null && l.kind == "manual"){ if(l.time > 5) LOG.end(-1, "Stopped by hand"); else LOG.drop(); } let ts = TEAMS(), us = []; Groups.unit.each(cons($c6(ts, us))); us.forEach($f7); GROUND.reset(); }
GROUND.setOn(() => $Vars.state.isGame() && isArena() && (cfg.run || over || show != null && show.running()));

Events.on(EventType.WorldLoadEvent, () => { cfg.run = false; timer = 0; spawned = 0; sent = 0; over = false; if(isArena()) readPads(); });
Events.run(Trigger.update, () => {
    return $t2();
});
// team-coloured pads
Events.run(Trigger.draw, () => {
    if(!$Vars.state.isGame() || !isArena() || pads.length == 0 || show != null && show.running()) return;
    let ts = TEAMS();
    $Draw.z(Layer.floor + 0.1);
    for(let i = 0; i < pads.length; i++){
        let on = i < cfg.teams;
        $Draw.color(on ? ts[i].color : Color.gray, on ? 0.55 : 0.25);
        $Lines.stroke(3); $Lines.circle(pads[i][0], pads[i][1], 64); $Lines.stroke(1.5); $Lines.circle(pads[i][0], pads[i][1], 56);
        if(on && cfg.run){ $Draw.alpha(0.18 + Mathf.absin($Time.time, 10, 0.12)); Fill.circle(pads[i][0], pads[i][1], 54); }
    }
    $Draw.reset();
});

// ---------------------------------------------------------------- UI
// v18.0: works on phones (everything scrolls and takes its width from the screen). Nothing here may take a slider or button out of the window
// while it is being pressed: the game then looks for the window of an element that has none and crashes. So the sliders stay, and only the
// list of teams below them is made anew, one frame later.
const later = f => $Core.app.post(run(f)), width = () => $Math.min(560, $Core.graphics.getWidth() / Scl.scl(1) - 40);
function pickUnit(i, done){
    let d = new BaseDialog("Team " + (i + 1) + " unit"), q = "", grid = new Table(), set = $c8(i, d, done);
    d.addCloseButton();
    let fill = () => { grid.clear(); let c = 0, per = $Math.max(4, $Math.floor($Core.graphics.getWidth() / Scl.scl(58)) - 1); pool(true).forEach(t => { if(q != "" && String(t.localizedName).toLowerCase().indexOf(q) < 0) return; grid.button(new TextureRegionDrawable(t.uiIcon), Styles.clearNonei, 40, run($c9(set, t))).size(54).tooltip(t.localizedName); if(++c % per == 0) grid.row(); }); };
    d.cont.button("Random (any unit)", Styles.flatBordert, run($c10(set))).size(260, 48).row();
    d.cont.field("", cons(s => { q = String(s).toLowerCase(); fill(); })).width(260).get().setMessageText("Search"); d.cont.row();
    d.cont.pane(grid).grow().scrollX(false); fill(); d.show();
}
function panel(){
    let d = new BaseDialog("Unit Arena"), W = width(), list = new Table(), startB = null;
    d.addCloseButton();
    if(show != null) d.cont.button("Auto battles (nonstop, to watch)", Styles.flatBordert, run($c11(d))).size($Math.min(W, 460), 50).padBottom(4).row();
    d.cont.button("Battle log (who won, damage per unit)", Styles.flatBordert, run($f12)).size($Math.min(W, 460), 50).padBottom(8).row();
    let teams = () => {
        list.clear(); let ts = TEAMS();
        for(let i = 0; i < cfg.teams; i++){
            let n = cfg.types[i] || "dagger", ut = n == "random" ? null : ($Vars.content.unit(n) || $Vars.content.unit("synapse-" + n)), ii = i;
            list.image(Tex.whiteui, ts[i].color).size(8, 36).padRight(6);
            if(ut != null) list.image(ut.uiIcon).size(36).scaling(Scaling.fit).padRight(6); else list.add("?").width(36).padRight(6);
            list.add("[#" + ts[i].color + "]" + ts[i].localized() + "[]  " + (ut != null ? ut.localizedName : "Random")).width(W - 330).left().ellipsis(true);
            list.button("Spawn", Styles.flatBordert, run($c13(ii))).size(108, 42).pad(2).tooltip("Put this team's units on its pad now");
            list.button("Change", Styles.flatBordert, run(() => pickUnit(ii, teams))).size(100, 42).pad(2).row();
        }
    };
    d.cont.pane(cons($c14(W, teams, list))).width(W + 24).scrollX(false).growY().row();
    d.cont.table(cons(t => {
        let w = $Math.min(140, W / 4 - 8);
        t.button("Spawn all", Styles.flatBordert, run($c15(d))).size(w, 50).pad(4).tooltip("One group for every team at once, no waves");
        startB = t.button(cfg.run ? "Pause" : "Start", Styles.flatBordert, run(() => { cfg.run = !cfg.run; timer = 0; if(cfg.run && cfg.waves > 0 && sent >= cfg.waves){ sent = 0; } over = false; startB.setText(cfg.run ? "Pause" : "Start"); if(cfg.run) d.hide(); })).size(w, 50).pad(4).get();
        t.button("Clear units", Styles.flatBordert, run($f16)).size(w, 50).pad(4);
        t.button(w < 125 ? "Watch" : "Spectate", Styles.flatBordert, run($c17(d))).size(w, 50).pad(4);
    })).padTop(8);
    d.show();
}
Events.on(EventType.ClientLoadEvent, () => {
    $t3();
});
module.exports = {setShow: s => { show = s; }, open: open, spawned: () => spawned, sent: () => sent, over: () => over, alive: alive, cfg: cfg, wave: wave, clear: clear, pads: () => pads, isArena: isArena, panel: panel, readPads: readPads, maxDist: maxDist};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ let c = {}; for(let k in cfg) if(k != "run") c[k] = cfg[k]; $Core.settings.put(KEY, JSON.stringify(c)); }
function $t2(){ try{ return $b2(); }catch(e){ Log.err("[Synapse] arena: " + e); } }
function $b2(){
        if(over && $Vars.state.isGame() && isArena() && !$Vars.net.client() && !$Vars.state.isPaused()) judge($Time.delta);
        if(LOG.running() && LOG.current().kind == "manual" && $Vars.state.isGame() && !$Vars.state.isPaused()) LOG.tick($Time.delta);
        if(!cfg.run || !$Vars.state.isGame() || !isArena() || $Vars.net.client() || $Vars.state.isPaused()) return;
        if(pads.length == 0) readPads();
        $Vars.state.rules.disableUnitCap = true;
        if((timer -= $Time.delta) <= 0){ timer = $Math.max(1, cfg.every) * 60; wave(); sent++; if(cfg.waves > 0 && sent >= cfg.waves){ cfg.run = false; over = true; watch = 60; } }
    }
function $t3(){ try{ $b3(); }catch(e){ Log.err("[Synapse] arena UI: " + e); } }
function $b3(){
        $Vars.ui.hudGroup.fill(cons($f18));
        $Vars.ui.hudGroup.fill(cons($f19));
    }
function $c4(tx, ty){ return (dx, dy) => { let q = $Vars.world.tile(tx + dx, ty + dy); return q != null && !q.solid() && q.floor().isLiquid; }; }
function $c5(all, out){ return t => {
        if(t.isHidden() || t.internal || t instanceof Packages.mindustry.type.unit.MissileUnitType) return;
        // "Random" skips bosses, the Culmination's body segments and helper units; the picker still offers bosses
        if(!all && (BOSSES[t.name] != null || t.name.indexOf("culmination") >= 0 || t.name.indexOf("-orb") >= 0 || t.name.indexOf("bulwark") >= 0 || t.name.indexOf("atropos") >= 0)) return;
        out.push(t);
    }; }
function $c6(ts, us){ return u => { if(ts.indexOf(u.team) >= 0) us.push(u); }; }
function $f7(u){ return (u.remove()); }
function $c8(i, d, done){ return n => { cfg.types[i] = n; save(); d.hide(); later(done); }; }
function $c9(set, t){ return () => set(String(t.name)); }
function $c10(set){ return () => set("random"); }
function $c11(d){ return () => { d.hide(); show.open(); }; }
function $f12(){ return (LOG.dialog()); }
function $c13(ii){ return () => { wave(ii); over = true; watch = 60; }; }
function $c14(W, teams, list){ return p => {
        p.top();
        let row = $c20(p, W);
        let near = null, moved = () => { readPads(); if(near != null) near(); };
        row("Teams", $f21, $f22, 2, 6, 1, $f23, $c24(moved, teams));
        near = row("Distance between spawns", $f25, $f26, 30, maxDist(2), 10, $f27, moved);
        row("Units per wave, each team", $f28, $f29, 1, 30, 1, $f30);
        row("Time between waves", $f31, $f32, 1, 120, 1, $f33);
        row("Waves", $f34, $f35, 0, 50, 1, $f36);
        p.add(list).padTop(10).row(); teams();
    }; }
function $c15(d){ return () => { wave(); over = true; watch = 60; d.hide(); }; }
function $f16(){ return (clear()); }
function $c17(d){ return () => { $Core.settings.put("synapse-spectator", java.lang.Boolean.TRUE); d.hide(); }; }
function $f18(t){
            t.left(); t.marginLeft(4); if($Vars.mobile){ let m0 = 4; t.update(run(() => { let m = $Vars.control.input.block != null ? 134 : 4; if(m != m0){ m0 = m; t.marginLeft(m); t.invalidate(); } })); }      // v23.2.2: beside the size picker
            t.visibility = boolp($f37);
            t.button("Arena", Styles.flatBordert, run($f38)).size(96, 46).row();
            let auto = t.button("Auto", Styles.flatBordert, run($f39)).size(96, 46).padTop(4).get(); auto.addListener(new Tooltip(cons($f40))); t.row();
            t.table(cons($f41)).visible(boolp($f42));
        }
function $f19(t){
            t.top().right(); t.marginTop(150); t.touchable = Touchable.disabled;
            t.visibility = boolp($f43);
            t.label(prov($f44)).style(Styles.outlineLabel).right();
        }
function $c20(p, W){ return (label, get, set, min, max, step, fmt, then) => {
            let s = new Slider(min, max, step, false), l = new Label("");
            let show = $c45(l, label, fmt, get); s.setValue(get()); show();
            s.changed(run($c46(set, s, show, then)));
            p.add(l).left().width(W).padTop(6).row(); p.add(s).width(W).height(40).row(); return show;
        }; }
function $f21(){ return (cfg.teams); }
function $f22(v){ cfg.teams = $Math.round(v); }
function $f23(v){ return ("" + $Math.round(v)); }
function $c24(moved, teams){ return () => { moved(); teams(); }; }
function $f25(){ return ($Math.min(cfg.dist, maxDist(cfg.teams))); }
function $f26(v){ cfg.dist = $Math.round(v); }
function $f27(v){ return ($Math.round(v) + " blocks" + ($Math.round(v) >= maxDist(cfg.teams) ? " (the most for " + cfg.teams + " teams)" : "")); }
function $f28(){ return (cfg.amount); }
function $f29(v){ cfg.amount = $Math.round(v); }
function $f30(v){ return ("" + $Math.round(v)); }
function $f31(){ return (cfg.every); }
function $f32(v){ cfg.every = $Math.round(v); }
function $f33(v){ return ($Math.round(v) + " s"); }
function $f34(){ return (cfg.waves); }
function $f35(v){ cfg.waves = $Math.round(v); }
function $f36(v){ return ($Math.round(v) == 0 ? "no end" : $Math.round(v) + ($Math.round(v) == 1 ? " wave, then it stops" : " waves, then it stops")); }
function $f37(){ return ($Vars.state.isGame() && isArena() && $Vars.ui.hudfrag.shown); }
function $f38(){ return (panel()); }
function $f39(){ if(show != null) show.open(); }
function $f40(tt){ return (tt.background(Styles.black6).margin(6).add("Auto battles")); }
function $f41(q){ q.button("Next", Styles.flatBordert, run($f47)).size(96, 42).padTop(4).row(); q.button("Stop", Styles.flatBordert, run($f48)).size(96, 42).padTop(4); }
function $f42(){ return (show != null && show.running()); }
function $f43(){ return ($Vars.state.isGame() && isArena() && (cfg.run || over) && $Vars.ui.hudfrag.shown); }
function $f44(){
                let ts = TEAMS(), s = "[accent]Arena[]" + (cfg.waves > 0 && sent > 0 ? "  wave " + $Math.min(sent, cfg.waves) + " / " + cfg.waves : "");
                for(let i = 0; i < cfg.teams; i++) s += "\n[#" + ts[i].color + "]" + ts[i].localized() + "[]  " + ts[i].data().units.size;
                return s;
            }
function $c45(l, label, fmt, get){ return () => l.setText("[lightgray]" + label + ":[] " + fmt(get())); }
function $c46(set, s, show, then){ return () => { set(s.getValue()); show(); save(); if(then) later(then); }; }
function $f47(){ return (show.skip()); }
function $f48(){ return (show.stop()); }
})();
