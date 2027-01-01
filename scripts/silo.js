// v4.2: Payload Silo and Silo Unloader.
// The silo swallows block payloads (any size) and keeps a count per block type, up to 250,000 tiles of block area
// (a 500x500 area). Stored blocks are kept as types only (fresh blocks come back out). Since v4.3 it also stores units,
// each with its own health and shield, so a silo can't be used to heal them. The Silo Unloader, placed next to a silo,
// hands out the block or unit type it is set to, one at a time, through its front.
const $Math = Math, $Vars = Vars;
const SILO_CAP = 500 * 500;
let STORE = {};    // silo pos -> {counts: {blockName: n}, area: n}

function storeOf(b){
    let k = b.pos();
    return STORE[k] || (STORE[k] = {counts: {}, units: {}, area: 0});
}
function areaOf(block){ return block.size * block.size; }
function unitArea(type){ let s = $Math.max(1, $Math.ceil(type.hitSize / 8)); return s * s; }
function payArea(p){ return p instanceof UnitPayload ? unitArea(p.unit.type) : areaOf(p.block()); }

Events.on(EventType.ContentInitEvent, () => {
    return $t1();
});

module.exports = {store: STORE};
function $t1(){ try{ return $b1(); }catch(e){
        Log.err("[Synapse] payload silo: " + e);
    } }
function $b1(){
        let silo = $Vars.content.block("synapse-payload-silo");
        let unl = $Vars.content.block("synapse-silo-unloader");
        if(silo == null || unl == null) return;

        silo.addBar("synapse-stored", func($f2));

        silo.buildType = prov($c3(silo));

        let silosNear = $c4(silo);
        let stored = $f5;
        let countNear = $c6(silosNear, stored);

        unl.buildType = prov($c7(unl, silosNear, countNear));
    }
function $f2(e){ return (new Bar(
            prov($c8(e)),
            prov($f9),
            floatp($c10(e)))); }
function $c3(silo){ return () => extend(PayloadVoid.PayloadVoidBuild, silo, {
            acceptPayload(source, payload){
                return this.payload == null && (payload instanceof BuildPayload || payload instanceof UnitPayload)
                    && storeOf(this).area + payArea(payload) <= SILO_CAP;
            },
            acceptUnitPayload(unit){ return storeOf(this).area + unitArea(unit.type) <= SILO_CAP; },
            updateTile(){
                if(this.payload == null) return;
                if(this.moveInPayload(false)){
                    let st = storeOf(this), p = this.payload;
                    if(p instanceof UnitPayload){
                        let u = p.unit, n = u.type.name;
                        (st.units[n] || (st.units[n] = [])).push([u.health, u.shield]);
                        st.area += unitArea(u.type);
                    }else{
                        let b = p.block();
                        st.counts[b.name] = (st.counts[b.name] || 0) + 1;
                        st.area += areaOf(b);
                    }
                    this.payload = null;
                    Fx.producesmoke.at(this.x, this.y);
                }
            },
            onRemoved(){ delete STORE[this.pos()]; this.super$onRemoved(); },
            version(){ return 2; },
            write(w){
                this.super$write(w);
                let c = storeOf(this).counts, names = Object.keys(c).filter($c11(c));
                w.i(names.length);
                names.forEach($c12(w, c));
                let us = storeOf(this).units, un = Object.keys(us).filter($c13(us));
                w.i(un.length);
                un.forEach($c14(w, us));
            },
            read(r, revision){
                this.super$read(r, revision);
                let st = {counts: {}, units: {}, area: 0};
                if(revision >= 1){
                    let n = r.i();
                    for(let i = 0; i < n; i++){
                        let name = r.str(), cnt = r.i(), b = $Vars.content.block(name);
                        if(b == null) continue;
                        st.counts[name] = cnt; st.area += areaOf(b) * cnt;
                    }
                }
                if(revision >= 2){
                    let n = r.i();
                    for(let i = 0; i < n; i++){
                        let name = r.str(), cnt = r.i(), t = $Vars.content.unit(name), list = [];
                        for(let j = 0; j < cnt; j++) list.push([r.f(), r.f()]);
                        if(t == null) continue;
                        st.units[name] = list; st.area += unitArea(t) * cnt;
                    }
                }
                STORE[this.pos()] = st;
            }
        }); }
