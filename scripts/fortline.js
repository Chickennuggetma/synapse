// v15.00: the Fortress line - Redoubt, Ravelin, Barbican, Donjon, Stronghold (art and content: tools/fortkit.py).
// Walking star forts of Duranium and Quadanium, big from tier 1. Every Fortress:
//  * DURANIUM BULK: cannot be shoved - knockback, pulls and pushes are trimmed to its own top speed.
//  * ENTRENCH: standing still for a second it digs in (siege spikes slide out from under the hull): 35% less damage
//    taken and 35% faster reloads until it walks again.
//  * QUADANIUM LATTICE: each Fortress (and each Lattice Pylon / Monolith) links to up to three of its team's others in
//    range with a hard-light lattice. Enemy shots that cross a link are stopped there (artillery arcs over it), lasers
//    are cut short at it and their damage to anything behind it is undone. Stopped shots drain the lattice charge of the
//    two ends; a node with no charge drops its links until it recharges.
//  * FRACTURE LANCE (Barbican+): charges, strikes one enemy, splits from it to four more and from each of those to two.
//  * LATTICE PYLONS (Donjon+): obelisks thrown ahead that join the lattice and shoot duranium bolts.
//  * MONOLITH (Stronghold): a quadanium obelisk dropped from orbit on the thickest enemy formation; it then stands as a
//    giant pylon until it crumbles.
const $Color = Color, $Fx = Fx, $Vars = Vars, $Angles = Angles, $Mathf = Mathf, $EventType = EventType, $Math = Math, $Groups = Groups, $Intersector = Intersector, $Units = Units, $Time = Time, $Effect = Effect, $Sounds = Sounds, $Draw = Draw, $Lines = Lines, $Fill = Fill, $Layer = Layer, $Tmp = Tmp, $Log = Log;
(function(){
const kit = require("kit"), vis = require("vis"), FD = require("fortline-data");
const NAMES = ["redoubt", "ravelin", "barbican", "donjon", "stronghold", "casemate", "hornwork", "crownwork", "citadel", "acropolis"];
const QV = $Color.valueOf("c890ff"), QL = $Color.valueOf("f8e6ff"), QD = $Color.valueOf("9a5cd6"), DU = $Color.valueOf("9ff3ff"), DD = $Color.valueOf("3f95b0"),
      DARK = $Color.valueOf("4a4b53"), MID = $Color.valueOf("6e7080"), LIGHT = $Color.valueOf("b0b9c0");
const v1 = new Vec2(), v2 = new Vec2(), v4 = new Vec2();
let LBT = null; try{ LBT = Packages.mindustry.entities.bullet.LaserBulletType; }catch(e){}
let T = {}, ids = {}, UT = [], S = {}, PY = [], MONO = [], LANCE = [], LINKS = [], FLASH = [], CLK = 0, CLIP = {}, LINE = {}, PRISON = [], DOMES = [], GAR = {};
let BOMBS = [], SANCT = [], RAMMED = {};
let RG = {}, STATS = {breach: 0, brace: 0, wedge: 0, deflect: 0, mend: 0, lastKeep: 0, counter: 0, horn: 0, thorns: 0, bombs: 0, sanct: 0, absorbed: 0, laser: 0, lance: 0, lanceHits: 0, pylons: 0, monoliths: 0, monoHits: 0, entrench: 0, trimmed: 0, battery: 0, aegis: 0, garrison: 0, prisons: 0, held: 0};

const BREACH = new BasicBulletType(11, 2400);
BREACH.width = 16; BREACH.height = 30; BREACH.pierce = true; BREACH.pierceCap = -1; BREACH.pierceBuilding = true; BREACH.knockback = 9; BREACH.lifetime = 40;
BREACH.frontColor = $Color.valueOf("ffffff"); BREACH.backColor = $Color.valueOf("4fb3cf"); BREACH.trailColor = $Color.valueOf("9ff3ff"); BREACH.trailLength = 14; BREACH.trailWidth = 5;
BREACH.hitColor = $Color.valueOf("9ff3ff"); BREACH.hitEffect = $Fx.hitBulletColor; BREACH.despawnEffect = $Fx.hitBulletColor; BREACH.hitShake = 3; BREACH.buildingDamageMultiplier = 1.5;
BREACH.shootEffect = $Fx.shootBig; BREACH.collidesAir = true;
// v15.07: the Redoubt and Ravelin lost their slug drivers (grenades now); pylons and batteries fire the Barbican's slug
function SLUG(){ let u = T.barbican || T.redoubt; let w = u.weapons.find(boolf($f8)); return (w || u.weapons.first()).bullet; }
function play(n, x, y, p, v){ if($Vars.headless) return; $t1(n, x, y, p, v); }
function big(n, reach, x, y, p, v){ if($Vars.headless) return; $t2(n, reach, x, y, p, v); }
function server(){ return !$Vars.net.client(); }
function tierOf(u){ let n = ids[u.type.id]; return n == null ? 0 : NAMES.indexOf(n) + 1; }
function st(u){ return S[u.id] || (S[u.id] = {lx: u.x, ly: u.y, still: 0, ent: 0, was: 0, en: null, lch: 0, lcd: 240, pcd: 300, mcd: 420, tgt: null, ai: 0, bat: 0, gcd: 600, pcd2: 600, bcd: 240, dmgw: 0, lastH: null, brace: 0, brcd: 0, wcd: 0, lk: 0, lkcd: 0, cb: 0, hcd: 300, charge: 0, bmcd: 400, thorn: 0}); }
function dmgOf(u){ return u.damageMultiplier == null ? 1 : u.damageMultiplier; }
function isPilot(u){ return $Vars.player != null && $Vars.player.unit() == u && !$Vars.headless; }
function isLine(bt){
    let r = LINE[bt.id]; if(r != null) return r;
    let c = String(bt.getClass().getSimpleName()) + " " + String(bt.getClass().getSuperclass().getSimpleName());
    r = (c.indexOf("Laser") >= 0 && c.indexOf("LaserBolt") < 0) || c.indexOf("Continuous") >= 0 || c.indexOf("Rail") >= 0 || c.indexOf("Sap") >= 0 || c.indexOf("Lightning") >= 0;
    return LINE[bt.id] = r;
}
function arcs(bt){ let c = String(bt.getClass().getSimpleName()); return c.indexOf("Artillery") >= 0 || !bt.collides; }
function loc(u, lx, ly, out){ return out.set(u.x + $Angles.trnsx(u.rotation - 90, lx, ly), u.y + $Angles.trnsy(u.rotation - 90, lx, ly)); }
function bodyZ(u){ return u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01); }

Events.on($EventType.ContentInitEvent, () => {
    NAMES.forEach($f9);
    kit.onDamageF("fortline-laser", {bullet: $f10}, $f11);
    let cw = new ObjectSet(); if(T.crownwork != null) cw.add(T.crownwork);
    kit.onDamageF("fortline-thorns", {units: cw}, $f12);
});
Events.on($EventType.ClientLoadEvent, () => { ["fortress-monolith", "fortress-pylon"].forEach($f13); });
Events.on($EventType.WorldLoadEvent, () => { S = {}; PY = []; MONO = []; LANCE = []; LINKS = []; FLASH = []; PRISON = []; DOMES = []; GAR = {}; BOMBS = []; SANCT = []; });
Events.on($EventType.UnitDestroyEvent, e => { if(e.unit != null) delete S[e.unit.id]; });

// ------------------------------------------------------------------------------------------------ lattice
function nodes(){
    let out = [];
    vis.ofTypes(UT, $c14(out));
    for(let i = 0; i < PY.length; i++){ let p = PY[i]; if(p.t >= p.land) out.push({x: p.x, y: p.y, team: p.team, r: p.r, s: p}); }
    for(let i = 0; i < MONO.length; i++){ let m = MONO[i]; if(m.stand) out.push({x: m.x, y: m.y, team: m.team, r: m.r, s: m}); }
    return out;
}
function buildLinks(){
    let N = nodes(), L = [], seen = {};
    for(let i = 0; i < N.length; i++){
        let a = N[i]; if(a.s.en <= 0 || a.s.down) continue;
        let near = [];
        for(let j = 0; j < N.length; j++){
            if(i == j) continue; let b = N[j];
            if(b.team != a.team || b.s.en <= 0 || b.s.down) continue;
            let d = $Mathf.dst(a.x, a.y, b.x, b.y), r = (a.r + b.r) / 2;
            if(d <= r && d > 8) near.push({j: j, d: d});
        }
        near.sort($f15);
        for(let k = 0; k < $Math.min(3, near.length); k++){
            let j = near[k].j, key = $Math.min(i, j) + ":" + $Math.max(i, j);
            if(seen[key]) continue; seen[key] = 1;
            L.push({a: a, b: N[j], team: a.team, x1: a.x, y1: a.y, x2: N[j].x, y2: N[j].y});
        }
    }
    LINKS = L;
}
function absorb(){
    for(let i = 0; i < LINKS.length; i++){
        let l = LINKS[i], minx = $Math.min(l.x1, l.x2) - 40, miny = $Math.min(l.y1, l.y2) - 40;
        $Groups.bullet.intersect(minx, miny, $Math.abs(l.x2 - l.x1) + 80, $Math.abs(l.y2 - l.y1) + 80, cons($c16(l)));
    }
}
function crosses(team, x1, y1, x2, y2){
    for(let i = 0; i < LINKS.length; i++){
        let l = LINKS[i]; if(l.team != team) continue;
        if($Intersector.intersectSegments(x1, y1, x2, y2, l.x1, l.y1, l.x2, l.y2, v4)) return l;
    }
    return null;
}
function laserHit(b, u){
    if(u == null || u.dead || b.team == u.team) return;
    let l = crosses(u.team, b.x, b.y, u.x, u.y); if(l == null) return;
    let est = $Math.max(b.damage - u.armor, b.damage * 0.25);
    u.health = $Math.min(u.maxHealth, u.health + est);
    l.a.s.en -= b.damage / 2; l.b.s.en -= b.damage / 2;
    STATS.laser++;
}
function clipLasers(){
    if(LINKS.length == 0 || LBT == null) return;
    $Groups.bullet.each(cons($f17));
}

// ------------------------------------------------------------------------------------------------ per unit
function target(u, r){ return $Units.closestTarget(u.team, u.x, u.y, r, boolf($f18), boolf($f19)); }
function bulk(u, s){
    let max = u.type.speed * 1.7 + 0.2, sp = u.vel.len();
    if(sp > max){ u.vel.setLength(max); STATS.trimmed++; }
}
function entrench(u, s){
    let moved = $Mathf.dst(u.x, u.y, s.lx, s.ly); s.lx = u.x; s.ly = u.y;
    if(moved < 0.06 * $Math.max(1, $Time.delta)) s.still += $Time.delta; else s.still = 0;
    let want = s.still > 55 ? 1 : 0;
    s.ent = want ? $Math.min(1, s.ent + $Time.delta / 40) : $Math.max(0, s.ent - $Time.delta / 14);
    if(s.ent >= 1 && s.was < 1){
        STATS.entrench++;
        $Fx.landShock.at(u.x, u.y); $Effect.shake(1.5 + tierOf(u), 12, u.x, u.y);
        for(let i = 0; i < 10; i++) $Fx.smokeCloud.at(u.x + $Mathf.range(u.hitSize * 0.6), u.y + $Mathf.range(u.hitSize * 0.6));
        play("spar-slam", u.x, u.y, 1.3 - tierOf(u) * 0.12, 0.7);
    }
    s.was = s.ent;
    $t3(u, s);
}
function energy(u, s){
    let t = tierOf(u), max = 3000 * t * t;
    if(s.en == null) s.en = max;
    s.max = max;
    if(s.en <= 0) s.down = true;
    s.en = $Math.min(max, s.en + max / 700 * $Time.delta);
    if(s.down && s.en > max * 0.35) s.down = false;
}
// --- fracture lance
const LDMG = [0, 0, 0, 9000, 14000, 22000, 30000, 40000, 52000, 66000, 85000];
function lance(u, s){
    let t = tierOf(u); if(t != 3) return;
    if(s.lcd > 0){ s.lcd -= $Time.delta; return; }
    let pilot = isPilot(u);
    if(s.lch <= 0){
        let ok = pilot ? u.isShooting : (s.tgt != null && u.within(s.tgt, 430));
        if(!ok) return;
        s.lch = 0.0001; play($Sounds.chargeCorvus, u.x, u.y, 1.2 - t * 0.08, 0.8);
    }
    s.lch += $Time.delta / 90;
    if(s.lch < 1) return;
    s.lch = 0; s.lcd = 420 - t * 20;
    let e = null;
    if(pilot){ e = $Units.closestTarget(u.team, u.aimX, u.aimY, 60, boolf($f20), boolf($f21)); }
    else e = s.tgt;
    let p = loc(u, FD[ids[u.type.id]].lance[0], FD[ids[u.type.id]].lance[1], v1), x0 = p.x, y0 = p.y;
    if(e == null){ let tx = pilot ? u.aimX : u.x + $Angles.trnsx(u.rotation, 420), ty = pilot ? u.aimY : u.y + $Angles.trnsy(u.rotation, 420); LANCE.push({x1: x0, y1: y0, x2: tx, y2: ty, w: 7 + t, t: 0, life: 26}); return; }
    fractal(u, x0, y0, e, LDMG[t] * dmgOf(u), 0, {});
    STATS.lance++;
    big($Sounds.shootCorvus, 1600, x0, y0, 1.4 - t * 0.1, 1);
    $Effect.shake(3 + t, 20, x0, y0);
}
function fractal(u, x0, y0, e, dmg, depth, hit){
    hit[e.id] = 1;
    let ex = e.x, ey = e.y;
    LANCE.push({x1: x0, y1: y0, x2: ex, y2: ey, w: [10, 6, 3.5][depth] + tierOf(u) * 0.6, t: 0, life: 30 - depth * 4, seed: $Math.random() * 1000});
    if(server()) e.damage(dmg);
    STATS.lanceHits++;
    $Fx.hitLaserBlast.at(ex, ey, QV); if(depth == 0) $Fx.dynamicWave.at(ex, ey, 40);
    if(depth >= 2) return;
    let n = depth == 0 ? 4 : 2, r = depth == 0 ? 210 : 160, list = [];
    $Units.nearbyEnemies(u.team, ex - r, ey - r, r * 2, r * 2, cons($c22(hit, ex, ey, r, list)));
    list.sort($c23(ex, ey));
    for(let i = 0; i < $Math.min(n, list.length); i++) if(!hit[list[i].id]) fractal(u, ex, ey, list[i], dmg * 0.5, depth + 1, hit);
}
// --- lattice pylons
function pylons(u, s){
    let t = tierOf(u); if(t != 4) return;
    if(s.pcd > 0){ s.pcd -= $Time.delta; return; }
    let mine = 0; for(let i = 0; i < PY.length; i++) if(PY[i].owner == u.id) mine++;
    let maxN = 3;
    let e = isPilot(u) ? null : s.tgt;
    let tx, ty;
    if(isPilot(u)){ if(!u.isShooting) return; tx = u.aimX; ty = u.aimY; }
    else{ if(e == null || !u.within(e, 520)) return; tx = e.x; ty = e.y; }
    if(mine >= maxN){ // replace the oldest
        let o = -1; for(let i = 0; i < PY.length; i++) if(PY[i].owner == u.id && (o < 0 || PY[i].life < PY[o].life)) o = i;
        if(o >= 0) PY[o].life = $Math.min(PY[o].life, 30);
    }
    let a = $Angles.angle(u.x, u.y, tx, ty), d = $Mathf.clamp(u.dst(tx, ty) * 0.5, u.hitSize * 0.9, 200 + u.hitSize * 0.4);   // v15.07: x2 hulls
    let px = u.x + $Angles.trnsx(a + $Mathf.range(25), d), py = u.y + $Angles.trnsy(a + $Mathf.range(25), d);
    PY.push({x: px, y: py, sx: u.x, sy: u.y, t: 0, land: 40, life: 1800, team: u.team, owner: u.id, r: 190 + u.hitSize * 0.3, en: 8000 * (t - 3), max: 8000 * (t - 3), cd: 30, dmg: 420 * dmgOf(u) * (t - 2)});
    s.pcd = 540; STATS.pylons++;
    play($Sounds.shootArtillery, u.x, u.y, 0.6, 0.9);
}
function updatePylons(){
    let srv = server();
    for(let i = PY.length - 1; i >= 0; i--){
        let p = PY[i]; p.t += $Time.delta;
        if(p.t < p.land) continue;
        if(!p.landed){
            p.landed = true; $Fx.landShock.at(p.x, p.y); $Fx.dynamicWave.at(p.x, p.y, 30); $Effect.shake(3, 10, p.x, p.y);
            play("spar-slam", p.x, p.y, 1.5, 0.6);
            if(srv) $Units.nearbyEnemies(p.team, p.x - 24, p.y - 24, 48, 48, cons($c24(p)));
        }
        p.en = $Math.min(p.max, p.en + p.max / 900 * $Time.delta);
        if((p.life -= $Time.delta) <= 0){ $Fx.breakProp.at(p.x, p.y, 0, QV); $Fx.dynamicWave.at(p.x, p.y, 20); PY.splice(i, 1); continue; }
        if((p.cd -= $Time.delta) <= 0){
            p.cd = 40;
            let e = $Units.closestTarget(p.team, p.x, p.y, p.r + 10, boolf($f25), boolf($f26));
            let o = $Groups.unit.getByID(p.owner);
            if(e != null && o != null && !o.dead && T.redoubt != null && srv){
                let bt = SLUG(), b = bt.create(o, p.team, p.x, p.y, $Angles.angle(p.x, p.y, e.x, e.y));
                if(b != null) b.damage = p.dmg;
                $Fx.shootBig.at(p.x, p.y, $Angles.angle(p.x, p.y, e.x, e.y), DU);
            }
        }
    }
}
// --- monolith drop
function monolith(u, s){
    if(tierOf(u) != 5) return;
    if(s.mcd > 0){ s.mcd -= $Time.delta; return; }
    let tx, ty;
    if(isPilot(u)){ if(!u.isShooting) return; tx = u.aimX; ty = u.aimY; if(!u.within(tx, ty, 700)) return; }
    else{
        let best = null, bn = 0;
        $Units.nearbyEnemies(u.team, u.x - 640, u.y - 640, 1280, 1280, cons(e => {
            if(e.dead || !u.within(e, 640)) return;
            let n = 0; $Units.nearbyEnemies(u.team, e.x - 90, e.y - 90, 180, 180, cons(o => { if(o.within(e, 90)) n += 1 + o.hitSize / 40; }));
            if(n > bn){ bn = n; best = e; }
        }));
        if(best == null) return;
        tx = best.x; ty = best.y;
    }
    drop(u, tx, ty);
    s.mcd = 900;
}
function drop(u, x, y, fall, prison){
    let k = $Math.pow(1.4, $Math.max(0, tierOf(u) - 5)) * (prison != null ? 0.6 : 1);
    let m = {x: x, y: y, t: 0, fall: fall || 100, team: u.team, owner: u.id, dmg: 60000 * k * dmgOf(u), stand: false, life: 1200, r: 360, en: 40000 * k, max: 40000 * k, rot: $Mathf.random(-20, 20), prison: prison};
    MONO.push(m);
    STATS.monoliths++;
    big($Sounds.chargeVela, 2400, x, y, 0.5, 1.2);
}
function updateMono(){
    let srv = server();
    for(let i = MONO.length - 1; i >= 0; i--){
        let m = MONO[i]; m.t += $Time.delta;
        if(!m.stand){
            if(m.t < m.fall) continue;
            m.stand = true;
            let R = 120;
            $Effect.shake(22, 60, m.x, m.y); $Fx.titanExplosionLarge.at(m.x, m.y, 0, QV); $Fx.bigShockwave.at(m.x, m.y); $Fx.dynamicWave.at(m.x, m.y, R);
            for(let k = 0; k < 16; k++) $Fx.smokeCloud.at(m.x + $Mathf.range(R), m.y + $Mathf.range(R));
            big($Sounds.explosionTitan, 4000, m.x, m.y, 0.7, 1.6); big("spar-slam", 4000, m.x, m.y, 0.5, 1.5);
            $Units.nearbyEnemies(m.team, m.x - R - 60, m.y - R - 60, R * 2 + 120, R * 2 + 120, cons($c27(m, R, srv)));
            if(srv) $Vars.indexer.allBuildings(m.x, m.y, R, cons($c28(m)));
            m.t = 0;
            continue;
        }
        m.en = $Math.min(m.max, m.en + m.max / 1200 * $Time.delta);
        if((m.life -= $Time.delta) <= 0){
            for(let k = 0; k < 10; k++) $Fx.breakProp.at(m.x + $Mathf.range(30), m.y + $Mathf.range(30), 0, QV);
            $Fx.dynamicWave.at(m.x, m.y, 60); play("spar-slam", m.x, m.y, 0.8, 0.7);
            MONO.splice(i, 1);
        }
    }
}


// --- T6+: casemate batteries open while entrenched
function battery(u, s){
    let t = tierOf(u); if(t != 6 || s.ent < 0.99) return;
    if((s.bat -= $Time.delta) > 0) return; s.bat = $Math.max(6, 16 - (t - 6) * 2.5);
    let e = $Units.closestTarget(u.team, u.x, u.y, 430, boolf($f29), boolf($f30));
    if(e == null || T.redoubt == null || !server()) return;
    let nb = t >= 10 ? 12 : t >= 8 ? 10 : 8, k = $Math.floor($Math.random() * nb), a = u.rotation - 90 + k * 360 / nb, r = u.hitSize * 0.42;
    let x = u.x + $Angles.trnsx(a, r), y = u.y + $Angles.trnsy(a, r), ang = $Angles.angle(x, y, e.x, e.y);
    let b = SLUG().create(u, u.team, x, y, ang);
    if(b != null) b.damage = 260 * t * dmgOf(u);
    $Fx.shootBig.at(x, y, ang, DU); STATS.battery++;
    if($Math.random() < 0.3) play($Sounds.shootReign, x, y, 1.4, 0.35);
}
// --- T7+: the Lattice Aegis, a hard-light dome while entrenched
function aegis(u, s){
    let t = tierOf(u); if(t != 7 || s.ent < 0.5 || s.down) return;
    let R = u.hitSize * 0.95;
    DOMES.push({x: u.x, y: u.y, r: R, f: s.ent, team: u.team});
    $Groups.bullet.intersect(u.x - R - 20, u.y - R - 20, R * 2 + 40, R * 2 + 40, cons($c31(u, R, s)));
}
// --- T9+: the Garrison builds Redoubts and sends them out
function garrison(u, s){
    let t = tierOf(u); if(t != 9 || !server() || T.redoubt == null) return;
    let l = GAR[u.id] || (GAR[u.id] = []);
    for(let i = l.length - 1; i >= 0; i--){ let k = $Groups.unit.getByID(l[i]); if(k == null || k.dead) l.splice(i, 1); }
    if(l.length >= 2){ s.gcd = 1500; return; }
    if((s.gcd -= $Time.delta) > 0) return; s.gcd = 1500;
    if(!$Units.canCreate(u.team, T.redoubt)) return;
    let p = loc(u, 0, u.hitSize * 0.62, v1);
    let k = T.redoubt.create(u.team); k.rotation = u.rotation; k.set(p.x, p.y); k.add();
    l.push(k.id); STATS.garrison++;
    $Fx.spawnShockwave.at(p.x, p.y, 60); $Fx.titanExplosion.at(p.x, p.y, 0, QV); play("spar-slam", p.x, p.y, 1.0, 0.8);
}
// --- T10: the Lattice Prison - four Monoliths round the thickest enemy force, a fifth in the middle
function prison(u, s){
    if(tierOf(u) < 10) return;
    if((s.pcd2 -= $Time.delta) > 0) return;
    let best = null, bn = 0;
    $Units.nearbyEnemies(u.team, u.x - 760, u.y - 760, 1520, 1520, cons(e => {
        if(e.dead || !u.within(e, 760)) return;
        let n = 0; $Units.nearbyEnemies(u.team, e.x - 140, e.y - 140, 280, 280, cons(o => { if(o.within(e, 140)) n += 1 + o.hitSize / 40; }));
        if(n > bn){ bn = n; best = e; }
    }));
    if(best == null){ s.pcd2 = 60; return; }
    cage(u, best.x, best.y);
    s.pcd2 = 1800;
}
function cage(u, x, y){
    let h = 150, id = $Math.floor($Math.random() * 1e9);
    let pr = {id: id, x: x, y: y, h: h, team: u.team, owner: u.id, on: false, ids: {}, t: 0, life: 1100};
    PRISON.push(pr);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach($c32(u, x, h, y, id));
    drop(u, x, y, 112, id);
    STATS.prisons++;
}
function updatePrison(){
    let srv = server();
    for(let i = PRISON.length - 1; i >= 0; i--){
        let p = PRISON[i];
        let ms = MONO.filter($c33(p));
        if(!p.on){
            if(ms.length >= 5 && ms.every($f34)){
                p.on = true;
                $Units.nearbyEnemies(p.team, p.x - p.h, p.y - p.h, p.h * 2, p.h * 2, cons($c35(p)));
            }else if(ms.length == 0){ PRISON.splice(i, 1); }
            continue;
        }
        if(ms.length == 0 || (p.t += $Time.delta) > p.life){ PRISON.splice(i, 1); continue; }
        let m = p.h - 12;
        for(let id in p.ids){
            let e = $Groups.unit.getByID(+id);
            if(e == null || e.dead){ delete p.ids[id]; continue; }
            let cx = $Mathf.clamp(e.x, p.x - m, p.x + m), cy = $Mathf.clamp(e.y, p.y - m, p.y + m);
            if(cx != e.x || cy != e.y){ e.set(cx, cy); e.vel.setZero(); STATS.held++; if(FLASH.length < 80) FLASH.push({x: cx, y: cy, t: 0, s: 10}); }
            if(srv) e.damage(e.maxHealth * (e.isBoss() ? 0.001 : 0.006) / 60 * $Time.delta);
        }
    }
}

// ================================================================================================ v15.02: one offensive and one
// defensive ability for every tier (Barbican: lance / mending, Donjon: pylons / last keep, Stronghold: monolith /
// counter-battery, Casemate: batteries / bombproof, Hornwork: horn charge / aegis, Crownwork: fission / thorns,
// Citadel: bombardment / garrison, Acropolis: prison / sanctuary)
function enemyAhead(u, r, cone){
    return $Units.closestTarget(u.team, u.x, u.y, r, boolf($c36(u, cone)), boolf($c37(u, cone)));
}
// T1: Breach Shot (charged piercing slug) and Brace (plates lock after a burst of damage)
function breach(u, s){
    return;     // v15.07: the Redoubt's offence is the nuke grenade (fortline2.js)
    if(tierOf(u) != 1) return;
    if(s.bcd > 0){ s.bcd -= $Time.delta; if(s.bcd < 30 && s.bcd + $Time.delta >= 30 && s.tgt != null) $Fx.lancerLaserCharge.at(u.x, u.y, u.rotation, DU); return; }
    let e = isPilot(u) ? (u.isShooting ? $Units.closestTarget(u.team, u.aimX, u.aimY, 80, boolf($f38), boolf($f39)) : null) : s.tgt;
    if(e == null || !u.within(e, 400)) return;
    s.bcd = 480;
    let a = u.angleTo(e), p = loc(u, 0, u.hitSize * 0.55, v1);
    if(server()){ let b = BREACH.create(u, u.team, p.x, p.y, a); if(b != null) b.damage = 2400 * dmgOf(u); }
    $Effect.shake(4, 10, p.x, p.y); big($Sounds.shootReign, 1600, p.x, p.y, 0.7, 1); STATS.breach++;
}
function brace(u, s){
    if(tierOf(u) != 1) return;
    let h = u.health + u.shield;
    if(s.lastH != null && h < s.lastH) s.dmgw += s.lastH - h;
    s.lastH = h; s.dmgw *= $Math.pow(0.97, $Time.delta);
    if(s.brace > 0) s.brace -= $Time.delta;
    if(s.brcd > 0) s.brcd -= $Time.delta;
    if(s.brace <= 0 && s.brcd <= 0 && s.dmgw > u.maxHealth * 0.04){ s.brace = 180; s.brcd = 900; STATS.brace++; $Fx.shieldApply.at(u.x, u.y); play($Sounds.shieldHit, u.x, u.y, 0.6, 1); }
}
// T2: Wedge Barrage (shrapnel cone) and Prow Deflector (shots at the prow turn back)
function wedge(u, s){
    return;     // v15.07: the Ravelin's shotgun burst is gone; it throws grenades from its five holes (fortline2.js)
    if(tierOf(u) != 2) return;
    if(s.wcd > 0){ s.wcd -= $Time.delta; return; }
    let e = enemyAhead(u, 190, 45); if(e == null || T.redoubt == null) return;
    s.wcd = 300; STATS.wedge++;
    let p = loc(u, 0, u.hitSize * 0.55, v1), bt = SLUG();
    if(server()) for(let i = 0; i < 9; i++){ let b = bt.create(u, u.team, p.x, p.y, u.rotation + (i - 4) * 7.5 + $Mathf.range(2)); if(b != null){ b.damage = 450 * dmgOf(u); b.lifetime = 24; } }
    $Effect.shake(3, 8, p.x, p.y); $Fx.shootBig.at(p.x, p.y, u.rotation, DU); play($Sounds.shootReign, p.x, p.y, 1.2, 0.8);
}
function deflector(u, s){
    if(tierOf(u) != 2 || s.down) return;
    let R = u.hitSize * 0.85;
    $Groups.bullet.intersect(u.x - R - 20, u.y - R - 20, R * 2 + 40, R * 2 + 40, cons($c40(u, R, s)));
}
// T3: Mending Lattice (allies near it repair)
function mending(u, s){
    if(tierOf(u) != 3) return;
    if((s.mend = (s.mend || 0) - $Time.delta) > 0) return; s.mend = 30;
    $Units.nearby(u.team, u.x, u.y, 240, cons($f41));
}
// T4: Last Keep (sealed, 85% less damage, enemies blasted away)
function lastKeep(u, s){
    if(tierOf(u) != 4) return;
    if(s.lk > 0) s.lk -= $Time.delta;
    if(s.lkcd > 0){ s.lkcd -= $Time.delta; return; }
    if(u.health > u.maxHealth * 0.35) return;
    s.lk = 300; s.lkcd = 1800; STATS.lastKeep++;
    $Fx.bigShockwave.at(u.x, u.y); $Effect.shake(8, 30, u.x, u.y); big("spar-slam", 2000, u.x, u.y, 0.7, 1.4);
    $Units.nearbyEnemies(u.team, u.x - 240, u.y - 240, 480, 480, cons($c42(u)));
}
// T5: Counter-battery (shoots down shells, missiles and grenades nearby)
function counter(u, s){
    if(tierOf(u) != 5) return;
    if((s.cb -= $Time.delta) > 0) return; s.cb = 9;
    let best = null, bd = 1e9;
    $Groups.bullet.intersect(u.x - 330, u.y - 330, 660, 660, cons(b => {
        if(b.team == u.team || !b.isAdded()) return;
        let c = String(b.type.getClass().getSimpleName());
        if(c.indexOf("Artillery") < 0 && c.indexOf("Missile") < 0 && b.type.splashDamage < 60) return;
        let d = b.dst2(u); if(d < 330 * 330 && d < bd){ bd = d; best = b; }
    }));
    if(best != null){
        LANCE.push({x1: u.x, y1: u.y, x2: best.x, y2: best.y, w: 2, t: 0, life: 8, seed: 0, c: 1});
        $Fx.flakExplosion.at(best.x, best.y); best.remove(); STATS.counter++;
        return;
    }
    let m = $Units.closestEnemy(u.team, u.x, u.y, 330, boolf($f43));
    if(m != null){ LANCE.push({x1: u.x, y1: u.y, x2: m.x, y2: m.y, w: 2, t: 0, life: 8, seed: 0, c: 1}); if(server()) m.damage(3000); STATS.counter++; }
}
// T7: Horn Charge (rams through the enemy line)
function horn(u, s){
    if(tierOf(u) != 7) return;
    if(s.charge > 0){
        s.charge -= $Time.delta;
        u.vel.trns(u.rotation, 3.4);
        let p = loc(u, 0, u.hitSize * 0.5, v1), R = u.hitSize * 0.45;
        $Units.nearbyEnemies(u.team, p.x - R - 40, p.y - R - 40, R * 2 + 80, R * 2 + 80, cons($c44(p, R, u)));
        if(server()) $Vars.indexer.allBuildings(p.x, p.y, R, cons($c45(u)));
        if($Mathf.chance(0.5)) $Fx.smokeCloud.at(u.x + $Mathf.range(u.hitSize * 0.4), u.y + $Mathf.range(u.hitSize * 0.4));
        if(s.charge <= 0){ for(let k in RAMMED) if(k.indexOf(u.id + ":") == 0) delete RAMMED[k]; s.hcd = 720; }
        return;
    }
    if(s.hcd > 0){ s.hcd -= $Time.delta; return; }
    let e = isPilot(u) ? (u.isShooting ? enemyAhead(u, 340, 25) : null) : enemyAhead(u, 340, 25);
    if(e == null) return;
    s.charge = 75; s.still = 0; s.ent = 0;
    big("spar-roar", 2400, u.x, u.y, 0.6, 1.2); $Effect.shake(6, 20, u.x, u.y);
}
// T8: Crown of Thorns (whoever shoots it is struck back)
function thornsHit(e, b, u){
    if(u == null || u.dead || ids[u.type.id] != "crownwork" || b == null) return;
    let s = st(u), o = b.owner;
    if(o == null || o.team == u.team || CLK - s.thorn < 8) return;
    s.thorn = CLK;
    let ox = o.x, oy = o.y; if(!u.within(ox, oy, 700)) return;
    LANCE.push({x1: u.x, y1: u.y, x2: ox, y2: oy, w: 4, t: 0, life: 14, seed: $Math.random() * 999});
    if(server() && o.damage != null){ $t4(o, b, u); }
    STATS.thorns++;
}
// T9: Bombardment (a rain of quadanium shells on the target)
function bombard(u, s){
    if(tierOf(u) != 9) return;
    if((s.bmcd -= $Time.delta) > 0) return;
    let e = isPilot(u) ? null : s.tgt, tx, ty;
    if(isPilot(u)){ if(!u.isShooting) return; tx = u.aimX; ty = u.aimY; } else { if(e == null || !u.within(e, 700)) return; tx = e.x; ty = e.y; }
    s.bmcd = 900;
    for(let i = 0; i < 14; i++){ let a = $Mathf.random(360), r = $Mathf.random(160); BOMBS.push({x: tx + $Angles.trnsx(a, r), y: ty + $Angles.trnsy(a, r), t: -i * 6, fall: 50, team: u.team, owner: u.id}); }
    STATS.bombs++; big($Sounds.shootArtillery, 2400, u.x, u.y, 0.5, 1.2);
}
function updateBombs(){
    let shell = null;
    if(T.ravelin != null){ let w = T.ravelin.weapons.find(boolf($f46)); if(w != null) shell = w.bullet; }
    for(let i = BOMBS.length - 1; i >= 0; i--){
        let b = BOMBS[i]; b.t += $Time.delta; if(b.t < b.fall) continue;
        let o = $Groups.unit.getByID(b.owner);
        if(shell != null && o != null && server()){ let x = shell.create(o, b.team, b.x, b.y, $Mathf.random(360), -1, 0.01, 0.01, null); if(x != null) x.damage *= 1; }
        $Fx.titanExplosion.at(b.x, b.y, 0, QV);
        BOMBS.splice(i, 1);
    }
}
// T10: Sanctuary (allies inside repair; enemy shots entering lose 40% of their force)
let SHOT = {};
function sanctuary(u, s){
    if(tierOf(u) != 10) return;
    let R = 380;
    SANCT.push({x: u.x, y: u.y, r: R});
    if((s.sc = (s.sc || 0) - $Time.delta) <= 0){ s.sc = 30; $Units.nearby(u.team, u.x, u.y, R, cons($f47)); }
    $Groups.bullet.intersect(u.x - R, u.y - R, R * 2, R * 2, cons($c48(u, R)));
}

// ------------------------------------------------------------------------------------------------ update
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t5();
});

