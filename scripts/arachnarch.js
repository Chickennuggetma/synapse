const $Color = Color, $EventType = EventType, $Mathf = Mathf, $Angles = Angles, $Math = Math, $Vars = Vars, $Fx = Fx, $Draw = Draw, $Fill = Fill, $Log = Log, $Time = Time;
const Waking = require("profiler").only(["arachnarch"]);       // v23.6: asleep while there is none on the map
const vis = require("vis");    // v15.08 tools/visify.py
// v14.67: Arachnarch.
//  * Needlers: each gun carries a cradle of SPINES crystal needles that it spits one per shot and grows back (a gun
//    with no spines left waits for the next). Needles home in, lodge in the target and stay visible; once COMBINE are
//    stuck in one target they all blow up together (supercombine).
//  * Harpoon: the barbed grapple on its back bites into a ground unit; a silk cable reels it in to the front, where the
//    fangs bite and rip at it (armour plates fly off) until it dies, tears free or 8 s pass.
//  * Fangs: animated (idle twitch, gape while reeling, fast scissoring bites on anything in front).
(function(){
const ART = require("crawler-art-data"), kit = require("kit"), TP = require("theraphos");
const SPINES = 10, REGEN = 5, REGEN_WAIT = 50, COMBINE = 8, COMBO_DMG = 2400, COMBO_R = 40, NEEDLE_LIFE = 200;
const PULL = 2.4, HOLD = 60 * 8, BITE_EVERY = 14, BITE_DMG = 900, MAXLEN = 900;
let AR = null, NEEDLE = null, HARP = null, A = null, FANG = null, HEAD = null;
let G = {};        // arachnarch id -> {ammo: {}, lr: {}, rg: {}, fang, bite, phase}
let stuck = {};    // target id -> {list: [{a, d, r}], t, team, owner}
let L = {};        // arachnarch id -> harpoon line
const v1 = new Vec2(), v2 = new Vec2(), PINK = $Color.valueOf("ffc4f6"), PURP = $Color.valueOf("b84ad8"), DARK = $Color.valueOf("565666"), SILK = $Color.valueOf("e8e0f0");

Events.on($EventType.ContentInitEvent, () => {
    return $t1();
});
Events.on($EventType.ClientLoadEvent, () => { FANG = Core.atlas.find("synapse-arachnarch-chelicera"); HEAD = Core.atlas.find("synapse-crawl-harpoon"); });
Events.on($EventType.WorldLoadEvent, () => { G = {}; stuck = {}; L = {}; });

function gs(u){ return G[u.id] || (G[u.id] = {ammo: {}, lr: {}, rg: {}, fang: 0, bite: 0, phase: $Mathf.random(10), grow: {}}); }
function muzzle(o, out){
    let m = kit.findMount(o, $f4);
    if(m == null) return out.set(o.x, o.y);
    let w = m.weapon, rot = o.rotation - 90;
    let wx = o.x + $Angles.trnsx(rot, w.x, w.y), wy = o.y + $Angles.trnsy(rot, w.x, w.y);
    let a = o.rotation + m.rotation;
    return out.set(wx + $Angles.trnsx(a, w.shootY), wy + $Angles.trnsy(a, w.shootY));
}
function front(o, out){ return out.set(o.x + $Angles.trnsx(o.rotation, A.head + 2), o.y + $Angles.trnsy(o.rotation, A.head + 2)); }

function lodge(b, u){
    if(u.dead) return;
    let s = stuck[u.id] || (stuck[u.id] = {list: [], t: 0, team: b.team});
    s.team = b.team; s.t = 0;
    s.list.push({a: $Angles.angle(u.x, u.y, b.x, b.y) - u.rotation, d: $Math.min(u.dst(b), u.hitSize * 0.42), r: b.rotation() - u.rotation});
    if(s.list.length >= COMBINE){
        let r = COMBO_R + u.hitSize * 0.3;
        if(!$Vars.net.client()) Damage.damage(s.team, u.x, u.y, r, COMBO_DMG, false, true, true);
        if(!$Vars.headless){
            $Fx.sapExplosion.at(u.x, u.y);
            $Fx.hitBulletColor.at(u.x, u.y, 0, PINK);
            for(let k = 0; k < s.list.length; k++){
                let n = s.list[k], a = u.rotation + n.a;
                $Fx.hitLaserBlast.at(u.x + $Angles.trnsx(a, n.d), u.y + $Angles.trnsy(a, n.d), 0, PINK);
            }
            Sounds.explosion.at(u.x, u.y, 1.3, 0.8);
            Effect.shake(2, 10, u.x, u.y);
        }
        delete stuck[u.id];
    }
}

function bite(o, t, g){
    g.bite = 1;
    if(!$Vars.net.client()){
        let boss = t.hasEffect(StatusEffects.boss);
        t.damagePierce(BITE_DMG + $Math.min(t.maxHealth * 0.003, boss ? 1500 : 8000));
    }
    if(!$Vars.headless && $Math.random() < 0.6) TP.spawnPlates(t, o.x, o.y, 1);
}

Waking.run(Trigger.update, () => {
    if(AR == null || $Vars.state.isPaused()) return;
    $t2();
});

function shard(x, y, a, len, w, glow){
    $Draw.color(PURP);
    $Fill.tri(x + $Angles.trnsx(a + 90, w), y + $Angles.trnsy(a + 90, w), x + $Angles.trnsx(a - 90, w), y + $Angles.trnsy(a - 90, w),
             x + $Angles.trnsx(a, len), y + $Angles.trnsy(a, len));
    $Draw.color(PINK, 0.9);
    $Fill.tri(x + $Angles.trnsx(a + 90, w * 0.45), y + $Angles.trnsy(a + 90, w * 0.45), x + $Angles.trnsx(a - 90, w * 0.45), y + $Angles.trnsy(a - 90, w * 0.45),
             x + $Angles.trnsx(a, len * 0.8), y + $Angles.trnsy(a, len * 0.8));
    if(glow > 0){ $Draw.color(PINK, 0.25 * glow); $Fill.circle(x + $Angles.trnsx(a, len * 0.5), y + $Angles.trnsy(a, len * 0.5), len * 0.45); }
}

Waking.run(Trigger.draw, () => {
    if(AR == null || $Vars.headless) return;
    $t3();
});
module.exports = {g: () => G, stuck: () => stuck, lines: () => L};
function $t1(){ try{ return $b1(); }catch(e){ $Log.err("[Synapse] arachnarch init: " + e); } }
function $b1(){
        AR = $Vars.content.unit("synapse-arachnarch"); A = ART["arachnarch"];
        if(AR == null) return;
        AR.weapons.each(cons($f5));
        kit.onHit(NEEDLE, $f6);
        kit.onSpawn(HARP, $f7);
        kit.onHit(HARP, $f8);
    }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] arachnarch: " + e); } }
function $b2(){
        let seen = {};
        vis.ofType(AR, $c9(seen));
        for(let id in G) if(!seen[id]) delete G[id];
        for(let id in L) if(!seen[id]) delete L[id];
        for(let id in stuck){
            let s = stuck[id];
            let t = Groups.unit.getByID(+id);
            if(t == null || t.dead || (s.t += $Time.delta) > NEEDLE_LIFE) delete stuck[id];
        }
    }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] arachnarch draw: " + e); } }
