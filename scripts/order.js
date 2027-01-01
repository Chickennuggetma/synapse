// v6.8.1: list Synapse units in a sensible order (line by line, smallest to biggest) everywhere the game lists units
// (core database, unit pickers). Mindustry loads a mod's unit files alphabetically, so the Strike line used to read
// Condor, Goshawk, Gyrfalcon, Harrier, Kestrel... Here the mod's slice of the unit list is re-sorted once at load and
// every content id is renumbered to match its new index (ids must equal list indices for getByID). Saves map content
// by name and every client sorts identically, so this is safe for saves and multiplayer.
// v17.0: whole lines, the vanilla tiers included, from the tier 1 units up
const $EventType = EventType, $Log = Log, $Vars = Vars;
const LINES = [
    ["stiletto", "dagger", "mace", "fortress", "scepter", "reign", "dominion", "hegemon", "imperator", "autarch", "paramount"],
    ["twinkle", "nova", "pulsar", "quasar", "vela", "corvus", "magnetar", "blazar", "singularity", "hypernova", "genesis"],
    ["skitter", "crawler", "atrax", "spiroct", "arkyid", "toxopid", "theraphos", "nephilos", "arachnarch", "broodmother", "nyxarach"],
    ["midge", "flare", "horizon", "zenith", "antumbra", "eclipse", "corona", "syzygy", "totality", "occultation", "oblivion"],
    ["nibbler", "mono", "poly", "mega", "quad", "oct", "dodeca", "icosa", "myriad", "chiliagon", "apeiron"],
    ["minnow", "risso", "minke", "bryde", "sei", "omura", "bowhead", "cachalot", "leviathan", "kraken", "tiamat"],
    ["sprat", "retusa", "oxynoe", "cyerce", "aegires", "navanax", "glaucus", "tethys", "hexabranch", "chromodoris", "thalassa"],
    ["bodkin", "pike", "halberd", "ironclad", "juggernaut", "colossus", "warden", "tyrant", "goliath", "titanus", "armageddon"],
    ["dinghy", "skiff", "cutter", "corsair", "marauder", "reaver", "scourge", "ravager", "devastator", "annihilator", "hurricane"],
    ["wren", "kestrel", "merlin", "harrier", "goshawk", "peregrine", "gyrfalcon", "condor", "lammergeier", "roc", "simurgh"],
    ["speck", "mote", "wisp", "haze", "miasma", "pall", "blight", "pestis", "plague", "contagion", "pandemic"],
    ["matchstick", "cinder", "ember", "scoria", "clinker", "smelter", "furnace", "crucible", "foundry", "caldera", "vulcan"],
    ["dab", "salve", "balm", "tonic", "remedy", "buttress", "panacea", "aegis", "sanctum", "haven", "elysium"],
    ["crib", "cradle", "nursery", "workshop", "atelier", "manufactory", "fabricator", "hatchery", "matriarch", "progenitor", "demiurge"],
    ["pebble", "tremor", "furrow", "scarp", "fissure", "chasm", "rift", "upheaval", "seismarch", "orogen", "pangaea"],
    ["redoubt", "ravelin", "barbican", "donjon", "stronghold", "casemate", "hornwork", "crownwork", "citadel", "acropolis"],
    ["alpha", "beta", "gamma", "epsilon", "zeta", "eta", "ascendant"]
];
const SPAR_WORKERS = ["spar-tender", "spar-weaver", "spar-mason", "spar-architect"];

