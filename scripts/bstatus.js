// v8.8: status effects for buildings. The engine gives buildings no statuses, so this module keeps its own per-building
// table and drives the effects with the hooks buildings do have (timeScale slowdown, heal suppression, damage).
// Each building status is also a StatusEffect content entry (name, colour, icon, database text), which buildings use only here.
//   Crushed    - takes 35% more damage from bullets                     (Dominion and Pike lines, Gravehorn)
//   Rusting    - repairs reach it at 30% strength                       (Miasma and Glaucus lines)
//   Jammed     - runs at a quarter speed: turrets, factories, drills    (Strike, Magnetar and Hover lines)
//   Frozen     - stops working entirely until it thaws                  (Frost line)
//   Molten     - burns away 1.5% of its health a second; repairs at half strength (Forge and Corona lines)
//   Irradiated - loses 1% of its health a second and spreads to neighbouring blocks (Orbital line)
//   Cracked    - takes 20% more damage from bullets                     (Dodeca and Sniper lines)
//   Flooded    - runs at 60% speed                                      (Bowhead line)
//   Webbed     - runs at 40% speed                                      (Theraphos line)
//   Overgrown  - Spar flesh grows over it: 0.8% of its health a second, and it cannot be repaired at all (every Spar)
// Unit weapons apply these when their bullets hit a building (BuildDamageEvent); scripted strikes call area().
// Durations grow with tier; tiers 1-4 apply them for a third as long. Health changes are server-side only.
const $EventType = EventType, $Math = Math, $Vars = Vars, $Mathf = Mathf, $Draw = Draw, $Color = Color, $Lines = Lines;
let tiers = require("tiers");
const DEF = {
    crushed:    {dmgTaken: 1.35},
    rusting:    {heal: 0.3},
    jammed:     {slow: 0.25},
    frozen:     {slow: 0.02},
    molten:     {dot: 0.015, heal: 0.5},
    irradiated: {dot: 0.01, spread: true},
    cracked:    {dmgTaken: 1.2},
    flooded:    {slow: 0.6},
    webbed:     {slow: 0.4},
    overgrown:  {dot: 0.008, heal: 0}
};
const LINES = {
    crushed: ["dominion hegemon imperator autarch paramount", "pike halberd ironclad juggernaut colossus warden tyrant goliath titanus armageddon", "wild-gravehorn"],
    rusting: ["mote wisp haze miasma pall blight pestis plague contagion pandemic", "glaucus tethys hexabranch chromodoris thalassa"],
    jammed: ["kestrel merlin harrier goshawk peregrine gyrfalcon condor lammergeier roc simurgh", "magnetar blazar singularity hypernova genesis",
             "skiff cutter corsair marauder reaver scourge ravager devastator annihilator hurricane"],
    frozen: [""],
    molten: ["cinder ember scoria clinker smelter furnace crucible foundry caldera vulcan", "corona syzygy totality occultation oblivion"],
    irradiated: [""],
    cracked: ["dodeca icosa myriad chiliagon apeiron", ""],
    flooded: ["bowhead cachalot leviathan kraken tiamat"],
    webbed: ["theraphos nephilos arachnarch broodmother nyxarach"]
};
let S = {};                 // name -> StatusEffect (for colour, icon, localized name)
let byBullet = new ObjectMap();   // BulletType -> [name, ticks]
let table = {}, count = 0;  // building pos -> {b, s: {name: ticks}, hp}
let tickAcc = 0;

function dur(tier, basic){ let t = 120 + tier * 30; return basic ? t / 3 : t; }
function reg(bt, name, ticks, depth){
    if(bt == null || depth > 2) return;
    if(byBullet.get(bt) == null) byBullet.put(bt, [name, ticks]);
    reg(bt.fragBullet, name, ticks, depth + 1);
}

Events.on($EventType.ContentInitEvent, () => {
    $t1();
});
Events.on($EventType.WorldLoadEvent, () => { table = {}; count = 0; });

function apply(b, name, ticks){
    if(b == null || !b.isValid() || DEF[name] == null || b.block.health > 1e8) return;
    let e = table[b.pos()];
    if(e == null || e.b != b){ if(e == null) count++; e = {b: b, s: {}, hp: b.health}; table[b.pos()] = e; }
    e.s[name] = $Math.max(e.s[name] || 0, ticks);
}
function area(team, x, y, r, name, ticks){
    $Vars.indexer.allBuildings(x, y, r, cons($c5(team, name, ticks)));
}
function has(b, name){ let e = b == null ? null : table[b.pos()]; return e != null && e.b == b && (e.s[name] || 0) > 0; }

Events.on($EventType.BuildDamageEvent, ev => {
    return $t2(ev);
});

Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || count == 0) return;
    $t3();
});

// overlays: a tinted pulse in the status colour, small icons in the corner, and a look for the strongest ones
Events.run(Trigger.draw, () => {
    if(count == 0) return;
    $t4();
});

module.exports = {apply: apply, area: area, has: has};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] building status init: " + e); } }
function $b1(){
        for(let k in DEF) S[k] = $Vars.content.statusEffect("synapse-" + k);
        for(let name in LINES){
            LINES[name].forEach($c6(name));
        }
        $Vars.content.units().each(cons($f7));
    }
