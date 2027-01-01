// v15.09: power nodes with a job of their own (user).
//  * Reinforced (1x1) and Heavy (2x2) Power Nodes make a little power.
//  * Phase (1x1) and Quantum (2x2) Power Nodes wrap themselves in a small force field and slowly repair themselves, for a
//    tiny amount of power. Same rules as a vanilla Force Projector: absorbs bullets, breaks when overloaded, comes back.
// The blocks are made here before the json is parsed; content/blocks/<name>.hjson (no "type") fills them in.
// Power nodes are never updated by the engine, so one loop here serves every shielded node.
const $Math = Math, $Lines = Lines, $Draw = Draw, $Vars = Vars;
(function(){
const GEN = {"reinforced-power-node": 0.04, "heavy-power-node": 0.25};                       // power per tick
// radius (units), shield health, regeneration per tick, power per tick, repair (share of max health per second)
const FIELD = {"phase-power-node": {r: 20, hp: 250, regen: 0.5, use: 0.05, heal: 0.015}, "quantum-power-node": {r: 32, hp: 900, regen: 1.5, use: 0.15, heal: 0.015}};
const NB = PowerNode.PowerNodeBuild;
const S = {};                                                // building id -> {left, broken, scl, hit}
let shielded = [], healT = 0, warned = false;
const st = (b, f) => S[b.id] || (S[b.id] = {left: f.hp, broken: false, scl: 0, hit: 0});
const oops = e => { if(!warned){ warned = true; Log.err("[Synapse] power node fields: " + e); } };

for(let n in GEN){ (function(name, amount){
    let blk = extend(PowerNode, name, {
        setStats(){ this.super$setStats(); this.stats.add(Stat.basePowerGeneration, amount * 60, StatUnit.powerSecond); }
    });
    blk.outputsPower = true;
    blk.buildType = prov($c3(blk, amount));
})(n, GEN[n]); }

for(let n in FIELD){ (function(name, f){
    let blk = extend(PowerNode, name, {
        setStats(){
            this.super$setStats();
            this.stats.add(Stat.shieldHealth, f.hp, StatUnit.none);
            this.stats.add(Stat.range, f.r / 8, StatUnit.blocks);
            this.stats.add(Stat.repairTime, $Math.round(1 / f.heal), StatUnit.seconds);
        },
        setBars(){
            this.super$setBars();
            this.addBar("shield", func($c4(f)));
        },
        drawPlace(x, y, rotation, valid){
            this.super$drawPlace(x, y, rotation, valid);
            $Lines.stroke(1); $Draw.color($Vars.player.team().color);
            $Lines.poly(x * 8 + this.offset, y * 8 + this.offset, 6, f.r, 0); $Draw.color();
        }
    });
    blk.consumePower(f.use);
    blk.consumesPower = true;
    blk.buildType = prov($c5(blk));
    shielded.push({b: blk, f: f});
})(n, FIELD[n]); }

function each(fn){
    $Vars.state.teams.present.each(cons($c6(fn)));
}
Events.on(EventType.WorldLoadEvent, () => { for(let k in S) delete S[k]; });
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t1();
});
Events.run(Trigger.draw, () => {
    if($Vars.state.isMenu()) return;
    $t2();
});
module.exports = {GEN: GEN, FIELD: FIELD, state: S};
function $t1(){ try{ $b1(); }catch(e){ oops(e); } }
function $b1(){
        let bullets = Groups.bullet.size() > 0, dt = Time.delta, heal = false;
        if((healT += dt) >= 60){ healT = 0; heal = !$Vars.net.client(); }
        each((b, f) => {
            let s = st(b, f), on = b.power.status > 0.05;
            if(!b.shouldConsumePower) b.shouldConsumePower = true;
            s.left = $Math.min(f.hp, s.left + f.regen * dt * (s.broken ? 0.7 : 1) * b.power.status);
            if(s.broken && s.left >= f.hp) s.broken = false;
            s.scl = Mathf.lerpDelta(s.scl, on && !s.broken ? 1 : 0, 0.08);
            if(s.hit > 0) s.hit -= 0.2 * dt;
            if(heal && on && b.damaged()) b.heal(b.maxHealth * f.heal * b.power.status);
            if(!bullets || s.broken || s.scl < 0.2) return;
            let r = f.r * s.scl, team = b.team, x = b.x, y = b.y;
            Groups.bullet.intersect(x - r, y - r, r * 2, r * 2, cons($c7(s, team, x, y, r)));
        });
    }
function $t2(){ try{ $b2(); }catch(e){ oops(e); } }
function $b2(){
        let cam = Core.camera, w = cam.width / 2 + 40, h = cam.height / 2 + 40, anim = $Vars.renderer.animateShields;
        each($c8(cam, w, h, anim));
        $Draw.reset();
    }
function $c3(blk, amount){ return () => extend(NB, blk, {getPowerProduction(){ return amount; }}); }
function $c4(f){ return b => new Bar(prov($f9), prov($f10),
                floatp($c11(b, f))); }
function $c5(blk){ return () => extend(NB, blk, {
        // never updated, so the engine never marks it as drawing power: say so whenever it joins a grid
        updateProximity(){ this.super$updateProximity(); this.shouldConsumePower = true; },
        onRemoved(){ this.super$onRemoved(); delete S[this.id]; }
    }); }
function $c6(fn){ return d => shielded.forEach($c12(d, fn)); }
function $c7(s, team, x, y, r){ return u => {
                if(s.broken || u.team == team || !u.type.absorbable || !Intersector.isInRegularPolygon(6, x, y, r, 0, u.x, u.y)) return;
                u.absorb(); Fx.absorb.at(u.x, u.y);
                s.hit = 1; s.left -= u.type.shieldDamage(u);
                if(s.left <= 0){ s.left = 0; s.broken = true; Fx.shieldBreak.at(x, y, r, team.color); Sounds.shieldBreakSmall.at(x, y); }
            }; }
function $c8(cam, w, h, anim){ return (b, f) => {
            let s = S[b.id];
            if(s == null || s.broken || s.scl < 0.02 || $Math.abs(b.x - cam.position.x) > w || $Math.abs(b.y - cam.position.y) > h) return;
            let r = f.r * s.scl, hit = Mathf.clamp(s.hit);
            $Draw.color(b.team.color, Color.white, hit);
            if(anim){ $Draw.z(Layer.shields + 0.001 * hit); Fill.poly(b.x, b.y, 6, r, 0); }
            else{ $Draw.z(Layer.shields); $Lines.stroke(1.5); $Draw.alpha(0.09 + 0.08 * hit); Fill.poly(b.x, b.y, 6, r, 0); $Draw.alpha(1); $Lines.poly(b.x, b.y, 6, r, 0); }
        }; }
function $f9(){ return (Core.bundle.get("stat.shieldhealth")); }
function $f10(){ return (Pal.accent); }
function $c11(b, f){ return () => { let s = st(b, f); return s.broken ? 0 : s.left / f.hp; }; }
function $c12(d, fn){ return o => {
        let list = d.getBuildings(o.b);
        for(let i = 0; i < list.size; i++) fn(list.get(i), o.f);
    }; }
})();
