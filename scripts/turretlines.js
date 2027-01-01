// v15.06: five more tiers for each starting turret (art: tools/turretkit.py, run by gen_v205.py; names, costs and
// research in content/blocks/<name>.hjson, which has no "type"). Every new turret shoots copies of its vanilla
// ancestor's own bullets with more damage and range, so the ammo, effects and sounds stay the vanilla ones.
//   Duo:    Duo, Quartet (T2), Volley, Fusillade, Spectre, Phantasm
//   Scatter: Scatter, Spray (T2), Flakburst, Skyscreen, Cumulus, Stratos
//   Hail:   Hail, Graupel (T2), Hailstorm, Ripple, Bombard, Meteorfall
//   Arc:    Arc, Voltaic (T2), Lancer, Fulgur, Thunderlance, Stormcaller
//   Scorch: Scorch, Brazier (T2), Pyre, Immolator, Conflagration, Gehenna
// Ammo that other scripts give the ancestors later (Hemocrystal, Duranium...) is copied at ContentInit too.
const $Math = Math, $Log = Log;
(function(){
// v15.08: every tier is 1.5x the tier before it in every stat - damage, fire rate, range, health, ammo held, power -
// except turning, which is 5% slower per tier. Ammo bonuses grow too: a bonus of +b (fire rate, ammo per item, extra
// range) becomes +b x (1 + k) at k tiers above the ancestor (Duo silicon +50% -> Quartet +100%, Volley +150%).
// name: [kind, ancestor, size, tiers above the ancestor (k), barrels, barrel spread]
const DEF = {
    quartet:      ["item", "duo", 1, 1, 4, 2],
    volley:       ["item", "duo", 2, 2, 3, 4],
    fusillade:    ["item", "duo", 3, 3, 4, 4.5],
    phantasm:     ["item", "spectre", 5, 1, 4, 6],
    spray:        ["item", "scatter", 2, 1, 2, 5],
    flakburst:    ["item", "scatter", 3, 2, 2, 7],
    skyscreen:    ["item", "scatter", 3, 3, 3, 7],
    cumulus:      ["item", "scatter", 4, 4, 4, 7],
    stratos:      ["item", "scatter", 5, 5, 4, 9],
    graupel:      ["art", "hail", 1, 1, 1, 0],
    hailstorm:    ["art", "hail", 2, 2, 1, 0],
    bombard:      ["art", "ripple", 4, 1, 1, 0],
    meteorfall:   ["art", "ripple", 5, 2, 1, 0],
    voltaic:      ["power", "arc", 1, 1, 1, 0],
    fulgur:       ["power", "lancer", 3, 1, 1, 0],
    thunderlance: ["power", "lancer", 4, 2, 1, 0],
    stormcaller:  ["power", "lancer", 5, 3, 1, 0],
    brazier:      ["item", "scorch", 1, 1, 1, 0],
    pyre:         ["item", "scorch", 2, 2, 2, 4]
};
const K = 1.5, TURN = 0.95;
const LINES = [["duo", "quartet", "volley", "fusillade", "spectre", "phantasm"], ["scatter", "spray", "flakburst", "skyscreen", "cumulus", "stratos"],
    ["hail", "graupel", "hailstorm", "ripple", "bombard", "meteorfall"], ["arc", "voltaic", "lancer", "fulgur", "thunderlance", "stormcaller"],
    ["scorch", "brazier", "pyre", "immolator", "conflagration", "gehenna"]];
const T = {};

function scaleBullet(b, dm, rangeK, k){
    let c = b.copy();
    if(k > 0){
        if(c.reloadMultiplier > 1) c.reloadMultiplier = 1 + (c.reloadMultiplier - 1) * (1 + k);
        if(c.ammoMultiplier > 1) c.ammoMultiplier = 1 + (c.ammoMultiplier - 1) * (1 + k);
        if(c.rangeChange > 0) c.rangeChange *= (1 + k);
    }
    c.damage *= dm;
    if(c.splashDamage > 0) c.splashDamage *= dm;
    if(c.lightningDamage > 0) c.lightningDamage *= dm;
    $t1(c, dm);
    $t2(c, rangeK);
    $t3(c, rangeK);
    $t4(c, dm);
    return c;
}

function make(name, d){
    let kind = d[0], base = Vars.content.block(d[1]), size = d[2], k = d[3], m = $Math.pow(K, k);
    let dm = m, range = base.range * m, rk = m;
    let t = kind == "power" ? new PowerTurret(name) : new ItemTurret(name);
    t.size = size; t.range = range; t.reload = base.reload / m;
    t.scaledHealth = base.health * m / (size * size);
    t.targetAir = base.targetAir; t.targetGround = base.targetGround;
    t.shootSound = base.shootSound; t.shootSoundVolume = base.shootSoundVolume * $Math.pow(0.84, k);      // v15.10: the faster it fires, the quieter each shot
    t.shootCone = base.shootCone; t.inaccuracy = base.inaccuracy;
    t.rotateSpeed = base.rotateSpeed * $Math.pow(TURN, k);
    t.recoil = base.recoil * (1 + 0.25 * (size - base.size)); t.shake = base.shake + 0.5 * $Math.max(0, size - base.size);
    t.shootY = base.shootY * size / base.size; t.outlineColor = base.outlineColor;
    t.ammoUseEffect = base.ammoUseEffect; t.heatColor = base.heatColor; t.cooldownTime = base.cooldownTime;
    $t5(t, base);
    $t6(t, base);
    // the ancestor's pattern (same number of shots), spread over more barrels
    let sp = base.shoot.copy();
    if(d[4] > 1){ let a = new ShootAlternate(d[5]); a.barrels = d[4]; a.shots = sp.shots; a.shotDelay = sp.shotDelay; a.firstShotDelay = sp.firstShotDelay; sp = a; }
    t.shoot = sp;
    if(kind == "power"){
        t.shootType = scaleBullet(base.shootType, dm, rk, k);
        let pw = 0; try{ let c = base.consPower; pw = c == null ? 0 : c.usage; }catch(e){}
        t.consumePower($Math.max(pw, 0.05) * m);
    }else{
        t.maxAmmo = $Math.round(base.maxAmmo * m);
        base.ammoTypes.each($c9(t, dm, rk, k));
        if(kind == "art") t.minRange = base.minRange;
    }
    $t7(base, t, m);
    T[name] = {t: t, d: d, base: base};
    return t;
}

for(let n in DEF){ try{ make(n, DEF[n]); }catch(e){ $Log.err("[Synapse] turret line " + n + ": " + e); } }

Events.on(EventType.ContentInitEvent, () => {
    let added = 0;
    for(let n in T){
        let o = T[n], t = o.t, d = o.d;
        try{
            if(d[0] != "power"){
                // ammo other scripts gave the ancestor after this script ran
                o.base.ammoTypes.each((item, b) => {
                    if(t.ammoTypes.containsKey(item)) return;
                    t.ammoTypes.put(item, scaleBullet(b, $Math.pow(K, d[3]), $Math.pow(K, d[3]), d[3]));
                    $t8(t, item);
                    added++;
                });
                t.limitRange(2);
            }
        }catch(e){ $Log.err("[Synapse] turret line ammo " + n + ": " + e); }
    }
    $Log.info("[Synapse] turret lines: " + Object.keys(T).length + " turrets (" + added + " late ammo types)");
});

module.exports = {DEF: DEF, LINES: LINES, T: T, scaleBullet: scaleBullet, K: K, TURN: TURN};
function $t1(c, dm){ try{ $b1(c, dm); }catch(e){} }
function $b1(c, dm){ if(c.fragBullet != null) c.fragBullet = scaleBullet(c.fragBullet, dm, 1, 0); }
function $t2(c, rangeK){ try{ $b2(c, rangeK); }catch(e){} }
function $b2(c, rangeK){ if(c instanceof LightningBulletType) c.lightningLength = $Math.round(c.lightningLength * rangeK); }
function $t3(c, rangeK){ try{ $b3(c, rangeK); }catch(e){} }
function $b3(c, rangeK){ if(c instanceof LaserBulletType) c.length *= rangeK; }
function $t4(c, dm){ try{ $b4(c, dm); }catch(e){} }
function $b4(c, dm){ if(c instanceof BasicBulletType && dm > 1.5){ let k = $Math.min(1.6, $Math.sqrt(dm) * 0.85); c.width *= k; c.height *= k; } }
function $t5(t, base){ try{ $b5(t, base); }catch(e){} }
function $b5(t, base){ t.chargeSound = base.chargeSound; }
function $t6(t, base){ try{ $b6(t, base); }catch(e){} }
function $b6(t, base){ t.minWarmup = base.minWarmup; t.shootWarmupSpeed = base.shootWarmupSpeed; }
function $t7(base, t, m){ try{ $b7(base, t, m); }catch(e){} }
function $b7(base, t, m){ let cl = base.coolant; if(cl != null) t.coolant = t.consumeCoolant(cl.amount * m); }
function $t8(t, item){ try{ $b8(t, item); }catch(e){} }
function $b8(t, item){ if(t.itemFilter != null && item.id < t.itemFilter.length) t.itemFilter[item.id] = true; }
function $c9(t, dm, rk, k){ return (item, b) => t.ammoTypes.put(item, scaleBullet(b, dm, rk, k)); }
})();
