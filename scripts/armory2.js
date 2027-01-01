// v7.9: signature weapons of the redesigned Dagger, Crawler, Hovership and Mono lines (sprites and mounts in
// tools/gen_v81.py). Marker weapons fire an invisible bullet; this script turns it into the real attack.
//   reaver-ram     charge forward, impaling and hurling aside everything in the way
//   imperator-halberd             a crescent sweep of five lightning arcs
//   autarch-barrage               a creeping barrage: shells walk across the target area after a warning
//   paramount- / annihilator-gravity   the shell opens a gravity well that drags enemies in, then implodes
//   theraphos-pounce              leaps onto the target and pins everything where it lands
//   nephilos-lasso                a silk line that reels its catch in
//   broodmother-eggs              the egg shell hatches two crawlers
//   nyxarach-voidsilk             a void web that disarms and slows air and ground units alike
//   skiff-skipper                 a charge that skips three times across the ground, bursting each hop
//   cutter-bola                   a spinning bola that tangles whatever it passes through
//   corsair- / devastator-tesla   chain lightning that jumps from enemy to enemy
//   hurricane-storm               a storm eye of whirling blades around the ship
//   dodeca-facets                 six facet shards orbit, then fire one after another
//   icosa-tessellate              a field of hex tiles that slows and burns
//   chiliagon-prison              a shrinking polygon cage that pins and crushes its target
//   apeiron-mobius                two counter-rotating beams sweep a full circle
// (shrapnel drum, stinger tail, torpedo salvo, cluster rockets, napalm and the fractal splitter are plain bullets.)
const $Color = Color, $Units = Units, $Vars = Vars, $Angles = Angles, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Mathf = Mathf, $Fill = Fill, $Math = Math, $Time = Time, $Sounds = Sounds, $Fx = Fx, $StatusEffects = StatusEffects;
let kit = require("kit");
let war = require("sparwar");
function C(h){ return $Color.valueOf(h); }
const AMB = C("ffc85a"), AMBH = C("fff0c8"), RED = C("ff5c3c"), WEB = C("e8e8f0"), VOID = C("7a5cd8"), AQUA = C("6af0e0"), AQUAH = C("d8fff8"),
    HEAL = C("84f491"), HEALH = C("e4ffe8"), DUST = C("b8a58a");
let live = [], tmp = new Vec2();

function ok(o, team){ return o != null && o.team != team && !o.dead && !war.isProtected(o); }
function enemiesIn(team, x, y, r, f){ $Units.nearbyEnemies(team, x, y, r, cons($c4(team, f))); }
function hurt(team, x, y, r, dmg, air){
    enemiesIn(team, x, y, r, $c5(air, dmg));
    $Vars.indexer.allBuildings(x, y, r, cons($c6(team, dmg)));
}
function add(o){ o.t = 0; live.push(o); return o; }
function aim(b, o){ let x = b.aimX, y = b.aimY; if(!(x > 0 || x < 0)){ x = o.x + $Angles.trnsx(o.rotation, 80); y = o.y + $Angles.trnsy(o.rotation, 80); } return tmp.set(x, y).cpy(); }
function W(unit, suffix){ let t = $Vars.content.unit("synapse-" + unit); if(t == null) return null; let r = null; t.weapons.each(cons(w => { if(w.name == "synapse-" + unit + "-" + suffix) r = w; })); return r; }
function onFire(unit, suffix, fn){
    let w = W(unit, suffix); if(w == null) return;
    let basic = require("tiers").basic($Vars.content.unit("synapse-" + unit));
    kit.onSpawn(w.bullet, $c7(basic, fn));
}

