'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const source=fs.readFileSync('public/duel-report.js','utf8')

function load(lang='es',env={}) {
    const ctx={TH_APK:true,I18n:{lang},...env}
    vm.runInNewContext(source,ctx)
    return ctx.DuelReport
}

function fixture() {
    let at=0
    const frame=(alive,phase,ms,titans=0)=>({
        alive,phase,ms,titans,at:at+=ms,quality:phase>=2?1:0,
        wave:phase>=2?1:0,cap:60,update:1,draw:5,cpu:7
    })
    return {version:'0.40.8',canvas:{width:354,height:607},duel:{
        mode:'demo',art:'cover',firstCpu:18,firstQuality:0,kills:184,
        peakAlive:135,peakTitans:3,screenStats:{},
        samples:[frame(0,0,20),frame(29,0,20),frame(30,1,40),frame(59,1,40),
            frame(60,2,50,1),frame(89,2,50,2),frame(90,2,50,2),frame(114,3,30)],
        events:[{type:'invasion',number:1,time:120},{type:'pause'}]
    }}
}

test('ABYSS agrupa por vivos independientemente de la fase, sin perder picos entre muestras',()=>{
    const api=load(), {duel}=fixture()
    const r=api.analyze(duel)
    assert.equal(r.all.n,8)
    assert.equal(r.all.elapsed,300)
    assert.equal(r.all.stutters,3)
    assert.equal(r.all.p95,50)
    assert.equal(r.all.low,180)
    assert.equal(r.groups.map(s=>s.n).join(','),'2,2,2,2')
    assert.equal(r.groups.map(s=>s.fps).join(','),'50,25,20,25')
    assert.equal(r.phases.map(s=>s.n).join(','),'2,2,3,1')
    assert.equal(r.groups[3].draw,5)
    assert.equal(r.groups[3].update,1)
    assert.equal(r.peakAlive,135)
    assert.equal(r.peakTitans,3)
    assert.equal(r.events.length,1)
    assert.equal(r.events[0].time,120)
})

for(const lang of ['es','en','pt','fr','ja']) test('DEMO automática sin datos de BOSSFIGHT · '+lang,()=>{
    const api=load(lang), data=fixture(), t=api.language()
    const render=()=>api.details(data,api.analyze(data.duel),t).text
    const text=render()
    for(const key of ['0.40.8 Alpha','APK','DEMO · ABYSS','354×607',t.auto,t.cover,t.quality,t.draw,t.logic,t.stutter,
        t.horde,t.warning,t.invasion+' #1 @ 0.12 s',t.pressure,t.alive+' 135',t.titans+' 3',t.kills+' 184',
        '0–29','30–59','60–89','90+','26.7 FPS','P95 50 ms','≥50 ms ×3']) assert.ok(text.includes(key),key)
    for(const key of [t.noWaves,t.before,t.after,'Fauces','BOSSFIGHT','undefined','NaN','Infinity'])
        assert.ok(!text.includes(key),key)
    data.duel.art='retro'
    data.duel.truncated=true
    data.duel.samples.length=1
    data.duel.events=[]
    const early=render()
    for(const key of [t.retro,t.partial,t.invasions+' · 0',t.alive+' 90+ · —']) assert.ok(early.includes(key),key)
    data.duel.samples=[]
    assert.ok(render().includes(t.empty))
})

test('panel, copia APK sin permiso y regreso a BOSSFIGHT manual sin arrastrar datos',async()=>{
    function node() {
        return {children:[],append(child){this.children.push(child)},replaceChildren(){this.children=[]},
            addEventListener(event,fn){this[event]=fn},setAttribute(){},focus(){},select(){},
            showModal(){this.open=true}}
    }
    const read=el=>[el.textContent,...el.children.map(read)].join(' ')
    const els={}, get=id=>els[id]??=node(), title=node(), button=node()
    const document={createElement:node,getElementById:get,querySelectorAll:()=>[button],
        querySelector:s=>s==='#duel-report header small'?title:null}
    const navigator={}
    const api=load('es',{document,window:node(),navigator}), data=fixture()
    api.bind(()=>data)
    button.click()
    assert.equal(title.textContent,'DEMO · ABYSS · v0.40.8 Alpha')
    const body=read(get('report-content'))
    for(const key of ['Automático','Horda normal','Invasión','Presión posterior','90+','135','184','26.7'])
        assert.ok(body.includes(key),key)
    assert.doesNotMatch(body,/oleadas|Fauces|undefined/i)
    await get('report-copy').click()
    assert.equal(get('report-fallback').hidden,false)
    assert.match(get('report-fallback').value,/Enemigos vivos 90\+ · 25 FPS/)
    get('duel-report').open=false
    get('duel-report').close()
    data.duel={mode:'berserker',samples:data.duel.samples.slice(0,2),events:[],screenStats:{},titan:{abcModel:'b'}}
    let pasted
    navigator.clipboard={writeText:value=>{pasted=value}}
    button.click()
    await get('report-copy').click()
    assert.equal(title.textContent,'BOSSFIGHT · v0.40.8 Alpha')
    assert.equal(get('report-fallback').hidden,true)
    assert.equal(get('report-fallback').value,'')
    assert.match(pasted,/Manual · Fauces/)
    assert.doesNotMatch(read(get('report-content'))+pasted,/ABYSS|Enemigos vivos|Invasión/)
})

test('ABYSS distingue enemigos activos de cuerpos enviados al dibujo, por fase y densidad',()=>{
    for(const lang of ['es','en','pt','fr','ja']) {
        const api=load(lang), data=fixture(), t=api.language()
        data.duel.peakPainted=74
        data.duel.samples.forEach((s,i)=>s.painted=[0,7,29,51,49,74,66,70][i])
        const analysis=api.analyze(data.duel)
        assert.equal(analysis.groups[3].painted,68)
        assert.equal(analysis.phases[2].painted,63)
        const {text}=api.details(data,analysis,t)
        assert.ok(t.painted && text.includes(t.painted+' · '+t.peak+' 74'))
        assert.ok(text.includes(t.painted+' Ø 68'))
        assert.doesNotMatch(text,/NaN|undefined|Infinity/)
    }
})

test('ABYSS manual está identificado al copiar el diagnóstico en cinco idiomas',()=>{
    for(const lang of ['es','en','pt','fr','ja']){
        const api=load(lang),data=fixture(),t=api.language()
        data.duel.manual=true
        const {head}=api.details(data,api.analyze(data.duel),t)
        assert.equal(head,['APK',t.manual,'DEMO · ABYSS',t.cover,'354×607'].join(' · '))
    }
})

test('ABYSS · el informe copiado identifica el momento, estado y reloj de cada incidencia sonora',()=>{
    const api=load(), data=fixture()
    data.duel.audio={wanted:'dark',audible:'boss',context:'running',dropped:0,
        events:[{at:150.01,event:'request',track:'dark',position:45.72,detail:'after-invasion'},
            {at:151.21,event:'clock-stall',track:'dark',position:45.72,detail:'ready=1 paused=false'}]}
    const {text}=api.details(data,api.analyze(data.duel),api.language())
    assert.match(text,/Audio · boss → dark · running/)
    assert.match(text,/Audio @ 150\.01 s · request · dark 45\.72 s · after-invasion/)
    assert.match(text,/Audio @ 151\.21 s · clock-stall · dark 45\.72 s · ready=1 paused=false/)
})
