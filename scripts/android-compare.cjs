'use strict'
// Uso: node scripts/android-compare.cjs /ruta/a/la/base /ruta/al/candidato [--bench]
// Cada ruta contiene public/{terrain.js,titan-horde.js,combat.js}. Sólo para árboles locales de confianza.
// Se ejecutan los algoritmos del juego sin DOM, audio, dibujo ni red. No representa FPS de dispositivo.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const roots = process.argv.slice(2).filter(arg => arg !== '--bench')
assert.equal(roots.length, 2, 'Faltan las dos raíces de proyecto, primero la original y luego la actualizada')
const [A, B] = roots.map(root => {
    const file = f => path.resolve(root, 'public', f + '.js')
    return { T: require(file('terrain')), Combat: require(file('combat')), js: fs.readFileSync(file('titan-horde'), 'utf8') }
})
function random(seed) {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}
const sizes = [0.045, 0.05, 0.055, 0.06, 0.065, 0.0675, 0.075, 0.07500000000000001, 0.09, 0.13, 0.25]

function checkTerrain() {
    const rnd = random(951357)
    let points = 0, slides = 0, nav = 0
    for (const [name, m] of Object.entries(A.T.MAPS)) {
        const { w, h, grid } = m
        const cols = grid[0].length, rows = grid.length
        A.T.setMap(name)
        B.T.setMap(name)
        for (const bounds of [null, { x0: w * .125, x1: w * .825, y0: h * .175, y1: h * .925 }]) {
            A.T.setBounds(name, bounds)
            B.T.setBounds(name, bounds)
            // Puntos interiores, bordes del mapa, vueltas completas, límites de celdas ± redondeo.
            for (let i = 0; i < 7500; i++) {
                const s = sizes[i % sizes.length]
                const at = (span,n) => i % 4 === 0 ? (rnd() * 3 - 1) * span :
                    i % 4 === 1 ? rnd() * span :
                    Math.floor(rnd() * (n + 1)) * span / n + (i % 4 === 2 ? 0 : (rnd() - .5) * 1e-15)
                const x = at(w, cols), y = at(h, rows)
                assert.equal(B.T.isWalkable(x, y), A.T.isWalkable(x, y))
                assert.equal(B.T.canStand(x - s / 2, y - s * .92, s), A.T.canStand(x - s / 2, y - s * .92, s))
                points++
                const nx = x + .015 * (rnd() - .5), ny = y + .015 * (rnd() - .5)
                const a = A.T.slide(x, y, nx, ny, s), b = B.T.slide(x, y, nx, ny, s)
                assert.equal(a.x, b.x)
                assert.equal(a.y, b.y)
                slides++
            }
            if (!bounds && m.wrap) {
                for (const s of [.05,.06,.07,.08,.09,.10]) {
                    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
                        const x = (c+.5)*(w/cols)-s/2, y = (r+.5)*(h/rows)-s*.92
                        assert.equal(B.T.canStand(x,y,s), A.T.canStand(x,y,s))
                        nav++
                    }
                }
            }
        }
        A.T.setBounds(name, null)
        B.T.setBounds(name, null)
    }
    return {maps: Object.keys(A.T.MAPS).length, points, slides, nav}
}

function compile({ T, Combat, js }) {
    const span = (start,stop) => {
        const a = js.indexOf(start), b = js.indexOf(stop,a+start.length)
        assert(a >= 0 && b > a, 'No se encontró ' + start + ' o ' + stop)
        return js.slice(a,b)
    }
    const line = name => span('const ' + name + ' = ', '\n')
    // Extraer las funciones de la aplicación sin ejecutar la inicialización del navegador.
    const sources = [
        ...['clamp','clampX','clampY','touchDist','gearLv','POWER','powerScale','excChance'].map(line),
        span('const SKY = {', 'const GEAR_MAX'), span('const EXC = {','const EXC_SET ='),
        span('const centerOf = ', 'function lightningDash'),
        span('const nearCopy = ', 'function hordeNoise'),
        span('function crowdGrid(', 'function waveRules('),
        'class Foe { ' + span('    think(now, dt, crowd) {','    draw(_color, view) {') + '}',
        'return { skyRules, bladeRules, crowdGrid, Foe, navWarm, wrapWorld, navCache, SKY, BLADES }'
    ]
    // Sin bonos externos, con registro de los golpes que saldrían de este subsistema.
    const build = new Function('Terrain','Combat','state','Math','sound','landHit','invDmgK','curseK', '"use strict";\n' + sources.join('\n'))
    return (seed, state, count = null) => {
        const rnd = random(seed)
        let draws = 0
        const math = Object.create(Math)
        math.random = () => { draws++; return rnd() }
        if (count) math.hypot = (a,b) => { count.hypot++; return Math.hypot(a,b) }
        const events = []
        const landHit = (e, ...args) => { if (events.length < 8192) events.push([e.id, ...args]) }
        const world = build(T, Combat, state, math, null, landHit, () => 1, () => 1)
        return { ...world, state, events, draws: () => draws }
    }
}
A.create = compile(A)
B.create = compile(B)

