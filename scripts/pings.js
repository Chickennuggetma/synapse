// v7.9: many pings at once. Vanilla keeps one ping per player (Player.pingX/pingY), so a new ping wipes the last one.
// This keeps a list: every new ping by a player on your team (and every Neural Sentinel ping) stays on screen for
// 12 seconds as a pulsing marker with its text, and an arrow at the screen edge points to pings that are off screen.
const $Vars = Vars, $Draw = Draw, $Math = Math, $Lines = Lines;
const LIFE = 60 * 12, COL = Color.valueOf("ffd37f");
let pings = [], last = {};

function add(x, y, text, color){
    if(pings.length > 24) pings.shift();
    pings.push({x: x, y: y, text: text || "", t: 0, color: color || COL});
}
Events.run(Trigger.update, () => {
    if($Vars.headless || !$Vars.state.isGame()) return;
    $t1();
});
Events.run(Trigger.draw, () => {
    if(pings.length == 0) return;
    $t2();
});
Events.on(EventType.WorldLoadEvent, () => { pings = []; last = {}; });
module.exports = {add: add};
function $t1(){ try{ $b1(); }catch(e){} }
function $b1(){
        let team = $Vars.player != null ? $Vars.player.team() : null;
        Groups.player.each(cons($c3(team)));
        for(let i = pings.length - 1; i >= 0; i--) if((pings[i].t += Time.delta) > LIFE) pings.splice(i, 1);
    }
function $t2(){ try{ $b2(); }catch(e){ $Draw.reset(); } }
function $b2(){
        let cam = Core.camera, w = cam.width / 2 - 14, h = cam.height / 2 - 14;
        $Draw.z(Layer.overlayUI);
        pings.forEach($c4(cam, w, h));
        $Draw.reset();
    }
function $c3(team){ return p => {
            if(p.team() != team || p.pingTime <= 0) return;
            let k = p.id, key = $Math.round(p.pingX) + "," + $Math.round(p.pingY) + "," + (p.pingText || "");
            if(last[k] == key) return;
            last[k] = key;
            add(p.pingX, p.pingY, p.pingText, p.color);
        }; }
function $c4(cam, w, h){ return p => {
            let fade = $Math.min(1, (LIFE - p.t) / 60), pulse = Mathf.absin(Time.time + p.t, 5, 1);
            let dx = p.x - cam.position.x, dy = p.y - cam.position.y;
            if($Math.abs(dx) < w && $Math.abs(dy) < h){
                $Draw.color(p.color, fade);
                $Lines.stroke(2); $Lines.circle(p.x, p.y, 6 + pulse * 4);
                $Lines.stroke(1); $Lines.circle(p.x, p.y, 14 + (p.t % 40) / 40 * 10);
                Fill.poly(p.x, p.y + 12, 3, 4, -90);
                if(p.text.length > 0) WorldLabel.drawAt(p.text, p.x, p.y + 26, Layer.overlayUI + 1, WorldLabel.flagOutline, 0.6);
            }else{
                let s = $Math.min(w / $Math.max(1, $Math.abs(dx)), h / $Math.max(1, $Math.abs(dy)));
                let ex = cam.position.x + dx * s, ey = cam.position.y + dy * s, a = Angles.angle(0, 0, dx, dy);
                $Draw.color(p.color, fade * (0.6 + 0.4 * pulse));
                Fill.poly(ex, ey, 3, 7, a);
            }
        }; }
