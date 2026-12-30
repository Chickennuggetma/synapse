// v16.1: EXODUS PADS (12x12). The launch pad takes every item and liquid at once, units and power, and sends them to an Exodus Landing Pad: in the
// sector you pick (campaign), or on the same map. Shipments to another sector are kept in the game's settings under that sector until a
// landing pad there has room for them.
(function(){
const SMAX = 24, PMAX = 400000, USE = 100, WAIT = 1800, KEY = "synapse-cargo-", KINDS = ["Items", "Liquids", "Units", "Power"], MODES = ["By hand", "When full", "Every 30 s"];
let pads = {}, STAT = {sent: 0, landed: 0};
const num = v => v >= 1e6 ? Math.round(v / 1e5) / 10 + "m" : v >= 1e4 ? Math.round(v / 1000) + "k" : "" + Math.round(v);
const secKey = s => KEY + s.planet.name + "-" + s.id, here = () => Vars.state.isCampaign() ? Vars.state.rules.sector : null;
function sectorOf(d){ if(!d) return null; let i = d.lastIndexOf(":"), p = Vars.content.planet(d.substring(0, i)); return p == null ? null : p.sectors.get(+d.substring(i + 1)); }
const list = k => { try{ return JSON.parse(String(Core.settings.getString(k, "[]"))); }catch(e){ return []; } }, put = (k, l) => { if(l.length == 0) Core.settings.remove(k); else Core.settings.put(k, JSON.stringify(l)); };
// units travel as a note of what they are
const canGo = u => !u.dead && !u.isPlayer() && !u.spawnedByCore && u.type.allowedInPayloads !== false && String(u.type.name) != "synapse-vehicle" && !u.type.hidden && !(u.type instanceof MissileUnitType);
const pack = u => { let e = []; Vars.content.statusEffects().each(cons(s => { if(s.permanent && u.hasEffect(s)) e.push(String(s.name)); })); return {t: String(u.type.name), h: u.health / u.maxHealth, s: u.shield, i: u.stack.amount > 0 ? String(u.stack.item.name) : null, n: u.stack.amount, e: e}; };
function unpack(d, team, x, y){
    let t = Vars.content.unit(d.t); if(t == null) return; let u = t.create(team); u.set(x, y); u.rotation = 90; u.health = u.maxHealth * d.h; u.shield = d.s || 0; if(d.i != null){ let i = Vars.content.item(d.i); if(i != null) u.stack.set(i, d.n); } (d.e || []).forEach(n => { let s = Vars.content.statusEffect(n); if(s != null) u.apply(s, 1e9); }); u.add(); Fx.unitDrop.at(x, y); }
const empty = c => c.items.length == 0 && c.liquids.length == 0 && c.units.length == 0 && !(c.power > 1);
const podR = () => Core.atlas.find("synapse-exodus-pod");
function flame(x, y, a, rad, rot){ Draw.z(Layer.effect + 0.001); Draw.color(Pal.engine); Draw.alpha(a); for(let i = 0; i < 4; i++) Drawf.tri(x, y, 18, 75 * rad, i * 90 + rot + 45); Draw.color(); }
function podAt(x, y, sc, a, rot, sh){ let r = podR(), w = r.width * r.scl() * sc, h = r.height * r.scl() * sc; Draw.z(Layer.weather - 1); Draw.color(); Draw.alpha(a); Draw.rect(r, x, y, w, h, rot); Draw.z(Layer.flyingUnit + 1); Draw.color(0, 0, 0, 0.22 * a); Draw.rect(r, x - sh * 0.7, y - sh * 0.7, w, h, rot); Draw.reset(); }
const launchFx = new Effect(150, 700, cons(e => { let f = e.fin(), a = Interp.pow5Out.apply(1 - f), y = e.y + Interp.pow5In.apply(f) * 260; flame(e.x, y, a, 0.3 + e.fslope(), f * 60); podAt(e.x, y, 1 + (1 - a) * 1.3, a, f * 60, Interp.pow3In.apply(f) * 250); }));

function base(name, landing){
    let b = extend(Block, name, {setBars(){ this.super$setBars(); try{ this.removeBar("items"); this.removeBar("liquid"); this.removeBar("power"); }catch(e){}
        this.addBar("items", func(o => new Bar(prov(() => "Items: " + num(o.items.total())), prov(() => Pal.items), floatp(() => o.fill(0))))); this.addBar("liquids", func(o => new Bar(prov(() => "Liquids: " + num(o.fluid())), prov(() => Liquids.cryofluid.color), floatp(() => o.fill(1)))));
        if(!landing) this.addBar("units", func(o => new Bar(prov(() => "Units: " + o.st().u.length + "/" + SMAX), prov(() => Pal.heal), floatp(() => o.fill(2))))); this.addBar("power", func(o => new Bar(prov(() => "Power: " + num(o.stored())), prov(() => Pal.power), floatp(() => o.fill(3)))));
        this.addBar("time", func(o => new Bar(prov(() => o.saying()), prov(() => Pal.ammo), floatp(() => landing ? o.st().arr : Math.min(1, o.st().t / WAIT))))); }});
    b.update = b.solid = b.hasItems = b.hasLiquids = b.hasPower = b.destructible = b.configurable = b.saveConfig = true; b.canOverdrive = false; b.liquidCapacity = 20000; b.itemCapacity = 2000; b.group = BlockGroup.transportation; b.priority = TargetPriority.base; return b;
}
// ---------------------------------------------------------------- the launch pad
let up = base("exodus-launch-pad", false); up.acceptsPayload = true; up.consumePower(USE);
up.config(java.lang.String, new Cons2({get: (b, v) => { b.parse(v); }})); up.config(java.lang.Integer, new Cons2({get: (b, v) => { if(v == 1) b.launchNow(); }}));
up.buildType = prov(() => { let S = {t: 0, u: [], p: 0, bits: 15, mode: 1, d: "", say: "", tk: 0, w: {}}; return extend(Building, {
    st(){ return S; }, parse(v){ let a = String(v).split("|"); S.bits = +a[0]; S.mode = +a[1]; S.d = a[2] || ""; }, str(){ return String(S.bits + "|" + S.mode + "|" + S.d); }, config(){ return this.str(); }, stored(){ return S.p; }, saying(){ return S.say; },
    fluid(){ let n = 0, m = this.liquids; Vars.content.liquids().each(cons(l => { n += m.get(l); })); return n; }, top(k){ let m = 0, s = this; if(k == 0) Vars.content.items().each(cons(i => { m = Math.max(m, s.items.get(i)); })); else Vars.content.liquids().each(cons(l => { m = Math.max(m, s.liquids.get(l)); })); return m; },
    fill(k){ return k == 0 ? this.top(0) / up.itemCapacity : k == 1 ? this.top(1) / up.liquidCapacity : k == 2 ? S.u.length / SMAX : S.p / PMAX; },
    acceptItem(s, i){ return (S.bits & 1) != 0 && this.items.get(i) < up.itemCapacity; }, acceptStack(i, n, u){ return (S.bits & 1) == 0 ? 0 : Math.min(n, up.itemCapacity - this.items.get(i)); }, acceptLiquid(s, l){ return (S.bits & 2) != 0 && this.liquids.get(l) < up.liquidCapacity - 1; },
    acceptPayload(s, p){ return (S.bits & 4) != 0 && S.u.length < SMAX && p instanceof UnitPayload && canGo(p.unit); }, handlePayload(s, p){ S.u.push(pack(p.unit)); Fx.unitDrop.at(this.x, this.y); }, shouldConsume(){ return (S.bits & 8) != 0 && S.p < PMAX; },
    boarding(){ let self = this; Units.nearby(this.team, this.x - 600, this.y - 600, 1200, 1200, cons(u => { if(S.u.length >= SMAX || !canGo(u)) return; let c = u.controller(); if(!(c instanceof CommandAI)) return; let p = c.targetPos, on = p != null && Math.abs(p.x - self.x) <= 50 && Math.abs(p.y - self.y) <= 50;
            if(on){ if(!S.w[u.id] && !u.isFlying()){ let dx = u.x - self.x, dy = u.y - self.y, k = 50 / Math.max(1, Math.abs(dx), Math.abs(dy)), h = u.hitSize / 2 + 4; c.commandPosition(new Vec2(self.x + dx * k + Math.sign(dx) * h, self.y + dy * k + Math.sign(dy) * h)); } S.w[u.id] = true; }      // the pad is solid: walkers go to its edge
            else if(p != null && (Math.abs(p.x - self.x) > 80 || Math.abs(p.y - self.y) > 80)) delete S.w[u.id]; if(!S.w[u.id]) return; if(Math.max(Math.abs(u.x - self.x), Math.abs(u.y - self.y)) > 62 + u.hitSize / 2) return; delete S.w[u.id]; S.u.push(pack(u)); Fx.unitPickup.at(u); Time.run(1, () => u.remove()); })); },
    cargo(){ let c = {items: [], liquids: [], units: S.u, power: Math.floor(S.p)}, s = this; Vars.content.items().each(cons(i => { let n = s.items.get(i); if(n > 0) c.items.push([String(i.name), n]); })); Vars.content.liquids().each(cons(l => { let n = s.liquids.get(l); if(n > 1) c.liquids.push([String(l.name), Math.floor(n)]); })); return c; },
    launchNow(){
        if(Vars.net.client()) return false; let c = this.cargo(); if(empty(c)){ S.say = "Nothing on board"; return false; } let d = sectorOf(S.d), h = here();
        if(d != null && h != null && d != h){ let k = secKey(d), l = list(k); if(l.length >= 40){ S.say = "Too much waiting there"; return false; } c.from = String(h.name()); l.push(c); put(k, l); c.items.forEach(q => { try{ h.info.handleItemExport(new ItemStack(Vars.content.item(q[0]), q[1])); }catch(e){} }); }
        else{ let to = null; for(let i in pads){ let p = pads[i]; if(p.isValid() && p.team == this.team && (to == null || p.st().q.length < to.st().q.length)) to = p; } if(to == null || to.st().q.length > 3){ S.say = to == null ? "No Exodus Landing Pad on this map" : "Landing pad is busy"; return false; } to.st().q.push(c); }
        this.items.clear(); this.liquids.clear(); S.u = []; S.p = 0; S.t = 0; STAT.sent++; S.say = "Launched"; launchFx.at(this.x, this.y); Fx.launchPod.at(this.x, this.y); Sounds.padLaunch.at(this.x, this.y, 0.7, 1.3); Effect.shake(9, 20, this.x, this.y); return true; },
    updateTile(){
        S.t += Time.delta; if((S.bits & 8) != 0 && this.power != null) S.p = Math.min(PMAX, S.p + USE * this.power.status * this.edelta()); if((S.tk += Time.delta) < 20) return; S.tk = 0; if(Vars.net.client()) return; if(S.bits & 4) this.boarding();
        if(S.t < WAIT){ S.say = "Next pod: " + Math.ceil((WAIT - S.t) / 60) + " s"; return; } let full = [0, 1, 2, 3].some(k => (S.bits & 1 << k) && this.fill(k) > 0.995); if(S.say.indexOf("pod") >= 0 || S.say == "Launched") S.say = "Ready"; if(S.mode == 1 && full || S.mode == 2) this.launchNow(); },
    draw(){ this.super$draw(); let k = Mathf.clamp(S.t / WAIT * 1.2 - 0.2); if(k > 0){ Draw.z(Layer.blockOver); let r = podR(), w = r.width * r.scl(); Draw.color(0, 0, 0, 0.3 * k); Draw.rect(r, this.x - 2, this.y - 2, w, w); Draw.color(); Draw.alpha(k); Draw.rect(r, this.x, this.y, w * (0.9 + 0.1 * k), w * (0.9 + 0.1 * k)); Draw.reset(); } },
    buildConfiguration(t){ let self = this; t.background(Styles.black6); t.margin(8); t.label(prov(() => { let d = sectorOf(S.d); return "To: [accent]" + (d == null || d == here() ? "landing pads on this map" : d.name()) + "[]\n[lightgray]" + S.say; })).width(330).wrap().left().row();
        t.table(cons(r => { KINDS.forEach((n, i) => { r.button(n, Styles.togglet, run(() => self.configure((S.bits ^ 1 << i) + "|" + S.mode + "|" + S.d))).size(82, 42).checked(boolf(q => (S.bits & 1 << i) != 0)); }); })).row(); t.table(cons(r => { MODES.forEach((n, i) => { r.button(n, Styles.togglet, run(() => self.configure(S.bits + "|" + i + "|" + S.d))).size(110, 42).checked(boolf(q => S.mode == i)); }); })).row();
        t.table(cons(r => { if(Vars.state.isCampaign() && !Vars.net.client()){ r.button("Choose sector", Icon.planet, Styles.flatt, run(() => { self.deselect(); Vars.ui.planet.showSelect(here(), cons(o => { if(o != null) self.configure(S.bits + "|" + S.mode + "|" + o.planet.name + ":" + o.id); })); })).size(165, 46); r.button("This map", Icon.map, Styles.flatt, run(() => self.configure(S.bits + "|" + S.mode + "|"))).size(165, 46).row(); } r.button("Launch now", Icon.up, Styles.flatt, run(() => self.configure(new java.lang.Integer(1)))).size(330, 46).colspan(2); })); },
    write(w){ this.super$write(w); w.str(this.str()); w.f(S.t); w.f(S.p); w.str(JSON.stringify(S.u)); }, read(r, v){ this.super$read(r, v); this.parse(r.str()); S.t = r.f(); S.p = r.f(); S.u = JSON.parse(String(r.str())); }
}); });
// ---------------------------------------------------------------- the landing pad
let down = base("exodus-landing-pad", true); down.configurable = false; down.acceptsItems = false; down.outputsLiquid = true; down.outputsPower = true; down.consumesPower = true; down.itemCapacity = 6000; down.liquidCapacity = 60000; down.consumePowerBuffered(PMAX);
down.buildType = prov(() => { let S = {q: [], c: null, arr: 0, p: 0, tk: 0, say: "Waiting"}; return extend(Building, {
    st(){ return S; }, stored(){ return S.p + (this.power == null ? 0 : this.power.status * PMAX); }, saying(){ return S.say; }, fluid(){ let n = 0, m = this.liquids; Vars.content.liquids().each(cons(l => { n += m.get(l); })); return n; }, fill(k){ return k == 0 ? this.items.total() / down.itemCapacity : k == 1 ? this.fluid() / down.liquidCapacity : Math.min(1, this.stored() / PMAX); },
    acceptItem(s, i){ return false; }, acceptLiquid(s, l){ return false; }, canDumpLiquid(to, l){ return true; },
    room(c){ let s = this; return c.items.every(q => { let i = Vars.content.item(q[0]); return i == null || s.items.get(i) + q[1] <= down.itemCapacity; }) && c.liquids.every(q => { let l = Vars.content.liquid(q[0]); return l == null || s.liquids.get(l) + q[1] <= down.liquidCapacity; }); },
    unload(c){
        let s = this, sec = here(), n = 0; c.items.forEach(q => { let i = Vars.content.item(q[0]); if(i == null) return; s.items.add(i, q[1]); try{ if(sec != null && c.from) sec.info.handleItemImport(i, q[1]); }catch(e){} }); c.liquids.forEach(q => { let l = Vars.content.liquid(q[0]); if(l != null) s.liquids.add(l, q[1]); }); S.p += c.power || 0;
        c.units.forEach((d, k) => { let t = Vars.content.unit(d.t); if(t == null) return; for(let i = 0; i < 40; i++){ let a = (k * 137.5 + i * 31) % 360, r = 62 + t.hitSize * 0.6 + i * 2 + (k % 3) * 10, x = s.x + Angles.trnsx(a, r), y = s.y + Angles.trnsy(a, r), tl = Vars.world.tileWorld(x, y); if(tl == null || !t.flying && (tl.solid() || tl.floor().isDeep() && !t.naval && !t.hovering && !t.allowLegStep)) continue; unpack(d, s.team, x, y); break; } });
        STAT.landed++; Fx.podLandShockwave.at(s.x, s.y); Effect.shake(9, 16, s.x, s.y); },
    updateTile(){
        pads[this.id] = this; let s = this; if(this.items.total() > 0) for(let i = 0; i < 4; i++) this.dump(); Vars.content.liquids().each(cons(l => { if(s.liquids.get(l) > 0.1) s.dumpLiquid(l, 1); })); if(S.p > 0 && this.power != null){ let a = Math.min(S.p, (1 - this.power.status) * PMAX); this.power.status += a / PMAX; S.p -= a; }
        if(S.c != null){ if(S.arr == 0) Sounds.padLand.at(this.x, this.y, 0.7, 1.2); S.arr += Time.delta / 150; S.say = "Landing"; if(S.arr >= 1){ this.unload(S.c); S.c = null; S.arr = 0; S.say = "Unloading"; } return; }
        if((S.tk += Time.delta) < 45 || Vars.net.client()) return; S.tk = 0; let sec = here();
        if(S.q.length == 0 && sec != null && this.team == Vars.state.rules.defaultTeam){ let k = secKey(sec), l = list(k); if(l.length > 0){ S.q.push(l.shift()); put(k, l); } }
        if(S.q.length > 0){ if(this.room(S.q[0])){ S.c = S.q.shift(); S.arr = 0; }else S.say = "In orbit: waiting for room"; }else S.say = this.items.total() > 0 || this.fluid() > 1 ? "Unloading" : "Waiting"; },
    draw(){ this.super$draw(); if(S.c == null) return; let f = Mathf.clamp(S.arr), o = 1 - f, a = Interp.pow5Out.apply(f), y = this.y + Interp.pow4In.apply(o) * 260; flame(this.x, y, a, 0.15 + Interp.pow5Out.apply(Mathf.slope(f)), o * 80); podAt(this.x, y, 1 + (1 - a) * 1.3, a, o * 80, Interp.pow3In.apply(o) * 250); },
    write(w){ this.super$write(w); w.f(S.p); w.str(JSON.stringify(S.c == null ? S.q : [S.c].concat(S.q))); }, read(r, v){ this.super$read(r, v); S.p = r.f(); S.q = JSON.parse(String(r.str())); }
}); });
Events.on(EventType.WorldLoadEvent, () => { pads = {}; });
module.exports = {pack: pack, unpack: unpack, canGo: canGo, sectorOf: sectorOf, up: up, down: down, stat: STAT, list: list, put: put, secKey: secKey, PMAX: PMAX, WAIT: WAIT};
})();
