'use strict'
// Comparación de los diseños que se pueden probar en la demo.
window.coverGallery = function({t, ui, context, setupBack, mountEliteRule, data, elems, names, hero, armor, canvas, build, draw, measure, bounds, portraitUnit}) {
  const $ = id => document.getElementById(id)
  const official=t('Oficial','Oficial','Officiel','Official','正規版')
  const retro=t('Retro','Retrô','Rétro','Retro','レトロ版')
  const views = {
    detalle:t('Detalle','Detalhe','Détail','Detail','拡大'),
    escala:t('A escala','Em escala','À l’échelle','To scale','同じ縮尺'),
    praderas:t('Praderas','Pradarias','Prairies','Meadows','草原')
  }
  const notes = {
    detalle:t('Ambas versiones están ampliadas por igual. Usá las flechas para cambiar de criatura.',
      'As duas versões têm a mesma ampliação. Use as setas para trocar de criatura.',
      'Les deux versions ont le même grossissement. Utilisez les flèches pour changer de créature.',
      'Both versions use the same magnification. Use the arrows to change creatures.',
      '両方とも同じ倍率で拡大しています。矢印で魔物を切り替えられます。'),
    escala:t('La línea marca la altura del Paladín de frente. Las tres figuras comparten la escala del juego.',
      'A linha indica a altura do Paladino de frente. As três figuras estão na escala do jogo.',
      'La ligne indique la taille du Paladin vu de face. Les trois modèles sont à l’échelle du jeu.',
      'The line marks the height of the Paladin facing forward. All three models use the in-game scale.',
      '線は正面を向いたパラディンの身長を示します。3体ともゲーム内と同じ縮尺です。'),
    praderas:t('Simulación sobre el terreno de Praderas. Ambos grupos se muestran a la misma escala.',
      'Simulação no terreno das Pradarias. Os dois grupos aparecem na mesma escala.',
      'Simulation sur le terrain des Prairies. Les deux groupes sont à la même échelle.',
      'Simulation on the Meadows map. Both groups are shown at the same scale.',
      '草原マップでのシミュレーションです。両グループを同じ縮尺で表示しています。')
  }
  const swapLabel=t('Intercambiar lados','Trocar de lado','Inverser les côtés','Swap sides','左右を入れ替え')
  const stepLabel=t('Avanzar un cuadro','Avançar um quadro','Avancer d’une image','Advance one frame','1コマ進む')
  const get = new URLSearchParams(location.search)
  let index = Math.max(0, data.findIndex(([key]) => key === get.get('a')))
  let mode = ['detalle','escala','praderas'].includes(get.get('modo')) ? get.get('modo') : 'detalle'
  let flipped = get.get('lado') === 'izq', facing = get.get('giro') === '1'
  let time = 0, last = 0, dirty = true, models, loaded = false
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  const armorSelect = $('armor'), elementSelect = $('element')
  elementSelect.value = elems.includes(get.get('el0')) ? get.get('el0') : PLAIN
  const main = document.querySelector('main')
  const icons = {
    pause:'M8 5v14M16 5v14', play:'M6 4l13 8-13 8z', next:'M5 5l10 7-10 7zM19 5v14',
    swap:'M3 8h17l-4-4M21 16H4l4 4', turn:'M4 10a8.2 8.2 0 1 1 2 8M4 4v6h6',
    link:'M10 13a4 4 0 0 0 6 0l4-4a4.25 4.25 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4.25 4.25 0 0 0 6 6l2-2',
    art:'M3 4h18v16H3zM3 16l5-6 6 6 3-3 4 4M15 9h1',
    detalle:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6M7 10h6M10 7v6',
    escala:'M4 18 18 4l4 4L8 22zM8 14l2 2m1-5 3 3m0-6 2 2',
    praderas:'M8 20v-4M3 16l3-5H4l4-8 4 8h-2l3 5zM14 16h7l-3-6h1l-3-6-2 4M16 16v4M3 20h18',
    left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7', back:'M20 12H4m6-6-6 6 6 6',
    close:'M6 6l12 12M18 6 6 18', check:'M4 13l5 5L20 6',
  }
  const ico = name => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'
  document.body.className = 'gallery'
  main.innerHTML = `
    <header>
      <div class="brand"><img src="./assets/ui/icono-yelmo.png" alt="">TITAN HORDE</div>
      <nav><a id="catalog" href="./play/?bestiario=1">${t('Bestiario completo','Bestiário completo','Bestiaire complet','Full bestiary','魔物図鑑一覧')}</a><a class="exit" id="backLink" href="./play/">${ui.back}</a></nav>
    </header>
    <div class="folio"><button id="prev" aria-label="${t('Criatura anterior','Criatura anterior','Créature précédente','Previous creature','前の魔物')}">${ico('left')}</button>
      <h1 id="title" aria-live="polite"></h1>
      <button id="next" aria-label="${t('Criatura siguiente','Próxima criatura','Créature suivante','Next creature','次の魔物')}">${ico('right')}</button>
    </div>
    <div class="settings">
      <div class="modes" role="group" aria-label="${t('Vista','Vista','Vue','View','表示')}">
        <button data-mode="detalle">${ico('detalle')}${views.detalle}</button>
        <button data-mode="escala">${ico('escala')}${views.escala}</button>
        <button data-mode="praderas">${ico('praderas')}${views.praderas}</button>
      </div>
      <div class="options">
        <label id="ratChoice">${t('Elemento','Elemento','Élément','Element','属性')} </label><label id="equipment">${ui.armor} </label>
        <button id="original">${ico('art')}${t('Ver portada','Ver capa','Voir la couverture','View cover','表紙を見る')}</button>
      </div>
    </div>
    <section id="arena" aria-label="${t('Comparación de las dos versiones','Comparação das duas versões','Comparaison des deux versions','Comparison of both versions','2つのデザインを比較')}">
      <div id="scene">
        <div id="horizon"></div><div class="mist"></div>
        <div id="labels"><strong></strong><strong></strong></div>
        <button id="swap" title="${swapLabel}" aria-label="${swapLabel}">${ico('swap')}</button>
        <span id="reference">${ui.paladin}</span>
        <div id="loading" role="status">${t('Preparando modelos…','Preparando modelos…','Chargement des modèles…','Loading models…','モデルを読み込み中…')}</div>
      </div>
      <div class="transport">
        <button id="pause"></button>
        <button id="step" title="${stepLabel}" aria-label="${stepLabel}">${ico('next')}</button>
        <button id="turn">${ico('turn')}${ui.turn}</button>
        <button id="share" aria-live="polite">${ico('link')}${ui.share}</button>
      </div>
    </section>
    <div id="specimens" role="group" aria-label="${t('Elegir criatura','Escolher criatura','Choisir une créature','Choose a creature','魔物を選択')}"></div>
    <p id="note"></p>
    <dialog id="cover" aria-labelledby="cover-title">
      <div class="modal-top"><h2 id="cover-title">Titan Horde</h2>
        <button aria-label="${t('Cerrar portada','Fechar capa','Fermer la couverture','Close cover','表紙を閉じる')}" id="close">${ico('close')}</button></div>
      <div class="illustration">
        <div class="poster"><img src="./wiki/portada-paladin.jpg" alt="${t('Portada de Titan Horde. El Paladín encapuchado mira a los titanes en el horizonte.','Capa de Titan Horde. O Paladino encapuzado observa os titãs no horizonte.','Couverture de Titan Horde. Le Paladin encapuchonné observe les titans à l’horizon.','Titan Horde cover. The hooded Paladin faces the titans on the horizon.','遠くのタイタンを見つめるフード姿のパラディンを描いた『Titan Horde』の表紙')}"><span id="crop"></span></div>
        <div class="closeups">
          <figure><canvas id="source" width="480" height="260"></canvas><figcaption>${t('En la portada','Na capa','Sur la couverture','On the cover','表紙の姿')}</figcaption></figure>
          <figure><canvas id="proposal" width="480" height="260"></canvas><figcaption id="proposalText"></figcaption></figure>
        </div>
      </div>
    </dialog>`
  setupBack($('backLink'))
  const syncEliteRule=mountEliteRule()
  $('ratChoice').append(elementSelect)
  $('equipment').append(armorSelect)
  $('scene').prepend(canvas)
  main.hidden = false
  const kinds = CreatureArt.kinds
  const sheets = CreatureArt.sheets()
  const keyOf = id => data[id][2]
  const current = () => kinds[keyOf(index)]
  const getRow = id => CreatureArt.row(keyOf(id), elementSelect.value)
  const thumbs = data.map(([key,name],i) => {
    const button = document.createElement('button')
    button.dataset.enemy = key
    button.innerHTML = '<canvas aria-hidden="true" width="300" height="150"></canvas><span>'+name+'</span>'
    button.onclick = () => select(i)
    $('specimens').append(button)
    return button
  })
  function sprite(c, cfg, frame, row, x, y, scale, left=false){
    c.save()
    c.imageSmoothingEnabled = scale < 0.8
    c.translate(Math.round(x),Math.round(y))
    if(left) c.scale(-1,1)
    const w=Math.round(cfg.w*scale), h=Math.round(cfg.h*scale)
    c.drawImage(cfg.img,frame*cfg.w,row*cfg.h,cfg.w,cfg.h,-Math.round(w/2),-Math.round(cfg.foot*scale),w,h)
    c.restore()
  }
  // El retrato usa el mismo anclaje, hoja de brasas y tamaño de rango de la partida.
  function portrait(c,i,left=false,detail=false){
    const {width:w,height:h}=c.canvas
    const obj=build(i,elementSelect.value), cfg=kinds[obj.kind]
    const {span,height,below,shadow,scale}=bounds(obj)
    const unit=detail?Math.min(w*.96/span,h*.96/(height+below)):portraitUnit(obj.kind,w,h)
    const feet=(h+(height-below)*unit)/2
    const lift=(MONSTER[obj.kind]?.hover||0)*shadow*unit
    c.clearRect(0,0,w,h)
    if(obj.elite)drawEliteAshes(w/2,feet,shadow*unit,1900,0,c)
    sprite(c,cfg,obj.flies?0:2,getRow(i),w/2,feet-lift,cfg.width*scale*unit/cfg.w,left)
  }
  function portraits(){
    thumbs.forEach((btn,i)=>portrait(btn.firstChild.getContext('2d'),i))
  }
  function sync(){
    const name=data[index][1], element=elementSelect.value, arm=armorSelect.value
    const title = name + (index<3 && element!==PLAIN?' · '+names[element]:'')
    document.title=title+' · '+ui.title+' · Titan Horde'
    $('title').textContent=name
    $('ratChoice').hidden=index>=3
    $('equipment').hidden=mode==='detalle'
    $('reference').hidden=mode!=='escala'
    main.dataset.mode=mode
    const side=flipped?t('Oficial (portada) a la izquierda','Oficial (capa) à esquerda','Modèle officiel (couverture) à gauche','Official (cover) on the left','左が正規版（表紙）'):t('Oficial (portada) a la derecha','Oficial (capa) à direita','Modèle officiel (couverture) à droite','Official (cover) on the right','右が正規版（表紙）')
    canvas.setAttribute('aria-label', [title,views[mode],side].join(' · '))
    main.querySelectorAll('button[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode))
    document.querySelectorAll('#labels strong').forEach((s,i)=>{
      const cover=Boolean(i)!==flipped
      s.className=cover?'new':''
      s.textContent=cover?official:retro
    })
    thumbs.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
    models=[0,1].map(()=>build(index,element))
    syncEliteRule(models)
    const p=new URLSearchParams({bestiario:1,vista:'portada',a:data[index][0],...context})
    if(index<3&&element!==PLAIN)p.set('el0',element)
    if(arm!=='5')p.set('arm',arm)
    if(mode!=='detalle')p.set('modo',mode)
    if(flipped)p.set('lado','izq')
    if(facing)p.set('giro','1')
    history.replaceState(null,'','./play/?'+p)
    $('catalog').href='./play/?'+new URLSearchParams({bestiario:1,a:data[index][0],el0:element,arm,...context})
    $('note').textContent=notes[mode]
    if(loaded)portraits()
    dirty=true
  }
  function select(i){index=(i+data.length)%data.length;time=0;sync()}
  function pause(value){
    paused=value
    $('pause').innerHTML=value?ico('play')+ui.play:ico('pause')+ui.pause
    $('pause').setAttribute('aria-pressed',String(value))
    dirty=true
  }
  $('prev').onclick=()=>select(index-1)
  $('next').onclick=()=>select(index+1)
  $('pause').onclick=()=>pause(!paused)
  $('step').onclick=()=>{pause(true);time=(Math.floor(time*12/current().period+1e-6)+1)*current().period/12+0.001}
  $('turn').onclick=()=>{facing=!facing;sync()}
  $('swap').onclick=()=>{flipped=!flipped;sync()}
  elementSelect.onchange=armorSelect.onchange=sync
  for(const btn of main.querySelectorAll('button[data-mode]'))btn.onclick=()=>{mode=btn.dataset.mode;sync()}
  window.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.target.matches('select,input,textarea')||$('cover').open)return
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
      event.preventDefault();select(index+(event.key==='ArrowRight'?1:-1))
    } else if(event.code==='Space'&&!event.repeat&&!event.target.closest('a,button')){
      event.preventDefault();pause(!paused)
    }
  })
  let copied
  $('share').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(location.href)
      $('share').innerHTML=ico('check')+ui.copied
      clearTimeout(copied)
      copied=setTimeout(()=>{$('share').innerHTML=ico('link')+ui.share},1400)
    }catch{prompt(ui.link,location.href)}
  }

  // Coordenadas del fotograma completo de 1920 × 1080. El póster muestra el cuadrado central.
  const poster=main.querySelector('.poster img')
  const sources={rat:[1242,948,258,125],fire:[1299,762,191,91],bat:[592,337,183,108],slime:[1371,871,129,86],mimic:[448,745,209,155]}
  $('original').onclick=()=>{
    const [x,y,w,h]=sources[index<3&&elementSelect.value==='FIRE'?'fire':keyOf(index)]
    const margin=(poster.naturalWidth-poster.naturalHeight)/2
    const percent=px=>100*px/poster.naturalHeight+'%'
    Object.assign($('crop').style,{left:percent(x-margin),top:percent(y),width:percent(w),height:percent(h)})
    const src=$('source').getContext('2d'),prop=$('proposal').getContext('2d')
    src.clearRect(0,0,480,260)
    const s=Math.min(480/w,260/h)
    src.drawImage(poster,x,y,w,h,(480-w*s)/2,(260-h*s)/2,w*s,h*s)
    portrait(prop,index,keyOf(index)==='rat'||keyOf(index)==='slime',true)
    $('proposalText').textContent=data[index][1]+(index<3&&elementSelect.value!==PLAIN?' · '+names[elementSelect.value]:'')+' · '+official
    $('cover').showModal()
  }
  $('close').onclick=()=>$('cover').close()
  $('cover').onclick=e=>{if(e.target===$('cover'))$('cover').close()}
  $('cover').onclose=()=>{last=performance.now();dirty=true}

  // Piso de piedra dibujado una vez a resolución de pixel art.
  function makeFloor(){
    const tile=document.createElement('canvas')
    tile.width=640;tile.height=48
    const c=tile.getContext('2d')
    let seed=2417
    function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
    for(let row=0,y=2;y<48;row++){
      const depth=3+row*2
      for(let x=-20;x<640;){
        const width=Math.round(8+row*5+rnd()*26), top=y-Math.floor(rnd()*3)
        c.fillStyle='#130e1c';c.fillRect(x,top,width,depth+3)
        const p=Math.round(46+rnd()*24-row*6)
        c.fillStyle='rgb('+(p+7)+','+(p-13)+','+(p+10)+')'
        c.fillRect(x+1,top,width-2,depth-1)
        c.fillStyle=row===0?'#dc906f':'#e1927757'
        c.fillRect(x+2,top,Math.floor((width-5)*rnd())+2,1)
        for(let i=0;i<width*.45;i++){
          c.fillStyle=rnd()<.55?'#150d1c55':'#de9a841f'
          c.fillRect(x+Math.floor(rnd()*width),top+Math.floor(rnd()*depth),Math.floor(rnd()*4+1),1)
        }
        x+=width
      }
      y+=depth
    }
    const g=c.createLinearGradient(0,0,0,48)
    g.addColorStop(0,'#17102000');g.addColorStop(.5,'#140e1d66');g.addColorStop(1,'#120e19')
    c.fillStyle=g;c.fillRect(0,1,640,47)
    return tile
  }
  const floor=makeFloor()
  function stone(w,h,d){
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(floor,0,h*.756,w,h*.244)
    for(let i=0;i<45;i++){
      const p=(i*.623+time/(4000+(i%7)*430))%1
      const x=(.5+Math.sin(i*66)*.495+Math.sin(p*5+i)*.012)*w,y=(.79-p*.56)*h
      ctx.fillStyle='rgba(248,159,99,'+(.55*Math.sin(p*Math.PI))+')'
      ctx.fillRect(Math.floor(x),Math.floor(y),d*(1+i%2),d*(1+i%2))
    }
  }
  let meadow
  function grass(w,h,unit){
    if(!meadow){
      const id=LEVEL_1.map
      const result=ArenaArt.render(Terrain.MAPS[id].grid,0,themeOf(id),{lights:true,wrap:true})
      meadow=document.createElement('canvas')
      meadow.width=result.width;meadow.height=result.height
      meadow.getContext('2d').putImageData(new ImageData(result.data,result.width,result.height),0,0)
    }
    ctx.imageSmoothingEnabled=false
    const k=Math.max(w/meadow.width,h/meadow.height,unit/SIZE*Terrain.MAPS[LEVEL_1.map].w/meadow.width)
    ctx.drawImage(meadow,(w-meadow.width*k)/2,(h-meadow.height*k)/2,meadow.width*k,meadow.height*k)
  }
  function render(w,h,d,ref){
    ctx.clearRect(0,0,w,h)
    const isField=mode==='praderas', close=mode==='detalle'
    const {span,height,below}=bounds(models[0])
    // Mantener libres las etiquetas superiores y la corona completa al pie.
    const fit=h*.75/(height+below)
    const unit=close?Math.min(w*.417/span,h*.58/height,fit):isField?
      Math.min(w*.246/span,h*.39/Math.max(ref,height),worldScale(innerWidth,innerHeight,true,VIEW.windowK,true)*SIZE*d):
      Math.min(w*.312/span,w*.196,h*.58/Math.max(ref,height),fit)
    const base=isField?h*.73:Math.min(h*.825,h*.98-below*unit)
    if(isField)grass(w,h,unit)
    else stone(w,h,d)
    if(mode==='escala'){
      ctx.save()
      ctx.strokeStyle='#fbe7ce78';ctx.setLineDash([5*d,6*d])
      ctx.beginPath();ctx.moveTo(0,base-ref*unit);ctx.lineTo(w,base-ref*unit);ctx.stroke()
      ctx.restore()
    }
    if(!close)draw(hero,w*.5,base,unit,time+1800,facing?4:0)
    const pairs=isField?[[.165,.47,0],[.34,.585,1],[.105,.75,2],[.268,.9,3]]:[[close?.25:.19,base/h,0]]
    for(const [X,Y,j] of pairs){
      const offset=isField?Math.sin(time/770-j*1.65)*.028:0
      const x=Math.max((X+offset)*w,span*unit/2)
      for(let side=0;side<2;side++){
        const isCover=Boolean(side)!==flipped
        const dir=(Boolean(side)!==facing)?4:0
        draw(models[side],side?w-x:x,Math.min(h*Y,h*.98-below*unit),unit,time+j*163,dir,isCover)
      }
    }
  }
  const scene=$('scene')
  function tick(ms){
    requestAnimationFrame(tick)
    if($('cover').open||document.hidden||(!dirty&&(paused||ms-last<30)))return
    if(!paused)time+=Math.min(ms-last,80)
    last=ms
    const ref=measure()
    const d=Math.min(2,devicePixelRatio||1)
    const w=Math.round(scene.clientWidth*d),h=Math.round(scene.clientHeight*d)
    if(!w||!h)return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    render(w,h,d,ref)
    dirty=false
  }
  new ResizeObserver(()=>{dirty=true}).observe(scene)
  document.addEventListener('visibilitychange',()=>{dirty=true})
  sync();pause(paused)
  $('original').disabled=true
  const images=[...sheets,...armor,...elems.map(ratSheet),...Object.keys(FOE_KINDS).map(monsterSheet)]
  Promise.all([...images.map(i=>i.decode()),ashesSheet().decode().catch(()=>{})])
    .then(()=>{
      loaded=true;portraits();$('loading').hidden=true
      requestAnimationFrame(tick)
    }).catch(()=>{$('loading').textContent=t('No se pudieron cargar los modelos. Recargá la página para volver a intentar.','Não foi possível carregar os modelos. Recarregue a página para tentar novamente.','Échec du chargement des modèles. Rechargez la page pour réessayer.','Could not load the models. Reload the page to try again.','モデルを読み込めませんでした。ページを再読み込みしてください。')})
  poster.decode().then(()=>{$('original').disabled=false}).catch(()=>{$('original').textContent=t('Portada no disponible','Capa indisponível','Couverture indisponible','Cover unavailable','表紙を表示できません')})
}
