// Synapse — actor-critic "brain" shared by every enemy unit of one movement domain.
const $Math = Math;
let nn = require("nn");

// v6.5: goal actions (choose a target or a place to go) and, for worker Spar, build actions
let ACTIONS = ["Advance", "Engage", "Kite", "Flank", "Hold", "Regroup", "Retreat",
    "Hunt", "Snipe", "Siege", "Seize", "Guard", "Scout", "Slip",
    "Wall", "Support", "Harvest", "Outpost", "Upgrade",
    "Climb", "Dive", "Angle", "Dodge", "Leave", "Return", "Pounce"];      // v18.3: height (Angle = go where the guns can reach the target) and the fourth dimension
let A = {ADVANCE: 0, ENGAGE: 1, KITE: 2, FLANK: 3, HOLD: 4, REGROUP: 5, RETREAT: 6,
    HUNT: 7, SNIPE: 8, SIEGE: 9, SEIZE: 10, GUARD: 11, SCOUT: 12, SLIP: 13,
    WALL: 14, SUPPORT: 15, HARVEST: 16, OUTPOST: 17, UPGRADE: 18,
    CLIMB: 19, DIVE: 20, ANGLE: 21, DODGE: 22, LEAVE: 23, RETURN: 24, POUNCE: 25};
let NA = ACTIONS.length;
let NSENSE = 41;            // v18.0: + 1, how close another Oblivion is (always 0 for everything else); v18.1: + 2, how hard its shield was just hit, how high it flies
const DREAD = 30, SHIELD = 31, HIGH = 32;
// v18.3: how steep the way to its target is, whether that is too steep for its guns, how far they still have to tilt, how much higher the target is; how far out of our world it
// is itself, how close something with four dimensions is, how far that is from our world, and how close harm from there is
const STEEP = 33, CANT = 34, TILT = 35, ABOVE = 36, OUTSIDE = 37, FOURTH = 38, FAR = 39, HARM = 40;
//                        // v6.5: 21 original sensors + 8 for goals and building; v6.6: + 1 (something to upgrade in reach)
let NIN = NSENSE + NA;      // sensor inputs + previous action one-hot
let HIDDEN = [40, 24];
let VERSION = 4;
// v2 brains (7 actions, 21 sensors) are widened in place so their training carries over
let OLD_NA = 7, OLD_SENSE = 21, OLD_NIN = 28;

let GAMMA = 0.95;           // per decision (~0.5 s)
let LR = 0.0015;
let CLIP = 1.0;
let ENTROPY = 0.02;          // v14.87: was 0.012 - air / ground brains had collapsed onto two actions (Engage / Siege ~90%)
let VALUE_COEF = 0.5;
let BATCH = 48;             // samples per optimiser step

function Brain(domain){
    this.domain = domain;
    this.net = new nn.MLP([NIN].concat(HIDDEN).concat([NA + 1]));
    // warm start: a fresh brain leans toward vanilla-like behaviour (push the core, fight what's near)
    let outB = this.net.b[this.net.b.length - 1];
    outB[A.ADVANCE] = 1.4;
    outB[A.ENGAGE] = 0.9;
    outB[A.KITE] = 0.2;
    for(let i = A.HUNT; i <= A.SLIP; i++) outB[i] = 0.1;
    if(domain == "builder"){
        // a worker starts out leaning toward building; what to build, where and when it has to learn
        outB[A.ADVANCE] = -0.5; outB[A.ENGAGE] = -0.3;
        for(let i = A.CLIMB; i <= A.POUNCE; i++) outB[i] = 0;
        outB[A.WALL] = 0.8; outB[A.HARVEST] = 0.8; outB[A.SUPPORT] = 0.5; outB[A.OUTPOST] = 0.4; outB[A.SEIZE] = 0.4; outB[A.UPGRADE] = 0.6;
    }
    if(domain == "fourth"){       // v18.3: the Octaplex. It starts out without a preference for either side of the world; when to step out, and for what, it has to learn
        outB[A.ADVANCE] = 0; outB[A.ENGAGE] = 0.8; outB[A.KITE] = 0.5; outB[A.FLANK] = 0.6; outB[A.HOLD] = 0; outB[A.RETREAT] = 0; outB[A.CLIMB] = 0.5; outB[A.DIVE] = 0.5; outB[A.DODGE] = 0.3; outB[A.LEAVE] = -0.1; outB[A.RETURN] = 0.9; outB[A.POUNCE] = 0.6;
    }
    this.net = grow(this.net);
    this.resetStats();
    this.job = {samples: 0, updates: 0, avg: 0, on: false};       // v23.6: what the second thread counts (learnq.js)
    this.rewardSq = 1.0;      // running E[r^2] for reward normalisation
    this.dirty = false;
}

