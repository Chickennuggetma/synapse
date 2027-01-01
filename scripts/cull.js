// v14.34: the culling trait of Picket, Lookout and Longwatch (tools/gen_v144.py) - cheap long-range turrets for small units.
// A hit on a tier 1-4 unit (vanilla T1-4, the Synapse 'basic' tiers, or anything under 9,000 health) deals +60% of the
// shot as armour-piercing damage; a hit on a bigger unit gives back 60% of what it really did (after armour).
const $Vars = Vars;
(function(){
const BONUS = 0.6, SMALL_HP = 9000;
const TURRETS = ["picket", "lookout", "longwatch"];
const VAN = ("dagger mace fortress scepter nova pulsar quasar vela crawler atrax spiroct arkyid flare horizon zenith antumbra " +
    "mono poly mega quad risso minke bryde sei retusa oxynoe cyerce aegires").split(" ");
let tiers = require("tiers");
let bullets = new ObjectSet(), small = {}, ready = false;

Events.on(ContentInitEvent, () => {
    TURRETS.forEach($f1);
});
function isSmall(type){
    let r = small[type.id];
    if(r == null){
        r = small[type.id] = VAN.indexOf(type.name) >= 0 || tiers.basic(type) || type.health <= SMALL_HP;
    }
    return r;
}
require("kit").onDamageF("cull", {bullet: bt => bullets.contains(bt)}, (e, b, u) => {
    try{
        b = b || e.bullet; u = u || e.unit;
        if(b == null || u == null || $Vars.net.client()) return;
        let d = Math.max(b.damage, b.type.splashDamage * 0.5);
        if(d <= 0) return;
        if(isSmall(u.type)){ if(!u.dead) u.damagePierce(d * BONUS); }
        else if(!u.dead) u.heal(Math.max(d - u.armor, d * $Vars.minArmorDamage) * BONUS);
    }catch(err){ Log.err("[Synapse] cull: " + err); }
});
module.exports = {bullets: bullets, isSmall: isSmall};
function $f1(n){
        let t = $Vars.content.block("synapse-" + n);
        if(t == null) return;
        if(t.shootType != null) bullets.add(t.shootType);
        if(t.ammoTypes != null) t.ammoTypes.each($f2);
    }
function $f2(item, bt){ return (bullets.add(bt)); }
})();
