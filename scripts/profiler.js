// v14.2: a profiler for the mod's own scripts. Required first by main.js, it puts a thin wrapper named `Events` into
// the shared script scope, so every Events.on / Events.run that a Synapse script registers afterwards is timed while
// profiling is switched on (otherwise the wrapper only checks one flag). From the console:
//     Dev.prof.start()        start counting (clears old numbers)
//     Dev.prof.report(12)     the 12 costliest handlers: script, event, total ms, calls, microseconds per call
//     Dev.prof.stop()
const J = Packages.arc.Events;
let on = false, t0 = 0, stats = {};
function where(){ return prof.cur; }
function sig(f){ try{ return "{" + ("" + f).replace(/\s+/g, "").slice(0, 70) + "}"; }catch(e){ return ""; } }
function key(kind, ev){ let n = "" + ev; let k = n.lastIndexOf("$"); if(k >= 0) n = n.slice(k + 1); k = n.lastIndexOf("."); if(k >= 0) n = n.slice(k + 1); return kind + ":" + n.split("@")[0]; }
function timed(id, f){
    return function(a){
        if(!on) return f(a);
        let s = java.lang.System.nanoTime();
        try{ return f(a); }
        finally{ let st = stats[id]; st.ns += Number(java.lang.System.nanoTime() - s); st.n++; }
    };
}
let api = {
    on(ev, f){ let id = where() + " " + key("on", ev) + " " + sig(f); if(stats[id] == null) stats[id] = {ns: 0, n: 0}; return J.on(ev, cons(timed(id, f))); },
    run(ev, f){ let id = where() + " " + key("run", ev) + " " + sig(f); if(stats[id] == null) stats[id] = {ns: 0, n: 0}; return J.run(ev, run(timed(id, f))); },
    fire(a, b){ return b === undefined ? J.fire(a) : J.fire(a, b); },
    remove(a, b){ return J.remove(a, b); }
};
let prof = {
    cur: "main",                  // main.js sets this before each require (stacks are not available in Rhino here)
    start(){ for(let k in stats){ stats[k].ns = 0; stats[k].n = 0; } t0 = java.lang.System.nanoTime(); on = true; return "profiling"; },
    stop(){ on = false; return "stopped"; },
    report(n){
        let r3 = x => "" + (Math.round(Number(x) * 1000) / 1000);
        let secs = Math.max(1e-6, Number(java.lang.System.nanoTime() - t0) / 1e9), rows = [];
        for(let k in stats) if(stats[k].n > 0) rows.push([k, Number(stats[k].ns) / 1e6, stats[k].n]);
        rows.sort((a, b) => b[1] - a[1]);
        let tot = 0; rows.forEach(r => tot += r[1]);
        let out = "PROF " + r3(secs) + " s, scripts " + r3(tot / secs) + " ms per second";
        rows.slice(0, n || 12).forEach(r => { out += "\n  " + r[0] + "  " + r3(r[1] / secs) + " ms/s  calls " + r[2] + "  " + r3(r[1] * 1000 / r[2]) + " us"; });
        return out;
    },
    stats: stats
};
try{ Vars.mods.getScripts().scope.Events = api; }catch(e){ Log.err("[Synapse] profiler: " + e); }
module.exports = prof;