let ASC = {};
try{ ASC = require("ascendant-data").units; }catch(e){}
const BOSSES = ["warmonger", "harbinger", "amalgam", "worldforge", "gulpo", "warhammer", "paragrim", "ice-mage", "radiance", "apache", "octaplex", "err", "proteus", "burning-eye", "burning-god", "culmination", "purple-francis", "john-mindustry"];
const bare = u => { let n = String(u.name); return n.indexOf("synapse-") == 0 ? n.substring(8) : n; };
/** [group, place]: lines, then Erekir and other vanilla units in their own order, Spar and wildlife, bosses, one-offs, missiles */
function key(u, k){
    let n = bare(u), N = LINES.length, ours = n != String(u.name);
    for(let i = 0; i < N; i++){ let t = LINES[i].indexOf(n); if(t >= 0) return [i, t]; }
    if(!ours) return [N, k];
    if(SPAR_WORKERS.indexOf(n) >= 0 || n.indexOf("spar-") == 0 || n.indexOf("wild-") == 0) return [N + 1, u.health];
    let b = BOSSES.indexOf(n); if(b >= 0) return [N + 2, u.health];
    return [/missile|warhead|nuke|grenade|icbm/.test(n) ? N + 4 : N + 3, u.health];
}

Events.on($EventType.ContentInitEvent, () => {
    $t1();
});

// v14.45: the Synapse turrets in the build menu, from the most basic to the quirkiest. Upgrades of one turret share its
// size-picker slot (sizes.js families: Picket -> Lookout -> Longwatch, Segment -> Bulwark -> Aegis Array, Wave ->
// Tsunami -> Riptide -> ... -> Stormsurge, Scorch -> Immolator -> ..., Parallax -> Huge -> Massive -> Colossal) and are
// listed right behind it. Turrets missing from the list keep their old order after the listed ones.
const TURRETS = ["quartet", "volley", "fusillade", "phantasm", "spray", "flakburst", "skyscreen", "cumulus", "stratos", "graupel", "hailstorm",
    "bombard", "meteorfall", "voltaic", "fulgur", "thunderlance", "stormcaller", "brazier", "pyre", "picket", "lookout", "longwatch", "gravemark", "bulwark", "aegis-array", "tempest", "swarmbane", "pyroclast",
    "riptide", "maelstrom", "typhoon", "stormsurge", "immolator", "conflagration", "gehenna", "huge-parallax", "massive-parallax",
    "colossal-parallax", "chronolock", "tether", "undertow", "skybreaker", "longinus", "kindler", "cataclysm", "ragnarok", "requiem",
    "eventide", "behemoth", "sunspear", "deicide", "worldsplitter", "event-horizon", "oracle", "singularity-well", "wreckshot"];
Events.on($EventType.ContentInitEvent, () => {
    $t2();
});

// v15.09: a size family's members sit side by side in the block list, at the place of its first member. The build menu
// lists blocks in this order and shows one member per family, so the shown block now always takes the same slot no matter
// which size was used last (before, every size sat at its own place and the whole menu shifted). Families hold blocks
// of one category; a member in another category stays where it is.
// (keys start with "$": vanilla has a block called "constructor", which every JS object already "contains")
let slots = 0;
Events.on($EventType.ContentInitEvent, () => {
    $t3();
});

module.exports = {turrets: TURRETS, lines: LINES};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] unit order: " + e); } }
function $b1(){
        let seq = $Vars.content.getBy(ContentType.unit), all = []; for(let i = 0; i < seq.size; i++) all.push({u: seq.get(i), k: key(seq.get(i), i), o: i});
        all.sort($f4); all.forEach($c5(seq));
        $Log.info("[Synapse] unit list ordered (" + all.length + " units)");
        let N = LINES.length; all.forEach($c6(N));
    }
function $t2(){ try{ $b2(); }catch(e){ $Log.err("[Synapse] turret order: " + e); } }
function $b2(){
        let seq = $Vars.content.getBy(ContentType.block), idx = [], mod = [];
        for(let i = 0; i < seq.size; i++){ let b = seq.get(i); if(b.name.indexOf("synapse-") == 0 && b.category == Category.turret){ idx.push(i); mod.push(b); } }
        let keyed = mod.map($f7);
        keyed.sort($f8);
        for(let j = 0; j < idx.length; j++){ seq.set(idx[j], keyed[j].b); keyed[j].b.id = idx[j]; }
        $Log.info("[Synapse] turret list ordered (" + idx.length + " turrets)");
    }
