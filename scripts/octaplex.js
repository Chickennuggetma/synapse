// v18.2: THE OCTAPLEX, a boss with four dimensions (user: "make like a 4-dimensional boss for now ... could you have [the bullets] travel through 4-dimensional space?").
// Its body is a real 24-cell with eight arms along its four axes (hypershape.js). It turns in all six planes of 4D space, and what is drawn, and what can be hit, is only the part
// that crosses our world (w = 0). Arms that seem to vanish are pointing out of our world.
//   Shards       fly in straight lines through (x, y, w) from the tips of the arms. A tip outside our world fires shots that nobody can see, stop or shield against until they
//                cross our world right at the target. Two bullet types that take turns: OUT touches nothing of our world, IN is an ordinary shot
//   Collisions   are worked out in 4D: the path of a shard is a line through (x, y, z, w), tested against the whole body of every enemy Octaplex, also the parts nobody sees. Two of
//                them aim at each other and fight on while both are outside our world. Everything else is flat along w and is only hit where a path crosses w = 0
//   Hyperspheres a ball with four dimensions sinks through our world: a sphere that appears from nowhere, swells, shrinks and is gone. It hurts whatever its slice touches
//   Its mind     v18.3 (user: "it could choose to move 4-dimensionally as well, rather than it just being a scripted thing"): a brain of its own (main.js, "fourth") picks where it goes
//                along w too: a little to either side, right out of our world, back, or back in on top of somebody. Nothing shows where it will turn up (user: "alien-like")
// Colours: violet = on one side of our world (ana), teal = on the other (kata).
const $Color = Color, $Math = Math, $Draw = Draw, $Tmp = Tmp, $Units = Units, $Time = Time, $Vars = Vars, $Mathf = Mathf, $Effect = Effect, $Fx = Fx, $Lines = Lines, $Angles = Angles, $Layer = Layer, $EventType = EventType, $Fill = Fill;
(function(){
const Waking = require("profiler").only(["octaplex"]);       // v23.6: asleep while there is none on the map
const H = require("hypershape"), vis = require("vis"), NAME = "octaplex", R = 92, RANGE = 640, ARM = [0.7, 1.5, 2.45], AW = [0.2, 0.3];
const VIOLET = $Color.valueOf("bf92f8"), VDARK = $Color.valueOf("665c9f"), TEAL = $Color.valueOf("6fe3d4"), TDARK = $Color.valueOf("458d83"), INK = $Color.valueOf("4c4c5b"), PALE = $Color.valueOf("f1ecff");
const TONE = ["5f6070", "6e7080", "989aa4", "b0b9c0", "cdd6da"].map(c => $Color.valueOf(c)), cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), side = w => w > 0 ? VIOLET : TEAL;
const core = H.octaplex(), arms = [], shard = H.simplex(1); for(let i = 0; i < 4; i++) [1, -1].forEach(s => arms.push(H.arm(i, s, ARM, AW)));
const FLAT = (t, x, y) => require("anchor").flat(t, x, y); let U = {}, B = [], SP = [], GONE = [], bad = 0, stats = {shots: 0, acts: {}, crossed: 0, solid: 0, outside: 0, arms: 0, spheres: 0, steps: 0}, force = {};
const oops = (n, e) => { if(bad++ < 4) Log.err("[Synapse] octaplex " + n + ": " + e + " " + (e.lineNumber || "")); };

// ------------------------------------------------------------------------------------------------ the unit
const T = extend(UnitType, NAME, {
    update(u){ this.super$update(u); $t1(u); },
    draw(u){ try{ if(u.isAdded()) drawBoss(u); else{ $Draw.rect(this.fullIcon, u.x, u.y, u.rotation - 90); } }catch(e){ oops("draw", e); } },
    drawShadow(u){}, drawSoftShadow(u){},
    hittable(u){ let s = U[u.id]; return s === undefined || s.size > 0; },
    targetable(u, t){ let s = U[u.id]; return s === undefined || s.size > 0; }
});
T.constructor = prov(() => UnitEntity.create());
T.aiController = prov(() => extend(AIController, {
    updateTargeting(){},
    updateMovement(){
        let u = this.unit, s = state(u), t = s.tg; if(s.size <= 0) return; if(t == null) t = u.closestEnemyCore(); if(t == null){ u.vel.scl(0.95); return; }
        let v = u.speed(), d = u.dst(t), V = $Tmp.v1, keep = s.act == "Kite" ? 520 : s.act == "Flank" ? 330 : 230;
        if(s.act == "Hold") V.set(0, 0); else if(s.act == "Retreat") V.set(s.ax4, s.ay4).setLength(v); else if(s.act == "Dodge") V.set(s.hx, s.hy).setLength(v * 1.4);
        else if(s.act == "Flank" && d < keep * 1.5) V.trns(u.angleTo(t) + 90 * s.turn, v).add((t.getX() - u.x) * 0.0006 * (d - keep), (t.getY() - u.y) * 0.0006 * (d - keep)).limit(v);
        else if(d > keep) V.set(t).sub(u).limit($Math.min(v, $Math.max(0.2, (d - keep) * 0.05))); else if(d < keep * 0.7) V.set(u).sub(t).setLength(v * 0.8); else V.set(0, 0);
        u.movePref(V); u.lookAt(t);
    }
}));
function find(team, x, y, r){ return $Units.closestTarget(team, x, y, r, boolf($f7), boolf($f8)); }
/** the nearest enemy Octaplex, also one that is outside our world: they see each other there */
function rival(u, r){ let b = null, bd = r; for(let id in U){ let o = U[id].u; if(o.team == u.team || o.dead || !o.isAdded()) continue; let d = u.dst(o); if(d < bd){ bd = d; b = o; } } return b; }
const lost = (t, u) => t == null || (t instanceof Unit && t.type == T ? t.dead || !t.isAdded() || t.team == u.team : $Units.invalidateTarget(t, u.team, u.x, u.y, 1e6));
function state(u){
    let s = U[u.id]; if(s !== undefined) return s;
    let M = H.unit(); H.turn(M, 0, 3, 0.5 + u.id % 7); H.turn(M, 1, 2, 0.6); H.turn(M, 2, 3, 0.4);
    return U[u.id] = {u: u, M: M, w: R * 3.4, want: 0, mode: "out", act: "Engage", ax4: 0, ay4: 0, hx: 0, hy: 0, turn: $Math.random() < 0.5 ? 1 : -1, dec: 60, outT: 0, wob: $Math.random() * 6, landed: false, t: 0, size: 0, next: 0, k: 0, tg: null, look: 0, goal: null, ball: 420, spin: 1, n: 0, rot: u.rotation, F: null, stamp: -1};
}
const TURN = [[0, 1, 0.004], [0, 3, 0.0091], [1, 3, 0.0063], [2, 3, 0.0077], [0, 2, 0.0058], [1, 2, 0.0035]];
/** how big the slice of the core is; 0 once nothing at all is left in our world */
function sizeOf(s){ let c = $Math.sqrt($Math.max(0, R * R * 0.86 - s.w * s.w)); if(c > 18) return c; let n = 0; arms.forEach(a => { let w = H.dot(s.M[3], a.tip) * R + s.w; if(w * s.w < 0) n = 18; }); return n; }
function think(u){
    let s = state(u), dt = $Time.delta, srv = !$Vars.net.client(); s.t += dt; s.n++;
    TURN.forEach($c9(s, dt)); H.turn(s.M, 0, 1, (((u.rotation - s.rot + 540) % 360) - 180) / 57.2958); s.rot = u.rotation; if(s.n % 120 == 0) H.tidy(s.M);
    if((s.look -= dt) <= 0){ s.look = 20; s.tg = find(u.team, u.x, u.y, RANGE * 1.3); let r = rival(u, RANGE * 1.3); if(r != null && (s.tg == null || u.dst(r) < u.dst(s.tg) + 150)) s.tg = r; }
    let player = u.isPlayer(), busy = player ? u.isShooting : !lost(s.tg, u);
    if(srv){
        if(force[u.id]){ delete force[u.id]; pounce(u, s); } if((s.dec -= dt) <= 0 && s.goal == null){ s.dec = 26 + $Math.random() * 14; if(player) s.want = 0; else decide(u, s); }
        if(s.size <= 0){ s.outT += dt; if(s.outT > 1300 && s.goal == null && rival(u, 1500) == null) s.want = 0; }else s.outT = 0;       // (a last resort: a boss that never comes back would hold up the waves)
        if(s.pin > 0){ s.pin -= dt; s.want = 0; s.goal = null; s.landed = false; s.outT = 0; }       // v18.4: a Plumb Line holds it in our world (anchor.js)
        if(s.goal != null){
            s.gt += dt; if(s.goal instanceof Unit && s.goal.dead) s.goal = new Vec2(s.goal.x, s.goal.y); if(s.size <= 0){ go4(u, s, s.goal.x, s.goal.y, 4.6, dt); if(u.within(s.goal, 24) || s.gt > 600){ s.goal = null; s.want = 0; s.landed = true; s.dec = 60; } }
        }else if(s.size <= 0){ let t = s.tg != null ? s.tg : u.closestEnemyCore(); if(t != null){ let k = s.act == "Kite" || s.act == "Retreat" ? 620 : s.act == "Flank" ? 420 : 200, a = t.angleTo(u) + (s.act == "Flank" ? 50 * s.turn : 0); go4(u, s, t.x + $Mathf.cosDeg(a) * k, t.y + $Mathf.sinDeg(a) * k, 3, dt); } }
        let v = s.pin > 0 ? ($Math.abs(s.w) > R ? 9 : 2.6) : s.landed ? 5.5 : $Math.abs(s.want) > R * 1.2 || $Math.abs(s.w) > R * 1.2 ? 4 : 1.5, w0 = s.want + ($Math.abs(s.want) < R ? $Math.sin($Time.time * 0.011 + s.wob) * R * 0.25 : 0); s.w += cl(w0 - s.w, -v * dt, v * dt); u.flag = s.w; if(s.landed && $Math.abs(s.w) < 12){ s.landed = false; land(u, s); }
    }else s.w += cl(u.flag - s.w, -6 * dt, 6 * dt);       // (the unit's flag is sent to the other players: it carries the place along w)
    s.size = sizeOf(s); s.mode = s.size > 0 ? "here" : "out"; s.spin += ((s.size > 0 ? 1 : 2.6) - s.spin) * $Math.min(1, 0.04 * dt);
    u.hitSize = $Math.max(20, s.size * 2); if(!srv) return; let duel = !player && busy && s.tg instanceof Unit && s.tg.type == T; if(s.size <= 0 && !duel) return;       // outside, it can only fight something that is out there too
    // shards: arm after arm. A tip far outside our world only fires if the shot has room to come back in
    if(busy && (s.next -= dt) <= 0){ s.next = 5; s.k = (s.k + 3) % 8; let a = arms[s.k], p = a.tip, x = u.x + H.dot(s.M[0], p) * R, y = u.y + H.dot(s.M[1], p) * R, w = H.dot(s.M[3], p) * R + s.w; aim(u, s, player); fire(u, x, y, H.dot(s.M[2], p) * R, w, s); }
    // a hypersphere when it is worth one: into a crowd or something that stands still, not by the clock
    if(busy && s.size > 0 && (s.ball -= dt) <= 0){ aim(u, s, player); let n = 0; $Units.nearbyEnemies(u.team, s.ax, s.ay, 130, cons(e => { n++; })); let t = s.tg, still = !(t instanceof Unit) || t.vel.len() < 0.4;
        if(player || n >= 3 || still || s.ball < -420){ s.ball = 380 + $Math.random() * 200; SP.push({team: u.team, u: u, x: s.ax, y: s.ay, r: 105, w: 105 * 2.3 * ($Math.random() < 0.5 ? 1 : -1), tick: 0}); let q = SP[SP.length - 1]; q.d = q.w > 0 ? -1 : 1; stats.spheres++; } }
}
/** outside, whoever commands it, it goes where it wants */
function go4(u, s, x, y, v, dt){ $Tmp.v1.set(x, y).sub(u).limit($Math.min(v, u.dst(x, y) * 0.06)); u.vel.lerp($Tmp.v1, $Math.min(1, 0.12 * dt)); }
// ------------------------------------------------------------------------------------------------ what it wants (the brain lives in main.js)
let MIND = null, CREDIT = null; const OUTW = R * 3.4, credit = (u, n) => { if(CREDIT != null && u != null) CREDIT(u, n); };
/** back in on top of somebody: sometimes the strongest it feels, sometimes whoever is close to death or just near */
function pounce(u, s){
    let b = null, bv = 0, how = $Math.random(); $Units.nearbyEnemies(u.team, u.x, u.y, 1400, cons(e => { if(e.dead || !e.hittable() || !e.targetable(u.team)) return; let v = how < 0.5 ? e.health : how < 0.75 ? 1e6 / (1 + u.dst(e)) : 2 - e.health / $Math.max(1, e.maxHealth); if(v > bv){ b = e; bv = v; } }));
    s.goal = b != null ? b : s.tg != null ? s.tg : u.closestEnemyCore(); if(s.goal == null) return; s.gt = 0; leave(s); stats.steps++;
}
function leave(s){ let q = $Math.abs(s.w) > 8 ? (s.w > 0 ? 1 : -1) : $Math.random() < 0.5 ? 1 : -1; s.side = q; s.want = q * OUTW; }
function decide(u, s){
    let m = MIND == null ? null : MIND(u); if(m == null) return; let a = m.act; stats.acts[a] = (stats.acts[a] || 0) + 1; s.ax4 = m.ax; s.ay4 = m.ay; s.hx = m.hx; s.hy = m.hy; if($Math.random() < 0.15) s.turn = -s.turn;
    if(a == "Climb") s.want = cl(s.want + R * 0.6, -OUTW, OUTW); else if(a == "Dive") s.want = cl(s.want - R * 0.6, -OUTW, OUTW); else if(a == "Leave") leave(s); else if(a == "Return") s.want = 0; else if(a == "Pounce") pounce(u, s);
    else{ s.act = a; if(a == "Dodge") s.want = cl(s.want + (s.w >= 0 ? R : -R), -OUTW, OUTW); }
}
const HARMS = [];       // v19.4: others that hurt out there (deep.js): f(unit, harm(x, y, r))
const NONE = {out: 0, near: 0, far: 0, harm: 0, x: 0, y: 0};
/** for every brain: how far out of our world it is itself, how close an enemy with four dimensions is and how far that is from our world, how close harm from there is and which way leads off. They feel it; nobody sees it */
function feel(u){
    let me = U[u.id], f = null; if(me === undefined && SP.length == 0){ let any = false; for(let id in U){ any = true; break; } if(!any) return NONE; }
    f = {out: me === undefined ? 0 : cl($Math.abs(me.w) / OUTW, 0, 1), near: 0, far: 0, harm: 0, x: 0, y: 0}; let harm = (x, y, r) => { let dx = u.x - x, dy = u.y - y, d = $Math.sqrt(dx * dx + dy * dy) || 1, h = cl(1 - (d - r - u.hitSize / 2) / 200, 0, 1); if(h > f.harm) f.harm = h; f.x += dx / d * h; f.y += dy / d * h; };
    for(let id in U){ let o = U[id]; if(o.u.team == u.team || o.u.dead) continue; let n = cl(1 - u.dst(o.u) / 900, 0, 1); if(n > f.near){ f.near = n; f.far = cl($Math.abs(o.w) / OUTW, 0, 1); } if(o.goal != null || o.landed) harm(o.u.x, o.u.y, R * 2); }
    for(let i = 0; i < SP.length; i++){ let q = SP[i]; if(q.w * (q.d || -1) > -q.r * 1.1 && !q.on && FLAT(q.team, q.x, q.y) != null){ ring.at(q.x, q.y, 90, PALE); continue; } if(q.team != u.team && q.w * (q.d || -1) < q.r) harm(q.x, q.y, q.r); } if(me !== undefined) HARMS.forEach($c10(u, harm)); return f;
}
/** what a blast of ours is worth to the brain */
function worth(u, team, x, y, r, n){ if(u == null) return; let k = 0; $Units.nearbyEnemies(team, x, y, r, cons(e => { if(!e.dead) k += $Math.min(n, e.health); })); if(k > 0) credit(u, $Math.min(k, n * 6)); }
function aim(u, s, player){ s.aw = 0; if(player){ s.ax = u.aimX; s.ay = u.aimY; let r = null; for(let id in U){ let o = U[id]; if(o.u.team != u.team && o.u.within(u.aimX, u.aimY, R * 1.5)) r = o; } if(r != null) s.aw = r.w; return; } let e = s.tg instanceof Unit ? U[s.tg.id] : undefined; if(e !== undefined) s.aw = e.w; let t = s.tg, k = t instanceof Unit ? $Math.min(50, u.dst(t) / SPEED) : 0; s.ax = t.getX() + (k > 0 ? t.vel.x * k : 0) + $Mathf.range(10); s.ay = t.getY() + (k > 0 ? t.vel.y * k : 0) + $Mathf.range(10); }
/** it comes back in on top of somebody */
function land(u, s){
    let n = 2600 * $Vars.state.rules.unitDamage(u.team); worth(u, u.team, u.x, u.y, R * 2, n); Damage.damage(u.team, u.x, u.y, R * 2, n, true, true, true); $Effect.shake(9, 24, u.x, u.y); say("singularity-launch", u.x, u.y, 0.7, 0.8);
}

// ------------------------------------------------------------------------------------------------ shards
const SPEED = 9, HALF = 15;       // speed over the ground, and how far a shard reaches along w
const bullet = inside => { let b = extend(BasicBulletType, SPEED, 300, {draw(q){}, drawLight(q){}}); b.lifetime = 120; b.splashDamage = 190; b.splashDamageRadius = 26; b.hitSize = 14; b.width = b.height = 0; b.trailLength = 0; b.drawSize = 40; b.despawnHit = false; b.despawnEffect = $Fx.none; b.shootEffect = b.smokeEffect = $Fx.none; b.hitColor = VIOLET; b.lightOpacity = 0;
    b.collides = b.collidesTiles = b.hittable = b.absorbable = b.reflectable = inside; b.hitEffect = inside ? hit : $Fx.none; b.hitSound = Sounds.none; b.buildingDamageMultiplier = 0.6; return b; };
const floatc2 = f => new Floatc2({get: f});
const hit = new $Effect(18, 100, cons(e => { $Draw.color(PALE, e.color, e.fin()); $Lines.stroke(2.4 * e.fout()); $Lines.poly(e.x, e.y, 4, 4 + 22 * e.finpow(), e.id * 37); $Angles.randLenVectors(e.id, 5, 26 * e.finpow(), floatc2($c11(e))); $Draw.color(); }));
const ring = new $Effect(46, 900, cons(e => { $Draw.color(PALE, e.color, e.fin()); for(let i = 0; i < 3; i++){ $Lines.stroke((7 - i * 2) * e.fout()); $Lines.poly(e.x, e.y, 6, e.rotation * (0.25 + (1 - i * 0.22) * e.finpow()), e.fin() * 50 + i * 30); } $Draw.color(); })); ring.layer = $Layer.flyingUnit + 2;
const OUT = bullet(false), IN = bullet(true);
function fire(u, x, y, z, w, s){
    let ax = s.ax, ay = s.ay, aw = s.aw, d = $Math.max(30, $Mathf.dst(x, y, ax, ay)), a = $Mathf.angle(ax - x, ay - y); if(d > RANGE * 1.3) return; let flat = $Math.abs(aw) < HALF, inside = flat && $Math.abs(w) < HALF * 1.6; if(flat) aw = 0; if(inside) w = 0;
    let time = d / SPEED, life = inside ? time + 12 : flat ? time * 2 + 4 : time + 30, now = $Math.abs(w) < HALF, b = (now ? IN : OUT).create(u, u.team, x, y, a, -1, 1, 1, null); if(b == null) return; b.lifetime = life; stats.shots++;
    B.push({b: b, id: b.id, x: x, y: y, z: z, vz: -z / time, w: w, vw: (aw - w) / time, in: now, a: $Math.random() * 6}); if(now) say("ice-shard", x, y, 1.3 + $Math.random() * 0.2, 0.35);
}
/** the part of a body that a path through 4D space meets first: [share of the path, part] or null */
function meets(s, x0, y0, z0, w0, x1, y1, z1, w1, fat){
    let u = s.u, far = ARM[2] + 0.2, a = [(x0 - u.x) / R, (y0 - u.y) / R, z0 / R, (w0 - s.w) / R], b = [(x1 - u.x) / R, (y1 - u.y) / R, z1 / R, (w1 - s.w) / R]; for(let i = 0; i < 4; i++) if(a[i] > far && b[i] > far || a[i] < -far && b[i] < -far) return null;
    a = H.inner(s.M, a); b = H.inner(s.M, b); let t = H.pierce(core, a, b, fat / R), p = core; if(t < 0) t = 2; for(let i = 0; i < arms.length; i++){ let q = H.pierce(arms[i], a, b, fat / R); if(q >= 0 && q < t){ t = q; p = arms[i]; } } return t > 1 ? null : [t, p];
}
function strike(b, u, x, y, out){ let t = b.type; if(out) b.type = IN; b.collision(u, x, y); u.collision(b, x, y); if(b.isAdded() && b.type == IN) b.type = t; }
function shots(dt){
    let k = 0; for(let i = 0; i < B.length; i++){
        let q = B[i], b = q.b; if(!b.isAdded() || b.id != q.id) continue; let w0 = q.w, z0 = q.z, x0 = q.x, y0 = q.y; q.w += q.vw * dt; q.z += q.vz * dt; q.x = b.x; q.y = b.y; q.a += 0.16 * dt; let gone = false;
        for(let id in U){ let s = U[id]; if(s.u.team == b.team || s.u.dead) continue; let m = meets(s, x0, y0, z0, w0, b.x, b.y, q.z, q.w, 7); if(m == null) continue; let hx = x0 + (b.x - x0) * m[0], hy = y0 + (b.y - y0) * m[0], hw = w0 + (q.w - w0) * m[0], out = $Math.abs(hw) >= HALF; stats.solid++; if(out) stats.outside++;
            if(out){ s.u.damage(b.damage + IN.splashDamage); credit(b.owner, b.damage + IN.splashDamage); b.remove(); }else strike(b, s.u, hx, hy, !q.in); gone = true; break; }
        if(gone || !b.isAdded()) continue;
        let inn = $Math.abs(q.w) < HALF || w0 * q.w < 0;       // (a fast one may cross our world within one step)
        if(inn != q.in){ q.in = inn; b.type = inn ? IN : OUT; b.lastX = b.x; b.lastY = b.y; if(inn){ stats.crossed++; if(!$Vars.headless){ if($Mathf.chance(0.5)) say("ice-shard", b.x, b.y, 1.5 + $Math.random() * 0.3, 0.3); } } }
        B[k++] = q;
    } B.length = k;
}
/** ordinary shots (w = 0) against the arms that show; the middle of the body is the game's own hit box */
let at = null;
const heights = require("height");
const ARMHIT = b => {
    let s = at, u = s.u; if(b.team == u.team || !b.isAdded() || b.type == IN || b.type == OUT || !b.type.collides || !b.type.collidesAir || b.type.speed < 0.6 || !u.checkTarget(b.type.collidesAir, b.type.collidesGround) || b.type.pierce && b.hasCollided(u.id)) return; let z = heights.shot(b); if(z !== undefined && $Math.abs(z.z - heights.height(u)) > R * 1.3) return;
    let lx = b.x - b.vel.x * $Time.delta, ly = b.y - b.vel.y * $Time.delta; for(let i = 0; i < s.H.length; i++){ if(inside(s.H[i], (b.x - u.x) / R, (b.y - u.y) / R) || inside(s.H[i], ((b.x + lx) / 2 - u.x) / R, ((b.y + ly) / 2 - u.y) / R)){ stats.arms++; b.collision(u, b.x, b.y); u.collision(b, b.x, b.y); return; } }
};
function inside(h, x, y){ let n = h.length; for(let i = 0; i < n; i += 2){ let j = (i + 2) % n; if((h[j] - h[i]) * (y - h[i + 1]) - (h[j + 1] - h[i + 1]) * (x - h[i]) < 0) return false; } return n > 5; }
function limbs(){
    for(let id in U){ let s = U[id], u = s.u; if(s.size <= 0 || u.dead) continue; s.H = []; arms.forEach($c12(s)); if(s.H.length == 0) continue; at = s; let r = R * ARM[2], G = Groups.bullet; for(let i = G.size() - 1; i >= 0; i--){ let b = G.index(i); if(b != null && $Math.abs(b.x - u.x) < r && $Math.abs(b.y - u.y) < r) ARMHIT(b); } }       // (the tree of bullets is no use: height.js hides the ones it follows)
}
// ------------------------------------------------------------------------------------------------ hyperspheres
function spheres(dt){
    let k = 0; for(let i = 0; i < SP.length; i++){ let q = SP[i]; let d4 = q.d || -1; q.w += 1.5 * dt * d4; if(q.w * d4 > q.r) continue; let r = $Math.sqrt($Math.max(0, q.r * q.r - q.w * q.w)); if(r > 8){ if(!q.on){ q.on = true; say("event-horizon-fire", q.x, q.y, 0.8, 0.8); } if((q.tick -= dt) <= 0){ q.tick = 8; $Effect.shake(2, 8, q.x, q.y); if(!$Vars.net.client()){ let n = 420 * $Vars.state.rules.unitDamage(q.team); worth(q.u, q.team, q.x, q.y, r, n); Damage.damage(q.team, q.x, q.y, r, n, true, true, true); } } } for(let id in U){ let s = U[id], u = s.u; if(u.team == q.team || u.dead || s.size > 0 && r > 8) continue; let dx = u.x - q.x, dy = u.y - q.y, dw = s.w - q.w, d = $Math.sqrt(dx * dx + dy * dy + dw * dw); if(d < q.r + R * 0.85 && !$Vars.net.client()){ q.far = (q.far || 0) - dt; if(q.far <= 0){ q.far = 8; u.damage(420); credit(q.u, 420); stats.outside++; } } } SP[k++] = q; } SP.length = k;
}
const SND = {}; function say(n, x, y, p, v){ if($Vars.headless) return; if(SND[n] === undefined){ $t2(n); } SND[n].at(x, y, p, v); }
Waking.run(Trigger.update, () => { if(!$Vars.state.isGame() || $Vars.state.isPaused()) return; $t3(); });
// killed: what is left of it drifts out of our world
Events.on($EventType.UnitDestroyEvent, e => { let u = e.unit; if(u.type != T) return; return $t4(u); });
const clear = () => { U = {}; B = []; SP = []; GONE = []; force = {}; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);

// ------------------------------------------------------------------------------------------------ what you see
const V = [];       // (Fill.poly leaves out triangles, so the fans are laid by hand)
function poly(p, x, y, r, k, cx, cy, sx, sy){
    let n = p.length; for(let i = 0; i < n; i += 2){ V[i] = x + (cx + (p[i] - cx) * k) * r + (sx || 0); V[i + 1] = y + (cy + (p[i + 1] - cy) * k) * r + (sy || 0); }
    for(let i = 2; i < n - 2; i += 4){ let e = i + 4 < n ? i + 4 : i + 2; $Fill.quad(V[0], V[1], V[i], V[i + 1], V[i + 2], V[i + 3], V[e], V[e + 1]); }
}
// v20.9: lit like the sprites. Every face is a plate: an ink rim, a bevel whose edges catch the light from above, a groove, slots along
// the edges, studs in the corners; crystals sit in a socket and carry two tones and the team's light. All of it lies flat, so it can be drawn live.
const PX = R / 368, EN = [], EA = [];
function strip(p, i, n, f, x, y, r, k0, k1){ let a = i * 2, b = (i + 1) % n * 2, px = p[a] - f.x, py = p[a + 1] - f.y, qx = p[b] - f.x, qy = p[b + 1] - f.y; x += f.x * r; y += f.y * r; k0 *= r; k1 *= r; $Fill.quad(x + px * k0, y + py * k0, x + qx * k0, y + qy * k0, x + qx * k1, y + qy * k1, x + px * k1, y + py * k1); }
function bar(p, i, n, f, x, y, r, u0, u1, k0, k1){ let a = i * 2, b = (i + 1) % n * 2, ax = p[a] - f.x, ay = p[a + 1] - f.y, dx = p[b] - f.x - ax, dy = p[b + 1] - f.y - ay; x += f.x * r; y += f.y * r; k0 *= r; k1 *= r; let px = ax + dx * u0, py = ay + dy * u0, qx = ax + dx * u1, qy = ay + dy * u1; $Fill.quad(x + px * k0, y + py * k0, x + qx * k0, y + qy * k0, x + qx * k1, y + qy * k1, x + px * k1, y + py * k1); }
function faces(F, x, y, r, crystal, team){
    let h = H.hull(F); if(h.length < 6) return; let mx = 0, my = 0, n = h.length / 2, far = 0.01; for(let i = 0; i < h.length; i += 2){ mx += h[i] / n; my += h[i + 1] / n; } for(let i = 0; i < h.length; i += 2) far = $Math.max(far, $Math.abs(h[i] - mx), $Math.abs(h[i + 1] - my));
    $Draw.color(INK); poly(h, x, y, r, 1 + 3.4 / (far * r), mx, my);
    for(let i = 0; i < F.length; i++){
        let f = F[i], p = f.p, m = p.length / 2, t = $Math.min(3, $Math.floor(f.l * 4.4)), a = 1e9, best = 0, bl = 0; $Draw.color(INK); poly(p, x, y, r, 1, f.x, f.y);
        for(let e = 0; e < m; e++){ let b = (e + 1) % m, ex = p[b * 2] - p[e * 2], ey = p[b * 2 + 1] - p[e * 2 + 1], l = $Math.sqrt(ex * ex + ey * ey); if(l * r < 1){ EN[e] = -2; continue; } let nx = ey / l, ny = -ex / l, d = (p[e * 2] - f.x) * nx + (p[e * 2 + 1] - f.y) * ny; if(d < 0){ nx = -nx; ny = -ny; d = -d; } a = $Math.min(a, d * r); EN[e] = nx * -0.55 + ny * 0.83; EA[e] = l; if(l > bl){ bl = l; best = e; } }
        a /= PX; if(a > 1e6) continue; if(a < 7){ $Draw.color(TONE[t]); poly(p, x, y, r, 0.8, f.x, f.y); continue; }
        let q = px => $Math.max(0, 1 - px / a), w0 = 3 + $Math.min(13, a * 0.3), big = a > 60, gl = crystal(f.c) && a > 30, w = $Math.min(a * 0.42, 46);
        for(let e = 0; e < m; e++){ if(EN[e] < -1) continue; $Draw.color(TONE[$Math.max(0, $Math.min(4, t + (EN[e] > 0.35 ? 1 : EN[e] < -0.35 ? -1 : 0)))]); strip(p, e, m, f, x, y, r, q(3), q(w0)); }
        $Draw.color(TONE[t]); poly(p, x, y, r, q(w0), f.x, f.y);
        // nested grooves that follow the outline, each broken off somewhere else, now and then a row of slots between two of them
        let lim = gl ? a - (big ? w + 16 : a * 0.62) : a - 15, no = 0;
        for(let d = w0 + 6; d < lim; no++){
            let wide = (f.c * 3 + no * 5) % 4 == 1 && d + 15 < lim, k0 = q(d), k1 = q(d + 4.5), k2 = q(d + 12);
            for(let e = 0; e < m; e++){
                if(EN[e] < -1) continue; let g = (f.c * 11 + e * 7 + no * 13) % 10, L = EA[e] * r / PX * k0; $Draw.color(t > 0 ? TONE[t - 1] : INK);
                if(L < 26) bar(p, e, m, f, x, y, r, 0, 1, k0, k1); else if(g < 5) bar(p, e, m, f, x, y, r, 0, 1, k0, k1); else if(g < 8){ bar(p, e, m, f, x, y, r, 0, 0.36 + g * 0.02, k0, k1); bar(p, e, m, f, x, y, r, 0.62 + g * 0.02, 1, k0, k1); } else bar(p, e, m, f, x, y, r, 0.3, 1, k0, k1);
                if(wide && L > 50){ let c = $Math.floor(L / 15), s = 0.32 / c; if(g % 3 != 0) for(let v = 1; v < c; v++) if((v * 5 + g) % 7 > 1) bar(p, e, m, f, x, y, r, v / c - s / 2, v / c + s / 2, k1, k2); if(g % 3 == 0){ $Draw.color(TONE[$Math.min(4, t + 1)]); bar(p, e, m, f, x, y, r, 0.2, 0.7, q(d + 6.5), k2); } }
            }
            d += wide ? 14 : 10.5 + (f.c * 7 + no * 3) % 5;
        }
        if(gl){
            let v = f.ana > 0, g1 = big ? w + 12 : a * 0.6, g2 = big ? w : a * 0.46; $Draw.color(INK); poly(p, x, y, r, g1 / a, f.x, f.y); $Draw.color(v ? VDARK : TDARK); poly(p, x, y, r, g2 / a, f.x, f.y);
            $Draw.color(v ? VIOLET : TEAL); poly(p, x, y, r, g2 / a * 0.76, f.x, f.y, 3 * PX, -5 * PX); $Draw.color(team); poly(p, x, y, r, g2 / a * 0.3, f.x, f.y);
        }else if(a > 70){ $Draw.color(INK); poly(p, x, y, r, 17 / a, f.x, f.y); $Draw.color(TONE[$Math.min(4, t + 1)]); poly(p, x, y, r, 13 / a, f.x, f.y); $Draw.color(INK); poly(p, x, y, r, 5 / a, f.x, f.y); }
    }
}
const coreGlow = c => c % 3 == 0, armGlow = c => c % 4 == 2;
function body(s, x, y, team){
    let off = s.w / R, C = H.slice(core, s.M, off, []), A = []; arms.forEach($c13(s, off, A)); A.sort($f14);
    // its shadow
    $Draw.color(0, 0, 0, 0.22); let sh = 34, z = $Draw.z(); $Draw.z($Layer.flyingUnitLow - 1); A.concat([[0, C]]).forEach($c15(x, y, sh)); $Draw.z(z);
    A.forEach($c16(x, y, team)); if(C.length > 0) faces(C, x, y, R, coreGlow, team); A.forEach($c17(x, y, team)); $Draw.color();
}
// v18.3 (user: "there shouldn't be any visualizer of where it's going"): only what is in our world is drawn. No outlines of the rest, no rings
function drawBoss(u){
    let s = state(u); if(s.size <= 0) return; $Draw.z($Layer.flyingUnit); body(s, u.x, u.y, u.team.color); if(u.hitTime > 0){ $Draw.color(1, 1, 1, u.hitTime * 0.12); $Fill.circle(u.x, u.y, s.size * 0.9); } $Draw.reset();
}
const SM = H.unit();
Waking.run(Trigger.draw, () => { if($Vars.headless || !$Vars.state.isGame()) return; $t5(); });
Events.on($EventType.ContentInitEvent, () => { $t6(); });
require("anchor").kind(f => { for(let id in U){ let s = U[id]; f({u: s.u, w: s.w, fresh: !(s.pin > 0) && !(s.held > $Time.time), pin: $c18(s)}); } });
module.exports = {harms: HARMS, pinned: u => { let s = U[u.id]; return s !== undefined && s.pin > 0; }, mind: (f, c) => { MIND = f; CREDIT = c; }, feel: feel, outside: u => { let s = U[u.id]; return s === undefined ? 0 : cl($Math.abs(s.w) / OUTW, 0, 1); }, type: T, state: state, shots: () => B, spheres: () => SP, gone: () => GONE, stats: stats, bad: () => bad, step: u => { force[u.id] = true; }, sphere: (team, x, y) => { SP.push({team: team, u: null, d: -1, x: x, y: y, r: 105, w: 240, tick: 0}); }, IN: IN, OUT: OUT, R: R, meets: meets, core: core, arms: arms};
function $t1(u){ try{ $b1(u); }catch(e){ oops("update", e); } }
function $b1(u){ think(u); }
function $t2(n){ try{ $b2(n); }catch(e){ SND[n] = Sounds.none; } }
function $b2(n){ SND[n] = $Vars.tree.loadSound(n); }
function $t3(){ try{ $b3(); }catch(e){ oops("tick", e); } }
function $b3(){ let dt = $Time.delta; if(B.length > 0) shots(dt); limbs(); if(SP.length > 0) spheres(dt); if(GONE.length > 0) GONE = GONE.filter($c19(dt)); for(let id in U) if(U[id].u.dead || !U[id].u.isAdded()) delete U[id]; }
function $t4(u){ try{ return $b4(u); }catch(x){ oops("end", x); } }
function $b4(u){ let s = U[u.id]; if(s === undefined) return; GONE.push({s: s, x: u.x, y: u.y, d: s.w < 0 ? -1 : 1, team: u.team}); ring.at(u.x, u.y, R * 4, VIOLET); ring.at(u.x, u.y, R * 2.6, TEAL); $Effect.shake(18, 60, u.x, u.y); require("deaths").wave(u.x, u.y, 700, 22); say("singularity-launch", u.x, u.y, 0.6, 1.2); }
function $t5(){ try{ $b5(); }catch(e){ oops("shots", e); } }
function $b5(){
    if(B.length > 0){ $Draw.z($Layer.bullet); let c = Core.camera, hw = c.width / 2 + 30, hh = c.height / 2 + 30, solid = 0; B.forEach(q => {
        let b = q.b; if($Math.abs(b.x - c.position.x) > hw || $Math.abs(b.y - c.position.y) > hh || !b.isAdded()) return; let col = side(q.vw == 0 ? 1 : -q.vw), a = b.rotation(); if(!q.in) return;
        $Draw.color(col); $Draw.alpha(0.55); Drawf.tri(b.x, b.y, 11, 34, a + 180); $Draw.alpha(1); if(solid++ > 30){ $Fill.poly(b.x, b.y, 4, 9, a); return; }
        for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++) SM[i][j] = i == j ? 1 : 0; H.turn(SM, 0, 3, q.a); H.turn(SM, 1, 2, q.a * 0.7); H.turn(SM, 0, 1, q.a * 0.4); let F = H.slice(shard, SM, 0, []); if(F.length == 0) return; let h = H.hull(F); $Draw.color(INK); poly(h, b.x, b.y, 17, 1.25, 0, 0); F.forEach($c20(col, b));
    }); }
    SP.forEach($f21);
    GONE.forEach($f22);
    $Draw.reset();
}
function $t6(){ try{ $b6(); }catch(e){ oops("init", e); } }
function $b6(){ let K = require("height"); K.skip(OUT); K.skip(IN); }
function $f7(e){ return (!e.dead && e.hittable()); }
function $f8(b){ return (true); }
function $c9(s, dt){ return q => H.turn(s.M, q[0], q[1], q[2] * s.spin * dt); }
function $c10(u, harm){ return h => h(u, harm); }
function $c11(e){ return (x, y) => { $Fill.poly(e.x + x, e.y + y, 3, 4 * e.fout(), e.id * 9 + x * 9); }; }
function $c12(s){ return a => { let f = H.slice(a, s.M, s.w / R, []); if(f.length > 0){ let h = H.hull(f); if(h.length > 5) s.H.push(h); } }; }
function $c13(s, off, A){ return a => { let f = H.slice(a, s.M, off, []); if(f.length > 0){ let z = 0; f.forEach(q => { z += q.z / f.length; }); A.push([z, f]); } }; }
function $f14(a, b){ return (a[0] - b[0]); }
function $c15(x, y, sh){ return a => { let h = H.hull(a[1]); if(h.length >= 6) poly(h, x, y, R, 1, 0, 0, -sh, -sh * 1.1); }; }
function $c16(x, y, team){ return a => { if(a[0] < 0.35) faces(a[1], x, y, R, armGlow, team); }; }
function $c17(x, y, team){ return a => { if(a[0] >= 0.35) faces(a[1], x, y, R, armGlow, team); }; }
function $c18(s){ return (dt, b) => { let u = s.u, d = u.dst(b), a = u.angleTo(b); s.pin = 12; s.held = $Time.time + 300; if($Math.abs(s.w) > R * 0.5) u.vel.scl($Math.pow(0.9, dt)); if(d > 150){ let k = $Math.min(1, (d - 150) / 90) * 0.12 * dt; u.vel.scl($Math.pow(0.95, dt)); u.vel.add($Angles.trnsx(a, k), $Angles.trnsy(a, k)); } }; }
function $c19(dt){ return g => { g.s.w += 1.9 * dt * g.d; TURN.forEach($c23(g, dt)); return $Math.abs(g.s.w) < R * 2.6; }; }
function $c20(col, b){ return f => { $Draw.color(col, PALE, cl(f.l, 0, 1)); poly(f.p, b.x, b.y, 17, 1, f.x, f.y); }; }
function $f21(q){ let c = side(q.w), r = $Math.sqrt($Math.max(0, q.r * q.r - q.w * q.w)); if(r < 4) return;
        $Draw.z($Layer.flyingUnit + 1); $Draw.color(INK); $Fill.circle(q.x, q.y, r + 3); let D = q.w > 0 ? VDARK : TDARK; for(let i = 0; i < 7; i++){ let k = i / 6; if(k < 0.5) $Draw.color(D, c, k * 2); else $Draw.color(c, PALE, k * 2 - 1); $Fill.circle(q.x - r * 0.3 * k, q.y + r * 0.34 * k, r * (1 - k * 0.82)); }
        $Draw.color(INK); $Draw.alpha(0.55); $Lines.stroke(1.6); for(let i = 1; i < 6; i++){ let a = (i / 6 + $Time.time * 0.002) % 1 * 2 - 1, e = $Math.sqrt(1 - a * a); $Lines.ellipse(q.x, q.y + r * a * 0.92, 1, r * e, r * e * 0.3, 0); } }
function $f22(g){ $Draw.z($Layer.flyingUnit); body(g.s, g.x, g.y, g.team.color); }
function $c23(g, dt){ return q => H.turn(g.s.M, q[0], q[1], q[2] * 4 * dt); }
})();
