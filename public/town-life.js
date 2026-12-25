// Actores de la plaza. Todas las posiciones son los pies en el mapa de VillageArt.
globalThis.TownLife=(()=>{
    'use strict'
    const tau=Math.PI*2
    const costumes={
        engraver:['#48243a','#a23c37','#ffaa4d','#41273a','#db7856'],
        tailor:['#392058','#834caa','#ed99ff','#603223','#ffbc58'],
        weaver:['#503456','#a45183','#dc83a0','#652e2e','#ad5034'],
        child:['#793531','#db5236','#ffac48','#84442c','#f09740'],
        merchant:['#333752','#39738f','#5cc8c8','#4b2c23','#8f4e31'],
        baker:['#903f2b','#d65433','#f4ac47','#842f29','#c6522b'],
        herbalist:['#17433d','#2f8661','#9fc958','#573850','#bb5e62'],
        villager:['#533944','#b56542','#ffb263','#7c3b22','#da9539'],
        smith:['#342d3e','#43516d','#8894a6','#402433','#814135'],
        farmer:['#27463c','#528143','#c6c358','#743325','#b86032'],
        courier:['#30345b','#5556ae','#9aabff','#75453e','#dfab54'],
        ranger:['#1b3533','#2b7460','#90b570','#583828','#b78341']
    }
    const ink='#2c202d',cream='#fff1bd',skin='#f9b371',dark='#a8543f',brass='#d78a3c'
    const sheets=new Map()
    function knightSheet(stage) {
        if(!sheets.has(stage)){
            const img=new Image()
            img.decoding='async'
            img.src=sheetOf(stage)
            sheets.set(stage,img)
        }
        return sheets.get(stage)
    }
    function ellipse(g,x,y,rx,ry,fill) {
        g.fillStyle=fill
        g.beginPath()
        g.ellipse(x,y,rx,ry,0,0,tau)
        g.fill()
    }
    // Pintar cada cuadro una sola vez. Nunca se altera el atlas del jugador.
    const uniforms=new Map()
    const dyes={
        guard:['17152c','21355b','316089','438fa9','72cdd4','bfefec'],
        apprentice:['21162e','42304d','6c467c','966392','cc87a8','ecd3de'],
        phoenix:['310e24','77122c','cd2924','ff651e','ffba36','fff1a2']
    }
    const dyeRamps=Object.fromEntries(Object.entries(dyes).map(([role,ramp])=>[role,ramp.map(s=>parseInt(s,16))]))
    function uniform(img,role,frame,row){
        const key=role+':'+row+':'+frame
        if(uniforms.has(key))return uniforms.get(key)
        const c=document.createElement('canvas')
        c.width=84;c.height=78
        const a=c.getContext('2d',{willReadFrequently:true})
        a.drawImage(img,frame*84,row*78,84,78,0,0,84,78)
        const pix=a.getImageData(0,0,84,78),v=pix.data
        const ramp=dyeRamps[role]||dyeRamps.guard
        for(let i=0;i<v.length;i+=4)if(v[i+3]){
            const lum=(v[i]*3+v[i+1]*5+v[i+2]*2)/10
            const rgb=ramp[Math.min(5,Math.floor(lum/43))]
            v[i]=rgb>>16;v[i+1]=(rgb>>8)&255;v[i+2]=rgb&255
        }
        a.putImageData(pix,0,0)
        uniforms.set(key,c)
        return c
    }
    function knight(g,p,t,equip) {
        const hero=p.role==='paladin', novice=p.role==='apprentice'
        const phoenix=p.role==='phoenix'
        const beat=t%38
        const flex=phoenix?Math.max(0,Math.min(1,(beat-12)*2,(16-beat)*2)):0
        const stage=hero?equip.stage:phoenix?5:novice?0:2
        const img=knightSheet(stage), dir=hero?p.dir:phoenix?(beat>=8&&beat<12?1:beat>=16&&beat<18?7:0):p.moving?(p.face===1?0:4):p.face===1?1:3
        const d=hero?34:phoenix?30:novice?25:29, h=Math.round(d*1.35), w=Math.round(h*84/78)
        ellipse(g,0,phoenix?-1:1,d*.34,d*.085,'#2912327f')
        if(hero) {
            g.lineWidth=1
            g.strokeStyle='#45241e'
            g.beginPath();g.ellipse(0,.5,12,4.1,0,0,tau);g.stroke()
            g.strokeStyle='#ffd66c'
            g.beginPath();g.ellipse(0,0,11.8,3.8,0,0,tau);g.stroke()
            if(equip.wings)drawWings(g,0,-h*.43,d,lookWingsMax(),t,dir)
        }
        if(phoenix){
            drawHeroRing(0,0,d/SPRITE_ZOOM,t*1000,.65,0,g)
            drawEnergyAura(0,0,d,auraScale(6),AURA_COLORS.HOLY,t,0,g)
            g.save()
            g.scale(.90+.07*flex,1)
            drawWings(g,0,-h*.43,d*(.72+.04*flex),lookWingsMax(),t,2)
            g.restore()
            for(let i=0;i<4;i++){
                const q=(t*.56+i/4)%1
                g.fillStyle=i%2?'#ffd359':'#ff6924'
                g.fillRect(Math.round(Math.sin(i*15+q)*15),-Math.round(q*21),1,1)
            }
        }
        const frame= Math.floor(p.moving?p.walk/4.5:t*1000/110)%8
        if(img.complete&&img.naturalWidth){
            if(hero)g.drawImage(img,frame*84,(dir+(p.moving?8:0))*78,84,78,-Math.round(w/2),-Math.round(h*.81),w,h)
            else g.drawImage(uniform(img,p.role,frame,dir+(p.moving?8:0)),-Math.round(w/2),-Math.round(h*(phoenix ? .77 : .81)),w,h)
        }else{
            // También hay un personaje visible si el atlas se demora.
            villager(g,{role:'courier',face:1,walk:0},t,false)
        }
        if(hero) {
            const y=-Math.round(h*.58+6+Math.sin(t*4))
            for(const [i,col] of [[0,ink],[1,'#fff1b2'],[2,'#ffbf3d']]){
                g.fillStyle=col
                for(let j=0;j<4-i;j++)g.fillRect(-4+i+j,y+i+j,9-2*(i+j),2)
            }
        }
    }
    // Capas alineadas a los pies. Los cuadros se comparten entre ambas direcciones.
    const neighbors=new Map()
    function neighborFrame(role,step,blink,wave){
        const id=[role,step,blink,wave].join('/')
        if(neighbors.has(id))return neighbors.get(id)
        const c=document.createElement('canvas')
        c.width=36;c.height=40
        const g=c.getContext('2d')
        g.translate(18,40)
        const [l,m,h,r,a]=costumes[role]||costumes.villager
        const dress=['weaver','baker','herbalist','tailor'].includes(role)
        const apron=role==='smith'||role==='baker'
        const colors={k:'#24192c',l,m,h,r,a,b:'#673638',u:'#a45835',g:'#e39946',w:'#fff2bb',
            t:'#d57a52',s:'#ffc081',e:blink?'#d57a52':'#281933',v:'#412736',p:'#a7b7ca',f:'#69778e',n:'#86b644'}
        function stamp(x,y,...rows){
            rows.forEach((row,j)=>{
                for(let i=0;i<row.length;i++)if(row[i]!=='.'){
                    g.fillStyle=colors[row[i]]
                    g.fillRect(x+i,y+j,1,1)
                }
            })
        }
        const stride=[0,2,3,2,0,-2,-3,-2][step], rise=step%4===2?1:0
        for(const side of [1,-1]){
            const x=side*3+side*stride, y=(step===1||step===3)&&side===1||(step===5||step===7)&&side===-1?-2:0
            stamp(x-2,-8+y,'kvvvk','kvvbk','kvbbk','kbugk','kbbuk','kvbuk','kvbuugk','.kkkkkk')
        }
        g.translate(0,-rise)
        if(['merchant','courier'].includes(role))
            stamp(-11,-22,'.kkkkkk','kwggugk','kgggugk','.kbbbk','kuggguk','kubbbuk','kgguguk','kubgbuk','kbbbbbk','.kkkkk')
        if(dress||role==='ranger')stamp(-9,-25,'...kkkkk','..kmlmlk','..klmllk','.klmlllk','.kmllllk','kmlllllk','klllllk','kllkkk','.kk')
        stamp(-7,-21,'....kkkkkk','..kkllwwllkk','.klmmhwwwmmhk','klmmmlhwhmmmhk','klmmlmlgmmmhhk','.klllmmlmmhhk','..kllmmlmmmhk','..kllmmmhmhk','..kllmmmhmhk','..kllmlmmhmk','.klmlmlmmhmhk','.klmlmlmmmhmk','klmllmlhmmhmhk','klmmhmmhmmhhhk','.kkkkkkkkkkkk')
        if(dress)stamp(-8,-11,'..klmlmlmmmhmlk','..klmlmlmmmhmlk','.klmlmmlmmmhmmhk','.klmlmmlmmmhmmhk','klmmlmmlhmmhmmmhk','klhhmmhhmmhhmmhhk','.kkkkkkkkkkkkkkk')
        if(apron)stamp(-3,-18,role==='baker'?'w.....w':'u.....u',...Array(10).fill(role==='baker'?'gwwwwwwg':'buuugugb'))
        stamp(-5,-13,'kbbbbbuggbbk','kvvvuugkwubk','.kkkkkggkkk')
        for(const side of [1,-1]){
            const x=side===1?5-stride:-8+stride,y=side===1&&wave?-4:0
            stamp(x,-18+y,'.kkk','klmhk','klmhk','klmmk','klmk','kugk','kbuk','ktssk','.ktwk','..kk')
        }
        if(dress)stamp(-8,-31,'.kkk','krark','kaark','krrrk','.kkk')
        stamp(-6,-31,'....kkkkkk','..kkraaaark','.kraaaagaar k'.replace(' ',''),'kraaarraaaark','kraarrssrassk','krrartsssrswk','krarrtsksstkk','krrtstsesssek','.krtstses ssek'.replace(' ',''),'.krrtts sssswk'.replace(' ',''),'..krrttsssstk','...kkbttbttk','.....kbbttk','......kkkk')
        if(role==='smith'||role==='farmer')stamp(-2,-22,'krtttrrrk','kraarrrak','.krrraark','..krar rk'.replace(' ',''),'...kkk')
        if(role==='farmer'||role==='merchant')stamp(-9,-34,'......kkkkkk','.....kggwwwgk','....kugggggggk','....kmmmmmmmhk','..kkggggggggggkk','kuggwwwwwwwwgggggk','.kkkkkkkuuuuuukkk')
        if(dress||role==='ranger')stamp(-7,-31,'....khhhhhhk','..khmmlllllmk','.khmlk','khmlk','kmlk','klk','kgk','.kw')
        if(role==='child'||role==='courier')stamp(-10,-29,'....klmmmhhhhhhhk','..kkmmlllllmmmmmk','.kmmlk','kmlk','klk')
        if(role==='smith')stamp(-12,-23,'.kkkkkkkk','kppwwpppfk','kffpppfffk','.kkkugkkk','....bu','....bu','....bu','....bu','....bu','....bu','....bk')
        if(role==='baker'||role==='herbalist'){
            const fruit=role==='baker'?'g':'n'
            stamp(3,-16,'....k','..k.'+fruit+fruit+'.k','.k'+fruit+fruit+fruit+fruit+'k'+fruit+fruit+'k','kggwwgggggk','.kubububuk','.kbugugubk','..kbbbbbk','...kkkkk')
        }
        neighbors.set(id,c)
        return c
    }
    function villager(g,p,t,talk){
        const step=p.moving?Math.floor(p.walk/1.55)%8:0
        const frame=neighborFrame(p.role,step,(t*1.17+p.x*.1)%4<.12,!!talk&&Math.sin(t*7)>0)
        // Altura visible con sombrero incluida. El héroe ocupa unos 26 px.
        const size=p.role==='child'?18:['merchant','farmer','tailor','weaver','herbalist','baker'].includes(p.role)?24:25
        ellipse(g,0,.6,size*.22,1.7,'#23132e69')
        g.save()
        g.scale(p.face,1)
        g.drawImage(frame,-Math.round(size/2),-Math.round(size*40/36),size,Math.round(size*40/36))
        g.restore()
    }
    function cat(g,p,t) {
        const f=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
        const k=p.moving?Math.round(Math.sin(p.walk)):0
        ellipse(g,0,0,5,1.5,'#24142b6e')
        g.scale(p.face,1)
        f(ink,-4,-6,8,5);f(ink,-3-k,-2,2,3);f(ink,2+k,-2,2,3)
        f('#d77426',-4,-5,7,3);f('#ffba45',-3,-6,5,2)
        f(ink,0,-9,6,6);f('#ee9031',1,-8,5,4);f(ink,1,-10,1,2);f(ink,5,-10,1,2)
        f(cream,3,-5,3,2);f(ink,4,-7,1,1);f('#e0832e',-6,-6,3,2)
        f('#e0832e',-7,-8+Math.round(Math.sin(t*4)),2,4)
    }
    function gate(g,t) {
        // Brillos del umbral y hojas que suben por el arco.
        const {x,y}=VillageArt.PORTAL
        g.save();g.translate(x,y)
        for(let i=0;i<20;i++) {
            const f=(i*.618+t*.29)%1
            g.fillStyle=i%3===0?'#e6ffbf':'#72ffef'
            g.globalAlpha=Math.sin(Math.PI*f)*.9
            const x=Math.round(13*Math.sin(i*7.45+t*1.4)),y=-Math.floor(44*f)-3
            g.fillRect(x,y,1,2)
            if(!(i%5))g.fillRect(x-1,y,3,1)
        }
        g.restore()
    }
    // Preparar los cuadros que aparecerán durante el paseo, de a pocos,
    // fuera del dibujo. No bloquear la puerta ni cargar todo en un fotograma.
    function prepare(model,eq) {
        let cancelled=false, scheduled=0, tasks=[]
        const idle=typeof requestIdleCallback==='function'
        const cancel=()=>{
            cancelled=true
            if(scheduled) {
                if(idle)cancelIdleCallback(scheduled)
                else clearTimeout(scheduled)
            }
            tasks.length=0
        }
        function enqueue(run) {
            if(cancelled)return
            tasks.push(run)
            if(!scheduled)schedule()
        }
        function schedule() {
            if(cancelled||!tasks.length)return
            const work=deadline=>{
                scheduled=0
                if(cancelled)return
                const start=performance.now()
                let n=0
                while(tasks.length && n<3 &&
                      (!n || performance.now()-start<2 && (!deadline||deadline.timeRemaining()>1))) {
                    tasks.shift()()
                    n++
                }
                schedule()
            }
            scheduled=idle?requestIdleCallback(work,{timeout:400}):setTimeout(()=>work(null),45)
        }
        // Priorizar reposo y parpadeo antes de llenar las poses de movimiento.
        for(const person of model.people) {
            if(!costumes[person.role])continue
            for(const blink of [false,true])for(const wave of [false,true])
                enqueue(()=>neighborFrame(person.role,0,blink,wave))
        }
        for(const person of model.people) {
            if(!costumes[person.role]||!person.way.length)continue
            for(let step=1;step<8;step++)for(const blink of [false,true])
                enqueue(()=>neighborFrame(person.role,step,blink,false))
        }
        for(const [role,stage,rows] of [
            ['phoenix',5,[0,1,7]],['guard',2,[1]],['sentry',2,[3]],['apprentice',0,[1,3,8,12]]
        ]) {
            const img=knightSheet(stage)
            const fill=()=>{
                if(!img.naturalWidth)return
                for(const row of rows)for(let frame=0;frame<8;frame++)
                    enqueue(()=>uniform(img,role,frame,row))
            }
            if(img.complete)fill()
            else img.addEventListener('load',fill,{once:true})
        }
        knightSheet(eq.stage)
        return cancel
    }
    function draw(g,model,camera,t,eq,speaker) {
        const art=VillageArt, base=art.scene()
        g.imageSmoothingEnabled=true
        g.imageSmoothingQuality='low'
        g.setTransform(camera.scale,0,0,camera.scale,Math.round(-camera.x*camera.scale),Math.round(-camera.y*camera.scale))
        if(base)g.drawImage(base,0,0,art.W,art.H)
        else art.draw(g,0,{playable:true})
        g.imageSmoothingEnabled=false // personajes y efectos conservan su pixel art
        art.ambient(g,t,{lights:eq.lights})
        gate(g,t)
        if(model.goal){
            const d=model.goal
            g.strokeStyle='#ffdf78';g.lineWidth=1
            g.beginPath();g.ellipse(d.x,d.y,6+Math.sin(t*5),3,0,0,tau);g.stroke()
        }
        const sorted=model.people.concat(model.player).sort((a,b)=>a.y-b.y)
        for(const p of sorted) {
            if(p.x<camera.x-32||p.x>camera.x+g.canvas.width/camera.scale+32||
                p.y<camera.y-5||p.y>camera.y+g.canvas.height/camera.scale+45)continue
            g.save();g.translate(Math.round(p.x*2)/2,Math.round(p.y*2)/2)
            if(['paladin','phoenix','guard','sentry','apprentice'].includes(p.role))knight(g,p,t,eq)
            else if(p.role==='cat')cat(g,p,t)
            else villager(g,p,t,speaker===p)
            g.restore()
        }
        g.setTransform(1,0,0,1,0,0)
    }
    // El fondo del lobby se hornea con el mismo suelo, elenco y portal del
    // Pueblo jugable; no vuelve a simular la plaza ni a dibujar sus actores
    // cada fotograma del menú.
    async function lobbyFrames(lights, count=4, frameMs=220) {
        const art=VillageArt, model=TownWorld.world('center')
        const eq={stage:0,wings:false,lights}
        const ready=img=>img.decode?img.decode().catch(()=>{}):img.complete?Promise.resolve():new Promise(resolve=>{
            img.addEventListener('load',resolve,{once:true})
            img.addEventListener('error',resolve,{once:true})
        })
        await Promise.all([art.prepare(),...[0,2,5].map(stage=>ready(knightSheet(stage)))])
        const frames=[]
        for(let phase=0;phase<count;phase++){
            // Ceder el hilo de UI entre composiciones. Las poses de pie y
            // efectos animan el fondo sin mover los pies al repetir el ciclo.
            await new Promise(resolve=>setTimeout(resolve,0))
            const c=document.createElement('canvas')
            c.width=art.W*2;c.height=art.H*2
            draw(c.getContext('2d'),model,{x:0,y:0,scale:2},phase*frameMs/1000,eq)
            frames.push(c)
        }
        return frames
    }
    return {draw,knightSheet,prepare,lobbyFrames}
})()
