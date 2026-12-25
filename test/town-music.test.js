'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const mixer = new vm.Script(fs.readFileSync(path.join(__dirname, '../public/audio.js'), 'utf8'))
const file = './assets/music/windmill-village.mp3'
const leaves = './assets/sfx/town-leaves.mp3'
const people = './assets/sfx/town-people.mp3'
const invasion = './assets/music/epic-battle-loop.ogg'
const invasionMp3 = './assets/music/epic-battle.mp3'
const abyss = './assets/music/battlefield4.mp3'
const crisis = './assets/music/crisis.mp3'
const flush = () => new Promise(resolve => setImmediate(resolve))

// Medimos únicamente el enrutamiento y el reloj. No se leen pistas ni se genera audio.
function fixture({ delayed = false, decodeError = false, air = false, lateAir = false, bossReady = false, delayedPlay = false, crisisReady = false, lateCrisis = false, blockCrisisMedia = false } = {}) {
    const sources = [], elements = [], requests = [], timers = new Set(), defer=new Set(), pendingPlay=new Map()
    let ac, tick, resolveFetch, resolvePlay, resolveCrisis
    const pending = new Promise(resolve => { resolveFetch = resolve })

    const crisisPending = new Promise(resolve => { resolveCrisis = resolve })

    class Audio {
        constructor() {
            this.paused = true
            this.currentTime = 0
            this.readyState = 4
            this.events = {}
            elements.push(this)
        }
        addEventListener(type, listener) { this.events[type] = listener }
        play() {
            if (blockCrisisMedia && this.src === crisis) return Promise.reject(Object.assign(new Error("not allowed"), {name:"NotAllowedError"}))
            if (defer.has(this.src)) return new Promise((resolve,reject)=>{
                pendingPlay.set(this.src,{resolve:()=>{this.paused=false;resolve()},reject})
            })
            if (delayedPlay && this.src === invasionMp3) return new Promise(resolve => {
                resolvePlay = () => { this.paused = false; resolve() }
            })
            this.paused = false
        }
        pause() { this.paused = true }
    }
    class AudioContext {
        constructor() {
            ac = this
            this.state = 'running'
            this.currentTime = 0
            this.sampleRate = 128
        }
        createGain() {
            return {
                gain: { cancelScheduledValues() {}, setTargetAtTime(value) { this.value = value } },
                connect(out) { this.out = out }, disconnect() { this.disconnected = true }
            }
        }
        createDelay() { return { delayTime: {}, connect() {} } }
        createBiquadFilter() { return { frequency: {}, connect() {} } }
        createBuffer() { return { getChannelData: () => new Float32Array(128) } }
        createMediaElementSource(el) { return { connect(gain) { el.out = gain } } }
        createOscillator() { assert.fail('El Pueblo no debe activar el secuenciador') }
        decodeAudioData(data, ok, fail) {
            if (decodeError) return fail(new Error('decodificación no disponible'))
            ok({ duration: data.url===invasion ? 97.391 : 60, url: data.url })
        }
        createBufferSource() {
            const src = {
                connect(gain) { this.out = gain },
                start(at, offset) { this.at = at; this.offset = offset },
                stop(at = ac.currentTime) { this.stopped = true; this.stopAt = at; this.onended?.() }
            }
            sources.push(src)
            return src
        }
    }
    const ctx = {
        Audio, AudioContext,
        localStorage: { getItem: key => key === 'titanhorde.volume' ? '{"music":0.62,"sfx":0.73}' : null, setItem() {} },
        setInterval(fn) { tick = fn; return 1 }, clearInterval() {},
        setTimeout(fn) { timers.add(fn); return fn }, clearTimeout(fn) { timers.delete(fn) },
        async fetch(url) {
            const ambient = air && (url === leaves || url === people)
            if (!ambient && !url.includes('/music/')) return { ok: false }
            requests.push(url)
            if (ambient ? lateAir : delayed) await pending
            if (lateCrisis && url === crisis) await crisisPending
            return { ok: ambient || url === file || (bossReady && url === invasion) || (crisisReady && url === crisis), arrayBuffer: async () => ({ url }) }
        }
    }
    mixer.runInNewContext(ctx)
    ctx.Sound.unlock()
    return {
        ac, sources, requests, elements, sound: ctx.Sound, music: ctx.Sound.music,
        active: url => sources.filter(s => !s.stopped && (!url || s.buffer.url === url)),
        tick: () => tick(), resolveFetch, resolveCrisis, resolvePlay: () => resolvePlay?.(),
        delay: url=>defer.add(url), letPlay(url) { defer.delete(url); pendingPlay.get(url)?.resolve(); pendingPlay.delete(url) },
        rejectPlay(url) { pendingPlay.get(url)?.reject(new Error('not allowed')); pendingPlay.delete(url) },
        finishFades() { for (const fn of timers) { timers.delete(fn); fn() } }
    }
}

