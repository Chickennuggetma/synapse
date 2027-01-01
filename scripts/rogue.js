// v14.94: EVOLUTION mode - a roguelite where you ARE Proteus. On a map whose rules carry the tag "synapse-rogue"
// (Proteus: Evolution): pick a starting body, then survive endless, escalating waves. Your guns aim and fire on their
// own (you steer); every level up the game pauses and offers 3 evolutions to choose from (rerolls: 3, +1 every 10
// levels). Waves climb from tier 1 to tier 10 (vanilla and Synapse lines), with elites every 2 minutes, Spar swarms
// (touch them to grow Spar inside you) and mote-line organics (for neural tendrils), and bosses from minute 12.
// Reach level 80 with 12 segments, Spar inside and tendrils, and the option to BECOME THE CULMINATION appears.
// v14.96: a 600 x 600 map, spawns farther out over time, enemies grow (x2.5 health / x1.8 damage at most), boss
// encounters every 6-9 minutes toned to the run.
// Death ends the run: a summary, your best run (setting synapse-rogue-best) and a new rs. Single player.
// The run is kept in the rules tag "synapse-rogue-run" so a saved game resumes it.
const $Vars = Vars, $Groups = Groups, $Math = Math, $EventType = EventType, $StatusEffects = StatusEffects, $Angles = Angles, $Mathf = Mathf, $Team = Team, $Time = Time, $Core = Core, $Log = Log;
(function(){
const PR = require("proteus"), kit = require("kit");
const KEY = "synapse-rogue", BEST = "synapse-rogue-best";
const State = Packages.mindustry.core.GameState.State;
const VAN = [["dagger", "flare", "crawler", "nova"], ["mace", "horizon", "atrax", "pulsar"], ["fortress", "zenith", "spiroct", "quasar"],
             ["scepter", "antumbra", "arkyid", "vela"], ["reign", "eclipse", "toxopid", "corvus"]];
const MOD5 = [["dominion", "hegemon", "imperator", "autarch", "paramount"], ["magnetar", "blazar", "singularity", "hypernova", "genesis"],
              ["theraphos", "nephilos", "arachnarch", "broodmother", "nyxarach"], ["corona", "syzygy", "totality", "occultation", "oblivion"]];
const MOD10 = [["pike", "halberd", "ironclad", "juggernaut", "colossus", "warden", "tyrant", "goliath", "titanus", "armageddon"],
               ["skiff", "cutter", "corsair", "marauder", "reaver", "scourge", "ravager", "devastator", "annihilator", "hurricane"],
               ["kestrel", "merlin", "harrier", "goshawk", "peregrine", "gyrfalcon", "condor", "lammergeier", "roc", "simurgh"],
               ["mote", "wisp", "haze", "miasma", "pall", "blight", "pestis", "plague", "contagion", "pandemic"],
               ["cinder", "ember", "scoria", "clinker", "smelter", "furnace", "crucible", "foundry", "caldera", "vulcan"]];
const SPAR = ["spar-mite", "spar-stinger", "spar-spitter", "spar-stalker", "spar-leaper", "spar-brute"];
const BOSSES = ["warmonger", "harbinger", "paragrim", "ice-mage", "warhammer", "burning-god", "radiance"];
const BODIES = [["legs", "Spider legs", "climbs over rocks and walls"], ["mech", "Mech legs", "+15% health"], ["tank", "Treads", "+6 armour, +10% health"],
                ["hover", "Hover skirt", "crosses water"], ["fly", "Wings", "flies over everything; -25% health, -3 armour"]];
let TIERS = [], SPART = [], BOSST = [];
let rs = null, frames = 0, choosing = false, dlg = null, acts = [];   // acts: the open dialog's choices (tests press them)

const isRogue = () => $Vars.state.isGame() && $Vars.state.rules.tags.containsKey(KEY);
const head = () => { if(rs == null) return null; let h = null; $Groups.unit.each(cons(u => { if(PR.isP(u) && !PR.isSeg(u) && PR.gidOf(u) == rs.gid && !u.dead) h = u; })); return h; };
const me = () => $Vars.player;
const T = () => $Vars.player.team();
const mmss = t => { let s = $Math.floor(t / 60); return $Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); };
// v14.95: a SOFT pause. Pausing the game pauses the whole sound bus at once (SoundControl), cutting every sound in the
// middle of its wave - with a fight going on that was a loud crack, and the same again when it all restarted. Now the
// sound bus fades out over ~0.12 s before the game pauses, and fades back in over ~0.35 s after it resumes.
const FADE = {v: 1, target: 1, pausing: false};
function pause(on){
    $t1(on);
}
function busVolume(v){ require("soundmix").duck(v); }

Events.on($EventType.ContentInitEvent, () => {
    let u = $f19;
    for(let t = 0; t < 10; t++){
        let list = [];
        if(t < 5) VAN[t].forEach($c20(list, u)); else MOD5.forEach($c21(list, u, t));
        MOD10.forEach($c22(list, u, t));
        TIERS.push(list.filter($f23));
    }
    SPART = SPAR.map($c24(u)).filter($f25);
    BOSST = BOSSES.map($c26(u)).filter($f27);
});

// ------------------------------------------------------------------ the Proteus hooks
PR.setAuto(u => isRogue() && rs != null && PR.gidOf(u) == rs.gid);
PR.setChooser({
    wants: u => isRogue() && rs != null && !rs.over && PR.gidOf(u) == rs.gid && !$Vars.net.active(),
    pick: (u, g, opts, done) => { $t2(g, opts, done); }
});
PR.setCulmHook((h, p) => { if(!isRogue() || rs == null || p == null || p != me()) return; rs.culm = true; rs.lv = rs.lastLv = $Math.max(rs.lv, PR.CULM_LV); save(); summary(true); });

// three different evolutions, weighted by how well they fit the moment (the Culmination always shows when possible)
function three(opts){
    let pool = opts.slice(), out = [], seen = {};
    let culm = pool.find($f28); if(culm){ out.push(culm); seen["culm"] = 1; }
    let grow = pool.filter($f29);
    pool = pool.filter($f30);
    while(out.length < 3 && pool.length > 0){
        let tot = 0; pool.forEach(o => tot += $Math.max(0.05, o.s));
        let r = $Math.random() * tot, i = 0;
        for(; i < pool.length - 1; i++){ r -= $Math.max(0.05, o_s(pool[i])); if(r <= 0) break; }
        let o = pool.splice(i, 1)[0], k = o.k + ":" + JSON.stringify(o.a);
        if(!seen[k]){ seen[k] = 1; out.push(o); }
    }
    while(out.length < 3 && grow.length > 0) out.push(grow.shift());
    return out;
}
function o_s(o){ return $Math.max(0.05, o.s); }

// ------------------------------------------------------------------ dialogs
function card(t, title, desc, fn){
    acts.push(fn);
    t.button(cons($c31(title, desc)),
        Styles.defaultb, run(fn)).width(460).minHeight(82).pad(4).row();
}
function levelDialog(g, opts, done){
    choosing = true; pause(true);
    let d = new BaseDialog("Level " + (g.lv + 1) + " - evolve");
    let fill = () => {
        d.cont.clear(); acts = [];
        d.cont.add("[lightgray]Choose what Proteus grows").padBottom(8).row();
        three(opts).forEach($c32(g, d, done));
        d.buttons.clear();
        if(rs != null && rs.rerolls > 0) d.buttons.button("Reroll (" + rs.rerolls + " left)", run(() => { rs.rerolls--; fill(); })).size(260, 56);
    };
    fill();
    d.show(); dlg = d;
}
function modDialog(g){
    let d = new BaseDialog("Level " + g.lv + " - weapon modifier"); acts = [];
    d.cont.add("[lightgray]Every gun you have - and every gun you grow later - gets:").padBottom(8).row();
    PR.modChoices(g, 3).forEach($c33(d));
    if(g.md.length > 0) d.cont.add("[gray]Already: " + g.md.map($f34).join(", ")).wrap().width(460).padTop(6).row();
    d.show(); dlg = d;
}
function startDialog(){
    choosing = true; pause(true);
    let d = new BaseDialog("Evolution"); acts = [];
    d.cont.add("[lightgray]You are [accent]Proteus[]. Survive, kill, and choose what you become.\nYour guns aim by themselves - you steer.\nChoose your first body:").padBottom(10).row();
    BODIES.forEach($c35(d));
    let best = bestRun(); if(best != null) d.cont.add("[gray]Best run: level " + best.lv + ", " + mmss(best.t) + ", " + best.kills + " kills").padTop(8).row();
    d.show(); dlg = d;
}
function summary(won){
    if(!won){ rs.over = true; }
    let best = bestRun(), lv = rs.lv, rec = best == null || lv > best.lv || lv == best.lv && rs.t > best.t;
    if(!won && rec) $t3(lv);
    choosing = true; pause(true);
    let d = new BaseDialog(won ? "You became the Culmination" : "Proteus has fallen"); acts = [];
    d.cont.add((won ? "[accent]Everything, forged into one.[]\n" : "") + "Level [accent]" + lv + "[]   survived [accent]" + mmss(rs.t) + "[]   kills [accent]" + rs.kills + "[]" +
        (rec && !won ? "\n[accent]New best run![]" : best != null ? "\n[gray]Best: level " + best.lv + ", " + mmss(best.t) : "")).center().padBottom(10).row();
    if(won) card(d.cont, "Keep going", "rampage on as the Culmination", $c36(d));
    card(d.cont, "New run", "start again from level 0", $c37(d));
    card(d.cont, "Leave", "back to the main menu", $c38(d));
    d.show(); dlg = d;
}
function bestRun(){ return $t5(); }

// ------------------------------------------------------------------ a run
function spawnPoint(){
    let p = String($Vars.state.rules.tags.get("synapse-nocore") || "").split(",");
    return p.length == 2 ? [parseInt(p[0]) * 8, parseInt(p[1]) * 8] : [$Vars.world.unitWidth() / 2, $Vars.world.unitHeight() / 2];
}
function clearAll(){ $Groups.unit.each(cons($f39)); }
// the temporary core nocore.js puts down so the map can load must not stay (the player would respawn from it)
function noCores(){
    $Vars.state.rules.canGameOver = false;
    let list = []; $Vars.state.teams.cores(T()).each(cons($c40(list)));
    list.forEach($f41);
    return list.length;
}
function start(body){
    if(dlg != null){ $t7(); dlg = null; } choosing = false; acts = [];
    noCores();
    clearAll();
    let sp = spawnPoint(), t = $Vars.content.unit("synapse-proteus");
    let u = t.spawn(T(), sp[0], sp[1]);
    let g = PR.genome(u);
    if(body != "legs") u = PR.rebody(u, body);
    u.apply($StatusEffects.invincible, 300);          // spawn protection (leftover blasts from the last run)
    let old = me().unit();
    me().unit(u);
    if(old != null && old != u && old.isValid()) old.remove();
    rs = {gid: PR.gidOf(u), t: 0, kills: 0, lv: 0, rerolls: 3, spawned: {}, bossT: (5 + $Math.random() * 2) * 3600, spawnT: 600, eliteT: 0, sparT: 0, cmdT: 0, over: false, culm: false, lastRe: 0};
    pause(false);
    save();
    $t8();
}
function save(){ if(rs != null) $t9(); }

// spawn a group at the edge of the view around the player
// v14.96: the later it is, the farther out they come from: 540 units at the start, up to ~1500 (about 32 more a minute)
function spawnDist(){ return 540 + $Math.min(950, (rs == null ? 0 : rs.t / 3600) * 32); }
function place(t, cx, cy){
    let d0 = spawnDist();
    for(let k = 0; k < 14; k++){
        let a = $Math.random() * 360, d = d0 + $Math.random() * 180, x = cx + $Angles.trnsx(a, d), y = cy + $Angles.trnsy(a, d);
        if(k >= 10){ d = d0 * (0.6 + 0.1 * (k - 10)); x = cx + $Angles.trnsx(a, d); y = cy + $Angles.trnsy(a, d); }   // near a map edge: a bit closer
        if(x < 40 || y < 40 || x > $Vars.world.unitWidth() - 40 || y > $Vars.world.unitHeight() - 40) continue;
        let tile = $Vars.world.tileWorld(x, y); if(tile == null) continue;
        if(!t.flying && (tile.solid() || tile.floor().isDeep())) continue;
        return [x, y];
    }
    return null;
}
// v14.96: enemies grow stronger as the run goes on, but gently and with a ceiling: health x(1 + 0.05 / min) up to x2.5,
// damage x(1 + 0.03 / min) up to x1.8 (a dynamic status entry on each enemy as it spawns)
function empower(u, extraHp, extraDmg){
    let m = rs.t / 3600, e = u.applyDynamicStatus();
    e.healthMultiplier = $Math.min(2.5, 1 + 0.05 * m) * (extraHp || 1);
    e.damageMultiplier = $Math.min(1.8, 1 + 0.03 * m) * (extraDmg || 1);
}
function group(t, n, team, cx, cy, boss){
    let p = place(t, cx, cy); if(p == null) return 0;
    let sk = boss ? "elite" : team.id == 13 ? "spar" : "wave"; if(rs.spawned != null) rs.spawned[sk] = (rs.spawned[sk] || 0) + n;
    for(let i = 0; i < n; i++){
        let u = t.spawn(team, p[0] + $Mathf.range(24), p[1] + $Mathf.range(24));
        if(boss) u.apply($StatusEffects.boss, 1e9);
        empower(u);
        hunt(u);
    }
    return n;
}
// v14.96: BOSS ENCOUNTERS - one of the Synapse bosses now and then (first at 5-7 min, then every 6-9 min), toned to the
// run: it takes damage as if it had ~40x your Proteus' health (never more than its own), hits at 15% + 2% a minute of
// its full strength (at most 100%). Killing it: an extra reroll and a level's worth of experience twice over.
function bossEncounter(h){
    let t = BOSST[$Math.floor($Math.random() * BOSST.length)];
    let p = place(t, h.x, h.y); if(p == null) return;
    let b = t.spawn($Team.crux, p[0], p[1]);
    b.apply($StatusEffects.boss, 1e9);
    let m = rs.t / 3600, ehp = $Math.max(20000, 40 * h.maxHealth), e = b.applyDynamicStatus();
    e.healthMultiplier = $Mathf.clamp(ehp / $Math.max(1, b.maxHealth), 0.005, 1);
    e.damageMultiplier = $Math.min(1, 0.15 + 0.02 * m);
    hunt(b);
    rs.boss = b.id; rs.spawned.boss = (rs.spawned.boss || 0) + 1;
    $t10(t);
}
// enemies hunt the player: a plain AIController (the neural code only takes over GroundAI / FlyingAI / CommandAI units)
// that walks the flow-field path to the player, or flies straight at it, and stops at its weapons' reach
let TARGET = null; const PV = new Vec2(), PO = new Vec2(), CHASE = new IntSet();
function chaseAI(){
    return extend(AIController, {updateMovement(){
        let u = this.unit, h = TARGET; if(u == null || h == null || !h.isValid()) return;
        let r = $Math.max(30, u.type.range * 0.75 + h.hitSize / 2);
        if(u.within(h, r)){ if(u.type.omniMovement || u.type.flying) u.lookAt(h); return; }
        if(u.type.flying){ this.moveTo(h, r); u.lookAt(h); return; }
        PV.set(h.x, h.y);
        let got = false; try{ got = $Vars.controlPath.getPathPosition(u, PV, PO, null); }catch(e){}
        if(got) this.moveTo(PO, 0); else this.moveTo(h, r);
        if(u.type.omniMovement) u.lookAt(u.vel.isZero(0.01) ? h.angleTo(u) + 180 : u.vel.angle());
    }});
}
function hunt(u){ if(u == null || u.team.id >= 13 && u.team.id <= 16) return; $t11(u); }
function enemies(){ let n = 0; $Groups.unit.each(cons(u => { if(u.team != T() && !u.dead) n++; })); return n; }
// v14.95: a much slower climb (v14.94 reached tier 10 in ~9 minutes, faster still as you levelled). Now time alone
// sets the pace: a new tier every 3 minutes (tier 10 at 27 min), small groups, a gentle spawn rate, nothing for the
// first 10 s; elites every 4 min, Spar swarms every 2.5 min from minute 3, bosses every 10 min from minute 30.
function threat(t){ return $Math.min(10, 1 + $Math.floor(t / 3600 / 3)); }
function director(h){
    let m = rs.t / 3600, maxT = threat(rs.t);
    let cap = $Math.min(90, 12 + m * 3);
    if((rs.spawnT -= $Time.delta) <= 0){
        rs.spawnT = $Math.max(70, 210 - m * 6);
        if(enemies() < cap){
            let tier = $Math.max(1, maxT - $Math.floor($Math.random() * $Math.random() * 2)), list = TIERS[tier - 1];
            if(list != null && list.length > 0){
                let t = list[$Math.floor($Math.random() * list.length)];
                group(t, $Mathf.clamp($Math.round((2 + m * 0.4) / $Math.pow(tier, 0.8)), 1, 8), $Team.crux, h.x, h.y, false);
            }
        }
    }
    if(m >= 4 && (rs.eliteT += $Time.delta) >= 14400){            // an elite every 4 minutes
        rs.eliteT = 0; let list = TIERS[maxT - 1]; if(list.length > 0) group(list[$Math.floor($Math.random() * list.length)], 1, $Team.crux, h.x, h.y, true);
    }
    if(m >= 3 && (rs.sparT += $Time.delta) >= 9000 && SPART.length > 0){   // a Spar swarm every 2.5 minutes
        rs.sparT = 0; let t = SPART[$Math.min(SPART.length - 1, $Math.floor(m / 5))];
        group(t, 2 + $Math.floor(m / 4), $Team.get(13), h.x, h.y, false);
    }
    if(BOSST.length > 0 && (rs.bossT -= $Time.delta) <= 0){         // the occasional boss encounter
        rs.bossT = (6 + $Math.random() * 3) * 3600; bossEncounter(h);
    }
    // send everyone at the player; let go of stragglers far away
    if((rs.cmdT -= $Time.delta) <= 0){
        rs.cmdT = 90;
        $Groups.unit.each(cons($c42(h)));
    }
}

Events.on($EventType.UnitDestroyEvent, e => {
    $t12(e);
});
Events.on($EventType.WorldLoadEvent, () => {
    rs = null; frames = 0; choosing = false; CHASE.clear(); TARGET = null;
    FADE.v = FADE.target = 1; FADE.pausing = false; busVolume(1);
    if(dlg != null){ $t13(); dlg = null; }
    $t14();
});
Events.run(Trigger.update, () => {
    return $t15();
});

// while a choice is open the game stays paused (the engine resumes it during cutscenes; this puts it back after)
$Core.app.addListener(extend(ApplicationListener, {update(){
    $t16();
}}));

// ------------------------------------------------------------------ HUD: level, xp, time, kills, threat
Events.on($EventType.ClientLoadEvent, () => {
    $t17();
});

module.exports = {spawnDist: spawnDist, bossEncounter: h => bossEncounter(h), modDialogOpen: () => dlg != null && String(dlg.title.getText()).indexOf("modifier") >= 0, threat: threat, cores: () => $Vars.state.teams.cores(T()).size, act: i => { let f = acts[i]; if(f != null) f(); return f != null; }, acts: () => acts.length, run: () => rs, isRogue: isRogue, start: start, three: three, choosing: () => choosing, dialog: () => dlg, tiers: () => TIERS, head: head, summary: summary};
function $t1(on){ try{ $b1(on); }catch(e){} }
function $b1(on){
        if(on){ FADE.pausing = true; FADE.target = 0; }
        else{ FADE.pausing = false; FADE.target = 1; if($Vars.state.isPaused()) $Vars.state.set(State.playing); }
    }
function $t2(g, opts, done){ try{ $b2(g, opts, done); }catch(e){ $Log.err("[Synapse] rogue level dialog: " + e); choosing = false; pause(false); done(opts[0]); } }
function $b2(g, opts, done){ levelDialog(g, opts, done); }
function $t3(lv){ try{ $b3(lv); }catch(e){} }
function $b3(lv){ $Core.settings.put(BEST, JSON.stringify({lv: lv, t: $Math.round(rs.t), kills: rs.kills})); }
function $t4(){ try{ $b4(); }catch(e){ $Vars.logic.reset(); } }
function $b4(){ $Vars.ui.paused.runExitSave(); }
function $t5(){ try{ return $b5(); }catch(e){ return null; } }
function $b5(){ let s = $Core.settings.getString(BEST, ""); return s == "" ? null : JSON.parse(s); }
function $t6(c){ try{ $b6(c); }catch(e){ try{ c.tile.setNet(Blocks.air, $Team.derelict, 0); }catch(e2){} } }
function $b6(c){ c.tile.remove(); }
function $t7(){ try{ $b7(); }catch(e){} }
function $b7(){ dlg.hide(); }
function $t8(){ try{ $b8(); }catch(e){} }
function $b8(){ $Vars.ui.announce("[accent]Survive. Evolve.", 3); }
function $t9(){ try{ $b9(); }catch(e){} }
function $b9(){ $Vars.state.rules.tags.put("synapse-rogue-run", JSON.stringify(rs)); }
function $t10(t){ try{ $b10(t); }catch(e2){} }
function $b10(t){ $Vars.ui.announce("[scarlet]Boss encounter:[] " + t.localizedName, 4); }
function $t11(u){ try{ $b11(u); }catch(e){} }
function $b11(u){ u.controller(chaseAI()); CHASE.add(u.id); }
function $t12(e){ try{ $b12(e); }catch(err){} }
function $b12(e){
        if(rs != null && !rs.over && isRogue() && e.unit.team != T() && !$Vars.net.client()){
            rs.kills++;
            if(rs.boss != null && e.unit.id == rs.boss){         // a boss encounter won
                rs.boss = null; rs.rerolls++; rs.bossKills = (rs.bossKills || 0) + 1;
                let h = head(); if(h != null){ let g = PR.genome(h); if(g != null) g.xp += PR.need(g.lv) * 2; }
                $t18();
            }
        }
    }
function $t13(){ try{ $b13(); }catch(e){} }
function $b13(){ dlg.hide(); }
function $t14(){ try{ $b14(); }catch(e){ rs = null; } }
function $b14(){                                                           // a saved run resumes
        let tg = $Vars.state.rules.tags; if(tg.containsKey(KEY) && tg.containsKey("synapse-rogue-run")) rs = JSON.parse(String(tg.get("synapse-rogue-run")));
        if(rs != null && rs.over) rs = null;
    }
function $t15(){ try{ return $b15(); }catch(e){ $Log.err("[Synapse] rogue: " + e); } }
function $b15(){
        if(!isRogue() || $Vars.headless || $Vars.net.client()) return;
        frames++;
        if(rs == null){ if(frames == 30 && !choosing) startDialog(); return; }
        if(rs.over || choosing) return;
        let h = rs.culm ? me().unit() : head();
        if(h == null || h.dead || !h.isValid()){
            if(frames > 60){
                rs.lv = $Math.max(rs.lv, rs.lastLv || 0);
                let pu = me().unit();
                $Log.info("[Synapse] Evolution run over: head " + (h == null ? "gone" : h.dead ? "dead" : "invalid") + ", player unit " + (pu == null ? "none" : pu.type.name + " flag " + pu.flag) + ", run gid " + rs.gid + ", genome " + (PR.G[rs.gid] != null));
                summary(false);
            }
            return;
        }
        if(!rs.culm){
            let g = PR.genome(h); if(g != null) rs.lv = rs.lastLv = g.lv;
            if(me().unit() != h) me().unit(h);                       // body swaps hand the player the new body
            if(rs.lv >= rs.lastRe + 10){ rs.lastRe += 10; rs.rerolls++; }
        }
        rs.t += $Time.delta;
        TARGET = h;
        director(h);
        if(frames % 300 == 0) save();
    }
function $t16(){ try{ $b16(); }catch(e){} }
function $b16(){
        let dt = $Math.min(0.05, $Core.graphics.getDeltaTime());
        if(FADE.v != FADE.target){
            FADE.v = FADE.target < FADE.v ? $Math.max(FADE.target, FADE.v - dt / 0.12) : $Math.min(FADE.target, FADE.v + dt / 0.35);
            busVolume(FADE.v);
        }
        if(FADE.pausing && FADE.v <= 0 && $Vars.state.isPlaying() && !$Vars.renderer.isCutscene()){ FADE.pausing = false; $Vars.state.set(State.paused); }
        if(choosing && !FADE.pausing && FADE.v <= 0 && isRogue() && $Vars.state.isPlaying() && !$Vars.renderer.isCutscene()) $Vars.state.set(State.paused);
        if(!$Vars.state.isGame() && FADE.v != 1){ FADE.v = FADE.target = 1; FADE.pausing = false; busVolume(1); }
    }
function $t17(){ try{ $b17(); }catch(e){ $Log.err("[Synapse] rogue HUD: " + e); } }
function $b17(){
        $Vars.ui.hudGroup.fill(cons($f43));
    }
function $t18(){ try{ $b18(); }catch(e2){} }
function $b18(){ $Vars.ui.announce("[accent]Boss defeated[] - +1 reroll", 3); }
function $f19(n){ return ($Vars.content.unit(n) || $Vars.content.unit("synapse-" + n)); }
function $c20(list, u){ return n => list.push(u(n)); }
function $c21(list, u, t){ return l => list.push(u(l[t - 5])); }
function $c22(list, u, t){ return l => list.push(u(l[t])); }
function $f23(x){ return (x != null && !x.naval && !x.isHidden()); }
function $c24(u){ return n => u(n); }
function $f25(x){ return (x != null); }
function $c26(u){ return n => u(n); }
function $f27(x){ return (x != null); }
function $f28(o){ return (o.k == "culm"); }
function $f29(o){ return (o.k == "grow"); }
function $f30(o){ return (o.k != "culm" && o.k != "grow"); }
function $c31(title, desc){ return b => { b.left(); b.margin(10); b.table(cons($c44(title, desc))).growX(); }; }
function $c32(g, d, done){ return o => { let ds = PR.describe(g, o); card(d.cont, ds.title, ds.desc, $c45(d, done, o, g)); }; }
function $c33(d){ return k => card(d.cont, PR.MODS[k].t, PR.MODS[k].d, $c46(d, k)); }
function $f34(k){ return (PR.MODS[k].t); }
function $c35(d){ return b => card(d.cont, b[1], b[2], $c47(d, b)); }
function $c36(d){ return () => { d.hide(); choosing = false; pause(false); }; }
function $c37(d){ return () => { d.hide(); choosing = false; pause(false); startDialog(); }; }
function $c38(d){ return () => { d.hide(); choosing = false; $t4(); }; }
function $f39(u){ if(u != me().unit()) u.remove(); }
function $c40(list){ return c => list.push(c); }
function $f41(c){ $t6(c); }
function $c42(h){ return u => {
            if(u.team == T() || u.dead) return;
            if(!u.within(h, spawnDist() + 1400) && !u.isBoss()){ u.remove(); return; }
            if(!CHASE.contains(u.id) || u.controller() instanceof CommandAI || u.controller() instanceof GroundAI || u.controller() instanceof FlyingAI) hunt(u);
        }; }
function $f43(t){
            t.top(); t.marginTop(4);
            t.visibility = boolp($f48);
            t.table(Styles.black6, cons($f49));
        }
function $c44(title, desc){ return c => { c.left(); c.add("[accent]" + title).left().row(); c.add("[lightgray]" + desc).left().wrap().width(420); }; }
function $c45(d, done, o, g){ return () => {
            d.hide(); done(o);
            if(rs == null || rs.culm || rs.over) return;          // became the Culmination: its own screen is up now
            // v14.95: every 10th level also brings a weapon modifier (1 of 3)
            if(g.lv % 10 == 0 && rs != null && PR.G[rs.gid] == g && PR.modChoices(g, 3).length > 0) modDialog(g);
            else{ choosing = false; pause(false); }
        }; }
function $c46(d, k){ return () => { d.hide(); PR.addMod(rs.gid, k); choosing = false; pause(false); }; }
function $c47(d, b){ return () => { d.hide(); choosing = false; start(b[0]); }; }
function $f48(){ return (isRogue() && rs != null && $Vars.ui.hudfrag.shown); }
function $f49(b){
                b.margin(6);
                b.label(prov($f50)).style(Styles.outlineLabel).row();
                b.add(new Bar(prov($f51), prov($f52), floatp($f53))).width(360).height(14).padTop(4);
            }
function $f50(){
                    if(rs == null) return "";
                    let g = rs.culm ? null : PR.G[rs.gid], m = rs.t / 3600;
                    let tier = threat(rs.t);
                    return (rs.culm ? "[accent]THE CULMINATION[]" : "[accent]Level " + rs.lv + "[]" + (g != null ? "   segments " + g.sg.length + (g.sp > 0 ? "   Spar " + g.sp : "") : "")) +
                        "      " + mmss(rs.t) + "      kills " + rs.kills + "      threat T" + tier + (rs.rerolls > 0 ? "      rerolls " + rs.rerolls : "");
                }
function $f51(){ return ("XP"); }
function $f52(){ return (Pal.accent); }
function $f53(){
                    let g = rs == null || rs.culm ? null : PR.G[rs.gid]; return g == null ? 1 : $Mathf.clamp(g.xp / PR.need(g.lv));
                }
})();
