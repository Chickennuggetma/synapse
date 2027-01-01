// v8.9: the Medic line (Salve..Elysium), ground support mechs with no weapons. Their abilities (gen_v94) heal units,
// recharge shields, raise force fields, overclock allies and project arc shields; this module adds:
//   * block mending: every 2 s each medic heals damaged friendly blocks around it (tiers 1-4 at half strength).
//     Blocks under heal suppression (Overgrown, enemy suppression fields) are skipped.
//   * an AI for computer-controlled teams: medics shadow the army, going to the most hurt ally with weapons nearby
//     and staying a little behind it, instead of walking at the enemy. On a player's team they take orders as usual.
//   * the healing nerf for the vanilla support lines (Nova..Corvus, Retusa..Navanax): heal shots, repair and energy
//     fields heal at 60%, shield-regen fields at 70% (the modded lines were scaled the same way in gen_v94).
const $Time = Time, $Math = Math, $Vars = Vars, $UnitTypes = UnitTypes;
let vis = require("vis"), tiers = require("tiers");
const NAMES = ["salve", "balm", "tonic", "remedy", "buttress", "panacea", "aegis", "sanctum", "haven", "elysium"];
const HEALC = Color.valueOf("84f491");
let types = [], tierOf = new ObjectMap(), acc = 0;

let HIT = [8, 10, 13, 18, 24, 36, 44, 54, 71.3, 92.9];          // v9.0: sized like the Dagger tree (gen_v94)
function radius(t){ return 60 + 12 * t + HIT[t] * 0.6; }
function blockPct(t){ return 0.01 + 0.009 * t; }

function makeAI(){
    let ai = extend(AIController, {
        updateMovement(){
            let u = this.unit;
            if(u == null) return;
            let m = this.med || (this.med = {next: 0, target: null});
            if($Time.time >= m.next || m.target == null || !m.target.isValid() || m.target.dead){
                m.next = $Time.time + 40 + $Math.random() * 20;
                let best = null, bs = -1e9, near = null, nd = 1e12;
                Units.nearby(u.team, u.x, u.y, 480, cons(o => {
                    if(o == u || o.dead || o.type.weapons.isEmpty() || o.type instanceof MissileUnitType) return;
                    let d = o.dst2(u);
                    if(d < nd){ nd = d; near = o; }
                    let s = (1 - o.healthf()) * 3 + $Math.min(1.5, o.hitSize / 40) - $Math.sqrt(d) / 480;
                    if(s > bs){ bs = s; best = o; }
                }));
                m.target = best != null ? best : near;
                if(m.target == null) m.target = u.closestCore();
            }
            let t = m.target;
            if(t == null) return;
            let tier = tierOf.get(u.type) || 0, hs = t.hitSize === undefined ? 24 : t.hitSize;
            this.moveTo(t, radius(tier) * 0.45 + hs / 2 + u.hitSize / 2);
            if(u.vel.len() < 0.05) u.lookAt(t); else this.faceMovement();
        },
        updateTargeting(){ this.super$updateTargeting(); }       // v14.23: its signature guns aim at foes while it heals
    });
    return ai;
}

function nerfBullet(b, seen, depth){
    if(b == null || depth > 3 || seen.contains(b)) return;
    seen.add(b);
    if(b.healPercent > 0) b.healPercent *= 0.6;
    if(b.healAmount > 0) b.healAmount *= 0.6;
    nerfBullet(b.fragBullet, seen, depth + 1);
    nerfBullet(b.intervalBullet, seen, depth + 1);
}

Events.on(EventType.ContentInitEvent, () => {
    $t1();
});

// block mending
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client() || types.length == 0) return;
    if((acc += $Time.delta) < 120) return;
    acc = 0;
    $t2();
});

module.exports = {names: NAMES, types: types};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] medic init: " + e); } }
function $b1(){
        NAMES.forEach($f3);
        let seen = new ObjectSet();
        [$UnitTypes.nova, $UnitTypes.pulsar, $UnitTypes.quasar, $UnitTypes.vela, $UnitTypes.corvus,
         $UnitTypes.retusa, $UnitTypes.oxynoe, $UnitTypes.cyerce, $UnitTypes.aegires, $UnitTypes.navanax].forEach($c4(seen));
    }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] medic: " + e); } }
function $b2(){
        vis.ofTypes(types, $f5);
    }
function $f3(n, i){
            let t = $Vars.content.unit("synapse-" + n);
            if(t == null) return;
            types.push(t); tierOf.put(t, i);
            t.aiController = prov($f6);
        }
function $c4(seen){ return u => {
            u.weapons.each(cons($c7(seen)));
            u.abilities.each(cons($f8));
        }; }
function $f5(u){
            let t = tierOf.get(u.type) || 0, pct = blockPct(t) * (tiers.basic(u) ? 0.5 : 1), any = false;
            $Vars.indexer.eachBlock(u.team, u.x, u.y, radius(t), boolf($f9), cons(b => {
                b.heal(b.maxHealth * pct);
                Fx.healBlockFull.at(b.x, b.y, b.block.size, HEALC, b.block);
                any = true;
            }));
            if(any) Fx.healWaveDynamic.at(u.x, u.y, radius(t), HEALC);
        }
function $f6(){ return (makeAI()); }
function $c7(seen){ return w => nerfBullet(w.bullet, seen, 0); }
function $f8(a){
                if(a instanceof RepairFieldAbility) a.amount *= 0.6;
                else if(a instanceof EnergyFieldAbility) a.healPercent *= 0.6;
                else if(a instanceof ShieldRegenFieldAbility) a.amount *= 0.7;
            }
function $f9(b){ return (b.damaged() && !b.isHealSuppressed()); }
