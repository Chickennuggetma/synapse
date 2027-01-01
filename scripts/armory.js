const $Color = Color, $Vars = Vars, $Draw = Draw, $Layer = Layer, $Lines = Lines, $Angles = Angles, $Fill = Fill, $Fx = Fx, $Mathf = Mathf, $Units = Units, $Tmp = Tmp, $StatusEffects = StatusEffects, $Math = Math;
let vis = require("vis");
// v7.0: new weapon types for the strike, miasma and sniper lines.
//  * Glaive (Gyrfalcon): a spinning crescent blade flies out, cuts everything on its path and returns to its rack.
//  * Escort drones (Condor): its bays launch three drones that circle the target and zap it with arcs for 8 s.
//  * Harpoon (Lammergeier): a barbed harpoon on a cable; small prey is reeled in, big prey is held and shocked.
//  * Prism lance (Simurgh): each lance beam splits at the prism into two weaker side beams.
//  * Laser sight (sniper tanks): a thin ice-blue line from the muzzle while the rifle aims or charges;
//    from the Deadeye up, shots execute targets below a third of their health.
//  * Jaws (Miasma line): a bite that clamps the prey in place for a moment; Tongue: a sticky tongue that reels prey
//    in toward the maw while draining it; Maw (Contagion, Pandemic): every 11 s inhales enemies in a cone in front.
let kit = require("kit");
let war = require("sparwar");
const AMB = $Color.valueOf("ffcf6b"), ICEC = $Color.valueOf("8cd8ff"), TOX = $Color.valueOf("b6e04a"), FLESH = $Color.valueOf("c06a7a");
let glaives = [], drones = [], tethers = [], tongues = [], T = {}, timer = 0, mawCd = {};
let EXEC = new ObjectSet(), SIDE = null;

function wpn(unit, suffix){ let t = $Vars.content.unit("synapse-" + unit); if(t == null) return null; let r = null; t.weapons.each(cons(w => { if(w.name == "synapse-" + unit + "-" + suffix) r = w; })); return r; }
function enemyOk(o, team){ return o != null && o.team != team && !war.isProtected(o) && !o.dead; }

Events.on(EventType.ContentInitEvent, () => {
    $t1();
});
Events.on(EventType.WorldLoadEvent, () => { glaives = []; drones = []; tethers = []; tongues = []; mawCd = {}; });

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client()) return;
    $t2();
});

// ---------------------------------------------------------------- drawing (kept defensive: no throwing in draw)
let tmpM = new Vec2();
Events.run(Trigger.draw, () => {
    $t3();
});

// sniper laser sights: drawn while the rifle aims at something or charges
kit.overlay(w => w.name != null && /synapse-(spotter|marksman|longshot|arbalest|ballista|deadeye|overwatch|farsight|executioner|meridian)-rifle$/.test(w.name), (u, m, x, y, rot, prog) => {
    if(!u.isShooting && !m.charging) return;
    let len = u.type.maxRange, a = m.charging ? 0.9 : 0.35;
    $Draw.z($Layer.bullet - 1);
    $Draw.color(ICEC, a); $Lines.stroke(m.charging ? 1.4 : 0.7);
    let sx = x + $Angles.trnsx(rot, m.weapon.shootY), sy = y + $Angles.trnsy(rot, m.weapon.shootY);
    $Lines.line(sx, sy, sx + $Angles.trnsx(rot, len), sy + $Angles.trnsy(rot, len));
    $Draw.color($Color.white, a); $Fill.circle(sx + $Angles.trnsx(rot, len), sy + $Angles.trnsy(rot, len), 1.5);
    $Draw.reset();
});

