// v23.2.2: buttons of Synapse that belong to the selected block sit in the top right corner on phones: the bottom of the
// screen is where the block menu, the game's own buttons and the thumbs are. Below the minimap and the Sandbox button if those
// show; under each other on an upright phone, side by side on one held sideways (the block menu reaches high up there).
const box = {open: () => false, shown: () => false};      // sandbox.js puts its own in
const mini = () => Core.settings.getBool("minimap", false) ? 160 : 0;
const add = (t, i) => {
    t.top().right(); let was = "";
    t.update(run(() => {
        let up = Core.scene.getWidth() < 700, m = mini() + (box.shown() ? 46 : 2) + (up ? i * 48 : 0), s = 4 + (up ? 0 : i * 142);
        if(m + "," + s != was){ was = m + "," + s; t.marginTop(m); t.marginRight(s); t.invalidate(); }
    }));
};
module.exports = {add: add, box: box};
