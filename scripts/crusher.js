// v15.06: the Scrap Crusher (2x2; silicon, lead, graphite) crushes ANY item into Scrap. The dearer the item, the more
// scrap: scrap per item = 2 x cost^1.5 (Item.cost; fractions carry over), so Copper gives 0.7, Graphite 2, Surge 2.6,
// Plastanium 3, a Titan Core 29. One item every 8 ticks (7.5 a second) while powered; Scrap itself is refused.
const $Items = Items;
(function(){
const RATE = 8;
const value = item => 2 * Math.pow(Math.max(0.1, item.cost), 1.5);
const CR = extend(GenericCrafter, "scrap-crusher", {
    setStats(){
        this.super$setStats();
        try{ this.stats.add(Stat.input, "any item - dearer items give more scrap"); }catch(e){}
    }
});
CR.outputItem = new ItemStack($Items.scrap, 1);
CR.craftTime = RATE;
CR.itemCapacity = 20;
CR.hasItems = true;
CR.consumePower(0.6);
CR.buildType = prov(() => { let acc = 0; return extend(GenericCrafter.GenericCrafterBuild, CR, {
    acceptItem(source, item){
        return item != $Items.scrap && this.items.total() - this.items.get($Items.scrap) < 10;
    },
    shouldConsume(){ return this.items.get($Items.scrap) < CR.itemCapacity; },
    updateTile(){
        this.dump($Items.scrap);
        if(this.efficiency <= 0 || !this.shouldConsume()) return;
        this.progress += this.getProgressIncrease(RATE);
        this.warmup = Mathf.approachDelta(this.warmup, 1, 0.02);
        if(this.progress < 1) return;
        this.progress %= 1;
        let it = null;
        Vars.content.items().each(cons(i => { if(it == null && i != $Items.scrap && this.items.get(i) > 0) it = i; }));
        if(it == null) return;
        this.items.remove(it, 1);
        acc += value(it);
        while(acc >= 1 && this.items.get($Items.scrap) < CR.itemCapacity){ this.items.add($Items.scrap, 1); acc -= 1; }
        CR.craftEffect.at(this.x, this.y);
    }
}); });
module.exports = {block: CR, value: value};
})();
