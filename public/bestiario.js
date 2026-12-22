;(() => {
  const query = new URLSearchParams(location.search)
  let lineup=query.get('vista')==='cuatro'
  let eclipse=query.get('titan')!=='actual'
  document.title = 'Bestiario · Titan Horde'
  document.documentElement.lang = 'es'
  document.querySelector('link[href*="styles.css"]').remove()
  const css = document.createElement('link')
  css.rel='stylesheet'
  css.href='./bestiario.css?v=3960'
  document.head.append(css)
  document.body.removeAttribute('class')
  document.body.innerHTML = `
  <main>
    <header><div class="brand"><img src="./assets/ui/icono-yelmo.png" alt="">TITAN HORDE</div><a href="./">← Volver al juego</a></header>
    <h1>Bestiario</h1>
    <div class="tools">
      <button id="lineup">Ver los cuatro</button><button id="skin"></button><button id="swap">⇄ Intercambiar</button>
      <label>Armadura <select id="armor" aria-label="Armadura del Paladín"></select></label>
      <button id="turn">↻ Girar</button>
      <button id="pause">Ⅱ Pausar</button>
      <button id="guide" aria-pressed="true">Regla</button>
      <button id="share">Copiar enlace</button>
    </div>
    <section id="arena" aria-label="Comparación a escala">
      <div id="scene"></div>
      <div id="group"><span>Copia Oscura</span><span>Eco Caído</span><span>Paladín</span><span>Soberano del Abismo</span><span>Titán invasor</span></div><div id="captions">
        <div class="slot" id="a"></div>
        <div class="ref"><small>REFERENCIA</small><strong>Paladín</strong></div>
        <div class="slot" id="b"></div>
      </div>
    </section>
    <div class="shelf"><h2>Catálogo</h2><span id="help">Elegí A o B y tocá un modelo.</span>
      <label>Ratas <select id="element" aria-label="Elemento de las ratas"></select></label>
    </div>
    <div id="cards"></div>
    <footer>El Titán Eclipse aparece en las invasiones. Usá el botón Titán para compararlo con el clásico. <br>La regla toma como unidad la altura del Paladín de frente. Todos los modelos de la escena comparten la misma escala. Las miniaturas se ajustan a su ficha.</footer>
  </main>`
  const $=id=>document.getElementById(id)
  const canvas=dom.canvas
  canvas.removeAttribute('style')
  canvas.setAttribute('aria-label','Modelos animados a escala')
  $('scene').append(canvas)
  const data=[
    ['rat','Rata'],['big','Rata grande'],['elite','Rata élite'],
    ['bat','Murciélago'],['slime','Slime'],['mimic','Mímico'],
    ['copy','Copia Oscura'],['echo','Eco Caído'],['king','Soberano del Abismo'],
    ['bridge','Titán invasor'],['boss','Paladín Titán']
  ]
  const names={PLAIN:'Común',FIRE:'Fuego',WATER:'Agua',NATURE:'Naturaleza',LIGHTNING:'Rayo',SHADOW:'Oscuridad'}
  const getIndex=(key,d)=>{const n=data.findIndex(x=>x[0]===query.get(key));return n<0?d:n}
  const selected=[getIndex('a',6),getIndex('b',9)]
  const elems=[PLAIN,...ELEMENT_IDS]
  const variants=selected.map((_,i)=>elems.find(e=>e===query.get('el'+i))||PLAIN)
  for(const el of elems) $('element').add(new Option(names[el],el))
  for(let i=0;i<=5;i++) $('armor').add(new Option(['Alba','Clásica','Aurora','Juramento','Sol Eterno','Sol Carmesí'][i],i))
  $('armor').value=/^[0-5]$/.test(query.get('arm'))?query.get('arm'):'5'
  let active=0,turn=0,paused=false,guide=true,t=1800,last=0,frame=0
  const spot={x:0,y:0}
  const hero=new Champion(KNIGHT.name,{...spot,level:1})
  const armor=Array.from({length:6},(_,i)=>{const im=new Image();im.src=sheetOf(i);return im})
  function build(index,el) {
    if(index<6) return new Foe(index,1,index<3?el:PLAIN,spot,index===0?null:data[index][0])
    const rank=index-6
    const opts=rank<3?{...DARK.waves[rank],copy:true,sheet:armor[+$('armor').value].src}:index===9?{invader:true,scale:DEMO.invasion.scale}:{}
    const boss=new Boss(spot,0,opts)
    boss.rank=rank
    boss.eclipse=index===9 && eclipse
    return boss
  }
  let models=[], group=[]
  const caption=(id,element)=>data[id][1]+(id<3&&element!==PLAIN?' · '+names[element]:'')
  const slots=[$('a'),$('b')]
  slots.forEach((node,i)=>{
    node.innerHTML='<small></small><div><button aria-label="Anterior">‹</button><button class="choose"></button><button aria-label="Siguiente">›</button></div>'
     node.onclick=e=>{if(!e.target.closest('button')){active=i;refresh()}}
    const buttons=node.querySelectorAll('button')
    buttons.forEach((btn,j)=>btn.onclick=()=>{active=i;if(j!==1)selected[i]=(selected[i]+j-1+data.length)%data.length;refresh()})
  })
  const cards=data.map(([key,name],n)=>{
    const btn=document.createElement('button')
    btn.innerHTML='<canvas width="200" height="146"></canvas><span>'+name+'</span>'
    btn.onclick=()=>{lineup=false;selected[active]=n;refresh()}
    $('cards').append(btn)
    return btn
  })
  function refresh(){
    group=[6,7,8,9].map(n=>build(n,PLAIN))
    document.body.classList.toggle('lineup',lineup)
    $('lineup').textContent=lineup?'Comparar dos':'Ver los cuatro'
    $('skin').textContent=eclipse?'Titán · Eclipse':'Titán · Clásico'
    $('skin').setAttribute('aria-pressed',eclipse)
    models=selected.map((n,i)=>build(n,variants[i]))
    slots.forEach((node,i)=>{
      node.querySelector('small').textContent=(i?'B':'A')+(i===active?' · SELECCIÓN':'')
      node.querySelector('.choose').textContent=caption(selected[i],variants[i])
      node.querySelector('.choose').setAttribute('aria-pressed',i===active)
      node.classList.toggle('active',i===active)
    })
    cards.forEach((btn,n)=>{btn.dataset.mark=selected.map((v,i)=>v===n?'AB'[i]:'').join('');btn.classList.toggle('selected',n===selected[active])})
    $('element').value=variants[active]
    $('help').textContent=lineup?'Tocá una ficha para volver a comparar dos.':'Elegí un modelo para '+ 'AB'[active]
    const p=new URLSearchParams({bestiario:1,a:data[selected[0]][0],b:data[selected[1]][0],el0:variants[0],el1:variants[1],arm:$('armor').value})
    if(lineup)p.set('vista','cuatro')
    p.set('titan',eclipse?'eclipse':'actual')
    history.replaceState(null,'','?'+p)
    thumbs()
  }
  $('lineup').onclick=()=>{lineup=!lineup;refresh()}
  $('skin').onclick=()=>{eclipse=!eclipse;if(!lineup&&!selected.includes(9))selected[active]=9;refresh()}
  $('swap').onclick=()=>{selected.reverse();variants.reverse();refresh()}
  $('element').onchange=()=>{variants[active]=$('element').value;if(selected[active]>=3)selected[active]=0;refresh()}
  $('armor').onchange=refresh
  $('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'▶ Animar':'Ⅱ Pausar'}
  $('guide').onclick=()=>{guide=!guide;$('guide').setAttribute('aria-pressed',guide)}
  $('turn').onclick=()=>{turn=(turn+1)%8}
  $('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('share').textContent='Copiado';setTimeout(()=>$('share').textContent='Copiar enlace',1500)}catch{prompt('Enlace de la comparación',location.href)}}
  function draw(obj,x,feet,unit,time,dir){
    const world=unit/SIZE
    const view={world,time,frame:++frame,camX:obj.size*world/2-x,camY:obj.size*world*.95-feet}
    ctx.save()
    ctx.imageSmoothingEnabled=false
    obj.face=Math.PI/2+dir*Math.PI/4
    obj.dir=dirRow(obj.face)
    obj.faceLeft=dir>=4
    if(obj===hero){
      const img=armor[+$('armor').value]
      if(img.naturalWidth){
        const h=unit*SPRITE_ZOOM*SHEET.hK,w=h*SHEET.frameW/SHEET.frameH
        const pose=hero.pose(time)
        ctx.drawImage(img,pose.frame*SHEET.frameW,pose.row*SHEET.frameH,SHEET.frameW,SHEET.frameH,Math.round(x-w/2),Math.round(feet-h*SHEET.feet),Math.round(w),Math.round(h))
      }
    }else if(obj.boss)obj.draw('',view)
    else{
      try{for(const pass of ['shadow','body']){foePass=pass;obj.draw('',view)}}finally{foePass='all'}
    }
    ctx.restore()
  }
  const factor=m=>m.boss?m.drawK*(m.invader?1.88:m.copy?(m.rank===2?2.13:1.76):1.52):m.kind==='rat'?m.size/SIZE*2.1:m.kind==='mimic'?3.15:2.38
  let thumbDirty=true
  function thumbs(){thumbDirty=true}
  function paintThumbs(){
    canvas.width=400;canvas.height=292
    cards.forEach((btn,n)=>{
      ctx.clearRect(0,0,400,292)
      const obj=build(n,variants[active])
      draw(obj,200,244,220/(n<3?1.6:n===3?1.55:n===4?1.65:factor(obj)),1900,0)
      const small=btn.firstChild.getContext('2d')
      small.clearRect(0,0,200,146);small.drawImage(canvas,0,0,200,146)
    })
    thumbDirty=false
  }
  const heights={}
  function measure(){
    const key=$('armor').value
    if(!heights[key]&&armor[+key].naturalWidth){
      canvas.width=320;canvas.height=320
      draw(hero,160,270,120,1800,0)
      const pixels=ctx.getImageData(0,0,320,270).data
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]>160){heights[key]=(270-Math.floor(i/1280))/120;break}
    }
    return heights[key]||1.4
  }
  function tick(ms){
    requestAnimationFrame(tick)
    if(ms-last<30)return
    if(!paused)t+=Math.min(ms-last,80)
    last=ms
    if(thumbDirty)paintThumbs()
    const reference=measure()
    const d=Math.min(2,devicePixelRatio||1)
    const w=Math.round($('scene').clientWidth*d),h=Math.round($('scene').clientHeight*d)
    if(!w || !h) return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    const size=Math.max(2.5,...(lineup?group:models).map(factor))
    const unit=Math.min(h*.85/size,w*(lineup ? .25 : .385)/size)
    const ground=h*.91
    if(guide){
      ctx.font=Math.round(11*d)+'px monospace'
      ctx.textBaseline='bottom'
      for(let i=1;i*reference*unit<ground-10*d;i+=(reference*unit<15*d?2:1)){
        const y=Math.round(ground-i*reference*unit)
        ctx.strokeStyle=i===1?'#e9bc796e':'#c7a6cf32'
        ctx.setLineDash([4*d,6*d]);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()
        ctx.fillStyle='#dac7b5';ctx.fillText(i+'×',8*d,y-2*d)
      }
      ctx.setLineDash([])
    }
    ctx.fillStyle='#ffcc8466';ctx.fillRect(0,ground,w,d)
    if(lineup){
      const pos=[.115,.305,.465,.63,.866]
      const actors=[group[0],group[1],hero,group[2],group[3]]
      actors.forEach((o,i)=>draw(o,w*pos[i],ground,unit,t,turn))
      return
    }
    draw(models[0],w*.195,ground,unit,t,turn)
    draw(hero,w*.50,ground,unit,t,turn)
    draw(models[1],w*.805,ground,unit,t,models[1].boss?(8-turn)%8:(turn+4)%8)
  }
  refresh()
  window.addEventListener('load',thumbs)
  Promise.allSettled([...armor,...elems.map(ratSheet),...Object.keys(FOE_KINDS).map(monsterSheet)].map(img=>img.decode())).then(thumbs)
  requestAnimationFrame(tick)
})()
