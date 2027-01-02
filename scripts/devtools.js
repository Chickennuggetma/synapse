// v12.0: developer tools. Puts one global, `Dev` (also Synapse.dev), into the script scope, so the in-game console (F8), the server
// console's `js` command and test scripts can reach the mod's modules and set up test scenes in one line:
//     Dev.spawn("warhammer", Team.crux, x, y)            spawn a unit (short names get the synapse- prefix)
//     Dev.spawn("juggernaut", Team.sharded, x, y, 6, true)   six of them, held still and disarmed
//     Dev.dummy(x, y)                                     an indestructible, harmless target
//     Dev.put("longinus", tx, ty, Team.sharded, "neutronium", 20)   place a block and load it
//     Dev.wipe()                                          remove every unit that is not a core unit
//     Dev.stage("imperator")                              (client) one unit, one target, camera on it, HUD hidden
//     Dev.mod.flail / .overheat / .arsenal / .codex ...   the mod's own modules
//     Dev.report(u)                                       one line about a unit: health, statuses, mounts
// Nothing here runs unless it is called.
const $Vars = Vars, $StatusEffects = StatusEffects, $Math = Math, $Team = Team;
let mods = {};
let prof = null;
try{ prof = require("profiler"); }catch(e){}
["cribs", "jokes", "nests", "bigdrill", "toynuke", "gulpo", "wild", "statfx", "dynamos", "hd", "lifeline", "warpgate", "healturrets", "rest", "bigbreak", "omni", "signature", "farsight", "deep", "whisper", "quiet", "godport", "drift", "burrow", "softedge", "gone", "calmlegs", "onefree", "goo", "sparhunt", "sparbody", "autobattle", "battlelog", "ground", "calmfloor", "rotorstall", "soundmix", "john", "octaplex", "atropos", "brood", "legblades", "anchor", "crash", "nukedrop", "lessons", "steps", "height", "shieldsense", "genesis", "runes", "oblivion2", "oblivion-wrath", "oblivion-dread", "arena", "omni", "zoom", "nocore", "exits", "eclipse", "paramount2", "latch", "tierone", "micro", "walled", "turretwall", "flashwarn", "vehicle", "vehphys", "vehiclecat", "sky", "nuke", "cargo", "sandbox", "sandcore", "terrain", "sectors", "terrainview", "deaths", "sizes", "order", "research", "conveyors", "loadout", "turretlines", "multimetal", "multifactory", "powernodes", "omni", "canisters", "conflux", "mini", "crusher", "wild", "lazytex", "fortline2", "slagstride", "fortline", "traits", "corenet", "aicores", "loadout", "kit", "warriors", "duranium", "fortline", "eschaton", "hoverline", "nyxarach", "spectator", "proteus", "arena", "rogue", "neural_command", "neural_vanguard", "summoner", "nocore", "tankarmor", "heli2", "wheels", "motes", "spar", "naval2", "monoline", "flaremiss", "oblivion", "tethys", "beacon", "flail", "arsenal", "codex", "veteran", "rage", "bossbar", "factory", "vis", "bosses13", "factorybrain", "guard", "upgrade", "ascendants", "modwaves", "gates", "menufit", "turrets", "adaptive", "cull", "junctions", "magmatite", "routing", "ammofx", "newturrets", "mechanics", "lineweapons", "burninggod", "francis", "enemybuild", "liquidstore", "statfix", "wardenfx", "turretanim", "teamicons", "supportbuffs", "apache", "err", "culmination", "culmination2", "culmination3", "culmination4", "calibrator", "bigschem", "retire", "soundmix", "paramount2", "legdangle", "hyperfield", "theraphos", "crawljump", "arachnarch", "broodmother", "nyxarach"].forEach(n => { let k = prof == null ? null : prof.cur; if(k != null) prof.cur = n; $t1(n); if(k != null) prof.cur = k; });

function utype(n){ return $Vars.content.unit(n) || $Vars.content.unit("synapse-" + n); }
function hold(u){ u.apply($StatusEffects.unmoving, 999999); u.apply($StatusEffects.disarmed, 999999); return u; }