function $t2(ev){ try{ return $b2(ev); }catch(err){} }
function $b2(ev){
        let b = ev.build, bu = ev.source;
        if(b == null || bu == null) return;
        let e = table[b.pos()];
        // damage-taken multipliers from statuses already on it
        if(e != null && e.b == b && !$Vars.net.client()){
            let m = 1;
            for(let k in e.s) if(e.s[k] > 0 && DEF[k].dmgTaken) m *= DEF[k].dmgTaken;
            if(m > 1){ b.damage(bu.team, bu.damage * bu.type.buildingDamageMultiplier * (m - 1)); e.hp = b.health; }
        }
        let st = byBullet.get(bu.type);
        if(st != null && b.team != bu.team) apply(b, st[0], st[1]);
    }
function $t3(){ try{ $b3(); }catch(err){ Log.err("[Synapse] building status: " + err); } }
function $b3(){
        let dt = Time.delta, sec = (tickAcc += dt) >= 30;
        if(sec) tickAcc = 0;
        let server = !$Vars.net.client(), dead = [];
        for(let pos in table){
            let e = table[pos], b = e.b;
            if(b == null || !b.isValid() || b.dead){ dead.push(pos); continue; }
            let any = false, slow = 1, heal = 1, dot = 0, spread = false;
            for(let k in e.s){
                if(e.s[k] <= 0) continue;
                e.s[k] -= dt; any = true;
                let d = DEF[k];
                if(d.slow != null) slow = $Math.min(slow, d.slow);
                if(d.heal != null) heal = $Math.min(heal, d.heal);
                if(d.dot) dot += d.dot;
                if(d.spread) spread = true;
            }
            if(!any){ dead.push(pos); continue; }
            if(slow < 1) b.applySlowdown(slow, 3);
            if(heal == 0) b.applyHealSuppression(3);
            if(server){
                if(heal > 0 && heal < 1 && b.health > e.hp) b.health = e.hp + (b.health - e.hp) * heal;   // repairs land weaker
                if(sec && dot > 0) b.damage(b.maxHealth * dot * 0.5);
                if(sec && spread && $Mathf.chance(0.25) && b.proximity.size > 0){
                    let n = b.proximity.get($Mathf.random(b.proximity.size - 1));
                    if(n != null && n.team == b.team) apply(n, "irradiated", $Math.max(30, (e.s.irradiated || 0) * 0.5));
                }
            }
            e.hp = b.health;
        }
        dead.forEach($f8);
    }
function $t4(){ try{ $b4(); }catch(err){} }
function $b4(){
        let cam = Core.camera, cx = cam.position.x, cy = cam.position.y, hw = cam.width / 2 + 64, hh = cam.height / 2 + 64;
        for(let pos in table){
            let e = table[pos], b = e.b;
            if(b == null || !b.isValid() || $Math.abs(b.x - cx) > hw || $Math.abs(b.y - cy) > hh) continue;
            let half = b.block.size * 4, n = 0;
            $Draw.z(Layer.blockOver + 0.5);
            for(let k in e.s){
                if(e.s[k] <= 0 || S[k] == null) continue;
                let st = S[k], a = $Math.min(1, e.s[k] / 30);
                $Draw.color(st.color, (0.14 + $Mathf.absin(Time.time + b.id, 8, 0.1)) * a);
                Fill.rect(b.x, b.y, half * 2, half * 2);
                if(k == "frozen"){ $Draw.color($Color.white, 0.7 * a); $Lines.stroke(1); $Lines.poly(b.x, b.y, 4, half * 1.15, 45); }
                else if(k == "webbed"){ $Draw.color($Color.white, 0.5 * a); $Lines.stroke(0.6); $Lines.line(b.x - half, b.y - half, b.x + half, b.y + half); $Lines.line(b.x - half, b.y + half, b.x + half, b.y - half); }
                else if((k == "molten" || k == "irradiated" || k == "overgrown") && !$Vars.state.isPaused() && $Mathf.chanceDelta(0.04)) Fx.smeltsmoke.at(b.x + $Mathf.range(half), b.y + $Mathf.range(half), st.color);
                if(n < 3 && st.uiIcon != null){ $Draw.color($Color.white, a); $Draw.rect(st.uiIcon, b.x - half + 3 + n * 6, b.y + half - 3, 5, 5); }
                n++;
            }
        }
        $Draw.reset();
    }
function $c5(team, name, ticks){ return b => { if(b.team != team) apply(b, name, ticks); }; }
function $c6(name){ return line => {
                let names = line.split(" ");
                let five = names.length == 5 && name != "frozen";      // five-unit lines start at tier 6
                names.forEach($c9(five, name));
            }; }
function $f7(u){
            if(u.name.indexOf("synapse-spar-") != 0) return;
            let ticks = 90 + $Math.min(10, u.health / 2000) * 20;
            u.weapons.each(cons($c10(ticks)));
        }
function $f8(p){ delete table[p]; count--; }
function $c9(five, name){ return (n, i) => {
                    let u = $Vars.content.unit("synapse-" + n); if(u == null) return;
                    let tier = five ? i + 5 : i, ticks = dur(tier, tiers.basic(u));
                    u.weapons.each(cons($c11(name, ticks)));
                }; }
function $c10(ticks){ return w => reg(w.bullet, "overgrown", ticks, 0); }
function $c11(name, ticks){ return w => reg(w.bullet, name, ticks, 0); }
