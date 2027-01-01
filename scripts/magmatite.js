// v14.35: Magmatite as ammo for many turrets (user). Each turret's Magmatite round is a copy of its own best ordinary round
// (so artillery stays artillery, flak stays flak, flames stay flames) made hotter: +35% damage and splash (+60% for
// flamethrowers), sets targets melting, starts small fires where it lands, slightly slower reload, 2 rounds per item.
const $Math = Math, $Vars = Vars;
(function(){
const TURRETS = ["duo", "scatter", "scorch", "hail", "salvo", "ripple", "fuse", "cyclone", "swarmer", "spectre",
    "synapse-picket", "synapse-lookout", "synapse-tempest", "synapse-skybreaker", "synapse-cataclysm", "synapse-behemoth"];
const TEMPLATE = ["graphite", "thorium", "dense", "coal", "blast-compound", "pyratite", "silicon", "copper", "scrap", "lead",
    "metaglass", "plastanium", "synapse-warscrap", "surge-alloy"];
const HOT = Color.valueOf("ff8a3c"), HOT_L = Color.valueOf("ffd8a0");
let added = [];

function hot(src, flame){
    let b = src.copy();
    let k = flame ? 1.6 : 1.35;
    b.damage *= k;
    if(b.splashDamage > 0) b.splashDamage *= k;
    b.status = StatusEffects.melting; b.statusDuration = 150;
    b.incendAmount = $Math.max(b.incendAmount, 1); b.incendChance = $Math.max(b.incendChance, 0.25); b.incendSpread = $Math.max(b.incendSpread, 6);
    b.reloadMultiplier = (b.reloadMultiplier || 1) * 0.92;
    b.ammoMultiplier = 2;
    b.hitColor = HOT; b.trailColor = HOT;
    $t1(b);
    return b;
}

Events.on(ContentInitEvent, () => {
    return $t2();
});
module.exports = {added: added};
function $t1(b){ try{ $b1(b); }catch(e){} }
function $b1(b){ if(b.frontColor !== undefined){ b.frontColor = HOT_L; b.backColor = HOT; } }
function $t2(){ try{ return $b2(); }catch(e){ Log.err("[Synapse] magmatite ammo: " + e); } }
function $b2(){
        let mag = $Vars.content.item("synapse-magmatite");
        if(mag == null) return;
        TURRETS.forEach($c3(mag));
        Log.info("[Synapse] Magmatite ammo for " + added.length + " turrets");
    }
function $c3(mag){ return n => {
            let t = $Vars.content.block(n);
            if(t == null || !(t instanceof ItemTurret) || t.ammoTypes.containsKey(mag)) return;
            let src = null;
            for(let i = 0; i < TEMPLATE.length && src == null; i++){
                let it = $Vars.content.item(TEMPLATE[i]);
                if(it != null) src = t.ammoTypes.get(it);
            }
            if(src == null) src = t.ammoTypes.values().toSeq().first();
            if(src == null) return;
            t.ammoTypes.put(mag, hot(src, n == "scorch"));
            t.itemFilter[mag.id] = true;
            added.push(n);
        }; }
})();
