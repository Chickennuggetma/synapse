// v15.02: the Eschaton - the last turret (art and content: tools/doomkit.py). An 8x8 power turret built from every
// expensive material. Its crimson lance is the turret's own shot; this script adds the rest of the arsenal while it is
// powered and has a target - missile salvos, gatling slugs, pulse lasers and fire grenades - using the very bullets of
// the Eschaton Walker's weapons. "Rise" (its menu) turns it into the Walker, a six-legged unit with the same weapons
// that needs no power; the "Root" command (or the Root button while you pilot it) settles it back into the turret where
// it stands, health carried both ways.
const $Math = Math, $Log = Log, $EventType = EventType, $Vars = Vars, $Angles = Angles, $Mathf = Mathf, $Fx = Fx, $Sounds = Sounds;
(function(){
const kit = require("kit");
const RED = Color.valueOf("ff4a5a"), DEEP = Color.valueOf("a01830");
let WALK = null, B = {}, E = {}, STATS = {rise: 0, root: 0, missiles: 0, gatling: 0, pulse: 0, grenades: 0, rootFail: 0};
const v1 = new Vec2();

const ESC = extend(PowerTurret, "eschaton", {});
ESC.configurable = true;
ESC.config(java.lang.Integer, new Cons2({get: (b, v) => { $t1(v, b); }}));
ESC.buildType = prov(() => extend(PowerTurret.PowerTurretBuild, ESC, {
    updateTile(){ this.super$updateTile(); try{ arsenal(this); }catch(e){ if($Math.random() < 0.01) $Log.err("[Synapse] eschaton: " + e); } },
    buildConfiguration(table){
        let self = this;
        table.button("Rise", Icon.up, Styles.cleart, run($c6(self))).size(180, 54);
    }
}));

let ROOT = null;
try{
    ROOT = new UnitCommand("eschaton-root", "defense", func(u => rootAI()));
    ROOT.switchToMove = false; ROOT.drawTarget = false; ROOT.resetTarget = false;
}catch(e){ $Log.err("[Synapse] eschaton root command: " + e); }

Events.on($EventType.ContentInitEvent, () => {
    WALK = $Vars.content.unit("synapse-eschaton-walker");
    if(WALK == null) return;
    WALK.weapons.each(cons($f7));
    // v15.10: it sees the whole map now, so wildlife only counts once no real enemy is left in range
    let wild = {}; $Vars.content.units().each(cons($c8(wild)));
    ESC.unitSort = new Units.Sortf({cost: $c9(wild)});
    if(ROOT != null && !WALK.commands.contains(ROOT)) WALK.commands.add(ROOT);
});

// v15.10: the turret reaches 1000 blocks; the Walker has a quarter of its range and damage (user). The Walker's bullets are
// the base (its hjson); the turret fires copies with 4x the damage and 4x the reach.
function strong(b){
    let c = b.copy(); c.damage *= 4; if(c.splashDamage > 0) c.splashDamage *= 4;
    if(c instanceof LaserBulletType){ c.length *= 4; c.width *= 1.4; }else{ c.speed *= 2; c.lifetime *= 2; }
    if(c.fragBullet != null){ c.fragBullet = c.fragBullet.copy(); c.fragBullet.damage *= 4; c.fragBullet.splashDamage *= 4; }
    c.init(); return c;
}
function local(b, lx, ly, out){ return out.set(b.x + $Angles.trnsx(b.rotation - 90, lx, ly), b.y + $Angles.trnsy(b.rotation - 90, lx, ly)); }
function fire(b, bt, lx, ly, tx, ty, spread, life){
    if(bt == null) return;
    let p = local(b, lx, ly, v1), a = $Angles.angle(p.x, p.y, tx, ty) + $Mathf.range(spread || 0);
    let ls = 1;
    if(life){ let r = bt.speed * bt.lifetime; ls = $Mathf.clamp($Mathf.dst(p.x, p.y, tx, ty) / $Math.max(1, r), 0.2, 1); }
    bt.create(b, b.team, p.x, p.y, a, -1, 1, ls, null);
    return p;
}
// the rest of the arsenal, while powered and on target
function arsenal(b){
    if($Vars.net.client() || b.efficiency <= 0) return;
    let t = b.target;
    if(t == null || !b.within(t, ESC.range + 20)) return;
    if(!$Angles.within(b.rotation, b.angleTo(t), 25)) return;
    let s = E[b.id] || (E[b.id] = {m: 0, g: 0, p: 30, gr: 60, side: 1});
    let tx = t.getX(), ty = t.getY();
    s.m -= b.delta(); s.g -= b.delta(); s.p -= b.delta(); s.gr -= b.delta();
    if(s.g <= 0){ s.g = 6; s.side = -s.side; let p = fire(b, B.gatling, s.side * 19, 22, tx, ty, 1); if(p) $Fx.shootSmallColor.at(p.x, p.y, b.rotation, RED); STATS.gatling++;
        if($Math.random() < 0.35) $Sounds.shootDuo.at(b.x, b.y, 0.8, 0.25); }
    if(s.m <= 0){ s.m = 100; for(let k = 0; k < 8; k++) fire(b, B.missiles, (k % 2 ? 1 : -1) * 15, 10, tx, ty, 14); STATS.missiles++; $Sounds.shootMissile.at(b.x, b.y, 0.9, 0.6); }
    if(s.p <= 0){ s.p = 70; for(let k = -1; k <= 1; k += 2) fire(b, B.pulse, k * 7, 26, tx, ty, 0); STATS.pulse++; $Sounds.shootLaser.at(b.x, b.y, 0.8, 0.6); }
    if(s.gr <= 0 && (t.isGrounded == null || t.isGrounded())){ s.gr = 140; for(let k = 0; k < 3; k++) fire(b, B.grenades, 0, -14, tx + $Mathf.range(40), ty + $Mathf.range(40), 1, true); STATS.grenades++; $Sounds.shootArtillery.at(b.x, b.y, 0.7, 0.6); }
}

// ------------------------------------------------------------------------------------------------ rise / root
function rise(b){
    if($Vars.net.client() || WALK == null || b == null || !b.isValid()) return;
    let x = b.x, y = b.y, rot = b.rotation, team = b.team, f = b.health / $Math.max(1, b.maxHealth), pilot = $Vars.player != null && $Vars.player.unit() != null && $Vars.player.unit() == b.unit;   // (TurretBuild.unit is a field: it hides unit() in Rhino)
    b.tile.removeNet();
    let u = WALK.create(team); u.set(x, y); u.rotation = rot; u.add(); u.health = u.maxHealth * $Math.max(0.05, f);
    STATS.rise++;
    $Fx.bigShockwave.at(x, y); $Fx.titanExplosionLarge.at(x, y, 0, RED); Effect.shake(10, 40, x, y);
    $t2(x, y);
    if(pilot) $Vars.player.unit(u);
    return u;
}
function tileFor(u){ return $Vars.world.tile(World.toTile(u.x - ESC.offset), World.toTile(u.y - ESC.offset)); }
function root(u){
    if($Vars.net.client() || u == null || u.dead || u.type != WALK) return false;
    let t = tileFor(u);
    if(t == null || !Build.validPlaceIgnoreUnits(ESC, u.team, t.x, t.y, 0, false, true)){ STATS.rootFail++; return false; }
    let f = u.health / $Math.max(1, u.maxHealth), rot = u.rotation, team = u.team, pilot = $Vars.player != null && $Vars.player.unit() == u;
    u.remove();
    t.setNet(ESC, team, 0);
    let b = t.build;
    if(b != null){ b.health = b.maxHealth * $Math.max(0.05, f); b.rotation = rot; if(pilot) $t3(b); }
    STATS.root++;
    $Fx.bigShockwave.at(t.worldx() + ESC.offset, t.worldy() + ESC.offset); Effect.shake(12, 40, u.x, u.y);
    $t4(u);
    return true;
}
function rootAI(){
    let wait = 0;
    return extend(AIController, {
        updateMovement(){
            if((wait -= Time.delta) > 0) return; wait = 30;
            let u = this.unit;
            if(!root(u)) $Fx.unitCapKill.at(u.x, u.y);
        }
    });
}

// the Root button while you pilot the Walker
Events.on($EventType.ClientLoadEvent, () => {
    $t5();
});
Events.on($EventType.WorldLoadEvent, () => { E = {}; });

module.exports = {block: ESC, rise: rise, root: root, stats: () => STATS, bullets: () => B};
function $t1(v, b){ try{ $b1(v, b); }catch(e){ $Log.err("[Synapse] eschaton rise: " + e); } }
function $b1(v, b){ if(v == 1) rise(b); }
function $t2(x, y){ try{ $b2(x, y); }catch(e){} }
function $b2(x, y){ kit.big("spar-roar", 3000).at(x, y, 0.5, 1.4); }
function $t3(b){ try{ $b3(b); }catch(e){} }
function $b3(b){ b.unit.tile(b); $Vars.player.unit(b.unit); }
function $t4(u){ try{ $b4(u); }catch(e){} }
function $b4(u){ kit.big("spar-slam", 3000).at(u.x, u.y, 0.5, 1.4); }
function $t5(){ try{ $b5(); }catch(e){ $Log.err("[Synapse] eschaton button: " + e); } }
function $b5(){
        $Vars.ui.hudGroup.fill(cons($f10));
    }
function $c6(self){ return () => self.configure(new java.lang.Integer(1)); }
function $f7(w){ let n = String(w.name).replace("synapse-eschaton-", ""); if(B[n] == null) B[n] = strong(w.bullet); }
function $c8(wild){ return u => { if(String(u.name).indexOf("synapse-wild-") == 0) wild[u.id] = true; }; }
function $c9(wild){ return (u, x, y) => $Mathf.dst2(u.x, u.y, x, y) + (wild[u.type.id] ? 1e10 : 0); }
function $f10(t){
            t.bottom().right();
            t.button("Root", Icon.download, Styles.cleart, run($f11)).size(150, 56).padBottom(324).padRight(8);
            t.visibility = boolp($f12);
        }
function $f11(){ let u = $Vars.player.unit(); if(!root(u) && !$Vars.headless) $Vars.ui.hudfrag.showToast("No room to root the Eschaton here"); }
function $f12(){ let u = $Vars.player.unit(); return WALK != null && u != null && !u.dead && u.type == WALK; }
})();
