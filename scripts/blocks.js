// v3.0.1: Synapse is a Serpulo mod. Every block, unit, item and status effect it adds is pinned to Serpulo explicitly
// (ContentInitEvent fires after postInit, where the game otherwise guesses a block's planets from its build cost,
// which lets blocks made only of silicon / graphite / thorium / surge / phase show up on Erekir).
const $EventType = EventType, $Color = Color, $Fx = Fx, $Math = Math, $Vars = Vars, $Log = Log, $Blocks = Blocks, $Mathf = Mathf, $Draw = Draw, $Core = Core, $Layer = Layer, $Time = Time, $Angles = Angles;
Events.on($EventType.ContentInitEvent, () => {
    $t1();
});

// v1.9 block hooks that content files can't express:
//  * the new force projectors take phase fabric as a booster (ForceProjector only reads its itemConsumer field)
//  * Blastanium ammo for the vanilla Ripple and Cyclone
let FORCE = ["aegis-projector", "bastion-projector", "citadel-dome"];

function blastBullet(artillery){
    let b = artillery ? new ArtilleryBulletType(3.2, 40) : new FlakBulletType(4.6, 18);
    let c0 = $Color.valueOf("8e1f2a"), c1 = $Color.valueOf("e23b3b"), c2 = $Color.valueOf("fff0c8");
    b.width = b.height = artillery ? 14 : 10;
    b.lifetime = artillery ? 80 : 60;
    b.splashDamage = artillery ? 260 : 120;
    b.splashDamageRadius = artillery ? 46 : 34;
    b.knockback = artillery ? 1.2 : 0.6;
    b.backColor = c0; b.frontColor = c2; b.hitColor = c1; b.trailColor = c1;
    b.status = StatusEffects.blasted; b.statusDuration = 120;
    b.makeFire = true; b.incendAmount = 1; b.incendChance = 0.5;
    b.hitEffect = $Fx.massiveExplosion; b.despawnEffect = $Fx.blastExplosion;
    b.ammoMultiplier = artillery ? 2 : 3;
    b.reloadMultiplier = 0.85;
    if(artillery){
        b.collidesTiles = false;
        b.fragBullets = 5;
        let f = new ArtilleryBulletType(2.4, 10);
        f.width = f.height = 7; f.lifetime = 22; f.splashDamage = 60; f.splashDamageRadius = 22;
        f.backColor = c0; f.frontColor = c2; f.hitEffect = $Fx.blastExplosion; f.collidesTiles = false;
        b.fragBullet = f;
    }else{
        b.explodeRange = 24;
        b.collidesGround = true;
    }
    return b;
}

Events.on($EventType.ContentInitEvent, () => {
    return $t2();
});

// v2.6: the Unit Shredder. Accepts units as payloads (payload conveyors, or units ordered to enter it), grinds
// them up over a few seconds and stores energy equal to what they cost to build (item cost values, including
// every reconstructor step). It outputs full power until the stored energy runs out.
let SHRED_ENERGY_PER_COST = 600;   // power units stored per point of item cost
function unitValue(type){
    let v = 0;
    let req = type.getTotalRequirements();
    for(let i = 0; i < req.length; i++) v += req[i].amount * $Math.max(0.3, req[i].item.cost);
    if(type.name == "synapse-amalgam"){
        ["paramount", "genesis", "nyxarach", "oblivion", "apeiron", "tiamat", "thalassa"].forEach(n => {
            let t = $Vars.content.unit("synapse-" + n);
            if(t != null) v += unitValue(t);
        });
    }
    if(v <= 0) v = type.health * 0.02;
    return v;
}
Events.on($EventType.ContentInitEvent, () => {
    return $t3();
});

