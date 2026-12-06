/* LOVE RECORD · independent non-chat visual zones. Chat CSS is managed per conversation. */
(()=>{'use strict';
const GLASS_KEY='lr-visual-zones-v1';
const areas={desktop:'#launcher .launcher-grid .launcher-app .app-icon',homeWidgets:'#launcher .lr-home-profile, #launcher .lr-home-music-widget, #launcher .lr-photo-slot, #launcher .lr-countdown-card, #launcher .lr-character-spotlight-card',appCards:'.card:not(.lrw-card):not(.settings-info-card)',widgets:'#lrWidgetShelf .lrw-card',settings:'#settings .settings-info-card, #settings .settings-subpage .card'};
function read(key){try{return localStorage.getItem(key)}catch(e){return null}}
function rgb(hex){let s=String(hex||'#fff').replace('#','');if(s.length===3)s=s.split('').map(x=>x+x).join('');let n=parseInt(s,16);return Number.isFinite(n)?[(n>>16)&255,(n>>8)&255,n&255]:[255,255,255]}
function styleFor(c){const [r,g,b]=rgb(c.tint),a=Math.min(100,Math.max(0,Number(c.opacity)||0))/100,h=Math.min(100,Math.max(0,Number(c.highlight)||0))/100,gx=Math.min(100,Math.max(0,Number(c.intensity)||0))/100,blur=Math.min(40,Math.max(0,Number(c.blur)||0)),radius=Math.min(40,Math.max(0,Number(c.radius)||0)),shadow=Math.min(100,Math.max(0,Number(c.shadow)||0))/100;return `background:linear-gradient(145deg,rgba(${r},${g},${b},${a}),rgba(${r},${g},${b},${a*.72}))!important;border:1px solid rgba(255,255,255,${h*.92})!important;border-radius:${radius}px!important;backdrop-filter:blur(${blur}px) saturate(${1+gx*.85})!important;-webkit-backdrop-filter:blur(${blur}px) saturate(${1+gx*.85})!important;box-shadow:inset 0 1px 0 rgba(255,255,255,${h*.85}),0 8px 24px rgba(25,25,25,${shadow*.14})!important;`}
function getStyle(id){let s=document.getElementById(id);if(!s){s=document.createElement('style');s.id=id;document.head.appendChild(s)}return s}
function apply(){
 let glass={};try{glass=JSON.parse(read(GLASS_KEY)||'{}')||{}}catch(e){}
 let css='';
 Object.entries(areas).forEach(([id,selector])=>{
  const c=glass[id];if(!c||!c.enabled)return;
  css+=selector+'{'+styleFor(c)+'}\n';
  if(id==='desktop'){
   const alpha=Math.min(100,Math.max(0,Number(c.opacity)||0))/100;
   css+='#launcher .launcher-grid .launcher-app .app-icon.has-custom-icon>img{opacity:'+alpha.toFixed(2)+'!important;transition:opacity .16s ease}\n';
  }
 });
 getStyle('lr-visual-zone-overrides').textContent=css;
}
window.LRAppearanceEnhancementsApply=apply;
window.addEventListener('storage',e=>{if(e.key===GLASS_KEY)apply()});
apply();
})();
