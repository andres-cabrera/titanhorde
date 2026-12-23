'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const script = new vm.Script(fs.readFileSync('public/audio.js', 'utf8'))
const flush = () => new Promise(resolve => setImmediate(resolve))
const kind = url => url.includes('finale.mp3') ? 'finale' : url.includes('just-a-little-longer.mp3') ? 'duel' : 'other'

// Reloj de AudioContext y decodificación controlados. El secuenciador, los
// cambios de pista y la gestión de cada pausa son los reales de public/audio.js.
async function setup({ web = true, html = true, missing = [], slow = [] } = {}) {
    const sources = [], requests = [], elements = [], gains = [], release = {}
    let ac, tick
    class AudioContext {
        constructor() { ac = this; this.state = 'running'; this.sampleRate = 1000; this.currentTime = 0 }
        createGain() {
            const node = {
                gain: { cancelScheduledValues() {}, setTargetAtTime(v) { this.target = v } },
                connect(output) { this.output = output }, disconnect() {},
            }
            gains.push(node)
            return node
        }
        createBiquadFilter() { return { frequency: {}, connect() {} } }
        createDelay() { return { delayTime: {}, connect() {} } }
        createBuffer() { return { getChannelData: () => new Float32Array(1000) } }
        createMediaElementSource() { return { connect() {} } }
        decodeAudioData(id, ok, bad) {
            if (missing.includes(id)) return bad(new Error('audio ausente'))
            const length = id === 'finale' ? 8892 : 78000
            ok({ id, length, duration: length / 1000, sampleRate: 1000, numberOfChannels: 1, getChannelData: () => new Float32Array(length) })
        }
        createBufferSource() {
            return {
                connect(output) { this.output = output },
                start(at, offset) { this.at = at; this.offset = offset; sources.push(this) },
                stop(at) { this.stopAt = at },
            }
        }
    }
    class Audio {
        constructor() { elements.push(this); this.currentTime = 0; this.paused = true; this.plays = 0; this.events = {} }
        addEventListener(event, fn) { this.events[event] = fn }
        play() { this.paused = false; this.plays++; this.ended = false }
        pause() { this.paused = true }
        finish() { this.pause(); this.ended = true; this.events.ended() }
    }
    const ctx = {
        AudioContext, Audio: html ? Audio : undefined, setTimeout() {}, clearTimeout() {},
        setInterval(fn) { tick = fn; return 1 }, clearInterval() {},
        fetch: web ? async url => {
            const id = kind(url)
            if (id === 'other') return { ok: false } // efectos
            requests.push(url)
            if (slow.includes(id)) await new Promise(resolve => { release[id] = resolve })
            return { ok: true, arrayBuffer: async () => id }
        } : undefined,
    }
    script.runInNewContext(ctx)
    const { Sound } = ctx
    const { music } = Sound
    music.play('berserker')
    Sound.unlock()
    music.prepareDuel()
    music.restartDuel()
    await flush()
    ac.currentTime = 60.05
    return { Sound, music, ac, sources, requests, release, master: gains[0], tick, el: id => elements.find(a => kind(a.src) === id) }
}

test('derrota corta el combate, reproduce el final una vez por el bus musical y espera la revancha', async () => {
    const { Sound, music, ac, sources, requests, tick, master } = await setup()
    assert.equal(requests.length, 2)
    for (const url of requests) assert.ok(fs.existsSync('public/' + url.split('?')[0]))
    const [duel] = sources
    assert.equal(duel.buffer.id, 'duel')
    assert.equal(sources.length, 1)
    assert.equal(music.position, 60)
    music.finishDuel(false)
    const finale = sources.at(-1)
    assert.equal(finale.buffer.id, 'finale')
    assert.equal(finale.loop, false)
    assert.equal(finale.offset, 0)
    assert.equal(duel.output.gain.target, 0)
    assert.ok(duel.stopAt <= ac.currentTime + 0.04)
    assert.ok(finale.at >= ac.currentTime && finale.at < ac.currentTime + 0.02)
    assert.equal(finale.output.output, duel.output.output)
    Sound.setMuted(true)
    assert.equal(master.gain.target, 0)
    Sound.setLevel('music', 0.37)
    assert.equal(finale.output.output.gain.target, 0.37)
    music.finishDuel(false)
    ac.currentTime = finale.at + finale.buffer.duration
    finale.onended()
    Sound.setMuted(false)
    music.hold('hidden', true)
    music.hold('hidden', false)
    music.crisis(true)
    Sound.unlock()
    music.finishDuel(false)
    ac.currentTime += 200
    tick()
    assert.equal(music.position, 60)
    assert.equal(sources.length, 2)
    music.restartDuel()
    assert.equal(sources.at(-1).buffer.id, 'duel')
    assert.equal(sources.at(-1).offset, 0)
    assert.equal(sources.at(-1).loop, true)
    assert.equal(music.position, 0)
    assert.equal(requests.length, 2)
})

