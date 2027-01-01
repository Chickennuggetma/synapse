// v18.8: how the Spar hunt (user: "We should also have like a bunch of attacks based on like how real creatures hunt").
//   Every weapon of a Spar is an invisible trigger: it says when and how far. The move behind it is one of real animals', described in sparhunt-data.js (from tools/sparunits.py) and carried out here with the
//   creature's own soft body through sparbody.pose(): jaws that open before they snap, arms that reach round the prey and pull, a tongue, inner jaws, stings, a dive, a charge, a coil.
//   A move takes the same total damage wherever it is spread: over its victims' time in the grip. Damage only on the server, movement and looks everywhere.
const $Math = Math, $Color = Color, $Vars = Vars, $EventType = EventType, $Units = Units, $Mathf = Mathf, $Time = Time, $Effect = Effect, $Draw = Draw, $Angles = Angles, $Fill = Fill, $Lines = Lines, $Fx = Fx, $Sounds = Sounds, $Trigger = Trigger;
(function(){
let vis = require("vis"), kit = require("kit"), spar = require("spar"), war = require("sparwar"), body = require("sparbody"), HUNT = require("sparhunt-data");
const PI = $Math.PI, BLOOD = $Color.valueOf("c0303a"), BONE = $Color.valueOf("f0e4cc"), SKIN = $Color.valueOf("f2b09a"), LEC = $Color.valueOf("ffe08a"), FOAM = $Color.valueOf("e8f4ff"), SILK = $Color.valueOf("f4ead8");
const SPRAY = {boil: {c: "ffb070", d: "c04a2a", st: "burning"}, venom: {c: "ff9ab0", d: "a02848", st: "synapse-wither"}, acid: {c: "ffd070", d: "b0502a", st: "corroded"}, glue: {c: "ffe0b0", d: "b87850", st: "synapse-slimed"}, blood: {c: "ff5a50", d: "8a1420", st: "synapse-bleeding"}};
let ST = {}, active = [], drops = [], nets = [], jets = [], swallowed = 0, moves = {}, v1 = new Vec2(), combat = null, QUILL = null;
let status = n => ST[n] === undefined ? (ST[n] = $Vars.content.statusEffect(n)) : ST[n], cl = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t);
let alive = t => t != null && t.isValid() && !t.dead, isU = t => t instanceof Unit, size = t => isU(t) ? t.hitSize : t.block.size * 8, server = () => !$Vars.net.client();

Events.on($EventType.ContentInitEvent, () => { $t1(); });
Events.on($EventType.ClientLoadEvent, () => { combat = require("spar_combat"); });
Events.on($EventType.WorldLoadEvent, () => { active = []; drops = []; nets = []; jets = []; });
let errs = 0; function err(e){ if(errs++ < 5) Log.err("[Synapse] spar hunt: " + e + " " + (e.stack || "")); }

// ---------------------------------------------------------------- hurting and finding
function feed(max, u){ let c = spar.of(u.team); if(c != null) $t2(c, max, u); }
/** deep: teeth already in the flesh go past the armour */
function hurt(t, dmg, u, deep, st, dur){
    if(!server() || !alive(t) || war.isProtected(t)) return; let max = t.maxHealth + (isU(t) ? $Math.max(0, t.shield) : 0); dmg *= 0.95;
    if(isU(t)){ if(deep) t.damagePierce(dmg); else t.damage(dmg); let s = status("synapse-wither"); if(s != null) t.apply(s, 90); if(st != null && (s = status(st)) != null) t.apply(s, dur || 120); } else t.damage(u.team, dmg);
    if(t.dead || t.health <= 0) feed(max, u);
}
let okU = (u, m) => boolf($c7(u, m));
function find(u, m, x, y, r){ return $Units.closestTarget(u.team, x, y, r, okU(u, m), boolf($f8)); }
/** up to n different ones in reach, the nearest first */
function many(u, m, n){ let L = [], R = m.r + u.hitSize * 0.35; $Units.nearbyEnemies(u.team, u.x, u.y, R + 60, cons(e => { if(okU(u, m).get(e) && e.within(u, R + e.hitSize / 2)) L.push([e.dst2(u), e]); })); L.sort($f9); L = L.slice(0, n).map($f10); if(L.length == 0){ let t = find(u, m, u.x, u.y, R); if(t != null) L.push(t); } return L; }
let near = (u, t, r) => t != null && u.within(t.x, t.y, r + size(t) / 2);
let mouth = u => { let q = body.of(u); return body.point(u, 0, -q.d.h * 0.46) || [u.x, u.y, u.rotation]; };
function sound(n, u, p, v){ if(!$Vars.headless) kit.sound(n).at(u.x, u.y, p * $Mathf.random(0.92, 1.08), v); }
let deepP = u => cl(1.5 - u.hitSize / 150, 0.45, 1.4), loud = u => cl(0.25 + u.hitSize / 140, 0.25, 1.3);
/** the victim is drawn to a point; heavy ones hardly move */
function pull(u, t, x, y, f){ if(!isU(t) || !server() && !t.isLocal()) return; let w = cl(u.hitSize * u.hitSize / (t.hitSize * t.hitSize) * 0.6, 0, 1), dx = x - t.x, dy = y - t.y, l = $Math.sqrt(dx * dx + dy * dy); if(l < 2) return; v1.set(dx, dy).setLength($Math.min(l * 0.12, f * w)); t.vel.lerp(v1, $Math.min(1, 0.25 * w * $Time.delta)); }
/** hardly able to move while held */
function pin(u, t){ if(isU(t) && t.hitSize < u.hitSize * 1.3) t.vel.scl($Math.pow(0.7, $Time.delta)); }
/** small prey goes down whole */
function swallow(u, t){ if(!isU(t) || !server() || war.isProtected(t) || t.hitSize > u.hitSize * 0.3 || t.health > u.maxHealth * 0.06) return false; let max = t.maxHealth + $Math.max(0, t.shield); t.kill(); feed(max, u); u.heal($Math.min(max * 0.3, u.maxHealth * 0.02)); swallowed++; return true; }

// ---------------------------------------------------------------- what one sees
const GORE = new $Effect(34, cons(e => { let r = e.data; $Draw.color(BLOOD, e.fout()); $Angles.randLenVectors(e.id, 9, r * (0.3 + e.finpow() * 1.1), e.rotation, 75, new Floatc2({get: $c11(e, r)})); $Draw.reset(); }));
/** two rows of teeth that close on the prey */
const TEETH = new $Effect(20, cons(e => {
    let r = e.data, f = cl(e.fin() / 0.28, 0, 1), gap = (1 - f * f) * r * 0.8, a = e.rotation, n = 6; $Draw.color(BONE, cl((1 - e.fin()) * 2.2, 0, 1));
    for(let sd = -1; sd <= 1; sd += 2) for(let i = 0; i < n; i++){ let q = (i - (n - 1) / 2) / n, px = q * r * 1.5, len = r * (0.5 - $Math.abs(q) * 0.5), by = sd * (gap + len * 0.75 - q * q * r * 0.8), hw = r * 0.115, tip = by - sd * len, x = e.x, y = e.y, c = $Mathf.cosDeg(a), s = $Mathf.sinDeg(a), P = $c12(x, c, s, y), A = P(px - hw, by), B = P(px + hw, by), T = P(px, tip); $Fill.tri(A[0], A[1], B[0], B[1], T[0], T[1]); }
    $Draw.reset(); }));
/** claw marks: tapered, curved */
const RAKE = new $Effect(22, cons(e => { let r = e.data, a = e.rotation, f = cl(e.fin() * 3.5, 0, 1); for(let k = -1; k <= 1; k++){ $Draw.color(BONE, BLOOD, e.fin()); let px = 0, py = 0, pw = 0; for(let i = 0; i <= 8; i++){ let t = i / 8 * f, l = (t - 0.5) * r * 2, w = k * r * 0.34 + (t - 0.5) * (t - 0.5) * r * 0.7, x = e.x + $Angles.trnsx(a + 90, l, w), y = e.y + $Angles.trnsy(a + 90, l, w), sw = $Math.sin(i / 8 * PI) * r * 0.1 * e.fout(); if(i > 0){ $Lines.stroke(sw + pw + 0.01); $Lines.line(px, py, x, y); } px = x; py = y; pw = sw; } } $Draw.reset(); }));
const RIPPLE = new $Effect(40, cons(e => { let d = e.data; for(let i = 0; i < 4; i++){ let f = e.fin() * 1.25 - i * 0.09; if(f <= 0 || f > 1) continue; $Lines.stroke(d.w * (1 - f), d.c); $Draw.alpha((1 - f) * 0.8); $Lines.arc(e.x, e.y, d.r * f, d.a / 360, e.rotation - d.a / 2); } $Draw.reset(); }));
const POP = new $Effect(26, cons(e => { let r = e.data; $Draw.color($Color.white, FOAM, e.fin()); $Draw.alpha(e.fout()); $Fill.circle(e.x, e.y, r * 0.5 * e.fout() * (1 + e.fin())); $Lines.stroke(r * 0.12 * e.fout()); $Lines.circle(e.x, e.y, r * e.finpow()); $Angles.randLenVectors(e.id, 10, r * e.finpow() * 1.2, new Floatc2({get: $c13(e, r)})); $Draw.reset(); }));
function teeth(u, t, k){ let r = cl($Math.min(u.hitSize * 0.36, size(t) * 0.8 + 6), 3, 70) * (k || 1), a = u.angleTo(t), d = $Math.max(0, size(t) * 0.25), x = t.x - $Angles.trnsx(a, d), y = t.y - $Angles.trnsy(a, d); if(u.hitSize > 14) TEETH.at(x, y, a, r); GORE.at(x, y, a + 180, r); }

// ---------------------------------------------------------------- the moves. start: may say no; tick(a, dt, f = 0..1 of it done); all of them give back what they used in end()
let mk = {};
function begin(u, m){
    let s = body.pose(u); if(s == null) return; s.mv = s.mv || {}; if(s.mv[m.k]) return; let K = mk[m.k]; if(K == null || K.move && s.moving) return;
    let a = {u: u, s: s, m: m, t: 0, len: K.len, hit: false, n: 0, T: null, K: K, tk: 0}; if(K.hold) a.len = K.len + (m.hold || 0);
    a.T = K.free ? null : find(u, m, u.x, u.y, m.r + u.hitSize * 0.35); if(!K.free && a.T == null) return; if(K.start != null && K.start(a) === false) return;
    if(combat != null) combat.reveal(u); s.mv[m.k] = true; if(K.move) s.moving = true; moves[m.k] = (moves[m.k] || 0) + 1; active.push(a);
}
function finish(a){ let s = a.s; delete s.mv[a.m.k]; if(a.K.move) s.moving = false; if(a.K.end != null) a.K.end(a); if(a.G != null) a.G.forEach($c14(s)); if(a.K.jaw) s.jawTo = 0; }
/** damage in small helpings while something is held: every eighth of the time */
function drip(a, dt, len, f){ a.tk += dt; let ev = $Math.max(6, len / 8), n = 0; while(a.tk >= ev){ a.tk -= ev; n++; } if(n > 0) f(n * ev / len); }
let parts = u => body.of(u).d.parts;
/** the arms that can grip: ids as in sparbody (index * 2 + side) */
function grips(u, key){ let L = []; parts(u).forEach($c15(key, L)); return L; }
function grip(a, ids, T, rad){ a.G = onSide(a, ids, T).map($c16(a, rad)); }
function holdOn(a, k){ a.G.forEach($c17(a, k)); }
/** only the arms on the side of the prey, and only as far as they can stretch */
function onSide(a, ids, T){ let u = a.u, P = parts(u), k = body.scale(u), L = [], best = null, bd = 1e9; ids.forEach((id, i) => { let p = P[id >> 1], c = body.point(u, p.x * (id % 2 ? -1 : 1), p.y); let t = null, td = 1e9; T.forEach((t0, j) => { let d = $Mathf.dst(c[0], c[1], t0.x, t0.y) - size(t0) / 2, off = $Mathf.dst(c[0], c[1], u.x, u.y) < 4 ? 0 : $Angles.angleDist($Angles.angle(u.x, u.y, c[0], c[1]), $Angles.angle(c[0], c[1], t0.x, t0.y)); if(d < bd){ bd = d; best = [id, t0]; } d += off + (j == i % T.length ? 0 : 20); if((off < 100 || a.m.far) && d < td && $Mathf.dst(c[0], c[1], t0.x, t0.y) < p.h * k * (a.m.far ? 1.9 : 1.35) + size(t0) / 2){ td = d; t = t0; } }); if(t != null) L.push([id, t]); }); return L.length > 0 ? L : best == null ? [] : [best]; }
let who = a => { let L = []; a.G.forEach($c18(L)); return L; };

// open, wait a heartbeat, snap. Small prey is swallowed, and one can see it go down
mk.bite = {len: 24, jaw: 1, tick(a, dt, f){ let u = a.u, s = a.s; if(a.t < 9) s.jawTo = 1; else if(!a.hit){ a.hit = true; s.jawTo = -0.2; let t = a.T; if(!alive(t) || !near(u, t, a.m.r + u.hitSize * 0.6)) return; u.vel.add(v1.trns(u.angleTo(t), $Math.min(2.2, 0.4 + 25 / u.hitSize))); teeth(u, t); sound("spar-bite", t, deepP(u), loud(u)); if(swallow(u, t)) s.gulp = 0; else hurt(t, a.m.dmg, u, false, "synapse-bleeding", 120); } }};
// it settles on the prey and drinks; a tick swells until it bursts
mk.latch = {len: 8, hold: 1, move: 1, tick(a, dt, f){ let u = a.u, t = a.T, s = a.s; if(!alive(t)){ a.t = a.len; return; } if(a.o == null) a.o = [$Mathf.range(0.3) * size(t), $Mathf.range(0.3) * size(t)];
    let x = t.x + a.o[0], y = t.y + a.o[1], d = $Mathf.dst(u.x, u.y, x, y); v1.set(x - u.x, y - u.y).limit(isU(t) ? $Math.max(3.5, t.vel.len() * 1.3) : 3.5); u.vel.lerp(v1, $Math.min(1, 0.35 * dt)); u.rotation = $Angles.moveToward(u.rotation, u.angleTo(t), 9 * dt); s.jawTo = 0.6; if(d > size(t) / 2 + 10) return; s.swellTo = 0.7 * f; drip(a, dt, a.m.hold, $c19(t, a, u, x, y)); },
    end(a){ let u = a.u; a.s.swellTo = 0; a.s.jawTo = 0; if(a.m.burst && alive(a.T) && !u.dead && u.within(a.T, size(a.T) / 2 + 12)){ GORE.at(u.x, u.y, 0, 14); GORE.at(u.x, u.y, 180, 14); sound("spar-death", u, 1.3, 0.5); if(server()){ Damage.damage(u.team, u.x, u.y, 26, a.m.dmg * 0.5 * 0.95, true, true, true); u.kill(); } } }};
/** arms strike one after the other, out and back */
function armPart(u){ return parts(u).findIndex($f20); }
function strikes(n, one, mark){ return {len: 13 * n + 12, tick(a, dt, f){ let u = a.u, s = a.s, t = a.T, has = armPart(u) >= 0; for(let i = 0; i < n; i++){ let q = a.t - i * 13, sd = one ? (a.n0 + i) % 2 : i % 2; if(q < 0 || q > 25) continue; let k = q < 9 ? -0.25 * ease(q / 9) : q < 13 ? ease((q - 9) / 4) * 1.05 : 1.05 * (1 - ease((q - 13) / 12)); if(alive(t)){ let g = u.angleTo(t), e = size(t) * 0.3; s.arm[sd] = [t.x - $Angles.trnsx(g, e, (sd ? 1 : -1) * e), t.y - $Angles.trnsy(g, e, (sd ? 1 : -1) * e)]; } s.armK[sd] = k;
    if(q >= 11 && a.n <= i){ a.n = i + 1; if(!alive(t) || !near(u, t, a.m.r + u.hitSize * 0.6)){ a.T = t = find(u, a.m, u.x, u.y, a.m.r + u.hitSize * 0.35); if(t == null) return; } u.vel.add(v1.trns(u.angleTo(t), $Math.min(1.4, 20 / u.hitSize))); mark(u, t); hurt(t, a.m.dmg / n, u, false, "synapse-bleeding", 150); sound("spar-bite", t, deepP(u) * 1.15, loud(u) * 0.8); } } }, start(a){ a.n0 = a.s.last = ((a.s.last || 0) + 1) % 2; }, end(a){ a.s.armK[0] = a.s.armK[1] = 0; }}; }
mk.claw = strikes(1, true, (u, t) => { RAKE.at(t.x, t.y, u.angleTo(t), cl(u.hitSize * 0.35, 5, 60)); GORE.at(t.x, t.y, u.angleTo(t), cl(u.hitSize * 0.25, 3, 40)); });
mk.scythe = strikes(2, false, (u, t) => { RAKE.at(t.x, t.y, u.angleTo(t) + 25, cl(u.hitSize * 0.55, 8, 70)); GORE.at(t.x, t.y, u.angleTo(t), cl(u.hitSize * 0.35, 4, 46)); $Effect.shake(1.5, 4, t.x, t.y); });
// a leap, then the prey lies under the claws
function leap(a, sp){ let u = a.u, t = a.T; if(alive(t) && !a.hit){ let d = u.dst(t); v1.set(t.x - u.x, t.y - u.y).setLength($Math.min(sp, $Math.max(2, d * 0.2))); u.vel.set(v1); u.rotation = $Angles.moveToward(u.rotation, v1.angle(), 12 * $Time.delta); return d < size(t) / 2 + u.hitSize * 0.55 + 4; } return false; }
mk.pounce = {len: 46, hold: 1, move: 1, jaw: 1, start(a){ return a.u.dst(a.T) > a.u.hitSize * 0.8 + size(a.T) / 2; }, tick(a, dt, f){ let u = a.u, t = a.T, s = a.s; if(!alive(t)){ a.t = a.len; return; } if(!a.hit){ s.jawTo = 1; s.lift = cl(a.t / 8, 0, 1); if(leap(a, 5 + u.hitSize * 0.03)){ a.hit = true; a.t = a.len - (a.m.hold || 1); $Fx.landShock.at(u.x, u.y); $Effect.shake(cl(u.hitSize / 14, 1, 8), 9, u.x, u.y); teeth(u, t, 1.2); sound("spar-growl", t, deepP(u), loud(u)); hurt(t, a.m.dmg * 0.4, u, false, "synapse-bleeding", 200); }else if(a.t > 44) a.t = a.len; return; }
    s.lift *= 0.8; pin(u, t); u.vel.lerp(v1.set(t.x - u.x, t.y - u.y).limit(2), 0.2); let i = $Math.floor(a.t / 7) % 2; s.arm[i] = [t.x, t.y]; s.armK[i] = $Math.abs($Math.sin(a.t / 7 * PI)); s.armK[1 - i] *= 0.7; s.jawTo = $Math.sin(a.t * 0.5) > 0 ? 0.8 : 0; drip(a, dt, a.m.hold, $c21(t, a, u)); }, end(a){ a.s.lift = 0; a.s.armK[0] = a.s.armK[1] = 0; }};
// a falcon: up, wings folded, down on it, and on past it
mk.stoop = {len: 70, move: 1, start(a){ return a.u.dst(a.T) > a.u.hitSize; }, tick(a, dt, f){ let u = a.u, t = a.T, s = a.s; if(a.t < 14){ s.lift = ease(a.t / 14); u.vel.scl($Math.pow(0.9, dt)); if(alive(t)) u.rotation = $Angles.moveToward(u.rotation, u.angleTo(t), 7 * dt); return; } if(!a.hit){ if(!alive(t)){ a.t = $Math.max(a.t, a.len); return; } let d = u.dst(t), sp = $Math.min(6 + u.hitSize * 0.02, 2 + (a.t - 14) * 0.5); v1.set(t.x - u.x, t.y - u.y).setLength(sp); u.vel.set(v1); u.rotation = v1.angle(); s.arm[0] = s.arm[1] = [t.x, t.y]; s.armK[0] = s.armK[1] = cl(1 - d / 70, 0, 1); if(d < size(t) / 2 + u.hitSize * 0.45){ a.hit = true; a.t = 48; hurt(t, a.m.dmg, u, false, "synapse-bleeding", 200); RAKE.at(t.x, t.y, u.rotation, cl(u.hitSize * 0.45, 6, 60)); GORE.at(t.x, t.y, u.rotation, cl(u.hitSize * 0.4, 5, 50)); if(isU(t)) t.impulse(v1.trns(u.rotation, t.mass() * cl(u.hitSize / t.hitSize, 0, 1.6))); sound("spar-bite", t, deepP(u), loud(u)); $Effect.shake(cl(u.hitSize / 20, 1, 6), 7, t.x, t.y); } } else { s.lift *= $Math.pow(0.88, dt); s.armK[0] *= 0.85; s.armK[1] *= 0.85; } }, end(a){ a.s.lift = 0; a.s.armK[0] = a.s.armK[1] = 0; }};
// head down, straight on, and the prey flies
mk.ram = {len: 80, move: 1, start(a){ return a.u.dst(a.T) > a.u.hitSize; }, tick(a, dt, f){ let u = a.u, t = a.T; if(a.hit){ return; } if(!alive(t)){ a.t = a.len; return; } if(a.t < 18){ u.vel.set(v1.trns(u.angleTo(t) + 180, 0.35)); u.rotation = $Angles.moveToward(u.rotation, u.angleTo(t), 5 * dt); if($Mathf.chanceDelta(0.3)) $Fx.unitLandSmall.at(u.x, u.y); return; } u.rotation = $Angles.moveToward(u.rotation, u.angleTo(t), 1.6 * dt); u.vel.set(v1.trns(u.rotation, $Math.min(5, (a.t - 18) * 0.35))); if(u.within(t.x, t.y, size(t) / 2 + u.hitSize * 0.6)){ a.hit = true; a.t = a.len - 10; hurt(t, a.m.dmg, u, false, "synapse-concussed", 90); if(isU(t)) t.impulse(v1.trns(u.rotation, t.mass() * cl(u.hitSize / t.hitSize * 5, 0.5, 6))); u.vel.scl(-0.2); $Fx.landShock.at(t.x, t.y); $Effect.shake(4, 8, t.x, t.y); sound("spar-slam", t, 1.1, 0.8); } }};
// a long beak or feeding arms: what it drinks heals the ones around it
mk.drink = {len: 24, hold: 1, start(a){ let ids = grips(a.u, "grab"); if(ids.length == 0) return false; grip(a, ids, many(a.u, a.m, ids.length), false); }, tick(a, dt, f){ let u = a.u, L; holdOn(a, a.t < 6 ? 0 : 1); if(a.t < 16) return; L = who(a); if(L.length == 0){ a.t = a.len; return; } a.s.swellTo = 0.25; drip(a, dt, a.m.hold, q => { let d = a.m.dmg * q / L.length; L.forEach($c22(d, u)); a.s.gulp = 0; if(server()) $Units.nearby(u.team, u.x, u.y, 110, cons($c23(a, q))); }); }, end(a){ a.s.swellTo = 0; }};
// arms round the prey, squeeze, pull
mk.grab = {len: 26, hold: 1, start(a){ let ids = grips(a.u, "grab"); if(ids.length == 0) return false; grip(a, ids, many(a.u, a.m, $Math.max(1, $Math.ceil(ids.length / 2))), true); sound("spar-seize", a.u, deepP(a.u), loud(a.u)); }, tick(a, dt, f){ let u = a.u, L = who(a); holdOn(a, a.t < 4 ? 0 : 1); if(a.t < 14) return; if(L.length == 0){ a.t = a.len; return; } let c = mouth(u), R = u.hitSize * 0.3; L.forEach($c24(u, R, c)); drip(a, dt, a.m.hold, $c25(a, L, u, R)); }};
// every head strikes at a prey of its own and squeezes
mk.necks = {len: 26, hold: 1, start(a){ let ids = grips(a.u, "grab"); if(ids.length == 0) return false; grip(a, ids, many(a.u, a.m, ids.length), false); }, tick(a, dt, f){ let u = a.u; holdOn(a, a.t < 8 ? 0 : 1); if(a.t < 14) return; let L = a.G.filter($f26); if(L.length == 0){ a.t = a.len; return; } if(!a.hit){ a.hit = true; L.forEach($c27(u, a, L)); sound("spar-bite", u, deepP(u), loud(u)); } L.forEach($c28(u)); drip(a, dt, a.m.hold, $c29(L, a, u)); }};
// a frog's tongue: out in a blink, stuck, back with the prey on it
mk.tongue = {len: 44, jaw: 1, start(a){ grip(a, grips(a.u, "grab").slice(0, 1), [a.T], false); }, tick(a, dt, f){ let u = a.u, t = a.T, s = a.s, h = s.reach[a.G[0].id]; s.jawTo = a.t < 36 ? 1 : 0; if(!alive(t) || h == null){ a.t = a.len; return; } if(a.t > 5 && a.t < 34) holdOn(a, 1); if(a.t > 11 && !a.hit){ a.hit = true; hurt(t, a.m.dmg, u, false, "synapse-slimed", 120); sound("spar-seize", t, 1.2, loud(u)); GORE.at(t.x, t.y, u.angleTo(t) + 180, 8); } if(a.t > 12){ let c = mouth(u); if(isU(t)) pull(u, t, c[0], c[1], 7); if(!isU(t) || t.hitSize > u.hitSize) u.vel.lerp(v1.trns(u.angleTo(t), 2.4), 0.12); if(near(u, t, u.hitSize * 0.5) && !a.ate){ a.ate = true; if(swallow(u, t)) s.gulp = 0; a.t = $Math.max(a.t, 34); } } }};
// a goblin shark: the jaws leave the head
mk.inner = {len: 32, jaw: 1, start(a){ grip(a, grips(a.u, "grab").slice(0, 1), [a.T], false); }, tick(a, dt, f){ let u = a.u, t = a.T; a.s.jawTo = a.t < 24 ? 1 : 0; if(a.t > 7 && a.t < 24) holdOn(a, 1.02); if(a.t > 15 && !a.hit){ a.hit = true; if(!alive(t)) return; teeth(u, t, 0.8); sound("spar-bite", t, deepP(u) * 1.2, loud(u)); if(swallow(u, t)) a.s.gulp = 0; else hurt(t, a.m.dmg, u, true, "synapse-impaled", 100); } if(a.t > 15 && a.t < 24 && alive(t)){ let c = mouth(u); pull(u, t, c[0], c[1], 3); } }};
// the sting: out of the arch, in, back
mk.sting = {len: 34, start(a){ let ids = grips(a.u, "sting"); if(ids.length > 0) grip(a, ids, [a.T], false); }, tick(a, dt, f){ let u = a.u, t = a.T; if(a.G == null) a.s.lift = a.t < 14 ? a.t / 14 : $Math.max(0, a.s.lift - 0.1 * dt); else if(a.t > 5 && a.t < 22) holdOn(a, 1); if(a.G == null && a.t < 14 && alive(t)) u.vel.lerp(v1.trns(u.angleTo(t), $Math.max(1.5, u.type.speed * 1.4)), 0.2); if(a.t > 13 && !a.hit){ a.hit = true; if(!alive(t) || !near(u, t, a.m.r + u.hitSize * 0.6)) return; hurt(t, a.m.dmg, u, true, "synapse-impaled", 60); if(isU(t) && server()){ let s = status("synapse-webbed"); if(s != null && t.hitSize < u.hitSize) t.apply(s, 60); } GORE.at(t.x, t.y, u.angleTo(t), cl(u.hitSize * 0.25, 3, 40)); POPV.at(t.x, t.y, 0, cl(u.hitSize * 0.25, 4, 40)); sound("spar-bite", t, deepP(u) * 1.3, loud(u) * 0.8); } }, end(a){ a.s.lift = 0; }};
const POPV = new $Effect(30, cons(e => { $Draw.color($Color.valueOf("ffb060"), BLOOD, e.fin()); $Angles.randLenVectors(e.id, 7, e.data * e.finpow(), new Floatc2({get: $c30(e)})); $Draw.reset(); }));
// liquids: a stream of drops, each of them seen; the harm is done along the cone
function stream(from){ return {len: 40, jaw: 1, start(a){ a.c = SPRAY[a.m.col || "blood"]; if(a.c.C == null){ a.c.C = $Color.valueOf(a.c.c); a.c.D = $Color.valueOf(a.c.d); } }, tick(a, dt, f){ let u = a.u, t = a.T, m = a.m, s = a.s; s.jawTo = a.t < 34 ? 0.9 : 0; if(alive(t)){ a.ax = t.x; a.ay = t.y; } if(a.t < 9 || a.t > 33) return; let P = from(u), big = cl(u.hitSize * 0.05, 1.1, 9), cone = m.cone || 5, an = $Angles.angle(P[0][0], P[0][1], a.ax, a.ay); if(!a.hit){ a.hit = true; sound(u.hitSize > 60 ? "spar-turret-spit-big" : "spar-turret-spit", u, deepP(u), loud(u) * 0.8); }
    let reach = $Math.min(m.r + u.hitSize * 0.35, $Mathf.dst(P[0][0], P[0][1], a.ax, a.ay) + 20); a.em = (a.em || 0) + dt * ($Vars.headless ? 0 : 2.2); while(a.em >= 1){ a.em--; if(drops.length > 900) break; let p = P[$Math.floor($Math.random() * P.length)], g = $Angles.angle(p[0], p[1], a.ax, a.ay) + $Mathf.range(cone), l = reach * $Mathf.random(0.75, 1.1), T = 16 + l / 22; drops.push({x: p[0], y: p[1], c: $Mathf.cosDeg(g), s: $Mathf.sinDeg(g), l: l, t: 0, T: T, r: big * $Mathf.random(0.6, 1.3), a: a.c}); }
    drip(a, dt, 24, $c31(t, m, u, reach, P, an, cone, a)); }}; }
mk.spray = stream(u => [mouth(u)]);
mk.squirt = stream(u => { let E = eyesOf(u); return E.length > 1 ? [E[0], E[1]] : [mouth(u)]; });
let ANAT = require("spar_anatomy"); function eyesOf(u){ let a = ANAT["spar-" + body.of(u).n]; return a == null ? [] : a.eyes.map($c32(u)); }
// silk: a net that opens in the air and closes round the prey
mk.web = {len: 24, start(a){ let u = a.u, t = a.T, c = mouth(u); nets.push({x0: c[0], y0: c[1], t: 0, T: 10 + u.dst(t) / 7, tg: t, r: cl(size(t) * 0.75 + 4, 9, 60), u: u, m: a.m, x: c[0], y: c[1], on: 0, sp: $Math.random() * 360}); sound("spar-turret-spit", u, 1.5, 0.4); }, tick(a, dt){ a.s.jawTo = a.t < 12 ? 0.8 : 0; }};
// quills: a fan of them
mk.quill = {len: 20, start(a){ quills(a.u, a.u.angleTo(a.T), 7, 46, a.m.dmg / 2.6); a.s.swellTo = 0.4; sound("spar-turret-spit", a.u, 1.3, 0.5); }, tick(a){ if(a.t > 6) a.s.swellTo = 0; }};
function quills(u, ang, n, arc, dmg){ if(!server()) return; for(let i = 0; i < n; i++){ let g = ang + (n > 1 ? (i / (n - 1) - 0.5) * arc : 0) + $Mathf.range(2); QUILL.create(u, u.team, u.x + $Angles.trnsx(g, u.hitSize * 0.4), u.y + $Angles.trnsy(g, u.hitSize * 0.4), g, dmg, $Mathf.random(0.95, 1.1), 1, null); } }
// electric eel: a twitch, a twitch, then all of it
mk.shock = {len: 46, tick(a, dt){ let u = a.u, m = a.m; a.s.glow = 1; let zap = $c33(u, m); if(a.n == 0 && a.t > 3){ a.n = 1; zap(1, 0.1); } if(a.n == 1 && a.t > 11){ a.n = 2; zap(1, 0.1); } if(a.n == 2 && a.t > 24){ a.n = 3; zap(u.hitSize > 80 ? 7 : 3, 0.8); } }};
// pistol shrimp: the claw snaps, a bubble, a flash, and the shock of it hits far away
mk.snap = {len: 40, tick(a, dt){ let u = a.u, s = a.s, t = a.T, m = a.m; if(alive(t)){ a.ax = t.x; a.ay = t.y; } s.arm[0] = [a.ax, a.ay]; s.armK[0] = a.t < 24 ? 0.5 * ease(a.t / 24) : 0.7 * (1 - (a.t - 24) / 16); s.grip = a.t < 24 ? a.t / 24 : -1; if(a.t > 24 && !a.hit){ a.hit = true; let c = body.point(u, 22, -body.of(u).d.h * 0.62), g = $Angles.angle(c[0], c[1], a.ax, a.ay), l = $Math.min(m.r + u.hitSize * 0.3, $Mathf.dst(c[0], c[1], a.ax, a.ay) + 30); POP.at(c[0], c[1], 0, u.hitSize * 0.4); RIPPLE.at(c[0], c[1], g, {r: l, a: 24, w: u.hitSize * 0.09, c: FOAM}); jets.push({k: "jet", x: c[0], y: c[1], a: g, l: l, t: 0, T: 18, w: u.hitSize * 0.13}); $Effect.shake(5, 8, u.x, u.y); if(!$Vars.headless) $Sounds.shockBullet.at(u.x, u.y, 0.6, 1.1); u.impulse(v1.trns(g + 180, u.mass() * 0.8));
    if(alive(t)) hurt(t, m.dmg, u, true, "synapse-concussed", 90); $Units.nearbyEnemies(u.team, u.x, u.y, l + 40, cons($c34(t, u, m, c, l, g))); } }, end(a){ a.s.armK[0] = 0; a.s.grip = 0; }};
// sperm whale: a click that one feels in the bones
mk.click = {len: 26, tick(a, dt){ let u = a.u, m = a.m; if(a.t < 12 || a.hit) return; a.hit = true; let c = mouth(u), g = alive(a.T) ? $Angles.angle(c[0], c[1], a.T.x, a.T.y) : u.rotation; RIPPLE.at(c[0], c[1], g, {r: m.r + 60, a: 70, w: u.hitSize * 0.07, c: SKIN}); if(!$Vars.headless) $Sounds.shockBullet.at(u.x, u.y, 0.35, 1.2); $Units.nearbyEnemies(u.team, c[0], c[1], m.r + 60, cons($c35(u, m, c, g, a))); if(a.T != null && !isU(a.T)) hurt(a.T, m.dmg, u, true); }};
// the mouth opens, and everything goes with the water
mk.gulp = {len: 100, jaw: 1, start(a){ sound("spar-roar", a.u, 1, loud(a.u)); }, tick(a, dt, f){ let u = a.u, m = a.m, s = a.s, c = mouth(u), R = m.r + u.hitSize * 0.35; if(a.t < 82) s.jawTo = 1; else if(!a.hit){ a.hit = true; s.jawTo = -0.2; let best = a.T, n = 0; $Units.nearbyEnemies(u.team, c[0], c[1], u.hitSize * 0.8, cons(e => { if(okU(u, m).get(e) && e.within(c[0], c[1], u.hitSize * 0.34 + e.hitSize / 2)){ if(swallow(u, e)) n++; else hurt(e, m.dmg * 0.7 * (e == best ? 1 : 0.5), u, true, "synapse-crushed", 90); teeth(u, e, 1.2); } })); if(best != null && !isU(best) && near(u, best, u.hitSize * 0.75)){ hurt(best, m.dmg * 0.7, u, true); teeth(u, best, 1.3); } s.gulp = 0; sound("spar-bite", u, 0.5, 1.4); $Effect.shake(6, 10, c[0], c[1]); return; } if(a.t < 10 || a.t > 82) return;
    let P = []; $Units.nearbyEnemies(u.team, c[0], c[1], R, cons($c36(u, m, c, R, P))); P.forEach($c37(u, c)); if(P.length > 0) drip(a, dt, 72, $c38(P, m, u));
    if(!$Vars.headless){ a.em = (a.em || 0) + dt * 0.7; while(a.em >= 1){ a.em--; let g = u.rotation + $Mathf.range(48), d = R * $Mathf.random(0.5, 1); jets.push({k: "suck", x: c[0] + $Mathf.cosDeg(g) * d, y: c[1] + $Mathf.sinDeg(g) * d, bx: $Mathf.range(d * 0.2), u: u, t: 0, T: 26, w: cl(u.hitSize * 0.02, 1, 5)}); } } }};
// crocodile and mosasaur: hold on and roll until it comes apart; the turtle shakes its prey
mk.roll = {len: 26, hold: 1, jaw: 1, move: 1, start(a){ return near(a.u, a.T, a.m.r + a.u.hitSize * 0.35); }, tick(a, dt, f){ let u = a.u, t = a.T, s = a.s; if(!alive(t)){ a.t = a.len; return; } let q = cl((a.t - 14) / a.m.hold, 0, 1), turtle = u.type.hitSize > 240 && u.type.allowLegStep; if(a.t < 12){ s.jawTo = 1; if(!near(u, t, a.m.r * 0.8)) u.vel.lerp(v1.trns(u.angleTo(t), 3), 0.2); return; } s.jawTo = 0.12; if(!a.hit){ a.hit = true; teeth(u, t, 1.3); sound("spar-bite", t, 0.6, 1.2); sound("spar-growl", u, 0.6, 1); if(swallow(u, t)){ s.gulp = 0; a.t = a.len; return; } } let w = $Math.sin(q * PI); if(turtle) s.twist = $Math.sin(a.t * 0.42) * 11 * w; else { s.roll = q * PI * 6 * (q < 1 ? 1 : 0); s.twist = $Math.sin(a.t * 0.2) * 13 * w; } let c = mouth(u); pin(u, t); pull(u, t, c[0], c[1], 4); drip(a, dt, a.m.hold, $c39(t, a, u)); }, end(a){ a.s.twist = 0; a.s.roll = 0; }};
// the tail goes round
mk.swipe = {len: 44, tick(a, dt, f){ let u = a.u, s = a.s, m = a.m; if(s.mv.roll) return; s.twist = f < 0.3 ? -9 * ease(f / 0.3) : f < 0.6 ? -9 + 30 * ease((f - 0.3) / 0.3) : 21 * (1 - ease((f - 0.6) / 0.4)); if(f > 0.45 && !a.hit){ a.hit = true; let R = m.r + u.hitSize * 0.35; RIPPLE.at(u.x, u.y, 0, {r: R, a: 360, w: 9, c: SKIN}); $Effect.shake(5, 9, u.x, u.y); sound("spar-slam", u, 0.6, 1); let L = []; $Units.nearbyEnemies(u.team, u.x, u.y, R + 60, cons($c40(u, m, R, L))); if(a.T != null && !isU(a.T)) L.push(a.T); L.forEach($c41(m, L, u)); } }, end(a){ a.s.twist = 0; }};
// a centipede lays itself round its prey
mk.coil = {len: 40, hold: 1, jaw: 1, move: 1, start(a){ return near(a.u, a.T, a.m.r + a.u.hitSize * 0.35); }, tick(a, dt, f){ let u = a.u, t = a.T, s = a.s; if(!alive(t)){ a.t = a.len; return; } let k = a.t < 26 ? ease(a.t / 26) : a.t > a.len - 14 ? ease((a.len - a.t) / 14) : 1; s.coil = k; if(s.N > 3){ let x = 0, y = 0, n = s.N + 1; for(let i = 0; i < n; i++){ x += s.X[i]; y += s.Y[i]; } x /= n; y /= n; u.vel.set(v1.set(t.x - x, t.y - y).scl(0.09 * k).limit(3.2)); u.rotation += 1.1 * k * dt; } pin(u, t); if(a.t < 24) return; s.jawTo = $Math.sin(a.t * 0.35) > 0 ? 0.9 : 0; drip(a, dt, a.m.hold, $c42(t, a, u)); }, end(a){ a.s.coil = 0; }};

// ---------------------------------------------------------------- every tick
Events.run($Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return; let dt = $Time.delta;
    for(let i = active.length - 1; i >= 0; i--){ let a = active[i]; if(a.u.dead || !a.u.isAdded()){ active.splice(i, 1); continue; } a.t += dt; if(a.T != null && isU(a.T) && !a.T.isAdded()) a.T = null; $t3(a, dt); if(a.t >= a.len){ active.splice(i, 1); $t4(a); } }
    for(let i = drops.length - 1; i >= 0; i--) if((drops[i].t += dt) > drops[i].T + 14) drops.splice(i, 1);
    for(let i = jets.length - 1; i >= 0; i--) if((jets[i].t += dt) > jets[i].T) jets.splice(i, 1);
    for(let i = nets.length - 1; i >= 0; i--){ let n = nets[i], t = n.tg; n.t += dt; if(!alive(t)){ nets.splice(i, 1); continue; } let f = n.t / n.T; if(f < 1){ n.x = n.x0 + (t.x - n.x0) * f; n.y = n.y0 + (t.y - n.y0) * f; continue; } n.x = t.x; n.y = t.y; if(!n.hit){ n.hit = true; hurt(t, n.m.dmg, n.u, false, "synapse-webbed", 170); } if(isU(t) && t.hitSize < 90) t.vel.scl($Math.pow(0.85, dt)); if(f > 1 && n.t > n.T + 170) nets.splice(i, 1); }
});
// let go: what reached comes back softly (called by the drawing, but the pose is the same on a server without a screen)
let relT = Events.run($Trigger.update, () => { if($Vars.headless && $Math.random() > 0.05) return; vis.ofTypes(typesOf(), $f43); });
let TL = null; function typesOf(){ if(TL == null){ TL = []; for(let n in HUNT){ let t = $Vars.content.unit("synapse-spar-" + n); if(t != null) TL.push(t); } } return TL; }

