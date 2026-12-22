'use strict'

// La partida y el comparador comparten las hojas de la portada y su escala.
const CreatureArt = (() => {
    const key = 'titanhorde.creatureStyle'
    let preferred = 'cover'
    try {
        if (localStorage.getItem(key) === 'retro') preferred = 'retro'
    } catch { /* Sin almacenamiento, se conserva la elección mientras dure la sesión. */ }
    function remember(style) {
        if (style !== 'retro' && style !== 'cover') return
        preferred = style
        try { localStorage.setItem(key, style) } catch { /* almacenamiento bloqueado */ }
    }
    // Los enlaces del Bestiario fuerzan una demo sin cambiar la preferencia local.
    function fromURL(query) {
        const demo = new URLSearchParams(query).get('demo')
        if (demo === '1' || demo === 'retro') return 'retro'
        if (demo === 'cover' || demo === 'portada') return 'cover'
        return preferred
    }
    const kinds = {
        rat:   { w: 128, h: 64, foot: 61, width: 1.74 * 128 / 119, period: 640 },
        bat:   { w: 128, h: 96, foot: 96, width: 1.78 * 128 / 121, period: 605 },
        slime: { w: 96, h: 80, foot: 76, width: 1.69 * 96 / 90, period: 890 },
        mimic: { w: 96, h: 96, foot: 92, width: 2.57 * 96 / 89, period: 900 },
    }
    const elements = ['PLAIN', 'FIRE', 'LIGHTNING', 'WATER', 'SHADOW', 'NATURE']
    const row = (kind, element) => kind === 'rat' ? Math.max(0, elements.indexOf(element)) : 0
    function sheets() {
        return Object.entries(kinds).map(([key, cfg]) => {
            if (!cfg.img || (cfg.img.complete && !cfg.img.naturalWidth)) {
                cfg.img = new Image()
                cfg.img.src = './assets/bestiario/' + key + '.png?v=1'
            }
            return cfg.img
        })
    }
    let ready, loaded = false
    function prepare() {
        if (!ready) ready = Promise.all(sheets().map(img => img.decode()))
            .then(() => { loaded = true })
            .catch(err => { ready = null; throw err })
        return ready
    }
    // Ante un fallo o si se agota la espera de la pantalla de carga, Retro ya está listo.
    function useOfficial(style = preferred) {
        return style === 'cover' && loaded
    }
    function frame(cfg, ms) { return Math.floor(ms * 12 / cfg.period) % 12 }
    // Las hojas nuevas son ciclos de locomoción. Agregamos reacciones breves en el
    // espacio de dibujo sin alterar radio, movimiento, tiempos ni daño del enemigo.
    function pose(foe, unit, now, anim, elapsed, lift) {
        const cfg = kinds[foe.kind]
        const tick = (foe.dead ? foe.diedAt : now) + foe.seed * 1000
        const w = Math.round(cfg.width * unit)
        let height = w * cfg.h / cfg.w
        let lean = 0
        if (anim === 'die') {
            const k = Math.min(1, Math.max(0, elapsed / 350))
            height *= 1 - .73 * k * (2 - k)
            lean = -w * .075 * k
        } else if (anim === 'hurt') {
            const hit = Math.sin(Math.PI * elapsed / 180)
            lean = -w * .09 * hit
            height *= 1 - hit * .12
        } else if (anim === 'bite') {
            lean = w * .085 * Math.max(0, Math.sin(tick * Math.PI / 210))
        }
        return {
            img: cfg.img, frame: frame(cfg, tick), row: row(foe.kind, foe.element),
            fw: cfg.w, fh: cfg.h, w, h: Math.round(height),
            dx: Math.round(lean - w / 2), dy: -Math.round(cfg.foot * height / cfg.h) - lift,
        }
    }
    return { kinds, sheets, prepare, row, frame, pose, fromURL, remember, useOfficial, get preferred() { return preferred } }
})()