Brain.prototype.resetStats = function(){
    this.stats = {
        decisions: 0, updates: 0, samples: 0, lives: 0, deaths: 0, kills: 0, merges: 0, idlePenalties: 0, dread: 0, lessons: 0,
        damageDealt: 0, rewardAvg: 0, lifeRewardAvg: 0,
        actionCounts: nn.zeros(NA), created: Date.now()
    };
};

/** @return {a, p, v} */
function masked(p, m){
    if(m == null) return p;
    let s = 0;
    for(let i = 0; i < p.length; i++){ if(!m[i]) p[i] = 0; s += p[i]; }
    if(s <= 0) return p;
    for(let i = 0; i < p.length; i++) p[i] /= s;
    return p;
}

/** m: optional mask (true = allowed) */
Brain.prototype.act = function(x, temp, greedy, m){
    let acts = this.net.forward(x);
    let out = acts[acts.length - 1];
    let p = masked(nn.softmax(out, NA, $Math.max(0.05, temp)), m);
    let a = greedy ? nn.argmax(p) : nn.sample(p);
    this.stats.decisions++;
    this.stats.actionCounts[a]++;
    return {a: a, p: p, v: out[NA]};
};

Brain.prototype.value = function(x){
    let acts = this.net.forward(x);
    return acts[acts.length - 1][NA];
};

/**
 * n-step advantage actor-critic update over one unit's recent trajectory.
 * traj: [{x, a, r}], bootstrap: value estimate of the state after the last step (0 if terminal).
 */
Brain.prototype.learn = function(traj, bootstrap){
    if(traj.length === 0) return;
    let J = this.job; if(!J.on){ J.on = true; J.avg = this.stats.rewardAvg; }
    // reward normalisation
    for(let i = 0; i < traj.length; i++){
        let r = traj[i].r;
        this.rewardSq = this.rewardSq * 0.999 + 0.001 * r * r;
        J.avg = J.avg * 0.999 + 0.001 * r;
    }
    let scale = 1.0 / $Math.max(0.05, $Math.sqrt(this.rewardSq));
    let G = bootstrap;
    let returns = new Array(traj.length);
    for(let t = traj.length - 1; t >= 0; t--){
        G = $Math.max(-10, $Math.min(10, traj[t].r * scale)) + GAMMA * G;
        returns[t] = G;
    }
    for(let t = 0; t < traj.length; t++){
        let acts = this.net.forward(traj[t].x);
        let out = acts[acts.length - 1];
        let m = traj[t].m;
        let p = masked(nn.softmax(out, NA, 1.0), m);
        let V = out[NA];
        let adv = returns[t] - V;
        adv = $Math.max(-5, $Math.min(5, adv));
        let H = 0;
        for(let i = 0; i < NA; i++) if(p[i] > 1e-9) H -= p[i] * $Math.log(p[i]);
        let d = new Array(NA + 1);
        for(let i = 0; i < NA; i++){
            let logp = $Math.log($Math.max(1e-9, p[i]));
            // policy gradient (minimising -logpi * A) + entropy bonus (minimising -beta*H)
            d[i] = (m != null && !m[i]) ? 0 : (p[i] - (i === traj[t].a ? 1 : 0)) * adv + ENTROPY * p[i] * (logp + H);
        }
        d[NA] = VALUE_COEF * (V - returns[t]);
        this.net.backward(acts, d);
        J.samples++;
    }
    if(this.net.gradCount >= BATCH){
        this.net.step(LR, CLIP);
        J.updates++;
    }
};

