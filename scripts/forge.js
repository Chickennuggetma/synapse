const $Color = Color, $Vars = Vars, $Units = Units, $Effect = Effect, $Draw = Draw, $Fill = Fill, $Angles = Angles, $Math = Math, $Lines = Lines, $Mathf = Mathf, $Time = Time, $Fx = Fx, $Sounds = Sounds, $StatusEffects = StatusEffects;
let vis = require("vis");
// v7.2: Forge walkers (Cinder..Vulcan). Mortar and crucible shells leave molten slag where they land, eruption shells
// set off a ring of lava geysers, the forge hammer smashes the ground in front of the walker, and from the Smelter up
// every step leaves a little slag behind.
// v7.9.1: the big walkers (Smelter..Vulcan) fight up close with a signature 'smite' attack each (SMITE below).
let kit = require("kit");
const NAMES = ["cinder", "ember", "scoria", "clinker", "smelter", "furnace", "crucible", "foundry", "caldera", "vulcan"];
let tierOf = new ObjectMap(), geysers = [], timer = 0, live = [];
// v7.9.1: close-range signature attacks of the big walkers (Smelter..Vulcan), drawn as live objects
const LAVA = $Color.valueOf("ff7a3c"), LAVAH = $Color.valueOf("ffe0a8"), CORE = $Color.valueOf("fff6cc"), ASH = $Color.valueOf("4a4248"), CRUST = $Color.valueOf("6e3a2a");
let war = require("sparwar"), tmpF = new Vec2();
function ok(o, team){ return o != null && o.team != team && !o.dead && !war.isProtected(o); }
function burn(team, x, y, r, dmg, air){
    if($Vars.net.client()) return;
    $Units.nearbyEnemies(team, x, y, r, cons($c4(team, air, dmg)));
    $Vars.indexer.allBuildings(x, y, r, cons($c5(team, dmg)));   // v8.8: smites melt buildings
}
function addL(o){ o.t = 0; live.push(o); return o; }
const FXF = {
    blob: new $Effect(34, cons(e => { $Draw.color(CORE, LAVA, e.fin()); $Fill.circle(e.x + $Angles.trnsx(e.rotation, e.finpow() * 40), e.y + $Angles.trnsy(e.rotation, e.finpow() * 40), 4 * e.fout() + 1); $Draw.reset(); })),
    column: new $Effect(60, 300, cons(e => {
        let h = e.rotation * Interp.pow2Out.apply($Math.min(1, e.fin() * 3));
        $Draw.color(LAVA, e.fout()); $Lines.stroke(10 * e.fout() + 2); $Lines.line(e.x, e.y, e.x, e.y + h);
        $Draw.color(LAVAH, e.fout()); $Lines.stroke(4 * e.fout() + 1); $Lines.line(e.x, e.y, e.x, e.y + h);
        $Draw.color(CORE, e.fout()); $Fill.circle(e.x, e.y + h, 6 * e.fout() + 2);
        $Draw.color(LAVA, e.fout() * 0.8); $Angles.randLenVectors(e.id, 10, 6 + e.fin() * 30, 90, 60, new Floatc2({get: $c6(e, h)}));
        $Draw.reset();
    })),
    meteor: new $Effect(40, 400, cons(e => {
        let f = $Math.min(1, e.fin() * 1.6), sx = e.x - 160, sy = e.y + 260;
        if(f < 1){ let hx = $Mathf.lerp(sx, e.x, f), hy = $Mathf.lerp(sy, e.y, f); $Draw.color(LAVAH); $Lines.stroke(4); $Lines.line(hx, hy, hx - 30, hy + 48); $Draw.color(CORE); $Fill.circle(hx, hy, 5); }
        else{ let g = (e.fin() - 0.625) / 0.375; $Draw.color(CORE, LAVA, g); $Lines.stroke(6 * (1 - g)); $Lines.circle(e.x, e.y, 30 * g); }
        $Draw.reset();
    })),
    shock: new $Effect(50, 600, cons(e => {
        $Draw.color(CORE, LAVA, e.fin()); $Lines.stroke(12 * e.fout()); $Lines.circle(e.x, e.y, e.rotation * e.finpow());
        $Draw.color(ASH, e.fout() * 0.7); $Angles.randLenVectors(e.id, 36, e.rotation * e.finpow(), new Floatc2({get: $c7(e)}));
        $Draw.reset();
    }))
};
function fissures(team, x, y, n, len, dmg, life){
    let lines = [];
    for(let i = 0; i < n; i++){
        let a = i * 360 / n + $Mathf.random(-15, 15), pts = [x, y], px = x, py = y;
        for(let k = 0; k < 5; k++){ a += $Mathf.range(25); px += $Angles.trnsx(a, len / 5); py += $Angles.trnsy(a, len / 5); pts.push(px, py); }
        lines.push(pts);
    }
    addL({life: life, lines: lines, team: team, update(o){
        if(o.t % 15 >= $Time.delta) return;
        let f = $Math.min(1, o.t / 20);
        o.lines.forEach($c8(f, o, dmg));
    }, draw(o){
        let f = $Math.min(1, o.t / 20), fade = $Math.min(1, (o.life - o.t) / 50);
        o.lines.forEach($c9(f, fade));
    }});
}
const SMITE = {
    4: (o, d) => {      // Smelter: slag breath, a cone of molten spray for 1.6 s
        addL({life: 96, o: o, update(s){
            if(s.o.dead){ s.t = s.life; return; }
            let a = s.o.rotation, r = s.o.hitSize * 0.5 + 80;
            for(let i = 0; i < 3; i++) FXF.blob.at(s.o.x + $Angles.trnsx(a, s.o.hitSize * 0.5), s.o.y + $Angles.trnsy(a, s.o.hitSize * 0.5), a + $Mathf.range(28));
            if(s.t % 8 < $Time.delta){
                if(!$Vars.net.client()) $Units.nearbyEnemies(s.o.team, s.o.x, s.o.y, r, cons($c10(s, a, d)));
                if($Mathf.chance(0.4)) slag(s.o.x + $Angles.trnsx(a + $Mathf.range(25), r * $Mathf.random(0.4, 1)), s.o.y + $Angles.trnsy(a + $Mathf.range(25), r * $Mathf.random(0.4, 1)), 12);
            }
        }});
    },
    5: (o, d) => {      // Furnace: meteor hammer, the ground splits into burning fissures
        let x = o.x + $Angles.trnsx(o.rotation, o.hitSize * 0.8), y = o.y + $Angles.trnsy(o.rotation, o.hitSize * 0.8);
        burn(o.team, x, y, 50, d * 0.6, false); fissures(o.team, x, y, 7, 110, d * 0.05, 180);
        FXF.shock.at(x, y, 90); $Fx.dynamicExplosion.at(x, y, 3); $Effect.shake(9, 30, x, y); $Sounds.explosionArtilleryShock.at(x, y, 0.7);
    },
    6: (o, d) => {      // Crucible: a rolling wave of molten metal floods forward
        let a = o.rotation, hit = new IntSet();
        addL({life: 34, x: o.x, y: o.y, a: a, team: o.team, update(s){
            let r = 20 + s.t * 4.2;
            $Units.nearbyEnemies(s.team, s.x, s.y, r + 8, cons($c11(s, hit, r, d)));
            if(s.t % 4 < $Time.delta) slag(s.x + $Angles.trnsx(s.a + $Mathf.range(45), r), s.y + $Angles.trnsy(s.a + $Mathf.range(45), r), 30);
        }, draw(s){
            let r = 20 + s.t * 4.2, f = 1 - s.t / s.life;
            $Draw.color(CRUST, f); $Lines.stroke(16 * f + 4); $Lines.arc(s.x, s.y, r - 6, 0.28, s.a - 50);
            $Draw.color(LAVA, f); $Lines.stroke(10 * f + 3); $Lines.arc(s.x, s.y, r, 0.28, s.a - 50);
            $Draw.color(LAVAH, f); $Lines.stroke(3); $Lines.arc(s.x, s.y, r + 3, 0.28, s.a - 50);
        }});
        $Sounds.shootArtillery.at(o.x, o.y, 0.6);
    },
    7: (o, d) => {      // Foundry: molten spikes erupt in a line, one after another
        let a = o.rotation;
        for(let i = 0; i < 9; i++){
            let dd = o.hitSize * 0.6 + i * 18, x = o.x + $Angles.trnsx(a, dd), y = o.y + $Angles.trnsy(a, dd);
            addL({life: 8 + i * 5 + 60, x: x, y: y, at: 8 + i * 5, team: o.team, done: false, update(s){
                if(!s.done && s.t >= s.at){ s.done = true; burn(s.team, s.x, s.y, 22, d * 0.5, false); $Units.nearbyEnemies(s.team, s.x, s.y, 22, cons($c12(s))); slag(s.x, s.y, 20); $Effect.shake(3, 8, s.x, s.y); $Fx.blastExplosion.at(s.x, s.y); }
            }, draw(s){
                if(s.t < s.at) return;
                let g = $Math.min(1, (s.t - s.at) / 6), f = 1 - $Math.max(0, (s.t - s.at - 30) / 30), h = 26 * g;
                $Draw.color(CRUST, f); $Fill.tri(s.x - 8, s.y, s.x + 8, s.y, s.x, s.y + h);
                $Draw.color(LAVA, f); $Fill.tri(s.x - 5, s.y, s.x + 5, s.y, s.x, s.y + h * 0.9);
                $Draw.color(LAVAH, f); $Fill.tri(s.x - 2, s.y, s.x + 2, s.y, s.x, s.y + h * 0.8);
            }});
        }
    },
    8: (o, d) => {      // Caldera: pyroclastic burst, a spiral of geysers and a burning ash cloud
        for(let i = 0; i < 12; i++){
            let a = i * 47, r = 36 + i * 7, x = o.x + $Angles.trnsx(a, r), y = o.y + $Angles.trnsy(a, r);
            $Time.run(i * 5, $c13(o, x, y, d));
        }
        addL({life: 240, x: o.x, y: o.y, team: o.team, update(s){ if(s.t % 20 < $Time.delta) burn(s.team, s.x, s.y, 120, d * 0.02, true); }, draw(s){
            let f = $Math.min(1, s.t / 30, (s.life - s.t) / 60);
            for(let i = 0; i < 14; i++){ let a = $Mathf.randomSeed(i * 17, 360) + s.t * 0.4, r = 120 * $Mathf.randomSeed(i * 5, 0.2, 0.9);
                $Draw.color(ASH, 0.35 * f); $Fill.circle(s.x + $Angles.trnsx(a, r), s.y + $Angles.trnsy(a, r), 34); $Draw.color(LAVA, 0.6 * f * $Mathf.absin(s.t + i * 11, 6, 1)); $Fill.circle(s.x + $Angles.trnsx(a, r), s.y + $Angles.trnsy(a, r), 3); }
        }});
        $Sounds.explosionArtilleryShock.at(o.x, o.y);
    },
    9: (o, d) => {      // Vulcan: supervolcano. A 1.5 s charge, then shockwave, lava columns and a meteor storm
        addL({life: 90, o: o, draw(s){
            if(s.o.dead) return;
            let f = s.t / s.life;
            $Draw.color(LAVA, 0.4 + 0.6 * f); $Lines.stroke(2 + f * 4);
            for(let i = 0; i < 10; i++){ let a = i * 36 + $Mathf.randomSeed(i, 20); $Lines.lineAngle(s.o.x, s.o.y, a, s.o.hitSize * 0.5 + 140 * f); }
            $Draw.color(CORE, f); $Fill.circle(s.o.x, s.o.y, 10 + 20 * f);
        }, update(s){ if(s.t % 10 < $Time.delta) $Effect.shake(2 + s.t / 20, 10, s.o.x, s.o.y); }});
        $Time.run(90, $c14(o, d));
    }
};

