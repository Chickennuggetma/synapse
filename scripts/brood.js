// v18.4 (user: "Add an extremely long-range sapper gun to nyxarach that does barely any damage but heals it. Make the gigantic orbital mechanical creature nyxarach has plunge down a gigantic
// tube from its body, which spews out a bunch of very high-tier new crawler-adjacent units ... a Beastmaster ... it trades its offensive ability of itself to just making things that do the work for it").
//   Siphon  a proboscis with a reach of 120 blocks. It winds up, a thread snaps across to the strongest enemy in reach and swings like a plucked string, and beads of life run back along
//           it. It hurts next to nothing. What Nyxarach doesn't need itself goes to Atropos and the brood. Whoever hangs on the thread is marked: every beast of this Nyxarach goes for it
//   Throat  the Puppeteer lets a tube down from its belly to the ground, and swallows the wrong way round: bulges run down the tube, and each spits out a beast
//   Beasts  Scytodes (spits webs and acid from afar), Solifuge (fast, all jaw, eats what it bites), Megarachne (rolls in and bursts)
const $Math = Math, $Interp = Interp, $Color = Color, $Vars = Vars, $EventType = EventType, $Units = Units, $Effect = Effect, $Draw = Draw, $Fill = Fill, $Lines = Lines, $Mathf = Mathf, $Angles = Angles, $Layer = Layer, $Tmp = Tmp, $Core = Core;
(function(){
const Waking = require("profiler").only(["atropos", "nyxarach"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), NYX = require("nyxarach"), AT = require("atropos"), cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), P3 = $Interp.pow3Out, PI = $Math.PI;
const REACH = 960, WIND = 74, DRINK = 210, SNAP = 26, REST = 80, BEAD = 8;       // the siphon, in ticks
const SHADE = 104, FALL = 26, GRIP = 22, SPIT = 34, GONE = 70, HIGH = 1200, RIM = 104, CAP = 14, EVERY = 60 * 70;       // the throat
const SAP = $Color.valueOf("bf92f9"), DEEP = $Color.valueOf("665c9f"), PALE = $Color.valueOf("f3eaff"), GOLD = $Color.valueOf("ffc35c"), GOO = $Color.valueOf("8a62c9"), INK = $Color.valueOf("23212c");
let NX = null, ATT = null, KIN = [], N = {}, TH = [], FLY = [], SCAR = [], bad = 0, WEB = null; const stats = {sips: 0, healed: 0, given: 0, dealt: 0, tubes: 0, born: 0};
const oops = (n, e) => { if(bad++ < 5) Log.err("[Synapse] brood " + n + ": " + e + " " + (e.lineNumber || "")); }, alive = u => u != null && !u.dead && u.isAdded();
const snd = {}, say = (n, x, y, p, v) => { if($Vars.headless) return; let s = snd[n]; if(s === undefined){ try{ s = Sounds[n] || $Vars.tree.loadSound(n); }catch(e){ s = Sounds.none; } snd[n] = s; } s.at(x, y, p, v); };
const clear = () => { N = {}; TH = []; FLY = []; SCAR = []; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);

// ------------------------------------------------------------------------------------------------ the beasts
/** whom the nearest Nyxarach of this team has on its thread */
function marked(u){ let b = null, bd = 1700 * 1700; for(let id in N){ let s = N[id]; if(s.u.team != u.team || !alive(s.u)) continue; let g = s.mark; if(g == null || !alive(g)) continue; let d = u.dst2(g); if(d < bd){ bd = d; b = g; } } return b; }
function master(u){ let b = null, bd = 1e12; for(let id in N){ let s = N[id]; if(s.u.team != u.team || !alive(s.u)) continue; let d = u.dst2(s.u); if(d < bd){ bd = d; b = s.u; } } return b; }
function mind(near){
    let c = extend(AIController, {
        updateMovement(){
            let u = this.unit; if((c.look = (c.look || 0) - Time.delta) <= 0){ c.look = 18; c.prey = marked(u) || $Units.closestTarget(u.team, u.x, u.y, 900, boolf($c5(u)), boolf($f6)); c.lord = master(u); if(c.prey instanceof Unit && c.prey.isFlying() && !u.type.targetAir) c.prey = $Units.closestTarget(u.team, u.x, u.y, 900, boolf($f7), boolf($f8)); }
            let t = c.prey; if(t != null && (t instanceof Unit ? alive(t) : t.isAdded())){ let r = near ? 4 : u.type.maxRange * 0.72 + (t instanceof Unit ? t.hitSize / 2 : 8); this.moveTo(t, r); if(near && u.within(t, 26 + u.hitSize / 2 + (t instanceof Unit ? t.hitSize / 2 : t.hitSize() / 2))) u.kill(); u.lookAt(t); return; }
            if(c.lord != null && !u.within(c.lord, 260)){ this.moveTo(c.lord, 200); this.faceMovement(); return; } let k = u.closestEnemyCore(); if(k != null && c.lord == null){ this.moveTo(k, 60); this.faceMovement(); }
        }
    }); return c;
}
Events.on($EventType.ContentInitEvent, () => { $t1(); });
// the ball bursts: a hole in the world that swallows its own flash, and what lived inside gets out
Events.on($EventType.UnitDestroyEvent, e => { let u = e.unit; if(u.type != KIN[2]) return; $t2(u); });
const pop = new $Effect(56, 420, cons(e => {
    let f = e.fin(), o = e.fout(); $Draw.color(INK); $Fill.poly(e.x, e.y, 24, 74 * $Interp.pow3In.apply(o)); for(let i = 0; i < 3; i++){ let k = cl(f * 1.5 - i * 0.18, 0, 1); if(k <= 0 || k >= 1) continue; $Draw.color(PALE, SAP, k); $Lines.stroke(9 * (1 - k)); $Lines.poly(e.x, e.y, 32, 180 * P3.apply(k)); }
    $Draw.color(SAP, DEEP, f); for(let i = 0; i < 26; i++){ let a = $Mathf.randomSeed(e.id + i, 360), d = (60 + $Mathf.randomSeed(e.id * 3 + i, 150)) * P3.apply(f), w = 46 * f; $Lines.stroke(3.4 * o); $Lines.lineAngle(e.x + $Angles.trnsx(a + w, d), e.y + $Angles.trnsy(a + w, d), a + w * 2.4, 26 * o + 3); } $Draw.color(); }));

// ------------------------------------------------------------------------------------------------ the siphon
const gun = u => { let m = u.mounts; for(let i = 0; i < m.length; i++) if(m[i].weapon.name == "synapse-nyxarach-siphon") return m[i]; return null; };
function tip(u, m, out){ let w = m.weapon, r = u.rotation - 90, x = u.x + $Angles.trnsx(r, w.x, w.y), y = u.y + $Angles.trnsy(r, w.x, w.y), a = u.rotation + (w.rotate ? m.rotation : 0); return out.set(x + $Angles.trnsx(a, w.shootY), y + $Angles.trnsy(a, w.shootY)); }
function prey(u){ let b = null, bv = 0; $Units.nearbyEnemies(u.team, u.x, u.y, REACH, cons(e => { if(e.dead || !e.hittable() || !e.targetable(u.team) || e.type instanceof MissileUnitType) return; let v = e.health + e.shield + 1; if(v > bv){ bv = v; b = e; } })); return b; }
/** what one bead brings: to Nyxarach first, then to Atropos, then to whichever beast needs it most */
function feed(u, n){
    if(u.health < u.maxHealth){ stats.healed += $Math.min(n, u.maxHealth - u.health); u.heal(n); return u; } let L = AT.links(), b = null, bv = 0.995; for(let id in L) if(L[id] == u){ let a = Groups.unit.getByID(+id); if(alive(a) && a.health < a.maxHealth) b = a; }
    if(b == null) KIN.forEach(t => { if(t != null) vis.ofType(t, q => { if(q.team == u.team && !q.dead && q.healthf() < bv && q.within(u, 1200)){ bv = q.healthf(); b = q; } }); }); if(b != null){ b.heal(n * 1.6); stats.given += n; } return b;
}
function sip(u, s, dt){
    let m = gun(u); if(m == null) return; s.m = m; if(s.t < 0){ s.mark = null; if((s.cd -= dt) > 0) return; let g = prey(u); if(g == null){ s.cd = 24; return; } s.g = g; s.t = 0; s.n = 0; stats.sips++; say("chargeVela", u.x, u.y, 1.7, 0.7); }
    let g = s.g, t0 = s.t; if(s.t < WIND + DRINK && (!alive(g) || !g.within(u, REACH * 1.12))){ s.lost = s.t >= WIND; s.t = s.lost ? WIND + DRINK : WIND + DRINK + SNAP; t0 = s.t; if(!s.lost){ s.t = -1; s.cd = 20; return; } } s.t += dt;
    if(alive(g)){ m.target = g; m.retarget = 30; m.aimX = g.x; m.aimY = g.y; s.x = g.x; s.y = g.y; s.mark = s.t >= WIND && s.t < WIND + DRINK ? g : s.mark; }
    if(t0 < WIND && s.t >= WIND){ tip(u, m, V1); say("shootSap", V1.x, V1.y, 0.5, 1.3); say("shootArc", s.x, s.y, 1.5, 0.8); if(!$Vars.headless){ hook.at(s.x, s.y, 0, SAP, g); burst.at(V1.x, V1.y, u.angleTo(g)); } }
    if(s.t >= WIND && s.t < WIND + DRINK){
        let k = $Math.floor((s.t - WIND) / BEAD); if(k > s.n){ s.n = k; s.pulse = 1; if(!$Vars.net.client()){ let d = 95 * $Vars.state.rules.unitDamage(u.team); g.damagePierce(d); stats.dealt += d; let to = feed(u, u.maxHealth * 0.0042); if(to != null && to != u && !$Vars.headless) gift.at(u.x, u.y, 0, SAP, to); } if(k % 3 == 0) say("shootSap", u.x, u.y, 1.5 + $Mathf.range(0.1), 0.16); }
    }
    s.pulse = $Math.max(0, (s.pulse || 0) - dt / 14); if(t0 < WIND + DRINK && s.t >= WIND + DRINK){ say("shootSap", u.x, u.y, 0.8, 0.8); s.mark = null; } if(s.t >= WIND + DRINK + SNAP){ s.t = -1; s.cd = REST; }
}
const V1 = new Vec2(), V2 = new Vec2(), V3 = new Vec2();
const hook = new $Effect(230, 200, cons(e => { let g = e.data; if(!alive(g)) return; let r = g.hitSize * 0.62 + 10, k = P3.apply(cl(e.time / 16, 0, 1)), o = cl((e.lifetime - e.time) / 20, 0, 1); $Draw.color(SAP, PALE, 0.4 + 0.4 * $Mathf.sin(e.time, 5, 1)); $Draw.alpha(o); for(let i = 0; i < 6; i++){ let a = i * 60 + e.time * 1.1, d = r * (2 - k); $Lines.stroke(2.2); let x = g.x + $Angles.trnsx(a, d), y = g.y + $Angles.trnsy(a, d); $Lines.lineAngle(x, y, a + 148, 11); $Lines.lineAngle(x, y, a - 148, 11); } $Lines.stroke(1.2); $Lines.poly(g.x, g.y, 6, r * (2 - k) + 5, e.time * 1.1); $Draw.color(); }));
const burst = new $Effect(26, 160, cons(e => { $Draw.color(PALE, SAP, e.fin()); $Lines.stroke(4 * e.fout()); $Lines.circle(e.x, e.y, 6 + 44 * e.finpow()); for(let i = 0; i < 12; i++){ let a = e.rotation + $Mathf.randomSeedRange(e.id + i, 50), d = 70 * e.finpow() * (0.4 + $Mathf.randomSeed(e.id * 2 + i)); $Lines.lineAngle(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), a, 12 * e.fout()); } $Draw.color(); }));
const gift = new $Effect(40, 2400, cons(e => { let g = e.data; if(!alive(g)) return; let f = $Interp.pow2.apply(e.fin()), x = $Mathf.lerp(e.x, g.x, f), y = $Mathf.lerp(e.y, g.y, f) + $Math.sin(f * PI) * 40; $Draw.color(GOLD, PALE, f); $Fill.circle(x, y, 4 * $Math.sin(cl(e.fin(), 0, 1) * PI) + 1.6); if(e.fin() > 0.85){ $Lines.stroke(3 * e.fout() / 0.15); $Lines.circle(g.x, g.y, g.hitSize * 0.6 * (e.fin() - 0.7) / 0.3); } $Draw.color(); }));
/** a point of the thread: it hangs, and swings in three notes that die away; near its ends it is held fast */
function string(x0, y0, x1, y1, f, t, slack, out){ let dx = x1 - x0, dy = y1 - y0, L = $Math.max(1, $Math.sqrt(dx * dx + dy * dy)), A = $Math.exp(-t * 0.016) * $Math.min(90, L * 0.12), o = A * ($Math.sin(PI * f) * $Math.sin(t * 0.42) + 0.55 * $Math.sin(2 * PI * f) * $Math.sin(t * 0.84 + 0.6) + 0.35 * $Math.sin(3 * PI * f) * $Math.sin(t * 1.26 + 1.3)) + $Math.sin(PI * f) * (2.5 * $Math.sin(t * 0.1 + f * 14)) + slack * $Math.sin(PI * f) * $Math.sin(f * 21 + t * 0.3); return out.set(x0 + dx * f - dy / L * o, y0 + dy * f + dx / L * o); }
function drawSip(s){
    let u = s.u, m = s.m; if(s.t < 0 || m == null || !alive(u)) return; tip(u, m, V1); let x0 = V1.x, y0 = V1.y, t = s.t, x1 = s.x, y1 = s.y; $Draw.z($Layer.flyingUnit + 0.9);
    if(t < WIND){       // winding up: everything small and loose is drawn in along tightening spirals, three rings turn against each other and click shut one after another
        let f = t / WIND, big = u.hitSize * 0.62; for(let i = 0; i < 40; i++){ let ph = ((t * 1.25 + i * 41.7) % 60) / 60, q = 1 - ph, a = i * 137.5 + 260 * ph * ph, d = (150 + (i * 53) % 110) * q * q + 5, b = $Math.min(1, ph * 3) * f; if(b < 0.02) continue; $Draw.color(DEEP, PALE, ph); $Draw.alpha(b); $Lines.stroke(0.8 + 2.4 * ph); $Lines.lineAngle(x0 + $Angles.trnsx(a, d), y0 + $Angles.trnsy(a, d), a + 62 + 60 * ph, 5 + 20 * q); }
        for(let i = 0; i < 3; i++){ let at = 0.3 + i * 0.27, k = cl((f - at + 0.27) / 0.27, 0, 1), c = $Interp.pow3In.apply(k), hit = cl(1 - (f - at) / 0.1, 0, 1) * (f >= at ? 1 : 0); if(k <= 0) continue; let r = 12 + i * 11 + (big - i * 8) * (1 - c), rot = (i % 2 ? -1 : 1) * (1 - c) * 200 + 45 * i / 2; $Draw.color(SAP, $Color.white, hit); $Draw.alpha(k); $Lines.stroke(1.6 + 3.4 * hit + c); $Lines.poly(x0, y0, [4, 6, 8][i], r, rot); if(k < 1) for(let j = 0; j < [4, 6, 8][i]; j++){ let a = rot + j * 360 / [4, 6, 8][i]; $Fill.circle(x0 + $Angles.trnsx(a, r), y0 + $Angles.trnsy(a, r), 2.4); } }
        $Fill.light(x0, y0, 16, 60 * f, $Tmp.c1.set(SAP).mul(1, 1, 1, 0.8 * f), $Tmp.c2.set(SAP).mul(1, 1, 1, 0)); $Draw.color($Color.white); $Fill.circle(x0, y0, 1 + 6 * f * f + $Mathf.sin(t, 1.5, f)); $Draw.color(SAP); $Draw.alpha(0.25 * f * ($Math.floor(t / 3) % 2)); $Lines.stroke(0.8); $Lines.line(x0, y0, x1, y1); $Draw.color(); return;
    }
    let q = t - WIND, out = q - DRINK, k0 = cl(q / 5, 0, 1), n = $Math.max(24, $Math.min(70, $Mathf.dst(x0, y0, x1, y1) / 13)), a = out > 0 ? 1 - out / SNAP : 1, cut = out > 0 ? P3.apply(out / SNAP) * 0.5 : 0, slack = out > 0 ? 60 * out / SNAP : 0;
    for(let w = 0; w < 3; w++){       // the thread, and two thinner ones that wind round it
        let px = 0, py = 0, gap = true; for(let i = 0; i <= n; i++){ let f = i / n * k0; if(out > 0 && $Math.abs(f - 0.5) < cut){ gap = true; continue; } string(x0, y0, x1, y1, f, q, slack, V2); if(w > 0){ let h = $Math.sin(f * 60 - q * 0.35 + (w - 1) * PI) * 5 * $Math.sin(PI * f); V2.add(-(y1 - y0) / (n * 13) * h, (x1 - x0) / (n * 13) * h); } if(!gap){ $Draw.color(w == 0 ? PALE : SAP, DEEP, w == 0 ? 0.3 + 0.3 * $Math.sin(f * 30 + q * 0.4) : 0.2); $Draw.alpha(a * (w == 0 ? 1 : 0.75)); $Lines.stroke((w == 0 ? 2.8 : 1.2) * a); $Lines.line(px, py, V2.x, V2.y); } gap = false; px = V2.x; py = V2.y; } }
    if(out < 0) for(let i = 0; i < 9; i++){       // beads: slow to let go of the prey, fast on the way, squeezed in at the end
        let ph = ((q + i * BEAD * 3) % (BEAD * 9)) / (BEAD * 9), f = 1 - $Interp.pow2.apply(ph); if(q < BEAD * 3 && ph < 0.02) continue; string(x0, y0, x1, y1, f, q, 0, V2); let r = 2.6 + 3.6 * $Math.sin(ph * PI); $Draw.color(SAP); $Draw.alpha(0.35); $Fill.circle(V2.x, V2.y, r * 2); $Draw.color(PALE); $Draw.alpha(1); $Fill.circle(V2.x, V2.y, r); }
    let p = s.pulse || 0; if(p > 0 && out < 0){ $Draw.color(SAP, $Color.white, p); $Draw.alpha(p); $Lines.stroke(3 * p); $Lines.poly(u.x, u.y, 8, u.hitSize * (0.36 + 0.3 * (1 - p)), 22.5); $Fill.circle(x0, y0, 4 + 5 * p); $Fill.light(u.x, u.y, 20, u.hitSize * 0.8, $Tmp.c1.set(SAP).mul(1, 1, 1, 0.4 * p), $Tmp.c2.set(SAP).mul(1, 1, 1, 0)); } $Draw.color();
}

// ------------------------------------------------------------------------------------------------ the throat
const herd = u => { let n = 0; KIN.forEach(t => { if(t != null) vis.ofType(t, q => { if(q.team == u.team && !q.dead) n++; }); }); return n; };
function gulp(u, s, dt){
    if((s.tube -= dt) > 0 || NYX.down() || NYX.beast() == null || TH.some($c9(u))) return; let t = $Units.closestTarget(u.team, u.x, u.y, 1300, boolf($f10), boolf($f11)), room = CAP - herd(u); if(t == null || room < 3){ s.tube = 180; return; } plunge(u, t.getX(), t.getY(), $Math.min(9, room)); s.tube = EVERY;
}
function plunge(u, tx, ty, n){
    let a = u.angleTo(tx, ty), d = $Math.min(u.dst(tx, ty) * 0.55, 330), w = $Vars.world.unitWidth(), h = $Vars.world.unitHeight(), L = []; for(let i = 0; i < n; i++) L.push(i % 9 == 4 || i % 9 == 8 ? 2 : i % 3 == 0 ? 0 : 1);
    let q = {n: u, team: u.team, x: cl(u.x + $Angles.trnsx(a, d), 130, w - 130), y: cl(u.y + $Angles.trnsy(a, d), 130, h - 130), a: a, t: 0, L: L, i: 0, B: [], last: 0, seed: $Math.random() * 360}; TH.push(q); stats.tubes++; say("loopHover", q.x, q.y, 0.4, 0.7); say("wreckFallBig", q.x, q.y, 0.45, 1); return q;
}
const T1 = SHADE + FALL, T2 = T1 + GRIP, endOf = q => T2 + q.L.length * SPIT + 40;
function tube(q, dt){
    let t0 = q.t; q.t += dt; let t = q.t; if(t < T1 && !alive(q.n)) return false;
    if(t < SHADE && !$Vars.headless && $Math.random() < 0.5 * dt){ let a = $Math.random() * 360, d = RIM * (0.8 + $Math.random() * 1.6); lift.at(q.x + $Angles.trnsx(a, d), q.y + $Angles.trnsy(a, d), a + 180, SAP, new java.lang.Float(d)); }
    if(t0 < SHADE && t >= SHADE) say("shootMissileLarge", q.x, q.y, 0.35, 1.4);
    if(t0 < T1 && t >= T1){       // it hits the ground
        $Effect.shake(34, 50, q.x, q.y); say("explosionTitan", q.x, q.y, 0.5, 1.3); say("wreckFallBig", q.x, q.y, 0.35, 1.6); SCAR.push({x: q.x, y: q.y, r: RIM * 1.5, t: 0, s: q.seed}); if(!$Vars.headless){ let D = require("deaths"); D.wave(q.x, q.y, 520, 18); Fx.titanSmokeLarge.at(q.x, q.y, 0, $Color.gray); slam.at(q.x, q.y); }
        if(!$Vars.net.client()) Damage.damage(q.team, q.x, q.y, RIM * 1.35, 9000 * $Vars.state.rules.unitDamage(q.team), true, false, true);
    }
    for(let i = 0; i < 8; i++){ let at = T1 + 3 + i * 2.2; if(t0 < at && t >= at){ $Effect.shake(6, 8, q.x, q.y); if(i % 2 == 0) say("spikes", q.x, q.y, 0.45 + i * 0.03, 0.8); } }
    while(q.i < q.L.length && t > T2 + q.i * SPIT){ q.B.push({t: 0, k: q.L[q.i++]}); say("shootSap", q.x, q.y, 0.35, 0.9); }
    for(let i = q.B.length - 1; i >= 0; i--){ let b = q.B[i]; b.t += dt / 34; if(b.t < 1) continue; q.B.splice(i, 1); q.last = 1; spit(q, b.k); } q.last = $Math.max(0, q.last - dt / 20);
    if(t0 < endOf(q) && t >= endOf(q)){ say("wreckFallBig", q.x, q.y, 0.6, 1); $Effect.shake(12, 30, q.x, q.y); } return t < endOf(q) + GONE;
}
function spit(q, k){
    let a = q.a + $Mathf.range(75), d = RIM + 70 + $Math.random() * 110, x = q.x + $Angles.trnsx(a, d), y = q.y + $Angles.trnsy(a, d), T = KIN[k]; if(T == null) return; for(let i = 0; i < 24; i++){ let c = $Vars.world.tileWorld(x, y); if(c != null && !c.legSolid()) break; a += 137.5; x = q.x + $Angles.trnsx(a, d); y = q.y + $Angles.trnsy(a, d); }
    FLY.push({T: T, team: q.team, x0: q.x + $Angles.trnsx(a, RIM * 0.7), y0: q.y + $Angles.trnsy(a, RIM * 0.7), x1: x, y1: y, a: a, t: 0, spin: $Mathf.range(220)}); say("explosionArtillery", q.x, q.y, 1.6, 0.6); if(!$Vars.headless) spew.at(q.x + $Angles.trnsx(a, RIM * 0.75), q.y + $Angles.trnsy(a, RIM * 0.75), a); $Effect.shake(5, 8, q.x, q.y);
}
function land(f){ $Effect.shake(6, 10, f.x1, f.y1); say("explosionArtillery", f.x1, f.y1, 1.1, 0.5); if(!$Vars.headless){ splat.at(f.x1, f.y1, f.a, GOO, new java.lang.Float(f.T.hitSize)); } if(!$Vars.net.client()){ let u = f.T.create(f.team); u.set(f.x1, f.y1); u.rotation = f.a; u.add(); stats.born++; } }
const lift = new $Effect(60, 200, cons(e => { let d = e.data * (1 - $Interp.pow2In.apply(e.fin()) * 0.8), h = 60 * e.fin(); $Draw.color($Color.gray, SAP, e.fin()); $Fill.poly(e.x + $Angles.trnsx(e.rotation, e.data - d) + h * 0.35, e.y + $Angles.trnsy(e.rotation, e.data - d) + h, 5, 3.4 * $Math.sin(e.fin() * PI) + 0.6, e.time * 6); $Draw.color(); }));
const slam = new $Effect(80, 900, cons(e => { for(let i = 0; i < 44; i++){ let a = $Mathf.randomSeed(e.id + i, 360), d = RIM + (140 + $Mathf.randomSeed(e.id * 5 + i, 320)) * P3.apply(e.fin()), h = $Math.sin(e.fin() * PI) * (40 + $Mathf.randomSeed(e.id * 7 + i, 90)); $Draw.color(i % 4 ? $Color.valueOf("6b6570") : SAP); $Fill.poly(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d) + h, 5, (4 + $Mathf.randomSeed(e.id * 11 + i, 9)) * e.fout(), e.time * (4 + i % 5)); } for(let i = 0; i < 3; i++){ let k = cl(e.fin() * 1.6 - i * 0.2, 0, 1); if(k <= 0 || k >= 1) continue; $Draw.color(PALE, SAP, k); $Lines.stroke(12 * (1 - k)); $Lines.poly(e.x, e.y, 8, RIM + 420 * P3.apply(k), 22.5); } $Draw.color(); }));
const spew = new $Effect(44, 300, cons(e => { for(let i = 0; i < 22; i++){ let a = e.rotation + $Mathf.randomSeedRange(e.id + i, 42), d = (30 + $Mathf.randomSeed(e.id * 3 + i, 130)) * P3.apply(e.fin()); $Draw.color(i % 3 ? GOO : PALE, DEEP, e.fin()); $Fill.circle(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d) + $Math.sin(e.fin() * PI) * 18, (3 + $Mathf.randomSeed(e.id * 9 + i, 6)) * e.fout()); } $Draw.color(); }));
const splat = new $Effect(70, 300, cons(e => { let s = e.data, k = P3.apply(e.fin()); $Draw.z($Layer.debris + 0.5); $Draw.color(GOO); $Draw.alpha(0.5 * e.fout()); $Fill.poly(e.x, e.y, 14, s * (0.5 + 0.4 * k), e.id * 31); $Draw.alpha(1); $Draw.color(PALE, SAP, e.fin()); $Lines.stroke(4 * e.fout()); $Lines.poly(e.x, e.y, 20, s * (0.4 + 1.2 * k)); for(let i = 0; i < 14; i++){ let a = $Mathf.randomSeed(e.id + i, 360), d = s * (0.4 + 1.4 * $Mathf.randomSeed(e.id * 3 + i)) * k; $Draw.color(GOO); $Fill.circle(e.x + $Angles.trnsx(a, d), e.y + $Angles.trnsy(a, d), 4 * e.fout()); } $Draw.color(); }));

