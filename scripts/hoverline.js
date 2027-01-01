// v14.97: the hover line kit (content and art: tools/gen_v199.py). Every unit of the line hovers on the ground again.
//  * Skiff rams: running into an enemy at speed hurts it.
//  * Dashes (player: Shift + a direction, or the Dash button on mobile; the AI picks its moments): Cutter (a quick
//    dodge / gap closer), Corsair (its bow blade cuts whatever it meets), Reaver (cutting dash), the Scourge Striker
//    (devastating), Ravager (a long charge on its horns). Devastator teleports instead, through walls under 3 blocks.
//  * Corsair's bow blade slides out when enemies are near.
//  * Blade racks: Marauder / Reaver / Scourge grow little blades along their sides and launch them (one per blade);
//    a blade sticks through its target - hilt on one side, point out the other - and slows it while it stays in.
//  * Ripple lasers: the lasers of one ship fire one after another.
//  * The Scourge comes as a pair: a Striker is made with it and keeps beside it.
//  * Grenades are units (they arc, bounce far and can be shot down): Ravager's burst into tornadoes that pull units in,
//    the Annihilator's into stasis fields that freeze lower-tier non-boss enemies, the Hurricane's home in and send out
//    a shockwave at every bounce that also stops enemy repair buildings within 12 blocks.
//  * Devastator: its two side pieces are giant blades (a weapon fires them; they grow back) - drawn here.
//  * Annihilator: the centre blade charges for 12 s, then flies 1000 units through everything; only Warden walls stop it.
//  * Hurricane: a storm and a tornado around it catch enemy shots and throw them back at half damage; now and then two
//    side panels open and tesla coils throw giant arcs of lightning.
const $Color = Color, $Vars = Vars, $Angles = Angles, $Mathf = Mathf, $Math = Math, $Units = Units, $EventType = EventType, $Fx = Fx, $Effect = Effect, $Time = Time, $Groups = Groups, $Draw = Draw, $Layer = Layer, $Fill = Fill, $Sounds = Sounds, $Interp = Interp, $Lines = Lines, $Tmp = Tmp, $Log = Log, $Core = Core;
(function(){
const kit = require("kit"), vis = require("vis");
let UT = [];        // the line's unit types (not the grenades): walked through vis (one shared unit pass)
let BOSS = {}; try{ BOSS = require("bossbar").bosses; }catch(e){}
const P = "synapse-";
const BLUE = $Color.valueOf("74aeff"), BLUED = $Color.valueOf("3f6fc8"), PALE = $Color.valueOf("e2fbff"), ICE = $Color.valueOf("c8f4ff"),
      CLOUD = $Color.valueOf("3a4258"), RAIN = $Color.valueOf("a9c4ff");
const v1 = new Vec2(), v2 = new Vec2(), v3 = new Vec2();
let T = {}, RG = {}, ids = {}, S = {}, CLK = 0;
let TORN = [], FIELDS = [], PROJ = [], ZAPS = [], STUCK = [], CAP = {}, nCap = 0, G = {}, FROZ = {};
let STASIS = null, IMPALED = null, MB = false, windLoop = null, beamLoop = null, STATS = {dash: 0, tele: 0, blade: 0};

// ------------------------------------------------------------------------------------------------ tiers
const LINES10 = [["pike", "halberd", "ironclad", "juggernaut", "colossus", "warden", "tyrant", "goliath", "titanus", "armageddon"],
    ["skiff", "cutter", "corsair", "marauder", "reaver", "scourge", "ravager", "devastator", "annihilator", "hurricane"],
    ["kestrel", "merlin", "harrier", "goshawk", "peregrine", "gyrfalcon", "condor", "lammergeier", "roc", "simurgh"],
    ["mote", "wisp", "haze", "miasma", "pall", "blight", "pestis", "plague", "contagion", "pandemic"],
    ["cinder", "ember", "scoria", "clinker", "smelter", "furnace", "crucible", "foundry", "caldera", "vulcan"],
    ["salve", "balm", "tonic", "remedy", "buttress", "panacea", "aegis", "sanctum", "haven", "elysium"],
    ["cradle", "nursery", "workshop", "atelier", "manufactory", "fabricator", "hatchery", "matriarch", "progenitor", "demiurge"]];
const EXT = [["dagger", "mace", "fortress", "scepter", "reign", "dominion", "hegemon", "imperator", "autarch", "paramount"],
    ["nova", "pulsar", "quasar", "vela", "corvus", "magnetar", "blazar", "singularity", "hypernova", "genesis"],
    ["crawler", "atrax", "spiroct", "arkyid", "toxopid", "theraphos", "nephilos", "arachnarch", "broodmother", "nyxarach"],
    ["flare", "horizon", "zenith", "antumbra", "eclipse", "corona", "syzygy", "totality", "occultation", "oblivion"],
    ["mono", "poly", "mega", "quell", "disrupt", "dodeca", "icosa", "myriad", "chiliagon", "apeiron"],
    ["risso", "minke", "bryde", "sei", "omura", "bowhead", "cachalot", "leviathan", "kraken", "tiamat"],
    ["retusa", "oxynoe", "cyerce", "aegires", "navanax", "glaucus", "tethys", "hexabranch", "chromodoris", "thalassa"]];
let TIER = {};
function tierOf(t){
    let k = TIER[t.id]; if(k != null) return k;
    let n = t.name.indexOf(P) == 0 ? t.name.substring(P.length) : t.name;
    for(let i = 0; i < LINES10.length && k == null; i++){ let j = LINES10[i].indexOf(n); if(j >= 0) k = j + 1; }
    for(let i = 0; i < EXT.length && k == null; i++){ let j = EXT[i].indexOf(n); if(j >= 0) k = j + 1; }
    if(k == null){ let hp = t.health, th = [250, 700, 1800, 7000, 18000, 45000, 100000, 230000, 480000]; k = 1; for(let i = 0; i < th.length; i++) if(hp >= th[i]) k = i + 2; }
    return TIER[t.id] = k;
}
function isBoss(u){ return u.isBoss() || BOSS[u.type.name] != null; }

// ------------------------------------------------------------------------------------------------ helpers
function play(n, x, y, p, v){ if($Vars.headless) return; $t1(n, x, y, p, v); }
function big(n, reach, x, y, p, v){ if($Vars.headless) return; $t2(n, reach, x, y, p, v); }
function loc(u, lx, ly, out){ return out.set(u.x + $Angles.trnsx(u.rotation - 90, lx, ly), u.y + $Angles.trnsy(u.rotation - 90, lx, ly)); }
function bodyZ(u){ return u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01); }
function st(u){ return S[u.id] || (S[u.id] = {dcd: 0, ai: 20 + $Math.random() * 20}); }
function server(){ return !$Vars.net.client(); }
const PUNCH = {"synapse-ravager": 2.6, "synapse-devastator": 3.2, "synapse-annihilator": 6, "synapse-hurricane": 9};    // v22.0: the big hovers lost every duel of their tier
function dmgOf(u){ let p = PUNCH[u.type.name] || 1; return u.damageMultiplier == null ? p : u.damageMultiplier * p; }
function mountsNamed(u, suf){ let out = []; for(let i = 0; i < u.mounts.length; i++){ let m = u.mounts[i]; if(String(m.weapon.name).endsWith(suf)) out.push(m); } return out; }
function nearestTarget(u, r){ return $Units.closestTarget(u.team, u.x, u.y, r, boolf($f7), boolf($f8)); }
function isPlayer(u){ return u.isPlayer(); }

// ------------------------------------------------------------------------------------------------ content
const DASH = {
    cutter:            {cd: 150, dur: 10, spd: 8.5, dmg: 0,     kb: 0, ai: "evade"},
    corsair:           {cd: 170, dur: 12, spd: 9.5, dmg: 1300,  kb: 3, ai: "strike", blade: true},
    reaver:            {cd: 240, dur: 14, spd: 8,   dmg: 2400,  kb: 4, ai: "strike"},
    "scourge-striker": {cd: 200, dur: 14, spd: 13,  dmg: 8000,  kb: 6, ai: "strike"},
    ravager:           {cd: 480, dur: 40, spd: 9,   dmg: 12000, kb: 9, ai: "charge", horns: true}
};
const TELE = {devastator: {cd: 360, dist: 100}};
const RACK = {marauder: {n: 3, x: 17.5, y0: -7, y1: 7, regrow: 60, cant: 6},
              reaver:   {n: 3, x: 25, y0: -10, y1: 8, regrow: 75, cant: 6},
              scourge:  {n: 4, x: 33.5,   y0: -16, y1: 12, regrow: 50, cant: 5}};
const GREN = {"ravager-grenade":     {kind: "tornado", bounces: 3, g: 0.11, hs: 4.2, spread: 20, owner: "ravager"},
              "annihilator-grenade": {kind: "stasis",  bounces: 2, g: 0.12, hs: 4.4, spread: 70, owner: "annihilator"},
              "hurricane-grenade":   {kind: "storm",   bounces: 4, g: 0.11, hs: 4.8, spread: 90, owner: "hurricane", homing: 0.12}};
const ANN = {charge: 720, range: 1000, dmg: 90000, bdmg: 45000, spd: 16};
const STORM_R = 300, PANEL = [60, -18], ZAP_R = 320, ZAP_DMG = 2500;

function grenadeAI(){ return extend(AIController, {updateMovement(){ try{ grenadeStep(this.unit); }catch(e){} }, updateTargeting(){}, updateWeapons(){} }); }
function strikerAI(){ return extend(AIController, {updateMovement(){ try{ strikerMove(this); }catch(e){} } }); }
for(let n in GREN){
    (function(n){
        let g = extend(UnitType, n, {
            draw(u){ drawGrenade(this, u); },
            drawShadow(u){}, drawSoftShadow(u){}
        });
        g.constructor = prov($f9);
    })(n);
}
Events.on($EventType.ContentInitEvent, () => {
    ["skiff", "cutter", "corsair", "marauder", "reaver", "scourge", "ravager", "devastator", "annihilator", "hurricane", "scourge-striker",
     "ravager-grenade", "annihilator-grenade", "hurricane-grenade"].forEach($f10);
    for(let n in GREN){ let t = T[n]; if(t == null) continue; t.controller = func($f11); t.aiController = prov($f12); }
    for(let n in T) if(GREN[n] == null) UT.push(T[n]);
    if(T["scourge-striker"] != null){ T["scourge-striker"].controller = func($f13); T["scourge-striker"].aiController = prov($f14); }
    STASIS = $Vars.content.statusEffect(P + "stasis-lock"); IMPALED = $Vars.content.statusEffect(P + "impaled");
    // blades stick through what they hit
    ["marauder", "reaver", "scourge"].forEach($f15);
});
Events.on($EventType.ClientLoadEvent, () => {
    ["corsair-blade", "devastator-blade", "annihilator-blade", "hurricane-panel", "hurricane-coil", "hv-blade-marauder", "hv-blade-reaver", "hv-blade-scourge"].forEach($f16);
    // mobile: a Dash button while you drive a unit that has one
    $t3();
});
Events.on($EventType.WorldLoadEvent, () => {
    S = {}; TORN = []; FIELDS = []; PROJ = []; ZAPS = []; STUCK = []; CAP = {}; nCap = 0; G = {}; FROZ = {};
});
Events.on($EventType.UnitDestroyEvent, e => { let u = e.unit; if(u == null) return; delete S[u.id]; delete G[u.id]; delete FROZ[u.id]; });

// ------------------------------------------------------------------------------------------------ dashes
function playerWants(u){
    if($Vars.player == null || $Vars.player.unit() != u || $Vars.headless) return false;
    if(MB){ MB = false; return true; }
    return $t4();
}
function playerDir(u){ return u.vel.len() > 0.3 ? u.vel.angle() : $Angles.angle(u.x, u.y, u.aimX, u.aimY); }
function startDash(u, s, c, dir){
    s.dash = {t: c.dur, dir: dir, hit: {}, c: c}; s.dcd = c.cd; s.tr = s.tr || []; STATS.dash++;
    if(c.blade) s.sheathW = 1;
    play("hyperdrive", u.x, u.y, c.horns ? 0.8 : 1.4 + $Mathf.random(0.2), c.horns ? 1.1 : 0.6);
    if(c.horns) big("jet-flyover", 1400, u.x, u.y, 0.8, 1.6);
    $Fx.smokeCloud.at(u.x, u.y); $Effect.shake(c.horns ? 5 : 1.5, 20, u.x, u.y);
}
function dashStep(u, s){
    let d = s.dash, c = d.c;
    d.t -= $Time.delta;
    u.vel.trns(d.dir, c.spd);
    u.rotation = $Angles.moveToward(u.rotation, d.dir, 20 * $Time.delta);
    if((s.trT = (s.trT || 0) + $Time.delta) >= 2){ s.trT = 0; s.tr.push({x: u.x, y: u.y, r: u.rotation, t: 0}); }
    if(c.horns && $Mathf.chance(0.6)) $Fx.smokeCloud.at(u.x + $Mathf.range(u.hitSize * 0.4), u.y + $Mathf.range(u.hitSize * 0.4));
    if(c.dmg > 0 && server()){
        let tx = u.x + $Angles.trnsx(d.dir, u.hitSize * 0.55), ty = u.y + $Angles.trnsy(d.dir, u.hitSize * 0.55), R = u.hitSize * 0.5, dm = dmgOf(u);
        $Units.nearbyEnemies(u.team, tx - R - 40, ty - R - 40, R * 2 + 80, R * 2 + 80, cons($c17(d, tx, ty, R, c, dm, u)));
        let b = $Vars.world.buildWorld(tx, ty);
        if(b != null && b.team != u.team && !d.hit["b" + b.id]){ d.hit["b" + b.id] = 1; b.damage(u.team, c.dmg * 0.6 * dm); $Fx.hitBulletBig.at(b.x, b.y); }
    }
    if(d.t <= 0){ s.dash = null; u.vel.scl(0.35); if(c.horns){ $Effect.shake(6, 30, u.x, u.y); $Fx.bigShockwave.at(u.x, u.y); } }
}
function aiDash(u, s, n, c){
    if((s.ai -= $Time.delta) > 0) return; s.ai = 20;
    let reach = c.spd * c.dur * (c.ai == "charge" ? 0.85 : 0.95) + u.hitSize * 0.5;
    if(c.ai == "evade"){
        let hurt = s.lh != null && s.lh - u.health > u.maxHealth * 0.04; s.lh = u.health;
        let e = $Units.closestEnemy(u.team, u.x, u.y, 70, boolf($f18));
        if(hurt || e != null){
            let from = e != null ? $Angles.angle(e.x, e.y, u.x, u.y) : u.rotation + 180;
            startDash(u, s, c, from + ($Mathf.randomBoolean() ? 70 : -70));
            return;
        }
        let t = nearestTarget(u, u.type.maxRange + reach);
        if(t != null && !u.within(t, u.type.maxRange * 0.9)) startDash(u, s, c, u.angleTo(t));
        return;
    }
    let t = nearestTarget(u, reach);
    if(t == null) return;
    let dst = u.dst(t); if(dst < u.hitSize * 0.4 + 6) return;
    let lead = t instanceof Unit ? v1.set(t.vel).scl(dst / c.spd) : v1.setZero();
    startDash(u, s, c, $Angles.angle(u.x, u.y, t.x + lead.x, t.y + lead.y));
}

// ------------------------------------------------------------------------------------------------ Devastator teleport
function teleport(u, s, c, ang, dist){
    let best = null, run = 0, last = null;
    for(let d = 8; d <= dist; d += 4){
        let x = u.x + $Angles.trnsx(ang, d), y = u.y + $Angles.trnsy(ang, d), t = $Vars.world.tileWorld(x, y);
        if(t == null) break;
        if(t != last){ last = t; run = t.solid() ? run + 1 : 0; }
        if(run >= 3) break;                       // a wall 3 blocks thick (or more) stops it
        if(!t.solid()) best = v2.set(x, y);
    }
    if(best == null || u.dst(best) < 24) return false;
    let ox = u.x, oy = u.y;
    s.tp = {x: ox, y: oy, r: u.rotation, t: 0}; STATS.tele++;
    u.set(best.x, best.y); u.snapInterpolation(); u.vel.setZero();
    s.dcd = c.cd;
    $Fx.spawnShockwave.at(ox, oy, u.hitSize * 1.2); $Fx.spawnShockwave.at(u.x, u.y, u.hitSize * 1.4);
    $Fx.hitLaserBlast.at(u.x, u.y, BLUE);
    play("warp-gate", u.x, u.y, 2.0, 0.9); $Effect.shake(3, 15, u.x, u.y);
    return true;
}
function aiTeleport(u, s, c){
    if((s.ai -= $Time.delta) > 0) return; s.ai = 30;
    let t = nearestTarget(u, 800);
    s.stk = (s.lx != null && $Mathf.dst(s.lx, s.ly, u.x, u.y) < 3) ? (s.stk || 0) + 30 : 0; s.lx = u.x; s.ly = u.y;
    if(t == null) return;
    let d = u.dst(t), r = u.type.maxRange;
    if(d > r * 0.95 || (s.stk >= 90 && d > r * 0.5)) teleport(u, s, c, u.angleTo(t), $Math.min(c.dist, $Math.max(40, d - r * 0.6)));
}

// ------------------------------------------------------------------------------------------------ blade racks + stuck blades
function racks(u, s, n){
    let R = RACK[n]; if(R == null) return;
    if(s.rk == null){ s.rk = [R.n, R.n]; s.rt = [0, 0]; s.pr = {}; }
    let ms = mountsNamed(u, "-launcher");
    for(let i = 0; i < ms.length; i++){
        let m = ms[i], side = m.weapon.flipSprite ? 1 : 0, pr = s.pr[i];
        if(pr != null && m.reload > pr + 1) s.rk[side] = $Math.max(0, s.rk[side] - 1);
        if(s.rk[side] <= 0) m.reload = $Math.max(m.reload, m.weapon.reload);
        s.pr[i] = m.reload;
    }
    for(let k = 0; k < 2; k++){
        if(s.rk[k] >= R.n){ s.rt[k] = 0; continue; }
        if((s.rt[k] += $Time.delta) >= R.regrow){ s.rt[k] = 0; s.rk[k]++; }
    }
}
function stick(b, e, n){
    if(e == null || e.dead) return;
    let cnt = 0; for(let i = 0; i < STUCK.length; i++) if(STUCK[i].id == e.id) cnt++;
    if(cnt >= 6) return;
    STUCK.push({id: e.id, a: b.rotation() - e.rotation, t: 360, n: n});
    if(IMPALED != null) e.apply(IMPALED, 60);
}
function updateStuck(){
    for(let i = STUCK.length - 1; i >= 0; i--){
        let o = STUCK[i], e = $Groups.unit.getByID(o.id);
        if(e == null || e.dead || (o.t -= $Time.delta) <= 0){ STUCK.splice(i, 1); continue; }
        if(IMPALED != null) e.apply(IMPALED, 20);
        e.vel.scl(1 - 0.012 * $Time.delta);
    }
}

// ------------------------------------------------------------------------------------------------ ripple lasers
function ripple(u, s){
    let ms = s.rpm || (s.rpm = mountsNamed(u, "-ripple"));
    if(ms.length < 2) return;
    let idle = true; for(let i = 0; i < ms.length; i++) if(ms[i].reload > 0.01) { idle = false; break; }
    if(idle) for(let i = 0; i < ms.length; i++) ms[i].reload = ms[i].weapon.reload * i / ms.length;
}

// ------------------------------------------------------------------------------------------------ Scourge pair
function strikerOf(u){ let s = S[u.id]; return s == null || s.mate == null ? null : $Groups.unit.getByID(s.mate); }
function scourge(u, s){
    if(s.mate != null){ let m = $Groups.unit.getByID(s.mate); if(m != null && !m.dead) return; s.mate = -1; }
    if(s.mate === -1 || !server() || T["scourge-striker"] == null) return;
    // a Scourge without a Striker: one that is already near (a loaded save) joins it, else one is made with it
    let near = null;
    $Units.nearby(u.team, u.x, u.y, 300, cons(o => { if(near == null && o.type == T["scourge-striker"] && !o.dead && (S[o.id] == null || S[o.id].mate == null)) near = o; }));
    if(near == null){
        if(s.made) { s.mate = -1; return; }
        let p = loc(u, -u.hitSize * 0.9, -u.hitSize * 0.3, v1);
        near = T["scourge-striker"].spawn(u.team, p.x, p.y); near.rotation = u.rotation;
        s.made = true;
        $Fx.spawnShockwave.at(p.x, p.y, 30);
    }
    s.mate = near.id; st(near).mate = u.id;
}
function strikerMove(ai){
    let u = ai.unit, s = st(u), m = s.mate == null ? null : $Groups.unit.getByID(s.mate);
    if(s.dash != null) return;
    let t = ai.target;
    if(m != null && !m.dead){
        let side = (u.id % 2 == 0) ? 1 : -1;
        let p = loc(m, side * m.hitSize * 0.95, -m.hitSize * 0.1, v3);
        ai.moveTo(p, 3);
        if(t != null) u.lookAt(t); else u.lookAt(m.rotation);
    }else if(t != null){ ai.moveTo(t, u.type.range * 0.8); u.lookAt(t); }
    else{ let c = u.closestEnemyCore(); if(c != null) ai.moveTo(c, u.type.range * 0.8); }
}

// ------------------------------------------------------------------------------------------------ grenades
function grenadeInit(u, c){
    let s = {z: 4, vz: 0, vx: 0, vy: 0, b: c.bounces, t: 0, c: c, ht: 0};
    // the launching ship: the nearest of its kind - its aim is where the grenade goes
    let own = null, od = 1e9;
    $Units.nearby(u.team, u.x, u.y, 140, cons(o => { if(T[c.owner] != null && o.type == T[c.owner] && !o.dead){ let d = o.dst2(u); if(d < od){ od = d; own = o; } } }));
    let tx, ty;
    let tg = own != null ? nearestTarget(own, 520) : nearestTarget(u, 520);
    if(own != null && own.isPlayer()){ tx = own.aimX; ty = own.aimY; }
    else if(tg != null){ tx = tg.x; ty = tg.y; }
    else{ tx = u.x + $Angles.trnsx(u.rotation, 300); ty = u.y + $Angles.trnsy(u.rotation, 300); }
    tx += $Mathf.range(c.spread); ty += $Mathf.range(c.spread);
    let D = $Mathf.clamp($Mathf.dst(u.x, u.y, tx, ty), 50, 470), a = $Angles.angle(u.x, u.y, tx, ty), F = D / c.hs;
    s.vx = $Angles.trnsx(a, c.hs); s.vy = $Angles.trnsy(a, c.hs); s.vz = c.g * F / 2;
    s.dm = own != null ? dmgOf(own) : 1;
    return s;
}
function grenadeStep(u){
    let n = ids[u.type.id], c = GREN[n]; if(c == null) return;
    let s = G[u.id] || (G[u.id] = grenadeInit(u, c));
    s.t += $Time.delta;
    if(c.homing && (s.ht -= $Time.delta) <= 0){
        s.ht = 12;
        let e = $Units.closestTarget(u.team, u.x, u.y, 260, boolf($f19), boolf($f20));
        if(e != null){
            let sp = $Math.hypot(s.vx, s.vy), want = $Angles.angle(u.x, u.y, e.x, e.y), cur = $Angles.angle(0, 0, s.vx, s.vy);
            cur = $Angles.moveToward(cur, want, c.homing * 60);
            s.vx = $Angles.trnsx(cur, sp); s.vy = $Angles.trnsy(cur, sp);
        }
    }
    u.vel.set(s.vx, s.vy); u.rotation += 14 * $Time.delta;
    s.z += s.vz * $Time.delta; s.vz -= c.g * $Time.delta;
    u.elevation = s.z > 3 ? 1 : 0;
    if(s.z <= 0 && s.vz < 0){
        let t = u.tileOn();
        if(t == null || t.solid() || s.b <= 0){ detonate(u, s, c); return; }
        s.b--; s.z = 0.1; s.vz = -s.vz * 0.62; s.vx *= 0.9; s.vy *= 0.9;
        $Fx.smokeCloud.at(u.x, u.y); play("mortar-thump", u.x, u.y, 1.6, 0.35);
        if(c.kind == "storm") shockwave(u, s, 48, 700);
    }
    if(s.t > 600) detonate(u, s, c);
}
function shockwave(u, s, r, dmg){
    $Fx.bigShockwave.at(u.x, u.y); $Fx.spawnShockwave.at(u.x, u.y, r);
    play("tempest-thunder", u.x, u.y, 1.6, 0.4);
    if(!server()) return;
    Damage.damage(u.team, u.x, u.y, r, dmg * s.dm, false, true, true);
    // repair buildings within 12 blocks stop working for a while
    Damage.applySuppression(u.team, u.x, u.y, 96, 360, 360, 0.5, u, BLUE);
}
function detonate(u, s, c){
    if(s.done) return; s.done = true;
    if(c.kind == "tornado"){
        TORN.push({x: u.x, y: u.y, team: u.team, t: 0, life: 330, r: 80, dm: s.dm, seed: $Math.random() * 360});
        play("blizzard", u.x, u.y, 1.3, 0.8); $Fx.bigShockwave.at(u.x, u.y);
    }else if(c.kind == "stasis"){
        FIELDS.push({x: u.x, y: u.y, team: u.team, t: 0, life: 240, r: 58, tier: T.annihilator != null ? tierOf(T.annihilator) : 9});
        play("chronolock-blast", u.x, u.y, 1.4, 0.7); $Fx.spawnShockwave.at(u.x, u.y, 58);
    }else{
        shockwave(u, s, 62, 1500); $Fx.titanExplosionLarge.at(u.x, u.y, 0, BLUE);
    }
    if(server()) u.remove();
}
function drawGrenade(type, u){
    let s = G[u.id], z = s != null ? s.z : 0, k = 1 + z / 160, r = type.fullIcon;
    $Draw.z($Layer.groundUnit - 0.5);
    $Draw.color(0, 0, 0, 0.3); $Fill.circle(u.x, u.y, u.hitSize * 0.55 / k);
    $Draw.z(z > 3 ? $Layer.flyingUnitLow : $Layer.groundUnit + 0.5);
    $Draw.color();
    let w = r.width * r.scl() * k, h = r.height * r.scl() * k;
    $Draw.rect(r, u.x, u.y + z * 0.45, w, h, u.rotation);
    $Draw.reset();
}

// ------------------------------------------------------------------------------------------------ tornadoes, stasis
function updateFields(){
    let srv = server();
    for(let i = TORN.length - 1; i >= 0; i--){
        let o = TORN[i]; o.t += $Time.delta;
        if(o.t > o.life){ TORN.splice(i, 1); continue; }
        let R = o.r * 1.8, f0 = $Math.min(1, o.t / 30, (o.life - o.t) / 40);
        $Units.nearbyEnemies(o.team, o.x - R, o.y - R, R * 2, R * 2, cons($c21(o, R, f0, srv)));
    }
    for(let i = FIELDS.length - 1; i >= 0; i--){
        let o = FIELDS[i]; o.t += $Time.delta;
        if(o.t > o.life){ FIELDS.splice(i, 1); continue; }
        $Units.nearbyEnemies(o.team, o.x - o.r - 60, o.y - o.r - 60, o.r * 2 + 120, o.r * 2 + 120, cons($c22(o)));
    }
    for(let k in FROZ) if(CLK - FROZ[k].t > 20) delete FROZ[k];
}

// ------------------------------------------------------------------------------------------------ Annihilator blade
function annihilator(u, s){
    let a = s.ab || (s.ab = {c: 0});
    let aim = null;
    if(u.isPlayer()){ if(u.isShooting) aim = v1.set(u.aimX, u.aimY); }
    else{ let t = nearestTarget(u, ANN.range); if(t != null) aim = v1.set(t.x, t.y); }
    if(aim != null || a.c > ANN.charge * 0.1) a.c = $Math.min(ANN.charge, a.c + $Time.delta);
    if(a.c0 != null && a.c >= ANN.charge * 0.05 && a.c0 < ANN.charge * 0.05) big($Sounds.chargeVela, 1800, u.x, u.y, 0.35, 1.2);
    if(a.c0 != null && a.c >= ANN.charge * 0.8 && a.c0 < ANN.charge * 0.8) big($Sounds.chargeCorvus, 1800, u.x, u.y, 0.6, 1.4);
    a.c0 = a.c;
    if(a.c >= ANN.charge && aim != null){
        let p = loc(u, 0, 5, v2), ang = $Angles.angle(p.x, p.y, aim.x, aim.y);
        PROJ.push({x: p.x, y: p.y, a: ang, d: 0, team: u.team, dm: dmgOf(u), hit: {}, hb: {}, tr: []}); STATS.blade++;
        a.c = 0;
        big("worldsplitter-fire", 2400, p.x, p.y, 1.1, 2); big($Sounds.shootCorvus, 2400, p.x, p.y, 0.7, 1.5);
        $Effect.shake(10, 40, p.x, p.y); $Fx.bigShockwave.at(p.x, p.y);
    }
}
function isWarden(b){ return b.block.name.indexOf("warden") >= 0; }
function updateProj(){
    let srv = server();
    for(let i = PROJ.length - 1; i >= 0; i--){
        let o = PROJ[i], x0 = o.x, y0 = o.y, step = ANN.spd * $Time.delta;
        let x1 = x0 + $Angles.trnsx(o.a, step), y1 = y0 + $Angles.trnsy(o.a, step), stop = false;
        let bx = $Math.min(x0, x1) - 80, by = $Math.min(y0, y1) - 80;
        $Units.nearbyEnemies(o.team, bx, by, $Math.abs(x1 - x0) + 160, $Math.abs(y1 - y0) + 160, cons($c23(o, x0, y0, x1, y1, srv)));
        World.raycastEachWorld(x0, y0, x1, y1, (tx, ty) => {
            let b = $Vars.world.build(tx, ty);
            if(b == null || b.team == o.team) return false;
            if(isWarden(b)){ stop = true; if(srv) b.damage(o.team, ANN.bdmg * 0.25 * o.dm); return true; }
            if(!o.hb[b.id]){ o.hb[b.id] = 1; if(srv) b.damage(o.team, ANN.bdmg * o.dm); $Fx.hitBulletBig.at(b.x, b.y); }
            return false;
        });
        o.tr.push({x: x0, y: y0}); if(o.tr.length > 8) o.tr.shift();
        o.x = x1; o.y = y1; o.d += step;
        if(stop || o.d >= ANN.range || o.x < 0 || o.y < 0 || o.x > $Vars.world.unitWidth() || o.y > $Vars.world.unitHeight()){
            $Fx.titanExplosionLarge.at(o.x, o.y, 0, BLUE); $Fx.bigShockwave.at(o.x, o.y); $Effect.shake(8, 30, o.x, o.y);
            big("heavy-cannon-boom", 2000, o.x, o.y, 0.8, 1.6);
            PROJ.splice(i, 1);
        }
    }
}

// ------------------------------------------------------------------------------------------------ Hurricane: storm + tesla
function storm(u, s){
    // catch enemy shots in the storm, swing them round the eye, then throw them at the hurricane's enemies
    if(nCap < 140) $Groups.bullet.intersect(u.x - STORM_R, u.y - STORM_R, STORM_R * 2, STORM_R * 2, cons($c24(u)));
}
function updateCaptured(){
    for(let id in CAP){
        let c = CAP[id], b = c.b, u = $Groups.unit.getByID(c.h);
        if(b == null || !b.isAdded() || b.id != +id || u == null || u.dead){ delete CAP[id]; nCap--; continue; }
        c.t += $Time.delta;
        let a = $Angles.angle(u.x, u.y, b.x, b.y), d = b.dst(u), r0 = u.hitSize * 0.7 + 40;
        b.vel.set($Angles.trnsx(a + 90, c.sp * 1.1) + $Angles.trnsx(a, (r0 - d) * 0.06), $Angles.trnsy(a + 90, c.sp * 1.1) + $Angles.trnsy(a, (r0 - d) * 0.06));
        b.time = $Math.min(b.time, b.lifetime * 0.4);
        if(c.t < c.life) continue;
        let e = $Units.closestTarget(u.team, b.x, b.y, 650, boolf($f25), boolf($f26));
        if(e == null){ if(c.t > c.life * 3){ b.remove(); delete CAP[id]; nCap--; } continue; }
        b.team = u.team; b.owner = u; b.damage = b.damage * 0.5; b.time = 0;
        let ta = $Angles.angle(b.x, b.y, e.x, e.y);
        b.vel.trns(ta, $Math.max(c.sp, 4) * 1.25);
        $Fx.hitLaserColor.at(b.x, b.y, ta, BLUE);
        delete CAP[id]; nCap--;
    }
}
function tesla(u, s){
    let p = s.tp2 || (s.tp2 = {ph: 0, t: 0, cd: 360, z: 0});
    p.t += $Time.delta;
    if(p.ph == 0){
        if((p.cd -= $Time.delta) > 0) return;
        if($Units.closestTarget(u.team, u.x, u.y, ZAP_R + u.hitSize * 0.5, boolf($f27), boolf($f28)) == null){ p.cd = 30; return; }
        p.ph = 1; p.t = 0; play("vault-door", u.x, u.y, 0.8, 0.8);
    }else if(p.ph == 1 && p.t >= 40){ p.ph = 2; p.t = 0; big("tempest-thunder", 1600, u.x, u.y, 0.7, 1.3); }
    else if(p.ph == 2){
        if((p.z -= $Time.delta) <= 0){
            p.z = 15;
            for(let sd = -1; sd <= 1; sd += 2){
                let c = loc(u, PANEL[0] * sd + 10 * sd, PANEL[1], v3), cx = c.x, cy = c.y, n = 0;
                $Units.nearbyEnemies(u.team, cx - ZAP_R, cy - ZAP_R, ZAP_R * 2, ZAP_R * 2, cons(e => {
                    if(n >= 2 || e.dead || !e.within(cx, cy, ZAP_R)) return;
                    n++; zap(u, cx, cy, e.x, e.y, e);
                }));
                if(n == 0){ let b = $Vars.indexer.findEnemyTile(u.team, cx, cy, ZAP_R, boolf($f29)); if(b != null) zap(u, cx, cy, b.x, b.y, b); }
            }
        }
        if(p.t >= 240){ p.ph = 3; p.t = 0; }
    }else if(p.ph == 3 && p.t >= 40){ p.ph = 0; p.t = 0; p.cd = 540 + $Math.random() * 240; play("vault-door", u.x, u.y, 0.9, 0.7); }
}
function zap(u, x0, y0, x1, y1, e){
    ZAPS.push({x0: x0, y0: y0, x1: x1, y1: y1, t: 0, life: 14, seed: $Math.random() * 1000});
    if(server()){ e.damage(ZAP_DMG * dmgOf(u)); if(e instanceof Unit) e.apply(StatusEffects.shocked, 60); }
    $Fx.hitLaserBlast.at(x1, y1, ICE);
    play("tesla-zap", x1, y1, 0.6 + $Math.random() * 0.2, 0.9);
}
function panelOpen(u){ let s = S[u.id]; if(s == null || s.tp2 == null) return 0; let p = s.tp2; return p.ph == 1 ? $Interp.pow2Out.apply(p.t / 40) : p.ph == 2 ? 1 : p.ph == 3 ? 1 - $Interp.pow2In.apply(p.t / 40) : 0; }

// ------------------------------------------------------------------------------------------------ update
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t5();
});
function ram(u, s){
    let sp = u.vel.len(); if(sp < 1.3 || !server()) return;
    s.ram = s.ram || {};
    let R = u.hitSize * 0.5 + 2, dm = dmgOf(u);
    $Units.nearbyEnemies(u.team, u.x - R - 30, u.y - R - 30, R * 2 + 60, R * 2 + 60, cons($c30(u, R, s, sp, dm)));
    let ax = u.x + $Angles.trnsx(u.vel.angle(), R + sp * 3), ay = u.y + $Angles.trnsy(u.vel.angle(), R + sp * 3), b = $Vars.world.buildWorld(ax, ay);
    if(b != null && b.team != u.team && (s.ram["b" + b.id] || 0) <= CLK){ s.ram["b" + b.id] = CLK + 30; b.damage(u.team, 16 * sp * dm); $Fx.hitBulletColor.at(ax, ay, 0, BLUE); }
}