// v2.7: tanks are expensive. Upgrading a tank in any reconstructor takes two full sets of that reconstructor's
// materials (the reconstructor waits at 95% until the second set has arrived) and runs at 60% speed.
let TANKS = {};
const SURCHARGE = 0.8;   // v3.5: the extra set is 80%, so a tank upgrade costs 1.8 sets (10% under the old 2)
["pike", "halberd", "ironclad", "juggernaut", "colossus", "warden", "tyrant", "goliath", "titanus", "armageddon"].forEach(n => TANKS["synapse-" + n] = true);
// v15.00: the Fortress line's second step in each reconstructor takes a full extra set (the Acropolis two), at full speed
let FORTX = {"synapse-ravelin": 1, "synapse-donjon": 1, "synapse-casemate": 1, "synapse-crownwork": 1, "synapse-citadel": 2};
// v15.01: a unit upgraded in a reconstructor leaves it before anything else happens - it is never upgraded twice in one
// visit (a reconstructor with two steps of one line used to hold the new unit for the next step, waiting for materials).
Events.on($EventType.ContentInitEvent, () => {
    $t4();
});

// v3.0: the Quantum Unloader moves 240 items/s. Vanilla DirectionalUnloader moves at most one item per tick,
// so run its transfer as many times per tick as its speed calls for.
Events.on($EventType.ContentInitEvent, () => {
    return $t5();
});

// v3.5: titanic walls (and the closed Titanic Door) are tall enough to stop anti-air fire. Bullets that can only hit
// air units normally fly over buildings; over an enemy titanic wall they now hit it and are spent.
let AA_WALLS = new ObjectSet();
Events.on($EventType.ContentInitEvent, () => {
    ["copper", "titanium", "plastanium", "thorium", "phase", "surge", "identitum"].forEach($f13);
    let door = $Vars.content.block("synapse-titanic-door");
    if(door != null) AA_WALLS.add(door);
});
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || $Vars.net.client() || AA_WALLS.size == 0) return;
    $t6();
});

// v3.7: rare ammo goes four times as far. Every Serpulo item turret (vanilla and Synapse) gets 4x the ammo per item
// from thorium, plastanium, phase fabric, surge alloy, blast compound, pyratite and blastanium.
Events.on($EventType.ContentInitEvent, () => {
    $t7();
});

// v3.7.1: the Overdriver. A 1x1 overdrive relay that links to up to four buildings like a power node (tap it, then tap
// the buildings) and runs only those buildings at 3x speed. Links are saved with the block.
let OD_LINKS = {};   // building pos -> array of linked building positions
const OD_MAX = 4, OD_RANGE = 9;
Events.on($EventType.ContentInitEvent, () => {
    return $t8();
});

// v3.8: the Quantum Phase Conveyor moves 240 items/s. Its transport loop already runs 4 items per tick
// (transportTime 0.25); the end bridge also has to unload 4 per tick instead of vanilla's 1.
Events.on($EventType.ContentInitEvent, () => {
    return $t9();
});

// v4.0: payload loaders charge any powered building, not only batteries. The charge is a private energy store
// (two minutes of that building's full power use) that powers it while it is a payload, so a mender, turret or
// projector keeps working as it rides a payload conveyor. Placed back in the world it uses its grid as normal and
// keeps whatever charge is left for its next trip. Loaders without power (the Micro loader) charge for free.
let CHARGE = new java.util.WeakHashMap();      // Building -> Float (power units stored)
const CHARGE_TICKS = 60 * 120;
function chargeCap(b){ return b.block.consPower.usage * CHARGE_TICKS; }
function chargeable(b){ return b != null && b.block.consPower != null && !b.block.consPower.buffered && b.block.consPower.usage > 0; }
function chargeOf(b){ let v = CHARGE.get(b); return v == null ? 0 : v; }
Events.on($EventType.ContentInitEvent, () => {
    $t10();
});
Events.run(Trigger.update, () => {
    if(!$Vars.state.isPlaying() || CHARGE.isEmpty()) return;
    $t11();
});

// v14.63: vanilla Wave / Tsunami knockback x4 (knockback is divided by the target's mass; Synapse units barely moved)
Events.on($EventType.ContentInitEvent, () => { $t12(); });
function $t1(){ try{ $b1(); }catch(e){
        $Log.err("[Synapse] planet pinning: " + e);
    } }
function $b1(){
        let pin = $f14;
        $Vars.content.blocks().each(cons(pin));
        $Vars.content.units().each(cons(pin));
        $Vars.content.items().each(cons(pin));
        $Vars.content.liquids().each(cons(pin));
        $Vars.content.statusEffects().each(cons(pin));
    }