const RG = {}, reg = n => RG[n] || (RG[n] = $Core.atlas.find("synapse-" + n)), RINGS = [0, 1, 1, 2, 1, 0, 1, 2, 1, 1, 0, 2, 1];
/** a ring at height h (0 ground, HIGH the belly of the beast), in the same slanting view as the beast itself; the tube bends from straight up at the ground over to where the beast hangs */
function at(q, h, out){ let b = NYX.beast(), f = h / HIGH, c = $Core.camera.position, g = f * f * (3 - 2 * f), x = b == null ? q.x : $Mathf.lerp(q.x, b.x, g), y = b == null ? q.y + g * 900 : $Mathf.lerp(q.y, b.y, g), k = 1 + h / 1600; return out.set(c.x + (x - c.x) * k + h * 0.35, c.y + (y - c.y) * k + h * 0.35); }
function drawTube(q){
    let t = q.t, c = $Core.camera, span = $Math.max(c.width, c.height), seen = cl((span - 700) / 600, 0, 1), near = $Math.abs(q.x - c.position.x) < c.width / 2 + 900 && $Math.abs(q.y - c.position.y) < c.height / 2 + 900; if(!near && seen <= 0) return;
    let out = cl((t - endOf(q)) / GONE, 0, 1), low = t < SHADE ? HIGH * 0.86 : t < T1 ? HIGH * 0.86 * (1 - $Interp.pow3In.apply((t - SHADE) / FALL)) : HIGH * $Interp.pow3In.apply(out), sh = t < T1 ? cl(t / T1, 0, 1) : 1 - out;
    $Draw.z($Layer.groundUnit - 0.7); for(let i = 0; i < 4; i++){ $Draw.color(0, 0, 0, 0.13 * sh); $Fill.poly(q.x, q.y, 16, RIM * (1.7 - 0.22 * i) * (1.6 - 0.6 * sh), 0); }
    if(t < T1){ $Draw.z($Layer.debris + 0.7); let f = t / T1; for(let i = 0; i < 3; i++){ $Draw.color(SAP, PALE, f); $Draw.alpha(0.7 * f * (0.6 + 0.4 * $Math.sin(t * 0.3 + i))); $Lines.stroke(1.5 + 2 * f); $Lines.poly(q.x, q.y, 8, RIM * (1.15 + i * 0.32 * (1 - f)), 22.5 + (i % 2 ? -1 : 1) * t * 0.7 * (1 - f)); } }
    // the claws that hold it down: they drop open, then bite in one after another
    if(t >= T1 - 6){ let r = reg("throat-claw"); $Draw.z($Layer.groundUnit + 2.2); for(let i = 0; i < 8; i++){ let k = $Interp.pow3In.apply(cl((t - T1 - i * 2.2) / 5, 0, 1)) * (1 - out), a = i * 45 + 22.5, d = RIM * (0.86 + 0.34 * k), z = 1.5 - 0.5 * k; $Draw.color(0, 0, 0, 0.3); $Draw.rect(r, q.x + $Angles.trnsx(a, d) - 6 * z, q.y + $Angles.trnsy(a, d) - 8 * z, 46 * z, 96 * z, a - 90); $Draw.color(1, 1, 1, 1 - out); $Draw.rect(r, q.x + $Angles.trnsx(a, d), q.y + $Angles.trnsy(a, d), 46 * z, 96 * z, a - 90); } }
    let step = 17, n = $Math.ceil(HIGH / step), tw = $Math.sin(t * 0.02) * 6; $Draw.z($Layer.flyingUnit + 1.7);
    for(let i = 0; i < n; i++){
        let h = i * step; if(h < low) continue; let al = h < 230 ? 1 : cl(1 - (h - 230) / 260, 0, 1) * (1 - seen) + seen * 0.94; if(al < 0.02) break; at(q, h, V3); let e = 1 - h / HIGH, fat = 1; q.B.forEach(b => { let d = (e - b.t * 1.02) / 0.045; if(d * d < 9) fat += 0.3 * $Math.exp(-d * d); }); if(i < 3) fat += 0.1 + 0.16 * q.last;
        let k = RINGS[i % RINGS.length], g = reg("throat-" + k), s = 220 * (1 + h / 1600) * fat * (k == 1 ? 0.93 : 1), hot = cl((fat - 1.05) * 3.4, 0, 1), dim = 0.62 + 0.38 * $Math.min(1, h / 420); $Draw.color(dim, dim, dim * 1.04, al); if(hot > 0) $Draw.mixcol(SAP, hot * 0.55); $Draw.rect(g, V3.x, V3.y, s, s, 22.5 * 0 + (k == 1 ? tw : 0)); $Draw.mixcol();
    }
    if(t >= T1 && out < 1){ $Draw.z($Layer.flyingUnit + 1.65); let g = 0.35 + 0.65 * q.last; $Fill.light(q.x, q.y, 24, RIM * (1.7 + 0.8 * q.last), $Tmp.c1.set(SAP).mul(1, 1, 1, 0.8 * g * (1 - out)), $Tmp.c2.set(SAP).mul(1, 1, 1, 0)); } $Draw.color();
}
function drawFly(f){ let k = f.t, h = $Math.sin(k * PI) * 90, x = $Mathf.lerp(f.x0, f.x1, k), y = $Mathf.lerp(f.y0, f.y1, k), r = f.T.fullIcon, s = 1 + h / 160, w = r.width * r.scl() * s, l = r.height * r.scl() * s, a = f.a - 90 + f.spin * (1 - k); $Draw.z($Layer.groundUnit + 2.4); $Draw.color(0, 0, 0, 0.3); $Draw.rect(r, x - h * 0.3, y - h * 0.3, w / s, l / s, a); $Draw.z($Layer.flyingUnit + 1.75); for(let i = 1; i < 7; i++){ let q = $Math.max(0, k - i * 0.05), z = $Math.sin(q * PI) * 90; $Draw.color(GOO); $Draw.alpha(0.6 - i * 0.08); $Fill.circle($Mathf.lerp(f.x0, f.x1, q), $Mathf.lerp(f.y0, f.y1, q) + z, f.T.hitSize * (0.34 - i * 0.04)); } $Draw.color(); $Draw.mixcol(GOO, 0.7 * (1 - k)); $Draw.rect(r, x, y + h, w, l, a); $Draw.mixcol(); }
function drawScar(s){ let a = cl((620 - s.t) / 240, 0, 1); $Draw.z($Layer.debris + 0.4); $Draw.color(INK); $Draw.alpha(0.5 * a); $Fill.poly(s.x, s.y, 13, s.r * 0.62, s.s); $Draw.color(GOO, DEEP, cl(s.t / 400, 0, 1)); for(let i = 0; i < 11; i++){ let b = s.s + i * 32.7, d = s.r * (0.55 + 0.42 * $Mathf.randomSeed(i * 13 + $Math.floor(s.s))); $Draw.alpha(0.42 * a); $Fill.poly(s.x + $Angles.trnsx(b, d), s.y + $Angles.trnsy(b, d), 9, s.r * (0.1 + 0.12 * $Mathf.randomSeed(i * 7 + $Math.floor(s.s))), b); } $Draw.color(); }