module.exports = {glaives: () => glaives.length, drones: () => drones.length, tethers: () => tethers.length, tongues: () => tongues.length};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] armory init: " + e); } }
function $b1(){
        ["contagion", "pandemic"].forEach($f4);
        // glaive: the weapon fires an invisible carrier; the script throws the real blade
        let g = wpn("gyrfalcon", "glaive");
        if(g != null) kit.onSpawn(g.bullet, $f5);
        let bay = wpn("condor", "bay");
        if(bay != null) kit.onSpawn(bay.bullet, $f6);
        let hp = wpn("lammergeier", "harpoon");
        if(hp != null) kit.onHit(hp.bullet, $f7);
        // prism: the Simurgh lance splits into two side beams (a copy of the lance bullet at 40% damage)
        let lance = wpn("simurgh", "lance");
        if(lance != null){
            SIDE = lance.bullet.copy(); SIDE.damage *= 0.4; SIDE.length *= 0.75; SIDE.width *= 0.6; SIDE.chargeEffect = $Fx.none;
            kit.onSpawn(lance.bullet, $f8);
        }
        // execution: Deadeye and up
        ["deadeye", "overwatch", "farsight", "executioner", "meridian"].forEach($f9);
        // miasma jaws and tongues
        ["mote", "wisp", "haze", "miasma", "pall", "blight", "pestis", "plague", "contagion", "pandemic"].forEach($f10);
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] armory: " + e); } }
function $b2(){
        let dt = Time.delta;
        for(let i = glaives.length - 1; i >= 0; i--){
            let g = glaives[i]; g.t += dt; g.spin += dt * 24;
            let o = g.owner, back = g.t > g.out;
            if(back){
                if(o == null || o.dead){ glaives.splice(i, 1); continue; }
                g.a = $Angles.angle(g.x, g.y, o.x, o.y);
                if($Mathf.dst(g.x, g.y, o.x, o.y) < 14){ glaives.splice(i, 1); continue; }
                if(!g.cleared){ g.hit.clear(); g.cleared = true; }
            }
            g.x += $Angles.trnsx(g.a, g.speed * dt); g.y += $Angles.trnsy(g.a, g.speed * dt);
            $Units.nearbyEnemies(g.team, g.x, g.y, 22, cons($c11(g)));
            if(g.t > g.out * 3) glaives.splice(i, 1);
        }
        for(let i = drones.length - 1; i >= 0; i--){
            let d = drones[i]; d.life -= dt; d.a += dt * 3;
            let t = d.tgt;
            if(d.life <= 0 || t == null || !t.isValid() || (t.dead === true)){ $Fx.smokeCloud.at(d.x, d.y); drones.splice(i, 1); continue; }
            let tx = t.x + $Angles.trnsx(d.a, 60), ty = t.y + $Angles.trnsy(d.a, 60);
            d.x = $Mathf.lerpDelta(d.x, tx, 0.08); d.y = $Mathf.lerpDelta(d.y, ty, 0.08);
            if((d.cd -= dt) <= 0){
                d.cd = 30;
                Lightning.create(d.team, AMB, 110, d.x, d.y, $Angles.angle(d.x, d.y, t.x, t.y), 7);
            }
        }
        for(let i = tethers.length - 1; i >= 0; i--){
            let h = tethers[i]; h.life -= dt;
            let o = h.owner, t = h.tgt;
            if(h.life <= 0 || o == null || o.dead || t == null || t.dead || !t.isAdded()){ tethers.splice(i, 1); continue; }
            let small = t.hitSize < o.hitSize * 0.6;
            if(small){ t.impulseNet($Tmp.v1.set(o.x - t.x, o.y - t.y).setLength(t.mass() * 0.6 * dt)); }
            else{ t.apply($StatusEffects.slow, 20); if($Math.floor(h.life) % 30 < dt){ t.damagePierce((500) * 0.95 /*v86*/); Lightning.create(o.team, AMB, 120, t.x, t.y, $Math.random() * 360, 6); } }
            if($Mathf.dst(o.x, o.y, t.x, t.y) > 700) tethers.splice(i, 1);
        }
        for(let i = tongues.length - 1; i >= 0; i--){
            let h = tongues[i]; h.life -= dt;
            let o = h.owner, t = h.tgt;
            if(h.life <= 0 || o == null || o.dead || t == null || t.dead || !t.isAdded()){ tongues.splice(i, 1); continue; }
            if(t.hitSize < o.hitSize * 1.2) t.impulseNet($Tmp.v1.set(o.x - t.x, o.y - t.y).setLength(t.mass() * 0.45 * dt));
            if($Math.floor(h.life) % 20 < dt){ let d = $Math.min(t.health, 60 + $Math.min(t.maxHealth * 0.006, o.maxHealth * 0.01)); t.damagePierce((d) * 0.95 /*v86*/); o.heal(d * 0.5); }   // v14.62: capped by the user's own size (bosses lost 1.8%/s to a T6)
        }
        if((timer += dt) >= 10){
            timer = 0;
            if(false) vis.ofTypes([T.contagion, T.pandemic], $f12);
        }
    }
