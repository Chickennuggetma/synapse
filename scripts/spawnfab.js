// v14.73: unit fabricators (UnitSpawnAbility) on Synapse units showed nothing while building - the ability draws its
// "under construction" ghost at the unit's draw depth before the body is finished, so the hull hides it, and the unit
// just popped out. This draws the build ghost (vanilla construct shader) again just above the body. Bosses untouched.
const $Vars = Vars;
(function(){
const vis = require("vis");    // v15.08 tools/visify.py: one shared unit walk per frame

const BOSSES = ["amalgam", "culmination", "warmonger", "harbinger", "worldforge", "gulpo", "warhammer", "paragrim",
    "ice-mage", "radiance", "burning-god", "francis", "apache", "octaplex", "err"];
let F = null, TYPES = new ObjectSet();
Events.on(EventType.ContentInitEvent, () => {
    $t1();
});
// (a function per ghost: rhino's loop `let`s share one binding, and Draw.draw runs the closure later)
function ghost(z, x, y, reg, rot, p, t){ Draw.draw(z, run($c3(x, y, reg, rot, p, t))); }
Events.run(Trigger.draw, () => {
    if(F == null || TYPES.size == 0) return;
    $t2();
});
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] spawnfab init: " + e); } }
function $b1(){
        F = java.lang.Class.forName("mindustry.entities.abilities.UnitSpawnAbility", true, $Vars.mods.getClass().getClassLoader()).getDeclaredField("timer"); F.setAccessible(true);
        $Vars.content.units().each(cons($f4));
    }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){
        vis.eachOf("spawnfab", $f5, $f6);
    }
function $c3(x, y, reg, rot, p, t){ return () => Drawf.construct(x, y, reg, rot, p, 1, t); }
function $f4(t){
            if(t.minfo == null || t.minfo.mod == null || t.minfo.mod.name != "synapse" || t.name.indexOf("synapse-spar-") == 0) return;     // v18.8: young Spar grow unseen, a flat outline does not go with their bodies
            let n = t.name.replace("synapse-", "");
            for(let i = 0; i < BOSSES.length; i++) if(n.indexOf(BOSSES[i]) == 0) return;
            for(let i = 0; i < t.abilities.size; i++) if(t.abilities.get(i) instanceof UnitSpawnAbility){ TYPES.add(t); return; }
        }
function $f5(t){ return (TYPES.contains(t)); }
function $f6(u){
            if(!TYPES.contains(u.type) || u.dead || u.inFogTo($Vars.player.team())) return;
            let z = (u.isFlying() ? (u.type.lowAltitude ? Layer.flyingUnitLow : Layer.flyingUnit) : u.type.groundLayer) + Mathf.clamp(u.type.hitSize / 4000, 0, 0.01) + 0.004;
            for(let i = 0; i < u.abilities.length; i++){
                let ab = u.abilities[i];
                if(!(ab instanceof UnitSpawnAbility) || !Units.canCreate(u.team, ab.unit)) continue;
                let t = F.getFloat(ab), p = Mathf.clamp(t / ab.spawnTime);
                if(p <= 0.01) continue;
                let x = u.x + Angles.trnsx(u.rotation, ab.spawnY, ab.spawnX), y = u.y + Angles.trnsy(u.rotation, ab.spawnY, ab.spawnX);
                ghost(z, x, y, ab.unit.fullIcon, u.rotation - 90, p, t);
            }
        }
})();
