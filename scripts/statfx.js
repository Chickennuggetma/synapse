// v8.3: the special behaviour of the new status effects (gen_v89 defines them and hands them to each line's weapons).
//   Magnetized  - magnetized units of one team are dragged toward each other into a clump.
//   Choking     - every second a choking unit passes it to the nearest ally that isn't choking (within 4 tiles).
//   Marked      - a red sniper reticle hangs over marked units.
//   Irradiated  - an irradiated unit bursts with radiation when it dies, hurting its allies within 5 tiles.
//   Parasitized - applied by Spar bites and spit; when the victim dies, a Spar Mite hatches out for the Spar.
//   SWOON       - Gulpo's bite. The screen fades to black for 2 seconds to the sound of sounds/swoon.ogg; when it
//                 comes back (instantly, no fade) every swooning unit is dead. All other sound and music are cut while it is black.
//                 Swoons are batched: one blackout, then a quiet spell of
//                 10 s before the next, while new victims stay paralysed (the status stops them moving or shooting).
// Also: script-driven attacks apply their line's status (orbital strikes irradiate, forge smites scorch, Strike-line
// carpet bombs concuss); see orbitals.js, forge.js and strike.js.
let vis = require("vis"), kit = require("kit");
let S = {};
const NAMES = ["magnetized", "choking", "marked", "irradiated", "parasitized", "swoon", "concussed", "scorched"];
let parasiteTeam = {};               // unit id -> Spar team id that parasitized it
let irradiated = {};                 // unit id -> time it was last seen irradiated (statuses are cleared before UnitDestroyEvent)
let swoonQ = {};                     // unit id -> true, waiting for the next blackout
let black = {t: -1, len: 120, next: 0, killed: false};
// v8.3.1: during a blackout every other sound and the music are cut; the clip plays on a bus of its own
let ownBus = null, muted = false;
function swoonBus(){
    if(ownBus == null){ ownBus = new AudioBus(); ownBus.play(); }
    return ownBus;
}
function mute(on){
    if(Vars.headless) return;
    try{
        if(on){ Core.audio.soundBus.setVolume(0); Core.audio.musicBus.setVolume(0); }
        else if(muted){ Core.audio.soundBus.setVolume(1); Core.audio.musicBus.setVolume(1); }
        muted = on;
    }catch(e){}
}
let timer = 0, tmp = new Vec2();
const RED = Color.valueOf("ff4a3c"), RAD = Color.valueOf("b8ff5a");

const radBurst = new Effect(40, 200, cons(e => {
    Draw.color(RAD, Color.white, e.fin()); Lines.stroke(3 * e.fout()); Lines.circle(e.x, e.y, e.rotation * e.finpow());
    Draw.alpha(0.3 * e.fout()); Fill.circle(e.x, e.y, e.rotation * e.finpow()); Draw.reset();
}));
const hatch = new Effect(40, cons(e => {
    Draw.color(Color.valueOf("c84a5a"));
    for(let i = 0; i < 8; i++){ let a = Mathf.randomSeed(e.id + i, 360), d = e.finpow() * 14; Fill.circle(e.x + Angles.trnsx(a, d), e.y + Angles.trnsy(a, d), 2.4 * e.fout()); }
    Draw.reset();
}));

function has(u, k){ return S[k] != null && u.hasEffect(S[k]); }
function pid0(u){ return parasiteTeam[u.id] != null && !has(u, "parasitized"); }   // cured or expired
function isSpar(team){ return team != null && team.id >= 13 && team.id <= 16; }

Events.on(EventType.ContentInitEvent, () => { NAMES.forEach(n => S[n] = Vars.content.statusEffect("synapse-" + n)); });
Events.on(EventType.WorldLoadEvent, () => { parasiteTeam = {}; irradiated = {}; swoonQ = {}; black.t = -1; black.next = 0; mute(false); });
Events.on(EventType.ResetEvent, () => { black.t = -1; mute(false); });

// Spar bites parasitize
require("kit").onDamageF("statfx", {bulletTeams: [13, 14, 15, 16]}, e => {
    try{
        let b = e.bullet, u = e.unit;
        if(b == null || u == null || u.dead || !isSpar(b.team) || isSpar(u.team) || S.parasitized == null) return;
        if(u.type.immunities.contains(S.parasitized)) return;
        u.apply(S.parasitized, 600); parasiteTeam[u.id] = b.team.id;
    }catch(err){}
});

Events.on(EventType.UnitDestroyEvent, e => {
    try{
        let u = e.unit;
        if(u == null) return;
        let pid = parasiteTeam[u.id], irr = irradiated[u.id] != null && Time.time - irradiated[u.id] < 30;
        delete parasiteTeam[u.id]; delete irradiated[u.id]; delete swoonQ[u.id];
        if(Vars.net.client()) return;
        if(irr || has(u, "irradiated")){
            radBurst.at(u.x, u.y, 40);
            let dmg = Math.max(20, u.maxHealth * 0.08);
            Units.nearby(u.team, u.x, u.y, 40, cons(o => { if(o != u && !o.dead) o.damage((dmg) * 0.95 /*v86*/); }));
        }
        if(pid != null && !u.isFlying() && Vars.state.tick / 60 >= parseFloat(String(Vars.state.rules.tags.get("synapse-grace", "0")))){   // v23.3: not in a level's quiet minutes
            let mite = Vars.content.unit("synapse-spar-mite");
            if(mite != null && Vars.world.floorWorld(u.x, u.y) != null && !Vars.world.floorWorld(u.x, u.y).isDeep()){
                mite.spawn(Team.get(pid), u.x, u.y); hatch.at(u.x, u.y);
            }
        }
    }catch(err){ Log.err("[Synapse] statfx death: " + err); }
});