function $t2(){ try{ return $b2(); }catch(e){
        $Log.err("[Synapse] blocks: " + e);
    } }
function $b2(){
        FORCE.forEach($f15);
        // extra ammo for vanilla turrets, defined in hidden "ammo-lib-<turret>" blocks
        $Vars.content.blocks().each(cons($f16));
        let item = $Vars.content.item("synapse-blastanium");
        if(item == null) return;
        [[$Blocks.ripple, true], [$Blocks.cyclone, false]].forEach($c17(item));
    }
function $t3(){ try{ return $b3(); }catch(e){
        $Log.err("[Synapse] unit shredder: " + e);
    } }
function $b3(){
        let blk = $Vars.content.block("synapse-unit-shredder");
        if(blk == null) return;
        let rotor = null, glow = null;
        let fire = $Color.valueOf("ffd37f");
        blk.buildType = prov(() => {
            let shred = null, prog = 0, need = 1, energy = 0, spin = 0, ang = 0;
            return extend(PowerGenerator.GeneratorBuild, blk, {
                acceptPayload(source, p){ return shred == null && p instanceof UnitPayload; },
                handlePayload(source, p){
                    shred = p; prog = 0;
                    need = 90 + $Math.min(600, p.unit.hitSize * 3);
                },
                acceptUnitPayload(unit){ return shred == null && !unit.spawnedByCore; },
                canControlSelect(unit){
                    return shred == null && !unit.spawnedByCore && unit.type.allowedInPayloads && unit.tileOn() != null && unit.tileOn().build == this;
                },
                onControlSelect(unit){
                    let self = this;
                    this.handleUnitPayload(unit, cons(p => { shred = p; prog = 0; need = 90 + $Math.min(600, p.unit.hitSize * 3); }));
                },
                updateTile(){
                    if(shred != null){
                        prog += this.delta();
                        if($Mathf.chanceDelta(0.25)) $Fx.pulverize.at(this.x + $Mathf.range(blk.size * 3), this.y + $Mathf.range(blk.size * 3));
                        if($Mathf.chanceDelta(0.04)) $Fx.blastExplosion.at(this.x + $Mathf.range(blk.size * 2), this.y + $Mathf.range(blk.size * 2));
                        if(prog >= need){
                            energy += unitValue(shred.unit.type) * SHRED_ENERGY_PER_COST * $Vars.state.rules.unitCost(this.team);
                            $Fx.dynamicExplosion.at(this.x, this.y, $Math.min(4, shred.unit.hitSize / 20));
                            Effect.shake(3, 20, this);
                            shred = null; prog = 0;
                        }
                    }
                    let out = $Math.min(1, energy / $Math.max(1, blk.powerProduction * this.delta()));
                    this.productionEfficiency = energy > 0 ? out : 0;
                    energy = $Math.max(0, energy - blk.powerProduction * this.productionEfficiency * this.delta());
                    spin = $Mathf.lerpDelta(spin, shred != null ? 1 : this.productionEfficiency * 0.3, 0.05);
                    ang += spin * 6 * this.delta();
                },
                draw(){
                    $Draw.rect(blk.region, this.x, this.y);
                    if(rotor == null){ rotor = $Core.atlas.find("synapse-unit-shredder-rotor"); glow = $Core.atlas.find("synapse-unit-shredder-glow"); }
                    if(shred != null){
                        let f = 1 - prog / need;
                        let ic = shred.unit.type.fullIcon;
                        $Draw.z($Layer.blockOver);
                        $Draw.rect(ic, this.x + $Mathf.range(1.5), this.y + $Mathf.range(1.5), ic.width * ic.scl() * $Draw.xscl * f, ic.height * ic.scl() * $Draw.yscl * f, ang * 0.4);
                        $Draw.z($Layer.block + 0.01);
                    }
                    $Draw.rect(rotor, this.x, this.y, ang);
                    $Draw.rect(rotor, this.x, this.y, -ang * 1.3 + 22.5);
                    if(spin > 0.01){
                        $Draw.z($Layer.blockAdditive);
                        $Draw.blend(Blending.additive);
                        $Draw.color(fire, spin * (0.5 + $Mathf.absin($Time.time, 5, 0.3)));
                        $Draw.rect(glow, this.x, this.y);
                        $Draw.blend(); $Draw.color();
                        $Draw.z($Layer.block);
                    }
                },
                write(w){
                    this.super$write(w);
                    w.f(energy);
                },
                read(r, revision){
                    this.super$read(r, revision);
                    energy = r.f();
                },
                version(){ return 2; }
            });
        });
    }
