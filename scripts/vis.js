// v7.9.2: one shared pass over the units for all the per-frame scripts. Before this, about thirty update and draw
// listeners each walked every unit on the map through a Java->JS callback every frame (15000+ calls a frame on a
// 500-unit save, plus the garbage each callback makes). Now the unit list is gathered once per update and once per draw.
// v23.6: and it is sorted by unit type. Most scripts are about one type or one family; asking every unit "are you one of mine?" some 80 times a frame was the
// main reason for low frame rates on phones (a phone needs about a thousandth of a millisecond for every single look at a unit). Now they ask once per type.
//   all(f)               every live unit
//   each(f)              units near the screen (wide margin; draw-time use)
//   ofType(type, f)      every live unit of one type                         eachType(type, f)       ... near the screen
//   ofTypes(arr, f)      every live unit of any of the types in arr
//   of(key, test, f)     every live unit whose type passes test(type)        eachOf(key, test, f)    ... near the screen
//                        key names the question, its answer is remembered per type until another map is loaded: test may only look at the type
//   sick(f)              every live unit with any status effect               eachSick(f)             ... near the screen
// The cache is refreshed by this module's own listeners, which register before any script that requires it.
const MARGIN = 400, CLOSE = 140;       // v23.6: how far outside the screen a unit still counts as near it: big ones 50 tiles, those under 4 tiles wide 17
let phase = 0, built = -1, all = [], near = null, ill = null, illNear = null;
let G = {}, here = [], sig = 0, asked = {}, sweep = 0;       // G: type id -> {t: type, l: its live units, n: those near the screen}; here: the groups of types on the map
let drawing = false, small = null;       // v17.4: small(u, f), set by terrainview.js, shrinks what f draws for a unit standing in a hole
const prof = require("profiler"); let aged = 0;       // v23.6: wakes the scripts that only care about certain units (profiler.js, only())
Events.run(Trigger.update, () => { phase++; drawing = false; if(++aged >= 60){ aged = 0; if(!Vars.state.isPaused()) prof.age(60); } refresh(); });
Events.run(Trigger.draw, () => { phase++; drawing = true; });
Events.on(EventType.WorldLoadEvent, () => { asked = {}; G = {}; here = []; built = -1; sig++; prof.fresh(); });

function refresh(){
    if(built == phase) return;
    built = phase;
    if(++sweep > 1200){ sweep = 0; here = here.filter($f1); sig++; }
    all.length = 0; near = ill = illNear = null;
    for(let i = 0; i < here.length; i++){ here[i].l.length = 0; here[i].n = null; }
    let U = Groups.unit, n = U.size();
    for(let i = 0; i < n; i++){
        let u = U.index(i);
        if(u == null || u.dead) continue;
        all.push(u);
        let t = u.type, id = t.id, g = G[id];
        if(g === undefined){ g = G[id] = {id: id, t: t, l: [], n: null, w: prof.gatesOf(String(t.name))}; here.push(g); sig++; }
        if(g.w !== null && g.l.length == 0) prof.wake(g.w);
        g.l.push(u);
    }
}
/** who is near the screen is only looked at when something asks for it (drawing does, the updates hardly ever) */
function around(){
    if(near != null) return near; near = [];
    for(let i = 0; i < here.length; i++) here[i].n = [];
    if(Vars.headless || Core.camera == null) return near;
    let cam = Core.camera, cx = cam.position.x, cy = cam.position.y, w2 = cam.width / 2, h2 = cam.height / 2;
    for(let i = 0; i < here.length; i++){ let g = here[i]; if(g.l.length == 0) continue; let hs = g.t.hitSize, m = hs * 2 + (hs < 32 ? CLOSE : MARGIN), hw = w2 + m, hh = h2 + m; for(let j = 0; j < g.l.length; j++){ let u = g.l[j]; if(Math.abs(u.x - cx) < hw && Math.abs(u.y - cy) < hh){ near.push(u); g.n.push(u); } } }
    return near;
}
function runList(a, f){
    for(let i = 0; i < a.length; i++){ let u = a[i]; if(u.dead) continue; if(drawing && small != null && small.on(u)) small.draw(u, f); else f(u); }
}
/** the groups whose type passes the test */
function groups(key, test){
    let q = asked[key]; if(q === undefined) q = asked[key] = {sig: -1, g: [], yes: {}};
    if(q.sig != sig){ q.sig = sig; q.g = []; for(let i = 0; i < here.length; i++){ let g = here[i], y = q.yes[g.id]; if(y === undefined) y = q.yes[g.id] = !!test(g.t); if(y) q.g.push(g); } }
    return q.g;
}
function unwell(a){ let l = []; for(let i = 0; i < a.length; i++) if(!a[i].statusBits().isEmpty()) l.push(a[i]); return l; }
module.exports = {
    shrinker: s => { small = s; },
    all: f => { refresh(); runList(all, f); },
    each: f => { refresh(); runList(around(), f); },
    ofType: (type, f) => { if(type == null) return; refresh(); let g = G[type.id]; if(g !== undefined) runList(g.l, f); },
    eachType: (type, f) => { if(type == null) return; refresh(); let g = G[type.id]; if(g === undefined || g.l.length == 0) return; around(); runList(g.n, f); },
    ofTypes: (types, f) => {
        refresh();
        for(let i = 0; i < types.length; i++) if(types[i] != null){ let g = G[types[i].id]; if(g !== undefined) runList(g.l, f); }
    },
    of: (key, test, f) => { refresh(); let q = groups(key, test); for(let i = 0; i < q.length; i++) runList(q[i].l, f); },
    eachOf: (key, test, f) => { refresh(); let q = groups(key, test); if(q.length == 0) return; around(); for(let i = 0; i < q.length; i++) runList(q[i].n, f); },
    sick: f => { refresh(); if(ill == null) ill = unwell(all); runList(ill, f); },
    eachSick: f => { refresh(); if(illNear == null) illNear = unwell(around()); runList(illNear, f); }
};
function $f1(g){ if(g.l.length > 0) return true; delete G[g.id]; return false; }
