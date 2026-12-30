// v6.7: map editor integration for the Spar. While the editor is open, a Spar panel sits at the top of the screen:
//  * the four Spar teams (the editor itself only offers the six base teams), to paint Spar blocks for any colony;
//  * every Spar block (hearts, nodes, tissue, organs, turrets, walls, worker buildings) as a palette;
//  * a settings dialog for the map's Synapse rules: the "Spar war" watcher rule (player team invincible and
//    untargetable, as on War of the Spar), the size cap of each colony, and the crux/malis faction armies.
// Settings are stored in the map's rules, so they travel with the map.
var globalSettings = null;
if(!Vars.headless){
    let panel = null, open = true, blocks = null, broken = false;
    const TEAMS = [[13, "Rose", "ff9ccb"], [14, "Azure", "a8dcff"], [15, "Verdant", "c2f5a8"], [16, "Violet", "e2b8ff"]];

    function sparBlocks(){
        if(blocks == null){
            blocks = [];
            Vars.content.blocks().each(cons(b => { if(b.name.indexOf("synapse-spar-") == 0 && b.inEditor && Core.atlas.isFound(b.uiIcon)) blocks.push(b); }));
        }
        return blocks;
    }
    function tags(){ return Vars.state.rules.tags; }
    function putTag(k, v){
        if(v == null){ tags().remove(k); if(Vars.editor.tags != null) Vars.editor.tags.remove(k); }
        else{ tags().put(k, v); if(Vars.editor.tags != null) Vars.editor.tags.put(k, v); }
    }
    function pencil(){ try{ Vars.ui.editor.getView().setTool(EditorTool.pencil); }catch(e){ try{ Vars.editor.setTool(EditorTool.pencil); }catch(e2){} } }
    function heartsByTeam(){
        let n = {13: 0, 14: 0, 15: 0, 16: 0};
        try{ Vars.editor.tiles().eachTile(cons(t => { if(t.build != null && t.isCenter() && t.block() instanceof CoreBlock && n[t.team().id] != null) n[t.team().id]++; })); }catch(e){}
        return n;
    }

    globalSettings = () => settings();
    function settings(){
        let d = new BaseDialog("Synapse: map settings");
        d.addCloseButton();
        let c = d.cont;
        c.defaults().left().pad(4);
        let h = heartsByTeam();
        let W = Math.min(520, Core.graphics.getWidth() / Scl.scl(1) - 60);
        let note = (txt) => { let l = new Label(txt); l.setWrap(true); c.add(l).width(W).row(); };
        note("[lightgray]Spar hearts: " + TEAMS.map(t => "[#" + t[2] + "]" + t[1] + " " + h[t[0]]).join("[lightgray], "));
        let war = tags().get("synapse.sparwar", "") != "";
        c.check("Spar war", war, v => {
            let ids = TEAMS.filter(t => h[t[0]] > 0).map(t => t[0]);
            if(ids.length == 0) ids = [13];
            putTag("synapse.sparwar", v ? ids.join(",") + ";" + Vars.state.rules.defaultTeam.name : null);
        }).row();
        note("[gray]The player's team can't be hurt or targeted, as on War of the Spar. Watch the colonies fight.");
        let mt = parseInt(tags().get("synapse.spar.maxTissue", "7000")) || 7000;
        let lab = new Label("Colony size cap: " + mt + " tissue");
        c.add(lab).row();
        let sl = new Slider(1000, 12000, 500, false);
        sl.setValue(mt);
        sl.changed(() => { let v = Math.round(sl.getValue()); lab.setText("Colony size cap: " + v + " tissue"); putTag("synapse.spar.maxTissue", "" + v); });
        c.add(sl).width(Math.min(360, W)).row();
        let f = tags().get("synapse.factions", "");
        let has = n => f.split(",").map(s => s.trim()).indexOf(n) >= 0;
        let armies = {crux: has("crux"), malis: has("malis")};
        let upd = () => { let l = Object.keys(armies).filter(k => armies[k]); putTag("synapse.factions", l.length > 0 ? l.join(",") : null); };
        c.check("Crux armies", armies.crux, v => { armies.crux = v; upd(); }).row();
        c.check("Malis armies", armies.malis, v => { armies.malis = v; upd(); }).row();
        note("[gray]Armies are raised every 75 s at that team's cores and climb the tiers over the game.");
        note("[gray]Tip: pick a Spar team in the Spar panel, then place a Spar Heart. A colony grows from any heart.");
        d.show();
    }

    function build(){
        panel = new Table(Styles.black6);
        panel.margin(6);
        panel.touchable = Touchable.enabled;
        rebuild();
        panel.update(() => {
            panel.visible = Core.scene.getDialog() == Vars.ui.editor;
            panel.pack();
            panel.setPosition((Core.graphics.getWidth() - panel.getWidth()) / 2, Core.graphics.getHeight() - panel.getHeight() - 4);
        });
        Core.scene.add(panel);
    }
    function rebuild(){
        panel.clearChildren();
        let head = panel.table().growX().get();
        head.add("[#ff9ccb]Spar").padRight(8);
        head.button(open ? "-" : "+", Styles.cleart, () => { open = !open; rebuild(); }).size(32);
        head.button(Icon.settings, Styles.cleari, 24, () => settings()).size(32).tooltip("Synapse map settings");
        if(!open) return;
        panel.row();
        let teams = panel.table().get();
        TEAMS.forEach(t => {
            let team = Team.get(t[0]);
            teams.button("[#" + t[2] + "]" + t[1], Styles.togglet, () => { Vars.editor.drawTeam = team; }).size(104, 34).pad(1)
                .checked(boolf(b => Vars.editor.drawTeam == team)).tooltip("Paint for the " + t[1] + " Spar");
        });
        panel.row();
        let grid = panel.table().get(), i = 0;
        sparBlocks().forEach(b => {
            grid.button(new TextureRegionDrawable(b.uiIcon), Styles.clearNoneTogglei, 24, () => {
                Vars.editor.drawBlock = b;
                if(!(Vars.editor.drawTeam.id >= 13 && Vars.editor.drawTeam.id <= 16)) Vars.editor.drawTeam = Team.get(13);
                pencil();
            }).size(34).checked(boolf(x => Vars.editor.drawBlock == b)).tooltip(b.localizedName);
            if(++i % 16 == 0) grid.row();
        });
    }

    Events.run(Trigger.update, () => {
        if(broken) return;
        try{
            let shown = Vars.ui != null && Vars.ui.editor != null && Vars.ui.editor.isShown();
            if(shown && panel == null) build();
            else if(!shown && panel != null){ panel.remove(); panel = null; }
        }catch(e){ Log.err("[Synapse] editor panel: " + e); broken = true; if(panel != null) panel.remove(); panel = null; }
    });
}

module.exports = {settings: () => { if(globalSettings) globalSettings(); }};
