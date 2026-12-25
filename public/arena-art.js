// arena-art.js - Arena de fuego dibujada con código, en pixel art (diseño propio, sin imágenes de terceros).
// Hay una arena por elemento. Sale de la misma grilla de terrain.js, así lo que se ve coincide con lo que se puede pisar:
// cada celda de la grilla son 5x5 píxeles del dibujo. Lo usa el navegador (dibuja la arena)
// y Node (los tests).
;(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory()
    else root.ArenaArt = factory()
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict'

    const CELL = 5 // píxeles del dibujo por celda de la grilla

    // Mapas que dan la vuelta (v0.30, Andres: "se cortan las sprites del arbusto y el mapa"): mientras se dibuja uno,
    // wrap = { w, h } y el ruido, las losas y las vetas se repiten justo cada w × h píxeles, así el borde derecho
    // sigue en el izquierdo (y el de abajo en el de arriba) sin una costura recta
    let wrap = null
    const mod = (v, n) => ((v % n) + n) % n
    // cuántas veces entra algo de tamaño size en n, entero (para que el dibujo cierre justo en el borde)
    const fit = (n, size) => Math.max(1, Math.round(n / size))

    // Ruido de valor determinista: siempre dibuja la misma arena
    function hash(x, y, seed) {
        if (wrap) { x = mod(x, wrap.w); y = mod(y, wrap.h) }
        let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0
        h = Math.imul(h ^ (h >>> 13), 1274126177)
        return ((h ^ (h >>> 16)) >>> 0) / 4294967295
    }
    function noise(x, y, scale, seed) {
        if (wrap) return wrapNoise(x, y, scale, seed)
        const fx = x / scale
        const fy = y / scale
        const x0 = Math.floor(fx)
        const y0 = Math.floor(fy)
        const sx = fx - x0
        const sy = fy - y0
        const u = sx * sx * (3 - 2 * sx)
        const v = sy * sy * (3 - 2 * sy)
        const a = hash(x0, y0, seed) + (hash(x0 + 1, y0, seed) - hash(x0, y0, seed)) * u
        const b = hash(x0, y0 + 1, seed) + (hash(x0 + 1, y0 + 1, seed) - hash(x0, y0 + 1, seed)) * u
        return a + (b - a) * v
    }

    // el mismo ruido, con la grilla de puntos ajustada para que entre un número entero de veces en el mapa
    function wrapNoise(x, y, scale, seed) {
        const px = fit(wrap.w, scale)
        const py = fit(wrap.h, scale)
        const fx = (mod(x, wrap.w) * px) / wrap.w
        const fy = (mod(y, wrap.h) * py) / wrap.h
        const x0 = Math.floor(fx)
        const y0 = Math.floor(fy)
        const sx = fx - x0
        const sy = fy - y0
        const u = sx * sx * (3 - 2 * sx)
        const v = sy * sy * (3 - 2 * sy)
        const x1 = (x0 + 1) % px
        const y1 = (y0 + 1) % py
        const h = (i, j) => hashRaw(i, j, seed)
        const a = h(x0, y0) + (h(x1, y0) - h(x0, y0)) * u
        const b = h(x0, y1) + (h(x1, y1) - h(x0, y1)) * u
        return a + (b - a) * v
    }
    function hashRaw(x, y, seed) {
        let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0
        h = Math.imul(h ^ (h >>> 13), 1274126177)
        return ((h ^ (h >>> 16)) >>> 0) / 4294967295
    }

    const pick = (palette, t) => palette[Math.max(0, Math.min(palette.length - 1, Math.floor(t * palette.length)))]

    // Losas de piedra (las usan varias arenas): ruido grande + grietas entre losas + piedritas
    function slabs(palette, x, y, size = 10) {
        const n = noise(x, y, 9, 1) * 0.7 + noise(x, y, 3, 2) * 0.3
        let t = 0.2 + n * 0.65
        const half = size / 2
        // al dar la vuelta, las losas se achican apenas (menos de un píxel por fila) para que entre un número par justo
        const kx = wrap ? (size * (fit(wrap.w, size) & ~1 || 2)) / wrap.w : 1
        const ky = wrap ? (size * fit(wrap.h, size)) / wrap.h : 1
        const lx = wrap ? Math.floor(mod(x, wrap.w) * kx) : x
        const ly = wrap ? Math.floor(mod(y, wrap.h) * ky) : y
        const sx = (lx + Math.floor(noise(x, y, 6, 3) * 3)) % size
        const sy = (ly + Math.floor(noise(x, y, 6, 4) * 3) + (Math.floor(lx / size) % 2) * half) % size
        if (sx === 0 || sy === 0) t -= 0.35
        else if (sx === 1 || sy === 1) t += 0.12
        if (hash(x, y, 5) > 0.97) t -= 0.25
        return pick(palette, t)
    }

    // Vetas que se mueven con la animación (lava, olas, rayos, remolinos)
    const TAU = Math.PI * 2
    // al dar la vuelta, la frecuencia se ajusta para que la onda cierre justo en el borde
    const wave = (v, n, f) => (wrap ? (TAU * Math.round((n * f) / TAU) * mod(v, n)) / n : v * f)
    const vein = (x, y, k, phase, speed, seed = 9) =>
        Math.abs(Math.sin(wave(x, wrap?.w, 0.18) + wave(y, wrap?.h, k * 0.18) + noise(x, y, 14, seed) * 7 + phase * speed))

    // Cada arena: cómo se pinta el piso, el peligro y sus bordes. Diseños propios.
    const THEMES = {
        // Neutra: coliseo de arena con pozos oscuros y borde de piedra clara
        NEUTRAL: {
            ground: (x, y) => slabs([[120, 98, 62], [142, 118, 76], [164, 138, 90], [184, 158, 106], [204, 180, 126], [222, 200, 148]], x, y, 14),
            hazard(x, y, phase) {
                const PIT = [[10, 9, 8], [18, 16, 14], [28, 25, 22], [40, 36, 31], [54, 49, 42]]
                const dust = vein(x, y, 0.5, phase, 0.4, 71)
                return pick(PIT, 0.1 + noise(x, y, 12, 72) * 0.5 + (dust < 0.15 ? 0.3 : 0))
            },
            shore: [16, 14, 12],
            shore2: [28, 25, 22],
            rim: [[236, 230, 214], [176, 168, 150]], // borde de piedra clara
            cliff: [[70, 64, 56], [92, 84, 72]],
        },
        FIRE: {
            ground: (x, y) => slabs([[26, 18, 20], [38, 27, 29], [52, 38, 38], [66, 49, 46], [82, 62, 56], [100, 78, 68]], x, y),
            hazard(x, y, phase) {
                const LAVA = [[70, 8, 4], [128, 20, 6], [196, 52, 10], [240, 100, 18], [255, 168, 48], [255, 226, 120]]
                const flow = phase * 3
                const n = noise(x + flow, y, 12, 7) * 0.6 + noise(x - flow, y + flow, 5, 8) * 0.4
                const v = vein(x, y, 0.6, phase, 0.9)
                let t = 0.15 + n * 0.55
                if (v < 0.12) t = 0.85 + (0.12 - v)
                else if (v < 0.25) t += 0.2
                return hash(x, y, 20 + phase) > 0.996 ? LAVA[5] : pick(LAVA, t)
            },
            shore: [48, 14, 8], // costra oscura junto a la orilla
            shore2: [128, 20, 6],
            rim: [[255, 140, 40], [214, 82, 22]], // borde de piedra calentado por la lava
            cliff: [[30, 20, 22], [44, 30, 31]],
        },
        WATER: {
            ground: (x, y) => slabs([[40, 56, 50], [54, 72, 62], [68, 88, 74], [84, 104, 86], [102, 122, 98], [124, 142, 112]], x, y, 8),
            hazard(x, y, phase) {
                const SEA = [[8, 24, 64], [12, 46, 110], [20, 76, 150], [34, 108, 186], [80, 160, 222], [210, 238, 255]]
                const n = noise(x + phase * 2, y, 14, 31) * 0.7 + noise(x, y - phase, 5, 32) * 0.3
                const wave = Math.abs(Math.sin(y * 0.85 + Math.sin(x * 0.14 + phase * 0.8) * 2.2 + noise(x, y, 10, 33) * 3))
                let t = 0.12 + n * 0.5
                if (wave < 0.1 && hash(x, y, 34) > 0.25) t = 0.85 // cresta de ola
                else if (wave < 0.22) t += 0.15
                return hash(x, y, 40 + phase) > 0.997 ? SEA[5] : pick(SEA, t)
            },
            shore: [52, 130, 196], // agua baja junto a la orilla
            shore2: [34, 108, 186],
            rim: [[230, 244, 255], [170, 214, 240]], // espuma
            cliff: [[30, 42, 38], [44, 58, 52]],
            crossing(x, y) {
                // puente de tablones de madera
                const WOOD = [[70, 42, 22], [96, 60, 30], [122, 80, 42], [146, 100, 56]]
                if (y % 4 === 0) return [44, 26, 14]
                return pick(WOOD, 0.3 + noise(x, y, 4, 35) * 0.6 - (x % 6 === 0 ? 0.25 : 0))
            },
        },
        NATURE: {
            ground(x, y) {
                const GRASS = [[28, 60, 26], [36, 76, 30], [46, 94, 36], [58, 112, 42], [74, 132, 50], [100, 156, 62]]
                const n = noise(x, y, 8, 41) * 0.75 + noise(x, y, 2, 42) * 0.25
                let c = pick(GRASS, 0.15 + n * 0.75)
                const h = hash(x, y, 43)
                if (h > 0.995) c = [250, 220, 90] // flores
                else if (h > 0.99) c = [240, 130, 170]
                else if (h > 0.94 && y % 2 === 0) c = GRASS[5] // matas de pasto
                return c
            },
            hazard(x, y, phase) {
                const BRAMBLE = [[12, 22, 10], [20, 36, 16], [30, 52, 22], [42, 68, 28], [58, 86, 34]]
                const v = Math.abs(Math.sin((x - y) * 0.45 + noise(x, y, 6, 44) * 6) * Math.sin((x + y) * 0.38 + noise(x, y, 7, 45) * 5))
                let c = pick(BRAMBLE, 0.1 + v * 0.9)
                const h = hash(x, y, 46)
                if (h > 0.93) c = [214, 206, 170] // espinas
                if (h > 0.995) c = (phase % 2) ? [200, 30, 50] : [170, 20, 40] // bayas
                return c
            },
            shore: [10, 18, 8],
            shore2: [20, 36, 16],
            rim: [[86, 60, 32], [110, 78, 40]], // borde de tierra
            cliff: [[52, 36, 22], [70, 50, 30]],
        },
        LIGHTNING: {
            ground(x, y) {
                const METAL = [[32, 36, 46], [42, 48, 60], [54, 60, 74], [68, 76, 92], [86, 94, 110], [108, 116, 132]]
                let t = 0.3 + noise(x, y, 12, 51) * 0.35
                const px = x % 12
                const py = y % 12
                if (px === 0 || py === 0) t = 0.02 // juntas de las placas
                else if (px === 1 || py === 1) t += 0.25
                if ((px === 2 || px === 10) && (py === 2 || py === 10)) t = 0.95 // remaches
                return pick(METAL, t)
            },
            hazard(x, y, phase) {
                const PIT = [[6, 6, 14], [10, 10, 24], [16, 18, 40], [26, 30, 64]]
                const n = noise(x, y, 10, 52)
                let c = pick(PIT, 0.1 + n * 0.8)
                // arcos eléctricos que saltan distinto en cada cuadro
                const arc = Math.abs(Math.sin(x * 0.55 + noise(x, y + phase * 7, 4, 53 + phase) * 9))
                if (arc < 0.07) c = [255, 250, 170]
                else if (arc < 0.16) c = [120, 170, 255]
                return c
            },
            shore: [20, 20, 40],
            shore2: [16, 18, 40],
            rim: [[255, 228, 80], [210, 170, 40]], // borde electrificado
            cliff: [[20, 22, 30], [28, 30, 40]],
        },
        // Pradera (nivel 1): pasto con flores y árboles redondos; cada árbol deja su sombra abajo
        MEADOW: {
            round: true,
            ground(x, y) {
                const GRASS = [[62, 118, 46], [72, 134, 52], [84, 150, 58], [98, 166, 64], [116, 182, 72], [140, 198, 86]]
                const n = noise(x, y, 10, 81) * 0.7 + noise(x, y, 3, 82) * 0.3
                let c = pick(GRASS, 0.12 + n * 0.8)
                const h = hash(x, y, 83)
                if (h > 0.996) c = [250, 236, 120] // flores amarillas
                else if (h > 0.992) c = [246, 246, 236] // margaritas
                else if (h > 0.989) c = [214, 120, 190] // flores lilas
                else if (h > 0.93 && y % 2 === 0) c = GRASS[5] // matas de pasto
                return c
            },
            hazard(x, y, phase, edge) {
                // copa del árbol: hojas en manchones, más claras arriba, con hojitas que se mueven
                const LEAF = [[14, 46, 22], [20, 62, 28], [28, 80, 34], [38, 100, 40], [54, 122, 48], [80, 148, 60]]
                // racimos de hojas: manchones redondos con el lado de arriba a la izquierda iluminado
                const n = noise(x + (phase % 2), y, 2.5, 84) * 0.55 + noise(x, y, 6, 85) * 0.45
                const lit = noise(x + 1, y + 1, 2.5, 84) - noise(x, y, 2.5, 84)
                let t = 0.24 + n * 0.55 + (lit < -0.04 ? 0.22 : lit > 0.05 ? -0.12 : 0)
                if (edge && edge.top) t += 0.35
                if (edge && edge.bottom) t = 0.02
                if (hash(x, y, 86) > 0.992) t = 0.99 // brillito de sol en las hojas
                return pick(LEAF, t)
            },
            shore: [10, 34, 16], // contorno de la copa
            shore2: [14, 46, 22],
            rim: [[40, 86, 34], [46, 96, 38]], // pasto oscuro junto al árbol
            cliff: [[34, 74, 30], [40, 86, 34]],
            shade: [[30, 66, 28], [36, 78, 32]], // sombra del árbol sobre el pasto
            // luces de Navidad (diseño propio): foquitos de colores en una vuelta por dentro del borde de cada copa.
            // Cada foco titila distinto en cada cuadro; prendido lleva un halo suave alrededor.
            lights: {
                colors: [[255, 70, 70], [80, 150, 255], [255, 250, 235], [255, 206, 80]], // rojo, azul, blanco y dorado
                every: 0.32, // qué parte de la vuelta lleva foco
                on: 0.72, // probabilidad de que esté prendido en un cuadro
            },
        },
        SHADOW: {
            ground: (x, y) => slabs([[30, 24, 40], [40, 32, 54], [52, 42, 68], [64, 52, 82], [78, 64, 98], [96, 80, 118]], x, y, 12),
            hazard(x, y, phase) {
                const VOID = [[4, 2, 8], [8, 4, 16], [14, 6, 26], [24, 10, 42], [44, 18, 74]]
                const swirl = vein(x, y, -0.8, phase, 0.6, 61)
                let c = pick(VOID, 0.05 + noise(x, y, 16, 62) * 0.45 + (swirl < 0.2 ? 0.45 : 0))
                const h = hash(x, y, 63)
                if (h > 0.994) c = (hash(x, y, 64 + phase) > 0.4) ? [220, 190, 255] : [90, 60, 140] // estrellas que titilan
                return c
            },
            shore: [8, 4, 14],
            shore2: [14, 6, 26],
            rim: [[176, 96, 255], [112, 52, 184]], // borde violeta
            cliff: [[20, 16, 28], [28, 22, 38]],
        },
    }

    /**
     * Píxeles RGBA de una arena. grid: la grilla de terrain.js ('#' piso, '.' peligro, '=' puente).
     * phase (0, 1, 2…) anima la lava, el agua, los rayos o el vacío. theme: el elemento de la arena.
     * @returns {{ width: number, height: number, data: Uint8ClampedArray }}
     */

    const remakeCache = new WeakMap(), hybridCache = new WeakMap()
    function abyssArt(grid, phase, width, height, solid, hybrid) {
        const abyssCache = hybrid ? hybridCache : remakeCache
        const W=width,H=height,{abs,min,max,sin,cos,PI,hypot,floor,round}=Math
        const at=(x,y)=>4*(mod(round(y),H)*W+mod(round(x),W))
        const stone=(x,y)=>solid(round(x),round(y))
        let cached=abyssCache.get(grid)
        let pixels
        const paint=(x,y,r,g,b,a=1)=>{
            const i=at(x,y),k=1-a
            pixels[i]=pixels[i]*k+r*a; pixels[i+1]=pixels[i+1]*k+g*a; pixels[i+2]=pixels[i+2]*k+b*a
            pixels[i+3]=255
        }
        const fire=(x,y,r,strength)=>{
            for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
                const k=max(0,1-(i*i+j*j)/(r*r))**3*strength
                const p=at(x+i,y+j)
                pixels[p]+=k*112; pixels[p+1]+=k*32; pixels[p+2]+=k*8
            }
        }
        if(!cached){
            pixels=new Uint8ClampedArray(W*H*4)
            const embers=[],lamps=[]
            const cx=floor(W/2),cy=floor(H/2)

            for(let y=0;y<H;y++)for(let x=0;x<W;x++){
                const h=hash(x,y,27)
                if(!solid(x,y)){
                    let depth=0
                    while(depth<13&&!solid(x,y-depth-1))depth++
                    const lip=solid(x-1,y)||solid(x+1,y)||solid(x,y+1)||!depth
                    const wall=max(0,1-depth/11),shade=hash(x,0,7)
                    const ridge=wall*(.4+.6*shade)*(depth%4===3?.35:1)
                    const glow=max(0,noise(x,y,7,29)-.48)*min(1,depth/6)
                    paint(x,y,6+ridge*53+glow*110,4+ridge*25+glow*20,15+ridge*74+glow*100)
                    if(lip)paint(x,y,78+h*51,39+h*22,116+h*65,.85)
                    if(h>.989&&depth>2)embers.push([x,y])
                    continue
                }
                if(hybrid){

                    const [r,g,b]=THEMES.SHADOW.ground(x,y)
                    paint(x,y,r*.93,g*.94,b+2)
                }else{
                    const q=noise(x,y,33,57),n=noise(x,y,4,11)
                    const row=floor(y/15),xx=mod(x+round(hash(0,row,41)*24),W),tile=floor(xx/26.5)
                    const u=floor(xx-tile*26.5),v=y%15
                    const k=hash(tile,row,88)
                    const joint=!u||!v||u+v<2
                    const edge=u===1||v===1
                    const crack=k>.57&&abs(u-7-v*.65-round(2*sin(v*1.1+k*5)))<.6&&v<11
                    const light=round((q-.5)*8)*3+round((n-.5)*6)*2+round((h-.5)*8)+(k-.5)*13
                    let l=light+(joint?-17:edge?9:v===14?-8:crack?-15:0)
                    if(h>.983)l+=12
                    paint(x,y,47+l+q*9,39+l*.83,67+l+8*(1-q))
                }

                for(let d=1;d<=4;d++){
                    if(solid(x-d,y)&&solid(x+d,y)&&solid(x,y-d)&&solid(x,y+d))continue
                    if(d===1)paint(x,y,16,10,30)
                    else if(d===2)paint(x,y,112,81,139,.42+h*.4)
                    else paint(x,y,55,24,77,.45)
                    break
                }
            }

            for(let y=0;y<H;y+=5)for(let x=0;x<W;x+=5){
                if(solid(x,y))continue
                for(const [dx,dy] of [[-1,0],[1,0],[0,1],[0,-1]]){
                    const sx=x+2+dx*3,sy=y+2+dy*3
                    if(!solid(sx,sy)||hash(sx,sy,15)<.79)continue
                    let px=sx,py=sy
                    const len=7+floor(hash(sx,sy,21)*17)
                    for(let d=1;d<=len;d++){
                        const roll=hash(px,py,716),side=roll<.32?-1:roll<.72?1:0
                        px+=dx+dy*side;py+=dy+dx*side
                        if(!solid(px,py))break
                        const k=1-d/len
                        if(solid(px+1,py+1))paint(px+1,py+1,135,106,140,.43*k)
                        paint(px,py,12,6,23,.3+.65*k)
                        if(d<4)paint(px,py,172,64,51,.92-d*.16)
                        if(roll>.94&&solid(px-1,py))paint(px-1,py,15,9,26,k)
                    }
                }
            }

            function seal(x,y,r){
                for(let j=-r-3;j<=r+3;j++)for(let i=-r-3;i<=r+3;i++){
                    if(!solid(x+i,y+j))continue
                    const dist=hypot(i,j),u=dist/r,theta=Math.atan2(j,i),t=abs(sin(4*theta))
                    if(u>1.04)continue
                    const h=hash(x+i,y+j,38),wear=noise(x+i,y+j,5,82)
                    const ring=[.24,.31,.72,.81,.96,1].some(k=>abs(u-k)*r<.57)
                    const ray=abs(u*(.28+t)-.20)*r<1.05&&u>.23&&u<.72
                    const tick=u>.82&&u<.95&&abs(sin(theta*24))<.24
                    const star=u<.23&&abs(i*j)<r*.13
                    const intact=wear>.16&&h>.07
                    if(u<.72)paint(x+i,y+j,27,18,46,.38)
                    if (u>.31&&u<.7&&t<.11)paint(x+i,y+j,163,104,86,.34)
                    if((ring||ray||tick||star)&&intact){
                        const br=(.44+.45*h)*(.45+wear*.65)
                        paint(x+i,y+j,167,113,77,br)
                    }else if(abs(u-.76)<.03||u<.22)paint(x+i,y+j,17,10,28,.63)
                }
                for(let a=0;a<8;a++){
                    const px=round(x+cos(a*PI/4)*r*.89),py=round(y+sin(a*PI/4)*r*.89)
                    if(!solid(px,py))continue
                    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
                        if(!solid(px+i,py+j))continue
                        const d=abs(i)+abs(j)
                        if(d<=3)paint(px+i,py+j,...(d===3?[117,79,63]:d===0?[255,180,91]:[36,18,34]))
                    }
                    lamps.push([px,py])
                }
            }
            for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++){
                const x=cx+i*159,y=cy+j*185
                if(!i&&!j)seal(x,y,54)
                else if(i*j && solid(x,y) && solid(x+8,y) && solid(x-8,y))seal(x,y,24+4*abs(i))
            }

            for(let y=0;y<H;y++)for(let x=0;x<W;x++){
                if(solid(x,y)||!solid(x,y-1)||hash(x,y,77)<.92)continue
                for(let j=0;j<17&&!solid(x,y+j);j++){
                    const k=j%5,fade=1-j/18
                    for(let i=-1;i<=1;i++)if(!solid(x+i,y+j)&&((k===1||k===2)?i!==0:i===0))
                        paint(x+i,y+j,100,68,93,fade*(i>0?.55:1))
                }
            }
            cached={base:pixels,lamps,embers}
            abyssCache.set(grid,cached)
        }
        pixels=cached.base.slice()
        for(const [x,y] of cached.lamps)fire(x,y,10,.32+.12*sin(phase*PI/2+x+y))
        for(const [x,y] of cached.embers){
            const k=(phase+x+y)%4,py=y-k
            if(stone(x,py))continue
            fire(x,py,5,.34)
            paint(x,py,255,95+30*k,59,k===3?.35:.85)
        }
        return {width,height,data:pixels}
    }
    // Zona de aparición de Titan Horde. Geometría común independiente del
    // terreno. El artista del mapa aporta piedra, metal y luz. Las coordenadas
    // son del mapa, no de la pantalla. No genera colisiones ni sigue al jugador.
    const SPAWN_SEAL = Object.freeze({ radius: 54, points: 5, step: 2, tip: -Math.PI / 2 })
    function engraveSpawnSeal(cx, cy, {pixel, light, bronze, gem, ink, stone}, radius = SPAWN_SEAL.radius) {
        const {abs, round, hypot, cos, sin, atan2, PI, min, max} = Math
        const {points, step, tip} = SPAWN_SEAL
        const turn = PI * 2 / points, scale = radius / SPAWN_SEAL.radius
        const vertices = Array.from({length:points}, (_,i) => {
            const a = tip + turn*i
            return [cos(a)*38, sin(a)*38]
        })
        const edges = vertices.map(([x,y],i) => {
            const [u,v] = vertices[(i+step)%points]
            const dx = u-x, dy = v-y
            return {x,y,dx,dy,dd:dx*dx+dy*dy}
        })
        const reach = Math.ceil(radius*1.04)
        for (let j=-reach;j<=reach;j++) for (let i=-reach;i<=reach;i++) {
            const u=i/scale,v=j/scale,d=hypot(u,v)
            if (d>56) continue
            const x=cx+i,y=cy+j
            const a=atan2(v,u)-tip
            const wear = hash(x,y,199)
            const shine = .68+.24*wear+.07*cos(a+.8)
            const put=(color,k=1)=>pixel(x,y,color,k)
            // Rosetón de piedra rebajada, borde de bronce y anillo con
            // marcas de cincel. Los radios son independientes de la cámara.
            if (d<54) put(stone, .47)
            if (d<38) {
                if (d<12) put(ink,.6)
                if (abs(d-12)<.6 || abs(d-8)<.5) put(bronze,shine*.62)
                if (d<8 && (abs(u)+abs(v)<5 || abs(u*v)<2)) put(gem,.78)
                if (d>17 && abs(sin(5*a))<.031) put(bronze,.32)
                if (d>20 && abs(d-28) < .55 && cos(a*5)<-.43) put(bronze,.52)
                let nearest=1e4
                for (const e of edges) {
                    const du=u-e.x, dv=v-e.y
                    const k=max(0,min(1,(du*e.dx+dv*e.dy)/e.dd))
                    const dx=du-k*e.dx,dy=dv-k*e.dy
                    nearest=min(nearest,dx*dx+dy*dy)
                }
                if(nearest<3.6) put(ink,.86)
                if(nearest<1.08) put(bronze,shine*(nearest<.38?1:.65))
            }
            if (d>37 && d<54) {
                if (d>39 && d<51) put(ink,.71)
                if (abs(d-38)<.65 || abs(d-41)<.55 || abs(d-49)<.56 || abs(d-52)<.8) put(bronze,shine*(d>51?.65:.87))
                if (d>52.9 || (d>39 && d<40)) put(ink,.76)
                if (d>42 && d<48) {
                    const rune = (a/turn)*12
                    const dx=abs(rune-round(rune))*4.8
                    const k=mod(round(rune),3)
                    if ((k===0 && abs(dx+abs(d-45)*.68-1.55)<.45) ||
                        (k!==0 && dx<.56 && abs(d-45)<(k===1?1.9:1.3))) put(bronze,shine*.82)
                }
            }
            // Cinco puntas de lanza con piedra engastada, y cinco pequeños
            // diamantes intermedios. La punta principal siempre mira al norte.
            const t=mod(a+turn/2,turn)-turn/2
            const h=cos(t)*d, w=abs(sin(t)*d)
            if (h>34 && w<8) {
                const dist=w*.98+abs(h-45)*.7
                if (dist<7.4) put(ink,.94)
                if (dist<6.1 && dist>4.8) put(bronze,shine)
                if (dist<=4.8) put(stone,.9)
                const jewel=w+abs(h-45)*.7
                if(jewel<3.9) put(bronze,shine)
                if(jewel<2.7) put(ink)
                if(jewel<1.94) put(gem, .9)
                if(jewel<1.04) put([220,248,229])
            }
            const twin=abs(turn/2-abs(t))
            const notch=twin*d+abs(d-45)*.74
            if(notch<4.3) put(ink)
            if(notch<3.4 && notch>1.7) put(bronze,shine)
            if(notch<1.05) put(gem)
        }
        for(let n=0;n<points;n++){
            const a=tip+turn*n
            light(cx+round(cos(a)*45*scale),cy+round(sin(a)*45*scale),n)
        }
    }

    // Atrio del Titán. Sólo se hornea al cargar, en las mismas cuatro texturas
    // de siempre. El suelo no añade ni una operación a los cuadros de combate.
    const courtCache = new WeakMap()
    function courtArt(grid, phase, width, height, solid) {
        const {abs, min, max, floor, round, cos, sin, sqrt, PI, atan2}=Math
        const cx=floor(width/2),cy=floor(height/2)
        const at=(x,y)=>4*(mod(y,height)*width+mod(x,width))
        const ink=[10,19,29], basalt=[24,40,53], brass=[150,117,73]
        const gilt=[221,172,99], jade=[88,224,211], pewter=[114,148,152]
        let cached=courtCache.get(grid)
        let base
        const pixel=(x,y,color,a=1)=>{
            const p=at(x,y),k=1-a
            for(let j=0;j<3;j++)base[p+j]=base[p+j]*k+color[j]*a
            base[p+3]=255
        }
        if(!cached) {
            base=new Uint8ClampedArray(width*height*4)
            const lights=[], sparks=[]
            // Losas achaflanadas. La cruz de la calzada y los anillos se
            // interrumpen al llegar a un hueco real del mapa transitable.
            for(let y=0;y<height;y++)for(let x=0;x<width;x++){
                const dx=x-cx,dy=y-cy,u=abs(dx),v=abs(dy)
                const r=sqrt(u*u+v*v)
                const h=hash(x,y,57)
                const p=4*(y*width+x)
                base[p+3]=255
                if (!solid(x,y)) {
                    let depth=0
                    while(depth<13&&!solid(x,y-depth-1))depth++
                    const left=solid(x-1,y),right=solid(x+1,y),front=solid(x,y+1)
                    const sky=noise(x,y,9,28)
                    const ledge=left||right||front||!depth
                    const scute=(x%5===0?0.24:1)*(.62+.38*hash(x,1,28))
                    const wall=depth<9?(1-depth/9)*scute*(depth===4?.36:1):0
                    const teal=max(0,sky-.41)*min(1,depth/6)
                    base[p]=3+wall*28+teal*5
                    base[p+1]=7+wall*57+teal*64
                    base[p+2]=17+wall*66+teal*76
                    if (ledge) pixel(x,y,front?[39,127,140]:[16,58,73],.58+.42*h)
                    if (h>.983&&depth>=4&&!ledge) sparks.push([x,y])
                    continue
                }
                const col=floor((x+13)/26.5),row=floor((y+9)/18.5)
                const tx=round(abs(x-col*26.5)),ty=round(abs(y-row*18.5))
                const seam=min(13-tx,9-ty,18-tx-ty)
                const st=hash(col%30,row%30,17)
                const mx=noise(x,y,43,19),grain=noise(x,y,5,97)
                let k=(st-.5)*10+round((mx-.5)*6)*4+round((grain-.5)*5)*2+(h-.5)*6
                if(r<126) {
                    const a=atan2(dy,dx),band=floor((r+4)/12)
                    const slice=band*6+2,angle=a*slice/(PI*2)+band*.5
                    const arc=min(abs(angle-round(angle))*r*PI*2/slice,abs(mod(r+10,12)-6))
                    k+=(hash(round(angle),band,12)-st)*10
                    k+=arc<.54?-15:arc<1.23?7:0
                    if(r>55&&r<80) k+=6
                } else {
                    k+=seam<=0?-13:seam===1?(y-row*18.5<0?8:3):0
                    if(st>.76&&abs(ty-tx+round(st*5))===0&&h>.29&&ty<8) k-=12
                    if(st<.16&&abs(tx+ty-5)<.5) k-=9
                }
                if (h>.982) k+=11
                base[p]=38+k*.86
                base[p+1]=54+k
                base[p+2]=67+k+mx*5
                // Pequeños engarces en las intersecciones de las baldosas.
                if(r>126&&tx+ty>18){
                    const corner=tx+ty
                    pixel(x,y,corner===19?pewter:corner===22&&st>.5?brass:ink,corner===19?.23:.56)
                }
                // Carriles ornamentales con remaches, paramentos circulares
                // a intervalos grandes y esquinas labradas en la piedra.
                const cross=min(u,v),along=max(u,v)
                if(r>=53&&cross<19){
                    if(cross<12)pixel(x,y,basalt,.26)
                    if(cross===12||cross===16||cross===18)pixel(x,y,ink,.76)
                    if(cross===13||cross===15)pixel(x,y,brass,.27+.37*h)
                    if(cross===14&&along%15===0)pixel(x,y,pewter,.91)
                    if(cross+abs(mod(along,30)-15)===4)pixel(x,y,pewter,.27)
                }
                if (r>55 && r<264){
                    const d=min(abs(r-62),abs(r-85),abs(r-123),abs(r-197),abs(r-259))
                    if(d<3.5) {
                        const a=atan2(dy,dx)
                        if(d>2.4)pixel(x,y,ink,.78)
                        else if(d>1.5)pixel(x,y,brass,(.31+.32*h)*(r<130?1:.68))
                        else {
                            pixel(x,y,ink,.43)
                            if(abs(sin(a*round(r*.32)))<.14)pixel(x,y,pewter,.48)
                        }
                    }
                }
                // Los bordes, labrados en dos niveles, son parte del piso.
                // La primera línea interior del foso sigue la celda bloqueada.
                for (let i=1;i<=4;i++) {
                    if(solid(x-i,y)&&solid(x+i,y)&&solid(x,y-i)&&solid(x,y+i))continue
                    if (i===1) pixel(x,y,ink,.98)
                    if (i===2) pixel(x,y,pewter,.59+.37*h)
                    if (i===3) pixel(x,y,[54,75,84],.94)
                    if (i===4) pixel(x,y,ink,.78)
                    break
                }
            }
            // Fracturas cortas en las juntas de piedra junto a los pozos.
            for(let y=0;y<height;y+=5)for(let x=0;x<width;x+=5) {
                if(solid(x,y))continue
                for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]) {
                    if(!solid(x+dx*5,y+dy*5) || hash(x+dx,y+dy,41)<.84)continue
                    let px=x+2+dx*6,py=y+2+dy*6
                    const length=4+round(hash(x,y,345)*18)
                    for(let n=0;n<length;n++){
                        const t=hash(px,py,92),side=t<.3?-1:t>.72?1:0
                        px+=dx+dy*side;py+=dy+dx*side
                        if(!solid(px,py) || (px-cx)**2+(py-cy)**2<57*57) break
                        const fade=1-n/length
                        if(solid(px+1,py+1))pixel(px+1,py+1,pewter,fade*.32)
                        pixel(px,py,ink,fade*.83)
                        if(t>.94&&solid(px-dy,py-dx))pixel(px-dy,py-dx,ink,.53*fade)
                    }
                }
            }
            // Eslabones y grapas de sujeción incrustados en las paredes.
            for(let y=0;y<height;y+=5)for(let x=0;x<width;x+=5) {
                if(solid(x,y)||!solid(x,y-1)||hash(x,y,23)<.65)continue
                const gx=x+2
                for(let i=-1;i<=1;i++)for(let j=-4;j<0;j++){
                    if(!solid(gx+i,y+j))continue
                    pixel(gx+i,y+j,i===0&&j===-3?gilt:i===0?brass:ink,.88)
                }
                for(let j=0;j<14&&!solid(gx,y+j);j++){
                    if(j%4===0||j%4===3)pixel(gx,y+j,pewter,.65-j*.035)
                    else for(const i of [-1,1]) if(!solid(gx+i,y+j))pixel(gx+i,y+j,pewter,(i<0?.66:.48)-j*.03)
                }
            }
            engraveSpawnSeal(cx,cy,{pixel,light:(x,y,n)=>lights.push([x,y,n]),bronze:gilt,gem:jade,ink,stone:basalt})
            cached={base,lights,sparks}
            courtCache.set(grid,cached)
        }
        base=cached.base.slice()
        const gleam=(x,y,r,k)=>{
            for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
                const a=k*max(0,1-(i*i+j*j)/(r*r))**3
                const p=at(x+i,y+j)
                base[p]+=a*9;base[p+1]+=a*85;base[p+2]+=a*76
            }
        }
        for(const [x,y,n] of cached.lights)gleam(x,y,8,.53+.17*sin(phase*PI/2+n*PI*2/5))
        for(const [x,y] of cached.sparks) {
            const n=mod(phase+x+y,4),py=y-n
            if(solid(x,py))continue
            gleam(x,py,4,.35)
            pixel(x,py,jade,n===3?.27:.63)
        }
        return {width,height,data:base}
    }

    // Praderas. La piedra labrada del Atrio reaparece bajo un claro de pasto.
    // Todo se pinta a la escala del mapa, fuera del bucle de combate.
    const meadowCache = new WeakMap()
    function meadowArt(grid, phase, width, height, lights) {
        const {abs, min, max, sin, cos, round, floor, sqrt, atan2, PI} = Math
        const W=width, H=height, N=W*H
        const at=(x,y)=>mod(y,H)*W+mod(x,W)
        const rnd=hashRaw
        const ink=[19,40,42], shadow=[13,35,35], gold=[221,173,86], amber=[241,196,107]
        const jade=[96,229,207], moss=[130,168,68], fern=[51,108,63], leaf=[183,203,86]
        let cached=meadowCache.get(grid), pixels
        const color=(i,c,a=1)=>{
            const k=1-a
            pixels[i]=pixels[i]*k+c[0]*a
            pixels[i+1]=pixels[i+1]*k+c[1]*a
            pixels[i+2]=pixels[i+2]*k+c[2]*a
        }
        const put=(x,y,c,a)=>color(4*at(x,y),c,a)
        const glint=(x,y,c,r,strength)=>{
            for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){
                const k=1-(u*u+v*v)/(r*r)
                if(k>0) put(x+u,y+v,c,strength*k*k)
            }
        }
        if(!cached){
            pixels=new Uint8ClampedArray(N*4)
            const lanterns=[],gems=[],pollen=[],leaves=[]
            // El ruido cierra en las dos costuras. La interpolación se comparte
            // entre filas y se calculan los valores aleatorios una vez por nodo.
            function field(nx,ny,seed){
                const values=new Float32Array(nx*ny), out=new Float32Array(N)
                for(let i=0;i<values.length;i++)values[i]=rnd(i,ny,seed)
                for(let y=0;y<H;y++){
                    const k=y*ny/H,j=floor(k),s=k-j,v=s*s*(3-2*s)
                    const top=j*nx,bottom=(j+1)%ny*nx
                    for(let x=0;x<W;x++){
                        const f=x*nx/W,i=floor(f),n=(i+1)%nx,t=f-i,u=t*t*(3-2*t)
                        const a=values[top+i]*(1-v)+values[bottom+i]*v
                        const b=values[top+n]*(1-v)+values[bottom+n]*v
                        out[y*W+x]=a+(b-a)*u
                    }
                }
                return out
            }
            const sun=field(17,14,271), turf=field(64,58,272), grain=field(173,194,273)
            const stone=new Uint8Array(N), blocked=new Uint8Array(N)
            // La estela del lado noroeste queda al lado de los pies del Paladín.
            const cx=floor(W/2)+13,cy=floor(H/2)+20
            const mainRadius=30
            const grass=[
                [24,64,58],[29,76,61],[36,88,61],[44,98,60],[54,108,60],
                [65,119,61],[80,130,62],[97,141,63],[116,151,64],[135,164,70],[155,175,74]
            ]
            const path=[
                [66,85,54],[86,99,57],[107,110,63],[126,119,70],[145,132,82],[162,147,93]
            ]
            const pathsX=new Float32Array(H),pathsY=new Float32Array(W)
            // Una vía antigua en curvas. Los adoquines se van perdiendo en el pasto.
            for(let y=0;y<H;y++){
                const a=(y-cy)*TAU/H
                pathsX[y]=cx+24*sin(2*a)+6*sin(6*a)-11*sin(4*a)
            }
            for(let x=0;x<W;x++){
                const a=(x-cx)*TAU/W
                pathsY[x]=cy+33*sin(2*a)-12*sin(4*a)+7*sin(7*a)
            }
            const period=(z,n)=>abs(z-n*round(z/n))
            for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
                const h=rnd(x,y,90),n=turf[i],s=sun[i],g=grain[i]
                const a=(x*7/W-y*3/H)*TAU
                const beam=max(0,cos(a)+.42*sin(3*a)-.5)
                const t=.44*s+.31*n+.18*g+.07*h+.07*beam
                const shade=min(10,max(0,floor(t*11-1)))
                let c=grass[shade]
                const dx=period(x-pathsX[y],W/3),dy=period(y-pathsY[x],H/3)
                const dist=min(dx,dy)
                const f=(dx<dy?10:7)+(s-.5)*6+(n-.5)*6-dist-3*g
                if(f>0){
                    c=path[min(5,max(0,floor((g*.5+n*.2+.3*h)*4+min(1.8,f*.3)-.6)))]
                    stone[i]=1
                }
                const p=4*i
                pixels[p]=c[0];pixels[p+1]=c[1];pixels[p+2]=c[2];pixels[p+3]=255
                if(grid[floor(y/CELL)][floor(x/CELL)]==='.')blocked[i]=1
            }
            function pebble(x,y,w,l,fade){
                const c=[l+3,l+7,l*.82],hi=[l+47,l+40,l+16]
                for(let j=0;j<3;j++)for(let i=-w;i<=w;i++){
                    if(abs(i)===w&&j===0)continue
                    put(x+i,y+j,j===2?ink:j===0?hi:c,fade*(j===2?.7:1))
                }
            }
            for(let y=0;y<H;y+=5)for(let x=0;x<W;x+=6){
                const k=rnd(x,y,289),u=x+floor(k*3),v=y+floor(rnd(x,y,290)*3)
                const i=at(u,v)
                if(stone[i]&&k>.38)pebble(u,v,k>.8?3:2,94+39*rnd(x,y,281),.66)
                else if(k<.024)pebble(u,v,1,115,.7)
            }
            // Rosetón de aparición. Los anillos de mampostería se deshacen
            // hacia afuera. El mismo grabado de cinco puntas que en el Atrio.
            function shrine(x0,y0,r,main){
                const extent=r+12
                for(let j=-extent;j<=extent;j++)for(let i=-extent;i<=extent;i++){
                    const d=sqrt(i*i+j*j),x=x0+i,y=y0+j
                    if(d>extent)continue
                    const idx=at(x,y),q=grain[idx],z=turf[idx],h=rnd(x,y,298)
                    const rim=d-r,angle=atan2(j,i)/TAU+.5
                    const band=floor((d+2)/7),sides=max(5,band*6)
                    const seg=angle*sides+band*.5
                    const gap=min(abs(seg-round(seg))*TAU*d/sides,abs(mod(d+2,7)-3.5))
                    const l=rnd(floor(seg+.5)%sides,band,715)
                    if(rim>1&&(rim>5+q*5+z*2||l<.15||z+.45*q<.38+rim*.039))continue
                    const edge=gap<.53?-31:gap<1.28?16:0
                    let tone=73+round(l*17)+floor(q*5)*3+(z-.5)*20+h*8+edge
                    if(rim<1)tone-=10
                    const base=[tone*.9,tone+8,tone*.86+4]
                    put(x,y,base)
                    if(rim>2 && rim<4)put(x,y,rim<3?ink:amber,.50)
                    if(rim>5&&rim<6)put(x,y,ink,.56)
                    if(rim<1)put(x,y,[24,55,53],.34)
                    if(rim>4&&rim<8&&main){
                        const t=abs(seg-round(seg))
                        if(t<.29 && l>.30)put(x,y,t<.08?ink:gold,t<.08?.58:.44)
                    }
                    stone[idx]=rim>5?2:3
                    if(rim>0&&q*1.2-z>.21&&h>.22)put(x,y,q>.73?moss:fern,.69)
                }
                engraveSpawnSeal(x0,y0,{
                    pixel:(x,y,c,k=1)=>put(x,y,c,k*(main?.95:.65)),
                    light:(x,y)=>{ if(!blocked[at(x,y)])gems.push([x,y,main]) },
                    ink:[23,48,45],stone:[49,80,71],bronze:main?amber:[186,155,91],gem:jade
                },r)
            }
            shrine(cx,cy,mainRadius,true)
            for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
                if(!i&&!j)continue
                const x=round(cx+i*W/3),y=round(cy+j*H/3)
                if(!blocked[at(x,y)]&&!blocked[at(x+3,y+2)])shrine(x,y,16,false)
            }
            // Hierbas en grupos, tréboles y rodales de flores. Brillos rasantes
            // en el lado izquierdo para que se lean sin parecer botín.
            const flowers=[[246,208,95],[242,223,165],[174,159,220],[243,180,120]]
            for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
                if(blocked[i]||stone[i]===3)continue
                const k=rnd(x,y,311),m=turf[i]
                if(k<.048 && (!stone[i]||k<.008)){
                    const bright=grain[i]+sun[i]>.98
                    const l=bright?leaf:moss
                    put(x,y,shadow,.53);put(x+1,y,ink,.45)
                    put(x-1,y-1,l,.47);put(x+1,y-1,l,.51)
                    if(k<.021){ put(x,y-1,fern,.8);put(x,y-2,l,.58) }
                    if(k<.006)leaves.push([x,y-2])
                }
                if(k>.9945 && !stone[i] && (m>.63||m<.18)){
                    const f=flowers[floor(rnd(x,y,312)*4)]
                    for(let t=0;t<3;t++){
                        const u=x+floor(rnd(x+t,y,313)*8),v=y+floor(rnd(x,y+t,314)*5)
                        if(stone[at(u,v)])continue
                        put(u,v,ink,.65);put(u+1,v,leaf,.6)
                        put(u,v-1,f,.92)
                        if(!t){put(u-1,v-1,f,.66);put(u,v-2,f,.82)}
                    }
                }
                if(k>.9995&&sun[i]>.52&&!stone[i])pollen.push([x,y])
            }
            // La silueta se calcula dentro de la grilla original. Se conserva
            // cada paso entre árboles y también los bosques que cruzan el borde.
            const canopy=new Uint8Array(N),depth=new Uint8Array(N)
            for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
                if(!blocked[i])continue
                let count=0
                for(let b=-3;b<=3;b++)for(let a=-3;a<=3;a++)count+=blocked[at(x+a,y+b)]
                if(count>25)canopy[i]=1
            }
            for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
                if(canopy[i])continue
                const dark=canopy[at(x-1,y-3)]+canopy[at(x-3,y-5)]+canopy[at(x-4,y-5)]
                if(dark)put(x,y,shadow,.19*dark+.09)
                if(canopy[at(x-1,y)]||canopy[at(x+1,y)]||canopy[at(x,y-1)]||canopy[at(x,y+1)])
                    put(x,y,shadow,.44)
            }
            const crowns=[
                [[10,32,34],[13,48,43],[17,67,47],[27,85,49],[39,110,51],[74,136,54],[110,161,60],[173,194,81],[211,215,111]],
                [[10,32,34],[13,51,48],[15,68,56],[21,86,63],[33,106,65],[52,129,67],[78,152,65],[130,180,73],[180,202,92]],
                [[21,37,38],[42,58,42],[65,76,38],[89,93,35],[121,114,36],[154,130,37],[182,151,46],[206,173,66],[237,200,88]]
            ]
            for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
                if(!canopy[i])continue
                let d=0
                for(let r=1;r<11;r++){
                    if(!canopy[at(x+r,y)]||!canopy[at(x-r,y)]||!canopy[at(x,y-r)]||!canopy[at(x,y+r)])break
                    d++
                }
                depth[i]=d
                const light=canopy[at(x+2,y+5)]-canopy[at(x-2,y-4)]
                put(x,y,crowns[0][d?max(1,min(5,1+floor(d*.43)+light)):0])
            }
            // Capas de hojas superpuestas, de atrás hacia el centro de la copa.
            for(let pass=0;pass<3;pass++)for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){
                const u=x+floor(rnd(x,y,321)*3),v=y+floor(rnd(x,y,322)*3),i=at(u,v)
                const z=depth[i]
                if(z<1||min(2,floor(z/3))!==pass||rnd(x,y,323)<.16)continue
                const rad=2+floor(3*rnd(x,y,324))
                const cast=canopy[at(u+3,v+5)]-canopy[at(u-3,v-6)]
                const palette=crowns[sun[i]>.807?2:sun[i]<.47?1:0]
                const tone=2+cast+floor(rnd(x,y,327)*2.55)+pass
                for(let b=-rad;b<=rad;b++)for(let a=-rad;a<=rad;a++){
                    const j=at(u+a,v+b)
                    if(!depth[j])continue
                    const h=rnd(u+a,v+b,328)
                    const d=a*a+b*b*1.3+floor(h*4)
                    if(d>rad*rad)continue
                    const lit=(-a*.65-b*1.3)/rad
                    const e=d>(rad-1)*(rad-1)
                    const k=round(tone+lit+(h-.5)*1.2+(e?(lit>.55?1:-1.6):0))
                    color(4*j,palette[max(1,min(8,k))])
                }
                if(z>2&&rnd(x,y,332)>.67)leaves.push([u,v])
                if(z===2&&rnd(x,y,333)>.55&&stone[i]<3)lanterns.push([u,v])
            }
            // Mojones de la antigua calzada. Cada uno reemplaza únicamente la
            // ilustración de una isla de roca, sin alterar el terreno ni la ruta.
            const shrineStone=[
                '       oo       ',
                '      ohbo      ',
                '      ohlbo     ',
                '    oohlsbooo   ',
                '   ohhlllllbbo  ',
                '  ohllddddddbo  ',
                '  ohldbbgbdsbo  ',
                '   obdbgggbdo   ',
                '   olbgqwgqbo   ',
                '   oldbgggbdo   ',
                '   olsdbgbsdo   ',
                '   olssdsddbo   ',
                '   olssgsdsbo   ',
                '   olsdbbdsbo   ',
                '   olssdsssbo   ',
                '  ohllssssssbo  ',
                '  ohbbbbbbbbbo  ',
                ' ohlllllsssddbo ',
                ' olssssssddbbbo ',
                '  oddddddddddo  '
            ]
            const palette={o:ink,d:[38,56,53],b:[69,83,71],s:[98,112,92],l:[150,153,113],
                h:[194,190,145],g:gold,q:[31,143,133],w:jade}
            function marker(x,y,hero){
                for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++){
                    const n=at(x+i,y+j)
                    if(!canopy[n])continue
                    // Zarzas y bloques al pie de la estela dejan ver el contorno.
                    if(abs(i)<9&&abs(j)<10)color(n*4,shadow,.76)
                    if(j>3&&depth[n]>0&&abs(i)>4&&grain[n]>.5)
                        color(n*4,grass[min(8,2+floor(6*rnd(i,j,341)))],.74)
                }
                shrineStone.forEach((row,j)=>{
                    for(let i=0;i<row.length;i++){
                        const c=palette[row[i]],u=x+i-8,v=y+j-10
                        if(c&&canopy[at(u,v)])put(u,v,c)
                    }
                })
                for(let i=-8;i<=8;i++){
                    const u=x+i,v=y+9+round(1.5*sin(i*2))
                    if(!canopy[at(u,v)])continue
                    put(u,v,fern);put(u,v-1,moss,.84)
                    if(i%3===0)put(u-1,v-2,leaf)
                }
                gems.push([x,y-2,hero])
            }
            for(let y=12;y<H-12;y+=5)for(let x=12;x<W-12;x+=5){
                if(!blocked[at(x,y)]||!blocked[at(x+10,y)]||!blocked[at(x-10,y)]||
                   !blocked[at(x,y+10)]||!blocked[at(x,y-10)])continue
                if(blocked[at(x+15,y)]||blocked[at(x-15,y)]||blocked[at(x,y-15)]||blocked[at(x,y+15)])continue
                const first=abs(x-cx)<22&&abs(y-cy)<28
                if(first||rnd(x,y,347)>.88)marker(x,y,first)
            }
            cached={base:pixels,lanterns,gems,pollen,leaves}
            meadowCache.set(grid,cached)
        }
        pixels=cached.base.slice()
        for(const [x,y] of cached.leaves){
            const u=sin((x+y)*.39+phase*PI/2)
            if(u>.1)put(x,y,leaf,u*.42)
        }
        for(const [x,y,bright] of cached.gems){
            glint(x,y,jade,bright?6:4,.13+.08*sin(phase*PI/2+x+y))
            put(x,y,[178,240,213],bright?.83:.48)
        }
        for(const [x,y] of cached.pollen){
            const q=(x+y+phase)%4,v=y-q,u=x+(q===1?1:0)
            glint(u,v,amber,3,.20)
            put(u,v,[255,228,131],[.4,.87,.68,.27][q])
        }
        if(lights){
            const bulbs=THEMES.MEADOW.lights.colors
            for(const [x,y] of cached.lanterns){
                const c=bulbs[floor(rnd(x,y,367)*bulbs.length)]
                const p=(x+y+phase)%4
                glint(x,y,c,3,p===0?.16:.32)
                put(x,y,c,p===0?.52:.94)
                if(p===2)put(x,y,[255,255,210],.36)
            }
        }
        return {width,height,data:pixels}
    }

    function render(grid, phase = 0, theme = 'FIRE', opts = {}) {
        if (grid && grid.GRID) grid = grid.GRID // también acepta el módulo Terrain (arena de fuego)
        const th = THEMES[theme] || THEMES.FIRE
        const rows = grid.length
        const cols = grid[0].length
        const width = cols * CELL
        const height = rows * CELL
        const data = new Uint8ClampedArray(width * height * 4)
        const loop = Boolean(opts.wrap) // el mapa da la vuelta: lo que sale por un borde sigue del otro lado
        const cell = loop
            ? (x, y) => grid[Math.floor(mod(y, height) / CELL)][Math.floor(mod(x, width) / CELL)]
            : (x, y) => grid[Math.floor(y / CELL)][Math.floor(x / CELL)]
        let solid = (x, y) => {
            if (loop) return cell(x, y) !== '.'
            if (x < 0 || y < 0 || x >= width || y >= height) return true // el borde del mapa cuenta como piso
            return cell(x, y) !== '.'
        }
        wrap = loop ? { w: width, h: height } : null
        try {
            return paintArena()
        } finally {
            wrap = null
        }
        function paintArena() {
        if (theme === "MEADOW" && loop) return meadowArt(grid,phase,width,height,opts.lights)
        if (theme === "SHADOW" && loop && opts.duel) return courtArt(grid, phase, width, height, solid)
        if (theme === "SHADOW" && loop && opts.abyss) return abyssArt(grid, phase, width, height, solid, opts.abyss !== "remake")
        if (th.round) {
            // copas redondas: se suaviza la grilla (las esquinas de las celdas se recortan). Se mira cuánto
            // peligro hay en un cuadrado de (2R+1)² píxeles con una tabla de sumas acumuladas.
            const R = 4
            // al dar la vuelta, la tabla se arma con R píxeles de más de cada lado, tomados del otro borde
            const P = loop ? R : 0
            const SW = width + 2 * P
            const SH = height + 2 * P
            const W1 = SW + 1
            const sum = new Uint32Array(W1 * (SH + 1))
            for (let y = 0; y < SH; y++)
                for (let x = 0, row = 0; x < SW; x++) {
                    row += solid(x - P, y - P) ? 0 : 1
                    sum[(y + 1) * W1 + x + 1] = sum[y * W1 + x + 1] + row
                }
            const area = (x0, y0, x1, y1) => sum[y1 * W1 + x1] - sum[y0 * W1 + x1] - sum[y1 * W1 + x0] + sum[y0 * W1 + x0]
            const mask = new Uint8Array(width * height)
            for (let y = 0; y < height; y++)
                for (let x = 0; x < width; x++) {
                    const x0 = Math.max(0, x + P - R), y0 = Math.max(0, y + P - R), x1 = Math.min(SW, x + P + R + 1), y1 = Math.min(SH, y + P + R + 1)
                    mask[y * width + x] = !solid(x, y) && area(x0, y0, x1, y1) * 2 > (x1 - x0) * (y1 - y0) ? 1 : 0 // solo se recortan esquinas: nunca se dibuja un árbol donde se puede pisar
                }
            solid = loop
                ? (x, y) => !mask[mod(y, height) * width + mod(x, width)]
                : (x, y) => x < 0 || y < 0 || x >= width || y >= height || !mask[y * width + x]
        }
        const hazardNear = (x, y, r) => {
            for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!solid(x + dx, y + dy)) return true
            return false
        }
        const solidNear = (x, y, r) => {
            for (let dy = -r; dy <= r; dy++)
                for (let dx = -r; dx <= r; dx++) {
                    const nx = x + dx
                    const ny = y + dy
                    if ((loop || (nx >= 0 && ny >= 0 && nx < width && ny < height)) && solid(nx, ny)) return true
                }
            return false
        }

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let c
                if (solid(x, y)) {
                    if (cell(x, y) === '=' && th.crossing) c = th.crossing(x, y)
                    else if (th.shade) {
                        // árboles: sombra abajo y a la derecha de la copa, pasto oscuro alrededor
                        c = th.ground(x, y, phase)
                        if (!solid(x - 1, y - 2) || !solid(x - 2, y - 3) || !solid(x, y - 2)) c = th.shade[(x + y) % 2]
                        if (hazardNear(x, y, 1)) c = th.rim[(x + y + phase) % 3 === 0 ? 0 : 1]
                    } else {
                        c = th.ground(x, y, phase)
                        // donde el piso cae al peligro: cara del barranco abajo y borde alrededor
                        if (!solid(x, y + 1) || !solid(x, y + 2)) c = th.cliff[!solid(x, y + 1) ? 0 : 1]
                        if (hazardNear(x, y, 1)) c = th.rim[(x + y + phase) % 3 === 0 ? 0 : 1]
                    }
                } else {
                    c = th.hazard(x, y, phase, { top: solid(x, y - 2), bottom: solid(x, y + 1) })
                    if (solidNear(x, y, 1)) c = th.shore
                    else if (solidNear(x, y, 2) && hash(x, y, 11 + phase) > 0.5) c = th.shore2
                }
                const i = (y * width + x) * 4
                data[i] = c[0]
                data[i + 1] = c[1]
                data[i + 2] = c[2]
                data[i + 3] = 255
            }
        }
        const lt = opts.lights && th.lights
        if (lt) {
            // foquitos en la vuelta de adentro de la copa (a 2 píxeles del borde), uno cada tanto y nunca pegados
            const mix = (i, c, k) => { for (let j = 0; j < 3; j++) data[i + j] = Math.round(data[i + j] + (c[j] - data[i + j]) * k) }
            const e = loop ? 0 : 1
            const at = (x, y) => (mod(y, height) * width + mod(x, width)) * 4
            for (let y = e; y < height - e; y++)
                for (let x = e; x < width - e; x++) {
                    if (solid(x, y) || solidNear(x, y, 1) || !solidNear(x, y, 2)) continue
                    if ((x + y) % 3 !== 0 || hash(x, y, 91) > lt.every) continue
                    const c = lt.colors[Math.floor(hash(x, y, 92) * lt.colors.length)]
                    const lit = hash(x, y, 93 + phase) < lt.on
                    const i = (y * width + x) * 4
                    if (!lit) { mix(i, c, 0.35); continue } // apagado: apenas se ve el color del foco
                    mix(i, [255, 255, 255], 0.25)
                    mix(i, c, 0.85)
                    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
                        if (!solid(x + dx, y + dy)) mix(at(x + dx, y + dy), c, 0.4) // halo
                }
        }
        return { width, height, data }
        }
    }

    /** Colores principales de cada arena, para la transición y los avisos. */
    const ACCENT = { NEUTRAL: '236, 226, 200', VILLAGE: '255, 206, 120', MEADOW: '150, 220, 110', FIRE: '255, 120, 40', WATER: '90, 180, 255', NATURE: '110, 220, 90', LIGHTNING: '255, 228, 80', SHADOW: '178, 107, 255' }

    return { CELL, THEMES: Object.keys(THEMES), ACCENT, render, SPAWN_SEAL, engraveSpawnSeal }
})
