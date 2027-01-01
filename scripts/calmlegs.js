// v19.2: legs never race. The game moves a foot as fast as the body turns or is thrown about, and a unit steered by the network can turn very fast. Just before drawing, each foot and knee
// of the bigger walkers may only have moved a small share of the leg's length since the last frame. (The Spar's legs are walked by sparbody.js itself.)
const $Math = Math, $Vars = Vars;
let LAST = {}, sweep = 0;
function near(p, o, m){ let dx = p.x - o[0], dy = p.y - o[1], d = $Math.sqrt(dx * dx + dy * dy); if(d > m){ p.x = o[0] + dx / d * m; p.y = o[1] + dy / d * m; } o[0] = p.x; o[1] = p.y; }
if(!$Vars.headless) Events.run(Trigger.preDraw, () => {
    if($Vars.state.isPaused() || !$Vars.state.isGame()) return;
    let t = Time.time, dt = $Math.min(3, Time.delta);
    if((sweep += dt) > 300){ sweep = 0; for(let id in LAST) if(t - LAST[id].t > 60) delete LAST[id]; }
    Groups.unit.each($f1, $c2(dt, t));
});
module.exports = {last: () => LAST};
function $f1(u){ return (u.hitSize >= 40 && u.type.legCount > 0 && u.legs != null && u.legs.length > 0 && u.type.name.startsWith("synapse-") && !u.type.name.startsWith("synapse-spar-")); }
function $c2(dt, t){ return u => {
        let L = u.legs, s = LAST[u.id], len = u.type.legLength, m = len * 0.06 * dt + $Math.sqrt(u.vel.x * u.vel.x + u.vel.y * u.vel.y) * dt * 1.2;
        if(s == null || s.f.length != L.length || t - s.t > 10 || Mathf.dst(u.x, u.y, s.x, s.y) > len * 0.7){ s = LAST[u.id] = {f: []}; for(let i = 0; i < L.length; i++) s.f.push([[L[i].base.x, L[i].base.y], [L[i].joint.x, L[i].joint.y]]); }
        else for(let i = 0; i < L.length; i++){ near(L[i].base, s.f[i][0], m); near(L[i].joint, s.f[i][1], m); }
        s.t = t; s.x = u.x; s.y = u.y;
    }; }
