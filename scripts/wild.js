// v8.2: wildlife. Natural creatures of the Wild team (id 21) roam the map.
//   Passive (Mossback, Driftwing, Tidecrab) graze around a home spot and flee when hurt.
//   Aggressive (Thornmaw packs, Stingfly swarms, Brinejaw, and the rare Gravehorn) wander until anything else comes
//   within their territory, then hunt it, giving up if it leads them too far from home.
// Killed creatures drop loot straight into the nearest core of the team that killed them.
// Spawning: every 20 s, if the map holds fewer creatures than its size allows, a group appears at least 40 tiles from
// every core, on a floor it can live on (water for the sea creatures). The Gravehorn only appears after 15 minutes of
// play, one at a time. Settings: "Wildlife" (synapse-wildlife), on by default.
// Also here: Hemocrystal as Duo and Ripple ammo (shots that make targets bleed).
const $Color = Color, $Log = Log, $Angles = Angles, $Mathf = Mathf, $Time = Time, $Tmp = Tmp, $Math = Math, $Vars = Vars, $EventType = EventType, $Fx = Fx;
const WILD_ID = 21;
let WILD = Team.get(WILD_ID);
try{ WILD.setPalette($Color.valueOf("8fae5a")); }catch(e){}
const DEF = {   // name: [kind, aggressive, group size, weight, aggro tiles, loot]
    mossback:  ["ground", false, [1, 3], 24, 0, [["spore-pod", 30]]],
    driftwing: ["air", false, [1, 2], 14, 0, [["silicon", 15]]],
    tidecrab:  ["sea", false, [1, 3], 14, 0, [["titanium", 25]]],
    thornmaw:  ["ground", true, [3, 3], 16, 20, [["synapse-hemocrystal", 8]]],
    stingfly:  ["air", true, [5, 8], 14, 18, [["synapse-hemocrystal", 2]]],     // v23.5: lives in nests (nests.js)
    dunefang:  ["ground", true, [1, 1], 14, 24, [["synapse-hemocrystal", 6], ["sand", 20]]],      // v23.5: sand snake, lives in burrows (nests.js)
    brinejaw:  ["sea", true, [1, 1], 8, 24, [["synapse-hemocrystal", 25]]],
    gravehorn: ["ground", true, [1, 1], 0, 26, [["synapse-hemocrystal", 120], ["thorium", 60]]]
};
let types = {}, byType = new ObjectMap(), lastHit = {}, timer = 0;

function isWild(u){ return u != null && u.team == WILD; }
function info(u){ return byType.get(u.type); }
function okFloor(kind, t, deep){
    if(t == null || t.solid()) return false;
    let f = t.floor();
    if(kind == "sea") return f.isLiquid && (!deep || f.isDeep());
    if(kind == "ground") return !f.isLiquid && !f.isDeep() && !f.solid;
    return true;
}

function makeAI(){
    let ai = extend(AIController, {
        updateMovement(){
            try{ wildMove(this); }catch(e){ $Log.err("[Synapse] wild ai: " + e); }
        }
    });
    ai.w = null;
    return ai;
}

function wildMove(ai){
    let u = ai.unit, d = info(u);
    if(d == null) return;
    if(u.type == types.dunefang){ require("nests").snakeMove(ai); return; }
    let s = ai.w;
    if(s == null) s = ai.w = {hx: u.x, hy: u.y, tx: u.x, ty: u.y, next: 0, hp: u.health, flee: 0, fx: 0, fy: 0, prey: null, look: 0};
    if(u.type == types.stingfly){       // v23.5: a fly stays with its nest and goes for whoever touched it
        let m = require("nests").home(u); if(m.nest != null && m.nest.isAdded() && !m.nest.dead){ s.hx = m.nest.x; s.hy = m.nest.y; }
        if(m.prey != null){ s.prey = m.prey; s.look = m.look; m.prey = null; }
    }
    // hurt? passive creatures bolt away from whatever is near
    if(u.health < s.hp - 0.5 && !d[1]){
        let e = Units.closestEnemy(u.team, u.x, u.y, 30 * 8, boolf($f7));
        let a = e != null ? $Angles.angle(e.x, e.y, u.x, u.y) : $Mathf.random(360);
        s.flee = 150; s.fx = u.x + $Angles.trnsx(a, 18 * 8); s.fy = u.y + $Angles.trnsy(a, 18 * 8);
    }
    s.hp = u.health;
    if(s.flee > 0){
        s.flee -= $Time.delta;
        $Tmp.v1.set(s.fx, s.fy);
        ai.moveTo($Tmp.v1, 4);
        u.lookAt(s.fx, s.fy);
        return;
    }
    // predators: look for prey inside their territory
    if(d[1]){
        if((s.look -= $Time.delta) <= 0){
            s.look = 30;
            let r = d[4] * 8;
            s.prey = Units.closestTarget(u.team, u.x, u.y, r, boolf($c8(u)), boolf($f9));
            if(s.prey != null && $Mathf.dst(s.prey.x, s.prey.y, s.hx, s.hy) > r * 1.6) s.prey = null;   // too far from home: let it go
        }
        let p = s.prey;
        if(p != null && (p.dead === true || (p.isValid && !p.isValid()))) p = s.prey = null;
        if(p != null){
            ai.target = p;
            ai.moveTo(p, $Math.max(4, u.type.range * 0.7));
            u.lookAt(p);
            return;
        }
    }
    // wander around home
    if($Time.time >= s.next || $Mathf.dst(u.x, u.y, s.tx, s.ty) < 10){
        s.next = $Time.time + $Mathf.random(200, 520);
        for(let k = 0; k < 8; k++){
            let a = $Mathf.random(360), r = $Mathf.random(2, 11) * 8, x = s.hx + $Angles.trnsx(a, r), y = s.hy + $Angles.trnsy(a, r);
            if(okFloor(d[0], $Vars.world.tileWorld(x, y), false)){ s.tx = x; s.ty = y; break; }
        }
    }
    $Tmp.v1.set(s.tx, s.ty);
    if($Mathf.dst(u.x, u.y, s.tx, s.ty) > 12){ ai.moveTo($Tmp.v1, 8); u.lookAt(s.tx, s.ty); }
}

