const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const source=f=>fs.readFileSync('public/'+f+'.js','utf8')
const game=source('titan-horde')
const cut=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)))
test('Menú y visor dejan disponible solo a La Última Campana. Fauces queda segundo y deshabilitado', async()=>{
    const html=fs.readFileSync('public/play/index.html','utf8')
    const art=require('../public/abc-art.js')
    const inputs=html.match(/<input type="radio" name="abc-model"[^>]*>/g)
    assert.equal(inputs.length,2)
    assert.match(inputs[0],/value="c" checked/)
    assert.match(inputs[1],/value="b" disabled/)
    assert.match(html,/Fauces<\/strong><small id="abc-unavailable">No disponible/)
    assert.equal(art.current(),'c')
    assert.deepEqual(Object.keys(art.names),['c'])
    assert.equal(await art.choose('b'),false)
    assert.equal(art.current(),'c')
})
function setup(){
    const joy={mapping:'standard',connected:true,id:'Xbox One',buttons:[],axes:[0,0]}
    const p={face:0,level:1,dead:false}
    const state={player:p,pressed:new Set()}
    const events=[],listeners={}
    const win={addEventListener(k,cb){listeners[k]=cb}}
    const document={hasFocus:()=>true,hidden:false,addEventListener(){},body:{classList:{toggle(){}}}}
    const s={p,state,document,window:win,navigator:{getGamepads:()=>[joy]},afkOn:()=>!!state.afk,
        now:1000,SPEED:1,gearBonus:()=>0,flightSpeedK:()=>1,hexSpeed:()=>1,hexed:()=>false,
        inArena:()=>true,introHold:()=>false,rollCooldown:()=>2000,clock:()=>s.now,
        hasDash:()=>true,lightningDash:(actor,angle,ts)=>{events.push(['slide',angle,ts]);return true},
        Combat:{canUltimate:()=>true},castUltimate:(actor,ts)=>events.push(['skill',ts]),queueMicrotask:f=>f()}
    const input=cut('        const duel = state.berserker\n        const pad =','    if (p.dead && p.dash)')
    vm.runInNewContext(source('mando')+'\n;'+source('controles-pc')+'\n;'+cut('function roll(now = clock())','// Botón 🌀:')+
        cut('function useUltimate()','// ================= 3. MAPA')+'\nfunction tick(){'+input,s)
    return {p,state,joy,events,s,doc:document,listeners,tick:()=>s.tick()}
}
test('Combate · la misma lectura de dirección y A apunta el rayo, X usa la acción de clase y se respeta la recarga',()=>{
    const {s,joy,p,events,tick,state}=setup()
    joy.axes=[0,-.59]
    tick()
    assert.ok(Math.abs(p.vy+.5)<1e-10)
    joy.buttons[0]=joy.buttons[12]=joy.buttons[14]=1
    tick()
    assert.deepEqual(events,[['slide',-Math.PI*.75,1000]])
    assert.ok(Math.abs(Math.hypot(p.vx,p.vy)-1)<1e-10)
    joy.buttons[2]=1
    tick();tick()
    assert.deepEqual(events[1],['skill',1000])
    joy.buttons[0]=0;tick();joy.buttons[0]=1;s.now=1100;tick()
    assert.equal(events.length,2)
    s.now=3500;tick()
    assert.equal(events.length,2)
    joy.buttons=[];tick()
    joy.buttons[0]=1;tick()
    assert.equal(events.length,3)
    state.pressed.add('right');tick()
    assert.deepEqual([p.vx,p.vy],[1,0])
    state.pressed.clear()
    joy.connected=false;tick()
    assert.deepEqual([p.vx,p.vy],[0,0])
})
test('Combate · pausa, pérdida de foco, demo automática y fin del duelo no generan ataques retenidos',()=>{
    const {s,state,joy,doc,p,events,tick,listeners}=setup()
    joy.axes=[1,0]
    state.demo={manual:false};joy.buttons[2]=1
    tick()
    assert.equal(p.vx,0)
    state.demo.manual=true;tick()
    assert.equal(p.vx,1)
    joy.buttons=[];tick()
    listeners.blur()
    doc.hasFocus=()=>false
    joy.buttons[0]=1;tick()
    assert.equal(p.vx,0)
    doc.hasFocus=()=>true;tick()
    joy.buttons=[];tick()
    state.berserker={ending:{}}
    joy.buttons[0]=joy.buttons[2]=1;tick()
    assert.equal(p.vy,0)
    assert.equal(p.vx,0)
    assert.equal(events.length,0)
    state.berserker=null
    joy.buttons=[];tick()
    joy.buttons[2]=1
    s.ControlesPC.pause(state)
    tick()
    assert.equal(events.length,0)
})
test('Mejoras · cruceta cambia el foco y A confirma una sola vez sin activar el rayo',()=>{
    const {s,doc,state,joy,events,tick}=setup()
    let picks=[]
    const cards=[0,1,2].map(i=>({isConnected:true,classList:{add(){},remove(){}},focus(){doc.activeElement=this},
        scrollIntoView(){},getClientRects:()=>[{}],click(){picks.push(i)}}))
    doc.querySelectorAll=()=>cards
    state.choice=[1,2,3]
    const step=()=>s.ControlesPC.pause(state)
    joy.buttons[15]=1;step()
    assert.equal(doc.activeElement,cards[0])
    joy.buttons[15]=0;step()
    joy.buttons[15]=1;step();step()
    assert.equal(doc.activeElement,cards[1])
    joy.buttons[0]=1;step();step()
    state.choice=null;tick()
    assert.deepEqual(picks,[1])
    assert.equal(events.length,0)
})

test('Duelo · recuperar cuadros conserva el rumbo sin adelantar ni repetir A y X',()=>{
    const {p,state,joy,events,tick,s}=setup()
    state.berserker={catchingUp:false}
    state.demo={manual:true}
    joy.axes=[0,-1]
    tick()
    joy.axes=[1,0]
    joy.buttons[0]=joy.buttons[2]=1
    state.berserker.catchingUp=true
    for(let i=0;i<5;i++)tick()
    assert.equal(p.vy,-1)
    assert.equal(events.length,0)
    state.berserker.catchingUp=false
    s.now=1100
    tick()
    assert.equal(p.vx,1)
    assert.deepEqual(events,[['slide',0,1100],['skill',1100]])
    state.berserker.catchingUp=true
    s.now=4000
    tick()
    assert.equal(events.length,2)
})
