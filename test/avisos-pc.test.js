const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { createCanvas,loadImage } = require('@napi-rs/canvas')
const src = name=>fs.readFileSync('public/'+name+'.js','utf8')
function fixture(search='') {
    const sandbox={window:{},location:{search},URLSearchParams}
    for (const name of ['avisos','praderas-luces','praderas']) vm.runInNewContext(src(name),sandbox)
    return sandbox
}
test('Praderas 16 se decodifica a tamaño doble y mantiene la cámara de producción aunque se solicite la RC2',async()=>{
    const s=fixture()
    const img=await loadImage('public/assets/lobby/praderas16.png')
    s.Image=class { constructor(){return {naturalWidth:img.width,naturalHeight:img.height,decode:async()=>{}}} }
    const frame=await s.Praderas16.load(true)
    assert.deepEqual([frame.naturalWidth,frame.naturalHeight],[1590,1110])
    const c=createCanvas(650,490).getContext('2d')
    s.Praderas16.draw(c,frame,-460,-300,1590,1110,30)
    assert.ok(c.getImageData(0,0,650,490).data.some(v=>v))
    const other=fixture('?arte=rc2&avisos=rc2')
    other.Image=s.Image
    assert.ok(await other.Praderas16.load(false))
    assert.equal(typeof other.AvisosDuelo.ground,'function')
})
test('Los avisos respetan ángulo, radio, carril cortado y perímetro de la onda',()=>{
    const api=fixture().AvisosDuelo
    const p=Object.freeze({x:0,y:0,size:.05})
    const view=Object.freeze({world:1000,camX:25,camY:50,time:500,cssScale:.85})
    const rules={slashSector:()=>({x:.32,y:.38,r:.225,angle:1,half:1.2}),
        chargeLength:()=>.237,chargeHalfWidth:()=>.06,waveEdge:()=>.475}
    const icons=new Set()
    for (const kind of ['slash','charge','wave']) {
        const attack=Object.freeze({kind,angle:1,at:800,windMs:600})
        const t=Object.freeze({x:.3,y:.3,size:.1,attack})
        const c=createCanvas(1600,800).getContext('2d')
        const calls=[]
        for (const name of ['arc','rect','rotate','translate']){
            const fn=c[name].bind(c)
            c[name]=(...args)=>{calls.push([name,...args]);fn(...args)}
        }
        assert.deepEqual([100,200,500,800,900].map(time=>api.progress(attack,time)),[0,0,.5,1,1])
        api.ground(c,t,p,view,rules)
        if(kind==='slash') assert.deepEqual(calls[0],['arc',295,330,225,1-1.2,1+1.2])
        if(kind==='charge') assert.deepEqual(calls.slice(0,3),[['translate',325,300],['rotate',1],['rect',0,-60,237,120]])
        if(kind==='wave'){
            assert.deepEqual(calls[0],['arc',325,300,475,0,2*Math.PI])
            assert.equal(c.getImageData(325,300,1,1).data[3],0)
        }
        c.clearRect(0,0,1600,800)
        api.signal(c,t,p,view,270)
        const bytes=c.getImageData(0,0,1600,800).data
        assert.ok(bytes.some(x=>x))
        icons.add(c.canvas.toBuffer('image/png').toString('base64'))
        assert.equal(c.getTransform().isIdentity,true)
    }
    assert.equal(icons.size,3)
})
test('El tajo deja transparente la zona segura, incluso detrás del titán y al cruzar ±π',()=>{
    const api=fixture().AvisosDuelo
    const c=createCanvas(480,480).getContext('2d')
    const v={world:1000,camX:0,camY:0,time:500}
    for (const angle of [0,1.57,3.13,-3.13,4.71]) {
        const t={size:.1,x:.19,y:.19,attack:{kind:'slash',angle,at:600,windMs:600}}
        c.clearRect(0,0,480,480)
        api.ground(c,t,{size:.05},v,{slashSector:()=>({x:.24,y:.24,r:.21,angle,half:1.2})})
        const alpha=(radius,a)=>c.getImageData(Math.round(240+radius*Math.cos(a)),Math.round(240+radius*Math.sin(a)),1,1).data[3]
        for(let step=-30;step<=30;step++){
            if(Math.abs(step)===12)continue
            for(const distance of [60,120,185]) assert.equal(alpha(distance,angle+step/10)>0,Math.abs(step)<12)
            assert.equal(alpha(219,angle+step/10),0)
        }
    }
})
test('La onda nace en el centro y deja libre la zona que acaba de recorrer',()=>{
    const api=fixture().AvisosDuelo
    const c=createCanvas(1000,1000).getContext('2d')
    for(const radius of [0,28,80,150,315,420]){
        c.clearRect(0,0,1000,1000)
        api.front(c,500,500,radius,55,radius/420)
        for(let d=0;d<500;d+=4){
            const gap=Math.abs(d-radius)
            if(Math.abs(gap-55)<4)continue
            assert.equal(c.getImageData(500+d,500,1,1).data[3]>0,gap<55)
        }
    }
})
