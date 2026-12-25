const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

function harness() {
    let now=0, id=0
    const events = new Map(), queue = new Map()
    const document = {
        hidden:false,
        addEventListener(type,fn) { events.set(type,fn) },
        removeEventListener(type,fn) { if(events.get(type)===fn) events.delete(type) },
    }
    const ctx = {
        document, performance:{ now:()=>now },
        requestAnimationFrame(fn) { queue.set(++id,fn); return id },
        cancelAnimationFrame(key) { queue.delete(key) },
    }
    vm.runInNewContext(fs.readFileSync('public/duel-report.js','utf8'),ctx)
    const step = ms => {
        now+=ms
        const fns=Array.from(queue.values())
        queue.clear()
        fns.forEach(fn=>fn(now))
    }
    const hidden = value => {document.hidden=value; events.get('visibilitychange')?.()}
    return {report:ctx.DuelReport,queue,events,step,hidden}
}

test('el informe distingue pausa del lobby, pestaña oculta y revancha', () => {
    const {report,queue,events,step,hidden}=harness()
    const sample=()=>report.analyze({samples:[],events:[]}).lobby
    report.startLobby()
    for(let n=0;n<175;n++) step(20)
    step(1000)
    hidden(true)
    step(8000)
    hidden(false)
    step(500)
    step(25)
    report.endLobby()
    const stats=sample()
    assert.equal(stats.peak,1000)
    assert.equal(stats.stutters,1)
    assert.equal(stats.peakAt,4500)
    assert.equal(stats.elapsed,4525)
    assert.equal(queue.size,0)
    assert.equal(events.size,0)
    report.startLobby()
    step(700)
    assert.deepEqual(sample(),stats)
    assert.equal(queue.size,0)
})

test('el muestreo del lobby se apaga a los diez segundos',()=>{
    const {report,queue,events,step}=harness()
    report.startLobby()
    for(let n=0;n<600;n++) step(20)
    assert.equal(report.analyze({samples:[],events:[]}).lobby.elapsed,10000)
    assert.equal(queue.size+events.size,0)
})

test('el informe separa el primer cuadro, los tirones de 0–5 y 5–15 s y el final',()=>{
    const {report,step}=harness()
    report.startLobby()
    step(63)
    report.endLobby()
    const frame=ms=>({ms,cpu:3,draw:2,update:1,cap:60,quality:0,wave:0,at:0,phase:1})
    const duel={titan:{abcModel:'b'},mode:'berserker-auto',events:[],firstCpu:9.4,peakJS:{ms:97,before:13,after:3},screenStats:{},
        samples:[frame(80),...Array(246).fill(frame(20)),frame(50),...Array(498).fill(frame(20)),frame(97),{...frame(900),phase:4}]}
    const result=report.analyze(duel)
    assert.equal(result.startup[0].peak,80)
    assert.equal(result.startup[1].peak,50)
    assert.equal(result.all.peak,97)
    assert.equal(result.all.stutters,3)
    const text=report.details({duel,canvas:{width:354,height:607},version:'0.40.8'},result,report.language()).text
    for(const part of ['Lobby · 0.06 s · Pico 63 ms','JS · #1 · 9.4 ms','0–5 s','5–15 s','354×607','Pico · JS [n−1] 13 ms · JS [n] 3 ms']) assert.ok(text.includes(part),text)
})

test('Alpha conserva las cifras globales, muestra los efectos por nivel y detecta el primer cambio sin usar el reloj musical',()=>{
    const {report}=harness()
    const frame=(ms,quality,cpu=1)=>({ms,cpu,draw:1,update:0,cap:quality===3?30:60,quality,wave:0,at:0,phase:0})
    const duel={titan:{abcModel:'b'},mode:'berserker-auto',events:[],firstCpu:10,firstQuality:0,
        firstDraw:{arena:2.04,foes:1.32,hero:3.5,other:1.21},screenStats:{},
        samples:[frame(200,0),frame(0,1),frame(100,1,13.25),frame(200,2),frame(100,3),frame(300,0),frame(100,1,89),
                 {...frame(20,0,99),phase:4}]}
    const r=report.analyze(duel)
    assert.equal(r.quality.times.join(','),'500,200,300')
    assert.equal(r.quality.initial,0)
    assert.equal(r.quality.final,1)
    assert.equal(r.quality.change.to,1)
    assert.equal(r.quality.change.at,300)
    assert.equal(r.all.low,500)
    assert.equal(r.all.cap30,100)
    assert.equal(r.jsPeak,13.25)
    const text=report.details({duel,canvas:{width:354,height:607},version:'0.40.8'},r,report.language()).text
    for (const part of ['0.40.8 Alpha','Dibujo #1 · Arena 2 ms · Enemigos 1.3 ms · Paladín 3.5 ms · Resto 1.2 ms',
            '0–1 s · Pico JS 13.3 ms','Calidad · normal 0.50 s · reducida 0.20 s · mínima 0.30 s',
            'Inicio normal · Final reducida · Primer cambio → reducida @ 0.30 s']) assert.ok(text.includes(part),text)
})

test('una revancha conserva la calidad inicial, separa el límite de 30 FPS y contempla el primer cuadro en el máximo',()=>{
    const {report}=harness()
    const sample={ms:33,cpu:5,draw:4,update:1,cap:30,quality:3,wave:0,at:1234,phase:1}
    const duel={titan:{abcModel:'c'},mode:'berserker',events:[],firstCpu:86.2,screenStats:{},firstDraw:{arena:2},
        samples:[sample,{...sample,quality:2,cap:60}]}
    const r=report.analyze(duel)
    assert.equal(r.jsPeak,86.2)
    assert.equal(r.quality.change,null)
    assert.equal(r.quality.times[2],66)
    const text=report.details({duel,canvas:{width:354,height:607},version:'0.40.8'},r,report.language()).text
    assert.match(text,/Inicio mínima · Final mínima · sin cambios/)
    assert.doesNotMatch(text,/Dibujo #1|undefined|NaN/)
})

test('El informe separa frecuencia lógica, pasos de combate y cuadros visibles',()=>{
    const {report}=harness()
    const duel={mode:'berserker',titan:{abcModel:'c'},events:[],screenStats:{},samples:[],
        tickRate:60,ticks:590,maxBatch:6,at:500,ending:{ticks:450,at:8000,won:true}}
    const data={duel,canvas:{width:354,height:574},version:'0.40.8'}
    const {text}=report.details(data,report.analyze(duel),report.language())
    assert.match(text,/Lógica · 60 Hz · 450 pasos · Pico 6 por cuadro · Victoria @ 7.50 s/)
})
