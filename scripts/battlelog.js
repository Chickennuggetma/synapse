// v18.7 (user: "Add a log for the arena mode that logs down who wins, how many units there are, and just a bunch of information like that, and stores it in a text file, but you can like open it up in
// the mod and look through it. there should be a compact mode that shows the essential information ... And then you can expand the menu to show the specifics of the battle, like how much damage was
// taken by each unit. This should be helpful in balancing the units against each other").
//   While a battle runs (auto battles and battles set up by hand) every unit has an account: damage taken, damage dealt, kills, healing, when it died. Every bullet hit is booked to the unit that
//   fired it; what a unit loses without a bullet (beams, blades, fire, abilities) is booked to the other side, and to a unit when that side has only one, or only one kind.
//   Two files in the game's folder: synapse-battle-log.txt to read, synapse-battle-log-data.txt (one battle a line) for the window in the game. At 6 MB a file becomes "-old" and a new one starts.
const $Vars = Vars, $Math = Math, $EventType = EventType, $Core = Core;
(function(){
const TXT = "synapse-battle-log.txt", RAW = "synapse-battle-log-data.txt", MAX = 6 * 1024 * 1024, SHOW = 400;
const file = n => $Vars.dataDirectory.child(n), rd = v => $Math.round(v), two = n => (n < 10 ? "0" : "") + n;
let cur = null, scan = 0, list = null, bad = 0, total = 0;
const oops = (n, e) => { if(bad++ < 8) Log.err("[Synapse] battle log " + n + ": " + e + " " + (e.lineNumber || "")); };
const counts = u => u != null && !(u.type instanceof MissileUnitType) && !(u.type.isHidden() && u.type.name != "synapse-culmination"), life = u => u.dead ? 0 : $Math.max(0, $Math.min(u.health + u.shield, 1e15));

// ---------------------------------------------------------------- the accounts
/** teams: the sides; own: the units that begin the battle (all others are "called in" during it) */
function start(kind, tier, teams, own){
    cur = {kind: kind, tier: tier || 0, at: Date.now(), time: 0, teams: teams, sides: teams.map($f9), acc: {}, own: {}, n: 0}; (own || []).forEach($f10); scan = 0; look(); return cur;
}
function account(u, i){
    let a = cur.acc[u.id]; if(a !== undefined) return a; let q = life(u);
    return cur.acc[u.id] = {u: u, i: i, name: String(u.type.name), own: cur.own[u.id] === true, max: u.maxHealth, last: q, taken: 0, healed: 0, dealt: 0, kills: 0, died: -1, born: cur.time, end: q, k: cur.n++};
}
const sideOf = team => { for(let i = 0; i < cur.teams.length; i++) if(cur.teams[i] == team) return i; return -1; };
/** the unit behind a bullet: shells fired by missiles and helpers lead back to whoever sent them */
function shooter(b){ let o = b.owner; for(let k = 0; k < 4 && o != null; k++){ if(o instanceof Unit){ if(cur.acc[o.id] !== undefined) return cur.acc[o.id]; let c = o.controller(); if(c != null && c.shooter != null) o = c.shooter; else return null; }else return null; } return null; }
function book(a, by){ let q = life(a.u); if(q < a.last){ let d = a.last - q; a.taken += d; if(by != null && by.i != a.i){ by.dealt += d; if(q <= 0 && !a.fell){ a.fell = true; by.kills++; } } else return d; }else if(q > a.last) a.healed += q - a.last; a.last = q; return 0; }
Events.on($EventType.UnitDamageEvent, e => {
    if(cur == null || bad > 7) return; return $t1(e);
});
/** damage without a bullet, or one whose owner nobody knows */
function stray(a, d){
    let kinds = null, l = []; for(let id in cur.acc){ let b = cur.acc[id]; if(b.i != a.i && b.died < 0 && !b.fell){ if(kinds == null) kinds = b.name; else if(kinds != b.name) kinds = false; l.push(b); } }
    if(kinds && l.length > 0) l.forEach($c11(d, l)); else cur.sides[a.i].rest += d; if(a.last <= 0 && !a.fell && l.length == 1){ a.fell = true; l[0].kills++; }
}
function look(){
    let now = {}; cur.teams.forEach($c12(now));
    for(let id in cur.acc){ let a = cur.acc[id]; if(a.died >= 0 || now[id] !== undefined) continue; a.died = cur.time; a.end = 0; if(a.last > 0 && a.u.dead){ let d = a.last; a.taken += d; a.last = 0; stray(a, d); } }
}
function tick(dt){ if(cur == null) return; cur.time += dt / 60; if((scan += dt) >= 10){ scan = 0; $t2(); } }
/** the battle is over: winner (a side, or -1), and why */
function end(w, how){
    if(cur == null) return null; let c = cur; $t3(); cur = null;
    { let has = {}, n = 0; for(let id in c.acc) if(c.acc[id].own && !has[c.acc[id].i]){ has[c.acc[id].i] = true; n++; } if(n < 2) return null; }        // one side alone is no battle
    return $t4(c, w, how);
}
Events.on($EventType.WorldLoadEvent, () => { cur = null; }); Events.on($EventType.ResetEvent, () => { cur = null; });

// ---------------------------------------------------------------- the files
const typeOf = n => $Vars.content.unit(n), nameOf = n => { let t = typeOf(n); return t == null ? n : String(t.localizedName); }, teamName = id => { let n = String(Team.get(id).localized()); return n.charAt(0).toUpperCase() + n.substring(1); };
const army = s => s.army.map($f13).join(" + "), headsOf = s => s.army.reduce($f14, 0);
const big = v => { let s = String(rd(v)), o = ""; while(s.length > 3){ o = "," + s.substring(s.length - 3) + o; s = s.substring(0, s.length - 3); } return s + o; }, short = v => v >= 1e9 ? rd(v / 1e8) / 10 + "B" : v >= 1e6 ? rd(v / 1e5) / 10 + "M" : v >= 1e4 ? rd(v / 1e3) + "k" : v >= 1e3 ? rd(v / 100) / 10 + "k" : "" + rd(v);
const stamp = at => { let d = new Date(at); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) + " " + two(d.getHours()) + ":" + two(d.getMinutes()); }, padL = (s, n) => { s = String(s); while(s.length < n) s = " " + s; return s; }, padR = (s, n) => { s = String(s); while(s.length < n) s += " "; return s; };
const KIND = {fair: "even battle", mixed: "mixed armies", boss: "boss battle", manual: "own battle"}, clean = s => String(s).replace(/\[[^\]]*\]/g, "");
const dealt = s => s.units.reduce($f15, 0) + s.helpers.reduce($f16, 0) + (s.rest || 0);
function text(r){
    let o = "Battle " + r.n + "   " + stamp(r.at) + "   " + (KIND[r.kind] || r.kind) + (r.tier > 0 ? ", tier " + r.tier : "") + ", " + r.sec + " s\n";
    o += "  " + r.sides.map($f17).join("   vs   ") + "\n";
    o += "  Winner: " + (r.w < 0 ? "nobody" : teamName(r.sides[r.w].team) + " (" + r.sides[r.w].alive + " of " + headsOf(r.sides[r.w]) + " left, " + rd(r.sides[r.w].left * 100) + "% of their health)") + (r.how != "" ? "   " + clean(r.how) : "") + "\n";
    r.sides.forEach(s => {
        o += "  " + teamName(s.team) + "   health " + big(s.full) + "   dealt " + big(dealt(s)) + "   took " + big(s.took) + "\n" + "      " + padR("unit", 24) + padL("health", 14) + padL("took", 14) + padL("dealt", 14) + padL("kills", 7) + padL("healed", 12) + "   end\n";
        s.units.forEach(u => { o += "      " + padR(nameOf(u[0]), 24) + padL(big(u[1]), 14) + padL(big(u[2]), 14) + padL(big(u[3]), 14) + padL(u[4], 7) + padL(big(u[5]), 12) + "   " + (u[6] < 0 ? "alive, " + big(u[7]) + " health" : "died after " + u[6] + " s") + "\n"; });
        s.helpers.forEach(u => { o += "      " + padR("called in: " + u[1] + "x " + nameOf(u[0]), 38) + padL(big(u[2]), 14) + padL(big(u[3]), 14) + padL(u[4], 7) + "\n"; }); if(s.rest > 0) o += "      beams, blades and the like, by several kinds at once: " + big(s.rest) + " dealt\n";
    });
    return o + "\n";
}
function number(){ if(total == 0) total = parseInt($Core.settings.getInt("synapse-battle-count", 0)); total++; $Core.settings.put("synapse-battle-count", new java.lang.Integer(total)); return total; }
function add(n, s){ let f = file(n); if(f.exists() && f.length() > MAX) f.moveTo(file(n.replace(".txt", "-old.txt"))); f.writeString(s, true); }
function write(r){ if(list != null){ list.push(r); if(list.length > SHOW) list.shift(); } $t5(r); }
function read(){
    if(list != null) return list; list = []; try{ let f = file(RAW); if(!f.exists()) return list; let l = String(f.readString()).split("\n"); for(let i = $Math.max(0, l.length - SHOW - 1); i < l.length; i++) if(l[i].length > 2) $t6(l, i); }catch(e){ oops("read", e); } return list;
}
function wipe(){ list = []; [TXT, RAW].forEach($f18); }

