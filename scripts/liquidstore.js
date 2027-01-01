// v14.44: Liquid Vault (3x3) - stores every liquid at once, each up to liquidCapacity, and never outputs on its own -
// and the Liquid Unloader (1x1), which draws a chosen liquid out of an adjacent vault / tank / container into its other
// neighbours. Art: tools/gen_v159.py; stats in content/blocks/liquid-vault.hjson and liquid-unloader.hjson (no "type").
const $Vars = Vars, $Math = Math, $Draw = Draw;
(function(){
const CFG = {};      // unloader build id -> liquid id (JS map: the Cons2 receives the Java-wrapped build)
function stored(b){                 // liquids held by b, most first
    let out = [];
    $Vars.content.liquids().each(cons($c1(b, out)));
    out.sort($f2);
    return out;
}

let vault = extend(Block, "liquid-vault", {
    setBars(){
        this.super$setBars();
        this.removeBar("liquid");
        for(let k = 0; k < 4; k++){
            let i = k;
            this.addBar("mix" + i, func($c3(i)));
        }
    }
});
vault.buildType = prov(() => extend(Building, {
    acceptLiquid(source, liquid){ return true; },              // moveLiquid caps the flow at what still fits of that liquid
    handleLiquid(source, liquid, amount){ this.liquids.add(liquid, $Math.max(0, $Math.min(amount, this.block.liquidCapacity - this.liquids.get(liquid)))); },
    draw(){
        this.super$draw();
        try{
            let s = stored(this);
            if(s.length == 0) return;
            s.sort($f4);
            const W = 58 / 4, H = 50 / 4;                       // the sight window in world units (sprite px / 4)
            let w = W / s.length;
            for(let i = 0; i < s.length; i++){
                let f = $Math.min(1, s[i][1] / this.block.liquidCapacity), h = H * f;
                $Draw.color(s[i][0].color, 1);
                Fill.rect(this.x - W / 2 + w * (i + 0.5), this.y - H / 2 + h / 2, w - 0.5, h);
                $Draw.color(Tmp.c1.set(s[i][0].color).lerp(Color.white, 0.45), 1);          // a bright surface line (dark oil still reads)
                Fill.rect(this.x - W / 2 + w * (i + 0.5), this.y - H / 2 + h - 0.25, w - 0.5, 0.5);
            }
            $Draw.reset();
        }catch(e){ $Draw.reset(); }
    }
}));

let unl = extend(Block, "liquid-unloader", {});
unl.config(Liquid, new Cons2({get: (b, l) => { CFG[b.id] = l.id; }}));
unl.configClear(cons(b => { delete CFG[b.id]; }));
let center = null;
Events.on(EventType.ClientLoadEvent, () => { center = Core.atlas.find("synapse-liquid-unloader-center"); });
function isSource(o){ return o != null && o.block == vault; }
function chosen(b){ let id = CFG[b.id]; return id == null ? null : $Vars.content.liquid(id); }
unl.buildType = prov(() => extend(Building, {
    acceptLiquid(source, liquid){ return false; },
    updateTile(){
        try{
            let l = chosen(this), prox = this.proximity;
            // what to draw: the chosen liquid, or (none chosen) the most plentiful liquid in the neighbouring sources
            if(l == null){
                let best = 0;
                for(let i = 0; i < prox.size; i++){ let o = prox.get(i); if(!isSource(o)) continue;
                    let s = stored(o); if(s.length > 0 && s[0][1] > best){ best = s[0][1]; l = s[0][0]; } }
            }
            let cur = this.liquids.current(), have = this.liquids.currentAmount();
            if(l != null && (have < 0.01 || cur == l)){
                let cap = this.block.liquidCapacity, room = cap - this.liquids.get(l), rate = 12 * this.edelta();
                for(let i = 0; i < prox.size && room > 0.01; i++){
                    let o = prox.get(i); if(!isSource(o)) continue;
                    let take = $Math.min(room, rate, o.liquids.get(l));
                    if(take <= 0) continue;
                    o.liquids.remove(l, take); this.liquids.add(l, take); room -= take;
                }
            }
            // push what it holds into every neighbour that isn't a source
            cur = this.liquids.current();
            if(this.liquids.currentAmount() > 0.01){
                for(let i = 0; i < prox.size; i++){
                    let o = prox.get(i);
                    if(o == null || isSource(o) || o.block == unl || !o.acceptLiquid(this, cur)) continue;
                    this.moveLiquid(o, cur);
                }
            }
        }catch(e){}
    },
    draw(){
        this.super$draw();
        let l = chosen(this);
        if(l != null && center != null){ $Draw.color(l.color); $Draw.rect(center, this.x, this.y); $Draw.color(); }
    },
    buildConfiguration(table){
        let self = this;
        ItemSelection.buildTable(this.block, table, $Vars.content.liquids().select(boolf($f5)), prov($c6(self)), cons($c7(self)), false);
    },
    config(){ return chosen(this); },
    write(w){ this.super$write(w); let id = CFG[this.id]; w.s(id == null ? -1 : id); },
    read(r, rev){ this.super$read(r, rev); let v = r.s(); if(v >= 0) CFG[this.id] = v; else delete CFG[this.id]; }
}));

module.exports = {vault: vault, unloader: unl, cfg: CFG};
function $c1(b, out){ return l => { let a = b.liquids.get(l); if(a > 0.01) out.push([l, a]); }; }
function $f2(x, y){ return (y[1] - x[1]); }
function $c3(i){ return b => new Bar(
                prov($c8(b, i)),
                prov($c9(b, i)),
                floatp($c10(b, i))); }
function $f4(x, y){ return (x[0].id - y[0].id); }
function $f5(l){ return (!l.isHidden()); }
function $c6(self){ return () => chosen(self); }
function $c7(self){ return l => self.configure(l); }
function $c8(b, i){ return () => { let s = stored(b); return s.length > i ? s[i][0].localizedName + " " + $Math.round(s[i][1]) : (i == 0 ? Core.bundle.get("synapse.liquidvault.empty", "Empty") : "-"); }; }
function $c9(b, i){ return () => { let s = stored(b); return s.length > i ? s[i][0].color : Color.gray; }; }
function $c10(b, i){ return () => { let s = stored(b); return s.length > i ? s[i][1] / b.block.liquidCapacity : 0; }; }
})();
