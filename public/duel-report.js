// BOSSFIGHT y DEMO · ABYSS 0.40.8. Se calcula al abrir el informe, en pausa.
// Los intervalos son de cuadros del juego. La parte de dibujo mide el trabajo
// síncrono de draw(), no el coste posterior de GPU o composición.
globalThis.DuelReport = (() => {
    'use strict'
    const words = {
        es: 'Diagnóstico|Copiar informe|Informe copiado|Mantené pulsado para copiar.|Cerrar|Antes de la horda|Desde la 1.ª oleada|Tirones|Lógica|Dibujo|Oleadas|Arriba y abajo|Izquierda y derecha|Sin oleadas todavía|Pico|Tope de 30 FPS|Tiempo por cuadro|Sin muestras todavía|Manual|Automático|activos|El P95 indica cuánto tardó el 95 % de los cuadros como máximo. El dibujo mide el tiempo en JavaScript. Los datos quedan en tu dispositivo.|Fase|Ventana|Pantalla completa|élite|antes y después de la primera entrada|Informe parcial|Pausa|Calidad reducida',
        en: 'Diagnostics|Copy report|Report copied|Press and hold to copy.|Close|Before the horde|Since wave 1|Stutters|Logic|Drawing|Waves|Top and bottom|Left and right|No waves yet|Peak|30 FPS cap|Time per frame|No samples yet|Manual|Auto|active|P95 is the time within which 95% of frames finished. Drawing measures JavaScript time. Data stays on your device.|Phase|Window|Fullscreen|elite|before and after the first wave|Partial report|Pause|Reduced quality',
        pt: 'Diagnóstico|Copiar relatório|Relatório copiado|Toque e segure para copiar.|Fechar|Antes da horda|Após a 1ª onda|Travadas|Lógica|Desenho|Ondas|Em cima e embaixo|Esquerda e direita|Ainda sem ondas|Pico|Limite de 30 FPS|Tempo por quadro|Sem amostras ainda|Manual|Automático|ativos|P95 indica o tempo máximo de 95% dos quadros. O desenho mede o tempo em JavaScript. Os dados ficam no dispositivo.|Fase|Janela|Tela cheia|elite|antes e após a primeira onda|Relatório parcial|Pausa|Qualidade reduzida',
        fr: 'Diagnostic|Copier le rapport|Rapport copié|Maintiens pour copier.|Fermer|Avant la horde|Depuis la vague 1|Saccades|Logique|Dessin|Vagues|Haut et bas|Gauche et droite|Aucune vague|Pic|Limite de 30 FPS|Temps par image|Aucune donnée|Manuel|Auto|actifs|95 % des images ont pris au plus le temps P95. Le dessin mesure le temps en JavaScript. Les données restent sur ton appareil.|Phase|Fenêtre|Plein écran|élite|avant et après la première vague|Rapport partiel|Pause|Qualité réduite',
        ja: '診断|レポートをコピー|コピーしました|長押しでコピーしてください。|閉じる|群れの前|第1波から|カクつき|処理|描画|ウェーブ|上下|左右|まだウェーブがありません|最大|30 FPS 制限|フレーム時間|データなし|手動|自動|生存|P95 は95％のフレームの所要時間の上限です。描画は JavaScript の時間です。データは端末に残ります。|段階|ウィンドウ|全画面|エリート|最初のウェーブの前後|一部のデータ|一時停止|低画質'
    }
    const fields = 'title copy copied longpress close before after stutter logic draw waves vertical horizontal noWaves peak limit frame empty manual auto active note phase window full elite spare partial pause low'.split(' ')
    const diagnostics = {
        es:'Calidad|normal|reducida|mínima|Inicio|Final|Primer cambio|sin cambios|Arena|Enemigos|Paladín|Resto',
        en:'Quality|normal|reduced|minimum|Start|End|First change|unchanged|Arena|Enemies|Paladin|Other',
        pt:'Qualidade|normal|reduzida|mínima|Início|Fim|Primeira mudança|sem mudanças|Arena|Inimigos|Paladino|Restante',
        fr:'Qualité|normale|réduite|minimale|Début|Fin|Premier changement|aucun changement|Arène|Ennemis|Paladin|Reste',
        ja:'画質|通常|低|最低|開始|終了|最初の変更|変更なし|闘技場|敵|パラディン|その他'
    }
    const detailFields='quality normal reduced minimum start end firstChange unchanged arena foes hero other'.split(' ')
    const release='Alpha'
    const stages={
        es:['Stage 1 · Praderas','Inicio','Reanimaciones'],
        en:['Stage 1 · Meadows','Start','Revives'],
        pt:['Fase 1 · Pradarias','Início','Reanimações'],
        fr:['Niveau 1 · Prairies','Début','Réanimations'],
        ja:['ステージ1・草原','開始','復活']
    }
    const stageCopy=()=>stages[globalThis.I18n?.lang]||stages.es
    const stageLabels=()=>[stageCopy()[1],'03:00+','09:00+','15:00+']
    const abyssWords={
        es:'Horda normal|Aviso|Invasión|Presión posterior|Enemigos vivos|Titanes vivos|Bajas|Invasiones|Oficial|Retro|Cuerpos dibujados',
        en:'Normal horde|Warning|Invasion|After invasion|Live enemies|Live titans|Kills|Invasions|Official|Retro|Bodies drawn',
        pt:'Horda normal|Aviso|Invasão|Pressão após invasão|Inimigos vivos|Titãs vivos|Abates|Invasões|Oficial|Retrô|Corpos desenhados',
        fr:'Horde normale|Alerte|Invasion|Après invasion|Ennemis en vie|Titans en vie|Éliminations|Invasions|Officiel|Rétro|Corps dessinés',
        ja:'通常の群れ|警告|侵攻|侵攻後|生存中の敵|生存中の巨人|撃破数|侵攻回数|正規版|レトロ|描画した敵'
    }
    const abyssFields='horde warning invasion pressure alive titans kills invasions cover retro painted'.split(' ')
    const phaseNames=t=>[t.horde,t.warning,t.invasion,t.pressure]
    const ranges=['0–29','30–59','60–89','90+']
    const language = () => {
        const lang=globalThis.I18n?.lang
        const values = (words[lang] || words.es).split('|')
        const extra = (diagnostics[lang] || diagnostics.es).split('|')
        const abyss = (abyssWords[lang] || abyssWords.es).split('|')
        return Object.fromEntries([...fields.map((name,i)=>[name,values[i]]),...detailFields.map((name,i)=>[name,extra[i]]),
            ...abyssFields.map((name,i)=>[name,abyss[i]])])
    }
    const r = n => +n.toFixed(1)
    const seconds = ms => (ms/1000).toFixed(2)+' s'
    const sum = (rows,field) => rows.reduce((n,x)=>n+x[field],0)
    function stats(rows) {
        if (!rows.length) return null
        const n = rows.length, ms = rows.map(s=>s.ms).sort((a,b)=>a-b), elapsed = sum(rows,'ms')
        const q = p => r(ms[Math.ceil(n*p)-1])
        return {n,elapsed,fps:r(n*1000/elapsed),p95:q(.95),p99:q(.99),peak:r(ms[n-1]),
            painted:Number.isFinite(rows[0].painted)?r(sum(rows,'painted')/n):null,
            stutters:rows.filter(s=>s.ms>=50).length,update:r(sum(rows,'update')/n),draw:r(sum(rows,'draw')/n),
            js:r(sum(rows,'cpu')/n),low:sum(rows.filter(s=>s.quality>0),'ms'),cap30:sum(rows.filter(s=>s.cap===30),'ms')}
    }
    // Solo el primer lobby visible de esta sesión. Se descarta el tiempo oculto
    // y se detiene la sonda antes de preparar el primer duelo. Sin almacenamiento.
    let lobby=null, request=null, last=null
    function visibility() { last=null }
    function endLobby() {
        if(request===null) return
        cancelAnimationFrame(request)
        request=null
        document.removeEventListener('visibilitychange',visibility)
    }
    function startLobby() {
        if(lobby) return
        lobby={elapsed:0,peak:0,peakAt:0,stutters:0}
        document.addEventListener('visibilitychange',visibility)
        last=document.hidden ? null : performance.now()
        function frame() {
            const time=performance.now()
            if (!document.hidden && last!==null) {
                const ms=time-last
                lobby.elapsed+=ms
                if(ms>=50) lobby.stutters++
                if(ms>lobby.peak) {
                    lobby.peak=ms
                    lobby.peakAt=lobby.elapsed
                }
            }
            last=document.hidden ? null : time
            if(lobby.elapsed>=10000) endLobby()
            else request=requestAnimationFrame(frame)
        }
        request=requestAnimationFrame(frame)
    }
    function analyze(b) {
        // Una sola pasada para agrupar por evento observado, incluso sin audio o al repetir el tema.
        const demo=b.mode==='demo', stage=b.mode==='stage'
        const rows=[], groups=demo ? ranges.map(()=>[]) : [[],[]], phases=[[],[],[],[]], waves=new Map()
        let peakAlive=b.peakAlive??0, peakTitans=b.peakTitans??0
        const startup=[[],[]]
        // El nivel 3 mantiene los efectos del 2 y limita a 30 FPS. El tope se
        // mide por separado. No duplicar ese tiempo en el desglose visual.
        const visual = q=>Math.min(2,q)
        const quality={times:[0,0,0],initial:Number.isInteger(b.firstQuality)?visual(b.firstQuality):null,final:null,change:null}
        // El primer cuadro no tiene intervalo anterior y se registra por separado.
        let jsPeak=Number.isFinite(b.firstCpu)?b.firstCpu:null
        let worst=null, elapsed=0
        for (const s of b.samples) {
            if (!(s.ms>0) || s.phase===4) continue
            rows.push(s)
            // Tiempo activo desde el primer cuadro. El reloj de la música puede reiniciarse.
            if(elapsed<15000) startup[+(elapsed>=5000)].push(s)
            elapsed+=s.ms
            if(elapsed<1000 && Number.isFinite(s.cpu)) jsPeak=Math.max(jsPeak??0,s.cpu)
            if(Number.isInteger(s.quality) && s.quality>=0) {
                const level=visual(s.quality)
                quality.initial??=level
                quality.final=level
                quality.times[level]+=s.ms
                if(level!==quality.initial && quality.change===null) quality.change={at:elapsed,to:level}
            }
            if (!worst || s.ms>worst.ms) worst=s
            phases[s.phase].push(s)
            if(stage) continue
            if(demo) {
                if(Number.isFinite(s.alive) && s.alive>=0) {
                    groups[Math.min(3,Math.floor(s.alive/30))].push(s)
                    peakAlive=Math.max(peakAlive,s.alive)
                }
                if(Number.isFinite(s.titans)) peakTitans=Math.max(peakTitans,s.titans)
                continue
            }
            groups[+(s.wave>0)].push(s)
            if (s.wave>0) {
                if (!waves.has(s.wave)) waves.set(s.wave,[])
                waves.get(s.wave).push(s)
            }
        }
        return {all:stats(rows),groups:groups.map(stats),phases:phases.map(stats),worst,demo,stage,peakAlive,peakTitans,
            lobby:lobby?.elapsed>0?{...lobby}:null, startup:startup.map(stats),quality,jsPeak,
            events:stage ? b.events.filter(e=>e.type==='reflection') : demo ? b.events.filter(e=>e.type==='invasion') :
                b.events.filter(e=>e.type==='horde').map(e=>({...e,stat:stats(waves.get(e.number)||[])}))}
    }
    const format = (s,t) => s ? s.fps+' FPS · P95 '+s.p95+' ms · '+t.logic+' '+s.update+' ms · '+t.draw+' '+s.draw+' ms' : '—'
    const axis = (e,t) => (e.fronts==='y'?t.vertical:t.horizontal)
    function audioTrace(a) {
        if (!a) return []
        return ['Audio · '+a.audible+' → '+a.wanted+' · '+a.context+(a.dropped?' · -'+a.dropped+' events':''),
            ...a.events.map(e=>'Audio @ '+e.at.toFixed(2)+' s · '+e.event+' · '+e.track+' '+e.position.toFixed(2)+' s'+(e.detail?' · '+e.detail:''))]
    }
    function details(data,report,t) {
        const {duel:b,version,canvas}=data, {all,groups,phases,events,worst}=report
        const env = globalThis.TH_APK ? 'APK' : 'Web'
        const name = report.stage ? stageCopy()[0] : report.demo ? 'DEMO · ABYSS · '+(b.art==='retro'?t.retro:t.cover) :
            ({b:'Fauces',c:'La Última Campana'})[b.titan.abcModel] || b.titan.abcModel
        const mode = (report.demo ? !b.manual : b.mode==='berserker-auto') ? t.auto : t.manual
        const head = [env,mode,name,canvas.width+'×'+canvas.height].join(' · ')
        const lines = ['Titan Horde '+version+' '+release+' · Canvas 2D',head]
        if (b.tickRate) {
            const labels = {
                es:['pasos','por cuadro','Victoria','Derrota'],
                en:['steps','per frame','Victory','Defeat'],
                pt:['passos','por quadro','Vitória','Derrota'],
                fr:['pas','par image','Victoire','Défaite'],
                ja:['ステップ','フレームあたり','勝利','敗北']
            }
            const [steps,perFrame,won,lost]=labels[globalThis.I18n?.lang]||labels.es
            const end=b.ending
            lines.push(t.logic+' · '+b.tickRate+' Hz · '+(end?.ticks ?? b.ticks)+' '+steps+
                ' · '+t.peak+' '+b.maxBatch+' '+perFrame+(end?' · '+(end.won?won:lost)+' @ '+seconds(end.at-b.at):''))
        }
        const l=report.lobby
        if(l) lines.push('Lobby · '+seconds(l.elapsed)+' · '+t.peak+' '+r(l.peak)+' ms @ '+seconds(l.peakAt)+' · ≥50 ms ×'+l.stutters)
        if(Number.isFinite(b.firstCpu)) lines.push('JS · #1 · '+r(b.firstCpu)+' ms')
        const parts=['arena','foes','hero','other']
        if(b.firstDraw && parts.every(k=>Number.isFinite(b.firstDraw[k])))
            lines.push(t.draw+' #1 · '+parts.map(k=>t[k]+' '+r(b.firstDraw[k])+' ms').join(' · '))
        if(report.jsPeak!==null) lines.push('0–1 s · '+t.peak+' JS '+r(report.jsPeak)+' ms')
        report.startup.forEach((v,i)=>{
            if(v) lines.push((i?'5–15 s':'0–5 s')+' · '+format(v,t)+' · '+t.peak+' '+v.peak+' ms · ≥50 ms ×'+v.stutters+' · '+v.n+' f')
        })
        if (!all) return {head, text:lines.concat(t.empty).join('\n')}
        if (b.truncated) lines.push(t.partial)
        lines.push(format(all,t)+' · JS '+all.js+' ms · '+all.n+' f · '+seconds(all.elapsed),
            'P99 '+all.p99+' ms · '+t.peak+' '+all.peak+' ms @ '+seconds(worst.at)+' · '+t.stutter+' ≥50 ms ×'+all.stutters,
            t.low+' '+seconds(all.low)+' · '+t.limit+' '+seconds(all.cap30))
        const q=report.quality, names=[t.normal,t.reduced,t.minimum]
        if(q.final!==null) {
            lines.push(t.quality+' · '+names.map((name,i)=>name+' '+seconds(q.times[i])).join(' · '))
            const first=q.change?t.firstChange+' → '+names[q.change.to]+' @ '+seconds(q.change.at):t.unchanged
            lines.push(t.start+' '+names[q.initial]+' · '+t.end+' '+names[q.final]+' · '+first)
        }
        if (b.peakJS?.ms===worst.ms && Number.isFinite(b.peakJS.before) && Number.isFinite(b.peakJS.after))
            lines.push(t.peak+' · JS [n−1] '+r(b.peakJS.before)+' ms · JS [n] '+r(b.peakJS.after)+' ms')
        if (report.stage) {
            lines.push('Lv '+b.level+' · '+t.kills+' '+b.kills+' · '+stageCopy()[2]+' '+b.revives)
            phases.forEach((s,i)=>{if(s) lines.push(stageLabels()[i]+' · '+format(s,t)+' · ≥50 ms ×'+s.stutters)})
            return {head,text:lines.join('\n')}
        }
        if(report.demo) {
            lines.push(t.peak+' · '+t.alive+' '+report.peakAlive+' · '+t.titans+' '+report.peakTitans+' · '+t.kills+' '+b.kills,
                t.invasions+' · '+events.length)
            for(const e of events) lines.push(t.invasion+' #'+e.number+' @ '+seconds(e.time))
            // Incluye las animaciones de caída y el margen de dibujo, una vez
            // por cuerpo. Nunca se suman las sombras ni las barras de vida.
            if (Number.isFinite(b.peakPainted)) lines.push(t.painted+' · '+t.peak+' '+b.peakPainted)
            const segment=(label,s)=>lines.push(label+' · '+format(s,t)+(s?
                ' · ≥50 ms ×'+s.stutters+' · '+t.low+' '+seconds(s.low)+' · '+seconds(s.elapsed)+' · '+s.n+' f'+(s.painted==null?'':' · '+t.painted+' Ø '+s.painted):''))
            const names=phaseNames(t)
            phases.forEach((s,i)=>segment(t.phase+' '+i+' · '+names[i],s))
            groups.forEach((s,i)=>segment(t.alive+' '+ranges[i],s))
            lines.push(...audioTrace(b.audio))
            return {head,text:lines.join('\n')}
        }
        for (const [k,v] of Object.entries(b.screenStats)) {
            const mode = {app:'App',window:t.window,full:t.full}[k]
            lines.push(mode+' · '+r(v.frames*1000/v.elapsed)+' FPS · resize ≥50 ms ×'+v.nearResize)
        }
        lines.push('resize ×'+b.events.filter(e=>e.type==='resize').length+' · background ×'+b.events.filter(e=>e.type==='background').length)
        groups.forEach((s,i)=>lines.push((i?t.after:t.before)+' · '+format(s,t)))
        phases.forEach((s,i)=>{if(s)lines.push(t.phase+' '+i+' · '+format(s,t))})
        if(!events.length) lines.push(t.noWaves)
        for (const e of events) {
            lines.push('#'+e.number+' '+e.source+' '+e.music.toFixed(3)+' / '+(e.plannedMs/1000).toFixed(3)+' s'+' · '+axis(e,t)+' · '+e.canvas.join('×')+
                ' · +'+e.spawned+' ('+e.elites+' '+t.elite+') · '+e.active+' '+t.active+' · '+format(e.stat,t))
        }
        return {head, text:lines.join('\n')}
    }
    function bind(read) {
        const get = id=>document.getElementById(id)
        const modal=get('duel-report'), body=get('report-content'), copy=get('report-copy')
        const heading=document.querySelector?.('#duel-report header small')
        const feedback=get('report-feedback'), fallback=get('report-fallback'), close=get('report-close')
        const buttons=document.querySelectorAll('[data-report-open]')
        let text=''
        function labels() {
            const t=language()
            for(const btn of buttons) {btn.textContent=t.title;btn.hidden=false}
            get('report-title').textContent=t.title
            copy.textContent=t.copy
            close.setAttribute('aria-label',t.close)
            fallback.setAttribute('aria-label',t.title)
        }
        labels()
        globalThis.I18n?.onChange?.(labels)
        function make(parent,tag,cls,val) {
            const el=document.createElement(tag)
            if(cls)el.className=cls
            if(val!=null)el.textContent=val
            parent.append(el)
            return el
        }
        function open() {
            const data=read()
            if (!data || modal.open || globalThis.PhoneView?.blocked) return
            const t=language(), report=analyze(data.duel), info=details(data,report,t)
            text=info.text
            const {all,groups,events}=report
            if(heading) heading.textContent=(report.stage?stageCopy()[0]:report.demo?'DEMO · ABYSS':'BOSSFIGHT')+' · v'+data.version+' '+release
            feedback.textContent=''
            fallback.hidden=true
            body.replaceChildren()
            make(body,'p','report-meta',info.head)
            if (data.duel.truncated) make(body,'p','report-warning',t.partial)
            if (all) {
                const kpis=make(body,'div','report-kpis')
                for(const [name,value] of [['FPS',all.fps],['P95 · ms',all.p95],[t.stutter+' ≥50 ms',all.stutters]]) {
                    const el=make(kpis,'div')
                    make(el,'strong','',value)
                    make(el,'small','',name)
                }
                const table=make(body,'table')
                const row=(tag,items)=>{
                    const tr=make(table,'tr')
                    for(const item of items)make(tr,tag,'',item)
                }
                const breakdown=(label,labels,rows)=>{
                    row('th',[label,'FPS','P95',t.logic,t.draw])
                    rows.forEach((s,i)=>row('td',[labels[i],s?.fps??'—',s?.p95??'—',s?.update??'—',s?.draw??'—']))
                }
                if(report.stage) breakdown(t.phase,stageLabels(),report.phases)
                else if(report.demo) {
                    breakdown(t.phase,phaseNames(t),report.phases)
                    breakdown(t.alive,ranges,groups)
                } else breakdown(t.frame,[t.before,t.after],groups)
                make(body,'p','report-note','P95 · '+t.logic+' · '+t.draw+'  (ms)')
                const facts=make(body,'div','report-facts')
                const metrics=[[t.peak,all.peak+' ms'],[t.low,seconds(all.low)],[t.limit,seconds(all.cap30)]]
                if(report.stage) metrics.push(['Lv',data.duel.level],[t.kills,data.duel.kills],[stageCopy()[2],data.duel.revives])
                if(report.demo) metrics.push([t.alive+' · '+t.peak,report.peakAlive],[t.titans+' · '+t.peak,report.peakTitans],
                    [t.kills,data.duel.kills],[t.invasions,events.length])
                if(report.demo && Number.isFinite(data.duel.peakPainted)) metrics.push([t.painted+' · '+t.peak,data.duel.peakPainted])
                for(const [k,v] of metrics) {
                    const pair=make(facts,'div')
                    make(pair,'span','',k)
                    make(pair,'b','',v)
                }
                const l=report.lobby
                if(l) make(body,'p','report-note','Lobby · '+seconds(l.elapsed)+' · '+t.peak+' '+r(l.peak)+' ms · ≥50 ms ×'+l.stutters)
                const first=report.startup[0]
                if(first) make(body,'p','report-note','0–5 s · '+first.fps+' FPS · '+t.peak+' '+first.peak+' ms · ≥50 ms ×'+first.stutters)
                if(!report.demo && !report.stage) {
                    make(body,'h3','',t.waves+' · '+events.length)
                    if(!events.length)make(body,'p','report-note',t.noWaves)
                    for(const e of events){
                        const row=make(body,'div','report-wave')
                        make(row,'b','',e.number+' · '+seconds(e.music*1000))
                        make(row,'span','',axis(e,t)+' · +'+e.spawned+' ('+e.elites+' '+t.elite+')')
                        make(row,'strong','',e.stat?e.stat.fps+' FPS':'—')
                    }
                }
                if (report.demo && data.duel.audio) {
                    const trace=audioTrace(data.duel.audio)
                    const details=make(body,'details','report-audio')
                    make(details,'summary','',trace[0])
                    make(details,'pre','report-note',trace.slice(1).join('\n'))
                }
                make(body,'p','report-note',t.note)
            } else make(body,'p','report-note',t.empty)
            modal.showModal()
            body.scrollTop=0
        }
        copy.addEventListener('click',async()=>{
            const snapshot=text, t=language()
            try {
                await navigator.clipboard.writeText(snapshot)
                if(modal.open && text===snapshot) feedback.textContent=t.copied
            } catch (_) {
                if(!modal.open || text!==snapshot) return
                fallback.value=snapshot
                fallback.hidden=false
                fallback.focus()
                fallback.select()
                let copied=false
                try { copied=document.execCommand('copy') } catch (_) {}
                feedback.textContent=copied?t.copied:t.longpress
                if(copied){ fallback.hidden=true; copy.focus() }
            }
        })
        for(const btn of buttons) btn.addEventListener('click',open)
        close.addEventListener('click',()=>modal.close())
        modal.addEventListener('close',()=>{text='';fallback.value=''})
        window.addEventListener('keydown',e=>{
            if(!modal.open)return
            e.stopImmediatePropagation()
            if(e.key==='Escape'){e.preventDefault();modal.close()}
        },true)
    }
    return {bind,analyze,details,language,startLobby,endLobby}
})()