function $b3(){
        vis.eachType(AR, $f10);
        // lodged needles
        $Draw.z(Layer.flyingUnit + 0.4);
        for(let id in stuck){
            let s = stuck[id], t = Groups.unit.getByID(+id);
            if(t == null) continue;
            let pulse = s.list.length / COMBINE;
            for(let k = 0; k < s.list.length; k++){
                let n = s.list[k], a = t.rotation + n.a;
                shard(t.x + $Angles.trnsx(a, n.d), t.y + $Angles.trnsy(a, n.d), t.rotation + n.r + 180, 4.5, 0.9, pulse * (0.6 + 0.4 * $Mathf.absin($Time.time, 3, 1)));
            }
        }
        $Draw.reset();
    }
function $f4(w){ return (w.name.endsWith("arachnarch-harpoon")); }
function $f5(w){
            if(w.name.endsWith("arachnarch-needler")) NEEDLE = w.bullet;
            if(w.name.endsWith("arachnarch-harpoon")) HARP = w.bullet;
        }
function $f6(b, u){ return (lodge(b, u)); }
function $f7(b){
            let o = b.owner;
            if(o == null || o.type != AR) return;
            L[o.id] = {b: b, bid: b.id, phase: 0, v: null, t: 0, rope: new kit.Rope(16, 40), ex: b.x, ey: b.y, ea: 0, ed: 0, bite: 0};
            muzzle(o, v1); L[o.id].rope.reset(v1.x, v1.y, b.x, b.y);
        }