function slag(x, y, amount){
    let t = $Vars.world.tileWorld(x, y);
    if(t != null && !t.solid() && !t.floor().isLiquid) Puddles.deposit(t, Liquids.slag, amount);
}

Events.on(EventType.ContentInitEvent, () => {
    $t1();
});
Events.on(EventType.WorldLoadEvent, () => { geysers = []; live = []; });
Events.run(Trigger.draw, () => { $t2(); });

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    return $t3();
});

module.exports = {geysers: () => geysers.length, live: () => live.length, smite: SMITE};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] forge init: " + e); } }
function $b1(){
        NAMES.forEach($f15);
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){ $Draw.z(Layer.groundUnit - 1); for(let i = 0; i < live.length; i++) if(live[i].draw) live[i].draw(live[i]); $Draw.reset(); }
function $t3(){ try{ return $b3(); }catch(e){ Log.err("[Synapse] forge: " + e); } }
function $b3(){
        let dt = $Time.delta;
        for(let i = live.length - 1; i >= 0; i--){ let o = live[i]; o.t += dt; if(o.update) o.update(o); if(o.t >= o.life) live.splice(i, 1); }
        for(let i = geysers.length - 1; i >= 0; i--){
            let g = geysers[i];
            if((g.t -= dt) > 0) continue;
            geysers.splice(i, 1);
            if(!$Vars.net.client()){ Damage.damage(g.team, g.x, g.y, 34,(g.dmg) * 0.95 /*v86*/, false, true); slag(g.x, g.y, 25); }
            $Fx.massiveExplosion.at(g.x, g.y); $Fx.fireballsmoke.at(g.x, g.y);
            $Effect.shake(2, 14, g.x, g.y);
        }
        if($Vars.net.client() || (timer += dt) < 24) return;
        timer = 0;
        vis.of("forge", $f16, $f17);
    }
