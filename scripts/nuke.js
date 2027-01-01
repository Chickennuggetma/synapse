// v16.1: Nuclear Shock Mine, the shock mine's big size: the first enemy on it sets off a reactor explosion. Hidden from the other side.
const $Vars = Vars, $Math = Math, $Time = Time, $Units = Units, $Sounds = Sounds, $Effect = Effect, $Damage = Damage, $Mathf = Mathf, $Angles = Angles;
(function(){
const R = 19 * 8, DMG = 5200; let blk = extend(ShockMine, "nuclear-shock-mine", {}), count = 0;
blk.update = true; blk.hasShadow = false; blk.tendrils = 24; blk.damage = 60; blk.length = 22; blk.lightningColor = Color.valueOf("9ff5a6"); blk.teamAlpha = 0.6; blk.targetable = false; blk.underBullets = true;
const mine = b => $Vars.headless || b.team == $Vars.player.team() || $Vars.state.rules.editor || $Vars.player.team() == Team.derelict;
blk.buildType = prov(() => { let t = $Math.random() * 6, gone = false; return extend(ShockMine.ShockMineBuild, blk, {
    updateTile(){ if((t += $Time.delta) < 6) return; t = 0; let self = this, hit = false; $Units.nearbyEnemies(this.team, this.x - 60, this.y - 60, 120, 120, cons(u => { if(!hit && !u.isFlying() && u.within(self, 12 + u.hitSize * 0.45)) hit = true; })); if(hit) this.nuke(); },
    unitOn(u){ if(u.team != this.team) this.nuke(); },
    triggered(){ this.nuke(); },
    nuke(){
        if(gone || $Vars.net.client()) return; gone = true; count++; let x = this.x, y = this.y, tm = this.team; this.super$triggered(); this.tile.setNet(Blocks.air);
        Fx.reactorExplosion.at(x, y); Fx.impactReactorExplosion.at(x, y, 0, Color.valueOf("9ff5a6")); $Sounds.explosionReactor.at(x, y, 1, 1.2); $Effect.shake(28, 60, x, y);
        $Damage.damage(tm, x, y, R, DMG, true); $Damage.damage(tm, x, y, R * 0.5, DMG, true);
        for(let i = 0; i < 26; i++) $Time.run($Mathf.random(40), $c1(x, y));
    },
    draw(){ if(mine(this)) this.super$draw(); }, drawSelect(){ if(mine(this)) Drawf.dashCircle(this.x, this.y, R, this.team.color); }, displayable(){ return mine(this); }, drawStatus(){}
}); });
Events.on(EventType.ContentInitEvent, () => { blk.stats.add(Stat.damage, "~" + (DMG * 2) + " in " + R / 8 + " blocks"); });

// ---------------------------------------------------------------- v17.0: the 12x12 size. No nuclear light show: one enormous blast behind the travelling shockwave
const XR = 62 * 8, SHARE = 0.93, MAX = 3000000, HIT = 90000; let ext = extend(ShockMine, "extinction-mine", {}), xc = 0;
ext.update = true; ext.hasShadow = false; ext.tendrils = 0; ext.damage = 0; ext.teamAlpha = 0.6; ext.targetable = false; ext.underBullets = true; ext.destroySound = $Sounds.none;
ext.buildType = prov(() => { let t = $Math.random() * 10, gone = false; return extend(ShockMine.ShockMineBuild, ext, {
    updateTile(){ if((t += $Time.delta) < 10) return; t = 0; let self = this, hit = false; $Units.nearbyEnemies(this.team, this.x - 110, this.y - 110, 220, 220, cons(u => { if(!hit && !u.isFlying() && u.type.hitSize >= 8 && u.within(self, 44 + u.hitSize * 0.4)) hit = true; })); if(hit) this.blow(); },
    unitOn(u){ if(u.team != this.team && u.type.hitSize >= 8) this.blow(); }, triggered(){},
    blow(){
        if(gone || $Vars.net.client()) return; gone = true; xc++; let x = this.x, y = this.y, tm = this.team, D = require("deaths"), done = {}; this.tile.setNet(Blocks.air);
        D.wave(x, y, XR * 2.2, 30); $Time.run(9, $c2(D, x, y)); D.flash.at(x, y, 170); D.ball.at(x, y, 150); for(let i = 0; i < 9; i++) $Time.run(4 + i * 5, $c3(i, D, x, y));
        $Sounds.explosionReactor.at(x, y, 0.42, 1.6); $Sounds.unitExplode3.at(x, y, 0.3, 1.2); $Effect.shake(50, 110, x, y); for(let i = 0; i < 12; i++) $Effect.scorch(x + $Mathf.range(70), y + $Mathf.range(70), 9);
        for(let k = 1; k <= 8; k++) $Time.run(k * 3, $c4(k, tm, x, y, done));
        $Damage.damage(tm, x, y, XR * 0.7, HIT, true, false, true);
    },
    draw(){ if(mine(this)) this.super$draw(); }, drawSelect(){ if(mine(this)) Drawf.dashCircle(this.x, this.y, XR, this.team.color); }, displayable(){ return mine(this); }, drawStatus(){}
}); });
Events.on(EventType.ContentInitEvent, () => { ext.stats.add(Stat.damage, "93% of a unit's health, up to 3,000,000, within " + $Math.round(XR * 0.35 / 8) + " blocks; less further out, up to " + XR / 8 + " blocks"); });
module.exports = {block: blk, count: () => count, big: ext, bigCount: () => xc};
function $c1(x, y){ return () => { let a = $Mathf.random(360), d = $Mathf.random(R * 0.8); Fires.create($Vars.world.tileWorld(x + $Angles.trnsx(a, d), y + $Angles.trnsy(a, d))); }; }
function $c2(D, x, y){ return () => D.wave(x, y, XR * 1.5, 16); }
function $c3(i, D, x, y){ return () => { let a = i * 40, d = 90 + i * 14; D.ball.at(x + $Angles.trnsx(a, d), y + $Angles.trnsy(a, d), 80); }; }
function $c4(k, tm, x, y, done){ return () => {          // the damage travels with the wave
            let r = XR * k / 8; $Units.nearbyEnemies(tm, x - r, y - r, r * 2, r * 2, cons($c5(x, y, done, r))); }; }
function $c5(x, y, done, r){ return u => { let d = $Math.max(0, u.dst(x, y) - u.hitSize / 2); if(done[u.id] || d > r) return; done[u.id] = 1; let f = d < XR * 0.35 ? 1 : 1 - 0.75 * (d - XR * 0.35) / (XR * 0.65); u.damagePierce($Math.max(HIT * 0.1, $Math.min(MAX, $Math.max(u.maxHealth * SHARE, $Math.min(HIT, u.maxHealth * 3)))) * f); u.impulse(Tmp.v1.set(u.x - x, u.y - y).setLength(u.mass() * 7 * f)); }; }
})();
