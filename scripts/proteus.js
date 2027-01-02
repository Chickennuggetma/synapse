const $Color = Color, $EventType = EventType, $Vars = Vars, $Math = Math, $Effect = Effect, $Angles = Angles, $Time = Time, $Units = Units, $Groups = Groups, $Fx = Fx, $Mathf = Mathf, $Layer = Layer, $Draw = Draw, $Fill = Fill, $Lines = Lines, $Pal = Pal, $Log = Log, $Items = Items, $StatusEffects = StatusEffects;
const vis = require("vis");    // v15.08 tools/visify.py
// v14.92-v14.93: Proteus - the unit that never stops evolving (and, in Synapse canon, the seed of the Culmination).
//
// GENOME (per Proteus, saved in the rules tags "synapse-proteus-<gid>"; the head's unit.flag = gid):
//   lv, xp, c (head body), t {trait: stacks}, w [[kind, tier, part]] weapon pairs (part 0 = head, else a segment id),
//   pd (point defence), sg [{id, c}] segments (head -> tail), ns (next segment id), sp (Spar grown inside it), cl.
// Every level: health x1.15, damage x1.11, armour +0.8, bigger (hitSize 14 x (1 + 0.055 lv)). Each level-up it
// EVOLVES what the situation calls for (sense() -> choose()):
//   traits with drawbacks (plating, engine, regen, shield, sensor, spikes, reactor, biomass lv 20+, tendrils lv 35+),
//   weapon pairs (8 kinds x 4 sizes) placed on the body part with the fewest guns, bigger / better guns, point
//   defence, "grows larger", a new head body (legs, mech, tank, hover, wings, hull),
//   v14.93: SEGMENTS (lv 8+): a body that trails behind the head, each one a real unit (same movement types) that
//   carries its own guns and evolves its own body class; guns spread along the body instead of bunching on the head.
//   v14.93: SPAR: touching Spar (units or tissue) lets Spar take root inside it - flesh grows through its plates and it
//   breeds Spar organisms for its own team (stronger with more stacks and levels).
//   v14.93: THE CULMINATION: at level 80+ with 12+ segments, Spar inside and neural tendrils it becomes the
//   Culmination (a real one, on its team).
// Segments are units whose flag is -(gid x 100000 + segment id): the script places them along the head's trail and
// gives them a no-move AIController (they aim and fire on their own); a segment that dies is lost (and can regrow);
// when the head dies the whole body dies. Weapon ranges are stretched per mount so rear guns reach what the head fights.
(function(){
const kit = require("kit");
const CH = {legs: "synapse-proteus", mech: "synapse-proteus-mech", tank: "synapse-proteus-tank", hover: "synapse-proteus-hover",
            fly: "synapse-proteus-flyer", naval: "synapse-proteus-naval"};
const KINDS = ["gun", "cannon", "missiles", "laser", "flamer", "artillery", "flak", "sapper", "pod", "railgun", "nuke"];
// v14.96: missile pods (homing missile units), a slow-turning sniper railgun, a nuke pod (rare, huge blast)
const KNAME = {gun: "guns", cannon: "cannons", missiles: "missile racks", laser: "lasers", flamer: "flamers", artillery: "artillery", flak: "flak guns",
               sapper: "sappers", pod: "missile pods", railgun: "railguns", nuke: "nuke pods"};
const TRAITS = {
    plating:  {hp: 1.25, arm: 4, spd: 0.93, max: 8, txt: "plating (+health, +armour / slower)"},
    engine:   {spd: 1.18, hp: 0.93, max: 3, txt: "engine (faster / frailer)"},
    regen:    {heal: 0.003, dmg: 0.95, max: 4, txt: "regenerator (heals / weaker hits)"},
    shield:   {sh: 0.2, spd: 0.95, max: 5, txt: "shield (+shield / slower)"},
    sensor:   {dmg: 1.15, hp: 0.95, max: 5, txt: "sensor eye (harder hits / frailer)"},
    spikes:   {spk: 1, arm: -2, max: 4, txt: "spikes (hurts to touch / less armour)"},
    reactor:  {rel: 1.12, hp: 0.93, max: 4, txt: "reactor (fires faster / frailer)"},
    biomass:  {hp: 1.3, dmg: 0.92, min: 20, max: 12, txt: "biomass (+health / weaker hits)"},
    tendrils: {tnd: 1, spd: 0.92, min: 35, max: 3, txt: "neural tendrils (takes control of organics / slower)"},
    anchor:   {kb: 0.35, spd: 0.94, max: 3, txt: "anchor claws (much harder to knock back or pull / slower)"}
};
const CHMOD = {legs: {arm: -2, kb: 0.7, txt: "spider legs (climbs walls, grips: hard to push)"}, mech: {hp: 1.15, kb: 0.4, txt: "mech legs (+health, steady)"},
               tank: {arm: 6, hp: 1.1, kb: 0.8, txt: "tank treads (+armour, +health, very hard to push)"}, hover: {hp: 0.9, spd: 1.3, txt: "hover skirt (crosses water, fast)"},
               fly: {hp: 0.75, arm: -3, txt: "wings (flies)"}, naval: {hp: 1.2, txt: "hull (sails)"}};
const BODY_NAME = {legs: "spider legs", mech: "mech legs", tank: "treads", hover: "a hover skirt", fly: "wings", naval: "a hull"};
const SPAR_BROOD = ["spar-mite", "spar-stinger", "spar-spitter", "spar-stalker", "spar-leaper", "spar-brute", "spar-harrier", "spar-ravager", "spar-maw", "spar-hydra", "spar-behemoth"];
const MOTE = {}; ["mote", "wisp", "haze", "miasma", "pall", "blight", "pestis", "plague", "contagion", "pandemic", "sporeling",
    "leechling", "blowfly", "plaguegrub", "pox", "hirudo"].forEach(n => MOTE["synapse-" + n] = true);
const C = {OUT: $Color.valueOf("3f414c"), D2: $Color.valueOf("4a4b53"), D: $Color.valueOf("6e7080"), M: $Color.valueOf("989aa4"),
           L: $Color.valueOf("b0b9c0"), DEEP: $Color.valueOf("2d2f39"), OR: $Color.valueOf("ffa664"), OR2: $Color.valueOf("d06b53"),
           G1: $Color.valueOf("3a5538"), G2: $Color.valueOf("5c8a4c"), G3: $Color.valueOf("86bd62"), G4: $Color.valueOf("b8e686"),
           P: $Color.valueOf("bf92f8"), FL: $Color.valueOf("8a2f3a"), FL2: $Color.valueOf("b8413f"), FL3: $Color.valueOf("e0737a")};
const RANGE = 220;            // the types' range (how close the AI walks); every gun is stretched to reach past it
const CULM_LV = 80, CULM_SEGS = 12;
const BABY_LV = -8; let BABY = null;        // v23.9: the Baby Proteus starts eight levels below a hatched one: same genome, same growth, and it turns into the real thing at level 0
let TYPES = {}, BYTYPE = {}, W = {}, PD = null, CULM = null, BROOD = [];
const G = {}, S = {}, TRACK = {}, POP = [], SEGU = {}, BREED = {}, DXP = {}, GHOST = {};
let CLOCK = 0;
// v14.94 hooks for the Evolution mode (rogue.js): CHOOSER {wants(u), pick(u, g, opts, done)} lets the player choose each
// evolution; AUTO(u) makes a part's guns aim and fire on their own; CULM_HOOK(head, player) after becoming the Culmination
let CHOOSER = null, AUTO = null, CULM_HOOK = null; const PENDING = {};                 // own clock (Time.time is not reliable in every context): segment respawn waits, Spar contact
const isSparTeam = t => t != null && t.id >= 13 && t.id <= 16;

Events.on($EventType.ContentInitEvent, () => {
    for(let k in CH){ let t = $Vars.content.unit(CH[k]); if(t != null){ TYPES[k] = t; BYTYPE[t.name] = k; } }
    BABY = $Vars.content.unit("synapse-proteus-baby"); if(BABY != null) BYTYPE[BABY.name] = "legs";
    let kt = $Vars.content.unit("synapse-proteus-kit");
    if(kt != null) kt.weapons.each(cons($f20));
    CULM = $Vars.content.unit("synapse-culmination");
    let pm = $Vars.content.unit("synapse-proteus-podmissile");
    if(pm != null){ pm.controller = func($f21); pm.aiController = prov($f22); }
    SPAR_BROOD.forEach($f23);
    $t1();
});
Events.on($EventType.ClientLoadEvent, () => {
    $t2();
});

const isP = u => u != null && BYTYPE[u.type.name] != null;
const flagOf = u => $Math.round(u.flag);
const isSeg = u => isP(u) && flagOf(u) < 0;
const gidOf = u => { let f = flagOf(u); return f > 0 ? f : f < 0 ? $Math.floor(-f / 100000) : 0; };
const sidOf = u => (-flagOf(u)) % 100000;
// ------------------------------------------------------------------ genome storage (rules tags: saved + synced)
function tags(){ return $Vars.state.rules.tags; }
// rules.tags.get(key, null) is ambiguous for Rhino (two get overloads): test with containsKey first
function tag(k){ let t = tags(); return t.containsKey(k) ? String(t.get(k)) : null; }
function load(gid){
    if(G[gid] == null){
        let s = tag("synapse-proteus-" + gid);
        if(s == null) return null;
        try{ G[gid] = JSON.parse(String(s)); }catch(e){ return null; }
        let g = G[gid];                                    // v14.92 genomes: weapons had no part, no segments
        g.w.forEach($f24);
        if(g.sg == null) g.sg = []; if(g.ns == null) g.ns = 1; if(g.sp == null) g.sp = 0; if(g.md == null) g.md = [];
    }
    return G[gid];
}
// the genome of a head (made on first sight) or of the head a segment belongs to
function genome(u){
    let f = flagOf(u);
    if(f < 0) return load(gidOf(u));
    if(f == 0){
        if($Vars.net.client()) return null;
        let gid = (parseInt(tag("synapse-proteus-next") || "0") || 0) + 1;
        tags().put("synapse-proteus-next", "" + gid);
        u.flag = gid;
        G[gid] = {v: 1, lv: u.type == BABY ? BABY_LV : 0, xp: 0, c: BYTYPE[u.type.name] || "legs", t: {}, w: [["gun", 0, 0]], pd: 0, sg: [], ns: 1, sp: 0, md: []};
        store(gid);
        return G[gid];
    }
    return load(f);
}
function store(gid){ $t3(gid); }
function sync(){ $t4(); }

// ------------------------------------------------------------------ derived stats
const need = lv => $Math.max(1.5, 3 + 0.55 * lv);
const sizeOf = g => $Math.min(18, 1 + 0.055 * g.lv);
function stats(g, c){
    let hp = 1100 * $Math.pow(1.15, g.lv), dmg = $Math.pow(1.11, g.lv), arm = 3 + 0.8 * g.lv, spd = 1 / (1 + 0.012 * g.lv), rel = 1, heal = 0, sh = 0;
    for(let k in g.t){
        let n = g.t[k], T = TRAITS[k]; if(!T) continue;
        if(T.hp) hp *= $Math.pow(T.hp, n); if(T.dmg) dmg *= $Math.pow(T.dmg, n); if(T.spd) spd *= $Math.pow(T.spd, n);
        if(T.rel) rel *= $Math.pow(T.rel, n); if(T.arm) arm += T.arm * n; if(T.heal) heal += T.heal * n; if(T.sh) sh += T.sh * n;
    }
    heal += 0.001 * $Math.min(5, g.sp || 0);
    // v14.96: knockback / pull resistance: the body (spider legs grip, treads are heavy) and anchor claws
    let kb = 1 - (1 - ((CHMOD[c] || {}).kb || 0)) * $Math.pow(1 - TRAITS.anchor.kb, g.t.anchor || 0);
    let cm = CHMOD[c] || {};
    if(cm.hp) hp *= cm.hp; if(cm.arm) arm += cm.arm; if(cm.spd) spd *= cm.spd;      // v14.97: hover skirts are faster
    spd *= $Math.pow(0.985, g.w.length + g.pd * 0.5);       // guns are weight (segments carry their own share)
    return {hp: $Math.min(1e9, hp), dmg: dmg, arm: $Math.max(0, arm), spd: spd, rel: rel, heal: heal, sh: $Math.min(2, sh), kb: $Math.min(0.95, kb)};
}
const pairsOn = (g, part) => g.w.filter($c25(part)).length;
const capOf = part => part == 0 ? 3 : 2;
const capacity = g => 3 + 2 * g.sg.length;
const maxPairs = g => $Math.min(capacity(g), 1 + $Math.floor(g.lv / 4));
const maxSegs = g => g.lv < 8 ? 0 : $Math.min(30, $Math.floor((g.lv - 4) / 4));

// v14.94: flamers grow with the level: the flame reaches further, its particles get bigger and fly faster
const FLAMES = {};
function flameScale(lv){ return $Math.round((1 + $Math.min(2.2, lv * 0.03)) * 4) / 4; }     // 1 .. 3.2, in quarter steps
function flameFx(sc, range){
    let k = sc + "|" + $Math.round(range / 10);
    if(FLAMES[k] == null){
        let life = 22 + 8 * (sc - 1), n = $Math.round(8 + 5 * (sc - 1)), size = 1.6 * sc, spread = 9 + 2 * sc;
        let fx = new $Effect(life, range * 1.3, cons($c26(n, range, spread, size)));
        let hit = new $Effect(14 + 4 * sc, cons($c27(sc)));
        FLAMES[k] = {fx: fx, hit: hit};
    }
    return FLAMES[k];
}
// a copy of a kit weapon at (x, y) whose bullet reaches at least `reach`
// v14.95: WEAPON MODIFIERS - one more every 10 levels (the player picks 1 of 3 in Evolution mode; an AI Proteus gets a
// random one). They change every gun it has (head and segments), and every gun it grows later.
const MODS = {
    pierce: {t: "Piercing rounds", d: "shots pass through 2 more targets"},
    blast:  {t: "Explosive rounds", d: "every hit also explodes"},
    fire:   {t: "Incendiary rounds", d: "hits set targets burning"},
    cryo:   {t: "Cryo rounds", d: "hits freeze and slow targets"},
    shock:  {t: "Shock rounds", d: "hits arc lightning into nearby enemies"},
    homing: {t: "Seeker rounds", d: "shots curve toward their targets"},
    twin:   {t: "Twin barrels", d: "one more shot per volley, a little wider"},
    rapid:  {t: "Rapid fire", d: "+30% fire rate, -15% damage"},
    heavy:  {t: "Heavy caliber", d: "+45% damage, -20% fire rate"},
    long:   {t: "Long barrels", d: "+35% reach and faster shots"},
    frag:   {t: "Fragmentation", d: "shots burst into 3 fragments"},
    leech:  {t: "Leeching rounds", d: "Proteus heals for 4% of the damage it deals"}
};
// fragments: a fixed set made while content loads (a bullet type made later never gets its sprites - drawing one
// crashed the game - and every new BulletType is registered as content)
const FRAGS = [];
Events.on($EventType.ContentInitEvent, () => {
    [4, 6, 9, 13, 19, 28, 42, 63, 95, 140, 210, 320].forEach($f28);
});
const tint = (b, front, back) => { if(b instanceof BasicBulletType){ b.frontColor = $Color.valueOf(front); b.backColor = $Color.valueOf(back); $t6(b, back); } };
function applyMods(w, nb, mods, flamer){
    let cn = String(nb.getClass().getSimpleName()), beam = cn.indexOf("Laser") >= 0 || cn.indexOf("Sap") >= 0 || cn.indexOf("Rail") >= 0;
    if(nb.spawnUnit != null) return;                    // missile pods: their missiles are units (scaled in update)
    mods.forEach($c29(beam, nb, flamer, w));
}
// a copy of a kit weapon at (x, y): flamers scaled to the level, modifiers applied, the bullet reaching at least `reach`
function gunAt(base, x, y, side, reach, lv, auto, mods){
    let w = base.copy();
    // railguns always pick their own targets (a sniper: the unit's AI only offers the closest target in range)
    if(auto || base.name.indexOf("railgun") >= 0){ w.controllable = false; w.autoTarget = true; } w.x = x * side; w.y = y; w.mirror = false; w.flipSprite = side < 0;
    w.alternate = false; w.otherSide = -1;          // v14.93: an alternating weapon with no partner never fires when flipped (Weapon.update: wasFlipped == flipSprite)
    let b = base.bullet, nb = b.copy(), flamer = base.name.indexOf("flamer") >= 0;
    if(flamer){
        let sc = flameScale(lv || 0);
        nb.speed = b.speed * (1 + 0.7 * (sc - 1)); nb.lifetime = b.lifetime * (1 + 0.35 * (sc - 1));
        nb.range = nb.speed * nb.lifetime; nb.hitSize = b.hitSize * (1 + 0.5 * (sc - 1));
        let f = flameFx(sc, nb.range * (mods != null && mods.indexOf("long") >= 0 ? 1.35 : 1)); nb.shootEffect = f.fx; nb.hitEffect = f.hit;
        w.shootY = base.shootY;
    }
    if(mods != null && mods.length > 0) applyMods(w, nb, mods, flamer);
    let r0 = $Math.max(1, nb.range);
    if(!flamer && r0 < reach){
        let f = reach / r0;
        if(nb.length != null && nb.length > 0 && !(nb instanceof BasicBulletType)) nb.length *= f; else nb.lifetime *= f;
        nb.range = r0 * f;
    }
    w.bullet = nb;
    return w;
}
// v14.93: a new mount takes over the aim, reload and target of the old one in the same slot (rebuilding mounts used to
// snap every turret back to the front, and a Proteus that levels up every few seconds barely fired)
function carry(nm, om){
    if(om == null) return nm;
    nm.rotation = om.rotation; nm.targetRotation = om.targetRotation; nm.reload = $Math.min(om.reload, nm.weapon.reload);
    nm.target = om.target; nm.aimX = om.aimX; nm.aimY = om.aimY; nm.warmup = om.warmup; nm.totalShots = om.totalShots; nm.shoot = om.shoot; nm.rotate = om.rotate;
    return nm;
}
function rebuild(u, g, part, R){
    let old = {}, om = u.mounts;
    for(let i = 0; i < om.length; i++){ let k = om[i].weapon.name + "|" + (om[i].weapon.x < 0 ? -1 : 1) + "|" + $Math.round(om[i].weapon.y / $Math.max(1, R) * 4); old[k] = old[k] || om[i]; }
    const take = $c30(R, old);
    let ms = [], list = g.w.filter($c31(part)), n = list.length, auto = part == 0 && AUTO != null && AUTO(u);
    for(let i = 0; i < n; i++){
        let base = W[list[i][0]] ? W[list[i][0]][$Math.min(3, list[i][1])] : null; if(base == null) continue;
        let f = n == 1 ? 0.5 : i / (n - 1), y = R * (0.38 - 0.7 * f), x = R * (0.5 + 0.18 * $Math.sin(f * $Math.PI));
        let reach = (part == 0 ? RANGE : RANGE * 0.8) + $Math.sqrt(x * x + y * y) + 16;
        for(let side = -1; side <= 1; side += 2) ms.push(take(gunAt(base, x, y, side, reach, g.lv, auto, g.md)));
    }
    if(part == 0) for(let i = 0; i < g.pd && PD != null; i++){
        let w = PD.copy(); let a = (i + 0.5) / $Math.max(1, g.pd) * 360; w.x = $Angles.trnsx(a, R * 0.3); w.y = $Angles.trnsy(a, R * 0.3) - R * 0.15;
        ms.push(take(w));
    }
    let arr = java.lang.reflect.Array.newInstance(WeaponMount, ms.length);
    for(let i = 0; i < ms.length; i++) arr[i] = ms[i];
    u.mounts = arr;
}
function stateOf(u){ return S[u.id] || (S[u.id] = {wv: -1, hpv: -1, legs: [], tread: 0, step: 0, age: 0, hurt: 0, lastH: -1, pos: null, stuck: 0, tn: 0, links: [], grow: 0, trail: []}); }
function applyG(u, g, part, c){
    let s = stateOf(u), st = stats(g, c), size = sizeOf(g) * (part == 0 ? 1 : 0.78);
    let hp = part == 0 ? st.hp : st.hp * 0.4;
    u.hitSize = 14 * size;
    let R = u.hitSize * 0.5;
    if(s.hpv != hp){ let f = u.health / $Math.max(1, u.maxHealth); u.maxHealth = hp; u.health = $Math.max(1, $Math.min(hp, f * hp)); s.hpv = hp; }
    u.armor = st.arm;
    let e = u.applyDynamicStatus();
    e.damageMultiplier = st.dmg; e.speedMultiplier = st.spd; e.reloadMultiplier = st.rel;
    if(s.wv != g.v){                                   // something evolved: rebuild only if this part's guns or size changed
        s.wv = g.v;
        let sig = g.w.filter($c32(part)).map($f33).join(",") + "|" + (part == 0 ? g.pd : 0) + "|" + $Math.round(R * 4) + (part == 0 && AUTO != null && AUTO(u) ? "a" : "") + "|" + (g.md || []).join(",");
        if(sig != s.sig){ rebuild(u, g, part, R); if(s.sig != null) s.grow = $Time.time; s.sig = sig; }
    }
    s.st = st; s.R = R; s.part = part; s.c = c;
    return s;
}

// ------------------------------------------------------------------ sensing + choosing an evolution
function sense(u, s){
    let o = {air: 0, gnd: 0, small: 0, big: 0, far: 1, bld: 0, water: 0, org: 0};
    let r = 520 + u.hitSize * 4;
    $Units.nearbyEnemies(u.team, u.x - r, u.y - r, r * 2, r * 2, $c34(u, r, o));
    if($Vars.indexer.findEnemyTile(u.team, u.x, u.y, 420, boolf($f35)) != null) o.bld = 1;
    let liquid = 0, n = 0, tx = u.tileX(), ty = u.tileY();
    for(let dx = -10; dx <= 10; dx += 2) for(let dy = -10; dy <= 10; dy += 2){ let t = $Vars.world.tile(tx + dx, ty + dy); if(t == null) continue; n++; if(t.floor().isLiquid) liquid++; }
    o.water = n > 0 ? liquid / n : 0;
    o.onWater = u.floorOn() != null && u.floorOn().isLiquid;
    $Groups.unit.each(cons($c36(u, o)));
    o.hurt = $Math.min(3, s.hurt * 30);
    o.stuck = $Math.min(3, s.stuck / 300);
    return o;
}
function bodyScores(o, cur){
    return {legs: 0.4 + 1.2 * o.stuck, mech: 0.5, tank: 0.3 + 0.5 * o.hurt + 0.1 * $Math.min(6, o.big), hover: 0.2 + 3 * o.water,
            fly: 0.3 + 0.9 * o.stuck + 0.1 * $Math.min(10, o.air) + 0.4 * o.far, naval: o.onWater && o.water > 0.8 ? 3.2 : -9};
}
function canCulm(g){ return CULM != null && g.lv + 1 >= CULM_LV && g.sg.length >= CULM_SEGS && (g.sp || 0) > 0 && (g.t.tendrils || 0) > 0; }
// all = the player's menu (rogue mode): every possible evolution, not only those past the AI's thresholds
function options(u, g, all){
    let s = stateOf(u), o = sense(u, s), opts = [], rnd = $f37;
    let add = $c38(opts, rnd);
    if(canCulm(g)) add("culm", 0, 1000, "becomes the Culmination");
    for(let k in TRAITS){
        let T = TRAITS[k], n = g.t[k] || 0;
        if(T.min && g.lv < T.min) continue;
        if(T.max && n >= T.max) continue;
        if(k == "tendrils" && o.org == 0 && !all && !(g.lv >= CULM_LV && g.sp > 0)) continue;
        let sc = {plating: 0.8 + 1.6 * o.hurt + 0.15 * o.big, engine: 0.6 + 1.2 * o.far + 0.5 * o.stuck, regen: 0.6 + 1.4 * o.hurt,
                  shield: 0.6 + o.hurt + 0.15 * o.big + 0.4 * o.bld, sensor: 0.9, spikes: 0.3 + 0.08 * $Math.min(20, o.small),
                  reactor: 0.8, biomass: 0.9 + o.hurt, tendrils: 1.5 + 0.15 * $Math.min(20, o.org), anchor: 0.35 + 0.25 * o.big + 0.4 * o.hurt}[k];
        add("trait", k, sc / (1 + 0.3 * n), TRAITS[k].txt);
    }
    let tierNow = $Math.min(3, $Math.floor(g.lv / 10));
    let wsc = {gun: 0.7 + 0.06 * $Math.min(20, o.small), cannon: 0.8 + 0.25 * o.big, missiles: 0.6 + 0.12 * $Math.min(10, o.air) + 0.6 * o.bld,
               laser: 0.6 + 0.35 * o.big, flamer: 0.3 + 0.1 * $Math.min(20, o.small) * (g.c == "fly" ? 0.3 : 1), artillery: 0.3 + 1.1 * o.bld,
               flak: 0.15 * $Math.min(12, o.air), sapper: 0.4 + 0.9 * o.hurt,
               pod: 0.5 + 0.1 * $Math.min(10, o.air) + 0.4 * o.bld + 0.03 * $Math.min(20, o.small), railgun: 0.35 + 0.45 * o.big + 0.3 * o.far,
               nuke: g.lv < 15 ? -9 : 0.2 + 0.05 * $Math.min(20, o.small) + 0.5 * o.bld + 0.2 * o.big};
    if(g.w.length < maxPairs(g)){
        for(let k in wsc){ let have = g.w.filter($c39(k)).length; if(wsc[k] < 0) continue; add("weapon", k, (1.1 * wsc[k]) / (1 + (k == "nuke" ? 2 : 0.5) * have), "a pair of " + KNAME[k]); }
    }else{
        let worst = -1; for(let i = 0; i < g.w.length; i++) if(g.w[i][1] < tierNow && (worst < 0 || g.w[i][1] < g.w[worst][1])) worst = i;
        if(worst >= 0) add("upgrade", worst, 1.3, "bigger " + KNAME[g.w[worst][0]]);
        if(all) for(let i = 0; i < g.w.length; i++) if(i != worst && g.w[i][1] < tierNow) add("upgrade", i, 0.9, "bigger " + KNAME[g.w[i][0]]);
        let wi = 0; for(let i = 1; i < g.w.length; i++) if(wsc[g.w[i][0]] < wsc[g.w[wi][0]]) wi = i;
        for(let k in wsc) if(k != g.w[wi][0] && wsc[k] >= 0 && (all || wsc[k] > wsc[g.w[wi][0]] * 1.6)) add("swap", [wi, k], 0.6 * wsc[k], "swaps " + KNAME[g.w[wi][0]] + " for " + KNAME[k]);
    }
    // segments: once the guns have no room left, or now and then anyway
    if(g.sg.length < maxSegs(g)) add("segment", 0, 0.5 + (g.w.length >= capacity(g) - 1 ? 1.4 : 0) + 0.05 * $Math.min(10, o.gnd + o.air), "a new segment");
    if(g.pd < $Math.min(6, 1 + $Math.floor(g.lv / 8))) add("pd", 0, 0.4 + 0.6 * o.bld + 0.1 * $Math.min(10, o.air), "point defence");
    add("grow", 0, 0.25, "grows larger");                  // always possible: evolution never runs out
    let csc = bodyScores(o);
    if(g.lv >= 2 && (g.lv - (g.cl || 0)) >= 3){
        let cur = csc[g.c] || 0;
        for(let k in csc) if(k != g.c && (csc[k] > cur + 1.0 || all && csc[k] > -1)) add("chassis", k, $Math.max(0.3, csc[k]), "grows " + BODY_NAME[k]);
    }
    // a segment's own body class
    if(g.sg.length > 0){
        let i = $Math.floor($Math.random() * g.sg.length), sc = g.sg[i].c, cur = csc[sc] || 0;
        for(let k in csc) if(k != sc && k != "naval" && (csc[k] > cur + 0.8 || all)) add("segbody", [i, k], $Math.max(0.2, 0.55 * csc[k]), "segment " + (i + 1) + " grows " + BODY_NAME[k]);
    }
    opts.sort($f40);
    return opts;
}
function choose(u, g){ return options(u, g, false)[0]; }
function modChoices(g, n){
    let free = Object.keys(MODS).filter($c41(g)), out = [];
    while(out.length < n && free.length > 0) out.push(free.splice($Math.floor($Math.random() * free.length), 1)[0]);
    return out;
}
function headOf(gid){ let h = null; $Groups.unit.each(cons(x => { if(isP(x) && !isSeg(x) && gidOf(x) == gid && !x.dead) h = x; })); return h; }
function freePart(g){
    let parts = [0].concat(g.sg.map($f42)), best = -1, bn = 99;
    parts.forEach(p => { let n = pairsOn(g, p); if(n < capOf(p) && n < bn){ bn = n; best = p; } });
    return best < 0 ? 0 : best;
}
function evolve(u, g){ return applyOpt(u, g, choose(u, g)); }
function applyOpt(u, g, ch){
    if(ch == null) return u;
    g.lv++; g.v++;
    if(g.lv > 0 && g.lv % 10 == 0 && !(CHOOSER != null && CHOOSER.wants(u))){ let c = modChoices(g, 1); if(c.length > 0) g.md.push(c[0]); }   // the AI's weapon modifier
    if(ch.k == "trait") g.t[ch.a] = (g.t[ch.a] || 0) + 1;
    else if(ch.k == "weapon") g.w.push([ch.a, $Math.min(3, $Math.floor(g.lv / 10)), freePart(g)]);
    else if(ch.k == "upgrade") g.w[ch.a][1]++;
    else if(ch.k == "swap") g.w[ch.a[0]][0] = ch.a[1];
    else if(ch.k == "pd") g.pd++;
    else if(ch.k == "segment") g.sg.push({id: g.ns++, c: g.c == "naval" ? "hover" : g.c});
    else if(ch.k == "segbody") g.sg[ch.a[0]].c = ch.a[1];
    store(gidOf(u));
    let nu = u;
    if(ch.k == "chassis"){ g.c = ch.a; g.cl = g.lv; store(gidOf(u)); nu = reborn(u, ch.a); }
    if(ch.k == "culm"){ culminate(u, g); return null; }
    if(u.type == BABY && g.lv >= 0 && nu == u) nu = reborn(u, g.c);         // grown up
    sync();
    $Fx.upgradeCore.at(nu.x, nu.y, $Math.max(2, nu.hitSize / 8));
    $Fx.spawnShockwave.at(nu.x, nu.y, nu.hitSize * 2);
    pop(nu, (g.lv < 0 ? "Growing up: " : g.lv == 0 && u.type == BABY ? "Grown up: " : "Lv " + g.lv + ": ") + ch.txt);
    if(!$Vars.headless) kit.sound("spar-evolve").at(nu.x, nu.y, $Math.max(0.6, 1.3 - g.lv * 0.01), 0.9);
    return nu;
}
function pop(u, text){ if(!$Vars.headless) POP.push({u: u, text: text, t: 180}); }
// a new head body: a unit of the matching movement type takes over the genome (segments stay attached by gid)
function reborn(u, c){
    let t = TYPES[c]; if(t == null) return u;
    let nu = t.create(u.team);
    nu.set(u.x, u.y); nu.rotation = u.rotation; nu.flag = u.flag;
    let f = u.health / $Math.max(1, u.maxHealth);
    $t8(u, nu);
    nu.add(); keepClear(nu, c);
    let os = S[u.id];
    applyG(nu, G[gidOf(nu)], 0, c); nu.health = $Math.max(1, f * nu.maxHealth);
    if(os != null){ let ns = stateOf(nu); ns.trail = os.trail; ns.hurt = os.hurt; ns.age = os.age; }
    $t9(u, nu);
    for(let i = 0; i < 10; i++) $Fx.breakProp.at(u.x + $Mathf.range(u.hitSize / 2), u.y + $Mathf.range(u.hitSize / 2), 0, C.M);
    delete S[u.id]; delete TRACK[u.id];
    u.remove();
    return nu;
}
// the end of the line: Proteus becomes the Culmination (on its own team)
function culminate(u, g){
    let gid = gidOf(u), x = u.x, y = u.y, team = u.team, rot = u.rotation;
    let pl = null; try{ if(u.isPlayer()) pl = u.getPlayer(); }catch(e){}       // before the body is removed
    $Groups.unit.each(cons($c43(gid)));
    delete S[u.id]; delete TRACK[u.id]; u.remove();
    tags().remove("synapse-proteus-" + gid); delete G[gid]; delete SEGU[gid];
    let h = CULM.spawn(team, x, y); if(h != null) h.rotation = rot;
    if(h != null && pl != null) $t10(pl, h);
    if(CULM_HOOK != null) $t11(h, pl);
    $Effect.shake(8, 120, x, y);
    for(let i = 0; i < 4; i++) $Fx.spawnShockwave.at(x, y, 200 + i * 120);
    if(h != null) pop(h, "Proteus has become the Culmination");
    if(!$Vars.headless){ $t12(x, y); }
    sync();
}

// v14.94: the engine KILLS a grounded unit standing where it can't pass (UnitComp: !canPassOn() and no boost). A
// Proteus part can end up there through no fault of its own - a body change from legs / wings to treads while over a
// rock, or a ground segment dragged over walls by a legged or flying head - so such a part is lifted (elevation 1 =
// flying for that tick: no solidity check) until it is clear again.
// v14.96: knockback / pull resistance. Hits and pulls change a unit's velocity (impulse / mass); a Proteus never moves
// faster than its own top speed by itself, so whatever exceeds it this tick is shoved off by `res` (0..0.95).
function resist(u, res){
    let max = u.type.speed * u.speedMultiplier * 1.05 + 0.05, l = u.vel.len();
    if(l > max) u.vel.setLength(max + (l - max) * (1 - res));
}
// missile pod missiles carry their Proteus' damage multiplier (a bullet-spawned unit fires no event: found by scan)
let PODT = null; const PODS = new IntSet();
function scaleMissile(m){
    if(PODS.contains(m.id)) return; PODS.add(m.id);
    let best = null, bd = 1e9;                           // the Proteus part it was launched from: the nearest one of its team
    $Groups.unit.each(cons(x => { if(x.team == m.team && isP(x) && !x.dead){ let d = x.dst(m) - x.hitSize; if(d < bd){ bd = d; best = x; } } }));
    if(best != null && bd < 40){ let e = m.applyDynamicStatus(); e.damageMultiplier = best.damageMultiplier; }
}
// the missiles home on the nearest enemy and burst on contact (MissileAI would follow the shooter's aim - the cursor
// for a player Proteus whose guns aim themselves)
const MT = {};
function podAI(){
    return extend(AIController, {updateMovement(){
        let u = this.unit; if(u == null) return;
        let s = MT[u.id] || (MT[u.id] = {t: 0, tg: null});
        if((s.t -= $Time.delta) <= 0){ s.t = 10; s.tg = $Units.closestTarget(u.team, u.x, u.y, 340, boolf($f44), boolf($f45)); }
        if(s.tg != null && $Units.invalidateTarget(s.tg, u.team, u.x, u.y, 420)) s.tg = null;
        if(s.tg != null){
            u.lookAt(s.tg);
            let r = s.tg.hitSize != null ? s.tg.hitSize / 2 : (s.tg.block != null ? s.tg.block.size * 4 : 8);
            if(u.within(s.tg, r + u.hitSize / 2 + 2)){ delete MT[u.id]; u.kill(); return; }
        }
        u.moveAt(Tmp.v1.trns(u.rotation, u.speed()));
    }});
}
function keepClear(u, c){
    if(c == "fly") return;
    let t = u.tileOn(); if(t == null) return;
    let bad = c == "naval" ? (!t.floor().isLiquid || t.solid()) : c == "legs" ? t.legSolid() : t.solid();
    if(bad) u.elevation = 1;
}
// ------------------------------------------------------------------ segments
const segAI = () => extend(AIController, {updateMovement(){}});
function spawnSeg(head, g, seg, x, y){
    let t = TYPES[seg.c] || TYPES.legs; if(t == null) return null;
    let su = t.create(head.team);
    su.flag = -(gidOf(head) * 100000 + seg.id);
    su.set(x, y); su.rotation = head.rotation;
    su.add(); keepClear(su, seg.c);
    $t13(su);
    applyG(su, g, seg.id, seg.c); su.health = su.maxHealth;
    $Fx.spawnShockwave.at(x, y, su.hitSize);
    return su;
}
// point at distance d back along the head's trail
function trailAt(h, s, d, out){
    let tr = s.trail, px = h.x, py = h.y;
    for(let i = 0; i < tr.length; i++){
        let q = tr[i], l = $Mathf.dst(px, py, q.x, q.y);
        if(l >= d){ let f = d / $Math.max(0.001, l); out.x = px + (q.x - px) * f; out.y = py + (q.y - py) * f; return out; }
        d -= l; px = q.x; py = q.y;
    }
    // past the end of the trail: carry on in the trail's last direction, or straight behind the head if it hasn't moved
    let qx = tr.length > 1 ? tr[tr.length - 2].x : h.x, qy = tr.length > 1 ? tr[tr.length - 2].y : h.y;
    let a = $Mathf.dst(qx, qy, px, py) > 1 ? $Angles.angle(qx, qy, px, py) : h.rotation + 180;
    out.x = px + $Angles.trnsx(a, d); out.y = py + $Angles.trnsy(a, d);
    return out;
}
const TP = new Vec2();
function updateSegments(h, g, s, segs){
    // the trail: head positions, newest first
    let tr = s.trail;
    if(tr.length == 0 || $Mathf.dst(tr[0].x, tr[0].y, h.x, h.y) > 3) tr.unshift({x: h.x, y: h.y});
    let Rh = s.R, Rs = Rh * 0.78, gap = (Rh + Rs) * 0.8, sgap = Rs * 2 * 0.8, total = gap + sgap * g.sg.length + 40;
    let len = 0; for(let i = 1; i < tr.length; i++){ len += $Mathf.dst(tr[i - 1].x, tr[i - 1].y, tr[i].x, tr[i].y); if(len > total){ tr.length = i + 1; break; } }
    let px = h.x, py = h.y, server = !$Vars.net.client();
    for(let i = 0; i < g.sg.length; i++){
        let seg = g.sg[i], su = segs[seg.id];
        trailAt(h, s, gap + sgap * i, TP);
        if(su == null || su.dead || !su.isAdded()){
            if(server){
                let ss = SEGU[gidOf(h)] || (SEGU[gidOf(h)] = {}), wait = ss["w" + seg.id] == null ? -1e9 : ss["w" + seg.id];
                if(CLOCK - wait > 60){ ss["w" + seg.id] = CLOCK; su = spawnSeg(h, g, seg, TP.x, TP.y); if(su != null) segs[seg.id] = su; }
            }
            if(su == null) continue;
        }
        // a segment whose body class evolved becomes a unit of the new movement type
        if(BYTYPE[su.type.name] != seg.c && server){
            let f = su.health / $Math.max(1, su.maxHealth); delete S[su.id]; delete TRACK[su.id]; su.remove();
            su = spawnSeg(h, g, seg, TP.x, TP.y); if(su == null) continue; su.health = f * su.maxHealth; segs[seg.id] = su;
        }
        su.set(TP.x, TP.y); su.vel.setZero(); keepClear(su, seg.c);
        su.rotation = $Angles.angle(TP.x, TP.y, px, py);
        if(!(su.controller() instanceof AIController) || su.controller() instanceof CommandAI){ $t14(su); }
        if(su.team != h.team) su.team = h.team;
        let ss = applyG(su, g, seg.id, seg.c);
        if(ss.st.heal > 0) su.heal(su.maxHealth * ss.st.heal / 60 * $Time.delta);
        if(ss.st.sh > 0){ let cap = su.maxHealth * ss.st.sh * 0.5; if(su.shield < cap) su.shield = $Math.min(cap, su.shield + cap * 0.003 * $Time.delta); }
        ss.prev = {x: px, y: py}; ss.headR = Rh;
        px = TP.x; py = TP.y;
        TRACK[su.id] = true;
    }
}

// ------------------------------------------------------------------ xp + deaths
kit.onDamageF("proteus-xp", {owner: TRACK}, (e, b, u) => {
    // damage dealt, relative to its own health (b.damage already carries the damage multiplier); at most 1 xp a second
    // from damage, so an unkillable target (sandbox dummies, a boss behind a shield) can't be farmed
    return $t15(b);
});
Events.on($EventType.UnitBulletDestroyEvent, e => {
    return $t16(e);
});
Events.on($EventType.UnitDestroyEvent, e => {
    let u = e.unit;
    if(u.type == PODT && PODT != null){ delete MT[u.id]; PODS.remove(u.id); return; }
    if(!isP(u)) return;
    let gid = gidOf(u);
    delete S[u.id]; delete TRACK[u.id];
    if(gid <= 0 || $Vars.net.client()) return;
    if(isSeg(u)){
        let g = G[gid] || load(gid); if(g == null) return;
        let sid = sidOf(u), i = g.sg.findIndex($c46(sid));
        if(i >= 0){ g.sg.splice(i, 1); g.w = g.w.filter($c47(sid)); g.v++; store(gid); sync(); }
        return;
    }
    // the head died: the whole body dies with it
    $Groups.unit.each(cons($c48(gid)));
    tags().remove("synapse-proteus-" + gid); delete G[gid]; delete SEGU[gid]; delete BREED[gid];
});
Events.on($EventType.WorldLoadEvent, () => { PODS.clear(); for(let k in MT) delete MT[k]; [G, S, TRACK, SEGU, BREED, DXP, GHOST, PENDING].forEach($f49); POP.length = 0; });

// ------------------------------------------------------------------ Spar
const sparBuild = b => b != null && b.block != null && String(b.block.name).indexOf("synapse-spar-") == 0;
function sparContact(h, s){
    let r = s.R + 6, hit = false;
    $Units.nearby(h.x - r - 40, h.y - r - 40, (r + 40) * 2, (r + 40) * 2, cons(x => { if(!hit && x != h && isSparTeam(x.team) && x.team != h.team && x.within(h, r + x.hitSize / 2)) hit = true; }));
    if(!hit) for(let a = 0; a < 360 && !hit; a += 45){ if(sparBuild($Vars.world.buildWorld(h.x + $Angles.trnsx(a, r), h.y + $Angles.trnsy(a, r)))) hit = true; }
    return hit;
}
function breed(h, g){
    let gid = gidOf(h), list = BREED[gid] || (BREED[gid] = []);
    for(let i = list.length - 1; i >= 0; i--) if(list[i].dead || !list[i].isAdded() || list[i].team != h.team) list.splice(i, 1);
    if(list.length >= 3 + 2 * $Math.min(6, g.sp) || BROOD.length == 0) return;
    let top = $Math.min(BROOD.length - 1, $Math.floor(g.lv / 12) + g.sp - 1), t = BROOD[$Math.floor($Math.random() * (top + 1))];
    let a = $Math.random() * 360, x = h.x + $Angles.trnsx(a, h.hitSize * 0.4), y = h.y + $Angles.trnsy(a, h.hitSize * 0.4);
    let b = t.spawn(h.team, x, y); if(b != null) list.push(b);
    $Fx.spawnShockwave.at(x, y, 20); $Fx.breakProp.at(x, y, 0, C.FL2);
    if(!$Vars.headless) kit.sound("spar-birth").at(x, y, 1.1, 0.6);
}

// ------------------------------------------------------------------ update
Events.run(Trigger.update, () => {
    return $t17();
});

// ------------------------------------------------------------------ drawing (procedural)
const V = new Vec2();
function L(u, x, y){ return V.set(u.x + $Angles.trnsx(u.rotation - 90, x, y), u.y + $Angles.trnsy(u.rotation - 90, x, y)); }
function bodyZ(u){ let t = u.type; return u.elevation > 0.5 ? (t.lowAltitude ? $Layer.flyingUnitLow : $Layer.flyingUnit) : t.groundLayer + $Mathf.clamp(t.hitSize / 4000, 0, 0.01); }   // the engine sorts by the TYPE's size
function poly(u, x, y, n, r, rot, col){ L(u, x, y); $Draw.color(col); $Fill.poly(V.x, V.y, n, r, u.rotation + (rot || 0)); }
function quad(u, pts, col){
    let a = []; for(let i = 0; i < 4; i++){ L(u, pts[i][0], pts[i][1]); a.push(V.x, V.y); }
    $Draw.color(col); $Fill.quad(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
}
function limb(x1, y1, x2, y2, w, c1, c2){ $Lines.stroke(w + 1.4); $Draw.color(C.OUT); $Lines.line(x1, y1, x2, y2); $Lines.stroke(w); $Draw.color(c1); $Lines.line(x1, y1, x2, y2); $Lines.stroke(w * 0.4); $Draw.color(c2); $Lines.line(x1, y1, x2, y2); }

function drawLegs(u, s, R, g, n){
    if(s.legs.length != n){ s.legs = []; for(let i = 0; i < n; i++) s.legs.push({x: u.x, y: u.y, sx: u.x, sy: u.y, fx: u.x, fy: u.y, t: 1}); }
    let reach = R * 1.9, stride = R * 0.9;
    for(let i = 0; i < n; i++){
        let half = n / 2, j = i % half, side = i < half ? 1 : -1;
        let a = u.rotation + side * (35 + j * (110 / $Math.max(1, half - 1)));
        let tx = u.x + $Angles.trnsx(a, reach) + u.vel.x * 8, ty = u.y + $Angles.trnsy(a, reach) + u.vel.y * 8;
        let Lg = s.legs[i];
        if(Lg.t < 1){ Lg.t = $Math.min(1, Lg.t + $Time.delta / 7); Lg.x = $Mathf.lerp(Lg.sx, Lg.fx, Lg.t); Lg.y = $Mathf.lerp(Lg.sy, Lg.fy, Lg.t); }
        else if($Mathf.dst(Lg.x, Lg.y, tx, ty) > stride || $Mathf.dst(Lg.x, Lg.y, u.x, u.y) > reach * 1.5){
            let busy = false; for(let k = 0; k < n; k++) if(k % 2 != i % 2 && s.legs[k].t < 1) busy = true;
            if(!busy || $Mathf.dst(Lg.x, Lg.y, u.x, u.y) > reach * 1.5){ Lg.sx = Lg.x; Lg.sy = Lg.y; Lg.fx = tx; Lg.fy = ty; Lg.t = 0; }
        }
        let hx = u.x + $Angles.trnsx(a, R * 0.55), hy = u.y + $Angles.trnsy(a, R * 0.55);
        let mx = (hx + Lg.x) / 2 + $Angles.trnsx(a, R * 0.35), my = (hy + Lg.y) / 2 + $Angles.trnsy(a, R * 0.35) + $Mathf.slope(Lg.t) * R * 0.2;
        limb(hx, hy, mx, my, R * 0.16, C.D, C.M); limb(mx, my, Lg.x, Lg.y, R * 0.12, C.D, C.L);
        $Draw.color(C.OUT); $Fill.circle(mx, my, R * 0.13); $Draw.color(C.M); $Fill.circle(mx, my, R * 0.09);
        $Draw.color(C.D); $Fill.circle(Lg.x, Lg.y, R * 0.08);
    }
}
function drawMech(u, s, R){
    s.step += $Math.min(R, $Mathf.dst(u.x, u.y, s.mx == null ? u.x : s.mx, s.my == null ? u.y : s.my)) / $Math.max(1, R * 0.9);
    s.mx = u.x; s.my = u.y;
    for(let side = -1; side <= 1; side += 2){
        let ph = $Math.sin(s.step * 2 + (side > 0 ? 0 : $Math.PI));
        L(u, side * R * 0.95, ph * R * 0.7); let fx = V.x, fy = V.y;
        L(u, side * R * 0.6, 0); let hx = V.x, hy = V.y;
        limb(hx, hy, fx, fy, R * 0.36, C.D, C.M);
        quad(u, [[side * R * 0.7, ph * R * 0.7 - R * 0.5], [side * R * 1.2, ph * R * 0.7 - R * 0.42], [side * R * 1.2, ph * R * 0.7 + R * 0.42], [side * R * 0.7, ph * R * 0.7 + R * 0.55]], C.OUT);
        quad(u, [[side * R * 0.75, ph * R * 0.7 - R * 0.42], [side * R * 1.14, ph * R * 0.7 - R * 0.36], [side * R * 1.14, ph * R * 0.7 + R * 0.36], [side * R * 0.75, ph * R * 0.7 + R * 0.47]], C.D);
        quad(u, [[side * R * 0.8, ph * R * 0.7 - R * 0.3], [side * R * 1.08, ph * R * 0.7 - R * 0.26], [side * R * 1.08, ph * R * 0.7 + R * 0.3], [side * R * 0.8, ph * R * 0.7 + R * 0.38]], C.M);
    }
}
function drawTreads(u, s, R){
    let d = $Mathf.dst(u.x, u.y, s.tx == null ? u.x : s.tx, s.ty == null ? u.y : s.ty);
    s.tread += $Math.min(R, d) * ($Angles.within($Angles.angle(s.tx == null ? u.x : s.tx, s.ty == null ? u.y : s.ty, u.x, u.y), u.rotation, 90) ? 1 : -1);
    s.tx = u.x; s.ty = u.y;
    for(let side = -1; side <= 1; side += 2){
        let x = side * R * 0.95, hl = R * 1.15, hw = R * 0.32;
        quad(u, [[x - hw - 1, -hl - 1], [x + hw + 1, -hl - 1], [x + hw + 1, hl + 1], [x - hw - 1, hl + 1]], C.OUT);
        quad(u, [[x - hw, -hl], [x + hw, -hl], [x + hw, hl], [x - hw, hl]], C.D2);
        let gap = $Math.max(2, R * 0.28), off = ((s.tread % gap) + gap) % gap;
        for(let y = -hl + off; y < hl - gap * 0.45; y += gap) quad(u, [[x - hw, y], [x + hw, y], [x + hw, y + gap * 0.45], [x - hw, y + gap * 0.45]], C.D);
        quad(u, [[x - hw * 0.25, -hl], [x + hw * 0.25, -hl], [x + hw * 0.25, hl], [x - hw * 0.25, hl]], C.M);
    }
}
function drawHover(u, s, R){
    poly(u, 0, 0, 14, R * 1.18 + 1, 0, C.OUT); poly(u, 0, 0, 14, R * 1.18, 0, C.D2); poly(u, 0, 0, 14, R * 1.04, 0, C.DEEP);
    for(let side = -1; side <= 1; side += 2){ poly(u, side * R * 0.7, -R * 0.75, 8, R * 0.3, 0, C.D); poly(u, side * R * 0.7, -R * 0.75, 8, R * 0.2, (s.fan = (s.fan || 0) + $Time.delta * 8), C.M); }
    // v14.93: an occasional ripple when it moves over water (was one every 14 ticks)
    let moved = $Mathf.dst(u.x, u.y, s.rx == null ? u.x : s.rx, s.ry == null ? u.y : s.ry);
    if(u.floorOn() != null && u.floorOn().isLiquid && moved > R * 1.5){ s.rx = u.x; s.ry = u.y; $Fx.ripple.at(u.x, u.y, u.hitSize / 5, u.floorOn().mapColor); }
    else if(moved > R * 1.5 || s.rx == null){ s.rx = u.x; s.ry = u.y; }
}
function drawWings(u, s, R){
    for(let side = -1; side <= 1; side += 2){
        let sp = R * 1.9;
        quad(u, [[side * R * 0.4, R * 0.45], [side * sp, -R * 0.15], [side * sp * 0.92, -R * 0.55], [side * R * 0.4, -R * 0.35]], C.OUT);
        quad(u, [[side * R * 0.45, R * 0.38], [side * sp * 0.96, -R * 0.17], [side * sp * 0.88, -R * 0.48], [side * R * 0.45, -R * 0.3]], C.D);
        quad(u, [[side * R * 0.45, R * 0.36], [side * sp * 0.9, -R * 0.16], [side * sp * 0.84, -R * 0.26], [side * R * 0.45, R * 0.12]], C.L);
        L(u, side * R * 0.55, -R * 0.75); $Draw.color($Pal.lightFlame, 0.8); $Fill.circle(V.x, V.y, R * 0.16 + $Mathf.absin($Time.time, 2, R * 0.04));
    }
}
function drawHull(u, s, R){       // v14.93: no script ripples - the hull's own wake trail is enough
    quad(u, [[0, R * 1.6], [R * 0.95, R * 0.2], [R * 0.75, -R * 1.25], [-R * 0.75, -R * 1.25]], C.OUT);
    quad(u, [[0, R * 1.6], [-R * 0.95, R * 0.2], [-R * 0.75, -R * 1.25], [R * 0.75, -R * 1.25]], C.OUT);
    quad(u, [[0, R * 1.5], [R * 0.88, R * 0.2], [R * 0.7, -R * 1.18], [-R * 0.7, -R * 1.18]], C.D);
    quad(u, [[0, R * 1.5], [-R * 0.88, R * 0.2], [-R * 0.7, -R * 1.18], [R * 0.7, -R * 1.18]], C.D);
}
function drawSpar(u, g, R){      // Spar flesh growing through the plates, pulsing in its team's colour
    let n = $Math.min(10, 2 + 2 * (g.sp || 0));
    for(let i = 0; i < n; i++){
        let a = i * 97 + 30, r = R * (0.3 + 0.55 * ((i * 0.37) % 1)), p = 1 + 0.12 * $Math.sin($Time.time * 0.06 + i * 1.7);
        L(u, $Angles.trnsx(a, r), $Angles.trnsy(a, r)); let x = V.x, y = V.y;
        if(i > 0){ L(u, $Angles.trnsx(a - 97, R * (0.3 + 0.55 * (((i - 1) * 0.37) % 1))), $Angles.trnsy(a - 97, R * (0.3 + 0.55 * (((i - 1) * 0.37) % 1)))); $Lines.stroke(R * 0.05); $Draw.color(C.FL); $Lines.line(x, y, V.x, V.y); }
        $Draw.color(C.FL); $Fill.circle(x, y, R * 0.13 * p); $Draw.color(C.FL2); $Fill.circle(x, y, R * 0.09 * p);
        $Draw.color(u.team.color, 0.5 + 0.4 * $Mathf.absin($Time.time + i * 9, 8, 1)); $Fill.circle(x, y, R * 0.04 * p);
    }
}
function drawBody(u, s, g, R, seg){
    let n = $Math.min(16, 8 + $Math.floor(g.lv / 6)), lv = g.lv;
    poly(u, 0, 0, n, R + 1.2, 0, C.OUT);
    poly(u, 0, 0, n, R, 0, C.D);
    poly(u, 0, R * 0.05, n, R * 0.86, 0, C.D2);
    poly(u, 0, R * 0.09, n, R * 0.84, 0, C.M);
    let pl = g.t.plating || 0;
    if(pl > 0){
        let k = $Math.min(16, 4 + 2 * pl), w = 360 / k;
        for(let i = 0; i < k; i++){
            let a0 = i * w + 4, a1 = (i + 1) * w - 4, r0 = R * 0.78, r1 = R * 1.02;
            let p = [a0, a1, a1, a0].map($c50(r1, r0));
            quad(u, [p[0], p[1], p[2], p[3]], (i % 2 == 0) ? C.L : C.M);
        }
    }
    let org = (g.t.biomass || 0) + (lv >= 25 ? $Math.floor((lv - 20) / 5) : 0);
    for(let i = 0; i < $Math.min(seg ? 6 : 12, org); i++){
        let a = i * 137.5, r = R * (0.45 + 0.35 * ((i * 0.618) % 1));
        L(u, $Angles.trnsx(a, r), $Angles.trnsy(a, r)); let pulse = 1 + 0.1 * $Math.sin($Time.time * 0.05 + i);
        $Draw.color(C.G1); $Fill.circle(V.x, V.y, R * 0.16 * pulse); $Draw.color(C.G2); $Fill.circle(V.x, V.y, R * 0.11 * pulse); $Draw.color(C.G3); $Fill.circle(V.x - R * 0.03, V.y + R * 0.03, R * 0.05 * pulse);
    }
    poly(u, 0, R * 0.12, $Math.max(6, n - 4), R * 0.52, 0, C.L);
    if((g.sp || 0) > 0) drawSpar(u, g, R);
    if(seg){                                         // a segment: a vertebra plate and a team light
        poly(u, 0, 0, 6, R * 0.26, 30, C.D2); L(u, 0, 0); $Draw.color(u.team.color, 0.7); $Fill.circle(V.x, V.y, R * 0.08);
        return;
    }
    let en = g.t.engine || 0;
    for(let i = 0; i < $Math.min(4, en + (g.c == "fly" ? 1 : 0)); i++){
        let x = (i - ($Math.min(4, en) - 1) / 2) * R * 0.34;
        poly(u, x, -R * 0.92, 6, R * 0.17, 30, C.OUT); poly(u, x, -R * 0.92, 6, R * 0.13, 30, C.D2);
        L(u, x, -R * 1.0); $Draw.color($Pal.lightFlame, 0.4 + 0.6 * $Mathf.clamp(u.vel.len() * 2)); $Fill.circle(V.x, V.y, R * 0.09 + $Mathf.absin($Time.time, 2, R * 0.03));
    }
    poly(u, 0, R * 0.12, 8, R * 0.2, 22.5, C.DEEP);
    let re = g.t.reactor || 0;
    L(u, 0, R * 0.12); $Draw.color(re > 0 ? C.OR : u.team.color, 0.6 + 0.3 * $Mathf.absin($Time.time, 6, 1)); $Fill.circle(V.x, V.y, R * (0.08 + 0.02 * $Math.min(4, re)));
    for(let i = 0; i < $Math.min(4, g.t.regen || 0); i++){ L(u, (i - ($Math.min(4, g.t.regen) - 1) / 2) * R * 0.3, -R * 0.45); $Draw.color(C.G2); $Fill.circle(V.x, V.y, R * 0.11); $Draw.color($Pal.heal, 0.6 + $Mathf.absin($Time.time, 10, 0.3)); $Fill.circle(V.x, V.y, R * 0.07); }
    for(let i = 0; i < $Math.min(4, g.t.shield || 0); i++){ let a = 45 + i * 90; L(u, $Angles.trnsx(a, R * 0.7), $Angles.trnsy(a, R * 0.7)); $Draw.color(C.D); $Fill.circle(V.x, V.y, R * 0.09); $Draw.color(C.P); $Fill.circle(V.x, V.y, R * 0.05); }
    let se = $Math.min(5, (g.t.sensor || 0) + 1);
    let aim = u.isShooting ? $Angles.angle(u.x, u.y, u.aimX, u.aimY) : u.rotation;
    for(let i = 0; i < se; i++){
        let x = (i - (se - 1) / 2) * R * 0.22, y = R * (0.66 - 0.04 * $Math.abs(i - (se - 1) / 2));
        L(u, x, y); let ex = V.x, ey = V.y, er = R * (i == (se - 1) / 2 ? 0.1 : 0.075);
        $Draw.color(C.DEEP); $Fill.circle(ex, ey, er); $Draw.color(u.team.color); $Fill.circle(ex + $Angles.trnsx(aim, er * 0.3), ey + $Angles.trnsy(aim, er * 0.3), er * 0.6);
    }
    let sk = g.t.spikes || 0;
    if(sk > 0) for(let i = 0; i < $Math.min(18, 4 + 2 * sk); i++){
        let a = i * 360 / $Math.min(18, 4 + 2 * sk) + 10;
        let b0 = [$Angles.trnsx(a + 90 - 6, R * 0.95), $Angles.trnsy(a + 90 - 6, R * 0.95)], b1 = [$Angles.trnsx(a + 90 + 6, R * 0.95), $Angles.trnsy(a + 90 + 6, R * 0.95)];
        let tp = [$Angles.trnsx(a + 90 + 4, R * 1.35), $Angles.trnsy(a + 90 + 4, R * 1.35)];
        quad(u, [b0, b1, tp, tp], C.L);
    }
}
function drawTendrils(u, s, g, R){
    let n = $Math.min(6, (g.t.tendrils || 0) * 2);
    s.tph = (s.tph || 0) + $Time.delta;
    for(let i = 0; i < n; i++){
        let a0 = u.rotation + 180 + (i - (n - 1) / 2) * 26, px = u.x + $Angles.trnsx(a0, R * 0.7), py = u.y + $Angles.trnsy(a0, R * 0.7);
        for(let k = 0; k < 8; k++){
            let a = a0 + 22 * $Math.sin(s.tph * 0.05 + i * 1.3 - k * 0.6) * (k / 8);
            let nx = px + $Angles.trnsx(a, R * 0.24), ny = py + $Angles.trnsy(a, R * 0.24), w = R * 0.14 * (1 - k / 9);
            $Lines.stroke(w + 1); $Draw.color(C.G1); $Lines.line(px, py, nx, ny); $Lines.stroke(w); $Draw.color(k % 2 ? C.G2 : C.G3); $Lines.line(px, py, nx, ny);
            px = nx; py = ny;
        }
    }
    for(let i = s.links.length - 1; i >= 0; i--){
        let l = s.links[i]; l.t -= $Time.delta; if(l.t <= 0 || !l.u.isValid()){ s.links.splice(i, 1); continue; }
        $Lines.stroke(R * 0.1 * (l.t / 60)); $Draw.color(C.G3, l.t / 60); $Lines.line(u.x, u.y, l.u.x, l.u.y);
    }
}
function drawGear(u, s, R, g, c, seg){
    if(c == "legs") drawLegs(u, s, R, g, seg ? 4 : $Math.min(10, 4 + 2 * $Math.floor(g.lv / 15)));
    else if(c == "mech") drawMech(u, s, R); else if(c == "tank") drawTreads(u, s, R);
    else if(c == "hover") drawHover(u, s, R); else if(c == "fly") drawWings(u, s, R); else if(c == "naval") drawHull(u, s, R);
}
Events.run(Trigger.draw, () => {
    $t18();
});

const WDESC = {pod: "launches homing missiles", railgun: "very long range, huge hits, turns slowly", nuke: "rare shots, enormous blasts",
    flamer: "short range, burns", flak: "anti-air bursts", artillery: "long arcs at ground targets", sapper: "drains enemies to heal"};
// a readable title and line for an evolution option (the Evolution mode's cards)
function describe(g, ch){
    let cap = $f51;
    if(ch.k == "trait"){ let T = TRAITS[ch.a], m = /^([^(]+)\((.*)\)$/.exec(T.txt), n = g.t[ch.a] || 0;
        return {title: cap(m[1].trim()) + (n > 0 ? "  " + n + " -> " + (n + 1) : ""), desc: m[2].replace(" / ", "   but ")}; }
    if(ch.k == "weapon"){ let p = freePart(g); return {title: cap(ch.txt), desc: (WDESC[ch.a] ? WDESC[ch.a] + "; " : "") + "size " + ($Math.min(3, $Math.floor((g.lv + 1) / 10)) + 1) + ", on the " + (p == 0 ? "head" : "segment " + (g.sg.findIndex($c52(p)) + 1))}; }
    if(ch.k == "upgrade"){ let w = g.w[ch.a]; return {title: "Bigger " + KNAME[w[0]], desc: "size " + (w[1] + 1) + " -> " + (w[1] + 2) + ": harder hits, longer reach"}; }
    if(ch.k == "swap") return {title: "Swap " + KNAME[g.w[ch.a[0]][0]] + " for " + KNAME[ch.a[1]], desc: "same size, a different weapon"};
    if(ch.k == "pd") return {title: "Point defence", desc: "shoots down incoming bullets and missiles"};
    if(ch.k == "segment") return {title: "A new segment", desc: "a longer body with room for 2 more pairs of guns (" + g.sg.length + " -> " + (g.sg.length + 1) + ")"};
    if(ch.k == "chassis") return {title: "Grow " + BODY_NAME[ch.a], desc: CHMOD[ch.a].txt + ", keeps every part"};
    if(ch.k == "segbody") return {title: "Segment " + (ch.a[0] + 1) + ": " + BODY_NAME[ch.a[1]], desc: "that segment moves and fights as " + ch.a[1]};
    if(ch.k == "grow") return {title: "Grow larger", desc: "just the level: more health, damage and armour"};
    if(ch.k == "culm") return {title: "BECOME THE CULMINATION", desc: "everything, forged into one"};
    return {title: cap(ch.txt), desc: ""};
}
module.exports = {MODS: MODS, modChoices: modChoices,
    addMod: (gid, k) => { let g = G[gid]; if(g == null || MODS[k] == null || g.md.indexOf(k) >= 0) return; g.md.push(k); g.v++; store(gid); sync(); let h = headOf(gid); if(h != null) pop(h, MODS[k].t); },
    options: options, applyOpt: applyOpt, describe: describe, need: need, CULM_LV: CULM_LV, CULM_SEGS: CULM_SEGS,
    setChooser: c => { CHOOSER = c; }, setAuto: f => { AUTO = f; }, setCulmHook: f => { CULM_HOOK = f; }, pending: () => PENDING,
    G: G, S: S, genome: genome, isP: isP, isSeg: isSeg, gidOf: gidOf, stats: stats, TYPES: () => TYPES, canCulm: canCulm,
    evolve: u => { let g = genome(u); return g ? evolve(u, g) : u; },
    setLevel: (u, lv) => { let g = genome(u); if(g == null) return u; while(u != null && g.lv < lv && G[gidOf(u)] != null) u = evolve(u, g); return u; },
    rebody: (u, c) => { let g = genome(u); if(g == null || TYPES[c] == null) return u; g.c = c; g.v++; g.cl = g.lv; store(gidOf(u)); return reborn(u, c); },
    culminate: u => { let g = genome(u); if(g != null) culminate(u, g); }};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] proteus plan: " + e); } }
function $b1(){ if(TYPES.legs != null) Blocks.groundFactory.plans.add(new UnitFactory.UnitPlan(TYPES.legs, 60 * 40, ItemStack["with"]($Items.silicon, 40, $Items.lead, 30, $Items.titanium, 20))); }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){ let ic = Core.atlas.find("synapse-proteus-icon");
         if(ic.found()) for(let k in TYPES){ TYPES[k].uiIcon = ic; TYPES[k].fullIcon = ic; }
         ic = Core.atlas.find("synapse-proteus-baby-icon"); if(ic.found() && BABY != null){ BABY.uiIcon = ic; BABY.fullIcon = ic; } }
function $t3(gid){ try{ $b3(gid); }catch(e){} }
function $b3(gid){ if(G[gid] != null) tags().put("synapse-proteus-" + gid, JSON.stringify(G[gid])); }
function $t4(){ try{ $b4(); }catch(e){} }
function $b4(){ if($Vars.net.server()) Call.setRules($Vars.state.rules); }
function $t5(fb){ try{ $b5(fb); }catch(e){} }
function $b5(fb){ fb.init(); }
function $t6(b, back){ try{ $b6(b, back); }catch(e){} }
function $b6(b, back){ b.trailColor = $Color.valueOf(back); }
function $t7(w){ try{ $b7(w); }catch(e){} }
function $b7(w){ w.shoot = w.shoot.copy(); w.shoot.shots += 1; }
function $t8(u, nu){ try{ $b8(u, nu); }catch(e){} }
function $b8(u, nu){
        let a = u.controller(), b = nu.controller();
        if(a instanceof CommandAI && b instanceof CommandAI){ b.command = a.command; if(a.targetPos != null) b.commandPosition(a.targetPos); }
    }
function $t9(u, nu){ try{ $b9(u, nu); }catch(e){} }
function $b9(u, nu){ if(u.isPlayer()){ let p = u.getPlayer(); if(p != null) p.unit(nu); } }
function $t10(pl, h){ try{ $b10(pl, h); }catch(e){} }
function $b10(pl, h){ pl.unit(h); }
function $t11(h, pl){ try{ $b11(h, pl); }catch(e){} }
function $b11(h, pl){ CULM_HOOK(h, pl); }
function $t12(x, y){ try{ $b12(x, y); }catch(e){} }
function $b12(x, y){ kit.big("culmination-roar").at(x, y, 0.8, 3); }
function $t13(su){ try{ $b13(su); }catch(e){} }
function $b13(su){ su.controller(segAI()); }
function $t14(su){ try{ $b14(su); }catch(e){} }
function $b14(su){ su.controller(segAI()); }
function $t15(b){ try{ return $b15(b); }catch(err){} }
function $b15(b){
        let o = b.owner, g = genome(o); if(g == null) return;
        let gid = gidOf(o), d = DXP[gid] || (DXP[gid] = {t: CLOCK, n: 0});
        if(CLOCK - d.t > 60){ d.t = CLOCK; d.n = 0; }
        if(g.md != null && g.md.indexOf("leech") >= 0){ let heal = b.damage * 0.04; o.heal(heal); if(isSeg(o)){ let h = headOf(gid); if(h != null) h.heal(heal); } }
        let add = $Math.min(0.5, b.damage / $Math.max(1, o.maxHealth) * 0.6, 1 - d.n);
        if(add > 0){ d.n += add; g.xp += add; }
    }
function $t16(e){ try{ return $b16(e); }catch(err){} }
function $b16(e){
        let b = e.bullet, o = b == null ? null : b.owner;
        if(!(o instanceof Unit) || !isP(o) || o.dead || $Vars.net.client()) return;
        let g = genome(o); if(g) g.xp += 1 + $Math.min(6, 3 * e.unit.maxHealth / $Math.max(1, o.maxHealth));
    }
function $t17(){ try{ return $b17(); }catch(e){ $Log.err("[Synapse] proteus: " + e); } }
function $b17(){
        if($Vars.state.isPaused()) return;
        CLOCK += $Time.delta;
        let server = !$Vars.net.client(), heads = [], segsOf = {};
        if(PODT == null) PODT = $Vars.content.unit("synapse-proteus-podmissile");
        vis.of("proteus", $f53, $c54(segsOf, heads));
        let alive = {};
        for(let i = 0; i < heads.length; i++){
            let u = heads[i], g = genome(u); if(g == null) continue;
            let gid = gidOf(u); alive[gid] = true;
            TRACK[u.id] = true;
            let s = applyG(u, g, 0, g.c), st = s.st;
            keepClear(u, g.c);
            if(st.kb > 0) resist(u, st.kb);
            // a hull on dry land grows a hover skirt before it founders
            if(server && g.c == "naval" && !(u.floorOn() != null && u.floorOn().isLiquid)){ g.c = "hover"; g.v++; g.cl = g.lv; store(gid); sync(); u = reborn(u, "hover"); continue; }
            if(server) g.sg.forEach($c55(g));
            if(st.heal > 0) u.heal(u.maxHealth * st.heal / 60 * $Time.delta);
            if(st.sh > 0){ let cap = u.maxHealth * st.sh; if(u.shield < cap) u.shield = $Math.min(cap, u.shield + cap * 0.003 * $Time.delta); }
            updateSegments(u, g, s, segsOf[gid] || {});
            if(!server) continue;
            // situation trackers
            if((s.tick = (s.tick || 0) - $Time.delta) <= 0){
                s.tick = 60;
                if(s.lastH >= 0){ let lost = $Math.max(0, s.lastH - (u.health + u.shield)) / $Math.max(1, u.maxHealth); s.hurt = s.hurt * 0.9 + lost * 0.1; }
                s.lastH = u.health + u.shield;
                if(s.pos != null){ let moved = $Mathf.dst(s.pos.x, s.pos.y, u.x, u.y); let tgt = $Units.closestTarget(u.team, u.x, u.y, 2000, boolf($f56), boolf($f57));
                    if(tgt != null && !u.within(tgt, u.range() * 0.9) && moved < u.hitSize * 0.15) s.stuck += 60; else s.stuck = $Math.max(0, s.stuck - 30); }
                s.pos = {x: u.x, y: u.y};
                if((s.age += 60) >= 900){ s.age = 0; g.xp += 1; }
                // Spar takes root on contact (at most one stack every 30 s)
                if(!isSparTeam(u.team) && CLOCK - (s.spt == null ? -1e9 : s.spt) > 1800 && (g.sp || 0) < 6 && sparContact(u, s)){
                    s.spt = CLOCK; g.sp = (g.sp || 0) + 1; g.v++;
                    pop(u, g.sp == 1 ? "Spar take root inside it" : "the Spar inside it spread (" + g.sp + ")");
                    $Fx.spawnShockwave.at(u.x, u.y, u.hitSize);
                }
                store(gid);
            }
            if(g.sp > 0 && (s.brd = (s.brd || 0) - $Time.delta) <= 0){ s.brd = 1200 / $Math.min(6, g.sp); breed(u, g); }
            if(g.xp >= need(g.lv)){
                if(CHOOSER != null && CHOOSER.wants(u)){
                    if(!PENDING[gid]){
                        PENDING[gid] = true; g.xp -= need(g.lv);
                        CHOOSER.pick(u, g, options(u, g, true), $c58(gid));
                    }
                }else{ g.xp -= need(g.lv); let nu = evolve(u, g); if(nu == null) continue; u = nu; s = S[u.id] || s; }
            }
            // spikes
            if((g.t.spikes || 0) > 0 && (s.sp = (s.sp || 0) - $Time.delta) <= 0){
                s.sp = 30; let r = u.hitSize * 0.62 + 4;
                $Units.nearbyEnemies(u.team, u.x - r - 30, u.y - r - 30, (r + 30) * 2, (r + 30) * 2, e => {
                    if(e.dead || !e.within(u.x, u.y, r + e.hitSize / 2)) return;
                    e.damage((30 + e.maxHealth * 0.008) * g.t.spikes * st.dmg * 0.2); $Fx.hitBulletSmall.at(e.x, e.y);
                });
            }
            // neural tendrils: take control of organics (the Spar, the mote line)
            if((g.t.tendrils || 0) > 0 && (s.tn -= $Time.delta) <= 0){
                s.tn = 120 / g.t.tendrils;
                let r = 260 + u.hitSize * 2, best = null, bd = 1e9;
                vis.all(x => {
                    if(x.team == u.team || x.dead || !(isSparTeam(x.team) || MOTE[x.type.name]) || x.hasEffect($StatusEffects.boss)) return;
                    let d = x.dst(u); if(d < r && d < bd && x.maxHealth < u.maxHealth * 2){ bd = d; best = x; }
                });
                if(best != null){
                    s.links.push({u: best, t: 60});
                    best.team = u.team; $t19(best);
                    $Fx.chainLightning.at(u.x, u.y, 0, C.G3, best); $Fx.spawnShockwave.at(best.x, best.y, best.hitSize);
                }
            }
        }
        // segments without a living head (or no longer in the genome) go
        if(server) for(let gid in segsOf){
            let g = G[gid]; let segs = segsOf[gid];
            for(let sid in segs){
                let su = segs[sid];
                if(!alive[gid] || g == null || !g.sg.some($c59(sid))){
                    if((GHOST[su.id] = (GHOST[su.id] || 0) + 1) > 30){ delete GHOST[su.id]; delete S[su.id]; delete TRACK[su.id]; if(alive[gid] || g == null) su.remove(); else su.kill(); }
                }
            }
        }
    }
function $t18(){ try{ $b18(); }catch(e){ $Log.err("[Synapse] proteus draw: " + e); } }
function $b18(){
        vis.eachOf("proteus-draw", $f60, $f61);
        for(let i = POP.length - 1; i >= 0; i--){
            let p = POP[i]; p.t -= $Time.delta;
            if(p.t <= 0 || !p.u.isValid()){ POP.splice(i, 1); continue; }
            $Draw.z($Layer.overlayUI);
            let f = Fonts.outline; f.getData().setScale(0.25 / Scl.scl(1) * $Math.max(1, $Math.min(4, p.u.hitSize / 30))); f.setColor($Pal.accent); f.getColor().a = $Math.min(1, p.t / 30);
            f.draw(p.text, p.u.x, p.u.y + p.u.hitSize * 0.8 + 6 + (180 - p.t) * 0.05, Align.center);
            f.getData().setScale(1); f.setColor($Color.white);
        }
        $Draw.reset();
    }
function $t19(best){ try{ $b19(best); }catch(e){} }
function $b19(best){ best.resetController(); }
function $f20(w){
        let m = /proteus-w-([a-z]+)-(\d)$/.exec(w.name);
        if(m){ (W[m[1]] || (W[m[1]] = []))[+m[2]] = w; } else if(w.name.endsWith("proteus-w-pd")) PD = w;
    }
function $f21(u){ return (podAI()); }
function $f22(){ return (podAI()); }
function $f23(n){ let t = $Vars.content.unit("synapse-" + n); if(t != null) BROOD.push(t); }
function $f24(w){ if(w[2] == null) w[2] = 0; }
function $c25(part){ return w => w[2] == part; }
function $c26(n, range, spread, size){ return e => {
            $Draw.color($Pal.lightFlame, $Pal.darkFlame, $Color.gray, e.fin());
            $Angles.randLenVectors(e.id, n, e.finpow() * range, e.rotation, spread, new Floatc2({get: $c62(e, size)}));
            $Draw.color($Pal.lightFlame, 0.6 * e.fout()); $Angles.randLenVectors(e.id + 7, $Math.round(n / 2), e.finpow() * range * 0.8, e.rotation, spread * 0.6, new Floatc2({get: $c63(e, size)}));
            $Draw.reset();
        }; }
function $c27(sc){ return e => {
            $Draw.color($Pal.lightFlame, $Pal.darkFlame, e.fin());
            $Angles.randLenVectors(e.id, $Math.round(2 + 2 * sc), e.finpow() * (4 + 6 * sc), e.rotation, 60, new Floatc2({get: $c64(e, sc)}));
            $Draw.reset();
        }; }
function $f28(d){
        let fb = new BasicBulletType(3.2, d); fb.width = 5; fb.height = 6; fb.lifetime = 14; fb.despawnEffect = $Fx.hitBulletSmall;
        $t5(fb);
        FRAGS.push(fb);
    }
function $c29(beam, nb, flamer, w){ return m => {
        if(m == "pierce" && !beam){ nb.pierce = true; nb.pierceCap = nb.pierceCap > 0 ? nb.pierceCap + 2 : 3; nb.pierceBuilding = true; }
        else if(m == "blast"){ nb.splashDamage = nb.splashDamage + $Math.max(nb.damage, 8) * 0.5; nb.splashDamageRadius = $Math.max(nb.splashDamageRadius, 20); if(!flamer) nb.hitEffect = $Fx.blastExplosion; }
        else if(m == "fire"){ nb.status = $StatusEffects.burning; nb.statusDuration = 240; tint(nb, "ffd37f", "f0743c"); }
        else if(m == "cryo"){ nb.status = $StatusEffects.freezing; nb.statusDuration = 240; tint(nb, "d5f6ff", "6ecdec"); }
        else if(m == "shock"){ nb.lightning = 2; nb.lightningLength = 6; nb.lightningDamage = $Math.max(6, nb.damage * 0.35); nb.lightningColor = $Pal.surge; tint(nb, "fff7d6", "f3e979"); }
        else if(m == "homing" && !beam){ nb.homingPower = $Math.max(nb.homingPower, 0.07); nb.homingRange = $Math.max(nb.homingRange, 90); }
        else if(m == "twin"){ $t7(w); w.inaccuracy += 3; }
        else if(m == "rapid"){ w.reload *= 0.77; nb.damage *= 0.85; nb.splashDamage *= 0.85; }
        else if(m == "heavy"){ w.reload *= 1.25; nb.damage *= 1.45; nb.splashDamage *= 1.45; }
        else if(m == "long"){ if(beam) nb.length *= 1.35; else { nb.speed *= 1.2; nb.lifetime *= 1.125; } nb.range *= 1.35; }
        else if(m == "frag" && !beam){
            let want = $Math.max(4, nb.damage * 0.3), fb = null;
            FRAGS.forEach(f => { if(fb == null || $Math.abs($Math.log(f.damage / want)) < $Math.abs($Math.log(fb.damage / want))) fb = f; });
            if(fb != null){ nb.fragBullets = 3; nb.fragBullet = fb; nb.fragRandomSpread = 70; }
        }
    }; }
function $c30(R, old){ return (w) => { let k = w.name + "|" + (w.x < 0 ? -1 : 1) + "|" + $Math.round(w.y / $Math.max(1, R) * 4), m = old[k]; delete old[k]; return carry(new WeaponMount(w), m); }; }
function $c31(part){ return w => w[2] == part; }
function $c32(part){ return w => w[2] == part; }
function $f33(w){ return (w[0] + w[1]); }
function $c34(u, r, o){ return e => {
        if(e.dead || !e.within(u.x, u.y, r)) return;
        if(e.isFlying()) o.air++; else o.gnd++;
        if(e.hitSize < u.hitSize * 0.5) o.small++;
        if(e.maxHealth > u.maxHealth * 0.5) o.big++;
        if(e.within(u.x, u.y, 380)) o.far = 0;
    }; }
function $f35(b){ return (true); }
function $c36(u, o){ return x => { if(x.team != u.team && (isSparTeam(x.team) || MOTE[x.type.name]) && x.within(u, 600)) o.org++; }; }
function $f37(){ return (0.7 + $Math.random() * 0.6); }
function $c38(opts, rnd){ return (kind, arg, score, txt) => opts.push({k: kind, a: arg, s: score * rnd(), txt: txt}); }
function $c39(k){ return w => w[0] == k; }
function $f40(a, b){ return (b.s - a.s); }
function $c41(g){ return k => (g.md || []).indexOf(k) < 0; }
function $f42(s){ return (s.id); }
function $c43(gid){ return x2 => { if(isSeg(x2) && gidOf(x2) == gid){ $Fx.spawnShockwave.at(x2.x, x2.y, x2.hitSize); delete S[x2.id]; delete TRACK[x2.id]; x2.remove(); } }; }
function $f44(e){ return (!e.dead && !e.isMissile()); }
function $f45(b){ return (true); }
function $c46(sid){ return s => s.id == sid; }
function $c47(sid){ return w => w[2] != sid; }
function $c48(gid){ return x => { if(isSeg(x) && gidOf(x) == gid && !x.dead) $Time.run($Math.random() * 30, $c65(x)); }; }
function $f49(o){ for(let k in o) delete o[k]; }
function $c50(r1, r0){ return (a, j) => { let r = j < 2 ? r1 : r0; return [$Angles.trnsx(a + 90, r), $Angles.trnsy(a + 90, r)]; }; }
function $f51(t){ return (t.charAt(0).toUpperCase() + t.slice(1)); }
function $c52(p){ return x => x.id == p; }
function $f53(t){ return (t == PODT && PODT != null || BYTYPE[t.name] != null); }
function $c54(segsOf, heads){ return u => {
            if(u.type == PODT && PODT != null){ scaleMissile(u); return; }
            if(!isP(u) || u.dead) return;
            if(flagOf(u) < 0){ let gid = gidOf(u); (segsOf[gid] || (segsOf[gid] = {}))[sidOf(u)] = u; } else heads.push(u);
        }; }
function $c55(g){ return sg => { if(sg.c == "naval"){ sg.c = "hover"; g.v++; } }; }
function $f56(x){ return (!x.dead); }
function $f57(b){ return (true); }
function $c58(gid){ return ch => {
                            delete PENDING[gid];
                            let h = null; vis.all(x => { if(isP(x) && !isSeg(x) && gidOf(x) == gid && !x.dead) h = x; });
                            if(h != null && G[gid] != null) applyOpt(h, G[gid], ch);
                        }; }
function $c59(sid){ return x => x.id == +sid; }
function $f60(t){ return (BYTYPE[t.name] != null); }
function $f61(u){
            if(!isP(u) || u.dead) return;
            let s = S[u.id], g = G[gidOf(u)]; if(s == null || g == null || s.R == null) return;
            let seg = s.part != 0;
            let R = s.R * (s.grow > 0 ? $Mathf.lerp(0.9, 1, Interp.pow3Out.apply($Mathf.clamp(($Time.time - s.grow) / 40))) : 1);
            let z = bodyZ(u);
            $Draw.z($Math.min($Layer.flyingUnitLow - 1, $Layer.groundUnit - 1));
            let off = u.elevation > 0.5 ? u.hitSize * 0.6 : 0;
            $Draw.color(0, 0, 0, 0.18); $Fill.circle(u.x - off, u.y - off, R * (off > 0 ? 0.9 : 1.1));
            if(seg && s.prev != null){                    // the neck to the part in front
                $Draw.z(z - 0.014);
                limb(u.x, u.y, s.prev.x, s.prev.y, R * 0.55, C.D, C.M);
            }
            $Draw.z(z - 0.012);
            drawGear(u, s, R, g, s.c, seg);
            if(!seg && (g.t.tendrils || 0) > 0) drawTendrils(u, s, g, R);
            $Draw.z(z - 0.0008);
            drawBody(u, s, g, R, seg);
            $Draw.reset();
        }
function $c62(e, size){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 0.6 + e.fout() * size); }
function $c63(e, size){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 0.4 + e.fout() * size * 0.5); }
function $c64(e, sc){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 0.3 + e.fout() * 1.2 * sc); }
function $c65(x){ return () => { if(x.isAdded()) x.kill(); }; }
})();
