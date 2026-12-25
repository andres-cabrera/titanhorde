// BERSERKER · Los dos titanes comparten la geometría original.
const ABCArt=(()=>{
    const names=Object.freeze({c:'La Última Campana'}) // Solo modelos habilitados en esta prueba.
    const base='./assets/berserker/'
    let model='c', generation=0, status='loading', art=null, buffer=null, lastKey=-1
    const actors=new WeakMap()
    const sheets=typeof ABCSheets!=='undefined'?ABCSheets:require('./abc-sheets.js')
    const rig=typeof ABCRig!=='undefined'?ABCRig:require('./abc-rig.js')
    const valid=id=>Object.hasOwn(names,id)
    const current=()=>model
    const ready=()=>status==='ready'
    function ui(){
        if(typeof document==='undefined')return
        const select=document.getElementById('abc-select')
        if(!select)return
        for(const input of select.querySelectorAll('input'))input.checked=input.value===model
        const label=document.getElementById('abc-status')
        if(label)label.textContent=status==='loading'?'Cargando el Titán…':status==='error'?'Tocá La Última Campana para volver a intentar.':names[model]
        for(const btn of document.querySelectorAll('.bers-actions [data-mode], #abc-open'))btn.disabled=!ready()
    }
    function load(url,sheet){
        return new Promise((resolve,reject)=>{
            const img=new Image()
            img.decoding='async'
            const loaded=()=>{
                if(img.naturalWidth!==sheet.width||img.naturalHeight!==sheet.height)reject(new Error('Formato de atlas obsoleto'))
                else resolve(img)
            }
            img.onload=loaded; img.onerror=reject; img.src=url
            if(img.complete&&img.naturalWidth)loaded()
        })
    }
    async function choose(id){
        if(!valid(id))return false
        if(id===model&&ready())return true
        const ticket=++generation,sheet=sheets[id]
        model=id;art=null;buffer=null;lastKey=-1;status='loading';ui()
        try{
            const img=await load(base+sheet.file+'?v=40501',sheet)
            if(ticket!==generation)return false
            if(typeof img.decode==='function')await img.decode()
            if(ticket!==generation)return false
            art=img;status='ready'
            // El juego prepara las poses en la cola de dibujo del menú.
            ui();return true
        }catch(e){
            if(ticket===generation){status='error';ui()}
            return false
        }
    }
    const phaseOf=b=>Math.max(1,Math.min(3,b.abcPhase||1))
    // Only actual displacement advances a step in a duel. Rendering the same
    // simulation snapshot twice must never move a foot or restart an attack.
    function stride(b,now,moving){
        const id=b.abcModel
        const period=id==='b'?1100:id==='c'?1460:1310
        if(!Number.isFinite(b.x)||!Number.isFinite(b.y)){
            return moving?((now-(b.bornAt||0))%period)/period:0
        }
        let s=actors.get(b)
        if(!s||s.last>now||s.born!==b.bornAt){
            s={x:b.x,y:b.y,last:now,born:b.bornAt,step:0,walking:false}
            actors.set(b,s)
        }
        const dt=now-s.last,d=Math.hypot(b.x-s.x,b.y-s.y)
        const length=(b.size||.14)*(id==='b' ? .62 : id==='c' ? .85 : .74)
        if(moving&&s.walking&&dt>0&&dt<350&&d<length*.6){
            s.step=(s.step+Math.min(dt/690,d/length))%1
        }else if(!moving||dt>=350)s.step=0
        s.x=b.x;s.y=b.y;s.last=now;s.walking=moving
        return s.step
    }
    function pose(b,now,moving){
        const dir=(((b.dir??2)+6)%8+8)%8,view=Math.min(dir,8-dir)
        const elapsed=(stamp,ms)=>stamp>=0&&now>=stamp&&now-stamp<ms
        let mode=0,u=0
        if(b.dead){mode=7;u=(now-b.diedAt)/1120}
        else if(now<b.lungeUntil){mode=4;u=1-(b.lungeUntil-now)/450}
        else if(b.attack){
            const a=b.attack
            mode=a.kind==='wave'?3:a.kind==='charge'?9:2
            u=1-(a.at-now)/Math.max(1,a.windMs)
        }
        else if(elapsed(b.abcCryAt,600)){mode=8;u=(now-b.abcCryAt)/600}
        else if(elapsed(b.swingAt,480)){mode=5;u=(now-b.swingAt)/480}
        else if(elapsed(b.castAt,720)){mode=6;u=(now-b.castAt)/720}
        const gait=stride(b,now,!!moving&&mode===0)
        if(!mode){
            if(moving){mode=1;u=gait}
            else u=((now-(b.bornAt||0))%3600)/3600
        }
        const ticks=mode===0?48:mode===1?32:mode===7?24:16
        const tick=Math.max(0,Math.min(ticks-1,Math.floor((u||0)*ticks)))
        const f=Math.floor(tick*8/ticks)
        return {mode,view,tick,u:tick/(mode<2?ticks:ticks-1),cell:(mode*5+view)*8+f,flip:dir>0&&dir<4}
    }
    function draw(ctx,b,now,cx,feet,scale,fade,moving){
        if(!art||b.abcModel!==model||!ready())return false
        if(ctx.canvas&&(cx+74*scale<0||cx-74*scale>ctx.canvas.width||feet+10*scale<0||feet-142*scale>ctx.canvas.height))return true
        const {cell,mode,view,tick,u,flip}=pose(b,now,moving)
        const phase=phaseOf(b),sheet=sheets[model],size=sheet.size
        const key=((phase*10+mode)*5+view)*64+tick
        if(!buffer){
            buffer=document.createElement('canvas')
            buffer.width=buffer.height=size
        }
        if(key!==lastKey){
            rig.compose(buffer.getContext('2d'),art,sheet,phase,mode,view,u)
            buffer.abcModel=model;buffer.abcPhase=phase;buffer.abcMode=mode;buffer.abcFrame=cell%8;buffer.abcView=view
            lastKey=key
        }
        ctx.save();ctx.globalAlpha=fade;ctx.translate(cx,feet);ctx.scale(flip?-scale:scale,scale)
        ctx.fillStyle='rgba(5,0,14,.55)';ctx.beginPath();ctx.ellipse(0,0,36,8,0,0,2*Math.PI);ctx.fill()
        ctx.imageSmoothingEnabled=model!=='b'
        if(ctx.imageSmoothingEnabled)ctx.imageSmoothingQuality='high'
        ctx.drawImage(buffer,0,0,size,size,-56,-103,112,112)
        ctx.restore();return true
    }
    // Obtener el primer fotograma con el mismo render y la misma caché del duelo.
    // Un actor descartable no afecta a los pasos ni al reloj del Titán real.
    function prime(cry=false){
        if(!ready())return false
        try{
            const dst=document.createElement('canvas')
            dst.width=dst.height=128
            const actor={abcModel:model,abcPhase:1,dir:cry?3:2,bornAt:0}
            if(cry)actor.abcCryAt=0
            return draw(dst.getContext('2d'),actor,cry?300:16,64,111,1,1,false)
        }catch(_){
            // Si no hay superficie temporal disponible se reintenta al jugar.
            lastKey=-1;buffer=null;return false
        }
    }
    if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
        const panel=document.getElementById('abc-select')
        if(!panel)return
        panel.addEventListener('change',e=>{if(e.target.name==='abc-model')choose(e.target.value)})
        panel.addEventListener('click',e=>{if(status==='error'&&e.target.name==='abc-model')choose(e.target.value)})
        const label=()=> {
            const language=globalThis.I18n?.lang||'es'
            const note=document.getElementById('abc-unavailable')
            if(note)note.textContent=({en:'Unavailable',pt:'Indisponível',fr:'Indisponible',ja:'選べない'})[language]||'No disponible'
            const title=panel.querySelector('legend')
            if(title)title.textContent=({en:'Rivals',pt:'Rivais',fr:'Adversaires',ja:'対戦相手'})[language]||'Rivales'
        }
        label()
        globalThis.I18n?.onChange?.(label)
        choose(model)
    })
    return {names,current,ready,choose,pose,phaseOf,draw,prime}
})()
if(typeof module!=='undefined')module.exports=ABCArt
