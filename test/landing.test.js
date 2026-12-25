'use strict'
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const test=require('node:test')
const read=f=>fs.readFileSync(path.join(__dirname,'../public',f),'utf8')
const landing=read('index.html'),game=read('play/index.html'),manifest=JSON.parse(read('manifest.webmanifest'))
const routing=landing.match(/<script>([\s\S]*?)<\/script>/)[1]
function route(url,{referrer='',standalone=false,display=false}={}){
 let to=null
 vm.runInNewContext(routing,{URL,URLSearchParams,location:{href:url,search:new URL(url).search,hash:new URL(url).hash,replace(value){to=value}},navigator:{standalone},document:{referrer},matchMedia:()=>({matches:display})})
 return to
}
test('La portada cinematográfica vive en la raíz y el juego en play, sin alterar la identidad PWA',()=>{
 assert.match(landing,/<a class="play" href="\.\/play\/">/)
 assert.match(landing,/El mundo ha escuchado/)
 assert.doesNotMatch(landing,/id="boot-screen"|titan-horde\.js|conectar\.html|noindex/)
 assert.match(game,/<base href="\.\.\/"\s*\/>/)
 assert.match(game,/titan-horde\.js\?v=40839/)
 assert.equal(manifest.id,'./')
 assert.equal(manifest.start_url,'./play/')
 assert.equal(manifest.scope,'./')
})
test('Enlaces anteriores al juego y Android no quedan atrapados en la portada',()=>{
 const base='https://titanhorde.com/'
 for(const search of ['?demo=cover&fps=1','?bestiario=1&lobby=1','?app=android','?perf=1','?lang=en']){
  assert.equal(route(base+search+'#fragment'),base+'play/'+search+'#fragment')
 }
 assert.equal(route(base+'?pueblo=1'),base+'play/')
 assert.equal(route(base+'?pueblo=1&fps=1'),base+'play/?fps=1')
 assert.doesNotMatch(game,/viaje-pueblo\.js/)
 assert.doesNotMatch(read('titan-horde.js'),/ViajePueblo/)
 assert.ok(!fs.existsSync(path.join(__dirname,'../public/viaje-pueblo.js')))
 assert.equal(route(base,{standalone:true}),base+'play/')
 assert.equal(route(base,{display:true}),base+'play/')
 assert.equal(route(base,{referrer:'android-app://com.andresoftgames.titanhorde'}),base+'play/?app=android')
 assert.equal(route(base),null)
 assert.equal(route(base+'?utm_source=instagram&fbclid=hola'),null)
})
test('Recursos de la portada y del juego se resuelven en archivos reales; vídeos móviles y de escritorio',()=>{
 for(const [html,doc] of [[landing,'https://titanhorde.com/'],[game,'https://titanhorde.com/play/']]){
  const base=html.includes('<base href="../"')?new URL('../',doc):new URL(doc)
  for(const m of html.matchAll(/(?:src|href|srcset|data-desktop|data-mobile)="([^"]+)"/g)){
   const value=m[1]
   if(!value||value.startsWith('#')||value.includes('&amp;')||/^(https?:|mailto:|data:)/.test(value)||value.startsWith('javascript:'))continue
   const resolved=new URL(value,base)
   const filename=decodeURIComponent(resolved.pathname).replace(/^\//,'')
   if(!filename||filename==='play/'||filename.startsWith('descargas/'))continue
   if(!/\.(?:html|js|css|png|webp|jpg|jpeg|svg|mp4|woff2|webmanifest)$/.test(filename))continue
   assert.ok(fs.existsSync(path.join(__dirname,'../public',filename)),filename)
  }
 }
 assert.match(landing,/data-desktop="portada\/assets\/cronicas-amplia-hd.mp4" data-mobile="portada\/assets\/cronicas-amplia-mobile.mp4"/)
 assert.match(landing,/muted loop playsinline preload="none"/)
})
test('La Wiki y los dos Bestiarios enlazan al juego en play, con opciones intactas',()=>{
 const html=read('wiki/index.html'),wiki=read('wiki/wiki.js')
 assert.match(html,/class="action game" href="\.\.\/play\/"/)
 assert.match(wiki,/\.\.\/play\/\?demo=cover/)
 assert.match(wiki,/\.\.\/play\/\?'/)
 for(const file of ['bestiario.js','bestiario-portada.js']){
  const source=read(file)
  assert.match(source,/id="backLink" href="\.\/play\/"/)
  assert.match(source,/history.replaceState\(null,'','\.\/play\/\?'/)
 }
})
