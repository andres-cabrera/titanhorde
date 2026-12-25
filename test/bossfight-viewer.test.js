'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const art=require('../public/abc-art.js')
const viewingPose=require('../public/abc-viewer.js')
const fs=require('node:fs'),vm=require('node:vm')
test('El visor y el duelo recorren cada uno de los ocho cuadros de las diez acciones en tres fases y ocho orientaciones',()=>{
 for(const id of ['b','c'])for(let phase=1;phase<=3;phase++)for(let dir=0;dir<8;dir++){
   const seen=Array.from({length:10},()=>new Set())
   for(const action of ['idle','walk','cry','charge','wave','slash','death']){
     for(let time=0;time<3800;time+=30){
       const boss=viewingPose(id,phase,dir,action,time)
       const {mode,cell}=art.pose(boss,time,boss.bodyMoving)
       assert.equal(boss.dir,dir)
       assert.equal(art.phaseOf(boss),phase)
       seen[mode].add(cell%8)
     }
   }
   assert.deepEqual(seen.map(s=>s.size),Array(10).fill(8),id+' / '+phase+' / '+dir)
 }
})
test('Un paquete viejo o tardío no reemplaza el modelo elegido',async()=>{
 const pending=[]
 class Image {
  set src(url){this.url=url;pending.push(this)}
  finish(height){this.complete=true;this.naturalWidth=2048;this.naturalHeight=height;this.onload()}
 }
 const ctx={module:{exports:{}},Image,ABCSheets:require('../public/abc-sheets.js'),ABCRig:require('../public/abc-rig.js')}
 vm.runInNewContext(fs.readFileSync('public/abc-art.js','utf8'),ctx)
 const api=ctx.module.exports
 assert.equal(await api.choose('b'),false)
 assert.equal(pending.length,0)
 const c=api.choose('c'),latest=api.choose('c')
 pending[1].finish(ctx.ABCSheets.c.height)
 assert.ok(await latest)
 pending[0].finish(ctx.ABCSheets.c.height)
 assert.equal(await c,false)
 assert.equal(api.current(),'c')
 // Nueva sesión con un archivo en caché de otra versión.
 const reloaded={...ctx,module:{exports:{}}}
 vm.runInNewContext(fs.readFileSync('public/abc-art.js','utf8'),reloaded)
 const fresh=reloaded.module.exports
 const stale=fresh.choose('c')
 pending[2].finish(1456)
 assert.equal(await stale,false)
 assert.equal(fresh.ready(),false)
 const retry=fresh.choose('c')
 pending[3].finish(ctx.ABCSheets.c.height)
 assert.ok(await retry)
 assert.ok(fresh.ready())
})