// ------------------------------------------------------------------------------------------------ drawing
function drawLink(l){
    let fa = l.a.s.max ? $Mathf.clamp(l.a.s.en / l.a.s.max) : 1, fb = l.b.s.max ? $Mathf.clamp(l.b.s.en / l.b.s.max) : 1, f = $Math.min(fa, fb);
    let a = $Angles.angle(l.x1, l.y1, l.x2, l.y2), ra = l.a.u != null ? l.a.u.hitSize * 0.42 : 8, rb = l.b.u != null ? l.b.u.hitSize * 0.42 : 8;
    let x1 = l.x1 + $Angles.trnsx(a, ra), y1 = l.y1 + $Angles.trnsy(a, ra), x2 = l.x2 - $Angles.trnsx(a, rb), y2 = l.y2 - $Angles.trnsy(a, rb);
    let len = $Mathf.dst(x1, y1, x2, y2); if(len < 4) return;
    let nx = $Angles.trnsx(a + 90, 1), ny = $Angles.trnsy(a + 90, 1), w = 5, al = 0.35 + 0.45 * f;
    $Draw.color(QV, al * 0.35); $Lines.stroke(w * 2.2); $Lines.line(x1, y1, x2, y2);
    $Draw.color(QL, al); $Lines.stroke(1.2);
    $Lines.line(x1 + nx * w, y1 + ny * w, x2 + nx * w, y2 + ny * w); $Lines.line(x1 - nx * w, y1 - ny * w, x2 - nx * w, y2 - ny * w);
    // the lattice: a running chain of diamonds between the rails
    let step = 12, off = (CLK * 0.6) % step;
    $Draw.color(QV, al); $Lines.stroke(1);
    for(let d = off; d < len - 2; d += step){
        let cx = x1 + (x2 - x1) * d / len, cy = y1 + (y2 - y1) * d / len, hx = $Angles.trnsx(a, step / 2), hy = $Angles.trnsy(a, step / 2);
        $Lines.line(cx - hx, cy - hy, cx + nx * w, cy + ny * w); $Lines.line(cx + nx * w, cy + ny * w, cx + hx, cy + hy);
        $Lines.line(cx - hx, cy - hy, cx - nx * w, cy - ny * w); $Lines.line(cx - nx * w, cy - ny * w, cx + hx, cy + hy);
    }
}
function shard(x, y, r, rot, c){ $Draw.color(c); $Fill.poly(x, y, 4, r, rot); }
function drawUnit(u, s){
    let t = tierOf(u), hs = u.type.hitSize, z = bodyZ(u);
    // siege spikes slide out from under the hull while entrenched
    if(s.ent > 0.01){
        $Draw.z(z - 0.012);
        let nb = t <= 2 ? 4 : t <= 4 ? 6 : t <= 7 ? 8 : t <= 9 ? 10 : 12, rot0 = nb == 4 ? 45 : 0, e = Interp.pow2Out.apply(s.ent);
        for(let k = 0; k < nb; k++){
            let a = u.rotation - 90 + rot0 + k * 360 / nb + 180 / nb, r0 = hs * 0.42, r1 = hs * (0.48 + 0.24 * e), wv = hs * 0.08;
            let bx = u.x + $Angles.trnsx(a, r0), by = u.y + $Angles.trnsy(a, r0), tx = u.x + $Angles.trnsx(a, r1), ty = u.y + $Angles.trnsy(a, r1);
            $Draw.color(DARK); $Fill.tri(bx + $Angles.trnsx(a + 90, wv), by + $Angles.trnsy(a + 90, wv), bx - $Angles.trnsx(a + 90, wv), by - $Angles.trnsy(a + 90, wv), tx, ty);
            $Draw.color(MID); $Fill.tri(bx + $Angles.trnsx(a + 90, wv * 0.6), by + $Angles.trnsy(a + 90, wv * 0.6), bx, by, tx, ty);
            $Draw.color(DU, e * 0.8); $Fill.circle(tx, ty, 1.2 + t * 0.3);
        }
        $Draw.z($Layer.groundUnit - 0.5);
        $Draw.color(DD, 0.25 * e); $Lines.stroke(2); $Lines.dashCircle(u.x, u.y, hs * 0.75);
    }
    if(s.brace > 0){ let f = $Math.min(1, s.brace / 30); $Draw.z(z + 0.003); $Lines.stroke(3, DU); $Draw.alpha(0.6 * f); $Lines.poly(u.x, u.y, 8, hs * 0.55, u.rotation + 22.5); $Draw.alpha(0.2 * f); $Fill.poly(u.x, u.y, 8, hs * 0.55, u.rotation + 22.5); }
    if(t == 2 && !s.down){
        $Draw.z($Layer.bullet - 1); $Lines.stroke(2, QL); $Draw.alpha(0.5 * $Mathf.clamp(s.en / (s.max || 1)) + 0.15);
        $Lines.arc(u.x, u.y, hs * 0.85, 100 / 360, u.rotation - 50, 24);
        $Draw.color(QV, 0.25); $Lines.stroke(5); $Lines.arc(u.x, u.y, hs * 0.85, 100 / 360, u.rotation - 50, 24);
    }
    if(s.lk > 0){ let f = $Math.min(1, s.lk / 30); $Draw.z(z + 0.003); $Fill.light(u.x, u.y, 20, hs * 0.8, $Tmp.c1.set(QL).mul(1, 1, 1, 0.35 * f), $Tmp.c2.set(QV).mul(1, 1, 1, 0.15 * f)); $Lines.stroke(3, QL); $Draw.alpha(0.7 * f); $Lines.circle(u.x, u.y, hs * 0.62); }
    if(s.charge > 0){
        $Draw.z(z + 0.003);
        for(let k = -1; k <= 1; k += 2){ let p = loc(u, k * hs * 0.16, hs * 0.5, v2); $Fill.light(p.x, p.y, 10, hs * 0.18, $Tmp.c1.set(DU).mul(1, 1, 1, 0.8), $Tmp.c2.set(DD).mul(1, 1, 1, 0)); }
        $Draw.color(LIGHT, 0.4); $Lines.stroke(2);
        for(let k = 0; k < 6; k++){ let o = (k - 2.5) * hs * 0.16, p = loc(u, o, -hs * 0.5, v2); $Lines.lineAngle(p.x, p.y, u.rotation + 180, hs * 0.5 + $Mathf.randomSeed(k + $Math.floor(CLK / 3), hs * 0.4)); }
    }
    // lance charge: shards drawn in to the emitter
    if(s.lch > 0){
        let p = loc(u, FD[ids[u.type.id]].lance[0], FD[ids[u.type.id]].lance[1], v2), f = s.lch;
        $Draw.z($Layer.bullet + 1);
        $Fill.light(p.x, p.y, 12, 6 + 20 * f, $Tmp.c1.set(QL).mul(1, 1, 1, 0.9 * f), $Tmp.c2.set(QV).mul(1, 1, 1, 0));
        for(let k = 0; k < 8; k++){
            let a = k * 45 + CLK * 3, r = (1 - f) * hs * 0.9 + 4;
            shard(p.x + $Angles.trnsx(a, r), p.y + $Angles.trnsy(a, r), 2 + 3 * f, a, $Tmp.c3.set(QV).lerp(QL, f));
        }
        shard(p.x, p.y, 3 + 6 * f, CLK * 4, QL);
    }
}
function jag(x1, y1, x2, y2, w, seed, c, al){
    let len = $Mathf.dst(x1, y1, x2, y2), n = $Math.max(2, $Math.floor(len / 22)), a = $Angles.angle(x1, y1, x2, y2);
    let px = x1, py = y1;
    $Draw.color(c, al); $Lines.stroke(w);
    for(let i = 1; i <= n; i++){
        let f = i / n, off = i == n ? 0 : $Mathf.randomSeedRange($Math.floor(seed) + i, w * 2.2);
        let qx = x1 + (x2 - x1) * f + $Angles.trnsx(a + 90, off), qy = y1 + (y2 - y1) * f + $Angles.trnsy(a + 90, off);
        $Lines.line(px, py, qx, qy); px = qx; py = qy;
    }
}
function drawFx(){
    for(let i = 0; i < LANCE.length; i++){
        let o = LANCE[i], f = 1 - o.t / o.life;
        $Draw.z($Layer.bullet + 2);
        jag(o.x1, o.y1, o.x2, o.y2, o.w * 1.8 * f, o.seed || 0, o.c ? DD : QV, 0.45 * f);
        jag(o.x1, o.y1, o.x2, o.y2, o.w * f, o.seed || 0, o.c ? DU : QL, f);
        $Fill.light(o.x2, o.y2, 10, o.w * 3 * f, $Tmp.c1.set(QL).mul(1, 1, 1, f), $Tmp.c2.set(QV).mul(1, 1, 1, 0));
        for(let k = 0; k < 4; k++){ let a = k * 90 + 45 + o.t * 6, r = o.w * 2 * (1 - f) + 3; shard(o.x2 + $Angles.trnsx(a, r), o.y2 + $Angles.trnsy(a, r), o.w * 0.5 * f, a, QL); }
    }
    let pr = RG["fortress-pylon"], mr = RG["fortress-monolith"];
    for(let i = 0; i < PY.length; i++){
        let p = PY[i], f = $Math.min(1, p.t / p.land), h = $Math.sin(f * $Math.PI) * 60;
        let x = $Mathf.lerp(p.sx, p.x, f), y = $Mathf.lerp(p.sy, p.y, f), sz = 18 + h * 0.08, fade = $Math.min(1, p.life / 30);
        $Draw.z($Layer.groundUnit - 0.4); $Draw.color(0, 0, 0, 0.3 * fade); $Fill.circle(x, y, 7);
        $Draw.z(p.landed ? $Layer.groundUnit + 1 : $Layer.flyingUnit); $Draw.color(1, 1, 1, fade);
        if(pr != null && pr.found()) $Draw.rect(pr, x, y + h, sz, sz, p.t * (p.landed ? 0 : 8));
        if(p.landed){ $Draw.z($Layer.bullet - 1); $Fill.light(p.x, p.y, 8, 14 + $Mathf.absin(CLK + i * 17, 6, 4), $Tmp.c1.set(QL).mul(1, 1, 1, 0.5 * fade), $Tmp.c2.set(QV).mul(1, 1, 1, 0)); }
    }
    for(let i = 0; i < MONO.length; i++){
        let m = MONO[i];
        if(!m.stand){
            let f = $Mathf.clamp(m.t / m.fall), h = (1 - Interp.pow2In.apply(f)) * 520, R = 120;
            $Draw.z($Layer.groundUnit - 0.4);
            $Draw.color(0, 0, 0, 0.15 + 0.35 * f); $Fill.circle(m.x, m.y, 18 + 30 * f);
            $Draw.color(QV, 0.5 * f); $Lines.stroke(2); $Lines.circle(m.x, m.y, R * (1.05 - 0.05 * f)); $Lines.dashCircle(m.x, m.y, R * f);
            $Draw.z($Layer.flyingUnit + 1); $Draw.color();
            let sz = 60 * (1 + h / 400);
            if(mr != null && mr.found()) $Draw.rect(mr, m.x + h * 0.25, m.y + h, sz, sz, m.rot);
            $Draw.color(QL, 0.6); $Lines.stroke(3 + 4 * f); $Lines.line(m.x + h * 0.25, m.y + h + sz * 0.3, m.x + h * 0.25 + 18, m.y + h + sz * 0.3 + 90);
        }else{
            let fade = $Math.min(1, m.life / 40), rise = $Math.min(1, m.t / 10);
            $Draw.z($Layer.groundUnit - 0.4); $Draw.color(0, 0, 0, 0.35 * fade); $Fill.circle(m.x + 6, m.y - 6, 26);
            $Draw.color($Color.valueOf("3a3436"), 0.6 * fade); $Lines.stroke(3);
            for(let k = 0; k < 8; k++){ let a = k * 45 + $Mathf.randomSeed(m.owner + k, 20); $Lines.lineAngle(m.x + $Angles.trnsx(a, 26), m.y + $Angles.trnsy(a, 26), a, 40 + $Mathf.randomSeed(k + 9, 30)); }
            $Draw.z($Layer.groundUnit + 2); $Draw.color(1, 1, 1, fade);
            if(mr != null && mr.found()) $Draw.rect(mr, m.x, m.y, 60, 60, m.rot);
            $Draw.z($Layer.bullet - 1); $Fill.light(m.x, m.y, 12, 40 + $Mathf.absin(CLK, 8, 8), $Tmp.c1.set(QL).mul(1, 1, 1, 0.4 * fade * rise), $Tmp.c2.set(QV).mul(1, 1, 1, 0));
        }
    }
    for(let i = 0; i < DOMES.length; i++){
        let d = DOMES[i], al = 0.5 * d.f;
        $Draw.z($Layer.bullet - 1);
        $Draw.color(QV, al * 0.25); $Fill.poly(d.x, d.y, 24, d.r);
        $Draw.color(QL, al); $Lines.stroke(1.6); $Lines.poly(d.x, d.y, 24, d.r);
        $Draw.color(QV, al * 0.8); $Lines.stroke(1);
        for(let k = 0; k < 12; k++){
            let a = k * 30 + CLK * 0.4, a2 = a + 30;
            $Lines.line(d.x + $Angles.trnsx(a, d.r), d.y + $Angles.trnsy(a, d.r), d.x + $Angles.trnsx(a2, d.r * 0.62), d.y + $Angles.trnsy(a2, d.r * 0.62));
            $Lines.line(d.x + $Angles.trnsx(a2, d.r * 0.62), d.y + $Angles.trnsy(a2, d.r * 0.62), d.x + $Angles.trnsx(a + 60, d.r), d.y + $Angles.trnsy(a + 60, d.r));
        }
        $Lines.poly(d.x, d.y, 12, d.r * 0.62, CLK * 0.4);
    }
    for(let i = 0; i < SANCT.length; i++){
        let o = SANCT[i];
        $Draw.z($Layer.groundUnit - 0.3);
        $Draw.color(QV, 0.06); $Fill.poly(o.x, o.y, 48, o.r);
        $Draw.color(QL, 0.35); $Lines.stroke(2); $Lines.poly(o.x, o.y, 48, o.r);
        $Draw.color(QV, 0.3); $Lines.stroke(1.2);
        for(let k = 0; k < 24; k++){ let a = k * 15 + CLK * 0.15; $Lines.lineAngle(o.x + $Angles.trnsx(a, o.r), o.y + $Angles.trnsy(a, o.r), a + 150, 26); $Lines.lineAngle(o.x + $Angles.trnsx(a, o.r), o.y + $Angles.trnsy(a, o.r), a - 150, 26); }
    }
    for(let i = 0; i < BOMBS.length; i++){
        let b = BOMBS[i]; if(b.t < 0) continue;
        let f = b.t / b.fall, h = (1 - f) * 300;
        $Draw.z($Layer.groundUnit - 0.4); $Draw.color(0, 0, 0, 0.3 * f); $Fill.circle(b.x, b.y, 4 + 8 * f);
        $Draw.z($Layer.flyingUnit + 1); $Draw.color(QL); $Fill.circle(b.x + h * 0.2, b.y + h, 4);
        $Draw.color(QV, 0.6); $Lines.stroke(3); $Lines.line(b.x + h * 0.2, b.y + h, b.x + h * 0.2 + 10, b.y + h + 50);
    }
    for(let i = 0; i < PRISON.length; i++){
        let p = PRISON[i]; if(!p.on) continue;
        let f = $Math.min(1, p.t / 20) * $Math.min(1, (p.life - p.t) / 40), pulse = 0.6 + 0.4 * $Mathf.absin(CLK, 6, 1);
        $Draw.z($Layer.groundUnit + 0.5);
        $Draw.color(QV, 0.14 * f * pulse); $Fill.rect(p.x, p.y, p.h * 2, p.h * 2);
        $Draw.color(QL, 0.5 * f); $Lines.stroke(2);
        for(let k = -3; k <= 3; k++){
            let o = k * p.h / 3.5 + (CLK * 0.8) % (p.h / 3.5);
            if($Math.abs(o) < p.h){ $Lines.line(p.x - p.h, p.y + o, p.x + p.h, p.y + o); }
        }
    }
    $Draw.z(74.5);         // between the ground and the Fortresses' legs: a wall standing between them, not over their hulls
    for(let i = 0; i < LINKS.length; i++) drawLink(LINKS[i]);
    for(let i = 0; i < FLASH.length; i++){ let o = FLASH[i], f = 1 - o.t / 16; $Draw.z($Layer.bullet + 1); $Fill.light(o.x, o.y, 8, o.s * f + 3, $Tmp.c1.set(QL).mul(1, 1, 1, f), $Tmp.c2.set(QV).mul(1, 1, 1, 0)); shard(o.x, o.y, o.s * 0.4 * f + 1, o.t * 10, QL); }
    $Draw.color();
}
Events.run(Trigger.draw, () => {
    if($Vars.headless) return;
    $t6();
});

