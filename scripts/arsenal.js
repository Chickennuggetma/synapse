// v11.0: the war economy and the Event Horizon.
//
// WARSCRAP. Every enemy machine destroyed is salvaged: its wreckage goes straight to the core of the team that
// profits (the players' team; in PvP the team whose bullet made the kill). The haul grows with the square root of
// the victim's health - 2 from a Dagger, about 25 from a tier 5, 180 from a tier 10. Missiles, core units, the Spar
// and wildlife (flesh is not scrap) give nothing. A tier-10 wreck also holds a Titan Core one time in three.
//
// EVENT HORIZON. The turret's shell is tracked from the barrel (the build's handleBullet hook); where it lands a
// gravity well opens for six seconds. Every enemy unit within 24 blocks is dragged toward it (big units less,
// bosses hardly at all) and loses 3.5% of its current health a second; when the well collapses everything still
// inside loses 5% of its maximum health. Pull and damage are applied by the server; everyone draws the well.
const $Color = Color, $EventType = EventType, $Math = Math, $Mathf = Mathf, $Vars = Vars, $Time = Time, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Fill = Fill, $Angles = Angles, $Log = Log;
let data = {tier10: []};
try{ data = require("progress-data"); }catch(e){}
const VIOLET = $Color.valueOf("7a4dff"), LILAC = $Color.valueOf("c9b0ff"), DARK = $Color.valueOf("16101f"), SCRAP = $Color.valueOf("ffd37f");
const R = 190, LIFE = 360, BOSS = ["synapse-warmonger", "synapse-harbinger", "synapse-amalgam", "synapse-worldforge", "synapse-gulpo", "synapse-warhammer", "synapse-paragrim", "synapse-ice-mage", "synapse-radiance", "synapse-burning-god", "synapse-apache", "synapse-err", "synapse-octaplex", "synapse-culmination", "synapse-purple-francis"];
let warscrap = null, titanCore = null, horizon = null;
let bosses = new ObjectSet(), tier10 = new ObjectSet();
let shells = [], wells = [];

Events.on($EventType.ContentInitEvent, () => {
    $t1();
});
Events.on($EventType.WorldLoadEvent, () => { shells.length = 0; wells.length = 0; });

// ------------------------------------------------------------------ salvage
let popText = "", popX = 0, popY = 0, popTime = -999, popSum = 0;
function haul(u){ return $Math.round($Mathf.clamp($Math.sqrt(u.maxHealth) / 6, 1, 600)); }
function machine(u){
    let t = u.type;
    if(t instanceof MissileUnitType || u.spawnedByCore || t.name.indexOf("spar-") >= 0 || t.name.indexOf("wild-") >= 0) return false;
    if(u.team == Team.derelict) return false;
    return true;
}
function give(team, item, n){
    if(item == null || n <= 0) return;
    let core = team.core();
    if(core == null) return;
    core.items.add(item, $Math.min(n, core.getMaximumAccepted(item) - core.items.get(item)));
}
function salvage(u, to){
    if(to == null || to == u.team || !machine(u)) return;
    let n = haul(u), cores = 0;
    if(tier10.contains(u.type) && $Mathf.chance(0.34)) cores = 1;
    if(!$Vars.net.client()){
        give(to, warscrap, n);
        give(to, titanCore, cores);
    }
    if(!$Vars.headless && to == $Vars.player.team()){
        if($Time.time - popTime > 90) popSum = 0;
        popSum += n; popTime = $Time.time; popX = u.x; popY = u.y + u.hitSize / 2 + 6;
        popText = "+" + popSum + " Warscrap" + (cores > 0 ? "  +1 Titan Core" : "");
    }
}
Events.on($EventType.UnitDestroyEvent, e => {
    return $t2(e);
});
Events.on($EventType.UnitBulletDestroyEvent, e => {
    return $t3(e);
});

