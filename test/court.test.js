'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {Worker}=require('node:worker_threads')
const fs=require('node:fs')
const vm=require('node:vm')
const art=require('../public/arena-art')
const MapVisual=require('../public/map-visual')
const terrain=require('../public/terrain')
const game=fs.readFileSync(require.resolve('../public/titan-horde'),'utf8')
const digest=data=>createHash('sha256').update(data).digest('hex')
const options={wrap:true,abyss:'hybrid'}
const frames=[0,1,2,3]
const paint=(grid,phase,opts=options)=>art.render(grid,phase,'SHADOW',opts)

// Referencias locales de 0.40.8 β3. Se toman los bytes RGBA, sin codificar PNG,
// y el JSON de las filas de Terrain. Ambas grillas tienen el mismo tamaño.
const abyss={
    grid:'a1f42d0aeadd8924e91532686f2990cb99b76a3ffd4906cdcfb8f707f3ade9b9',
    pixels:[
        'e1bd5cab3d34d609265278b793c921c1f129ebfda0082c614de8cf9fa3a40f20',
        'be31bb7d91b4455e98f980fe793fb8a0577d4b99d0bbc77825ba644fac149732',
        '72bd9b429eb502bd7e9ef9d9fa2a5321328d6d449b721a2891de8ed848907dcb',
        'a62b6a61f15afa40da03f65bd5236fe117e2b968ce16e9d8f95612fe7fdb22c7'
    ]
}
const duel={
    grid:'df62eb5d4d06326303ee488b984210f5576bacae05ca6844755f0ba30c42fa42',
    pixels:[
        'b5abebaa1dfda29b1483b6adf0d2a06e3a561798b11973e71a45363c8d29e4e0',
        '71299a1c2f6065fd6f20520293b20499d79a82e59ca7bfdbbd4a6ed57f4a8f95',
        'd420020eec78c18c263f47022824344d8d0474af2fea58701c964267be2382ff',
        '7a03bd1e32e9df164167274f65c6598d31d98522ce70ce2caa35be7732f81eeb'
    ]
}
const floor=enabled=>{
    terrain.setDuelFloor(enabled)
    return terrain.MAPS.DARK.grid
}
test.afterEach(()=>terrain.setDuelFloor(false))

test('ABYSS conserva los píxeles de β3 con y sin duel:false en las cuatro fases',()=>{
    const grid=floor(false)
    assert.equal(digest(JSON.stringify(grid)),abyss.grid)
    for(const phase of frames) {
        const expected=abyss.pixels[phase]
        const image=paint(grid,phase)
        assert.equal(digest(image.data),expected)
        image.data.fill(0)
        assert.equal(digest(paint(grid,phase,{...options,duel:false}).data),expected)
    }
    assert.equal(digest(JSON.stringify(grid)),abyss.grid)
})

// Ejecutar el script real en otro hilo. postMessage transfiere los buffers,
// por lo que un uso incorrecto de una base compartida se detecta en el cuadro siguiente.
function viaWorker(grid,enabled) {
    const script=require.resolve('../public/arena-worker')
    const input={grid,theme:'SHADOW',frames:4,...options,duel:enabled}
    const worker=new Worker(`
        const {parentPort,workerData:{script,input}}=require('node:worker_threads')
        const path=require('node:path')
        globalThis.self=globalThis
        globalThis.postMessage=(value,transfer)=>parentPort.postMessage(value,transfer)
        globalThis.importScripts=(...urls)=>{
            for(const url of urls){
                const file=url.split('?')[0]
                globalThis[file.includes('map-visual')?'MapVisual':'ArenaArt']=require(path.resolve(path.dirname(script),file))
            }
        }
        require(script)
        self.onmessage({data:input})
    `,{eval:true,workerData:{script,input}})
    return new Promise((resolve,reject)=>{
        const images=[]
        worker.on('message',image=>images.push(image))
        worker.on('error',reject)
        worker.on('exit',code=>code?reject(new Error('arena-worker: '+code)):resolve(images))
    })
}

const court={...options,duel:true}
test('BOSSFIGHT tiene cuatro cuadros opacos, animación suave y caché aislada en la misma grilla',()=>{
    const grid=floor(true)
    assert.equal(digest(JSON.stringify(grid)),duel.grid)
    const images=frames.map(phase=>{
        assert.equal(digest(paint(grid,phase).data),duel.pixels[phase])
        const {data,width,height}=paint(grid,phase,court)
        assert.equal(width,795)
        assert.equal(height,555)
        assert.equal(data.length,width*height*4)
        for(let p=3;p<data.length;p+=4) if(data[p]!==255) assert.fail('Píxel transparente en fase '+phase)
        assert.notEqual(digest(data),duel.pixels[phase])
        assert.equal(digest(paint(grid,phase,{...options,duel:false}).data),duel.pixels[phase])
        return data
    })
    assert.equal(new Set(images.map(digest)).size,4)
    for(const phase of frames) {
        // Incluye la vuelta 3 → 0. El cambio medio por canal en β4 ronda
        // el 0,23 % de la escala RGB. Dejamos margen para retocar las luces.
        const a=images[phase], b=images[(phase+1)%4]
        let delta=0
        for(let i=0;i<a.length;i++) delta+=Math.abs(a[i]-b[i])
        const mean=delta/(a.length/4*3*255)
        assert.ok(mean>0 && mean<0.01,'Cambio medio RGB en fase '+phase+': '+mean)
        const expected=digest(a)
        paint(grid,phase,court).data.fill(0)
        assert.equal(digest(paint(grid,phase,court).data),expected)
    }
    assert.equal(digest(JSON.stringify(grid)),duel.grid)
    assert.equal(digest(paint(floor(false),0).data),abyss.pixels[0])
})