// ---------------------------------------------------------------- how each unit does over all battles in the list
function table(){
    let by = {}, l = []; read().forEach($c19(by));
    for(let k in by) l.push(by[k]); return l;
}

// ---------------------------------------------------------------- the window
const run0 = f => new java.lang.Runnable({run: f}), wide = () => $Core.graphics.getWidth() / Scl.scl(1), hue = id => "[#" + Team.get(id).color + "]";
let open = {}, tab = "battles", query = "", sort = "rate", many = 40;
function icons(t, s, sz, most){ s.army.slice(0, most).forEach($c20(t, sz)); if(s.army.length > most) t.add("+" + (s.army.length - most)); }
/** the specifics of one battle */
function details(t, r, W){
    let small = W < 620, cell = $f21, cw = small ? 52 : 78, first = W - (small ? 4 : 5) * cw - (small ? 82 : 160) - 30;
    t.add("[lightgray]" + stamp(r.at) + "   " + (KIND[r.kind] || r.kind) + (r.how != "" ? "   " + clean(r.how) : "")).left().width(W - 20).wrap().padBottom(4).row();
    r.sides.forEach($c22(t, r, small, W, cell, first, cw));
}
function battles(p, W, again){
    let l = read().slice().reverse(); if(query != "") l = l.filter($f23);
    if(l.length == 0){ p.add(query != "" ? "No battle with a unit of that name." : "No battles yet. Every battle in the Unit Arena is written down here.").color(Color.lightGray).pad(30).width(W).wrap(); return; }
    let small = W < 620, ic = small ? 24 : 32, sw = (W - (small ? 100 : 190)) / 2;
    l.slice(0, many).forEach($c24(p, W, small, ic, sw));
    if(l.length > many) p.button("Show more (" + (l.length - many) + ")", Styles.flatBordert, run0($c25(again))).size(220, 44).pad(8).row();
}
const SORTS = {rate: ["Wins", q => q.wins + q.loss > 0 ? q.wins / (q.wins + q.loss) + q.fights * 1e-6 : -1], fights: ["Battles", q => q.fights], dealt: ["Dealt", q => q.hp > 0 ? q.dealt / q.hp : 0], took: ["Survival", q => q.n > 0 ? q.sec / q.n : 0]};
function units(p, W, again){
    let l = table(); if(query != "") l = l.filter($f26); if(l.length == 0){ p.add("Nothing here yet.").color(Color.lightGray).pad(30); return; } l.sort($f27);
    let small = W < 620, cw = small ? 66 : 105, first = W - (small ? 4 : 5) * cw - 16, cell = $c28(cw);
    p.table(cons($c29(again, small))).left().row(); p.add("[lightgray]Dealt: damage dealt per point of own health, so big and small units can be compared. Many wins and a high number mean too strong for its tier.").width(W).wrap().padBottom(6).row();
    p.table(cons(q => { q.left(); q.add("[gray]unit").width(first).left(); ["battles", "won", "dealt", "survival"].concat(small ? [] : ["kills"]).forEach($c30(cell, q)); q.row();
        l.forEach($c31(q, first, cell, small)); })).left();
}
function dialog(){
    let d = new BaseDialog("Battle log"), W = $Math.min(900, wide() - 40), body = new Table(), pane = null; d.addCloseButton(); body.top();
    let fill = () => { body.clearChildren(); $t7(body, W, later); }, later = $c32(fill);
    d.cont.table(cons($c33(W, later))).row();
    pane = d.cont.pane(body).scrollX(false).grow().get(); d.cont.row(); d.cont.add("[lightgray]Text file: " + file(TXT).path()).width(W).wrap().padTop(4).row();
    if(!$Vars.mobile) d.buttons.button("Open folder", Icon.folder, run0($f34)).size(210, 64);
    d.buttons.button("Copy text", Icon.copy, run0($f35)).size(210, 64);
    d.buttons.button("Clear", Icon.trash, run0($c36(fill))).size(160, 64);
    fill(); d.show(); return {expand: $c37(fill), tab: $c38(fill), pane: pane};
}
module.exports = {start: start, tick: tick, end: end, running: () => cur != null, current: () => cur, dialog: dialog, read: read, text: text, table: table, wipe: wipe, file: () => file(TXT), bad: () => bad, sent: u => { if(cur != null){ cur.own[u.id] = true; let a = cur.acc[u.id]; if(a !== undefined) a.own = true; } }, forget: () => { list = null; }, drop: () => { cur = null; }};
function $t1(e){ try{ return $b1(e); }catch(x){ oops("hit", x); } }
function $b1(e){ let u = e.unit, i = sideOf(u.team); if(i < 0) return; let a = cur.acc[u.id]; if(a === undefined){ if(!counts(u)) return; a = account(u, i); } let d = book(a, e.bullet == null ? null : shooter(e.bullet)); if(d > 0){ a.last -= d; stray(a, d); } }
function $t2(){ try{ $b2(); }catch(e){ oops("look", e); } }
function $b2(){ look(); }
function $t3(){ try{ $b3(); }catch(e){ oops("last look", e); } }
function $b3(){ look(); }
function $t4(c, w, how){ try{ return $b4(c, w, how); }catch(e){ oops("end", e); return null; } }
function $b4(c, w, how){
        let sides = c.teams.map($c39(c));
        sides.forEach($c40(sides, c));      // what this side dealt without anybody's name on it
        let r = {n: number(), at: c.at, kind: c.kind, tier: c.tier, sec: rd(c.time * 10) / 10, w: w, how: how || "", sides: sides}; write(r); return r;
    }
