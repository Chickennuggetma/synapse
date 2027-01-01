// v13.0: the Ice Mage, Radiance and the Paragrim.
//
// ICE MAGE
//   Frost Nova (every ~5 s): a ball of cold flies at its target (sounds/freeze-attack.ogg) and bursts into a field of ice
//   (11 blocks): everything caught is ENTOMBED - frozen for good (Frozen + Entombed: cannot move or fire, takes a
//   twenty-fifth of the damage). Absolute Zero (every ~25 s with four or more enemies near, or when enraged): the frost
//   line's pillar (frost.js), entombing everything inside.
//   Bosses, the Cinder line and anything over 800k health are not entombed: they freeze for a few seconds and break out.
//   Entombed units are removed after 45 s once no camera is on them (in multiplayer: no player within 140 blocks), so
//   a long game does not fill up with statues. Removal is not a death: no wreck, no salvage.
// RADIANCE
//   Its field reaches 120 blocks and never switches off: 8 damage a second to every enemy unit and 6 to every enemy
//   building inside. Every 2.5 s (1.7 s enraged) it calls down three missiles from orbit on random targets in the
//   field: a red mark for 1.5 s, then a 9-block blast of 5200.
// PARAGRIM
//   Any unit (not a boss, not a missile, not a Spar or wild animal, not over 300k health) destroyed within 60 blocks of
//   a Paragrim that is its enemy rises half a second later as a WRAITH on the Paragrim's side: the same unit, at 60%
//   toughness and 80% damage, which fades after 30 s. At most 24 wraiths at once. Wraiths never rise again.
const $Color = Color, $EventType = EventType, $Vars = Vars, $Time = Time, $Groups = Groups, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Fill = Fill, $Angles = Angles, $Units = Units, $Math = Math, $Mathf = Mathf, $Layer = Layer;
let frost = null;
try{ frost = require("frost"); }catch(e){}
let kit = null;
try{ kit = require("kit"); }catch(e){}
const ICE = $Color.valueOf("a8e4ff"), ICED = $Color.valueOf("3a86c4"), SNOW = $Color.valueOf("f4fbff");
const GOLD = $Color.valueOf("ffd86b"), GOLDL = $Color.valueOf("fff0c0"), RED = $Color.valueOf("ff4a3c");
const SOUL = $Color.valueOf("b48cff");
const CINDER = ["cinder", "ember", "scoria", "clinker", "smelter", "furnace", "crucible", "foundry", "caldera", "vulcan"].map(n => "synapse-" + n);
const BOSSES = ["warmonger", "harbinger", "amalgam", "worldforge", "gulpo", "warhammer", "paragrim", "ice-mage", "radiance", "burning-god", "purple-francis", "john-mindustry", "apache", "octaplex", "err", "culmination"].map(n => "synapse-" + n);
let MAGE = null, RAD = null, PARA = null, FROZEN = null, TOMB = null, WRAITH = null, enraged = null;
let mages = [], rads = [], paras = [];
let st = {}, orbs = [], tombs = {}, missiles = [], wraiths = {}, scan = 0, slow = 0;
const FIELD = 960, NOVA_R = 88;

Events.on($EventType.ContentInitEvent, () => {
    MAGE = $Vars.content.unit("synapse-ice-mage"); RAD = $Vars.content.unit("synapse-radiance"); PARA = $Vars.content.unit("synapse-paragrim");
    FROZEN = $Vars.content.statusEffect("synapse-frozen"); TOMB = $Vars.content.statusEffect("synapse-entombed");
    WRAITH = $Vars.content.statusEffect("synapse-wraith"); enraged = $Vars.content.statusEffect("synapse-enraged");
});
Events.on($EventType.WorldLoadEvent, () => {
    mages.length = 0; rads.length = 0; paras.length = 0; orbs.length = 0; missiles.length = 0;
    for(let k in st) delete st[k]; for(let k in tombs) delete tombs[k]; for(let k in wraiths) delete wraiths[k];
});
function srv(){ return !$Vars.net.client(); }
function isBoss(u){ return BOSSES.indexOf(u.type.name) >= 0 || u.isBoss(); }
function rage(u){ return enraged != null && u.hasEffect(enraged); }
function sound(name, x, y, vol, pitch){ $t1(name, x, y, pitch, vol); }