for(const enabled of [true,false]) test((enabled?'BOSSFIGHT':'ABYSS')+' coincide byte a byte en el worker y el render directo',async()=>{
    const grid=floor(enabled)
    const result=await viaWorker(grid,enabled)
    assert.deepEqual(result.map(f=>f.phase),frames)
    for(const {phase,width,height,data} of result) {
        const direct=MapVisual.refine(paint(grid,phase,{...options,duel:enabled}),true)
        assert.equal(width,direct.width)
        assert.equal(height,direct.height)
        assert.equal(digest(new Uint8Array(data)),digest(direct.data))
    }
})

test('La caché de cuadros DARK separa el duelo de ABYSS aunque las precargas terminen en orden inverso',async()=>{
    const pending=[]
    class DelayedWorker {
        postMessage(input){this.input=input; pending.push(this)}
        terminate(){}
        complete(){
            const {grid,theme,frames,...opts}=this.input
            for(let phase=0;phase<frames;phase++) {
                const {width,height,data}=art.render(grid,phase,theme,opts)
                this.onmessage({data:{phase,width,height,data:data.buffer}})
            }
        }
    }
    const source=game.slice(game.indexOf('const ARENA_FRAMES ='),game.indexOf('function warmUp('))
    const load=(renderer=art)=>vm.runInNewContext(source+';({getArenaFrames,arenaPrep})',{
        Terrain:terrain,ArenaArt:renderer,XMAS:{lights:false},abyssFloor:'hybrid',themeOf:()=>'SHADOW',
        Worker:DelayedWorker,ImageData:class {constructor(data){this.data=data}},
        document:{createElement(){
            const canvas={getContext:()=>({putImageData({data}){canvas.hash=digest(data)}})}
            return canvas
        }}
    })
    const grid=floor(true)
    const expected=frames.map(phase=>digest(paint(grid,phase,court).data))
    const check=api=>{
        floor(false)
        const normal=api.getArenaFrames('DARK')
        assert.deepEqual(Array.from(normal,c=>c.hash),abyss.pixels)
        floor(true)
        const boss=api.getArenaFrames('DARK')
        assert.deepEqual(Array.from(boss,c=>c.hash),expected)
        floor(false)
        assert.equal(api.getArenaFrames('DARK'),normal)
        floor(true)
        assert.equal(api.getArenaFrames('DARK'),boss)
    }
    check(load())
    const api=load({render(){assert.fail('Se volvió a dibujar una arena ya precargada')}})
    floor(false)
    const a=api.arenaPrep('DARK')
    floor(true)
    const b=api.arenaPrep('DARK')
    assert.equal(api.arenaPrep('DARK'),b)
    assert.deepEqual(pending.map(w=>w.input.duel),[false,true])
    pending[1].complete()
    pending[0].complete()
    await Promise.all([a,b])
    check(api)
})

test('El minimapa se reutiliza por grilla y cambia al alternar ABYSS y BOSSFIGHT en DARK',()=>{
    const document={createElement(){
        const canvas={getContext:()=>({
            createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
            putImageData:img=>{canvas.pixels=img.data},fillRect(){}
        })}
        return canvas
    }}
    const source=game.slice(game.indexOf('let minimapArt'),game.indexOf('function drawMinimap('))
    const base=vm.runInNewContext(source+';minimapBase',{Terrain:terrain,document,themeOf:()=> 'SHADOW'})
    floor(false)
    const first=base('DARK')
    assert.equal(base('DARK'),first)
    floor(true)
    const second=base('DARK')
    assert.equal(base('DARK'),second)
    assert.notEqual(digest(second.pixels),digest(first.pixels))
    floor(false)
    assert.equal(digest(base('DARK').pixels),digest(first.pixels))
})

test('El centro del sello queda en el punto original de aparición y todo el disco es transitable',()=>{
    const grid=floor(true), {radius,points,step,tip}=art.SPAWN_SEAL
    assert.equal(points,5)
    assert.equal(step,2)
    assert.equal(tip,-Math.PI/2)
    assert.ok(Object.isFrozen(art.SPAWN_SEAL))
    const prev=terrain.currentMap()
    terrain.setMap('DARK')
    try {
        const size=.05,x=terrain.width()/2-size/2,y=terrain.height()/2-size/2
        assert.deepEqual(terrain.nearestSpot(x,y,size), {x,y})
        const cx=Math.floor(grid[0].length * art.CELL/2),cy=Math.floor(grid.length * art.CELL/2)
        const marks=[],gems=[]
        art.engraveSpawnSeal(cx,cy,{pixel:(a,b)=>marks.push([a,b]),light:(a,b)=>gems.push([a,b])})
        assert.equal(gems.length,5)
        assert.ok(marks.length>3000)
        for(const [a,b] of marks) {
            assert.ok(Math.hypot(a-cx,b-cy)<=radius*1.04)
            assert.notEqual(grid[Math.floor(b/art.CELL)][Math.floor(a/art.CELL)],'.')
        }
    } finally { terrain.setMap(prev) }
})

test('Los distintos pozos no comparten rutas al volver de DEMO al duelo',()=>{
    const prev=terrain.currentMap()
    terrain.setMap('DARK')
    try {
        const source=game.slice(game.indexOf('const navCache ='),game.indexOf('function navCell('))
        const check=vm.runInNewContext(source+';navPass',{Terrain:terrain})
        floor(true)
        const a=check(.05)
        floor(false)
        const b=check(.05)
        assert.notEqual(digest(a.pass),digest(b.pass))
        floor(true)
        assert.equal(check(.05).pass,a.pass)
        floor(false)
        assert.equal(check(.05).pass,b.pass)
    } finally { terrain.setMap(prev) }
})
