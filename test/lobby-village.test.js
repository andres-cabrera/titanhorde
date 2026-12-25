const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=file=>fs.readFileSync(__dirname+'/../public/'+file,'utf8')
test('Lobby · compone los cuatro cuadros con el Pueblo jugable y sus paladines',async()=>{
 const calls=[],assets=[],model={people:[],player:{}}
 const src=read('town-life.js').split('async function lobbyFrames')[1].split('return {draw,knightSheet,prepare,lobbyFrames}')[0]
 const fn=vm.runInNewContext('(async function lobbyFrames'+src.trim()+')',{
   VillageArt:{W:520,H:360,prepare:async()=>assets.push('map')},
   TownWorld:{world:spawn=>{assert.equal(spawn,'center');return model}},
   knightSheet:stage=>({decode:async()=>assets.push(stage)}),setTimeout,
   document:{createElement:kind=>{assert.equal(kind,'canvas');return {getContext(){return this}}}},
   draw:(c,m,camera,time,eq)=>{assert.equal(m,model);assert.equal(camera.scale,2);assert.equal(c.width,1040);assert.equal(c.height,720);assert.equal(eq.stage,0);assert.equal(eq.wings,false);assert.equal(eq.lights,true);calls.push(time)}
 })
 const frames=await fn(true,4,220)
 assert.equal(frames.length,4);assert.deepEqual(assets,['map',0,2,5]);assert.deepEqual(calls,[0,.22,.44,.66])
})
test('Lobby · precarga una sola vez y sustituye el fondo provisional; no dibuja hinchas obsoletos',async()=>{
 const src=read('titan-horde.js'), cache={VILLAGE:['ground']},frames=['current village']
 const body=src.split('let villageLoad = null')[1].split('// Las cuatro fases')[0]
 let count=0
 const context={globalThis:null,TownLife:{lobbyFrames:async()=>{count++;return frames}},VillageArt:{scene:()=>null},xmasLights:()=>false,arenaFrameKey:id=>id,ARENA_FRAMES:4,ARENA_FRAME_MS:220,arenaFramesCache:cache,last:'old'}
 context.globalThis=context
 const fn=vm.runInNewContext('let villageLoad=null;'+body+';prepareVillage',context)
 await Promise.all([fn(),fn()])
 assert.equal(count,1);assert.equal(cache.VILLAGE,frames);assert.equal(context.last,'')
 assert.doesNotMatch(src,/function (drawChant|pickChant)\(/)
 assert.match(src,/VillageArt\.draw\(g,0,\{playable:true\}\)/)
 assert.match(src,/whenShown\?\.\(\(\) => \{ menuBackground\.showVillage\(\)/)
})
