// v14.40+: script side of the line weapons (tools/gen_v154.py swaps them into T8-T10 + Ascendants and writes
// scripts/lineweapons-data.js: unit -> {w: mount name, kind}). Pure-json kinds (breach, prism, lance, depth) need nothing
// here. Scripted kinds:
//   brood    a small unit killed by a brood sac hatches a Crawler for the shooter's team (max 24 hatched alive per team)
//   lattice  a lattice shell leaves a hex barrier for 4 s where it lands: enemy bullets that enter it are absorbed
//   siphon   a hit drains the target's shield and gives it to the nearest friendly unit
//   siege    the gun cannot fire while its unit moves; each hit deals up to +100% more after 10 s standing still
//   skip     a hit sends the shell on to the next enemy (up to 3 skips, 80% damage each)
//   wash     the rotor downdraft also puts out fires on friendly blocks under the unit
//   spore    the pod leaves a 6 s spore cloud: enemies in it take corrosion damage that grows the longer they stay
//   ricochet after its first hit the slug fires a second one at the next enemy (once)
//   focus    the mirror marks an area for 5 s: enemies in it are Focused (take 33% more damage)
//   shatter  on a frozen target: breaks the ice for 2% of its max health (up to 30x the round's damage)
//   triage   every 3 s a pulse heals allies around the unit, most to the most hurt
//   salvage  enemy units dying near the unit are salvaged into Warscrap for its team's core
const $Vars = Vars, $EventType = EventType, $Color = Color, $Math = Math, $Trigger = Trigger, $Time = Time, $Draw = Draw, $Mathf = Mathf, $Lines = Lines, $Units = Units, $Fx = Fx, $StatusEffects = StatusEffects;
(function(){
let errs = 0;
const safe = (tag, fn) => $c5(fn, tag);
let data = {};
try{ data = require("lineweapons-data"); }catch(e){}
const kit = require("kit");
let cull = null; try{ cull = require("cull"); }catch(e){}
let byKind = {}, types = {}, ready = false;     // kind -> ObjectSet<BulletType> / ObjectSet<UnitType>

// a json bullet re-made as a JS subclass (copying every instance field except the content id), so a kind can hook
// removed() / hit() without scanning bullets; every weapon that shared the old bullet gets the new one
// (the subclass instances are made at script load - defining adapter classes during ContentInit, which runs on the
// asset thread, fails with NoClassDefFoundError - and taken from a pool per kind)
let pools = {};
function rewire(t, old, kind){
    let pool = pools[kind];
    if(pool == null || pool.length == 0) return old;
    let nb = pool.pop();
    let c = old.getClass();
    while(c != null && c != java.lang.Object){
        let fs = c.getDeclaredFields();
        for(let i = 0; i < fs.length; i++){
            let f = fs[i], m = f.getModifiers();
            if(java.lang.reflect.Modifier.isStatic(m) || java.lang.reflect.Modifier.isFinal(m) || f.getName() == "id") continue;
            $t2(f, nb, old);
        }
        c = c.getSuperclass();
    }
    for(let i = 0; i < t.weapons.size; i++) if(t.weapons.get(i).bullet == old) t.weapons.get(i).bullet = nb;
    return nb;
}
const HOOKS = {};

Events.on(ContentInitEvent, () => {
    for(let n in data){
        let t = $Vars.content.unit("synapse-" + n), d = data[n];
        if(t == null) continue;
        (types[d.kind] = types[d.kind] || new ObjectSet()).add(t);
        for(let i = 0; i < t.weapons.size; i++){
            let w = t.weapons.get(i);
            if(w.name != "synapse-" + d.w && w.name != d.w) continue;
            let bt = w.bullet;
            if(has(d.kind, bt)) continue;                 // the mirrored copy shares the (already rewired) bullet
            if(HOOKS[d.kind] != null) bt = rewire(t, bt, d.kind);
            (byKind[d.kind] = byKind[d.kind] || new ObjectSet()).add(bt);
        }
    }
    ready = true;
});
const has = (kind, bt) => byKind[kind] != null && byKind[kind].contains(bt);

// ------------------------------------------------------------------ brood
const BROOD_MAX = 24;
let hatched = {};
Events.on($EventType.UnitBulletDestroyEvent, e => {
    return $t3(e);
});

// ------------------------------------------------------------------ lattice
const LAT_TIME = 240, LAT_MAX = 60;
const latCol = $Color.valueOf("98ffa9");
let lats = [];
HOOKS.latticeClass = BasicBulletType;
HOOKS.lattice = () => ({ removed(b){ this.super$removed(b); if(!$Vars.net.client()) addLattice(b.team, b.x, b.y, $Math.max(24, this.width * 3.2)); } });
for(let k in HOOKS){
    let cls = HOOKS[k + "Class"], n = 0;
    if(cls == null) continue;
    for(let u in data) if(data[u].kind == k) n++;
    pools[k] = [];
    for(let i = 0; i < n; i++) pools[k].push(extend(cls, HOOKS[k]()));
}
function addLattice(team, x, y, r){
    if(lats.length >= LAT_MAX) lats.shift();
    lats.push({team: team, x: x, y: y, r: r, t: LAT_TIME});
}
Events.run($Trigger.update, safe("update1", () => {
    if(!ready || $Vars.state.isPaused()) return;
    if(lats.length == 0) return;
    for(let i = lats.length - 1; i >= 0; i--){
        let z = lats[i];
        z.t -= $Time.delta;
        if(z.t <= 0){ lats.splice(i, 1); continue; }
        if($Vars.net.client()) continue;
        Groups.bullet.intersect(z.x - z.r, z.y - z.r, z.r * 2, z.r * 2, cons($c6(z)));
    }
}));
Events.run($Trigger.draw, safe("draw2", () => {
    if(lats.length == 0) return;
    $Draw.z(Layer.shields - 1);
    for(let i = 0; i < lats.length; i++){
        let z = lats[i], f = $Mathf.clamp(z.t / 40) * $Mathf.clamp((LAT_TIME - z.t) / 10);
        $Draw.color(latCol, 0.12 * f);
        Fill.poly(z.x, z.y, 6, z.r);
        $Draw.color(latCol, 0.7 * f);
        $Lines.stroke(1.6);
        $Lines.poly(z.x, z.y, 6, z.r);
        $Lines.poly(z.x, z.y, 6, z.r * 0.55);
    }
    $Draw.reset();
}));
Events.on($EventType.WorldLoadEvent, () => { lats = []; hatched = {}; });


// ------------------------------------------------------------------ zones (spore clouds, focus marks)
HOOKS.sporeClass = BasicBulletType;
HOOKS.spore = () => ({ removed(b){ this.super$removed(b); if(!$Vars.net.client()) zones.push({k: 0, team: b.team, x: b.x, y: b.y, r: $Math.max(28, this.width * 4), t: 360, d: $Math.max(1, this.damage), stay: {}}); } });
HOOKS.focusClass = BasicBulletType;
HOOKS.focus = () => ({ removed(b){ this.super$removed(b); if(!$Vars.net.client()) zones.push({k: 1, team: b.team, x: b.x, y: b.y, r: $Math.max(30, this.width * 4.5), t: 300}); } });
["spore", "focus"].forEach(k => {
    let n = 0; for(let u in data) if(data[u].kind == k) n++;
    pools[k] = []; for(let i = 0; i < n; i++) pools[k].push(extend(HOOKS[k + "Class"], HOOKS[k]()));
});
const focused = new StatusEffect("focused");
focused.color = $Color.valueOf("ffd37f"); focused.healthMultiplier = 0.75; focused.permanent = false;
let zones = [], zt = 0;
const sporeCol = $Color.valueOf("9aa860"), focusCol = $Color.valueOf("ffd37f");
Events.run($Trigger.update, safe("update3", () => {
    if(zones.length == 0 || $Vars.state.isPaused()) return;
    zt += $Time.delta;
    let tick = zt >= 20; if(tick) zt = 0;
    for(let i = zones.length - 1; i >= 0; i--){
        let z = zones[i];
        z.t -= $Time.delta;
        if(z.t <= 0){ zones.splice(i, 1); continue; }
        if(!tick || $Vars.net.client()) continue;
        $Units.nearbyEnemies(z.team, z.x - z.r, z.y - z.r, z.r * 2, z.r * 2, $c7(z));
    }
}));
Events.run($Trigger.draw, safe("draw4", () => {
    if(zones.length == 0) return;
    $Draw.z(Layer.flyingUnit + 1);
    for(let i = 0; i < zones.length; i++){
        let z = zones[i], f = $Mathf.clamp(z.t / 40);
        if(z.k == 0){
            $Draw.color(sporeCol, 0.18 * f);
            for(let j = 0; j < 5; j++) Fill.circle(z.x + $Mathf.cosDeg(j * 72 + $Time.time) * z.r * 0.4, z.y + $Mathf.sinDeg(j * 72 + $Time.time) * z.r * 0.4, z.r * 0.6);
        }else{
            $Draw.color(focusCol, 0.6 * f); $Lines.stroke(1.5);
            $Lines.circle(z.x, z.y, z.r); $Lines.poly(z.x, z.y, 4, z.r * 0.5, $Time.time);
        }
    }
    $Draw.reset();
}));

// ------------------------------------------------------------------ on-hit kinds
const near = (team, x, y, r, except, pred) => {
    let best = null, bd = r * r;
    $Units.nearbyEnemies(team, x - r, y - r, r * 2, r * 2, o => {
        if(o == except || o.dead || (pred && !pred(o))) return;
        let d = o.dst2(x, y); if(d < bd){ bd = d; best = o; }
    });
    return best;
};
kit.onDamageF("lw-siphon", {bullet: bt => has("siphon", bt)}, (e, b, u) => {
    if($Vars.net.client() || u == null || u.shield <= 0) return;
    let take = $Math.min(u.shield, b.damage * 1.5);
    u.shield -= take;
    let best = null, bd = 200 * 200;
    $Units.nearby(b.team, b.x - 200, b.y - 200, 400, 400, o => { let d = o.dst2(u); if(d < bd && !o.dead){ bd = d; best = o; } });
    if(best != null){ best.shield = $Math.min(best.maxHealth * 0.5, best.shield + take); $Fx.heal.at(best.x, best.y); }
});
let still = {};
kit.onDamageF("lw-siege", {bullet: bt => has("siege", bt)}, (e, b, u) => {
    if($Vars.net.client() || u == null || b.owner == null) return;
    let s = still[b.owner.id] || 0;
    let bonus = $Math.min(1, s / 600);
    if(bonus > 0.05) u.damagePierce(b.damage * bonus);
});
kit.onDamageF("lw-skip", {bullet: bt => has("skip", bt)}, (e, b, u) => {
    if($Vars.net.client() || u == null) return;
    let n = b.data == null ? 0 : b.data;
    if(n >= 3) return;
    let o = near(b.team, u.x, u.y, 120, u, $f8);
    if(o == null) return;
    b.type.create(b.owner, b.team, u.x, u.y, u.angleTo(o), b.damage * 0.8, 1, 1, n + 1);
});
kit.onDamageF("lw-ricochet", {bullet: bt => has("ricochet", bt)}, (e, b, u) => {
    if($Vars.net.client() || u == null || b.data != null) return;
    b.data = 1;
    let o = near(b.team, u.x, u.y, 220, u);
    if(o != null) b.type.create(b.owner, b.team, u.x, u.y, u.angleTo(o), b.damage, 1, 0.6, 1);
});
kit.onDamageF("lw-shatter", {bullet: bt => has("shatter", bt)}, (e, b, u) => {
    if($Vars.net.client() || u == null || !u.hasEffect($StatusEffects.freezing)) return;
    u.damagePierce($Math.min(u.maxHealth * 0.02, b.damage * 30));
    u.unapply($StatusEffects.freezing);
    $Fx.freezing.at(u.x, u.y);
});

// ------------------------------------------------------------------ per-unit kinds (siege, wash, triage, salvage)
let ut = 0;
Events.run($Trigger.update, safe("update5", () => {
    if(!ready || $Vars.state.isPaused() || $Vars.net.client()) return;
    ut += $Time.delta;
    if(ut < 6) return;
    let dt = ut; ut = 0;
    let sg = types["siege"], ws = types["wash"], tr = types["triage"], sv = types["salvage"];
    Groups.unit.each($c9(sg, dt, ws, tr));
}));
let pulseT = {};
function triage(u){
    let R = $Math.max(80, u.hitSize * 3), list = [];
    $Units.nearby(u.team, u.x - R, u.y - R, R * 2, R * 2, $c10(u, R, list));
    if(list.length == 0) return;
    let budget = u.maxHealth * 0.04, miss = 0;
    list.forEach(o => { miss += o.maxHealth - o.health; });
    list.forEach(o => { o.heal(budget * (o.maxHealth - o.health) / $Math.max(1, miss)); $Fx.healWaveDynamic.at(o.x, o.y, o.hitSize * 0.4); });
    $Fx.healWaveDynamic.at(u.x, u.y, R * 0.5);
}
Events.on($EventType.UnitDestroyEvent, e => {
    return $t4(e);
});
Events.on($EventType.WorldLoadEvent, () => { zones = []; still = {}; pulseT = {}; });

module.exports = {byKind: byKind, types: types, lats: () => lats, zones: () => zones, data: data};
function $t1(fn, tag){ try{ $b1(fn, tag); }catch(e){ if(errs++ < 5) Log.err("[Synapse] lineweapons " + tag + ": " + e); } }
function $b1(fn, tag){ fn(); }
function $t2(f, nb, old){ try{ $b2(f, nb, old); }catch(e){} }
function $b2(f, nb, old){
                f.setAccessible(true);
                let ty = f.getType();       // primitives need the typed accessors (Field.set refuses a boxed Double for a float)
                if(ty == java.lang.Float.TYPE) f.setFloat(nb, f.getFloat(old));
                else if(ty == java.lang.Integer.TYPE) f.setInt(nb, f.getInt(old));
                else if(ty == java.lang.Boolean.TYPE) f.setBoolean(nb, f.getBoolean(old));
                else if(ty == java.lang.Double.TYPE) f.setDouble(nb, f.getDouble(old));
                else if(ty == java.lang.Long.TYPE) f.setLong(nb, f.getLong(old));
                else if(ty == java.lang.Short.TYPE) f.setShort(nb, f.getShort(old));
                else if(ty == java.lang.Byte.TYPE) f.setByte(nb, f.getByte(old));
                else if(ty == java.lang.Character.TYPE) f.setChar(nb, f.getChar(old));
                else f.set(nb, f.get(old));
            }
function $t3(e){ try{ return $b3(e); }catch(err){ Log.err("[Synapse] brood: " + err); } }
function $b3(e){
        let b = e.bullet, u = e.unit;
        if(b == null || u == null || $Vars.net.client() || !has("brood", b.type)) return;
        if(cull != null ? !cull.isSmall(u.type) : u.maxHealth > 9000) return;
        let tid = b.team.id, list = hatched[tid] || (hatched[tid] = []);
        for(let i = list.length - 1; i >= 0; i--) if(list[i].dead || !list[i].isAdded()) list.splice(i, 1);
        if(list.length >= BROOD_MAX) return;
        let c = UnitTypes.crawler.spawn(b.team, u.x, u.y);
        list.push(c);
        $Fx.sapExplosion.at(u.x, u.y);
    }
function $t4(e){ try{ return $b4(e); }catch(err){} }
function $b4(e){
        let sv = types["salvage"], v = e.unit;
        if(sv == null || v == null || $Vars.net.client()) return;
        let best = null, bd = 240 * 240;
        $Units.nearbyEnemies(v.team, v.x - 240, v.y - 240, 480, 480, o => { if(sv.contains(o.type)){ let d = o.dst2(v); if(d < bd){ bd = d; best = o; } } });
        if(best == null) return;
        let core = best.closestCore(), ws = $Vars.content.item("synapse-warscrap");
        if(core == null || ws == null) return;
        let n = $Math.max(1, $Math.min(60, $Math.floor(v.maxHealth / 3000)));
        core.items.add(ws, n);
        $Fx.chainLightning.at(v.x, v.y, 0, $Color.valueOf("c8964a"), best);
    }
function $c5(fn, tag){ return () => { $t1(fn, tag); }; }
function $c6(z){ return b => {
            if(b.team != z.team && b.type.absorbable && b.within(z.x, z.y, z.r)){ b.absorb(); }
        }; }
function $c7(z){ return u => {
            if(!u.within(z.x, z.y, z.r)) return;
            if(z.k == 0){
                let s = (z.stay[u.id] || 0) + 1; z.stay[u.id] = s;
                u.damagePierce(z.d * 0.06 * $Math.min(s, 12));
                u.apply($StatusEffects.corroded, 60);
            }else u.apply(focused, 40);
        }; }
function $f8(x){ return (!x.isFlying()); }
function $c9(sg, dt, ws, tr){ return u => {
        let t = u.type;
        if(sg != null && sg.contains(t)){
            let moving = u.vel.len2() > 0.02;
            still[u.id] = moving ? 0 : (still[u.id] || 0) + dt;
            if(moving){
                let ms = u.mounts;
                for(let i = 0; i < ms.length; i++) if(has("siege", ms[i].weapon.bullet)) ms[i].reload = $Math.max(ms[i].reload, 10);
            }
        }
        if(ws != null && ws.contains(t) && $Mathf.chance(0.2)){
            let tx = u.tileX(), ty = u.tileY(), R = $Math.max(2, $Math.floor(u.hitSize / 16));
            for(let x = -R; x <= R; x++) for(let y = -R; y <= R; y++){
                let tl = $Vars.world.tile(tx + x, ty + y);
                if(tl != null && Fires.has(tl.x, tl.y)) Fires.extinguish(tl, 100);
            }
        }
        if(tr != null && tr.contains(t)){
            pulseT[u.id] = (pulseT[u.id] || 0) + dt;
            if(pulseT[u.id] >= 180){ pulseT[u.id] = 0; triage(u); }
        }
    }; }
function $c10(u, R, list){ return o => { if(o != u && !o.dead && o.damaged() && o.within(u, R)) list.push(o); }; }
})();
