// v7.9.2: shared learning queue for every neural brain (enemy AI, Neural Sentinel, Neural Vanguard). A wave that dies
// all at once used to make every brain learn on the same frame; the updates are queued and main.js hands them over once per frame.
// v23.6: the learning itself happens on a second processor core ("synapse-learn"), the game no longer waits for it: on a phone it was the largest
// single cost of the mod. Only one job runs at a time, and it is pure arithmetic on a brain's weights (nn.js, brain.js); it never touches the game.
// What it counted (samples, updates) is added to the brain's statistics on the game's own thread once the job is done.
// If the queue overflows, the oldest updates are dropped (a little lost training, no lag).
const MAX_QUEUE = 400, STATS = {jobs: 0, sync: 0, errors: 0};
let q = [], works = [], job = null, pool = null, broken = false;
function start(){ if(pool == null) pool = Packages.java.util.concurrent.Executors.newSingleThreadExecutor(new Packages.java.util.concurrent.ThreadFactory({newThread(r){ let t = new java.lang.Thread(r, "synapse-learn"); t.setDaemon(true); t.setPriority(3); return t; }})); return pool; }
function work(j){
    for(let i = 0; i < j.w.length; i++) $t1(j, i);
    for(let i = 0; i < j.q.length; i++){ let e = j.q[i]; $t2(e, j); }
}
function settle(onError){
    let j = job; job = null; STATS.jobs++; for(let i = 0; i < j.q.length; i++) j.q[i].b.settle();
    if(j.err != null){ STATS.errors++; if(onError) onError(j.err); }
}
module.exports = {
    /** v: how good the situation after the last step is: a number, or the senses there (the brain then judges them itself, on the second core) */
    add: (brain, traj, v) => { if(q.length >= MAX_QUEUE) q.shift(); q.push({b: brain, t: traj, v: v}); },
    /** any other long calculation on the brains (practice, writing them to disk): f must not touch the game */
    run: f => { works.push(f); },
    drain: onError => {
        if(job != null){ if(!job.f.isDone()) return; settle(onError); }
        if(q.length == 0 && works.length == 0) return;
        let j = job = {q: q, w: works, err: null, f: null}; q = []; works = [];
        if(!broken) try{ j.f = start().submit(new java.lang.Runnable({run(){ work(j); }})); return; }catch(e){ broken = true; Log.err("[Synapse] no second thread for learning: " + e); }
        STATS.sync++; work(j); settle(onError);
    },
    /** waits for the job that runs (at most a second), before the brains are written to disk from the game's thread */
    finish: () => { if(job != null && job.f != null) $t3(); },
    clear: () => { q = []; },
    busy: () => job != null,
    stats: STATS,
    size: () => q.length + (job == null ? 0 : job.q.length)
};
function $t1(j, i){ try{ $b1(j, i); }catch(e){ j.err = e; } }
function $b1(j, i){ j.w[i](); }
function $t2(e, j){ try{ $b2(e, j); }catch(err){ j.err = err; } }
function $b2(e, j){ e.b.learn(e.t, typeof e.v == "number" ? e.v : e.b.value(e.v)); }
function $t3(){ try{ $b3(); }catch(e){} }
function $b3(){ job.f.get(1, Packages.java.util.concurrent.TimeUnit.SECONDS); }
