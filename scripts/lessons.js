// v18.3: LESSONS (user: "make sure units can neurally learn that they can shoot in 3D ... that the neural net can interact with the 4-dimensional stuff too"). Every brain has new senses
// (how steep its target is, too steep for its guns, harm from the fourth dimension) and new choices (Climb, Dive, Angle, Dodge). In play they learn them like everything else, from
// damage dealt and taken. So that a net trained before doesn't start from nothing, it first goes through a few hundred of these situations in its head, on the same rewards. Only the
// weights that leave the neurons fed by these senses alone are touched (brain.js, grow): for whoever doesn't feel them, all it had learned stays exactly as it was
const $Math = Math;
(function(){
const LQ = require("learnq"), BR = require("brain"), NN = require("nn"), A = BR.A, LESSONS = 240, cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), stats = {done: 0};
const OWN = {ground: 0, air: 1, naval: 0, spar: 0, sentinel: 2, vanguard: 2}, SETS = [[0, 1, 2, 3, 4, 5, 6, A.ANGLE, A.DODGE], [0, 1, 2, 3, 4, 5, 6, A.ANGLE, A.DODGE, A.CLIMB, A.DIVE], [0, 1, 2, 3, 4, 5, 6, A.ANGLE, A.DODGE, A.CLIMB, A.DIVE]];
let all = null, S = {}, bad = 0, tick = 0;
const KIND = [
    // the target is too steep: nothing it fires gets there until it has gone somewhere else (or up)
    {sense: BR.CANT, start: () => 1, step: (v, a) => { let k = a == A.ANGLE ? 0.75 : a == A.CLIMB ? 0.55 : a == A.KITE || a == A.RETREAT ? 0.35 : 0.05; return $Math.random() < k ? 0 : 1; }, reward: v => v > 0 ? -0.3 : 0.4, extra: (X, v) => { X[BR.STEEP] = v > 0 ? 0.8 + $Math.random() * 0.2 : 0.3; X[BR.ABOVE] = 0.4 + $Math.random() * 0.6; }},
    // something is about to come into our world right here
    {sense: BR.HARM, start: () => 0.3 + $Math.random() * 0.7, step: (v, a) => cl(v + (a == A.DODGE ? -0.35 : a == A.RETREAT || a == A.KITE ? -0.12 : 0.04), 0, 1), reward: v => -1.4 * v, extra: (X, v) => { X[BR.FOURTH] = $Math.random(); X[BR.FAR] = $Math.random(); }}
];
function lesson(b, dom, kind){
    let net = b.net, K = KIND[kind], O0 = BR.outlet(net, K.sense), X0 = BR.EXTRA, H2 = net.sizes[2], w = net.W[2], set = SETS[OWN[dom]], N = set.length, key = dom + kind; if(O0 < 0) return;
    let h = S[key]; if(h === undefined || h.W !== net.W) h = S[key] = {W: net.W, m: NN.zeros(N * X0), v: NN.zeros(N * X0), t: 0};
    let x = [], v = K.start(), last = 0, g = NN.zeros(N * X0); for(let i = 0; i < BR.NSENSE; i++) x.push($Math.random() < 0.35 ? 0 : $Math.random()); x[2] = dom == "air" ? 1 : 0; x[3] = dom == "naval" ? 1 : 0; x[21] = x[23] = 0; for(let i = BR.DREAD; i < BR.NSENSE; i++) x[i] = 0;
    for(let t = 0; t < 6; t++){
        let X = x.slice(); K.extra(X, v); X[K.sense] = v; for(let i = 0; i < BR.NA; i++) X.push(i == last ? 1 : 0); let F = net.forward(X), out = F[F.length - 1], p = NN.softmax(set.map($c2(out)), N, 1), a = $Math.random() < 0.35 ? $Math.floor($Math.random() * N) : NN.sample(p);
        // it tries every choice once in its head and moves towards the ones that did better than what it would have done (a natural policy gradient: a net that is sure of something else still learns)
        let R = set.map(i => K.reward(K.step(v, i))), mean = 0; for(let i = 0; i < N; i++) mean += p[i] * R[i]; for(let i = 0; i < N; i++) for(let k = 0; k < X0; k++) g[i * X0 + k] -= (R[i] - mean) * F[2][O0 + k] / 6;
        last = set[a]; v = K.step(v, last);
    }
    h.t++; for(let i = 0; i < N; i++) for(let k = 0; k < X0; k++){ let n = i * X0 + k, o = set[i] * H2 + O0 + k; h.m[n] = 0.9 * h.m[n] + 0.1 * g[n]; h.v[n] = 0.99 * h.v[n] + 0.01 * g[n] * g[n]; w[o] = cl(w[o] - 0.05 * (h.m[n] / (1 - $Math.pow(0.9, h.t))) / ($Math.sqrt(h.v[n] / (1 - $Math.pow(0.99, h.t))) + 1e-6), -6, 6); }
}
/** how likely a brain is to pick an action when it feels this fully (tests, codex) */
function odds(b, dom, kind, act){ let K = KIND[kind], set = SETS[OWN[dom]], s = 0, n = 60; for(let q = 0; q < n; q++){ let X = []; for(let i = 0; i < BR.NIN; i++) X.push(i < BR.DREAD && $Math.random() < 0.6 ? $Math.random() : 0); K.extra(X, 1); X[K.sense] = 1; let F = b.net.forward(X), out = F[F.length - 1]; s += NN.softmax(set.map($c3(out)), set.length, 1)[set.indexOf(act)] / n; } return s; }
Events.run(Trigger.update, () => {
    if(all == null || bad > 3 || (tick++ % 4) != 0) return; let B = all(); for(let d in OWN){ let b = B[d]; if(b === undefined || b.stats.lessons >= LESSONS) continue; if(!Vars.state.isGame()) $t1(b, d);else LQ.run($c4(b, d)); b.stats.lessons++; stats.done++; if(b.stats.lessons == LESSONS) b.dirty = true; return; }
});

// ------------------------------------------------------------------------------------------------ the brains of your own units (sentinels, the vanguard) sense and do the same things
function sense(x, u, t){ let f = require("height").aimFeel(u, t), h = require("octaplex").feel(u); for(let i = 0; i < 4; i++) x[BR.STEEP + i] = f[i]; x[BR.OUTSIDE] = h.out; x[BR.FOURTH] = h.near; x[BR.FAR] = h.far; x[BR.HARM] = h.harm; return h; }
const M0 = BR.ACTIONS.map((n, i) => i < 7 || i == A.ANGLE || i == A.DODGE), M1 = BR.ACTIONS.map((n, i) => M0[i] || i == A.CLIMB || i == A.DIVE), mask = u => u.type.flying && require("height").on() ? M1 : M0, V = new Vec2();
/** carries out one of the four; false: it is another action */
function act(ai, u, a, t){
    if(a < A.CLIMB) return false; let R = $Math.max(40, u.range()); require("height").mood(u, BR.ACTIONS[a]);
    if(a == A.DODGE){ let h = require("octaplex").feel(u); if(h.harm > 0){ V.set(h.x, h.y).setLength(160).add(u.x, u.y); ai.moveTo(V, 4); }else if(t != null) ai.moveTo(t, R * 0.8); return true; }
    if(t == null) return true; let d = a == A.CLIMB ? R * 0.95 : a == A.DIVE ? R * 0.7 : $Math.min(R * 0.92, $Math.max(R * 0.5, require("height").away(u, t) + 16)); ai.moveTo(t, d, 20, true, null); return true;
}
module.exports = {teach: b => { all = b; }, lesson: lesson, odds: odds, sense: sense, mask: mask, act: act, stats: stats, LESSONS: LESSONS, bad: () => bad, brains: () => all == null ? {} : all()};
function $t1(b, d){ try{ $b1(b, d); }catch(e){ if(bad++ < 3) Log.err("[Synapse] lessons: " + e + " " + (e.lineNumber || "")); } }
function $b1(b, d){ lesson(b, d, 0); lesson(b, d, 1); }
function $c2(out){ return i => out[i]; }
function $c3(out){ return i => out[i]; }
function $c4(b, d){ return () => { lesson(b, d, 0); lesson(b, d, 1); }; }
})();
