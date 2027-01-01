const $Mathf = Mathf, $Math = Math, $Angles = Angles, $Vars = Vars, $Core = Core, $Time = Time, $EventType = EventType, $Trigger = Trigger, $Draw = Draw, $Color = Color, $Effect = Effect, $Lines = Lines, $Log = Log;
let vis = require("vis");
// v4.6: Synapse effects kit. Small building blocks shared by the unit scripts, so new weapon behaviours only need
// their own logic:
//   kit.mountPos(unit, mount, out) / kit.muzzle(...) / kit.mountRot(...)   where a weapon is and where it points
//   kit.onHit(bulletType, fn(bullet, unit))        one UnitDamageEvent listener for every registered bullet type
//   kit.onSpawn(bulletType, fn(bullet))            called once for each new bullet of that type
//   kit.overlay(test(weapon), fn(unit, mount, x, y, rot, progress))   drawn over matching weapons every frame
//   kit.Rope(n, length)                            verlet rope: pin the ends, step(), drawChain(...)
//   kit.fx.splash / kit.fx.bite / kit.fx.snap      ready-made effects; kit.water(x, y) tells if a point is on liquid
let kit = {};
let hitMap = new ObjectMap(), spawnMap = new ObjectMap(), seenHW = -1, overlays = [], overlayOf = new ObjectMap();
let NONE = {};

// v7.0: walking mechs sway their body and weapons with each step while drawing (UnitType.draw: legOffset), so
// anything drawn over a weapon must sway with it, or spinning barrels and other overlays wobble against the gun
let swayV = new Vec2();
kit.sway = (u, out) => {
    out.setZero();
    if(!(u instanceof Mechc) || u.type.mechSideSway == 0 && u.type.mechFrontSway == 0) return out;
    let we = u.walkExtend(true), e = u.elevation, br = u.baseRotation;
    out.trns(br, 0, $Mathf.lerp($Mathf.sin(we, 2 / $Mathf.PI, 1) * u.type.mechSideSway, 0, e));
    out.add(Tmp.v3.trns(br + 90, 0, $Mathf.lerp($Mathf.sin(we, 1 / $Mathf.PI, 1) * u.type.mechFrontSway, 0, e)));
    return out;
};
const SWAYS = {};       // v23.6: most units don't sway, so their guns need one call instead of nine
kit.mountPos = (u, m, out) => {
    let w = m.weapon, r = (u.rotation - 90) * $Math.PI / 180, c = $Math.cos(r), s = $Math.sin(r), wx = w.x, wy = w.y, t = u.type, sw = SWAYS[t.id]; if(sw === undefined) sw = SWAYS[t.id] = u instanceof Mechc && !(t.mechSideSway == 0 && t.mechFrontSway == 0);
    out.set(u.x + c * wx - s * wy, u.y + s * wx + c * wy); return sw ? out.add(kit.sway(u, swayV)) : out;
};
kit.mountRot = (u, m) => u.rotation + (m.weapon.rotate ? m.rotation : m.weapon.baseRotation);
kit.muzzle = (u, m, out) => {
    kit.mountPos(u, m, out);
    let r = kit.mountRot(u, m);
    return out.add($Angles.trnsx(r, m.weapon.shootY), $Angles.trnsy(r, m.weapon.shootY));
};
kit.findMount = (u, test) => {
    for(let i = 0; i < u.mounts.length; i++) if(test(u.mounts[i].weapon)) return u.mounts[i];
    return null;
};
kit.water = (x, y) => { let f = $Vars.world.floorWorld(x, y); return f != null && f.isLiquid; };

