const $EventType = EventType, $Vars = Vars, $Math = Math, $Angles = Angles, $Trigger = Trigger, $Mathf = Mathf, $Log = Log, $Time = Time, $Draw = Draw, $Fx = Fx, $Lines = Lines;
const vis = require("vis");    // v15.08 tools/visify.py
// v9.12: walking unit factories (the Fabricator line, Cradle -> Demiurge, and the Worldforge boss).
// Data from factory-data.js (tools/gen_v108.py).
//  * Legs: the walkers are payload units (the only kind with a payload hold), which the game draws without legs, so
//    the legs are drawn and animated here: each foot stays planted until the body has moved on, then steps (legs in
//    two alternating groups), with a thud and dust on the big ones.
//  * Production: every walker carries a chosen unit design (kept in the unit's flag, so it is saved and synced) and
//    builds it in its assembly bay - you can watch the unit take shape - then lets it out behind. Tier k builds units
//    of tier <= max(1, k-1) and pays the warp gate price from its team's core (it waits until the core has it);
//    the Demiurge builds anything up to tier 10 for free, the Worldforge too, twice as fast. Unit cap is respected.
//    Enemy walkers pick their own designs, build at half speed, and hang back from the fighting.
//  * Choosing: select walkers (command mode) or control one, and a panel at the top of the screen shows what they
//    build; "Choose" opens the list of every unit they can make, by tier.
let data = require("factory-data"), CRIB = null;
let fbrain = require("factorybrain");
let W = new ObjectMap();          // UnitType -> walker spec
let catalog = [];                  // [{type, tier, time, req: ItemStack[]}] sorted by tier
let catOf = new ObjectMap();       // UnitType -> entry
let legs = {};                     // unit id -> leg states (drawing)
let prod = {};                     // unit id -> {type, t, paid}
const BAYCOL = Color.valueOf("8ed1ff");
let regs = {};
function reg(n){ return regs[n] || (regs[n] = Core.atlas.find(n)); }

Events.on($EventType.ContentInitEvent, () => {
    for(let k in data.walkers){ let t = $Vars.content.unit(k); if(t != null) W.put(t, data.walkers[k]); }
    $t1();   // v14.6: Ascendant Cradle line
    // v23.9 (user): the Crib builds the tier 0 units, at what the Micro Fabricator asks for them
    $t2();
    for(let k in data.catalog){
        let t = $Vars.content.unit(k), c = data.catalog[k];
        if(t == null) continue;
        let req = c.req.map($f8).filter($f9);
        let e = {type: t, tier: c.tier, time: c.time, req: req};
        catalog.push(e); catOf.put(t, e);
    }
    catalog.sort($f10);
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in legs) delete legs[k]; for(let k in prod) delete prod[k]; });

function allowed(s){ return catalog.filter($c11(s)); }      // what computer teams choose from
/** v23.9 (user): only what you have researched, and nothing the map forbids */
const open = t => t.unlockedNowHost() && !t.isBanned();
function chosen(u){
    let id = $Math.round(u.flag) - 1;
    if(id < 0) return null;
    let t = $Vars.content.unit(id);
    let s = W.get(u.type);
    if(t == null || s == null) return null;
    let e = catOf.get(t);
    return e != null && e.tier <= s.maxTier && (isAI(u.team) || open(t)) ? e : null;
}
function isAI(team){ return ($Vars.net.active() || $Vars.headless || $Vars.player == null) ? team.data().players.isEmpty() && team != $Vars.state.rules.defaultTeam : team != $Vars.player.team(); }
let v1 = new Vec2(), v2 = new Vec2();
function at(u, x, y, out){ return out.set($Angles.trnsx(u.rotation - 90, x, y), $Angles.trnsy(u.rotation - 90, x, y)).add(u.x, u.y); }

// ------------------------------------------------------------------ production (server / single player)
let acc = 0;
Events.run($Trigger.update, () => {
    return $t3();
});