Events.on($EventType.ContentInitEvent, () => {
    $t1();
});

// who hit a creature last gets its loot
require("kit").onDamageF("wild", {unitTeam: WILD.id}, e => {
    return $t2(e);
});
Events.on($EventType.UnitDestroyEvent, e => {
    return $t3(e);
});
Events.on($EventType.WorldLoadEvent, () => { lastHit = {}; timer = 1080; });

// v15.06: the engine kills every unit of an AI-only team on a captured campaign sector (UnitComp.update), so wildlife
// spawned there died at once. No wildlife on captured sectors.
function capturedSector(){ return $t4(); }
// v23.9 (user): never more creatures on the map than this, whatever they come from; snakes have their own, lower limit
const limit = () => $Mathf.clamp($Math.round($Vars.world.width() * $Vars.world.height() / 4500), 6, 32), SNAKES = 6;
function count(){ let n = 0; for(let k in types) n += WILD.data().countType(types[k]); return n; }
const room = type => count() < limit() && (type != types.dunefang || WILD.data().countType(type) < SNAKES);
/** older saves can hold far more: the surplus goes, those furthest from the camera first */
function thin(){
    let all = [], snakes = 0; WILD.data().units.each(cons($c10(all)));
    let c = $Vars.headless ? null : Core.camera.position; if(c != null) all.sort($c11(c));
    let keep = 0, gone = 0, most = limit();
    all.forEach(u => { let s = u.type == types.dunefang; if(keep >= most || s && snakes >= SNAKES){ $Fx.smokeCloud.at(u.x, u.y); u.remove(); gone++; } else { keep++; if(s) snakes++; } });
    return gone;
}
function spawnGroup(){
    if(capturedSector()) return;
    let w = $Vars.world.width(), h = $Vars.world.height();
    if(count() >= limit()) return;
    // choose what appears
    // v23.5: only peaceful animals in the beginner sectors, a Thornmaw pack ate the small enemy base before the player got there
    let pool = [], total = 0, begin = $Vars.state.rules.tags.containsKey("synapse-john");
    for(let n in DEF){
        let wgt = DEF[n][3];
        if(n == "gravehorn") wgt = $Vars.state.tick > 15 * 3600 && WILD.data().countType(types.gravehorn) == 0 ? 4 : 0;
        if(DEF[n][1] && begin) wgt = 0;
        if(wgt > 0 && types[n] != null){ pool.push([n, wgt]); total += wgt; }
    }
    let roll = $Math.random() * total, pick = null;
    for(let i = 0; i < pool.length; i++){ roll -= pool[i][1]; if(roll <= 0){ pick = pool[i][0]; break; } }
    if(pick == null) return;
    let d = DEF[pick], type = types[pick];
    let nests = require("nests"), away = $f12;
    if(pick == "stingfly" || pick == "dunefang"){ nests.settle(pick == "stingfly" ? nests.nest : nests.hole, away); return; }       // v23.5: they spawn from their nests
    for(let k = 0; k < (pick == "gravehorn" ? 300 : 40); k++){
        let tx = $Mathf.random(2, w - 3) | 0, ty = $Mathf.random(2, h - 3) | 0, t = $Vars.world.tile(tx, ty);
        if(!okFloor(d[0], t, pick == "brinejaw")) continue;
        if(pick == "gravehorn" && !nests.grassy(t)) continue;       // v23.5 (user): only on grass
        let far = true;
        $Vars.state.teams.present.each(cons(td => { td.cores.each(cons(c => { if($Mathf.dst(c.tileX(), c.tileY(), tx, ty) < 40) far = false; })); }));
        if(!far) continue;
        let n = $Mathf.random(d[2][0], d[2][1]) | 0;
        for(let i = 0; i < n && count() < limit(); i++){
            let x = t.worldx() + $Mathf.range(16), y = t.worldy() + $Mathf.range(16);
            if(d[0] != "air" && !okFloor(d[0], $Vars.world.tileWorld(x, y), false)){ x = t.worldx(); y = t.worldy(); }
            let u = type.spawn(WILD, x, y);
            u.rotation = $Mathf.random(360);
        }
        (d[0] == "sea" ? $Fx.bubble : $Fx.smokeCloud).at(t.worldx(), t.worldy());
        return;
    }
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client() || $Vars.state.isEditor()) return;
    if((timer += $Time.delta) < 1200) return;
    timer = 0;
    $t5();
    $t6();
});