kit.onHit = (type, fn) => { if(type != null){ hitMap.put(type, fn); bCache = {}; } };
// fn(unit, mount, x, y) when a matching weapon's reload fraction (1 = just fired) drops below `frac`,
// or (warmup = true) when its warmup drops below `frac`: e.g. a silo door closing.
let watchers = [], lastVal = new java.util.WeakHashMap();
kit.onFall = (test, frac, warmup, fn) => { watchers.push({test: test, frac: frac, warmup: warmup, fn: fn, cache: new ObjectMap()}); typeWatch = {}; };
let sounds = {};
kit.sound = name => {
    if(sounds[name] === undefined){ $t1(name); }
    return sounds[name];
};
// v14.71: a big sound for a big unit. Sound.at() falls off with the square of the distance to the camera (full volume
// only within ~126 world units), so a roar from the Culmination's head - often a thousand units from the camera -
// was all but silent. kit.big(name or Sound).at(x, y, pitch, vol) plays at full volume within `reach` and fades out
// linearly over 1.5 x reach beyond it; vol is remapped (0.5 -> 0.5, 1 -> 0.65, 3 -> 1.25, capped 1.4).
let bigLast = {};
const BIGR = [[/wreckFall/, 700], [/roar|death|scream|falter|appendage|explosionTitan/, 2800], [/step|crane|spar|explosionReactor/, 1900]];
kit.big = (s, reach) => {
    let snd = typeof s == "string" ? kit.sound(s) : s, R = reach;
    if(R == null){ R = 1500; let nm = typeof s == "string" ? s : String(s); for(let i = 0; i < BIGR.length; i++) if(BIGR[i][0].test(nm)){ R = BIGR[i][1]; break; } }
    return {at: (x, y, pitch, vol) => {
        if($Vars.headless || snd == null || snd == Sounds.none) return -1;
        let d = $Mathf.dst(x, y, $Core.camera.position.x, $Core.camera.position.y);
        let f = d <= R ? 1 : 1 - (d - R) / (R * 1.5);
        if(f <= 0.02) return -1;
        // the same sound at most every 70 ms (falling debris and the like come in showers)
        let now = $Time.millis(), key = String(snd); if(bigLast[key] != null && now - bigLast[key] < 70) return -1; bigLast[key] = now;
        let v = $Mathf.clamp(0.35 + (vol == null ? 1 : vol) * 0.3, 0.4, 1.4) * f * $Core.audio.sfxVolume;
        return snd.play(v, pitch == null ? 1 : pitch, snd.calcPan(x, y));
    }};
};
kit.onSpawn = (type, fn) => { if(type != null){ spawnMap.put(type, fn); watchT = {}; } };
// fn(x, y, bullet type, team, owner) once a bullet of that type is gone (hit, despawned or removed), at its last position
let despawnMap = new ObjectMap(), tracked = [], trackedIds = new IntSet();
kit.onDespawn = (type, fn) => { if(type != null){ despawnMap.put(type, fn); watchT = {}; } };
let watchT = {};
kit.overlay = (test, fn) => { overlays.push({test: test, fn: fn}); overlayOf.clear(); typeHas = {}; };

