'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const bootSource=[...fs.readFileSync('public/play/index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('window.TitanBoot =')).at(1)
function fixture({reduce=false,gate=true,returning=false}={}){
    let now=0,serial=0,removed=0,shown=0,gateCalls=0,commit=null
    const timers=new Map(),events={},parts={}
    for(const k of ['connect','title','fill','step','pct','hint'])parts[k]={style:{},focus(){},contains(x){return x===this}}
    const classes=new Set(['is-waiting'])
    const box={classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},querySelector:s=>parts[s.slice(11,-1)],parentNode:{removeChild(el){removed++;el.parentNode=null}}}
    const env={
        document:{getElementById:()=>box,readyState:'complete',documentElement:{}},
        navigator:{language:'es',userAgent:'Chrome'},
        matchMedia:q=>({matches:reduce&&q.includes('reduced-motion')}),
        sessionStorage:{getItem:()=>returning?'1':null,removeItem(){}},
        localStorage:{getItem:()=>null},
        Date:{now:()=>now},
        addEventListener:(k,fn)=>events[k]=fn,
        setTimeout:(fn,delay)=>{timers.set(++serial,{fn,at:now+delay});return serial}
    }
    if(gate)env.GateTransition={run(fn){gateCalls++;assert.equal(parts.pct.textContent,'100%');assert.equal(removed,0);commit=fn;return true}}
    env.window=env;vm.runInNewContext(bootSource,env)
    const boot=env.TitanBoot
    boot.whenShown(()=>shown++)
    const init=()=>{}
    if(returning)boot.start(init)
    else {boot.start(init);events.click({type:'click',target:parts.connect})}
    function advance(until){
        let limit=5000
        while(timers.size&&limit--){
            const [key,t]=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0]
            if(t.at>until)break
            timers.delete(key);now=t.at;t.fn()
        }
        now=until
    }
    return {boot,parts,classes,advance,close:()=>commit?.(),get removed(){return removed},get shown(){return shown},get gateCalls(){return gateCalls}}
}
test('Conexión · la barra queda al 100% antes de cerrar el portón y se retira detrás de él',()=>{
    const f=fixture()
    f.advance(1000);assert.notEqual(f.parts.pct.textContent,'100%');assert.equal(f.gateCalls,0)
    f.advance(3500);assert.equal(f.parts.pct.textContent,'100%');assert.ok(f.classes.has('is-done'))
    assert.equal(f.gateCalls,1);assert.equal(f.removed,0);assert.equal(f.shown,0)
    f.close();assert.equal(f.removed,1);assert.equal(f.shown,1)
    f.advance(9000);assert.equal(f.gateCalls,1)
})
test('Conexión · sin compuerta el fundido sigue dejando el lobby operativo',()=>{
    const f=fixture({gate:false})
    f.advance(3500);assert.equal(f.gateCalls,0);assert.equal(f.removed,1);assert.equal(f.shown,1)
})
test('Conexión · retorno por borrado de perfil no vuelve a cerrar el portón',()=>{
    const f=fixture({returning:true})
    f.advance(9000);assert.equal(f.gateCalls,0);assert.equal(f.removed,1);assert.equal(f.shown,1)
})
