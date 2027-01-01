// v14.88: Spectator camera - the camera follows the most interesting thing on the map.
// Setting "synapse-spectator" (and the eye button on the HUD, or the Synapse settings). Client-side only.
//
// Every 20 ticks every unit adds "interest" to a grid cell (240 world units): health it just lost, firing (more for
// big units), bosses (a lot), size. Deaths, destroyed buildings and cores add one-off bursts that fade over a few
// seconds. Cells keep a decaying heat; the hottest 3x3 neighbourhood wins, with hysteresis (a new spot must be clearly
// hotter, and the camera stays at least 3 s unless something much bigger happens). The camera pans smoothly to the
// interest-weighted centre, tracks its leading unit between scans and zooms to fit the action. It steps aside while
// a boss cinematic owns the camera, and gives control back the moment it is switched off.
const $Core = Core, $Math = Math, $Mathf = Mathf, $Groups = Groups, $Vars = Vars, $Time = Time, $EventType = EventType, $Draw = Draw, $Pal = Pal, $Lines = Lines;
(function(){
const KEY = "synapse-spectator";
const CS = 240, SCAN = 20;
const CD_KEY = "synapse-spectator-cooldown";       // v14.91: seconds between target changes (setting)
$Core.settings.defaults(CD_KEY, 10);
const cooldown = () => $Math.max(2, $Core.settings.getInt(CD_KEY, 10)) * 60;
$Core.settings.defaults(KEY, false);
const on = () => $Core.settings.getBool(KEY, false);
let BOSSES = {}; try{ BOSSES = require("bossbar").bosses || {}; }catch(e){}   // the mod's bosses count as bosses even without the boss status

let heat = {}, lastHp = {}, bursts = [];
let cur = null, curScore = 0, dwell = 0, held = 0, scanT = 0, hist = [], clock = 0, quiet = 0, switches = 0, leads = 0;
let aim = {x: 0, y: 0, view: 400, set: false};      // v14.94: the smoothed point and view the camera actually uses
function cellDst(a, b){ let p = a.split(","), q = b.split(","); return $Math.max($Math.abs(p[0] - q[0]), $Math.abs(p[1] - q[1])); }
// v14.91: a chosen area {x, y, r}: only what happens inside it counts; picking = waiting for a tap on the map
let area = null, picking = false;
let focus = {x: 0, y: 0, ox: 0, oy: 0, lead: null, spread: 300, why: ""};
let owned = false, oldMin = -1;

function key(x, y){ return $Math.floor(x / CS) + "," + $Math.floor(y / CS); }
function cell(k){ return heat[k] || (heat[k] = {h: 0, sx: 0, sy: 0, w: 0, lead: null, leadS: 0, n: 0, boss: null, x2: 0, y2: 0}); }
function inArea(x, y){ return area == null || $Mathf.dst(x, y, area.x, area.y) <= area.r; }
function add(x, y, s, u){
    if(!(s > 0) || !inArea(x, y)) return;
    let c = cell(key(x, y));
    c.h += s; c.sx += x * s; c.sy += y * s; c.w += s; c.x2 += x * x * s; c.y2 += y * y * s; c.n++;
    if(u != null && s > c.leadS){ c.lead = u; c.leadS = s; }
}
function burst(x, y, s, why){ if(on()) bursts.push({x: x, y: y, s: s, t: 240, why: why}); }

function scan(){
    // decay old heat, then add what is happening now
    for(let k in heat){
        let c = heat[k]; c.h *= 0.8;
        c.sx = c.sy = c.w = c.x2 = c.y2 = 0; c.n = 0; c.lead = null; c.leadS = 0; c.boss = null;
        if(c.h < 0.05) delete heat[k];
    }
    let seen = {};
    $Groups.unit.each(cons($c7(seen)));
    for(let id in lastHp) if(!seen[id]) delete lastHp[id];
    for(let i = bursts.length - 1; i >= 0; i--){
        let b = bursts[i]; b.t -= SCAN;
        if(b.t <= 0){ bursts.splice(i, 1); continue; }
        add(b.x, b.y, b.s * b.t / 240, null);
    }
    // best 3x3 neighbourhood
    let best = null, bestS = 0;
    for(let k in heat){
        let p = k.split(","), cx = +p[0], cy = +p[1], s = 0;
        for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){ let c = heat[(cx + dx) + "," + (cy + dy)]; if(c) s += c.h * (dx == 0 && dy == 0 ? 1 : 0.5); }
        if(s > bestS){ bestS = s; best = k; }
    }
    if(best == null){
        if(area != null){ focus.x = area.x; focus.y = area.y; focus.spread = area.r * 0.5; focus.lead = null; focus.why = "Area (quiet)"; cur = cur || key(area.x, area.y); }
        return;
    }
    let curNow = 0;
    if(cur != null){
        let p = cur.split(","), cx = +p[0], cy = +p[1];
        for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){ let c = heat[(cx + dx) + "," + (cy + dy)]; if(c) curNow += c.h * (dx == 0 && dy == 0 ? 1 : 0.5); }
    }
    // v14.94: a SHOT is held for the whole cooldown (setting, default 10 s). Before that the camera only leaves if
    // its spot has gone quiet for 4 s, or a boss fight 8x hotter starts. Action drifting into a neighbouring cell is
    // the same shot (no switch). Going back to a spot seen recently needs twice the margin.
    dwell -= SCAN; held += SCAN; clock += SCAN;
    quiet = curNow < 0.5 ? quiet + SCAN : 0;
    let near = cur != null && best != cur && cellDst(best, cur) <= 1;
    if(near && held > 60){ cur = best; }                        // the fight moved next door: follow it, same shot
    let back = hist.some(h => h.k == best && clock - h.t < cooldown() * 2.5) ? 2 : 1;
    let bestBoss = false; { let p = best.split(","); for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){ let c = heat[(+p[0] + dx) + "," + (+p[1] + dy)]; if(c && c.boss) bestBoss = true; } }
    let sw = cur == null || (quiet >= 240 && held > 120)
        || (dwell <= 0 && bestS > curNow * 1.5 * back)
        || (bestBoss && held > 300 && bestS > curNow * 8 * back);
    if(sw && best != cur && !near){
        if(cur != null){ hist.push({k: cur, t: clock}); if(hist.length > 6) hist.shift(); }
        cur = best; dwell = cooldown(); held = 0; quiet = 0; switches++;
        focus.lead = null;                                       // a new shot picks a new lead
    }
    curScore = sw ? bestS : curNow;
    // centre, spread and lead of the chosen neighbourhood
    let p = cur.split(","), cx = +p[0], cy = +p[1], sx = 0, sy = 0, w = 0, x2 = 0, y2 = 0, lead = null, leadS = 0, boss = null, n = 0;
    for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++){
        let c = heat[(cx + dx) + "," + (cy + dy)]; if(!c) continue;
        sx += c.sx; sy += c.sy; w += c.w; x2 += c.x2; y2 += c.y2; n += c.n;
        if(c.lead != null && c.leadS > leadS){ lead = c.lead; leadS = c.leadS; }
        if(c.boss != null) boss = c.boss;
    }
    if(w <= 0) return;
    let mx = sx / w, my = sy / w;
    focus.spread = $Math.sqrt($Math.max(0, x2 / w - mx * mx + y2 / w - my * my));
    // keep the same lead unit unless it is gone or clearly upstaged
    // v14.94: the lead is kept for the whole shot while it lives and stays in the action; a new one (when it dies) is
    // the active unit nearest to the camera, so the view doesn't jump across the fight
    let keep = focus.lead != null && focus.lead.isValid() && !focus.lead.dead && $Mathf.dst(focus.lead.x, focus.lead.y, mx, my) < CS * 2;
    if(!keep){
        let nl = boss, nd = 1e9;
        if(nl == null) $Groups.unit.each(cons(u => {
            if(u.dead || !inArea(u.x, u.y) || !(u.isShooting || u.isBoss())) return;
            let d = $Mathf.dst(u.x, u.y, aim.x, aim.y); if(d < nd && $Mathf.dst(u.x, u.y, mx, my) < CS * 1.5){ nd = d; nl = u; }
        }));
        focus.lead = nl != null ? nl : lead; leads++;
    }
    focus.x = mx; focus.y = my;
    let bb = null; bursts.forEach(b => { if(key(b.x, b.y) == cur && (bb == null || b.s > bb.s)) bb = b; });
    focus.why = boss != null ? "Boss: " + boss.type.localizedName
        : bb != null && bb.t > 120 ? bb.why
        : n > 6 ? "Battle: " + n + " units" : focus.lead != null ? focus.lead.type.localizedName : "";
}

