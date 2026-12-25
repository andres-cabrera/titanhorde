// La plaza es un espacio de exploración. No consume tiempo, niveles ni azar de Praderas.
;(function(root, factory) {
    if (typeof module==='object' && module.exports) module.exports=factory(require('./village-art'))
    else root.TownWorld=factory(root.VillageArt)
})(globalThis, function(art) {
    'use strict'
    const exits={portal:art.PORTAL, meadow:{x:260,y:326}}
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
    const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
    const point=([x,y])=>({x,y})
    const radius=3
    const safe=(x,y)=>art.canWalk(x,y,radius)
    const clear=(a,b)=>{
        const count=Math.ceil(distance(a,b)/1.9)
        for(let i=1;i<=count;i++) {
            if(!safe(a.x+(b.x-a.x)*i/count,a.y+(b.y-a.y)*i/count))return false
        }
        return true
    }
    // Una cuadrícula compartida para clics y toques. La ruta hasta una casa o el
    // pozo termina en el lugar accesible más cercano, sin atravesar una esquina.
    const step=5,cols=art.W/step,rows=art.H/step
    let cells
    function path(a,b) {
        if(!Number.isFinite(b.x+b.y))return []
        if(clear(a,b))return [b]
        if(!cells) {
            cells=Array.from({length:cols*rows},(_,i)=>{
                const x=i%cols*step, y=Math.floor(i/cols)*step
                return safe(x,y)?{x,y}:null
            })
        }
        const x=Math.round(a.x/step), y=Math.round(a.y/step)
        let first=-1, near=Infinity
        for(let i=x-2;i<=x+2;i++)for(let j=y-2;j<=y+2;j++){
            const n=i+j*cols, p=cells[n]
            if(p && distance(a,p)<near && clear(a,p)){first=n;near=distance(a,p)}
        }
        if(first<0)return []
        const prev=new Int16Array(cells.length).fill(-1), todo=[first]
        let best=first, d=distance(cells[first],b)
        prev[first]=first
        for(let j=0;j<todo.length && d>step*.71;j++) {
            const n=todo[j], from=cells[n]
            for(const other of [n+1,n-1,n+cols,n-cols]) {
                if(prev[other]!==-1||!cells[other]||!clear(from,cells[other]))continue
                prev[other]=n
                todo.push(other)
                const gap=distance(cells[other],b)
                if(gap<d){d=gap;best=other}
            }
        }
        const reversed=[]
        if(d>0 && d<=step*2 && clear(cells[best],b))reversed.push(b)
        for(let n=best;;n=prev[n]) {
            reversed.push(cells[n])
            if(n===first)break
        }
        const way=[]
        let from=a
        for(let i=reversed.length-1;i>=0;){
            let k=i
            while(k>0 && clear(from,reversed[k-1]))k--
            from=reversed[k]
            way.push(from)
            i=k-1
        }
        return way
    }
    function camera(w,h,player) {
        const scale=Math.max(w/art.W,h/art.H,Math.min(w/318,h/282))
        const halfW=w/(2*scale), halfH=h/(2*scale)
        return {scale, x:clamp(player.x-halfW,0,Math.max(0,art.W-2*halfW)),
            y:clamp(player.y-halfH,0,Math.max(0,art.H-2*halfH))}
    }
    function world(arrival='center') {
        const start=arrival==='portal'?{x:260,y:121}:arrival==='meadow'?{x:260,y:296}:art.PLAZA
        const player={x:start.x,y:start.y,dir:2,walk:0,moving:false,role:'paladin'}
        const people=[]
        function cast(role,x,y,route,speed=15,face=1) {
            const way=route?.map(point) || []
            people.push({role,x,y,way,speed,face,index:0,inc:1,rest:0,walk:0,moving:false})
        }
        cast('phoenix',360,190,null,0,1)
        cast('engraver',340,216,null,0,1)
        cast('tailor',375,220,null,0,-1)
        cast('guard',242,105,null,0,1)
        cast('sentry',278,105,null,0,-1)
        cast('baker',330,167,null,0,-1)
        cast('herbalist',195,246,null,0,1)
        cast('weaver',193,174,null,0,1)
        cast('child',210,177,[[210,177],[235,188],[241,206],[222,198],[210,177]],17,-1)
        cast('merchant',225,182,art.routes.merchant,17)
        cast('apprentice',276,161,art.routes.apprentice,20,-1)
        cast('villager',138,184,art.routes.villager,15,-1)
        cast('smith',384,191,art.routes.smith,12)
        cast('courier',260,247,art.routes.courier,25)
        cast('farmer',150,160,null,0,1)
        cast('ranger',279,303,null,0,-1)
        cast('cat',286,187,[[286,187],[302,192],[322,187],[341,180]],14)
        // Cada vecino se incorpora en el extremo de su propio tramo de calle.
        for(const p of people)if(p.way.length) {
            let nearest=0
            for(let i=1;i<p.way.length;i++)if(distance(p,p.way[i])<distance(p,p.way[nearest]))nearest=i
            p.inc=nearest===p.way.length-1?-1:1
            p.index=nearest+p.inc
            if(p.role==='child'){p.index=1;p.rest=5}
            if(p.role==='merchant')p.index=3
            if(p.role==='courier'){p.index=0;p.inc=-1}
        }
        let route=[],wanted=null,ignore=null,clock=0,focus=null
        const nearest=(r=23)=>people.filter(p=>distance(p,player)<r&&clear(player,p)).sort((a,b)=>distance(a,player)-distance(b,player))[0]
        // Buscar sitio a un lado del vecino. La proximidad por sí sola no
        // alcanza para conversar si hay una pared o un puesto de por medio.
        const beside=p=>distance(player,p)<26 && clear(player,p)
        function meeting(person){
            let best=null,cost=Infinity
            for(let i=0;i<12;i++) {
                const theta=i*Math.PI/6
                const x=person.x+22*Math.cos(theta), y=person.y+22*Math.sin(theta)
                const q={x,y}
                if(!safe(x,y)||!clear(person,q)||Object.values(exits).some(e=>distance(e,q)<17))continue
                const crowd=people.reduce((sum,p)=>sum+Math.max(0,19-distance(p,q)),0)
                const score=distance(player,q)+Math.abs(y-person.y)*.6+crowd*4+(clear(player,q)?0:28)
                if(score<cost){best=q;cost=score}
            }
            return best||person
        }
        function go(pos,person=null) {
            route=path(player,person?meeting(person):pos)
            wanted=person
            focus=null
        }
        function face(p) {
            player.dir=(Math.round(Math.atan2(p.y-player.y,p.x-player.x)*4/Math.PI)+8)%8
            if(Math.abs(p.x-player.x)>2)p.face=Math.sign(player.x-p.x)
        }
        function cancel(){route=[]; wanted=null}
        function stepNpc(p,dt) {
            const near=distance(p,player)<21
            p.moving=false
            if(near || p===focus || p===wanted) {
                if(Math.abs(player.x-p.x)>2)p.face=Math.sign(player.x-p.x)
                return
            }
            if(!p.way.length)return
            if(p.rest>0){p.rest-=dt;return}
            const q=p.way[p.index], d=distance(p,q), stride=dt*p.speed
            if(d<=stride) {
                p.x=q.x;p.y=q.y
                if(!p.index||p.index===p.way.length-1){
                    p.inc*=-1;p.rest=p.role==='child'?4:2.5
                }
                p.index+=p.inc
                return
            }
            if(Math.abs(q.x-p.x)>1)p.face=Math.sign(q.x-p.x)
            p.x+=(q.x-p.x)*stride/d
            p.y+=(q.y-p.y)*stride/d
            p.walk+=stride
            p.moving=true
        }
        function tick(elapsed,dx=0,dy=0,still=false) {
            // Solo se reinicia el reloj al pausar. Los cuadros lentos se
            // fraccionan para no perder distancia ni saltarse una interacción.
            const t=Math.min(1,Math.max(0,elapsed))
            const n=Math.max(1,Math.ceil(t*60))
            for(let i=0;i<n;i++){
                const event=step(t/n,dx,dy,still)
                if(event)return event
            }
            return null
        }
        function step(dt,dx,dy,still) {
            clock+=dt
            let speed=Math.hypot(dx,dy)
            if(speed>.01){cancel();focus=null}
            else if(route.length) {
                const to=route[0]
                dx=to.x-player.x;dy=to.y-player.y
                speed=Math.hypot(dx,dy)
                if(speed<=.01){route.shift();speed=0}
            }
            const old={x:player.x,y:player.y}
            if(speed>.01) {
                const travel=Math.min(dt*64,route.length?speed:dt*64*Math.min(1,speed))
                const steps=Math.ceil(travel/1.8)
                for(let i=0;i<steps;i++) {
                    const x=player.x+dx*travel/(speed*steps), y=player.y+dy*travel/(speed*steps)
                    if(safe(x,y)){player.x=x;player.y=y}
                    else if(safe(x,player.y))player.x=x
                    else if(safe(player.x,y))player.y=y
                }
                if(route.length && distance(player,route[0])<.01)route.shift()
                player.dir=(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8
            }
            const stride=distance(player,old)
            player.moving=stride>.005
            player.walk+=stride
            if(!still)for(const p of people)stepNpc(p,dt)
            if(ignore && distance(player,exits[ignore])>27)ignore=null
            if(wanted && (!route.length||distance(player,wanted)<15) && beside(wanted)){
                face(wanted);focus=wanted;cancel();return 'talk'
            }
            if(!route.length)wanted=null
            for(const [key,p] of Object.entries(exits)) {
                if(key!==ignore && distance(player,p)<16){cancel();ignore=key;return key}
            }
            return null
        }
        return {player,people,nearest,tick,go,cancel,
            travel(key){if(ignore===key)ignore=null;go(exits[key])},talk(p){cancel();focus=p;if(p)face(p)},
            get focus(){return focus},get time(){return clock},get goal(){return route.at(-1)}}
    }
    return {world,exits,camera,distance,path,clear}
})