Waking.run(Trigger.update, () => {
    if(NX == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = Time.delta;
    $t3(dt);
});
Waking.run(Trigger.draw, () => { if(NX == null || $Vars.headless || !$Vars.state.isGame()) return; $t4(); });
module.exports = {stats: stats, bad: () => bad, state: () => N, tubes: () => TH, plunge: plunge, marked: marked, flying: () => FLY, kin: () => KIN, REACH: REACH};
function $t1(){ try{ $b1(); }catch(e){ oops("init", e); } }
function $b1(){
    NX = $Vars.content.unit("synapse-nyxarach"); ATT = $Vars.content.unit("synapse-atropos"); WEB = $Vars.content.statusEffect("synapse-webbed"); KIN = ["scytodes", "solifuge", "megarachne"].map($f12);
    KIN.forEach($f13);
}
function $t2(u){ try{ $b2(u); }catch(x){ oops("burst", x); } }
function $b2(u){
    if(!$Vars.headless){ pop.at(u.x, u.y, 0, SAP); Fx.titanSmokeLarge.at(u.x, u.y, 0, GOO); require("deaths").wave(u.x, u.y, 230, 9); } $Effect.shake(14, 26, u.x, u.y); say("explosionReactor", u.x, u.y, 1.5, 0.7); SCAR.push({x: u.x, y: u.y, r: 90, t: 0, s: $Math.random() * 360});
    if(!$Vars.net.client()){ let k = $Vars.state.rules.unitDamage(u.team); $Units.nearbyEnemies(u.team, u.x, u.y, 180, cons($c14(u, k))); Damage.damage(u.team, u.x, u.y, 120, 5200 * k, true, false, true); let c = $Vars.content.unit("synapse-leechling"); if(c != null) for(let i = 0; i < 4; i++){ let q = c.spawn(u.team, u.x + $Mathf.range(14), u.y + $Mathf.range(14)); q.vel.trns(i * 90 + $Mathf.range(30), 5); } }
}
function $t3(dt){ try{ $b3(dt); }catch(e){ oops("update", e); } }
function $b3(dt){
        vis.ofType(NX, $c15(dt));
        for(let id in N) if(!alive(N[id].u)) delete N[id]; for(let i = TH.length - 1; i >= 0; i--) if(!tube(TH[i], dt)) TH.splice(i, 1);
        for(let i = FLY.length - 1; i >= 0; i--){ let f = FLY[i]; if((f.t += dt / 38) >= 1){ FLY.splice(i, 1); land(f); } } for(let i = SCAR.length - 1; i >= 0; i--) if((SCAR[i].t += dt) > 620) SCAR.splice(i, 1);
    }
function $t4(){ try{ $b4(); }catch(e){ $Draw.reset(); oops("draw", e); } }
function $b4(){ SCAR.forEach(drawScar); for(let id in N) drawSip(N[id]); TH.forEach(drawTube); FLY.forEach(drawFly); $Draw.reset(); }
function $c5(u){ return e => !e.dead && e.hittable() && (u.type.targetAir || !e.isFlying()); }
function $f6(b){ return (true); }
function $f7(e){ return (!e.dead && !e.isFlying()); }
function $f8(b){ return (true); }
function $c9(u){ return q => q.n == u; }
function $f10(e){ return (!e.dead && e.hittable()); }
function $f11(b){ return (true); }
function $f12(n){ return ($Vars.content.unit("synapse-" + n)); }
function $f13(t, i){ if(t == null) return; t.playerControllable = false; t.aiController = prov($c16(i)); t.controller = func($c17(i)); }
function $c14(u, k){ return q => { if(q.dead || q.isFlying()) return; let f = 1 - cl((q.dst(u) - q.hitSize / 2) / 180, 0, 1); if(f > 0){ q.damage(46000 * f * k); if(WEB != null) q.apply(WEB, 150); } }; }
function $c15(dt){ return u => { if(u.dead || !u.isAdded()) return; let s = N[u.id]; if(s === undefined) s = N[u.id] = {u: u, t: -1, cd: 60, g: null, mark: null, x: u.x, y: u.y, n: 0, pulse: 0, m: null, tube: 60 * 16}; sip(u, s, dt); if(!$Vars.net.client() || $Vars.headless) gulp(u, s, dt); }; }
function $c16(i){ return () => mind(i == 2); }
function $c17(i){ return u => mind(i == 2); }
})();
