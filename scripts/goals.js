// v6.5: goals the neural brain can choose. Instead of only reacting to what is near, a unit can pick a target to go
// for (Hunt: the weakest enemy unit it can see; Snipe: the nearest turret or building; Siege: the nearest enemy core)
// or a place on the map to go to (Seize: the nearest ore field its team doesn't hold; Guard: its own most threatened
// core or heart; Scout: a rich ore field elsewhere). Whether it fights on the way is up to it (Slip: go on with
// the current goal, holding fire); the rewards encourage fighting.
const $Vars = Vars, $Math = Math;
let war = require("sparwar");
const CELL = 20;           // tiles per point-of-interest cell
let cells = [];            // {x, y (world units), ore}

Events.on(EventType.WorldLoadEvent, () => {
    cells = [];
    $t1();
});

function ownerOf(c){ let b = $Vars.world.buildWorld(c.x, c.y); return b == null ? null : b.team; }
function valid(t, team){ return t != null && !(t instanceof Unit && require("sandbox").ghost(t)) && !(t.block != null && !t.block.targetable) && t.isValid() && t.team != team && !war.isProtected(t) && !(t.dead === true); }

function hunt(unit, radius){
    let best = null, bh = 1e30;
    Units.nearbyEnemies(unit.team, unit.x, unit.y, radius, cons(o => {
        if(o.dead || !o.targetable(unit.team) || war.isProtected(o)) return;
        let h = o.health + o.shield;
        if(h < bh){ bh = h; best = o; }
    }));
    return best;
}
function snipe(unit, radius){
    let tl = $Vars.indexer.getEnemy(unit.team, BlockFlag.turret), best = null, bd = radius * radius;
    for(let i = 0; i < tl.size; i++){ let b = tl.get(i); if(war.isProtected(b)) continue; let d = unit.dst2(b); if(d < bd){ bd = d; best = b; } }
    return best != null ? best : Units.findEnemyTile(unit.team, unit.x, unit.y, radius, boolf($f2));
}
function seize(unit){
    let best = null, bd = 1e30;
    for(let i = 0; i < cells.length; i++){
        let c = cells[i], d = unit.dst2(c.x, c.y);
        if(d >= bd || d < 64 * 64) continue;
        if(ownerOf(c) == unit.team) continue;
        bd = d; best = c;
    }
    return best;
}
function guard(unit){
    let best = null, bs = -1;
    unit.team.cores().each(cons(c => {
        let hurt = 1 - c.health / $Math.max(1, c.maxHealth), d = $Math.sqrt(unit.dst2(c));
        let score = hurt * 4 + 1 / (1 + d / 800);
        if(score > bs){ bs = score; best = c; }
    }));
    return best;
}
function scout(unit){
    let best = null, bs = -1;
    for(let k = 0; k < 6 && cells.length > 0; k++){
        let c = cells[$Math.floor($Math.random() * cells.length)], d = $Math.sqrt(unit.dst2(c.x, c.y));
        if(d < 30 * 8 || ownerOf(c) == unit.team) continue;
        let score = c.ore / (1 + d / 1600);
        if(score > bs){ bs = score; best = c; }
    }
    return best;
}

module.exports = {cells: () => cells, valid: valid, hunt: hunt, snipe: snipe, seize: seize, guard: guard, scout: scout, ownerOf: ownerOf};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] goals: " + e); } }
function $b1(){
        let w = $Vars.world.width(), h = $Vars.world.height();
        for(let cx = 0; cx + CELL <= w; cx += CELL) for(let cy = 0; cy + CELL <= h; cy += CELL){
            let ore = 0, sx = 0, sy = 0, open = 0;
            for(let x = cx; x < cx + CELL; x += 2) for(let y = cy; y < cy + CELL; y += 2){
                let t = $Vars.world.tile(x, y);
                if(t == null || t.floor().isDeep()) continue;
                if(!t.solid()) open++;
                if(t.overlay() != Blocks.air && t.overlay().itemDrop != null || t.floor().itemDrop != null && t.floor().itemDrop != Items.sand){ ore++; sx += x; sy += y; }
            }
            if(ore >= 4 && open >= 20) cells.push({x: sx / ore * 8, y: sy / ore * 8, ore: ore});
        }
    }
function $f2(b){ return (!war.isProtected(b)); }