test('pausas superpuestas continúan la guitarra y un ended tardío no interrumpe el nuevo intento', async () => {
    const { music, ac, sources } = await setup()
    music.finishDuel(false)
    const first = sources.at(-1)
    ac.currentTime = first.at + 2
    music.hold('options', true)
    music.hold('hidden', true)
    ac.currentTime += 52
    music.hold('options', false)
    assert.equal(sources.length, 2)
    music.hold('hidden', false)
    const resumed = sources.at(-1)
    assert.equal(resumed.offset, 2)
    first.onended()
    music.restartDuel()
    assert.ok(resumed.stopAt <= sources.at(-1).at)
    assert.equal(sources.at(-1).buffer.id, 'duel')
    ac.currentTime += 40
    music.finishDuel(false)
    resumed.onended()
    music.hold('options', true)
    music.hold('options', false)
    const next = sources.at(-1)
    assert.equal(next.buffer.id, 'finale')
    assert.equal(next.offset, 0)
    music.play('menu')
    assert.ok(next.stopAt > 0)
    assert.equal(music.track, 'menu')
    music.play('berserker')
    music.restartDuel()
    music.finishDuel(true)
    assert.equal(sources.at(-1).buffer.id, 'duel')
    assert.equal(sources.at(-1).output.gain.target, 0.34 * 0.60)
})

test('si el bucle llega durante el final, o el final durante la revancha, no se superponen', async () => {
    for (const late of ['duel', 'finale']) {
        const { music, sources, release } = await setup({ slow: [late] })
        music.finishDuel(false)
        if (late === 'finale') music.restartDuel()
        const count = sources.length
        release[late]()
        await flush()
        assert.equal(sources.length, count)
        assert.equal(sources.at(-1).buffer.id, late === 'duel' ? 'finale' : 'duel')
    }
})

for (const web of [false, true]) {
    test('HTMLAudio sin repetición ni arranque al recuperar el foco' + (web ? ' si falla la decodificación' : ''), async () => {
        const { music, el, tick } = await setup({ web, missing: ['duel', 'finale'] })
        const duel = el('duel'), finale = el('finale')
        assert.equal(duel.paused, false)
        assert.equal(finale.plays, 0)
        duel.currentTime = 52.8
        music.finishDuel(false)
        assert.equal(duel.paused, true)
        assert.equal(finale.loop, false)
        assert.equal(finale.plays, 1)
        finale.currentTime = 2.3
        music.hold('hidden', true)
        assert.equal(finale.paused, true)
        music.hold('hidden', false)
        assert.equal(finale.currentTime, 2.3)
        finale.finish()
        music.hold('options', true)
        music.hold('options', false)
        tick()
        assert.equal(finale.plays, 2)
        assert.equal(music.position, 52.8)
        music.restartDuel()
        assert.equal(finale.currentTime, 0)
        assert.equal(duel.paused, false)
        assert.equal(duel.currentTime, 0)
        music.finishDuel(false)
        assert.equal(finale.plays, 3)
    })
}

test('si el cierre no está disponible hay silencio y se puede reintentar', async () => {
    const { music, sources, tick } = await setup({ html: false, missing: ['finale'] })
    music.finishDuel(false)
    tick()
    music.hold('options', true)
    music.hold('options', false)
    assert.equal(sources.length, 1)
    assert.ok(sources[0].stopAt > 0)
    music.restartDuel()
    assert.equal(sources.length, 2)
    assert.equal(sources.at(-1).offset, 0)
})