Events.run(Trigger.update, () => {
    if(!Vars.state.isPlaying() || S.swoon == null) return;
    try{
        let tick = (timer += Time.delta) >= 10;
        if(tick) timer = 0;
        // swoon: collect victims, run the blackout
        vis.all(u => { if(u.hasEffect(S.swoon) && !swoonQ[u.id]){ swoonQ[u.id] = true; u.vel.setZero(); } });
        let any = false; for(let k in swoonQ){ any = true; break; }
        if(black.t < 0 && any && Time.time >= black.next){
            black.t = 0; black.killed = false; black.next = Time.time + 600;
            mute(true);
            if(!Vars.headless) try{ let snd = kit.sound("swoon"); snd.play(1, 1, 0, false, false, swoonBus()); }catch(e){}
        }
        if(black.t >= 0){
            black.t += Time.delta;
            mute(true);
            if(black.t >= black.len){                                   // v8.3.1: the lights snap straight back on
                if(!Vars.net.client()) for(let k in swoonQ){ let u = Groups.unit.getByID(Number(k)); if(u != null && !u.dead){ u.shield = 0; u.health = 0; u.kill(); } }
                swoonQ = {};
                black.t = -1;
                mute(false);
            }
        }
        if(!tick || Vars.net.client()) return;
        // magnetized clumping and choking spread (every 10 ticks)
        let mags = {};
        vis.all(u => {
            if(has(u, "irradiated")) irradiated[u.id] = Time.time;
            if(pid0(u)) delete parasiteTeam[u.id];
            if(has(u, "magnetized")){ let a = mags[u.team.id] || (mags[u.team.id] = []); a.push(u); }
            if(has(u, "choking") && Mathf.chance(1 / 6) && u.getDuration(S.choking) > 60){
                let best = null, bd = 32 * 32;
                Units.nearby(u.team, u.x, u.y, 32, cons(o => { if(o != u && !o.dead && !o.hasEffect(S.choking)){ let d = o.dst2(u); if(d < bd){ bd = d; best = o; } } }));
                if(best != null) best.apply(S.choking, Math.min(180, u.getDuration(S.choking)));
            }
        });
        for(let t in mags){
            let a = mags[t]; if(a.length < 2) continue;
            for(let i = 0; i < a.length; i++){
                let u = a[i], cx = 0, cy = 0, n = 0;
                for(let j = 0; j < a.length; j++){ let o = a[j]; if(o != u && o.within(u, 96)){ cx += o.x; cy += o.y; n++; } }
                if(n == 0) continue;
                tmp.set(cx / n - u.x, cy / n - u.y).limit(1).scl(Math.min(2.4, 40 / (u.hitSize + 8)));
                u.vel.add(tmp);
            }
        }
    }catch(e){ Log.err("[Synapse] statfx: " + e); }
});

// the blackout overlay, drawn over the whole screen including the UI
let overlay = null;
Events.on(EventType.ClientLoadEvent, () => {
    overlay = extend(Element, {
        draw(){
            if(black.t < 0) return;
            let t = black.t, a = t < 12 ? t / 12 : 1;
            Draw.color(0, 0, 0, a);
            Fill.crect(0, 0, Core.graphics.getWidth(), Core.graphics.getHeight());
            Draw.reset();
        }
    });
    overlay.touchable = Touchable.disabled;
    overlay.setFillParent(true);
    Core.scene.add(overlay);
});
Events.run(Trigger.update, () => { if(overlay != null && black.t >= 0) overlay.toFront(); });
Events.run(Trigger.draw, () => { if(black.t >= 0) mute(true); });   // re-assert after anything that resets bus volumes this frame

// marked reticle and irradiated glow
Events.run(Trigger.draw, () => {
    if(S.marked == null) return;
    try{
        vis.each(u => {
            if(u.hasEffect(S.marked)){
                let r = u.hitSize * 0.9 + 6, sp = Time.time * 2;
                Draw.z(Layer.flyingUnit + 1); Draw.color(RED, 0.85); Lines.stroke(1.4);
                Lines.circle(u.x, u.y, r);
                for(let k = 0; k < 4; k++) Lines.lineAngle(u.x + Angles.trnsx(sp + k * 90, r - 3), u.y + Angles.trnsy(sp + k * 90, r - 3), sp + k * 90, 7);
            }
            if(!Vars.state.isPaused() && u.hasEffect(S.irradiated) && Mathf.chanceDelta(0.08)) Fx.smeltsmoke.at(u.x + Mathf.range(u.hitSize / 2), u.y + Mathf.range(u.hitSize / 2), RAD);
        });
        Draw.reset();
    }catch(e){}
});

module.exports = {muted: () => muted, S: S, swoon: u => { if(S.swoon != null && u != null && !u.dead) u.apply(S.swoon, 900); }};