// ------------------------------------------------------------------ gravity wells
let open = new $Effect(40, 600, cons(e => {
    $Draw.color(LILAC, VIOLET, e.fin());
    $Lines.stroke(5 * e.fout() + 0.5);
    $Lines.circle(e.x, e.y, R * (1 - e.finpow()));
    $Draw.reset();
}));
let collapse = new $Effect(50, 900, cons(e => {
    $Draw.color($Color.white, VIOLET, e.fin());
    $Lines.stroke(9 * e.fout() + 0.5);
    $Lines.circle(e.x, e.y, 20 + R * 0.9 * e.finpow());
    $Draw.blend(Blending.additive);
    $Draw.alpha(0.5 * e.fout());
    $Fill.circle(e.x, e.y, 30 + 90 * e.finpow());
    $Draw.blend();
    $Angles.randLenVectors(e.id, 28, 30 + R * e.finpow(), new Floatc2({get: $c6(e)}));
    $Draw.reset();
}));

function pull(w, dt){
    Units.nearbyEnemies(w.team, w.x - R, w.y - R, R * 2, R * 2, cons($c7(w, dt)));
}
function crush(w){
    if(!$Vars.headless){
        collapse.at(w.x, w.y);
        $Effect.shake(14, 40, w.x, w.y);
        Sounds.explosionTitan.at(w.x, w.y, 0.7, 2);
    }
    if($Vars.net.client()) return;
    Units.nearbyEnemies(w.team, w.x - R, w.y - R, R * 2, R * 2, cons($c8(w)));
}

let acc = 0;
Events.run(Trigger.update, () => {
    return $t4();
});

Events.run(Trigger.draw, () => {
    $t5();
});

module.exports = {wells: wells, haul: haul};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] arsenal init: " + e); } }
function $b1(){
        warscrap = $Vars.content.item("synapse-warscrap");
        titanCore = $Vars.content.item("synapse-titan-core");
        BOSS.forEach($f9);
        (data.tier10 || []).forEach($f10);
        horizon = $Vars.content.block("synapse-event-horizon");
        if(horizon != null){
            horizon.buildType = prov($f11);
        }
    }
function $t2(e){ try{ return $b2(e); }catch(err){ $Log.err("[Synapse] salvage: " + err); } }
function $b2(e){
        let u = e.unit;
        if(u == null || warscrap == null || $Vars.state.rules.pvp) return;
        salvage(u, $Vars.state.rules.defaultTeam);
    }
function $t3(e){ try{ return $b3(e); }catch(err){ $Log.err("[Synapse] salvage: " + err); } }
function $b3(e){
        if(!$Vars.state.rules.pvp || e.unit == null || e.bullet == null || warscrap == null) return;
        salvage(e.unit, e.bullet.team);
    }
function $t4(){ try{ return $b4(); }catch(e){ $Log.err("[Synapse] arsenal: " + e); } }
function $b4(){
        if(!$Vars.state.isPlaying() || (shells.length == 0 && wells.length == 0)) return;
        for(let i = shells.length - 1; i >= 0; i--){
            let s = shells[i], b = s.b;
            if(b.isAdded() && b.id == s.id){ s.x = b.x; s.y = b.y; continue; }
            shells.splice(i, 1);
            wells.push({x: s.x, y: s.y, team: s.team, t: 0, seed: $Mathf.random(1000)});
            if(!$Vars.headless){ open.at(s.x, s.y); Sounds.shockwaveTower.at(s.x, s.y, 0.6, 1.4); }
        }
        acc += $Time.delta;
        let step = acc >= 3;
        for(let i = wells.length - 1; i >= 0; i--){
            let w = wells[i];
            w.t += $Time.delta;
            if(step) pull(w, acc);
            if(w.t >= LIFE){ crush(w); wells.splice(i, 1); }
        }
        if(step) acc = 0;
    }