/** on the game's thread, after a learning job: its counts go into the statistics */
Brain.prototype.settle = function(){
    let J = this.job, s = this.stats; if(!J.on) return;
    s.samples += J.samples; s.updates += J.updates; s.rewardAvg = J.avg; if(J.updates > 0) this.dirty = true; J.samples = J.updates = 0; J.on = false;
};

Brain.prototype.toJSON = function(){
    return {version: VERSION, domain: this.domain, nin: NIN, actions: ACTIONS, net: this.net.toJSON(),
        rewardSq: this.rewardSq, stats: this.stats};
};

Brain.fromJSON = function(o, domain){
    let b = new Brain(domain);
    if(!o || !o.net) return b;
    if(o.nin !== NIN || o.net.sizes[o.net.sizes.length - 1] !== NA + 1) o = widen(o);
    if(o.nin !== NIN) return b;
    let net = nn.MLP.fromJSON(o.net);
    if(!net) return b;
    b.net = grow(net);
    b.rewardSq = o.rewardSq || 1.0;
    if(o.stats){
        for(let k in o.stats) if(b.stats[k] !== undefined) b.stats[k] = o.stats[k];
        if(!b.stats.actionCounts || b.stats.actionCounts.length !== NA) b.stats.actionCounts = nn.zeros(NA);
    }
    return b;
};

// v18.0: two more neurons in each hidden layer, fed by the newest sense alone (another Oblivion near). For every unit that does not feel it they
// stay at exactly 0, so whatever a brain has learned works as before; oblivion-dread.js practises on their outgoing weights
// v18.3: the same again for "too steep for my guns" and "harm from the fourth dimension" (lessons.js)
const EXTRA = 2, FEELS = [DREAD, CANT, HARM];
function grow(net){
    for(;;){
        let z = net.sizes; if(z.length != 4 || z[0] != NIN) return net; let g = (z[1] - HIDDEN[0]) / EXTRA; if(g != $Math.floor(g) || g < 0 || g >= FEELS.length || z[2] != HIDDEN[1] + g * EXTRA) return net;
        let H1 = z[1] + EXTRA, H2 = z[2] + EXTRA, SI = FEELS[g], wide = $f1;
        let a = wide(net.W[0], z[0], z[1], z[0], H1), c = wide(net.W[1], z[1], z[2], H1, H2), d = wide(net.W[2], z[2], z[3], H2, z[3]);
        for(let k = 0; k < EXTRA; k++){ a[(z[1] + k) * z[0] + SI] = k == 0 ? 1.2 : 4; c[(z[2] + k) * H1 + z[1] + k] = 1.5; }
        let pad = $f2, n = nn.MLP.fromJSON({sizes: [z[0], H1, H2, z[3]], W: [a, c, d], b: [pad(net.b[0], EXTRA), pad(net.b[1], EXTRA), net.b[2].slice()]});
        if(!n) return net; net = n;
    }
}
/** the first of the neurons of the last hidden layer that only this sense feeds, or -1 */
function outlet(net, sense){ let g = FEELS.indexOf(sense); return net.sizes.length == 4 && net.sizes[2] == HIDDEN[1] + FEELS.length * EXTRA ? HIDDEN[1] + g * EXTRA : -1; }

// widen an older brain (fewer sensors and/or actions) in place: sensors are only ever appended and actions are
// matched by name, so everything it learned keeps working. New inputs start with zero weights; each new action starts
// as a copy of the old action closest to it, a little less likely (Hunt/Snipe like Engage, Siege/Seize/Scout/Slip
// like Advance, Guard like Regroup, Upgrade like Support), or with zero weights and a low bias if none is close.
let LIKE = {Hunt: "Engage", Snipe: "Engage", Siege: "Advance", Seize: "Advance", Guard: "Regroup", Scout: "Advance", Slip: "Advance", Upgrade: "Support",
    Climb: "Kite", Dive: "Engage", Angle: "Engage", Dodge: "Retreat", Leave: "Retreat", Return: "Engage", Pounce: "Engage"};
