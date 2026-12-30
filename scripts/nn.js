// Synapse — tiny neural network library (pure JS, no dependencies).
// Multi-layer perceptron with tanh hidden layers and a linear output layer,
// trained with Adam. Outputs are split by the caller into policy logits + value.

function randn(){
    // Box-Muller
    let u = 0, v = 0;
    while(u === 0) u = Math.random();
    while(v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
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
        let scale = (l === sizes.length - 2 ? 0.1 : 1.0) * Math.sqrt(1.0 / nin);
        let w = new Array(nin * nout);
        for(let k = 0; k < w.length; k++) w[k] = randn() * scale;
        this.W.push(w);
        this.b.push(zeros(nout));
    }
    this.resetGrads();
    this.resetAdam();
}

MLP.prototype.resetGrads = function(){
    this.gW = this.W.map(w => zeros(w.length));
    this.gb = this.b.map(b => zeros(b.length));
    this.gradCount = 0;
};

MLP.prototype.resetAdam = function(){
    this.mW = this.W.map(w => zeros(w.length));
    this.vW = this.W.map(w => zeros(w.length));
    this.mb = this.b.map(b => zeros(b.length));
    this.vb = this.b.map(b => zeros(b.length));
    this.t = 0;
};

/** Forward pass. Returns array of activations per layer (acts[0] = input). */
MLP.prototype.forward = function(x){
    let acts = [x];
    let cur = x;
    let L = this.W.length;
    for(let l = 0; l < L; l++){
        let nin = this.sizes[l], nout = this.sizes[l + 1];
        let w = this.W[l], b = this.b[l];
        let out = new Array(nout);
        for(let o = 0; o < nout; o++){
            let s = b[o];
            let base = o * nin;
            for(let i = 0; i < nin; i++) s += w[base + i] * cur[i];
            out[o] = (l < L - 1) ? Math.tanh(s) : s;
        }
        acts.push(out);
        cur = out;
    }
    return acts;
};

/** Backprop a gradient on the final (linear) outputs, accumulating into gW/gb. */
MLP.prototype.backward = function(acts, dOut){
    let L = this.W.length;
    let delta = dOut;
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
            for(let i = 0; i < nin; i++){
                gw[base + i] += d * input[i];
                if(prev) prev[i] += d * w[base + i];
            }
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
    let norm = Math.sqrt(norm2);
    let scale = (clip > 0 && norm > clip) ? clip / norm : 1.0;
    if(!isFinite(norm)){ this.resetGrads(); return; }

    let b1 = 0.9, b2 = 0.999, eps = 1e-8;
    this.t++;
    let c1 = 1 - Math.pow(b1, this.t), c2 = 1 - Math.pow(b2, this.t);
    let upd = (p, g, m, v) => {
        for(let k = 0; k < p.length; k++){
            let gk = g[k] * scale;
            m[k] = b1 * m[k] + (1 - b1) * gk;
            v[k] = b2 * v[k] + (1 - b2) * gk * gk;
            p[k] -= lr * (m[k] / c1) / (Math.sqrt(v[k] / c2) + eps);
        }
    };
    for(let l = 0; l < this.W.length; l++){
        upd(this.W[l], this.gW[l], this.mW[l], this.vW[l]);
        upd(this.b[l], this.gb[l], this.mb[l], this.vb[l]);
    }
    this.resetGrads();
    return norm;
};

MLP.prototype.toJSON = function(){
    return {sizes: this.sizes, W: this.W.map(w => w.map(roundf)), b: this.b.map(b => b.map(roundf))};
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
    return Math.round(v * 1e6) / 1e6;
}

function softmax(z, n, temp){
    let mx = -1e30;
    for(let i = 0; i < n; i++) if(z[i] > mx) mx = z[i];
    let p = new Array(n);
    let s = 0;
    for(let i = 0; i < n; i++){ p[i] = Math.exp((z[i] - mx) / temp); s += p[i]; }
    for(let i = 0; i < n; i++) p[i] /= s;
    return p;
}

function sample(p){
    let r = Math.random(), acc = 0;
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