module.exports = {limit: limit, count: count, room: room, thin: thin, SNAKES: SNAKES, spawnGroup: spawnGroup, capturedSector: capturedSector, team: WILD, isWild: isWild};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] wild init: " + e); } }
function $b1(){
        for(let n in DEF){
            let t = $Vars.content.unit("synapse-wild-" + n);
            if(t == null) continue;
            types[n] = t; byType.put(t, DEF[n]);
            t.controller = func($f13);
            t.aiController = prov($f14);
        }
        // Hemocrystal ammo for the Duo and Ripple: graphite's shot recoloured, and it makes targets bleed
        let hemo = $Vars.content.item("synapse-hemocrystal"), bleed = $Vars.content.statusEffect("synapse-bleeding");
        if(hemo != null){
            let mk = $c15(bleed, hemo);
            mk(Blocks.duo, 1.1); mk(Blocks.ripple, 1.15);
        }
    }
function $t2(e){ try{ return $b2(e); }catch(err){} }
function $b2(e){
        let u = e.unit;
        if(!isWild(u) || e.bullet == null) return;
        lastHit[u.id] = e.bullet.team.id;
    }
function $t3(e){ try{ return $b3(e); }catch(err){ $Log.err("[Synapse] wild loot: " + err); } }
function $b3(e){
        let u = e.unit, d = isWild(u) ? info(u) : null;
        if(d == null || $Vars.net.client()) return;
        let tid = lastHit[u.id]; delete lastHit[u.id];
        if(tid == null) return;
        let team = Team.get(tid), core = team.core() == null ? null : Geometry.findClosest(u.x, u.y, team.cores());
        if(core == null) return;
        d[5].forEach($c16(core, u));
    }
function $t4(){ try{ return $b4(); }catch(e){ return false; } }
function $b4(){ return $Vars.state.isCampaign() && $Vars.state.getSector() != null && $Vars.state.getSector().isCaptured(); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] wild limit: " + e); } }
function $b5(){ if(!$Vars.state.rules.tags.containsKey("synapse-calm") && !$Vars.state.rules.tags.containsKey("synapse-arena")) thin(); }
function $t6(){ try{ $b6(); }catch(e){ $Log.err("[Synapse] wild spawn: " + e); } }
function $b6(){ if(Core.settings.getBool("synapse-wildlife", true) && !$Vars.state.rules.tags.containsKey("synapse-calm") && !$Vars.state.rules.tags.containsKey("synapse-arena")) spawnGroup(); }
function $f7(o){ return (true); }
function $c8(u){ return o => o.team != WILD && !o.dead && (u.type.targetAir || !o.isFlying()); }
function $f9(b){ return (b.team != WILD); }
function $c10(all){ return u => { if(byType.get(u.type) != null && !u.dead) all.push(u); }; }
function $c11(c){ return (a, b) => a.dst2(c) - b.dst2(c); }
function $f12(x, y){ let ok = true; $Vars.state.teams.present.each(cons(td => { td.cores.each(cons(c => { if($Mathf.dst(c.tileX(), c.tileY(), x, y) < 40) ok = false; })); })); return ok; }
function $f13(u){ return (makeAI()); }
function $f14(){ return (makeAI()); }
function $c15(bleed, hemo){ return (turret, mul) => {
                let src = turret.ammoTypes.get(Items.graphite); if(src == null) return;
                let b = src.copy();
                b.damage *= mul; b.splashDamage *= mul; b.status = bleed; b.statusDuration = 240;
                b.backColor = b.trailColor = b.hitColor = $Color.valueOf("bc2634"); b.frontColor = $Color.valueOf("ffa8a8");
                turret.ammoTypes.put(hemo, b);
            }; }
function $c16(core, u){ return l => {
            let it = $Vars.content.item(l[0]); if(it == null) return;
            let n = $Math.min(l[1], core.storageCapacity - core.items.get(it));
            if(n <= 0) return;
            core.items.add(it, n);
            $Fx.itemTransfer.at(u.x, u.y, 4, it.color, core);
        }; }
