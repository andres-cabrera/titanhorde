'use strict'
function wikiMotion(lang,entry,paintHero,creatures){
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  const button=document.querySelector('#motion'),video=document.querySelector('.art video')
  const labels={es:['Pausar animaciones','Activar animaciones'],pt:['Pausar animações','Ativar animações'],en:['Pause animations','Play animations'],fr:['Suspendre les animations','Activer les animations'],ja:['アニメーションを停止','アニメーションを再生']}[lang]
  let enabled=!media.matches&&!navigator.connection?.saveData
  const nodes=new Map(),visible=new Set(),cache=new Map()
  let timer,playing=false,frame=0
  function asset(path){
    if(!cache.has(path)){
      const img=new Image()
      img.decoding='async'
      img.src='../assets/'+path
      cache.set(path,img)
    }
    const img=cache.get(path)
    return img.naturalWidth&&img.complete?img:null
  }
  const bossStart=creatures.length, duelStart=bossStart+5
  const retro=[[70,24,8,80,12,60],[87,62,11,55,11,50],[80,42,6,100,9,60],[75,50,6,120,12,55]]
  function draw(state,now){
    const {i,canvas,ctx:g}=state
    const elapsed=now-state.hit,attack=elapsed<640
    const t=now+i*157
    let img
    if(i<bossStart){
      const {kind,species,rank,element='PLAIN'}=creatures[i],cover=document.body.dataset.style==='cover'
      img=asset(cover?'bestiario/'+kind+'.png?v=1':'foes/'+(species===0?'rat-'+element.toLowerCase():kind)+'.png')
      if(!img){canvas.hidden=true;return}
      const cfg=CreatureArt.kinds[kind]
      let [w,h,n,ms,bites,delay]=retro[species]
      let row=0,f=Math.floor(t/ms)%n,lean=0
      if(cover){
        const pose=CreatureArt.pose({kind,seed:0,element},60,t,attack?'bite':'run',elapsed,0)
        w=cfg.w;h=cfg.h;f=pose.frame;row=pose.row;lean=pose.dx+pose.w/2
      }else if(attack){row=1;f=Math.min(bites-1,Math.floor(elapsed/delay))}
      // Una escala por especie conserva la relación entre rangos. El vuelo
      // solo mueve al murciélago. La sombra y las brasas siguen en el suelo.
      const scale=species===0?[1,.75/.52,.65/.52][rank]:[1,1.3,1.15][rank]
      const width=Math.round([91,80,81,74][species]*scale)
      const body=[1,.9,1.1,1.3][species]
      const shadow=width/cfg.width*body
      // Las hojas Retro incluyen margen transparente a ambos lados.
      const size=cover?width:Math.min(196,Math.round(shadow*[2.3,2.86,2.95,2.325][species]*body))
      const height=size*h/w
      const hover=kind==='bat'?shadow*.45:0
      const top=Math.max(height+hover*1.15,rank===2?shadow*1.39:0)
      const feet=Math.round(73+(top-(rank===2?shadow*.8:8))/2)
      const y=feet-hover*(1+.15*Math.sin(t/160))
      g.clearRect(0,0,200,146)
      if(rank===2){
        const ash=asset('foes/elite-ashes.webp?v=40701')
        if(!ash){canvas.hidden=true;return}
        const f=Math.floor(t*48*95/240000)%48, k=shadow*3.12/160
        g.drawImage(ash,(f%8)*160,Math.floor(f/8)*112,160,112,100-80*k,feet-71*k,160*k,112*k)
      }
      g.fillStyle='#06020b88';g.beginPath();g.ellipse(100,feet,width*.32,5,0,0,7);g.fill()
      g.drawImage(img,f*w,row*h,w,h,Math.round(100-size/2+lean),Math.round(y-height),size,Math.round(height))
    }else if(i<bossStart+4){
      const b={dir:2,copy:i<bossStart+3,rank:i-bossStart,eclipse:i===bossStart+3,bornAt:0,hitAt:-999}
      if(attack)b.attack={kind:'strike',windMs:640,at:t+640-elapsed}
      g.clearRect(0,0,200,146)
      if(!BridgeTitan.draw(g,b,t,100,130,i===bossStart+3?132:154,1,false))return
    }else if(i===bossStart+4){
      img=asset('champions/knight-1.png?v=fk2')
      if(!img)return
      const f=attack?Math.min(7,Math.floor(elapsed/80)):Math.floor(t/110)%8
      g.clearRect(0,0,200,146)
      g.drawImage(img,f*84,(attack?18:2)*78,84,78,16,0,168,156)
    }else{
      const sheet=ABCSheets[i===duelStart?'b':'c']
      img=asset('berserker/'+sheet.file+'?v=40501')
      if(!img)return
      ABCRig.compose(g,img,sheet,1,attack?2:0,0,attack?elapsed/640:t%3600/3600)
    }
    canvas.hidden=false
  }
  function active(el){return visible.has(el)&&(!entry.open||entry.contains(el))}
  function tick(){
    if(!enabled||document.hidden)return
    const t=performance.now()
    for(const el of visible){
      if(!active(el))continue
      if(el.id==='hero'){paintHero(frame++%8);continue}
      const state=nodes.get(el)
      if(state&&!state.failed){
        try{draw(state,t);el.classList.toggle("live",!state.canvas.hidden)}catch(err){el.classList.remove("live");state.canvas.hidden=true;state.failed=true;console.warn(err)}
      }
    }
  }
  function sync(){
    const run=enabled&&!document.hidden
    const shouldPlay=run&&active(video)
    if(playing!==shouldPlay){
      playing=shouldPlay
      if(playing){
        if(!video.hasAttribute('src'))video.src='./cronicas.mp4'
        video.play().catch(()=>{})
      }else video.pause()
    }
    document.body.classList.toggle('paused',!run)
    document.body.classList.toggle('sparksOn',shouldPlay)
    const animate=run&&Array.from(visible).some(el=>el!==video&&active(el))
    if(!animate){clearInterval(timer);timer=null}
    else if(!timer){tick();timer=setInterval(tick,navigator.hardwareConcurrency<=4?100:80)}
  }
  const observer=new IntersectionObserver(changes=>{
    for(const {target,isIntersecting} of changes){
      if(isIntersecting&&target.isConnected)visible.add(target)
      else visible.delete(target)
    }
    sync()
  })
  function bind(el,i){
    if(nodes.has(el))return
    const canvas=document.createElement('canvas')
    canvas.width=i<duelStart?200:ABCSheets[i===duelStart?'b':'c'].size
    canvas.height=i<duelStart?146:canvas.width
    canvas.hidden=true;canvas.setAttribute('aria-hidden','true')
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    ctx.imageSmoothingEnabled=false
    const state={i,canvas,ctx,hit:-Infinity}
    const host=el.closest('a,button')||el
    const strike=()=>{state.hit=performance.now()}
    host.addEventListener('pointerenter',strike)
    host.addEventListener('focus',strike)
    if(i>=duelStart)host.addEventListener('click',strike)
    el.append(canvas);nodes.set(el,state);observer.observe(el)
  }
  const lights=new IntersectionObserver(changes=>{
    for(const {target,isIntersecting} of changes)target.classList.toggle('lit',isIntersecting)
  })
  function refresh(){
    lights.disconnect()
    document.querySelectorAll('#nigromante,.card.compare').forEach(el=>lights.observe(el))
    for(const [el] of nodes)if(!el.isConnected){observer.unobserve(el);visible.delete(el);nodes.delete(el)}
    document.querySelectorAll('.sprite').forEach(el=>{
      if(el.id!=='figure')bind(el,Number(el.dataset.index))
    })
    sync()
  }
  function update(){
    button.textContent=labels[enabled?0:1]
    if(!enabled)for(const [el,state] of nodes){state.canvas.hidden=true;el.classList.remove("live")}
    sync()
  }
  video.addEventListener('playing',()=>video.classList.add('ready'))
  button.hidden=false
  button.onclick=()=>{enabled=!enabled;update()}
  media.addEventListener?.('change',()=>{enabled=!media.matches&&!navigator.connection?.saveData;update()})
  document.addEventListener('visibilitychange',sync)
  entry.addEventListener('close',sync)
  observer.observe(video)
  const hero=document.getElementById('hero')
  if(hero)observer.observe(hero)
  document.querySelectorAll('.duelPose').forEach((el,index)=>bind(el,duelStart+Number(el.dataset.duelIndex??index)))
  update();refresh()
  return {refresh,detail(i){
    const el=document.getElementById('figure')
    if(i>=bossStart&&i<duelStart){
      if(nodes.has(el)){
        observer.unobserve(el);visible.delete(el)
        nodes.get(el).canvas.remove();nodes.delete(el)
      }
      el.classList.remove('live');sync();return
    }
    if(!nodes.has(el))bind(el,i)
    const state=nodes.get(el)
    if(state){el.classList.remove("live");state.i=i;state.failed=false;state.canvas.hidden=true;state.hit=performance.now()}
    sync()
  }}
}


