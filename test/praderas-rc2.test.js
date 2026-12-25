'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),vm=require('node:vm')
const terrain=require('../public/terrain'),art=require('../public/arena-art')
const grid=terrain.MAPS.MEADOW.grid, w=795,h=555
const digest=data=>createHash('sha256').update(data).digest('hex')
const render=(p,lights)=>art.render(grid,p,'MEADOW',{wrap:true,lights})
test('Praderas conserva la grilla y los pasillos de la primera RC',()=>{
    assert.equal(digest(JSON.stringify(grid)),'835363dcff418ddf423d558cfbdd8a64433a02bd0ea51ce39de9c4d96828cbc0')
    const before=terrain.currentMap()
    try {
        terrain.setMap('MEADOW')
        const start=terrain.nearestSpot(terrain.width()/2-.025,terrain.height()/2-.025,.05)
        assert.equal(Math.round((start.x+.025)*265),406)
        assert.equal(Math.round((start.y+.046)*265),289)
        assert(terrain.canStand(start.x,start.y,.05))
    } finally {terrain.setMap(before)}
})
test('Cada fase completa coincide con sus atlas del menú y de la partida',async()=>{
    for(const lights of [false,true]){
        const sheet=await loadImage('public/assets/lobby/meadow'+(lights?'-lights':'')+'.png')
        assert.deepEqual([sheet.width,sheet.height],[2*w,2*h])
        const g=createCanvas(w,h).getContext('2d')
        const frames=new Set()
        for(let p=0;p<4;p++){
            g.drawImage(sheet,p%2*w,(p>>1)*h,w,h,0,0,w,h)
            const expected=render(p,lights)
            assert.equal(digest(g.getImageData(0,0,w,h).data),digest(expected.data))
            frames.add(digest(expected.data))
            expected.data.fill(0)
            assert(frames.has(digest(render(p,lights).data)))
        }
        assert.equal(frames.size,4)
    }
})
test('Las dos estaciones conservan caminos y tamaño. La luz es local y la fase cierra',()=>{
    const normal=render(0,false),navidad=render(0,true)
    assert.equal(digest(normal.data),digest(render(4,false).data))
    assert.equal(digest(navidad.data),digest(render(4,true).data))
    let changed=0
    for(let i=0;i<normal.data.length;i+=4){
        if(normal.data[i]!==navidad.data[i])changed++
        if(normal.data[i+3]!==255||navidad.data[i+3]!==255)assert.fail('Piso transparente')
    }
    assert(changed>100 && changed<w*h*.07)
})
test('El menú precarga las cuatro fases completas y comparte las texturas con Nueva partida',async()=>{
    const source=fs.readFileSync('public/titan-horde.js','utf8')
    const snippet=source.slice(source.indexOf('let meadowFrames = null'),source.indexOf('    function nextIndex()',source.indexOf('let meadowFrames = null')))
    for(const old of [false,true]){
        const cache={}, calls=[]
        const api=vm.runInNewContext(snippet+';({prepareMeadow,read:()=>meadowFrames})',{
            xmasLights:()=>true,arenaFrameKey:()=>'MEADOW+xmas',arenaFramesCache:cache,ARENA_FRAMES:4,
            Image:class {async decode(){this.naturalWidth=old?1110:1590;this.naturalHeight=old?702:1110}},
            document:{createElement:()=>({getContext:()=>({drawImage:(a,...args)=>calls.push(args)})})},
            arenaPrep:async k=>{assert(old);assert.equal(k,'MEADOW')},getArenaFrames:()=>['respaldo']
        })
        await api.prepareMeadow()
        await api.prepareMeadow()
        if(old){assert.equal(api.read()[0],'respaldo');continue}
        assert.equal(api.read(),cache['MEADOW+xmas'])
        assert.equal(calls.length,4)
        for(const [idx,args] of calls.entries())assert.deepEqual(args,[idx%2*w,(idx>>1)*h,w,h,0,0,w,h])
    }
})