module.exports = {bombs: () => BOMBS, S: () => S, links: () => LINKS, pylons: () => PY, monos: () => MONO, stats: () => STATS, T: T, prisons: () => PRISON, garrison: () => GAR,
    cage: (u, x, y) => cage(u, x, y), garrisonNow: u => { st(u).gcd = 0; },
    fireLance: u => { let s = st(u); s.lcd = 0; s.lch = 1; s.tgt = target(u, 640); },
    drop: (u, x, y) => drop(u, x, y), pylon: (u) => { let s = st(u); s.pcd = 0; s.tgt = target(u, 640); }, tierOf: tierOf};
function $t1(n, x, y, p, v){ try{ $b1(n, x, y, p, v); }catch(e){} }
function $b1(n, x, y, p, v){ let s = typeof n == "string" ? kit.sound(n) : n; if(s != null) s.at(x, y, p, v); }
function $t2(n, reach, x, y, p, v){ try{ $b2(n, reach, x, y, p, v); }catch(e){} }
function $b2(n, reach, x, y, p, v){ kit.big(n, reach).at(x, y, p, v); }
function $t3(u, s){ try{ $b3(u, s); }catch(err){} }
function $b3(u, s){
        let e = u.applyDynamicStatus(), t = tierOf(u);
        e.healthMultiplier = (1 + 0.54 * s.ent) * (s.brace > 0 ? 2.5 : 1) * (s.lk > 0 ? 6.7 : 1);
        e.reloadMultiplier = 1 + 0.35 * s.ent;
        e.armorOverride = t == 6 && s.ent >= 0.99 ? u.type.armor * 1.6 : -1;          // Casemate: Bombproof
    }
