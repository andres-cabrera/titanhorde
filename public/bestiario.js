;(() => {
  // El idioma recibido solo se aplica a esta visita. No modifica la preferencia del juego.
  const query = new URLSearchParams(location.search)
  function language(value) {
    const code = (value || '').toLowerCase()
    if (code === 'pt-br') return 'pt'
    return ['es','pt','fr','en','ja'].includes(code) ? code : null
  }
  const requested = language(query.get('lang'))
  let code = requested
  if (!code) {
    try { code = language(localStorage.getItem('titanhorde.lang')) } catch { /* almacenamiento bloqueado */ }
  }
  const lang = code === 'pt' ? 'pt-BR' : code || 'es'
  const t = (es,pt,fr,en,ja) => ({es,'pt-BR':pt,fr,en,ja})[lang]
  const ui = {
    title:t('Bestiario','Bestiário','Bestiaire','Bestiary','魔物図鑑'),
    back:t('Volver al juego','Voltar ao jogo','Retour au jeu','Back to game','ゲームに戻る'),
    armor:t('Armadura','Armadura','Armure','Armor','鎧'),
    turn:t('Girar','Girar','Pivoter','Rotate','回転'),
    pause:t('Pausar','Pausar','Pause','Pause','一時停止'),
    play:t('Animar','Animar','Animer','Play','再生'),
    share:t('Copiar enlace','Copiar link','Copier le lien','Copy link','リンクをコピー'),
    copied:t('Copiado','Copiado','Lien copié','Copied','コピーしました'),
    link:t('Enlace de la comparación','Link da comparação','Lien de comparaison','Comparison link','比較用リンク'),
    paladin:t('Paladín','Paladino','Paladin','Paladin','パラディン'),
    shelved:t('Descartado por ahora','Descartado por enquanto','Écarté pour le moment','Shelved for now','現在は不使用'),
    all:t('Ver los cuatro','Ver os quatro','Voir les quatre','Show all four','4体を表示'),
    two:t('Comparar dos','Comparar dois','Comparer deux','Compare two','2体を比較'),
    choose:t('Elegí un modelo para {slot}','Escolha um modelo para {slot}','Choisissez un modèle pour {slot}','Choose a model for {slot}','{slot}のモデルを選択'),
    lineupHelp:t('Tocá una ficha para volver a comparar dos.','Toque em uma ficha para voltar a comparar dois modelos.','Sélectionnez une fiche pour comparer deux modèles.','Select a card to compare two models again.','カードを選ぶと2体の比較に戻ります。'),
    eclipseHelp:t('El Titán Eclipse aparece en las invasiones. Usá el botón Titán para compararlo con el clásico.',
      'O Titã Eclipse aparece nas invasões. Use o botão Titã para compará-lo com o clássico.',
      'Le Titan de l’Éclipse apparaît lors des invasions. Utilisez le bouton Titan pour le comparer au modèle classique.',
      'The Eclipse Titan appears during invasions. Use the Titan button to compare it with the classic model.',
      '侵攻時には蝕のタイタンが出現します。タイタンボタンで従来の姿と見比べられます。'),
    scaleHelp:t('La regla toma como unidad la altura del Paladín de frente. Todos los modelos de la escena comparten la misma escala. Las miniaturas se ajustan a su ficha.',
      'A régua usa como unidade a altura do Paladino de frente. Todos os modelos na cena estão na mesma escala. As miniaturas se ajustam às fichas.',
      'La règle prend pour unité la taille du Paladin vu de face. Les modèles de la scène sont à la même échelle. Les miniatures sont ajustées à leur fiche.',
      'Each mark represents the height of the Paladin facing forward. All models in the scene share one scale. Thumbnails are sized to fit their cards.',
      '目盛りの単位は正面を向いたパラディンの身長です。画面上のモデルはすべて同じ縮尺です。サムネイルはカードの大きさに合わせています。')
  }
  const data=[
    ['rat',t('Rata','Rato','Rat','Rat','ネズミ')],
    ['big',t('Rata grande','Rato grande','Grand rat','Large rat','大ネズミ')],
    ['elite',t('Rata élite','Rato de elite','Rat d’élite','Elite rat','エリートネズミ')],
    ['bat',t('Murciélago','Morcego','Chauve-souris','Bat','コウモリ')],
    ['slime',t('Slime','Slime','Slime','Slime','スライム')],
    ['mimic',t('Mímico','Mímico','Mimique','Mimic','ミミック')],
    ['copy',t('Copia Oscura','Cópia Sombria','Double obscur','Dark Copy','闇の分身')],
    ['echo',t('Eco Caído','Eco Caído','Écho déchu','Fallen Echo','堕ちた残響')],
    ['king',t('Soberano del Abismo','Soberano do Abismo','Souverain de l’Abîme','Abyssal Sovereign','深淵の王')],
    ['bridge',t('Titán invasor','Titã invasor','Titan envahisseur','Invading Titan','侵入したタイタン')],
    ['boss',t('Paladín Titán','Paladino Titã','Paladin titan','Titan Paladin','タイタンパラディン')]
  ]
  const names={
    PLAIN:t('Común','Comum','Normal','Plain','無属性'),
    FIRE:t('Fuego','Fogo','Feu','Fire','火'),
    WATER:t('Agua','Água','Eau','Water','水'),
    NATURE:t('Naturaleza','Natureza','Nature','Nature','自然'),
    LIGHTNING:t('Rayo','Raio','Foudre','Lightning','雷'),
    SHADOW:t('Oscuridad','Trevas','Ténèbres','Dark','闇')
  }
  const armorNames=t(
    ['Alba','Clásica','Aurora','Juramento','Sol Eterno','Sol Carmesí'],
    ['Alvorada','Clássica','Aurora','Juramento','Sol Eterno','Sol Carmesim'],
    ['Aube','Classique','Aurore','Serment','Soleil éternel','Soleil écarlate'],
    ['Dawn','Classic','Aurora','Oath','Eternal Sun','Crimson Sun'],
    ['夜明け','クラシック','暁','誓い','永遠の太陽','深紅の太陽'])
  // Solo la sección del Bestiario o una ficha conocida pueden ser destinos de la Wiki.
  // Conservamos la ficha de origen incluso si cambian los modelos seleccionados.
  const wiki = query.get('wiki')
  const context = requested ? {lang:requested} : {}
  if (wiki === 'bestiario' || data.some(([id])=>id===wiki)) {
    context.wiki = wiki
    context.lang = code || 'es'
    ui.back = wiki === 'bestiario'
      ? t('Volver a la Wiki','Voltar à Wiki','Retour au wiki','Back to wiki','Wikiに戻る')
      : t('Volver a la ficha','Voltar à ficha','Retour à la fiche','Back to entry','詳細に戻る')
  } else if (query.get('lobby')==='1') context.lobby = 1
  function setupBack(link) {
    if (context.wiki) link.href = './wiki/index.html?lang='+context.lang+'#'+context.wiki
    else if (context.lobby) link.addEventListener('click',event=>{
      if (!event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) markToLobby()
    })
  }
  let lineup=query.get('vista')==='cuatro'
  let eclipse=query.get('titan')!=='actual'
  document.title = ui.title+' · Titan Horde'
  document.documentElement.lang = lang
  document.querySelector('link[href*="styles.css"]').remove()
  const css = document.createElement('link')
  css.rel='stylesheet'
  css.href='./bestiario.css?v=3991'
  document.head.append(css)
  document.body.removeAttribute('class')
  document.body.innerHTML = `
  <main>
    <header><div class="brand"><img src="./assets/ui/icono-yelmo.png" alt="">TITAN HORDE</div><a id="backLink" href="./">← ${ui.back}</a></header>
    <h1>${ui.title}</h1>
    <div class="tools">
      <a class="cover-link" id="coverLink" href="?bestiario=1&vista=portada">${t('Oficial vs. Retro','Oficial vs. Retrô','Officiel vs Rétro','Official vs. Retro','正規版とレトロ版を比較')}</a><button id="lineup">${ui.all}</button><button id="skin"></button><button id="swap">⇄ ${t('Intercambiar','Trocar','Inverser','Swap','入れ替え')}</button>
      <label>${ui.armor} <select id="armor" aria-label="${t('Armadura del Paladín','Armadura do Paladino','Armure du Paladin','Paladin armor','パラディンの鎧')}"></select></label>
      <button id="turn">↻ ${ui.turn}</button>
      <button id="pause">Ⅱ ${ui.pause}</button>
      <button id="guide" aria-pressed="true">${t('Regla','Régua','Règle','Ruler','目盛り')}</button>
      <button id="share">${ui.share}</button>
    </div>
    <section id="arena" aria-label="${t('Comparación a escala','Comparação em escala','Comparaison à l’échelle','Comparison to scale','同じ縮尺で比較')}">
      <div id="scene"></div>
      <div id="group"><span>${data[6][1]}</span><span>${data[7][1]}</span><span>${ui.paladin}</span><span>${data[8][1]}</span><span>${data[9][1]}</span></div><div id="captions">
        <div class="slot" id="a"></div>
        <div class="ref"><small>${t('REFERENCIA','REFERÊNCIA','RÉFÉRENCE','REFERENCE','基準')}</small><strong>${ui.paladin}</strong></div>
        <div class="slot" id="b"></div>
      </div>
    </section>
    <div class="shelf"><h2>${t('Catálogo','Catálogo','Catalogue','Catalog','一覧')}</h2><span id="help"></span>
      <label>${t('Ratas','Ratos','Rats','Rats','ネズミ')} <select id="element" aria-label="${t('Elemento de las ratas','Elemento dos ratos','Élément des rats','Rat element','ネズミの属性')}"></select></label>
    </div>
    <div id="cards"></div>
    <footer>${ui.eclipseHelp} <br>${ui.scaleHelp}</footer>
  </main>`
  const $=id=>document.getElementById(id)
  setupBack($('backLink'))
  const canvas=dom.canvas
  canvas.removeAttribute('style')
  canvas.setAttribute('aria-label',t('Modelos animados a escala','Modelos animados em escala','Modèles animés à l’échelle','Animated models to scale','同じ縮尺で動くモデル'))
  $('scene').append(canvas)
  const getIndex=(key,d)=>{const n=data.findIndex(x=>x[0]===query.get(key));return n<0?d:n}
  const selected=[getIndex('a',6),getIndex('b',9)]
  const elems=[PLAIN,...ELEMENT_IDS]
  const variants=selected.map((_,i)=>elems.find(e=>e===query.get('el'+i))||PLAIN)
  for(const el of elems) $('element').add(new Option(names[el],el))
  armorNames.forEach((name,i)=>$('armor').add(new Option(name,i)))
  $('armor').value=/^[0-5]$/.test(query.get('arm'))?query.get('arm'):'5'
  let active=0,turn=0,paused=false,guide=true,sceneTime=1800,last=0,frame=0
  const spot={x:0,y:0}
  const hero=new Champion(KNIGHT.name,{...spot,level:1})
  const armor=Array.from({length:6},(_,i)=>{const im=new Image();im.src=sheetOf(i);return im})
  function build(index,el) {
    if(index<6) return new Foe(index,1,index<3?el:PLAIN,spot,index===0?null:data[index][0])
    const rank=index-6
    const opts=rank<3?{...DARK.waves[rank],copy:true}:index===9?{invader:true,scale:DEMO.invasion.scale}:{}
    const boss=new Boss(spot,0,opts)
    boss.rank=rank
    boss.eclipse=index===9 && eclipse
    return boss
  }
  const heights={}
  if(query.get('vista')==='portada'){
    const module=document.createElement('script')
    module.src='./bestiario-portada.js?v=3991'
    module.onload=()=>window.coverGallery({t,ui,context,setupBack,data:data.slice(0,6),elems,names,hero,armor,canvas,build,draw,measure})
    module.onerror=()=>location.replace('?'+new URLSearchParams({bestiario:1,...context}))
    document.querySelector('main').hidden=true
    document.head.append(module)
    return
  }
  let models=[], group=[]
  const caption=(id,element)=>data[id][1]+(id<3&&element!==PLAIN?' · '+names[element]:'')
  const slots=[$('a'),$('b')]
  slots.forEach((node,i)=>{
    node.innerHTML=`<small></small><div><button aria-label="${t('Anterior','Anterior','Précédent','Previous','前へ')}">‹</button><button class="choose"></button><button aria-label="${t('Siguiente','Próximo','Suivant','Next','次へ')}">›</button></div>`
     node.onclick=e=>{if(!e.target.closest('button')){active=i;refresh()}}
    const buttons=node.querySelectorAll('button')
    buttons.forEach((btn,j)=>btn.onclick=()=>{active=i;if(j!==1)selected[i]=(selected[i]+j-1+data.length)%data.length;refresh()})
  })
  const cards=data.map(([key,name],n)=>{
    const btn=document.createElement('button')
    btn.innerHTML='<canvas width="200" height="146"></canvas><span>'+name+'</span>'
    if(key==='boss')btn.appendChild(document.createElement('span')).textContent=ui.shelved
    btn.onclick=()=>{lineup=false;selected[active]=n;refresh()}
    $('cards').append(btn)
    return btn
  })
  function refresh(){
    group=[6,7,8,9].map(n=>build(n,PLAIN))
    document.body.classList.toggle('lineup',lineup)
    $('lineup').textContent=lineup?ui.two:ui.all
    $('skin').textContent=eclipse?t('Titán · Eclipse','Titã · Eclipse','Titan · Éclipse','Titan · Eclipse','タイタン・蝕'):t('Titán · Clásico','Titã · Clássico','Titan · Classique','Titan · Classic','タイタン・従来')
    $('skin').setAttribute('aria-pressed',eclipse)
    models=selected.map((n,i)=>build(n,variants[i]))
    slots.forEach((node,i)=>{
      node.querySelector('small').textContent=(i?'B':'A')+(i===active?' · '+t('SELECCIÓN','SELEÇÃO','SÉLECTION','SELECTED','選択中'):'')
      node.querySelector('.choose').textContent=caption(selected[i],variants[i])
      node.querySelector('.choose').setAttribute('aria-pressed',i===active)
      node.classList.toggle('active',i===active)
    })
    cards.forEach((btn,n)=>{btn.dataset.mark=selected.map((v,i)=>v===n?'AB'[i]:'').join('');btn.classList.toggle('selected',n===selected[active])})
    $('element').value=variants[active]
    $('help').textContent=lineup?ui.lineupHelp:ui.choose.replace('{slot}','AB'[active])
    const p=new URLSearchParams({bestiario:1,a:data[selected[0]][0],b:data[selected[1]][0],el0:variants[0],el1:variants[1],arm:$('armor').value,...context})
    if(lineup)p.set('vista','cuatro')
    p.set('titan',eclipse?'eclipse':'actual')
    const cover=new URLSearchParams({bestiario:1,vista:'portada',a:selected[active]<6?data[selected[active]][0]:'rat',el0:variants[active],arm:$('armor').value,...context})
    $('coverLink').href='?'+cover
    history.replaceState(null,'','?'+p)
    thumbs()
  }
  $('lineup').onclick=()=>{lineup=!lineup;refresh()}
  $('skin').onclick=()=>{eclipse=!eclipse;if(!lineup&&!selected.includes(9))selected[active]=9;refresh()}
  $('swap').onclick=()=>{selected.reverse();variants.reverse();refresh()}
  $('element').onchange=()=>{variants[active]=$('element').value;if(selected[active]>=3)selected[active]=0;refresh()}
  $('armor').onchange=refresh
  $('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'▶ '+ui.play:'Ⅱ '+ui.pause}
  $('guide').onclick=()=>{guide=!guide;$('guide').setAttribute('aria-pressed',guide)}
  $('turn').onclick=()=>{turn=(turn+1)%8}
  $('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('share').textContent=ui.copied;setTimeout(()=>$('share').textContent=ui.share,1500)}catch{prompt(ui.link,location.href)}}
  function draw(obj,x,feet,unit,time,dir,alternate){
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
      try{
        foePass='shadow'
        obj.draw('',view)
        if(alternate)alternate(obj,x,feet,unit,time)
        else{foePass='body';obj.draw('',view)}
      }finally{foePass='all'}
    }
    ctx.restore()
  }
  // Reservar altura para la punta de cada halo. La escala es común a todos
  // en la escena, aunque el tamaño de las fichas del catálogo sea fijo.
  const haloHeight=[1.6,1.78,1.87]
  function factor(m){
    if(m.invader)return m.drawK*(m.eclipse ? 2.15 : 1.88)
    if(m.copy)return m.drawK*haloHeight[m.rank]
    if(m.boss)return m.drawK*1.52
    if(m.kind==='rat')return m.size/SIZE*2.1
    return m.kind==='mimic' ? 3.15 : 2.38
  }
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
    if(!paused)sceneTime+=Math.min(ms-last,80)
    last=ms
    if(thumbDirty)paintThumbs()
    const reference=measure()
    const d=Math.min(2,devicePixelRatio||1)
    const w=Math.round($('scene').clientWidth*d),h=Math.round($('scene').clientHeight*d)
    if(!w || !h) return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    const size=Math.max(2.5,...(lineup?group:models).map(factor))
    const unit=Math.min(h*.85/size,w*(lineup ? (eclipse ? .27 : .25) : .385)/size)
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
      const pos=[.115,.305,.465,.63,eclipse ? .855 : .866]
      const actors=[group[0],group[1],hero,group[2],group[3]]
      actors.forEach((o,i)=>draw(o,w*pos[i],ground,unit,sceneTime,turn))
      return
    }
    draw(models[0],w*.195,ground,unit,sceneTime,turn)
    draw(hero,w*.50,ground,unit,sceneTime,turn)
    draw(models[1],w*.805,ground,unit,sceneTime,models[1].boss?(8-turn)%8:(turn+4)%8)
  }
  refresh()
  window.addEventListener('load',thumbs)
  const bosses=typeof BridgeTitan==='undefined'?[]:[BridgeTitan.sheet,...[0,1,2].map(BridgeTitan.guardSheet)]
  Promise.allSettled([...armor,...elems.map(ratSheet),...Object.keys(FOE_KINDS).map(monsterSheet),...bosses].filter(Boolean).map(img=>img.decode())).then(thumbs)
  requestAnimationFrame(tick)
})()
