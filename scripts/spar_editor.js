// v6.7: map editor integration for the Spar. While the editor is open, a Spar panel sits at the top of the screen:
//  * the four Spar teams (the editor itself only offers the six base teams), to paint Spar blocks for any colony;
//  * every Spar block (hearts, nodes, tissue, organs, turrets, walls, worker buildings) as a palette;
//  * a settings dialog for the map's Synapse rules: the "Spar war" watcher rule (player team invincible and
//    untargetable, as on War of the Spar), the size cap of each colony, and the crux/malis faction armies.
// Settings are stored in the map's rules, so they travel with the map.
const $Vars = Vars, $Core = Core, $Math = Math;
var globalSettings = null;
if(!$Vars.headless){
    let panel = null, open = true, blocks = null, broken = false;
    const TEAMS = [[13, "Rose", "ff9ccb"], [14, "Azure", "a8dcff"], [15, "Verdant", "c2f5a8"], [16, "Violet", "e2b8ff"]];

    function sparBlocks(){
        if(blocks == null){
            blocks = [];
            $Vars.content.blocks().each(cons(b => { if(b.name.indexOf("synapse-spar-") == 0 && b.inEditor && $Core.atlas.isFound(b.uiIcon)) blocks.push(b); }));
        }
        return blocks;
    }
    function tags(){ return $Vars.state.rules.tags; }
    function putTag(k, v){
        if(v == null){ tags().remove(k); if($Vars.editor.tags != null) $Vars.editor.tags.remove(k); }
        else{ tags().put(k, v); if($Vars.editor.tags != null) $Vars.editor.tags.put(k, v); }
    }
    function pencil(){ $t1(); }
    function heartsByTeam(){
        let n = {13: 0, 14: 0, 15: 0, 16: 0};
        $t2(n);
        return n;
    }

    globalSettings = () => settings();
    function settings(){
        let d = new BaseDialog("Synapse: map settings");
        d.addCloseButton();
        let c = d.cont;
        c.defaults().left().pad(4);
        let h = heartsByTeam();
        let W = $Math.min(520, $Core.graphics.getWidth() / Scl.scl(1) - 60);
        let note = $c3(c, W);
        note("[lightgray]Spar hearts: " + TEAMS.map($c4(h)).join("[lightgray], "));
        let war = tags().get("synapse.sparwar", "") != "";
        c.check("Spar war", war, $c5(TEAMS, h, putTag)).row();
        note("[gray]The player's team can't be hurt or targeted, as on War of the Spar. Watch the colonies fight.");
        let mt = parseInt(tags().get("synapse.spar.maxTissue", "7000")) || 7000;
        let lab = new Label("Colony size cap: " + mt + " tissue");
        c.add(lab).row();
        let sl = new Slider(1000, 12000, 500, false);
        sl.setValue(mt);
        sl.changed($c6(sl, lab, putTag));
        c.add(sl).width($Math.min(360, W)).row();
        let f = tags().get("synapse.factions", "");
        let has = $c7(f);
        let armies = {crux: has("crux"), malis: has("malis")};
        let upd = $c8(armies, putTag);
        c.check("Crux armies", armies.crux, $c9(armies, upd)).row();
        c.check("Malis armies", armies.malis, $c10(armies, upd)).row();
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
            panel.visible = $Core.scene.getDialog() == $Vars.ui.editor;
            panel.pack();
            panel.setPosition(($Core.graphics.getWidth() - panel.getWidth()) / 2, $Core.graphics.getHeight() - panel.getHeight() - 4);
        });
        $Core.scene.add(panel);
    }
    function rebuild(){
        panel.clearChildren();
        let head = panel.table().growX().get();
        head.add("[#ff9ccb]Spar").padRight(8);
        head.button(open ? "-" : "+", Styles.cleart, () => { open = !open; rebuild(); }).size(32);
        head.button(Icon.settings, Styles.cleari, 24, $c11(settings)).size(32).tooltip("Synapse map settings");
        if(!open) return;
        panel.row();
        let teams = panel.table().get();
        TEAMS.forEach($c12(teams));
        panel.row();
        let grid = panel.table().get(), i = 0;
        sparBlocks().forEach(b => {
            grid.button(new TextureRegionDrawable(b.uiIcon), Styles.clearNoneTogglei, 24, $c13(b, pencil)).size(34).checked(boolf($c14(b))).tooltip(b.localizedName);
            if(++i % 16 == 0) grid.row();
        });
    }

    Events.run(Trigger.update, () => {
        if(broken) return;
        try{
            let shown = $Vars.ui != null && $Vars.ui.editor != null && $Vars.ui.editor.isShown();
            if(shown && panel == null) build();
            else if(!shown && panel != null){ panel.remove(); panel = null; }
        }catch(e){ Log.err("[Synapse] editor panel: " + e); broken = true; if(panel != null) panel.remove(); panel = null; }
    });
}

