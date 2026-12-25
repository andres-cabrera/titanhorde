// Encuestar una vez por cuadro, también en pausa con read(false). La primera
// pulsación puede ser la que hace visible el mando al navegador y cuenta.
globalThis.Mando = (() => {
    'use strict'
    const DEADZONE = .18
    const held = new Map()
    let baseline = false

    // Después de perder el foco no sabemos qué se pulsó mientras tanto.
    function reset() {
        held.clear()
        baseline = true
    }
    function recognized(pad) {
        if (!pad || pad.connected === false) return false
        return pad.mapping === 'standard' || pad.mapping === 'xinput' ||
            (!pad.mapping && /xbox|xinput/i.test(pad.id))
    }
    function pressed(button) {
        if (typeof button === 'number') return button >= .5
        return button?.pressed === true || button?.value >= .5
    }
    function read(enabled = true) {
        const out = {x:0, y:0, slide:false, skill:false, connected:false, active:false}
        let pads
        try {
            pads = globalThis.navigator?.getGamepads?.() || []
        } catch {
            // En un iframe la política de permisos puede bloquear la consulta.
            reset()
            return out
        }
        let strongest = 0
        // getGamepads conserva el índice de cada mando y deja huecos al salir.
        for (const index of held.keys()) if (!recognized(pads[index])) held.delete(index)
        for (let i = 0; i < pads.length; i++) {
            const pad = pads[i]
            if (!recognized(pad)) continue
            out.connected = true
            const buttons = pad.buttons || []
            const bits = +pressed(buttons[0]) | (+pressed(buttons[2]) << 1)
            let previous = held.get(i)
            if (!previous || previous.id !== pad.id) {
                previous = {id:pad.id, bits:0}
                held.set(i, previous)
            }
            const edges = baseline ? 0 : bits & ~previous.bits
            previous.bits = bits
            if (!enabled) continue
            if (edges & 1) out.slide = true
            if (edges & 2) out.skill = true

            // La cruceta tiene prioridad sobre una palanca descentrada.
            let x = +pressed(buttons[15]) - +pressed(buttons[14])
            let y = +pressed(buttons[13]) - +pressed(buttons[12])
            const digital = !!(x || y)
            if (!digital) {
                x = pad.axes?.[0]
                y = pad.axes?.[1]
                if (!Number.isFinite(x) || !Number.isFinite(y)) continue
            }
            const radius = Math.hypot(x,y)
            if (radius <= DEADZONE) continue
            const speed = digital ? 1 : (Math.min(1,radius) - DEADZONE) / (1 - DEADZONE)
            // Usar una sola dirección, sin sumar dos palancas ni acelerar en diagonal.
            if (speed <= strongest) continue
            strongest = speed
            out.x = x / radius * speed
            out.y = y / radius * speed
        }
        baseline = false
        out.active = strongest > 0 || out.slide || out.skill
        return out
    }
    return {read, reset}
})()
