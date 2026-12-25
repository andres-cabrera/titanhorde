const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const src = fs.readFileSync('public/titan-horde.js', 'utf8')
const section = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)))
// Ejecutar los controles y el armado de la vista hasta la primera operación de dibujo.
const script = new vm.Script([
    section('const WORLD_MIN =', 'const spawnRange ='),
    section('function resizeCanvas()', 'function showMapMessage('),
    section('function cssScaleNow(', 'let foeBase ='),
    section('function setupControls()', '// Demo jugable:'),
    section('function draw() {', '    drawOutside(view)') + 'return view }',
    section('function gameStep(ts)', '    const now = ts - state.pausedMs') + '}',
    'setupControls(); ({resizeCanvas, draw, gameStep, spawnK, VIEW})',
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
        getBoundingClientRect() { return {width:this.clientWidth,height:parseFloat(this.style.height) || this.height} },
    }
    for (const key of ['width','height']) Object.defineProperty(canvas, key, {
        get() { return dimensions[key] },
        set(value) { stats.writes.push([key,value]); dimensions[key] = value },
    })
    const document = {querySelectorAll:()=>[]}
    const context = {
        Berserker:{anchor:p=>({x:p.x, y:p.y})}, introHold:()=>false, afkOn:()=>false,
        requestAnimationFrame:()=>1, gameLoop(){},
        clamp:(value,low,high)=>Math.max(low,Math.min(value,high)),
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

// Simular los tamaños CSS que informa el navegador al cambiar el zoom, sin
// cambiar los píxeles físicos de la pantalla. F11 puede no activar la API DOM.
for (const mode of ['Praderas','ABYSS','BOSSFIGHT']) {
    test('PC · '+mode+' conserva vista y aparición de enemigos del 25 al 300 %, en F11 y en ultraancho', () => {
        const {window,document,canvas,state,stats,resize,draw,spawnK,VIEW} = duelFixture(false)
        state.duelLayout = mode !== 'Praderas'
        if (mode === 'BOSSFIGHT') state.berserker = {zoom:.6}
        assert.deepEqual([VIEW.pcWidth,VIEW.pcHeight],[1600,800])
        const widths = new Set()
        let baseline
        for (const [physicalWidth,physicalHeight,display] of [
            [1920,918,'ventana'], [1920,1080,'F11'], [1920,1080,'API'], [3440,1440,'F11']
        ]) for (const percent of [100,25,33,50,67,75,90,110,125,150,175,200,250,300]) {
            const scale = percent/100
            const width = Math.floor(physicalWidth/scale), height = Math.floor(physicalHeight/scale)
            Object.assign(window,{innerWidth:width,innerHeight:height,devicePixelRatio:scale,
                outerWidth:physicalWidth,outerHeight:physicalHeight,
                screen:{width:physicalWidth,height:Math.max(1080,physicalHeight)}})
            document.fullscreenElement = display === 'API' ? {} : null
            window.matchMedia = query => ({matches:display === 'F11' && query === '(display-mode: fullscreen)'})
            resize()
            const view = draw()
            const label = display+' '+percent+'% · '+width+'×'+height
            assert.deepEqual([canvas.width,canvas.height],[1600,800],label)
            assert.deepEqual([state.camFree,state.camK,state.duelFramingHeight],[true,1,0],label)
            const cssH = Math.min(height-70-18,Math.floor((width-32)/2))
            const rect = canvas.getBoundingClientRect()
            assert.deepEqual([rect.width,rect.height],[2*cssH,cssH],label)
            assert.equal(view.cssScale,cssH/800,label)
            widths.add(rect.width)
            const area = [view.camX/view.world,view.camY/view.world,canvas.width/view.world,canvas.height/view.world]
            const measured = {world:state.world,zoomed:view.world,appearance:spawnK(),area}
            assert.ok(measured.world>0 && measured.appearance>=1 && area.every(Number.isFinite),label)
            baseline ??= measured
            assert.deepEqual(measured,baseline,label)
        }
        assert.ok(widths.size>10,'El tamaño de presentación debe adaptarse a la ventana')
        assert.deepEqual(stats.writes,[['width',1600],['height',800]],'El zoom no debe borrar el lienzo')
    })
}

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

test('duelo vertical a 390 px de ancho amplía el recorte y conserva el centro y la escala sin borrados redundantes', () => {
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
    assert.equal(full.world,first.world)
    assert.equal(full.camY + 617/2,first.camY + 585/2)
    assert.deepEqual(stats.writes,[['height',617]])
    stats.writes.length = 0
    assert.equal(state.duelFramingHeight,585)
    assert.equal(state.camK,1)
    for (let i=0; i<5; i++) { resize(); draw() }
    assert.deepEqual(insets,['66px'])
    window.innerHeight = 853
    resize()
    draw()
    assert.deepEqual(insets,['66px','74px'])
    assert.deepEqual(stats.writes,[])
})

test('duelo en pantalla corta respeta la altura disponible de verdad con XP y consejo visibles', () => {
    const {window,canvas,resizeCanvas,inset} = duelFixture()
    window.innerHeight = 837
    resizeCanvas()
    assert.equal(inset(),66)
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
    assert.equal(inset(),66)
    window.innerWidth = 844
    window.innerHeight = 390
    resize()
    draw()
    assert.deepEqual([canvas.width,canvas.height,inset()],[814,302,0])
    window.innerWidth = 390
    window.innerHeight = 837
    resize()
    draw()
    assert.deepEqual([canvas.width,canvas.height,inset()],[360,617,66])
    resize()
    state.active = false
    window.innerHeight = 807
    draw()
    state.active = true
    resizeCanvas()
    assert.deepEqual([canvas.height,inset()],[617,51])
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
    assert.deepEqual(stats.writes,[['width',180],['height',309]])
    assert.deepEqual(canvas.style,{width:'360px',height:'617px'})
    assert.equal(draw().cssScale,2)
    assert.equal(inset(),66)
    state.renderK = 1
    resizeCanvas()
    assert.deepEqual([canvas.width,canvas.height,inset()],[360,617,66])
    assert.deepEqual(canvas.style,{width:'',height:''})
})

test('La ventana vertical de PC conserva la vista horizontal y Android sin puntero táctil usa la cámara móvil', () => {
    const {window,document,canvas,resizeCanvas,inset,state} = duelFixture(false)
    window.innerWidth = 393
    window.innerHeight = 844
    for (const fullscreenElement of [null,{}]) {
        document.fullscreenElement = fullscreenElement
        resizeCanvas()
        assert.deepEqual([canvas.width,canvas.height,inset()],[1600,800,288])
        assert.deepEqual(canvas.getBoundingClientRect(),{width:360,height:180})
    }
    window.TITAN_ANDROID = true
    resizeCanvas()
    assert.deepEqual([canvas.width,canvas.height,inset()],[363,622,67])
    assert.equal(state.duelFramingHeight,590)
    assert.deepEqual(canvas.getBoundingClientRect(),{width:363,height:622})
})


for (const flag of ['options','over']) {
    test('el duelo congelado se ajusta una sola vez al girar con ' + flag, () => {
        const {window,state,resizeCanvas,resize,gameStep,canvas,inset} = duelFixture()
        Object.assign(state,{berserker:{zoom:.6},lastFrame:100,pausedMs:0,[flag]:true})
        window.innerHeight = 844
        resizeCanvas()
        assert.equal(inset(),69)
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
        assert.deepEqual([canvas.width,canvas.height,inset()],[360,617,69])
        assert.equal(state.drawCount,2)
        assert.equal(state.lastFrame - state.pausedMs,100)
    })
}

// Caso reconstruido el 24/12. La referencia anterior tiene alto 575 y el recorte nuevo usa 7:12.
test('POCO 384×814 · conserva escala, centro y referencia de oleadas al sumar 32 px', () => {
    const {window, state, canvas, resizeCanvas, inset, draw, stats} = duelFixture()
    window.innerWidth = 384
    window.innerHeight = 663
    resizeCanvas()
    const before = draw()
    assert.deepEqual([canvas.width,canvas.height,inset()],[354,575,0])
    assert.equal(state.duelFramingHeight,0)
    stats.writes.length=0
    window.innerHeight=814
    resizeCanvas()
    const after=draw()
    assert.deepEqual([canvas.width,canvas.height,inset()],[354,607,59])
    assert.equal(state.duelFramingHeight,575)
    assert.equal(state.camK,1)
    assert.equal(after.world,before.world)
    assert.equal(after.camX,before.camX)
    assert.equal(after.camY+607/2,before.camY+575/2)
    assert.match(src,/const framingHeight=state\.duelFramingHeight\|\|dom\.canvas\.height/)
    resizeCanvas()
    assert.deepEqual(stats.writes,[['height',607]])
})
