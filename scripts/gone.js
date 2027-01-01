// v19.2: units that are out of the game, and what stands in for them in old saves. A save that holds a unit the game no longer knows does not open at all,
// so the old names lead to the vanilla-style ship of the same tier.
const $Vars = Vars;
const GONE = {frostling: "minnow", rime: "risso", floe: "minke", sleet: "bryde", snowdrift: "sei", icebreaker: "omura", permafrost: "bowhead", glacier: "cachalot", avalanche: "leviathan", boreas: "kraken", "absolute-zero": "tiamat"};
let n = 0;
Events.on(EventType.ContentInitEvent, () => {
    let names = Reflect.get($Vars.content, "contentNameMap")[ContentType.unit.ordinal()];
    for(let k in GONE){ let to = $Vars.content.unit("synapse-" + GONE[k]) || $Vars.content.unit(GONE[k]); if(to != null && !names.containsKey("synapse-" + k)){ names.put("synapse-" + k, to); n++; } }
});
module.exports = {names: GONE, count: () => n};