const FX = {
    slash: new $Effect(22, 300, cons(e => {
        $Draw.color(AMBH, AMB, e.fin()); $Lines.stroke(6 * e.fout());
        $Lines.arc(e.x, e.y, e.data, 0.4, e.rotation - 72 + e.fin() * 30);
        $Draw.reset();
    })),
    speed: new $Effect(18, 200, cons(e => {
        $Draw.color($Color.white, e.fout() * 0.7); $Lines.stroke(1.5);
        for(let i = 0; i < 5; i++){ let off = $Mathf.randomSeedRange(e.id + i, e.data); $Lines.lineAngle(e.x + $Angles.trnsx(e.rotation + 90, off), e.y + $Angles.trnsy(e.rotation + 90, off), e.rotation + 180, 18 * e.fout()); }
        $Draw.reset();
    })),
    implode: new $Effect(40, 400, cons(e => {
        $Draw.color(VOID, $Color.white, e.fin()); $Lines.stroke(4 * e.fout()); $Lines.circle(e.x, e.y, e.rotation * e.fout());
        $Draw.color($Color.white, e.fout()); $Fill.circle(e.x, e.y, 8 * e.fout());
        $Angles.randLenVectors(e.id, 16, e.rotation * e.fout(), new Floatc2({get: $c8(e)}));
        $Draw.reset();
    })),
    hatch: new $Effect(30, cons(e => { $Draw.color(RED, WEB, e.fin()); $Angles.randLenVectors(e.id, 10, 4 + 20 * e.finpow(), new Floatc2({get: $c9(e)})); $Draw.reset(); }))
};

function zig(x1, y1, x2, y2, seed){
    let n = $Math.max(3, $Math.floor($Mathf.dst(x1, y1, x2, y2) / 10)), px = x1, py = y1, a = $Angles.angle(x1, y1, x2, y2);
    for(let i = 1; i <= n; i++){
        let f = i / n, off = i == n ? 0 : $Mathf.randomSeedRange(seed + i + $Math.floor($Time.time / 3), 7);
        let nx = $Mathf.lerp(x1, x2, f) + $Angles.trnsx(a + 90, off), ny = $Mathf.lerp(y1, y2, f) + $Angles.trnsy(a + 90, off);
        $Lines.line(px, py, nx, ny); px = nx; py = ny;
    }
}

Events.on(EventType.ContentInitEvent, () => {
    $t1();
});
Events.on(EventType.WorldLoadEvent, () => { live = []; });

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t2();
});
Events.run(Trigger.draw, () => {
    $t3();
});

module.exports = {live: () => live.length};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] armory2 init: " + e); } }
function $b1(){
        // ---------------------------------------------------------------- charges
        let ram = $f10;
        onFire("reaver", "ram", $c11(ram));
        onFire("imperator", "halberd", $f12);
        onFire("autarch", "barrage", $f13);
        let gravity = $f14;
        gravity("paramount"); gravity("annihilator");
        // ---------------------------------------------------------------- spiders
        onFire("theraphos", "pounce", $f15);
        let lasso = W("nephilos", "lasso");
        if(lasso != null) kit.onHit(lasso.bullet, $f16);
        let eggs = W("broodmother", "eggs");
        if(eggs != null) kit.onDespawn(eggs.bullet, $f17);
        onFire("nyxarach", "voidsilk", $f18);
        // ---------------------------------------------------------------- hoverships
        onFire("skiff", "skipper", $f19);
        onFire("cutter", "bola", $f20);
        let tesla = $f21;
        tesla("corsair", 4); tesla("devastator", 7);
        onFire("hurricane", "storm", $f22);
        // ---------------------------------------------------------------- mono tree
        onFire("dodeca", "facets", $f23);
        onFire("icosa", "tessellate", $f24);
        onFire("chiliagon", "prison", $f25);
        onFire("apeiron", "mobius", $f26);
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] armory2: " + e); } }
function $b2(){ for(let i = live.length - 1; i >= 0; i--){ let o = live[i]; o.t += $Time.delta; if(o.update) o.update(o); if(o.t >= o.life) live.splice(i, 1); } }
function $t3(){ try{ $b3(); }catch(e){ $Draw.reset(); } }
function $b3(){ $Draw.z(Layer.effect - 0.4); for(let i = 0; i < live.length; i++){ let o = live[i]; if(o.draw) o.draw(o); } $Draw.reset(); }
function $c4(team, f){ return o => { if(ok(o, team)) f(o); }; }
function $c5(air, dmg){ return o => { if(air !== false || !o.isFlying()) o.damage((dmg) * 0.95 /*v86*/); }; }
function $c6(team, dmg){ return b => { if(b.team != team && !war.isProtected(b)) b.damage(team,(dmg * 0.5) * 0.95 /*v86*/); }; }
function $c7(basic, fn){ return b => {
        b.remove();
        if(b.owner == null || b.owner.dead) return;
        if(basic){ if(!$Vars.net.client()){ let o = b.owner, a = aim(b, o); require("tiers").plainShot(o, b.x, b.y, $Angles.angle(b.x, b.y, a.x, a.y), 0.8); } return; }   // v8.4: tiers 1-4
        fn(b.owner, b);
    }; }
