'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const source = fs.readFileSync('public/titan-horde.js','utf8')

function governor(search='') {
    const css = new Set()
    const env = {
        location:{search}, URLSearchParams, ctx:{}, introCtx:{},
        window:{matchMedia(){return {matches:true}}},
        document:{documentElement:{classList:{toggle(k,show){if(show)css.add(k);else css.delete(k)}}}}
    }
    const api = vm.runInNewContext(source.slice(source.indexOf('const QUALITY ='),source.indexOf('// ================= FPS ================='))+';quality',env)
    return {api,css,env}
}
test('Una invasión en mínima no condiciona a La Última Campana. Una revancha sí conserva el nivel',()=>{
    const {api,css,env}=governor()
    api.begin('abyss',0)
    for(let i=0;i<100;i++) api.frame(30,2500+i*30)
    assert.equal(api.level,2)
    assert(css.has('q-lite'))
    assert(Object.hasOwn(env.ctx,'shadowBlur'))
    api.begin('abyss',5600)
    assert.equal(api.level,2)
    api.begin('duel',6200)
    assert.equal(api.level,0)
    assert.equal(api.cap,60)
    assert.equal(css.size,0)
    assert(!Object.hasOwn(env.ctx,'shadowBlur'))
    for(let i=0;i<40;i++)api.frame(40,6200+i*40)
    assert.equal(api.level,0)
    for(let i=0;i<96;i++)api.frame(40,9000+i*40)
    assert.equal(api.cap,30)
    api.begin('meadow',14000)
    assert.equal(api.level,0)
    assert.equal(api.cap,60)
    assert.equal(api.skip(14000),false)
})
test('Praderas respeta los controles manuales de calidad y de límite de FPS',()=>{
    const {api}=governor('?quality=low&fpscap=30')
    api.begin('abyss',0)
    api.benchLevel(2)
    api.begin('meadow',5000)
    assert.equal(api.level,1)
    assert.equal(api.cap,30)
    const high=governor('?quality=high').api
    high.begin('meadow',0)
    for(let i=0;i<120;i++)high.frame(48,3000+i*48)
    assert.equal(high.level,0)
})
for(const [lang,name] of Object.entries({es:'Praderas',en:'Meadows',pt:'Pradarias',fr:'Prairies',ja:'草原'})){
    test('El informe de Stage 1 identifica sus cuatro tramos y no mezcla datos del duelo · '+lang,()=>{
        const env={I18n:{lang},TH_APK:true}
        vm.runInNewContext(fs.readFileSync('public/duel-report.js','utf8'),env)
        const api=env.DuelReport
        const duel={mode:'stage',level:14,kills:1302,revives:1,events:[],
            samples:[0,1,2,3].map((phase,i)=>({phase,at:20*i,ms:20,cpu:5,draw:4,update:1,quality:0,cap:60}))}
        const report=api.analyze(duel)
        const {text}=api.details({duel,canvas:{width:354,height:688},version:'0.40.8'},report,api.language())
        assert.equal(report.all.fps,50)
        assert(report.phases.every(phase=>phase.n===1))
        for(const field of [name,'0.40.8 Alpha','APK','Lv 14','1302','15:00+'])assert(text.includes(field),field)
        assert.doesNotMatch(text,/BOSSFIGHT|DEMO|ABYSS|undefined|NaN|Infinity/)
    })
}
test('La descarga se excluye del caché de la PWA y no se reemplaza por la portada si no hay red',()=>{
    const events={}
    const self={registration:{scope:'https://ejemplo.test/'},addEventListener:(n,cb)=>events[n]=cb}
    vm.runInNewContext(fs.readFileSync('public/sw.js','utf8'),{self,URL})
    for (const method of ['HEAD','GET']) events.fetch({request:{method,headers:new Map(),url:'https://ejemplo.test/descargas/Titan-Horde-0.40.8-Alpha.apk?x=1'},respondWith:()=>assert.fail('Descarga interceptada')})
})
