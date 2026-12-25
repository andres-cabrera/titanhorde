const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const src=fs.readFileSync('public/audio.js','utf8')
const snippet=src.slice(src.indexOf('    function gateMotion('),src.indexOf('    // ---------- muerte de los bichos ----------'))
function fixture(extra={}){
 const bus={},calls=[]
 const ac={state:'running',currentTime:9,createBufferSource(){
    return {playbackRate:{value:1},connect(n){this.to=n},start(t){calls.push(['start',t,this.buffer.duration,this.playbackRate.value])},stop(){calls.push(['stop'])},disconnect(){calls.push(['src-disconnect'])}}
 },createGain(){return {gain:{},connect(n){assert.equal(n,bus);calls.push(['bus',this.gain.value])},disconnect(){calls.push(['gain-disconnect'])}}}}
 const env={ac,sfxBus:bus,muted:false,levels:{sfx:.8},root:{document:{hidden:false}},samples:{gateClose:{bufs:[{duration:.56}]},gateOpen:{bufs:[{duration:.68}]}},SAMPLES:{gateClose:{vol:.52},gateOpen:{vol:.48}},...extra}
 return {calls,gate:vm.runInNewContext(snippet+';gateMotion',env)}
}
test('Audio de portón · usa bus de efectos, duración de fase y fuente detenible',()=>{
 const f=fixture();const stop=f.gate(true,560)
 assert.deepEqual(f.calls,[['bus',.52],['start',9,.56,1]])
 stop();stop()
 assert.deepEqual(f.calls.slice(2),[['stop'],['src-disconnect'],['gain-disconnect']])
 const o=fixture();o.gate(false,680)
 assert.deepEqual(o.calls,[['bus',.48],['start',9,.68,1]])
})
test('Audio de portón · mute, cero, oculto, suspendido o archivo no preparado no bloquean',()=>{
 for(const extra of [{muted:true},{levels:{sfx:0}},{root:{document:{hidden:true}}},{ac:{state:'suspended'}},{samples:{}},{ac:null}]){
   const f=fixture(extra);assert.equal(f.gate(true,560),undefined);assert.deepEqual(f.calls,[])
 }
})
test('Audio de portón · clips precargados y compactos',()=>{
 for(const name of ['gate-stone-close.mp3','gate-stone-open.mp3']){
    assert.ok(src.includes(name));const b=fs.readFileSync('public/assets/sfx/'+name);assert.ok(b.length>500 && b.length<30000)
 }
 assert.match(src,/root\.Sound = \{[\s\S]*?gateMotion,/)
})