function $c4(team, air, dmg){ return e => { if(ok(e, team) && (air || !e.isFlying())){ e.damage((dmg) * 0.95 /*v86*/); e.apply($StatusEffects.melting, 240); e.apply($StatusEffects.burning, 300); let sc = $Vars.content.statusEffect("synapse-scorched"); if(sc != null) e.apply(sc, 300); } }; }
function $c5(team, dmg){ return b => { if(b.team != team && !war.isProtected(b)){ b.damage(team,(dmg * 0.6) * 0.95 /*v86*/); require("bstatus").apply(b, "molten", 300); } }; }
function $c6(e, h){ return (x, y) => $Fill.circle(e.x + x, e.y + h * 0.7 + y, 2.5 * e.fout()); }
function $c7(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 4 + e.fout() * 8); }
function $c8(f, o, dmg){ return p => { for(let k = 2; k < p.length * f; k += 2) burn(o.team, p[k], p[k + 1], 9, dmg, false); }; }
function $c9(f, fade){ return p => {
            let m = $Math.floor(p.length / 2 * f);
            for(let k = 1; k < m; k++){
                $Draw.color(CRUST, fade); $Lines.stroke(7); $Lines.line(p[k * 2 - 2], p[k * 2 - 1], p[k * 2], p[k * 2 + 1]);
                $Draw.color(LAVA, fade * (0.7 + 0.3 * $Mathf.absin($Time.time + k * 9, 4, 1))); $Lines.stroke(4); $Lines.line(p[k * 2 - 2], p[k * 2 - 1], p[k * 2], p[k * 2 + 1]);
                $Draw.color(LAVAH, fade); $Lines.stroke(1.4); $Lines.line(p[k * 2 - 2], p[k * 2 - 1], p[k * 2], p[k * 2 + 1]);
            }
        }; }
