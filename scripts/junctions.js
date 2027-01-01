// v14.34: each Synapse conveyor places its own junction when dragged across another line (junctionReplacement).
// Junction blocks and sprites: tools/gen_v143.py.
(function(){
const PAIRS = [["hyper-conveyor", "hyper-junction"], ["arc-conveyor", "arc-junction"], ["quantum-conveyor", "quantum-junction"]];
Events.on(ContentInitEvent, () => {
    PAIRS.forEach($f1);
});
function $f1(p){
        let c = Vars.content.block("synapse-" + p[0]), j = Vars.content.block("synapse-" + p[1]);
        if(c != null && j != null) c.junctionReplacement = j;
    }
})();
