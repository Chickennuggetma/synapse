const $Vars = Vars, $Math = Math, $Time = Time, $Units = Units, $Log = Log;
let vis = require("vis");
// Synapse weapon behaviours that plain content files can't express:
//  * spin-up machine guns: fire faster the longer they have been firing
//  * guided warheads: fly to the exact point their launcher was aiming at
//  * support launchers (healing nukes): aim at the most damaged allies in range, fall back to enemies
//  * healing nukes heal allied units around them when they detonate (blocks are healed by the explosion itself)

// weapon name (without mod prefix) -> fire-rate multiplier at full spin
let SPOOL = {
    "dominion-breaker": 4, "hegemon-gatling": 5,
    "arachnarch-needle": 4, "broodmother-needle": 4.5, "nyxarach-needle": 5,
    "syzygy-flak": 4, "totality-scatter": 4, "occultation-scatter": 4.5, "oblivion-scatter": 5,
    "corona-gatling": 6, "amalgam-gatling": 4, "ascendant-cannon": 4, "singularity-cascade": 8
};
// guided missile unit name -> random spread (world units) around the aim point
let GUIDED = {"tiamat-warhead": 0, "paramount-warhead": 0, "culmination-warhead": 0, "sanctuary-warhead": 0, "covenant-warhead": 0, "mercy-missile": 4, "grace-missile": 6, "absolution-missile": 0, "seraph-missile": 22, "tethys-bomb": 8};
// healing nukes: radius (world units), % of max health, flat heal - applied to allied units on detonation
// v4.3: support healing nerfed to 40%
// v8.9: the support boats' healing missiles heal at 60% (seraph missiles stay full for the Amalgam)
let HEALS = {"sanctuary-warhead": [260, 7.2, 2160], "covenant-warhead": [340, 9.6, 4800], "mercy-missile": [44, 1.92, 48], "grace-missile": [72, 2.88, 144], "absolution-missile": [124, 4.32, 480], "seraph-missile": [24, 1.2, 48], "tethys-bomb": [70, 3, 180]};
// launchers aimed by support targeting (weapons are controllable: false, autoTarget: false)
let SUPPORT = ["hexabranch-sig", "glaucus-mercy", "tethys-grace", "hexabranch-absolution", "hexabranch-mercy", "chromodoris-absolution",
    "chromodoris-grace", "chromodoris-silo", "thalassa-silo", "thalassa-choir", "thalassa-hive", "thalassa-chorus", "glaucus-beam", "tethys-bomber"];

function strip(n){
    return n != null && n.indexOf("synapse-") == 0 ? n.substring(8) : n;
}

let ready = false;
let spoolOf = new ObjectMap();      // Weapon -> multiplier
let spoolTypes = new ObjectSet();   // unit types that carry a spool weapon
let guidedTypes = new ObjectMap();  // missile UnitType -> spread
let healTypes = new ObjectMap();    // missile UnitType -> [r, pct, flat]
let supportWeapons = new ObjectSet();
let supportTypes = new ObjectSet();
let supportState = {};              // unit id * 32 + mount index -> {t, x, y, ok}

function init(){
    if(ready) return;
    ready = true;
    $Vars.content.units().each(cons($f5));
}

// Flies straight at a fixed point (ramping up like a vanilla missile) and detonates on arrival.
function guidedAI(tx, ty){
    let v = new Vec2();
    return extend(AIController, {
        updateMovement(){
            let u = this.unit;
            let time = u.time != undefined ? u.time : 1e6;
            let acc = u.type.missileAccelTime > 0 ? $Math.pow($Math.min(time / u.type.missileAccelTime, 1), 2) : 1;
            u.lookAt(tx, ty);
            u.moveAt(v.trns(u.rotation, u.speed() * acc));
            // strategic warheads fly over defences: they only detonate on arrival, when shot down or out of fuel
            if(u.within(tx, ty, $Math.max(16, u.speed() * 2.5))) u.kill();
        },
        updateTargeting(){},
        updateWeapons(){}
    });
}