function $t4(){ try{ $b4(); }catch(e){
        $Log.err("[Synapse] tank surcharge: " + e);
    } }
function $b4(){
        $Vars.content.blocks().each(cons($f18));
    }
function $t5(){ try{ return $b5(); }catch(e){
        $Log.err("[Synapse] quantum unloader: " + e);
    } }
function $b5(){
        let blk = $Vars.content.block("synapse-quantum-unloader");
        if(blk == null) return;
        blk.buildType = prov($c19(blk));
    }
function $t6(){ try{ $b6(); }catch(e){
        $Log.err("[Synapse] anti-air walls: " + e);
    } }
function $b6(){
        let hits = [];
        Groups.bullet.each(cons($c20(hits)));
        hits.forEach($f21);
    }
function $t7(){ try{ $b7(); }catch(e){
        $Log.err("[Synapse] rare ammo: " + e);
    } }
function $b7(){
        let rare = new ObjectSet();
        ["thorium", "plastanium", "phase-fabric", "surge-alloy", "blast-compound", "pyratite", "synapse-blastanium"].forEach($c22(rare));
        let done = new ObjectSet();
        $Vars.content.blocks().each(cons($c23(rare, done)));
    }
function $t8(){ try{ return $b8(); }catch(e){
        $Log.err("[Synapse] overdriver: " + e);
    } }
function $b8(){
        let blk = $Vars.content.block("synapse-overdriver");
        if(blk == null) return;
        blk.configurable = true;
        let rangeW = OD_RANGE * $Vars.tilesize;
        let links = $f24;
        let valid = $c25(blk, rangeW);
        blk.config(java.lang.Integer, new Cons2({get: $c26(links, valid)}));
        let laser = null, laserEnd = null;
        blk.buildType = prov(() => extend(OverdriveProjector.OverdriveBuild, blk, {
            updateTile(){
                this.smoothEfficiency = $Mathf.lerpDelta(this.smoothEfficiency, this.efficiency, 0.08);
                this.heat = $Mathf.lerpDelta(this.heat, this.efficiency > 0 ? 1 : 0, 0.08);
                this.charge += this.heat * $Time.delta;
                let l = links(this);
                for(let i = l.length - 1; i >= 0; i--){
                    let o = $Vars.world.build(l[i]);
                    if(o == null || !o.isValid() || o.team != this.team) l.splice(i, 1);
                }
                if(this.charge >= blk.reload){
                    this.charge = 0;
                    let boost = blk.speedBoost * this.efficiency;
                    if(boost > 0) l.forEach($c27(boost, blk));
                }
                if(this.efficiency > 0) this.useProgress += this.delta();
                if(this.useProgress >= blk.useTime){ this.consume(); this.useProgress %= blk.useTime; }
            },
            onConfigureBuildTapped(other){
                if(other == this) return true;
                if(links(this).indexOf(other.pos()) >= 0 || valid(this, other)){
                    this.configure(new java.lang.Integer(other.pos()));
                    return false;
                }
                return true;
            },
            drawSelect(){
                Drawf.dashCircle(this.x, this.y, rangeW, blk.baseColor);
                // Color.a is both a field and a method; Rhino picks the field, so set alpha as a field
                let col = Tmp.c1.set(blk.baseColor);
                col.a = $Mathf.absin(4, 1);
                links(this).forEach($c28(col));
            },
            drawConfigure(){
                Drawf.circles(this.x, this.y, this.block.size * $Vars.tilesize / 2 + 1 + $Mathf.absin($Time.time, 4, 1), blk.baseColor);
                this.drawSelect();
            },
            draw(){
                this.super$draw();
                let l = links(this);
                if(l.length == 0 || this.heat < 0.01) return;
                if(laser == null){ laser = $Core.atlas.find("laser"); laserEnd = $Core.atlas.find("laser-end"); }
                $Draw.z($Layer.power);
                $Draw.color(blk.baseColor, 0.4 + 0.6 * this.heat);
                l.forEach(p => {
                    let o = $Vars.world.build(p);
                    if(o == null) return;
                    let ang = $Angles.angle(this.x, this.y, o.x, o.y);
                    let s1 = 3, s2 = o.block.size * $Vars.tilesize / 2 - 1;
                    Drawf.laser(laser, laserEnd, laserEnd, this.x + $Angles.trnsx(ang, s1), this.y + $Angles.trnsy(ang, s1),
                        o.x - $Angles.trnsx(ang, s2), o.y - $Angles.trnsy(ang, s2), 0.3);
                });
                $Draw.reset();
            },
            onRemoved(){ delete OD_LINKS[this.pos()]; this.super$onRemoved(); },
            version(){ return 1; },
            write(w){
                this.super$write(w);
                let l = links(this);
                w.b(l.length);
                l.forEach($c29(w));
            },
            read(r, revision){
                this.super$read(r, revision);
                let l = [];
                if(revision >= 1){ let n = r.b(); for(let i = 0; i < n; i++) l.push(r.i()); }
                OD_LINKS[this.pos()] = l;
            }
        }));
    }
