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

    return { CELL, THEMES: Object.keys(THEMES), ACCENT, render }
})
