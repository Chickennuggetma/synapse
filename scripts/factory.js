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
let data = require("factory-data");
let fbrain = require("factorybrain");
let W = new ObjectMap();          // UnitType -> walker spec
let catalog = [];                  // [{type, tier, time, req: ItemStack[]}] sorted by tier
let catOf = new ObjectMap();       // UnitType -> entry
let legs = {};                     // unit id -> leg states (drawing)
let prod = {};                     // unit id -> {type, t, paid}
const BAYCOL = Color.valueOf("8ed1ff");
let regs = {};
function reg(n){ return regs[n] || (regs[n] = Core.atlas.find(n)); }

Events.on(EventType.ContentInitEvent, () => {
    for(let k in data.walkers){ let t = Vars.content.unit(k); if(t != null) W.put(t, data.walkers[k]); }
    try{ let ad = require("ascendant-data").walkers; for(let k in ad){ let t = Vars.content.unit(k); if(t != null) W.put(t, ad[k]); } }catch(e){}   // v14.6: Ascendant Cradle line
    for(let k in data.catalog){
        let t = Vars.content.unit(k), c = data.catalog[k];
        if(t == null) continue;
        let req = c.req.map(r => { let it = Vars.content.item(r[0]) || Vars.content.item("synapse-" + r[0]); return it == null ? null : new ItemStack(it, r[1]); }).filter(s => s != null);
        let e = {type: t, tier: c.tier, time: c.time, req: req};
        catalog.push(e); catOf.put(t, e);
    }
    catalog.sort((a, b) => a.tier - b.tier || a.type.id - b.type.id);
});
Events.on(EventType.WorldLoadEvent, () => { for(let k in legs) delete legs[k]; for(let k in prod) delete prod[k]; });

function allowed(s){ return catalog.filter(e => e.tier <= s.maxTier); }
function chosen(u){
    let id = Math.round(u.flag) - 1;
    if(id < 0) return null;
    let t = Vars.content.unit(id);
    let s = W.get(u.type);
    if(t == null || s == null) return null;
    let e = catOf.get(t);
    return e != null && e.tier <= s.maxTier ? e : null;
}
function isAI(team){ return (Vars.net.active() || Vars.headless || Vars.player == null) ? team.data().players.isEmpty() && team != Vars.state.rules.defaultTeam : team != Vars.player.team(); }
let v1 = new Vec2(), v2 = new Vec2();
function at(u, x, y, out){ return out.set(Angles.trnsx(u.rotation - 90, x, y), Angles.trnsy(u.rotation - 90, x, y)).add(u.x, u.y); }

// ------------------------------------------------------------------ production (server / single player)
let acc = 0;
Events.run(Trigger.update, () => {
    try{
        if(W.size == 0 || !Vars.state.isPlaying() || Vars.net.client()) return;
        if((acc += Time.delta) < 5) return;
        let dt = acc; acc = 0;
        vis.all(u => {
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
                if(Units.closestTarget(u.team, u.x, u.y, 28 * 8 + u.hitSize, e => !e.dead, b => true) != null) u.vel.setZero();
            }
            let e = chosen(u);
            let p = prod[u.id];
            if(e == null){ if(p != null){ refund(u, p); delete prod[u.id]; } return; }
            if(p == null || p.type != e.type){ if(p != null) refund(u, p); p = prod[u.id] = {type: e.type, t: 0, paid: false, wait: ""}; }
            if(!p.paid){
                let core = u.closestCore();
                if(s.free || core == null || Vars.state.rules.infiniteResources || u.team.rules().infiniteResources || ai){ p.paid = true; }
                else if(core.items.has(e.req)){ core.items.remove(e.req); p.paid = true; p.wait = ""; }
                else { p.wait = "resources"; return; }
            }
            let need = e.time * s.timeMul * (ai ? 2 : 1);
            if(p.t < need){ p.t += dt * Vars.state.rules.unitBuildSpeed(u.team); return; }
            if(!Units.canCreate(u.team, e.type)){ p.wait = "cap"; return; }
            let spot = exit(u, e.type);
            if(spot == null){ p.wait = e.type.naval ? "water" : "space"; return; }
            let nu = e.type.spawn(u.team, spot.x, spot.y);
            nu.rotation = u.rotation + 180;
            Fx.spawn.at(spot.x, spot.y); Fx.unitControl.at(nu.x, nu.y, 0, nu);
            (e.tier >= 6 ? Sounds.unitCreateBig : Sounds.unitCreate).at(spot.x, spot.y, 1, 0.8);
            if(ai){ fbrain.born(u, nu); u.flag = 0; }               // enemy walkers think again after every unit
            delete prod[u.id];
        });
    }catch(err){ Log.err("[Synapse] factory: " + err); }
});