function $t5(r){ try{ $b5(r); }catch(e){ oops("write", e); } }
function $b5(r){ add(TXT, text(r)); add(RAW, JSON.stringify(r) + "\n"); }
function $t6(l, i){ try{ $b6(l, i); }catch(e){} }
function $b6(l, i){ list.push(JSON.parse(l[i])); }
function $t7(body, W, later){ try{ $b7(body, W, later); }catch(e){ oops("window", e); body.add("" + e); } }
function $b7(body, W, later){ if(tab == "battles") battles(body, W, later); else units(body, W, later); }
function $t8(){ try{ $b8(); }catch(e){ $Vars.ui.showInfoToast("The folder could not be opened", 3); } }
function $b8(){ if(!file(TXT).exists()) file(TXT).writeString(""); $Core.app.openFolder($Vars.dataDirectory.absolutePath()); }
function $f9(){ return ({rest: 0}); }
function $f10(u){ cur.own[u.id] = true; }
function $c11(d, l){ return b => { b.dealt += d / l.length; }; }
function $c12(now){ return (tm, i) => { tm.data().units.each(cons($c41(i, now))); }; }
function $f13(p){ return ((p[1] > 1 ? p[1] + "x " : "") + nameOf(p[0])); }
function $f14(n, p){ return (n + p[1]); }
function $f15(n, u){ return (n + u[3]); }
function $f16(n, u){ return (n + u[3]); }
function $f17(s){ return (teamName(s.team) + ": " + army(s)); }
function $f18(n){ let f = file(n); if(f.exists()) f.delete(); let o = file(n.replace(".txt", "-old.txt")); if(o.exists()) o.delete(); }
function $c19(by){ return r => { if(r.sides.length != 2) return; r.sides.forEach($c42(by, r)); }; }
function $c20(t, sz){ return p => { let ty = typeOf(p[0]); if(ty != null) t.image(ty.uiIcon).size(sz).scaling(Scaling.fit).pad(1); if(p[1] > 1) t.add("x" + p[1]).padRight(5); }; }
function $f21(q, s, w, left){ return (q.add(s).width(w).get().setAlignment(left ? Align.left : Align.right)); }
function $c22(t, r, small, W, cell, first, cw){ return (s, i) => { t.table(cons($c43(s, r, i, small, W, cell, first, cw))).left().row(); }; }
function $f23(r){ return (r.sides.some($f44)); }
function $c24(p, W, small, ic, sw){ return r => { let cellT = new Table(); p.add(cellT).width(W).padBottom(4).row();
        let fill = () => { cellT.clearChildren(); let head = cellT.button(cons($c45(r, small, ic, sw)), Styles.flati, run0(() => { open[r.n] = !open[r.n]; $Core.app.post(run0(fill)); })).growX(); head.row(); if(open[r.n]) cellT.table(Styles.black5, cons($c46(r, W))).growX().row(); };
        fill(); }; }
