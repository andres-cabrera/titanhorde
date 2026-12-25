'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const {createCanvas,Image}=require('@napi-rs/canvas')
const v=require('../public/village-art.js')

test('Pueblo · el sello conecta el portal, los dos caminos laterales y la salida sur',()=>{
    assert.deepEqual(v.PORTAL,{x:260,y:91})
    const {x,y}=v.PLAZA
    assert.equal(v.canWalk(x,y,18),true)
    for(let i=12;i<v.W-12;i++) assert(v.canWalk(i,y),String(i))
    for(let j=v.PORTAL.y;j<=348;j++) assert(v.canWalk(x,j),String(j))
    for(const [u,w] of [[260,64],[199,151],[146,142],[310,252],[3,168],[NaN,y],[x,Infinity]]) {
        assert.equal(v.canWalk(u,w),false)
    }
    for(const h of v.HOUSES)assert(!v.canWalk(h.x+h.w/2,h.y+h.h/2))
    for(const [x,y] of [...v.LANTERNS,...v.TREES,...v.STALLS])assert(!v.canWalk(x,y))
})

test('Pueblo · cada tramo de los vecinos queda libre de obstáculos, incluso cerca de las esquinas',()=>{
    for(const [name,list] of Object.entries(v.routes)){
        for(let j=1;j<list.length;j++){
            const [a,b]=list[j-1], [c,d]=list[j]
            const l=Math.ceil(Math.hypot(c-a,d-b))
            for(let i=0;i<=l;i++){
                const x=a+(c-a)*i/l,y=b+(d-b)*i/l
                assert(v.canWalk(x,y,4),name+' en '+x+', '+y)
            }
        }
    }
    for(const f of v.FOLKS)assert(v.canWalk(f.x+2,f.y+9))
})

function browser(onSource){
    const host={document:{createElement(tag){
        assert.equal(tag,'img')
        const img=new Image()
        const setter=Object.getOwnPropertyDescriptor(Image.prototype,'src').set
        Object.defineProperty(img,'src',{set(src){onSource(src,img,setter)}})
        return img
    }}}
    vm.runInNewContext(fs.readFileSync('public/village-art.js','utf8'),host)
    return host.VillageArt
}
function frame(art,phase,playable){
    const c=createCanvas(art.W,art.H)
    art.draw(c.getContext('2d'),phase,{playable})
    return c.data()
}

test('Pueblo · se carga la ilustración 2× una sola vez y los hinchas se ven solo en el menú',async()=>{
    let calls=0
    const art=browser((src,img,set)=>{
        calls++
        set.call(img,fs.readFileSync('public/'+src.split('?')[0]))
    })
    const a=art.prepare(),b=art.prepare()
    assert.equal(a,b)
    const scene=await a
    assert.equal(art.scene(),scene)
    assert.equal(scene.width,art.W*2)
    assert.equal(scene.height,art.H*2)
    assert.equal(await art.prepare(),scene)
    assert.equal(calls,1)
    const base=frame(art,0,true),menu=frame(art,0,false)
    assert(base.equals(frame(art,1,true)))
    assert(!menu.equals(frame(art,1,false)))
    assert(!menu.equals(base))
    // El jade del portal también debe estar visible en el menú.
    const center=4*(65*art.W+260)
    assert(base[center+1]>base[center])
    assert.equal(base[center+3],255)
})

test('Pueblo · sin conexión hay suelo visible y se puede reintentar',async()=>{
    let attempts=0
    const art=browser((src,img)=>{
        attempts++
        img.onerror()
    })
    assert.equal(await art.prepare(),null)
    assert.equal(art.scene(),null)
    const fallback=frame(art,0,true)
    assert.equal(fallback[3],255)
    assert(fallback.equals(frame(art,1,true)))
    assert.equal(await art.prepare(),null)
    assert.equal(attempts,2)
})
