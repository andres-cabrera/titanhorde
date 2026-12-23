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
    section('function gameStep(ts)', '    const now = ts - state.pausedMs') + '}',
    'setupControls(); ({resizeCanvas, draw, gameStep})',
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
        Berserker:{anchor:p=>({x:p.x, y:p.y})}, introHold:()=>false, afkOn:()=>false,
        requestAnimationFrame:()=>1, gameLoop(){},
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

// Al medir por segunda vez, el rectángulo ya incluye el margen de la primera.
function duelFixture(touch = true) {
    const f = screenFixture(touch)
    f.state.duelLayout = true
    const props = new Map()
    const insets = []
    f.document.body = {style:{
        getPropertyValue(key) { return props.get(key) || '' },
        setProperty(key, value) {
            props.set(key, value)
            if (key === '--duel-inset') insets.push(value)
        },
    }}
    const inset = () => parseFloat(props.get('--duel-inset') || '0')
    f.canvas.parentElement.getBoundingClientRect = () => {
        f.stats.reads++
        return {top:70 + inset()}
    }
    return {...f, inset, insets}
}

test('duelo vertical a 390 px de ancho encuadra igual con barras y a pantalla completa sin borrar el canvas', () => {
    const {window,document,canvas,resizeCanvas,resize,draw,stats,insets,state} = duelFixture()
    window.innerHeight = 673 // 585 disponibles, justo en el límite
    resizeCanvas()
    assert.deepEqual([canvas.width,canvas.height],[360,585])
    const first = draw()
    stats.writes.length = insets.length = 0
    document.fullscreenElement = {}
    window.innerHeight = 837
    resize()
    const full = draw()
    assert.deepEqual([full.camY,full.world],[first.camY,first.world])
    assert.equal(state.camK,1)
    for (let i=0; i<5; i++) { resize(); draw() }
    assert.deepEqual(insets,['82px'])
    window.innerHeight = 853
    resize()
    draw()
    assert.deepEqual(insets,['82px','90px'])
    assert.deepEqual(stats.writes,[])
})

test('duelo en pantalla corta respeta la altura disponible de verdad con XP y consejo visibles', () => {
    const {window,canvas,resizeCanvas,inset} = duelFixture()
    window.innerHeight = 837
    resizeCanvas()
    assert.equal(inset(),82)
    canvas.parentElement.nextElementSibling = {
        offsetHeight:20, nextElementSibling:{hidden:true,offsetHeight:100,nextElementSibling:{offsetHeight:18}},
    }
    window.innerHeight = 700
    resizeCanvas()
    assert.equal(inset(),0)
    assert.equal(canvas.height,562) // 700 - 70 - (20 + 6) - (18 + 6) - 18
    window.innerHeight = 723
    resizeCanvas()
    assert.equal(canvas.height,585)
    assert.equal(inset(),0)
})

test('girar el duelo y volver al menú no acumula márgenes ni los traslada a otra partida', () => {
    const {state,window,resizeCanvas,resize,draw,canvas,inset} = duelFixture()
    window.innerHeight = 837
    resizeCanvas()
    assert.equal(inset(),82)
    window.innerWidth = 844
    window.innerHeight = 390
    resize()
    draw()
    assert.deepEqual([canvas.width,canvas.height,inset()],[814,302,0])
    window.innerWidth = 390
    window.innerHeight = 837
    resize()
    draw()
    assert.deepEqual([canvas.width,canvas.height,inset()],[360,585,82])
    resize()
    state.active = false
    window.innerHeight = 807
    draw()
    state.active = true
    resizeCanvas()
    assert.deepEqual([canvas.height,inset()],[585,67])
    state.duelLayout = false
    resizeCanvas()
    assert.deepEqual([canvas.height,inset()],[719,0])
})

test('duelo a media resolución conserva el encuadre CSS y redondea el lienzo interno una vez', () => {
    const {state,window,resizeCanvas,draw,stats,canvas,inset} = duelFixture()
    window.innerHeight = 837
    state.renderK = .5
    resizeCanvas()
    resizeCanvas()
    assert.deepEqual(stats.writes,[['width',180],['height',293]])
    assert.deepEqual(canvas.style,{width:'360px',height:'585px'})
    assert.equal(draw().cssScale,2)
    assert.equal(inset(),82)
    state.renderK = 1
    resizeCanvas()
    assert.deepEqual([canvas.width,canvas.height,inset()],[360,585,82])
    assert.deepEqual(canvas.style,{width:'',height:''})
})

test('Android sin puntero táctil informado aplica el límite redondeado, PC vertical conserva su altura', () => {
    const {window,document,canvas,resizeCanvas,inset} = duelFixture(false)
    window.innerWidth = 393
    window.innerHeight = 844
    resizeCanvas()
    assert.deepEqual([canvas.width,canvas.height,inset()],[363,756,0])
    document.fullscreenElement = {}
    resizeCanvas()
    assert.deepEqual([canvas.width,canvas.height,inset()],[363,756,0])
    window.TITAN_ANDROID = true
    resizeCanvas()
    assert.deepEqual([canvas.width,canvas.height,inset()],[363,590,83])
})


for (const flag of ['options','over']) {
    test('el duelo congelado se ajusta una sola vez al girar con ' + flag, () => {
        const {window,state,resizeCanvas,resize,gameStep,canvas,inset} = duelFixture()
        Object.assign(state,{berserker:{zoom:.6},lastFrame:100,pausedMs:0,[flag]:true})
        window.innerHeight = 844
        resizeCanvas()
        assert.equal(inset(),85)
        window.innerWidth = 844
        window.innerHeight = 390
        for (let i=0; i<5; i++) resize()
        gameStep(116)
        gameStep(132)
        assert.deepEqual([canvas.width,canvas.height,inset()],[814,302,0])
        assert.equal(state.drawCount,1)
        assert.equal(state.lastFrame - state.pausedMs,100)
        assert.equal(state[flag],true)
        window.innerWidth = 390
        window.innerHeight = 844
        resize()
        gameStep(148)
        gameStep(164)
        assert.deepEqual([canvas.width,canvas.height,inset()],[360,585,85])
        assert.equal(state.drawCount,2)
        assert.equal(state.lastFrame - state.pausedMs,100)
    })
}
