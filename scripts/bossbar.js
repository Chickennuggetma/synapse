const $Color = Color, $Core = Core, $EventType = EventType, $Vars = Vars, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Angles = Angles, $Fill = Fill, $Mathf = Mathf, $Math = Math, $Time = Time, $Log = Log, $Sounds = Sounds, $Fx = Fx;
const vis = require("vis");    // v15.08 tools/visify.py
// v10.0: the boss experience.
//  * Intro: when a boss arrives (a boss wave, the Boss Warp Gate, a map script) a title band slides in across the
//    screen with its name and epithet, and a shockwave rolls out from where it stands.
//  * Health bar: while any boss is alive, a large bar at the top of the screen shows its name, health (with a white
//    "recent damage" trail), a marker at the 50% rage point, and turns red once it is Enraged. Two bosses at most are
//    shown (enemy bosses first, biggest first), "+N more" beyond that.
//  * Warning: when the next wave brings a boss, the bar area says which one is coming.
//  * Finale: a dying boss goes up in a long chain of explosions. If it was not on the players' team, its wreck is
//    salvaged: a large cache of materials goes straight to the players' core.
//  * Big units (hit size 45+) die with a few secondary explosions too.
// Settings: Synapse > "Boss bar and intros".
const BOSSES = {
    "synapse-warmonger":  {epithet: "The Hulking Engine of War", salvage: 1.0},
    "synapse-harbinger":  {epithet: "Herald of the Final Pulse", salvage: 1.4},
    "synapse-warhammer":  {epithet: "The Wrecking Engine", salvage: 1.3},
    "synapse-paragrim":   {epithet: "The Grim Paragon", salvage: 1.4},
    "synapse-ice-mage":   {epithet: "Keeper of the Long Winter", salvage: 1.3},
    "synapse-radiance":   {epithet: "The Lantern Over the World", salvage: 1.3},
    "synapse-burning-god": {epithet: "The Eye Above Every Fire", salvage: 1.6},
    "synapse-apache": {epithet: "Five Hundred Rounds of Sky", salvage: 1.2},
    "synapse-culmination": {epithet: "Everything, Forged Into One", salvage: 2.5},
    "synapse-octaplex": {epithet: "The Shape From Next Door", salvage: 1.4},
    "synapse-err": {epithet: "SEGMENTATION FAULT (core dumped)", salvage: 0},
    "synapse-john-mindustry": {epithet: "", salvage: 0, plain: "helo i am John Mindustry"},       // v18.5: exactly these words, in small letters, and no boss finale (john.js)
    "synapse-purple-francis": {epithet: "The Long Scream", salvage: 1.2},
    "synapse-amalgam":    {epithet: "Every Army in One Body", salvage: 2.2},
    "synapse-worldforge": {epithet: "The Walking World-Factory", salvage: 2.0},
    "synapse-gulpo":      {epithet: "It Sings. It Chomps.", salvage: 1.0}
};
// v11.0: boss wrecks hold the rare materials, above all Titan Cores (needed for tier 10)
const SALVAGE = [["silicon", 6000], ["surge-alloy", 2000], ["phase-fabric", 1200], ["synapse-warscrap", 1200], ["synapse-neutronium", 300], ["synapse-titan-core", 4]];
const HOT = $Color.valueOf("ff5a3c"), WARM = $Color.valueOf("ffb84d"), WHITE = $Color.valueOf("fff3d6"), BACK = $Color.valueOf("14151bd0"), EDGE = $Color.valueOf("3f414c");
let types = new ObjectMap();        // UnitType -> info
let enraged = null;
let active = [];                    // bosses alive right now (Units), sorted for display
let seen = {};                      // unit id -> true (already introduced)
let fresh = true;                   // first scan after a world load: no intros for bosses that were already there
let trail = {};                     // unit id -> displayed "recent damage" fraction
let incoming = null;                // name of the boss in the next wave
let lastIntro = -9999;

let quiet = () => false;            // v18.6: the auto battles have bars and cards of their own
function on(){ return $Core.settings.getBool("synapse-bossbar", true); }

