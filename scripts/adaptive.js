// v14.34: Adaptive Force Projector (user: a force projector you can choose the size of by typing in the numbers).
// Tap it and type a radius in blocks (3-60). Power use and shield strength grow with the shield's area (a vanilla force
// projector's 12.7-block shield is the 1x point: 4 power/tick, 750 shield). The radius is saved with the building,
// copied by schematics / copy-paste (config) and remembered for the next one you place (saveConfig).
// The block is created here before the json is parsed; content/blocks/adaptive-force-projector.hjson (no "type") fills it.
// Also fixes every json ForceProjector: ContentParser never sets itemConsumer, so phase fabric never boosted them.
const $Math = Math;
(function(){
const MIN = 3, MAX = 60, DEF = 12, BASE_R = 101.7 / 8;
const R = {};                                     // building id -> radius in blocks (JS props are invisible from Java callbacks)
const rad = b => { let r = R[b.id]; return r == null ? DEF : r; };
const area = r => (r / BASE_R) * (r / BASE_R);
const power = r => $Math.max(0.25, 4 * area(r));   // per tick
const shield = r => $Math.max(150, 750 * area(r));
const clampR = v => $Math.max(MIN, $Math.min(MAX, $Math.round(v)));

let blk = extend(ForceProjector, "adaptive-force-projector", {
    init(){
        this.radius = MAX * 8;                        // clip size must cover the biggest shield
        this.super$init();
        this.radius = DEF * 8;
    },
    setBars(){
        this.super$setBars();
        this.addBar("shield", func(e => new Bar(prov($f1), prov($f2),
            floatp(() => e.broken ? 0 : 1 - e.buildup / (shield(rad(e)) + this.phaseShieldBoost * e.phaseHeat))).blink(Color.white)));
    },
    drawPlace(x, y, rotation, valid){
        let r = this.lastConfig == null ? DEF : clampR(this.lastConfig);
        Drawf.dashCircle(x * 8 + this.offset, y * 8 + this.offset, r * 8, Vars.player.team().color);
    }
});
blk.configurable = true;
blk.saveConfig = true;
blk.consumePowerDynamic(floatf(b => power(rad(b))));
blk.config(java.lang.Integer, new Cons2({get: (b, v) => { R[b.id] = clampR(v); }}));

blk.buildType = prov(() => extend(ForceProjector.ForceBuild, blk, {
    realRadius(){ return (rad(this) * 8 + this.phaseHeat * blk.phaseRadiusBoost) * this.radscl; },
    updateTile(){
        blk.shieldHealth = shield(rad(this));         // the block field is read inside super; builds update one at a time
        this.super$updateTile();
    },
    config(){ return new java.lang.Integer(rad(this)); },
    buildConfiguration(table){
        let self = this;
        table.background(Styles.black6);
        table.add("Radius (blocks)").padRight(8).padLeft(6);
        table.field("" + rad(self), TextField.TextFieldFilter.digitsOnly, cons($c3(self))).width(90).pad(4);
        table.row();
        table.label(prov($c4(self))).colspan(2).pad(4);
    },
    onRemoved(){ this.super$onRemoved(); delete R[this.id]; },
    write(w){ this.super$write(w); w.f(rad(this)); },
    read(r, revision){ this.super$read(r, revision); R[this.id] = clampR(r.f()); }
}));

Events.on(ContentInitEvent, () => {
    let n = 0;
    Vars.content.blocks().each(cons(b => {
        if(!(b instanceof ForceProjector) || b.itemConsumer != null) return;
        let c = b.findConsumer(boolf($f5));
        if(c != null){ b.itemConsumer = c; n++; }
    }));
    Log.info("[Synapse] force projectors with a phase boost fixed: " + n);
});
module.exports = {block: blk, radius: rad, R: R};
function $f1(){ return (Core.bundle.get("stat.shieldhealth")); }
function $f2(){ return (Pal.accent); }
function $c3(self){ return s => {
            let v = parseInt(s);
            if(!isNaN(v) && v >= MIN && v <= MAX && v != rad(self)) self.configure(new java.lang.Integer(v));
        }; }
function $c4(self){ return () => "[lightgray]" + MIN + "-" + MAX + " · shield " + $Math.round(shield(rad(self))) + " · power "
            + $Math.round(power(rad(self)) * 60) + "/s"; }
function $f5(x){ return (x.getClass().getSimpleName() == "ConsumeItems"); }
})();
