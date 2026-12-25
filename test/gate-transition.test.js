'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const code=fs.readFileSync('public/gate-transition.js','utf8')
const flush=()=>new Promise(resolve=>setImmediate(resolve))
function fixture(reduced=false, noAnimation=false){
    const timers=new Map(),animations=[],log=[]
    let seq=0, town=null
    class Element{
        constructor(){this.children=[];this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}}}
        setAttribute(){}
        append(el){el.remove();el.parent=this;this.children.push(el)}
        remove(){if(this.parent){this.parent.children=this.parent.children.filter(e=>e!==this);this.parent=null}}
        animate(frames,options){
            let finish,abort
            const finished=new Promise((ok,no)=>{finish=ok;abort=no})
            const entry={frames,options,finished,finish,cancel(){abort(new Error('cancel'))}}
            animations.push(entry);return entry
        }
    }
    if(noAnimation)delete Element.prototype.animate
    const document={body:new Element(),documentElement:new Element(),querySelector:()=>town,createElement:()=>new Element()}
    const env={document,Element,Sound:{gateMotion(closing,ms){const phase=closing?'close':'open';log.push([phase,ms]);return ()=>log.push(['stop',phase])}},matchMedia:()=>({matches:reduced}),setTimeout(fn){timers.set(++seq,fn);return seq},clearTimeout(i){timers.delete(i)}}
    vm.runInNewContext(code,env)
    return {api:env.GateTransition,document,animations,log,timers,openTown(){town=new Element();return town},closeTown(){town=null},
        async settle(){for(const a of animations.splice(0))a.finish();await flush()},
        async timeout(){const f=[...timers.values()];timers.clear();for(const run of f)run();await flush()}}
}
test('Compuerta · cierra antes de entrar; después se abre sobre el nuevo diálogo',async()=>{
    const f=fixture();let commits=0,town
    const commit=()=>{commits++;town=f.openTown()}
    assert.equal(f.api.run(commit),true)
    assert.equal(f.api.closing,true);assert.equal(commits,0)
    assert.equal(f.api.run(commit),false)
    assert.equal(f.document.body.children.length,1)
    assert.deepEqual(f.animations.map(a=>a.options.duration),[560,560])
    assert.ok(f.animations.every(a=>a.frames[0].transform.startsWith("translateY")))
    await f.settle() // closed, hold the complete logo before entering
    assert.equal(commits,0);assert.equal(f.api.closing,true)
    await f.timeout()
    assert.equal(commits,1);assert.equal(f.api.closing,false)
    assert.equal(town.children.length,1);assert.equal(f.document.body.children.length,0)
    assert.deepEqual(f.animations.map(a=>a.options.duration),[680,680])
    await f.settle();assert.equal(town.children.length,0)
    assert.equal(f.timers.size,0)
})
test('Compuerta · transición retardada por navegador inactivo ejecuta la salida una sola vez',async()=>{
    const f=fixture();let commits=0
    f.api.run(()=>commits++)
    await f.timeout()
    assert.equal(commits,0) // cierre por timeout, luego pausa del sello
    await f.timeout()
    assert.equal(commits,1)
    await f.settle()
    assert.equal(commits,1);assert.equal(f.document.body.children.length,0)
})
test('Compuerta · movimiento reducido y navegador sin animaciones entran inmediatamente',()=>{
    for(const f of [fixture(true),fixture(false,true)]){
        let commits=0
        assert.equal(f.api.run(()=>commits++),true);assert.equal(commits,1)
        f.api.reveal()
        assert.equal(f.document.body.children.length,0)
        assert.equal(f.timers.size,0)
    }
})
test('Compuerta · al volver al Pueblo se abre sin esperar el cierre visual',async()=>{
    const f=fixture(),town=f.openTown()
    f.api.reveal()
    assert.equal(f.api.closing,false);assert.equal(town.children.length,1)
    await f.settle()
    assert.equal(town.children.length,0)
})
test('Compuerta · emblema de Titan Horde precargado y compartido por ambas hojas',()=>{
    const html=fs.readFileSync('public/play/index.html','utf8')
    const css=fs.readFileSync('public/transitions.css','utf8')
    const game=fs.readFileSync('public/titan-horde.js','utf8')
    const asset='./assets/ui/titan-gate.webp'
    assert.ok(html.includes('rel="preload" href="'+asset+'" as="image"'))
    assert.ok(game.includes("'"+asset+"'"))
    assert.ok(css.includes("url('"+asset+"') center/100%"))
    for(const source of [html,css,game]) assert.ok(!source.includes('andresoft-gate.webp'))
    const bytes=fs.readFileSync('public/assets/ui/titan-gate.webp')
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
    assert.ok(bytes.length < 100000)
})
test('Compuerta · inercia en el cierre y resistencia al abrir, simétricas y sin hueco al final',async()=>{
    const f=fixture()
    f.api.run(()=>{})
    const [top,bottom]=f.animations
    for(const [i,a] of [top,bottom].entries()){
        assert.deepEqual(Array.from(a.frames,x=>x.offset),[0,.72,.91,1])
        assert.equal(a.frames[0].transform,i?'translateY(101%)':'translateY(-101%)')
        assert.equal(a.frames.at(-1).transform,'translateY(0)')
        assert.equal(a.options.easing,'linear')
    }
    await f.settle()
    await f.timeout()
    const open=f.animations
    for(const [i,a] of open.entries()){
        assert.deepEqual(Array.from(a.frames,x=>x.offset),[0,.09,.26,.82,1])
        assert.equal(a.frames[0].transform,'translateY(0)')
        assert.equal(a.frames[2].transform,i?'translateY(4%)':'translateY(-4%)')
        assert.equal(a.frames.at(-1).transform,i?'translateY(101%)':'translateY(-101%)')
    }
    await f.settle()
})

test('Compuerta · un sonido por fase, sin duplicado por hoja ni en pausa del sello',async()=>{
    const f=fixture()
    f.api.run(()=>{})
    assert.deepEqual(f.log,[['close',560]])
    assert.equal(f.api.run(()=>{}),false)
    await f.settle()
    assert.deepEqual(f.log,[['close',560]])
    await f.timeout()
    assert.deepEqual(f.log,[['close',560],['stop','close'],['open',680]])
    await f.settle()
    assert.deepEqual(f.log,[['close',560],['stop','close'],['open',680],['stop','open']])
    for(const silent of [fixture(true),fixture(false,true)]){
        silent.api.run(()=>{});silent.api.reveal();assert.deepEqual(silent.log,[])
    }
})
test('Compuerta · si se interrumpe la apertura previa se detiene su sonido',async()=>{
    const f=fixture()
    f.api.reveal();assert.deepEqual(f.log,[['open',680]])
    f.api.run(()=>{});assert.deepEqual(f.log,[['open',680],['stop','open'],['close',560]])
    await f.settle();await f.timeout();await f.settle()
})
