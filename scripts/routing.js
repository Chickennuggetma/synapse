// v14.36: higher-tier sorters, inverted sorters, overflow gates and underflow gates (tools/gen_v147.py writes their json and
// sprites). They are instant like the vanilla ones, so instead of more speed they allow more consecutive instant transfers:
// Hyper 4, Arc 8, Quantum 16 in a row (block.maxConsecutive). Vanilla only shows maxConsecutive - its sorters / gates
// refuse any instant -> instant -> instant chain. Here a counter of the instant blocks on the current call stack replaces
// that rule: an item may be passed on to another instant block while fewer than maxConsecutive are already handling it.
// The blocks are created here, before the json (no "type") fills them.
const $Mathf = Mathf, $Time = Time;
(function(){
const D = {d: 0};
const ok = (b, lim) => b != null && (!b.block.instantTransfer || D.d < lim);
let made = [];

function sorter(name, invert){
    let blk = extend(Sorter, name, {});
    blk.invert = invert;
    blk.buildType = prov($c1(blk));
    made.push(blk);
    return blk;
}

// v14.36.1: vanilla OverflowGate.acceptItem asks the chosen target to accept the item a second time after getTileTarget
// already did, and handleItem walks the whole chain again. In a chain that doubles the work at every gate: 16 gates =
// ~65,000 calls per item per tick (the lag users saw; vanilla never notices because its chains stop at 2). Here
// getTileTarget's result is trusted (every target it returns has already accepted the item), and handleItem reuses the
// decision acceptItem made in the same tick (same source, item and Time.time) - linear in the chain length.
function gate(name, invert){
    let blk = extend(OverflowGate, name, {});
    blk.invert = invert;
    blk.buildType = prov($c2(blk));
    made.push(blk);
    return blk;
}

["hyper", "arc", "quantum"].forEach(t => {
    sorter(t + "-sorter", false); sorter(t + "-inverted-sorter", true);
    gate(t + "-overflow-gate", false); gate(t + "-underflow-gate", true);
});
module.exports = {sorter: sorter, gate: gate, blocks: made, depth: D};
function $c1(blk){ return () => extend(Sorter.SorterBuild, blk, {
        _c: null, _fb: -1, _chk: false,
        getTileTarget(item, source, flip){
            this._fb = -1; this._chk = false;
            let dir = source.relativeTo(this.tile.x, this.tile.y);
            if(dir == -1) return null;
            let lim = blk.maxConsecutive, to;
            if(((item == this.sortItem) != blk.invert) == this.enabled){
                to = this.nearby(dir);
                if(!ok(to, lim)) return null;
            }else{
                let a = this.nearby($Mathf.mod(dir - 1, 4)), b = this.nearby($Mathf.mod(dir + 1, 4));
                let ac = ok(a, lim) && a.acceptItem(this, item), bc = ok(b, lim) && b.acceptItem(this, item);
                this._chk = true;
                if(ac && !bc) to = a;
                else if(bc && !ac) to = b;
                else if(!bc) return null;
                else{
                    to = (this.rotation & (1 << dir)) == 0 ? a : b;
                    if(flip) this.rotation ^= (1 << dir); else this._fb = 1 << dir;
                }
            }
            return to;
        },
        // v14.36.1: the target is asked once (vanilla asks again after getTileTarget) and handleItem reuses the decision
        acceptItem(source, item){
            D.d++;
            try{
                let to = this.getTileTarget(item, source, false);
                let okay = to != null && to.team == this.team && (this._chk || to.acceptItem(this, item));
                this._c = okay ? [source, item, $Time.time, to, this._fb] : null;
                return okay;
            }finally{ D.d--; }
        },
        handleItem(source, item){
            D.d++;
            try{
                let c = this._c, to;
                if(c != null && c[0] == source && c[1] == item && c[2] == $Time.time){
                    to = c[3];
                    if(c[4] >= 0) this.rotation ^= c[4];
                }else to = this.getTileTarget(item, source, true);
                this._c = null;
                if(to != null) to.handleItem(this, item);
            }finally{ D.d--; }
        }
    }); }
function $c2(blk){ return () => extend(OverflowGate.OverflowGateBuild, blk, {
        _c: null, _fb: -1,
        getTileTarget(item, src, flip){
            this._fb = -1;
            let from = this.relativeToEdge(src.tile);
            if(from == -1) return null;
            let lim = blk.maxConsecutive;
            let to = this.nearby((from + 2) % 4);
            let canForward = to != null && to.team == this.team && ok(to, lim) && to.acceptItem(this, item);
            let inv = blk.invert == this.enabled;
            if(!canForward || inv){
                let a = this.nearby($Mathf.mod(from - 1, 4)), b = this.nearby($Mathf.mod(from + 1, 4));
                let ac = ok(a, lim) && a.team == this.team && a.acceptItem(this, item);
                let bc = ok(b, lim) && b.team == this.team && b.acceptItem(this, item);
                if(!ac && !bc) return inv && canForward ? to : null;
                if(ac && !bc) to = a;
                else if(bc && !ac) to = b;
                else{
                    to = (this.rotation & (1 << from)) == 0 ? a : b;
                    if(flip) this.rotation ^= (1 << from); else this._fb = 1 << from;
                }
            }
            return to;
        },
        acceptItem(source, item){
            D.d++;
            try{
                let to = this.getTileTarget(item, source, false);
                this._c = to == null ? null : [source, item, $Time.time, to, this._fb];
                return to != null;
            }finally{ D.d--; }
        },
        handleItem(source, item){
            D.d++;
            try{
                let c = this._c, to;
                if(c != null && c[0] == source && c[1] == item && c[2] == $Time.time){
                    to = c[3];
                    if(c[4] >= 0) this.rotation ^= c[4];
                }else to = this.getTileTarget(item, source, true);
                this._c = null;
                if(to != null) to.handleItem(this, item);
            }finally{ D.d--; }
        }
    }); }
})();