function $c10(s, a, d){ return e => { if(ok(e, s.o.team) && $Angles.within(s.o.angleTo(e), a, 32)){ e.damage((d * 0.08) * 0.95 /*v86*/); e.apply($StatusEffects.melting, 300); } }; }
function $c11(s, hit, r, d){ return e => {
                if(!ok(e, s.team) || hit.contains(e.id) || !$Angles.within($Angles.angle(s.x, s.y, e.x, e.y), s.a, 50) || e.within(s.x, s.y, r - 16)) return;
                hit.add(e.id); if(!$Vars.net.client()){ e.damage((d) * 0.95 /*v86*/); e.apply($StatusEffects.melting, 400); e.impulseNet(tmpF.trns(s.a, e.mass() * 3)); }
            }; }
function $c12(s){ return e => { if(ok(e, s.team)) e.apply($StatusEffects.unmoving, 60); }; }
function $c13(o, x, y, d){ return () => { burn(o.team, x, y, 30, d * 0.3, false); FXF.column.at(x, y, 70); slag(x, y, 30); $Effect.shake(3, 10, x, y); }; }
function $c14(o, d){ return () => {
            if(o.dead) return;
            let R = 180;
            burn(o.team, o.x, o.y, R, d * 0.5, true); FXF.shock.at(o.x, o.y, R); $Effect.shake(20, 60, o.x, o.y); $Sounds.explosionTitan.at(o.x, o.y);
            $Units.nearbyEnemies(o.team, o.x, o.y, R, cons($c18(o)));
            fissures(o.team, o.x, o.y, 12, 170, d * 0.03, 300);
            for(let i = 0; i < 12; i++){ let a = i * 30, x = o.x + $Angles.trnsx(a, 90), y = o.y + $Angles.trnsy(a, 90); FXF.column.at(x, y, 110); slag(x, y, 40); }
            for(let i = 0; i < 24; i++){
                $Time.run(10 + i * 5, $c19(o, d));
            }
        }; }