// ---------------------------------------------------------------- drops, nets, sparks
function net(n){ let f = cl(n.t / n.T, 0, 1), r = n.r * (n.hit ? 1 : 0.25 + 0.95 * f), al = n.hit ? cl((n.T + 170 - n.t) / 30, 0, 1) : 1, sp = n.sp + (n.hit ? 0 : n.t * 5); $Draw.color(SILK, al * 0.9); $Lines.stroke(cl(r * 0.05, 0.5, 2)); let P = $c44(sp, n, r); for(let k = 0; k < 8; k++){ let o = P(k, 1); $Lines.line(n.x, n.y, o[0], o[1]); for(let q = 1; q <= 3; q++){ let A = P(k, q / 3), B = P(k + 1, q / 3), mx = (A[0] + B[0]) / 2 * 0.86 + n.x * 0.14, my = (A[1] + B[1]) / 2 * 0.86 + n.y * 0.14; $Lines.line(A[0], A[1], mx, my); $Lines.line(mx, my, B[0], B[1]); } } }
Events.run($Trigger.draw, () => { if(drops.length + nets.length + jets.length == 0) return; $t5(); });
module.exports = {moves: moves, swallowed: () => swallowed, begin: begin, quills: quills, hurt: hurt, data: HUNT, busy: u => { let s = body.pose(u); return s != null && s.moving === true; }};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] spar hunt init: " + e); } }
function $b1(){
    QUILL = new BasicBulletType(7, 10); QUILL.sprite = "synapse-spar-quill"; QUILL.width = 5; QUILL.height = 20; QUILL.shrinkY = 0; QUILL.lifetime = 24; QUILL.pierce = true; QUILL.pierceCap = 2; QUILL.frontColor = QUILL.backColor = $Color.white; QUILL.trailColor = BLOOD; QUILL.hitEffect = $Fx.none; QUILL.despawnEffect = $Fx.none; QUILL.shootEffect = $Fx.none; QUILL.smokeEffect = $Fx.none; QUILL.status = status("synapse-bleeding") || StatusEffects.none; QUILL.statusDuration = 180; QUILL.init();
    for(let n in HUNT){ let t = $Vars.content.unit("synapse-spar-" + n); if(t == null) continue;
        // young ones grow unseen: the game would draw their flat outline on the mother's back
        for(let i = 0; i < t.abilities.size; i++){ let q = t.abilities.get(i); if(q instanceof UnitSpawnAbility) t.abilities.set(i, new JavaAdapter(UnitSpawnAbility, {draw(u){}, getBundle(){ return "ability.unitspawn"; }}, q.unit, q.spawnTime, q.spawnX, q.spawnY)); }
        HUNT[n].forEach($c45(t)); }
}
function $t2(c, max, u){ try{ $b2(c, max, u); }catch(e){} }
function $b2(c, max, u){ c.feedKill(max, u); }
function $t3(a, dt){ try{ $b3(a, dt); }catch(e){ err(a.m.k + ": " + e); a.t = a.len; } }
function $b3(a, dt){ a.K.tick(a, dt, cl(a.t / a.len, 0, 1)); }
function $t4(a){ try{ $b4(a); }catch(e){ err(e); } }
function $b4(a){ finish(a); }
function $t5(){ try{ $b5(); }catch(e){ $Draw.reset(); err(e); } }
function $b5(){
    $Draw.z(Layer.bullet); let cam = Core.camera, W = cam.width / 2 + 80, H = cam.height / 2 + 80, see = $c46(cam, W, H);
    for(let i = 0; i < drops.length; i++){ let d = drops[i], f = d.t / d.T, x, y; if(f < 1){ let e = f * (1.7 - 0.7 * f), h = 1 + 0.5 * $Math.sin(f * PI); x = d.x + d.c * d.l * e; y = d.y + d.s * d.l * e; if(!see(x, y)) continue; let b = d.r * 2.6 * (1 - f * 0.6); $Draw.color(d.a.D); $Lines.stroke(d.r * 1.5 * h); $Lines.line(x, y, x - d.c * b, y - d.s * b); $Fill.circle(x, y, d.r * h); $Draw.color(d.a.C); $Fill.circle(x + d.r * 0.15, y + d.r * 0.2, d.r * 0.62 * h); } else { let g = (d.t - d.T) / 14; x = d.x + d.c * d.l; y = d.y + d.s * d.l; if(!see(x, y)) continue; $Draw.color(d.a.D, (1 - g) * 0.7); $Fill.circle(x, y, d.r * (1.1 + g * 0.9)); } }
    for(let i = 0; i < nets.length; i++) if(see(nets[i].x, nets[i].y)) net(nets[i]);
    for(let i = 0; i < jets.length; i++){ let j = jets[i], f = j.t / j.T;
        if(j.k == "arc"){ if(!alive(j.tg)) continue; for(let p = 0; p < 2; p++){ $Draw.color(p == 0 ? LEC : $Color.white, 1 - f); $Lines.stroke(j.w * (p == 0 ? 2 : 0.8) * (1 - f * 0.6)); let n = 7, px = j.x, py = j.y, dx = j.tg.x - j.x, dy = j.tg.y - j.y, l = $Math.sqrt(dx * dx + dy * dy) || 1, tk = $Math.floor(j.t / 3); for(let q = 1; q <= n; q++){ let t = q / n, o = q == n ? 0 : ($Mathf.randomSeed($Math.floor(j.sd) + q * 7 + tk * 131, 0, 1000) / 1000 - 0.5) * l * 0.2, x = j.x + dx * t - dy / l * o, y = j.y + dy * t + dx / l * o; $Lines.line(px, py, x, y); px = x; py = y; } } }
        else if(j.k == "jet"){ let q = cl(f * 3, 0, 1), c = $Mathf.cosDeg(j.a), s = $Mathf.sinDeg(j.a); for(let p = 0; p < 12; p++){ let t = p / 12 * q; $Draw.color(FOAM, (1 - f) * 0.75); $Fill.circle(j.x + c * j.l * t + $Mathf.randomSeedRange(p + i, j.w * 0.3), j.y + s * j.l * t + $Mathf.randomSeedRange(p + i + 50, j.w * 0.3), j.w * (0.35 + 0.65 * t) * (1 - f)); } }
        else { if(j.u.dead) continue; let c = mouth(j.u), e = f * f, dx = c[0] - j.x, dy = c[1] - j.y, x = j.x + dx * e - dy * 0.12 * $Math.sin(f * PI) * (j.bx > 0 ? 1 : -1), y = j.y + dy * e + dx * 0.12 * $Math.sin(f * PI) * (j.bx > 0 ? 1 : -1), a = $Math.atan2(c[1] - y, c[0] - x), l = 8 + 60 * f * j.w * 0.3; $Draw.color(FOAM, 0.55 * $Math.sin(f * PI)); $Lines.stroke(j.w); $Lines.line(x, y, x - $Math.cos(a) * l, y - $Math.sin(a) * l); } }
    $Draw.reset(); }
