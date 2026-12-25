// Pueblo · escenario, caminos y personajes del fondo del menú.
;(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory()
    else root.VillageArt = factory()
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict'

    // La lógica del Pueblo conserva las coordenadas del fondo original.
    // La ilustración se hornea al doble de resolución con tools/village16.cjs.
    const W = 520
    const H = 360
    const PLAZA = {x:260,y:180,r:62}
    const PORTAL = {x:260,y:91}
    const ROAD_H = {y0:168,y1:196}
    const ROAD_V = {x0:242,x1:278}
    const HOUSES = [
        {x:36,y:71,w:62,h:64,roof:'slate'},
        {x:115,y:43,w:78,h:75,roof:'red',chimney:true},
        {x:334,y:51,w:69,h:67,roof:'green',chimney:true},
        {x:425,y:78,w:62,h:65,roof:'red'},
        {x:19,y:246,w:70,h:73,roof:'brown',chimney:true},
        {x:111,y:223,w:53,h:60,roof:'green'},
        {x:344,y:235,w:73,h:72,roof:'red',chimney:true},
        {x:438,y:230,w:60,h:65,roof:'slate'},
    ]
    const TREES = [[20,97,15],[71,46,20],[99,55,14],[188,27,19],[210,58,13],[210,84,11],
        [311,39,17],[319,73,12],[411,45,16],[491,48,23],[504,90,13],
        [21,232,16],[96,283,13],[69,328,17],[150,320,20],[181,323,16],[205,301,14],
        [316,303,19],[344,323,18],[431,320,17],[502,305,18],[490,331,18],[501,222,12]]
    const LANTERNS = [[44,160],[111,161],[366,159],[483,161],[103,214],[421,215],
        [229,99],[291,99],[232,142],[288,142],[234,228],[287,228],[237,317],[283,317]]
    const STALLS = [[315,130,42,28],[170,212,46,26]]
    const SOLIDS = [
        ...HOUSES.map(h=>[h.x-1,h.y-1,h.w+2,h.h+2]),
        ...STALLS,
        [221,24,78,58],[221,82,18,8],[281,82,18,8],
        [184,132,30,31], // pozo con tejado
        [115,128,54,24], // huerta
        [297,246,28,23], // carreta
        [70,209,22,15],  // toneles
        [380,134,18,20],
        [216,256,14,10], [289,271,13,10], // setos
        ...LANTERNS.map(([x,y])=>[x-2,y-4,4,6])
    ]
    function canWalk(x,y,r=3) {
        if(!Number.isFinite(x+y+r)||r<0) return false
        if(x-r<8||x+r>512||y-r<44||y+r>352) return false
        if((x-r<24||x+r>496) && (y-r<164||y+r>201)) return false
        if(y+r>333 && (x-r<237||x+r>283)) return false
        for(const [a,b,w,h] of SOLIDS) {
            if(x+r>a&&x-r<a+w&&y+r>b&&y-r<b+h)return false
        }
        for(const [a,b,size] of TREES) {
            if((x-a)**2+(y-b)**2<(size+r)**2)return false
        }
        return true
    }
    // Trayectos de ida y vuelta, sin atravesar los objetos del mapa.
    const routes = {
        merchant:[[215,246],[225,246],[225,182],[318,182],[318,170]],
        apprentice:[[244,125],[244,134],[244,161],[276,161],[276,134],[276,125]],
        villager:[[43,184],[138,184],[172,184],[172,162],[151,162],[151,184]],
        smith:[[384,213],[384,191],[462,191],[462,156],[416,156],[416,191]],
        courier:[[260,330],[260,210],[300,210],[300,184],[430,184]],
    }
    const FOLKS = [
        { x: 232, y: 176, body: [70, 110, 170], hair: [60, 36, 22] },
        { x: 290, y: 206, body: [170, 70, 80], hair: [210, 170, 90] },
        { x: 243, y: 222, body: [90, 140, 80], hair: [30, 24, 20] },
        { x: 380, y: 200, body: [150, 110, 60], hair: [120, 70, 40] },
        { x: 150, y: 172, body: [120, 80, 150], hair: [80, 50, 30], flag: 'cl' },
        // Andres: algunos vecinos con banderas, donde pasa la cámara (plaza, pozo, puestos); Uruguay la más vista
        { x: 293, y: 168, body: [60, 120, 120], hair: [40, 28, 20], flag: 'mx' },
        { x: 190, y: 241, body: [200, 160, 70], hair: [90, 56, 30], flag: 'uy' },
        { x: 322, y: 186, body: [90, 90, 150], hair: [150, 100, 50], flag: 'co' },
        { x: 262, y: 240, body: [200, 90, 60], hair: [50, 34, 24], flag: 'uy' },
    ]
    FOLKS[0].flag = 'uy'; FOLKS[1].flag = 'ar'; FOLKS[2].flag = 'br'; FOLKS[3].flag = 'py'
    // banderas de 12x8, las mismas que dibuja la tarjeta del ranking (pixel art propio): una letra por color
    const FLAG_C = { w: [244, 244, 244], b: [43, 95, 189], s: [116, 172, 223], y: [247, 197, 20], r: [213, 43, 30], g: [31, 154, 74], k: [122, 74, 30], n: [11, 58, 140] }
    const FLAGS = {
        uy: ['wwwwwwwwwwww', 'wyywbbbbbbbb', 'wyywwwwwwwww', 'wwwwbbbbbbbb', 'wwwwwwwwwwww', 'bbbbbbbbbbbb', 'wwwwwwwwwwww', 'bbbbbbbbbbbb'],
        ar: ['ssssssssssss', 'ssssssssssss', 'ssssssssssss', 'wwwwwyywwwww', 'wwwwwyywwwww', 'ssssssssssss', 'ssssssssssss', 'ssssssssssss'],
        br: ['gggggggggggg', 'gggggyyggggg', 'gggyyyyyyggg', 'gyyyynnyyyyg', 'gyyyynnyyyyg', 'gggyyyyyyggg', 'gggggyyggggg', 'gggggggggggg'],
        cl: ['nnnnwwwwwwww', 'nwwnwwwwwwww', 'nwwnwwwwwwww', 'nnnnwwwwwwww', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr'],
        mx: ['ggggwwwwrrrr', 'ggggwwwwrrrr', 'ggggwwwwrrrr', 'ggggwkkwrrrr', 'ggggwkkwrrrr', 'ggggwwwwrrrr', 'ggggwwwwrrrr', 'ggggwwwwrrrr'],
        co: ['yyyyyyyyyyyy', 'yyyyyyyyyyyy', 'yyyyyyyyyyyy', 'yyyyyyyyyyyy', 'nnnnnnnnnnnn', 'nnnnnnnnnnnn', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr'],
        py: ['rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'wwwwwyywwwww', 'wwwwwyywwwww', 'nnnnnnnnnnnn', 'nnnnnnnnnnnn', 'nnnnnnnnnnnn'],
    }

    // Andres (v0.27): lo que grita cada hincha, en el idioma de su país. Aliento amistoso, sin meterse con nadie.
    const CHANTS = {
        uy: ['¡Vamo arriba la celeste!', '¡Soy celeste!', '¡Uruguay nomá!'],
        ar: ['¡Vamos, Argentina!', '¡Dale, campeón!'],
        br: ['Vai, Brasil!', 'Pra frente, Brasil!'],
        cl: ['¡Chi chi chi, le le le!', '¡Vamos, Chile!'],
        mx: ['¡Viva México!', '¡Sí se puede!'],
        co: ['¡Vamos, Colombia!', '¡Arriba mi Selección!'],
        py: ['¡Vamos, Paraguay!', '¡Arriba la Albirroja!'],
    }

    let ground = null, loading = null
    const scene = () => ground
    function prepare() {
        if (loading) return loading
        if (ground) return Promise.resolve(ground)
        if (typeof document === 'undefined' || !document.createElement) return Promise.resolve(null)
        const image = document.createElement('img')
        image.decoding = 'async'
        loading = new Promise(resolve => {
            image.onload = () => {
                if (image.naturalWidth===W*2 && image.naturalHeight===H*2) ground = image
                resolve(ground)
            }
            image.onerror = () => resolve(null)
            image.src = './assets/village/pueblo16.webp?v=40819'
        }).finally(() => { loading = null })
        return loading
    }
    const smoking = HOUSES.filter(h=>h.chimney)
    const half = x=>Math.round(x*2)/2
    const bulbs = ['#ff7972','#fff183','#91bdff','#80f2b8']
    function festive(c,t) {
        const x=310,y=219
        c.fillStyle='#563426'
        c.fillRect(x-2,y-2,4,6)
        for(let j=0;j<20;j++){
            const w=(j%7)+1+Math.floor(j/4)
            c.fillStyle='#205b3e'
            c.fillRect(x-w,y-20+j,w*2,1)
            c.fillStyle='#398947'
            c.fillRect(x-w,y-20+j,w+1,1)
        }
        for(let i=0;i<10;i++){
            const u=x+Math.round(Math.sin(i*4.1)*(1+i*.65))
            c.fillStyle=bulbs[i%4]
            c.fillRect(u,y-16+Math.round(i*1.6),2,2)
        }
        c.fillStyle='#fff4b1'
        c.fillRect(x-2,y-21,5,1)
        c.fillRect(x,y-23,1,5)
        for(const h of HOUSES){
            for(let i=0;i<7;i++){
                c.globalAlpha=.78+.21*Math.sin(t*6+i)
                c.fillStyle=bulbs[i%4]
                c.fillRect(h.x+4+Math.round((h.w-8)*i/6),h.y+Math.floor(h.h/2),2,2)
            }
        }
    }
    // Animación liviana que se comparte con la cámara jugable. El humo se
    // disipa al ascender y cada farol parpadea a un ritmo ligeramente distinto.
    function ambient(c,seconds=0,opts={}) {
        const t=seconds
        c.save()
        c.fillStyle='#fff3dc'
        for (const h of smoking) for(let j=0;j<4;j++){
            const life=(t*.26+.25*j+.001*h.x)%1
            const x=half(h.x+h.w-16+life*6+Math.sin(t*1.3+3*j+h.x)*1.8)
            const y=half(h.y-2-17*life)
            c.globalAlpha=.46*(1-life)
            c.fillRect(x-2,y,4,2)
            c.fillRect(x-1,y-1,2,1)
        }
        c.fillStyle='#fff5b9'
        for(const [x,y] of LANTERNS){
            c.globalAlpha=.5+.39*Math.sin(t*5.3+x+y)+.09*Math.cos(t*10+x)
            c.fillRect(x-1.5,y-15,3,3.5)
        }
        c.fillStyle='#fffab8'
        for(let i=0;i<24;i++){
            const a=t*.67+i*1.35
            c.globalAlpha=.29+.24*Math.cos(a*2)
            c.fillRect(half((i*101+t*3)%W),half(i*163%H+Math.sin(a)*5),1,1)
        }
        c.globalAlpha=1
        if(opts.lights)festive(c,t)
        c.restore()
    }
    // Mantiene visibles los accesos aunque falle la conexión durante la carga.
    function preview(c) {
        const block=(color,...args)=>{c.fillStyle=color;c.fillRect(...args)}
        block('#4b8747',0,0,W,H)
        block('#cfa967',ROAD_V.x0,69,ROAD_V.x1-ROAD_V.x0,H)
        block('#bf995d',0,ROAD_H.y0,W,ROAD_H.y1-ROAD_H.y0)
        c.fillStyle='#898577'
        c.beginPath(); c.ellipse(PLAZA.x,PLAZA.y,PLAZA.r,49,0,0,Math.PI*2); c.fill()
        for(const [x,y,r] of TREES){
            block('#124532',x-r,y-r,2*r,2*r)
            block('#277448',x-r,y-r,r*1.7,r*1.6)
        }
        for(const h of HOUSES){
            block('#63372d',h.x,h.y,h.w,h.h)
            block('#f6d386',h.x+4,h.y+h.h*.5,h.w-8,h.h*.45)
            block('#67372a',h.x+h.w/2-6,h.y+h.h-19,12,19)
            block('#a93832',h.x,h.y,h.w,h.h*.48)
        }
        for(const [x,y,w,h] of STALLS){
            block('#7d3a29',x,y,w,h)
            for(let i=0;i<8;i++)block(i%2?'#fddeb0':'#c94c3e',x+i*w/8,y,w/8,h*.5)
        }
        block('#9e7546',115,128,54,24)
        block('#8e512b',297,246,28,23)
        block('#8e512b',70,209,22,15)
        block('#8e512b',380,134,18,20)
        block('#277448',216,256,14,10)
        block('#277448',289,271,13,10)
        block('#827c68',184,132,30,31)
        block('#42778c',189,149,20,9)
        block('#304351',221,38,78,48)
        block('#1ca998',240,42,40,43)
        block('#81ffe2',247,50,26,34)
        for(const [x,y] of LANTERNS){
            block('#35323c',x-1,y-14,2,14)
            block('#ffe4a3',x-2,y-15,4,4)
        }
    }
    function supporters(c,phase,opts) {
        const rect=(x,y,w,h,color,a=1)=>{
            c.fillStyle='rgba('+color.join(',')+','+a+')'
            c.fillRect(x,y,w,h)
        }
        const set=(x,y,color)=>rect(x,y,1,1,color)
        // ---- vecinos: chiquitos, de pie, se mecen un píxel ----
        for (const [n, f] of FOLKS.entries()) {
            const bob = (phase + n) % 4 < 2 ? 0 : 1
            const x = f.x
            const y = f.y - bob
            rect(x - 1, f.y + 8, 6, 2, [20, 30, 16], 0.4) // sombra
            rect(x, y + 7, 1, 2, [50, 40, 34]); rect(x + 3, y + 7, 1, 2, [50, 40, 34]) // piernas
            rect(x, y + 3, 4, 4, f.body); rect(x, y + 3, 4, 1, f.body.map((v) => Math.min(255, v + 40)))
            rect(x, y, 4, 3, [236, 196, 160]) // cara
            rect(x, y - 1, 4, 1, f.hair); set(x, y, f.hair); set(x + 3, y, f.hair)
            set(x + 1, y + 1, [40, 30, 26]); set(x + 2, y + 1, [40, 30, 26])
            if (opts.lights && n % 2 === 0) { rect(x, y - 2, 4, 1, [220, 40, 40]); set(x + 3, y - 3, [250, 250, 250]) } // gorrito
            if (f.flag && FLAGS[f.flag]) {
                // mástil en la mano derecha y la bandera flameando (con movimiento reducido queda quieta: phase 0)
                const px = x + 5, top = y - 12
                rect(px - 1, y + 3, 1, 2, [236, 196, 160]) // brazo
                rect(px, top, 1, 18, [92, 64, 40])
                set(px, top - 1, [230, 200, 90])
                FLAGS[f.flag].forEach((line, fy) => {
                    for (let fx = 0; fx < line.length; fx++) {
                        const wave = Math.round(Math.sin((phase + n) * Math.PI / 2 + fx * 0.6) * (fx / 11) * 1.4)
                        const shade = 1 - 0.12 * Math.max(0, Math.sin((phase + n) * Math.PI / 2 + fx * 0.6))
                        set(px + 1 + fx, top + fy + wave, FLAG_C[line[fx]].map((v) => Math.round(v * shade)))
                    }
                })
            }
        }
    }
    function draw(c, phase=0, opts={}) {
        c.save()
        if (ground) {
            // Un solo atlas de suelo para las cuatro fases del fondo del menú.
            c.scale(.5,.5)
            c.fillStyle=c.createPattern(ground,'no-repeat')
            c.fillRect(0,0,W*2,H*2)
        } else preview(c)
        c.restore()
        if(opts.playable)return
        ambient(c,phase*.22,opts)
        c.save()
        supporters(c,phase,opts)
        c.restore()
    }
    return { W, H, PLAZA, PORTAL, ROAD_H, ROAD_V, HOUSES, TREES, STALLS, LANTERNS, routes,
        canWalk, prepare, scene, ambient, FOLKS, FLAGS, CHANTS, draw }
})