function refund(u, p){
    if(!p.paid) return;
    let s = W.get(u.type), e = catOf.get(p.type), core = u.closestCore();
    if(s == null || e == null || s.free || core == null) return;
    e.req.forEach(st => core.items.add(st.item, st.amount));
}

function exit(u, type){
    // out of the back of the bay, or the nearest free spot around (water for naval units)
    let back = u.hitSize * 0.5 + type.hitSize * 0.6 + 6;
    for(let r = 0; r < 6; r++){
        for(let k = 0; k < 8; k++){
            let a = u.rotation + 180 + (k % 2 == 0 ? 1 : -1) * Math.ceil(k / 2) * 30;
            let d = back + r * 12;
            let x = u.x + Angles.trnsx(a, d), y = u.y + Angles.trnsy(a, d);
            let tile = Vars.world.tileWorld(x, y);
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
    if(DSM == null){ DSM = new ObjectMap(); try{ let ad = AD.units; for(let k in ad){ let t = Vars.content.unit(k); if(t != null) DSM.put(t, ad[k].ds || 1); } }catch(e){} }
    let v = DSM.get(u.type); return v == null ? 1 : v;
}
function legW(u, s, lr){ return Math.max(lr.height * lr.scl() * dsOf(u), dsOf(u) > 1 || s.t > 10 ? s.legLen * 0.16 : 0); }
// ------------------------------------------------------------------ drawing: legs and the bay
const STEP = 14;
Events.run(Trigger.draw, () => {
    try{
        if(W.size == 0) return;
        let paused = Vars.state.isPaused();
        vis.each(u => {
            let s = W.get(u.type);
            if(s == null || u.dead || !u.isAdded()) return;
            let L = legs[u.id];
            let seg = s.legLen * 0.92;
            if(L == null){
                L = legs[u.id] = s.legs.map((lg, i) => { let r = rest(u, s, lg, v1); return {fx: r.x, fy: r.y, sx: r.x, sy: r.y, tx: r.x, ty: r.y, t: -1, g: i % 2 == (i < s.legs.length / 2 ? 0 : 1) ? 0 : 1}; });
            }
            let lr = reg(u.type.name + "-leg"), fr = reg(u.type.name + "-foot");
            let groupMoving = [false, false];
            L.forEach(f => { if(f.t >= 0) groupMoving[f.g] = true; });
            Draw.z(Layer.groundUnit - 1 + Mathf.clamp(u.hitSize / 4000, 0, 0.01));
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
                let stepT = Mathf.clamp(s.legLen * 0.4 / Math.max(sp, 0.01), 9, STEP * 1.6);
                let lead = moving ? Math.min(s.legLen * 0.3, sp * stepT) : 0;
                let rx = r.x + (moving ? u.vel.x / sp * lead : 0), ry = r.y + (moving ? u.vel.y / sp * lead : 0);
                let reach = seg * 1.94;
                if(!paused){
                    let off = Mathf.dst(f.fx, f.fy, rx, ry), far = Mathf.dst(f.fx, f.fy, base.x, base.y);
                    if(f.t < 0 && ((off > s.legLen * 0.45 && !groupMoving[1 - f.g]) || off > s.legLen * 0.95 || far > reach * 0.99)){
                        f.t = 0; f.sx = f.fx; f.sy = f.fy; f.dur = stepT; groupMoving[f.g] = true; f.steps = (f.steps || 0) + 1;
                    }
                    if(f.t >= 0){
                        f.t += (Vars.state.isPaused() ? 0 : Time.delta) / (f.dur || STEP);
                        if(f.t < 0.6){ f.tx = rx; f.ty = ry; }          // the target follows the body while the foot is lifting, then is fixed
                        let k = Math.min(1, f.t);
                        f.fx = Mathf.lerp(f.sx, f.tx, k); f.fy = Mathf.lerp(f.sy, f.ty, k);
                        if(f.t >= 1){
                            f.t = -1;
                            if(u.hitSize > 30){ Fx.unitLandSmall.at(f.fx, f.fy, 0, Color.lightGray); Effect.shake(Math.min(3, u.hitSize / 40), 6, f.fx, f.fy); }
                        }
                    }
                }
                let lift = f.t >= 0 ? Mathf.slope(Math.min(1, f.t)) : 0;
                // knee: bend outward from the body
                let dx = f.fx - bx, dy = f.fy - by, d = Math.max(0.01, Math.sqrt(dx * dx + dy * dy));
                if(d > reach){ f.fx = bx + dx / d * reach; f.fy = by + dy / d * reach; dx = f.fx - bx; dy = f.fy - by; d = reach; }
                let h = Math.sqrt(Math.max(0, seg * seg - d * d / 4)) + seg * 0.15 * lift;
                let nx = -dy / d, ny = dx / d;
                if(nx * (bx + dx / 2 - u.x) + ny * (by + dy / 2 - u.y) < 0){ nx = -nx; ny = -ny; }   // knees bend away from the body
                let kx = bx + dx / 2 + nx * h, ky = by + dy / 2 + ny * h;
                if(lr.found()){
                    Lines.stroke(legW(u, s, lr) * 1.15);
                    Draw.color(0.55, 0.56, 0.62, 1);
                    Lines.line(lr, bx, by, kx, ky, false);
                    Lines.stroke(legW(u, s, lr));
                    Draw.color();
                    Lines.line(lr, kx, ky, f.fx, f.fy, false);
                }
                if(fr.found()){
                    let sc = 1 + lift * 0.25;
                    Draw.rect(fr, f.fx, f.fy, fr.width * fr.scl() * sc * dsOf(u), fr.height * fr.scl() * sc * dsOf(u), u.rotation);
                    Draw.rect(fr, kx, ky, fr.width * fr.scl() * 0.6 * dsOf(u), fr.height * fr.scl() * 0.6 * dsOf(u), u.rotation);
                }
            }
            // the unit taking shape in the bay
            let p = prod[u.id];
            if(p != null && p.paid){
                let e = catOf.get(p.type);
                if(e != null){
                    let need = e.time * s.timeMul * (isAI(u.team) ? 2 : 1), k = Mathf.clamp(p.t / need);
                    let ic = p.type.fullIcon;
                    let bay = at(u, 0, s.bay.y, v1);
                    let scl = Math.min(s.bay.w / (ic.width * ic.scl()), s.bay.h / (ic.height * ic.scl()), 1) * 0.92;
                    Draw.z(Layer.groundUnit + Mathf.clamp(u.hitSize / 4000, 0, 0.01) + 0.002);
                    Draw.color(BAYCOL, 0.25 + 0.75 * k);
                    Draw.mixcol(BAYCOL, 1 - k);
                    Draw.rect(ic, bay.x, bay.y, ic.width * ic.scl() * scl, ic.height * ic.scl() * scl, u.rotation - 90);
                    Draw.mixcol();
                    // scan line sweeping the bay
                    let sweep = (Time.time * 0.02) % 1;
                    Draw.color(BAYCOL, 0.7);
                    Lines.stroke(1.2);
                    let yy = -s.bay.h / 2 + s.bay.h * sweep;
                    let a1 = at(u, -s.bay.w / 2, s.bay.y + yy, v1), ax = a1.x, ay = a1.y;
                    let a2 = at(u, s.bay.w / 2, s.bay.y + yy, v2);
                    Lines.line(ax, ay, a2.x, a2.y);
                    Draw.reset();
                }
            }
        });
        Draw.reset();
    }catch(err){ Draw.reset(); }
});
function rest(u, s, lg, out){
    let len = Math.sqrt(lg.x * lg.x + lg.y * lg.y) || 1;
    let ox = lg.x / len, oy = lg.y / len;
    return at(u, lg.x + ox * s.legLen * 0.95, lg.y + oy * s.legLen * 0.5, out);
}

// ------------------------------------------------------------------ the chooser
function selectedWalkers(){
    let out = [];
    if(Vars.player == null) return out;
    let pu = Vars.player.unit();
    if(pu != null && W.containsKey(pu.type)) out.push(pu);
    let sel = Vars.control.input.selectedUnits;
    if(sel != null) sel.each(cons(u => { if(u != null && !u.dead && W.containsKey(u.type) && out.indexOf(u) < 0) out.push(u); }));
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
    return "[accent]" + Math.floor(Mathf.clamp(p.t / need) * 100) + "%";
}

function chooser(ws){
    let s = W.get(ws[0].type);
    let maxT = 10; ws.forEach(u => { maxT = Math.min(maxT, W.get(u.type).maxTier); });
    let free = ws.every(u => W.get(u.type).free);
    let dialog = new BaseDialog("Choose a unit to build");
    dialog.addCloseButton();
    dialog.cont.pane(cons(t => {
        let shown = catalog.filter(e => e.tier <= maxT);
        let tier = -1, row = null, n = 0;
        shown.forEach(e => {
            if(e.tier != tier){
                tier = e.tier; t.row();
                t.add("[accent]Tier " + tier + (free ? "" : "[lightgray]  (paid from the core)")).left().padTop(8).colspan(1).row();
                row = t.table().left().get(); n = 0; t.row();
            }
            let b = row.button(new TextureRegionDrawable(e.type.uiIcon), Styles.clearNonei, 40, run(() => {
                ws.forEach(u => { if(!u.dead) u.flag = e.type.id + 1; });
                dialog.hide();
            })).size(54).pad(2).get();
            let tip = e.type.localizedName + (free ? "" : "\n" + e.req.map(st => st.amount + " " + st.item.localizedName).join(", "));
            b.addListener(new Tooltip(cons(tt => tt.background(Styles.black6).margin(6).add(tip))));
            if(++n % 10 == 0) row.row();
        });
    })).grow();
    dialog.show();
}

Events.on(EventType.ClientLoadEvent, () => {
    try{
        Vars.ui.hudGroup.fill(cons(t => {
            t.top();
            t.visibility = boolp(() => Vars.state.isGame() && selectedWalkers().length > 0);
            t.table(Styles.black6, cons(p => {
                p.margin(6);
                p.image(prov(() => { let ws = selectedWalkers(); let e = ws.length ? chosen(ws[0]) : null; return e != null ? e.type.uiIcon : Icon.units.getRegion(); })).size(32).padRight(6);
                p.label(prov(() => {
                    let ws = selectedWalkers(); if(ws.length == 0) return "";
                    let e = chosen(ws[0]);
                    return (ws.length > 1 ? ws.length + " walking factories: " : ws[0].type.localizedName + ": ") +
                        (e == null ? "[lightgray]nothing chosen" : e.type.localizedName + "  " + status(ws[0]));
                })).padRight(8);
                p.button("Choose", Styles.flatBordert, run(() => { let ws = selectedWalkers(); if(ws.length) chooser(ws); })).size(120, 38);
                p.button("Stop", Styles.flatBordert, run(() => { selectedWalkers().forEach(u => u.flag = 0); })).size(90, 38).padLeft(4);
            })).padTop(78);
        }));
    }catch(err){ Log.err("[Synapse] factory ui: " + err); }
});

module.exports = {progress: () => prod, choose: ws => chooser(ws), legs: legs};
