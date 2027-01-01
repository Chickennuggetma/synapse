const $EventType = EventType, $Vars = Vars, $Core = Core, $Time = Time, $Draw = Draw, $Math = Math;
let vis = require("vis");
// v7.3: Gulpo, a joke boss. It plays its own song (sounds/gulpo-song.ogg, 150 BPM, 12.8 s) on a loop while it lives
// and chomps on every beat: the mouth opens through the beat and snaps shut on it, biting whatever is in front.
// It cannot be built; it is added to every map's waves on wave 1000, and can be spawned by commands.
let kit = require("kit");
let war = require("sparwar");
// v23.5 (user): one Gulpo in ten sings the metal version instead (180 BPM, 280 beats). Which one he is stands in unit.flag (1 normal, 2 metal), so saves and other players know it.
let metal = null; const METAL = {beat: 20, song: 5600, one: 0.1};
const BEAT = 24, SONG = 768;          // ticks: 0.4 s per beat, 32 beats
let swayG = new Vec2(), type = null, song = null, mouth = null, st = {}, tmp = new Vec2();

Events.on($EventType.ContentInitEvent, () => { type = $Vars.content.unit("synapse-gulpo"); });
Events.on($EventType.ClientLoadEvent, () => {
    $t1();
    mouth = $Core.atlas.find("synapse-gulpo-mouth");
});

// wave 1000 on every map
// (other scripts and the server can replace the spawn list after the world loads, so this is re-checked now and then)
let ensureT = 0;
function ensure(){
    return $t2();
}
Events.on($EventType.WorldLoadEvent, () => { stopAll(); ensure(); });
Events.on($EventType.PlayEvent, () => ensure());

function stopAll(){ for(let k in st){ $t3(k); } st = {}; }
function phase(s){ return (($Time.time - s.start) % s.beat) / s.beat; }
function mouthPos(u, out){ return out.trns(u.rotation, u.hitSize * 0.3).add(u.x, u.y).add(kit.sway(u, swayG)); }

Events.run(Trigger.update, () => {
    if(type == null || $Vars.state.isMenu()) return;
    if((ensureT += $Time.delta) > 300){ ensureT = 0; ensure(); }
    $t4();
});
Events.on($EventType.ResetEvent, () => stopAll());

Events.run(Trigger.draw, () => {
    if(type == null || mouth == null || !mouth.found()) return;
    $t5();
});

module.exports = {state: () => st, METAL: METAL};
function $t1(){ try{ $b1(); }catch(e){ song = null; } }
function $b1(){ song = $Vars.tree.loadSound("gulpo-song"); metal = $Vars.tree.loadSound("gulpo-metal"); }
function $t2(){ try{ return $b2(); }catch(e){ Log.err("[Synapse] gulpo waves: " + e); } }
function $b2(){
        if(type == null || $Vars.net.client()) return;
        let sp = $Vars.state.rules.spawns, has = false;
        sp.each(cons(g => { if(g.type == type) has = true; }));
        if(!has){
            let g = new SpawnGroup(type);
            g.begin = 999; g.end = 999; g.unitAmount = 1; g.effect = StatusEffects.boss;
            // only one Gulpo: pin the group to the first enemy spawn point (otherwise every spawn point sends one)
            let spawns = $Vars.spawner.getSpawns(); if(spawns.size > 0) g.spawn = spawns.first().pos();
            sp.add(g);
        }
    }
function $t3(k){ try{ $b3(k); }catch(e){} }
function $b3(k){ if(st[k].sid >= 0) $Core.audio.stop(st[k].sid); }
function $t4(){ try{ $b4(); }catch(e){ Log.err("[Synapse] gulpo: " + e); } }
function $b4(){
        let seen = {};
        vis.ofType(type, $c12(seen));
        for(let k in st){ if(!seen[k]){ $t9(k); delete st[k]; } }
        if($Vars.state.isPaused()) for(let k in st){ $t10(k); }
        else for(let k in st){ $t11(k); }
    }
function $t5(){ try{ $b5(); }catch(e){ $Draw.reset(); } }
function $b5(){
        vis.ofType(type, $f13);
        $Draw.reset();
    }
