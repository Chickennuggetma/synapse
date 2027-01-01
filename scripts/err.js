// v14.48: "@Y&++*@* err" - a boss that should not be here. Every stat is 9,223,372,036,854,775,807 (the 64-bit
// integer limit) except its speed; its description is its own definition. It is drawn like a rendering fault: a
// smooth, wet, high-resolution thing among the pixel art, torn into slices that slip sideways, split into red and cyan
// ghosts, flickering missing-texture squares and a name that won't stay spelled. A joke boss (the third, after Gulpo
// and Purple Francis): it cannot be built and appears once, on wave 2048 of every map.
const $Log = Log, $EventType = EventType, $Core = Core, $Math = Math, $Vars = Vars, $Time = Time, $Mathf = Mathf, $Draw = Draw, $Color = Color;
(function(){
const NAME = "@Y&++*@* err", GLYPH = "@Y&+*#%$!?/\\<>[]{}~^0123456789ERRerr";
let reg = null, strips = [];
let errT = extend(UnitType, "err", {
    draw(unit){ try{ drawErr(unit); }catch(e){ if(!this._d){ this._d = true; $Log.err("[Synapse] err draw: " + e); } } },
    drawShadow(unit){}, drawSoftShadow(unit){}
});
errT.constructor = prov(() => UnitEntity.create());
// v18.6: a point bullet flies (distance / range) of its life, and with an endless range that is nothing: every shot landed on the thing itself and it never hurt anybody. Its unit still sees
// endlessly far, but the shot counts with the way it really can go, which is longer than any map
Events.on($EventType.ContentInitEvent, () => { $t1(); });
Events.on($EventType.ClientLoadEvent, () => {
    reg = $Core.atlas.find("synapse-err");
    if(!reg.found()) return;
    let n = 20, h = $Math.floor(reg.height / n);
    for(let i = 0; i < n; i++) strips.push(new TextureRegion(reg, 0, i * h, reg.width, h));
});
// v14.49: random Synapse sprites stitched onto it, swapped every so often
let pool = null, patches = {};
function poolOf(){
    if(pool != null) return pool;
    pool = [];
    $Vars.content.units().each(cons($f4));
    $Vars.content.blocks().each(cons($f5));
    return pool;
}
function stitch(u, x, y, w){
    let p = poolOf(); if(p.length == 0) return;
    let list = patches[u.id] || (patches[u.id] = []);
    while(list.length < 11) list.push({until: 0});
    for(let i = 0; i < list.length; i++){
        let q = list[i];
        if($Time.time > q.until || q.r == null){
            q.r = p[$Math.floor($Math.random() * p.length)];
            let a = $Math.random() * 6.283, d = $Math.sqrt($Math.random()) * w * 0.36;
            q.ox = $Math.cos(a) * d; q.oy = $Math.sin(a) * d; q.rot = $Mathf.random(360);
            let big = $Math.max(q.r.width, q.r.height) * $Draw.scl, want = w * (0.1 + $Math.random() * 0.22);
            q.k = want / $Math.max(1, big); q.until = $Time.time + 30 + $Math.random() * 120; q.dark = $Math.random() < 0.25;
        }
        let rw = q.r.width * q.r.scl() * q.k, rh = q.r.height * q.r.scl() * q.k;
        if(q.dark) $Draw.color(0.25, 0, 0.05, 1);
        $Draw.rect(q.r, x + q.ox + ($Mathf.chance(0.05) ? $Mathf.range(12) : 0), y + q.oy, rw, rh, q.rot);
        $Draw.color();
    }
}
function drawErr(u){
    if(reg == null || !reg.found()) return;
    const K = 1.6;   // v14.49: far bigger
    let z = Layer.flyingUnit + 0.5, w = reg.width * reg.scl() * K, hh = reg.height * reg.scl() * K;
    let t = $Time.time, jx = $Mathf.range(1.2), jy = $Mathf.range(1.2);
    if($Mathf.chance(0.04)){ jx += $Mathf.range(14); jy += $Mathf.range(8); }
    let x = u.x + jx, y = u.y + jy;
    $Draw.z(z);
    // red / cyan ghosts
    $Draw.blend(Blending.additive);
    let o = 3 + $Mathf.absin(t, 7, 4);
    $Draw.color(1, 0, 0.1, 0.45); $Draw.rect(reg, x + o, y, w, hh);
    $Draw.color(0, 0.9, 1, 0.45); $Draw.rect(reg, x - o, y + 1, w, hh);
    $Draw.blend(); $Draw.color();
    // the body in slices that slip sideways
    let sh = hh / strips.length;
    for(let i = 0; i < strips.length; i++){
        let dx = $Mathf.chance(0.12) ? $Mathf.range(18) : 0;
        if($Mathf.chance(0.01)) $Draw.color(0, 0, 0, 1);
        $Draw.rect(strips[i], x + dx, y + hh / 2 - sh * (i + 0.5), w, sh);
        $Draw.color();
    }
    stitch(u, x, y, w);
    // missing-texture flashes
    if($Mathf.chance(0.25)){
        let s = 6 + $Mathf.random(10), px = x + $Mathf.range(w * 0.45), py = y + $Mathf.range(hh * 0.45);
        for(let i = 0; i < 2; i++) for(let j = 0; j < 2; j++){
            $Draw.color((i + j) % 2 == 0 ? $Color.valueOf("ff00dc") : $Color.black);
            Fill.rect(px + i * s, py + j * s, s, s);
        }
        $Draw.color();
    }
    // the name, never spelled the same twice
    let txt = "";
    for(let i = 0; i < NAME.length; i++) txt += $Mathf.chance(0.18) ? GLYPH.charAt($Mathf.random(GLYPH.length - 1)) : NAME.charAt(i);
    let f = Fonts.outline;
    f.setColor($Mathf.chance(0.5) ? $Color.white : $Color.scarlet);
    f.getData().setScale(0.32 + $Mathf.random(0.06));
    f.draw(txt, x + $Mathf.range(2), y + hh * 0.56, Align.center);
    f.getData().setScale(1); f.setColor($Color.white);
    $Draw.reset();
}
// v14.49: it ignores the pause. While the game is paused it keeps moving, aiming and firing (its bullets too), and a
// player driving it can still steer and shoot.
$Core.app.addListener(extend(ApplicationListener, {
    update(){
        return $t2();
    }
}));
// joke boss: wave 2048, every map
let ensure = () => {
    return $t3();
};
Events.on($EventType.WorldLoadEvent, ensure);
Events.on($EventType.PlayEvent, ensure);
require("jokes").onBack(ensure);
module.exports = {type: errT};
function $t1(){ try{ $b1(); }catch(e){ $Log.err("[Synapse] err shot: " + e); } }
function $b1(){ errT.weapons.each(cons($f6)); }
function $t2(){ try{ return $b2(); }catch(e){} }
function $b2(){
            if(!$Vars.state.isGame() || !$Vars.state.isPaused() || $Vars.net.client()) return;
            let errs = [];
            Groups.unit.each(cons($c7(errs)));
            if(errs.length == 0) return;
            errs.forEach($f8);
            Groups.bullet.each(cons($c9(errs)));
        }
function $t3(){ try{ return $b3(); }catch(e){ $Log.err("[Synapse] err waves: " + e); } }
function $b3(){
        if($Vars.net.client() || !$Vars.state.rules.waves || !require("jokes").on()) return;
        let sp = $Vars.state.rules.spawns, has = false;
        sp.each(cons(g => { if(g.type == errT) has = true; }));
        if(has) return;
        let g = new SpawnGroup(errT); g.begin = 2047; g.end = 2047; g.unitAmount = 1; g.effect = StatusEffects.boss;
        sp.add(g);
    }
function $f4(t){ if(t.name.indexOf("synapse-") == 0 && t.name != "synapse-err" && t.fullIcon != null && t.fullIcon.found()) pool.push(t.fullIcon); }
function $f5(b){ if(b.name.indexOf("synapse-") == 0 && b.fullIcon != null && b.fullIcon.found()) pool.push(b.fullIcon); }
function $f6(w){ w.bullet.range = w.bullet.speed * w.bullet.lifetime; }
function $c7(errs){ return u => { if(u.type == errT && !u.dead) errs.push(u); }; }
function $f8(u){
                if(u.isPlayer() && u.getPlayer() == $Vars.player && !$Core.scene.hasField()){
                    let mx = $Core.input.axis(Binding.moveX), my = $Core.input.axis(Binding.moveY);
                    u.movePref(Tmp.v1.set(mx, my).nor().scl(u.speed()));
                    let m = $Core.input.mouseWorld();
                    u.aim(m.x, m.y); $Vars.player.mouseX = m.x; $Vars.player.mouseY = m.y;
                    u.isShooting = $Core.input.keyDown(Binding.select) && !$Core.scene.hasMouse();
                    if(u.isShooting) u.lookAt(m.x, m.y);
                }
                u.update();
            }
function $c9(errs){ return b => { if(b.owner != null && errs.indexOf(b.owner) >= 0) b.update(); }; }
})();
