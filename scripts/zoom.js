// v18.0: zooming out further than the game allows (Settings > Synapse; user: so that Genesis' whole beam fits on the screen). The game keeps the
// farthest zoom in renderer.minZoom. Cutscene cameras count in the same number, so it is put back while one runs.
const $Vars = Vars;
(function(){
const NORMAL = 1.5; let mine = -1;
Events.run(Trigger.update, () => {
    if($Vars.headless) return; let r = $Vars.renderer, cut = $Vars.control.input.logicCutscene, want = NORMAL / Math.max(1, Core.settings.getInt("synapse-zoomout", 4));
    if(cut){ if(mine > 0 && r.minZoom == mine && !Core.settings.getBool("synapse-spectator", false)){ r.minZoom = NORMAL; mine = -1; } return; }
    if(r.minZoom != want){ r.minZoom = want; mine = r.minZoom; }
});
module.exports = {NORMAL: NORMAL};
})();