function $c4(silo){ return b => {
            let out = [];
            b.proximity.each(cons($c15(silo, out)));
            return out;
        }; }
function $f5(s, c){ return (c instanceof UnitType ? (storeOf(s).units[c.name] || []).length : (storeOf(s).counts[c.name] || 0)); }
function $c6(silosNear, stored){ return (b, c) => {
            let n = 0;
            silosNear(b).forEach(s => n += stored(s, c));
            return n;
        }; }
function $c7(unl, silosNear, countNear){ return () => extend(PayloadSource.PayloadSourceBuild, unl, {
            buildConfiguration(table){
                let self = this;
                let seen = {}, list = new Seq();
                let units = new Seq();
                silosNear(this).forEach($c16(seen, list, units));
                if(list.isEmpty() && units.isEmpty()){
                    table.table(Styles.black6, cons(t => t.add(silosNear(this).length == 0 ? "Place next to a Payload Silo" : "The silo is empty").pad(8)));
                    return;
                }
                list.sort(floatf($f17)); units.sort(floatf($f18));
                list.addAll(units);
                ItemSelection.buildTable(unl, table, list, prov($c19(self)), cons($c20(self)), unl.selectionRows, unl.selectionColumns);
                table.row();
                table.label(prov($c21(self, countNear))).pad(4);
            },
            config(){ return this.unit != null ? this.unit : this.configBlock; },
            updateTile(){
                if(this.payload == null){
                    this.scl = 0;
                    let b = this.configBlock, ut = this.unit;
                    if(ut != null){
                        let src = silosNear(this).find($c22(ut));
                        if(src != null){
                            let st = storeOf(src), h = st.units[ut.name].pop();
                            st.area -= unitArea(ut);
                            let u = ut.create(this.team);
                            u.health = h[0]; u.shield = h[1];
                            this.payload = new UnitPayload(u);
                            this.payVector.setZero();
                            this.payRotation = this.rotdeg();
                        }
                    }else if(b != null){
                        let src = silosNear(this).find($c23(b));
                        if(src != null){
                            let st = storeOf(src);
                            st.counts[b.name]--; st.area -= areaOf(b);
                            this.payload = new BuildPayload(b, this.team);
                            this.payVector.setZero();
                            this.payRotation = this.rotdeg();
                        }
                    }
                }
                this.scl = Mathf.lerpDelta(this.scl, 1, 0.1);
                if(this.payload != null) this.moveOutPayload();
            }
        }); }
function $c8(e){ return () => "Stored: " + $Math.round(storeOf(e).area) + " / " + SILO_CAP + " tiles"; }
function $f9(){ return (Pal.items); }
function $c10(e){ return () => storeOf(e).area / SILO_CAP; }
function $c11(c){ return n => c[n] > 0; }
function $c12(w, c){ return n => { w.str(n); w.i(c[n]); }; }
function $c13(us){ return n => us[n].length > 0; }
function $c14(w, us){ return n => { w.str(n); w.i(us[n].length); us[n].forEach($c24(w)); }; }
function $c15(silo, out){ return o => { if(o.block == silo && out.indexOf(o) < 0) out.push(o); }; }
function $c16(seen, list, units){ return s => {
                    let c = storeOf(s).counts, us = storeOf(s).units;
                    for(let name in c){
                        if(c[name] > 0 && !seen[name]){ let b = $Vars.content.block(name); if(b != null){ seen[name] = true; list.add(b); } }
                    }
                    for(let name in us){
                        if(us[name].length > 0 && !seen["u:" + name]){ let t = $Vars.content.unit(name); if(t != null){ seen["u:" + name] = true; units.add(t); } }
                    }
                }; }
function $f17(b){ return (b.id); }
function $f18(u){ return (u.id); }
function $c19(self){ return () => self.config(); }
function $c20(self){ return b => self.configure(b); }
function $c21(self, countNear){ return () => { let c = self.config(); return c == null ? "" : c.localizedName + ": " + countNear(self, c) + " stored"; }; }
function $c22(ut){ return s => (storeOf(s).units[ut.name] || []).length > 0; }
function $c23(b){ return s => (storeOf(s).counts[b.name] || 0) > 0; }
function $c24(w){ return h => { w.f(h[0]); w.f(h[1]); }; }
