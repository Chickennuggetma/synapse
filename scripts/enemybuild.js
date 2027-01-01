// v14.43: enemy support units build (setting "Enemy builders build bases", on by default).
// Support units in the waves that can build (the Mono line - Poly, Mega, Quad, Oct and the Synapse tiers - and the Salve
// line) are given building projects: forward outposts of turrets behind a wall arc with a mender, repair stations beside
// the enemy's own route that heal passing units, and from build tier 5 whole forts with shields and overdrive. Later
// projects often grow next to earlier ones, so bases form. What they can build follows the wave: build tier 1 from wave
// 2 up to tier 10 from wave 175 (the waves at which each unit tier arrives, see modwaves.js).
// Rules: only on wave maps where the wave team has no core (survival) and not in PvP. While it is active the wave team
// builds for free and its buildings run without power or ammo (team rules infiniteResources + cheat - vanilla already
// gives the wave team free building on attack maps and in the campaign); turning the setting off restores both.
// Nothing is built on the enemy's ground route (the flow field from each spawn to your core, 3 tiles either side), within
// 25 tiles of a spawn, or inside the enemy-core build radius round your cores.
const $Vars = Vars, $UnitTypes = UnitTypes, $Math = Math, $Mathf = Mathf, $Time = Time, $Log = Log;
(function(){
const KEY = "synapse-enemybuild", TAG = "synapse-eb";
const B = [0, 2, 10, 22, 38, 55, 75, 95, 120, 145, 175];
const T = {
    turret: [["duo", "hail"], ["duo", "hail", "arc", "scatter"], ["lancer", "arc", "hail", "scatter"], ["salvo", "lancer", "synapse-picket"],
        ["ripple", "fuse", "salvo", "synapse-lookout"], ["ripple", "cyclone", "fuse", "swarmer", "synapse-longwatch"],
        ["cyclone", "spectre", "synapse-tempest", "swarmer"], ["spectre", "meltdown", "foreshadow", "synapse-pyroclast"],
        ["synapse-skybreaker", "synapse-immolator", "synapse-longinus", "foreshadow"], ["synapse-cataclysm", "synapse-conflagration", "synapse-requiem"],
        ["synapse-behemoth", "synapse-gehenna", "synapse-eventide", "synapse-cataclysm"]],
    wall: ["copper-wall-large", "titanium-wall-large", "titanium-wall-large", "plastanium-wall-large", "thorium-wall-large", "synapse-huge-thorium-wall",
        "synapse-huge-phase-wall", "synapse-huge-surge-wall", "synapse-huge-identitum-wall", "synapse-massive-identitum-wall"],
    heal: ["mender", "mender", "mend-projector", "mend-projector", "mend-projector", "synapse-restoration-projector", "synapse-restoration-projector",
        "synapse-renewal-projector", "synapse-renewal-projector", "synapse-rebirth-spire"],
    repair: [null, "repair-point", "repair-point", "repair-turret", "repair-turret", "synapse-repair-array", "synapse-repair-array", "synapse-repair-spire",
        "synapse-repair-nexus", "synapse-repair-apex"],
    shield: [null, null, null, "force-projector", "force-projector", "force-projector", "synapse-aegis-projector", "synapse-aegis-projector",
        "synapse-bastion-projector", "synapse-bastion-projector"],
    boost: [null, null, null, null, "overdrive-projector", "overdrive-projector", "overdrive-projector", "overdrive-dome", "overdrive-dome", "overdrive-dome"]
};
let L = null, builders = new ObjectSet();
function blk(n){ let b = n == null ? null : $Vars.content.block(n); return b != null && b.isVisible() ? b : null; }
Events.on(EventType.ContentInitEvent, () => {
    $t1();
    [$UnitTypes.poly, $UnitTypes.mega, $UnitTypes.quad, $UnitTypes.oct].forEach($f4);
});
function ladder(){
    if(L != null) return L;
    L = {};
    for(let k in T) L[k] = T[k].map($f5);
    return L;
}

function tier(){ let w = $Vars.state.wave, t = 1; for(let i = 1; i < B.length; i++) if(w >= B[i]) t = i; return t; }
function pick(k, t){                       // the best block of this kind at or below tier t
    let l = ladder()[k];
    for(let i = t - 1; i >= 0; i--){ let e = l[i]; if(Array.isArray(e) ? e.length > 0 : e != null) return Array.isArray(e) ? e[$Math.floor($Math.random() * e.length)] : e; }
    return null;
}
function turretFor(t){ return pick("turret", $Math.random() < 0.7 ? t + 1 : t); }     // turret rows start at tier 0 (index = tier)

// ---------------------------------------------------------------- state
let paths = [], blocked = new IntSet(), bases = [], projects = [], cool = {}, nextAt = 0, pathAt = 0, active = false;
Events.on(EventType.WorldLoadEvent, () => { paths = []; blocked.clear(); bases = []; projects = []; cool = {}; nextAt = 0; pathAt = 0; active = false; L = null; });

function enemyCores(team){ let out = []; $Vars.state.teams.active.each(cons($c6(team, out))); return out; }

function computePaths(team){
    paths = []; blocked.clear();
    let w = $Vars.world.width(), h = $Vars.world.height(), cores = enemyCores(team);
    if(cores.length == 0) return;
    let field = null;
    try{ field = $Vars.pathfinder.getField(team, Pathfinder.costGround, Pathfinder.fieldCore); }catch(e){}
    $Vars.spawner.getSpawns().each(cons(sp => {
        let pts = [];
        if(field != null && field.hasCompleteWeights()){
            let wt = field.completeWeights, x = sp.x, y = sp.y;
            for(let i = 0; i < 6000; i++){
                pts.push(Point2.pack(x, y));
                let best = 2147483647, bx = -1, by = -1;
                for(let d = 0; d < 4; d++){
                    let p = Geometry.d4[d], nx = x + p.x, ny = y + p.y;
                    if(nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                    let v = wt[nx + ny * w];
                    if(v != -1 && v < best){ best = v; bx = nx; by = ny; }
                }
                if(bx < 0 || best >= wt[x + y * w]) break;
                x = bx; y = by;
                let t = $Vars.world.tile(x, y);
                if(t != null && t.build != null && t.build.team != team && t.build.block instanceof CoreBlock) break;
            }
        }
        if(pts.length < 20){                 // flyers only, or the field isn't ready: a straight line to the nearest core
            pts = [];
            let c = cores.reduce($c7(sp)), n = $Math.floor(sp.dst(c) / 8);
            for(let i = 0; i <= n; i++) pts.push(Point2.pack($Math.round($Mathf.lerp(sp.x, c.tileX(), i / n)), $Math.round($Mathf.lerp(sp.y, c.tileY(), i / n))));
        }
        paths.push(pts);
        pts.forEach($f8);
    }));
}

// ---------------------------------------------------------------- layout
function lohi(s){ return [-$Math.floor((s - 1) / 2), $Math.floor(s / 2)]; }
function fits(b, x, y, team, occ, spawns, cores, coreR){
    let r = lohi(b.size);
    for(let dx = r[0]; dx <= r[1]; dx++) for(let dy = r[0]; dy <= r[1]; dy++){
        let k = Point2.pack(x + dx, y + dy);
        if(occ.contains(k) || blocked.contains(k)) return false;
    }
    let wx = x * 8 + b.offset, wy = y * 8 + b.offset;
    for(let i = 0; i < spawns.length; i++) if($Mathf.dst(wx, wy, spawns[i].worldx(), spawns[i].worldy()) < 25 * 8) return false;
    for(let i = 0; i < cores.length; i++) if($Mathf.dst(wx, wy, cores[i].x, cores[i].y) < coreR + b.size * 4) return false;
    return Build.validPlace(b, team, x, y, 0, true, false);
}
function mark(b, x, y, occ){ let r = lohi(b.size); for(let dx = r[0]; dx <= r[1]; dx++) for(let dy = r[0]; dy <= r[1]; dy++) occ.add(Point2.pack(x + dx, y + dy)); }

function layout(kind, t, cx, cy, fx, fy, team){
    let occ = new IntSet(), plans = [], spawns = [], cores = enemyCores(team);
    $Vars.spawner.getSpawns().each(cons($c9(spawns)));
    let coreR = $Math.max($Vars.state.rules.enemyCoreBuildRadius, 50 * 8);
    let px = -fy, py = fx;                                // sideways
    const put = $c10(team, occ, spawns, cores, coreR, plans);
    let big = 2, n = 0;
    if(kind == "repair"){
        if(!put(pick("repair", t), cx, cy, 3)) return [];
        put(pick("heal", t), cx - fx * 3 + px * 2, cy - fy * 3 + py * 2, 4);
        big = 3;
    }else{
        let count = (kind == "fort" ? 2 : 1) + (t >= 4 ? 1 : 0) + (t >= 8 ? 1 : 0), tur = [];
        for(let i = 0; i < count; i++) tur.push(turretFor(t));
        tur = tur.filter($f11);
        if(tur.length == 0) return [];
        big = tur.reduce($f12, 1);
        tur.forEach((b, i) => { if(put(b, cx + px * (i - (tur.length - 1) / 2) * (big + 1), cy + py * (i - (tur.length - 1) / 2) * (big + 1), 3)) n++; });
        if(n == 0) return [];
        let back = big / 2 + 2;
        put(pick("heal", t), cx - fx * back, cy - fy * back, 5);
        if(t >= 4 && (kind == "fort" || $Math.random() < 0.45)) put(pick("shield", t), cx - fx * (back + 2) + px * 3, cy - fy * (back + 2) + py * 3, 6);
        if(t >= 5 && (kind == "fort" || $Math.random() < 0.25)) put(pick("boost", t), cx - fx * (back + 2) - px * 3, cy - fy * (back + 2) - py * 3, 6);
        if(kind == "fort") put(pick("repair", t), cx - fx * (back + 4), cy - fy * (back + 4), 6);
    }
    // a wall arc toward your core (a full ring round a fort)
    let wall = pick("wall", t);
    if(wall != null){
        let R = big / 2 + 2 + wall.size + (kind == "fort" ? 3 : 0), span = kind == "fort" ? $Math.PI : $Math.PI * 0.45;
        let base = $Math.atan2(fy, fx), step = wall.size / R;
        for(let a = -span; a <= span + 1e-6; a += step) put(wall, cx + $Math.cos(base + a) * R, cy + $Math.sin(base + a) * R, 0);
    }
    return plans;
}

function site(kind, team){
    let cores = enemyCores(team);
    if(cores.length == 0 || paths.length == 0) return null;
    let x, y;
    if(kind != "repair" && bases.length > 0 && $Math.random() < 0.5){        // grow an existing base
        let b = bases[$Math.floor($Math.random() * bases.length)], a = $Math.random() * $Math.PI * 2, r = 9 + $Math.random() * 8;
        x = b[0] + $Math.cos(a) * r; y = b[1] + $Math.sin(a) * r;
    }else{
        let p = paths[$Math.floor($Math.random() * paths.length)];
        if(p.length < 12) return null;
        let i = $Math.floor(p.length * (0.15 + $Math.random() * 0.5)), a = p[i], c = p[$Math.min(p.length - 1, i + 6)];
        let dx = Point2.x(c) - Point2.x(a), dy = Point2.y(c) - Point2.y(a), l = $Math.max(1, $Math.hypot(dx, dy));
        let side = $Math.random() < 0.5 ? 1 : -1, off = kind == "repair" ? 5 + $Math.random() * 2 : 7 + $Math.random() * 7;
        x = Point2.x(a) - dy / l * off * side; y = Point2.y(a) + dx / l * off * side;
    }
    let c = cores.reduce((m, k) => k.dst2(x * 8, y * 8) < m.dst2(x * 8, y * 8) ? k : m);
    let fx = c.tileX() - x, fy = c.tileY() - y, l = $Math.max(1, $Math.hypot(fx, fy));
    return [x, y, fx / l, fy / l];
}

// ---------------------------------------------------------------- rules and the director
function setRules(on){
    let r = $Vars.state.rules, tr = r.waveTeam.rules(), had = r.tags.containsKey(TAG);
    if(on && !had){ r.tags.put(TAG, (tr.infiniteResources ? "1" : "0") + (tr.cheat ? "1" : "0")); tr.infiniteResources = true; tr.cheat = true; }
    else if(!on && had){ let s = String(r.tags.get(TAG)); tr.infiniteResources = s.charAt(0) == "1"; tr.cheat = s.charAt(1) == "1"; r.tags.remove(TAG); }
}
function wanted(){
    let r = $Vars.state.rules;
    return Core.settings.getBool(KEY, true) && r.waves && !r.pvp && !r.editor && !r.waveTeam.data().hasCore() && !r.polygonCoreProtection;
}
function release(p){ $t2(p); cool[p.u.id] = $Time.time + 60 * 25; }

let tick = 0;
Events.run(Trigger.update, () => {
    return $t3();
});

module.exports = {key: KEY, tier: tier, projects: () => projects, bases: () => bases, paths: () => paths, ladder: ladder};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] enemy builders: " + e); } }
function $b1(){
        ["mono", "medic"].forEach($f13);   // v14.62: tiers 1-10
    }
function $t2(p){ try{ $b2(p); }catch(e){} }
function $b2(p){ if(p.u.isValid() && !p.u.dead){ p.u.plans.clear(); p.u.resetController(); } }
function $t3(){ try{ return $b3(); }catch(e){ $Log.err("[Synapse] enemy builders: " + e); nextAt = $Time.time + 600; } }
function $b3(){
        if(!$Vars.state.isPlaying() || $Vars.net.client() || ++tick % 30 != 0) return;
        let on = wanted();
        if(on != active){ active = on; setRules(on); if(!on){ projects.forEach(release); projects = []; } }
        if(!on) return;
        let team = $Vars.state.rules.waveTeam, now = $Time.time;
        if(now >= pathAt){ computePaths(team); pathAt = now + 60 * 60; }
        // projects in progress
        projects = projects.filter($c14(now));
        if(now < nextAt) return;
        let t = tier(), data = team.data();
        let turrets = $Vars.indexer.getFlagged(team, BlockFlag.turret).size;
        if(data.buildings.size > 60 + 40 * t || projects.length >= 1 + $Math.floor(t / 3)) return;
        // an idle builder of the wave team
        let u = null;
        data.units.each(cons(x => {
            if(u == null && builders.contains(x.type) && x.canBuild() && !x.isPlayer() && x.plans.isEmpty() && !(cool[x.id] > now) && !projects.some($c15(x))) u = x;
        }));
        if(u == null) return;
        let roll = $Math.random(), kind = t >= 5 && roll < 0.18 ? "fort" : t >= 2 && roll < 0.5 ? "repair" : "outpost";
        if(kind != "repair" && turrets > 4 + 3 * t) kind = "repair";
        for(let attempt = 0; attempt < 6; attempt++){
            let s = site(kind, team);
            if(s == null) break;
            let plans = layout(kind, t, s[0], s[1], s[2], s[3], team);
            if(plans.length == 0) continue;
            u.plans.clear();
            plans.forEach(e => u.addBuild(new BuildPlan(e[1], e[2], 0, e[0]), true));
            u.controller(new BuilderAI());
            projects.push({u: u, x: s[0], y: s[1], kind: kind, until: now + 60 * 240});
            $Log.info("[Synapse] enemy " + u.type.name + " builds a tier " + t + " " + kind + " (" + plans.length + " blocks) at " + $Math.round(s[0]) + "," + $Math.round(s[1]));
            break;
        }
        nextAt = now + $Math.max(240, 1200 - 90 * t);
    }
function $f4(t){ return (builders.add(t)); }
function $f5(e){ return (Array.isArray(e) ? e.map(blk).filter($f16) : blk(e)); }
function $c6(team, out){ return d => { if(d.team != team) d.cores.each(cons($c17(out))); }; }
function $c7(sp){ return (a, b) => sp.dst2(a) < sp.dst2(b) ? a : b; }
function $f8(p){ let px = Point2.x(p), py = Point2.y(p); for(let dx = -3; dx <= 3; dx++) for(let dy = -3; dy <= 3; dy++) blocked.add(Point2.pack(px + dx, py + dy)); }
function $c9(spawns){ return s => spawns.push(s); }
function $c10(team, occ, spawns, cores, coreR, plans){ return (b, wx, wy, rad) => {
        if(b == null) return false;
        let bx = $Math.round(wx), by = $Math.round(wy);
        for(let r = 0; r <= rad; r++){
            for(let dx = -r; dx <= r; dx++) for(let dy = -r; dy <= r; dy++){
                if($Math.max($Math.abs(dx), $Math.abs(dy)) != r) continue;
                if(fits(b, bx + dx, by + dy, team, occ, spawns, cores, coreR)){ mark(b, bx + dx, by + dy, occ); plans.push([b, bx + dx, by + dy]); return true; }
            }
        }
        return false;
    }; }
function $f11(b){ return (b != null); }
function $f12(m, b){ return ($Math.max(m, b.size)); }
function $f13(line){ let ls = require("ascendant-data").lines[line] || []; ls.forEach($f18); }
function $c14(now){ return p => {
            if(!p.u.isValid() || p.u.dead) return false;
            if(p.u.plans.isEmpty() || now > p.until){
                if(p.u.plans.isEmpty()) bases.push([p.x, p.y]);
                release(p); return false;
            }
            return true;
        }; }
function $c15(x){ return p => p.u == x; }
function $f16(b){ return (b != null); }
function $c17(out){ return c => out.push(c); }
function $f18(n, i){ let t = $Vars.content.unit(n); if(t != null && i < 10) builders.add(t); }
})();
