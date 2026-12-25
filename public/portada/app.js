(()=> {
  "use strict";
  const copy={
    es:{headline:"El mundo ha escuchado<br>su llamado.", intro:"El fin de los tiempos se acerca. El Primer Titán ha hecho el llamado. Enfrentá a la horda en este RPG de acción y supervivencia.",play:"ENTRAR AL MUNDO",wiki:"Wiki",soundtrack:"Banda sonora",explore:"Explorar la Wiki",compatibility:"Jugá en tu navegador · PC y Android",credits:"Música del juego: PeriTune",pause:"Pausar animación",resume:"Activar animación",connectionPreview:"Probar pantalla de conexión",back:"Volver a la portada",connect:"CONECTAR AL SERVIDOR",connectHint:"Clic o Enter",connectTap:"Tocá para conectar",previewNote:"Prueba visual · sin conexión nueva al servidor",bootTitle:"TITAN HORDE — Conectar al servidor",title:"TITAN HORDE — Entrá al mundo"},
    en:{headline:"The world has heard<br>his call.",intro:"The end of days is near. The First Titan has issued his call. Face the horde in this action survival RPG.",play:"ENTER THE WORLD",wiki:"Wiki",soundtrack:"Soundtrack",explore:"Explore the Wiki",compatibility:"Play in your browser · PC and Android",credits:"Game music: PeriTune",pause:"Pause animation",resume:"Enable animation",connectionPreview:"Preview connection screen",back:"Back to landing page",connect:"CONNECT TO SERVER",connectHint:"Click or press Enter",connectTap:"Tap to connect",previewNote:"Visual preview · no new server connection",bootTitle:"TITAN HORDE — Connect to server",title:"TITAN HORDE — Enter the world"}
  };
  const q=s=>document.querySelector(s);
  const videos=Array.from(document.querySelectorAll("[data-motion-video]")),motion=q("#motion"),motionLabel=q("#motion-label");
  const boot=document.body.classList.contains("connection-page");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const small=matchMedia("(max-width: 760px), (pointer: coarse)");
  const connection=navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  let lang="es",intent=null,available=videos.length>0,started=false;
  function getPref(key){try{return localStorage.getItem(key)}catch{return null}}
  function setPref(key,value){try{localStorage.setItem(key,value)}catch{}}
  function dataSaver(){return !!(connection?.saveData || ["slow-2g","2g"].includes(connection?.effectiveType))}
  function paused(){return !available || (intent===null ? reduced.matches||dataSaver() : !intent)}
  function forcePause(){for(const video of videos){video.pause();video.classList.remove("ready")}}
  function motionUI(){
    if(!available){motion.hidden=true;return}
    const p=paused();motion.hidden=false;motion.setAttribute("aria-pressed",String(p));motionLabel.textContent=p?copy[lang].resume:copy[lang].pause;
  }
  function setLanguage(next){
    lang=next==="en"?"en":"es";
    document.documentElement.lang=lang;document.title=boot?copy[lang].bootTitle:copy[lang].title;
    document.querySelectorAll("[data-i18n]").forEach(el=>{
      const val=copy[lang][el.dataset.i18n];if(val===undefined)return;
      if(el.dataset.i18n==="headline"){el.replaceChildren(document.createTextNode(val.split("<br>")[0]),document.createElement("br"),document.createTextNode(val.split("<br>")[1]))}else el.textContent=el.dataset.i18n==="connectHint"&&matchMedia("(pointer: coarse)").matches?copy[lang].connectTap:val;
    });
    document.querySelectorAll("[data-language]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.language===lang)));
    setPref("th-landing-lang",lang);motionUI();
  }
  function sync(){
    motionUI();
    if(paused()||document.hidden){forcePause();return}
    for(const video of videos){
      if(video.dataset.failed==="true")continue;
      if(!video.getAttribute("src")){
        video.src=small.matches||connection?.effectiveType==="3g"?video.dataset.mobile:video.dataset.desktop;
        video.muted=true;video.load();
      }
      video.play().catch(()=>{video.classList.remove("ready")});
    }
  }
  const saved=getPref("th-landing-motion");if(saved==="on")intent=true;else if(saved==="off")intent=false;
  const storedLang=getPref("th-landing-lang");setLanguage(storedLang||"es");
  document.querySelectorAll("[data-language]").forEach(b=>b.addEventListener("click",()=>setLanguage(b.dataset.language)));
  motion.addEventListener("click",()=>{intent=paused();setPref("th-landing-motion",intent?"on":"off");sync()});
  for(const video of videos){
    video.addEventListener("playing",()=>{if(!paused()&&!document.hidden)video.classList.add("ready");else forcePause()});
    video.addEventListener("error",()=>{video.dataset.failed="true";video.pause();video.classList.remove("ready");available=videos.some(v=>v.dataset.failed!=="true");motionUI()});
  }
  if(boot)document.addEventListener("keydown",event=>{
    if(event.key==="Enter"&&!event.repeat&&document.activeElement===document.body){event.preventDefault();q(".boot-connect").click()}
  });
  document.addEventListener("visibilitychange",()=>{if(started)sync()});
  window.addEventListener("pagehide",forcePause);
  window.addEventListener("pageshow",()=>{if(started)sync()});
  const changed=()=>{if(started)sync()};
  reduced.addEventListener?.("change",changed);connection?.addEventListener?.("change",changed);
  // No video request before the static scene and actionable links are rendered.
  const start=()=>{if(started)return;started=true;sync()};
  if("requestIdleCallback" in window)requestIdleCallback(start,{timeout:1300});else setTimeout(start,350);
})();

