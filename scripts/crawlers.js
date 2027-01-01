const $EventType = EventType, $Vars = Vars, $Fx = Fx, $Mathf = Mathf;
let vis = require("vis");
// v5.0: Crawler-tree effects.
//  * Wither (Broodmother's Blight mortars): withered units look sickly (a blighted tint over their sprite, using the
//    game's own drowning tint), and rot for 0.2% of their max health per second on top of the status damage.
//  * Blight mortar impacts shut down enemy menders (mend projectors and regen projectors) within 12 tiles for
//    12 seconds; they crackle while disabled and come back on by themselves.
let kit = require("kit");
const KNOCKOUT = 60 * 12, RADIUS = 96;
let WITHER = null, TINT = null;
let disabled = new ObjectMap();     // building -> ticks left
const BLIGHT = Color.valueOf("9aa04a");
let strip = n => n.replace("synapse-", "");

Events.on($EventType.ContentInitEvent, () => {
    $t1();
});

// v23.2: a mender that was saved while it was shut down stayed shut down for good
Events.on($EventType.ResetEvent, () => disabled.clear());
Events.on($EventType.WorldLoadEvent, () => { disabled.clear(); if($Vars.net.client()) return; Groups.build.each(cons($f3)); });
function isMender(bl){ return bl.block instanceof MendProjector || bl.block instanceof RegenProjector; }

function blight(x, y, team){
    $Fx.sapExplosion.at(x, y);
    if($Vars.net.client()) return;
    $Vars.indexer.allBuildings(x, y, RADIUS, cons($c4(team)));
}

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying()) return;
    $t2();
});

module.exports = {};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] crawlers init: " + e); } }
function $b1(){
        WITHER = $Vars.content.statusEffect("synapse-wither");
        TINT = Blocks.moss.asFloor();
        let b = $Vars.content.unit("synapse-broodmother");
        if(b != null) b.weapons.each(cons($f5));
    }
function $t2(){ try{ $b2(); }catch(err){ Log.err("[Synapse] crawlers: " + err); } }
function $b2(){
        if(disabled.size > 0){
            let done = [], ks = disabled.keys().toSeq();
            for(let i = 0; i < ks.size; i++){
                let bl = ks.get(i), t = disabled.get(bl) - Time.delta;
                if(t <= 0 || !bl.isValid()){ done.push(bl); continue; }
                disabled.put(bl, t);
                bl.enabled = false;
                if($Mathf.chanceDelta(0.08)) $Fx.hitLaserColor.at(bl.x + $Mathf.range(bl.block.size * 4), bl.y + $Mathf.range(bl.block.size * 4), $Mathf.random(360), BLIGHT);
            }
            done.forEach($f6);
        }
        if(WITHER != null){
            let server = !$Vars.net.client();
            vis.sick($c7(server));
        }
    }
function $f3(b){ if(!b.enabled && isMender(b)) b.enabled = true; }
function $c4(team){ return bl => {
        if(bl.team == team || !isMender(bl)) return;
        if(!disabled.containsKey(bl)) $Fx.unitCapKill.at(bl.x, bl.y);
        bl.enabled = false;
        disabled.put(bl, KNOCKOUT);
    }; }
function $f5(w){
            if(strip(w.name) == "broodmother-hive") kit.onDespawn(w.bullet, $f8);
        }
function $f6(bl){ disabled.remove(bl); if(bl.isValid()){ bl.enabled = true; $Fx.healBlockFull.at(bl.x, bl.y, bl.block.size, BLIGHT, bl.block); } }
function $c7(server){ return u => {
                if(u.dead || !u.hasEffect(WITHER)) return;
                // sickly: the drowning tint, coloured by a blighted floor
                u.lastDrownFloor = TINT;
                u.drownTime = Math.max(u.drownTime, 0.42);
                if(server) u.damageContinuousPierce(u.maxHealth * 0.002 / 60);
            }; }
function $f8(x, y, type, team){ return (blight(x, y, team)); }
