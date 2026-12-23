'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const src = fs.readFileSync('public/titan-horde.js', 'utf8')
const part = (from,to) => src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)))
const code = new vm.Script([
    part('const newGameState =', '// ================= UTILIDADES'),
    part('const demoLink =', '// ================= ENTIDADES'),
    part('function clearInput() {', '// ?perf=1'),
    '({ goToMenu, get:()=>state })'
].join('\n'))

// Si el menú toca una API de navegación o de pantalla, la prueba falla.
for (const full of ['fullscreenElement','webkitFullscreenElement','window']) {
    for (const route of ['toolbar','paused','defeat']) {
        test('Lobby en el mismo documento · ' + full + ' · ' + route, () => {
            const fail = () => assert.fail('Se intentó recargar, navegar o cambiar de pantalla')
            function element(...classes) {
                const set = new Set(classes)
                const toggle = (k,b) => b ? set.add(k) : set.delete(k)
                return {classList:{toggle,contains:k=>set.has(k),remove:(...keys)=>keys.forEach(k=>set.delete(k))}}
            }
            const root = element('in-game'), body = element('is-demo','duel-open','in-game','is-touch')
            let inset = 55
            body.style = {removeProperty(k){if(k==='--duel-inset')inset=0}}
            root.requestFullscreen = root.webkitRequestFullscreen = fail
            const document = {documentElement:root,body,exitFullscreen:fail,webkitExitFullscreen:fail}
            if (full !== 'window') document[full] = root
            const screens = {mode:element(),map:element('is-active')}
            const events = [], updates = [], marker = {}
            const dom = {options:{hidden:route!=='paused'},matchEnd:{hidden:route!=='defeat'},sprites:{replaceChildren(){events.push('clear')}}}
            const location = Object.freeze({search:'?demo=1&app=android',href:'https://titanhorde.com/?demo=1&app=android#duel',reload:fail,replace:fail,assign:fail})
            const ctx = {
                dom,screens,document,location,URL,URLSearchParams,
                history:{state:marker,replaceState(data,title,url){updates.push([data,url])}},
                window:{scrollTo(){}},menuBackground:{refresh(){}},menuSizes:{lock(){}},
                touchStick:{release(){events.push('release')}},
                cancelAnimationFrame:n=>events.push(n),
                heroKnight:{repaint(){events.push('master')}},
                $:id=>({focus:()=>events.push(id)}),
                sound:{music:{play:n=>events.push(n),hold:(n,on)=>events.push(n+on)}}
            }
            const api = code.runInNewContext(ctx)
            const prev = api.get()
            Object.assign(prev,{rafId:87,player:{},berserker:{phase:3},demo:{},over:route==='defeat',options:route==='paused',pendingCanvasResize:true})
            prev.pressed.add('right')
            api.goToMenu()
            api.goToMenu()
            assert.equal(prev.pressed.size,0)
            assert.deepEqual(updates,[[marker,'https://titanhorde.com/?app=android#duel']])
            assert.equal(document.fullscreenElement,full==='fullscreenElement'?root:undefined)
            assert.equal(document.webkitFullscreenElement,full==='webkitFullscreenElement'?root:undefined)
            assert.deepEqual(events,[87,'release','clear','menu','optionsfalse','master','lobby-bossfight'])
            assert.ok(screens.mode.classList.contains('is-active'))
            assert.ok(!screens.map.classList.contains('is-active'))
            assert.ok(!root.classList.contains('in-game') && !body.classList.contains('duel-open'))
            assert.ok(body.classList.contains('is-touch'))
            assert.equal(inset,0)
            assert.ok(dom.matchEnd.hidden && dom.options.hidden)
            const next = api.get()
            assert.ok(!next.options && !next.rafId && !next.berserker && !next.player && !next.over && !next.pendingCanvasResize)
        })
    }
}