// v14.14: one UnitDamageEvent listener for the whole mod (each Java->script listener call costs a few microseconds and
// big fights fire thousands of hits a second): bullet hooks (onHit) first, then every module's damage handler
let dmgFns = [];
kit.onDamage = fn => kit.onDamageN("?", fn);
kit.onDamageN = (tag, fn) => { dmgFns.push(fn); dmgSrc.push(tag); };
let dmgSrc = [], dmgT = [];
kit.timeDmg = false;     // Dev: require("kit").timeDmg = true, then require("kit").dmgProfile()
kit.dmgProfile = () => dmgSrc.map($f11).join(" | ");
// v14.19: filtered handlers - the hub reads the event once and only calls a module when its gate matches:
//   kit.onDamageF(tag, {owner: obj}, fn)         bullet owner's id is a key of obj (the module's tracker table)
//   kit.onDamageF(tag, {units: ObjectSet, flag: {on}}, fn)   target's type is in the set (or flag.on is true)
//   kit.onDamageF(tag, {unitTeam: id}, fn)        target's team
//   kit.onDamageF(tag, {bulletTeams: [ids]}, fn)  bullet's team
//   kit.onDamageF(tag, {bullet: bt => bool}, fn)  bullet type test, cached per bullet type
// fn(e, b, u) gets the bullet and the unit already read. A big fight fires ~10000 hits a second; most hit no gate.
let gOwner = [], gUnits = [], gTeam = {}, gBTeam = {}, gBullet = [], bCache = {}, nTeam = 0, nBTeam = 0;
kit.onDamageF = (tag, g, fn) => {
    let h = {fn: fn, tag: tag, g: g, t: 0};
    if(g.owner) gOwner.push(h);
    else if(g.units){ gUnits.push(h); uCache = {}; if(g.flag) gFlag.push(h); }
    else if(g.unitTeam != null){ (gTeam[g.unitTeam] = gTeam[g.unitTeam] || []).push(h); nTeam++; }
    else if(g.bulletTeams){ g.bulletTeams.forEach($c12(h)); nBTeam++; }
    else if(g.bullet){ gBullet.push(h); bCache = {}; }
    dmgSrc.push(tag); dmgFns.push(null); h.i = dmgSrc.length - 1;
};
function call(h, e, b, u){
    if(kit.timeDmg){ let t0 = java.lang.System.nanoTime(); $t2(h, e, b, u); dmgT[h.i] = (dmgT[h.i] || 0) + (java.lang.System.nanoTime() - t0); return; }
    $t3(h, e, b, u);
}
let uCache = {}, gFlag = [];
Events.on($EventType.WorldLoadEvent, () => { uCache = {}; bCache = {}; seenHW = -1; });
Events.on($EventType.UnitDamageEvent, e => {
    let b = e.bullet, u = e.unit;
    if(b == null || u == null) return;
    // v14.19: everything keyed by numeric ids in script objects - a Java map lookup from script costs several
    // microseconds, and this runs for every hit of every bullet
    let bt = b.type, bc = bCache[bt.id];
    if(bc === undefined) bc = bCache[bt.id] = {hit: hitMap.get(bt), gates: gBullet.filter($c13(bt))};
    if(bc.hit != null){ $t5(bc, b, u); }
    for(let i = 0; i < bc.gates.length; i++) call(bc.gates[i], e, b, u);
    if(gOwner.length > 0){ let o = b.owner; if(o != null){ let id = o.id; for(let i = 0; i < gOwner.length; i++) if(gOwner[i].g.owner[id] !== undefined) call(gOwner[i], e, b, u); } }
    let ut = u.type, uc = uCache[ut.id];
    if(uc === undefined) uc = uCache[ut.id] = gUnits.filter($c14(ut));
    for(let i = 0; i < uc.length; i++) call(uc[i], e, b, u);
    for(let i = 0; i < gFlag.length; i++){ let h = gFlag[i]; if(h.g.flag.on && uc.indexOf(h) < 0) call(h, e, b, u); }
    if(nTeam > 0){ let l = gTeam[u.team.id]; if(l != null) for(let i = 0; i < l.length; i++) call(l[i], e, b, u); }
    if(nBTeam > 0){ let l = gBTeam[b.team.id]; if(l != null) for(let i = 0; i < l.length; i++) call(l[i], e, b, u); }
    for(let i = 0; i < dmgFns.length; i++){
        let f = dmgFns[i]; if(f == null) continue;
        if(kit.timeDmg){ let t0 = java.lang.System.nanoTime(); $t6(f, e); dmgT[i] = (dmgT[i] || 0) + (java.lang.System.nanoTime() - t0); }
        else $t7(f, e);
    }
});


// v23.6: which mounts of a unit type are watched, and by whom, is worked out once per type; what was read last is kept in plain script lists per unit
let tmpW = new Vec2(), typeWatch = {}, watchLast = {}, watchTick = 0;
function watched(type){
    let l = []; for(let i = 0, n = type.weapons.size; i < n; i++){ let w = type.weapons.get(i); for(let k = 0; k < watchers.length; k++) if(watchers[k].test(w)) l.push({i: i, w: watchers[k], reload: w.reload}); }
    return {n: watchers.length, l: l};
}
Events.on($EventType.WorldLoadEvent, () => { watchLast = {}; });
Events.run($Trigger.update, () => {
    if(watchers.length == 0 || $Vars.headless || !$Vars.state.isPlaying()) return;
    $t8();
});

