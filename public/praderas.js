// El suelo se decodifica una sola vez. Las motas se proyectan junto con cada mosaico.
// Se agrupan por franja para no visitar el bosque entero al dibujar la cámara.
globalThis.Praderas16 = (() => {
    const m = globalThis.PraderasLuces
    const params = new URLSearchParams(location.search)
    const enabled = m && params.get('arte') !== 'rc2'
    // El escenario HD es una sola textura (la RAM de cuatro cuadros antiguos).
    // En móvil se omiten las motas decorativas, no el nuevo suelo.
    const particles = enabled && !window.TITAN_ANDROID && !globalThis.PhoneView?.isPhone?.(window)
    const colors = ['#ffb19b','#7ffcff','#ffdf84','#baa6ff']
    const bins = Array.from({length:12},()=>[])
    if (particles) {
        for (const [index,key] of ['pollen','gems','leaves','lanterns'].entries()) {
            m[key].forEach(([x,y],i)=>{
                if ((index===2 && i%3) || (index===3 && i%2)) return
                bins[Math.floor(y/100)].push({x,y,kind:index,seed:(i*7.713+index*9.01),color:colors[(i>>1)%4]})
            })
        }
    }
    let ground, winter
    async function load(lights) {
        if (!enabled) return
        const img = new Image()
        img.decoding = 'async'
        img.src = './assets/lobby/praderas16.png'
        await img.decode()
        if (img.naturalWidth !== m.width || img.naturalHeight !== m.height) throw Error('Praderas 16')
        winter = lights
        ground = img
        return img
    }
    function draw(c, frame, tx, ty, w, h, ms) {
        if (!particles || !ground || frame !== ground) return
        const {width,height} = c.canvas
        const sx=w/m.width, sy=h/m.height
        const a=Math.max(0,Math.floor((-ty/sy-10)/100))
        const b=Math.min(bins.length,1+Math.floor(((height-ty)/sy+10)/100))
        if (b<=a) return
        c.save()
        const unit=Math.max(1,Math.round(sx*.72)), t=ms*.001
        for(let j=a;j<b;j++) for(const q of bins[j]) {
            const type=q.kind
            if (type===3 && !winter) continue
            let x=tx+q.x*sx, y=ty+q.y*sy
            if(x< -28 || x>width+28 || y< -28 || y>height+28) continue
            const flicker=.5+.5*Math.sin(t*2.4+q.seed)
            if(type===2 && flicker<.87) continue
            if(!type) { x+=Math.sin(q.seed+t)*sx*3; y+=Math.cos(q.seed+t*.73)*sy*4 }
            x=Math.round(x); y=Math.round(y)
            c.fillStyle=type===3?q.color:type===1?'#a6fffa':'#fff4b1'
            c.globalAlpha=type===2?(flicker-.87)*3:.2+flicker*.58
            if(type!==2 && flicker>.67) {
                c.fillRect(x-unit*2,y,unit*5,unit)
                c.fillRect(x,y-unit*2,unit,unit*5)
            } else c.fillRect(x,y,unit,unit)
            if (type===1 || type===3) {
                c.globalAlpha=.07+flicker*.09
                c.fillRect(x-2*unit,y-2*unit,unit*5,unit*5)
            }
        }
        c.restore()
    }
    return {load,draw}
})()
