// El mando comparte los controles de combate. Nunca simula pulsaciones del teclado.
globalThis.ControlesPC = (() => {
    'use strict'
    const pad=globalThis.Mando
    if(!pad || typeof document==='undefined' || window.TITAN_ANDROID) return null
    let connected=false, previous=0, context='', focus=null
    const ready=()=>!document.hidden && document.hasFocus()
    function clearMark() {
        focus?.classList.remove('pad-selected')
        focus=null
    }
    function reset() {
        pad.reset()
        previous=0
        context=''
        clearMark()
    }
    function sample(enabled) {
        const s=pad.read(enabled && ready())
        if (s.connected!==connected) {
            connected=s.connected
            document.body.classList.toggle('pad-on',connected)
            if(!connected) { clearMark();previous=0;context='' }
        }
        return s
    }
    // Un movimiento por inclinación. No elegir una mejora porque se venía corriendo o esquivando.
    function navigate(s,group,selector) {
        const axis=Math.abs(s.x)>Math.abs(s.y) ? s.x : s.y
        const dir=Math.abs(axis)>.52 ? Math.sign(axis) : Math.abs(axis)<.29 ? 0 : previous
        const change=context!==group
        if(change) {clearMark();context=group}
        const step=dir!==previous && !change ? dir : 0
        previous=dir
        if(!s.connected || (!change && !step && !s.slide && focus?.isConnected))return
        const buttons=[...document.querySelectorAll(selector)].filter(el=>!el.disabled && !el.hidden && el.getClientRects().length)
        if(!buttons.length)return
        let i=buttons.indexOf(document.activeElement)
        if(i<0)i=buttons.indexOf(focus)
        if(i<0)i=0
        const el=buttons[(i+step+buttons.length)%buttons.length]
        if(el!==focus || el!==document.activeElement) {
            clearMark()
            focus=el
            el.classList.add('pad-selected')
            el.focus({preventScroll:true})
            el.scrollIntoView({block:'nearest',inline:'nearest'})
        }
        if(s.slide && !change) {
            clearMark()
            queueMicrotask(()=>{if(ready() && el.isConnected && el.getClientRects().length && !el.disabled)el.click()})
        }
    }
    function play(enabled) {
        if (context) {context='';previous=0;clearMark()}
        return sample(enabled)
    }
    function pause(state) {
        const choice=state.choice && !state.afk && (!state.demo || state.demo.manual)
        const allow=!!(state.options || state.over || choice)
        const s=sample(allow)
        if(!s.connected || !allow || !ready())return
        if(state.options)navigate(s,'options','#options-resume,#options-leave')
        else if(state.over)navigate(s,'over','#match-end #again-button,#match-end #menu-button,#revive-chest')
        else navigate(s,state.choice,'#gear-pick-cards .gear-card')
    }
    function lobby() {
        // En partida solo se lee desde gameStep, al mismo ritmo que la simulación.
        if(!document.body.classList.contains('in-game') && window.TitanBoot?.shown && ready()) {
            const open=document.querySelector('dialog[open]')
            const s=sample(!open)
            if(s.connected&&!open) {
                const duel=document.body.classList.contains('duel-open')
                if(duel)navigate(s,'duel','.bers-config [data-mode],#lobby-back')
                else navigate(s,'lobby','#lobby-bossfight,#lobby-stage,#lobby-abyss')
            }
        }
        requestAnimationFrame(lobby)
    }
    function hints() {
        const labels=['LS / ✚','A','X']
        document.querySelectorAll('.bers-controls dt').forEach((dt,i)=>{
            if(i>=labels.length)return
            const token=document.createElement('span')
            token.className='pad-key pad-key-'+i
            token.textContent=labels[i]
            dt.append(token)
        })
        requestAnimationFrame(lobby)
    }
    window.addEventListener('blur',reset)
    window.addEventListener('gamepaddisconnected',reset)
    document.addEventListener('visibilitychange',reset)
    document.addEventListener('pointerdown',clearMark)
    document.addEventListener('keydown',clearMark)
    document.addEventListener('DOMContentLoaded',hints,{once:true})
    return {play,pause,reset}
})()