Events.run($Trigger.update, () => {
    if(!$Vars.state.isPlaying() || (spawnMap.size == 0 && despawnMap.size == 0)) return;
    $t9();
});

let tmpO = new Vec2(), typeHas = {};   // v7.9.2: unit types with no overlay weapons are skipped outright
Events.run($Trigger.draw, () => {
    if(overlays.length == 0) return;
    $t10();
});

// ------------------------------------------------------------------ verlet rope
// Top-down: no gravity. Points carry momentum and are damped (as if in water), so a slack rope trails, curls and
// swings when its ends move, and snaps straight when pulled taut.
function Rope(n, length){
    this.n = n; this.length = length;
    this.x = new Float32Array(n + 1); this.y = new Float32Array(n + 1);
    this.px = new Float32Array(n + 1); this.py = new Float32Array(n + 1);
    this.damp = 0.92; this.iter = 6; this.seed = $Mathf.random(1000);
}
Rope.prototype.reset = function(x0, y0, x1, y1){
    for(let i = 0; i <= this.n; i++){
        let t = i / this.n, x = $Mathf.lerp(x0, x1, t), y = $Mathf.lerp(y0, y1, t);
        this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y;
    }
};
Rope.prototype.step = function(ax, ay, bx, by, current){
    let n = this.n, d = $Math.min($Time.delta, 2), seg = this.length / n;
    for(let i = 1; i < n; i++){
        let vx = (this.x[i] - this.px[i]) * this.damp, vy = (this.y[i] - this.py[i]) * this.damp;
        this.px[i] = this.x[i]; this.py[i] = this.y[i];
        // a lazy sideways current so slack chain coils instead of lying dead straight
        let c = current || 0;
        vx += $Mathf.sin($Time.time * 0.03 + i * 0.7 + this.seed, 1, c) * d;
        vy += $Mathf.cos($Time.time * 0.027 + i * 0.6 + this.seed, 1, c) * d;
        this.x[i] += vx; this.y[i] += vy;
    }
    for(let k = 0; k < this.iter; k++){
        this.x[0] = ax; this.y[0] = ay; this.x[n] = bx; this.y[n] = by;
        for(let i = 0; i < n; i++){
            let dx = this.x[i + 1] - this.x[i], dy = this.y[i + 1] - this.y[i];
            let dist = $Math.sqrt(dx * dx + dy * dy) || 0.0001;
            if(dist <= seg) continue;                       // chain only resists stretching, never pushes
            let diff = (dist - seg) / dist * 0.5;
            let w0 = i == 0 ? 0 : 1, w1 = i + 1 == n ? 0 : 1, sum = w0 + w1;
            if(sum == 0) continue;
            this.x[i] += dx * diff * 2 * w0 / sum; this.y[i] += dy * diff * 2 * w0 / sum;
            this.x[i + 1] -= dx * diff * 2 * w1 / sum; this.y[i + 1] -= dy * diff * 2 * w1 / sum;
        }
    }
    this.x[0] = ax; this.y[0] = ay; this.x[n] = bx; this.y[n] = by;
};
Rope.prototype.taut = function(){
    let dx = this.x[this.n] - this.x[0], dy = this.y[this.n] - this.y[0];
    return $Math.sqrt(dx * dx + dy * dy) / $Math.max(1, this.length);
};
// chain: alternate face-on and edge-on links laid along the rope
Rope.prototype.drawChain = function(face, edge, width, linkLen, z){
    $Draw.z(z);
    let n = this.n, k = 0;
    for(let i = 0; i < n; i++){
        let x0 = this.x[i], y0 = this.y[i], x1 = this.x[i + 1], y1 = this.y[i + 1];
        let dx = x1 - x0, dy = y1 - y0, len = $Math.sqrt(dx * dx + dy * dy);
        if(len < 0.01) continue;
        let ang = $Angles.angle(x0, y0, x1, y1), steps = $Math.max(1, $Math.round(len / linkLen));
        for(let s = 0; s < steps; s++){
            let t = (s + 0.5) / steps;
            let r = (k++ % 2 == 0) ? face : edge;
            $Draw.rect(r, x0 + dx * t, y0 + dy * t, (k % 2 == 1 ? width : width * 0.45), linkLen * 1.5, ang - 90);
        }
    }
};
kit.Rope = Rope;

