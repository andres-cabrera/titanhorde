// Titanes del puente. Cinco vistas, las otras tres se reflejan en horizontal.
const BridgeTitan = (() => {
    const wiki = typeof document !== 'undefined' && document.currentScript?.dataset?.wiki
    const root = wiki ? '../' : './'
    const query = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null
    const classic = query?.get('titans') === 'classic'
    // La partida solo necesita la hoja del Eclipse. El comparador puede
    // alternar con la original y pide cada variante cuando se va a mostrar.
    const invaders = []
    function invaderSheet(eclipse) {
        if (classic || typeof Image === 'undefined') return null
        const key = eclipse ? 1 : 0
        if (!invaders[key]) {
            const img = new Image()
            img.src = eclipse ? root+'assets/foes/eclipse-bridge-titan.png?v=1' : root+'assets/foes/bridge-titan.png?v=1800001900'
            invaders[key] = img
        }
        return invaders[key]
    }
    const bestiary = query?.has('bestiario')
    const sheet = wiki ? null : invaderSheet(!(bestiary && query.get('titan') === 'actual'))
    // Los tres guerreros usan la misma disposición de celdas. En partida cada
    // hoja se pide con el aviso de su encuentro, nunca en la pantalla de inicio.
    const guards = []
    function guardSheet(rank) {
        if (!Number.isInteger(rank) || rank < 0 || rank > 2 || typeof Image === 'undefined') return null
        if (!guards[rank]) {
            const img = new Image()
            img.src = root+'assets/foes/abyss-guard-' + rank + '.png?v=1'
            guards[rank] = img
        }
        return guards[rank]
    }

    function pose(b, now, moving) {
        const dir = (b.dir + 6) % 8
        const view = Math.min(dir, 8 - dir)
        const frame = (mode, f) => ({
            cell: (mode * 5 + view) * 8 + Math.max(0, Math.min(7, Math.floor(f))),
            flip: dir > 0 && dir < 4
        })
        if (b.dead) return frame(7, (now - b.diedAt) / 130)
        if (now < b.lungeUntil) return frame(4, (now / 45) % 8)
        if (b.attack) {
            const a = b.attack
            return frame(a.kind === 'wave' ? 3 : 2, 8 * (1 - (a.at - now) / a.windMs))
        }
        if (now - b.swingAt < 480) return frame(5, (now - b.swingAt) / 60)
        if (now - b.castAt < 720) return frame(6, (now - b.castAt) / 90)
        return frame(moving ? 1 : 0, ((now - b.bornAt) / (moving ? 100 : 165)) % 8)
    }

    // La máscara de contacto y el dibujo del Eclipse comparten esta escala.
    // Los guardianes conservan las proporciones de los encuentros de Praderas.
    const pixelSize = (h, b) => h * (b.copy ? 0.68 : b.eclipse ? 0.63 * 1.18 : 0.63) / 112
    // Cápsula del caballero contra la silueta animada, sin alas, tela ni corona.
    function overlaps(bits, frame, x, y, radius, half) {
        const base = frame.cell * 112 * 112
        const lo = Math.max(0, Math.floor(y - half - radius))
        const hi = Math.min(111, Math.floor(y + half + radius))
        for (let row = lo; row <= hi; row++) {
            const dy = Math.max(0, Math.abs(row + 0.5 - y) - half)
            if (dy > radius) continue
            const dx = Math.sqrt(radius * radius - dy * dy)
            const end = Math.min(111, Math.floor(x + dx - 0.5))
            for (let col = Math.max(0, Math.ceil(x - dx - 0.5)); col <= end; col++) {
                const i = base + row * 112 + col
                if (bits.charCodeAt(i >> 3) & (1 << (i & 7))) return true
            }
        }
        return false
    }
    function contact(b, now, h, dx, dy, size) {
        if (!sheet || !sheet.complete || !sheet.naturalWidth || typeof BridgeBody === 'undefined') return null
        if (b.dead || now <= b.bornAt) return false
        const unit = pixelSize(h, b)
        if (Math.abs(dx) > 56 * unit + size || dy < -103 * unit || dy > 9 * unit + size * 1.5) return false
        const frame = pose(b, now, b.bodyMoving)
        const x = 56 + (frame.flip ? -dx : dx) / unit
        return overlaps(BridgeBody, frame, x, 103 + (dy - size * 0.55) / unit, size * 0.29 / unit, size * 0.26 / unit)
    }
    function eclipse(g,now){
        const t=now/1000
        const opacity=g.globalAlpha
        g.save()
        g.translate(0,-68)
        const light=g.createRadialGradient(0,0,12,0,0,73)
        light.addColorStop(0,'#110919')
        light.addColorStop(.32,'#300c18')
        light.addColorStop(.45,'#ff9a32')
        light.addColorStop(.54,'#ff4a11aa')
        light.addColorStop(.75,'#ba130932')
        light.addColorStop(1,'#90001100')
        g.fillStyle=light
        g.fillRect(-74,-74,148,148)
        const plate=(pts,fill)=>{
            g.fillStyle=fill
            g.beginPath()
            for(const [x,y] of pts)g.lineTo(x,y)
            g.closePath()
            g.fill()
        }
        for(let j=-7;j<=7;j++){
            g.save()
            g.rotate(j*Math.PI/13)
            const tip=-(j%2?51:61)+1.2*Math.sin(2*t+j)
            plate([[-5,-38],[-6,-46],[0,tip],[6,-46],[4,-37]],'#190f19')
            plate([[-6,-46],[0,tip],[-2,-44],[0,-38]],'#f67024')
            plate([[0,tip],[6,-46],[3,-47]],'#ffdc78')
            plate([[0,-51],[2,-45],[0,-41],[-2,-45]],'#ffe391')
            g.restore()
        }
        for(const [r,col,thick] of [[42,'#421326',4],[41,'#ff8326',2],[39,'#fff3ac',1],[36,'#ff7e25',.7]]){
            g.beginPath();g.arc(0,0,r,Math.PI*.85,Math.PI*2.15)
            g.lineWidth=thick;g.strokeStyle=col;g.stroke()
        }
        for(let j=0;j<34;j++){
            const f=(t*(.17+j%4*.04)+j*.618)%1
            g.fillStyle=j%2?'#ff9b31':'#ffdf90'
            g.globalAlpha=opacity*Math.sin(f*Math.PI)
            g.fillRect((j%2?-1:1)*(36+j*7%19+4*Math.sin(f*7+j)),64-117*f,1+j%2,2+j%3)
        }
        g.restore()
    }
    // Nimbos grabados de los guardianes. El centro, los engastes y la luz
    // están detrás del cuerpo, fuera de la silueta y del aviso de ataque.
    const seals = [
        {radius:29, edge:'#8356ba', metal:'#b08ce7', flash:'#e5d1ff', gem:'#914ff1', aura:'#924bda70'},
        {radius:34, edge:'#b51a48', metal:'#ff475d', flash:'#ffc2a8', gem:'#f22549', aura:'#db153eb0'},
        {radius:38, edge:'#c06425', metal:'#ffbc4f', flash:'#fff2ba', gem:'#ce86ff', aura:'#aa38f4cd'}
    ]
    function guardHalo(g, rank, now) {
        const {radius:r,edge,metal,flash,gem,aura} = seals[rank]
        const phase = now/1000, pulse = .5 + .5*Math.sin(phase*3), pi = Math.PI
        g.save()
        g.translate(0, -67 - rank*2)
        const opacity = g.globalAlpha
        const glow = g.createRadialGradient(0, 0, 7, 0, 0, r + 23)
        glow.addColorStop(0, '#120b21e0')
        glow.addColorStop(.31, '#27142fc0')
        glow.addColorStop(.54, aura)
        glow.addColorStop(1, '#230c3600')
        g.fillStyle = glow
        g.fillRect(-64, -64, 128, 128)
        function ring(size, width, color, a=0, b=2*pi) {
            g.strokeStyle = color
            g.lineWidth = width
            g.beginPath()
            g.arc(0,0,size,a,b)
            g.stroke()
        }
        function facet(x,y,reach,width,color) {
            g.beginPath()
            g.moveTo(x,y-reach)
            g.lineTo(x+width,y)
            g.lineTo(x,y+reach)
            g.lineTo(x-width,y)
            g.closePath()
            g.fillStyle = color
            g.fill()
        }
        ring(r,rank+2,'#160b21')
        ring(r,rank*.4+1,edge)
        if (rank) {
            ring(r-2,1,metal)
            ring(r+1.6,.9,flash,pi*1.1,pi*1.9)
        }
        if (rank === 2) {
            ring(r-6,1.8,'#4f2672')
            ring(r-7,.6,gem)
        }
        // Dos pistas contrarrotantes de trazos y chispas.
        const n = 6 + 2*rank
        const stride = 2*pi/n
        for (let j=0; j<n; j++) {
            const start = j*stride + phase*.28
            ring(r-4,.9,metal,start,start+stride*.65)
            const angle = j*stride - phase*.2
            facet((r+3)*Math.cos(angle), (r+3)*Math.sin(angle), 1.9, 1, flash)
        }
        // La corona se abre sobre la cabeza. Las piedras del último rango
        // alojan una luz violeta en monturas de oro.
        const count = [1,2,4][rank]
        for (let j=-count; j<=count; j++) {
            g.save()
            g.rotate(j*([1.11,.59,.33][rank]))
            const length = rank === 0 ? 4 : (j === 0 ? 10 : j%2 ? 5 : 7) + rank + pulse
            facet(0,-r-1,length+1,3+rank,'#1e0e25')
            facet(0,-r-1,length,2.3+rank,edge)
            facet(-.6,-r-1,length-.5,1.5+rank,metal)
            facet(0,-r-1,length*.61,1+rank*.55,gem)
            facet(-.3,-r-2,length*.29,.8,flash)
            g.restore()
        }
        for (let j=0; j<6+rank*5; j++) {
            const f = (phase*(.19+j%3*.05)+j*.618)%1
            const x = (j%2 ? -1 : 1)*(r+1+(j*7)%11 + 3*Math.sin(f*5+j))
            g.globalAlpha = opacity*Math.sin(pi*f)*(.55+rank*.18)
            facet(x, 61-97*f, 1.8+j%2, .9, j%3 ? gem : metal)
        }
        g.restore()
    }
    function draw(ctx, b, now, cx, feet, h, fade, moving) {
        if(!b.copy && b.abcModel && b.abcModel!=='eclipse' && typeof ABCArt!=='undefined' && ABCArt.draw(ctx,b,now,cx,feet,pixelSize(h,b),fade,b.bodyMoving ?? moving))return true
        const art = b.copy ? guardSheet(b.rank) : invaderSheet(b.eclipse)
        if (!art || !art.complete || !art.naturalWidth) return false
        const {cell, flip} = pose(b, now, b.bodyMoving ?? moving)
        const scale = pixelSize(h,b)
        // El aviso de ataque se dibujó antes del cuerpo. El recorte incluye
        // toda la corona, el halo, la sombra y la sacudida. El Bestiario
        // dibuja con su propia transformación y no usa este descarte.
        if (!bestiary && b.eclipse && !b.copy && ctx.canvas &&
            (cx + 74*scale < 0 || cx - 74*scale > ctx.canvas.width ||
             feet + 10*scale < 0 || feet - 142*scale > ctx.canvas.height)) return true
        const shake = now - b.hitAt < 140 ? (Math.floor(now / 40) % 2 ? 2 : -2) : 0
        ctx.save()
        ctx.globalAlpha = fade
        ctx.translate(cx, feet)
        ctx.scale(flip ? -scale : scale, scale)
        if (b.copy) {
            if (!b.dead) guardHalo(ctx,b.rank,now)
        } else if (b.eclipse) eclipse(ctx,now)
        ctx.fillStyle = 'rgba(5,0,14,.55)'
        ctx.beginPath()
        ctx.ellipse(0, 0, 36, 8, 0, 0, 2 * Math.PI)
        ctx.fill()
        const halo = ctx.createRadialGradient(0, -57, 12, 0, -57, 62)
        halo.addColorStop(0, b.enraged ? 'rgba(255,20,24,.86)' : b.copy ? seals[b.rank].aura : 'rgba(174,110,69,.34)')
        halo.addColorStop(1, 'rgba(130,54,28,0)')
        ctx.fillStyle = halo
        ctx.fillRect(-62, -119, 124, 124)
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(art, cell % 16 * 112, Math.floor(cell / 16) * 112, 112, 112, -56 + shake, -103, 112, 112)
        ctx.restore()
        return true
    }
    return {pose, draw, overlaps, contact, guardSheet, invaderSheet, sheet, pixelSize}
})()
if (typeof module !== 'undefined') module.exports = BridgeTitan
