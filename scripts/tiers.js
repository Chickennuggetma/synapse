// v8.4: tiers 1-4 of every ten-tier line (and the first three core units) are "basic". Basic units never use the
// fancy scripted abilities (airstrikes, orbital strikes, group abilities, marker weapons, clamps, clouds, slag...):
// each script gives them a far weaker alternative instead.
const BASIC = ("pike halberd ironclad juggernaut skiff cutter corsair marauder kestrel merlin harrier goshawk " +
    "mote wisp haze miasma cinder ember scoria clinker " +
    "salve balm tonic remedy cradle nursery workshop atelier epsilon zeta eta").split(" ");
let set = new ObjectSet(), ready = false;
function init(){
    if(ready) return; ready = true;
    BASIC.forEach($f1);
}
// a small plain shot used by several weak alternatives (the Dagger's standard round)
let plain = null;
module.exports = {
    names: BASIC,
    basic: u => { init(); let t = u == null ? null : (u.type != null ? u.type : u); return t != null && set.contains(t); },
    plainShot: (owner, x, y, angle, dmgScale) => {
        if(plain == null) plain = UnitTypes.dagger.weapons.first().bullet;
        let b = plain.create(owner, owner.team, x, y, angle);
        if(b != null && dmgScale != null) b.damage *= dmgScale;
        return b;
    }
};
function $f1(n){ let t = Vars.content.unit("synapse-" + n); if(t != null) set.add(t); }
