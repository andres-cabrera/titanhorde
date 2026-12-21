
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
    function draw(ctx, b, now, cx, feet, h, fade, moving) {
        if (!sheet || !sheet.complete || !sheet.naturalWidth) return false
        const {cell, flip} = pose(b, now, b.bodyMoving ?? moving)
        const scale = pixelSize(h)
        const shake = now - b.hitAt < 140 ? (Math.floor(now / 40) % 2 ? 2 : -2) : 0
        ctx.save()
        ctx.globalAlpha = fade
        ctx.translate(cx, feet)
        ctx.scale(flip ? -scale : scale, scale)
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
        ctx.drawImage(sheet, cell % 16 * 112, Math.floor(cell / 16) * 112, 112, 112, -56 + shake, -103, 112, 112)
        ctx.restore()
        return true
    }
    return {pose, draw, overlaps, contact}
})()
if (typeof module !== 'undefined') module.exports = BridgeTitan