// El menú y la pausa abren el mismo selector. Elegir un estilo nunca inicia una partida.
const CreaturePicker = (() => {
    let dialog, status, buttons, coverButton, animation, controls, ticket = 0
    const current = () => state.demo?.art ?? CreatureArt.preferred
    function refresh() {
        const label = I18n.t(current() === 'cover' ? 'demo.cover' : 'demo.retro')
        for (const control of controls) control.querySelector('[data-current-style]').textContent = label
        for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.demoStyle === current()))
    }

    function drawPreview(g, style, time) {
        const cover = style === 'cover'
        const cfg = cover ? CreatureArt.kinds.rat : RAT
        const img = cover ? cfg.img : ratSheet(PLAIN)
        if (!img?.naturalWidth) return
        const frame = cover ? CreatureArt.frame(cfg, time) : Math.floor(time / cfg.rows.run[2]) % cfg.rows.run[1]
        const fw = cover ? cfg.w : cfg.fw
        const fh = cover ? cfg.h : cfg.fh
        const k = 131 * (cover ? cfg.width : cfg.drawK) / fw
        g.clearRect(0, 0, 320, 148)
        g.fillStyle = 'rgba(0,0,0,.5)'
        g.beginPath()
        g.ellipse(160, 126, 76, 10, 0, 0, 2 * Math.PI)
        g.fill()
        g.imageSmoothingEnabled = false
        g.drawImage(img, frame * fw, 0, fw, fh, 160 - Math.round((cover ? fw / 2 : cfg.footX) * k),
            126 - Math.round((cover ? cfg.foot : cfg.footY) * k), Math.round(fw * k), Math.round(fh * k))
    }
    function preview() {
        const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
        const panels = buttons.map(b => [b.querySelector('canvas').getContext('2d'), b.dataset.demoStyle])
        let last = -Infinity
        const paint = now => {
            if (!dialog.open) return
            if (!document.hidden && now - last >= 40) {
                for (const [g, style] of panels) drawPreview(g, style, motion ? now : 120)
                last = now
            }
            if (motion) animation = requestAnimationFrame(paint)
        }
        cancelAnimationFrame(animation)
        paint(performance.now())
    }
    function show() {
        if (dialog.open) return
        status.textContent = ''
        coverButton.disabled = false
        refresh()
        dialog.showModal()
        const id = ++ticket
        const selected = buttons.find(b => b.dataset.demoStyle === current())
        selected?.focus({preventScroll:true})
        const pending = CreatureArt.prepare()
        preview()
        pending.then(() => {
            if (dialog.open && ticket === id) preview()
        }, () => {
            if (dialog.open && ticket === id) status.textContent = I18n.t('demo.unavailable')
        })
    }
    async function select(style) {
        const id = ++ticket
        if (style === 'cover') {
            status.textContent = I18n.t('demo.loading')
            coverButton.disabled = true
            try {
                await CreatureArt.prepare()
            } catch {
                if (id !== ticket) return
                coverButton.disabled = false
                status.textContent = I18n.t('demo.unavailable')
                return
            }
            if (ticket !== id) return
            coverButton.disabled = false
        }
        CreatureArt.remember(style)
        if (state.demo) state.demo.art = style
        refresh()
        dialog.close()
    }
    function setup() {
        dialog = $('demo-picker')
        status = dialog.querySelector('[data-demo-status]')
        buttons = [...dialog.querySelectorAll('[data-demo-style]')]
        coverButton = buttons.find(b => b.dataset.demoStyle === 'cover')
        for (const b of buttons) b.addEventListener('click', () => select(b.dataset.demoStyle))
        dialog.querySelector('[data-demo-cancel]').addEventListener('click', () => { ticket++; dialog.close() })
        dialog.addEventListener('cancel', () => { ticket++ })
        dialog.addEventListener('close', () => { if (!dialog.open) cancelAnimationFrame(animation) })
        dialog.addEventListener('keydown', e => {
            e.stopPropagation()
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                buttons[e.key === 'ArrowLeft' ? 0 : 1].focus()
            }
        })
        controls = document.querySelectorAll('[data-creature-style]')
        for (const control of controls) {
            control.addEventListener('click', show)
            control.addEventListener('keydown', e => { if (e.key === ' ') e.stopPropagation() })
        }
        I18n.onChange(refresh)
        refresh()
    }
    return { setup, refresh }
})()
