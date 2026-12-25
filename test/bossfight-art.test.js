const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const art=require('../public/abc-art.js')
const root='public/assets/berserker'
const sheets=require('../public/abc-sheets.js')
const rig=require('../public/abc-rig.js')
test('Un atlas por modelo, tres fases, densidad y márgenes entre piezas',()=>{
 assert.deepEqual(Object.keys(sheets),['b','c'])
 for(const [id,sheet] of Object.entries(sheets)){
  const png=fs.readFileSync(root+'/'+sheet.file)
  assert.equal(png.readUInt32BE(16),sheet.width);assert.equal(png.readUInt32BE(20),sheet.height)
  assert.equal(sheet.poses.length,18);assert.equal(sheet.size,id==='b'?224:336)
  assert.ok(sheet.width*sheet.height*4<15*1024*1024)
  for(const p of sheet.poses)for(const l of Object.values(p.layers)){
     assert.ok(l.sx>=2&&l.sx+l.w<=sheet.width-2&&l.sy>=2&&l.sy+l.h<=sheet.height-2)
  }
 }
})
test('El torso en reposo respira sin rotar ni barrer hacia los lados. Al caminar siempre hay un apoyo',()=>{
 for(const id of Object.keys(sheets))for(let phase=1;phase<=3;phase++)for(let v=0;v<5;v++){
   for(let i=0;i<120;i++){
     const idle=rig.motion(id,phase,0,v,i/120),walk=rig.motion(id,phase,1,v,i/120)
     assert.equal(idle.dx,0);assert.equal(idle.twist,0);assert.equal(walk.twist,0);assert.equal(walk.dx,0)
     assert.ok(Math.abs(idle.lift)<1.1)
     assert.deepEqual(idle.rise,[0,0])
     assert.equal(Math.min(...walk.rise),0)
     if(v===0||v===4)assert.ok(walk.angle.every((angle,j)=>angle===idle.angle[j]))
   }
 }
})
test('La marcha se vincula a distancia y se detiene al frenar. Los impactos no desplazan el origen',()=>{
 const b={x:.5,y:.5,bornAt:0,abcModel:'b',size:.14}
 assert.equal(art.pose(b,0,true).tick,0)
 assert.equal(art.pose(b,80,true).tick,0)
 b.x+=.01
 const p=art.pose(b,180,true)
 assert.ok(p.tick>0);assert.equal(art.pose(b,180,true).tick,p.tick)
 b.hitAt=180
 assert.equal(art.pose(b,200,true).tick,p.tick)
 assert.equal(art.pose(b,218,false).mode,0)
 assert.equal(art.pose(b,232,true).tick,0)
})
test('todas las poses y orientaciones: índices, prioridad y reflejos',()=>{
 const modes=[{}, {moving:true}, {attack:{kind:'slash',at:1200,windMs:500}}, {attack:{kind:'wave',at:1200,windMs:500}}, {lungeUntil:2000}, {swingAt:900}, {castAt:900}, {dead:true,diedAt:900}, {abcCryAt:900}, {attack:{kind:'charge',at:1100,windMs:500}}]
 for(let dir=0;dir<8;dir++)for(let i=0;i<modes.length;i++){
 const b={dir,bornAt:0,lungeUntil:0,swingAt:-Infinity,castAt:-Infinity,abcCryAt:-Infinity,...modes[i]}
 const result=art.pose(b,1000,b.moving)
 assert.equal(result.mode,i);assert.ok(result.cell>=i*40&&result.cell<(i+1)*40)
 assert.equal(result.flip,[3,4,5].includes(dir))
 }
})
test('La Última Campana es el único modelo disponible para el duelo',async()=>{
 assert.equal(art.current(),'c');assert.equal(art.ready(),false)
 assert.deepEqual(art.names,{c:'La Última Campana'})
 assert.equal(await art.choose('b'),false)
 assert.equal(await art.choose('a'),false)
 assert.equal(await art.choose('eclipse'),false)
 assert.equal(await art.choose('unknown'),false);assert.equal(art.current(),'c')
})
test('el selector muestra ambos modelos y conserva las fases del combate',()=>{
 const html=fs.readFileSync('public/play/index.html','utf8')
 assert.deepEqual([...html.matchAll(/name="abc-model" value="([^"]+)"/g)].map(m=>m[1]),['c','b'])
 assert.equal(art.phaseOf({abcPhase:3}),3)
 assert.equal(art.phaseOf({abcPhase:0}),1)
})