function $c8(e){ return (x, y) => $Fill.square(e.x + x, e.y + y, 2 * e.fout(), 45); }
function $c9(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 2.4 * e.fout()); }
function $f10(o, dist, col){
            let a = o.rotation, hit = new IntSet(), dmg = o.maxHealth * 0.06;
            o.impulseNet(tmp.trns(a, o.mass() * dist * 0.11));
            add({life: 24, o: o, update(s){
                if(s.o.dead){ s.t = s.life; return; }
                let fx = s.o.x + $Angles.trnsx(s.o.rotation, s.o.hitSize * 0.6), fy = s.o.y + $Angles.trnsy(s.o.rotation, s.o.hitSize * 0.6);
                enemiesIn(s.o.team, fx, fy, s.o.hitSize * 0.6, $c27(hit, dmg, s));
                if(s.t % 4 < $Time.delta) FX.speed.at(s.o.x, s.o.y, s.o.rotation, $Color.white, s.o.hitSize * 0.5);
            }});
            $Sounds.shockwaveTower.at(o.x, o.y, 1.6, 0.4);
        }
function $c11(ram){ return o => ram(o, 40); }
function $f12(o){
            let r = 110;
            for(let i = -2; i <= 2; i++) Lightning.create(o.team, AMB, o.maxHealth * 0.006, o.x, o.y, o.rotation + i * 18, 14);
            FX.slash.at(o.x, o.y, o.rotation, AMB, r * 0.7);
            hurt(o.team, o.x + $Angles.trnsx(o.rotation, r * 0.5), o.y + $Angles.trnsy(o.rotation, r * 0.5), r * 0.45, o.maxHealth * 0.02, true);
            $Sounds.shootArc.at(o.x, o.y, 0.8);
        }
function $f13(o, b){
            let p = aim(b, o), a = o.angleTo(p), dmg = o.maxHealth * 0.025;
            for(let i = 0; i < 7; i++){
                let d = (i - 3) * 28, x = p.x + $Angles.trnsx(a, d), y = p.y + $Angles.trnsy(a, d);
                add({life: 50 + i * 10, x: x, y: y, team: o.team, update(s){
                    if(s.t + $Time.delta >= s.life){ hurt(s.team, s.x, s.y, 30, dmg); $Fx.massiveExplosion.at(s.x, s.y); $Effect.shake(3, 10, s.x, s.y); }
                }, draw(s){ let f = s.t / s.life; $Draw.color(RED, 0.4 + 0.5 * $Mathf.absin($Time.time, 2, 1)); $Lines.stroke(1.5); $Lines.circle(s.x, s.y, 30 * (1 - f) + 4); $Lines.lineAngle(s.x - 6, s.y, 0, 12); $Lines.lineAngle(s.x, s.y - 6, 90, 12); }});
            }
        }
function $f14(unit){ let w = W(unit, "gravity"); if(w != null) kit.onDespawn(w.bullet, $f28); }
function $f15(o, b){
            let p = aim(b, o), d = $Math.min(o.dst(p), 150);
            o.impulseNet(tmp.set(p.x - o.x, p.y - o.y).setLength(o.mass() * d * 0.1));
            $Time.run(22, $c29(o));
        }
