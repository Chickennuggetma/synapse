// v14.77: battle-simulation tools for sandbox.
//  * Unit Summoner (sandbox only, 2x2, can't be damaged): tap it to pick a unit, the team the units fight for, and the
//    summon rate (seconds between units). It keeps summoning for as long as it stands. Units summoned for any team other
//    than yours start under the Neural Vanguard command, so two summoners on two teams fight each other on their own.
//    The setting is copied by schematics / copy-paste and remembered for the next one you place.
//  * In sandbox the unit cap is lifted for every team (as it always is for the wave team), so any team can field
//    armies as large as the red team's.
const $Vars = Vars, $Math = Math, $Time = Time, $Team = Team, $Mathf = Mathf, $Draw = Draw, $Lines = Lines;
(function(){
const DEF_RATE = 5, MIN_RATE = 0.1, MAX_RATE = 3600;
const C = {};      // building id -> {u: unit name, r: seconds, t: team id, timer}
let vanguard = null; try{ vanguard = require("neural_vanguard"); }catch(e){}

function cfgOf(b){ let c = C[b.id]; if(c == null) c = C[b.id] = {u: "dagger", r: DEF_RATE, t: b.team.id, timer: 0, n: 1, w: 0, h: 0, x: 0, y: 0}; return c; }
function enc(c){ return String([c.u, c.r, c.t, c.n, c.w, c.h, c.x, c.y].join(";")); }
function dec(s, c){
    let p = String(s).split(";");
    if(p.length >= 1 && $Vars.content.unit(p[0]) != null) c.u = p[0];
    if(p.length >= 2){ let r = parseFloat(p[1]); if(!isNaN(r)) c.r = $Math.max(MIN_RATE, $Math.min(MAX_RATE, r)); }
    if(p.length >= 3){ let t = parseInt(p[2]); if(!isNaN(t) && t >= 0 && t < 256) c.t = t; }
    ["n", "w", "h", "x", "y"].forEach($c2(p, c));       // v17.0: units each time; area in blocks and where its middle is
    return c;
}
function choices(){
    let s = new Seq();
    $Vars.content.units().each(cons($c3(s)));
    return s;
}

let picking = -1;
let blk = extend(Block, "unit-summoner", {
    canBreak(tile){ return true; },
    setStats(){ this.super$setStats(); }
});
blk.update = true; blk.solid = true; blk.destructible = true; blk.configurable = true; blk.saveConfig = true;
blk.rebuildable = false; blk.targetable = false;
blk.config(java.lang.String, new Cons2({get: (b, v) => { let c = cfgOf(b); dec(v, c); }}));

blk.buildType = prov(() => extend(Building, {
    damage(){ },                                   // every overload: it can't be hurt
    damagePierce(){ },
    kill(){ if($Vars.state.rules.editor || !this.isValid()) this.super$kill(); },
    collide(b){ return false; },
    updateTile(){
        if($Vars.net.client()) return;
        let c = cfgOf(this);
        if((c.timer += $Time.delta) < c.r * 60) return;
        c.timer = 0;
        let type = $Vars.content.unit(c.u), team = $Team.get(c.t);
        if(type == null || !Units.canCreate(team, type)) return;
        for(let k = 0; k < c.n; k++){
        let a = $Mathf.random(360), d = blk.size * 4 + type.hitSize * 0.6 + 4, x = this.x + Angles.trnsx(a, d), y = this.y + Angles.trnsy(a, d);
        if(c.w > 0 && c.h > 0) for(let q = 0; q < 25; q++){ x = this.x + (c.x + $Mathf.range(c.w / 2)) * 8; y = this.y + (c.y + $Mathf.range(c.h / 2)) * 8; let tl = $Vars.world.tileWorld(x, y); if(tl != null && (type.flying || type.allowLegStep || !tl.solid() && (type.naval ? tl.floor().isLiquid : !tl.floor().isDeep() || type.hovering))) break; }
        let u = type.spawn(team, x, y);
        u.rotation = a;
        Fx.spawn.at(u.x, u.y);
        if(team != $Vars.player.team() && vanguard != null && vanguard.command() != null){
            let ai = u.controller();
            if(ai instanceof CommandAI && u.type.commands.contains(vanguard.command())) ai.command = vanguard.command();
        }
        }
    },
    draw(){
        this.super$draw();
        let c = cfgOf(this), type = $Vars.content.unit(c.u), team = $Team.get(c.t);
        $Draw.color(team.color); $Lines.stroke(1.5);
        $Lines.square(this.x, this.y, blk.size * 4 - 2, 45 + $Time.time * 0.5);
        if(type != null){
            $Draw.color(Color.white, 0.85);
            let s = $Math.min(blk.size * 8 - 6, 12), p = $Mathf.clamp(c.timer / (c.r * 60));
            $Draw.rect(type.uiIcon, this.x, this.y, s, s);
            $Draw.color(team.color); $Lines.stroke(2);
            $Lines.arc(this.x, this.y, blk.size * 4 - 1, p, 90);
        }
        $Draw.reset();
    },
    config(){ return enc(cfgOf(this)); },
    onConfigureTapped(x, y){ if(picking != this.id) return false; picking = -1; let n = cfgOf(this), m = {}; for(let k in n) m[k] = n[k]; m.x = $Math.round((x - this.x) / 8); m.y = $Math.round((y - this.y) / 8); if(m.w <= 0) m.w = 20; if(m.h <= 0) m.h = 20; this.configure(enc(m)); return true; },
    drawConfigure(){ this.super$drawConfigure(); let c = cfgOf(this); if(c.w > 0 && c.h > 0){ let col = $Team.get(c.t).color; Drawf.dashRect(col, this.x + (c.x - c.w / 2) * 8, this.y + (c.y - c.h / 2) * 8, c.w * 8, c.h * 8); } },
    buildConfiguration(table){
        let self = this, c = cfgOf(self);
        table.background(Styles.black6);
        table.add("Unit").left().pad(4).row();
        ItemSelection.buildTable(blk, table, choices(), prov($c4(self)), cons($c5(self)), 4, 8);
        table.row();
        let tt = table.table().pad(4).get();
        tt.add("Team ").padRight(6);
        for(let i = 0; i < $Team.baseTeams.length; i++){
            let t = $Team.baseTeams[i];
            tt.button(Tex.whiteui, Styles.clearNoneTogglei, 22, run($c6(self, t)))
                .size(34).pad(2).checked(boolf($c7(self, t))).get().getImage().setColor(t.color);
        }
        table.row();
        let rt = table.table().pad(4).get();
        rt.add("Seconds per unit ").padRight(6);
        rt.field("" + c.r, TextField.TextFieldFilter.floatsOnly, cons($c8(self))).width(90);
        table.row();
        let put = $c9(self), num = $c10(c, put);
        let at = table.table().pad(4).get(); at.add("Units each time ").padRight(6); num(at, "n"); table.row();
        let ar = table.table().pad(4).get(); ar.add("Area, wide ").padRight(4); num(ar, "w"); ar.add("high ").padRight(4); num(ar, "h"); table.row();
        table.button("Tap the middle of the area", Icon.move, Styles.flatTogglet, run($c11(self))).size(280, 40).pad(4).checked(boolf($c12(self))); table.row();
        table.add("[lightgray]Area 0 = beside the summoner. Any size works.").pad(2).row();
        table.label(prov($c13(self))).pad(4);
    },
    onRemoved(){ this.super$onRemoved(); delete C[this.id]; },
    write(w){ this.super$write(w); w.str(enc(cfgOf(this))); },
    read(r, revision){ this.super$read(r, revision); dec(r.str(), cfgOf(this)); }
}));

// ---- sandbox: no unit cap for any team
function sandbox(){ let r = $Vars.state.rules; return r.infiniteResources && !r.waves && !r.attackMode && !r.pvp || (r.mode != null && r.mode() == Gamemode.sandbox); }
let capT = 0;
function caps(){
    $t1();
}
Events.on(EventType.WorldLoadEvent, () => $Time.run(1, caps));
Events.run(Trigger.update, () => { if((capT += $Time.delta) > 120){ capT = 0; caps(); } });
module.exports = {block: blk, C: C};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ if(sandbox() && !$Vars.state.rules.disableUnitCap) $Vars.state.rules.disableUnitCap = true; }
function $c2(p, c){ return (k, i) => { let v = parseFloat(p[3 + i]); if(!isNaN(v)) c[k] = k == "n" ? $Math.max(1, $Math.min(200, $Math.round(v))) : k == "w" || k == "h" ? $Math.max(0, v) : v; }; }
function $c3(s){ return t => { if(!t.isHidden() && !(t instanceof MissileUnitType) && t.fullIcon != null && t.fullIcon.found()) s.add(t); }; }
function $c4(self){ return () => $Vars.content.unit(cfgOf(self).u); }
function $c5(self){ return t => {
            if(t != null){ let n = cfgOf(self); self.configure([t.name, n.r, n.t, n.n, n.w, n.h, n.x, n.y].join(";")); }
        }; }
function $c6(self, t){ return () => { let n = cfgOf(self); self.configure([n.u, n.r, t.id, n.n, n.w, n.h, n.x, n.y].join(";")); }; }
function $c7(self, t){ return b => cfgOf(self).t == t.id; }
function $c8(self){ return s => {
            let v = parseFloat(s);
            if(!isNaN(v) && v >= MIN_RATE){ let n = cfgOf(self); self.configure([n.u, $Math.min(MAX_RATE, v), n.t, n.n, n.w, n.h, n.x, n.y].join(";")); }
        }; }
function $c9(self){ return o => { let n = cfgOf(self), m = {}; for(let k in n) m[k] = n[k]; for(let k in o) m[k] = o[k]; self.configure(enc(m)); }; }
function $c10(c, put){ return (t, k, s) => t.field("" + c[k], cons($c14(k, put))).width(s || 70).padRight(8); }
function $c11(self){ return () => { picking = picking == self.id ? -1 : self.id; }; }
function $c12(self){ return b => picking == self.id; }
function $c13(self){ return () => { let n = cfgOf(self); return "[lightgray]" + (60 * n.n / n.r).toString().substring(0, 5) + " units a minute for " + $Team.get(n.t).localized(); }; }
function $c14(k, put){ return q => { let v = parseFloat(q); if(!isNaN(v)){ let o = {}; o[k] = v; put(o); } }; }
})();
