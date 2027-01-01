// v15.05: the copper Conveyor carries as much as a Bridge Conveyor, the Titanium Conveyor as much as the Titanium
// Bridge Conveyor (measured in the harness: tools/tests/convspeed.js). Applied at script load, before content init.
// A conveyor takes one item every ceil(0.4 / speed) ticks, so throughput comes in steps: 60 / n items/s (10, 12, 15,
// 20, 30). Bridge 11 /s -> conveyor 0.08 = 12 /s; Titanium Bridge 22 /s -> titanium 0.16 = 20 /s (the next step is 30).
const $EventType = EventType;
(function(){
const SET = [["conveyor", 0.08, 12], ["titanium-conveyor", 0.16, 20]];
SET.forEach(s => {
    let b = Vars.content.block(s[0]);
    if(b == null) return;
    b.speed = s[1];
    b.displayedSpeed = s[2];
});
// v23.1 (user): the plain Junction keeps up with a Titanium Conveyor (20 items/s; it was 13), the Hyper Junction with its own conveyor (30/s, was 22).
// items/s of one direction = 60 x capacity / speed
let J = Blocks.junction; J.speed = 17; J.capacity = 6; J.displayedSpeed = 20;
// v23.1 (user): titanium conveyors never carry power, whatever another mod or an old save sets
function plain(){ ["titanium-conveyor", "synapse-walled-titanium-conveyor", "synapse-titanium-bridge-conveyor", "synapse-walled-titanium-bridge-conveyor"].forEach($f1); }
Events.on($EventType.ContentInitEvent, plain); Events.on($EventType.ClientLoadEvent, plain); Events.on($EventType.WorldLoadBeginEvent, plain);
module.exports = {SET: SET};
function $f1(n){ let b = Vars.content.block(n); if(b == null) return; b.hasPower = false; b.conductivePower = false; b.connectedPower = false; b.consumesPower = false; b.outputsPower = false; }
})();
