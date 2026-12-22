// Titanes del puente. Cinco vistas, las otras tres se reflejan en horizontal.
const BridgeTitan = (() => {
    const classic = typeof location !== 'undefined' && new URLSearchParams(location.search).get('titans') === 'classic'
    const sheet = !classic && typeof Image !== 'undefined' ? new Image() : null
    if (sheet) sheet.src = './assets/foes/bridge-titan.png?v=1800001900'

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

    const pixelSize = h => h * 0.63 / 112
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
        const unit = pixelSize(h)
        if (Math.abs(dx) > 56 * unit + size || dy < -103 * unit || dy > 9 * unit + size * 1.5) return false
        const frame = pose(b, now, b.bodyMoving)
        const x = 56 + (frame.flip ? -dx : dx) / unit
        return overlaps(BridgeBody, frame, x, 103 + (dy - size * 0.55) / unit, size * 0.29 / unit, size * 0.26 / unit)
    }
    // Vista previa exclusiva del Bestiario, sin cambios en el combate.
    let forged
    function eclipseArmor() {
        if (forged) return forged
        const layer=document.createElement('canvas')
        layer.width=sheet.naturalWidth
        layer.height=sheet.naturalHeight
        const g=layer.getContext('2d')
        g.drawImage(sheet,0,0)
        const pixels=g.getImageData(0,0,layer.width,layer.height)
        const a=pixels.data
        for(let i=0;i<a.length;i+=4){
            if(!a[i+3])continue
            const r=a[i],green=a[i+1],blue=a[i+2]
            if(r>green*1.22 && r>30){
                a[i]=1.35*r+17
                a[i+1]=green*1.08
                a[i+2]=blue*.78
            }else{
                a[i]=Math.max(6,r*1.58-6)
                a[i+1]=Math.max(5,green*1.44-4)
                a[i+2]=Math.max(12,blue*1.57-4)
            }
        }
        g.putImageData(pixels,0,0)
        forged=layer
        return layer
    }
    function eclipse(g,now){
        const t=now/1000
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
            g.globalAlpha=Math.sin(f*Math.PI)
            g.fillRect((j%2?-1:1)*(36+j*7%19+4*Math.sin(f*7+j)),64-117*f,1+j%2,2+j%3)
        }
        g.restore()
    }
    function draw(ctx, b, now, cx, feet, h, fade, moving) {
        if (!sheet || !sheet.complete || !sheet.naturalWidth) return false
        const {cell, flip} = pose(b, now, b.bodyMoving ?? moving)
        const scale = pixelSize(h)
        const shake = now - b.hitAt < 140 ? (Math.floor(now / 40) % 2 ? 2 : -2) : 0
        ctx.save()
        ctx.globalAlpha = fade
        ctx.translate(cx, feet)
        ctx.scale(flip ? -scale : scale, scale)
        if (b.eclipse) eclipse(ctx,now)
        ctx.fillStyle = 'rgba(5,0,14,.55)'
        ctx.beginPath()
        ctx.ellipse(0, 0, 36, 8, 0, 0, 2 * Math.PI)
        ctx.fill()
        const halo = ctx.createRadialGradient(0, -57, 12, 0, -57, 62)
        halo.addColorStop(0, b.enraged ? 'rgba(255,20,24,.86)' : 'rgba(174,110,69,.34)')
        halo.addColorStop(1, 'rgba(130,54,28,0)')
        ctx.fillStyle = halo
        ctx.fillRect(-62, -119, 124, 124)
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(b.eclipse ? eclipseArmor() : sheet, cell % 16 * 112, Math.floor(cell / 16) * 112, 112, 112, -56 + shake, -103, 112, 112)
        ctx.restore()
        return true
    }
    return {pose, draw, overlaps, contact}
})()
if (typeof module !== 'undefined') module.exports = BridgeTitan