function release(){
    if(!owned) return;
    owned = false;
    let inp = $Vars.control.input, r = $Vars.renderer;
    inp.logicCutscene = false; inp.logicCutsceneZoom = -1;
    if(oldMin > 0){ r.minZoom = oldMin; oldMin = -1; }
    $t1(r);         // v18.6: the free camera takes over at the zoom the view had
}

// v18.6 (user: "update the spectator camera to properly follow units better, because currently it just zooms in too far. Make it so you can customize the zoom level while it still follows"):
//  * It frames units, not cells: the lead, the enemy nearest to it, then everybody around as long as the picture does not get too wide for units of that size. A show (autobattle.js) can
//    hand it the units to watch with show(f). A spring moves the view, and the lead can never leave the middle part of the picture, however fast it is.
//  * Zoom: mouse wheel, pinch, or the - and + buttons change it by a factor on top of the fitting (setting synapse-spectator-zoom, percent). With "fit" switched off (synapse-spectator-fit)
//    the view keeps one size. Moving the camera by hand without a unit of one's own switches the following off.
const ZOOM = "synapse-spectator-zoom", FIT = "synapse-spectator-fit", FIXED = 1000, MINV = 420; $Core.settings.defaults(ZOOM, new java.lang.Integer(100)); $Core.settings.defaults(FIT, java.lang.Boolean.TRUE);
const zoom = () => $Math.max(20, $Math.min(500, $Core.settings.getInt(ZOOM, 100))) / 100, fit = () => $Core.settings.getBool(FIT, true), setZoom = z => $Core.settings.put(ZOOM, new java.lang.Integer($Math.round($Math.max(20, $Math.min(500, z * 100)))));
function setFit(v){ if(v == fit()) return; if(!v) setZoom(FIXED / $Math.max(50, V.w)); else setZoom(1); $Core.settings.put(FIT, java.lang.Boolean.valueOf(v)); }
let show = null, lead = null, box = null, busyT = {}, pickT = 0, freeze = 0, pinch = -1;
const V = {x: 0, y: 0, w: 900, vx: 0, vy: 0, vw: 0, goal: 900, set: false}, ok = u => u != null && !u.dead && u.isAdded(), half = u => $Math.max(4, u.hitSize / 2);
/** the units this picture is about: [units, the one it must not lose] */
function subjects(){
    if(show != null){ let l = show(); if(l != null) return l; }
    if(cur == null) return null;
    let out = [], now = $Time.time; if(ok(focus.lead)) out.push(focus.lead);
    $Groups.unit.each(cons($c8(now, out)));
    return out;
}
/** chooses the lead and works out the box round everybody who belongs in the picture */
function frame(l, asp){
    if(l.length == 0) return false;
    let gapOf = $c9(l);
    let few = l.length > 60 ? l.slice(0, 60) : l, best = null, bg = 1e10;
    if(show != null || !ok(focus.lead)){ few.forEach(u => { let g = gapOf(u)[0] - u.hitSize; if(g < bg){ bg = g; best = u; } }); if(ok(lead) && l.indexOf(lead) >= 0 && gapOf(lead)[0] - lead.hitSize < bg + 260) best = lead; } else best = focus.lead;
    if(best == null) return false; lead = best; let foe = gapOf(lead)[1], sizes = l.map($f10).sort($f11), typical = $Math.max(sizes[$Math.floor(sizes.length / 2)], lead.hitSize * 0.6), most = $Mathf.clamp(typical * 16, 900, 5000);
    let b = [lead.x - half(lead), lead.y - half(lead), lead.x + half(lead), lead.y + half(lead)], wide = $c12(asp), grow = u => { let h = half(u); return [$Math.min(b[0], u.x - h), $Math.min(b[1], u.y - h), $Math.max(b[2], u.x + h), $Math.max(b[3], u.y + h)]; };
    if(foe != null){ let q = grow(foe); if(wide(q) < $Math.max(most, 3200)) b = q; }
    l.slice().sort($f13).forEach(u => { let q = grow(u); if(wide(q) <= most) b = q; });
    box = {x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, w: $Math.max(MINV, lead.hitSize * 5, wide(b) * 1.35 + typical * 2)}; return true;
}
/** a critically damped spring towards the goal, about s seconds */
function spring(v, k, vk, goal, s, dt){ let w = 2 / s, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = v[k] - goal, m = (v[vk] + w * d) * dt; v[vk] = (v[vk] - w * m) * e; v[k] = goal + (d + m) * e; }
const typing = () => $Core.scene.hasField() || $Core.scene.hasDialog() || $Vars.ui.chatfrag.shown() || $Vars.ui.consolefrag.shown();
function hands(){
    if(typing()) return;
    if(!$Core.scene.hasScroll()){ let a = $Core.input.axisTap(Binding.zoom); if($Math.abs(a) > 0 && $Math.abs(a) < 20) setZoom(zoom() * (a > 0 ? 1.12 : 1 / 1.12)); }
    if($Vars.player.dead() && ($Math.abs($Core.input.axis(Binding.moveX)) > 0 || $Math.abs($Core.input.axis(Binding.moveY)) > 0 || $Core.input.keyDown(Binding.pan))){ $Core.settings.put(KEY, java.lang.Boolean.FALSE); $Vars.ui.hudfrag.showToast("Free camera. Press the eye button to follow the fight again"); }
}

