// v4.2: Payload Silo and Silo Unloader.
// The silo swallows block payloads (any size) and keeps a count per block type, up to 250,000 tiles of block area
// (a 500x500 area). Stored blocks are kept as types only (fresh blocks come back out). Since v4.3 it also stores units,
// each with its own health and shield, so a silo can't be used to heal them. The Silo Unloader, placed next to a silo,
// hands out the block or unit type it is set to, one at a time, through its front.
const SILO_CAP = 500 * 500;
let STORE = {};    // silo pos -> {counts: {blockName: n}, area: n}

function storeOf(b){
    let k = b.pos();
    return STORE[k] || (STORE[k] = {counts: {}, units: {}, area: 0});
}
function areaOf(block){ return block.size * block.size; }
function unitArea(type){ let s = Math.max(1, Math.ceil(type.hitSize / 8)); return s * s; }
function payArea(p){ return p instanceof UnitPayload ? unitArea(p.unit.type) : areaOf(p.block()); }

Events.on(EventType.ContentInitEvent, () => {
    try{
        let silo = Vars.content.block("synapse-payload-silo");
        let unl = Vars.content.block("synapse-silo-unloader");
        if(silo == null || unl == null) return;

        silo.addBar("synapse-stored", func(e => new Bar(
            prov(() => "Stored: " + Math.round(storeOf(e).area) + " / " + SILO_CAP + " tiles"),
            prov(() => Pal.items),
            floatp(() => storeOf(e).area / SILO_CAP))));

        silo.buildType = prov(() => extend(PayloadVoid.PayloadVoidBuild, silo, {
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
                let c = storeOf(this).counts, names = Object.keys(c).filter(n => c[n] > 0);
                w.i(names.length);
                names.forEach(n => { w.str(n); w.i(c[n]); });
                let us = storeOf(this).units, un = Object.keys(us).filter(n => us[n].length > 0);
                w.i(un.length);
                un.forEach(n => { w.str(n); w.i(us[n].length); us[n].forEach(h => { w.f(h[0]); w.f(h[1]); }); });
            },
            read(r, revision){
                this.super$read(r, revision);
                let st = {counts: {}, units: {}, area: 0};
                if(revision >= 1){
                    let n = r.i();
                    for(let i = 0; i < n; i++){
                        let name = r.str(), cnt = r.i(), b = Vars.content.block(name);
                        if(b == null) continue;
                        st.counts[name] = cnt; st.area += areaOf(b) * cnt;
                    }
                }
                if(revision >= 2){
                    let n = r.i();
                    for(let i = 0; i < n; i++){
                        let name = r.str(), cnt = r.i(), t = Vars.content.unit(name), list = [];
                        for(let j = 0; j < cnt; j++) list.push([r.f(), r.f()]);
                        if(t == null) continue;
                        st.units[name] = list; st.area += unitArea(t) * cnt;
                    }
                }
                STORE[this.pos()] = st;
            }
        }));

        let silosNear = b => {
            let out = [];
            b.proximity.each(cons(o => { if(o.block == silo && out.indexOf(o) < 0) out.push(o); }));
            return out;
        };
        let stored = (s, c) => c instanceof UnitType ? (storeOf(s).units[c.name] || []).length : (storeOf(s).counts[c.name] || 0);
        let countNear = (b, c) => {
            let n = 0;
            silosNear(b).forEach(s => n += stored(s, c));
            return n;
        };

        unl.buildType = prov(() => extend(PayloadSource.PayloadSourceBuild, unl, {
            buildConfiguration(table){
                let self = this;
                let seen = {}, list = new Seq();
                let units = new Seq();
                silosNear(this).forEach(s => {
                    let c = storeOf(s).counts, us = storeOf(s).units;
                    for(let name in c){
                        if(c[name] > 0 && !seen[name]){ let b = Vars.content.block(name); if(b != null){ seen[name] = true; list.add(b); } }
                    }
                    for(let name in us){
                        if(us[name].length > 0 && !seen["u:" + name]){ let t = Vars.content.unit(name); if(t != null){ seen["u:" + name] = true; units.add(t); } }
                    }
                });
                if(list.isEmpty() && units.isEmpty()){
                    table.table(Styles.black6, cons(t => t.add(silosNear(this).length == 0 ? "Place next to a Payload Silo" : "The silo is empty").pad(8)));
                    return;
                }
                list.sort(floatf(b => b.id)); units.sort(floatf(u => u.id));
                list.addAll(units);
                ItemSelection.buildTable(unl, table, list, prov(() => self.config()), cons(b => self.configure(b)), unl.selectionRows, unl.selectionColumns);
                table.row();
                table.label(prov(() => { let c = self.config(); return c == null ? "" : c.localizedName + ": " + countNear(self, c) + " stored"; })).pad(4);
            },
            config(){ return this.unit != null ? this.unit : this.configBlock; },
            updateTile(){
                if(this.payload == null){
                    this.scl = 0;
                    let b = this.configBlock, ut = this.unit;
                    if(ut != null){
                        let src = silosNear(this).find(s => (storeOf(s).units[ut.name] || []).length > 0);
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
                        let src = silosNear(this).find(s => (storeOf(s).counts[b.name] || 0) > 0);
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
        }));
    }catch(e){
        Log.err("[Synapse] payload silo: " + e);
    }
});

module.exports = {store: STORE};