function $c25(again){ return () => { many += 60; again(); }; }
function $f26(q){ return (nameOf(q.name).toLowerCase().indexOf(query) >= 0); }
function $f27(a, b){ return (SORTS[sort][1](b) - SORTS[sort][1](a)); }
function $c28(cw){ return (q, s) => q.add(s).width(cw).get().setAlignment(Align.right); }
function $c29(again, small){ return t => { t.left(); for(let k in SORTS){ let kk = k; t.button((sort == k ? "[accent]" : "") + SORTS[k][0], Styles.flatt, run0($c47(kk, again))).size(small ? 80 : 110, 36).pad(2); } }; }
function $c30(cell, q){ return h => cell(q, "[gray]" + h); }
function $c31(q, first, cell, small){ return u => { let ty = typeOf(u.name), done = u.wins + u.loss, rate = done > 0 ? u.wins / done : -1; q.table(cons($c48(ty, u, first))).width(first).left();
            cell(q, "" + u.fights); cell(q, rate < 0 ? "[gray]-" : (rate > 0.65 ? "[scarlet]" : rate < 0.35 ? "[sky]" : "[green]") + rd(rate * 100) + "%"); cell(q, u.hp > 0 ? "" + rd(u.dealt / u.hp * 100) / 100 : "-"); cell(q, u.n > 0 ? rd(u.sec / u.n) + " s" : "-"); if(!small) cell(q, "" + u.kills); q.row(); }; }
