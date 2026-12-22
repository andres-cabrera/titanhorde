'use strict'
const {run,open,output}=require('./android-lab.cjs')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const sizes=[[320,480],[320,568],[360,640],[360,800],[393,851],[412,915],[600,1024],[800,1280],
    [480,320],[568,320],[640,360],[740,360],[800,360],[844,390],[915,412],[960,432],
    [1024,600],[1280,800],[1280,720],[720,540]]
function arrange({mode,lang,boss}) {
    I18n.set(lang)
    NICK='AndresoftGames01'
    startGame(mode==='single'?'single':'demo',null,mode==='portada'?'cover':'retro')
    cancelAnimationFrame(state.rafId)
    state.mapIntro=null
    state.player.shieldUntil=0
    state.player.dir=2
    document.querySelector('.demo-badge-sub')?.classList.add('is-read')
    const p=state.player
    for(let i=0;i<16;i++){
        const a=i*2.4,r=.13+(i%4)*.069
        const spot={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r}
        const foe = new Foe(900+i,3,i%4===1?'FIRE':PLAIN,spot,i===3?'bat':i===4?'mimic':i===6?'slime':null)
        foe.seed=i*.193
        state.enemies.push(foe)
    }
    if(boss){
        const b=new Boss({x:p.x+.165,y:p.y-.023},clock()-1400,{invader:true,id:'ui',scale:DEMO.invasion.scale,hpK:.4})
        b.hp=b.maxHp*.65
        state.invasion.active=true
        state.invasion.titans=[b]
        state.enemies.push(b)
    }
    updateXpBar()
    updateUltimateButton(clock())
    updateRollButton(clock())
    draw()
}
function layout() {
    badgeAt=-Infinity
    draw()
    badgeAt=-Infinity
    draw()
    const box = sel=>{
        const el=document.querySelector(sel)
        if(!el?.offsetWidth || !el.offsetHeight) return null
        const {x,y,width:w,height:h} = el.getBoundingClientRect()
        return {x,y,w,h}
    }
    const cv=box('#map')
    const b=state.minimapBox
    const mm={x:cv.x+b.x*cv.w/dom.canvas.width,y:cv.y+b.y*cv.h/dom.canvas.height,w:b.w*cv.w/dom.canvas.width,h:b.h*cv.h/dom.canvas.height}
    const controls={mm,tag:box('.map-tag'),hud:box('#match-hud'),gear:box('#gear-bar'),badge:box('#afk-badge'),
        roll:box('#roll-button'),ult:box('#ultimate-button'),xp:box('#xp-bar'),sound:box('#sound-button'),
        back:box('#leave-button'),settings:box('#options-button'),fps:box('#fps-meter'),version:box('.game-version--map')}
    const clashes=[],clip=[]
    const visible=Object.entries(controls).filter(([,v])=>!!v)
    for (const [i,[key,a]] of visible.entries()){
        if (a.x< -1 || a.y< -1 || a.x+a.w>innerWidth+1 || a.y+a.h>innerHeight+1) clip.push(key)
        for (const [name,b] of visible.slice(i+1)){
            const overlap=(x,w)=>Math.min(a[x]+a[w],b[x]+b[w])-Math.max(a[x],b[x])
            if(overlap('x','w')>.5 && overlap('y','h')>.5) clashes.push([key,name])
        }
    }
    const hero=box('.map-knight')
    const centered=hero ? Math.abs(hero.x+.5*hero.w-cv.x-.5*cv.w)<1 : false
    return {cv,mm,world:state.world,spawn:spawnK(),clashes,clip,centered,controls,
        tagDx:controls.tag && controls.tag.x+controls.tag.w/2-innerWidth/2,
        lang:I18n.lang,screen:[innerWidth,innerHeight]}
}
async function rotate(p, width,height) {
    await p.setViewportSize({width,height})
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
}
async function taps(p) {
    const session = await p.context().newCDPSession(p)
    const send=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y,id:1}]})
    const events=[]
    for(const [width,height] of [[360,800],[800,360],[320,568],[568,320],[412,915],[915,412],[1024,600]]) {
        await rotate(p,width,height)
        await p.evaluate(arrange,{mode:'single',lang:'es'})
        const {mm,cv}=await p.evaluate(layout)
        await p.touchscreen.tap(mm.x+mm.w/2,mm.y+mm.h/2)
        assert.equal(await p.evaluate(()=>state.bigMap),true)
        await p.touchscreen.tap(width/2,height/2)
        assert.equal(await p.evaluate(()=>state.bigMap),false)
        const x=Math.round(cv.x+cv.w*.21),y=Math.round(cv.y+cv.h*.61)
        const drag=async()=>{
            await send('touchStart',x,y)
            await send('touchMove',x+48,y)
            await p.waitForFunction(()=>state.stick?.x>.95 && state.stick.push===1,undefined,{timeout:1800})
        }
        await drag()
        await send('touchEnd')
        assert.equal(await p.evaluate(()=>state.stick),null)
        await p.evaluate(()=>{state.player.nextUltimateAt=0;state.player.nextRollAt=0})
        await p.tap('#ultimate-button')
        assert(await p.evaluate(()=>state.player.nextUltimateAt>clock() && state.projectiles.length>0))
        await p.tap('#roll-button')
        assert(await p.evaluate(()=>state.player.nextRollAt>clock()))
        await p.tap('#options-button')
        assert(await p.evaluate(()=>state.options))
        await p.tap('#options-resume')
        assert(!await p.evaluate(()=>state.options))
        await drag()
        await rotate(p,height,width)
        assert.equal(await p.evaluate(()=>state.stick),null)
        await send('touchCancel')
        events.push([width,height])
        console.log('Controles OK',width,height)
    }
    return events
}
run(async(browser,urls)=>{
    const records=[]
    for(const [version,url] of Object.entries(urls)){
        const p=await open(browser,url,[800,360],'portada')
        await p.waitForFunction(()=>!document.querySelector('#boot-screen'))
        await p.evaluate(async()=>{await CreatureArt.prepare();sound?.setMuted(true);performance.now=()=>40500})
        // El contador mide intervalos entre capturas con la escena detenida.
        // Se mantiene en las pruebas de geometría y se oculta solo en las fotos.
        const photo=async name=>{
            await p.evaluate(()=>fpsMeter.set(false,false))
            await p.screenshot({path:path.join(output,name),scale:'css',animations:'disabled'})
            await p.evaluate(()=>fpsMeter.set(true,false))
        }
        for(const lang of version==='base'?['es']:['es','en','pt','fr','ja']){
            for(const mode of ['portada','retro','single']){
                await p.evaluate(arrange,{mode,lang})
                await p.evaluate(()=>document.fonts.ready)
                for(const [width,height] of sizes){
                    await rotate(p,width,height)
                    const data=await p.evaluate(layout)
                    assert.equal(data.lang,lang)
                    records.push({version,mode,...data})
                    if(lang==='es' && mode!=='retro' && [800,360,568,915,320,1280].includes(width)){
                        await photo([version,mode,width+'x'+height].join('-')+'.png')
                    }
                }
            }
            const r=records.filter(v=>v.lang===lang&&v.version===version)
            console.log(version,lang,r.length,'choques',r.filter(x=>x.clashes.length).length,'recortes',r.filter(x=>x.clip.length).length,'descentrado',r.filter(x=>!x.centered).length)
            fs.writeFileSync(path.join(output,'layouts.json'),JSON.stringify(records))
        }
        await rotate(p,800,360)
        await p.evaluate(arrange,{mode:'portada',lang:'es',boss:true})
        await p.evaluate(layout)
        await photo(version+'-boss.png')
        if(version==='next'){
            await p.evaluate(()=>{delete performance.now})
            const events=await taps(p)
            fs.writeFileSync(path.join(output,'inputs.json'),JSON.stringify(events))
        }
        await p.close()
    }
    const failed=records.filter(v=>v.version==='next'&&(v.clashes.length||v.clip.length||!v.centered))
    if(failed.length)console.log(failed.slice(0,6).map(r=>[r.screen,r.mode,r.lang,r.clashes,r.clip,r.centered]))
    assert.equal(failed.length,0)
})
