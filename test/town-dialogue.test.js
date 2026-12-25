'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {world, distance} = require('../public/town-world')
require('../public/town-dialogue')
const {ambient, greet} = globalThis.TownDialogue

test('Pueblo · el chico y la tejedora conversan antes de que él salga a correr', () => {
    const model = world()
    const speakers = new Set()
    const child = model.people.find(p => p.role === 'child')
    for (let i = 0; i < 100; i++) {
        const line = ambient('es', model, {})
        assert.ok(line && line.text)
        assert.ok(distance(child, line.person) < 20)
        assert.equal(child.moving, false)
        speakers.add(line.person.role)
        model.tick(.05)
    }
    assert.deepEqual([...speakers], ['child', 'weaver'])
    model.tick(.1)
    model.tick(.1)
    assert.equal(child.moving, true)
})

test('Pueblo · las reacciones al equipo respetan la cercanía y las indicaciones de los guardias', () => {
    for (const [eq, pattern] of [[{}, /portal/], [{stage:2}, /armadura/], [{wings:true}, /alas/]]) {
        const model = world()
        for (let i = 0; i < 51; i++) model.tick(.1)
        const line = ambient('es', model, eq)
        assert.equal(line.person.role, 'merchant')
        assert.ok(distance(line.person, model.player) < 21)
        assert.match(line.text, pattern)
        assert.match(greet('es', line.person, eq), /portal/)
        assert.match(greet('es', {role:'guard'}, eq), /duelo/)
        assert.match(greet('es', {role:'ranger'}, eq), /Praderas/)
    }
})

test('Pueblo · todos los vecinos responden y la plaza alterna voces durante 90 s en cada idioma', () => {
    for (const lang of ['es', 'en', 'pt', 'fr', 'ja']) {
        const model = world()
        for (const p of model.people) {
            for (const eq of [{}, {stage:2}, {wings:true}]) {
                const text = greet(lang, p, eq)
                assert.ok(text && text.length <= 42, text)
            }
        }
        const voices = new Set()
        let pauses = 0
        for (let i = 0; i < 900; i++) {
            const line = ambient(lang, model, {})
            if (line) {
                assert.ok(line.text && line.text.length <= 42)
                assert.ok(model.people.includes(line.person))
                assert.ok(distance(line.person, model.player) < 108)
                voices.add(line.person.role)
            } else pauses++
            model.tick(.1)
        }
        assert.ok(voices.size >= 7)
        assert.ok(pauses > 0)
    }
})

test('Pueblo · el Fénix responde a dos admiradores en la plaza',()=>{
    const model=world()
    model.player.x=339
    const voices=[9,12,15,18,21].map(time=>ambient('es',{time,player:model.player,people:model.people}))
    assert.deepEqual(voices.map(v=>v.person.role),['engraver','phoenix','tailor','engraver','phoenix'])
    assert.match(voices[0].text,/hombreras del Fénix/)
    assert.match(voices[2].text,/amigo/)
    assert.match(voices[3].text,/guanteletes/)
})