test('Pueblo · una sola pista en bucle, por debajo del menú y sujeta al volumen y silencio del usuario', async () => {
    const f = fixture()
    const menu = f.elements[0]
    assert.equal(f.music.track, 'menu')
    assert.deepEqual(f.requests, [])
    const user = menu.out.out, master = user.out
    const menuGain = menu.out.gain.value
    f.music.play('town')
    f.music.play('town')
    await flush()
    f.finishFades()
    assert.equal(f.music.track, 'town')
    assert.deepEqual(f.requests, [file])
    assert.equal(f.sources.length, 1)
    const src = f.sources[0]
    assert.equal(src.loop, true)
    assert.ok(src.out.gain.value > 0 && src.out.gain.value < 0.17 && src.out.gain.value < menuGain)
    assert.ok(menu.paused)
    assert.equal(src.out.out, user)
    assert.equal(user.gain.value, 0.62)
    assert.equal(master.gain.value, 0.6)
    assert.equal(f.sound.levels.sfx, 0.73)
    f.sound.setMuted(true)
    assert.equal(master.gain.value, 0)
    f.sound.setMuted(false)
    assert.equal(master.gain.value, 0.6)
    f.sound.setLevel('music', 0.41)
    assert.equal(user.gain.value, 0.41)
    f.music.play('menu')
    f.finishFades()
    assert.equal(src.stopped, true)
    assert.equal(menu.paused, false)
    assert.equal(menu.out.gain.value, menuGain)
    assert.equal(user.gain.value, 0.41)
})

test('Pueblo · dos pausas conservan la posición y al salir hacia ABYSS termina el bucle', async () => {
    const f = fixture()
    f.music.play('town')
    await flush()
    const src = f.sources[0]
    f.ac.currentTime = src.at + 18
    f.music.hold('hidden', true)
    f.music.hold('orientation', true)
    assert.ok(src.stopped)
    f.ac.currentTime += 23
    f.music.hold('hidden', false)
    assert.equal(f.sources.length, 1)
    f.music.hold('orientation', false)
    assert.equal(f.sources.length, 2)
    const resumed = f.sources[1]
    assert.ok(Math.abs(resumed.offset - 18) < 1e-6)
    f.music.play('dark')
    f.finishFades()
    assert.equal(resumed.out.gain.value, 0)
    assert.ok(resumed.stopped)
    assert.equal(f.music.track, 'dark')
    assert.equal(f.elements.at(-1).paused, false)
})

test('Pueblo · una carga tardía no interrumpe el menú ni se duplica al volver', async () => {
    const f = fixture({ delayed: true })
    f.music.play('town')
    f.music.play('menu')
    f.resolveFetch()
    await flush()
    f.finishFades()
    assert.equal(f.sources.length, 0)
    assert.equal(f.elements[0].paused, false)
    f.music.play('town')
    await flush()
    assert.equal(f.sources.length, 1)
    assert.deepEqual(f.requests, [file])
})