Events.on($EventType.ContentInitEvent, () => {
    for(let k in BOSSES){ let t = $Vars.content.unit(k); if(t != null) types.put(t, BOSSES[k]); }
    enraged = $Vars.content.statusEffect("synapse-enraged");
});
Events.on($EventType.WorldLoadEvent, () => { for(let k in seen) delete seen[k]; for(let k in trail) delete trail[k]; active.length = 0; fresh = true; incoming = null; lastIntro = -9999; });

// ------------------------------------------------------------------ effects
let arrive = new $Effect(90, 2000, cons(e => {
    let r = e.rotation;
    $Draw.color(e.color, WHITE, e.fin() * 0.5);
    $Lines.stroke(8 * e.fout() + 0.5);
    $Lines.circle(e.x, e.y, r * 0.5 + r * 5 * e.finpow());
    $Lines.stroke(3 * e.fout());
    $Lines.circle(e.x, e.y, r * 0.3 + r * 3.2 * e.finpow());
    $Draw.alpha(e.fout() * 0.6);
    for(let i = 0; i < 12; i++){
        let a = i * 30 + e.id % 30;
        $Lines.lineAngle(e.x + $Angles.trnsx(a, r * (0.8 + 3 * e.finpow())), e.y + $Angles.trnsy(a, r * (0.8 + 3 * e.finpow())), a, r * 0.6 * e.fout());
    }
    $Draw.reset();
}));
let finale = new $Effect(120, 3000, cons(e => {
    let r = e.rotation;
    $Draw.blend(Blending.additive);
    $Draw.color(WHITE, HOT, e.fin());
    $Draw.alpha(e.fout());
    $Fill.circle(e.x, e.y, r * (0.8 + 1.8 * e.finpow()));
    $Draw.blend();
    $Draw.color(WARM, HOT, e.fin());
    $Lines.stroke(12 * e.fout() + 1);
    $Lines.circle(e.x, e.y, r + r * 6 * e.finpow());
    $Angles.randLenVectors(e.id, 40, r * 0.5 + r * 5 * e.finpow(), new Floatc2({get: $c5(e)}));
    $Draw.reset();
}));

// ------------------------------------------------------------------ intro band
function intro(u, info){
    if($Vars.headless || !on() || quiet() && !info.plain) return;
    $t1(u, info);
}

// ------------------------------------------------------------------ tracking
let acc = 0;
Events.run(Trigger.update, () => {
    return $t2();
});

// ------------------------------------------------------------------ finale, salvage, big-unit deaths
let lastPops = 0, popCount = 0;
Events.on($EventType.UnitDestroyEvent, e => {
    return $t3(e);
});

// ------------------------------------------------------------------ the bar
function barFor(index){
    return extend(Element, {
        draw(){
            let u = active[index];
            if(u == null) return;
            let x = this.x, y = this.y, w = this.width, h = this.height, a = this.parentAlpha;
            let f = $Mathf.clamp(u.health / u.maxHealth);
            let tr = trail[u.id]; if(tr == null || tr < f) tr = f;
            tr = $Math.max(f, tr - $Core.graphics.getDeltaTime() * 0.12);
            trail[u.id] = tr;
            let mad = enraged != null && u.hasEffect(enraged);
            $Draw.color(EDGE, a); $Fill.crect(x - 2, y - 2, w + 4, h + 4);
            $Draw.color(BACK, a); $Fill.crect(x, y, w, h);
            $Draw.color($Color.white, a * 0.85); $Fill.crect(x, y, w * tr, h);
            if(mad) $Draw.color(HOT, WARM, $Mathf.absin($Time.globalTime, 6, 0.5)); else $Draw.color(u.team.color);
            $Draw.alpha(a); $Fill.crect(x, y, w * f, h);
            $Draw.color($Color.white, a * 0.18); $Fill.crect(x, y + h * 0.55, w * f, h * 0.45);
            // the rage point
            $Draw.color(mad ? $Color.darkGray : HOT, a); $Fill.crect(x + w * 0.5 - 1, y - 3, 2, h + 6);
            $Draw.reset();
        }
    });
}
function title(index){
    let u = active[index];
    if(u == null) return "";
    let mad = enraged != null && u.hasEffect(enraged);
    let vr = 0;
    try{ vr = require("veteran").rankOf(u); }catch(e){}
    return "[#" + u.team.color.toString() + "]" + u.type.localizedName + "[]" + (vr > 0 ? "  [#ffd37f]" + ["Veteran", "Elite", "Legend"][vr - 1] + "[]" : "") +
        (mad ? "  [scarlet]ENRAGED[]" : "") + "   [lightgray]" + $Math.ceil($Mathf.clamp(u.health / u.maxHealth) * 100) + "%";
}

