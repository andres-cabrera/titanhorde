'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const art=require('../public/arena-art'),terrain=require('../public/terrain'),visual=require('../public/map-visual')
test('Densidad 16-bit · x3 mapas chicos, x1.5 grandes; paleta y mapa lógico intactos',()=>{
    for(const [id,map] of Object.entries(terrain.MAPS)){
        const snapshot=JSON.stringify(map.grid)
        const w=map.grid[0].length*art.CELL,h=map.grid.length*art.CELL
        const source=art.render(map.grid,0,id==='DARK'?'SHADOW':id,{wrap:map.wrap,abyss:'hybrid'})
        const r=visual.refine(source,map.wrap)
        const k=visual.density(w,h)
        assert.equal(k,map.wrap?1.5:3)
        assert.deepEqual([r.width,r.height],[Math.round(w*k),Math.round(h*k)])
        assert.ok(r.data.byteLength<=4*1000000)
        const palette=new Set(new Uint32Array(source.data.buffer))
        for(const pixel of new Uint32Array(r.data.buffer))assert.ok(palette.has(pixel))
        assert.equal(JSON.stringify(map.grid),snapshot)
    }
})
test('Densidad 16-bit · diagonal escalada sin inventar tonos y con centro intacto',()=>{
    const a=0xff101010,b=0xffe0e0e0
    const data=new Uint8ClampedArray(new Uint32Array([a,b,b,b,a,b,b,b,a]).buffer)
    const r=visual.refine({width:3,height:3,data})
    const out=new Uint32Array(r.data.buffer)
    assert.equal(out[4*9+4],a)
    assert.notDeepEqual(Array.from(out),Array.from({length:81},(_,i)=>new Uint32Array(data.buffer)[Math.floor(i/27)*3+Math.floor((i%9)/3)]))
})
test('Praderas 16-bit · Android recibe el mismo suelo pero sin partículas adicionales',async()=>{
    const root={window:{TITAN_ANDROID:true},location:{search:''},URLSearchParams,PhoneView:{isPhone:()=>true}}
    vm.runInNewContext(fs.readFileSync('public/praderas-luces.js','utf8'),root)
    vm.runInNewContext(fs.readFileSync('public/praderas.js','utf8'),root)
    root.Image=class{constructor(){return {naturalWidth:1590,naturalHeight:1110,decode:async()=>{}}}}
    const img=await root.Praderas16.load(false)
    assert.ok(img)
    root.Praderas16.draw(new Proxy({},{get(){assert.fail('Motas extra en Android')}}),img,0,0,1590,1110,0)
})
