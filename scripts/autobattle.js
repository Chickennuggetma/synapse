// v18.6: auto battles for the Unit Arena (user: "make it possible to like auto run battles, so you can like stream it and just have people watch ... pick like any unit, even if it's a joke boss ...
// the units will have to be very roughly in their same tier every time ... the exception would be joke bosses, or just bosses ... more rarely ... Make extra sure they actually fight, and if the
// thing goes on too long, just make it move on to the next battle").
//   One battle: "ready" (both sides stand on the floor, held still, while a card introduces them) -> "fight" -> "over" (the winner's card) -> everything is cleared away -> the next one.
//   Fair: autobattle-data.js holds, for every unit, its tier and the damage per second it really does to a unit of its own tier on the ground and in the air (measured in the game with
//   tools/tests/meas186.tpl; units of other mods use the game's estimate). A side of n units is worth n * n * health * damage (Lanchester), and a pairing is only taken when both
//   sides are worth about the same and can hit each other. What happens in the battles corrects the worth of each unit a little (record.a), so it gets fairer the longer it runs.
//   They fight: hits between the sides are counted. Whoever has no enemy within reach walks up to one, whatever its neural net thinks of that, and every five seconds without a hit all go closer; after 25 seconds without one, or half a minute in which nobody gets any weaker, the next battle comes. So it does at the time limit: then the healthier side wins.
//   v18.8 (user: "in the arena you can also choose like which lines you want to fight against each other ... it uses different tiers of them. And it's also fair, of course"): cfg.la and cfg.lb hold the
//   line of the left and the right side ("" = any). Then every battle takes a tier, or a small army of three neighbouring tiers, that both lines have, and evens out the numbers as usual.
const $Math = Math, $Vars = Vars, $Groups = Groups, $Core = Core, $EventType = EventType, $Draw = Draw, $Fill = Fill, $Color = Color, $StatusEffects = StatusEffects;
(function(){
const A = require("arena"), SPEC = require("spectator"), BB = require("bossbar"), DATA = require("autobattle-data").units, LINES = require("order").lines, LOG = require("battlelog"), GROUND = require("ground"), KEY = "synapse-autobattle", REC = "synapse-autobattle-records";
let vanguard = null; try{ vanguard = require("neural_vanguard"); }catch(e){}
const TA = Team.crux, TB = Team.blue, JOKES = ["synapse-john-mindustry", "synapse-err", "synapse-gulpo", "synapse-purple-francis"], JOHN = JOKES[0], cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), rnd = L => L[$Math.floor($Math.random() * L.length)], int = (a, b) => a + $Math.floor($Math.random() * (b - a + 1));
let cfg = {limit: 120, bosses: 8, pause: 5, clean: true, la: "", lb: ""}, record = {}, bad = 0;
const load = (k, into) => { $t1(k, into); }; load(KEY, cfg); load(REC, record);
const save = () => { $t2(); }, oops = (n, e) => { if(bad++ < 8) Log.err("[Synapse] auto battle " + n + ": " + e + " " + (e.lineNumber || "")); };

// ---------------------------------------------------------------- who can fight whom
const HP = [62, 150, 550, 1000, 8500, 23000, 60000, 135000, 310000, 680000, 1400000, 4000000, 12000000];       // the usual health of tiers 1 to 13
let POOL = null, BOSS = [], HELP = {}, TOP = 0;
function tierOf(t){
    let n = String(t.name).replace("synapse-", ""); for(let i = 0; i < LINES.length; i++){ let k = LINES[i].indexOf(n); if(k >= 0 && LINES[i][0] != "redoubt" && LINES[i][0] != "alpha") return k + 1; }
    let b = 0, d = 1e9; HP.forEach((h, i) => { let q = $Math.abs($Math.log(h / $Math.max(1, t.health))); if(q < d){ d = q; b = i; } }); return b + 1;
}
function pools(){
    if(POOL != null) return; POOL = []; let bosses = BB.bosses;
    $Vars.content.units().each(cons($c6(bosses)));
}
const adj = e => { let r = record[e.n]; return r == null ? 1 : r.a || 1; }, dps = (e, o) => o.air ? e.a : e.g;
/** sides are lists of [entry, how many]. How much one side is worth against the other, and how long it needs to win */
function worth(s, o){ let hp = 0, d = 0, ohp = 0; o.forEach(q => { ohp += q[0].hp * q[1]; }); s.forEach(p => { hp += p[0].hp * p[1]; let x = 0; o.forEach(q => { x += dps(p[0], q[0]) * q[0].hp * q[1] / ohp; }); d += x * p[1] * adj(p[0]); }); return {s: hp * d, time: d > 0 ? ohp / d : 1e9}; }
const reach = (s, o) => o.every($c7(s));
const CROWD = [0, 10, 9, 6, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1];
// ---------------------------------------------------------------- chosen lines
let CHOICE = null;
/** the lines that can fight on their own: {k: key, name, t: the unit on its button, L: its fighters by tier, n: how many tiers} */
function lines(){
    if(CHOICE != null) return CHOICE; pools(); CHOICE = []; let add = $f8;
    LINES.forEach($c9(add));
    let S = POOL.filter($f10); add("spar", "Spar", $Vars.content.unit("synapse-spar-ravager"), S); return CHOICE;
}
const lineOf = k => k == "" ? null : lines().filter($c11(k))[0] || null, chosen = () => cfg.la != "" || cfg.lb != "";
/** the fighters of a side in one tier; a line that has none there sends its neighbour */
function ofTier(l, tier, strict){ if(l == null) return POOL.filter($c12(tier)); return l.L[tier] || (strict ? [] : l.L[tier - 1] || l.L[tier + 1] || []); }
let lastTiers = [];
function pickTier(la, lb){ let c = []; for(let q = 1; q <= TOP; q++) if(ofTier(la, q, true).length && ofTier(lb, q, true).length) c.push(q); let f = c.filter($f13); if(f.length) c = f; return c.length ? rnd(c) : int(1, TOP); }
let recent = [];
const fresh = e => recent.indexOf(e.n) < 0;
function one(tier, near){ let L = POOL.filter($c14(tier)); if(L.length < 3) L = POOL.filter($c15(tier, near)); return L.length ? rnd(L) : null; }
/** a fair battle: same tier on both sides, and numbers that even out the rest */
function fairOne(){
    let best = null, bestQ = 1e9, la = lineOf(cfg.la), lb = lineOf(cfg.lb), ch = la != null || lb != null;
    for(let k = 0; k < 240; k++){
        let tier = int(1, TOP), most = CROWD[$Math.min(tier, CROWD.length - 1)], mixed = tier < 11 && $Math.random() < 0.3, a = [], b = [];
        if(ch){
            // the same tiers on both sides: one of them, or three in a row, the small ones in numbers
            tier = pickTier(la, lb); most = CROWD[$Math.min(tier, CROWD.length - 1)]; mixed = tier >= 3 && $Math.random() < 0.55; let T = mixed ? [tier, tier - 1, tier - 2] : [tier];
            T.forEach((q, i) => { let A = ofTier(la, q), B = ofTier(lb, q); if(A.length == 0 || B.length == 0) return; let n = mixed ? cl($Math.round(most * [0.35, 0.6, 1][i]), 1, 8) : int($Math.max(1, $Math.ceil(most / 2)), most); a.push([rnd(A), n]); b.push([rnd(B), n]); });
        }
        else if(mixed) for(let i = 0, n = int(2, 3); i < n; i++){ let p = one(tier), q = one(tier); if(p == null || q == null) break; let c = $Math.max(1, $Math.round(int($Math.ceil(most / 2), most) / n)); a.push([p, c]); b.push([q, c]); }
        else{ let p = one(tier), q = one(tier); if(p != null && q != null){ let n = tier >= 4 && $Math.random() < 0.35 ? 1 : int($Math.max(1, $Math.ceil(most / 2)), most); a.push([p, n]); b.push([q, n]); } }
        if(a.length == 0 || a.length != b.length || !ch && a.some($c16(b)) || new Set0(a).twice || new Set0(b).twice || !reach(a, b) || !reach(b, a)) continue;
        // even out: the weaker side brings more, the stronger one fewer
        let wa = worth(a, b), wb = worth(b, a), r = $Math.sqrt(wa.s / wb.s); let weak = r < 1 ? a : b, f = r < 1 ? 1 / r : r; if(!(f < (ch ? 7 : 4))) continue;
        if(f > 1.15){ weak.forEach(p => { p[1] = cl($Math.round(p[1] * f), 1, most * 3 + 1); }); wa = worth(a, b); wb = worth(b, a); }
        let odds = $Math.abs($Math.log(wa.s / wb.s)), time = $Math.max(wa.time, wb.time), q = odds + (time < 5 ? (5 - time) * 0.3 : 0) + $Math.max(0, time / (cfg.limit * 0.7) - 1) * 1.5; if(q < bestQ){ bestQ = q; best = {a: a, b: b, tier: tier, kind: mixed ? "mixed" : "fair", odds: odds, time: time}; } if(q < 0.45) break;
    }
    if(ch && best != null){ lastTiers.push(best.tier); while(lastTiers.length > 4) lastTiers.shift(); }
    if(ch && best == null){ la = lb = null; let q = [cfg.la, cfg.lb]; cfg.la = cfg.lb = ""; best = fairOne(); cfg.la = q[0]; cfg.lb = q[1]; if(best != null && !$Vars.headless) $Vars.ui.showInfoToast("These two lines cannot hit each other, so this is a battle of others", 5); return best; }
    if(!ch && best != null && best.kind == "mixed" && $Math.random() < 0.6){ let L = HELP[best.tier]; if(L != null){ best.a.push([rnd(L), 1]); best.b.push([rnd(L), 1]); } }
    return best;
}
function Set0(s){ let h = {}; this.twice = false; s.forEach(p => { if(h[p[0].n]) this.twice = true; h[p[0].n] = 1; }); }
/** bosses need not be fair: against each other, against an army, or a joke boss against anybody at all */
function bossOne(){
    let jokes = BOSS.filter($f17), real = BOSS.filter($f18), k = $Math.random(), a = null, b = null, any = $f19;
    if((k < 0.45 || real.length == 0) && jokes.length > 0){ a = rnd(jokes); let r = $Math.random(); b = r < 0.6 ? any() : [[rnd(BOSS.filter(e => e != a && (JOKES.indexOf(e.n) < 0 || e.n == "synapse-gulpo" || require("jokes").on()))), 1]]; }
    else if(real.length == 0) return fairOne();
    else{ a = rnd(real); if(k < 0.75){ let L = real.filter(e => e != a && dps(e, a) > 0 && dps(a, e) > 0); b = L.length ? [[rnd(L), 1]] : any(); } else b = any(); }
    let s = [[a, 1]]; return $Math.random() < 0.5 ? {a: s, b: b, kind: "boss"} : {a: b, b: s, kind: "boss"};
}

// ---------------------------------------------------------------- the show
let run = false, phase = "off", t = 0, fight = null, count = 0, wins = [0, 0], lastBoss = 0, S = [null, null], note = "", sub = "", hidden = false, stats = {battles: 0, orders: 0, skipped: 0, timeouts: 0, kos: 0, log: []};
const middle = () => [$Vars.world.unitWidth() / 2, $Vars.world.unitHeight() / 2], soldier = u => u != null && !u.dead && u.isAdded() && !(u.type instanceof MissileUnitType) && !(u.type.isHidden() && u.type.name != "synapse-culmination");
const TEAMS = [TA, TB];
function members(i){ let l = []; TEAMS[i].data().units.each(cons($c20(l))); return l; }
function everybody(){ return members(0).concat(members(1)); }
function sweep(){
    TEAMS.forEach($f21);
    let l = []; $Groups.bullet.each(cons($c22(l))); l.forEach($f23); let p = []; $Groups.all.each(cons($c24(p))); p.forEach($f25);
}
function place(i, side, gap){
    let c = middle(), dir = i == 0 ? -1 : 1, list = []; side.forEach($c26(list)); list.sort($f27);
    let big = list[0].hitSize, per = $Math.max(1, $Math.ceil($Math.sqrt(list.length * 2.5))), depth = 0, out = [], row = 0;
    for(let k = 0; k < list.length; k += per, row++){
        let part = list.slice(k, k + per), h = part[0].hitSize * 1.25 + 6, total = h * part.length;
        part.forEach((ty, j) => {
            let x = c[0] + dir * (gap / 2 + big / 2 + depth), y = c[1] - total / 2 + h * (j + 0.5), q = A.open(ty, x, y), u = ty.spawn(TEAMS[i], q[0], q[1]); u.rotation = i == 0 ? 0 : 180; Fx.spawn.at(u.x, u.y);
            let ai = u.controller(), v = vanguard != null && vanguard.command != null ? vanguard.command() : null; if(v != null && ai instanceof CommandAI && ty.commands.contains(v)) ai.command = v; out.push(u);
        }); depth += h;
    }
    return out;
}
const speedOf = s => { let v = 0, n = 0; s.forEach(p => { v += p[0].t.speed * p[1]; n += p[1]; }); return v / n; }, rangeOf = s => { let r = 0; s.forEach(p => { r = $Math.max(r, p[0].t.range); }); return $Math.min(r, 1600); };
function begin(){
    LOG.drop(); sweep(); GROUND.reset(); pools(); $Vars.state.rules.disableUnitCap = true; count++; stats.battles++;
    let boss = !chosen() && cfg.bosses > 0 && count - lastBoss > 1 && $Math.random() < 1 / cfg.bosses; fight = next != null ? next : boss ? bossOne() : fairOne(); next = null; if(fight == null) fight = bossOne(); if(fight.kind == "boss") lastBoss = count;
    fight.a.concat(fight.b).forEach($f28); while(recent.length > 80) recent.shift();
    // close enough to be in each other's range a few seconds after the start
    let ra = rangeOf(fight.a), rb = rangeOf(fight.b), gap = cl($Math.min(ra, rb) * 0.9 + 170 * (speedOf(fight.a) + speedOf(fight.b)), 130, 1300);
    S = [fight.a, fight.b].map($c29(gap));
    phase = "ready"; t = 0; note = ""; look(); S.forEach($f30);
}
function hold(){ S.forEach($f31); }
let quiet = 0, calls = 0, weak = 0, empty = 0, scan = 0, orderT = 0;
/** counts the hits: what every unit has lost since the last look */
function look(){
    for(let i = 0; i < 2; i++){
        let s = S[i], h = 0, lost = 0, now = {}; members(i).forEach(u => { let q = $Math.min(u.health + u.shield, 1e15), p = s.last[u.id]; now[u.id] = q; if(p !== undefined && p > q) lost += p - q; }); for(let id in s.last) if(now[id] === undefined) lost += s.last[id];
        s.last = now; s.lost = lost; s.alive = 0; for(let id in now) s.alive++;
        // the strength of a side is the health of those who began the battle; what they call or build in the meantime only keeps the side alive
        s.units.forEach(u => { if(!u.dead && u.isAdded()) h += $Math.max(0, $Math.min(u.health, u.maxHealth)); }); s.frac = s.full > 0 ? $Math.max(s.alive > 0 ? 0.02 : 0, $Math.min(1, h / s.full)) : 0;
    }
    return S[0].lost + S[1].lost;
}
/** nobody stands about: whoever has no enemy within reach walks up to the nearest one it can hit, on top of what its neural net wants; there the net takes over. The longer nobody is hit
 *  (calls), the closer they go. type.range is the reach of the shortest gun, so that all of them can fire */
let pushed = {};
const near = u => $Math.min(u.type.range > 0 ? u.type.range : 40, 1500) * [0.95, 0.65, 0.35, 0.1][$Math.min(3, calls)] + u.hitSize * 0.2;
function attack(){
    orderT = 0; let m = [members(0), members(1)];
    m.forEach($c32(m));
}
function push(){ for(let id in pushed){ let p = pushed[id], u = p[0], e = p[1]; if(u.dead || !u.isAdded() || e.dead || !e.isAdded() || u.dst(e) - e.hitSize / 2 < near(u) * 0.9){ delete pushed[id]; continue; } let v = Tmp.v1.set(e.x - u.x, e.y - u.y).setLength(u.speed()), x = v.x, y = v.y; for(let k = 0; k < 3; k++) u.movePref(Tmp.v1.set(x, y)); } }       // three steps against the net's one
const names = s => s.map($f33).join(", "), has = (s, n) => s.some($c34(n)), hue = i => "[#" + TEAMS[i].color + "]";
function finish(w, how){
    LOG.end(w, how); phase = "over"; t = 0; pushed = {}; let john = has(fight.a, JOHN) || has(fight.b, JOHN), js = has(fight.a, JOHN) ? 0 : 1;
    if(w >= 0){ wins[w]++; note = hue(w) + names(w == 0 ? fight.a : fight.b) + "[] " + ((w == 0 ? fight.a : fight.b).reduce($f35, 0) > 1 ? "win" : "wins"); sub = how; } else { note = "A draw"; sub = how; }
    if(john && (how != "" || w == js)) sub = w == js ? "Nothing personal, he assures you." : "John Mindustry is unharmed, and unimpressed.";
    if(fight.kind != "boss") [fight.a, fight.b].forEach($c36(w, how));
    save(); stats.log.push([count, fight.kind, names(fight.a) + " v " + names(fight.b), w, how, $Math.round(clock), calls, $Math.round(quiet)]); if(stats.log.length > 200) stats.log.shift();
}
let clock = 0, next = null;
function tick(dt){
    t += dt;
    if(phase == "ready"){ hold();      // nothing left over from the last battle (a late blast) may hurt anybody before it starts
         if(t > 60 * 4.5){ phase = "fight"; t = 0; clock = 0; quiet = 0; calls = 0; weak = 0; empty = 0; pushed = {}; look(); attack(); LOG.start(fight.kind, fight.tier, TEAMS, S[0].units.concat(S[1].units)); } return; }
    if(phase == "over"){ if(t > cfg.pause * 60) begin(); return; }
    if(phase != "fight") return;
    clock = t / 60; LOG.tick(dt); push(); if((scan += dt) < 10) return; let step = scan; scan = 0;
    let hits = look(); if(hits > 0) quiet = 0; else quiet += step;
    if(S[0].alive == 0 || S[1].alive == 0){ empty += step; if(empty > 90){ stats.kos++; if(S[0].alive == 0 && S[1].alive == 0) finish(-1, "Nobody is left standing"); else finish(S[0].alive > 0 ? 0 : 1, ""); } return; } empty = 0;
    // extra sure that they fight
    if((orderT += step) > 45) attack(); if(quiet > 300 * (calls + 1) && calls < 3){ calls++; stats.orders++; }
    let moved = false; S.forEach(s => { if(s.frac < s.low - 0.03){ s.low = s.frac; moved = true; } }); if(moved) weak = 0; else weak += step;
    let a = S[0].frac, b = S[1].frac, lead = $Math.abs(a - b) < 0.04 ? -1 : a > b ? 0 : 1;
    if(quiet > 1500 || weak > 2100){ stats.skipped++; finish(lead, "Neither side gets anywhere"); } else if(t > cfg.limit * 60){ stats.timeouts++; finish(lead, lead < 0 ? "Time is up" : "Time is up: the healthier side wins"); }
}
function start(){
    if($Vars.net.client() || !A.isArena()) return; A.cfg.run = false; A.clear(); run = true; count = 0; wins = [0, 0]; lastBoss = 0; phase = "over"; t = 1e9; note = ""; SPEC.show(watching); $Core.settings.put("synapse-spectator", java.lang.Boolean.TRUE);
    if(cfg.clean && !$Vars.headless){ hidden = true; $Vars.ui.hudfrag.shown = false; $Vars.ui.showInfoToast($Vars.mobile ? "Tap the score at the top for the settings and to stop" : "Click the score at the top for the settings and to stop.\nMouse wheel: zoom", 7); }
}
function stop(quietly){ if(!run) return; run = false; if(bad > 5) bad = 0; phase = "off"; fight = null; pushed = {}; SPEC.show(null); LOG.drop(); if(hidden){ hidden = false; $Vars.ui.hudfrag.shown = true; } if(!quietly){ sweep(); GROUND.reset(); } save(); }
/** what the camera looks at: both sides, and only the winners when it is over */
function watching(){ return run && fight != null ? everybody() : null; }
Events.on($EventType.WorldLoadEvent, () => stop(true)); Events.on($EventType.ResetEvent, () => stop(true));
Events.run(Trigger.update, () => { if(!run) return; return $t4(); });

// ---------------------------------------------------------------- what the audience sees. All of it stays when the buttons are hidden (key C), so that a stream can show nothing else
const outline = () => Styles.outlineLabel, px = () => $Core.graphics.getWidth() / Scl.scl(1);
function bar(i){ return extend(Element, {draw(){ let s = S[i]; if(s == null) return; let x = this.x, y = this.y, w = this.width, h = this.height, f = cl(s.frac, 0, 1), a = this.parentAlpha; $Draw.color(0.08, 0.08, 0.1, 0.8 * a); $Fill.crect(x - 2, y - 2, w + 4, h + 4); s.shown = s.shown === undefined ? 1 : s.shown + (f - s.shown) * 0.06; $Draw.color(1, 1, 1, 0.8 * a); let g = $Math.max(f, s.shown); $Fill.crect(i == 0 ? x + w * (1 - g) : x, y, w * g, h); $Draw.color(TEAMS[i].color, a); $Fill.crect(i == 0 ? x + w * (1 - f) : x, y, w * f, h); $Draw.reset(); }}); }
const clip = (s, n) => s.length > n ? s.substring(0, n - 1) + "…" : s, two = n => (n < 10 ? "0" : "") + n;
function board(p){
    let W = cl((px() - 170) / 2, 120, 380), ch = $Math.floor(W / 11);
    p.table(cons($c37(ch, W))).right();
    p.table(cons($f38)).width(110).pad(4);
    p.table(cons($c39(ch, W))).left();
}
let card = null, cardFor = "";
/** the card at the bottom: who meets whom, and who has won */
function fill(c){
    c.clear(); if(fight == null) return; let small = px() < 700, ic = small ? 40 : 64;
    if(phase == "over"){ c.table(Styles.black6, cons($c40(small))); return; }
    c.table(Styles.black6, cons($c41(ic, small)));
}
const showing = () => run && $Vars.state.isGame() && fight != null;
Events.on($EventType.ClientLoadEvent, () => { $t5(); });
function run0(f){ return new java.lang.Runnable({run: f}); }
function skip(){ if(run && phase != "over"){ phase = "over"; t = 1e9; note = ""; } }
/** a grid of all lines; the choice counts from the next battle on */
function pickLine(side, done){
    let d = new BaseDialog(side == 0 ? "Left side" : "Right side"), W = $Math.min(640, px() - 30), cols = $Math.max(2, $Math.floor(W / 150)), key = side == 0 ? "la" : "lb", w = W / cols - 8; d.addCloseButton();
    d.cont.add("Lines that only heal or build are not listed: they cannot win a battle.").width(W).wrap().color($Color.lightGray).padBottom(6).row();
    d.cont.pane(cons($c42(key, d, done, w, cols))).scrollX(false).growY(); d.show();
}
function dialog(){
    let d = new BaseDialog("Auto battles"), W = $Math.min(520, px() - 90); d.addCloseButton();
    d.cont.pane(cons($c43(W, d))).scrollX(false).growY().width(W + 44).row();
    d.cont.button("Battle log", Icon.book, Styles.flatBordert, run0($f44)).size($Math.min(W, 260), 50).padTop(6).row();
    d.cont.table(cons($c45(W, d))).padTop(8); d.show();
}
module.exports = {cfg: cfg, lines: () => lines(), pick: i => pickLine(i, $f46), worth: worth, start: start, stop: stop, skip: skip, dialog: dialog, stats: stats, bad: () => bad, running: () => run, phase: () => phase, fight: () => fight, sides: () => S, clock: () => clock, fair: () => { pools(); return fairOne(); }, boss: () => { pools(); return bossOne(); }, pools: () => { pools(); return {pool: POOL, boss: BOSS, help: HELP}; }, setNext: f => { next = f; }, names: names, wins: () => wins, records: () => record};
function $t1(k, into){ try{ $b1(k, into); }catch(e){} }
function $b1(k, into){ let s = $Core.settings.getString(k, ""); if(s && s.length > 2){ let c = JSON.parse(s); for(let q in c) into[q] = c[q]; } }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){ $Core.settings.put(KEY, JSON.stringify(cfg)); $Core.settings.put(REC, JSON.stringify(record)); }
function $t3(t, bosses){ try{ return $b3(t, bosses); }catch(x){ oops("pool " + t, x); } }
function $b3(t, bosses){
        let n = String(t.name); if(t.isHidden() || t.internal || t instanceof MissileUnitType || n == "synapse-vehicle" || t.constructor == null) return;
        let m = DATA[n], e = m != null ? {t: t, g: m[0], a: m[1]} : {t: t, g: t.canAttack && t.targetGround ? $Math.min(t.dpsEstimate, t.health * 2) : 0, a: t.canAttack && t.targetAir ? $Math.min(t.dpsEstimate, t.health * 2) : 0};
        let est = $Math.min(t.dpsEstimate, t.health) * 0.25; if(m != null){ if(e.g > 0) e.g = $Math.max(e.g, $Math.min(est, e.g * 2.5)); if(e.a > 0) e.a = $Math.max(e.a, $Math.min(est, e.a * 2.5)); }        // guns that hit rarely, but hard
        e.n = n; e.tier = tierOf(t); e.hp = t.health; e.air = t.flying; if(bosses[n] != null){ if(JOKES.indexOf(n) >= 0 || e.g + e.a > 0) BOSS.push(e); return; }
        // too weak for its size to win anything: it comes along as a helper of a mixed army
        if($Math.max(e.g, e.a) * 900 < e.hp){ (HELP[e.tier] = HELP[e.tier] || []).push(e); return; }
        TOP = $Math.max(TOP, e.tier); POOL.push(e);
    }
