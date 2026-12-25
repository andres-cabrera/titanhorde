'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const game = fs.readFileSync('public/titan-horde.js','utf8')
const part = (start,end) => {
    const i=game.indexOf(start), j=game.indexOf(end,i)
    assert.ok(i>=0 && j>i,start)
    return game.slice(i,j)
}

// Ejercitar el bucle de la página. Un observador registra cada paso en vez de
// lanzar un combate aleatorio, para comprobar los límites exactos entre cuadros.
function fixture() {
    const at = 17032.75
    const b = {at,simNow:at,ticks:0,maxBatch:0,inputs:[]}
    const state = {berserker:b,pausedMs:0,lastFrame:at,player:{},pressed:new Set()}
    let time=at, position=0, reads=0, draws=0, frames=0
    const ticks=[]
    const env = {
        state, performance:{now:()=>time}, sound:{music:{get position(){reads++;return position}}},
        quality:{skip:()=>false,frame(){}}, document:{hidden:false},
        PERF:{on:false}, BENCH:{on:false}, introHold:()=>false, requestAnimationFrame:()=>1,
        Berserker:{frame(){frames++}}, draw(){draws++},
        updateMapStatus(){},updateUltimateButton(){},updateXpBar(){},updateRollButton(){},
        touchStick:{release(){}},advanceWorld(now,dt) {
            assert.equal(api.clock(),now)
            ticks.push({now:now-at,dt,music:Math.round(b.stepMusic*1000)})
        }
    }
    const api = vm.runInNewContext([
        part('const DUEL_HZ =','\n'),part('const clock = () => state.berserker','\n'),
        part('function gameLoop(ts)', 'function advanceWorld('),
        part('function clearInput()', '// ?perf=1'), '({gameLoop,clock,controlAt,clearInput})'
    ].join('\n'),env)
    function frame(ms,mp=ms/1000) {
        position=mp
        time=at+ms
        api.gameLoop(time)
    }
    return {b,state,ticks,api,frame,env,counts:()=>({reads,draws,frames})}
}

test('El duelo recorre los mismos pasos a 120, 60, 30 y 2 FPS, aun con tirones en la entrada y en la horda',()=>{
    const run = (hz,stalls=false) => {
        const f=fixture()
        let painted=0
        for(let i=1; i<=hz*75; i++) {
            const ms=i*1000/hz
            if (stalls && ((ms>1900 && ms<2000) || (ms>52500 && ms<53000))) continue
            f.frame(ms)
            painted++
        }
        assert.equal(f.ticks.length,4500)
        assert.equal(f.counts().frames,painted)
        assert.equal(f.counts().draws,painted)
        assert.equal(f.counts().reads,Math.min(4500,painted))
        assert.equal(f.ticks[77].now,1300)
        assert.equal(f.ticks.find(t=>t.music>=52800).now,52800)
        return f.ticks
    }
    const reference=run(60)
    for(const hz of [30,2,120]) assert.deepEqual(run(hz),reference)
    assert.deepEqual(run(60,true),reference)
})

test('Un bloqueo largo conserva el tiempo pendiente sin ejecutar un lote ilimitado',()=>{
    const f=fixture()
    f.frame(3000)
    assert.equal(f.b.ticks,72)
    assert.equal(f.b.simNow-f.b.at,1200)
    f.frame(3050)
    f.frame(3100)
    assert.equal(f.b.ticks,186)
    assert.equal(f.b.maxBatch,72)
    assert.equal(f.b.simNow-f.b.at,3100)
})

test('El audio ausente o detenido no se adelanta en pasos recuperados',()=>{
    const f=fixture()
    f.frame(500,0)
    f.frame(1000,.3)
    f.frame(1500,.3)
    assert.ok(f.ticks.slice(0,30).every(t=>t.music===0))
    assert.equal(f.ticks[59].music,300)
    assert.ok(f.ticks.slice(60).every(t=>t.music===300))
})

test('Un toque entre cuadros no se aplica antes de su instante ni se repite después de pausar',()=>{
    const {api,b,state,frame,env}=fixture()
    const actions=[]
    const tap=ms=>api.controlAt({timeStamp:b.at+ms},()=>actions.push(b.ticks))
    env.performance.now=()=>b.at+500
    tap(101)
    tap(370)
    frame(500)
    assert.deepEqual(actions,[7,23])
    tap(500)
    api.clearInput()
    state.options=true
    frame(30500)
    state.options=false
    frame(31000,1)
    assert.equal(b.ticks,60)
    assert.deepEqual(actions,[7,23])
})

test('Una muerte dentro de un cuadro largo cierra el combate exactamente una vez',()=>{
    const {env,frame,b}=fixture()
    env.advanceWorld=now=>{ if (b.ticks===11) b.ending={at:now} }
    frame(500)
    assert.equal(b.ticks,11)
    assert.equal(b.ending.at,b.at+11*1000/60)
    assert.equal(b.maxBatch,11)
})

test('Los destellos y la variación de efectos no consumen azar del combate',()=>{
    assert.doesNotMatch(part('function drawOneStab(', 'function drawSlashSpikes('),/Math\.random\(/)
    assert.doesNotMatch(fs.readFileSync('public/audio.js','utf8'),/Math\.random\(/)
})
