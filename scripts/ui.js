// Synapse — settings category and "Neural Command" control panel (client only).

const $Vars = Vars, $Core = Core;
function init(api, cfg){
    let codex = require("codex");
    codex.init(api);                 // v10.0: the Synapse Codex (menu / pause menu / settings)
    Events.on(EventType.ClientLoadEvent, $c2(api, codex));
}

module.exports = {init: init};
function $t1(api){ try{ $b1(api); }catch(e){
                                $Vars.ui.showErrorMessage($Core.bundle.get("synapse.import.failed") + "\n" + e);
                            } }
function $b1(api){
                                api.importText($Core.app.getClipboardText());
                                $Vars.ui.showInfoToast("@synapse.imported", 3);
                            }
function $c2(api, codex){ return () => {
        let dialog = new BaseDialog("@synapse.panel.title");
        dialog.addCloseButton();

        let statsLabel = null;

        let rebuild = () => {
            let w = Math.min($Core.graphics.getWidth() / Scl.scl(1) - 80, 620);
            let c = dialog.cont;
            c.clear();
            c.pane(cons(p => {
                p.defaults().left().width(w);
                p.add("@synapse.panel.intro").wrap().padBottom(12);
                p.row();
                statsLabel = p.add("").wrap().get();
                statsLabel.update(run(() => {
                    statsLabel.setText($Core.bundle.format("synapse.panel.tracked", api.trackedCount()) + "\n\n" + api.summary());
                }));
                p.row();
                p.table(cons($c3(w, api))).padTop(12);
                p.row();
                p.add($Core.bundle.format("synapse.panel.file", api.file.absolutePath())).color(Color.lightGray).wrap().padTop(10);
            })).grow();
        };

        dialog.shown(run(rebuild));
        api.showPanel = $c4(dialog);

        $Vars.ui.settings.addCategory("@synapse.settings", Icon.terminal, $c5(codex, dialog));
    }; }
function $c3(w, api){ return b => {
                    b.defaults().size(w / 2 - 8, 54).pad(4);
                    b.button("@synapse.panel.save", Icon.save, $c6(api));
                    b.button("@synapse.panel.export", Icon.export, $c7(api));
                    b.row();
                    b.button("@synapse.panel.import", Icon.download, $c8(api));
                    b.button("@synapse.panel.reset", Icon.trash, $c9(api));
                }; }
function $c4(dialog){ return () => dialog.show(); }
function $c5(codex, dialog){ return t => {
            t.pref(extend(SettingsMenuDialog.SettingsTable.Setting, "synapse-codex", {
                add(table){
                    table.button("Open the Synapse Codex", Icon.book, $c10(codex)).size(320, 60).left().padBottom(8);
                    table.row();
                }
            }));
            t.checkPref("synapse-height", true);              // v18.1; v18.3: first in the list
            t.checkPref("synapse-heightinfo", false);
            t.checkPref("synapse-flashwarning", true);         // v17.3
            t.checkPref("synapse-spectator", false);          // v14.88
            t.sliderPref("synapse-spectator-cooldown", 10, 2, 30, 1, $f11);   // v14.91
            t.sliderPref("synapse-spectator-zoom", 100, 20, 500, 10, $f12); t.checkPref("synapse-spectator-fit", true);       // v18.6
            t.sliderPref("synapse-zoomout", 4, 1, 20, 1, $f13);   // v18.0
            require("sandcore").prefs(t);
            t.checkPref("synapse-jokes", true, $f14);         // v23.5
            t.checkPref("synapse-modwaves", true);
            t.checkPref("synapse-shockwaves", true);
            require("terrainview").prefs(t); require("sectors").prefs(t);
            t.checkPref("synapse-enemybuild", true);
            t.checkPref("synapse-enabled", true);
            t.checkPref("synapse-learning", true);
            t.checkPref("synapse-override-rts", true);
            t.sliderPref("synapse-autocommand", 0, 0, 3, 1, $f15);
            t.sliderPref("synapse-temperature", 10, 2, 30, 1, $f16);
            t.checkPref("synapse-fusion", true);
            t.checkPref("synapse-spar-hud", true);
            t.checkPref("synapse-wildlife", true);
            t.checkPref("synapse-autoupgrade", false);
            t.checkPref("synapse-veterancy", true);
            t.checkPref("synapse-bossbar", true);
            t.sliderPref("synapse-fusion-count", 4, 2, 10, 1, $f17);
            t.sliderPref("synapse-fusion-threshold", 60, 0, 400, 10, $f18);
            t.pref(extend(SettingsMenuDialog.SettingsTable.Setting, "synapse-panel", {
                add(table){
                    table.button("@synapse.panel.open", Icon.chartBar, $c19(dialog)).size(320, 60).left().padTop(8);
                    table.row();
                }
            }));
        }; }
function $c6(api){ return () => {
                        api.save();
                        $Vars.ui.showInfoToast("@synapse.saved", 2);
                    }; }
function $c7(api){ return () => {
                        $Core.app.setClipboardText(api.exportText());
                        $Vars.ui.showInfoToast("@synapse.exported", 3);
                    }; }
function $c8(api){ return () => {
                        $Vars.ui.showConfirm("@synapse.panel.import", "@synapse.import.confirm", $c20(api));
                    }; }
function $c9(api){ return () => {
                        $Vars.ui.showConfirm("@synapse.panel.reset", "@synapse.reset.confirm", $c21(api));
                    }; }
function $c10(codex){ return () => codex.show(); }
function $f11(i){ return (i + " s"); }
function $f12(i){ return (i + "%"); }
function $f13(i){ return (i + "x"); }
function $f14(b){ return (require("jokes").apply()); }
function $f15(v){ return (v == 0 ? $Core.bundle.get("synapse.autocommand.off") : v == 1 ? $Core.bundle.get("command.neural") : v == 2 ? $Core.bundle.get("command.vanguard") : $Core.bundle.get("synapse.autocommand.guard")); }
function $f16(v){ return ((v / 10).toFixed(1)); }
function $f17(v){ return (v + " units"); }
function $f18(v){ return (v == 0 ? "always" : v + " enemies"); }
function $c19(dialog){ return () => dialog.show(); }
function $c20(api){ return () => {
                            $t1(api);
                        }; }
function $c21(api){ return () => {
                            api.reset();
                            $Vars.ui.showInfoToast("@synapse.resetdone", 3);
                        }; }
