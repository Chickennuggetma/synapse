// v7.7: unit traits. Every modded unit line gets a signature ability (with its own visual effects) plus a strength and a
// weakness, so each line plays differently and has counters:
//   Titans (Dominion..Paramount)      (their charge was removed in v18.4: they are gunners)   + immune to knockback-stagger statuses   - exposed back (+40% from behind)
//   Luminaries (Magnetar..Genesis)    Aegis Dome: a hex dome that eats enemy bullets and shields allies.                                       - fragile emitters (+100% while shocked/electrified)
//   Arachnids (Theraphos..Nyxarach)   Web Snare: a web zone that mires enemy ground units.                                                     - brittle joints (+40% from explosions)
//   Eclipse (Corona..Oblivion)        Solar Flare: a burst of homing sun-motes.                                                                - frost-brittle (+50% while wet/freezing)
//   Polyhedra (Dodeca..Apeiron)       Prism Lattice: laser lattice strung between allies that burns enemies crossing it.                       - overloads (+35% from lasers)
//   Leviathans (Bowhead..Tiamat)      Tidal Surge: a rolling wave that shoves and drenches.                                                    - keel blind spot (+35% from air units)
//   Nudibranchs (Glaucus..Thalassa)   Biolume Cloud: ink that disarms enemies and heals allies inside.                                         - soft-bodied (+60% while burning)
//   Tanks (Pike..Armageddon)          Breach Round: an AP shell through the whole line, molten wake; treads crush small units.   + front armour (-30% from the front)   - rear (+50% from behind)
//   Hovers (Skiff..Hurricane)         Afterburner Drift: a dash that leaves a burning wake.       + evasive (25% dodge while moving fast)   - hull breach (+35% from piercing shots)
//   Strike (Kestrel..Simurgh)         Strafing Run: a line of bomblets toward the target.                                                      - flak-shy (+40% from anti-air-only shots)
//   Miasma (Mote..Pandemic)           Spore Bloom: a pod that bursts into a corroding cloud (also on death).   + regrows inside spore clouds    - flammable (+80% while burning)
//   Snipers (Spotter..Meridian)       Smoke & Relocate: pops smoke and sprints when enemies close in.          + dug in (-35% while still)    - close quarters (+60% within 12 tiles)
//   Forge (Cinder..Vulcan)            Heat Overload: below a third of its health it vents a firestorm, once.   + fireproof, heals in slag     - quench (+60% and slowed while wet)
//   Orbital (Pinpoint..Empyrean)      Satellite Defence: satellites shoot down enemy bullets nearby.                                           - close range (+40% within 10 tiles)
//   Core units (Epsilon..Ascendant)   Nanite Burst: a swarm that repairs nearby blocks and allies.                                             - (Epsilon..Eta) light frames (+20%)
//   Amalgam                           Cataclysm: unleashes several other lines' abilities at once.                                            - unstable fusion (each Cataclysm costs 1% health)
//   Spar organisms                    Death Burst: acid spray when they die.                    + regenerate after 4 s without being hurt     - organic (+50% while burning)
//   Gulpo                             Bubble Barrage.
const $Color = Color, $Units = Units, $Vars = Vars, $Angles = Angles, $Mathf = Mathf, $Lines = Lines, $Effect = Effect, $Draw = Draw, $Math = Math, $Fill = Fill, $Groups = Groups, $Time = Time, $Sounds = Sounds, $Fx = Fx, $StatusEffects = StatusEffects, $EventType = EventType, $Log = Log;
let war = require("sparwar");
const P = "synapse-";
function C(h){ return $Color.valueOf(h); }
const COL = {dust: C("b8a58a"), crack: C("6e5a46"), hex: C("84f491"), web: C("e8e8f0"), sun: C("ffd37f"), sunH: C("fff4c8"), prism: C("c8b8ff"),
    foam: C("e8f6ff"), sea: C("5fa8e8"), ink: C("1c1a2e"), bio: C("6ef0ff"), molten: C("ff9a45"), moltenH: C("ffe0a8"), fire: C("ff6a3a"),
    spore: C("9cec52"), smoke: C("8a8c96"), heat: C("ff7a3c"), nano: C("8cd8ff"), acid: C("c8f060"), bubble: C("bfe8ff")};
const LINES = {
    titan: "dominion hegemon imperator autarch paramount", lumin: "magnetar blazar singularity hypernova genesis",
    arach: "theraphos nephilos arachnarch broodmother nyxarach", eclipse: "corona syzygy totality occultation oblivion",
    poly: "dodeca icosa myriad chiliagon apeiron", levi: "bowhead cachalot leviathan kraken tiamat",
    nudi: "glaucus tethys hexabranch chromodoris thalassa", tank: "pike halberd ironclad juggernaut colossus warden tyrant goliath titanus armageddon",
    hover: "skiff cutter corsair marauder reaver scourge ravager devastator annihilator hurricane",
    strike: "kestrel merlin harrier goshawk peregrine gyrfalcon condor lammergeier roc simurgh",
    miasma: "mote wisp haze miasma pall blight pestis plague contagion pandemic",
    sniper: "",
    forge: "cinder ember scoria clinker smelter furnace crucible foundry caldera vulcan",
    orbital: "",
    frost: "",
    core: "epsilon zeta eta ascendant", amalgam: "amalgam", gulpo: "gulpo"};
let info = new ObjectMap();             // UnitType -> {g, t, n}
let cd = {}, pd = {}, live = [], idle = {}, overloaded = {};
let tmp = new Vec2(), tmp2 = new Vec2();

function ok(o, team){ return o != null && o.team != team && !o.dead && !war.isProtected(o); }
function enemiesIn(team, x, y, r, f){ $Units.nearbyEnemies(team, x, y, r, cons($c7(team, f))); }
function hurtArea(team, x, y, r, dmg, ground, air){
    enemiesIn(team, x, y, r, $c8(air, ground, dmg));
    if(ground) $Vars.indexer.allBuildings(x, y, r, cons($c9(team, dmg)));
}
function behind(victim, src){ return src != null && !$Angles.within(victim.rotation, victim.angleTo(src), 120); }
function front(victim, src){ return src != null && $Angles.within(victim.rotation, victim.angleTo(src), 50); }
function isLaser(bt){ return bt instanceof LaserBulletType || bt instanceof ContinuousLaserBulletType || bt instanceof LaserBoltBulletType || bt instanceof ContinuousFlameBulletType; }