function $f16(b, tg){
            if($Vars.net.client() || b.owner == null || tg == null) return;
            add({life: 80, o: b.owner, e: tg, update(s){
                if(s.o.dead || s.e.dead || !s.e.isAdded()){ s.t = s.life; return; }
                if(s.e.hitSize < s.o.hitSize * 1.1) s.e.impulseNet(tmp.set(s.o.x - s.e.x, s.o.y - s.e.y).setLength(s.e.mass() * 0.5 * $Time.delta));
                s.e.apply($StatusEffects.slow, 10);
            }, draw(s){ if(s.o.dead || s.e.dead) return; $Draw.color(WEB, 0.9); $Lines.stroke(1.4); $Lines.line(s.o.x, s.o.y, s.e.x, s.e.y); $Lines.circle(s.e.x, s.e.y, s.e.hitSize * 0.6); }});
        }
function $f17(x, y, type, team){
            FX.hatch.at(x, y);
            if($Vars.net.client()) return;
            for(let i = 0; i < 2; i++){ let c = UnitTypes.crawler.spawn(team, x + $Mathf.range(10), y + $Mathf.range(10)); }
        }
function $f18(o, b){
            let p = aim(b, o), R = 90;
            add({life: 360, x: p.x, y: p.y, team: o.team, update(s){
                if(s.t % 15 < $Time.delta && !$Vars.net.client()) enemiesIn(s.team, s.x, s.y, R, $f30);
            }, draw(s){
                let f = $Math.min(1, s.t / 12, (s.life - s.t) / 40);
                $Draw.color(VOID, 0.12 * f); $Fill.circle(s.x, s.y, R);
                $Draw.color(VOID, 0.7 * f); $Lines.stroke(1.2);
                for(let i = 0; i < 12; i++) $Lines.lineAngle(s.x, s.y, i * 30 + s.t * 0.1, R);
                for(let k = 1; k <= 5; k++) $Lines.poly(s.x, s.y, 12, R * k / 5, s.t * 0.1);
            }});
        }
function $f19(o, b){
            let p = aim(b, o), a = o.angleTo(p), step = $Math.min(o.dst(p), 120) / 3, dmg = 40 + o.maxHealth * 0.15;
            for(let i = 1; i <= 3; i++){
                let x = o.x + $Angles.trnsx(a, step * i), y = o.y + $Angles.trnsy(a, step * i), x0 = o.x + $Angles.trnsx(a, step * (i - 1)), y0 = o.y + $Angles.trnsy(a, step * (i - 1));
                add({life: 12 * i, x: x, y: y, x0: x0, y0: y0, team: o.team, i: i, update(s){ if(s.t + $Time.delta >= s.life){ hurt(s.team, s.x, s.y, 14, dmg); $Fx.flakExplosion.at(s.x, s.y); kit.fx.splash.at(s.x, s.y, 0, 12); } },
                    draw(s){ let f = $Math.max(0, (s.t - (s.life - 12)) / 12); if(s.t < s.life - 12) return; $Draw.color(AQUA); $Fill.circle($Mathf.lerp(s.x0, s.x, f), $Mathf.lerp(s.y0, s.y, f) + $Mathf.slope(f) * 10, 2.5); }});
            }
        }
function $f20(o, b){
            let p = aim(b, o), a = o.angleTo(p), hit = new IntSet(), dmg = 60 + o.maxHealth * 0.2;
            add({life: 50, x: o.x, y: o.y, a: a, team: o.team, update(s){
                s.x += $Angles.trnsx(s.a, 4); s.y += $Angles.trnsy(s.a, 4);
                enemiesIn(s.team, s.x, s.y, 12, $c31(hit, dmg));
            }, draw(s){ let r = s.t * 20; $Draw.color(AQUAH); $Lines.stroke(1); let x1 = s.x + $Angles.trnsx(r, 8), y1 = s.y + $Angles.trnsy(r, 8), x2 = s.x - $Angles.trnsx(r, 8), y2 = s.y - $Angles.trnsy(r, 8);
                $Lines.line(x1, y1, x2, y2); $Draw.color(AQUA); $Fill.circle(x1, y1, 2.4); $Fill.circle(x2, y2, 2.4); }});
        }
