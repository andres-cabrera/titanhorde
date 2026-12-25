// Una rotación nunca cambia la cámara o el eje de una invasión en un teléfono.
// El lado corto de la pantalla se mantiene al girar y al ocultar las barras.
globalThis.PhoneView = (() => {
    'use strict'
    function isPhone(env) {
        const { navigator: n, screen: s } = env
        const ua = n?.userAgent || ''
        if (/iPad/i.test(ua) || (/Macintosh/.test(ua) && n?.maxTouchPoints > 1)) return false
        if (/iPhone|iPod/i.test(ua)) return true
        const mobile = env.TH_APK || env.TITAN_ANDROID || /Android|Mobi/i.test(ua) || n?.userAgentData?.mobile
        if (!mobile) return false
        const shorter = Math.min(s?.width, s?.height)
        return (shorter > 0 ? shorter : Math.min(env.innerWidth, env.innerHeight)) < 600
    }
    let blocked = false, listener
    const bind = fn => { listener = fn; if (blocked) listener(true) }
    const api = { isPhone, bind, get blocked() { return blocked } }
    const panel = document.getElementById('rotate-phone')
    if (!panel) return api

    function labels() {
        const t = ({
            es:['Girá el celular', 'Titan Horde se juega en vertical.'],
            en:['Rotate your phone', 'Play Titan Horde in portrait mode.'],
            pt:['Gire o celular', 'Jogue Titan Horde na vertical.'],
            fr:['Tourne ton téléphone', 'Titan Horde se joue en mode portrait.'],
            ja:['スマホをたてにしてください', 'Titan Horde はたて画面でプレイします。']
        })[globalThis.I18n?.lang] || ['Girá el celular','Titan Horde se juega en vertical.']
        document.getElementById('rotate-title').textContent = t[0]
        document.getElementById('rotate-info').textContent = t[1]
    }
    function sync() {
        const editing = document.activeElement?.matches?.('input:not([type=range]):not([type=checkbox]), textarea')
        const keyboard = editing && window.screen?.height > window.screen?.width
        const next = isPhone(window) && innerWidth > innerHeight && !keyboard
        if (blocked !== next) {
            blocked = next
            listener?.(next)
        }
        if (blocked && !panel.open) {
            labels()
            if (panel.showModal) panel.showModal()
            else panel.setAttribute('open','')
        } else if (!blocked && panel.open) {
            if (panel.close) panel.close()
            else panel.removeAttribute('open')
        }
    }
    function lock() {
        if (!isPhone(window) || window.TH_APK || document.hidden) return
        const full = document.fullscreenElement || document.webkitFullscreenElement ||
            window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)')?.matches
        if (!full) return
        try { window.screen?.orientation?.lock?.('portrait')?.catch?.(sync) }
        catch (_) { sync() }
    }
    // Si el navegador rechaza el bloqueo, el aviso sigue funcionando. Al
    // volver a vertical se conserva Opciones hasta que el jugador siga.
    function display() { sync(); lock() }
    window.addEventListener('resize', sync)
    window.addEventListener('pageshow', display)
    window.screen?.orientation?.addEventListener?.('change', sync)
    document.addEventListener('visibilitychange', display)
    document.addEventListener('fullscreenchange', display)
    document.addEventListener('webkitfullscreenchange', display)
    document.addEventListener('focusout', () => { if (isPhone(window)) requestAnimationFrame(sync) })
    panel.addEventListener('cancel', e => e.preventDefault())
    panel.addEventListener('close', sync)
    window.addEventListener('keydown', e => {
        if (blocked) { e.preventDefault(); e.stopImmediatePropagation() }
    }, true)
    display()
    return api
})()