// ------------------------------------------------------------------------------------------------ drawing
function rect(r, x, y, rot, sx, sy){ $Draw.rect(r, x, y, r.width * r.scl() * (sx == null ? 1 : sx), r.height * r.scl() * (sy == null ? 1 : sy), rot); }
function drawTrail(u, s){
    if(s.tr == null || s.tr.length == 0) return;
    let r = u.type.fullIcon;
    $Draw.z(bodyZ(u) - 0.002);
    for(let i = 0; i < s.tr.length; i++){
        let p = s.tr[i], f = 1 - p.t / 24;
        $Draw.color(BLUE, 0.35 * f); $Draw.mixcol(BLUE, 1);
        rect(r, p.x, p.y, p.r - 90);
    }
    $Draw.mixcol(); $Draw.color();
}
function drawUnit(u, n, s){
    let z = bodyZ(u);
    drawTrail(u, s);
    if(s.tp != null){
        let f = 1 - s.tp.t / 40, r = u.type.fullIcon;
        $Draw.z(z + 0.003); $Draw.mixcol(BLUE, 1); $Draw.color(BLUE, 0.5 * f);
        rect(r, s.tp.x, s.tp.y, s.tp.r - 90, 1 + (1 - f) * 0.3, 1 + (1 - f) * 0.3);
        $Draw.mixcol(); $Lines.stroke(3 * f, BLUE); $Lines.line(s.tp.x, s.tp.y, u.x, u.y);
        $Draw.color();
    }
    if(n == "corsair" && RG["corsair-blade"] != null && RG["corsair-blade"].found()){
        let e = $Interp.smoother.apply(s.sheath || 0), p = loc(u, 0, 1.5 + 14 * e, v1);
        $Draw.z(z - 0.0005); $Draw.color(); rect(RG["corsair-blade"], p.x, p.y, u.rotation - 90);
        if(e > 0.5){ $Draw.z(z + 0.001); $Draw.color(BLUE, 0.25 * e); let q = loc(u, 0, 18 + 6 * e, v2); $Fill.light(q.x, q.y, 8, 7, $Tmp.c1.set(BLUE).mul(1, 1, 1, 0.4 * e), $Tmp.c2.set(BLUE).mul(1, 1, 1, 0)); }
    }
    let R = RACK[n];
    if(R != null && s.rk != null){
        let r = RG["hv-blade-" + n];
        if(r != null && r.found()){
            $Draw.z(z + 0.001);
            for(let sd = 0; sd < 2; sd++){
                let sx = sd == 0 ? 1 : -1;
                for(let i = 0; i < R.n; i++){
                    let ly = R.n == 1 ? 0 : $Mathf.lerp(R.y0, R.y1, i / (R.n - 1)), p = loc(u, R.x * sx, ly, v1);
                    if(i < s.rk[sd]){ $Draw.color(); rect(r, p.x, p.y, u.rotation - 90 - R.cant * sx); }
                    else if(i == s.rk[sd]){
                        let f = s.rt[sd] / R.regrow;
                        $Draw.color(PALE, 0.35 + 0.5 * f); $Draw.mixcol(BLUE, 1 - f);
                        rect(r, p.x, p.y, u.rotation - 90 - R.cant * sx, 1, $Math.max(0.05, f));
                        $Draw.mixcol();
                    }
                }
            }
            $Draw.color();
        }
    }
    if(n == "devastator"){
        let r = RG["devastator-blade"];
        if(r != null && r.found()){
            let ms = s.bp || (s.bp = mountsNamed(u, "-bladeport"));
            for(let i = 0; i < ms.length; i++){
                let m = ms[i], sx = m.weapon.flipSprite ? -1 : 1, f = 1 - $Mathf.clamp(m.reload / m.weapon.reload);
                let p = loc(u, 37.75 * sx, 0, v1);
                $Draw.z(z - 0.0005);
                if(f >= 1){ $Draw.color(); rect(r, p.x, p.y, u.rotation - 90, sx, 1); }
                else{
                    // the blade grows back from its clamps
                    $Draw.color(PALE, 0.3 + 0.5 * f); $Draw.mixcol(BLUE, 1 - f);
                    rect(r, p.x, p.y, u.rotation - 90, sx, $Math.max(0.03, f)); $Draw.mixcol();
                    $Draw.z(z + 0.002); $Lines.stroke(2, BLUE); $Draw.alpha(0.6);
                    let h = r.height * r.scl() * 0.5 * f;
                    let a = loc(u, 37.75 * sx, -h, v2), ax = a.x, ay = a.y, b = loc(u, 37.75 * sx, h, v3);
                    $Lines.line(ax, ay, b.x, b.y);
                }
            }
            $Draw.color();
        }
    }
    if(n == "annihilator"){
        let r = RG["annihilator-blade"], a = s.ab;
        if(r != null && r.found()){
            let c = a == null ? 0 : a.c / ANN.charge, grow = $Mathf.clamp(c * 6), p = loc(u, 0, 5, v1), px = p.x, py = p.y;
            $Draw.z(z + 0.002);
            if(grow >= 1){ $Draw.color(); rect(r, px, py, u.rotation - 90); }
            else{ $Draw.color(PALE, 0.3 + 0.6 * grow); $Draw.mixcol(BLUE, 1 - grow); rect(r, px, py, u.rotation - 90, 1, $Math.max(0.03, grow)); $Draw.mixcol(); }
            if(c > 0.05){
                // the charge: glow along the edge, sparks drawn in, turning rings
                let L = r.height * r.scl() * 0.5;
                $Draw.z(z + 0.0025);
                $Draw.color(BLUE, 0.15 + 0.5 * c); $Draw.mixcol(BLUE, c * 0.7); rect(r, px, py, u.rotation - 90, 1.04, 1.02); $Draw.mixcol();
                for(let k = -2; k <= 2; k++){
                    let q = loc(u, 0, 5 + k * L * 0.35, v2);
                    $Fill.light(q.x, q.y, 10, 10 + 26 * c, $Tmp.c1.set(BLUE).mul(1, 1, 1, 0.5 * c), $Tmp.c2.set(BLUE).mul(1, 1, 1, 0));
                }
                for(let j = 0; j < 10; j++){
                    let ph = ((CLK * (0.8 + c) + j * 23) % 60) / 60, aa = j * 36 + CLK * 0.5, rr = (1 - ph) * (90 + 40 * c);
                    let x = px + $Angles.trnsx(aa, rr), y = py + $Angles.trnsy(aa, rr);
                    $Draw.color(PALE, BLUE, ph); $Draw.alpha(c * ph); $Lines.stroke(2 + 2 * c); $Lines.line(x, y, x + $Angles.trnsx(aa, 10), y + $Angles.trnsy(aa, 10));
                }
                $Lines.stroke(2 + 3 * c, BLUE); $Draw.alpha(0.5 * c);
                $Lines.poly(px, py, 6, L * (0.6 + 0.2 * $Mathf.absin(CLK, 6, 1)), CLK * 2);
                if(c > 0.9){ $Draw.color(PALE, (c - 0.9) * 10); $Lines.stroke(2); for(let k = 0; k < 3; k++){ let q1 = loc(u, $Mathf.range(14), 5 + $Mathf.range(L), v2); $Lines.line(px, py, q1.x, q1.y); } }
            }
            $Draw.color();
        }
    }
    if(n == "hurricane"){
        let f = panelOpen(u), pr = RG["hurricane-panel"], cr = RG["hurricane-coil"];
        if(pr != null && pr.found() && cr != null && cr.found()){
            for(let sd = -1; sd <= 1; sd += 2){
                if(f > 0){
                    let c = loc(u, PANEL[0] * sd + 10 * sd * f, PANEL[1], v1);
                    $Draw.z(z + 0.0008); $Draw.color(); rect(cr, c.x, c.y, u.rotation - 90, 0.5 + 0.5 * f, 0.5 + 0.5 * f);
                    if(f >= 1){ let q = loc(u, PANEL[0] * sd + 10 * sd, PANEL[1] + 9, v2); $Fill.light(q.x, q.y, 10, 22 + $Mathf.absin(CLK, 3, 8), $Tmp.c1.set(ICE).mul(1, 1, 1, 0.7), $Tmp.c2.set(BLUE).mul(1, 1, 1, 0)); }
                }
                let p = loc(u, (PANEL[0] + 24 * f) * sd, PANEL[1] - 4 * f, v1);
                $Draw.z(z + 0.0012); $Draw.color();
                rect(pr, p.x, p.y, u.rotation - 90 + 22 * f * sd, 1 - 0.3 * f, 1);
            }
        }
        drawStorm(u);
    }
}
function drawStorm(u){
    let R = STORM_R, x = u.x, y = u.y;
    // the tornado around the ship: a turning spiral of wind and debris
    $Draw.z($Layer.flyingUnit + 0.5);
    for(let k = 0; k < 4; k++){
        $Lines.stroke(3 - k * 0.5); $Draw.color(PALE, 0.18 - k * 0.03);
        let r0 = u.hitSize * 0.55 + k * 30;
        for(let j = 0; j < 3; j++){ let a0 = -CLK * (3 - k * 0.5) + j * 120 + k * 40; $Lines.arc(x, y, r0, 0.18, a0); }
    }
    for(let j = 0; j < 24; j++){
        let ph = ((CLK * 0.5 + j * 31) % 120) / 120, a = j * 15 - CLK * 2.2 * (1.4 - ph), r = R * (1 - ph * 0.7);
        let px = x + $Angles.trnsx(a, r), py = y + $Angles.trnsy(a, r);
        $Draw.color(CLOUD, 0.5 * (1 - $Math.abs(ph - 0.5) * 2)); $Fill.circle(px, py, 2 + 2 * ph);
    }
    // storm clouds, rain, lightning in the clouds
    $Draw.z($Layer.weather - 1);
    for(let j = 0; j < 14; j++){
        let a = j * (360 / 14) - CLK * 0.25, r = R * (0.72 + 0.12 * $Mathf.sin(CLK * 0.01 + j, 1, 1));
        let px = x + $Angles.trnsx(a, r), py = y + $Angles.trnsy(a, r);
        $Draw.color(CLOUD, 0.28); $Fill.circle(px, py, 46 + 10 * $Mathf.absin(CLK + j * 7, 30, 1));
    }
    $Draw.color(RAIN, 0.4); $Lines.stroke(1);
    for(let j = 0; j < 50; j++){
        let ph = ((CLK * 4 + j * 41) % 60) / 60, a = $Mathf.randomSeed(j * 3, 360), r = R * $Mathf.randomSeed(j * 7, 0.2, 0.95);
        let px = x + $Angles.trnsx(a, r) - ph * 30, py = y + $Angles.trnsy(a, r) + (1 - ph) * 30;
        $Lines.line(px, py, px - 4, py - 9);
    }
    if($Mathf.chance(0.02)){
        let a = $Mathf.random(360), r = R * 0.75;
        $Draw.color(PALE, 0.8); $Lines.stroke(2); let x0 = x + $Angles.trnsx(a, r), y0 = y + $Angles.trnsy(a, r);
        for(let k = 0; k < 4; k++){ let x1 = x0 + $Mathf.range(30), y1 = y0 - 15 - $Mathf.random(15); $Lines.line(x0, y0, x1, y1); x0 = x1; y0 = y1; }
    }
    // shots caught in the storm glow
    $Draw.z($Layer.bullet + 1);
    for(let id in CAP){ let c = CAP[id]; if(c.h != u.id || c.b == null) continue; $Draw.color(BLUE, 0.5); $Fill.circle(c.b.x, c.b.y, 4); }
    $Draw.color();
}
function bolt(x0, y0, x1, y1, w, seed, a){
    let n = 14, d = $Mathf.dst(x0, y0, x1, y1), ang = $Angles.angle(x0, y0, x1, y1), px = x0, py = y0;
    for(let k = 1; k <= n; k++){
        let f = k / n, off = k == n ? 0 : ($Mathf.randomSeedRange(seed + k * 13 + $Math.floor(CLK / 3), d * 0.09));
        let qx = x0 + $Angles.trnsx(ang, d * f) + $Angles.trnsx(ang + 90, off), qy = y0 + $Angles.trnsy(ang, d * f) + $Angles.trnsy(ang + 90, off);
        $Draw.color(BLUE, a * 0.45); $Lines.stroke(w * 2.6); $Lines.line(px, py, qx, qy);
        $Draw.color(ICE, a); $Lines.stroke(w); $Lines.line(px, py, qx, qy);
        $Draw.color($Color.white, a); $Lines.stroke(w * 0.4); $Lines.line(px, py, qx, qy);
        if(k % 4 == 2 && w > 3){ let bx = qx + $Mathf.randomSeedRange(seed + k, 40), by = qy + $Mathf.randomSeedRange(seed + k * 3, 40); $Draw.color(ICE, a * 0.7); $Lines.stroke(w * 0.35); $Lines.line(qx, qy, bx, by); }
        px = qx; py = qy;
    }
}
function drawStuck(){
    for(let i = 0; i < STUCK.length; i++){
        let o = STUCK[i], e = $Groups.unit.getByID(o.id); if(e == null) continue;
        let r = RG["hv-blade-" + o.n], tp = RG["hv-blade-" + o.n + ":tip"], hl = RG["hv-blade-" + o.n + ":hilt"];
        if(r == null || !r.found() || tp == null) continue;
        let dir = e.rotation + o.a, W = r.width * r.scl(), H = r.height * r.scl(), half = e.hitSize * 0.42;
        let ht = H * 0.42, hh = H * 0.45, f = $Math.min(1, o.t / 30);
        $Draw.z((e.isFlying() ? $Layer.flyingUnit : e.type.groundLayer + 0.011) + 0.002); $Draw.color(1, 1, 1, f);
        let tx = e.x + $Angles.trnsx(dir, half + ht * 0.5), ty = e.y + $Angles.trnsy(dir, half + ht * 0.5);
        $Draw.rect(tp, tx, ty, W, ht, dir - 90);
        let hx = e.x - $Angles.trnsx(dir, half + hh * 0.5), hy = e.y - $Angles.trnsy(dir, half + hh * 0.5);
        $Draw.rect(hl, hx, hy, W, hh, dir - 90);
    }
    $Draw.color();
}
function drawFields(){
    for(let i = 0; i < TORN.length; i++){
        let o = TORN[i], f = $Math.min(1, o.t / 30, (o.life - o.t) / 40), R = o.r;
        $Draw.z($Layer.flyingUnit + 0.4);
        for(let k = 0; k < 5; k++){
            let r = R * (0.25 + k * 0.2);
            $Lines.stroke(3 - k * 0.4); $Draw.color(PALE, (0.35 - k * 0.05) * f);
            for(let j = 0; j < 2; j++) $Lines.arc(o.x, o.y + k * 6, r, 0.3, -CLK * (8 - k) + j * 180 + o.seed + k * 50);
        }
        for(let j = 0; j < 18; j++){
            let ph = ((CLK * 0.9 + j * 17) % 60) / 60, a = j * 20 - CLK * 9 * (1.5 - ph), r = R * 1.6 * (1 - ph);
            $Draw.color($Color.valueOf("8a8c96"), 0.6 * f * ph); $Fill.circle(o.x + $Angles.trnsx(a, r), o.y + $Angles.trnsy(a, r) + ph * 20, 1.5 + 2.5 * ph);
        }
        $Draw.z($Layer.groundUnit - 1); $Draw.color($Color.valueOf("8a8c96"), 0.25 * f); $Fill.circle(o.x, o.y, R * 0.9);
    }
    for(let i = 0; i < FIELDS.length; i++){
        let o = FIELDS[i], f = $Math.min(1, o.t / 12, (o.life - o.t) / 30), R = o.r * $Interp.pow3Out.apply($Math.min(1, o.t / 12));
        $Draw.z($Layer.flyingUnit + 0.6);
        $Fill.light(o.x, o.y, 30, R, $Tmp.c1.set(ICE).mul(1, 1, 1, 0.08 * f), $Tmp.c2.set(ICE).mul(1, 1, 1, 0.28 * f));
        $Lines.stroke(2.5, ICE); $Draw.alpha(0.8 * f); $Lines.poly(o.x, o.y, 24, R);
        $Lines.stroke(1.2); $Draw.alpha(0.45 * f);
        for(let k = 0; k < 6; k++) $Lines.poly(o.x + $Angles.trnsx(k * 60 + 30, R * 0.5), o.y + $Angles.trnsy(k * 60 + 30, R * 0.5), 6, R * 0.28, 30);
        for(let k = 0; k < 12; k++){ let a = k * 30 + CLK * 0.3; $Lines.line(o.x + $Angles.trnsx(a, R * 0.85), o.y + $Angles.trnsy(a, R * 0.85), o.x + $Angles.trnsx(a, R), o.y + $Angles.trnsy(a, R)); }
    }
    for(let k in FROZ){
        let e = $Groups.unit.getByID(+k); if(e == null) continue;
        $Draw.z((e.isFlying() ? $Layer.flyingUnit : e.type.groundLayer + 0.011) + 0.003);
        $Draw.color(ICE, 0.3); $Fill.circle(e.x, e.y, e.hitSize * 0.62);
        $Lines.stroke(1.5, PALE); $Draw.alpha(0.6); $Lines.poly(e.x, e.y, 6, e.hitSize * 0.62, 30);
    }
    for(let i = 0; i < PROJ.length; i++){
        let o = PROJ[i], r = RG["annihilator-blade"]; if(r == null || !r.found()) continue;
        $Draw.z($Layer.flyingUnit + 1);
        for(let k = 0; k < o.tr.length; k++){ let p = o.tr[k], f = (k + 1) / (o.tr.length + 1); $Draw.color(BLUE, 0.3 * f); $Draw.mixcol(BLUE, 1); rect(r, p.x, p.y, o.a - 90); }
        $Draw.mixcol(); $Draw.color();
        $Fill.light(o.x, o.y, 16, 70, $Tmp.c1.set(BLUE).mul(1, 1, 1, 0.7), $Tmp.c2.set(BLUE).mul(1, 1, 1, 0));
        rect(r, o.x, o.y, o.a - 90);
    }
    $Draw.z($Layer.flyingUnit + 1.5);
    for(let i = 0; i < ZAPS.length; i++){ let z = ZAPS[i], f = 1 - z.t / z.life; bolt(z.x0, z.y0, z.x1, z.y1, 7 * f + 1, z.seed, f); }
    $Draw.color();
}
Events.run(Trigger.draw, () => {
    if($Vars.headless) return;
    $t6();
});

