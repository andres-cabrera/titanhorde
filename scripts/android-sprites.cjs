'use strict'
// node scripts/android-sprites.cjs /ruta/base/public/titan-horde.js public/titan-horde.js public
// Compara el dibujo de la horda con cámara fija entre versiones, incluidas hojas pendientes.
// Solo para archivos de confianza. Ejecuta las funciones del juego en Chromium sin conexión.
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const [before, after = 'public/titan-horde.js', dir = 'public'] = process.argv.slice(2)
if (!before) throw new Error('Indicar la ruta al titan-horde.js original')

function extract(file) {
    const code = fs.readFileSync(file, 'utf8')
    function chunk(first, last) {
        const p = code.indexOf(first), q = code.indexOf(last, p + 1)
        if (p < 0 || q < 0) throw new Error('Falta ' + first + ' o ' + last)
        return code.slice(p, q)
    }
    const line = s => chunk(s, '\n'), literal = s => chunk(s, '\n}') + '\n}'
    return [
        line('const SIZE = '), line('const SPEED = '), line('const CAMERA_ZOOM = '), literal('const FOE = {'),
        line('const hasArenaBonus = '), line('const touchDist = '), literal('const AURA_COLORS = {'), line('const clamp = ('),
        chunk('const footShadows = ', '// ================= 2. PARTIDA'),
        chunk('const RAT = {', '// ================= JEFE DEL MAPA'),
        chunk('let foeBase = ', '// Controles'),
        'return {Foe, drawFoes, monsterSheets, ratSheets}'
    ].join('\n')
}