function $f15(n, t){
            let u = $Vars.content.unit("synapse-" + n); if(u == null) return;
            tierOf.put(u, t);
            u.weapons.each(cons($c20(n, t)));
        }
function $f16(t){ return (tierOf.get(t) != null); }
function $f17(u){
            let t = tierOf.get(u.type);
            if(t == null || t < 4 || u.dead || u.vel.len() < 0.08) return;
            slag(u.x - $Angles.trnsx(u.rotation, u.hitSize * 0.4), u.y - $Angles.trnsy(u.rotation, u.hitSize * 0.4), 6 + t * 3);
            if(t >= 9 && $Mathf.chance(0.5)) Fires.create($Vars.world.tileWorld(u.x + $Mathf.range(u.hitSize), u.y + $Mathf.range(u.hitSize)));
        }
function $c18(o){ return e => { if(ok(e, o.team)) e.impulseNet(tmpF.set(e.x - o.x, e.y - o.y).setLength(e.mass() * 6)); }; }
function $c19(o, d){ return () => {
                    let a = $Mathf.random(360), r = $Mathf.random(40, 170), x = o.x + $Angles.trnsx(a, r), y = o.y + $Angles.trnsy(a, r);
                    FXF.meteor.at(x, y); $Time.run(25, $c21(o, x, y, d));
                }; }
function $c20(n, t){ return w => {
                let k = w.name.substring(("synapse-" + n + "-").length);
                if(k == "mortar" || k == "crucible") kit.onDespawn(w.bullet, $c22(t));   // v8.4: basic mortars leave no slag
                if(k == "eruption") kit.onDespawn(w.bullet, $c23(t, w));
                if(k == "ingot") kit.onDespawn(w.bullet, $c24(t));
                if(k == "smite") kit.onSpawn(w.bullet, $c25(t));
                if(k == "hammer") kit.onSpawn(w.bullet, $c26(t));
            }; }
function $c21(o, x, y, d){ return () => { burn(o.team, x, y, 34, d * 0.12, true); $Fx.massiveExplosion.at(x, y); slag(x, y, 25); if(!$Vars.net.client() && $Mathf.chance(0.5)) Fires.create($Vars.world.tileWorld(x, y)); }; }
function $c22(t){ return (x, y) => { if(!$Vars.net.client() && t >= 4) slag(x, y, 20 + t * 8); else if(t < 4) $Fx.fireballsmoke.at(x, y); }; }
function $c23(t, w){ return (x, y, type, team) => {
                    if($Vars.net.client()) return;
                    slag(x, y, 60);
                    let n2 = t == 9 ? 7 : 5;
                    for(let i = 0; i < n2; i++){
                        let a = i * 360 / n2 + $Mathf.random(20), r = 30 + $Mathf.random(40);
                        geysers.push({x: x + $Angles.trnsx(a, r), y: y + $Angles.trnsy(a, r), t: 20 + i * 9, team: team, dmg: w.bullet.splashDamage * 0.35});
                    }
                }; }
function $c24(t){ return (x, y) => { if(!$Vars.net.client()) slag(x, y, 14 + t * 4); }; }
function $c25(t){ return b => {
                    b.remove();
                    let o = b.owner; if(o == null || o.dead || SMITE[t] == null) return;
                    SMITE[t](o, 900 * $Math.pow(2.45, t - 5));
                }; }
function $c26(t){ return b => {
                    b.remove();
                    let o = b.owner; if(o == null) return;
                    let d = o.hitSize * 0.9, x = o.x + $Angles.trnsx(o.rotation, d), y = o.y + $Angles.trnsy(o.rotation, d);
                    let dmg = 900 * $Math.pow(2.45, t - 5), r = o.hitSize * 0.75;
                    if(!$Vars.net.client()){
                        Damage.damage(o.team, x, y, r,(dmg) * 0.95 /*v86*/, false, true);
                        $Units.nearbyEnemies(o.team, x, y, r, cons($c27(o)));
                        slag(x, y, 30);
                    }
                    $Fx.dynamicExplosion.at(x, y, $Math.min(4, r / 16));
                    $Effect.shake(2 + t * 0.5, 20, x, y);
                    if(t >= 5){ FXF.shock.at(x, y, r * 1.6); fissures(o.team, x, y, 5, r * 1.8, dmg * 0.03, 120); }
                }; }
function $c27(o){ return e => { e.apply($StatusEffects.slow, 90); e.impulseNet(Tmp.v1.set(e.x - o.x, e.y - o.y).setLength(e.mass() * 3)); }; }
