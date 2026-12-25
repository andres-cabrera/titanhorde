// Escena optativa del menú. Usa las mismas hojas, alas y mapa que la partida.
// No equipa objetos, no inicia una partida y no modifica el progreso.
;(() => {
    'use strict'
    if (new URLSearchParams(location.search).get('pueblo') !== '1') return

    const dialogue = [
        [-1, 'Paladín, ¿hoy empieza', 'el viaje a las Praderas?'],
        [ 0, 'Sí, al primer toque', 'de campana.'],
        [ 1, '¿Puedo ir con vos?'],
        [ 0, 'Claro. Quedate cerca', 'de mi escudo.'],
        [ 1, '¡Voy a buscar mi capa!'],
    ]
    const actors = []
    for (const stage of [5, 0, 2, 3]) {
        const img = new Image()
        img.decoding = 'async'
        img.src = './assets/champions/paladin-' + stage + '.png?v=fk3'
        actors.push(img)
    }

    let shown = false, done = false, start, last = -Infinity
    const dialog = document.createElement('dialog')
    dialog.setAttribute('aria-label', 'Pueblo · Antes de partir')
    dialog.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:#211316'
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%'
    const g = canvas.getContext('2d')
    const back = document.createElement('button')
    back.type = 'button'
    back.textContent = 'Volver al menú'
    back.className = 'btn btn-sm btn-ghost'
    back.style.cssText = 'position:absolute;top:14px;right:14px;background-color:#24141e;color:#ffe7b1'
    const caption = document.createElement('span')
    caption.setAttribute('role', 'status')
    caption.style.cssText = 'position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden'
    dialog.append(canvas, back, caption)
    back.addEventListener('click', () => dialog.close())
    dialog.addEventListener('close', () => {
        done = true
        dialog.remove()
        document.getElementById('lobby-stage')?.focus({preventScroll:true})
    })

    const unit = v => Math.max(0, Math.min(1, v))
    const smooth = x => { const p=unit(x); return p*p*(3-2*p) }
    const tau = Math.PI*2
    function shade(x, y, width, height, color) {
        g.beginPath()
        g.ellipse(x, y, width, height, 0, 0, tau)
        g.fillStyle = color
        g.fill()
    }
    function knight(id, x, feet, d, t, dir) {
        const img = actors[id]
        if (!img.complete || !img.naturalWidth) return
        const h = d*SHEET.hK, w = h*SHEET.frameW/SHEET.frameH
        shade(x, feet, d*.34, d*.08, '#25162e88')
        if (id === 0) {
            // El set del Sol Carmesí conserva el aleteo del Paladín de la demo.
            const phase = t*FLIGHT.hz*tau
            const aura = g.createRadialGradient(x, feet-d*.4, 0, x, feet-d*.4, d*.84)
            aura.addColorStop(0, '#ffed94cf')
            aura.addColorStop(1, '#ffab2100')
            shade(x, feet-d*.4, d*.84, d*.84, aura)
            g.beginPath()
            g.ellipse(x, feet, d*.54, d*.14, 0, 0, tau)
            g.strokeStyle = '#ffe88ada'
            g.lineWidth = Math.max(1, d*.012)
            g.stroke()
            for (let i=0;i<12;i++) {
                const p = (t*.36+i*.383)%1
                const X = x+Math.sin(i*5.29+phase*.08)*d*.56
                const Y = feet-p*d*.9
                g.fillStyle = 'rgba(255,249,185,'+Math.sin(Math.PI*p)+')'
                const r = d*.02
                g.fillRect(X-r/2,Y-r/2,r,r)
            }
            drawWings(g, x, feet-h*.43, d, lookWingsMax(), t, dir)
        }
        const n = (Math.floor(t*1000/SHEET.anims.idle.ms)+id*2)%SHEET.frames
        g.drawImage(img,n*SHEET.frameW,dir*SHEET.frameH,SHEET.frameW,SHEET.frameH,
            Math.round(x-w/2),Math.round(feet-h*SHEET.feet),Math.round(w),Math.round(h))
    }

    function neighbor(side,x,y,k,t,walking,speaking) {
        const child = side===1
        const folk = VillageArt.FOLKS[child ? 1 : 0]
        const step = walking ? Math.sign(Math.sin(t*14)) : 0
        const lift = walking ? Math.abs(Math.sin(t*14))*.52 : speaking ? Math.sin(t*6)*.18 : 0
        shade(x,y,k*3,k*.85,'#1c102c65')
        g.save()
        g.translate(Math.round(x),Math.round(y-k*lift))
        const s = k*(child ? .85 : 1.07)
        g.scale(-side*s,s)
        const block = (c,x,y,w,h) => {g.fillStyle=c; g.fillRect(x,y,w,h)}
        const ink = '#392335', skin = '#ffc88e'
        block(ink,-1.8,-2,1.45,2-step*.5)
        block(ink,.3,-2,1.45,2+step*.5)
        block(ink,-2.45,-6.5,4.9,5.3)
        block('rgb('+folk.body+')',-2,-6,4,4)
        block(child ? '#f89078' : '#89cef4',-2,-6,4,.8)
        block('#eab863',-2,-3.4,4,.8)
        block(ink,-2.6,-10,5.2,4.3)
        block(skin,-1.5,-9.5,4,3.3)
        block(ink,1,-8.5,.8,1.3)
        block('rgb('+folk.hair+')',-2.55,-10.6,4.7,1.95)
        block('rgb('+folk.hair+')',-2.55,-9.3,1.5,2.6)
        block(child ? '#ffd97a' : '#784738',-2,-10.6,3.8,.54)
        block(skin,-2.7,-4.8,1.6,1.6)
        block(skin,1.65,speaking ? -6 : -4.8,speaking ? 2 : 1.3,1.45)
        g.restore()
    }

    function bubble(w,h,x,y,side,lines,opacity) {
        const font = Math.round(Math.min(17,Math.max(9,Math.min(h/48,w/(w<h ? 33 : 88)))))
        g.save()
        g.globalAlpha = opacity
        g.font = font+'px "Press Start 2P", monospace'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        const lineH = Math.round(font*1.52)
        const bw = Math.ceil(Math.max(...lines.map(l=>g.measureText(l).width))+font*2.15)
        const bh = Math.round(lineH*lines.length+font*1.42)
        const margin = Math.round(font*.83), tail = Math.round(font*.83)
        const left = Math.round(Math.max(margin, Math.min(w-bw-margin, x-bw/2+side*bw*.31)))
        const y0 = Math.max(10,Math.round(y-bh-tail))
        const tx = Math.max(left+2*tail,Math.min(left+bw-2*tail,x))
        const edge = (p,color) => {
            g.beginPath()
            g.roundRect(left-p,y0-p,bw+2*p,bh+2*p,5+p)
            g.moveTo(tx-tail-p,y0+bh-1)
            g.lineTo(tx,y0+bh+tail+p*1.3)
            g.lineTo(tx+tail+p,y0+bh-1)
            g.fillStyle = color
            g.fill()
        }
        edge(4,'#291220')
        edge(2,side ? '#f0cd91' : '#ffd16e')
        edge(0,side ? '#fff4d9' : '#2b1928')
        g.fillStyle = side ? '#271b26' : '#ffdf9b'
        lines.forEach((line,i) => g.fillText(line,left+bw/2,y0+bh/2+lineH*(i-(lines.length-1)/2)+1))
        g.restore()
    }

    function scene(w,h,seconds,still) {
        const t = still ? 0 : seconds
        // Esta escena tiene su propio elenco; componerlo sobre el suelo
        // compartido, no sobre las tarjetas ya horneadas del lobby.
        const base = VillageArt.scene()
        const k = Math.max(w/376,h/330,Math.min(w/108,h/134))
        const cx = Math.round(w/2)-Math.round(193*k), cy = Math.round(h/2)-Math.round(179*k)
        const X = x=>cx+x*k, Y = y=>cy+y*k
        g.imageSmoothingEnabled = true
        if(base)g.drawImage(base,cx,cy,VillageArt.W*k,VillageArt.H*k)
        g.save();g.translate(cx,cy);g.scale(k,k)
        if(!base)VillageArt.draw(g,0,{playable:true})
        VillageArt.ambient(g,t,{lights:xmasLights()})
        g.restore()
        g.imageSmoothingEnabled = false
        const vignette = g.createRadialGradient(w/2,h/2,h*.17,w/2,h/2,Math.hypot(w,h)*.54)
        vignette.addColorStop(0,'#25102b00')
        vignette.addColorStop(1,'#150722af')
        g.fillStyle = vignette
        g.fillRect(0,0,w,h)
        knight(1,X(123),Y(193),16*k,t,1)
        knight(2,X(260),Y(158),16*k,t,3)
        knight(3,X(245),Y(199),17*k,t,3)
        knight(0,X(193),Y(194),24*k,t,2)
        const clock = seconds%21
        const slot = Math.floor((clock-.95)/3.75)
        const current = dialogue[slot]
        const progress = (clock-.95)-slot*3.75
        const visible = current && progress<3.47
        for (const side of [-1,1]) {
            const delay = side<0 ? 0 : 1.2
            const approach = still ? 1 : smooth((clock-delay)/1.55)-smooth((clock-18.9+delay*.37)/1.7)
            const x = X(193+side*(22+16*(1-approach)))
            const y = Y(197+(side===1 ? 3 : 0)+4*(1-approach))
            const speaking = visible && current[0]===side
            neighbor(side,x,y,k,t,approach>0 && approach<1,speaking)
        }
        if (visible) {
            const [side,...lines] = current
            const a = still ? 1 : Math.min(1,progress/.16,(3.47-progress)/.22)
            // En vertical, subí el globo para conservar visibles las tres caras.
            const y = side ? Y(w<160*k ? 169 : side<0 ? 183 : 188) : Y(155)
            bubble(w,h,X(193+side*22),y,side,lines,a)
            const phrase = (side===0 ? 'Paladín' : side<0 ? 'Aldeano' : 'Aprendiz')+' — '+lines.join(' ')
            if (caption.textContent!==phrase) caption.textContent = phrase
        }
    }

    function draw(bg, now, still) {
        if (done || !g || !globalThis.VillageArt || !dialog.showModal) return false
        if (!shown) {
            if (globalThis.TitanBoot && !TitanBoot.shown) return false
            document.body.append(dialog)
            dialog.showModal()
            shown = true
            start = now
        }
        if (!dialog.open) return false
        const {width,height} = bg.canvas
        const scale = Math.min(1,2160/width,1440/height)
        const w = Math.max(1,Math.round(width*scale)), h = Math.max(1,Math.round(height*scale))
        if (canvas.width!==w || canvas.height!==h) {
            canvas.width=w
            canvas.height=h
        } else if (now-last < (still ? 180 : 33)) return true
        last = now
        scene(w,h,(now-start)/1000,still)
        return true
    }
    globalThis.ViajePueblo = {draw}
})()