Events.run(Trigger.update, () => {
    return $t2();
});
let cuts = 0, errs = 0;

// one-off events worth a look
Events.on($EventType.UnitDestroyEvent, e => { $t3(e); });
Events.on($EventType.BlockDestroyEvent, e => { return $t4(e); });
Events.on($EventType.WorldLoadEvent, () => { heat = {}; lastHp = {}; bursts = []; cur = null; dwell = 0; held = 0; hist = []; owned = false; aim.set = false; quiet = 0; focus.lead = null; oldMin = -1; area = null; picking = false; V.set = false; lead = null; box = null; busyT = {}; freeze = 0; });

// the chosen area: a highlighted ring on the map (and a pulsing marker while waiting for the tap)
Events.run(Trigger.draw, () => {
    return $t5();
});

// HUD: an eye button (toggle) and a caption saying what the camera is watching
Events.on($EventType.ClientLoadEvent, () => {
    $t6();
});

module.exports = {show: f => { show = f; lead = null; box = null; freeze = 0; cur = null; V.set = V.set && f != null; }, view: V, lead: () => lead, cuts: () => cuts, errs: () => errs, zoom: zoom, setZoom: setZoom, fit: fit, setFit: setFit, stats: () => ({switches: switches, leads: leads, aimX: aim.x, aimY: aim.y, view: aim.view}), area: () => area, setArea: (x, y, r) => { area = x == null ? null : {x: x, y: y, r: r || 320}; cur = null; heat = {}; hist = []; }, on: on, focus: () => focus, cur: () => cur, score: () => curScore, heat: () => heat, release: release};
function $t1(r){ try{ $b1(r); }catch(e){} }
function $b1(r){ r.setScale(r.getDisplayScale()); }
function $t2(){ try{ return $b2(); }catch(e){ if(errs++ < 5) Log.err("[Synapse] spectator: " + e + " " + (e.lineNumber || "")); } }
function $b2(){
        if($Vars.headless) return;
        if(!on() || !$Vars.state.isGame() || $Vars.state.rules.tags.containsKey("synapse-rogue")){ release(); return; }   // v14.94: never in Evolution mode
        let inp = $Vars.control.input;
        if(inp.logicCutscene && !owned) return;            // a boss cinematic has the camera
        if(picking && $Core.input.justTouched() && !$Core.scene.hasMouse()){
            let p = $Core.input.mouseWorld();
            area = {x: p.x, y: p.y, r: area != null ? area.r : 320}; picking = false; cur = null; heat = {}; hist = [];
        }
        if((scanT -= $Time.delta) <= 0){ scanT = SCAN; if(show == null) scan(); }
        let W = $Core.graphics.getWidth(), H = $Core.graphics.getHeight(), asp = W / H * 1.25, dt = $Math.min(0.1, $Time.delta / 60);        // 1.25: the scores and buttons take a part of the height
        if(freeze > 0) freeze -= $Time.delta;
        let l = subjects(); if(l == null && !V.set) return;
        if(l != null && show != null && lead != null && !ok(lead) && l.length > 0 && freeze <= 0 && lead.dead){ freeze = 40; lead = null; }          // stay a moment where somebody fell
        if(!owned){ owned = true; pinch = -1; oldMin = $Vars.renderer.minZoom; }
        let r = $Vars.renderer; r.minZoom = $Math.min(oldMin, 0.15); hands(); if(!on()){ release(); return; }
        // two fingers: the game turns its own (unused) scale, and what it turns is passed on to the zoom
        let sc = r.getScale(); if(pinch > 0 && $Core.input.isTouched(1)){ if($Math.abs(sc / pinch - 1) > 0.002) setZoom(zoom() * sc / pinch); pinch = sc; } else { r.setScale($Math.sqrt(r.minScale() * r.maxScale())); pinch = r.getScale(); }
        let have = l != null && l.length > 0 && freeze <= 0 && frame(l, asp);
        if(!have && show == null && cur != null && freeze <= 0){ box = {x: focus.x, y: focus.y, w: $Mathf.clamp(focus.spread * 3.5 + 300, 600, 1600)}; lead = null; }
        if(box == null) return;
        if($Math.abs(box.w - V.goal) > V.goal * 0.1 || !fit()) V.goal = box.w; let w = (fit() ? V.goal : FIXED) / zoom(), x = box.x, y = box.y;
        // closer than the whole fight: stay with the lead
        let near = $c14(w, asp), c = near(x, y, 0.26); x = c[0]; y = c[1];
        if(!V.set || $Mathf.dst(V.x, V.y, x, y) > $Math.max(w, V.w) * 1.4){ V.x = x; V.y = y; V.w = w; V.vx = V.vy = V.vw = 0; V.set = true; cuts++; }
        spring(V, "x", "vx", x, 0.55, dt); spring(V, "y", "vy", y, 0.55, dt); spring(V, "w", "vw", w, 0.6, dt); c = near(V.x, V.y, 0.4); V.x = c[0]; V.y = c[1];
        aim.x = V.x; aim.y = V.y; aim.view = V.w; aim.set = true;
        inp.logicCutscene = true; inp.logicCamPan.set(V.x, V.y); inp.logicCamSpeed = 1000;
        inp.logicCutsceneZoom = $Mathf.clamp((W / V.w - r.minZoom) / (r.maxZoom - r.minZoom), 0, 1);
    }
