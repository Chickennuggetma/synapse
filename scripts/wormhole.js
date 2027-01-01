// v7.8: the Wormhole Conveyor. A 1x1 MassDriver block (linking, range circle and configuration come from the mass
// driver: tap it, then tap another Wormhole Conveyor up to 100 tiles away, at any angle). Its update is replaced: a
// powered, linked wormhole moves up to 1000 items per second straight into the linked one, which dumps them out just
// as fast (or forwards them if it is linked onward itself). Drawn as a swirling portal with a beam to its partner.
const $Color = Color, $Vars = Vars, $Math = Math, $Draw = Draw, $Fill = Fill;
const RATE = 1000 / 60;            // items per tick
const VIO = $Color.valueOf("b48cff"), VIOD = $Color.valueOf("5c40b8"), WHITE = $Color.valueOf("f0e8ff");
let blk = null, laser = null, laserEnd = null, st = {};   // per-building state lives here (JS adapters can't take new properties)
function S(b){ let k = b.pos(), s = st[k]; if(s == null) s = st[k] = {acc: 0, flow: 0}; return s; }

Events.on(EventType.ContentInitEvent, () => {
    return $t1();
});

Events.on(EventType.WorldLoadEvent, () => { st = {}; });
module.exports = {};
function $t1(){ try{ return $b1(); }catch(e){ Log.err("[Synapse] wormhole: " + e); } }
function $b1(){
        blk = $Vars.content.block("synapse-wormhole-conveyor");
        if(blk == null) return;
        blk.buildType = prov($f2);
    }
function $f2(){ return (extend(MassDriver.MassDriverBuild, blk, {
            updateTile(){
                let s = S(this);
                let o = $Vars.world.build(this.link);
                let linked = this.linkValid() && o != null;
                s.acc = $Math.min(RATE * 4, s.acc + RATE * this.delta() * (linked ? this.efficiency : 1));
                let moved = 0;
                while(s.acc >= 1 && this.items.total() > 0){
                    if(linked){
                        if(o.items.total() >= blk.itemCapacity) break;
                        let it = this.items.take(); if(it == null) break;
                        o.items.add(it, 1);
                    }else if(!this.dump()) break;
                    s.acc -= 1; moved++;
                }
                if(this.items.total() == 0) s.acc = $Math.min(s.acc, RATE);
                s.flow = Mathf.lerpDelta(s.flow, moved > 0 ? 1 : 0, 0.1);
            },
            draw(){
                let t = Time.time, f = S(this).flow;
                $Draw.rect(blk.region, this.x, this.y);
                $Draw.z(Layer.blockOver);
                $Draw.color(VIOD, 0.8); $Fill.circle(this.x, this.y, 2.6);
                $Draw.color(VIO, 0.6 + 0.4 * f); Lines.stroke(1);
                for(let i = 0; i < 3; i++) Lines.arc(this.x, this.y, 1.6 + i * 0.7, 0.3, t * (3 + i) * (i % 2 == 0 ? 1 : -1) + i * 120);
                $Draw.color(WHITE, 0.5 + 0.5 * f); $Fill.circle(this.x, this.y, 0.8);
                let o = $Vars.world.build(this.link);
                if(this.linkValid() && o != null){
                    if(laser == null){ laser = Core.atlas.find("laser"); laserEnd = Core.atlas.find("laser-end"); }
                    $Draw.z(Layer.power + 0.1);
                    $Draw.color(VIO, 0.25 + 0.55 * f * this.efficiency);
                    Drawf.laser(laser, laserEnd, laserEnd, this.x, this.y, o.x, o.y, 0.22 + 0.08 * f);
                    if(f > 0.05){
                        let d = this.dst(o), n = $Math.max(2, $Math.floor(d / 24)), ang = this.angleTo(o);
                        $Draw.color(WHITE, f);
                        for(let i = 0; i < n; i++){
                            let p = ((t * 0.04 + i / n) % 1);
                            $Fill.square(this.x + Angles.trnsx(ang, d * p), this.y + Angles.trnsy(ang, d * p), 0.9, 45 + t * 4);
                        }
                    }
                }
                $Draw.reset();
            }
        })); }