// ------------------------------------------------------------------ entombing
function breaksOut(u){ return isBoss(u) || CINDER.indexOf(u.type.name) >= 0 || u.maxHealth > 800000; }
function entomb(u){
    if(!srv() || u == null || u.dead || FROZEN == null || u.type instanceof MissileUnitType) return;
    if(u.type.immunities.contains(FROZEN)) return;
    if(breaksOut(u)){
        let d = isBoss(u) ? 150 : 300;
        if(!u.hasEffect(FROZEN) || u.getDuration(FROZEN) < d) u.apply(FROZEN, d);
        return;
    }
    u.apply(FROZEN, 6e7);
    if(TOMB != null) u.apply(TOMB, 6e7);
    u.vel.setZero();
    if(tombs[u.id] == null) tombs[u.id] = $Time.time;
}
function watched(u){
    if($Vars.headless || $Vars.net.active()){
        let seen = false;
        $Groups.player.each(cons(p => { if(!seen && p.within(u.x, u.y, 1120)) seen = true; }));
        if(seen) return true;
        if($Vars.headless) return false;
    }
    Core.camera.bounds(Tmp.r1);
    return Tmp.r1.grow(240).contains(u.x, u.y);
}

let novaFx = new $Effect(55, 400, cons(e => {
    let r = e.rotation;
    $Draw.color(SNOW, ICE, e.fin());
    $Lines.stroke(6 * e.fout() + 0.5);
    $Lines.circle(e.x, e.y, r * (0.3 + 0.9 * e.finpow()));
    $Draw.alpha(0.35 * e.fout());
    $Fill.circle(e.x, e.y, r * e.finpow());
    $Draw.color(ICE, ICED, e.fin());
    for(let k = 0; k < 10; k++){
        let a = k * 36 + e.id % 36, d = r * (0.25 + 0.75 * e.finpow());
        $Draw.alpha(e.fout());
        $Fill.poly(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), 4, 4 + 7 * e.fout(), a);
    }
    $Draw.reset();
}));
let shatterFx = new $Effect(40, cons(e => {
    $Draw.color(SNOW, ICE, e.fin());
    $Angles.randLenVectors(e.id, 12, e.rotation * 1.4 * e.finpow(), new Floatc2({get: $c7(e)}));
    $Draw.reset();
}));

function castNova(u, tx, ty){
    orbs.push({team: u.team, x: u.x, y: u.y, tx: tx, ty: ty, t: 0});
    sound("freeze-attack", u.x, u.y, 1.4, 1);
}
function burst(o){
    if(!$Vars.headless){ novaFx.at(o.x, o.y, NOVA_R); $Effect.shake(5, 20, o.x, o.y); }
    if(!srv()) return;
    $Units.nearbyEnemies(o.team, o.x - NOVA_R, o.y - NOVA_R, NOVA_R * 2, NOVA_R * 2, cons($c8(o)));
    $Vars.indexer.allBuildings(o.x, o.y, NOVA_R, cons($c9(o)));
}
function mage(u, s, dt){
    s.cd -= dt * (rage(u) ? 1.5 : 1); s.ult -= dt;
    if(u.disarmed) return;
    let t = null;
    if(u.isPlayer()){ if(u.isShooting && s.cd <= 0){ castNova(u, u.aimX, u.aimY); s.cd = 300; } return; }
    t = $Units.closestTarget(u.team, u.x, u.y, 560, $f10, $f11);
    if(t == null) return;
    if(s.ult <= 0 && frost != null){
        let near = 0;
        $Units.nearbyEnemies(u.team, t.getX() - 200, t.getY() - 200, 400, 400, cons(o => { if(!o.dead) near++; }));
        if(near >= 4 || rage(u)){
            frost.call("zero", u, 9, t.getX(), t.getY(), 0.12, entomb);
            s.ult = 1500; s.cd = $Math.max(s.cd, 120);
            return;
        }
    }
    if(s.cd <= 0){ castNova(u, t.getX(), t.getY()); s.cd = 300 + $Mathf.random(60); }
}