function $f21(unit, jumps){ return (onFire(unit, "tesla", $c32(jumps))); }
function $f22(o){
            let R = o.hitSize * 1.4 + 40, dmg = o.maxHealth * 0.004;
            add({life: 240, o: o, update(s){
                if(s.o.dead){ s.t = s.life; return; }
                if(s.t % 8 < $Time.delta && !$Vars.net.client()) enemiesIn(s.o.team, s.o.x, s.o.y, R + 12, $c33(s, R, dmg));
            }, draw(s){
                if(s.o.dead) return;
                let f = $Math.min(1, s.t / 15, (s.life - s.t) / 20);
                $Draw.color(AQUA, 0.15 * f); $Lines.stroke(24); $Lines.circle(s.o.x, s.o.y, R - 6);
                $Draw.color(AQUAH, 0.85 * f); $Lines.stroke(2.5);
                for(let k = 0; k < 10; k++){ let a = k * 36 + s.t * 9; $Lines.arc(s.o.x, s.o.y, R - (k % 3) * 8, 0.06, a); }
            }});
            $Sounds.shockwaveTower.at(o.x, o.y, 0.8, 0.6);
        }
function $f23(o, b){
            let dmg = o.maxHealth * 0.02, tg = $Units.closestTarget(o.team, o.x, o.y, o.type.maxRange + 40, boolf($c34(o)));
            if(tg == null) return;
            for(let i = 0; i < 6; i++){
                add({life: 40 + i * 8 + 30, o: o, i: i, tg: tg, fired: false, x: o.x, y: o.y, update(s){
                    if(s.o.dead){ s.t = s.life; return; }
                    if(s.t < 40 + s.i * 8){ let a = s.i * 60 + s.t * 6; s.x = s.o.x + $Angles.trnsx(a, s.o.hitSize * 0.7); s.y = s.o.y + $Angles.trnsy(a, s.o.hitSize * 0.7); return; }
                    let t = s.tg; if(t == null || t.dead){ s.t = s.life; return; }
                    let a = $Angles.angle(s.x, s.y, t.x, t.y); s.x += $Angles.trnsx(a, 12); s.y += $Angles.trnsy(a, 12);
                    if(t.within(s.x, s.y, t.hitSize / 2 + 6)){ t.damage((dmg) * 0.95 /*v86*/); $Fx.hitLaserColor.at(s.x, s.y, 0, HEAL); s.t = s.life; }
                }, draw(s){ $Draw.color(HEAL); $Fill.poly(s.x, s.y, 3, 5, s.t * 8); $Draw.color(HEALH); $Fill.poly(s.x, s.y, 3, 2.5, s.t * 8); }});
            }
        }
function $f24(o, b){
            let p = aim(b, o), r = 22, cells = [{x: 0, y: 0}], dmg = o.maxHealth * 0.003;
            for(let i = 0; i < 6; i++) cells.push({x: $Angles.trnsx(i * 60 + 30, r * 1.732), y: $Angles.trnsy(i * 60 + 30, r * 1.732)});
            add({life: 360, x: p.x, y: p.y, team: o.team, update(s){
                if(s.t % 20 >= $Time.delta || $Vars.net.client()) return;
                cells.forEach($c35(s, r, dmg));
            }, draw(s){
                let f = $Math.min(1, s.t / 15, (s.life - s.t) / 40);
                cells.forEach($c36(f, s, r));
            }});
        }
