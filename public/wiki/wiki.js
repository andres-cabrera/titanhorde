'use strict'
;(()=>{
  const $=id=>document.getElementById(id)
  const language=$('language')
  const url=new URL(location.href)
  let lang=url.searchParams.get('lang')
  try{lang=lang||localStorage.getItem('titanhorde.wiki.language')||localStorage.getItem('titanhorde.lang')}catch{}
  if(lang?.toLowerCase()==='pt-br')lang='pt'
  if(!['es','pt','fr','en','ja'].includes(lang))lang='es'
  // Los minutos indican cuándo se habilita cada aparición. El daño y la
  // vida son multiplicadores base de Praderas con respecto a la rata común.
  const creatures=Object.entries(MeadowBalance.species).flatMap(([kind,base],species)=>
    base.minutes.map((minute,rank)=>{
      const suffix=['','big','elite'][rank]
      const key=kind==='rat'?(suffix||kind):[kind,suffix].filter(Boolean).join('-')
      return {key,kind,rank,species,minute,...MeadowBalance.stats(kind,suffix)}
    })
  )
  const rankCount=creatures.length
  for(const element of ['FIRE','WATER','NATURE','LIGHTNING','SHADOW']){
    creatures.push({key:'rat-'+element.toLowerCase(),kind:'rat',rank:0,species:0,element})
  }
  const bossStart=creatures.length
  const keys=[...creatures.map(m=>m.key),'copy','echo','king','bridge','boss']
  const group=i=>i<rankCount?1:i<bossStart?4:i<bossStart+3?2:3
  const time=i=>String(creatures[i].minute).padStart(2,'0')+':00'
  const make=(tag,cls,txt)=>{
    const node=document.createElement(tag)
    if(cls)node.className=cls
    if(txt)node.textContent=txt
    return node
  }
  // Las imágenes fijas de respaldo tienen seis columnas de criaturas.
  // En la tercera estaba la antigua rata de aro rojo. Usamos la rata común
  // y superponemos el mismo fotograma de brasas para los cuatro élites.
  function setSprite(art,i){
    const m=creatures[i]
    art.classList.toggle('creature',!!m)
    art.dataset.index=i
    art.dataset.rank=m?.rank??''
    art.dataset.kind=m?.kind||''
    art.dataset.element=m?.element||''
    if(m?.element){
      const row=CreatureArt.row('rat',m.element)
      art.style.setProperty('--element-row',(row*20)+'%')
      art.style.setProperty('--element-retro','url(../assets/foes/rat-'+m.element.toLowerCase()+'.png)')
    }
    const column=m?[0,3,4,5][m.species]:6+i-bossStart
    art.style.setProperty('--n',column)
  }
  function sprite(i){
    const art=make('span','sprite')
    setSprite(art,i)
    art.setAttribute('aria-hidden','true')
    return art
  }
  function arrivals(t){
    const table=$('arrivals')
    const row=table.createTHead().insertRow()
    for(const text of [t.filters[1],...t.entries.slice(0,3).map(e=>e[1])]){
      const th=make('th','',text)
      th.scope='col'
      row.append(th)
    }
    const body=table.createTBody()
    creatures.slice(0,rankCount).forEach(({rank,key},i)=>{
      if(rank===0){
        const th=make('th','',t.entries[i][0])
        th.scope='row'
        body.insertRow().append(th)
      }
      const a=make('a','',time(i))
      a.href='#'+key
      a.setAttribute('aria-label',t.entries[i][0]+' · '+time(i))
      body.lastChild.insertCell().append(a)
    })
    for(const key of ['copy','echo',null,'king']){
      const [name,when]=key?t.entries[keys.indexOf(key)]:[t.mixed,'14:00']
      const li=make('li'), label=make(key?'a':'span','',name)
      if(key)label.href='#'+key
      li.append(make('strong','',when),label)
      $('milestones').append(li)
    }
  }
  function formatPower(t,profile){
    const value=n=>n.toLocaleString(lang,{maximumFractionDigits:2})
    return t.power.replace('{hp}',value(profile.hp)).replace('{dmg}',value(profile.dmg))
  }
  function statLines(t,m){
    const vsRat=formatPower(t,m)
    if(m.rank!==2)return [make('strong','',vsRat),make('small','',t.base)]
    const lines=[make('strong','elite-value',formatPower(t,MeadowBalance.elite)),make('small','',t.eliteBase)]
    if(m.kind!=='rat')lines.push(make('small','rat-value',t.vsRat.replace('{power}',vsRat)))
    return lines
  }
  function start(){
    const t=window.codexText
    const zoneCopy={"es":["Zonas","Algunas zonas están en desarrollo. Esta lista alfabética no indica el orden de la aventura ni su disponibilidad actual."],"en":["Zones","Some zones are in development. This alphabetical list does not indicate the order of the adventure or current availability."],"pt":["Zonas","Algumas zonas estão em desenvolvimento. Esta lista alfabética não indica a ordem da aventura nem a disponibilidade atual."],"fr":["Zones","Certaines zones sont en cours de développement. Cette liste alphabétique n’indique ni l’ordre de l’aventure ni leur disponibilité actuelle."],"ja":["エリア","一部のエリアは開発中です。このアルファベット順の一覧は、冒険の進行順や現在の利用可否を示すものではありません。"]}
    ;[t.zones,t.zonesNote]=zoneCopy[lang]||zoneCopy.es
    document.documentElement.lang=lang==='pt'?'pt-BR':lang
    language.value=lang
    language.setAttribute('aria-label',t.language)
    $('code').textContent=lang.toUpperCase()
    arrivals(t)
    $('elite-rule').append(make('strong','elite-value',t.entries[2][1]+' · '+formatPower(t,MeadowBalance.elite)),make('span','',t.eliteBase))
    language.onchange=()=>{
      try{localStorage.setItem('titanhorde.wiki.language',language.value)}catch{}
      url.searchParams.set('lang',language.value)
      url.hash=location.hash
      location.href=url.href
    }
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t[el.dataset.t])
    document.querySelector('meta[name=description]').content=[t.bestiary,t.characters,t.zones,t.music].join(' · ')+' — Titan Horde'
    document.querySelectorAll('#chapter p').forEach((el,i)=>el.textContent=t.chronicle[i])
    $('read').onclick=()=>{
      const expanded=$('chapter').hidden
      $('chapter').hidden=!expanded
      $('read').setAttribute('aria-expanded',expanded)
      $('read').firstChild.textContent=expanded?t.less:t.more
      if(!expanded && $('historia').getBoundingClientRect().top<0)$('historia').scrollIntoView({block:'start'})
    }
    for(let i=1;i<=31;i++){
      const ember=make('i')
      Object.assign(ember.style,{left:32+i*37%67+'%',animationDuration:5+i%5+'s',animationDelay:-i*.712+'s'})
      $('sparks').append(ember)
    }
    // El destino de regreso es una clave de la guía, nunca una URL.
    const viewer=(options={},wiki='bestiario')=>'../play/?'+new URLSearchParams({bestiario:1,...options,lang,wiki})
    function compareCreature(id,mode,origin){
      const options={vista:'portada',a:id,modo:mode}
      if(document.body.dataset.style==='cover')options.lado='izq'
      return viewer(options,origin)
    }
    // Esta preferencia solo afecta a la wiki y al enlace directo de la demo.
    const styles=document.querySelectorAll('[data-look]')
    function selectStyle(look){
      const retro=look==='retro'
      document.body.dataset.style=retro?'retro':'cover'
      $('compare').href=compareCreature('rat','detalle')
      styles.forEach(b=>b.setAttribute('aria-pressed',b.dataset.look===document.body.dataset.style))
      $('demo').href=retro?'../play/?demo=1':'../play/?demo=cover'
      $('demo-name').textContent=retro?t.demoRetro:t.demoCover
    }
    let initial='cover'
    try{initial=sessionStorage.getItem('titanhorde.wiki.style')||initial}catch{}
    selectStyle(initial)
    styles.forEach(b=>b.onclick=()=>{
      selectStyle(b.dataset.look)
      try{sessionStorage.setItem('titanhorde.wiki.style',b.dataset.look)}catch{}
    })
    const search=$('search'),entry=$('entry')
    search.placeholder=t.search
    search.setAttribute('aria-label',t.search)
    entry.querySelector('.close').setAttribute('aria-label',t.back)
    let motion
    let filter=0
    const buttons=t.filters.map((s,i)=>{
      const b=make('button','',s)
      b.onclick=()=>{filter=i;results()}
      $('filters').append(b)
      return b
    })
    const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
    const [ring,bell,guide,archive]={
      es:['Aro del Abismo','Péndulo','En BOSSFIGHT, elegí un diseño del Berserker. En Jugar duelo controlás al Paladín de nivel 60. En Ver duelo juega solo. Ambos diseños comparten ataques, avisos y dificultad. El titán se enfurece al 66 % y al 33 % de vida.','Archivo de diseño · Eclipse fue el modelo original. Sol Partido fue otra propuesta. Ninguno está en el selector de esta versión.'],
      en:['Abyss ring','Pendulum','Choose a Berserker design in BOSSFIGHT. Play the duel as a level 60 Paladin or watch it play out automatically. Both designs share attacks, warnings and difficulty. The titan enrages at 66% and 33% health.','Design archive · Eclipse was the original model. Sol Partido was another concept. Neither is selectable in this version.'],
      pt:['Aro do Abismo','Pêndulo','Escolha um visual do Berserker em BOSSFIGHT. Controle o Paladino de nível 60 ou assista ao duelo automático. Os ataques, os avisos e a dificuldade são iguais. O titã entra em fúria com 66% e 33% de vida.','Arquivo de design · Eclipse foi o modelo original. Sol Partido foi outra proposta. Nenhum dos dois está disponível nesta versão.'],
      fr:['Anneau des Abysses','Pendule','Dans BOSSFIGHT, choisissez une apparence du Berserker. Incarnez le Paladin de niveau 60 ou regardez le duel automatique. Les attaques, les avertissements et la difficulté restent identiques. Le titan entre en rage à 66 % et à 33 % de vie.','Archives · Eclipse était le modèle original. Sol Partido était une autre proposition. Aucun des deux ne figure dans la sélection de cette version.'],
      ja:['深淵の輪','振り子','BOSSFIGHTでバーサーカーの姿を選び、レベル60のパラディンを操作するか、自動戦闘を観戦できます。どちらも攻撃、予兆、難易度は同じです。巨人は残りHPが66%と33%になると激怒します。','デザイン資料 · 初期モデルはEclipseで、別案にはSol Partidoがありました。このバージョンではどちらも選択できません。']
    }[lang]
    const duel=make('article','chapter')
    duel.id='berserker'
    duel.style.marginTop='2rem'
    const lineup=make('div')
    Object.assign(lineup.style,{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:'13px',maxWidth:'730px'})
    const variants=[['Fauces',ring,'b'],['La Última Campana',bell,'c']]
    for(const [name,feature,id] of variants){
      const card=make(id==='b'?'div':'button',id==='b'?'card duelCard legacy-card':'card duelCard')
      if(id==='c')card.type='button'
      if(id==='c'){
        const img=make('img'),wrap=make('span','duelPose')
        wrap.dataset.duelIndex='1'
        wrap.append(img)
        img.alt=''
        img.loading='lazy'
        img.src='../assets/berserker/'+id+'-portrait.png?v=40501'
        Object.assign(img.style,{width:'100%',maxWidth:'224px',aspectRatio:'1',objectFit:'contain',imageRendering:'pixelated'})
        card.append(wrap)
      }
      card.append(make('strong','',name),make('small','',feature),make('small','',id==='b'?t.unavailable:t.active))
      lineup.append(card)
    }
    duel.append(make('div','kicker','BOSSFIGHT · v0.40.8 Alpha'),make('h3','','Berserker'),make('p','',t.guide),lineup,make('p','by',archive))
    $('bestiario').append(duel)
    const duelTerms=norm('BOSSFIGHT Berserker Eclipse Sol Partido '+variants.map(([name])=>name).join(' '))
    function results(){
      const needle=norm(search.value)
      $('cards').replaceChildren()
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',filter===i))
      // Las claves de las fichas retiradas se conservan solo como compatibilidad
      // para enlaces antiguos. Las invasiones se presentan en una ficha de concepto.
      t.entries.slice(0,bossStart).forEach(([name],i)=>{
        if((filter&&group(i)!==filter)||!norm(name+' '+t.entries[i][1]).includes(needle))return
        const card=make('a','card')
        card.href='#'+keys[i]
        card.dataset.id=keys[i]
        const label=make('span','',name)
        if(i<rankCount)label.append(make('small','',time(i)))
        else if(creatures[i]?.element)label.append(make('small','',t.entries[i][1]))
        card.append(sprite(i),label)
        $('cards').append(card)
      })
      if((filter===0||filter===2)&&norm('Northern '+t.filters[2]).includes(needle)){
        const card=make('a','card legacy-card')
        card.href='#praderas'
        card.append(make('span','','Northern'),make('small','edition-note',t.inDevelopment))
        $('cards').append(card)
      }
      duel.hidden=(filter!==0&&filter!==3)||!duelTerms.includes(needle)
      $('empty').hidden=!duel.hidden||!!$('cards').childElementCount
      motion?.refresh()
    }
    $('reset').onclick=()=>{search.value='';filter=0;results();search.focus()}
    search.oninput=results
    results()
    function showEntry(){
      const i=keys.indexOf(location.hash.slice(1))
      if(i>=bossStart){
        const target=['invasion-1','invasion-2','invasion-3','praderas','praderas'][i-bossStart]
        history.replaceState(null,'',location.pathname+location.search+'#'+target)
        entry.close()
        $(target)?.scrollIntoView({block:'start'})
        return
      }
      if(i===-1){entry.close();return}
      const [name,type,bio]=t.entries[i]
      $('figure').parentElement.hidden=false
      setSprite($('figure'),i)
      $('name').textContent=name
      $('family').textContent=t.filters[group(i)]
      $('type').textContent=i<rankCount?[t.map,time(i),type].join(' · '):type
      $('stats').hidden=i>=rankCount
      if(i<rankCount){
        $('stats').replaceChildren(...statLines(t,creatures[i]))
      }
      $('bio').textContent=bio
      const m=creatures[i]
      $('inspect').hidden=false
      $('inspect').href=m?.element?viewer({vista:'portada',a:'rat',el0:m.element,modo:'escala'},keys[i]):compareCreature(keys[i],'escala',keys[i])
      $('inspect').textContent=t.compareStyles
      entry.showModal()
      motion?.detail(i)
    }
    window.addEventListener('hashchange',showEntry)
    entry.onclose=()=>{
      if(keys.includes(location.hash.slice(1))){
        history.replaceState(null,'',location.pathname+location.search+'#bestiario')
        if(window.scrollY<100)$('bestiario').scrollIntoView()
      }
    }
    entry.onclick=e=>{if(e.target===entry)entry.close()}
    $('trio').replaceChildren()
    for(let i=bossStart;i<bossStart+3;i++){
      const phase=make('li','invasion-phase')
      phase.id='invasion-'+(i-bossStart+1)
      phase.append(make('small','',t.entries[i][1]),make('strong','',t.entries[i][0]))
      $('trio').append(phase)
    }
    const levels=[1,50,150,350,800]
    $('armor').setAttribute('aria-label',t.armory)
    levels.forEach((level,i)=>{
      const row=make('li'),name=make('span','',t.sets[i]),value=make('small','',t.level+' '+level)
      row.append(name,value)
      $('armor').append(row)
    })
    if(typeof wikiMotion==='function'&&'IntersectionObserver' in window)motion=wikiMotion(lang,entry,()=>{},creatures)
    // En el orden de la lista oficial de Andresoft Games. Cada tema enlaza también a la obra de PeriTune.
    const playlist=new URL($('playlist').href).searchParams.get('list')
    const songs=[
      ['Before the Storm','2:07','JDMe3B1OK4M','Epic','2015/05/04/epic1/'],
      ['Where We Used to Run','2:39','JVfNcDig3CY','Prairie3','2018/01/26/prairie3/'],
      ['Here They Come','3:18','l0Mv6ExhTDQ','EpicBattle','2020/08/28/epicbattle/'],
      ['We Are in Troubles (Crisis)','2:57','S6m287HYTog','Crisis','2015/09/04/crisis/'],
      ['The Sands Never Sleep','3:40','o2lWCXmjOAg','Raid_Ethnic','2019/06/12/raid_ethnic/'],
      ['Where We Used to Run at Night','2:27','VxeXeADZAUE','Prairie4','2019/03/01/prairie4/'],
      ['Another Journey, Just You and Me','2:20','ivo8BwOHN0I','BattleField','2016/01/06/battlefield/'],
      ['We Die Tomorrow!','3:07','rP47QbwbVDM','Raid_FolkMetal','2019/08/26/raid_folkmetal/'],
      ['Just a Little Longer…','2:51','1z2xMf3F_jo','Raid3','2016/09/16/raid3/'],
      ['This Castle Looks Familiar…','2:48','z-rDbOpTiPA','Gothic_Dark','2017/01/16/gothic_dark/'],
      ['This Castle Looks Familiar (I Remember Now)','3:43','PQWo2KbbdIk','Havoc','2018/08/01/havoc/'],
      ['Memory of the Waters','4:12','XN-w3vV1pmU','BattleField3','2017/05/14/battlefield3/'],
      ['The Abyss','2:41','_H5hx-iLGtg','BattleField4','2019/02/15/battlefield4/'],
      ['So This Is How It Ends','3:13','_oxwfsInNoQ','Demise','2018/11/06/demise/'],
    ]
    const tracks=document.querySelector('.tracks')
    tracks.style.setProperty('--track-rows',Math.ceil(songs.length/2))
    const total=songs.reduce((sum,[,duration])=>{
      const [minutes,seconds]=duration.split(':').map(Number)
      return sum+minutes*60+seconds
    },0)
    const count=t.count.replace('{n}',songs.length)
    const runtime=Math.floor(total/60)+':'+String(total%60).padStart(2,'0')
    document.querySelector('.runtime').textContent=count+' · '+runtime
    songs.forEach(([title,duration,id,original,source],i)=>{
      const track=make('li'),watch=make(id?'a':'div','watch'),credit=make('a','source',t.original+' · '+original)
      if(id)watch.href='https://www.youtube.com/watch?'+new URLSearchParams({v:id,list:playlist,index:i+1})
      if(id)watch.setAttribute('aria-label',t.listen+' · '+(i+1)+'. '+title)
      watch.append(make('span','track-no',String(i+1).padStart(2,'0')),make('strong','',title),make('span','time',duration))
      credit.href='https://peritune.com/blog/'+source
      credit.setAttribute('aria-label',t.original+' · '+original+' — PeriTune')
      for(const a of (id?[watch,credit]:[credit])){a.rel='noopener noreferrer';a.target='_blank'}
      track.append(watch,credit)
      tracks.append(track)
    })
    showEntry()
    const section=$(location.hash.slice(1))
    if(section)requestAnimationFrame(()=>section.scrollIntoView({behavior:'instant'}))
  }
  if(lang==='es')start()
  else{
    const pack=make('script')
    switch(lang){
      case 'en':pack.src='./en.js?v=40840-invasions1';break
      case 'pt':pack.src='./pt.js?v=40840-invasions1';break
      case 'fr':pack.src='./fr.js?v=40840-invasions1';break
      case 'ja':pack.src='./ja.js?v=40840-invasions1';break
      default:lang='es';start();return
    }
    pack.onload=start
    pack.onerror=()=>{lang='es';start()}
    document.head.append(pack)
  }
})()


