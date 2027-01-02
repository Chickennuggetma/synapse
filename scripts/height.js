// v18.1: HEIGHT (user: "3D-like targeting ... like when you need to shoot enemy rockets or artillery out of the air"). The game is flat; this gives it a third axis:
//   * every unit has a height: things on the ground stand on it, aircraft cruise at a height set by their size, dive to attack the ground, climb away and jink when hit;
//   * every turret and unit has to tilt its guns up or down as well as turn them. The tilt has a speed (from the turning speed) and a limit, so tanks can't hit what is right
//     above them, and a gun holds its fire until it is on target;
//   * shots climb or fall along the way they were fired. They only hit what is at their own height, pass under aircraft and over buildings, and dig in where they reach the ground;
//   * anti-air guns with nothing else to do shoot at incoming shells and missiles, at the point in space where they will meet them.
// How a single shot is kept from hitting: the game asks each bullet's Mover to move it. Ours gives it a hit box that touches nothing (NaN) for the rest of that step and looks
// for hits itself; high shots also get a "last place" outside the map, which makes the game skip the buildings below. Both are put back at the end of the step.
const $Math = Math, $Core = Core, $Vars = Vars, $Units = Units, $Time = Time, $Groups = Groups, $Mathf = Mathf, $Trigger = Trigger, $EventType = EventType, $Draw = Draw, $Log = Log;
(function(){
const vis = require("vis"), KEY = "synapse-height", B = Packages.mindustry.entities.bullet, NAN = java.lang.Float.NaN, INF = java.lang.Float.POSITIVE_INFINITY, R2D = 180 / $Math.PI;
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), on = () => $Core.settings.getBool(KEY, true);
const MAX = $Vars.mobile ? 160 : 500, ROOF = 14;        // shots followed at once (the rest fly the old way), height that clears a building
let A = {}, T = {}, Z = {}, L = [], FLY = [], TL = [], TH = [], IT = {}, tick = 0, tick2 = 0, last = -1, bad = 0, active = false, KIND = {}, stats = {shots: 0, hits: 0, under: 0, ground: 0, stopped: 0, held: 0, swaps: 0, most: 0, ns: 0};
const safe = (n, f) => $c4(f, n);

// ------------------------------------------------------------------------------------------------ units
const HELI = {}; for(let q in require("heli-data")) HELI[q] = true; const isHeli = t => HELI[t.name] === true;      // v18.3: helicopters stay far above everything else
const thick = u => cl(u.hitSize * 0.45, 8, 150), isMissile = t => t instanceof MissileUnitType, rnd = $Math.random;
function unit(u){
    let s = A[u.id]; if(s !== undefined) return s;
    let t = u.type, air = t.flying && !isMissile(t), H = isMissile(t) ? 14 : isHeli(t) ? 130 + $Math.min(170, u.hitSize * 0.5) : 26 + $Math.min(105, u.hitSize * 0.32), rs = 0, n = 0; t.weapons.each(cons(w => { if(w.rotate){ rs += w.rotateSpeed; n++; } }));
    let turn = cl(t.rotateSpeed, 0.2, 9), cls = t instanceof TankUnitType || /tank/.test(String(t.name)) ? 40 : t.flying ? 75 : t.naval ? 70 : 78;
    return A[u.id] = {u: u, air: air, H: H, z: H, vz: 0, want: H, next: 0, hp: 0, jink: 0, climb: (0.1 + $Math.min(3, t.speed) * 0.12) * (0.5 + turn / 9), rate: $Math.max(0.35, (n > 0 ? rs / n : turn) * 0.5), lim: cls, p: 0, g: 0, tg: null, tt: 0, mood: 1, t: thick(u), seen: 0};
}
/** height of the middle of a unit above the ground */
function height(u){ let s = unit(u), e = u.elevation; if(e < 0.09) return s.t / 2; return s.t / 2 + (s.air || u.type.flying ? s.z : $Math.min(s.z, 24)) * $Math.min(1, e); }
function fly(u, s, dt){
    if((s.next -= dt) <= 0){
        s.next = 24 + rnd() * 20; let hp = u.health + u.shield, hurt = hp < s.hp - u.maxHealth * 0.004; s.hp = hp;
        if(hurt && s.jink <= 0){ s.jink = 50; s.want = s.H * (rnd() < 0.5 ? 0.45 + rnd() * 0.3 : 1.3 + rnd() * 0.4); }
        else if(s.jink <= 0) s.want = s.H * cl(s.mood * (u.isShooting && !(s.tg instanceof Unit && s.tg.isFlying()) ? 0.68 : 1) + (rnd() - 0.5) * 0.12, 0.4, 1.8);
    }
    if(s.jink > 0) s.jink -= dt;
    let v = cl((s.want - s.z) * 0.06, -s.climb * 1.5, s.climb); s.vz += (v - s.vz) * $Math.min(1, 0.12 * dt); s.z = $Math.max(8, s.z + s.vz * dt);
}
/** the enemy aircraft nearest to where somebody aims */
function under(team, x, y){ let b = null, bd = 1e9; for(let i = 0; i < FLY.length; i++){ let f = FLY[i]; if(f.team == team) continue; let dx = f.x - x, dy = f.y - y, r = f.r + 26 + f.v * 30, d = dx * dx + dy * dy; if(d < r * r && d < bd){ bd = d; b = f.u; } } return b; }
// (the field `target` is not public and methods of the same name hide it from scripts)
function aimOf(u){ let c = u.controller(), t = null; if(c instanceof AIController){ t = Reflect.get(AIController, c, "target"); } return t != null ? t : u.isPlayer() ? under(u.team, u.aimX, u.aimY) : null; }
function zOf(t, time){ if(t == null) return 5; if(t instanceof Unit){ let s = unit(t); return height(t) + (t.isFlying() ? s.vz * time : 0); } if(t instanceof Bullet) return shell(t, time); return 5; }
/** tilts something's guns; returns true when they are on target */
function tilt(s, goal, r, d, dt){ s.g = goal; let g = cl(goal, -80, s.lim), q = s.rate * dt; s.p = $Math.abs(g - s.p) <= q ? g : s.p + (g > s.p ? q : -q); return goal <= s.lim + 0.5 && $Math.abs(g - s.p) < 2.5 + $Math.atan(r / $Math.max(8, d)) * R2D * 0.8; }

// v18.3 (user: "the 3-dimensional aiming might have messed up some aiming things"): guns with a target of their own no longer wait for the main one, guided weapons don't wait at
// all, and whoever is stuck with a target too steep to hit picks one it can hit
const guided = t => t.homingPower > 0.02 || t.spawnUnit != null || !t.collidesAir;
function steep(u, s, t, me){ let q = u.dst(t); return t.isFlying() && $Math.atan2(zOf(t, 0) - me, $Math.max(6, q)) * R2D > s.lim + 0.5; }
function unitReach(u, s, t, me, tz, d, dt){
    if($Math.atan2(tz - me, $Math.max(6, d)) * R2D <= s.lim + 0.5){ s.stuck = 0; return t; } let c = u.controller(); if(!(c instanceof AIController)) return t;
    s.stuck = (s.stuck || 0) + dt; if(s.stuck < 30) return t; if((s.alt == null || !s.alt.isAdded() || s.alt instanceof Unit && (s.alt.dead || steep(u, s, s.alt, me)) || !u.within(s.alt, u.range() + 40)) && (s.altT = (s.altT || 0) - dt) <= 0){
        s.altT = 25; s.alt = $Units.closestTarget(u.team, u.x, u.y, u.range(), boolf($c5(u, s, me)), boolf($c6(u))); }
    let a = s.alt; if(a == null || !a.isAdded()) return t; stats.swaps++; Reflect.set(AIController, c, "target", a); let m = u.mounts; for(let i = 0; i < m.length; i++) if(m[i].target == t) m[i].target = a; return a;
}
function turretReach(b, s, t, dt){
    if($Math.atan2(zOf(t, 0) - s.z, $Math.max(6, b.dst(t))) * R2D <= s.lim + 0.5){ return t; } if(b.isControlled()) return t; let ok = $c7(s, b);
    if((s.alt == null || !s.alt.isAdded() || s.alt instanceof Unit && (s.alt.dead || !ok(s.alt)) || !b.within(s.alt, b.block.range)) && (s.altT = (s.altT || 0) - dt) <= 0){ s.altT = 25; s.alt = $Units.closestTarget(b.team, b.x, b.y, b.block.range, boolf($c8(b, ok)), boolf($c9(b))); }
    if(s.alt == null || !s.alt.isAdded()) return t; stats.swaps++; b.target = s.alt; return s.alt;
}
let turn2 = 0;
function units(dt){
    // v23.6: with more than a handful on the map, each unit gets its turn every second frame, for twice the time
    FLY.length = 0; let now = $Time.time, half = $Groups.unit.size() > 8; turn2 = 1 - turn2; const step = half ? dt * 2 : dt;
    vis.all($c10(half, step, now));
    if((tick2 -= dt) <= 0){ tick2 = 300; for(let id in A) if(now - A[id].seen > 200) delete A[id]; for(let id in T) if(T[id].b.dead || !T[id].b.isAdded()) delete T[id]; }
}

// ------------------------------------------------------------------------------------------------ turrets
function turret(b){ let s = T[b.id]; if(s !== undefined && s.b == b) return s; let k = b.block; return T[b.id] = {b: b, p: 0, g: 0, tg: null, rate: $Math.max(0.3, k.rotateSpeed * 0.55), lim: k.targetAir && !k.targetGround ? 88 : 80, z: 5 + 2 * k.size, reload: k.reload, aa: k.targetAir}; }
let beat = 0;
function turrets(dt){
    if((tick -= dt) <= 0){ tick = TL.length > 800 ? 180 : 45; TL.length = 0; $Vars.state.teams.getActive().each(cons($f11)); }
    let step = $Math.max(1, $Math.ceil(TL.length / 220)); beat = (beat + 1) % step;
    for(let i = beat; i < TL.length; i += step){
        let b = TL[i]; if(b.dead || !b.isAdded()) continue; let g = b.target, s = turret(b), q = IT[b.id];
        if(q !== undefined){ if(!q.o.isAdded() || q.o.id != q.id || q.o.team == b.team || g != null && g != q.o || !b.within(q.o, b.block.range + 20)){ if(g == q.o) b.target = null; delete IT[b.id]; g = b.target; }else if(g == null) b.target = g = q.o; }
        if(g == null){ s.tg = null; if(s.p != 0){ s.p = $Math.abs(s.p) < 0.3 ? 0 : s.p * $Math.max(0, 1 - 0.03 * dt * step); } continue; }
        if(g instanceof Unit && g.isFlying()) g = turretReach(b, s, g, dt * step); s.tg = g; let tz = zOf(g, 0); if(tz < s.z + 8 && s.p < 1){ s.p = s.g = 0; continue; }
        let d = b.dst(g); if(tilt(s, $Math.atan2(tz - s.z, $Math.max(6, d)) * R2D, g instanceof Unit ? thick(g) / 2 : 8, d, dt * step)) continue;
        stats.held++; let r = s.reload - 2 * dt * step - 1; if(b.reloadCounter > r) b.reloadCounter = r;
    }
}

// ------------------------------------------------------------------------------------------------ shots
/** what a kind of bullet is to us: 0 leave alone, 1 flies through space, 2 also has a proximity fuse */
function kind(t){
    let k = KIND[t.id]; if(k !== undefined) return k; k = 1;
    if(!t.collides || !t.collidesAir || t.speed < 0.6 || t.sticky || t.underwater || t.spawnUnit != null || t instanceof B.LaserBulletType || t instanceof B.ContinuousBulletType || t instanceof B.LightningBulletType || t instanceof B.RailBulletType || t instanceof B.ArtilleryBulletType || t instanceof B.BombBulletType || t instanceof B.SapBulletType || t instanceof B.ShrapnelBulletType || t instanceof B.PointBulletType || t instanceof B.PointLaserBulletType) k = 0; else if(t instanceof B.FlakBulletType) k = 2;
    return KIND[t.id] = k;
}
const threat = t => t.hittable && t.speed > 0.3 && (t instanceof B.ArtilleryBulletType || t instanceof B.MissileBulletType || t.homingPower > 0 && t.damage + t.splashDamage >= 30 || t.splashDamage >= 60);
/** how high somebody else's shell is, or will be: artillery flies an arch, the rest as we have it */
function shell(b, time){ let s = Z[b.id]; if(s !== undefined && s.b == b) return s.z + s.k * time * b.vel.len(); if(b.type instanceof B.ArtilleryBulletType){ let f = cl((b.time + time) / $Math.max(1, b.lifetime), 0, 1); return 6 + 4 * f * (1 - f) * $Math.min(130, b.type.speed * b.lifetime * 0.25); } return 9; }

let cb = null, cs = null, cx = 0, cy = 0;
const HIT = cons(u => {
    let b = cb, s = cs; if(!b.isAdded() || u.dead || !b.collides(u) || !u.collides(b)) return;
    let ax = s.x, ay = s.y, dx = b.x - ax, dy = b.y - ay, l = dx * dx + dy * dy, f = l < 0.01 ? 0 : cl(((u.x - ax) * dx + (u.y - ay) * dy) / l, 0, 1), px = ax + dx * f, py = ay + dy * f, w = (u.hitSize + s.hs) / 2; if($Math.abs(px - u.x) > w || $Math.abs(py - u.y) > w) return;
    let z = s.z0 + (s.z - s.z0) * f, un = unit(u); if($Math.abs(z - height(u)) > un.t / 2 + 4 + s.hs * 0.3){ stats.under++; return; }
    stats.hits++; let ix = cl(ax, u.x - w, u.x + w); if(f > 0){ let q = $Math.sqrt(l), back = $Math.min(f, w / $Math.max(1, q)); px = ax + dx * (f - back); py = ay + dy * (f - back); }else{ px = ix; } b.collision(u, px, py); u.collision(b, px, py);
});
function fly3(b){
    let s = Z[b.id]; if(s === undefined || s.b != b) return; let dt = $Time.delta, dx = b.x - s.x, dy = b.y - s.y, l = $Math.sqrt(dx * dx + dy * dy), t = s.tg; s.z0 = s.z; s.z += s.k * l;
    if(s.h > 0 && t != null && t.isAdded()){ let d = $Math.max(16, b.dst(t)), g = (zOf(t, d / $Math.max(0.5, b.vel.len())) - s.z) / d; s.k += cl(g - s.k, -s.h * dt, s.h * dt); }
    if(s.z < 3){ if(s.dig && s.z < -5){ b.time = b.lifetime; stats.ground++; } if(!s.dig){ s.z = 3; if(s.k < 0) s.k = 0; } }
    if(s.it != null){ let o = s.it; if(!o.isAdded() || o.id != s.iid) s.it = null; else{ let r = s.burst + o.type.hitSize / 2, qx = o.x - s.x, qy = o.y - s.y, f = l < 0.1 ? 0 : cl((qx * dx + qy * dy) / (l * l), 0, 1), ex = qx - dx * f, ey = qy - dy * f; if(ex * ex + ey * ey < r * r && $Math.abs(shell(o, 0) - s.z) < r + 8) stop(b, s, o); } }
    if(s.fuse && t != null && !s.lit){ if(s.f0 && b.fdata < 0) s.lit = true; else{ s.f0 = $Math.abs(zOf(t, 0) - s.z) < s.near; b.fdata = s.f0 ? 0 : -1; } }
    // v23.7: first asks, for the way of the next four frames at once, if anybody is there at all
    if((s.fr = (s.fr || 0) - dt) <= 0){ let m = 30 + s.hs / 2 + l / $Math.max(0.1, dt) * 5; s.any = $Units.nearEnemy(b.team, b.x - m, b.y - m, m * 2, m * 2); s.fr = 4; }
    if(s.any && b.isAdded()){ let r = s.hs / 2 + 1; cb = b; cs = s; $Units.nearbyEnemies(b.team, $Math.min(b.x, s.x) - r, $Math.min(b.y, s.y) - r, $Math.abs(dx) + r * 2, $Math.abs(dy) + r * 2, HIT); }
    s.x = b.x; s.y = b.y; b.hitSize = NAN; if(s.z > ROOF || !b.isAdded()){ b.lastX = INF; b.lastY = INF; }
}
const MOVE = new Packages.mindustry.entities.Mover({move: b => { let t0 = java.lang.System.nanoTime(); $t2(b, t0); }});
/** a shot meets an incoming shell */
function stop(b, s, o){
    let d = $Math.max(b.damage, b.type.splashDamage) * 1.5; s.it = null; if(o.damage + o.type.splashDamage * 0.4 > d && o.damage > d){ o.damage -= d; }else{ o.hit = true; let x = o.x, y = o.y; o.remove(); stats.stopped++; if(!$Vars.headless){ Fx.flakExplosionBig.at(x, y); Fx.absorb.at(x, y); } } b.time = b.lifetime;
}
/** what the gun that fired this shot was aiming at (its aim is copied into the shot) */
function mountOf(u, ax, ay){ let m = u.mounts; for(let i = 0; i < m.length; i++) if(m[i].target != null && $Math.abs(m[i].aimX - ax) < 0.01 && $Math.abs(m[i].aimY - ay) < 0.01) return m[i].target; return null; }
function start(b, t, k){
    let o = b.owner, s = null, z0, tg = null, it = null; if(o == null || b.mover != null) return;
    if(o instanceof Unit){ if($Math.abs(o.x - b.originX) + $Math.abs(o.y - b.originY) > o.hitSize * 1.6 + 60) return; s = unit(o); z0 = height(o); if(o.elevation > 0.09) z0 -= s.t * 0.25; }
    else if(o instanceof Building){ if(!(o.block instanceof Turret) || $Math.abs(o.x - b.originX) + $Math.abs(o.y - b.originY) > o.block.size * 12 + 40) return; s = turret(o); z0 = s.z; if(IT[o.id] !== undefined) it = IT[o.id]; } else return;
    let ax = b.aimX, ay = b.aimY, none = ax == -1 && ay == -1, mine = false; tg = s.tg;
    let own = o instanceof Unit && !none ? mountOf(o, ax, ay) : null; if(own != null && own != tg){ tg = own; }
    else if(it != null) tg = it.o; else if(tg != null && !none && $Mathf.dst(tg.getX(), tg.getY(), ax, ay) > 90 + (tg instanceof Unit ? tg.hitSize : 20)) tg = under(b.team, ax, ay); else if(tg == null && !none) tg = under(b.team, ax, ay); mine = tg != null && tg == s.tg;
    let tx = tg != null ? tg.getX() : none ? b.x + b.vel.x * 40 : ax, ty = tg != null ? tg.getY() : none ? b.y + b.vel.y * 40 : ay, d = $Math.max(8, $Mathf.dst(b.x, b.y, none ? tx : ax, none ? ty : ay)), v = $Math.max(0.5, b.vel.len()), z1 = none && tg == null ? z0 : zOf(tg, d / v);
    if(z0 < ROOF + 6 && z1 < ROOF + 6 && it == null){       // along the ground: only worth following if it could pass under somebody
        let near = false, r = b.type.range + 60; for(let i = 0; i < FLY.length && !near; i++){ let f = FLY[i]; near = f.team != b.team && $Math.abs(f.x - b.x) < r + f.r && $Math.abs(f.y - b.y) < r + f.r; } if(!near) return;
    }
    if(L.length >= room) return;
    let kk = (z1 - z0) / d; if(mine){ let e = cl(s.p - cl(s.g, -80, s.lim), -30, 30); if($Math.abs(e) > 0.4) kk = $Math.tan(cl($Math.atan(kk) + e / R2D, -1.45, 1.45)); }
    let q = Z[b.id] = {b: b, id: b.id, z: z0, z0: z0, k: kk, x: b.originX, y: b.originY, hs: b.hitSize, tg: tg, h: t.homingPower > 0 ? 0.01 + t.homingPower * 0.35 : 0, dig: z0 > ROOF + 6 && !t.pierce, fuse: k == 2, lit: false, f0: false, near: k == 2 ? t.explodeRange * 0.7 + (tg instanceof Unit ? thick(tg) / 2 : 8) : 0, it: it == null ? null : it.o, iid: it == null ? 0 : it.id, burst: $Math.max(10, t.splashDamageRadius * 0.7)};
    b.mover = MOVE; L.push(q); stats.shots++; stats.most = $Math.max(stats.most, L.length);
}
function scan(){
    let G = $Groups.bullet, n = G.size(), top = last; if(n > 2500){ return; }
    for(let i = 0; i < n; i++){ let b = G.index(i); if(b == null) continue; let id = b.id; if(id <= last) continue; if(id > top) top = id; let t = b.type, k = kind(t); if(TH.length < 80 && threat(t)) TH.push({o: b, id: id}); if(k > 0) start(b, t, k); }
    last = top;
}
/** guns against aircraft that have nothing else to do take on shells and missiles; three at most for each */
function guard(){
    let k = 0; for(let i = 0; i < TH.length; i++){ let q = TH[i]; if(q.o.isAdded() && q.o.id == q.id) TH[k++] = q; } TH.length = k; if(k == 0) return; let used = {}; for(let i in IT) used[IT[i].id] = (used[IT[i].id] || 0) + 1;
    for(let i = 0; i < TL.length; i++){ let b = TL[i]; if(b.target != null || IT[b.id] !== undefined || b.dead || !b.hasAmmo() || b.isControlled()) continue; let am = b.peekAmmo(); if(am == null || kind(am) == 0 || am.speed < 2) continue; let r = b.block.range, best = null, bd = r * r;
        for(let j = 0; j < TH.length; j++){ let q = TH[j], o = q.o; if(o.team == b.team || (used[q.id] || 0) >= 3) continue; let d = b.dst2(o); if(d < bd && (b.x - o.x) * o.vel.x + (b.y - o.y) * o.vel.y > -20 * o.vel.len()){ bd = d; best = q; } }
        if(best != null){ IT[b.id] = {o: best.o, id: best.id}; used[best.id] = (used[best.id] || 0) + 1; b.target = best.o; } }
}
const look = {at: null};      // tests put a place here instead of the mouse
let gt = 0, room = MAX, ns0 = 0, cost = 0;
/** never more than about 4 ms a frame: slow machines follow fewer shots */
function budget(){ let d = stats.ns - ns0; ns0 = stats.ns; if(d < 0) return; cost += (d / 1e6 - cost) * 0.05; if(cost > 4) room = $Math.max(40, room * 0.98); else if(room < MAX) room = $Math.min(MAX, room * 1.01 + 0.2); }
Events.run($Trigger.update, safe("aim", () => { if(!$Vars.state.isGame() || $Vars.state.isPaused()) return; if(!on()){ if(active) drop(); return; } active = true; let dt = $Time.delta; units(dt); turrets(dt); if((gt -= dt) <= 0){ gt = 8; guard(); } }));
// v18.3: a new shot is taken over before the game looks for its first hits; or else it would hit an aircraft high above the gun that fired it
const early = safe("new shots", () => { if(!active) return; let n = L.length; scan(); for(let i = n; i < L.length; i++) L[i].b.hitSize = NAN; });
$Vars.collisions = extend(EntityCollisions, {collide(g){ early(); this.super$collide(g); }});
Events.run($Trigger.afterGameUpdate, safe("shots", () => {
    let k = 0; for(let i = 0; i < L.length; i++){ let q = L[i], b = q.b; if(b.isAdded() && b.id == q.id){ b.hitSize = q.hs; if(b.lastX == INF){ b.lastX = b.x; b.lastY = b.y; } L[k++] = q; }else delete Z[q.id]; } L.length = k; if(active){ scan(); budget(); }
}));
function drop(){ L.forEach($f12); L = []; Z = {}; A = {}; T = {}; for(let i in IT) delete IT[i]; TH = []; active = false; }
const clear = () => { L = []; Z = {}; A = {}; T = {}; IT = {}; TH = []; TL = []; FLY = []; last = -1; tick = 0; active = false; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);

// ------------------------------------------------------------------------------------------------ what you see: shadows that stray from their shots, guns that look shorter when they point up, aircraft whose shadow comes closer in a dive
Events.run($Trigger.preDraw, safe("shadow", () => { if(!active || !$Vars.state.isGame()) return; let OB = $Vars.content.unit("synapse-oblivion"); vis.all($c13(OB)); }));
Events.run($Trigger.draw, safe("draw", () => {
    if($Vars.headless || !active) return; let c = $Core.camera, cx = c.position.x, cy = c.position.y, w = c.width / 2 + 60, h = c.height / 2 + 60; $Draw.z(Layer.flyingUnitLow - 1); $Draw.color(0, 0, 0, 0.2);
    for(let i = 0; i < L.length; i++){ let q = L[i], b = q.b; if(q.z < 10 || $Math.abs(b.x - cx) > w || $Math.abs(b.y - cy) > h) continue; let o = q.z * 0.3, l = $Math.min(14, 3 + q.hs), a = b.rotation(); Lines.stroke($Math.min(6, 1 + q.hs * 0.4)); Lines.lineAngleCenter(b.x - o, b.y - o * 1.1, a, l); }
    $Draw.reset(); if(!$Core.settings.getBool("synapse-heightinfo", false)) return; let m = look.at || $Core.input.mouseWorld(), F = Fonts.outline, say = null, x = 0, y = 0;
    let s2 = null; $Groups.unit.intersect(m.x - 2, m.y - 2, 4, 4, cons(q => { s2 = q; })); if(s2 != null){ let s = unit(s2); say = "Height " + (height(s2) / 8).toFixed(1) + " blocks" + (s2.isShooting ? "\nTilt " + $Math.round(s.p) + " deg" : ""); x = s2.x; y = s2.y + s2.hitSize / 2 + 8; }
    else{ let b = $Vars.world.buildWorld(m.x, m.y); if(b != null && T[b.id] !== undefined){ say = "Tilt " + $Math.round(T[b.id].p) + " of " + T[b.id].lim + " deg"; x = b.x; y = b.y + b.block.size * 4 + 8; } }
    if(say != null){ $Draw.z(Layer.overlayUI); let k = F.getData().scaleX; F.getData().setScale(0.25 / Scl.scl(1)); F.draw(say, x, y + 6, Align.center); F.getData().setScale(k); $Draw.reset(); }
}));
Events.on($EventType.ContentInitEvent, () => {
    $Vars.content.units().each(cons($f14));       // v18.3: their shadows fall far from them
    let RU = require("runes"), n = 0;
    $Vars.content.blocks().each(cons(b => { if(!(b instanceof Turret)) return; try{
        if($Vars.mobile || $Vars.headless || b.drawer == null || b.drawer.getClass() != DrawTurret || b.drawer.parts.size > 0 || !b.targetAir) return;
        let d = extend(DrawTurret, {drawTurret(k, e){ let s = T[e.id]; if(s === undefined || s.p < 4){ this.super$drawTurret(k, e); return; } $Draw.yscl = $Math.cos(s.p / R2D * 0.8); this.super$drawTurret(k, e); $Draw.yscl = 1; }}); RU.copy(b.drawer, d); b.drawer = d; n++;
    }catch(e){ if(bad++ < 3) $Log.err("[Synapse] tilt " + b.name + ": " + e); } }));
});
// the database: how far and how fast it tilts, on the line of its range (the game makes its stats anew each time, so nothing can be added to them)
function says(c){
    if(c instanceof Turret) return c.targetAir ? (c.targetGround ? 80 : 88) + " degrees, " + $Math.round($Math.max(0.3, c.rotateSpeed * 0.55) * 60) + " a second" : null;
    if(!(c instanceof UnitType) || c.weapons.size == 0) return null; let r = 0, k = 0; c.weapons.each(cons(w => { if(w.rotate){ r += w.rotateSpeed; k++; } }));
    return (c instanceof TankUnitType || /tank/.test(String(c.name)) ? 40 : c.flying ? 75 : c.naval ? 70 : 78) + " degrees, " + $Math.round($Math.max(0.35, (k > 0 ? r / k : cl(c.rotateSpeed, 0.2, 9)) * 0.5) * 60) + " a second";
}
Events.on($EventType.ClientLoadEvent, () => { if($Vars.headless) return; $Vars.ui.content.shown(run($f15)); });
/** how a neural brain flies: what it chose to do sets the height it wants. 1 = its usual height */
const MOOD = {Advance: 1, Engage: 0.85, Kite: 1.25, Flank: 0.7, Hold: 1, Regroup: 1.1, Retreat: 1.5, Hunt: 1.1, Snipe: 1.4, Climb: 1.6, Dive: 0.45, Angle: 1, Dodge: 1.2, Siege: 0.75, Seize: 0.8, Guard: 1, Scout: 1.5, Slip: 0.55};
function mood(u, name){ let s = A[u.id]; if(s !== undefined && s.air) s.mood = MOOD[name] || 1; }
/** 0..1 for the brains: how high it is, for its kind (0 on the ground) */
function feel(u){ if(!active || u.elevation < 0.09) return 0; let s = unit(u); return s.air ? cl(s.z / s.H / 1.7, 0, 1) : 0; }
/** v18.3, for the brains: [how steep the way to t is, whether that is too steep for its guns, how far the guns still have to tilt, how much higher t is], all 0..1 and 0 when flat */
function aimFeel(u, t){
    if(!active || t == null) return [0, 0, 0, 0]; let s = unit(u), me = height(u), dz = zOf(t, 0) - me, d = $Math.max(6, u.dst(t)), g = $Math.atan2(dz, d) * R2D; if($Math.abs(dz) < 10) return [0, 0, 0, 0];
    return [cl($Math.abs(g) / 90, 0, 1), g > s.lim ? 1 : 0, u.isShooting ? cl($Math.abs(s.g - s.p) / 60, 0, 1) : 0, cl(dz / 200, 0, 1)];
}
/** how far away u has to be for its guns to reach t */
function away(u, t){ let s = unit(u), dz = zOf(t, 0) - height(u); return dz <= 0 ? 0 : dz / $Math.tan((s.lim - 6) / R2D); }
module.exports = {aimFeel: aimFeel, away: away, isHeli: isHeli, skip: t => { KIND[t.id] = 0; }, look: look, height: height, unit: unit, turret: turret, shots: () => L, shot: b => Z[b.id], stats: stats, bad: () => bad, room: () => [room, cost], mood: mood, feel: feel, on: on, KEY: KEY, threats: () => TH, guards: () => IT, thick: thick};
function $t1(f, t0, n){ try{ $b1(f, t0, n); }catch(e){ if(bad++ < 4) $Log.err("[Synapse] height " + n + ": " + e + " " + (e.lineNumber || "")); } }
function $b1(f, t0, n){ f(); stats.ns += java.lang.System.nanoTime() - t0; }
function $t2(b, t0){ try{ $b2(b, t0); }catch(e){ if(bad++ < 4) $Log.err("[Synapse] height shot: " + e + " " + (e.lineNumber || "")); } }
function $b2(b, t0){ fly3(b); stats.ns += java.lang.System.nanoTime() - t0; }
function $t3(){ try{ return $b3(); }catch(e){ if(bad++ < 3) $Log.err("[Synapse] tilt row: " + e); } }
function $b3(){
    if(!on()) return; let d = $Vars.ui.content, c = require("statfix").contentIn(d), t = c == null ? null : says(c); if(t == null) return; let key = String(Stat.range.localized()), done = false;
    let walk = e => { if(done) return; if(e instanceof Label && String(e.getText()).indexOf(key + ":") >= 0){ done = true; e.parent.add("[lightgray]   " + $Core.bundle.get("stat.synapse-tilt") + ":[] " + t); return; } if(e instanceof Group){ let l = []; e.getChildren().each(cons($c16(l))); l.forEach(walk); } }; walk(d);
}
function $c4(f, n){ return () => { let t0 = java.lang.System.nanoTime(); $t1(f, t0, n); }; }
function $c5(u, s, me){ return e => !e.dead && e.checkTarget(u.type.targetAir, u.type.targetGround) && !steep(u, s, e, me); }
function $c6(u){ return b => u.type.targetGround; }
function $c7(s, b){ return e => $Math.atan2(zOf(e, 0) - s.z, $Math.max(6, b.dst(e))) * R2D <= s.lim; }
function $c8(b, ok){ return e => !e.dead && e.checkTarget(b.block.targetAir, b.block.targetGround) && ok(e); }
function $c9(b){ return q => b.block.targetGround; }
function $c10(half, step, now){ return u => {
        let s = unit(u); if(half && (u.id & 1) != turn2 && s.seen != 0){ if(s.fl != null) FLY.push(s.fl); return; } let dt = step;
        let f = (s.air || u.isShooting) && u.elevation > 0.09; s.seen = now; s.fl = null; if(s.air && f){ fly(u, s, dt); FLY.push(s.fl = {u: u, team: u.team, x: u.x, y: u.y, r: u.hitSize / 2, v: $Math.abs(u.vel.x) + $Math.abs(u.vel.y)}); }
        if(!u.isShooting){ if(s.p != 0) s.p *= $Math.max(0, 1 - 0.05 * dt); s.tg = null; return; }
        if((s.tt -= dt) <= 0 || s.tg != null && !s.tg.isAdded()){ s.tt = 8; s.tg = aimOf(u); }
        let t = s.tg, me = height(u), tz = zOf(t, 0); if(t == null && !f || $Math.abs(tz - me) < 10 && $Math.abs(s.p) < 1){ s.g = s.p = 0; return; }
        let d = t != null ? u.dst(t) : $Mathf.dst(u.x, u.y, u.aimX, u.aimY); if(t instanceof Unit) t = unitReach(u, s, t, me, tz, d, dt); if(t !== s.tg){ s.tg = t; tz = zOf(t, 0); d = $Math.max(6, u.dst(t)); }
        if(tilt(s, $Math.atan2(tz - me, $Math.max(6, d)) * R2D, t instanceof Unit ? thick(t) / 2 : 6, d, dt)) return;
        stats.held++; let m = u.mounts; for(let i = 0; i < m.length; i++){ let q = m[i], mt = q.target; if(q.bullet != null || !q.weapon.controllable || q.reload >= dt * 2 + 1 || guided(q.weapon.bullet)) continue; if(mt != null && mt != t && !(mt instanceof Unit && steep(u, s, mt, me))) continue; q.reload = dt * 2 + 1; }       // v18.3: only the guns that aim at what is hard to reach wait
    }; }
function $f11(d){ let l = $Vars.indexer.getFlagged(d.team, BlockFlag.turret); for(let i = 0; i < l.size; i++){ let b = l.get(i); if(b.block instanceof Turret && b.block.targetAir) TL.push(b); } }
function $f12(q){ if(q.b.isAdded() && q.b.id == q.id){ q.b.mover = null; q.b.hitSize = q.hs; } }
function $c13(OB){ return u => { let s = A[u.id]; if(s === undefined || !s.air || u.type == OB || u.elevation < 0.7) return; u.elevation = cl(0.74 + 0.26 * s.z / s.H, 0.74, 1); }; }
function $f14(t){ if(isHeli(t)) t.shadowElevationScl = 3.2; }
function $f15(){ return $t3(); }
function $c16(l){ return q => { l.push(q); }; }
})();
