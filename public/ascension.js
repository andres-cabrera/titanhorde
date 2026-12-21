
const Ascension = (() => {
    const enabled = typeof location === 'undefined' || new URLSearchParams(location.search).get('ascension') !== '0'
    const pairs = lv => lv < 9 ? 0 : lv < 12 ? 1 : lv < 15 ? 2 : 3
    function draw(g, x, y, d, now, level, owner, low=false) {
        const t=now/1000, flash=Math.max(0,1-(now-(owner.ascensionAt ?? -1e6))/950)
        const k=1-Math.exp(-Math.max(0,Math.min(100,now-(owner.threadTime??now)))/145)
        owner.threadTime=now
        for (const key of ['x','y']) {
            const v=Math.max(-1,Math.min(1,(owner['v'+key]||0)/.125))
            const field='thread'+key
            owner[field]=(owner[field]||0)*(1-k)+v*k
        }
        g.save()
        g.translate(x-Math.cos((owner.dir??2)*Math.PI/4)*d*.07,y)
        g.scale(d,d)
        g.globalCompositeOperation='lighter'
        const alpha=.09+.018*level+.2*flash
        const glow=g.createRadialGradient(0,0,0,0,0,.36+.024*level)
        glow.addColorStop(0,'rgba(255,246,206,'+alpha+')')
        glow.addColorStop(1,'rgba(165,192,255,0)')
        g.fillStyle=glow;g.fillRect(-1,-1,2,2)
        if(level>=6){
            g.fillStyle='#ffe4ab'
            for(let i=0;i<level+2;i++){
                const life=(t*.46+i*.618)%1
                g.globalAlpha=Math.sin(life*Math.PI)*.85
                g.fillRect(Math.sin(i*7.1+t*.5)*(.24+.2*life),.38-life*1.3,.016,.021)
            }
        }
        const n=low?14:26
        g.lineCap='round';g.lineJoin='round'
        for(let j=0;j<pairs(level);j++)for(const s of [-1,1]){
            const phase=t*(1.95+j*.27)+j*1.7+s*.4
            g.beginPath()
            for(let i=0;i<=n;i++){
                const u=i/n,tail=u*u,flutter=Math.sin(phase-7*u)
                const spread=(1+flash*.18)*(.87+.065*((level-9)%3)+.04*j)*[1.02,1.29,.88][j]
                const xx=s*(.075+u*spread+.13*u*flutter)-.54*tail*owner.threadx
                const yy=-Math.sin(u*Math.PI)*(1+.15*((level-9)%3))*[.63,.3,.12][j]+u*[-.77,-.15,.46][j]+.17*u*Math.sin(phase-8*u+1)-.48*tail*owner.thready
                if(!i)g.moveTo(xx,yy)
                else g.lineTo(xx,yy)
            }
            const gradient=g.createLinearGradient(0,0,s*1.18,[-.77,-.15,.46][j])
            gradient.addColorStop(0,'#ffe5ab');gradient.addColorStop(.45,'#fffdf5');gradient.addColorStop(.78,'#bcdcff');gradient.addColorStop(1,'rgba(142,188,255,0)')
            g.strokeStyle=gradient
            if(!low){g.globalAlpha=.11+.12*flash;g.lineWidth=.075;g.stroke()}
            g.globalAlpha=.32+.18*flash;g.lineWidth=.034;g.stroke()
            g.globalAlpha=.8+.2*flash;g.lineWidth=.012+.006*flash;g.stroke()
        }
        g.restore()
    }
    return {draw,pairs,enabled}
})()
