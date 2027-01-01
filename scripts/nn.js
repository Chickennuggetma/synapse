// Synapse — tiny neural network library (pure JS, no dependencies).
// Multi-layer perceptron with tanh hidden layers and a linear output layer,
// trained with Adam. Outputs are split by the caller into policy logits + value.

const $Math = Math;
function randn(){
    // Box-Muller
    let u = 0, v = 0;
    while(u === 0) u = $Math.random();
    while(v === 0) v = $Math.random();
    return $Math.sqrt(-2.0 * $Math.log(u)) * $Math.cos(2.0 * $Math.PI * v);
}

function zeros(n){
    let a = new Array(n);
    for(let i = 0; i < n; i++) a[i] = 0;
    return a;
}

function MLP(sizes){
    this.sizes = sizes.slice();
    this.W = [];   // W[l][o * in + i]
    this.b = [];
    for(let l = 0; l < sizes.length - 1; l++){
        let nin = sizes[l], nout = sizes[l + 1];
        // Xavier-ish init; output layer kept small so the starting policy is near-uniform + biases
        let scale = (l === sizes.length - 2 ? 0.1 : 1.0) * $Math.sqrt(1.0 / nin);
        let w = new Array(nin * nout);
        for(let k = 0; k < w.length; k++) w[k] = randn() * scale;
        this.W.push(w);
        this.b.push(zeros(nout));
    }
    this.resetGrads();
    this.resetAdam();
}

MLP.prototype.resetGrads = function(){
    this.gW = this.W.map($f1);
    this.gb = this.b.map($f2);
    this.gradCount = 0;
};

MLP.prototype.resetAdam = function(){
    this.mW = this.W.map($f3);
    this.vW = this.W.map($f4);
    this.mb = this.b.map($f5);
    this.vb = this.b.map($f6);
    this.t = 0;
};

/** Forward pass. Returns array of activations per layer (acts[0] = input). */
MLP.prototype.forward = function(x){
    let acts = [x];
    let cur = x;
    let L = this.W.length;
    // v23.6: most senses are 0 at any moment (and 25 of the 26 "what I did last" inputs always are), so the first layer only adds up the others
    let nz = []; for(let i = 0; i < x.length; i++) if(x[i] !== 0) nz.push(i);
    let K = nz.length;
    for(let l = 0; l < L; l++){
        let nin = this.sizes[l], nout = this.sizes[l + 1];
        let w = this.W[l], b = this.b[l];
        let out = new Array(nout);
        if(l === 0 && L > 1){
            for(let o = 0; o < nout; o++){ let s = b[o], base = o * nin; for(let k = 0; k < K; k++){ let i = nz[k]; s += w[base + i] * x[i]; } out[o] = $Math.tanh(s); }
            acts.push(out); cur = out; continue;
        }
        for(let o = 0; o < nout; o++){
            let s = b[o];
            let base = o * nin;
            for(let i = 0; i < nin; i++) s += w[base + i] * cur[i];
            out[o] = (l < L - 1) ? $Math.tanh(s) : s;
        }
        acts.push(out);
        cur = out;
    }
    return acts;
};

/** Backprop a gradient on the final (linear) outputs, accumulating into gW/gb. */
MLP.prototype.backward = function(acts, dOut){
    let L = this.W.length;
    let delta = dOut, nz = []; for(let i = 0; i < acts[0].length; i++) if(acts[0][i] !== 0) nz.push(i);
    for(let l = L - 1; l >= 0; l--){
        let nin = this.sizes[l], nout = this.sizes[l + 1];
        let w = this.W[l], gw = this.gW[l], gb = this.gb[l];
        let input = acts[l];
        let prev = (l > 0) ? zeros(nin) : null;
        for(let o = 0; o < nout; o++){
            let d = delta[o];
            if(d === 0) continue;
            gb[o] += d;
            let base = o * nin;
            if(prev) for(let i = 0; i < nin; i++){
                gw[base + i] += d * input[i];
                prev[i] += d * w[base + i];
            }else for(let k = 0; k < nz.length; k++){ let i = nz[k]; gw[base + i] += d * input[i]; }
        }
        if(prev){
            // tanh'(z) = 1 - a^2
            for(let i = 0; i < nin; i++){
                let a = input[i];
                prev[i] *= (1 - a * a);
            }
            delta = prev;
        }
    }
    this.gradCount++;
};