function $t9(){ try{ return $b9(); }catch(e){
        $Log.err("[Synapse] quantum phase conveyor: " + e);
    } }
function $b9(){
        let blk = $Vars.content.block("synapse-quantum-phase-conveyor");
        if(blk == null) return;
        blk.buildType = prov($c30(blk));
    }
function $t10(){ try{ $b10(); }catch(e){
        $Log.err("[Synapse] payload charging: " + e);
    } }
function $b10(){
        $Vars.content.blocks().each(cons($f31));
    }
function $t11(){ try{ $b11(); }catch(err){
        $Log.err("[Synapse] payload power: " + err);
    } }
function $b11(){
        let it = CHARGE.entrySet().iterator();
        while(it.hasNext()){
            let e = it.next(), b = e.getKey();
            if(b == null || b.dead){ it.remove(); continue; }
            if(b.tile != $Vars.emptyTile || b.power == null) continue;    // in the world: normal grid power
            let c = e.getValue();
            if(c <= 0){ b.power.status = 0; continue; }
            b.power.status = 1;
            let use = b.shouldConsume() ? b.block.consPower.usage * $Time.delta : 0;
            e.setValue(new java.lang.Float($Math.max(0, c - use)));
        }
    }
function $t12(){ try{ $b12(); }catch(e){ $Log.err("[Synapse] water knockback: " + e); } }
function $b12(){ [$Blocks.wave, $Blocks.tsunami].forEach($f32); }
function $f13(m){
        let b = $Vars.content.block("synapse-titanic-" + m + "-wall");
        if(b != null) AA_WALLS.add(b);
    }
function $f14(c){
            if(c.minfo == null || c.minfo.mod == null || c.minfo.mod.name != "synapse") return;
            // v5.3.1: content built from Erekir-only items (beryllium, tungsten, carbide, oxide...) belongs to Erekir
            let p = Planets.serpulo;
            if(c instanceof Block && c.requirements != null){
                for(let i = 0; i < c.requirements.length; i++){
                    let it = c.requirements[i].item;
                    if(it.shownPlanets.contains(Planets.erekir) && !it.shownPlanets.contains(Planets.serpulo)){ p = Planets.erekir; break; }
                }
            }
            c.shownPlanets.clear(); c.shownPlanets.add(p);
            c.databaseTabs.clear(); c.databaseTabs.add(p);
        }
function $f15(n){
            let blk = $Vars.content.block("synapse-" + n);
            if(blk == null) return;
            for(let i = 0; i < blk.consumers.length; i++){
                let c = blk.consumers[i];
                if(c instanceof ConsumeItems && c.booster) blk.itemConsumer = c;
            }
        }