let api = {
    prof: prof,
    mod: mods,
    unit: utype,
    spawn(name, team, x, y, n, held){
        let t = utype(name), last = null;
        if(t == null){ Log.info("[Synapse] no unit " + name); return null; }
        n = n || 1;
        let cols = $Math.ceil($Math.sqrt(n)), gap = t.hitSize * 1.5 + 8;
        for(let i = 0; i < n; i++){
            last = t.spawn(team || $Team.crux, x + (i % cols) * gap, y + $Math.floor(i / cols) * gap);
            if(held) hold(last);
        }
        return last;
    },
    dummy(x, y, team){
        let u = UnitTypes.reign.spawn(team || $Team.crux, x, y);
        hold(u); u.maxHealth = 1e9; u.health = 1e9;
        return u;
    },
    put(name, tx, ty, team, item, n){
        let b = $Vars.content.block(name) || $Vars.content.block("synapse-" + name), tl = $Vars.world.tile(tx, ty);
        if(b == null || tl == null) return null;
        tl.setBlock(b, team || $Team.sharded, 0);
        let bd = tl.build;
        if(item != null && bd != null){
            let it = $Vars.content.item(item) || $Vars.content.item("synapse-" + item);
            for(let i = 0; i < (n || 10); i++) bd.handleItem(bd, it);
        }
        return bd;
    },
    wipe(){ Groups.unit.each(cons($f2)); Groups.bullet.clear(); },
    cheat(team){ $Vars.state.rules.teams.get(team || $Team.sharded).cheat = true; },
    report(u){
        if(u == null) return "null";
        let s = u.type.name + " hp " + $Math.round(u.health) + "/" + $Math.round(u.maxHealth) + " at " + $Math.round(u.x) + "," + $Math.round(u.y) + " rot " + $Math.round(u.rotation) + " [";
        $Vars.content.statusEffects().each(cons(e => { if(u.hasEffect(e)) s += e.name + " "; }));
        s += "] mounts:";
        for(let i = 0; i < u.mounts.length; i++){ let m = u.mounts[i]; s += " " + m.weapon.name.replace("synapse-", "") + (m.shoot ? "*" : "") + (m.bullet != null ? "~" : ""); }
        return s;
    },
    // client only: every Synapse content whose icon or a drawn texture region is the "oh no" error texture
    missing(){
        if($Vars.headless) return "client only";
        let err = Core.atlas.find("error"), out = [];
        let OPTIONAL = ["customShadowRegion", "teamRegion", "rimRegion", "edgeGlowRegion", "glowRegion", "capRegion"];
        let all = new Seq(); all.addAll($Vars.content.units()); all.addAll($Vars.content.blocks()); all.addAll($Vars.content.items());
        all.addAll($Vars.content.liquids()); all.addAll($Vars.content.statusEffects());
        all.each(cons($c3(err, out, OPTIONAL)));
        return out;
    },
    stage(name, zoom){
        api.wipe();
        let p = $Vars.player, x = p.x, y = p.y;
        let u = api.spawn(name, $Team.sharded, x, y); if(u == null) return null;
        u.rotation = 90; u.apply($StatusEffects.unmoving, 999999);
        api.dummy(x, y + $Math.max(120, u.type.maxRange * 0.5));
        if(!$Vars.headless){
            Core.camera.position.set(x, y + u.hitSize * 0.4);
            $Vars.renderer.setScale(zoom || Mathf.clamp(260 / u.hitSize, 0.6, 6));
            $Vars.ui.hudfrag.shown = false;
        }
        return u;
    }
};

// main.js already publishes `Synapse` (the brain's console API); the tools hang off it as Synapse.dev, and are also
// reachable as the short global `Dev`.
try{
    let scope = $Vars.mods.getScripts().scope;
    scope.Dev = api;
    if(scope.Synapse != null) scope.Synapse.dev = api;
}catch(e){ Log.err("[Synapse] devtools: " + e); }

module.exports = api;
function $t1(n){ try{ $b1(n); }catch(e){} }
function $b1(n){ mods[n] = require(n); }
function $f2(u){ if(!u.spawnedByCore) u.remove(); }
function $c3(err, out, OPTIONAL){ return c => {
            if(c.minfo == null || c.minfo.mod == null || c.minfo.mod.name != "synapse") return;
            if(c.uiIcon == err || c.fullIcon == err) out.push(c.name + ":icon");
            if(c instanceof UnitType){ if(c.region == err) out.push(c.name + ":region"); return; }
            if(!(c instanceof Block) || c.isHidden()) return;
            let fs = c.getClass().getFields();
            for(let i = 0; i < fs.length; i++){
                let f = fs[i];
                if(f.getType() != TextureRegion || OPTIONAL.indexOf(f.getName()) >= 0) continue;
                if(f.get(c) == err) out.push(c.name + "." + f.getName());
            }
        }; }
