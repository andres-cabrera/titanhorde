const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const src = fs.readFileSync('public/titan-horde.js', 'utf8')
const section = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)))
// Ejecutar los controles y el armado de la vista hasta la primera operación de dibujo.
const script = new vm.Script([
    section('const WORLD_MIN =', 'const spawnK ='),
    section('function resizeCanvas()', 'function showMapMessage('),
    section('function cssScaleNow(', 'let foeBase ='),
    section('function setupControls()', '// Demo jugable:'),
    section('function draw() {', '    drawOutside(view)') + 'return view }',
    'setupControls(); ({resizeCanvas, draw})',
].join('\n'))

function screenFixture(touch = true) {
    const state = {active:true, frame:0, player:{x:1, y:1, size:.05}}
    const handlers = {}
    const window = {
        innerWidth:390, innerHeight:738,
        matchMedia: q => ({matches:touch && q === '(pointer: coarse)'}),
        addEventListener(name, fn) { handlers[name] = fn },
    }
    const stats = {reads:0, writes:[]}
    const dimensions = {width:360, height:650}
    const canvas = {
        style:{width:'', height:''},
        parentElement:{getBoundingClientRect() { stats.reads++; return {top:70} }},
        get clientWidth() { return parseFloat(this.style.width) || this.width },
    }
    for (const key of ['width','height']) Object.defineProperty(canvas, key, {
        get() { return dimensions[key] },
        set(value) { stats.writes.push([key,value]); dimensions[key] = value },
    })
    const document = {querySelectorAll:()=>[]}
    const context = {
        state, window, document, dom:{canvas, ultimateButton:{addEventListener(){}}},
        screens:{map:{classList:{contains:()=>state.active}}},
        Terrain:{wraps:()=>true, MAP_H:555/795}, clock:()=>1000, performance:{now:()=>1000}, clearInput(){},
    }
    const api = script.runInNewContext(context)
    return {...api, window, document, state, stats, canvas, resize:handlers.resize}
}

test('diez avisos de tamaño idéntico se resuelven en una medición, sin borrar el lienzo', () => {
    const {resize,draw,stats} = screenFixture()
    for (let i=0; i<10; i++) resize()
    assert.equal(stats.reads,0)
    draw()
    draw()
    assert.equal(stats.reads,1)
    assert.deepEqual(stats.writes,[])
})

test('si solo cambia el alto, aplica el último valor una sola vez antes de calcular la cámara', () => {
    const {window,resize,draw,stats,state} = screenFixture()
    for (let i=0; i<10; i++) { window.innerHeight++; resize() }
    assert.deepEqual(stats.writes,[])
    const view = draw()
    assert.equal(stats.reads,1)
    assert.deepEqual(stats.writes,[['height',660]])
    assert.equal(view.camY, 1.025 * view.world - 660/2)
    assert.equal(state.camK,1)
})

test('girar el celular en pausa ajusta el primer cuadro al volver y respeta el espacio de los controles', () => {
    const {window,resize,draw,stats,canvas} = screenFixture()
    window.innerWidth = 844
    window.innerHeight = 390
    canvas.parentElement.nextElementSibling = {offsetHeight:30}
    resize()
    assert.deepEqual(stats.writes,[])
    draw()
    assert.equal(canvas.width,814)
    assert.equal(canvas.height,266)
    assert.equal(stats.writes.length,2)
})

test('una salida con resize pendiente ignora el menú y al reingresar mide el tamaño actual de inmediato', () => {
    const {window,resize,resizeCanvas,draw,stats,state} = screenFixture()
    window.innerWidth = 500
    resize()
    state.active = false
    window.innerWidth = 600
    resize()
    draw()
    assert.equal(stats.reads,0)
    state.active = true
    window.innerWidth = 425
    resizeCanvas()
    assert.deepEqual(stats.writes,[['width',395]])
    draw()
    assert.equal(stats.reads,1)
})

test('la escala de dibujo reducida usa dimensiones finales y conserva el tamaño CSS', () => {
    const {canvas,state,stats,draw,resizeCanvas} = screenFixture()
    state.renderK = .5
    resizeCanvas()
    resizeCanvas()
    assert.equal(stats.writes.length,2)
    assert.equal(canvas.width,180)
    assert.equal(canvas.height,325)
    assert.deepEqual(canvas.style,{width:'360px',height:'650px'})
    assert.equal(draw().cssScale,2)
    state.renderK = 1
    resizeCanvas()
    assert.deepEqual(canvas.style,{width:'',height:''})
    assert.equal(draw().cssScale,1)
})

test('PC conserva el redimensionamiento inmediato y el encuadre propio de cada modo', () => {
    const {window,document,resize,canvas,stats,state} = screenFixture(false)
    window.innerWidth = 1920
    window.innerHeight = 918
    resize()
    assert.equal(canvas.width,1544)
    assert.equal(canvas.height,830)
    assert.equal(state.camK,.87)
    document.fullscreenElement = {}
    resize()
    assert.equal(canvas.width,1890)
    assert.equal(state.camK,1)
    assert.equal(stats.writes.length,3)
})