function $f8(b, u){
            let o = b.owner, s = o == null ? null : L[o.id];
            if(s == null || s.phase != 0 || u.team == o.team || u.dead || !u.isGrounded()) return;
            s.v = u; s.phase = 1; s.t = 0;
            s.ea = $Angles.angle(u.x, u.y, b.x, b.y) - u.rotation; s.ed = $Math.min(u.dst(b), u.hitSize * 0.4);
            $Fx.hitBulletBig.at(b.x, b.y);
            kit.sound("grapple-bite").at(b.x, b.y, $Mathf.random(0.9, 1.05), 1.4);
            b.remove();
        }
function $c9(seen){ return u => {
            if(u.type != AR || u.dead) return;
            seen[u.id] = 1;
            let g = gs(u);
            g.bite = $Math.max(0, g.bite - $Time.delta / 8);
            // needler magazines
            for(let i = 0; i < u.mounts.length; i++){
                let m = u.mounts[i];
                if(!m.weapon.name.endsWith("arachnarch-needler")) continue;
                if(g.ammo[i] == null){ g.ammo[i] = SPINES; g.lr[i] = m.reload; g.rg[i] = 0; g.grow[i] = 1; }
                if(m.reload > g.lr[i] + 0.5){ g.ammo[i] = $Math.max(0, g.ammo[i] - 1); g.rg[i] = -REGEN_WAIT; }
                // spines grow back only once the gun has paused (or run dry), then quickly
                if(g.ammo[i] < SPINES && (g.rg[i] += $Time.delta * (g.ammo[i] < 1 ? 2 : 1)) >= REGEN){ g.rg[i] = 0; g.ammo[i]++; g.grow[i] = 0; }
                g.grow[i] = $Math.min(1, g.grow[i] + $Time.delta / REGEN);
                if(g.ammo[i] < 1) g.rl = g.rl || {}, g.rl[i] = true;
                if(g.rl && g.rl[i]){ if(g.ammo[i] >= SPINES) g.rl[i] = false; else m.reload = $Math.max(m.reload, m.weapon.reload); }
                g.lr[i] = m.reload;
            }
            // harpoon
            let s = L[u.id];
            if(s != null){
                s.t += $Time.delta;
                if(s.phase == 0){
                    if(s.b == null || !s.b.isAdded() || s.b.id != s.bid){ delete L[u.id]; }
                    else{ s.ex = s.b.x; s.ey = s.b.y; }
                }else{
                    let v = s.v;
                    if(v == null || v.dead || !v.isAdded() || u.dst(v) > MAXLEN || (s.phase == 2 && s.t > HOLD)){
                        if(v != null && !v.dead) kit.sound("chain-snap").at(v.x, v.y, 1, 0.8);
                        delete L[u.id];
                    }else{
                        v1.set(v.x, v.y).add(v2.trns(v.rotation + s.ea, s.ed)); s.ex = v1.x; s.ey = v1.y;
                        front(u, v1);
                        let want = v.hitSize * 0.5 + 2, d = $Mathf.dst(v.x, v.y, v1.x, v1.y);
                        if(s.phase == 1){
                            if(d > want + 6){
                                let k = PULL * $Mathf.clamp(u.hitSize / v.hitSize, 0.25, 1.5) * $Time.delta;
                                v2.set(v1.x - v.x, v1.y - v.y).setLength($Math.min(k, d - want));
                                if(!$Vars.net.client()) v.move(v2.x, v2.y);
                            }else{ s.phase = 2; s.t = 0; s.bite = 0; }
                        }else{
                            if(!v.hasEffect(StatusEffects.boss) && !$Vars.net.client() && d > want){
                                v2.set(v1.x - v.x, v1.y - v.y).setLength($Math.min(3, d - want)); v.move(v2.x, v2.y);
                            }
                            if((s.bite += $Time.delta) >= BITE_EVERY){ s.bite = 0; bite(u, v, g); }
                        }
                    }
                }
            }
            // relentless bites on anything right in front (harpooned or not)
            if(L[u.id] == null || L[u.id].phase != 2){
                front(u, v1);
                if(g.bt == null) g.bt = 0;
                if((g.bt += $Time.delta) >= BITE_EVERY * 1.6){
                    g.bt = 0;
                    let t = Units.closestEnemy(u.team, v1.x, v1.y, A.R * 0.9, boolf($f11));
                    if(t != null) bite(u, t, g);
                }
            }
        }; }