function $t3(){ try{ $b3(); }catch(e){ $Draw.reset(); } }
function $b3(){
        $Draw.z($Layer.flyingUnit + 1);
        glaives.forEach($f13);
        drones.forEach($f14);
        $Draw.z($Layer.bullet);
        tethers.forEach($f15);
        tongues.forEach($f16);
        $Draw.reset();
    }
function $f4(n){ return (T[n] = $Vars.content.unit("synapse-" + n)); }
function $f5(b){
            if($Vars.net.client() || b.owner == null) return;
            b.remove(); glaives.push({x: b.x, y: b.y, a: b.rotation(), owner: b.owner, team: b.team, t: 0, out: 46, speed: 8, hit: new IntSet(), spin: 0});
        }
function $f6(b){
            if($Vars.net.client() || b.owner == null) return;
            b.remove(); let o = b.owner, tgt = $Units.closestTarget(o.team, o.x, o.y, 460, $c17(o), $f18);
            if(tgt == null) return;
            for(let i = 0; i < 3; i++) drones.push({x: o.x, y: o.y, owner: o, team: o.team, tgt: tgt, life: 480, a: i * 120, cd: 20 + i * 10});
        }
function $f7(b, target){
            if($Vars.net.client() || b.owner == null || target == null) return;
            if(!tethers.some($c19(b, target))) tethers.push({owner: b.owner, tgt: target, life: 200});
        }
function $f8(b){
                if($Vars.net.client()) return;
                [-16, 16].forEach($c20(b));
            }
function $f9(n){ return (["rifle", "rifle2"].forEach($c21(n))); }
function $f10(n){
            let j = wpn(n, "jaws");
            let basicN = require("tiers").basic($Vars.content.unit("synapse-" + n));
            if(j != null) kit.onHit(j.bullet, $c22(basicN));
            let tg = wpn(n, "tongue");
            if(tg != null) kit.onHit(tg.bullet, $c23(basicN));
        }
function $c11(g){ return un => {
                if(!enemyOk(un, g.team) || g.hit.contains(un.id)) return;
                g.hit.add(un.id); un.damage((900) * 0.95 /*v86*/); un.apply($StatusEffects.blasted, 30); $Fx.hitBulletColor.at(un.x, un.y, 0, AMB);
            }; }
function $f12(u){   // v14.86: the old maw pull is retired (new plague tier)
                if(u.dead || (u.type != T.contagion && u.type != T.pandemic)) return;
                let k = u.id, cd = (mawCd[k] || 300) - 10;
                if(cd > 0){ mawCd[k] = cd; return; }
                let big = u.type == T.pandemic, r = big ? 360 : 290, hit = 0;
                $Units.nearbyEnemies(u.team, u.x, u.y, r, cons(o => {
                    if(!enemyOk(o, u.team) || !$Angles.within(u.angleTo(o), u.rotation, 50)) return;
                    hit++;
                    o.impulseNet($Tmp.v1.set(u.x - o.x, u.y - o.y).setLength(o.mass() * (big ? 14 : 10)));
                    o.apply($StatusEffects.corroded, 360); o.damagePierce((big ? 900 : 500) * 0.95 /*v86*/);
                }));
                if(hit > 0){ for(let j = 0; j < 8; j++) $Fx.sporeSlowed.at(u.x + $Angles.trnsx(u.rotation, 40 + j * 30), u.y + $Angles.trnsy(u.rotation, 40 + j * 30)); }
                mawCd[k] = hit > 0 ? 660 : 60;
            }