test('Pueblo · si falla Web Audio se usa el mismo MP3 y ante el segundo fallo queda en silencio', async () => {
    const f = fixture({ decodeError: true })
    f.music.play('town')
    await flush()
    f.finishFades()
    const fallback = f.elements.find(el => el.src === file)
    assert.ok(fallback)
    assert.equal(fallback.loop, true)
    assert.equal(fallback.paused, false)
    assert.ok(fallback.out.gain.value > 0 && fallback.out.gain.value < 0.17)
    fallback.events.error()
    f.ac.currentTime = 10
    f.tick()
    assert.equal(f.sources.length, 0)
    assert.equal(f.elements[0].paused, true)
    f.music.play('menu')
    assert.equal(f.elements[0].paused, false)
})

test('Pueblo · preparar BOSSFIGHT no cambia el tema y el duelo empieza con su propio reloj', async () => {
    const f = fixture()
    f.music.play('town')
    await flush()
    const town = f.sources[0]
    f.ac.currentTime = town.at + 42
    f.music.prepareDuel()
    await flush()
    assert.equal(f.music.track, 'town')
    assert.ok(!town.stopped)
    f.music.play('berserker')
    f.music.restartDuel()
    f.finishFades()
    assert.equal(f.music.track, 'berserker')
    assert.equal(f.music.position, 0)
    assert.ok(town.stopped)
    assert.equal(town.out.gain.value, 0)
})

function near(value, expected) {
    assert.ok(Math.abs(value - expected) < 1e-6, value + ' ≈ ' + expected)
}

test('Pueblo · plaza, paseo y diálogo ajustan las dos capas de efectos sin tocar la música', async () => {
    const f = fixture({ air: true })
    assert.deepEqual(f.requests, [])
    f.music.play('town')
    await flush()
    const [wind] = f.active(leaves), [voices] = f.active(people), [song] = f.active(file)
    assert.equal(f.active().length, 3)
    assert.ok(wind.loop && voices.loop)
    const ambient = wind.out.out, music = song.out.out, musicLevel = song.out.gain.value
    assert.equal(voices.out.out, ambient)
    assert.notEqual(ambient, music)
    assert.equal(ambient.out, music.out)
    assert.equal(ambient.gain.value, 0.8)
    assert.equal(music.gain.value, 0.62)
    const mix = (plaza, quiet, rustle, crowd) => {
        f.sound.townMix(plaza, quiet)
        near(wind.out.gain.value, rustle)
        near(voices.out.gain.value, crowd)
        assert.equal(song.out.gain.value, musicLevel)
    }
    mix(1, false, 0.11, 0.26)
    mix(0.5, false, 0.17, 0.1475)
    mix(0, false, 0.23, 0.035)
    mix(1, true, 0.11 * 0.72, 0.26 * 0.50)
    mix(1, false, 0.11, 0.26)
    f.sound.setLevel('sfx', 0)
    assert.equal(ambient.gain.value, 0.8)
    f.sound.setLevel('sfx', 0.65)
    f.sound.setLevel('ambient', 0)
    assert.equal(f.sound.levels.sfx, 0.65)
    assert.equal(ambient.gain.value, 0)
    assert.equal(music.gain.value, 0.62)
    f.sound.setLevel('ambient', 0.48)
    f.sound.setLevel('music', 0)
    assert.equal(music.gain.value, 0)
    assert.equal(ambient.gain.value, 0.48)
    assert.equal(f.sources.length, 3)
})

