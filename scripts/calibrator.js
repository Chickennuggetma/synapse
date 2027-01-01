// v14.61: Calibrator - a sandbox-only testing turret. Tap it and type a percentage: every shot deals that percentage of
// the target's MAXIMUM health as damage (armour, health multipliers and the Culmination's resistance and guard still
// apply, so it shows how a percentage weapon really does). Hits on a Culmination segment count against the whole worm
// (the head's maximum health). The block is created here; content/blocks/calibrator.hjson (tools/gen_v177.py) fills it.
const $Color = Color, $Fx = Fx;
(function(){
const C = require("culmination");
const DEF = 1, MIN = 0.001, MAX = 100;
const P = {};                                       // building id -> percentage
const pct = b => { let v = P[b.id]; return v == null ? DEF : v; };
const clampP = v => Math.max(MIN, Math.min(MAX, v));

function dealPct(b, ent){
    let p = b.data != null ? Number(b.data) : DEF; if(isNaN(p) || p <= 0) p = DEF;
    if(ent instanceof Packages.mindustry.gen.Building){ ent.damage(b.team, ent.maxHealth * p / 100); return; }
    let u = ent, h = C.headOf[u.id];
    if(h != null && h.isValid()) u = h;             // a Culmination segment: the share comes off the whole worm
    if(u.dead) return;
    u.damage(u.maxHealth * p / 100);
}
const shot = extend(BasicBulletType, {
    hitEntity(b, entity, health){ if(entity instanceof Packages.mindustry.gen.Healthc) dealPct(b, entity); },
    hitTile(b, build, x, y, initialHealth, direct){ if(build != null && build.team != b.team) dealPct(b, build); }
});
shot.speed = 14; shot.lifetime = 72; shot.damage = 0; shot.width = 7; shot.height = 16;
shot.collidesAir = true; shot.collidesGround = true; shot.pierce = false; shot.keepVelocity = false;
shot.frontColor = $Color.valueOf("e8fbff"); shot.backColor = $Color.valueOf("4ec0d8");
shot.hitEffect = $Fx.hitLancer; shot.despawnEffect = $Fx.none; shot.shootEffect = $Fx.shootSmall;

let blk = extend(PowerTurret, "calibrator", {
    setStats(){ this.super$setStats(); this.stats.remove(Stat.ammo); }
});
blk.shootType = shot;
blk.configurable = true;
blk.saveConfig = true;
blk.config(java.lang.Float, new Cons2({get: (b, v) => { P[b.id] = clampP(v); }}));

blk.buildType = prov(() => extend(PowerTurret.PowerTurretBuild, blk, {
    handleBullet(bullet, ox, oy, angle){ this.super$handleBullet(bullet, ox, oy, angle); bullet.data = pct(this); },
    config(){ return new java.lang.Float(pct(this)); },
    buildConfiguration(table){
        let self = this;
        table.background(Styles.black6);
        table.add("Damage (% of max health)").padRight(8).padLeft(6);
        table.field("" + pct(self), TextField.TextFieldFilter.floatsOnly, cons($c1(self))).width(110).pad(4);
        table.row();
        table.label(prov($f2)).colspan(2).pad(4);
    },
    drawSelect(){
        this.super$drawSelect();
        Fonts.outline.draw(pct(this) + "%", this.x, this.y + blk.size * 4 + 6, $Color.valueOf("9ae8ff"), 0.3, false, Align.center);
    },
    onRemoved(){ this.super$onRemoved(); delete P[this.id]; },
    write(w){ this.super$write(w); w.f(pct(this)); },
    read(r, revision){ this.super$read(r, revision); P[this.id] = clampP(r.f()); }
}));
module.exports = {block: blk, pct: pct, P: P};
function $c1(self){ return s => {
            let v = parseFloat(s);
            if(!isNaN(v) && v > 0 && v != pct(self)) self.configure(new java.lang.Float(clampP(v)));
        }; }
function $f2(){ return ("[lightgray]" + MIN + "-" + MAX + "% a shot · 2 shots a second · sandbox only"); }
})();