function $t4(o, b, u){ try{ $b4(o, b, u); }catch(err){} }
function $b4(o, b, u){ o.damage($Math.max(800, b.damage * 3) * dmgOf(u)); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] fortline: " + e); } }
function $b5(){
        CLK += $Time.delta; DOMES = []; SANCT = [];
        vis.ofTypes(UT, $f49);
        updatePylons(); updateMono(); updatePrison(); updateBombs();
        buildLinks(); absorb(); clipLasers();
        for(let i = LANCE.length - 1; i >= 0; i--) if((LANCE[i].t += $Time.delta) > LANCE[i].life) LANCE.splice(i, 1);
        for(let i = FLASH.length - 1; i >= 0; i--) if((FLASH[i].t += $Time.delta) > 16) FLASH.splice(i, 1);
        if($Math.random() < 0.02){ CLIP = {}; SHOT = {}; for(let k in S) if($Groups.unit.getByID(+k) == null) delete S[k]; }
    }
function $t6(){ try{ $b6(); }catch(e){ $Draw.reset(); $Log.err("[Synapse] fortline draw: " + e); } }
function $b6(){
        vis.ofTypes(UT, $f50);
        drawFx();
        $Draw.reset();
    }
function $t7(u){ try{ return $b7(u); }catch(err){ if($Math.random() < 0.01) $Log.err("[Synapse] fortress " + u.type.name + ": " + err); } }
function $b7(u){
            if(u.dead) return;
            let s = st(u);
            if((s.ai -= $Time.delta) <= 0){ s.ai = 15; s.tgt = target(u, 640); }
            if(s.charge <= 0) bulk(u, s); entrench(u, s); energy(u, s); lance(u, s); pylons(u, s); monolith(u, s); battery(u, s); aegis(u, s); garrison(u, s); prison(u, s);
            breach(u, s); brace(u, s); wedge(u, s); deflector(u, s); mending(u, s); lastKeep(u, s); counter(u, s); horn(u, s); bombard(u, s); sanctuary(u, s);
        }
