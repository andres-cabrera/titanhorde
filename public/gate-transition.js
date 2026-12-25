/* Una puerta de presentación. Ningún reloj del combate depende de su animación. */
globalThis.GateTransition = (() => {
    'use strict'
    const closeMs = 560, openMs = 680, holdMs = 180
    let current = null
    const motion = () => !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches &&
        typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function'
    if(typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function')
        document.documentElement.classList.add('th-has-gate')
    const parent = () => document.querySelector('#town[open]') || document.body
    const closed = 'translateY(0)'
    // Desplazamiento de cada hoja: empieza pesada, vence la resistencia del
    // sello y frena al final. Un pequeño sobrepaso de menos de 1 px por hoja
    // en móvil representa el encaje, sin descubrir una rendija del mapa.
    function framesFor(i, closing) {
        const move = n => 'translateY(' + (i ? n : -n) + '%)'
        return closing ? [
            {transform:move(101),offset:0,easing:'cubic-bezier(.50,0,.8,.5)'},
            {transform:move(8),offset:.72,easing:'cubic-bezier(.2,.75,.4,1)'},
            {transform:move(-.35),offset:.91,easing:'ease-out'},
            {transform:closed,offset:1},
        ] : [
            {transform:closed,offset:0,easing:'ease-in-out'},
            {transform:move(-.35),offset:.09,easing:'ease-in-out'},
            {transform:move(4),offset:.26,easing:'cubic-bezier(.45,0,.62,.95)'},
            {transform:move(90),offset:.82,easing:'ease-out'},
            {transform:move(101),offset:1},
        ]
    }
    function dispose(gate) {
        if (!gate || gate !== current) return
        current = null
        clearTimeout(gate.timer)
        gate.stopCue?.()
        gate.node.remove()
        gate.animations.forEach(a => a.cancel())
    }
    function make() {
        const node = document.createElement('div')
        node.className = 'th-gate'
        node.setAttribute('aria-hidden','true')
        const leaves = [0,1].map(i => {
            const leaf = document.createElement('div')
            leaf.className = 'th-gate-leaf ' + (i ? 'th-gate-bottom' : 'th-gate-top')
            const seal = document.createElement('i')
            seal.className = 'th-gate-seal'
            leaf.append(seal)
            node.append(leaf)
            return leaf
        })
        current = {node,leaves,animations:[],timer:0,closing:false,stopCue:null}
        parent().append(node)
        return current
    }
    function animate(gate, closing, complete) {
        gate.stopCue?.()
        gate.stopCue = null
        gate.closing = closing
        gate.node.classList.toggle('th-gate-closing',closing)
        gate.animations.forEach(a => a.cancel())
        const duration = closing ? closeMs : openMs
        let finished = false
        const done = () => {
            if (finished || gate !== current) return
            finished = true
            clearTimeout(gate.timer)
            complete()
        }
        try {
            gate.animations = gate.leaves.map((leaf,i) =>
                leaf.animate(framesFor(i,closing), {duration, easing:'linear',fill:'both'}))
            // Un único efecto de piedra por fase, sin esperar a decodificar audio.
            try { gate.stopCue = globalThis.Sound?.gateMotion?.(closing,duration) } catch (_) {}
            gate.timer = setTimeout(done,duration+60)
            Promise.all(gate.animations.map(a=>a.finished)).then(done,()=>{})
        } catch (_) { done() }
    }
    function open(gate) {
        // Town.enter crea un diálogo de capa superior. Reubicar dentro de él antes de abrir.
        parent().append(gate.node)
        animate(gate,false,()=>dispose(gate))
    }
    function reveal() {
        if (current?.closing) return
        if (current) dispose(current)
        if(!motion())return
        open(make())
    }
    function run(commit) {
        if(current?.closing)return false
        if(current)dispose(current)
        if(!motion()){commit();return true}
        const gate=make()
        animate(gate,true,()=>{
            // Dejar que el emblema completo se lea antes de cambiar de escena.
            gate.timer = setTimeout(() => {
                if (gate !== current) return
                try {commit()} finally {open(gate)}
            },holdMs)
        })
        return true
    }
    return {run,reveal,get closing(){return !!current?.closing}}
})()