module.exports = {S: () => S, G: () => G, TORN: () => TORN, FIELDS: () => FIELDS, PROJ: () => PROJ, STUCK: () => STUCK, CAP: () => CAP,
    ZAPS: () => ZAPS, FROZ: () => FROZ, tierOf: tierOf, DASH: DASH, TELE: TELE, RACK: RACK, ANN: ANN, T: T,
    startDash: (u, dir) => { let n = ids[u.type.id], c = DASH[n]; if(c != null) startDash(u, st(u), c, dir); },
    teleport: (u, ang, dist) => { let n = ids[u.type.id], c = TELE[n]; return c != null ? teleport(u, st(u), c, ang, dist == null ? c.dist : dist) : false; },
    charge: (u, v) => { st(u).ab = {c: v}; }, stats: () => STATS, press: () => { MB = true; }, openPanels: u => { st(u).tp2 = {ph: 1, t: 0, cd: 0, z: 0}; }};
function $t1(n, x, y, p, v){ try{ $b1(n, x, y, p, v); }catch(e){} }
function $b1(n, x, y, p, v){ let s = typeof n == "string" ? kit.sound(n) : n; if(s != null) s.at(x, y, p, v); }
function $t2(n, reach, x, y, p, v){ try{ $b2(n, reach, x, y, p, v); }catch(e){} }
function $b2(n, reach, x, y, p, v){ kit.big(n, reach).at(x, y, p, v); }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] hoverline button: " + e); } }
function $b3(){
        if($Vars.mobile) $Vars.ui.hudGroup.fill(cons($f31));
    }