function $f8(w){ return (w.name.indexOf("driver") >= 0); }
function $f9(n){ let t = $Vars.content.unit("synapse-" + n); if(t != null){ T[n] = t; ids[t.id] = n; UT.push(t); } }
function $f10(bt){ return (isLine(bt)); }
function $f11(e, b, u){ return (laserHit(b, u)); }
function $f12(e, b, u){ return (thornsHit(e, b, u)); }
function $f13(n){ return (RG[n] = Core.atlas.find("synapse-" + n)); }
function $c14(out){ return u => {
        if(u.dead) return;
        let s = st(u), t = tierOf(u);
        out.push({x: u.x, y: u.y, team: u.team, r: 150 + 30 * t + u.hitSize * 0.25, s: s, u: u});   // v15.07: x2 hulls
    }; }
function $f15(p, q){ return (p.d - q.d); }
function $c16(l){ return b => {
            if(b.team == l.team || !b.isAdded() || b.vel.len() < 0.2 || isLine(b.type) || arcs(b.type)) return;
            let dt = $Math.min($Time.delta, 4) + 0.5;
            if(!$Intersector.intersectSegments(b.x - b.vel.x * dt, b.y - b.vel.y * dt, b.x, b.y, l.x1, l.y1, l.x2, l.y2, v4)) return;
            let dmg = b.damage + b.type.splashDamage * 0.5;
            l.a.s.en -= dmg / 2; l.b.s.en -= dmg / 2;
            if(FLASH.length < 80) FLASH.push({x: v4.x, y: v4.y, t: 0, s: $Math.min(18, 4 + dmg / 60)});
            STATS.absorbed++;
            b.remove();
        }; }
