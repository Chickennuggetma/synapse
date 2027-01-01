// v15.09: Multimetal ammo for nearly every item turret (user). A Multimetal round flies a bit over half way to its
// target and splits into a wide cone of five fragments: two plain, one homing, one piercing, one flak - the same mix from
// every turret. Built from Java bullet types only (a MultiBulletType as the frag, each member with its own angle), so
// it costs no script time in battle. Strength comes from the turret's own ammo: an average round of that turret is worth
// AVG; the fragments carry K x AVG each. Left out: flamethrowers, turrets whose rounds are lasers, rails, lightning or
// continuous beams, Erekir turrets, hidden blocks.
// Loaded after turretlines.js, so the turret lines' own ammo is complete when the averages are taken.
const $Color = Color, $Math = Math, $Fx = Fx, $Mathf = Mathf;
(function(){
const CONE = [-34, -17, 0, 17, 34];                         // degrees off the round's own heading
const SPLIT = 0.55, REACH = 0.7;                          // split point and fragment flight, as shares of the range
const HOT = $Color.valueOf("ffe0d0"), CU_L = $Color.valueOf("ffc9a0"), PB_L = $Color.valueOf("dccbff"), TI_L = $Color.valueOf("cfe0ff"), CU = $Color.valueOf("d99d73"), PB = $Color.valueOf("9c8cbd"), TI = $Color.valueOf("8da1e3"), MM = $Color.valueOf("c9a0a8");
const B = Packages.mindustry.entities.bullet;
const SKIP = {"scorch": 1, "synapse-brazier": 1, "synapse-pyre": 1, "synapse-immolator": 1, "synapse-conflagration": 1, "synapse-gehenna": 1};
const beam = b => b instanceof B.LaserBulletType || b instanceof B.LightningBulletType || b instanceof B.ContinuousBulletType || b instanceof B.RailBulletType
    || b instanceof B.PointBulletType || b instanceof B.PointLaserBulletType || b instanceof B.LaserBoltBulletType || b instanceof B.SapBulletType;
const added = {};

function worth(b, deep){              // rough damage of one round
    if(b == null) return 0;
    let d = $Math.max(0, b.damage) + $Math.max(0, b.splashDamage);
    if(b.pierce) d *= 1.3;
    if(b.lightning > 0) d += b.lightning * $Math.max(0, b.lightningDamage);
    if(deep && b.fragBullet != null && b.fragBullets > 0) d += 0.4 * b.fragBullets * worth(b.fragBullet, false);
    return d;
}
function basic(speed, dmg, w, h, life, back, front, t){
    let b = new BasicBulletType(speed, dmg);
    b.width = w; b.height = h; b.lifetime = life; b.backColor = back; b.frontColor = front; b.hitColor = back; b.trailColor = back;
    b.hitEffect = $Fx.hitBulletColor; b.despawnEffect = $Fx.hitBulletColor;
    b.collidesAir = t.targetAir; b.collidesGround = t.targetGround; b.shrinkY = 0;
    return b;
}
function round(t){
    let list = [], tpl = null, sum = 0, spd = 0, life = 0, am = 0;
    t.ammoTypes.each($c1(list));
    if(list.length == 0) return null;
    list.forEach(b => { sum += worth(b, true); spd += b.speed; am += $Math.max(1, b.ammoMultiplier); });
    tpl = list[0];
    let avg = sum / list.length, n = list.length;
    if(avg < 1) return null;
    let range = t.range, speed = $Mathf.clamp(spd / n, 3, 14);
    // very fast guns fire Multimetal slower but harder, so a battery of them does not flood the map with fragments
    let shots = 60 / $Math.max(1, t.reload) * $Math.max(1, t.shoot.shots), slow = shots > 7 ? $Math.max(0.35, 7 / shots) : 1;
    avg /= slow;
    let sz = $Mathf.clamp(5.5 + $Math.sqrt(avg) * 0.35, 6, 15), fs = $Math.max(4, speed * 0.95), fl = range * REACH / fs;
    let f = [];
    f.push(basic(fs, avg * 0.35, sz * 0.8, sz, fl, CU, CU_L, t));                                    // plain
    let hom = basic(fs * 0.85, avg * 0.4, sz * 0.8, sz * 1.1, fl * 1.25, PB, PB_L, t);               // homing
    hom.homingPower = 0.14; hom.homingRange = $Math.max(70, range * 0.35); hom.homingDelay = 4; hom.trailLength = 7; hom.trailWidth = sz * 0.16;
    let flak = new B.FlakBulletType(fs * 0.9, avg * 0.08);                                          // flak
    flak.width = sz * 0.9; flak.height = sz * 1.1; flak.lifetime = fl; flak.backColor = MM; flak.frontColor = HOT; flak.hitColor = MM;
    flak.splashDamage = avg * 0.5; flak.splashDamageRadius = $Mathf.clamp(16 + $Math.sqrt(avg) * 1.3, 18, 60); flak.explodeRange = flak.splashDamageRadius * 0.8;
    flak.collidesAir = true; flak.collidesGround = t.targetGround; flak.hitEffect = $Fx.flakExplosion; flak.despawnEffect = $Fx.flakExplosion;
    let prc = basic(fs * 1.2, avg * 0.4, sz * 0.65, sz * 1.7, fl / 1.2, TI, TI_L, t);        // piercing
    prc.pierce = true; prc.pierceCap = 4; prc.pierceBuilding = true; prc.trailLength = 4; prc.trailWidth = sz * 0.13;
    f.push(hom); f.push(flak); f.push(prc); f.push(basic(fs, avg * 0.35, sz * 0.8, sz, fl, CU, CU_L, t));
    let arr = java.lang.reflect.Array.newInstance(B.BulletType, 5);
    f.forEach((b, i) => { b.angleOffset = CONE[i]; b.randomAngleOffset = 3; b.knockback = tpl.knockback * 0.5; arr[i] = b; });
    let multi = new B.MultiBulletType(); multi.bullets = arr;

    let c = basic(speed, avg * 0.6, sz * 1.15, sz * 1.5, range * SPLIT / speed, MM, HOT, t);        // the round before it splits
    c.scaleLife = true;                                        // always bursts short of what it was aimed at
    c.fragBullet = multi; c.fragBullets = 1; c.fragRandomSpread = 0; c.fragSpread = 0; c.fragAngle = 0; c.fragVelocityMin = 0.92; c.fragVelocityMax = 1.08; c.fragLifeMin = 0.9; c.fragLifeMax = 1;
    c.fragOffsetMin = 0; c.fragOffsetMax = 1;
    if(tpl instanceof B.ArtilleryBulletType){ c.collides = c.collidesTiles = false; c.collidesAir = false; c.scaleLife = true; c.width = c.height = sz * 1.3; c.layer = tpl.layer; }
    c.despawnEffect = $Fx.flakExplosion; c.hitEffect = $Fx.hitBulletColor; c.trailLength = 6; c.trailWidth = sz * 0.2;
    c.shootEffect = tpl.shootEffect; c.smokeEffect = tpl.smokeEffect; c.knockback = tpl.knockback;
    c.ammoMultiplier = $Math.max(1, $Math.round(am / n)); c.reloadMultiplier = slow;
    f.concat([multi, c]).forEach($f2);
    c.range = range;                                           // Turret scales the flight by aim distance / range
    return c;
}

Events.on(EventType.ContentInitEvent, () => {
    let item = Vars.content.item("synapse-multimetal"), n = 0;
    if(item == null) return;
    Vars.content.blocks().each(cons(t => {
        if(!(t instanceof ItemTurret) || SKIP[t.name] || t.buildVisibility == BuildVisibility.hidden || t.buildVisibility == BuildVisibility.debugOnly) return;
        try{
            for(let i = 0; i < t.requirements.length; i++) if(Items.erekirOnlyItems.contains(t.requirements[i].item)) return;
            if(t.ammoTypes.size == 0 || t.ammoTypes.containsKey(item)) return;
            let b = round(t);
            if(b == null) return;
            t.ammoTypes.put(item, b);
            if(t.itemFilter != null && item.id < t.itemFilter.length) t.itemFilter[item.id] = true;
            added[t.name] = b; n++;
        }catch(e){ Log.err("[Synapse] multimetal ammo " + t.name + ": " + e); }
    }));
    Log.info("[Synapse] Multimetal ammo for " + n + " turrets");
});
module.exports = {added: added, worth: worth};
function $c1(list){ return (item, b) => { if(!beam(b)) list.push(b); }; }
function $f2(b){ return (b.init()); }
})();
