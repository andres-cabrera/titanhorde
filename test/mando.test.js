const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const src = fs.readFileSync('public/mando.js','utf8')

const idle = {x:0, y:0, slide:false, skill:false, connected:true, active:false}
const off = {...idle, connected:false}
function pad(id = 'Xbox One') {
    return {id, connected:true, mapping:'standard', axes:[0,0], buttons:[]}
}
function fixture(...pads) {
    let calls = 0
    const navigator = {getGamepads() { calls++; return pads }}
    const env = {navigator}
    vm.runInNewContext(src, env)
    assert.equal(calls,0)
    return {read:enabled => ({...env.Mando.read(enabled)}), reset:env.Mando.reset,
        navigator, pads, calls:() => calls}
}
function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' ≈ ' + expected)
}

test('Mando · sin API, sin permiso y dispositivos no compatibles no generan órdenes', () => {
    const env = {}
    vm.runInNewContext(src,env)
    assert.deepEqual({...env.Mando.read()},off)
    const f = fixture(null, {...pad('Volante'), mapping:'', axes:[1,1]}, {...pad(),connected:false})
    assert.deepEqual(f.read(),off)
    assert.equal(f.calls(),1)
    f.navigator.getGamepads = () => { throw new Error('SecurityError') }
    assert.deepEqual(f.read(),off)
    delete f.navigator.getGamepads
    assert.deepEqual(f.read(),off)
})

test('Mando · palanca radial continua, ruido, diagonales y eje Y positivo hacia abajo', () => {
    const p = pad()
    const {read} = fixture(p)
    for (const axes of [[0,0],[.12,-.12],[.18,0],[NaN,0],[Infinity,0],[]]) {
        p.axes = axes
        assert.deepEqual(read(),idle)
    }
    p.axes = [.181,0]
    const slow = read()
    assert.ok(slow.active && slow.x > 0 && slow.x < .002)
    p.axes = [-.59*.6,.59*.8]
    const mid = read()
    near(mid.x,-.3)
    near(mid.y,.4)
    p.axes = [1,-1]
    const diagonal = read()
    near(diagonal.x, Math.SQRT1_2)
    near(diagonal.y,-Math.SQRT1_2)
    p.axes = [0,1]
    assert.deepEqual(read(),{...idle, y:1,active:true})
})

test('Mando · la cruceta XInput prevalece, normaliza las diagonales y cancela opuestos', () => {
    const p = {...pad('Xbox Wireless Controller (XInput STANDARD GAMEPAD)'),mapping:''}
    const {read} = fixture(null,p)
    p.axes = [1,0]
    p.buttons[12] = {pressed:true}
    p.buttons[14] = 1
    const diagonal = read()
    near(diagonal.x,-Math.SQRT1_2)
    near(diagonal.y,-Math.SQRT1_2)
    p.axes = [0,0]
    p.buttons[13] = {value:1}
    p.buttons[15] = {pressed:true}
    assert.deepEqual(read(),idle)
    p.buttons[12] = p.buttons[14] = 0
    const reverse = read()
    near(reverse.x,Math.SQRT1_2)
    near(reverse.y,Math.SQRT1_2)
})

test('Mando · A y X ya pulsados al conectar cuentan una sola vez, incluso si aparecen juntos', () => {
    const p = pad()
    const {read} = fixture(p)
    p.buttons = [{pressed:true},1,{value:.9},1]
    assert.deepEqual(read(),{...idle, slide:true, skill:true, active:true})
    assert.deepEqual(read(),idle)
    p.buttons[0].pressed = false
    assert.deepEqual(read(),idle)
    p.buttons[0].pressed = true
    assert.deepEqual(read(),{...idle,slide:true,active:true})
    p.buttons[2].value = .05
    assert.deepEqual(read(),idle)
    p.buttons[2].value = 1
    assert.deepEqual(read(),{...idle,skill:true,active:true})
})

test('Mando · la pausa consume acciones y recuperar foco no inventa pulsaciones', () => {
    const p = pad()
    const {read,reset} = fixture(p)
    p.axes = [1,0]
    p.buttons = [1,0,1]
    assert.deepEqual(read(false),idle)
    assert.deepEqual(read(),{...idle,x:1,active:true})
    p.axes = [0,0]
    reset()
    assert.deepEqual(read(),idle)
    assert.deepEqual(read(),idle)
    p.buttons = []
    assert.deepEqual(read(false),idle)
    p.buttons[2] = 1
    assert.deepEqual(read(),{...idle, skill:true,active:true})
})

test('Mando · conexiones simultáneas, flancos independientes y reconexión en el mismo índice', () => {
    const a = pad('Primero'), b = pad('Segundo')
    const {read,pads} = fixture(null,a,null,b)
    a.axes = [0,.6]
    b.axes = [-1,0]
    a.buttons[0] = 1
    assert.deepEqual(read(),{...idle,x:-1,slide:true,active:true})
    b.buttons[0] = 1
    assert.equal(read().slide,true)
    assert.equal(read().slide,false)
    b.connected = false
    const one = read()
    assert.ok(one.x === 0 && one.y > 0 && !one.slide)
    pads.length = 0
    assert.deepEqual(read(),off)
    pads[1] = a
    assert.equal(read().slide,true)
    assert.equal(read().slide,false)
    pads[1] = {...pad('Sustituto'),buttons:[1]}
    assert.equal(read().slide,true)
})
