const $Vars = Vars, $Mathf = Mathf;
const Waking = require("profiler").only(["singularity"]);       // v23.6: asleep while there is none on the map
let vis = require("vis");
// v4.9: the Singularity's Cascade. A burst-laser gatling that winds up very slowly while it has something to shoot
// (about 25 seconds from cold to full speed, its barrels visibly spinning faster). At full speed the armour shells
// beside the barrels swing open and the Collapse fires a gigantic sustained beam for five seconds; then the gun has
// to wind up again. The spool also bleeds off when the gun has nothing to fire at.
let kit = require("kit");
const SPOOL_UP = 1 / 1500, SPOOL_DOWN = 1 / 420;
let S = null;
let st = {};   // unit id -> {s, open, beam, u}
let strip = n => n.replace("synapse-", "");

Events.on(EventType.ContentInitEvent, () => { S = $Vars.content.unit("synapse-singularity"); });

Waking.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || S == null) return;
    $t1();
});

module.exports = {};
function $t1(){ try{ $b1(); }catch(err){ Log.err("[Synapse] singularity: " + err); } }
function $b1(){
        vis.ofType(S, $f2);
        for(let id in st){ let s = st[id]; if(s.u == null || s.u.dead || !s.u.isAdded()) delete st[id]; }
    }
function $f2(u){
            if(u.type != S || u.dead) return;
            let c = null, b = null;
            for(let i = 0; i < u.mounts.length; i++){
                let n = strip(u.mounts[i].weapon.name);
                if(n == "singularity-cascade") c = u.mounts[i];
                else if(n == "singularity-collapse") b = u.mounts[i];
            }
            if(c == null || b == null) return;
            let s = st[u.id] || (st[u.id] = {s: 0, open: 0, beam: 0, u: u});
            let firing = b.bullet != null && b.bullet.isAdded();
            if(firing){
                s.beam = 1;
                c.reload = Math.max(c.reload, c.weapon.reload);          // the gatling holds fire while the beam burns
            }else if(s.beam > 0){
                s.beam = 0; s.s = 0.1;                                    // spent: wind up again
            }else{
                let want = c.shoot && (u.isPlayer() || c.target != null);
                s.s = $Mathf.clamp(s.s + (want ? SPOOL_UP : -SPOOL_DOWN) * Time.delta);
            }
            c.warmup = firing ? 1 : s.s;                                  // spins the barrels and speeds the fire (fx.js SPOOL)
            // the shells open over the last stretch of the spool
            let openWant = firing ? 1 : $Mathf.clamp((s.s - 0.86) / 0.14);
            s.open = $Mathf.approachDelta(s.open, openWant, 0.03);
            b.warmup = s.open;
            // the beam follows the gatling
            b.aimX = c.aimX; b.aimY = c.aimY; b.rotate = true;
            b.rotation = c.rotation; b.targetRotation = c.rotation;
            if(!$Vars.net.client() && !firing && s.s >= 1 && s.open > 0.95 && b.reload <= 0){
                b.shoot = true;
                Effect.shake(8, 40, u.x, u.y);
                Fx.greenBomb.at(u.x + Angles.trnsx(u.rotation, u.hitSize * 0.6), u.y + Angles.trnsy(u.rotation, u.hitSize * 0.6));
            }else{
                b.shoot = firing;
            }
        }