function $t6(s){ try{ $b6(s); }catch(e){} }
function $b6(s){ $Core.audio.stop(s.sid); }
function $t7(s){ try{ $b7(s); }catch(e){} }
function $b7(s){ $Core.audio.stop(s.sid); }
function $t8(s, pan, vol){ try{ $b8(s, pan, vol); }catch(e){} }
function $b8(s, pan, vol){ $Core.audio.set(s.sid, pan, vol * 1.2); }
function $t9(k){ try{ $b9(k); }catch(e){} }
function $b9(k){ if(st[k].sid >= 0) $Core.audio.stop(st[k].sid); }
function $t10(k){ try{ $b10(k); }catch(e){} }
function $b10(k){ if(st[k].sid >= 0) $Core.audio.setPaused(st[k].sid, true); }
function $t11(k){ try{ $b11(k); }catch(e){} }
function $b11(k){ if(st[k].sid >= 0) $Core.audio.setPaused(st[k].sid, false); }
function $c12(seen){ return u => {
            if(u.type != type || u.dead) return;
            let k = u.id; seen[k] = true;
            let s = st[k];
            if(u.flag != 1 && u.flag != 2 && !$Vars.net.client()) u.flag = $Math.random() < METAL.one ? 2 : 1;
            let m = u.flag == 2; if(s != null && s.metal != m){ if(s.sid >= 0) $t6(s); s = null; }
            if(s == null) s = st[k] = {start: $Time.time, sid: -1, last: 0, metal: m, beat: m ? METAL.beat : BEAT, len: m ? METAL.song : SONG, song: m ? metal : song};
            if(!s.ok && !$Vars.headless && s.song != null && s.song.getLength() > 0.1){ s.ok = true; if(s.sid < 0) s.start = $Time.time; }       // v23.5: the song may still be loading when he arrives
            // restart the song (and the beat clock with it) at the end of every loop, so the bites stay on the beat
            if($Time.time - s.start >= s.len){
                s.start += s.len * $Math.floor(($Time.time - s.start) / s.len);
                if(s.sid >= 0){ $t7(s); s.sid = -1; }
            }
            if(!$Vars.headless && s.song != null && $Vars.state.isPlaying()){
                let vol = 0, pan = 0;
                try{ vol = s.song.calcVolume(u.x, u.y); pan = s.song.calcPan(u.x, u.y); }catch(e){ vol = 1; }
                if(s.sid < 0 && $Time.time - s.start < 6) s.sid = s.song.play($Math.max(vol, 0.001) * 1.2, 1, pan, false);
                else if(s.sid >= 0){ $t8(s, pan, vol); }
            }
            // a bite on every beat
            let p = phase(s);
            if(p < s.last && !$Vars.net.client()){
                mouthPos(u, tmp);
                let r = u.hitSize * 0.55;
                Units.nearbyEnemies(u.team, tmp.x, tmp.y, r, cons($f14));   // v8.3: SWOON (statfx.js)
                let b = $Vars.world.buildWorld(tmp.x, tmp.y);
                if(b != null && b.team != u.team) b.damage(u.team,(6000) * 0.95 /*v86*/);
                Fx.hitBulletBig.at(tmp.x, tmp.y);
                Effect.shake(1.2, 6, tmp.x, tmp.y);
            }
            s.last = p;
        }; }
function $f13(u){
            if(u.type != type || u.dead) return;
            let s = st[u.id]; if(s == null) return;
            let p = phase(s);
            let open = p < 0.8 ? Interp.pow2Out.apply(p / 0.8) : 1 - (p - 0.8) / 0.2;      // opens through the beat, snaps shut on it
            if(open <= 0.02) return;
            mouthPos(u, tmp);
            $Draw.z(Layer.groundUnit + 0.02);
            $Draw.rect(mouth, tmp.x, tmp.y, mouth.width * mouth.scl(), mouth.height * mouth.scl() * open, u.rotation - 90);
        }
function $f14(e){ if(!war.isProtected(e)) require("statfx").swoon(e); }
