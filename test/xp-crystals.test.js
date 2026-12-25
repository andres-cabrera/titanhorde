'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const src=fs.readFileSync('public/titan-horde.js','utf8')
test('Cristales · las tres tallas conservan seis cuadros reutilizables y colores definidos',()=>{
    const {crystals,pixelSprite}=vm.runInNewContext(
        src.slice(src.indexOf('const GEM ='),src.indexOf('const MAGNET ='))+
        src.slice(src.indexOf('const GEM_ART ='),src.indexOf('function drawGems'))+
        ';({crystals,pixelSprite})',
        {document:{createElement:()=>({getContext:()=>({fillRect(){}})})}})
    assert.deepEqual(Object.keys(crystals),['small','mid','big'])
    for(const frames of Object.values(crystals)){
        assert.equal(frames.length,6)
        assert.ok(new Set(frames.map(f=>f.art.join(''))).size>=4)
        for(const f of frames){
            for(const row of f.art){
                assert.equal(row.length,f.art[0].length)
                for(const ch of row)if(ch!=='.')assert.ok(f.colors[ch])
            }
            const sprite=()=>pixelSprite(f.art,f.colors,2,f.key)
            assert.equal(sprite(),sprite())
        }
    }
})