async function compare([sources, spriteCode, imgs]) {
    const decoded = {}
    await Promise.all(Object.entries(imgs).map(async ([key, url]) => {
        const image = new Image()
        image.src = url
        await image.decode()
        decoded[key] = image
    }))
    const elements = ['PLAIN', 'FIRE', 'LIGHTNING', 'WATER', 'SHADOW', 'NATURE']
    const kinds = ['rat', 'bat', 'rat', 'slime', 'rat', 'mimic', 'rat']
    const out = {
        sheets: Object.keys(decoded).length, checks: 0, pixels: 0, differing: 0, failures: [],
        byArt: {}, draws: {}, transforms: {}, fallback: 0
    }
    function create(source) {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', {willReadFrequently: true})
        const state = { enemies: [], player: {x: .495, y: .31, size: .05}, demo: {} }
        const art = Function(spriteCode + '\nreturn CreatureArt')()
        const kernel = Function('ctx', 'state', 'dom', 'CreatureArt', source)(ctx, state, {canvas}, art)
        let transforms = 0, draws = 0
        const change = ctx.setTransform.bind(ctx), draw = ctx.drawImage.bind(ctx)
        ctx.setTransform = (...args) => { transforms++; change(...args) }
        ctx.drawImage = (...args) => { draws++; draw(...args) }
        function setup(w, h, n, style, missing) {
            canvas.width = w
            canvas.height = h
            state.demo.art = style
            function sheet(key) {
                const pending = missing === 'all' || (missing === 'partial' && /bat|mimic|water/.test(key))
                if (!decoded[key]) throw new Error('Falta una hoja de animación ' + key)
                return pending ? new Image() : decoded[key]
            }
            for (const kind of Object.keys(art.kinds)) {
                art.kinds[kind].img = sheet('bestiario/' + kind)
                if (kind !== 'rat') kernel.monsterSheets[kind] = sheet('foes/' + kind)
            }
            for (const el of elements) kernel.ratSheets[el] = sheet('foes/rat-' + el.toLowerCase())
            state.enemies = Array.from({length: n}, (_, i) => {
                const kind = kinds[i % kinds.length]
                const size = .05 * ({bat: .9, slime: 1.1, mimic: 1.3, rat: i % 11 === 0 ? 1.3 : 1}[kind])
                const element = kind === 'rat' ? elements[i % 6] : 'PLAIN'
                return Object.assign(Object.create(kernel.Foe.prototype), {
                    id: i, foe: true, x: i === 1 ? .5 : .52 + (i * .618034 % 1 - .5) * 1.1,
                    y: i === 1 ? .32 : .335 + (i * .37442 % 1 - .5) * .64,
                    size, kind, element, elite: i % 13 === 0, big: i % 11 === 0, dead: i % 5 === 0,
                    diedAt: 5400 + i % 13 * 12, hitAt: i % 7 === 0 ? 5910 : 1000,
                    seed: i * .213 % 1, hp: i % 3 ? 100 : 55, maxHp: 100, faceLeft: i % 3 === 2
                })
            })
            // Dos testigos independientes comprueban la transformación y el orden de capas.
            state.enemies.splice(Math.floor(n / 2), 0, {draw() { ctx.fillStyle = '#482788'; ctx.fillRect(200, 150, 65, 5) }})
            state.enemies.push({invader: true, draw() { ctx.fillStyle = '#901cba'; ctx.fillRect(189, 157, 53, 4) }})
        }
        function render(view) {
            ctx.fillStyle = '#162519'
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            kernel.drawFoes(view)
            if (!ctx.getTransform().isIdentity || ctx.globalAlpha !== 1) throw new Error('Cambió el estado del canvas')
            return new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer)
        }
        return {setup, render, counts: () => ({transforms, draws})}
    }
    const [a, b] = sources.map(create)
    const sizes = [[348,615,850], [742,311,850], [473,231,586], [554,318,1111]]
    for (const style of ['retro', 'cover']) for (const n of [8,24,96,170]) {
        for (const [w,h,world] of sizes) for (const missing of [false, 'all', 'partial']) {
            if (missing && n !== 24) continue
            for (const k of [a,b]) k.setup(w, h, n, style, missing)
            const start = [a.counts(), b.counts()]
            // La cámara se aleja del grupo y vuelve para detectar posiciones o barras obsoletas.
            for (const [i,offset] of [0,.12,-.1,1,0,.01].entries()) {
                const v = {
                    frame: i+1, world, camX: (.52 + offset) * world - w * .5 + i * .115,
                    camY: (.335 + offset * .332) * world - h * .5 - i * .552, time: 5940 + 33 * i
                }
                const x = a.render(v), y = b.render(v)
                let diff = 0
                const delta = []
                for (let j = 0; j < x.length; j++) if (x[j] !== y[j]) {
                    diff++
                    if (delta.length < 5) delta.push([j % w, Math.floor(j/w), x[j].toString(16), y[j].toString(16)])
                }
                out.checks++
                out.pixels += x.length
                out.differing += diff
                out.byArt[style] = (out.byArt[style] || 0) + 1
                if (missing) out.fallback++
                if (diff && out.failures.length < 3) out.failures.push({style,n,w,h,v,diff,delta,missing})
            }
            for (const key of ['draws', 'transforms']) {
                const pair = out[key][style] || [0,0]
                for (const [j,k] of [a,b].entries()) pair[j] += k.counts()[key] - start[j][key]
                out[key][style] = pair
            }
        }
    }
    return out
}

async function test() {
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH, args: ['--disable-gpu', '--disable-background-networking']
    })
    try {
        const page = await browser.newPage({isMobile: true, hasTouch: true, deviceScaleFactor: 2, offline: true})
        const art = fs.readFileSync(path.join(dir, 'creature-art.js'), 'utf8').split('const DemoPicker =')[0]
        const images = {}
        for (const folder of ['foes','bestiario']) {
            const assets = path.join(dir, 'assets', folder)
            for (const png of fs.readdirSync(assets).filter(x => /^(rat(-[a-z]+)?|bat|slime|mimic)\.png$/.test(x))) {
                images[folder + '/' + png.slice(0,-4)] = 'data:image/png;base64,' + fs.readFileSync(path.join(assets,png)).toString('base64')
            }
        }
        const data = await page.evaluate(compare, [[extract(before), extract(after)], art, images])
        console.log(JSON.stringify({chromium: browser.version(), ...data}, null, 2))
        if (data.differing || !data.checks || Object.values(data.draws).some(([a,b]) => !a || a !== b)) process.exitCode = 1
    } finally { await browser.close() }
}
test().catch(err => { console.error(err); process.exitCode = 1 })
