// v18.3 (user: "Give Nyxarach an attack where the creature it spawns stabs through its target with one of its fingers. Make it also summon a unit that's way bigger and stronger than it, but
// make it itself pretty weak in comparison. So if it gets killed before its summon kills something else, it falls apart into a bunch of golden spider webs. If the summon dies while it's
// alive, it explodes in one of the biggest explosions in the game, covering nearly the entire map and not hurting its own team. Units should be able to absorb some of the damage to block the blast").
//   Finger   the Puppeteer above Nyxarach (nyxarach.js) runs a finger through the strongest enemy in reach and pins it there for a moment
//   Atropos  is lowered on golden strings in Nyxarach's first fight, once for each Nyxarach. The thread between them lives in the units' flags, which saves keep:
//            Nyxarach's 1 = has called; Atropos' 1 = has killed something and lives on its own
//   Blast    a front that runs out from where Atropos died. It is split into 720 directions; whatever it meets takes damage and, by how much it could take, weakens the front behind it
const $Math = Math, $Color = Color, $EventType = EventType, $Vars = Vars, $Sounds = Sounds, $Mathf = Mathf, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Angles = Angles, $Core = Core, $Interp = Interp, $Groups = Groups, $Time = Time, $Tmp = Tmp, $Layer = Layer, $Fill = Fill;
(function(){
const Waking = require("profiler").only(["atropos", "nyxarach"]);       // v23.6: asleep while there is none on the map
const vis = require("vis"), NYX = require("nyxarach"), H = require("height"), cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), BINS = 720, LOWER = 230, SEEK = 720;
const GOLD = $Color.valueOf("ffc35c"), PALE = $Color.valueOf("fff2cf"), DARK = $Color.valueOf("c07e34"), ST = {t: [0, 34, 42, 96, 130]};       // finger: falls to 34, through at 42, stays to 96, gone at 130
let NX = null, AT = null, LINK = {}, STAB = {}, LOW = [], WEB = [], BL = [], bad = 0, stats = {stabs: 0, calls: 0, webs: 0, blasts: 0, sheltered: 0};
const oops = (n, e) => { if(bad++ < 5) Log.err("[Synapse] atropos " + n + ": " + e + " " + (e.lineNumber || "")); };
Events.on($EventType.ContentInitEvent, () => { NX = $Vars.content.unit("synapse-nyxarach"); AT = $Vars.content.unit("synapse-atropos"); });
const clear = () => { LINK = {}; STAB = {}; LOW = []; WEB = []; BL = []; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);
const alive = u => u != null && !u.dead && u.isAdded(), snd = {}, say = (n, x, y, p, v) => { if($Vars.headless) return; let s = snd[n]; if(s === undefined){ try{ s = $Sounds[n] || $Vars.tree.loadSound(n); }catch(e){ s = $Sounds.none; } snd[n] = s; } s.at(x, y, p, v); };

// ------------------------------------------------------------------------------------------------ the finger
function prey(u){ let b = null, bv = 0; Units.nearbyEnemies(u.team, u.x, u.y, SEEK, cons(e => { if(e.dead || !e.hittable() || !e.targetable(u.team) || e.type instanceof MissileUnitType) return; let v = e.health + e.shield + 1; if(v > bv){ bv = v; b = e; } })); if(b == null) b = $Vars.indexer.findEnemyTile(u.team, u.x, u.y, SEEK, boolf($f6)); return b; }
function finger(u, dt){
    let s = STAB[u.id]; if(s === undefined) s = STAB[u.id] = {u: u, cd: 200, t: -1, tg: null, x: 0, y: 0, a: 0, f: 0}; if(s.t < 0){ if((s.cd -= dt) > 0 || NYX.down()) return; let t = prey(u); if(t == null){ s.cd = 40; return; } s.tg = t; s.t = 0; s.f = $Math.floor($Math.random() * 5); s.x = t.getX(); s.y = t.getY(); s.a = 215 + $Mathf.range(16); stats.stabs++; return; }
    let t0 = s.t, g = s.tg, live = g != null && (g instanceof Unit ? alive(g) : g.isAdded()); s.t += dt;
    if(s.t < ST.t[1] && live){ s.x += (g.getX() - s.x) * $Math.min(1, 0.22 * dt); s.y += (g.getY() - s.y) * $Math.min(1, 0.22 * dt); }
    if(t0 < ST.t[1] && s.t >= ST.t[1]) say("spikes", s.x, s.y, 0.5, 1);
    if(t0 < ST.t[2] && s.t >= ST.t[2]){
        $Effect.shake(12, 22, s.x, s.y); if(!$Vars.headless){ gash.at(s.x, s.y, s.a); $t1(s); } say("explosionArtillery", s.x, s.y, 0.55, 1.2);
        if(!$Vars.net.client()){ let k = $Vars.state.rules.unitDamage(u.team); if(live && $Mathf.dst(s.x, s.y, g.getX(), g.getY()) < 60 + (g instanceof Unit ? g.hitSize / 2 : 20)){ if(g instanceof Unit) g.damagePierce($Math.max(42000, g.maxHealth * 0.12) * k); else g.damage(u.team, 24000 * k); } Damage.damage(u.team, s.x, s.y, 46, 5200 * k, true, true, true); }
    }
    if(s.t >= ST.t[2] && s.t < ST.t[3] && live && g instanceof Unit){ g.vel.scl($Math.pow(0.6, dt)); if(g.within(s.x, s.y, g.hitSize) && !$Vars.net.client()) g.apply(StatusEffects.slow, 20); }       // pinned
    if(s.t > ST.t[4]){ s.t = -1; s.cd = 560 + $Math.random() * 260; s.tg = null; }
}
const gash = new $Effect(30, 260, cons(e => { $Draw.color($Color.white, Pal.lightOrange, e.fin()); $Lines.stroke(2.6 * e.fout()); $Angles.randLenVectors(e.id, 22, 18 + 70 * e.finpow(), e.rotation, 42, new Floatc2({get: $c7(e)})); $Draw.color(); }));

// ------------------------------------------------------------------------------------------------ calling Atropos, and the thread between the two
function call(u){
    let t = Units.closestTarget(u.team, u.x, u.y, 900, boolf($f8), boolf($f9)); if(t == null) return; u.flag = 1; stats.calls++;
    let a = u.angleTo(t), x = u.x + $Angles.trnsx(a, 170), y = u.y + $Angles.trnsy(a, 170), w = $Vars.world.unitWidth(), h = $Vars.world.unitHeight(); LOW.push({n: u, x: cl(x, 150, w - 150), y: cl(y, 150, h - 150), r: a, t: 0}); say("spawn", x, y, 0.4, 1.3);
}
function arrive(q){ let u = AT.create(q.n.team); u.set(q.x, q.y); u.rotation = q.r; u.flag = 0; u.add(); LINK[u.id] = q.n; return u; }
function lower(dt){ for(let i = LOW.length - 1; i >= 0; i--){ let q = LOW[i]; q.t += dt; if(!alive(q.n)){ webs(q.x, q.y, 120, 9); LOW.splice(i, 1); continue; } if(q.t < LOWER) continue; LOW.splice(i, 1); $Effect.shake(24, 50, q.x, q.y); say("wreckFallBig", q.x, q.y, 0.4, 1.5); if(!$Vars.headless){ Fx.titanSmokeLarge.at(q.x, q.y, 0, $Color.gray); $t2(q); } if(!$Vars.net.client()) arrive(q); } }
/** after loading a save, or for one that came some other way: an Atropos without a Nyxarach looks for one of its team that has called */
function bond(u){ let n = LINK[u.id]; if(n !== undefined) return n; let b = null, bd = 1e9, used = {}; for(let id in LINK) if(LINK[id] != null) used[LINK[id].id] = 1; vis.ofType(NX, q => { if(q.team != u.team || q.dead || q.flag != 1 || used[q.id]) return; let d = q.dst2(u); if(d < bd){ bd = d; b = q; } }); return LINK[u.id] = b; }
const mine = b => { let o = b == null ? null : b.owner; if(o instanceof Unit && o.type == AT) o.flag = 1; };
Events.on($EventType.UnitBulletDestroyEvent, e => mine(e.bullet)); Events.on($EventType.BuildingBulletDestroyEvent, e => mine(e.bullet));
Events.on($EventType.UnitDestroyEvent, e => { let u = e.unit; if(u.type != AT) return; $t3(u); });
/** Nyxarach died too early: what it called was never more than thread */
function unravel(u){ delete LINK[u.id]; webs(u.x, u.y, 210, 26); say("shootSap", u.x, u.y, 0.35, 1.4); say("spikes", u.x, u.y, 0.3, 0.8); if(!$Vars.net.client()) u.remove(); }

// ------------------------------------------------------------------------------------------------ golden webs
function webs(x, y, r, n){
    stats.webs += n; let from = null; for(let i = 0; i < n; i++){ let a = $Math.random() * 360, d = i == 0 ? 0 : r * (0.25 + 1.2 * $Math.random()), R = i == 0 ? r * 0.75 : 26 + $Math.random() * r * 0.42, k = 8 + $Math.floor($Math.random() * 6), A = []; for(let j = 0; j < k; j++) A.push((j + $Math.random() * 0.6) / k * 360, 0.7 + $Math.random() * 0.5);
        let w = {x0: x + $Mathf.range(r * 0.3), y0: y + $Mathf.range(r * 0.45), x: x + $Angles.trnsx(a, d), y: y + $Angles.trnsy(a, d), R: R, A: A, t: -$Math.random() * 26, T: 620 + $Math.random() * 420, rot: $Math.random() * 360, to: from}; from = w; WEB.push(w); } if(WEB.length > 120) WEB.splice(0, WEB.length - 120);
}
function drawWeb(w){
    if(w.t < 0) return; let c = $Core.camera; if($Math.abs(w.x - c.position.x) > c.width / 2 + w.R * 2 || $Math.abs(w.y - c.position.y) > c.height / 2 + w.R * 2) return; let k = $Interp.pow3Out.apply(cl(w.t / 46, 0, 1)), x = w.x0 + (w.x - w.x0) * k, y = w.y0 + (w.y - w.y0) * k, r = w.R * (0.25 + 0.75 * k), a = cl((w.T - w.t) / 200, 0, 1), n = w.A.length / 2, P = $c10(n, r, w, x, y);
    let glint = 0.75 + 0.25 * $Mathf.sin(w.t * 0.05 + w.rot, 1, 1); $Lines.stroke(1.7); for(let j = 0; j < n; j++){ P(j, 1); $Draw.color(DARK, GOLD, glint); $Draw.alpha(a); $Lines.line(x, y, V[0], V[1]); }
    $Lines.stroke(1.2); for(let q = 1; q <= 5; q++) for(let j = 0; j < n; j++){ let s = q / 5.4; P(j, s); let ax = V[0], ay = V[1]; P(j + 1, s); let bx = V[0], by = V[1], mx = (ax + bx) / 2 * 0.86 + x * 0.14, my = (ay + by) / 2 * 0.86 + y * 0.14; $Draw.color(GOLD, PALE, (j * 7 + q * 3) % 5 / 5 * glint); $Draw.alpha(a * 0.9); $Lines.line(ax, ay, mx, my); $Lines.line(mx, my, bx, by); }
    if(w.to != null && w.to.t > 0){ let o = w.to; $Draw.color(GOLD); $Draw.alpha(a * 0.5); $Lines.stroke(1); $Lines.line(x, y, o.x0 + (o.x - o.x0) * $Interp.pow3Out.apply(cl(o.t / 46, 0, 1)), o.y0 + (o.y - o.y0) * $Interp.pow3Out.apply(cl(o.t / 46, 0, 1))); }
}
const V = [0, 0];

// ------------------------------------------------------------------------------------------------ the blast
const PEAK = 95000, EDGE = 24000;
function blast(x, y, team){
    let R = 0.94 * $Math.max($Vars.world.unitWidth(), $Vars.world.unitHeight()), P = []; for(let i = 0; i < BINS; i++) P.push(1); let q = {x: x, y: y, team: team, R: R, r: 0, t: 0, T: 26 + $Math.sqrt(R) * 3.4, P: P, L: null, i: 0, tick: 0}; stats.blasts++; BL.push(q);
    if(!$Vars.net.client()){ let L = []; $Groups.build.each(cons($c11(team, x, y, R, L))); L.sort($f12); q.L = L; q.hit = {}; }
    if($Vars.headless) return; let D = require("deaths"); D.wave(x, y, R, 34); D.flash.at(x, y, 420); D.ball.at(x, y, 330); for(let i = 1; i < 6; i++) $Time.run(i * 7, run(($c13(D, x, y))(i)));
    $Vars.renderer.shake(40, 200); let c = $Core.camera.position, f = 1.6; $Sounds.explosionReactor.play(f, 0.34, 0); say("explosionTitan", x, y, 0.3, 2);
}
/** d damage reaches something of this half width at this distance: how much of it does the front still carry there; and what it soaks up is missing behind it */
function meet(q, tx, ty, half, d, hp, full){
    let a = $Mathf.angle(tx - q.x, ty - q.y) / 360 * BINS, w = d < half ? BINS / 2 : $Math.atan(half / d) / 6.2832 * BINS, i0 = $Math.floor(a - w), i1 = $Math.ceil(a + w), s = 0, n = 0; for(let i = i0; i <= i1; i++){ s += q.P[((i % BINS) + BINS) % BINS]; n++; }
    let e = s / n, soak = cl(hp / full, 0, 1) * 0.88; if(soak > 0.02){ for(let i = i0; i <= i1; i++){ let j = ((i % BINS) + BINS) % BINS; q.P[j] *= 1 - soak; } if(soak > 0.3) stats.sheltered++; } return e;
}
function runBlasts(dt){
    for(let k = BL.length - 1; k >= 0; k--){
        let q = BL[k], r0 = q.r; q.t += dt; q.r = q.R * (1 - $Math.pow(1 - cl(q.t / q.T, 0, 1), 1.7)); if(q.t > q.T + 60){ BL.splice(k, 1); continue; } if(q.L == null || q.t > q.T) continue;
        let power = $c14(q), U = []; $Groups.unit.each(cons($c15(q, U))); U.sort($f16);
        // units and buildings in the order in which the front reaches them, so that whoever stands in front shelters the rest
        for(let j = 0; j < U.length || q.i < q.L.length && q.L[q.i].d <= q.r;){
            let b = q.i < q.L.length && q.L[q.i].d <= q.r ? q.L[q.i] : null, u = j < U.length ? U[j] : null; if(b != null && (u == null || b.d < u.d)){ q.i++; let o = b.b; if(!o.isAdded() || o.dead) continue; let f = power(b.d) * 0.4, e = meet(q, o.x, o.y, o.hitSize() / 2, b.d, o.health * 0.8, f); if(e > 0.03) o.damage(q.team, f * e); continue; }
            j++; let o = u.u, f = power(u.d); q.hit[o.id] = 1; let e = meet(q, o.x, o.y, o.hitSize / 2, u.d, o.health + o.shield, f); if(e > 0.03){ let a = $Mathf.angle(o.x - q.x, o.y - q.y); o.damagePierce(f * e); $Tmp.v1.trns(a, cl(9 * e * 60 / (30 + o.hitSize), 0, 9)); o.vel.add($Tmp.v1); if(!$Vars.headless && soaked(o)) guard.at(o.x, o.y, a + 180, GOLD, new java.lang.Float(o.hitSize)); }
        }
    }
}
const soaked = o => !o.dead && o.hitSize > 20, guard = new $Effect(40, 400, cons(e => { let s = e.data; $Draw.color(PALE, GOLD, e.fin()); $Lines.stroke(5 * e.fout()); $Lines.arc(e.x, e.y, s * 0.72 + 6 * e.finpow(), 0.3, e.rotation - 54); $Draw.color(); }));

// ------------------------------------------------------------------------------------------------ every step
Waking.run(Trigger.update, () => {
    if(NX == null || AT == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = $Time.delta;
    $t4(dt);
});

// ------------------------------------------------------------------------------------------------ what you see
const rg = {}, reg = n => rg[n] || (rg[n] = $Core.atlas.find("synapse-puppeteer-" + n));
/** the finger comes down from the hand, bends once, and its claw goes through: the point shows under the target, on the far side */
function drawFinger(s){
    if(s.t < 0 || !alive(s.u)) return; let n = NYX.state()[s.u.id]; if(n == null) return; let h = NYX.hand(n), t = s.t, k = t < ST.t[1] ? $Interp.pow2In.apply(t / ST.t[1]) * 0.8 : t < ST.t[2] ? 0.8 + 0.2 * (t - ST.t[1]) / (ST.t[2] - ST.t[1]) : t < ST.t[3] ? 1 : 1 - $Interp.pow2.apply((t - ST.t[3]) / (ST.t[4] - ST.t[3]));
    let big = s.tg instanceof Unit ? s.tg.hitSize : 24, a = $Angles.angle(h.x, h.y, s.x, s.y), over = big * 0.5 + 20, W = 46, ex = $Angles.trnsx(a, 1), ey = $Angles.trnsy(a, 1), px = h.x + (s.x - h.x) * k, py = h.y + (s.y - h.y) * k, th = t >= ST.t[1] && t < ST.t[3] + 12 ? cl((t - ST.t[1]) / 8, 0, 1) * cl((ST.t[3] + 12 - t) / 12, 0, 1) : 0;
    $Draw.z($Layer.groundUnit - 0.6); $Draw.color(0, 0, 0, 0.3 * k); $Fill.circle(s.x, s.y, 8 + big * 0.4 * k); let claw = reg("claw"), fin = reg("finger"), jn = reg("joint");
    if(th > 0){ $Draw.color(0.72, 0.7, 0.78, 1); let q = over * th; $Draw.rect(claw, s.x + ex * q, s.y + ey * q, W * 1.1, W * 1.5, a - 90); if(t < ST.t[3]){ $Draw.color(GOLD); $Draw.alpha(0.5 + 0.3 * $Mathf.sin(t, 5, 1)); $Fill.circle(s.x + ex * (q + W * 0.6), s.y + ey * (q + W * 0.6), 2.6); } }
    $Draw.z($Layer.flyingUnit + 1.4); $Draw.color(0.86, 0.84, 0.92, 1); let mx = (h.x + px) / 2 + $Angles.trnsx(a + 90, 60 * (1 - k * 0.7)), my = (h.y + py) / 2 + $Angles.trnsy(a + 90, 60 * (1 - k * 0.7)), bar = $c17(fin);
    bar(h.x, h.y, mx, my, W * 1.5); bar(mx, my, px, py, W); $Draw.rect(jn, mx, my, W * 1.9, W * 1.9, t); if(th <= 0) $Draw.rect(claw, px + ex * W * 0.4, py + ey * W * 0.4, W * 1.1, W * 1.5, a - 90); $Draw.color();
}
function drawLow(q){
    let k = cl(q.t / LOWER, 0, 1), e = 1 - $Interp.pow2.apply(k), n = NYX.state()[q.n.id], h = n == null ? {x: q.x + 300, y: q.y + 900} : NYX.hand(n), y = q.y + 420 * e, s = 1 + 0.7 * e, r = AT.region, w = r.width * r.scl(), l = r.height * r.scl();
    $Draw.z($Layer.groundUnit - 0.5); $Draw.color(0, 0, 0, 0.34 * k); $Draw.rect(r, q.x - 60 * e, q.y - 60 * e, w * (0.7 + 0.3 * k), l * (0.7 + 0.3 * k), q.r - 90); $Draw.z($Layer.flyingUnit + 1.2); $Draw.color(1, 1, 1, cl(k * 5, 0, 1)); let sw = $Mathf.sin(q.t * 0.05, 1, 3 * e); $Draw.rect(r, q.x, y, w * s, l * s, q.r - 90 + sw);
    for(let i = 0; i < 8; i++){ let a = q.r + i * 45 + 22, d = (i % 2 ? 88 : 62) * s; $Draw.color(GOLD, PALE, i % 3 / 3); $Draw.alpha(0.85 * cl(k * 4, 0, 1)); $Lines.stroke(2.4); $Lines.line(h.x + (i - 3.5) * 7, h.y, q.x + $Angles.trnsx(a, d), y + $Angles.trnsy(a, d)); } $Draw.color();
}
/** the thread: thin and golden while Atropos' life still hangs on Nyxarach */
function drawThread(u, n){ let d = u.dst(n), k = 18; $Draw.z($Layer.flyingUnit + 0.8); let x0 = n.x, y0 = n.y; for(let i = 1; i <= k; i++){ let f = i / k, sag = $Math.sin(f * $Math.PI) * d * 0.06 + $Math.sin($Time.time * 0.04 + f * 9) * 3, x = n.x + (u.x - n.x) * f, y = n.y + (u.y - n.y) * f - sag; $Draw.color(DARK, PALE, 0.5 + 0.5 * $Math.sin(f * 16 - $Time.time * 0.12)); $Draw.alpha(0.8); $Lines.stroke(u.flag == 1 ? 1 : 2); $Lines.line(x0, y0, x, y); x0 = x; y0 = y; } $Draw.color(); }
function drawBlast(q){
    let c = $Core.camera, hw = c.width / 2 + 120, hh = c.height / 2 + 120, f = 1 - cl((q.t - q.T) / 60, 0, 1), k = cl(q.t / q.T, 0, 1), w = 26 + q.r * 0.05, near = $Mathf.dst(q.x, q.y, c.position.x, c.position.y);
    $Draw.z($Layer.effect + 0.5); if(q.t < 90){ let a = 0.5 * (1 - q.t / 90) * cl(1.4 - near / 3000, 0.15, 1); $Draw.color(PALE, GOLD, q.t / 90); $Draw.alpha(a * cl(q.t / 14, 0, 1)); $Fill.crect(c.position.x - c.width / 2, c.position.y - c.height / 2, c.width, c.height); }
    let r = q.r; for(let i = 0; i < BINS; i++){ let a0 = i / BINS * 360, a1 = (i + 1.04) / BINS * 360, ca = $Mathf.cosDeg(a0), sa = $Mathf.sinDeg(a0); if($Math.abs(q.x + ca * r - c.position.x) > hw || $Math.abs(q.y + sa * r - c.position.y) > hh) continue; let p = q.P[i] * f * (1 - k * 0.45); if(p < 0.02) continue; let cb = $Mathf.cosDeg(a1), sb = $Mathf.sinDeg(a1);
        for(let j = 0; j < 4; j++){ let r1 = r - w * [0, 0.16, 0.5, 1][j], r2 = r - w * [0.16, 0.5, 1, 2.6][j]; if(r2 < 0) break; $Draw.color(j == 0 ? $Color.white : j == 1 ? PALE : j == 2 ? GOLD : DARK); $Draw.alpha(p * [0.95, 0.7, 0.42, 0.16][j]); $Fill.quad(q.x + ca * r1, q.y + sa * r1, q.x + cb * r1, q.y + sb * r1, q.x + cb * r2, q.y + sb * r2, q.x + ca * r2, q.y + sa * r2); } }
    if(q.t < 240){ let g = q.t / 240, R = 520 * $Interp.pow3Out.apply(cl(q.t / 80, 0, 1)); $Fill.light(q.x, q.y, 40, R * 1.5, $Tmp.c1.set(PALE).mul(1, 1, 1, 0.9 * (1 - g)), $Tmp.c2.set(GOLD).mul(1, 1, 1, 0)); $Draw.color(PALE, GOLD, g); $Draw.alpha((1 - g) * 0.85); $Fill.poly(q.x, q.y, 48, R * (1 - g * 0.35)); }
    $Draw.color();
}
Waking.run(Trigger.draw, () => { if(NX == null || $Vars.headless || !$Vars.state.isGame()) return; $t5(); });

module.exports = {stats: stats, bad: () => bad, links: () => LINK, stabs: () => STAB, blast: blast, blasts: () => BL, webs: () => WEB, lowering: () => LOW, unravel: unravel, spin: webs};
function $t1(s){ try{ $b1(s); }catch(e){} }
function $b1(s){ require("deaths").wave(s.x, s.y, 190, 7); }
function $t2(q){ try{ $b2(q); }catch(e){} }
function $b2(q){ require("deaths").wave(q.x, q.y, 620, 16); }
function $t3(u){ try{ $b3(u); }catch(x){ oops("end", x); } }
function $b3(u){ let n = LINK[u.id]; delete LINK[u.id]; if(alive(n)) blast(u.x, u.y, u.team); }
function $t4(dt){ try{ $b4(dt); }catch(e){ oops("update", e); } }
function $b4(dt){
        vis.ofType(NX, $c18(dt));
        for(let id in STAB) if(!alive(STAB[id].u)) delete STAB[id];
        let gone = []; vis.ofType(AT, $c19(gone)); gone.forEach(unravel);
        for(let id in LINK){ let u = $Groups.unit.getByID(+id); if(u == null) delete LINK[id]; } if(LOW.length > 0) lower(dt); if(BL.length > 0) runBlasts(dt); for(let i = WEB.length - 1; i >= 0; i--) if((WEB[i].t += dt) > WEB[i].T) WEB.splice(i, 1);
    }
function $t5(){ try{ $b5(); }catch(e){ oops("draw", e); } }
function $b5(){
    for(let id in STAB) drawFinger(STAB[id]); LOW.forEach(drawLow); for(let id in LINK){ let n = LINK[id], u = $Groups.unit.getByID(+id); if(u != null && alive(u) && alive(n)) drawThread(u, n); }
    if(WEB.length > 0){ $Draw.z($Layer.debris + 0.6); WEB.forEach(drawWeb); } BL.forEach(drawBlast); $Draw.reset();
}
function $f6(q){ return (q.block.targetable && !(q.block instanceof Wall)); }
function $c7(e){ return (x, y) => { $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 4 + 14 * e.fout()); }; }
function $f8(e){ return (!e.dead && e.hittable()); }
function $f9(b){ return (true); }
function $c10(n, r, w, x, y){ return (j, q) => { let i = (j % n) * 2, d = r * w.A[i + 1] * q; V[0] = x + $Angles.trnsx(w.A[i] + w.rot, d); V[1] = y + $Angles.trnsy(w.A[i] + w.rot, d); return V; }; }
function $c11(team, x, y, R, L){ return b => { if(b.team == team || b.team == Team.derelict) return; let d = $Mathf.dst(b.x, b.y, x, y); if(d < R) L.push({b: b, d: d}); }; }
function $f12(a, b){ return (a.d - b.d); }
function $c13(D, x, y){ return (j) => $c20(D, x, j, y); }
function $c14(q){ return d => EDGE + (PEAK - EDGE) * $Math.pow(1 - cl(d / q.R, 0, 1), 1.6); }
function $c15(q, U){ return u => { if(u.team == q.team || u.dead || q.hit[u.id] || !u.hittable()) return; let d = u.dst(q.x, q.y); if(d - u.hitSize / 2 <= q.r && d < q.R) U.push({u: u, d: d}); }; }
function $f16(a, b){ return (a.d - b.d); }
function $c17(fin){ return (x0, y0, x1, y1, w) => $Draw.rect(fin, (x0 + x1) / 2, (y0 + y1) / 2, w, $Mathf.dst(x0, y0, x1, y1) + w * 0.4, $Angles.angle(x0, y0, x1, y1) - 90); }
function $c18(dt){ return u => { if(u.dead || !u.isAdded()) return; finger(u, dt); if(u.flag != 1 && !$Vars.net.client() && (STAB[u.id].call = (STAB[u.id].call || 0) + dt) > 45){ STAB[u.id].call = 0; call(u); } }; }
function $c19(gone){ return u => { if(u.dead || !u.isAdded()) return; let n = bond(u); if(n != null && !alive(n)){ if(u.flag == 1) LINK[u.id] = null; else gone.push(u); } }; }
function $c20(D, x, j, y){ return () => D.ball.at(x + $Mathf.range(120 * j), y + $Mathf.range(120 * j), 260); }
})();
