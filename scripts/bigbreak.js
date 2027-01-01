// v23.0: the area you mark for deconstruction (hold the break button and drag) can be any size. The game stops at 100 tiles a side (a constant that is
// compiled into its input class), so on a computer that class is replaced by one that hands on a far larger number.
const $Vars = Vars;
(function(){
const ALL = 1000000, DI = Packages.mindustry.input.DesktopInput;
let me = null;
function install(){
    return $t1();
}
Events.on(EventType.ClientLoadEvent, () => Core.app.post(run(install)));
module.exports = {input: () => me};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] big break area: " + e); } }
function $b1(){
        let old = $Vars.control.input;
        if($Vars.headless || $Vars.mobile || old == null || old == me || String(old.getClass().getName()) != "mindustry.input.DesktopInput") return;      // (another mod's own input is left alone)
        // v23.2: changed versions of the game (Foo's Client and others) have other versions of these methods; there the usual 100 tiles stay
        let ok = {}; for(let c = old.getClass(); c != null; c = c.getSuperclass()) { let L = c.getDeclaredMethods(); for(let i = 0; i < L.length; i++){ let q = L[i].getParameterTypes(), a = []; for(let j = 0; j < q.length; j++) a.push(String(q[j].getName())); ok[L[i].getName() + ":" + a.join(",")] = true; } }
        if(!ok["removeSelection:int,int,int,int,boolean,int"] || !ok["drawBreakSelection:int,int,int,int,int,boolean"]) return;
        me = extend(DI, {
            removeSelection(x1, y1, x2, y2, a, b){ let flush = arguments.length == 6 ? a : typeof a == "boolean" ? a : false; this.super$removeSelection(x1, y1, x2, y2, flush, ALL); },
            drawBreakSelection(x1, y1, x2, y2, a, b){ this.super$drawBreakSelection(x1, y1, x2, y2, ALL, arguments.length == 6 ? b : true); }
        });
        $Vars.control.setInput(me);
    }
})();
