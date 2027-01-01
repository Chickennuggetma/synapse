// v9.4: boss behaviour. The Warmonger boosts into the air when it is computer-controlled and walls or terrain block
// its way (players boost it themselves with the boost key), and drops back down when the way is clear.
const $Vars = Vars;
const Waking = require("profiler").only(["warmonger"]);       // v23.6: asleep while there is none on the map
let vis = require("vis");
let W = null, tmp = new Vec2(), upT = {};
Events.on(EventType.ContentInitEvent, () => { W = $Vars.content.unit("synapse-warmonger"); });
Events.on(EventType.WorldLoadEvent, () => { upT = {}; });

function blocked(u){
    if(u.onSolid()) return true;
    if(u.vel.len() < 0.08) return false;          // standing still (fighting): stay grounded, mechs cannot shoot while boosting
    let reach = u.hitSize * 0.5 + 24, ang = u.vel.angle();
    for(let d = u.hitSize * 0.3; d <= reach; d += 8){
        for(let side = -1; side <= 1; side++){
            tmp.trns(ang, d).add(Angles.trnsx(ang + 90, side * u.hitSize * 0.35), Angles.trnsy(ang + 90, side * u.hitSize * 0.35));
            let t = $Vars.world.tileWorld(u.x + tmp.x, u.y + tmp.y);
            if(t == null || t.solid() || t.floor().isDeep()) return true;
        }
    }
    return false;
}

Waking.run(Trigger.update, () => {
    if(W == null || !$Vars.state.isPlaying()) return;
    $t1();
});
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] boss: " + e); } }
function $b1(){
        vis.ofType(W, $f2);
    }
function $f2(u){
            if(u.dead || u.isPlayer()) return;
            let up = upT[u.id] || 0;
            if(blocked(u)) up = 90;                   // stay up a moment past the obstacle
            else if(up > 0) up -= Time.delta;
            upT[u.id] = up;
            u.updateBoosting(up > 0);
        }