Events.on($EventType.ClientLoadEvent, () => {
    $t4();
});

module.exports = {setQuiet: f => { quiet = f; }, bosses: BOSSES, active: () => active};
function $t1(u, info){ try{ $b1(u, info); }catch(e){ $Log.err("[Synapse] boss intro: " + e); } }
function $b1(u, info){
        let t = new Table();
        t.setFillParent(true); t.touchable = Touchable.disabled;
        t.top();
        t.table(Styles.black6, cons($c6(u, info))).growX().padTop($Core.graphics.getHeight() / Scl.scl(1) * 0.3);
        t.actions(Actions.alpha(0), Actions.fadeIn(0.45), Actions.delay(3.4), Actions.fadeOut(0.9), Actions.remove());
        $Vars.ui.hudGroup.addChild(t);
        $Sounds.waveSpawn.play(1, 0.55, 0);
    }
function $t2(){ try{ return $b2(); }catch(e){ $Log.err("[Synapse] bossbar: " + e); } }
function $b2(){
        if(types.size == 0 || !$Vars.state.isGame() || (acc += $Time.delta) < 15) return;
        acc = 0;
        active.length = 0;
        vis.of("bossbar", $f7, $f8);
        let pt = $Vars.headless ? null : $Vars.player.team();
        active.sort($c9(pt));
        active.forEach($f10);
        fresh = false;
        // which boss does the next wave bring?
        incoming = null;
        if($Vars.state.rules.waves && $Vars.state.rules.spawns != null){
            let w = $Vars.state.wave;
            $Vars.state.rules.spawns.each(cons($c11(w)));
        }
    }
function $t3(e){ try{ return $b3(e); }catch(err){ $Log.err("[Synapse] boss finale: " + err); } }
function $b3(e){
        let u = e.unit;
        if(u == null) return;
        let info = types.get(u.type); if(info != null && info.plain) return;
        let x = u.x, y = u.y, r = u.hitSize;
        if(info == null && require("goo").MARK[u.type.name] !== undefined) return;   // v18.9: organic creatures burst into goo (goo.js), no explosions
        if(info == null){
            if(r < 45 || u.type instanceof MissileUnitType || $Vars.headless) return;
            if($Time.time - lastPops > 60){ lastPops = $Time.time; popCount = 0; }
            if(++popCount > 6) return;                       // a crowd dying at once: don't pile on
            let n = $Math.min(7, 2 + $Math.floor(r / 25));
            for(let i = 0; i < n; i++){
                $Time.run(6 + i * 7 + $Mathf.random(4), $c12(r, x, y));
            }
            $Effect.shake($Math.min(6, r / 20), 20, x, y);
            return;
        }
        if(!$Vars.headless){
            for(let i = 0; i < 22; i++){
                $Time.run(i * 6, $c13(r, x, y, i));
            }
            $Time.run(22 * 6, $c14(x, y, r));
        }
        if($Vars.net.client()) return;
        let to = $Vars.state.rules.defaultTeam;
        if(u.team == to) return;
        let core = to.core();
        if(core == null) return;
        let parts = [];
        SALVAGE.forEach($c15(info, core, parts));
        let msg = "[accent]" + u.type.localizedName + " destroyed.[]\nSalvaged: " + parts.join(", ");
        $Time.run(22 * 6 + 30, $c16(msg));
    }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] bossbar ui: " + e); } }
function $b4(){
        $Vars.ui.hudGroup.fill(cons($f17));
    }
function $c5(e){ return (x, y) => {
        $Fill.square(e.x + x, e.y + y, 5 * e.fout() + 0.5, 45);
    }; }
