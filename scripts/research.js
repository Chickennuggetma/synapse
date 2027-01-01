// v15.03: tidies the Synapse half of the tech tree once all content is loaded.
//  1. Size families (sizes.js) research in their listed order: every Synapse member's parent is the member before it
//     (a Mini block stays under its full block).
//  2. Unit lines (order.js) research tier by tier: tier N's parent is tier N-1.
//  3. A Serpulo Synapse node never hangs on the Erekir tree (or the reverse); a stray one moves to its family / line
//     parent, or to the root of its own planet.
//  4. Research costs are compressed: a node may cost at most CAP items in total. Above KNEE the total grows with the
//     square root of the old cost, so expensive content stays more expensive than cheap content, but the dearest
//     Synapse node now costs about as much as vanilla's dearest (Tetrative Reconstructor, ~470k) instead of millions.
// Research progress is kept by item name in the settings, so saved progress carries over.
(function(){
const PRIZES = require("prizes");      // v23.4
const KNEE = 40000, CAP = 600000;
const isMod = c => c != null && c.minfo != null && c.minfo.mod != null && c.minfo.mod.name == "synapse";
let stats = {added: 0, moved: 0, cycles: 0, cheaper: 0, planet: 0, before: 0, after: 0};

function rootOf(n){ let r = n; while(r.parent != null) r = r.parent; return r; }
function under(n, anc){ for(let p = n; p != null; p = p.parent) if(p == anc) return true; return false; }
function reparent(node, parent){
    if(node == null || parent == null || node.parent == parent || node == parent) return false;
    if(under(parent, node)){ stats.cycles++; Log.debug("[Synapse] research: " + node.content.name + " stays (under it: " + parent.content.name + ")"); return false; }      // would make a loop
    if(node.parent != null) node.parent.children.remove(node);
    else TechTree.roots.remove(node);
    if(!parent.children.contains(node)) parent.children.add(node);
    node.parent = parent;
    node.planet = parent.planet;
    node.rootNode = parent.rootNode == null ? parent : parent.rootNode;
    stats.moved++;
    return true;
}
function nodeOf(name, type){
    let c = type == "unit" ? Vars.content.unit(name) : Vars.content.block(name);
    return c == null || c.techNode == null || TechTree.all.indexOf(c.techNode) < 0 ? null : c.techNode;
}
function erekirOnly(c){      // built from an Erekir-only item (beryllium, tungsten, oxide, carbide...)
    try{
        let req = c instanceof Block ? c.requirements : c instanceof UnitType ? c.getTotalRequirements() : null;
        if(req == null) return false;
        for(let i = 0; i < req.length; i++) if(Items.erekirOnlyItems.contains(req[i].item)) return true;
        return false;
    }catch(e){ return false; }
}

function chains(){
    let minis = new ObjectSet();
    try{ require("mini").pairs.forEach(p => minis.add(p[0])); }catch(e){}
    let fams = [];
    try{ fams = require("sizes").familyNames; }catch(e){}
    fams.forEach(names => {
        let prev = {s: null, e: null};       // the member before, on each planet's tree (vanilla Payload Loader is Erekir's)
        names.forEach(n => {
            if(minis.contains(n)) return;
            let node = nodeOf(n, "block");
            if(node == null) return;
            let mine = isMod(node.content) ? (erekirOnly(node.content) ? "e" : "s") : (rootOf(node).content == Blocks.coreBastion ? "e" : "s");
            if(prev[mine] != null && isMod(node.content)) reparent(node, prev[mine]);
            prev[mine] = node;
        });
    });
    let lines = [];
    try{ lines = require("order").lines; }catch(e){}
    lines.forEach(line => {
        let prev = null;
        line.forEach(n => {
            let node = nodeOf("synapse-" + n, "unit");
            if(node == null) return;
            if(prev != null) reparent(node, prev);
            prev = node;
        });
    });
}

function planets(){
    let sr = TechTree.roots.find(boolf(r => r.content == Blocks.coreShard)), er = TechTree.roots.find(boolf(r => r.content == Blocks.coreBastion));
    TechTree.all.each(cons(n => {
        if(!isMod(n.content) || n.parent == null || !(n.content instanceof Block || n.content instanceof UnitType)) return;
        let r = rootOf(n), ek = erekirOnly(n.content);
        if(r == er && !ek && sr != null){ reparent(n, sr); stats.planet++; }
        else if(r == sr && ek && er != null){ reparent(n, er); stats.planet++; }
    }));
}

function produced(){
    let sr = TechTree.roots.find(boolf(r => r.content == Blocks.coreShard));
    let makes = (b, c) => {
        try{
            if(b.outputLiquid != null && b.outputLiquid.liquid == c) return true;
            if(b.outputLiquids != null) for(let i = 0; i < b.outputLiquids.length; i++) if(b.outputLiquids[i].liquid == c) return true;
            if(b.outputItem != null && b.outputItem.item == c) return true;
            if(b.outputItems != null) for(let i = 0; i < b.outputItems.length; i++) if(b.outputItems[i].item == c) return true;
        }catch(e){}
        return false;
    };
    let add = c => {
        if(!isMod(c) || (c.techNode != null && TechTree.all.contains(c.techNode))) return;
        let maker = Vars.content.blocks().find(boolf(b => b.techNode != null && TechTree.all.contains(b.techNode) && makes(b, c)));
        if(maker == null) return;
        let node = new TechTree.TechNode(maker.techNode, c, c.researchRequirements());
        node.objectives.add(new Objectives.Produce(c));
        stats.added++;
    };
    Vars.content.liquids().each(cons(add));
    Vars.content.items().each(cons(add));
}

function costs(){
    TechTree.all.each(cons(n => {
        if(!isMod(n.content) || n.requirements == null || n.requirements.length == 0) return;
        let tot = 0;
        for(let i = 0; i < n.requirements.length; i++) tot += n.requirements[i].amount;
        stats.before = Math.max(stats.before, tot);
        if(tot > KNEE){
            let goal = Math.min(CAP, KNEE * Math.sqrt(tot / KNEE)), f = goal / tot;
            let req = [];
            for(let i = 0; i < n.requirements.length; i++){ let s = n.requirements[i]; req.push(new ItemStack(s.item, Math.max(1, Math.round(s.amount * f)))); }
            let arr = java.lang.reflect.Array.newInstance(ItemStack, req.length);
            for(let i = 0; i < req.length; i++) arr[i] = req[i];
            n.setupRequirements(arr);
            stats.cheaper++;
            tot = 0; req.forEach(s => tot += s.amount);
        }
        stats.after = Math.max(stats.after, tot);
    }));
}

Events.on(EventType.ContentInitEvent, () => {
    try{ chains(); }catch(e){ Log.err("[Synapse] research chains: " + e); }
    try{ planets(); }catch(e){ Log.err("[Synapse] research planets: " + e); }
    try{ produced(); }catch(e){ Log.err("[Synapse] research liquids: " + e); }
    try{ costs(); }catch(e){ Log.err("[Synapse] research costs: " + e); }
    try{ PRIZES.apply(); }catch(e){ Log.err("[Synapse] research prizes: " + e); }
    Log.info("[Synapse] research: " + stats.moved + " nodes reordered (" + stats.planet + " moved to their planet, " + stats.cycles +
        " loops skipped), " + stats.added + " liquids / items added, " + stats.cheaper + " costs compressed, dearest " + stats.before + " -> " + stats.after + " items");
});

module.exports = {stats: stats, KNEE: KNEE, CAP: CAP};
})();
