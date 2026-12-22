'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const code = fs.readFileSync(path.join(__dirname,'../public/titan-horde.js'),'utf8')
function scheduler(search='', coarse=true) {
    let queries = 0
    const pointer = {matches:coarse}
    const window = {matchMedia:query=>{assert.equal(query,'(pointer: coarse)');queries++;return pointer}}
    const part = code.slice(code.indexOf('const QUALITY ='),code.indexOf('// ================= FPS'))
    const q = vm.runInNewContext(part+'\nquality', {window, URLSearchParams,location:{search},ctx:null,introCtx:null})
    return {q,pointer,queries:()=>queries}
}
function simulate(hz, seconds, level, jitter=false) {
    const {q,queries}=scheduler()
    const times=[]
    q.benchLevel(level)
    for(let i=0;i<seconds*hz;i++){
        const ts=i*1000/hz+(jitter?Math.sin(i*1.3)*0.45:0)
        if(q.skip(ts))continue
        if(level===0 && times.length) q.frame(ts-times.at(-1),ts)
        times.push(ts)
    }
    assert.equal(queries(),1)
    assert.equal(q.level,level)
    return times
}
for(const hz of [60,72,75,90,100,120,144,165,240]){
    test('Android, ritmo a '+hz+' Hz con ambos límites y desfase leve',()=>{
        for(const level of [0,3])for(const jitter of [false,true]){
            const times=simulate(hz,20,level,jitter)
            const target=level===0?60:30
            assert.ok(Math.abs(times.length-target*20)<=1, hz+' Hz -> '+times.length/20+' FPS')
            for(let i=1;i<times.length;i++) {
                const span=times[i]-times[i-1]
                assert.ok(span>500/target, 'no se acumulan pasos juntos')
                assert.ok(span<1000/target+1000/hz+1,'no se salta un refresco entero de más')
            }
        }
    })
}
test('Escritorio libre, entrada táctil en caliente y opciones manuales',()=>{
    const {q,pointer}=scheduler('',false)
    assert.equal(q.skip(0),false)
    assert.equal(q.skip(4),false)
    pointer.matches=true
    assert.equal(q.skip(10),false)
    assert.equal(q.skip(14),true)
    pointer.matches=false
    assert.equal(q.skip(15),false)
    const free=scheduler('?fpscap=0').q
    assert.equal(free.skip(0)||free.skip(4),false)
    const forced=scheduler('?fpscap=30',false).q
    assert.equal(forced.skip(10),false)
    assert.equal(forced.skip(27),true)
    assert.equal(forced.skip(43),false)
})
test('Sin ráfagas tras una pausa larga, cambio de panel o tope',()=>{
    const {q}=scheduler()
    for(const [ts,skip] of [[0,false],[8,true],[16,false],[12033,false],[12041,true],[12050,false]])assert.equal(q.skip(ts),skip)
    q.benchLevel(3)
    assert.equal(q.skip(12067),false)
    assert.equal(q.skip(12084),true)
    assert.equal(q.skip(12100),false)
    q.benchLevel(0)
    assert.equal(q.skip(12116),false)
    assert.equal(q.skip(0),false)
})
test('Calidad automática conserva la gracia y vuelve a probar tras sobrecarga',()=>{
    const {q}=scheduler()
    q.grace(0)
    let t=0
    const play=(duration,ms)=>{const end=t+duration;for(;t<end;t+=ms) if(!q.skip(t))q.frame(ms,t)}
    play(2350,50)
    assert.equal(q.level,0)
    play(1800,50)
    assert.equal(q.level,2)
    play(1600,50)
    assert.equal(q.level,3)
    play(9000,1000/60)
    assert.equal(q.level,2)
    play(19000,1000/60)
    assert.equal(q.level,0)
})
const Terrain = require('../public/terrain.js')
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const camera = vm.runInNewContext(
    code.slice(code.indexOf('const WORLD_MIN'),code.indexOf('const spawnRange'))+
        '\n;({worldScale,spawnK,VIEW, CAMERA_ZOOM, WORLD_MIN, WORLD_MAX})',
    {Terrain,clamp})
test('Cámara táctil conserva la distancia de aparición, la vertical y el escritorio',()=>{
    const {worldScale, VIEW, CAMERA_ZOOM, WORLD_MIN, WORLD_MAX}=camera
    const spawn=(w,world)=>clamp(w/2/world/VIEW.refHalfW,1,2)
    for(const w of [290,330,382,450,538,610,710,770,814,885,994,1250]){
        for(const h of [200,234,264,286,353,514,674,789,900,1250]){
            const z=Math.max(Math.min(w,h)*VIEW.byH, h/Terrain.MAP_H*1.15)
            const original=Math.round(clamp(z,WORLD_MIN,WORLD_MAX)*CAMERA_ZOOM)
            const actual=worldScale(w,h,true)
            assert.equal(spawn(w,actual),spawn(w,original))
            assert.ok(actual>=original*.8 && actual<=original)
            if(w<=h)assert.equal(actual,original)
            assert.equal(worldScale(w,h,true,1,true),Math.round(z*CAMERA_ZOOM))
        }
    }
    assert.equal(worldScale(770,234,true),741)
    assert.equal(worldScale(610,234,true),680)
})
test('Eclipse cambia solo el plano de la demo táctil y vuelve suavemente al anterior',()=>{
    const state={camFree:false,world:741}
    const BOSS={dieMs:1800}
    const view=vm.runInNewContext('('+code.slice(code.indexOf('function invasionView('),code.indexOf('\nfunction draw() {'))+')',{clamp,state,BOSS})
    const inv={active:false,warnAt:2000,nextAt:7500}
    const values=[]
    for(let t=6000;t<=7500;t+=10)values.push(view(741,770,234,t,inv))
    assert.equal(values[0],741)
    assert.equal(values.at(-1),468)
    assert(values.slice(1).every((v,i)=>v<=values[i] && v>=values[i]-4))
    inv.active=true
    assert.equal(view(741,770,234,25000,inv),468)
    assert.equal(view(741,770,234,25000,null),741)
    assert.equal(view(944,330,674,25000,inv),944)
    state.camFree=true
    assert.equal(view(741,770,234,25000,inv),741)
    state.camFree=false
    Object.assign(inv,{active:false,warnAt:null,pressureAt:30000})
    assert.equal(view(741,770,234,30000+BOSS.dieMs,inv),468)
    assert.equal(view(741,770,234,35000,inv),741)
    assert.equal(state.world,741)
})
