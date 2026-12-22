'use strict'
;(()=>{
  const $=id=>document.getElementById(id)
  const language=$('language')
  const url=new URL(location.href)
  let lang=url.searchParams.get('lang')
  try{lang=lang||localStorage.getItem('titanhorde.wiki.language')||localStorage.getItem('titanhorde.lang')}catch{}
  if(lang?.toLowerCase()==='pt-br')lang='pt'
  if(!['es','pt','fr','en','ja'].includes(lang))lang='es'
  const keys=['rat','big','elite','bat','slime','mimic','copy','echo','king','bridge','boss']
  const group=i=>i<6?1:i<9?2:3
  const make=(tag,cls,txt)=>{
    const node=document.createElement(tag)
    if(cls)node.className=cls
    if(txt)node.textContent=txt
    return node
  }
  function sprite(i){
    const art=make('span','sprite')
    art.style.setProperty('--n',i)
    art.setAttribute('aria-hidden','true')
    return art
  }
  function start(){
    const t=window.codexText
    document.documentElement.lang=lang==='pt'?'pt-BR':lang
    language.value=lang
    language.setAttribute('aria-label',t.language)
    $('code').textContent=lang.toUpperCase()
    language.onchange=()=>{
      try{localStorage.setItem('titanhorde.wiki.language',language.value)}catch{}
      url.searchParams.set('lang',language.value)
      url.hash=location.hash
      location.href=url.href
    }
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t[el.dataset.t])
    document.querySelector('meta[name=description]').content=t.lead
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
    const viewer=(options={},wiki='bestiario')=>'../?'+new URLSearchParams({bestiario:1,...options,lang,wiki})
    $('compare').href=viewer()
    const search=$('search'),entry=$('entry')
    search.placeholder=t.search
    search.setAttribute('aria-label',t.search)
    entry.querySelector('.close').setAttribute('aria-label',t.back)
    let filter=0
    const buttons=t.filters.map((s,i)=>{
      const b=make('button','',s)
      b.onclick=()=>{filter=i;results()}
      $('filters').append(b)
      return b
    })
    const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
    function results(){
      const needle=norm(search.value)
      $('cards').replaceChildren()
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',filter===i))
      t.entries.forEach(([name],i)=>{
        if((filter&&group(i)!==filter)||!norm(name).includes(needle))return
        const card=make('a','card')
        card.href='#'+keys[i]
        card.dataset.id=keys[i]
        card.append(sprite(i),make('span','',name))
        $('cards').append(card)
      })
      $('empty').hidden=!!$('cards').childElementCount
      if(!needle&&!filter){
        const a=make('a','card compare')
        a.href=viewer({vista:'cuatro'})
        const icon=make('img')
        icon.alt='';icon.src='../assets/ui/icono-yelmo.png'
        a.append(icon,make('span','',t.lineup))
        $('cards').append(a)
      }
    }
    $('reset').onclick=()=>{search.value='';filter=0;results();search.focus()}
    search.oninput=results
    results()
    function showEntry(){
      const i=keys.indexOf(location.hash.slice(1))
      if(i===-1){entry.close();return}
      const [name,type,bio]=t.entries[i]
      $('figure').style.setProperty('--n',i)
      $('name').textContent=name
      $('family').textContent=t.filters[group(i)]
      $('type').textContent=type
      $('bio').textContent=bio
      const other=i===9?'king':i<6?(i===0?'big':'rat'):'bridge'
      $('inspect').href=viewer({a:keys[i],b:other,arm:5},keys[i])
      entry.showModal()
    }
    window.addEventListener('hashchange',showEntry)
    entry.onclose=()=>{
      if(keys.includes(location.hash.slice(1))){
        history.replaceState(null,'',location.pathname+location.search+'#bestiario')
        if(window.scrollY<100)$('bestiario').scrollIntoView()
      }
    }
    entry.onclick=e=>{if(e.target===entry)entry.close()}
    for(let i=6;i<9;i++){
      const a=make('a'), label=make('strong')
      a.href='#'+keys[i]
      label.append(make('small','',t.entries[i][1]),t.entries[i][0])
      a.append(sprite(i),label)
      $('trio').append(a)
    }
    const stages=[0,2,3,4,5], levels=[1,50,150,350,800]
    const ctx=$('hero').getContext('2d')
    const imgs=stages.map(stage=>{const img=new Image();img.src='../assets/champions/paladin-'+stage+'.png';return img})
    let active=0, frame=0
    function paint(){
      const img=imgs[active]
      if(!img.naturalWidth)return
      ctx.clearRect(0,0,84,78)
      ctx.drawImage(img,frame*84,156,84,78,0,0,84,78)
    }
    const armor=levels.map((level,i)=>{
      const b=make('button','','Lv. '+level)
      b.setAttribute('aria-label',t.sets[i]+' · '+t.level+' '+level)
      b.title=t.sets[i]
      b.onclick=()=>{
        active=i;paint()
        $('set').textContent=t.sets[i]
        $('ml').textContent=t.level+' '+level
        armor.forEach((a,k)=>a.setAttribute('aria-pressed',k===i))
      }
      imgs[i].onload=paint
      $('armor').append(b)
      return b
    })
    armor[0].click()
    let timer
    new IntersectionObserver(([item])=>{
      clearInterval(timer)
      if(item.isIntersecting&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        timer=setInterval(()=>{frame=(frame+1)%8;paint()},120)
      }
    }).observe($('hero'))
    const songs=[['Here They Come','Epic'],['Where We Used to Run','Prairie3'],['We Are in Troubles','Crisis']]
    songs.forEach(([title,original],i)=>{
      const track=make('article')
      track.append(make('div','kicker',t.songs[i]),make('h3','',title),make('small','',t.original+' · '+original))
      document.querySelector('.tracks').append(track)
    })
    showEntry()
  }
  if(lang==='es')start()
  else{
    const pack=make('script')
    pack.src='./'+lang+'.js?v=2'
    pack.onload=start
    pack.onerror=()=>{lang='es';start()}
    document.head.append(pack)
  }
})()