function $f17(b){
        if(b.time > 12 || CLIP[b.id] == b.time || !(b.type instanceof LBT) || b.fdata <= 0) return;
        CLIP[b.id] = b.time;
        let best = b.fdata, ex = b.x + $Angles.trnsx(b.rotation(), b.fdata), ey = b.y + $Angles.trnsy(b.rotation(), b.fdata);
        for(let i = 0; i < LINKS.length; i++){
            let l = LINKS[i]; if(l.team == b.team) continue;
            if($Intersector.intersectSegments(b.x, b.y, ex, ey, l.x1, l.y1, l.x2, l.y2, v4)){ let d = b.dst(v4.x, v4.y); if(d < best) best = d; }
        }
        if(best < b.fdata){ b.fdata = best; if(FLASH.length < 80) FLASH.push({x: b.x + $Angles.trnsx(b.rotation(), best), y: b.y + $Angles.trnsy(b.rotation(), best), t: 0, s: 14}); }
    }
function $f18(e){ return (!e.dead); }
function $f19(b){ return (true); }
function $f20(o){ return (!o.dead); }
function $f21(b){ return (true); }
function $c22(hit, ex, ey, r, list){ return o => { if(!o.dead && !hit[o.id] && o.within(ex, ey, r)) list.push(o); }; }
function $c23(ex, ey){ return (a, b) => a.dst2(ex, ey) - b.dst2(ex, ey); }
function $c24(p){ return e => { if(e.within(p.x, p.y, 24 + e.hitSize / 2)) e.damage(p.dmg * 4); }; }
function $f25(o){ return (!o.dead); }
function $f26(b){ return (true); }
function $c27(m, R, srv){ return e => {
                if(e.dead) return; let d = e.dst(m.x, m.y); if(d > R + e.hitSize / 2) return;
                let f = 1 - $Math.min(1, d / (R + e.hitSize / 2)) * 0.6;
                if(srv) e.damage(m.dmg * f);
                STATS.monoHits++;
                let a = $Angles.angle(m.x, m.y, e.x, e.y), k = $Mathf.clamp(9 * 3000 / $Math.max(300, e.mass()), 1, 14);
                e.vel.add($Angles.trnsx(a, k), $Angles.trnsy(a, k));
            }; }