function widen(o){
    let oldActs = o.actions || ACTIONS.slice(0, OLD_NA), ona = oldActs.length, osense = o.nin - ona;
    if(osense <= 0 || osense > NSENSE) return o;
    let sz = o.net.sizes, H1 = sz[1], L = o.net.W.length, onin = o.nin;
    let W0 = o.net.W[0], nW0 = new Array(H1 * NIN).fill(0);
    for(let h = 0; h < H1; h++){
        for(let i = 0; i < osense; i++) nW0[h * NIN + i] = W0[h * onin + i];
        if(osense <= SHIELD && osense > 17) nW0[h * NIN + SHIELD] = 0.7 * W0[h * onin + 17];      // v18.1: a hit on the shield starts out feeling like a hit on the body
        for(let j = 0; j < ona; j++){ let ni = ACTIONS.indexOf(oldActs[j]); if(ni >= 0) nW0[h * NIN + NSENSE + ni] = W0[h * onin + osense + j]; }
    }
    let HL = sz[L - 1], WL = o.net.W[L - 1], bL = o.net.b[L - 1];
    let nWL = new Array((NA + 1) * HL).fill(0), nbL = new Array(NA + 1).fill(0);
    let mean = 0; for(let j = 0; j < ona; j++) mean += bL[j] / ona;
    for(let a = 0; a < NA; a++){
        let j = oldActs.indexOf(ACTIONS[a]), d = 0;
        if(j < 0 && LIKE[ACTIONS[a]] != null){ j = oldActs.indexOf(LIKE[ACTIONS[a]]); d = a >= A.CLIMB ? -1.6 : -0.7; }
        if(j >= 0){ for(let h = 0; h < HL; h++) nWL[a * HL + h] = WL[j * HL + h]; nbL[a] = bL[j] + d; }
        else nbL[a] = mean - 1;
    }
    for(let h = 0; h < HL; h++) nWL[NA * HL + h] = WL[ona * HL + h];
    nbL[NA] = bL[ona];
    let W = o.net.W.slice(), b = o.net.b.slice();
    W[0] = nW0; W[L - 1] = nWL; b[L - 1] = nbL;
    let sizes = sz.slice(); sizes[0] = NIN; sizes[L] = NA + 1;
    let n = Object.assign({}, o, {nin: NIN, version: VERSION, actions: ACTIONS, net: {sizes: sizes, W: W, b: b}});
    if(n.stats && n.stats.actionCounts){
        let c = nn.zeros(NA);
        for(let j = 0; j < ona; j++){ let ni = ACTIONS.indexOf(oldActs[j]); if(ni >= 0) c[ni] = n.stats.actionCounts[j] || 0; }
        n.stats = Object.assign({}, n.stats, {actionCounts: c});
    }
    return n;
}

module.exports = {Brain: Brain, ACTIONS: ACTIONS, A: A, NA: NA, NIN: NIN, NSENSE: NSENSE, DREAD: DREAD, SHIELD: SHIELD, HIGH: HIGH, widen: widen, EXTRA: EXTRA, outlet: outlet, STEEP: STEEP, CANT: CANT, TILT: TILT, ABOVE: ABOVE, OUTSIDE: OUTSIDE, FOURTH: FOURTH, FAR: FAR, HARM: HARM};
function $f1(W, i0, o0, i1, o1){ let r = nn.zeros(i1 * o1); for(let o = 0; o < o0; o++) for(let i = 0; i < i0; i++) r[o * i1 + i] = W[o * i0 + i]; return r; }
function $f2(v, n){ return (v.concat(nn.zeros(n))); }
