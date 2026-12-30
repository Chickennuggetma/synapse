// v7.9.2: one shared pass over the units for all the per-frame scripts. Before this, about thirty update and draw
// listeners each walked every unit on the map through a Java->JS callback every frame (15000+ calls a frame on a
// 500-unit save, plus the garbage each callback makes). Now the unit list is gathered once per update and once per draw:
//   all(f)            every live unit
//   each(f)           units near the screen (wide margin; draw-time use)
//   ofType(type, f)   every live unit of one type
//   ofTypes(arr, f)   every live unit of any of the types in arr
// The cache is refreshed by this module's own listeners, which register before any script that requires it.
const MARGIN = 400;
let phase = 0, built = -1, all = [], near = [], byId = {}, tracked = [];
let drawing = false, small = null;       // v17.4: small(u, f), set by terrainview.js, shrinks what f draws for a unit standing in a hole
Events.run(Trigger.update, () => { phase++; drawing = false; });
Events.run(Trigger.draw, () => { phase++; drawing = true; });

function refresh(){
    if(built == phase) return;
    built = phase;
    all.length = 0; near.length = 0;
    for(let i = 0; i < tracked.length; i++) byId[tracked[i]].length = 0;
    let cull = !Vars.headless && Core.camera != null, cx = 0, cy = 0, hw = 0, hh = 0;
    if(cull){ let cam = Core.camera; cx = cam.position.x; cy = cam.position.y; hw = cam.width / 2 + MARGIN; hh = cam.height / 2 + MARGIN; }
    let n = Groups.unit.size();
    for(let i = 0; i < n; i++){
        let u = Groups.unit.index(i);
        if(u == null || u.dead) continue;
        all.push(u);
        let b = byId[u.type.id];
        if(b != null) b.push(u);
        if(cull){ let m = u.hitSize * 2; if(Math.abs(u.x - cx) < hw + m && Math.abs(u.y - cy) < hh + m) near.push(u); }
    }
}
function track(type){
    if(type != null && byId[type.id] == null){ byId[type.id] = []; tracked.push(type.id); built = -1; }
}
function runList(a, f){
    for(let i = 0; i < a.length; i++){ let u = a[i]; if(u.dead) continue; if(drawing && small != null && small.on(u)) small.draw(u, f); else f(u); }
}
module.exports = {
    shrinker: s => { small = s; },
    all: f => { refresh(); runList(all, f); },
    each: f => { refresh(); runList(near, f); },
    ofType: (type, f) => { if(type == null) return; track(type); refresh(); runList(byId[type.id], f); },
    ofTypes: (types, f) => {
        for(let i = 0; i < types.length; i++) track(types[i]);
        refresh();
        for(let i = 0; i < types.length; i++) if(types[i] != null) runList(byId[types[i].id], f);
    }
};