function $t4(){ try{ return $b4(); }catch(e){ return false; } }
function $b4(){ return !$Vars.mobile && $Core.input.keyTap(Packages.mindustry.input.Binding.boost) && !$Core.scene.hasField(); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] hoverline: " + e); } }
function $b5(){
        CLK += $Time.delta;
        let srv = server();
        vis.ofTypes(UT, $c32(srv));
        updateStuck(); updateFields(); updateProj(); updateCaptured();
        for(let i = ZAPS.length - 1; i >= 0; i--) if((ZAPS[i].t += $Time.delta) > ZAPS[i].life) ZAPS.splice(i, 1);
        if($Math.random() < 0.01) for(let k in S) if($Groups.unit.getByID(+k) == null) delete S[k];
        if($Math.random() < 0.01) for(let k in G) if($Groups.unit.getByID(+k) == null) delete G[k];
    }
function $t6(){ try{ $b6(); }catch(e){ $Draw.reset(); $Log.err("[Synapse] hoverline draw: " + e); } }
function $b6(){
        let cam = $Core.camera, cx = cam.position.x, cy = cam.position.y, hw = cam.width / 2 + 400, hh = cam.height / 2 + 400, nearH = null, nd = 1e12;
        vis.ofTypes(UT, u => {
            let n = ids[u.type.id]; if(n == null || u.dead) return;
            if(n == "hurricane"){ let d = u.dst2(cx, cy); if(d < nd){ nd = d; nearH = u; } }
            if($Math.abs(u.x - cx) > hw + u.hitSize || $Math.abs(u.y - cy) > hh + u.hitSize) return;
            let s = S[u.id]; if(s == null) return;
            drawUnit(u, n, s);
        });
        drawStuck(); drawFields();
        $Draw.reset();
        // the nearest Hurricane's storm is heard
        if(nearH != null){ if(windLoop == null) windLoop = new Packages.mindustry.audio.SoundLoop($Sounds.rain, 1.0); /* v14.98: rain - the vanilla wind loops are not wind */ windLoop.update(nearH.x, nearH.y, true, 1); }
        else if(windLoop != null){ windLoop.update(cx, cy, false, 1); }
    }
