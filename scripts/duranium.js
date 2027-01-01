// v15.00: Duranium and Quadanium (items from the Genesis Centrifuge; art and content: tools/fortkit.py, gen_v202.py).
//  * AMMO: Duranium = extremely hard-hitting kinetic rounds - Spectre (piercing slugs), Fuse (long shrapnel) and
//    Foreshadow (a rail that keeps its full damage through everything). Quadanium = fractal rounds that split in four -
//    Ripple (shells -> 4 shards -> 4 splinters each) and Cyclone (flak -> 4 shards).
//  * ISOTOPE CENTRIFUGES (Isotope, Industrial, Titanic, Genesis) no longer roll their results at random: they go through
//    them in a fixed order from the most valuable down and start again, each item as often as its share of the results.
//  * QUADANIUM WALLS slowly regrow (1% of their health a second) when nothing has hit them for 5 seconds.
const $Color = Color, $Fx = Fx, $Vars = Vars, $Blocks = Blocks, $Log = Log;
(function(){
const DUR = $Color.valueOf("9ff3ff"), DUR2 = $Color.valueOf("4fb3cf"), Q = $Color.valueOf("f2c2ff"), Q2 = $Color.valueOf("9a5cd6");

// ---------------------------------------------------------------------------------------------- ammo (made at load)
function shard(dmg, splash, r, frag){
    let b = new BasicBulletType(3.4, dmg);
    b.lifetime = 16; b.width = 7; b.height = 9; b.frontColor = $Color.valueOf("f8e6ff"); b.backColor = Q2;
    b.splashDamage = splash; b.splashDamageRadius = r; b.hitEffect = $Fx.hitBulletColor; b.despawnEffect = $Fx.hitBulletColor; b.hitColor = Q;
    b.collidesAir = false;
    if(frag != null){ b.fragBullets = 4; b.fragBullet = frag; b.fragRandomSpread = 0; b.fragSpread = 90; b.fragVelocityMin = 0.9; }
    return b;
}
const slug = new BasicBulletType(9, 340);
slug.width = 14; slug.height = 22; slug.pierce = true; slug.pierceCap = 5; slug.pierceBuilding = true; slug.knockback = 3;
slug.frontColor = $Color.valueOf("e8fdff"); slug.backColor = DUR2; slug.trailColor = DUR; slug.trailLength = 8; slug.trailWidth = 3;
slug.hitColor = DUR; slug.hitEffect = $Fx.hitBulletColor; slug.despawnEffect = $Fx.hitBulletColor; slug.ammoMultiplier = 2;
slug.buildingDamageMultiplier = 1.4; slug.hitShake = 1.5; slug.lifetime = 25; slug.shootEffect = $Fx.shootBig; slug.smokeEffect = $Fx.shootBigSmoke;

const shrap = new ShrapnelBulletType();
shrap.length = 110; shrap.damage = 260; shrap.ammoMultiplier = 3; shrap.width = 24; shrap.serrations = 9;
shrap.fromColor = $Color.valueOf("e8fdff"); shrap.toColor = DUR2; shrap.shootEffect = $Fx.thoriumShoot; shrap.smokeEffect = $Fx.thoriumShoot;
shrap.knockback = 2;

const qshell = new ArtilleryBulletType(3, 20);
qshell.splashDamage = 140; qshell.splashDamageRadius = 30; qshell.knockback = 1; qshell.lifetime = 80; qshell.width = qshell.height = 13;
qshell.frontColor = $Color.valueOf("f8e6ff"); qshell.backColor = Q2; qshell.hitEffect = $Fx.massiveExplosion; qshell.ammoMultiplier = 2;
qshell.fragBullets = 4; qshell.fragBullet = shard(18, 46, 20, shard(6, 16, 12, null)); qshell.fragRandomSpread = 0; qshell.fragSpread = 90; qshell.fragVelocityMin = 0.9;
qshell.status = StatusEffects.blasted; qshell.trailColor = Q; qshell.trailMult = 0.8;

const qflak = new FlakBulletType(4.2, 12);
qflak.splashDamage = 70; qflak.splashDamageRadius = 28; qflak.explodeRange = 26; qflak.lifetime = 60; qflak.width = 8; qflak.height = 10;
qflak.frontColor = $Color.valueOf("f8e6ff"); qflak.backColor = Q2; qflak.hitEffect = $Fx.flakExplosion; qflak.ammoMultiplier = 3;
qflak.fragBullets = 4; qflak.fragBullet = shard(12, 22, 14, null); qflak.fragRandomSpread = 0; qflak.fragSpread = 90; qflak.collidesGround = true;

let RANK = ["titan-core", "quadanium", "duranium", "singularium", "identitum", "neutronium", "hemocrystal", "blastanium", "surge-alloy",
            "phase-fabric", "plastanium", "magmatite", "warscrap", "thorium", "titanium", "metaglass", "silicon", "graphite", "lead", "copper", "sand", "scrap"];
function rank(item){ let n = String(item.name).replace("synapse-", ""); let i = RANK.indexOf(n); return i >= 0 ? i : 100 - item.cost * 10; }
function gcd(a, b){ while(b){ let t = b; b = a % b; a = t; } return a; }
let ORDER = {}, warned = false;      // block name -> array of Items: one period of the fixed order

Events.on(EventType.ContentInitEvent, () => {
    try{
        let dur = $Vars.content.item("synapse-duranium"), quad = $Vars.content.item("synapse-quadanium");
        function give(turret, item, b){
            if(turret == null || item == null || b == null) return;
            turret.ammoTypes.put(item, b);
            $t1(turret, item);
        }
        // the Foreshadow's duranium rail: its surge rail, harder (full damage through everything it pierces)
        let surge = $Blocks.foreshadow.ammoTypes.get(Items.surgeAlloy), rail = null;
        if(surge != null){ rail = surge.copy(); rail.damage = 3400; rail.buildingDamageMultiplier = 0.35; rail.pierceDamageFactor = 0; rail.hitShake = 9; }
        give($Blocks.spectre, dur, slug); give($Blocks.fuse, dur, shrap); give($Blocks.foreshadow, dur, rail);
        give($Blocks.ripple, quad, qshell); give($Blocks.cyclone, quad, qflak);
        [$Blocks.spectre, $Blocks.fuse, $Blocks.foreshadow, $Blocks.ripple, $Blocks.cyclone].forEach($f5);
    }catch(e){ $Log.err("[Synapse] duranium ammo: " + e); }
    // centrifuges in a fixed order
    ["isotope-centrifuge", "industrial-isotope-centrifuge", "titanic-isotope-centrifuge", "genesis-centrifuge"].forEach($f6);
});

// ---------------------------------------------------------------------------------------------- quadanium walls regrow
let QW = new ObjectSet(), acc = 0;
Events.on(EventType.ContentInitEvent, () => {
    ["quadanium-wall", "quadanium-wall-large"].concat(["huge", "massive", "giant", "colossal", "mammoth", "gargantuan", "titanic"].map($f7)).forEach($f8);
    let cw = $Vars.content.block("synapse-conflux-wall"); if(cw != null) QW.add(cw);
});
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client() || QW.size == 0) return;
    if((acc += Time.delta) < 60) return; acc = 0;
    $t4();
});