function guide(u){
    let ai = u.controller();
    if(!(ai instanceof MissileAI)) return;   // already guided
    let sh = ai.shooter;
    if(sh == null) return;
    // the launcher that fired it: the mount spawning this missile type that fired most recently
    let best = null, bestF = -1;
    for(let i = 0; i < sh.mounts.length; i++){
        let m = sh.mounts[i];
        if(m.weapon.bullet.spawnUnit != u.type) continue;
        let f = m.weapon.reload > 0 ? m.reload / m.weapon.reload : 0;
        if(f > bestF){ bestF = f; best = m; }
    }
    if(best == null) return;
    let spread = guidedTypes.get(u.type, 0);
    let ang = $Math.random() * $Math.PI * 2, d = $Math.sqrt($Math.random()) * spread;
    u.controller(guidedAI(best.aimX + $Math.cos(ang) * d, best.aimY + $Math.sin(ang) * d));
}

// pick a target for a support launcher: the most damaged ally (units count 1.5x) in range, else the closest enemy
function supportAim(u, i, m){
    let key = u.id * 32 + i;
    let st = supportState[key];
    if(st == null){ st = {t: 0, x: 0, y: 0, ok: false}; supportState[key] = st; }
    if((st.t -= $Time.delta) <= 0){
        st.t = 12;
        let w = m.weapon, range = w.bullet.range;
        let mx = u.x + Angles.trnsx(u.rotation - 90, w.x, w.y), my = u.y + Angles.trnsy(u.rotation - 90, w.x, w.y);
        let best = null, score = 0;
        $Units.nearby(u.team, mx, my, range, cons(a => {
            if(a == u || a.type instanceof MissileUnitType || a.dead) return;
            let miss = (a.maxHealth - a.health) * 1.5;
            if(a.health < a.maxHealth * 0.97 && miss > score){ score = miss; best = a; }
        }));
        $Vars.indexer.eachBlock(u.team, mx, my, range, boolf($f6), cons(b => {
            let miss = b.maxHealth - b.health;
            if(miss > score){ score = miss; best = b; }
        }));
        if(best == null) best = $Units.closestTarget(u.team, mx, my, range, boolf($f7), boolf($f8));
        st.ok = best != null;
        if(best != null){ st.x = best.x; st.y = best.y; }
    }
    m.shoot = st.ok;
    m.rotate = st.ok;
    if(st.ok){ m.aimX = st.x; m.aimY = st.y; }
}

Events.on(EventType.UnitDestroyEvent, e => {
    return $t1(e);
});

let cleanTimer = 0;
Events.run(Trigger.update, () => {
    if(!$Vars.state.isGame() || $Vars.state.isPaused()) return;
    $t2();
});

// ---------------------------------------------------------------- Amalgam (v14.2: the Amalgamator block is long gone)
let amalgamType = null, lurchFx = null, dragFx = null, screech = null;
let amalgamState = {};            // amalgam unit id -> {hp, acc, cd}

Events.on(EventType.ContentInitEvent, () => {
    $t3();
});

// lurching gait + metallic screech when badly hurt
Events.run(Trigger.update, () => {
    if(!$Vars.state.isGame() || $Vars.state.isPaused() || amalgamType == null) return;
    $t4();
});

module.exports = {SPOOL: SPOOL};
function $t1(e){ try{ return $b1(e); }catch(err){
        $Log.err("[Synapse] fx heal: " + err);
    } }
function $b1(e){
        let u = e.unit;
        if(u == null || $Vars.net.client()) return;
        let h = healTypes.get(u.type);
        if(h == null) return;
        $Units.nearby(u.team, u.x, u.y, h[0], cons($c9(u, h)));
    }
function $t2(){ try{ $b2(); }catch(e){
        $Log.err("[Synapse] fx: " + e);
    } }
function $b2(){
        init();
        vis.of("fx", $f10, $f11);
        if((cleanTimer += $Time.delta) > 600){
            cleanTimer = 0;
            for(let k in supportState){
                if(Groups.unit.getByID($Math.floor(k / 32)) == null) delete supportState[k];
            }
        }
    }
function $t3(){ try{ $b3(); }catch(err){
        $Log.err("[Synapse] amalgam: " + err);
    } }
