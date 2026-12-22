/*
 * Compara dos versiones de public/titan-horde.js con el mismo juego de pruebas.
 * node scripts/android-geometry.cjs ruta/original ruta/optimizada
 * Usa la función de cámara real de cada una. Las dimensiones son las del canvas, no las del teléfono.
 */
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const source=dir=>path.join(dir,'public/titan-horde.js')
const old=process.argv[2]
const newer=process.argv[3]||path.join(__dirname,'..')
const Terrain=require(path.resolve(old,'public/terrain.js'))
const camera=(dir)=>{
  const src=fs.readFileSync(source(dir),'utf8')
  const head=src.slice(src.indexOf('const WORLD_MIN'),src.indexOf('const spawnRange'))
  return vm.runInNewContext(head+'; ((w,h,wrap,free,k)=>{const world=worldScale(w,h,wrap,k,free);dom.canvas.width=w;state.world=world;return [world,spawnK()]})',{Terrain,dom:{canvas:{}},state:{},clamp:(x,a,b)=>Math.max(a,Math.min(x,b))})
}
const ref=camera(old), test=camera(newer)
const out={canvases:0,tests:0,otherModesChanged:0,worldScalesChanged:0,spawnKChanged:0,maxRatio:1,minRatio:1}
for(let w=240;w<=2100;w+=10){
  for(let h=200;h<=1700;h+=10){
    out.canvases++
    for(const [wrap,free,k] of [[true,false,1],[false,false,1],[true,true,1],[true,true,.87]]){
      const [original,before]=ref(w,h,wrap,free,k)
      const [world,after]=test(w,h,wrap,free,k)
      if(!wrap||free||w<=h){
        if(world!==original)out.otherModesChanged++
      } else {
        const q=world/original
        out.maxRatio=Math.max(out.maxRatio,q)
        out.minRatio=Math.min(out.minRatio,q)
        if(world!==original)out.worldScalesChanged++
        assert.ok(q<=1&&q>=.8,w+'×'+h)
        assert.ok(world*Terrain.WIDE_K>w&&world*Terrain.MAP_H*Terrain.WIDE_K>h)
      }
      if(Math.abs(after-before)>1e-9)out.spawnKChanged++
      out.tests++
    }
  }
}
assert.equal(out.otherModesChanged,0)
assert.equal(out.spawnKChanged,0)
assert.ok(out.worldScalesChanged>0)
console.log(JSON.stringify(out,null,2))