function $f7(e){ return (!e.dead); }
function $f8(b){ return (true); }
function $f9(){ return (UnitEntity.create()); }
function $f10(n){ let t = $Vars.content.unit(P + n); if(t != null){ T[n] = t; ids[t.id] = n; } }
function $f11(u){ return (grenadeAI()); }
function $f12(){ return (grenadeAI()); }
function $f13(u){ return (strikerAI()); }
function $f14(){ return (strikerAI()); }
function $f15(n){
        let t = T[n]; if(t == null) return;
        t.weapons.each(cons($c33(n)));
    }
function $f16(n){
        let r = $Core.atlas.find(P + n); RG[n] = r;
        if(r.found() && n.indexOf("hv-blade") == 0){
            let h = r.height;
            RG[n + ":tip"] = new TextureRegion(r, 0, 0, r.width, $Math.round(h * 0.42));
            RG[n + ":hilt"] = new TextureRegion(r, 0, $Math.round(h * 0.55), r.width, h - $Math.round(h * 0.55));
        }
    }
function $c17(d, tx, ty, R, c, dm, u){ return e => {
            if(e.dead || d.hit[e.id] || e.isFlying() || !e.within(tx, ty, R + e.hitSize * 0.5)) return;
            d.hit[e.id] = 1;
            e.damage(c.dmg * dm);
            let push = $Mathf.clamp(c.kb * u.mass() / (e.mass() + u.mass()), 0.3, c.kb);
            e.vel.add($Angles.trnsx(d.dir, push), $Angles.trnsy(d.dir, push));
            $Fx.hitBulletBig.at(e.x, e.y, d.dir, BLUE); $Fx.spawnShockwave.at(e.x, e.y, e.hitSize);
            play("grapple-bite", e.x, e.y, 1.2, 0.8);
        }; }