function $f25(o, b){
            let p = aim(b, o), tg = $Units.closestEnemy(o.team, p.x, p.y, 80, boolf($c37(o)));
            if(tg == null) return false;
            let dmg = o.maxHealth * 0.004;
            add({life: 150, e: tg, team: o.team, update(s){
                if(s.e.dead){ s.t = s.life; return; }
                s.e.apply($StatusEffects.unmoving, 10); s.e.apply($StatusEffects.disarmed, 10);
                if(s.t % 10 < $Time.delta && !$Vars.net.client()) s.e.damage((dmg * (1 + s.t / 60)) * 0.95 /*v86*/);
            }, draw(s){
                if(s.e.dead) return;
                let f = s.t / s.life, r = s.e.hitSize * (1.3 - 0.5 * f) + 6;
                $Draw.color(HEAL, 0.9); $Lines.stroke(2); $Lines.poly(s.e.x, s.e.y, 7, r, s.t * 3); $Lines.poly(s.e.x, s.e.y, 5, r * 0.8, -s.t * 4);
                $Draw.color(HEALH, 0.5); for(let k = 0; k < 7; k++) $Lines.lineAngle(s.e.x, s.e.y, k * 51 + s.t * 3, r);
            }});
        }
function $f26(o){
            let len = 320, dmg = o.maxHealth * 0.0012;
            add({life: 150, o: o, update(s){
                if(s.o.dead){ s.t = s.life; return; }
                if(s.t % 6 >= $Time.delta || $Vars.net.client()) return;
                for(let k = 0; k < 2; k++){
                    let a = s.t * 2.4 + k * 180, ex = s.o.x + $Angles.trnsx(a, len), ey = s.o.y + $Angles.trnsy(a, len);
                    enemiesIn(s.o.team, (s.o.x + ex) / 2, (s.o.y + ey) / 2, len / 2 + 10, $c38(s, ex, ey, dmg));
                }
            }, draw(s){
                if(s.o.dead) return;
                let f = $Math.min(1, s.t / 10, (s.life - s.t) / 15);
                for(let k = 0; k < 2; k++){
                    let a = s.t * 2.4 + k * 180, ex = s.o.x + $Angles.trnsx(a, len), ey = s.o.y + $Angles.trnsy(a, len);
                    $Draw.color(HEAL, 0.4 * f); $Lines.stroke(9); $Lines.line(s.o.x, s.o.y, ex, ey);
                    $Draw.color(HEALH, f); $Lines.stroke(3); $Lines.line(s.o.x, s.o.y, ex, ey);
                }
            }});
            $Sounds.shootLaser.at(o.x, o.y, 0.6);
        }
function $c27(hit, dmg, s){ return e => {
                    if(hit.contains(e.id)) return; hit.add(e.id);
                    e.damage((dmg) * 0.95 /*v86*/); e.apply($StatusEffects.unmoving, 40);
                    e.impulseNet(tmp.set(e.x - s.o.x, e.y - s.o.y).setLength(e.mass() * 4)); $Fx.hitBulletBig.at(e.x, e.y);
                }; }
function $f28(x, y, type, team, owner){
            let dmg = owner != null && owner.maxHealth ? owner.maxHealth * 0.08 : 20000, R = 130;
            add({life: 90, x: x, y: y, team: team, update(s){
                if(!$Vars.net.client()) enemiesIn(s.team, s.x, s.y, R, $c39(s));
                if(s.t + $Time.delta >= s.life){ if(!$Vars.net.client()) hurt(s.team, s.x, s.y, 50, dmg); FX.implode.at(s.x, s.y, R); $Effect.shake(8, 30, s.x, s.y); $Sounds.explosionReactor.at(s.x, s.y, 1.4, 0.5); }
            }, draw(s){
                let f = s.t / s.life;
                $Draw.color(VOID, 0.25); $Fill.circle(s.x, s.y, 14 + f * 6);
                $Draw.color(VOID, 0.8); $Lines.stroke(2);
                for(let k = 0; k < 4; k++){ $Lines.arc(s.x, s.y, R * (1 - ((f * 2 + k / 4) % 1)), 0.25, $Time.time * 4 + k * 90); }
                $Draw.color($Color.black); $Fill.circle(s.x, s.y, 6 + f * 8);
            }});
        }
