// Sculpted poses in native source resolution. All lengths in the arena stay in units of 1/112.
const ABCRig=(()=>{
const {sin,cos,PI,min,max,abs,floor}=Math,rad=PI/180
const clamp=x=>max(0,min(1,x))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
// Keyed exposures start with a planted sole. Both feet touch on each transfer.
// The swing foot lifts only after the load passes to the other leg.
function step(s) {
 s-=floor(s)
 if(s<.57)return {reach:1-2*s/.57,clear:0,knee:0}
 const t=(s-.57)/.43
 return {reach:2*smooth(t)-1,clear:sin(t*PI)**1.6,knee:sin(t*PI)*(1.4-t)}
}
function motion(id,phase,mode,v,u){
 const z=phase-1, rear=v>2,side=v===1||v===2,rest=[0,1,9,3,4][v]
 const charge=rear?15:v===0?12:v===1&&id!=='b'?2:6
 const x={k:rest,dx:0,lift:0,twist:0,angle:[0,0],elbow:[0,0],legs:[0,0],bend:[0,0],
   rise:[0,0],crown:0,glow:0,flap:0,tail:0,swing:0,turn:false}
 const wind=smooth((u-.04)/.72),recover=smooth((u-.26)/.73)
 const power=1-recover
 const arm=(l,r,a=0,b=0)=>{x.angle=[l,r];x.elbow=[a,b]}
 switch(mode){
 case 0:{
    // A slow breath in the chest only. The helmet, pelvis and shoulders stay aligned.
    const inhale=u<.37?smooth(u/.37):1-smooth((u-.37)/.53)
    x.lift=-inhale*(id==='b'?1.05:.72)
    x.glow=.08+inhale*.14
    x.swing=sin(2*PI*u)*.45
    x.tail=inhale*.85
    break
 }
 case 1:{
    const a=step(u),b=step(u+.5),yaw=[0,.62,.92,.56,0][v]
    const s=[a,b],swing=a.reach,weight=max(a.clear,b.clear)
    for(let i=0;i<2;i++){
       const foot=s[i]
       x.legs[i]=-(foot.reach*yaw*7.4+foot.knee*2.2)
       x.bend[i]=foot.knee*(2+yaw*7)
       x.rise[i]=foot.clear*(id==='b'?4.1:3.4)
    }
    // A heel strike compresses the chest briefly. Never add a horizontal sway.
    const landing=(u*2)%1
    x.lift=(1-smooth(landing/.40))*.66-.34*weight
    const pendulum=swing*yaw*5.6
    arm(pendulum,-pendulum,-2.3*b.clear,2.3*a.clear)
    x.flap=-swing*1.7
    x.crown=-x.lift*.5
    x.tail=weight*1.5
    x.swing=sin(2*PI*(u-.13))*.8
    x.glow=.18
    break
 }
 case 2:
    x.k=rear||u<.2?rest:7
    x.dx=side?-1.55*wind:0
    x.twist=-(side?4:2.5)*wind
    x.lift=wind*.95
    if(rear)arm(15*wind,1.4*wind,5*wind)
    else arm(-4*wind,5*wind,3*wind,-4*wind)
    x.glow=wind;x.crown=-wind
    break
 case 3:
    x.k=u<.47?(rear?4:0):rear?14:5
    if(u<.47){
       const dip=smooth(u/.42)
       x.lift=1.65*dip;arm(-5*dip,5*dip,-3*dip,3*dip)
    }else{
       const open=smooth((u-.47)/.37)
       x.lift=-1.05*open;arm(5*open,-5*open,2*open,-2*open)
    }
    x.crown=-wind;x.glow=wind
    break
 case 4:{
    // A single hard drive from the shoulder. No mirrored mid-charge frame.
    const drive=smooth(u/.24)-smooth((u-.64)/.36)*.65
    x.k=charge;x.twist=side?1.45*drive:0;x.lift=.88*drive
    x.tail=3*drive;x.flap=-2*drive
    arm(2*drive,-2*drive,-drive,drive)
    x.glow=.87-.36*u
    break
 }
 case 5:
    x.k=u>.83||rear?rest:v===0?(u<.36?7:0):13
    x.dx=side?1.5*power:0
    x.lift=1.5*power
    x.twist=(side?3.6:2)*power
    if(rear)arm(-8*power,-2*power,5*power)
    else arm(-2*power,-5*power,2*power,4*power)
    x.glow=power;x.swing=.8*power
    break
 case 6:
    x.k=rear||u>.81?rest:8
    if(rear)arm(8*power,-8*power)
    x.lift=power*.83;x.glow=1-u;x.crown=2*power
    break
 case 7:
    x.k=u<.09?rest:u<.59?16:17
    x.lift=u<.59?1.6*smooth(u/.58):1.15*(1-smooth((u-.59)/.2))
    x.glow=(1-u)*.55;x.crown=2*u
    break
 case 8:{
    const hold=smooth(u/.28)*(1-smooth((u-.66)/.34))
    x.k=u<.09||u>.89?rest:rear?14:5
    x.lift=-1.4*hold
    arm(-7*hold,7*hold,2*hold,-2*hold)
    x.glow=hold;x.crown=-hold;x.tail=1.7*hold
    break
 }
 case 9:
    x.k=u<.28?rest:charge
    x.lift=1.42*wind;x.dx=side?-.85*wind:0
    x.twist=(side?2:0)*wind
    arm(2*wind,-2*wind,2*wind,-2*wind)
    x.glow=wind;x.tail=wind
    break
 }
 if(id==='c'){x.angle=x.angle.map((a,i)=>a*.56+(mode<=1?(i?-3:3):0));x.elbow=x.elbow.map(a=>a*.55)}
 if(id==='b'&&mode<3){x.lift+=.48*z;x.tail+=1.1*z}
 return x
}
function rot(g,x,y,ang){g.translate(x,y);g.rotate(rad*ang);g.translate(-x,-y)}
// The halo is carried by the upper spine. Poses are indexed independently of
// the combat hitbox. Each entry describes centre, horizontal ratio and tilt.
const haloPose=[
 [60,33,1,0],[65,33,.86,-8],[72,33,.80,-24],[59,33,.86,-9],[56,33,1,0],
 [58,33,1,0],[72,35,.83,-24],[62,37,.9,-10],[56,46,1,0],
 [68,33,.91,-12],[64,33,.83,-9],[68,33,.91,-12],[56,39,1,0],[60,36,.84,-14],
 [56,33,1,0],[58,35,.81,-12],[61,45,.85,-12],[56,76,.7,-36]
]
function halo(g,texture,sheet,phase,a,mode,u){
 const h=sheet.halos[phase-1],[x,y,aspect,tilt]=haloPose[a.k]
 const fade=mode===7?1-smooth((u-.09)/.6):1
 if(!fade)return
 g.save()
 g.globalAlpha=fade
 g.translate(x+a.dx,y+a.lift*.36)
 g.rotate((tilt+a.twist)*rad)
 g.scale(aspect*1.055,1)
 g.drawImage(texture,h.sx,h.sy,h.w,h.h,-33,-33,66,66)
 g.restore()
}
function paint(g,rig,a,mode,v,phase,texture){
 const {w,h,k,id,layers,arms,bell,crest,knees,pivot:[px,py]}=rig,z=phase-1
 const scale=min((k===17?46:k===16?78:k===8?78:k===6?81:k===12?85:id==='b'?89:94)/h,97/w)
 const unit=1/scale
 const paintPart=name=>{const q=layers[name];if(q)g.drawImage(texture,q.sx,q.sy,q.w,q.h,q.x,q.y,q.w,q.h)}
 g.save()
 g.translate(56,103)
 g.scale(a.turn?-scale:scale,scale)
 g.translate(-w/2,-h)
 // The planted foot stays at the world anchor. Upper and lower limbs have independent pivots.
 for(let i=0;i<2;i++){
   g.save()
   const x=px+(i?1:-1)*w*.1
   const foot=layers['shin'+i]?.foot
   if(foot&&mode===1){
     // Cancel the vertical component of the hip and knee rotations at contact.
     const [nx,ny]=knees[i],A=a.legs[i]*rad,B=A+a.bend[i]*rad
     const dy=(nx-x)*sin(A)+(ny-py)*(cos(A)-1)+(foot[0]-nx)*sin(B)+(foot[1]-ny)*(cos(B)-1)
     g.translate(0,-dy-a.rise[i]*unit)
   }
   rot(g,x,py,a.legs[i])
   g.save();rot(g,...knees[i],a.bend[i]);paintPart('shin'+i);g.restore()
   paintPart('leg'+i);g.restore()
 }
 paintPart('low')
 g.save();rot(g,px,py,a.flap);paintPart('flap');g.restore()
 g.translate(a.dx*unit,a.lift*unit)
 rot(g,px,py,a.twist)
 if(layers.mane){
   g.save();rot(g,.49*w,.24*h,a.tail);paintPart('mane');g.restore()
 }
 if(crest){
   for(let i=0;i<3;i++){
     const j=i-1
     g.save();g.translate(j*z*1.1*unit,(a.crown-z*.45)*unit)
     rot(g,crest[0]*w/100,crest[1]*h/100,j*z*2.8)
     paintPart('crest'+i);g.restore()
   }
 }
 function arm(i){
   const b=arms[i]
   if(!b)return
   g.save();rot(g,b.x*w/100,b.y*h/100,a.angle[i])
   g.save();rot(g,b.e*w/100,b.f*h/100,a.elbow[i]);paintPart('hand'+i);g.restore()
   paintPart('arm'+i);g.restore()
 }
 const inFront=k===7||k===13||k===6
 if(!inFront){arm(0);arm(1)}
 paintPart('body')
 if(bell){
   const [cx,cy,rx,ry,bx,by,len,r]=bell,weight=r*h/100
   g.save()
   g.beginPath();g.ellipse(cx*w/100,cy*h/100,rx*w/100,ry*h/100,0,0,2*PI);g.clip()
   g.clearRect(0,0,w,h)
   g.translate(bx*w/100,by*h/100)
   const tilt=k===5?-18:k===7?-10:k===11?7:0
   const travel=min(1,(rx-1.35)*w/(7*h))
   g.rotate(rad*(tilt+travel*(phase===3?22:a.swing*(phase===2?25:15))))
   g.fillStyle='#c88a39';g.fillRect(-.48*unit,-unit,.96*unit,len*h/100+unit)
   g.translate(0,len*h/100)
   for(const [r0,col] of [[1.18,'#732a16'],[1,'#ff960e'],[.67,'#ffd235'],[.34,'#fff5b5']]){
      g.fillStyle=col;g.beginPath();g.arc(0,0,r0*weight,0,2*PI);g.fill()
   }
   g.restore()
 }
 if(inFront){arm(0);arm(1)}
 g.restore()
}
// Reflected light stays on the silhouette, off the ground and the warning shapes.
function accent(g,id,phase,mode,u,a){
 const z=phase-1
 const intensity=(.052+.048*z+.080*a.glow)*(mode===7?1-u:1)
 if(intensity<=0)return
 const light=g.createRadialGradient(56,36,3,56,36,48)
 light.addColorStop(0,id==='b'?['#9699ff','#3df2ff','#d893ff'][z]:id==='a'?'#ffc251':'#ffe3a0')
 light.addColorStop(.68,id==='b'?'#782ddd':id==='a'?'#cd5a19':'#55a4b6')
 light.addColorStop(1,'#201423')
 g.save()
 g.globalAlpha=intensity;g.globalCompositeOperation='source-atop'
 g.fillStyle=light;g.fillRect(0,0,112,112)
 g.restore()
}
// Render into one model-sized cache only when the pose changes. The fight and
// the inspector use the very same function. No per-frame pixel readback.
function compose(g,texture,sheet,phase,mode,v,u){
 const id=sheet.poses[0].id,a=motion(id,phase,mode,v,u),k=sheet.size/112
 g.save()
 g.setTransform(k,0,0,k,0,0)
 g.clearRect(0,0,112,112)
 g.imageSmoothingEnabled=true
 g.imageSmoothingQuality=id==='b'?'medium':'high'
 if(id==='b')halo(g,texture,sheet,phase,a,mode,u)
 paint(g,sheet.poses[a.k],a,mode,v,phase,texture)
 accent(g,id,phase,mode,u,a)
 g.restore()
}
return {motion,step,compose}
})()
if(typeof module!=='undefined')module.exports=ABCRig