function $t3(e){ try{ $b3(e); }catch(err){} }
function $b3(e){ let u = e.unit; if(u != null && !$Vars.headless) burst(u.x, u.y, $Math.sqrt(u.maxHealth) / 25 + (u.isBoss() ? 25 : 0), (u.isBoss() ? "Boss down: " : "Destroyed: ") + u.type.localizedName); }
function $t4(e){ try{ return $b4(e); }catch(err){} }
function $b4(e){ let t = e.tile, b = t.build; if(t == null || b == null || $Vars.headless) return;
    burst(b.x, b.y, (b.block instanceof CoreBlock ? 40 : 0) + $Math.sqrt(b.maxHealth) / 30, (b.block instanceof CoreBlock ? "Core destroyed: " : "Destroyed: ") + b.block.localizedName); }
function $t5(){ try{ return $b5(); }catch(e){} }
function $b5(){
        if($Vars.headless || !on() || area == null && !picking) return;
        $Draw.z(Layer.overlayUI);
        if(area != null){
            $Draw.color($Pal.accent, 0.08); Fill.circle(area.x, area.y, area.r);
            $Draw.color($Pal.accent, 0.7); $Lines.stroke(2); $Lines.dashCircle(area.x, area.y, area.r);
        }
        if(picking){ let p = $Core.input.mouseWorld(); $Draw.color($Pal.accent, 0.5 + $Mathf.absin($Time.time, 6, 0.4)); $Lines.stroke(1.5); $Lines.dashCircle(p.x, p.y, area != null ? area.r : 320); }
        $Draw.reset();
    }