// ---------------------------------------------------------------------------------------------------- visual effects
function rays(e, n, len, w){ for(let i = 0; i < n; i++){ let a = $Mathf.randomSeed(e.id + i, 360); $Lines.stroke(w * e.fout()); $Lines.lineAngle(e.x, e.y, a, len * e.finpow()); } }
const FX = {
    ring: new $Effect(32, 400, cons(e => { $Draw.color(e.color); $Lines.stroke(e.fout() * 3); $Lines.circle(e.x, e.y, e.rotation * e.finpow()); $Draw.reset(); })),
    fissure: new $Effect(70, 500, cons(e => {
        let r = e.rotation;
        $Draw.color(COL.crack, COL.dust, e.fin()); $Draw.alpha(e.fout());
        for(let i = 0; i < 9; i++){
            let a = $Mathf.randomSeed(e.id + i * 7, 360), px = e.x, py = e.y;
            $Lines.stroke(2.4 * e.fout());
            for(let k = 1; k <= 4; k++){
                let aa = a + $Mathf.randomSeedRange(e.id + i * 13 + k, 28), d = r * 0.25 * $Math.min(1, e.fin() * 3);
                let nx = px + $Angles.trnsx(aa, d), ny = py + $Angles.trnsy(aa, d);
                $Lines.line(px, py, nx, ny); px = nx; py = ny;
            }
        }
        $Draw.color(COL.dust, e.fout() * 0.6);
        $Angles.randLenVectors(e.id, 22, r * (0.3 + e.finpow() * 0.8), new Floatc2({get: $c10(e)}));
        $Draw.reset();
    })),
    sunburst: new $Effect(40, 300, cons(e => {
        $Draw.color(COL.sunH, COL.sun, e.fin()); rays(e, 14, e.rotation, 3);
        $Draw.color(COL.sun, e.fout() * 0.16); $Fill.circle(e.x, e.y, e.rotation * 0.3 * e.fout()); $Draw.reset();
    })),
    afterimage: new $Effect(26, 200, cons(e => {
        if(!(e.data instanceof UnitType)) return;
        $Draw.color(COL.bio, e.fout() * 0.6); $Draw.mixcol(COL.bio, 1);
        $Draw.rect(e.data.fullIcon, e.x, e.y, e.rotation - 90); $Draw.reset();
    })),
    steam: new $Effect(50, cons(e => {
        $Draw.color($Color.white, COL.smoke, e.fin()); $Draw.alpha(e.fout() * 0.7);
        $Angles.randLenVectors(e.id, 5, 4 + e.fin() * 18, 90, 40, new Floatc2({get: $c11(e)}));
        $Draw.reset();
    })),
    heatwave: new $Effect(60, 500, cons(e => {
        $Draw.color(COL.moltenH, COL.heat, e.fin()); $Lines.stroke(e.fout() * 6); $Lines.circle(e.x, e.y, e.rotation * e.finpow());
        $Draw.color(COL.fire, e.fout());
        $Angles.randLenVectors(e.id, 40, e.rotation * e.finpow() * 1.1, new Floatc2({get: $c12(e)}));
        $Draw.reset();
    })),
    zap: new $Effect(14, 400, cons(e => {
        if(e.data == null) return;
        $Draw.color(COL.nano, $Color.white, e.fin()); $Lines.stroke(1.6 * e.fout());
        $Lines.line(e.x, e.y, e.data.x, e.data.y); $Fill.circle(e.data.x, e.data.y, 3 * e.fout()); $Draw.reset();
    })),
    nanites: new $Effect(50, 300, cons(e => {
        $Draw.color(COL.nano, $Color.white, e.fin());
        for(let i = 0; i < 18; i++){
            let a = $Mathf.randomSeed(e.id + i, 360) + e.fin() * 240, d = e.rotation * (1 - e.finpow()) + 4;
            $Fill.square(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), 1.4 * e.fout() + 0.4, a);
        }
        $Draw.reset();
    })),
    acid: new $Effect(40, 200, cons(e => {
        $Draw.color(COL.acid, COL.spore, e.fin());
        $Angles.randLenVectors(e.id, 14, e.rotation * e.finpow(), new Floatc2({get: $c13(e)}));
        $Draw.reset();
    })),
    pop: new $Effect(16, cons(e => { $Draw.color(COL.bubble); $Lines.stroke(e.fout() * 1.5); $Lines.circle(e.x, e.y, 2 + e.fin() * 6); $Draw.reset(); }))
};

// ---------------------------------------------------------------------------------------------------- live objects
// each: {t, life, update(o, dt), draw(o)}
function add(o){ o.t = 0; live.push(o); return o; }