function $f16(lib){
            let n = lib.name;
            if(n.indexOf("synapse-ammo-lib-") != 0) return;
            let target = $Vars.content.block(n.substring("synapse-ammo-lib-".length));
            if(target == null || !(target instanceof ItemTurret)) return;
            let keys = lib.ammoTypes.keys().toSeq();
            for(let i = 0; i < keys.size; i++){
                let it = keys.get(i);
                if(!target.ammoTypes.containsKey(it)){
                    target.ammoTypes.put(it, lib.ammoTypes.get(it));
                    target.itemFilter[it.id] = true;
                }
            }
            lib.hideDatabase = true;
            lib.buildVisibility = BuildVisibility.hidden;
            lib.inEditor = false;
        }
function $c17(item){ return p => {
            let t = p[0], b = blastBullet(p[1]);
            b.init();
            t.ammoTypes.put(item, b);
            t.itemFilter[item.id] = true;
        }; }
function $f18(blk){
            if(!(blk instanceof Reconstructor)) return;
            if(blk.shownPlanets.contains(Planets.erekir)) return;   // leave Erekir's refabricators untouched
            let ci = blk.findConsumer(boolf($f33));
            if(ci == null) return;
            let req = ci.items;
            // room for the extra sets of the Fortress line's double steps
            let maxx = 0; blk.upgrades.each(cons(u => { let f = FORTX[u[0].name]; if(f != null && f > maxx) maxx = f; }));
            if(maxx > 0) for(let i = 0; i < req.length; i++) blk.capacities[req[i].item.id] = $Math.max(blk.capacities[req[i].item.id], req[i].amount * (maxx + 1));
            blk.buildType = prov($c34(blk, req));
        }
function $c19(blk){ return () => {
            let acc = 0;
            return extend(DirectionalUnloader.DirectionalUnloaderBuild, blk, {
                updateTile(){
                    acc += this.edelta();
                    let n = 0;
                    while(acc >= blk.speed && n < 16){
                        acc -= blk.speed; n++;
                        this.unloadTimer = blk.speed;   // super adds edelta and fires exactly once
                        this.super$updateTile();
                    }
                }
            });
        }; }
function $c20(hits){ return b => {
            let t = b.type;
            if(t.collidesGround || !t.collidesAir || !t.collides) return;
            let build = $Vars.world.buildWorld(b.x, b.y);
            if(build == null || build.team == b.team || !AA_WALLS.contains(build.block)) return;
            if(build.block instanceof Door && build.open) return;
            hits.push([b, build]);
        }; }
function $f21(h){
            let b = h[0], build = h[1], t = b.type;
            if(!b.isAdded()) return;
            build.damage(b.team, b.damage * t.buildingDamageMultiplier);
            t.hit(b, b.x, b.y);
            b.remove();
        }
function $c22(rare){ return n => {
            let it = $Vars.content.item(n);
            if(it != null) rare.add(it);
        }; }
function $c23(rare, done){ return blk => {
            if(!(blk instanceof ItemTurret) || blk.shownPlanets.contains(Planets.erekir)) return;
            let keys = blk.ammoTypes.keys().toSeq();
            for(let i = 0; i < keys.size; i++){
                let it = keys.get(i);
                if(!rare.contains(it)) continue;
                let b = blk.ammoTypes.get(it);
                if(b == null || done.contains(b)) continue;   // bullets shared between turrets are scaled once
                done.add(b);
                b.ammoMultiplier *= 4;
            }
        }; }
function $f24(b){ return (OD_LINKS[b.pos()] || (OD_LINKS[b.pos()] = [])); }
function $c25(blk, rangeW){ return (b, o) => o != null && o != b && o.isValid() && o.team == b.team && o.block.canOverdrive && o.block != blk
            && b.within(o, rangeW + o.block.size * $Vars.tilesize / 2); }
function $c26(links, valid){ return (b, v) => {
            let l = links(b), i = l.indexOf(v);
            if(i >= 0) l.splice(i, 1);
            else if(l.length < OD_MAX && valid(b, $Vars.world.build(v))) l.push(v);
        }; }
function $c27(boost, blk){ return p => { let o = $Vars.world.build(p); if(o != null) o.applyBoost(boost, blk.reload + 1); }; }
function $c28(col){ return p => { let o = $Vars.world.build(p); if(o != null) Drawf.selected(o, col); }; }
function $c29(w){ return p => w.i(p); }
function $c30(blk){ return () => extend(ItemBridge.ItemBridgeBuild, blk, {
            doDump(){
                let n = $Math.max(1, $Math.round(4 * this.delta()));
                for(let i = 0; i < n; i++) if(!this.dump()) break;
            }
        }); }