function $t6(){ try{ $b6(); }catch(e){ Log.err("[Synapse] spectator HUD: " + e); } }
function $b6(){
        $Vars.ui.hudGroup.fill(cons($f15));
        $Vars.ui.hudGroup.fill(cons($f16));
    }
function $c7(seen){ return u => {
        if(u.dead || !u.isAdded()) return;
        seen[u.id] = 1;
        let hp = u.health + u.shield, prev = lastHp[u.id];
        lastHp[u.id] = hp;
        // v14.94: only ACTIVITY counts (damage taken, firing); size and boss status only multiply it, so a big group
        // that is doing nothing scores nothing
        let s = 0;
        if(prev != null && prev > hp) s += $Math.sqrt(prev - hp) * 0.35;
        if(u.isShooting) s += 0.8 + u.hitSize / 30;
        let boss = u.isBoss() || BOSSES[u.type.name] != null;
        if(s > 0){ if(boss) s = s * 3 + 6; else if(u.hitSize > 60) s *= 1.5; }
        add(u.x, u.y, s, u);
        if(boss){ let c = cell(key(u.x, u.y)); if(c.boss == null) c.boss = u; }
    }; }
function $c8(now, out){ return u => { if(u == focus.lead || !ok(u) || !inArea(u.x, u.y)) return; if(u.isShooting) busyT[u.id] = now; let b = busyT[u.id]; if(b === undefined || now - b > 240){ if(b !== undefined) delete busyT[u.id]; return; } if($Mathf.dst(u.x, u.y, focus.x, focus.y) < CS * 2.2 + u.hitSize) out.push(u); }; }
function $c9(l){ return u => { let g = 1e9, w = null; l.forEach(e => { if(e.team != u.team){ let d = u.dst(e) - half(u) - half(e); if(d < g){ g = d; w = e; } } }); return [g, w]; }; }
function $f10(u){ return (u.hitSize); }
function $f11(a, b){ return (a - b); }
function $c12(asp){ return q => $Math.max(q[2] - q[0], (q[3] - q[1]) * asp); }
function $f13(p, q){ return (p.dst2(lead) - q.dst2(lead)); }
function $c14(w, asp){ return (px, py, k) => { if(!ok(lead)) return [px, py]; let a = w * k, b = w / asp * k; return [$Mathf.clamp(px, lead.x - a, lead.x + a), $Mathf.clamp(py, lead.y - b, lead.y + b)]; }; }
function $f15(t){
            t.bottom().left(); t.marginBottom(170);
            t.visibility = boolp($f17);      // v23.2.2: the size picker is there on phones
            let b = t.button(Icon.eye, Styles.clearNoneTogglei, run($f18)).size(46).get();
            b.update(run($c19(b)));
            b.addListener(new Tooltip(cons($f20)));
            // v14.91: area controls (shown while spectating): pick an area by tapping the map, grow / shrink it, clear it
            let tip = $f21;
            // v18.6: how close: smaller, bigger, back to 100%, and whether the view fits itself to the fight
            t.table(cons($c22(tip))).visible(boolp($f23));
            t.table(cons($c24(tip))).visible(boolp($f25));
        }