function $f18(o){ return (!o.dead); }
function $f19(o){ return (!o.dead); }
function $f20(b){ return (true); }
function $c21(o, R, f0, srv){ return e => {
            if(e.dead) return;
            let d = e.dst(o.x, o.y); if(d > R) return;
            let f = (1 - d / R) * f0, mf = $Mathf.clamp(40 / $Math.sqrt($Math.max(1, e.mass())), 0.08, 1) * (isBoss(e) ? 0.2 : 1);
            let a = $Angles.angle(e.x, e.y, o.x, o.y), pull = 0.42 * f * mf * $Time.delta;
            e.vel.add($Angles.trnsx(a, pull) + $Angles.trnsx(a - 90, pull * 0.7), $Angles.trnsy(a, pull) + $Angles.trnsy(a - 90, pull * 0.7));
            if(srv && d < o.r) e.damage(200 / 60 * $Time.delta * o.dm);
        }; }
function $c22(o){ return e => {
            if(e.dead || !e.within(o.x, o.y, o.r + e.hitSize * 0.3)) return;
            if(tierOf(e.type) >= o.tier || isBoss(e)) return;
            if(STASIS != null) e.apply(STASIS, 12);
            e.vel.setZero();
            let f = FROZ[e.id]; if(f == null) f = FROZ[e.id] = {r: e.rotation, t: 0};
            f.t = CLK; e.rotation = f.r;
        }; }