test('Pueblo · sin fuentes huérfanas tras dos pausas, vuelta al menú y salto al duelo', async () => {
    const f = fixture({ air: true })
    f.music.play('town')
    await flush()
    f.ac.currentTime = 73
    const first = f.active()
    f.music.hold('hidden', true)
    f.music.hold('orientation', true)
    f.ac.currentTime += 25
    f.music.hold('hidden', false)
    assert.equal(f.active().length, 0)
    f.music.hold('orientation', false)
    await flush()
    assert.equal(f.active().length, 3)
    for (const url of [leaves, people]) {
        const old = first.find(s => s.buffer.url === url)
        assert.ok(old.out.disconnected)
        assert.equal(old.stopAt, 73)
        const [resumed] = f.active(url)
        near(resumed.offset, 13)
    }
    f.music.play('menu')
    f.finishFades()
    assert.equal(f.active().length, 0)
    f.music.play('town')
    await flush()
    assert.equal(f.active().length, 3)
    const ambient = f.active().filter(s => s.buffer.url !== file)
    for (const src of ambient) assert.equal(src.offset, 0)
    assert.deepEqual(f.requests.slice().sort(), [leaves, people, file].sort())
    f.music.play('berserker')
    f.finishFades()
    assert.equal(f.active().length, 0)
    for (const src of ambient) {
        assert.ok(src.stopAt <= f.ac.currentTime + 0.1)
        assert.equal(src.out.gain.value, 0)
        assert.ok(src.out.disconnected)
    }
})

test('Pueblo · la carga tardía de ambiente respeta la salida y la mezcla elegida al volver', async () => {
    const f = fixture({ air: true, lateAir: true })
    f.music.play('town')
    await flush()
    assert.equal(f.active(file).length, 1)
    f.music.play('menu')
    f.finishFades()
    f.resolveFetch()
    await flush()
    assert.equal(f.sources.length, 1)
    assert.equal(f.active().length, 0)
    f.music.play('town')
    f.sound.townMix(0, true)
    await flush()
    assert.equal(f.active().length, 3)
    near(f.active(leaves)[0].out.gain.value, 0.23 * 0.72)
    near(f.active(people)[0].out.gain.value, 0.035 * 0.50)
    assert.deepEqual(f.requests.slice().sort(), [leaves, people, file].sort())
    f.music.stop()
    f.finishFades()
    assert.equal(f.active().length, 0)
})

