// v7.9.2: shared learning queue for every neural brain (enemy AI, Neural Sentinel, Neural Vanguard). A wave that dies
// all at once used to make every brain learn on the same frame; now the updates are queued and main.js drains them
// for at most 2 ms per frame. If the queue overflows, the oldest updates are dropped (a little lost training, no lag).
const LEARN_NANOS = 2e6, MAX_QUEUE = 400;
let q = [];
module.exports = {
    add: (brain, traj, v) => { if(q.length >= MAX_QUEUE) q.shift(); q.push({b: brain, t: traj, v: v}); },
    drain: onError => {
        if(q.length == 0) return;
        let t0 = Time.nanos(), n = 0;
        while(q.length > 0 && (n == 0 || Time.nanos() - t0 < LEARN_NANOS)){
            let e = q.shift(); n++;
            try{ e.b.learn(e.t, e.v); }catch(err){ if(onError) onError(err); }
        }
    },
    clear: () => { q = []; },
    size: () => q.length
};