function scene(seed, n, lv, radius = .39, special = true) {
    const rnd = random(seed)
    const player = {id:'p', gear:{sky:lv,blades:lv},level:36,x:0,y:0,size:.05,skyAt:1,element:'FIRE'}
    const enemies = Array.from({length:n}, (_,i) => {
        const r = radius * Math.sqrt(rnd()), angle = rnd()*Math.PI*2
        const size = (i%47===0 && special) ? .14 : i%6===0 ? sizes[i%5] : .05
        return {id:'e'+i, foe:true, x:Math.cos(angle)*r + .025 - size/2, y:Math.sin(angle)*r + .025 - size/2, size,
            boss:size > .1, dead:special && i%31===4, shieldUntil:special && i%23===6 ? 1350 : 0,
            hp:special && i%19===1 ? 1 : 1e9, seed:rnd()*10, speed:.11, hops:i%11===3, flies:i%6===5,
            dodgeUntil:0, element:'NATURE'}
    })
    return {player, enemies, strikes:[], projectiles:[], food:[], loot:[]}
}
function checkPowers() {
    let cases = 0, events = 0, draws = 0, strikes = 0
    for (let seed = 1; seed <= 288; seed++) {
        const n = [0,1,5,24,60,87,110,160][seed%8], lv = seed % 11
        const state = scene(seed,n,lv,(.01 + (seed%9)*.1))
        // Empates, grupos idénticos y casos sobre las fronteras de radio y de alcance.
        if (seed % 3 === 1) {
            const edges = [0,0,.075,.075+1e-16,.075-1e-16,.42,.42-1e-16,.075*1.3,.075*1.3-1e-16]
            for (let i = 0; i < Math.min(edges.length,n); i++)
                Object.assign(state.enemies[i], {size:.05,x:edges[i],y:0})
        }
        const a = A.create(seed, structuredClone(state)), b = B.create(seed, structuredClone(state))
        for (const now of [1000,1159,1160,1250,1340,1430,1520,1610,2050,2500,7100]) {
            for (const eng of [a,b]) {
                eng.skyRules(eng.state.player, now)
                eng.bladeRules(eng.state.player, now)
            }
            assert.deepEqual(a.state.strikes,b.state.strikes)
            assert.deepEqual(a.events,b.events)
            assert.equal(a.draws(),b.draws())
            if (now === 1000 || now === 7100) strikes += a.state.strikes.length
        }
        assert.deepEqual(a.state,b.state)
        cases++
        events += a.events.length
        draws += a.draws()
    }
    return {cases, events, draws, strikes}
}
// Casos en ambos lados del borde de contacto. Se dejan los mismos cálculos en
// punto flotante de la aplicación, incluidas las coordenadas negativas.
function checkTouchEdges() {
    let cases = 0, hits = 0, misses = 0
    for (let lv = 1; lv <= 10; lv++) {
        for (const size of sizes) {
            for (const delta of [-Number.EPSILON, 0, Number.EPSILON]) {
                for (const kind of ['blade','sky']) {
                    const s = scene(505,1,lv,.1,false)
                    s.player.x = s.player.y = -.025
                    const now = 1784
                    const a = A.create(537, s)
                    const ang = (now / 1000) * a.BLADES.spin
                    const x = kind === 'blade' ? Math.cos(ang) * a.BLADES.radius(lv) : .1
                    const y = kind === 'blade' ? Math.sin(ang) * a.BLADES.radius(lv) : .3
                    const reach = kind === 'blade' ? size * .5 + a.BLADES.touch : a.SKY.radius + size * .3
                    Object.assign(s.enemies[0], { size, x:x + reach + delta - size/2, y:y - size/2 })
                    if (kind === 'sky') s.strikes.push({at:now,x,y,power:1,seed:173,hit:false})
                    s.player.skyAt = now + 1
                    const b = B.create(537, structuredClone(s))
                    for (const w of [a,b]) {
                        if (kind === 'blade') w.bladeRules(w.state.player,now)
                        else w.skyRules(w.state.player,now)
                    }
                    assert.deepEqual(a.state,b.state)
                    assert.deepEqual(a.events,b.events)
                    assert.equal(a.draws(),b.draws())
                    if (a.events.length) hits++
                    else misses++
                    cases++
                }
            }
        }
    }
    assert(hits && misses)
    return {cases,hits,misses}
}
function horde(variant, seed, map, n, sustained = false) {
    variant.T.setMap(map)
    const state = scene(seed,n,10,.65,true)
    const e = variant.create(seed, state)
    for (const enemy of state.enemies) {
        Object.setPrototypeOf(enemy,e.Foe.prototype)
        if (sustained) {enemy.dead = false; enemy.hp = 1e9}
    }
    for (let i=0; i<6; i++) e.navWarm()
    return function frame(i) {
        const dt = [1/60,1/30,1/50,1/60,1/60,.05][i%6]
        const now = 1000+i*25
        const p = state.player
        p.x += .1 * Math.cos(i/33) * dt
        p.y -= .1 * Math.sin(i/39) * dt
        e.wrapWorld()
        const crowd = state.enemies.filter(f => f.foe && !f.dead)
        crowd.grid = e.crowdGrid(crowd)
        for (const enemy of crowd) enemy.think(now,dt,crowd)
        e.skyRules(p, now)
        e.bladeRules(p, now)
        return e
    }
}
function checkHorde(sustained = false) {
    let frames = 0, events = 0, draws = 0
    for (const map of ['MEADOW','DARK']) {
        for (const n of [12,23,24,87,110]) {
            const seed = n*2001
            const a = horde(A,seed,map,n,sustained), b = horde(B,seed,map,n,sustained)
            for (let i=0; i<90; i++) {
                const u = a(i), v = b(i)
                // Las instancias de las dos compilaciones tienen prototipos de clase distintos.
                for (let j=0;j<n;j++) assert.deepEqual({...u.state.enemies[j]}, {...v.state.enemies[j]})
                assert.deepEqual(u.state.strikes,v.state.strikes)
                assert.deepEqual(u.events,v.events)
                assert.equal(u.draws(),v.draws())
                frames++
                if (i===89) { events+=u.events.length; draws+=u.draws() }
            }
        }
    }
    return {frames, events, draws}
}