// ---------------------------------------------------------------------------------------------------- abilities
let GROUPS = {
    lumin: {cd: 16, range: u => u.type.maxRange + 40, use(u, t){
        let R = 56 + t * 16;
        add({life: 240, u: u, R: R, team: u.team, absorbs: 10 + t * 8, update(o){
            if(o.u.dead){ o.t = o.life; return; }
            o.x = o.u.x; o.y = o.u.y;
            if(o.absorbs > 0) $Groups.bullet.intersect(o.x - o.R, o.y - o.R, o.R * 2, o.R * 2, cons($c14(o)));
        }, draw(o){
            if(o.x == null) return;
            let f = $Math.min(1, o.t / 12, (o.life - o.t) / 20), sh = $Mathf.absin($Time.time, 6, 0.3);
            $Draw.color(COL.hex, 0.12 * f); $Fill.poly(o.x, o.y, 6, o.R);
            $Draw.color(COL.hex, (0.6 + sh) * f); $Lines.stroke(2); $Lines.poly(o.x, o.y, 6, o.R);
            $Lines.stroke(1);
            for(let i = 0; i < 6; i++){ let a = i * 60 + 30; $Lines.poly(o.x + $Angles.trnsx(a, o.R * 0.55), o.y + $Angles.trnsy(a, o.R * 0.55), 6, o.R * 0.28, 0); }
            $Lines.poly(o.x, o.y, 6, o.R * 0.28);
        }, shield: true});
        $Sounds.shockwaveTower.at(u.x, u.y, 1.2, 0.5);
    }},
    arach: {cd: 10, range: u => u.type.maxRange + 60, use(u, t, tg){
        let x = tg.x, y = tg.y, R = 44 + t * 12, sx = u.x, sy = u.y;
        add({life: 30, draw(o){ let f = o.t / o.life; $Draw.color(COL.web); $Fill.circle($Mathf.lerp(sx, x, f), $Mathf.lerp(sy, y, f) + $Mathf.slope(f) * 30, 3); }});
        $Time.run(30, $c15(x, y, R, u));
    }},
    eclipse: {cd: 12, range: u => u.type.maxRange + 80, use(u, t){
        let n = 6 + t * 3, dmg = u.maxHealth * 0.012;
        for(let i = 0; i < n; i++){
            let a = i * 360 / n;
            add({life: 200, x: u.x, y: u.y, a: a, team: u.team, trail: [], tg: null, update(o){
                o.trail.push(o.x, o.y); if(o.trail.length > 16) o.trail.splice(0, 2);
                if(o.t < 30){ o.x += $Angles.trnsx(o.a, 3); o.y += $Angles.trnsy(o.a, 3); return; }
                if(o.tg == null || o.tg.dead) o.tg = $Units.closestEnemy(o.team, o.x, o.y, 400, boolf($c16(o)));
                if(o.tg == null){ o.t = o.life; return; }
                o.a = $Angles.moveToward(o.a, $Angles.angle(o.x, o.y, o.tg.x, o.tg.y), 12);
                o.x += $Angles.trnsx(o.a, 6); o.y += $Angles.trnsy(o.a, 6);
                if(o.tg.within(o.x, o.y, o.tg.hitSize / 2 + 4)){ o.tg.damage((dmg) * 0.95 /*v86*/); $Fx.hitBulletColor.at(o.x, o.y, 0, COL.sun); o.t = o.life; }
            }, draw(o){
                for(let k = 2; k < o.trail.length; k += 2){ $Draw.color(COL.sun, k / o.trail.length); $Lines.stroke(2.4 * k / o.trail.length); $Lines.line(o.trail[k - 2], o.trail[k - 1], o.trail[k], o.trail[k + 1]); }
                $Draw.color(COL.sunH); $Fill.circle(o.x, o.y, 2.6); $Draw.color(COL.sun, 0.4); $Fill.circle(o.x, o.y, 5);
            }});
        }
        FX.sunburst.at(u.x, u.y, u.hitSize * 1.5); $Sounds.shootArc.at(u.x, u.y, 1.4);
    }},
    poly: {cd: 14, range: u => 260, use(u, t){
        let mates = [];
        $Units.nearby(u.team, u.x, u.y, 220, cons($c17(u, mates, t)));
        if(mates.length == 0) return false;
        let dmg = u.maxHealth * 0.004;
        add({life: 360, u: u, mates: mates, team: u.team, update(o){
            if(o.u.dead){ o.t = o.life; return; }
            if(o.t % 10 >= $Time.delta) return;
            o.mates.forEach($c18(o, dmg));
        }, draw(o){
            if(o.u.dead) return;
            let f = $Math.min(1, o.t / 10, (o.life - o.t) / 20);
            o.mates.forEach($c19(f, o));
            $Draw.color(COL.prism, f); $Lines.poly(o.u.x, o.u.y, 3, 10, -$Time.time * 2);
        }});
    }},
    levi: {cd: 15, range: u => u.type.maxRange, use(u, t, tg){
        let a = u.angleTo(tg), w = 60 + t * 14, len = 260 + t * 50, dmg = u.maxHealth * 0.02, hit = new IntSet();
        add({life: $Math.floor(len / 5), x: u.x, y: u.y, a: a, w: w, team: u.team, update(o){
            o.x += $Angles.trnsx(o.a, 5); o.y += $Angles.trnsy(o.a, 5);
            enemiesIn(o.team, o.x, o.y, o.w, $c20(o, hit, dmg));
            if($Mathf.chance(0.5)) $Fx.bubble.at(o.x + $Angles.trnsx(o.a + 90, $Mathf.range(o.w)), o.y + $Angles.trnsy(o.a + 90, $Mathf.range(o.w)));
        }, draw(o){
            let f = $Math.min(1, (o.life - o.t) / 10);
            for(let k = 0; k < 3; k++){
                $Draw.color(k == 0 ? COL.sea : COL.foam, (0.5 + k * 0.2) * f); $Lines.stroke(6 - k * 2);
                $Lines.arc(o.x - $Angles.trnsx(o.a, k * 5), o.y - $Angles.trnsy(o.a, k * 5), o.w, 0.38, o.a - 68 + $Mathf.sin($Time.time + k, 3, 4));
            }
        }});
        $Sounds.shockwaveTower.at(u.x, u.y, 0.7, 0.6);
    }},
    nudi: {cd: 16, range: u => u.type.maxRange + 40, use(u, t, tg){
        let R = 60 + t * 12, x = tg.x, y = tg.y;
        add({life: 300, x: x, y: y, R: R, team: u.team, heal: u.maxHealth * 0.002, update(o){
            if(o.t % 30 >= $Time.delta) return;
            enemiesIn(o.team, o.x, o.y, o.R, $f21);
            $Units.nearby(o.team, o.x, o.y, o.R, cons($c22(o)));
        }, draw(o){
            let f = $Math.min(1, o.t / 20, (o.life - o.t) / 40);
            for(let i = 0; i < 9; i++){
                let a = $Mathf.randomSeed(i * 31 + o.R, 360) + o.t * 0.2, d = o.R * $Mathf.randomSeed(i * 17, 0.2, 0.75);
                $Draw.color(COL.ink, 0.55 * f); $Fill.circle(o.x + $Angles.trnsx(a, d), o.y + $Angles.trnsy(a, d), o.R * 0.45);
            }
            for(let i = 0; i < 16; i++){
                let a = $Mathf.randomSeed(i * 7, 360) + o.t * 0.6, d = o.R * $Mathf.randomSeed(i * 3, 0.1, 0.9);
                $Draw.color(COL.bio, f * $Mathf.absin(o.t + i * 9, 6, 1)); $Fill.circle(o.x + $Angles.trnsx(a, d), o.y + $Angles.trnsy(a, d), 1.6);
            }
        }});
    }},
    tank: {cd: 9, range: u => u.type.maxRange * 1.2, use(u, t, tg){
        let a = u.angleTo(tg), len = u.type.maxRange * 1.5, dmg = u.maxHealth * 0.06;
        let ex = u.x + $Angles.trnsx(a, len), ey = u.y + $Angles.trnsy(a, len), hit = new IntSet();
        enemiesIn(u.team, (u.x + ex) / 2, (u.y + ey) / 2, len / 2 + 10, $c23(u, ex, ey, hit, dmg));
        add({life: 50, x: u.x, y: u.y, ex: ex, ey: ey, draw(o){
            let f = 1 - o.t / o.life;
            $Draw.color(COL.molten, f); $Lines.stroke(5 * f); $Lines.line(o.x, o.y, o.ex, o.ey);
            $Draw.color(COL.moltenH, f); $Lines.stroke(1.8 * f); $Lines.line(o.x, o.y, o.ex, o.ey);
        }});
        $Fx.instShoot.at(u.x + $Angles.trnsx(a, u.hitSize * 0.6), u.y + $Angles.trnsy(a, u.hitSize * 0.6), a, COL.molten);
        $Effect.shake(2 + t * 0.6, 10, u.x, u.y); $Sounds.shootForeshadow.at(u.x, u.y, 1.2, 0.5);
    }},
    hover: {cd: 8, range: u => u.type.maxRange + 30, use(u, t, tg){
        let side = $Mathf.randomBoolean() ? 70 : -70, a = u.angleTo(tg) + side;
        u.impulseNet(tmp.trns(a, u.mass() * (5 + t * 0.4)));
        let pts = [], dmg = u.maxHealth * 0.01 + 4;
        add({life: 200, u: u, pts: pts, team: u.team, update(o){
            if(o.t < 30 && !o.u.dead) o.pts.push({x: o.u.x, y: o.u.y, t: o.t});
            if(o.t % 15 >= $Time.delta) return;
            o.pts.forEach($c24(o, t, dmg));
        }, draw(o){
            for(let i = 0; i < o.pts.length; i++){
                let p = o.pts[i], f = 1 - o.t / o.life;
                $Draw.color(COL.fire, COL.moltenH, $Mathf.absin($Time.time + i * 5, 3, 1)); $Draw.alpha(f * 0.8);
                $Fill.circle(p.x, p.y, (3 + t * 0.5) * f + $Mathf.absin($Time.time + i * 3, 2, 1.5));
            }
        }});
    }},
    strike: {cd: 13, range: u => u.type.maxRange + 60, use(u, t, tg){
        let a = u.angleTo(tg), n = 4 + t, dmg = u.maxHealth * 0.03, step = 14 + t * 2;
        for(let i = 0; i < n; i++){
            let d = u.dst(tg) - (n / 2 - i) * step, x = u.x + $Angles.trnsx(a, d), y = u.y + $Angles.trnsy(a, d);
            add({life: 20 + i * 5, x: x, y: y, sx: u.x, sy: u.y, team: u.team, update(o){
                if(o.t + $Time.delta >= o.life){ hurtArea(o.team, o.x, o.y, 18 + t * 2, dmg, true, false); $Fx.blastExplosion.at(o.x, o.y); FX.ring.at(o.x, o.y, 30 + t * 3, COL.molten); }
            }, draw(o){ let f = o.t / o.life; $Draw.color(COL.molten); $Fill.circle($Mathf.lerp(o.sx, o.x, f), $Mathf.lerp(o.sy, o.y, f), 2 * (1 - f) + 1); }});
        }
    }},
    miasma: {cd: 14, range: u => u.type.maxRange + 40, use(u, t, tg){ spores(u.team, tg.x, tg.y, t, u.maxHealth); }},
    sniper: {cd: 18, range: u => 12 * 8, use(u, t){
        add({life: 360, x: u.x, y: u.y, R: 50 + t * 6, team: u.team, update(o){
            if(o.t % 20 < $Time.delta) enemiesIn(o.team, o.x, o.y, o.R, $f25);
        }, draw(o){
            let f = $Math.min(1, o.t / 10, (o.life - o.t) / 60);
            for(let i = 0; i < 12; i++){
                let a = $Mathf.randomSeed(i * 13, 360) + o.t * 0.15, d = o.R * $Mathf.randomSeed(i * 5, 0.1, 0.8);
                $Draw.color(COL.smoke, 0.5 * f); $Fill.circle(o.x + $Angles.trnsx(a, d), o.y + $Angles.trnsy(a, d), o.R * 0.4);
            }
        }});
        u.apply($StatusEffects.overclock, 200); u.apply($StatusEffects.fast, 200);
        FX.ring.at(u.x, u.y, 60, COL.smoke);
    }},
    core: {cd: 10, range: u => 200, auto: true, use(u, t){
        let R = 80 + t * 30, amt = 0.04 + t * 0.02;
        $Vars.indexer.eachBlock(u.team, u.x, u.y, R, boolf($f26), cons($c27(amt)));
        $Units.nearby(u.team, u.x, u.y, R, cons($c28(amt)));
        FX.nanites.at(u.x, u.y, R);
    }},
    amalgam: {cd: 22, range: u => u.type.maxRange, use(u, t, tg){
        ["arach", "eclipse", "levi", "miasma", "strike"].forEach($c29(u, tg));
        u.damagePierce(u.maxHealth * 0.01);   // unstable fusion
        FX.sunburst.at(u.x, u.y, 300);
    }},
    gulpo: {cd: 6, range: u => 200, use(u, t, tg){
        for(let i = 0; i < 10; i++){
            let a = u.angleTo(tg) + $Mathf.range(30), sp = $Mathf.random(1.5, 3);
            add({life: 80 + i * 4, x: u.x, y: u.y, vx: $Angles.trnsx(a, sp), vy: $Angles.trnsy(a, sp), r: $Mathf.random(2, 5), team: u.team, update(o){
                o.x += o.vx; o.y += o.vy; o.vx *= 0.98; o.vy *= 0.98;
                let hit = false; enemiesIn(o.team, o.x, o.y, o.r + 4, e => { if(!hit){ hit = true; e.damage((400) * 0.95 /*v86*/); } });
                if(hit || o.t + $Time.delta >= o.life){ FX.pop.at(o.x, o.y); o.t = o.life; }
            }, draw(o){ $Draw.color(COL.bubble, 0.6); $Lines.stroke(1); $Lines.circle(o.x, o.y, o.r); $Draw.color($Color.white, 0.8); $Fill.circle(o.x - o.r * 0.35, o.y + o.r * 0.35, o.r * 0.25); }});
        }
    }}
};

