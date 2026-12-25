'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const MeadowBalance = require('../public/meadow-balance.js')

const book = fs.readFileSync(path.join(__dirname,'../public/bestiario.js'),'utf8')
const section = (start,end) => book.slice(book.indexOf(start),book.indexOf(end,book.indexOf(start)))
const banner = new vm.Script([
    section('const t = (es,pt,fr,en,ja)','const ui ='),
    section('function mountEliteRule()', 'const portraitBounds='),
    'mountEliteRule()'
].join('\n;'))

function fixture(lang, balance = MeadowBalance) {
    let node
    const sync = banner.runInNewContext({
        lang, MeadowBalance:balance, PLAIN:'PLAIN',
        document:{createElement:()=>({setAttribute(){}})},
        $:id=>{assert.equal(id,'arena');return {append(el){node=el}}}
    })
    return {node,sync,text:node.innerHTML.replace(/<[^>]*>/g,'').replace(/\s+/g,' ')}
}

test('El Bestiario traduce la regla y su referencia en los cinco idiomas',()=>{
    for (const [lang,hp,damage,reference] of [
        ['es','Vida','Daño','misma especie y nivel'],
        ['pt-BR','Vida','Dano','mesma espécie e nível'],
        ['fr','PV','Dégâts','même espèce et de même niveau'],
        ['en','HP','Damage','same species and level'],
        ['ja','HP','ダメージ','同じ種類・同じレベル']
    ]) {
        const {text} = fixture(lang)
        assert.ok(text.includes(hp+' ×4'),text)
        assert.ok(text.includes(damage+' ×3'),text)
        assert.ok(text.includes(reference),text)
    }
    assert.match(fixture('es',{elite:{hp:8,dmg:7}}).text,/Vida ×8 Daño ×7/)
})

test('La regla acompaña a cualquier élite neutra y se oculta al quitarla de la comparación',()=>{
    const {node,sync} = fixture('es')
    assert.ok(node.hidden)
    const common = {element:'PLAIN'}
    for (const kind of Object.keys(MeadowBalance.species)) {
        const elite = {...common,kind,elite:true}
        for (const models of [[elite,common],[common,elite],[elite,elite]]) {
            sync(models)
            assert.equal(node.hidden,false,kind)
        }
        sync([common,{...common,big:true}])
        assert.equal(node.hidden,true,kind)
    }
    sync([{...common,elite:true,boss:true},{kind:'rat',elite:true,element:'FIRE'}])
    assert.ok(node.hidden)
})
