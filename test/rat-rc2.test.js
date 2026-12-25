'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const load = file => fs.readFileSync(path.join(__dirname, '../public', file), 'utf8')
const game = load('titan-horde.js')
const section = (from, to) => game.slice(game.indexOf(from), game.indexOf(to, game.indexOf(from)))
const renderer = new vm.Script([
    load('creature-art.js'),
    section('const touchDist =', '\n'),
    section('const RAT =', 'const monsterSheets ='),
    section('class Foe {', '// ================= JEFE DEL MAPA'),
    '({Foe, touchDist})'
].join('\n;\n'))

// Usamos el cálculo real de la primera pasada, compartido por sombra, cuerpo y barra.
function render(coverArt, attrs = {}, stage = true) {
    const state = {
        mapId: stage ? 'MEADOW' : 'SHADOW', match: stage ? {} : null,
        player: { x: 0.1, y: 0.2, size: 0.05 }
    }
    const context = {
        state, LEVEL_1: { map: 'MEADOW' }, SIZE: 0.05, AURA_COLORS: {},
        dom: { canvas: { width: 354, height: 688 } }, foePass: 'shadow',
        hasArenaBonus: () => false, ratSheet: () => ({}), monsterSheet: () => ({}),
        footShadow: s => ({ width: s, height: s }), ctx: { drawImage() {} }
    }
    const { Foe, touchDist } = renderer.runInNewContext(context)
    const rat = Object.assign(Object.create(Foe.prototype), {
        x: 0.131, y: 0.2, kind: 'rat', size: 0.05, seed: 0, hitAt: -Infinity, ...attrs
    })
    const distance = touchDist(rat, state.player)
    rat.draw(null, { world: 963, camX: 0, camY: 0, frame: 1, time: 13200, coverArt })
    assert.equal(touchDist(rat, state.player), distance)
    assert.equal(rat.size, attrs.size ?? 0.05)
    return rat.rd
}

for (const cover of [true, false]) {
    const name = cover ? 'Oficial' : 'Retro'
    test(name + ' · la rata común de Praderas conserva los pies y el alcance al morder', () => {
        const meadow = render(cover)
        const original = render(cover, {}, false)
        assert.equal(meadow.cx, original.cx)
        assert.equal(meadow.feet, original.feet)
        assert.equal(meadow.row, original.row)
        assert.equal(meadow.frame, original.frame)
        assert.ok(meadow.w >= original.w * 0.50 && meadow.w <= original.w * 0.54)
        assert.ok(meadow.h >= original.h * 0.48 && meadow.h <= original.h * 0.56)
        assert.ok(meadow.s < original.s && meadow.u < original.u)
    })

    test(name + ' · las otras criaturas mantienen su escala', () => {
        for (const attrs of [
            { big: true, size: 0.0675 }, { elite: true, size: 0.06 }, { special: true },
            { boss: true }, { kind: 'bat' }, { kind: 'slime' }, { kind: 'mimic' }
        ]) {
            const meadow = render(cover, attrs)
            const original = render(cover, attrs, false)
            for (const key of ['w', 'h', 's', 'u', 'cx', 'feet']) {
                assert.equal(meadow[key], original[key], JSON.stringify(attrs) + ' · ' + key)
            }
        }
    })
}
