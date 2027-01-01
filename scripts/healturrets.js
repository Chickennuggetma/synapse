// v23.1 (user): turrets that mend the team's own blocks, in place of the Renewal Projector, Rebirth Spire and Sanctum Spire.
//  Renewal Beam (4x4)    a steady beam; it swings round almost at once and locks onto the worst damaged block
//  Rebirth Cannon (5x5)  the same beam, and orbs that land on other damaged blocks and split into six that seek more
//  Sanctum Star (5x5)    a star that flies to where most damage is, mends along its way, then bursts and builds destroyed blocks again
// The block names are the old ones, so projectors in old saves become these turrets. Longer reach, less healing than before.
// The blocks are made here, before the json is parsed; content/blocks/<name>.hjson (no "type") holds cost, power and texts.
const $Color = Color, $Vars = Vars, $Effect = Effect, $Draw = Draw, $Lines = Lines, $Angles = Angles, $Math = Math, $Fx = Fx, $Sounds = Sounds, $Fill = Fill, $Mathf = Mathf, $Layer = Layer, $Time = Time;
(function(){
const HEAL = $Color.valueOf("84f491"), PALE = $Color.valueOf("e4ffd6"), DEEP = $Color.valueOf("3fae6a");
const DATA = {"renewal-projector": {range: 360, beam: 8, tip: 15}, "rebirth-spire": {range: 560, beam: 8, tip: 19, orb: 75}, "sanctum-spire": {range: 2000, star: 480, tip: 0}};
const STAR = {speed: 7, aura: 208, pulse: 20, pulsePct: 1, stay: 200, burst: 8, build: 12};
let stars = [], v = new Vec2();
const damaged = team => $Vars.indexer.getDamaged(team);
const ok = (b, team) => b != null && b.isValid() && b.team == team && b.damaged() && !(b instanceof ConstructBlock.ConstructBuild);
/** the block that needs it most within range: little health left first, then near ones */
function worst(o, range, not, far){
    let best = null, bs = 9; damaged(o.team).each(cons(b => { if(b == o || b == not || !ok(b, o.team)) return; let d = b.dst(o); if(d - b.block.size * 4 > range || (far && not != null && b.dst(not) < 40)) return; let s = b.healthf() + d / range * 0.35; if(s < bs){ bs = s; best = b; } }));
    return best;
}
function mend(b, pct){ if($Vars.net.client()) return; b.heal(b.maxHealth * pct / 100); b.recentlyHealed(); }

// ---------------------------------------------------------------- the orbs
const popFx = new $Effect(26, cons(e => { $Draw.color(HEAL); $Lines.stroke(2.4 * e.fout()); $Lines.circle(e.x, e.y, 3 + e.finpow() * 16); $Draw.color(PALE); $Angles.randLenVectors(e.id, 6, 3 + 16 * e.finpow(), new Floatc2({get: $c3(e)})); $Draw.reset(); }));
function orb(pct, r, speed, life){
    let b = new BasicBulletType(speed, 0); b.sprite = "circle-bullet"; b.width = b.height = r * 2; b.shrinkY = 0; b.shrinkX = 0; b.lifetime = life; b.backColor = HEAL; b.frontColor = $Color.white; b.trailColor = HEAL; b.trailLength = $Math.round(r * 1.8); b.trailWidth = r * 0.45;
    b.healPercent = pct; b.collidesTeam = true; b.collidesAir = false; b.collidesGround = true; b.hittable = false; b.reflectable = false; b.absorbable = false; b.hitEffect = popFx; b.despawnEffect = popFx; b.healEffect = $Fx.healBlockFull; b.healColor = HEAL; b.lightColor = HEAL; b.lightOpacity = 0.5; b.hitSound = $Sounds.none; b.despawnSound = $Sounds.none; return b;
}
const SMALL = orb(3, 4.5, 3.4, 46); SMALL.homingPower = 0.16; SMALL.homingRange = 130; SMALL.homingDelay = 6;
const BIG = orb(6, 9, 6.5, 90); BIG.fragBullet = SMALL; BIG.fragBullets = 6; BIG.fragSpread = 60; BIG.fragRandomSpread = 14; BIG.fragVelocityMin = 0.75; BIG.fragLifeMin = 0.8; BIG.hitSound = $Sounds.healWave; BIG.despawnSound = $Sounds.healWave; BIG.hitSoundVolume = 0.35;

// ---------------------------------------------------------------- the star
const burstFx = new $Effect(70, 700, cons(e => {
    let r = STAR.aura * e.finpow(); $Draw.color(PALE, HEAL, e.fin()); $Lines.stroke(7 * e.fout()); $Lines.circle(e.x, e.y, r); $Lines.stroke(2.5 * e.fout()); $Lines.circle(e.x, e.y, r * 0.8);
    for(let i = 0; i < 12; i++){ let a = i * 30 + e.fin() * 40; Drawf.tri(e.x + $Angles.trnsx(a, r * 0.86), e.y + $Angles.trnsy(a, r * 0.86), 9 * e.fout(), 30 * e.fout(), a); Drawf.tri(e.x + $Angles.trnsx(a, r * 0.86), e.y + $Angles.trnsy(a, r * 0.86), 9 * e.fout(), 14 * e.fout(), a + 180); }
    $Draw.alpha(0.18 * e.fout()); $Fill.circle(e.x, e.y, r); $Draw.reset(); Drawf.light(e.x, e.y, r * 1.4, HEAL, 0.8 * e.fout()); }));
const lost = (team, x, y, r) => { let n = 0; try{ team.data().plans.each(cons(p => { if($Mathf.within(p.x * 8, p.y * 8, x, y, r)) n++; })); }catch(e){} return n; };
/** where a star does most good: a few badly hurt blocks are looked at, and what lies round each is added up */
function place(o, range){
    let c = [], all = []; damaged(o.team).each(cons($c4(o, range, all))); let n = all.length;
    for(let i = 0; i < 24 && i < n; i++) c.push(all[n <= 24 ? i : $Math.floor((i + $Math.random()) * n / 24)]);
    let best = null, bs = 0; c.forEach(b => { let s = 0, step = $Math.max(1, $Math.floor(n / 300)); for(let i = 0; i < n; i += step) if(all[i].within(b, STAR.aura)) s += (1.1 - all[i].healthf()) * step; if(s > bs){ bs = s; best = [b.x, b.y]; } });
    if(best == null) try{ o.team.data().plans.each(cons(p => { if(best == null && $Mathf.within(p.x * 8, p.y * 8, o.x, o.y, range) && payable(o.team, p)) best = [p.x * 8, p.y * 8]; })); }catch(e){}
    return best;
}
function payable(team, p){ let b = p.block, c = team.core(); return b != null && c != null && b.isVisible() && b.unlockedNowHost() && !$Vars.state.rules.isBanned(b) && ($Vars.state.rules.infiniteResources || c.items.has(b.requirements, $Vars.state.rules.buildCostMultiplier)) && Build.validPlace(b, team, p.x, p.y, p.rotation); }
function rebuild(team, x, y){
    if($Vars.net.client()) return; let got = [], q = team.data().plans; q.each(cons($c5(got, x, y)));
    got.forEach($c6(team, q));
}
function near(s){ let l = []; damaged(s.team).each(cons($c7(l, s))); return l; }
Events.on(EventType.WorldLoadEvent, () => { stars = []; });
let bad = false;
Events.run(Trigger.update, () => { if(stars.length == 0 || !$Vars.state.isPlaying()) return; $t2(); });
Events.run(Trigger.draw, () => { if(stars.length == 0 || $Vars.headless) return; let c = Core.camera; $Draw.z($Layer.flyingUnit + 1); stars.forEach($c8(c)); $Draw.reset(); });

// ---------------------------------------------------------------- the blocks
function ray(x, y, tx, ty, s, big){      // the beam: a wide glow, the green core with two strands winding round it, a white heart
    let L = $Mathf.dst(x, y, tx, ty), a = $Angles.angle(x, y, tx, ty), w = big * s * (1 + $Mathf.absin($Time.time, 3, 0.09)); if(L < 1) return;
    $Draw.color(HEAL, 0.25); $Lines.stroke(w * 3.2); $Lines.line(x, y, tx, ty); $Draw.color(HEAL); $Lines.stroke(w * 1.5); $Lines.line(x, y, tx, ty, false);
    let n = $Math.min(60, $Math.max(4, $Math.floor(L / 9))), nx = -$Mathf.sinDeg(a), ny = $Mathf.cosDeg(a);
    for(let k = 0; k < 2; k++){ let px = x, py = y; $Lines.stroke(1.3 * s); $Draw.color(k == 0 ? PALE : DEEP); for(let i = 1; i <= n; i++){ let f = i / n, o = $Math.sin(f * L / 13 - $Time.time / 4 + k * $Math.PI) * w * 1.5 * $Math.min(1, $Math.min(f, 1 - f) * 8), qx = x + (tx - x) * f + nx * o, qy = y + (ty - y) * f + ny * o; $Lines.line(px, py, qx, qy, false); px = qx; py = qy; } }
    $Draw.color($Color.white); $Lines.stroke(w * 0.7); $Lines.line(x, y, tx, ty); $Draw.color(HEAL); $Fill.circle(x, y, w * 1.5); $Fill.circle(tx, ty, w * 1.9); $Draw.color($Color.white); $Fill.circle(x, y, w * 0.8); $Fill.circle(tx, ty, w);
    $Draw.color(); Drawf.light(x, y, tx, ty, w * 14, HEAL, 0.6);
}
const list = {}, FLAGS = java.lang.reflect.Array.newInstance(BlockFlag, 1); FLAGS[0] = BlockFlag.repair;
for(let n in DATA) (function(n, D){
    let head = null, blk = extend(Block, n, {
        load(){ this.super$load(); head = Core.atlas.find(this.name + "-head"); },
        setStats(){ this.super$setStats(); this.stats.add(Stat.range, D.range / 8, StatUnit.blocks); if(D.beam) this.stats.add(Stat.repairSpeed, "beam: " + D.beam + "% a second"); if(D.orb) this.stats.add(Stat.ammo, "healing orbs: 6% and six of 3%, every " + (D.orb / 60) + " s"); if(D.star) this.stats.add(Stat.ammo, "a healing star every " + (D.star / 60) + " s"); },
        drawPlace(x, y, r, valid){ this.super$drawPlace(x, y, r, valid); Drawf.dashCircle(x * 8 + this.offset, y * 8 + this.offset, D.range, HEAL); if(D.range < 600) $Vars.indexer.eachBlock($Vars.player.team(), x * 8 + this.offset, y * 8 + this.offset, D.range, boolf($f9), cons($f10)); }
    });
    blk.update = true; blk.solid = true; blk.sync = true; blk.outlineIcon = false; blk.canOverdrive = true; blk.priority = TargetPriority.base; blk.flags = EnumSet.of(FLAGS); blk.suppressable = true; blk.buildVisibility = BuildVisibility.shown; blk.category = Category.effect; blk.group = BlockGroup.projectors; blk.emitLight = true; blk.lightRadius = 60;
    blk.buildType = prov(() => { let S = {rot: 90, tar: null, scan: $Math.random() * 12, on: 0, orb: 0, star: D.star ? D.star * 0.4 : 0, kick: 0, use: 0, lx: 0, ly: 0, k: 1}; return extend(Building, {
        hx(){ return this.x + $Angles.trnsx(S.rot, D.tip - S.kick); }, hy(){ return this.y + $Angles.trnsy(S.rot, D.tip - S.kick); },
        updateTile(){
            let e = this.isHealSuppressed() ? 0 : this.efficiency, d = this.edelta(), boost = this.optionalEfficiency > 0; S.k = boost ? 1.5 : 1; S.kick = $Mathf.lerpDelta(S.kick, 0, 0.1); let busy = false;
            if((S.scan -= $Time.delta) <= 0){ S.scan = 12; if(D.beam && (!ok(S.tar, this.team) || !S.tar.within(this, D.range + S.tar.block.size * 4))) S.tar = worst(this, D.range, null, false); }
            if(D.beam){
                let t = S.tar, live = ok(t, this.team) && e > 0; if(live){ busy = true; let a = this.angleTo(t); S.rot = $Angles.moveToward(S.rot, a, 24 * $Time.delta * $Math.min(1, e)); live = $Angles.within(S.rot, a, 6); S.lx = t.x; S.ly = t.y; }
                S.on = $Mathf.lerpDelta(S.on, live ? $Math.min(1, e) : 0, live ? 0.2 : 0.12);
                if(live){ mend(t, D.beam / 60 * d * S.k); let px = t.proximity; for(let i = 0; i < px.size; i++){ let q = px.get(i); if(q != this && ok(q, this.team)) mend(q, D.beam / 180 * d * S.k); } if($Mathf.chanceDelta(0.12)) $Fx.healBlockFull.at(t.x, t.y, t.block.size, HEAL, t.block); }
                if(S.on > 0.05 && !$Vars.headless) $Vars.control.sound.loop($Sounds.beamHeal, this, 0.3 * S.on);
            }
            if(D.orb && e > 0 && (S.orb += d) >= D.orb){ let t = worst(this, D.range, S.tar, true) || S.tar; if(ok(t, this.team)){ S.orb = 0; busy = true; S.kick = 4;
                let side = (S.flip = !S.flip) ? 1 : -1, x = this.x + $Angles.trnsx(S.rot, 6, 11 * side), y = this.y + $Angles.trnsy(S.rot, 6, 11 * side), L = $Mathf.dst(x, y, t.x, t.y); BIG.create(this, this.team, x, y, $Angles.angle(x, y, t.x, t.y), 1, $Math.max(0.05, L / (BIG.speed * BIG.lifetime))); popFx.at(x, y); $Sounds.shootMissilePlasmaShort.at(x, y, 1.3, 0.5); }else S.orb = D.orb; }
            if(D.star){ if(e > 0) S.star = $Math.min(D.star, S.star + d); S.rot += $Time.delta * (0.3 + 2.2 * S.star / D.star) * $Math.min(1, e);
                if(S.star >= D.star && S.scan > 11.5){ let p = place(this, D.range); if(p != null){ S.star = 0; busy = true; stars.push({x: this.x, y: this.y, tx: p[0], ty: p[1], team: this.team, t: 0, p: 0, l: [], id: this.id % 9, k: S.k}); burstSmall.at(this.x, this.y); $Sounds.healWave.at(this.x, this.y, 1.3, 0.8); if(boost) this.consume(); } } }
            else if(busy && boost && (S.use += d) > 240){ S.use = 0; this.consume(); }
        },
        shouldConsume(){ return D.star ? S.star < D.star : S.tar != null || (this.id + $Math.floor($Time.time)) % 60 == 0; },
        draw(){
            $Draw.rect(this.block.region, this.x, this.y); $Draw.z($Layer.turret); let k = S.kick; Drawf.shadow(head, this.x - 2, this.y - 2, S.rot - 90); $Draw.rect(head, this.x - $Angles.trnsx(S.rot, k), this.y - $Angles.trnsy(S.rot, k), S.rot - 90);
            if(D.beam && S.on > 0.03){ $Draw.z($Layer.flyingUnit + 0.5); ray(this.hx(), this.hy(), S.lx, S.ly, S.on, D.orb ? 3.4 : 2.7); }
            if(D.star){ let f = S.star / D.star; $Draw.z($Layer.turret + 0.1); $Draw.color(HEAL); let r = 5 + 6 * f; for(let i = 0; i < 4; i++) Drawf.tri(this.x, this.y, r * 0.8, r * 2 * f, -S.rot * 1.5 + i * 90); $Fill.circle(this.x, this.y, r * f); $Draw.color($Color.white); $Fill.circle(this.x, this.y, r * 0.55 * f); }
            $Draw.reset();
        },
        drawLight(){ Drawf.light(this.x, this.y, 60 + 60 * S.on, HEAL, 0.5); },
        drawSelect(){ Drawf.dashCircle(this.x, this.y, D.range, HEAL); },
        write(w){ this.super$write(w); w.f(0); w.f(0); },            // the same two numbers a projector saved, so old saves fit
        read(r, revision){ this.super$read(r, revision); r.f(); r.f(); },
        state(){ return S; }
    }); });
    list[n] = blk;
})(n, DATA[n]);
const burstSmall = new $Effect(40, 200, cons(e => { $Draw.color(PALE, HEAL, e.fin()); $Lines.stroke(4 * e.fout()); $Lines.circle(e.x, e.y, 8 + 46 * e.finpow()); for(let i = 0; i < 8; i++) Drawf.tri(e.x + $Angles.trnsx(i * 45, 10), e.y + $Angles.trnsy(i * 45, 10), 6 * e.fout(), 44 * e.finpow() * e.fout() + 6, i * 45); $Draw.reset(); }));
module.exports = {blocks: list, DATA: DATA, stars: () => stars, BIG: BIG};
function $t1(t, p){ try{ $b1(t, p); }catch(e){} }
function $b1(t, p){ t.build.configureAny(p.config); }
function $t2(){ try{ $b2(); }catch(e){ stars = []; if(!bad){ bad = true; Log.err("[Synapse] healing star: " + e); } } }
function $b2(){
    let d = $Time.delta; stars = stars.filter($c11(d)); }
function $c3(e){ return (x, y) => $Fill.circle(e.x + x, e.y + y, 1.9 * e.fout()); }
function $c4(o, range, all){ return b => { if(ok(b, o.team) && b.within(o, range)) all.push(b); }; }
function $c5(got, x, y){ return p => { if(got.length < STAR.build && $Mathf.within(p.x * 8, p.y * 8, x, y, STAR.aura)) got.push(p); }; }
function $c6(team, q){ return p => { if(!payable(team, p)) return; let c = team.core(), r = $Vars.state.rules; if(!r.infiniteResources) c.items.remove(ItemStack.mult(p.block.requirements, r.buildCostMultiplier)); q.remove(p);
        let t = $Vars.world.tile(p.x, p.y); t.setNet(p.block, team, p.rotation); if(t.build == null) return; t.build.health = t.build.maxHealth * 0.4; if(p.config != null) $t1(t, p); t.build.updateProximity(); $Vars.indexer.notifyHealthChanged(t.build); $Fx.placeBlock.at(t.build.x, t.build.y, p.block.size); $Fx.healBlockFull.at(t.build.x, t.build.y, p.block.size, HEAL, p.block); }; }
function $c7(l, s){ return b => { if(l.length < 400 && ok(b, s.team) && $Mathf.within(b.x, b.y, s.x, s.y, STAR.aura)) l.push(b); }; }
function $c8(c){ return s => {
    if($Math.abs(s.x - c.position.x) > c.width / 2 + STAR.aura || $Math.abs(s.y - c.position.y) > c.height / 2 + STAR.aura) return;
    let g = $Mathf.clamp(s.t / 30), a = $Time.time * 1.6 + s.id * 40, w = 1 + $Mathf.absin($Time.time, 6, 0.08), end = s.there ? $Mathf.clamp((s.t2 - STAR.stay + 30) / 30) : 0, r = 15 * g * w * (1 + end * 0.8);
    for(let i = 0; i < s.l.length && i < 60; i++){ let b = s.l[i]; if(!b.isValid()) continue; let f = 0.35 + 0.3 * $Math.sin($Time.time / 7 + i); $Draw.color(HEAL, f * g); $Lines.stroke(1.7); $Lines.line(s.x, s.y, b.x, b.y); $Draw.color(PALE, f * g); $Fill.circle(b.x, b.y, 2.2 + f * 2); let q = ($Time.time / 40 + i * 0.37) % 1; $Fill.circle(s.x + (b.x - s.x) * q, s.y + (b.y - s.y) * q, 1.8); }
    $Draw.color(HEAL, 0.22 * g); $Fill.circle(s.x, s.y, r * 2.3); $Draw.color(HEAL); for(let i = 0; i < 4; i++){ Drawf.tri(s.x, s.y, r * 0.9, r * 3, a + i * 90); Drawf.tri(s.x, s.y, r * 0.7, r * 2, -a * 1.4 + 45 + i * 90); }
    $Lines.stroke(2 * g); $Lines.arc(s.x, s.y, r * 2.4, 0.3, a * 2); $Lines.arc(s.x, s.y, r * 2.4, 0.3, a * 2 + 180); $Fill.circle(s.x, s.y, r); $Draw.color($Color.white); $Fill.circle(s.x, s.y, r * 0.62); $Draw.color(); Drawf.light(s.x, s.y, STAR.aura * 0.8, HEAL, 0.5 * g); }; }
function $f9(b){ return (b.damaged()); }
function $f10(b){ return (Drawf.selected(b, HEAL)); }
function $c11(d){ return s => {
        s.t += d; let left = $Mathf.dst(s.x, s.y, s.tx, s.ty);
        if(!s.there){ let sp = STAR.speed * $Mathf.clamp(s.t / 40, 0.15, 1) * $Mathf.clamp(left / 90, 0.25, 1) * d; if(left <= sp + 1){ s.there = true; s.t2 = 0; }else{ s.x += (s.tx - s.x) / left * sp; s.y += (s.ty - s.y) / left * sp; } }
        else if((s.t2 += d) > STAR.stay){ near(s).forEach($c12(s)); rebuild(s.team, s.x, s.y); burstFx.at(s.x, s.y); $Sounds.healWave.at(s.x, s.y, 0.7, 0.9); return false; }
        if((s.p -= d) <= 0){ s.p = STAR.pulse; s.l = near(s); s.l.forEach($c13(s)); }
        return true; }; }
function $c12(s){ return b => mend(b, STAR.burst * s.k); }
function $c13(s){ return b => mend(b, STAR.pulsePct * s.k); }
})();