function $c28(m){ return b => { if(b.team != m.team) b.damage(m.team, m.dmg * 0.5); }; }
function $f29(o){ return (!o.dead); }
function $f30(b){ return (true); }
function $c31(u, R, s){ return b => {
        if(b.team == u.team || !b.isAdded() || isLine(b.type) || arcs(b.type) || b.vel.len() < 0.2) return;
        if(!b.within(u, R)) return;
        let dx = u.x - b.x, dy = u.y - b.y; if(dx * b.vel.x + dy * b.vel.y <= 0) return;      // only shots coming in
        s.en -= b.damage + b.type.splashDamage * 0.5;
        if(FLASH.length < 80) FLASH.push({x: b.x, y: b.y, t: 0, s: 8});
        STATS.aegis++; b.remove();
    }; }
function $c32(u, x, h, y, id){ return (c, i) => drop(u, x + c[0] * h, y + c[1] * h, 80 + i * 6, id); }
function $c33(p){ return m => m.prison == p.id; }
function $f34(m){ return (m.stand); }
function $c35(p){ return e => { if(!e.dead && !e.isFlying()) p.ids[e.id] = 1; }; }
function $c36(u, cone){ return e => !e.dead && $Angles.within(u.rotation, u.angleTo(e), cone); }
function $c37(u, cone){ return b => $Angles.within(u.rotation, u.angleTo(b), cone); }
function $f38(o){ return (!o.dead); }
function $f39(b){ return (true); }
function $c40(u, R, s){ return b => {
        if(b.team == u.team || !b.isAdded() || isLine(b.type) || arcs(b.type) || b.vel.len() < 0.2 || !b.within(u, R)) return;
        let a = $Angles.angle(u.x, u.y, b.x, b.y); if(!$Angles.within(a, u.rotation, 50)) return;
        let dx = u.x - b.x, dy = u.y - b.y; if(dx * b.vel.x + dy * b.vel.y <= 0) return;
        let nx = $Angles.trnsx(a, 1), ny = $Angles.trnsy(a, 1), vn = b.vel.x * nx + b.vel.y * ny;
        b.vel.set(b.vel.x - 2 * vn * nx, b.vel.y - 2 * vn * ny); b.team = u.team; b.owner = u; b.time = $Math.min(b.time, b.lifetime * 0.5);
        s.en -= b.damage * 0.5; STATS.deflect++;
        if(FLASH.length < 80) FLASH.push({x: b.x, y: b.y, t: 0, s: 8});
    }; }