function $t6(u, m){ try{ $b6(u, m); }catch(e){ err(e); } }
function $b6(u, m){ if(u instanceof Unit && !u.dead) begin(u, m); }
function $c7(u, m){ return e => !e.dead && e.targetable(u.team) && (m.air || !e.isFlying()) && !war.isProtected(e); }
function $f8(b){ return (!war.isProtected(b)); }
function $f9(a, b){ return (a[0] - b[0]); }
function $f10(a){ return (a[1]); }
function $c11(e, r){ return (x, y) => $Fill.circle(e.x + x, e.y + y, r * 0.11 * e.fout() + 0.2); }
function $c12(x, c, s, y){ return (l, w) => [x + c * l - s * w, y + s * l + c * w]; }
function $c13(e, r){ return (x, y) => $Lines.circle(e.x + x, e.y + y, r * 0.09 * e.fout()); }
function $c14(s){ return g => { let h = s.reach[g.id]; if(h != null) h.go = true; }; }
function $c15(key, L){ return (p, i) => { if(!p[key]) return; L.push(i * 2); if(!p.one) L.push(i * 2 + 1); }; }
function $c16(a, rad){ return o => { let id = o[0], t = o[1]; a.s.reach[id] = {k: 0, x: t.x, y: t.y, r: rad ? $Math.min(size(t) * 0.42, a.u.hitSize * 0.3) : 0, go: false}; return {id: id, t: t}; }; }
function $c17(a, k){ return g => { let h = a.s.reach[g.id]; if(h == null) return; if(!alive(g.t)){ let o = a.G.find($f47); if(o != null) g.t = o.t; else { h.go = true; return; } } h.x += (g.t.x - h.x) * 0.4; h.y += (g.t.y - h.y) * 0.4; h.k += (k - h.k) * (1 - $Math.pow(0.8, $Time.delta)); }; }
function $c18(L){ return g => { if(alive(g.t) && L.indexOf(g.t) < 0) L.push(g.t); }; }
function $c19(t, a, u, x, y){ return q => { hurt(t, a.m.dmg * q * (a.m.burst ? 0.5 : 1), u, true); if(server()) u.heal(a.m.dmg * q * 0.3); GORE.at(x, y, $Mathf.random(360), 3); }; }
function $f20(p){ return (p.k == "arm"); }
function $c21(t, a, u){ return q => { hurt(t, a.m.dmg * 0.6 * q, u, true); RAKE.at(t.x + $Mathf.range(4), t.y + $Mathf.range(4), u.rotation + $Mathf.range(40), cl(u.hitSize * 0.3, 4, 40)); }; }
function $c22(d, u){ return t => { hurt(t, d, u, true); GORE.at(t.x, t.y, t.angleTo(u), cl(u.hitSize * 0.12, 2, 16)); }; }
function $c23(a, q){ return o => { if(o.damaged()) o.heal(a.m.dmg * q * 0.4); }; }
function $c24(u, R, c){ return t => { pin(u, t); if(u.dst(t) > R + size(t) / 2) pull(u, t, c[0], c[1], 2.4); }; }
function $c25(a, L, u, R){ return q => { let d = a.m.dmg * q / $Math.max(1, $Math.pow(L.length, 0.6)); L.forEach($c48(u, R, a, d)); }; }
function $f26(g){ return (alive(g.t)); }
function $c27(u, a, L){ return g => { teeth(u, g.t, 0.7); hurt(g.t, a.m.dmg * 0.5 / L.length, u, false, "synapse-bleeding", 160); }; }
function $c28(u){ return g => pin(u, g.t); }
function $c29(L, a, u){ return q => L.forEach($c49(a, q, L, u)); }
function $c30(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, e.data * 0.13 * e.fout()); }
function $c31(t, m, u, reach, P, an, cone, a){ return q => { let set = []; if(alive(t) && !(isU(t) && t.isFlying() && !m.air)) set.push(t); $Units.nearbyEnemies(u.team, u.x, u.y, reach + 40, cons($c50(t, u, m, P, reach, an, cone, set))); set.forEach($c51(m, q, u, a)); }; }
function $c32(u){ return e => body.point(u, e[0], e[1]); }
function $c33(u, m){ return (n, k) => { let L = many(u, m, n); L.forEach($c52(u, m, k, L)); if(!$Vars.headless) $Sounds.shootArc.at(u.x, u.y, $Mathf.random(0.9, 1.1) * deepP(u), loud(u) * 0.7); }; }
function $c34(t, u, m, c, l, g){ return e => { if(e != t && okU(u, m).get(e) && e.within(c[0], c[1], l) && $Angles.within(g, $Angles.angle(c[0], c[1], e.x, e.y), 10)) hurt(e, m.dmg * 0.5, u, true, "synapse-concussed", 90); }; }
function $c35(u, m, c, g, a){ return e => { if(okU(u, m).get(e) && e.within(c[0], c[1], m.r + 60) && $Angles.within(g, $Angles.angle(c[0], c[1], e.x, e.y), 38)){ hurt(e, m.dmg * (e == a.T ? 1 : 0.5), u, true, "synapse-concussed", 120); e.vel.scl(0.2); } }; }
function $c36(u, m, c, R, P){ return e => { if(okU(u, m).get(e) && e.within(c[0], c[1], R + e.hitSize / 2) && $Angles.within(u.rotation, $Angles.angle(u.x, u.y, e.x, e.y), 75)) P.push(e); }; }
function $c37(u, c){ return e => pull(u, e, c[0], c[1], 3.4); }
function $c38(P, m, u){ return q => P.forEach($c53(m, q, P, u)); }
function $c39(t, a, u){ return p => { hurt(t, a.m.dmg * p, u, true, "synapse-bleeding", 200); GORE.at(t.x + $Mathf.range(size(t) * 0.3), t.y + $Mathf.range(size(t) * 0.3), $Mathf.random(360), cl(u.hitSize * 0.18, 6, 44)); $Effect.shake(3, 5, t.x, t.y); }; }
function $c40(u, m, R, L){ return e => { if(okU(u, m).get(e) && e.within(u, R + e.hitSize / 2)) L.push(e); }; }
function $c41(m, L, u){ return e => { hurt(e, m.dmg / $Math.max(1, $Math.pow(L.length, 0.7)), u, false, "synapse-concussed", 60); if(isU(e)) e.impulse(v1.trns(u.angleTo(e), e.mass() * cl(u.hitSize / e.hitSize * 2, 0.3, 7))); }; }
function $c42(t, a, u){ return q => { hurt(t, a.m.dmg * q, u, true, "synapse-crushed", 90); $Units.nearbyEnemies(u.team, t.x, t.y, 90, cons($c54(t, u, a, q))); GORE.at(t.x + $Mathf.range(12), t.y + $Mathf.range(12), $Mathf.random(360), 14); sound("spar-bite", t, 0.9, 0.7); }; }
function $f43(u){ let s = body.pose(u); if(s == null) return; for(let id in s.reach){ let h = s.reach[id]; if(h.go){ h.k *= $Math.pow(0.86, $Time.delta); if(h.k < 0.01) delete s.reach[id]; } } }
function $c44(sp, n, r){ return (k, q) => { let a = sp + k * 45, w = 1 + 0.08 * $Math.sin(k * 2.4 + n.sp); return [n.x + $Angles.trnsx(a, r * q * w), n.y + $Angles.trnsy(a, r * q * w)]; }; }
function $c45(t){ return (m, i) => { let w = i < t.weapons.size ? t.weapons.get(i) : null; if(w == null) return; let mk = new BulletType(0, 0);
            mk.lifetime = 10; mk.collides = false; mk.collidesTiles = false; mk.hittable = false; mk.absorbable = false; mk.reflectable = false; mk.keepVelocity = false; mk.hitEffect = mk.despawnEffect = mk.shootEffect = mk.smokeEffect = $Fx.none; mk.rangeOverride = w.bullet.length; mk.collidesAir = m.air; mk.collidesGround = true; mk.init();
            kit.onSpawn(mk, $c55(m)); w.bullet = mk; w.shootSound = $Sounds.none; }; }
