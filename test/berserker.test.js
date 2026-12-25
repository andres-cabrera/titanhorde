const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm')
const src=fs.readFileSync('public/titan-horde.js','utf8')
const code=src.slice(src.indexOf('const VIEW ='),src.indexOf('const worldScale ='))+
 src.slice(src.indexOf('function duelText('),src.indexOf('const TIPS = ['))+src.slice(src.indexOf('const Berserker ='),src.indexOf('// arranca cuando la persona aprieta'))
function fixture(){
 const els=new Map,el=id=>{if(!els.has(id))els.set(id,{});return els.get(id)}
 const state={world:900,player:{x:1,y:1,size:.05,scale:1},demo:{},enemies:[{foe:true}],food:[{}],gems:[{}],magnets:[{}],shadowPreview:{},projectiles:[{}]}
 const sound={music:{position:0,play(n){this.track=n},finishDuel(won){this.result=won},restartDuel(){this.position=0;this.result=null}},titan(){},fanfare(){}},attacks=[]
 class Boss{constructor(spot,now,opt){Object.assign(this,spot,{size:.14,maxHp:1000,hp:1000,baseSpeed:1,dead:false,opt,boss:true})}}
 const dom={canvas:{width:800,height:600},endTitle:{},endText:{},againButton:{dataset:{}},matchEnd:{},revive:{}}
 const s={state,dom,fpsMeter:{on:true},SPRITE_ZOOM:1.84,FLIGHT:{lift:.09,bob:.03},Sound:sound,sound,Boss,BOSS:{sizeK:3.432,lungeSpeedK:2.6,lungeForMs:450,charge:{reach:.5},slash:{reach:.17},wave:{reach:.4}},SIZE:.05,innerWidth:800,innerHeight:600,devicePixelRatio:2,document:{getElementById:el},Terrain:{nearestSpot:(x,y)=>({x,y})},clock:()=>0,showMapMessage(){},updateAfkBadge(){},updateMatchTimer(){},bossRules(now){attacks.push(now)},clearInput(){},fmtTime:v=>String(v),quality:{cap:60},clamp:(v,a,b)=>Math.max(a,Math.min(v,b))}
 const api=vm.runInNewContext(code+';Berserker',s)
 api.start(0,'berserker-auto');return {api,state,dom,sound,attacks,el,s}
}
test('solo un titán, fase de entrada inmune, música exacta',()=>{const {state,sound}=fixture();assert.equal(state.enemies.length,1);assert.equal(state.enemies[0].shieldUntil,Infinity);assert.equal(state.enemies[0].opt.hpK,36);assert.equal(state.enemies[0].opt.dmgK,2.30);assert.equal(sound.music.track,'berserker');assert.equal(state.gems.length,0);assert.equal(state.food.length,0);assert.equal(state.shadowPreview,null)})
test('la alerta dispara la transición a los 1300 ms, incluso sin música o con el audio adelantado',()=>{
 for (const position of [0,3.8,18]){
  const {api,state,sound,attacks}=fixture()
  const b=state.berserker
  sound.music.position=position
  api.step(1299,.016)
  assert.equal(b.phase,0)
  assert.equal(b.zoom,1)
  assert.equal(attacks.length,0)
  api.step(1300,.016)
  assert.equal(b.phase,1)
  assert.equal(b.cue,'tiempo')
  assert.equal(b.titan.shieldUntil,2200)
  assert.ok(b.zoom>.95 && b.zoom<1)
  api.step(4000,.016)
  assert.equal(b.events.filter(x=>x.type==='reveal').length,1)
 }
})
test('el portal ofrece primero el duelo manual y no incluye controles de cámara',()=>{
 const html=fs.readFileSync('public/play/index.html','utf8')
 const lobby=fs.readFileSync('public/lobby.js','utf8')
 const audio=fs.readFileSync('public/audio.js','utf8')
 assert.doesNotMatch(html+lobby+code+audio,/wave-rehearsal|00:48|seekDuel|rehearsal/i)
 const portal=fs.readFileSync('public/town.js','utf8')
 assert.doesNotMatch(html+src,/bers-camera|bers-zoom/)
 assert.match(html,/id="lobby-stage" class="mode-card" data-mode="single"/)
 for(const id of ['lobby-bossfight','lobby-abyss']) assert.ok(html.includes('id="'+id+'" hidden inert'))
 assert.match(html,/hidden inert data-mode="afk"/)
 assert.doesNotMatch(lobby,/showDuel\(/)
 assert.match(portal,/item\('espadas','BOSSFIGHT'[^]*item\('yelmo','DEMO · ABYSS'[^]*item\('afk',afk,maintenance\)/)
 assert.match(portal,/play,manual,launch\(duel\?'berserker':'demoplay'[^]*watch,auto,launch\(duel\?'berserker-auto':'demo'/)
 assert.doesNotMatch(portal,/<input|<select/)
})
test('tres fases dependen de vida, progresión y avisos mínimos',()=>{const {api,state}=fixture();api.step(1400,.05);const t=state.enemies[0];assert.equal(api.pace(),1);t.hp=650;api.step(1500,.05);assert.equal(state.berserker.phase,2);assert.equal(t.speed,1.38);t.hp=300;api.step(1600,.05);assert.equal(state.berserker.phase,3);assert.equal(api.pace(),.31);assert.equal(api.wind(),.71);t.hp=900;api.step(1700,.05);assert.equal(state.berserker.phase,3)})
test('fase III · la persecución aumenta linealmente, sin alterar el carril ni la cadencia',()=>{
 for(const mode of ['berserker','berserker-auto']){
  const {api,state,s}=fixture(), notices=[]
  s.showMapMessage=text=>notices.push(text)
  api.start(0,mode)
  const b=state.berserker,t=b.titan
  assert.equal(t.pursuitK,1)
  t.baseSpeed=.125*.65
  let now=1400
  const hp=n=>{t.hp=n; api.step(now+=20,.02)}
  hp(1000);hp(660);hp(331)
  assert.equal(b.phase,2)
  assert.equal(t.pursuitK,1)
  hp(330)
  const lane=api.chargeLength(t),speed=t.baseSpeed*1.75,quake=state.quake
  assert.equal(t.pursuitK,1)
  const attack={kind:'charge',at:2900,windMs:603.5}
  t.attack=attack
  const next=t.nextAttackAt
  for(const [n,factor] of [[285,1.03],[240,1.06],[195,1.09],[151,1+.12*179/180],[150,1.12],[100,1.12],[1,1.12]]){
   hp(n)
   assert.ok(Math.abs(t.pursuitK-factor)<1e-10)
   assert.equal(t.speed,speed)
   assert.equal(api.chargeLength(t),lane)
   assert.equal(t.nextAttackAt,next)
   assert.equal(t.attack,attack)
   assert.equal(t.attack.at,2900)
   assert.equal(b.phase,3)
   assert.equal(api.wind(),.71)
   assert.equal(api.pace(),.31)
   assert.equal(state.quake,quake)
   assert.equal(b.events.filter(e=>e.type==='maxFury').length,Number(n<=150))
  }
  assert.equal(notices.filter(m=>m==='FURIA MÁXIMA').length,1)
  api.start(0,mode)
  assert.equal(state.berserker.titan.pursuitK,1)
  assert.equal(state.berserker.events.length,0)
  assert.ok(!state.berserker.furyShown)
 }
})

test('la velocidad adicional se aplica solo a la persecución normal del Berserker',()=>{
 const {api,state,s}=fixture()
 const t=state.berserker.titan
 Object.assign(s,{touchDist:()=>.04,navSteer:()=>null,crowdNear:()=>[],clampX:x=>x,clampY:y=>y})
 s.Terrain.slide=(x,y,nx,ny)=>({x:nx,y:ny})
 const think=vm.runInNewContext(src.slice(src.indexOf('class Foe {'),src.indexOf('// ================= JEFE DEL MAPA 1'))+';Foe.prototype.think',s)
 t.hp=150
 t.baseSpeed=.125*.65
 api.step(1500,.05)
 const advance=who=>{
  Object.assign(who,{x:.5,y:state.player.y+state.player.size/2-who.size/2})
  think.call(who,3200,.05,[who])
  return (who.x-.5)/(.05*t.speed)
 }
 assert.ok(Math.abs(advance(t)-1.12)<1e-10)
 assert.ok(Math.abs(advance({...t})-1)<1e-10)
 t.dodgeUntil=4000;t.dodge=0
 assert.ok(Math.abs(advance(t)-1)<1e-10)
 t.lungeUntil=4000;t.lungeAngle=0
 assert.ok(Math.abs(advance(t)-s.BOSS.lungeSpeedK)<1e-10)
 t.attack={kind:'charge'}
 assert.equal(advance(t),0)
})

function barFixture(width=354,height=574,mode='berserker-auto',scale=1){
 const f=fixture(),{api,s,dom,state}=f
 let now=0
 const labels=[],rects=[],colors=[]
 Object.assign(dom.canvas,{width,height})
 state.camFree=width===1600
 state.cssScale=scale
 Object.assign(s,{innerWidth:width*scale+30,innerHeight:height*scale+90,
    clock:()=>now,drawInvasionWarning(){},drawDarkWarning(){},topClear:()=>75,
    PIXEL_FONT:px=>'700 '+px+'px serif',L:(en,es)=>es,ringStill:()=>false,
    ctx:{save(){},restore(){},fillRect(x,y,w,h){rects.push({x,y,w,h,color:this.fillStyle})},
     createLinearGradient:()=>({addColorStop(pos,color){colors.push(color)}}),
     strokeText(){},fillText(text,x,y,max){labels.push({text,x,y,max})}}})
 const draw=vm.runInNewContext(src.slice(src.indexOf('function drawBossBar()'),src.indexOf('// ================= TIEMPO DE LA PARTIDA'))+';drawBossBar',s)
 api.start(0,mode)
 return {...f,labels,rects,colors,draw(time){
    now=time
    labels.length=rects.length=colors.length=0
    draw()
    return labels.map(l=>l.text)
 }}
}

test('La Última Campana · la vida exacta sigue visible con furia, esquiva o aviso de ataque',()=>{
 for(const mode of ['berserker','berserker-auto']){
  const {api,state,draw,rects,labels}=barFixture(354,574,mode)
  const t=state.berserker.titan
  t.maxHp=t.hp=2221818
  assert.deepEqual(draw(0),['2.221.818 / 2.221.818','BERSERKER · PRESAGIO'])
  t.hp=333272
  api.step(1500,.05)
  const hp='333.272 / 2.221.818'
  assert.deepEqual(draw(1500),[hp,'FURIA MÁXIMA · FASE 3 · 15 %'])
  const {x,y,w,h}=rects[4]
  assert.equal(w,257)
  assert.equal(labels[0].x,Math.round(x+w/2))
  assert.ok(labels[0].y>y && labels[0].y<y+h)
  for(const mark of [.15,.33,.66]){
   const mx=Math.round(x+1+(w-2)*mark)
   const ticks=rects.filter(r=>r.x===mx-1 && r.w===2)
   assert.equal(ticks.length,2)
   assert.ok(ticks.every(r=>r.y+r.h<=y+3 || r.y>=y+h-3))
   if(mark===.15)assert.ok(ticks.every(r=>r.color==='#ffda6a'))
  }
  t.evadeUntil=2000
  assert.deepEqual(draw(1550),[hp,'¡ESQUIVA!'])
  for(const [kind,name] of [['slash','TAJO'],['wave','ONDA'],['charge','EMBESTIDA']]){
   t.attack={kind}
   assert.deepEqual(draw(1600),[hp,'⚠ '+name+' · FASE 3'])
  }
  t.attack=null
  t.hp=1
  assert.deepEqual(draw(2500),['1 / 2.221.818','FURIA MÁXIMA · FASE 3 · 1 %'])
  assert.equal(rects[5].w,1)
  t.dead=true
  assert.deepEqual(draw(2600),[])
  api.start(0,mode)
  assert.equal(draw(0)[0],'1.000 / 1.000')
  assert.ok(!rects.some(r=>r.color==='#ffe2a0'))
 }
})

test('Barra · cambia al 66, 33 y 15 %, el daño acumulado se disipa sin retroceder',()=>{
 const {s,api,state,draw,rects,colors}=barFixture()
 const t=state.berserker.titan, palette=new Set()
 const tail=()=>rects.find(r=>r.color==='#ffe2a0')
 for(const hp of [1000,661,660,331,330,151,150,1]){
  t.hp=hp
  api.step(2500-hp,.016)
  draw(2500-hp)
  palette.add(colors.join(' '))
  assert.equal(palette.size,hp>660?1:hp>330?2:hp>150?3:4)
 }
 t.hp=1000
 draw(2600)
 t.hp=800
 draw(2700)
 assert.equal(tail().w,51)
 draw(2890)
 const last=tail().x+tail().w
 t.hp=600
 assert.equal(draw(2890)[0],'600 / 1.000')
 assert.equal(tail().x+tail().w,last)
 draw(3270)
 assert.equal(tail(),undefined)
 s.ringStill=()=>true
 t.hp=300
 assert.equal(draw(3300)[0],'300 / 1.000')
 assert.equal(tail(),undefined)
})

test('Barra · límites del HUD, distintas escalas de PC y formatos locales sin abreviar',()=>{
 for(const [w,h,k,reserve] of [[354,574,1,58],[324,520,1,58],[240,320,1,42],[1600,800,.4,42],[1600,800,.55,58],[1600,800,1,134]]){
  const {s,state,draw,labels,rects}=barFixture(w,h,'berserker',k)
  const t=state.berserker.titan
  t.maxHp=2221818
  t.hp=1500000
  for(const [lang,locale] of [['es','es-UY'],['en','en-US'],['fr','fr-FR'],['pt','pt-BR'],['ja','ja-JP']]){
   s.I18n={lang,locale}
   assert.equal(draw(0)[0],t.hp.toLocaleString(locale)+' / '+t.maxHp.toLocaleString(locale))
   assert.ok((rects[0].y+rects[0].h)*k<=reserve)
   assert.ok(labels[1].y<rects[0].y+1 && labels[1].y>0)
   assert.ok(labels[0].max<rects[0].w)
  }
 }
})

test('La barra de HP del duelo no cambia el contador de invasión de Abyss',()=>{
 const {s,state,draw}=barFixture()
 const t=state.berserker.titan
 t.invader=true
 state.berserker=null
 state.invasion={titans:[t,{hp:0,dead:true}]}
 s.DEMO={invasion:{count:2}}
 s.BOSS.icon='⚔️'
 assert.deepEqual(draw(0),['⚔️ INVASIÓN DE TITANES · 1/2'])
})

test('el acercamiento después de una victoria recupera el encuadre original',()=>{
 const {api,state,sound,dom}=fixture()
 for(let t=1300;t<=4300;t+=50) api.step(t,.05)
 assert.equal(state.berserker.zoom,.6)
 api.finish(4500,true)
 api.step(5500,.05)
 assert.ok(state.berserker.zoom>.6 && state.berserker.zoom<1)
 api.step(6800,.05)
 assert.equal(sound.music.track,'berserker')
 assert.equal(sound.music.result,true)
 assert.equal(state.berserker.zoom,1)
 assert.equal(state.over,true)
 assert.match(dom.endTitle.textContent,/derrotado/)
})
test('derrota no activa revancha automática ni recompensas',()=>{const {api,state,dom}=fixture();api.finish(1000,false);api.step(3300,.05);assert.equal(state.over,true);assert.equal(dom.revive.hidden,true);assert.equal(dom.againButton.dataset.revive,'');assert.match(dom.endTitle.textContent,/cayó/)})
test('medición por fase calcula FPS, percentiles y cuadros tardíos',()=>{const {api}=fixture();const rows=[{ms:16,cpu:4,phase:1},{ms:17,cpu:5,phase:1},{ms:40,cpu:9,phase:2},{ms:50,cpu:12,phase:3}];const s=api.summary({samples:rows});assert.equal(s.all.frames,4);assert.equal(s.all.fps,32.5);assert.equal(s.all.p95,50);assert.equal(s.all.over25,50);assert.equal(s.all.over40,25);assert.equal(s.phases[1].frames,2);assert.equal(s.phases[2].fps,25)})
test('no llama al spawner normal y no escribe Master XP',()=>{assert.match(src,/if \(state\.berserker\) \{ Berserker\.step\(now, dt\); return \}/);assert.match(src,/if \(state\.demo \|\| !state\.waves \|\| master\.lv/);assert.match(src,/Math\.max\(430, cfg\.windMs \* Berserker\.wind\(\)\)/)})
test('gradual al 40 % en manual, automático y reintentos con las mismas reglas',()=>{
 const {api,state,sound}=fixture()
 for (const mode of ['berserker','berserker-auto','berserker']) {
  api.start(0,mode)
  const b=state.berserker
  assert.equal(b.cam,'gradual')
  assert.equal(b.distance,.4)
  assert.equal(b.zoom,1)
  for (let t=1300;t<=4300;t+=50) {
   const old=b.zoom
   sound.music.position=t%4
   api.step(t,.05)
   assert.ok(b.zoom<=old && b.zoom>=.6)
   if(t===1600) assert.ok(b.zoom>.7 && b.zoom<.8)
  }
  assert.equal(b.zoom,.6)
 }
})
test('la distancia al titán y el giro de pantalla no cambian la escala ni sacan al Paladín del encuadre',()=>{
 const {api,state,dom}=fixture()
 const b=state.berserker,p=state.player
 for(let t=1300;t<=4300;t+=50) api.step(t,.05)
 for(const [w,h] of [[320,660],[768,350],[1366,768]]) {
  Object.assign(dom.canvas,{width:w,height:h})
  for (const k of [2,-2]) {
   b.titan.x=p.x+k
   b.titan.y=p.y+k
   for(let t=4350;t<=5000;t+=50) api.step(t,.05)
   const center=api.anchor(p)
   assert.equal(b.zoom,.6)
   assert.ok(Math.abs(center.x-p.x-p.size/2)*state.world*b.zoom <= w*.331)
   assert.ok(Math.abs(center.y-p.y-p.size/2)*state.world*b.zoom <= h*.331)
  }
 }
})
test('la fase II abre con carga y la III alterna onda, carga y tajo dentro del alcance',()=>{
 const {api,state}=fixture()
 api.step(1400,.016)
 const t=state.enemies[0]
 t.hp=660
 api.step(1600,.016)
 assert.equal(api.pattern('slash',.1),'charge')
 assert.equal(api.pattern(null,.52),'charge')
 assert.equal(api.pattern(null,.651),null)
 api.attack('charge',2000,739.5)
 t.hp=330
 api.step(3000,.016)
 for(const kind of ['wave','charge','slash','slash']){
  assert.equal(api.pattern('slash',.1),kind)
  api.attack(kind,3300,500)
 }
})
test('la transición no cambia la trayectoria ni el tiempo restante de una carga avisada',()=>{
 const {api,state}=fixture()
 api.step(1400,.016)
 const t=state.enemies[0]
 t.attack={kind:'charge',at:2400,windMs:850}
 t.hp=650
 api.step(2000,.016)
 assert.equal(t.attack.at,2400)
 assert.equal(t.speed,1)
 t.attack=null
 t.lungeUntil=2850
 api.step(2500,.016)
 assert.equal(t.speed,1)
 api.step(2850,.016)
 assert.equal(t.speed,1.38)
})
test('los saltos de cuadros activos se registran y la pausa se excluye',()=>{
 const {api,state}=fixture()
 api.frame(20,1)
 api.frame(40,2)
 api.frame(6040,3)
 assert.equal(state.berserker.events[0].type,'stutter')
 api.metrics()
 api.frame(10800,2)
 api.frame(10816,3)
 const m=api.summary(state.berserker).all
 assert.equal(m.frames,3)
 assert.equal(m.p99,6000)
})
test('segundo plano pausa y el giro de pantalla se registra sin selectores de cámara',()=>{
 const {api,state,s}=fixture()
 const handlers={}
 s.document.querySelectorAll=()=>[]
 s.document.body={classList:{add(){}}}
 s.document.addEventListener=(k,f)=>handlers[k]=f
 s.window={addEventListener:s.document.addEventListener}
 s.openOptions=()=>state.options=true
 api.setup()
 s.document.hidden=true
 handlers.visibilitychange()
 assert.equal(state.options,true)
 s.innerWidth=600
 handlers.resize()
 assert.equal(state.berserker.events.at(-1).viewport[0],600)
})
test('la cámara vuelve al 100 % aun con tres cuadros lentos y la derrota no se sobrescribe',()=>{
 const {api,state}=fixture()
 api.step(1400,.016)
 assert.ok(state.berserker.zoom>.6 && state.berserker.zoom<1)
 api.finish(2000,false)
 api.finish(2100,true)
 for(const t of [2500,3500,4350]) api.step(t,.05)
 assert.equal(state.berserker.zoom,1)
 assert.equal(state.berserker.ending.won,false)
})
test('BOSSFIGHT evita el arranque de la horda convencional, los imanes y la carga doble de música',()=>{
 assert.match(src,/if \(!berserker\) sound\?\.music\?\.play/)
 assert.match(src,/if \(!state.berserker\) gemRules\(now, dt\)/)
 assert.doesNotMatch(src,/demoLink\(\).*startGame/)
 const hit=src.slice(src.indexOf('function landHit('),src.indexOf('function swordRules('))
 assert.ok(hit.indexOf('Berserker.finish')>=0 && hit.indexOf('Berserker.finish') < hit.indexOf('killer.xp'))
})

test('la dificultad de BERSERKER se aplica igual en manual y automático',()=>{
 const {api,state}=fixture()
 for(const mode of ['berserker','berserker-auto']) {
  api.start(0,mode)
  const t=state.berserker.titan
  assert.equal(t.opt.hpK,9*4)
  assert.equal(t.opt.dmgK,1.15*2)
  assert.equal(t.opt.scale,.82)
 }
})

test('el carril rojo de la embestida limita el daño incluso si el sprite es más ancho',()=>{
 const {api}=fixture()
 const t={size:.14,speed:.1,lungeAngle:Math.PI/2,chargeOrigin:{x:0,y:0}}
 const w=api.chargeHalfWidth(t)
 assert.equal(api.inLane(t,{x:w*.8,y:.1}),true)
 assert.equal(api.inLane(t,{x:w*1.1,y:.1}),false)
 assert.equal(api.inLane(t,{x:0,y:-.02}),false)
 assert.equal(api.inLane(t,{x:0,y:api.chargeLength(t)+.02}),false)
})

test('la fase III respeta el enfriamiento de la onda anterior',()=>{
 const {api,state}=fixture()
 api.step(1400,.016)
 state.berserker.titan.hp=300
 api.step(2200,.016)
 assert.equal(api.pattern('slash',.1,false),'slash')
 assert.equal(api.pattern('slash',.1,true),'wave')
})

test('el daño del titán respeta las defensas y la inmunidad del salto antes y después de la furia',()=>{
 const {state}=fixture()
 const b=state.berserker.titan,p=state.player
 b.dmg=b.opt.dmgK
 Object.assign(p,{hp:26857,maxHp:26857,shieldUntil:400})
 const s={state,FOE:{demoMercyMs:500},BOSS:{rage:{hit:1.15}},DEMO:{hurt:{titan:1.6}},gearBonus:()=>.4,invRed:()=>.11,landHit(){},Combat:require('../public/combat.js')}
 const hit=vm.runInNewContext(src.slice(src.indexOf('function titanHit('),src.indexOf('function bossRules('))+';titanHit',s)
 assert.equal(hit(b,p,.2,350,'slash'),false)
 assert.equal(p.hp,p.maxHp)
 assert.equal(state.berserker.events.length,0)
 for(const [kind,frac,normal,rage] of [['slash',.2,10555,12139],['charge',.18,9500,10925],['wave',.14,7389,8497]]){
  for (const enraged of [false,true]){
   p.hp=p.maxHp
   b.enraged=enraged
   assert.ok(hit(b,p,frac,600,kind))
   assert.equal(p.maxHp-p.hp,enraged?rage:normal)
   assert.equal(state.berserker.events.at(-1).kind,kind)
  }
 }
 p.hp=100
 hit(b,p,.2,900,'slash')
 assert.equal(p.hp,0)
 assert.equal(p.dead,true)
 assert.equal(state.berserker.events.at(-1).damage,100)
})

test('el rótulo queda sobre las alas y la vida se une a las dos recargas bajo los pies',()=>{
 const {api}=fixture()
 for(const [w,h,size,label,life,width] of [[1330,800,'normal',33,26,156],[350,660,'small',30,22,128],[780,290,'short',27,21,120]]){
  const x=w/2,feet=h*.60
  for(const zoom of [1,.85,.72,.6]){
   const d=h*.13*zoom
   const hud=api.heroHud(x,feet,d,w,h)
   assert.equal(hud.size,size)
   assert.ok(hud.nameY+label<=feet-1.88*d-3)
   assert.ok(hud.lifeY>feet+6)
   assert.equal(hud.skillsY,hud.lifeY+life)
   assert.equal(hud.x+width/2,Math.round(x))
  }
 }
})
test('las dos filas quedan dentro de pantalla incluso cerca de los bordes',()=>{
 const {api}=fixture()
 for(const [w,h] of [[1330,800],[355,660],[780,280],[288,214]]){
  for(const x of [0,w/2,w]) for(const center of [h*.17,h*.5,h*.83]) {
   const a=api.heroHud(x,center+9,37,w,h)
   const [name,life,skills,width]={normal:[33,26,22,156],small:[30,22,20,128],short:[27,21,18,120]}[a.size]
   assert.ok(a.x>=0 && a.x+width<=w)
   assert.ok(a.nameY>=0 && a.nameY+name<a.lifeY)
   assert.equal(a.lifeY+life,a.skillsY)
   assert.ok(a.skillsY+skills<=h)
  }
 }
})
test('la cámara reserva espacio para las alas y la barra de vida con el titán en ambos extremos',()=>{
 const {api,state,s,dom}=fixture()
 const p=state.player,b=state.berserker
 b.phase=1
 for(const [width,height,world] of [[1330,800,1320],[350,660,850],[780,290,850]]) {
  Object.assign(dom.canvas,{width,height})
  s.innerWidth=width+30;s.innerHeight=height+126
  state.world=world
  for (const zoom of [.6,.7,.85,1]) for(const dy of [-.9,.9]){
   b.zoom=zoom
   b.titan.y=p.y+dy
   const a=api.anchor(p)
   const d=p.size*world*zoom*1.84
   for(const lift of [.06,.12]) {
    const y=height/2+(p.y+.95*p.size-a.y)*world*zoom-lift*d
    const hud=api.heroHud(width/2,y,d,width,height)
    const name={normal:33,small:30,short:27}[hud.size]
    assert.ok(hud.nameY+name<y-1.88*d, JSON.stringify({width,height,world,zoom,dy,lift,y,d,hud,name}))
    assert.ok(hud.lifeY>y+5)
   }
  }
 }
})
test('el menú enseña las teclas y la variante táctil con el tiempo del clon y la esquiva del Paladín',()=>{
 const html=fs.readFileSync('public/play/index.html','utf8')
 const guide=html.slice(html.indexOf('<dl class="bers-controls"'),html.indexOf('</dl>',html.indexOf('<dl class="bers-controls"')))
 assert.deepEqual([...guide.matchAll(/<kbd[^>]*>([^<]+)<\/kbd>/g)].map(m=>m[1]),['W','A','S','D','Shift','Espacio'])
 assert.equal((guide.match(/class="bers-touch"/g)||[]).length,3)
 assert.match(guide,/2&nbsp;s/)
 assert.match(guide,/4,5&nbsp;s/)
 assert.match(src,/const ANGEL = .*ms: 4500/)
})

test('la cámara no reduce el daño flotante del Berserker y se conserva el tamaño del daño recibido',()=>{
 const begin=src.indexOf('function titanDamageSize(')
 const getSize=vm.runInNewContext(src.slice(begin,src.indexOf('function drawDamageNumbers(',begin))+';titanDamageSize',{DAMAGE_K:.82})
 for(const [w,h,world] of [[1366,768,1570],[1920,1080,2130],[844,332,790],[365,610,1250]]) {
  const regular=getSize(world,1,1,w,h)
  assert.ok(regular>=(w<540||h<380?15:20))
  for(const k of [.5,1,1.25])for(const z of [1,.9,.8,.7,.6]){
   assert.ok(Math.abs(getSize(world*z/k,z,k,w,h)*k-regular)<.01)
  }
 }
 const state={floaters:[],player:{},berserker:{titan:{x:.4,y:.4,size:.2}}}
 const hurt=[]
 const add=vm.runInNewContext(src.slice(src.indexOf('function addDamageNumber('),src.indexOf('function trimFloaters('))+';addDamageNumber',{state,clock:()=>1234,SPRITE_ZOOM:1.84,trimFloaters(){},addHurtNumber:(_,v)=>hurt.push(v)})
 for(let i=0;i<4;i++)add(state.berserker.titan,500,1)
 add(state.player,700,1)
 add({x:0,y:0,size:.1},250,1)
 assert.deepEqual(state.floaters.map(f=>f.lane),[0,-1,1,0,null])
 assert.deepEqual(hurt,[700])
})

test('la Alpha habilita Praderas, ABYSS y BOSSFIGHT y mantiene los demás modos cerrados',()=>{
 const game=src.slice(src.indexOf('function startGame('))
 const prefix=game.slice(0,game.indexOf('const demo ='))
 const canPlay=vm.runInNewContext('('+prefix+'return true })',{CreatureArt:{}})
 for(const mode of ['afk','full','ngplus','abyss',undefined])assert.equal(canPlay(mode),undefined)
 for(const mode of ['single','berserker','berserker-auto','demo','demoplay'])assert.equal(canPlay(mode),true)
 assert.equal(canPlay('single',1),undefined)
})

function invasionFixture(){
 const f=fixture()
 f.state.waves={n:0}
 Object.assign(f.s,{ringStill:()=>false,FOE_KINDS:{bat:{size:.9,flies:true},mimic:{size:1.3},slime:{size:1.1}},PLAIN:'PLAIN',DEMO:{foeLevel:3},Foe:class {constructor(id,l,e,spot,kind){Object.assign(this,spot,{kind,id,size:f.s.SIZE*f.s.FOE_KINDS[kind].size,foe:true})}}})
 f.s.Terrain.canStand=()=>true
 f.advance=(elapsed,pos)=>{f.sound.music.position=pos;f.api.step(elapsed,.016)}
 f.mobs=()=>f.state.enemies.filter(e=>e.duelMinion && !e.dead)
 return f
}
test('PC · el ancla del duelo no se desplaza con la escala CSS ni al cruzar el umbral del HUD compacto',()=>{
 const {api,state,dom,s}=fixture()
 const p=state.player,b=state.berserker
 Object.assign(dom.canvas,{width:1600,height:800})
 Object.assign(state,{camFree:true,camK:1,world:1516,duelFramingHeight:0})
 b.phase=1
 for(const zoom of [1,.75,.6,.636])for(const dy of [-.9,0,.9]){
  b.zoom=zoom
  b.titan.y=p.y+dy
  let reference
  for(const [width,height,scale] of [[1920,1080,1],[7680,4320,4],[961,561,.57],[960,560,.57],[640,360,.3],[393,844,.225]]){
   Object.assign(s,{innerWidth:width,innerHeight:height})
   state.cssScale=scale
   const pos=api.anchor(p)
   assert.ok(Number.isFinite(pos.x)&&Number.isFinite(pos.y))
   reference??=pos
   assert.deepEqual(pos,reference,'La misma escena debe mostrar la misma región con '+width+'×'+height)
  }
 }
})
test('PC · la primera oleada conserva sus dos flancos, posiciones y velocidades al escalar el mapa',()=>{
 let reference
 for(const [width,height,scale] of [[1920,1080,1],[7680,4320,4],[640,360,.3],[393,844,.225]]){
  const {state,dom,s,advance,mobs}=invasionFixture()
  Object.assign(dom.canvas,{width:1600,height:800})
  Object.assign(state,{camFree:true,camK:1,world:1516,duelFramingHeight:0,cssScale:scale})
  Object.assign(s,{innerWidth:width,innerHeight:height})
  const b=state.berserker
  b.titan.y=state.player.y+.9
  advance(1300,0)
  b.zoom=.6
  advance(52800,0)
  const row=Array.from(mobs(),e=>[e.x,e.y,e.speed])
  assert.equal(row.length,18)
  assert.equal(row.filter(([x])=>x>state.player.x).length,9)
  assert.ok(row.every(([x,y,v])=>Number.isFinite(x)&&Number.isFinite(y)&&v>0))
  reference??=row
  assert.deepEqual(row,reference,'La escala CSS no debe alterar la formación ni los tiempos de llegada')
 }
})
test('la música define la entrada incluso cuando tarda, con aviso previo y sin duplicación',()=>{
 const {state,advance,mobs}=invasionFixture()
 advance(1300,1.1)
 advance(50600,50.30)
 assert.equal(state.berserker.waves.announced,true)
 advance(53100,52.799)
 assert.equal(mobs().length,0)
 advance(53117,52.8)
 assert.equal(mobs().length,18)
 assert.equal(state.berserker.events.at(-1).source,'music')
 advance(53133,52.8)
 assert.equal(mobs().length,18)
 assert.ok(mobs().every(e=>e.kind==='bat' && e.xp===0 && e.biteAt>53133))
 advance(63150,62.845)
 assert.equal(mobs().length,28)
 assert.equal(mobs().filter(e=>e.kind==="mimic").length,10)
 advance(70750,70.423)
 assert.equal(mobs().length,22)
 assert.equal(mobs().filter(e=>e.kind==='slime').length,12)
 advance(73252,72.952)
 assert.equal(mobs().length,28)
 assert.equal(mobs().filter(e=>e.duelWave===4).length,6)
 assert.equal(state.berserker.waves.number,4)
})
test('sin audio la horda usa tiempo activo, conserva dos salidas y sube hasta 24 criaturas',()=>{
 for(const [width,height] of [[1366,768],[390,844]]) {
  const {state,dom,advance,mobs}=invasionFixture()
  Object.assign(dom.canvas,{width,height})
  for(let t=1300;t<4300;t+=50)advance(t,0)
  advance(52799,0)
  assert.equal(mobs().length,0)
  for(const [time,count] of [[52800,18],[62845,16],[70423,22],[72952,24]]){
   advance(time,0)
   assert.equal(mobs().length,count)
   assert.equal(state.berserker.events.at(-1).source,'game')
   const axis=width>height?'x':'y'
   assert.equal(mobs().filter(e=>e[axis]>state.player[axis]).length,count/2)
   for(const e of mobs())e.dead=true
  }
 }
})
test('la segunda entrada pertenece a los mímicos y las siguientes culminan en tres especies',()=>{
 const {state,advance,mobs}=invasionFixture()
 const waves=[{bat:18},{mimic:16},{slime:22},{bat:8,mimic:8,slime:8},{mimic:8,bat:8,slime:8}]
 advance(1300,0)
 for(const [i,expected] of waves.entries()) {
  const ms=[52800,62845,70423,72952,80531][i]
  advance(Math.ceil(ms)-1,0)
  assert.equal(mobs().length,0)
  advance(Math.ceil(ms),0)
  const counts={}
  for(const e of mobs()) {
   assert.equal(e.duelWave,i+1)
   assert.equal(e.xp,0)
   assert.equal(e.biteAt,Math.ceil(ms)+950)
   assert.ok(Math.hypot(e.x+e.size/2-1.025,e.y+e.size/2-1.025)>=.32-1e-9)
   counts[e.kind]=(counts[e.kind]||0)+1
   e.dead=true
  }
  assert.deepEqual(counts,expected)
  assert.deepEqual({...state.berserker.events.at(-1).types},expected)
 }
})
test('cada oleada tiene dos flancos, un máximo de 28 vivos y no cuenta como bajas a los que vencen por tiempo',()=>{
 const {state,advance,mobs}=invasionFixture()
 advance(1300,0)
 for(let i=0;i<10;i++) {
  advance([52800,62845,70423,72952,80531,88110,95689,103268,110847,118426][i],0)
  assert.ok(mobs().length<=28)
  assert.ok(mobs().every(e=>e.duelWave>=i-1))
  const group=mobs().filter(e=>e.duelWave===i+1)
  assert.ok(group.length>0)
  assert.equal(group.filter(e=>e.x<1).length,group.length/2)
  assert.equal(state.berserker.waves.cleared,0)
 }
})
test('el vuelo cruza pozos y los mímicos y slimes solo nacen en piso válido',()=>{
 const {s,advance,mobs}=invasionFixture()
 s.Terrain.canStand=(x,y,size)=>y+size/2<.94 || y+size/2>1.08
 advance(1300,0)
 advance(52800,0)
 assert.ok(mobs().some(e=>!s.Terrain.canStand(e.x,e.y,e.size)))
 for(const t of [62845,70423]) {
  for(const e of mobs())e.dead=true
  advance(t,0)
  assert.ok(mobs().length)
  assert.ok(mobs().every(e=>s.Terrain.canStand(e.x,e.y,e.size)))
  for(const e of mobs())assert.ok(mobs().every(o=>e===o || Math.hypot(e.x-o.x,e.y-o.y)>=.84*e.size-1e-9))
 }
})
test('el pulso de cámara empieza con el audio real, vuelve al 40 % y no se repite en las siguientes oleadas',()=>{
 const {state,dom,advance}=invasionFixture()
 const b=state.berserker
 for(let t=1300;t<=4600;t+=16)advance(t,t/1000)
 advance(53500,52.7)
 assert.equal(b.zoom,.6)
 advance(53600,52.8)
 assert.equal(b.waves.introAt,53600)
 const beat=60000/95
 for(const [n,z] of [[0,.6],[.5,.618],[1,.636],[2.5,.618],[4,.6],[8,.6],[12,.6],[16,.6],[24,.6],[28,.6],[32,.6]]){
  if(n===.5)Object.assign(dom.canvas,{width:350,height:820})
  advance(53600+beat*n,52.8+beat*n/1000)
  assert.ok(Math.abs(b.zoom-z)<1e-8)
 }
 assert.equal(b.waves.number,4)
})
test('reducir movimiento desactiva el acercamiento y conserva la invasión en ambos modos',()=>{
 for(const mode of ['berserker','berserker-auto']){
  const {api,s,state,advance,mobs}=invasionFixture()
  s.ringStill=()=>true
  api.start(0,mode)
  advance(1300,0)
  advance(52800,0)
  advance(53432,0)
  assert.equal(state.berserker.zoom,.6)
  assert.equal(mobs().length,18)
 }
})
test('al terminar en pleno pulso vuelve a la cámara original y la revancha no hereda el aura',()=>{
 const {api,state,advance}=invasionFixture()
 advance(1300,0)
 advance(52800,0)
 advance(53432,0)
 const peak=state.berserker.zoom
 assert.ok(peak>.6359)
 api.finish(53432,true)
 advance(53600,0)
 assert.ok(state.berserker.zoom>peak)
 advance(55732,0)
 assert.equal(state.berserker.zoom,1)
 api.start(0,'berserker')
 assert.equal(state.berserker.waves.introAt,null)
 assert.equal(state.berserker.zoom,1)
})
test('Atrio · el primer píxel del aura coincide con los murciélagos aunque se demore la música',()=>{
 const {createCanvas}=require('@napi-rs/canvas')
 for(const mode of ['berserker','berserker-auto']){
  for(const [width,height,level] of [[800,400,0],[354,607,1]]){
   const {s,api,dom,advance,mobs}=invasionFixture()
   s.quality.level=level
   dom.canvas=createCanvas(width,height)
   const ctx=s.ctx=dom.canvas.getContext('2d')
   const pixels=(time,position)=>{
    advance(time,position)
    ctx.clearRect(0,0,width,height)
    api.drawWaveEdges({time})
    assert.ok(ctx.getTransform().isIdentity)
    assert.equal(ctx.globalAlpha,1)
    return ctx.getImageData(0,0,width,height).data
   }
   api.start(0,mode)
   advance(1300,1)
   assert.ok(!pixels(53100,52.799).some(Boolean))
   assert.equal(mobs().length,0)
   const first=pixels(53117,52.8)
   assert.equal(mobs().length,18)
   assert.ok(mobs().every(e=>e.kind==='bat'))
   const side=width>height
   const alpha=(x,y)=>first[4*(y*width+x)+3]
   const x=width>>1,y=height>>1
   assert.ok(alpha(side?8:x,side?y:8)>100)
   assert.ok(alpha(side?width-9:x,side?y:height-9)>100)
   assert.ok(!ctx.getImageData(x-64,y-64,128,128).data.some(Boolean))
   assert.deepEqual(pixels(53117,52.8),first)
   assert.notDeepEqual(pixels(53749,53.432),first)
   s.ringStill=()=>true
   assert.deepEqual(pixels(53800,53.483),pixels(57000,56.683))
   api.start(0,mode)
   assert.ok(!pixels(1300,1).some(Boolean))
  }
 }
})
test('el aura conserva cuatro bordes hasta terminar el duelo, incluso sin bichos, y se disuelve al final',()=>{
 const {s,api,advance}=invasionFixture()
 let depth=0,sides=0
 s.ctx=new Proxy({
  createLinearGradient(){sides++;return {addColorStop(){}}},
  save(){depth++},restore(){depth--}
 },{get:(o,k)=>o[k]||(()=>{})})
 advance(1300,0)
 for(const [time,count] of [[50000,0],[52500,0],[52799,0],[52800,4],[53400,4],[56400,4],[62845,4],[68000,4]]){
  advance(time,0)
  for (const e of s.state.enemies) if(e.duelMinion)e.dead=true
  sides=0
  api.drawWaveEdges({time})
  assert.equal(depth,0)
  assert.equal(sides,count)
 }
 api.finish(69000,false)
 sides=0
 api.drawWaveEdges({time:69400})
 assert.equal(sides,4)
 sides=0
 api.drawWaveEdges({time:70750})
 assert.equal(sides,0)
})
test('el reloj congelado retoma desde la última posición de reproducción sin adelantar ataques',()=>{
 const {state,advance,mobs}=invasionFixture()
 advance(1300,1)
 advance(49000,48)
 advance(51500,48)
 assert.equal(state.berserker.waves.time,50500)
 advance(53799,48)
 assert.equal(mobs().length,0)
 advance(53800,48)
 assert.equal(mobs().length,18)
})
test('duelo y revancha arrancan en cero y con vida completa tras ganar o perder, incluso sin audio',()=>{
 for (const mode of ['berserker','berserker-auto']) {
  const {state,api,sound,s,mobs}=invasionFixture()
  const resets=[]
  let now=10000
  s.clock=()=>now
  sound.music.restartDuel=(...args)=>{
   assert.equal(sound.music.track,'berserker')
   resets.push(args)
   sound.music.position=0
  }
  for(const win of [true,false,true]){
   state.over=false
   sound.music.position=81
   const start=now
   api.start(start,mode)
   const advance=(elapsed,pos)=>{
    now=start+elapsed
    sound.music.position=pos
    api.step(now,.016)
   }
   const b=state.berserker
   assert.equal(b.at,start)
   assert.equal(b.titan.hp,b.titan.maxHp)
   assert.equal(b.phase,0)
   assert.equal(b.waves.time,0)
   assert.equal(b.waves.number,0)
   assert.equal(b.waves.cleared,0)
   assert.equal(b.events.length,0)
   assert.equal(sound.music.position,0)
   advance(1300,0)
   assert.equal(b.phase,1)
   advance(4800,0)
   advance(52799,0)
   assert.equal(mobs().length,0)
   advance(52800,0)
   assert.equal(mobs().length,18)
   api.finish(start+53000,win)
   assert.equal(sound.music.track,'berserker')
   assert.equal(sound.music.result,win)
   assert.equal(state.enemies.length,1)
   assert.equal(state.enemies[0],b.titan)
   advance(55400,55.4)
   assert.equal(state.over,true)
   assert.equal(b.ending.won,win)
  }
  assert.deepEqual(resets,[[],[],[]])
 }
})
test('sin reloj utilizable se ignora la posición heredada de otra partida y la oleada no se repite al volver la música',()=>{
 const {state,advance,mobs}=invasionFixture()
 advance(1300,89)
 advance(5000,92)
 advance(52799,NaN)
 assert.equal(mobs().length,0)
 advance(52800,0)
 assert.equal(mobs().length,18)
 advance(52900,52.85)
 advance(53100,53.1)
 assert.equal(state.berserker.waves.number,1)
 assert.equal(state.berserker.events.filter(e=>e.type==='horde').length,1)
})
test('la pista real vuelve al comienzo al reintentar durante el fundido sin rebobinar la música de otros mapas',()=>{
 // Ejecutar audio.js sustituyendo solo los elementos del navegador y los temporizadores.
 const tracks=[],pending=new Set()
 class Audio {
  constructor(){this.currentTime=0;this.paused=true;tracks.push(this)}
  play(){this.paused=false}
  pause(){this.paused=true}
 }
 class AudioContext {
  constructor(){this.currentTime=0;this.sampleRate=128;this.state='running'}
  createGain(){return {gain:{cancelScheduledValues(){},setTargetAtTime(){}},connect(){}}}
  createDelay(){return {delayTime:{},connect(){}}}
  createBiquadFilter(){return {frequency:{},connect(){}}}
  createBuffer(){return {getChannelData:()=>new Float32Array(128)}}
  createMediaElementSource(){return {connect(){}}}
 }
 const ctx={Audio,AudioContext,setInterval:()=>1,clearInterval(){},
   setTimeout(fn){pending.add(fn);return fn},clearTimeout(fn){pending.delete(fn)}}
 vm.runInNewContext(fs.readFileSync('public/audio.js','utf8'),ctx)
 const {music}=ctx.Sound
 assert.doesNotThrow(()=>music.restartDuel())
 ctx.Sound.unlock()
 music.play('berserker')
 const track=tracks.find(t=>t.src.split('?')[0].endsWith('/just-a-little-longer.mp3'))
 assert.ok(track)
 assert.equal(track.currentTime,0)
 track.currentTime=64
 music.hold('options',true)
 assert.ok(track.paused)
 music.hold('options',false)
 assert.equal(music.position,64)
 music.play('dark')
 const dark=tracks.find(t=>t.src.endsWith('/battlefield4.mp3'))
 dark.currentTime=2
 music.restartDuel()
 assert.equal(dark.currentTime,2)
 music.play('berserker')
 music.restartDuel()
 for(const fn of pending)fn()
 assert.equal(track.currentTime,0)
 assert.equal(music.position,0)
 assert.equal(track.paused,false)
})

function blockedBoss(duel=true){
 const {state,s,sound,api}=fixture()
 const titan=state.berserker.titan,cries=[]
 Object.assign(titan,{x:.62,y:.75,navBlocked:true,navCheckAt:9300,prog:{at:500,d:.31},nextAttackAt:12000})
 state.berserker.phase=2
 state.berserker.zoom=.6
 if(!duel)state.berserker=null
 sound.titan=kind=>cries.push(kind)
 s.Berserker=api
 s.Terrain.canStand=()=>true
 s.spotNear=()=>({x:.75,y:1.21})
 s.touchDist=(a,b)=>(a.size+b.size)*.31
 const nav=src.slice(src.indexOf('const NAV ='),src.indexOf('const navCache ='))
 const rules=src.slice(src.indexOf('function titanRules('),src.indexOf('function bossDefeated('))
 const run=vm.runInNewContext(nav+rules+';titanRules',s)
 return {state,titan,run,cries,api,s}
}

test('Berserker conserva su posición y el encuadre durante un rodeo largo en el Abismo',()=>{
 const {titan,run,cries,api,state}=blockedBoss()
 const pos=[titan.x,titan.y],cam=api.anchor(state.player)
 run(titan,8500)
 assert.equal(titan.navCheckAt,9300)
 run(titan,8501)
 assert.deepEqual([titan.x,titan.y],pos)
 assert.deepEqual(api.anchor(state.player),cam)
 assert.equal(titan.navCheckAt,0)
 assert.deepEqual(cries,[])
 assert.ok(!state.quake)
})
test('el rodeo no interrumpe una carga ni omite el impacto de una onda en curso',()=>{
 const {titan,run,s}=blockedBoss()
 titan.attack={kind:'charge',angle:0,at:9500}
 run(titan,9000)
 assert.equal(titan.attack.kind,'charge')
 run(titan,9500)
 run(titan,9600)
 assert.equal(titan.lungeUntil,9950)
 assert.equal(titan.navCheckAt,9300)
 Object.assign(s.BOSS.wave,{growMs:900,r:.42,band:.04})
 titan.wave={x:.815,y:1.025,at:9550,hit:false}
 s.titanHit=()=>true
 run(titan,10000)
 assert.equal(titan.wave.hit,true)
 assert.deepEqual([titan.x,titan.y],[.62,.75])
})
test('los titanes ajenos al duelo conservan su salida de emergencia',()=>{
 const {titan,run,cries}=blockedBoss(false)
 run(titan,8501)
 assert.deepEqual([titan.x,titan.y],[.75,1.21])
 assert.deepEqual(cries,['cry'])
})

test('en el rodeo se apunta a la primera celda libre y se recupera la marcha habitual al salir',()=>{
 const {titan,run,s}=blockedBoss()
 run(titan,8501)
 let blocked=true
 const f={g:{cw:1,ch:1,cols:3,rows:2},pass:[1,1,0,0,1,1],dist:[3,2,-1,-1,1,0]}
 const piece=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1))
 const functions=piece('const NAV =','const navCache =')+
   piece('function navCell(','function navClear(')+piece('function navAngle(','function navCenter(')+
   piece('function navSteer(','function wrapWorld(')
 const steer=vm.runInNewContext(functions+';navSteer',{...s,navClear:()=>!blocked,navField:()=>f})
 const at=now=>steer(titan,'foe',titan.size,.5,.5,1,.9,now)
 assert.equal(at(8502),0)
 blocked=false
 assert.equal(at(9100),null)
 blocked=true
 assert.equal(at(9700),Math.atan2(1,2))
})

function mobileMetrics(){
 const env=fixture(),{s,api}=env,handlers={}
 s.document.querySelectorAll=()=>[]
 s.document.body={classList:{add(){}}}
 s.document.addEventListener=(name,f)=>handlers[name]=f
 s.window={addEventListener:s.document.addEventListener}
 api.setup()
 return {...env,handlers,b:env.state.berserker}
}

test('un tirón de 100 ms queda visible aunque el promedio marque 58 FPS y el P95 sea normal',()=>{
 const {b,api,el}=mobileMetrics()
 let ts=1
 api.frame(ts,4)
 for(let i=1;i<=120;i++){ts+=i===60?100:1000/60;api.frame(ts,4)}
 const {all}=api.summary(b)
 assert.equal(all.fps,57.6)
 assert.equal(all.p95,16.67)
 assert.equal(b.screenStats.window.stutters,1)
 assert.equal(b.events.filter(e=>e.type==='stutter').length,1)
 api.metrics()
 assert.match(el('bers-results').textContent,/Ventana · 57.6 FPS · Tirones ≥50 ms ×1 · Pico 100 ms/)
})
test('el cambio de pantalla y el redimensionamiento se distinguen de la pausa y se comparan por modo',()=>{
 const {s,b,handlers,api,el}=mobileMetrics()
 let now=1000
 s.clock=()=>now
 api.frame(1000,4)
 api.frame(1049,4)
 assert.equal(b.screenStats.window.stutters,0)
 s.document.fullscreenElement={}
 handlers.fullscreenchange()
 handlers.webkitfullscreenchange()
 handlers.resize()
 now+=30
 handlers.resize()
 now+=40
 api.frame(1100,5)
 assert.equal(b.screenStats.full.nearResize,1)
 assert.equal(b.events.filter(e=>e.type==='display').length,1)
 assert.equal(b.events.filter(e=>e.type==='resize').length,1)
 now+=400
 api.frame(1150,4)
 assert.equal(b.screenStats.full.stutters,2)
 assert.equal(b.screenStats.full.nearResize,1)
 api.metrics()
 const msg=el('bers-results').textContent
 assert.match(msg,/Ventana .*×0/)
 assert.match(msg,/Pantalla completa .*×2 \(1 al redimensionar\)/)
 api.frame(19200,2)
 assert.equal(b.screenStats.full.frames,2)
 s.document.fullscreenElement=null
 handlers.fullscreenchange()
 api.frame(19216,2)
 assert.equal(b.screenStats.window.frames,2)
})
test('la app instalada y la pantalla completa inicial se reconocen antes del primer cuadro',()=>{
 const {s,state,api}=fixture()
 for(const [media,mode] of [['standalone','app'],['fullscreen','full'],['browser','window']]){
  s.matchMedia=q=>({matches:q==='(display-mode: '+media+')'})
  api.start(0,'berserker')
  assert.equal(state.berserker.screenMode,mode)
  assert.deepEqual(Object.keys(state.berserker.screenStats),[])
 }
})
test('ocultar los FPS mantiene el reloj, la oleada y el diagnóstico de la pausa',()=>{
 const {b,s,el,api}=mobileMetrics()
 s.fpsMeter.on=false
 api.frame(5,4)
 api.frame(105,4)
 assert.doesNotMatch(el('bers-hud').textContent,/FPS/)
 assert.match(el('bers-hud').textContent,/×0/)
 api.metrics()
 assert.match(el('bers-results').textContent,/Pico 100 ms/)
 s.fpsMeter.on=true
 api.frame(1200,4)
 assert.match(el('bers-hud').textContent,/FPS/)
 assert.equal(b.screenStats.window.stutters,1)
})

function impactDuel(distance){
 const {titan,run,s,state}=blockedBoss(),p=state.player
 const piece=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1))
 s.BOSS=vm.runInNewContext(piece('const BOSS =','const DARK =')+';BOSS')
 Object.assign(s,{FOE:{demoMercyMs:500},DEMO:{hurt:{titan:1.6}},gearBonus:(_,slot)=>slot==='pants' ? .5 : .4,
  invRed:()=>.11,landHit(){},Combat:vm.runInNewContext(fs.readFileSync('public/combat.js','utf8')+';Combat')})
 s.titanHit=vm.runInNewContext(piece('function titanHit(','function bossRules(')+';titanHit',s)
 Object.assign(p,{hp:26857,maxHp:26857,level:60,shieldUntil:0,x:1+distance-p.size/2,y:1-p.size/2})
 Object.assign(titan,{x:1-titan.size/2,y:1-titan.size/2,reachK:1,dmg:titan.opt.dmgK,navBlocked:false,nextAttackAt:Infinity})
 state.berserker.phase=1
 const announce=(kind,at)=>{titan.attack={kind,at,windMs:s.BOSS[kind].windMs,angle:0}}
 const hits=()=>state.berserker.events.filter(e=>e.type==='hit')
 return {s,state,titan,p,announce,hits,step:now=>run(titan,now),piece}
}

for(const fps of [30,60,120,144])test('Onda a '+fps+' FPS alcanza el borde interior anunciado sin salir del círculo',()=>{
 const edge=distance=>{
  const {step,announce,hits}=impactDuel(distance)
  announce('wave',4000)
  for(let i=0;i<=fps;i++)step(4000+i*1000/fps)
  return hits().length
 }
 // Radio 0,42 + semiancho 0,04 + 30 % de la caja del héroe (0,05) = 0,475.
 assert.equal(edge(.476),0)
 assert.equal(edge(.474),1)
})

test('el aviso fino de Onda es inocuo y la banda activa solo pega una vez desde el origen de lanzamiento',()=>{
 const {step,announce,hits,titan,p}=impactDuel(.21)
 announce('wave',4000)
 for(const now of [3250,3625,3999,4000])step(now)
 assert.equal(p.hp,p.maxHp)
 assert.equal(hits().length,0)
 titan.x+=.09
 for(let t=4010;t<=4300;t+=10)step(t)
 assert.equal(hits().length,0)
 for(let t=4310;t<=4450;t+=10)step(t)
 assert.equal(p.maxHp-p.hp,7389)
 for(let t=4460;t<=5000;t+=10)step(t)
 assert.deepEqual(Array.from(hits(),e=>e.kind),['wave'])
})

test('la banda no atraviesa al héroe sin daño cuando hay un cuadro de 300 ms',()=>{
 const {step,announce,hits}=impactDuel(.21)
 announce('wave',4000)
 step(4000)
 step(4300)
 assert.equal(hits().length,0)
 step(4600)
 assert.equal(hits().length,1)
})

function dashDuel(distance=.1){
 const f=impactDuel(distance),{s,p,piece,announce,step}=f
 const dealt=[],sounds=[]
 Object.assign(s,{SPEED:.15,hasFx:()=>true,maxLevelNow:()=>60,hexed:()=>false,
  inArena:()=>true,introHold:()=>false,clampX:x=>x,clampY:y=>y,
  fxK:()=>1,powerHit:(_,e,power,time)=>dealt.push({e,power,time})})
 s.sound.zap=()=>sounds.push('zap')
 s.sound.holyBlast=()=>sounds.push('blast')
 s.sound.roll=()=>sounds.push('roll')
 p.face=0
 const {think,launch,move,wrap}=vm.runInNewContext(piece('const ROLL =','const sound =')+
  piece('const centerOf =','\n')+'\n'+piece('function dashRoute(','function drawDashGhosts(')+
  piece('function roll(now','function updateRollButton(')+piece('function afkThink(','function dashAim(')+
  piece('const nearCopy =','\n')+'\n'+piece('function wrapWorld(','function hordeNoise(')+
  ';({think:afkThink,launch:roll,move:dashSteer,wrap:wrapWorld})',s)
 const bot={nextAt:Infinity}
 function slash(at,evade){
  announce('slash',at)
  const now=at-100
  s.clock=()=>now
  think(now,bot,{roll:evade?1:0,ultLateMs:Infinity})
  move(p,now)
  step(now)
  move(p,at)
  step(at)
 }
 return {...f,slash,launch,move,think,wrap,dealt,sounds}
}

for(const manual of [false,true])test((manual?'JUGAR':'VER')+' DUELO recibe ambos tajos sin rayo, explosión ni recarga si el salto está bloqueado',()=>{
 const {p,s,hits,slash,launch,step,announce,state,sounds,dealt}=dashDuel()
 const x=p.x,y=p.y
 s.Terrain.canStand=()=>false
 p.nextRollAt=7200
 for(const t of [9800,12900]){
  if(manual){announce('slash',t);launch(t-100);step(t)}
  else slash(t,true)
  assert.equal(p.x,x)
  assert.equal(p.y,y)
  assert.equal(p.shieldUntil,0)
  assert.ok(!p.dash && !p.dashGuard && !state.dashes?.length)
  assert.equal(p.nextRollAt,7200)
  assert.equal(p.rollCd,undefined)
 }
 assert.deepEqual(sounds,[])
 assert.deepEqual(dealt,[])
 assert.deepEqual(Array.from(hits(),e=>e.damage),[10555,10555])
 assert.equal(p.hp,p.maxHp-2*10555)
 s.Terrain.canStand=()=>true
 launch(12901)
 assert.ok(p.dash)
 assert.equal(p.nextRollAt,14901)
})

test('el bot elige un lateral libre y un tajo vencido no permite una reacción tardía',()=>{
 const {s,p,slash,think,announce}=dashDuel()
 const x=p.x,y=p.y
 s.Terrain.canStand=(nx,ny)=>nx<=x+1e-9 && ny>=y
 announce('slash',3600)
 think(3601,{nextAt:Infinity},{roll:1,ultLateMs:Infinity})
 assert.ok(!p.dash)
 slash(4000,true)
 assert.ok(p.dash && p.y>y)
 assert.ok(Math.abs(p.x-x)<1e-10)
 assert.equal(p.dashGuard.start,3900)
 assert.equal(p.nextRollAt,5900)
})

test('VER DUELO recibe ambos tajos en el mismo lugar si no usa el salto',()=>{
 const {p,hits,slash}=dashDuel()
 for(const t of [9800,12900])slash(t,false)
 assert.deepEqual(Array.from(hits(),e=>e.damage),[10555,10555])
 assert.equal(p.hp,p.maxHp-2*10555)
})

for(const steps of [1,19,38])test('rayo de '+steps+' pasos, protección solo en tránsito y tajo en el instante de llegada',()=>{
 const len=steps/100, start=3100, end=start+340*(len/.38)
 const {s,p,titan,launch,move,step,announce,hits,sounds,state,dealt}=dashDuel(.1-len)
 const x=p.x
 s.Terrain.canStand=nx=>nx<=x+len+1e-8
 titan.shieldUntil=0
 launch(start)
 assert.equal(p.dash.until,end)
 assert.equal(p.shieldUntil,0)
 assert.equal(p.nextRollAt,start+2000)
 assert.equal(s.Combat.canBeHit(p,start-.001),true)
 assert.equal(s.Combat.canBeHit(p,start),false)
 assert.equal(s.Combat.canBeHit(p,(start+end)/2),false)
 move(p,start)
 assert.equal(dealt.length,0)
 move(p,end-.001)
 assert.ok(p.dash && p.x<x+len)
 announce('slash',end-.001)
 step(end-.001)
 assert.equal(hits().length,0)
 assert.ok(titan.evadeUntil>end)
 move(p,end)
 assert.equal(p.dash,null)
 assert.equal(state.dashes[0].live,false)
 assert.ok(Math.abs(p.x-x-len)<1e-9)
 assert.equal(s.Combat.canBeHit(p,end-.001),false)
 assert.equal(s.Combat.canBeHit(p,end),true)
 assert.equal(s.Combat.canBeHit(p,end+.001),true)
 announce('slash',end)
 step(end)
 assert.equal(hits()[0].damage,10555)
 assert.deepEqual(sounds,['zap','blast'])
 assert.equal(dealt.filter(e=>e.power===1).length,1)
 assert.equal(move(p,end+60),false)
 assert.equal(p.nextRollAt,start+2000)
})

for(const hz of [30,60,120,144])test('el salto llega al mismo lugar y daña una vez por tramo y una al caer a '+hz+' Hz',()=>{
 const {p,state,launch,move,s,dealt,sounds}=dashDuel()
 const x=p.x
 const foe={x:x+.32,y:p.y,size:p.size}
 state.enemies=[foe]
 launch(2000)
 for(let i=0;i*1000/hz<340;i++){
  const at=2000+i*1000/hz
  move(p,at)
  assert.equal(s.Combat.canBeHit(p,at),false)
  const before=p.x
  move(p,at) // reloj de combate detenido
  assert.equal(p.x,before)
 }
 const landing=2000+Math.ceil(.34*hz)*1000/hz
 move(p,landing)
 assert.ok(Math.abs(p.x-x-.38)<1e-10)
 assert.equal(s.Combat.canBeHit(p,landing),true)
 assert.equal(p.dash,null)
 assert.deepEqual(dealt.map(e=>e.power),[2.4,1])
 assert.deepEqual(sounds,['zap','blast'])
})

test('muro sobrevenido corta el rayo y un escudo independiente mantiene su propia duración',()=>{
 for(const shield of [0,4000]){
  const {s,p,launch,move}=dashDuel()
  p.shieldUntil=shield
  launch(3100)
  move(p,3170)
  const x=p.x
  s.Terrain.canStand=()=>false
  move(p,3200)
  assert.equal(p.x,x)
  assert.equal(p.dash,null)
  assert.ok(!s.Combat.dashProtected(p,3200))
  assert.equal(s.Combat.canBeHit(p,3200),shield===0)
  assert.equal(s.Combat.canBeHit(p,4000),true)
  assert.equal(p.shieldUntil,shield)
 }
})

test('al cruzar el borde del mapa el rayo no barre a un enemigo lejano',()=>{
 for(const [axis,angle] of [['x',0],['y',Math.PI/2]]){
  const {p,state,launch,move,wrap,s,dealt}=dashDuel()
  Object.assign(s.Terrain,{wraps:()=>true,width:()=>3,height:()=>3})
  p[axis]=2.84
  p.face=angle
  state.loot=[]
  state.enemies=[{x:p.x,y:p.y,size:p.size,[axis]:1.42}]
  launch(2100)
  for(const dt of [100,200,300,400]){move(p,2100+dt);wrap()}
  assert.ok(Math.abs(p[axis]-.22)<1e-9)
  assert.equal(dealt.length,0)
 }
})

test('la rodada sin pantalón de rayo y su recarga quedan intactas',()=>{
 const {s,p,launch,sounds}=dashDuel()
 s.hasFx=()=>false
 launch(3300)
 assert.ok(!p.dashGuard)
 assert.equal(p.rollUntil,3700)
 assert.equal(p.nextRollAt,5300)
 assert.equal(s.Combat.canBeHit(p,3699),false)
 assert.equal(s.Combat.canBeHit(p,3700),true)
 assert.deepEqual(sounds,['roll'])
})

test('una mordida fresca puede hacer daño al aterrizar, aunque otra haya fallado durante el rayo',()=>{
 const {state,s,p,launch,move,piece}=dashDuel()
 s.bodyContact=()=>true
 s.demoPressure=()=>0
 s.DEMO.hurt.bite=.1
 s.DEMO.pressure={bite:1}
 s.FOE.tickMs=500
 const bite=vm.runInNewContext(piece('function contactRules(','function demoBotCfg(')+';contactRules',s)
 state.waves=true
 launch(4000)
 for(const t of [4339,4340]){
  move(p,t)
  state.enemies=[{x:p.x,y:p.y,size:p.size,foe:true,duelMinion:true}]
  bite(t)
  assert.equal(p.hp<p.maxHp,t===4340)
 }
})

test('el cono toma la sombra aunque el centro del sprite esté del otro lado del borde',()=>{
 for(const [dy,inside] of [[-.101,true],[.092,false]]){
  const {s,p,titan,announce,hits,step}=impactDuel(.036)
  p.y+=dy
  assert.equal(Math.abs(Math.atan2(dy,.036))<1.2,!inside)
  assert.equal(s.Berserker.slashSector(titan,p,0).inside,inside)
  announce('slash',7000)
  step(7000)
  assert.equal(hits().length,Number(inside))
 }
})

test('tajo en los dos bordes, vértice, radio máximo y giro de ±π',()=>{
 for(const angle of [0,1.5,Math.PI-.01,-Math.PI+.01]){
  for(const [r,offset,inside] of [[0,0,true],[.225,0,true],[.22501,0,false],[.1,1.2,true],[.1,-1.2,true],[.1,1.20001,false],[.1,-1.20001,false]]){
   const {p,titan,announce,hits,step}=impactDuel(0)
   p.x=1+r*Math.cos(angle+offset)-p.size*.5
   p.y=1+r*Math.sin(angle+offset)-p.size*.95
   announce('slash',4100)
   titan.attack.angle=angle
   step(4100)
   assert.equal(hits().length,Number(inside))
  }
 }
})

test('aviso y marcador del cono comparten centro, rumbo, pies y radio con el golpe cuando el titán se mueve',()=>{
 const {p,titan,step,hits,s,piece}=impactDuel(.1)
 titan.nextAttackAt=3500
 titan.nextWaveAt=Infinity
 step(3500)
 const a=titan.attack
 assert.equal(a.kind,'slash')
 assert.ok(Math.abs(a.angle-Math.atan2(.45*p.size,.1))<1e-9)
 const arcs=[],ellipses=[]
 s.ctx={save(){},restore(){},moveTo(){},beginPath(){},closePath(){},fill(){},stroke(){},
  arc(...args){arcs.push(args)},ellipse(...args){ellipses.push(args)}}
 const draw=vm.runInNewContext('({'+piece('drawTelegraph(view, cx, feet) {','\n}')+'}).drawTelegraph',s)
 for(const [world,camX,camY] of [[190,0,0],[800,425,580],[1120,760,790]]){
  titan.x+=.001
  const v={world,camX,camY,time:a.at-1}
  arcs.length=0
  draw.call(titan,v,0,0)
  s.Berserker.indicator(v)
  assert.deepEqual(arcs[0].slice(0,2),[(titan.x+titan.size/2)*world-camX,world-camY])
  assert.ok(Math.abs(arcs[0][2]-.225*world)<1e-8)
  assert.deepEqual(arcs[0].slice(3),[a.angle-1.2,a.angle+1.2])
  assert.deepEqual(arcs.at(-1).slice(0,2),[(p.x+p.size/2)*world-camX,(p.y+.95*p.size)*world-camY])
  assert.deepEqual(ellipses.at(-1).slice(0,2),arcs.at(-1).slice(0,2))
 }
 step(a.at)
 assert.equal(hits().length,1)
})

test('la onda cubre el centro al nacer incluso si el primer cuadro tarda 300 ms',()=>{
 const {step,announce,hits}=impactDuel(.01)
 announce('wave',4000)
 step(3999)
 assert.equal(hits().length,0)
 step(4000)
 step(4300)
 assert.equal(hits().length,1)
})

test('entrar al límite después de 900 ms no causa daño retroactivo',()=>{
 const {step,announce,hits,p}=impactDuel(.49)
 announce('wave',4000)
 step(4000)
 step(4899)
 p.x-=.03
 step(4933)
 step(4950)
 assert.equal(hits().length,0)
})

function chargeTrial(distance=.60,phase=1,angle=0){
 const f=impactDuel(distance), {titan,p,state,s,step,piece}=f
 const size=.05*3.432*.82
 Object.assign(titan,{size,x:1-size/2,y:1-size/2,speed:.125*.65*[1,1.38,1.75][phase-1],
     nextAttackAt:0,nextWaveAt:Infinity})
 p.x=1+Math.cos(angle)*distance-p.size/2
 p.y=1+Math.sin(angle)*distance-p.size/2
 state.berserker.phase=phase
 state.berserker.sequence=phase===3?1:0
 const think=vm.runInNewContext(piece('class Foe {','// ================= JEFE DEL MAPA 1')+';Foe.prototype.think',s)
 const tick=now=>{think.call(titan,now,1/60,[titan]);step(now)}
 return {...f,tick}
}

for(const [fps,dir] of [[30,0],[60,Math.PI/3],[120,-Math.PI/2],[144,Math.PI]]) {
 test('Embestida desde el nuevo alcance a '+fps+' FPS, hasta la punta y con un solo impacto',()=>{
  const {titan,p,step,tick,hits,s}=chargeTrial(.6,1,dir)
  step(3000)
  const a=titan.attack
  assert.equal(a.kind,'charge')
  assert.equal(a.windMs,850)
  assert.ok(Math.abs(a.length-.6)<1e-9)
  assert.equal(s.Berserker.chargeLength(titan),a.length)
  assert.equal(s.Berserker.chargeHalfWidth(titan),titan.size*.4)
  const x=titan.x,y=titan.y
  tick(a.at)
  assert.equal(titan.x,x)
  assert.equal(titan.y,y)
  for(let i=1;i*1000/fps<450;i++){
   const dt=i*1000/fps
   tick(a.at+dt)
   assert.ok(Math.abs(Math.hypot(titan.x-x,titan.y-y)-a.length*(dt/450)**2)<1e-8)
   if(dt<=300)assert.equal(hits().length,0)
  }
  tick(a.at+450)
  assert.equal(titan.chargeOrigin,null)
  assert.ok(Math.abs(titan.x+titan.size/2-p.x-p.size/2)<1e-8)
  assert.ok(Math.abs(titan.y+titan.size/2-p.y-p.size/2)<1e-8)
  assert.deepEqual(Array.from(hits(),e=>[e.kind,e.damage]),[['charge',9500]])
 })
}

test('Embestida conserva dirección, ancho y final aunque el objetivo se mueva al salir el aviso',()=>{
 for(const [dx,dy] of [[.001,0],[0,.057],[-.601,0]]){
  const {titan,step,p,tick,hits}=chargeTrial()
  step(3000)
  p.x+=dx
  p.y+=dy
  for(let ms=0;ms<=450;ms+=15)tick(3850+ms)
  assert.equal(hits().length,0)
  assert.ok(Math.abs(titan.x+titan.size/2-1.6)<1e-8)
  assert.ok(Math.abs(titan.y+titan.size/2-1)<1e-8)
 }
 const far=chargeTrial(.651)
 far.step(3000)
 assert.equal(far.titan.attack,undefined)
})

test('en tres fases el carril base crece 30 % y conserva los avisos del duelo',()=>{
 for(const phase of [1,2,3]){
  const {titan,s,step}=chargeTrial(.18,phase)
  const base=2.6*titan.speed*.45+titan.size
  step(3000)
  assert.equal(s.Berserker.chargeReach,.65)
  assert.equal(titan.attack.kind,'charge')
  assert.ok(Math.abs(titan.attack.length-base*1.3)<1e-8)
  assert.equal(titan.attack.windMs,850*[1,.87,.71][phase-1])
 }
})

test('Embestida no se teletransporta al saltar 300 ms ni atraviesa un pozo',()=>{
 const {titan,s,step,tick,hits}=chargeTrial(.18)
 const x=titan.x
 s.Terrain.canStand=nx=>nx<x+.24
 step(3000)
 const limit=titan.attack.length
 assert.ok(limit>=.23 && limit<=.24)
 tick(3850)
 tick(4150)
 assert.ok(titan.x>x && titan.x<x+.01)
 assert.equal(hits().length,0)
 for(let ms=25;ms<=400;ms+=25)tick(4150+ms)
 assert.equal(hits().length,1)
 assert.ok(Math.abs(titan.x-x-limit)<1e-8)
})

test('un pozo a los pies del Berserker no anula un Tajo válido en las fases II y III',()=>{
 const terrain=require('../public/terrain.js')
 for(const phase of [2,3]){
  const {s,p,titan,step}=chargeTrial(.04,phase)
  s.Terrain.canStand=(x,y,z)=>terrain.canStand(x,y,z,'DARK')
  titan.x=.87-titan.size/2
  titan.y=.81-titan.size/2
  p.x=.91-p.size/2
  p.y=.81-p.size/2
  assert.ok(s.Terrain.canStand(titan.x,titan.y,titan.size))
  assert.ok(s.Berserker.planCharge(titan,0,.04)<.04)
  step(3000)
  assert.equal(titan.attack.kind,'slash')
  assert.equal(titan.attack.windMs,700*(phase===2 ? .87 : .71))
 }
})

test('¡ESQUIVA! confirma el Tajo evitado y espera al fin de los ataques prolongados',()=>{
 const f=dashDuel(-.02)
 f.slash(4000,true)
 assert.ok(f.titan.evadeUntil>4000)
 for (const until of [4010,4400]){
  const {p,titan,step,announce,hits}=impactDuel(.04)
  p.nextRollAt=6000
  p.dashGuard={start:3900,until}
  announce('wave',4000)
  step(4000)
  assert.ok(!titan.evadeUntil)
  for(let t=4010;t<=4900;t+=10)step(t)
  assert.equal(hits().length,until===4010?1:0)
  assert.equal(titan.evadeUntil>4900,until===4400)
 }
})

test('las botas frenan solo la componente de entrada, dejan pasar detrás y respetan Shift',()=>{
 const {state,api}=invasionFixture()
 const b=state.berserker,t=b.titan,p=state.player
 b.phase=1
 t.x=t.y=1
 const x=t.x+t.size/2-p.size/2,y=t.y+t.size*.92-p.size*.92
 const bottom=y+t.size*.19
 const attempt=(x0,y0,dx,dy)=>{
  p.x=x0+dx;p.y=y0+dy
  api.slidePastTitan(p,x0,y0,3123)
 }
 attempt(x,bottom,.002,-.005)
 assert.ok(Math.abs(p.y-bottom)<1e-8 && Math.abs(p.x-x-.002)<1e-8)
 assert.equal(api.titanOpacity(t,p),1)
 for(let i=-15;i<15;i++) {
  const left=x+.005*i
  attempt(left,y-t.size*.65,.005,0)
  assert.equal(p.x,left+.005)
  if(i===0)assert.ok(Math.abs(api.titanOpacity(t,p)-.62)<1e-8)
 }
 attempt(x,y-3*t.size,0,0)
 assert.equal(api.titanOpacity(t,p),1)
 p.rollUntil=3500
 attempt(x,bottom,0,-.005)
 assert.equal(p.y,bottom-.005)
 assert.equal(t.x,1);assert.equal(t.y,1)
})
test('un rincón con un obstáculo a 3 milésimas permite salir sin otorgar inmunidad',()=>{
 const {state,api,s}=invasionFixture()
 const b=state.berserker,t=b.titan,p=state.player
 b.phase=1
 const x=t.x+t.size/2-p.size/2,y=t.y+t.size*.92-p.size*.92+t.size*.19
 p.x=x;p.y=y-.005
 s.Terrain.canStand=(a,c)=>c<y-.001 || Math.hypot(a-x,c-y)>.012
 const before=p.shieldUntil
 api.slidePastTitan(p,x,y,2000)
 assert.equal(b.squeeze,true)
 assert.equal(p.y,y-.005)
 assert.equal(p.shieldUntil,before)
 api.slidePastTitan(p,x,y+.02,2016)
 assert.equal(b.squeeze,false)
})
test('los pozos de BOSSFIGHT no cambian el terreno habitual',()=>{
 const terrain=require('../public/terrain.js'),dark=terrain.MAPS.DARK
 const original=dark.grid
 const holes=()=>dark.grid.join('').split('.').length-1
 const full=holes()
 try {
  terrain.setDuelFloor(true)
  assert.ok(holes()/full<.76 && holes()/full>.72)
  const duel=dark.grid
  terrain.setDuelFloor(true)
  assert.equal(dark.grid,duel)
 } finally { terrain.setDuelFloor(false) }
 assert.equal(dark.grid,original)
 assert.equal(holes(),full)
})
test('un impacto aparta a un mímico sin acumular empujes ni saltar los pozos',()=>{
 const {api,s}=invasionFixture()
 s.clampX=s.clampY=v=>v
 const mob={x:1,y:1,size:.05,kind:'mimic',duelMinion:true}
 const hit={x:.9,y:1.025}
 s.Terrain.slide=(x,y,a,b)=>{assert.ok(a-x<=.005001);return {x:Math.min(1.010,a),y:b}}
 api.recoil(mob,hit,100)
 api.moveRecoil(mob,135)
 assert.ok(mob.x>1 && mob.x<1.010)
 api.moveRecoil(mob,270)
 assert.equal(mob.x,1.01)
 api.recoil(mob,hit,380)
 assert.equal(mob.recoil,null)
 api.recoil(mob,hit,660)
 assert.ok(mob.recoil)
})
test('la onda nace donde está el Titán tras el impacto y la embestida conserva el carril',()=>{
 const {s,titan,step,announce}=impactDuel(.20)
 const api=s.Berserker
 s.clampX=s.clampY=v=>v
 s.Terrain.slide=(x,y,a,b)=>({x:a,y:b})
 const from={x:.89,y:1}
 announce('wave',4000)
 api.recoil(titan,from,3300)
 api.moveRecoil(titan,3430)
 assert.ok(Math.abs(titan.x+titan.size/2-1.009)<1e-9)
 step(4000)
 assert.equal(titan.wave.x,titan.x+titan.size/2)
 announce('charge',6500)
 api.recoil(titan,from,5000)
 assert.equal(titan.recoil,null)
 announce('slash',5200)
 api.recoil(titan,from,5100)
 assert.equal(titan.recoil,null)
})
test('el segundo pase musical recupera los cuatro acentos sin repetir el zoom',()=>{
 const {state,mobs,advance}=invasionFixture()
 const b=state.berserker
 advance(1350,1.35)
 let expected=0
 for(const ms of [52800,62845,70423,72952,...Array.from({length:6},(_,i)=>72952+(i+1)*12*60000/95),...[52800,62845,70423,72952].map(x=>x+120*60000/95)]) {
  const cue=Math.ceil(ms)
  advance(cue-1,(cue-1)/1000)
  assert.equal(b.waves.number,expected)
  advance(cue,cue/1000)
  assert.equal(b.waves.number,++expected)
  assert.ok(mobs().length>0)
  for(const e of mobs())e.dead=true
  if(expected>10)assert.equal(b.zoom,.6)
 }
})

test('Web Audio enlaza el compás, conserva el reloj con dos pausas y restaura la ganancia',async()=>{
 const channel=Float32Array.from({length:83000},(_,i)=>Math.sin(i/80))
 const sources=[]
 let ac
 class AudioContext {
  constructor(){ac=this;this.currentTime=0;this.sampleRate=1000;this.state='running'}
  createGain(){return {gain:{cancelScheduledValues(){},setTargetAtTime(v){this.target=v}},connect(){},disconnect(){}}}
  createDelay(){return {delayTime:{},connect(){}}}
  createBiquadFilter(){return {frequency:{},connect(){}}}
  createBuffer(){return {getChannelData:()=>new Float32Array(1000)}}
  decodeAudioData(buf,ok){ok({length:channel.length,sampleRate:1000,numberOfChannels:1,getChannelData:()=>channel})}
  createBufferSource(){
   const src={connect(g){this.g=g},start(when,offset){this.at=when;this.offset=offset},stop(){this.stopped=true}}
   sources.push(src)
   return src
  }
 }
 const ctx={AudioContext,setInterval:()=>1,clearInterval(){},setTimeout(){},clearTimeout(){},
  fetch:async url=>({ok:url.includes('just-a-little-longer'),arrayBuffer:async()=>new ArrayBuffer(1)})}
 vm.runInNewContext(fs.readFileSync('public/audio.js','utf8'),ctx)
 const {music}=ctx.Sound
 music.play('berserker')
 ctx.Sound.unlock()
 music.prepareDuel()
 music.restartDuel()
 await new Promise(r=>setImmediate(r))
 const src=sources.at(-1)
 assert.ok(src.loop)
 assert.equal(src.offset,0)
 assert.equal(src.loopStart,1.41)
 assert.equal(src.loopEnd,77.199)
 assert.equal(channel[77198],channel[1409])
 const gain=src.g.gain, full=gain.target
 assert.ok(full>0)
 ac.currentTime=src.at+135
 music.hold('options',true)
 music.hold('tab',true)
 ac.currentTime+=20
 music.hold('tab',false)
 assert.equal(music.position,135)
 assert.ok(src.stopped)
 music.hold('options',false)
 const resumed=sources.at(-1)
 assert.ok(Math.abs(resumed.offset-(135-75.789))<.0001)
 ac.currentTime=resumed.at+1
 assert.equal(music.position,136)
 music.crisis(true)
 assert.equal(music.inCrisis,false)
 music.finishDuel(false)
 assert.equal(gain.target,0)
 assert.ok(resumed.stopped)
 music.restartDuel()
 music.finishDuel(true)
 assert.equal(gain.target,full*.60)
 music.restartDuel()
 assert.equal(music.track,'berserker')
 assert.equal(gain.target,full)
 assert.equal(sources.at(-1).offset,0)
 assert.equal(music.position,0)
})

test('sin bajas quedan refuerzos para cada acento de tres vueltas consecutivas',()=>{
 const {state,advance,mobs}=invasionFixture()
 advance(1300,0)
 for(let i=0;i<33;i++){
  const w=state.berserker.waves
  advance(Math.ceil(w.next),0)
  assert.equal(w.number,i+1)
  assert.ok(mobs().length<=28)
  assert.ok(mobs().filter(e=>e.duelWave===i+1).length>=4)
  assert.equal(w.cleared,0)
 }
})

test('onda que atraviesa todo el ancho en un cuadro lento respeta el momento del cruce al aterrizar',()=>{
 // A 0,21 de distancia, la onda de 900 ms cruza a los 450 ms.
 for(const dt of [-1,0,1]){
  const {p,titan,step,hits,launch,move,s}=dashDuel(.21-.38)
  launch(4110+dt)
  move(p,4500)
  assert.ok(!p.dash)
  assert.ok(s.Combat.canBeHit(p,4500))
  // El registro de la onda comienza fuera de su banda y termina al otro lado.
  titan.wave={x:1,y:1,at:4000,elapsed:100,distance:.21,hit:false}
  step(4800)
  assert.equal(hits().length,dt>0?0:1)
 }
})

test('proyectiles comunes y perforantes pueden herir en destino y no durante la transición',()=>{
 for(const pierce of [false,true]){
  const {p,s,launch,move}=dashDuel()
  launch(3000)
  for(const t of [3339,3340]){
   move(p,t)
   const bullet={owner:'enemy',x:p.x+.025,y:p.y+.025,vx:0,vy:0,element:'FIRE',level:1,traveled:0,pierce}
   const ret=s.Combat.step([bullet],[p],0,t,3,3)
   assert.equal(ret.hits.length,t===3340?1:0)
  }
 }
})

test('al terminar el aviso del tajo no reaparece una esquiva de la onda anterior',()=>{
 const {titan,announce,step,hits}=impactDuel(.3)
 titan.evadeUntil=4593
 announce('slash',4500)
 step(4500)
 assert.equal(hits().length,0)
 assert.ok(!titan.evadeUntil)
})

test('el reloj de las oleadas coincide con el empalme de treinta compases a 95 ppm',()=>{
 const audio=fs.readFileSync('public/audio.js','utf8')
 const {duelStart,duelPeriod}=vm.runInNewContext(audio.slice(audio.indexOf('const duelPeriod ='),audio.indexOf('function joinDuel('))+';({duelStart,duelPeriod})')
 const {cues,cycleMs}=vm.runInNewContext(code.slice(code.indexOf('const firstWaveMs'),code.indexOf('const maxAdds'))+';({cues,cycleMs})')
 assert.ok(Math.abs(duelPeriod*1000-cycleMs)<1e-9)
 assert.ok(duelStart+duelPeriod < 77.653)
 assert.equal(cues.length,10)
 assert.deepEqual(Array.from(cues.slice(0,4)),[52800,62845,70423,72952])
 assert.ok(cues.at(-1)+9800<cues[0]+cycleMs)
})

test('élites en los dos flancos, con más vida y mordida pero la misma huella, velocidad y margen de entrada',()=>{
 const hp={bat:2600,slime:3100,mimic:4400}
 for(const manual of [true,false])for(const wide of [true,false]){
  const f=invasionFixture()
  f.api.start(0,manual?'berserker':'berserker-auto')
  Object.assign(f.dom.canvas,{width:wide?844:384,height:wide?390:767})
  f.advance(1300,0)
  for(const [time,total,elites] of [[52800,18,4],[62845,16,4],[70423,22,6],[72952,24,6]]){
   f.advance(time,0)
   const m=f.mobs(), b=f.state.berserker, axis=wide?'x':'y'
   assert.equal(m.length,total)
   assert.equal(b.events.at(-1).elites,elites)
   for (const sign of [-1,1])assert.equal(m.filter(e=>e.elite&&sign*(e[axis]-1)>0).length,elites/2)
   for(const e of m){
    assert.equal(e.size,.05*f.s.FOE_KINDS[e.kind].size)
    assert.equal(e.maxHp,Math.round(hp[e.kind]*(e.elite?3:1.15)))
    assert.equal(e.hp,e.maxHp)
    assert.equal(e.dmg,.95*(e.elite?2.25:1.10))
    assert.equal(e.biteAt,time+950)
    assert.equal(e.xp,0)
    assert.ok(e.speed<=({bat:.29,slime:.37,mimic:.235})[e.kind])
    e.dead=true
   }
  }
 }
})

test('brasas con una sola imagen por élite, ancladas al piso, quietas si se reduce el movimiento',()=>{
 const part=src.slice(src.indexOf('let ashAtlas'),src.indexOf('class Foe {'))
 const frames=[]
 let still=false,images=0
 const ctx={drawImage(...args){frames.push(args)}}
 const draw=vm.runInNewContext(part+';drawEliteAshes',{ctx,ringStill:()=>still,Image:class{
  constructor(){images++;Object.assign(this,{naturalWidth:1280,naturalHeight:672,complete:true})}
 }})
 for(let i=0;i<48;i++)draw(384,321,40,(i+.1)*240000/95/48,0)
 assert.equal(images,1)
 assert.equal(frames.length,48)
 assert.equal(new Set(frames.map(a=>a[1]+','+a[2])).size,48)
 for(const [,x,y,w,h,l,t,width,height] of frames){
   assert.ok(x>=0&&y>=0&&x+w<=1280&&y+h<=672)
   assert.equal(l+width/2,384)
   assert.equal(t+71*height/112,321)
 }
 still=true
 draw(384,321,40,0,2.8)
 draw(384,321,40,15000,2.8)
 assert.deepEqual(frames.at(-2),frames.at(-1))
})