function spores(team, x, y, t, hp){
    let R = 40 + t * 8, dmg = $Math.max(4, hp * 0.0025);
    add({life: 72, x: x, y: y, draw(o){ let f = o.t / o.life; $Draw.color(COL.spore); $Fill.circle(o.x, o.y, 3 + f * 5 + $Mathf.absin($Time.time, 2, 2)); $Draw.color(COL.acid); $Fill.circle(o.x, o.y, 2 + f * 2); }});
    $Time.run(72, $c30(x, y, R, team, dmg));
}

// ---------------------------------------------------------------------------------------------------- strengths and weaknesses (damage taken)
let pend = {}, pendN = 0;     // v14.14: unit id -> {u, d} pooled trait damage (+) or refund (-)
const MOD = {
    titan: (u, b, src) => behind(u, src) ? 1.4 : 1,
    lumin: (u) => u.hasEffect($StatusEffects.shocked) || u.hasEffect($StatusEffects.electrified) ? 2 : 1,
    arach: (u, b) => b.type.splashDamage > 0 && b.type.splashDamageRadius > 10 ? 1.4 : 1,
    eclipse: (u) => u.hasEffect($StatusEffects.wet) || u.hasEffect($StatusEffects.freezing) ? 1.5 : 1,
    poly: (u, b) => isLaser(b.type) ? 1.35 : 1,
    levi: (u, b, src) => src instanceof Unit && src.isFlying() ? 1.35 : 1,
    nudi: (u) => u.hasEffect($StatusEffects.burning) ? 1.6 : 1,
    tank: (u, b, src) => behind(u, src) ? 1.5 : front(u, src) ? 0.7 : 1,
    hover: (u, b) => (b.type.pierce || b.type instanceof RailBulletType) ? 1.35 : 1,
    strike: (u, b) => !b.type.collidesGround && b.type.collidesAir ? 1.4 : 1,
    miasma: (u) => u.hasEffect($StatusEffects.burning) ? 1.8 : 1,
    sniper: (u, b, src) => (src != null && u.within(src, 96) ? 1.6 : 1) * (u.vel.len() < 0.05 ? 0.65 : 1),
    forge: (u) => u.hasEffect($StatusEffects.wet) ? 1.6 : 1,
    orbital: (u, b, src) => src != null && u.within(src, 80) ? 1.4 : 1,
    frost: (u, b, src) => (src instanceof Unit && info.get(src.type) != null && info.get(src.type).g == "forge" ? 1.75 : 1) * (u.hasEffect($StatusEffects.burning) || u.hasEffect($StatusEffects.melting) ? 1.4 : 1),
    core: (u, t) => 1.2,
    spar: (u) => u.hasEffect($StatusEffects.burning) ? 1.5 : 1
};