function workCounts(n) {
    return [A,B].map(v => {
        const count = {hypot:0}
        const state = scene(399,n,10,.39,false)
        const w = v.create(119,state,count)
        w.skyRules(state.player,1000)
        const sky = count.hypot
        count.hypot = 0
        w.bladeRules(state.player,1000)
        return {sky, blades:count.hypot}
    })
}
const report = {node:process.version, terrain:checkTerrain(), powers:checkPowers(), edges:checkTouchEdges(),
    horde:checkHorde(), hordeSustained:checkHorde(true), hypotAt110:workCounts(110)}
console.log(JSON.stringify(report))

function measure(name, make, loops, samples = 11) {
    const times = [[],[]]
    for (let run = -3; run < samples; run++) {
        for (let turn=0; turn<2; turn++) {
            const id = (run+turn+4)%2
            const work = make([A,B][id], run)
            const start = performance.now()
            for (let i=0;i<loops;i++) work(i)
            const ms = (performance.now() - start) / loops
            if (run >= 0) times[id].push(ms)
        }
    }
    const med = times.map(t => t.sort((a,b)=>a-b)[Math.floor(samples/2)])
    console.log(JSON.stringify({name, samples, loops, medianMs:med.map(n=>+n.toFixed(5)), reductionPct:+((1-med[1]/med[0])*100).toFixed(1)}))
}
function bench() {
    for (const map of ['MEADOW','DARK']) {
        measure('navPass x1 '+map, (v,run) => {
            v.T.setMap(map)
            const m = v.T.MAPS[map], size = [.05,.06,.07][(run+3)%3]
            const rows = m.grid.length, cols = m.grid[0].length, cw = m.w/cols, ch = m.h/rows
            const pass = new Uint8Array(rows*cols)
            return () => {
                for (let r=0;r<rows;r++) for (let c=0;c<cols;c++)
                    pass[r*cols+c] = Number(v.T.canStand((c+.5)*cw-size/2,(r+.5)*ch-size*.92,size))
            }
        }, 2)
    }
    for (const n of [24,60,110]) {
        measure('skyRules lv10 x'+n, (v,run) => {
            const state = scene(400+run,n,10,.39,false)
            const e = v.create(1,state)
            return () => {state.player.skyAt=1; state.strikes.length=0; e.skyRules(state.player,1000)}
        }, Math.ceil(550/n))
    }
    measure('bladeRules lv10 x110', (v,run) => {
        const state = scene(400+run,110,10,.39,false)
        const e = v.create(1,state)
        return i => {e.bladeRules(state.player,1000+i*16)}
    }, 650)
    for (const map of ['MEADOW','DARK']) {
        measure('horde + navigation + powers x110 alive '+map,(v,run) => horde(v,110000+run,map,110,true), 65, 7)
    }
}
if (process.argv.includes('--bench')) bench()