function $t3(){ try{ $b3(); }catch(e){ $Log.err("[Synapse] block order: " + e); } }
function $b3(){
        let seq = $Vars.content.getBy(ContentType.block), all = [], fam = {}, done = {}, out = [];
        for(let i = 0; i < seq.size; i++) all.push(seq.get(i));
        require("sizes").familyNames.forEach($c9(fam));
        all.forEach(b => {
            let f = fam["$" + b.name];
            if(f == null){ out.push(b); return; }
            if(b != f.head) return;
            f.list.forEach(m => { if(!done["$" + m.name]){ done["$" + m.name] = true; out.push(m); } });
            slots++;
        });
        let add = $Vars.content.block("additive-reconstructor"), pre = ["synapse-micro-fabricator", "ground-factory"].map($f10).filter($f11);      // v23.1 (user): these two on their own, right before the Additive Reconstructor
        if(add != null){ out = out.filter($c12(pre)); let at = out.indexOf(add); out = out.slice(0, at).concat(pre, out.slice(at)); }
        if(out.length != all.length || out[0] != all[0]) throw "lost blocks: " + out.length + " / " + all.length;
        out.forEach($c13(seq));
        $Log.info("[Synapse] " + slots + " size families keep one slot each in the build menu");
    }
function $f4(a, b){ return (a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.o - b.o); }
function $c5(seq){ return (q, i) => { seq.set(i, q.u); q.u.id = i; }; }
function $c6(N){ return q => {       // the database: Organic, Bosses, and One-offs (made by other units, turrets that walk, ships of one of a kind)
            let u = q.u, g = q.k[0]; if(g == N + 1){ u.databaseCategory = "organic"; u.databaseTag = u.naval ? "organic-water" : u.flying ? "organic-air" : "organic-land"; }
            else if(g == N + 2){ u.databaseCategory = "special"; u.databaseTag = "special-boss"; }
            else if(g >= N + 3){ u.databaseCategory = "special"; u.databaseTag = /eschaton|vehicle|proteus/.test(u.name) ? "special-turned" : g == N + 4 ? "special-missile" : "special-made"; } }; }
function $f7(b, k){ let t = TURRETS.indexOf(b.name.substring(8)); return {b: b, k: t >= 0 ? t : TURRETS.length + k}; }
function $f8(a, c){ return (a.k - c.k); }
function $c9(fam){ return names => {
            let list = names.map($f14).filter($c15(fam));
            if(list.length < 2) return;
            // the anchor is the first vanilla member (else the first that is not a Mini): it keeps its place
            let head = list.filter($f16)[0] || list.filter($f17)[0] || list[0];
            list = list.filter($c18(head));
            // the Shard has rules of its own (core zones) and can show next to the picked core: it goes first, so it never pushes one aside
            list = list.filter($f19).concat(list.filter($f20));
            list.forEach(b => fam["$" + b.name] = {head: head, list: list});
        }; }
function $f10(n){ return ($Vars.content.block(n)); }
function $f11(b){ return (b != null); }
function $c12(pre){ return b => pre.indexOf(b) < 0; }
function $c13(seq){ return (b, i) => { seq.set(i, b); b.id = i; }; }
function $f14(n){ return ($Vars.content.block(n)); }
function $c15(fam){ return b => b != null && fam["$" + b.name] == null; }
function $f16(b){ return (String(b.name).indexOf("synapse-") != 0); }
function $f17(b){ return (String(b.name).indexOf("synapse-mini-") != 0); }
function $c18(head){ return b => b.category == head.category; }
function $f19(b){ return (b.buildVisibility == BuildVisibility.coreZoneOnly); }
function $f20(b){ return (b.buildVisibility != BuildVisibility.coreZoneOnly); }