// ------------------------------------------------------------------ v23.7: walls stop the walkers
// A payload unit has no ground collision in the engine: the walkers went straight into walls, and from inside a wall the
// path finder knows no way out. So their own movement is done again here with the collision every other ground unit has.
let SOLID = null, last = {};       // unit id -> {x, y} after the last frame
Events.on($EventType.WorldLoadEvent, () => { last = {}; });
Events.run($Trigger.update, () => {
    return $t4();
});
function collide(u){
    if(CRIB != null && u.type == CRIB) return;            // a mech: the engine stops it at walls
    if(require("cribs").state(u) !== undefined){ last[u.id] = {x: u.x, y: u.y}; return; }       // v23.9: it sits on a factory
    if(u.dead || u.type.flying || ($Vars.net.client() && !u.isLocal())) return;
    let p = last[u.id];
    if(p == null){ last[u.id] = {x: u.x, y: u.y}; return; }
    let nx = u.x, ny = u.y, dx = nx - p.x, dy = ny - p.y;
    if(dx == 0 && dy == 0) return;
    if($Math.abs(dx) < 24 && $Math.abs(dy) < 24){      // more than that: it was set down somewhere, carried or teleported
        if(SOLID == null) SOLID = UnitTypes.dagger.constructor.get().solidity();
        u.x = p.x; u.y = p.y;
        $Vars.collisions.move(u, dx, dy, SOLID);
    }
    p.x = u.x; p.y = u.y;
}

function refund(u, p){
    if(!p.paid) return;
    let s = W.get(u.type), e = catOf.get(p.type), core = u.closestCore();
    if(s == null || e == null || s.free || core == null) return;
    e.req.forEach($c12(core));
}

function exit(u, type){
    // out of the back of the bay, or the nearest free spot around (water for naval units)
    let back = u.hitSize * 0.5 + type.hitSize * 0.6 + 6;
    for(let r = 0; r < 6; r++){
        for(let k = 0; k < 8; k++){
            let a = u.rotation + 180 + (k % 2 == 0 ? 1 : -1) * $Math.ceil(k / 2) * 30;
            let d = back + r * 12;
            let x = u.x + $Angles.trnsx(a, d), y = u.y + $Angles.trnsy(a, d);
            let tile = $Vars.world.tileWorld(x, y);
            if(tile == null) continue;
            if(type.flying) return v2.set(x, y);
            if(type.naval ? (tile.floor().isLiquid && !tile.solid()) : (!tile.solid() && !tile.floor().isDeep() && !tile.floor().solid)) return v2.set(x, y);
        }
    }
    return null;
}

// v14.17: Ascendant walkers keep their leg sprites at 1/ds resolution (like their bodies): draw them ds times larger,
// and never thinner than a sixth of the leg's length (the redesigned bodies are much bigger)
let DSM = null, AD = (() => { try{ return require("ascendant-data"); }catch(e){ return null; } })();
function dsOf(u){
    if(DSM == null){ DSM = new ObjectMap(); $t5(); }
    let v = DSM.get(u.type); return v == null ? 1 : v;
}
function legW(u, s, lr){ return $Math.max($Math.min(lr.height * lr.scl() * dsOf(u), s.legLen * SPAN * 0.58 * 0.48), dsOf(u) > 1 || s.t > 10 ? s.legLen * 0.16 : 0); }
// ------------------------------------------------------------------ drawing: legs and the bay
const STEP = 14, SPAN = 1.35;
const KX = [], KY = [];          // knees of the walker being drawn
Events.run($Trigger.draw, () => {
    return $t6();
});
function rest(u, s, lg, out){
    let len = $Math.sqrt(lg.x * lg.x + lg.y * lg.y) || 1;
    let ox = lg.x, oy = lg.y * 1.5;              // the front legs reach forward, the back legs backward
    len = $Math.sqrt(ox * ox + oy * oy) || 1;
    return at(u, lg.x + ox / len * s.legLen * SPAN, lg.y + oy / len * s.legLen * SPAN, out);
}

// ------------------------------------------------------------------ the chooser
function selectedWalkers(){
    let out = [];
    if($Vars.player == null) return out;
    let pu = $Vars.player.unit();
    if(pu != null && W.containsKey(pu.type)) out.push(pu);
    let sel = $Vars.control.input.selectedUnits;
    if(sel != null) sel.each(cons($c13(out)));
    return out;
}

