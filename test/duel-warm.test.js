'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {createCanvas} = require('@napi-rs/canvas')
const fs = require('node:fs')
const vm = require('node:vm')
const game = fs.readFileSync('public/titan-horde.js','utf8')
const cut = (from,to) => game.slice(game.indexOf(from),game.indexOf(to,game.indexOf(from)))

function warm() {
    const queue = [], log = [], state = {}, canvas = createCanvas(300,150)
    const ctx = canvas.getContext('2d')
    ctx.drawImage = tile => log.push(tile)
    const s = {
        state,ctx,dom:{canvas},window:{innerWidth:384},document:{hidden:false},
        requestAnimationFrame:f=>queue.push(f),INV:{armor:[{stage:4},{stage:5}]},
        sheetOf:i=>i,makeChampionSprite:i=>log.push('hero'+i),
        arenaFramesCache:{duel:[0,1,2,3]},arenaFrameKey:()=> 'duel',xmasLights:()=>false,
        ABCArt:{prime:(cry=false)=>log.push(cry?'cry':'idle')},
        drawHeroRing:()=>log.push('ring'),drawEnergyAura:()=>log.push('aura'),
        KNIGHT:{element:'HOLY'},AURA_COLORS:{},lookWingsMax:()=>1,
        drawWings:()=>log.push('wings'),damageBitmap:()=>log.push('damage'),
        pixelFit:(_,name,px)=>px,drawPixelTitle:(_,name,x,y,px)=>log.push(name+px),
        ALERT_TITLE:{},bossArt:{}
    }
    vm.runInNewContext(cut('let primedHero =','class Champion {')+';prepareDuelSurface()',s)
    return {queue,log,state}
}
test('Web · la preparación queda fuera de la partida, con un solo trabajo pendiente y sin bloquear el menú',()=>{
    const {queue,log} = warm()
    assert.deepEqual(log,[])
    let frames = 0
    while (queue.length) {
        assert.equal(queue.length,1)
        queue.shift()()
        frames++
    }
    assert.equal(frames,10)
    assert.deepEqual(log,['hero5','cry','idle','ring','aura','wings','BERSERKER16','damage',0,1,2,3])
})
test('si se inicia la partida inmediatamente, ningún trabajo diferido vuelve a tocar el mapa',()=>{
    const {state,queue,log} = warm()
    queue.shift()()
    state.player = {}
    queue.shift()()
    assert.equal(queue.length,0)
    assert.deepEqual(log,['hero5'])
})
test('dos poses preparadas sin APK, un solo búfer y el primer cuadro del jefe ya compuesto',async()=>{
    const modes = []
    const s = {
        ABCSheets:require('../public/abc-sheets'),ABCRig:{compose:(g,a,s,p,m)=>modes.push(m)},
        document:{addEventListener(){},getElementById(){},createElement:()=>createCanvas(1,1)},
        Image:class {set src(url){this.naturalWidth=s.ABCSheets.c.width;this.naturalHeight=s.ABCSheets.c.height;this.onload()}}
    }
    const art = vm.runInNewContext(fs.readFileSync('public/abc-art.js','utf8')+';ABCArt',s)
    assert.ok(await art.choose('c'))
    assert.ok(art.prime(true))
    assert.ok(art.prime())
    const c = createCanvas(128,128).getContext('2d')
    const titan = {abcModel:'c',abcPhase:1,dir:2,bornAt:3000}
    art.draw(c,titan,3017,64,111,1,1,false)
    assert.deepEqual(modes,[8,0])
})
test('la presentación conserva los píxeles de los fundidos y reutiliza la franja solo con opacidad plena',()=>{
    let now = 0
    const canvas = createCanvas(354,574), c = canvas.getContext('2d')
    const state = {berserker:{},bossIntroAt:1300,bossIntro:{name:'BERSERKER',title:'Un duelo contra el titán'}}
    const document = {fonts:{check:()=>true},createElement:()=>createCanvas(1,1)}
    const {drawBossIntro,bossArt} = vm.runInNewContext(
        cut('function mapIntroArt(','function drawBossBar()')+';({drawBossIntro,bossArt})',
        {dom:{canvas},document,state,topCtx:()=>c,clock:()=>now})
    function paint(at,status) {
        now = at
        document.fonts.status = status
        c.clearRect(0,0,canvas.width,canvas.height)
        drawBossIntro()
        return c.getImageData(0,0,canvas.width,canvas.height).data
    }
    for (const at of [1400,1615,2000,2875,3125]) {
        // Mientras la fuente se carga se usa el recorrido directo.
        assert.deepEqual(paint(at,'loaded'),paint(at,'loading'))
    }
    const strip = bossArt.strip
    paint(2050,'loaded')
    assert.equal(bossArt.strip,strip)
    state.bossIntro.title = 'One knight against a titan'
    assert.deepEqual(paint(2050,'loaded'),paint(2050,'loading'))
    assert.notEqual(bossArt.strip,strip)
    canvas.width = 390
    assert.deepEqual(paint(2060,'loaded'),paint(2060,'loading'))
    paint(3401,'loaded')
    assert.equal(bossArt.strip,null)
})