function $c23(o, x0, y0, x1, y1, srv){ return e => {
            if(e.dead || o.hit[e.id]) return;
            if(Intersector.distanceSegmentPoint(x0, y0, x1, y1, e.x, e.y) > e.hitSize * 0.5 + 16) return;
            o.hit[e.id] = 1;
            if(srv) e.damage(ANN.dmg * o.dm);
            $Fx.hitBulletBig.at(e.x, e.y, o.a, BLUE); $Fx.spawnShockwave.at(e.x, e.y, e.hitSize); $Effect.shake(4, 10, e.x, e.y);
        }; }
function $c24(u){ return b => {
        if(b.team == u.team || CAP[b.id] != null || nCap >= 140) return;
        let sp = b.vel.len(); if(sp < 0.6 || !b.type.hittable && b.type.speed < 0.6) return;
        if(!b.within(u.x, u.y, STORM_R)) return;
        CAP[b.id] = {h: u.id, t: 0, sp: $Math.min(sp, 9), life: 40 + $Math.random() * 50, b: b}; nCap++;
    }; }
function $f25(o){ return (!o.dead); }
function $f26(x){ return (true); }
function $f27(o){ return (!o.dead); }
function $f28(b){ return (true); }
function $f29(x){ return (true); }
function $c30(u, R, s, sp, dm){ return e => {
        if(e.dead || e.isFlying() || !e.within(u, R + e.hitSize * 0.5)) return;
        if((s.ram[e.id] || 0) > CLK) return;
        s.ram[e.id] = CLK + 30;
        e.damage(12 * sp * dm);
        let a = u.angleTo(e), push = $Mathf.clamp(2.5 * u.mass() / (e.mass() + u.mass()), 0.2, 2.5);
        e.vel.add($Angles.trnsx(a, push), $Angles.trnsy(a, push)); u.vel.scl(0.5);
        $Fx.hitBulletColor.at(e.x, e.y, a, BLUE); play("grapple-bite", e.x, e.y, 1.5, 0.5);
    }; }
