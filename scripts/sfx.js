// v4.7: extra sound cues built on kit.js. Sound files live in the mod's sounds/ folder (made with ElevenLabs).
//  * missile silos (Tiamat, Paramount, Chromodoris, Thalassa) grind shut just after launch
//  * missile hatches (Kraken, Tiamat, Leviathan Maelstrom launchers) clang shut when they stop firing
let kit = require("kit");
let strip = n => n.replace("synapse-", "");
kit.onFall(w => strip(w.name).endsWith("-silo"), 0.985, false, (u, m, x, y) => {
    kit.sound("silo-close").at(x, y, Mathf.random(0.92, 1.05), 1.4);
});
kit.onFall(w => /^(kraken|tiamat)-maelstrom$/.test(strip(w.name)), 0.5, true, (u, m, x, y) => {
    kit.sound("hatch-close").at(x, y, Mathf.random(0.95, 1.1), 0.9);
});
module.exports = {};
