// v19.4 (wish: the guns' and missiles' sounds "are really loud compared to everything else ... way quieter ... allowed to get a little louder on the larger units"): every weapon sound of the
// mod is held under a ceiling that rises gently with the size of whoever fires it. loud-data.js holds how loud each file really is (tools/uloud.py), so a file that was recorded loud is
// turned down further than one that was recorded softly. Runs once, after all scripts have made their guns.
const $Math = Math, $Sounds = Sounds, $Vars = Vars;
(function(){
const DATA = require("loud-data"), db = v => 20 * $Math.log($Math.max(v, 0.001)) / $Math.LN10, cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), TP = Packages.mindustry.world.blocks.defense.turrets; let stats = {guns: 0, down: 0, unknown: {}, list: []}, NAMES = new ObjectMap(), done = new ObjectSet();
/** ceilings in dB for one shot (loudest tenth of a second) and for steady fire; size = across, in world units. The game's own Duo is at -20, Dagger's gun at -22 */
const cap = size => { let k = cl($Math.log($Math.max(size, 8) / 8) / $Math.log(55), 0, 1); return [-34 + 12 * k, -38 + 11 * k]; };
function nameOf(s){ let n = NAMES.get(s); if(n == null){ try{ n = s.file == null ? "?" : String(s.file.nameWithoutExtension()); }catch(e){ n = "?"; } NAMES.put(s, n); } return n; }
function level(s, vol, size, reload, shots){
    if(s == null || s == $Sounds.none) return vol; let n = nameOf(s), d = DATA[n], c = cap(size); stats.guns++; if(d === undefined){ stats.unknown[n] = 1; return vol * 0.35; }
    let rate = $Math.min(60 / $Math.max(reload, 1) * shots, 3 / $Math.max(d[2], 0.035), 28), over = $Math.max(d[0] + db(vol) - c[0], 10 * $Math.log(d[1] * rate + 1e-9) / $Math.LN10 + db(vol) - c[1]), v = $Math.min(vol * 0.7, vol * $Math.pow(10, -over / 20)); if(v < vol * 0.99) stats.down++; return $Math.max(v, 0.015);
}
function bullet(b, size, depth){
    if(b == null || depth > 4 || done.contains(b)) return; done.add(b); let own = b.hitSound != $Sounds.none ? b.hitSound : b.despawnSound; if(own != null && own != $Sounds.none) b.hitSoundVolume = level(own, b.hitSoundVolume, size * 1.6, 30, 1);
    bullet(b.fragBullet, size, depth + 1); bullet(b.intervalBullet, size, depth + 1); bullet(b.lightningType, size, depth + 1); b.spawnBullets.each(cons($c3(size, depth)));
}
const mine = c => c.minfo.mod != null && String(c.minfo.mod.name) == "synapse";
function run1(){
    $Vars.content.units().each(boolf(mine), cons($f4));
    $Vars.content.blocks().each(boolf($f5), cons($f6));
}
if(!$Vars.headless) Events.on(EventType.ClientLoadEvent, () => { $t2(); });
module.exports = {stats: stats, level: level, cap: cap, nameOf: nameOf};
function $t1(b, z){ try{ $b1(b, z); }catch(e){} }
function $b1(b, z){ if(b.ammoTypes != null) b.ammoTypes.each($c7(z)); }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] quiet: " + e + " " + (e.lineNumber || "")); } }
function $b2(){ run1(); Log.info("[Synapse] quiet: " + stats.down + " of " + stats.guns + " weapon sounds turned down"); }
function $c3(size, depth){ return q => bullet(q, size, depth + 1); }
function $f4(t){ if(t instanceof MissileUnitType && t.deathSound != null) t.deathSoundVolume = level(t.deathSound, t.deathSoundVolume, 40, 60, 1); t.weapons.each(cons($c8(t))); }
function $f5(b){ return (mine(b) && b instanceof TP.Turret); }
function $f6(b){ let z = b.size * 8, sh = b.shoot == null ? 1 : b.shoot.shots; b.shootSoundVolume = level(b.shootSound, b.shootSoundVolume, z, $Math.max(1, b.reload || 1), sh); if(b.loopSound != null && b.loopSound != $Sounds.none) b.loopSoundVolume = level(b.loopSound, b.loopSoundVolume, z, 60, 1);
        $t1(b, z); if(b.shootType != null) bullet(b.shootType, z, 0); }
function $c7(z){ return (k, q) => bullet(q, z, 0); }
function $c8(t){ return w => { let sh = w.shoot == null ? 1 : w.shoot.shots, two = w.mirror && !w.alternate ? 2 : 1; if(done.contains(w)) return; done.add(w);
        w.shootSoundVolume = level(w.shootSound, w.shootSoundVolume, t.hitSize, w.reload, sh * two); if(w.activeSound != null && w.activeSound != $Sounds.none) w.activeSoundVolume = level(w.activeSound, w.activeSoundVolume, t.hitSize, 60, 1); bullet(w.bullet, t.hitSize, 0); }; }
})();
