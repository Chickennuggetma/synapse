// Synapse — settings category and "Neural Command" control panel (client only).

function init(api, cfg){
    let codex = require("codex");
    codex.init(api);                 // v10.0: the Synapse Codex (menu / pause menu / settings)
    Events.on(EventType.ClientLoadEvent, () => {
        let dialog = new BaseDialog("@synapse.panel.title");
        dialog.addCloseButton();

        let statsLabel = null;

        let rebuild = () => {
            let w = Math.min(Core.graphics.getWidth() / Scl.scl(1) - 80, 620);
            let c = dialog.cont;
            c.clear();
            c.pane(cons(p => {
                p.defaults().left().width(w);
                p.add("@synapse.panel.intro").wrap().padBottom(12);
                p.row();
                statsLabel = p.add("").wrap().get();
                statsLabel.update(run(() => {
                    statsLabel.setText(Core.bundle.format("synapse.panel.tracked", api.trackedCount()) + "\n\n" + api.summary());
                }));
                p.row();
                p.table(cons(b => {
                    b.defaults().size(w / 2 - 8, 54).pad(4);
                    b.button("@synapse.panel.save", Icon.save, () => {
                        api.save();
                        Vars.ui.showInfoToast("@synapse.saved", 2);
                    });
                    b.button("@synapse.panel.export", Icon.export, () => {
                        Core.app.setClipboardText(api.exportText());
                        Vars.ui.showInfoToast("@synapse.exported", 3);
                    });
                    b.row();
                    b.button("@synapse.panel.import", Icon.download, () => {
                        Vars.ui.showConfirm("@synapse.panel.import", "@synapse.import.confirm", () => {
                            try{
                                api.importText(Core.app.getClipboardText());
                                Vars.ui.showInfoToast("@synapse.imported", 3);
                            }catch(e){
                                Vars.ui.showErrorMessage(Core.bundle.get("synapse.import.failed") + "\n" + e);
                            }
                        });
                    });
                    b.button("@synapse.panel.reset", Icon.trash, () => {
                        Vars.ui.showConfirm("@synapse.panel.reset", "@synapse.reset.confirm", () => {
                            api.reset();
                            Vars.ui.showInfoToast("@synapse.resetdone", 3);
                        });
                    });
                })).padTop(12);
                p.row();
                p.add(Core.bundle.format("synapse.panel.file", api.file.absolutePath())).color(Color.lightGray).wrap().padTop(10);
            })).grow();
        };

        dialog.shown(run(rebuild));
        api.showPanel = () => dialog.show();

        Vars.ui.settings.addCategory("@synapse.settings", Icon.terminal, t => {
            t.pref(extend(SettingsMenuDialog.SettingsTable.Setting, "synapse-codex", {
                add(table){
                    table.button("Open the Synapse Codex", Icon.book, () => codex.show()).size(320, 60).left().padBottom(8);
                    table.row();
                }
            }));
            t.checkPref("synapse-height", true);              // v18.1; v18.3: first in the list
            t.checkPref("synapse-heightinfo", false);
            t.checkPref("synapse-flashwarning", true);         // v17.3
            t.checkPref("synapse-spectator", false);          // v14.88
            t.sliderPref("synapse-spectator-cooldown", 10, 2, 30, 1, i => i + " s");   // v14.91
            t.sliderPref("synapse-spectator-zoom", 100, 20, 500, 10, i => i + "%"); t.checkPref("synapse-spectator-fit", true);       // v18.6
            t.sliderPref("synapse-zoomout", 4, 1, 20, 1, i => i + "x");   // v18.0
            require("sandcore").prefs(t);
            t.checkPref("synapse-jokes", true, b => require("jokes").apply());         // v23.5
            t.checkPref("synapse-modwaves", true);
            t.checkPref("synapse-shockwaves", true);
            require("terrainview").prefs(t); require("sectors").prefs(t);
            t.checkPref("synapse-enemybuild", true);
            t.checkPref("synapse-enabled", true);
            t.checkPref("synapse-learning", true);
            t.checkPref("synapse-override-rts", true);
            t.sliderPref("synapse-autocommand", 0, 0, 3, 1, v => v == 0 ? Core.bundle.get("synapse.autocommand.off") : v == 1 ? Core.bundle.get("command.neural") : v == 2 ? Core.bundle.get("command.vanguard") : Core.bundle.get("synapse.autocommand.guard"));
            t.sliderPref("synapse-temperature", 10, 2, 30, 1, v => (v / 10).toFixed(1));
            t.checkPref("synapse-fusion", true);
            t.checkPref("synapse-spar-hud", true);
            t.checkPref("synapse-wildlife", true);
            t.checkPref("synapse-autoupgrade", false);
            t.checkPref("synapse-veterancy", true);
            t.checkPref("synapse-bossbar", true);
            t.sliderPref("synapse-fusion-count", 4, 2, 10, 1, v => v + " units");
            t.sliderPref("synapse-fusion-threshold", 60, 0, 400, 10, v => v == 0 ? "always" : v + " enemies");
            t.pref(extend(SettingsMenuDialog.SettingsTable.Setting, "synapse-panel", {
                add(table){
                    table.button("@synapse.panel.open", Icon.chartBar, () => dialog.show()).size(320, 60).left().padTop(8);
                    table.row();
                }
            }));
        });
    });
}

module.exports = {init: init};