function $t4(){ try{ return $b4(); }catch(e){ oops("tick", e); if(bad > 5) stop(false); else { phase = "over"; t = 0; note = "On to the next battle"; sub = ""; } } }
function $b4(){ if(!$Vars.state.isGame() || !A.isArena()){ stop(true); return; } if(A.cfg.run){ stop(true); return; } if(!$Vars.state.isPaused()) tick(Time.delta); }
function $t5(){ try{ $b5(); }catch(e){ oops("screen", e); } }
function $b5(){
    BB.setQuiet($f47);  A.setShow({open: dialog, running: $f48, stop: $f49, skip: skip});
    $Vars.ui.hudGroup.fill(cons($f50));
    $Vars.ui.hudGroup.fill(cons($f51));
}
function $c6(bosses){ return t => { return $t3(t, bosses); }; }
function $c7(s){ return q => s.some($c52(q)); }
function $f8(k, name, t, L){ let T = {}, n = 0; L.forEach(e => { if(!T[e.tier]){ T[e.tier] = []; n++; } T[e.tier].push(e); }); if(n >= 4) CHOICE.push({k: k, name: name, t: t, L: T, n: n}); }
function $c9(add){ return (l, i) => { let L = POOL.filter($c53(l)); if(L.length == 0 || l[0] == "alpha") return; let face = i < 7 || l[0] == "dab" ? l[1] : l[0], t = $Vars.content.unit(face) || $Vars.content.unit("synapse-" + face); if(t != null) add(l[0], String(t.localizedName), t, L); }; }
function $f10(e){ return (e.n.indexOf("synapse-spar-") == 0); }
function $c11(k){ return l => l.k == k; }
function $c12(tier){ return e => e.tier == tier; }
function $f13(q){ return (lastTiers.indexOf(q) < 0); }
function $c14(tier){ return e => e.tier == tier && fresh(e); }
function $c15(tier, near){ return e => $Math.abs(e.tier - tier) <= (near || 0); }
function $c16(b){ return p => b.some($c54(p)); }
function $f17(e){ return (JOKES.indexOf(e.n) >= 0 && fresh(e) && (e.n == "synapse-gulpo" || require("jokes").on())); }
function $f18(e){ return (JOKES.indexOf(e.n) < 0 && fresh(e)); }
function $f19(){ let e = rnd(POOL.filter(fresh)); return [[e, int(1, CROWD[$Math.min(e.tier, 13)] + 1)]]; }
function $c20(l){ return u => { if(soldier(u)) l.push(u); }; }
function $f21(tm){ let l = []; $Groups.unit.each(cons($c55(tm, l))); l.forEach($f56); let bl = []; tm.data().buildings.each(cons($c57(bl))); bl.forEach($f58); }
function $c22(l){ return b => { l.push(b); }; }
function $f23(b){ return (b.remove()); }
function $c24(p){ return q => { if(q instanceof Packages.mindustry.gen.Fire || q instanceof Packages.mindustry.gen.Puddle) p.push(q); }; }
function $f25(q){ return (q.remove()); }
function $c26(list){ return p => { for(let k = 0; k < p[1]; k++) list.push(p[0].t); }; }
function $f27(x, y){ return (y.hitSize - x.hitSize); }
function $f28(p){ recent.push(p[0].n); }
function $c29(gap){ return (s, i) => { let l = place(i, s, gap), h = 0; l.forEach(u => { h += u.maxHealth; }); return {units: l, full: h, frac: 1, low: 1, hit: 0, last: {}}; }; }
function $f30(s){ s.frac = 1; }
function $f31(s){ return (s.units.forEach($f59)); }
function $c32(m){ return (l, i) => l.forEach($c60(m, i)); }
function $f33(p){ return ((p[1] > 1 ? p[1] + "x " : "") + p[0].t.localizedName); }
function $c34(n){ return p => p[0].n == n; }
function $f35(n, p){ return (n + p[1]); }
function $c36(w, how){ return (s, i) => s.forEach($c61(w, i, how)); }
function $c37(ch, W){ return l => { l.label(prov($c62(ch))).style(outline()).right().row(); l.add(bar(0)).size(W, 14).padTop(3); }; }
function $f38(m){ m.label(prov($f63)).style(outline()).row(); m.label(prov($f64)).style(outline()); }
function $c39(ch, W){ return l => { l.label(prov($c65(ch))).style(outline()).left().row(); l.add(bar(1)).size(W, 14).padTop(3); }; }
function $c40(small){ return b => { b.margin(12); b.add(note).style(outline()).get().setFontScale(small ? 1.1 : 1.5); if(sub != ""){ b.row(); b.add(sub).color($Color.lightGray).padTop(4); } }; }
function $c41(ic, small){ return b => { b.margin(12);
        let side = $c66(b, ic, small);
        side(fight.a, 0); b.table(cons($c67(small))).pad(8); side(fight.b, 1); }; }