function $c29(o){ return () => { if(o.dead) return; hurt(o.team, o.x, o.y, o.hitSize, o.maxHealth * 0.05, false); enemiesIn(o.team, o.x, o.y, o.hitSize * 1.2, $f40); $Fx.dynamicExplosion.at(o.x, o.y, 1.5); $Effect.shake(4, 12, o.x, o.y); }; }
function $f30(e){ e.apply($StatusEffects.disarmed, 20); e.apply($StatusEffects.slow, 20); e.vel.scl(0.7); }
function $c31(hit, dmg){ return e => { if(hit.contains(e.id)) return; hit.add(e.id); e.damage((dmg) * 0.95 /*v86*/); e.apply($StatusEffects.unmoving, 50); e.apply($StatusEffects.slow, 180); }; }
function $c32(jumps){ return o => {
            let pts = [{x: o.x, y: o.y}], hit = new IntSet(), cur = o, dmg = o.maxHealth * 0.03 + 30;
            for(let i = 0; i < jumps; i++){
                let nx = $Units.closestEnemy(o.team, cur.x, cur.y, i == 0 ? o.type.maxRange + 40 : 90, boolf($c41(o, hit)));
                if(nx == null) break;
                hit.add(nx.id); nx.damage((dmg) * 0.95 /*v86*/); nx.apply($StatusEffects.shocked, 60); pts.push({x: nx.x, y: nx.y}); cur = nx;
            }
            if(pts.length < 2) return false;
            add({life: 18, pts: pts, draw(s){ $Draw.color(AQUAH, AQUA, s.t / s.life); $Lines.stroke(2.2 * (1 - s.t / s.life)); for(let i = 1; i < s.pts.length; i++) zig(s.pts[i - 1].x, s.pts[i - 1].y, s.pts[i].x, s.pts[i].y, i * 31); }});
            $Sounds.shootArc.at(o.x, o.y, 1.1);
        }; }
function $c33(s, R, dmg){ return e => { if(!e.within(s.o, R - 24)){ e.damage((dmg) * 0.95 /*v86*/); e.impulseNet(tmp.set(s.o.x - e.x, s.o.y - e.y).setLength(e.mass() * 0.3)); } }; }
function $c34(o){ return e => ok(e, o.team); }
function $c35(s, r, dmg){ return c => enemiesIn(s.team, s.x + c.x, s.y + c.y, r, $c42(dmg)); }
function $c36(f, s, r){ return (c, i) => {
                    $Draw.color(HEAL, (0.15 + 0.15 * $Mathf.absin($Time.time + i * 10, 5, 1)) * f); $Fill.poly(s.x + c.x, s.y + c.y, 6, r - 1, 0);
                    $Draw.color(HEALH, 0.8 * f); $Lines.stroke(1.4); $Lines.poly(s.x + c.x, s.y + c.y, 6, r - 1, 0);
                }; }
function $c37(o){ return e => ok(e, o.team); }
function $c38(s, ex, ey, dmg){ return e => { if(Intersector.distanceSegmentPoint(s.o.x, s.o.y, ex, ey, e.x, e.y) < e.hitSize / 2 + 6) e.damage((dmg) * 0.95 /*v86*/); }; }
function $c39(s){ return e => { e.impulseNet(tmp.set(s.x - e.x, s.y - e.y).setLength(e.mass() * 0.5 * $Time.delta)); e.apply($StatusEffects.slow, 10); }; }
function $f40(e){ return (e.apply($StatusEffects.unmoving, 60)); }
function $c41(o, hit){ return e => ok(e, o.team) && !hit.contains(e.id); }
function $c42(dmg){ return e => { e.damage((dmg) * 0.95 /*v86*/); e.apply($StatusEffects.slow, 30); }; }