function status(u){
    let e = chosen(u), p = prod[u.id], s = W.get(u.type);
    if(e == null) return "[lightgray]nothing chosen";
    if(p == null || !p.paid){
        if(p != null && p.wait == "resources") return "[scarlet]waiting for resources";
        return "[lightgray]starting";
    }
    if(p.wait == "cap") return "[scarlet]unit cap reached";
    if(p.wait == "water") return "[scarlet]needs water nearby";
    let need = e.time * s.timeMul;
    return "[accent]" + $Math.floor($Mathf.clamp(p.t / need) * 100) + "%";
}

function chooser(ws){
    let s = W.get(ws[0].type);
    let maxT = 10; ws.forEach(u => { maxT = $Math.min(maxT, W.get(u.type).maxTier); });
    let free = ws.every($f14);
    let dialog = new BaseDialog("Choose a unit to build");
    dialog.addCloseButton();
    dialog.cont.pane(cons(t => {
        let shown = catalog.filter(e => e.tier <= maxT && open(e.type));
        if(shown.length == 0){ t.add("[lightgray]You have not researched any unit it can build yet."); return; }
        let tier = -1, row = null, n = 0;
        shown.forEach(e => {
            if(e.tier != tier){
                tier = e.tier; t.row();
                t.add("[accent]Tier " + tier + (free ? "" : "[lightgray]  (paid from the core)")).left().padTop(8).colspan(1).row();
                row = t.table().left().get(); n = 0; t.row();
            }
            let b = row.button(new TextureRegionDrawable(e.type.uiIcon), Styles.clearNonei, 40, run($c15(ws, e, dialog))).size(54).pad(2).get();
            let tip = e.type.localizedName + (free ? "" : "\n" + e.req.map($f16).join(", "));
            b.addListener(new Tooltip(cons($c17(tip))));
            if(++n % 10 == 0) row.row();
        });
    })).grow();
    dialog.show();
}

Events.on($EventType.ClientLoadEvent, () => {
    $t7();
});

module.exports = {progress: () => prod, choose: ws => chooser(ws), legs: legs};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ let ad = require("ascendant-data").walkers; for(let k in ad){ let t = $Vars.content.unit(k); if(t != null) W.put(t, ad[k]); } }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] crib units: " + e); } }
function $b2(){
        CRIB = $Vars.content.unit("synapse-crib"); let fab = $Vars.content.block("synapse-micro-fabricator");
        if(CRIB != null && fab != null){
            W.put(CRIB, {t: 0, boss: false, maxTier: 0, free: false, timeMul: 1.6, legs: [], legLen: 1, reach: 0, bay: {w: 5, h: 5, y: 0}});
            fab.plans.each(cons($f18));
        }
    }
function $t3(){ try{ return $b3(); }catch(err){ $Log.err("[Synapse] factory: " + err); } }
function $b3(){
        if(W.size == 0 || !$Vars.state.isPlaying() || $Vars.net.client()) return;
        if((acc += $Time.delta) < 5) return;
        let dt = acc; acc = 0;
        vis.of("factory", $f19, $c20(dt));
    }
function $t4(){ try{ return $b4(); }catch(err){ $Log.err("[Synapse] factory walls: " + err); } }
function $b4(){
        if(W.size == 0 || !$Vars.state.isPlaying()) return;
        vis.of("factory", $f21, collide);
    }
function $t5(){ try{ $b5(); }catch(e){} }
function $b5(){ let ad = AD.units; for(let k in ad){ let t = $Vars.content.unit(k); if(t != null) DSM.put(t, ad[k].ds || 1); } }
function $t6(){ try{ return $b6(); }catch(err){ $Draw.reset(); } }
function $b6(){
        if(W.size == 0) return;
        let paused = $Vars.state.isPaused();
        vis.eachOf("factory", $f22, $c23(paused));
        $Draw.reset();
    }
function $t7(){ try{ $b7(); }catch(err){ $Log.err("[Synapse] factory ui: " + err); } }
function $b7(){
        $Vars.ui.hudGroup.fill(cons($f24));
    }