function $c42(key, d, done, w, cols){ return p => { let i = 0, b = (k, name, t, n) => { let q = new Button(Styles.flatTogglet); q.setChecked(cfg[key] == k); q.margin(6); if(t != null) q.image(t.uiIcon).size(40).scaling(Scaling.fit).row(); else q.image(Icon.refresh).size(40).row(); q.add(name).row(); q.add("[lightgray]" + n).get().setFontScale(0.8); q.clicked(run0($c68(key, k, d, done))); p.add(q).size(w, 104).pad(3); if(++i % cols == 0) p.row(); };
        b("", "Any line", null, "a surprise"); lines().forEach($c69(b)); }; }
function $c43(W, d){ return p => { p.margin(4, 12, 4, 28);
        p.add("Battle after battle runs by itself, with a camera that follows the fight. Both sides are of the same tier and about equally strong. Now and then a boss turns up, and then nothing is fair.").width(W).wrap().color($Color.lightGray).padBottom(10).row();
        p.table(cons($c70(W, d))).padTop(2).row();
        p.add("Tap a side to choose which line fights there. Different tiers of it take turns, always the same tiers on both sides, and the numbers even out the rest. Bosses only come when both sides say any line.").width(W).wrap().color($Color.lightGray).padTop(6).padBottom(6).left().row();
        let row = $c71(p, W);
        row("Longest battle", "limit", 20, 300, 10, $f72); row("Boss battles", "bosses", 0, 30, 1, $f73); row("Pause after a battle", "pause", 2, 20, 1, $f74);
        p.check("Hide the game's buttons while it runs", cfg.clean, new Boolc({get: $f75})).left().padTop(10).row(); p.add("Tap the score at the top to come back here. Mouse wheel or two fingers: zoom.").width(W).wrap().color($Color.lightGray).left().padTop(4).row();
    }; }