function $b3(){
        amalgamType = $Vars.content.unit("synapse-amalgam");
        lurchFx = $Vars.content.statusEffect("synapse-amalgam-lurch");
        dragFx = $Vars.content.statusEffect("synapse-amalgam-drag");
        if(!$Vars.headless) screech = $Vars.tree.loadSound("amalgam-screech");
    }
function $t4(){ try{ $b4(); }catch(err){
        $Log.err("[Synapse] amalgam: " + err);
    } }
function $b4(){
        vis.ofType(amalgamType, $f12);
        if($Time.time % 600 < $Time.delta){
            for(let k in amalgamState) if(Groups.unit.getByID(Number(k)) == null) delete amalgamState[k];
        }
    }
function $f5(u){
        u.weapons.each(cons($c13(u)));
        let nm = strip(u.name);
        if(GUIDED[nm] !== undefined) guidedTypes.put(u, GUIDED[nm]);
        if(HEALS[nm]) healTypes.put(u, HEALS[nm]);
        u.weapons.each(cons($c14(u)));
    }
function $f6(b){ return (b.damaged() && !b.isHealSuppressed()); }
function $f7(e){ return (e.checkTarget(true, true)); }
function $f8(b){ return (true); }
function $c9(u, h){ return a => {
            if(a != u && !(a.type instanceof MissileUnitType) && a.damaged()){
                a.heal(a.maxHealth * h[1] / 100 + h[2]);
                Fx.heal.at(a.x, a.y);
            }
        }; }
function $f10(t){ return (spoolTypes.contains(t) || guidedTypes.containsKey(t) || supportTypes.contains(t)); }
function $f11(u){
            if(spoolTypes.contains(u.type)){
                for(let i = 0; i < u.mounts.length; i++){
                    let m = u.mounts[i];
                    let k = spoolOf.get(m.weapon, 0);
                    if(k > 0 && m.warmup > 0.01){
                        let w = m.weapon, before = m.reload;
                        let after = $Math.max(before - $Time.delta * u.reloadMultiplier * (k - 1) * m.warmup * m.warmup, 0);
                        // alternating (mirrored) guns swap sides when the engine sees reload cross the halfway
                        // mark inside its own update - never jump past that mark here, or one side stops firing
                        if(w.alternate && w.otherSide >= 0 && before > w.reload / 2 && after <= w.reload / 2){
                            after = w.reload / 2 + 0.001;
                        }
                        m.reload = after;
                    }
                }
            }
            if(!$Vars.net.client()){
                if(guidedTypes.containsKey(u.type)) guide(u);
                else if(supportTypes.contains(u.type)){
                    for(let i = 0; i < u.mounts.length; i++){
                        if(supportWeapons.contains(u.mounts[i].weapon)) supportAim(u, i, u.mounts[i]);
                    }
                }
            }
        }
function $f12(u){
            if(u.type != amalgamType) return;
            let st = amalgamState[u.id];
            if(st == null){ st = {hp: u.health, acc: 0, cd: 0, ph: -1}; amalgamState[u.id] = st; }
            // gait: 200-tick cycle - a heavy lurch forward, then a long drag
            let ph = ($Time.time + u.id * 37) % 200;
            if(ph < 70){
                u.apply(lurchFx, 5);
                if(st.ph >= 70 || st.ph < 0) Effect.shake(5, 30, u);
            }else u.apply(dragFx, 5);
            st.ph = ph;
            // screech: every 3% of max health lost (at most every 4 s)
            let lost = st.hp - u.health;
            if(lost > 0) st.acc += lost;
            st.hp = u.health;
            st.cd -= $Time.delta;
            if(st.acc > u.maxHealth * 0.03 && st.cd <= 0){
                st.acc = 0; st.cd = 240;
                if(screech != null) screech.at(u.x, u.y, 0.85 + $Math.random() * 0.3, 2.5);
                Fx.sparkShoot.at(u.x, u.y, $Math.random() * 360);
                Effect.shake(10, 50, u);
            }
        }
function $c13(u){ return w => {
            let k = SPOOL[strip(w.name)];
            if(k){
                spoolOf.put(w, k);
                spoolTypes.add(u);
            }
        }; }
function $c14(u){ return w => {
            if(SUPPORT.indexOf(strip(w.name)) >= 0){
                supportWeapons.add(w);
                supportTypes.add(u);
            }
        }; }
