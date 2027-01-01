// v18.9: organic creatures do not explode, they burst: goo splatters in all directions, drops land as streaks, the puddle spreads and dries away over time.
// Covers every Spar, wild animals and the plague line's vermin. Art: tools/gooart.py (grey sprites, tinted here). Purely visual, no damage.
const $Math = Math, $Core = Core, $Color = Color, $EventType = EventType, $Vars = Vars, $Mathf = Mathf, $Angles = Angles, $Draw = Draw, $Layer = Layer;
let CAP = 420, SHOWN = [], FLY = [], stats = {bursts: 0, landed: 0}, reg = {};
let cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), pick = (n, k) => { let s = "synapse-goo-" + n + $Math.floor($Math.random() * k); return reg[s] || (reg[s] = $Core.atlas.find(s)); };
// what is inside them: most bleed red; insects yellow-green, ghosts and sirens violet, plague vermin sickly green
const RED = $Color.valueOf("d8404a"), AMBER = $Color.valueOf("d9c64a"), VIOLET = $Color.valueOf("a85ad0"), GREEN = $Color.valueOf("9ccc46"), DRY = $Color.valueOf("4a2c30");
const VERMIN = /^synapse-(blowfly|leechling|plaguegrub|sporeling|hirudo|pox)$/, KIN = /^synapse-(spar|wild)-/, INSECT = /gnat|mite$|tick|stinger|stingfly|mantid|broodsac|leaper/, GHOST = /siren|phantom|abyssal|tidemother/;
const tint = n => VERMIN.test(n) ? GREEN : INSECT.test(n) ? AMBER : GHOST.test(n) ? VIOLET : RED;
const MARK = {};
Events.on($EventType.ContentInitEvent, () => { $Vars.content.units().each(cons($f2)); });
/** s = the sprite, d = its width in world units */
function lay(s, x, y, r, d, T, c, grow){ if(SHOWN.length >= CAP) SHOWN.shift(); SHOWN.push({s: s, x: x, y: y, r: r, d: d, t: 0, T: T, c: c, g: grow, f: $Math.random() < 0.5 ? 1 : -1}); }
const wet = (x, y) => { let t = $Vars.world.tileWorld(x, y); return t != null && t.floor().isLiquid && t.block() == Blocks.air; };
/** h = size of what burst, dir = where the killing blow pushed it (or null) */
function burst(x, y, h, c, vx, vy){ stats.bursts++; if($Vars.headless) return; let T = cl(640 + h * 9, 700, 1700), n = $Math.round(cl(6 + $Math.sqrt(h) * 3.6, 9, 64)), W = wet(x, y) ? 0.3 : 1;
    lay(pick("pool", 5), x, y, $Math.random() * 360, h * 2.1, T * W, c, 16);
    if(h > 34) for(let i = 0; i < cl(h / 28, 1, 6); i++) lay(pick("pool", 5), x + $Mathf.range(h * 0.5), y + $Mathf.range(h * 0.5), $Math.random() * 360, h * $Mathf.random(0.7, 1.2), T * W * $Mathf.random(0.7, 1), c, 22);
    for(let i = 0; i < n; i++){ let a = i / n * 360 + $Mathf.range(16), far = h * $Mathf.random(0.55, 2.1) + 5, big = $Math.random() < 0.22, s = cl(h * $Mathf.random(0.09, 0.2), 1.8, 13), life = 9 + $Math.sqrt(far) * 1.7, bit = $Math.random() < 0.24;
        FLY.push({s: bit ? pick("bit", 4) : pick("blob", 3), bit: bit, x: x + $Angles.trnsx(a, h * 0.15), y: y + $Angles.trnsy(a, h * 0.15), vx: $Angles.trnsx(a, far / life) + vx * 0.35, vy: $Angles.trnsy(a, far / life) + vy * 0.35, d: s * (big ? 1.7 : 1), t: 0, T: life, up: cl(far * 0.3, 3, 40), r: a, w: $Mathf.range(bit ? 14 : 3), c: c, L: T}); }
    spray.at(x, y, 0, c, new java.lang.Float(h)); let p = cl(1.35 - $Math.sqrt(h) * 0.07, 0.45, 1.3); $Vars.tree.loadSound("spar-death").at(x, y, p * $Mathf.random(0.93, 1.07), cl(0.35 + h / 160, 0.4, 1)); $Vars.tree.loadSound("liquid-slosh").at(x, y, p * 1.2, cl(0.3 + h / 200, 0.35, 0.9)); }