function $f41(a){ if(!a.dead && a.damaged()){ a.heal(a.maxHealth * 0.002); STATS.mend++; if($Math.random() < 0.2) $Fx.healBlockFull.at(a.x, a.y, 0, QV, a); } }
function $c42(u){ return e => {
        if(e.dead || !e.within(u, 240)) return; let a = u.angleTo(e), k = $Mathf.clamp(12 * 2000 / $Math.max(200, e.mass()), 2, 16);
        e.vel.add($Angles.trnsx(a, k), $Angles.trnsy(a, k)); if(server()) e.damage(8000 * dmgOf(u));
    }; }
function $f43(e){ return (String(e.type.getClass().getSimpleName()).indexOf("Missile") >= 0); }
function $c44(p, R, u){ return e => {
            if(e.dead || !e.within(p.x, p.y, R + e.hitSize / 2) || RAMMED[u.id + ":" + e.id]) return;
            RAMMED[u.id + ":" + e.id] = 1;
            if(server()) e.damage(32000 * dmgOf(u));
            let a = u.angleTo(e) + $Mathf.range(30), k = $Mathf.clamp(14 * 3000 / $Math.max(300, e.mass()), 3, 18);
            e.vel.add($Angles.trnsx(a, k), $Angles.trnsy(a, k)); $Fx.titanExplosionSmall.at(e.x, e.y); STATS.horn++;
        }; }
function $c45(u){ return b => { if(b.team != u.team) b.damage(u.team, 900 * dmgOf(u) * $Time.delta); }; }
function $f46(w){ return (String(w.name).indexOf("mortar") >= 0); }
function $f47(a){ if(!a.dead && a.damaged()){ a.heal(a.maxHealth * 0.005); STATS.sanct++; } }
function $c48(u, R){ return b => {
        if(b.team == u.team || SHOT[b.id] == b.type.id || !b.within(u, R)) return;
        SHOT[b.id] = b.type.id; b.damage *= 0.6;
    }; }
function $f49(u){ return $t7(u); }
function $f50(u){ if(u.dead) return; let s = S[u.id]; if(s != null) drawUnit(u, s); }
})();
