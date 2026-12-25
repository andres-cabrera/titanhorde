'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const game=fs.readFileSync('public/titan-horde.js','utf8')
const start=game.indexOf("const MASTER_KEY =")
const stop=game.indexOf('/** Bonos del inventario',start)
const profile=game.slice(start,stop)
function fixture(data, preview=false, blocked=false){
    const storage=new Map(Object.entries(data))
    const env={meadowPreview:preview,localStorage:{getItem:k=>storage.get(k),setItem(k,v){if(blocked)throw Error('storage unavailable');storage.set(k,v)}},L:(en,es)=>es}
    vm.runInNewContext(fs.readFileSync('public/mastery.js','utf8'),env)
    return {storage,api:vm.runInNewContext(profile+'\n;({master,inventory,saveMaster,saveInventory,progressStore})',env)}
}
const saved={'titanhorde.master':'{"lv":805,"xp":120}','titanhorde.inventory':'{"armor":"crimson","wings":"paladin-wings","sword":"dawnblade","shield":"aegis"}'}
test('Perfil de versión anterior · conserva nivel, XP, armadura, alas y ranuras que están deshabilitadas',()=>{
    const {api,storage}=fixture(saved)
    assert.equal(api.master.lv,805);assert.equal(api.master.xp,120)
    assert.equal(api.inventory.armor,'crimson');assert.equal(api.inventory.wings,'paladin-wings')
    api.saveMaster();api.saveInventory()
    const restarted=fixture(Object.fromEntries(storage))
    assert.equal(restarted.api.master.lv,805);assert.equal(restarted.api.master.xp,120)
    assert.equal(restarted.api.inventory.armor,'crimson');assert.equal(restarted.api.inventory.wings,'paladin-wings')
    assert.equal(JSON.parse(storage.get('titanhorde.inventory')).sword,'dawnblade')
    assert.equal(JSON.parse(storage.get('titanhorde.inventory')).shield,'aegis')
})
test('Perfil · guardado en memoria si almacenamiento falla; vista aislada no cambia el perfil existente',()=>{
    const blocked=fixture(saved,false,true)
    blocked.api.master.xp=140;blocked.api.saveMaster()
    assert.equal(blocked.api.progressStore.load('titanhorde.master').xp,140)
    const preview=fixture(saved,true)
    preview.api.saveMaster();preview.api.saveInventory()
    assert.deepEqual(Object.fromEntries(preview.storage),saved)
})