// ------------------------------------------------------------------ Radiance
let boomFx = new $Effect(50, 500, cons(e => {
    $Draw.color(GOLDL, RED, e.fin());
    $Lines.stroke(7 * e.fout() + 0.5);
    $Lines.circle(e.x, e.y, 10 + 70 * e.finpow());
    $Draw.blend(Blending.additive);
    $Draw.alpha(0.6 * e.fout());
    $Fill.circle(e.x, e.y, 18 + 46 * e.finpow());
    $Draw.blend();
    $Draw.reset();
}));
function radiance(u, s, dt){
    let R = FIELD;
    s.tick += dt; s.cd -= dt * (rage(u) ? 1.5 : 1);
    if(s.tick >= 30 && srv()){
        s.tick = 0;
        $Units.nearbyEnemies(u.team, u.x - R, u.y - R, R * 2, R * 2, cons($c12(u, R)));
        $Vars.indexer.allBuildings(u.x, u.y, R, cons($c13(u)));
    }
    if(s.cd <= 0 && srv()){
        s.cd = 150;
        let pool = [];
        $Units.nearbyEnemies(u.team, u.x - R, u.y - R, R * 2, R * 2, cons($c14(u, R, pool)));
        if(pool.length < 3) $Vars.indexer.allBuildings(u.x, u.y, R, cons($c15(u, pool)));
        for(let k = 0; k < 3 && pool.length > 0; k++){
            let tg = pool[$Math.floor($Math.random() * pool.length)];
            missiles.push({team: u.team, x: tg.getX() + $Mathf.range(24), y: tg.getY() + $Mathf.range(24), t: 0, delay: 90 + k * 12, seed: $Mathf.random(360)});
        }
        if(!$Vars.headless && pool.length > 0) Sounds.shootMissileLarge.at(u.x, u.y, 0.6, 1.2);
    }
}
function impact(m){
    if(!$Vars.headless){ boomFx.at(m.x, m.y); Fx.reactorExplosion.at(m.x, m.y); $Effect.shake(5, 18, m.x, m.y); Sounds.explosionArtillery.at(m.x, m.y, 0.9, 1.2); }
    if(srv()) Damage.damage(m.team, m.x, m.y, 72, 5200, true, true);
}

// ------------------------------------------------------------------ Paragrim
let riseFx = new $Effect(40, cons(e => {
    $Draw.color(SOUL, $Color.white, e.fout() * 0.5);
    $Lines.stroke(3 * e.fout());
    $Lines.circle(e.x, e.y, 6 + e.rotation * e.finpow());
    $Angles.randLenVectors(e.id, 10, e.rotation * e.fin(), new Floatc2({get: $c16(e)}));
    $Draw.reset();
}));
function wraithCount(){ let n = 0; for(let k in wraiths) n++; return n; }
Events.on($EventType.UnitDestroyEvent, e => {
    return $t3(e);
});

// ------------------------------------------------------------------ update / draw
function tick(){
    let dt = $Math.min($Time.delta, 3);
    if((scan -= $Time.delta) <= 0){
        scan = 30; mages.length = 0; rads.length = 0; paras.length = 0;
        $Groups.unit.each(cons($f17));
    }
    for(let i = 0; i < mages.length; i++){ let u = mages[i]; if(u.dead) continue; let s = st[u.id] || (st[u.id] = {cd: 200, ult: 600}); mage(u, s, dt); }
    for(let i = 0; i < rads.length; i++){ let u = rads[i]; if(u.dead) continue; let s = st[u.id] || (st[u.id] = {cd: 120, tick: 0}); radiance(u, s, dt); }
    for(let i = orbs.length - 1; i >= 0; i--){
        let o = orbs[i], d = $Mathf.dst(o.x, o.y, o.tx, o.ty);
        o.t += dt;
        if(d <= 9 * dt || o.t > 160){ o.x = o.tx; o.y = o.ty; burst(o); orbs.splice(i, 1); continue; }
        o.x += (o.tx - o.x) / d * 9 * dt; o.y += (o.ty - o.y) / d * 9 * dt;
    }
    for(let i = missiles.length - 1; i >= 0; i--){ let m = missiles[i]; m.t += dt; if(m.t >= m.delay){ impact(m); missiles.splice(i, 1); } }
    if((slow += $Time.delta) >= 60){
        slow = 0;
        for(let k in tombs){
            let u = $Groups.unit.getByID(+k);
            if(u == null || u.dead || (TOMB != null && !u.hasEffect(TOMB))){ delete tombs[k]; continue; }
            if($Time.time - tombs[k] > 2700 && srv() && !watched(u)){ delete tombs[k]; u.remove(); }
        }
        for(let k in wraiths){
            let u = $Groups.unit.getByID(+k);
            if(u == null || u.dead){ delete wraiths[k]; continue; }
            if($Time.time > wraiths[k] && srv()){ delete wraiths[k]; riseFx.at(u.x, u.y, u.hitSize); u.remove(); }
        }
        for(let k in st){ if($Groups.unit.getByID(+k) == null) delete st[k]; }
    }
}
Events.run(Trigger.update, () => { $t4(); });

