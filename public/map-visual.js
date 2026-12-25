/* Densidad visual 16-bit: reconstrucción de diagonales con la paleta original.
 * Los píxeles de salida nunca alteran coordenadas, colisiones o iluminación.
 * x3 en mapas pequeños; x1,5 en mapas grandes para limitar RAM de cuatro fases.
 * Se usa al preparar las texturas, nunca en el bucle de dibujo.
 */
;(function(root,factory){
    if(typeof module==='object'&&module.exports) module.exports=factory()
    else root.MapVisual=factory()
})(typeof self!=='undefined'?self:this,function(){
    'use strict'
    const density = (width,height) => width*height > 160000 ? 1.5 : 3
    function refine(art,wrap=false) {
        const {width:w,height:h,data}=art, k=density(w,h)
        const width=Math.round(w*k),height=Math.round(h*k)
        const source=new Uint32Array(data.buffer,data.byteOffset,w*h)
        const target=new Uint32Array(width*height)
        // Coincidencia de tonos próximos, sin añadir colores ni difuminar píxeles
        // en la textura. Los vecinos de mosaicos infinitos cruzan la costura.
        const same=(a,b)=>((a^b)&0xfff0f0f0)===0
        const prev=(a,n)=>a===0?(wrap?n-1:0):a-1
        const next=(a,n)=>a===n-1?(wrap?0:n-1):a+1
        const col=new Uint16Array(width),subX=new Uint8Array(width)
        for(let x=0;x<width;x++){
            const t=Math.min(3*w-1,Math.floor((x+.5)*3*w/width))
            col[x]=Math.floor(t/3);subX[x]=t%3
        }
        for(let y=0;y<height;y++){
            const t=Math.min(3*h-1,Math.floor((y+.5)*3*h/height)),sy=Math.floor(t/3),v=t%3
            const top=prev(sy,h)*w,mid=sy*w,bottom=next(sy,h)*w
            for(let x=0;x<width;x++){
                const sx=col[x],u=subX[x],left=prev(sx,w),right=next(sx,w)
                const e=source[mid+sx],b=source[top+sx],d=source[mid+left],
                      f=source[mid+right],h0=source[bottom+sx]
                let pix=e
                if(!same(b,h0)&&!same(d,f)){
                    const dl=same(d,b),fr=same(b,f),bl=same(d,h0),br=same(h0,f)
                    if(v===0){
                        if(u===0&&dl)pix=d
                        else if(u===2&&fr)pix=f
                        else if(u===1&&((dl&&!same(e,source[top+right]))||(fr&&!same(e,source[top+left]))))pix=b
                    }else if(v===2){
                        if(u===0&&bl)pix=d
                        else if(u===2&&br)pix=f
                        else if(u===1&&((bl&&!same(e,source[bottom+right]))||(br&&!same(e,source[bottom+left]))))pix=h0
                    }else if(u===0&&((dl&&!same(e,source[bottom+left]))||(bl&&!same(e,source[top+left]))))pix=d
                    else if(u===2&&((fr&&!same(e,source[bottom+right]))||(br&&!same(e,source[top+right]))))pix=f
                }
                target[y*width+x]=pix
            }
        }
        return {width,height,data:new Uint8ClampedArray(target.buffer)}
    }
    return Object.freeze({density,refine})
})
