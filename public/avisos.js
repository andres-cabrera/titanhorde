// Solo dibujo. El rumbo, el alcance y el instante del impacto pertenecen al combate.
// Usamos las formas del suelo además del color para distinguir los tres ataques.
globalThis.AvisosDuelo = (() => {
    if(new URLSearchParams(location.search).get('avisos')==='rc2') return null
    const PI=Math.PI, TAU=2*PI, start=-PI/2
    const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
    const ink='#2b091af5', danger='#ff4d46', light='#fff0ac'
    function progress(a,time) {return limit(1-(a.at-time)/a.windMs,0,1)}
    function stroke(c,color,width) {
        c.lineWidth=width
        c.strokeStyle=color
        c.stroke()
    }
    function edge(c,u,k) {
        stroke(c,ink,5.4*u)
        stroke(c,danger,3*u)
        stroke(c,k>.8?'#ffe390':'#ff9c76',1.1*u)
    }
    function charged(c,u) {
        stroke(c,'#fc5117aa',6*u)
        stroke(c,light,2.5*u)
    }
    function warning(c,k) {
        c.fillStyle='rgba(229,16,45,'+(.21+.17*k)+')'
        c.fill()
    }
    function point(c,x,y,angle,s) {
        const dx=Math.cos(angle)*s, dy=Math.sin(angle)*s
        c.moveTo(x-dx-dy*.6,y-dy+dx*.6)
        c.lineTo(x,y)
        c.lineTo(x-dx+dy*.6,y-dy-dx*.6)
    }
    function fan(c,x,y,r,dir,half,k,u) {
        const left=dir-half,right=dir+half
        // Contorno estable en la frontera exacta del tajo. Se enciende desde los dos extremos.
        c.beginPath()
        c.moveTo(x,y)
        c.arc(x,y,r,left,right)
        c.closePath()
        warning(c,k)
        edge(c,u,k)
        const band=Math.min(11*u,r*.12)
        c.beginPath()
        c.arc(x,y,r-band,left,right)
        c.arc(x,y,r,right,left,true)
        c.closePath()
        c.fillStyle='#ff56365e'
        c.fill()
        c.beginPath()
        c.arc(x,y,r,left,left+half*k)
        c.moveTo(x+Math.cos(right)*r,y+Math.sin(right)*r)
        c.arc(x,y,r,right,right-half*k,true)
        charged(c,u)
        c.beginPath()
        for (let j=-4;j<=4;j++) {
            const theta=dir+half*j/5
            const a=r-band*.55,b=a-(j===0?13:4)*u
            const dx=Math.cos(theta),dy=Math.sin(theta)
            c.moveTo(x+a*dx,y+a*dy)
            c.lineTo(x+b*dx,y+b*dy)
        }
        stroke(c,'#ffdfaecc',1.65*u)
    }
    function lane(c,x,y,len,half,angle,k,u) {
        c.save()
        c.translate(x,y)
        c.rotate(angle)
        c.beginPath()
        c.rect(0,-half,len,2*half)
        warning(c,k)
        edge(c,u,k)
        c.beginPath()
        for(const sign of [-1,1]) {
            c.moveTo(0,sign*half)
            c.lineTo(len*k,sign*half)
        }
        charged(c,u)
        c.beginPath()
        const n=limit(Math.floor(len/(half*1.45)),1,12)
        const gap=len/n, size=Math.min(half*.72,gap*.56)
        for(let i=0;i<n;i++) point(c,(i+.76)*gap,0,0,size)
        stroke(c,'#460e239c',6*u)
        stroke(c,'#ffc88c',3*u)
        c.restore()
    }
    function wave(c,x,y,r,k,u) {
        // No colorear el interior como si golpeara todo a la vez. Solo el frente activo daña.
        c.beginPath()
        c.arc(x,y,r,0,TAU)
        edge(c,u,k)
        c.beginPath()
        c.arc(x,y,r,start,start+TAU*k)
        charged(c,u)
        c.beginPath()
        const size=Math.min(r*.10,13*u)
        for(let j=0;j<16;j++) {
            const a=TAU*j/16
            point(c,x+(r-6*u)*Math.cos(a),y+(r-6*u)*Math.sin(a),a,size)
        }
        stroke(c,'#400d16cd',5*u)
        stroke(c,'#ffd095',2*u)
    }
    function ground(c,t,p,v,rules) {
        const a=t.attack
        const world=v.world
        const x=(t.x+t.size/2)*world-v.camX,y=(t.y+t.size/2)*world-v.camY
        const k=progress(a,v.time), u=limit(world/865,.65,1.6)
        c.save()
        c.lineCap='round'
        c.lineJoin='round'
        if(a.kind==='slash') {
            const s=rules.slashSector(t,p,a.angle)
            fan(c,s.x*world-v.camX,s.y*world-v.camY,s.r*world,s.angle,s.half,k,u)
        } else if(a.kind==='charge') {
            lane(c,x,y,rules.chargeLength(t)*world,rules.chargeHalfWidth(t)*world,a.angle,k,u)
        } else if(a.kind==='wave') {
            wave(c,x,y,rules.waveEdge(t,p)*world,k,u)
        }
        c.restore()
    }
    // Frente activo: el centro es seguro apenas el radio supera el semiancho.
    function front(c,x,y,r,half,k) {
        const outer=r+half,inner=Math.max(0,r-half),u=limit(half/44,.64,1.5)
        c.save()
        c.beginPath()
        c.arc(x,y,outer,0,TAU)
        if(inner>0) {
            c.moveTo(x+inner,y)
            c.arc(x,y,inner,0,TAU,true)
        }
        c.fillStyle='rgba(247,41,46,'+(.62-.18*k)+')'
        c.fill('evenodd')
        stroke(c,'#340916de',3.5*u)
        stroke(c,'#ff7665',1.5*u)
        c.beginPath()
        c.arc(x,y,outer,0,TAU)
        stroke(c,'#ffe89c',2.6*u)
        if(r>0) {
            c.beginPath()
            c.arc(x,y,r,0,TAU)
            stroke(c,'rgba(255,229,199,'+(.68-.32*k)+')',1.7*u)
        }
        c.restore()
    }
    function crest(c,kind,x,y,scale,k) {
        c.save()
        c.translate(x,y)
        c.scale(scale,scale)
        c.lineJoin='round'
        c.lineCap='round'
        // Marco de bronce y aguja inferior. La esfera es un reloj de preparación.
        c.beginPath()
        c.moveTo(-8,18); c.lineTo(0,29); c.lineTo(8,18)
        c.lineTo(0,14); c.closePath()
        c.fillStyle='#ffab61';c.fill()
        stroke(c,ink,2)
        c.beginPath(); c.arc(0,0,22,0,TAU)
        c.fillStyle=k>.82?'#a91a2b':'#3b1021';c.fill()
        stroke(c,'#160916',6)
        stroke(c,'#f4a457',2)
        c.beginPath();c.arc(0,0,18.2,0,TAU);stroke(c,'#8e2c37',3.4)
        c.beginPath();c.arc(0,0,18.2,start,start+TAU*k);stroke(c,light,3.4)
        c.fillStyle='#fff5d4'
        if(kind==='slash') {
            c.rotate(PI/4)
            c.beginPath();c.moveTo(0,-13);c.lineTo(3,-8);c.lineTo(2,5)
            c.lineTo(-2,5);c.lineTo(-3,-8);c.closePath();c.fill()
            c.fillRect(-7,4,14,3)
            c.fillRect(-1.5,7,3,5)
            c.fillRect(-3,11,6,2)
        } else if(kind==='charge') {
            c.beginPath();point(c,1,0,0,10);point(c,10,0,0,10);stroke(c,'#fff3cb',3.8)
        } else {
            c.beginPath();c.arc(0,0,10,0,TAU);stroke(c,'#fff3cb',2.7)
            c.beginPath();c.arc(0,0,4,0,TAU);c.fill()
        }
        c.restore()
    }
    function signal(c,t,p,v,rise) {
        if(!t.attack || t.dead || p.dead) return
        const {width:w,height:h}=c.canvas, world=v.world
        const k=progress(t.attack,v.time)
        const scale=limit(Math.min(w/1200,h/740),.62,1.25)
        const x=(t.x+t.size*.5)*world-v.camX, feet=(t.y+t.size*.95)*world-v.camY
        // Si la corona está detrás de la interfaz, mover la señal al hombro libre.
        const top=v.preview ? 28*scale : Math.min(h*.31,Math.max(112,120/(v.cssScale||1)))+26*scale
        const bottom=h-34*scale
        let sx=x, sy=feet-rise-(v.preview ? 18 : 32)*scale
        if(sy<top) {
            const side=(p.x+p.size*.5<t.x+t.size*.5?1:-1)
            const offset=rise*.31+22*scale
            sx+=side*offset
            if(sx>w-30*scale || sx<30*scale) sx=x-side*offset
            sy=feet-rise*.55
        }
        const py=(p.y+p.size*.6)*world-v.camY
        const px=(p.x+p.size*.5)*world-v.camX
        if(Math.abs(sx-px)<world*p.size+30*scale && Math.abs(sy-py)<world*p.size*1.9)
            sx=px+(px<w/2?1:-1)*(world*p.size+42*scale)
        crest(c,t.attack.kind,limit(sx,28*scale,w-28*scale),limit(sy,top,bottom),scale,k)
    }
    return {ground,signal,progress,front}
})()
