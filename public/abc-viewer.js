// A separate clock and a display-only actor. Use the same sprite renderer as the fight.
function viewingPose(model,phase,dir,action,time) {
    const b={eclipse:true,abcModel:model,abcPhase:phase,dir,enraged:phase>1,bornAt:0,
        hitAt:-1e6,abcCryAt:-1e6,swingAt:-1e6,castAt:-1e6,lungeUntil:0,bodyMoving:action==='walk'}
    // Only the viewer rests between repetitions. Combat timings remain untouched.
    const restMs=1100
    const wind={charge:850,slash:700,wave:750}[action]
    if(wind){
        const windMs=Math.max(430,wind*[1,.87,.71][phase-1])
        const duration=windMs+({charge:450,slash:480,wave:900}[action])+restMs
        const start=Math.floor(time/duration)*duration
        const at=start+windMs
        if(time<at)b.attack={kind:action,at,windMs}
        else if(action==='charge')b.lungeUntil=at+450
        else if(action==='wave')b.castAt=at
        else b.swingAt=at
    }else if(action==='cry'){
        const duration=600+restMs
        b.abcCryAt=Math.floor(time/duration)*duration
    }else if(action==='death'){
        const duration=8*140+restMs
        b.dead=true
        b.diedAt=Math.floor(time/duration)*duration
    }
    return b
}
if(typeof module!=='undefined')module.exports=viewingPose
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
    const el=id=>document.getElementById('abc-'+id),dialog=el('viewer')
    if(!dialog||!dialog.showModal)return
    const canvas=el('stage'),g=canvas.getContext('2d')
    const models=Object.keys(ABCArt.names)
    let elapsed=0,last=0,raf=0,paused=false,slow=false,loading=false,failed=false
    // El visor usa un actor de muestra. Pausa y cámara lenta afectan únicamente a este reloj.
    function review(b,motion) {
        const dir=b.dir*Math.PI/4, dx=Math.cos(dir),dy=Math.sin(dir)
        const world=motion==='wave' ? 433 : motion==='charge' ? 367 : 533
        const length=Berserker.chargeReach
        const dist=motion==='charge' ? length*world : 0
        const x=228-dist*.38*dx, y=(motion==='slash'?289:233)-dist*.38*dy
        b.size=SIZE*BOSS.sizeK*.82
        b.x=x/world-b.size/2
        b.y=y/world-b.size/2
        b.reachK=1
        const h=world*SIZE*SPRITE_ZOOM*SHEET.hK*BOSS.drawK*.82
        const v={world,camX:0,camY:0,time:elapsed,preview:true}
        const p={size:SIZE,x:-5,y:-5}
        if(b.attack) {
            b.attack.angle=dir
            b.attack.length=length
        }
        const age=elapsed-b.castAt
        const k=b.lungeUntil ? 1-(b.lungeUntil-elapsed)/BOSS.lungeForMs : 0
        const shift=motion==='charge'&&k>0 ? dist*(k<1 ? k*k : Math.max(0,1-(k-1)*1.3)) : 0
        const ok=BridgeTitan.draw(g,b,elapsed,x+shift*dx,y+shift*dy+b.size*world*.45,h,1,b.bodyMoving)
        if(b.attack) {
            AvisosDuelo.ground(g,b,p,v,Berserker)
            AvisosDuelo.signal(g,b,p,v,BridgeTitan.pixelSize(h,b)*112)
        } else if(motion==='wave' && age>=0 && age<BOSS.wave.growMs) {
            const k=age/BOSS.wave.growMs
            AvisosDuelo.front(g,x,y,k*BOSS.wave.r*world,Berserker.waveHalfWidth(b,p)*world,k)
        }
        return ok
    }
    const redraw=()=>{
        if(!dialog.open)return
        g.clearRect(0,0,456,456)
        const id=ABCArt.current(),motion=el('motion').value
        if(canvas.dataset.model!==id){
            canvas.dataset.model=id
            el('name').textContent=ABCArt.names[id]
            g.imageSmoothingEnabled=id!=='b'
            if(g.imageSmoothingEnabled)g.imageSmoothingQuality='high'
        }
        const info=el('info')
        if(loading||failed){
            info.textContent=failed?'No se pudo cargar. Reintentá desde el duelo.':'Cargando…'
            return
        }
        const b=viewingPose(id,+el('phase').value,+el('view').value,motion,elapsed)
        const withAlert=globalThis.AvisosDuelo && ['slash','charge','wave'].includes(motion)
        const ok=withAlert ? review(b,motion) : BridgeTitan.draw(g,b,elapsed,228,409,3*112/(.63*1.18),1,b.bodyMoving)
        const caption=ok?'':'Cargando…'
        if(info.textContent!==caption)info.textContent=caption
    }
    function tick(now){
        if(!dialog.open)return
        if(now-last>=1000/30){
            if(!paused&&!loading)elapsed+=Math.min(now-last,100)*(slow ? 0.4 : 1)
            last=now
            if(!paused&&!loading&&!failed)redraw()
        }
        raf=requestAnimationFrame(tick)
    }
    const restart=()=>{elapsed=0;last=performance.now();redraw()}
    async function cycle(offset){
        if(loading||models.length<2)return
        const i=models.indexOf(ABCArt.current())
        failed=false;loading=true
        const choose=ABCArt.choose(models[(i+offset+models.length)%models.length])
        redraw()
        failed=!(await choose)
        loading=false;last=performance.now();redraw()
    }
    for (const [key,step] of [['prev',-1],['next',1]]) {
        const button=el(key)
        button.disabled=button.hidden=models.length<2
        if(models.length>1) button.onclick=()=>cycle(step)
    }
    for(const id of ['view','phase'])el(id).onchange=redraw
    el('motion').onchange=restart
    el('pause').onclick=()=>{
        paused=!paused
        el('pause').textContent=paused?'Reproducir':'Pausar'
        last=performance.now()
    }
    el('speed').onclick=()=>{
        slow=!slow
        el('speed').setAttribute('aria-pressed',String(slow))
    }
    el('open').onclick=()=>{
        if(dialog.open||!ABCArt.ready())return
        failed=false;paused=false;el('pause').textContent='Pausar'
        dialog.showModal()
        restart()
        cancelAnimationFrame(raf)
        raf=requestAnimationFrame(tick)
    }
    dialog.addEventListener('keydown',e=>e.stopPropagation())
    dialog.onclose=()=>{cancelAnimationFrame(raf);g.clearRect(0,0,456,456);ABCArt.prime?.()}
    el('end').onclick=el('close').onclick=()=>dialog.close()
})
