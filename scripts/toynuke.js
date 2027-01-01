// v23.5 (user): "every like 10 minutes ... rolls like a 1 in 10 chance ... nuclear attack detected, please prepare ... a worrying countdown from like 2 minutes, and then ... a cutscene ... just a plastic toy nuke that gets launched at your core that just bounces
// right off and does nothing and slowly just awkwardly despawns". Campaign only, a joke (jokes.js). It rolls for the sector that is being played; a random other sector gets the blame.
const $Math = Math, $EventType = EventType, $Vars = Vars, $Core = Core, $Draw = Draw;
(function(){
const jokes = require("jokes"), EVERY = 60 * 600, CHANCE = 0.1, COUNT = 60 * 120, FLY = 200, END = 1180, cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), stats = {rolls: 0, events: 0, bounces: 0}; let roll = 0, E = null, reg = null, ui = null, cam = false, siren = null, squeak = null;
// the bounces after the core: [start, length, height, distance]
const HOPS = [[0, 74, 74, 62], [74, 46, 30, 26], [120, 32, 12, 13], [152, 20, 4, 6]];
Events.on($EventType.ClientLoadEvent, () => { if($Vars.headless) return; reg = $Core.atlas.find("synapse-toy-nuke"); siren = $Vars.tree.loadSound("toy-siren"); squeak = $Vars.tree.loadSound("toy-squeak"); ui = new Table(); ui.setFillParent(true); ui.touchable = Touchable.disabled; ui.top(); ui.visibility = boolp($f4);
    let big = ui.add("").padTop(118).get(); ui.row(); let sub = ui.add("").padTop(2).get(); ui.row(); let clock = ui.add("").padTop(4).get(); [big, sub, clock].forEach($f5); big.setFontScale(1.5); clock.setFontScale(2.4);
    ui.update($c6(big, sub, clock)); $Vars.ui.hudGroup.addChild(ui); });
const free = () => { if(cam){ cam = false; if(!$Vars.headless) $Vars.control.input.logicCutscene = false; } }, stop = () => { E = null; free(); }; Events.on($EventType.WorldLoadBeginEvent, stop); Events.on($EventType.ResetEvent, stop); Events.on($EventType.WorldLoadEvent, () => { roll = 0; });
/** a sector that sounds like it could have done it */
function origin(){ let L = []; $t1(L); return L.length ? String(L[$Math.floor($Math.random() * L.length)].name()) : "somewhere nearby"; }
function start(from){ if(E != null || $Vars.player == null || $Vars.state.rules.defaultTeam.core() == null) return false; stats.events++; E = {t: 0, from: from || origin(), hit: false, side: $Math.random() < 0.5 ? -1 : 1, hop: -1, s: -1}; wail(); return true; }
function wail(){ if(siren != null) $t2(); }
const squeal = (x, y, p, v) => { stats.bounces++; if(squeak != null) squeak.at(x, y, p, v); };
/** where the toy is: x, y on the ground, z = height, r = turn */
function pose(c){ let k = E.t - COUNT, o = {x: c.x, y: c.y, z: 0, r: 0, a: 1, sq: 1}, top = c.block.size * 4; if(k < FLY){ let q = cl(k / FLY, 0, 1); o.x = c.x - E.side * (1 - q) * 430; o.z = 8 + (1 - q) * 300 + $Math.sin(q * $Math.PI) * 60; o.r = E.side * -38 * q - E.side * 12; return o; }
    k -= FLY; let d = top * 0.5, i = 0; for(; i < HOPS.length; i++){ let h = HOPS[i]; if(k < h[0] + h[1]){ let q = (k - h[0]) / h[1]; o.x = c.x + E.side * (d + h[3] * q); o.y = c.y - (i == 0 ? q : 1) * (top + 6); o.z = $Math.sin(q * $Math.PI) * h[2] + (i == 0 ? 8 * (1 - q) : 0); o.r = E.side * (-50 + (i * 130 + q * 130) * -1); o.i = i; o.sq = 1 - 0.3 * $Math.max(0, 1 - q * 7); return o; } d += h[3]; }
    k -= 172; o.i = 4; o.x = c.x + E.side * d + $Math.sin(k / 9) * 2.4 * $Math.max(0, 1 - k / 120); o.y = c.y - top - 6; o.r = E.side * (-50 - 520) + $Math.sin(k / 13) * 9 * $Math.max(0, 1 - k / 160); let gone = E.t - (END + COUNT - 330); if(gone > 0){ o.a = gone < 200 ? ($Math.sin(gone / 9) > 0 ? 1 : 0.35) : cl(1 - (gone - 200) / 130, 0, 1); } return o; }
const flip = () => E.side < 0;
Events.run(Trigger.update, () => { return $t3(); });
Events.run(Trigger.draw, () => { if(E == null || reg == null || E.t < COUNT) return; let c = $Vars.state.rules.defaultTeam.core(); if(c == null) return; let p = pose(c), w = reg.width * reg.scl() * 1.35, h = reg.height * reg.scl() * 1.35 * p.sq * (flip() ? -1 : 1), r = flip() ? 180 + p.r : p.r;
    $Draw.z(Layer.flyingUnit + 1); $Draw.color(0, 0, 0, 0.24 * p.a); $Draw.rect(reg, p.x - p.z * 0.25, p.y - p.z * 0.25 - 2, w, h, r); $Draw.color(1, 1, 1, p.a); $Draw.z(Layer.flyingUnit + 1.1); $Draw.rect(reg, p.x, p.y + p.z, w / $Math.sqrt(p.sq), h, r); $Draw.reset(); });
module.exports = {start: start, stats: stats, state: () => E, stop: stop, COUNT: COUNT, END: END, skip: t => { if(E != null) E.t = t; }, roll: t => { roll = t; }};
function $t1(L){ try{ $b1(L); }catch(e){} }
function $b1(L){ let me = $Vars.state.rules.sector; me.planet.sectors.each(cons($c7(me, L))); }
function $t2(){ try{ $b2(); }catch(e){} }
function $b2(){ siren.play(0.5 * $Core.settings.getInt("sfxvol") / 100); }
function $t3(){ try{ return $b3(); }catch(e){ stop(); Log.err("[Synapse] toy nuke: " + e + " " + (e.lineNumber || "")); } }
function $b3(){
    if(!$Vars.state.isGame() || $Vars.state.isPaused() || $Vars.headless) return; let dt = Time.delta;
    if(E == null){ if(!$Vars.state.isCampaign() || !jokes.on() || $Vars.net.client()) return; if((roll += dt) < EVERY) return; roll = 0; stats.rolls++; if($Math.random() < CHANCE) start(); return; }
    let c = $Vars.state.rules.defaultTeam.core(); if(!jokes.on() || c == null){ stop(); return; } let was = E.t; E.t += dt; let left = COUNT - E.t;
    if(left > 0){ if($Math.floor(was / 1800) != $Math.floor(E.t / 1800)) wail(); let s = $Math.ceil(left / 60); if(s != E.s && s <= 10){ Sounds.uiNotify.play(0.5); Effect.shake(0.6, 8, $Core.camera.position.x, $Core.camera.position.y); } E.s = s; return; }
    if(was < COUNT){ wail(); Sounds.shootMissileLarge.at(c.x, c.y, 0.7, 0.8); cam = true; } let p = pose(c), inp = $Vars.control.input; if(cam){ inp.logicCutscene = true; inp.logicCamPan.set(E.hit ? p.x * 0.8 + c.x * 0.2 + 30 : c.x - E.side * cl(1 - (E.t - COUNT) / FLY, 0, 1) * 60, E.hit ? (p.y + c.y) / 2 : c.y + 20); inp.logicCamSpeed = 0.07; inp.logicCutsceneZoom = 0.5; }
    if(!E.hit && E.t >= COUNT + FLY){ E.hit = true; E.hop = 0; squeal(c.x, c.y, 1, 1.4); Effect.shake(1.2, 8, c.x, c.y); Fx.smoke.at(c.x, c.y); }
    else if(E.hit && p.i > E.hop){ E.hop = p.i; squeal(p.x, p.y, 1 + p.i * 0.12, 1.1 - p.i * 0.24); Fx.unitLandSmall.at(p.x, p.y); } if(E.t > COUNT + FLY + 560) free(); if(E.t > COUNT + END) stop();
}
function $f4(){ return (E != null && $Vars.state.isGame() && $Vars.ui.hudfrag.shown); }
function $f5(l){ l.setAlignment(Align.center); l.setStyle(Styles.outlineLabel); }
function $c6(big, sub, clock){ return () => { if(E == null) return; let left = $Math.max(0, COUNT - E.t), s = $Math.ceil(left / 60), red = $Math.sin(E.t / (left < 600 ? 4 : 11)) > 0 ? "[scarlet]" : "[#ff9a80]"; if(E.hit){ big.setText(E.t > COUNT + FLY + 330 ? "[lightgray]Damage report: none." : ""); sub.setText(E.t > COUNT + FLY + 470 ? "[lightgray]It is a toy." : ""); clock.setText(""); return; }
        big.setText(red + "NUCLEAR ATTACK DETECTED[]"); sub.setText("[white]Launched from [accent]" + E.from + "[white]. Please prepare."); clock.setText(red + (left <= 0 ? "IMPACT" : $Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60))); }; }
function $c7(me, L){ return s => { if(s != me && (s.preset != null || s.hasBase())) L.push(s); }; }
})();
