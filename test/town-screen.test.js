const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=file=>fs.readFileSync(__dirname+'/../public/'+file,'utf8')
test('Pueblo · tarjeta captura el puntero y el mapa mantiene sus eventos',()=>{
 assert.match(read('town.css'),/#town \.v-corner \{[^}]*pointer-events:auto/)
 assert.match(read('town.js'),/listen\(canvas,'pointerup'/)
})
for(const mode of ['PC','Android','standalone','unsupported','F11']){
 test('Pueblo · pantalla completa '+mode,()=>{
 const btn={classList:{contains:()=>true},setAttribute(k,v){this[k]=v}}
 const document={documentElement:{requestFullscreen(){document.fullscreenElement=this}},exitFullscreen(){document.fullscreenElement=null},fullscreenEnabled:mode!=='unsupported',querySelectorAll:s=>s==='[data-fullscreen]'?[btn]:[]}
 const src=read('titan-horde.js').split('const fullscreen = ')[1].split('})()')[0]+'})()'
 const api=vm.runInNewContext(src,{document,navigator:{standalone:mode==='standalone',userAgent:mode},matchMedia:s=>({matches:mode==='F11'&&s.includes('fullscreen')}),I18n:{t:k=>k}})
 api.paint()
 if(!['Android','PC'].includes(mode))return assert.equal(btn.hidden,true)
 assert.equal(btn.hidden,false);assert.equal(btn.title,'fullscreen.enter')
 api.toggle();api.paint();assert.equal(btn.title,'fullscreen.exit')
 api.toggle();api.paint();assert.equal(btn['aria-pressed'],'false')
 })
}

test('Pueblo · botón maestro visible, estado sincronizado y oyente liberado al salir',()=>{
    const src=read('town.js').split("const mute=add('button','v-sound',actions)")[1].split("const full=add('button','v-full',actions)")[0]
    const ctrl=new AbortController(),attrs={},states=new Set()
    const mute={setAttribute(k,v){attrs[k]=v}}
    const mixer={muted:false,onChange(fn){states.add(fn);return ()=>states.delete(fn)},toggle(){this.muted=!this.muted;states.forEach(fn=>fn(this.muted))}}
    vm.runInNewContext(src,{mute,Sound:mixer,ctrl,lang:'es'})
    assert.equal(mute.hidden,false);assert.equal(mute.textContent,'🔊');assert.equal(attrs['aria-pressed'],'true')
    mute.onclick()
    assert.equal(mute.textContent,'🔇');assert.equal(attrs['aria-pressed'],'false')
    assert.equal(mute.title,'Activar sonido (M)')
    mixer.toggle()
    assert.equal(mute.textContent,'🔊')
    ctrl.abort();assert.equal(states.size,0)
    assert.match(read('town.js'),/if\(k==='m'&&!e.ctrlKey&&!e.metaKey&&!e.altKey\)\{[\s\S]*?if\(!e.repeat\)mixer\?\.toggle\(\)/)
})
