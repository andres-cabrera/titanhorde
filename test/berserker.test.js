const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm')
const src=fs.readFileSync('public/titan-horde.js','utf8')
const code=src.slice(src.indexOf('function duelText('),src.indexOf('const TIPS = ['))+src.slice(src.indexOf('const Berserker ='),src.indexOf('// arranca cuando la persona aprieta'))
function fixture(){
 const els=new Map,el=id=>{if(!els.has(id))els.set(id,{});return els.get(id)}
 const state={world:900,player:{x:1,y:1,size:.05,scale:1},demo:{},enemies:[{foe:true}],food:[{}],gems:[{}],magnets:[{}],shadowPreview:{},projectiles:[{}]}
 const sound={music:{position:0,play(n){this.track=n},restartDuel(){this.position=0}},titan(){},fanfare(){}},attacks=[]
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
test('el menú ofrece primero el duelo manual y no incluye controles de cámara',()=>{
 const html=fs.readFileSync('public/index.html','utf8')
 const lobby=fs.readFileSync('public/lobby.js','utf8')
 const audio=fs.readFileSync('public/audio.js','utf8')
 assert.doesNotMatch(html+lobby+code+audio,/wave-rehearsal|00:48|seekDuel|rehearsal/i)
 const card=html.slice(html.indexOf('<div class="bers-config">'),html.indexOf('<div class="modes">',html.indexOf('<div class="bers-config">')))
 assert.doesNotMatch(card,/<select|<input/)
 assert.doesNotMatch(html+src,/bers-camera|bers-zoom/)
 assert.deepEqual([...card.matchAll(/data-mode="([^"]+)"/g)].map(m=>m[1]),['berserker','berserker-auto'])
 assert.match(card,/btn-primary bers-play" data-mode="berserker"[^]*Jugar duelo/)
 assert.match(card,/bers-watch" data-mode="berserker-auto"[^]*Ver duelo/)
})
test('tres fases dependen de vida, progresión y avisos mínimos',()=>{const {api,state}=fixture();api.step(1400,.05);const t=state.enemies[0];assert.equal(api.pace(),1);t.hp=650;api.step(1500,.05);assert.equal(state.berserker.phase,2);assert.equal(t.speed,1.38);t.hp=300;api.step(1600,.05);assert.equal(state.berserker.phase,3);assert.equal(api.pace(),.31);assert.equal(api.wind(),.71);t.hp=900;api.step(1700,.05);assert.equal(state.berserker.phase,3)})
test('el acercamiento después de una victoria recupera el encuadre original',()=>{
 const {api,state,sound,dom}=fixture()
 for(let t=1300;t<=4300;t+=50) api.step(t,.05)
 assert.equal(state.berserker.zoom,.6)
 api.finish(4500,true)
 api.step(5500,.05)
 assert.ok(state.berserker.zoom>.6 && state.berserker.zoom<1)
 api.step(6800,.05)
 assert.equal(sound.music.track,'dark')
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
 assert.equal(api.pattern(null,.52),null)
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
 const s={state,FOE:{demoMercyMs:500},BOSS:{rage:{hit:1.15}},DEMO:{hurt:{titan:1.6}},gearBonus:()=>.4,invRed:()=>.11,landHit(){},Combat:{canBeHit:(p,now)=>!p.dead&&now>=p.shieldUntil}}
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
 const html=fs.readFileSync('public/index.html','utf8')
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

test('mientras dure el mantenimiento solo se puede iniciar Jugar duelo o Ver duelo',()=>{
 const game=src.slice(src.indexOf('function startGame('))
 const prefix=game.slice(0,game.indexOf('const demo ='))
 const canPlay=vm.runInNewContext('('+prefix+'return true })',{CreatureArt:{}})
 for(const mode of ['single','demo','demoplay','afk','full','ngplus',undefined])assert.equal(canPlay(mode),undefined)
 for(const mode of ['berserker','berserker-auto'])assert.equal(canPlay(mode),true)
})

function invasionFixture(){
 const f=fixture()
 f.state.waves={n:0}
 Object.assign(f.s,{FOE_KINDS:{bat:{size:.9}},PLAIN:'PLAIN',DEMO:{foeLevel:3},Foe:class {constructor(id,l,e,spot,kind){Object.assign(this,spot,{kind,id,size:.045,foe:true})}}})
 f.advance=(elapsed,pos)=>{f.sound.music.position=pos;f.api.step(elapsed,.016)}
 f.bats=()=>f.state.enemies.filter(e=>e.duelMinion && !e.dead)
 return f
}
test('la música define la entrada incluso cuando tarda, con aviso previo y sin duplicación',()=>{
 const {state,advance,bats}=invasionFixture()
 advance(1300,1.1)
 advance(50600,50.30)
 assert.equal(state.berserker.waves.announced,true)
 advance(53100,52.799)
 assert.equal(bats().length,0)
 advance(53117,52.8)
 assert.equal(bats().length,8)
 assert.equal(state.berserker.events.at(-1).source,'music')
 advance(53133,52.8)
 assert.equal(bats().length,8)
 assert.ok(bats().every(e=>e.kind==='bat' && e.xp===0 && e.biteAt>53133))
 advance(63300,63)
 assert.equal(bats().length,16)
 advance(73600,73.3)
 assert.equal(bats().length,16)
 assert.equal(state.berserker.waves.number,3)
})
test('sin audio la horda usa tiempo activo, conserva dos salidas y escala de 8 a 10 y 12',()=>{
 for(const [width,height] of [[1366,768],[390,844]]) {
  const {state,dom,advance,bats}=invasionFixture()
  Object.assign(dom.canvas,{width,height})
  for(let t=1300;t<4300;t+=50)advance(t,0)
  advance(52799,0)
  assert.equal(bats().length,0)
  for(const [time,count] of [[52800,8],[62906,10],[73011,12],[83116,12]]){
   advance(time,0)
   assert.equal(bats().length,count)
   assert.equal(state.berserker.events.at(-1).source,'game')
   const axis=width>height?'x':'y'
   assert.equal(bats().filter(e=>e[axis]>state.player[axis]).length,count/2)
   for(const e of bats())e.dead=true
  }
 }
})
test('el reloj congelado retoma desde la última posición de reproducción sin adelantar ataques',()=>{
 const {state,advance,bats}=invasionFixture()
 advance(1300,1)
 advance(49000,48)
 advance(51500,48)
 assert.equal(state.berserker.waves.time,50500)
 advance(53799,48)
 assert.equal(bats().length,0)
 advance(53800,48)
 assert.equal(bats().length,8)
})
test('duelo y revancha arrancan en cero y con vida completa tras ganar o perder, incluso sin audio',()=>{
 for (const mode of ['berserker','berserker-auto']) {
  const {state,api,sound,s,bats}=invasionFixture()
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
   assert.equal(bats().length,0)
   advance(52800,0)
   assert.equal(bats().length,8)
   api.finish(start+53000,win)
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
 const {state,advance,bats}=invasionFixture()
 advance(1300,89)
 advance(5000,92)
 advance(52799,NaN)
 assert.equal(bats().length,0)
 advance(52800,0)
 assert.equal(bats().length,8)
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
 const track=tracks.find(t=>t.src.endsWith('/just-a-little-longer.mp3'))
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