function $c32(fill){ return () => $Core.app.post(run0(fill)); }
function $c33(W, later){ return t => { let w = $Math.min(150, W / 3 - 10);
        [["battles", "Battles"], ["units", "Units"]].forEach($c49(t, later, w));
        t.field(query, cons($c50(later))).width(w).padLeft(8).get().setMessageText("Unit name");
    }; }
function $f34(){ $t8(); }
function $f35(){ let l = read().slice(-60); $Core.app.setClipboardText(l.map(text).join("")); $Vars.ui.showInfoToast("The last " + l.length + " battles are in the clipboard", 3); }
function $c36(fill){ return () => $Vars.ui.showConfirm("Clear the battle log?", "All battles and both files are deleted.", run0($c51(fill))); }
function $c37(fill){ return n => { open[n] = true; fill(); }; }
function $c38(fill){ return k => { tab = k; fill(); }; }
function $c39(c){ return (tm, i) => {
            let l = []; for(let id in c.acc) if(c.acc[id].i == i) l.push(c.acc[id]); l.sort($f52);
            let own = {}, order = [], full = 0, left = 0, alive = 0; l.forEach(a => { if(a.own){ if(own[a.name] === undefined){ own[a.name] = 0; order.push(a.name); } own[a.name]++; full += a.max; left += a.died < 0 ? $Math.min(a.max, a.end) : 0; if(a.died < 0) alive++; } });
            let units = l.filter($f53).slice(0, 80).map($f54), more = {}; l.filter($f55).forEach($c56(more));
            let helpers = []; for(let k in more) helpers.push(more[k]); let took = l.reduce($f57, 0);
            return {team: tm.id, army: order.map($c58(own)), full: rd(full), left: full > 0 ? rd(left / full * 1000) / 1000 : 0, alive: alive, took: rd(took), units: units, helpers: helpers, rest: 0};
        }; }