function $f8(r){ let it = $Vars.content.item(r[0]) || $Vars.content.item("synapse-" + r[0]); return it == null ? null : new ItemStack(it, r[1]); }
function $f9(s){ return (s != null); }
function $f10(a, b){ return (a.tier - b.tier || a.type.id - b.type.id); }
function $c11(s){ return e => e.tier <= s.maxTier && (s.maxTier == 0 || e.tier > 0); }
function $c12(core){ return st => core.items.add(st.item, st.amount); }
function $c13(out){ return u => { if(u != null && !u.dead && W.containsKey(u.type) && out.indexOf(u) < 0) out.push(u); }; }
function $f14(u){ return (W.get(u.type).free); }
function $c15(ws, e, dialog){ return () => {
                ws.forEach($c25(e));
                dialog.hide();
            }; }
function $f16(st){ return (st.amount + " " + st.item.localizedName); }
function $c17(tip){ return tt => tt.background(Styles.black6).margin(6).add(tip); }
function $f18(p){ if(p.unit == CRIB || /proteus/.test(String(p.unit.name))) return; let e = {type: p.unit, tier: 0, time: p.time, req: p.requirements.slice()}; catalog.push(e); catOf.put(p.unit, e); }
function $f19(t){ return (W.get(t) != null); }
function $c20(dt){ return u => {
            let s = W.get(u.type);
            if(s == null || u.dead) return;
            let ai = isAI(u.team);
            if(ai){
                if(u.flag <= 0){       // enemy walkers choose for themselves, favouring their best designs
                    let a = allowed(s); if(a.length == 0) return;
                    let pick = fbrain.choose(u, a) || a[0];           // v13: the factory brain decides (factorybrain.js)
                    u.flag = pick.type.id + 1;
                }
                // hang back: stop when anything hostile is close
                let w = last[u.id];
                if(w != null){ if((w.n = (w.n || 0) - dt) <= 0){ w.n = 20; w.foe = Units.closestTarget(u.team, u.x, u.y, 28 * 8 + u.hitSize) != null; } if(w.foe) u.vel.setZero(); }
            }
            if(ai && u.type == CRIB && $Vars.state.rules.tags.containsKey("synapse-john")) return;       // not in the beginner sectors
            let e = chosen(u);
            let p = prod[u.id];
            if(e == null){ if(p != null){ refund(u, p); delete prod[u.id]; } return; }
            if(p == null || p.type != e.type){ if(p != null) refund(u, p); p = prod[u.id] = {type: e.type, t: 0, paid: false, wait: ""}; }
            if(!p.paid){
                let core = u.closestCore();
                if(s.free || core == null || $Vars.state.rules.infiniteResources || u.team.rules().infiniteResources || ai){ p.paid = true; }
                else if(core.items.has(e.req)){ core.items.remove(e.req); p.paid = true; p.wait = ""; }
                else { p.wait = "resources"; return; }
            }
            let need = e.time * s.timeMul * (ai ? 2 : 1);
            if(p.t < need){ p.t += dt * $Vars.state.rules.unitBuildSpeed(u.team); return; }
            if(!Units.canCreate(u.team, e.type) || ai && u.type == CRIB && u.team.data().units.size >= 120){ p.wait = "cap"; return; }
            let spot = exit(u, e.type);
            if(spot == null){ p.wait = e.type.naval ? "water" : "space"; return; }
            let nu = e.type.spawn(u.team, spot.x, spot.y);
            nu.rotation = u.rotation + 180;
            $Fx.spawn.at(spot.x, spot.y); $Fx.unitControl.at(nu.x, nu.y, 0, nu);
            (e.tier >= 6 ? Sounds.unitCreateBig : Sounds.unitCreate).at(spot.x, spot.y, 1, 0.8);
            if(ai){ fbrain.born(u, nu); u.flag = 0; }               // enemy walkers think again after every unit
            delete prod[u.id];
        }; }
