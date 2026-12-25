'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const read = file => fs.readFileSync(path.join(__dirname, '../public', file), 'utf8')
const section = (src, start, end) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)))
const game = read('titan-horde.js'), book = read('bestiario.js'), gallery = read('bestiario-portada.js')
const renderer = new vm.Script([
    read('creature-art.js'),
    read('meadow-balance.js'),
    section(game, 'const RAT_TIER =', 'function announceMeadowFoe'),
    section(game, 'const RAT =', '// ================= JEFE DEL MAPA'),
    section(game, 'const hasArenaBonus =', '\n'),
    section(book, 'const creatures=[', 'const names='),
    section(book, 'function build(index,el)', 'const heights='),
    section(book, 'function bounds(m)', 'function factor(m)'),
    'CreatureArt.sheets();const kinds=CreatureArt.kinds',
    section(gallery, 'const keyOf =', 'const thumbs ='),
    section(gallery, 'function sprite(', 'function portraits()'),
    '({Foe,build,creatures,MEADOW_DEBUTS,bounds,portrait})'
].join('\n;\n'))

function fixture() {
    const frames = []
    const context = {
        state: {}, curveMin:()=>0, clock:()=>0, SIZE:.05, SPEED:1, ELEMENTS:{}, PLAIN:'PLAIN', AURA_COLORS:{}, LEVEL_1:{map:'MEADOW'},
        ngMods:()=>({hp:1,speed:1,dmg:1}), toughness:()=>0, powerScale:()=>1, Combat:{maxHp:()=>100},
        FOE:{hpFactor:.42,puffMs:700}, TOUGH:{hp:.1,dmg:.05}, HORDE:{speedK:()=>1},
        L:s=>s, t:s=>s, spot:{x:0,y:0}, elementSelect:{value:'PLAIN'}, clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),
        dom:{canvas:{width:354,height:574}}, foePass:'shadow', footShadow:s=>({width:s,height:s}),
        Image:class { constructor(){Object.assign(this,{naturalWidth:1280,naturalHeight:672,complete:true})} },
        ctx:{drawImage(img,...args){if(img.src?.includes('elite-ashes'))frames.push(args)}},
        ringStill:()=>false,
    }
    const api=renderer.runInNewContext(context)
    return {...api,context,frames}
}

test('el Bestiario cubre las doce variantes de Praderas y conserva los enlaces históricos',()=>{
    const {creatures,MEADOW_DEBUTS,build}=fixture()
    assert.equal(creatures.length,12)
    assert.equal(new Set(creatures.map(([key])=>key)).size,12)
    for(const {kind,rank} of MEADOW_DEBUTS) {
        const key=kind==='rat'?(rank||kind):[kind,rank].filter(Boolean).join('-')
        const i=creatures.findIndex(row=>row[0]===key)
        assert.ok(i>=0,key)
        const m=build(i,'FIRE')
        assert.equal(m.kind,kind)
        assert.equal(m.elite,rank==='elite')
        assert.equal(m.big,rank==='big')
        assert.equal(m.element,kind==='rat'?'FIRE':'PLAIN')
        assert.ok(m.previewMeadow)
    }
})

for(const coverArt of [true,false]) {
    test((coverArt?'Oficial':'Retro')+' · solo el rango élite lleva brasas, también en vuelo y en las fichas',()=>{
        const {creatures,build,bounds,Foe,context,frames}=fixture()
        const view={world:800,time:0,frame:0,camX:-120,camY:-180,coverArt}
        for(const [i,[key,,kind,rank]] of creatures.entries()){
            const model=build(i,'PLAIN')
            const actual=new Foe(i,1,'PLAIN',{x:0,y:0},{kind,rank})
            actual.seed=0
            const samples=[model,actual].map(m=>{
                context.state.match=m.previewMeadow?null:{}
                context.state.mapId='MEADOW'
                const draw=time=>{
                    frames.length=0
                    m.draw(null,{...view,time,frame:++view.frame})
                    assert.equal(frames.length,rank==='elite'&&!m.dead?1:0,key)
                    return frames[0]
                }
                const a=draw(0), b=draw(333)
                if(m.elite){
                    assert.notDeepEqual(a.slice(0,2),b.slice(0,2))
                    assert.deepEqual(a.slice(4),b.slice(4))
                    const [,,,,x,y,w,h]=a
                    assert.ok(Math.abs(x+w/2-m.rd.cx)<1e-6)
                    assert.ok(Math.abs(y+71*h/112-m.rd.feet)<1e-6)
                    assert.ok(Math.abs(w-3.12*bounds(m).shadow*view.world*context.SIZE)<1e-6)
                    if(kind==='bat')assert.ok(m.rd.lift>0)
                    context.ringStill=()=>true
                    assert.deepEqual(draw(1000),draw(1500))
                    context.ringStill=()=>false
                }
                m.dead=true
                m.diedAt=1800
                draw(1800)
                return b
            })
            assert.deepEqual(samples[0],samples[1],key)
        }
    })
}

test('las miniaturas de Oficial vs. Retro comparten la hoja de brasas con la partida',()=>{
    const {creatures,portrait,frames,context}=fixture()
    const c={canvas:{width:300,height:150},save(){},restore(){},clearRect(){},translate(){},scale(){},drawImage:context.ctx.drawImage}
    for(const [i,[key,,,rank]] of creatures.entries()){
        frames.length=0
        portrait(c,i)
        assert.equal(frames.length,rank==='elite'?1:0,key)
        if(frames.length){
            const [,,,,x,y,w,h]=frames[0]
            assert.ok(x>=0&&y>=0&&x+w<=300&&y+h<=150,key)
        }
    }
})