module.exports = {order: () => ORDER, slug: slug, qshell: qshell, qflak: qflak, shrap: shrap};
function $t1(turret, item){ try{ $b1(turret, item); }catch(e){} }
function $b1(turret, item){ if(turret.itemFilter != null && item.id < turret.itemFilter.length) turret.itemFilter[item.id] = true; }
function $t2(t){ try{ $b2(t); }catch(e){} }
function $b2(t){ t.limitRange(); }
function $t3(n){ try{ return $b3(n); }catch(e){ $Log.err("[Synapse] centrifuge order " + n + ": " + e); } }
function $b3(n){
            let blk = $Vars.content.block("synapse-" + n); if(blk == null) return;
            let res = blk.results, list = [];
            for(let i = 0; i < res.length; i++) list.push({item: res[i].item, q: res[i].amount});
            let g = 0; list.forEach(o => g = gcd(g, o.q)); list.forEach(o => o.q = o.q / Math.max(1, g));
            list.sort($f9);
            let seq = [], left = list.map($f10), more = true;
            while(more){ more = false; for(let i = 0; i < list.length; i++) if(left[i] > 0){ seq.push(list[i].item); left[i]--; more = true; } }
            ORDER[n] = seq;
            let td = 0;
            try{ let c = blk.getClass(); while(c != null && String(c.getName()) != "mindustry.world.Block") c = c.getSuperclass(); let f = c.getDeclaredField("timerDump"); f.setAccessible(true); td = f.getInt(blk); }catch(e){}
            const stepSep = self => {
                self.totalProgress += self.warmup * self.delta();
                if(self.efficiency > 0){ self.progress += self.getProgressIncrease(blk.craftTime); self.warmup = Mathf.lerpDelta(self.warmup, 1, 0.02); }
                else self.warmup = Mathf.lerpDelta(self.warmup, 0, 0.02);
                if(self.progress >= 1){
                    self.progress %= 1;
                    let k = ((self.seed % seq.length) + seq.length) % seq.length, item = seq[k];
                    self.seed = (k + 1) % seq.length;
                    self.consume();
                    if(item != null && self.items.get(item) < blk.itemCapacity) self.offload(item);
                }
                let ts = typeof self.timeScale == "function" ? self.timeScale() : self.timeScale;     // (fields shadow these methods in Rhino)
                if(self.timer.get(td, blk.dumpTime / Math.max(0.0001, ts))) self.dump();
            };
            blk.buildType = prov($c11(blk, stepSep, n));
        }
function $t4(){ try{ $b4(); }catch(e){ $Log.err("[Synapse] quadanium walls: " + e); } }
function $b4(){
        Groups.build.each($f12);
    }
function $f5(t){ $t2(t); }
function $f6(n){
        return $t3(n);
    }
function $f7(a){ return (a + "-quadanium-wall"); }
function $f8(n){ let b = $Vars.content.block("synapse-" + n); if(b != null) QW.add(b); }
function $f9(a, b){ return (rank(a.item) - rank(b.item)); }
function $f10(o){ return (o.q); }
function $c11(blk, stepSep, n){ return () => extend(Separator.SeparatorBuild, blk, {
                acceptItem(s, i){ return i.name == "synapse-omnimetal" ? this.items.get(i) < 4 : this.super$acceptItem(s, i); },      // v15.10 (omni.js)
                updateTile(){ try{ stepSep(this); }catch(err){ if(!warned){ warned = true; $Log.err("[Synapse] centrifuge " + n + ": " + err); } this.super$updateTile(); } }
            }); }
function $f12(b){
            if(!QW.contains(b.block) || !b.damaged()) return;
            let hit = false; try{ hit = b.wasRecentlyDamaged(); }catch(e){}
            if(!hit) b.heal(b.maxHealth * 0.01);
        }
})();