let infoSet = new ObjectSet(), shieldFlag = {on: false};       // v14.19: damage-hub gate
let infoById = {};          // v14.19: type id -> info (a script lookup instead of a Java map call on every hit)
function infoOf(t){ let id = t.id, v = infoById[id]; if(v === undefined){ v = infoById[id] = info.get(t) || null; if(v != null){ v.asc = v.g == "core" && v.n == "ascendant"; v.f = v.asc ? null : MOD[v.g] || null; v.src = v.f != null && v.f.length >= 3; } } return v; }
require("kit").onDamageF("traits", {units: infoSet, flag: shieldFlag}, (e, b, u) => {
    return $t1(u, b);
});


// ---------------------------------------------------------------------------------------------------- per-unit upkeep: abilities, passives
let tick = 0, shields = 0, shieldsOf = {};
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    if(pendN > 0){
        let p = pend; pend = {}; pendN = 0;
        for(let k in p){ let q = p[k]; $t2(q); }
    }
    return $t3();
});
let budget = 0, cursor = 0, curTeam = null, tiers = require("tiers");
// v8.4: the weak alternatives for tiers 1-4 (every ~9 s)
const WEAK = {
    tank(u, t, tg){      // Shove: a nudge and a knock to the nearest ground enemy
        if(!(tg instanceof Unit) || tg.isFlying() || !tg.within(u, u.hitSize + 40)) return;
        tg.impulseNet(tmp.set(tg.x - u.x, tg.y - u.y).setLength(tg.mass() * 1.2)); tg.damage((u.maxHealth * 0.02) * 0.95 /*v86*/); $Fx.hitBulletBig.at(tg.x, tg.y);
    },
    hover(u, t, tg){     // Boost: a short burst of speed, no burning wake
        u.impulseNet(tmp.trns(u.rotation, u.mass() * 2.2)); $Fx.smokeCloud.at(u.x, u.y);
    },
    strike(u, t, tg){    // Flare Bomb: one small bomb on the target
        let x = tg.x, y = tg.y, team = u.team, dmg = 25 + t * 20;
        $Fx.spawnShockwave.at(x, y, 12); $Time.run(30, $c31(team, x, y, dmg));
    },
    miasma(u, t, tg){    // Spore Puff: slows enemies right next to it
        $Fx.sporeSlowed.at(u.x, u.y); enemiesIn(u.team, u.x, u.y, 24 + t * 4, $f32);
    },
    sniper(u, t, tg){    // Steady Aim: fires a little faster for 3 s
        u.apply($StatusEffects.overclock, 180); $Fx.circleColorSpark.at(u.x, u.y, 0, $Color.valueOf("ff8a6a"));
    },
    core(u, t, tg){      // Patch: mends itself a little
        u.heal(u.maxHealth * 0.04); $Fx.healWave.at(u.x, u.y);
    }
};
const unitF = boolf(o => ok(o, curTeam)), buildF = boolf(b => !war.isProtected(b)), dmgF = boolf(b => b.damaged());
function upkeep(u){
            let inf = info.get(u.type); if(inf == null || u.dead) return;
            let g = GROUPS[inf.g], t = inf.t, k = u.id, basic = tiers.basic(u.type);
            // passives
            if(inf.g == "forge"){
                if(u.hasEffect($StatusEffects.wet)){ u.apply($StatusEffects.slow, 30); if($Mathf.chance(0.4)) FX.steam.at(u.x + $Mathf.range(u.hitSize / 2), u.y + $Mathf.range(u.hitSize / 2)); }
                let p = Puddles.get(u.tileOn()); if(p != null && p.liquid == Liquids.slag) u.heal(u.maxHealth * 0.002);
                if(!overloaded[k] && u.health < u.maxHealth * 0.33 && basic){   // v8.4: tiers 1-4 just pop a small flare of heat
                    overloaded[k] = true;
                    hurtArea(u.team, u.x, u.y, 28, u.maxHealth * 0.02, true, false); $Fx.fireballsmoke.at(u.x, u.y);
                }
                if(!overloaded[k] && u.health < u.maxHealth * 0.33){
                    overloaded[k] = true;
                    let R = 60 + t * 18; hurtArea(u.team, u.x, u.y, R, u.maxHealth * 0.08, true, true);
                    enemiesIn(u.team, u.x, u.y, R, $f33);
                    FX.heatwave.at(u.x, u.y, R); $Effect.shake(6, 30, u.x, u.y);
                }
            }
            if(inf.g == "miasma"){
                for(let i = 0; i < live.length; i++){ let o = live[i]; if(o.cloud && o.team == u.team && u.within(o.x, o.y, o.R)){ u.heal(u.maxHealth * 0.003); break; } }
            }
            if(inf.g == "spar" && $Time.time - (idle[k] || 0) > 240 && u.damaged()) u.heal(u.maxHealth * 0.0015);
            if(inf.g == "tank" && u.vel.len() > 0.1){
                enemiesIn(u.team, u.x + $Angles.trnsx(u.rotation, u.hitSize * 0.5), u.y + $Angles.trnsy(u.rotation, u.hitSize * 0.5), u.hitSize * 0.45, $c34(u));
            }
            if(inf.g == "orbital"){
                let n = 1 + $Math.floor(t / 3);
                if((pd[k] || 0) <= $Time.time){
                    pd[k] = $Time.time + (basic ? 90 : $Math.max(10, 30 - t * 2));   // v8.4: basic uplinks swat a bullet every 1.5 s
                    let R = u.hitSize * 0.9 + 60, shot = 0;
                    $Groups.bullet.intersect(u.x - R, u.y - R, R * 2, R * 2, cons(b => {
                        if(shot >= n || b.team == u.team || !b.type.hittable || !b.within(u.x, u.y, R)) return;
                        shot++; FX.zap.at(u.x + $Mathf.range(u.hitSize), u.y + u.hitSize * 0.5 + 6, 0, COL.nano, new Vec2(b.x, b.y)); b.remove();
                    }));
                }
            }
            if(g == null || inf.g == "hover" || inf.g == "forge" || (inf.g == "tank" && !basic)) return;      // v14.97: the hover line dashes / charges in hoverline.js; v15.07: no tank rail shot (too strong)
            if((cd[k] || 0) > $Time.time) return;
            curTeam = u.team;
            if(basic && WEAK[inf.g] != null){                       // v8.4: tiers 1-4 get a far weaker move instead
                let tw = $Units.closestTarget(u.team, u.x, u.y, u.type.maxRange + 20, unitF, buildF);
                if(tw == null && inf.g != "core"){ cd[k] = $Time.time + 30; return; }
                if(inf.g == "core" && !u.damaged()){ cd[k] = $Time.time + 30; return; }
                WEAK[inf.g](u, t, tw);
                cd[k] = $Time.time + 9 * 60 * $Mathf.random(0.85, 1.15);
                return;
            }
            let tg = inf.g == "sniper" ? $Units.closestEnemy(u.team, u.x, u.y, g.range(u), unitF) : $Units.closestTarget(u.team, u.x, u.y, g.range(u), unitF, buildF);
            if(tg == null && !g.auto){ cd[k] = $Time.time + 20; return; }   // nothing in range: look again in 1/3 s, not every visit
            if(inf.g == "core" && !(u.damaged() || $Vars.indexer.findTile(u.team, u.x, u.y, 200, dmgF) != null)){ cd[k] = $Time.time + 30; return; }
            let r = g.use(u, inf.g == "core" ? (inf.n == "ascendant" ? 4 : t) : t, tg);
            cd[k] = $Time.time + (r === false ? 60 : g.cd * 60 * $Mathf.random(0.85, 1.15));
}

