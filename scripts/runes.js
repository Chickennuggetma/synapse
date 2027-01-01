// v18.0: signs. Rings of runes that turn round things, and shells that carry a few of them.
const $Draw = Draw, $Angles = Angles, $Math = Math, $Lines = Lines;
(function(){
const N = 12; let R = null;
const reg = i => { if(R == null){ R = []; for(let k = 0; k < N; k++) R.push(Core.atlas.find("synapse-rune-" + k)); } return R[((i % N) + N) % N]; };
/** n runes standing on a circle; size in world units */
function ring(x, y, r, n, rot, size, seed, flat){
    for(let i = 0; i < n; i++){ let a = rot + i * 360 / n, k = flat === undefined ? 1 : flat; $Draw.rect(reg(i * 5 + (seed || 0)), x + $Angles.trnsx(a, r), y + $Angles.trnsy(a, r) * k, size, size, a - 90); }
}
/** a magic circle: two lines, the runes between them and a star inside */
function circle(x, y, r, rot, col, al, seed, star){
    if(al <= 0.01) return; $Draw.color(col, al); let s = $Math.max(0.6, r * 0.014); $Lines.stroke(s); $Lines.circle(x, y, r); $Lines.stroke(s * 0.7); $Lines.circle(x, y, r * 0.8);
    ring(x, y, r * 0.9, $Math.max(8, $Math.min(24, $Math.round(r / 8))), rot, r * 0.15, seed);
    if(star){ $Lines.stroke(s * 0.8); [0, 180 / star].forEach($c2(star, rot, x, r, y)); $Lines.circle(x, y, r * 0.3); }
}
/** the runes round a flying shell */
function orbit(b, r, size, n, col){
    let t = Time.time * 5 + b.id * 47, al = $Math.min(1, b.time / 6);
    for(let i = 0; i < n; i++){ let a = t + i * 360 / n, k = 0.5 + 0.5 * Mathf.sinDeg(a * 1.7), rr = r * (0.8 + 0.35 * k); $Draw.color(col, Color.white, 0.6 * k); $Draw.alpha(al * (0.55 + 0.45 * k)); $Draw.rect(reg(b.id + i * 5), b.x + $Angles.trnsx(a, rr), b.y + $Angles.trnsy(a, rr), size, size, a * 0.5); }
    $Draw.color();
}
/** every public field of src into dst (a number that passes through a script turns into a double, so each kind has its own setter) */
function copy(src, dst){
    let F = src.getClass().getFields(), M = java.lang.reflect.Modifier, bad = 0;
    for(let i = 0; i < F.length; i++){ let f = F[i], m = f.getModifiers(), n = String(f.getName()), t = String(f.getType().getName()); if(M.isStatic(m) || M.isFinal(m) || n == "id" || n == "minfo") continue;
        try{ if(t == "float") f.setFloat(dst, f.getFloat(src)); else if(t == "int") f.setInt(dst, f.getInt(src)); else if(t == "boolean") f.setBoolean(dst, f.getBoolean(src)); else f.set(dst, f.get(src)); }catch(e){ bad++; if(bad == 1) Log.err("[Synapse] copy " + n + ": " + e); } }
    return dst;
}
/** a copy of a bullet type that draws runes as well: every public field is taken over */
function enchant(src, cls, o){
    let dst = extend(cls, {draw(b){ this.super$draw(b); orbit(b, o.r, o.size, o.n, o.col); $Draw.reset(); }});
    copy(src, dst);
    return dst;
}
const COL = Color.valueOf("ffc35c"), done = [];
// the tier below the Oblivion: its homing motes and its rack missiles carry runes
Events.on(EventType.ContentInitEvent, () => {
    let t = Vars.content.unit("synapse-occultation"); if(t == null) return;
    t.weapons.each(cons($f3));
});
module.exports = {copy: copy, ring: ring, circle: circle, orbit: orbit, enchant: enchant, reg: reg, done: done};
function $t1(n, w, b){ try{ $b1(n, w, b); }catch(e){ Log.err("[Synapse] runes: " + e); } }
function $b1(n, w, b){
        if(n.indexOf("occultation-sig") >= 0){ w.bullet = enchant(b, Packages.mindustry.entities.bullet.BasicBulletType, {r: 11, size: 7, n: 3, col: COL}); done.push(n); }
        else if(n.indexOf("occultation-rack") >= 0){ w.bullet = enchant(b, Packages.mindustry.entities.bullet.MissileBulletType, {r: 13, size: 8, n: 4, col: COL}); done.push(n); }
    }
function $c2(star, rot, x, r, y){ return (o, j) => { for(let i = 0; i < star; i++){ let a = -rot * 0.6 + o + i * 360 / star, b = a + 360 / star * (star > 4 ? 2 : 1); $Lines.line(x + $Angles.trnsx(a, r * 0.78), y + $Angles.trnsy(a, r * 0.78), x + $Angles.trnsx(b, r * 0.78), y + $Angles.trnsy(b, r * 0.78)); } }; }
function $f3(w){ let n = String(w.name), b = w.bullet; if(b == null) return; $t1(n, w, b); }
})();