/** Apply accumulated gradients with Adam + global-norm clipping. */
MLP.prototype.step = function(lr, clip){
    if(this.gradCount === 0) return;
    let inv = 1.0 / this.gradCount;
    let norm2 = 0;
    for(let l = 0; l < this.W.length; l++){
        let gw = this.gW[l], gb = this.gb[l];
        for(let k = 0; k < gw.length; k++){ gw[k] *= inv; norm2 += gw[k] * gw[k]; }
        for(let k = 0; k < gb.length; k++){ gb[k] *= inv; norm2 += gb[k] * gb[k]; }
    }
    let norm = $Math.sqrt(norm2);
    let scale = (clip > 0 && norm > clip) ? clip / norm : 1.0;
    if(!isFinite(norm)){ this.resetGrads(); return; }

    let b1 = 0.9, b2 = 0.999, eps = 1e-8;
    this.t++;
    let c1 = 1 - $Math.pow(b1, this.t), c2 = 1 - $Math.pow(b2, this.t);
    let upd = $c7(scale, b1, b2, lr, c1, c2, eps);
    for(let l = 0; l < this.W.length; l++){
        upd(this.W[l], this.gW[l], this.mW[l], this.vW[l]);
        upd(this.b[l], this.gb[l], this.mb[l], this.vb[l]);
    }
    this.resetGrads();
    return norm;
};

MLP.prototype.toJSON = function(){
    return {sizes: this.sizes, W: this.W.map($f8), b: this.b.map($f9)};
};

MLP.fromJSON = function(o){
    let net = new MLP(o.sizes);
    for(let l = 0; l < net.W.length; l++){
        if(!o.W[l] || o.W[l].length !== net.W[l].length || o.b[l].length !== net.b[l].length) return null;
        for(let k = 0; k < net.W[l].length; k++) net.W[l][k] = +o.W[l][k] || 0;
        for(let k = 0; k < net.b[l].length; k++) net.b[l][k] = +o.b[l][k] || 0;
    }
    return net;
};

function roundf(v){
    return $Math.round(v * 1e6) / 1e6;
}

function softmax(z, n, temp){
    let mx = -1e30;
    for(let i = 0; i < n; i++) if(z[i] > mx) mx = z[i];
    let p = new Array(n);
    let s = 0;
    for(let i = 0; i < n; i++){ p[i] = $Math.exp((z[i] - mx) / temp); s += p[i]; }
    for(let i = 0; i < n; i++) p[i] /= s;
    return p;
}

function sample(p){
    let r = $Math.random(), acc = 0;
    for(let i = 0; i < p.length; i++){
        acc += p[i];
        if(r <= acc) return i;
    }
    return p.length - 1;
}

function argmax(p){
    let best = 0;
    for(let i = 1; i < p.length; i++) if(p[i] > p[best]) best = i;
    return best;
}

module.exports = {MLP: MLP, softmax: softmax, sample: sample, argmax: argmax, zeros: zeros};
function $f1(w){ return (zeros(w.length)); }
function $f2(b){ return (zeros(b.length)); }
function $f3(w){ return (zeros(w.length)); }
function $f4(w){ return (zeros(w.length)); }
function $f5(b){ return (zeros(b.length)); }
function $f6(b){ return (zeros(b.length)); }
function $c7(scale, b1, b2, lr, c1, c2, eps){ return (p, g, m, v) => {
        for(let k = 0; k < p.length; k++){
            let gk = g[k] * scale;
            m[k] = b1 * m[k] + (1 - b1) * gk;
            v[k] = b2 * v[k] + (1 - b2) * gk * gk;
            p[k] -= lr * (m[k] / c1) / ($Math.sqrt(v[k] / c2) + eps);
        }
    }; }
function $f8(w){ return (w.map(roundf)); }
function $f9(b){ return (b.map(roundf)); }