Events.run(Trigger.draw, () => {
    $t5();
});

module.exports = {tombs: tombs, wraiths: wraiths, missiles: missiles, entomb: entomb, nova: castNova};
function $t1(name, x, y, pitch, vol){ try{ $b1(name, x, y, pitch, vol); }catch(e){} }
function $b1(name, x, y, pitch, vol){ if(kit != null && !$Vars.headless) kit.sound(name).at(x, y, pitch || 1, vol || 1); }
function $t2(b){ try{ $b2(b); }catch(e){} }
function $b2(b){ require("bstatus").apply(b, "frozen", 600); }
function $t3(e){ try{ return $b3(e); }catch(err){ Log.err("[Synapse] paragrim: " + err); } }
function $b3(e){
        let u = e.unit;
        if(u == null || paras.length == 0 || !srv()) return;
        if(wraiths[u.id] != null){ delete wraiths[u.id]; return; }
        if(u.type instanceof MissileUnitType || isBoss(u) || u.maxHealth > 300000 || u.spawnedByCore) return;
        if(u.type.name.indexOf("spar-") >= 0 || u.type.name.indexOf("wild-") >= 0) return;
        if(WRAITH != null && u.hasEffect(WRAITH)) return;
        let p = null;
        for(let i = 0; i < paras.length; i++){ let q = paras[i]; if(!q.dead && q.team != u.team && q.within(u, 480)){ p = q; break; } }
        if(p == null || wraithCount() >= 24) return;
        let t = u.type, x = u.x, y = u.y, team = p.team, rot = u.rotation;
        $Time.run(30, $c18(team, t, x, y, rot));
    }
function $t4(){ try{ $b4(); }catch(e){ Log.err("[Synapse] bosses13: " + e); } }
function $b4(){ if(MAGE != null && $Vars.state.isPlaying()) tick(); }
function $t5(){ try{ $b5(); }catch(e){ $Draw.blend(); $Draw.reset(); } }
function $b5(){
        if(rads.length > 0){
            for(let i = 0; i < rads.length; i++){
                let u = rads[i]; if(u.dead) continue;
                $Draw.z($Layer.floor + 0.5);
                $Draw.blend(Blending.additive);
                $Draw.color(GOLD, 0.05 + $Mathf.absin($Time.time, 40, 0.02));
                $Fill.circle(u.x, u.y, FIELD);
                $Draw.blend();
                $Draw.z($Layer.effect);
                $Draw.color(GOLD, 0.35); $Lines.stroke(2.2);
                $Lines.dashCircle(u.x, u.y, FIELD);
                let ph = ($Time.time * 0.004) % 1;
                $Draw.color(GOLDL, 0.25 * (1 - ph)); $Lines.stroke(3);
                $Lines.circle(u.x, u.y, 60 + (FIELD - 60) * ph);
                $Draw.color(GOLD, 0.3);
                for(let k = 0; k < 6; k++){ let a = $Time.time * 0.3 + k * 60; $Lines.arc(u.x, u.y, FIELD - 12, 0.04, a); }
            }
        }
        if(missiles.length > 0){
            $Draw.z($Layer.effect + 0.5);
            for(let i = 0; i < missiles.length; i++){
                let m = missiles[i], k = $Mathf.clamp(m.t / m.delay);
                $Draw.color(RED, 0.4 + 0.6 * $Mathf.absin($Time.time, 3, 1)); $Lines.stroke(2);
                $Lines.circle(m.x, m.y, 72 * (1.4 - 0.4 * k));
                $Lines.poly(m.x, m.y, 4, 14 * (1.2 - 0.5 * k), $Time.time * 2);
                if(k > 0.55){                                    // the missile coming down
                    let f = (k - 0.55) / 0.45, h = 520 * (1 - f), a = 70 + m.seed % 40;
                    let mx = m.x + $Angles.trnsx(a, h), my = m.y + $Angles.trnsy(a, h);
                    $Draw.color(GOLDL); $Lines.stroke(5);
                    $Lines.line(mx, my, mx + $Angles.trnsx(a, 46), my + $Angles.trnsy(a, 46));
                    $Draw.color(RED, 0.6); $Lines.stroke(9);
                    $Lines.line(mx + $Angles.trnsx(a, 46), my + $Angles.trnsy(a, 46), mx + $Angles.trnsx(a, 120), my + $Angles.trnsy(a, 120));
                }
            }
        }
        if(orbs.length > 0){
            $Draw.z($Layer.flyingUnit + 1);
            for(let i = 0; i < orbs.length; i++){
                let o = orbs[i];
                $Draw.color(ICED, 0.6); $Fill.circle(o.x, o.y, 15);
                $Draw.color(ICE); $Fill.circle(o.x, o.y, 11);
                $Draw.color(SNOW); $Fill.circle(o.x, o.y, 6);
                $Draw.color(ICE, 0.7); $Lines.stroke(2);
                for(let k = 0; k < 3; k++) $Lines.arc(o.x, o.y, 20, 0.2, $Time.time * 6 + k * 120);
            }
        }
        let any = false;
        for(let k in wraiths){ any = true; break; }
        if(any){
            $Draw.z($Layer.flyingUnit + 0.5);
            $Draw.blend(Blending.additive);
            for(let k in wraiths){
                let u = $Groups.unit.getByID(+k);
                if(u == null || u.dead) continue;
                let ic = u.type.fullIcon;
                $Draw.color(SOUL, 0.3 + $Mathf.absin($Time.time + u.id, 8, 0.15));
                $Draw.rect(ic, u.x, u.y, ic.width * ic.scl() * 1.08, ic.height * ic.scl() * 1.08, u.rotation - 90);
            }
            $Draw.blend();
        }
        $Draw.reset();
    }