function $c40(sides, c){ return (s, i) => { sides.forEach($c59(i, sides, s, c)); }; }
function $c41(i, now){ return u => { if(!counts(u) || u.dead || !u.isAdded()) return; let a = account(u, i), d = book(a, null); if(d > 0){ a.last -= d; stray(a, d); } a.end = a.last; now[u.id] = 1; }; }
function $c42(by, r){ return (s, i) => { s.army.forEach($c60(by, r, i, s)); }; }
function $c43(s, r, i, small, W, cell, first, cw){ return q => { q.left(); q.defaults().padTop(1);
        q.add(hue(s.team) + teamName(s.team) + "[]" + (r.w == i ? "  [accent]won[]" : "") + "  [lightgray]" + short(s.full) + " health, dealt " + short(dealt(s)) + ", took " + short(s.took) + ", " + rd(s.left * 100) + "% left").colspan(small ? 6 : 7).left().width(W - 24).wrap().padTop(6).row();
        cell(q, "[gray]unit", first, true); cell(q, "[gray]health", cw); cell(q, "[gray]took", cw); cell(q, "[gray]dealt", cw); cell(q, "[gray]kills", cw); if(!small) cell(q, "[gray]healed", cw); cell(q, "[gray]end", small ? 82 : 160); q.row();
        s.units.forEach($c61(q, first, cell, cw, small));
        s.helpers.forEach($c62(cell, q, first, cw, small));
        if(s.rest > 0){ q.add("[lightgray]" + short(s.rest) + " more dealt by beams, blades and the like").colspan(small ? 6 : 7).left().row(); }
    }; }
function $f44(s){ return (s.army.some($f63)); }
function $c45(r, small, ic, sw){ return b => { b.margin(6); b.left();
                b.table(cons($c64(r))).width(small ? 56 : 80).left();
                r.sides.slice(0, 2).forEach($c65(r, b, ic, small, sw));
                if(r.sides.length > 2) b.add("+" + (r.sides.length - 2)); b.add().growX(); b.image(open[r.n] ? Icon.upOpen : Icon.downOpen).size(20).padRight(small ? 0 : 8);
            }; }
function $c46(r, W){ return q => { q.margin(10); q.left(); details(q, r, W); }; }
function $c47(kk, again){ return () => { sort = kk; again(); }; }
function $c48(ty, u, first){ return n => { n.left(); if(ty != null) n.image(ty.uiIcon).size(28).scaling(Scaling.fit).padRight(6); n.add(nameOf(u.name)).width(first - 36).ellipsis(true); }; }
function $c49(t, later, w){ return k => { t.button(k[1], Styles.flatTogglet, run0($c66(k, later))).size(w, 44).pad(2).checked(boolf($c67(k))); }; }
function $c50(later){ return s => { query = String(s).toLowerCase(); later(); }; }
function $c51(fill){ return () => { wipe(); fill(); }; }
function $f52(a, b){ return ((b.own ? 1 : 0) - (a.own ? 1 : 0) || b.max - a.max || (a.name < b.name ? -1 : a.name > b.name ? 1 : a.k - b.k)); }
function $f53(a){ return (a.own); }
function $f54(a){ return ([a.name, rd(a.max), rd(a.taken), rd(a.dealt), a.kills, rd(a.healed), a.died < 0 ? -1 : rd(a.died * 10) / 10, rd(a.end)]); }
function $f55(a){ return (!a.own); }
function $c56(more){ return a => { let m = more[a.name] || (more[a.name] = [a.name, 0, 0, 0, 0]); m[1]++; m[2] += rd(a.taken); m[3] += rd(a.dealt); m[4] += a.kills; }; }
function $f57(s, a){ return (s + a.taken); }
function $c58(own){ return n => [n, own[n]]; }
function $c59(i, sides, s, c){ return (o, j) => { if(j != i && sides.length == 2) s.rest = rd(c.sides[j].rest); }; }
function $c60(by, r, i, s){ return p => {
        let q = by[p[0]] || (by[p[0]] = {name: p[0], fights: 0, wins: 0, loss: 0, took: 0, dealt: 0, hp: 0, kills: 0, sec: 0, n: 0}); q.fights++; if(r.w == i) q.wins++; else if(r.w >= 0) q.loss++;
        s.units.forEach($c68(p, q, r)); }; }