function $f16(t){
            t.bottom(); t.marginBottom(90); t.touchable = Touchable.disabled;
            t.visibility = boolp($f26);
            t.label(prov($f27)).style(Styles.outlineLabel);
        }
function $f17(){ return ($Vars.state.isGame() && $Vars.ui.hudfrag.shown && !($Vars.mobile && $Vars.control.input.block != null)); }
function $f18(){ return ($Core.settings.put(KEY, java.lang.Boolean.valueOf(!on()))); }
function $c19(b){ return () => b.setChecked(on()); }
function $f20(tt){ return (tt.background(Styles.black6).margin(6).add("Spectator camera")); }
function $f21(el, s){ return (el.addListener(new Tooltip(cons($c28(s))))); }
function $c22(tip){ return z => {
                tip(z.button("-", Styles.cleart, run($f29)).size(46).get(), "Zoom out (mouse wheel or two fingers too)");
                z.button("100%", Styles.cleart, run($f30)).size(64, 46).get().getLabel().setText(prov($f31));
                tip(z.button("+", Styles.cleart, run($f32)).size(46).get(), "Zoom in");
                let ft = z.button("Fit", Styles.flatTogglet, run($f33)).size(52, 40).pad(3).get(); ft.update(run($c34(ft))); tip(ft, "Fit the view to the fight. Off: the view keeps its size and only follows");
            }; }