test('Pueblo · las tres pistas locales y la atribución se incluyen en la prueba privada', () => {
    const dist = path.join(__dirname, '../public')
    for (const asset of [file, leaves, people]) {
        assert.ok(fs.statSync(path.join(dist, asset)).size > 0)
    }
    for (const page of ['play/index.html','i18n.js','i18n-fr.js','i18n-pt.js','i18n-ja.js']) {
        const contents = fs.readFileSync(path.join(dist, page), 'utf8')
        const count = page === 'i18n.js' ? 2 : 1
        assert.equal((contents.match(/peritune\.com\/blog\/2021\/12\/29\/windmill_village\//g) || []).length, count)
        assert.equal((contents.match(/Windmill_Village.{0,200}creativecommons\.org\/licenses\/by\/4\.0\//g) || []).length, count)
    }
})

test('ABYSS · conservar la pista del mapa mientras carga Here They Come; el bucle entra una vez y no pierde el final', async () => {
    const f = fixture({bossReady:true, delayed:true})
    f.music.play('dark')
    const dark = f.elements.find(el=>el.src===abyss)
    f.finishFades()
    const initialGain = dark.out.gain.value
    f.music.prepareInvasion()
    f.music.beginInvasion()
    f.finishFades()
    assert.deepEqual(f.requests,[invasion])
    assert.equal(dark.paused,false)
    assert.equal(dark.out.gain.value,initialGain)
    assert.equal(f.music.track,'dark')
    f.resolveFetch()
    await flush()
    assert.equal(f.music.track,'boss')
    const boss = f.active(invasion)[0]
    assert.ok(boss?.loop)
    f.finishFades()
    assert.ok(dark.paused)
    f.music.hold('hidden',true)
    assert.ok(boss.stopped)
    f.music.hold('hidden',false)
    assert.equal(f.active(invasion).length,1)
    f.music.play('dark')
    f.finishFades()
    assert.equal(f.active(invasion).length,0)
    assert.equal(dark.paused,false)
})

test('ABYSS · una preparación tardía cancelada no invade el Pueblo', async () => {
    const f = fixture({bossReady:true,delayed:true})
    f.music.play('dark')
    f.music.prepareInvasion()
    f.music.beginInvasion()
    f.music.play('menu')
    f.resolveFetch()
    await flush()
    f.finishFades()
    assert.equal(f.music.track,'menu')
    assert.equal(f.active(invasion).length,0)
    assert.equal(f.elements[0].paused,false)
})

test('ABYSS · si falla el OGG, esperar reproducción del MP3 antes de bajar la pista del mapa', async () => {
    const f = fixture({delayedPlay:true})
    f.music.play('dark')
    f.music.beginInvasion()
    await flush()
    f.finishFades()
    const dark=f.elements.find(el=>el.src===abyss)
    const boss=f.elements.find(el=>el.src===invasionMp3)
    assert.ok(boss)
    assert.equal(dark.paused,false)
    assert.equal(f.music.track,'dark')
    f.resolvePlay()
    await flush()
    assert.equal(f.music.track,'boss')
    assert.ok(boss.out.gain.value>0)
    f.finishFades()
    assert.ok(dark.paused)
})


test('ABYSS real · a 2:22 se repite la invasión y a 2:30 no se apaga hasta oír el mapa', async () => {
    const f=fixture({bossReady:true})
    f.music.enterAbyss('dark')
    const dark=f.elements.find(e=>e.src===abyss)
    f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    f.music.prepareInvasion()
    await flush()
    f.ac.currentTime=45
    dark.currentTime=45
    f.music.beginInvasion()
    f.finishFades()
    const boss=f.active(invasion)[0]
    assert.ok(boss.loop)
    assert.ok(dark.paused)
    f.ac.currentTime=140
    f.tick()
    f.ac.currentTime=143
    f.tick()
    assert.ok(f.music.abyssDiagnostics.events.some(e=>e.event==='loop'))
    f.ac.currentTime=150
    f.delay(abyss)
    f.music.play('dark')
    f.finishFades()
    assert.equal(f.music.abyssDiagnostics.wanted,'dark')
    assert.equal(f.music.abyssDiagnostics.audible,'boss')
    assert.ok(!boss.stopped && boss.out.gain.value>0)
    assert.equal(dark.currentTime,45) // conservar el punto de salida
    f.letPlay(abyss)
    await flush()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    f.finishFades()
    assert.ok(boss.stopped)
    assert.ok(dark.out.gain.value>0 && !dark.paused)
})

test('ABYSS real · Crisis inmediatamente después de la invasión no abre hueco ni filtra una carga anterior', async () => {
    const f=fixture({bossReady:true})
    f.music.enterAbyss('dark')
    f.music.prepareInvasion()
    await flush()
    f.ac.currentTime=45
    f.music.beginInvasion(); f.finishFades()
    const boss=f.active(invasion)[0]
    f.delay(abyss); f.delay(crisis)
    f.ac.currentTime=150
    f.music.play('dark')
    f.music.crisis(true)
    f.finishFades()
    assert.equal(f.music.abyssDiagnostics.wanted,'crisis')
    assert.equal(f.music.abyssDiagnostics.audible,'boss')
    f.letPlay(abyss); await flush()
    const dark=f.elements.find(e=>e.src===abyss)
    assert.ok(dark.paused, 'la respuesta tardía del mapa no abre una segunda pista')
    assert.ok(!boss.stopped && boss.out.gain.value>0)
    f.letPlay(crisis); await flush(); f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'crisis')
    assert.ok(boss.stopped)
    f.music.crisis(false); f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    assert.ok(!dark.paused)
})

test('ABYSS real · atasco del reloj de audio recupera el bucle en memoria mientras vuelve el MP3', async () => {
    const f=fixture({bossReady:true})
    f.music.enterAbyss('dark')
    f.music.prepareInvasion(); await flush()
    f.ac.currentTime=45; f.music.beginInvasion(); f.finishFades()
    f.ac.currentTime=150; f.music.play('dark'); f.finishFades()
    const dark=f.elements.find(e=>e.src===abyss)
    dark.readyState=1
    dark.events.waiting?.()
    f.tick()
    f.ac.currentTime=151.1
    f.tick()
    assert.equal(f.music.abyssDiagnostics.wanted,'dark')
    assert.equal(f.music.abyssDiagnostics.audible,'boss')
    assert.equal(f.active(invasion).length,1)
    assert.ok(f.music.abyssDiagnostics.events.some(e=>e.event==='clock-stall'))
    assert.ok(f.music.abyssDiagnostics.events.some(e=>e.event==='bridge'))
    dark.readyState=4
    f.ac.currentTime=152.2
    dark.events.playing?.()
    f.tick()
    f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    assert.equal(f.active(invasion).length,0)
})

test('ABYSS real · pausa doble, respuesta tardía y salida al Pueblo sin pistas huérfanas', async () => {
    const f=fixture({bossReady:true})
    f.music.enterAbyss('dark'); f.music.prepareInvasion(); await flush()
    f.ac.currentTime=45; f.music.beginInvasion(); f.finishFades()
    f.ac.currentTime=149; f.delay(abyss); f.music.play('dark')
    f.music.hold('options',true); f.music.hold('hidden',true)
    assert.equal(f.active(invasion).length,0)
    f.letPlay(abyss); await flush()
    f.music.hold('options',false)
    assert.equal(f.active(invasion).length,0)
    f.music.hold('hidden',false); f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    f.music.play('town'); await flush(); f.finishFades()
    assert.equal(f.music.abyssDiagnostics,null)
    assert.equal(f.active(invasion).length,0)
    assert.equal(f.active(file).length,1)
    assert.ok(f.elements.find(e=>e.src===abyss).paused)
})

test('ABYSS real · rechazo de play() no silencia el tema anterior y permite reintento',async()=>{
    const f=fixture({bossReady:true})
    f.music.enterAbyss('dark'); f.music.prepareInvasion(); await flush()
    f.ac.currentTime=45; f.music.beginInvasion(); f.finishFades()
    f.ac.currentTime=150; f.delay(abyss); f.music.play('dark')
    f.rejectPlay(abyss); await flush()
    assert.equal(f.music.abyssDiagnostics.audible,'boss')
    assert.ok(f.music.abyssDiagnostics.events.some(e=>e.event==='play-rejected'))
    f.ac.currentTime=152; f.tick()
    f.letPlay(abyss); await flush(); f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    assert.equal(f.active(invasion).length,0)
})


test('ABYSS Crisis · precarga fuera del arranque, evita play() bloqueado, conserva reloj y salida', async () => {
    const f=fixture({bossReady:true, crisisReady:true, blockCrisisMedia:true})
    f.music.enterAbyss('dark')
    const dark=f.elements.find(el=>el.src===abyss)
    f.finishFades()
    f.ac.currentTime=7.9; f.tick()
    assert.ok(!f.requests.includes(crisis))
    f.ac.currentTime=8.1; f.tick(); await flush()
    assert.ok(f.music.abyssDiagnostics.events.some(e=>e.track==='crisis' && e.event==='buffer-ready'))
    f.ac.currentTime=16; f.tick()
    assert.equal(f.requests.filter(url=>url===crisis).length,1)
    assert.equal(f.active(crisis).length,0)
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    f.music.prepareInvasion(); await flush()
    dark.currentTime=52.69
    f.ac.currentTime=49.21; f.music.beginInvasion(); f.finishFades()
    const boss=f.active(invasion)[0]
    f.ac.currentTime=209.19
    f.delay(abyss); f.music.play('dark'); f.music.crisis(true)
    const c=f.active(crisis)[0]
    assert.ok(c?.loop && c.offset===0)
    assert.equal(f.music.abyssDiagnostics.audible,'crisis')
    assert.ok(!boss.stopped, 'fundido en vez de corte')
    assert.equal(f.elements.some(e=>e.src===crisis),false)
    f.letPlay(abyss); await flush(); f.finishFades()
    assert.ok(dark.paused && boss.stopped)
    assert.equal(f.active(crisis).length,1)
    assert.ok(!f.music.abyssDiagnostics.events.some(e=>e.event==='play-rejected' && e.track==='crisis'))
    f.ac.currentTime=c.at+49.90
    near(f.music.crisisTime,49.90)
    f.music.hold('hidden',true)
    assert.ok(c.stopped)
    near(f.music.crisisTime,49.90)
    f.ac.currentTime+=20
    f.music.hold('hidden',false)
    near(f.active(crisis)[0].offset,49.90)
    f.music.crisis(false); f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    near(dark.currentTime,52.69)
    assert.equal(f.active(crisis).length,0)
    f.music.play('town'); await flush(); f.finishFades()
    assert.ok(c.out.disconnected)
    assert.equal(f.active(file).length,1)
    f.music.enterAbyss('dark'); f.ac.currentTime+=8.1; f.tick(); await flush()
    assert.equal(f.requests.filter(url=>url===crisis).length,2, 'solo un búfer por partida')
})

test('ABYSS Crisis · decodificación tardía no silencia la invasión ni suena tras recuperar vida', async () => {
    const f=fixture({bossReady:true, crisisReady:true, lateCrisis:true})
    f.music.enterAbyss('dark')
    f.music.prepareInvasion(); await flush()
    f.ac.currentTime=45; f.music.beginInvasion(); f.finishFades(); f.tick()
    const boss=f.active(invasion)[0]
    f.ac.currentTime=209.19; f.delay(abyss); f.music.play('dark'); f.music.crisis(true)
    assert.equal(f.music.abyssDiagnostics.audible,'boss')
    assert.equal(f.music.crisisTime,0)
    assert.ok(!boss.stopped && boss.out.gain.value>0)
    f.music.crisis(false); f.resolveCrisis(); await flush()
    assert.equal(f.active(crisis).length,0)
    f.letPlay(abyss); await flush(); f.finishFades()
    assert.equal(f.music.abyssDiagnostics.audible,'dark')
    f.music.crisis(true)
    assert.equal(f.active(crisis).length,1)
    f.music.play('town'); await flush(); f.finishFades()
    assert.equal(f.active(crisis).length,0)
    assert.equal(f.active(file).length,1)
})

test('ABYSS Crisis · carga cancelada al salir y alternativa rechazada sin cortar el mapa', async () => {
    const f=fixture({crisisReady:true, lateCrisis:true})
    f.music.enterAbyss('dark'); f.ac.currentTime=8.1; f.tick()
    f.music.crisis(true); f.music.play('town'); f.resolveCrisis(); await flush(); f.finishFades()
    assert.equal(f.active(crisis).length,0)
    assert.equal(f.active(file).length,1)
    const g=fixture({blockCrisisMedia:true})
    g.music.enterAbyss('dark'); g.ac.currentTime=8.1; g.tick(); await flush()
    g.music.crisis(true); await flush(); g.finishFades()
    assert.equal(g.music.abyssDiagnostics.audible,'dark')
    assert.ok(g.music.abyssDiagnostics.events.some(e=>e.event==='buffer-fallback' && e.track==='crisis'))
    assert.ok(g.music.abyssDiagnostics.events.some(e=>e.event==='play-rejected' && e.detail==='NotAllowedError'))
    assert.equal(g.elements.find(e=>e.src===abyss).paused,false)
    g.ac.currentTime=10; g.tick(); await flush()
    assert.equal(g.requests.filter(url=>url===crisis).length,1)
})

test('Pueblo · mute maestro mantiene volúmenes y permite retirar el oyente al salir',async()=>{
    const f=fixture({air:true})
    f.music.play('town')
    await flush()
    const levels=JSON.stringify(f.sound.levels)
    const states=[]
    const unsubscribe=f.sound.onChange(muted=>states.push(muted))
    f.sound.toggle()
    assert.equal(f.sound.muted,true)
    f.sound.toggle()
    assert.equal(f.sound.muted,false)
    assert.equal(JSON.stringify(f.sound.levels),levels)
    assert.deepEqual(states,[true,false])
    unsubscribe()
    f.sound.toggle()
    assert.deepEqual(states,[true,false])
    assert.equal(f.sound.muted,true)
})
