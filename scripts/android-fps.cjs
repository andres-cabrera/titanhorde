'use strict'
// Emula la entrada, la pantalla y la carga de CPU. No pretende medir una GPU de Android.
const { run, open, output } = require('./android-lab.cjs')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const path = require('node:path')
const repetitions = Number(process.env.REPS || 3), frames = Number(process.env.FRAMES || 120)
const rows = [
    ['pradera', 360,800, 2,4, 32,0],
    ['pradera', 800,360, 2,4, 87,0],
    ['retro',   800,360, 2,4,110,0],
    ['portada', 800,360, 2,4,110,0],
    ['portada', 412,915, 3,1,110,0],
    ['invasion',915,412, 2,4,110,0],
    ['invasion',915,412, 2,4,110,2],
    ['estres',  640,360, 2,6,180,2]
]
async function sample({scene, count, level, seed, frames, live}) {
    const rawTime = performance.now.bind(performance)
    const random = Math.random
    const next = () => new Promise(resolve => requestAnimationFrame(resolve))
    const d = [], cpu = [], ratios = [], levels = [0,0,0,0]
    let t = 100000 + seed * 10000
    const fixedTime = () => t
    const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    const begin = () => { Math.random = rng; if (!live) performance.now = fixedTime }
    const end = () => { Math.random = random; performance.now = rawTime }
    // Una estela más corta al alejar la cámara puede necesitar menos chispas.
    // Separar el generador visual evita cambiar la siguiente tirada de combate al medir.
    const paint = window.draw
    let fx = seed + 360
    if (!live) window.draw = function () {
        const sim = seed
        seed = fx
        try { return paint() } finally { fx = seed; seed = sim }
    }
    const step = 1000/60
    const warm = 36
    try {
        begin()
        state.chitterAt = 0
        state.pausedMs = 0
        state.floaters = []
        state.bursts = []
        state.stabs = []
        state.slash = null
        state.hitstopUntil = 0
        quality.benchLevel(level)
        startGame(scene === 'pradera' ? 'single' : 'demo', null, scene==='retro' ? 'retro':'cover')
        cancelAnimationFrame(state.rafId)
        state.mapIntro = null
        const p = state.player
        if (!live) quality.grace(t+60000)
        for (let i=0; i<count; i++) {
            const a=rng()*Math.PI*2, r=.08+rng()*.365
            const spot={x:p.x+Math.cos(a)*r, y:p.y+Math.sin(a)*r}
            const kind = i%19===2 ? 'mimic' : i%9===1 ? 'bat' : i%11===3 ? 'slime' : i%17===6 ? 'elite' : null
            const foe = new Foe(1000+i, 20, i%4===0 ? 'FIRE':PLAIN, spot, kind)
            if (scene==='estres') foe.hp=foe.maxHp*=30
            state.enemies.push(foe)
        }
        if(scene==='invasion'){
            const inv=state.invasion
            inv.nextAt=clock()
            invasionRules(clock())
            for(let i=0;i<DEMO.invasion.count;i++){inv.spawnAt=clock();invasionRules(clock())}
            state.bossIntroAt = null
        }
        state.lastFrame = live ? rawTime() : t
        end()
        let prior = null
        for(let i=0; i<warm+frames;) {
            const ts=await next()
            if(live && quality.skip(ts))continue
            t+=step
            begin()
            const a=rawTime()
            gameStep(live ? ts : t)
            const dt=rawTime()-a
            cancelAnimationFrame(state.rafId)
            end()
            if(i>=warm){
                d.push(ts-prior)
                cpu.push(dt)
                ratios.push(state.enemies.length)
                levels[quality.level]++
            }
            prior=ts
            i++
        }
        const mean = a => a.reduce((s,x)=>s+x,0)/a.length
        const percentile = (a,p) => [...a].sort((a,b)=>a-b)[Math.ceil(p*a.length)-1]
        const f=x=>+x.toFixed(3)
        return {
            fps:f(1000/mean(d)), p95:f(percentile(d,.95)), slow:d.filter(x=>x>25).length,
            ms:f(mean(cpu)), median:f(percentile(cpu,.5)), js95:f(percentile(cpu,.95)),
            units:f(mean(ratios)), kills:state.kills, levels, zoom:state.world, renderedWorld:typeof invasionView==="function"?invasionView(state.world,dom.canvas.width,dom.canvas.height,clock(),state.invasion):state.world, spawn:spawnK(),
            canvas:[dom.canvas.width,dom.canvas.height], paused:!!(state.over||state.choice||state.options),
            hp:p.hp, titans:state.invasion?.titans.length || 0, seed:live?undefined:seed,
            d, cpu
        }
    } finally { end(); window.draw = paint }
}
run(async (browser,urls)=>{
    const results=[]
    const live = !!process.env.LIVE
    const out = path.join(output, live?'live.json':'fps.json')
    const pages={}
    for (const [version,url] of Object.entries(urls)) {
        const p=await open(browser,url,[800,360],'portada')
        await p.evaluate(async()=>{await CreatureArt.prepare();sound?.setMuted(true)})
        const session = await p.context().newCDPSession(p)
        pages[version]={p,session}
    }
    for(let rep=0;rep<repetitions;rep++)for (const [id,[scene,width,height,dpr,rate,count,level]] of rows.entries()) {
        if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(id))) continue
        const versions = Object.keys(pages)
        if ((id+rep)%2) versions.reverse()
        for (const version of versions) {
            const {p,session} = pages[version]
            await p.bringToFront()
            await session.send('Emulation.setDeviceMetricsOverride',{mobile:true,width,height,screenWidth:width,screenHeight:height,deviceScaleFactor:dpr})
            await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
            await session.send('Emulation.setCPUThrottlingRate',{rate})
            const data=await p.evaluate(sample,{scene,count,level,seed:100+id+rep*10,frames,live})
            await session.send('Emulation.setCPUThrottlingRate',{rate:1})
            const row={version,rep,id,scene,width,height,dpr,rate,count,level,frames,live,...data}
            results.push(row)
            fs.writeFileSync(out,JSON.stringify({chromium:browser.version(),results}))
            console.log([rep,id,version,scene,data.fps,data.ms,data.js95,data.slow,data.units,data.levels.join('/'),data.kills,data.paused,data.titans].join(' '))
            assert(!data.paused,'Prueba interrumpida por diálogo o derrota')
            if (scene==='invasion') assert(data.titans)
            if (!live && versions.length===2 && version===versions[1]){
                const prev=results.at(-2)
                for(const key of ['kills','hp','units','seed','spawn']){
                    if(prev[key]!==data[key]) console.warn('Revisar par',id,rep,key,prev[key],data[key])
                }
            }
        }
    }
})
