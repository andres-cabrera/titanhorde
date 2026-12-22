// Uso: node scripts/android-canvas.cjs [base.js] [titan-horde.js] [carpeta-public]
// Prueba aislada de las capas Canvas. No abre red, no usa cuentas, no mide los FPS de un dispositivo.
const {chromium}=require('playwright')
const fs=require('fs')
const path=require('path')
const [old='base.js',next='titan-horde.js',pub='.']=process.argv.slice(2)
function fragment(filename){
  const src=fs.readFileSync(filename,'utf8')
  function section(a,b){const i=src.indexOf(a),j=src.indexOf(b,i)
    if(i<0||j<0)throw new Error('Missing '+a+' or '+b)
    return src.slice(i,j)
  }
  function line(a){return section(a,'\n')}
  return [
    section('const SIZE = 0.05','const spawnK ='),line('const L = ('),line('const themeOf = '),
    line('const ARENA_FRAME_MS ='),line('const MAP_TRANSITION_MS ='),line('const DAMAGE_FONT ='),
    section('const PIXEL_SPRITES =','function drawGems('),section('const FOOD = {','const excChance = '),
    section('const EXC_ART =','function setArena('),section('const AURA_COLORS = {','\n}')+'\n}',
    line('const ULT_SPIRAL ='),section('function drawBursts(','function drawSpiralTrail('),
    section('function drawBridge(','function draw() {')
  ].join('\n')
}
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu','--disable-background-networking']})
  try{
    const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:812,height:375}})
    for(const asset of ['terrain.js','arena-art.js'])await page.addScriptTag({path:path.join(pub,asset)})
    const data=await page.evaluate(([scriptA,scriptB])=>{
      const cache=new Map(), out={checks:0,pixels:0,changed:0,failures:[],cases:{},opaque:{},cost:{}}
      function getArenaFrames(id){
        if(cache.has(id))return cache.get(id)
        const map=Terrain.MAPS[id], theme=map.theme||id
        const frames=[]
        for(let phase=0;phase<(map.wrap?4:1);phase++){
          const image=ArenaArt.render(map.grid,phase,theme,{lights:phase%2===0,abyss:id==='DARK'&&'hybrid',wrap:map.wrap})
          let transparent=0
          for(let j=3;j<image.data.length;j+=4)if(image.data[j]!==255)transparent++
          if(transparent)throw new Error('Nonopaque pixel in '+id)
          const cv=document.createElement('canvas');cv.width=image.width;cv.height=image.height
          cv.getContext('2d').putImageData(new ImageData(image.data,image.width,image.height),0,0)
          frames.push(cv)
        }
        out.opaque[id]=frames.length
        cache.set(id,frames)
        return frames
      }
      function kernel(src){
        const cv=document.createElement('canvas'), ctx=cv.getContext('2d',{willReadFrequently:true})
        const state={mapId:'MEADOW',food:[],loot:[],bursts:[],player:{x:.5,y:.31,size:.05,id:'a'},
          enemies:Array.from({length:150},(_,id)=>({x:.35+id*.001,y:.27,size:.05,id}))}
        const f=Function('dom','ctx','state','getArenaFrames',src+'\nreturn {worldScale,drawOutside,drawArena,drawArenaEdge,drawBridge,drawFood,drawLoot,drawBursts}')({canvas:cv},ctx,state,getArenaFrames)
        function paint(v){
          f.drawOutside(v);f.drawArena(v);f.drawArenaEdge(v)
          for(const b of Terrain.MAPS[state.mapId].bridges)f.drawBridge(b,v)
          f.drawFood(v);f.drawLoot(v);f.drawBursts(v)
        }
        function set(p,pre){
          const {id,w,h,v,loot,burst,transition}=p
          if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
          state.mapId=id
          state.mapTransition=transition?{...transition}:null
          state.food=loot?[{x:.41,y:.32,seed:1,at:v.time-100},{x:.52,y:.36,seed:2,at:v.time-22222}]:[]
          state.loot=loot?['helm','armor','gloves','pants','boots'].map((piece,i)=>({x:.32+.085*i,y:.25+.12*(i%2),piece,seed:i})):[]
          state.bursts=burst?[{id:'a',at:v.time-128,element:'HOLY',spiral:true},{id:60,at:v.time-150,element:'FIRE'},{id:240,at:v.time-125},{id:7,at:v.time-460},{id:3,at:v.time+50}]:[]
          if(pre){ctx.fillStyle=pre;ctx.fillRect(0,0,w,h)}
        }
        function read(){return new Uint32Array(ctx.getImageData(0,0,cv.width,cv.height).data.buffer)}
        function count(v){
          const methods=['fillRect','strokeRect','drawImage','fillText','stroke','fill'],stats={}
          for(const m of methods){stats[m]=0;ctx[m]=function(...args){stats[m]++;return CanvasRenderingContext2D.prototype[m].apply(this,args)}}
          paint(v)
          for(const m of methods)delete ctx[m]
          return stats
        }
        return {set,paint,read,count,worldScale:f.worldScale,flush:()=>ctx.getImageData(0,0,1,1)}
      }
      const A=kernel(scriptA),B=kernel(scriptB)
      function check(p){
        Terrain.setMap(p.id);Terrain.setBounds(p.id,p.bounds)
        A.set(p,'#f0f');B.set(p,'#0ff')
        A.paint(p.v);B.paint(p.v)
        const a=A.read(),b=B.read()
        let diff=0
        for(let j=0;j<a.length;j++)if(a[j]!==b[j])diff++
        out.checks++;out.pixels+=a.length;out.changed+=diff;out.cases[p.tag]=(out.cases[p.tag]||0)+1
        if(diff&&out.failures.length<6)out.failures.push({p,diff})
      }
      const sizes=[[320,620],[770,310],[503,294],[347,233]]
      for(const id of Object.keys(Terrain.MAPS)){
        Terrain.setMap(id)
        for(const [w,h] of sizes){
          const world=A.worldScale(w,h),W=world*Terrain.width(),H=world*Terrain.height()
          const at=(camX,camY,time=600,extra={})=>({id,w,h,v:{world,camX,camY,time},...extra})
          const x=(W-w)*.5,y=(H-h)*.5
          check(at(x,y,2,{tag:'center'}))
          if(Terrain.wraps()){
            for(const [i,[u,v]] of [[-w/2,-h/2],[0,0],[.5,.5],[-.51,.49],[W-w+.124,H-h-.09],[W-w/2+3,H-h/2-3],[-W,0],[W-1.35,H+2.76]].entries()){
              check(at(u,v,220*i,{tag:'seams'}))
            }
          }else{
            for(const [u,v] of [[1,1],[-.1,.2],[48,48],[W-w-48,H-h-48],[W-w-1,H-h-1],[x,-40],[x,H-h+25],[W-w+2,y],[-30,y]]){
              check(at(u,v,450,{tag:'edges'}))
            }
            if(id==='FIRE'){
              for(const margin of [22,48,56])check(at(x,y,600,{tag:'locked',bounds:{x0:(x-margin)/world,y0:(y-margin)/world,x1:(x+w+margin)/world,y1:(y+h+margin)/world}}))
            }
          }
          if(id==='DARK'||id==='FIRE'){
            for(const time of [0,111,425,899,920])check(at(x,y,time,{tag:'transition',transition:{from:'MEADOW',to:Terrain.MAPS[id].theme||id,at:0}}))
          }
        }
      }
      const id='MEADOW',w=754,h=309
      Terrain.setMap(id)
      const example=(tag,world,time=666)=>({id,w,h,v:{world,camX:.5*world-w/2,camY:.31*world-h/2,time},tag})
      for(const z of [574,761,850,1147,1566,2210]){
        for(const t of [122,220,454,638]){
          const p={...example('loot',z,t),loot:true}
          check(p);check({...p,burst:true,tag:'burst'})
        }
      }
      const median=xs=>xs.slice().sort((a,b)=>a-b)[xs.length>>1]
      for(const p of [example('meadow',850),{...example('fire',1190),id:'FIRE'},{...example('loot',850),loot:true}]){
        Terrain.setMap(p.id);Terrain.setBounds(p.id,null)
        for(const k of [A,B]){k.set(p);k.paint(p.v);k.flush()}
        const counts=[A.count(p.v),B.count(p.v)]
        const t=[[],[]], n=8
        for(let rep=0;rep<13;rep++){
          for(const j of (rep%2?[1,0]:[0,1])){
            const k=[A,B][j]
            k.flush()
            const start=performance.now()
            for(let i=0;i<n;i++)k.paint({...p.v,camX:p.v.camX+i*.13})
            k.flush()
            if(rep>1)t[j].push((performance.now()-start)/n)
          }
        }
        out.cost[p.tag]={counts,medianMs:t.map(median),n,series:t}
      }
      return out
    },[fragment(old),fragment(next)])
    const summary={chromium:browser.version(),...data}
    console.log(JSON.stringify(summary,null,2))
    if(summary.changed)process.exitCode=1
  }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