function $f21(t){ return (W.get(t) != null); }
function $f22(t){ return (W.get(t) != null); }
function $c23(paused){ return u => {
            let s = W.get(u.type);
            if(s == null || u.dead || !u.isAdded()) return;
            let L = legs[u.id];
            let span = s.legLen * SPAN, seg = span * 0.58;       // v23.7: rest point a full leg away, both halves just long enough to reach it
            if(L == null){
                L = legs[u.id] = s.legs.map($c26(u, s));
            }
            let lr = reg(u.type.name + "-leg"), fr = reg(u.type.name + "-foot");
            let groupMoving = [false, false];
            L.forEach($c27(groupMoving));
            $Draw.z(Layer.groundUnit - 1 + $Mathf.clamp(u.hitSize / 4000, 0, 0.01));
            for(let i = 0; i < L.length; i++){
                let f = L[i], lg = s.legs[i];
                let base = at(u, lg.x, lg.y, v1);
                let bx = base.x, by = base.y;
                let r = rest(u, s, lg, v2);
                // v13: the walk cycle. A step takes as long as the body needs to cover a third of a leg (never more than
                // STEP ticks), the foot is put down ahead of its rest point by the distance the body will cover meanwhile,
                // a foot left too far behind steps at once whatever the other legs are doing, and a foot the leg can no
                // longer reach is dragged along - so the legs never stretch, lag or freeze, at any speed or size.
                let sp = u.vel.len(), moving = sp > 0.06;
                let stepT = $Mathf.clamp(s.legLen * 0.4 / $Math.max(sp, 0.01), 9, STEP * 1.6);
                let lead = moving ? $Math.min(s.legLen * 0.3, sp * stepT) : 0;
                let rx = r.x + (moving ? u.vel.x / sp * lead : 0), ry = r.y + (moving ? u.vel.y / sp * lead : 0);
                let reach = seg * 1.94;
                if(!paused){
                    let off = $Mathf.dst(f.fx, f.fy, rx, ry), far = $Mathf.dst(f.fx, f.fy, base.x, base.y);
                    if(f.t < 0 && ((off > s.legLen * 0.45 && !groupMoving[1 - f.g]) || off > s.legLen * 0.95 || far > reach * 0.99)){
                        f.t = 0; f.sx = f.fx; f.sy = f.fy; f.dur = stepT; groupMoving[f.g] = true; f.steps = (f.steps || 0) + 1;
                    }
                    if(f.t >= 0){
                        f.t += ($Vars.state.isPaused() ? 0 : $Time.delta) / (f.dur || STEP);
                        if(f.t < 0.6){ f.tx = rx; f.ty = ry; }          // the target follows the body while the foot is lifting, then is fixed
                        let k = $Math.min(1, f.t);
                        f.fx = $Mathf.lerp(f.sx, f.tx, k); f.fy = $Mathf.lerp(f.sy, f.ty, k);
                        if(f.t >= 1){
                            f.t = -1;
                            if(u.hitSize > 30){ $Fx.unitLandSmall.at(f.fx, f.fy, 0, Color.lightGray); Effect.shake($Math.min(3, u.hitSize / 40), 6, f.fx, f.fy); }
                        }
                    }
                }
                let lift = f.t >= 0 ? $Mathf.slope($Math.min(1, f.t)) : 0;
                // knee: bend outward from the body
                let dx = f.fx - bx, dy = f.fy - by, d = $Math.max(0.01, $Math.sqrt(dx * dx + dy * dy));
                if(d > reach){ f.fx = bx + dx / d * reach; f.fy = by + dy / d * reach; dx = f.fx - bx; dy = f.fy - by; d = reach; }
                let h = $Math.sqrt($Math.max(0, seg * seg - d * d / 4)) + seg * 0.15 * lift;
                // every knee always bends to the same side, forward on the front legs and backward on the others (it used to
                // be worked out from where the foot stood, and flipped over while the legs pointed straight away from the body)
                let side = (lg.x > 0 ? 1 : -1) * (lg.y >= 0 ? 1 : -1);
                let nx = -dy / d * side, ny = dx / d * side;
                let kx = bx + dx / 2 + nx * h, ky = by + dy / 2 + ny * h;
                KX[i] = kx; KY[i] = ky;
                // foot and lower half first, the upper halves lie on top of them (below)
                if(fr.found()){
                    let sc = 1 + lift * 0.25;
                    $Draw.rect(fr, f.fx, f.fy, fr.width * fr.scl() * sc * dsOf(u), fr.height * fr.scl() * sc * dsOf(u), u.rotation);
                }
                if(lr.found()){
                    $Lines.stroke(legW(u, s, lr) * 0.8);
                    $Draw.color(0.8, 0.81, 0.87, 1);
                    $Lines.line(lr, kx, ky, f.fx, f.fy, false);
                    $Draw.color();
                }
            }
            let lw = legW(u, s, lr);
            for(let i = 0; i < L.length; i++){
                let lg = s.legs[i], base = at(u, lg.x, lg.y, v1), bx = base.x, by = base.y;
                if(lr.found()){ $Lines.stroke(lw); $Lines.line(lr, bx, by, KX[i], KY[i], false); }
                if(fr.found()) $Draw.rect(fr, KX[i], KY[i], lw * 0.95, lw * 0.95, u.rotation);
            }
            // the unit taking shape in the bay
            let p = prod[u.id];
            if(p != null && p.paid){
                let e = catOf.get(p.type);
                if(e != null){
                    let need = e.time * s.timeMul * (isAI(u.team) ? 2 : 1), k = $Mathf.clamp(p.t / need);
                    let ic = p.type.fullIcon;
                    let bay = at(u, 0, s.bay.y, v1);
                    let scl = $Math.min(s.bay.w / (ic.width * ic.scl()), s.bay.h / (ic.height * ic.scl()), 1) * 0.92;
                    $Draw.z(Layer.groundUnit + $Mathf.clamp(u.hitSize / 4000, 0, 0.01) + 0.002);
                    $Draw.color(BAYCOL, 0.25 + 0.75 * k);
                    $Draw.mixcol(BAYCOL, 1 - k);
                    $Draw.rect(ic, bay.x, bay.y, ic.width * ic.scl() * scl, ic.height * ic.scl() * scl, u.rotation - 90);
                    $Draw.mixcol();
                    // scan line sweeping the bay
                    let sweep = ($Time.time * 0.02) % 1;
                    $Draw.color(BAYCOL, 0.7);
                    $Lines.stroke(1.2);
                    let yy = -s.bay.h / 2 + s.bay.h * sweep;
                    let a1 = at(u, -s.bay.w / 2, s.bay.y + yy, v1), ax = a1.x, ay = a1.y;
                    let a2 = at(u, s.bay.w / 2, s.bay.y + yy, v2);
                    $Lines.line(ax, ay, a2.x, a2.y);
                    $Draw.reset();
                }
            }
        }; }