function $f31(t){
            t.bottom().right();
            t.button("Dash", Styles.defaultt, run($f34)).size(120, 56).padBottom(200).padRight(8);
            t.visibility = boolp($f35);
        }
function $c32(srv){ return u => {
            let n = ids[u.type.id]; if(n == null || u.dead) return;
            let s = st(u);
            if(s.dcd > 0) s.dcd -= $Time.delta;
            let c = DASH[n];
            if(c != null){
                if(s.dash != null) dashStep(u, s);
                else if(s.dcd <= 0){
                    if(isPlayer(u)){ if(playerWants(u)) startDash(u, s, c, playerDir(u)); }
                    else if(srv) aiDash(u, s, n, c);
                }
            }
            let tc = TELE[n];
            if(tc != null && s.dcd <= 0){
                if(isPlayer(u)){ if(playerWants(u)) teleport(u, s, tc, playerDir(u), tc.dist); }
                else if(srv) aiTeleport(u, s, tc);
            }
            if(s.tp != null && (s.tp.t += $Time.delta) > 40) s.tp = null;
            if(s.tr != null) for(let i = s.tr.length - 1; i >= 0; i--) if((s.tr[i].t += $Time.delta) > 24) s.tr.splice(i, 1);
            if(n == "skiff") ram(u, s);
            else if(n == "corsair"){
                if((s.sc = (s.sc || 0) - $Time.delta) <= 0){ s.sc = 15; s.sheathW = nearestTarget(u, 180) != null ? 1 : 0; }
                let want = s.dash != null ? 1 : (s.sheathW || 0), o = s.sheath || 0;
                s.sheath = $Mathf.approachDelta(o, want, 0.08);
                if(o < 0.5 && s.sheath >= 0.5){ $Fx.sparkShoot.at(loc(u, 0, 22, v1).x, v1.y, u.rotation, PALE); play("javelin-grind", u.x, u.y, 1.8, 0.4); }
            }
            if(RACK[n] != null) racks(u, s, n);
            if(n == "reaver" || n == "ravager") ripple(u, s);
            if(n == "scourge") scourge(u, s);
            if(n == "annihilator") annihilator(u, s);
            if(n == "hurricane"){ storm(u, s); tesla(u, s); }
        }; }
function $c33(n){ return w => { if(String(w.name).endsWith("-launcher")) kit.onHit(w.bullet, $c36(n)); }; }
function $f34(){ MB = true; }
function $f35(){ let u = $Vars.player.unit(); return u != null && !u.dead && ids[u.type.id] != null && (DASH[ids[u.type.id]] != null || TELE[ids[u.type.id]] != null); }
function $c36(n){ return (b, e) => stick(b, e, n); }
})();
