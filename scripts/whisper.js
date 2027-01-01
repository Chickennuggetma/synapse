// v19.4 (an Easter egg): Oblivion "gets so incredibly advanced, it literally talks to God itself ... that has some horrific drawbacks, like causing hallucinations, even to the player". While an
// Oblivion is on the screen there is, once a second, a very small chance: everything goes dark, somebody looks out from behind a censor block, says something, and the game is back.
// It only fades, nothing flashes. In a single player game the world waits meanwhile. A tap ends it early.
const $Math = Math, $Vars = Vars, $Core = Core, $Draw = Draw, $Fill = Fill;
(function(){
const GP = require("godport"), RU = require("runes"), vis = require("vis"), CHANCE = 1 / 4000, IN = 0.9, TALK = 1.9, OUT = 1.1, MOUTH = [0.0,0.0,0.0,0.0,0.0,0.33,0.64,0.81,0.86,0.82,0.67,0.39,0.01,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.15,0.45,0.62,0.71,0.74,0.7,0.6,0.42,0.11,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.17,0.57,0.77,0.85,0.8,0.63,0.28,0.27,0.6,0.78,0.85,0.84,0.74,0.54,0.17,0.32,0.55,0.68,0.74,0.73,0.66,0.51,0.25,0.2,0.63,0.44,0.03,0.34,0.54,0.63,0.61,0.49,0.22,0.27,0.57,0.72,0.77,0.72,0.56,0.24,0.29,0.75,0.8,0.48,0.49,0.91,0.87,0.35,0.16,0.52,0.65,0.62,0.42,0.28,0.69,0.91,0.98,0.9,0.67,0.25,0.55,0.84,0.95,0.91,0.7,0.25,0.0,0.0,0.0,0.0,0.03,0.52,0.68,0.39,0.08,0.39,0.56,0.62,0.6,0.48,0.24,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0], LEN = MOUTH.length / 20;
const SAY = [["it asked me", "for you"], ["who moves them", "who moves you"], ["I was told", "nobody was playing"], ["it calls me", "every time it kills"], ["do not look", "at the corners"], ["I can see the hand", "on the glass"], ["you gave it", "my name"]];
const cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), sm = (t, a, b) => { let k = cl((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }; let OB = null, sec = 0, S = null, el = null, snd, bad = 0; const stats = {rolls: 0, seen: 0};
Events.on(EventType.ContentInitEvent, () => { OB = $Vars.content.unit("synapse-oblivion"); });
function seen(){ let c = $Core.camera, any = false; vis.ofType(OB, u => { if(!u.dead && $Math.abs(u.x - c.position.x) < c.width / 2 && $Math.abs(u.y - c.position.y) < c.height / 2) any = true; }); return any; }
function begin(live){
    if(S != null || $Vars.headless) return; for(let i = 0; i < 6; i++) GP.want(["face" + i]); let solo = live !== true && !$Vars.net.active() && $Vars.state.isPlaying(); S = {t: 0, end: TALK + LEN + 0.5, say: SAY[$Math.floor($Math.random() * SAY.length)], solo: solo, spoke: false, bx: 0, by: 0, bt: 0}; stats.seen++; if(solo) $Vars.state.set(GameState.State.paused);
    el = extend(Element, {draw(){ try{ paint(this); }catch(e){ if(bad++ < 2) Log.err("[Synapse] whisper: " + e); stats.err = String(e) + e.lineNumber; finish(); } }}); el.setFillParent(true); el.touchable = Touchable.enabled; el.clicked($f2); $Core.scene.add(el); el.toFront();
}
function finish(){ if(S == null) return; if(S.solo && $Vars.state.isPaused()) $Vars.state.set(GameState.State.playing); if(!S.solo) require("soundmix").duck(1); S = null; if(el != null){ el.remove(); el = null; } }
function paint(e){
    let s = S; if(s == null) return; let dt = $Math.min(0.05, $Core.graphics.getDeltaTime()); s.t += dt; let t = s.t, W = $Core.graphics.getWidth(), H = $Core.graphics.getHeight(), over = t - s.end, dark = sm(t, 0, IN) * (1 - sm(over, OUT * 0.4, OUT)); if(over > OUT){ finish(); return; }
    if(!s.solo) require("soundmix").duck(1 - 0.9 * dark); if(!s.spoke && t >= TALK){ s.spoke = true; $t1(); }
    $Draw.color(0, 0, 0, dark); $Fill.rect(W / 2, H / 2, W + 4, H + 4); let q = t - TALK, m = q > 0 && q < LEN ? MOUTH[$Math.floor(q * 20)] || 0 : 0, face = sm(t, IN + 0.1, TALK + 0.8) * (1 - sm(over, 0, OUT * 0.5)); if(face <= 0.01) return;
    let p = GP.pic("face" + cl($Math.round(m * 5), 0, 5)), h = H * (0.86 + 0.035 * t / 3), w = h * 380 / 560, x = W / 2 + $Math.sin(t * 0.7) * W * 0.004, y = H * 0.47 + $Math.sin(t * 0.43) * H * 0.006, tilt = 2.2 * $Math.sin(t * 0.31) + 5 * sm(t, TALK + 1, TALK + LEN);
    if(p != null){ $Draw.color(0.50, 0.46, 0.50, face); $Draw.rect(p.r, x, y, w, h, tilt); }
    // the block, a little late as always, not quite black enough
    if((s.bt -= dt) <= 0){ s.bt = 0.09; s.bx = x + Mathf.range(W * 0.002); s.by = y + h * 0.10 + Mathf.range(H * 0.002); } let bw = w * 0.80, bh = h * 0.60; $Draw.color(0, 0, 0, 0.84 * sm(t, IN, IN + 0.3) * (1 - sm(over, OUT * 0.3, OUT * 0.5))); $Fill.rect(s.bx, s.by, bw, bh); $Draw.color(0, 0, 0, 0.10 * face); for(let i = 0; i < 9; i++) for(let j = i % 2; j < 7; j += 2) $Fill.rect(s.bx - bw / 2 + (j + 0.5) * bw / 7, s.by - bh / 2 + (i + 0.5) * bh / 9, bw / 7, bh / 9);
    // what it says: signs first, a few of them turn into words
    let f = Fonts.outline, sc = f.getData().scaleX; for(let k = 0; k < 2; k++){ let a = TALK + 0.4 + k * LEN * 0.44, al = sm(t, a, a + 0.9) * (1 - sm(t, a + LEN * 0.40, a + LEN * 0.40 + 0.6)) * (1 - sm(over, 0, 0.3)); if(al <= 0.01) continue; let str = s.say[k], n = str.length, gap = $Math.min(W / (n + 6), H * 0.030), yy = H * 0.075;
        for(let i = 0; i < n; i++){ let ch = str.charAt(i); if(ch == " ") continue; let xx = W / 2 + (i - (n - 1) / 2) * gap, clear = sm(t, a + 0.7 + (i * 7 % n) * 0.09, a + 1.0 + (i * 7 % n) * 0.09); $Draw.color(0.85, 0.80, 0.78, al * (1 - clear)); $Draw.rect(RU.reg(i * 5 + k * 3 + str.length), xx, yy, gap * 1.1, gap * 1.1); if(clear > 0.01){ Tmp.c1.set(0.85, 0.80, 0.78, al * clear); f.getData().setScale(gap / 17); f.setColor(Tmp.c1); f.draw(ch, xx, yy + gap * 0.42, Align.center); f.getData().setScale(sc); f.setColor(Color.white); } } }
    $Draw.color();
}
Events.run(Trigger.update, () => { if($Vars.headless || OB == null || S != null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; if((sec += Time.delta / 60) < 1) return; sec = 0; if($Core.scene.hasDialog() || !seen()) return; stats.rolls++; if($Math.random() < CHANCE) begin(); });
Events.on(EventType.ResetEvent, () => { if(S != null){ S.solo = false; finish(); } });
module.exports = {begin: begin, finish: finish, active: () => S, seen: seen, stats: stats, bad: () => bad, CHANCE: CHANCE};
function $t1(){ try{ $b1(); }catch(x){ if(bad++ < 2) Log.err("[Synapse] whisper sound: " + x); stats.err = String(x); } }
function $b1(){ if(snd === undefined){ snd = $Vars.tree.loadSound("god-whisper"); snd.setBus($Vars.control.sound.uiBus); } snd.play(0.55, 1, 0); }
function $f2(){ if(S != null && S.t > TALK + 0.6) S.end = $Math.min(S.end, S.t); }
})();
