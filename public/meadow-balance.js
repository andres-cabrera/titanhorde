// Única tabla de Praderas para el combate, el Bestiario y la Wiki.
// Los multiplicadores operan sobre la especie común antes de redondear HP o daño.
;(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory()
    else root.MeadowBalance = factory()
})(globalThis, function () {
    'use strict'
    const elite = Object.freeze({ hp: 4, dmg: 3 })
    const species = {
        rat:   { hp: 1,   dmg: 1,    xp: 1, speed: 1,    minutes: [0,5,10] },
        bat:   { hp: 1.2, dmg: 1.15, xp: 2, speed: 1.3,  minutes: [1,6,11] },
        slime: { hp: 1.6, dmg: 1.4,  xp: 3, speed: 1.05, minutes: [2,7,12] },
        mimic: { hp: 1.9, dmg: 1.75, xp: 4, speed: 0.55, minutes: [4,8,13] }
    }
    // Se calculan una sola vez, fuera de las oleadas. Las grandes conservan
    // el incremento fijo de la prueba anterior. Las élites parten de la común.
    const profiles = {}
    for (const [kind, base] of Object.entries(species)) {
        Object.freeze(base.minutes)
        Object.freeze(base)
        profiles[kind] = {
            common: Object.freeze({ hp: base.hp, dmg: base.dmg }),
            big: Object.freeze({ hp: base.hp + 1, dmg: base.dmg + 1 }),
            elite: Object.freeze({ hp: base.hp * elite.hp, dmg: base.dmg * elite.dmg })
        }
    }
    function stats(kind, rank) {
        return profiles[kind][rank || 'common']
    }
    return Object.freeze({ species: Object.freeze(species), elite, stats })
})
