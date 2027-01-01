// v22.0: balance found by duels (tools/duel.sh: every unit against the Dagger of its tier with its real AI) and by the measured damage in autobattle-data.js.
// All bullets of a unit's weapons (with their fragments and lightning) are multiplied once, after every script has set them up.
const POWER = {juggernaut: 1.2, colossus: 1.6, warden: 2, tyrant: 2.6, goliath: 1.5, titanus: 7, armageddon: 1.4,
    ravager: 1.6, devastator: 3, annihilator: 2.6, hurricane: 4, pestis: 8, "plague-missile": 4, blowfly: 34, plaguegrub: 5, pox: 5, hirudo: 5, sporeling: 1.5, orogen: 1.5, miasma: 1.4,
    nephilos: 1.7, arachnarch: 2, broodmother: 3, syzygy: 1.6, totality: 1.6, paramount: 2.4, lammergeier: 1.8, gyrfalcon: 1.3, foundry: 2.5, peregrine: 1.5};
let done = 0;    // ("run" is taken: a global of the game)
Events.on(EventType.ClientLoadEvent, () => applyPower());
Events.on(EventType.ServerLoadEvent, () => applyPower());
function scale(b, k, seen){
    if(b == null || seen.contains(b)) return; seen.add(b);
    b.damage *= k; if(b.splashDamage > 0) b.splashDamage *= k; if(b.lightningDamage > 0) b.lightningDamage *= k; done++;
    scale(b.fragBullet, k, seen); scale(b.intervalBullet, k, seen); scale(b.lightningType, 1, seen);
}
function applyPower(){
    if(done > 0) return;
    $t1();
}
module.exports = {power: POWER, count: () => done};
function $t1(){ try{ $b1(); }catch(e){ Log.err("[Synapse] balance: " + e); } }
function $b1(){
        let seen = new ObjectSet();
        for(let n in POWER){ let t = Vars.content.unit("synapse-" + n); if(t == null) continue; t.weapons.each(cons($c2(n, seen))); }
        Log.info("[Synapse] balance: " + done + " bullets");
    }
function $c2(n, seen){ return w => { scale(w.bullet, POWER[n], seen); }; }
