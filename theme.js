/* r163: preferencia visual independiente de los datos deportivos. */
(function(){
  const key="evo.theme", modes=["light","dark","auto"], root=document.documentElement;
  let mode="light";try{const saved=localStorage.getItem(key);if(modes.includes(saved))mode=saved;}catch(e){}
  const media=window.matchMedia("(prefers-color-scheme: dark)");
  function apply(){
    const resolved=mode==="auto"?(media.matches?"dark":"light"):mode;
    root.dataset.evoTheme=resolved;root.dataset.evoThemeMode=mode;
    const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=resolved==="dark"?"#0b0d12":"#f5f6f8";
    const select=document.getElementById("evoThemeSelect");if(select)select.value=mode;
  }
  function set(next){if(!modes.includes(next))return;mode=next;try{localStorage.setItem(key,mode)}catch(e){}apply()}
  apply();document.addEventListener("DOMContentLoaded",apply);
  document.addEventListener("change",e=>{if(e.target.id==="evoThemeSelect")set(e.target.value)});
  if(media.addEventListener)media.addEventListener("change",()=>{if(mode==="auto")apply()});
  else if(media.addListener)media.addListener(()=>{if(mode==="auto")apply()});
})();
