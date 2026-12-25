'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const read = file => fs.readFileSync(path.join(__dirname, '../public', file), 'utf8')
function section(src, start, end) {
    const a = src.indexOf(start)
    const b = src.indexOf(end, a)
    assert.ok(a >= 0 && b > a, start)
    return src.slice(a,b)
}
const wiki = read('wiki/wiki.js'), motion = read('wiki/motion.js'), game = read('titan-horde.js')
const balance = read('meadow-balance.js')+'\n;'
const model = balance+section(wiki,'const creatures=', 'const make=')
const {creatures,keys,group,time} = vm.runInNewContext(model+';({creatures,keys,group,time})')
const {MEADOW_DEBUTS,meadowStats} = vm.runInNewContext(balance+section(game,'const RAT_TIER =','function announceMeadowFoe')+';({MEADOW_DEBUTS,meadowStats})')
const bookKeys = vm.runInNewContext(section(read('bestiario.js'),'const creatures=[','const names=')+';data.map(r=>r[0])',{t:s=>s})

test('la Wiki conserva los enlaces del Bestiario y refleja los minutos y valores base de Praderas',()=>{
    assert.deepEqual(Array.from(keys.filter(k=>!/^rat-(fire|water|nature|lightning|shadow)$/.test(k))),Array.from(bookKeys))
    assert.equal(creatures.length,17)
    assert.deepEqual(Array.from(creatures.slice(12),m=>m.element),['FIRE','WATER','NATURE','LIGHTNING','SHADOW'])
    for(let i=12;i<17;i++)assert.equal(group(i),4)
    for (const [i,m] of creatures.slice(0,12).entries()) {
        const rank = [null,'big','elite'][m.rank]
        const debut = MEADOW_DEBUTS.find(d=>d.kind===m.kind&&d.rank===rank)
        assert.equal(m.minute,debut.minute)
        const stats = meadowStats(m.kind,rank)
        assert.equal(m.hp,stats.hp)
        assert.equal(m.dmg,stats.dmg)
        assert.equal(time(i),String(debut.minute).padStart(2,'0')+':00')
        assert.equal(group(i),1)
    }
    assert.deepEqual(Array.from(keys.slice(-5),key=>group(keys.indexOf(key))),[2,2,2,3,3])
})

for (const lang of ['es','en','pt','fr','ja']) {
    test('Wiki '+lang+' · enlaces, horarios de las 12 variantes y 4 hitos, aviso del Pueblo',()=>{
        const t=vm.runInNewContext(read('wiki/'+lang+'.js')+';window.codexText',{window:{}})
        assert.equal(t.entries.length,keys.length)
        assert.equal(new Set(t.entries.map(e=>e[0])).size,keys.length)
        for(const e of t.entries)assert.ok(e.every(Boolean))
        assert.match(t.power,/\{hp\}.*\{dmg\}/)
        assert.match(t.town,/AFK/)
        const links=[]
        const make=(tag,cls,txt)=>({
            tag,cls,textContent:txt,children:[],setAttribute(k,v){this[k]=v},
            append(...items){this.children.push(...items); this.lastChild=items.at(-1)},
            createTHead(){return make('thead')},createTBody(){return make('tbody')},
            insertRow(){const row=make('tr');this.append(row);return row},
            insertCell(){const cell=make('td');this.append(cell);return cell},
            set href(ref){links.push([ref,txt])}
        })
        const arrivals=make('table'), milestones=make('ul')
        vm.runInNewContext(section(wiki,'function arrivals(t)','function start()')+';arrivals(t)', {
            t,make,creatures,keys,time,rankCount:12,$:id=>id==='arrivals'?arrivals:milestones
        })
        assert.deepEqual(links.slice(0,12),Array.from(creatures.slice(0,12),(m,i)=>['#'+m.key,time(i)]))
        assert.deepEqual(links.slice(12).map(e=>e[0]),['#copy','#echo','#king'])
        assert.deepEqual(milestones.children.map(li=>li.children[0].textContent),['03:00','09:00','14:00','15:00'])
    })
}

for(const style of ['cover','retro']){
    test('Wiki '+style+' · brasas animadas a ras del piso únicamente en las cuatro élites',()=>{
        const draw = vm.runInNewContext([
            read('creature-art.js'), section(motion,'const bossStart=', 'function active(el)'), 'draw'
        ].join('\n;\n'), {creatures,document:{body:{dataset:{style}}},asset:key=>key})
        const frames=[]
        const ctx={drawImage(...args){frames.push(args)},clearRect(){},beginPath(){},ellipse(){},fill(){}}
        for(const [i,m] of creatures.entries()){
            const sample=now=>{
                frames.length=0
                draw({i,canvas:{},ctx,hit:-Infinity},now)
                const ashes=frames.filter(a=>a[0].includes('elite-ashes'))
                assert.equal(ashes.length,m.rank===2?1:0,m.key)
                assert.ok(frames.at(-1)[0].includes(m.kind))
                for(const [,,,,,x,y,w,h] of frames)assert.ok(x>=0&&x+w<=200&&y>=0&&y+h<=146,m.key)
                return ashes[0]
            }
            const a=sample(0), b=sample(350)
            if(m.rank===2){
                assert.notDeepEqual(a.slice(1,3),b.slice(1,3))
                assert.deepEqual(a.slice(5),b.slice(5))
            }
        }
    })
}

test('Wiki · las fichas de élite distinguen la misma especie de la rata de referencia',()=>{
    const reference = [[4,3],[4.8,3.45],[6.4,4.2],[7.6,5.25]]
    for (const lang of ['es','en','pt','fr','ja']) {
        const t=vm.runInNewContext(read('wiki/'+lang+'.js')+';window.codexText',{window:{}})
        const lines=vm.runInNewContext(balance+section(wiki,'function formatPower(', 'function start()')+';statLines',{
            lang, make:(tag,cls,text)=>({tag,cls,text})
        })
        for (const m of creatures.slice(0,12)) {
            const rows=lines(t,m)
            if(m.rank!==2) {
                assert.equal(rows[1].text,t.base)
                assert.equal(rows.length,2)
                continue
            }
            assert.equal(rows[0].text,t.power.replace('{hp}',4).replace('{dmg}',3))
            assert.ok(t.eliteBase && rows[1].text===t.eliteBase)
            assert.equal(rows.length,m.species?3:2)
            if(m.species) {
                const [hp,dmg]=reference[m.species].map(n=>n.toLocaleString(lang))
                assert.ok(rows[2].text.includes(t.power.replace('{hp}',hp).replace('{dmg}',dmg)))
            }
        }
    }
})