function $t5(){ try{ $b5(); }catch(e){ $Draw.reset(); } }
function $b5(){
        if(wells.length > 0){
            $Draw.z(Layer.effect + 1);
            for(let i = 0; i < wells.length; i++){
                let w = wells[i], f = w.t / LIFE, grow = $Mathf.clamp(w.t / 30) * (1 - $Mathf.clamp((w.t - LIFE + 20) / 20) * 0.6);
                let core = (12 + 10 * f) * grow, spin = $Time.time * 3 + w.seed;
                // matter streaming in
                $Draw.color(VIOLET, LILAC, 0.3);
                for(let k = 0; k < 18; k++){
                    let ph = (($Time.time * 0.012 + k * 0.137 + w.seed) % 1), a = k * 47.3 + w.seed * 9 - ph * 140;
                    let rr = R * (1 - ph) * grow + core;
                    $Lines.stroke(2.2 * (1 - ph) + 0.4);
                    $Draw.alpha(0.25 + 0.6 * ph);
                    $Lines.lineAngle(w.x + $Angles.trnsx(a, rr), w.y + $Angles.trnsy(a, rr), a - 100, 8 + 16 * ph);
                }
                // reach of the well
                $Draw.color(VIOLET); $Draw.alpha(0.22);
                $Lines.stroke(1.2);
                $Lines.dashCircle(w.x, w.y, R * grow);
                // accretion rings and the dark core
                $Draw.alpha(1);
                for(let k = 0; k < 3; k++){
                    $Draw.color(k == 1 ? LILAC : VIOLET);
                    $Lines.stroke(3 - k * 0.7);
                    $Lines.arc(w.x, w.y, core + 5 + k * 5, 0.32, spin * (k % 2 == 0 ? 1 : -1.3) + k * 120);
                    $Lines.arc(w.x, w.y, core + 5 + k * 5, 0.32, spin * (k % 2 == 0 ? 1 : -1.3) + k * 120 + 180);
                }
                $Draw.color(LILAC); $Fill.circle(w.x, w.y, core + 2.5);
                $Draw.color(DARK); $Fill.circle(w.x, w.y, core);
            }
            $Draw.reset();
        }
        if($Time.time - popTime < 90 && popText != ""){
            let f = ($Time.time - popTime) / 90;
            $Draw.z(Layer.flyingUnit + 4);
            let font = Fonts.outline, fd = font.getData(), ints = font.usesIntegerPositions();
            let sx = fd.scaleX, sy = fd.scaleY;
            fd.setScale(0.34 / Scl.scl(1));
            font.setUseIntegerPositions(false);
            font.setColor(SCRAP.r, SCRAP.g, SCRAP.b, 1 - f * f);
            font.draw(popText, popX, popY + f * 10, Align.center);
            font.setColor($Color.white);
            fd.setScale(sx, sy);
            font.setUseIntegerPositions(ints);
            $Draw.reset();
        }
    }
function $c6(e){ return (x, y) => {
        $Lines.stroke(3 * e.fout());
        $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 6 + 18 * e.fout());
    }; }
function $c7(w, dt){ return u => {
        if(u.dead || u.type instanceof MissileUnitType) return;
        let dx = w.x - u.x, dy = w.y - u.y, d = $Math.sqrt(dx * dx + dy * dy);
        if(d > R + u.hitSize / 2) return;
        let boss = bosses.contains(u.type);
        if(d > 5){
            let k = (boss ? 0.06 : $Mathf.clamp(34 / u.hitSize, 0.22, 1)) * 0.42 * (1.15 - 0.6 * d / R) * dt;
            u.vel.add(dx / d * k, dy / d * k);
        }
        if(!$Vars.net.client()) u.damagePierce($Math.max(u.health * 0.035, 300) * dt / 60 * (boss ? 0.25 : 1));
    }; }
function $c8(w){ return u => {
        if(u.dead || !u.within(w.x, w.y, R * 0.7 + u.hitSize / 2)) return;
        u.damagePierce($Math.max(u.maxHealth * 0.05, 4000) * (bosses.contains(u.type) ? 0.2 : 1));
    }; }
function $f9(n){ let t = $Vars.content.unit(n); if(t != null) bosses.add(t); }
function $f10(n){ let t = $Vars.content.unit(n); if(t != null) tier10.add(t); }
function $f11(){ return (extend(ItemTurret.ItemTurretBuild, horizon, {
                handleBullet(b, ox, oy, ao){
                    this.super$handleBullet(b, ox, oy, ao);
                    if(b != null) shells.push({b: b, id: b.id, team: this.team, x: b.x, y: b.y});
                }
            })); }