function $c61(q, first, cell, cw, small){ return u => { let ty = typeOf(u[0]); q.table(cons($c69(ty, u, first))).width(first).left();
            cell(q, short(u[1]), cw); cell(q, "[scarlet]" + short(u[2]), cw); cell(q, "[accent]" + short(u[3]), cw); cell(q, "" + u[4], cw); if(!small) cell(q, u[5] > 0 ? "[green]" + short(u[5]) : "[gray]0", cw); cell(q, u[6] < 0 ? "[green]" + (u[1] > 0 ? $Math.min(100, rd(u[7] / u[1] * 100)) : 0) + "% left" : "[lightgray]" + (small ? "" : "died at ") + u[6] + " s", small ? 82 : 160); q.row(); }; }
function $c62(cell, q, first, cw, small){ return u => { cell(q, "[lightgray]+ " + u[1] + "x " + nameOf(u[0]) + " called in", first + cw, true); q.getCells().peek().colspan(2); cell(q, "[scarlet]" + short(u[2]), cw); cell(q, "[accent]" + short(u[3]), cw); cell(q, "" + u[4], cw); if(!small) cell(q, "", cw); cell(q, "", small ? 82 : 160); q.row(); }; }
function $f63(a){ return (nameOf(a[0]).toLowerCase().indexOf(query) >= 0); }
function $c64(r){ return a => { a.add("[lightgray]#" + r.n).left().row(); a.add("[gray]" + rd(r.sec) + " s").left(); }; }
function $c65(r, b, ic, small, sw){ return (s, i) => { let won = r.w == i; b.table(cons($c70(s, ic, small, sw, r, won))).width(sw).left(); }; }
function $c66(k, later){ return () => { tab = k[0]; later(); }; }
function $c67(k){ return b => tab == k[0]; }
function $c68(p, q, r){ return u => { if(u[0] != p[0]) return; q.n++; q.hp += u[1]; q.took += u[2]; q.dealt += u[3]; q.kills += u[4]; q.sec += u[6] < 0 ? r.sec : u[6]; }; }
function $c69(ty, u, first){ return n => { n.left(); if(ty != null) n.image(ty.uiIcon).size(22).scaling(Scaling.fit).padRight(4); n.add(nameOf(u[0])).width(first - 28).ellipsis(true); }; }
function $c70(s, ic, small, sw, r, won){ return q => { q.left(); q.table(cons($c71(s, ic, small))).left().row(); q.add(hue(s.team) + army(s)).width(sw - 8).ellipsis(true).left().row(); q.add(r.w < 0 ? "[lightgray]draw, " + rd(s.left * 100) + "% left" : won ? "[accent]WON[lightgray], " + s.alive + " of " + headsOf(s) + " left (" + rd(s.left * 100) + "%)" : "[gray]lost" + (s.alive > 0 ? ", " + rd(s.left * 100) + "% left" : "")).width(sw - 8).ellipsis(true).left(); }; }
function $c71(s, ic, small){ return x => { x.left(); icons(x, s, ic, small ? 2 : 4); }; }
})();
