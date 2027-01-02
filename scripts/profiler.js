// v14.2: a profiler for the mod's own scripts. Required first by main.js, it puts a thin wrapper named `Events` into
// the shared script scope, so every Events.on / Events.run that a Synapse script registers afterwards is timed while
// profiling is switched on (otherwise the wrapper only checks one flag). From the console:
//     Dev.prof.start()        start counting (clears old numbers)
//     Dev.prof.report(12)     the 12 costliest handlers: script, event, total ms, calls, microseconds per call
//     Dev.prof.stop()
const $Math = Math;
const J = Packages.arc.Events;
let on = false, off = false, t0 = 0, stats = {};
function where(){ return prof.cur; }
function sig(f){ return $t1(f); }
function key(kind, ev){ let n = "" + ev; let k = n.lastIndexOf("$"); if(k >= 0) n = n.slice(k + 1); k = n.lastIndexOf("."); if(k >= 0) n = n.slice(k + 1); return kind + ":" + n.split("@")[0]; }
function timed(id, f){
    return $c2(f, id);
}
// v23.7: the game calls into the scripts once per trigger and frame, not once per script: going from the game into a script costs a phone ten times as much as going from one script
// function to the next, and there are some 300 of these handlers. They run in the order in which they were registered, as before.
const lists = {};
function go(l){ for(let i = 0; i < l.length; i++){ let h = l[i]; if(h.g === null || h.g.left > 0) h.f(); } }
function add(ev, f, gate){
    let k = "" + ev, l = lists[k]; if(l === undefined){ l = lists[k] = []; enter(ev, l); }
    if(!off){ let id = where() + " " + key("run", ev) + " " + sig(f); if(stats[id] == null) stats[id] = {ns: 0, n: 0}; f = timed(id, f); }
    l.push({f: f, g: gate});
}
function enter(ev, l){ J.run(ev, run($c3(l))); }
let api = {
    on(ev, f){ if(off) return J.on(ev, cons(f)); let id = where() + " " + key("on", ev) + " " + sig(f); if(stats[id] == null) stats[id] = {ns: 0, n: 0}; return J.on(ev, cons(timed(id, f))); },
    run(ev, f){ add(ev, f, null); },
    fire(a, b){ return b === undefined ? J.fire(a) : J.fire(a, b); },
    remove(a, b){ return J.remove(a, b); }
};
// v23.6: many scripts belong to one giant unit and do nothing as long as none is around. const Waking = require("profiler").only(["genesis"]) at the top of such a script
// keeps its per-frame handlers (Waking.run) asleep until a unit of one of these types is on the map, and for three minutes after the last one is gone (wrecks, marks on the
// ground, shots still in the air). Events.on is left alone. vis.js, which sorts the units by type, wakes them.
const WAIT = 10800; let gates = [];
function only(names){
    let g = {names: names.map($f4), left: 600}; gates.push(g);
    return {on: api.on, fire: api.fire, remove: api.remove, run(ev, f){ add(ev, f, g); }};
}
let prof = {
    only: only,
    /** the gates a unit type opens, or null */
    gatesOf(name){ let l = gates.filter($c5(name)); return l.length == 0 ? null : l; },
    wake(l){ for(let i = 0; i < l.length; i++) l[i].left = WAIT; },
    age(n){ for(let i = 0; i < gates.length; i++) if(gates[i].left > 0) gates[i].left -= n; },
    fresh(){ for(let i = 0; i < gates.length; i++) gates[i].left = $Math.max(gates[i].left, 600); },
    cur: "main",                  // main.js sets this before each require (stacks are not available in Rhino here)
    start(){ for(let k in stats){ stats[k].ns = 0; stats[k].n = 0; } t0 = java.lang.System.nanoTime(); on = true; return "profiling"; },
    stop(){ on = false; return "stopped"; },
    report(n){
        let r3 = $f6;
        let secs = $Math.max(1e-6, Number(java.lang.System.nanoTime() - t0) / 1e9), rows = [];
        for(let k in stats) if(stats[k].n > 0) rows.push([k, Number(stats[k].ns) / 1e6, stats[k].n]);
        rows.sort($f7);
        let tot = 0; rows.forEach(r => tot += r[1]);
        let out = "PROF " + r3(secs) + " s, scripts " + r3(tot / secs) + " ms per second";
        rows.slice(0, n || 12).forEach(r => { out += "\n  " + r[0] + "  " + r3(r[1] / secs) + " ms/s  calls " + r[2] + "  " + r3(r[1] * 1000 / r[2]) + " us"; });
        return out;
    },
    stats: stats
};
// v23.6: the two extra calls around each of some 400 handlers cost a phone more than they are worth. Players get the handlers as they are; for measuring start the game with -Dsynapse.prof=1
try{ off = Packages.java.lang.System.getProperty("synapse.prof") == null; }catch(e){ off = true; }
try{ Vars.mods.getScripts().scope.Events = api; }catch(e){ Log.err("[Synapse] profiler: " + e); }
module.exports = prof;
function $t1(f){ try{ return $b1(f); }catch(e){ return ""; } }
function $b1(f){ return "{" + ("" + f).replace(/\s+/g, "").slice(0, 70) + "}"; }
function $c2(f, id){ return function(a){
        if(!on) return f(a);
        let s = java.lang.System.nanoTime();
        try{ return f(a); }
        finally{ let st = stats[id]; st.ns += Number(java.lang.System.nanoTime() - s); st.n++; }
    }; }
function $c3(l){ return () => go(l); }
function $f4(n){ return ("synapse-" + n); }
function $c5(name){ return g => g.names.indexOf(name) >= 0; }
function $f6(x){ return ("" + ($Math.round(Number(x) * 1000) / 1000)); }
function $f7(a, b){ return (b[1] - a[1]); }
