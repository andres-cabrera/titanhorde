// Usar solo el alfa del texto, sin alas ni sombra.
function crearBrilloTitular(mascara) {
 const w=mascara.width,h=mascara.height
 const capa=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas')
 capa.width=w;capa.height=h
 const g=capa.getContext('2d')
 return function(ctx,ms,x,y,ancho=w,alto=h){
  const t=ms/1000, pulso=(1-Math.cos((t-.35)*Math.PI/4))/2
  const p=((t+0.05)%4-.48)/1.53
  g.clearRect(0,0,w,h)
  const tono=g.createLinearGradient(0,0,0,h)
  tono.addColorStop(0,'#ffdf99');tono.addColorStop(.46,'#ffad64');tono.addColorStop(.49,'#ff7754');tono.addColorStop(1,'#ce392a')
  g.fillStyle=tono;g.globalAlpha=.094*pulso;g.fillRect(0,0,w,h)
  if(p>=0&&p<=1){
   const sx=w*(1.54*p-.27)
   const banda=g.createLinearGradient(sx-w*.19,0,sx+w*.15,h*.31)
   for(const [i,a] of [[0,0],[.3,.14],[.46,.57],[.5,.85],[.54,.57],[.7,.14],[1,0]])banda.addColorStop(i,'rgba(255,247,215,'+a+')')
   g.globalCompositeOperation='lighter';g.globalAlpha=.65;g.fillStyle=banda;g.fillRect(0,0,w,h)
   for(const [u,v] of [[.083,.065],[.49,.05],[.67,.54],[.94,.08]]){
    const s=Math.max(0,1-Math.abs(sx/w-u+.02+v*.11)*9)
    if(!s)continue
    const r=w*.054*s,halo=g.createRadialGradient(u*w,v*h,0,u*w,v*h,r)
    halo.addColorStop(0,'white');halo.addColorStop(1,'rgba(255,209,126,0)')
    g.globalAlpha=s;g.fillStyle=halo;g.fillRect(0,0,w,h)
   }
  }
  g.globalAlpha=1;g.globalCompositeOperation='destination-in';g.drawImage(mascara,0,0);g.globalCompositeOperation='source-over'
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.drawImage(capa,x,y,ancho,alto);ctx.restore()
 }
}