function $t6(team, t, x, y, rot){ try{ return $b6(team, t, x, y, rot); }catch(err){} }
function $b6(team, t, x, y, rot){
                if(!$Units.canCreate(team, t)) return;
                let w = t.spawn(team, x, y);
                w.rotation = rot;
                if(WRAITH != null) w.apply(WRAITH, 1800);
                wraiths[w.id] = $Time.time + 1800;
                riseFx.at(x, y, $Math.max(16, t.hitSize));
            }
function $c7(e){ return (x, y) => { $Fill.poly(e.x + x, e.y + y, 3, 2 + 4 * e.fout(), $Mathf.angle(x, y)); }; }
function $c8(o){ return u => {
        if(!u.dead && u.within(o.x, o.y, NOVA_R + u.hitSize / 2)){ if(breaksOut(u)) u.damagePierce(6000); entomb(u); }
    }; }
function $c9(o){ return b => {
        if(b.team != o.team && !b.dead){ b.damage(o.team, 1500); $t2(b); }
    }; }
function $f10(o){ return (!o.dead); }
function $f11(b){ return (true); }
function $c12(u, R){ return o => { if(!o.dead && o.within(u, R)) o.damagePierce(4); }; }
function $c13(u){ return b => { if(b.team != u.team && !b.dead) b.damage(u.team, 3); }; }
function $c14(u, R, pool){ return o => { if(!o.dead && o.within(u, R) && pool.length < 60) pool.push(o); }; }
function $c15(u, pool){ return b => { if(b.team != u.team && !b.dead && pool.length < 60 && $Mathf.chance(0.3)) pool.push(b); }; }
function $c16(e){ return (x, y) => { $Fill.circle(e.x + x, e.y + y + e.fin() * 14, 2.5 * e.fout()); }; }
function $f17(u){
            if(u.dead) return;
            if(u.type == MAGE) mages.push(u); else if(u.type == RAD) rads.push(u); else if(u.type == PARA) paras.push(u);
            if(TOMB != null && tombs[u.id] == null && u.hasEffect(TOMB)) tombs[u.id] = $Time.time;     // a loaded save
        }
function $c18(team, t, x, y, rot){ return () => {
            return $t6(team, t, x, y, rot);
        }; }