// ------------------------------------------------------------------ effects
const WATER = $Color.valueOf("596ab8"), FOAM = $Color.valueOf("c8d8ff");
kit.fx = {
    splash: new $Effect(46, cons(e => {
        let r = e.rotation || 16;
        $Draw.color(FOAM, WATER, e.fin());
        $Draw.alpha(e.fout() * 0.9);
        $Angles.randLenVectors(e.id, 12, r * (0.3 + e.finpow()), new Floatc2({get: $c15(e, r)}));
        $Lines.stroke(e.fout() * 2.2 * r / 16);
        $Lines.circle(e.x, e.y, r * (0.4 + e.finpow() * 0.9));
        $Draw.reset();
    })),
    bite: new $Effect(24, cons(e => {
        $Draw.color($Color.white, $Color.valueOf("ffd37f"), e.fin());
        $Lines.stroke(e.fout() * 3);
        $Angles.randLenVectors(e.id, 8, 6 + e.finpow() * 26, e.rotation, 70, new Floatc2({get: $c16(e)}));
        $Draw.reset();
    })),
    snap: new $Effect(30, cons(e => {
        $Draw.color($Color.valueOf("ffd37f"), $Color.gray, e.fin());
        $Lines.stroke(e.fout() * 3);
        $Lines.circle(e.x, e.y, 4 + e.finpow() * 30);
        $Angles.randLenVectors(e.id, 10, e.finpow() * 40, new Floatc2({get: $c17(e)}));
        $Draw.reset();
    }))
};

module.exports = kit;
function $t1(name){ try{ $b1(name); }catch(e){ sounds[name] = Sounds.none; } }
function $b1(name){ sounds[name] = $Vars.tree.loadSound(name); }
function $t2(h, e, b, u){ try{ $b2(h, e, b, u); }catch(err){} }
function $b2(h, e, b, u){ h.fn(e, b, u); }
function $t3(h, e, b, u){ try{ $b3(h, e, b, u); }catch(err){} }
function $b3(h, e, b, u){ h.fn(e, b, u); }
function $t4(h, bt){ try{ return $b4(h, bt); }catch(err){ return false; } }
function $b4(h, bt){ return h.g.bullet(bt); }
function $t5(bc, b, u){ try{ $b5(bc, b, u); }catch(err){ $Log.err("[Synapse] kit hit: " + err); } }
function $b5(bc, b, u){ bc.hit(b, u); }
function $t6(f, e){ try{ $b6(f, e); }catch(err){} }
function $b6(f, e){ f(e); }
function $t7(f, e){ try{ $b7(f, e); }catch(err){} }
function $b7(f, e){ f(e); }
function $t8(){ try{ $b8(); }catch(err){ $Log.err("[Synapse] kit watch: " + err); } }
function $b8(){
        let sweep = ++watchTick % 900 == 0, tick = watchTick;
        vis.all($c18(tick));
        if(sweep) for(let k in watchLast) if(watchLast[k].t < tick - 5) delete watchLast[k];
    }