function $f44(){ return (LOG.dialog()); }
function $c45(W, d){ return q => { let w = $Math.min(160, W / 3 - 8); q.button(run ? "Stop" : "Start", Styles.flatBordert, run0($c76(d))).size(w, 50).pad(4); q.button("Next battle", Styles.flatBordert, run0($c77(d))).size(w, 50).pad(4).disabled(boolf($f78)); q.button("Forget records", Styles.flatBordert, run0($f79)).size(w, 50).pad(4); }; }
function $f46(){}
function $f47(){ return (run); }
function $f48(){ return (run); }
function $f49(){ return (stop(false)); }
function $f50(q){ q.top(); q.visibility = boolp(showing); let m0 = -1; q.update(run0(() => { let m = ($Vars.mobile ? 66 : 8) + ($Vars.ui.hudfrag.shown && px() < 1530 ? 150 : 0); if(m != m0){ m0 = m; q.marginTop(m); q.invalidateHierarchy(); } })); let p = new Table(Styles.black3); p.margin(8); q.add(p); board(p); p.touchable = Touchable.enabled; p.clicked(run0($f80)); /* not clear(): that would take the click away too */ Events.on($EventType.ResizeEvent, $c81(p)); }
function $f51(q){ q.bottom(); q.marginBottom(70); q.touchable = Touchable.disabled; card = q; q.visibility = boolp($f82); q.update(run0($c83(q))); }
function $c52(q){ return p => dps(p[0], q[0]) > 0; }
function $c53(l){ return e => l.indexOf(e.n.replace("synapse-", "")) >= 0; }
function $c54(p){ return q => p[0] == q[0]; }
function $c55(tm, l){ return u => { if(u.team == tm && !u.isPlayer()) l.push(u); }; }
function $f56(u){ return (u.remove()); }
function $c57(bl){ return b => { bl.push(b); }; }
function $f58(b){ if(b.tile != null && b.isAdded()) b.tile.setNet(Blocks.air); }
function $f59(u){ if(!u.dead && u.isAdded()){ u.apply($StatusEffects.disarmed, 12); u.apply($StatusEffects.unmoving, 12); u.apply($StatusEffects.invincible, 12); } }
function $c60(m, i){ return u => { let best = null, bd = 1e12; m[1 - i].forEach(e => { let can = e.isFlying() ? u.type.targetAir : u.type.targetGround, d = u.dst(e) - e.hitSize / 2 + (can ? 0 : 1e6); if(d < bd){ bd = d; best = e; } }); if(best != null && bd > near(u) * 1.15) pushed[u.id] = [u, best]; }; }
function $c61(w, i, how){ return p => { let r = record[p[0].n] || (record[p[0].n] = {w: 0, l: 0, a: 1}); if(w < 0) return; if(w == i) r.w++; else r.l++; let k = how == "" ? 1.12 : 1.05; r.a = $Math.round(cl((r.a || 1) * (w == i ? k : 1 / k), 0.3, 3.3) * 1000) / 1000; }; }
function $c62(ch){ return () => fight == null ? "" : hue(0) + clip(names(fight.a), ch); }
function $f63(){ return ("[accent]" + wins[0] + " : " + wins[1]); }
function $f64(){ let s = phase == "fight" ? $Math.max(0, $Math.ceil(cfg.limit - clock)) : cfg.limit; return $Math.floor(s / 60) + ":" + two(s % 60); }
function $c65(ch){ return () => fight == null ? "" : hue(1) + clip(names(fight.b), ch); }
function $c66(b, ic, small){ return (s, i) => b.table(cons($c84(s, ic, i, small))).width(small ? 190 : 330); }
function $c67(small){ return m => { m.add("VS").style(outline()).get().setFontScale(small ? 1.2 : 1.8); m.row(); m.add(fight.kind == "boss" ? "[scarlet]Boss battle" : "[lightgray]Tier " + fight.tier).padTop(2); }; }
function $c68(key, k, d, done){ return () => { cfg[key] = k; lastTiers = []; save(); d.hide(); done(); }; }
function $c69(b){ return l => b(l.k, l.name, l.t, l.n + " tiers"); }
function $c70(W, d){ return q => { let w = (W - 70) / 2, side = $c85(d, q, w); side(0); q.add("VS").width(60).get().setAlignment(Align.center); side(1); }; }
function $c71(p, W){ return (label, k, min, max, step, fmt) => { let s = new Slider(min, max, step, false), l = new Label(""), show = $c86(l, label, fmt, k); s.setValue(cfg[k]); show(); s.changed(run0($c87(k, s, show))); p.add(l).left().width(W).wrap().padTop(6).row(); p.add(s).width(W).height(40).row(); }; }
function $f72(v){ return (v + " s, then the healthier side wins"); }
function $f73(v){ return (v == 0 ? "never" : v == 1 ? "as often as possible" : "about one in " + v); }
function $f74(v){ return (v + " s"); }
function $f75(v){ cfg.clean = v; save(); if(run && v != hidden){ hidden = v; $Vars.ui.hudfrag.shown = !v; } }
function $c76(d){ return () => { if(run) stop(false); else start(); d.hide(); }; }
function $c77(d){ return () => { skip(); d.hide(); }; }
function $f78(b){ return (!run); }
function $f79(){ record = {}; save(); }
function $f80(){ return (dialog()); }
function $c81(p){ return () => { p.clearChildren(); board(p); }; }
function $f82(){ return (showing() && (phase == "ready" || phase == "over" && note != "")); }
function $c83(q){ return () => { let k = count + phase; if(k != cardFor){ cardFor = k; fill(q); } }; }
function $c84(s, ic, i, small){ return q => { q.table(cons($c88(s, ic))).row(); q.add(hue(i) + clip(names(s), small ? 24 : 40)).style(outline()).padTop(3).row(); let r = s.length == 1 ? record[s[0][0].n] : null; q.add(r != null && r.w + r.l > 0 ? "[lightgray]" + r.w + " won, " + r.l + " lost" : "[lightgray]first time here").get().setFontScale(0.8); }; }
function $c85(d, q, w){ return i => { let l = lineOf(i == 0 ? cfg.la : cfg.lb), b = new Button(Styles.flatBordert); b.margin(8); b.image(l != null ? l.t.uiIcon : Icon.refresh).size(36).scaling(Scaling.fit).padRight(8); b.add(hue(i) + (l != null ? l.name : "Any line")).growX().left(); b.clicked(run0($c89(i, d))); q.add(b).size(w, 58); }; }
function $c86(l, label, fmt, k){ return () => l.setText("[lightgray]" + label + ":[] " + fmt(cfg[k])); }
function $c87(k, s, show){ return () => { cfg[k] = $Math.round(s.getValue()); show(); save(); }; }
function $c88(s, ic){ return r => s.slice(0, 4).forEach($c90(r, ic)); }
function $c89(i, d){ return () => pickLine(i, $c91(d)); }
function $c90(r, ic){ return p => { r.image(p[0].t.uiIcon).size(ic).scaling(Scaling.fit).pad(3); if(p[1] > 1) r.add("x" + p[1]).style(outline()).padRight(6); }; }
function $c91(d){ return () => { d.hide(); dialog(); }; }
})();
