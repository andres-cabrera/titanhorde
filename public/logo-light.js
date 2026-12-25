// Estela de Ascensión para el emblema. Solo se dibuja en las pantallas visibles.
;(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const logos = [...document.querySelectorAll('.game-logo .logo-art')]
    if (!logos.length || new URLSearchParams(location.search).has('bestiario')) return
    const active = new Map()
    const letterEffects = new WeakMap()
    // Versión Brillo-Letras aprobada en 05. El alfa es el de las dos piezas
    // originales del juego (450×89 y 455×95) en el lienzo lógico 905×286.
    // No usa las máscaras de captura ni toca las alas.
    function prepareLetters(logo){
        const titan=logo.querySelector('.logo-titan'),horde=logo.querySelector('.logo-horde')
        if(!titan||!horde||typeof crearBrilloTitular!=='function')return
        const ready=()=>{
            if(letterEffects.has(logo)||!titan.naturalWidth||!horde.naturalWidth||!logo.isConnected)return
            const mask=document.createElement('canvas')
            mask.width=455;mask.height=190
            const mg=mask.getContext('2d')
            mg.drawImage(titan,1,0,450,89)
            mg.drawImage(horde,0,95,455,95)
            const canvas=document.createElement('canvas')
            canvas.width=455;canvas.height=190;canvas.className='crest-letter-glint'
            canvas.setAttribute('aria-hidden','true')
            logo.append(canvas)
            letterEffects.set(logo,{ctx:canvas.getContext('2d'),paint:crearBrilloTitular(mask)})
        }
        titan.addEventListener('load',ready,{once:true})
        horde.addEventListener('load',ready,{once:true})
        ready()
    }
    let animation=0, last=0
    function paint(c,ms){
        const g=c.getContext('2d')
        const t=ms/1000, phase=(t+.28)%4
        const crest=Math.exp(-((phase-1.65)**2)/.26)
        g.clearRect(0,0,c.width,c.height)
        g.save()
        g.translate(710,340)
        g.globalCompositeOperation='lighter'
        for(const side of [-1,1]){
            g.save()
            g.scale(side,1)
            const tint=side===1?'255,89,89':'122,163,255'
            const aura=g.createRadialGradient(357,-16,0,357,-16,176)
            aura.addColorStop(0,'rgba('+tint+','+(.18+.19*crest)+')')
            aura.addColorStop(1,'rgba('+tint+',0)')
            g.fillStyle=aura;g.fillRect(168,-201,360,370)
            for(let j=0;j<3;j++){
                const line=g.createLinearGradient(200,0,610,0)
                line.addColorStop(0,'rgba('+tint+',0)')
                line.addColorStop(.42,'rgba('+tint+',.87)')
                line.addColorStop(.65,'#ffe7c6')
                line.addColorStop(1,'rgba('+tint+',0)')
                g.beginPath()
                for(let i=0;i<=36;i++){
                    const u=i/36, flutter=Math.sin(t*1.57+j*1.6-u*6)
                    const x=202+u*(399-j*25)
                    const y=88-((195-j*54)*Math.sin(u*2.1))+u*(j*34-91)+u*37*flutter
                    g.lineTo(x,y)
                }
                g.strokeStyle=line
                for(const [width,a] of [[13,.045],[5,.12],[1.55,.46]]){
                    g.globalAlpha=a*(.65+.67*crest);g.lineWidth=width;g.stroke()
                }
            }
            for(let i=0;i<21;i++){
                const u=(t*(.16+i%4*.027)+i*.618)%1
                const x=259+(i*97)%260+u*54+14*Math.sin(i+t)
                const y=105-u*(210+i%6*30)
                const r=1.4+2.5*Math.sin(Math.PI*u)**6
                g.globalAlpha=(.5+.45*crest)*Math.sin(Math.PI*u)**2
                g.fillStyle=i%3?'#ffe7c6':'rgb('+tint+')'
                g.fillRect(x-r,y-1,2*r,2);g.fillRect(x-1,y-r*1.4,2,2.8*r)
            }
            g.restore()
        }
        g.restore()
    }
    function draw(now){
        if(!active.size||reduced.matches){animation=0;return}
        if(now-last>32){
            const boot=document.getElementById('boot-screen')
            for(const [logo,c] of active){
                if(!logo.isConnected){active.delete(logo);continue}
                // El login opaco cubre el lobby: solo animar el emblema visible.
                if(boot&&!boot.classList.contains('is-out')&&!boot.contains(logo))continue
                paint(c,now)
                const letters=letterEffects.get(logo)
                if(letters){
                    letters.ctx.clearRect(0,0,455,190)
                    letters.paint(letters.ctx,now,0,0)
                }
            }
            last=now
        }
        animation=requestAnimationFrame(draw)
    }
    function wake(){if(!animation&&active.size&&!reduced.matches)animation=requestAnimationFrame(draw)}
    const observer=new IntersectionObserver(entries=>{
        for(const entry of entries){
            const el=entry.target
            if(entry.isIntersecting)active.set(el,el.querySelector('canvas'))
            else active.delete(el)
        }
        wake()
    })
    for(const logo of logos){
        const c=document.createElement('canvas')
        c.width=1420;c.height=600;c.className='crest-light'
        logo.prepend(c)
        for(const side of ['left','right']){
            const glint=document.createElement('span')
            glint.className='logo-wing--'+side+' crest-glint'
            logo.append(glint)
        }
        prepareLetters(logo)
        observer.observe(logo)
    }
    reduced.addEventListener('change',wake)
})()