module.exports = {settings: () => { if(globalSettings) globalSettings(); }};
function $t1(){ try{ $b1(); }catch(e){ try{ $Vars.editor.setTool(EditorTool.pencil); }catch(e2){} } }
function $b1(){ $Vars.ui.editor.getView().setTool(EditorTool.pencil); }
function $t2(n){ try{ $b2(n); }catch(e){} }
function $b2(n){ $Vars.editor.tiles().eachTile(cons($c15(n))); }
function $c3(c, W){ return (txt) => { let l = new Label(txt); l.setWrap(true); c.add(l).width(W).row(); }; }
function $c4(h){ return t => "[#" + t[2] + "]" + t[1] + " " + h[t[0]]; }
function $c5(TEAMS, h, putTag){ return v => {
            let ids = TEAMS.filter($c16(h)).map($f17);
            if(ids.length == 0) ids = [13];
            putTag("synapse.sparwar", v ? ids.join(",") + ";" + $Vars.state.rules.defaultTeam.name : null);
        }; }
function $c6(sl, lab, putTag){ return () => { let v = $Math.round(sl.getValue()); lab.setText("Colony size cap: " + v + " tissue"); putTag("synapse.spar.maxTissue", "" + v); }; }
function $c7(f){ return n => f.split(",").map($f18).indexOf(n) >= 0; }
function $c8(armies, putTag){ return () => { let l = Object.keys(armies).filter($c19(armies)); putTag("synapse.factions", l.length > 0 ? l.join(",") : null); }; }
function $c9(armies, upd){ return v => { armies.crux = v; upd(); }; }
function $c10(armies, upd){ return v => { armies.malis = v; upd(); }; }
function $c11(settings){ return () => settings(); }
function $c12(teams){ return t => {
            let team = Team.get(t[0]);
            teams.button("[#" + t[2] + "]" + t[1], Styles.togglet, $c20(team)).size(104, 34).pad(1)
                .checked(boolf($c21(team))).tooltip("Paint for the " + t[1] + " Spar");
        }; }
function $c13(b, pencil){ return () => {
                $Vars.editor.drawBlock = b;
                if(!($Vars.editor.drawTeam.id >= 13 && $Vars.editor.drawTeam.id <= 16)) $Vars.editor.drawTeam = Team.get(13);
                pencil();
            }; }
function $c14(b){ return x => $Vars.editor.drawBlock == b; }
function $c15(n){ return t => { if(t.build != null && t.isCenter() && t.block() instanceof CoreBlock && n[t.team().id] != null) n[t.team().id]++; }; }
function $c16(h){ return t => h[t[0]] > 0; }
function $f17(t){ return (t[0]); }
function $f18(s){ return (s.trim()); }
function $c19(armies){ return k => armies[k]; }
function $c20(team){ return () => { $Vars.editor.drawTeam = team; }; }
function $c21(team){ return b => $Vars.editor.drawTeam == team; }