// death bursts (Miasma spores, Spar acid)
Events.on($EventType.UnitDestroyEvent, e => {
    return $t4(e);
});

Events.run(Trigger.draw, () => {
    $t5();
});

Events.on($EventType.ContentInitEvent, () => {
    $t6();
});
Events.on($EventType.WorldLoadEvent, () => { live = []; cd = {}; pd = {}; budget = 0; cursor = 0; idle = {}; overloaded = {}; });

module.exports = {live: () => live.length, groups: GROUPS, info: info, use: (u, tg) => { let inf = info.get(u.type); if(inf != null && GROUPS[inf.g]) GROUPS[inf.g].use(u, inf.t, tg); }};
function $t1(u, b){ try{ return $b1(u, b); }catch(err){} }
function $b1(u, b){
        if(u.dead) return;
        let inf = infoOf(u.type);
        if(shields == 0 && (inf == null || inf.asc)){ if(inf != null) idle[u.id] = $Time.time; return; }
        let m = 1;
        if(inf != null){
            idle[u.id] = $Time.time;
            if(inf.f != null){
                let src = null;
                if(inf.src){ let o = b.owner; src = o != null && (o instanceof Unit || o instanceof Building) ? o : null; }
                m *= inf.f(u, b, src);
            }
            if(inf.g == "hover" && $Mathf.chance(0.25) && u.vel.len() > u.type.speed * 0.6){ m = 0; FX.afterimage.at(u.x, u.y, u.rotation, u.type); }
        }
        if(shields > 0){ let arr = shieldsOf[u.team.id]; if(arr != null) for(let i = 0; i < arr.length; i++){ let o = arr[i]; if(o.x != null && u.within(o.x, o.y, o.R)){ m *= 0.6; break; } } }
        // v14.14: the extra damage / refund is pooled per unit and applied once a frame (in the upkeep loop below)
        if(m > 1.001 || m < 0.999){
            let amt = $Math.max(b.damage, b.type.splashDamage * 0.5);
            if(amt <= 0) return;
            let q = pend[u.id];
            if(q == null){ q = pend[u.id] = {u: u, d: 0}; pendN++; }
            q.d += m > 1 ? (amt * (m - 1)) * 0.95 : -$Math.min(amt, amt * (1 - m));
        }
    }