function $c46(cam, W, H){ return (x, y) => $Math.abs(x - cam.position.x) < W && $Math.abs(y - cam.position.y) < H; }
function $f47(q){ return (alive(q.t)); }
function $c48(u, R, a, d){ return t => { if(u.within(t, R + t.hitSize) && swallow(u, t)){ a.s.gulp = 0; return; } hurt(t, d, u, true, "synapse-crushed", 60); GORE.at(t.x + $Mathf.range(size(t) * 0.3), t.y + $Mathf.range(size(t) * 0.3), $Mathf.random(360), cl(size(t) * 0.2, 3, 22)); }; }
function $c49(a, q, L, u){ return g => hurt(g.t, a.m.dmg * 0.5 * q / L.length, u, true, "synapse-crushed", 60); }
function $c50(t, u, m, P, reach, an, cone, set){ return e => { if(e != t && okU(u, m).get(e) && e.within(P[0][0], P[0][1], reach + e.hitSize / 2) && $Angles.within(an, $Angles.angle(P[0][0], P[0][1], e.x, e.y), cone + 6)) set.push(e); }; }
function $c51(m, q, u, a){ return (e, i) => hurt(e, m.dmg * q * (i == 0 ? 1 : 0.5), u, false, a.c.st, 150); }
function $c52(u, m, k, L){ return t => { let p = body.point(u, 0, body.of(u).d.h * $Mathf.range(0.4)); jets.push({k: "arc", x: p[0], y: p[1], tg: t, t: 0, T: 16, w: cl(u.hitSize * 0.035, 0.8, 6), sd: $Math.random() * 1e5}); hurt(t, m.dmg * k / $Math.pow(L.length, 0.6), u, true, k > 0.4 ? "electrified" : "shocked", 90); if(k > 0.4 && isU(t) && t.hitSize < u.hitSize * 1.2) t.vel.scl(0.2); }; }
function $c53(m, q, P, u){ return e => hurt(e, m.dmg * 0.3 * q / $Math.max(1, $Math.pow(P.length, 0.6)), u, true); }
function $c54(t, u, a, q){ return e => { if(e != t && okU(u, a.m).get(e) && e.within(t, 80)) hurt(e, a.m.dmg * q * 0.35, u, true); }; }
function $c55(m){ return b => { let u = b.owner; b.remove(); $t6(u, m); }; }
})();