function $f23(){ return (on()); }
function $c24(tip){ return a => {
                let pk = a.button(Icon.map, Styles.clearNoneTogglei, run($f35)).size(46).get();
                pk.update(run($c36(pk))); tip(pk, "Spectate an area: tap the map");
                let sz = new Table(); a.add(sz); sz.visibility = boolp($f37);
                tip(sz.button(Icon.add, Styles.clearNonei, run($f38)).size(46).get(), "Bigger area");
                tip(sz.button(Icon.down, Styles.clearNonei, run($f39)).size(46).get(), "Smaller area");
                tip(sz.button(Icon.cancel, Styles.clearNonei, run($f40)).size(46).get(), "Whole map");
            }; }
function $f25(){ return (on()); }
function $f26(){ return (on() && owned && show == null && $Vars.state.isGame() && $Vars.ui.hudfrag.shown); }
function $f27(){ return ("[lightgray]Spectating[]  " + focus.why); }
function $c28(s){ return tt => tt.background(Styles.black6).margin(6).add(s); }
function $f29(){ return (setZoom(zoom() / 1.2)); }
function $f30(){ return (setZoom(1)); }
function $f31(){ return ($Math.round(zoom() * 100) + "%"); }
function $f32(){ return (setZoom(zoom() * 1.2)); }
function $f33(){ return (setFit(!fit())); }
function $c34(ft){ return () => ft.setChecked(fit()); }
function $f35(){ picking = !picking; }
function $c36(pk){ return () => pk.setChecked(picking); }
function $f37(){ return (area != null); }
function $f38(){ if(area != null) area.r = $Math.min(1600, area.r * 1.3); }
function $f39(){ if(area != null) area.r = $Math.max(80, area.r / 1.3); }
function $f40(){ area = null; picking = false; cur = null; hist = []; }
})();
