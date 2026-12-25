'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const source=fs.readFileSync(__dirname+'/../public/screen-awake.js','utf8')
const flush=()=>new Promise(resolve=>setImmediate(resolve))
function fixture({unsupported=false}={}){
    const events=new Map(),devents=new Map(),requests=[]
    const doc={hidden:false,addEventListener:(k,fn)=>devents.set(k,fn)}
    const boot={connected:false}
    vm.runInNewContext(source,{document:doc,TitanBoot:boot,navigator:unsupported?{}:{wakeLock:{
        request(type){assert.equal(type,'screen');return new Promise((resolve,reject)=>requests.push({resolve,reject}))}
    }},addEventListener:(k,fn)=>events.set(k,fn)})
    const sentinel=()=>{
        const value={released:false,addEventListener(k,fn){this.handler=fn},async release(){this.released=true;this.handler?.()}}
        return value
    }
    return {doc,boot,requests,sentinel,event:k=>events.get(k)?.(),hide(value){doc.hidden=value;devents.get('visibilitychange')?.()}}
}
test('Pantalla · una sola solicitud visible, libera al ocultar y recupera al volver',async()=>{
    const f=fixture()
    f.event('click')
    assert.equal(f.requests.length,0)
    f.boot.connected=true
    f.event('click');f.event('pointerup');f.event('focus')
    assert.equal(f.requests.length,1)
    const first=f.sentinel()
    f.requests[0].resolve(first)
    await flush()
    f.event('keydown')
    assert.equal(f.requests.length,1)
    f.hide(true)
    assert.ok(first.released)
    f.hide(false)
    const second=f.sentinel()
    f.requests[1].resolve(second)
    await flush()
    f.event('pagehide')
    assert.ok(second.released)
    f.event('pageshow')
    assert.equal(f.requests.length,3)
})
test('Pantalla · si la autorización termina en segundo plano se libera y se readquiere al regresar',async()=>{
    const f=fixture()
    f.boot.connected=true
    f.event('click');f.hide(true)
    const lock=f.sentinel()
    f.requests[0].resolve(lock)
    await flush()
    assert.ok(lock.released)
    f.hide(false)
    assert.equal(f.requests.length,2)
})
test('Pantalla · políticas o batería no causan reintentos por fotograma; no bloquea navegadores sin API',async()=>{
    const f=fixture()
    f.boot.connected=true;f.event('click')
    f.requests[0].reject(new Error('policy'))
    await flush()
    assert.equal(f.requests.length,1)
    f.event('focus')
    assert.equal(f.requests.length,2)
    const lock=f.sentinel()
    f.requests[1].resolve(lock)
    await flush()
    lock.release()
    await flush()
    assert.equal(f.requests.length,2)
    f.event('click')
    assert.equal(f.requests.length,3)
    const old=fixture({unsupported:true})
    old.boot.connected=true;old.event('click')
    assert.equal(old.requests.length,0)
})
