// Nueva partida empieza en la plaza. Praderas y los dos desafíos conservan su propio arranque.
globalThis.Town=(()=>{
    'use strict'
    const labels={
        es:['Pueblo','Menú','Portal','Praderas','Portal de expediciones','Modo AFK','En mantenimiento','Volver','Jugar','Ver demo','Salir a Praderas','Camino sur','Control manual','Automático','Tocá para caminar o hablar','WASD para caminar · E para hablar','Volver a la plaza','Cargando…','Reintentar'],
        en:['Village','Menu','Portal','Meadows','Expedition portal','AFK mode','Under maintenance','Back','Play','Watch','Enter Meadows','South road','Manual','Automatic','Tap to walk or talk','WASD to move · E to talk','Back to the square','Loading…','Try again'],
        pt:['Vila','Menu','Portal','Pradarias','Portal de expedições','Modo AFK','Em manutenção','Voltar','Jogar','Assistir','Ir às Pradarias','Caminho sul','Manual','Automático','Toque para andar ou conversar','WASD para andar · E para falar','Voltar à praça','Carregando…','Tentar de novo'],
        fr:['Village','Menu','Portail','Prairies','Portail des expéditions','Mode AFK','En maintenance','Retour','Jouer','Regarder','Aller aux Prairies','Route du sud','Manuel','Automatique','Touchez pour marcher ou parler','WASD pour marcher · E pour parler','Retour à la place','Chargement…','Réessayer'],
        ja:['むら','メニュー','ポータル','草原','遠征ポータル','放置モード','メンテナンス中','戻る','プレイ','見学','草原へ進む','みなみの道','手動','自動','タップで移動や会話','移動 WASD・会話 E','広場に戻る','読み込み中…','再試行']
    }
    const allowed=['single','berserker','berserker-auto','demo','demoplay']
    let active=false
    function enter(eq) {
        if(active||globalThis.PhoneView?.blocked)return
        const lang=typeof I18n!=='undefined'?I18n.lang:'es'
        const [town,menu,north,south,gate,afk,maintenance,back,play,watch,leave,road,manual,auto,touch,keys,returnTown,loading,retry]=labels[lang]||labels.es
        const model=TownWorld.world(eq.arrival), held=new Set()
        const ctrl=new AbortController()
        const listen=(el,name,fn,capture=false)=>el.addEventListener(name,fn,{signal:ctrl.signal,capture})
        const reduced=matchMedia('(prefers-reduced-motion: reduce)')
        const root=document.createElement('dialog')
        root.id='town'
        root.setAttribute('aria-label',town)
        function add(tag,cls,parent=root,text=''){
            const el=document.createElement(tag)
            el.className=cls
            if(tag==='button')el.type='button'
            if(text)el.textContent=text
            parent.append(el)
            return el
        }
        const canvas=add('canvas','v-ground')
        canvas.tabIndex=0
        const g=canvas.getContext('2d',{alpha:false})
        const corner=add('div','v-corner')
        const crest=add('img','',corner)
        crest.src='./assets/ui/icono-arbol.png'
        crest.alt=''
        add('span','',corner,town)
        const actions=add('div','v-actions')
        // El mismo interruptor maestro de Lobby/combate: el ambiente también
        // se silencia, pero los tres niveles de volumen quedan intactos.
        const mute=add('button','v-sound',actions)
        const mixer=globalThis.Sound
        const [soundLabel,enableSound,disableSound]=({
            es:['Sonido (M)','Activar sonido (M)','Silenciar sonido (M)'],
            en:['Sound (M)','Unmute (M)','Mute (M)'],
            pt:['Som (M)','Ativar som (M)','Silenciar som (M)'],
            fr:['Son (M)','Activer le son (M)','Couper le son (M)'],
            ja:['サウンド (M)','サウンドオン (M)','サウンドオフ (M)']
        })[lang]||['Sound (M)','Unmute (M)','Mute (M)']
        mute.hidden=!mixer
        if(mixer){
            const paintMuted=muted=>{
                mute.textContent=muted?'🔇':'🔊'
                mute.setAttribute('aria-pressed',String(!muted))
                mute.setAttribute('aria-label',soundLabel)
                mute.title=muted?enableSound:disableSound
            }
            paintMuted(mixer.muted)
            const unsubscribe=mixer.onChange(paintMuted)
            if(typeof unsubscribe==='function')ctrl.signal.addEventListener('abort',unsubscribe,{once:true})
            mute.onclick=()=>mixer.toggle()
        }
        const full=add('button','v-full',actions)
        full.hidden=true
        full.dataset.fullscreen=''
        full.onclick=()=>eq.fullscreen?.toggle()
        const notice=add('div','v-display',root)
        notice.hidden=true
        notice.dataset.displayMessage=''
        notice.setAttribute('role','status')
        const quit=add('button','v-quit',actions,menu)
        quit.onclick=()=>finish()
        const hint=add('div','v-help',root,matchMedia('(pointer: coarse)').matches?touch:keys)
        canvas.setAttribute('aria-label',hint.textContent)
        const balloon=add('div','v-say')
        balloon.hidden=true
        const markers={}
        for(const key of ['portal','meadow']) {
            const btn=markers[key]=add('button','v-way v-'+key,root,key==='portal'?north:south)
            btn.onclick=()=>{canvas.focus();model.travel(key);hint.hidden=true}
        }
        const veil=add('div','v-veil')
        veil.hidden=true
        const box=add('section','v-box',veil)
        box.setAttribute('role','group')
        box.setAttribute('aria-labelledby','v-title')
        const title=add('h2','',box)
        title.id='v-title'
        const guide=add('div','v-guide',box)
        const copy=globalThis.expeditionText(lang)
        const [challenge,field,roll,skill,choose]={
            es:['Derrotá al Berserker. Salí de las zonas rojas antes del golpe.','Sobreviví 15 minutos y derrotá al último reflejo. Recogé cristales para subir de nivel y elegí mejoras.','Rodá para esquivar sin recibir daño.','Activá tu habilidad de clase cuando se cargue.','Elegí una expedición'],
            en:['Defeat the Berserker. Leave red zones before impact.','Survive 15 minutes and defeat the final reflection. Collect crystals to level up and choose upgrades.','Roll to dodge damage.','Use your class skill when charged.','Choose an expedition'],
            pt:['Derrote o Berserker. Saia das áreas vermelhas antes do golpe.','Sobreviva 15 minutos e derrote o último reflexo. Colete cristais para subir de nível e escolha melhorias.','Role para evitar dano.','Use a habilidade de classe quando carregar.','Escolha uma expedição'],
            fr:['Vaincs le Berserker. Sors des zones rouges avant la frappe.','Survis 15 minutes et bats le dernier reflet. Collecte les cristaux et choisis tes améliorations.','Roule pour éviter les dégâts.','Active ta compétence une fois chargée.','Choisis une expédition'],
            ja:['赤い範囲を避けてバーサーカーを倒そう。','結晶を集めて強化し、15分生き残り、最後の分身を倒そう。','転がって回避。','チャージ後にスキル発動。','遠征を選択']
        }[lang]||[]
        function instructions(key){
            guide.replaceChildren()
            box.dataset.mode=key
            veil.scrollTop=0
            const boss=key==='boss', meadow=key==='meadow'
            if(key==='portal')return add('p','v-goal',guide,choose)
            if(boss)add('strong','v-boss-name',guide,'La Última Campana · '+copy.difficulty)
            add('p','v-goal',guide,boss?challenge:meadow?field:copy.goal)
            const pad=matchMedia('(pointer: coarse)').matches
            for(const [keycap,detail] of [
                [pad?copy.drag:'WASD · LS',copy.move],
                [pad?'🌀':'Shift · A',boss?copy.dodge:meadow?roll:copy.abyssDodge],
                [pad?'⚡':copy.space+' · X',boss?copy.skill:meadow?skill:copy.abyssSkill]
            ]){
                const row=add('div','v-command',guide)
                const [keyboard, controller]=pad?[keycap]:keycap.split(' · ')
                const keyBox=add('kbd','',row,keyboard)
                if(controller) add('small','v-pad-key',keyBox,'🎮 '+controller)
                add('span','',row,detail)
            }
        }
        const options=add('div','v-options',box)
        const ret=add('button','v-back',box)
        const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
        let slow=0,compact=false,bubbleHalf=0,mode='',raf=0,last=0,paint=0,cam,w,h,pixel,until=0,dirHeld=0,drag=null,stick=null
        function reset(){
            held.clear();drag=null;stick=null;last=0
            globalThis.Mando?.reset()
        }
        let closing=false, cancelWarm=()=>{}
        function finish(target){
            if(closing||ctrl.signal.aborted||target&&!allowed.includes(target))return
            if (globalThis.PhoneView?.blocked && target) return
            const commit=()=>finishNow(target)
            closing=true
            reset()
            if(globalThis.GateTransition) {
                if(!GateTransition.run(commit))closing=false
            }else commit()
        }
        function finishNow(target){
            if(ctrl.signal.aborted)return
            // Si cambia la orientación antes de abrir, seguir en el Pueblo.
            if(target&&globalThis.PhoneView?.blocked){closing=false;return}
            cancelAnimationFrame(raf)
            cancelWarm()
            reset()
            ctrl.abort()
            active=false
            root.close()
            root.remove()
            if(target)eq.launch(target)
            else {
                globalThis.Sound?.music?.play?.('menu')
                eq.resume()
            }
        }
        function dismiss(){
            if(closing)return
            if(mode==='boss'||mode==='abyss')panel('portal')
            else if(mode)panel('')
            else if(model.focus)model.talk(null)
            else finish()
        }
        ret.onclick=dismiss
        veil.onclick=e=>{if(e.target===veil)dismiss()}
        function item(icon,name,detail,action) {
            const btn=add('button','v-option v-'+icon,options)
            const img=add('img','',btn)
            img.src='./assets/ui/icono-'+icon+'.png'
            img.alt=''
            const col=add('span','',btn)
            add('strong','',col,name)
            add('small','',col,detail)
            if(!action)btn.disabled=true
            else btn.onclick=action
            return btn
        }
        let panelIn=null
        function panel(key) {
            const switching=!!mode
            panelIn?.cancel()
            mode=key
            reset()
            model.talk(null)
            options.replaceChildren()
            hint.hidden=balloon.hidden=true
            veil.hidden=!key
            for(const el of [canvas,actions,...Object.values(markers)])el.inert=!!key
            if(!key){canvas.focus();return}
            instructions(key)
            ret.textContent=key==='abyss'||key==='boss'?back:returnTown
            title.textContent=key==='portal'?gate:key==='meadow'?road:key==='boss'?'BOSSFIGHT':'DEMO · ABYSS'
            const boss='La Última Campana'
            if(key==='portal'){
                item('espadas','BOSSFIGHT',boss,()=>panel('boss'))
                item('yelmo','DEMO · ABYSS','15 min · '+play+' / '+watch,()=>panel('abyss'))
                item('afk',afk,maintenance)
            }else if(key==='meadow'){
                item('arbol',leave,'15 min',()=>finish('single'))
            }else{
                const duel=key==='boss'
                if(duel)globalThis.Sound?.music?.prepareDuel?.()
                const launch=target=>async()=>{
                    if(duel&&!ABCArt.ready()){
                        title.textContent=loading
                        await ABCArt.choose('c').catch(()=>{})
                        if(ctrl.signal.aborted||mode!==key)return
                        if(!ABCArt.ready()){title.textContent=retry;return}
                    }
                    finish(target)
                }
                item(duel?'espadas':'yelmo',play,manual,launch(duel?'berserker':'demoplay'))
                item('arbol',watch,auto,launch(duel?'berserker-auto':'demo'))
            }
            options.firstChild.focus({preventScroll:true})
            if(!reduced.matches && box.animate) {
                panelIn=box.animate([
                    {opacity:switching ? 0.45 : 1,transform:'translateY(5px)'},
                    {opacity:1,transform:'translateY(0)'}
                ],{duration:160,easing:'ease-out'})
            }
        }
        function cycle(axis) {
            const list=Array.from(box.querySelectorAll('button:enabled'))
            list[(list.indexOf(document.activeElement)+axis+list.length)%list.length].focus()
        }
        function talk(person){
            model.talk(person)
            until=model.time+4
            hint.hidden=true
        }
        function interact() {
            if(mode){if(box.contains(document.activeElement))document.activeElement.click();return}
            if(model.focus)return model.talk(null)
            for(const [key,p] of Object.entries(TownWorld.exits)){
                if(TownWorld.distance(model.player,p)<21)return panel(key)
            }
            const person=model.nearest(28)
            if(person)talk(person)
        }
        function keyEvent(e) {
            e.stopImmediatePropagation()
            if(closing){e.preventDefault();return}
            const k=e.key.toLowerCase()
            if(e.type==='keyup'){held.delete(k);return}
            if(k==='tab')return
            if(k==='m'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
                e.preventDefault()
                if(!e.repeat)mixer?.toggle()
                return
            }
            if((k==='enter'||k===' ')&&e.target.tagName==='BUTTON')return
            if(!['w','s','a','d','z','q','arrowup','arrowdown','arrowright','arrowleft','e',' ','enter','escape'].includes(k))return
            e.preventDefault()
            if(e.repeat)return
            if(k==='escape')return dismiss()
            if(k==='e'||k===' '||k==='enter')return interact()
            if(mode)return cycle(['w','z','a','q','arrowup','arrowleft'].includes(k)?-1:1)
            held.add(k)
            hint.hidden=true
            canvas.focus()
        }
        listen(window,'keydown',keyEvent,true)
        listen(window,'keyup',keyEvent,true)
        listen(root,'cancel',e=>{e.preventDefault();dismiss()})
        listen(root,'close',()=>finish())
        listen(window,'blur',reset)
        listen(document,'visibilitychange',reset)
        listen(canvas,'pointerdown',e=>{
            if(mode||!e.isPrimary||e.button!==0)return
            canvas.setPointerCapture(e.pointerId)
            drag={id:e.pointerId,x:e.clientX,y:e.clientY}
            canvas.focus()
            hint.hidden=true
        })
        listen(canvas,'pointermove',e=>{
            if(e.pointerId!==drag?.id)return
            const dx=e.clientX-drag.x,dy=e.clientY-drag.y
            if(Math.hypot(dx,dy)>9||stick)stick={x:dx/28,y:dy/28}
        })
        listen(canvas,'pointerup',e=>{
            if(e.pointerId!==drag?.id)return
            drag=null
            if(stick){stick=null;return}
            const pos={x:cam.x+e.clientX/cam.scale,y:cam.y+e.clientY/cam.scale}
            let target=null,d=12
            for(const p of model.people){
                const delta=Math.hypot(p.x-pos.x,p.y-(p.role==='cat'?4:10)-pos.y)
                if(delta<d){d=delta;target=p}
            }
            if(target)return model.go({x:target.x,y:target.y},target)
            if(Math.abs(pos.x-260)<20&&pos.y>37&&pos.y<100)return model.travel('portal')
            model.go(pos)
        })
        listen(canvas,'lostpointercapture',()=>{drag=null;stick=null})
        function resize(){
            w=root.clientWidth;h=root.clientHeight
            pixel=Math.min(2,devicePixelRatio||1,Math.sqrt((compact?450000:2100000)/Math.max(1,w*h)))
            canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel)
            paint=bubbleHalf=0
        }
        listen(window,'resize',resize)
        function render(){
            cam=TownWorld.camera(w,h,model.player)
            const t=model.time
            if(model.focus&&t>until)model.talk(null)
            const line=mode?null:model.focus?{person:model.focus,text:TownDialogue.greet(lang,model.focus,eq)}:
                reduced.matches?null:TownDialogue.ambient(lang,model,eq)
            TownLife.draw(g,model,{...cam,scale:cam.scale*pixel},reduced.matches?0:t,eq,line?.person)
            if(mode)return
            const screenX=x=>Math.round((x-cam.x)*cam.scale)
            const screenY=y=>Math.round((y-cam.y)*cam.scale)
            for(const [key,btn] of Object.entries(markers)) {
                const p=TownWorld.exits[key]
                const top=key==='portal'?screenY(30):screenY(p.y+5)
                const left=clamp(screenX(p.x),66,w-66)
                const nearControls=key==='portal'&&(left<215||left>w-230)
                const x=left+'px',y=clamp(top,nearControls?97:34,h-33)+'px'
                if(btn.style.left!==x)btn.style.left=x
                if(btn.style.top!==y)btn.style.top=y
            }
            if(t>7)hint.hidden=true
            if(!line){balloon.hidden=true;return}
            const p=line.person, px=screenX(p.x), py=screenY(p.y-(p.role==='cat'?11:p.role==='phoenix'?48:26))-8
            if(px<4||px>w-4||py<56||py>h-10){balloon.hidden=true;return}
            if(balloon.hidden||balloon.textContent!==line.text||!bubbleHalf){
                balloon.textContent=line.text
                balloon.hidden=false
                bubbleHalf=balloon.offsetWidth/2
            }
            const below=(p.role==='engraver'||p.role==='tailor') && screenY(p.y)+95<h
            balloon.classList.toggle('v-below',below)
            const half=bubbleHalf
            const left=clamp(px,half+10,w-half-10)
            balloon.style.left=Math.floor(left)+'px'
            balloon.style.top=(below?screenY(p.y)+13:py)+'px'
            balloon.style.setProperty('--tip',clamp(px-left,10-half,half-10)+'px')
        }
        const down=(...ks)=>ks.some(k=>held.has(k))
        let mixAt=0
        function frame(now) {
            raf=requestAnimationFrame(frame)
            if(closing||document.hidden||globalThis.PhoneView?.blocked){last=0;return}
            const dt=last?(now-last)*.001:0
            last=now
            // Cadencia uniforme de 60 Hz; reducir solo la resolución de dibujo
            // si las caídas son sostenidas, no por una tarea larga aislada.
            if(!compact&&!mode&&canvas.width*canvas.height>560000){
                slow=dt>.024?Math.min(20,slow+2):Math.max(0,slow-1)
                if(slow>=18){compact=true;resize()}
            }
            const pad=globalThis.Mando?.read(true)||{x:0,y:0}
            const axis=Math.abs(pad.y)>.55?Math.sign(pad.y):0
            if(mode&&axis&&axis!==dirHeld)cycle(axis)
            dirHeld=axis
            if(pad.skill)return dismiss()
            if(pad.slide)return interact()
            if(now>=mixAt) {
                mixAt=now+150
                const plaza=VillageArt.PLAZA
                const distance=Math.hypot((model.player.x-plaza.x)*0.72,model.player.y-plaza.y)
                // El mercado se extiende hacia los costados. El sur se abre al campo.
                const bustle=clamp((138-distance)/(138-plaza.r*0.65),0,1)
                globalThis.Sound?.townMix?.(bustle,Boolean(mode||model.focus))
            }
            if(mode&&paint)return
            if(!mode){
                const dx=+down('d','arrowright')-down('a','q','arrowleft')+(stick?.x??pad.x)
                const dy=+down('s','arrowdown')-down('w','z','arrowup')+(stick?.y??pad.y)
                const event=model.tick(dt,dx,dy,reduced.matches)
                if(event==='talk')talk(model.focus)
                else if(event)panel(event)
            }
            if(!paint||now-paint>=14.5){render();paint=now}
        }
        document.body.append(root)
        eq.fullscreen?.paint()
        root.showModal()
        active=true
        globalThis.Sound?.music?.play?.('town')
        canvas.focus()
        reset()
        resize()
        VillageArt.prepare()
        cancelWarm=TownLife.prepare(model,eq)
        render()
        raf=requestAnimationFrame(frame)
    }
    return {enter,get active(){return active}}
})()