function $f24(t){
            t.top();
            t.visibility = boolp($f28);
            t.table(Styles.black6, cons($f29)).padTop(78);
        }
function $c25(e){ return u => { if(!u.dead) u.flag = e.type.id + 1; }; }
function $c26(u, s){ return (lg, i) => { let r = rest(u, s, lg, v1); return {fx: r.x, fy: r.y, sx: r.x, sy: r.y, tx: r.x, ty: r.y, t: -1, g: i % 2 == (i < s.legs.length / 2 ? 0 : 1) ? 0 : 1}; }; }
function $c27(groupMoving){ return f => { if(f.t >= 0) groupMoving[f.g] = true; }; }
function $f28(){ return ($Vars.state.isGame() && selectedWalkers().length > 0); }
function $f29(p){
                p.margin(6);
                p.image(prov($f30)).size(32).padRight(6);
                p.label(prov($f31)).padRight(8);
                p.button("Choose", Styles.flatBordert, run($f32)).size(120, 38);
                p.button("Stop", Styles.flatBordert, run($f33)).size(90, 38).padLeft(4);
            }
function $f30(){ let ws = selectedWalkers(); let e = ws.length ? chosen(ws[0]) : null; return e != null ? e.type.uiIcon : Icon.units.getRegion(); }
function $f31(){
                    let ws = selectedWalkers(); if(ws.length == 0) return "";
                    let e = chosen(ws[0]);
                    return (ws.length > 1 ? ws.length + " walking factories: " : ws[0].type.localizedName + ": ") +
                        (e == null ? "[lightgray]nothing chosen" : e.type.localizedName + "  " + status(ws[0]));
                }
function $f32(){ let ws = selectedWalkers(); if(ws.length) chooser(ws); }
function $f33(){ selectedWalkers().forEach($f34); }
function $f34(u){ return (u.flag = 0); }
