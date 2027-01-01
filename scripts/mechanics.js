// v14.39: batch-2 weapon mechanics (tools/gen_v153.py writes the json and art).
//   HEAT-UP (Kindler)       every shot adds heat; heat multiplies the reload speed (to x3) and the damage (to +50%); at
//                           full heat the gun seizes for 4 s and vents; it cools while not shooting (faster with coolant)
//   PAYLOAD AMMO (Wreckshot) accepts unit / block payloads (payload conveyors, carriers dropping on it), holds 4, and fires
//                           each as one shell whose blast damage and radius come from the payload's worth
//   COUNTER-AMMO (Oracle)   learns per enemy unit type the sideways speed those units show while its shots fly (signed in
//                           the shot's frame, plus the average speed either way) and leads its aim by it; the table is
//                           saved in the settings ("synapse-oracle") so it carries over to every save
const $Color = Color, $Math = Math, $Time = Time, $Fx = Fx, $Mathf = Mathf, $Draw = Draw, $Vars = Vars;
(function(){
const HEAT = {gain: 0.014, cool: 0.006, coolBoost: 2.2, lock: 240, rate: 2, dmg: 0.5};
const heatCol = $Color.valueOf("ff6a3a");
const DBG = {on: false, s: {}};          // test harness: per-building state snapshots (JS fields are invisible from outside)

// ------------------------------------------------------------------ Kindler (heat-up)
let kindler = extend(ItemTurret, "kindler", {});
kindler.buildType = prov(() => extend(ItemTurret.ItemTurretBuild, kindler, {
    _h: 0, _lock: 0, _shotT: 0,
    updateReload(){
        this.reloadCounter += this.delta() * this.ammoReloadMultiplier() * this.baseReloadSpeed() * (1 + HEAT.rate * this._h);
    },
    hasAmmo(){ return this._lock <= 0 && this.super$hasAmmo(); },
    handleBullet(b, ox, oy, ang){
        this.super$handleBullet(b, ox, oy, ang);
        if(b != null) b.damage *= 1 + HEAT.dmg * this._h;
        this._h = $Math.min(1, this._h + HEAT.gain);
        this._shotT = $Time.time;
        if(this._h >= 1){
            this._lock = HEAT.lock;
            $Fx.steam.at(this.x, this.y);
        }
    },
    updateTile(){
        this.super$updateTile();
        let cooling = this.liquids != null && this.liquids.currentAmount() > 0.01 ? HEAT.coolBoost : 1;
        if(this._lock > 0){
            this._lock -= this.delta();
            if($Mathf.chance(0.25 * this.delta())) $Fx.steam.at(this.x + $Mathf.range(8), this.y + $Mathf.range(8));
            this._h = $Math.max(0, this._h - HEAT.cool * 0.5 * cooling * this.delta());
        }else if($Time.time - this._shotT > 20){
            this._h = $Math.max(0, this._h - HEAT.cool * cooling * this.delta());
        }
        this.heat = $Math.max(this.heat, this._h);
        if(DBG.on) DBG.s[this.id] = {h: this._h, lock: this._lock};
    },
    draw(){
        this.super$draw();
        if(this._h > 0.02){
            $Draw.z(Layer.turret + 1);
            $Draw.color(heatCol, this._lock > 0 ? 0.5 + $Mathf.absin($Time.time, 3, 0.4) : this._h * 0.7);
            Lines.stroke(1.5);
            Lines.arc(this.x, this.y, 13, this._h, 90);
            $Draw.reset();
        }
    },
    write(w){ this.super$write(w); w.f(this._h); },
    read(r, rev){ this.super$read(r, rev); try{ this._h = r.f(); }catch(e){} }
}));

// ------------------------------------------------------------------ Wreckshot (payload ammo)
const W_CAP = 4;
let shells = [];
function worth(p){
    try{
        if(p instanceof UnitPayload) return p.unit.maxHealth + p.unit.armor * 40;
        if(p instanceof BuildPayload){
            let v = 0, req = p.build.block.requirements;
            for(let i = 0; i < req.length; i++) v += req[i].amount * (1 + req[i].item.cost);
            return $Math.max(p.build.block.health, v * 2);
        }
    }catch(e){}
    return 100;
}
let wreck = extend(PowerTurret, "wreckshot", {});
wreck.buildType = prov(() => extend(PowerTurret.PowerTurretBuild, wreck, {
    _q: [],
    acceptPayload(source, payload){ return this._q.length < W_CAP; },
    handlePayload(source, payload){
        this._q.push(worth(payload));
        $Fx.producesmoke.at(this.x, this.y);
    },
    hasAmmo(){ if(DBG.on) DBG.s[this.id] = {q: this._q.length}; return this._q.length > 0 && this.super$hasAmmo(); },
    handleBullet(b, ox, oy, ang){
        this.super$handleBullet(b, ox, oy, ang);
        if(b == null || this._q.length == 0) return;
        let v = this._q.shift();
        shells.push({b: b, id: b.id, team: this.team, dmg: $Math.min(250000, 150 + v * 0.8), rad: $Math.min(150, 20 + $Math.sqrt(v) * 0.5),
                     x: b.x, y: b.y});
    },
    draw(){
        this.super$draw();
        $Draw.z(Layer.turret + 1);
        for(let i = 0; i < W_CAP; i++){
            $Draw.color(i < this._q.length ? $Color.valueOf("ffe08a") : $Color.valueOf("4d4e58"));
            Fill.square(this.x - 9 + i * 6, this.y - 14, 1.6, 45);
        }
        $Draw.reset();
    },
    write(w){ this.super$write(w); w.b(this._q.length); for(let i = 0; i < this._q.length; i++) w.f(this._q[i]); },
    read(r, rev){
        this.super$read(r, rev);
        try{ let n = r.b(); this._q = []; for(let i = 0; i < n; i++) this._q.push(r.f()); }catch(e){ this._q = []; }
    }
}));
Events.run(Trigger.update, () => {
    if(shells.length == 0 || $Vars.state.isPaused()) return;
    for(let i = shells.length - 1; i >= 0; i--){
        let s = shells[i], b = s.b;
        if(b.isAdded() && b.id == s.id){ s.x = b.x; s.y = b.y; continue; }
        shells.splice(i, 1);
        if($Vars.net.client()) continue;
        Damage.damage(s.team, s.x, s.y, s.rad, s.dmg, false, true, true);
        $Fx.dynamicExplosion.at(s.x, s.y, s.rad / 24);
        Effect.shake($Math.min(12, s.rad / 10), $Math.min(30, s.rad / 4), s.x, s.y);
    }
});

// ------------------------------------------------------------------ Oracle (neural counter-ammo)
const O_KEY = "synapse-oracle", O_ALPHA = 0.06;
let table = {}, shots = [], dirty = false, lastSave = 0;
try{ let s = Core.settings.getString(O_KEY, ""); if(s && s.length > 0) table = JSON.parse(s); }catch(e){ table = {}; }
let oracle = extend(PowerTurret, "oracle", {});
oracle.buildType = prov(() => extend(PowerTurret.PowerTurretBuild, oracle, {
    handleBullet(b, ox, oy, ang){
        this.super$handleBullet(b, ox, oy, ang);
        let t = this.target;
        if(b == null || t == null || !(t instanceof Unitc)) return;
        let a = b.rotation(), flight = t.dst(b) / $Math.max(0.1, b.type.speed);
        let k = table[t.type.name];
        if(k != null && k.n >= 3){
            // aim off by the learned sideways drift over the flight time (signed bias plus a share of the habitual speed
            // in the direction the unit is already moving sideways)
            let px = -$Mathf.sinDeg(a), py = $Mathf.cosDeg(a);
            let side = t.vel.x * px + t.vel.y * py;
            let lat = k.s + (side >= 0 ? 1 : -1) * k.a * 0.3;
            let off = lat * flight;
            let tx = t.x + px * off, ty = t.y + py * off;
            let na = b.angleTo(tx, ty);
            if($Math.abs(Angles.angleDist(na, a)) < 25){ b.rotation(na); }
        }
        let ra = b.rotation();
        shots.push({b: b, id: b.id, u: t, uid: t.id, x: t.x, y: t.y, a: ra, t0: $Time.time, name: t.type.name,
                    v0: -t.vel.x * $Mathf.sinDeg(ra) + t.vel.y * $Mathf.cosDeg(ra)});
    }
}));
function learn(s, u){
    let dt = $Time.time - s.t0;
    if(dt < 10) return;
    let px = -$Mathf.sinDeg(s.a), py = $Mathf.cosDeg(s.a);
    // the sideways drift NOT explained by the velocity the unit had when the shot left (the game already leads by that)
    let lat = ((u.x - s.x) * px + (u.y - s.y) * py) / dt - s.v0;
    let k = table[s.name] || (table[s.name] = {s: 0, a: 0, n: 0});
    let al = k.n < 10 ? 1 / (k.n + 1) : O_ALPHA;
    k.s += (lat - k.s) * al; k.a += ($Math.abs(lat) - k.a) * al; k.n++;
    dirty = true;
}
Events.run(Trigger.update, () => {
    if(shots.length > 0 && !$Vars.state.isPaused()){
        for(let i = shots.length - 1; i >= 0; i--){
            let s = shots[i], b = s.b;
            if(b.isAdded() && b.id == s.id) continue;
            shots.splice(i, 1);
            let u = s.u;
            if(u != null && u.id == s.uid && u.isAdded() && !u.dead) learn(s, u);
        }
    }
    if(dirty && $Time.timeSinceMillis(lastSave) > 30000){
        dirty = false; lastSave = $Time.millis();
        $t1();
    }
});
Events.on(EventType.WorldLoadEvent, () => { shells = []; shots = []; });

module.exports = {dbg: DBG, table: () => table, shells: () => shells, shots: () => shots, kindler: kindler, wreck: wreck, oracle: oracle};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){ Core.settings.put(O_KEY, JSON.stringify(table)); }
})();
