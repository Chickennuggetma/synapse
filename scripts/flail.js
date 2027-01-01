const $Color = Color, $EventType = EventType, $Vars = Vars, $Core = Core, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Angles = Angles, $Math = Math, $Mathf = Mathf, $Sounds = Sounds, $Time = Time, $Units = Units;
const Waking = require("profiler").only(["warhammer"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v12.0: the Warhammer's ball and chain.
//
// The Warhammer drags a 38-ton spiked ball on fifty blocks of chain. The ball and the chain are simulated: every link
// is a point mass (Verlet integration, ground friction), the links are held at a fixed spacing, and the ball is
// far heavier than the links, so it lags behind the hull, swings wide when the Warhammer turns, keeps rolling when
// it stops, and snaps taut at the end of the chain.
//
//   THROW   with a ground target in reach it hurls the ball at it; the chain pays out and cracks taut.
//   REEL    a moment later the winch yanks the ball back through whatever it flew past.
//   SPIN    with three or more enemies close it whirls the ball round itself for a few seconds.
//   DRAG    the rest of the time the ball simply follows, ploughing through whatever is behind the hull.
//
// Whatever the ball rolls over is hit as hard as the ball is moving: units are thrown aside and lose a flat amount
// plus a share of their maximum health; buildings lose a fifth of theirs per blow at full speed. The ball does not
// know friend from foe: allied units and buildings are crushed just the same (only the Warhammer itself and its own
// team's cores are spared). Aircraft fly over it. Rock walls stop it.
//
// The server decides the damage; every client runs the same simulation to draw it (in multiplayer the picture can
// drift a little from the server's ball). The state is not saved: after a load the ball starts beside the hull.
const NAME = "synapse-warhammer";
const N = 14, SEG = 30, LEN = N * SEG, RB = 58;         // links, link spacing, chain length, ball radius (world units)
const HITCH = -34;                                          // the winch, behind the hull's centre
const THROW_V = 12.5, SPIN_V = 9.5;
const IRON = $Color.valueOf("6e7080"), SPARK = $Color.valueOf("ffd37f"), DUST = $Color.valueOf("b8a58a"), RED = $Color.valueOf("ff5a4a");
let type = null, enraged = null, ballRegion = null, linkA = null, linkB = null, shadow = null;
let list = [], state = {}, scan = 0;

Events.on($EventType.ContentInitEvent, () => {
    type = $Vars.content.unit(NAME);
    enraged = $Vars.content.statusEffect("synapse-enraged");
});
Events.on($EventType.ClientLoadEvent, () => {
    ballRegion = $Core.atlas.find("synapse-warhammer-ball");
    linkA = $Core.atlas.find("synapse-warhammer-link");
    linkB = $Core.atlas.find("synapse-warhammer-link2");
    shadow = $Core.atlas.find("circle-shadow");
});
Events.on($EventType.WorldLoadEvent, () => { list.length = 0; for(let k in state) delete state[k]; });

let hitFx = new $Effect(26, 300, cons(e => {
    $Draw.color($Color.white, SPARK, e.fin());
    $Lines.stroke(3 * e.fout() + 0.5);
    $Lines.circle(e.x, e.y, 6 + e.rotation * e.finpow());
    $Angles.randLenVectors(e.id, 10, e.rotation * 1.6 * e.finpow(), new Floatc2({get: $c3(e)}));
    $Draw.reset();
}));
let dustFx = new $Effect(40, cons(e => {
    $Draw.color(DUST, IRON, e.fin());
    $Draw.alpha(0.55 * e.fout());
    $Angles.randLenVectors(e.id, 4, 4 + 22 * e.finpow(), new Floatc2({get: $c4(e)}));
    $Draw.reset();
}));
let throwFx = new $Effect(30, 400, cons(e => {
    $Draw.color(RED, SPARK, e.fin());
    $Lines.stroke(4 * e.fout());
    $Lines.circle(e.x, e.y, 20 + 60 * e.finpow());
    $Draw.reset();
}));

function make(u){
    let hx = u.x + $Angles.trnsx(u.rotation, HITCH), hy = u.y + $Angles.trnsy(u.rotation, HITCH);
    let px = [], py = [], ox = [], oy = [];
    for(let i = 0; i <= N; i++){
        let d = HITCH - $Math.min(i * SEG, 150) ;                 // coiled close behind the hull
        px.push(u.x + $Angles.trnsx(u.rotation, d) + (i % 2) * 3); py.push(u.y + $Angles.trnsy(u.rotation, d) + (i % 2) * 3);
        ox.push(px[i]); oy.push(py[i]);
    }
    return {px: px, py: py, ox: ox, oy: oy, cd: 240, reel: -1, spin: 0, dir: 1, roll: 0, speed: 0, hit: {}, lastDust: 0, lx: u.x, ly: u.y};
}

// ------------------------------------------------------------------ physics
function step(u, s, dt){
    let px = s.px, py = s.py, ox = s.ox, oy = s.oy;
    // teleported (dropped from a gate, moved by a script): bring the chain along
    if($Mathf.dst(u.x, u.y, s.lx, s.ly) > 200){ let dx = u.x - s.lx, dy = u.y - s.ly; for(let i = 0; i <= N; i++){ px[i] += dx; py[i] += dy; ox[i] += dx; oy[i] += dy; } }
    s.lx = u.x; s.ly = u.y;
    let hx = u.x + $Angles.trnsx(u.rotation, HITCH), hy = u.y + $Angles.trnsy(u.rotation, HITCH);
    // integrate: light links grip the ground, the ball rolls on
    for(let i = 1; i <= N; i++){
        let drag = $Math.pow(i == N ? 0.988 : 0.9, dt);
        let vx = (px[i] - ox[i]) * drag, vy = (py[i] - oy[i]) * drag;
        ox[i] = px[i]; oy[i] = py[i];
        px[i] += vx; py[i] += vy;
    }
    px[0] = hx; py[0] = hy; ox[0] = hx; oy[0] = hy;
    // spinning: push the ball sideways round the hull
    if(s.spin > 0){
        let dx = px[N] - hx, dy = py[N] - hy, d = $Math.sqrt(dx * dx + dy * dy) + 0.001;
        let vx = px[N] - ox[N], vy = py[N] - oy[N], sp = $Math.sqrt(vx * vx + vy * vy);
        if(sp < SPIN_V){ px[N] += -dy / d * 0.55 * dt * s.dir; py[N] += dx / d * 0.55 * dt * s.dir; }
        if(d < LEN * 0.9){ px[N] += dx / d * 0.5 * dt; py[N] += dy / d * 0.5 * dt; }
    }
    // the chain: links keep their spacing; the ball hardly gives way to a link, a link gives way to the ball
    for(let it = 0; it < 8; it++){
        for(let i = 0; i < N; i++){
            let dx = px[i + 1] - px[i], dy = py[i + 1] - py[i], d = $Math.sqrt(dx * dx + dy * dy);
            if(d <= SEG || d < 0.0001) continue;                       // a chain only pulls
            let f = (d - SEG) / d;
            let wa = i == 0 ? 0 : 1, wb = (i + 1 == N) ? 0.05 : 1, w = wa + wb;
            px[i] += dx * f * wa / w; py[i] += dy * f * wa / w;
            px[i + 1] -= dx * f * wb / w; py[i + 1] -= dy * f * wb / w;
        }
    }
    // and it cannot stretch: the ball stops dead at the end of it (keeping whatever speed it has along the arc)
    let dx = px[N] - hx, dy = py[N] - hy, d = $Math.sqrt(dx * dx + dy * dy);
    if(d > LEN){
        px[N] = hx + dx / d * LEN; py[N] = hy + dy / d * LEN;
        if(s.taut != true && s.speed > 5 && !$Vars.headless){ $Effect.shake(5, 8, px[N], py[N]); $Sounds.mechStepHeavy.at(px[N], py[N], 0.6, 1.4); }
        s.taut = true;
    }else if(d < LEN * 0.97) s.taut = false;
    // rock stops the ball
    let t = $Vars.world.tileWorld(px[N], py[N]);
    if(t == null || (t.solid() && t.build == null)){
        let vx = px[N] - ox[N], vy = py[N] - oy[N];
        px[N] = ox[N]; py[N] = oy[N];
        ox[N] = px[N] + vx * 0.4; oy[N] = py[N] + vy * 0.4;            // bounce back at 40%
        if(!$Vars.headless && s.speed > 3) hitFx.at(px[N], py[N], 20);
    }
    let vx = (px[N] - ox[N]) / dt, vy = (py[N] - oy[N]) / dt;
    s.speed = $Math.sqrt(vx * vx + vy * vy);
    s.roll += s.speed * dt * 1.4 * (vx >= 0 ? 1 : -1);
}
function kick(s, vx, vy){ s.ox[N] = s.px[N] - vx; s.oy[N] = s.py[N] - vy; }

// ------------------------------------------------------------------ what the ball does
function crush(u, s){
    let bx = s.px[N], by = s.py[N], sp = s.speed;
    if(sp < 1.1) return;
    let k = $Math.min(1.6, sp / 8), vx = bx - s.ox[N], vy = by - s.oy[N], now = $Time.time, slowed = 1, any = false;
    $Units.nearby(bx - RB - 60, by - RB - 60, (RB + 60) * 2, (RB + 60) * 2, cons(o => {
        if(o == u || o.dead || !o.isGrounded() || o.type instanceof MissileUnitType) return;
        if(!o.within(bx, by, RB + o.hitSize / 2)) return;
        let last = s.hit[o.id];
        if(last != null && now - last < 22) return;
        s.hit[o.id] = now; any = true;
        if(!$Vars.net.client()){
            let boss = o.type.name == NAME || o.maxHealth > 3000000;
            o.damagePierce((26000 + $Math.min(o.maxHealth * (boss ? 0.008 : 0.035), 60000)) * $Math.pow(k, 1.5));
            let m = $Math.min(1, 70 / $Math.max(o.hitSize, 8));
            o.vel.add(vx * 0.55 * m, vy * 0.55 * m);
        }
        slowed *= 0.9;
    }));
    let r = $Math.ceil(RB / 8), tx = $Math.floor(bx / 8), ty = $Math.floor(by / 8), seen = {};
    for(let x = tx - r; x <= tx + r; x++){
        for(let y = ty - r; y <= ty + r; y++){
            let b = $Vars.world.build(x, y);
            if(b == null || seen[b.id] || b.dead) continue;
            seen[b.id] = true;
            if(!Intersector.overlaps(Tmp.cr1.set(bx, by, RB), b.block.bounds(b.tileX(), b.tileY(), Tmp.r1))) continue;
            let core = b.block instanceof CoreBlock;
            if(core && b.team == u.team) continue;
            let key = "b" + b.id, last = s.hit[key];
            if(last != null && now - last < 16) continue;
            s.hit[key] = now; any = true;
            if(!$Vars.net.client()) b.damage(u.team, $Math.max(b.maxHealth * (core ? 0.015 : 0.2), 5000) * k);
            slowed *= 0.965;
        }
    }
    if(any){
        if(slowed < 1) kick(s, vx * slowed, vy * slowed);
        if(!$Vars.headless){ hitFx.at(bx, by, RB * 0.8); $Effect.shake(3 + 4 * k, 6, bx, by); if(sp > 4) $Sounds.explosionArtillery.at(bx, by, 0.7 + $Mathf.random(0.2), 1.2); }
    }
    if($Mathf.chance(0.01)) for(let key in s.hit) if(now - s.hit[key] > 120) delete s.hit[key];
}

function think(u, s, dt){
    s.cd -= dt * (enraged != null && u.hasEffect(enraged) ? 1.5 : 1);
    if(s.spin > 0){ s.spin -= dt; return; }
    if(s.reel > 0){
        s.reel -= dt;
        if(s.reel <= 0){                                             // the winch yanks it home
            let dx = u.x - s.px[N], dy = u.y - s.py[N], d = $Math.sqrt(dx * dx + dy * dy) + 0.001;
            if(d > 90) kick(s, dx / d * THROW_V * 0.8, dy / d * THROW_V * 0.8);
        }
        return;
    }
    if(s.cd > 0 || u.disarmed) return;
    let tx = 0, ty = 0, has = false, near = 0;
    if(u.isPlayer()){
        if(u.isShooting){ tx = u.aimX; ty = u.aimY; has = true; }
    }else{
        let t = $Units.closestTarget(u.team, u.x, u.y, LEN + 40, $f5, $f6);
        if(t != null){ tx = t.getX(); ty = t.getY(); has = true; }
    }
    if(!has) return;
    $Units.nearbyEnemies(u.team, u.x - 260, u.y - 260, 520, 520, cons(o => { if(o.isGrounded() && o.within(u, 260)) near++; }));
    if(near >= 3 && $Mathf.chance(0.6)){
        s.spin = 300; s.dir = $Mathf.chance(0.5) ? 1 : -1; s.cd = 300 + 420;
        if(!$Vars.headless){ throwFx.at(u.x, u.y); $Sounds.shockwaveTower.at(u.x, u.y, 0.7, 1.5); }
        return;
    }
    let dx = tx - s.px[N], dy = ty - s.py[N], d = $Math.sqrt(dx * dx + dy * dy) + 0.001;
    kick(s, dx / d * THROW_V, dy / d * THROW_V);
    s.cd = 330; s.reel = 150;
    if(!$Vars.headless){ throwFx.at(s.px[N], s.py[N]); $Sounds.shootReign.at(u.x, u.y, 0.5, 2); $Effect.shake(6, 10, u.x, u.y); }
}

Waking.run(Trigger.update, () => {
    return $t1();
});

Waking.run(Trigger.draw, () => {
    return $t2();
});

module.exports = {state: state, LEN: LEN};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] flail: " + e); } }
function $b1(){
        if(type == null || !$Vars.state.isPlaying()) return;
        if((scan -= $Time.delta) <= 0){
            scan = 30; list.length = 0;
            vis.of("flail", $f7, $f8);
            for(let k in state){ let u = Groups.unit.getByID(+k); if(u == null || u.dead || u.type != type) delete state[k]; }
        }
        let dt = $Math.min($Time.delta, 3);
        for(let i = 0; i < list.length; i++){
            let u = list[i];
            if(u.dead || !u.isAdded()) continue;
            let s = state[u.id];
            if(s == null) s = state[u.id] = make(u);
            think(u, s, dt);
            step(u, s, dt);
            crush(u, s);
            if(!$Vars.headless && s.speed > 2.5 && $Time.time - s.lastDust > 5){ s.lastDust = $Time.time; dustFx.at(s.px[N], s.py[N]); }
        }
    }
function $t2(){ try{ return $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){
        if(type == null || list.length == 0 || ballRegion == null) return;
        for(let i = 0; i < list.length; i++){
            let u = list[i], s = state[u.id];
            if(s == null || u.dead) continue;
            let px = s.px, py = s.py;
            $Draw.z(Layer.groundUnit + 0.1);
            $Draw.color(0, 0, 0, 0.3);
            Fill.circle(px[N] - 5, py[N] - 7, RB * 1.02);
            $Draw.color();
            for(let k = 0; k < N; k++){
                let x0 = px[k], y0 = py[k], x1 = px[k + 1], y1 = py[k + 1], a = $Mathf.angle(x1 - x0, y1 - y0);
                let r = (k % 2 == 0) ? linkA : linkB;
                $Draw.rect(r, (x0 + x1) / 2, (y0 + y1) / 2, r.width * r.scl(), r.height * r.scl(), a);
            }
            $Draw.z(Layer.groundUnit + 0.3);
            $Draw.rect(ballRegion, px[N], py[N], ballRegion.width * ballRegion.scl(), ballRegion.height * ballRegion.scl(), s.roll);
            if(s.speed > 6){                                          // a hot rim when it is really moving
                $Draw.color(RED); $Draw.alpha($Math.min(0.6, (s.speed - 6) / 8));
                $Lines.stroke(2.5);
                $Lines.circle(px[N], py[N], RB + 2);
            }
            $Draw.reset();
        }
    }
function $c3(e){ return (x, y) => {
        $Lines.stroke(2.2 * e.fout());
        $Lines.lineAngle(e.x + x, e.y + y, $Mathf.angle(x, y), 3 + 9 * e.fout());
    }; }
function $c4(e){ return (x, y) => { Fill.circle(e.x + x, e.y + y, 1 + 5 * e.fout()); }; }
function $f5(o){ return (o.isGrounded() && !o.dead); }
function $f6(b){ return (true); }
function $f7(t){ return (t == type); }
function $f8(u){ if(u.type == type && !u.dead) list.push(u); }
