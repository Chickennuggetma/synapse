// v23.4: capturing the five late sectors opens the top of the tech tree. Every sector lets the player research one more unit tier
// and/or the last turrets of some lines. Only a SectorComplete objective is added, so whatever a save has already researched stays.
const $Vars = Vars;
(function(){
const P = {      // sector: [unit tier (0 = none), turrets and gates]
    "ironvein-assembly": [8, ["phantasm", "stratos", "meteorfall", "stormcaller", "deicide"]],
    "cinder-forges":     [0, ["conflagration", "sunspear", "typhoon", "worldsplitter", "cataclysm"]],
    "marrow-basin":      [9, ["event-horizon", "stormsurge", "eventide"]],
    "overrun-foundry":   [10, ["requiem", "behemoth"]],
    "last-arsenal":      [0, ["gehenna", "ragnarok", "boss-warp-gate"]]
};
const ROMAN = {8: "VIII", 9: "IX", 10: "X"};
const LINES = require("order").lines;      // require only works while the scripts load
let stats = {units: 0, blocks: 0, missing: []};
function tie(c, s){
    if(c == null || c.techNode == null) return false;
    if(c.techNode.objectives.contains(boolf($c1(s)))) return true;
    c.techNode.objectives.add(new Objectives.SectorComplete(s)); return true;
}
function apply(){
    Object.keys(P).forEach($f2);
}
module.exports = {apply: apply, stats: stats, table: P};
function $c1(s){ return o => o instanceof Objectives.SectorComplete && o.preset == s; }
function $f2(k){
        let s = $Vars.content.getByName(ContentType.sector, "synapse-" + k); if(s == null){ stats.missing.push(k); return; }
        let t = P[k][0], won = [];
        if(t > 0) LINES.forEach($c3(t, s));
        P[k][1].forEach($c4(s, won));
        s.description += "\n\n[accent]Capture it to research:[] " + (t > 0 ? "tier " + ROMAN[t] + " units, " : "") + won.join(", ") + ".";
    }
function $c3(t, s){ return l => { if(l.length < 10) return; let n = l[l.length == 11 ? t : t - 1];      // most lines begin with a tier 0 unit
            if(tie($Vars.content.unit("synapse-" + n), s)) stats.units++; else stats.missing.push(n); }; }
function $c4(s, won){ return n => { let b = $Vars.content.block("synapse-" + n); if(tie(b, s)){ stats.blocks++; won.push(b.localizedName); } else stats.missing.push(n); }; }
})();
