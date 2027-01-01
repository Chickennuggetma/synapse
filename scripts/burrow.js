// v19.0: the burrower line (Pebble .. Pangaea): digging and the eleven abilities. Units, sprites and lists: tools/gen_v220.py.
//   Digging: sink (can still be hit) -> under the ground (elevation 1, which every client gets, so nothing can target or hit it; it goes in a straight line under walls, a ridge of earth shows where) ->
//   cracks warn at the exit -> it breaks out and hurts what stands on top. Never out into a wall or deep water. Players: Shift or the Dig button; the AI digs towards what it can't reach yet.
//   Everything that searches runs every 10 ticks per unit; earth, holes and cracks are plain pictures in one list with a cap.
const $Color = Color, $Vars = Vars, $Math = Math, $Mathf = Mathf, $Units = Units, $Angles = Angles, $Layer = Layer, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Sounds = Sounds, $Time = Time, $Core = Core, $EventType = EventType, $Fill = Fill;
(function(){
const vis = require("vis"), kit = require("kit"), DATA = require("burrow-data"), P = "synapse-", N = Object.keys(DATA), cl = (v, a, b) => v < a ? a : v > b ? b : v;
const floatc2 = f => new Floatc2({get: f});
const ROSE = $Color.valueOf("ffa1c6"), DEEP = $Color.valueOf("b45b86"), EARTH = $Color.valueOf("726968"), DARK = $Color.valueOf("3a3436"), SAND = $Color.valueOf("908680");
//              dig: reach, ticks between, damage of the break-out     cd: ticks between two uses of the ability     dmg: its damage     r: its size
const K = {
    pebble:    {dig: 130, dcd: 330, out: 34, cd: 0},
    tremor:    {dig: 150, dcd: 480, out: 50, cd: 260, dmg: 70, r: 110},
    furrow:    {dig: 180, dcd: 540, out: 120, cd: 0, r: 15},
    scarp:     {dig: 200, dcd: 600, out: 260, cd: 780, hp: 1500, r: 11},
    fissure:   {dig: 240, dcd: 660, out: 600, cd: 480, dmg: 900, r: 200, eat: 1000},
    chasm:     {dig: 280, dcd: 720, out: 2600, cd: 1200, dmg: 4000, r: 34},
    rift:      {dig: 320, dcd: 780, out: 5500, cd: 840, dmg: 5600, r: 100},
    upheaval:  {dig: 380, dcd: 840, out: 13000, cd: 480, dmg: 3000, r: 330},
    seismarch: {dig: 440, dcd: 900, out: 30000, cd: 0, r: 330},
    orogen:    {dig: 520, dcd: 960, out: 45000, cd: 720, dmg: 60000, r: 40, hp: 60000},
    pangaea:   {dig: 600, dcd: 1200, out: 120000, cd: 1500, dmg: 9000, r: 250}
};
let T = {}, UT = [], S = {}, RG = {}, D = [], Z = [], W = [], TASKS = [], CRACKS = [], HOLES = [], LOOSE = null, SHARD = null, CONT = null, press = false, STATS = {}, clock = 0;
const hit = (k, n) => { STATS[k] = (STATS[k] || 0) + (n == null ? 1 : n); }, server = () => !$Vars.net.client(), nameOf = u => String(u.type.name).substring(8), under = u => u.elevation > 0.5;
const st = u => S[u.id] || (S[u.id] = {u: u, t: $Math.random() * 10, dcd: 60 + $Math.random() * 200, cd: 100 + $Math.random() * 200, k: under(u) ? 1 : 0, ph: 0, pt: 0, open: 0, lx: u.x, ly: u.y, ab: null, seen: false, px: u.x, py: u.y});
const at = (u, x, y) => { let r = (u.rotation - 90) * $Mathf.degRad, c = $Math.cos(r), s = $Math.sin(r); return [u.x + x * c - y * s, u.y + x * s + y * c]; };
const foes = (team, x, y, r, f) => $Units.nearbyEnemies(team, x - r, y - r, r * 2, r * 2, cons($c4(x, y, r, f)));
const sites = (team, x, y, r, d) => { if(server()) $Vars.indexer.allBuildings(x, y, r, cons($c5(team, d))); };
const mult = u => u.damageMultiplier * $Vars.state.rules.unitDamage(u.team);
const shove = (e, a, k, m) => { let p = cl(k * m / (m + e.mass()), 0.1, k); e.vel.add($Angles.trnsx(a, p), $Angles.trnsy(a, p)); };
const sound = (s, x, y, big, v) => { if($Vars.headless) return; if(big > 60) kit.big(s, 500).at(x, y, cl(1.1 - big / 260, 0.5, 1.1), v); else s.at(x, y, cl(1.35 - big / 100, 0.7, 1.3), v); };
const target = (u, r) => $Units.closestTarget(u.team, u.x, u.y, r, boolf($f6), boolf($f7));

// ---------------------------------------------------------------- pictures on the ground
/** r: name + 0..2; k: scale; life in ticks; grow: ticks until it has its full size; clip: cracks open along their length */
let age = 0, look = 0, NEAR = [];
function decal(r, x, y, rot, k, life, grow, z, clip){ if($Vars.headless) return; if(D.length > 700) D.splice(0, 60); let d = {r: r, x: x, y: y, a: rot, k: k, t: 0, b: age, l: life, g: grow || 1, z: z || $Layer.debris + 0.1, c: clip}; D.push(d); NEAR.push(d); if(NEAR.length > 700) look = 0; }
const pick = (n, want, sizes) => { let b = 0; for(let i = 1; i < 3; i++) if(sizes[i] <= want * 1.35) b = i; return [n + b, want / sizes[b]]; };       // the picture whose pixels come closest to the game's
/** a hole with its earth thrown up round it; wide ones get a ring of heaps instead of one enlarged picture, so that the stones keep their size */
function hole(x, y, w, life){
    let p = pick("pit", w, [15, 27, 47]); decal(p[0], x, y, 0, p[1], life, 8, $Layer.debris + 0.12); if(w < 52){ let m = pick("mound", w * 1.18, [18, 30, 50]); decal(m[0], x, y, 0, m[1], life, 8, $Layer.debris + 0.13); return; }
    for(let ring = 0; ring < 2; ring++){ let q = 21 + w * 0.05 - ring * 6, r = w * 0.5 + (ring == 0 ? q * 0.3 : -q * 0.15), n = $Math.round(6.28 * r / (q * 0.74)); for(let i = 0; i < n; i++){ let a = i * 360 / n + $Mathf.range(4), l = r + $Mathf.range(q * 0.14); heap(x + $Angles.trnsx(a, l), y + $Angles.trnsy(a, l), q * $Mathf.random(0.8, 1.12), life, $Layer.debris + 0.13 + ring * 0.01); } }
}
const heap = (x, y, w, life, z) => { let p = pick("heap", w, [10, 16, 24]); decal(p[0], x, y, $Mathf.random(3) * 90, p[1], life, 6, z); };
function star(x, y, r, life, grow){ let n = r > 60 ? 8 : 6, o = $Mathf.random(360); for(let i = 0; i < n; i++){ let L = r * $Mathf.random(0.75, 1.1), p = pick("crack", L, [30, 50, 80]); decal(p[0], x, y, o + i * 360 / n + $Mathf.range(12), p[1], life, grow, $Layer.debris + 0.11, true); } }
const DUST = new $Effect(46, 600, cons(e => { let r = e.rotation; $Draw.z($Layer.groundUnit + 5); $Angles.randLenVectors(e.id, $Math.round(cl(6 + r / 5, 6, 30)), r * (0.35 + 0.9 * e.finpow()), floatc2($c8(e, r))); }));
const WAVE = new $Effect(24, 600, cons(e => { $Draw.z($Layer.debris + 0.5); $Draw.color(ROSE, SAND, e.fin()); $Lines.stroke($Math.min(5, 1 + e.rotation * 0.05) * e.fout()); $Lines.circle(e.x, e.y, e.rotation * e.finpow()); }));
const ECHO = new $Effect(26, 200, cons(e => { $Draw.z($Layer.groundUnit + 6); $Draw.color(ROSE, DEEP, e.fin()); $Lines.stroke(1.2 + e.rotation * 0.06 * e.fout()); for(let i = 0; i < 2; i++) $Lines.poly(e.x, e.y, 8, e.rotation * (0.4 + 0.5 * i + 0.5 * e.finpow()), 22.5); }));
function dust(x, y, r){ if(!$Vars.headless) DUST.at(x, y, r); }

// ---------------------------------------------------------------- where it may come out
function open(x, y, r){
    let t = $Vars.world.tileWorld(x, y); if(t == null || t.solid() || t.floor().isDeep()) return false; if(r < 5) return true;
    for(let i = 0; i < 6; i++){ let q = $Vars.world.tileWorld(x + $Angles.trnsx(i * 60, r), y + $Angles.trnsy(i * 60, r)); if(q == null || q.staticDarkness() > 0 || q.solid() && q.build == null) return false; } return true;
}
/** the free place nearest to (x, y), looked for back towards the start and around it */
function exitAt(u, x, y){
    let r = $Math.min(u.hitSize * 0.3, 14), a = $Mathf.angle(u.x - x, u.y - y); if(open(x, y, r)) return [x, y];
    for(let k = 1; k <= 7; k++) for(let i = 0; i < 5; i++){ let b = a + [0, 40, -40, 85, -85][i], d = k * $Math.max(10, u.hitSize * 0.4), qx = x + $Angles.trnsx(b, d), qy = y + $Angles.trnsy(b, d); if(open(qx, qy, r)) return [qx, qy]; }
    return null;
}
function dig(u, x, y){
    let s = st(u), k = K[nameOf(u)], d = u.dst(x, y); if(s.ph != 0 || s.ab != null || d < u.hitSize) return false;
    if(d > k.dig){ x = u.x + (x - u.x) * k.dig / d; y = u.y + (y - u.y) * k.dig / d; } let e = exitAt(u, x, y); if(e == null || u.dst(e[0], e[1]) < u.hitSize) return false;
    s.ph = 1; s.pt = 0; s.sx = u.x; s.sy = u.y; s.ex = e[0]; s.ey = e[1]; s.len = u.dst(e[0], e[1]); s.v = k.dig / (52 + u.hitSize * 0.35); s.dcd = k.dcd * $Mathf.random(0.9, 1.2); hit("dig"); return true;
}
function brain(u, s, k, n){        // when does the AI dig?
    if(s.dcd > 0 || u.isPlayer()) return; let c = u.controller(), reach = k.dig + u.type.maxRange * 0.5;
    if(c instanceof CommandAI){
        if(c.targetPos != null){ if(u.dst(c.targetPos.x, c.targetPos.y) > k.dig * 0.6) dig(u, c.targetPos.x, c.targetPos.y); return; }
        if(c.attackTarget == null) reach = u.type.maxRange * 1.3;
    }
    let e = target(u, reach); if(e == null) return; let es = e.hitSize instanceof Function ? e.hitSize() : e.hitSize, d = u.dst(e), a = u.angleTo(e), gap = n == "pebble" ? 0 : (u.hitSize + es) * 0.38; if(d < u.hitSize * 1.6) return;
    if(!dig(u, u.x + $Angles.trnsx(a, d - gap), u.y + $Angles.trnsy(a, d - gap))) s.dcd = 60;
}
function travel(u, s, k, dt){
    s.pt += dt; let sink = 16 + u.hitSize * 0.12;
    if(s.ph == 1){ u.vel.scl(0.6); if(s.pt >= sink){ s.ph = 2; s.pt = 0; s.warn = -1; s.gone = 0; u.elevation = 1; } return; }
    if(s.ph == 2){
        let warn = 34 + u.hitSize * 0.12; s.gone = $Math.min(s.len, s.gone + s.v * dt); let f = s.gone / s.len; u.elevation = 1; u.vel.setZero(); u.set(s.sx + (s.ex - s.sx) * f, s.sy + (s.ey - s.sy) * f); u.rotation = $Angles.moveToward(u.rotation, $Mathf.angle(s.ex - s.sx, s.ey - s.sy), 6 * dt); calm(u);
        if(s.warn < 0 && s.len - s.gone < s.v * warn * 0.8){ s.warn = warn; if(!open(s.ex, s.ey, $Math.min(u.hitSize * 0.3, 14))){ let e = exitAt(u, s.ex, s.ey); if(e != null){ s.sx = u.x; s.sy = u.y; s.ex = e[0]; s.ey = e[1]; s.len = $Math.max(1, u.dst(s.ex, s.ey)); s.gone = 0; } } star(s.ex, s.ey, u.hitSize * 0.9 + 6, warn + 160, warn); }
        if(s.warn >= 0){ s.warn -= dt; if(s.warn <= 0 && s.gone >= s.len) burst(u, s, k); }
        return;
    }
    if(s.pt > 14){ s.ph = 0; s.pt = 0; }
}
const calm = u => { let m = u.mounts; for(let i = 0; i < m.length; i++) m[i].reload = $Math.max(m[i].reload, 12); };
function burst(u, s, k){
    u.elevation = 0; s.ph = 3; s.pt = 0; let r = u.hitSize * 0.75 + 6, d = k.out * mult(u), m = u.mass(); hit("out");
    foes(u.team, u.x, u.y, r, $c9(d, u, m)); sites(u.team, u.x, u.y, r, d * 0.6);
}
// what everybody sees, worked out from the elevation alone, so it is right on every client
function looks(u, s, dt){
    let down = under(u) || s.ph == 1, big = u.hitSize; if(down && !s.seen){ s.seen = true; hole(u.x, u.y, big * 1.05 + 4, 300); dust(u.x, u.y, big * 0.8 + 4); sound($Sounds.rockBreak, u.x, u.y, big, 0.6); s.lx = u.x; s.ly = u.y; }
    if(!down && s.seen){ s.seen = false; hole(u.x, u.y, big * 1.1 + 4, 360); dust(u.x, u.y, big * 1.1 + 6); if(!$Vars.headless) WAVE.at(u.x, u.y, big * 0.95 + 8); sound(big > 40 ? $Sounds.drillImpact : $Sounds.rockBreak, u.x, u.y, big, 0.8); if(big > 28) $Effect.shake(big * 0.05, big * 0.12, u);
        if(big > 20) for(let i = 0; i < 5; i++){ let a = i * 72 + $Mathf.range(20), q = big * 0.72, p = pick("crystal", big * 0.2, [8, 13, 19]); decal(p[0], u.x + $Angles.trnsx(a, q), u.y + $Angles.trnsy(a, q), 0, p[1], 240, 7, $Layer.debris + 0.6); } }
    s.k = $Mathf.approach(s.k, down ? 1 : 0, dt / (down ? 16 + big * 0.12 : 7));
    if(under(u)){ let w = cl(big * 0.55, 5, 46), step = w * 0.55, g = u.dst(s.lx, s.ly); if(g > step){ let a = $Mathf.angle(u.x - s.lx, u.y - s.ly), c = $Math.min(8, $Math.floor(g / step)); for(let i = 1; i <= c; i++){ let o = $Mathf.range(w * 0.16); heap(s.lx + $Angles.trnsx(a, step * i, o), s.ly + $Angles.trnsy(a, step * i, o), w * $Mathf.random(0.8, 1.1), 150, $Layer.debris + 0.3); } s.lx = u.x; s.ly = u.y; dust(u.x, u.y, w * 0.5); } }
}

// ---------------------------------------------------------------- the abilities: may(u, s, k) every 10 ticks when ready, returns true when it was used
const face = (u, e, tol) => $Angles.within(u.rotation, u.angleTo(e), tol);
const GO = {
    tremor(u, s, k){ let e = target(u, k.r * 0.8); if(e == null || !face(u, e, 40)) return false; let a = u.rotation, seen = {}, team = u.team, x = u.x, y = u.y, d = k.dmg * mult(u), m = u.mass() * 4, r = u.hitSize * 0.5; s.kick = 1; hit("slam"); sound($Sounds.drillImpact, x, y, 14, 0.5);
        TASKS.push(dt => { r += 3.4 * dt; let w = 8 + r * 0.42, cx = x + $Angles.trnsx(a, r), cy = y + $Angles.trnsy(a, r); for(let i = -1; i <= 1; i++) heap(cx + $Angles.trnsx(a + 90, i * w * 0.7), cy + $Angles.trnsy(a + 90, i * w * 0.7), 7, 26, $Layer.debris + 0.4);
            foes(team, cx, cy, w, $c10(seen, d, a, x, y, m)); return r < k.r; });
        sites(team, x + $Angles.trnsx(a, k.r / 2), y + $Angles.trnsy(a, k.r / 2), k.r / 2, d); return true; },
    scarp(u, s, k){ let e = target(u, 220); if(e == null) return false; let a = u.angleTo(e), o = u.hitSize * 0.5 + 16; let at5 = [-2, -1, 0, 1, 2]; if($Mathf.cosDeg(a) > 0) at5.reverse(); for(let j = 0; j < 5; j++){ let i = at5[j], b = a + i * 21; wall(u.team, u.x + $Angles.trnsx(b, o + 4), u.y + $Angles.trnsy(b, o + 4), k.r, k.hp, 400, "crystal", i == 0 ? 24 : 24 - $Math.abs(i) * 3); } hit("wall"); sound($Sounds.rockBreak, u.x, u.y, 20, 0.6); return true; },
    fissure(u, s, k){ let e = target(u, k.r); if(e == null || !face(u, e, 25)) return false; let a = u.angleTo(e), p = at(u, 0, u.hitSize * 0.4); crack(u, p[0], p[1], a, k.r, 13, k.dmg * mult(u), k.eat); s.wide = 40; hit("crack"); return true; },
    chasm(u, s, k){ let e = target(u, 620); if(e == null || u.within(e, 130)) return false; let n = 0; $Units.nearby(u.team, u.x, u.y, 220, cons(o => { if(o != u && rides(o)) n++; })); if(n < 2) return false;
        let a = u.angleTo(e), d = $Math.min(u.dst(e) - 60, 420), q = exitAt(u, u.x + $Angles.trnsx(a, d), u.y + $Angles.trnsy(a, d)), h = exitAt(u, u.x + $Angles.trnsx(a + 70, u.hitSize), u.y + $Angles.trnsy(a + 70, u.hitSize)); if(q == null || h == null) return false;
        HOLES.push({team: u.team, x: h[0], y: h[1], qx: q[0], qy: q[1], r: k.r, t: 720, went: {}}); [h, q].forEach($c11(k)); star(q[0], q[1], k.r * 1.3, 700, 20);
        foes(u.team, q[0], q[1], k.r * 1.3, $c12(k, u)); s.wide = 40; hit("tunnel"); return true; },
    rift(u, s, k){ let e = target(u, 300); if(e == null) return false; let x = e.x, y = e.y, t = 0, tick = 0, team = u.team, d = k.dmg * mult(u), r = k.r, m = u.mass() * 1.5; hole(x, y, r * 2.05, 330); star(x, y, r * 1.25, 330, 20); sound($Sounds.drillImpact, x, y, 70, 0.8); s.wide = 60; hit("pit");
        TASKS.push(dt => { t += dt; tick -= dt; let go = tick <= 0; if(go) tick = 6; foes(team, x, y, r, $c13(x, y, m, dt, go, d, r)); if(go){ sites(team, x, y, r * 0.8, d * 0.05); let a = $Mathf.random(360), l = r * $Mathf.random(0.4, 0.95); heap(x + $Angles.trnsx(a, l), y + $Angles.trnsy(a, l), 9, 40, $Layer.debris + 0.2); } return t < 270; }); return true; },
    upheaval(u, s, k){ let e = target(u, k.r); if(e == null) return false; s.ab = {t: 0, e: e, x: e.x, y: e.y, f: false}; hit("turn"); return true; },
    orogen(u, s, k){ let e = target(u, 420); if(e == null || u.within(e, u.hitSize * 0.7) || !face(u, e, 20)) return false; s.ab = {t: 0, a: u.angleTo(e), seen: {}, d: 0, w: 0}; hit("ram"); sound($Sounds.mechStepHeavy, u.x, u.y, 120, 1); return true; },
    pangaea(u, s, k){ let n = 0; foes(u.team, u.x, u.y, 520, e => n++); if(n < 2 && target(u, 420) == null) return false; s.ab = {t: 0, L: DATA.pangaea.lands.map($f14)}; hit("drift"); sound($Sounds.drillImpact, u.x, u.y, 160, 1); dust(u.x, u.y, 140); star(u.x, u.y, 170, 500, 30); return true; }
};
const rides = o => !o.dead && o.isGrounded() && !o.type.flying && o.type.naval != true && o.hitSize <= 34 && S[o.id] === undefined;
function wall(team, x, y, r, hp, life, spr, w){ if(W.length > 60) W.shift(); W.push({team: team, x: x, y: y, r: r, hp: hp, t: 0, l: life, s: spr, w: w, h: 0}); dust(x, y, r); }
/** a crack that opens step by step; whoever is small falls in */
function crack(u, x, y, a, len, w, dmg, eat){
    let team = u.team, r = 0, seen = {}, seg = len / 4; sound($Sounds.rockBreak, x, y, 40, 0.8); CRACKS.push({x: x, y: y, a: a, l: len, w: w, t: 0, k: 0});
    TASKS.push(dt => { r += 6 * dt; let cx = x + $Angles.trnsx(a, r), cy = y + $Angles.trnsy(a, r); if($Mathf.chance(0.35 * dt)) dust(cx, cy, 9);
        foes(team, cx, cy, w, $c15(seen, eat, dmg));
        if(r % seg < 6 * dt) sites(team, cx, cy, seg * 0.6, dmg * 0.5); return r < len; });
}
const RUN = {        // abilities that hold the unit for a while; return false when done
    upheaval(u, s, k, q, dt){ q.t += dt; if(q.e != null && !q.e.dead){ q.x = q.e.x; q.y = q.e.y; } let a = $Mathf.angle(q.x - u.x, q.y - u.y); u.vel.scl(1 - 0.12 * dt); calm(u); if(q.t < 62) u.rotation = $Angles.moveToward(u.rotation, a + 180, 5 * dt);
        if(!q.f && q.t > 40 && $Angles.within(u.rotation, a + 180, 8)){ q.f = true; q.t = $Math.max(q.t, 50); s.kick = 1; let p = at(u, 0, -DATA.upheaval.h * 0.42); for(let i = -7; i <= 7; i++) if(server()) Call.createBullet(SHARD, u.team, p[0], p[1], a + i * 5.5 + $Mathf.range(1.5), k.dmg * mult(u), $Mathf.random(0.85, 1.15), $Mathf.random(0.85, 1.1)); shove(u, a + 180, 1, 1e9); dust(p[0], p[1], 34); sound($Sounds.shootArtillery, p[0], p[1], 76, 1); $Effect.shake(3, 10, u); hit("volley"); }
        return q.t < 64; },
    orogen(u, s, k, q, dt){ q.t += dt; calm(u); u.rotation = $Angles.moveToward(u.rotation, q.a, 3 * dt); if(q.t < 26){ u.vel.scl(1 - 0.2 * dt); if($Mathf.chance(0.3)) dust(u.x - $Angles.trnsx(q.a, 60), u.y - $Angles.trnsy(q.a, 60), 26); return true; }
        let v = 6.2 * cl((q.t - 26) / 8, 0, 1) * cl((84 - q.t) / 12, 0.1, 1), nx = u.x + $Angles.trnsx(q.a, u.hitSize * 0.4), ny = u.y + $Angles.trnsy(q.a, u.hitSize * 0.4), f = $Vars.world.tileWorld(nx, ny); if(f == null || f.solid() && f.build == null || f.floor().isDeep()) return false; u.vel.set($Angles.trnsx(q.a, v), $Angles.trnsy(q.a, v)); q.d += v * dt; q.w += v * dt;
        foes(u.team, nx, ny, u.hitSize * 0.42, $c16(q, k, u));
        if((q.b = (q.b || 0) - dt) <= 0){ q.b = 6; sites(u.team, nx, ny, u.hitSize * 0.42, k.dmg * mult(u) * 0.3); } if(q.w > 44){ q.w = 0; [-1, 1].forEach($c17(q, u, k)); } return q.t < 84; },
    pangaea(u, s, k, q, dt){ q.t += dt; let END = 620, f = cl(q.t / 50, 0, 1) * cl((END - q.t) / 60, 0, 1); f = f * f * (3 - 2 * f); q.f = f; let La = DATA.pangaea.lands, d = k.dmg * mult(u); calm(u); u.vel.scl(1 - 0.03 * dt); let look = (q.look = (q.look || 0) - dt) <= 0; if(look) q.look = 20;
        for(let i = 0; i < La.length; i++){ let l = q.L[i], h = La[i], p = at(u, h[0], h[1]), a0 = i == 1 ? 0 : $Mathf.angle(h[0], h[1]), out = i == 1 ? 0 : k.r;
            if(look) l.e = $Units.closestTarget(u.team, u.x + l.x, u.y + l.y, 420, boolf($f18), boolf($f19)); let e = l.e, gx = $Angles.trnsx(u.rotation - 90 + a0, out), gy = $Angles.trnsy(u.rotation - 90 + a0, out); if(e != null && !(e.dead) && i != 1){ let ea = $Mathf.angle(e.x - u.x, e.y - u.y), ed = $Math.min(u.dst(e), k.r * 1.5), w = 0.55; gx += ($Angles.trnsx(ea, ed) - gx) * w; gy += ($Angles.trnsy(ea, ed) - gy) * w; }
            l.hx += (gx - l.hx) * 0.03 * dt; l.hy += (gy - l.hy) * 0.03 * dt; let bx = p[0] - u.x, by = p[1] - u.y; l.x = bx + (l.hx + $Math.sin(q.t * 0.03 + i) * 8) * f; l.y = by + (l.hy + $Math.cos(q.t * 0.026 + i * 2) * 8) * f; }
        for(let n = 0; n < 2; n++) for(let i = 0; i < 7; i++) for(let j = i + 1; j < 7; j++){ let a = q.L[i], b = q.L[j], dx = b.x - a.x, dy = b.y - a.y, w = (La[i][2] + La[j][2]) * 1.02 * f, dd = $Math.sqrt(dx * dx + dy * dy) || 1; if(dd < w){ let m = (w - dd) / dd * 0.5; if(i == 1){ b.x += dx * m * 2; b.y += dy * m * 2; }else if(j == 1){ a.x -= dx * m * 2; a.y -= dy * m * 2; }else{ a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m; } } }      // they push each other apart
        for(let i = 0; i < 7; i++){ let l = q.L[i], x = u.x + l.x, y = u.y + l.y, r = La[i][2], e = l.e, want = e != null && !e.dead ? $Mathf.angle(e.x - x, e.y - y) - u.rotation : 0; l.a = f < 0.98 && q.t > 100 ? $Mathf.lerp(l.a, 0, 0.09) : $Angles.moveToward(l.a, f > 0.6 ? want : 0, 1.6 * dt); while(l.a > 180) l.a -= 360;
            l.cd -= dt; if(f > 0.7 && l.cd <= 0 && e != null && !e.dead){ l.cd = 34 + i; let a = $Mathf.angle(e.x - x, e.y - y); if(server()) Call.createBullet(CONT, u.team, x + $Angles.trnsx(a, r * 0.8), y + $Angles.trnsy(a, r * 0.8), a, d, 1, 1); if(!$Vars.headless) sound($Sounds.shootArtillerySmall, x, y, 50, 0.5); hit("landshot"); }
            if(f > 0.3){ Groups.bullet.intersect(x - r, y - r, r * 2, r * 2, cons($c20(u, x, y, r)));
                if(look) foes(u.team, x, y, r * 0.8, $c21(d, x, y, u)); if($Mathf.chance(0.05 * dt)) dust(x, y, r * 0.7); } }
        if(q.t >= END){ dust(u.x, u.y, 130); if(!$Vars.headless) WAVE.at(u.x, u.y, 170); sound($Sounds.drillImpact, u.x, u.y, 160, 1); return false; } return true; }
};
function zone(team, x, y, r, life){ if(Z.length > 200) Z.shift(); Z.push({team: team, x: x, y: y, r: r, t: life}); }

// ---------------------------------------------------------------- every tick
let zt = 0, at0 = 0, drain = {};
function update(){
    let dt = $Math.min($Time.delta, 3); clock += dt;
    vis.ofTypes(UT, $c22(dt));
    for(let i = TASKS.length - 1; i >= 0; i--) if(!TASKS[i](dt)) TASKS.splice(i, 1);
    for(let i = W.length - 1; i >= 0; i--){ let w = W[i]; w.t += dt; if(w.h > 0) w.h -= dt / 8; if(w.hp <= 0 || w.t > w.l){ dust(w.x, w.y, w.r * 1.2); W.splice(i, 1); continue; } Groups.bullet.intersect(w.x - w.r, w.y - w.r, w.r * 2, w.r * 2, cons($c23(w))); }
    if((zt -= dt) <= 0){ zt = 10; for(let i = Z.length - 1; i >= 0; i--){ let z = Z[i]; z.t -= 10; if(z.t <= 0){ Z.splice(i, 1); continue; } foes(z.team, z.x, z.y, z.r, $f24); }
        for(let i = HOLES.length - 1; i >= 0; i--){ let h = HOLES[i]; h.t -= 10; if(h.t <= 0){ HOLES.splice(i, 1); continue; } if(!server()) continue; $Units.nearby(h.team, h.x, h.y, 90, cons($c25(h))); } }
    // the Seismarch: what an enemy near it lost in the last second hits it again, a quarter as hard
    if((at0 -= dt) <= 0){ at0 = 60; let now = {}; if(T.seismarch != null) vis.ofType(T.seismarch, $c26(now)); drain = now; }
}
function dug(){ if(press){ press = false; return true; } return $t1(); }

// ---------------------------------------------------------------- drawing
const reg = n => RG[n] || (RG[n] = $Core.atlas.find(P + n));
const put = (r, x, y, k, rot) => { let q = r.scl() * k; $Draw.rect(r, x, y, r.width * q, r.height * q, rot); };
/** the claws or the tail of a unit: turned about their own joint, drawn below the body. off: moved (Pangaea's shoulders) */
function limbs(u, s, n, L){
    let d = DATA[n], b = reg(n + "-part"), c = reg(n + "-part-cell"), two = d.pair, w = b.width * b.scl(), h = b.height * b.scl(), op = two ? -(s.open * 9 + $Math.sin(clock * 0.05 + u.id) * 1.3) + (n == "rift" ? 6 * s.open : 0) : $Math.sin(clock * 0.04 + u.id) * 4, back = two ? 0 : (s.kick || 0) * -7;
    for(let sd = two ? -1 : 1; sd <= 1; sd += 2){ let t = op * sd, rx = (d.part[0] - d.pivot[0]) * sd, ry = d.part[1] - d.pivot[1] - back, ca = $Mathf.cosDeg(t), sa = $Mathf.sinDeg(t), lx = d.pivot[0] * sd + rx * ca - ry * sa, ly = d.pivot[1] + rx * sa + ry * ca, p, rot = u.rotation - 90 + t;
        if(L != null){ let i = sd > 0 ? 3 : 4, l = L[i], o = d.lands[i], a = u.rotation - 90 + l.a, ox = lx - o[0], oy = ly - o[1], q = $Mathf.cosDeg(a), z = $Mathf.sinDeg(a); p = [u.x + l.x + ox * q - oy * z, u.y + l.y + ox * z + oy * q]; rot = a + t; }else p = at(u, lx, ly);
        u.type.applyColor(u); $Draw.rect(b, p[0], p[1], w * sd, h, rot); $Draw.color(u.type.cellColor(u)); $Draw.rect(c, p[0], p[1], w * sd, h, rot); $Draw.reset(); }
}
function paint(t, u, sup){
    if(under(u) && (S[u.id] === undefined || S[u.id].k > 0.98)) return; let s = st(u), n = nameOf(u), z = t.groundLayer + $Mathf.clamp(t.hitSize / 4000, 0, 0.01), split = s.ab != null && s.ab.L !== undefined, s0 = $Draw.scl, k = 1 - 0.24 * s.k + (s.ph == 3 ? 0.12 * $Math.sin(cl(s.pt / 14, 0, 1) * $Math.PI) : 0);
    if(s.kick > 0 && n == "tremor") k += 0.1 * $Math.sin(s.kick * $Math.PI);
    if(split){ let L = s.ab.L; $Draw.z(z - 0.02); for(let i = 0; i < 7; i++){ let l = L[i], r = reg("pangaea-land" + i); $Draw.color(0, 0, 0, 0.3); put(r, u.x + l.x - 5, u.y + l.y - 6, 1, u.rotation - 90 + l.a); } $Draw.reset(); $Draw.z(z - 0.01); limbs(u, s, n, L); $Draw.z(z);
        for(let i = 0; i < 7; i++){ let l = L[i], a = u.rotation - 90 + l.a; t.applyColor(u); put(reg("pangaea-land" + i), u.x + l.x, u.y + l.y, 1, a); $Draw.color(t.cellColor(u)); put(reg("pangaea-land" + i + "-cell"), u.x + l.x, u.y + l.y, 1, a); $Draw.reset(); } return; }
    $Draw.z(z - 0.02); $Draw.color(0, 0, 0, 0.4 * (1 - s.k)); let R = $Math.max(DATA[n].w, DATA[n].h) * 1.5 * k; $Draw.rect(t.softShadowRegion, u.x, u.y, R, R, u.rotation - 90); $Draw.reset();
    $Draw.scl = s0 * k; try{ if(DATA[n].part !== undefined && s.k < 0.6){ $Draw.z(z - 0.01); limbs(u, s, n, null); } sup(); }finally{ $Draw.scl = s0; $Draw.reset(); }
    if(s.k > 0.02){ $Draw.z(z + 0.02); let w = u.hitSize * 1.15, m = u.hitSize < 14 ? 1 : u.hitSize < 40 ? 7 : u.hitSize < 100 ? 13 : 24, q = pick("heap", w * (m == 1 ? 1.2 : m == 7 ? 0.62 : m == 13 ? 0.46 : 0.34), [10, 16, 24]), r = reg("burrow-" + q[0]);       // the earth closes over it from the edge inwards
        for(let i = 0; i < m; i++){ let f = m == 1 ? 0 : $Math.sqrt((m - 1 - i) / (m - 1)), a = i * 137.5, g = cl(s.k * 2.1 - (1 - f) * 0.9, 0, 1); if(g > 0) put(r, u.x + $Angles.trnsx(a, f * w * 0.42), u.y + $Angles.trnsy(a, f * w * 0.42), q[1] * g, (i % 4) * 90); } }
}
N.forEach(n => { let t = extend(TankUnitType, n, {
        draw(u){ let me = this; paint(this, u, $c27(me, u)); },
        drawShadow(u){}, drawSoftShadow(u){}, drawTank(u){}, targetable(u, team){ return u.elevation < 0.5 && this.super$targetable(u, team); }, hittable(u){ return u.elevation < 0.5 && this.super$hittable(u); }
    }); t.constructor = prov($f28); });
Events.run(Trigger.draw, () => {
    if(D.length == 0 && W.length == 0 && CRACKS.length == 0) return; let c = $Core.camera, hw = c.width / 2 + 60, hh = c.height / 2 + 60, dt = $Vars.state.isPaused() ? 0 : $Math.min($Time.delta, 3), px = c.position.x, py = c.position.y;
    // v23.6: the marks age by one clock, and only those near the screen are gone through each frame; who is near is looked up eight times a second
    age += dt; if(--look <= 0){ look = 8; NEAR = []; let j = 0; for(let i = 0; i < D.length; i++){ let d = D[i]; if(age - d.b >= d.l) continue; D[j++] = d; if($Math.abs(d.x - px) < hw + 260 && $Math.abs(d.y - py) < hh + 260) NEAR.push(d); } D.length = j; }
    for(let i = 0, n = NEAR.length; i < n; i++){ let d = NEAR[i]; d.t = age - d.b; if(d.t >= d.l || $Math.abs(d.x - px) > hw + 60 || $Math.abs(d.y - py) > hh + 60) continue; let r = d.tex || (d.tex = reg("burrow-" + d.r)), g = cl(d.t / d.g, 0, 1), left = cl((d.l - d.t) / 70, 0, 1); $Draw.z(d.z); $Draw.alpha(left);
        if(d.c){ let w = r.width * r.scl() * d.k * (0.15 + 0.85 * g), h = r.height * r.scl() * d.k * (0.4 + 0.6 * g); $Draw.rect(r, d.x + $Angles.trnsx(d.a, w / 2), d.y + $Angles.trnsy(d.a, w / 2), w, h, d.a); }else put(r, d.x, d.y, d.k * (0.3 + 0.7 * g) * (d.r.charAt(0) == "h" ? 0.6 + 0.4 * left : 1), d.a); }
    for(let i = CRACKS.length - 1; i >= 0; i--){ let q = CRACKS[i]; q.t += dt; if(q.t > 230){ CRACKS.splice(i, 1); continue; } let r = reg("burrow-crack2"), g = cl(q.t * 6 / q.l, 0, 1), shut = cl((230 - q.t) / 40, 0, 1), m = $Math.max(1, $Math.round(q.l / 72)); $Draw.z($Layer.debris + 0.2); for(let j = 0; j < m; j++){ let f = cl(g * m - j, 0, 1); if(f <= 0) break; let w = q.l / m * 1.12 * f, o = q.l / m * j + w / 2; $Draw.rect(r, q.x + $Angles.trnsx(q.a, o), q.y + $Angles.trnsy(q.a, o), w, r.height * r.scl() * 0.95 * shut * (j % 2 ? -1 : 1), q.a); } }
    W.forEach($f29);
    $Draw.reset();
});

// ---------------------------------------------------------------- set up
function shard(dmg, v, life, w, h, i){ let b = new BasicBulletType(v, dmg, P + "burrow-shard" + i); b.lifetime = life; b.width = w; b.height = h; b.shrinkY = 0; b.frontColor = b.backColor = $Color.white; b.trailColor = ROSE; b.trailLength = 8; b.trailWidth = w * 0.13; b.hitSize = w * 0.7; b.pierce = true; b.pierceCap = 3; b.pierceBuilding = false; b.hitEffect = b.despawnEffect = ECHO2; b.hitColor = ROSE; b.keepVelocity = false; return b; }
const ECHO2 = new $Effect(20, 120, cons(e => { $Draw.color(ROSE, DEEP, e.fin()); $Angles.randLenVectors(e.id, 7, 4 + 26 * e.finpow(), floatc2($c30(e))); }));
SHARD = shard(100, 7.5, 50, 16, 30, 2); CONT = shard(100, 8.5, 52, 20, 38, 2);
Events.on($EventType.ContentInitEvent, () => { N.forEach($f31); LOOSE = $Vars.content.statusEffect(P + "loose-earth"); });
Events.on($EventType.WorldLoadEvent, () => { S = {}; D = []; NEAR = []; Z = []; W = []; TASKS = []; CRACKS = []; HOLES = []; drain = {}; });
Events.on($EventType.UnitDestroyEvent, e => { if(e.unit != null) delete S[e.unit.id]; });
Events.on($EventType.ClientLoadEvent, () => { $t2(); });
let sweep = 0; Events.run(Trigger.update, () => { if(!$Vars.state.isPlaying()) return; $t3(); });
module.exports = {stats: () => STATS, state: st, dig: dig, use: u => { let s = st(u), n = nameOf(u); return GO[n] === undefined ? false : GO[n](u, s, K[n]); }, press: () => { press = true; }, kit: K, types: () => T, counts: () => [D.length, Z.length, W.length, TASKS.length, HOLES.length], reset: () => { STATS = {}; }};
function $t1(){ try{ return $b1(); }catch(e){ return false; } }
function $b1(){ return !$Vars.mobile && $Core.input.keyTap(Packages.mindustry.input.Binding.boost) && !$Core.scene.hasField(); }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] dig button: " + e); } }
function $b2(){ if($Vars.mobile) $Vars.ui.hudGroup.fill(cons($f32)); }
function $t3(){ try{ $b3(); }catch(e){ if((STATS.err = (STATS.err || 0) + 1) < 4) Log.err("[Synapse] burrow: " + e + " " + e.lineNumber); } }
function $b3(){ update(); if((sweep += $Time.delta) > 600){ sweep = 0; for(let id in S){ let u = S[id].u; if(u == null || u.dead || !u.isAdded()) delete S[id]; } } }
function $c4(x, y, r, f){ return e => { if(!e.dead && e.isGrounded() && e.hittable() && e.within(x, y, r + e.hitSize / 2)) f(e); }; }
function $c5(team, d){ return b => { if(b.team != team) b.damage(team, d); }; }
function $f6(e){ return (e.isGrounded() && e.hittable()); }
function $f7(b){ return (true); }
function $c8(e, r){ return (x, y) => {
    let k = $Mathf.randomSeed(e.id + $Math.round(x * 7 + y), 0.5, 1) , s = (1.2 + r * 0.075) * k * e.fout(), h = $Math.sin(e.fin() * $Math.PI) * r * 0.35 * k; $Draw.color(DARK); $Fill.square(e.x + x, e.y + y + h, s + 0.7, 45); $Draw.color(k > 0.75 ? SAND : EARTH); $Fill.square(e.x + x, e.y + y + h, s, 45); }; }
function $c9(d, u, m){ return e => { if(server()) e.damage(d); shove(e, u.angleTo(e), 2.5 + u.hitSize * 0.03, m); hit("outhit"); }; }
function $c10(seen, d, a, x, y, m){ return q => { if(seen[q.id]) return; seen[q.id] = 1; if(server()) q.damage(d); let side = $Angles.angleDist(a + 90, $Mathf.angle(q.x - x, q.y - y)) < 90 ? 1 : -1; shove(q, a + side * 55, 5, m); hit("slamhit"); }; }
function $c11(k){ return z => { hole(z[0], z[1], k.r * 1.5, 760); dust(z[0], z[1], k.r); }; }
function $c12(k, u){ return o => { if(server()) o.damage(k.dmg * mult(u)); }; }
function $c13(x, y, m, dt, go, d, r){ return o => { let q = $Mathf.dst(o.x, o.y, x, y), a = $Mathf.angle(x - o.x, y - o.y), f = 0.62 * m / (m + o.mass()) * dt; o.impulse($Angles.trnsx(a + 25, f * o.mass() * (q > 10 ? 1 : 0.2)), $Angles.trnsy(a + 25, f * o.mass() * (q > 10 ? 1 : 0.2)));
                if(go){ hit("pull"); o.apply(LOOSE, 12); if(server()) o.damage(d * 0.1 * (q < r * 0.45 ? 1 : 0.35)); } }; }
function $f14(l, i){ return ({x: 0, y: 0, a: 0, cd: i * 6, hx: 0, hy: 0}); }
function $c15(seen, eat, dmg){ return q => { if(seen[q.id]) return; seen[q.id] = 1; q.apply(LOOSE, 240); if(q.hitSize <= 14 && q.maxHealth <= eat && !q.isPlayer() && !q.hasEffect(StatusEffects.boss)){ dust(q.x, q.y, 14); hit("eaten"); if(server()) q.kill(); }else{ hit("crackhit"); if(server()) q.damage(dmg); } }; }
function $c16(q, k, u){ return e => { if(q.seen[e.id]) return; q.seen[e.id] = 1; if(server()) e.damage(k.dmg * mult(u)); let sd = $Angles.angleDist(q.a + 90, $Mathf.angle(e.x - u.x, e.y - u.y)) < 90 ? 1 : -1; shove(e, q.a + sd * 50, 9, u.mass()); dust(e.x, e.y, 30); hit("rammed"); $Effect.shake(5, 12, u); }; }
function $c17(q, u, k){ return sd => { let b = q.a + 90 * sd, o = u.hitSize * 0.62, x = u.x + $Angles.trnsx(b, o), y = u.y + $Angles.trnsy(b, o); wall(u.team, x, y, 24, k.hp, 620, "heap", 54); zone(u.team, x, y, 30, 620); }; }
function $f18(e){ return (e.hittable()); }
function $f19(b){ return (true); }
function $c20(u, x, y, r){ return b => { if(b.team != u.team && b.type.absorbable && b.type.collidesGround && b.within(x, y, r)){ if(server()) u.damagePierce($Math.max(1, (b.damage + b.type.splashDamage) * 0.5 - u.type.armor * 0.5)); b.absorb(); hit("landhit"); } }; }
function $c21(d, x, y, u){ return o => { if(server()) o.damage(d); shove(o, $Mathf.angle(o.x - x, o.y - y), 3, u.mass()); }; }
function $c22(dt){ return u => {
        let s = st(u), n = nameOf(u), k = K[n]; looks(u, s, dt); if(s.kick > 0) s.kick = $Math.max(0, s.kick - dt / 26); if(s.wide > 0) s.wide -= dt; let sh = u.isShooting || s.wide > 0; s.open = $Mathf.lerp(s.open, sh ? 1 : 0, 0.1 * dt);
        if(!server()) { if(under(u)) return; }else{
            if(s.ph == 0 && under(u)){ let e = exitAt(u, u.x, u.y); if(e != null) u.set(e[0], e[1]); u.elevation = 0; }       // loaded from a save in the middle of a dig
            if(s.dcd > 0) s.dcd -= dt; if(s.ph != 0){ travel(u, s, k, dt); if(s.ph != 0) return; }
            if(u.isLocal && !$Vars.headless && u.getPlayer() == $Vars.player && dug()){ if(s.dcd <= 0){ let a = $Vars.mobile ? (u.vel.len() > 0.1 ? u.vel.angle() : u.rotation) : u.angleTo(u.aimX, u.aimY), d = $Vars.mobile ? k.dig : cl(u.dst(u.aimX, u.aimY), u.hitSize * 1.2, k.dig); dig(u, u.x + $Angles.trnsx(a, d), u.y + $Angles.trnsy(a, d)); } }
        }
        if(s.ab != null){ if(!RUN[n](u, s, k, s.ab, dt)){ s.ab = null; s.cd = k.cd; } return; }
        if(s.cd > 0) s.cd -= dt; s.t -= dt; if(s.t > 0) return; s.t = 10; let quiet = u.disarmed;
        if(n == "furrow" && u.dst(s.px, s.py) > 11){ if($Units.closestEnemy(u.team, u.x, u.y, 260, boolf($f33)) != null){ zone(u.team, u.x, u.y, k.r, 480); heap(u.x - $Angles.trnsx(u.rotation, 5, 6), u.y - $Angles.trnsy(u.rotation, 5, 6), 8, 480); heap(u.x - $Angles.trnsx(u.rotation, 5, -6), u.y - $Angles.trnsy(u.rotation, 5, -6), 8, 480); decal("pit0", u.x, u.y, 0, 0.9, 480, 6); hit("trench"); } s.px = u.x; s.py = u.y; }
        if(quiet) return; if(k.cd > 0 && s.cd <= 0 && GO[n] !== undefined && GO[n](u, s, k)){ s.cd = k.cd * $Mathf.random(0.9, 1.15); return; }
        if(server()) brain(u, s, k, n);
    }; }
function $c23(w){ return b => { if(b.team == w.team || !b.type.absorbable || !b.type.collidesGround || w.hp <= 0) return; w.hp -= b.damage + b.type.splashDamage; w.h = 1; b.absorb(); hit("stopped"); }; }
function $f24(e){ e.apply(LOOSE, 22); hit("slowed"); }
function $c25(h){ return o => { if(!rides(o) || h.went[o.id]) return; if(o.isPlayer() && !o.within(h.x, h.y, 14)) return; if(o.controller() instanceof CommandAI && o.controller().targetPos != null && !o.within(h.x, h.y, 14) ) return;
            if(o.within(h.x, h.y, h.r * 0.8)){ h.went[o.id] = 1; dust(h.x, h.y, 12); let a = $Mathf.random(360), q = [h.qx + $Angles.trnsx(a, 16), h.qy + $Angles.trnsy(a, 16)]; if(!open(q[0], q[1], 0)) q = [h.qx, h.qy]; o.set(q[0], q[1]); o.vel.setZero(); dust(h.qx, h.qy, 14); hit("through"); }else if(!o.isPlayer()){ let a = $Mathf.angle(h.x - o.x, h.y - o.y); o.vel.add($Angles.trnsx(a, 1.2), $Angles.trnsy(a, 1.2)); } }; }
function $c26(now){ return u => { if(under(u) || u.disarmed) return; foes(u.team, u.x, u.y, K.seismarch.r, $c34(now)); sites(u.team, u.x, u.y, K.seismarch.r * 0.6, 900 * mult(u)); if(target(u, K.seismarch.r) != null && !$Vars.headless) WAVE.at(u.x, u.y, K.seismarch.r); }; }
function $c27(me, u){ return () => me.super$draw(u); }
function $f28(){ return (TankUnit.create()); }
function $f29(w){ let g = cl(w.t / 10, 0, 1) * cl((w.l - w.t) / 20, 0, 1), p = w.s == "heap" ? pick("heap", w.w, [10, 16, 24]) : pick("crystal", w.w, [10, 16, 24]); $Draw.z($Layer.groundUnit + 0.5); if(w.h > 0) $Draw.mixcol($Color.white, w.h * 0.6); if(w.s == "heap") for(let i = 0; i < 3; i++) put(reg("burrow-" + p[0]), w.x + [-9, 9, 0][i], w.y + [6, 4, -7][i], p[1] * 0.72 * g, i * 90); else put(reg("burrow-" + p[0]), w.x, w.y, p[1] * g, 0); $Draw.reset(); }
function $c30(e){ return (x, y) => $Fill.square(e.x + x, e.y + y, 3.4 * e.fout(), 45); }
function $f31(n){ let t = $Vars.content.unit(P + n); if(t != null){ T[n] = t; UT.push(t); } }
function $f32(t){ t.bottom().right(); t.button("Dig", Styles.defaultt, run($f35)).size(120, 56).padBottom(200).padRight(8); t.visibility = boolp($f36); }
function $f33(e){ return (true); }
function $c34(now){ return e => { if(now[e.id] !== undefined) return; let was = drain[e.id], h = e.health + e.shield, lost = was == null ? 0 : was - h; if(lost > e.maxHealth * 0.004){ let d = $Math.min(lost * 0.25, e.maxHealth * 0.15); hit("echo"); hit("echodmg", d); if(!$Vars.headless) ECHO.at(e.x, e.y, 5 + e.hitSize * 0.6); if(server()) e.damagePierce(d); h -= d; } now[e.id] = h; }; }
function $f35(){ press = true; }
function $f36(){ let u = $Vars.player.unit(); return u != null && !u.dead && T[nameOf(u)] == u.type; }
})();
