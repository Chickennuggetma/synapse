// v14.18: script side of the Ascendant-era turrets (tools/gen_v129.py).
//  * Swarmbane: every hit on a drone or nano mote (swarm.js) also strips a tenth of its health.
//  * Aegis Array: intercepts call-down strikes aimed inside its dome (the check lives in skyfall.js, which asks
//    this module through intercept()).
const $Color = Color, $Draw = Draw, $Lines = Lines, $EventType = EventType, $Time = Time, $Math = Math, $Log = Log, $Vars = Vars;
(function(){
const TD = require("turrets-data"), kit = require("kit");
let swarm = null;   // v14.63: drones retired (swarm.js not loaded)
let AEG = null, cd = {};
const CY = $Color.valueOf("8ae4ff");
const FX = {
    dome: new Effect(30, 900, cons(e => {
        $Draw.color($Color.white, CY, e.fin()); $Draw.alpha(e.fout());
        $Lines.stroke(4 * e.fout()); $Lines.poly(e.x, e.y, 6, e.rotation * (0.6 + e.finpow() * 0.6), 30);
        $Lines.stroke(1.5 * e.fout()); $Lines.poly(e.x, e.y, 6, e.rotation * (0.3 + e.finpow() * 0.4), 0);
        $Draw.reset();
    })),
    beam: new Effect(18, 1200, cons(e => {
        let d = e.data; if(d == null) return;
        $Draw.color(CY, $Color.white, e.fin()); $Draw.alpha(e.fout()); $Lines.stroke(3 * e.fout()); $Lines.line(e.x, e.y, d.x, d.y);
        Fill.circle(d.x, d.y, 6 * e.fout()); $Draw.reset();
    }))
};
Events.on($EventType.ContentInitEvent, () => {
    $t1();
});
Events.on($EventType.WorldLoadEvent, () => { cd = {}; });

// v14.20: ablative plating - no single hit may take more than `cap` of the block's maximum health. The build class is
// swapped for one whose damage() clamps the amount (all damage paths - bullets, splash, call-downs - end in damage(float)).
let led = {};                 // building id -> {t: window start, d: damage taken in it}
Events.on($EventType.WorldLoadEvent, () => { led = {}; });
Events.on($EventType.BlockDestroyEvent, e => { $t2(e); });
function clamp(build, a, cap, rate){
    let m = build.maxHealth, now = $Time.time, r = led[build.id];
    if(r == null || now - r.t >= 30){ r = led[build.id] = {t: now, d: 0}; }
    let room = $Math.max(0, m * rate * 0.5 - r.d);           // half-second windows
    let v = $Math.min(a, m * cap, room);
    r.d += v;
    return v;
}
function ablative(blk, spec){
    let cap = spec.length ? spec[0] : spec, rate = spec.length ? spec[1] : 1;
    let C = null;
    if(blk instanceof PointDefenseTurret) C = PointDefenseTurret.PointDefenseBuild;
    else if(blk instanceof LaserTurret) C = LaserTurret.LaserTurretBuild;
    else if(blk instanceof ItemTurret) C = ItemTurret.ItemTurretBuild;
    else if(blk instanceof PowerTurret) C = PowerTurret.PowerTurretBuild;
    else if(blk instanceof MendProjector) C = MendProjector.MendBuild;
    else if(blk instanceof Wall) C = Wall.WallBuild;
    if(C == null){ $Log.warn("[Synapse] ablative: no build class for " + blk.name); return; }
    blk.buildType = prov(() => extend(C, blk, {
        damage(a, b, c){
            if(c !== undefined) return this.super$damage(a, b, c);
            if(b !== undefined){ if(typeof a == "number") return this.super$damage(a, b); return this.super$damage(a, b); }
            return this.super$damage(clamp(this, a, cap, rate));
        }
    }));
}
Events.on($EventType.ContentInitEvent, () => {
    $t3();
});

// true when an enemy (to `team`) Aegis Array with a charge covers (x, y): the charge is spent and the strike is stopped
function intercept(team, x, y){
    if(AEG == null) return false;
    let found = null;
    $Vars.state.teams.getActive().each(cons(td => {
        if(found != null || td.team == team) return;
        $Vars.indexer.eachBlock(td.team, x, y, TD.aegis.range, boolf($f4),
            cons(b => { if(found == null) found = b; }));
    }));
    if(found == null) return false;
    cd[found.pos()] = $Time.time + TD.aegis.cooldown;
    FX.dome.at(x, y, 60); FX.beam.at(found.x, found.y, 0, {x: x, y: y});
    Sounds.shootLaser.at(found.x, found.y, 1.4, 0.8);
    return true;
}
// v14.72: orbital / call-down strikes (skyfall, orbital beams, the Orbital line) obey two rules:
//  * a strike aimed inside an enemy shield projector's (ForceProjector family) active shield is nullified - the shield
//    takes the hit as buildup (it can break); also the Aegis Array as before;
//  * a strike can't pass over walls: if the line from the caller to the aim point crosses an enemy wall, the strike
//    lands on that wall instead.
// sky(team, sx, sy, x, y, dmg) -> null (stopped) or a Vec2 with where it lands.
const FP = Packages.mindustry.world.blocks.defense.ForceProjector, WALL = Packages.mindustry.world.blocks.defense.Wall;
let skyStats = {shield: 0, wall: 0};
function shieldAt(team, x, y){
    let found = null;
    $Vars.state.teams.getActive().each(cons(td => {
        if(found != null || td.team == team) return;
        $Vars.indexer.eachBlock(td.team, x, y, 900, boolf($c5(x, y)),
            cons(b => { if(found == null) found = b; }));
    }));
    return found;
}
function sky(team, sx, sy, x, y, dmg){
    if(intercept(team, x, y)) return null;
    let out = new Vec2(x, y);
    if(sx != null && sy != null){
        let hitW = null;
        World.raycastEachWorld(sx, sy, x, y, (cx, cy) => {
            let b = $Vars.world.build(cx, cy);
            if(b != null && b.team != team && b.block instanceof WALL){ hitW = b; return true; }
            return false;
        });
        if(hitW != null){ out.set(hitW.x, hitW.y); skyStats.wall++; }
    }
    let sh = shieldAt(team, out.x, out.y);
    if(sh != null){
        sh.buildup += $Math.max(0, dmg || 0);
        Fx.absorb.at(out.x, out.y); Fx.shieldBreak.at(out.x, out.y, 24, sh.team.color);
        skyStats.shield++;
        return null;
    }
    return out;
}
module.exports = {intercept: intercept, ablative: ablative, sky: sky, skyStats: () => skyStats, shieldAt: shieldAt};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] turrets init: " + e); } }
function $b1(){
        AEG = $Vars.content.block(TD.aegis.block);
        let sb = $Vars.content.block(TD.swarmbane.block);
        if(sb != null && sb.ammoTypes != null && swarm != null){
            sb.ammoTypes.values().toSeq().each(cons($f6));
        }
    }
function $t2(e){ try{ $b2(e); }catch(err){} }
function $b2(e){ if(e.tile.build != null) delete led[e.tile.build.id]; }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] ablative: " + e); } }
function $b3(){ for(let n in (TD.ablative || {})){ let b = $Vars.content.block(n); if(b != null) ablative(b, TD.ablative[n]); } }
function $f4(b){ return (b.block == AEG && b.efficiency > 0 && (cd[b.pos()] || 0) <= $Time.time); }
function $c5(x, y){ return b => b.block instanceof FP && !b.broken && b.efficiency > 0 && b.within(x, y, b.realRadius()); }
function $f6(bt){
                let hit = $f7;
                kit.onHit(bt, hit);
                if(bt.fragBullet != null) kit.onHit(bt.fragBullet, hit);
            }
function $f7(b, u){ if(!$Vars.net.client() && u != null && !u.dead && swarm != null && swarm.drones.contains(u.type)) u.damagePierce(u.maxHealth * TD.swarmbane.frac); }
})();
