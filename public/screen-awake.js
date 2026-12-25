// Mantener la pantalla encendida mientras la página de juego está visible.
// La política de energía sigue bajo el control del navegador y del sistema.
;(() => {
    'use strict'
    const root = globalThis
    const doc = root.document
    const wake = root.navigator?.wakeLock
    if (!doc || !wake?.request) return
    let engaged = false, away = false, lock = null, pending = false
    const wanted = () => engaged && !away && !doc.hidden
    function release() {
        const old = lock
        lock = null
        if (old && !old.released) old.release().catch(() => {})
    }
    async function acquire() {
        if (!wanted() || pending || (lock && !lock.released)) return
        pending = true
        let discarded = false
        try {
            const next = await wake.request('screen')
            if (!wanted()) {
                discarded = true
                await next.release().catch(() => {})
                return
            }
            lock = next
            next.addEventListener('release', () => {
                if (lock === next) lock = null
                // La liberación por batería o política no se fuerza en bucle.
                // Al volver a la página o interactuar se puede intentar otra vez.
            }, { once: true })
        } catch (_) { /* Permiso, navegador o batería: juego normal. */ }
        finally {
            pending = false
            if (discarded && wanted()) acquire()
        }
    }
    function engage() {
        if (root.TitanBoot && !root.TitanBoot.connected) return
        engaged = true
        acquire()
    }
    for (const type of ['click', 'pointerup', 'keydown']) root.addEventListener(type, engage, { passive: true })
    doc.addEventListener('visibilitychange', () => {
        if (doc.hidden) release()
        else acquire()
    })
    root.addEventListener('pagehide', () => { away = true; release() })
    root.addEventListener('pageshow', () => { away = false; acquire() })
    root.addEventListener('focus', acquire)
})()
