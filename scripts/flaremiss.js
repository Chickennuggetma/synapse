// v14.73: the Totality's lancets - ultra-fast missiles that lodge in what they hit, blink for 0.6 s, then explode.
(function(){
let kit = require("kit");
const FUSE = 36, DMG = 1400, RAD = 30, OR = Color.valueOf("ffa664"), ORD = Color.valueOf("d06b53");
let E = [];
Events.on(EventType.ContentInitEvent, () => {
    try{
        let t = Vars.content.unit("synapse-totality"); if(t == null) return;
        t.weapons.each(cons(w => { if(w.name.endsWith("totality-lancet")) kit.onHit(w.bullet, (b, u) => lodge(b, u)); }));
    }catch(e){ Log.err("[Synapse] flaremiss: " + e); }
});
Events.on(EventType.WorldLoadEvent, () => { E = []; });
function lodge(b, u){
    if(u == null || u.dead) return;
    E.push({id: u.id, a: Angles.angle(u.x, u.y, b.x, b.y) - u.rotation, d: Math.min(u.dst(b), u.hitSize * 0.4), r: b.rotation() - u.rotation,
        t: FUSE, team: b.team, x: b.x, y: b.y});
}
function pos(e){
    let u = Groups.unit.getByID(e.id);
    if(u != null && !u.dead){ let a = u.rotation + e.a; e.x = u.x + Angles.trnsx(a, e.d); e.y = u.y + Angles.trnsy(a, e.d); e.rot = u.rotation + e.r; }
    return e;
}
Events.run(Trigger.update, () => {
    if(!Vars.state.isPlaying() || E.length == 0) return;
    try{
        for(let i = E.length - 1; i >= 0; i--){
            let e = pos(E[i]);
            if((e.t -= Time.delta) > 0) continue;
            if(!Vars.net.client()) Damage.damage(e.team, e.x, e.y, RAD, DMG, false, true, true);
            Fx.blastExplosion.at(e.x, e.y); Fx.hitBulletColor.at(e.x, e.y, 0, OR);
            if(!Vars.headless && Mathf.chance(0.5)) Sounds.explosion.at(e.x, e.y, 1.6, 0.4);
            E.splice(i, 1);
        }
    }catch(err){ Log.err("[Synapse] flaremiss update: " + err); E = []; }
});
Events.run(Trigger.draw, () => {
    if(E.length == 0) return;
    try{
        Draw.z(Layer.flyingUnit + 0.4);
        E.forEach(e => {
            let r = e.rot == null ? 0 : e.rot;
            Draw.color(Color.valueOf("4b4d5c")); Lines.stroke(2.6);
            Lines.line(e.x, e.y, e.x - Angles.trnsx(r, 6), e.y - Angles.trnsy(r, 6));
            let blink = (Math.floor(e.t / 5) % 2 == 0) ? 1 : 0.35;
            Draw.color(e.t < 12 ? Color.white : OR, blink); Fill.circle(e.x - Angles.trnsx(r, 6), e.y - Angles.trnsy(r, 6), 1.8);
            Drawf.light(e.x, e.y, 14, ORD, 0.6 * blink);
        });
        Draw.reset();
    }catch(err){ Draw.reset(); }
});
module.exports = {E: () => E};
})();