function $t2(q){ try{ $b2(q); }catch(e){} }
function $b2(q){ if(!q.u.dead){ if(q.d > 0) q.u.damagePierce(q.d); else if(q.d < 0) q.u.heal(-q.d); } }
function $t3(){ try{ return $b3(); }catch(e){ $Log.err("[Synapse] traits: " + e); } }
function $b3(){
        let dt = $Time.delta;
        let sh = 0, by = {};          // v14.19: live shields grouped by team for the damage handler
        for(let i = live.length - 1; i >= 0; i--){ let o = live[i]; o.t += dt; if(o.update) o.update(o, dt); if(o.t >= o.life) live.splice(i, 1); else if(o.shield){ sh++; let tid = o.team != null ? o.team.id : -1; (by[tid] = by[tid] || []).push(o); } }
        shieldsOf = by;
        shields = sh; shieldFlag.on = sh > 0;
        if($Vars.net.client()) return;
        // v7.9.2: instead of every unit at once every 6 ticks (a 20-40 ms burst on big saves), a share of the units is
        // handled each frame so every unit is still visited about once per 6 ticks.
        let n = $Groups.unit.size();
        if(n == 0) return;
        budget = $Math.min(budget + n * dt / 6, n);
        while(budget >= 1){
            budget--;
            if(cursor >= $Groups.unit.size()) cursor = 0;
            let u = $Groups.unit.index(cursor++);
            if(info.get(u.type) != null) upkeep(u);
        }
    }
function $t4(e){ try{ return $b4(e); }catch(err){} }
function $b4(e){
        let u = e.unit, inf = info.get(u.type); if(inf == null) return;
        delete cd[u.id]; delete pd[u.id]; delete idle[u.id]; delete overloaded[u.id];
        if($Vars.net.client()) return;
        if(inf.g == "miasma") spores(u.team, u.x, u.y, inf.t, u.maxHealth);
        if(inf.g == "spar"){ let R = u.hitSize * 1.2 + 10; hurtArea(u.team, u.x, u.y, R, u.maxHealth * 0.05, true, false); }   // v18.9: the splatter (goo.js) shows it
    }
function $t5(){ try{ $b5(); }catch(e){ $Draw.reset(); } }
function $b5(){
        $Draw.z(Layer.effect - 0.5);
        for(let i = 0; i < live.length; i++){ let o = live[i]; if(o.draw) o.draw(o); }
        $Draw.reset();
    }
function $t6(){ try{ $b6(); }catch(e){ $Log.err("[Synapse] traits init: " + e); } }
function $b6(){
        for(let g in LINES) LINES[g].split(" ").forEach($c35(g));
        $Vars.content.units().each(cons($f36));
        $Log.info("[Synapse] traits on " + info.size + " unit types");
    }
function $c7(team, f){ return o => { if(ok(o, team)) f(o); }; }
function $c8(air, ground, dmg){ return o => { if((o.isFlying() ? air : ground)) o.damage((dmg) * 0.95 /*v86*/); }; }
function $c9(team, dmg){ return b => { if(b.team != team && !war.isProtected(b)) b.damage(team,(dmg * 0.5) * 0.95 /*v86*/); }; }
function $c10(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 2 + e.fout() * 5); }
function $c11(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 1.5 + e.fin() * 4); }
function $c12(e){ return (x, y) => $Fill.square(e.x + x, e.y + y, 1 + e.fout() * 3, 45); }
function $c13(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 1 + e.fout() * 3); }
function $c14(o){ return b => {
                if(o.absorbs <= 0 || b.team == o.team || !b.type.absorbable || !b.within(o.x, o.y, o.R)) return;
                b.absorb(); o.absorbs--; $Fx.absorb.at(b.x, b.y);
            }; }