function $f31(blk){
            if(!(blk instanceof PayloadLoader) || blk instanceof PayloadUnloader || blk.shownPlanets.contains(Planets.erekir)) return;   // unloaders extend PayloadLoader
            blk.buildType = prov($c35(blk));
        }
function $f32(t){ return (t.ammoTypes.each($f36)); }
function $f33(c){ return (c instanceof ConsumeItems); }
function $c34(blk, req){ return () => { let fresh = -1; return extend(Reconstructor.ReconstructorBuild, blk, {
                hasUpgrade(type){
                    if(fresh >= 0 && this.payload != null && this.payload.unit.id == fresh) return false;
                    return this.super$hasUpgrade(type);
                },
                updateTile(){
                    let p = this.payload;
                    if(p == null) fresh = -1;
                    let fx = p != null && this.hasUpgrade(p.unit.type) ? FORTX[p.unit.type.name] : null, fort = fx != null;
                    let tank = p != null && (TANKS[p.unit.type.name] == true || fort) && this.hasUpgrade(p.unit.type);
                    let sur = fort ? fx : SURCHARGE;
                    let before = this.progress, type = p == null ? null : p.unit.type;
                    let mul = $Vars.state.rules.unitCost(this.team);
                    let two = true;
                    if(tank){
                        for(let i = 0; i < req.length; i++){
                            if(this.items.get(req[i].item) < $Math.round(req[i].amount * mul) + $Math.round(req[i].amount * mul * sur)){ two = false; break; }
                        }
                    }
                    this.super$updateTile();
                    if(type != null && this.payload != null && this.payload.unit.type != type){
                        fresh = this.payload.unit.id;          // just made: out it goes
                        // finished: the engine took one set; take the surcharge too
                        if(tank) for(let i = 0; i < req.length; i++) this.items.remove(req[i].item, $Math.round(req[i].amount * mul * sur));
                        return;
                    }
                    if(!tank) return;
                    if(this.progress > before && !fort) this.progress = before + (this.progress - before) * 0.6;
                    if(!two && this.progress > blk.constructTime * 0.95) this.progress = blk.constructTime * 0.95;
                }
            }); }; }
function $c35(blk){ return () => extend(PayloadLoader.PayloadLoaderBuild, blk, {
                acceptPayload(source, payload){
                    if(this.super$acceptPayload(source, payload)) return true;
                    return this.payload == null && (this.enabled || source == this) && (source == null || this.relativeTo(source) != this.rotation)
                        && payload instanceof BuildPayload
                        && payload.fits(blk.maxBlockSize) && chargeable(payload.build);
                },
                hasBattery(){
                    // unpowered loaders charge batteries themselves (below); the vanilla code would read their null power module
                    return this.power != null && this.super$hasBattery();
                },
                shouldExport(){
                    let p = this.payload;
                    if(p != null && chargeable(p.build) && chargeOf(p.build) < chargeCap(p.build) * 0.999) return false;
                    return this.super$shouldExport();
                },
                updateTile(){
                    this.super$updateTile();
                    let p = this.payload;
                    if(p == null || this.payVector.len() > 0.5) return;
                    let st = (this.power != null ? this.power.status : 1) * this.edelta();
                    if(chargeable(p.build)){
                        let cap = chargeCap(p.build);
                        let rate = $Math.max(blk.maxPowerConsumption, cap / 600) * st;   // a full charge takes at most 10 s
                        let c = $Math.min(cap, chargeOf(p.build) + rate);
                        CHARGE.put(p.build, new java.lang.Float(c));
                        if(c >= cap * 0.999) this.exporting = true;
                    }else if(this.power == null && p.block().consPower != null && p.block().consPower.buffered){
                        let cap = p.block().consPower.capacity, rate = $Math.max(blk.maxPowerConsumption, cap / 600) * st;
                        p.build.power.status = $Math.min(1, p.build.power.status + rate / cap);
                        if(p.build.power.status >= 0.999) this.exporting = true;
                    }
                }
            }); }
function $f36(l, b){ b.knockback *= 4; }
