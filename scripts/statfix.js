// v14.45: big numbers in the info panel. The game prints stats through Strings.autoFixed(value, 3), which multiplies by
// 1000 into an int, so anything over ~2.147 million (power capacity, power output, health, shields...) showed as
// "2147467.2". The info dialog is replaced by a subclass that remembers what it shows; after it is built, every label
// with that capped number gets the real value (6,000,000 / 1.25B), looked up by the stat row it sits in.
// (Replaces the v14.12 health-only fix in ascendants.js.)
const $Vars = Vars;
(function(){
// (no regex here: Rhino's regex engine failed with "invalid bytecode" on some labels)
function capped(t){                         // [start, end) of "21474xx[.yyy]" in t, or null
    let i = t.indexOf("21474");
    if(i < 0) return null;
    let j = i + 5;
    while(j < t.length && ((t.charAt(j) >= "0" && t.charAt(j) <= "9") || t.charAt(j) == ".")) j++;
    return j - i >= 7 ? [i, j] : null;
}
function fmt(v){
    if(v >= 9.2e18) return "9,223,372,036,854,775,807";
    if(v >= 1e9) return Math.round(v / 1e7) / 100 + "B";
    let s = String(Math.round(v)), out = "";
    while(s.length > 3){ out = "," + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3); }
    return s + out;
}
function real(stat, c){
    try{
        if(stat == Stat.health) return c.health;
        if(stat == Stat.powerCapacity) return c.consPower != null ? c.consPower.capacity : null;
        if(stat == Stat.basePowerGeneration) return c.powerProduction != null ? c.powerProduction * 60 : null;
        if(stat == Stat.powerUse) return c.consPower != null ? c.consPower.usage * 60 : null;
        if(stat == Stat.itemCapacity) return c.itemCapacity;
        if(stat == Stat.liquidCapacity) return c.liquidCapacity;
        if(stat == Stat.shieldHealth) return c.shieldHealth;
        if(stat == Stat.armor) return c.armor;
        if(stat == Stat.range) return c.range != null ? c.range / 8 : null;
    }catch(e){}
    return null;
}
let byName = null;
function statOf(text){
    if(byName == null){ byName = {}; Stat.all.each(cons($f3)); }
    let t = String(text).replace(/\[[^\]]*\]/g, "").replace(/:\s*$/, "").trim().toLowerCase();
    return byName[t] || null;
}
function fix(el, c, row){
    if(el instanceof Table){
        let ch = el.getChildren();
        // a stat row starts with the "[lightgray]Name: " label
        let first = ch.size > 0 && ch.get(0) instanceof Label ? statOf(ch.get(0).getText()) : null;
        let r = first != null ? first : row;
        for(let i = 0; i < ch.size; i++) fix(ch.get(i), c, r);
        return;
    }
    if(el instanceof Label){
        let t = String(el.getText());
        let m = row != null ? capped(t) : null;
        if(m != null){ let v = real(row, c); if(v == null && c.name == "synapse-err") v = 9.3e18; if(v != null && v > 2e6) el.setText(t.substring(0, m[0]) + fmt(v) + t.substring(m[1])); }
        return;
    }
    if(el instanceof ScrollPane && el.getWidget() != null){ fix(el.getWidget(), c, row); return; }
    if(el instanceof Group) el.getChildren().each(cons($c4(c, row)));
}
// The dialog is not subclassed (overriding show() trips Rhino with Dialog's many show overloads): when it opens, the
// content is found from its title label, then the labels are fixed (twice: now and next frame).
let names = null;
function contentIn(d){
    if(names == null){
        names = {};
        [$Vars.content.units(), $Vars.content.items(), $Vars.content.liquids(), $Vars.content.statusEffects(), $Vars.content.blocks()].forEach($f5);
    }
    let found = null;
    let walk = el => { if(found != null) return; if(el instanceof Label){ let t = String(el.getText()).replace(/\[[^\]]*\]/g, "").trim(); if(names[t] != null) found = names[t]; }
        if(el instanceof Group) el.getChildren().each(cons(walk)); if(el instanceof ScrollPane && el.getWidget() != null) walk(el.getWidget()); };
    walk(d);
    return found;
}
function fixDialog(){
    $t1();
}
Events.on(EventType.ClientLoadEvent, () => {
    $t2();
});
module.exports = {contentIn: contentIn, fmt: fmt, fix: fixDialog};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ let d = $Vars.ui.content, c = contentIn(d); if(c != null) fix(d, c, null); }
function $t2(){ try{ $b2(); }catch(e){ Log.err("[Synapse] stat numbers: " + e); } }
function $b2(){
        $Vars.ui.content.shown(run($f6));
    }
function $f3(s){ byName[String(s.localized()).toLowerCase()] = s; }
function $c4(c, row){ return x => fix(x, c, row); }
function $f5(s){ return (s.each(cons($f7))); }
function $f6(){ fixDialog(); Core.app.post(run(fixDialog)); }
function $f7(c){ names[String(c.localizedName)] = c; }
})();