// the first moment: a sheet of goo thrown outwards and a fine mist
const spray = new Effect(26, 600, cons(e => { let h = Number(e.data), f = e.finpow(); $Draw.color(e.color); $Angles.randLenVectors(e.id, cl(h / 2, 10, 34) | 0, h * 1.5 * f, new Floatc2({get: $c3(e, h)}));
    for(let i = 0; i < 11; i++){ let a = i * 32.7 + $Mathf.randomSeedRange(e.id + i, 15), k = 0.6 + $Mathf.randomSeed(e.id * 3 + i) * 0.7; let px = e.x + $Angles.trnsx(a, h * 0.9 * f * k), py = e.y + $Angles.trnsy(a, h * 0.9 * f * k), w = cl(h * 0.09, 1.2, 9) * e.fout(); Fill.circle(px, py, w / 2); Drawf.tri(px, py, w, h * 0.5 * e.fout() * k, a + 180); } $Draw.reset(); })); spray.layer = $Layer.legUnit + 0.5;
/** it died near the player's own units or buildings, and was not one of them */
const mine = u => { let p = $Vars.player; if(p == null || u.team == p.team()) return false; return Units.closest(p.team(), u.x, u.y, 400, boolf($f4)) != null || $Vars.indexer.findTile(p.team(), u.x, u.y, 400, boolf($f5)) != null; };
Events.on($EventType.UnitDestroyEvent, e => { return $t1(e); });
Events.on($EventType.WorldLoadEvent, () => { SHOWN = []; FLY = []; });
Events.run(Trigger.update, () => { if(SHOWN.length + FLY.length == 0) return; if(!$Vars.state.isGame()){ SHOWN = []; FLY = []; return; } if($Vars.state.isPaused()) return; let dt = Time.delta;
    for(let i = SHOWN.length - 1; i >= 0; i--) if((SHOWN[i].t += dt) >= SHOWN[i].T) SHOWN.splice(i, 1);
    for(let i = FLY.length - 1; i >= 0; i--){ let p = FLY[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; if(p.t < p.T) continue;
        FLY.splice(i, 1); stats.landed++; let W = wet(p.x, p.y) ? 0.3 : 1, a = $Math.atan2(p.vy, p.vx) * 180 / $Math.PI, T = p.L * W * $Mathf.random(0.55, 0.95);
        if(p.bit) lay(p.s, p.x, p.y, p.r, p.d, T, p.c, 1); else lay(pick("streak", 6), p.x, p.y, a, p.d * $Mathf.random(3, 4.4), T, p.c, 6); } });
let col = new $Color();
Events.run(Trigger.draw, () => { if($Vars.headless || SHOWN.length + FLY.length == 0) return; let v = $Core.camera.position, w = $Core.camera.width * 0.5, hh = $Core.camera.height * 0.5;
    $Draw.z($Layer.scorch + 0.1); for(let i = 0; i < SHOWN.length; i++){ let p = SHOWN[i]; if($Math.abs(p.x - v.x) > w + p.d || $Math.abs(p.y - v.y) > hh + p.d) continue;
        let k = p.t / p.T, g = cl(p.t / p.g, 0, 1), s = p.d * (0.35 + 0.65 * (1 - $Math.pow(1 - g, 3))) * (1 - 0.08 * k), out = cl((1 - k) / 0.45, 0, 1); col.set(p.c).lerp(DRY, cl(k * 1.1 - 0.15, 0, 0.6)); $Draw.color(col.r, col.g, col.b, out * 0.96); $Draw.rect(p.s, p.x, p.y, s, s * p.s.height / p.s.width * p.f, p.r); }
    $Draw.z($Layer.legUnit + 0.6); for(let i = 0; i < FLY.length; i++){ let p = FLY[i], q = p.t / p.T, z = 4 * q * (1 - q), s = p.d * (1 + z * 0.35); if($Math.abs(p.x - v.x) > w + 40 || $Math.abs(p.y - v.y) > hh + 40) continue;
        $Draw.color(0, 0, 0, 0.22); $Draw.rect(p.s, p.x - z * p.up * 0.4, p.y - z * p.up * 0.4, s, s, p.r); $Draw.color(p.c); $Draw.rect(p.s, p.x, p.y + z * p.up * 0.5, s, s, p.r); }
    $Draw.reset(); });
module.exports = {burst: burst, stats: stats, MARK: MARK, shown: () => SHOWN, flying: () => FLY};
function $t1(e){ try{ return $b1(e); }catch(err){ Log.err("[Synapse] goo: " + err); } }
function $b1(e){ let u = e.unit, m = MARK[u.type.name]; if(m === undefined || u.spawnedByCore) return; if(!u.type.unlocked() && mine(u)) u.type.unlock();      // v23.5 (user): what you have killed shows up in the database
    burst(u.x, u.y, u.type.hitSize, m.c, u.vel.x, u.vel.y); }
function $f2(t){ let n = String(t.name); if(!KIN.test(n) && !VERMIN.test(n)) return;
    MARK[n] = {c: tint(n)}; t.deathExplosionEffect = Fx.none; t.createScorch = false; t.createWreck = false; t.deathShake = cl(t.hitSize / 14, 0.4, 7); t.deathSound = Sounds.none; }
function $c3(e, h){ return (x, y) => { Fill.circle(e.x + x, e.y + y, h * 0.035 * e.fout() + 0.25); }; }
function $f4(o){ return (true); }
function $f5(b){ return (true); }