function $f13(g){
            $Draw.color(AMB); $Lines.stroke(3);
            $Lines.arc(g.x, g.y, 9, 0.38, g.spin); $Lines.arc(g.x, g.y, 9, 0.38, g.spin + 180);
            $Draw.color($Color.white); $Fill.circle(g.x, g.y, 2);
        }
function $f14(d){
            $Draw.color($Color.valueOf("4a4c57")); $Fill.poly(d.x, d.y, 3, 5, d.a + 90);
            $Draw.color(AMB); $Fill.circle(d.x, d.y, 1.6);
        }
function $f15(h){
            if(h.owner == null || h.tgt == null) return;
            $Draw.color($Color.valueOf("989aa4")); $Lines.stroke(2); $Lines.line(h.owner.x, h.owner.y, h.tgt.x, h.tgt.y);
            $Draw.color(AMB); $Lines.stroke(0.8); $Lines.line(h.owner.x, h.owner.y, h.tgt.x, h.tgt.y);
        }
function $f16(h){
            if(h.owner == null || h.tgt == null) return;
            let mx = h.owner.x + $Angles.trnsx(h.owner.rotation, h.owner.hitSize * 0.5), my = h.owner.y + $Angles.trnsy(h.owner.rotation, h.owner.hitSize * 0.5);
            $Draw.color(FLESH); $Lines.stroke(3.2); $Lines.line(mx, my, h.tgt.x, h.tgt.y);
            $Draw.color(TOX); $Lines.stroke(1); $Lines.line(mx, my, h.tgt.x, h.tgt.y);
            $Fill.circle(h.tgt.x, h.tgt.y, 3);
        }
function $c17(o){ return un => enemyOk(un, o.team); }
function $f18(bd){ return (!war.isProtected(bd)); }
function $c19(b, target){ return h => h.owner == b.owner && h.tgt == target; }
function $c20(b){ return d => SIDE.create(b.owner, b.team, b.x, b.y, b.rotation() + d); }
function $c21(n){ return s => {
            let w = wpn(n, s); if(w != null){ EXEC.add(w.bullet); kit.onHit(w.bullet, $f24); }
        }; }
function $c22(basicN){ return (b, target) => {
                if(target == null) return;
                if(basicN){ target.apply($StatusEffects.corroded, 60); return; }   // v8.4: tiers 1-4 just nip, no clamp
                target.apply($StatusEffects.unmoving, 40); target.apply($StatusEffects.corroded, 240);
                if(kit.fx && kit.fx.bite) kit.fx.bite.at(target.x, target.y, b.rotation());
            }; }
function $c23(basicN){ return (b, target) => {
                if($Vars.net.client() || b.owner == null || target == null || basicN) return;   // v8.4: basic tongues don't reel
                if(!tongues.some($c25(b, target))) tongues.push({owner: b.owner, tgt: target, life: 70});
            }; }
function $f24(b, target){
                if($Vars.net.client() || target == null || target.dead) return;
                if(target.health < target.maxHealth * 0.33 && target.maxHealth <= 3000000 && !target.hasEffect($StatusEffects.boss)){ target.damagePierce(target.health + target.shield + 1);   /* v14.62: no executing bosses or anything over 3M health */ $Fx.dynamicExplosion.at(target.x, target.y, $Math.min(3, target.hitSize / 20)); }
            }
function $c25(b, target){ return h => h.owner == b.owner && h.tgt == target; }
