const $Vars = Vars, $Time = Time, $Groups = Groups, $Draw = Draw, $Lines = Lines;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.66: the Hypernova projects a force field around the strongest friendly units near it - up to MAXN of them, chosen
// by maximum health (another Hypernova's charges are skipped, so two Hypernovas cover six allies). Each field is a hex
// bubble that eats enemy projectiles, with its own HP that regenerates; when it breaks it is down for CD ticks. A faint
// tether shows which Hypernova holds which field.
(function(){
const RANGE = 480, MAXN = 3, HP = 120000, REGEN = 1500, CD = 420, PICK = 45;
// v14.72: the Chiliagon projects the same fields - on up to 6 allies, stronger ones, from further away
const CFG = {"synapse-hypernova": {range: RANGE, n: MAXN, hp: HP, regen: REGEN}, "synapse-chiliagon": {range: 720, n: 6, hp: 250000, regen: 3000}};
let HT = null, TS = new ObjectMap();
let H = {};      // hypernova id -> {pick, t: [unit ids]}
let F = {};      // shielded unit id -> {hp, cd, fl, by, seen}
const col = new Color();
Events.on(EventType.ContentInitEvent, () => { for(let n in CFG){ let t = $Vars.content.unit(n); if(t != null){ TS.put(t, CFG[n]); HT = t; } } });
function rad(a){ return a.hitSize * 0.75 + 18; }

Events.run(Trigger.update, () => {
    if(HT == null || $Vars.state.isPaused()) return;
    $t1();
});

Events.run(Trigger.draw, () => {
    if(HT == null) return;
    $t2();
});
Events.on(EventType.WorldLoadEvent, () => { H = {}; F = {}; });
module.exports = {fields: () => F, hypers: () => H, HP: HP};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] hyperfield: " + e); } }
function $b1(){
        let seen = {};
        vis.of("hyperfield", $f3, $c4(seen));
        for(let id in H) if(!seen[id]) delete H[id];
        for(let id in F) if($Time.time - F[id].seen > 12) delete F[id];
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] hyperfield draw: " + e); } }
function $b2(){
        for(let id in F){
            let f = F[id]; if(f.cd > 0 || $Time.time - f.seen > 4) continue;
            let a = $Groups.unit.getByID(+id), u = $Groups.unit.getByID(f.by);
            if(a == null || u == null) continue;
            let r = rad(a);
            // tether
            $Draw.z(Layer.flyingUnit + 0.5);
            $Draw.color(Pal.heal, 0.35);
            $Lines.stroke(1.4);
            $Lines.line(u.x, u.y, a.x, a.y);
            // the bubble (vanilla force-field look)
            $Draw.z(Layer.shields);
            col.set(u.team.color).lerp(Color.white, Mathf.clamp(f.fl * 0.7));
            $Draw.color(col);
            if($Vars.renderer.animateShields){
                Fill.poly(a.x, a.y, 6, r, $Time.time * 0.3);
            }else{
                $Lines.stroke(1.5);
                $Draw.alpha(0.09 + 0.1 * f.fl);
                Fill.poly(a.x, a.y, 6, r, $Time.time * 0.3);
                $Draw.alpha(1);
                $Lines.poly(a.x, a.y, 6, r, $Time.time * 0.3);
            }
            $Draw.reset();
        }
    }
function $f3(t){ return (TS.get(t) != null); }
function $c4(seen){ return u => {
            let K = TS.get(u.type);
            if(K == null || u.dead) return;
            seen[u.id] = 1;
            let s = H[u.id] || (H[u.id] = {pick: 0, t: []});
            if((s.pick -= $Time.delta) <= 0){
                s.pick = PICK;
                let c = [];
                Units.nearby(u.team, u.x, u.y, K.range, cons($c5(u, c)));
                c.sort($f6);
                s.t = c.slice(0, K.n).map($f7);
            }
            for(let i = 0; i < s.t.length; i++){
                let a = $Groups.unit.getByID(s.t[i]);
                if(a == null || a.dead || !a.within(u, K.range * 1.15)) continue;
                let f = F[a.id] || (F[a.id] = {hp: K.hp, cd: 0, fl: 0, by: u.id, seen: 0});
                f.by = u.id; f.seen = $Time.time;
                f.fl = Math.max(0, f.fl - $Time.delta / 20);
                if(f.cd > 0){ f.cd -= $Time.delta; if(f.cd <= 0) f.hp = K.hp * 0.3; continue; }
                f.hp = Math.min(K.hp, f.hp + K.regen * $Time.delta / 60);
                if($Vars.net.client()) continue;
                let r = rad(a);
                $Groups.bullet.intersect(a.x - r, a.y - r, r * 2, r * 2, cons($c8(f, u, a, r)));
            }
        }; }
function $c5(u, c){ return a => {
                    if(a == u || a.dead || !a.isAdded()) return;
                    let f = F[a.id];
                    if(f != null && f.by != u.id && $Time.time - f.seen < 10) return;    // held by another Hypernova
                    c.push(a);
                }; }
function $f6(p, q){ return (q.maxHealth - p.maxHealth); }
function $f7(a){ return (a.id); }
function $c8(f, u, a, r){ return b => {
                    if(f.cd > 0 || b.team == u.team || !b.type.absorbable || !b.within(a, r)) return;
                    f.hp -= b.damage + b.type.splashDamage * 0.5; require("shieldsense").hit(a, b.damage + b.type.splashDamage * 0.5);
                    f.fl = 1;
                    b.absorb();
                    if(f.hp <= 0){ f.cd = CD; Fx.shieldBreak.at(a.x, a.y, r, u.team.color); }
                }; }
})();
