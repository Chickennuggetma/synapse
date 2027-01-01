// v18.5 (user: 'a new Joke boss called "John Mindustry". It is a completely normal dagger in every way except it has a top hat and mustache, and is completely invulnerable to damage. It will
// occasionally pathfind to your buildings and say something "constructive" about your defense ... after 3 minutes self destruct ... speaks in a very highly sophisticated manner ... text only, no
// voices ... very similar to how the campaign text looks').
//   His age in ticks is kept in unit.flag, so saves and other players know it. Every sixth of a minute or so he picks one of your buildings, walks there (the same path finding as a commanded unit),
//   looks at the base (survey) and picks a remark that fits what he sees. The text is WorldLabel.drawAt, which is what the campaign's own hints use, with the same yellow marker round the building.
const $Math = Math, $EventType = EventType, $Vars = Vars, $Time = Time, $Draw = Draw, $Layer = Layer, $Lines = Lines;
(function(){
const vis = require("vis"), LIFE = 60 * 180, cl = (v, a, b) => $Math.max(a, $Math.min(b, v)), YELLOW = Color.valueOf("ffd37f"), DEF = Packages.mindustry.world.blocks.defense, BaseT = DEF.turrets.BaseTurret, TurB = DEF.turrets.Turret.TurretBuild;
const SOFT = extend(StatusEffect, "good-manners", {}); SOFT.damage = 0; SOFT.damageMultiplier = 0.12; SOFT.show = false; SOFT.localizedName = "Good Manners"; SOFT.permanent = true;       // in the beginner sectors a mender can keep up with him
let T = null, S = {}, HATS = [], bad = 0, hat = null, mus = null, going = false; const stats = {visits: 0, lines: 0, good: 0, gone: 0, said: []}, FIRST = 40, EVERY = 60;
const oops = (n, e) => { if(bad++ < 5) Log.err("[Synapse] john " + n + ": " + e + " " + (e.lineNumber || "")); }, alive = u => u != null && !u.dead && u.isAdded();
const clear = () => { S = {}; HATS = []; }; Events.on($EventType.WorldLoadBeginEvent, clear); Events.on($EventType.ResetEvent, clear);
const LIST = Packages.arc.struct.Seq;

// ------------------------------------------------------------------------------------------------ what he has to say. [weight, good?, when(facts, building), text(facts, building)]
const N = b => "[accent]" + b.block.localizedName + "[]", isT = b => b.block instanceof BaseT, isW = b => b.block instanceof DEF.Wall, isC = b => b.block instanceof Packages.mindustry.world.blocks.distribution.Conveyor, isD = b => b.block instanceof Packages.mindustry.world.blocks.production.Drill, isCore = b => b.block instanceof CoreBlock, isM = b => b.block instanceof DEF.MendProjector || b.block instanceof DEF.turrets.TractorBeamTurret || b.block instanceof Packages.mindustry.world.blocks.units.RepairTurret;
const SAY = [
    // about this one building
    [6, 0, (f, b) => isT(b) && b instanceof TurB && !b.hasAmmo(), (f, b) => "I observe that this " + N(b) + " contains no ammunition whatsoever. A bold commitment to pacifism."],
    [6, 0, (f, b) => isT(b) && b.health < b.maxHealth * 0.6, (f, b) => "This " + N(b) + " appears gravely unwell. Might one suggest a mender, or at the very least a sympathetic letter?"],
    [3, 0, (f, b) => isT(b), (f, b) => "The placement of this " + N(b) + " is most intriguing. I had not previously considered defending that particular patch of nothing."],
    [3, 0, (f, b) => isT(b), (f, b) => "A " + N(b) + ". How quaint. My late grandfather was destroyed by one. He was not impressed either."],
    [3, 0, (f, b) => isT(b), (f, b) => "Permit me an observation: this " + N(b) + " has been firing upon me with tremendous enthusiasm and no discernible result."],
    [4, 1, (f, b) => isT(b), (f, b) => "I must concede, this " + N(b) + " is positioned with uncommon elegance. My sincerest compliments to the architect."],
    [3, 1, (f, b) => isT(b), (f, b) => "What a splendid " + N(b) + "! Were I capable of being harmed, I should be positively perturbed."],
    [4, 0, (f, b) => isW(b), (f, b) => "Ah, a wall. The philosopher's answer to a question that nobody had the courtesy to ask."],
    [4, 0, (f, b) => isW(b), (f, b) => "This " + N(b) + " is admirably stationary. I do wonder, however, whether the enemy has been informed that he may not simply walk around it."],
    [4, 1, (f, b) => isW(b), (f, b) => "A most dignified " + N(b) + ". Sturdy, reticent, and entirely free of opinions. I aspire to its composure."],
    [5, 0, (f, b) => isC(b), (f, b) => "Your conveyors meander with the quiet confidence of a river that has forgotten where the sea is."],
    [4, 0, (f, b) => isC(b), (f, b) => "An exposed conveyor. One well-placed projectile, and your entire economy becomes a matter of historical interest."],
    [4, 1, (f, b) => isC(b), (f, b) => "The rhythm of this conveyor is really quite soothing. I could stand here for as many as three minutes."],
    [5, 0, (f, b) => isD(b), (f, b) => "You have entrusted this " + N(b) + " to the protection of fresh air. An economical choice, if not a lasting one."],
    [4, 1, (f, b) => isD(b), (f, b) => "Such industrious drilling! A nation is built upon precisely this sort of tedium. Do carry on."],
    [6, 0, (f, b) => isM(b), (f, b) => "A mender. How considerate of you to plan so thoroughly for your own shortcomings."],
    [5, 1, (f, b) => isM(b), (f, b) => "Provision for the wounded! At last, evidence of civilisation. I am genuinely moved."],
    [6, 0, (f, b) => isCore(b), (f, b) => "So this is the core. I had imagined something more difficult to reach. I walked here, you understand. At a leisurely pace."],
    [5, 1, (f, b) => isCore(b), (f, b) => "A handsome core, and kept with evident affection. It would be a dreadful pity if anybody less courteous than myself were to arrive."],
    [6, 0, (f, b) => b.power != null && b.block.consumesPower && b.power.status < 0.2, (f, b) => "This " + N(b) + " is not receiving any electricity. I mention it only because it seems too embarrassed to do so itself."],
    [3, 0, (f, b) => b.health < b.maxHealth * 0.5, (f, b) => "I notice this " + N(b) + " is more hole than structure. Is that the fashion this season?"],
    [2, 0, (f, b) => true, (f, b) => "One hesitates to call this " + N(b) + " a mistake. One hesitates, and then one does it anyway."],
    [2, 1, (f, b) => true, (f, b) => "This " + N(b) + " is a perfectly respectable piece of work. I would be proud to be ignored by it."],
    // about the whole defense
    [7, 0, f => f.turrets == 0, f => "I have searched your premises for a turret and found none. Your trust in humanity is touching. The enemy is not human."],
    [5, 0, f => f.turrets > 0 && f.turrets < 5, f => "I count " + f.turrets + (f.turrets == 1 ? " turret" : " turrets") + ". For the avoidance of doubt, that was the entire defense, was it not?"],
    [6, 0, f => f.empty >= 3, f => "No fewer than " + f.empty + " of your turrets are without ammunition. They are, in the strictest sense, furniture."],
    [5, 0, f => f.kinds == 1 && f.turrets >= 5, f => f.turrets + " turrets, and every last one the same model. Variety, I am told, is the spice of survival."],
    [5, 0, f => f.menders == 0 && f.all > 20, f => "I see nothing here that performs repairs. Presumably you intend to outlive your buildings through sheer optimism."],
    [5, 0, f => f.shields == 0 && f.turrets >= 8, f => "Not a single force projector. You allow the enemy's artillery to visit entirely unannounced. How hospitable."],
    [5, 0, f => f.walls == 0 && f.turrets > 0, f => "Your turrets stand without so much as one wall before them. Such courage! Such brief, brief courage."],
    [4, 0, f => f.walls > f.turrets * 12 && f.walls > 30, f => f.walls + " wall segments. You appear to be constructing less a defense than a very stern garden."],
    [5, 0, f => f.hurt >= 8, f => "I count " + f.hurt + " buildings in some state of ruin. A patina of age, no doubt. Very distinguished."],
    [5, 1, f => f.turrets >= 25, f => f.turrets + " turrets! A formidable assembly. I took the liberty of being hit by most of them, and found the experience invigorating."],
    [6, 1, f => f.kinds >= 5, f => "What a cultivated selection of turrets: " + f.kinds + " different varieties. One rarely encounters such taste this far from civilisation."],
    [6, 1, f => f.shields > 0 && f.menders > 0 && f.turrets >= 6, f => "Shields, repairs, and firepower in sensible proportion. I came to criticise, and I find myself taking notes."],
    [4, 1, f => f.hurt == 0 && f.all > 30, f => "Not one scratch upon the entire establishment. Either your defense is superb, or nobody has yet thought you worth the trip. I choose to believe the former."],
    [2, 0, f => true, f => "I should describe your defense as experimental. In the sense that one does not yet know whether it will work, and one rather suspects."],
    [2, 0, f => true, f => "Have you considered relocating the entire base some distance to the left? No particular reason. It simply troubles me."],
    [2, 0, f => true, f => "In my professional opinion, the weakness of your position is principally that it is here."],
    [2, 1, f => true, f => "I have toured a great many bases, and I say without flattery that yours is among those I have toured most recently. And it is rather good."],
    [2, 1, f => true, f => "There is a certain poetry to your layout. I believe it rhymes. Well done indeed."]
];
const HELLO = ["Good day. Pray, do not get up on my account.", "Greetings. I am here merely to offer some constructive remarks.", "Ah, there you are. Do forgive the intrusion; the gate was, in a manner of speaking, absent."];
const WALK = ["What agreeable weather for an inspection.", "I do hope the paving improves nearer to the premises.", "One ought to walk more. It is excellent for the actuators.", "Kindly do not hurry on my account. I have allotted three minutes.", "I trust that somebody has put the kettle on."];
const SHOT = ["I say, was that intended for me? How very thoughtful.", "Please, do continue. It is wonderful for the circulation.", "You have dented my composure not in the slightest.", "Mind the hat, if you would be so kind.", "A spirited effort. Ten out of ten for volume."];
const BARE = ["I came to appraise your defense, and there is not one brick to appraise. Minimalism, I presume.", "An empty field. Impossible to criticise, and yet I find that I am managing."];
const BYE = ["I am afraid my three minutes have elapsed. It has been most instructive. I shall now explode. Good day to you.", "Regrettably, I am expected elsewhere, in several places at once. Farewell.", "My schedule compels me to detonate. Do not trouble yourselves, I shall see myself out."];

function survey(team){
    let f = {all: 0, turrets: 0, empty: 0, kinds: 0, walls: 0, menders: 0, shields: 0, hurt: 0}, seen = {}, L = team.data().buildings, n = $Math.min(L.size, 6000);
    for(let i = 0; i < n; i++){ let b = L.get(i); if(b == null || b.dead) continue; f.all++; if(b.health < b.maxHealth * 0.6) f.hurt++; if(isT(b)){ f.turrets++; if(!seen[b.block.name]){ seen[b.block.name] = 1; f.kinds++; } if(b instanceof TurB && !b.hasAmmo()) f.empty++; }else if(isW(b)) f.walls++; else if(b.block instanceof DEF.MendProjector) f.menders++; else if(b.block instanceof DEF.ForceProjector) f.shields++; } return f;
}
/** whom he visits: the players' team, or his own if he belongs to it; on maps without either, whoever has buildings */
function hosts(u){ let d = $Vars.state.rules.defaultTeam; if(d.data().buildings.size > 0) return d; let r = d; $Vars.state.teams.getActive().each(cons(t => { if(t.team != u.team && t.buildings.size > 0) r = t.team; })); return r; }
function choose(u, s){       // a building that is interesting and not too far away; not the same kind twice in a row
    let L = hosts(u).data().buildings, b = null, bv = -1; if(L.size == 0) return null; for(let i = 0; i < 40; i++){ let q = L.get($Math.floor($Math.random() * L.size)); if(q == null || q.dead || !q.isAdded()) continue; let v = (isT(q) ? 5 : isCore(q) ? 4 : isM(q) ? 4 : isW(q) ? 1.6 : isC(q) ? 1 : 2) * (q.block == s.kind ? 0.25 : 1) * (0.5 + $Math.random()) / (1 + $Math.pow(u.dst(q) / 500, 2)); if(v > bv){ bv = v; b = q; } } return b;
}
function remark(u, s, b){
    let f = survey(b.team), pool = [], sum = 0, turn = s.good < s.n * 0.4; SAY.forEach((q, i) => { try{ if(s.used[i] || !q[2](f, b)) return; let w = q[0] * (q[1] == (turn ? 1 : 0) ? 2.2 : 1); pool.push([i, w]); sum += w; }catch(e){} }); if(pool.length == 0){ s.used = {}; return "I find myself, for once, without a remark. Savour it."; }
    let r = $Math.random() * sum, k = pool[0][0]; for(let i = 0; i < pool.length; i++){ r -= pool[i][1]; if(r <= 0){ k = pool[i][0]; break; } } s.used[k] = 1; s.n++; if(SAY[k][1]){ s.good++; stats.good++; } return SAY[k][3](f, b);
}
const pick = L => L[$Math.floor($Math.random() * L.length)];
function wrap(t){ let out = "", n = 0; t.split(" ").forEach(w => { let l = w.replace(/\[[^\]]*\]/g, "").length; if(n > 0 && n + l > 38){ out += "\n"; n = 0; } else if(n > 0){ out += " "; n++; } out += w; n += l; }); return out; }
function speak(u, s, text, b){
    s.text = wrap(text); s.t = 0; s.dur = 150 + text.length * 3.6; s.b = b || null; stats.lines++; if(stats.said.length < 60) stats.said.push(text);
    if($Vars.net.server()) Groups.player.each(cons($c8(s, u)));
}

// ------------------------------------------------------------------------------------------------ how he moves
const D = new Vec2(), O = new Vec2();
function mind(){
    let c = extend(GroundAI, {updateMovement(){
        let u = this.unit, s = S[u.id]; if(s === undefined || $Vars.net.client()){ this.super$updateMovement(); return; }
        if(s.go == null){ if(s.text != null && s.b != null){ if(this.target == null && s.b.isAdded()) u.lookAt(s.b); else this.faceTarget(); return; } this.super$updateMovement(); return; }       // stands still while he talks about a building; otherwise he is a Dagger like any other
        let r = s.go.hitSize() / 2 + 26; if(u.within(s.go, r)) return; D.set(s.go.x, s.go.y); if($Vars.controlPath.getPathPosition(u, D, O, null)) u.movePref(Tmp.v1.set(O).sub(u.x, u.y).limit(u.speed())); if(this.target == null) this.faceMovement(); else this.faceTarget();
    }}); return c;
}
function live(u, s, dt){
    let sv = !$Vars.net.client(); if(sv){ if(!u.hasEffect(StatusEffects.invincible)) u.apply(StatusEffects.invincible, 1e9); u.health = u.maxHealth; u.drownTime = 0; u.flag += dt; if(SOFT != null && !u.hasEffect(SOFT) && $Vars.state.rules.tags.containsKey("synapse-john")) u.apply(SOFT, 1e9); } if(s.text != null && (s.t += dt) > s.dur){ s.text = null; s.b = null; } if(!sv) return;
    let left = LIFE - u.flag; if(left <= 0){ leave(u); return; } if(left < 520){ if(!s.bye){ s.bye = true; s.go = null; speak(u, s, pick(BYE), null); s.dur = 9999; } return; }
    if(s.hello == 0 && u.flag > 330){ s.hello = 1; if(u.flag < 900) speak(u, s, pick(HELLO), null); }
    if(s.go != null){ s.walk += dt; let b = s.go; if(!b.isAdded() || b.dead){ s.go = null; s.next = 40; return; }
        if(u.within(b, b.hitSize() / 2 + 34) || s.walk > 60 * 45 && u.within(b, 300)){ s.go = null; s.kind = b.block; s.next = 420 + $Math.random() * 480; stats.visits++; speak(u, s, remark(u, s, b), b); }
        else if(s.text == null && s.walk > s.muse){ s.muse = s.walk + 1300; speak(u, s, pick(WALK), null); } else if(s.walk > 60 * 70){ s.go = null; s.next = 60; } return; }
    if(s.text == null && (s.next -= dt) <= 0){ s.go = choose(u, s); s.walk = 0; s.muse = 420; if(s.go == null){ s.next = 1500; speak(u, s, pick(BARE), null); } }
}
/** the three minutes are over. The hat survives */
function leave(u){ stats.gone++; let x = u.x, y = u.y; if(!$Vars.headless){ Fx.blastExplosion.at(x, y); Fx.massiveExplosion.at(x, y); HATS.push({x: x, y: y + 3, t: 0, v: Mathf.range(0.25), s: $Math.random() < 0.5 ? -1 : 1}); } T.killable = true; try{ u.kill(); }finally{ T.killable = false; } }
Events.on($EventType.UnitDamageEvent, e => { return $t2(e); });

// v23.5: the beginner sectors name his wave themselves (rule tag synapse-john)
// ------------------------------------------------------------------------------------------------ he arrives on wave 40 and every 60 waves after that, close enough to get to the base within his three minutes
Events.on($EventType.WaveEvent, () => { return $t3(); });
function arrive(){
    let L = $Vars.state.rules.defaultTeam.data().buildings, sp = $Vars.spawner.getSpawns(); if(L.size == 0) return null; if(sp.size == 0 && $Vars.state.rules.waveTeam.core() != null){ sp = new LIST(); sp.add($Vars.state.rules.waveTeam.core().tile); } let core = $Vars.state.rules.defaultTeam.core(), from = core != null ? core : L.first(), a = sp.size > 0 ? from.angleTo(sp.first()) : $Math.random() * 360, d = sp.size > 0 ? from.dst(sp.first()) : 1100, x = 0, y = 0, ok = false;
    if(d > 1300) d = 1100; for(let i = 0; i < 80 && !ok; i++){ let q = a + (i % 2 ? 1 : -1) * i * 4, r = d - i * 5; x = from.x + Angles.trnsx(q, r); y = from.y + Angles.trnsy(q, r); let t = $Vars.world.tileWorld(x, y); ok = t != null && !t.solid() && !t.floor().isDeep(); } if(!ok) return null; return T.spawn($Vars.state.rules.waveTeam, x, y);
}

Events.on($EventType.ContentInitEvent, () => { return $t4(); });
Events.on($EventType.ClientLoadEvent, () => { if($Vars.headless || T == null) return; $t5(); });
Events.run(Trigger.update, () => { if(T == null || !$Vars.state.isGame() || $Vars.state.isPaused()) return; let dt = $Time.delta; T.killable = $Vars.net.client(); $t6(dt); });

// ------------------------------------------------------------------------------------------------ hat, mustache, text
function dress(u, s){
    let step = $Math.sin(u.walkTime * 0.5) * 0.25, talk = s.text != null && s.t < s.dur - 60 ? $Math.abs($Math.sin(s.t * 0.33)) * 0.35 : 0, tip = s.text != null ? $Math.sin(cl(s.t / 34, 0, 1) * $Math.PI) : 0, x = u.x, y = u.y;
    $Draw.z($Layer.groundUnit + 0.02); $Draw.color(); $Draw.mixcol(Color.white, cl(u.hitTime, 0, 1)); $Draw.rect(mus, x, y - 1.2 + step * 0.5 - talk, step * 6); $Draw.rect(hat, x + tip * 1.6, y + 3.7 + step + tip * 2.6, -tip * 22 + step * 5); $Draw.mixcol();
}
function label(u, s){
    let k = 4 / $Vars.renderer.getDisplayScale(), z = cl(k, 0.55, $Vars.state.rules.tags.containsKey("synapse-arena") ? 7 : 2.2), b = s.b; if(b != null && b.isAdded()){ let r = b.hitSize() / 2 * 1.42 + 1; $Draw.z($Layer.overlayUI); $Lines.stroke(3 * z, Pal.gray); $Lines.poly(b.x, b.y, 4, r + z, 0); $Lines.stroke(z, YELLOW); $Lines.poly(b.x, b.y, 4, r + z, 0); $Draw.reset(); }
    WorldLabel.drawAt(s.text, u.x, u.y + 9 + 5 * z, $Layer.overlayUI + 0.1, WorldLabel.flagBackground | WorldLabel.flagOutline, z, Align.bottom, Align.center);
}
Events.run(Trigger.draw, () => { if(T == null || $Vars.headless || hat == null || !$Vars.state.isGame()) return; $t7(); });
module.exports = {stats: stats, bad: () => bad, state: () => S, arrive: arrive, LIFE: LIFE, SAY: SAY, wrap: wrap, hats: () => HATS, survey: survey};
function $t1(p, s, u){ try{ $b1(p, s, u); }catch(e){} }
function $b1(p, s, u){ Call.label(p.con, s.text, s.dur / 60, u.x, u.y + 14); }
function $t2(e){ try{ return $b2(e); }catch(x){ oops("hit", x); } }
function $b2(e){ let u = e.unit; if(u == null || u.type != T) return; let s = S[u.id]; if(s === undefined || s.text != null || s.bye || $Vars.net.client() || $Time.time < s.hit) return; s.hit = $Time.time + 1500; speak(u, s, pick(SHOT), null); }
function $t3(){ try{ return $b3(); }catch(e){ oops("wave", e); } }
function $b3(){ let w = $Vars.state.wave; if(T == null || $Vars.net.client() || !$Vars.state.rules.waves || !require("jokes").on()) return; let own = $Vars.state.rules.tags.get("synapse-john", ""); if(String(own) != ""){ if(w == parseInt(String(own))) arrive(); return; } if(w < FIRST || (w - FIRST) % EVERY != 0) return; arrive(); }
function $t4(){ try{ return $b4(); }catch(e){ oops("init", e); } }
function $b4(){ T = $Vars.content.unit("synapse-john-mindustry"); if(T == null) return; T.killable = false; T.aiController = prov($f9); }
function $t5(){ try{ $b5(); }catch(e){ oops("load", e); } }
function $b5(){       // he IS a Dagger: the same pictures, whatever texture pack is in use
    let G = UnitTypes.dagger; hat = Core.atlas.find("synapse-john-mindustry-hat"); mus = Core.atlas.find("synapse-john-mindustry-mustache"); ["region", "legRegion", "baseRegion", "cellRegion", "outlineRegion", "shadowRegion", "wreckRegions"].forEach($c10(G));
    let from = G.weapons; T.weapons.each(cons($c11(from)));
}
function $t6(dt){ try{ $b6(dt); }catch(e){ oops("update", e); } }
function $b6(dt){
    vis.ofType(T, $c12(dt));
    for(let id in S) if(!alive(S[id].u)) delete S[id]; for(let i = HATS.length - 1; i >= 0; i--) if((HATS[i].t += dt) > 1500) HATS.splice(i, 1);
}
function $t7(){ try{ $b7(); }catch(e){ $Draw.reset(); oops("draw", e); } }
function $b7(){
    for(let id in S){ let s = S[id]; if(!alive(s.u)) continue; dress(s.u, s); if(s.text != null) label(s.u, s); }
    HATS.forEach($f13); $Draw.reset();
}
function $c8(s, u){ return p => { if(p != $Vars.player && p.con != null) $t1(p, s, u); }; }
function $f9(){ return (mind()); }
function $c10(G){ return k => { T[k] = G[k]; }; }
function $c11(from){ return w => { let g = from.find(boolf($c14(w))) || from.first(); ["region", "heatRegion", "cellRegion", "outlineRegion"].forEach($c15(w, g)); }; }
function $c12(dt){ return u => { if(!alive(u)) return; let s = S[u.id]; if(s === undefined) s = S[u.id] = {u: u, text: null, t: 0, dur: 0, b: null, go: null, kind: null, walk: 0, muse: 420, next: 300, hello: 0, used: {}, n: 0, good: 0, hit: 0, bye: false}; live(u, s, dt); }; }
function $f13(h){ let k = cl(h.t / 70, 0, 1), up = $Math.sin(k * $Math.PI) * 46, x = h.x + h.v * $Math.min(h.t, 70), a = cl((1500 - h.t) / 120, 0, 1); $Draw.z($Layer.groundUnit + 0.02); if(k < 1){ $Draw.color(0, 0, 0, 0.3); Fill.circle(x, h.y - 3, 2.6); } $Draw.color(1, 1, 1, a); $Draw.rect(hat, x, h.y + up - 3 * k, h.s * 720 * Interp.pow2Out.apply(k)); }
function $c14(w){ return q => q.flipSprite == w.flipSprite; }
function $c15(w, g){ return k => { w[k] = g[k]; }; }
})();
