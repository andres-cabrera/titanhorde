'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const game=fs.readFileSync('public/titan-horde.js','utf8')
const cut=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)))
test('Nivel · tres botones persistentes, contenido y modo cambian sin rehacer DOM ni listeners',()=>{
    let created=0, clicks=[],frames=[]
    const node=()=>({children:[],dataset:{},classList:{toggle(){}},appendChild(n){this.children.push(n)},setAttribute(){},addEventListener(k,fn){this[k]=fn},replaceChildren(...n){this.children=n},focus(){}})
    const dom={gearCards:node(),gearPick:node()}
    const state={choice:null}
    let auto=false
    const env={dom,state,GEAR_CHOICES:3,document:{createElement(){created++;return node()}},requestAnimationFrame(fn){frames.push(fn)},
        demoAuto:()=>auto,afkOn:()=>auto,pickGear:i=>clicks.push(i)}
    const api=vm.runInNewContext(cut('function gearCardShells()','function openGodPick()')+';({gearCardShells,presentGearCards})',env)
    const shells=api.gearCardShells()
    assert.equal(created,15)
    const a=[{}, {}, {}];state.choice=a
    const item={id:'weapon',name:'Espada',note:'Daño'}
    api.presentGearCards(a,[item,item,item],false)
    assert.equal(shells[0].children[2].textContent,'Espada')
    shells[1].click();assert.deepEqual(clicks,[1])
    const b=[{}, {}, {}];b.god=true;state.choice=b;auto=true
    api.presentGearCards(b,[{id:'roll',name:'Rodada',note:'Nivel Dios II'},item,item],true)
    assert.equal(created,15)
    assert.equal(shells[0],dom.gearCards.children[0])
    assert.equal(shells[0].dataset.art,'roll')
    assert.equal(shells[0].className,'gear-card gear-card--god')
    shells[0].click();assert.deepEqual(clicks,[1])
})
test('Nivel Dios · solo una recomposición congelada, el pulso se actualiza por capa también en Nivel Dios',()=>{
    const paused=cut('function gameStep(ts)','    const now = ts - state.pausedMs')
    let draws=0,pulses=0
    const state={choice:[{}],lastFrame:0,pausedMs:0};state.choice.god=true
    const env={state,globalThis:{},document:{hidden:false},lowHpRules(){pulses++},afkOn:()=>false,demoAuto:()=>false,
        introHold:()=>false,draw(){draws++;state.choice.drawn=true},requestAnimationFrame(){},gameLoop(){},performance:{now:()=>0}}
    const fn=vm.runInNewContext(paused+'};gameStep',env)
    fn(16);fn(32);fn(48)
    assert.equal(draws,1);assert.equal(pulses,3)
    state.pendingCanvasResize=true;fn(64);assert.equal(draws,2)
    assert.match(game,/if \(state.choice\) updateGearPulse\(lo\)/)
    assert.match(game,/if \(state.choice\) state.choice.drawn = true/)
})