function $t9(){ try{ $b9(); }catch(err){ $Log.err("[Synapse] kit spawn: " + err); } }
function $b9(){
        // v14.19: an index loop (no callback per bullet) and a per-type cache, so the thousands of unwatched bullets in a
        // big fight cost one lookup each
        // v14.23: "already seen" is an id high-water mark (entity ids only grow): the old seen-set was cleared at 4096
        // entries, which re-ran spawn hooks on watched bullets still in flight in big fights
        let G = Groups.bullet, hits = [], frameHW = seenHW;
        for(let bi = 0, bn = G.size(); bi < bn; bi++){
            let b = G.index(bi), bt = b.type, w = watchT[bt.id];
            if(w === undefined) w = watchT[bt.id] = spawnMap.containsKey(bt) || despawnMap.containsKey(bt);
            if(w){ let id = b.id; if(id > seenHW) hits.push(b), id > frameHW && (frameHW = id); }
        }
        for(let hi = 0; hi < hits.length; hi++){           // hooks may remove bullets: run them after the scan
            let b = hits[hi], fn = spawnMap.get(b.type), dn = despawnMap.get(b.type);
            if(dn != null && !trackedIds.contains(b.id)) trackedIds.add(b.id), tracked.push({b: b, id: b.id, x: b.x, y: b.y, type: b.type, team: b.team, owner: b.owner, fn: dn});
            if(fn != null) fn(b);
        }
        for(let i = tracked.length - 1; i >= 0; i--){
            let t = tracked[i];
            // bullets are pooled: a recycled bullet has a new id
            if(t.b.isAdded() && t.b.id == t.id){ t.x = t.b.x; t.y = t.b.y; continue; }
            tracked.splice(i, 1); trackedIds.remove(t.id);
            t.fn(t.x, t.y, t.type, t.team, t.owner);
        }
        seenHW = frameHW;
    }
function $t10(){ try{ $b10(); }catch(err){ $Log.err("[Synapse] kit overlay: " + err); } }
function $b10(){
        vis.each($f19);
        $Draw.reset();
    }
function $f11(s, i){ return ($Math.round((dmgT[i] || 0) / 1e6) + "ms " + s); }
function $c12(h){ return id => (gBTeam[id] = gBTeam[id] || []).push(h); }
function $c13(bt){ return h => { return $t4(h, bt); }; }
function $c14(ut){ return h => h.g.units.contains(ut); }
function $c15(e, r){ return (x, y) => Fill.circle(e.x + x, e.y + y, (1.2 + e.fout() * 3.2) * r / 16); }
function $c16(e){ return (x, y) => $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), e.fout() * 9); }
function $c17(e){ return (x, y) => Fill.square(e.x + x, e.y + y, e.fout() * 3, 45); }
function $c18(tick){ return u => {
            let id = u.type.id, q = typeWatch[id];
            if(q === undefined || q.n != watchers.length) q = typeWatch[id] = watched(u.type);
            let l = q.l; if(l.length == 0) return;                // v7.9.2: most unit types have no watched weapons; skip them outright
            let uid = u.id, last = watchLast[uid], fresh = last === undefined || last.type != id; if(fresh) last = watchLast[uid] = {type: id, t: 0, v: []};
            last.t = tick; let ms = u.mounts, v = last.v;
            for(let j = 0; j < l.length; j++){
                let p = l[j]; if(p.i >= ms.length) continue;
                let m = ms[p.i], wt = p.w, val = wt.warmup ? m.warmup : p.reload > 0 ? m.reload / p.reload : 0, prev = v[j];
                v[j] = val;
                if(!fresh && prev >= wt.frac && val < wt.frac){ kit.mountPos(u, m, tmpW); wt.fn(u, m, tmpW.x, tmpW.y); }
            }
        }; }
function $f19(u){
            let has = typeHas[u.type.id];
            if(has == null){
                has = false;
                u.type.weapons.each(cons(w => { for(let k = 0; k < overlays.length; k++) if(overlays[k].test(w)) has = true; }));
                typeHas[u.type.id] = has;
            }
            if(!has || !u.isAdded()) return;
            let ms = u.mounts; for(let i = 0; i < ms.length; i++){
                let m = ms[i], w = m.weapon;
                let h = overlayOf.get(w);
                if(h == null){
                    h = NONE;
                    for(let k = 0; k < overlays.length; k++) if(overlays[k].test(w)){ h = overlays[k]; break; }
                    overlayOf.put(w, h);
                }
                if(h === NONE) continue;
                kit.mountPos(u, m, tmpO);
                let prog = w.reload > 0 ? 1 - $Mathf.clamp(m.reload / w.reload) : 1;
                h.fn(u, m, tmpO.x, tmpO.y, kit.mountRot(u, m), prog);
            }
        }