function $f10(u){
            if(u.type != AR || u.dead || !u.isAdded()) return;
            let g = gs(u), rot = u.rotation - 90, z = u.type.groundLayer + $Mathf.clamp(u.type.hitSize / 4000, 0, 0.01) + 0.002;
            // needler spines
            $Draw.z(z + 0.003);
            for(let i = 0; i < u.mounts.length; i++){
                let m = u.mounts[i], w = m.weapon;
                if(!w.name.endsWith("arachnarch-needler") || g.ammo[i] == null) continue;
                let ga = rot + m.rotation, wx = u.x + $Angles.trnsx(rot, w.x, w.y) + $Angles.trnsx(ga, 0, -m.recoil), wy = u.y + $Angles.trnsy(rot, w.x, w.y) + $Angles.trnsy(ga, 0, -m.recoil);
                for(let k = 0; k < g.ammo[i]; k++){
                    let row = k % 2, col = $Math.floor(k / 2);
                    let lx = (row == 0 ? -1.4 : 1.4), ly = 1.6 - col * 1.35;
                    let sc = k == g.ammo[i] - 1 ? Interp.pow2Out.apply(g.grow[i]) : 1;
                    let px = wx + $Angles.trnsx(ga, lx, ly), py = wy + $Angles.trnsy(ga, lx, ly);
                    shard(px, py, ga + 90 + 180 + (row == 0 ? 28 : -28), 5.6 * sc, 1.1 * sc, 0.6);
                }
            }
            // fangs
            let s = L[u.id];
            let open = g.bite > 0 ? 0.3 + 0.7 * g.bite : (s != null && s.phase == 1 ? 0.95 : 0.15 + 0.1 * $Mathf.sin($Time.time * 0.05 + g.phase));
            g.fang = $Mathf.lerpDelta(g.fang, open, 0.3);
            if(FANG != null && FANG.found()){
                $Draw.z(z - 0.006); $Draw.color();
                let fw = FANG.width * FANG.scl(), fh = FANG.height * FANG.scl();
                for(let side = -1; side <= 1; side += 2){
                    let bx = u.x + $Angles.trnsx(rot, A.fang[0] * side, A.fang[1]), by = u.y + $Angles.trnsy(rot, A.fang[0] * side, A.fang[1]);
                    let a = rot - side * (-6 + 34 * g.fang);
                    let ox = (FANG.width / 2 - A.pivot[0]) / 4 * side, oy = (A.pivot[1] - FANG.height / 2) / 4;
                    $Draw.rect(FANG, bx + $Angles.trnsx(a, ox, oy), by + $Angles.trnsy(a, ox, oy), fw * side, fh, a);
                }
            }
            // harpoon cable + head
            if(s != null){
                muzzle(u, v1);
                s.rope.length = $Math.max(20, $Mathf.dst(v1.x, v1.y, s.ex, s.ey) * (s.phase == 0 ? 1.08 : 1.0));
                s.rope.step(v1.x, v1.y, s.ex, s.ey, 0.12);
                $Draw.z(Layer.flyingUnitLow - 1);
                for(let pass = 0; pass < 2; pass++){
                    Lines.stroke(pass == 0 ? 2.6 : 1.2, pass == 0 ? DARK : SILK);
                    for(let k = 0; k < s.rope.n; k++) Lines.line(s.rope.x[k], s.rope.y[k], s.rope.x[k + 1], s.rope.y[k + 1]);
                }
                if(s.phase > 0 && HEAD != null && HEAD.found()){
                    $Draw.color();
                    let a = $Angles.angle(v1.x, v1.y, s.ex, s.ey);
                    $Draw.rect(HEAD, s.ex, s.ey, HEAD.width * HEAD.scl(), HEAD.height * HEAD.scl(), a - 90);
                }
            }
        }
function $f11(e){ return (e.isGrounded() && !e.dead); }
})();