function $c6(u, info){ return b => {
            b.margin(10);
            b.image().color(u.team.color).height(3).growX().padBottom(8).row();
            if(info.plain){ let l = b.add(info.plain).get(); l.setFontScale(0.9); l.setAlignment(Align.center); b.row(); b.image().color(u.team.color).height(3).growX().padTop(8); return; }
            let name = b.add(u.type.localizedName.toUpperCase()).color(u.team.color).get();
            name.setFontScale(2.4); name.setAlignment(Align.center);
            b.row();
            b.add(info.epithet).color($Color.lightGray).padTop(4).get().setAlignment(Align.center);
            b.row();
            b.add(u.team == $Vars.player.team() ? "[accent]has joined your army" : "[scarlet]BOSS").padTop(2).get().setFontScale(0.8);
            b.row();
            b.image().color(u.team.color).height(3).growX().padTop(8);
        }; }
function $f7(t){ return (types.containsKey(t)); }
function $f8(u){ if(!u.dead && types.containsKey(u.type)) active.push(u); }
function $c9(pt){ return (a, b) => ((a.team == pt ? 1 : 0) - (b.team == pt ? 1 : 0)) || (b.maxHealth - a.maxHealth); }
function $f10(u){
            if(seen[u.id]) return;
            seen[u.id] = true;
            if(fresh) return;
            arrive.at(u.x, u.y, u.hitSize, u.team.color);
            $Effect.shake(8, 40, u.x, u.y);
            if($Time.time - lastIntro > 270){ lastIntro = $Time.time; intro(u, types.get(u.type)); }   // one band at a time
        }
function $c11(w){ return g => {
                if(incoming == null && g.type != null && types.containsKey(g.type) && g.getSpawned(w - 1) > 0) incoming = g.type.localizedName;
            }; }
function $c12(r, x, y){ return () => {
                    let a = $Mathf.random(360), d = $Mathf.random(r * 0.55);
                    (r > 80 ? $Fx.massiveExplosion : $Fx.blastExplosion).at(x + $Angles.trnsx(a, d), y + $Angles.trnsy(a, d));
                }; }
function $c13(r, x, y, i){ return () => {
                    let a = $Mathf.random(360), d = $Mathf.random(r * 0.7);
                    $Fx.massiveExplosion.at(x + $Angles.trnsx(a, d), y + $Angles.trnsy(a, d));
                    if(i % 4 == 0){ $Fx.reactorExplosion.at(x + $Angles.trnsx(a, d), y + $Angles.trnsy(a, d)); $Effect.shake(6, 14, x, y); }
                }; }
function $c14(x, y, r){ return () => {
                finale.at(x, y, r);
                $Effect.shake(26, 120, x, y);
                $Sounds.explosionReactor.at(x, y, 0.6, 3);
                $Sounds.explosionCore.at(x, y, 0.8, 2);
            }; }
function $c15(info, core, parts){ return s => {
            let it = $Vars.content.item(s[0]); if(it == null) return;
            let n = $Math.round(s[1] * info.salvage);
            core.items.add(it, $Math.min(n, core.getMaximumAccepted(it) - core.items.get(it)));
            parts.push(n + " " + it.localizedName);
        }; }
function $c16(msg){ return () => {
            if($Vars.net.server()) Call.infoToast(msg, 6);
            if(!$Vars.headless) $Vars.ui.showInfoToast(msg, 6);
        }; }
function $f17(t){
            t.top(); t.touchable = Touchable.disabled;
            t.visibility = boolp($f18);
            t.table(cons($f19)).padTop(140);
        }
function $f18(){ return (on() && !quiet() && $Vars.state.isGame() && $Vars.ui.hudfrag.shown && (active.length > 0 || incoming != null)); }
function $f19(p){
                for(let i = 0; i < 2; i++){
                    let idx = i;
                    let row = p.table(cons($c20(idx))).padBottom(8).get();
                    row.visibility = boolp($c21(idx));
                    p.row();
                }
                p.label(prov($f22)).style(Styles.outlineLabel).row();
                p.label(prov($f23)).style(Styles.outlineLabel);
            }
function $c20(idx){ return r => {
                        r.label(prov($c24(idx))).style(Styles.outlineLabel).padBottom(3).row();
                        r.add(barFor(idx)).size(460, 14);
                    }; }
function $c21(idx){ return () => active[idx] != null; }
function $f22(){ return (active.length > 2 ? "[lightgray]+" + (active.length - 2) + " more" : ""); }
function $f23(){ return (incoming != null && active.length == 0 ? "[scarlet]⚠ Boss wave next: [accent]" + incoming : ""); }
function $c24(idx){ return () => title(idx); }
