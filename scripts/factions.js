// v6.0: armies for the AI factions of a map tagged "synapse.factions" (e.g. "crux,malis"). Every 75 seconds each
// listed team that still has a core raises a group at one of its cores; groups grow and climb the tiers over the
// game (tier 1 at the start, tier 10 after about 40 minutes). They attack whatever enemy core is nearest:
// the player, the Spar, or each other.
const $Vars = Vars, $Math = Math, $Team = Team;
const LINES = [
    ["dagger", "mace", "fortress", "scepter", "reign", "synapse-dominion", "synapse-hegemon", "synapse-imperator", "synapse-autarch", "synapse-paramount"],
    ["crawler", "atrax", "spiroct", "arkyid", "toxopid", "synapse-theraphos", "synapse-nephilos", "synapse-arachnarch", "synapse-broodmother", "synapse-nyxarach"],
    ["flare", "horizon", "zenith", "antumbra", "eclipse", "synapse-corona", "synapse-syzygy", "synapse-totality", "synapse-occultation", "synapse-oblivion"],
    ["nova", "pulsar", "quasar", "vela", "corvus", "synapse-magnetar", "synapse-blazar", "synapse-singularity", "synapse-hypernova", "synapse-genesis"],
    ["synapse-pike", "synapse-halberd", "synapse-ironclad", "synapse-juggernaut", "synapse-colossus", "synapse-warden", "synapse-tyrant", "synapse-goliath", "synapse-titanus", "synapse-armageddon"],
    ["synapse-skiff", "synapse-cutter", "synapse-corsair", "synapse-marauder", "synapse-reaver", "synapse-scourge", "synapse-ravager", "synapse-devastator", "synapse-annihilator", "synapse-hurricane"],
    // v6.8.3: the strike line
    ["synapse-kestrel", "synapse-merlin", "synapse-harrier", "synapse-goshawk", "synapse-peregrine", "synapse-gyrfalcon", "synapse-condor", "synapse-lammergeier", "synapse-roc", "synapse-simurgh"],
    // v7.4: miasma, sniper, forge and orbital lines
    ["synapse-mote", "synapse-wisp", "synapse-haze", "synapse-miasma", "synapse-pall", "synapse-blight", "synapse-pestis", "synapse-plague", "synapse-contagion", "synapse-pandemic"],
    ["synapse-cinder", "synapse-ember", "synapse-scoria", "synapse-clinker", "synapse-smelter", "synapse-furnace", "synapse-crucible", "synapse-foundry", "synapse-caldera", "synapse-vulcan"],
    // v19.0: the burrowers
    ["synapse-tremor", "synapse-furrow", "synapse-scarp", "synapse-fissure", "synapse-chasm", "synapse-rift", "synapse-upheaval", "synapse-seismarch", "synapse-orogen", "synapse-pangaea"],
];
const EVERY = 60 * 75;
let teams = [], timer = 0, clock = 0, wave = 0;

Events.on(EventType.WorldLoadEvent, () => {
    teams = []; timer = 0; wave = 0;
    let tag = $Vars.state.rules.tags.get("synapse.factions", "");
    if(tag == "" || $Vars.net.client()) return;
    tag.split(",").forEach($f2);
    clock = parseFloat($Vars.state.rules.tags.get("synapse.factions.clock", "0")) || 0;
    if(teams.length > 0) Log.info("[Synapse] factions: raising armies for " + teams.map($f3).join(", "));
});

function raise(team){
    let cores = team.cores();
    if(cores.size == 0) return;
    let mins = clock / 3600, tier = $Math.min(9, $Math.floor(mins / 4.3));
    let core = cores.random();
    let lines = [LINES[$Math.floor($Math.random() * LINES.length)], LINES[$Math.floor($Math.random() * LINES.length)]];
    let n = tier < 5 ? $Math.min(12, 2 + $Math.floor(mins / 3)) : $Math.max(1, 5 - (tier - 5));
    for(let k = 0; k < lines.length; k++){
        for(let i = 0; i < n; i++){
            // mostly this tier, sometimes one or two below it
            let t = $Math.max(0, tier - ($Math.random() < 0.35 ? 1 + $Math.floor($Math.random() * 2) : 0));
            let type = $Vars.content.unit(lines[k][t]);
            if(type == null || !Units.canCreate(team, type)) continue;
            let a = $Math.random() * 360, r = core.block.size * 4 + 24 + $Math.random() * 40;
            let u = type.spawn(team, core.x + Angles.trnsx(a, r), core.y + Angles.trnsy(a, r));
            u.rotation = a;
            if(t >= 5) u.shield = 1500 * (t - 4);
            Fx.spawnShockwave.at(u.x, u.y, $Math.min(60, type.hitSize));
        }
    }
}

Events.run(Trigger.update, () => {
    if(teams.length == 0 || !$Vars.state.isPlaying() || $Vars.net.client()) return;
    clock += Time.delta;
    if((timer += Time.delta) < EVERY) return;
    timer = 0; wave++;
    $Vars.state.rules.tags.put("synapse.factions.clock", "" + $Math.floor(clock));
    teams.forEach($f4);
});

module.exports = {teams: () => teams, raise: raise, setClock: c => { clock = c; }};
function $t1(t){ try{ $b1(t); }catch(e){ Log.err("[Synapse] factions: " + e); } }
function $b1(t){ raise(t); }
function $f2(n){ for(let i = 0; i < $Team.all.length; i++) if($Team.all[i].name == n.trim()){ teams.push($Team.all[i]); break; } }
function $f3(t){ return (t.name); }
function $f4(t){ $t1(t); }
