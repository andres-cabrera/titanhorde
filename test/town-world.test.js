'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {world, exits, distance, clear, camera} = require('../public/town-world')
const {canWalk,PLAZA,W,H} = require('../public/village-art')

function arrive(model, fps = 60) {
    for(let i=0;i<fps*10;i++){
        const outcome=model.tick(1/fps)
        assert.ok(canWalk(model.player.x,model.player.y))
        if(outcome)return outcome
    }
    assert.fail('No llegó a su destino')
}

test('Pueblo · la plaza arranca en el centro y cada salida se anuncia una sola vez',()=>{
    for(const fps of [15,30,60,120]){
        const model=world()
        assert.equal(distance(model.player,PLAZA),0)
        for(const key of ['portal','meadow','portal']) {
            model.travel(key)
            assert.equal(arrive(model,fps),key)
            assert.ok(distance(model.player,exits[key])<16)
            for(let i=0;i<90;i++)assert.equal(model.tick(1/fps),null)
            model.travel(key)
            assert.equal(arrive(model,fps),key)
        }
    }
})
test('Pueblo · se puede hablar con cada vecino y dejarle sitio frente al Paladín',()=>{
    for(const {role} of world().people){
        const model=world(), p=model.people.find(p=>p.role===role)
        model.go(p,p)
        assert.equal(arrive(model),'talk',role)
        assert.equal(model.focus,p)
        assert.ok(distance(model.player,p)>18 && distance(model.player,p)<26,role)
        assert.ok(clear(model.player,p),role)
        assert.equal(model.goal,undefined)
        model.tick(.1,1,0)
        assert.equal(model.focus,null)
    }
})
test('Pueblo · el teclado interrumpe el trayecto y los puestos no se atraviesan',()=>{
    const model=world()
    model.travel('portal')
    model.tick(.03,-1,0)
    assert.equal(model.goal,undefined)
    assert.ok(model.player.x<PLAZA.x)
    model.go({x:199,y:148})
    for(let i=0;i<360;i++) {
        model.tick(1/60)
        assert.ok(canWalk(model.player.x,model.player.y))
    }
    assert.equal(model.goal,undefined)
    assert.ok(distance(model.player,{x:199,y:148})<26)
    model.travel('portal')
    assert.equal(arrive(model),'portal')
})
test('Pueblo · las rutas de los vecinos respetan el decorado durante 3 minutos',()=>{
    const model=world()
    for(let i=0;i<3600;i++){
        assert.equal(model.tick(.05),null)
        for(const p of model.people)assert.ok(canWalk(p.x,p.y),p.role)
    }
    assert.equal(distance(model.player,PLAZA),0)
})
test('Pueblo · la cámara mantiene al jugador en cuadro sin descubrir los bordes del mapa',()=>{
    for(const [w,h] of [[354,574],[384,814],[1920,1080],[1080,1080],[2560,1080]]){
        for(const p of [PLAZA,exits.portal,exits.meadow,{x:25,y:182},{x:495,y:185}]) {
            const c=camera(w,h,p)
            assert.ok(c.x>=0&&c.y>=0)
            assert.ok(c.x+w/c.scale<=W+.001&&c.y+h/c.scale<=H+.001)
            assert.ok(p.x>=c.x&&p.y>=c.y&&p.x<=c.x+w/c.scale&&p.y<=c.y+h/c.scale)
        }
    }
})

test('Pueblo · un segundo de avance conserva la distancia incluso con dos cuadros visibles',()=>{
    for(const fps of [2,3,5,10,15,30,60,90,120]){
        const model=world()
        for(let i=0;i<fps;i++)model.tick(1/fps,0,1)
        assert.ok(Math.abs(model.player.y-PLAZA.y-64)<.001)
        assert.ok(Math.abs(model.time-1)<.001)
        model.travel('meadow')
        assert.equal(arrive(model,fps),'meadow')
    }
})
test('Pueblo · un cuadro largo se detiene al llegar al umbral, sin atravesarlo',()=>{
    const model=world()
    model.travel('portal')
    assert.equal(model.tick(1),null)
    assert.equal(model.tick(.9),'portal')
    assert.ok(model.player.y>exits.portal.y)
    assert.equal(model.tick(1),null)
})

test('Regresar al Pueblo permite caminar sin reabrir el destino',()=>{
    for(const key of ['portal','meadow']){
        const m=world(key)
        assert.ok(canWalk(m.player.x,m.player.y,3))
        assert.equal(distance(m.player, exits[key]),30)
        for(let i=0;i<120;i++)assert.equal(m.tick(1/60),null)
        m.travel(key)
        assert.equal(arrive(m),key)
    }
})
