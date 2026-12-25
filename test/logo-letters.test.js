const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=f=>fs.readFileSync('public/'+f,'utf8')
const source=read('logo-light.js'),css=read('styles.css'),html=read('play/index.html')
test('Logo · versión 05 en ambas pantallas, arriba de las letras sin tocar alas',()=>{
 assert.equal((html.match(/class="logo-word logo-titan"/g)||[]).length,2)
 assert.equal((html.match(/class="logo-word logo-horde"/g)||[]).length,2)
 assert.ok(html.indexOf('logo-letter-glint.js')<html.indexOf('logo-light.js'))
 assert.match(css,/\.crest-letter-glint \{[\s\S]*?left:25\.41%;top:26\.57%;width:50\.28%/)
 assert.match(css,/prefers-reduced-motion:reduce\).*?\.game-logo \.crest-letter-glint\{display:none\}/)
 assert.match(source,/boot&&!boot\.classList\.contains\('is-out'\)&&!boot\.contains\(logo\)/)
 const prepare=source.slice(source.indexOf('    function prepareLetters('),source.indexOf('    let animation='))
 const calls=[],canvases=[],letters=new WeakMap(),titan={naturalWidth:450,addEventListener(){}},horde={naturalWidth:455,addEventListener(){}}
 const logo={isConnected:true,querySelector:s=>s==='.logo-titan'?titan:horde,append:c=>calls.push(['append',c.className])}
 const doc={createElement(){const c={setAttribute(){},getContext:()=>({drawImage:(...args)=>calls.push(args)})};canvases.push(c);return c}}
 const create=vm.runInNewContext(prepare+';prepareLetters',{letterEffects:letters,document:doc,crearBrilloTitular:mask=>{assert.equal(mask.width,455);assert.equal(mask.height,190);return ()=>{}}})
 create(logo);create(logo)
 assert.equal(canvases.length,2)
 assert.deepEqual(calls[0],[titan,1,0,450,89])
 assert.deepEqual(calls[1],[horde,0,95,455,95])
 assert.deepEqual(calls[2],['append','crest-letter-glint'])
})
test('Logo · reflejo original con barrido de 4 s, pulso de 8 s y alfa exclusivo',()=>{
 const glint=read('logo-letter-glint.js')
 assert.match(glint,/Math\.cos\(\(t-\.35\)\*Math\.PI\/4\)/)
 assert.match(glint,/\(\(t\+0\.05\)%4-\.48\)\/1\.53/)
 assert.match(glint,/globalCompositeOperation='destination-in';g\.drawImage\(mascara/)
})
