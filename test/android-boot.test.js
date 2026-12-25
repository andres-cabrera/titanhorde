const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

// Ejecutar el script de entrada real antes de los scripts defer, con las API del
// teléfono simuladas. La activación debe suceder dentro del primer gesto.
const html = fs.readFileSync('public/play/index.html', 'utf8')
const bootScript = html.slice(html.indexOf('id="boot-screen"')).match(/<script>([\s\S]*?)<\/script>/)[1]

function phone({ ua = 'Chrome Android', platform, app, mode, back, webkit, fail, audio = true, language = 'es' } = {}) {
    const calls = [], handlers = {}, elements = {}
    const box = {
        classList: { remove() {}, add() {} },
        querySelector(selector) {
            const id = selector.slice(11, -1)
            return elements[id] ??= { style: {}, focus() {}, contains(target) { return target === this } }
        }
    }
    const root = {}
    root[webkit ? 'webkitRequestFullscreen' : 'requestFullscreen'] = function (options) {
        calls.push(this === root ? options.navigationUI : 'invalid-target')
        if (fail === 'throw') throw Error('unsupported')
        if (fail === 'reject') return Promise.reject(Error('denied'))
        if (!webkit) return new Promise(() => {}) // la carga debe continuar aunque siga pendiente
    }
    const env = {
        TITAN_ANDROID: app,
        document: { getElementById: () => box, documentElement: root, readyState: 'complete' },
        navigator: { language, userAgent: ua, userAgentData: { platform } },
        matchMedia(query) { return { matches: query.includes('(display-mode: ' + mode + ')') || query.includes('pointer: coarse') } },
        sessionStorage: { getItem: () => back ? '1' : null, removeItem() {} },
        localStorage: { getItem: () => null },
        addEventListener(type, fn) { handlers[type] = fn },
        setTimeout() {}
    }
    env.window = env
    if (audio) env.Sound = { unlock() { calls.push('music') } }
    vm.runInNewContext(bootScript, env)
    const init = () => env.TitanBoot.start(() => calls.push('start'))
    const tap = (target = elements.connect) => handlers.click({ type: 'click', target })
    const key = key => handlers.keydown({ type: 'keydown', key, preventDefault() {}, stopPropagation() {} })
    return { env, root, calls, handlers, elements, tap, key, init }
}

test('Android pide pantalla completa una sola vez, con música y sin esperar la promesa', () => {
    const page = phone()
    page.init()
    assert.match(page.elements.hint.textContent, /pantalla completa/)
    page.tap({})
    page.key('Escape')
    assert.deepEqual(page.calls, [])
    page.tap()
    page.tap()
    page.key('Enter')
    assert.deepEqual(page.calls, ['music', 'hide', 'start'])
})

test('conexión antes de los scripts del juego, con teclado y detección por plataforma', () => {
    for (const key of [' ', 'Enter']) {
        const page = phone({ ua: 'Chrome', platform: 'Android', audio: false })
        page.key(key)
        assert.deepEqual(page.calls, ['hide'])
        page.init()
        assert.deepEqual(page.calls, ['hide', 'start'])
    }
})

test('denegación, excepción y respuesta sin promesa mantienen la conexión', async () => {
    for (const options of [{ fail: 'throw' }, { fail: 'reject' }, { webkit: true }]) {
        const page = phone(options)
        page.init()
        page.tap()
        await new Promise(resolve => setImmediate(resolve))
        page.tap()
        assert.deepEqual(page.calls, ['music', 'hide', 'start'])
    }
})

test('PC táctil, iOS, app, PWA y retorno al menú omiten la solicitud automática', () => {
    for (const options of [{ ua: 'Chrome Windows' }, { ua: 'iPhone' }, { app: true },
        { mode: 'fullscreen' }, { mode: 'standalone' }, { mode: 'minimal-ui' }]) {
        const page = phone(options)
        page.init()
        page.tap()
        assert.deepEqual(page.calls, ['start'])
        assert.equal(page.elements.hint.textContent, 'Tocá para conectar')
    }
    const back = phone({ back: true })
    back.init()
    assert.equal(back.handlers.click, undefined)
    assert.deepEqual(back.calls, ['start'])
})

test('se vuelve a verificar la disponibilidad y el estado de pantalla al tocar', () => {
    for (const state of [{ fullscreenElement: {} }, { webkitFullscreenElement: {} }, { fullscreenEnabled: false }]) {
        const page = phone()
        Object.assign(page.env.document, state)
        page.init()
        page.tap()
        assert.deepEqual(page.calls, ['start'])
    }
    const page = phone()
    delete page.root.requestFullscreen
    page.init()
    page.tap()
    assert.deepEqual(page.calls, ['start'])
})

test('Opciones informa un rechazo manual y permite volver a cambiar el modo',async()=>{
    const game=fs.readFileSync('public/titan-horde.js','utf8')
    const part=game.slice(game.indexOf('const fullscreen = (()'),game.indexOf('function registerApp()'))
    const message={},btn={dataset:{},setAttribute(){},addEventListener(){}}
    const doc={
        documentElement:{requestFullscreen:async()=>{throw Error('denied')}},
        querySelectorAll:q=>q==='[data-display-message]'?[message]:[btn],
        addEventListener(name,fn){this[name]=fn},
        exitFullscreen(){doc.fullscreenElement=null;doc.fullscreenchange()}
    }
    const env={document:doc,duelText:s=>s,I18n:{t:k=>k},navigator:{},matchMedia:()=>({matches:false})}
    const api=vm.runInNewContext(part+';fullscreen',env)
    api.init()
    api.toggle()
    await new Promise(resolve=>setImmediate(resolve))
    assert.match(message.textContent,/Podés seguir jugando/)
    assert.equal(api.on,false)
    doc.documentElement.requestFullscreen=()=>{doc.fullscreenElement=doc.documentElement;doc.fullscreenchange()}
    api.toggle()
    assert.equal(api.on,true)
    assert.equal(message.hidden,true)
    assert.equal(btn.dataset.i18n,'fullscreen.exit')
    api.toggle()
    assert.equal(api.on,false)
    assert.equal(btn.dataset.i18n,'fullscreen.enter')
})
