// A separate clock and a display-only actor. Use the same sprite renderer as the fight.
function viewingPose(model,phase,dir,action,time) {
    const b={eclipse:true,abcModel:model,abcPhase:phase,dir,enraged:phase>1,bornAt:0,
        hitAt:-1e6,abcCryAt:-1e6,swingAt:-1e6,castAt:-1e6,lungeUntil:0,bodyMoving:action==='walk'}
    // Only the viewer rests between repetitions. Combat timings remain untouched.
    const restMs=1100
    const wind={charge:850,slash:700,wave:750}[action]
    if(wind){
        const windMs=Math.max(430,wind*[1,.87,.71][phase-1])
        const duration=windMs+({charge:450,slash:480,wave:720}[action])+restMs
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
            info.textContent=failed?'No se pudo cargar. Elegí otra variante.':'Cargando…'
            return
        }
        const b=viewingPose(id,+el('phase').value,+el('view').value,motion,elapsed)
        const ok=BridgeTitan.draw(g,b,elapsed,228,409,3*112/(.63*1.18),1,b.bodyMoving)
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
        if(loading)return
        const i=models.indexOf(ABCArt.current())
        failed=false;loading=true
        const choose=ABCArt.choose(models[(i+offset+models.length)%models.length])
        redraw()
        failed=!(await choose)
        loading=false;last=performance.now();redraw()
    }
    el('prev').onclick=()=>cycle(-1)
    el('next').onclick=()=>cycle(1)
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
    dialog.onclose=()=>{cancelAnimationFrame(raf);g.clearRect(0,0,456,456)}
    el('end').onclick=el('close').onclick=()=>dialog.close()
})
