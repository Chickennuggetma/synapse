// v14.38: behaviour of the batch-1 turrets (tools/gen_v152.py writes their json and art).
//   Gravemark         a small unit killed by its round (or by an echo) bursts into an echo shot at the next small enemy,
//                     up to 4 jumps; the echo culls like the round (cull.js)
//   Tether            its bolt chains the unit it hits to the nearest other enemy for 8 s; 60% of every bullet hit on one
//                     is dealt to the other as armour-piercing damage; a beam is drawn between them
//   Overclock Array   speeds up every turret in range: +25% with an enemy in range, +5% per further enemy (max x4)
//   Singularity Well  its shells pull enemies inward for their whole flight (handleBullet registers them)
const $Color = Color, $Trigger = Trigger, $Vars = Vars, $Units = Units, $Time = Time, $Math = Math, $Draw = Draw, $Mathf = Mathf, $Lines = Lines;
(function(){
const kit = require("kit");
let cull = null; try{ cull = require("cull"); }catch(e){}

// ------------------------------------------------------------------ Overclock Array
// v14.79: +BASE as soon as one enemy is in range, +PER for each enemy after the first, up to MAX. The Overclock Nexus is
// the late-game one.
const ocCol = $Color.valueOf("ffd37f");
function overclocker(name, R, BASE, PER, MAX){
    let blk = extend(Block, name, {
        drawPlace(x, y, rotation, valid){
            this.super$drawPlace(x, y, rotation, valid);
            Drawf.dashCircle(x * 8 + this.offset, y * 8 + this.offset, R, ocCol);
        }
    });
    blk.buildType = prov($c2(R, MAX, BASE, PER, blk));
    return blk;
}
let oc = overclocker("overclock-array", 176, 0.25, 0.05, 4);
let ocNexus = overclocker("overclock-nexus", 320, 0.5, 0.08, 8);

// ------------------------------------------------------------------ Singularity Well
let wells = [];
let well = extend(ItemTurret, "singularity-well", {});
well.buildType = prov(() => extend(ItemTurret.ItemTurretBuild, well, {
    handleBullet(b, ox, oy, ang){
        this.super$handleBullet(b, ox, oy, ang);
        if(b != null) wells.push({b: b, id: b.id, r: b.type.splashDamageRadius * 1.6, f: b.type.splashDamageRadius / 140 * 0.55});
    }
}));
Events.run($Trigger.update, () => {
    if(wells.length == 0 || $Vars.state.isPaused()) return;
    for(let i = wells.length - 1; i >= 0; i--){
        let w = wells[i], b = w.b;
        if(!b.isAdded() || b.id != w.id){ wells.splice(i, 1); continue; }
        let r = w.r;
        $Units.nearbyEnemies(b.team, b.x - r, b.y - r, r * 2, r * 2, $c3(b, r, w));
    }
});
Events.on(EventType.WorldLoadEvent, () => { wells = []; links = []; L = {}; });

// ------------------------------------------------------------------ Tether
const T_TIME = 480, T_SHARE = 0.6, T_R = 120;
const tCol = $Color.valueOf("ff9ae6");
let tBullet = null, links = [], L = {}, tFlag = {on: false};
function link(a, b){
    let k = {a: a, b: b, ai: a.id, bi: b.id, until: $Time.time + T_TIME};
    links.push(k); L[a.id] = k; L[b.id] = k; tFlag.on = true;
}
kit.onDamageF("tether-hit", {bullet: bt => bt == tBullet}, (e, b, u) => {
    if($Vars.net.client() || u == null || u.dead) return;
    if(L[u.id] != null) return;
    let best = null, bd = T_R * T_R;
    $Units.nearby(u.team, u.x - T_R, u.y - T_R, T_R * 2, T_R * 2, o => {
        if(o == u || o.dead || L[o.id] != null) return;
        let d = o.dst2(u);
        if(d < bd){ bd = d; best = o; }
    });
    if(best != null) link(u, best);
});
kit.onDamageF("tether-share", {units: new ObjectSet(), flag: tFlag}, (e, b, u) => {
    if($Vars.net.client() || u == null) return;
    let k = L[u.id];
    if(k == null || b == null) return;
    let o = k.ai == u.id ? k.b : k.a;
    if(o == null || o.dead) return;
    let d = $Math.max(b.damage, b.type.splashDamage * 0.5);
    if(d > 0){ o.damagePierce(d * T_SHARE); stat.shared += d * T_SHARE; }
});
Events.run($Trigger.update, () => {
    if(links.length == 0) return;
    for(let i = links.length - 1; i >= 0; i--){
        let k = links[i];
        if($Time.time > k.until || k.a.dead || k.b.dead || !k.a.isAdded() || !k.b.isAdded() || k.a.id != k.ai || k.b.id != k.bi){
            if(L[k.ai] === k) delete L[k.ai];
            if(L[k.bi] === k) delete L[k.bi];
            links.splice(i, 1);
        }
    }
    tFlag.on = links.length > 0;
});
Events.run($Trigger.draw, () => {
    if(links.length == 0) return;
    $Draw.z(Layer.bullet + 1);
    for(let i = 0; i < links.length; i++){
        let k = links[i];
        let fade = $Mathf.clamp((k.until - $Time.time) / 60);
        $Draw.color(tCol, 0.55 * fade + $Mathf.absin($Time.time, 3, 0.25) * fade);
        $Lines.stroke(2.2);
        $Lines.line(k.a.x, k.a.y, k.b.x, k.b.y);
        Fill.circle(k.a.x, k.a.y, 2.5); Fill.circle(k.b.x, k.b.y, 2.5);
    }
    $Draw.reset();
});

// ------------------------------------------------------------------ Gravemark
const G_JUMPS = 4, G_R = 96;
let gBullets = new ObjectSet(), echo = null, stat = {echoes: 0, shared: 0};
function isSmall(t){ return cull != null ? cull.isSmall(t) : t.health <= 9000; }
Events.on(EventType.UnitBulletDestroyEvent, e => {
    return $t1(e);
});

Events.on(ContentInitEvent, () => {
    let t = $Vars.content.block("synapse-tether");
    if(t != null) tBullet = t.shootType;
    let g = $Vars.content.block("synapse-gravemark");
    if(g != null){
        echo = new BasicBulletType(5.5, 24);
        echo.lifetime = 30; echo.width = 7; echo.height = 9; echo.collidesAir = true; echo.homingPower = 0.2; echo.homingRange = 90;
        echo.splashDamage = 14; echo.splashDamageRadius = 18;
        echo.frontColor = $Color.valueOf("f0e8ff"); echo.backColor = $Color.valueOf("8e72d0");
        echo.trailColor = $Color.valueOf("8e72d0"); echo.trailLength = 6; echo.trailWidth = 2;
        echo.hitEffect = Fx.hitBulletSmall; echo.despawnEffect = Fx.hitBulletSmall; echo.buildingDamageMultiplier = 0.2;
        echo.init();
        g.ammoTypes.each($f4);
        gBullets.add(echo);
        if(cull != null){ g.ammoTypes.each($f5); cull.bullets.add(echo); }
    }
});

module.exports = {wells: () => wells, links: () => links, echo: () => echo, stat: () => stat, overclock: oc, well: well};
function $t1(e){ try{ return $b1(e); }catch(err){ Log.err("[Synapse] gravemark: " + err); } }
function $b1(e){
        let b = e.bullet, u = e.unit;
        if(b == null || u == null || $Vars.net.client() || !gBullets.contains(b.type) || !isSmall(u.type)) return;
        let depth = b.type == echo ? (b.data || 0) : 0;
        if(depth >= G_JUMPS) return;
        let best = null, bd = G_R * G_R;
        $Units.nearby(u.team, u.x - G_R, u.y - G_R, G_R * 2, G_R * 2, o => {
            if(o == u || o.dead || !isSmall(o.type)) return;
            let d = o.dst2(u);
            if(d < bd){ bd = d; best = o; }
        });
        if(best == null) return;
        echo.create(b.owner, b.team, u.x, u.y, u.angleTo(best), -1, 1, 1, depth + 1);
        stat.echoes++;
    }
function $c2(R, MAX, BASE, PER, blk){ return () => extend(Building, {
        _t: 0, _b: 1,
        updateTile(){
            this._t += this.delta();
            if(this._t < 30) return;
            this._t = 0;
            let n = 0;
            if(this.efficiency > 0) $Units.nearbyEnemies(this.team, this.x - R, this.y - R, R * 2, R * 2, u => { if(u.within(this, R)) n++; });
            let boost = $Math.min(MAX, 1 + BASE + $Math.max(0, n - 1) * PER);
            this._b = n > 0 ? boost : 1;
            if(n <= 0) return;
            $Vars.indexer.eachBlock(this, R, $f6, $c7(boost));
        },
        drawSelect(){ Drawf.dashCircle(this.x, this.y, R, ocCol); },
        draw(){
            this.super$draw();
            if(this._b > 1){
                $Draw.z(Layer.effect);
                $Draw.color(ocCol, 0.35 + $Mathf.absin($Time.time, 6, 0.35));
                $Lines.stroke(1.5);
                $Lines.circle(this.x, this.y, blk.size * 2 + 4 + (this._b - 1) * blk.size * 1.5 + $Mathf.absin($Time.time, 4, 1.5));
                $Draw.reset();
            }
        }
    }); }
function $c3(b, r, w){ return u => {
            let d = u.dst(b);
            if(d > r || d < 2) return;
            let s = w.f * (1 - d / r) * $Time.delta / (1 + u.hitSize / 80);
            u.vel.add((b.x - u.x) / d * s, (b.y - u.y) / d * s);
        }; }
function $f4(item, bt){ return (gBullets.add(bt)); }
function $f5(item, bt){ return (cull.bullets.add(bt)); }
function $f6(b){ return (b.block instanceof Turret); }
function $c7(boost){ return b => b.applyBoost(boost, 40); }
})();