function $c15(x, y, R, u){ return () => add({life: 360, x: x, y: y, R: R, team: u.team, update(o){
            if(o.t % 10 < $Time.delta) enemiesIn(o.team, o.x, o.y, o.R, $f37);
        }, draw(o){
            let f = $Math.min(1, o.t / 10, (o.life - o.t) / 40);
            $Draw.color(COL.web, 0.55 * f); $Lines.stroke(1);
            for(let i = 0; i < 10; i++) $Lines.lineAngle(o.x, o.y, i * 36, o.R);
            for(let k = 1; k <= 4; k++) $Lines.poly(o.x, o.y, 10, o.R * k / 4, 0);
        }}); }
function $c16(o){ return e => ok(e, o.team); }
function $c17(u, mates, t){ return o => { if(o != u && !o.dead && mates.length < 2 + $Math.floor(t / 2)) mates.push(o); }; }
function $c18(o, dmg){ return m => {
                if(m.dead) return;
                enemiesIn(o.team, (o.u.x + m.x) / 2, (o.u.y + m.y) / 2, o.u.dst(m) / 2 + 8, $c38(o, m, dmg));
            }; }
function $c19(f, o){ return m => {
                if(m.dead) return;
                $Draw.color(COL.prism, 0.35 * f); $Lines.stroke(5); $Lines.line(o.u.x, o.u.y, m.x, m.y);
                $Draw.color($Color.white, 0.8 * f); $Lines.stroke(1.4); $Lines.line(o.u.x, o.u.y, m.x, m.y);
                $Draw.color(COL.prism, f); $Lines.poly(m.x, m.y, 3, 8 + $Mathf.absin($Time.time, 4, 3), $Time.time * 2);
            }; }
function $c20(o, hit, dmg){ return e => {
                if($Math.abs($Angles.angleDist(o.a, $Angles.angle(o.x, o.y, e.x, e.y))) > 70) return;
                e.impulseNet(tmp.trns(o.a, e.mass() * 0.9)); e.apply($StatusEffects.wet, 300);
                if(!hit.contains(e.id)){ hit.add(e.id); e.damage((dmg) * 0.95 /*v86*/); }
            }; }
function $f21(e){ return (e.apply($StatusEffects.disarmed, 40)); }
function $c22(o){ return a => a.heal(o.heal * 30 / 60 * 60 / 60); }
function $c23(u, ex, ey, hit, dmg){ return e => {
            if(Intersector.distanceSegmentPoint(u.x, u.y, ex, ey, e.x, e.y) < e.hitSize / 2 + 6 && !hit.contains(e.id)){ hit.add(e.id); e.damage((dmg) * 0.95 /*v86*/); $Fx.hitBulletBig.at(e.x, e.y); }
        }; }
function $c24(o, t, dmg){ return p => enemiesIn(o.team, p.x, p.y, 10 + t, $c39(dmg)); }
function $f25(e){ return (e.apply($StatusEffects.disarmed, 25)); }
function $f26(b){ return (b.damaged()); }
function $c27(amt){ return b => { b.heal(b.maxHealth * amt); $Fx.healBlockFull.at(b.x, b.y, b.block.size, COL.nano, b.block); }; }
function $c28(amt){ return a => { if(a.damaged()) a.heal(a.maxHealth * amt * 0.5); }; }
function $c29(u, tg){ return (k, i) => $Time.run(i * 25, $c40(u, k, tg)); }
function $c30(x, y, R, team, dmg){ return () => add({life: 360, x: x, y: y, R: R, team: team, cloud: true, update(o){
        if(o.t % 30 >= $Time.delta) return;
        enemiesIn(o.team, o.x, o.y, o.R, $c41(dmg));
    }, draw(o){
        let f = $Math.min(1, o.t / 12, (o.life - o.t) / 50);
        for(let i = 0; i < 11; i++){
            let a = $Mathf.randomSeed(i * 19 + o.R, 360) + o.t * 0.3, d = o.R * $Mathf.randomSeed(i * 11, 0.1, 0.8);
            $Draw.color(COL.spore, 0.22 * f); $Fill.circle(o.x + $Angles.trnsx(a, d), o.y + $Angles.trnsy(a, d), o.R * 0.4 + $Mathf.absin(o.t + i * 7, 8, 3));
        }
    }}); }
function $c31(team, x, y, dmg){ return () => { hurtArea(team, x, y, 14, dmg, true, false); $Fx.flakExplosion.at(x, y); }; }
function $f32(e){ return (e.apply($StatusEffects.sporeSlowed, 120)); }
function $f33(e){ return (e.apply($StatusEffects.burning, 400)); }
function $c34(u){ return e => {
                    if(!e.isFlying() && e.hitSize < u.hitSize * 0.5){ e.damage((u.maxHealth * 0.004) * 0.95 /*v86*/); $Fx.hitBulletSmall.at(e.x, e.y); }
                }; }
function $c35(g){ return (n, t) => { let ty = $Vars.content.unit(P + n); if(ty != null) { info.put(ty, {g: g, t: g == "core" ? t : t, n: n}); infoSet.add(ty); } }; }
function $f36(ty){ if(ty.name.indexOf(P + "spar-") == 0) { info.put(ty, {g: "spar", t: 0, n: ty.name}); infoSet.add(ty); } }
function $f37(e){ if(!e.isFlying()){ e.apply($StatusEffects.slow, 20); e.apply($StatusEffects.muddy, 20); e.vel.scl(0.6); } }
function $c38(o, m, dmg){ return e => {
                    if(Intersector.distanceSegmentPoint(o.u.x, o.u.y, m.x, m.y, e.x, e.y) < e.hitSize / 2 + 5){ e.damage((dmg) * 0.95 /*v86*/); $Fx.hitLaserColor.at(e.x, e.y, 0, COL.prism); }
                }; }
function $c39(dmg){ return e => { e.damage((dmg) * 0.95 /*v86*/); e.apply($StatusEffects.burning, 120); }; }
function $c40(u, k, tg){ return () => { if(!u.dead) GROUPS[k].use(u, 4, tg); }; }
function $c41(dmg){ return e => { e.damage((dmg) * 0.95 /*v86*/); e.apply($StatusEffects.corroded, 60); }; }
